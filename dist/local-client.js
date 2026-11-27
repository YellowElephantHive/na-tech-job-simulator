function connectionError(cause,streaming=false){
  const error=new Error(streaming
    ?'本機運算連線中斷，尚未收到完整結果。請確認 Start Local.command 的服務仍在執行，再按「執行」重試。'
    :'無法連上本機運算服務。請開啟專案內的 Start Local.command 並保持啟動視窗開啟，再按「執行」重試；目前參數會保留。',{cause});
  error.code=streaming?'LOCAL_STREAM_INTERRUPTED':'LOCAL_CONNECTION_FAILED';
  return error;
}
export class LocalRunWorker{
  constructor(options){this.options=options;this.controller=new AbortController();this.stopped=false;}
  terminate(){this.stopped=true;this.controller.abort();}
  postMessage(data){this.run(data);}
  async run(data){
    try{
      let response;
      for(let attempt=0;attempt<5;attempt++){
        try{response=await fetch('./api/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,...this.options}),signal:this.controller.signal});}
        catch(e){throw connectionError(e);}
        if(response.status!==409||attempt===4)break;
        await response.text();await new Promise(resolve=>setTimeout(resolve,100));
      }
      if(!response.ok){let message=`Local engine HTTP ${response.status}`;try{message=(await response.json()).error||message;}catch{}throw Error(message);}
      if(!this.stopped)this.onmessage?.({data:{type:'connected'}});
      const reader=response.body.getReader(),decoder=new TextDecoder();let pending='',completed=false;
      while(!this.stopped){
        let chunk;try{chunk=await reader.read();}catch(e){throw connectionError(e,true);}
        const {value,done}=chunk;pending+=decoder.decode(value,{stream:!done});
        let newline;while((newline=pending.indexOf('\n'))>=0){const line=pending.slice(0,newline);pending=pending.slice(newline+1);if(!line.trim())continue;const message=JSON.parse(line);if(['done','error'].includes(message.type))completed=true;if(!this.stopped)this.onmessage?.({data:message});}
        if(done){if(!completed&&!this.stopped)throw connectionError(new Error('Response ended before results arrived'),true);break;}
      }
    }catch(e){if(!this.stopped)this.onerror?.(e);}
  }
}
