// Fuzzer gegen den Ordner-Assistenten-Kern: Schadbäume, Zyklen, bösartige Namen, ReDoS. Alle Daten erfunden.
const vm=require('vm');global.window=global;
vm.runInThisContext(require('./wo').lies('holen.js'),{filename:'holen.js'});
const H=IMSHolen;let n=0,bad=0,slowMax=0;const ok=(b,t)=>{n++;if(!b){bad++;console.log('FALSCH',t)}};
const ordner=(name,k)=>({name,art:'ordner',kinder:async()=>k});
const datei=(name)=>({name,art:'datei',datei:async()=>({name})});
// 1 Zyklus: Ordner, der sich selbst enthält -> darf nicht endlos laufen
const zyk={name:'A',art:'ordner'};zyk.kinder=async()=>[zyk,datei('x.pdf')];
(async()=>{
  let t=Date.now();
  const r1=await H.finde(zyk,'7');
  ok(Date.now()-t<2000,'Zyklus bricht ab (<2s): '+(Date.now()-t)+'ms');
  // 2 Sehr breiter Baum (Flut)
  const breit=ordner('R',[ordner('U',Array.from({length:20000},(_,i)=>datei('f'+i+'.pdf')))]);
  t=Date.now();const r2=await H.finde(ordner('W',[breit].map(b=>ordner('88',[b]))),'88');
  ok(Date.now()-t<3000,'Flut begrenzt (<3s): '+(Date.now()-t)+'ms');
  ok(r2.O&&r2.O[0].D.length<=20000,'Treffer gedeckelt: '+(r2.O||[{D:[]}])[0].D.length);t=Date.now();H.vorschlag(H.besuche(r2.O[0].D,()=>1e12));ok(Date.now()-t<2000,'Flut ordnen: '+(Date.now()-t)+'ms');
  // 3 Bösartige Namen: XSS, Pfadzeichen, riesige Strings, Regex-Metazeichen
  const boese=['<script>a</script>','../../etc/passwd','..\\..\\win','K'.repeat(100000),'(a+)+$','\u0000\uFFFF','"><img src=x onerror=1>',"';DROP TABLE"];
  for(const b of boese){
    const tree=ordner('R',[ordner(b,[ordner('88',[datei('r.pdf')])])]);
    t=Date.now();
    const r=await H.finde(tree,'88',{projekt:b,zuerst:[b]});
    const dt=Date.now()-t;slowMax=Math.max(slowMax,dt);
    ok(dt<500,'Name schnell verarbeitet ('+dt+'ms): '+b.slice(0,20));
    ok(!r.fehler||typeof r.fehler==='string','Fehler ist sauberer Text');
  }
  // 4 ReDoS-Versuch über die "Nummer": nicht-Ziffern dürfen KEINE Regex bauen
  const tree=ordner('R',[ordner('X',[datei('a.pdf')])]);
  for(const num of ['(a+)+','9'.repeat(5000),'[','\\','.*.*.*.*$']){
    t=Date.now();
    const r=await H.finde(tree,num,{projekt:num});
    ok(Date.now()-t<300,'Nummer ohne ReDoS ('+(Date.now()-t)+'ms): '+num.slice(0,10));
  }
  // 5 hatZahl baut nur bei reinen Ziffern eine Regex
  ok(H.hatZahl('ordner 88','88')===true,'Ziffer trifft');
  ok(typeof H.hatZahl('x','(a+)+')==='boolean','Nicht-Ziffer ohne Absturz');
  console.log('\n'+n+' Prüfungen, '+bad+' falsch | langsamster Name: '+slowMax+'ms');
  process.exit(bad?1:0);
})();
