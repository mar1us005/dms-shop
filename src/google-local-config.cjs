'use strict';
const fs=require('node:fs');
const path=require('node:path');
module.exports=()=>{
 const file=process.env.GOOGLE_OAUTH_FILE||path.join(process.env.LOCALAPPDATA||path.join(require('node:os').homedir(),'.config'),'DMS','google-oauth.json');
 if(!fs.existsSync(file))return;
 try{
  const client=JSON.parse(fs.readFileSync(file,'utf8')).web;
  if(!client||typeof client.client_id!=='string'||typeof client.client_secret!=='string')throw new Error('invalid');
  const callback='http://127.0.0.1:3000/api/customer/google/callback';
  if(!Array.isArray(client.redirect_uris)||!client.redirect_uris.includes(callback))throw new Error('invalid');
  process.env.GOOGLE_CLIENT_ID ||= client.client_id;
  process.env.GOOGLE_CLIENT_SECRET ||= client.client_secret;
  process.env.GOOGLE_REDIRECT_URI ||= callback;
 }catch{
  console.warn('Configurarea Google locală nu este validă. Verifică fișierul OAuth și URL-ul callback.');
 }
};
