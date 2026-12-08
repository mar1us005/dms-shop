const zlib=require('node:zlib');
const crypto=require('node:crypto');
const fs=require('node:fs');

const IMMUTABLE='public, max-age=31536000, immutable';
const COMPRESSIBLE=/^(text\/|application\/(json|javascript)|image\/svg\+xml|font\/ttf)/;

function isVersioned(req){
  try{return new URL(req.url,'http://x').searchParams.has('v');}catch{return false;}
}

// Answers 304 when the client already holds this representation; returns true if handled.
function notModified(req,res,etag,cacheControl){
  const tag=`"${etag}"`;
  const sent=String(req.headers['if-none-match']||'').split(',').map(s=>s.trim().replace(/^W\//,''));
  if(!sent.includes(tag)&&!sent.includes('*'))return false;
  res.writeHead(304,{ETag:tag,'Cache-Control':cacheControl,Vary:'Accept-Encoding'});
  res.end();
  return true;
}

// Compressed bodies are cached by content hash: static files are compressed once,
// identical JSON answers (the catalog between two edits) reuse the same bytes.
const packed=new Map();
const MAX_PACKED_BYTES=16*1024*1024;
let packedBytes=0;
function compressOnce(bytes,encoding,quality){
  // Metadata tags are not globally unique: different assets can share size/mtime.
  const key=encoding+quality+crypto.createHash('sha256').update(bytes).digest('hex');
  let body=packed.get(key);
  if(body){packed.delete(key);packed.set(key,body);return body;}
  body=encoding==='br'
    ?zlib.brotliCompressSync(bytes,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:quality,[zlib.constants.BROTLI_PARAM_SIZE_HINT]:bytes.length}})
    :zlib.gzipSync(bytes,{level:6});
  while(packed.size&&(packed.size>=300||packedBytes+body.length>MAX_PACKED_BYTES)){
    const oldest=packed.keys().next().value;
    packedBytes-=packed.get(oldest).length;
    packed.delete(oldest);
  }
  if(body.length<=MAX_PACKED_BYTES){packed.set(key,body);packedBytes+=body.length;}
  return body;
}

// Picks br or gzip from Accept-Encoding, honouring q-values; br wins on equal quality.
function pickEncoding(value){
  const entries=String(value||'').toLowerCase().split(',').map(part=>{
    const [name,...params]=part.trim().split(';');
    const q=params.map(p=>p.trim()).find(p=>p.startsWith('q='));
    const quality=q?Number(q.slice(2)):1;
    return {name,quality:Number.isFinite(quality)&&quality>=0&&quality<=1?quality:0};
  });
  const wildcard=entries.find(e=>e.name==='*');
  const quality=name=>{const own=entries.filter(e=>e.name===name);return own.length?Math.max(...own.map(e=>e.quality)):(wildcard?wildcard.quality:0);};
  const br=quality('br'),gzip=quality('gzip');
  if(br>0&&br>=gzip)return 'br';
  return gzip>0?'gzip':null;
}

function encodeBody(req,headers,bytes,type,quality=9){
  const encoding=COMPRESSIBLE.test(type)&&bytes.length>1024?pickEncoding(req.headers['accept-encoding']):null;
  if(!encoding)return bytes;
  headers['Content-Encoding']=encoding;
  return compressOnce(bytes,encoding,quality);
}

function sendBytes(req,res,{bytes,type,etag,cacheControl}){
  const control=cacheControl||(isVersioned(req)?IMMUTABLE:'no-cache');
  if(notModified(req,res,etag,control))return;
  if(typeof bytes==='function')bytes=bytes();
  const headers={'Content-Type':type,ETag:`"${etag}"`,'Cache-Control':control,Vary:'Accept-Encoding'};
  const body=encodeBody(req,headers,bytes,type);
  headers['Content-Length']=body.length;
  res.writeHead(200,headers);
  res.end(req.method==='HEAD'?undefined:body);
}

// JSON answers from the API: never cached by the browser, compressed when the client allows it.
// Brotli quality 5 keeps compression of a fresh catalog under a few milliseconds.
function sendJson(req,res,status,data){
  const bytes=Buffer.from(JSON.stringify(data));
  const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',Vary:'Accept-Encoding'};
  const body=req?encodeBody(req,headers,bytes,'application/json',5):bytes;
  headers['Content-Length']=body.length;
  res.writeHead(status,headers);
  res.end(req?.method==='HEAD'?undefined:body);
}

// Binary assets are already compressed: stream them with backpressure instead of
// allocating a complete Buffer per request. HEAD and 304 never open the file.
function sendFile(req,res,{file,type,etag,size,cacheControl='no-cache'}){
  if(COMPRESSIBLE.test(type))return sendBytes(req,res,{bytes:()=>fs.readFileSync(file),type,etag,cacheControl});
  if(notModified(req,res,etag,cacheControl))return;
  res.writeHead(200,{'Content-Type':type,ETag:`"${etag}"`,'Cache-Control':cacheControl,Vary:'Accept-Encoding','Content-Length':size});
  if(req.method==='HEAD'){res.end();return;}
  const stream=fs.createReadStream(file);
  res.once('close',()=>stream.destroy());
  stream.once('error',()=>res.destroy());
  stream.pipe(res);
}

module.exports={sendBytes,sendFile,sendJson,pickEncoding,IMMUTABLE};
