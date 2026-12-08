'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {DatabaseSync}=require('node:sqlite');
const nom=require('../src/nomenclator.cjs');
const snapshot=require('./database-snapshot.cjs');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'output','real-stock-2026-10-01');
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
function prepare(){
 const stage=JSON.parse(fs.readFileSync(path.join(dir,'staged.json')));
 if(hash(fs.readFileSync(stage.source))!==stage.sourceHash)throw Error('Fișierul sursă s-a schimbat.');
 const photos=JSON.parse(fs.readFileSync(path.join(dir,'photos.json'))),byCode=new Map(photos.map(p=>[p.code,p]));
 const document=structuredClone(stage.document),placeholder=fs.readFileSync(path.join(dir,'image-pending.png'));
 const featured=['PRO0001','PRO.002969','PRO0180','PRO0024','PRO0040','PRO0075','PRO0057','PRO0104','PRO0038','PRO0610','PRO0002','PRO0015','PRO0022','PRO0041','PRO0260','PRO0195','PRO0174','PRO0168','PRO0030','PRO0083','PRO.003122','PRO0042','PRO0282','PRO0068','PRO0093','PRO.003305','PRO0278','PRO0391','PRO0023','PRO0077','PRO0337','PRO0320','PRO0416','PRO.000462','PRO0115','PRO0118'];
 const gallery=[],provenance=[];
 for(const p of document.products){
  const photo=byCode.get(p.code),bytes=photo?fs.readFileSync(photo.file):placeholder;
  if(photo&&hash(bytes)!==photo.hash)throw Error('Imagine modificată după verificare: '+p.code);
  p.published=true;
  const rank=featured.indexOf(p.code);
  p.isNew=rank>=12&&rank<24;p.isRecommended=rank>=24;
  // Feature real photographs first; do not populate the homepage with pending-image cards.
  if(!photo)p.sale=null;
  if(rank>=0&&rank<12)p.sale=Math.ceil(p.costOwn*1.15/10)*10-1;
  if(p.sale>=p.price)p.sale=null;
  gallery.push({productId:p.id,bytes,hash:hash(bytes),placeholder:!photo});
  provenance.push({...stage.provenance.find(r=>r.id===p.id),photoStatus:photo?'manufacturer-photo':'explicit-test-placeholder',photo:photo||null});
 }
 document.products.sort((a,b)=>{const rank=p=>featured.includes(p.code)?featured.indexOf(p.code):1000+p.id;return rank(a)-rank(b);});
 for(const block of [...document.homepage.hero.slides,...document.homepage.rail])if(block.href?.includes('category=peripheral'))block.href=block.href.replace('category=peripheral','category=periferice');
 const config=nom.validateDocument(document);
 if(config.products.length!==253||new Set(config.products.map(p=>p.code)).size!==253)throw Error('Număr neașteptat de produse.');
 if(config.products.some(p=>p.costOwn<=0||p.stockOwn<=0||p.price<=p.costOwn||p.sale!==null&&p.sale<=p.costOwn))throw Error('Preț sau stoc invalid.');
 if(config.products.some(p=>!nom.specsComplete(config,p)))throw Error('Filtre incomplete.');
 const technical=structuredClone(stage.technical);
 for(const code of ['PRO0001','PRO0002','PRO0616']){const p=config.products.find(p=>p.code===code);technical.push({productId:p.id,type:'cpu',values:{socket:'AM5',integratedGraphics:true}});}
 const bundles=[];
 const add=(name,codes,giftCode)=>{
  const list=codes.map(code=>config.products.find(p=>p.code===code));
  if(list.some(p=>!p||!byCode.has(p.code)))throw Error('Pachet fără produse/fotografii verificate.');
  const parts=list.map(p=>({productId:p.id,quantity:1,gift:p.code===giftCode,priceBani:p.code===giftCode?0:Math.round((p.sale??p.price)*.98*100)}));
  const total=parts.reduce((s,p)=>s+p.priceBani,0),cost=list.reduce((s,p)=>s+Math.round(p.costOwn*100),0);
  if(total<=cost)throw Error('Pachet sub cost: '+name);
  const id='PK-'+crypto.createHash('sha256').update('real-stock-2026-10-01:'+name).digest('hex').slice(0,12).toUpperCase();
  bundles.push({id,name,revision:1,enabled:true,priceBani:total,parts,history:[{time:new Date().toISOString(),operator:'Import catalog test',name,priceBani:total,enabled:true,parts}]});
 };
 add('Carcasă + sursă 1000W',['PRO0101','PRO0075','PRO0098'],'PRO0098');
 add('Memorie DDR5 + SSD 1 TB',['PRO0038','PRO0024']);
 add('Birou: monitor + tastatură + mouse',['PRO0180','PRO0174','PRO0168'],'PRO0168');
 return{stage,document:config,gallery,technical,bundles,provenance};
}
function tableHashes(db){
 const excluded=new Set(['catalog','product_gallery','gallery_versions','product_images','product_technical','bundles','promotions','verified_costs','b2b_prices','audit_history']);
 const result={};
 for(const {name}of db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all())if(!excluded.has(name)){
  const rows=db.prepare('SELECT * FROM "'+name.replace(/"/g,'""')+'"').all();result[name]=hash(JSON.stringify(rows));
 }
 return result;
}
function apply(target,{live=false}={}){
 const plan=prepare();
 const backup=live?path.join(root,'data','before-stock-replacement-'+Date.now()+'.sqlite'):null;
 if(backup)snapshot(target,backup);
 const db=new DatabaseSync(target);db.exec('PRAGMA busy_timeout=5000');
 db.exec('BEGIN IMMEDIATE');
 try{
  const old=JSON.parse(db.prepare('SELECT document FROM catalog WHERE id=1').get().document);
  if(old.revision!==plan.stage.expectedRevision)throw Error('Catalogul a fost modificat. Reconciliere necesară înainte de import.');
  const preserved=tableHashes(db),auditBefore=db.prepare('SELECT id,event FROM audit_history').all(),oldIds=old.products.map(p=>p.id),fresh=new Set(plan.document.products.map(p=>p.id));
  if(oldIds.some(id=>fresh.has(id)))throw Error('ID reutilizat.');
  // Historic orders, movements, quotations and customer records remain untouched.
  for(const table of ['product_gallery','gallery_versions','product_images','product_technical','promotions','verified_costs','b2b_prices']){
   const columns=db.prepare('PRAGMA table_info("'+table+'")').all();
   if(!columns.some(c=>c.name==='product_id'))throw Error('Schemă neașteptată: '+table);
   const del=db.prepare('DELETE FROM '+table+' WHERE product_id=?');for(const id of oldIds)del.run(id);
  }
  db.prepare('DELETE FROM bundles').run();
  const now=new Date().toISOString(),operator='Import catalog test 2026-10-01';
  const insert=db.prepare('INSERT INTO product_gallery VALUES(?,?,?,?,?,?,?,?)');
  for(const image of plan.gallery){insert.run(crypto.randomUUID(),image.productId,0,'image/png',image.bytes,image.hash,now,image.placeholder?'TEST: fotografie în curs de actualizare':operator);db.prepare('INSERT INTO gallery_versions VALUES(?,1)').run(image.productId);}
  for(const t of plan.technical)db.prepare('INSERT INTO product_technical VALUES(?,?,1,?)').run(t.productId,t.type,JSON.stringify(t.values));
  for(const b of plan.bundles)db.prepare('INSERT INTO bundles VALUES(?,?,?)').run(b.id,b.revision,JSON.stringify(b));
  const next={...plan.document,revision:old.revision+1,history:[{time:now,operator,title:'Catalog de TEST înlocuit din stocul real',changes:[`${plan.document.products.length} produse, ${plan.document.categories.length} categorii, ${plan.document.subcategories.length} subcategorii`,`${plan.gallery.filter(i=>!i.placeholder).length} fotografii de producător; ${plan.gallery.filter(i=>i.placeholder).length} imagini lipsă marcate explicit`,`Costuri din XLS, cu TVA; prețuri și reduceri demonstrative, nu istoric comercial real. Monedă presupusă MDL.`,`5 poziții cu stoc sau cost nepozitiv omise. Garanțiile necunoscute rămân necompletate.`,'Pachetele vechi au fost înlocuite. Comenzile și conturile au fost păstrate.']},...old.history].slice(0,500)};
  db.prepare('UPDATE catalog SET revision=?,document=? WHERE id=1').run(next.revision,JSON.stringify(next));
  const after=tableHashes(db),changed=Object.keys(preserved).filter(key=>after[key]!==preserved[key]);
  if(changed.length)throw Error('Date din afara catalogului au fost schimbate: '+changed.join(', '));
  const auditAfter=new Map(db.prepare('SELECT id,event FROM audit_history').all().map(r=>[r.id,r.event]));
  if(auditBefore.some(r=>auditAfter.get(r.id)!==r.event))throw Error('Istoricul de audit a fost alterat.');
  if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Integritate invalidă.');
  db.exec('COMMIT');
  const report={appliedAt:now,target,backup,products:next.products.length,quantity:next.products.reduce((s,p)=>s+p.stockOwn,0),manufacturerPhotos:plan.gallery.filter(i=>!i.placeholder).length,placeholders:plan.gallery.filter(i=>i.placeholder).length,bundles:plan.bundles.length,skipped:plan.stage.skipped,preservedTables:Object.keys(preserved),revision:next.revision};
  fs.writeFileSync(path.join(dir,live?'import-result.json':'trial-result.json'),JSON.stringify(report,null,2));
  fs.writeFileSync(path.join(dir,'provenance.json'),JSON.stringify(plan.provenance,null,2));
  console.log(JSON.stringify(report,null,2));return report;
 }catch(e){try{db.exec('ROLLBACK');}catch{}throw e;}finally{db.close();}
}
module.exports={prepare,apply};
if(require.main===module){const mode=process.argv[2];if(mode==='trial'){
 const trial=path.join(dir,'trial-'+Date.now()+'.sqlite');snapshot(path.join(root,'data','demotrade.sqlite'),trial);apply(trial);
}else if(mode==='apply')apply(path.join(root,'data','demotrade.sqlite'),{live:true});else throw Error('Utilizare: trial | apply');}
