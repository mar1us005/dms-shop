(()=>{
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let users=[],me=null,myRole='user',busy=false,editId=null;

function toast(message){
  const t=$('#toast');
  if(!t)return;
  t.textContent=message;
  t.classList.add('visible');
  clearTimeout(toast.timer);
  toast.timer=setTimeout(()=>t.classList.remove('visible'),3500);
}
function setError(id,message,ok=false){
  const el=$(id);
  if(!el)return;
  el.textContent=message||'';
  el.classList.toggle('is-ok',!!ok&&!!message);
}
function isAdmin(){return myRole==='admin';}
function roleLabel(role){return role==='admin'?'Administrator':'Utilizator';}
function initials(name){
  const parts=String(name||'').trim().split(/[.\-_@\s]+/).filter(Boolean);
  if(!parts.length)return '?';
  if(parts.length===1)return parts[0].slice(0,2).toUpperCase();
  return (parts[0][0]+parts[1][0]).toUpperCase();
}
function paintSidebarSession(session){
  const name=session?.username||'—';
  const role=session?.role==='admin'?'Administrator':'Utilizator';
  const avatar=$('#admin-session-avatar');
  const nameEl=$('#admin-session-name');
  const roleEl=$('#admin-session-role');
  if(avatar)avatar.textContent=initials(name==='—'?'':name);
  if(nameEl)nameEl.textContent=name;
  if(roleEl)roleEl.textContent=role;
}
function publishSession(extra={}){
  window.AdminSession={
    id:me,
    role:myRole,
    username:extra.username||users.find(u=>u.id===me)?.username||window.AdminSession?.username||''
  };
  paintSidebarSession(window.AdminSession);
  window.dispatchEvent(new CustomEvent('admin-session',{detail:window.AdminSession}));
}
function showDialog(dialog){
  if(!dialog)return;
  if(typeof dialog.showModal==='function')dialog.showModal();
  else dialog.setAttribute('open','');
}
function closeDialog(dialog){
  if(!dialog)return;
  if(dialog.open)dialog.close();
  else dialog.removeAttribute('open');
}

function paintUsers(){
  const list=$('#users-list');
  const createBtn=$('#users-create-open');
  const selfCard=$('#users-self-card');
  const title=$('#users-list-title');
  const count=$('#users-count');
  if(createBtn)createBtn.hidden=!isAdmin();
  if(selfCard)selfCard.hidden=isAdmin();
  if(title)title.textContent=isAdmin()?'Utilizatori':'Contul meu';
  if(count){
    count.hidden=!users.length;
    count.textContent=users.length===1?'1 cont':users.length+' conturi';
  }

  const meUser=users.find(u=>u.id===me);
  if(!isAdmin()&&meUser){
    const name=$('#users-self-name');
    if(name&&document.activeElement!==name)name.value=meUser.username;
  }

  if(!list)return;
  if(!users.length){
    list.innerHTML='<li class="users-empty">Nu există utilizatori.</li>';
    return;
  }

  list.innerHTML=users.map(u=>{
    const self=u.id===me;
    const when=u.created?new Date(u.created).toLocaleDateString('ro-MD',{day:'2-digit',month:'short',year:'numeric'}):'';
    const roleChip=`<span class="users-badge${u.role==='admin'?' is-admin':''}">${roleLabel(u.role)}</span>`;

    if(!isAdmin()){
      return `<li class="user-tile" data-user-id="${u.id}">
        <div class="user-tile-top">
          <span class="users-avatar" aria-hidden="true">${esc(initials(u.username))}</span>
          <div class="user-tile-copy">
            <strong>${esc(u.username)}</strong>
            <div class="users-row-tags">${roleChip}</div>
          </div>
        </div>
        <div class="user-tile-foot">
          ${when?`<span class="user-tile-date">Creat ${esc(when)}</span>`:''}
        </div>
      </li>`;
    }

    return `<li class="user-tile${self?' is-self':''}" data-user-id="${u.id}">
      <div class="user-tile-top">
        <span class="users-avatar${u.role==='admin'?' is-admin':''}" aria-hidden="true">${esc(initials(u.username))}</span>
        <div class="user-tile-copy">
          <div class="user-tile-name">
            <strong>${esc(u.username)}</strong>
            ${self?'<span class="users-you">Tu</span>':''}
          </div>
          <div class="users-row-tags">${roleChip}</div>
        </div>
      </div>
      <div class="user-tile-foot">
        ${when?`<span class="user-tile-date">Creat ${esc(when)}</span>`:'<span></span>'}
        <div class="users-row-actions">
          <button type="button" class="users-btn users-btn-edit" data-user-edit="${u.id}">Redactează</button>
          ${self?'':`<button type="button" class="users-btn users-btn-danger" data-user-delete="${u.id}">Șterge</button>`}
        </div>
      </div>
    </li>`;
  }).join('');
}

async function loadUsers(){
  try{
    const response=await fetch('/api/admin/users');
    if(response.status===401){location.replace('/login.html');return;}
    const data=await response.json();
    if(!response.ok)throw Error(data.error||'Utilizatorii nu pot fi încărcați.');
    users=data.users||[];
    me=data.me??null;
    myRole=data.role==='admin'?'admin':'user';
    publishSession();
    paintUsers();
  }catch(error){
    const list=$('#users-list');
    if(list)list.innerHTML=`<li class="users-empty">${esc(error.message)}</li>`;
  }
}

function closeUserCreate(){
  closeDialog($('#user-create-dialog'));
  setError('#users-error','');
  $('#users-create-form')?.reset();
}
function openUserCreate(){
  if(!isAdmin())return;
  setError('#users-error','');
  $('#users-create-form')?.reset();
  if($('#users-new-role'))$('#users-new-role').value='user';
  showDialog($('#user-create-dialog'));
  setTimeout(()=>$('#users-new-name')?.focus(),40);
}

function closeUserEdit(){
  closeDialog($('#user-edit-dialog'));
  editId=null;
  setError('#user-edit-error','');
  const pass=$('#user-edit-pass');
  if(pass)pass.value='';
}

function openUserEdit(user){
  const dialog=$('#user-edit-dialog');
  if(!dialog||!user)return;
  editId=user.id;
  const self=user.id===me;
  $('#user-edit-id').value=String(user.id);
  $('#user-edit-name').value=user.username;
  $('#user-edit-pass').value='';
  $('#user-edit-role').value=user.role==='admin'?'admin':'user';
  $('#user-edit-current').textContent=user.username;
  $('#user-edit-avatar').textContent=initials(user.username);
  $('#user-edit-avatar').classList.toggle('is-admin',user.role==='admin');
  $('#user-edit-hint').textContent=self
    ?'Contul cu care ești conectat acum'
    :'Login, parolă și statut';
  const delBtn=$('#user-edit-delete');
  if(delBtn)delBtn.hidden=self;
  setError('#user-edit-error','');
  showDialog(dialog);
  setTimeout(()=>$('#user-edit-name')?.focus(),40);
}

async function deleteUser(user){
  if(!user||user.id===me)return false;
  const ok=window.AdminNomenclator?.askConfirm
    ?await window.AdminNomenclator.askConfirm({
      kicker:'Utilizatori',
      title:`Ștergi utilizatorul «${user.username}»?`,
      message:'Nu va mai putea accesa administrarea.',
      confirmLabel:'Șterge',
      tone:'danger'
    })
    :window.confirm(`Ștergi utilizatorul «${user.username}»?`);
  if(!ok)return false;
  const response=await fetch('/api/admin/users/'+user.id,{method:'DELETE'});
  const data=await response.json();
  if(!response.ok)throw Error(data.error||'Utilizatorul nu a putut fi șters.');
  return true;
}

async function bootSession(){
  try{
    const response=await fetch('/api/auth/status');
    if(!response.ok)return;
    const data=await response.json();
    if(!data.user)return;
    me=data.user.id??null;
    myRole=data.user.role==='admin'?'admin':'user';
    publishSession({username:data.user.username||''});
  }catch{}
}

document.addEventListener('click',e=>{
  if(e.target.closest('[data-settings="users"]'))loadUsers();
});

$('#users-create-open')?.addEventListener('click',()=>openUserCreate());
$('#users-create-cancel')?.addEventListener('click',()=>closeUserCreate());
$('#user-create-dialog')?.addEventListener('cancel',e=>{e.preventDefault();closeUserCreate();});
$('#user-create-dialog')?.addEventListener('click',e=>{
  if(e.target===$('#user-create-dialog'))closeUserCreate();
});

$('#users-create-form')?.addEventListener('submit',async e=>{
  e.preventDefault();
  if(busy||!isAdmin())return;
  busy=true;
  setError('#users-error','');
  try{
    const response=await fetch('/api/admin/users',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({
        username:$('#users-new-name').value,
        password:$('#users-new-pass').value,
        role:$('#users-new-role')?.value||'user'
      })
    });
    const data=await response.json();
    if(!response.ok)throw Error(data.error||'Utilizatorul nu a putut fi creat.');
    closeUserCreate();
    await loadUsers();
    toast('Utilizator adăugat.');
  }catch(error){
    setError('#users-error',error.message);
  }finally{busy=false;}
});

$('#users-self-form')?.addEventListener('submit',async e=>{
  e.preventDefault();
  if(busy||isAdmin()||!me)return;
  busy=true;
  setError('#users-self-error','');
  try{
    const payload={username:$('#users-self-name').value};
    const password=$('#users-self-pass').value;
    if(password)payload.password=password;
    const response=await fetch('/api/admin/users/'+me,{
      method:'PUT',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload)
    });
    const data=await response.json();
    if(!response.ok)throw Error(data.error||'Contul nu a putut fi salvat.');
    $('#users-self-pass').value='';
    setError('#users-self-error','Cont salvat.',true);
    await loadUsers();
    toast('Cont salvat.');
  }catch(error){
    setError('#users-self-error',error.message);
  }finally{busy=false;}
});

