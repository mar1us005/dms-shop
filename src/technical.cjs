const schema=require('../public/config-schema.js'),{evaluate}=require('./compatibility.cjs');
const accentContent=require('./accent-content.cjs');
module.exports=(db,json,read,publicCatalog)=>{
db.exec('CREATE TABLE IF NOT EXISTS product_technical (product_id INTEGER PRIMARY KEY, category TEXT NOT NULL, revision INTEGER NOT NULL, document TEXT NOT NULL)');
accentContent.ensure(db);
function decorate(products){const specs=new Map(db.prepare('SELECT * FROM product_technical').all().map(r=>[r.product_id,r]));return accentContent.decorate(db,products.map(p=>({...p,technical:specs.get(p.id)?.category===p.type?JSON.parse(specs.get(p.id).document):{}})),read());}
function valuesComplete(type,values){
  const fields=schema[type];
  if(!fields)return true;
  const data=values||{};
  return Object.entries(fields).every(([key])=>{
    if(key==='cpuCodes')return true;
    const v=data[key];
    if(v===undefined||v===null||v==='')return false;
    if(Array.isArray(v)&&!v.length)return false;
    return true;
  });
}
function isComplete(p){
  const row=db.prepare('SELECT category,document FROM product_technical WHERE product_id=?').get(p.id);
  const values=row&&row.category===p.type?JSON.parse(row.document):{};
  return valuesComplete(p.type,values);
}
// Validarea unei configurații (compatibilitate, stoc, prețuri, rânduri, suplimente) — folosită de configurator și de „Cumpără într-un clic”.
function quote(data,req){if(!data||!data.selection||typeof data.selection!=='object'||Array.isArray(data.selection))throw Error('Configurație invalidă.');const state=read(),profile=state.pcProfiles.find(p=>p.id===(data.profile||'custom'));if(!profile)throw Error('Profil configurator invalid.');const products=decorate(publicCatalog(req)).filter(p=>!p.assembly&&(profile.id==='custom'||profile.productIds.includes(p.id)));const configured={...state,configurator:{...state.configurator,steps:state.configurator.steps.map(s=>({...s,required:false}))}};const quantities=data.quantities===undefined?{}:data.quantities;if(!quantities||typeof quantities!=='object'||Array.isArray(quantities)||Object.values(quantities).some(v=>!Number.isSafeInteger(v)||v<1||v>10))throw Error('Cantitate invalidă în configurație.');const extrasApi=require('../public/config-extras.js');const out=extrasApi.evaluate(extrasApi.evaluateRows(evaluate(data.selection,products,data.cart||{},configured,quantities),data.rows||{},data.selection,products,data.cart||{},configured),data.extras||{},decorate(publicCatalog(req)),data.cart||{},configured);return{...out,missing:[],canAdd:out.canAdd&&out.items.length>0};}
async function handle(req,res,route,authority){const match=route.match(/^\/api\/admin\/products\/(\d+)\/technical$/),configuration=route==='/api/configuration/validate';if(!match&&!configuration)return false;
const p=match?read().products.find(p=>p.id===Number(match[1])):null;if(match&&!p){json(res,404,{error:'Salvează produsul înainte de completarea specificațiilor.'});return true;}
if(match&&req.method==='GET'){const row=db.prepare('SELECT * FROM product_technical WHERE product_id=?').get(p.id);json(res,200,{type:p.type,revision:row?.revision??0,values:row?.category===p.type?JSON.parse(row.document):{},supplierSpecifications:decorate([p])[0].supplierSpecifications||[]});return true;}
if(req.headers.origin!==require('./request-origin.cjs')(req,authority)||!String(req.headers['content-type']).startsWith('application/json')){json(res,403,{error:'Cerere nepermisă.'});return true;}
if((match&&req.method!=='PUT')||(configuration&&req.method!=='POST')){json(res,405,{error:'Metodă nepermisă.'});return true;}
try{let chunks=[],size=0;for await(const chunk of req){size+=chunk.length;if(size>64000)throw Error('Cerere prea mare.');chunks.push(chunk);}const data=JSON.parse(Buffer.concat(chunks).toString());if(!data||typeof data!=='object')throw Error('Date invalide.');if(configuration){json(res,200,quote(data,req));return true;}
if(data.type!==p.type){json(res,409,{error:'Categoria s-a schimbat. Redeschide editorul.'});return true;}if(!data.values||typeof data.values!=='object'||!Number.isSafeInteger(data.revision))throw Error('Specificații invalide.');const values={};for(const [key,field] of Object.entries(schema[p.type]||{})){const value=data.values[key];if(value===undefined||value===null||value==='')continue;const [label,type,options]=field;let valid=false;if(type==='number')valid=Number.isSafeInteger(value)&&value>=0&&value<=100000;if(type==='boolean')valid=typeof value==='boolean';if(type==='text')valid=typeof value==='string'&&value.trim().length>0&&value.length<=80;if(type==='select')valid=options.includes(value);if(type==='list')valid=Array.isArray(value)&&value.length<=1000&&value.every(v=>typeof v==='string'&&v.trim().length>0&&v.length<=80);if(!valid)throw Error(`Valoare invalidă: ${label}`);values[key]=type==='text'?value.trim():type==='list'?[...new Set(value.map(v=>v.trim()))]:value;}
const old=db.prepare('SELECT revision FROM product_technical WHERE product_id=?').get(p.id);if((old?.revision??0)!==data.revision){json(res,409,{error:'Specificațiile au fost schimbate în altă filă. Redeschide editorul.'});return true;}db.prepare('INSERT OR REPLACE INTO product_technical VALUES(?,?,?,?)').run(p.id,p.type,data.revision+1,JSON.stringify(values));json(res,200,{revision:data.revision+1,values});return true;
}catch(error){json(res,400,{error:error.message});return true;}}
return{handle,decorate,isComplete,valuesComplete,quote};};
