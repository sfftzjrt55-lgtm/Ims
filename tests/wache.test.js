// Angriffe mit präparierten Daten: node tests/wache.test.js
const{lade,ok,wehrt,ende,W}=require('./lade'),path=require('path');lade('wache.js');globalThis.JSZip=require(path.join(W,'jszip.min.js'));const A=IMSWache;
(async()=>{
for(const s of['{"__proto__":{"admin":true}}','{"a":[{"__proto__":{"x":1}}]}','{"\\u005f_proto__":{"admin":true}}','{"constructor":{"prototype":{"admin":true}}}','{"a":{"constructor":{"prototype":{"x":1}}}}'])await wehrt('Feldname '+s,()=>A.json(s),'W-FELD');
for(const s of['{"constructor":"Bauer"}','{"prototype":1}'])await wehrt('streng '+s,()=>A.json(s,{streng:true}),'W-FELD');ok(A.json('{"regel":{"constructor":"Konstrukteur","prototype":"Prototyp"}}').regel.prototype==='Prototyp','Fachwörter in eigenen Daten bleiben erlaubt');ok(({}).admin===undefined,'nichts verseucht');
await wehrt('JSON-Bombe',()=>A.json('['.repeat(2e5)+']'.repeat(2e5)),'W-TIEF');await wehrt('Objekt-Bombe',()=>A.json('{"a":'.repeat(1e5)+'1'+'}'.repeat(1e5)),'W-TIEF');ok(A.json(JSON.stringify({t:'[[[['.repeat(100)+'"{'})).t.length===402,'Klammern im Text zählen nicht');await wehrt('kaputt',()=>A.json('{"a":'),'W-JSON');await wehrt('zu groß',()=>A.json('"'+'x'.repeat(2000)+'"',{max:1000}),'W-GROSS');
for(const[k,o]of[['wsp',{list:{}}],['wsp',{list:[{docs:'x'}]}],['wsp',[]],['wsp',null],['zeit',{list:'x'}],['doc:1',{points:{}}],['doc:1',{ans:[]}],['meta','x'],['lib',{items:[]}],['sy',{K:5}]])await wehrt('Aufbau '+k+' '+JSON.stringify(o),()=>A.form(k,o),'W-FORM');ok(A.form('wsp',{list:[{docs:[]}],plan:null}).list.length===1,'gültiger Aufbau');ok(A.form('hi:x',[1])[0]===1,'ohne festen Aufbau');
// ZIP
const z=async f=>{const q=new JSZip();f(q);return q.generateAsync({type:'uint8array',compression:'DEFLATE'})};ok((await A.zip(await z(q=>q.file('word/document.xml','<a/>')))).file('word/document.xml'),'gültiges ZIP');await wehrt('kein ZIP',()=>A.zip(new Uint8Array([1,2,3])),'W-ZIP');
await wehrt('zu viele Dateien',async()=>A.zip(await z(q=>{for(let i=0;i<6100;i++)q.file('a'+i,'')})),'W-BOMBE');{const b=await z(q=>q.file('a','x'.repeat(5e6)));ok(b.length<2e4,'Bombe ist klein');const d=new DataView(b.buffer);let p=-1;for(let i=b.length-46;i>0;i--)if(d.getUint32(i,true)===0x02014b50){p=i;break}d.setUint32(p+24,0xE0000000,true);await wehrt('ZIP-Bombe',()=>A.zip(b),'W-BOMBE')}
{const b=await z(q=>q.file('xx/xx/evil.json','{}')),t=Buffer.from(b);for(let i;(i=t.indexOf('xx/xx/evil'))>=0;)t.write('../../evil',i);await wehrt('Pfad nach oben',()=>A.zip(new Uint8Array(t)),['W-PFAD','W-ZIP'])}
// XML
globalThis.DOMParser=class{parseFromString(s){return s}};await wehrt('XML mit Entitäten',()=>A.xml('<!DOCTYPE x [<!ENTITY a "aaa">]><x>&a;</x>'),'W-XML');ok(A.xml('<x/>')==='<x/>','XML ok');
ok(A.zuGross({name:'a.xfdf',size:41*1048576})===40&&A.zuGross({name:'a.docx',size:1e6})===0&&A.zuGross({name:'S.imsb',size:4e9})===0,'Dateigrößen');
// Fehlertexte: nichts aus dem Inneren
for(const e of[new TypeError("Cannot read properties of undefined (reading 'rt') at sync.js:12"),new Error('Token sl.ABCDEF'),new DOMException('x','OperationError'),null,'text'])ok(/^(Unerwarteter Fehler F-[0-9A-F]{4})$/.test(fehlerText(e)),'Fehlertext',fehlerText(e));ok(fehlerText(new IMSFehler('Hallo'))==='Hallo','eigener Fehler');
ende()})();
