// Angriffe auf die Verschlüsselung: node tests/krypto.test.js
const{lade,ok,wehrt,ende}=require('./lade');lade('wache.js','krypto.js');const K=IMSKrypto,te=new TextEncoder(),td=new TextDecoder(),kippe=(b,i)=>{const a=new Uint8Array(b).slice();a[i<0?a.length+i:i]^=1;return a};
(async()=>{
const salt=K.zufall(16),k=await K.ableiten('blauer Kran im Regen',salt),k2=await K.ableiten('blauer Kran im Regem',salt),t=te.encode('Geheime Messwerte');
// Eintrag im Gerät
const o=await K.zu(k,'doc:1',t);ok(td.decode(await K.auf(k,'doc:1',o))==='Geheime Messwerte','hin und zurück');ok(o.v===2&&o.iv.length===12&&o.ct.byteLength===t.length+16,'Aufbau');ok(!k.extractable,'Schlüssel nicht auslesbar');
await wehrt('Bit im Geheimtext',()=>K.auf(k,'doc:1',{...o,ct:kippe(o.ct,0).buffer}),'K-ECHT');await wehrt('Bit im Prüfwert',()=>K.auf(k,'doc:1',{...o,ct:kippe(o.ct,-1).buffer}),'K-ECHT');await wehrt('Bit im Nonce',()=>K.auf(k,'doc:1',{...o,iv:kippe(o.iv,3)}),'K-ECHT');
for(const n of[1,8,15,16,17])await wehrt('abgeschnitten um '+n,()=>K.auf(k,'doc:1',{...o,ct:o.ct.slice(0,o.ct.byteLength-n)}),['K-ECHT','K-FORM']);
await wehrt('Eintrag vertauscht',()=>K.auf(k,'doc:2',o),'K-ECHT');await wehrt('falsches Passwort',()=>K.auf(k2,'doc:1',o),'K-ECHT');await wehrt('leerer Nonce',()=>K.auf(k,'doc:1',{...o,iv:new Uint8Array(0)}),'K-FORM');await wehrt('leerer Geheimtext',()=>K.auf(k,'doc:1',{...o,ct:new ArrayBuffer(0)}),'K-FORM');await wehrt('Eintrag fehlt',()=>K.auf(k,'doc:1',null),'K-FORM');
await wehrt('Version entfernt (Rückstufung)',()=>K.auf(k,'doc:1',{iv:o.iv,ct:o.ct}),'K-VERSION');await wehrt('Version entfernt, alte erlaubt',()=>K.auf(k,'doc:1',{iv:o.iv,ct:o.ct},true),'K-ECHT');await wehrt('unbekannte Version',()=>K.auf(k,'doc:1',{...o,v:3},true),'K-VERSION');
// Einträge von vor 2.18 (ohne Bindung an den Namen) nur, solange erlaubt
{const iv=K.zufall(12),ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,t);ok(td.decode(await K.auf(k,'x',{iv,ct},true))==='Geheime Messwerte','alter Eintrag lesbar');await wehrt('alter Eintrag nach der Umstellung',()=>K.auf(k,'x',{iv,ct}),'K-VERSION')}
// Ableitung
await wehrt('leeres Salt',()=>K.ableiten('abc',new Uint8Array(0)),'K-SALT');await wehrt('kurzes Salt',()=>K.ableiten('abc',K.zufall(8)),'K-SALT');await wehrt('leeres Passwort',()=>K.ableiten('',salt),'K-PW');for(const it of[1,599999,2000001,1e12,1.5e6+.5,'600000',NaN,null])await wehrt('Rundenzahl '+it,()=>K.ableiten('abc',salt,it),'K-RUNDEN');
// Zufall: kein Nonce doppelt
{const S=new Set();for(let i=0;i<20000;i++)S.add(K.hex((await K.gcmZu(k,'a',t)).iv));ok(S.size===20000,'Nonce doppelt')}
{const S=new Set();for(let i=0;i<20000;i++)S.add(K.kennung(12));ok(S.size===20000&&[...S].every(s=>/^[0-9a-z]{12}$/.test(s)),'Kennungen')}
// Datei in Dropbox
const raw=K.zufall(32),A=await K.abgleich(raw),nam=await K.dateiname(A.namen,'doc:1'),nam2=await K.dateiname(A.namen,'doc:2'),kopf={k:'doc:1',t:5,g:'Handy',c:7},p=await K.paket(A.daten,nam,kopf,t);ok(/^[0-9a-f]{40}\.ims$/.test(nam)&&nam!==nam2,'Dateiname verrät nichts');ok(!Buffer.from(p).includes('Geheime')&&!Buffer.from(p).includes('doc:'),'nichts im Klartext');
{const r=await K.auspacken(A.daten,nam,p);ok(r.v===2&&r.h.c===7&&td.decode(r.b)==='Geheime Messwerte','Paket hin und zurück')}
for(let i=0;i<p.length;i++){let e=null;try{await K.auspacken(A.daten,nam,kippe(p,i))}catch(q){e=q}if(!e||e.name!=='IMSFehler'){ok(false,'Paket: Bit in Byte '+i+' nicht abgewehrt');break}if(i===p.length-1)ok(true,'')}
await wehrt('Paket unter fremdem Namen',()=>K.auspacken(A.daten,nam2,p),'K-ECHT');for(const n of[0,3,5,16,20,33])await wehrt('Paket gekürzt auf '+n,()=>K.auspacken(A.daten,nam,p.slice(0,n)),['K-ECHT','K-FORM','K-VERSION']);await wehrt('Paket neuerer Version',()=>{const a=p.slice();a[4]=3;return K.auspacken(A.daten,nam,a,true)},'K-VERSION');
// Tresor
const T=await K.tresorNeu('ein langes Abgleichwort',raw);ok(K.hex(await K.tresorAuf(T,'ein langes Abgleichwort'))===K.hex(raw),'Tresor');await wehrt('Tresor: falsches Passwort',()=>K.tresorAuf(T,'falsch'),'pw');await wehrt('Tresor: Runden gesenkt',()=>K.tresorAuf({...T,it:1000},'ein langes Abgleichwort'),'K-RUNDEN');await wehrt('Tresor: Runden riesig',()=>K.tresorAuf({...T,it:4e9},'ein langes Abgleichwort'),'K-RUNDEN');await wehrt('Tresor: Runden geändert',()=>K.tresorAuf({...T,it:600001},'ein langes Abgleichwort'),'pw');await wehrt('Tresor: leeres Salt',()=>K.tresorAuf({...T,salt:''},'x'),'K-SALT');await wehrt('Tresor: auf Version 1 gestellt',()=>K.tresorAuf({...T,v:1},'ein langes Abgleichwort'),'pw');await wehrt('Tresor: kein Text',()=>K.tresorAuf({v:2,it:6e5,salt:{},iv:1,ct:null},'x'),['K-FORM','K-SALT']);
ende()})();