$('#user-edit-cancel')?.addEventListener('click',()=>closeUserEdit());
$('#user-edit-dialog')?.addEventListener('cancel',e=>{
  e.preventDefault();
  closeUserEdit();
});
$('#user-edit-dialog')?.addEventListener('click',e=>{
  if(e.target===$('#user-edit-dialog'))closeUserEdit();
});

$('#user-edit-form')?.addEventListener('submit',async e=>{
  e.preventDefault();
  if(busy||!isAdmin()||!editId)return;
  const user=users.find(u=>u.id===editId);
  if(!user)return;
  const username=$('#user-edit-name').value.trim();
  const password=$('#user-edit-pass').value;
  const role=$('#user-edit-role').value==='admin'?'admin':'user';
  const payload={username,role};
  if(password)payload.password=password;

  busy=true;
  setError('#user-edit-error','');
  try{
    const response=await fetch('/api/admin/users/'+editId,{
      method:'PUT',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload)
    });
    const data=await response.json();
    if(!response.ok)throw Error(data.error||'Contul nu a putut fi salvat.');
    closeUserEdit();
    await loadUsers();
    toast('Cont actualizat.');
  }catch(error){
    setError('#user-edit-error',error.message);
  }finally{busy=false;}
});

$('#user-edit-delete')?.addEventListener('click',async ()=>{
  if(busy||!isAdmin()||!editId)return;
  const user=users.find(u=>u.id===editId);
  if(!user||user.id===me)return;
  busy=true;
  setError('#user-edit-error','');
  try{
    if(await deleteUser(user)){
      closeUserEdit();
      await loadUsers();
      toast('Utilizator șters.');
    }
  }catch(error){setError('#user-edit-error',error.message);}
  finally{busy=false;}
});

$('#users-list')?.addEventListener('click',async e=>{
  if(busy||!isAdmin())return;
  const editBtn=e.target.closest('[data-user-edit]');
  const delBtn=e.target.closest('[data-user-delete]');
  if(!editBtn&&!delBtn)return;
  const id=Number(editBtn?.dataset.userEdit||delBtn?.dataset.userDelete);
  const user=users.find(u=>u.id===id);
  if(!user)return;

  if(editBtn){
    openUserEdit(user);
    return;
  }

  if(delBtn){
    busy=true;
    try{
      if(await deleteUser(user)){
        await loadUsers();
        toast('Utilizator șters.');
      }
    }catch(error){toast(error.message);}
    finally{busy=false;}
  }
});

bootSession();
loadUsers();
})();
