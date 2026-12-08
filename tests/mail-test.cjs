const assert=require('node:assert/strict');
const fs=require('node:fs');
const net=require('node:net');
const os=require('node:os');
const path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
if(process.platform!=='win32'){console.log('SKIP mail: PowerShell SmtpClient există doar pe Windows.');process.exit(0);}
// SMTP minimal local: acceptă tot și păstrează conținutul mesajelor.
function smtp(){
 const messages=[];
 const server=net.createServer(socket=>{
  let buffer='',data=false;
  socket.setEncoding('latin1');socket.on('error',()=>{});socket.write('220 test\r\n');
  socket.on('data',chunk=>{
   buffer+=chunk;
   for(;;){
    const end=buffer.indexOf(data?'\r\n.\r\n':'\r\n');if(end<0)return;
    if(data){messages.push(buffer.slice(0,end));buffer=buffer.slice(end+5);data=false;socket.write('250 ok\r\n');continue;}
    const line=buffer.slice(0,end);buffer=buffer.slice(end+2);
    if(/^DATA/i.test(line)){data=true;socket.write('354 go\r\n');}
    else if(/^QUIT/i.test(line)){socket.end('221 bye\r\n');return;}
    else socket.write('250 ok\r\n');
   }
  });
 });
 return new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve({server,messages,port:server.address().port})));
}
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dms-mail-test-')),marker=path.join(dir,'injectat.txt'),db=new DatabaseSync(':memory:');
 const fake=await smtp(),mail=require('../src/mail.cjs')(db);
 try{
  mail.saveSettings({host:'127.0.0.1',port:fake.port,fromEmail:'magazin@dms.test',fromName:'DMS Magazin'});
  const text='Salut, ș ț ă î â\nLinia a doua Привет';
  await mail.sendMail({to:'client@dms.test',subject:'Comandă nouă',text,attachments:[{filename:'act.txt',content:Buffer.from('document')}]});
  assert.equal(fake.messages.length,1);
  const raw=fake.messages[0];
  assert.match(raw,/multipart\/mixed/i,'atașamentul lipsește');
  const part=raw.match(/Content-Transfer-Encoding: base64\r\n\r\n([A-Za-z0-9+/=\r\n]+)/i);
  assert.ok(part,'corpul mesajului nu este base64');
  assert.equal(Buffer.from(part[1],'base64').toString('utf8').replace(/\r\n/g,'\n'),text,'diacriticele sau rândurile noi s-au stricat');
  // ђ conține octetul 0x92, pe care PowerShell îl citea drept apostrof când scriptul era fără BOM.
  const command=`New-Item -Path '${marker}'`;
  await mail.sendMail({to:`a@b.coђ;${command.replace(/ /g,'\t')};ђ.md`,subject:`x';${command};'`,text:`y';${command};'`}).catch(()=>{});
  assert.equal(fs.existsSync(marker),false,'datele emailului au fost executate ca PowerShell');
  await assert.rejects(mail.sendMail({to:'fara-arond',subject:'x',text:'y'}),/nu este valid/);
  console.log('PASS mail: diacritice, rânduri noi, atașamente, date tratate ca text și trimitere fără blocarea serverului.');
 }finally{fake.server.close();db.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exit(1);});
