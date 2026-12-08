const crypto=require('node:crypto');
module.exports=(db,json,read)=>{
db.exec('CREATE TABLE IF NOT EXISTS purchase_entries (id TEXT PRIMARY KEY, request_key TEXT UNIQUE NOT NULL, request_hash TEXT NOT NULL, document TEXT NOT NULL)');
async function handle(req,res,route,authority,user){
if(route.startsWith('/api/admin/purchases/')&&req.method==='PATCH'){
if(req.headers.origin!==require('./request-origin.cjs')(req,authority)||!String(req.headers['content-type']).startsWith('application/json')){json(res,403,{error:'Cerere nepermisă.'});return true;}
try{let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>4096)throw Error('Cerere prea mare.');chunks.push(chunk);}const data=JSON.parse(Buffer.concat(chunks).toString());if(data?.status!=='anulata'||typeof data.reason!=='string'||data.reason.trim().length<5||data.reason.length>500)throw Error('Introdu un motiv de anulare de 5–500 caractere.');const id=route.split('/').pop(),row=db.prepare('SELECT document FROM purchase_entries WHERE id=?').get(id);if(!row){json(res,404,{error:'Intrarea nu există.'});return true;}const entry=JSON.parse(row.document);if(entry.cancellation){if(entry.cancellation.reason!==data.reason.trim()){json(res,409,{error:'Intrarea a fost deja anulată. Motivul inițial este păstrat.'});return true;}json(res,200,entry);return true;}entry.status='anulata';entry.cancellation={reason:data.reason.trim(),operator:user.username,time:new Date().toISOString()};db.prepare('UPDATE purchase_entries SET document=? WHERE id=?').run(JSON.stringify(entry),id);json(res,200,entry);return true;}catch(error){json(res,400,{error:error.message});return true;}}
if(route!=='/api/admin/purchases')return false;
if(req.method==='GET'){json(res,200,{entries:db.prepare('SELECT document FROM purchase_entries ORDER BY rowid DESC').all().map(r=>JSON.parse(r.document))});return true;}
if(req.method!=='POST'){json(res,405,{error:'Înregistrările sunt păstrate în istoric și nu pot fi șterse sau modificate în această versiune.'});return true;}
if(req.headers.origin!==require('./request-origin.cjs')(req,authority)||!String(req.headers['content-type']).startsWith('application/json')){json(res,403,{error:'Cerere nepermisă.'});return true;}
try{let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>8192)throw Error('Cerere prea mare.');chunks.push(chunk);}const data=JSON.parse(Buffer.concat(chunks).toString());
if(!data||!Number.isSafeInteger(data.productId)||!Number.isSafeInteger(data.quantity)||data.quantity<1||data.quantity>100000000)throw Error('Produsul și cantitatea trebuie să fie valide.');
if(typeof data.unitCost!=='string'||!/^\d{1,8}(\.\d{1,2})?$/.test(data.unitCost))throw Error('Costul unitar trebuie să fie pozitiv, cu maximum două zecimale.');
const [whole,decimals='']=data.unitCost.split('.'),unitBani=Number(whole)*100+Number(decimals.padEnd(2,'0'));if(unitBani<=0||!Number.isSafeInteger(unitBani*data.quantity))throw Error('Valoarea intrării este invalidă sau prea mare.');
if(typeof data.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(data.date)||!Number.isFinite(Date.parse(data.date))||new Date(data.date).toISOString().slice(0,10)!==data.date)throw Error('Data intrării este invalidă.');
for(const [field,max] of [['reference',120],['supplier',180],['note',1000]])if(typeof data[field]!=='string'||data[field].length>max)throw Error('Documentul, furnizorul sau nota sunt invalide.');
const key=req.headers['idempotency-key'];if(typeof key!=='string'||!/^[a-zA-Z0-9-]{20,80}$/.test(key))throw Error('Identificatorul cererii lipsește.');
const digest=crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex'),prior=db.prepare('SELECT request_hash,document FROM purchase_entries WHERE request_key=?').get(key);if(prior){if(prior.request_hash!==digest){json(res,409,{error:'Cererea a fost schimbată. Reîncearcă înregistrarea.'});return true;}json(res,200,JSON.parse(prior.document));return true;}
const product=read().products.find(p=>p.id===data.productId);if(!product)throw Error('Produsul nu există.');
const entry={id:'IN-'+crypto.randomBytes(6).toString('hex').toUpperCase(),productId:product.id,code:product.code,name:product.name,date:data.date,quantity:data.quantity,unitBani,totalBani:unitBani*data.quantity,reference:data.reference.trim(),supplier:data.supplier.trim(),note:data.note.trim(),created:new Date().toISOString(),operator:user.username};
db.prepare('INSERT INTO purchase_entries VALUES(?,?,?,?)').run(entry.id,key,digest,JSON.stringify(entry));json(res,201,entry);return true;
}catch(error){json(res,400,{error:error.message==='Unexpected end of JSON input'?'Date invalide.':error.message});return true;}
}return{handle};
};
