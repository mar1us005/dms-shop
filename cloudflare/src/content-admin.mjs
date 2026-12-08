import siteContent from '../../src/site-content.cjs';
import {adminUser} from './admin-auth.mjs';

export async function contentAdmin(request,env){
 const user=await adminUser(request,env.DB);
 if(!user)return Response.json({error:'Conectează-te pentru a continua.'},{status:401});
 if(user.role!=='admin'){
  const row=await env.DB.prepare('SELECT document FROM cf_operator_permissions WHERE user_id=?').bind(user.id).first();
  // Preserve the original default scopes when no per-user override exists.
  if(row&&!JSON.parse(row.document).includes('design'))return Response.json({error:'Nu ai permisiunea de editare a conținutului.'},{status:403});
 }
 const row=await env.DB.prepare('SELECT body FROM preview_documents WHERE path=?').bind('/api/site-content').first();
 if(!row)return Response.json({error:'Conținut indisponibil.'},{status:503});
 const current=JSON.parse(row.body);
 if(request.method==='GET')return Response.json(current);
 if(request.method!=='PUT')return Response.json({error:'Metodă nepermisă.'},{status:405});
 if(new URL(request.url).protocol!=='https:'||request.headers.get('origin')!==new URL(request.url).origin)return Response.json({error:'Origine nepermisă.'},{status:403});
 if(request.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return Response.json({error:'Se acceptă JSON.'},{status:415});
 let data;
 const reader=request.body?.getReader();if(!reader)return Response.json({error:'Date invalide.'},{status:400});
 try{
  const parts=[];let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>65536){await reader.cancel();return Response.json({error:'Date prea mari.'},{status:413});}parts.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.length;}
  data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 }catch{return Response.json({error:'JSON invalid.'},{status:400});}finally{reader.releaseLock();}
 if(!data||!Number.isSafeInteger(data.revision)||data.revision!==current.revision)return Response.json({error:'Conținut modificat în altă filă. Reîncarcă înainte de salvare.'},{status:409});
 let next;
 try{
  next=siteContent.validate(data);
  for(const [key,value] of Object.entries(next.texts)){
   if(key.endsWith('Href')&&value&&!/^\/?[a-z0-9-]+\.html(?:[?#][a-zA-Z0-9_=&%.-]*)?$/.test(value))throw Error('Destinație invalidă: '+key);
   if(key.endsWith('Image')&&value&&!/^\/(?:assets|preview-media)\/[a-zA-Z0-9_/-]+\.(?:png|webp|jpg|svg)$/.test(value))throw Error('Imagine invalidă: '+key);
  }
 }catch(error){return Response.json({error:error.message},{status:400});}
 const merged={...current,...next,revision:current.revision+1};
 // D1 batch is atomic. Both statements have the same revision guard so stale
 // writers cannot create history or overwrite a newer document.
 const result=await env.DB.batch([
  env.DB.prepare(`INSERT INTO cf_content_versions(created,actor,revision,document)
   SELECT ?,?,json_extract(body,'$.revision'),body FROM preview_documents
   WHERE path=? AND json_extract(body,'$.revision')=?`).bind(new Date().toISOString(),user.username,'/api/site-content',data.revision),
  env.DB.prepare(`UPDATE preview_documents SET body=? WHERE path=? AND json_extract(body,'$.revision')=?`).bind(JSON.stringify(merged),'/api/site-content',data.revision),
 ]);
 if(result[1].meta.changes!==1)return Response.json({error:'Conținut modificat în altă filă. Reîncarcă.'},{status:409});
 return Response.json(merged);
}
