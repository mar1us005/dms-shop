'use strict';
// Local catalog examples. Uses the same validation/save handler as the admin;
// never creates accounts, orders, or separate physical stock.
const fs=require('node:fs'),path=require('node:path'),{Readable}=require('node:stream');
const {DatabaseSync}=require('node:sqlite'),nom=require('../src/nomenclator.cjs'),pcs=require('../src/assembled-pcs.cjs');
const root=path.resolve(__dirname,'..'),file=path.join(root,'data','demotrade.sqlite');
const examples=[
 {code:'DEMO-PC-OFFICE',name:'PC Office Start — i3 / 8 GB / SSD 500 GB',profile:'office',ids:[10085,10012,10211,10231,10197,10047,10072],fee:300,options:[{name:'Memorie RAM',mode:'replace',baseProductId:10211,productIds:[10208,10210]},{name:'SSD principal',mode:'replace',baseProductId:10231,productIds:[10235,10239]},{name:'Stocare suplimentară',mode:'add',quantity:1,productIds:[10232,10133]}]},
 {code:'DEMO-PC-GAMING',name:'PC Gaming Balance — Ryzen 5 / RTX 5060 / 32 GB',profile:'gaming',ids:[10083,10011,10214,10113,10235,10195,10054,10071],fee:500,options:[{name:'Memorie RAM',mode:'replace',baseProductId:10214,productIds:[10216,10217]},{name:'SSD principal',mode:'replace',baseProductId:10235,productIds:[10239,10240]},{name:'Stocare suplimentară',mode:'add',quantity:1,productIds:[10231,10133]}]},
 {code:'DEMO-PC-PRO',name:'PC Gaming Pro — Ryzen 7 X3D / RTX 5070 / 32 GB',profile:'gaming',ids:[10084,10010,10218,10120,10239,10195,10054,10060],fee:700,options:[{name:'Memorie RAM',mode:'replace',baseProductId:10218,productIds:[10216,10217]},{name:'SSD principal',mode:'replace',baseProductId:10239,productIds:[10240]},{name:'Stocare suplimentară',mode:'add',quantity:1,productIds:[10231,10133]}]}
];
async function main(){
 const db=new DatabaseSync(file);try{
  const read=()=>nom.ensureDocument(JSON.parse(db.prepare('SELECT document FROM catalog WHERE id=1').get().document));
  // Admin validation normalizes an absent assembly field to null.
  const physical=()=>JSON.stringify(read().products.filter(p=>!p.assembly).map(p=>({...p,assembly:null})));
  const before=physical();
  const missing=examples.filter(e=>!read().products.some(p=>p.code===e.code));
  if(missing.length){const folder=path.join(root,'data','backups');fs.mkdirSync(folder,{recursive:true});const backup=path.join(folder,'before-demo-pcs-'+Date.now()+'.sqlite');require('./database-snapshot.cjs')(file,backup);console.log('Backup: '+backup);}
  const technical=require('../src/technical.cjs')(db,()=>{},read,()=>[]);
  let response;
  const management=require('../src/pc-management.cjs')(db,(_res,status,body)=>{response={status,body};},read,()=>[],technical);
  // Validate every base and selectable upgrade before making any writes.
  for(const e of missing){const products=technical.decorate(read().products),assembly=pcs.definition({parts:e.ids.map(productId=>({productId,quantity:1})),options:e.options,pricing:'components',feeBani:e.fee*100,profile:e.profile},products);
   const p=pcs.derive([...products,{id:-1,name:e.name,price:1,assembly}]).at(-1);
   pcs.quote(p,{},products,read());
   for(const o of assembly.options)for(const id of o.productIds)pcs.quote(p,{[o.id]:id},products,read());
   pcs.quote(p,Object.fromEntries(assembly.options.map(o=>[o.id,o.productIds[0]])),products,read());
  }
  for(const e of missing){const state=read(),price=e.fee+e.ids.reduce((s,id)=>{const p=state.products.find(p=>p.id===id);return s+(p.sale??p.price);},0);
   const data={revision:state.revision,code:e.code,name:e.name,brand:'Configurație demonstrativă',spec:'Exemplu pentru testarea site-ului, compus din stocul componentelor. Fără sistem de operare inclus. Preț calculat din componente + asamblare demonstrativă '+e.fee+' MDL. Specificațiile incomplete, versiunea BIOS și spațiul pentru componente/stocare trebuie verificate înainte de asamblarea reală.',price,published:true,isNew:true,warrantyMonths:24,assembly:{parts:e.ids.map(productId=>({productId,quantity:1})),options:e.options,pricing:'components',feeBani:e.fee*100,profile:e.profile}};
   const req=Readable.from([Buffer.from(JSON.stringify(data))]);req.method='PUT';req.headers={origin:'http://127.0.0.1:3000','content-type':'application/json'};
   await management.handle(req,{},'/api/admin/pcs','127.0.0.1:3000',{role:'admin',username:'exemple locale'});
   if(response.status!==200)throw Error(response.body.error);console.log(JSON.stringify({code:e.code,...response.body}));
  }
  if(physical()!==before)throw Error('Unexpected physical catalog change.');
  console.log('Verified: physical products and their stocks unchanged.');
 }finally{db.close();}
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
