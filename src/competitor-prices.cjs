const nomenclator=require('./nomenclator.cjs');
const KEYS=nomenclator.COMPETITOR_KEYS;
const LABEL=Object.fromEntries(nomenclator.COMPETITORS.map(c=>[c.key,c.label]));

function sourceKey(raw){
  if(raw==null||raw==='')return null;
  const value=String(raw).trim().toLowerCase();
  if(KEYS.includes(value))return value;
  throw Error('Sursă necunoscută. Folosește ultra, accent, atehno sau xstore.');
}

function parsePrice(value,label){
  if(value===undefined)return {skip:true};
  if(value===null||value==='')return {value:null};
  const n=Number(String(value).replace(',','.'));
  if(!Number.isFinite(n)||n<0||n>1e8)throw Error(label+' invalid.');
  return {value:n};
}

function patchFromItem(item,source){
  const patch={};
  if(source){
    const parsed=parsePrice(item.price,'Preț '+LABEL[source]);
    if(!parsed.skip)patch[source]=parsed.value;
  }
  for(const key of KEYS){
    if(!Object.prototype.hasOwnProperty.call(item,key))continue;
    const parsed=parsePrice(item[key],'Preț '+LABEL[key]);
    if(!parsed.skip)patch[key]=parsed.value;
  }
  return patch;
}

module.exports=(db,json,read)=>{
  async function handle(req,res,route,authority,user,viaToken){
    if(route!=='/api/admin/competitor-prices')return false;
    if(req.method==='GET'){
      const state=read();
      json(res,200,{
        competitors:nomenclator.COMPETITORS,
        products:state.products.filter(p=>p.published).map(p=>({
          code:p.code,
          name:p.name,
          price:p.price,
          sale:p.sale??null,
          competitors:nomenclator.competitorsOf(p)
        }))
      });
      return true;
    }
    if(req.method!=='POST'){json(res,405,{error:'Metodă nepermisă.'});return true;}
    if(!viaToken&&req.headers.origin!==require('./request-origin.cjs')(req,authority)){json(res,403,{error:'Cerere nepermisă.'});return true;}
    if(!String(req.headers['content-type']||'').startsWith('application/json')){json(res,415,{error:'Se acceptă JSON.'});return true;}
    try{
      let size=0,chunks=[];
      for await(const chunk of req){
        size+=chunk.length;
        if(size>5*1024*1024)throw Error('Cerere prea mare.');
        chunks.push(chunk);
      }
      let data;
      try{data=JSON.parse(Buffer.concat(chunks).toString());}catch{throw Error('JSON invalid.');}
      const source=sourceKey(data.source);
      if(!Array.isArray(data.items)||!data.items.length)throw Error('Lista de prețuri este goală.');
      if(data.items.length>20000)throw Error('Maximum 20.000 de rânduri.');
      const current=read();
      const byCode=new Map(current.products.map(p=>[String(p.code).trim().toLowerCase(),p]));
      const unmatched=[],updated=[],errors=[];
      const seen=new Set();
      data.items.forEach((item,index)=>{
        try{
          if(!item||typeof item!=='object')throw Error('Rând invalid.');
          const code=String(item.code||'').trim();
          if(!code)throw Error('Cod lipsă.');
          const key=code.toLowerCase();
          if(seen.has(key))throw Error('Cod duplicat '+code+'.');
          seen.add(key);
          const product=byCode.get(key);
          if(!product){unmatched.push(code);return;}
          const patch=patchFromItem(item,source);
          if(!Object.keys(patch).length)return;
          const prev=nomenclator.competitorsOf(product);
          const next={...prev,...patch};
          if(KEYS.every(k=>(prev[k]??null)===(next[k]??null)))return;
          product.competitors=next;
          const changes=KEYS.filter(k=>(prev[k]??null)!==(next[k]??null)).map(k=>`${LABEL[k]}: ${prev[k]??'—'} → ${next[k]??'—'}`);
          updated.push({code:product.code,changes});
        }catch(error){
          errors.push(`Rând ${index+1}: ${error.message}`);
        }
      });
      if(errors.length)throw Error('Import blocat. Nicio modificare nu a fost aplicată.\n'+errors.slice(0,50).join('\n'));
      if(!updated.length){
        json(res,200,{updated:0,unmatched,revision:current.revision});
        return true;
      }
      const at=new Date().toISOString();
      const next={
        ...current,
        revision:current.revision+1,
        history:[{
          time:at,
          operator:user.username,
          title:`${user.username}: prețuri concurenți${source?' '+LABEL[source]:''} (${updated.length} produse)`,
          changes:updated.flatMap(u=>u.changes.map(c=>`${u.code} / ${c}`)).slice(0,400)
        },...(Array.isArray(current.history)?current.history:[])].slice(0,500)
      };
      const validated=nomenclator.validateDocument(next);
      db.exec('BEGIN IMMEDIATE');
      try{
        const fresh=read();
        if(fresh.revision!==current.revision){
          db.exec('ROLLBACK');
          json(res,409,{error:'Catalogul a fost modificat. Repetă importul.'});
          return true;
        }
        db.prepare('UPDATE catalog SET revision=?,document=? WHERE id=1').run(validated.revision,JSON.stringify(validated));
        db.exec('COMMIT');
      }catch(error){
        db.exec('ROLLBACK');
        throw error;
      }
      json(res,200,{updated:updated.length,unmatched,revision:validated.revision});
      return true;
    }catch(error){
      json(res,400,{error:error.message});
      return true;
    }
  }
  return{handle};
};
