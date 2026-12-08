import { DurableObject } from 'cloudflare:workers';
import { createHash } from 'node:crypto';
import { Buffer } from 'node:buffer';
import createApplication from '../../src/server.cjs';
import { SyncSqlite } from './sync-sqlite.mjs';
import { incoming, Outgoing } from './http-bridge.mjs';
import { cloudMail } from './cloud-mail.mjs';
import { cloudBackups } from './cloud-backups.mjs';
import cloudTalon from './cloud-talon.mjs';

const identifier=name=>'"'+String(name).replaceAll('"','""')+'"';
const encode=value=>value instanceof ArrayBuffer||ArrayBuffer.isView(value)?{blob:Buffer.from(value instanceof ArrayBuffer?value:value.buffer,value.byteOffset||0,value.byteLength).toString('base64')}:value;
const decode=value=>value&&typeof value==='object'&&Object.keys(value).length===1&&typeof value.blob==='string'?Uint8Array.from(Buffer.from(value.blob,'base64')).buffer:value;
const digest=value=>createHash('sha256').update(value).digest('hex');

export class DMSStore extends DurableObject {
  constructor(ctx,env){super(ctx,env);this.db=new SyncSqlite(ctx.storage);this.app=null;}
  fetch(request){return this.ctx.blockConcurrencyWhile(()=>this.process(request));}
  async process(request){
    const url=new URL(request.url);
    if(url.pathname==='/__migration')return this.migrate(request);
    if(!this.ctx.storage.kv.get('ready'))return Response.json({error:'Magazinul se pregătește pentru activare.'},{status:503});
    if(url.pathname==='/healthz')return Response.json({ok:true,stage:'complete-store',storefrontReady:true,revision:this.db.prepare('SELECT revision FROM catalog WHERE id=1').get().revision});
    if(!this.app){
      this.ctx.storage.transactionSync(()=>{
        this.db.reset();
        this.backups=cloudBackups(this.ctx,this.db,()=>this.checkpoint);
        this.app=createApplication({database:this.db,allowedHosts:[url.host],mail:cloudMail(this.db),talon:cloudTalon,cloudBackups:this.backups,staticResponder:async(req,res,file)=>{
          const target=new URL('/'+file,req.originalRequest.url);
          // Asset requests never receive authentication cookies or POST bodies.
          const asset=await this.env.ASSETS.fetch(new Request(target,{method:req.method,headers:{'Accept':req.headers.accept||'*/*'}}));
          res.setResponse(asset);
        }});
        if(this.db.rollback)throw Error('Application initialization rolled back.');
      });
    }
    if(url.pathname==='/api/admin/operations/backups'&&request.method==='POST')this.checkpoint=await this.ctx.storage.getCurrentBookmark();
    const bytes=await request.arrayBuffer();
    if(bytes.byteLength>24*1024*1024)return Response.json({error:'Cerere prea mare.'},{status:413});
    let res;
    // Preserve Cloudflare sessions already issued to the user's account.
    const rollback=Symbol('rollback');
    try{
      await this.ctx.storage.transaction(async()=>{
        this.db.reset();
        const req=incoming(new Request(request.url,{method:request.method,headers:request.headers,body:['GET','HEAD'].includes(request.method)?undefined:bytes}));
        res=new Outgoing(url.protocol==='https:',true);
        if(!/(?:^|;\s*)demotrade_session=/.test(req.headers.cookie||'')){
          const old=(req.headers.cookie||'').match(/(?:^|;\s*)__Host-dms_admin=([a-f0-9]{64})(?:;|$)/)?.[1];
          if(old)req.headers.cookie=(req.headers.cookie||'')+'; demotrade_session='+old;
        }
        await this.app.handler(req,res);
        if(this.db.rollback)throw rollback;
        if(this.db.active)throw Error('Business transaction was not completed.');
        if(res.statusCode>=500&&!res.direct)throw Error('Application request failed.');
      });
    }catch(error){
      if(error!==rollback){
        console.error('DMS request failed:',String(error?.message||error).slice(0,200));
        return Response.json({error:'Operațiunea nu a putut fi salvată.'},{status:500,headers:{'Cache-Control':'no-store'}});
      }
    }
    // Audit remains durable even when the business operation was rejected.
    this.ctx.storage.transactionSync(()=>res.emit('finish'));
    return res.response(request.method);
  }
  async migrate(request){
    if(request.method!=='POST')return Response.json({error:'Method not allowed'},{status:405});
    const body=await request.text();if(Buffer.byteLength(body)>8*1024*1024)return Response.json({error:'Batch too large'},{status:413});
    const data=JSON.parse(body);
    if(data.action==='wipe-test'){
      const manifest=this.ctx.storage.kv.get('manifest');if(!manifest?.testFixture)return new Response('Forbidden',{status:403});
      await this.ctx.storage.deleteAll();this.app=null;return Response.json({ok:true});
    }
    if(data.action==='status')return Response.json({ready:!!this.ctx.storage.kv.get('ready'),batch:this.ctx.storage.kv.get('last-batch')??-1,manifest:this.ctx.storage.kv.get('manifest')?.id||null});
    if(data.action==='schema'){
      const previous=this.ctx.storage.kv.get('manifest');
      if(previous)return previous.id===data.manifest.id?Response.json({ok:true,reused:true}):Response.json({error:'Another import already exists'},{status:409});
      this.ctx.storage.transactionSync(()=>{
        for(const table of data.manifest.tables){if(!/^CREATE TABLE\b/i.test(table.sql.trim()))throw Error('Table schema expected.');this.ctx.storage.sql.exec(table.sql).toArray();}
        this.ctx.storage.kv.put('manifest',data.manifest);
      });return Response.json({ok:true});
    }
    const manifest=this.ctx.storage.kv.get('manifest');
    if(!manifest||data.id!==manifest.id)return Response.json({error:'Unknown import'},{status:409});
    if(data.action==='rows'){
      if(this.ctx.storage.kv.get('ready'))return Response.json({error:'Store already activated'},{status:409});
      const key='batch:'+data.batch,checksum=digest(body),prior=this.ctx.storage.kv.get(key);
      if(prior)return prior===checksum?Response.json({ok:true,reused:true}):Response.json({error:'Batch changed'},{status:409});
      if(data.batch!==(this.ctx.storage.kv.get('last-batch')??-1)+1)return Response.json({error:'Batch out of order'},{status:409});
      const table=manifest.tables.find(t=>t.name===data.table);if(!table)throw Error('Unknown table');
      const sql='INSERT INTO '+identifier(table.name)+'('+table.columns.map(identifier).join(',')+') VALUES('+table.columns.map(()=>'?').join(',')+')';
      this.ctx.storage.transactionSync(()=>{
        for(const values of data.rows){if(values.length!==table.columns.length)throw Error('Column count mismatch');this.ctx.storage.sql.exec(sql,...values.map(decode)).toArray();}
        this.ctx.storage.kv.put(key,checksum);this.ctx.storage.kv.put('last-batch',data.batch);
      });return Response.json({ok:true,batch:data.batch});
    }
    if(data.action==='finish'){
      if(this.ctx.storage.kv.get('ready'))return Response.json({ok:true,reused:true});
      for(const table of manifest.tables){
        const sha=createHash('sha256');let count=0;
        const cursor=this.ctx.storage.sql.exec('SELECT '+table.columns.map(identifier).join(',')+' FROM '+identifier(table.name)+' ORDER BY rowid');
        for(const record of cursor){sha.update(JSON.stringify(table.columns.map(column=>encode(record[column])))+'\n');count++;}
        if(count!==table.rows||sha.digest('hex')!==table.sha256)throw Error('Verification failed for '+table.name);
      }
      this.ctx.storage.transactionSync(()=>{
        for(const sql of manifest.extraSchema)this.ctx.storage.sql.exec(sql).toArray();
        this.ctx.storage.kv.put('ready',true);this.ctx.storage.kv.put('verified-at',new Date().toISOString());
      });return Response.json({ok:true,tables:manifest.tables.length,verified:true});
    }
    return Response.json({error:'Unknown migration action'},{status:400});
  }
  alarm(){return this.ctx.blockConcurrencyWhile(()=>this.runAlarm());}
  async runAlarm(){
    if(!this.ctx.storage.kv.get('ready'))return;
    const settings=JSON.parse(this.db.prepare('SELECT document FROM backup_settings WHERE id=1').get().document);
    const backups=cloudBackups(this.ctx,this.db);
    if(settings.enabled){
      await backups.create('programare',{statusUpdate:fields=>{this.db.prepare('UPDATE backup_settings SET document=? WHERE id=1').run(JSON.stringify({...settings,...fields}));},record:(actor,method,route,status)=>this.db.prepare('INSERT INTO operation_audit(at,actor,method,route,status) VALUES(?,?,?,?,?)').run(new Date().toISOString(),actor,method,route,status)});
      await backups.schedule();
    }
  }
}
