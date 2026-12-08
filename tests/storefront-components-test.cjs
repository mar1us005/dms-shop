'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const sandbox={window:{},document:{querySelector:()=>({outerHTML:'<svg></svg>'})}};
vm.runInNewContext(fs.readFileSync(require.resolve('../public/storefront-components.js'),'utf8'),sandbox);
const ui=sandbox.window.DMSComponents,esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const nom={specifications:[{id:1,name:'Producator'},{id:2,name:'Viteză ventilator'},{id:3,name:'Dimensiuni ventilator'}],specificationValues:[{id:10,specificationId:1,label:'Brand'},{id:20,specificationId:2,label:'1300 rpm'},{id:30,specificationId:3,label:'120 mm'}]};
assert.equal(ui.productSummary({specValueIds:[10,20,30]},nom),'Viteză ventilator: 1300 rpm · Dimensiuni ventilator: 120 mm');
assert.equal(ui.productSummary({name:'Marketing',brand:'Brand',spec:'Marketing text'}),'Brand');
assert.equal(ui.productSummary({technical:{socket:'AM5',capacity:'32 GB'}}),'Capacitate: 32 GB · Socket: AM5');
const p={id:42,name:'PC <test>',price:95,basePrice:100,stock:1,isNew:true,spec:'RAM 32 GB',type:'pc'};
const home={cardTitle:p=>p.name,cardSpec:p=>p.spec,cardTags:()=>'',productArt:()=>'<img src="case.webp">',escapeHTML:esc,money:n=>String(n)};
const rail=ui.railCard(p,'new',home);
assert.match(rail,/data-add="42"/);assert.match(rail,/data-home-compare="42"/);assert.match(rail,/data-favorite="42"/);assert.match(rail,/is-new/);assert.match(rail,/−5%/);assert.match(rail,/PC &lt;test>/);
assert.match(ui.railCard({...p,stock:0},'',home),/disabled/);
assert.match(ui.productCard(p,home),/data-add="42"/);
const shop={esc,visual:()=>'<img src="case.webp">',categories:{pc:'PC-uri'},accentTag:()=>'',stockLabel:()=> 'În stoc',money:n=>n+' MDL',price:p=>p.sale??p.price};
const catalog=ui.catalogCard({...p,price:100,sale:95},shop);
assert.match(catalog,/95 MDL/);assert.match(catalog,/100 MDL/);assert.match(catalog,/data-buy="42"/);assert.match(catalog,/data-compare="42"/);assert.match(catalog,/product.html\?id=42/);
const canonical=ui.catalogHomeCard({...p,price:100,sale:95},shop);
for(const cls of ['rail-card','rail-tools','rail-open','rail-visual','rail-foot','rail-was','rail-price','rail-actions','rail-buy','rail-view'])assert.ok(canonical.includes(cls),'Catalog reuses homepage anatomy: '+cls);
assert.match(canonical,/catalog-home-card/);assert.match(canonical,/data-buy="42"/);assert.match(canonical,/data-compare="42"/);assert.match(canonical,/shop-icon-compare/,'Comparison refresh must not replace its icon with text');
assert.doesNotMatch(canonical,/MDL\s*(?:<small>)?MDL/,'Catalog adapter strips the currency before the shared renderer adds it');
assert.match(canonical,/95 <small>MDL<\/small>/);assert.match(canonical,/100 MDL/);assert.match(canonical,/5 MDL/);
assert.match(ui.catalogHomeCard({...p,price:100,sale:null,stock:0},shop),/disabled/);
const facetNom={
 specifications:[{id:1,name:'Tip memorie',sort:2},{id:2,name:'Capacitate',sort:1},{id:3,name:'Ascuns',active:false},{id:4,name:'Altă categorie'}],
 subcategories:[{id:1,specificationIds:[1,2,3]},{id:2,specificationIds:[4]}],
 specificationValues:[{id:11,specificationId:1,label:'DDR4',sort:1},{id:12,specificationId:1,label:'DDR5',sort:2},{id:13,specificationId:1,label:'DDR3',sort:3},{id:14,specificationId:1,label:'Inactiv',active:false},{id:21,specificationId:2,label:'16 GB'},{id:22,specificationId:2,label:'32 GB'},{id:31,specificationId:3,label:'Ascuns'}]
};
const facetProducts=[{id:1,specValueIds:[11,21,11]},{id:2,specValueIds:[12,22]},{id:3,specValueIds:[12,21]}];
const facets=ui.catalogSpecFacets(facetProducts,facetNom,[facetNom.subcategories[0]]);
assert.deepEqual(Array.from(facets,f=>f.id),[2,1],'Admin order, category assignments and active flags are respected');
assert.equal(facets[1].options.find(v=>v.id===11).count,1,'Multi-value product IDs are not double-counted');
assert.equal(facets[1].options.find(v=>v.id===13).count,0,'Configured zero-stock values remain available to render as disabled');
assert.ok(!facets[1].options.some(v=>v.id===14),'Inactive admin values stay hidden');
const selected=facetProducts.filter(ui.catalogSpecPredicate({s_1:'11,12',s_2:'21'},facetNom));
assert.deepEqual(selected.map(p=>p.id),[1,3],'OR inside a specification, AND between specifications');
assert.equal(ui.catalogMatchesSpecs(facetProducts[0],{s_1:'21'},facetNom),false,'A value from another specification cannot match');
assert.equal(ui.catalogMatchesSpecs(facetProducts[0],{s_3:'31'},facetNom),false,'Inactive specifications cannot match');
assert.equal(ui.catalogMatchesSpecs(facetProducts[0],{s_999:'11'},facetNom),false,'Unknown links fail closed instead of ignoring an invalid filter');
assert.deepEqual(Array.from(ui.catalogSpecSelection('11,11,x,12,-1,0')),[11,12]);
assert.equal(facetProducts.filter(ui.catalogSpecPredicate({},facetNom)).length,3,'No specification selection leaves all products eligible');
const makerNom={specifications:[{id:1,name:'Producător'},{id:2,name:'Cod producător'},{id:3,name:'Brand',active:false}],specificationValues:[{id:11,specificationId:1,label:'Samsung'},{id:12,specificationId:1,label:'ASUS'},{id:13,specificationId:1,label:'Inactiv',active:false},{id:14,specificationId:2,label:'SKU-123'},{id:15,specificationId:3,label:'Ascuns'}]};
const makerProducts=[{brand:'Samsung',specValueIds:[11,11]},{brand:'',specValueIds:[11]},{brand:' samsung ',specValueIds:[]},{brand:'Crucial',specValueIds:[]},{brand:'',specValueIds:[14,15,13]}];
const makerFacets=[{id:1,name:'Producător',options:[{id:11,label:'Samsung'},{id:12,label:'ASUS'}]}];
const makers=ui.catalogManufacturerChoices(makerProducts,makerNom,makerFacets);
assert.equal(makers.find(v=>v.key==='samsung').count,3,'Metadata and specification coverage merge without double counting');
assert.equal(makers.find(v=>v.key==='crucial').count,1,'Metadata-only manufacturers remain available');
assert.equal(makers.find(v=>v.key==='asus').count,0,'Configured manufacturer values remain available even without matches');
assert.ok(!makers.some(v=>['sku-123','ascuns','inactiv'].includes(v.key)),'Inactive and manufacturer-code specifications are not manufacturer sources');
assert.equal(makerProducts.filter(ui.catalogManufacturerPredicate({brand:'Samsung'},makerNom)).length,3,'Legacy brand links match the unified manufacturer');
assert.equal(makerProducts.filter(ui.catalogManufacturerPredicate({brands:JSON.stringify(['samsung','Crucial','samsung'])},makerNom)).length,4,'Several manufacturers use OR, including metadata-only products');
assert.equal(makerProducts.filter(ui.catalogManufacturerPredicate({brand:'unknown'},makerNom)).length,0,'Unknown manufacturer links fail closed');
assert.deepEqual(Array.from(ui.catalogManufacturerSelection({brands:JSON.stringify(['ACME, Inc.','Mărci',7])})),['acme, inc.','marci'],'Comma-bearing names and diacritics survive shareable multi-selection');
assert.equal(ui.catalogIsManufacturer('Cod producător'),false);assert.equal(ui.catalogIsManufacturer('Producător'),true);
const unordered=[{id:1,name:'Cod producător'},{id:2,name:'Viteză citire'},{id:3,name:'Interfață stocare'},{id:4,name:'Capacitate'},{id:5,name:'Caracteristică personalizată'},{id:6,name:'Tip memorie'}];
assert.deepEqual(Array.from(ui.catalogUsefulFacets(unordered,'ssd'),f=>f.id),[4,3,2,6,5,1],'Storage prioritizes capacity/interface; unknown admin specifications and codes are retained');
assert.deepEqual(Array.from(ui.catalogUsefulFacets(unordered,'ram'),f=>f.id).slice(0,2),[6,4],'RAM prioritizes memory type and capacity');
assert.deepEqual(unordered.map(f=>f.id),[1,2,3,4,5,6],'Public prioritization never mutates admin order');
const countNom={specifications:[{id:1,name:'Producător'},{id:2,name:'Tip memorie'},{id:3,name:'Capacitate'}],specificationValues:[{id:11,specificationId:1,label:'Samsung'},{id:12,specificationId:1,label:'Crucial'},{id:21,specificationId:2,label:'DDR4'},{id:22,specificationId:2,label:'DDR5'},{id:31,specificationId:3,label:'1 TB'},{id:32,specificationId:3,label:'2 TB'}]};
const countProducts=[
 {id:1,brand:'Samsung',stock:3,price:100,sale:80,specValueIds:[11,21,31,31],technical:{socket:['AM5','AM5']}},
 {id:2,brand:'Samsung',stock:0,price:200,sale:null,specValueIds:[11,22,32],technical:{socket:'AM4'}},
 {id:3,brand:'Crucial',stock:2,price:150,sale:120,specValueIds:[12,21,32],technical:{socket:'AM5'}},
 {id:4,brand:'Crucial',stock:2,price:180,sale:null,specValueIds:[12,22,32],technical:{socket:'AM4'}},
 {id:5,brand:'MetadataOnly',stock:1,price:120,sale:null,specValueIds:[21,31],technical:{socket:'AM5'}}
];
const countBefore=JSON.stringify({countProducts,countNom});
const counts=ui.catalogFacetCounts(countProducts,{brand:'Samsung',s_2:'21',stock:'1'},countNom,['socket']);
assert.deepEqual(Array.from(counts.products,p=>p.id),[1]);
assert.equal(counts.specs.get(3).get(31),1,'Repeated specification IDs are counted once');
assert.equal(counts.specs.get(3).get(32)||0,0,'Other-group selections remove impossible values');
assert.equal(counts.manufacturers.get('crucial'),1,'Own manufacturer selection is excluded so OR alternatives remain selectable');
assert.equal(counts.manufacturers.get('metadataonly'),1,'Metadata-only manufacturers get contextual counts');
const none=ui.catalogFacetCounts(countProducts,{brand:'Samsung',s_2:'22',s_3:'31'},countNom,['socket']);
assert.equal(none.products.length,0);assert.equal(none.specs.get(2).get(21),1);assert.equal(none.specs.get(3).get(32),1);
assert.equal(none.manufacturers.size,0,'Two simultaneous failed groups cannot contribute false-positive counts');
const saleCounts=ui.catalogFacetCounts(countProducts,{offers:'1'},countNom,['socket']);
assert.equal(saleCounts.manufacturers.get('metadataonly')||0,0,'Offers affect manufacturer counts');
assert.equal(saleCounts.technical.get('socket').get('AM5'),2,'Legacy technical values use the same contextual product set');
assert.equal(saleCounts.stock,2);assert.equal(saleCounts.offers,2);
for(const state of [{},{brand:'Samsung'},{brands:JSON.stringify(['Samsung','Crucial']),stock:'1'},{s_2:'21,22',s_3:'31'}, {brand:'Samsung',s_2:'22',s_3:'31'},{t_socket:'AM4',offers:'1'},{s_999:'31'}]){
 const matches=(p,a)=>ui.catalogSpecPredicate(a,countNom)(p)&&ui.catalogManufacturerPredicate(a,countNom)(p)&&(!a.stock||p.stock>0)&&(!a.offers||p.sale!=null&&p.sale<p.price)&&(!a.t_socket||(Array.isArray(p.technical.socket)?p.technical.socket:[p.technical.socket]).includes(a.t_socket));
 const actual=ui.catalogFacetCounts(countProducts,state,countNom,['socket']);
 assert.deepEqual(Array.from(actual.products,p=>p.id),countProducts.filter(p=>matches(p,state)).map(p=>p.id));
 for(const value of countNom.specificationValues)assert.equal(actual.specs.get(value.specificationId)?.get(value.id)||0,countProducts.filter(p=>matches(p,{...state,['s_'+value.specificationId]:String(value.id)})).length,'Own-group exclusion agrees with a direct predicate scan');
}
assert.equal(JSON.stringify({countProducts,countNom}),countBefore,'Counts never mutate administrator specifications, values or products');
const leafNom={categories:[{id:1,slug:'componente-pc',name:'Componente PC'},{id:2,slug:'stocare',name:'Stocare'},{id:3,slug:'ascunsa',active:false}],subcategories:[{id:11,categoryId:1,slug:'procesoare',typeKey:'cpu',specificationIds:[1]},{id:12,categoryId:2,slug:'ssd-interne',typeKey:'ssd',specificationIds:[2]},{id:13,categoryId:2,slug:'hard-disk-uri',typeKey:'ssd',specificationIds:[3]},{id:14,categoryId:3,slug:'ascunsa',typeKey:'hidden'},{id:15,categoryId:1,slug:'inactiva',active:false}],specifications:[{id:1,name:'Socket'},{id:2,name:'Capacitate'},{id:3,name:'Turație'}],specificationValues:[{id:101,specificationId:1,label:'AM5'},{id:102,specificationId:2,label:'1 TB'},{id:103,specificationId:3,label:'7200 rpm'}]};
assert.equal(ui.catalogScope({},leafNom).kind,'choice','Catalogue entry is navigation, never a mixed parent listing');
assert.equal(ui.catalogScope({q:'Samsung'},leafNom).kind,'results','General search remains available across subgroups');
assert.equal(ui.catalogScope({offers:'1'},leafNom).kind,'results','Global offers retain their existing function');
assert.equal(ui.catalogScope({category:'componente-pc'},leafNom).kind,'choice');
assert.equal(ui.catalogScope({category:'components'},leafNom).group.id,1,'Old parent alias opens subgroup choice');
assert.equal(ui.catalogScope({category:'cpu'},leafNom).leaf.id,11,'Unique old type aliases still resolve');
assert.equal(ui.catalogScope({category:'ssd'},leafNom).kind,'choice','Ambiguous SSD/HDD alias must never choose the first leaf');
assert.equal(ui.catalogScope({category:'sub-13'},leafNom).leaf.id,13,'Explicit subgroup links distinguish shared technical types');
assert.equal(ui.catalogScope({category:'sub-14'},leafNom).kind,'invalid','Inactive parents cannot expose their leaves');
assert.equal(ui.catalogScope({category:'does-not-exist'},leafNom).kind,'invalid','Unknown links never fall back to all products');
assert.equal(ui.catalogMatchesLeaf({subcategoryId:13,type:'ssd'},leafNom.subcategories[1],leafNom),false,'HDD must not leak into SSD');
assert.equal(ui.catalogMatchesLeaf({type:'ssd'},leafNom.subcategories[1],leafNom),false,'Ambiguous unassigned products are not guessed into a subgroup');
assert.equal(ui.catalogMatchesLeaf({type:'cpu'},leafNom.subcategories[0],leafNom),true,'Unique historical unassigned types retain support');
assert.deepEqual(Array.from(ui.catalogLeafFacets([{specValueIds:[101,102]}],leafNom,leafNom.subcategories[0]),f=>f.id),[1],'Only assigned specifications render, even if stray values exist on a product');
assert.equal(ui.catalogLeafFacets([],leafNom,null).length,0,'General results do not show a mix of technical facets');
const renderers=[fs.readFileSync(require.resolve('../public/app.js'),'utf8'),fs.readFileSync(require.resolve('../public/shop.js'),'utf8')];
assert.match(renderers[0],/DMSComponents\.railCard/);assert.match(renderers[1],/DMSComponents\.catalogCard/);
const routeSource=renderers[1].match(/^function card\(p\).*$/m)[0];
for(const root of ['catalog-grid','favorites-page-grid','related-products',null]){
 const context={...shop,document:{querySelector:selector=>root&&selector.includes('#'+root)?{}:null},window:{DMSComponents:{catalogHomeCard:()=> 'canonical',catalogCard:()=> 'legacy'}}};
 assert.equal(vm.runInNewContext(routeSource+';card({id:42})',context),root?'canonical':'legacy','Explicit canonical routing for '+root);
}
console.log('PASS shared storefront components: escaped content, discounts, new badge, out-of-stock and preserved cart/compare/preview contracts.');
