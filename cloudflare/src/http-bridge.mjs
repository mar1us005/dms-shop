import { EventEmitter } from 'node:events';
import { Buffer } from 'node:buffer';

export function incoming(request){
  const url=new URL(request.url);
  const headers=Object.fromEntries(request.headers);
  headers.host=url.host;
  // Cloudflare owns this header at ingress. Avoid forwarding arbitrary local
  // source addresses; the cloud first-admin setup is separately unavailable.
  const req={method:request.method,url:url.pathname+url.search,headers,cloudOrigin:url.origin,socket:{remoteAddress:headers['cf-connecting-ip']||'cloud'},originalRequest:request};
  req[Symbol.asyncIterator]=async function*(){
    const reader=request.body?.getReader();if(!reader)return;
    try{while(true){const {value,done}=await reader.read();if(done)break;yield Buffer.from(value);}}finally{reader.releaseLock();}
  };
  return req;
}
export class Outgoing extends EventEmitter {
  constructor(secure=true,deferFinish=false){super();this.secure=secure;this.deferFinish=deferFinish;this.statusCode=200;this.headers=new Headers();this.chunks=[];this.headersSent=false;this.destroyed=false;this.ended=false;}
  setHeader(key,value){if(Array.isArray(value)){this.headers.delete(key);for(const v of value)this.headers.append(key,String(v));}else this.headers.set(key,String(value));}
  getHeader(key){return this.headers.get(key);}
  writeHead(status,headers={}){this.statusCode=status;for(const [key,value] of Object.entries(headers))this.setHeader(key,value);this.headersSent=true;return this;}
  write(chunk){if(this.ended)throw Error('Response already ended');this.headersSent=true;this.chunks.push(Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk));return true;}
  end(chunk){if(this.ended)return;if(chunk!=null)this.write(chunk);this.ended=true;if(!this.deferFinish)this.emit('finish');}
  destroy(){this.destroyed=true;this.emit('close');}
  setResponse(response){this.direct=response;this.statusCode=response.status;this.ended=true;if(!this.deferFinish)this.emit('finish');}
  response(method){
    const headers=new Headers(this.direct?.headers||this.headers);
    for(const [key,value] of this.headers)if(!headers.has(key))headers.set(key,value);
    headers.set('X-Robots-Tag','noindex, nofollow');
    headers.set('Cache-Control',this.direct?headers.get('Cache-Control')||'no-cache':'no-store');
    const status=this.direct?.status||this.statusCode;
    const body=method==='HEAD'||[204,205,304].includes(status)?null:this.direct?this.direct.body:Buffer.concat(this.chunks);
    return new Response(body,{status,headers});
  }
}
