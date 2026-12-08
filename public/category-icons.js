(()=>{
const pack=[
  {id:'cpu',label:'Procesor',path:'<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4"/>'},
  {id:'gpu',label:'Placă video',path:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="9" cy="12" r="2.5"/><circle cx="16" cy="12" r="2.5"/>'},
  {id:'board',label:'Placă de bază',path:'<rect x="4" y="3" width="16" height="18" rx="1"/><rect x="7" y="6" width="6" height="6"/><path d="M7 15h10M7 18h10"/>'},
  {id:'ram',label:'Memorie',path:'<rect x="2" y="7" width="20" height="10" rx="1"/><path d="M5 10v4m4-4v4m4-4v4m4-4v4"/>'},
  {id:'ssd',label:'Stocare',path:'<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="11" r="3"/>'},
  {id:'psu',label:'Sursă',path:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="10" cy="12" r="3"/><path d="M17 9v4"/>'},
  {id:'case',label:'Carcasă',path:'<rect x="6" y="2" width="12" height="20" rx="2"/><circle cx="12" cy="9" r="2.5"/><circle cx="12" cy="16" r="2"/>'},
  {id:'case-tower',label:'Carcasă tower',path:'<rect x="7" y="2" width="10" height="20" rx="1.5"/><path d="M9 5h6M9 8h6M9 11h4"/><circle cx="12" cy="17" r="2"/><path d="M10 20h4"/>'},
  {id:'case-mini',label:'Carcasă mini',path:'<rect x="5" y="6" width="14" height="12" rx="2"/><path d="M7 9h4M7 12h6"/><circle cx="15" cy="14" r="1.5"/><path d="M8 18h8"/>'},
  {id:'case-mesh',label:'Carcasă mesh',path:'<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M8 5h8M8 8h8M8 11h8M8 14h8"/><circle cx="12" cy="18" r="1.5"/>'},
  {id:'case-open',label:'Carcasă open',path:'<path d="M7 3h10v18H7"/><path d="M7 3 4 6v14l3 2M17 3l3 3v14l-3 2"/><rect x="9" y="7" width="6" height="5" rx="1"/><path d="M9 15h6"/>'},
  {id:'case-side',label:'Carcasă geam',path:'<rect x="5" y="3" width="14" height="18" rx="2"/><rect x="8" y="6" width="8" height="10" rx="1"/><circle cx="12" cy="18" r="1.2"/><path d="M7 6h1M16 6h1"/>'},
  {id:'cooler',label:'Răcire',path:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="12" cy="12" r="5"/><path d="m8 8 8 8m0-8-8 8"/>'},
  {id:'cooler-aio',label:'Cooler AIO',path:'<rect x="3" y="4" width="10" height="16" rx="1.5"/><circle cx="8" cy="12" r="3"/><path d="M13 8h5v8h-5M16 6v2m0 10v2"/>'},
  {id:'cooler-air',label:'Cooler aer',path:'<path d="M12 3v4M8.5 5.5 11 8M15.5 5.5 13 8"/><rect x="7" y="8" width="10" height="9" rx="1"/><path d="M9 11h6M9 14h6M8 20h8"/>'},
  {id:'monitor',label:'Monitor',path:'<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M12 17v3m-5 0h10"/>'},
  {id:'monitor-wide',label:'Monitor ultrawide',path:'<rect x="1" y="6" width="22" height="10" rx="2"/><path d="M12 16v3m-4 0h8"/>'},
  {id:'monitor-curved',label:'Monitor curbat',path:'<path d="M3 6c2 2 6 3 9 3s7-1 9-3v10c-2-2-6-3-9-3s-7 1-9 3Z"/><path d="M12 16v3m-4 0h8"/>'},
  {id:'peripheral',label:'Tastatură',path:'<rect x="2" y="7" width="20" height="10" rx="2"/><path d="M6 10h1m3 0h1m3 0h1M7 14h10"/>'},
  {id:'keyboard-full',label:'Tastatură full',path:'<rect x="1.5" y="7" width="21" height="10" rx="2"/><path d="M4 10h1m2.2 0h1m2.2 0h1m2.2 0h1m2.2 0h1M4 13.5h14"/>'},
  {id:'keyboard-tkl',label:'Tastatură TKL',path:'<rect x="3" y="7" width="18" height="10" rx="2"/><path d="M5.5 10h1m2 0h1m2 0h1m2 0h1M6 13.5h10"/>'},
  {id:'keyboard-compact',label:'Tastatură 60%',path:'<rect x="4" y="8" width="16" height="8" rx="2"/><path d="M6 11h1m2 0h1m2 0h1m2 0h1M7 14h8"/>'},
  {id:'keyboard-numpad',label:'Numpad',path:'<rect x="7" y="4" width="10" height="16" rx="2"/><path d="M9.5 7h1m3 0h1M9.5 10.5h1m3 0h1M9.5 14h1m3 0h1M9.5 17h5"/>'},
  {id:'mouse',label:'Mouse',path:'<path d="M12 3a6 6 0 0 0-6 6v5a6 6 0 0 0 12 0V9a6 6 0 0 0-6-6Z"/><path d="M12 3v7"/>'},
  {id:'mouse-gaming',label:'Mouse gaming',path:'<path d="M12 2.5c-3.5 0-5.5 2.8-5.5 6.2v6.1c0 3.2 2.2 5.2 5.5 5.2s5.5-2 5.5-5.2V8.7c0-3.4-2-6.2-5.5-6.2Z"/><path d="M12 2.5v7M7.2 11h1.6M7.2 14h1.6"/>'},
  {id:'mouse-wireless',label:'Mouse wireless',path:'<path d="M12 4a5.5 5.5 0 0 0-5.5 5.5v5A5.5 5.5 0 0 0 12 20a5.5 5.5 0 0 0 5.5-5.5v-5A5.5 5.5 0 0 0 12 4Z"/><path d="M12 4v6M15.5 3.2c1.2.8 2 2 2 3.3M17.8 2c1.5 1.1 2.4 2.7 2.4 4.5"/>'},
  {id:'mouse-ergonomic',label:'Mouse vertical',path:'<path d="M10 4c-3 1-4.5 4-4 8 .4 3.2 2.5 6 5.5 7 2.2.7 4.2-.2 5-2.2.9-2.2.2-5.2-1.8-8.2C12.8 6 11.4 4.5 10 4Z"/><path d="M10 4c1.2 2 2 4.5 2 7"/>'},
  {id:'headset',label:'Căști',path:'<path d="M4 13a8 8 0 0 1 16 0"/><rect x="3" y="13" width="4" height="7" rx="1"/><rect x="17" y="13" width="4" height="7" rx="1"/>'},
  {id:'headset-mic',label:'Headset mic',path:'<path d="M4 13a8 8 0 0 1 16 0"/><rect x="3" y="13" width="4" height="7" rx="1"/><rect x="17" y="13" width="4" height="7" rx="1"/><path d="M7 18c2 2 5 3 8 2"/>'},
  {id:'earbuds',label:'Căști in-ear',path:'<path d="M7 8a3 3 0 0 1 3 3v2a3 3 0 0 1-6 0v-1"/><path d="M17 8a3 3 0 0 0-3 3v2a3 3 0 0 0 6 0v-1"/><path d="M10 11h4"/>'},
  {id:'cable',label:'Cablu',path:'<path d="M8 3v5m5-5v5M6 8h9v4a4.5 4.5 0 0 1-9 0ZM10.5 17v2a3 3 0 0 0 6 0v-3"/>'},
  {id:'printer',label:'Imprimantă',path:'<rect x="6" y="3" width="12" height="6"/><path d="M6 9H4a2 2 0 0 0-2 2v4h4m12-6h2a2 2 0 0 1 2 2v4h-4"/><rect x="6" y="13" width="12" height="8"/>'},
  {id:'network',label:'Rețea',path:'<circle cx="12" cy="12" r="2"/><path d="M5 8a9 9 0 0 1 14 0M7.5 10.5a5.5 5.5 0 0 1 9 0M16.5 13.5a5.5 5.5 0 0 1-9 0M19 16a9 9 0 0 1-14 0"/>'},
  {id:'router',label:'Router',path:'<rect x="3" y="10" width="18" height="8" rx="2"/><path d="M7 10V8m5 2V6m5 4V8M8 14h.01M12 14h.01M16 14h.01"/>'},
  {id:'laptop',label:'Laptop',path:'<rect x="4" y="4" width="16" height="11" rx="1.5"/><path d="M2 18h20"/>'},
  {id:'audio',label:'Audio',path:'<path d="M4 10v4a2 2 0 0 0 2 2h1v-8H6a2 2 0 0 0-2 2Zm14 0v4a2 2 0 0 1-2 2h-1v-8h1a2 2 0 0 1 2 2Z"/><path d="M9 19a4 4 0 0 0 6 0"/>'},
  {id:'phone',label:'Telefon',path:'<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>'},
  {id:'speaker',label:'Boxă',path:'<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="9" r="2"/><circle cx="12" cy="16" r="3"/>'},
  {id:'camera',label:'Cameră',path:'<path d="M4 8h3l2-2h6l2 2h3v10H4Z"/><circle cx="12" cy="13" r="3"/>'},
  {id:'webcam',label:'Webcam',path:'<circle cx="12" cy="10" r="5"/><circle cx="12" cy="10" r="2"/><path d="M8 15v3h8v-3M10 21h4"/>'},
  {id:'tablet',label:'Tabletă',path:'<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M11 18h2"/>'},
  {id:'tv',label:'Televizor',path:'<rect x="2" y="5" width="20" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>'},
  {id:'server',label:'Server',path:'<rect x="3" y="3" width="18" height="6" rx="1"/><rect x="3" y="15" width="18" height="6" rx="1"/><path d="M7 6h.01M7 18h.01"/>'},
  {id:'usb',label:'USB',path:'<path d="M12 3v10"/><circle cx="12" cy="16" r="3"/><path d="M8 7h8M9 5v4m6-4v4"/>'},
  {id:'battery',label:'Baterie',path:'<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M19 10h2v4h-2M7 12h4"/>'},
  {id:'plug',label:'Priză',path:'<path d="M8 3v6m8-6v6M6 9h12v3a6 6 0 0 1-12 0Z"/><path d="M12 18v3"/>'},
  {id:'hdd',label:'Hard disk',path:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8" cy="12" r="2"/><path d="M14 10h5M14 14h5"/>'},
  {id:'gamepad',label:'Controller',path:'<rect x="2" y="8" width="20" height="8" rx="4"/><path d="M7 10v4M5 12h4M16 11h.01M18 13h.01"/>'},
  {id:'gamepad-pro',label:'Controller pro',path:'<path d="M7 8h10c3 0 5 2.5 4.5 5.5S18 19 15 19h-1l-2-2h-2l-2 2H7c-3 0-5.5-2.5-6-5.5S4 8 7 8Z"/><path d="M8 11v3M6.5 12.5h3M15.5 11.5h.01M17.5 13.5h.01"/>'},
  {id:'mic',label:'Microfon',path:'<rect x="9" y="3" width="6" height="10" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"/>'},
  {id:'stream-deck',label:'Macro pad',path:'<rect x="4" y="5" width="16" height="14" rx="2"/><rect x="6" y="7" width="3" height="3" rx=".5"/><rect x="10.5" y="7" width="3" height="3" rx=".5"/><rect x="15" y="7" width="3" height="3" rx=".5"/><rect x="6" y="12" width="3" height="3" rx=".5"/><rect x="10.5" y="12" width="3" height="3" rx=".5"/><rect x="15" y="12" width="3" height="3" rx=".5"/>'},
  {id:'watch',label:'Ceas',path:'<circle cx="12" cy="12" r="5"/><path d="M9 3h6l-1 3H10Zm0 15h6l-1 3H10Z"/><path d="M12 10v2l2 1"/>'},
  {id:'disc',label:'Disc',path:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 4v3"/>'},
  {id:'tool',label:'Scule',path:'<path d="M14 6a3 3 0 0 0-4 4L4 16l4 4 6-6a3 3 0 0 0 4-4l-3 3-2-2Z"/>'},
  {id:'box',label:'Cutie',path:'<path d="M3 8 12 4l9 4-9 4Z"/><path d="M3 8v8l9 4 9-4V8M12 12v8"/>'},
  {id:'gift',label:'Cadou',path:'<rect x="4" y="10" width="16" height="10" rx="1"/><path d="M4 14h16M12 10v10M12 10c-2 0-4-2-3-3s3 1 3 3 2-4 3-3-1 3-3 3"/>'},
  {id:'bag',label:'Geantă',path:'<path d="M6 8h12l-1 12H7Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'},
  {id:'star',label:'Stea',path:'<path d="m12 3 2.2 4.6 5 .7-3.6 3.5.9 5L12 14.8 7.5 16.8l.9-5L4.8 8.3l5-.7Z"/>'},
  {id:'shield',label:'Protecție',path:'<path d="M12 3 5 6v6c0 4 3 6.5 7 8 4-1.5 7-4 7-8V6Z"/>'},
  {id:'home',label:'Casă',path:'<path d="M4 11 12 4l8 7"/><path d="M7 10v9h10v-9"/>'},
  {id:'cart',label:'Coș',path:'<circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/><path d="M3 5h2l2 10h11l2-7H7"/>'},
  {id:'generic',label:'General',path:'<rect x="4" y="4" width="16" height="16" rx="3"/>'}
];
const byId=new Map(pack.map(item=>[item.id,item]));
function resolve(id){
  return byId.get(id)||byId.get('generic');
}
function svg(id,size){
  const item=resolve(id);
  const n=size||24;
  return `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">${item.path}</svg>`;
}
function html(id,className){
  return `<span class="${className||'popular-icon'}" aria-hidden="true">${svg(id,22)}</span>`;
}
window.CategoryIcons={pack,ids:pack.map(item=>item.id),resolve,svg,html};
})();
