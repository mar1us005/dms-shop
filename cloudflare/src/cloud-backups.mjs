import { randomBytes } from 'node:crypto';
import { Buffer } from 'node:buffer';

export function cloudBackups(ctx,db,getBookmark=()=>ctx.storage.getCurrentBookmark()){
  const list=()=>ctx.storage.kv.list({prefix:'backup:',limit:100});
  async function create(actor,api){
    const bookmark=await getBookmark();
    const id='dms-'+Date.now()+'-'+randomBytes(4).toString('hex')+'.checkpoint.json';
    const record={id,bookmark,created:new Date().toISOString(),actor,bytes:ctx.storage.sql.databaseSize,kind:'cloud-checkpoint'};
    ctx.storage.kv.put('backup:'+id,record);
    api.statusUpdate({lastSuccess:record.created,lastError:null});api.record(actor,'BACKUP','/backup/'+id,200);
    return record;
  }
  async function schedule(){
    const row=db.prepare('SELECT document FROM backup_settings WHERE id=1').get();
    const settings=row&&JSON.parse(row.document);
    if(settings?.enabled)await ctx.storage.setAlarm(Date.now()+settings.hours*3600000);else await ctx.storage.deleteAlarm();
  }
  async function handle(req,res,route,user,api){
    if(route.endsWith('/backups')&&req.method==='GET'){
      api.json(res,200,{kind:'cloud-checkpoint',settings:api.readSettings(),busy:false,backups:[...list()].map(([,value])=>value).sort((a,b)=>b.created.localeCompare(a.created))});return true;
    }
    if(route.endsWith('/backups')&&req.method==='POST'){api.json(res,201,await create(user.username,api));return true;}
    const chunks=[];let size=0;if(req.method!=='GET')for await(const chunk of req){size+=chunk.length;if(size>4096)throw Error('Cerere prea mare.');chunks.push(chunk);}
    let body={};if(chunks.length){const joined=Buffer.concat(chunks);if(joined.length>4096)throw Error('Cerere prea mare.');body=JSON.parse(joined);}
    if(route.endsWith('/backup-settings')&&req.method==='PUT'){
      const current=api.readSettings();if(body.revision!==current.revision){api.json(res,409,{error:'Setări modificate. Reîncarcă.'});return true;}
      if(typeof body.enabled!=='boolean'||![6,12,24,48,168].includes(body.hours))throw Error('Interval invalid.');
      delete current.revision;db.prepare('UPDATE backup_settings SET revision=revision+1,document=? WHERE id=1').run(JSON.stringify({...current,enabled:body.enabled,hours:body.hours}));await schedule();api.json(res,200,api.readSettings());return true;
    }
    if(route.endsWith('/restore')&&req.method==='POST'){
      const record=typeof body.id==='string'&&ctx.storage.kv.get('backup:'+body.id);if(!record)throw Error('Punctul de restaurare nu există.');
      // Match the original application: prepare recovery; never swap the live
      // database as a side effect of clicking "prepare".
      ctx.storage.kv.put('prepared-restore',{...record,prepared:new Date().toISOString(),actor:user.username});
      api.json(res,201,{kind:'cloud-checkpoint',file:record.id,message:'Punctul de restaurare este pregătit. Datele active rămân disponibile. Recuperarea se activează controlat din administrarea Cloudflare.'});return true;
    }
    if(route.includes('/download/')&&req.method==='GET'){
      const id=decodeURIComponent(route.split('/').pop()),record=ctx.storage.kv.get('backup:'+id);if(!record){api.json(res,404,{error:'Punctul de restaurare nu există.'});return true;}
      res.writeHead(200,{'Content-Type':'application/json','Content-Disposition':'attachment; filename="'+record.id+'"','Cache-Control':'no-store'});res.end(JSON.stringify(record,null,2));return true;
    }
    api.json(res,405,{error:'Metodă nepermisă.'});return true;
  }
  return {handle,schedule,create};
}
