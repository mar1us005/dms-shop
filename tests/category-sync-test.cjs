"use strict";
const {spawn}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict'),vm=require('node:vm');
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'dms-category-sync-'));
const child=spawn(process.execPath,['server.cjs'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,PORT:'3197',DEMOTRADE_DB:path.join(folder,'test.sqlite')},stdio:['ignore','pipe','pipe'],windowsHide:true});
const base='http://127.0.0.1:3197';
const source=fs.readFileSync(path.join(__dirname,'../public/catalog-menu.js'),'utf8');
const scope={hrefFor:key=>'category.html?category='+encodeURIComponent(key)};
vm.runInNewContext(source.slice(source.indexOf('function groupsFrom('),source.indexOf('let groups=groupsFrom')),scope);
(async()=>{try{
 await new Promise((resolve,reject)=>{child.stdout.once('data',resolve);child.once('error',reject);child.once('exit',c=>reject(Error('Server exit '+c)));setTimeout(()=>reject(Error('Startup timeout')),10000).unref();});
 const setup=await fetch(base+'/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json',Origin:base},body:JSON.stringify({username:'category.tester',password:'Isolated-test-only-3489!'})});
 assert.equal(setup.status,201);
 const cookie=setup.headers.get('set-cookie').split(';')[0];
 let state=await(await fetch(base+'/api/admin/state',{headers:{Cookie:cookie}})).json();
 async function save(){const r=await fetch(base+'/api/admin/state',{method:'PUT',headers:{'Content-Type':'application/json',Origin:base,Cookie:cookie},body:JSON.stringify(state)});const data=await r.json();assert.equal(r.status,200,JSON.stringify(data));state=data;}
 async function menu(){return scope.groupsFrom(await(await fetch(base+'/api/nomenclator')).json());}
 state.configurator.extras=[{id:'test-monitors',name:'Monitoare de test',group:'peripherals',sort:3,active:true,subcategoryIds:[state.subcategories[0].id]}];await save();
 const pilot=state.subcategories.find(s=>s.typeKey==='cpu'),snapshot=JSON.stringify(state.products.map(p=>[p.id,p.specValueIds,p.published,p.price,p.stock]));
 assert.ok(pilot.catalogTemplate,'Pilot metadata exposed to administrator');
 pilot.catalogTemplate.fields[0].filter='advanced';pilot.catalogTemplate.fields[0].order=77;
 await save();
 const publicPilot=(await(await fetch(base+'/api/nomenclator')).json()).subcategories.find(s=>s.id===pilot.id);
 assert.ok(publicPilot.catalogTemplate.fields.some(f=>f.order===77&&f.filter==='advanced'),'Saved template reaches public API');
 assert.equal(JSON.stringify(state.products.map(p=>[p.id,p.specValueIds,p.published,p.price,p.stock])),snapshot,'Template-only save preserves product data');
 const {DatabaseSync}=require('node:sqlite'),probe=new DatabaseSync(path.join(folder,'test.sqlite'),{readOnly:true});
 const rawProducts=()=>JSON.stringify(JSON.parse(probe.prepare('SELECT document FROM catalog WHERE id=1').get().document).products);
 const rawBefore=rawProducts(),currentTemplate=state.subcategories.find(s=>s.id===pilot.id).catalogTemplate;
 currentTemplate.fields[0].order=88;
 const saveTemplate=async(body,headers={Cookie:cookie,Origin:base,'Content-Type':'application/json'})=>fetch(base+'/api/admin/catalog-templates/'+pilot.id,{method:'PUT',headers,body:JSON.stringify(body)});
 const saved=await saveTemplate({revision:state.revision,template:currentTemplate});assert.equal(saved.status,200);state=await saved.json();assert.equal(rawProducts(),rawBefore,'Dedicated template save preserves every raw product field exactly');
 assert.equal((await saveTemplate({revision:state.revision-1,template:currentTemplate})).status,409,'Stale editor rejected');
 assert.equal((await saveTemplate({revision:state.revision,template:currentTemplate},{Origin:'https://invalid.example','Content-Type':'application/json',Cookie:cookie})).status,403,'Origin checked');
 assert.equal((await saveTemplate({revision:state.revision,template:currentTemplate},{Origin:base,'Content-Type':'application/json'})).status,401,'Authentication required');
 const invalidTemplate=structuredClone(currentTemplate);invalidTemplate.fields[0].filter='invalid';assert.equal((await saveTemplate({revision:state.revision,template:invalidTemplate})).status,400);assert.equal(rawProducts(),rawBefore,'Rejected writes preserve data');
 for(const subcategory of state.subcategories){
  assert.ok(subcategory.catalogTemplate,'Every subgroup, including untyped/empty groups, exposes a template');
  const template=structuredClone(subcategory.catalogTemplate);if(template.fields.length&&subcategory.id!==pilot.id){template.fields[0].order=91;template.fields[0].filter='advanced';}
  const response=await fetch(base+'/api/admin/catalog-templates/'+subcategory.id,{method:'PUT',headers:{Cookie:cookie,Origin:base,'Content-Type':'application/json'},body:JSON.stringify({revision:state.revision,template})});
  assert.equal(response.status,200,subcategory.name);state=await response.json();
  assert.equal(rawProducts(),rawBefore,'All-subgroup template saves preserve every raw product field');
 }
 const publicTemplates=await(await fetch(base+'/api/nomenclator')).json();assert.ok(publicTemplates.subcategories.every(s=>s.catalogTemplate));probe.close();
 const oldClient=structuredClone(state);delete oldClient.subcategories.find(s=>s.id===pilot.id).catalogTemplate;
 const legacy=await fetch(base+'/api/admin/state',{method:'PUT',headers:{'Content-Type':'application/json',Origin:base,Cookie:cookie},body:JSON.stringify(oldClient)});assert.equal(legacy.status,200);state=await legacy.json();assert.ok(state.subcategories.find(s=>s.id===pilot.id).catalogTemplate.fields.some(f=>f.order===88),'Old client cannot discard stored template');
 assert.equal(state.configurator.extras[0].name,'Monitoare de test');
 assert.equal((await(await fetch(base+'/api/nomenclator')).json()).configurator.extras[0].name,'Monitoare de test');
 const categoryId=state.categories[0].id,subId=state.subcategories.find(s=>s.categoryId===categoryId).id;
 const category=()=>state.categories.find(c=>c.id===categoryId),sub=()=>state.subcategories.find(s=>s.id===subId);
 category().name='Categorie de test';category().slug='categorie-de-test';category().icon='monitor';category().sort=-1;
 sub().name='Subcategorie de test';sub().menuGroup='Grup editat în admin';sub().sort=-1;
 await save();
 let groups=await menu(),g=groups.find(c=>c.id==='c'+categoryId);
 assert.equal(groups[0].id,g.id);assert.equal(g.name,'Categorie de test');assert.equal(g.icon,'monitor');assert.equal(g.href,'catalog.html?group=categorie-de-test');
 assert.equal(g.children[0].name,'Subcategorie de test');assert.equal(g.children[0].menuGroup,'Grup editat în admin');
 sub().active=false;await save();g=(await menu()).find(c=>c.id==='c'+categoryId);assert.ok(!g.children.some(s=>s.id===subId));
 sub().active=true;category().active=false;await save();assert.ok(!(await menu()).some(c=>c.id==='c'+categoryId));
 category().active=true;
 state.categories.push({id:900,name:'Categorie nouă',slug:'categorie-noua',icon:'generic',sort:99,active:true});
 state.subcategories.push({id:900,categoryId:900,name:'Subcategorie nouă',slug:'subcategorie-noua',typeKey:null,sort:1,active:true,menuGroup:'Grup nou',specificationIds:[]});
 await save();assert.equal((await menu()).find(c=>c.id==='c900').children[0].slug,'subcategorie-noua');
 state.subcategories=state.subcategories.filter(s=>s.id!==900);await save();assert.ok(!(await menu()).some(c=>c.id==='c900'));
 state.categories=state.categories.filter(c=>c.id!==900);await save();assert.ok(!(await menu()).some(c=>c.id==='c900'));
 console.log('PASS admin → database → public API → menu: names, icon, sorting, group, visibility, create/delete and empty categories.');
}finally{child.kill();}})().catch(e=>{console.error(e);process.exitCode=1;});
