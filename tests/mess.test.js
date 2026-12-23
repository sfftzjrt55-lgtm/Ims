// Prüft den Rechenkern der Messwerte mit künstlichen Daten: node tests/mess.test.js
const vm=require('vm'),fs=require('fs'),path=require('path'),W=path.join(__dirname,'..');global.window=global;for(const f of['analyse.js','mess.js'])vm.runInThisContext(fs.readFileSync(path.join(W,f),'utf8'),{filename:f});
const M=IMSMess;let s=7,fehler=0,n=0;const r=()=>(s=s*16807%2147483647)/2147483647,g=()=>{let t=0;for(let i=0;i<12;i++)t+=r();return t-6},ok=(b,t)=>{n++;if(!b){fehler++;console.log('FALSCH',t)}};
const k=(x,n=4)=>x.toFixed(n).replace('.',','),p2=x=>String(x).padStart(2,'0');
// Dateien wie aus dem Messsystem: je Kanal eine, Werte in µm
function daten({S=[.2,.5,1,2,4,6],K=1,w=3,sd=.02,fn=()=>0,kopf=true,ab=1,folge='wdh'}){const R=[];if(folge==='wdh')for(let i=0;i<w;i++)for(const s of S)R.push(s);else for(const s of S)for(let i=0;i<w;i++)R.push(s);
  return[...Array(K)].map((_,c)=>({name:'Messung_K'+(c+ab)+'.csv',rows:[...(kopf?[M.ORD]:[]),...R.map((s,i)=>{const v=s*1000*(1+(g()*sd)/100)+fn({s,c:c+1,o:i/(R.length-1),i});return[k(s,3),'10','500',k(v*1.003,2),k(v,3),k(v*1.0005,2),k(v-s*1000,2),k((v/s/1000-1)*100,3),'0,1','0,01','23.12.2026',p2(9+Math.floor(i*2/60))+':'+p2(i*2%60)+':00','1','1','0','1000','10','1','1','1,0','1','1','1,0123','0','0']})]}))}
