// Fachwortliste und Belegauswertung: node tests/begriffe.test.js
const vm=require('vm'),fs=require('fs'),path=require('path'),W=path.join(__dirname,'..');global.window=global;global.crypto=global.crypto||require('crypto').webcrypto;for(const f of['begriffe.js','lesen.js'])vm.runInThisContext(require('./wo').lies(f),{filename:f});
let n=0,x=0;const ok=(b,t)=>{n++;if(!b){x++;console.log('FALSCH',t)}},B=IMSBegriffe,L=IMSLesen;
const e=(t,own)=>B.ersetze(t,own).t;ok(e('Replaced the Röntgenröhre and two Detektoren.')==='Replaced the X-ray tube and two detectors.','Mehrzahl');ok(e('Kühlung ok')==='Cooling ok','Satzanfang');ok(e('Schaltschranktür')==='Schaltschranktür','nur ganze Wörter');ok(e('Bürste neu',[['Bürste','brush']])==='Brush neu','eigenes Wort');ok(e('Detektor',[['Detektor','sensor']])==='Sensor','eigenes geht vor');ok(B.finde('Messbügel und Messbügel').length===1,'einmal melden');ok(new Set(B.FACH.map(q=>q[0].toLowerCase())).size===B.FACH.length,'doppelte Fachwörter');for(const k in B.HILFE)ok(B.HILFE[k].length===3&&B.HILFE[k].every(Boolean),'Hilfe '+k);
const b=t=>L.beleg(t,'2026-12-23');for(const[t,s,d,w]of[['HOTEL X\nDatum 03.12.2026\nZwischensumme 305,70\nGesamtbetrag EUR 305,70\nMwSt 7% 17,47',305.7,'2026-12-03','EUR'],['Rest.\nZu zahlen 36,20\nBar gegeben 50,00\nRückgeld 13,80',36.2,'',''],['Hotel\n1.234,50 €\nSumme 1.234,50 €',1234.5,'','EUR'],['Taxi\nTotal\n34,50\n02/12/26',34.5,'2026-12-02',''],['Shell\n07:13 2026-12-01\nTOTAL 69.46 CHF',69.46,'2026-12-01','CHF'],['nichts',null,'','']]){const o=b(t);ok(o.b===s&&o.d===d&&o.w===w,JSON.stringify([t,o.b,o.d,o.w]))}
ok(b('x\n24.12.2027').d===''&&b('x\n31.02.2026').d==='','unmögliches Datum');
const q=L.bleche('Blech Dicke [µm]\nDS-Al-1001   50,12  }\nds-al-1002  100, 35\n= DS-Al-1003 1000,70   4\nSumme');ok(JSON.stringify(q.map(r=>r.slice(0,2)))==='[["DS-Al-1001","50,12"],["DS-Al-1002","100,35"],["DS-Al-1003","1000,70"]]','Bleche '+JSON.stringify(q));

// Fachwort-Funktionen dürfen bei langem Text nicht langsam werden (ReDoS/DoS, gefunden beim Penetrationstest)
{const t='Der Detektor wurde geprüft. '.repeat(1200);
 const s=Date.now();const o=IMSBegriffe.ersetze(t,[]);const ms=Date.now()-s;
 ok(ms<400,'ersetze bei '+t.length+' Zeichen zu langsam: '+ms+' ms');
 const s2=Date.now();IMSBegriffe.finde(t,[]);ok(Date.now()-s2<400,'finde zu langsam');
 ok(IMSBegriffe.ersetze('The Detektor was checked. detektor again.','en').t==='The detector was checked. Detector again.','Ersetzung mit Großschreibung nach Punkt');}

console.log(n+' Prüfungen, '+x+' falsch');process.exit(x?1:0);
