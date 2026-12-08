'use strict';
// Translate public HTML before it reaches the browser. Never touch executable
// sources, field values, IDs, product data or link/query semantics.
const createTranslator=require('../public/i18n-core.js'),dictionary=require('../public/i18n-data.js');
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const named={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:'\u00a0',ndash:'–',mdash:'—',hellip:'…',copy:'©',rarr:'→',larr:'←',times:'×'};
const decode=s=>s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi,(m,k)=>{if(k[0]!=='#')return named[k]??m;const n=k[1].toLowerCase()==='x'?parseInt(k.slice(2),16):Number(k.slice(1));return n>0&&n<=0x10ffff?String.fromCodePoint(n):m;});
const voids=new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
const raw=new Set(['script','style','textarea','code','pre','svg']);
module.exports=function render(html,lang,payload){
 const {t}=createTranslator(lang,dictionary,payload),stack=[];
 const ownsRenderer=/<script[^>]+src=["'](?:catalog|product|configurator|cart-page|checkout-platform|compare|bundles|bundle-detail|partner|pay|account)\.js(?:[?"'])|\bid=["']favorites-page-grid["']/i.test(html);
 const shell=!/<body\b[^>]*class=["'][^"']*\bdms-home\b/i.test(html);
 const text=s=>{const plain=decode(s),output=plain.match(/^\s*/)[0]+t(plain.trim())+plain.match(/\s*$/)[0];return output===plain?s:escape(output);};
 const tokens=html.match(/<!--[\s\S]*?-->|<(script|style|textarea|code|pre|svg)\b(?:"[^"]*"|'[^']*'|[^'">])*?>[\s\S]*?<\/\1\s*>|<![^>]*>|<\/?[a-z](?:"[^"]*"|'[^']*'|[^'">])*?>|[^<]+|</gi)||[];
 let result='';
 for(let index=0;index<tokens.length;index++){let token=tokens[index];
  if(/^<(script|style|textarea|code|pre|svg)\b/i.test(token)){result+=token;continue;}
  const end=token.match(/^<\/([a-z][\w:-]*)\s*>/i);
  if(end){const at=stack.map(n=>n.tag).lastIndexOf(end[1].toLowerCase());if(at>=0)stack.splice(at);result+=token;continue;}
  const start=token.match(/^<([a-z][\w:-]*)\b/i);
  if(start){const tag=start[1].toLowerCase(),parent=stack.at(-1),skip=parent?.skip||raw.has(tag)||/\btranslate\s*=\s*["']?no\b|\bdata-i18n-skip\b|\bcontenteditable\b/i.test(token);
   if(!skip){token=token.replace(/(\s(?:aria-label|title|placeholder|alt))=("[^"]*"|'[^']*')/gi,(m,name,quoted)=>name+'="'+escape(t(decode(quoted.slice(1,-1))))+'"');
    if(tag==='html'){token=/\slang=/i.test(token)?token.replace(/\slang=("[^"]*"|'[^']*')/i,' lang="'+lang+'"'):token.replace(/>$/,' lang="'+lang+'">');if(shell)token=token.replace(/>$/,' data-render-pending data-render-owner="'+(ownsRenderer?'page':'platform')+'">');}
    if(tag==='main'&&shell)token=token.replace(/>$/,' aria-busy="true" data-render-loading="'+escape(t('Se încarcă…'))+'">');
    if(tag==='meta'&&/\bname=["']description["']/i.test(token))token=token.replace(/\scontent=("[^"]*"|'[^']*')/i,(m,v)=>' content="'+escape(t(decode(v.slice(1,-1))))+'"');
   }
   if(tag==='option'&&!skip&&!/\svalue\s*=/i.test(token)){let value='';for(let n=index+1;n<tokens.length&&!/^<\/?(?:option|select)\b/i.test(tokens[n]);n++)if(tokens[n][0]!=='<')value+=decode(tokens[n]);token=token.replace(/>$/,' value="'+escape(value)+'">');}
   if(!voids.has(tag)&&!token.endsWith('/>'))stack.push({tag,skip});result+=token;continue;
  }
  result+=token[0]==='<'||stack.at(-1)?.skip?token:text(token);
 }
 const json=JSON.stringify({lang,...payload}).replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029');
 return result.replace(/<head\b[^>]*>/i,m=>m+'<script type="application/json" id="dms-i18n-bootstrap">'+json+'</script>'+(shell?'<noscript><style>html[data-render-pending] body main,html[data-render-pending] body .site-footer{visibility:visible!important;min-height:0!important}html[data-render-pending] body main::before{content:none!important}</style></noscript>':''));
};
