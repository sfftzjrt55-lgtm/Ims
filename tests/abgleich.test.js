// Angriffe auf den Abgleich, mit nachgebautem Dropbox im Arbeitsspeicher: node tests/abgleich.test.js
const{lade,ok,wehrt,ende,sp}=require('./lade');lade('wache.js','krypto.js','sync.js');const K=IMSKrypto,te=new TextEncoder(),SYQ=require('fs').readFileSync(require('path').join(__dirname,'..','sync.js'),'utf8');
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
const bild=g=>JSON.stringify([...g.kv].filter(([k])=>!/^sy/.test(k)).map(([k,o])=>[k,K.hex(o.iv)]).sort());
(async()=>{
const h=await geraet('H'),l=await geraet('L'),PW='zwölf Zeichen reichen';await h.setz('wsp',{list:[{id:'t1',docs:[{id:'d1'}]}],act:'t1'});await h.setz('doc:d1',DATA('Beispielstahl'));await h.setzB('f:b1',K.zufall(5000));
ok(D.ruf.size===0,'ohne Verbindung nichts gesendet');let s=await h.verb(PW);ok(s.s==='ok','Handy verbunden',s);
// Anmeldung
const q=h.url.searchParams;ok(h.url.origin==='https://www.dropbox.com'&&q.get('code_challenge_method')==='S256'&&q.get('code_challenge').length===43&&q.get('state').length>=20,'PKCE');ok(q.get('scope')==='account_info.read files.metadata.read files.content.read files.content.write','nur nötige Rechte');ok(!q.has('client_secret')&&D.tok.client_secret===undefined,'kein Geheimnis');ok(!h.ls.has('ims-dbx'),'Prüfwert gelöscht');
ok([...D.ruf].every(o=>/^https:\/\/(api|content)\.dropboxapi\.com$/.test(o)),'nur Dropbox',[...D.ruf]);{const roh=Buffer.concat([...D.f.values()].map(x=>Buffer.from(x.b)));ok(!/Beispielstahl|wsp|doc:|Kunde|GEHEIM/.test(roh.toString('latin1')),'Klartext in Dropbox')}ok([...D.f.keys()].every(n=>n==='tresor.json'||/^[0-9a-f]{40}\.ims$/.test(n)),'Dateinamen');
ok(!/GEHEIM|Beispiel/.test(JSON.stringify([...h.ls])),'Klartext in localStorage',[...h.ls]);
await wehrt('falsches Abgleich-Passwort',async()=>{const x=await geraet('X');await x.S.start(false);await x.S.verbinden(await x.S.einloesen('C'),'falsch falsch falsch')},'pw');
s=await l.verb(PW);ok(s.s==='ok'&&(await l.lies('doc:d1')).ans.p1.text==='Beispielstahl','Laptop hat alles',s);ok(l.kv.has('f:b1'),'Bild da');
const N=await(async()=>{const m={};for(const[n]of D.f){for(const k of['wsp','doc:d1','f:b1']){}}return m})(),name=async k=>{const y=await h.lies('sy');return Object.keys(y.st).find(n=>y.st[n].k===k)};const nd=await name('doc:d1'),nw=await name('wsp'),nf=await name('f:b1');
// Änderung wandert
await h.setz('doc:d1',DATA('Fassung 2'));await h.runde();await l.runde();ok((await l.lies('doc:d1')).ans.p1.text==='Fassung 2','Änderung kommt an');const alt=D.f.get(nd).b;await h.setz('doc:d1',DATA('Fassung 3'));await h.runde();await l.runde();ok((await l.lies('doc:d1')).ans.p1.text==='Fassung 3','Fassung 3');
const leg=(n,b)=>D.f.set(n,{rev:'r'+(++D.nr),b});
async function angriff(t,n,b,muster){const gut=D.f.get(n),v=bild(l),vor=D.log.length;leg(n,b);const s=await l.runde();ok(s.s==='fehler',t+': nicht angehalten',s);ok(muster.test(s.t),t+': Meldung',s.t);ok(bild(l)===v,t+': Daten wurden verändert');ok(D.log.length===vor,t+': etwas gesendet');ok(!/sl\.|GEHEIM|[0-9a-f]{40}|rev:/.test(s.t),t+': Meldung verrät zu viel');D.f.set(n,{rev:'r'+(++D.nr),b:gut.b});const z=await l.runde();ok(z.s==='ok',t+': danach wieder gut',z)}
await angriff('ältere Fassung zurückgelegt',nd,alt,/ältere Fassung/);const kp=(b,i)=>{const a=b.slice();a[i]^=1;return a};
await angriff('Bit geändert',nd,kp(D.f.get(nd).b,40),/beschädigt/);await angriff('Prüfwert abgeschnitten',nd,D.f.get(nd).b.slice(0,-1),/beschädigt/);await angriff('leere Datei',nd,new Uint8Array(0),/beschädigt|Version/);await angriff('Datei vertauscht',nd,D.f.get(nw).b,/beschädigt/);await angriff('neuere Version',nd,(()=>{const a=D.f.get(nd).b.slice();a[4]=9;return a})(),/neueren App-Version/);await angriff('Bild vertauscht',nf,D.f.get(nd).b,/beschädigt/);
// Echter Schlüssel, aber böser Inhalt (zum Beispiel ein übernommenes zweites Gerät)
const y=await h.lies('sy'),A=await K.abgleich(K.ub64(y.K)),bau=async(n,k,txt,c=Date.now()+9e6)=>K.paket(A.daten,n,{k,t:Date.now(),g:'Handy',c},te.encode(txt));
for(const[t,txt,m]of[['Prototype Pollution','{"list":[],"__proto__":{"admin":true}}',/unerlaubte Felder/],['JSON-Bombe','['.repeat(1e5)+']'.repeat(1e5),/verschachtelt/],['falscher Aufbau','{"list":"weg"}',/Aufbau/],['kein JSON','hallo',/beschädigt/]])await angriff(t,nw,await bau(nw,'wsp',txt),m);
await angriff('falscher Name im Kopf',nd,await bau(nd,'wsp','{"list":[]}'),/passt nicht/);await angriff('verbotener Eintrag',nd,await bau(nd,'salt','{}'),/passt nicht/);await angriff('ohne Zähler',nd,await K.paket(A.daten,nd,{k:'doc:d1',t:1,g:'Handy'},te.encode('{}')),/passt nicht/);
// Rückstufung auf das alte Format
{const h0=te.encode(JSON.stringify({k:'doc:d1',t:1,g:'Handy'})),b=te.encode('{"ans":{}}'),a=new Uint8Array(4+h0.length+b.length);new DataView(a.buffer).setUint32(0,h0.length);a.set(h0,4);a.set(b,4+h0.length);const g=await K.gcmZu(A.daten,nd,a),o=new Uint8Array(12+g.ct.byteLength);o.set(g.iv);o.set(new Uint8Array(g.ct),12);await angriff('altes Format untergeschoben',nd,o,/veraltete Version/)}
// Fremde Dateinamen werden nicht einmal geladen
{const v=bild(l);for(const n of['../../evil.json','..\\evil.ims','evil.json','AAAA.ims','__proto__','a'.repeat(39)+'g.ims'])leg(n,te.encode('{"list":[]}'));const s=await l.runde();ok(s.s==='ok'&&bild(l)===v,'fremde Dateinamen',s);for(const n of[...D.f.keys()])if(n!=='tresor.json'&&!/^[0-9a-f]{40}\.ims$/.test(n))D.f.delete(n)}
// Gelöschtes darf nicht als alte Fassung zurückkommen
{await h.runde();const b=D.f.get(nf).b;await h.setz('wsp',{list:[{id:'t1',docs:[{id:'d1'}]}],act:'t1'});h.weg('f:b1');await h.runde();await h.runde();ok(!D.f.has(nf),'Bild gelöscht');await l.runde();ok(!l.kv.has('f:b1'),'auch am Laptop');leg(nf,b);const s=await l.runde();ok(s.s==='fehler'&&!l.kv.has('f:b1'),'Gelöschtes zurückgelegt',s);D.f.delete(nf);await l.runde()}
// Verschiedene Uhren: eine langsam gehende Uhr darf nicht als Angriff gelten
{const dn=Date.now;await h.setz('doc:d1',DATA('Uhr vor'));await h.runde();await l.runde();Date.now=()=>dn()-864e5;await l.setz('doc:d1',DATA('Uhr nach'));const s=await l.runde();Date.now=dn;const z=await h.runde();ok(s.s==='ok'&&z.s==='ok'&&(await h.lies('doc:d1')).ans.p1.text==='Uhr nach','Uhr geht nach',[s,z])}
// Beide ändern dieselbe Stelle: fragen statt überschreiben
{await h.setz('doc:d1',DATA('vom Handy'));await l.setz('doc:d1',DATA('vom Laptop'));await h.runde();const s=await l.runde();ok(s.s==='frage'&&(await l.lies('doc:d1')).ans.p1.text==='vom Laptop','Widerspruch',s);await new Promise(r=>setTimeout(r,80));ok(l.frage&&l.frage.length===1,'es wird gefragt');l.S.waehle(l.frage.map(x=>({...x,w:'l'})));await new Promise(r=>setTimeout(r,80));await l.runde();await h.runde();ok((await h.lies('doc:d1')).ans.p1.text==='vom Laptop','Antwort gilt überall')}
// Sperren verwirft alles
{h.offen=false;h.S.lock();const n=D.log.length;await h.S.runde();ok(D.log.length===n&&!h.S.verbunden(),'gesperrt: kein Abgleich');h.offen=true;await h.S.unlock();ok(h.S.verbunden(),'wieder da')}
// Trennen
D.netz=false;ok(await h.S.trennen(false)===false&&!h.kv.has('sy')&&!h.S.verbunden(),'ohne Internet: lokal gelöscht und gemeldet');D.netz=true;D.wider=false;ok(await l.S.trennen(false)===true&&D.wider&&!l.kv.has('sy'),'widerrufen und gelöscht');ok(![...l.kv.keys()].some(k=>k.startsWith('sy')),'keine Reste');
ok(!LOG.length,'Protokoll',LOG);ok(({}).admin===undefined,'nichts verseucht');ende()})().catch(e=>{console.log('FALSCH',e);process.exit(1)});
