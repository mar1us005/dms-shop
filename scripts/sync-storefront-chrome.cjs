'use strict';
// The only editable templates are shared-header.js and site-footer.js.
// Generated HTML keeps chrome visible on the first paint, including without JS.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../public');
function templates(){
 const headerSource=fs.readFileSync(path.join(root,'shared-header.js'),'utf8');
 const expression=headerSource.match(/const markup\s*=([\s\S]*?);\s*window\.DMSSharedHeader/);
 if(!expression)throw Error('Shared header template missing');
 let header=vm.runInNewContext(expression[1],{}, {timeout:1000});
 const actions=header.match(/<div class="header-actions">([\s\S]*?)<\/div><\/header>/);
 const buttons=actions[1].match(/<(?:a|button)\b[\s\S]*?<\/(?:a|button)>/g);
 const languageSwitch=actions[1].match(/<nav class="dms-language-switch"[\s\S]*?<\/nav>/)?.[0];
 if(!languageSwitch)throw Error('Static language toggle missing');
 header=header.replace(actions[1],['header-compare','header-favorites','cart-toggle','header-account'].map(name=>buttons.find(b=>b.includes('class="'+name))).join('')+languageSwitch);
 const footerSource=fs.readFileSync(path.join(root,'site-footer.js'),'utf8');
 const end=footerSource.indexOf('\nfunction fillStoreFields');
 if(end<0)throw Error('Shared footer template missing');
 const footer=vm.runInNewContext(footerSource.slice(0,end)+'\nreturn markup(null);})();',{window:{addEventListener(){}}},{timeout:1000});
 return {header,footer:'<footer class="site-footer">'+footer+'</footer>'};
}
function sync({check=false}={}){
 const {header,footer}=templates();let count=0;
 for(const name of fs.readdirSync(root).filter(n=>n.endsWith('.html'))){
  const file=path.join(root,name),original=fs.readFileSync(file,'utf8');
  if(!original.includes('src="shared-header.js"'))continue;
  const headerPattern=/<div class="header-wrap"><header class="header">[\s\S]*?<\/header>\s*(?:<div class="dms-subnav"[\s\S]*?<\/p><\/div>)?\s*(?:<nav class="nav"[\s\S]*?<\/nav>)?\s*<\/div>/g;
  const footerPattern=/<footer\b[^>]*>[\s\S]*?<\/footer>/g;
  const footerCount=(original.match(footerPattern)||[]).length;
  if((original.match(headerPattern)||[]).length!==1||footerCount>1)throw Error('Chrome structure invalid: '+name);
  let next=original.replace(headerPattern,()=>header);
  if(!next.includes('src="storefront-components.js"'))next=next.replace('<script src="shared-header.js">','<script src="storefront-components.js"></script><script src="shared-header.js">');
  if(!next.includes('href="storefront-components.css"'))next=next.replace('<link rel="stylesheet" href="/storefront-theme.css">','<link rel="stylesheet" href="storefront-components.css"><link rel="stylesheet" href="/storefront-theme.css">');
  next=footerCount?next.replace(footerPattern,()=>footer):next.replace('</body>',footer+'</body>');
  if(next!==original){if(check)throw Error('Generated chrome out of sync: '+name);fs.writeFileSync(file,next);}
  count++;
 }
 return count;
}
module.exports={sync,templates};
if(require.main===module)console.log('Shared header/footer synchronized: '+sync({check:process.argv.includes('--check')})+' pages');
