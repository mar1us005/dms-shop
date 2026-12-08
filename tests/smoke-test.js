// Se rulează doar în copia de verificare a paginii, după app.js.
const checks=[];
function check(name,condition){checks.push({name,passed:Boolean(condition)});}
try{
  check('Catalog inițial: 11 produse',document.querySelectorAll('.product-card').length===11);
  chooseCategory('gpu');check('Filtrare categorie',document.querySelectorAll('.product-card').length===1);
  selected='all';query='placi';renderProducts();check('Căutare fără diacritice',document.querySelectorAll('.product-card').length===2);
  query='nu-exista-123';renderProducts();check('Rezultate goale',Boolean(document.querySelector('.empty')));
  query='';$('#sort').value='asc';renderProducts();check('Sortare după preț',document.querySelector('.product-open').dataset.product==='11');
  cart={};add(1);add(1);check('Adăugare și total',cart[1]===2);renderCart();check('Total corect',$('#cart-total').textContent.includes(money(24998)));
  for(let i=0;i<10;i++)add(1);check('Limită stoc',cart[1]===5);
  renderCart();document.querySelector('[data-quantity="1"][data-delta="-1"]').click();check('Reducere cantitate',cart[1]===4);
  document.querySelector('[data-remove="1"]').click();check('Eliminare produs',!cart[1]&&$('#cart-total').textContent==='');
  showProduct(2);check('Detalii produs',$('#product-dialog').open&&$('#product-detail').textContent.includes('7800X3D'));$('#product-dialog').close();
  $('#config-nav').click();check('Prezentare configurator',$('#config-dialog').open);$('#config-dialog').close();
  $('#mobile-menu').click();check('Meniu mobil',$('#mobile-menu').getAttribute('aria-expanded')==='true');$('#mobile-menu').click();
  cart={};persist();selected='all';query='';$('#sort').value='default';renderCategories();renderProducts();
  check('Fără depășire orizontală',document.documentElement.scrollWidth<=window.innerWidth);
}catch(error){checks.push({name:String(error),passed:false});}
document.body.dataset.testResult=checks.every(c=>c.passed)?'PASS':'FAIL';
const report=document.createElement('pre');report.id='test-report';report.textContent=JSON.stringify(checks);document.body.append(report);
