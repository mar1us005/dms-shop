const documents = new Set(['/api/products','/api/nomenclator','/api/homepage','/api/site-content','/api/business','/api/contact','/api/bundles','/storefront-theme.css']);
import themeCss from '../../src/storefront-theme.cjs';
import {adminUser} from './admin-auth.mjs';

export async function preview(request, env) {
  const route = new URL(request.url).pathname;
  if(env.CONTENT_ADMIN_ENABLED==='1'){
    if(['/login.html','/cloud-admin.js','/cloud-admin.css','/login.js'].includes(route))return env.ASSETS.fetch(request);
    if(route==='/admin.html'){
      if(!await adminUser(request,env.DB))return new Response(null,{status:302,headers:{Location:'/login.html'}});
      return env.ASSETS.fetch(request);
    }
    if(route==='/storefront-theme.css'){
      const rows=await Promise.all(['/api/site-content','/api/business'].map(path=>env.DB.prepare('SELECT body FROM preview_documents WHERE path=?').bind(path).first()));
      if(rows.some(row=>!row))return new Response(null,{status:503});
      return new Response(themeCss(JSON.parse(rows[0].body),JSON.parse(rows[1].body)),{headers:{'Content-Type':'text/css; charset=utf-8'}});
    }
  }
  if (route === '/api/customer/session') return Response.json({customer:null,preview:true});
  const productMatch = route.match(/^\/api\/products\/(\d+)$/);
  const documentPath = productMatch ? '/api/products' : route;
  if (documents.has(documentPath)) {
    const row = await env.DB.prepare('SELECT content_type, body FROM preview_documents WHERE path=?').bind(documentPath).first();
    if (!row) return Response.json({error:'Catalogul de previzualizare nu a fost importat.'},{status:503});
    if (productMatch) {
      const data=JSON.parse(row.body),product=data.products.find(p=>p.id===Number(productMatch[1]));
      return product ? Response.json({product,nomenclator:data.nomenclator}) : Response.json({error:'Produs indisponibil.'},{status:404});
    }
    return new Response(row.body,{headers:{'Content-Type':row.content_type}});
  }
  if (route.startsWith('/api/') || /^\/(admin|login|account|partner|checkout|pay)(?:[/.]|$)/.test(route)) {
    return Response.json({error:'Această funcție nu este încă migrată. Previzualizarea nu acceptă comenzi sau autentificare.'},{status:503});
  }
  if (route === '/') {
    const url = new URL(request.url);
    url.pathname = '/index.html';
    return env.ASSETS.fetch(new Request(url, request));
  }
  return env.ASSETS.fetch(request);
}
