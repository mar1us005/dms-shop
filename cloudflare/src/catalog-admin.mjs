import {adminUser} from './admin-auth.mjs';
const response=(error,status)=>Response.json({error},{status});
export async function catalogAdmin(request,env){
 const user=await adminUser(request,env.DB);
 if(!user)return response('Conectează-te pentru a continua.',401);
 if(user.role!=='admin'){
  const permissions=await env.DB.prepare('SELECT document FROM cf_operator_permissions WHERE user_id=?').bind(user.id).first();
  if(permissions&&!JSON.parse(permissions.document).includes('catalog'))return response('Nu ai permisiunea de editare a catalogului.',403);
 }
 const paths=['/api/products','/api/nomenclator','/api/bundles'];
 const rows=await Promise.all(paths.map(path=>env.DB.prepare('SELECT body FROM preview_documents WHERE path=?').bind(path).first()));
 if(rows.some(row=>!row))return response('Catalog indisponibil.',503);
 const [catalog,nomenclator,bundles]=rows.map(row=>JSON.parse(row.body));
 if(request.method==='GET')return Response.json({...catalog,nomenclator});
 if(request.method!=='PATCH')return response('Metodă nepermisă.',405);
 if(new URL(request.url).protocol!=='https:'||request.headers.get('origin')!==new URL(request.url).origin)return response('Origine nepermisă.',403);
 if(request.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return response('Se acceptă JSON.',415);
 let data;const reader=request.body?.getReader();if(!reader)return response('Date invalide.',400);
 try{
  let size=0;const chunks=[];
  while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>8192){await reader.cancel();return response('Date prea mari.',413);}chunks.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const value of chunks){bytes.set(value,offset);offset+=value.length;}
  data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 }catch{return response('JSON invalid.',400);}finally{reader.releaseLock();}
 if(!Number.isSafeInteger(data?.revision)||data.revision!==catalog.revision)return response('Catalog modificat în altă filă. Reîncarcă înainte de salvare.',409);
 const fields=data.kind==='product'?{name:200,brand:100,spec:1000}:['category','subcategory'].includes(data.kind)?{name:100,sort:'number'}:null;
 if(!fields||!Number.isSafeInteger(data.id)||!data.changes||typeof data.changes!=='object'||Array.isArray(data.changes)||!Object.keys(data.changes).length)return response('Modificare invalidă.',400);
 for(const [key,value] of Object.entries(data.changes)){
  if(!Object.hasOwn(fields,key))return response('Câmpul nu poate fi modificat în această etapă: '+key,400);
  if(fields[key]==='number'){if(!Number.isSafeInteger(value)||value<0||value>10000)return response('Ordine invalidă.',400);}
  else if(typeof value!=='string'||value.length>fields[key]||(key==='name'&&!value.trim()))return response('Text invalid: '+key,400);
 }
 const list=data.kind==='product'?catalog.products:nomenclator[data.kind==='category'?'categories':'subcategories'];
 const item=list.find(item=>item.id===data.id);if(!item)return response('Element inexistent.',404);
 for(const [key,value] of Object.entries(data.changes))item[key]=typeof value==='string'?value.trim():value;
 if(data.kind==='product')for(const bundle of bundles.bundles)for(const line of bundle.items)if(line.id===item.id)line.name=item.name;
 catalog.nomenclator=nomenclator;
 const oldRevision=catalog.revision;catalog.revision++;
 // Update all public representations together. The catalog revision is changed
 // LAST, so every statement uses the same condition within this atomic batch.
 const guard="EXISTS(SELECT 1 FROM preview_documents WHERE path='/api/products' AND json_extract(body,'$.revision')=?)";
 const statements=[env.DB.prepare(`INSERT INTO cf_catalog_versions(created,actor,revision,document) SELECT ?,?,json_extract(body,'$.revision'),body FROM preview_documents WHERE path='/api/products' AND json_extract(body,'$.revision')=?`).bind(new Date().toISOString(),user.username,oldRevision)];
 for(const [path,value] of [['/api/nomenclator',nomenclator],['/api/bundles',bundles],['/api/products',catalog]])statements.push(env.DB.prepare(`UPDATE preview_documents SET body=? WHERE path=? AND ${guard}`).bind(JSON.stringify(value),path,oldRevision));
 const result=await env.DB.batch(statements);
 if(result.at(-1).meta.changes!==1)return response('Catalog modificat în altă filă. Reîncarcă.',409);
 return Response.json({revision:catalog.revision,item});
}
