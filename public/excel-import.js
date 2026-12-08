window.ExcelImport=(()=>{let worker=null,next=0,pending=new Map();function close(){if(worker)worker.terminate();worker=null;for(const p of pending.values()){clearTimeout(p.timer);p.reject(Error('Citire Excel anulată.'));}pending.clear();}
function request(data,transfer=[]){return new Promise((resolve,reject)=>{const id=++next,timer=setTimeout(()=>{close();reject(Error('Citirea Excel a durat prea mult. Simplifică fișierul și încearcă din nou.'));},25000);pending.set(id,{resolve,reject,timer});worker.postMessage({...data,id},transfer);});}
function cell(row,i){return String(row?.[i]??'').trim();}
function asInt(value){
  const n=typeof value==='number'?value:Number(String(value).replace(/\s/g,'').replace(',','.'));
  if(!Number.isFinite(n)||n<0||n>1e8)return null;
  const r=Math.round(n);
  return Math.abs(n-r)<1e-6?r:null;
}
function asMoney(value){
  const n=typeof value==='number'?value:Number(String(value).replace(/\s/g,'').replace(',','.'));
  if(!Number.isFinite(n)||n<0||n>1e8)return null;
  return Math.round(n*100)/100;
}
function looksAccent(rows){
  const h=(rows[0]||[]).map(c=>cell([c],0).toLowerCase());
  return h.includes('p/n')&&h.includes('clientprice')&&h.includes('stock');
}
function looksOwn(rows){
  return rows.some(r=>(r||[]).some(c=>/кол-во/i.test(String(c)))&&(r||[]).some(c=>/цена/i.test(String(c))));
}
function parseAccent(rows,rawRows){
  const h=(rows[0]||[]).map(c=>cell([c],0).toLowerCase());
  const iPn=h.indexOf('p/n'),iStock=h.indexOf('stock'),iPrice=h.indexOf('clientprice');
  if(iPn<0||iStock<0||iPrice<0)throw Error('Fișierul Accent trebuie să aibă coloanele P/N, stock și ClientPrice.');
  const items=[];
  for(let i=1;i<rows.length;i++){
    const code=cell(rows[i],iPn);
    if(!code)continue;
    const quantity=asInt(rawRows[i]?.[iStock]??rows[i][iStock]);
    const costUsd=asMoney(rawRows[i]?.[iPrice]??rows[i][iPrice]);
    if(quantity==null||costUsd==null)continue;
    items.push({code,quantity,costUsd});
  }
  if(!items.length)throw Error('Nu am găsit produse Accent în fișier.');
  return{kind:'accent',items};
}
function parseOwn(rows,rawRows){
  const header=rows.findIndex(r=>(r||[]).some(c=>/кол-во/i.test(String(c))));
  if(header<0)throw Error('Nu am găsit antetul de stoc 1C (Кол-во / Цена).');
  const items=[];
  for(let i=header+1;i<rows.length;i++){
    const a=cell(rows[i],0),code=cell(rows[i],1);
    if(!/^\d+$/.test(a)||!code)continue;
    const quantity=asInt(rawRows[i]?.[3]??rows[i][3]);
    const cost=asMoney(rawRows[i]?.[4]??rows[i][4]);
    if(quantity==null||cost==null)continue;
    items.push({code,quantity,cost});
  }
  if(!items.length)throw Error('Nu am găsit produse cu cod în exportul 1C.');
  return{kind:'own',items};
}
function parseGeneric(rows,rawRows){
  const h=(rows[0]||[]).map(c=>cell([c],0).toLowerCase());
  const iCode=h.findIndex(x=>['cod','code','sku','cod produs','p/n'].includes(x));
  const iQty=h.findIndex(x=>['cantitate','stoc','stock','quantity','кол-во'].includes(x));
  const iCost=h.findIndex(x=>['sinecost','cost','цена','clientprice'].includes(x));
  if(iCode<0||iQty<0)throw Error('Alege un export 1C sau Accent, ori un CSV cu coloanele cod și cantitate.');
  const items=[];
  for(let i=1;i<rows.length;i++){
    const code=cell(rows[i],iCode);
    if(!code)continue;
    const quantity=asInt(rawRows[i]?.[iQty]??rows[i][iQty]);
    if(quantity==null)continue;
    const rec={code,quantity};
    if(iCost>=0){
      const cost=asMoney(rawRows[i]?.[iCost]??rows[i][iCost]);
      if(cost!=null)rec.cost=cost;
    }
    items.push(rec);
  }
  if(!items.length)throw Error('Nu am găsit rânduri de importat.');
  return{kind:'generic',items};
}
function parse(rows,rawRows,wanted){
  const raw=rawRows||rows;
  if(wanted==='accent'){
    if(!looksAccent(rows))throw Error('Fișierul nu arată ca exportul Accent (P/N, ClientPrice, stock).');
    return parseAccent(rows,raw);
  }
  if(looksOwn(rows))return parseOwn(rows,raw);
  if(looksAccent(rows))throw Error('Acesta este un fișier Accent. Selectează sursa Accent.');
  return parseGeneric(rows,raw);
}
return{close,parse,looksAccent,looksOwn,async open(buffer){close();worker=new Worker('/excel-worker.js');worker.onmessage=e=>{const p=pending.get(e.data.id);if(!p)return;pending.delete(e.data.id);clearTimeout(p.timer);if(e.data.error)p.reject(Error(e.data.error));else p.resolve(e.data);};worker.onerror=()=>close();return request({action:'open',buffer},[buffer]);},sheet(name){return request({action:'sheet',sheet:name});},grid(name){return request({action:'grid',sheet:name});}};})();
