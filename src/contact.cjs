const crypto=require('node:crypto');

module.exports=(db,json,catalog=()=>[],bundleQuote=null,configurationQuote=null,businessSettings=()=>({}))=>{
  db.exec(`
    CREATE TABLE IF NOT EXISTS contact_settings (
      id INTEGER PRIMARY KEY CHECK(id=1),
      phone TEXT NOT NULL DEFAULT '',
      telegram INTEGER NOT NULL DEFAULT 1,
      whatsapp INTEGER NOT NULL DEFAULT 1,
      viber INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS contact_calls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'nou',
      created TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS contact_threads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      updated TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      thread_id INTEGER NOT NULL,
      sender TEXT NOT NULL,
      body TEXT NOT NULL,
      created TEXT NOT NULL
    );
  `);
  db.prepare('INSERT OR IGNORE INTO contact_settings (id,phone,telegram,whatsapp,viber) VALUES (1,\'\',1,1,1)').run();
  const threadCols=db.prepare('PRAGMA table_info(contact_threads)').all().map(col=>col.name);
  if(!threadCols.includes('status'))db.exec("ALTER TABLE contact_threads ADD COLUMN status TEXT NOT NULL DEFAULT 'deschis'");
  const callCols=db.prepare('PRAGMA table_info(contact_calls)').all().map(col=>col.name);
  if(!callCols.includes('close_note'))db.exec("ALTER TABLE contact_calls ADD COLUMN close_note TEXT NOT NULL DEFAULT ''");
  if(!callCols.includes('close_by'))db.exec("ALTER TABLE contact_calls ADD COLUMN close_by TEXT NOT NULL DEFAULT ''");
  const messageCols=db.prepare('PRAGMA table_info(contact_messages)').all().map(col=>col.name);
  if(!messageCols.includes('actor'))db.exec("ALTER TABLE contact_messages ADD COLUMN actor TEXT NOT NULL DEFAULT ''");
  if(!threadCols.includes('order_id'))db.exec("ALTER TABLE contact_threads ADD COLUMN order_id TEXT NOT NULL DEFAULT ''");
  if(!callCols.includes('order_id'))db.exec("ALTER TABLE contact_calls ADD COLUMN order_id TEXT NOT NULL DEFAULT ''");
  function logHistory(operator,title,changes=[]){
    const row=db.prepare('SELECT document FROM catalog WHERE id=1').get();
    if(!row)return;
    const current=JSON.parse(row.document);
    current.history=Array.isArray(current.history)?current.history:[];
    current.history.unshift({
      time:new Date().toISOString(),
      operator:String(operator||'client').slice(0,100),
      title:String(title||'Contact').slice(0,180),
      changes:changes.map(item=>String(item).slice(0,240)).filter(Boolean).slice(0,12)
    });
    current.history=current.history.slice(0,500);
    db.prepare('UPDATE catalog SET revision=?,document=? WHERE id=1').run(current.revision,JSON.stringify(current));
  }

  const settingsRow=()=>{const row=db.prepare('SELECT phone,telegram,whatsapp,viber FROM contact_settings WHERE id=1').get();const content=db.prepare('SELECT document FROM site_content WHERE id=1').get();const phone=JSON.parse(content?.document||'{}').store?.phone;return{...row,...(phone?{phone,companyPhone:true}:{})};};
  function digits(phone){
    let d=String(phone||'').replace(/\D/g,'');
    if(d.startsWith('00'))d=d.slice(2);
    if(d.length===9&&d.startsWith('0'))d='373'+d.slice(1);
    if(d.length===8)d='373'+d;
    return d;
  }
  function publicSettings(){
    const row=settingsRow();
    const phone=String(row.phone||'').trim();
    const d=digits(phone);
    const ready=d.length>=8;
    const links=ready?{
      telegram:row.telegram?`https://t.me/+${d}`:'',
      whatsapp:row.whatsapp?`https://wa.me/${d}`:'',
      viber:row.viber?`viber://chat?number=%2B${d}`:''
    }:{telegram:'',whatsapp:'',viber:''};
    return {phone,telegram:!!row.telegram&&ready,whatsapp:!!row.whatsapp&&ready,viber:!!row.viber&&ready,links};
  }
  function clip(value,max){
    const raw=String(value||'');
    if(raw.startsWith('[[order]]')||raw.startsWith('[[form:')||raw.startsWith('[[pay]]')){
      const text=raw.trim();
      return text.length>max?text.slice(0,max):text;
    }
    const text=raw.replace(/\s+/g,' ').trim();
    return text.length>max?text.slice(0,max):text;
  }
  function clipMessage(value){
    const raw=String(value||'');
    return clip(raw,raw.startsWith('[[order]]')||raw.startsWith('[[form:')||raw.startsWith('[[pay]]')?4000:1000);
  }
  async function readJson(req,limit=12000){
    if(!String(req.headers['content-type']||'').startsWith('application/json'))throw Error('Se acceptă JSON.');
    let size=0,chunks=[];
    for await(const chunk of req){
      size+=chunk.length;
      if(size>limit)throw Error('Cerere prea mare.');
      chunks.push(chunk);
    }
    let data;
    try{data=JSON.parse(Buffer.concat(chunks).toString()||'{}');}
    catch{throw Error('JSON invalid.');}
    if(!data||typeof data!=='object'||Array.isArray(data))throw Error('JSON invalid.');
    return data;
  }
  const limited=require('./rate-limit.cjs').createLimiter(json);
  // Cardurile de plată și formularele sunt trimise doar de magazin; clientul poate trimite numai date de comandă.
  const forgedCard=body=>body.startsWith('[[pay]]')||body.startsWith('[[form:');
  function messagesOf(threadId){
    return db.prepare(`SELECT id,sender,body,created,COALESCE(actor,'') AS actor FROM contact_messages WHERE thread_id=? ORDER BY id ASC`).all(threadId);
  }
  function cancelAwaitingOrder(orderId,reason,operator){
    if(!orderId)return null;
    const row=db.prepare('SELECT document FROM orders WHERE id=?').get(orderId);
    if(!row)return null;
    const order=JSON.parse(row.document);
    const status=order.status==='asteapta_plata'||order.status==='pending_payment'||order.status==='await_payment'?'asteapta_plata':order.status;
    if(status!=='asteapta_plata')return null;
    const now=new Date().toISOString();
    order.status='anulat';
    if(order.payToken&&!order.payUsedAt)order.payUsedAt=now;
    order.events=Array.isArray(order.events)?order.events:[];
    order.events.push({time:now,text:reason});
    db.prepare('UPDATE orders SET status=?,document=? WHERE id=?').run(order.status,JSON.stringify(order),order.id);
    logHistory(operator||'sistem',`Comandă ${order.id} anulată`,[`Client: ${order.customer?.name||'—'}`,reason]);
    return order.id;
  }
  function cancelAwaitingFromContact(kind,sourceId,orderId,operator){
    const cancelled=new Set();
    const primary=cancelAwaitingOrder(orderId,`Anulată automat: ${kind==='call'?'solicitarea de apel':'chatul'} a fost șters(ă).`,operator);
    if(primary)cancelled.add(primary);
    for(const row of db.prepare('SELECT id,document FROM orders').all()){
      let order;try{order=JSON.parse(row.document);}catch{continue;}
      if(order.origin?.kind!==kind||Number(order.origin?.id)!==Number(sourceId))continue;
      const id=cancelAwaitingOrder(order.id,`Anulată automat: ${kind==='call'?'solicitarea de apel':'chatul'} a fost șters(ă).`,operator);
      if(id)cancelled.add(id);
    }
    return [...cancelled];
  }

  return async function handle(req,res,route,authority,user){
    const originOk=req.headers.origin===require('./request-origin.cjs')(req,authority);
    if(req.method==='GET'&&route==='/api/contact')return json(res,200,publicSettings()),true;

    if(req.method==='POST'&&route==='/api/contact/call'){
      if(!originOk)return json(res,403,{error:'Origine nepermisă.'}),true;
      if(limited(req,res,'call',10))return true;
      let data;try{data=await readJson(req);}catch(e){return json(res,400,{error:e.message}),true;}
      const name=clip(data.name,80),phone=clip(data.phone,30);let note=clip(data.note,200);
      if(name.length<2)return json(res,400,{error:'Scrie numele.'}),true;
      if(digits(phone).length<8)return json(res,400,{error:'Scrie un număr de telefon valid.'}),true;
      // „Cumpără într-un clic”: produsul, prețul și stocul vin din catalogul serverului, nu din browser.
      if(data.productId!==undefined){
        const product=Number.isSafeInteger(data.productId)?catalog().find(p=>p.id===data.productId):null;
        if(!product)return json(res,400,{error:'Produsul nu mai este disponibil.'}),true;
        if(!(product.stock>0))return json(res,409,{error:'Produsul nu mai este în stoc.'}),true;
        const price=product.sale!=null&&product.sale<product.price?product.sale:product.price;
        note=clip(`[1 clic] ${product.name}${product.code?` (cod ${product.code})`:''} · 1 buc. · ${price} MDL`,200);
      }else if(data.bundleId!==undefined){
        // Pachet: prețul și disponibilitatea (inclusiv cadourile) vin din calculul strict al pachetelor.
        let offer;
        try{if(typeof data.bundleId!=='string'||!/^[\w-]{1,80}$/.test(data.bundleId)||!bundleQuote)throw Error();offer=bundleQuote(data.bundleId);}
        catch{return json(res,409,{error:'Pachetul nu mai este disponibil.'}),true;}
        note=clip(`[1 clic] Pachet: ${offer.name} · ${(offer.totalBani/100).toFixed(2).replace(/\.00$/,'')} MDL`,200);
      }
      let details=[];
      if(data.configuration!==undefined){
        // Configurație PC: aceeași validare ca la adăugarea în coș; asamblarea folosește taxa din setările firmei.
        let q;try{if(!configurationQuote)throw Error('Configuratorul nu este disponibil.');q=configurationQuote({...data.configuration,cart:{}},req);}catch(e){return json(res,400,{error:e.message||'Configurație invalidă.'}),true;}
        if(!q.canAdd)return json(res,409,{error:q.errors[0]||(!q.items.length?'Alege cel puțin o componentă.':q.missing.length?'Mai ai de ales: '+q.missing.join(', ')+'.':'Configurația nu poate fi comandată.')}),true;
        const assembly=data.configuration.service==='assembly'?(Number(businessSettings().assemblyFeeBani)||0):0,pieces=q.items.reduce((n,i)=>n+i.quantity,0),totalBani=Math.round(q.total*100)+assembly;
        const lei=bani=>(bani/100).toFixed(2).replace(/\.00$/,'');
        note=clip(`[1 clic] Configurație PC · ${pieces} piese${assembly?' · asamblare și testare':''} · ${lei(totalBani)} MDL`,200);
        details=q.items.map(i=>`${i.quantity} × ${i.name} · ${lei(i.unitBani)} MDL`).concat(assembly?[`Asamblare și testare PC · ${lei(assembly)} MDL`]:[]);
      }
      db.prepare('INSERT INTO contact_calls (name,phone,note,status,created) VALUES (?,?,?,?,?)').run(name,phone,note,'nou',new Date().toISOString());
      logHistory(name,'Solicitare apel',[`Client: ${name}`,`Telefon: ${phone}`,note?`Mesaj: ${note}`:'Fără mesaj',...details]);
      return json(res,200,{ok:true}),true;
    }

    if(req.method==='POST'&&route==='/api/contact/chat'){
      if(!originOk)return json(res,403,{error:'Origine nepermisă.'}),true;
      if(limited(req,res,'chat',10))return true;
      let data;try{data=await readJson(req);}catch(e){return json(res,400,{error:e.message}),true;}
      const name=clip(data.name,80),body=clipMessage(data.body);
      if(name.length<2)return json(res,400,{error:'Scrie numele.'}),true;
      if(body.length<1||forgedCard(body))return json(res,400,{error:'Scrie un mesaj.'}),true;
      const token=crypto.randomBytes(18).toString('hex');
      const now=new Date().toISOString();
      const info=db.prepare('INSERT INTO contact_threads (token,name,updated) VALUES (?,?,?)').run(token,name,now);
      db.prepare('INSERT INTO contact_messages (thread_id,sender,body,created,actor) VALUES (?,?,?,?,?)').run(info.lastInsertRowid,'visitor',body,now,name);
      logHistory(name,'Chat nou',[`Client: ${name}`,`Mesaj: ${body.startsWith('[[')?'Date formular':body}`]);
      return json(res,200,{id:Number(info.lastInsertRowid),token,name,messages:messagesOf(info.lastInsertRowid)}),true;
    }

    const threadPost=route.match(/^\/api\/contact\/chat\/(\d+)\/messages$/);
    if(req.method==='POST'&&threadPost){
      if(!originOk)return json(res,403,{error:'Origine nepermisă.'}),true;
      if(limited(req,res,'message',60))return true;
      let data;try{data=await readJson(req);}catch(e){return json(res,400,{error:e.message}),true;}
      const thread=db.prepare('SELECT id,token,name,status FROM contact_threads WHERE id=?').get(Number(threadPost[1]));
      if(!thread||thread.token!==String(data.token||''))return json(res,404,{error:'Conversația nu există.'}),true;
      if(thread.status==='inchis')return json(res,409,{closed:true,error:'Conversația este încheiată.'}),true;
      const body=clipMessage(data.body);
      if(!body||forgedCard(body))return json(res,400,{error:'Scrie un mesaj.'}),true;
      const now=new Date().toISOString();
      db.prepare('INSERT INTO contact_messages (thread_id,sender,body,created,actor) VALUES (?,?,?,?,?)').run(thread.id,'visitor',body,now,thread.name);
      db.prepare('UPDATE contact_threads SET updated=? WHERE id=?').run(now,thread.id);
      logHistory(thread.name,'Mesaj în chat',[`Client: ${thread.name}`,`Mesaj: ${body.startsWith('[[order]]')?'Date comandă completate':body}`]);
      return json(res,200,{messages:messagesOf(thread.id)}),true;
    }

    const threadGet=route.match(/^\/api\/contact\/chat\/(\d+)$/);
    if(req.method==='GET'&&threadGet){
      const token=String(new URL(req.url,require('./request-origin.cjs')(req,authority)).searchParams.get('token')||'');
      const thread=db.prepare('SELECT id,token,name,status FROM contact_threads WHERE id=?').get(Number(threadGet[1]));
      if(!thread||thread.token!==token)return json(res,404,{error:'Conversația nu există.'}),true;
      return json(res,200,{id:thread.id,name:thread.name,status:thread.status||'deschis',messages:messagesOf(thread.id)}),true;
    }

    if(!route.startsWith('/api/admin/contact'))return false;
    if(!user)return json(res,401,{error:'Conectează-te pentru a continua.'}),true;

    if(req.method==='GET'&&route==='/api/admin/contact'){
      const calls=db.prepare(`SELECT id,name,phone,note,status,COALESCE(close_note,'') AS close_note,COALESCE(close_by,'') AS close_by,COALESCE(order_id,'') AS order_id,created FROM contact_calls ORDER BY id DESC LIMIT 100`).all();
      const threads=db.prepare(`SELECT id,name,updated,COALESCE(status,'deschis') AS status,COALESCE(order_id,'') AS order_id,
        (SELECT sender FROM contact_messages WHERE thread_id=contact_threads.id ORDER BY id DESC LIMIT 1) AS last_sender
        FROM contact_threads ORDER BY updated DESC LIMIT 100`).all();
      const linked=[...calls,...threads].map(row=>row.order_id).filter(Boolean);
      const alive=new Set(linked.length?db.prepare(`SELECT id FROM orders WHERE id IN (${linked.map(()=>'?').join(',')})`).all(...linked).map(row=>row.id):[]);
      for(const row of calls)if(row.order_id&&!alive.has(row.order_id)){db.prepare("UPDATE contact_calls SET order_id='' WHERE id=?").run(row.id);row.order_id='';}
      for(const row of threads)if(row.order_id&&!alive.has(row.order_id)){db.prepare("UPDATE contact_threads SET order_id='' WHERE id=?").run(row.id);row.order_id='';}
      return json(res,200,{settings:settingsRow(),calls,threads}),true;
    }
    if(req.method==='PUT'&&route==='/api/admin/contact/settings'){
      if(!originOk)return json(res,403,{error:'Origine nepermisă.'}),true;
      let data;try{data=await readJson(req);}catch(e){return json(res,400,{error:e.message}),true;}
      const phone=settingsRow().companyPhone?settingsRow().phone:clip(data.phone,40);
      db.prepare('UPDATE contact_settings SET phone=?,telegram=?,whatsapp=?,viber=? WHERE id=1').run(phone,data.telegram?1:0,data.whatsapp?1:0,data.viber?1:0);
      const saved=settingsRow();
      logHistory(user.username,'Setări număr contact',[`Telefon: ${saved.phone||'—'}`,`Telegram: ${saved.telegram?'pornit':'oprit'}`,`WhatsApp: ${saved.whatsapp?'pornit':'oprit'}`,`Viber: ${saved.viber?'pornit':'oprit'}`]);
      return json(res,200,{settings:saved}),true;
    }
    const callPatch=route.match(/^\/api\/admin\/contact\/calls\/(\d+)$/);
    if(req.method==='PATCH'&&callPatch){
      if(!originOk)return json(res,403,{error:'Origine nepermisă.'}),true;
      let data;try{data=await readJson(req);}catch(e){return json(res,400,{error:e.message}),true;}
      const status=['nou','procesare','sunat'].includes(data.status)?data.status:'nou';
      const id=Number(callPatch[1]);
      if(status==='sunat'||status==='procesare'){
        const note=clip(data.note,300);
        if(note.length<2)return json(res,400,{error:'Scrie un comentariu.'}),true;
        const row=db.prepare('SELECT name,phone FROM contact_calls WHERE id=?').get(id);
        const info=db.prepare('UPDATE contact_calls SET status=?,close_note=?,close_by=? WHERE id=?').run(status,note,user.username,id);
        if(!info.changes)return json(res,404,{error:'Cererea nu există.'}),true;
        logHistory(user.username,status==='sunat'?'Apel sunat':'Apel în procesare',[`Client: ${row?.name||''}`,`Telefon: ${row?.phone||''}`,`Comentariu: ${note}`]);
      }else{
        const row=db.prepare('SELECT name,phone FROM contact_calls WHERE id=?').get(id);
        const info=db.prepare('UPDATE contact_calls SET status=? WHERE id=?').run(status,id);
        if(!info.changes)return json(res,404,{error:'Cererea nu există.'}),true;
        logHistory(user.username,'Apel marcat nesunat',[`Client: ${row?.name||''}`,`Telefon: ${row?.phone||''}`]);
      }
      return json(res,200,{ok:true}),true;
    }
    const adminThread=route.match(/^\/api\/admin\/contact\/chat\/(\d+)$/);
    if(req.method==='GET'&&adminThread){
      const thread=db.prepare(`SELECT id,name,updated,COALESCE(status,'deschis') AS status,COALESCE(order_id,'') AS order_id FROM contact_threads WHERE id=?`).get(Number(adminThread[1]));
      if(!thread)return json(res,404,{error:'Conversația nu există.'}),true;
      return json(res,200,{thread,messages:messagesOf(thread.id)}),true;
    }
    const adminReply=route.match(/^\/api\/admin\/contact\/chat\/(\d+)\/reply$/);
    if(req.method==='POST'&&adminReply){
      if(!originOk)return json(res,403,{error:'Origine nepermisă.'}),true;
      let data;try{data=await readJson(req);}catch(e){return json(res,400,{error:e.message}),true;}
      const thread=db.prepare(`SELECT id,name,COALESCE(status,'deschis') AS status FROM contact_threads WHERE id=?`).get(Number(adminReply[1]));
      if(!thread)return json(res,404,{error:'Conversația nu există.'}),true;
      if(thread.status==='inchis')return json(res,409,{error:'Chatul este încheiat. Redeschide-l ca să răspunzi.'}),true;
      const body=clipMessage(data.body);
      if(!body)return json(res,400,{error:'Scrie un răspuns.'}),true;
      const now=new Date().toISOString();
      if(body.startsWith('[[pay]]')){
        db.prepare("DELETE FROM contact_messages WHERE thread_id=? AND body LIKE '[[pay]]%'").run(thread.id);
      }
      db.prepare('INSERT INTO contact_messages (thread_id,sender,body,created,actor) VALUES (?,?,?,?,?)').run(thread.id,'shop',body,now,user.username);
      db.prepare('UPDATE contact_threads SET updated=? WHERE id=?').run(now,thread.id);
      logHistory(user.username,'Răspuns chat',[`Client: ${thread.name}`,`Răspuns: ${body.startsWith('[[form:')?(body.includes('juridica')?'Formular persoană juridică':'Formular persoană fizică'):body.startsWith('[[pay]]')?'Card plată comandă':body}`]);
      return json(res,200,{messages:messagesOf(thread.id)}),true;
    }
    const threadStatus=route.match(/^\/api\/admin\/contact\/chat\/(\d+)\/status$/);
    if(req.method==='PATCH'&&threadStatus){
      if(!originOk)return json(res,403,{error:'Origine nepermisă.'}),true;
      let data;try{data=await readJson(req);}catch(e){return json(res,400,{error:e.message}),true;}
      const status=data.status==='inchis'?'inchis':'deschis';
      const id=Number(threadStatus[1]);
      const row=db.prepare('SELECT name FROM contact_threads WHERE id=?').get(id);
      const info=db.prepare('UPDATE contact_threads SET status=?,updated=? WHERE id=?').run(status,new Date().toISOString(),id);
      if(!info.changes)return json(res,404,{error:'Conversația nu există.'}),true;
      logHistory(user.username,status==='inchis'?'Chat încheiat':'Chat redeschis',[`Client: ${row?.name||''}`]);
      return json(res,200,{ok:true,status}),true;
    }
    if(req.method==='DELETE'&&adminThread){
      if(!originOk)return json(res,403,{error:'Origine nepermisă.'}),true;
      if(user.role!=='admin')return json(res,403,{error:'Doar administratorul poate șterge.'}),true;
      const id=Number(adminThread[1]);
      const row=db.prepare(`SELECT name,COALESCE(order_id,'') AS order_id FROM contact_threads WHERE id=?`).get(id);
      if(!row)return json(res,404,{error:'Conversația nu există.'}),true;
      db.exec('BEGIN IMMEDIATE');
      try{
        const cancelled=cancelAwaitingFromContact('chat',id,row.order_id,user.username);
        db.prepare('DELETE FROM contact_messages WHERE thread_id=?').run(id);
        db.prepare('DELETE FROM contact_threads WHERE id=?').run(id);
        db.exec('COMMIT');
        logHistory(user.username,'Chat șters',[`Client: ${row.name}`,...(cancelled.length?[`Comenzi anulate: ${cancelled.join(', ')}`]:['Fără comenzi în așteptare'])]);
      }catch(error){
        try{db.exec('ROLLBACK');}catch{}
        return json(res,400,{error:'Ștergerea a eșuat.'}),true;
      }
      return json(res,200,{ok:true}),true;
    }
    if(req.method==='DELETE'&&callPatch){
      if(!originOk)return json(res,403,{error:'Origine nepermisă.'}),true;
      if(user.role!=='admin')return json(res,403,{error:'Doar administratorul poate șterge.'}),true;
      const id=Number(callPatch[1]);
      const row=db.prepare(`SELECT name,phone,COALESCE(order_id,'') AS order_id FROM contact_calls WHERE id=?`).get(id);
      if(!row)return json(res,404,{error:'Cererea nu există.'}),true;
      db.exec('BEGIN IMMEDIATE');
      try{
        const cancelled=cancelAwaitingFromContact('call',id,row.order_id,user.username);
        db.prepare('DELETE FROM contact_calls WHERE id=?').run(id);
        db.exec('COMMIT');
        logHistory(user.username,'Solicitare apel ștearsă',[`Client: ${row.name}`,`Telefon: ${row.phone}`,...(cancelled.length?[`Comenzi anulate: ${cancelled.join(', ')}`]:[])]);
      }catch(error){
        try{db.exec('ROLLBACK');}catch{}
        return json(res,400,{error:'Ștergerea a eșuat.'}),true;
      }
      return json(res,200,{ok:true}),true;
    }
    return false;
  };
};
