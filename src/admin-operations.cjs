const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {once}=require('node:events');
const {DatabaseSync,backup}=require('node:sqlite');
// Apar singure la pornire prin migrări, deci o copie mai veche fără ele rămâne restaurabilă.
const MIGRATED={login_attempts:null,order_stock_adjustments:['source','unpublished']};
const SCOPES={catalog:'Produse și nomenclator',prices:'Prețuri și promoții',orders:'Comenzi și documente',inventory:'Stoc și achiziții',bundles:'Pachete',contact:'Chat și contact',design:'Design și conținut',technical:'Compatibilitate'};
async function body(req){
 if(!String(req.headers['content-type']).startsWith('application/json'))throw Error('Se acceptă JSON.');
 let bytes=0,chunks=[];for await(const c of req){bytes+=c.length;if(bytes>131072)throw Error('Cerere prea mare.');chunks.push(c);}return JSON.parse(Buffer.concat(chunks).toString()||'{}');
}
module.exports=function(db,dbPath,json,cloudBackups){
 db.exec(`CREATE TABLE IF NOT EXISTS operation_audit(id INTEGER PRIMARY KEY,at TEXT NOT NULL,actor TEXT NOT NULL,method TEXT NOT NULL,route TEXT NOT NULL,status INTEGER NOT NULL);
 CREATE TRIGGER IF NOT EXISTS operation_audit_no_delete BEFORE DELETE ON operation_audit BEGIN SELECT RAISE(ABORT,'Audit protejat'); END;
 CREATE TRIGGER IF NOT EXISTS operation_audit_no_update BEFORE UPDATE ON operation_audit BEGIN SELECT RAISE(ABORT,'Audit protejat'); END;
 CREATE TABLE IF NOT EXISTS operator_permissions(user_id INTEGER PRIMARY KEY,revision INTEGER NOT NULL,document TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS backup_settings(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL,document TEXT NOT NULL);
 INSERT OR IGNORE INTO backup_settings VALUES(1,0,'{"enabled":false,"hours":24,"lastSuccess":null,"lastError":null}');`);
 const folder=cloudBackups?null:path.join(path.dirname(path.resolve(dbPath)),'managed-backups');if(folder)fs.mkdirSync(folder,{recursive:true});
 let busy=false,closed=false;
 const record=(actor,method,route,status)=>db.prepare('INSERT INTO operation_audit(at,actor,method,route,status) VALUES(?,?,?,?,?)').run(new Date().toISOString(),actor||'anonim',method,route,status);
 const permissions=user=>user?.role==='admin'?Object.keys(SCOPES):JSON.parse(db.prepare('SELECT document FROM operator_permissions WHERE user_id=?').get(user?.id??-1)?.document||JSON.stringify(Object.keys(SCOPES)));
 const can=(user,key)=>user?.role==='admin'||permissions(user).includes(key);
 function scope(route){
  if(/\/orders(?:\/|$)|\/mail(?:\/|$)/.test(route))return 'orders';
  if(/\/stock-import\/|\/inventory|\/purchases|\/accent\//.test(route))return 'inventory';
  if(/\/bundles/.test(route))return 'bundles';
  if(/\/contact/.test(route))return 'contact';
  if(/\/campaigns|\/site-content|\/i18n/.test(route))return 'design';
  if(/\/competitor-prices|\/promotions/.test(route))return 'prices';
  if(/\/technical|\/specs|\/pc-profiles/.test(route))return 'technical';
  if(/\/pcs(?:\/|$)/.test(route))return 'catalog';
  if(/\/catalog-templates(?:\/|$)/.test(route))return 'catalog';
  if(/\/images|\/gallery|\/products/.test(route))return 'catalog';
  return null;
 }
 function guard(user,route,method){const key=scope(route);return !key||can(user,key);}
 function checkState(user,before,after){
  const changed=(a,b)=>JSON.stringify(a??null)!==JSON.stringify(b??null);
  const requireScope=key=>{if(!can(user,key))throw Error('Nu ai permisiunea: '+SCOPES[key]);};
  for(const key of ['categories','subcategories','specifications','specificationValues'])if(changed(before[key],after[key]))requireScope('catalog');
  if(changed(before.homepage,after.homepage))requireScope('design');
  if(changed(before.configurator,after.configurator)||changed(before.pcProfiles,after.pcProfiles))requireScope('technical');
  const old=new Map(before.products.map(p=>[p.id,p]));
  if(before.products.length!==after.products.length)requireScope('catalog');
  for(const p of after.products){const prev=old.get(p.id);if(!prev){requireScope('catalog');continue;}
   for(const key of new Set([...Object.keys(prev),...Object.keys(p)])){
    if(['image','images','technical'].includes(key)||!changed(prev[key],p[key]))continue;
    requireScope(['price','sale','cost','costOwn','costAccent','costAccentUsd','competitors','published','isNew','isRecommended'].includes(key)?'prices':['stock','stockOwn','stockAccent','stockSource'].includes(key)?'inventory':'catalog');
   }
  }
 }
 function validate(candidate){
  const check=new DatabaseSync(candidate,{readOnly:true});
  try{
   if(check.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||check.prepare('PRAGMA foreign_key_check').all().length)throw Error('Integritatea bazei este invalidă.');
   for(const {name} of db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all()){
    const safe='"'+name.replaceAll('"','""')+'"';
    const required=db.prepare('PRAGMA table_info('+safe+')').all(),actual=check.prepare('PRAGMA table_info('+safe+')').all();
    if(MIGRATED[name]===null&&!actual.length)continue;
    if(required.some(c=>!MIGRATED[name]?.includes(c.name)&&!actual.some(a=>a.name===c.name&&a.type===c.type&&a.pk===c.pk&&a.notnull===c.notnull)))throw Error('Schema incompatibilă: '+name);
    if(actual.some(c=>c.name==='document')&&check.prepare('SELECT 1 FROM '+safe+' WHERE NOT json_valid(document) LIMIT 1').get())throw Error('Document JSON invalid: '+name);
   }
   for(const {name,sql} of db.prepare("SELECT name,sql FROM sqlite_master WHERE type='trigger'").all()){
    if(check.prepare("SELECT sql FROM sqlite_master WHERE type='trigger' AND name=?").get(name)?.sql!==sql)throw Error('Protecție incompatibilă: '+name);
   }
   const row=check.prepare('SELECT revision,document FROM catalog WHERE id=1').get();
   if(!row)throw Error('Catalog lipsă.');
   require('./nomenclator.cjs').validateDocument(JSON.parse(row.document));
   if(!check.prepare("SELECT id FROM admin_users WHERE role='admin' AND active=1 LIMIT 1").get())throw Error('Lipsește administratorul activ.');
   return true;
  }finally{check.close();}
 }
 const readSettings=()=>{const r=db.prepare('SELECT * FROM backup_settings WHERE id=1').get();return {...JSON.parse(r.document),revision:r.revision};};
 function statusUpdate(fields){const s=readSettings();delete s.revision;db.prepare('UPDATE backup_settings SET document=? WHERE id=1').run(JSON.stringify({...s,...fields}));}
 const fileOf=id=>{if(!/^dms-[a-z0-9-]+\.sqlite$/.test(id))throw Error('Identificator invalid.');return path.join(folder,id);};
 async function create(actor){
  if(busy)throw Error('O copie este deja în curs.');busy=true;
  const id='dms-'+Date.now()+'-'+crypto.randomBytes(4).toString('hex')+'.sqlite',file=fileOf(id);
  try{await backup(db,file);validate(file);statusUpdate({lastSuccess:new Date().toISOString(),lastError:null});record(actor,'BACKUP','/backup/'+id,200);return {id,bytes:fs.statSync(file).size};}
  catch(e){statusUpdate({lastError:e.message});record(actor,'BACKUP','/backup',500);throw e;}finally{busy=false;}
 }
 let lastAttempt=0;
 const timer=cloudBackups?null:setInterval(async()=>{if(closed||busy||Date.now()-lastAttempt<300000)return;const s=readSettings();if(!s.enabled||(s.lastSuccess&&Date.now()-Date.parse(s.lastSuccess)<s.hours*3600000))return;lastAttempt=Date.now();
  try{await create('programare');}catch{}},60000);if(timer)timer.unref();
 async function handle(req,res,route,authority,user){
  if(!route.startsWith('/api/admin/operations'))return false;
  if(route==='/api/admin/operations/me'&&req.method==='GET'){json(res,200,{scopes:SCOPES,permissions:permissions(user),admin:user.role==='admin'});return true;}
  if(user.role!=='admin'){json(res,403,{error:'Doar administratorul are acces la această secțiune.'});return true;}
  try{
   if(!['GET','HEAD'].includes(req.method)&&req.headers.origin!==require('./request-origin.cjs')(req,authority)){json(res,403,{error:'Origine nepermisă.'});return true;}
   if(cloudBackups&&/^\/api\/admin\/operations\/(?:backups|backup-settings|restore|download\/)/.test(route))return await cloudBackups.handle(req,res,route,user,{readSettings,statusUpdate,record,json});
   if(route==='/api/admin/operations/backups'&&req.method==='GET'){
    json(res,200,{settings:readSettings(),busy,backups:fs.readdirSync(folder).filter(n=>/^dms-[a-z0-9-]+\.sqlite$/.test(n)).map(id=>({id,bytes:fs.statSync(fileOf(id)).size})).sort((a,b)=>b.id.localeCompare(a.id))});return true;
   }
   if(route==='/api/admin/operations/backups'&&req.method==='POST'){json(res,201,await create(user.username));return true;}
   if(route==='/api/admin/operations/backup-settings'&&req.method==='PUT'){
    const b=await body(req),s=readSettings();if(b.revision!==s.revision){json(res,409,{error:'Setări modificate în altă filă.'});return true;}
    if(typeof b.enabled!=='boolean'||![6,12,24,48,168].includes(b.hours))throw Error('Interval invalid.');
    delete s.revision;db.prepare('UPDATE backup_settings SET revision=revision+1,document=? WHERE id=1').run(JSON.stringify({...s,enabled:b.enabled,hours:b.hours}));json(res,200,readSettings());return true;
   }
   if(route==='/api/admin/operations/restore'&&req.method==='POST'){
    const b=await body(req),source=fileOf(b.id);if(!fs.existsSync(source))throw Error('Copia nu există.');validate(source);
    const target=path.join(folder,'restore-'+Date.now()+'-'+crypto.randomBytes(4).toString('hex')+'.sqlite');
    const restoredSource=new DatabaseSync(source,{readOnly:true});
    try{await backup(restoredSource,target);}finally{restoredSource.close();}
    // The live DB is never swapped from a running HTTP request.
    validate(target);json(res,201,{file:path.basename(target),message:'Copie restaurată și validată. Activarea necesită oprire controlată și pornire cu DEMOTRADE_DB către acest fișier; baza activă nu a fost schimbată.'});return true;
   }
   if(route.startsWith('/api/admin/operations/download/')&&req.method==='GET'){
    const id=route.split('/').pop(),file=fileOf(id);if(!fs.existsSync(file)){json(res,404,{error:'Copia nu există.'});return true;}
    res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Disposition':`attachment; filename="${id}"`,'Cache-Control':'no-store'});fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);return true;
   }
   if(route==='/api/admin/operations/permissions'&&req.method==='GET'){
    json(res,200,{scopes:SCOPES,users:db.prepare('SELECT id,username,role FROM admin_users WHERE active=1').all().map(u=>({...u,permissions:permissions(u),revision:db.prepare('SELECT revision FROM operator_permissions WHERE user_id=?').get(u.id)?.revision||0}))});return true;
   }
   if(route==='/api/admin/operations/permissions'&&req.method==='PUT'){
    const b=await body(req),u=db.prepare('SELECT id,role FROM admin_users WHERE id=? AND active=1').get(b.id);
    if(!u||u.role==='admin')throw Error('Administratorii păstrează accesul complet.');
    if(!Array.isArray(b.permissions)||b.permissions.some(k=>!Object.hasOwn(SCOPES,k)))throw Error('Permisiuni invalide.');
    const old=db.prepare('SELECT revision FROM operator_permissions WHERE user_id=?').get(u.id)?.revision||0;
    if(old!==b.revision){json(res,409,{error:'Permisiuni modificate în altă filă.'});return true;}
    db.prepare('INSERT INTO operator_permissions VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET revision=excluded.revision,document=excluded.document').run(u.id,old+1,JSON.stringify([...new Set(b.permissions)]));json(res,200,{ok:true});return true;
   }
   if(route==='/api/admin/operations/audit'&&req.method==='GET'){
    const q=new URL(req.url,'http://local').searchParams,after=Number(q.get('after')||0),limit=Math.min(200,Math.max(1,Number(q.get('limit')||50)));
    if(!Number.isSafeInteger(after)||!Number.isSafeInteger(limit))throw Error('Paginare invalidă.');
    const rows=db.prepare('SELECT * FROM operation_audit WHERE id>? ORDER BY id LIMIT ?').all(after,limit);json(res,200,{rows,next:rows.at(-1)?.id||after});return true;
   }
   json(res,404,{error:'Operațiune necunoscută.'});return true;
  }catch(e){json(res,400,{error:e.message});return true;}
 }
 async function exportHistory(req,res){
  const q=new URL(req.url,'http://local').searchParams,from=q.get('from')||'',to=q.get('to')||'9999';
  if((from&&!/^\d{4}-\d{2}-\d{2}(?:T[\d:.]+Z)?$/.test(from))||(to!=='9999'&&!/^\d{4}-\d{2}-\d{2}(?:T[\d:.]+Z)?$/.test(to))||from>to)return json(res,400,{error:'Interval invalid.'});
  res.writeHead(200,{'Content-Type':'application/x-ndjson','Content-Disposition':'attachment; filename="dms-audit.ndjson"','Cache-Control':'no-store'});
  const controller=new AbortController();res.once('close',()=>controller.abort());
  try{
   for(const row of db.prepare('SELECT id,archived_at,event FROM audit_history WHERE archived_at>=? AND archived_at<=? ORDER BY id').iterate(from,to)){
    if(res.destroyed)break;if(!res.write(JSON.stringify({kind:'catalog',...row,event:JSON.parse(row.event)})+'\n'))await once(res,'drain',{signal:controller.signal});
   }
   for(const row of db.prepare('SELECT * FROM operation_audit WHERE at>=? AND at<=? ORDER BY id').iterate(from,to)){
    if(res.destroyed)break;if(!res.write(JSON.stringify({kind:'operation',...row})+'\n'))await once(res,'drain',{signal:controller.signal});
   }
  }catch(e){if(!res.destroyed)throw e;}res.end();
 }
 return {handle,can,guard,checkState,record,exportHistory,validate,close(){closed=true;clearInterval(timer);}};
};
