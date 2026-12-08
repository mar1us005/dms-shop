/**
 * talon.cjs — generează talonul de garanție .xls din examples/talon-garantie-template.xls
 * folosind scripts/fill-talon.ps1 (Excel COM). SN-urile se scriu pe rânduri în coloana H.
 * Condiție API: toate items[].serials complete (verificat în orders.cjs).
 */
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const run=require('node:util').promisify(require('node:child_process').execFile);

const ROOT=path.resolve(__dirname,'..');
const TEMPLATE=path.join(ROOT,'public','examples','talon-garantie-template.xls');
const SCRIPT=path.join(ROOT,'scripts','fill-talon.ps1');
const MONTHS_RO=['Ianuarie','Februarie','Martie','Aprilie','Mai','Iunie','Iulie','August','Septembrie','Octombrie','Noiembrie','Decembrie'];

function warrantyLuni(item,catalogProduct){
  if(Number.isSafeInteger(item.warrantyMonths)&&item.warrantyMonths>0)return item.warrantyMonths;
  if(catalogProduct&&Number.isSafeInteger(catalogProduct.warrantyMonths)&&catalogProduct.warrantyMonths>0)return catalogProduct.warrantyMonths;
  return '*';
}

function buildPayload(order,catalogById){
  const created=new Date(order.created||Date.now());
  const date=`${String(created.getDate()).padStart(2,'0')} ${MONTHS_RO[created.getMonth()]} ${created.getFullYear()}`;
  const lines=[];
  let total=0;
  for(const p of order.items||[]){
    const qty=Number(p.quantity)||0;
    if(qty<1)continue;
    const unit=Math.round((p.unitBani||0))/100;
    const sum=p.lineTotalBani!=null?Math.round(p.lineTotalBani)/100:Math.round(unit*qty*100)/100;
    total+=sum;
    const cat=catalogById?catalogById.get(p.id):null;
    const serials=Array.isArray(p.serials)?p.serials.map(s=>String(s||'').trim()).filter(Boolean):[];
    lines.push({
      code:p.code||'',
      name:p.name||'',
      unit,
      qty,
      sum,
      luni:warrantyLuni(p,cat),
      serial:serials.join('\n')
    });
  }
  return{
    nr:`Nr: ${order.id}`,
    date,
    total:Math.round(total*100)/100,
    lines
  };
}

async function fillFromTemplate(payload){
  if(!fs.existsSync(TEMPLATE))throw Error('Lipsește șablonul talonului de garanție.');
  if(!fs.existsSync(SCRIPT))throw Error('Lipsește scriptul de generare a talonului.');
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'dms-talon-'));
  const payloadPath=path.join(tmp,'payload.json');
  const outPath=path.join(tmp,'talon.xls');
  fs.writeFileSync(payloadPath,JSON.stringify(payload),'utf8');
  try{
    try{
      await run('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',SCRIPT,'-TemplatePath',TEMPLATE,'-OutputPath',outPath,'-PayloadFile',payloadPath],{encoding:'utf8',windowsHide:true,timeout:120000});
    }catch(error){
      throw Error('Nu am putut genera talonul Excel: '+String(error.stderr||error.stdout||error.message).trim().slice(0,400));
    }
    if(!fs.existsSync(outPath))throw Error('Fișierul talon nu a fost creat.');
    return fs.readFileSync(outPath);
  }finally{
    try{fs.rmSync(tmp,{recursive:true,force:true});}catch{}
  }
}

function generate(order,catalogById){
  return fillFromTemplate(buildPayload(order,catalogById));
}

/** Ex: DMS.000001 - DemoTrade - Iunie 03 2026 - Vanea.xls */
function safeFilePart(value,fallback='Comanda'){
  const cleaned=String(value??'')
    .normalize('NFC')
    .replace(/[\u0000-\u001f<>:"/\\|?*]+/g,' ')
    .replace(/\s+/g,' ')
    .trim()
    .replace(/[. ]+$/g,'');
  return cleaned||fallback;
}

function partyName(order){
  const c=order?.customer||{};
  if(c.type==='juridica'){
    const company=String(c.company||'').trim();
    if(company)return company;
  }
  return String(c.name||'').trim();
}

function exportFileName(order,ext='xls'){
  const created=new Date(order.created||Date.now());
  const date=`${MONTHS_RO[created.getMonth()]} ${String(created.getDate()).padStart(2,'0')} ${created.getFullYear()}`;
  const party=partyName(order)||'Comanda';
  return `${safeFilePart(order.id,'DMS')} - ${safeFilePart(order.seller?.brand||'DemoTrade')} - ${date} - ${safeFilePart(party)}.${ext}`;
}

function contentDisposition(fileName){
  const ascii=fileName.replace(/[^\x20-\x7E]/g,'_').replace(/"/g,'');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

module.exports={generate,buildPayload,warrantyLuni,exportFileName,contentDisposition};
