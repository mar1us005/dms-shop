'use strict';
// Commercial lines stay atomic; inventory lines are aggregated by physical SKU.
module.exports=function cartQuote(data,products,bundleQuote,{checkPrices=true,bundlesEnabled=true,pcQuote}={}){
 const productMap=new Map(products.map(p=>[p.id,p])),stock=new Map(),lines=[],refs=data.bundles??[];
 if(!Array.isArray(refs)||refs.length>20||!Array.isArray(data.items??[])||(data.items??[]).length>100)throw Error('Coș invalid.');
 const seen=new Set();
 function add(item){const old=stock.get(item.id);if(old){old.quantity+=item.quantity;old.lineTotalBani+=item.lineTotalBani;old.unitBani=Math.floor(old.lineTotalBani/old.quantity);old.gift=!!old.gift&&!!item.gift;delete old.bundleId;}else stock.set(item.id,{...item});}
 for(const item of data.items??[]){
  const p=productMap.get(item.id),choices=item.choices||{};
  const identity='p'+item.id+JSON.stringify(Object.entries(choices).sort());
  if(!p||seen.has(identity)||!Number.isSafeInteger(item.quantity)||item.quantity<1||item.quantity>100000000||p.requestPrice)throw Error('Produs sau cantitate indisponibilă.');seen.add(identity);
  if(p.assembly){
   if(!pcQuote)throw Error('Configurația PC nu poate fi verificată.');const offer=pcQuote(p,choices,products);
   if(checkPrices&&(offer.totalBani!==item.unitBani||(item.pcRevision&&offer.revision!==item.pcRevision)))throw Error('Configurația sau prețul PC-ului s-a schimbat. Actualizează coșul.');
   const parts=offer.parts.map(x=>({...x,quantity:x.quantity*item.quantity,lineTotalBani:x.lineTotalBani*item.quantity}));parts.forEach(add);
   lines.push({kind:'pc',id:p.id,name:p.name,quantity:item.quantity,unitBani:offer.totalBani,lineTotalBani:offer.totalBani*item.quantity,choices:offer.choices,pcRevision:offer.revision,parts});continue;
  }
  if(Object.keys(choices).length)throw Error('Produsul nu permite personalizare.');
  const unitBani=Math.round((p.sale??p.price)*100);if(checkPrices&&unitBani!==item.unitBani)throw Error('Prețurile s-au schimbat. Reîncarcă pagina comenzii.');const line={id:p.id,code:p.code,name:p.name,quantity:item.quantity,unitBani,lineTotalBani:unitBani*item.quantity,warrantyMonths:p.warrantyMonths??null,stockSource:p.stockSource==='accent'?'accent':'own'};add(line);lines.push({...line,kind:'product'});
 }
 if(refs.length&&!bundlesEnabled)throw Error('Pachetele sunt dezactivate.');
 for(const ref of refs){if(!ref||seen.has('b'+ref.id)||!Number.isSafeInteger(ref.quantity)||ref.quantity<1||ref.quantity>100)throw Error('Pachet sau cantitate invalidă.');seen.add('b'+ref.id);const offer=bundleQuote(ref.id,ref.pcChoices||{});if(ref.revision!==offer.revision||ref.totalBani!==offer.totalBani)throw Error('Pachetul sau prețul s-a schimbat. Reîncarcă pagina comenzii.');const parts=offer.items.map(i=>({...i,quantity:i.quantity*ref.quantity,lineTotalBani:i.lineTotalBani*ref.quantity}));parts.forEach(add);lines.push({kind:'bundle',id:offer.id,name:offer.name,revision:offer.revision,quantity:ref.quantity,unitBani:offer.totalBani,lineTotalBani:offer.totalBani*ref.quantity,pcChoices:ref.pcChoices||{},parts,commercialItems:offer.commercialItems});}
 if(!lines.length)throw Error('Coșul este gol.');
 for(const item of stock.values()){if(item.quantity>(productMap.get(item.id)?.stock??0))throw Error('Stoc insuficient pentru '+item.name+' în totalul produselor și pachetelor.');if(!Number.isSafeInteger(item.lineTotalBani))throw Error('Total invalid.');}
 const totalBani=lines.reduce((s,l)=>s+l.lineTotalBani,0);if(!Number.isSafeInteger(totalBani)||totalBani<1)throw Error('Total invalid.');
 return{items:[...stock.values()],cartLines:lines,totalBani};
};
