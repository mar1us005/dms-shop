window.DMSImage=(()=>{
const INPUT_TYPES=/^image\/(png|jpeg|webp)$/i,INPUT_NAMES=/\.(png|jpe?g|webp)$/i,MAX_INPUT=25*1024*1024;

function accepts(file){return INPUT_TYPES.test(file.type)||INPUT_NAMES.test(file.name||'');}

async function optimize(file,{maxSide=1200,quality=.85,background='#ffffff',keepUnder=350*1024}={}){
  const label=file.name||'Fișier';
  if(!accepts(file))throw Error(`${label}: doar PNG, JPEG sau WebP.`);
  if(file.size>MAX_INPUT)throw Error(`${label}: depășește 25 MB.`);
  let bitmap;
  try{bitmap=await createImageBitmap(file);}catch{throw Error(`${label}: imagine invalidă.`);}
  try{
    if(bitmap.width>12000||bitmap.height>12000)throw Error(`${label}: maximum 12000 px pe latură.`);
    const scale=Math.min(1,maxSide/Math.max(bitmap.width,bitmap.height));
    if(scale===1&&/jpe?g$/i.test(file.type)&&file.size<=keepUnder)return file;
    const width=Math.round(bitmap.width*scale),height=Math.round(bitmap.height*scale);
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=background;
    ctx.fillRect(0,0,width,height);
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(bitmap,0,0,width,height);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
    if(!blob)throw Error(`${label}: conversia a eșuat.`);
    return new File([blob],(label.replace(/\.[^.]+$/,'')||'imagine')+'.jpg',{type:'image/jpeg'});
  }finally{bitmap.close();}
}

return{accepts,optimize};
})();
