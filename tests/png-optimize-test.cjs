'use strict';
const assert=require('node:assert/strict'),zlib=require('node:zlib'),{optimize,chunk}=require('../scripts/optimize-png.cjs');
const raw=Buffer.alloc(64*65,0),header=Buffer.alloc(13);header.writeUInt32BE(64);header.writeUInt32BE(64,4);header[8]=8;header[9]=0;
const sig=Buffer.from('89504e470d0a1a0a','hex'),meta=chunk('tEXt',Buffer.from('Author\0DMS')),image=Buffer.concat([sig,chunk('IHDR',header),meta,chunk('IDAT',zlib.deflateSync(raw,{level:0})),chunk('IEND',Buffer.alloc(0))]);
const result=optimize(image);assert.ok(result&&result.length<image.length);assert.ok(result.includes(meta),'Preserve metadata bytes');
let offset=8,decoded;while(offset<result.length){const length=result.readUInt32BE(offset);if(result.toString('ascii',offset+4,offset+8)==='IDAT')decoded=zlib.inflateSync(result.subarray(offset+8,offset+8+length));offset+=length+12;}assert.deepEqual(decoded,raw);assert.equal(optimize(result),null,'Do not grow already optimized assets');
const corrupt=Buffer.from(image);corrupt[30]^=1;assert.throws(()=>optimize(corrupt),/CRC/);assert.throws(()=>optimize(Buffer.from('not png')),/Not a PNG/);
const animation=Buffer.concat([sig,chunk('IHDR',header),chunk('acTL',Buffer.alloc(8)),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);assert.equal(optimize(animation),null);
console.log('PASS PNG optimization: exact decoded bytes, metadata preservation, idempotence, CRC checks and APNG exclusion.');
