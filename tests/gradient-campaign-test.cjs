'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'public/app.js'),'utf8');
const start=source.indexOf(' function heroPresentation(item){'),end=source.indexOf(' let heroSlides=',start);
const present=vm.runInNewContext(source.slice(start,end)+'\nheroPresentation;');
for(const [id,hash,title] of [['components','1da63bb19b49b758','Tehnologie clară.\nAlegere simplă.'],['monitors','065212b84d09959d','Monitoare pentru\nlucru și joc.']]){
 const item=present({id,image:'/media/campaigns/hero-'+id+'?v='+hash,title});
 assert.equal(item.campaign,id);
 assert.match(item.image,/gradient-products-20261015/);
 assert.notEqual(item.title,title);
}
const custom={id:'monitors',title:'Oferta mea nouă',description:'Text propriu',image:'/media/campaigns/hero-monitors?v=abcdef0123456789'};
const authored=present(custom);
assert.equal(authored.campaign,'');
for(const key of ['image','title','description'])assert.equal(authored[key],custom[key]);
const defaultArtCustomCopy=present({...custom,image:null});
assert.equal(defaultArtCustomCopy.title,custom.title);
assert.equal(defaultArtCustomCopy.description,custom.description);
for(const key of ['components','monitors','peripherals','configurator','rail-peripherals']){
 const png=fs.readFileSync(path.join(root,'public/assets/campaigns/banner-'+key+'.png'));
 assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');
 assert.equal(png.readUInt32BE(16),1200);
 assert.ok(png.length<900000,'Optimized product banner');
}
const html=fs.readFileSync(path.join(root,'public/index.html'),'utf8');
assert.match(html,/data-campaign="creative"/,'Approved ecommerce artwork is used on first paint.');
assert.match(html,/id="hero-title"/);
assert.match(html,/id="hero-link"/);
assert.match(source,/campaign:item.campaign/);
assert.match(source,/el.dataset.campaign=gradientDefault/);
console.log('PASS gradient campaigns: approved legacy migration, untouched custom art/copy, optimized real products, editable text and responsive opt-in hooks.');
