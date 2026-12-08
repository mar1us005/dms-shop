'use strict';
// Read-only source inspection; generated reports contain paths/hashes, not file contents.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const skip=new Set(['node_modules','.runtime','.git','.wrangler']);
const files=[];
function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name,'en'))){const full=path.join(dir,e.name);if(e.isSymbolicLink())continue;if(e.isDirectory()){if(!skip.has(e.name))walk(full);}else if(!process.argv[2]||path.resolve(full)!==path.resolve(process.argv[2]))files.push(full);}}
walk(root);
const rel=f=>path.relative(root,f).replaceAll('\\','/');
const privatePath=p=>/^(?:data\/|cloudflare\/generated\/|cloudflare\/\.wrangler\/)/.test(p)||/(?:^|\/)\.(?:env|dev\.vars)(?:\.|$)/.test(p)&&!p.endsWith('.example');
const sources=files.filter(f=>/\.(?:html|css|js|cjs|mjs|json|jsonc|ps1|md|py)$/.test(f)&&rel(f)!=='docs/FILE-INVENTORY.json'&&!privatePath(rel(f))&&!/^(?:output|outputs|tmp|cloudflare\/generated)\//.test(rel(f))).map(f=>[rel(f),fs.readFileSync(f,'utf8')]);
const server=fs.readFileSync(path.join(root,'src/server.cjs'),'utf8');
const allowed=new Set(vm.runInNewContext(server.match(/const allowed=new Set\((\[[^\n]+\])\);/)[1]));
const inventory=files.map(f=>{const relative=rel(f),stat=fs.statSync(f);const protectedData=privatePath(relative);const generated=/^(?:output\/|outputs\/|tmp\/|\.playwright-cli\/)/.test(relative);const name=path.basename(f);const references=protectedData||generated?[]:sources.filter(([p,t])=>p!==relative&&(t.includes(relative)||t.includes(name))).map(([p])=>p);return {path:relative,bytes:stat.size,category:protectedData?'protected-private':generated?'generated-work':relative.startsWith('public/')?(allowed.has(relative.slice(7))?'public-allowlisted':'public-review'):relative.startsWith('tests/')?'test':relative.startsWith('src/')?'backend':relative.startsWith('scripts/')?'maintenance':relative.startsWith('docs/')?'documentation':relative.startsWith('cloudflare/')?'cloud-deployment':'root-review',references,sha256:protectedData?null:crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')};});
const out=process.argv[2];if(out)fs.writeFileSync(path.resolve(out),JSON.stringify({date:new Date().toISOString().slice(0,10),excludedDirectoryNames:[...skip],note:'References are conservative textual matches, not proof of runtime reachability. Never delete based on this report alone.',files:inventory},null,2));
const counts={};for(const f of inventory)counts[f.category]=(counts[f.category]||0)+1;console.log(JSON.stringify({files:inventory.length,counts,unlistedPublic:inventory.filter(f=>f.category==='public-review').map(f=>({path:f.path,refs:f.references.length}))},null,2));
