const fs=require('node:fs'),path=require('node:path');
const generated=path.join(__dirname,'generated'),current=JSON.parse(fs.readFileSync(path.join(generated,'full-current.json')));
async function main(){
 const origin=process.argv[2]||'http://127.0.0.1:8789';
 const key=fs.readFileSync(path.join(generated,'migration-key'),'utf8').trim();
 const send=async body=>{const res=await fetch(origin+'/__migration',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body});const text=await res.text();if(!res.ok)throw Error(res.status+' '+text.slice(0,1000));return JSON.parse(text);};
 const manifest=JSON.parse(fs.readFileSync(path.join(current.dir,'manifest.json')));
 console.log(await send(JSON.stringify({action:'schema',manifest})));
 const status=await send(JSON.stringify({action:'status'}));
 for(let i=status.batch+1;i<current.batches;i++){
   const file=path.join(current.dir,'batch-'+String(i).padStart(4,'0')+'.json');
   console.log(await send(fs.readFileSync(file,'utf8')));
 }
 console.log(await send(JSON.stringify({action:'finish',id:current.id})));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
