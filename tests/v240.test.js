// 2.40: BS Total, Linearität alt gegen neu nur über dem Rauschen, Tausenderpunkt, Rechenspalten, Sicherheit der Ursache. Alle Zahlen erfunden: node tests/v240.test.js
const vm=require('vm');global.window=global;for(const f of['analyse.js','guete.js','mess.js','pruefen.js'])vm.runInThisContext(require('./wo').lies(f),{filename:f});
const M=IMSMess,A=IMSAna;let s=4711,n=0,x=0;const r=()=>(s=s*48271%2147483647)/2147483647,g=()=>Math.sqrt(-2*Math.log(r()||1e-9))*Math.cos(6.283185307*r()),ok=(b,t,z)=>{n++;if(!b){x++;console.log('FALSCH',t,z===undefined?'':z)}},nah=(a,b,e=1e-9)=>Math.abs(a-b)<=e;
const k=(v,d)=>v.toFixed(d).replace('.',','),laden=(rows,o={})=>{const T=M.lese(rows),c=M.rate(T),Q=[{id:0,name:'x.csv',T,c}];const e=M.rechne(Q,{tol:.1,zw:'wart',...o});return{T,c,e,p:IMSPruef.pruefe(Q,e,{tol:.1,...o})}};
// ---------- Aufbau wie im Messsystem: 25 Spalten, LS = LW · BS Total ----------
const ims=(L,{bt=.9612,bc=1,f=1.0015}={})=>[M.ORD,...L.map((S,i)=>{const ls=S*f,lw=ls/bt;return[k(S/1000,5),'5000,00000','4800,00000',k(lw,5),k(ls,5),k(ls,5),k(ls-S,5),k((ls/S-1)*100,5),k(S*.003,5),'0,00900','12.01.2027','10:0'+i+':00','0','1','2','25000','1','0','1','1,00000','1,00000',k(bt,5),k(bc,5),'90,00000','0,94000']})];
{const {e,p}=laden(ims([1000,3000,8000])),q=e.KA[0];ok(p.ok,'Gegenprüfung',p);ok(q.aus===3&&nah(q.kor,1/1.0015,1e-6),'Korrekturwert',q.kor);ok(nah(q.btn,.9612/1.0015,1e-6)&&nah(q.neu,1/1.0015,1e-6)&&q.bt===.9612,'BS Total und BS Customer neu',[q.bt,q.btn,q.neu]);
const e2=laden(ims([1000,3000,8000],{bt:q.btn,f:1.0015*q.btn/q.bt})).e;ok(e2.aus===0&&Math.abs(e2.w.p)<.002,'mit neuem BS Total stimmt die Anzeige',e2.w.p);
const e3=laden(ims([1000,3000,8000],{bc:1.02})).e.KA[0];ok(nah(e3.neu,1.02/1.0015,1e-6)&&nah(e3.btn,.9612/1.0015,1e-6),'BS Customer ungleich 1',e3.neu);
const gut=laden(ims([1000,3000,8000],{f:1.0001})).e.KA[0];ok(gut.kor==null&&gut.btn==null&&gut.neu==null,'ohne Bedarf kein Vorschlag',gut);
const X=JSON.stringify(M.xl(e,{kopf:[],sys:'',plan:[],roh:[]}).map?M.xl(e,{kopf:[],sys:'',plan:[],roh:[]}):[]);ok(/BS Total neu/.test(X)&&/Korrekturwert/.test(X),'Excel nennt beide Faktoren')}
// ---------- Tausenderpunkt ----------
{let q=laden([['Soll [µm]','Kanal 1'],['500','500,2'],['1.000','1.000,4'],['1.500','1.500,3']]);ok(q.e.SW.join()==='500,1000,1500'&&nah(q.e.M[1].i,1000.4),'gemischt mit 500',q.e.SW);ok(q.p.ok,'Gegenprüfung mit Tausenderpunkt',q.p);
q=laden([['Soll [µm]','Ist [µm]'],['1.000','1.001'],['2.000','2.001'],['3.000','3.002']]);ok(q.e.SW.join()==='1000,2000,3000'&&q.e.F.some(t=>/Tausenderpunkt/.test(t)),'nur Tausender: gelesen und gemeldet',[q.e.SW,q.e.F]);
q=laden([['Soll [mm]','Ist [mm]'],['1.000','1.001'],['2.000','2.001'],['3.000','3.002']]);ok(q.e.SW.join()==='1000,2000,3000'&&nah(q.e.M[0].d,1),'mm mit Dezimalpunkt bleibt',q.e.M[0]);
q=laden([['Soll [µm]','Ist [µm]'],['500.000','500.123'],['1000.000','1000.456'],['2000.000','2000.100']]);ok(q.e.SW.join()==='500,1000,2000'&&nah(q.e.M[0].i,500.123),'Dezimalpunkt mit drei Stellen bleibt',q.e.M[0].i);
q=laden([['Soll [µm]','Ist [µm]'],['499.987','500.123'],['799.654','799.900']]);ok(nah(q.e.M[0].i,500.123),'499.987 µm bleibt',q.e.M[0].i);
q=laden([['Soll','Ist'],['0.500','0.501'],['1.000','1.001'],['1.500','1.502']]);ok(q.e.SW.join()==='500,1000,1500','mm ohne Einheit bleibt',q.e.SW)}
// ---------- Rechenspalten sind keine Kanäle ----------
{const z=(N)=>laden([['Soll µm','Kanal 1','Kanal 2',...N],...[500,1000,2000].map(S=>[String(S),k(S+.1,1),k(S+.3,1),...N.map(()=>k(S+.2,1))])]).e.KN.length;for(const N of[['Mittelwert'],['Durchschnitt'],['Mean'],['Average'],['Min','Max','Mittel']])ok(z(N)===2,'keine Rechenspalte als Kanal: '+N,z(N));ok(laden([['Soll µm','Mittelwert'],['500','500,1'],['1000','1000,2']]).e.KN.length===1,'einzige Spalte bleibt');ok(laden([['Soll µm','Links','Mitte','Rechts'],['500','500,1','500,2','500,1'],['1000','1000,2','1000,1','1000,1']]).e.KN.length===3,'Mitte ist ein Kanal')}
// ---------- Linearität alt gegen neu ----------
{const S=[500,1000,2000,3000,4500,6000],besuch=(w,sd,b)=>{const X=[],Y=[];for(let i=0;i<w;i++)for(const q of S){X.push(q);Y.push(q*(1+g()*sd/100)+b*Math.sin(q/6000*Math.PI))}return A.paare({cols:[{v:X},{v:Y}]},0,1)},u=(w,sd,b)=>{const c={};for(let i=0;i<400;i++){const q=A.vergleich(besuch(w,sd,0),besuch(w,sd,b),true,'µm',.1).urteil;c[q]=(c[q]||0)+1}return c};
for(const w of[2,3,5])for(const sd of[.015,.03]){const c=u(w,sd,0),f=((c.besser||0)+(c.schlechter||0))/400;ok(f<=.05,'falscher Unterschied, '+w+' Durchgänge, '+sd+' %',c)}
let c=u(1,.015,0);ok(!c.besser&&!c.schlechter&&c.offen>20,'ohne Wiederholung kein Urteil',c);c=u(3,.015,12);ok(c.schlechter>=390,'echte Verschlechterung wird erkannt',c)}
// ---------- Sicherheit der Ursache ----------
{const m=(S,w,f)=>laden([['Soll µm','Kanal 1'],...Array(w).fill(S).flat().map(q=>[String(q),k(q*(1+f/100+g()*.00005),2)])]).e.P;
let P=m([500,1000,2000],1,.2);ok(P.length&&P.every(p=>p.g),'jede Meldung hat eine Stufe',P);ok(P.find(p=>p.st==='warn').g==='v','drei Dicken: nur Verdacht',P[0]);P=m([500,1000,2000,3000,4000,5000],3,.2);const v=P.find(p=>p.id==='versatz');ok(v&&v.g==='w','sechs Dicken dreimal: wahrscheinlich',P)}
console.log(n+' Prüfungen, '+x+' falsch');process.exit(x?1:0);
