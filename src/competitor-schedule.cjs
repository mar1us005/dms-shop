const TZ='Europe/Chisinau';
const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function localParts(date){return Object.fromEntries(fmt.formatToParts(date).map(p=>[p.type,p.value]));}
function nextRun(settings,now){
 if(!settings.enabled)return null;
 if(settings.mode==='interval')return new Date(now.getTime()+settings.hours*3600000).toISOString();
 const p=localParts(now),today=p.year+'-'+p.month+'-'+p.day;
 const afterToday=p.hour+':'+p.minute>=settings.time;
 // Scan real instants to honor daylight-saving gaps and repeated times.
 const start=Math.floor(now.getTime()/60000)*60000+60000;
 for(let t=start;t<start+72*3600000;t+=60000){const q=localParts(new Date(t));const date=q.year+'-'+q.month+'-'+q.day;if((!afterToday||date>today)&&q.hour+':'+q.minute===settings.time)return new Date(t).toISOString();}
 throw Error('Ora zilnică nu poate fi calculată.');
}
module.exports=function(db,run,options={}){
 db.exec("CREATE TABLE IF NOT EXISTS competitor_schedule(id INTEGER PRIMARY KEY CHECK(id=1),document TEXT NOT NULL); INSERT OR IGNORE INTO competitor_schedule VALUES(1,'{\"enabled\":false,\"mode\":\"daily\",\"time\":\"08:00\",\"hours\":24,\"revision\":0,\"nextRunAt\":null,\"lastRunAt\":null,\"lastError\":null}')");
 const now=options.now||(()=>new Date());let running=false,closed=false;
 const read=()=>({...JSON.parse(db.prepare('SELECT document FROM competitor_schedule WHERE id=1').get().document),timeZone:TZ,running});
 const write=value=>db.prepare('UPDATE competitor_schedule SET document=? WHERE id=1').run(JSON.stringify(value));
 function configure(data){
  const old=read();if(running)throw Error('Așteaptă finalizarea actualizării.');
  if(data.revision!==old.revision)throw Error('Setările au fost modificate. Reîncarcă.');
  if(typeof data.enabled!=='boolean'||!['daily','interval'].includes(data.mode)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(data.time)||!Number.isInteger(data.hours)||data.hours<1||data.hours>168)throw Error('Setări invalide. Ora trebuie să fie HH:MM, intervalul între 1 și 168 ore.');
  const value={...old,enabled:data.enabled,mode:data.mode,time:data.time,hours:data.hours,revision:old.revision+1};delete value.running;
  value.nextRunAt=nextRun(value,now());write(value);return read();
 }
 async function tick(){
  if(closed||running)return;const settings=read();if(!settings.enabled||!settings.nextRunAt||Date.parse(settings.nextRunAt)>now().getTime())return;
  running=true;
  try{const result=await run();if(closed)return;const fresh=read();write({...fresh,lastRunAt:now().toISOString(),lastError:result.updated<result.total?`${result.total-result.updated} oferte nu au putut fi actualizate.`:result.discovery?.errors?.length?'Unele cataloage sau pagini nu au putut fi verificate.':null,lastResult:{updated:result.updated,total:result.total},nextRunAt:nextRun(fresh,now())});}
  catch(error){if(closed)return;const fresh=read();if(error.code==='MONITOR_BUSY')return;write({...fresh,lastRunAt:now().toISOString(),lastError:String(error.message).slice(0,300),nextRunAt:nextRun(fresh,now())});}
  finally{running=false;}
 }
 const timer=options.timer===false?null:setInterval(()=>tick().catch(()=>{}),30000);timer?.unref();
 if(options.timer!==false){const startup=setTimeout(()=>tick().catch(()=>{}),1000);startup.unref();}
 return {read,configure,tick,close(){closed=true;clearInterval(timer);}};
};
module.exports.nextRun=nextRun;
