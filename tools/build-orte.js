// Ortsverzeichnis karte/orte.txt aus dem npm-Paket all-the-cities (GeoNames, CC BY 4.0). Aufruf: node tools/build-orte.js PFAD-ZUM-PAKET
const c=require(require('path').resolve(process.argv[2]));const fs=require('fs');
const K=new Set('DE AT CH LU LI BE NL PL CZ SK SI HU'.split(' '));const by={};for(const x of c){if(x.population<(K.has(x.country)?1000:5000))continue;(by[x.country]=by[x.country]||[]).push(x)}
let o='';let n=0;for(const k of Object.keys(by).sort()){o+='#'+k+'\n';for(const x of by[k].sort((a,b)=>b.population-a.population)){o+=x.name.replace(/[|\n]/g,' ')+'|'+x.loc.coordinates[1].toFixed(3)+'|'+x.loc.coordinates[0].toFixed(3)+'\n';n++}}
fs.mkdirSync(__dirname+'/../karte',{recursive:true});fs.writeFileSync(__dirname+'/../karte/orte.txt',o);console.log(n,o.length);
