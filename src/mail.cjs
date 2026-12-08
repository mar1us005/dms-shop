/**
 * mail.cjs — setări SMTP (tabel mail_settings) + trimitere email cu atașamente via PowerShell SmtpClient.
 * API public: getSettingsPublic, saveSettings, sendMail — rutele GET|PUT /api/admin/mail sunt în server.cjs
 */
const run=require('node:util').promisify(require('node:child_process').execFile);
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');

// Scriptul este constant: datele ajung numai prin JSON, ca text, și nu pot deveni comenzi PowerShell.
const SEND_SCRIPT=[
  'param([string]$Payload)',
  "$ErrorActionPreference='Stop'",
  '$m=[IO.File]::ReadAllText($Payload,[Text.Encoding]::UTF8)|ConvertFrom-Json',
  '$smtp=New-Object System.Net.Mail.SmtpClient($m.host,[int]$m.port)',
  '$smtp.EnableSsl=[bool]$m.ssl',
  'if($m.user){$smtp.Credentials=New-Object System.Net.NetworkCredential($m.user,$m.pass)}',
  '$msg=New-Object System.Net.Mail.MailMessage',
  '$msg.From=New-Object System.Net.Mail.MailAddress($m.fromEmail,$m.fromName,[Text.Encoding]::UTF8)',
  '$msg.To.Add($m.to)',
  '$msg.SubjectEncoding=[Text.Encoding]::UTF8',
  '$msg.BodyEncoding=[Text.Encoding]::UTF8',
  '$msg.Subject=$m.subject',
  '$msg.Body=$m.text',
  '$msg.IsBodyHtml=$false',
  'foreach($file in $m.files){$msg.Attachments.Add((New-Object System.Net.Mail.Attachment($file)))}',
  '$smtp.Send($msg)',
  '$msg.Dispose()',
  '$smtp.Dispose()'
].join('\r\n');

module.exports=(db)=>{
  db.exec(`CREATE TABLE IF NOT EXISTS mail_settings (
    id INTEGER PRIMARY KEY CHECK(id=1),
    host TEXT NOT NULL DEFAULT '',
    port INTEGER NOT NULL DEFAULT 587,
    secure INTEGER NOT NULL DEFAULT 0,
    user TEXT NOT NULL DEFAULT '',
    pass TEXT NOT NULL DEFAULT '',
    from_email TEXT NOT NULL DEFAULT '',
    from_name TEXT NOT NULL DEFAULT 'DMS DemoTrade'
  )`);
  if(!db.prepare('SELECT id FROM mail_settings WHERE id=1').get()){
    db.prepare('INSERT INTO mail_settings (id) VALUES (1)').run();
  }

  function getSettings(){
    const row=db.prepare('SELECT host,port,secure,user,pass,from_email,from_name FROM mail_settings WHERE id=1').get();
    return{
      host:row?.host||'',
      port:Number(row?.port)||587,
      secure:!!row?.secure,
      user:row?.user||'',
      pass:row?.pass||'',
      fromEmail:row?.from_email||'',
      fromName:row?.from_name||'DMS DemoTrade'
    };
  }

  function saveSettings(data){
    const host=String(data.host||'').trim();
    const port=Number(data.port)||587;
    const secure=data.secure?1:0;
    const user=String(data.user||'').trim();
    const pass=data.pass!=null&&String(data.pass)!==''?String(data.pass):getSettings().pass;
    const fromEmail=String(data.fromEmail||data.from_email||'').trim();
    const fromName=String(data.fromName||data.from_name||'DMS DemoTrade').trim()||'DMS DemoTrade';
    db.prepare('UPDATE mail_settings SET host=?,port=?,secure=?,user=?,pass=?,from_email=?,from_name=? WHERE id=1')
      .run(host,port,secure,user,pass,fromEmail,fromName);
    return getSettingsPublic();
  }

  function getSettingsPublic(){
    const s=getSettings();
    return{host:s.host,port:s.port,secure:s.secure,user:s.user,fromEmail:s.fromEmail,fromName:s.fromName,configured:!!(s.host&&s.fromEmail),hasPass:!!s.pass};
  }

  async function sendMail({to,subject,text,attachments=[]}){
    const s=getSettings();
    if(!s.host||!s.fromEmail)throw Error('Configurează SMTP (host și email expeditor) în setările de mail.');
    if(!to||!/^\S+@\S+\.\S+$/.test(to))throw Error('Emailul destinatarului nu este valid.');
    const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'dms-mail-'));
    try{
      const files=attachments.map(att=>{
        const file=path.join(tmp,String(att.filename||'atasament.bin').replace(/[<>:"/\\|?*]+/g,'_'));
        fs.writeFileSync(file,att.content);
        return file;
      });
      const script=path.join(tmp,'send.ps1'),payload=path.join(tmp,'mail.json');
      fs.writeFileSync(script,'﻿'+SEND_SCRIPT,'utf8');
      fs.writeFileSync(payload,JSON.stringify({host:s.host,port:s.port,ssl:s.secure||s.port===465||s.port===587,user:s.user,pass:s.pass,fromEmail:s.fromEmail,fromName:s.fromName,to:String(to),subject:String(subject||''),text:String(text||''),files}),'utf8');
      try{await run('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',script,payload],{encoding:'utf8',windowsHide:true,timeout:60000});}
      catch(error){throw Error('Trimiterea emailului a eșuat: '+String(error.stderr||error.stdout||error.message).trim().slice(0,300));}
    }finally{
      try{fs.rmSync(tmp,{recursive:true,force:true});}catch{}
    }
  }

  return{getSettingsPublic,saveSettings,sendMail};
};
