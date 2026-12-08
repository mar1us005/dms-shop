'use strict';
// IPv6 se numără pe /64, altfel un singur client ar schimba adresa la fiecare cerere.
function clientKey(req){
 const address=String(req.socket?.remoteAddress||'').replace(/^::ffff:/i,'').toLowerCase();
 if(!address.includes(':'))return address;
 const [head,tail='']=address.split('::'),left=head.split(':').filter(Boolean),right=tail.split(':').filter(Boolean);
 const groups=[...left,...Array(Math.max(0,8-left.length-right.length)).fill('0'),...right];
 return groups.slice(0,4).join(':')+'::/64';
}
// Limite în memorie pentru rutele publice, pe fereastră de 15 minute.
function createLimiter(json,maxKeys=10000){
 const hits=new Map();
 return function limited(req,res,scope,max){
  const now=Date.now(),key=scope+':'+clientKey(req);
  let entry=hits.get(key);
  if(!entry||entry.until<=now){
   if(!entry&&hits.size>=maxKeys){
    for(const [id,item] of hits)if(item.until<=now)hits.delete(id);
    // Memoria rămâne limitată fără să refuzăm clienți străini; un client deja blocat nu își pierde contorul.
    if(hits.size>=maxKeys){
     let oldest=hits.keys().next().value;
     for(const [id,item] of hits)if(item.count<=item.max){oldest=id;break;}
     hits.delete(oldest);
    }
   }
   entry={count:0,max,until:now+900000};
   hits.set(key,entry);
  }
  if(++entry.count<=max)return false;
  res.setHeader('Retry-After',String(Math.ceil((entry.until-now)/1000)));
  json(res,429,{error:'Prea multe cereri. Încearcă din nou mai târziu sau sună-ne.'});
  return true;
 };
}
module.exports={clientKey,createLimiter};
