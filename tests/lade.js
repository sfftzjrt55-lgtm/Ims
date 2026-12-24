// Hilfe für die Sicherheitstests: lädt App-Dateien ohne Browser. Alle Daten sind erfunden.
const fs=require('fs'),path=require('path'),vm=require('vm'),W=path.join(__dirname,'..');
globalThis.window=globalThis;const sp=new Map();globalThis.localStorage={getItem:k=>sp.has(k)?sp.get(k):null,setItem:(k,v)=>sp.set(k,String(v)),removeItem:k=>sp.delete(k),_:sp};
globalThis.addEventListener=()=>{};globalThis.document={addEventListener(){},visibilityState:'visible'};globalThis.location={origin:'https://test.invalid',pathname:'/',search:''};globalThis.history={replaceState(){}};
const{wo,lies}=require('./wo');
const lade=(...f)=>f.forEach(x=>vm.runInThisContext(lies(x)+'\n;if(typeof IMSFehler!=="undefined")globalThis.IMSFehler=IMSFehler,globalThis.fehlerText=fehlerText;',{filename:x}));
let n=0,x=0;const ok=(b,t,z)=>{n++;if(!b){x++;console.log('FALSCH',t,z===undefined?'':z)}},ende=()=>{console.log(n+' Prüfungen, '+x+' falsch');process.exit(x?1:0)};
// Der Angriff muss scheitern, und zwar mit einem eigenen, verständlichen Fehler
const wehrt=async(t,fn,code)=>{let e=null;try{await fn()}catch(q){e=q}ok(e,t+': wurde NICHT abgewehrt');if(e){ok(e.name==='IMSFehler',t+': fremder Fehler',e.name+' '+e.message);if(code)ok([].concat(code).includes(e.c),t+': Code',e.c);const m=fehlerText(e);ok(!/[0-9a-f]{20}|[A-Za-z0-9+/]{32}|\/home|\.js:|undefined|\[object/.test(m),t+': Meldung verrät zu viel',m)}};
module.exports={lade,ok,wehrt,ende,W,sp,wo,lies};
