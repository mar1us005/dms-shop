const crypto=require('node:crypto');
module.exports=(db,json,read,catalog,inventory,pcQuote)=>{
db.exec('CREATE TABLE IF NOT EXISTS bundles (id TEXT PRIMARY KEY, revision INTEGER NOT NULL, document TEXT NOT NULL)');
const definitions=()=>db.prepare('SELECT document FROM bundles ORDER BY rowid ASC').all().map(r=>JSON.parse(r.document));

function siteUnitBani(p){
  return Math.round((p.sale??p.price)*100);
}

function quote(id,strict=true,pcChoices={}){
  const row=db.prepare('SELECT document FROM bundles WHERE id=?').get(id);
  if(!row)throw Error('Pachetul nu există.');
  const bundle=JSON.parse(row.document);
  if(!bundle.enabled)throw Error('Pachetul nu este activ.');
  if(!pcChoices||typeof pcChoices!=='object'||Array.isArray(pcChoices)||Object.keys(pcChoices).some(id=>!bundle.parts.some(p=>String(p.productId)===id&&p.customizable&&!p.gift)))throw Error('Personalizare nepermisă pentru acest pachet.');
  const products=new Map(catalog().map(p=>[p.id,p]));
  const items=[];
  let available=true,baseBani=0,siteBani=0;
  const priced=bundle.parts.filter(part=>!part.gift).every(part=>Number.isSafeInteger(part.priceBani));
  for(const part of bundle.parts){
    const p=products.get(part.productId);
    if(!p){
      available=false;
      items.push({id:part.productId,name:'Produs indisponibil',quantity:part.quantity,gift:part.gift,baseBani:0,siteBani:0,partPriceBani:part.gift?0:part.priceBani,warrantyMonths:null,stockSource:'own'});
      continue;
    }
    const partStock=p.assembly&&pcChoices[p.id]?pcQuote(p,pcChoices[p.id],[...products.values()],{checkStock:false}).available:p.stock;
    if(partStock<part.quantity)available=false;
    const catalogLine=siteUnitBani(p)*part.quantity;
    siteBani+=catalogLine;
    const weight=part.gift?0:catalogLine;
    baseBani+=weight;
    let pcDelta=0;
    if(p.assembly&&pcChoices[p.id]){const selected=pcQuote(p,pcChoices[p.id],[...products.values()],{checkStock:strict}),base=pcQuote(p,{},[...products.values()],{checkStock:false});pcDelta=selected.totalBani-base.totalBani;}
    items.push({
      id:p.id,code:p.code,name:p.name,quantity:part.quantity,gift:part.gift,
      baseBani:weight,siteBani:catalogLine,
      partPriceBani:part.gift?0:(Number.isSafeInteger(part.priceBani)?part.priceBani+pcDelta:null),pcDelta,customizable:!!part.customizable,
      warrantyMonths:Number.isSafeInteger(p.warrantyMonths)?p.warrantyMonths:null,
      stockSource:p.stockSource==='accent'?'accent':'own'
    });
  }
  if(strict&&!available)throw Error('Pachetul nu mai este disponibil integral, inclusiv cadourile.');
  if(items.some(item=>!item.gift&&Number.isSafeInteger(item.partPriceBani)&&item.partPriceBani<1))throw Error('Personalizarea produce un preț invalid pentru o poziție din pachet.');
  let totalBani;
  if(priced){
    totalBani=items.reduce((sum,item)=>sum+(item.gift?0:(item.partPriceBani||0)*item.quantity),0);
  }else{
    totalBani=Math.min(bundle.priceBani,baseBani)+items.reduce((sum,i)=>sum+i.pcDelta*i.quantity,0);
  }
  if(!Number.isSafeInteger(totalBani)||totalBani<1){
    if(strict)throw Error('Pachetul nu are un preț valid.');
    available=false;
    totalBani=0;
  }
  let allocated=0;
  const paid=items.filter(p=>!p.gift);
  for(const item of items){
    if(item.gift)item.lineTotalBani=0;
    else if(priced)item.lineTotalBani=(item.partPriceBani||0)*item.quantity;
    else item.lineTotalBani=baseBani?Number(BigInt(totalBani)*BigInt(item.baseBani)/BigInt(baseBani)):0;
    allocated+=item.lineTotalBani;
    item.bundleId=bundle.id;
  }
  if(!priced){
    for(let i=0;allocated<totalBani;i++,allocated++)paid[i%paid.length].lineTotalBani++;
  }
  const commercialItems=items.map(({baseBani,partPriceBani,...p})=>({...p,unitBani:Math.floor(p.lineTotalBani/p.quantity)}));
  const physical=new Map();
  for(const item of commercialItems){
    const p=products.get(item.id);let expanded=[item];
    if(p?.assembly){
      try{const pc=pcQuote(p,pcChoices[p.id]||{},[...products.values()],{checkStock:strict});let assigned=0;
        expanded=pc.parts.map((x,i)=>{const lineTotalBani=i===pc.parts.length-1?item.lineTotalBani-assigned:Number(BigInt(item.lineTotalBani)*BigInt(x.lineTotalBani)/BigInt(pc.totalBani));assigned+=lineTotalBani;return{...x,quantity:x.quantity*item.quantity,lineTotalBani,unitBani:Math.floor(lineTotalBani/(x.quantity*item.quantity)),gift:item.gift,bundleId:bundle.id};});
        item.parts=expanded;
      }catch(e){if(strict)throw e;available=false;expanded=[];}
    }
    for(const x of expanded){const old=physical.get(x.id);if(old){old.quantity+=x.quantity;old.lineTotalBani+=x.lineTotalBani;old.unitBani=Math.floor(old.lineTotalBani/old.quantity);old.gift=old.gift&&x.gift;}else physical.set(x.id,{...x});}
  }
  for(const x of physical.values())if(x.quantity>(products.get(x.id)?.stock??0))available=false;
  if(strict&&!available)throw Error('Stoc insuficient pentru componentele cumulate ale pachetului.');
  return{
    id:bundle.id,name:bundle.name,revision:bundle.revision,totalBani,siteBani,available,
    items:[...physical.values()],commercialItems,pcChoices
  };
}

async function handle(req,res,route,authority,user){
  if(route==='/api/bundles'&&req.method==='GET'){
    json(res,200,{bundles:definitions().filter(b=>b.enabled).map(b=>quote(b.id,false))});
    return true;
  }
  if(route!=='/api/admin/bundles')return false;
  if(req.method==='GET'){json(res,200,{bundles:definitions()});return true;}
  if(req.headers.origin!==require('./request-origin.cjs')(req,authority)){json(res,403,{error:'Cerere nepermisă.'});return true;}
  if(req.method==='DELETE'){
    try{
      let size=0,chunks=[];
      for await(const chunk of req){
        size+=chunk.length;
        if(size>4096)throw Error('Cerere prea mare.');
        chunks.push(chunk);
      }
      const data=JSON.parse(Buffer.concat(chunks).toString()||'{}');
      const id=data.id;
      if(!id||!/^PK-[A-F0-9]{12}$/.test(id))throw Error('Identificator invalid.');
      const old=db.prepare('SELECT revision,document FROM bundles WHERE id=?').get(id);
      if(!old)throw Error('Pachetul nu există.');
      if(Number.isSafeInteger(data.revision)&&data.revision!==old.revision){
        json(res,409,{error:'Pachetul a fost modificat în altă filă. Reîncarcă lista.'});
        return true;
      }
      const prev=JSON.parse(old.document);
      db.prepare('DELETE FROM bundles WHERE id=?').run(id);
      if(inventory?.logHistory){
        inventory.logHistory(user.username,`Pachet șters: ${prev.name||id}`,[
          `Id: ${id}`,
          ...(Array.isArray(prev.parts)?prev.parts.map(p=>`Produs ${p.productId}: ${p.quantity} buc${p.gift?' (cadou)':''}`):[])
        ]);
      }
      json(res,200,{ok:true,id});
      return true;
    }catch(error){
      json(res,400,{error:error.message});
      return true;
    }
  }
  if(req.method!=='PUT'||!String(req.headers['content-type']).startsWith('application/json')){
    json(res,403,{error:'Cerere nepermisă.'});return true;
  }
  try{
    let size=0,chunks=[];
    for await(const chunk of req){
      size+=chunk.length;
      if(size>16384)throw Error('Cerere prea mare.');
      chunks.push(chunk);
    }
    const data=JSON.parse(Buffer.concat(chunks).toString());
    if(typeof data.name!=='string'||data.name.trim().length<3||data.name.length>180||typeof data.enabled!=='boolean'||!Number.isSafeInteger(data.revision)||data.revision<0){
      throw Error('Completează numele și starea pachetului.');
    }
    if(!Array.isArray(data.parts)||data.parts.length<2||data.parts.length>20)throw Error('Un pachet trebuie să aibă între 2 și 20 de produse distincte.');
    const seen=new Set(),products=new Map(read().products.map(p=>[p.id,p]));
    let normalTotal=0,hasPaid=false;
    const paidParts=data.parts.filter(part=>!part.gift);
    const priced=paidParts.length>0&&paidParts.every(part=>Number.isSafeInteger(part.priceBani)&&part.priceBani>=1);
    if(paidParts.some(part=>Number.isSafeInteger(part.priceBani))&&!priced){
      throw Error('Fiecare produs plătit trebuie să aibă un preț pozitiv.');
    }
    const parts=data.parts.map(part=>{
      const p=products.get(part.productId);
      if(!p||seen.has(p.id)||!Number.isSafeInteger(part.quantity)||part.quantity<1||part.quantity>100||typeof part.gift!=='boolean'){
        throw Error('Produse duplicate, necunoscute sau cantități invalide.');
      }
      seen.add(p.id);
      let priceBani=0;
      if(part.gift){
        priceBani=0;
      }else{
        hasPaid=true;
        normalTotal+=siteUnitBani(p)*part.quantity;
        if(priced){
          if(!Number.isSafeInteger(part.priceBani)||part.priceBani<1)throw Error('Fiecare produs plătit trebuie să aibă un preț pozitiv.');
          priceBani=part.priceBani;
        }
      }
      return{productId:p.id,quantity:part.quantity,gift:part.gift,customizable:!!p.assembly&&!part.gift&&part.customizable===true,...(priced?{priceBani}:{})};
    });
    if(!hasPaid)throw Error('Pachetul trebuie să conțină cel puțin un produs care nu este cadou.');
    let priceBani;
    if(priced){
      priceBani=parts.reduce((sum,part)=>sum+(part.gift?0:part.priceBani*part.quantity),0);
      if(!Number.isSafeInteger(priceBani)||priceBani<1)throw Error('Prețul total al pachetului trebuie să fie pozitiv.');
    }else{
      if(!Number.isSafeInteger(data.priceBani)||data.priceBani<1){
        throw Error('Prețul pachetului trebuie să fie pozitiv.');
      }
      // La dezactivare permitem prețul vechi chiar dacă prețurile din catalog au scăzut.
      if(data.enabled&&data.priceBani>normalTotal){
        throw Error('Prețul pachetului trebuie să fie pozitiv și să nu depășească totalul normal al produselor fără cadouri.');
      }
      priceBani=data.priceBani;
    }
    const id=data.id||'PK-'+crypto.randomBytes(6).toString('hex').toUpperCase();
    if(!/^PK-[A-F0-9]{12}$/.test(id))throw Error('Identificator invalid.');
    const old=db.prepare('SELECT * FROM bundles WHERE id=?').get(id);
    if(data.id&&!old)throw Error('Pachetul nu există.');
    if((old?.revision??0)!==data.revision){
      json(res,409,{error:'Pachetul a fost modificat în altă filă. Reîncarcă lista.'});
      return true;
    }
    const previous=old?JSON.parse(old.document):null;
    const record={
      id,name:data.name.trim(),enabled:data.enabled,priceBani,parts,
      revision:data.revision+1,
      history:[{time:new Date().toISOString(),operator:user.username,name:data.name.trim(),priceBani,enabled:data.enabled,parts},...(previous?.history||[])]
    };
    if(old)db.prepare('UPDATE bundles SET revision=?,document=? WHERE id=?').run(record.revision,JSON.stringify(record),id);
    else db.prepare('INSERT INTO bundles VALUES(?,?,?)').run(id,record.revision,JSON.stringify(record));
    if(inventory?.logHistory){
      inventory.logHistory(user.username,previous?`Pachet actualizat: ${record.name}`:`Pachet creat: ${record.name}`,[
        previous&&previous.enabled!==record.enabled?`Publicat: ${previous.enabled?'da':'nu'} → ${record.enabled?'da':'nu'}`:null,
        `Preț: ${(record.priceBani/100).toFixed(2)} MDL`,
        `Produse: ${record.parts.length}`,
        ...record.parts.map(p=>`Produs ${p.productId}: ${p.quantity} buc${p.gift?' (cadou)':''}`)
      ].filter(Boolean));
    }
    json(res,200,record);
    return true;
  }catch(error){
    json(res,400,{error:error.message});
    return true;
  }
}
return{handle,quote};
};
