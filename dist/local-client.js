export class LocalRunWorker{
  constructor(options){this.options=options;this.controller=new AbortController();this.stopped=false;}
  terminate(){this.stopped=true;this.controller.abort();}
  postMessage(data){this.run(data);}
  async run(data){
    try{
      let response;
      for(let attempt=0;attempt<5;attempt++){
        response=await fetch('./api/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,...this.options}),signal:this.controller.signal});
        if(response.status!==409||attempt===4)break;
        await response.text();await new Promise(resolve=>setTimeout(resolve,100));
      }
      if(!response.ok){let message=`Local engine HTTP ${response.status}`;try{message=(await response.json()).error||message;}catch{}throw Error(message);}
      const reader=response.body.getReader(),decoder=new TextDecoder();let pending='',completed=false;
      while(!this.stopped){
        const {value,done}=await reader.read();pending+=decoder.decode(value,{stream:!done});
        let newline;while((newline=pending.indexOf('\n'))>=0){const line=pending.slice(0,newline);pending=pending.slice(newline+1);if(!line.trim())continue;const message=JSON.parse(line);if(['done','error'].includes(message.type))completed=true;if(!this.stopped)this.onmessage?.({data:message});}
        if(done){if(!completed&&!this.stopped)throw Error('Local engine connection ended before results arrived');break;}
      }
    }catch(e){if(!this.stopped)this.onerror?.(e);}
  }
}
