'use strict';
const fs=require('node:fs'),path=require('node:path');
const current=JSON.parse(fs.readFileSync(path.join(__dirname,'generated/current.json')));
const directory=path.resolve(current.directory);
if(!directory.startsWith(path.join(__dirname,'generated')+path.sep))throw Error('Invalid generated directory');
const manifestFile=path.join(directory,'manifest.json');
const manifest=new Set(JSON.parse(fs.readFileSync(manifestFile)));
for(const file of ['admin.html','login.html','login.js','cloud-admin.js','cloud-admin.css','cloud-catalog.js']){
 fs.copyFileSync(path.join(__dirname,'admin',file),path.join(directory,'assets',file));manifest.add('/'+file);
}
// Update the notice only in generated preview HTML; local original is untouched.
for(const file of manifest){if(!file.endsWith('.html'))continue;const dest=path.join(directory,'assets',file.slice(1));const html=fs.readFileSync(dest,'utf8').replace('Conturile, comenzile și administrarea nu sunt disponibile încă.','Comenzile și conturile clienților sunt dezactivate. Administrarea conținutului este disponibilă.');fs.writeFileSync(dest,html);}
fs.writeFileSync(manifestFile,JSON.stringify([...manifest]));
console.log('Cloud admin assets prepared. No cloud data changed.');
