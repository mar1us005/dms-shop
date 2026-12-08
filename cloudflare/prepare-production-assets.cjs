// Code/assets only: never read or replace the live cloud database.
require('../scripts/sync-storefront-chrome.cjs').sync();
const fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),generated=path.join(__dirname,'generated');
const current=JSON.parse(fs.readFileSync(path.join(generated,'full-current.json'))),assets=path.join(generated,'production-assets');
fs.cpSync(path.join(current.dir,'assets'),assets,{recursive:true});
const text=fs.readFileSync(path.join(base,'src/server.cjs'),'utf8'),allowed=Function('return '+text.match(/const allowed=new Set\((\[[^;]+\])\);/)[1])();allowed.push('assets/campaigns/banner-hero-empty.png');
let count=0;for(const file of allowed){const from=path.join(base,'public',file),to=path.join(assets,file);if(!fs.existsSync(from))continue;fs.mkdirSync(path.dirname(to),{recursive:true});fs.copyFileSync(from,to);count++;}
fs.writeFileSync(path.join(generated,'talon-template.mjs'),'export default '+JSON.stringify(fs.readFileSync(path.join(base,'public/examples/talon-garantie-template.xls')).toString('base64'))+';');
console.log('Prepared '+count+' original public assets; online data unchanged.');
