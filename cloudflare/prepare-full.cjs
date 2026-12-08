const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {DatabaseSync,backup}=require('node:sqlite');
const {execFileSync}=require('node:child_process');
const base=path.resolve(__dirname,'..'),generated=path.join(__dirname,'generated');
const quote=n=>'"'+n.replaceAll('"','""')+'"';
const encode=v=>ArrayBuffer.isView(v)?{blob:Buffer.from(v).toString('base64')}:v;
async function main(){
 const id=crypto.randomUUID(),dir=path.join(generated,'full-'+id);fs.mkdirSync(dir,{recursive:true});
 const source=new DatabaseSync(path.join(base,'data/demotrade.sqlite'),{readOnly:true});await backup(source,path.join(dir,'application.sqlite'));source.close();
 const db=new DatabaseSync(path.join(dir,'application.sqlite'));
 for(const name of ['admin_sessions','customer_sessions','customer_tokens','login_limit','customer_limits'])db.exec('DELETE FROM '+quote(name));
 // Capture online edits separately, then merge only fields the preview editor could change.
 const result=execFileSync(process.execPath,[path.join(__dirname,'node_modules/wrangler/bin/wrangler.js'),'d1','execute','dms-test-db','--remote','--config',path.join(generated,'publish-preview.json'),'--command',"SELECT name,sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'",'--json'],{cwd:__dirname,encoding:'utf8',maxBuffer:10*1024*1024});
 const inventory=JSON.parse(result).flatMap(x=>x.results||[]);
 const read=name=>{
   if(!inventory.some(t=>t.name===name))return [];
   return JSON.parse(execFileSync(process.execPath,[path.join(__dirname,'node_modules/wrangler/bin/wrangler.js'),'d1','execute','dms-test-db','--remote','--config',path.join(generated,'publish-preview.json'),'--command','SELECT * FROM '+quote(name),'--json'],{cwd:__dirname,encoding:'utf8',maxBuffer:15*1024*1024})).flatMap(x=>x.results||[]);
 };
 fs.writeFileSync(path.join(dir,'remote-tables.json'),JSON.stringify(inventory));
 const remote={};for(const name of ['cf_admin_users','cf_admin_sessions','cf_operator_permissions','cf_catalog','cf_site_content','cf_storefront','cf_content'])remote[name]=read(name);
 fs.writeFileSync(path.join(dir,'remote-state.json'),JSON.stringify(remote));
 for(const user of remote.cf_admin_users){const old=db.prepare('SELECT id FROM admin_users WHERE id=?').get(user.id);if(!old)throw Error('Online account missing locally; reconcile before publication');db.prepare('UPDATE admin_users SET username=?,salt=?,password_hash=?,active=?,role=? WHERE id=?').run(user.username,user.salt,user.password_hash,user.active,user.role,user.id);}
 for(const s of remote.cf_admin_sessions)if(s.expires>Date.now())db.prepare('INSERT INTO admin_sessions(token_hash,user_id,expires) VALUES(?,?,?)').run(s.token_hash,s.user_id,s.expires);
 for(const p of remote.cf_operator_permissions)db.prepare('INSERT OR REPLACE INTO operator_permissions(user_id,revision,document) VALUES(?,?,?)').run(p.user_id,p.revision,p.document);
 const tables=db.prepare("SELECT name,sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
 const manifest={id,created:new Date().toISOString(),tables:[],extraSchema:db.prepare("SELECT sql FROM sqlite_master WHERE type IN ('index','trigger') AND sql IS NOT NULL ORDER BY type,name").all().map(x=>x.sql)};
 let batch=0;
 for(const table of tables){
   const columns=db.prepare('PRAGMA table_info('+quote(table.name)+')').all().map(c=>c.name),sha=crypto.createHash('sha256');let rows=0,part=[],bytes=0;
   const flush=()=>{if(!part.length)return;fs.writeFileSync(path.join(dir,'batch-'+String(batch).padStart(4,'0')+'.json'),JSON.stringify({action:'rows',id,batch:batch++,table:table.name,rows:part}));part=[];bytes=0;};
   for(const row of db.prepare('SELECT '+columns.map(quote).join(',')+' FROM '+quote(table.name)+' ORDER BY rowid').iterate()){
     const values=columns.map(c=>encode(row[c])),line=JSON.stringify(values);sha.update(line+'\n');rows++;
     if(bytes+Buffer.byteLength(line)>3*1024*1024)flush();part.push(values);bytes+=Buffer.byteLength(line);if(part.length>=200)flush();
   }flush();manifest.tables.push({...table,columns,rows,sha256:sha.digest('hex')});
 }db.close();fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify(manifest));
 fs.writeFileSync(path.join(generated,'full-current.json'),JSON.stringify({id,dir,batches:batch}));
 fs.writeFileSync(path.join(generated,'talon-template.mjs'),'export default '+JSON.stringify(fs.readFileSync(path.join(base,'public/examples/talon-garantie-template.xls')).toString('base64'))+';');
 const assets=path.join(dir,'assets');fs.mkdirSync(assets);
 const text=fs.readFileSync(path.join(base,'src/server.cjs'),'utf8');const allowed=Function('return '+text.match(/const allowed=new Set\((\[[^;]+\])\);/)[1])();
 allowed.push('assets/campaigns/banner-hero-empty.png');
 for(const name of allowed){const from=path.join(base,'public',name);if(!fs.existsSync(from))continue;const to=path.join(assets,name);fs.mkdirSync(path.dirname(to),{recursive:true});fs.copyFileSync(from,to);}
 const preview=JSON.parse(fs.readFileSync(path.join(generated,'publish-preview.json')));
 const oldMedia=path.join(preview.assets.directory,'preview-media');if(fs.existsSync(oldMedia))fs.cpSync(oldMedia,path.join(assets,'preview-media'),{recursive:true});
 const config={...preview,main:path.join(__dirname,'src/full-worker.mjs'),compatibility_flags:['nodejs_compat'],durable_objects:{bindings:[{name:'STORE',class_name:'DMSStore'}]},migrations:[{tag:'full-store-v1',new_sqlite_classes:['DMSStore']}],alias:{'node:sqlite':path.join(__dirname,'src/sqlite-unavailable.cjs'),'node:vm':path.join(__dirname,'src/vm-unavailable.cjs')},vars:{...preview.vars,FULL_STORE_ENABLED:'0'}};
 fs.writeFileSync(path.join(generated,'publish-full-stage.json'),JSON.stringify(config,null,2));
 config.vars.FULL_STORE_ENABLED='1';config.assets.directory=assets;fs.writeFileSync(path.join(generated,'publish-full.json'),JSON.stringify(config,null,2));
 console.log(JSON.stringify({dir,tables:tables.length,batches:batch,assets:allowed.length}));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
