// Angriffe auf den Abgleich, mit nachgebautem Dropbox im Arbeitsspeicher: node tests/abgleich.test.js
const{lade,ok,wehrt,ende,sp}=require('./lade');lade('wache.js','krypto.js','sync.js');const K=IMSKrypto,te=new TextEncoder(),SYQ=require('./wo').lies('sync.js');
// Protokolle mitlesen: nichts Vertrauliches darf dort landen
const LOG=[];for(const k of['log','warn','error','info','debug'])if(k!=='log')console[k]=(...a)=>LOG.push(a.join(' '));
const D={f:new Map(),nr:0,log:[],netz:true,ruf:new Set()},R=(s,b,h={})=>new Response(b instanceof Uint8Array?b:JSON.stringify(b),{status:s,headers:h});
globalThis.fetch=async(u,o)=>{D.ruf.add(new URL(u).origin);if(!D.netz)throw new TypeError('network');const p=new URL(u).pathname,arg=()=>JSON.parse(o.headers['Dropbox-API-Arg']),L=()=>[...D.f].map(([n,x])=>({'.tag':'file',name:n,rev:x.rev}));
  if(p==='/oauth2/token'){D.tok=Object.fromEntries(new URLSearchParams(o.body));return R(200,{access_token:'sl.GEHEIM-access',refresh_token:'GEHEIM-refresh',expires_in:14400})}
  if(p.endsWith('get_current_account'))return R(200,{email:'test@example.org'});if(p.endsWith('token/revoke')){D.wider=true;return R(200,{})}
  if(p.endsWith('list_folder')||p.endsWith('continue')){const j=JSON.parse(o.body),alt=j.cursor?JSON.parse(j.cursor):{},jetzt=Object.fromEntries([...D.f].map(([n,x])=>[n,x.rev])),e=L().filter(x=>alt[x.name]!==x.rev);for(const n in alt)if(!jetzt[n])e.push({'.tag':'deleted',name:n});return R(200,{entries:e,cursor:JSON.stringify(jetzt),has_more:false})}
  if(p.endsWith('/upload')){const a=arg(),n=a.path.slice(1),x=D.f.get(n);if(a.mode['.tag']==='add'?x:!x||x.rev!==a.mode.update)return R(409,{error_summary:'path/conflict/'});const rev='r'+(++D.nr);D.f.set(n,{rev,b:new Uint8Array(o.body)});D.log.push(n);return R(200,{rev})}
  if(p.endsWith('/download')){const q=arg().path,x=q.startsWith('rev:')?[...D.f.values()].find(x=>x.rev===q.slice(4)):D.f.get(q.slice(1));return x?R(200,x.b):R(409,{error_summary:'path/not_found/'})}
  if(p.endsWith('delete_v2')){D.f.delete(JSON.parse(o.body).path.slice(1));return R(200,{})}throw new Error('unbekannt '+p)};
// Ein Gerät: eigener Speicher, eigener Schlüssel, eigene Kopie von sync.js
const DATA=(t,x={})=>({points:[{id:'p1',label:'Kunde'}],ans:{p1:{text:t}},...x});
async function geraet(name){const key=await K.ableiten('geraet '+name,K.zufall(16)),kv=new Map(),ls=new Map();const alt={...localStorage};
  const lokal={getItem:k=>ls.has(k)?ls.get(k):null,setItem:(k,v)=>ls.set(k,String(v)),removeItem:k=>ls.delete(k)};const w={};new Function('window','localStorage','document','addEventListener','location','history',SYQ)(w,lokal,{addEventListener(){},visibilityState:'hidden'},()=>{},{origin:'https://test.invalid',pathname:'/',search:''},{replaceState(){}});
  const S=w.IMSSync,g={name,S,kv,ls,key,offen:true,frage:null,st:[],belegt:false},ent=async(k,o)=>K.zu(key,k,te.encode(JSON.stringify(o)));
  g.lies=async k=>{const o=kv.get(k);return o?IMSWache.json(await K.auf(key,k,o)):undefined};g.setz=async(k,o)=>{S.mark(k);kv.set(k,await ent(k,o))};g.setzB=async(k,b)=>{S.mark(k);kv.set(k,await K.zu(key,k,b))};g.weg=k=>{S.mark(k);kv.delete(k)};
  S.attach({key:()=>g.offen?key:null,kkeys:async()=>[...kv.keys()],getB:async k=>{const o=kv.get(k);return o?K.auf(key,k,o):null},getJ:async k=>await g.lies(k)??null,putJ:async(k,o)=>kv.set(k,await ent(k,o)),enc:(k,b)=>K.zu(key,k,b),tx:async(P,W)=>{for(const[k,v]of P)kv.set(k,v);for(const k of W)kv.delete(k)},zeig:s=>g.st.push(s),offen:()=>'doc:keins',flush:async()=>{},stand:()=>'x',belegt:()=>g.belegt,dateiNeu(){},erstes:w=>w,uebernehmen:async(s,P)=>{for(const[k,v]of P)kv.set(k,v);return true},widerspruch:Q=>g.frage=Q});
  g.ruhe=async()=>{for(let i=0;i<400;i++){await new Promise(r=>setTimeout(r,15));const s=S.stand();if(s.s==='fehler'||s.s==='offline'||s.s==='frage'||s.s==='ok'&&!s.offen&&i>6)return s}return S.stand()};g.runde=async()=>{await S.runde();return g.ruhe()};
  g.verb=async pw=>{const u=await S.start(false);g.url=new URL(u);const a=await S.einloesen('CODE');await S.verbinden(a,pw);return g.ruhe()};return g}
