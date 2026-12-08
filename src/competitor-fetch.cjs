'use strict';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function request(url,fetcher=fetch,options={}){
 const initial=new URL(url);let current=initial.href,redirects=0;
 const pause=options.pause||wait;
 for(let attempt=0;attempt<3;attempt++){
  let response;
  try{response=await fetcher(current,{redirect:'manual',signal:AbortSignal.timeout(options.timeout||15000),headers:{'User-Agent':'DMS-PriceMonitor/1.0','Accept':options.accept||'text/html'}});}
  catch(error){if(attempt===2)throw Error('Conexiunea la magazin a eșuat după 3 încercări.');await pause(500*2**attempt);continue;}
  if([301,302,303,307,308].includes(response.status)){
   const location=response.headers.get('location');await response.body?.cancel();
   if(!location||++redirects>3)throw Error('Redirecționare invalidă sau prea lungă.');
   const next=new URL(location,current);
   if(next.protocol!=='https:'||next.hostname!==initial.hostname||next.port||next.username||next.password)throw Error('Redirecționare către o adresă nepermisă.');
   if(options.validate)options.validate(next.href);current=next.href;attempt--;continue;
  }
  if([429,500,502,503,504].includes(response.status)&&attempt<2){
   const seconds=Number(response.headers.get('retry-after'));await response.body?.cancel();
   await pause(Math.min(10000,seconds>0?seconds*1000:500*2**attempt));continue;
  }
  if(!response.ok){await response.body?.cancel();const error=Error('Magazinul a răspuns cu HTTP '+response.status+'.');error.code='HTTP_'+response.status;throw error;}
  return {response,url:current};
 }
 throw Error('Magazin indisponibil.');
}
module.exports={request};
