import { Buffer } from 'node:buffer';

const binding=value=>ArrayBuffer.isView(value)?value.buffer.slice(value.byteOffset,value.byteOffset+value.byteLength):value;
const row=value=>Object.fromEntries(Object.entries(value).map(([key,v])=>[key,v instanceof ArrayBuffer?Buffer.from(v):v]));

// The entire HTTP handler runs in one real storage.transaction, under an
// exclusive object request gate. Legacy BEGIN/COMMIT delimit the business
// operation, while ROLLBACK aborts that real request transaction. Responses are
// buffered until it has committed. Nothing confirms a stock/order write early.
export class SyncSqlite {
  constructor(storage){this.storage=storage;this.active=false;this.rollback=false;this.maxBlobBytes=1800000;}
  get isTransaction(){return this.active;}
  reset(){this.active=false;this.rollback=false;}
  exec(sql){
    const command=sql.trim().replace(/;$/,'').toUpperCase();
    if(command==='BEGIN'||command==='BEGIN IMMEDIATE'){if(this.active)throw Error('Nested business transaction');this.active=true;return;}
    if(command==='COMMIT'){this.active=false;return;}
    if(command==='ROLLBACK'){this.active=false;this.rollback=true;return;}
    sql=sql.replace(/PRAGMA\s+journal_mode\s*=\s*WAL\s*;?/ig,'');
    if(sql.trim())this.storage.sql.exec(sql).toArray();
  }
  prepare(sql){
    const execute=args=>this.storage.sql.exec(sql,...args.map(binding));
    return {
      get:(...args)=>execute(args).toArray().map(row)[0],
      all:(...args)=>execute(args).toArray().map(row),
      iterate:(...args)=>execute(args).toArray().map(row)[Symbol.iterator](),
      run:(...args)=>{
        for(const value of args)if(ArrayBuffer.isView(value)&&value.byteLength>this.maxBlobBytes)throw Error('Fișierul depășește limita de 1,8 MB. Optimizează imaginea înainte de încărcare.');
        execute(args).toArray();
        const info=this.storage.sql.exec('SELECT changes() AS changes,last_insert_rowid() AS lastInsertRowid').toArray()[0];
        return info;
      },
    };
  }
  close(){}
}
