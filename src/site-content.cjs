const fields={
 catalogBuildTitle:['Catalog · Configurator · titlu',':not(*)','PC-ul tău. Pe măsura ta.'],
 catalogBuildImage:['Catalog · Configurator · imagine (cale locală)',':not(*)','/assets/campaigns/small-build.webp'],
 catalogBuildHref:['Catalog · Configurator · destinație',':not(*)','configurator.html'],
 catalogBuildCta:['Catalog · Configurator · buton',':not(*)','Configurează PC-ul'],
 catalogBundleTitle:['Catalog · Pachete · titlu',':not(*)','Mai bine împreună.'],
 catalogBundleImage:['Catalog · Pachete · imagine (cale locală)',':not(*)','/assets/campaigns/category-components.webp'],
 catalogBundleHref:['Catalog · Pachete · destinație',':not(*)','bundles.html'],
 catalogBundleCta:['Catalog · Pachete · buton',':not(*)','Vezi pachetele'],
 introTitle:['Introducere · titlu','.mosaic-intro h2','Găsește ce ai nevoie.'],
 introText:['Introducere · descriere','.mosaic-intro p','Procesoare, plăci video, monitoare și periferice. Prețul și stocul se văd pe fiecare produs.'],
 categoriesTitle:['Categorii · titlu','#popular-cats-title','Categorii'],
 saleTitle:['Reduceri · titlu','#rail-sale-title','Reduceri'],newTitle:['Noutăți · titlu','#rail-new-title','Produse noi'],pickTitle:['PC-uri asamblate · titlu','#rail-pick-title','PC-uri asamblate'],
 bundleTitle:['Pachete · titlu','#home-bundles-title','Pachete DMS'],
 benefit1:['Beneficiu 1 · titlu','.benefits>div:nth-child(1) strong','Preț și stoc clare'],benefit1Text:['Beneficiu 1 · text','.benefits>div:nth-child(1) small','Vezi prețul și disponibilitatea înainte să alegi'],
 benefit2:['Beneficiu 2 · titlu','.benefits>div:nth-child(2) strong','Pentru tine sau pentru firmă'],benefit2Text:['Beneficiu 2 · text','.benefits>div:nth-child(2) small','Completezi datele potrivite pentru tine'],
 benefit3:['Beneficiu 3 · titlu','.benefits>div:nth-child(3) strong','Confirmare înainte de ridicare'],benefit3Text:['Beneficiu 3 · text','.benefits>div:nth-child(3) small','Te contactăm când comanda e gata'],
 orderTitle:['Cum comanzi · titlu','#order-guide-title','De la alegere la ridicare.'],
 step1:['Pas 1 · titlu','.order-guide li:nth-child(1) h3','Alegi produsele'],step1Text:['Pas 1 · text','.order-guide li:nth-child(1) p','Deschizi catalogul și compari piesele înainte să le pui în coș.'],
 step2:['Pas 2 · titlu','.order-guide li:nth-child(2) h3','Trimiți comanda'],step2Text:['Pas 2 · text','.order-guide li:nth-child(2) p','Completezi datele pentru tine sau pentru firmă. Verificăm stocul și pregătim comanda.'],
 step3:['Pas 3 · titlu','.order-guide li:nth-child(3) h3','Ridici din showroom'],step3Text:['Pas 3 · text','.order-guide li:nth-child(3) p','După confirmare, ridici comanda din showroom, în timpul programului.'],
 officeTitle:['Showroom · titlu','.office-copy h2','Ridicare din showroom'],
 footerDescription:['Footer · descriere','.site-footer-brand>p','Componente PC, monitoare și periferice. Prețuri clare, stoc real și garanție oficială.'],
 footerNote:['Footer · ridicare','.site-footer-note','Comenzile se ridică doar din showroom, fără taxă. Nu livrăm prin curier.']
};
const storeFields={company:'Denumirea firmei',idno:'IDNO',vat:'Cod TVA',legalAddress:'Adresa juridică',showroom:'Adresa showroom',hours:'Program de lucru',closed:'Zile închise',email:'Email',phone:'Telefon',mapUrl:'Link Google Maps',dataMode:'Starea datelor',vatStatus:'Regim TVA',paymentMethods:'Metode de plată (câte una pe rând)',returnsAddress:'Adresa pentru retur și service',complaintsEmail:'Email pentru reclamații'};
const storeDefaults={company:'DMS Exemplu SRL',idno:'0000000000000',vat:'',legalAddress:'Chișinău, str. Exemplu 1 — adresă demonstrativă',showroom:'Chișinău, str. Exemplu 1',hours:'Luni–vineri, 09:00–18:00',closed:'Sâmbătă–duminică: închis',email:'contact@example.com',phone:'+373 00 000 000',mapUrl:'https://www.google.com/maps/dir/?api=1&destination=str.%20Exemplu%201%2C%20Chi%C8%99in%C4%83u%2C%20Moldova',dataMode:'demo',vatStatus:'unconfirmed',paymentMethods:'Numerar la ridicare\nMIA — plăți instant\nTransfer bancar pentru firme',returnsAddress:'',complaintsEmail:''};
const sections={catalogBuild:'#catalog-build-banner',catalogBundle:'#catalog-bundle-banner',intro:'.mosaic-intro',categories:'#rail-cats',benefits:'.benefits',sale:'#rail-sale',new:'#rail-new',pick:'#rail-pick',bundles:'#home-bundle-section',ordering:'.order-guide',office:'#office'};
const defaults={texts:{},store:{},theme:{action:'#D60918',secondary:'#202024',surface:'#FAFAFA',motion:true},visible:Object.fromEntries(Object.keys(sections).map(k=>[k,true]))};
function validate(data){
 const out=structuredClone(defaults);
 for(const [group,allowed] of [['texts',fields],['store',storeFields]]){
  if(data[group]!=null&&(typeof data[group]!=='object'||Array.isArray(data[group])))throw Error('Câmpuri invalide.');
  for(const [key,value] of Object.entries(data[group]||{})){
   if(!Object.hasOwn(allowed,key)||typeof value!=='string'||value.length>500)throw Error('Text invalid: '+key);
   out[group][key]=value.trim();
  }
 }
 if(out.store.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.store.email))throw Error('Email invalid.');
 if(out.store.phone&&!/^\+?[\d ()-]{7,25}$/.test(out.store.phone))throw Error('Telefon invalid.');
 if(out.store.complaintsEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.store.complaintsEmail))throw Error('Email pentru reclamații invalid.');
 if(out.store.idno&&!/^\d{13}$/.test(out.store.idno))throw Error('IDNO trebuie să conțină 13 cifre.');
 if(out.store.dataMode&&!['demo','live'].includes(out.store.dataMode))throw Error('Starea datelor este invalidă.');
 if(out.store.vatStatus&&!['unconfirmed','registered','not-registered'].includes(out.store.vatStatus))throw Error('Regim TVA invalid.');
 if(out.store.dataMode==='live'){
  for(const key of ['company','idno','legalAddress','email','phone','vatStatus'])if(!out.store[key])throw Error('Completează câmpul: '+storeFields[key]);
  if(/^0+$/.test(out.store.idno)||out.store.email.endsWith('@example.com')||/^3730+$/.test(out.store.phone.replace(/\D/g,''))||out.store.vatStatus==='unconfirmed')throw Error('Înlocuiește datele demonstrative și confirmă regimul TVA.');
  if(out.store.vatStatus==='registered'&&!out.store.vat)throw Error('Completează codul TVA.');
 }
 if(out.store.mapUrl){const u=new URL(out.store.mapUrl);if(u.protocol!=='https:'||!['www.google.com','maps.google.com','maps.app.goo.gl'].includes(u.hostname))throw Error('Folosește un link Google Maps HTTPS.');}
 for(const key of ['action','secondary','surface']){const v=data.theme?.[key]??defaults.theme[key];if(!/^#[a-f0-9]{6}$/i.test(v))throw Error('Culoare invalidă.');out.theme[key]=v;}
 if(data.theme?.motion!=null&&typeof data.theme.motion!=='boolean')throw Error('Mișcare invalidă.');out.theme.motion=data.theme?.motion??true;
 for(const key of Object.keys(sections)){if(data.visible?.[key]!=null&&typeof data.visible[key]!=='boolean')throw Error('Vizibilitate invalidă.');out.visible[key]=data.visible?.[key]??true;}
 return out;
}
module.exports=function(db,json){
 db.exec(`CREATE TABLE IF NOT EXISTS site_content(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL,document TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS site_content_versions(id INTEGER PRIMARY KEY,created TEXT NOT NULL,actor TEXT NOT NULL,document TEXT NOT NULL);`);
 db.prepare('INSERT OR IGNORE INTO site_content VALUES(1,0,?)').run(JSON.stringify(defaults));
 const read=()=>{const r=db.prepare('SELECT * FROM site_content WHERE id=1').get();const document=JSON.parse(r.document);if(document.texts?.pickTitle==='Alegerea DMS')document.texts.pickTitle='PC-uri asamblate';return {revision:r.revision,...document};};
 return {presentation:()=>({...read(),sections}),async handle(req,res,route,authority,user,can){
  if(!['/api/site-content','/api/admin/site-content'].includes(route))return false;
  if(req.method==='GET'){
   json(res,200,{...read(),fields,storeFields,storeDefaults,sections,...(route.includes('/admin/')?{versions:db.prepare('SELECT id,created,actor FROM site_content_versions ORDER BY id DESC LIMIT 20').all()}: {})});return true;
  }
  if(route!=='/api/admin/site-content'||req.method!=='PUT'){json(res,405,{error:'Metodă nepermisă.'});return true;}
  if(!user||!can(user,'design')||req.headers.origin!==require('./request-origin.cjs')(req,authority)){json(res,403,{error:'Acces nepermis.'});return true;}
  try{
   if(!String(req.headers['content-type']).startsWith('application/json'))throw Error('Se acceptă JSON.');
   let n=0,chunks=[];for await(const c of req){n+=c.length;if(n>65536)throw Error('Date prea mari.');chunks.push(c);}
   const data=JSON.parse(Buffer.concat(chunks).toString()),current=read();
   if(data.revision!==current.revision){json(res,409,{error:'Conținut modificat în altă filă. Reîncarcă.'});return true;}
   const restore=data.restoreVersion?db.prepare('SELECT document FROM site_content_versions WHERE id=?').get(data.restoreVersion):null;
   if(data.restoreVersion&&!restore)throw Error('Versiunea nu există.');
   const next=validate(restore?JSON.parse(restore.document):data);
   db.exec('BEGIN IMMEDIATE');try{
    db.prepare('INSERT INTO site_content_versions(created,actor,document) VALUES(?,?,?)').run(new Date().toISOString(),user.username,JSON.stringify(current));
    db.prepare('UPDATE site_content SET revision=revision+1,document=? WHERE id=1').run(JSON.stringify(next));db.exec('COMMIT');
   }catch(e){db.exec('ROLLBACK');throw e;}
   json(res,200,read());return true;
  }catch(e){json(res,400,{error:e.message});return true;}
 }};
};
module.exports.validate=validate;
module.exports.storeDefaults=storeDefaults;
module.exports.fields=fields;
