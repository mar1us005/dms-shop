/* SheetJS este păstrat local; fișierele sunt procesate în acest worker. */
importScripts('/vendor/xlsx.full.min.js');
let workbook;
onmessage=event=>{const {id,action,buffer,sheet}=event.data;try{
if(action==='open'){workbook=XLSX.read(buffer,{type:'array',cellFormula:true,cellNF:true,cellText:true});if(!workbook.SheetNames.length||workbook.SheetNames.length>100)throw Error('Fișierul trebuie să conțină între 1 și 100 de foi.');postMessage({id,sheets:workbook.SheetNames});return;}
if(!workbook||!workbook.Sheets[sheet])throw Error('Foaia de calcul nu există.');const ws=workbook.Sheets[sheet];if(!ws['!ref'])throw Error('Foaia de calcul este goală.');const range=XLSX.utils.decode_range(ws['!ref']);if(range.e.r>20000||range.e.c>199)throw Error('Foaia depășește limita de 20.000 rânduri de date sau 200 de coloane. Elimină rândurile/coloanele goale formatate în exces.');
const rows=[],rawRows=[];for(let r=0;r<=range.e.r;r++){const row=[],raw=[];for(let c=0;c<=range.e.c;c++){const cell=ws[XLSX.utils.encode_cell({r,c})];let display='',value='';if(cell){if(cell.f)display=value='#FORMULĂ';else if(cell.t==='e'||cell.t==='b'||cell.t==='d'||(cell.z&&XLSX.SSF.is_date(cell.z)))display=value='#TIP INVALID';else{display=cell.w??String(cell.v??'');value=String(cell.v??'');}}row.push(display);raw.push(value);}rows.push(row);rawRows.push(raw);}
while(rows.length&&rows.at(-1).every(v=>!v.trim())){rows.pop();rawRows.pop();}
if(rows.length<2)throw Error('Foaia trebuie să conțină antet pe primul rând și cel puțin un produs.');
let last=0;for(const row of rows)for(let i=0;i<row.length;i++)if(String(row[i]||'').trim())last=Math.max(last,i);
for(const row of rows)row.length=last+1;for(const row of rawRows)row.length=last+1;
if(action==='grid'){postMessage({id,rows,rawRows});return;}
if(!rows[0].length||rows[0].some(v=>!v.trim())||new Set(rows[0].map(v=>v.trim())).size!==rows[0].length)throw Error('Antetele de pe primul rând trebuie să fie completate și unice.');
postMessage({id,rows,rawRows});
}catch(error){postMessage({id,error:'Excel: '+error.message});}};