// ====== Böse Cloud: der Angreifer besitzt Dropbox und manipuliert D.f nach Belieben ======
(async () => {
  const PW = 'zwölf gute Zeichen', snapshot = {};
  const h = await geraet('H'), l = await geraet('L');
  await h.setz('wsp', { list: [{ id: 't1', docs: [{ id: 'd1' }] }], act: 't1' });
  await h.setz('doc:d1', DATA('Beispielstahl AG, Detektor geprüft'));
  await h.setzB('f:b1', K.zufall(3000));
  await h.verb(PW); await h.ruhe();
  await l.verb(PW); await l.ruhe();
  // Sollzustand von H merken (entschlüsselter Inhalt)
  const soll = { wsp: JSON.stringify(await h.lies('wsp')), doc: (await h.lies('doc:d1')).ans.p1.text, foto: !!h.kv.get('f:b1') };
  let angriffe = 0, treffer = 0;
  const intakt = async () => {
    const w = JSON.stringify(await h.lies('wsp').catch(() => null)), d = (await h.lies('doc:d1').catch(() => ({ ans: { p1: {} } }))).ans.p1.text, f = !!h.kv.get('f:b1');
    return w === soll.wsp && d === soll.doc && f === soll.foto;
  };
  const pruef = async name => {
    angriffe++;
    let crash = null;
    try { await h.runde(); } catch (e) { crash = e; }
    if (crash) { treffer++; return console.log('TREFFER', name, '-> Absturz:', String(crash.message || crash).slice(0, 80)); }
    if (!(await intakt())) { treffer++; return console.log('TREFFER', name, '-> H-Daten verfälscht oder verloren'); }
    console.log('abgewehrt:', name, '(' + h.S.stand().s + ')');
  };
  const dateien = () => [...D.f.keys()].filter(n => n.endsWith('.ims'));

  // 1) Rückrollen: alte Fassung einer Datei zurückspielen, nachdem H sie geändert hat
  const n1 = dateien()[0], alt = new Uint8Array(D.f.get(n1).b);
  await h.setz('doc:d1', DATA('Beispielstahl AG, Detektor geprüft und getauscht')); await h.runde();
  soll.doc = 'Beispielstahl AG, Detektor geprüft und getauscht';
  D.f.set(n1, { rev: 'r' + ++D.nr, b: alt }); // Angreifer legt die ALTE Fassung zurück
  await pruef('Rückrollen auf alte Fassung');

  // 2) Vertauschen: Inhalt von Datei A unter den Namen von Datei B
  const ds = dateien(); if (ds.length >= 2) { D.f.set(ds[0], { rev: 'r' + ++D.nr, b: new Uint8Array(D.f.get(ds[1]).b) }); }
  await pruef('Dateien vertauschen');

  // 3) Abschneiden
  for (const n of dateien()) D.f.set(n, { rev: 'r' + ++D.nr, b: D.f.get(n).b.slice(0, 20) });
  await pruef('Dateien abschneiden');

  // 4) Bit kippen
  await h.setz('doc:d1', DATA('neu ' + Date.now())); await h.runde(); soll.doc = (await h.lies('doc:d1')).ans.p1.text;
  for (const n of dateien()) { const b = new Uint8Array(D.f.get(n).b); b[b.length - 1] ^= 1; D.f.set(n, { rev: 'r' + ++D.nr, b }); }
  await pruef('Bit kippen');

  // 5) Gefälschte Datei mit fremdem Schlüssel unter gültigem Namen
  const fremdKey = await K.ausRoh(K.zufall(32)), gef = await K.paket(fremdKey, dateien()[0] || 'x', { k: 'doc:d1', t: Date.now(), g: 'Handy', c: 1e15 }, te.encode('ANGRIFF'));
  D.f.set(dateien()[0], { rev: 'r' + ++D.nr, b: gef });
  await pruef('Gefälschte Datei (fremder Schlüssel)');

  // 6) Riesendatei (über der Grenze)
  D.f.set('riesig' + '0'.repeat(34) + '.ims', { rev: 'r' + ++D.nr, b: new Uint8Array(260 * 1048576) });
  await pruef('Riesendatei 260 MB');
  D.f.delete([...D.f.keys()].find(n => n.startsWith('riesig')));

  // 7) Flut aus 200 gefälschten Dateien
  for (let i = 0; i < 200; i++) D.f.set('flut' + i + '0'.repeat(34) + '.ims', { rev: 'r' + ++D.nr, b: await K.paket(fremdKey, 'x', { k: 'doc:x', t: 1, g: 'Handy', c: 1 }, K.zufall(50)) });
  await pruef('Flut aus 200 Fremddateien');

  // 8) Tresor fälschen: ein drittes, frisches Gerät darf sich damit nicht täuschen lassen
  const tre = D.f.get('tresor.json'); let treSicher = 'kein tresor';
  if (tre) {
    D.f.set('tresor.json', { rev: 'r' + ++D.nr, b: (() => { const b = new Uint8Array(tre.b); for (let i = 0; i < b.length; i++) b[i] ^= 7; return b; })() });
    const m = await geraet('M'); let f = null;
    try { const u = await m.S.start(false); const a = await m.S.einloesen('CODE'); await m.S.verbinden(a, PW); await m.ruhe(); } catch (e) { f = e; }
    const fremdOffen = m.S.stand().s === 'ok' && !f;
    treSicher = fremdOffen ? 'FENSTER AUF' : 'abgewehrt';
  }
  angriffe++; if (treSicher === 'FENSTER AUF') { treffer++; console.log('TREFFER Tresor gefälscht -> fremdes Gerät kam rein'); } else console.log('abgewehrt: Tresor fälschen (' + treSicher + ')');

  console.log('\n==== Böse Cloud:', angriffe, 'Angriffe,', treffer, 'echte Treffer ====');
  process.exit(treffer ? 1 : 0);
})();
