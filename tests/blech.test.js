// Prüft die Stapelsuche: node tests/blech.test.js
const vm=require('vm'),fs=require('fs'),path=require('path'),W=path.join(__dirname,'..');global.window=global;for(const f of['analyse.js','mess.js','blech.js'])vm.runInThisContext(require('./wo').lies(f),{filename:f});
const B=IMSBlech;let n=0,x=0;const ok=(b,t)=>{n++;if(!b){x++;console.log('FALSCH',t)}},dk=[50.12,50.31,100.35,100.22,200.41,200.18,500.6,501.1,1000.7,1001.2,2002.4,2000.9,3001.5].map((t,i)=>['DS-Al-'+(1001+i),t]);
{const R=[['Blechsatz','DS-Al 5'],[],['Plate ID','Dicke µm'],...dk.map(([i,t])=>[i,String(t).replace('.',',')])],q=B.lese(R,'liste.csv');ok(q.n==='DS-Al 5'&&q.p.length===13&&q.p[2][1]===100.35,'lesen '+JSON.stringify(q).slice(0,90))}
{const q=B.lese(dk.map(([i,t])=>[i,(t/1000).toFixed(5)]),'DS-Al 7_stapelliste.csv');ok(q.n==='DS-Al 7'&&Math.abs(q.p[0][1]-50.12)<.01,'mm-Liste')}
const sum=b=>b.reduce((a,k)=>a+dk.find(p=>p[0]===k)[1],0);
for(const[v,b]of[[50,6000],[100,3000],[200,1000],[500,9000]])for(const c of[4,5,8,12]){const r=B.bereich(dk,v,b,c);ok(r.L.length>=Math.min(c,4)-1&&r.L.every(q=>Math.abs(sum(q.b)-q.t)<1e-6),'Bereich '+v+'-'+b+' '+c+': '+r.L.length);ok(Math.abs(r.L[0].t-v)<v*.05&&Math.abs(r.L[r.L.length-1].t-b)<b*.01,'Enden '+r.L.map(q=>q.t.toFixed(0)))}
{// Der Plan für eine IBN muss die eigene Abdeckungsprüfung bestehen
 for(const[v,b]of[[50,6000],[100,3000],[200,8000]]){const r=B.bereich(dk,v,b,IMSMess.autoN(b/v,'ibn')),rows=[['Soll mm','Ist mm'],...r.L.flatMap(q=>[0,1].map(()=>[(q.t/1000).toFixed(5),(q.t/1000).toFixed(5)]))],T=IMSMess.lese(rows),E=IMSMess.rechne([{name:'a',T,c:IMSMess.rate(T)}],{tol:.1,zw:'ibn',von:v,bis:b});ok(!E.P.some(p=>/luecke|anzahl|bereich/.test(p.id)),'Plan deckt ab '+v+'-'+b+' '+E.P.map(p=>p.t+p.w))}}
for(const w of[50,150,750,1500,4321]){const r=B.wunsch(dk,w);ok(Math.abs(sum(r.b)-r.t)<1e-6&&Math.abs(r.ab)<4,'Wunsch '+w+' '+r.t)}
ok(B.dicken('50 my, 1 mm, 1,5 mm','').join()==='50,1000,1500','Einheiten '+B.dicken('50 my, 1 mm, 1,5 mm',''));ok(B.dicken('1; 2; 3,5 mm').join()==='1,2,3500','ohne Einheit immer µm');ok(B.dicken('100, 200, 1500,5').join()==='100,200,1500.5','µm ohne Angabe');ok(isNaN(B.dicken('1.000')[0])&&B.dicken('1.000 mm').join()==='1000'&&B.dicken('0,0041 mm').join()==='4.1','Tausenderpunkt nicht raten, mm genau');
ok(B.kurz(['A-1','A-2','A-3','B-7'])==='A-1 bis A-3, B-7','kurz');ok(IMSMess.autoN(120,'ibn')>IMSMess.autoN(120,'wart'),'IBN mehr als Wartung');
console.log(n+' Prüfungen, '+x+' falsch');process.exit(x?1:0);