const E=(D,o={})=>M.rechne(D.map((d,i)=>{const T=M.lese(d.rows);return{id:i,name:d.name,T,c:M.rate(T)}}),{tol:.1,zw:'wart',...o}),ids=e=>e.P.filter(p=>p.st==='warn').map(p=>p.id);
// 1. Originaldateien mit und ohne Kopfzeile, Kanal ab 0 und ab 1
for(const kopf of[true,false])for(const ab of[0,1]){const e=E(daten({K:5,kopf,ab}));ok(e.KN.length===5&&e.KN[0]==='Kanal 1'&&e.M.length===90&&!e.aus,'Original '+kopf+ab+' '+e.KN+' '+e.M.length+' '+e.aus)}
{const D=daten({K:4}),z=D.flatMap((d,c)=>d.rows.slice(1).map(q=>q.map((x,i)=>i===14?String(c):x))),e=E([{name:'alle.csv',rows:[M.ORD,...z]}]);ok(e.KN.join()==='Kanal 1,Kanal 2,Kanal 3,Kanal 4','alle Kanäle in einer Datei '+e.KN)}
// 2. Fehlalarme bei gesunden Messungen
let al=0;const N=400,was={};for(let i=0;i<N;i++){const e=E(daten({K:[1,3,12,40][i%4],w:1+i%5,sd:.005+r()*.017,S:[[.5,2,5],[.2,.5,1,2,4,6],[.5,1,1.5,2,2.5,3,3.5,4]][i%3],folge:i%2?'wdh':'block'}));const L=ids(e);if(L.length){al++;for(const x of L)was[x]=(was[x]||0)+1}}
console.log('Fehlalarme bei gesunden Messungen:',al,'von',N,JSON.stringify(was));ok(al<=N*.03,'zu viele Fehlalarme');
// 3. Eingebaute Fehler müssen gefunden werden
const F={drift:[{w:5,fn:q=>q.s*10*(q.o-.5)*.14}],driftViele:[{K:20,w:3,fn:q=>q.s*10*(q.o-.5)*.14},'drift'],versatz:[{fn:q=>q.s*10*.08}],null:[{S:[.2,.3,.5,1,2],sd:.01,fn:()=>.18}],krumm:[{S:[1,2,3,4,5,6,7,8],sd:.008,fn:q=>2.2*(1-((q.s-4.5)/3.5)**2)}],stapel:[{K:12,S:[.5,1,2,3,4,5],fn:q=>q.s===3?-3.6:0}],kanal:[{K:20,fn:q=>q.c===7?q.s*10*.16:0}],ukanal:[{K:20,fn:q=>q.c===7?q.s*10*(q.s>3?.2:-.05):0}],block:[{K:30,fn:q=>q.c>=11&&q.c<=15?q.s*10*.17:0}],ausr:[{w:8,fn:q=>q.i===13?q.s*10*.5:0}],streu:[{w:6,sd:.075}]};
for(const[a,[d,id=a]]of Object.entries(F)){let t=0;for(let i=0;i<40;i++)if(ids(E(daten(d))).includes(id))t++;console.log('  '+a+': '+t+' von 40 gefunden');ok(t>=(a==='streu'?32:36),a+' nur '+t)}
// 4. Abdeckung bei IBN und Wartung
ok(ids(E(daten({S:[.5,1]}))).includes('anzahl'),'Wartung zwei Dicken');ok(!ids(E(daten({S:[.5,2,6]}))).length,'Wartung drei Dicken');const ib={zw:'ibn',von:.2,bis:6};ok(!ids(E(daten({}),ib)).length,'IBN vollständig '+ids(E(daten({}),ib)));ok(ids(E(daten({S:[.5,1,2,4,6]}),ib)).includes('luecke'),'IBN unten offen');ok(ids(E(daten({S:[.2,.3,.4,.5,6]}),ib)).includes('luecke'),'IBN Loch in der Mitte');ok(ids(E(daten({}),{zw:'ibn'})).includes('bereich'),'IBN ohne Bereich');
// 5. Toleranz in % und mit Grenzen in µm
const G=(s,o)=>M.grenz(s,o);ok(G(1,{tol:.1})===1,'1 mm');ok(G(.05,{tol:.1,art:'b',mi:.3,mx:3})===.3,'nicht enger');ok(G(6,{tol:.1,art:'b',mi:.3,mx:3})===3,'nicht weiter');ok(Math.abs(G(6,{tol:.1,art:'p',mi:.3,mx:3})-6)<1e-9,'nur Prozent');
{const D=daten({S:[.05,1,6],sd:.0001,fn:q=>q.s===.05?.2:q.s===6?4:0});ok(E(D).aus===3,'nur % '+E(D).aus);ok(E(D,{art:'b',mi:.3}).aus===0,'untere Grenze');ok(E(D,{art:'b',mi:.3,mx:3}).aus===3,'obere Grenze')}
// 6. Mittendicke, Fähigkeit, Unsicherheit, Vergleich
{const e=E(daten({K:40,sd:.001,fn:q=>q.c<5?q.s*10*.5:0}));ok(e.multi&&!e.Z.some(z=>z.aus)&&e.mv===14&&e.mb===26,'Mitte '+e.mv+' '+e.mb);const h=E(daten({K:40,sd:.001}));const v=M.vergl(e,h);ok(v.neu.length===4&&v.D.length===6,'Vergleich '+v.neu)}
{const e=E(daten({S:[1],w:50,sd:.02})),c=M.cg(e,20);ok(c.cg>2.6&&c.cg<4.2,'Cg '+c.cg);ok(M.cg(E(daten({})),20).zuwenig,'Cg zu wenig');const u=M.unsicher(e,.05)[0];ok(u.U>.49&&u.U<.52,'U '+u.U)}
{const t=daten({K:40,w:3}).map(d=>d);const a=Date.now();E(t);ok(Date.now()-a<1500,'Tempo')}
console.log(n+' Prüfungen, '+fehler+' falsch');process.exit(fehler?1:0);
