'use strict';
const nom=require('./nomenclator.cjs');
const key=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const valueKey=s=>String(s).trim().toLocaleLowerCase('ro').replace(/\s+/g,'');
const aliases=new Map(Object.entries({
 'Producator':'Producător','Part Number':'Cod producător','Model':'Model',
 'Dimensiunile ventilatorului':'Dimensiuni ventilator','Viteza ventilatorului':'Viteză ventilator',
 'Nivelul zgomotului':'Nivel zgomot','Fluxul maxim de aer':'Flux de aer','Tip rulment':'Tip rulment',
 'Tipul conectorului ventilatorului':'Conector ventilator','Caracteristicile ventilatorului':'Caracteristici ventilator',
 'Caracteristici':'Caracteristici','Tip soket':'Socket','Tip socket':'Socket','Chipset':'Chipset',
 'Volumul maxim al memoriei operative':'Capacitate maximă RAM','Suportul procesoarelor':'Procesoare suportate',
 'Audio integrat':'Audio integrat','Video integrat':'Video integrat','Cantitatea conectorilor SATA III':'Conectori SATA III',
 'Cantitatea conectorilor SATA II':'Conectori SATA II','Suport RAID':'Suport RAID','Cantitatea conectorilor M.2':'Conectori M.2',
 'Sloturi PCI-E x16':'Sloturi PCIe x16','Sloturi PCI-E x1':'Sloturi PCIe x1','Sloturi PCI':'Sloturi PCI',
 'Ethernet (RJ-45)':'Rețea','COM port':'Porturi COM','Conectori externi audio':'Conectori audio externi',
 'Conectori externi - Video':'Conectori video externi','Conectori externi USB':'Conectori USB externi',
 'Conectori interni - USB':'Conectori USB interni','Alti conectori externi':'Alți conectori externi',
 'Dimensiuni fizice':'Dimensiuni','Tip carcasa':'Tip carcasă','Form-Factorul placii de baza':'Format placă',
 'Culoarea carcasei':'Culoare','Culoare':'Culoare','Culoarea':'Culoare',
 'Prezenta sursei de alimentare':'Sursă inclusă','Puterea sursei de alimentare':'Putere sursă inclusă',
 'Sistemul de racire pentru procesor':'Tip răcire CPU suportat','Grosimea peretilor':'Grosime pereți',
 'Plasarea sursei de alimentare':'Poziție sursă','Porturi USB2.0':'Porturi USB 2.0','Porturi USB3.0':'Porturi USB 3.0',
 'Porturi audio':'Porturi audio','Compartimente 3.5”':'Locașuri 3.5 inch','Compartimente 2.5”':'Locașuri 2.5 inch',
 'Compartimente 5.25”':'Locașuri 5.25 inch','Ventilatoare':'Ventilatoare incluse',
 'Inaltimea maxima a ventilatorului procesorului':'Înălțime maximă cooler CPU','Lungimea maxima a placii grafice':'Lungime maximă placă video',
 'Dimensiuni fizice, greutate':'Dimensiuni și greutate','Dimensiuni, Greutate':'Dimensiuni și greutate',
 'Tip racire':'Tip răcire','Compatibilitate':'Platforme suportate','Socket INTEL':'Socket','Socket AMD':'Socket',
 'Cantitatea ventilatorului':'Număr ventilatoare','Conducte de caldura':'Conducte termice',
 'Generatia procesorului':'Generație procesor','Numarul de nuclee':'Număr nuclee','Fire de executie':'Fire de execuție',
 'Frecventa de baza':'Frecvență de bază','Frecventa maxima':'Frecvență maximă','Memorie cache':'Memorie cache',
 'Cipul grafic integrat':'Grafică integrată','Tehnologia proceselor':'Proces de fabricație','Tip ambalaj':'Ambalare',
 'Procesor grafic':'Procesor grafic','Procesoare universale':'Procesoare de calcul','Capacitatea memoriei video':'Capacitate memorie video',
 'Categoria de banda a memoriei video':'Magistrală memorie video','Frecventa procesorului grafic (Base/Boost)':'Frecvență GPU (Base/Boost)',
 'Frecventa memoriei':'Frecvență memorie video','Iesiri DisplayPort':'Ieșiri DisplayPort','Iesiri HDMI':'Ieșiri HDMI','Iesiri DVI':'Ieșiri DVI',
 'Puterea consumata':'Consum','Conector de alimentare adaugator':'Conector alimentare','Sistem de racire':'Sistem de răcire',
 'Lungimea placii':'Lungime placă video','Domeniul de aplicare':'Utilizare','Tip conectare':'Tip conectare',
 'Sensor':'Tip senzor','Butoane aditionale':'Butoane suplimentare','Baterii':'Baterii',
 'Volumul unitatii de stocare':'Capacitate','Viteza de citire':'Viteză citire','Viteza de inscriere':'Viteză scriere',
 'Viteza de citire aleatorie':'Citire aleatorie','Viteza de inscriere aleatorie':'Scriere aleatorie',
 'Tipul celulelor de memorie':'Tip memorie NAND','Controler':'Controler','Frecventa cadrelor':'Frecvență cadre',
 'Focalizare automata':'Autofocus','Microfon integrat':'Microfon integrat','Lungimea cablului':'Lungime cablu'
}).map(([a,b])=>[key(a),b]));
function fields(product,rows){
 const out=[];
 const add=(name,value,multi=false)=>{if(value && value!=='-')out.push({name,value:String(value).trim().replace(/\s+/g,' '),multi});};
 for(const row of rows||[]){
  const k=key(row.label),v=String(row.value||'').trim();
  if(!v||v==='-'||k==='tipuldispozitivului')continue; // Our placement is authoritative, supplier classification is inconsistent.
  if(k==='suportulmemoriei'){
   const match=v.match(/DDR\d/i);if(match)add('Tip memorie',match[0].toUpperCase());
   add('Sloturi memorie',v);continue;
  }
  if(k==='interfete'){
   if(product.type==='ssd'){
    const canonical=/nvme/i.test(v)?'NVMe':/sata/i.test(v)?'SATA':null;
    if(canonical){add('Interfață',canonical);add('Interfață stocare',canonical);}
    add('Protocol stocare',v);
   }else add(product.type==='gpu'?'Interfață placă video':'Interfață conectare',v);
   continue;
  }
  if(k==='formfactor'){add(product.type==='ssd'?'Format stocare':'Format placă',/^(m|micro)[ -]?atx$/i.test(v)?'Micro-ATX':v);continue;}
  if(k==='rezolutie'){add(/dpi/i.test(v)?'Rezoluție senzor':'Rezoluție video',v);continue;}
  if(k==='tdp'){add(product.type==='cooler'?'Putere disipată (TDP)':'TDP procesor',v);continue;}
  const name=aliases.get(k)||row.label;
  if(name==='Socket'){
   for(let socket of v.split('/')){socket=socket.replace(/\s+/g,'');if(/^\d+(x)?$/i.test(socket))socket='LGA'+socket;add(name,socket,product.type==='cooler');}
  }else if(name==='Format placă')for(const format of v.split('/'))add(name,/^(m|micro)[ -]?atx$/i.test(format.trim())?'Micro-ATX':format.trim(),product.type==='case');
  else if(name==='Chipset')add(name,v.replace(/^Intel\s+/i,''));
  else if(name==='Capacitate')add(name,v.replace(/\s+(GB|TB)$/i,'$1'));
  else if(name==='Sursă inclusă'&&/fara/i.test(v))add(name,'Nu');
  else if(name==='Culoare')add(name,v.replace(/Rosu/gi,'Roșu'));
  else if(name==='Tip conectare')add(name,v.replace(/Fara/gi,'Fără'));
  else if(name==='Frecvență cadre')add(name,v.replace(/^up to /i,'Până la '));
  else add(name,v);
 }
 return out;
}
function adapt(state,items){
 const result={products:0,assignedValues:0,newSpecifications:0,newValues:0,subcategories:[],unmapped:[]};
 const touched=new Set();
 for(const item of items){
  const p=state.products.find(p=>p.id===item.id&&p.accentId===item.accentId&&!p.assembly);
  const sub=p&&state.subcategories.find(s=>s.id===p.subcategoryId);if(!sub)continue;
  const mapped=new Map();
  for(const field of fields(p,item.specs)){
   // Never truncate a supplier value. Long connector lists become multiple editable values.
   const labels=field.value.length>120?field.value.split(/,\s*/):[field.value];
   if(labels.some(v=>!v||v.length>120)){result.unmapped.push({id:p.id,label:field.name,reason:'Valoare mai lungă de 120 caractere'});continue;}
   const slug=nom.slugify(field.name);
   let spec=state.specifications.find(s=>s.slug===slug||key(s.name)===key(field.name));
   if(!spec){spec={id:Math.max(0,...state.specifications.map(s=>s.id))+1,name:field.name,slug,sort:state.specifications.length+1,active:true};state.specifications.push(spec);result.newSpecifications++;}
   if(spec.active===false)continue;
   sub.specificationIds ||= [];sub.optionalSpecificationIds ||= [];sub.multiSpecificationIds ||= [];
   if(!sub.specificationIds.includes(spec.id)){sub.specificationIds.push(spec.id);sub.optionalSpecificationIds.push(spec.id);}
   if((field.multi||labels.length>1)&&!sub.multiSpecificationIds.includes(spec.id))sub.multiSpecificationIds.push(spec.id);
   if(!mapped.has(spec.id))mapped.set(spec.id,[]);
   for(const label of labels){
    let value=state.specificationValues.find(v=>v.specificationId===spec.id&&valueKey(v.label)===valueKey(label)&&v.active!==false);
    if(!value){value={id:Math.max(0,...state.specificationValues.map(v=>v.id))+1,specificationId:spec.id,label,sort:state.specificationValues.filter(v=>v.specificationId===spec.id).length+1,active:true};state.specificationValues.push(value);result.newValues++;}
    if(!mapped.get(spec.id).includes(value.id))mapped.get(spec.id).push(value.id);
   }
  }
  const valueSpecs=new Map(state.specificationValues.map(v=>[v.id,v.specificationId]));
  p.specValueIds=[...(p.specValueIds||[]).filter(id=>!mapped.has(valueSpecs.get(id))),...Array.from(mapped.values()).flat()];
  result.products++;result.assignedValues+=Array.from(mapped.values()).flat().length;touched.add(sub.id);
 }
 result.subcategories=[...touched];return result;
}
module.exports={fields,adapt};
