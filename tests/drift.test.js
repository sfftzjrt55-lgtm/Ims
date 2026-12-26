// Die Grenzen gelten für jeden Startwert des Zufalls, nicht nur für diesen einen (geprüft mit sechs)
// Prüft Drift-Test, Streuung aus der Datei, sicheren BS-Faktor, Ausreißer ab drei Messungen und Kanalnummern mit künstlichen Daten: node tests/drift.test.js
const vm=require('vm');global.window=global;for(const f of['analyse.js','guete.js','mess.js'])vm.runInThisContext(require('./wo').lies(f),{filename:f});
const M=IMSMess,G=IMSGuete;let s=777,n=0,x=0;const r=()=>(s=s*48271%2147483647)/2147483647,g=()=>Math.sqrt(-2*Math.log(r()||1e-9))*Math.cos(6.283185307*r()),ok=(b,t,z)=>{n++;if(!b){x++;console.log('FALSCH',t,z===undefined?'':z)}};
const k=(v,d)=>v.toFixed(d).replace('.',','),p2=v=>String(v).padStart(2,'0'),uhr=m=>p2(9+Math.floor(m/60))+':'+p2(m%60)+':00';
// O: Reihenfolge der Dicken, fn(Minute, Dicke) → Fehler in %
const datei=(O,{K=1,sd=.012,fn=()=>0,ab=0,std=.1,kan=()=>0}={})=>[...Array(K)].map((_,c)=>({name:'Messung_K'+(c+1)+'.csv',rows:[M.ORD,...O.map((S,i)=>{const t=ab+i*2,v=S*(1+(g()*sd+fn(t,S)+kan(c+1))/100);return[k(S/1000,4),'10','500',k(v,2),k(v,3),k(v,2),k(v-S,2),'0',k(std*S/1000,3),'0','12.01.2027',uhr(t),'1','1',String(c),'1000','10','1','1','1','1','1','1,0','0','0']})]}));
const E=(D,o={})=>M.rechne(D.map((d,i)=>{const T=M.lese(d.rows);return{id:i,name:d.name,T,c:M.rate(T)}}),{tol:.1,zw:'wart',...o});
const S=[500,850,1250,1700,2250,3000,3750,4500],R=[...S].reverse(),krumm=a=>(t,x)=>a*(1-((2*x-5000)/4000)**2),N=200;
// ---------- Drift-Test gegen bekannte Wahrheit ----------
const lauf=(fn,K,ab)=>{const c={};for(let i=0;i<N;i++){const h=E(datei(S,{fn,K})),z=E(datei(R,{fn,K,ab:ab??16})),d=G.drifttest(h,z);c[d.art]=(c[d.art]||0)+1}return c};
for(const K of[1,3]){let c=lauf(()=>0,K);ok((c.nichts||0)>=N*.97,'kein Fehler, '+K,c);c=lauf(t=>.2*t/30,K);ok((c.drift||0)>=N*.97,'Drift 0,2 %, '+K,c);c=lauf(t=>.08*t/30,K);ok((c.drift||0)>=N*.9,'Drift 0,08 %, '+K,c);c=lauf(krumm(.2),K);ok((c.fest||0)>=N*.97,'Kennlinie, '+K,c);c=lauf((t,x)=>krumm(.2)(t,x)+.2*t/30,K);ok((c.beides||0)>=N*.95,'beides, '+K,c)}
{let b=0;for(let i=0;i<N;i++){const d=G.drifttest(E(datei(S,{fn:t=>.15*t/30})),E(datei(R,{fn:t=>.15*t/30,ab:16})));b+=d.b/N}ok(Math.abs(b-.15)<.01,'Größe der Drift',b)}
{const d=G.drifttest(E(datei(S)),E(datei(S,{ab:16})));ok(d.art==='folge','gleiche Reihenfolge wird erkannt',d.art)}
ok(G.drifttest(E(datei([500,900])),E(datei([900,500],{ab:4})))===null,'zu wenige Dicken');
// ---------- Wann fragt die App danach? ----------
{let f=0,w=0,v=0;for(let i=0;i<N;i++){if(M.driftFrage(E(datei(S))))f++;if(M.driftFrage(E(datei(S,{fn:t=>.2*t/14}))))w++;const e=E(datei([...S,500],{fn:t=>.2*t/16}));if(e.P.some(p=>p.id==='driftv'))v++}ok(f<=N*.02,'fragt ohne Anlass',f);ok(w>=N*.95,'fragt bei Drift',w);ok(v>=N*.95,'letzte Messung verrät Drift',v);let a=0;for(let i=0;i<N;i++)if(E(datei([...S,500])).P.some(p=>p.id==='driftv'))a++;ok(a<=N*.02,'Fehlalarm der letzten Messung',a);ok(!M.driftFrage(E(datei([...S,...S,...S],{fn:t=>.2*t/46}))),'bei drei Durchgängen kein Zusatztest nötig')}
// ---------- Sichere Aussage: knapp außerhalb darf fast nie „sicher in der Toleranz“ heißen ----------
for(const[w,std]of[[1,.4],[2,.4],[3,.4]]){let f=0;for(let i=0;i<3000;i++){const e=E(datei(Array(w).fill(1000),{sd:.04,fn:()=>.105,std}));if(G.urteil(G.unsicher(e,{bl:.02}))==='gut')f++}ok(f/3000<=.03,'falsche Sicherheit bei '+w+' Messung(en)',f/30+' %')}
{const u=G.unsicher(E(datei([1000],{std:0})),{bl:.02});ok(u[0].ohne&&u[0].e===''&&G.urteil(u)==='','ohne jede Streuung kein Urteil',u);for(const std of[.1,3.1]){const v=G.unsicher(E(datei([1000],{std})),{bl:.02});ok(v[0].ohne&&v[0].e==='','Std. Dev. der Datei ist keine Streuung des Messwerts',v)}
// Std. Dev. wie im echten Messsystem etwa 0,3 % vom Istwert: Gute Messungen mit zwei Durchgängen bleiben „gut“, Drift am Ende fällt auf
const z=G.unsicher(E(datei([1000,3000,8000,1000,3000,8000],{sd:.008,std:3.1})),{bl:.05});ok(G.urteil(z)==='gut','gute Messung mit großer Std. Dev.',z);let n=0;for(let i=0;i<200;i++)if(E(datei([...S,500],{std:3.1,fn:t=>.2*t/16})).P.some(p=>p.id==='driftv'))n++;ok(n>=190,'Drift-Verdacht trotz großer Std. Dev.',n)}
// ---------- Neuer BS-Faktor nur, wenn er hilft ----------
for(const w of[1,3]){let v=0,schl=0,da=0;for(let i=0;i<1500;i++){const o=g()*.03,e=E(datei([...Array(w)].flatMap(()=>[500,1000,2000,3000,4000]),{sd:.03,fn:()=>o})),q=e.KA[0];if(q.neu!=null){v++;if(Math.abs(o-q.mi)>Math.abs(o))schl++}}ok(schl<=v*.17,'Vorschlag schadet zu oft, w '+w,[schl,v]);let j=0;for(let i=0;i<200;i++)if(E(datei([...Array(w)].flatMap(()=>[500,1000,2000,3000,4000]),{sd:.02,fn:()=>.16})).KA[0].neu!=null)j++;ok(j===200,'nötiger Faktor fehlt',j)}
// ---------- Ausreißer schon bei drei Wiederholungen ----------
{let t=0,f=0;for(let i=0;i<N;i++){const O=[...S,...S,...S],D=datei(O),z=D[0].rows[1+S.length+2],v=S[2]*1.004;z[4]=k(v,3);if(E(D).P.some(p=>p.id==='ausr'))t++;if(E(datei(O)).P.some(p=>p.id==='ausr'))f++}ok(t>=N*.9,'Ausreißer gefunden',t);ok(f<=N*.02,'Ausreißer falsch',f)}
// ---------- Kanalnummern ----------
{const e=(...L)=>E(datei(S,{K:L.length}).map((d,i)=>({...d,name:L[i]}))).KN.join();ok(e('Kanal1_20270112_090500.csv','Kanal2_20270112_091000.csv','Kanal3_20270112_091500.csv')==='Kanal 1,Kanal 2,Kanal 3','Uhrzeit im Namen',e('Kanal1_20270112_090500.csv','Kanal2_20270112_091000.csv'));ok(e('Messung_1.csv','Messung_2.csv')==='Kanal 1,Kanal 2','Zahl am Ende');ok(!/Kanal 9/.test(e('A_090500.csv','B_091000.csv')),'keine Uhrzeit als Kanal',e('A_090500.csv','B_091000.csv'))}
// ---------- Rauschen über der Dicke ----------
{const O=[...Array(10)].flatMap(()=>S),z=(f)=>{const c={};for(let i=0;i<60;i++){const D=datei(O,{sd:0,fn:(t,x)=>g()*f(x)/x*100}),q=G.rauschen(E(D));c[q.art]=(c[q.art]||0)+1}return c};let c=z(()=>.4);ok((c.elektronik||0)>=20&&!(c.auflage>3)&&!(c.strahler>3),'gleich in µm',c);c=z(x=>x*2e-4);ok((c.auflage||0)>=33&&!(c.elektronik>3),'gleich in %',c);c=z(x=>.1*Math.exp(x/1500));ok((c.strahler||0)>=36&&!(c.elektronik>2)&&!(c.auflage>3),'Strahler',c)}
// ---------- Welche zwei Dicken bringen Klarheit? ----------
{const e=E(datei([500,1500,3000,500,1500,3000,500,1500,3000],{fn:(t,x)=>x===1500?.2:0}));ok(M.klar(e).length===2,'zwei weitere Dicken',[M.klar(e),e.P.map(p=>p.id)]);ok(!M.klar(E(datei([500,1500,3000,500,1500,3000]))).length,'ohne Anlass keine')}
console.log(n+' Prüfungen, '+x+' falsch');process.exit(x?1:0);
