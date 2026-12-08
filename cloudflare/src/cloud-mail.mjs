import { connect } from 'cloudflare:sockets';
import { Buffer } from 'node:buffer';
import { randomBytes } from 'node:crypto';

const email=value=>typeof value==='string'&&/^[^\s<>@\r\n]+@[^\s<>@\r\n]+\.[^\s<>@\r\n]+$/.test(value);
const header=value=>String(value||'').replace(/[\r\n]/g,' ');
const encoded=value=>'=?UTF-8?B?'+Buffer.from(header(value)).toString('base64')+'?=';
const b64=value=>Buffer.from(value).toString('base64').match(/.{1,76}/g)?.join('\r\n')||'';

export function cloudMail(db){
  const settings=()=>{const r=db.prepare('SELECT * FROM mail_settings WHERE id=1').get();return {host:r?.host||'',port:r?.port||587,secure:!!r?.secure,user:r?.user||'',pass:r?.pass||'',fromEmail:r?.from_email||'',fromName:r?.from_name||'DMS'};};
  const getSettingsPublic=()=>{const {pass,...s}=settings();return {...s,configured:!!(s.host&&email(s.fromEmail)),hasPass:!!pass};};
  function saveSettings(data){
    const old=settings(),s={host:String(data.host||'').trim(),port:Number(data.port)||587,secure:!!data.secure,user:String(data.user||'').trim(),pass:data.pass?String(data.pass):old.pass,fromEmail:String(data.fromEmail||data.from_email||'').trim(),fromName:header(data.fromName||data.from_name||'DMS')};
    if(s.host&&(!/^[a-z0-9.-]{1,253}$/i.test(s.host)||!s.host.includes('.')))throw Error('Host SMTP invalid.');
    if(![465,587,2525].includes(s.port))throw Error('Folosește portul SMTP 465, 587 sau 2525.');
    if(s.fromEmail&&!email(s.fromEmail))throw Error('Email expeditor invalid.');
    if(s.user.length>300||s.pass.length>500||s.fromName.length>150)throw Error('Setări SMTP prea lungi.');
    db.prepare('UPDATE mail_settings SET host=?,port=?,secure=?,user=?,pass=?,from_email=?,from_name=? WHERE id=1').run(s.host,s.port,s.secure?1:0,s.user,s.pass,s.fromEmail,s.fromName);
    return getSettingsPublic();
  }
  async function sendMail({to,subject,text,attachments=[]}){
    const s=settings();if(!s.host||!email(s.fromEmail))throw Error('Configurează SMTP și emailul expeditor în setările de mail.');
    if(!email(to))throw Error('Email destinatar invalid.');
    if(![465,587,2525].includes(s.port))throw Error('Port SMTP neacceptat.');
    let socket=connect({hostname:s.host,port:s.port},{secureTransport:s.secure||s.port===465?'on':'starttls'});
    let reader,writer,pending='';
    const timed=promise=>{let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Serverul SMTP nu răspunde.')),10000);})]).finally(()=>clearTimeout(timer));};
    const bind=()=>{reader=socket.readable.getReader();writer=socket.writable.getWriter();pending='';};
    async function reply(expected){
      while(true){
        const lines=pending.split('\r\n');
        for(let i=0;i<lines.length-1;i++)if(/^\d{3} /.test(lines[i])){
          const line=lines[i],code=Number(line.slice(0,3));pending=lines.slice(i+1).join('\r\n');
          if(!expected.includes(code))throw Error('Serverul SMTP a refuzat operațiunea ('+code+').');
          return code;
        }
        const {value,done}=await timed(reader.read());if(done)throw Error('Conexiunea SMTP s-a închis.');
        pending+=new TextDecoder().decode(value);if(pending.length>65536)throw Error('Răspuns SMTP prea mare.');
      }
    }
    const command=async(value,codes)=>{await timed(writer.write(Buffer.from(value+'\r\n')));return reply(codes);};
    try{
      await timed(socket.opened);bind();await reply([220]);await command('EHLO dms-store',[250]);
      if(!s.secure&&s.port!==465){await command('STARTTLS',[220]);reader.releaseLock();writer.releaseLock();socket=socket.startTls();await timed(socket.opened);bind();await command('EHLO dms-store',[250]);}
      if(s.user){await command('AUTH LOGIN',[334]);await command(Buffer.from(s.user).toString('base64'),[334]);await command(Buffer.from(s.pass).toString('base64'),[235]);}
      await command('MAIL FROM:<'+s.fromEmail+'>',[250]);await command('RCPT TO:<'+to+'>',[250,251]);await command('DATA',[354]);
      const boundary='dms-'+randomBytes(12).toString('hex');
      let message=`From: ${encoded(s.fromName)} <${s.fromEmail}>\r\nTo: <${to}>\r\nSubject: ${encoded(subject)}\r\nDate: ${new Date().toUTCString()}\r\nMIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary="${boundary}"\r\n\r\n--${boundary}\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(String(text||''))}\r\n`;
      for(const attachment of attachments){const filename=header(attachment.filename||'document.bin').replace(/["\\]/g,'_');message+=`--${boundary}\r\nContent-Type: application/octet-stream\r\nContent-Disposition: attachment; filename="${filename}"\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(attachment.content)}\r\n`;}
      message+=`--${boundary}--\r\n.\r\n`;
      await timed(writer.write(Buffer.from(message)));await reply([250]);await command('QUIT',[221]);return {ok:true};
    }finally{try{reader?.releaseLock();writer?.releaseLock();await socket.close();}catch{}}
  }
  return {getSettingsPublic,saveSettings,sendMail};
}
