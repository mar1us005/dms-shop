'use strict';
// Produces an explicit preview deployment. Does not deploy or upload private data.
const fs=require('node:fs'),path=require('node:path');
const current=JSON.parse(fs.readFileSync(path.join(__dirname,'generated/current.json')));
const directory=path.resolve(current.directory);
if(!directory.startsWith(path.join(__dirname,'generated')+path.sep))throw Error('Invalid generated directory');
const manifest=JSON.parse(fs.readFileSync(path.join(directory,'manifest.json')));
const assetRoot=path.join(directory,'assets');
const actual=[];
function walk(dir){for(const item of fs.readdirSync(dir,{withFileTypes:true})){
 const full=path.join(dir,item.name);
 if(item.isSymbolicLink())throw Error('Symlinks cannot be published');
 if(item.isDirectory())walk(full);else actual.push('/'+path.relative(assetRoot,full).split(path.sep).join('/'));
}}
walk(assetRoot);
if(actual.length!==manifest.length||actual.some(p=>!manifest.includes(p)))throw Error('Assets differ from audited manifest');
const adminAssets=new Set(['/admin.html','/login.html','/login.js']);
if(actual.some(p=>/\.(sqlite|sql|toml|env|map)$/i.test(p)||(/^\/(admin|login|account|partner|checkout|pay|catalog-seed)/.test(p)&&!adminAssets.has(p))))throw Error('Private files in assets');
for(const file of adminAssets)if(actual.includes(file)&&!fs.readFileSync(path.join(assetRoot,file)).equals(fs.readFileSync(path.join(__dirname,'admin',file.slice(1)))))throw Error('Unexpected admin asset');
const docs=JSON.parse(fs.readFileSync(path.join(directory,'documents.json')));
const literal=value=>"'"+value.replaceAll("'","''")+"'";
const sql=[fs.readFileSync(path.join(__dirname,'migrations/0001_public_preview.sql'),'utf8')];
// First publication only: INSERT rejects an existing snapshot instead of deleting it.
for(const doc of docs){
 if(Buffer.byteLength(doc.body)>=1900000)throw Error('D1 row limit');
 sql.push(`INSERT INTO preview_documents(path,content_type,body) VALUES(${literal(doc.path)},${literal(doc.content_type)},'');`);
 const chars=Array.from(doc.body);
 for(let i=0;i<chars.length;i+=12000)sql.push(`UPDATE preview_documents SET body=body||${literal(chars.slice(i,i+12000).join(''))} WHERE path=${literal(doc.path)};`);
}
if(sql.some(s=>Buffer.byteLength(s)>100000))throw Error('SQL size limit');
fs.writeFileSync(path.join(__dirname,'generated/publish-seed.sql'),sql.join('\n'));
const config=JSON.parse(fs.readFileSync(path.join(__dirname,'wrangler.jsonc')));
delete config.$schema;
config.main=path.join(__dirname,'src/worker.mjs');
config.vars={PREVIEW_MODE:'1'};
if(process.argv.includes('--enable-content-admin')){
 if(!actual.includes('/admin.html'))throw Error('Prepare admin assets first');
 config.vars.ADMIN_AUTH_ENABLED='1';config.vars.CONTENT_ADMIN_ENABLED='1';
 if(process.argv.includes('--enable-catalog-admin'))config.vars.CATALOG_ADMIN_ENABLED='1';
}
config.assets={directory:assetRoot,binding:'ASSETS',run_worker_first:true,html_handling:'none'};
config.preview_urls=false;
config.observability={enabled:true};
config.d1_databases[0].migrations_dir=path.join(__dirname,'migrations');
fs.writeFileSync(path.join(__dirname,'generated/publish-preview.json'),JSON.stringify(config,null,2));
console.log(JSON.stringify({worker:config.name,assets:actual.length,documents:docs.length,revision:current.revision,mode:'public-preview',remoteWrites:0}));
