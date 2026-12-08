// Local workerd compatibility probe only. Never included in a public deployment.
import {scrypt} from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(scrypt);
export default {async fetch(){
 const start=Date.now();
 try {
  const output=await derive('synthetic-test-password','a'.repeat(32),64,{N:32768,r:8,p:1,maxmem:64*1024*1024});
  return Response.json({supported:true,bytes:output.length,elapsedMs:Date.now()-start});
 } catch(error){return Response.json({supported:false,error:error.message},{status:503});}
}};
