// Harta proiectului (docs/HARTA-PROIECT.md) trebuie să numească fiecare modul backend, pagină și folder de prim nivel.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),map=fs.readFileSync(path.join(root,'docs/HARTA-PROIECT.md'),'utf8');
const tokens=[...map.matchAll(/`([^`\n]+)`/g)].map(m=>m[1]).concat(map.split(/[\s|│├└─,()]+/));
const patterns=tokens.filter(t=>t.includes('*')).map(t=>new RegExp('^'+path.basename(t).replace(/[.+?^${}()|[\]\\]/g,'\\$&').replace(/\*/g,'.*')+'$'));
const named=name=>{const base=name.replace(/\.(cjs|html)$/,'');return map.includes(name)||new RegExp('(^|[^\\w-])'+base.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'([^\\w-]|$)').test(map)||patterns.some(p=>p.test(name)||p.test(base));};
const missing=[];
for(const file of fs.readdirSync(path.join(root,'src')).filter(f=>f.endsWith('.cjs')))if(!named(file))missing.push('src/'+file);
for(const file of fs.readdirSync(path.join(root,'public')).filter(f=>f.endsWith('.html')))if(!named(file))missing.push('public/'+file);
for(const dir of fs.readdirSync(root,{withFileTypes:true}).filter(d=>d.isDirectory()&&!d.name.startsWith('.')||d.name==='.claude'))if(!map.includes(dir.name+'/'))missing.push(dir.name+'/');
assert.deepEqual(missing,[],'Lipsesc din docs/HARTA-PROIECT.md: '+missing.join(', '));
console.log('PASS project map: modules, pages and top-level folders are documented.');
