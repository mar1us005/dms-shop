// Versiuni de conținut pentru resursele statice: HTML-ul și CSS-ul primesc ?v=<hash>,
// iar fișierul cerut cu hash-ul curent poate fi păstrat de browser un an (immutable).
// Un ?v= vechi sau scris de mână rămâne no-cache, deci nu se servește niciodată conținut expirat.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
module.exports=(root,allowed)=>{
const hashes=new Map(),styles=new Map();
// Doar foile de stil și scripturile din HTML: imaginile sunt comparate după src în JS (bannere, logo).
const REF=/(<(?:script|link)\b[^>]*?\b(?:src|href)=")(\/?)([A-Za-z0-9_\-./]+\.(?:css|js|woff2|png|svg))(?:\?v=[^"#]*)?(")/g;
const CSS_URL=/url\((['"]?)(\/?)(assets\/[A-Za-z0-9_\-./]+\.(?:webp|png|svg|jpg|jpeg|woff2))(?:\?v=[^'")]*)?\1\)/g;
function stamp(file){try{const s=fs.statSync(path.join(root,file));return s.isFile()?`${s.mtimeMs}:${s.size}`:null;}catch{return null;}}
function digest(bytes){return crypto.createHash('sha256').update(bytes).digest('hex').slice(0,16);}
// CSS servit cu url(assets/...) versionat; hash-ul lui depinde și de resursele referite.
function css(file){
  const own=stamp(file);if(!own)return null;
  const cached=styles.get(file);
  if(cached&&cached.own===own&&cached.deps.every(([dep,s])=>stamp(dep)===s))return cached;
  const deps=[];
  const text=fs.readFileSync(path.join(root,file),'utf8').replace(CSS_URL,(all,quote,slash,ref)=>{
    const v=allowed.has(ref)&&!ref.endsWith('.css')?version(ref):null;if(!v)return all;
    deps.push([ref,stamp(ref)]);return `url(${quote}${slash}${ref}?v=${v}${quote})`;
  });
  const bytes=Buffer.from(text),entry={own,deps,bytes,version:digest(bytes)};
  styles.set(file,entry);return entry;
}
function version(file){
  if(!allowed.has(file))return null;
  if(file.endsWith('.css'))return css(file)?.version||null;
  const own=stamp(file);if(!own)return null;
  const cached=hashes.get(file);if(cached&&cached.own===own)return cached.version;
  const v=digest(fs.readFileSync(path.join(root,file)));hashes.set(file,{own,version:v});return v;
}
function html(text){
  return text.replace(REF,(all,attr,slash,ref,end)=>{
    if(/^(https?:)?\/\//.test(ref)||ref.endsWith('.html'))return all;
    const v=version(ref);return v?`${attr}${slash}${ref}?v=${v}${end}`:all;
  });
}
function current(file,url){
  try{return new URL(url,'http://x').searchParams.get('v')===version(file);}catch{return false;}
}
return {version,html,css,current};
};
