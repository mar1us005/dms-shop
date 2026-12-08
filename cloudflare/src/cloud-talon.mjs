import XLSX from '../../public/vendor/xlsx.full.min.js';
import original from '../../src/talon.cjs';
import template from '../generated/talon-template.mjs';
import { Buffer } from 'node:buffer';

// Fill the same warranty template without requiring a Windows/Excel process.
function generate(order,catalog){
  const payload=original.buildPayload(order,catalog);
  const book=XLSX.read(template,{type:'base64',cellStyles:true});
  const sheet=book.Sheets[book.SheetNames[0]],delta=Math.max(1,payload.lines.length)-4;
  const moved={};
  for(const [address,cell] of Object.entries(sheet)){
    if(address.startsWith('!'))continue;
    const point=XLSX.utils.decode_cell(address);
    if(point.r>=14&&point.r<=17)continue;
    if(point.r>=18)point.r+=delta;
    moved[XLSX.utils.encode_cell(point)]={...cell};
  }
  for(const key of Object.keys(sheet))if(!key.startsWith('!'))delete sheet[key];
  Object.assign(sheet,moved);
  sheet['!merges']=(sheet['!merges']||[]).filter(m=>m.e.r<14||m.s.r>17).map(m=>({s:{...m.s,r:m.s.r>=18?m.s.r+delta:m.s.r},e:{...m.e,r:m.e.r>=18?m.e.r+delta:m.e.r}}));
  const range=XLSX.utils.decode_range(sheet['!ref']);range.e.r+=delta;sheet['!ref']=XLSX.utils.encode_range(range);
  const put=(address,value)=>{sheet[address]={t:typeof value==='number'?'n':'s',v:value};};
  put('B10',payload.nr);put('B11',payload.date);put('H14','Nr. serie');
  payload.lines.forEach((line,i)=>[line.code,line.name,line.unit,line.qty,line.sum,line.luni,line.serial].forEach((v,j)=>put(XLSX.utils.encode_cell({r:14+i,c:1+j}),v)));
  for(const [address,cell] of Object.entries(sheet))if(typeof cell.v==='string'&&cell.v.includes('Total Pret Special'))put('H'+(XLSX.utils.decode_cell(address).r+1),payload.total);
  sheet['!rows']=Array.from({length:range.e.r+1},(_,i)=>({hpt:i>=14&&i<14+payload.lines.length?Math.max(37.5,15*((payload.lines[i-14]?.serial.match(/\n/g)||[]).length+1)):undefined}));
  return Buffer.from(XLSX.write(book,{bookType:'biff8',type:'array'}));
}
export default {...original,generate};
