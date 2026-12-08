const fs=require('node:fs'),path=require('node:path');
const directory=path.join(__dirname,'generated');
async function main(){
 const key=fs.readFileSync(path.join(directory,'migration-key'),'utf8').trim(),all=fs.readFileSync(path.join(directory,'qa-objects.ndjson'),'utf8').trim().split('\n').map(JSON.parse);
 const cleanedFile=path.join(directory,'qa-cleaned.json'),old=fs.existsSync(cleanedFile)?JSON.parse(fs.readFileSync(cleanedFile)).objects:[];
 const records=all.filter(r=>!old.some(x=>x.origin===r.origin&&x.name===r.name));
 for(const {origin,name} of records){
  if(!/^qa-[a-f0-9-]{36}$/.test(name))throw Error('Invalid test target');
  const r=await fetch(origin+'/__test/'+name+'/__migration',{method:'POST',headers:{Authorization:'Bearer '+key},body:JSON.stringify({action:'wipe-test'})});
  if(!r.ok){
   const status=await fetch(origin+'/__test/'+name+'/__migration',{method:'POST',headers:{Authorization:'Bearer '+key},body:JSON.stringify({action:'status'})});
   if(!status.ok||(await status.json()).manifest!==null)throw Error(name+' '+r.status+' '+(await r.text()).slice(0,100));
  }
 }
 console.log('Removed '+records.length+' isolated QA fixtures. Production data was not targeted.');
 fs.writeFileSync(cleanedFile,JSON.stringify({at:new Date().toISOString(),objects:[...old,...records]}));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
