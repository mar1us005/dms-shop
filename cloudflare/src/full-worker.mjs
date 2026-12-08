import previewWorker from './worker.mjs';
import { timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';
export { DMSStore } from './store-object.mjs';

export async function storefrontFetch(request,env){
  const url=new URL(request.url);
  if(['GET','HEAD'].includes(request.method)&&/\.(?:js|css|png|jpg|jpeg|webp|svg|woff2|ttf|ico|xls|csv)$/.test(url.pathname)&&url.pathname!=='/storefront-theme.css'&&!url.pathname.startsWith('/media/')){
    const response=await env.ASSETS.fetch(request),headers=new Headers(response.headers);
    headers.set('X-Content-Type-Options','nosniff');headers.set('X-Robots-Tag','noindex, nofollow');
    return new Response(request.method==='HEAD'?null:response.body,{status:response.status,headers});
  }
  return env.STORE.getByName('store-v1').fetch(request);
}

function authorized(request,env){
  const given=Buffer.from(request.headers.get('authorization')||''),expected=Buffer.from('Bearer '+(env.MIGRATION_KEY||''));
  return !!env.MIGRATION_KEY&&given.length===expected.length&&timingSafeEqual(given,expected);
}
export default {
  async fetch(request,env,ctx){
    const url=new URL(request.url);
    const test=url.pathname.match(/^\/__test\/(qa-[a-f0-9-]{36})(\/.*)$/);
    if(test){
      if(!authorized(request,env))return new Response('Not found',{status:404});
      url.pathname=test[2];
      const headers=new Headers(request.headers);headers.delete('authorization');
      return env.STORE.getByName(test[1]).fetch(new Request(url,{method:request.method,headers,redirect:'manual',body:['GET','HEAD'].includes(request.method)?undefined:request.body,duplex:'half'}));
    }
    if(url.pathname==='/__migration'){
      if(!authorized(request,env))return new Response('Not found',{status:404});
      return env.STORE.getByName('store-v1').fetch(request);
    }
    if(env.FULL_STORE_ENABLED!=='1')return previewWorker.fetch(request,env,ctx);
    // Static resources do not need a database request. HTML and APIs pass
    // through the original application for access and business-module checks.
    return storefrontFetch(request,env);
  },
};
