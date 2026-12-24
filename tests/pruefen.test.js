// Gegenprüfung: richtige Ergebnisse gehen durch, jeder eingebaute Fehler fällt auf. node tests/pruefen.test.js
const vm=require('vm'),fs=require('fs'),path=require('path');global.window=global;global.document={createElement:()=>({getContext:()=>null})};for(const f of['analyse','pruefen','mess'])vm.runInThisContext(fs.readFileSync(path.join(__dirname,'..',f+'.js'),'utf8'),{filename:f+'.js'});
let n=0,x=0;const ok=(b,t,z)=>{n++;if(!b){x++;console.log('FALSCH',t,z===undefined?'':z)}},MW=IMSMess,PR=IMSPruef,k=(v,n)=>v.toFixed(n).replace('.',',');let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
const O=MW.ORD;function datei(c,S,{abw=v=>v,dop}={}){const R=[O];for(let i=0;i<S.length*2;i++){const s=S[i%S.length],v=s*1000*(1+(rnd()-.5)*.001),vr=+v.toFixed(3),so=+s.toFixed(4);R.push([k(so,4),'10','512',k(v*1.002,2),k(v,3),k(v*1.0004,2),k(abw(vr-so*1000,i),2),k((vr/so/1000-1)*100,3),'0,1','0,01','12.01.2027',String(8+(i>>4)).padStart(2,'0')+':'+String(i%16*3).padStart(2,'0')+':0'+c%10,'1','1','0','1000','10','1','1','1','1','1','1','0','0'])}return{name:'K'+c+'.csv',rows:R}}
const lauf=(D,o,mach)=>{const Q=D.map((d,i)=>{const T=MW.lese(d.rows);return{id:i,name:d.name,rows:d.rows,T,c:{...MW.rate(T),...(d.c||{})}}}),E=MW.rechne(Q,{tol:.1,art:'p',mi:0,mx:0,zw:'wart',von:.5,bis:6,opt:{},...o});if(mach)mach(E);return[PR.pruefe(Q,E,{tol:.1,art:'p',mi:0,mx:0,...o}),E]};
const S=[.4996,.8496,1.2507,2.2509,3.5,6];
for(let t=0;t<40;t++){const K=1+Math.floor(rnd()*14),o=t%3===1?{art:'b',mi:1,mx:3}:t%3===2?{tol:.05}:{},[r,E]=lauf(Array.from({length:K},(_,c)=>datei(c+1,S.slice(0,2+t%5))),o);ok(r.ok&&r.n>=E.M.length&&r.nD===E.M.length,'gut '+t,JSON.stringify([r.R.slice(0,3),r.D.slice(0,3),r.P,r.nD,E.M.length]))}
// Jeder Rechenfehler im Ergebnis muss auffallen
const F={'Messung d':E=>E.M[3].d+=.01,'Messung p':E=>E.M[5].p+=.001,'Messung fehlt':E=>E.M.splice(4,1),'Mittelwert':E=>E.G[1].m+=1e-6,'Streuung':E=>E.G[2].sd*=1.01,'Mittendicke':E=>E.Z[1].m+=1e-5,'Zahl außerhalb':E=>E.aus++,'Größte Abweichung':E=>E.w={...E.w,d:E.w.d*.9},'Linearität':E=>E.KA[0].l.nlp+=.001};
for(const f in F)ok(!lauf([1,2,3].map(c=>datei(c,S)),{},F[f])[0].ok,'Fehler nicht gefunden: '+f);
// Datei verändert: eine Abweichung passt nicht zum Messwert
{const[r]=lauf([datei(1,S,{abw:(v,i)=>i===4?v+.5:v}),datei(2,S)]);ok(r.D.length===1&&!r.R.length,'Abweichung in der Datei',JSON.stringify(r.D))}
// Abweichung hat umgekehrtes Vorzeichen oder andere Bezugsspalte: kein Fehlalarm
{const[r]=lauf([datei(1,S,{abw:v=>-v})]);ok(!r.D.length,'Vorzeichen',JSON.stringify(r.D.slice(0,2)))}{const[r]=lauf([datei(1,S,{abw:v=>v*7+3})]);ok(r.stumm===1&&!r.D.length,'anderer Bezug')}
{const a=datei(1,S);const[r]=lauf([a,{...a,name:'Kopie_K2.csv'}]);ok(r.P.length>0,'gleicher Inhalt')}
// Von Hand: leere Felder zählen nicht, eine Spalte je Kanal
{const[r,E]=lauf([{name:'Hand',c:{hand:1,s:0,k:[1,2],eS:'mm',eI:'mm'},rows:[['Soll [mm]','Kanal 1','Kanal 2','Datum','Uhrzeit'],['0,5','0,5002','0,4999','12.01.2027','08:00:00'],['1','1,0005','','12.01.2027','08:02:00'],['2','2,001','2,003','12.01.2027','08:04:00']]}]);ok(r.ok&&E.M.length===5&&!E.W.length&&E.KN.length===2,'Hand',JSON.stringify([r,E.M.length,E.W]));ok(E.aus===1,'Hand außerhalb',E.aus)}
// Zahlenformate wie in mess.js
for(const t of['1,234','1.234','1.234,5','1,234.5','-0,003','+2','\u22121,5','1e-3','2,5E+2',' 12 ','0,5 mm','12µm','abc',''])ok((v=>v&&Number(v[0])/10**v[1])(PR.dez(t))==(IMSAna.num(t.replace('\u2212','-'))??null)||Math.abs(Number((PR.dez(t)||[0])[0])/10**(PR.dez(t)||[0,0])[1]-IMSAna.num(t.replace('\u2212','-')))<1e-12,'Zahl '+t);
console.log(n+' Prüfungen, '+x+' falsch');process.exit(x?1:0);
