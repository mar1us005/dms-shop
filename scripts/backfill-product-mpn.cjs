'use strict';
const path=require('node:path'),assert=require('node:assert/strict');
const {DatabaseSync,backup}=require('node:sqlite');
async function run(){
 const root=path.resolve(__dirname,'..'),db=new DatabaseSync(process.env.DEMOTRADE_DB||path.join(root,'data/demotrade.sqlite'));
 db.exec('PRAGMA busy_timeout=10000');
 try{
  const row=db.prepare('SELECT revision,document FROM catalog WHERE id=1').get(),state=JSON.parse(row.document),previous=structuredClone(state);
  const content=new Map(db.prepare('SELECT product_id,accent_id,document FROM accent_product_content').all().map(r=>[r.product_id,r]));
  const changes=[];
  for(const p of state.products){
   if(!p.accentId)continue;
   const r=content.get(p.id),specs=r?.accent_id===p.accentId?JSON.parse(r.document).specifications:[];
   if(require('../src/product-mpn.cjs').fill(p,specs,p.accentSupplier?.id===p.accentId?p.accentSupplier.article:''))changes.push(p.code+' · Cod producător: '+p.mpn);
  }
  require('../src/nomenclator.cjs').validateDocument(state);
  for(let i=0;i<state.products.length;i++){const {mpn:a,...before}=previous.products[i],{mpn:b,...after}=state.products[i];assert.deepEqual(after,before);}
  if(!changes.length){console.log('Niciun cod nou de completat.');return;}
  const backupPath=path.join(root,'output/before-product-mpn-'+new Date().toISOString().replace(/[:.]/g,'-')+'.sqlite');await backup(db,backupPath);
  db.exec('BEGIN IMMEDIATE');try{
   if(db.prepare('SELECT revision FROM catalog WHERE id=1').get().revision!==row.revision)throw Error('Catalog modificat; repetă completarea.');
   state.revision=row.revision+1;state.history ||= [];state.history.unshift({time:new Date().toISOString(),operator:'Accent API',title:'Completare coduri producător',changes});state.history=state.history.slice(0,500);
   db.prepare('UPDATE catalog SET revision=?,document=? WHERE id=1').run(state.revision,JSON.stringify(state));db.exec('COMMIT');
  }catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e;}
  console.log(JSON.stringify({updated:changes.length,backup:backupPath}));
 }finally{db.close();}
}
if(require.main===module)run().catch(e=>{console.error(e.message);process.exitCode=1;});module.exports={run};
