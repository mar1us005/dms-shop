const crypto=require('node:crypto');
const httpCache=require('./http-cache.cjs');
function identify(bytes){
if(bytes.length>=45&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.toString('ascii',12,16)==='IHDR'&&bytes.toString('ascii',bytes.length-8,bytes.length-4)==='IEND')return{mime:'image/png',width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20)};
if(bytes.length>20&&bytes[0]===255&&bytes[1]===216&&bytes.at(-2)===255&&bytes.at(-1)===217){let at=2;while(at+4<bytes.length){if(bytes[at++]!==255)break;while(bytes[at]===255)at++;const marker=bytes[at++];if(marker===218||marker===217)break;const len=bytes.readUInt16BE(at);if(len<2||at+len>bytes.length)break;if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)&&len>=8)return{mime:'image/jpeg',height:bytes.readUInt16BE(at+3),width:bytes.readUInt16BE(at+5)};at+=len;}}
throw Error('Fișierul trebuie să fie o imagine PNG sau JPEG validă.');}
module.exports=(db,json,read,catalogRevision=()=>null)=>{
db.exec('CREATE TABLE IF NOT EXISTS product_images (product_id INTEGER PRIMARY KEY, mime TEXT NOT NULL, bytes BLOB NOT NULL, hash TEXT NOT NULL, updated TEXT NOT NULL, operator TEXT NOT NULL)');
const exists=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='product_gallery'").get();
db.exec('BEGIN IMMEDIATE');
try{
db.exec('CREATE TABLE IF NOT EXISTS product_gallery (id TEXT PRIMARY KEY, product_id INTEGER NOT NULL, position INTEGER NOT NULL, mime TEXT NOT NULL, bytes BLOB NOT NULL, hash TEXT NOT NULL, updated TEXT NOT NULL, operator TEXT NOT NULL); CREATE INDEX IF NOT EXISTS gallery_product ON product_gallery(product_id,position); CREATE TABLE IF NOT EXISTS gallery_versions(product_id INTEGER PRIMARY KEY, revision INTEGER NOT NULL)');
if(!exists)for(const row of db.prepare('SELECT * FROM product_images').all())db.prepare('INSERT INTO product_gallery VALUES(?,?,?,?,?,?,?,?)').run(crypto.randomUUID(),row.product_id,0,row.mime,row.bytes,row.hash,row.updated,row.operator);
db.exec('COMMIT');
}catch(error){db.exec('ROLLBACK');throw error;}
// O pagină de catalog cere zeci de imagini: starea publicării se recitește numai când se schimbă revizia.
let visibility={revision:null,products:new Map()};
function isPublished(id){const revision=catalogRevision();if(revision===null||revision!==visibility.revision)visibility={revision,products:new Map(read().products.map(p=>[p.id,!!p.published]))};return visibility.products.get(id);}
const rows=id=>db.prepare('SELECT id,hash,position FROM product_gallery WHERE product_id=? ORDER BY position,id').all(id);
const revision=id=>db.prepare('SELECT revision FROM gallery_versions WHERE product_id=?').get(id)?.revision||0;
function snapshot(id){const list=rows(id);return{revision:revision(id),image:list.length?`/media/products/${id}?v=${list[0].hash}`:null,images:list.map(r=>({id:r.id,url:`/media/products/${id}/images/${r.id}?v=${r.hash}`}))};}
function decorate(products){const grouped=new Map();for(const r of db.prepare("SELECT id,product_id,hash,position FROM product_gallery WHERE operator NOT LIKE 'TEST: fotografie în curs de actualizare%' ORDER BY position,id").all()){if(!grouped.has(r.product_id))grouped.set(r.product_id,[]);grouped.get(r.product_id).push(r);}return products.map(p=>{const list=grouped.get(p.id)||[];return{...p,image:list.length?(list[0].position===0?`/media/products/${p.id}?v=${list[0].hash}`:`/media/products/${p.id}/images/${list[0].id}?v=${list[0].hash}`):null,images:list.map(r=>({id:r.id,url:`/media/products/${p.id}/images/${r.id}?v=${r.hash}`}))};});}
async function handle(req,res,route,authority,user){
let match=route.match(/^\/media\/products\/(\d+)(?:\/images\/([a-f0-9-]+))?$/);
if(match&&['GET','HEAD'].includes(req.method)){const productId=Number(match[1]),published=isPublished(productId);if(published===undefined||!published&&!user){json(res,404,{error:'Imagine indisponibilă.'});return true;}const image=match[2]?db.prepare('SELECT mime,bytes,hash FROM product_gallery WHERE product_id=? AND id=?').get(productId,match[2]):db.prepare('SELECT mime,bytes,hash FROM product_gallery WHERE product_id=? ORDER BY position,id LIMIT 1').get(productId);if(!image){json(res,404,{error:'Imagine indisponibilă.'});return true;}httpCache.sendBytes(req,res,{bytes:Buffer.from(image.bytes),type:image.mime,etag:image.hash.slice(0,32),cacheControl:published?undefined:'private, no-cache'});return true;}
match=route.match(/^\/api\/admin\/products\/(\d+)\/(image|images)(?:\/([a-f0-9-]+))?$/);if(!match)return false;
const id=Number(match[1]),legacy=match[2]==='image',imageId=match[3];
if(!read().products.some(p=>p.id===id)){json(res,404,{error:'Salvează mai întâi produsul.'});return true;}
if(!legacy&&!imageId&&req.method==='GET'){json(res,200,snapshot(id));return true;}
if(req.headers.origin!==require('./request-origin.cjs')(req,authority)){json(res,403,{error:'Cerere nepermisă.'});return true;}
const upload=legacy&&req.method==='PUT'&&!imageId||!legacy&&req.method==='POST'&&!imageId;
const remove=req.method==='DELETE'&&(legacy&&!imageId||!legacy&&imageId);
const reorder=!legacy&&!imageId&&req.method==='PUT';
if(!upload&&!remove&&!reorder){json(res,405,{error:'Metodă nepermisă.'});return true;}
try{
let bytes,info,order;
if(upload||reorder){let length=0,chunks=[];for await(const chunk of req){length+=chunk.length;if(length>(upload?5*1024*1024:4096))throw Error('Fișierul sau cererea depășește limita permisă.');chunks.push(chunk);}bytes=Buffer.concat(chunks);if(upload){info=identify(bytes);if(!info.width||!info.height||info.width>6000||info.height>6000||info.width*info.height>20000000)throw Error('Imaginea trebuie să aibă maximum 6000 px pe latură și 20 megapixeli.');}else order=JSON.parse(bytes.toString()).ids;}
db.exec('BEGIN IMMEDIATE');
try{
if(!legacy&&req.headers['x-gallery-revision']!==String(revision(id))){db.exec('ROLLBACK');json(res,409,{error:'Galeria a fost modificată. Redeschide produsul și repetă operațiunea.'});return true;}
const list=rows(id);
if(upload){if(!legacy&&list.length>=10)throw Error('Sunt permise maximum 10 fotografii per produs.');const primary=legacy?list[0]:null;db.prepare('INSERT OR REPLACE INTO product_gallery VALUES(?,?,?,?,?,?,?,?)').run(primary?.id||crypto.randomUUID(),id,primary?.position??(list.length?Math.max(...list.map(r=>r.position))+1:0),info.mime,bytes,crypto.createHash('sha256').update(bytes).digest('hex'),new Date().toISOString(),user.username);}
if(remove){const target=legacy?list[0]?.id:imageId;if(target&&!list.some(r=>r.id===target))throw Error('Fotografia nu există în acest produs.');if(target)db.prepare('DELETE FROM product_gallery WHERE product_id=? AND id=?').run(id,target);}
if(reorder){if(!Array.isArray(order)||order.length!==list.length||new Set(order).size!==list.length||order.some(key=>!list.some(r=>r.id===key)))throw Error('Ordinea trebuie să conțină fiecare fotografie o singură dată.');order.forEach((key,index)=>db.prepare('UPDATE product_gallery SET position=? WHERE product_id=? AND id=?').run(index,id,key));}
db.prepare('INSERT INTO gallery_versions VALUES(?,1) ON CONFLICT(product_id) DO UPDATE SET revision=revision+1').run(id);
db.exec('COMMIT');json(res,200,snapshot(id));return true;
}catch(error){db.exec('ROLLBACK');throw error;}
}catch(error){json(res,400,{error:error.message});return true;}
}
return{handle,decorate,hasPhoto:id=>!!db.prepare('SELECT 1 FROM product_gallery WHERE product_id=? LIMIT 1').get(id)};
};
module.exports.identify=identify;
