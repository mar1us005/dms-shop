'use strict';
// The stock import initially left internal HDDs without a component type.
// Only that known unclassified group is changed; external storage is untouched.
function prepare(document){
 const next=structuredClone(document),ids=new Set(next.subcategories.filter(s=>!s.typeKey&&s.slug==='hard-disk-uri').map(s=>s.id));
 for(const s of next.subcategories)if(ids.has(s.id))s.typeKey='ssd';
 for(const p of next.products)if(ids.has(p.subcategoryId))p.type='ssd';
 return{document:next,changed:ids.size,products:next.products.filter(p=>ids.has(p.subcategoryId)).length};
}
module.exports={prepare};
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite'),snapshot=require('./database-snapshot.cjs');
 const root=path.resolve(__dirname,'..'),file=path.join(root,'data','demotrade.sqlite'),db=new DatabaseSync(file);
 try{
  const row=db.prepare('SELECT revision,document FROM catalog WHERE id=1').get(),plan=prepare(JSON.parse(row.document));
  if(!plan.changed){console.log('Internal storage already classified; no changes.');}
  else{
   const folder=path.join(root,'data','backups');fs.mkdirSync(folder,{recursive:true});const backup=path.join(folder,'before-pc-storage-'+Date.now()+'.sqlite');snapshot(file,backup);
   db.exec('BEGIN IMMEDIATE');try{
    if(db.prepare('SELECT revision FROM catalog WHERE id=1').get().revision!==row.revision)throw Error('Catalog changed; retry migration.');
    plan.document.revision=row.revision+1;plan.document.history??=[];plan.document.history.unshift({time:new Date().toISOString(),operator:'migrare locală',title:'HDD interne eligibile pentru PC',changes:[plan.products+' produse; stocurile și prețurile neschimbate']});
    db.prepare('UPDATE catalog SET revision=?,document=? WHERE id=1').run(plan.document.revision,JSON.stringify(plan.document));db.exec('COMMIT');console.log('Classified '+plan.products+' internal HDDs. Verified backup: '+backup);
   }catch(e){db.exec('ROLLBACK');throw e;}
  }
 }finally{db.close();}
}
