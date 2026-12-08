'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=()=>{
 const file=path.join(process.env.LOCALAPPDATA||path.join(require('node:os').homedir(),'.config'),'DMS','accent-api.json');
 if(!fs.existsSync(file))return;
 try{
  const config=JSON.parse(fs.readFileSync(file,'utf8'));
  for(const key of ['ACCENT_API_BASE_URL','ACCENT_API_LOGIN','ACCENT_API_PASSWORD_HASH','ACCENT_API_ALLOW_HTTP']){
   if(typeof config[key]==='string')process.env[key]??=config[key];
  }
 }catch{console.warn('Configurarea locală Accent nu este validă.');}
};
