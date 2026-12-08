const crypto=require('node:crypto');
const scrypt=require('node:util').promisify(crypto.scrypt);
const {clientKey}=require('./rate-limit.cjs');
module.exports=function createAuth(db,json){
  db.exec(`CREATE TABLE IF NOT EXISTS administrator (id INTEGER PRIMARY KEY CHECK(id=1), username TEXT NOT NULL, salt TEXT NOT NULL, password_hash TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS admin_sessions (token_hash TEXT PRIMARY KEY, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS login_attempts (key TEXT PRIMARY KEY, attempts INTEGER NOT NULL, until_time INTEGER NOT NULL);
    DROP TABLE IF EXISTS login_limit;`);

  const sessionCols=db.prepare('PRAGMA table_info(admin_sessions)').all();
  if(!sessionCols.some(c=>c.name==='user_id')){
    db.exec(`DROP TABLE IF EXISTS admin_sessions;
      CREATE TABLE admin_sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires INTEGER NOT NULL);`);
  }

  const userCols=db.prepare('PRAGMA table_info(admin_users)').all();
  if(!userCols.some(c=>c.name==='role')){
    db.exec(`ALTER TABLE admin_users ADD COLUMN role TEXT NOT NULL DEFAULT 'admin'`);
  }

  const legacy=db.prepare('SELECT * FROM administrator WHERE id=1').get();
  if(legacy&&!db.prepare('SELECT id FROM admin_users LIMIT 1').get()){
    db.prepare('INSERT INTO admin_users (username,salt,password_hash,created,active,role) VALUES(?,?,?,?,1,?)')
      .run(legacy.username,legacy.salt,legacy.password_hash,new Date().toISOString(),'admin');
  }

  const hash=token=>crypto.createHash('sha256').update(token).digest('hex');
  const usersExist=()=>!!db.prepare('SELECT id FROM admin_users LIMIT 1').get();
  const userByName=name=>db.prepare('SELECT * FROM admin_users WHERE lower(username)=lower(?)').get(name);
  const userById=id=>db.prepare('SELECT * FROM admin_users WHERE id=?').get(id);
  const roleOf=u=>(u&&u.role==='user')?'user':'admin';
  const isAdmin=u=>roleOf(u)==='admin';
  const publicUser=u=>({id:u.id,username:u.username,created:u.created,active:!!u.active,role:roleOf(u)});
  const listUsers=()=>db.prepare('SELECT id,username,created,active,role FROM admin_users ORDER BY id ASC').all().map(publicUser);
  const adminCount=()=>db.prepare(`SELECT COUNT(*) AS n FROM admin_users WHERE active=1 AND role='admin'`).get().n;
  const token=req=>(String(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('demotrade_session='))||'').slice('demotrade_session='.length);

  function user(req){
    const t=token(req);
    if(!/^[a-f0-9]{64}$/.test(t))return null;
    const session=db.prepare('SELECT user_id,expires FROM admin_sessions WHERE token_hash=?').get(hash(t));
    if(!session||session.expires<=Date.now())return null;
    const account=userById(session.user_id);
    if(!account||!account.active)return null;
    return{id:account.id,username:account.username,role:roleOf(account)};
  }

  function issue(req,res,account){
    db.prepare('DELETE FROM admin_sessions WHERE expires <= ?').run(Date.now());
    const old=token(req);
    if(old)db.prepare('DELETE FROM admin_sessions WHERE token_hash=?').run(hash(old));
    const value=crypto.randomBytes(32).toString('hex');
    db.prepare('INSERT INTO admin_sessions VALUES(?,?,?)').run(hash(value),account.id,Date.now()+8*3600*1000);
    res.setHeader('Set-Cookie',`demotrade_session=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${res.secure?'; Secure':''}`);
  }

  // Greșelile de pe un calculator nu blochează contul de pe altul. Pragul mare pe cont oprește atacurile din multe IP-uri,
  // dar nu și calculatoarele de pe care contul s-a autentificat deja, ca atacatorul să nu poată bloca adminul.
  const attempts=key=>{const row=db.prepare('SELECT attempts,until_time FROM login_attempts WHERE key=?').get(key);return row&&row.until_time>Date.now()?row:null;};
  function recordAttempt(key){
    const now=Date.now(),row=attempts(key);
    db.prepare('DELETE FROM login_attempts WHERE until_time<=?').run(now);
    db.prepare('INSERT OR REPLACE INTO login_attempts VALUES(?,?,?)').run(key,(row?.attempts||0)+1,row?.until_time||now+15*60*1000);
  }
  function tooMany(res,key,max){
    const row=attempts(key);
    if(!row||row.attempts<max)return false;
    res.setHeader('Retry-After',String(Math.ceil((row.until_time-Date.now())/1000)));
    json(res,429,{error:'Prea multe încercări. Încearcă din nou după 15 minute.'});
    return true;
  }

  async function body(req){
    if(!String(req.headers['content-type']).startsWith('application/json'))throw Error('Se acceptă JSON.');
    let size=0,chunks=[];
    for await(const chunk of req){
      size+=chunk.length;
      if(size>4096)throw Error('Cerere prea mare.');
      chunks.push(chunk);
    }
    try{return JSON.parse(Buffer.concat(chunks).toString());}
    catch{throw Error('Date invalide.');}
  }

  function validUsername(username){
    return typeof username==='string'&&/^[a-z0-9._@-]{3,100}$/.test(username);
  }
  function validPassword(password){
    return typeof password==='string'&&password.length>=8&&password.length<=128;
  }
  function validRole(role){
    return role==='admin'||role==='user';
  }

  async function hashPassword(password){
    const salt=crypto.randomBytes(16).toString('hex');
    const derived=await scrypt(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024});
    return{salt,password_hash:derived.toString('hex')};
  }

  async function handle(req,res,route,authority){
    if(!route.startsWith('/api/auth/'))return false;
    if(req.method==='GET'&&route==='/api/auth/status'){
      json(res,200,{setupRequired:!usersExist(),user:user(req)});
      return true;
    }
    if(req.method!=='POST'){json(res,405,{error:'Metodă nepermisă.'});return true;}
    if(req.headers.origin!==require('./request-origin.cjs')(req,authority)){json(res,403,{error:'Origine nepermisă.'});return true;}
    if(route==='/api/auth/logout'){
      const t=token(req);
      if(t)db.prepare('DELETE FROM admin_sessions WHERE token_hash=?').run(hash(t));
      res.setHeader('Set-Cookie','demotrade_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'+(res.secure?'; Secure':''));
      json(res,200,{ok:true});
      return true;
    }
    if(!['/api/auth/setup','/api/auth/login'].includes(route)){json(res,404,{error:'Rută inexistentă.'});return true;}
    const ip=clientKey(req),ipKey='ip:'+ip;
    if(tooMany(res,ipKey,20))return true;
    let data;
    try{data=await body(req);}catch(e){json(res,400,{error:e.message});return true;}
    const username=typeof data?.username==='string'?data.username.trim().toLowerCase():'';
    const password=data?.password;
    if(!validUsername(username)||!validPassword(password)){
      json(res,400,{error:'Utilizator: 3–100 caractere (litere latine, cifre, . _ @ -). Parolă: 8–128 caractere.'});
      return true;
    }
    if(route==='/api/auth/setup'){
      if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)){
        json(res,403,{error:'Configurează primul administrator de pe calculatorul server, folosind localhost.'});
        return true;
      }
      if(usersExist()){json(res,409,{error:'Administratorul a fost deja configurat.'});return true;}
      const cred=await hashPassword(password);
      if(usersExist()){json(res,409,{error:'Administratorul a fost deja configurat.'});return true;}
      const info=db.prepare('INSERT INTO admin_users (username,salt,password_hash,created,active,role) VALUES(?,?,?,?,1,?)')
        .run(username,cred.salt,cred.password_hash,new Date().toISOString(),'admin');
      issue(req,res,{id:Number(info.lastInsertRowid),username,role:'admin'});
      json(res,201,{ok:true});
      return true;
    }
    const accountKey='account:'+ip+':'+username,userKey='user:'+username,trustedKey='trusted:'+ip+':'+username;
    if(tooMany(res,accountKey,5)||!attempts(trustedKey)&&tooMany(res,userKey,100))return true;
    recordAttempt(ipKey);
    recordAttempt(accountKey);
    recordAttempt(userKey);
    const account=userByName(username);
    const salt=account?.salt||'00000000000000000000000000000000';
    const derived=await scrypt(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024});
    if(!account||!account.active||!crypto.timingSafeEqual(derived,Buffer.from(account.password_hash,'hex'))){
      json(res,401,{error:'Utilizator sau parolă incorectă.'});
      return true;
    }
    db.prepare('DELETE FROM login_attempts WHERE key IN (?,?)').run(accountKey,userKey);
    db.prepare('INSERT OR REPLACE INTO login_attempts VALUES(?,1,?)').run(trustedKey,Date.now()+30*86400000);
    issue(req,res,account);
    json(res,200,{ok:true});
    return true;
  }

  async function handleUsers(req,res,route,authority,currentUser){
    if(route!=='/api/admin/users'&&!/^\/api\/admin\/users\/\d+$/.test(route))return false;
    if(!currentUser){json(res,401,{error:'Conectează-te pentru a continua.'});return true;}
    const meAdmin=currentUser.role==='admin';

    if(req.method==='GET'&&route==='/api/admin/users'){
      const users=meAdmin?listUsers():listUsers().filter(u=>u.id===currentUser.id);
      json(res,200,{users,me:currentUser.id,role:currentUser.role});
      return true;
    }
    if(req.headers.origin!==require('./request-origin.cjs')(req,authority)){json(res,403,{error:'Origine nepermisă.'});return true;}

    if(req.method==='POST'&&route==='/api/admin/users'){
      try{
        if(!meAdmin)throw Error('Doar administratorul poate crea utilizatori.');
        const data=await body(req);
        const username=typeof data?.username==='string'?data.username.trim().toLowerCase():'';
        const password=data?.password;
        const role=validRole(data?.role)?data.role:'user';
        if(!validUsername(username)||!validPassword(password))throw Error('Utilizator: 3–100 caractere. Parolă: 8–128 caractere.');
        if(userByName(username))throw Error('Utilizatorul există deja.');
        const cred=await hashPassword(password);
        const info=db.prepare('INSERT INTO admin_users (username,salt,password_hash,created,active,role) VALUES(?,?,?,?,1,?)')
          .run(username,cred.salt,cred.password_hash,new Date().toISOString(),role);
        json(res,201,{user:publicUser(userById(Number(info.lastInsertRowid)))});
      }catch(e){json(res,400,{error:e.message});}
      return true;
    }

    const idMatch=route.match(/^\/api\/admin\/users\/(\d+)$/);
    if(!idMatch){json(res,404,{error:'Rută inexistentă.'});return true;}
    const id=Number(idMatch[1]);
    const account=userById(id);
    if(!account){json(res,404,{error:'Utilizatorul nu există.'});return true;}
    const self=id===currentUser.id;

    if(req.method==='PUT'){
      try{
        const data=await body(req);
        if(!meAdmin&&!self)throw Error('Poți modifica doar contul tău.');
        if(!meAdmin&&(Object.prototype.hasOwnProperty.call(data,'active')||Object.prototype.hasOwnProperty.call(data,'role'))){
          throw Error('Doar administratorul poate schimba rolul sau activarea.');
        }

        if(Object.prototype.hasOwnProperty.call(data,'username')){
          const username=typeof data.username==='string'?data.username.trim().toLowerCase():'';
          if(!validUsername(username))throw Error('Utilizator invalid.');
          const taken=userByName(username);
          if(taken&&taken.id!==id)throw Error('Utilizatorul există deja.');
          if(!meAdmin&&!self)throw Error('Poți modifica doar contul tău.');
          db.prepare('UPDATE admin_users SET username=? WHERE id=?').run(username,id);
        }

        if(Object.prototype.hasOwnProperty.call(data,'role')){
          if(!meAdmin)throw Error('Doar administratorul poate schimba rolul.');
          if(!validRole(data.role))throw Error('Rol invalid.');
          if(roleOf(account)==='admin'&&data.role!=='admin'&&adminCount()<=1){
            throw Error('Trebuie să rămână cel puțin un administrator activ.');
          }
          db.prepare('UPDATE admin_users SET role=? WHERE id=?').run(data.role,id);
        }

        if(Object.prototype.hasOwnProperty.call(data,'active')){
          if(!meAdmin)throw Error('Doar administratorul poate activa sau dezactiva conturi.');
          if(self&&!data.active)throw Error('Nu poți dezactiva contul cu care ești conectat.');
          if(account.active&&!data.active&&roleOf(account)==='admin'&&adminCount()<=1){
            throw Error('Trebuie să rămână cel puțin un administrator activ.');
          }
          const activeCount=db.prepare('SELECT COUNT(*) AS n FROM admin_users WHERE active=1').get().n;
          if(account.active&&!data.active&&activeCount<=1)throw Error('Trebuie să rămână cel puțin un utilizator activ.');
          db.prepare('UPDATE admin_users SET active=? WHERE id=?').run(data.active?1:0,id);
          if(!data.active)db.prepare('DELETE FROM admin_sessions WHERE user_id=?').run(id);
        }

        if(Object.prototype.hasOwnProperty.call(data,'password')){
          if(!validPassword(data.password))throw Error('Parola trebuie să aibă 8–128 caractere.');
          if(!meAdmin&&!self)throw Error('Poți schimba doar parola ta.');
          const cred=await hashPassword(data.password);
          db.prepare('UPDATE admin_users SET salt=?,password_hash=? WHERE id=?').run(cred.salt,cred.password_hash,id);
          if(!self)db.prepare('DELETE FROM admin_sessions WHERE user_id=?').run(id);
        }

        json(res,200,{user:publicUser(userById(id))});
      }catch(e){json(res,400,{error:e.message});}
      return true;
    }

    if(req.method==='DELETE'){
      try{
        if(!meAdmin)throw Error('Doar administratorul poate șterge utilizatori.');
        if(self)throw Error('Nu poți șterge contul cu care ești conectat.');
        if(roleOf(account)==='admin'&&adminCount()<=1)throw Error('Trebuie să rămână cel puțin un administrator.');
        const total=db.prepare('SELECT COUNT(*) AS n FROM admin_users').get().n;
        if(total<=1)throw Error('Trebuie să rămână cel puțin un utilizator.');
        db.prepare('DELETE FROM admin_sessions WHERE user_id=?').run(id);
        db.prepare('DELETE FROM admin_users WHERE id=?').run(id);
        json(res,200,{ok:true,id});
      }catch(e){json(res,400,{error:e.message});}
      return true;
    }

    json(res,405,{error:'Metodă nepermisă.'});
    return true;
  }

  return{handle,user,handleUsers};
};
