const form=document.querySelector('form'),status=document.querySelector('#status');
form.addEventListener('submit',async event=>{
 event.preventDefault();const button=form.querySelector('button');button.disabled=true;status.textContent='Se verifică accesul…';
 try{
  const response=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:form.elements.username.value,password:form.elements.password.value})});
  const data=await response.json();if(!response.ok)throw Error(data.error||'Autentificare nereușită.');
  form.elements.password.value='';location.replace('/admin.html');
 }catch(error){status.textContent=error.message;button.disabled=false;}
});
