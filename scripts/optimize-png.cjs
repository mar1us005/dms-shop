'use strict';
// Recompresses only PNG's lossless DEFLATE stream. Pixels, filters and metadata
// chunks stay byte-identical after decoding. Dry-run unless --apply is explicit.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const signature=Buffer.from('89504e470d0a1a0a','hex');
function crc32(bytes){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function chunk(type,data){const b=Buffer.alloc(data.length+12);b.writeUInt32BE(data.length);b.write(type,4,4,'ascii');data.copy(b,8);b.writeUInt32BE(crc32(b.subarray(4,b.length-4)),b.length-4);return b;}
function optimize(bytes){
 if(!bytes.subarray(0,8).equals(signature))throw Error('Not a PNG');
 const chunks=[];let offset=8;
 while(offset<bytes.length){const length=bytes.readUInt32BE(offset);if(offset+12+length>bytes.length)throw Error('Truncated PNG');const block=bytes.subarray(offset,offset+12+length),type=block.toString('ascii',4,8);if(crc32(block.subarray(4,block.length-4))!==block.readUInt32BE(block.length-4))throw Error('Invalid PNG CRC');chunks.push({type,block,data:block.subarray(8,8+length)});offset+=block.length;}
 if(chunks.at(-1)?.type!=='IEND'||chunks.some(c=>c.type==='acTL'))return null;
 const ids=chunks.map((c,i)=>c.type==='IDAT'?i:-1).filter(i=>i>=0);if(!ids.length||ids.at(-1)-ids[0]+1!==ids.length)return null;
 const original=Buffer.concat(ids.map(i=>chunks[i].data)),raw=zlib.inflateSync(original,{maxOutputLength:128*1024*1024});
 let packed=original;for(const strategy of [zlib.constants.Z_DEFAULT_STRATEGY,zlib.constants.Z_FILTERED]){const candidate=zlib.deflateSync(raw,{level:9,memLevel:9,strategy});if(candidate.length<packed.length)packed=candidate;}
 if(!zlib.inflateSync(packed,{maxOutputLength:128*1024*1024}).equals(raw))throw Error('Decoded PNG changed');
 const result=Buffer.concat([signature,...chunks.flatMap((c,i)=>c.type!=='IDAT'?[c.block]:i===ids[0]?[chunk('IDAT',packed)]:[])]);
 return result.length+128<bytes.length?result:null;
}
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function main(args){
 const root=path.resolve(__dirname,'..'),publicRoot=path.join(root,'public'),apply=args.includes('--apply'),backupArg=args.indexOf('--backup-root'),backup=backupArg>=0?path.resolve(args[backupArg+1]||''):null;
 if(apply&&(!backup||!path.isAbsolute(args[backupArg+1]||'')||!path.relative(root,backup).startsWith('..'+path.sep)))throw Error('Apply requires an absolute --backup-root outside the workspace');
 const files=[];function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){if(e.isSymbolicLink())continue;const p=path.join(dir,e.name);if(e.isDirectory())walk(p);else if(e.name.endsWith('.png'))files.push(p);}}walk(publicRoot);
 const changes=[],errors=[],skipped=[];let saved=0;
 for(const file of files.sort()){try{const before=fs.readFileSync(file);if(!before.subarray(0,8).equals(signature)){skipped.push({path:path.relative(root,file),reason:'Legacy filename is not PNG-encoded; left unchanged'});continue;}const after=optimize(before);if(!after)continue;const relative=path.relative(root,file),record={path:relative.replaceAll('\\','/'),before:before.length,after:after.length,beforeSha256:hash(before),afterSha256:hash(after)};
  if(apply){const original=path.join(backup,relative);if(fs.existsSync(original))throw Error('Backup already exists: '+record.path);fs.mkdirSync(path.dirname(original),{recursive:true});fs.copyFileSync(file,original,fs.constants.COPYFILE_EXCL);if(hash(fs.readFileSync(original))!==record.beforeSha256)throw Error('Backup verification failed');const temp=file+'.optimize-'+crypto.randomUUID()+'.tmp';fs.writeFileSync(temp,after,{flag:'wx'});fs.renameSync(temp,file);if(hash(fs.readFileSync(file))!==record.afterSha256)throw Error('Output verification failed');}
  changes.push(record);saved+=before.length-after.length;if(apply)fs.writeFileSync(path.join(backup,'manifest.json'),JSON.stringify({date:new Date().toISOString(),mode:'lossless-png',changes},null,2));
 }catch(e){errors.push({path:path.relative(root,file),error:e.message});}}
 console.log(JSON.stringify({mode:apply?'applied':'dry-run',scanned:files.length,optimized:changes.length,bytesSaved:saved,backup:apply?backup:null,changes,skipped,errors},null,2));if(errors.length)process.exitCode=1;
}
if(require.main===module)try{main(process.argv.slice(2));}catch(e){console.error(e.message);process.exitCode=1;}
module.exports={optimize,chunk,crc32};
