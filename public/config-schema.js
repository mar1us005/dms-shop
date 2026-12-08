(function(root){const schema={
cpu:{socket:['Socket','text'],integratedGraphics:['Grafică integrată','boolean']},
board:{socket:['Socket','text'],ramType:['Tip memorie','select',['DDR4','DDR5']],formFactor:['Format placă','select',['ATX','Micro-ATX','Mini-ITX','E-ATX']],ramSlots:['Sloturi RAM','number'],maxRam:['Capacitate RAM maximă (GB)','number'],nvmeSlots:['Sloturi M.2 NVMe','number'],sataPorts:['Porturi SATA','number'],cpuCodes:['Coduri CPU verificate pentru BIOS (separate prin virgulă)','list']},
ram:{ramType:['Tip memorie','select',['DDR4','DDR5']],capacity:['Capacitate totală kit (GB)','number'],modules:['Număr module în kit','number']},
gpu:{length:['Lungime placă video (mm)','number'],recommendedPsu:['Putere sursă recomandată de producător (W)','number']},
psu:{wattage:['Putere nominală (W)','number'],formFactor:['Format sursă','select',['ATX','SFX','SFX-L']]},
case:{boardFormats:['Formate plăci acceptate (ex.: ATX, Micro-ATX)','list'],maxGpuLength:['Lungime GPU maximă (mm)','number'],maxCoolerHeight:['Înălțime cooler maximă (mm)','number'],psuFormats:['Formate sursă acceptate (ex.: ATX, SFX)','list']},
cooler:{sockets:['Socket-uri acceptate (ex.: AM5, AM4)','list'],height:['Înălțime cooler cu aer (mm)','number']},
ssd:{capacity:['Capacitate stocare (GB)','number'],interface:['Interfață stocare','select',['NVMe','SATA']]}
};root.ConfigSchema=schema;if(typeof module!=='undefined')module.exports=schema;})(typeof window!=='undefined'?window:globalThis);
