(()=>{
const $=s=>document.querySelector(s);
let api={getState:()=>({configurator:{steps:[],matches:[]},subcategories:[],specifications:[],specificationValues:[],products:[],categories:[]}),commit:async()=>{},toast:()=>{}};
let dragStepId=null;

const Nom=()=>window.AdminNomenclator||{};
const esc=s=>Nom().escapeHTML?Nom().escapeHTML(s):String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nextId=list=>Nom().nextId?Nom().nextId(list):Math.max(0,...list.map(i=>i.id))+1;

function cfgOf(state){
  return Nom().sanitizeConfigurator
    ?Nom().sanitizeConfigurator(state.configurator,state.subcategories,state.specifications)
    :state.configurator||{steps:[],matches:[]};
}

function assigned(sub){return new Set(sub?.specificationIds||[]);}

function sharedSpecs(state,subA,subB){
  const a=assigned(subA),b=assigned(subB);
  return state.specifications.filter(s=>s.active&&a.has(s.id)&&b.has(s.id)).sort((x,y)=>x.sort-y.sort||x.name.localeCompare(y.name,'ro'));
}

function matchKey(m){
  if(m.type==='accepts')return [m.type,m.specId,m.leftStepId,m.rightStepId].join(':');
  return [m.type,m.specId,Math.min(m.leftStepId,m.rightStepId),Math.max(m.leftStepId,m.rightStepId)].join(':');
}

function existingKeys(matches){return new Set((matches||[]).map(matchKey));}
function matchType(){return document.querySelector('input[name="cfg-match-type"]:checked')?.value||'same';}
function matchFormula(specName,leftName,rightName,type){
  const s=specName||'Spec';
  const a=leftName||'A';
  const b=rightName||'B';
  if(type==='accepts')return `${s}(${a}) ∈ ${s}(${b})`;
  return `${s}(${a}) ∩ ${s}(${b})`;
}
function matchExplain(specName,leftName,rightName,type){
  const s=specName||'specificația';
  const a=leftName||'A';
  const b=rightName||'B';
  if(type==='accepts'){
    return `OK dacă fiecare valoare de ${s} de pe «${a}» apare pe «${b}» (ex. AM5 pe placă ∈ AM4+AM5 pe cooler).`;
  }
  return `OK dacă «${a}» și «${b}» au măcar o valoare comună de ${s} (ex. ambele AM5, sau placă AM5 și cooler AM4+AM5).`;
}

function suggestions(state){
  const {steps,matches}=cfgOf(state);
  const subById=new Map(state.subcategories.map(s=>[s.id,s]));
  const have=existingKeys(matches);
  const out=[];
  for(let i=0;i<steps.length;i++){
    for(let j=i+1;j<steps.length;j++){
      const a=steps[i],b=steps[j];
      for(const spec of sharedSpecs(state,subById.get(a.subcategoryId),subById.get(b.subcategoryId))){
        const candidate={type:'same',specId:spec.id,leftStepId:a.id,rightStepId:b.id};
        if(have.has(matchKey(candidate)))continue;
        out.push({spec,left:a,right:b,type:'same'});
      }
    }
  }
  return out.slice(0,12);
}

function unusedSubs(state){
  const used=new Set(cfgOf(state).steps.map(s=>s.subcategoryId));
  return state.subcategories.filter(s=>s.active&&!used.has(s.id)).sort((a,b)=>a.sort-b.sort||a.name.localeCompare(b.name,'ro'));
}

function subOptions(state,selectedId){
  const used=new Set(cfgOf(state).steps.map(s=>s.subcategoryId));
  return state.subcategories.filter(s=>s.active&&(s.id===selectedId||!used.has(s.id)))
    .sort((a,b)=>a.sort-b.sort||a.name.localeCompare(b.name,'ro'));
}

function matchesForStep(matches,stepId){
  return matches.filter(m=>m.leftStepId===stepId||m.rightStepId===stepId);
}

function pairMatches(matches,aId,bId){
  return matches.filter(m=>(m.leftStepId===aId&&m.rightStepId===bId)||(m.leftStepId===bId&&m.rightStepId===aId));
}

function warnings(state){
  const {steps,matches}=cfgOf(state);
  const subById=new Map(state.subcategories.map(s=>[s.id,s]));
  const specById=new Map(state.specifications.map(s=>[s.id,s]));
  const products=state.products||[];
  const out=[];
  for(const step of steps){
    const pub=products.filter(p=>p.subcategoryId===step.subcategoryId&&p.published!==false);
    if(!pub.length)out.push(`Pasul «${step.name}» nu are produse publicate.`);
  }
  for(const m of matches){
    const left=steps.find(s=>s.id===m.leftStepId);
    const right=steps.find(s=>s.id===m.rightStepId);
    const spec=specById.get(m.specId);
    if(!left||!right||!spec)continue;
    const shared=sharedSpecs(state,subById.get(left.subcategoryId),subById.get(right.subcategoryId));
    if(!shared.some(s=>s.id===m.specId)){
      out.push(`«${left.name}» și «${right.name}» nu au specificația «${spec.name}» pe ambele subcategorii — legătura nu poate funcționa.`);
      continue;
    }
    const valueIds=new Set((state.specificationValues||[]).filter(v=>v.specificationId===m.specId).map(v=>v.id));
    if(!valueIds.size)continue;
    const missLeft=products.filter(p=>p.subcategoryId===left.subcategoryId&&p.published!==false&&!(p.specValueIds||[]).some(id=>valueIds.has(id))).length;
    const missRight=products.filter(p=>p.subcategoryId===right.subcategoryId&&p.published!==false&&!(p.specValueIds||[]).some(id=>valueIds.has(id))).length;
    if(missLeft)out.push(`${missLeft} produs${missLeft===1?'':'e'} din «${left.name}» nu au «${spec.name}» completat.`);
    if(missRight)out.push(`${missRight} produs${missRight===1?'':'e'} din «${right.name}» nu au «${spec.name}» completat.`);
  }
  return [...new Set(out)].slice(0,6);
}

async function saveCfg(next,title,changes){
  next.configurator=Nom().sanitizeConfigurator(next.configurator,next.subcategories,next.specifications);
  if(api.log)api.log(next,title,changes);
  await api.commit(next);
  paint();
}

function fillAddForm(state){
  const free=unusedSubs(state);
  const sel=$('#cfg-add-sub');
  const btn=$('#cfg-add-step-btn');
  if(!sel)return;
  sel.innerHTML=free.length
    ?free.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')
    :'<option value="">—</option>';
  sel.disabled=!free.length;
  if(btn)btn.disabled=!free.length;
}

function paintMatrix(state,steps,matches){
  const wrap=$('#cfg-matrix-wrap');
  const countEl=$('#cfg-matrix-count');
  if(!wrap)return;
  if(steps.length<2){
    wrap.innerHTML='<p class="cfg-grid-empty">Adaugă cel puțin 2 pași ca să vezi matricea.</p>';
    if(countEl)countEl.textContent='';
    return;
  }
  const linkedPairs=new Set();
  for(const m of matches){
    const a=Math.min(m.leftStepId,m.rightStepId),b=Math.max(m.leftStepId,m.rightStepId);
    linkedPairs.add(a+':'+b);
  }
  if(countEl)countEl.textContent=linkedPairs.size
    ?`${linkedPairs.size} perechi legate`
    :'Apasă + ca să legi doi pași';
  const subById=new Map(state.subcategories.map(s=>[s.id,s]));
  const specById=new Map(state.specifications.map(s=>[s.id,s]));
  const head=steps.map(s=>`<th title="${esc(s.name)}">${esc(s.name)}</th>`).join('');
  const body=steps.map((row,ri)=>{
    const cells=steps.map((col,ci)=>{
      if(ri===ci)return '<td class="cfg-matrix-self">—</td>';
      if(ci<ri)return '<td class="cfg-matrix-mirror"></td>';
      const linked=pairMatches(matches,row.id,col.id);
      const shared=sharedSpecs(state,subById.get(row.subcategoryId),subById.get(col.subcategoryId));
      if(!shared.length&&!linked.length){
        return `<td class="cfg-matrix-na" title="Nicio specificație comună">·</td>`;
      }
      if(linked.length){
        const labels=linked.map(m=>{
          const spec=specById.get(m.specId);
          return matchFormula(spec?.name,row.name,col.name,m.type);
        }).join('\n');
        const short=linked.map(m=>esc(specById.get(m.specId)?.name||'?')).join(', ');
        return `<td class="cfg-matrix-on" title="${esc(labels)}">
          <button type="button" class="cfg-matrix-cell" data-cfg-matrix-edit="${row.id}" data-right="${col.id}">${short}</button>
        </td>`;
      }
      return `<td class="cfg-matrix-off">
        <button type="button" class="cfg-matrix-cell" data-cfg-matrix-add="${row.id}" data-right="${col.id}" title="Adaugă legătură">+</button>
      </td>`;
    }).join('');
    return `<tr><th title="${esc(row.name)}">${esc(row.name)}</th>${cells}</tr>`;
  }).join('');
  wrap.innerHTML=`<table class="cfg-grid cfg-matrix"><thead><tr><th></th>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

function paintExtrasSettings(state){
 let panel=$('#cfg-extras-settings');if(!panel){panel=document.createElement('details');panel.id='cfg-extras-settings';panel.className='cfg-extras-settings';$('#cfg-steps').closest('table').parentElement.before(panel);}
 const sections=cfgOf(state).extras||[],groups=window.ConfigExtras.groups;
 panel.innerHTML='<summary>Software, periferice, mobilier și accesorii</summary><p>Secțiuni opționale, cu mai multe produse și cantități. Asociază subcategoriile din catalog; fără produse publicate se afișează o stare goală. O subcategorie poate aparține unei singure secțiuni.</p><form class="cfg-extras-form"><div class="cfg-extras-rows"></div><button type="button" data-extra-new>Adaugă secțiune</button><button type="submit">Salvează secțiunile</button><p role="status" data-extra-status></p></form>';
 const rows=panel.querySelector('.cfg-extras-rows');
 const addRow=s=>{const row=document.createElement('fieldset');row.dataset.sectionId=s.id;row.innerHTML='<legend>'+esc(s.name)+'</legend><label>Denumire<input name="name" required maxlength="80" value="'+esc(s.name)+'"></label><label>Grup<select name="group">'+groups.map(g=>'<option value="'+g.id+'" '+(g.id===s.group?'selected':'')+'>'+g.name+'</option>').join('')+'</select></label><label>Ordine<input name="sort" type="number" min="0" max="999" step="1" required value="'+s.sort+'"></label><label><input name="active" type="checkbox" '+(s.active?'checked':'')+'> Vizibilă</label><details><summary>Subcategorii din catalog ('+s.subcategoryIds.length+')</summary><div class="cfg-extra-subchoices">'+state.subcategories.map(sub=>'<label><input type="checkbox" name="sub" value="'+sub.id+'" '+(s.subcategoryIds.includes(sub.id)?'checked':'')+'> '+esc(sub.name)+(sub.active===false?' (inactivă)':'')+'</label>').join('')+'</div></details><button type="button" data-remove>Șterge secțiunea</button>';row.querySelector('[data-remove]').onclick=()=>row.remove();rows.append(row);};sections.forEach(addRow);
 panel.querySelector('[data-extra-new]').onclick=()=>addRow({id:'extra-'+crypto.randomUUID().slice(0,8),name:'Secțiune nouă',group:'accessories',sort:rows.children.length,active:true,subcategoryIds:[]});
 panel.querySelector('form').onsubmit=async e=>{e.preventDefault();const status=panel.querySelector('[data-extra-status]'),button=e.submitter;try{button.disabled=true;const used=new Set();const extras=[...rows.children].map(row=>{const ids=[...row.querySelectorAll('[name=sub]:checked')].map(i=>Number(i.value));for(const id of ids){if(used.has(id))throw Error('Aceeași subcategorie este asociată mai multor secțiuni. Corectează selecțiile.');used.add(id);}return{id:row.dataset.sectionId,name:row.querySelector('[name=name]').value.trim(),group:row.querySelector('[name=group]').value,sort:Number(row.querySelector('[name=sort]').value),active:row.querySelector('[name=active]').checked,subcategoryIds:ids};});if(extras.length>60)throw Error('Maximum 60 de secțiuni.');const next=structuredClone(api.getState());next.configurator={...cfgOf(next),extras};await saveCfg(next,'Secțiuni suplimentare configurator',[]);api.toast('Secțiunile au fost salvate.');}catch(error){status.textContent=error.message;}finally{button.disabled=false;}};
}
function paint(){
  const stepsBox=$('#cfg-steps');
  const matchesBox=$('#cfg-matches');
  if(!stepsBox||!matchesBox)return;
  const state=api.getState();
  paintExtrasSettings(state);
  const {steps,matches}=cfgOf(state);
  const subById=new Map(state.subcategories.map(s=>[s.id,s]));
  const specById=new Map(state.specifications.map(s=>[s.id,s]));

  if($('#cfg-steps-count'))$('#cfg-steps-count').textContent=steps.length
    ?`${steps.length} rânduri`
    :'Fără pași';
  if($('#cfg-matches-count'))$('#cfg-matches-count').textContent=matches.length
    ?`${matches.length} rânduri`
    :'Fără legături';

  const tips=suggestions(state);
  const warns=warnings(state);
  const warnBox=$('#cfg-warnings');
  if(warnBox){
    warnBox.hidden=!warns.length;
    warnBox.innerHTML=warns.map(w=>`<p>${esc(w)}</p>`).join('');
  }

  stepsBox.innerHTML=steps.length?steps.map((step,index)=>{
    const sub=subById.get(step.subcategoryId);
    const opts=subOptions(state,step.subcategoryId).map(s=>`<option value="${s.id}"${s.id===step.subcategoryId?' selected':''}>${esc(s.name)}</option>`).join('');
    const linked=matchesForStep(matches,step.id);
    const linkText=linked.length
      ?linked.map(m=>{
        const otherId=m.leftStepId===step.id?m.rightStepId:m.leftStepId;
        const other=steps.find(s=>s.id===otherId);
        const spec=specById.get(m.specId);
        return `${other?.name||'—'} (${spec?.name||'?'})`;
      }).join(', ')
      :'—';
    const required=step.required!==false;
    return `<tr class="cfg-row${dragStepId===step.id?' is-dragging':''}" data-step="${step.id}">
      <td class="cfg-col-num">${index+1}</td>
      <td class="cfg-col-drag">
        <button type="button" class="cfg-drag-handle" data-cfg-drag="${step.id}" title="Trage pentru ordine" aria-label="Mută pasul ${esc(step.name)}"><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="5" cy="3.5" r="1.25"/><circle cx="11" cy="3.5" r="1.25"/><circle cx="5" cy="8" r="1.25"/><circle cx="11" cy="8" r="1.25"/><circle cx="5" cy="12.5" r="1.25"/><circle cx="11" cy="12.5" r="1.25"/></svg></button>
      </td>
      <td><input class="cfg-cell" data-cfg-name="${step.id}" value="${esc(step.name)}" maxlength="80"></td>
      <td><select class="cfg-cell" data-cfg-sub="${step.id}">${opts}</select></td>
      <td><select class="cfg-cell" data-cfg-required="${step.id}"><option value="1"${required?' selected':''}>Obligatoriu</option><option value="0"${!required?' selected':''}>Opțional</option></select></td>
      <td class="cfg-links-cell" title="${esc(linkText)}">${esc(linkText)}</td>
      <td class="cfg-col-act"><button type="button" class="cfg-cell-btn cfg-cell-danger" data-cfg-del-step="${step.id}">Șterge</button></td>
    </tr>`;
  }).join(''):`<tr><td colspan="7" class="cfg-grid-empty">Completează rândul de jos și apasă Adaugă.</td></tr>`;

  const sugWrap=$('#cfg-suggestions-wrap');
  const sug=$('#cfg-suggestions');
  const sugAll=$('#cfg-add-all-suggestions');
  const sugLabel=$('#cfg-suggestions-label');
  if(sugWrap&&sug){
    sugWrap.hidden=!tips.length;
    if(sugLabel)sugLabel.textContent=tips.length===1?'1 recomandare':`${tips.length} recomandări`;
    if(sugAll){sugAll.hidden=!tips.length;sugAll.textContent=`Adaugă toate (${tips.length})`;}
    sug.innerHTML=tips.map(t=>`<button type="button" class="cfg-suggest-chip" data-cfg-suggest="${t.spec.id}" data-left="${t.left.id}" data-right="${t.right.id}" title="${esc(matchFormula(t.spec.name,t.left.name,t.right.name,'same'))}">${esc(matchFormula(t.spec.name,t.left.name,t.right.name,'same'))}</button>`).join('');
  }

  matchesBox.innerHTML=matches.length?matches.map((m,index)=>{
    const left=steps.find(s=>s.id===m.leftStepId);
    const right=steps.find(s=>s.id===m.rightStepId);
    const spec=specById.get(m.specId);
    const stepOpts=steps.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('');
    const subL=subById.get(left?.subcategoryId);
    const subR=subById.get(right?.subcategoryId);
    const specs=left&&right?sharedSpecs(state,subL,subR):[];
    const specOpts=(specs.length?specs:state.specifications.filter(s=>s.id===m.specId))
      .map(s=>`<option value="${s.id}"${s.id===m.specId?' selected':''}>${esc(s.name)}</option>`).join('');
    const formula=matchFormula(spec?.name,left?.name,right?.name,m.type);
    return `<tr class="cfg-row" data-match="${m.id}">
      <td class="cfg-col-num">${index+1}</td>
      <td><select class="cfg-cell" data-cfg-match-spec="${m.id}">${specOpts||`<option value="${m.specId}">${esc(spec?.name||'—')}</option>`}</select></td>
      <td><select class="cfg-cell" data-cfg-match-left="${m.id}">${stepOpts}</select></td>
      <td><select class="cfg-cell" data-cfg-match-right="${m.id}">${stepOpts}</select></td>
      <td><select class="cfg-cell" data-cfg-match-type="${m.id}"><option value="same"${m.type!=='accepts'?' selected':''}>Valoare comună</option><option value="accepts"${m.type==='accepts'?' selected':''}>Dreapta acoperă</option></select></td>
      <td class="cfg-formula-cell" title="${esc(matchExplain(spec?.name,left?.name,right?.name,m.type))}"><code>${esc(formula)}</code></td>
      <td class="cfg-col-act"><button type="button" class="cfg-cell-btn cfg-cell-danger" data-cfg-del-match="${m.id}">Șterge</button></td>
    </tr>`;
  }).join(''):`<tr><td colspan="7" class="cfg-grid-empty">${tips.length?'Alege o recomandare sau apasă + Legătură.':'Atribuie specificații comune în Setări → Specificații, apoi revino.'}</td></tr>`;

  // Fix selected attributes for left/right (replace only first occurrence is fragile — set via DOM after)
  matchesBox.querySelectorAll('[data-cfg-match-left]').forEach(sel=>{
    const m=matches.find(x=>x.id===Number(sel.dataset.cfgMatchLeft));
    if(m)sel.value=String(m.leftStepId);
  });
  matchesBox.querySelectorAll('[data-cfg-match-right]').forEach(sel=>{
    const m=matches.find(x=>x.id===Number(sel.dataset.cfgMatchRight));
    if(m)sel.value=String(m.rightStepId);
  });

  paintMatrix(state,steps,matches);

  const preview=$('#cfg-preview-list');
  if(preview){
    preview.innerHTML=steps.length
      ?steps.map((s,i)=>`${i?'<li class="cfg-preview-arrow" aria-hidden="true">→</li>':''}<li class="${s.required===false?'is-optional':''}"><span>${esc(s.name)}</span>${s.required===false?'<small>opțional</small>':''}</li>`).join('')
      :'<li class="cfg-preview-empty">Pașii apar aici după ce îi adaugi.</li>';
  }

  fillAddForm(state);
  wireOrderControls();
}

function wireOrderControls(){
  const tbody=$('#cfg-steps');
  if(!tbody)return;

  tbody.querySelectorAll('[data-cfg-drag]').forEach(handle=>{
    handle.onpointerdown=e=>{
      if(e.button!==0)return;
      const row=handle.closest('tr[data-step]');
      const id=Number(handle.dataset.cfgDrag);
      if(!row||!Number.isSafeInteger(id))return;
      e.preventDefault();
      e.stopPropagation();

      const startOrder=[...tbody.querySelectorAll('tr[data-step]')].map(r=>Number(r.dataset.step));
      const pointerId=e.pointerId;
      dragStepId=id;
      row.classList.add('is-dragging');
      try{handle.setPointerCapture(pointerId);}catch{}

      const placeBefore=ev=>{
        const under=document.elementFromPoint(ev.clientX,ev.clientY);
        const target=under?.closest?.('#cfg-steps tr[data-step]');
        if(!target||target===row)return;
        const rect=target.getBoundingClientRect();
        const before=ev.clientY<rect.top+rect.height/2;
        if(before)tbody.insertBefore(row,target);
        else tbody.insertBefore(row,target.nextSibling);
      };

      const onMove=ev=>{
        if(ev.pointerId!==pointerId)return;
        placeBefore(ev);
      };

      const finish=async ev=>{
        if(ev&&ev.pointerId!==pointerId)return;
        window.removeEventListener('pointermove',onMove,true);
        window.removeEventListener('pointerup',finish,true);
        window.removeEventListener('pointercancel',finish,true);
        try{handle.releasePointerCapture(pointerId);}catch{}
        dragStepId=null;
        row.classList.remove('is-dragging');
        tbody.querySelectorAll('.cfg-row.is-drag-over').forEach(el=>el.classList.remove('is-drag-over'));

        const nextOrder=[...tbody.querySelectorAll('tr[data-step]')].map(r=>Number(r.dataset.step));
        if(nextOrder.length===startOrder.length&&nextOrder.every((v,i)=>v===startOrder[i]))return;

        try{
          await applyStepOrder(nextOrder);
          api.toast('Ordinea a fost actualizată.');
        }catch(err){
          api.toast(err.message||'Mutarea a eșuat.');
          paint();
        }
      };

      window.addEventListener('pointermove',onMove,true);
      window.addEventListener('pointerup',finish,true);
      window.addEventListener('pointercancel',finish,true);
    };
  });
}

async function addStepFromForm(){
  const state=api.getState();
  const free=unusedSubs(state);
  if(!free.length){api.toast('Toate subcategoriile active sunt deja în pași.');return;}
  const nameEl=$('#cfg-add-name');
  const subEl=$('#cfg-add-sub');
  const reqEl=$('#cfg-add-req');
  const subId=Number(subEl?.value);
  const name=(nameEl?.value.trim()||free.find(s=>s.id===subId)?.name||'').trim();
  if(!name){api.toast('Completează numele pasului.');return;}
  if(!subId){api.toast('Alege o subcategorie.');return;}
  const next=structuredClone(state);
  next.configurator=cfgOf(next);
  if(next.configurator.steps.some(s=>s.subcategoryId===subId)){api.toast('Subcategoria este deja un pas.');return;}
  next.configurator.steps.push({
    id:nextId(next.configurator.steps),
    name,
    subcategoryId:subId,
    required:reqEl?.value!=='0',
    sort:next.configurator.steps.length+1
  });
  if(nameEl)nameEl.value='';
  await saveCfg(next,'Pas configurator adăugat',[name]);
}

function setMatchType(type){
  for(const input of document.querySelectorAll('input[name="cfg-match-type"]')){
    input.checked=input.value===type;
    input.closest('.cfg-type-card')?.classList.toggle('is-on',input.checked);
  }
}

function fillMatchDialog(state,preset={}){
  const {steps}=cfgOf(state);
  const a=$('#cfg-match-a'),b=$('#cfg-match-b');
  a.innerHTML=steps.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('');
  b.innerHTML=steps.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('');
  a.value=String(preset.leftStepId||steps[0]?.id||'');
  b.value=String(preset.rightStepId||steps[1]?.id||steps[0]?.id||'');
  setMatchType(preset.type||'same');
  refreshMatchSpecs(state,preset.specId);
}

function refreshMatchSpecs(state,keepSpec){
  const {steps}=cfgOf(state);
  const subById=new Map(state.subcategories.map(s=>[s.id,s]));
  const left=steps.find(s=>s.id===Number($('#cfg-match-a').value));
  const right=steps.find(s=>s.id===Number($('#cfg-match-b').value));
  const specs=left&&right?sharedSpecs(state,subById.get(left.subcategoryId),subById.get(right.subcategoryId)):[];
  const specSel=$('#cfg-match-spec');
  specSel.innerHTML=specs.length
    ?specs.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')
    :'<option value="">Nicio specificație comună</option>';
  if(keepSpec&&[...specSel.options].some(o=>o.value===String(keepSpec)))specSel.value=String(keepSpec);
  const type=matchType();
  const aLabel=$('#cfg-match-a-label');
  const bLabel=$('#cfg-match-b-label');
  if(aLabel)aLabel.firstChild.textContent='Stânga (A) ';
  if(bLabel)bLabel.firstChild.textContent='Dreapta (B) ';
  const arrow=$('.cfg-match-pair-arrow');
  if(arrow)arrow.textContent=type==='accepts'?'∈':'∩';
  const spec=state.specifications.find(s=>s.id===Number(specSel.value));
  const preview=$('#cfg-match-preview');
  if(!left||!right||left.id===right.id){
    if(preview)preview.innerHTML='Alege două pași diferiți.';
    return;
  }
  if(!spec){
    if(preview)preview.innerHTML='Atribuie aceeași specificație ambelor subcategorii în Setări → Specificații.';
    return;
  }
  if(preview){
    const formula=matchFormula(spec.name,left.name,right.name,type);
    preview.innerHTML=`<code class="cfg-formula-live">${esc(formula)}</code><span>${esc(matchExplain(spec.name,left.name,right.name,type))}</span>`;
  }
}

function openMatchDialog(preset){
  const state=api.getState();
  if(cfgOf(state).steps.length<2){api.toast('Ai nevoie de cel puțin două pași.');return;}
  const err=$('#cfg-match-error');
  if(err){err.hidden=true;err.textContent='';}
  fillMatchDialog(state,preset||{});
  $('#cfg-match-dialog')?.showModal();
}

async function addMatch(draft){
  const state=api.getState();
  const next=structuredClone(state);
  next.configurator=cfgOf(next);
  const match={
    id:nextId(next.configurator.matches),
    type:draft.type,
    specId:Number(draft.specId),
    leftStepId:Number(draft.leftStepId),
    rightStepId:Number(draft.rightStepId),
    sort:next.configurator.matches.length+1
  };
  if(match.leftStepId===match.rightStepId)throw Error('Alege două pași diferiți.');
  if(!match.specId)throw Error('Alege specificația comună.');
  if(existingKeys(next.configurator.matches).has(matchKey(match)))throw Error('Legătura există deja.');
  next.configurator.matches.push(match);
  const spec=next.specifications.find(s=>s.id===match.specId);
  await saveCfg(next,'Legătură configurator',[spec?.name||'']);
}

async function addAllSuggestions(){
  const state=api.getState();
  const tips=suggestions(state);
  if(!tips.length)return;
  const next=structuredClone(state);
  next.configurator=cfgOf(next);
  const have=existingKeys(next.configurator.matches);
  let added=0;
  for(const t of tips){
    const match={type:'same',specId:t.spec.id,leftStepId:t.left.id,rightStepId:t.right.id};
    if(have.has(matchKey(match)))continue;
    next.configurator.matches.push({
      id:nextId(next.configurator.matches),
      ...match,
      sort:next.configurator.matches.length+1
    });
    have.add(matchKey(match));
    added++;
  }
  if(!added){api.toast('Nu mai sunt legături de adăugat.');return;}
  await saveCfg(next,'Legături recomandate adăugate',[`${added} legături`]);
}

async function applyStepOrder(orderIds){
  const state=api.getState();
  const next=structuredClone(state);
  next.configurator=cfgOf(next);
  const byId=new Map(next.configurator.steps.map(s=>[s.id,s]));
  const steps=[];
  for(const id of orderIds){
    const step=byId.get(id);
    if(step)steps.push(step);
  }
  if(steps.length!==next.configurator.steps.length)throw Error('Ordinea pașilor este incompletă.');
  steps.forEach((s,idx)=>s.sort=idx+1);
  next.configurator.steps=steps;
  await saveCfg(next,'Ordine configurator',[steps.map(s=>s.name).join(' → ')]);
}

async function updateMatch(id,patch){
  const state=api.getState();
  const next=structuredClone(state);
  next.configurator=cfgOf(next);
  const match=next.configurator.matches.find(m=>m.id===id);
  if(!match)return;
  Object.assign(match,patch);
  if(match.leftStepId===match.rightStepId){api.toast('Alege două pași diferiți.');paint();return;}
  const left=next.configurator.steps.find(s=>s.id===match.leftStepId);
  const right=next.configurator.steps.find(s=>s.id===match.rightStepId);
  const subById=new Map(next.subcategories.map(s=>[s.id,s]));
  const shared=left&&right?sharedSpecs(next,subById.get(left.subcategoryId),subById.get(right.subcategoryId)):[];
  if(!shared.length){api.toast('Acești pași nu au o specificație comună.');paint();return;}
  if(!shared.some(s=>s.id===match.specId))match.specId=shared[0].id;
  const key=matchKey(match);
  if(next.configurator.matches.some(m=>m.id!==match.id&&matchKey(m)===key)){
    api.toast('Legătura există deja.');
    paint();
    return;
  }
  const spec=next.specifications.find(s=>s.id===match.specId);
  await saveCfg(next,'Legătură actualizată',[spec?.name||'']);
}

$('#cfg-add-step-btn')?.addEventListener('click',()=>addStepFromForm().catch(err=>api.toast(err.message)));
$('#cfg-add-name')?.addEventListener('keydown',e=>{
  if(e.key==='Enter'){e.preventDefault();addStepFromForm().catch(err=>api.toast(err.message));}
});
$('#cfg-add-sub')?.addEventListener('change',()=>{
  const state=api.getState();
  const sub=unusedSubs(state).find(s=>s.id===Number($('#cfg-add-sub').value));
  const name=$('#cfg-add-name');
  if(!sub||!name)return;
  if(!name.value.trim())name.value=sub.name;
  name.placeholder=sub.name;
});

$('#cfg-add-match')?.addEventListener('click',()=>openMatchDialog());
$('#cfg-match-cancel')?.addEventListener('click',()=>$('#cfg-match-dialog')?.close());
$('#cfg-match-dialog')?.addEventListener('cancel',e=>{e.preventDefault();$('#cfg-match-dialog')?.close();});
document.querySelectorAll('input[name="cfg-match-type"]').forEach(input=>{
  input.addEventListener('change',()=>{
    setMatchType(input.value);
    refreshMatchSpecs(api.getState(),Number($('#cfg-match-spec').value)||undefined);
  });
});
['cfg-match-a','cfg-match-b'].forEach(id=>{
  $('#'+id)?.addEventListener('change',()=>refreshMatchSpecs(api.getState(),Number($('#cfg-match-spec').value)||undefined));
});
$('#cfg-match-spec')?.addEventListener('change',()=>refreshMatchSpecs(api.getState(),Number($('#cfg-match-spec').value)||undefined));
$('#cfg-match-form')?.addEventListener('submit',async e=>{
  e.preventDefault();
  const err=$('#cfg-match-error');
  try{
    await addMatch({
      type:matchType(),
      specId:$('#cfg-match-spec').value,
      leftStepId:$('#cfg-match-a').value,
      rightStepId:$('#cfg-match-b').value
    });
    $('#cfg-match-dialog')?.close();
  }catch(error){
    if(err){err.hidden=false;err.textContent=error.message;}
    else api.toast(error.message);
  }
});

$('#cfg-add-all-suggestions')?.addEventListener('click',()=>addAllSuggestions().catch(err=>api.toast(err.message)));

$('#cfg-steps')?.addEventListener('click',async e=>{
  const del=e.target.closest('[data-cfg-del-step]');
  if(!del)return;
  const state=api.getState();
  const next=structuredClone(state);
  next.configurator=cfgOf(next);
  const step=next.configurator.steps.find(s=>s.id===Number(del.dataset.cfgDelStep));
  if(!step)return;
  if(!await Nom().askConfirm({
    kicker:'Configurator',
    title:`Ștergi pasul «${step.name}»?`,
    message:'Legăturile legate de acest pas dispar.',
    confirmLabel:'Șterge',
    tone:'danger'
  }))return;
  next.configurator.steps=next.configurator.steps.filter(s=>s.id!==step.id);
  next.configurator.matches=next.configurator.matches.filter(m=>m.leftStepId!==step.id&&m.rightStepId!==step.id);
  try{await saveCfg(next,'Pas configurator șters',[step.name]);}catch(err){api.toast(err.message);}
});

$('#cfg-steps')?.addEventListener('change',async e=>{
  const sub=e.target.closest('[data-cfg-sub]');
  const req=e.target.closest('[data-cfg-required]');
  if(!sub&&!req)return;
  const state=api.getState();
  const next=structuredClone(state);
  next.configurator=cfgOf(next);
  if(sub){
    const step=next.configurator.steps.find(s=>s.id===Number(sub.dataset.cfgSub));
    const subId=Number(sub.value);
    if(!step||!subId||step.subcategoryId===subId)return;
    if(next.configurator.steps.some(s=>s.id!==step.id&&s.subcategoryId===subId)){api.toast('Subcategoria este deja folosită.');paint();return;}
    step.subcategoryId=subId;
    try{await saveCfg(next,'Pas configurator actualizat',[step.name]);}catch(err){api.toast(err.message);}
  }
  if(req){
    const step=next.configurator.steps.find(s=>s.id===Number(req.dataset.cfgRequired));
    if(!step)return;
    const required=req.value==='1';
    if(step.required===required||(step.required!==false)===required)return;
    step.required=required;
    try{await saveCfg(next,required?'Pas obligatoriu':'Pas opțional',[step.name]);}catch(err){api.toast(err.message);}
  }
});

$('#cfg-steps')?.addEventListener('focusout',e=>{
  const input=e.target.closest('[data-cfg-name]');
  if(!input)return;
  const related=e.relatedTarget?.closest?.('[data-cfg-drag],[data-cfg-del-step]');
  if(related)return;
  const name=input.value.trim();
  const state=api.getState();
  const step=cfgOf(state).steps.find(s=>s.id===Number(input.dataset.cfgName));
  if(!step||name===step.name)return;
  if(!name||name.length>80){input.value=step.name;return;}
  const next=structuredClone(state);
  next.configurator=cfgOf(next);
  next.configurator.steps.find(s=>s.id===step.id).name=name;
  // defer so a click on row actions can run first
  setTimeout(()=>{
    saveCfg(next,'Pas configurator redenumit',[name]).catch(err=>api.toast(err.message));
  },0);
});

$('#cfg-matches')?.addEventListener('click',async e=>{
  const del=e.target.closest('[data-cfg-del-match]');
  if(!del)return;
  const state=api.getState();
  const next=structuredClone(state);
  next.configurator=cfgOf(next);
  const match=next.configurator.matches.find(m=>m.id===Number(del.dataset.cfgDelMatch));
  if(!match)return;
  const spec=state.specifications.find(s=>s.id===match.specId);
  if(!await Nom().askConfirm({
    kicker:'Configurator',
    title:`Ștergi legătura «${spec?.name||'specificație'}»?`,
    confirmLabel:'Șterge',
    tone:'danger'
  }))return;
  next.configurator.matches=next.configurator.matches.filter(m=>m.id!==match.id);
  try{await saveCfg(next,'Legătură ștearsă',[spec?.name||'']);}catch(err){api.toast(err.message);}
});

$('#cfg-matches')?.addEventListener('change',async e=>{
  const spec=e.target.closest('[data-cfg-match-spec]');
  const left=e.target.closest('[data-cfg-match-left]');
  const right=e.target.closest('[data-cfg-match-right]');
  const type=e.target.closest('[data-cfg-match-type]');
  try{
    if(spec)await updateMatch(Number(spec.dataset.cfgMatchSpec),{specId:Number(spec.value)});
    if(left)await updateMatch(Number(left.dataset.cfgMatchLeft),{leftStepId:Number(left.value)});
    if(right)await updateMatch(Number(right.dataset.cfgMatchRight),{rightStepId:Number(right.value)});
    if(type)await updateMatch(Number(type.dataset.cfgMatchType),{type:type.value});
  }catch(err){api.toast(err.message);}
});

$('#cfg-suggestions')?.addEventListener('click',async e=>{
  const btn=e.target.closest('[data-cfg-suggest]');
  if(!btn)return;
  try{
    await addMatch({type:'same',specId:btn.dataset.cfgSuggest,leftStepId:btn.dataset.left,rightStepId:btn.dataset.right});
  }catch(err){api.toast(err.message);}
});

$('#cfg-matrix-wrap')?.addEventListener('click',async e=>{
  const add=e.target.closest('[data-cfg-matrix-add]');
  const edit=e.target.closest('[data-cfg-matrix-edit]');
  if(add){
    openMatchDialog({leftStepId:Number(add.dataset.cfgMatrixAdd),rightStepId:Number(add.dataset.right)});
    return;
  }
  if(edit){
    const state=api.getState();
    const {matches}=cfgOf(state);
    const linked=pairMatches(matches,Number(edit.dataset.cfgMatrixEdit),Number(edit.dataset.right));
    if(!linked.length)return;
    const row=document.querySelector(`[data-match="${linked[0].id}"]`);
    row?.scrollIntoView({behavior:'smooth',block:'nearest'});
    row?.classList.add('is-flash');
    setTimeout(()=>row?.classList.remove('is-flash'),1200);
  }
});

document.querySelector('.settings-nav')?.addEventListener('click',e=>{
  if(e.target.closest('[data-settings="configurator"]'))paint();
});

window.AdminConfigurator={paint,bind(handlers){api={...api,...handlers};}};
})();
