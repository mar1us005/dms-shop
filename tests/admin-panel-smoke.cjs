const {spawn}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const os=require('node:os');

const folder=fs.mkdtempSync(path.join(os.tmpdir(),'demotrade-admin-smoke-'));
const port='3101';
const base=`http://127.0.0.1:${port}`;
const node=process.execPath;
const child=spawn(node,['server.cjs'],{
  cwd:path.resolve(__dirname,'..'),
  env:{...process.env,PORT:port,DEMOTRADE_DB:path.join(folder,'test.sqlite'),DEMOTRADE_HOST:'127.0.0.1'},
  stdio:['ignore','pipe','pipe'],
  windowsHide:true
});

const origin=base;
function cookieOf(res){return (res.headers.get('set-cookie')||'').split(';')[0];}
async function json(res){const t=await res.text();try{return JSON.parse(t||'{}');}catch{return {raw:t};}}
async function post(route,body,cookie=''){
  return fetch(base+route,{
    method:'POST',
    headers:{'Content-Type':'application/json',Origin:origin,Cookie:cookie},
    body:JSON.stringify(body)
  });
}
async function put(route,body,cookie=''){
  return fetch(base+route,{
    method:'PUT',
    headers:{'Content-Type':'application/json',Origin:origin,Cookie:cookie},
    body:JSON.stringify(body)
  });
}
async function del(route,body,cookie=''){
  return fetch(base+route,{
    method:'DELETE',
    headers:{'Content-Type':'application/json',Origin:origin,Cookie:cookie},
    body:body==null?undefined:JSON.stringify(body)
  });
}

(async()=>{
  try{
    await new Promise((resolve,reject)=>{
      child.stdout.once('data',resolve);
      child.once('error',reject);
      child.once('exit',code=>reject(Error('Server exit '+code)));
      setTimeout(()=>reject(Error('Timeout pornire server')),15000).unref();
    });

    assert.equal((await fetch(base+'/api/auth/status')).ok,true);
    assert.equal((await fetch(base+'/admin.html',{redirect:'manual'})).status,302);
    for(const route of ['/admin','/admin/']){
      const redirect=await fetch(base+route,{redirect:'manual'});
      assert.equal(redirect.status,302);assert.equal(redirect.headers.get('location'),'/login.html');
      assert.equal(redirect.headers.get('cache-control'),'no-store');
    }
    assert.equal((await post('/admin',{})).status,405);

    const admin={username:'smoke.admin',password:'SmokePass123'};
    let r=await post('/api/auth/setup',admin);
    let body=await json(r);
    assert.equal(r.status,201,body.error||r.status);
    let cookie=cookieOf(r);
    for(const route of ['/admin','/admin/']){
      const redirect=await fetch(base+route,{redirect:'manual',headers:{Cookie:cookie}});
      assert.equal(redirect.status,302);assert.equal(redirect.headers.get('location'),'/admin.html');
      const head=await fetch(base+route,{method:'HEAD',redirect:'manual',headers:{Cookie:cookie}});
      assert.equal(head.status,302);assert.equal(await head.text(),'');
    }

    r=await fetch(base+'/api/admin/users',{headers:{Cookie:cookie}});
    assert.equal(r.status,200);
    let usersPayload=await json(r);
    assert.equal(usersPayload.role,'admin');
    assert.equal(usersPayload.users.length,1);

    r=await post('/api/admin/users',{username:'smoke.user',password:'UserPass123',role:'user'},cookie);
    body=await json(r);
    assert.equal(r.status,201,body.error||r.status);
    assert.equal(body.user.role,'user');

    r=await post('/api/auth/login',{username:'smoke.user',password:'UserPass123'});
    assert.equal(r.status,200);
    const userCookie=cookieOf(r);

    r=await fetch(base+'/api/admin/users',{headers:{Cookie:userCookie}});
    usersPayload=await json(r);
    assert.equal(usersPayload.role,'user');
    assert.equal(usersPayload.users.length,1);
    assert.equal(usersPayload.users[0].username,'smoke.user');

    r=await post('/api/admin/users',{username:'x',password:'AnotherPass1',role:'user'},userCookie);
    body=await json(r);
    assert.equal(r.status,400);

    r=await put('/api/admin/users/'+usersPayload.users[0].id,{username:'smoke.user2'},userCookie);
    body=await json(r);
    assert.equal(r.status,200,body.error||r.status);

    r=await fetch(base+'/api/admin/state',{headers:{Cookie:cookie}});
    assert.equal(r.status,200);
    let state=await json(r);
    assert.ok(Array.isArray(state.products));
    assert.ok(Array.isArray(state.history));

    const beforeHist=state.history.length;
    state.products[0].price=(state.products[0].price||100)+1;
    r=await put('/api/admin/state',state,cookie);
    body=await json(r);
    assert.equal(r.status,200,body.error||r.status);
    state=body;
    assert.ok(state.history.length>=beforeHist);

    if(state.history[0]){
      r=await del('/api/admin/history',{
        time:state.history[0].time,
        title:state.history[0].title,
        operator:state.history[0].operator||''
      },userCookie);
      assert.equal(r.status,403);

      r=await del('/api/admin/history',{
        time:state.history[0].time,
        title:state.history[0].title,
        operator:state.history[0].operator||''
      },cookie);
      body=await json(r);
      assert.equal(r.status,200,body.error||r.status);
    }

    r=await fetch(base+'/api/admin/orders',{headers:{Cookie:cookie}});
    assert.equal(r.status,200);
    r=await fetch(base+'/api/admin/bundles',{headers:{Cookie:cookie}});
    assert.equal(r.status,200);

    const html=await (await fetch(base+'/admin.html',{headers:{Cookie:cookie}})).text();
    assert.ok(!html.includes('checkout.css'));
    assert.ok(!html.includes('purchases.css'));
    const ordersAsset=html.match(/src="(admin-orders\.js\?v=\d+)"/);
    assert.ok(ordersAsset,'Orders script with cache version');
    assert.ok(html.includes('cfg-panel'));
    assert.ok(html.includes('admin-session-name'));
    assert.ok(html.includes('users-create-open'));

    const ordersResponse=await fetch(base+'/'+ordersAsset[1],{headers:{Cookie:cookie}});
    assert.equal(ordersResponse.status,200);
    assert.match(ordersResponse.headers.get('content-type'),/javascript/);
    const ordersJs=await ordersResponse.text();
    assert.ok(ordersJs.includes('window.AdminOrders'));
    assert.doesNotThrow(()=>new (require('node:vm').Script)(ordersJs));

    console.log('PASS admin smoke: auth, roles, users, state, history delete ACL, orders API, HTML assets.');
  }finally{
    child.kill();
  }
})().catch(e=>{
  console.error(e);
  process.exitCode=1;
  try{child.kill();}catch{}
});
