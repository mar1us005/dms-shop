'use strict';
// Mechanical source migration: the local server retains HTTP origins while the
// trusted cloud bridge supplies its HTTPS origin. No user header selects it.
const fs=require('node:fs'),path=require('node:path');
const source=path.resolve(__dirname,'../src');
for(const name of fs.readdirSync(source).filter(n=>n.endsWith('.cjs'))){
 if(name==='request-origin.cjs')continue;
 const file=path.join(source,name),before=fs.readFileSync(file,'utf8');
 let after=before.replaceAll('`http://${authority}`',"require('./request-origin.cjs')(req,authority)");
 if(name==='customers.cjs'){
  after=after.replace('function sendLink(email,value,authority){mail.sendMail(', 'async function sendLink(email,value,authority,req){await mail.sendMail(');
  after=after.replace('Accesează http://${authority}/account.html', "Accesează ${require('./request-origin.cjs')(req,authority)}/account.html");
  after=after.replaceAll('sendLink(found.email,token(found),authority);','await sendLink(found.email,token(found),authority,req);');
  after=after.replaceAll('sendLink(email,activation,authority);','await sendLink(email,activation,authority,req);');
  after=after.replaceAll('sendLink(found.email,value,authority);','await sendLink(found.email,value,authority,req);');
  after=after.replace("process.env.DEMOTRADE_SECURE_COOKIES==='1'?'; Secure':''", "(res.secure||process.env.DEMOTRADE_SECURE_COOKIES==='1')?'; Secure':''");
 }
 if(after!==before)fs.writeFileSync(file,after);
}
