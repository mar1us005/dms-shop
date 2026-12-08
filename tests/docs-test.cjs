'use strict';
const assert=require('node:assert/strict'),{run,checkDocument}=require('../scripts/check-docs.cjs'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const root=path.resolve(__dirname,'..');assert.ok(run(root).documents>=10);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dms-docs-'));
try{fs.writeFileSync(path.join(dir,'ok.md'),'# Title\n[Valid](target.md#details)\n[External](https://example.test/)\n![Historical](missing.png)');fs.writeFileSync(path.join(dir,'target.md'),'# Target');assert.deepEqual(checkDocument(dir,'ok.md'),[]);fs.writeFileSync(path.join(dir,'bad.md'),'[Missing](absent.md)\n[Outside](../escape.md)');assert.equal(checkDocument(dir,'bad.md').length,3);}finally{assert.ok(dir.startsWith(path.resolve(os.tmpdir())+path.sep+'dms-docs-'));fs.rmSync(dir,{recursive:true,force:true});}
console.log('PASS docs: current Markdown graph, missing link/title checks and historical evidence exclusions.');
