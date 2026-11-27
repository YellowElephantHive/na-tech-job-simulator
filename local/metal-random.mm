#import <Foundation/Foundation.h>
#import <Metal/Metal.h>
#include <node_api.h>
#include <cmath>
#include <cstring>
#include <vector>
#include <chrono>

// Preserve the reference JavaScript generator, including Float64 accumulator
// rounding after 2^53. Metal only evaluates the independent UInt32 hash.
struct Segment { uint32_t start, step, count, offset; };
struct Context {
  id<MTLDevice> device;
  id<MTLCommandQueue> queue;
  id<MTLComputePipelineState> pipeline;
  id<MTLBuffer> buffer;
  uint64_t dispatches=0, numbers=0;
  double gpuSeconds=0, wallSeconds=0;
};
static const double increment=1831565813.0;
static uint32_t toUInt32(double x) { return static_cast<uint32_t>(std::fmod(x,4294967296.0)); }
static napi_value fail(napi_env env,const char *message){napi_throw_error(env,nullptr,message);return nullptr;}
static napi_value num(napi_env env,double x){napi_value v;napi_create_double(env,x,&v);return v;}
static void field(napi_env env,napi_value obj,const char *key,double x){napi_set_named_property(env,obj,key,num(env,x));}
static napi_value info(napi_env env,napi_callback_info args){
  Context *c;napi_get_instance_data(env,(void**)&c);napi_value out,name,shared;
  napi_create_object(env,&out);napi_create_string_utf8(env,c->device.name.UTF8String,NAPI_AUTO_LENGTH,&name);
  napi_set_named_property(env,out,"device",name);napi_get_boolean(env,c->device.hasUnifiedMemory,&shared);napi_set_named_property(env,out,"unifiedMemory",shared);
  field(env,out,"dispatches",c->dispatches);field(env,out,"numbers",c->numbers);field(env,out,"gpuSeconds",c->gpuSeconds);field(env,out,"wallSeconds",c->wallSeconds);return out;
}
static napi_value fill(napi_env env,napi_callback_info args){
  @autoreleasepool {
    size_t argc=2;napi_value argv[2];napi_get_cb_info(env,args,&argc,argv,nullptr,nullptr);
    if(argc!=2)return fail(env,"fill expects a Uint32Array and generator state");
    napi_typedarray_type type;size_t n,offset;void *destination;napi_value backing;double state;
    if(napi_get_typedarray_info(env,argv[0],&type,&n,&destination,&backing,&offset)!=napi_ok||type!=napi_uint32_array||n==0||n>4194304)return fail(env,"Expected 1–4,194,304 UInt32 values");
    if(napi_get_value_double(env,argv[1],&state)!=napi_ok||!std::isfinite(state)||state<0||state>std::pow(2.0,60))return fail(env,"Invalid generator state");
    Context *c;napi_get_instance_data(env,(void**)&c);
    auto begin=std::chrono::steady_clock::now();std::vector<Segment> segments;size_t done=0;
    while(done<n){
      const double first=state+increment,second=first+increment,third=second+increment;
      const double step=second-first;
      size_t count=1;
      // Leave boundary values to single-element segments, where Float64 +
      // rounding is performed by the CPU exactly as in the JS reference.
      if(third-second==step){
        const double boundary=std::pow(2.0,std::floor(std::log2(first))+1);
        const double safe=std::floor((boundary-first)/step)-2;
        if(safe>=1)count=std::min(n-done,static_cast<size_t>(safe));
      }
      segments.push_back({toUInt32(first),static_cast<uint32_t>(step),static_cast<uint32_t>(count),static_cast<uint32_t>(done)});
      state=first+(count-1)*step;done+=count;
    }
    if(!c->buffer||c->buffer.length<n*4)c->buffer=[c->device newBufferWithLength:n*4 options:MTLResourceStorageModeShared];
    if(!c->buffer)return fail(env,"Metal buffer allocation failed");
    id<MTLCommandBuffer> command=[c->queue commandBuffer];id<MTLComputeCommandEncoder> encoder=[command computeCommandEncoder];
    if(!command||!encoder)return fail(env,"Metal command creation failed");
    [encoder setComputePipelineState:c->pipeline];[encoder setBuffer:c->buffer offset:0 atIndex:0];
    NSUInteger width=std::min((NSUInteger)256,c->pipeline.maxTotalThreadsPerThreadgroup);
    for(const auto &s:segments){[encoder setBytes:&s length:sizeof(s) atIndex:1];[encoder dispatchThreads:MTLSizeMake(s.count,1,1) threadsPerThreadgroup:MTLSizeMake(std::min(width,(NSUInteger)s.count),1,1)];}
    [encoder endEncoding];[command commit];[command waitUntilCompleted];
    if(command.status!=MTLCommandBufferStatusCompleted)return fail(env,command.error.localizedDescription.UTF8String?:"Metal execution failed");
    std::memcpy(destination,c->buffer.contents,n*4);
    c->dispatches+=segments.size();c->numbers+=n;c->gpuSeconds+=command.GPUEndTime-command.GPUStartTime;
    c->wallSeconds+=std::chrono::duration<double>(std::chrono::steady_clock::now()-begin).count();
    return num(env,state);
  }
}
static napi_value initialize(napi_env env,napi_value exports){
  @autoreleasepool {
    auto *c=new Context();c->device=MTLCreateSystemDefaultDevice();
    if(!c->device){delete c;return fail(env,"No Metal device is available");}
    NSString *source=@"#include <metal_stdlib>\nusing namespace metal;\nstruct Segment { uint start, step, count, offset; };\nkernel void mulberry(device uint *out [[buffer(0)]], constant Segment &s [[buffer(1)]], uint i [[thread_position_in_grid]]) { uint t=s.start+s.step*i; t=(t^(t>>15))*(t|1u); t^=t+((t^(t>>7))*(t|61u)); out[s.offset+i]=t^(t>>14); }";
    NSError *error=nil;id<MTLLibrary> library=[c->device newLibraryWithSource:source options:nil error:&error];
    if(!library){delete c;return fail(env,error.localizedDescription.UTF8String);}
    c->pipeline=[c->device newComputePipelineStateWithFunction:[library newFunctionWithName:@"mulberry"] error:&error];c->queue=[c->device newCommandQueue];
    if(!c->pipeline||!c->queue){delete c;return fail(env,"Could not initialize Metal compute");}
    napi_set_instance_data(env,c,[](napi_env,void *p,void*){delete static_cast<Context*>(p);},nullptr);
    napi_value fn;napi_create_function(env,"fill",NAPI_AUTO_LENGTH,fill,nullptr,&fn);napi_set_named_property(env,exports,"fill",fn);
    napi_create_function(env,"info",NAPI_AUTO_LENGTH,info,nullptr,&fn);napi_set_named_property(env,exports,"info",fn);return exports;
  }
}
NAPI_MODULE(NODE_GYP_MODULE_NAME,initialize)
