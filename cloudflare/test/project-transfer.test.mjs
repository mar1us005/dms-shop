import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import transfer from '../project-transfer.cjs';

test('Private transfer collector preserves bytes and uses portable relative paths', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'dms-transfer-test-'));
  try {
    fs.mkdirSync(path.join(directory,'src'));
    const bytes = Buffer.from([0,255,128,1]);
    fs.writeFileSync(path.join(directory,'src','sample.cjs'), bytes);
    const [file] = transfer.collectFiles(directory, 'src');
    assert.equal(file.name, 'src/sample.cjs');
    assert.deepEqual(Buffer.from(file.base64,'base64'), bytes);
    assert.equal(file.sha256, transfer.hash(bytes));
    assert.equal(file.bytes, bytes.length);
    assert.ok(transfer.CHUNK*2+1000 < 100000);
  } finally { fs.rmSync(directory,{recursive:true}); }
});

test('Transfer collector rejects runtime secrets instead of silently uploading them', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'dms-transfer-test-'));
  try {
    fs.mkdirSync(path.join(directory,'src'));
    fs.writeFileSync(path.join(directory,'src','.env'), 'SYNTHETIC=value');
    assert.throws(() => transfer.collectFiles(directory,'src'), /not transferable/);
  } finally { fs.rmSync(directory,{recursive:true}); }
});
