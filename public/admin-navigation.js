(()=>{
 'use strict';
 const group=document.getElementById('admin-nomenclator');
 const account=document.querySelector('.admin-account-menu');
 const paths={
  orders:'M3 3h2l3 12h10l3-8H6M9 20h.01M18 20h.01',
  prices:'M3 3h8l10 10-8 8L3 11zM7 7h.01',
  nomenclator:'m12 3 9 5v8l-9 5-9-5V8zM3 8l9 5 9-5M12 13v8',
  catalog:'m12 3 9 5v8l-9 5-9-5V8zM3 8l9 5 9-5M12 13v8',
  categories:'M3 7V5h6l2 2h10v13H3z',
  specifications:'M8 3h8l4 4v14H4V3zM8 11h8M8 15h8M8 7h3',
  bundles:'m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5',
  pcs:'M3 4h18v13H3zM12 17v4M8 21h8',
  import:'M8 18H5a4 4 0 0 1-1-8 6 6 0 0 1 12-3 5 5 0 0 1 3 11h-3M12 21V10m-4 4 4-4 4 4',
  chat:'M21 11a9 9 0 0 1-9 9H3l2-5a9 9 0 1 1 16-4',
  history:'M12 3a9 9 0 1 1-9 9 9 9 0 0 1 9-9M12 7v5l3 2',
  settings:'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1z'
 };
 document.querySelectorAll('.admin-side-nav .admin-nav-item').forEach(item=>{
  const icon=item.querySelector('.admin-nav-ico');
  const path=paths[item.dataset.tab||icon?.dataset.icon];
  if(icon&&path)icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
 });
 const close=()=>{if(group)group.open=false;if(account)account.open=false;};
 document.addEventListener('click',event=>{
  if(!event.target.closest('.admin-nomenclator')&&group)group.open=false;
  if(!event.target.closest('.admin-account-menu')&&account)account.open=false;
  if(event.target.closest('[data-tab]'))close();
 });
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'){
   const opened=group?.open?group:account?.open?account:null;
   close();opened?.querySelector('summary')?.focus();
  }
 });
 [group,account].forEach(menu=>menu?.addEventListener('toggle',()=>{
  menu.querySelector('summary')?.setAttribute('aria-expanded',String(menu.open));
  if(menu.open){const other=menu===group?account:group;if(other)other.open=false;}
 }));
 window.AdminNavigation={sync(tab){
  const selected=['catalog','categories','specifications','bundles','pcs'].includes(tab);
  document.getElementById('admin-nomenclator-toggle')?.classList.toggle('is-active',selected);
  document.querySelectorAll('.admin-side-nav [data-tab]').forEach(item=>{
   if(item.dataset.tab===tab)item.setAttribute('aria-current','page');else item.removeAttribute('aria-current');
  });
 }};
})();
