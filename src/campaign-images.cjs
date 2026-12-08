const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const httpCache=require('./http-cache.cjs');
const {identify}=require('./images.cjs');

const SLOTS={
  'hero-components':{file:'assets/campaigns/banner-components.png'},
  'hero-monitors':{file:'assets/campaigns/banner-monitors.png'},
  'hero-peripherals':{file:'assets/campaigns/banner-peripherals.png'},
  'rail-configurator':{file:'assets/campaigns/banner-configurator.png'},
  'rail-peripherals':{file:'assets/campaigns/banner-rail-peripherals.png'}
};

const DEFAULT_HERO_FILE='assets/campaigns/banner-components.png';
const DEFAULT_RAIL_FILE='assets/campaigns/banner-configurator.png';

function isValidSlot(slot){
  return /^(hero|rail)-[a-z][a-z0-9-]{0,39}$/.test(String(slot||''));
}

function mimeOfFile(file){
  const ext=path.extname(file).toLowerCase();
  if(ext==='.png')return'image/png';
  if(ext==='.jpg'||ext==='.jpeg')return'image/jpeg';
  if(ext==='.webp')return'image/webp';
  return'application/octet-stream';
}

module.exports=(db,json,root,staticResponder)=>{
  db.exec('CREATE TABLE IF NOT EXISTS campaign_banners (slot TEXT PRIMARY KEY, mime TEXT NOT NULL, bytes BLOB NOT NULL, hash TEXT NOT NULL, updated TEXT NOT NULL, operator TEXT NOT NULL)');

  function slotMeta(slot){
    if(SLOTS[slot])return SLOTS[slot];
    if(/^hero-[a-z][a-z0-9-]{0,39}$/.test(slot))return{file:DEFAULT_HERO_FILE};
    if(/^rail-[a-z][a-z0-9-]{0,39}$/.test(slot))return{file:DEFAULT_RAIL_FILE};
    return null;
  }

  function fileVersion(rel){
    if(staticResponder)return 'cloud';
    try{
      const st=fs.statSync(path.join(root,rel));
      return `${Math.floor(st.mtimeMs)}-${st.size}`;
    }catch{
      return'file';
    }
  }

  function snapshot(slot){
    if(!isValidSlot(slot)||!slotMeta(slot))return null;
    const row=db.prepare('SELECT hash,updated,operator FROM campaign_banners WHERE slot=?').get(slot);
    const meta=slotMeta(slot);
    return{
      slot,
      custom:!!row,
      image:row?`/media/campaigns/${slot}?v=${row.hash.slice(0,16)}`:`/media/campaigns/${slot}?v=${fileVersion(meta.file)}`,
      updated:row?.updated||null,
      operator:row?.operator||null
    };
  }

  function allSnapshots(){
    const keys=new Set(Object.keys(SLOTS));
    for(const row of db.prepare('SELECT slot FROM campaign_banners').all()){
      if(isValidSlot(row.slot))keys.add(row.slot);
    }
    return [...keys].sort().map(snapshot).filter(Boolean);
  }

  function decorateHomepage(home){
    const hero={slides:(home?.hero?.slides||[]).map(s=>({
      ...s,
      slot:`hero-${s.id}`,
      image:snapshot(`hero-${s.id}`)?.image||null
    }))};
    const rail=(home?.rail||[]).map(t=>({
      ...t,
      slot:`rail-${t.id}`,
      image:snapshot(`rail-${t.id}`)?.image||null
    }));
    return{hero,rail,intervalSeconds:home?.intervalSeconds,subcategoryShortcuts:home?.subcategoryShortcuts??null};
  }

  function serveDefault(slot,req,res){
    const meta=slotMeta(slot);
    if(!meta){json(res,404,{error:'Imagine indisponibilă.'});return true;}
    if(staticResponder)return staticResponder(req,res,meta.file);
    const file=path.join(root,meta.file);
    if(!fs.existsSync(file)){json(res,404,{error:'Imagine indisponibilă.'});return true;}
    httpCache.sendBytes(req,res,{bytes:fs.readFileSync(file),type:mimeOfFile(meta.file),etag:fileVersion(meta.file)});
    return true;
  }

  async function handle(req,res,route,authority,user){
    let match=route.match(/^\/media\/campaigns\/([a-z0-9-]+)$/);
    if(match&&['GET','HEAD'].includes(req.method)){
      const slot=match[1];
      if(!isValidSlot(slot)||!slotMeta(slot)){json(res,404,{error:'Imagine indisponibilă.'});return true;}
      const row=db.prepare('SELECT mime,bytes,hash FROM campaign_banners WHERE slot=?').get(slot);
      if(!row)return serveDefault(slot,req,res);
      httpCache.sendBytes(req,res,{bytes:Buffer.from(row.bytes),type:row.mime,etag:row.hash.slice(0,32)});
      return true;
    }

    if(req.method==='GET'&&route==='/api/admin/campaigns'){
      if(!user){json(res,401,{error:'Conectează-te pentru a continua.'});return true;}
      json(res,200,{banners:allSnapshots()});
      return true;
    }

    match=route.match(/^\/api\/admin\/campaigns\/([a-z0-9-]+)$/);
    if(!match)return false;
    if(!user){json(res,401,{error:'Conectează-te pentru a continua.'});return true;}
    const slot=match[1];
    if(!isValidSlot(slot)||!slotMeta(slot)){json(res,404,{error:'Slot necunoscut.'});return true;}
    if(req.headers.origin!==require('./request-origin.cjs')(req,authority)){json(res,403,{error:'Cerere nepermisă.'});return true;}

    if(req.method==='PUT'){
      try{
        let length=0,chunks=[];
        for await(const chunk of req){
          length+=chunk.length;
          if(length>5*1024*1024)throw Error('Fișierul depășește limita de 5 MB.');
          chunks.push(chunk);
        }
        const bytes=Buffer.concat(chunks);
        const info=identify(bytes);
        if(!info.width||!info.height||info.width>6000||info.height>6000||info.width*info.height>20000000){
          throw Error('Imaginea trebuie să aibă maximum 6000 px pe latură și 20 megapixeli.');
        }
        const hash=crypto.createHash('sha256').update(bytes).digest('hex');
        db.prepare('INSERT INTO campaign_banners VALUES(?,?,?,?,?,?) ON CONFLICT(slot) DO UPDATE SET mime=excluded.mime,bytes=excluded.bytes,hash=excluded.hash,updated=excluded.updated,operator=excluded.operator')
          .run(slot,info.mime,bytes,hash,new Date().toISOString(),user.username);
        json(res,200,snapshot(slot));
        return true;
      }catch(error){
        json(res,400,{error:error.message||'Upload eșuat.'});
        return true;
      }
    }

    if(req.method==='DELETE'){
      db.prepare('DELETE FROM campaign_banners WHERE slot=?').run(slot);
      json(res,200,snapshot(slot));
      return true;
    }

    json(res,405,{error:'Metodă nepermisă.'});
    return true;
  }

  return{handle,decorateHomepage,snapshot};
};
