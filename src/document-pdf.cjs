'use strict';
const path=require('node:path');
const PDFDocument=require('pdfkit');
const FONT=path.join(__dirname,'../public/assets/fonts/inter-document-regular.ttf');
const BOLD=path.join(__dirname,'../public/assets/fonts/inter-document-bold.ttf');
const LOGO=path.join(__dirname,'../public/assets/brand/dms-logo.png');
const RED='#b22543',INK='#24232f',MUTED='#666778',GRAY='#f4f4f6',PINK='#fbecef';
// Explicit page layout: no row or legal note can run below the printable area.
module.exports=function render(m){
 return new Promise((resolve,reject)=>{
  const doc=new PDFDocument({size:'A4',margin:0,bufferPages:true,font:FONT,info:{Title:`${m.title} ${m.id}`,Author:m.seller.company}});
  doc.registerFont('Body',FONT);doc.registerFont('Bold',BOLD);
  const chunks=[];doc.on('data',c=>chunks.push(c));doc.on('error',reject);doc.on('end',()=>resolve(Buffer.concat(chunks)));
  const left=42,width=511,bottom=770;let y=42;
  function text(t,x,top,w,size=9,color=INK){doc.font(size>=16?'Bold':'Body').fontSize(size).fillColor(color).text(String(t??''),x,top,{width:w,lineBreak:false});}
  function wrap(value,w,size=9){
   doc.font('Body').fontSize(size);const result=[];
   for(const paragraph of String(value??'').split('\n')){
    let line='';for(const word of paragraph.split(/\s+/)){
     const candidate=line?line+' '+word:word;
     if(doc.widthOfString(candidate)<=w){line=candidate;continue;}
     if(line){result.push(line);line='';}
     for(const ch of word){if(line&&doc.widthOfString(line+ch)>w){result.push(line);line='';}line+=ch;}
    }result.push(line);
   }return result;
  }
  function box(x,top,w,h,color=GRAY){doc.roundedRect(x,top,w,h,9).fill(color);}
  function lines(list,x,top,w,size=9,color=INK,step=13){list.forEach((s,i)=>text(s,x,top+i*step,w,size,color));}
  function next(){doc.addPage();y=42;text(`${m.seller.brand||'DMS'} / ${m.title}`,left,y,360,11,RED);text(m.id,430,y,123,9,MUTED);y+=32;}
  function ensure(h){if(y+h>bottom)next();}
  const s=m.seller;
  doc.image(LOGO,left,y,{fit:[118,59]});
  lines(wrap(`Brand al ${s.company}`,140,8),left,y+65,140,8,MUTED,11);
  const sellerLines=wrap(`${s.company}\nIDNO: ${s.idno||'—'}${s.vat?' • TVA: '+s.vat:''}\nAdresa juridică: ${s.legalAddress||'—'}\nOficiu: ${s.showroom||'—'}\n${s.phone||''} • ${s.email||''}${s.secondaryEmail?'\n'+s.secondaryEmail:''}`,331,8);
  lines(sellerLines,222,y,331,8,INK,12);y+=Math.max(80,sellerLines.length*12+12);
  doc.moveTo(left,y).lineTo(553,y).lineWidth(.6).strokeColor('#dedee5').stroke();y+=22;
  box(left,y,42,42,PINK);
  doc.save().strokeColor(RED).lineWidth(1.8);
  if(m.warranty){doc.moveTo(left+12,y+22).lineTo(left+19,y+29).lineTo(left+31,y+14).stroke();}
  else{doc.roundedRect(left+13,y+10,17,23,2).stroke();for(const k of [16,21,26])doc.moveTo(left+17,y+k).lineTo(left+26,y+k).stroke();}
  doc.restore();
  text(m.title,left+56,y,455,24);text(`Nr. ${m.id} • ${m.date}`,left+56,y+32,455,9,MUTED);y+=62;
  const factLines=wrap(m.facts.map(([k,v])=>`${k}: ${v}`).join('\n'),width-28,9);
  box(left,y,width,factLines.length*13+26);lines(factLines,left+14,y+13,width-28);y+=factLines.length*13+44;
  const widths=m.warranty?[64,181,34,132,100]:[64,211,34,99,103];
  function tableHead(){ensure(38);box(left,y,width,34);let x=left;m.headers.forEach((v,i)=>{lines(wrap(v,widths[i]-14,8),x+7,y+7,widths[i]-14,8,MUTED,11);x+=widths[i];});y+=34;}
  tableHead();
  for(const row of m.rows){
   const cells=row.map((v,i)=>wrap(v,widths[i]-14,8.5));let offset=0,total=Math.max(...cells.map(c=>c.length));
   const fullHeight=total*12+16;
   if(y+fullHeight>bottom&&fullHeight<=bottom-108){next();tableHead();}
   while(offset<total){
    if(y+32>bottom){next();tableHead();}
    const count=Math.min(total-offset,Math.floor((bottom-y-16)/12));
    const h=count*12+16;let x=left;
    cells.forEach((cell,i)=>{lines(cell.slice(offset,offset+count),x+7,y+8,widths[i]-14,8.5,INK,12);x+=widths[i];});
    y+=h;doc.moveTo(left,y).lineTo(553,y).lineWidth(.5).strokeColor('#e5e5eb').stroke();offset+=count;
   }
  }
  if(!m.rows.length){text('Fără produse',left+8,y+10,width-16);y+=34;}
  if(!m.warranty){
   const extra=wrap([m.promotion,`Livrare: ${m.deliveryFee} MDL`].filter(Boolean).join('\n'),width,8);
   ensure(extra.length*12+66);y+=10;lines(extra,left,y,width,8,MUTED,12);y+=extra.length*12+10;
   box(300,y,253,44,PINK);text('TOTAL',314,y+15,60,10,RED);text(`${m.total} MDL`,375,y+12,166,16,INK);y+=58;
  }else y+=18;
  // Paired rounded cards match Modern DMS; unusually long notes flow to their own rows.
  for(let i=0;i<m.blocks.length;){
   const pair=m.blocks.slice(i,i+2),w=248,gap=15;
   const prepared=pair.map(([title,body])=>({title,ls:wrap(body,w-28,8.5)}));
   let offset=0,n=Math.max(...prepared.map(p=>p.ls.length));
   while(offset<n){
    ensure(82);const count=Math.min(n-offset,Math.floor((bottom-y-50)/12));const h=count*12+46;
    prepared.forEach((p,j)=>{const x=left+j*(w+gap);box(x,y,w,h,m.warranty&&i+j===2?PINK:GRAY);text(p.title+(offset?' (continuare)':''),x+14,y+12,w-28,9,RED);lines(p.ls.slice(offset,offset+count),x+14,y+32,w-28,8.5,INK,12);});
    y+=h+14;offset+=count;
   }i+=2;
  }
  const range=doc.bufferedPageRange();for(let i=0;i<range.count;i++){doc.switchToPage(i);doc.moveTo(left,792).lineTo(553,792).strokeColor('#dedee5').stroke();text(`${s.company} • ${m.id}`,left,801,420,8,MUTED);text(`${i+1} / ${range.count}`,510,801,43,8,MUTED);}
  doc.end();
 });
};
