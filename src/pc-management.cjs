'use strict';
const pcs=require('./assembled-pcs.cjs'),nom=require('./nomenclator.cjs');
module.exports=(db,json,read,catalog,technical,inventory,bundleQuote,business)=>{
 const pcQuote=(p,choices,products,options={})=>pcs.quote(p,choices,technical.decorate(products),read(),options);
 async function handle(req,res,route,authority,user){
  if(!['/api/admin/pcs','/api/admin/pc-profiles','/api/pc/quote','/api/cart/quote','/api/bundles/quote'].includes(route))return false;
  if(req.method==='GET'&&route==='/api/admin/pcs'){json(res,200,{...read(),products:technical.decorate(read().products)});return true;}
  if(req.method==='GET'&&route==='/api/admin/pc-profiles'){json(res,200,{revision:read().revision,profiles:read().pcProfiles});return true;}
  if(req.headers.origin!==require('./request-origin.cjs')(req,authority)||!String(req.headers['content-type']).startsWith('application/json')){json(res,403,{error:'Cerere nepermisă.'});return true;}
  if(!['POST','PUT','DELETE'].includes(req.method)){json(res,405,{error:'Metodă nepermisă.'});return true;}
  try{
   let bytes=0,chunks=[];for await(const c of req){bytes+=c.length;if(bytes>150000)throw Error('Cerere prea mare.');chunks.push(c);}let data;try{data=JSON.parse(Buffer.concat(chunks));}catch{throw Error('Date invalide.');}if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Date invalide.');
   if(route==='/api/pc/quote'){if(req.method!=='POST')throw Error('Metodă nepermisă.');const products=catalog(req);const q=pcQuote(products.find(p=>p.id===data.id),data.choices||{},products),n=Number(q.available)||0;json(res,200,{...q,available:n<=0?0:n<=2?1:n<=9?3:10});return true;}
   if(route==='/api/cart/quote'){if(req.method!=='POST')throw Error('Metodă nepermisă.');json(res,200,require('./cart-quote.cjs')(data,catalog(req),bundleQuote,{pcQuote,bundlesEnabled:business.read().bundles}));return true;}
   if(route==='/api/bundles/quote'){if(req.method!=='POST')throw Error('Metodă nepermisă.');json(res,200,bundleQuote(data.id,data.pcChoices||{}));return true;}
   if(user?.role!=='admin')throw Error('Doar administratorul poate modifica PC-urile și profilurile.');
   db.exec('BEGIN IMMEDIATE');try{
    const state=read();if(data.revision!==state.revision)throw Error('Catalogul s-a schimbat. Reîncarcă editorul.');
    if(route==='/api/admin/pc-profiles'){
     if(req.method!=='PUT')throw Error('Metodă nepermisă.');
     state.pcProfiles=pcs.profiles(data.profiles,state.products);
     for(const p of state.pcProfiles){if(p.requiredStepIds?.some(id=>!state.configurator.steps.some(s=>s.id===id)))throw Error('Etapă obligatorie necunoscută.');for(const [id,pid] of Object.entries(p.recommended)){const step=state.configurator.steps.find(s=>String(s.id)===id),product=state.products.find(x=>x.id===pid);if(!step||product.subcategoryId!==step.subcategoryId)throw Error('Recomandarea nu corespunde etapei configuratorului.');}}
    }
    else if(req.method==='DELETE'){const p=state.products.find(p=>p.id===data.id&&p.assembly);if(!p)throw Error('PC inexistent.');p.published=false;}
    else{
     if(req.method!=='PUT')throw Error('Metodă nepermisă.');
     const old=data.id?state.products.find(p=>p.id===data.id&&p.assembly):null;if(data.id&&!old)throw Error('PC inexistent.');
     const assembly=pcs.definition(data.assembly,state.products),id=old?.id||Math.max(0,...state.products.map(p=>p.id))+1;
     let category=state.categories.find(c=>c.slug==='calculatoare');if(!category){category={id:Math.max(0,...state.categories.map(c=>c.id))+1,name:'Calculatoare',slug:'calculatoare',sort:state.categories.length+1,active:true,icon:'case'};state.categories.push(category);}
     let sub=state.subcategories.find(s=>s.categoryId===category.id&&s.slug==='pc-'+assembly.profile);if(!sub){sub={id:Math.max(0,...state.subcategories.map(s=>s.id))+1,categoryId:category.id,name:'PC '+assembly.profile,slug:'pc-'+assembly.profile,typeKey:'pc',active:true,sort:state.subcategories.length+1,specificationIds:[]};state.subcategories.push(sub);}
     const p={...old,id,code:String(data.code||'').trim(),name:String(data.name||'').trim(),brand:String(data.brand||'').trim(),spec:String(data.spec||''),type:'pc',price:data.price,sale:null,stock:0,stockOwn:0,stockAccent:0,costOwn:null,costAccent:null,published:!!data.published,isNew:!!data.isNew,isRecommended:false,stockSource:'own',subcategoryId:sub.id,specValueIds:[],warrantyMonths:data.warrantyMonths??24,assembly};
     const warnings=pcs.compatibility(assembly.parts,technical.decorate(state.products),state);
     if(old)state.products[state.products.indexOf(old)]=p;else state.products.push(p);
     const valid=nom.validateDocument(state);state.products=valid.products;state.categories=valid.categories;state.subcategories=valid.subcategories;
     data.savedId=id;data.warnings=warnings;
    }
    state.revision++;state.history.unshift({time:new Date().toISOString(),operator:user.username,title:route.endsWith('profiles')?'Profiluri configurator actualizate':'PC asamblat actualizat',changes:[String(data.savedId||data.id||'')]});
    db.prepare('UPDATE catalog SET revision=?,document=? WHERE id=1').run(state.revision,JSON.stringify(state));db.exec('COMMIT');
    json(res,200,{ok:true,id:data.savedId,revision:state.revision,warnings:data.warnings||[]});
   }catch(e){db.exec('ROLLBACK');throw e;}
  }catch(e){json(res,400,{error:e.message});}return true;
 }
 return{handle,pcQuote};
};
