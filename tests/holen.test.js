// Prüft die Suche ohne vorgegebenen Weg: node tests/holen.test.js. Alle Ordner und Dateien sind erfunden.
const{lade,ok,ende}=require('./lade');lade('holen.js');const H=IMSHolen;
const D=n=>({name:n,art:'datei',datei:async()=>({name:n})}),O=(n,...k)=>({name:n,art:'ordner',kinder:async()=>k}),zu=n=>({name:n,art:'ordner',kinder:async()=>{throw new Error('gesperrt')}});
(async()=>{
 for(const[n,s]of[['Bericht 2026-02-03.pdf','2026-02-03'],['20251128_Bericht.docx','2025-11-28'],['Bericht 28.11.2025.pdf','2025-11-28'],['Bericht 3.2.2026','2026-02-03'],['Einsatz_12_01_26','2026-01-12'],['2024','2024'],['Bericht v12.docx',''],['SE-10234',''],['Kanal 20261399','']])ok(H.datum(n)===s,'Datum '+n,H.datum(n));
 for(const[n,a]of[['a.csv','mess'],['Wartungscheckliste.docx','check'],['Bericht.pdf','bericht'],['foto.jpg',''],['x.xlsx','mess']])ok(H.artVon(n)===a,'Art '+n,H.artVon(n));
 const w=O('Ablage',O('Vertrieb',O('Angebote',D('x.pdf'))),zu('Personal'),O('Service',O('Deutschland',O('Anlage 4711 alt',D('Bericht 2019-01-01.pdf')),O('Anlage 4711',O('2025',D('Bericht 2025-11-28.docx'),D('Messung_K1.csv')),O('2026',D('Bericht 2026-02-03.docx'),D('Bericht 2026-02-03.pdf'),D('Bericht 2026-02-01.docx'),D('Wartungscheckliste.docx'),D('foto.jpg'),O('Messwerte',D('M_K1.csv'),D('M_K2.csv'),D('M_K10.csv'))),D('Notiz.pdf')),O('Anlage 14711',D('falsch.pdf')))));
 let r=await H.finde(w,'4711');ok(!r.fehler&&r.O.length===2,'beide Ordner',r.O&&r.O.map(o=>o.name));ok(r.O[0].name==='Anlage 4711','genauer Name zuerst',r.O.map(o=>o.name));ok(r.zu.join()==='Personal','gesperrter Ordner wird genannt',r.zu);ok(r.weg.join('/')==='Service/Deutschland','Weg gelernt',r.weg);ok(!JSON.stringify(r.O.map(o=>o.D.map(f=>f.name))).includes('falsch'),'14711 ist nicht 4711');
 const B=H.besuche(r.O[0].D,()=>Date.UTC(2024,0,5));ok(B[0].titel==='2026'&&B[1].titel==='2025','neuester Besuch zuerst',B.map(b=>[b.titel,b.t]));ok(B[0].L.find(f=>f.name==='Bericht 2026-02-01.docx').alt===true,'alte Fassung erkannt',B[0].L.map(f=>[f.name,f.alt]));
 const v=H.vorschlag(B);ok(v.L.map(f=>f.name).join()==='Bericht 2026-02-03.docx,Wartungscheckliste.docx,M_K1.csv,M_K2.csv,M_K10.csv','Vorschlag',v.L.map(f=>f.name));
 // Gelernter Weg: dort zuerst, ohne den Rest zu lesen
 let g=0;const z=(n,...k)=>({name:n,art:'ordner',kinder:async()=>{g++;return k}}),w2=z('A',z('Service',z('Anlage 5000',D('Bericht.docx')),z('Anlage 6000')),...Array.from({length:50},(_,i)=>z('Rest'+i)));r=await H.finde(w2,'5000',{zuerst:['Service']});ok(r.gelernt&&r.O.length===1&&g<=4,'gelernter Weg spart Lesen',g);g=0;r=await H.finde(w2,'6000',{zuerst:['Gibtesnicht']});ok(r.O.length===1&&!r.gelernt,'falscher gelernter Weg: ganze Suche');
 // Nichts da, Abbruch, Grenze, leere Nummer
 r=await H.finde(w,'9999');ok(!r.fehler&&!r.O.length,'nichts gefunden');r=await H.finde(w,'');ok(/Nummer/.test(r.fehler),'leere Nummer');r=await H.finde(w2,'9',{stop:()=>true});ok(r.abbruch==='stop','Abbruch');const viel=O('V',...Array.from({length:300},(_,i)=>O('o'+i)));r=await H.finde(viel,'777',{max:50});ok(r.abbruch==='max','Grenze',r.n);
 // Ohne Unterordner: Tag aus dem Namen
 const e=H.besuche([['Bericht 2025-01-10.pdf'],['Bericht 2026-01-10.pdf'],['Mess 2026-01-10.csv']].map(([n])=>({name:n,pfad:['A'],unter:[],art:H.artVon(n),d:H.datum(n)})));ok(e.length===2&&e[0].t==='2026-01-10'&&e[0].L.length===2,'Besuche nach Tag',e.map(b=>[b.t,b.L.length]));
 // Messwerte fehlen im neuesten Besuch
 const q=H.vorschlag(H.besuche([['2026','Bericht.docx'],['2025','K1.csv'],['2025','K2.csv']].map(([u,n])=>({name:n,pfad:['A',u],unter:[u],art:H.artVon(n),d:u}))));ok(q.L.length===3&&/davor/.test(q.grund),'Messwerte vom Besuch davor',[q.L.map(f=>f.name),q.grund]);
 ende()})();
