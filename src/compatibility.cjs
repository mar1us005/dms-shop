const LEGACY_SLOTS=['cpu','board','ram','gpu','ssd','psu','case','cooler'];

function valuesOf(product,specId,valueById){
  const ids=Array.isArray(product?.specValueIds)?product.specValueIds:[];
  return ids.filter(id=>{
    const v=valueById.get(id);
    return v&&v.specificationId===specId;
  });
}

function evaluate(selection,products,existing={},nom={},quantities={}){
  const errors=[],warnings=[],missing=[],chosen={},items=[];
  for(const id of Object.values(selection)){const p=products.find(p=>p.id===Number(id));if(p?.requestPrice)errors.push('Solicită preț B2B pentru '+p.name+' înainte de comandă.');}
  let totalBani=0;
  const byId=new Map(products.map(p=>[p.id,p]));
  const subById=new Map((nom.subcategories||[]).map(s=>[s.id,s]));
  const specById=new Map((nom.specifications||[]).map(s=>[s.id,s]));
  const valueById=new Map((nom.specificationValues||[]).map(v=>[v.id,v]));
  const cfg=nom.configurator&&typeof nom.configurator==='object'?nom.configurator:{};
  const hasSteps=Array.isArray(cfg.steps)&&cfg.steps.length;
  const steps=hasSteps
    ?[...cfg.steps].sort((a,b)=>a.sort-b.sort||a.id-b.id)
    :LEGACY_SLOTS.map((key,i)=>({id:key,typeKey:key,required:key!=='gpu',sort:i+1,name:key}));

  const typeSelection={...selection};
  for(const step of steps){
    const sub=subById.get(step.subcategoryId);
    const pid=Number(selection[step.id]||0);
    if(pid&&sub?.typeKey&&typeSelection[sub.typeKey]==null)typeSelection[sub.typeKey]=pid;
  }

  const chosenType={};
  for(const step of steps){
    const sub=subById.get(step.subcategoryId);
    const typeKey=step.typeKey||sub?.typeKey||(typeof step.id==='string'?step.id:null);
    const id=Number(selection[step.id]||(typeKey&&typeSelection[typeKey])||0);
    if(!id){
      if(step.required!==false)missing.push(step.name&&step.name!==typeKey?step.name:typeKey||String(step.id));
      continue;
    }
    const p=byId.get(id);
    if(!p){errors.push(`Produs indisponibil: ${step.name||typeKey}.`);continue;}
    const fitsSub=step.subcategoryId?p.subcategoryId===step.subcategoryId||(!p.subcategoryId&&typeKey&&p.type===typeKey):true;
    const fitsType=!step.subcategoryId&&typeKey?p.type===typeKey:true;
    if(!fitsSub||!fitsType){errors.push(`Produs indisponibil sau categorie incorectă: ${step.name||typeKey}.`);continue;}
    chosen[step.id]=p;
    if(typeKey)chosenType[typeKey]=p;
    const qty=existing[p.id]??0;
    if(!Number.isSafeInteger(qty)||qty<0||qty>100000000){errors.push('Cantitate invalidă în coș.');continue;}
    const count=Number.isSafeInteger(quantities[step.id])&&quantities[step.id]>=1&&quantities[step.id]<=10?quantities[step.id]:1;
    if(p.stock<qty+count)errors.push(`${p.name}: stoc insuficient pentru configurație și coș.`);
    const unitBani=Math.round((p.sale??p.price)*100);
    totalBani+=unitBani*count;
    items.push({id:p.id,name:p.name,quantity:count,unitBani});
  }

  for(const m of cfg.matches||[]){
    const left=chosen[m.leftStepId];
    const right=chosen[m.rightStepId];
    if(!left||!right)continue;
    const spec=specById.get(m.specId);
    const specName=spec?.name||'specificație';
    const leftName=steps.find(s=>s.id===m.leftStepId)?.name||'componenta';
    const rightName=steps.find(s=>s.id===m.rightStepId)?.name||'componenta';
    const lv=valuesOf(left,m.specId,valueById);
    const rv=valuesOf(right,m.specId,valueById);
    if(!lv.length||!rv.length){
      warnings.push(`Lipsesc valorile de ${specName} pentru verificarea dintre ${leftName} și ${rightName}.`);
      continue;
    }
    if(m.type==='accepts'){
      const allowed=new Set(rv);
      if(!lv.every(id=>allowed.has(id)))errors.push(`${rightName} nu acceptă ${specName} de la ${leftName}.`);
    }else if(!lv.some(id=>rv.includes(id))){
      errors.push(`${specName}: ${leftName} și ${rightName} nu se potrivesc.`);
    }
  }

  const normal=v=>String(v).trim().toUpperCase();
  function pair(a,af,b,bf,test,message){
    if(!chosenType[a]||!chosenType[b])return;
    const av=chosenType[a].technical?.[af],bv=chosenType[b].technical?.[bf];
    if(av===undefined||av===null||av===''||bv===undefined||bv===null||bv===''){
      warnings.push(`Lipsesc date pentru verificarea: ${message}`);
      return;
    }
    if(!test(av,bv))errors.push(message);
  }
  pair('cpu','socket','board','socket',(a,b)=>normal(a)===normal(b),'Socket-ul procesorului nu corespunde plăcii de bază.');
  pair('ram','ramType','board','ramType',(a,b)=>a===b,'Tipul RAM nu corespunde plăcii de bază.');
  pair('ram','modules','board','ramSlots',(a,b)=>a<=b,'Kitul RAM are mai multe module decât sloturile disponibile.');
  pair('ram','capacity','board','maxRam',(a,b)=>a<=b,'Capacitatea RAM depășește limita plăcii de bază.');
  pair('board','formFactor','case','boardFormats',(a,b)=>b.some(x=>normal(x)===normal(a)),'Formatul plăcii de bază nu este acceptat de carcasă.');
  pair('gpu','length','case','maxGpuLength',(a,b)=>a<=b,'Placa video depășește lungimea acceptată de carcasă.');
  pair('gpu','recommendedPsu','psu','wattage',(a,b)=>a<=b,'Puterea sursei este sub recomandarea plăcii video.');
  pair('psu','formFactor','case','psuFormats',(a,b)=>b.some(x=>normal(x)===normal(a)),'Formatul sursei nu este acceptat de carcasă.');
  pair('cpu','socket','cooler','sockets',(a,b)=>b.some(x=>normal(x)===normal(a)),'Coolerul nu acceptă socket-ul procesorului.');
  pair('cooler','height','case','maxCoolerHeight',(a,b)=>a<=b,'Coolerul depășește înălțimea acceptată de carcasă.');
  if(chosenType.cpu&&chosenType.board){
    const verified=chosenType.board.technical?.cpuCodes;
    if(verified?.length&&!verified.includes(chosenType.cpu.code))errors.push('Procesorul nu se află în lista de procesoare acceptate de această placă de bază.');
  }
  if(chosenType.cpu&&!chosenType.gpu){
    if(chosenType.cpu.technical?.integratedGraphics===false)errors.push('Procesorul nu are grafică integrată. Alege o placă video.');
    else if(chosenType.cpu.technical?.integratedGraphics!==true)warnings.push('Grafica integrată nu este documentată. Poate fi necesară o placă video.');
  }
  if(chosenType.ssd&&chosenType.board){
    const inter=chosenType.ssd.technical?.interface,key=inter==='NVMe'?'nvmeSlots':inter==='SATA'?'sataPorts':null;
    if(!key||chosenType.board.technical?.[key]===undefined)warnings.push('Interfața stocării și porturile plăcii necesită verificare.');
    else if(chosenType.board.technical[key]<1)errors.push('Placa de bază nu are portul necesar pentru stocarea aleasă.');
  }
  warnings.push('Verifică manual conectorii de alimentare, puterea totală, răcirea și spațiul pentru cabluri.');
  return{errors,warnings:[...new Set(warnings)],missing,items,total:totalBani/100,canAdd:!errors.length&&!missing.length};
}

module.exports={evaluate};
