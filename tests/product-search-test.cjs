const assert=require('node:assert/strict');
(async()=>{
 const {searchProducts}=await import('../public/search-panel.js');
 const nom={subcategories:[{id:1,name:'Procesoare',categoryId:9}],categories:[{id:9,name:'Componente PC'}],specificationValues:[{id:7,label:'AM5'}]};
 const products=[
  {id:1,name:'Samsung SSD 980',code:'PRO001',brand:'Samsung',type:'ssd',stock:0},
  {id:2,name:'Samsung SSD 980',code:'PRO002',brand:'Samsung',type:'ssd',stock:2},
  {id:3,name:'AMD Ryzen 7 9800X3D',code:'PRO003',type:'cpu',stock:3,subcategoryId:1,specValueIds:[7]},
  {id:4,name:'Kingston Fury DDR5',code:'PRO004',type:'ram',stock:1,technical:{capacity:32,frequency:6000}},
  {id:5,name:'GeForce RTX 5070',code:'PRO005',type:'gpu',stock:1},
  {id:6,name:'NVMe SSD 1 TB',code:'PRO006',type:'ssd',stock:1}
 ];
 const ids=q=>searchProducts(products,q,nom).products.map(p=>p.id);
 assert.deepEqual(ids('Samsung 980'),[2,1]);
 assert.deepEqual(ids('980 Samsung'),[2,1]);
 assert.deepEqual(ids('PRO003'),[3]);
 assert.deepEqual(ids('pro-003'),[3]);
 assert.deepEqual(ids('32 GB RAM'),[4]);
 assert.deepEqual(ids('DDR5 6000'),[4]);
 assert.deepEqual(ids('AM5 procesoare'),[3]);
 assert.deepEqual(ids('PLACA VIDEO'),[5]);
 assert.deepEqual(ids('1TB'),[6]);
 assert.deepEqual(ids('1 TB'),[6]);
 assert.deepEqual(ids('samsng 980'),[2,1]);
 assert.equal(searchProducts(products,'samsng 980',nom).approximate,true);
 assert.equal(searchProducts(products,'samsug 980',nom).correctedQuery,'Samsung 980');
 assert.equal(searchProducts(products,'Samsung 980',nom).correctedQuery,null);
 assert.equal(searchProducts(products,'Samsung 9801',nom).correctedQuery,null);
 assert.equal(searchProducts(products,'Samsung 980',nom).approximate,false);
 assert.deepEqual(ids('9801'),[]);
 assert.deepEqual(ids('PRO009'),[]);
 assert.deepEqual(ids('Samsung AMD'),[]);
 assert.equal(ids('980')[0],2);
 const realNom={categories:[{id:1,name:'Stocare și NAS'},{id:2,name:'Periferice'}],subcategories:[{id:218,name:'SSD interne',categoryId:1},{id:219,name:'Hard disk-uri',categoryId:1},{id:214,name:'Tastaturi',categoryId:2},{id:215,name:'Mouse-uri',categoryId:2}],specificationValues:[]};
 const realProducts=[{id:10,name:'SSD 1TB Samsung',type:'ssd',subcategoryId:218},{id:11,name:'HDD 1TB WD',type:'ssd',subcategoryId:219},{id:12,name:'Logitech K120',type:'peripheral',subcategoryId:214},{id:13,name:'Logitech M100',type:'peripheral',subcategoryId:215}];
 assert.deepEqual(searchProducts(realProducts,'ssd 1tb',realNom).products.map(p=>p.id),[10]);
 assert.deepEqual(searchProducts(realProducts,'hdd 1tb',realNom).products.map(p=>p.id),[11]);
 assert.deepEqual(searchProducts(realProducts,'tastatura',realNom).products.map(p=>p.id),[12]);
 assert.deepEqual(searchProducts(realProducts,'mouse',realNom).products.map(p=>p.id),[13]);
 console.log('PASS shared search: multi-word, synonyms, technical specs, ranking, safe typo fallback.');
})().catch(e=>{console.error(e);process.exitCode=1;});
