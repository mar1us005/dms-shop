// Iconițele magazinului: un singur set, o singură grosime, fără caractere folosite drept iconițe.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=f=>fs.readFileSync('public/'+f,'utf8');
const sandbox={window:{},document:{}};vm.runInNewContext(read('storefront-components.js'),sandbox);
const {paths,svg}=sandbox.window.DMSIcons;
const header=read('shared-header.js');
for(const name of ['search','menu','user','heart','compare','cart'])assert.ok(header.includes(paths[name]),'headerul folosește desenul din set: '+name);
assert.doesNotMatch(header,/dockIcons|preview=header/,'bara de jos nu are desene proprii, iar previzualizarea nu ajunge în producție');
assert.match(header,/DMSIcons\.svg/);
assert.match(svg('x'),/stroke-width="1\.7"/);
const sources=fs.readdirSync('public').filter(f=>/\.js$/.test(f)&&!/^admin|^i18n-data|^catalog-seed|^product-art/.test(f)).concat('index.html');
for(const file of sources){
 const text=read(file);
 assert.doesNotMatch(text,/stroke-width="(?!1\.7")[\d.]+"/,file+': grosime diferită');
 assert.doesNotMatch(text,/>\s*[♡♥⇄▦☷☰×‹›↺↑]\s*<\/button>/,file+': caracter folosit drept iconiță');
}
assert.match(read('dms-final.css'),/body svg\[viewBox="0 0 24 24"\][^{]*\{stroke-width:1\.7!important/);
assert.doesNotMatch(read('market.css')+read('interior.css')+read('home-design.css'),/(?:transition|animation)[^;{}]*[\s,]ease(?:-out|-in|-in-out)?[;,}\s](?![^;{}]*(?:infinite|alternate))/,'tranzițiile folosesc curba comună');
console.log('PASS iconițe: set central, aceeași grosime, fără caractere în butoane și curbă comună de animație.');
