'use strict';
const fs=require('node:fs'),path=require('node:path');
function documents(root){return ['README.md','design-qa.md','cloudflare/DEPLOYMENT.md','public/vendor/README.md',...fs.readdirSync(path.join(root,'docs')).filter(n=>n.endsWith('.md')).map(n=>'docs/'+n)].filter(f=>fs.existsSync(path.join(root,f))).sort();}
function checkDocument(root,file){
 const text=fs.readFileSync(path.join(root,file),'utf8'),errors=[];
 if(!/^#\s+\S/m.test(text))errors.push(file+': missing document title');
 // Historical screenshot/image paths and fenced code are not source links.
 const prose=text.replace(/```[\s\S]*?```/g,'');
 for(const m of prose.matchAll(/(?<!!)\[[^\]\n]+\]\((?:<([^>]+)>|([^\s)]+))\)/g)){
  let target=m[1]||m[2];if(/^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(target))continue;
  try{target=decodeURIComponent(target.split('#')[0].split('?')[0]);}catch{errors.push(file+': invalid link encoding');continue;}
  if(!target)continue;const absolute=path.resolve(root,path.dirname(file),target),relative=path.relative(root,absolute);
  if(relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative)||!fs.existsSync(absolute))errors.push(file+': missing/unsafe link '+target);
 }
 return errors;
}
function run(root=path.resolve(__dirname,'..')){const files=documents(root),errors=files.flatMap(file=>checkDocument(root,file));if(errors.length)throw Error(errors.join('\n'));return {documents:files.length};}
if(require.main===module)try{const r=run();console.log('PASS documentation: '+r.documents+' Markdown documents, local source links and titles. External links and historical screenshots are not certified.');}catch(e){console.error(e.message);process.exitCode=1;}
module.exports={run,checkDocument};
