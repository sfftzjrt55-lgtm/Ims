/* IMS IBN & Bericht 2.10.0 */
{
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const xe=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
const te=new TextEncoder(),td=new TextDecoder();
const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const NS={w:W,wp:'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing',a:'http://schemas.openxmlformats.org/drawingml/2006/main',pic:'http://schemas.openxmlformats.org/drawingml/2006/picture',r:'http://schemas.openxmlformats.org/officeDocument/2006/relationships',w14:'http://schemas.microsoft.com/office/word/2010/wordml'};
const PH=/\{\{\s*([^{}]+?)\s*\}\}|«([^«»]+)»|\[\[([^\[\]]+)\]\]/g;
const pad=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};

// ---------- verschlüsselter Speicher (IndexedDB) ----------
let _db;function idb(){return _db||(_db=new Promise((res,rej)=>{const r=indexedDB.open('formular-assistent',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}))}
async function tx(mode,fn){const d=await idb();return new Promise((res,rej)=>{const t=d.transaction('kv',mode);const r=fn(t.objectStore('kv'));t.oncomplete=()=>res(r?.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})}
const kget=k=>tx('readonly',s=>s.get(k)),kput=(k,v)=>{if(SY)SY.mark(k);return tx('readwrite',s=>s.put(v,k))},kdel=k=>{if(SY)SY.mark(k);return tx('readwrite',s=>s.delete(k))},ktx=(L,W)=>tx('readwrite',s=>{for(const[k,v]of L)s.put(v,k);for(const k of W)s.delete(k)}),kclear=()=>tx('readwrite',s=>s.clear()),kkeys=()=>tx('readonly',s=>s.getAllKeys()),kall=(L,leer)=>tx('readwrite',s=>{if(leer)s.clear();for(const[k,v]of L)s.put(v,k)});
let KEY=null,lockT=null,SY_ZU=false;const SY=window.IMSSync||null;
async function derive(pw,salt){const k=await crypto.subtle.importKey('raw',te.encode(pw),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function encB(bytes,key=KEY){const iv=crypto.getRandomValues(new Uint8Array(12));return{iv,ct:await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes)}}
async function decB(o,key=KEY){return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:o.iv},key,o.ct))}
const putB=async(k,b)=>kput(k,await encB(b)),getB=async k=>{const o=await kget(k);return o?decB(o):null};
const putJ=async(k,o)=>SY_ZU&&/^(meta|wsp|zeit|lib|doc:|al:)/.test(k)?undefined:putB(k,te.encode(JSON.stringify(o))),getJ=async k=>{const b=await getB(k);return b?JSON.parse(td.decode(b)):null};
let saveQ=Promise.resolve();let saveErr=0;const queue=fn=>(saveQ=saveQ.then(fn).catch(e=>{$('secMsg').textContent='Speichern fehlgeschlagen: '+e.message;if(KEY&&Date.now()-saveErr>60000){saveErr=Date.now();ask('Speichern fehlgeschlagen',`<p>Die letzte Eingabe wurde nicht gespeichert.${/quota/i.test(e.name+e.message)?' Der Speicher des Handys ist voll. Gib Platz frei oder lösche fertige Aufträge.':''}</p><p class="mut">${esc(e.message)}</p>`,[['ok','Verstanden','pri']])}}));

// ---------- Zustand ----------
const fresh=()=>({tplName:null,points:[],ans:{},idx:0,set:{speak:true,rec:false,norm:true,korr:true,wh:false,whSmall:false,th:'auto',gross:false},lang:'de',chaps:[],del:[],job:{kind:null,name:''},extra:{fa:[],ec:[]},eid:null,did:null});
const ZT=window.IMSZeit||null,RK=window.IMSReise||null,KO=window.IMSKorr;
let S=fresh(),tplBytes=null;const urls={};
// Beim Erzeugen mehrerer Dokumente wird S kurz ausgetauscht (withDoc); gespeichert wird immer der Stand auf dem Bildschirm (SW).
let SW=null;const snapS=()=>JSON.parse(JSON.stringify(SW?SW.S:S));
let mt;function saveMeta(){if(SW)return;schedPrev();clearTimeout(mt);mt=setTimeout(flushMeta,400)}
function flushMeta(){clearTimeout(mt);if(!KEY||SW)return;syncDoc();const snap=snapS();queue(()=>putJ('meta',snap))}
const A=pid=>S.ans[pid]||(S.ans[pid]={text:'',check:null,files:[]});
const cur=()=>S.points[S.idx];

// ---------- Sperre ----------
async function showLock(msg){
  KEY=null;fenFrei();if(SY){SY.lock();$('syB').hidden=true;$('syBox').innerHTML=''}kLast=null;xKey='';KO.setOwn([]);KO.setExtra('');closeDlg(null);W_=null;SW=null;add=null;slAt=null;slMsg='';LIB={items:{},profil:null};pre=null;altD=null;akHide();for(const i of['akL','akStat','kalCard','akM'])$(i).innerHTML='';$('akS').value='';closeFull();document.body.classList.remove('schreib','has');$('hT').textContent='IMS IBN & Bericht';$('tplLine').textContent='';document.body.style.removeProperty('--an');for(const i of['nxCard','bakNote','boxCard','altCard','heuteCard','mehrA','side','doneBox','bauL','grpBar'])$(i).innerHTML='';$('bauT').value='';sigOn=false;sigP=null;drawSig();for(const i of['meV','meN','meP','meS'])$(i).value='';$('meView').innerHTML='';docEdit=false;placeStep();if(ZT)ZT.lock();if(RK)RK.lock();if(PL)PL.lock();ablLock();suZu();outN++;$('outPrev').innerHTML='';for(const i of['wocheCard','miniCard','zmCal'])$(i).innerHTML='';stopRec();if(window.IMSWhisper)IMSWhisper.lock();try{speechSynthesis.cancel()}catch(e){}
  S=fresh();tplBytes=null;for(const k in urls){URL.revokeObjectURL(urls[k]);delete urls[k]}
  ['thumbs','plist','pwBox','newBox','cleanBox','cleanHint','docView','docs','addBox','tripList','libList','mxBox','outDocs','korrBox'].forEach(i=>$(i).innerHTML='');for(const k in rowsCache)delete rowsCache[k];for(const k in tplUrls){if(tplUrls[k])URL.revokeObjectURL(tplUrls[k]);delete tplUrls[k]}$('ans').value='';$('tpl').value='';
  document.body.classList.add('locked');
  let neu=true;try{neu=!(await kget('salt'))}catch(e){}
  logoZeigen();$('lockTitle').textContent=neu?'Passwort festlegen':'Gesperrt';
  $('lockText').textContent=neu?'Lege ein Passwort fest (mindestens 8 Zeichen). Damit wird alles auf diesem Gerät verschlüsselt. Ein vergessenes Passwort lässt sich nicht wiederherstellen.':'Gib dein Passwort ein, um deine Formulare zu entschlüsseln.';
  $('pw2wrap').hidden=!neu;$('lockBtn').textContent=neu?'Festlegen & starten':'Entsperren';
  $('lockBak').hidden=!neu;fidLock(neu);$('pw1').autocomplete=neu?'new-password':'current-password';$('pw1').value='';$('pw2').value='';$('lockErr').textContent=msg||'';
  if(!window.crypto?.subtle||!window.indexedDB)$('lockErr').textContent='Dieser Browser bietet hier keine Verschlüsselung oder keinen Speicher. Bitte in Chrome, Edge, Firefox oder Safari öffnen.';
  setTimeout(()=>{if(document.activeElement===document.body||document.activeElement===$('lockBtn'))$('pw1').focus()},50);
}
$('lockForm').onsubmit=async ev=>{ev.preventDefault();const pw=$('pw1').value,err=$('lockErr');if(!window.crypto?.subtle)return;
  $('lockBtn').disabled=true;err.textContent='Bitte warten …';
  try{await fenHol();const salt=await kget('salt');
    if(!salt){if(pw.length<8)throw new Error('Mindestens 8 Zeichen.');if(pw!==$('pw2').value)throw new Error('Passwörter stimmen nicht überein.');
      const s=crypto.getRandomValues(new Uint8Array(16));KEY=await derive(pw,s);await kput('salt',s);await putJ('meta',S)}
    else{const k=await derive(pw,salt);let m;try{const o=await kget('meta');m=JSON.parse(td.decode(await decB(o,k)))}catch(e){throw new Error('Falsches Passwort.')}
      KEY=k;S={...fresh(),...m,set:{...fresh().set,...m.set},job:{...fresh().job,...m.job},extra:{...fresh().extra,...m.extra}};tplBytes=S.tplName?await docBytes(S.did):null}
    await loadTrips();
    $('pw1').value='';$('pw2').value='';err.textContent='';if(window.IMSWhisper)IMSWhisper.unlock({getB,putB});if(ZT)try{await ZT.unlock()}catch(e){ZT.lock();$('secMsg').textContent='Die Arbeitszeiten konnten nicht gelesen werden. Der Bericht funktioniert weiter, gespeicherte Zeiten wurden nicht verändert.'}document.body.classList.remove('locked');renderAll();neuZeig();poke();if(window.IMSWhisper)whRefresh();setTimeout(loadKorr,1200);setTimeout(()=>KEY&&logoAus(),2500);setTimeout(async()=>{if(!KEY||!PL)return;await PL.erinnern();setTimeout(vorFrage,300)},1800);ordLaden();synStart();
  }catch(e){err.textContent=e.message}
  $('lockBtn').disabled=false};
function poke(){clearTimeout(lockT);if(KEY)lockT=setTimeout(()=>{saveMeta();saveQ.then(()=>showLock('Nach 15 Minuten ohne Eingabe automatisch gesperrt.'))},15*60000)}
for(const x of['pointerdown','keydown'])addEventListener(x,poke,true);
$('bLock').onclick=()=>{clearTimeout(mt);if(KEY){const snap=snapS();queue(()=>putJ('meta',snap))}saveQ.then(()=>showLock())};

// ---------- Word lesen ----------
const kids=(el,n)=>el?[...el.children].filter(c=>c.namespaceURI===W&&c.localName===n):[];
const kid=(el,n)=>kids(el,n)[0];
const all=(el,n)=>[...el.getElementsByTagNameNS(W,n)];
const wv=el=>el?(el.getAttributeNS(W,'val')||el.getAttribute('w:val')):null;
const wa=(el,n)=>el?(el.getAttributeNS(W,n)||el.getAttribute('w:'+n)):null;
const closestP=n=>{n=n.parentNode;while(n&&!(n.namespaceURI===W&&n.localName==='p'))n=n.parentNode;return n};
const ownText=p=>all(p,'t').filter(t=>closestP(t)===p).map(t=>t.textContent).join('');
async function openDocx(bytes){
  const z=await JSZip.loadAsync(bytes);const f=z.file('word/document.xml');if(!f)throw new Error('Das ist keine Word-Datei (.docx).');
  const xml=new DOMParser().parseFromString(await f.async('string'),'application/xml');
  if(xml.getElementsByTagName('parsererror').length)throw new Error('Word-Datei konnte nicht gelesen werden.');
  return{z,xml};
}
const guessType=l=>/bild|foto|photo|picture|abbildung|image|aufnahme|hardcop|screenshot/i.test(l)?'img':/messwert|messung|messdaten|messprotokoll|werte|measur/i.test(l)?'mess':'text';
function findPoints(xml){
  const body=xml.documentElement,found=[],mode=docMode(xml);
  if(!mode)realSdts(body).forEach((sdt,i)=>{
    if(sdt.getElementsByTagNameNS(W,'sdt').length)return;const content=kid(sdt,'sdtContent');if(!content||kids(content,'tr').length)return;
    const pr=kid(sdt,'sdtPr'),alias=wv(kid(pr,'alias')),tg=wv(kid(pr,'tag')),tag=tg&&!/^imsv:/.test(tg)?tg:null;
    const isCheck=[...(pr?.children||[])].some(c=>c.localName==='checkbox'),isPic=!!kid(pr,'picture');
    const ph=(tg&&/^imsv:/.test(tg))?tg.slice(5):all(content,'t').map(t=>t.textContent).join('').trim();
    let label=alias||tag||'';
    // Feld ohne Namen in einer Tabellenzeile (z. B. Datum „tt.mm.jj“): Beschriftung der Zeile nehmen
    if(!label&&!isCheck){const tc=up(sdt,'tc')||kids(content,'tc')[0],tr=up(sdt,'tr');const c0=tr&&kids(tr,'tc')[0];
      if(c0&&c0!==tc){let l=txtOf(c0).replace(/\s*:$/,'');if(/^[a-zäöü]/.test(l)){let r=tr.previousElementSibling;while(r){const t=kids(r,'tc')[0]&&txtOf(kids(r,'tc')[0]);if(t){l=t.split(' ')[0]+' '+l;break}r=r.previousElementSibling}}label=l}}
    found.push({id:'sdt:'+i,el:sdt,label:label||ph.slice(0,60)||('Feld '+(i+1)),hint:ph&&ph!==label?ph:'',kind:isCheck?'check':isPic?'img':'',noName:!alias&&!tag});});
  // mehrere unbenannte Kästchen in einem Absatz = eine Auswahl (z. B. „Arbeiten abgeschlossen: ☐ Ja ☐ Nein ☐ Prüfen“)
  const groups=new Map();for(const f of found)if(f.kind==='check'&&f.noName){const p=up(f.el,'p');if(p){if(!groups.has(p))groups.set(p,[]);groups.get(p).push(f)}}
  for(const [p,fs] of groups){if(fs.length<2)continue;const txt=x=>{let s='';for(const c of x.children){if(c.namespaceURI!==W)continue;if(c.localName==='sdt')s+='\u0001';else if(c.localName==='r')s+=[...c.children].map(n=>n.localName==='t'?n.textContent:n.localName==='tab'?' ':'').join('')}return s};
    const parts=txt(p).split('\u0001');const opts=fs.map((f,k)=>({i:+f.id.slice(4),label:tidy(parts[k+1]||'Option '+(k+1))}));
    const label=tidy(parts[0]).replace(/\s*:$/,'')||'Auswahl';fs.forEach(f=>f.skip=true);
    found.push({id:'pick:'+fs[0].id.slice(4),el:fs[0].el,label,hint:opts.map(o=>o.label).join(' / '),kind:'pick',opts})}
  if(!mode)all(body,'fldChar').forEach((fc,i)=>{if(wa(fc,'fldCharType')!=='begin')return;const ff=kid(fc,'ffData');if(!ff)return;
    const tIn=kid(ff,'textInput'),cb=kid(ff,'checkBox');if(!tIn&&!cb)return;const name=wv(kid(ff,'name'));const help=wv(kid(ff,'statusText'))||wv(kid(ff,'helpText'))||'';
    found.push({id:'ff:'+i,el:fc,label:help||name||('Formularfeld '+(i+1)),hint:help&&name?name:'',kind:cb?'check':''})});
  const seen=new Set();
  all(body,'p').forEach(p=>{for(const m of ownText(p).matchAll(PH)){const n=(m[1]||m[2]||m[3]).trim();if(seen.has(n))continue;seen.add(n);found.push({id:'ph:'+n,el:p,label:n,hint:'',kind:''})}});
  for(const r of layFind(xml))if(r.k==='m')found.push({id:r.id,el:r.el,label:r.label,hint:'',kind:'mx',lay:'m',rows:r.rows.map(q=>q.label),opts:OPT5});else found.push({id:r.id,el:r.el,label:r.label,opts:r.opts,opt:r.opt,nrows:r.rows?r.rows.filter(t=>!isClone(t)).length:undefined,hint:r.k==='g'?'Spalten: '+r.cols.join(' · '):r.hint,kind:r.type,lay:r.k,cols:r.cols,ctxT:r.k==='g'||r.k==='b'||r.k==='s'?r.hint:''});
  const list=found.filter(f=>!f.skip);
  list.sort((a,b)=>a.el===b.el?0:(a.el.compareDocumentPosition(b.el)&Node.DOCUMENT_POSITION_FOLLOWING)?-1:1);
  // Kapitel (Überschriften) – zum Löschen ganzer Abschnitte samt Eintrag im Inhaltsverzeichnis
  const bd=kid(body,'body')||body,chapOf=new Map();let curC='';for(const x of bd.children){if(isHead(x))curC=txtOf(x);chapOf.set(x,curC)}
  const topOf=el=>{let x=el;while(x.parentNode&&x.parentNode!==bd)x=x.parentNode;return x};
  for(const f of list){f.chap=isHead(f.el)?txtOf(f.el):(chapOf.get(topOf(f.el))||'')}
  const pts=list.map(({el,kind,noName,skip,ctxT,...p})=>({...p,ctx:p.lay?(p.lay==='g'?ctxT:''):ctxFor(p,el),type:kind||guessType(p.label+' '+p.hint)}));
  return mode==='wartung'?[anlPoint(),...pts]:pts;
}
function chapters(xml){const b=kid(xml.documentElement,'body')||xml.documentElement;return[...b.children].filter(isHead).map(txtOf)}
const tidy=s=>String(s||'').replace(/[\u2002\u00A0\s]+/g,' ').trim();
const up=(el,n)=>{let x=el.parentNode;while(x&&!(x.namespaceURI===W&&x.localName===n))x=x.parentNode;return x};
function ctxFor(pt,el){try{
  const kind=pt.id.split(':')[0],doc=el.ownerDocument;const mk=()=>{const r=doc.createElementNS(W,'w:r'),t=doc.createElementNS(W,'w:t');t.textContent=' … ';r.appendChild(t);return r};
  let txt='';const para=kind==='ph'?el:up(el,'p');
  if(para){const pc=para.cloneNode(true);
    if(kind==='sdt'){const t=all(pc,'sdt')[all(para,'sdt').indexOf(el)];if(t)t.replaceWith(mk())}
    else if(kind==='ff'){const fc=all(pc,'fldChar')[all(para,'fldChar').indexOf(el)];let x=fc.parentNode.nextElementSibling,sep=false;const rm=[];
      while(x){const f=all(x,'fldChar')[0],ty=f&&wa(f,'fldCharType');if(ty==='separate')sep=true;else if(ty==='end'){x.parentNode.insertBefore(mk(),x);break}else if(sep)rm.push(x);x=x.nextElementSibling}rm.forEach(n=>n.remove())}
    txt=all(pc,'t').filter(t=>closestP(t)===pc).map(t=>t.textContent).join('');
    if(kind==='ph')txt=txt.replace(PH,(m0,a,b,c)=>'ph:'+(a||b||c).trim()===pt.id?' … ':(a||b||c).trim());
    txt=tidy(txt);if(/^…?$/.test(txt))txt=''}
  const tc=up(el,'tc')||kids(kid(el,'sdtContent'),'tc')[0];const parts=[];
  if(tc){const tr=up(tc,'tr'),cells=tr?all(tr,'tc').filter(c=>up(c,'tr')===tr):[],i=cells.indexOf(tc);const tbl=tr&&up(tr,'tbl');const rows=tbl?all(tbl,'tr').filter(r=>up(r,'tbl')===tbl):[];
    const cellTxt=c=>tidy(all(c,'t').map(t=>t.textContent).join(''));
    if(rows[0]&&rows[0]!==tr){const h=rows[0]&&all(rows[0],'tc').filter(c=>up(c,'tr')===rows[0])[i];if(h)parts.push(cellTxt(h))}
    if(i>0)parts.push(cellTxt(cells[0]))}
  else if(!para||!txt){const start=para||el;let x=start.previousElementSibling;const plain=y=>y.localName==='p'&&tidy(ownText(y))&&!all(y,'sdt').length&&!all(y,'fldChar').length&&!PH.test(ownText(y))&&(PH.lastIndex=0,true);while(x&&!plain(x)){PH.lastIndex=0;x=x.previousElementSibling}PH.lastIndex=0;if(x)parts.push(tidy(ownText(x)))}
  if(txt)parts.push(txt);return [...new Set(parts.filter(Boolean))].join(' – ').slice(0,180)}catch(e){return''}
}
// ---------- IMS-Vorlagen: Felder aus Tabellen und Abschnitten ----------
// Erkennt: „Beschriftung: | leere Zelle“, Beschreibungs-Tabellen (fette Kopfzeile + leere Zeilen),
// Tabellen mit Spalten (fette Kopfzeile + leere Zeilen) und Abschnitte unter Überschriften mit leeren Zeilen (Bilder, Messwerte …).
// Ausgefüllte Bereiche werden in ein unsichtbares Inhaltssteuerelement „ims:<Anzahl Leerzeilen>:<Punkt>“ gepackt,
// damit „Bereinigen“ genau den Rohzustand wiederherstellen kann. Zusätzliche Tabellenzeilen tragen ein verstecktes Lesezeichen „_ims_add…“.
const IMS_RE=/^ims:(\d+)(?::(.*))?$/;
const tagOf=s=>wv(kid(kid(s,'sdtPr'),'tag'))||'';
const isIms=s=>!!s&&s.localName==='sdt'&&IMS_RE.test(tagOf(s));
const realSdts=el=>all(el,'sdt').filter(s=>!isIms(s)&&!inIms(s,null));
function inIms(n,stop){for(let x=n.parentNode;x&&x!==stop&&x.nodeType===1;x=x.parentNode)if(isIms(x))return true;return false}
function txtOf(el){let s='';(function w(n){for(const c of n.children){if(c.namespaceURI!==W)continue;const ln=c.localName;if(ln==='t')s+=c.textContent;else if(ln==='tab')s+=' ';else if(!(ln==='sdt'&&isIms(c)))w(c)}})(el);return tidy(s)}
const hasPic=el=>[...el.getElementsByTagNameNS(W,'drawing'),...el.getElementsByTagNameNS(W,'pict'),...el.getElementsByTagNameNS(W,'object')].some(d=>!inIms(d,el));
const blank=el=>!txtOf(el)&&!hasPic(el)&&!realSdts(el).filter(s=>el.contains(s)).length&&!all(el,'tbl').some(t=>!inIms(t,el));
const brk=p=>!!kid(kid(p,'pPr'),'sectPr')||all(p,'br').some(b=>wa(b,'type')==='page')||all(p,'fldChar').length>0;
const isHead=p=>p.localName==='p'&&/berschrift|heading/i.test(wv(kid(kid(p,'pPr'),'pStyle'))||'')&&!!txtOf(p);
function boldRow(tr){const rs=all(tr,'r').filter(r=>all(r,'t').some(t=>t.textContent.trim()));if(!rs.length)return false;return rs.every(r=>{const b=kid(kid(r,'rPr'),'b');return!!b&&!/^(0|false)$/.test(wv(b)||'')})}
const isClone=r=>all(r,'bookmarkStart').some(b=>/^_ims_add/.test(wa(b,'name')||''));
// ---------- Wartungscheckliste und Bereitschaft ----------
// Wartungscheckliste: Zeilen mit genau fünf Kästchen (I.O. … nicht vorhanden), „Bemerkungen:“ je Abschnitt, Angaben als „Text :“.
const isCb=s=>[...(kid(s,'sdtPr')?.children||[])].some(c=>c.localName==='checkbox');
const cb5=p=>{if(p.localName!=='p')return null;const c=all(p,'sdt').filter(isCb);return c.length===5?c:null};
const OPT5=['I.O.','nicht I.O.','behoben','nicht bearbeitet','nicht vorhanden'],NV=4;
const MODES=new WeakMap();
function docMode(xml){if(MODES.has(xml))return MODES.get(xml);const b=kid(xml.documentElement,'body')||xml.documentElement;let m='';
  if([...b.children].filter(cb5).length>=10)m='wartung';else{const t=txtOf(b);if(/Bereitschaftsdienst/.test(t)&&/Bereitschaftsart/.test(t))m='bereit'}MODES.set(xml,m);return m}
const setCb=(sdt,on)=>{const cb=[...kid(sdt,'sdtPr').children].find(x=>x.localName==='checkbox'),ch=[...cb.children].find(x=>x.localName==='checked'),t=all(kid(sdt,'sdtContent'),'t')[0];if(ch)ch.setAttributeNS(NS.w14,'w14:val',on?'1':'0');if(t)t.textContent=on?'☒':'☐'};
const mkUid=()=>{const ids=new Set();return(k,l)=>{const b='lay:'+k+':'+(l.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'').slice(0,36)||'x');let id=b,i=2;while(ids.has(id))id=b+'-'+i++;ids.add(id);return id}};
function layWartung(xml){const body=kid(xml.documentElement,'body'),ch=[...body.children],out=[],uid=mkUid();let sec='',m=null,prev='';
  const slotsFrom=j=>{const a=[];for(;j<ch.length;j++){const x=ch[j];if(isIms(x)){a.push(x);continue}if(x.localName!=='p'||brk(x)||isHead(x)||!blank(x))break;a.push(x)}return a};
  for(let i=0;i<ch.length;i++){const x=ch[i];
    if(x.localName==='tbl'){const r=kids(x,'tr'),lab=r.length===2&&kids(r[1],'tc').map(txtOf);if(lab&&lab.length===2&&lab.every(Boolean)&&i>ch.length-5)kids(r[0],'tc').forEach((tc,k)=>out.push({k:'c',id:uid('c',lab[k]),label:lab[k],el:tc,cell:tc,hint:'',type:'text'}));continue}
    if(x.localName!=='p')continue;
    if(isHead(x)){sec=txtOf(x);m=null;prev='';const sl=slotsFrom(i+1);if(sl.length){out.push({k:'s',id:uid('s',sec),label:sec,el:x,slots:sl,hint:'',type:guessType(sec),opt:/^(offene punkte|open points)/i.test(sec)});i+=sl.length}continue}
    const cb=cb5(x);if(cb){if(!m){m={k:'m',id:uid('m',sec),label:sec,el:x,rows:[],type:'mx'};out.push(m)}
      m.rows.push({p:x,cb,label:tidy(prev+' '+txtOf(x).replace(/[☐☒]/g,' '))});prev='';continue}
    const t=txtOf(x);if(m&&t&&!brk(x)&&ch[i+1]&&cb5(ch[i+1])){prev=t;continue}
    if(/^(bemerkung(en)?|remarks?)\s*:?$/i.test(t)){const sl=slotsFrom(i+1);out.push({k:'n',id:uid('n',sec),label:(/^r/i.test(t)?'Remarks':'Bemerkungen')+' – '+sec,el:x,slots:sl,hint:'',type:'text',opt:true});i+=sl.length;m=null;continue}
    if(/^.{3,60}\s:$/.test(t)&&all(x,'tab').some(q=>q.parentNode.localName==='r'))out.push({k:'l',id:uid('l',t.replace(/\s*:$/,'')),label:t.replace(/\s*:$/,''),el:x,hint:'',type:'text'})}
  return out}
function layBereit(xml){const body=kid(xml.documentElement,'body'),out=[],uid=mkUid();
  for(const tr of all(body,'tr')){const c=kids(tr,'tc');if(c.length!==2)continue;const l=txtOf(c[0]);if(!l)continue;
    const ps=all(c[1],'p').map(p=>({p,fc:all(p,'fldChar').find(f=>kid(kid(f,'ffData'),'checkBox'))})).filter(q=>q.fc);
    if(ps.length>1){out.push({k:'f',id:uid('f',l),label:l,el:c[1],boxes:ps.map(q=>q.fc),opts:ps.map(q=>({label:txtOf(q.p)})),type:'pick',hint:''});continue}
    if(blank(c[1])||kids(c[1],'sdt').some(isIms))out.push({k:'c',id:uid('c',l),label:l,el:c[1],cell:c[1],hint:'',type:'text',opt:/feiertag|heiligabend/i.test(l)})}
  return out}
const setFf=(fc,on)=>{const cb=kid(kid(fc,'ffData'),'checkBox');kids(cb,'checked').forEach(n=>n.remove());const c=fc.ownerDocument.createElementNS(W,'w:checked');c.setAttributeNS(W,'w:val',on?'1':'0');cb.appendChild(c)};
// Anlagen-Fragen: Was mit „Nein“ beantwortet wird, hakt die App in der Checkliste als „nicht vorhanden“ an.
// s = ganzer Abschnitt, r = einzelne Zeilen (Deutsch und Englisch)
const ANL=[{q:'Röntgensystem',r:/röntgen|x-ray|hochspannungsstecker|high voltage plug|^generator|clean generator|vorspannung prüfen|contact pressure/i},
  {q:'Optik (Breitenmessung)',s:/^opti[kc]/i,r:/^sichtfenster|^hinterleuchtung|^objektive|^viewing window|^backlight|^lenses/i,x:(sec,row)=>/^radiometrie/i.test(sec)&&/^kamera$/i.test(row)},
  {q:'Rückkühler / Kühlgerät',s:/^kühlgeräte|^cooling units/i},{q:'Kühlwasserschrank',s:/^kühlwasser|^cooling water/i},{q:'Druckluft',s:/^druckluft|^compressed air/i},
  {q:'Beschichtungsmessung',s:/^beschichtung|^coat/i,r:/beschichtungsmessung|coat thickness/i},{q:'LasCon',s:/^lascon/i},{q:'TIAS',r:/\(tias\)/i},
  {q:'Antrieb: Kette',s:/kettenantrieb|chain drive/i},{q:'Antrieb: direkt betriebene Räder',s:/betriebenen rädern|driven wheels/i},{q:'Antrieb: Oszillation',s:/os[zc]il/i},
  {q:'Antrieb: Zahnstange',s:/zahnstange|rack/i},{q:'Antrieb: Pneumatik',s:/pneumat/i},{q:'Antrieb: Riemen / Lineareinheit',s:/riemen|belt drive/i}];
const anlPoint=()=>({id:'anlage',label:'Was hat die Anlage?',hint:'Was du mit Nein beantwortest, wird in der Checkliste als „nicht vorhanden“ angehakt. Jeder Haken bleibt änderbar.',type:'mx',lay:'m',virt:true,rows:ANL.map(a=>a.q),opts:['Ja','Nein'],chap:'',ctx:''});
const gates=(sec,row)=>ANL.map((a,i)=>(a.s&&a.s.test(sec))||(a.r&&a.r.test(row))||(a.x&&a.x(sec,row))?i:-1).filter(i=>i>=0);
// Ein Haken als Zahl 0–4; „nicht i.O.“ zusammen mit „behoben“ ist 12, mit „nicht bearbeitet“ 13
const marks=v=>v==null?[]:v>9?[1,v-10]:[v];
const vals=p=>{const a=A(p.id);if(!Array.isArray(a.vals))a.vals=p.rows.map(()=>null);if(!a.nv)a.nv={};return a.vals};
function applyAnl(){const q=S.points.find(p=>p.virt);if(!q)return;const v=vals(q);
  for(const p of S.points){if(p.lay!=='m'||p.virt)continue;const w=vals(p),nv=A(p.id).nv;p.rows.forEach((r,i)=>{const no=gates(p.label,r).some(g=>v[g]===1);if(no&&(w[i]==null||nv[i])){w[i]=NV;nv[i]=1}else if(!no&&nv[i]){w[i]=null;delete nv[i]}})}
  // Angaben zur Anlage merken: beim nächsten Einsatz an derselben Anlage sind sie schon ausgefüllt
  const k=anlKey();if(k&&W_){W_.anl[k]=[...v];saveW()}}
const anlKey=()=>{const e=ZT&&S.eid&&ZT.ein(S.eid),x=e&&ZT.src(e);return x&&(x.anlage||x.projekt)?[x.firma,x.projekt,x.anlage].join('|'):!e&&S.vk&&/\|[^|]*[^|]/.test(S.vk)?S.vk:''};
function prefillAnl(){const q=S.points.find(p=>p.virt),k=q&&anlKey(),o=k&&W_&&W_.anl[k];if(!o||vals(q).some(x=>x!=null))return;A(q.id).vals=q.rows.map((_,i)=>o[i]??null);applyAnl()}
// Abschnitt fehlt an dieser Anlage komplett: beim Durchgehen überspringen
const allNv=p=>p.lay==='m'&&!p.virt&&vals(p).every((x,i)=>x===NV&&A(p.id).nv[i]);
const isSkip=p=>allNv(p)||(p.lay==='n'&&S.points.some(q=>q.lay==='m'&&q.chap===p.chap&&allNv(q)));
const isOpen=p=>!isDone(p)&&!isDel(p)&&!p.opt;
function layFind(xml){
  const mode=docMode(xml);if(mode==='wartung')return layWartung(xml);if(mode==='bereit')return layBereit(xml);
  const body=kid(xml.documentElement,'body')||xml.documentElement,out=[],ids=new Set(),used=new Set();
  const uid=(k,l)=>{const b='lay:'+k+':'+(l.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'').slice(0,36)||'x');let id=b,i=2;while(ids.has(id))id=b+'-'+i++;ids.add(id);return id};
  const top=el=>{let x=el;while(x.parentNode&&x.parentNode!==body)x=x.parentNode;return x};
  const headOf=el=>{let x=top(el).previousElementSibling;while(x&&!isHead(x))x=x.previousElementSibling;return x};
  const hintOf=(h,stop)=>{const a=[];let x=h&&h.nextElementSibling;while(x&&x!==stop&&a.join(' ').length<240){if(x.localName==='p'&&!isHead(x)&&!realSdts(x).length){const t=txtOf(x);if(t&&t!=='.')a.push(t)}x=x.nextElementSibling}return a.join(' ').slice(0,240)};
  const C=r=>kids(r,'tc');
  for(const tbl of all(body,'tbl')){if(inIms(tbl,body))continue;const rows=kids(tbl,'tr');if(!rows.length)continue;
    const H=headOf(tbl),sec=H?txtOf(H):'',hint=H?hintOf(H,top(tbl)):'';
    if(rows.length>1&&rows.every(r=>C(r).length===1)){let hr=null,b=[];
      const flush=()=>{if(hr&&b.length){const h=txtOf(hr);const lab=/^(beschreibung|description)$/i.test(h)&&sec?sec+' – '+h:h;out.push({k:'b',id:uid('b',lab),label:lab,el:b[0],rows:b,hint,type:'text'});used.add(tbl)}hr=null;b=[]};
      for(const r of rows){if(boldRow(r)){flush();hr=r}else if(hr)b.push(r)}flush();if(used.has(tbl))continue}
    const h0=C(rows[0]);
    if(rows.length>1&&h0.length>=2&&boldRow(rows[0])){const b=rows.slice(1).filter(r=>C(r).length===h0.length&&!boldRow(r));
      if(b.length===rows.length-1){const cols=h0.map(txtOf),lab=sec||cols.join(' / ');out.push({k:'g',id:uid('g',lab),label:lab,el:rows[0],rows:b,cols,hint,type:'text'});used.add(tbl);continue}}
    for(const tr of rows){const c=C(tr);if(c.length!==2)continue;const l=txtOf(c[0]);if(!l||l.length>40||!/:$/.test(l)||realSdts(c[0]).length)continue;
      if(realSdts(c[1]).filter(s=>c[1].contains(s)).length||all(c[1],'tbl').length)continue;
      const lab=l.replace(/\s*:$/,'');out.push({k:'c',id:uid('c',lab),label:lab,el:c[1],cell:c[1],hint:'',type:'text'})}}
  // Ankreuzkästchen als Zeichen (☐ Yes ☐ No ☐ Check) ohne Inhaltssteuerelement
  for(const p of all(body,'p')){if(realSdts(p).length)continue;const ts=all(p,'t').filter(t=>/^\s*[☐☒]\s*$/.test(t.textContent));if(ts.length<2)continue;
    let txt='';const marks=[];for(const r of all(p,'r'))for(const c of r.children){if(c.localName==='t'){if(ts.includes(c)){marks.push(txt.length);txt+='\u0001'}else txt+=c.textContent}else if(c.localName==='tab')txt+=' '}
    const parts=txt.split('\u0001'),lab=tidy(parts[0]).replace(/\s*:$/,'')||'Auswahl';
    out.push({k:'x',id:uid('x',lab),label:lab,el:p,boxes:ts,opts:parts.slice(1).map((o,k)=>({label:tidy(o)||'Option '+(k+1)})),type:'pick',hint:parts.slice(1).map(tidy).join(' / ')})}
  const ch=[...body.children];
  for(let i=0;i<ch.length;i++){const h=ch[i];if(!isHead(h))continue;const hints=[],slots=[];let ok=true,started=false;
    for(let j=i+1;j<ch.length;j++){const x=ch[j];if(isHead(x))break;
      if(x.localName==='tbl'){if(used.has(x))ok=false;break}
      if(x.localName==='sdt'){if(isIms(x)){slots.push(x);started=true;continue}ok=false;break}
      if(x.localName!=='p'||brk(x))break;
      if(realSdts(x).filter(s=>x.contains(s)).length){ok=false;break}
      if(!started&&!blank(x)&&!hasPic(x)){hints.push(txtOf(x));continue}
      started=true;slots.push(x)}
    if(ok&&slots.length){const sec=txtOf(h),hint=hints.filter(t=>t!=='.').join(' ').slice(0,240);out.push({k:'s',id:uid('s',sec),label:sec,el:h,slots,hint,type:guessType(sec+' '+hint)})}}
  return out}
const serX=n=>n?new XMLSerializer().serializeToString(n):'';
function unIms(s,F){const c=kid(s,'sdtContent'),p0=c&&all(c,'p')[0],pp=p0?serX(kid(p0,'pPr')):'';const n=+(IMS_RE.exec(tagOf(s))||[])[1]||1;
  const nodes=F(`<w:p>${pp}</w:p>`.repeat(Math.max(1,n)));nodes.forEach(x=>s.parentNode.insertBefore(x,s));s.remove();return nodes}
function resetCell(tc,F){let n=0;for(const s of kids(tc,'sdt'))if(isIms(s)){unIms(s,F);n++}
  if(!blank(tc)){const p0=kids(tc,'p')[0]||all(tc,'p')[0];const pp=p0?serX(kid(p0,'pPr')):'';tc.replaceChildren(...kids(tc,'tcPr'),...F(`<w:p>${pp}</w:p>`));n++}return n}
function resetSlots(sl,F){let n=0;const out=[];for(const s of sl){if(s.localName==='sdt'){out.push(...unIms(s,F));n++}else out.push(s)}
  const full=out.filter(p=>!blank(p));if(full.length){n+=full.length;const ref=out[0],pp=serX(kid(out.find(blank)||ref,'pPr'));const keep=out.filter(blank);const add=Math.max(0,4-keep.length);
    const nodes=F(`<w:p>${pp}</w:p>`.repeat(add));nodes.forEach(x=>ref.parentNode.insertBefore(x,ref));full.forEach(p=>p.remove());return{n,slots:[...nodes,...keep]}}
  return{n,slots:out}}
// Bereich auf Rohzustand bringen; liefert Anzahl geleerter Stellen und Bilder
function layReset(r,F){let n=0,im=0;const pics=el=>el.getElementsByTagNameNS(W,'drawing').length+el.getElementsByTagNameNS(W,'pict').length;
  if(r.k==='c'){im+=pics(r.cell);n+=resetCell(r.cell,F)}
  else if(r.k==='b'||r.k==='g'){for(const tr of r.rows)if(isClone(tr)){im+=pics(tr);n++;tr.remove()}r.rows=r.rows.filter(t=>t.isConnected);for(const tr of r.rows)for(const tc of kids(tr,'tc')){im+=pics(tc);n+=resetCell(tc,F)}}
  else if(r.k==='s'){for(const s of r.slots)im+=pics(s);const x=resetSlots(r.slots,F);r.slots=x.slots;n+=x.n}
  else if(r.k==='n'){for(const s of r.slots)im+=pics(s);r.slots=r.slots.filter(s=>{if(isIms(s)&&/^ims:0/.test(tagOf(s))){s.remove();n++;return false}return true});if(r.slots.length){const x=resetSlots(r.slots,F);r.slots=x.slots;n+=x.n}}
  else if(r.k==='l'){for(const s of kids(r.el,'sdt'))if(isIms(s)){s.remove();n++}}
  else if(r.k==='f'){for(const f of r.boxes){const c=kid(kid(kid(f,'ffData'),'checkBox'),'checked');if(c&&!/^(0|false)$/.test(wv(c)||'1')){setFf(f,false);n++}}}
  else if(r.k==='x'){for(const t of r.boxes)if(t.textContent.includes('☒')){t.textContent=t.textContent.replace('☒','☐');n++}}
  return{n,im}}
// Kapitel samt Inhalt und Eintrag im Inhaltsverzeichnis entfernen
function delChapters(xml,names){const bd=kid(xml.documentElement,'body');if(!bd||!names.length)return 0;let n=0;
  const toc=all(bd,'p').filter(p=>all(p,'hyperlink').some(h=>/^_Toc/.test(wa(h,'anchor')||''))||all(p,'instrText').some(t=>/PAGEREF\s+_Toc/.test(t.textContent)));
  for(const h of [...bd.children].filter(x=>isHead(x)&&names.includes(txtOf(x)))){
    const nodes=[h];let x=h.nextElementSibling;while(x&&!isHead(x)&&x.localName!=='sectPr'){nodes.push(x);x=x.nextElementSibling}
    // Abschnittswechsel (Seitenformat, Kopf-/Fußzeile) erhalten
    const secs=nodes.filter(y=>y.localName==='p'&&kid(kid(y,'pPr'),'sectPr'));const last=secs[secs.length-1];
    if(last){let prev=h.previousElementSibling;const prevSec=prev&&prev.localName==='p'&&kid(kid(prev,'pPr'),'sectPr');
      if(!prevSec&&prev){const sp=kid(kid(last,'pPr'),'sectPr');if(prev.localName!=='p'){const np=xml.createElementNS(W,'w:p');prev.parentNode.insertBefore(np,prev.nextSibling);prev=np}
        let pp=kid(prev,'pPr');if(!pp){pp=xml.createElementNS(W,'w:pPr');prev.insertBefore(pp,prev.firstChild)}const rp=kid(pp,'rPr');pp.insertBefore(sp,rp?rp.nextSibling:null)}}
    const anchors=new Set(all(h,'bookmarkStart').map(b=>wa(b,'name')).filter(Boolean));
    nodes.forEach(y=>y.remove());n++;
    // Inhaltsverzeichnis
    for(const tp of toc){if(!tp.isConnected)continue;const a=all(tp,'hyperlink').map(l=>wa(l,'anchor'));const ins=all(tp,'instrText').map(t=>(t.textContent.match(/PAGEREF\s+(_Toc\d+)/)||[])[1]);
      if(![...a,...ins].some(v=>v&&anchors.has(v)))continue;
      // Beginn des Verzeichnis-Feldes in den nächsten Absatz verschieben
      if(all(tp,'instrText').some(t=>/\bTOC\b/.test(t.textContent))){const keep=[];for(const c of [...tp.children]){if(c.localName==='pPr')continue;if(c.localName==='hyperlink')break;keep.push(c)}
        const nx=tp.nextElementSibling;if(nx&&nx.localName==='p'){const ppn=kid(nx,'pPr');const ref=ppn?ppn.nextSibling:nx.firstChild;keep.forEach(c=>nx.insertBefore(c,ref))}}
      tp.remove()}}
  // Nummern im Inhaltsverzeichnis neu zählen
  let k=0;for(const tp of toc){if(!tp.isConnected)continue;const t=all(tp,'t').find(t=>/^\s*\d+\s*$/.test(t.textContent));if(t)t.textContent=String(++k)}
  // leerer letzter Abschnitt: Einstellungen des vorherigen übernehmen
  const ch=[...bd.children],bs=ch[ch.length-1];if(bs&&bs.localName==='sectPr'){let y=bs.previousElementSibling;while(y&&y.localName==='p'&&!kid(kid(y,'pPr'),'sectPr')&&blank(y))y=y.previousElementSibling;
    const sp=y&&y.localName==='p'&&kid(kid(y,'pPr'),'sectPr');if(sp&&n){bs.replaceWith(sp)}}
  // Seitenumbrüche am Dokumentende entfernen (sonst leere letzte Seite)
  if(n){let y=bd.lastElementChild;if(y&&y.localName==='sectPr')y=y.previousElementSibling;while(y&&y.localName==='p'&&!txtOf(y)&&!hasPic(y)){all(y,'br').filter(b=>wa(b,'type')==='page').forEach(b=>b.remove());y=y.previousElementSibling}}
  return n}
// Sprache der Vorlage (für Ordnernamen)
function docLang(xml){const t=txtOf(kid(xml.documentElement,'body')||xml.documentElement).toLowerCase();const c=re=>(t.match(re)||[]).length;
  return c(/\b(the|and|must|customer|report|date|with|for|is|be)\b/g)>c(/\b(und|der|die|das|muss|kunde|bericht|datum|mit|für|ist|werden)\b/g)?'en':'de'}
const DIRS={de:{word:'Word zum Bearbeiten',pic:'Bilder',mess:'Messwerte',fa:'Endabnahme',ec:'Endkontrolle',zeit:'Stundennachweis'},en:{word:'Word for editing',pic:'pictures',mess:'measurements',fa:'final acceptance',ec:'endcheck',zeit:'timesheet'}};
const dirs=()=>DIRS[S.lang==='en'?'en':'de'];
async function setTemplate(name,bytes,wipe){
  const {xml}=await openDocx(bytes);const pts=findPoints(xml);
  if(!pts.length)throw new Error('In „'+name+'“ wurden keine ausfüllbaren Punkte gefunden. Erkannt werden Inhaltssteuerelemente, Word-Formularfelder und Platzhalter wie {{Befund}}.');
  const keep={};if(!wipe)for(const p of pts){const o=S.points.find(q=>q.id===p.id&&q.label===p.label);if(o){p.type=o.type;if(S.ans[p.id])keep[p.id]=S.ans[p.id]}}
  for(const id in S.ans)if(!keep[id])await dropFiles(S.ans[id]);
  if(wipe){for(const k of['fa','ec'])for(const f of S.extra[k])queue(()=>kdel('x:'+f.id));S.extra={fa:[],ec:[]};S.job={kind:S.job.kind,name:''}}
  S.lang=docLang(xml);S.chaps=chapters(xml);if(wipe||name!==S.tplName)S.del=[];S.del=(S.del||[]).filter(c=>S.chaps.includes(c));S.tplName=name;S.points=pts;S.ans=keep;S.idx=0;tplBytes=bytes;await queue(()=>putB('dt:'+S.did,bytes));if(ZT)ZT.autofill();prefillAnl();saveMeta();return pts}
const sumClean=c=>[[c.fields,'ausgefülltes Feld','ausgefüllte Felder'],[c.imgs,'Bild','Bilder'],[c.checks,'Häkchen','Häkchen']].filter(x=>x[0]).map(x=>x[0]+' '+(x[0]===1?x[1]:x[2])).join(', ');
async function loadTpl(f){const msg=$('tplMsg');msg.textContent='Lese '+f.name+' …';$('cleanBox').innerHTML='';
  try{const raw=new Uint8Array(await f.arrayBuffer()),mode=docMode((await openDocx(raw)).xml);
    // Ein neues Projekt beginnt immer mit einem leeren Dokument: alte Eintragungen werden beim Laden entfernt
    const c=await cleanDocx(raw),tot=c.fields+c.checks+c.imgs,bytes=tot?c.bytes:raw;$('cleanHint').innerHTML='';
    // Checkliste oder Bereitschaft ersetzt nie einen angefangenen Bericht, sondern wird ein eigenes Dokument
    const md=k=>isForm(k)?'':k;
    if(!S.did||(S.points.length&&mode!==md(S.job.kind)))await newDoc({kind:mode||(add&&isForm(add.kind)?add.kind:null),eid:mode==='bereit'?null:S.eid,name:f.name,bytes});
    else{if(mode)S.job.kind=mode;await setTemplate(f.name,bytes,false)}
    add=null;const pts=S.points;if(!mode)await learn(f.name,bytes);
    msg.textContent=pts.length+' Punkte erkannt.';$('tpl').value='';renderAll();
    if(tot){$('cleanHint').innerHTML=`<div class="card" style="margin-top:10px"><b>Automatisch bereinigt</b><p class="mut" style="margin:6px 0">In der Datei standen schon Eintragungen: ${esc(sumClean(c))}. Du startest mit dem leeren Dokument, deine Datei selbst bleibt unverändert.</p><div class="row"><button class="pri" id="hOk">Leer weiter</button><button id="hBack">Eintragungen zurückholen</button></div></div>`;
      const did=S.did;$('hOk').onclick=()=>{$('cleanHint').innerHTML='';renderCtx()};$('hBack').onclick=async()=>{if(S.did!==did)return;$('cleanHint').innerHTML='';try{await setTemplate(f.name,raw,false);msg.textContent='Eintragungen sind wieder da.';renderAll()}catch(e){msg.textContent=e.message}};sayText('In der Datei standen schon Eintragungen. Ich habe sie bereinigt.')}
    else{const cnt=t=>S.points.filter(p=>p.type===t).length;sayText('Ich habe das Dokument analysiert und '+S.points.length+' Punkte gefunden: '+[[cnt('text'),'Textfelder'],[cnt('img'),'Bildfelder'],[cnt('mess'),'Messwertfelder'],[cnt('check'),'Ankreuzfelder']].filter(x=>x[0]).map(x=>x[0]+' '+x[1]).join(', ')+'.'+(S.job.kind?'':' Ist das eine IBN, ein Serviceauftrag oder eine Wartung?'));if(!S.job.kind)reveal($('secJob'));else setTimeout(say,200)}
  }catch(e){msg.textContent=e.message}}
$('tpl').onchange=ev=>{const f=ev.target.files[0];if(f)loadTpl(f)};

// ---------- Dokument bereinigen ----------
async function cleanDocx(bytes){
  const {z,xml}=await openDocx(bytes);const ser=new XMLSerializer();const P=t=>new DOMParser().parseFromString(t,'application/xml');
  const frag=t=>{const d=P(`<x ${Object.entries(NS).map(([k,v])=>`xmlns:${k}="${v}"`).join(' ')}>${t}</x>`);return [...d.documentElement.childNodes].map(n=>xml.importNode(n,true))};
  const rpOf=el=>{const r=all(el,'r')[0],rp=r&&kid(r,'rPr');return rp?ser.serializeToString(rp):''};
  const ppOf=el=>{const p=el.localName==='p'?el:all(el,'p')[0],pp=p&&kid(p,'pPr');return pp?ser.serializeToString(pp):''};
  const body=xml.documentElement,n={fields:0,checks:0,imgs:0};const BLANK='\u2002'.repeat(5);
  const drawings=el=>el.getElementsByTagNameNS(W,'drawing').length+el.getElementsByTagNameNS(W,'pict').length;
  // Tabellenzellen, Beschreibungs-Tabellen und Abschnitte der Vorlage auf den Rohzustand
  for(const r of layFind(xml)){const x=layReset(r,frag);n.fields+=x.n;n.imgs+=x.im}
  for(const s of all(body,'sdt').filter(isIms)){if(!s.isConnected)continue;n.imgs+=drawings(s);n.fields++;unIms(s,frag)}
  for(const sdt of realSdts(body).reverse()){
    if(!sdt.isConnected||sdt.getElementsByTagNameNS(W,'sdt').length)continue;const pr=kid(sdt,'sdtPr'),c=kid(sdt,'sdtContent');if(!pr||!c||kids(c,'tr').length)continue;
    const tag=wv(kid(pr,'tag'))||'',cb=[...pr.children].find(x=>x.localName==='checkbox');
    if(cb){const ch=[...cb.children].find(x=>x.localName==='checked');const on=ch&&/^(1|true)$/.test(ch.getAttributeNS(NS.w14,'val')||ch.getAttribute('w14:val')||'');
      if(on){ch.setAttributeNS(NS.w14,'w14:val','0');const un=[...cb.children].find(x=>x.localName==='uncheckedState');const code=un&&(un.getAttributeNS(NS.w14,'val')||un.getAttribute('w14:val'));const t=all(c,'t')[0];if(t)t.textContent=code?String.fromCharCode(parseInt(code,16)):'☐';n.checks++}continue}
    const block=kids(c,'p').length||kids(c,'tbl').length||kids(c,'tc').length;
    if(tag.startsWith('fa:ph:')){const nm=tag.slice(6),im=drawings(c);n.imgs+=im;n.fields++;const ph=`<w:r>${rpOf(c)}<w:t xml:space="preserve">{{${xe(nm)}}}</w:t></w:r>`;
      const nodes=frag(block?`<w:p>${ppOf(c)}${ph}</w:p>`:ph);nodes.forEach(x=>sdt.parentNode.insertBefore(x,sdt));sdt.remove();continue}
    if(kid(pr,'showingPlcHdr'))continue;
    const im=drawings(c),txt=all(c,'t').map(t=>t.textContent).join('').trim();if(!txt&&!im)continue;n.fields++;n.imgs+=im;
    // ursprünglichen Text (z. B. „tt.mm.jj“) wiederherstellen
    const tgv=tag.startsWith('imsv:')?tag.slice(5):null,isDate=!!kid(pr,'date');
    if(tgv!=null||isDate){const orig=tgv!=null?tgv:(/^[a-z]{2}\.[a-z]{2}\.[a-z]{2,4}$/i.test(txt)?txt:(S.lang==='en'||docLang(xml)==='en'?'dd.mm.yy':'tt.mm.jj'));
      if(txt===orig&&!im){n.fields--;continue}
      const rp=serX(kid(pr,'rPr')),p0=all(c,'p')[0],pp=p0?serX(kid(p0,'pPr')):'';const run=`<w:r>${rp}<w:t xml:space="preserve">${xe(orig)}</w:t></w:r>`;
      c.replaceChildren(...frag(block&&!kids(c,'tc').length?`<w:p>${pp}${run}</w:p>`:run));if(tgv!=null)kids(pr,'tag').forEach(x=>x.remove());continue}
    const tc=kids(c,'tc')[0],host=tc||c;
    if(block){const pp=ppOf(host),keep=tc?kids(tc,'tcPr'):[];host.replaceChildren(...keep,...frag(`<w:p>${pp}</w:p>`))}
    else c.replaceChildren(...frag(`<w:r>${rpOf(c)}<w:t xml:space="preserve">${BLANK}</w:t></w:r>`))}
  for(const fc of all(body,'fldChar')){if(wa(fc,'fldCharType')!=='begin')continue;const ff=kid(fc,'ffData');if(!ff)continue;
    const cbx=kid(ff,'checkBox');if(cbx){const ch=kid(cbx,'checked');const on=ch?!/^(0|false)$/.test(wv(ch)||'1'):/^(1|true)$/.test(wv(kid(cbx,'default'))||'');if(on){kids(cbx,'checked').forEach(x=>x.remove());const df=kid(cbx,'default');if(df)df.setAttributeNS(W,'w:val','0');n.checks++}continue}
    if(!kid(ff,'textInput'))continue;const r0=fc.parentNode;let x=r0.nextElementSibling,sep=null,end=null;const res=[];
    while(x){const f=all(x,'fldChar')[0],ty=f&&wa(f,'fldCharType');if(ty==='separate'&&!sep)sep=x;else if(ty==='end'){end=x;break}else if(sep)res.push(x);x=x.nextElementSibling}
    if(!sep||!end)continue;const txt=res.map(r=>all(r,'t').map(t=>t.textContent).join('')).join('').replace(/[\s\u2002]/g,''),im=res.reduce((a,r)=>a+drawings(r),0);if(!txt&&!im)continue;
    n.fields++;n.imgs+=im;const rp=(()=>{const q=kid(r0,'rPr');return q?ser.serializeToString(q):''})();res.forEach(r=>r.remove());frag(`<w:r>${rp}<w:t xml:space="preserve">${BLANK}</w:t></w:r>`).forEach(y=>end.parentNode.insertBefore(y,end))}
  // nicht mehr benutzte Bilder entfernen
  const docStr=ser.serializeToString(xml),relsPath='word/_rels/document.xml.rels',rf=z.file(relsPath);
  if(rf){const rels=P(await rf.async('string'));const others=[];for(const name of Object.keys(z.files))if(/\.rels$/.test(name)&&name!==relsPath)others.push(await z.file(name).async('string'));
    for(const r of [...rels.getElementsByTagName('Relationship')]){if(!/\/image$/.test(r.getAttribute('Type')||''))continue;const id=r.getAttribute('Id');if(docStr.includes('"'+id+'"'))continue;
      const t=r.getAttribute('Target')||'';r.remove();const path=t.startsWith('/')?t.slice(1):'word/'+t.replace(/^\.\//,'');const base=t.split('/').pop();
      if(!others.some(o=>o.includes(base))&&![...rels.getElementsByTagName('Relationship')].some(q=>(q.getAttribute('Target')||'').endsWith(base)))z.remove(path)}
    let rs=ser.serializeToString(rels);if(!rs.startsWith('<?xml'))rs='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'+rs;z.file(relsPath,rs)}
  let ds=docStr;if(!ds.startsWith('<?xml'))ds='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'+ds;z.file('word/document.xml',ds);
  n.bytes=await z.generateAsync({type:'uint8array',compression:'DEFLATE'});return n}
function openClean(){$('cleanHint').innerHTML='';$('cleanBox').innerHTML=`<div class="card" style="margin-top:10px"><b>Alle Eintragungen aus „${esc(S.tplName)}“ entfernen?</b><p class="mut" style="margin:6px 0">Texte, Bilder und Häkchen in den Formularfeldern werden gelöscht. Das reine Dokument mit Logo, Kopfzeilen, festen Texten und Tabellen bleibt erhalten.</p>
  <label class="chk"><input type="checkbox" id="cAlso" checked><span>Auch die in der App gespeicherten Antworten, Bilder, Messwerte und Auftragsdateien löschen</span></label>
  <div class="row"><button class="pri" id="cYes">Bereinigen</button><button id="cNo">Abbrechen</button></div></div>`;
  $('cNo').onclick=()=>$('cleanBox').innerHTML='';
  $('cYes').onclick=async()=>{const msg=$('tplMsg'),wipe=$('cAlso').checked;$('cleanBox').innerHTML='';msg.textContent='Bereinige …';
    try{const c=await cleanDocx(tplBytes);const pts=await setTemplate(S.tplName,c.bytes,wipe);
      msg.textContent='Bereinigt: '+c.fields+' Felder geleert, '+c.imgs+' Bilder und '+c.checks+' Häkchen entfernt'+(wipe?', App-Daten gelöscht':'')+'. '+pts.length+' Punkte bereit.';
      $('okChk').checked=false;$('bMake').disabled=true;$('bDoc').disabled=true;$('outMsg').textContent='';renderAll();if(!S.job.kind)askJob();else go(0)}
    catch(e){msg.textContent='Fehler: '+e.message}}}
$('bClean').onclick=openClean;
$('bTplDl').onclick=async()=>{const msg=$('tplMsg');try{const c=await cleanDocx(tplBytes);const nm=S.tplName.replace(/\.(docx|dotx)$/i,'')+' leer.docx';download(nm,new Blob([c.bytes],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));msg.textContent='Gespeichert: '+nm}catch(e){msg.textContent='Fehler: '+e.message}};

// ---------- Geführte Eingabe ----------
const TYPE_Q={text:'Was soll hier stehen?',img:'Bitte füge die Bilder hinzu.',mess:'Bitte füge die Messwerte hinzu, als Datei oder Bild, oder sprich sie.',check:'Ja oder nein?',pick:'Bitte wählen.'};
// ---------- Datum, Uhrzeit und Autokorrektur ----------
const ICO={d:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/></svg>',t:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z"/></svg>'};
const pickBtn=(k,iso,at,txt)=>`<span class="dtp${txt?' big':''}">${ICO[k==='t'?'t':'d']}${txt?`<span>${txt}</span>`:''}<input class="raw" type="${k==='t'?'time':'date'}" value="${iso}" ${at} aria-label="${k==='t'?'Uhrzeit auswählen':'Datum im Kalender auswählen'}"></span>`;
// Alle Datums- und Uhrzeitfelder der App: links schreiben, rechts auswählen. Das Originalfeld liegt unsichtbar über dem Symbol und behält den Wert;
// falsch Geschriebenes wird rot und kommt dort nicht an.
const PV=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
function dualInput(n){if(n.dataset.dual||n.classList.contains('raw'))return;n.dataset.dual='1';const k=n.type==='time'?'t':'d',w=document.createElement('span'),t=document.createElement('input'),ic=document.createElement('span');w.className='dt';ic.className='dtp';ic.innerHTML=ICO[k];
  t.type='text';t.inputMode='numeric';t.autocomplete='off';t.placeholder=k==='t'?'hh:mm':'tt.mm.jjjj';t.className='dtx'+(n.classList.contains('miss')?' miss':'');const lb=n.id&&n.parentNode.querySelector(`label[for="${n.id}"]`)||n.parentNode.querySelector('label');t.setAttribute('aria-label',(lb?lb.textContent.replace(/automatisch$/,'').trim():k==='t'?'Uhrzeit':'Datum')+(k==='t'?', Format 19:00':', Format 01.01.2027'));
  n.parentNode.insertBefore(w,n);w.append(t,ic);ic.append(n);const show=()=>{const v=PV.get.call(n);t.value=!v?'':k==='t'?v.slice(0,5):v.split('-').reverse().join('.');t.classList.remove('bad')};
  Object.defineProperty(n,'value',{configurable:true,get(){return PV.get.call(n)},set(v){PV.set.call(n,v);show()}});show();
  const send=v=>{if(PV.get.call(n)===v)return;PV.set.call(n,v);for(const e of['input','change'])n.dispatchEvent(new Event(e,{bubbles:true}))};let own=false;
  t.addEventListener('input',e=>{e.stopPropagation();if(!/^delete/.test(e.inputType||'')&&t.selectionEnd===t.value.length)t.value=KO.auto(k,t.value);const r=KO.check(k,t.value),full=t.value.length>=(k==='t'?5:10);t.classList.toggle('bad',!r.ok&&!KO.typing(k,t.value));if(t.value&&r.ok&&full){own=true;send(KO.isoOf(k,r.val));own=false}});
  t.addEventListener('change',e=>{e.stopPropagation();const r=KO.check(k,t.value);own=true;if(!t.value.trim())send('');else if(r.ok&&!/ - /.test(r.val)){t.value=r.val;t.classList.remove('bad');send(KO.isoOf(k,r.val))}else{t.classList.add('bad');send('')}own=false});
  n.addEventListener('change',()=>{if(!own)show()})}
const dualAll=r=>{if(r.nodeType!==1)return;if(r.matches('input[type=date],input[type=time]'))dualInput(r);r.querySelectorAll('input[type=date],input[type=time]').forEach(dualInput)};
dualAll(document.body);new MutationObserver(L=>{for(const m of L)m.addedNodes.forEach(dualAll)}).observe(document.body,{childList:true,subtree:true});
const dKind=p=>p&&p.type==='text'&&!['g','m','n'].includes(p.lay)?KO.kind(p.label):'';
const colKind=(p,c)=>KO.kind(p.cols[c]);
const isBad=p=>{const a=S.ans[p.id];return!!a&&(a.bad!=null||a.gbad>0||(p.type!=='check'&&p.type!=='pick'&&!dKind(p)&&KO.odd(a.text).length>0))};
// Antwort speichern: falsch geschriebenes Datum wird nicht übernommen, nur als a.bad zum Korrigieren gemerkt
function putAns(p,raw){const a=A(p.id),k=dKind(p);if(!k){a.text=raw;return true}const r=KO.check(k,raw);if(r.ok){delete a.bad;a.text=r.val;return true}a.text='';a.bad=raw;return false}
function markAns(typing){const p=cur(),ta=$('ans'),er=$('ansErr');if(!p||p.lay==='g'||p.lay==='m'){er.textContent='';return}const a=A(p.id),k=dKind(p);let m='';
  if(a.bad!=null&&!(typing&&KO.typing(k,ta.value)))m=KO.check(k,a.bad).msg||'';else if(!k){const o=KO.odd(typing?ta.value.slice(0,ta.selectionEnd).replace(/\S*$/,'')+ta.value.slice(ta.selectionEnd):a.text);if(o.length)m='Bitte korrigieren: „'+o.join('“, „')+'“. Datum so: 01.01.2027, Uhrzeit so: 19:00'}
  ta.classList.toggle('bad',!!m);ta.setAttribute('aria-invalid',String(!!m));er.textContent=m}
const korrOn=p=>S.set.korr!==false&&KO.ready()&&p&&!dKind(p)&&(!ZT||['','grund'].includes(ZT.srcFor(p)))&&!/name|nummer|number|\bnr\b|kunde|customer|company|ansprech|contact|mitarbeiter|employee|reporter|ausführende|executor/i.test(p.lay==='g'?'':p.label);
let kLast=null,xKey='',kT;
function korrText(p,t,skip){if(!korrOn(p))return t;const r=KO.fix(t,KO.lang(t,S.lang==='en'?'en':'de'),skip);if(r.ch.length||r.un.length||(kLast&&kLast.pid===p.id&&kLast.did===S.did)){const old=kLast&&kLast.pid===p.id&&kLast.did===S.did?kLast.ch.filter(c=>!r.ch.some(x=>x[0]===c[0])):[];kLast={pid:p.id,did:S.did,label:p.label,ch:[...old,...r.ch].slice(-4),un:r.un.slice(0,3),nav:0}}return r.text}
function renderKorr(){const b=$('korrBox'),k=kLast;if(!k||k.did!==S.did||(!k.ch.length&&!k.un.length)){b.innerHTML='';return}const here=cur()&&cur().id===k.pid;
  b.innerHTML=(k.ch.length?`<div class="kz"><span class="mut">Korrigiert${here?'':' in „'+esc(k.label)+'“'}:</span>${k.ch.map((c,i)=>`<button class="sm" data-kb="${i}" aria-label="${esc(c[1])} zurück zu ${esc(c[0])}"><s>${esc(c[0])}</s> ${esc(c[1])} <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7L4 12l5 5M4 12h10a6 6 0 0 1 0 12"/></svg></button>`).join('')}</div>`:'')
    +(here?k.un.map((u,i)=>`<div class="kz"><span class="mut">„${esc(u[0])}“ gemeint als</span>${u[1].map((s,j)=>`<button class="sm" data-ks="${i}" data-j="${j}">${esc(s)}</button>`).join('')}<button class="sm ghost" data-kk="${i}">So lassen</button></div>`).join(''):'')}
function ownWord(w){W_.own=[...new Set([...(W_.own||[]),w.toLowerCase()])];KO.setOwn(W_.own);saveW()}
function swapWord(p,from,to){const L='A-Za-zÀ-ÖØ-öø-ÿ',re=new RegExp('(?<!['+L+'])'+from.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?!['+L+'])','g');if(p.lay==='g'){for(const r of gRows(p))r.forEach((c,i)=>r[i]=c.replace(re,to));gSave(p)}else{const a=A(p.id);a.text=a.text.replace(re,to);saveMeta()}}
$('korrBox').onclick=e=>{const b=e.target.closest('button'),k=kLast;if(!b||!k)return;const p=S.points.find(q=>q.id===k.pid);if(!p)return;clearTimeout(normT);
  if(b.dataset.kb!=null){const[c]=k.ch.splice(+b.dataset.kb,1);swapWord(p,c[1],c[0]);ownWord(c[0])}
  else if(b.dataset.ks!=null){const[u]=k.un.splice(+b.dataset.ks,1);swapWord(p,u[0],u[1][+b.dataset.j])}
  else if(b.dataset.kk!=null){const[u]=k.un.splice(+b.dataset.kk,1);ownWord(u[0])}
  renderStep();renderList()};
async function loadKorr(){if(!KEY||S.set.korr===false)return;try{await KO.load();KO.setOwn(W_&&W_.own);xKey='';korrExtra()}catch(e){$('korrMsg').textContent='Die Wortlisten konnten nicht geladen werden. Öffne die App einmal mit Internet.'}}
// Wörter aus der Vorlage und dem Einsatz (Kunde, Ort, Namen) nie korrigieren
async function korrExtra(){const k=S.did+'|'+S.tplName+'|'+S.eid;if(k===xKey||!tplBytes)return;xKey=k;try{const x=(await openDocx(tplBytes)).xml,e=ZT&&S.eid&&ZT.ein(S.eid);if(xKey===k)KO.setExtra(txtOf(kid(x.documentElement,'body'))+' '+S.points.map(p=>p.label+' '+(p.rows||[]).join(' ')).join(' ')+' '+(e?['firma','strasse','ort','kontakt','tech','anlage','typ','betreiber'].map(q=>ZT.src(e)[q]).join(' '):''))}catch(e){}}
function isDone(p){const a=S.ans[p.id];if(!a)return false;if(p.lay==='m')return!!a.vals&&p.rows.every((_,i)=>a.vals[i]!=null);return p.type==='check'||p.type==='pick'?a.check!=null:!!(a.text.trim()||a.files.length)}
function renderStep(){
  const has=S.points.length;document.body.classList.toggle('has',!!has);$('secTpl').classList.toggle('done-tpl',!!has);$('secDoc').hidden=!has;$('tplTools').hidden=!has;$('secJob').hidden=!has;$('treeWrap').hidden=!has;$('secStep').hidden=!has;$('secList').hidden=!has;
  kopf();
  if(!has){renderCtx();$('zMsg').textContent='';return}S.idx=Math.max(0,Math.min(S.idx,S.points.length-1));
  const p=cur(),a=A(p.id);
  $('stepNo').firstElementChild.textContent='Punkt '+(S.idx+1)+' von '+S.points.length;$('bIns').hidden=p.type==='check'||p.type==='pick'||p.lay==='g'||p.lay==='m'||!!dKind(p);renderGrp();{const g=grp(p),P=S.points.filter(q=>grp(q)===g&&!isDel(q)&&(!q.opt||isDone(q)));$('stepChap').textContent=[$('grpBar').hidden?'':GN[g]+' '+P.filter(isDone).length+' von '+P.length,p.chap&&p.chap!==p.label?p.chap:''].filter(Boolean).join(' · ')}
  const act=S.points.filter(q=>!isDel(q)&&(!q.opt||isDone(q))),dn=act.filter(isDone).length;$('progBar').style.width=(act.length?dn/act.length*100:0)+'%';{const op=act.length-dn;$('bOpen').hidden=!op||(op===1&&isOpen(p));$('bOpen').textContent=op+(op===1?' offener':' offene')}
  renderCtx();
  $('stepLabel').textContent=p.label;$('stepHint').textContent=[p.ctx?'Im Dokument: '+p.ctx:'',p.hint&&!(p.ctx||'').includes(p.hint)?p.hint:''].filter(Boolean).join(' · ');
  for(const b of $('seg').children)b.setAttribute('aria-pressed',b.dataset.t===p.type);
  $('ynBox').hidden=p.type!=='check';$('txtBox').hidden=p.type==='check'||p.type==='pick'||p.lay==='g'||p.lay==='m';$('mxBox').hidden=p.lay!=='m';if(p.lay==='m')renderMx();$('datBox').hidden=!isZeitraum(p);if(isZeitraum(p))renderDat();$('gridBox').hidden=p.lay!=='g';if(p.lay==='g')renderGrid();
  $('delNote').hidden=!isDel(p);if(isDel(p))$('delNote').innerHTML=`Kapitel „${esc(p.chap)}“ ist aus dem Dokument entfernt. <button class="ghost" id="bUndel">Wiederherstellen</button>`;$('pickBox').hidden=p.type!=='pick';$('seg').hidden=p.type==='pick'||!!p.lay;
  if(p.type==='pick')$('pickBox').innerHTML=p.opts.map((o,k)=>`<button data-k="${k}" aria-pressed="${a.check===k}">${esc(o.label)}</button>`).join('');$('fileBox').hidden=!['img','mess'].includes(p.type)&&p.lay!=='n';
  $('ansLbl').textContent=p.type==='text'?'Antwort':p.type==='img'?'Beschreibung zu den Bildern (optional)':'Messwerte oder Bemerkung (optional) – auch diktieren';
  $('ans').value=a.bad??a.text;$('ans').lang=S.lang==='en'?'en':'de';$('ans').inputMode=['d','t','m'].includes(dKind(p))?'numeric':'text';{const k=dKind(p);$('dtRow').hidden=!k||isZeitraum(p);$('dtRow').innerHTML=!k||isZeitraum(p)?'':pickBtn(k,KO.isoOf(k,a.text),'id="dtPick"',k==='t'?'Uhrzeit auswählen':'Im Kalender auswählen')}markAns();renderKorr();korrExtra();$('bYes').setAttribute('aria-pressed',a.check===true);$('bNo').setAttribute('aria-pressed',a.check===false);
  $('fileTxt').textContent=p.type==='img'||p.lay==='n'?'Aus Galerie':'Datei oder Bild wählen (CSV, TXT, XLSX)';
  $('fIn').accept=p.type==='img'||p.lay==='n'?'image/*':'.csv,.txt,.tsv,.xlsx,text/csv,text/plain,image/*';
  $('bPrev').disabled=S.idx===0;$('bNext').textContent=S.idx===S.points.length-1?'Zum Abschluss':'Weiter';
  $('bMic').hidden=!micReady();$('bMic').classList.toggle('soft',!micReady());if(!live()&&!rec)$('bMic').querySelector('span').textContent=micReady()?'Diktieren':'Diktieren einrichten';
  renderFiles();markCur();
}
async function fileURL(f){if(urls[f.id])return urls[f.id];const b=await getB('f:'+f.id);if(!b)return'';return urls[f.id]=URL.createObjectURL(new Blob([b],{type:'image/jpeg'}))}
async function renderFiles(){const p=cur();if(!p)return;const a=A(p.id),box=$('thumbs');
  const parts=await Promise.all(a.files.map(async(f,i)=>{if(f.kind==='img')return `<figure><img alt="Bild markieren" role="button" tabindex="0" data-mk="${i}" src="${esc(await fileURL(f))}"><figcaption>${esc(f.name)}</figcaption><button class="x" data-del="${i}" aria-label="Entfernen">✕</button></figure>`;
    const rows=f.preview||[];return `<figure style="padding:8px;aspect-ratio:auto"><figcaption><b>${esc(f.name)}</b><br>${f.nrows} Zeilen</figcaption><div class="scroll"><table class="tbl">${rows.map(r=>'<tr>'+r.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')}</table></div><button class="x" data-del="${i}" aria-label="Entfernen">✕</button></figure>`}));
  if(cur()===p)box.innerHTML=parts.join('')}
$('thumbs').onclick=async e=>{const q=e.target.closest('[data-mk]');if(q)return markieren(A(cur().id).files[+q.dataset.mk]);const b=e.target.closest('[data-del]');if(!b)return;const a=A(cur().id),f=a.files.splice(+b.dataset.del,1)[0];await dropFiles({files:[f]});saveMeta();renderStep();renderList()};
async function dropFiles(a){for(const f of a.files||[]){queue(()=>kdel('f:'+f.id));queue(()=>kdel('o:'+f.id));if(f.mk)queue(()=>kdel('fo:'+f.id));if(urls[f.id]){URL.revokeObjectURL(urls[f.id]);delete urls[f.id]}}}
let normT;
function applyNorm(final){const ta=$('ans'),p=cur();if(!p||p.lay==='g'||p.lay==='m'||p.type==='check'||p.type==='pick')return;final=final===true;const v=ta.value;let n=S.set.norm?normSpeech(v):v;
  if(dKind(p)){const ok=putAns(p,n);if(final&&ok)n=A(p.id).text;else if(!final)n=v;if(ta.value!==n)ta.value=n;markAns(!final);saveMeta();renderList();return}
  n=korrText(p,n,final?null:n.length-(v.length-ta.selectionEnd));clearTimeout(kT);if(final)kT=setTimeout(renderKorr,300);else renderKorr();if(n===v){markAns(!final);return}
  const atEnd=ta.selectionEnd>=v.length-1,fromEnd=v.length-ta.selectionEnd;ta.value=n;const pos=atEnd?n.length:Math.max(0,n.length-fromEnd);try{ta.setSelectionRange(pos,pos)}catch(e){}A(p.id).text=n;markAns(!final);saveMeta();renderList()}
$('dtRow').addEventListener('change',e=>{const p=cur(),k=dKind(p);if(e.target.id!=='dtPick'||!k||!e.target.value)return;putAns(p,KO.pick(k,$('ans').value,e.target.value));saveMeta();renderStep();renderList()});
$('ans').oninput=e=>{const dk=dKind(cur()),ta=$('ans');if(['d','t','m'].includes(dk)&&!/^delete/.test(e.inputType||'')&&ta.selectionEnd===ta.value.length)ta.value=KO.auto(dk,ta.value);putAns(cur(),$('ans').value);markAns(true);saveMeta();renderList();clearTimeout(normT);normT=setTimeout(applyNorm,e.inputType==='insertText'&&e.data&&e.data.length<2?1200:400);if(isZeitraum(cur()))bereitAuto()};
$('ans').onblur=()=>{clearTimeout(normT);applyNorm(true)};
$('bAnsRead').onclick=()=>{const t=$('ans').value.trim();sayText(t?'Ich habe notiert: '+t.replace(/\n/g,'. '):'Noch nichts eingetragen.')};
$('seg').onclick=e=>{const b=e.target.closest('[data-t]');if(!b)return;cur().type=b.dataset.t;saveMeta();renderAll()};
const setCheck=v=>{A(cur().id).check=v;saveMeta();renderAll()};
// ---------- Tabellen Zeile für Zeile (Täglicher Report, Artikel, Probleme …) ----------
let gCur={r:0,c:0},gAsk=false;
const gN=p=>p.cols.length;
function textToRows(t,n){return(t||'').split('\n').filter(l=>l.trim()).map(l=>{let ps=l.split(/\s*\|\s*/);while(ps.length<n)ps.push('');if(ps.length>n)ps=[...ps.slice(0,n-1),ps.slice(n-1).join(' / ')];return ps.map(x=>x.trim())})}
function rowsToText(rows){const r=rows.map(x=>x.map(c=>String(c||'').replace(/\s*\|\s*/g,' / ').replace(/\s*\n\s*/g,' ').trim()));while(r.length&&r[r.length-1].every(c=>!c))r.pop();return r.map(x=>x.join(' | ')).join('\n')}
function gRows(p){const a=A(p.id);if(!Array.isArray(a.rows))a.rows=textToRows(a.text,gN(p));const min=Math.max(1,p.nrows||1);while(a.rows.length<min)a.rows.push(Array(gN(p)).fill(''));return a.rows}
function gSave(p){const a=A(p.id);let b=0;a.text=rowsToText(a.rows.map(r=>r.map((c,j)=>{const k=colKind(p,j),q=k?KO.check(k,c):null;if(q&&!q.ok){b++;return''}return q?q.val:c})));if(b)a.gbad=b;else delete a.gbad;saveMeta();renderList()}
function gFirstEmpty(p){const rows=gRows(p);for(let r=0;r<rows.length;r++)if(rows[r].every(c=>!c.trim()))return{r,c:0};for(let r=0;r<rows.length;r++)for(let c=0;c<gN(p);c++)if(!rows[r][c].trim())return{r,c};return{r:rows.length-1,c:0}}
const gQ=p=>gAsk?'Weitere Zeile hinzufügen? Ja oder nein.':'Zeile '+(gCur.r+1)+' – '+p.cols[gCur.c];
function renderGrid(){const p=cur();if(!p||p.lay!=='g')return;const rows=gRows(p);if(gCur.r>=rows.length)gCur={r:rows.length-1,c:0};
  $('gridBox').innerHTML=`<div class="gq">${esc(gQ(p))}</div>`+rows.map((r,i)=>i===gCur.r?`<div class="grow on"><div class="gh"><b>Zeile ${i+1}</b><button class="gx ghost" data-gdel="${i}">Zeile löschen</button></div>${p.cols.map((c,j)=>`<label class="gc${colKind(p,j)?' gd':''}">${esc(c)}<textarea rows="1" data-r="${i}" data-c="${j}" class="${j===gCur.c&&!gAsk?'cc':''}${KO.check(colKind(p,j),r[j]).ok?'':' bad'}"${['d','t'].includes(colKind(p,j))?' inputmode="numeric"':''}>${esc(r[j])}</textarea>${colKind(p,j)?pickBtn(colKind(p,j),KO.isoOf(colKind(p,j),r[j]),`data-gp="${i},${j}"`):''}</label>`).join('')}</div>`
    :`<button class="grow" data-gr="${i}"><b>${i+1}</b><span>${esc(r.filter(Boolean).join(' · ')||'leer')}</span></button>`).join('')+`<div class="row" style="margin-top:8px"><button id="gAdd" class="ghost">＋ Zeile hinzufügen</button></div>`;
  $('gridBox').querySelectorAll('textarea').forEach(gGrow)}
const gGrow=t=>{t.style.height='auto';t.style.height=Math.min(200,t.scrollHeight+2)+'px'};
$('gridBox').addEventListener('click',e=>{const p=cur();if(!p||p.lay!=='g')return;const b=e.target.closest('[data-gr],[data-gdel],#gAdd');if(!b)return;
  if(b.dataset.gr!=null){gCur={r:+b.dataset.gr,c:0};gAsk=false;renderGrid();const t=$('gridBox').querySelector('textarea.cc');if(t)t.focus()}
  else if(b.dataset.gdel!=null)gDelRow(p,+b.dataset.gdel);else{gAddRow(p);const t=$('gridBox').querySelector('textarea.cc');if(t)t.focus()}});
$('gridBox').addEventListener('focusin',e=>{const t=e.target.closest('textarea[data-r]');if(!t)return;gCur={r:+t.dataset.r,c:+t.dataset.c};gAsk=false;$('gridBox').querySelectorAll('textarea.cc').forEach(x=>x.classList.remove('cc'));t.classList.add('cc');$('gridBox').querySelector('.gq').textContent=gQ(cur())});
$('gridBox').addEventListener('input',e=>{const t=e.target.closest('textarea[data-r]'),p=cur();if(!t||!p)return;const k=colKind(p,+t.dataset.c);if(k&&!/^delete/.test(e.inputType||'')&&t.selectionEnd===t.value.length)t.value=KO.auto(k,t.value);gRows(p)[+t.dataset.r][+t.dataset.c]=t.value;if(k)t.classList.toggle('bad',!KO.check(k,t.value).ok&&!KO.typing(k,t.value));gGrow(t);gSave(p)});
$('gridBox').addEventListener('change',e=>{const g=e.target.dataset.gp,p=cur();if(!g||!p||!e.target.value)return;const[r,c]=g.split(',').map(Number),R=gRows(p)[r];if(!R)return;R[c]=KO.pick(colKind(p,c),R[c],e.target.value);gCur={r,c};$('ansErr').textContent='';gSave(p);renderGrid()});
$('gridBox').addEventListener('focusout',e=>{const t=e.target.closest('textarea[data-r]'),p=cur();if(!t||!p||p.lay!=='g')return;const R=gRows(p)[+t.dataset.r],c=+t.dataset.c,k=colKind(p,c);if(!R)return;let v=t.value;
  if(k){const q=KO.check(k,v);t.classList.toggle('bad',!q.ok);$('ansErr').textContent=q.ok?'':q.msg;if(q.ok)v=q.val}else if(!/nummer|number|anzahl|quantity/i.test(p.cols[c]))v=korrText(p,v);if(v!==t.value){t.value=v;gGrow(t)}R[c]=v;gSave(p);clearTimeout(kT);kT=setTimeout(renderKorr,300)});
function gStep(p,d){const n=gN(p),rows=gRows(p);gAsk=false;const k=gCur.r*n+gCur.c+d;if(k<0){gCur={r:0,c:0};return}if(k>=rows.length*n){gAsk=true;gCur={r:rows.length-1,c:n-1};return}gCur={r:Math.floor(k/n),c:k%n}}
function gAddRow(p){const rows=gRows(p);rows.push(Array(gN(p)).fill(''));gCur={r:rows.length-1,c:0};gAsk=false;gSave(p);renderGrid()}
function gDelRow(p,i){const rows=gRows(p);rows.splice(i,1);if(!rows.length)rows.push(Array(gN(p)).fill(''));gCur={r:Math.min(i,rows.length-1),c:0};gAsk=false;gSave(p);renderGrid()}
function sayThen(t,cb){if(!S.set.speak||!window.speechSynthesis){cb&&cb();return}const u=new SpeechSynthesisUtterance(t);u.lang='de-DE';const v=voice();if(v)u.voice=v;u.onend=()=>cb&&cb();u.onerror=()=>cb&&cb();speechSynthesis.cancel();speechSynthesis.speak(u)}
function gTell(p){renderGrid();if(!S.set.speak)return;const on=!!(WH&&WH.listening);if(on)stopRec();sayThen(gQ(p),()=>{if(on&&cur()===p)startRec()})}
function gLeave(p){gAsk=false;next(live())}
function gridHeard(p,t,c){if(cur()!==p)return;
  if(gAsk&&/^(ja|ja bitte|gerne|yes)$/.test(c)){gAddRow(p);return gTell(p)}
  if((gAsk&&/^(nein|nein danke|no)$/.test(c))||/^(fertig|nächster punkt)$/.test(c))return gLeave(p);
  if(/^((neue|weitere|nächste) zeile|zeile (hinzufügen|anfügen|dazu))$/.test(c)){gAddRow(p);return gTell(p)}
  if(/^zeile löschen$/.test(c)){gDelRow(p,gCur.r);return gTell(p)}
  if(/^(weiter|nächste spalte|nächstes feld|überspringen|leer)$/.test(c)){gStep(p,1);return gTell(p)}
  if(c==='zurück'){gStep(p,-1);return gTell(p)}
  if(/^(stopp|stop)$/.test(c)){stopRec();return}
  if(gAsk)return;
  const rows=gRows(p);let v=joinT((rows[gCur.r][gCur.c]||'').trim(),whClean(t));if(S.set.norm)v=normSpeech(v);const ck=colKind(p,gCur.c);if(ck){let q=KO.check(ck,S.set.norm?normSpeech(whClean(t)):whClean(t));rows[gCur.r][gCur.c]=q.ok?q.val:whClean(t);gSave(p);if(!q.ok){renderGrid();$('ansErr').textContent=q.msg;return}gStep(p,1);gTell(p);return}
  v=korrText(p,v);rows[gCur.r][gCur.c]=v.replace(/\s*\|\s*/g,' / ');gSave(p);gStep(p,1);gTell(p)}
$('pickBox').onclick=e=>{const b=e.target.closest('[data-k]');if(b)setCheck(A(cur().id).check===+b.dataset.k&&cur().lay==='f'?null:+b.dataset.k)};
// ---------- Checkliste: ein Abschnitt je Schritt, eine Antwort je Zeile ----------
let mR=0;const SHORT5=['I.O.','n. I.O.','behoben','n. bearb.','n. vorh.'];
const ICO5=['<path d="M5 12.500l4.500 4.500L19 7.500"/>','<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>','<path d="M14.500 6.500a4 4 0 0 0 4.800 4.800L12 18.600a2.200 2.200 0 0 1-3.200-3.200l7.300-7.300M14.500 6.500l3-1.500"/>','<circle cx="12" cy="12" r="7" stroke-dasharray="3 3.200"/>','<path d="M6 12h12"/>'].map(x=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+x+'</svg>');
const mFirst=p=>{const i=vals(p).findIndex(x=>x==null);return i<0?p.rows.length-1:i};
function renderMx(){const p=cur();if(!p||p.lay!=='m')return;const v=vals(p),nv=A(p.id).nv,L=p.virt?p.opts:SHORT5;if(mR>=p.rows.length)mR=0;
  const rest=v.filter(x=>x==null).length;
  $('mxBox').innerHTML=`<div class="mq"${rest?'':' hidden'}>${p.virt?'<button class="sm" data-all="1">Rest: Nein</button><button class="sm" data-all="0">Rest: Ja</button>':'<button class="sm" data-all="0">Rest: I.O.</button><button class="sm" data-all="4">Rest: nicht vorhanden</button>'}</div>`+
    p.rows.map((r,i)=>`<div class="mr${i===mR?' cur':''}" data-r="${i}"><div class="ml">${esc(r)}${nv[i]?'<i class="tag">aus Anlage</i>':''}</div><div class="mb${p.virt?' two':''}" role="group" aria-label="${esc(r)}">${L.map((l,k)=>`<button data-k="${k}" class="k${p.virt?'v':''}${k}" aria-pressed="${marks(v[i]).includes(k)}" aria-label="${esc(p.opts[k])}">${p.virt?'':ICO5[k]}${l}</button>`).join('')}</div>${!p.virt&&nioAn===p.id+'|'+i&&marks(v[i]).includes(1)?nioHtml(p,i):''}</div>`).join('')}
// „Nicht i.O.“: gleich beschreiben und fotografieren. Text und Fotos kommen in die Bemerkungen des Abschnitts,
// nicht Behobenes zusätzlich in die offenen Punkte. Von Hand geänderte Zeilen bleiben unberührt.
const nioB=p=>S.points.find(q=>q.lay==='n'&&q.label.endsWith(' – '+p.label)),nioO=()=>S.points.find(q=>q.lay==='s'&&/nächsten|next/i.test(q.label)&&!isDel(q));
let nioAn='';
function nioHtml(p,i){const x=(A(p.id).nio||{})[i]||{},o=nioO(),q=nioB(p),f=q?A(q.id).files.filter(y=>y.nr===p.id+'|'+i).length:0,be=marks(vals(p)[i]).includes(2);return`<div class="nio"><p class="mut">Zusätzlich möglich: „behoben“ oder „n. bearb.“</p><label for="nioT">Was ist nicht in Ordnung?</label><textarea id="nioT" rows="2" placeholder="Kurz beschreiben">${esc(x.t||'')}</textarea><div class="row"><label class="drop">Foto<input type="file" data-nf="1" accept="image/*" capture="environment"></label><label class="drop">Galerie<input type="file" data-nf="1" accept="image/*" multiple></label><button data-nw="1">Fertig</button></div><p class="mut" id="nioM">${f?f+(f===1?' Foto. ':' Fotos. '):''}Steht unter „Bemerkungen“${o&&!be?' und bei den offenen Punkten':''}.</p></div>`}
function nioSync(){const mix=(q,L)=>{if(!q)return;const a=A(q.id),alt=a.nl||[];if(!L.length&&!alt.length)return;let T=a.text?a.text.split('\n'):[];for(const o of alt){const i=T.indexOf(o[1]),n=L.find(x=>x[0]===o[0]);if(i<0)continue;if(n)T[i]=n[1];else T.splice(i,1)}for(const n of L)if(!alt.some(o=>o[0]===n[0])&&!T.some(x=>x.startsWith(n[0])))T.push(n[1]);a.nl=L;a.text=T.join('\n').trim()},O=[];
  for(const p of S.points){if(p.lay!=='m'||p.virt||isDel(p))continue;const N=A(p.id).nio||{},v=vals(p),B=[];p.rows.forEach((r,i)=>{const m=marks(v[i]);if(!m.includes(1))return;const t=((N[i]||{}).t||'').trim().replace(/\s*\n\s*/g,' ');if(t)B.push([r+':',r+': '+t]);if(!m.includes(2))O.push(['- '+p.label+', '+r,'- '+p.label+', '+r+(t?': '+t:'')])});mix(nioB(p),B)}mix(nioO(),O)}
$('mxBox').oninput=e=>{if(e.target.id!=='nioT')return;const p=cur(),N=A(p.id).nio=A(p.id).nio||{};const i=+nioAn.split('|').pop();(N[i]=N[i]||{}).t=e.target.value;nioSync();saveMeta()};
$('mxBox').onchange=async e=>{if(!e.target.dataset.nf)return;const p=cur(),i=+nioAn.split('|').pop(),fs=[...e.target.files],q=nioB(p);e.target.value='';if(!q||!fs.length)return;$('nioM').textContent='Speichere Foto …';let ort='';try{for(const f of fs){const j=await toJpeg(f),id=uid();await queue(()=>putB('f:'+id,j.bytes));A(q.id).files.push({id,kind:'img',name:safeName(p.rows[i]).slice(0,60)+'.jpg',w:j.w,h:j.h,nr:p.id+'|'+i});ort=ort||await ausFoto(f)}saveMeta();if(cur()===p){renderMx();$('nioM').textContent+=ort}renderList()}catch(x){const m=$('nioM');if(m)m.textContent='Foto nicht gespeichert: '+x.message}};
function mSet(p,i,k,toggle){const a=A(p.id),v=vals(p);const m=marks(v[i]);delete a.nv[i];
  if(p.virt)v[i]=toggle&&v[i]===k?null:k;else if(k===0||k===4)v[i]=toggle&&v[i]===k?null:k;
  else if(k===1)v[i]=m.includes(1)&&toggle?(v[i]>9?v[i]-10:null):v[i]===2||v[i]===3?v[i]+10:v[i]>9?v[i]:1;
  else v[i]=m.includes(k)&&toggle?(v[i]>9?1:null):m.includes(1)?10+k:k;
  if(p.virt)applyAnl();else nioSync();saveMeta()}
function mAll(p,k){const v=vals(p);v.forEach((x,i)=>{if(x==null)v[i]=k});if(p.virt)applyAnl();saveMeta()}
$('mxBox').onclick=e=>{const p=cur();if(!p||p.lay!=='m')return;const q=e.target.closest('[data-all]');if(q){mAll(p,+q.dataset.all);renderStep();renderList();return}
  const b=e.target.closest('[data-k]'),r=e.target.closest('[data-r]');if(!r)return;const i=+r.dataset.r;if(e.target.closest('[data-nw]')){const n=vals(p).findIndex((x,j)=>j>i&&x==null);mR=n<0?mFirst(p):n;nioAn='';renderStep();renderList();return}if(e.target.closest('.nio'))return;if(!b){mR=i;nioAn=p.id+'|'+i;renderMx();return}mSet(p,i,+b.dataset.k,true);if(!p.virt&&marks(vals(p)[i]).includes(1)){mR=i;nioAn=p.id+'|'+i;renderStep();renderList();return}const n=vals(p).findIndex((x,j)=>j>i&&x==null);mR=n<0?mFirst(p):n;renderStep();renderList()};
const mQ=p=>p.rows[mR].replace(/\((.*?)\)/g,', $1,')+'?';
function mTell(p){renderStep();renderList();if(!S.set.speak)return;const on=!!(WH&&WH.listening);if(on)stopRec();sayThen(mQ(p),()=>{if(on&&cur()===p)startRec()})}
const MX5=[[/^(alles |der |den )?rest(liche[ns]?)?( ist| sind)? (in ordnung|i ?o|okay|ok)$|^(alle|alles)( ist| sind)? (in ordnung|i ?o|okay|ok)$/,'all0'],[/^(alles |der |den )?rest(liche[ns]?)?( ist| sind)? nicht vorhanden$|^alles nicht vorhanden$/,'all4'],
  [/^nicht (in ordnung|i ?o|okay|ok)$|^defekt$|^not ok(ay)?$/,1],[/^(in ordnung|i ?o|okay|ok|gut|passt)$/,0],[/^(behoben|repariert|erledigt|corrected)$/,2],[/^nicht (bearbeitet|gemacht|geprüft)$|^not done$/,3],[/^nicht (vorhanden|da|verfügbar)$|^gibt es nicht$|^not available$/,4]];
const MX2=[[/^(der )?rest (nein|nicht)$|^alles nein$/,'all1'],[/^(der )?rest ja$|^alles ja$/,'all0'],[/^(ja|ja bitte|vorhanden|yes)$/,0],[/^(nein|nein danke|nicht vorhanden|gibt es nicht|no)$/,1]];
function mxHeard(p,t,c){if(cur()!==p)return;c=c.replace(/-/g,' ').replace(/\bi\s*o\b/,'io').replace(/\s+/g,' ');
  if(/^(stopp|stop)$/.test(c)){stopRec();return}if(/^(fertig|nächster punkt|nächster abschnitt)$/.test(c))return next(live());
  const bm=/^bemerkung(?:en)?\W+(.+)$/is.exec(t.trim());if(bm&&!p.virt){const q=S.points.find(x=>x.lay==='n'&&x.chap===p.chap);if(q){let x=joinT(getAns(q).replace(/[ \t]+$/,''),whClean(bm[1]));if(S.set.norm)x=normSpeech(x);x=korrText(q,x);A(q.id).text=x;saveMeta();renderList();$('recState').textContent='Bemerkung notiert: '+x}return}
  if(/^(weiter|überspringen)$/.test(c)){if(mR+1<p.rows.length){mR++;mTell(p)}else next(live());return}
  if(c==='zurück'){if(mR>0){mR--;mTell(p)}else prev(live());return}
  const h=(p.virt?MX2:MX5).find(([r])=>r.test(c));if(!h){$('recState').textContent='„'+t+'“ nicht erkannt. Sag z. B. '+(p.virt?'„ja“ oder „nein“.':'„in Ordnung“, „nicht vorhanden“ oder „Rest in Ordnung“.');return}
  if(typeof h[1]==='string')mAll(p,+h[1].slice(3));else mSet(p,mR,h[1]);
  const n=vals(p).findIndex((x,j)=>j>mR&&x==null),m=n<0?vals(p).findIndex(x=>x==null):n;if(m<0){renderStep();renderList();next(live())}else{mR=m;mTell(p)}}
// ---------- Bereitschaft: Zeitraum wählen, Feiertage trägt die App selbst ein ----------
const isZeitraum=p=>!!p&&S.job.kind==='bereit'&&p.label==='Zeitraum';
const zrOf=t=>{const m=[...String(t||'').matchAll(/(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})/g)].map(x=>(x[3].length===2?'20'+x[3]:x[3])+'-'+pad(x[2])+'-'+pad(x[1]));return m.length?[m[0],m[1]||m[0]]:null};
function renderDat(){const z=zrOf(A(cur().id).text)||['',''];$('dV').value=z[0];$('dB').value=z[1]}
function setDat(){const a=$('dV').value,b=$('dB').value||a;if(!a)return;const d=x=>x.split('-').reverse().join('.');A(cur().id).text=d(a)+' - '+d(b<a?a:b);bereitAuto();saveMeta();renderAll()}
$('dV').onchange=setDat;$('dB').onchange=setDat;
function bereitAuto(){if(!ZT)return;const z=zrOf(getAns(S.points.find(isZeitraum)));if(!z)return;const f=[],h=[];let k=z[0];for(let i=0;i<120&&k<=z[1];i++){const n=ZT.holiday(k);if(n)f.push(ZT.deD(k)+' ('+n+')');if(/-12-24$/.test(k))h.push('Heiligabend '+ZT.deD(k));if(/-12-31$/.test(k))h.push('Silvester '+ZT.deD(k));k=ZT.addDay(k,1)}
  const put=(p,v)=>{if(!p)return;const a=A(p.id);if(!a.text.trim()||a.text===a.auto){a.text=v||'';a.auto=v||''}};
  for(let i=0;i<3;i++)put(S.points.find(p=>p.label===(i+1)+'. Feiertag'),i===2&&f.length>3?f.slice(2).join(', '):f[i]);put(S.points.find(p=>/^Heiligabend/.test(p.label)),h.join(', '))}
$('bYes').onclick=()=>setCheck(true);$('bNo').onclick=()=>setCheck(false);
let keepRow=false;
function go(i,keep){clearTimeout(normT);applyNorm(true);if(kLast&&kLast.nav++>0)kLast=null;if(!keep)stopRec();S.idx=i;const gp=S.points[i];if(gp&&gp.lay==='g'){gCur=gFirstEmpty(gp);gAsk=false}if(gp&&gp.lay==='m'&&!keepRow)mR=mFirst(gp);keepRow=false;saveMeta();renderAll();if(!docEdit){setFocus(true);reveal($('secStep'))}say()}
// ---------- Bereiche (Tab-Leiste) ----------
// Im Dokument bearbeiten: dieselbe Eingabekarte sitzt dann als Leiste unter dem Dokument
let docEdit=false;
function placeStep(){const st=$('secStep'),sh=$('docSheet');if(docEdit){if(st.parentNode!==sh)sh.append(st)}else if(st.parentNode===sh)$('ctx').after(st);document.body.classList.toggle('sheet',docEdit);fitDoc();$('bDocDone').hidden=!docEdit}
function closeSheet(){if(!docEdit)return;clearTimeout(normT);applyNorm(true);stopRec();docEdit=false;placeStep()}
$('bDocDone').onclick=closeSheet;
// Dokument so hoch wie der Platz über der Leiste, damit das gewählte Feld immer sichtbar ist
function fitDoc(){const dv=$('docView');dv.style.maxHeight=docEdit?Math.max(120,$('docSheet').getBoundingClientRect().top-dv.getBoundingClientRect().top-8)+'px':'';if(docEdit){lastCur='';markCur()}}
if(window.ResizeObserver)new ResizeObserver(fitDoc).observe($('docSheet'));
if(window.visualViewport){const kb=()=>{document.documentElement.style.setProperty('--kb',Math.max(0,Math.round(innerHeight-visualViewport.height-visualViewport.offsetTop))+'px');if(docEdit)requestAnimationFrame(fitDoc)};visualViewport.addEventListener('resize',kb);visualViewport.addEventListener('scroll',kb)}
function neuZeig(){const v=document.body.dataset.view;if(!/^(abl|plan|akte|out|rk|mw)$/.test(v))return;const y=scrollY;document.body.classList.add('still');document.body.dataset.view='';view(v);scrollTo(0,y);setTimeout(()=>document.body.classList.remove('still'),60)}
function view(v){if(document.body.dataset.view===v)return;if(v!=='doc')closeSheet();document.body.dataset.view=v;for(const b of document.querySelectorAll('.tabbar [data-v]'))b.setAttribute('aria-current',b.dataset.v===(v==='list'||v==='doc'?'fill':!LAP.matches&&/^(akte|plan|abl|mw)$/.test(v)?'set':v)?'page':'false');window.scrollTo({top:0});if(v==='doc')schedPrev();if(v==='akte')akShow();else akHide();if(KEY&&W_){if(v==='rk'&&RK){RK.render();rkH='';rkVor(80)}if(v==='out'){syncDoc();renderOut();outAuto()}if(v==='plan'&&PL){PL.zeig();PL.render()}if(v==='abl')renderAbl();if(v==='mw'&&MW)mwZeig()}kopf()}
function reveal(el){if(/^(ctx|tripCard|secJob)$/.test(el.id))setFocus(false);const v=el.closest('.view')?.dataset.view;if(v)view(v);requestAnimationFrame(()=>el.scrollIntoView({behavior:'smooth',block:'start'}))}
document.querySelector('.tabbar').onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;if(b.dataset.v==='fill'&&document.body.dataset.view==='fill')setFocus(false);view(b.dataset.v)};
// Falsches Datum oder falsche Uhrzeit: erst korrigieren, dann weiter
function stopBad(){clearTimeout(normT);applyNorm(true);const p=cur(),a=p&&A(p.id);if(!a||(a.bad==null&&!a.gbad))return false;if(p.lay==='g'){renderGrid();$('ansErr').textContent='Rot markierte Felder sind nicht übernommen. Datum so: 01.01.2027, Uhrzeit so: 19:00'}else{markAns();$('ans').focus()}return true}
const next=keep=>{if(stopBad())return;let j=S.idx+1;while(j<S.points.length&&(isDel(S.points[j])||isSkip(S.points[j])))j++;if(j<S.points.length)go(j,keep===true);else{stopRec();reveal($('secOut'))}};
const prev=keep=>{let j=S.idx-1;while(j>0&&(isDel(S.points[j])||isSkip(S.points[j])))j--;if(j>=0)go(j,keep===true)};
const openFrom=i=>{const n=S.points.length;for(let k=0;k<n;k++){const j=(i+k)%n,q=S.points[j];if(isOpen(q))return j}return-1};
$('bOpen').onclick=()=>{const j=openFrom(S.idx+1);if(j>=0)go(j)};$('stepNo').onclick=()=>view('list');
const live=()=>!!(WH&&WH.listening);
$('bNext').onclick=()=>next();$('bPrev').onclick=()=>prev();

// Dateien
async function toJpeg(file){const bmp=await createImageBitmap(file);const sc=Math.min(1,2000/Math.max(bmp.width,bmp.height));const c=document.createElement('canvas');c.width=Math.round(bmp.width*sc);c.height=Math.round(bmp.height*sc);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(bmp,0,0,c.width,c.height);bmp.close?.();
  const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.85));return{bytes:new Uint8Array(await blob.arrayBuffer()),w:c.width,h:c.height}}
function decodeText(buf){let t=new TextDecoder('utf-8').decode(buf);if(t.includes('\uFFFD'))try{t=new TextDecoder('windows-1252').decode(buf)}catch(e){}return t.replace(/^\uFEFF/,'')}
function parseCsv(t){const lines=t.split(/\r?\n/).filter(l=>l.trim()!=='');if(!lines.length)return[];const h=lines[0];const v=lines.slice(0,8),d=[';','\t'].find(q=>v.some(l=>l.split(q).length>1))||',';
  const sp=l=>{if(v.every(q=>q.split(d).length<2))return[l];const out=[];let c='',q=false;for(let i=0;i<l.length;i++){const ch=l[i];if(ch==='"'){if(q&&l[i+1]==='"'){c+='"';i++}else q=!q}else if(ch===d&&!q){out.push(c);c=''}else c+=ch}out.push(c);return out.map(s=>s.trim())};
  return lines.map(sp)}
async function parseXlsx(buf){const z=await JSZip.loadAsync(buf);const P=s=>new DOMParser().parseFromString(s,'application/xml');const gt=(d,n)=>[...d.getElementsByTagName(n)];
  let ss=[];const sf=z.file('xl/sharedStrings.xml');if(sf)ss=gt(P(await sf.async('string')),'si').map(si=>gt(si,'t').map(t=>t.textContent).join(''));
  let path='xl/worksheets/sheet1.xml';try{const wb=P(await z.file('xl/workbook.xml').async('string'));const rid=gt(wb,'sheet')[0].getAttribute('r:id');const rel=gt(P(await z.file('xl/_rels/workbook.xml.rels').async('string')),'Relationship').find(r=>r.getAttribute('Id')===rid);if(rel){const t=rel.getAttribute('Target');path=t.startsWith('/')?t.slice(1):'xl/'+t.replace(/^\.\//,'')}}catch(e){}
  const sh=z.file(path);if(!sh)throw new Error('Tabellenblatt nicht gefunden');const rows=[];
  for(const r of gt(P(await sh.async('string')),'row')){const row=[];for(const c of gt(r,'c')){const ref=c.getAttribute('r')||'';let col=0;for(const ch of ref.replace(/\d/g,''))col=col*26+ch.charCodeAt(0)-64;col=col?col-1:row.length;
      const t=c.getAttribute('t'),v=gt(c,'v')[0]?.textContent??'';let val=t==='s'?(ss[+v]??''):t==='inlineStr'?gt(c,'t').map(x=>x.textContent).join(''):t==='b'?(v==='1'?'WAHR':'FALSCH'):v;
      if(!t||t==='n'){const n=+v;if(v!==''&&isFinite(n))val=String(Math.round(n*1e10)/1e10).replace('.',',')}row[col]=val}
    for(let i=0;i<row.length;i++)if(row[i]==null)row[i]='';if(row.some(x=>x!==''))rows.push(row)}
  return rows}
$('fCam').onchange=$('fIn').onchange=async ev=>{const p=cur(),a=A(p.id),msg=$('fileMsg');const fs=[...ev.target.files];ev.target.value='';let n=0,ort='';
  for(const f of fs){msg.textContent='Verarbeite '+f.name+' …';try{const id=crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(36).slice(2);
      if(/^image\//.test(f.type)||/\.(jpe?g|png|heic|heif|webp|gif|bmp)$/i.test(f.name)){const j=await toJpeg(f);await queue(()=>putB('f:'+id,j.bytes));a.files.push({id,kind:'img',name:f.name,w:j.w,h:j.h});ort=ort||await ausFoto(f)}
      else if(/\.xlsx$/i.test(f.name)){const ab=await f.arrayBuffer();const rows=await parseXlsx(ab);await queue(()=>putJ('f:'+id,rows));await queue(()=>putB('o:'+id,new Uint8Array(ab)));a.files.push({id,kind:'data',name:f.name,nrows:rows.length,preview:rows.slice(0,3).map(r=>r.slice(0,6))})}
      else if(/\.(csv|txt|tsv)$/i.test(f.name)||/^text\//.test(f.type)){const ab=await f.arrayBuffer();const rows=parseCsv(decodeText(ab));await queue(()=>putJ('f:'+id,rows));await queue(()=>putB('o:'+id,new Uint8Array(ab)));a.files.push({id,kind:'data',name:f.name,nrows:rows.length,preview:rows.slice(0,3).map(r=>r.slice(0,6))})}
      else if(/\.xls$/i.test(f.name))throw new Error('Altes Excel-Format (.xls) – bitte als .xlsx oder .csv speichern');
      else throw new Error('Dateityp nicht unterstützt');n++}catch(e){msg.textContent=f.name+': '+e.message;saveMeta();renderStep();renderList();return}}
  msg.textContent=n?n+' Datei(en) verschlüsselt gespeichert.'+ort:'';saveMeta();renderStep();renderList()};

// ---------- Sprache ----------
function voice(){const vs=speechSynthesis.getVoices().filter(v=>/^de/i.test(v.lang));return vs.find(v=>v.localService&&/de-DE/i.test(v.lang))||vs.find(v=>v.localService)||null}
function say(){if(!S.set.speak||!window.speechSynthesis||!cur())return;const p=cur();if(live())stopRec();
  const cx=p.ctx&&p.ctx!==p.label?' Im Dokument steht: '+p.ctx.replace(/…/g,', Lücke, ')+'.':'';const u=new SpeechSynthesisUtterance('Punkt '+(S.idx+1)+' von '+S.points.length+'. '+p.label+'.'+cx+' '+(p.type==='pick'?'Bitte wählen: '+p.opts.map(o=>o.label).join(', ')+'.':p.lay==='g'?gQ(p)+'?':p.lay==='m'?mQ(p):TYPE_Q[p.type]));u.lang='de-DE';const v=voice();if(v)u.voice=v;else if(speechSynthesis.getVoices().length&&!speechSynthesis.getVoices().some(x=>x.localService))return;
  u.onend=()=>{if((whOn()||S.set.rec)&&p.type!=='img'&&cur()===p)startRec()};speechSynthesis.cancel();speechSynthesis.speak(u)}
$('bSpeak').onclick=()=>{const s=S.set.speak;S.set.speak=true;say();S.set.speak=s};
// ---------- Gesprochene Zahlen und Satzzeichen umwandeln ----------
const NU={null:0,eins:1,ein:1,eine:1,zwei:2,zwo:2,drei:3,vier:4,'fünf':5,sechs:6,sieben:7,acht:8,neun:9};
const NT={zehn:10,elf:11,'zwölf':12,dreizehn:13,vierzehn:14,'fünfzehn':15,sechzehn:16,siebzehn:17,achtzehn:18,neunzehn:19};
const NZ={zwanzig:20,'dreißig':30,dreissig:30,vierzig:40,'fünfzig':50,sechzig:60,siebzig:70,achtzig:80,neunzig:90};
function p99(s){if(s==='')return 0;if(s in NT)return NT[s];if(s in NZ)return NZ[s];if(s in NU&&s!=='null')return NU[s];
  const m=s.match(/^(ein|zwei|drei|vier|fünf|sechs|sieben|acht|neun)und(zwanzig|dreißig|dreissig|vierzig|fünfzig|sechzig|siebzig|achtzig|neunzig)$/);return m?NU[m[1]]+NZ[m[2]]:null}
function p999(s){const m=s.match(/^(.*?)hundert(.*)$/);if(m){const h=m[1]===''?1:p99(m[1]),r=p99(m[2]);return h==null||r==null||h>9?null:h*100+r}return p99(s)}
function pNum(s){s=s.toLowerCase();if(s==='null')return 0;if(!s)return null;
  let m=s.match(/^(.*?)million(?:en)?(.*)$/);if(m){const a=m[1]===''?1:p999(m[1].replace(/e$/,'')),b=pNum0(m[2]);return a==null||b==null?null:a*1e6+b}return pNum0(s)}
function pNum0(s){if(s==='')return 0;const m=s.match(/^(.*?)tausend(.*)$/);if(m){const a=m[1]===''?1:p999(m[1]),b=p999(m[2]);return a==null||b==null?null:a*1000+b}return p999(s)}
const ARTICLE=/^(ein|eine)$/i;
const SIGNS={punkt:'.',komma:',',doppelpunkt:':',fragezeichen:'?',ausrufezeichen:'!',semikolon:';',strichpunkt:';',bindestrich:'-',schrägstrich:'/',prozent:'%'};
function normSpeech(text){
  text=text.replace(/[^\S\n]*\b(nächste|neue) spalte\b[.,]?[^\S\n]*/gi,' | ');
  const tk=(text.match(/\n|[^\S\n]+|[\p{L}]+|\d+(?:[.,]\d+)*|[^\s\p{L}\d]/gu)||[]).map(t=>({t,k:t==='\n'?'nl':/^\s+$/.test(t)?'ws':/^\p{L}+$/u.test(t)?'w':/^\d/.test(t)?'n':'p'}));
  const nxt=(i,d=1)=>{let j=i+d;while(tk[j]&&(tk[j].k==='ws'||tk[j].k==='x'))j+=d;return j};
  // 1) Zahlwörter (auch über Leerzeichen hinweg: „zwei tausend fünfhundert“)
  for(let i=0;i<tk.length;i++){const x=tk[i];if(x.k!=='w'||pNum(x.t)==null)continue;
    let j=i,group=[i];while(true){const k=nxt(j);if(tk[k]&&tk[k].k==='w'&&pNum(tk[k].t)!=null&&tk[k-1].k==='ws'&&tk[k-1].t.length<3){group.push(k);j=k}else break}
    let best=null;for(let e=group.length;e>0;e--){const v=pNum(group.slice(0,e).map(g=>tk[g].t).join(''));if(v!=null){best={e,v};break}}
    if(!best)continue;const used=group.slice(0,best.e);
    if(used.length===1&&ARTICLE.test(x.t)){const k=nxt(i);const s=tk[k]&&tk[k].k==='w'&&/^(punkt|komma)$/i.test(tk[k].t);const k2=s&&nxt(k);if(!(s&&tk[k2]&&(tk[k2].k==='n'||(tk[k2].k==='w'&&pNum(tk[k2].t)!=null))))continue}
    tk[i]={t:String(best.v),k:'n'};for(let q=i+1;q<=used[used.length-1];q++)tk[q]={t:'',k:'x'};i=used[used.length-1]}
  const L=tk.filter(x=>x.k!=='x');tk.length=0;tk.push(...L);
  // 2) Dezimalzahlen: 2 Punkt 5 → 2.5, 2 Komma 5 → 2,5
  for(let i=0;i<tk.length;i++){if(tk[i].k!=='n')continue;const k=nxt(i);if(!tk[k]||tk[k].k!=='w'||!/^(punkt|komma)$/i.test(tk[k].t))continue;const k2=nxt(k);
    if(tk[k2]&&tk[k2].k==='n'&&/^\d+$/.test(tk[k2].t)){tk[i]={t:tk[i].t+(/^punkt$/i.test(tk[k].t)?'.':',')+tk[k2].t,k:'n'};for(let q=i+1;q<=k2;q++)tk[q]={t:'',k:'x'};i--;}}
  // 3) gesprochene Satzzeichen und Befehle
  let out=[];const trimL=()=>{while(out.length&&out[out.length-1].k==='ws')out.pop()};
  for(let i=0;i<tk.length;i++){const x=tk[i];if(x.k==='x')continue;const lw=x.k==='w'?x.t.toLowerCase():'';
    if(lw==='neue'||lw==='neuer'){const k=nxt(i);if(tk[k]&&/^(zeile|absatz)$/i.test(tk[k].t)){trimL();out.push({t:'\n',k:'nl'});i=k;while(tk[i+1]&&tk[i+1].k==='ws')i++;continue}}
    if(lw==='absatz'&&(out.length===0||out[out.length-1].k==='ws')){trimL();out.push({t:'\n',k:'nl'});while(tk[i+1]&&tk[i+1].k==='ws')i++;continue}
    if(lw==='minus'){const k=nxt(i);if(tk[k]&&tk[k].k==='n'){out.push({t:'-'+tk[k].t,k:'n'});i=k;continue}}
    if(lw==='grad'&&out.length&&(out[out.length-1].k==='n'||(out[out.length-2]||{}).k==='n')){trimL();const k=nxt(i);if(tk[k]&&/^celsius$/i.test(tk[k].t)){out.push({t:' °C',k:'p'});i=k}else out.push({t:'°',k:'p'});continue}
    if(lw in SIGNS){const sg=SIGNS[lw];trimL();if(sg==='%'&&out.length&&out[out.length-1].k==='n')out.push({t:' %',k:'p'});else out.push({t:sg,k:'p'});
      if(sg==='-'||sg==='/'){while(tk[i+1]&&tk[i+1].k==='ws')i++}continue}
    out.push(x)}
  // 4) Großschreibung nach Satzende
  let cap=false,res='';for(const x of out){if(x.k==='w'&&cap){res+=x.t[0].toUpperCase()+x.t.slice(1);cap=false;continue}if(x.k==='p'&&/[.?!]/.test(x.t)&&!/^\d/.test(x.t))cap=true;else if(x.k==='nl')cap=true;else if(x.k!=='ws')cap=false;res+=x.t}
  return res.replace(/[^\S\n]+\n/g,'\n');
}

const SR=()=>window.SpeechRecognition||window.webkitSpeechRecognition;
let rec=null,recWant=false,recBase='',recRestarts=0;
const joinT=(a,b)=>!b?a:!a?b:(a.endsWith('\n')||b.startsWith('\n')||a.endsWith(' ')?a+b:a+' '+b);
function stopRec(flush){if(WH&&WH.listening){WH.stop(!!flush);return}recWant=false;if(rec){const r=rec;rec=null;try{r.abort()}catch(e){}}$('bMic').setAttribute('aria-pressed','false');$('recState').textContent='';$('recLive').textContent=''}
function startRec(){if(whOn()){whStart();return}const C=SR();if(!C||!S.set.rec)return;stopRec();try{speechSynthesis.cancel()}catch(e){}
  recWant=true;recRestarts=0;recBase=$('ans').value.replace(/\s+$/,'');openRec()}
function openRec(){const C=SR(),p=cur();if(!p)return;const r=new C();rec=r;r.lang='de-DE';r.interimResults=true;r.continuous=true;r.maxAlternatives=1;const done=new Set();
  r.onresult=e=>{if(rec!==r)return;
    if(p.lay==='g'||p.lay==='m'||[...e.results].some(x=>x.isFinal&&(DEL.test(x[0].transcript.toLowerCase().replace(/[.!?,;:…]+/g,'').trim())||UNDEL.test(x[0].transcript.toLowerCase().replace(/[.!?,;:…]+/g,'').trim())))){for(let i=0;i<e.results.length;i++){const x=e.results[i];if(x.isFinal&&!done.has(i)){done.add(i);whText(p,(x[0].transcript||'').trim())}}return}
    const fin=[];let inter='',cmd=null;
    for(let i=0;i<e.results.length;i++){const res=e.results[i],t=(res[0]?.transcript||'').trim();if(!t)continue;
      if(!res.isFinal){inter+=(inter?' ':'')+t;continue}
      const c=t.toLowerCase().replace(/[.!?,;:]+$/,'').trim();
      if(/^(neue zeile|neuer absatz|absatz)$/.test(c)){fin.push('\n');continue}
      if(GOTO.test(c)&&findPoint(GOTO.exec(c)[1])>=0){if(!done.has(i)){done.add(i);cmd='goto:'+c}continue}
      if(/^(weiter|nächster punkt|zurück|stopp|stop|fertig)$/.test(c)||(p.type==='check'&&/^(ja|nein)$/.test(c))){if(!done.has(i)){done.add(i);cmd=c}continue}
      fin.push(t)}
    let add=fin.reduce((a,t)=>t==='\n'?a.replace(/ $/,'')+'\n':joinT(a,t),'');let text=joinT(recBase,add);if(S.set.norm)text=normSpeech(text);if(fin.length)text=korrText(p,text);
    if(p.type!=='check'&&p.type!=='pick'){setAns(p,text)}
    $('recLive').textContent=inter?'… '+(S.set.norm?normSpeech(inter):inter):'';
    if(cmd&&cmd.startsWith('goto:')){goSpoken(cmd.slice(5));return}
    if(cmd){if(cmd==='zurück')prev();else if(/^(stopp|stop|fertig)$/.test(cmd))stopRec();else if(cmd==='ja'||cmd==='nein'){stopRec();setCheck(cmd==='ja')}else next()}};
  r.onerror=e=>{if(rec!==r)return;if(e.error==='no-speech'||e.error==='aborted')return;recWant=false;
    $('recState').textContent=e.error==='not-allowed'||e.error==='service-not-allowed'?'Mikrofon nicht erlaubt – bitte in den Browser-Einstellungen freigeben, oder das Mikrofon der Tastatur nutzen.':e.error==='network'?'Die Spracherkennung dieses Browsers braucht Internet – nutze das Mikrofon der Tastatur.':'Spracherkennung: '+e.error};
  r.onend=()=>{if(rec!==r)return;if(recWant&&recRestarts<40&&cur()===p){recRestarts++;recBase=$('ans').value.replace(/\s+$/,'');setTimeout(()=>{if(recWant&&rec===r)openRec()},150)}else{rec=null;recWant=false;$('bMic').setAttribute('aria-pressed','false');$('recState').textContent='';$('recLive').textContent=''}};
  try{r.start();$('bMic').setAttribute('aria-pressed','true');$('recState').textContent='🎤 Ich höre zu – sprich ganz normal. Befehle: „weiter“, „zurück“, „neue Zeile“, „stopp“.'}catch(e){recWant=false;$('recState').textContent='Spracherkennung nicht verfügbar.'}}
const micReady=()=>whOn()||!!(S.set.rec&&SR());
$('bMic').onclick=()=>{if(rec||(WH&&WH.listening))stopRec(true);else if(micReady())startRec();else{reveal($('whBox'));$('whMsg').textContent='Zum Diktieren einmal das Sprachmodell laden und den Haken bei „Offline-Spracherkennung“ setzen. Danach steht der Knopf in jedem Feld bereit.'}};

// ---------- Offline-Spracherkennung (Whisper, läuft auf dem Gerät) ----------
const WH=window.IMSWhisper||null;let whHave={base:false,small:false};
const whModel=()=>S.set.whSmall?'small':'base';
function whOn(){return!!(WH&&WH.available&&S.set.wh&&whHave[whModel()])}
const getAns=p=>A(p.id).text||'';
function setAns(p,t){putAns(p,t);const a=A(p.id);if(cur()===p){$('ans').value=a.bad??a.text;markAns();renderKorr()}saveMeta();renderList()}
// Whisper hängt an jeden Abschnitt selbst einen Punkt an. Mit „Zahlen und Satzzeichen umwandeln“ gilt nur der gesprochene („… Punkt“).
const whClean=t=>S.set.norm?t.replace(/\s*[.!?…]+$/,'').trim():t;
// „gehe zu Messwerte“, „spring zu Punkt 5“, „zeige Bilder“ …
const GOTO=/^(?:geh(?:e|t|en)?|spring(?:e|t)?|wechsle|wechsel|navigiere)\s+(?:mal\s+|bitte\s+)?(?:zu(?:m|r)?|auf|nach|in|zu dem|zu der)?\s*(?:den\s+|die\s+|das\s+)?(.+)$/;
const nrm=x=>x.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N} ]+/gu,' ').replace(/\s+/g,' ').trim();
function bestMatch(labels,q){const qw=q.split(' ').filter(w=>w.length>1);let best=-1,bs=0;
  labels.forEach((lb,i)=>{const l=nrm(lb);if(!l)return;let sc=0;if(l===q)sc=100;else if(l.startsWith(q))sc=80;else if(l.includes(q))sc=60;
    else{const lw=l.split(' ');const hit=qw.filter(w=>lw.some(x=>x.startsWith(w.slice(0,Math.max(4,Math.ceil(w.length*.7))))||w.startsWith(x.slice(0,Math.max(4,Math.ceil(x.length*.7)))))).length;sc=qw.length?hit/qw.length*50:0}
    if(sc>bs){bs=sc;best=i}});return bs>=25?best:-1}
const numOf=q=>/^\d+$/.test(q)?+q:pNum(q.replace(/\s+/g,''));
function findPoint(q){q=nrm(q).replace(/^(punkt|feld|abschnitt|nummer)\s+/,'');if(!q)return-1;const d=numOf(q);if(d!=null&&d>=1&&d<=S.points.length)return d-1;return bestMatch(S.points.map(p=>p.label),q)}
function findChap(q){q=nrm(q).replace(/^(punkt|kapitel|abschnitt|nummer)\s+/,'');const ch=S.chaps||[];if(!q||!ch.length)return-1;const d=numOf(q);if(d!=null&&d>=1&&d<=ch.length)return d-1;
  let i=bestMatch(ch,q);if(i<0){const k=bestMatch(S.points.map(p=>p.label),q);if(k>=0&&S.points[k].chap)i=ch.indexOf(S.points[k].chap)}return i}
// „lösche Punkt Hardcopys“, „Kapitel 5 löschen“, „Punkt Hardcopys wiederherstellen“
const DEL=/^(?:lösch(?:e)?|entfern(?:e)?|streich(?:e)?)\s+(?:bitte\s+)?(?:den\s+|das\s+|die\s+)?(?:punkt|kapitel|abschnitt)\s+(.+)$|^(?:punkt|kapitel|abschnitt)\s+(.+?)\s+(?:löschen|entfernen|streichen)$/;
const UNDEL=/^(?:stell(?:e)?|hol(?:e)?)\s+(?:den\s+|das\s+|die\s+)?(?:punkt|kapitel|abschnitt)\s+(.+?)\s+wieder\s*(?:her|zurück)$|^(?:punkt|kapitel|abschnitt)\s+(.+?)\s+wieder\s*(?:herstellen|her)$/;
const isDel=p=>!!p&&!!p.chap&&(S.del||[]).includes(p.chap);
function setChap(name,del,spoken){S.del=(S.del||[]).filter(x=>x!==name);if(del)S.del.push(name);saveMeta();renderAll();
  const t=del?'Kapitel „'+name+'“ wird aus Dokument und Inhaltsverzeichnis entfernt.':'Kapitel „'+name+'“ ist wieder im Dokument.';$('recState').textContent=t+(del?' Rückgängig: „Kapitel '+name+' wiederherstellen“.':'');if(spoken)sayText(t.replace(/[„“]/g,''),true)}
// Whisper macht aus „Punkt“ oft einen Satzpunkt – kurze Befehle „lösche Hardcopys“ deshalb auch ohne „Punkt/Kapitel“
const DEL3=/^(?:lösch\w*|entfern\w*|streich\w*)\s+(?:bitte\s+)?(?:den\s+|das\s+|die\s+)?(.+)$/,UNDEL3=/^(.+?)\s+wieder\s*(?:herstellen|her)$/;
const strongChap=q=>{const i=findChap(q);if(i<0)return false;const a=nrm(S.chaps[i]),b=nrm(q).replace(/^(punkt|kapitel|abschnitt)\s+/,'');return /^\d+$/.test(b)||a.includes(b)||b.includes(a)||a.split(' ').some(w=>w.length>3&&b.includes(w.slice(0,5)))};
function delSpoken(c){let m=DEL.exec(c),undo=false;if(!m){m=UNDEL.exec(c);undo=true}
  if(!m&&c.split(' ').length<=5){m=DEL3.exec(c);undo=false;if(!m){m=UNDEL3.exec(c);undo=true}if(m&&!strongChap(m[1]))m=null}
  if(!m)return false;const q=m[1]||m[2],i=findChap(q);
  if(i<0){$('recState').textContent='Kapitel „'+q+'“ nicht gefunden.';sayText('Kapitel '+q+' nicht gefunden.',true);return true}
  setChap(S.chaps[i],!undo,true);return true}
// Whisper verhört „gehe zu“ manchmal als „die zu“ / „geht zu“ – kurze Sätze dieser Form auch akzeptieren
const GOTO2=/^(?:die|sie|geh\w*|jetzt|bitte|ich)\s+(?:zu(?:m|r)?|nach|auf|jetzt)\s+(?:den\s+|die\s+|das\s+)?(.+)$/;
function goSpoken(c){let m=GOTO.exec(c);if(!m){m=GOTO2.exec(c);if(!m||c.split(' ').length>6||findPoint(m[1])<0)return false}const i=findPoint(m[1]);
  if(i<0){$('recState').textContent='Punkt „'+m[1]+'“ nicht gefunden – sag z. B. „gehe zu Messwerte“ oder „gehe zu Punkt 5“.';sayText('Punkt '+m[1]+' nicht gefunden.');return true}
  go(i,live());return true}
function whText(p,t){poke();const c=t.toLowerCase().replace(/[.!?,;:…]+/g,'').trim();
  if(delSpoken(c))return;
  if(goSpoken(c))return;
  if(p.lay==='g'){gridHeard(p,t,c);return}
  if(p.lay==='m'){mxHeard(p,t,c);return}
  if(p.type==='pick'){if(cur()!==p)return;const k=p.opts.findIndex(o=>nrm(o.label)===nrm(c)||nrm(c).endsWith(nrm(o.label)));if(k>=0){setCheck(k);return}}
  if(/^(neue zeile|neuer absatz|absatz)$/.test(c)){if(p.type!=='check')setAns(p,getAns(p).replace(/[ \t]+$/,'')+'\n');return}
  if(/^(weiter|nächster punkt|zurück|stopp|stop|fertig)$/.test(c)||(p.type==='check'&&/^(ja|nein)$/.test(c))){if(cur()!==p)return;
    if(/^(stopp|stop|fertig)$/.test(c)){stopRec();return}
    if(c==='ja'||c==='nein'){setCheck(c==='ja');return}
    if(c==='zurück')prev(live());else next(live());return}
  if(p.type==='check')return;
  let text=joinT(getAns(p).replace(/[ \t]+$/,''),whClean(t));if(S.set.norm)text=normSpeech(text);const k=dKind(p);if(k&&k!=='e')text=S.set.norm?normSpeech(whClean(t)):whClean(t);else text=korrText(p,text);setAns(p,text)}
function whStart(){const p=cur();if(!p)return;try{speechSynthesis.cancel()}catch(e){}
  WH.start(whModel(),{text:t=>{const q=cur();if(q)whText(q,t)},state:(st,n,msg)=>{const on=st==='listen'||(st==='busy'&&WH.listening);$('bMic').setAttribute('aria-pressed',String(on||st==='load'));const sp=$('bMic').querySelector('span');if(sp)sp.textContent=on||st==='load'?'Stopp':'Diktieren';
    $('recState').textContent=st==='load'?'⏳ '+msg:st==='listen'?'🎤 Ich höre zu (offline) – sprich normal, kurze Pause nach jedem Satz. Befehle: „weiter“, „zurück“, „gehe zu …“, „neue Zeile“, „stopp“.':st==='error'?msg:WH.listening?$('recState').textContent:'';
    $('recLive').textContent=n?'… erkenne Sprache':''}})}
async function whRefresh(){if(!WH||!WH.available){$('whBox').hidden=true;return}
  try{whHave.base=(await WH.status('base')).ok;whHave.small=(await WH.status('small')).ok}catch(e){}
  const m=whModel(),have=whHave[m];$('whLoad').hidden=have;$('whDel').hidden=!(whHave.base||whHave.small);
  $('whLoad').textContent='Sprachmodell „'+m+'“ laden ('+WH.mb(WH.sizes[m])+')';
  if(!$('whProg').hidden)return;
  $('whMsg').textContent=have?'Modell „'+m+'“ ist auf dem Gerät (verschlüsselt). 🎤 tippen zum Sprechen.':S.set.wh?'Modell „'+m+'“ fehlt noch – einmal laden (WLAN empfohlen), danach geht alles offline.':'';
  renderStep()}
async function whGet(){const m=whModel(),bar=$('whProg'),msg=$('whMsg');$('whLoad').disabled=true;bar.hidden=false;
  try{await WH.download(m,(d,t)=>{bar.value=t?d/t:0;msg.textContent='Lade „'+m+'“ von der eigenen Adresse und prüfe jede Datei: '+WH.mb(d)+' von '+WH.mb(t)})
    bar.hidden=true;await whRefresh();msg.textContent='Fertig: Modell „'+m+'“ geprüft und verschlüsselt gespeichert. Ab jetzt offline nutzbar.'}
  catch(e){bar.hidden=true;msg.textContent='Laden abgebrochen: '+e.message+' – „Sprachmodell laden“ setzt dort fort, wo es aufgehört hat.';$('whLoad').hidden=false}
  $('whLoad').disabled=false}
if(WH){
  $('sWh').onchange=e=>{S.set.wh=e.target.checked;if(!S.set.wh)stopRec();saveMeta();whRefresh().then(()=>{if(S.set.wh&&!whHave[whModel()])whGet()})};
  $('sWhSmall').onchange=e=>{S.set.whSmall=e.target.checked;stopRec();WH.unload();saveMeta();whRefresh().then(()=>{if(S.set.wh&&!whHave[whModel()]){$('whMsg').textContent='Modell „'+whModel()+'“ ist noch nicht auf dem Gerät ('+WH.mb(WH.sizes[whModel()])+'). Zum Laden auf „Sprachmodell laden“ tippen.'}})};
  $('whLoad').onclick=whGet;
  $('whDel').onclick=async()=>{stopRec();for(const m of['base','small'])if(whHave[m])await WH.remove(m);await whRefresh();$('whMsg').textContent='Sprachmodelle vom Gerät gelöscht.'};
}else $('whBox').hidden=true;

// ---------- Live-Dokument ----------
const rowsCache={},tplUrls={};let prevT=null,prevGen=0;
function schedPrev(){if(SW)return;clearTimeout(prevT);prevT=setTimeout(renderPreview,350)}
const MIME={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',bmp:'image/bmp',webp:'image/webp'};
async function renderPreview(){if(SW){prevT=setTimeout(renderPreview,500);return}if(!KEY||!tplBytes||!S.points.length)return;const gen=++prevGen;
  try{const imgMap={};const {xml,z,rels}=await buildDocx({preview:true,imgMap});
    const relMap={};for(const r of rels.getElementsByTagName('Relationship'))relMap[r.getAttribute('Id')]=r.getAttribute('Target');
    const src=async rid=>{if(imgMap[rid])return fileURL(imgMap[rid]);const t=relMap[rid];if(!t)return'';const path=t.startsWith('/')?t.slice(1):'word/'+t.replace(/^\.\//,'');const key=S.tplName+'|'+path;
      if(key in tplUrls)return tplUrls[key];const f=z.file(path),ext=(path.split('.').pop()||'').toLowerCase();if(!f||!MIME[ext])return tplUrls[key]='';return tplUrls[key]=URL.createObjectURL(new Blob([await f.async('uint8array')],{type:MIME[ext]}))};
    const pidOf=el=>{const a=el.getAttribute('fapid');if(a)return a;const tg=wv(kid(kid(el,'sdtPr'),'tag'))||'';const m=IMS_RE.exec(tg);if(m)return m[2]||'';return tg.startsWith('fa:ph:')?'ph:'+tg.slice(6):''};
    const pa=id=>id?` data-pid="${esc(id)}"`:'';
    const phMark=t=>{let o='',last=0;for(const m of t.matchAll(PH)){o+=esc(t.slice(last,m.index))+`<mark class="pt" data-pid="${esc('ph:'+(m[1]||m[2]||m[3]).trim())}">${esc(m[0])}</mark>`;last=m.index+m[0].length}return o+esc(t.slice(last))};
    let mxTop=false;
    async function para(p){
      if(p.hasAttribute('farow')){const c=cb5(p)||[],i=p.getAttribute('farow'),q=S.points.find(x=>x.id===p.getAttribute('fapid')),hd=mxTop?'':`<div class="mxh"><span></span>${OPT5.map(o=>`<i>${o}</i>`).join('')}</div>`;mxTop=true;
        return hd+`<div class="mxr" data-pid="${esc(p.getAttribute('fapid'))}" data-r="${i}"><span>${esc(q?q.rows[i]:'')}</span>${c.map((s,k)=>`<button data-k="${k}" aria-label="${OPT5[k]}">${txtOf(s)}</button>`).join('')}</div>`}
      if(txtOf(p))mxTop=false;
      const pp=kid(p,'pPr'),stl=wv(kid(pp,'pStyle'))||'',jc=wv(kid(pp,'jc'))||'';const head=/heading|berschrift|title|titel/i.test(stl);let h='';const st={code:false,pend:'',open:0};
      async function inl(el){for(const n of el.children){if(n.namespaceURI!==W)continue;const ln=n.localName;
        if(ln==='r')await run(n);else if(ln==='sdt'){const c=kid(n,'sdtContent'),id=pidOf(n);h+=`<span class="${id?'pt':''}"${pa(id)}>`;if(c)await inl(c);h+='</span>'}
        else if(['hyperlink','smartTag','ins','fldSimple','customXml'].includes(ln))await inl(n)}}
      async function run(r){const rp=kid(r,'rPr'),on=x=>{const e=kid(rp,x);return!!e&&!/^(0|false|none)$/.test(wv(e)||'')};const b=on('b'),i=on('i'),u=on('u');
        const wrap=t=>(b?'<b>':'')+(i?'<i>':'')+(u?'<u>':'')+t+(u?'</u>':'')+(i?'</i>':'')+(b?'</b>':'');
        for(const c of r.children){const ln=c.localName;
          if(c.namespaceURI===W&&ln==='fldChar'){const ty=wa(c,'fldCharType');
            if(ty==='begin'){st.code=true;st.pend=r.getAttribute('fapid')||'';const cb=kid(kid(c,'ffData'),'checkBox');if(cb){const ch=kid(cb,'checked'),df=kid(cb,'default');const x=ch?!/^(0|false)$/.test(wv(ch)||'1'):!!df&&!/^(0|false)$/.test(wv(df)||'0');h+=`<span class="${st.pend?'pt':''}"${pa(st.pend)}>${x?'☒':'☐'}</span>`;st.pend=''}}
            else if(ty==='separate'){st.code=false;if(st.pend){h+=`<span class="pt"${pa(st.pend)}>`;st.open++;st.pend=''}}
            else if(ty==='end'){st.code=false;st.pend='';if(st.open){h+='</span>';st.open--}}continue}
          if(st.code)continue;
          if(ln==='t')h+=wrap(phMark(c.textContent));else if(ln==='tab')h+='&emsp;&emsp;';else if(ln==='br'||ln==='cr')h+='<br>';else if(ln==='sym')h+='•';
          else if(ln==='drawing'||ln==='AlternateContent'||ln==='pict'){const bl=c.getElementsByTagNameNS(NS.a,'blip')[0],ex=c.getElementsByTagNameNS(NS.wp,'extent')[0];if(bl){const u=await src(bl.getAttributeNS(NS.r,'embed'));const w=ex?Math.round(+ex.getAttribute('cx')/9525):'';h+=u?`<img alt="" src="${esc(u)}"${w?` style="width:${w}px"`:''}>`:'<i>[Grafik]</i>'}}}}
      await inl(p);while(st.open--> 0)h+='</span>';
      return `<p class="${head?'h':''}" style="text-align:${/center/.test(jc)?'center':/right|end/.test(jc)?'right':'left'}">${h||'&nbsp;'}</p>`}
    async function table(t){const grid=kids(kid(t,'tblGrid'),'gridCol').map(g=>+wa(g,'w')||1000),tot=grid.reduce((a,b)=>a+b,0)||1;
      let h='<table>'+(grid.length?'<colgroup>'+grid.map(g=>`<col style="width:${(g/tot*100).toFixed(1)}%">`).join('')+'</colgroup>':'');
      const rows=[];const cr=el=>{for(const n of el.children){if(n.namespaceURI!==W)continue;if(n.localName==='tr')rows.push(n);else if(n.localName==='sdt'){const c=kid(n,'sdtContent');if(c)cr(c)}}};cr(t);
      for(const tr of rows){h+='<tr>';const cells=[];const cc=(el,id)=>{for(const n of el.children){if(n.namespaceURI!==W)continue;if(n.localName==='tc')cells.push({tc:n,id:id||n.getAttribute('fapid')||''});else if(n.localName==='sdt'){const c=kid(n,'sdtContent');if(c)cc(c,pidOf(n))}}};cc(tr,'');
        for(const {tc,id} of cells){const sp=+wv(kid(kid(tc,'tcPr'),'gridSpan'))||1;const inner=await blocks(tc);h+=`<td${sp>1?` colspan="${sp}"`:''}>${id?`<div class="pt"${pa(id)}>${inner}</div>`:inner}</td>`}h+='</tr>'}
      return h+'</table>'}
    async function blocks(el){let h='';for(const n of el.children){if(n.namespaceURI!==W)continue;const ln=n.localName;
      if(ln==='p'){const id=n.getAttribute('fapid');h+=id&&!n.hasAttribute('farow')?`<div class="pt"${pa(id)}>${await para(n)}</div>`:await para(n)}else if(ln==='tbl')h+=await table(n);else if(ln==='sdt'){const c=kid(n,'sdtContent'),id=pidOf(n);h+=`<div class="${id?'pt':''}"${pa(id)}>`+(c?await blocks(c):'')+'</div>'}}return h}
    const html=await blocks(kid(xml.documentElement,'body')||xml.documentElement);
    if(gen!==prevGen)return;const dv=$('docView'),top=dv.scrollTop;dv.innerHTML=html;dv.scrollTop=top;markCur(true);
  }catch(e){$('docView').textContent='Vorschau nicht möglich: '+e.message}}
let lastCur='';
function markCur(force){const dv=$('docView'),p=cur();if(!dv||!p)return;dv.querySelectorAll('.cur').forEach(e=>e.classList.remove('cur'));
  const els=[...dv.querySelectorAll('[data-pid]')].filter(e=>e.dataset.pid===p.id);els.forEach(e=>e.classList.add('cur'));
  if(els[0]){if(lastCur!==p.id){const r=els[0].getBoundingClientRect(),d=dv.getBoundingClientRect();const y=r.top-d.top-dv.clientHeight/3;dv.scrollTo({top:dv.scrollTop+y,behavior:Math.abs(y)>dv.clientHeight*2?'instant':'smooth'})}lastCur=p.id}}
$('docView').onclick=e=>{const el=e.target.closest('[data-pid]');if(!el)return;const i=S.points.findIndex(p=>p.id===el.dataset.pid);if(i<0)return;
  // Kästchen direkt im Dokument antippen: sofort setzen, ohne die Leiste zu öffnen
  const bx=e.target.closest('[data-k]');if(bx&&el.dataset.r!=null){const p=S.points[i],r=+el.dataset.r,k=+bx.dataset.k;mSet(p,r,k,true);const v=vals(p)[r];el.querySelectorAll('[data-k]').forEach((b,j)=>b.textContent=marks(v).includes(j)?'☒':'☐');if(S.idx===i||docEdit){S.idx=i;mR=r}renderStep();renderList();return}
  if(el.dataset.r!=null){mR=+el.dataset.r;keepRow=true}docEdit=true;placeStep();go(i)};
// Dokument vorlesen
function readDoc(){if(!window.speechSynthesis)return;stopRec();speechSynthesis.cancel();const dv=$('docView');
  const items=[...dv.querySelectorAll(':scope > p, :scope > div > p, :scope > div p, tr, .mxr')].filter(e=>!(e.tagName==='P'&&e.closest('td')));
  const say=e=>{if(e.classList.contains('mxr')){const k=[...e.querySelectorAll('button')].map((b,i)=>b.textContent==='☒'?OPT5[i]:'').filter(Boolean);return e.firstElementChild.innerText+': '+(k.join(' und ')||'noch offen')}let t=e.tagName==='TR'?[...e.children].map(td=>td.innerText.trim()).filter(Boolean).join(', '):e.innerText;
    t=t.replace(/\{\{\s*([^{}]+?)\s*\}\}|«([^«»]+)»|\[\[([^\[\]]+)\]\]/g,(m,a,b,c)=>(a||b||c)+', noch leer,').replace(/☒/g,' angekreuzt ').replace(/☐/g,' nicht angekreuzt ').replace(/[\u2002]+/g,' leer ').replace(/\s+/g,' ').trim();return t};
  const list=items.map(e=>({e,t:say(e)})).filter(x=>x.t&&x.t!=='leer');if(!list.length)return;
  $('bRead').hidden=true;$('bStop').hidden=false;const v=voice();
  list.forEach(({e,t},i)=>{const u=new SpeechSynthesisUtterance(t);u.lang='de-DE';if(v)u.voice=v;u.rate=1.02;
    u.onstart=()=>{dv.querySelectorAll('.rd').forEach(x=>x.classList.remove('rd'));e.classList.add('rd');const r=e.getBoundingClientRect(),d=dv.getBoundingClientRect();dv.scrollTo({top:dv.scrollTop+r.top-d.top-40,behavior:'smooth'})};
    if(i===list.length-1)u.onend=stopRead;speechSynthesis.speak(u)})}
function stopRead(){try{speechSynthesis.cancel()}catch(e){}$('bRead').hidden=false;$('bStop').hidden=true;$('docView').querySelectorAll('.rd').forEach(x=>x.classList.remove('rd'))}
$('bRead').onclick=readDoc;$('bStop').onclick=stopRead;

// ---------- Liste ----------
function summary(p){const a=S.ans[p.id];if(!a)return'—';if(a.bad!=null)return'Bitte korrigieren: '+a.bad;if(a.gbad)return a.gbad+(a.gbad===1?' Feld':' Felder')+' bitte korrigieren';if(p.lay==='m'){const v=vals(p),n=v.filter(x=>x!=null).length,c=k=>v.filter(x=>marks(x).includes(k)).length;return!n?'—':p.virt?'Vorhanden: '+(p.rows.filter((_,i)=>v[i]===0).map(x=>x.replace('Antrieb: ','')).join(', ')||'nichts angegeben')+(n<v.length?' · '+(v.length-n)+' offen':''):allNv(p)?'nicht vorhanden':n+' von '+v.length+[1,2,3].map(k=>c(k)?' · '+c(k)+' '+OPT5[k]:'').join('')}if(p.type==='check')return a.check==null?'—':a.check?'Ja':'Nein';if(p.type==='pick')return a.check==null?'—':(p.opts[a.check]||{}).label||'—';if(p.lay==='g'){const n=a.text.trim()?a.text.trim().split('\n').length:0;return n?n+(n===1?' Zeile':' Zeilen')+' · '+a.text.split('\n')[0].replace(/ \| /g,' · ').slice(0,60):'—'}
  const ni=a.files.filter(f=>f.kind==='img').length,nd=a.files.length-ni;return [a.text.trim().slice(0,80),ni?ni+' Bild(er)':'',nd?nd+' Messwert-Datei(en)':''].filter(Boolean).join(' · ')||'—'}
function renderList(){if(!S.points.length)return;
  const oo=$('onlyOpen').checked;let lg='';$('plist').innerHTML=S.points.map((p,i)=>oo&&!isOpen(p)&&!isBad(p)?'':(grp(p)!==lg?`<li class="gh">${GN[lg=grp(p)]}</li>`:'')+`<li${isDel(p)?' class="del"':''}><button data-i="${i}"${i===S.idx?' aria-current="step"':''}><span class="dot${isBad(p)?' bad':isDone(p)?' ok':''}"></span><span><b>${esc(p.label)}</b><br><span class="s">${isDel(p)?'Kapitel entfernt':esc(summary(p))}</span></span><span class="mut">${i+1}</span></button></li>`).join('')||'<li class="mut" style="padding:10px 0">Alles ausgefüllt.</li>';
  $('chapList').innerHTML=(S.chaps||[]).map((c,i)=>{const d=(S.del||[]).includes(c);return`<li${d?' class="del"':''}><span><span class="mut">${i+1}</span> ${esc(c)}</span><button class="${d?'':'ghost'}" data-chap="${i}">${d?'Wiederherstellen':'Entfernen'}</button></li>`}).join('');
  const open=S.points.filter(isOpen);
  $('outSum').innerHTML='';}
$('plist').onclick=e=>{const b=e.target.closest('[data-i]');if(b)go(+b.dataset.i)};
$('chapList').onclick=e=>{const b=e.target.closest('[data-chap]');if(!b)return;const c=S.chaps[+b.dataset.chap];setChap(c,!(S.del||[]).includes(c),false)};
$('delNote').onclick=e=>{if(e.target.id==='bUndel')setChap(cur().chap,false,false)};
// Punkte-Leiste (Chips) zum schnellen Springen
// Formular & Auftrag: eingeklappt, sobald alles gewählt ist
let ctxOpen=false;
function renderCtx(){const has=S.points.length,k=S.job.kind;const fold=has&&k&&!ctxOpen&&!$('cleanHint').innerHTML&&!$('cleanBox').innerHTML;$('ctx').classList.toggle('fold',!!fold);
  $('ctxLine').innerHTML=has&&k?`<b>${esc(folderName())}</b><span>${KN[k]}${S.lang==='en'?', Englisch':''}</span>`:'';$('ctxEdit').textContent=fold?'Ändern':'Einklappen';$('ctxEdit').hidden=!(has&&k)}
$('ctxEdit').onclick=()=>{ctxOpen=!ctxOpen;renderCtx()};
$('stepHint').onclick=e=>e.currentTarget.classList.toggle('open');

// ---------- Word schreiben ----------
const EMU=914400/96;
// Unterschriftszeile des Berichts: Datum, Kunde, IMS
const sigZ=t=>{const r=kids(t,'tr'),c=r.length===1?kids(r[0],'tc'):[];return c.length===3&&/^(datum|date)\b/i.test(txtOf(c[0]))&&/^(kunde|customer)\b/i.test(txtOf(c[1]))&&/^IMS\b/.test(txtOf(c[2]))?c:null};
async function buildDocx(opts={}){
  const {z,xml}=await openDocx(tplBytes);const PV=!!opts.preview;const ser=new XMLSerializer();const P=s=>new DOMParser().parseFromString(s,'application/xml');
  const relsPath='word/_rels/document.xml.rels';const rels=P(z.file(relsPath)?await z.file(relsPath).async('string'):'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>');
  const ct=P(await z.file('[Content_Types].xml').async('string'));
  const CTN='http://schemas.openxmlformats.org/package/2006/content-types',RN='http://schemas.openxmlformats.org/package/2006/relationships';
  if(![...ct.documentElement.children].some(e=>e.localName==='Default'&&/^jpe?g$/i.test(e.getAttribute('Extension'))&&e.getAttribute('Extension').toLowerCase()==='jpg')){const d=ct.createElementNS(CTN,'Default');d.setAttribute('Extension','jpg');d.setAttribute('ContentType','image/jpeg');ct.documentElement.insertBefore(d,ct.documentElement.firstChild)}
  for(const o of [...ct.documentElement.children])if(o.getAttribute('PartName')==='/word/document.xml')o.setAttribute('ContentType','application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml');
  let nImg=0,docPr=7000;
  const imgRun=async f=>{let b=null;if(!PV){b=await getB('f:'+f.id);if(!b)return''}nImg++;const nm='fa_bild'+nImg+'.jpg',rid='rIdFa'+nImg;if(PV)opts.imgMap[rid]=f;else z.file('word/media/'+nm,b);
    const r=rels.createElementNS(RN,'Relationship');r.setAttribute('Id',rid);r.setAttribute('Type','http://schemas.openxmlformats.org/officeDocument/2006/relationships/image');r.setAttribute('Target','media/'+nm);rels.documentElement.appendChild(r);
    let w=Math.round(f.w*EMU),h=Math.round(f.h*EMU);const mw=5400000,mh=6480000,s=Math.min(1,mw/w,mh/h);w=Math.round(w*s);h=Math.round(h*s);const id=++docPr;
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${w}" cy="${h}"/><wp:docPr id="${id}" name="Bild ${id}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="${nm}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`};
  const runsT=(t,rPr)=>t.split('\n').map(l=>l?`<w:r>${rPr}<w:t xml:space="preserve">${xe(l)}</w:t></w:r>`:'').join(`<w:r>${rPr}<w:br/></w:r>`);
  const tbl=rows=>{const cut=rows.slice(0,500),nc=Math.max(1,...cut.map(r=>r.length)),cw=Math.floor(9000/nc);const b='<w:top w:val="single" w:sz="4" w:space="0" w:color="808080"/><w:left w:val="single" w:sz="4" w:space="0" w:color="808080"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="808080"/><w:right w:val="single" w:sz="4" w:space="0" w:color="808080"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="808080"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="808080"/>';
    return `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>${b}</w:tblBorders><w:tblLook w:val="04A0"/></w:tblPr><w:tblGrid>${('<w:gridCol w:w="'+cw+'"/>').repeat(nc)}</w:tblGrid>${cut.map((r,i)=>'<w:tr>'+Array.from({length:nc},(_,j)=>`<w:tc><w:tcPr><w:tcW w:w="${cw}" w:type="dxa"/></w:tcPr><w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr><w:r><w:rPr>${i===0?'<w:b/>':''}<w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">${xe(r[j]??'')}</w:t></w:r></w:p></w:tc>`).join('')+'</w:tr>').join('')}</w:tbl>`+(rows.length>500?`<w:p><w:r><w:rPr><w:i/></w:rPr><w:t>… ${rows.length-500} weitere Zeilen in der Originaldatei</w:t></w:r></w:p>`:'')+'<w:p/>'};
  async function content(p,pPr,rPr){const a=S.ans[p.id];const blocks=[],inl=[];const t=a.text.replace(/\s+$/,'');
    if(t){t.split('\n').forEach(l=>blocks.push(`<w:p>${pPr}${runsT(l,rPr)}</w:p>`));inl.push(runsT(t,rPr))}
    for(const f of a.files){if(f.kind==='img'){const r=await imgRun(f);if(r){blocks.push(`<w:p>${pPr}${r}</w:p>`);inl.push(r)}}
      else{const rows=rowsCache[f.id]||(rowsCache[f.id]=(await getJ('f:'+f.id))||[]);blocks.push(`<w:p>${pPr}<w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${xe(f.name)}</w:t></w:r></w:p>`+tbl(rows));inl.push(runsT(rows.slice(0,200).map(r=>r.join('; ')).join('\n'),rPr))}}
    return{blocks:blocks.join(''),inline:inl.join(`<w:r>${rPr}<w:br/></w:r>`),simple:a.files.length===0&&!t.includes('\n')}}
  const phName=m=>(m[1]||m[2]||m[3]).trim();
  const wrapI=(n,x)=>`<w:sdt><w:sdtPr><w:alias w:val="${xe(n)}"/><w:tag w:val="fa:ph:${xe(n)}"/></w:sdtPr><w:sdtContent>${x||'<w:r/>'}</w:sdtContent></w:sdt>`;
  const frag=s=>{const d=P(`<x ${Object.entries(NS).map(([k,v])=>`xmlns:${k}="${v}"`).join(' ')}>${s}</x>`);if(d.getElementsByTagName('parsererror').length)throw new Error('Interner Fehler beim Erzeugen');return [...d.documentElement.childNodes].map(n=>xml.importNode(n,true))};
  const cleanRPr=r=>{const rp=kid(r,'rPr');if(!rp)return'';const c=rp.cloneNode(true);kids(c,'rStyle').forEach(s=>{if(/placeholder|platzhalter/i.test(wv(s)||''))s.remove()});kids(c,'color').forEach(s=>{if(/808080|7F7F7F|A6A6A6/i.test(wv(s)||''))s.remove()});return ser.serializeToString(c)};
  const firstR=el=>all(el,'r')[0];const pPrOf=p=>{const x=kid(p,'pPr');return x?ser.serializeToString(x):''};
  const body=xml.documentElement,sdts=realSdts(body),flds=all(body,'fldChar');
  const byId=Object.fromEntries(S.points.map(p=>[p.id,p]));
  if(PV){sdts.forEach((x,i)=>x.setAttribute('fapid','sdt:'+i));flds.forEach((x,i)=>{if(wa(x,'fldCharType')==='begin')x.parentNode.setAttribute('fapid','ff:'+i)});
    for(const p of S.points)if(p.type==='pick')for(const o of p.opts||[])if(sdts[o.i])sdts[o.i].setAttribute('fapid',p.id)}
  const regs=layFind(xml);
  // Inhaltssteuerelemente
  for(const [i,sdt] of sdts.entries()){const p=byId['sdt:'+i];if(!p||!isDone(p))continue;const a=S.ans[p.id],pr=kid(sdt,'sdtPr'),c=kid(sdt,'sdtContent');if(!c)continue;
    kids(pr,'showingPlcHdr').forEach(n=>n.remove());
    const cb=[...(pr?.children||[])].find(x=>x.localName==='checkbox');
    if(p.type==='check'||cb){const on=a.check===true||(a.check==null&&/^(ja|x|1)$/i.test(a.text.trim()));
      if(cb){const ch=[...cb.children].find(x=>x.localName==='checked');if(ch)ch.setAttributeNS(NS.w14,'w14:val',on?'1':'0');const t=all(c,'t')[0];if(t)t.textContent=on?'☒':'☐';continue}
      const r=firstR(c),rp=r?cleanRPr(r):'';const t=on?'Ja':'Nein';if(kids(c,'p').length)c.replaceChildren(...frag(`<w:p>${pPrOf(kids(c,'p')[0])}${runsT(t,rp)}</w:p>`));else c.replaceChildren(...frag(runsT(t,rp)));continue}
    kids(pr,'text').forEach(n=>n.remove());
    if(!kid(pr,'tag')&&!kid(pr,'alias')){const o=all(c,'t').map(t=>t.textContent).join('').trim();if(o&&o.length<=40){const tg=xml.createElementNS(W,'w:tag');tg.setAttributeNS(W,'w:val','imsv:'+o);const id=kid(pr,'id');pr.insertBefore(tg,id||pr.firstChild?.nextSibling||null)}}
    let host=c;const tc=kids(c,'tc')[0];if(tc)host=tc;
    const blockLvl=kids(host,'p').length||kids(host,'tbl').length;const r=firstR(host),rp=r?cleanRPr(r):'';
    if(blockLvl){const p0=kids(host,'p')[0];const pp=p0?pPrOf(p0):'';const cc=await content(p,pp,rp);const keep=kids(host,'tcPr');host.replaceChildren(...keep,...frag(cc.blocks||`<w:p>${pp}</w:p>`));const last=host.lastElementChild;if(tc&&last?.localName!=='p')host.appendChild(frag('<w:p/>')[0])}
    else{const cc=await content(p,'',rp);c.replaceChildren(...frag(cc.inline||''))}}
  // Alte Formularfelder
  for(const [i,fc] of flds.entries()){const p=byId['ff:'+i];if(!p||!isDone(p))continue;const a=S.ans[p.id],ff=kid(fc,'ffData'),cbx=kid(ff,'checkBox'),r0=fc.parentNode;
    if(cbx){const on=a.check===true;kids(cbx,'checked').forEach(n=>n.remove());cbx.appendChild(frag(`<w:checked w:val="${on?1:0}"/>`)[0]);continue}
    const rp=cleanRPr(r0);let n=r0.nextElementSibling,sep=null,end=null;const between=[];
    while(n){const f=all(n,'fldChar')[0],ty=f&&wa(f,'fldCharType');if(ty==='separate'&&!sep)sep=n;else if(ty==='end'){end=n;break}else if(sep)between.push(n);n=n.nextElementSibling}
    if(!end)continue;between.forEach(x=>x.remove());const cc=await content(p,'',rp);const nodes=frag((sep?'':`<w:r>${rp}<w:fldChar w:fldCharType="separate"/></w:r>`)+cc.inline);nodes.forEach(x=>end.parentNode.insertBefore(x,end))}
  // Platzhalter
  for(const pEl of all(body,'p')){const full=ownText(pEl);if(!PH.test(full)){PH.lastIndex=0;continue}PH.lastIndex=0;
    const ms=[...full.matchAll(PH)].map(m=>({m,p:byId['ph:'+(m[1]||m[2]||m[3]).trim()]}));if(!ms.some(x=>x.p&&isDone(x.p)))continue;
    const r=all(pEl,'r').find(x=>closestP(x)===pEl),rp=r?cleanRPr(r):'',pp=pPrOf(pEl);
    const special=all(pEl,'drawing').length||all(pEl,'pict').length||all(pEl,'txbxContent').length;
    if(ms.length===1&&full.trim()===ms[0].m[0].trim()&&ms[0].p&&isDone(ms[0].p)&&!special){const cc=await content(ms[0].p,pp,rp);if(!cc.simple){const nodes=frag(wrapI(phName(ms[0].m),cc.blocks));nodes.forEach(x=>pEl.parentNode.insertBefore(x,pEl));pEl.remove();continue}}
    if(special){for(const t of all(pEl,'t'))if(closestP(t)===pEl)t.textContent=t.textContent.replace(PH,(m0,a,b,c)=>{const q=byId['ph:'+(a||b||c).trim()];return q&&isDone(q)?(q.type==='check'?(S.ans[q.id].check?'Ja':'Nein'):S.ans[q.id].text.replace(/\n/g,' ')):m0});continue}
    let out='',last=0;for(const {m,p} of ms){out+=runsT(full.slice(last,m.index),rp);last=m.index+m[0].length;
      if(p&&isDone(p)){out+=wrapI(phName(m),p.type==='check'?runsT(S.ans[p.id].check?'Ja':'Nein',rp):(await content(p,'',rp)).inline)}else out+=runsT(m[0],rp)}
    out+=runsT(full.slice(last),rp);
    const keepP=kids(pEl,'pPr');pEl.replaceChildren(...keepP,...frag(out))}
  // Auswahl-Kästchen (Ja / Nein / Prüfen)
  for(const p of S.points){if(p.type!=='pick'||!isDone(p))continue;(p.opts||[]).forEach((o,k)=>{const sdt=sdts[o.i];if(!sdt)return;const pr=kid(sdt,'sdtPr'),c=kid(sdt,'sdtContent');
    const cb=[...(pr?.children||[])].find(x=>x.localName==='checkbox');if(!cb)return;const on=S.ans[p.id].check===k;const ch=[...cb.children].find(x=>x.localName==='checked');if(ch)ch.setAttributeNS(NS.w14,'w14:val',on?'1':'0');const t=all(c,'t')[0];if(t)t.textContent=on?'☒':'☐'})}
  // Tabellenzellen, Beschreibungs-Tabellen und Abschnitte
  let bmk=90000;const rpOfP=p0=>{const r=p0&&kid(kid(p0,'pPr'),'rPr');if(!r)return'';const c=r.cloneNode(true);[...c.children].filter(x=>/^(ins|del|moveFrom|moveTo|rPrChange)$/.test(x.localName)).forEach(x=>x.remove());return ser.serializeToString(c)};
  const wrapL=(n,id,inner)=>`<w:sdt><w:sdtPr><w:tag w:val="ims:${n}:${xe(id.slice(0,48))}"/><w:id w:val="${100000000+Math.floor(Math.random()*800000000)}"/></w:sdtPr><w:sdtContent>${inner}</w:sdtContent></w:sdt>`;
  const fillCell=(tc,lines,id,mark)=>{const ps=kids(tc,'p'),n=Math.max(1,ps.length),pp=ps[0]?pPrOf(ps[0]):'',rp=rpOfP(ps[0]);
    const bm=mark?(()=>{const k=++bmk;return`<w:bookmarkStart w:id="${k}" w:name="_ims_add${k}"/><w:bookmarkEnd w:id="${k}"/>`})():'';
    const inner=(lines.length?lines:['']).map((l,i)=>`<w:p>${pp}${i===0?bm:''}${runsT(l,rp)}</w:p>`).join('');
    tc.replaceChildren(...kids(tc,'tcPr'),...frag(wrapL(n,id,inner)))};
  const linesOf=t=>t.replace(/\s+$/,'').split('\n').map(l=>l.replace(/\s+$/,''));
  const wart=docMode(xml)==='wartung',padB=(n,t,pp,files)=>wart?`<w:p>${pp}</w:p>`.repeat(Math.max(0,n-(t?t.split('\n').length:0)-files*8)):'';
  for(const r of regs){const p=byId[r.id];
    if(r.k==='m'){const v=(S.ans[r.id]||{}).vals||[];r.rows.forEach((q,i)=>{q.cb.forEach((s,k)=>setCb(s,marks(v[i]).includes(k)));if(PV){q.p.setAttribute('fapid',r.id);q.p.setAttribute('farow',i)}});continue}
    if(r.k==='f'){const v=(S.ans[r.id]||{}).check;r.boxes.forEach((f,k)=>setFf(f,v===k));if(PV)r.el.setAttribute('fapid',r.id);continue}
    if(!p||!isDone(p)){if(PV){if(r.k==='x')r.el.setAttribute('fapid',r.id);else if(r.k==='c')r.cell.setAttribute('fapid',r.id);else if(r.k==='l')r.el.setAttribute('fapid',r.id);else if(r.k==='n')[r.el,...r.slots].forEach(x=>x.setAttribute('fapid',r.id));else if(r.k==='s')r.slots.forEach(x=>x.setAttribute('fapid',r.id));else r.rows.forEach(tr=>kids(tr,'tc').forEach(tc=>tc.setAttribute('fapid',r.id)))}continue}
    layReset(r,frag);const a=S.ans[p.id],L=linesOf(a.text||'');
    if(r.k==='x'){if(PV)r.el.setAttribute('fapid',r.id);const t=r.boxes[a.check];if(t)t.textContent=t.textContent.replace('☐','☒');continue}
    if(r.k==='l'){const rp=rpOfP(r.el);r.el.append(...frag(wrapL(0,r.id,runsT(L.join(', '),rp))));continue}
    if(r.k==='n'){const sl=r.slots,p0=sl.find(x=>x.localName==='p'),pp=p0?pPrOf(p0):'',cc=await content(p,pp,rpOfP(p0)),ref=sl[0]||r.el.nextSibling;let b=cc.blocks;if(!b)continue;if(!b.startsWith('<w:p'))b=`<w:p>${pp}</w:p>`+b;
      frag(wrapL(sl.length,r.id,b+padB(sl.length,a.text.trim(),pp,a.files.length))).forEach(x=>r.el.parentNode.insertBefore(x,ref));sl.forEach(x=>x.remove());continue}
    if(r.k==='c')fillCell(r.cell,L,r.id);
    else if(r.k==='b'||r.k==='g'){const rows=r.rows,tmpl=rows[rows.length-1].cloneNode(true),body1=r.k==='b'&&rows.length===1;
      if(body1)fillCell(kids(rows[0],'tc')[0],L,r.id);
      else{const lines=L.filter(l=>l.trim());lines.forEach((l,i)=>{let tr=rows[i],mark=false;if(!tr){tr=tmpl.cloneNode(true);const last=rows[rows.length-1];last.parentNode.insertBefore(tr,last.nextSibling);rows.push(tr);mark=true}
        const cells=kids(tr,'tc');if(r.k==='b'){fillCell(cells[0],[l],r.id,mark);return}
        let parts=l.split(/\s*\|\s*/);if(parts.length>cells.length)parts=[...parts.slice(0,cells.length-1),parts.slice(cells.length-1).join(' | ')];
        cells.forEach((tc,j)=>fillCell(tc,[parts[j]||''],r.id,mark&&j===0))})}}
    else if(r.k==='s'){const sl=r.slots;if(!sl.length)continue;const p0=sl.find(x=>x.localName==='p')||sl[0],pp=pPrOf(p0),rp=rpOfP(p0);const cc=await content(p,pp,rp);let b=cc.blocks;if(!b)continue;if(!b.startsWith('<w:p'))b=`<w:p>${pp}</w:p>`+b;
      frag(wrapL(sl.length,r.id,b+padB(sl.length,a.text.trim(),pp,a.files.length))).forEach(x=>sl[0].parentNode.insertBefore(x,sl[0]));sl.forEach(x=>x.remove())}}
  const nDel=delChapters(xml,S.del||[]);
  if(sigOk()&&isForm(S.job.kind))for(const t of kids(body.localName==='body'?body:kid(body,'body')||body,'tbl')){const c=sigZ(t);if(!c)continue;const W3=[S.sig.d,S.sig.name+' (digital unterschrieben, '+S.sig.t+' Uhr)',mich().voll||''];c.forEach((tc,i)=>{const p=kids(tc,'p')[0],r=p&&firstR(p);if(p&&W3[i])p.append(...frag(runsT(' '+W3[i],r?cleanRPr(r):'')))})}
  if(PV)return{xml,z,rels};
  {const sf=z.file('word/settings.xml');if(sf){let st=await sf.async('string');if(!/<w:updateFields\b/.test(st))st=st.replace(/<\/w:settings>\s*$/,'<w:updateFields w:val="true"/></w:settings>');z.file('word/settings.xml',st)}}
  const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const out=d=>{const t=ser.serializeToString(d);return t.startsWith('<?xml')?t:decl+t};z.file('word/document.xml',out(xml));z.file(relsPath,out(rels));z.file('[Content_Types].xml',out(ct));
  const blob=await z.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  return{blob,z,xml,rels};
}
// ---------- Auftrag (IBN / Service) ----------
const safeName=s=>String(s||'').normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu,'_').replace(/\s+/g,' ').replace(/^[ .]+|[ .]+$/g,'').slice(0,100);
const tplBase=()=>(S.tplName||'Formular').replace(/\.(docx|dotx)$/i,'');
const KN={ibn:'IBN',service:'Service',wartung:'Wartung',bereit:'Bereitschaft'},jobLabel=()=>KN[S.job.kind]||'';
const isForm=k=>k!=='wartung'&&k!=='bereit';
const folderName=()=>{if(S.job.kind==='bereit'){const p=S.points.find(isZeitraum),z=p&&S.ans[p.id]&&S.ans[p.id].text;return safeName(S.job.name)||safeName('Bereitschaft '+(z||today()))}
  const n=safeName(S.job.name),t=trip();if(n)return t&&t.docs.length>1&&!n.startsWith(jobLabel())?safeName(jobLabel()+' '+n):n;return safeName((isForm(S.job.kind)?jobLabel()+' '+tplBase():jobLabel())+' '+today())||'Auftrag'};
function sayText(t,keep){if(!S.set.speak||!window.speechSynthesis)return;const u=new SpeechSynthesisUtterance(t);u.lang='de-DE';const v=voice();if(v)u.voice=v;if(!keep)speechSynthesis.cancel();speechSynthesis.speak(u)}
function askJob(){reveal(S.points.length&&!S.job.kind?$('secJob'):$('tripCard'));sayText(S.points.length?'Ist das eine IBN oder ein Serviceauftrag?':'Was steht an? IBN, Service, Wartung oder Bereitschaft?')}
function setJob(k){const first=!S.job.kind;S.job.kind=k;if(!S.job.name.trim())S.job.name=safeName((k==='ibn'?'IBN':'Service')+' '+tplBase()+' '+today());saveMeta();renderJob();if(first&&S.points.length){const j=openFrom(S.idx);go(j<0?S.idx:j)}}
$('jIbn').onclick=()=>setJob('ibn');$('jSrv').onclick=()=>setJob('service');
$('jName').oninput=e=>{S.job.name=e.target.value;saveMeta();renderTree()};
function renderTree(){const ibn=S.job.kind==='ibn',n=folderName();const pics=[],mess=[];
  S.points.forEach(p=>{for(const f of (S.ans[p.id]?.files||[]))(p.type==='mess'?mess:pics).push(f)});
  const D=dirs();const lines=[n+'/','├─ '+n+'.pdf','├─ '+D.word+'/','├─ '+D.pic+'/  ('+pics.length+')',''+(ibn?'├':'└')+'─ '+D.mess+'/  ('+mess.length+')'];
  if(ibn)lines.push('├─ '+D.fa+'/  ('+S.extra.fa.length+')','└─ '+D.ec+'/  ('+S.extra.ec.length+')');
  if(ZT&&ZT.tree())lines.splice(3,0,'├─ '+D.zeit+'/');
  const t=trip();if(t&&t.docs.length>1){lines.forEach((l,i)=>lines[i]='   '+l);lines.unshift(tripName(t)+'/','   (je Dokument ein Ordner, hier das aktuelle)')}
  if(t&&tripEins(t).some(id=>((W_.ak||{})[akKey(ZT.src(ZT.ein(id)))]||{}).gps))lines.push((t.docs.length>1?'   ':'')+'└─ Koordinaten …xlsx');
  if(RK&&t&&RK.started(t))lines.push((t.docs.length>1?'   ':'')+'└─ Reisekosten/');
  $('faName').textContent=D.fa;$('ecName').textContent=D.ec;
  $('tree').textContent=S.job.kind?lines.join('\n'):'Wähle zuerst die Art des Auftrags.'}
function renderX(listId,arr){$(listId).innerHTML=arr.map((f,i)=>`<li><span>${esc(f.name)} <span class="mut">${(f.size/1024).toFixed(0)} KB</span></span><button data-x="${listId}" data-i="${i}" aria-label="Entfernen">✕</button></li>`).join('')}
function renderJob(){if(!S.points.length)return;const k=S.job.kind;
  $('jobYn').hidden=!isForm(k);
  $('jIbn').setAttribute('aria-pressed',k==='ibn');$('jSrv').setAttribute('aria-pressed',k==='service');
  $('jobQ').hidden=!!k;
  if(document.activeElement!==$('jName'))$('jName').value=S.job.name;$('ibnBox').hidden=k!=='ibn';
  renderX('lFa',S.extra.fa);renderX('lEc',S.extra.ec);renderTree();renderCtx();
  $('outHow').textContent='Der komplette Hauptordner mit allen Unterordnern, dem Bericht als PDF und der Word-Datei zum Bearbeiten wird als eine ZIP-Datei gespeichert.'}
async function addExtra(ev,key){const fs=[...ev.target.files];ev.target.value='';const msg=$('jobMsg');
  for(const f of fs){try{const id=crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(36).slice(2);msg.textContent='Speichere '+f.name+' …';
    const bytes=new Uint8Array(await f.arrayBuffer());await queue(()=>putB('x:'+id,bytes));S.extra[key].push({id,name:f.name,size:f.size})}catch(e){msg.textContent=f.name+': '+e.message}}
  msg.textContent=fs.length?fs.length+' Datei(en) verschlüsselt gespeichert.':'';saveMeta();renderJob()}
$('xFa').onchange=e=>addExtra(e,'fa');$('xEc').onchange=e=>addExtra(e,'ec');
$('secJob').addEventListener('click',e=>{const b=e.target.closest('[data-x]');if(!b)return;const key=b.dataset.x==='lFa'?'fa':'ec';const f=S.extra[key].splice(+b.dataset.i,1)[0];if(f)queue(()=>kdel('x:'+f.id));saveMeta();renderJob()});

// ---------- PDF-Kopie der Word-Datei ----------
const WIN=new Set([...'€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ']);
const pdfSafe=s=>[...String(s)].map(c=>{const k=c.charCodeAt(0);if((k>=32&&k<127)||(k>=160&&k<=255)||WIN.has(c))return c;if(c==='☒'||c==='☑')return'[X]';if(c==='☐')return'[ ]';if(c==='\t')return'    ';
  const b=c.normalize('NFD').replace(/[\u0300-\u036f]/g,'');if(b.length===1&&b.charCodeAt(0)<256)return b;return({'ł':'l','Ł':'L','đ':'d','Đ':'D','ı':'i'})[c]||'?'}).join('');
// opt.kunde: Kapitel, die in der Vorlage (unsichtbar) als „Nicht für den Kunden bestimmt“ markiert sind, weglassen
async function docxToPdf(xml,z,rels,opt={}){
  const L=PDFLib,pdf=await L.PDFDocument.create(),F=await pdf.embedFont(L.StandardFonts.Helvetica),FB=await pdf.embedFont(L.StandardFonts.HelveticaBold);
  pdf.setTitle(folderName());pdf.setProducer('Formular-Assistent');pdf.setCreator('Formular-Assistent');
  const relMap={};for(const r of rels.getElementsByTagName('Relationship'))relMap[r.getAttribute('Id')]=r.getAttribute('Target');
  const cache={};const img=async rid=>{if(rid in cache)return cache[rid];const t=relMap[rid];const f=t&&z.file(t.startsWith('/')?t.slice(1):'word/'+t.replace(/^\.\//,''));let o=null;
    if(f){const b=await f.async('uint8array');try{o=b[0]===0xFF&&b[1]===0xD8?await pdf.embedJpg(b):b[0]===0x89&&b[1]===0x50?await pdf.embedPng(b):null}catch(e){}}return cache[rid]=o};
  const PW=595.28,PH_=841.89,M=docMode(xml)==='wartung'?56:50,CW=PW-2*M;let page,y;const newPage=()=>{page=pdf.addPage([PW,PH_]);y=PH_-M};newPage();
  const wart=docMode(xml)==='wartung',body=kid(xml.documentElement,'body')||xml.documentElement,tab1=kids(body,'tbl')[0],ber=!wart&&isForm(S.job.kind)&&!!tab1&&all(tab1,'tbl').length>0;let mxTop=false,blanks=0,h1=0,h2=0,pend=false,tabNo=0,toc=null;const heads=[];
  const van=rp=>{const v=kid(rp,'vanish');return!!v&&!/^(0|false)$/.test(wv(v)||'')},intern=new Set();
  if(opt.kunde){let k=[];const zu=()=>{if(k.some(e=>all(e,'r').some(r=>van(kid(r,'rPr')))&&/nicht für den kunden|not (intended|meant) for (the )?customer/i.test(all(e,'t').map(t=>t.textContent).join(''))))k.forEach(e=>intern.add(e));k=[]};for(const e of body.children){if(isHead(e))zu();if(k.length||isHead(e))k.push(e)}zu()}
  let berT='',fuss='',vers='';if(ber)for(const n of Object.keys(z.files))if(/^word\/(header|footer)\d+\.xml$/.test(n)){const P=[...new DOMParser().parseFromString(await z.file(n).async('string'),'application/xml').getElementsByTagNameNS(W,'p')].map(p=>tidy(all(p,'t').map(t=>t.textContent).join('')));for(const t of P){if(/header/.test(n)&&/bericht|report/i.test(t)&&!/vorlage/i.test(t))berT=t;if(/footer/.test(n)&&/^[^\d]*(bericht|report)/i.test(t)){fuss=t.replace(/Vers\..*$/,'').trim();const m=/Vers\.:\s*[\d.]*\d/.exec(P.join(' '));if(m)vers=m[0]}}}
  // Kästchen als echte Linien zeichnen
  const box=(x,yy,s,on)=>{page.drawRectangle({x,y:yy,width:s,height:s,borderColor:L.rgb(0,0,0),borderWidth:.7});if(on)for(const[a,b]of[[[0,0],[s,s]],[[0,s],[s,0]]])page.drawLine({start:{x:x+a[0]+1.4*(a[0]?-1:1),y:yy+a[1]+1.4*(a[1]?-1:1)},end:{x:x+b[0]+1.4*(b[0]?-1:1),y:yy+b[1]+1.4*(b[1]?-1:1)},thickness:1.2,color:L.rgb(0,0,0)})};
  let coverDone=false;const docTitle=S.lang==='en'?'Maintenance Checklist':'Wartungscheckliste';
  // Logos aus der Vorlage: das mit Schriftzug (411 × 160) für die Titelseite, das breite für die Kopfzeile
  const logo=async big=>{let best=null;for(const n of Object.keys(z.files))if(/^word\/media\/image\d+\.jpe?g$/i.test(n))try{const b=await pdf.embedJpg(await z.file(n).async('uint8array')),r=b.width/b.height;if(!best||(big?r<best.r:r>best.r))best={b,r}}catch(e){}return best&&best.b};
  const HD=S.lang==='en'?['OK','Not OK','Corrected','Not done','Not available']:OPT5,BX=i=>M+CW-88+i*18;
  // Spaltenköpfe stehen wie im Original rechts neben der Überschrift
  const mxHead=()=>{y=Math.min(y,PH_-M-62);HD.forEach((t,i)=>page.drawText(pdfSafe(t),{x:BX(i)+8.5,y:y+3,size:8,font:F,rotate:L.degrees(90)}));mxTop=true};
  const mxLab={};{let q=null;for(const c of kid(xml.documentElement,'body').children){const t=c.localName==='p'?txtOf(c):'';if(cb5(c)){if(q&&q.t&&!isHead(q.p)){(mxLab.skip=mxLab.skip||new Set()).add(q.p);(mxLab.pre=mxLab.pre||new Map()).set(c,q.t)}q=null}else q=t&&!brk(c)&&!/^(bemerkung|remark)/i.test(t)?{p:c,t}:null}}
  function mxRow(p,cb){const lab=pdfSafe(tidy(((mxLab.pre&&mxLab.pre.get(p))||'')+' '+txtOf(p).replace(/[☐☒]/g,' '))),need=mxTop?16:32;if(y-need<M){newPage();mxTop=false}if(!mxTop)mxHead();
    let z=9.5;while(z>6&&F.widthOfTextAtSize(lab,z)>CW-100)z-=.25;page.drawText(lab,{x:M,y:y-11,size:z,font:F});cb.forEach((s,i)=>box(BX(i),y-12.5,9.5,/☒/.test(txtOf(s))));page.drawLine({start:{x:M,y:y-15.5},end:{x:M+CW,y:y-15.5},thickness:.3,color:L.rgb(.8,.8,.8)});y-=16}
  const atomsOf=(p)=>{const out=[],st={code:false};
    const walk=el=>{for(const n of el.children){if(n.namespaceURI!==W)continue;const ln=n.localName;
      if(ln==='r')run(n);else if(ln==='sdt'){const c=kid(n,'sdtContent');if(c)walk(c)}else if(['hyperlink','smartTag','ins','fldSimple','customXml'].includes(ln))walk(n)}};
    const run=r=>{const rp=kid(r,'rPr'),bt=kid(rp,'b'),bold=!!bt&&!/^(0|false)$/.test(wv(bt)||''),sz=(+wv(kid(rp,'sz'))||0)/2;if(van(rp)&&!st.code&&!r.getElementsByTagNameNS(W,'fldChar').length)return;
      for(const c of r.children){const ln=c.localName;
        if(c.namespaceURI===W&&ln==='fldChar'){const ty=wa(c,'fldCharType');if(ty==='begin'){st.code=true;const cb=kid(kid(c,'ffData'),'checkBox');if(cb){const ch=kid(cb,'checked'),df=kid(cb,'default');const on=ch?!/^(0|false)$/.test(wv(ch)||'1'):!!df&&!/^(0|false)$/.test(wv(df)||'0');out.push({t:'box',on})}}else st.code=false;continue}
        if(st.code)continue;
        if(ln==='t'){for(const q of c.textContent.split(/([☐☒☑])/))if(q)out.push(/^[☐☒☑]$/.test(q)?{t:'box',on:q!=='☐'}:{t:'x',s:q,bold,sz})}else if(ln==='tab')out.push({t:'x',s:'    ',bold,sz});else if(ln==='br'||ln==='cr')out.push({t:'br'});
        else if(ln==='drawing'||ln==='AlternateContent'){const bl=c.getElementsByTagNameNS(NS.a,'blip')[0],ex=c.getElementsByTagNameNS(NS.wp,'extent')[0];if(bl)out.push({t:'img',rid:bl.getAttributeNS(NS.r,'embed'),w:(+ex?.getAttribute('cx')||1270000)/12700,h:(+ex?.getAttribute('cy')||1270000)/12700})}}};
    walk(p);
    if((wart||ber)&&isHead(p)){const two=/2$/.test(wv(kid(kid(p,'pPr'),'pStyle'))||'');if(two)h2++;else{h1++;h2=0}while(out[0]&&out[0].t==='br')out.shift();out.unshift({t:'x',s:(two?h1+'.'+h2:h1)+'   ',bold:true,sz:0})}return out};
  const pInfo=p=>{const pp=kid(p,'pPr'),st=wv(kid(pp,'pStyle'))||'',jc=wv(kid(pp,'jc'))||'';const head=/heading|berschrift|title|titel/i.test(st);return{head,size:head?(/1|title|titel/i.test(st)?16:13):10,align:/center/.test(jc)?'c':/right|end/.test(jc)?'r':'l'}};
  async function layout(atoms,width,info){const lines=[];let cur={items:[],w:0,h:info.size*1.35};{const Z=k=>pdfSafe(atoms.map(a=>a.t==='x'?a.s:' ').join('')).split(/\s+/).some(w=>FB.widthOfTextAtSize(w,k)>width);if(ber)while(info.size>6&&!info.head&&Z(info.size))info={...info,size:info.size-.5}}const push=()=>{lines.push(cur);cur={items:[],w:0,h:info.size*1.35}};
    for(const a of atoms){if(a.t==='br'){push();continue}
      if(a.t==='box'){const w=info.size+1;if(cur.w+w>width&&cur.items.length)push();cur.items.push({t:'box',on:a.on,w});cur.w+=w;continue}
      if(a.t==='img'){const im=await img(a.rid);let w=a.w,h=a.h;const s=Math.min(1,width/w,(PH_-2*M)/h);w*=s;h*=s;if(cur.w+w>width&&cur.items.length)push();cur.items.push(im?{t:'img',im,w,h}:{t:'txt',s:'[Grafik]',f:F,size:info.size,w:F.widthOfTextAtSize('[Grafik]',info.size)});cur.w+=w;cur.h=Math.max(cur.h,h+4);continue}
      const f=(a.bold||info.head)?FB:F,size=info.head?info.size:(a.sz?Math.max(7,Math.min(22,a.sz)):info.size);
      for(const tok of pdfSafe(a.s).split(/(\s+)/)){if(!tok)continue;let w=f.widthOfTextAtSize(tok,size);
        if(cur.w+w>width&&cur.items.length){if(/^\s+$/.test(tok))continue;push()}
        if(w>width){let part='';for(const ch of tok){const pw=f.widthOfTextAtSize(part+ch,size);if(pw>width-cur.w&&part){cur.items.push({t:'txt',s:part,f,size,w:f.widthOfTextAtSize(part,size)});push();part=''}part+=ch}w=f.widthOfTextAtSize(part,size);cur.items.push({t:'txt',s:part,f,size,w});cur.w+=w;continue}
        cur.items.push({t:'txt',s:tok,f,size,w});cur.w+=w;cur.h=Math.max(cur.h,size*1.35)}}
    if(cur.items.length||!lines.length)push();return lines}
  const drawLines=(lines,x,width,align,top)=>{let yy=top;for(const ln of lines){let xx=x+(align==='c'?(width-ln.w)/2:align==='r'?width-ln.w:0);
      for(const it of ln.items){if(it.t==='img')page.drawImage(it.im,{x:xx,y:yy-it.h-2,width:it.w,height:it.h});else if(it.t==='box')box(xx+.5,yy-ln.h+ln.h*.24,it.w-2,it.on);else page.drawText(it.s,{x:xx,y:yy-ln.h+ln.h*0.28,size:it.size,font:it.f,color:L.rgb(0,0,0)});xx+=it.w}yy-=ln.h}return top-yy};
  const merke=(p,t)=>heads.push({nr:h2?h1+'.'+h2:''+h1,t,s:pdf.getPageCount()});
  async function para(p){
    // Inhaltsverzeichnis: Platz lassen, am Ende mit den echten Seitenzahlen füllen
    if((wart||ber)&&/^(verzeichnis|toc)/i.test(wv(kid(kid(p,'pPr'),'pStyle'))||'')){if(pend){pend=false;newPage()}if(!toc)toc={page,y,n:0};toc.n++;y-=15;return}
    if(ber){const um=all(p,'br').some(b=>wa(b,'type')==='page')||!!kid(kid(p,'pPr'),'sectPr')&&!/continuous/.test(wv(kid(kid(kid(p,'pPr'),'sectPr'),'type'))||''),at=atomsOf(p).filter(a=>a.t!=='br'||!um),voll=at.some(a=>a.t!=='x'&&a.t!=='br'||a.s&&a.s.trim());
      if(!tabNo)return;if(!voll){if(um)pend=true;else if(!pend&&y<PH_-M-1&&!van(kid(kid(p,'pPr'),'rPr'))&&!all(p,'t').length&&++blanks<3)y-=12;return}
      if(pend){pend=false;if(y<PH_-M-1)newPage()}blanks=0;const kopf=isHead(p);if(kopf){let q=p.nextElementSibling,bild=false;for(let i=0;q&&i<3&&!isHead(q);i++,q=q.nextElementSibling)if(q.getElementsByTagNameNS(NS.a,'blip').length)bild=true;if(y<M+(bild?260:130))newPage();else if(y<PH_-M-1)y-=10}
      const info=pInfo(p),lines=await layout(at,CW,info);if(kopf){info.size=14;merke(p,tidy(at.slice(1).map(a=>a.s||'').join('')))}for(const ln of lines){if(y-ln.h<M)newPage();drawLines([ln],M,CW,info.align,y);y-=ln.h}y-=kopf?8:4;if(um)pend=true;return}
    if(!wart&&txtOf(p)&&!atomsOf(p).some(a=>a.t!=='x'||a.s.trim()))return;
    if(wart){const cb=cb5(p);if(cb)return mxRow(p,cb);if(mxLab.skip&&mxLab.skip.has(p))return;if(/^(bemerkung|remark)/i.test(txtOf(p))&&y<M+60)newPage();
      if(all(p,'br').some(b=>wa(b,'type')==='page')||kid(kid(p,'pPr'),'sectPr')){mxTop=false;if(y<PH_-M-1)newPage();if(!txtOf(p)&&!hasPic(p))return}
      if(!txtOf(p)&&!hasPic(p)&&!p.getElementsByTagNameNS(NS.a,'blip').length){if(++blanks>3||y>PH_-M-1)return}else blanks=0;if(isHead(p)){mxTop=false;let q=p.nextElementSibling,pic=false;for(let i=0;q&&i<3&&!isHead(q);i++,q=q.nextElementSibling)if(q.getElementsByTagNameNS(NS.a,'blip').length)pic=true;if(y<M+(pic?260:130))newPage();else if(y<PH_-M-1)y-=14}}
    const kopf=wart&&isHead(p),at0=atomsOf(p);if(kopf)merke(p,tidy(at0.slice(1).map(a=>a.s||'').join('')));
    const info=pInfo(p),lines=await layout(at0,CW,info);for(const ln of lines){if(y-ln.h<M)newPage();drawLines([ln],M,CW,info.align,y);y-=ln.h}y-=info.head?6:4}
  const cellBlocks=tc=>{const ps=[];const walk=el=>{for(const n of el.children){if(n.namespaceURI!==W)continue;if(n.localName==='p')ps.push(n);else if(n.localName==='tbl')all(n,'p').forEach(x=>ps.push(x));else if(n.localName==='sdt'){const c=kid(n,'sdtContent');if(c)walk(c)}}};walk(tc);return ps};
  const zellTxt=e=>tidy(cellBlocks(e).flatMap(p=>[...atomsOf(p).map(a=>a.t==='x'?a.s:' '),' ']).join('')),zeilen=e=>all(e,'p').map(p=>tidy(atomsOf(p).map(a=>a.t==='x'?a.s:a.t==='br'?' ':'').join(''))).filter(Boolean);
  // Deckblatt und Herstellerseite des Berichts wie in der Vorlage
  async function deck(t){const b=await logo(true),g=L.rgb(.82,.82,.82);if(b){const w=130,h=w*b.height/b.width;page.drawImage(b,{x:PW-M-w,y:PH_-M-h+10,width:w,height:h})}
    page.drawRectangle({x:M,y:PH_-M-60,width:102,height:5,color:L.rgb(0,.33,.6)});page.drawRectangle({x:M+106,y:PH_-M-60,width:CW-106,height:5,color:L.rgb(.95,.58,.08)});page.drawRectangle({x:M,y:90,width:102,height:PH_-M-156,color:g});
    const x=M+124,w=CW-124,FI=await pdf.embedFont(L.StandardFonts.HelveticaOblique),inn=all(t,'tbl')[0],T=all(t,'p').filter(p=>!inn.contains(p)).map(p=>tidy(atomsOf(p).map(a=>a.s||'').join(''))).filter(Boolean).join(' ');let yy=PH_-250,l='';const put=()=>{page.drawText(l,{x,y:yy,size:24,font:FI});yy-=29};for(const wd of pdfSafe(T).split(' ')){if(l&&FI.widthOfTextAtSize(l+' '+wd,24)>w){put();l=wd}else l=l?l+' '+wd:wd}if(l)put();yy-=40;
    for(const tr of all(inn,'tr')){const C=kidsTc(tr).map(zellTxt),leer=!C.some(Boolean),h=leer?11:19;page.drawRectangle({x,y:yy-h,width:w,height:h,borderColor:L.rgb(0,0,0),borderWidth:.6,...(leer?{color:g}:{})});if(!leer){page.drawLine({start:{x:x+w*.38,y:yy},end:{x:x+w*.38,y:yy-h},thickness:.6});page.drawText(pdfSafe(C[0]),{x:x+5,y:yy-13,size:10.5,font:F});const v=pdfSafe(C.slice(1).join(' ').trim());let k=10.5;while(k>6&&F.widthOfTextAtSize(v,k)>w*.62-10)k-=.25;page.drawText(v,{x:x+w*.38+5,y:yy-13,size:k,font:F})}yy-=h}y=M;pend=true}
  const kidsTc=tr=>{const o=[];(function q(e){for(const n of e.children){if(n.localName==='tc')o.push(n);else if(n.localName==='sdt'){const c=kid(n,'sdtContent');if(c)q(c)}}})(tr);return o};
  function herst(t){page.drawRectangle({x:M,y:90,width:102,height:330,color:L.rgb(.91,.91,.91)});const A=zeilen(t);let yy=335;for(const[i,a]of A.entries()){const cr=/^\(c\)|©/.test(a),k=cr?7:i?9:12;if(cr)yy=Math.min(yy,130);let l='';const put=()=>{page.drawText(l,{x:M+124,y:yy,size:k,font:i||cr?F:FB});yy-=k*1.35};for(const wd of pdfSafe(a).split(' ')){if(l&&F.widthOfTextAtSize(l+' '+wd,k)>CW-124){put();l=wd}else l=l?l+' '+wd:wd}if(l)put();if(!i)yy-=5}y=M;pend=true}
  async function table(t){if(ber){tabNo++;if(tabNo===1)return deck(t);if(pend){pend=false;if(y<PH_-M-1)newPage()}blanks=0;if(tabNo===2&&zeilen(t).some(a=>/^\(c\)|©/.test(a)))return herst(t)}if(wart&&!coverDone){coverDone=true;const b=await logo(true);if(b){const w=130,h=w*b.height/b.width;page.drawImage(b,{x:PW-M-w,y:PH_-M-h,width:w,height:h})}
      page.drawRectangle({x:M,y:PH_-M-70,width:110,height:4,color:L.rgb(0,.33,.6)});page.drawRectangle({x:M+114,y:PH_-M-70,width:CW-114,height:4,color:L.rgb(.95,.58,.08)});page.drawText(pdfSafe(docTitle),{x:M+114,y:PH_-240,size:26,font:FB});
      let yy=PH_-290;for(const p of S.points.filter(p=>p.lay==='l')){const v=pdfSafe(A(p.id).text.trim());if(!v)continue;page.drawText(pdfSafe(p.label),{x:M+114,y:yy,size:9,font:F,color:L.rgb(.35,.35,.35)});let z=12;while(z>7&&F.widthOfTextAtSize(v,z)>CW-114)z-=.5;page.drawText(v,{x:M+114,y:yy-15,size:z,font:F});yy-=38}newPage();return}
    const grid=kids(kid(t,'tblGrid'),'gridCol').map(g=>+wa(g,'w')||1000);const tot=grid.reduce((a,b)=>a+b,0)||1;const cw=grid.map(g=>g/tot*CW);
    const rows=[];const collectRows=el=>{for(const n of el.children){if(n.namespaceURI!==W)continue;if(n.localName==='tr')rows.push(n);else if(n.localName==='sdt'){const c=kid(n,'sdtContent');if(c)collectRows(c)}}};collectRows(t);
    for(const tr of rows){const cells=[];const collect=el=>{for(const n of el.children){if(n.namespaceURI!==W)continue;if(n.localName==='tc')cells.push(n);else if(n.localName==='sdt'){const c=kid(n,'sdtContent');if(c)collect(c)}}};collect(tr);
      let gi=0;const lay=[];for(const tc of cells){const span=+wv(kid(kid(tc,'tcPr'),'gridSpan'))||1;const w=cw.slice(gi,gi+span).reduce((a,b)=>a+b,0)||CW/cells.length;const x=M+cw.slice(0,gi).reduce((a,b)=>a+b,0);gi+=span;
        const blocks=[];for(const p of cellBlocks(tc)){const info=pInfo(p);info.size=Math.min(info.size,9);blocks.push({info,lines:await layout(atomsOf(p),w-8,info)})}
        lay.push({x,w,blocks,h:blocks.reduce((a,b)=>a+b.lines.reduce((s,l)=>s+l.h,0),0)+6})}
      const un=ber&&sigOk()&&sigZ(t),rh=Math.max(un?70:14,...lay.map(c=>c.h));if(y-rh<M&&y<PH_-M-1)newPage();
      if(wart&&rows.length===2&&tr===rows[1])for(const c of lay)page.drawLine({start:{x:c.x+20,y},end:{x:c.x+c.w-20,y},thickness:.6});
      for(const c of lay){if(!wart)page.drawRectangle({x:c.x,y:y-rh,width:c.w,height:rh,borderColor:ber?L.rgb(0,0,0):L.rgb(.55,.55,.55),borderWidth:.5});let top=y-3;for(const b of c.blocks)top-=drawLines(b.lines,c.x+4,c.w-8,b.info.align,top)}
      if(un){const g=S.sig.sig,X=[],Y=[];for(const l of g.s)for(let i=0;i<l.length;i+=2){X.push(l[i]);Y.push(l[i+1])}const x0=Math.min(...X),y0=Math.min(...Y),gw=Math.max(...X)-x0||1,gh=Math.max(...Y)-y0||1,c=lay[1],k=Math.min((c.w-12)/gw,34/gh);for(const l of g.s)for(let i=0;i+3<l.length;i+=2)page.drawLine({start:{x:c.x+6+(l[i]-x0)*k,y:y-rh+4+(gh-l[i+1]+y0)*k},end:{x:c.x+6+(l[i+2]-x0)*k,y:y-rh+4+(gh-l[i+3]+y0)*k},thickness:.9,color:L.rgb(.06,.14,.23)})}
      y-=rh}y-=8}
  // Bilder: zwei nebeneinander, ein einzelnes etwas größer
  const nurBild=p=>{if(p.localName!=='p'||isHead(p)||!p.getElementsByTagNameNS(NS.a,'blip').length||all(p,'t').some(t=>t.textContent.trim()))return null;const a=atomsOf(p).filter(x=>x.t==='img');return a.length?a:null};
  async function bilder(A){if(pend){pend=false;if(y<PH_-M-1)newPage()}blanks=0;const B=[];for(const a of A){const im=await img(a.rid);if(im)B.push({im,r:a.w/a.h||1})}for(let i=0;i<B.length;i+=2){const Z=B.slice(i,i+2),bw=B.length===1?CW*.66:(CW-10)/2,mh=B.length===1?290:230,G=Z.map(b=>{const w=Math.min(bw,mh*b.r);return[b.im,w,w/b.r]}),h=Math.max(...G.map(g=>g[2]));if(y-h<M){newPage();mxTop=false}G.forEach((g,k)=>page.drawImage(g[0],{x:M+k*(bw+10),y:y-g[2],width:g[1],height:g[2]}));y-=h+10}}
  async function blocks(el){const K=[...el.children];for(let i=0;i<K.length;i++){const n=K[i];if(n.namespaceURI!==W||intern.has(n))continue;if((wart||ber)&&tabNo+wart){const A=[];let j=i;for(;j<K.length;j++){const q=nurBild(K[j]);if(!q)break;A.push(...q)}if(A.length){await bilder(A);i=j-1;continue}}const ln=n.localName;if(ln==='p')await para(n);else if(ln==='tbl')await table(n);else if(ln==='sdt'){const c=kid(n,'sdtContent');if(c)await blocks(c)}}}
  await blocks(body);
  if(toc){let yy=toc.y-11;const d=heads.length>toc.n?15*toc.n/heads.length:15;for(const h of heads){const f=h.nr.includes('.')?F:FB,t=pdfSafe(h.t),n=''+h.s,w=f.widthOfTextAtSize(n,10);toc.page.drawText(h.nr,{x:M,y:yy,size:10,font:f});toc.page.drawText(t,{x:M+36,y:yy,size:10,font:f});const a=M+42+f.widthOfTextAtSize(t,10),e=M+CW-w-5;if(e>a)toc.page.drawText('.'.repeat(Math.floor((e-a)/F.widthOfTextAtSize('.',10))),{x:a,y:yy,size:10,font:F,color:L.rgb(.55,.55,.55)});toc.page.drawText(n,{x:M+CW-w,y:yy,size:10,font:f});yy-=d}}
  if(ber){const b=await logo(false),pp=pdf.getPages(),g=L.rgb(.6,.6,.6),T=pdfSafe(berT||'IMS'),V=pdfSafe(vers);pp.forEach((p,i)=>{if(!i)return;if(b)p.drawImage(b,{x:PW-M-42,y:PH_-41,width:42,height:42*b.height/b.width});p.drawText(T,{x:(PW-F.widthOfTextAtSize(T,8))/2,y:PH_-38,size:8,font:F});p.drawLine({start:{x:M,y:PH_-45},end:{x:PW-M,y:PH_-45},thickness:.5,color:g});
      const n=(i+1)+'/'+pp.length;p.drawLine({start:{x:M,y:38},end:{x:PW-M,y:38},thickness:.5,color:g});p.drawText(pdfSafe(fuss),{x:M,y:28,size:7.5,font:F});p.drawText(V,{x:(PW-F.widthOfTextAtSize(V,7.5))/2,y:28,size:7.5,font:F});p.drawText(n,{x:PW-M-F.widthOfTextAtSize(n,7.5),y:28,size:7.5,font:F})})}
  if(wart){let ver='';for(const n of Object.keys(z.files))if(!ver&&/^word\/footer\d+\.xml$/.test(n)){const m=/Vers\.:\s*[\d.]+/.exec((await z.file(n).async('string')).replace(/<[^>]+>/g,''));if(m)ver=m[0]}
    const b=await logo(false),pp=pdf.getPages(),g=L.rgb(.6,.6,.6);pp.forEach((p,i)=>{if(!i)return;if(b)p.drawImage(b,{x:M,y:PH_-41,width:42,height:42*b.height/b.width});p.drawText(docTitle,{x:(PW-F.widthOfTextAtSize(docTitle,8))/2,y:PH_-38,size:8,font:F});p.drawLine({start:{x:M,y:PH_-45},end:{x:PW-M,y:PH_-45},thickness:.5,color:g});
      const n=(i+1)+'/'+pp.length;p.drawLine({start:{x:M,y:38},end:{x:PW-M,y:38},thickness:.5,color:g});p.drawText(n,{x:M,y:28,size:7.5,font:F});p.drawText(ver,{x:(PW-F.widthOfTextAtSize(ver,7.5))/2,y:28,size:7.5,font:F})})}
  return pdf.save();
}

// ---------- Ordner / ZIP erzeugen ----------
const isIOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function anchorSave(name,blob){const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)}
function download(name,blob){return downloadAll([[name,blob]])}
// Eine oder mehrere Dateien speichern. Am iPhone gemeinsam über „Teilen“; nimmt iOS sie nicht zusammen an, nacheinander.
function downloadAll(list,teilen){let fs=null;try{fs=list.map(([n,b])=>new File([b],n,{type:b.type||'application/octet-stream'}))}catch(e){}
  const can=f=>{try{return!!(navigator.canShare&&navigator.canShare({files:f}))}catch(e){return false}};
  if((isIOS||teilen)&&fs){if(!isIOS&&!can(fs)){list.forEach(([n,b],i)=>setTimeout(()=>anchorSave(n,b),i*600));return}if(can(fs)){showSave([fs]);return}if(fs.length>1){showSave(fs.map(f=>[f]));return}}
  list.forEach(([n,b],i)=>setTimeout(()=>anchorSave(n,b),i*600))}
function showSave(steps){const bar=$('saveBar'),fs=steps[0],next=()=>{if(steps.length>1)showSave(steps.slice(1));else bar.hidden=true};bar.hidden=false;$('saveName').textContent=(fs.length>1?fs.map(f=>f.name.split('.').pop().toUpperCase()).join(' und '):fs[0].name)+(steps.length>1?' (danach noch '+(steps.length-1)+')':'');
  const plain=()=>{fs.forEach((f,i)=>setTimeout(()=>anchorSave(f.name,f),i*600));next()};
  $('saveGo').onclick=async()=>{if(!navigator.canShare||!navigator.canShare({files:fs})){plain();return}try{await navigator.share({files:fs});next()}catch(e){if(e.name!=='AbortError')plain()}};
  $('saveX').onclick=()=>{bar.hidden=true}}
const extOf=n=>(n.match(/\.[^.]+$/)||[''])[0];
const csvOf=rows=>te.encode('\uFEFF'+rows.map(r=>r.map(c=>/[;"\n]/.test(c)?'"'+String(c).replace(/"/g,'""')+'"':c).join(';')).join('\r\n'));
async function plan(){
  const {blob,z,xml,rels}=await buildDocx();if(histOn)await histSave(blob);const n=folderName();const files=[];const used={};
  const uniq=(dir,name)=>{name=safeName(name.replace(/\.[^.]+$/,''))+extOf(name).toLowerCase();let k=dir+'/'+name.toLowerCase(),i=2,b=name;while(used[k]){name=b.replace(/(\.[^.]*)?$/,' ('+(i++)+')$1');k=dir+'/'+name.toLowerCase()}used[k]=1;return name};
  files.push({dir:dirs().word,name:n+'.docx',data:blob});
  $('outMsg').textContent='Erzeuge PDF-Kopie …';files.push({dir:'',name:n+'.pdf',data:new Blob([S.job.kind==='bereit'?await bereitPdf():await docxToPdf(xml,z,rels)],{type:'application/pdf'})});
  const D=dirs();
  for(const [i,p] of S.points.entries())for(const f of (S.ans[p.id]?.files||[])){const dir=p.type==='mess'?D.mess:D.pic;
    if(f.kind==='img'){const b=await getB('f:'+f.id);if(b)files.push({dir,name:uniq(dir,pad(i+1)+' '+f.name.replace(/\.[^.]+$/,'')+'.jpg'),data:b})}
    else{const o=await getB('o:'+f.id);if(o)files.push({dir:D.mess,name:uniq(D.mess,f.name),data:o});else{const rows=await getJ('f:'+f.id);if(rows)files.push({dir:D.mess,name:uniq(D.mess,f.name.replace(/\.[^.]+$/,'')+'.csv'),data:csvOf(rows)})}}}
  if(MW&&PL&&files.some(f=>f.dir===D.mess))try{const L=await mwLade(),E=mwRechne(L);if(E.M.length)files.push({dir:D.mess,name:uniq(D.mess,mwName()+'.xlsx'),data:await mwXlsx(L,E)})}catch(e){}
  const dl=S.job.kind==='bereit'?[]:[D.pic,D.mess];
  if(S.job.kind==='ibn'){dl.push(D.fa,D.ec);for(const [key,dir] of [['fa',D.fa],['ec',D.ec]])for(const f of S.extra[key]){const b=await getB('x:'+f.id);if(b)files.push({dir,name:uniq(dir,f.name),data:b})}}
  if(ZT)for(const f of await ZT.files()){const dir=D.zeit;if(!dl.includes(dir))dl.push(dir);files.push({dir,name:f.name,data:f.data})}
  return{n,dirs:dl,files}}
async function writeZip({n,dirs,files}){zipTime();const zz=new JSZip();const root=zz.folder(n);for(const d of dirs)root.folder(d);for(const f of files)(f.dir?root.folder(f.dir):root).file(f.name,f.data);
  download(n+'.zip',await zz.generateAsync({type:'blob',compression:'DEFLATE'}));return n+'.zip'}
// Kompletter Auftrag: bei einem Dokument wie bisher, bei mehreren je Dokument ein Unterordner, dazu der Reisekosten-Ordner
async function planTrip(say,nur){const T0=trip(),t=nur?{...T0,docs:T0.docs.filter(d=>nur.includes(d.id))}:T0,parts=[],used=new Set();
  for(const [i,d] of t.docs.entries()){if(t.docs.length>1)say('Erzeuge Dokument '+(i+1)+' von '+t.docs.length+' …');const p=await withDoc(d.id,()=>S.points.length?plan():null);if(p)parts.push(p)}
  if(!parts.length)throw new Error('Es ist noch kein Dokument geladen.');
  let out=parts[0];if(t.docs.length>1){out={n:tripName(t),dirs:[],files:[]};for(const p of parts){let n=p.n,i=2;while(used.has(n.toLowerCase()))n=p.n+' '+i++;used.add(n.toLowerCase());
    for(const d of p.dirs)out.dirs.push(n+'/'+d);for(const f of p.files)out.files.push({...f,name:!f.dir?n+extOf(f.name):f.name,dir:n+(f.dir?'/'+f.dir:'')})}}
  {const da=new Set();for(const id of tripEins(t)){const f=await koordDatei(id);if(f&&!da.has(f.name)){da.add(f.name);out.files.push(f)}}}
  if(RK&&RK.started(t)){say('Erzeuge Reisekosten …');const R=await RK.files(T0,nur?tripEins(t):null);for(const f of R)out.files.push({...f,dir:'Reisekosten'+(f.dir?'/'+f.dir:'')});if(R.length)out.dirs.push('Reisekosten')}
  return out}
// ZIP kennt keine Zeitzone: Ortszeit eintragen, sonst zeigt das iPhone eine Stunde zu wenig
const zipTime=()=>{const d=new Date();JSZip.defaults.date=new Date(d.getTime()-d.getTimezoneOffset()*60000)};
const canGo=()=>viele(trip())?freiL(trip()).length>0:$('okChk').checked;
$('okChk').onchange=e=>{const t=trip();if(viele(t)){syncDoc();for(const d of t.docs)d.ok=e.target.checked?d.h||(d.h='0'):'';saveW()}else if(t&&t.docs[0]){syncDoc();const d=t.docs[0];d.fr=e.target.checked?d.h||(d.h='0'):'';saveW()}renderOut();if(e.target.checked)abAuto()};
$('outDocs').onchange=e=>{const i=e.target.dataset.fr,t=trip(),d=i&&t.docs.find(x=>x.id===i);if(!d)return;syncDoc();d.ok=e.target.checked?d.h||(d.h='0'):'';saveW();renderOut();if(e.target.checked)abAuto()};
$('bTeil').onclick=()=>{syncDoc();const L=freiL(trip());if(!L.length){renderOut();return}return speichern(L.map(d=>d.id))};
$('bMake').onclick=()=>speichern(null);
async function speichern(nur,zip){const msg=$('outMsg');if(!S.job.kind){msg.textContent='Bitte zuerst wählen: IBN oder Serviceauftrag.';askJob();return}
  msg.textContent='';if(ordAn()&&!zip)await ordRecht();if(!await checkSave(nur))return;
  if(ordAn()&&!zip){const t=trip();syncDoc();await ablegen(t,nur||t.docs.map(d=>d.id),false);return}
  $('bMake').disabled=$('bTeil').disabled=true;msg.textContent='Erzeuge Word-Datei …';
  try{flushMeta();await saveQ;histOn=true;let pl;try{pl=await planTrip(t=>msg.textContent=t,nur)}finally{histOn=false}msg.textContent='Packe ZIP-Datei …';const w=await writeZip(pl),t=trip();if(t){if(!nur)t.saved=Date.now();for(const d of t.docs)if(!nur||nur.includes(d.id))d.sv=d.h;saveW()}msg.textContent='Gespeichert: '+w+(nur&&RK&&RK.started(t)&&!pl.dirs.includes('Reisekosten')?'. Die Reisekosten kommen mit dem gesamten Projekt.':'')}
  catch(e){msg.textContent='Fehler: '+e.message}$('bTeil').disabled=false;renderOut()}
$('bDoc').onclick=async()=>{const msg=$('outMsg');$('bDoc').disabled=true;msg.textContent='Erzeuge Word-Datei …';
  try{await saveQ;const {blob}=await buildDocx();const name=folderName()+'.docx';download(name,blob);msg.textContent='Gespeichert: '+name}catch(e){msg.textContent='Fehler: '+e.message}renderOut()};
$('bNew').onclick=()=>newTrip();

// ---------- Aufträge: mehrere Dokumente (IBN, Service, Wartung, Bereitschaft) und Arbeitsnachweise in einem Auftrag ----------
// „wsp“ hält die Liste, „doc:<id>“ den Stand eines Dokuments, „dt:<id>“ dessen Word-Datei. Das geöffnete Dokument steht wie bisher in S („meta“).
let W_=null,add=null,LIB={items:{},profil:null};
const uid=()=>crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(36).slice(2);
const trip=()=>W_&&W_.list.find(t=>t.id===W_.act)||null;
const docIdx=()=>{const t=trip();return t&&S.did?t.docs.find(d=>d.id===S.did):null};
const mkTrip=()=>({id:uid(),name:'',docs:[],rk:{}});
const saveW=()=>{if(!KEY||!W_)return;const o=JSON.parse(JSON.stringify(W_));queue(()=>putJ('wsp',o))};
const docBytes=async id=>(id&&await getB('dt:'+id))||await getB('tpl');
const tripName=t=>{const n=safeName(t.name);if(n)return n;const e=tripEins(t).map(id=>ZT.ein(id)),k=[...new Set(e.map(x=>(ZT.src(x).firma||x.name).split(/\s+/).slice(0,2).join(' ')))];return safeName([t.docs.some(d=>d.kind==='bereit')?'Bereitschaft':'Auftrag',...e.map(x=>x.nr).filter(Boolean).slice(0,3),...k.slice(0,2)].join(' ')+(e.length?'':' '+today()))};
const tripEins=t=>[...new Set(t.docs.map(d=>d.eid).filter(Boolean))].filter(id=>ZT&&ZT.ein(id));
// Kurzer Fingerabdruck des Inhalts, damit eine Freigabe nur für genau diesen Stand gilt
const stand=()=>{const kl=v=>{if(Array.isArray(v)){const a=v.map(kl);return a.some(x=>x!==undefined)?a.map(x=>x===undefined?0:x):undefined}if(v&&typeof v==='object'){const o={};let n=0;for(const k of Object.keys(v).sort()){if(k==='auto'||k==='preview')continue;const x=kl(v[k]);if(x!==undefined){o[k]=x;n++}}return n?o:undefined}return v===''||v==null||v===false?undefined:v},s=JSON.stringify([kl(S.ans),kl(S.del),S.eid,S.lang,S.job.kind,kl(S.extra)]);let a=5381,b=52711;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=(a*33^c)|0;b=(b*31^c)|0}return(a>>>0).toString(36)+(b>>>0).toString(36)};
function syncDoc(){const d=docIdx();if(!d)return;const act=S.points.filter(q=>!isDel(q)&&(!q.opt||isDone(q)));const fz=t=>S.points.filter(p=>p.type===t).length?S.points.filter(p=>p.type===t).reduce((a,p)=>a+((S.ans[p.id]||{}).files||[]).length,0):null;const n={bad:S.points.filter(p=>!isDel(p)&&isBad(p)).length,pics:fz('img'),mess:S.points.some(p=>p.type==='mess')?S.points.filter(p=>p.type==='mess'&&isDone(p)).length:null,kind:S.job.kind,eid:S.eid,lang:S.lang,tpl:!!S.tplName,n:act.length,d:act.filter(isDone).length,name:S.job.name,zr:(q=>q&&S.ans[q.id]?S.ans[q.id].text:'')(S.job.kind==='bereit'&&S.points.find(isZeitraum)),h:stand(),sg:S.sig?S.sig.h:''};
  if(Object.keys(n).some(k=>d[k]!==n[k])){Object.assign(d,n);saveW();renderTrip()}}
async function loadTrips(){W_=await getJ('wsp');LIB={items:{},profil:null,...(await getJ('lib')||{})};
  if(!W_){const t=mkTrip();W_={v:1,act:t.id,list:[t],anl:{}};
    // Bisheriger Bericht wird das erste Dokument
    if(S.tplName||S.job.kind||S.eid){S.did=uid();t.docs.push({id:S.did,kind:S.job.kind,eid:S.eid});if(tplBytes){const b=tplBytes;await queue(()=>putB('dt:'+S.did,b))}}await queue(()=>putJ('meta',snapS()));saveW()}
  if(!trip()){if(!W_.list.length)W_.list.push(mkTrip());W_.act=W_.list[0].id}
  if(S.did&&!docIdx()){const t=W_.list.find(t=>t.docs.some(d=>d.id===S.did));if(t)W_.act=t.id;else S.did=null}
  if(S.tplName&&tplBytes&&isForm(S.job.kind))try{await learn(S.tplName,tplBytes)}catch(e){}}
async function storeCur(){clearTimeout(mt);if(!KEY||!S.did)return;syncDoc();const o=snapS();delete o.set;await queue(()=>putJ('doc:'+o.did,o))}
async function loadDocState(id){const m=await getJ('doc:'+id);return{...fresh(),...(m||{}),set:S.set,did:id}}
async function openDoc(id){if(id===S.did)return;closeSheet();stopRec();await storeCur();const n=await loadDocState(id);S=n;tplBytes=S.tplName?await getB('dt:'+id):null;lastCur='';ctxOpen=false;resetOut();await queue(()=>putJ('meta',snapS()));if(ZT){ZT.autofill();if(S.eid)ZT.setAct(S.eid)}saveMeta();renderAll()}
const blankS=()=>({...fresh(),set:S.set});
function resetOut(){$('okChk').checked=false;$('bMake').disabled=true;$('bDoc').disabled=true;$('outDocs').innerHTML='';$('outMsg').textContent='';for(const i of['cleanHint','cleanBox','docView'])$(i).innerHTML='';$('tplMsg').textContent=''}
// Dokument anlegen; Vorlage kommt aus dem festen Vorrat, wenn vorhanden
async function newDoc({kind,lang,eid,name,bytes}){closeSheet();stopRec();await storeCur();const t=trip();if(kind==='bereit'&&t.split==null&&tripEins(t).length>1)t.split=false;S=blankS();tplBytes=null;S.did=uid();S.job.kind=kind||null;S.eid=eid||null;if(lang)S.lang=lang;t.docs.push({id:S.did,kind:S.job.kind,eid:S.eid,lang:S.lang});resetOut();ctxOpen=false;
  if(!bytes){const k=tplKey(kind,lang),b=k&&await libGet(k);if(b){bytes=b;name=LIB.items[k].name}}
  if(bytes)await setTemplate(name,bytes,false);
  if(kind==='bereit'){const p=S.points.find(p=>/^Name/.test(p.label)),q=mich();if(p&&q.name)A(p.id).text=[q.name,q.vorname].filter(Boolean).join(', ')}
  await queue(()=>putJ('meta',snapS()));saveW();saveMeta()}
async function delDoc(id){const t=trip(),cur0=id===S.did,m=cur0?S:await loadDocState(id);await dropFiles({files:Object.values(m.ans||{}).flatMap(a=>a.files||[])});for(const k of['fa','ec'])for(const f of (m.extra||{})[k]||[])queue(()=>kdel('x:'+f.id));
  t.docs=t.docs.filter(d=>d.id!==id);if(cur0){clearTimeout(mt);S=blankS();tplBytes=null;resetOut()}
  if(cur0&&t.docs[0])await openDoc(t.docs[0].id);else if(cur0)await queue(()=>putJ('meta',snapS()));queue(()=>kdel('doc:'+id));queue(()=>kdel('dt:'+id));queue(()=>kdel('al:'+id));saveW();renderAll()}
async function openTrip(id){setFocus(false);await storeCur();W_.act=id;add=null;const t=trip();if(t.docs[0]){S=blankS();await openDoc(t.docs[0].id)}else{S=blankS();tplBytes=null;resetOut();await queue(()=>putJ('meta',snapS()))}saveW();$('tripList').innerHTML='';renderAll();view('fill')}
async function newTrip(still){if(trip()&&!trip().docs.length&&!Object.keys(trip().rk).length&&!slEins(trip()).length&&!(trip().box||[]).length){const t=trip();delete t.n;delete t.sl;add=null;saveW();view('fill');renderAll();return}const t=mkTrip();W_.list.unshift(t);await openTrip(t.id);if(!still)sayText('Hat der Einsatz eine Anlage oder mehrere?')}
async function delTrip(){const t=trip();for(const d of [...t.docs].reverse())await delDoc(d.id);if(RK)for(const f of RK.fileIds(t))queue(()=>kdel('x:'+f));for(const f of t.box||[])queue(()=>kdel('x:'+f.id));W_.list=W_.list.filter(x=>x!==t);if(!W_.list.length)W_.list.push(mkTrip());await openTrip(W_.list[0].id)}
// Funktion mit einem anderen Dokument des Auftrags ausführen, ohne die Anzeige zu wechseln
async function withDoc(id,fn){if(id===S.did){if(ZT&&ZT.autofill()?.n)flushMeta();return fn()}const S0=S,t0=tplBytes;clearTimeout(mt);SW={S:S0};try{const n=await loadDocState(id);S=n;tplBytes=S.tplName?await getB('dt:'+id):null;if(ZT)ZT.autofill();return await fn()}finally{SW=null;if(KEY){S=S0;tplBytes=t0}}}
// ---------- Feste Vorlagen (verschlüsselt auf dem Gerät, nie im öffentlichen Repo) ----------
const tplKey=(kind,lang)=>kind==='bereit'?'bereit':kind==='wartung'?'wartung_'+(lang||'de'):'bericht_'+(lang||'de');
const libGet=async k=>LIB.items[k]?getB('lb:'+k):null;
const saveLib=()=>{const o=JSON.parse(JSON.stringify(LIB));return queue(()=>putJ('lib',o))};
// ---------- Meine Angaben: eigene Eingabe geht vor, sonst gelten die Angaben aus dem Vorlagenpaket ----------
const mich=()=>{const p=LIB.profil||{},m=LIB.me||{},o={};for(const k of['name','vorname','nr','start'])o[k]=String(m[k]!=null?m[k]:p[k]||'').trim();o.sig=m.sig||null;o.voll=[o.vorname,o.name].filter(Boolean).join(' ');o.fremd=!!p.name&&o.voll.toLowerCase()!==[p.vorname,p.name].filter(Boolean).join(' ').toLowerCase();return o};
let sigOn=false,sigP=null;
function drawSig(){const c=$('meSig'),x=c.getContext('2d'),s=(LIB.me||{}).sig;x.clearRect(0,0,c.width,c.height);x.lineWidth=4;x.lineCap=x.lineJoin='round';x.strokeStyle='#10243a';for(const l of s?s.s:[]){x.beginPath();x.moveTo(l[0],l[1]);for(let i=2;i<l.length;i+=2)x.lineTo(l[i],l[i+1]);if(l.length<4)x.lineTo(l[0]+.1,l[1]);x.stroke()}}
function renderMe(){const m=mich(),n=!m.name||!m.vorname;for(const[i,k]of[['meV','vorname'],['meN','name'],['meP','nr'],['meS','start']]){if(document.activeElement!==$(i))$(i).value=m[k];if(k!=='start')$(i).classList.toggle('miss',!m[k])}
  const has=!!(m.sig&&m.sig.s.length);$('meSig').classList.toggle('on',sigOn);$('meSigB').textContent=sigOn?'Fertig':has?'Neu unterschreiben':'Unterschreiben';$('meSigB').className=sigOn?'pri':'';$('meSigX').hidden=!has;$('meSigT').textContent=sigOn?'Unterschreib jetzt mit dem Finger im Feld.':has?'Kommt auf den Ersatzbeleg.':(LIB.profil||{}).name&&!m.fremd?'Deine Unterschrift steckt schon im Vorlagenpaket. Hier kannst du sie ersetzen.':'Noch keine Unterschrift. Der Ersatzbeleg bleibt dann ohne Unterschrift.';
  $('meView').innerHTML=m.voll?`<b>${esc(m.voll)}</b><span>Digital bestätigt am ${today().split('-').reverse().join('.')}, 08:00 Uhr</span>`:'<span>Hier erscheint dein Stempel.</span>';$('meCard').hidden=!n;drawSig()}
const setMe=o=>{LIB.me={...LIB.me,...o};saveLib()};
for(const[i,k]of[['meV','vorname'],['meN','name'],['meP','nr'],['meS','start']]){$(i).oninput=()=>{if(!KEY)return;setMe({[k]:$(i).value});renderMe()};$(i).onchange=()=>{if(!KEY)return;if(ZT&&ZT.autofill()?.n)saveMeta();renderAll()}}
$('meGo').onclick=()=>{view('set');$('secMe').open=true;$('meV').focus()};
$('meSigB').onclick=()=>{if(!sigOn)setMe({sig:null});sigOn=!sigOn;renderMe()};
$('meSigX').onclick=()=>{sigOn=false;setMe({sig:null});renderMe()};
{const c=$('meSig'),at=e=>{const r=c.getBoundingClientRect();return[Math.round((e.clientX-r.left)*c.width/r.width),Math.round((e.clientY-r.top)*c.height/r.height)]};
  c.onpointerdown=e=>{if(!sigOn||!KEY)return;e.preventDefault();try{c.setPointerCapture(e.pointerId)}catch(x){}const s=(LIB.me||{}).sig||{w:c.width,h:c.height,s:[]};LIB.me={...LIB.me,sig:s};s.s.push(sigP=at(e));drawSig()};
  c.onpointermove=e=>{if(!sigP||!KEY)return;e.preventDefault();const p=at(e),n=sigP.length;if(Math.hypot(p[0]-sigP[n-2],p[1]-sigP[n-1])<3)return;sigP.push(...p);drawSig()};
  c.onpointerup=c.onpointercancel=()=>{if(!sigP)return;sigP=null;if(!KEY)return;saveLib();renderMe()}}
const LN={bericht_de:'Bericht Deutsch',bericht_en:'Bericht Englisch',wartung_de:'Wartungscheckliste Deutsch',wartung_en:'Wartungscheckliste Englisch',bereit:'Bereitschaft',rk:'Reisekostenabrechnung',beleg:'Ersatzbeleg'};
// Ein geladener Bericht wird bereinigt als feste Vorlage behalten, dann muss er nie wieder geladen werden
async function learn(name,bytes,force){const {xml}=await openDocx(bytes);if(docMode(xml))return;const k='bericht_'+docLang(xml);if(LIB.items[k]&&!force)return;const c=await cleanDocx(bytes);await queue(()=>putB('lb:'+k,c.bytes));LIB.items[k]={name};await saveLib()}
// Firmenlogo für den Anmeldebildschirm: kommt aus den geladenen Vorlagen und bleibt nur auf diesem Gerät
async function logoAus(neu){try{if(!neu&&localStorage.getItem('ims-logo'))return;for(const k of['wartung_de','bericht_de','wartung_en','bericht_en']){if(!LIB.items[k])continue;const b=await getB('lb:'+k);if(!b)continue;const z=await JSZip.loadAsync(b);let best=null;
      for(const n of Object.keys(z.files))if(/media\/.+\.(jpe?g|png)$/i.test(n)){const bl=new Blob([await z.file(n).async('uint8array')],{type:/png$/i.test(n)?'image/png':'image/jpeg'}),i=await createImageBitmap(bl),q=i.width/i.height;const w=i.width+(q<2.9?1e5:0);if(q>2.4&&q<4.5&&i.width>300&&(!best||w>best.w))best={w,bl};i.close()}
      if(best&&best.bl.size<4e5){const u=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(best.bl)});localStorage.setItem('ims-logo',u);return}}}catch(e){}}
function logoZeigen(){let u='';try{u=localStorage.getItem('ims-logo')||''}catch(e){}const i=$('lockLogo');if(/^data:image\/(png|jpeg);base64,/.test(u))i.src=u;else i.removeAttribute('src')}
async function loadPack(file){const z=await JSZip.loadAsync(await file.arrayBuffer()),mf=z.file('manifest.json');let m=null;try{m=JSON.parse(await mf.async('string'))}catch(e){}
  if(!m||m.type!=='ims-vorlagen')throw new Error('„'+file.name+'“ ist kein Vorlagenpaket für diese App.');
  for(const k in m.files){if(!/^[a-z_]{2,20}$/.test(k))continue;const f=z.file('files/'+k);if(!f)continue;let b=await f.async('uint8array');if(/\.(docx|dotx)$/i.test(m.files[k])){const c=await cleanDocx(b);if(c.fields+c.checks+c.imgs)b=c.bytes}await queue(()=>putB('lb:'+k,b));LIB.items[k]={name:String(m.files[k])}}
  if(m.profil)LIB.profil=m.profil;await saveLib();await logoAus(true);renderAll();return Object.keys(m.files).filter(k=>LN[k]).length+' Vorlagen sind jetzt fest in der App gespeichert.'}
function renderLib(){if(W_&&!Object.keys(LIB.items).length)$('secLib').open=true;$('libList').innerHTML=Object.keys(LN).map(k=>{const it=LIB.items[k];return`<li class="${it?'on':''}"><b>${LN[k]}</b><span>${esc(it?it.name:/^bericht/.test(k)?'fehlt, Vorlagenpaket laden':'fehlt, Vorlagenpaket laden')}</span></li>`}).join('')}
$('libFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const m=$('libMsg');m.textContent='Lese …';try{if(/\.(docx|dotx)$/i.test(f.name)){const b=new Uint8Array(await f.arrayBuffer());if(docMode((await openDocx(b)).xml))throw new Error('Checkliste und Bereitschaft kommen aus dem Vorlagenpaket.');await learn(f.name,b,true);m.textContent='Berichtsvorlage gespeichert.';renderAll()}else m.textContent=await loadPack(f)}catch(x){m.textContent=x.message}};
// ---------- Modus wählen ----------
// add: {kind, eins:[Einsatz-IDs]} – Auswahl läuft, Sprache fehlt noch
const langsOf=k=>['de','en'].filter(l=>LIB.items[tplKey(k,l)]);
// Weiteres Dokument: immer erst fragen, welcher Arbeitsnachweis dazugehört
const needSrc=()=>!!(add&&add.kind&&add.kind!=='bereit'&&!add.src&&!(add.eins&&add.eins.length)&&trip().docs.length);
async function pickKind(k){if(S.did&&S.points.length&&!S.job.kind&&isForm(k)){setJob(k);add=null;renderAll();return}
  const t=trip();if(k==='bereit'&&t.docs.some(d=>d.kind==='bereit')){add=null;await openDoc(t.docs.find(d=>d.kind==='bereit').id);return}
  add={...add,eins:add&&add.eins||[],kind:k};
  if(needSrc()){renderTrip();sayText('Welcher Arbeitsnachweis gehört dazu?');return}
  if(k==='bereit')return LIB.items.bereit?makeDocs(null):renderTrip();
  const l=langsOf(k);if(l.length&&l.length<2)return makeDocs(l[0]);
  renderTrip();if(l.length)sayText(k==='wartung'?'Checkliste auf Deutsch oder Englisch?':'Bericht auf Deutsch oder Englisch?')}
async function makeDocs(lang){const a=add;add=null;const L=a.kind==='bereit'?[null]:a.eins.length?a.eins:[null];let first=null;
  for(const id of L){const k=a.mixed?artKind(ZT.ein(id))||'service':a.kind,ls=langsOf(k);await newDoc({kind:k,lang:ls.includes(lang)?lang:ls[0]||lang,eid:id});first=first||S.did}
  if(L.length>1)await openDoc(first);if(ZT){ZT.autofill();if(S.eid)ZT.setAct(S.eid)}renderAll();
  if(a.kind==='bereit'){const i=S.points.findIndex(isZeitraum);if(i>=0)go(i)}else if(a.kind==='wartung'){setFocus(false);if(!S.eid)$('tplMsg').textContent='Lade jetzt den Arbeitsnachweis (XFDF und PDF), dann werden Kunde und Nummern eingetragen.'}else{setFocus(false);window.scrollTo({top:0})}}
// Geladene Arbeitsnachweise zuordnen: erst dem offenen Dokument ohne Einsatz, dann je Einsatz ein eigenes Dokument
const artKind=e=>{const t=ZT.src(e).art;return/wartung|maintenance/i.test(t)?'wartung':/inbetrieb|commission|\bibn\b/i.test(t)?'ibn':/service|störung|reparatur|repair/i.test(t)?'service':null};
async function assign(ids){
  {const t=trip();if(!t.docs.length&&!(add&&add.kind)){if(!t.n){t.n=ids.length>1?2:1;saveW()}if(t.n===2){slFill(ids);return false}}}
  // Nachweis für ein weiteres Dokument geladen: keine Frage nach neuem Projekt, direkt weiter mit der Sprache
  if(add&&add.kind&&add.kind!=='bereit'&&trip().docs.length){add.eins=[...new Set(ids)];add.src=true;await pickKind(add.kind);return!!add}
  // Neuer Arbeitsnachweis, obwohl der Auftrag schon einen hat: gleicher Auftrag oder neues Projekt?
  {const t=trip(),have=tripEins(t),neu=ids.filter(id=>!have.includes(id));if(have.length&&neu.length&&!t.docs.some(d=>!d.eid&&d.kind&&d.kind!=='bereit')&&!t.docs.some(d=>d.kind==='bereit')){
    if((pre?pre.p:'neu')!=='dazu'){await newTrip(true);trip().n=ids.length>1?2:1;saveW();if(ids.length>1){slFill(ids);return false}}}}
  const t=trip();if(!t.docs.length&&t.n===1&&add)add.eins=[];for(const id of ids){const have=t.docs.find(d=>d.eid===id);if(have){if(ids.length===1)await openDoc(have.id);continue}
    if(!t.docs.length){add={kind:null,...add};add.eins=[...new Set([...(add.eins||[]),id])];continue}
    if(S.did&&!S.eid&&S.job.kind!=='bereit'){S.eid=id;if(t.vor&&t.name===t.vor.nm)t.name='';prefillAnl();continue}
    const free=t.docs.find(d=>!d.eid&&d.kind!=='bereit'&&d.id!==S.did);if(free){await openDoc(free.id);S.eid=id;ZT.autofill();continue}
    const last=[...t.docs].reverse().find(d=>d.kind&&d.kind!=='bereit'),k=artKind(ZT.ein(id))||(last?last.kind:'service'),ls=langsOf(k),l=last&&ls.includes(last.lang)?last.lang:ls[0];
    if(!last&&ls.length>1){add={kind:k,eins:[...(add&&add.eins||[]),id],mixed:!!(add&&add.kind&&add.kind!==k)};continue}await newDoc({kind:k,lang:l,eid:id})}
  if(add&&!add.kind&&add.eins.length){const k=[...new Set(add.eins.map(id=>artKind(ZT.ein(id))))];if(k.length===1&&k[0])add.hint=k[0]}
  saveMeta();return false}
// ---------- Rückfragen ----------
let dlgRes=null;
function closeDlg(v){const d=$('dlg');d.hidden=true;$('dlgIn').innerHTML='';const r=dlgRes;dlgRes=null;if(r)r(v)}
function ask(title,html,btns){closeDlg(null);$('dlgIn').innerHTML=`<h2 id="dlgT">${esc(title)}</h2>${html}<div class="db">${btns.map(([v,l,c])=>`<button data-v="${v}" class="${c||''}">${esc(l)}</button>`).join('')}</div>`;$('dlg').hidden=false;$('dlgIn').querySelector('button').focus({preventScroll:true});return new Promise(r=>dlgRes=r)}
$('dlg').onclick=e=>{const b=e.target.closest('[data-v]');if(b)closeDlg(b.dataset.v)};
// Neues Projekt mit neuem Arbeitsnachweis: fragen, ob die alten gelöscht werden sollen
const oldList=(neu,ohne)=>{const t=trip(),mine=new Set([...(ohne?[]:[...tripEins(t),...(t.keep||[])]),...slEins(t),...(add&&add.eins||[]),...neu]);const fe=new Set(W_.list.filter(x=>x.fertig).flatMap(x=>x.docs.map(d=>d.eid)));return ZT.aktiv().filter(e=>!mine.has(e.id)&&!fe.has(e.id)&&Object.keys(e.fields).length)};
let pre=null;
// Alle Fragen beim Laden eines Arbeitsnachweises in einem Fenster
async function frage(ids,voll){await vorZu(ids);const t=trip();if(!t)return{};const have=tripEins(t),neu=ids.filter(id=>!have.includes(id)),proj=have.length&&neu.length&&!(add&&add.kind)&&!t.docs.some(d=>!d.eid&&d.kind&&d.kind!=='bereit')&&!t.docs.some(d=>d.kind==='bereit'),st={z:'zeiten',p:'neu',a:'nein'};
  const old=()=>add&&add.kind&&t.docs.length?[]:oldList(ids,proj&&st.p==='neu'),seg=(k,o)=>`<div class="opts">${o.map(([v,l])=>`<button data-st="${k},${v}" aria-pressed="${st[k]===v}">${esc(l)}</button>`).join('')}</div>`;
  const html=()=>{const O=old();return(proj?`<b>Der Arbeitsnachweis ist neu. Wohin gehört er?</b>${seg('p',[['neu','Neuer Auftrag'],['dazu','Weitere Anlage im offenen Auftrag „'+tripName(t)+'“']])}`:'')
    +(voll.length?`<b>Es stehen schon Zeiten drin</b><p class="mut">${voll.map(q=>esc(q.name)+': '+(Object.keys(q.days).length===1?'1 Eintrag':Object.keys(q.days).length+' Einträge')).join('<br>')}. Alte Stempel und Unterschriften sind schon entfernt.</p>${seg('z',[['zeiten','Zeiten übernehmen'],['leer','Leer anfangen']])}`:'')
    +(O.length?`<b>Noch geladen</b><p class="mut">${O.map(e=>esc(e.name)).join('<br>')}<br>Zeiten und Reisetage bleiben in der Monatsübersicht. Reisekosten dazu kannst du nach dem Löschen nicht mehr erstellen.</p>${W_.list.some(x=>x!==t&&!x.saved&&x.docs.some(d=>O.some(e=>e.id===d.eid)))||(proj&&st.p==='neu'&&!t.saved)?'<p class="note">Der Auftrag dazu ist noch nicht gespeichert.</p>':''}${seg('a',[...(W_.list.some(x=>x.docs.some(d=>O.some(e=>e.id===d.eid)))?[['archiv','Ins Archiv legen, alles bleibt erhalten']]:[]),['nein','Offen lassen'],['ja','Arbeitsnachweis löschen'],...(W_.list.some(x=>x.docs.some(d=>O.some(e=>e.id===d.eid)))?[['alles','Auch Berichte und Reisekosten dazu löschen']]:[])])}`:'')};
  {const O=old(),Q=W_.list.filter(x=>x.docs.some(d=>O.some(e=>e.id===d.eid)));if(Q.length&&Q.every(x=>x.saved))st.a='archiv'}if(!proj&&!voll.length&&!old().length)return pre={...st};
  const p=ask('Arbeitsnachweis geladen','<div id="frH">'+html()+'</div>',[['ok','Weiter','pri']]);$('frH').onclick=e=>{const b=e.target.closest('[data-st]');if(!b)return;const[k,v]=b.dataset.st.split(',');st[k]=v;$('frH').innerHTML=html()};await p;if(!KEY)return{};
  if(voll.length&&st.z==='leer')for(const q of voll)q.days={};return pre={...st}}
async function askOld(neu){const t=trip(),v=pre?pre.a:'nein';pre=null;if(!t)return;const old=oldList(neu);if(!old.length||v==='nein'||v==='archiv'){if(old.length){if(v==='archiv')for(const x of W_.list)if(x!==t&&!x.fertig&&x.docs.length&&x.docs.every(d=>!d.eid||old.some(e=>e.id===d.eid)||!ZT.ein(d.eid)))x.fertig=Date.now();t.keep=[...new Set([...(t.keep||[]),...old.map(e=>e.id)])];saveW()}return}
  const tr=W_.list.filter(x=>x!==t&&x.docs.some(d=>old.some(e=>e.id===d.eid))),one=old.length===1;
  const act=W_.act;for(const x of tr)if(!x.name)x.name=tripName(x);for(const e of old)ZT.archive(e.id);
  if(v==='alles'){const ids=new Set(old.map(e=>e.id));for(const x of tr){if(x.docs.some(d=>d.eid&&!ids.has(d.eid)&&ZT.ein(d.eid)))continue;await dropTrip(x)}}
  W_.act=act;saveW();renderAll();$('zMsg').textContent=(one?'Alter Arbeitsnachweis':'Alte Arbeitsnachweise')+' gelöscht'+(v==='alles'?', Berichte und Reisekosten dazu auch':'')+'.'}
// Auftrag löschen, der gerade nicht geöffnet ist
async function dropTrip(t){for(const d of t.docs){const m=await loadDocState(d.id);await dropFiles({files:Object.values(m.ans||{}).flatMap(a=>a.files||[])});for(const k of['fa','ec'])for(const f of (m.extra||{})[k]||[])queue(()=>kdel('x:'+f.id));queue(()=>kdel('doc:'+d.id));queue(()=>kdel('dt:'+d.id));queue(()=>kdel('al:'+d.id))}
  for(const f of t.box||[])queue(()=>kdel('x:'+f.id));  if(RK)for(const f of RK.fileIds(t))queue(()=>kdel('x:'+f));W_.list=W_.list.filter(x=>x!==t)}
// Was fehlt noch, bevor der Auftragsordner gespeichert wird? [Text, Ziel, Dokument]
function missing(){const t=trip(),L=[],many=t.docs.length>1;
  for(const d of t.docs){const e=d.eid&&ZT.ein(d.eid),n=many?(KN[d.kind]||'Bericht')+(e&&e.nr?' '+e.nr:'')+(e?' '+(ZT.src(e).firma||''):''):KN[d.kind]||'Bericht',add=(x,v,s)=>L.push([x,v,d.id,s||'y',n]);
    if(!d.tpl){add('Vorlage fehlt','fill','r');continue}
    if(d.bad)add(d.bad===1?'1 Datum oder eine Uhrzeit ist falsch geschrieben':d.bad+' Punkte mit falschem Datum oder falscher Uhrzeit','bad','r');
    if(d.kind!=='bereit'){if(!e||!Object.keys(e.fields).length)add('Arbeitsnachweis fehlt','fill','r');else{
        if(!Object.keys(e.days).length)add('Im Arbeitsnachweis sind keine Zeiten eingetragen','time','r');else{if(ZT.laeuft(e))add('Die Stempeluhr läuft noch','time','r');else if(!e.fin)add('Deine Unterschrift im Arbeitsnachweis fehlt','time','r');if(ZT.scDue(e))add('Sicherheitscheck ist noch offen','time','r')}
        if(!e.pdf)add('PDF des Arbeitsnachweises fehlt, es gibt nur die XFDF','fill');else if(e.fin&&!ZT.kdOk(e))add(e.kd?'Zeiten nach der Kundenunterschrift geändert, bitte neu unterschreiben lassen':'Der Kunde hat noch nicht in der App unterschrieben','time',e.kd?'r':'y')}
      if(e){const a=(W_.ak||{})[akKey(ZT.src(e))];if(a&&!a.gps)add('Standortkoordinaten sind noch nicht gespeichert','gps')}
      if(d.pics===0)add('Keine Bilder hinzugefügt','fill');if(d.mess===0)add('Keine Messwerte hinzugefügt','fill')}
    const o=(d.n||0)-(d.d||0);if(o>0)add(o===1?'1 Punkt ist noch leer':o+' Punkte sind noch leer','fill')}
  if(RK&&tripEins(t).length)for(const m of RK.missing(t))L.push([m,'rk',null,'r','Reisekosten']);
  if(t.box&&t.box.length)L.push([t.box.length===1?'1 Foto ist noch nicht zugeordnet':t.box.length+' Fotos sind noch nicht zugeordnet','box',null,'y','Sammelmappe']);
  return L}
// true = speichern, sonst zurück oder direkt zur fehlenden Stelle
async function checkSave(nur){syncDoc();const L=missing().filter(x=>!nur||nur.includes(x[2]));if(!L.length)return true;
  let g='';const v=await ask('Bist du sicher? Es fehlt noch etwas','<p class="mut">Rot sollte ausgefüllt sein, Gelb darf leer bleiben. Tippe auf einen Punkt, um ihn zu ergänzen.</p><div class="dl">'+L.map((x,i)=>(x[4]!==g?`<div class="mg">${esc(g=x[4])}</div>`:'')+`<button class="${x[3]}" data-v="${i}"><span>${esc(x[0])}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`).join('')+'</div>',[['x','Zurück','pri'],['ok','Trotzdem speichern']]);
  if(v==='ok')return true;const m=L[+v];if(v==null||v==='x'||!m)return false;if(m[1]==='box'){setFocus(false);view('fill');return false}if(m[2]&&m[2]!==S.did)await openDoc(m[2]);
  if(m[1]==='gps'){standort(akKey(ZT.src(ZT.ein(S.eid))));return false}
  if(m[1]==='time'&&S.eid)ZT.setAct(S.eid);if(m[1]==='bad'){const j=S.points.findIndex(p=>!isDel(p)&&isBad(p));if(j>=0)go(j);return false}if(m[1]!=='fill'){view(m[1]);return false}
  const want=/Bilder/.test(m[0])?'img':/Messwerte/.test(m[0])?'mess':'';if(/Arbeitsnachweis|Vorlage/.test(m[0])){ctxOpen=true;renderCtx();reveal($('ctx'))}else{const j=want?S.points.findIndex(p=>p.type===want):openFrom(0);if(j>=0)go(j);else view('fill')}return false}
// ---------- Mehrere Anlagen: je Auftrag ein Arbeitsnachweis, eine Art und eine Sprache ----------
// trip.n: 1 = eine Anlage, 2 = mehrere Anlagen; trip.sl: Aufträge, solange noch keine Dokumente angelegt sind
let slAt=null,slOk=false,slMsg='';
const leerS=()=>({eid:null,kind:null,lang:null}),slots=t=>t.sl||(t.sl=[leerS(),leerS(),leerS()]);
const slEins=t=>(t.sl||[]).map(s=>s.eid).filter(id=>id&&ZT&&ZT.ein(id)),isX=f=>/\.xfdf$/i.test(f.name)||/xfdf|xml/.test(f.type);
const setAnl=n=>{const t=trip();if(n)t.n=n;else delete t.n;if(n!==2)delete t.sl;add=null;slMsg='';saveW();renderTrip()};
function slFill(ids){const L=slots(trip());let i=slAt!=null?slAt:L.findIndex(s=>!s.eid);for(const id of ids){if(i<0||i>=L.length){L.push(leerS());i=L.length-1}const s=L[i];s.eid=id;const k=artKind(ZT.ein(id));if(!s.kind&&k)s.kind=s.tip=k;i=L.findIndex((x,j)=>j>i&&!x.eid)}slAt=null;slOk=true;slMsg='';saveW()}
const slLang=s=>{const l=langsOf(s.kind);return l.includes(s.lang)?s.lang:l[0]||null};
function slHtml(t){const L=slots(t),nr=L.filter(s=>s.eid||s.kind).length;
  return L.map((s,i)=>{const e=s.eid&&ZT.ein(s.eid),l=s.kind?langsOf(s.kind):[],g=e?L.findIndex(x=>x.eid===s.eid):i;
    return`<div class="slot${e&&s.kind?' ok':''}"><div class="mh"><b>Auftrag ${i+1}</b>${s.eid||s.kind||L.length>3?`<button class="ghost sm" data-sx="${i}">${L.length>3?'Entfernen':'Leeren'}</button>`:''}</div>
    ${e?`<div class="sle"><span><b>${esc(e.name)}</b><small>${e.pdf?'XFDF und PDF geladen':'XFDF geladen, PDF fehlt noch'}${g<i?'. Gleicher Nachweis wie Auftrag '+(g+1)+', gemeinsame Zeiten':''}</small></span></div>`:''}
    <label class="drop${e?'':' main'}">${e?(e.pdf?'Anderen Arbeitsnachweis laden':'PDF nachladen'):'Arbeitsnachweis laden'}<input type="file" data-sf="${i}" multiple></label>
    <div class="slk" role="group" aria-label="Art von Auftrag ${i+1}">${KBTN.slice(0,3).map(([k,x])=>`<button data-sk="${i},${k}" aria-pressed="${s.kind===k}">${x}</button>`).join('')}</div>
    ${s.kind?(l.length?`<div class="slk two" role="group" aria-label="Sprache von Auftrag ${i+1}">${[['de','Deutsch'],['en','Englisch']].filter(x=>l.includes(x[0])).map(([k,x])=>`<button class="sm" data-sl="${i},${k}" aria-pressed="${slLang(s)===k}">${x}</button>`).join('')}</div>`:'<div class="note"><span>Dafür fehlt das Vorlagenpaket. Du lädst es nur einmal.</span><button class="sm" data-pack="1">Paket laden</button></div>'):e?'<p class="msg" style="margin:6px 0 0">Wähle noch IBN, Service oder Wartung.</p>':''}</div>`}).join('')
  +`<button class="ghost" data-sadd="1" style="width:100%;margin-top:8px">＋ Weiteren Auftrag hinzufügen</button>${slMsg?`<p class="msg" role="status">${esc(slMsg)}</p>`:''}<button class="pri" data-sgo="1" style="width:100%;margin-top:8px;min-height:52px"${nr?'':' disabled'}>${nr?'Weiter mit '+(nr===1?'1 Auftrag':nr+' Aufträgen'):'Weiter'}</button>`}
async function slGo(){const t=trip(),L=slots(t).filter(s=>s.eid||s.kind),nr=s=>t.sl.indexOf(s)+1;const o=L.filter(s=>!s.kind);if(o.length){slMsg='Wähle bei Auftrag '+o.map(nr).join(', ')+' noch IBN, Service oder Wartung.';renderTrip();return}
  const f=L.filter(s=>!langsOf(s.kind).length);if(f.length){slMsg='Für Auftrag '+f.map(nr).join(', ')+' fehlt die Vorlage. Lade zuerst das Vorlagenpaket.';renderTrip();return}
  const m=L.filter(s=>!s.eid||!ZT.ein(s.eid));if(m.length&&await ask('Arbeitsnachweis fehlt',`<p>Bei Auftrag ${m.map(nr).join(', ')} ist noch kein Arbeitsnachweis geladen.</p>`,[['nein','Zurück','pri'],['ja','Weiter und später laden']])!=='ja')return;if(!KEY||trip()!==t||!t.sl)return;
  const P=L.map(s=>({kind:s.kind,lang:slLang(s),eid:s.eid&&ZT.ein(s.eid)?s.eid:null}));delete t.sl;slMsg='';add=null;let first=null;for(const p of P){await newDoc(p);first=first||S.did}
  if(P.length>1)await openDoc(first);if(ZT){ZT.autofill();if(S.eid)ZT.setAct(S.eid)}saveW();renderAll();setFocus(false);window.scrollTo({top:0})}
// Bei „Eine Anlage“ ist nur ein Arbeitsnachweis möglich
async function vorLaden(files){const t=trip();if(!t||t.docs.length||t.n!==1||files.filter(isX).length<2)return true;
  if(await ask('Mehrere Arbeitsnachweise',`<p>Du hast „Eine Anlage“ gewählt, aber ${files.filter(isX).length} Arbeitsnachweise ausgesucht.</p>`,[['m','Zu „Mehrere Anlagen“ wechseln','pri'],['x','Abbrechen']])!=='m'||!KEY)return false;setAnl(2);return true}
const KBTN=[['ibn','IBN','Inbetriebnahme'],['service','Service','Serviceauftrag'],['wartung','Wartung','Checkliste'],['bereit','Bereitschaft','Rufbereitschaft']];
function renderTrip(){const t=trip();if(!t)return;const n=t.docs.length,ask=!n||add,wahl=!n&&!t.n&&!(add&&add.eins&&add.eins.length),viele=!n&&t.n===2;
  $('tripT').innerHTML=n?`<b>${esc(n>1?tripName(t):'Auftrag')}</b>${t.fertig?' <span class="mut">fertig</span>':''}`:wahl?'<b>Wie viele Anlagen hat der Einsatz?</b>':viele?'<b>Mehrere Anlagen</b>':'<b>Eine Anlage: Was steht an?</b>';
  $('docs').className='docs rows';$('docs').innerHTML=t.docs.map((d,i)=>{const e=d.eid&&ZT&&ZT.ein(d.eid),x=e&&ZT.src(e);return`<button class="doc" data-d="${esc(d.id)}" style="--c:${COL[i%COL.length]};--p:${d.n?Math.round(100*(d.d||0)/d.n):0}%" aria-pressed="${d.id===S.did}"><b>${esc(KN[d.kind]||'Bericht')}${x&&x.firma?' · '+esc(x.firma):''}</b><i>${d.tpl?(d.d||0)+'/'+(d.n||0):'–'}</i><span>${esc(x?[x.einsatz||e.nr,x.anlage&&'Anlage '+x.anlage,x.stadt].filter(Boolean).join(', '):d.kind==='bereit'?'Formular':t.vor?[t.vor.n,t.vor.anl&&'Anlage '+t.vor.anl,'ab '+arD(t.vor.v)].filter(Boolean).join(', '):'ohne Arbeitsnachweis')}</span><span class="tags">${tagsOf(d,e).map(([c,q])=>`<em class="${c}">${esc(q)}</em>`).join('')}</span></button>`}).join('')+(n&&!add?'<button class="doc plus" data-plus="1">＋ Weiteres Dokument</button>':'');
  let h=!n&&!wahl?'<button class="ghost sm" data-anl="0">‹ Anzahl der Anlagen ändern</button>':'';
  if(wahl)h+='<div class="modes"><button data-anl="1">Eine<small>ein Arbeitsnachweis</small></button><button data-anl="2">Mehrere<small>je Anlage einer</small></button></div><button class="ghost" data-kind="bereit" style="width:100%;margin-top:8px">Nur Bereitschaft</button>';
  else if(viele)h+=slHtml(t);
  else if(ask){const a=add||{};
    if(n)h+='<div class="mh" style="margin-top:10px"><b>Weiteres Dokument</b><button class="ghost sm" data-x="1">Abbrechen</button></div>';
    if(a.eins&&a.eins.length)h+=`<p class="mut" style="margin:6px 0 0">Geladen: ${a.eins.map(id=>esc(ZT.ein(id)?ZT.ein(id).name:'')).join(', ')}${a.eins.length>1?'. Je Arbeitsnachweis entsteht ein eigenes Dokument.':''}</p>`;
    h+=`<div class="modes">${KBTN.map(([k,x,y])=>`<button data-kind="${k}" aria-pressed="${a.kind===k&&!a.mixed}"${a.hint===k?' class="tip"':''}>${x}<small>${a.hint===k?'laut Arbeitsnachweis':y}</small></button>`).join('')}</div>`;
    const mk=a.eins&&a.eins.length>1?a.eins.map(id=>artKind(ZT.ein(id))):[],mixed=mk.length&&mk.every(Boolean)&&new Set(mk).size>1;
    if(mixed)h+=`<button data-mixed="1" class="tip" aria-pressed="${!!a.mixed}" style="width:100%;margin-top:8px;min-height:50px">Gemischt laut Arbeitsnachweis: ${[...new Set(mk)].map(k=>KN[k]).join(' und ')}</button>`;
    if(needSrc()){const used=id=>t.docs.filter(d=>d.eid===id).map(d=>KN[d.kind]||'Bericht').join(', '),all=new Set(W_.list.flatMap(x=>[...x.docs,...(x.sl||[])]).map(d=>d.eid)),mine=tripEins(t),L=[...mine,...ZT.aktiv().filter(e=>!all.has(e.id)&&Object.keys(e.fields).length).map(e=>e.id)];
      h+=`<div class="askl"><b>Welcher Arbeitsnachweis gehört dazu?</b><div class="srcs"><label class="drop main">Neuen Arbeitsnachweis laden<input type="file" id="addFile" multiple></label>${L.map(id=>`<button data-src="${esc(id)}"><span>${esc(ZT.ein(id).name)}<small>${mine.includes(id)?'derselbe wie '+esc(used(id))+', gemeinsame Zeiten':'schon geladen'}</small></span></button>`).join('')}<button class="ghost" data-src="">Später laden</button></div></div>`}
    else if(a.kind){const l=langsOf(a.kind),bad=a.kind==='bereit'?!LIB.items.bereit:!l.length;
      if(!bad&&a.kind!=='bereit')h+=`<div class="askl"><b>${a.mixed?'Dokumente':a.kind==='wartung'?'Checkliste':'Bericht'} auf Deutsch oder Englisch?</b><div class="yn"><button data-lang="de">Deutsch</button><button data-lang="en">Englisch</button></div></div>`;
      else if(bad)h+=isForm(a.kind)?'<p class="note">Die Berichtsvorlage fehlt noch. Lade sie einmal unter „Dateien laden“, danach ist sie fest gespeichert.</p>':'<div class="note"><span>Für diesen Modus fehlt das Vorlagenpaket. Du lädst es nur einmal.</span><button class="sm" data-pack="1">Paket laden</button></div>'}}
  // Geladene Arbeitsnachweise, die zu keinem Auftrag gehören
  if(!n&&!(add&&add.eins&&add.eins.length)&&ZT){const used=new Set(W_.list.flatMap(x=>[...x.docs,...(x.sl||[])]).map(d=>d.eid)),L=ZT.aktiv().filter(e=>!used.has(e.id)&&Object.keys(e.fields).length);
    if(L.length)h+='<div class="orph"><b>Noch geladen</b>'+L.map(e=>`<div class="mh"><span>${esc(e.name)}</span><span class="row"><button class="sm" data-use="${esc(e.id)}">Verwenden</button><button class="sm ghost" data-rm="${esc(e.id)}">Löschen</button></span></div>`).join('')+'</div>'}
  $('addBox').innerHTML=h;renderNx();renderBox();renderAltC();renderBakN();$('ctx').classList.toggle('nodoc',!n);$('ctx').classList.toggle('aus',wahl||viele);$('zHint').textContent=n?'Arbeitsnachweise als XFDF und PDF, auch mehrere auf einmal. Kunde und Nummern werden übernommen.':'Ein Arbeitsnachweis: XFDF und PDF zusammen auswählen. Kunde und Nummern werden übernommen.'}
$('docs').onclick=async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.plus){add={kind:null};renderTrip();return}await openDoc(b.dataset.d);if(S.points.length){setFocus(true);const j=openFrom(0);if(!isOpen(cur())&&j>=0)S.idx=j;renderAll();window.scrollTo({top:0})}};
$('addBox').onclick=async e=>{const b=e.target.closest('button');if(!b)return;
  const T=trip(),D=b.dataset,sv=()=>{slMsg='';saveW();renderTrip()};
  if(D.anl!=null){const n=+D.anl;if(!n&&T.sl&&slEins(T).length&&await ask('Zurück zur Auswahl?','<p>Die Aufteilung auf die Aufträge geht verloren. Die Arbeitsnachweise bleiben unter „Noch geladen“.</p>',[['nein','Hier bleiben','pri'],['ja','Zurück zur Auswahl']])!=='ja')return;if(KEY)setAnl(n);return}
  if(D.sk){const[i,k]=D.sk.split(',');T.sl[i].kind=k;return sv()}if(D.sl){const[i,l]=D.sl.split(',');T.sl[i].lang=l;return sv()}
  if(D.sx!=null){if(T.sl.length>3)T.sl.splice(+D.sx,1);else T.sl[+D.sx]=leerS();return sv()}if(D.sadd){slots(T).push(leerS());return sv()}if(D.sgo)return slGo();
  if(D.use&&T.n===2&&!T.docs.length){slFill([D.use]);return renderTrip()}
  if(!T.docs.length&&!T.n&&(D.use||D.kind)){T.n=1;saveW()}
  if(b.dataset.use){add={kind:null,eins:[b.dataset.use]};const k=artKind(ZT.ein(b.dataset.use));if(k)add.hint=k;renderTrip();return}
  if(b.dataset.rm){const e=ZT.ein(b.dataset.rm);if(e&&await ask('Arbeitsnachweis löschen?',`<p><b>${esc(e.name)}</b></p><p class="mut">Deine Zeiten und Reisetage bleiben in der Monatsübersicht erhalten.</p>`,[['nein','Behalten','pri'],['ja','Löschen']])==='ja'&&KEY){ZT.archive(e.id);renderAll()}return}
  if(b.dataset.src!=null){add.eins=b.dataset.src?[b.dataset.src]:[];add.src=true;await pickKind(add.kind);return}
  if(b.dataset.x){add=null;if(S.eid&&ZT)ZT.setAct(S.eid);renderTrip()}else if(b.dataset.pack)$('libFile').click();else if(b.dataset.lang)makeDocs(b.dataset.lang);else if(b.dataset.mixed){add.kind='wartung';add.mixed=true;const L=add.eins.map(id=>artKind(ZT.ein(id)));add.kind=L.find(k=>langsOf(k).length>1)||L.find(k=>!langsOf(k).length)||L[0];renderTrip()}else if(b.dataset.kind){if(add)delete add.mixed;pickKind(b.dataset.kind)}};
$('addBox').addEventListener('change',async e=>{const at=e.target.dataset.sf;if(at!=null){const f=[...e.target.files],s=slots(trip())[+at];e.target.value='';if(!f.length)return;
    if(!f.some(isX)&&!s.eid){slMsg='Wähle für Auftrag '+(+at+1)+' die XFDF und die PDF zusammen aus.';return renderTrip()}if(s.eid&&ZT)ZT.setAct(s.eid);slAt=+at;slOk=false;await ZT.load(f);slAt=null;if(!KEY)return;if(!slOk)slMsg=$('zMsg').textContent;renderTrip();return}
  if(e.target.id!=='addFile')return;const f=[...e.target.files];e.target.value='';if(f.length)await ZT.load(f)});
$('tripMenu').onclick=()=>{const b=$('tripList');if(b.innerHTML){b.innerHTML='';return}const t=trip();
  const li=x=>`<li><button data-t="${esc(x.id)}"${x===t?' aria-current="step"':''}><span class="dot${x===t?' ok':''}"></span><span><b>${esc(x.docs.length?tripName(x):'Neuer Auftrag')}</b><br><span class="s">${x.docs.map(d=>KN[d.kind]||'Bericht').join(', ')||'noch leer'}${x.fertig?', fertig am '+new Date(x.fertig).toLocaleDateString('de-DE'):''}</span></span></button></li>`,fe=W_.list.filter(x=>x.fertig);
  b.innerHTML=`<ul class="plist">${W_.list.filter(x=>!x.fertig).map(li).join('')}</ul>${fe.length?`<details class="tr"><summary>Im Archiv (${fe.length})</summary><ul class="plist">${fe.map(li).join('')}</ul></details>`:''}
  <div class="row" style="margin-top:8px"><button class="pri sm" data-new="1">Neuer Auftrag</button>${t.docs.length>1&&S.did?'<button class="sm ghost" data-deld="1">Dieses Dokument löschen</button>':''}<button class="sm ghost" data-del="1">Diesen Auftrag löschen</button>${t.fertig?'<button class="sm ghost" data-auf="1">Wieder öffnen</button>':''}</div>`};
$('tripList').onclick=async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.new){$('tripList').innerHTML='';return newTrip()}if(b.dataset.t){if(b.dataset.t===W_.act){$('tripList').innerHTML='';return}return openTrip(b.dataset.t)}if(b.dataset.auf){delete trip().fertig;saveW();$('tripList').innerHTML='';return renderAll()}
  $('tripList').innerHTML='';const t=trip(),one=!!b.dataset.deld,docs=one?t.docs.filter(d=>d.id===S.did):t.docs,rest=W_.list.flatMap(x=>x.docs).filter(d=>!docs.includes(d)).map(d=>d.eid);
  // Arbeitsnachweise, die nach dem Löschen niemand mehr braucht: mitlöschen nur auf Nachfrage
  const E=[...new Set(docs.map(d=>d.eid).filter(Boolean))].filter(id=>ZT.ein(id)&&!rest.includes(id)),w=one?'Dokument':'Auftrag',nm=one?folderName():docs.length?tripName(t):'Neuer Auftrag';
  const v=await ask(w+' löschen?',`<p><b>${esc(nm)}</b></p>${!t.saved&&docs.length?'<p class="note">Noch nicht als Auftragsordner gespeichert.</p>':''}${E.length?`<p>Dazu ist der Arbeitsnachweis <b>${E.map(id=>esc(ZT.ein(id).name)).join(', ')}</b> geladen. Soll er auch weg?</p><p class="mut">Deine Zeiten und Reisetage bleiben in der Monatsübersicht erhalten.</p>`:''}`,
    [...(!one&&docs.length&&!t.fertig?[['archiv','Ins Archiv legen statt löschen','pri']]:[]),['nein','Nichts löschen',!one&&docs.length&&!t.fertig?'':'pri'],...(E.length?[['alles',w+' und Arbeitsnachweis löschen'],['nur','Nur '+w+' löschen']]:[['nur',w+' löschen']])]);
  if(KEY&&v==='archiv'){t.fertig=Date.now();saveW();const n=W_.list.find(x=>!x.fertig);if(n)await openTrip(n.id);else await newTrip(true);return}
  if(!KEY||(v!=='alles'&&v!=='nur'))return;if(one)await delDoc(docs[0].id);else await delTrip();if(v==='alles'){E.forEach(ZT.archive);renderAll()}};
// Bei mehreren Anlagen wird jede einzeln freigegeben. Ändert sich danach etwas im Dokument, gilt die Freigabe nicht mehr.
const frei=d=>!!d.ok&&d.ok===d.h,viele=t=>!!t&&t.docs.length>1,freiL=t=>t.docs.filter(frei),docNm=d=>{const e=d.eid&&ZT&&ZT.ein(d.eid);return(KN[d.kind]||'Bericht')+(e?' '+(ZT.src(e).anlage||e.nr||''):'')};
function renderOut(){const t=trip();if(!t)return;setTimeout(()=>KEY&&W_&&renderOrd());$('secOut').hidden=!t.docs.length;const vi=viele(t),fr=vi?freiL(t).length:0,al=vi&&fr===t.docs.length;if(vi)$('okChk').checked=al;$('okTxt').textContent=vi?'Alle Anlagen geprüft und freigegeben':'Ich habe alle Punkte geprüft und gebe das Formular frei.';$('teilW').hidden=!(vi&&fr&&!al);$('bTeil').textContent='Nur Freigegebene speichern ('+fr+' von '+t.docs.length+')';$('bMake').disabled=vi?!al:!canGo();$('bDoc').disabled=vi?!t.docs.some(d=>d.id===S.did&&frei(d)):!canGo();
  const an=d=>vi?frei(d):canGo(),go1=canGo();
  $('outDocs').innerHTML=t.docs.map(d=>{const e=d.eid&&ZT.ein(d.eid),x=e&&ZT.src(e),o=(d.n||0)-(d.d||0),be=d.kind==='bereit',T=`<span><b>${esc(docNm(d))}${x&&x.firma?', '+esc(x.firma):''}</b><small>${vi?(frei(d)?(d.sv===d.h?'freigegeben und gespeichert':'freigegeben'):'noch nicht freigegeben'):(d.d||0)+' von '+(d.n||0)+' Punkten'}</small></span>`,un=d.sg?(d.sg===d.h?1:2):0;
    return`<li class="oc">${vi?`<label class="frl"><input type="checkbox" data-fr="${esc(d.id)}"${frei(d)?' checked':''}>${T}</label>`:`<div class="frl">${T}</div>`}<div class="ob">${o>0?`<button class="sm" data-o="${esc(d.id)}">${o===1?'1 Punkt':o+' Punkte'} offen</button>`:''}${d.tpl?`<button class="sm" data-p="d,${esc(d.id)}">${be?'Formular':d.kind==='wartung'?'Checkliste':'Bericht'} ansehen</button>`:''}${e&&e.pdf&&Object.keys(e.days).length?`<button class="sm" data-p="z,${esc(d.eid)}">Zeiten ansehen</button>`:''}${isForm(d.kind)&&d.tpl?`<button class="sm" data-k="${esc(d.id)}">${un===1?'Bericht unterschrieben':un?'Neu unterschreiben':'Kunde unterschreibt'}</button>`:''}<button class="send" data-s="${be?'bereit':'kunde'},${esc(d.id)}"${an(d)&&d.tpl?'':' disabled'}>${be?'Formular senden':'An den Kunden senden'}</button></div>${un===2?'<p class="mut">Der Bericht wurde nach der Unterschrift geändert.</p>':''}</li>`}).join('')
    +(RK&&tripEins(t).length?`<li class="oc"><div class="frl"><span><b>Reisekosten</b><small>${RK.started(t)?RK.state(t):'noch nicht angefangen'}</small></span></div><div class="ob">${RK.started(t)?RK.keys(t).map(([k,n])=>`<button class="sm" data-p="r,${esc(k)}">Ansehen${esc(n)}</button>`).join('')+`<button class="send" data-s="buero"${go1?'':' disabled'}>Ans Büro senden</button>`:'<button class="sm" data-rk="1">Jetzt ausfüllen</button>'}</div></li>`:'');renderSend()}
// ---------- Bereitschaft als PDF auf dem Originalformular ----------
async function bereitPdf(){const L=PDFLib,b=await libGet('bereit_pdf');if(!b){const {z,xml,rels}=await buildDocx();return docxToPdf(xml,z,rels)}
  const pdf=await L.PDFDocument.load(b),pg=pdf.getPages()[0],F=await pdf.embedFont(L.StandardFonts.Helvetica),H=pg.getHeight();pdf.setTitle(folderName());
  const art=S.points.find(p=>p.lay==='f'),k=art&&A(art.id).check;if(k!=null){const y=H-[130,153,176,199][k],x=236.9;for(const[a,c]of[[[x+1.5,y-1.5],[x+7.5,y-7.5]],[[x+7.5,y-1.5],[x+1.5,y-7.5]]])pg.drawLine({start:{x:a[0],y:a[1]},end:{x:c[0],y:c[1]},thickness:1.4})}
  for(const[l,top]of[['Name, Vorname',222.5],['Zeitraum',316],['1. Feiertag',339.3],['2. Feiertag',362.6],['3. Feiertag',385.9],['Heiligabend, Silvester',409.2]]){const p=S.points.find(q=>q.label===l),t=p&&pdfSafe(A(p.id).text.trim().replace(/\s*\n\s*/g,', '));if(!t)continue;let z=10;while(z>5&&F.widthOfTextAtSize(t,z)>300)z-=.25;pg.drawText(t,{x:235.8,y:H-top-8,size:z,font:F})}
  return pdf.save()}

// ---------- Übersicht und Schreibseite ----------
const COL=['#0a65ab','#c26a00','#6b4fbb','#2e7d32','#b3365b','#50616b'],AN=window.IMSAna;
function setFocus(v){v=!!v&&S.points.length>0;if(document.body.classList.contains('schreib')===v)return;document.body.classList.toggle('schreib',v);if(!v){closeSheet();stopRec();window.scrollTo({top:0});if(W_)renderTrip()}}
$('toOv').onclick=()=>{clearTimeout(normT);applyNorm(true);setFocus(false)};$('toDoc').onclick=()=>{clearTimeout(normT);applyNorm(true);view('doc')};$('docBack').onclick=()=>view('fill');
// Kopfzeile: Kunde und Anlage statt Dateiname, dazu bei mehreren Dokumenten eine Farbe je Anlage
function kopf(){const t=trip(),i=t?t.docs.findIndex(d=>d.id===S.did):-1,e=S.eid&&ZT?ZT.ein(S.eid):null,x=e&&ZT.src(e),has=S.points.length>0;$('hT').textContent=has?(x&&x.firma)||!e&&S.vk&&S.vk.split('|')[0]||KN[S.job.kind]||'Bericht':'IMS IBN & Bericht';
  $('tplLine').textContent=has?[KN[S.job.kind],x?(x.anlage?'Anlage '+x.anlage:x.einsatz):S.vk&&S.vk.split('|')[2]&&'Anlage '+S.vk.split('|')[2]].filter(Boolean).join(' · ')||S.tplName:'Noch kein Auftrag begonnen';document.body.style.setProperty('--an',t&&t.docs.length>1&&i>=0?COL[i%COL.length]:'transparent');lapKopf()}
// Vier Bereiche statt einer langen Zahlenreihe
const GN={k:'Kopfdaten',a:'Arbeiten',b:'Bilder und Messwerte',e:'Abschluss'};
function grp(p){if(!p)return'a';if(S.job.kind==='bereit')return'k';if(p.type==='img'||p.type==='mess')return'b';const c=(p.chap||'')+' '+p.label;if(/abreise|departure|restpunkte|open points –|open points$|anmerkung|notes|probleme|problems|verwendete artikel|article used|nächsten|next (service|intervention)|abgeschlossen|completed|ort,? datum|place,? date|ims (mitarbeiter|employee)|gesamtzustand|condition of the system/i.test(c))return'e';
  if(p.virt||p.lay==='c'||p.lay==='l'||/^sdt/.test(p.id)&&(dKind(p)||!p.chap)||(ZT&&!['','grund'].includes(ZT.srcFor(p))))return'k';return'a'}
function renderGrp(){const g=grp(cur()),L=Object.keys(GN).map(k=>{const P=S.points.filter(p=>grp(p)===k&&!isDel(p)&&(!p.opt||isDone(p)));return[k,P.length,P.filter(isDone).length]}).filter(x=>x[1]||x[0]===g);$('grpBar').hidden=L.length<2;$('grpBar').innerHTML=L.map(([k,n,d])=>`<button data-g="${k}" class="${n&&d===n?'ok':''}" aria-pressed="${k===g}">${k==='b'?'Bilder':GN[k]}<small>${d}/${n}</small></button>`).join('')}
$('grpBar').onclick=e=>{const b=e.target.closest('[data-g]');if(!b||stopBad())return;const f=q=>S.points.findIndex(p=>grp(p)===b.dataset.g&&!isDel(p)&&q(p));let i=f(isOpen);if(i<0)i=f(()=>true);if(i>=0)go(i)};
$('onlyOpen').onchange=()=>renderList();
// Stand je Anlage: Bericht, Zeiten, Sicherheitscheck, Kunde
function tagsOf(d,e){const L=[];if(!d.tpl)return[['no','Vorlage fehlt']];const o=(d.n||0)-(d.d||0);L.push(o>0?['',o===1?'1 Punkt offen':o+' Punkte offen']:['ok','Bericht fertig']);if(d.bad)L.push(['no','Bitte korrigieren']);if(d.kind==='bereit')return L;
  if(!e||!Object.keys(e.fields).length)L.push(['no','Arbeitsnachweis fehlt']);else{L.push(ZT.laeuft(e)?['','Uhr läuft']:!Object.keys(e.days).length?['','Keine Zeiten']:e.fin?['ok','Zeiten fertig']:['','Zeiten offen']);if(ZT.scDue(e))L.push(['no','Sicherheitscheck']);if(ZT.kdOk(e))L.push(['ok','Kunde unterschrieben'])}return L}
// Der nächste sinnvolle Schritt
function naechstes(){const t=trip();if(!t||!t.docs.length||t.fertig)return[];const L=[],many=t.docs.length>1,nm=d=>{const e=d.eid&&ZT.ein(d.eid);return many?' ('+(KN[d.kind]||'Bericht')+(e?' '+(ZT.src(e).anlage||e.nr):'')+')':''};
  for(const d of t.docs){const e=d.eid&&ZT.ein(d.eid);if(!e)continue;if(ZT.pauseOffen(e))L.push(['Pause angeben'+nm(d),'time',d]);if(ZT.scDue(e))L.push(['Sicherheitscheck bestätigen'+nm(d),'safe',d])}
  for(const v of ZT.vergessen())L.unshift(['Uhr läuft seit '+v.h+' h: Ende nachtragen ('+(v.e.nr||v.e.name)+')','stamp',null,v]);
  for(const d of t.docs)if(d.kind!=='bereit'&&!(d.eid&&ZT.ein(d.eid)))L.push(['Arbeitsnachweis laden'+nm(d),'load',d]);
  const E=t.docs.filter(d=>d.eid&&ZT.ein(d.eid));if(E.length&&E.every(d=>!Object.keys(ZT.ein(d.eid).days).length))L.push(['Anreise oder Arbeitstag stempeln','time',E[0]]);
  for(const d of t.docs)if(d.bad)L.push(['Falsches Datum oder falsche Uhrzeit korrigieren'+nm(d),'bad',d]);
  for(const d of t.docs){const o=(d.n||0)-(d.d||0);if(d.tpl&&o>0)L.push([(o===1?'1 offenen Punkt':o+' offene Punkte')+' ausfüllen'+nm(d),'fill',d])}
  for(const d of E){const e=ZT.ein(d.eid);if(Object.keys(e.days).length&&!e.fin&&!ZT.laeuft(e))L.push(['Arbeitsnachweis unterschreiben'+nm(d),'time',d]);else if(e.fin&&e.pdf&&!ZT.kdOk(e))L.push(['Kunden unterschreiben lassen'+nm(d),'kunde',d])}
  if(RK&&E.length&&RK.missing(t).length)L.push([RK.started(t)?'Reisekosten vervollständigen':'Reisekosten ausfüllen','rk']);
  for(const d of E)if(d.kind==='ibn'){const a=(W_.ak||{})[akKey(ZT.src(ZT.ein(d.eid)))];if(a&&!a.gps)L.push(['Standort der Anlage speichern'+nm(d),'gps',d])}
  if((t.box||[]).length)L.push(['Fotos zuordnen','box']);L.push([t.saved?'Auftrag abschließen':'Prüfen und speichern','out']);return L}
// ---------- Heute: Stempeluhr und weitere Aufträge auf der Startseite ----------
function heute(o){const b=$('heuteCard'),t=W_&&trip();if(!b)return;b.hidden=!o||!t||!t.docs.length||!t.docs.some(d=>d.eid)||o.fertig;if(b.hidden){b.innerHTML='';return}
  b.innerHTML=`<div class="mh"><b>${o.laeuft?'Uhr läuft':'Stempeluhr'}</b><button class="ghost sm" data-z="1">Alle Zeiten</button></div><p class="mut">${esc(o.name)}<br><b class="hz">${esc(o.txt)}</b></p>${o.frage?'<button class="pri" data-z="1" style="width:100%">Pause eintragen</button>':`<div class="hb">${o.btn}</div>`}${o.msg?`<div class="msg hm">${o.msg}</div>`:''}`}
$('heuteCard').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.z)return view('time');if(b.dataset.u)return ZT.zurueck();if(b.dataset.q&&ZT.tippe(b.dataset.q,b.dataset.t,b.dataset.at))view('time')};
// ---------- Laptop: Menü mit Aufträgen, Seitentitel, Tastatur und Dateien per Maus ----------
const LAP=matchMedia('(min-width:1150px) and (min-height:560px) and (hover:hover) and (pointer:fine)'),TI={time:['Zeiten','Stempeln, nachtragen und unterschreiben lassen'],mw:['Messwerte','Jede Messung geprüft, mit Linearität und Tabelle'],abl:['Archiv','Alle Einsätze, Berichte, Nachweise und Messwerte'],plan:['Planung','Einsätze, Urlaub, Gleitzeit und das ganze Jahr'],rk:['Reisekosten','Abrechnung und Belege'],out:['Abschluss','Prüfen, speichern und senden'],set:['Mehr','Angaben, Vorlagen und Sicherheit'],akte:['Anlagen und Weltkarte','Alle Standorte und Besuche']};
function lapKopf(){const nx=$('nxCard'),hc=$('heuteCard'),su=$('sideU');if(LAP.matches!==(hc.parentNode===su))LAP.matches?su.append(hc):nx.before(hc);if(!KEY||!W_)return;const v=document.body.dataset.view,h=new Date().getHours(),x=TI[v],nm=(mich().voll||'').split(' ')[0],s=document.body.classList.contains('schreib'),o=$('lapH');
  o.firstElementChild.textContent=x?x[0]:s?$('hT').textContent:(h<11?'Guten Morgen':h<18?'Guten Tag':'Guten Abend')+(nm?', '+nm:'');lapKarten();o.lastElementChild.textContent=x?x[1]:s?$('tplLine').textContent:new Date().toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long',year:'numeric'});lapSeite()}
function lapSeite(){const t=trip();if(!LAP.matches||!t)return;const L=W_.list.filter(x=>x!==t&&!x.fertig&&x.docs.length);
  $('side').innerHTML=(t.docs.length&&(document.body.dataset.view!=='fill'||document.body.classList.contains('schreib'))?`<h3>Dieser Auftrag</h3>${t.docs.map(d=>`<button data-d="${esc(d.id)}" aria-current="${d.id===S.did}">${esc(docNm(d))}<small>${d.d||0} von ${d.n||0} Punkten</small></button>`).join('')}`:'')+(L.length?`<h3 style="margin-top:14px">Weitere Aufträge</h3>${L.map(x=>`<button data-t="${esc(x.id)}">${esc(tripName(x))}</button>`).join('')}`:'')}
// Woche in Balken, nächste Einsätze, Suche und Vorschau: nur am Laptop
const PL=window.IMSPlan;let woV=0,outN=0,suS=[],suP=0;
function lapKarten(){if(!LAP.matches||!ZT)return;$('miniCard').innerHTML=PL?PL.mini():'';const n=new Date();n.setHours(12,0,0,0);n.setDate(n.getDate()-(n.getDay()+6)%7+woV*7);const K=[...Array(7)].map((_,i)=>{const d=new Date(n);d.setDate(d.getDate()+i);return d}),iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),D=Object.fromEntries(K.map(d=>[iso(d),{a:0,r:0}]));
  for(const e of ZT.alle())for(const[k,d]of ZT.daysOf(e)){const o=D[ZT.dk(k)];if(o){const c=ZT.calc(d);o.a+=c.az;o.r+=c.rz}}
  const V=Object.values(D),mx=Math.max(600,...V.map(o=>o.a+o.r)),A=V.reduce((s,o)=>s+o.a,0),R=V.reduce((s,o)=>s+o.r,0),h=iso(new Date()),f=d=>d.toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit'});
  $('wocheCard').innerHTML=`<div class="mh"><b>Stunden der Woche</b><span class="wn"><button class="ghost sm" data-w="-1" aria-label="Vorige Woche">‹</button><small>${f(K[0])} bis ${f(K[6])}</small><button class="ghost sm" data-w="1" aria-label="Nächste Woche">›</button></span></div><div class="wo" style="--z:${600/mx*100}%">${K.map(d=>{const k=iso(d),o=D[k];return`<div class="${k===h?'h':''}${ZT.holiday(k)||d.getDay()===0?' f':''}" title="${f(d)}: Arbeit ${ZT.hm(o.a)} h, Reise ${ZT.hm(o.r)} h"><em>${o.a+o.r?ZT.hm(o.a+o.r):''}</em><span><i class="r" style="height:${o.r/mx*100}%"></i><i class="a${o.a>600?' u':''}" style="height:${o.a/mx*100}%"></i></span><small>${['Mo','Di','Mi','Do','Fr','Sa','So'][(d.getDay()+6)%7]}</small></div>`}).join('')}</div><p class="gleg"><i class="a"></i>Arbeit ${ZT.hm(A)} h <i class="r"></i>Reise ${ZT.hm(R)} h</p>`}
$('wocheCard').onclick=e=>{const b=e.target.closest('[data-w]');if(b){woV+=+b.dataset.w;lapKarten()}};
$('miniCard').onclick=e=>{const b=e.target.closest('[data-pl],[data-pi]');if(!b)return;b.dataset.pi?PL.form(b.dataset.pi):view('plan')};
// Abschluss: Vorschau rechts neben der Prüfliste
async function outZeig(titel,bytes,name,box){const id=++outN,b=$(box||'outPrev');b.innerHTML=`<div class="mh"><b>${esc(titel)}</b><button class="sm" data-g="1">Groß ansehen</button></div><div class="ob2"><p class="mut">PDF wird geöffnet …</p></div>`;b.querySelector('[data-g]').onclick=()=>zeigePdf(titel,bytes,name);try{await AN.showPdf(bytes,b.querySelector('.ob2'),()=>id===outN)}catch(e){if(id===outN)b.querySelector('.ob2').innerHTML=`<p class="msg">${esc(e.message)}</p>`}}
// Reisekosten: rechts daneben steht immer die fertige Abrechnung
let rkT=0,rkH='';function rkVor(ms){clearTimeout(rkT);if(!LAP.matches||document.body.dataset.view!=='rk'||!RK)return;rkT=setTimeout(async()=>{const t=trip();if(!KEY||!t||document.body.dataset.view!=='rk')return;const b=$('rkPrev'),leer=x=>{b.innerHTML=`<div class="mh"><b>Vorschau</b></div><p class="mut">${esc(x)}</p>`};if(!tripEins(t).length)return leer('Sobald ein Arbeitsnachweis geladen ist, siehst du hier die Abrechnung.');if(!RK.started(t))return leer('Beantworte links die erste Frage. Danach siehst du hier die fertige Abrechnung.');const h=abRk(t);if(h===rkH)return;if(!rkH)leer('Die Abrechnung wird erstellt …');rkH=h;const y=(b.querySelector('.ob2')||{}).scrollTop||0;try{await saveQ;const k=RK.keys(t)[0],[x,n]=await RK.pdfOf(t,k[0]);if(rkH===h&&document.body.dataset.view==='rk'){await outZeig(n.replace(/\.pdf$/i,''),x,n,'rkPrev');const o=b.querySelector('.ob2');if(o)o.scrollTop=y}}catch(e){if(rkH===h)leer(e.message)}},ms||900)}
function outAuto(){if(!LAP.matches)return;const b=$('outDocs').querySelector(`[data-p="d,${S.did}"]`)||$('outDocs').querySelector('[data-p]');$('outPrev').innerHTML=b?'<div class="mh"><b>Vorschau</b></div><p class="mut">Das Dokument wird erstellt …</p>':'<div class="mh"><b>Vorschau</b></div><p class="mut">Sobald ein Dokument angelegt ist, siehst du es hier.</p>';if(b)setTimeout(()=>{if(KEY&&document.body.dataset.view==='out'&&b.isConnected&&!b.disabled)ansehen(b)},60)}
// Schnellsuche mit Strg+K
const suN=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function suAlle(){const L=[],p=(t,s,f)=>L.push({t,s,f,k:suN(t+' '+s)});for(const[v,n]of[['fill','Heute'],['time','Zeiten'],['plan','Planung'],['abl','Archiv'],['rk','Reisekosten'],['mw','Messwerte'],['out','Abschluss'],['akte','Anlagen und Weltkarte'],['set','Mehr']])p(n,'Seite',()=>{view(v);if(v==='fill')setFocus(false)});
  if(PL){p('Einsatz eintragen','Planung',()=>PL.form());p('Urlaub eintragen','Planung',()=>PL.formNeu('u'));p('Gleitzeit eintragen','Planung',()=>PL.formNeu('g'));p('Überstundenkonto','Planung',()=>view('plan'))}p('Sperren','Aktion',()=>$('bLock').click());
  S.points.forEach((q,i)=>{if(isDel(q))return;if(Array.isArray(q.rows))for(const r of q.rows){const n=typeof r==='string'?r:r&&(r.l||r.label||r.t);if(typeof n==='string'&&n.trim())p(n,q.label,()=>{view('fill');setFocus(true);go(i)})}p(q.label,'Punkt '+(i+1)+(q.chap&&q.chap!==q.label?' · '+q.chap:''),()=>{view('fill');setFocus(true);go(i)})});
  for(const t of W_.list)for(const d of t.docs)p(docNm(d),'Auftrag · '+tripName(t),async()=>{if(t!==trip())await openTrip(t.id);if(d.id!==S.did)await openDoc(d.id);view('fill');setFocus(true)});
  for(const[k,a]of Object.entries(W_.ak||{}))p(k.split('|').filter(Boolean).join(', '),'Anlage',()=>openAk(k));for(const x of arListe())p(x.n+(x.anl?', Anlage '+x.anl:''),'Archiv · '+arVB(x),()=>{arGeh();arAuf(x.key)});if(PL)for(const q of PL.liste())p(q.n+(q.o?', '+q.o:''),(q.k?'Ab ':'Geplant ab ')+q.v.split('-').reverse().join('.'),()=>PL.form(q.id));return L}
function suAuf(){if(!KEY||!LAP.matches||!$('dlg').hidden||!$('full').hidden)return;document.body.classList.add('sucht');$('suI').value='';suS=suAlle();suZeig();$('suI').focus()}
function suZu(){document.body.classList.remove('sucht');$('suL').innerHTML='';$('suI').value='';suS=[]}
function suTreffer(){const w=suN($('suI').value).split(/\s+/).filter(Boolean);return suS.filter(x=>w.every(q=>x.k.includes(q))).map(x=>[x,w.length&&suN(x.t).startsWith(w[0])?0:w.length&&suN(x.t).includes(w[0])?1:2]).sort((a,b)=>a[1]-b[1]).slice(0,9).map(x=>x[0])}
function suZeig(){suP=0;const L=suTreffer();$('suL').innerHTML=L.length?L.map((x,i)=>`<li><button data-i="${i}" aria-selected="${!i}"><b>${esc(x.t)}</b><small>${esc(x.s)}</small></button></li>`).join(''):'<li class="mut">Nichts gefunden.</li>'}
$('suI').oninput=suZeig;$('bSuch').onclick=suAuf;$('suche').onclick=e=>{const b=e.target.closest('[data-i]');if(b){const x=suTreffer()[+b.dataset.i];suZu();if(x)x.f()}else if(e.target===$('suche'))suZu()};
$('suI').onkeydown=e=>{const B=[...$('suL').querySelectorAll('button')];if(e.key==='Escape'){e.preventDefault();suZu()}else if(e.key==='Enter'){e.preventDefault();if(B[suP])B[suP].click()}else if(/^Arrow(Up|Down)$/.test(e.key)&&B.length){e.preventDefault();suP=(suP+(e.key==='ArrowDown'?1:B.length-1))%B.length;B.forEach((b,i)=>b.setAttribute('aria-selected',i===suP));B[suP].scrollIntoView({block:'nearest'})}e.stopPropagation()};
addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==='k'&&LAP.matches&&KEY){e.preventDefault();document.body.classList.contains('sucht')?suZu():suAuf()}});
$('side').onclick=async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.t){await openTrip(b.dataset.t);view('fill');return}if(b.dataset.d!==S.did)await openDoc(b.dataset.d);view('fill');setFocus(true)};
LAP.addEventListener('change',()=>{lapKopf();if(KEY&&W_)renderNx()});
addEventListener('keydown',e=>{if(!LAP.matches||!KEY||document.body.dataset.view!=='fill'||!document.body.classList.contains('schreib')||!$('dlg').hidden||!$('full').hidden)return;const f=/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||e.target.isContentEditable;
  if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)||!f&&e.key==='ArrowRight'&&!e.altKey){e.preventDefault();$('bNext').click()}else if(!f&&e.key==='ArrowLeft'&&!e.altKey){e.preventDefault();$('bPrev').click()}});
// Datei auf ein Ladefeld ziehen oder beim Schreiben einfach auf die Seite
{let da=null;const ziel=e=>{if(!KEY||!e.dataTransfer||![...e.dataTransfer.types].includes('Files'))return null;const l=e.target.closest&&e.target.closest('label:has(input[type=file])');if(l)return[l,l.querySelector('input')];return document.body.dataset.view==='fill'&&document.body.classList.contains('schreib')&&!$('fileBox').hidden?[$('secStep'),$('fIn')]:null},aus=()=>{if(da)da.classList.remove('auf');da=null};
  addEventListener('dragover',e=>{if(!LAP.matches)return;e.preventDefault();const z=ziel(e);if(!z){aus();e.dataTransfer.dropEffect='none';return}if(da!==z[0]){aus();da=z[0];da.classList.add('auf')}e.dataTransfer.dropEffect='copy'});
  addEventListener('dragleave',e=>{if(!e.relatedTarget)aus()});
  addEventListener('drop',e=>{if(!LAP.matches)return;e.preventDefault();const z=ziel(e);aus();if(!z||!e.dataTransfer.files.length)return;const d=new DataTransfer();for(const f of z[1].multiple?e.dataTransfer.files:[e.dataTransfer.files[0]])d.items.add(f);z[1].files=d.files;z[1].dispatchEvent(new Event('change',{bubbles:true}))})}
function renderMehrA(){lapKopf();const t=trip(),b=$('mehrA'),L=W_.list.filter(x=>x!==t&&!x.fertig&&x.docs.length);b.hidden=!L.length;b.innerHTML=L.length?`<b>Weitere offene Aufträge</b><div class="dl">${L.slice(0,4).map(x=>{const o=x.docs.reduce((a,d)=>a+Math.max(0,(d.n||0)-(d.d||0)),0);return`<button data-t="${esc(x.id)}"><span>${esc(tripName(x))}<small class="mut" style="display:block">${o?o+(o===1?' Punkt offen':' Punkte offen'):'alles ausgefüllt'}</small></span></button>`}).join('')}</div>${L.length>4?`<p class="mut">und ${L.length-4} weitere unter „Aufträge“</p>`:''}`:''}
$('mehrA').onclick=e=>{const b=e.target.closest('[data-t]');if(b)openTrip(b.dataset.t)};
// Ablauf des Auftrags als Linie, nur am Laptop
function weg(t){const E=t.docs.filter(d=>d.eid&&ZT.ein(d.eid)).map(d=>ZT.ein(d.eid)),nb=t.docs.filter(d=>d.kind!=='bereit'),of=t.docs.reduce((a,d)=>a+Math.max(0,(d.n||0)-(d.d||0)),0),z=E.length&&E.every(e=>Object.keys(e.days).length&&!ZT.laeuft(e)&&!ZT.scDue(e)&&!ZT.pauseOffen(e)),u=E.length&&E.every(e=>e.fin&&ZT.kdOk(e)),r=RK&&E.length?!RK.missing(t).length:null;
  return[['Arbeitsnachweis',!nb.length||E.length>=nb.length,nb.length&&E.length<nb.length?'fehlt':'geladen','fill'],['Zeiten',z,z?'eingetragen':'offen','time'],['Ausfüllen',!of,of?of+(of===1?' Punkt offen':' Punkte offen'):'vollständig','punkt'],['Unterschriften',u,u?'vorhanden':'offen','time'],['Reisekosten',r,r?'vollständig':'offen','rk'],['Speichern',!!t.saved,t.saved?'gespeichert':'offen','out']]}
function wegHtml(){const t=trip();if(!t||!ZT)return'';let j=0;return`<ol class="weg">${weg(t).map(([n,ok,x,v])=>`<li class="${ok?'ok':!j++?'jetzt':''}"><button data-w="${v}" aria-label="${n}: ${x}"><i>${ok?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>':''}</i><b>${n}</b><small>${x}</small></button></li>`).join('')}</ol>${(W=>{const i=W.findIndex(q=>!q[1]);return i<0?'':`<p class="wegt">Schritt ${i+1} von 6: <b>${W[i][0]}</b></p>`})(weg(t))}`}
function renderNx(){if(W_)renderMehrA();const L=naechstes(),b=$('nxCard');badges(L);renderNoch(L);b.hidden=!L.length;if(!L.length){b.innerHTML='';return}b.innerHTML=`<p class="mut">Als Nächstes</p><button class="pri" data-n="0" style="width:100%;min-height:54px;font-size:18px">${esc(L[0][0])}</button>${L.length>1?`<small>Danach: ${L.slice(1,4).map(x=>esc(x[0])).join(', ')}${L.length>4?' …':''}</small>`:''}${wegHtml()}`}
// Am Menüpunkt steht, wie viele Dinge dort fehlen
function badges(L){for(const[i,z,n]of[['zDot',['time','safe','kunde','stamp'],'Zeiten'],['rDot',['rk'],'Reise']]){const F=L.filter(x=>z.includes(x[1])),b=$(i);b.hidden=!F.length;b.textContent=F.length||'';const t=F.length?'Fehlt noch: '+F.map(x=>x[0]).join(', '):'';b.parentNode.title=t;b.parentNode.setAttribute('aria-label',n+(t?'. '+t:''))}}
// Abschluss: zuerst nur das, was bis zum Versand noch fehlt
let nochL=[];
function renderNoch(L){const b=$('noch'),t=trip();if(!b)return;nochL=L.filter(x=>x[1]!=='out'&&x[1]!=='gps');const n=nochL.length;b.className=n?'':'da';b.innerHTML=!t||!t.docs.length?'':n?`<h2>Noch ${n===1?'eine Sache':n+' Dinge'} bis zum Versand</h2><p class="mut">Tippe auf einen Punkt, um ihn zu erledigen.</p><ol>${nochL.map((x,i)=>`<li><button data-i="${i}"><span>${esc(x[0])}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></li>`).join('')}</ol>`:`<h2><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i>${t.saved?'Alles erledigt':'Bereit zum Speichern'}</h2>`}
$('noch').onclick=e=>{const b=e.target.closest('[data-i]');if(b)schritt(nochL[+b.dataset.i])};
$('nxCard').onclick=async e=>{const w=e.target.closest('[data-w]');if(w){const v=w.dataset.w;if(v==='punkt')setFocus(true);else if(v!=='fill')view(v);else{ctxOpen=true;renderCtx();reveal($('ctx'))}return}if(e.target.closest('[data-n]'))schritt(naechstes()[0])};
async function schritt(x){const[,z,d,v]=x||[];if(!z)return;if(z==='stamp'){ZT.setAct(v.e.id);view('time');ZT.nachtrag(v.e.id,v.k);return}if(z==='gps'){standort(akKey(ZT.src(ZT.ein(d.eid))));return}if(d&&d.id!==S.did)await openDoc(d.id);if(d&&d.eid&&ZT)ZT.setAct(d.eid);
  if(z==='time'||z==='rk'||z==='out')view(z);else if(z==='safe'){view('time');ZT.scOpen()}else if(z==='kunde'){view('time');ZT.kunde(d.eid)}else if(z==='load'){view('fill');setFocus(false);ctxOpen=true;renderCtx();reveal($('ctx'))}else if(z==='box'){view('fill');setFocus(false);$('boxCard').scrollIntoView({behavior:'smooth'})}else{view('fill');const j=z==='bad'?S.points.findIndex(p=>!isDel(p)&&isBad(p)):openFrom(0);if(j>=0)go(j)}}

// ---------- Große Ansicht: PDF, Unterschrift, Auswertung ----------
let fuId=0;
function closeFull(){if($('full').hidden)return;fuId++;$('full').hidden=true;$('fuIn').innerHTML='';$('fuB').innerHTML='';$('fuIn').onclick=$('fuIn').onchange=$('fuIn').oninput=null}
$('fuX').onclick=()=>closeFull();
function full(title,html,btns){fuId++;$('fuT').textContent=title;$('fuIn').innerHTML=html;$('fuIn').onclick=$('fuIn').onchange=$('fuIn').oninput=null;$('fuB').innerHTML='';for(const[l,c,fn]of btns||[]){const b=document.createElement('button');b.textContent=l;b.className=c||'';b.onclick=fn;$('fuB').append(b)}$('full').hidden=false;$('fuIn').scrollTop=0;return fuId}
async function zeigePdf(title,bytes,name,mail){const id=full(title,'<p class="mut">PDF wird geöffnet …</p>',[[mail?'Per Mail senden':'Senden oder sichern','pri',async()=>{const f=new File([bytes],name,{type:'application/pdf'});if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],...(mail||{})})}catch(e){if(e.name!=='AbortError')anchorSave(name,f)}}else anchorSave(name,f)}]]);
  try{await AN.showPdf(bytes,$('fuIn'),()=>id===fuId)}catch(e){if(id===fuId)$('fuIn').innerHTML=`<p class="msg">${esc(e.message)} Senden und Sichern geht trotzdem.</p>`}}
// Unterschriftenfeld: Linienzüge statt Bild, dadurch scharf und klein
function sigPad(c,on){const x=c.getContext('2d'),g={w:c.width,h:c.height,s:[]};let l=null;x.lineWidth=4;x.lineCap=x.lineJoin='round';x.strokeStyle='#10243a';const at=e=>{const r=c.getBoundingClientRect();return[Math.round((e.clientX-r.left)*c.width/r.width),Math.round((e.clientY-r.top)*c.height/r.height)]};
  c.onpointerdown=e=>{e.preventDefault();try{c.setPointerCapture(e.pointerId)}catch(z){}g.s.push(l=at(e));x.beginPath();x.moveTo(l[0],l[1]);x.lineTo(l[0]+.1,l[1]);x.stroke()};
  c.onpointermove=e=>{if(!l)return;e.preventDefault();const p=at(e),n=l.length;if(Math.hypot(p[0]-l[n-2],p[1]-l[n-1])<3)return;x.beginPath();x.moveTo(l[n-2],l[n-1]);x.lineTo(...p);x.stroke();l.push(...p)};c.onpointerup=c.onpointercancel=()=>{if(l){l=null;on&&on(g)}};
  g.leer=()=>{g.s=[];x.clearRect(0,0,c.width,c.height);on&&on(g)};return g}

// ---------- Fotos und Belege unterwegs: Sammelmappe ----------
$('camIn').onchange=async e=>{const fs=[...e.target.files],t=trip();e.target.value='';if(!fs.length||!t||!KEY)return;const neu=[],err=[];for(const f of fs)try{const id=uid();let b,o;if(/^image\//.test(f.type)||/\.(jpe?g|png|heic|heif|webp)$/i.test(f.name)){const j=await toJpeg(f);b=j.bytes;o={id,art:'img',w:j.w,h:j.h,name:f.name.replace(/\.[^.]+$/,'')+'.jpg'}}else{b=new Uint8Array(await f.arrayBuffer());if(String.fromCharCode(...b.slice(0,4))!=='%PDF')throw new Error('nur Bilder und PDF');o={id,art:'pdf',name:f.name}}
    await queue(()=>putB('x:'+id,b));neu.push(o)}catch(x){err.push(f.name+': '+x.message)}
  (t.box=t.box||[]).push(...neu);saveW();renderTrip();if(neu.length)await boxAsk(neu.map(x=>x.id),err.join(' '))};
async function boxZiele(){const t=trip(),L=[];for(const d of t.docs){const s=d.id===S.did?S:await loadDocState(d.id),e=d.eid&&ZT.ein(d.eid);for(const p of s.points||[])if(p.type==='img'||p.type==='mess')L.push([d.id+'|'+p.id,p.label+(t.docs.length>1?' · '+(KN[d.kind]||'Bericht')+' '+(e?ZT.src(e).anlage||e.nr:''):'')])}return L}
async function boxAsk(ids,err){const t=trip(),B=(t.box||[]).filter(f=>ids.includes(f.id)),pdf=B.some(f=>f.art==='pdf'),Z=pdf?[]:await boxZiele();if(!B.length)return;
  const v=await ask(B.length===1?'Wohin damit?':B.length+' Fotos: wohin damit?',(err?`<p class="msg">${esc(err)}</p>`:'')+`<div class="dl">${tripEins(t).length?'<button data-v="rk"><span>Beleg für die Reisekosten</span></button>':''}${Z.map(([k,l])=>`<button data-v="${esc(k)}"><span>${esc(l)}</span></button>`).join('')}</div>`,[['spaeter','Später zuordnen','pri'],['weg','Löschen']]);
  if(!v||v==='spaeter'||!KEY)return;for(const f of B){if(v==='weg'){queue(()=>kdel('x:'+f.id));continue}if(v==='rk'){RK.addBeleg(t,{id:f.id,name:f.name});continue}
    const[did,pid]=v.split('|'),b=await getB('x:'+f.id),o={id:f.id,kind:'img',name:f.name,w:f.w,h:f.h};await queue(()=>putB('f:'+f.id,b));queue(()=>kdel('x:'+f.id));
    if(did===S.did)A(pid).files.push(o);else await withDoc(did,async()=>{A(pid).files.push(o);const m=JSON.parse(JSON.stringify(S));delete m.set;await queue(()=>putJ('doc:'+did,m));const d=t.docs.find(x=>x.id===did),p=S.points.find(q=>q.id===pid);if(d&&p){const k=p.type==='img'?'pics':'mess';d[k]=(d[k]||0)+1;d.d=S.points.filter(q=>!isDel(q)&&(!q.opt||isDone(q))).filter(isDone).length}})}
  t.box=t.box.filter(f=>!ids.includes(f.id));saveMeta();saveW();renderAll()}
async function renderBox(){const t=trip(),b=$('boxCard'),B=t&&t.box||[];b.hidden=!B.length;if(!B.length){b.innerHTML='';return}
  const T=await Promise.all(B.map(async f=>{if(f.art==='pdf')return'';if(!urls[f.id]){const x=await getB('x:'+f.id).catch(()=>null);if(x)urls[f.id]=URL.createObjectURL(new Blob([x],{type:'image/jpeg'}))}return urls[f.id]||''}));if(trip()!==t||!t.box)return;
  b.innerHTML=`<div class="mh"><b>Sammelmappe</b><span class="mut">noch nicht zugeordnet</span></div><div class="box" style="margin-top:8px">${B.map((f,i)=>`<button data-b="${esc(f.id)}" aria-label="${esc(f.name)} zuordnen">${T[i]?`<img alt="" src="${esc(T[i])}">`:'PDF'}</button>`).join('')}</div>${B.length>1?'<button class="sm ghost" data-b="*" style="margin-top:8px">Alle zusammen zuordnen</button>':''}`}
$('boxCard').onclick=e=>{const b=e.target.closest('[data-b]');if(b)boxAsk(b.dataset.b==='*'?trip().box.map(f=>f.id):[b.dataset.b])};

// ---------- Textbausteine und Texte aus anderen Anlagen ----------
function renderBau(){$('bauL').innerHTML=(W_&&W_.bau||[]).map((x,i)=>`<li><span>${esc(x)}</span><button data-i="${i}" aria-label="Löschen">✕</button></li>`).join('')}
const bauNeu=t=>{t=String(t||'').trim();if(!t||!W_)return false;W_.bau=[...new Set([...(W_.bau||[]),t])];saveW();renderBau();return true};
$('bauA').onclick=()=>{if(bauNeu($('bauT').value))$('bauT').value=''};$('bauL').onclick=e=>{const b=e.target.closest('[data-i]');if(!b)return;W_.bau.splice(+b.dataset.i,1);saveW();renderBau()};
$('bIns').onclick=async()=>{const p=cur(),t=trip(),T=[],did=S.did;let h='';clearTimeout(normT);applyNorm(true);const add=(l,L)=>{if(L.length)h+=`<div class="mg">${esc(l)}</div>`+L.map(x=>{T.push(x);return`<button data-v="${T.length-1}"><span>${esc(x.length>140?x.slice(0,140)+' …':x)}</span></button>`}).join('')};
  add('Textbausteine',W_.bau||[]);for(const d of t.docs){if(d.id===S.did)continue;const m=await loadDocState(d.id),q=(m.points||[]).find(x=>x.id===p.id||x.label===p.label),x=q&&m.ans[q.id]&&m.ans[q.id].text;if(x&&x.trim()){const e=d.eid&&ZT.ein(d.eid);add('Von '+(KN[d.kind]||'Bericht')+' '+(e?ZT.src(e).anlage||e.nr:''),[x.trim()])}}
  const own=A(p.id).text.trim(),v=await ask('Text einfügen',h?`<div class="dl">${h}</div>`:'<p class="mut">Noch keine Textbausteine. Schreib einen Satz ins Feld und speichere ihn hier als Baustein.</p>',[...(own?[['neu','Diesen Text als Baustein speichern']]:[]),['x','Schließen','pri']]);
  if(!KEY||S.did!==did)return;if(v==='neu'){bauNeu(own);return}if(v==null||v==='x'||!T[+v])return;putAns(p,own?own+(/[.!?]$/.test(own)?' ':'\n')+T[+v]:T[+v]);saveMeta();renderStep();renderList()};

// ---------- Letzter Stand der Anlage, Messwertvergleich und Kurzbericht ----------
let histOn=false,altD=null; // altD: große Daten der Auswertung des offenen Dokuments
const altKey=()=>{const k=anlKey();return k?k+'|'+(S.job.kind==='wartung'?'w':'b'):''},deT=()=>today().split('-').reverse().join('.');
let fixMem=null;async function vorl(){const n=Object.keys(LIB.items).filter(k=>/^(bericht|wartung)/.test(k)).join();if(fixMem&&fixMem.n===n)return fixMem;const fix=new Set(),titel=new Set();for(const k of n.split(',').filter(Boolean)){const b=await libGet(k);if(!b)continue;const s=await AN.docxSecs(b);for(const x of AN.fixOf(s))fix.add(x);for(const q of s)if(q.h)titel.add(q.h)}return fixMem={n,fix,titel:[...titel]}}
const messRows=async()=>{const L=[];for(const p of S.points)for(const f of (S.ans[p.id]?.files||[]))if(f.kind==='data')L.push({name:f.name,rows:await getJ('f:'+f.id)});return L.filter(x=>x.rows&&x.rows.length)};
// Beim Speichern merkt sich die App je Anlage, was offen geblieben ist, und die Messwerte
async function histSave(blob){try{if(S.job.kind==='bereit'||!altKey())return;const V=await vorl(),o=AN.auswerten(await AN.docxSecs(new Uint8Array(await blob.arrayBuffer())),V.fix),k=altKey(),h={d:deT(),did:S.did,grp:AN.stichpunkte(o),mess:await messRows()};const alt=await getJ('hi:'+k);const last=alt&&alt.did===S.did?alt.vor:alt?{...alt,vor:undefined}:undefined;await queue(()=>putJ('hi:'+k,{...h,vor:last}));(W_.hist=W_.hist||{})[k]=h.d;akBesuch(h);saveW()}catch(e){}}
const altHist=async()=>{const k=altKey(),h=k?await getJ('hi:'+k):null;return h?(h.did===S.did?h.vor||null:h):null};
async function altLoad(){if(altD&&altD.did===S.did)return altD;const did=S.did,o=await getJ('al:'+did).catch(()=>null);return altD={did,name:'',d:'',grp:[],mess:[],neu:[],sel:{},einheit:'mm',tol:'0,1',notiz:'',...(o||{})}}
let altT;const altSave=()=>{const o=altD;S.alt=o.grp.length||o.mess.length?{name:o.name,d:o.d,n:o.grp.filter(g=>SELG.test(g.art)).reduce((s,g)=>s+g.p.length,0),ueb:o.ueb||0,kurve:o.mess.length&&S.alt&&S.alt.kurve||undefined}:null;clearTimeout(altT);altT=setTimeout(()=>{if(KEY)queue(()=>putJ('al:'+o.did,o))},300);saveMeta()};
let altSeen='';
function renderAltC(){renderKal();const b=$('altCard'),ok=AN&&S.points.length&&S.job.kind!=='bereit'&&!add;b.hidden=!ok;if(!ok){b.innerHTML='';return}const a=S.alt,k=altKey(),hd=W_.hist&&W_.hist[k];
  b.innerHTML=`<div class="mh"><b>Diese Anlage</b>${akTag()}</div>${LAP.matches&&a&&a.kurve?'<div class="akv">'+AN.svg(a.kurve)+'</div>':''}<p class="mut" style="margin:4px 0 8px">${a?esc([a.name,a.d].filter(Boolean).join(', '))+': '+(a.n?(a.n===1?'1 Punkt war':a.n+' Punkte waren')+' offen oder nicht gemacht.':'nichts Offenes gefunden.')+(a.ueb?' '+a.ueb+' übernommen.':''):hd?'Vom '+esc(hd)+' ist ein Stand gespeichert.':'Alten Bericht oder alte Checkliste laden. Die App zeigt, was offen war, und vergleicht die Messwerte.'}</p><div class="row"><button data-alt="1" style="flex:1 1 130px">${a?'Auswertung öffnen':'Letztes Mal auswerten'}</button><button data-gps="1" style="flex:1 1 130px">${akCur()&&akCur().gps?'Standort ansehen':'Standort speichern'}</button><button class="ghost" data-ak="1" style="flex:1 1 100%">Akte dieser Anlage</button></div>`}
$('altCard').onclick=e=>{if(e.target.closest('[data-alt]'))openAlt();else if(e.target.closest('[data-gps]')){akSync();akCur()?standort(akKey(ZT.src(ZT.ein(S.eid)))):full('Standort speichern','<p>Lade zuerst den Arbeitsnachweis. Daraus kommt der Name der Anlage.</p>')}else if(e.target.closest('[data-ak]')){akSync();akCur()?openAk(akKey(ZT.src(ZT.ein(S.eid)))):view('akte')}};
const SELG=/^(offen|nio|nb|prob)$/;
async function openAlt(msg){const o=await altLoad();if(!o.grp.length&&!o.mess.length){const h=await altHist();if(h){o.name='Dein letzter Einsatz';o.d=h.d;o.grp=h.grp.map(g=>({...g,p:g.p.map(x=>({...x,an:SELG.test(g.art)}))}));o.mess=h.mess||[];altSave()}}
  full('Letztes Mal und heute','',[['Kurzbericht nur für mich','pri',altPdf]]);drawAlt(msg);const F=$('fuIn');
  F.onclick=async e=>{const b=e.target.closest('button');if(!b)return;const D=b.dataset;if(D.st){const[g,i,v]=D.st.split(','),x=o.grp[g].p[i];x.st=x.st===v?'':v;altSave();drawAlt()}else if(D.ueb)altUeb();else if(D.neu){o.grp=[];o.mess=[];o.name='';o.d='';o.ueb=0;o.sel={};altSave();drawAlt()}};
  F.oninput=e=>{const x=e.target;if(x.id==='alN')o.notiz=x.value;else if(x.id==='alE')o.einheit=x.value.trim();else if(x.id==='alT')o.tol=x.value;else return;altSave();if(x.id!=='alN')drawVgl()};
  F.onchange=async e=>{const x=e.target,D=x.dataset;if(D.an){const[g,i]=D.an.split(',');o.grp[g].p[i].an=x.checked;altSave();$('alU').textContent=uebT();return}if(D.s){o.sel[D.s]=+x.value;if(D.s==='af'){delete o.sel.as;delete o.sel.ai}if(D.s==='nf'){delete o.sel.ns;delete o.sel.ni}altSave();drawVgl();return}
    if(x.type!=='file')return;const fs=[...x.files];x.value='';if(!fs.length)return;$('alM').textContent='Lese und werte aus …';let m='';for(const f of fs)try{await altFile(f,D.f)}catch(q){m+=f.name+': '+q.message+' '}altSave();drawAlt(m||undefined)}}
async function altFile(f,wo){const o=altD,b=new Uint8Array(await f.arrayBuffer());
  if(/\.(csv|txt|tsv|xlsx)$/i.test(f.name)){const rows=/\.xlsx$/i.test(f.name)?await parseXlsx(b.buffer):parseCsv(decodeText(b));if(!AN.spalten(rows).cols.length)throw new Error('keine Zahlen gefunden');o[wo==='neu'?'neu':'mess'].push({name:f.name,rows});const L=wo==='neu'?await neuList():o.mess;o.sel[wo==='neu'?'nf':'af']=L.length-1;for(const k of wo==='neu'?['ns','ni']:['as','ai'])delete o.sel[k];return}
  if(wo)throw new Error('Messwerte bitte als CSV, TXT oder XLSX');const pdf=/\.pdf$/i.test(f.name);if(!pdf&&!/\.(docx|dotx)$/i.test(f.name))throw new Error('Bitte Word (.docx) oder PDF laden');const V=await vorl(),s=pdf?await AN.pdfSecs(b,V.titel):await AN.docxSecs(b),r=AN.auswerten(s,V.fix);
  if(!s.some(q=>q.h))throw new Error('Das ist kein Bericht und keine Checkliste von IMS.');o.name=f.name.replace(/\.[^.]+$/,'');o.d=r.kopf.datum||'';o.kopf=r.kopf;o.fertig=r.fertig;o.leerCheck=!!r.leerCheck;o.pdf=pdf;o.keinH=pdf&&!r.wartung&&r.titel.some(t=>/schaltschränke|cubicles|messbügel|measuring frame/i.test(t));o.ueb=0;o.grp=AN.stichpunkte(r).map(g=>({...g,p:g.p.map(x=>({...x,an:SELG.test(g.art)}))}));o.mess=[...o.mess.filter(m=>!m.doc),...r.tabs.filter(t=>AN.spalten(t).cols.length).map((t,i)=>({name:'Tabelle '+(i+1)+' aus '+o.name,rows:t,doc:1}))]}
const neuList=async()=>[...(await messRows()),...altD.neu];
const uebN=()=>altD.grp.flatMap(g=>g.p).filter(x=>x.an&&x.st!=='ja').length,uebT=()=>{const n=uebN();return n?(n===1?'1 Punkt':n+' Punkte')+' in den neuen Bericht übernehmen':'Nichts ausgewählt'};
function drawAlt(msg){const o=altD,F=$('fuIn'),y=F.scrollTop,hat=o.grp.length>0,x=S.eid&&ZT.ein(S.eid)?ZT.src(ZT.ein(S.eid)):null,fremd=o.kopf&&o.kopf.kunde&&x&&x.firma&&!nrm(o.kopf.kunde).includes(nrm(x.firma).split(' ')[0]);
  F.innerHTML=`<section class="card"><h2>Was war offen?</h2>${o.name?`<p class="mut">${esc([o.name,o.d,o.kopf&&o.kopf.kunde].filter(Boolean).join(', '))}${o.fertig?'. Arbeiten abgeschlossen: '+esc(o.fertig):''}</p>`:'<p class="mut">Lade den alten Bericht oder die alte Checkliste als Word oder PDF, auf Deutsch oder Englisch.</p>'}
  ${fremd?`<p class="note">Im alten Dokument steht „${esc(o.kopf.kunde)}“, im neuen „${esc(x.firma)}“. Bitte prüfen, ob es dieselbe Anlage ist.</p>`:''}${o.keinH?'<p class="note">Die Haken der Checkliste sind in dieser PDF nicht lesbar. Texte und offene Punkte siehst du unten, für die Haken lade bitte die Word-Datei.</p>':o.pdf?'<p class="note">Aus einer PDF liest die App Haken und Zeilen weniger sicher als aus Word. Bitte kurz gegenprüfen.</p>':''}${o.leerCheck?'<p class="note">In dieser Checkliste ist kein einziger Haken gesetzt.</p>':''}${o.name&&!hat?'<p>Es steht nichts Offenes drin.</p>':''}
  <label class="drop${o.name?'':' main'}">${o.name?'Anderes Dokument laden':'Alten Bericht oder Checkliste laden'}<input type="file" data-f="" accept=".docx,.dotx,.pdf,application/pdf"></label><div class="msg" id="alM" role="status">${esc(msg||'')}</div>
  ${o.grp.map((g,i)=>`<details class="tr"${(g.zu??(g.art==='ohne'||g.art==='alt'))?'':' open'} data-gr="${i}"><summary><b>${esc(g.t)} (${g.p.length})</b></summary><ul class="sti">${g.p.map((q,j)=>`<li><label class="chk" style="margin:0"><input type="checkbox" data-an="${i},${j}"${q.an?' checked':''}><span>${esc(AN.zeile(q))}</span></label><span class="row"><button class="sm" data-st="${i},${j},ja" aria-pressed="${q.st==='ja'}" aria-label="erledigt">✓</button><button class="sm" data-st="${i},${j},nein" aria-pressed="${q.st==='nein'}" aria-label="weiter offen">✗</button></span></li>`).join('')}</ul></details>`).join('')}
  ${hat?`<p class="mut" style="margin:10px 0 8px">Angehakte Punkte kommen in den neuen Bericht. ✓ heißt inzwischen erledigt, ✗ weiter offen.</p><button class="pri" id="alU" data-ueb="1" style="width:100%"${uebN()?'':' disabled'}>${uebT()}</button><div class="msg" id="alUm" role="status">${o.ueb?o.ueb+' Punkte sind übernommen.':''}</div>`:''}</section>
  <section class="card" style="margin-top:10px" id="alV"></section>
  <section class="card" style="margin-top:10px"><h2>Meine Notizen</h2><textarea id="alN" aria-label="Meine Notizen" placeholder="Nur für dich, erscheint im Kurzbericht" style="min-height:80px">${esc(o.notiz)}</textarea><p class="mut">Der Kurzbericht liegt nicht im Auftragsordner und wird nicht mitgesendet.</p>${o.name||o.mess.length?'<button class="ghost sm" data-neu="1">Auswertung leeren</button>':''}</section>`;F.scrollTop=y;for(const d of F.querySelectorAll('[data-gr]'))d.ontoggle=()=>{o.grp[d.dataset.gr].zu=!d.open};drawVgl()}
// Offene Punkte an die passende Stelle des neuen Dokuments schreiben
function altUeb(){const um=x=>{const q=$('alUm');if(q)q.textContent=x},o=altD,L=o.grp.flatMap(g=>g.p.filter(x=>x.an&&x.st!=='ja').map(x=>(g.art==='nio'?(S.lang==='en'?'Not OK: ':'Nicht i.O.: '):g.art==='nb'?(S.lang==='en'?'Not done: ':'Nicht gemacht: '):'')+AN.zeile(x).replace(/^\s*[-–•]\s*/,''))),fd=re=>S.points.find(p=>re.test(p.label)&&p.type!=='pick'&&p.type!=='check'&&p.lay!=='m'&&!isDel(p)),p=fd(/^(offene punkte aus|open points from)/i)||fd(/restpunkte|^open points|^offene/i)||fd(/anmerkung|notes/i);
  if(!L.length)return;if(!p){um('Im neuen Dokument gibt es kein Feld für offene Punkte.');return}const kopf=(S.lang==='en'?'From last visit':'Vom letzten Einsatz')+(o.d?' ('+o.d+')':'')+':',a=A(p.id),neu=L.filter(x=>!(a.text||'').includes(x));if(!neu.length){um('Diese Punkte stehen schon unter „'+p.label+'“.');return}
  if(p.lay==='g'){const n=gN(p),R=gRows(p).filter(r=>r.some(c=>c.trim()));a.rows=[...R,...neu.map(x=>[x,...Array(n-1).fill('')])];gSave(p)}else a.text=[(a.text||'').trim(),(a.text||'').includes(kopf)?'':kopf,...neu.map(x=>'- '+x)].filter(Boolean).join('\n');
  o.ueb=(o.ueb||0)+neu.length;altSave();renderAll();um((neu.length===1?'1 Punkt steht':neu.length+' Punkte stehen')+' jetzt unter „'+p.label+'“.')}
let altV=null;
async function drawVgl(){const o=altD,id=fuId,N=await neuList(),V=$('alV');altV=null;if(!V||id!==fuId)return;const f=document.activeElement&&document.activeElement.id,s=o.sel,opt=(L,v)=>L.map((x,i)=>`<option value="${i}"${i===v?' selected':''}>${esc(x)}</option>`).join('');
  const fa=o.mess[s.af??0],fn=N[s.nf??0],Ta=fa&&AN.spalten(fa.rows),Tn=fn&&AN.spalten(fn.rows),ra=Ta&&AN.raten(Ta),rn=Tn&&AN.raten(Tn),as=s.as??(ra?ra.s:-1),ai=s.ai??(ra?ra.i:-1),ns=s.ns??(rn?rn.s:-1),ni=s.ni??(rn?rn.i:-1);let r='',err='';
  if(Tn&&Tn.cols.length)try{const soll=ns>=0&&(!Ta||as>=0);altV=AN.vergleich(Ta&&ai>=0?AN.paare(Ta,soll?as:-1,ai):[],AN.paare(Tn,soll?ns:-1,ni),soll,o.einheit,parseFloat(String(o.tol).replace(',','.')));altV.quelle=[fa&&fa.name,fn.name];{const v=x=>x.map(p=>p[0]?Math.abs(p[1]/p[0]):0).filter(Boolean).sort((a,b)=>a-b),q=soll?v(AN.paare(Tn,ns,ni)):[],m=q[q.length>>1];if(m&&(m>500||m<.002))throw new Error('Soll und Messwert haben verschiedene Einheiten (mm und µm). Werte die Datei auf der Seite „Messwerte“ aus, dort kannst du die Einheiten wählen.')}if(MW){const T=MW.lese(fn.rows),r=MW.rate(T),W=T.D.length-Tn.n;if(r.k.length>1)altV.txt.unshift('Achtung: Diese Datei hat '+r.k.length+' Messkanäle, hier ist nur „'+(Tn.cols[ni]||{}).name+'“ ausgewertet. Alle Kanäle siehst du auf der Seite „Messwerte“.');if(W>0)altV.txt.unshift('Achtung: '+(W===1?'1 Zeile ist':W+' Zeilen sind')+' nicht lesbar und nicht ausgewertet.')}if(S.alt){S.alt.kurve={rows:altV.rows,einheit:altV.einheit,tol:altV.tol};saveMeta();renderAltC()}r=AN.svg(altV)+'<ul>'+altV.txt.map(t=>`<li>${esc(t)}</li>`).join('')+'</ul>'}catch(e){err=e.message}
  const col=(T,k,v,soll)=>T&&T.cols.length?`<div><label>${soll?'Sollwert':'Messwert'}</label><select data-s="${k}">${soll?`<option value="-1"${v<0?' selected':''}>keiner</option>`:''}${opt(T.cols.map(c=>c.name),v)}</select></div>`:'';
  const teil=(t,L,k,T,a,b,ka,kb,wo)=>`<div class="mg">${t}</div>${L.length>1?`<select data-s="${k}" aria-label="${t}">${opt(L.map(x=>x.name),s[k]??0)}</select>`:L.length?`<p class="mut" style="margin:0">${esc(L[0].name)}</p>`:''}<div class="rf" style="margin-top:6px">${col(T,ka,a,true)}${col(T,kb,b)}</div><label class="drop" style="margin-top:6px">${L.length?'Andere Datei laden':'Messwerte laden (CSV, TXT, Excel)'}<input type="file" data-f="${wo}" accept=".csv,.txt,.tsv,.xlsx"></label>`;
  V.innerHTML=`<h2>Messwerte vergleichen</h2>${teil('Vorher',o.mess,'af',Ta,as,ai,'as','ai','alt')}${teil('Jetzt',N,'nf',Tn,ns,ni,'ns','ni','neu')}<div class="rf" style="margin-top:10px"><div><label for="alE">Einheit</label><input id="alE" value="${esc(o.einheit)}" maxlength="8"></div><div><label for="alT">Toleranz ± % (optional)</label><input id="alT" inputmode="decimal" value="${esc(o.tol)}"></div></div>${r?'<div style="margin-top:12px">'+r+'</div><p class="note">Prüfe kurz, ob die richtigen Spalten gewählt sind.</p>':err?`<p class="msg">${esc(err)}</p>`:''}`;
  if(f==='alE'||f==='alT'){const x=$(f);x.focus();try{x.setSelectionRange(99,99)}catch(e){}}}
async function altPdf(){const o=altD;try{const x=S.eid&&ZT.ein(S.eid)?ZT.src(ZT.ein(S.eid)):{},G=o.grp;if(!G.length&&!altV&&!o.notiz.trim()){$('alM').textContent='Lade zuerst einen alten Bericht oder Messwerte.';return}
  const b=await AN.kurzbericht({titel:[KN[S.job.kind],x.firma,x.anlage&&'Anlage '+x.anlage].filter(Boolean).join(', '),kopf:[['Einsatz',x.einsatz],['Projekt',x.projekt],['Heute',deT()]],altDatum:o.d,gruppen:G,v:altV,mess:altV?'Vorher: '+(altV.quelle[0]||'keine Datei')+'. Jetzt: '+altV.quelle[1]+'.':'',notiz:o.notiz.trim(),heute:deT()},pdfSafe);await zeigePdf('Kurzbericht nur für mich',b,safeName('Auswertung '+[x.firma,x.anlage,today()].filter(Boolean).join(' '))+'.pdf')}catch(e){const m=$('alM');if(m)m.textContent='Fehler: '+e.message}}

// ---------- Anzeige: Farben und Größe ----------
let akK=null;
function anzeige(){const t=S.set.th||'auto',g=!!S.set.gross,r=document.documentElement;r.style.colorScheme=t==='auto'?'':t;r.classList.toggle('gross',g);for(const b of $('thSeg').children)b.setAttribute('aria-pressed',b.dataset.th===t);if(akK)akK.farben();$('sGross').checked=g}
$('thSeg').onclick=e=>{const b=e.target.closest('[data-th]');if(!b)return;S.set.th=b.dataset.th;saveMeta();anzeige()};$('sGross').onchange=e=>{S.set.gross=e.target.checked;saveMeta();anzeige();fitDoc()};

// ---------- Anlagenakte ----------
// W_.ak: je Anlage {kunde,projekt,anlage,typ,ort,land,cc,pos (aus dem Ortsnamen),gps (gemessen),kal,notiz,b:[Besuche]}
const KA=window.IMSKarte;
const akKey=x=>x&&x.firma?(x.anlage||x.projekt?[x.firma,x.projekt,x.anlage]:[x.firma,x.stadt,'']).join('|'):'';
const akCur=()=>{const e=S.eid&&ZT&&ZT.ein(S.eid);return e&&W_&&W_.ak?W_.ak[akKey(ZT.src(e))]||null:null};
const akName=a=>[a.kunde,a.anlage&&'Anlage '+a.anlage].filter(Boolean).join(', ')||'Ohne Namen',akPos=a=>a.gps||a.pos||null,isoDe=d=>d?d.split('-').reverse().join('.'):'';
const akBy=p=>p.by==='gps'?'gemessen, etwa '+p.acc+' m genau':p.by==='foto'?'aus einem Foto übernommen'+(p.acc?', etwa '+p.acc+' m genau':''):'von Hand eingetragen';
function akSync(){if(!W_||!KEY||!ZT)return;const M=W_.ak=W_.ak||{},vor=JSON.stringify(M);for(const e of ZT.alle()){const x=ZT.src(e);if(!x.firma)continue;let k=akKey(x);const da=Object.keys(M).find(q=>M[q].b.some(b=>b.e===e.id));if(e.arch&&da)k=da;
    if(da&&da!==k){const b=M[da].b.find(q=>q.e===e.id);M[da].b=M[da].b.filter(q=>q!==b);if(!M[da].b.length&&!M[da].gps&&!M[da].man&&!M[da].notiz&&!M[da].kal)delete M[da];(M[k]=M[k]||{b:[]}).b.push(b)}
    const a=M[k]=M[k]||{b:[]},l=ZT.landOf(e),n=l?ZT.landName(l.n)||'':'';if(!e.arch||!a.kunde)Object.assign(a,{kunde:x.firma,projekt:x.projekt||a.projekt||'',anlage:x.anlage||a.anlage||'',typ:x.typ||a.typ||''});if(x.stadt&&x.stadt!==a.ort){a.ort=x.stadt;delete a.pos;delete a.px}if(n&&n!==a.land){a.land=n;a.cc=ZT.landCode(n);delete a.px}
    const D=Object.keys(e.days).map(ZT.dk).sort();let b=a.b.find(q=>q.e===e.id);if(!b)a.b.push(b={e:e.id});const d=W_.list.flatMap(t=>t.docs).filter(q=>q.eid===e.id).map(q=>KN[q.kind]).filter(Boolean);Object.assign(b,{nr:x.einsatz||e.nr||b.nr||'',von:D[0]||b.von||'',bis:D[D.length-1]||b.bis||''});if(d.length)b.art=[...new Set(d)].join(', ');a.b.sort((p,q)=>(q.bis||'9').localeCompare(p.bis||'9'))}
  if(JSON.stringify(M)!==vor)saveW();akOrte()}
// Orte ohne gemessenen Standort aus dem Ortsverzeichnis ergänzen
let akO=null;const akOrte=()=>akO||(akO=(async()=>{try{for(const a of Object.values(W_.ak||{})){if(a.pos||a.gps||a.px||!a.ort)continue;const f=(await KA.finde(a.ort,a.cc||'',5)),q=f[0];if(!W_)return;if(q&&(a.cc||f.every(x=>x.cc===q.cc))){a.pos={lat:q.lat,lon:q.lon}}else a.px=1;saveW()}if(document.body.dataset.view==='akte')akDraw()}catch(e){}finally{akO=null}})());
function akBesuch(h){akSync();const a=akCur(),b=a&&a.b.find(q=>q.e===S.eid);if(!b)return;const art=S.job.kind==='wartung'?'w':'b';b.off={...(b.off||{}),[art]:h.grp.filter(g=>SELG.test(g.art)).flatMap(g=>g.p.map(x=>(g.art==='nio'?'Nicht i.O.: ':g.art==='nb'?'Nicht gemacht: ':'')+AN.zeile(x))).slice(0,60)};
  const M=[];for(const m of h.mess)try{const T=AN.spalten(m.rows),r=AN.raten(T);if(r.s<0||r.i<0)continue;const l=AN.linear(AN.paare(T,r.s,r.i));if(l&&l.nlp!=null)M.push({n:m.name,nl:l.nlp,mx:l.max.p,b:l.b,a:l.a,k:l.n})}catch(e){}if(M.length)b.mess=M}
const kalAm=a=>{if(!a.kal||!a.kal.d)return null;const[y,m,d]=a.kal.d.split('-').map(Number),t=new Date(y,m-1+(+a.kal.m||12),1);t.setDate(Math.min(d,new Date(t.getFullYear(),t.getMonth()+1,0).getDate()));return t},kalTage=a=>{const t=kalAm(a);return t?Math.round((t-new Date(new Date().toDateString()))/864e5):null};
const kalTxt=n=>n<0?'Kalibrierung überfällig seit '+(-n)+(n===-1?' Tag':' Tagen'):n===0?'Kalibrierung heute fällig':'Kalibrierung fällig in '+n+(n===1?' Tag':' Tagen');
function akTag(){const a=akCur();if(!a)return'';const n=kalTage(a);return n!=null&&n<=30?`<span class="tags"><em class="no">${kalTxt(n)}</em></span>`:a.gps?'<span class="tags"><em class="ok">Standort gespeichert</em></span>':''}
function renderKal(){const b=$('kalCard'),L=Object.entries(W_&&W_.ak||{}).map(([k,a])=>[k,a,kalTage(a)]).filter(x=>x[2]!=null&&x[2]<=30).sort((p,q)=>p[2]-q[2]);b.hidden=!L.length;b.innerHTML=L.length?`<b>Kalibrierung fällig</b><div class="dl">${L.slice(0,4).map(([k,a,n])=>`<button class="${n<0?'r':'y'}" data-k="${esc(k)}"><span>${esc(akName(a))}<small class="mut" style="display:block">${kalTxt(n)}</small></span></button>`).join('')}</div>`:''}
$('kalCard').onclick=e=>{const b=e.target.closest('[data-k]');if(b)openAk(b.dataset.k)};
function akShow(){akSync();if(!akK)akK=KA.karte($('akMap'),{onPin:p=>p.length===1?openAk(p[0].k):akMehr(p),onLand:L=>{const n=$('akLn');if(n){n.textContent=L.length;n.nextElementSibling.textContent=L.length===1?'Land':'Länder'}},onErr:e=>$('akM').textContent=e.message});akDraw(true)}
function akHide(){if(akK){akK.ende();akK=null}}
const akMehr=async p=>{const v=await ask(p.length+' Anlagen hier','<div class="dl">'+p.map((q,i)=>`<button data-v="${i}"><span>${esc(q.t)}</span></button>`).join('')+'</div>',[['x','Schließen','pri']]);if(v!=null&&v!=='x')openAk(p[+v].k)};
function akDraw(neu){if(!W_)return;const M=Object.entries(W_.ak||{}),q=$('akS').value.trim().toLowerCase(),P=M.filter(([,a])=>akPos(a)).map(([k,a])=>({k,lat:akPos(a).lat,lon:akPos(a).lon,t:akName(a),gps:!!a.gps,plan:!a.man&&!a.b.some(b=>b.von)}));
  const nE=M.reduce((s,x)=>s+x[1].b.filter(b=>b.von||x[1].man).length,0);$('akStat').innerHTML=`<div><b>${M.length}</b><span>${M.length===1?'Anlage':'Anlagen'}</span></div><div><b id="akLn">0</b><span>Länder</span></div><div><b>${nE}</b><span>${nE===1?'Einsatz':'Einsätze'}</span></div>`;if(akK){akK.setz(P);if(neu)setTimeout(()=>akK&&akK.alle(),60)}
  const L=M.filter(([,a])=>!q||[a.kunde,a.anlage,a.ort,a.land,a.projekt,a.typ,...a.b.map(b=>b.nr)].join(' ').toLowerCase().includes(q)).sort((x,y)=>((y[1].b[0]||{}).bis||'').localeCompare((x[1].b[0]||{}).bis||''));
  $('akL').innerHTML=L.map(([k,a])=>{const b=a.b[0]||{},n=kalTage(a);return`<li><button data-k="${esc(k)}"><span class="akI" data-i="${esc(k)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h13v3H7v10h10v3H4zM9 12h13M13 7v10"/></svg></span><span><b>${esc(akName(a))}</b><br><span class="s">${esc([[a.ort,a.land].filter(Boolean).join(', '),b.bis?'zuletzt '+isoDe(b.bis):a.man?'Datum nicht eingetragen':'geplant',!akPos(a)?'Ort nicht gefunden':''].filter(Boolean).join(' · '))}</span></span>${akZ(a,n)}</button></li>`}).join('')||`<li class="mut" style="padding:12px 0">${q?'Nichts gefunden.':'Noch keine Anlagen. Sie kommen mit dem ersten Arbeitsnachweis von selbst dazu.'}</li>`;akFotos(L)}
// Zustand der Anlage: Kalibrierfrist, dann offene Punkte vom letzten Besuch
function akZ(a,n){const l=a.b.find(b=>b.off),o=l?Object.values(l.off).flat().length:0;return n!=null&&n<0?'<span class="akz b">Kalibrierung überfällig</span>':n!=null&&n<=30?`<span class="akz w">Kalibrierung in ${n===1?'1 Tag':n+' Tagen'}</span>`:o?`<span class="akz w">${o===1?'1 Punkt':o+' Punkte'} offen</span>`:l?'<span class="akz">nichts offen</span>':''}
async function akFotos(L){const A=arListe(),W=L.slice(0,30).map(([k,a])=>[k,A.filter(x=>x.D.length&&x.anl&&x.anl===a.anlage&&vKd(x.n,a.kunde))]).filter(x=>x[1].length);await arCover(W.flatMap(x=>x[1].slice(0,2)));if(!KEY)return;for(const[k,X]of W){const u=X.map(x=>AR.cov[x.key]).find(Boolean),e=u&&[...$('akL').querySelectorAll('[data-i]')].find(e=>e.dataset.i===k);if(e){e.style.backgroundImage=`url(${u})`;e.classList.add('foto')}}}
$('akGo').onclick=()=>view('akte');$('plGo').onclick=()=>view('plan');$('plBack').onclick=()=>view('set');$('akBack').onclick=()=>view('set');$('kPlus').onclick=()=>akK&&akK.zoom(2);$('kMin').onclick=()=>akK&&akK.zoom(.5);$('kAll').onclick=()=>akK&&akK.alle();$('akS').oninput=()=>akDraw();$('akL').onclick=e=>{const b=e.target.closest('[data-k]');if(b)openAk(b.dataset.k)};
const akSave=()=>{saveW();if(document.body.dataset.view==='akte')akDraw();else if(W_)renderAltC()};
// Kleine Excel-Datei: erste Zeile fett, Zahlen als Zahlen
async function miniX(rows,w,fett){const M='http://schemas.openxmlformats.org/',X='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',ct='application/vnd.openxmlformats-officedocument.spreadsheetml.',z=new JSZip(),col=i=>(i>25?String.fromCharCode(64+Math.floor(i/26)):'')+String.fromCharCode(65+i%26);zipTime();
  z.file('[Content_Types].xml',X+`<Types xmlns="${M}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${ct}worksheet+xml"/></Types>`);z.file('_rels/.rels',X+`<Relationships xmlns="${M}package/2006/relationships"><Relationship Id="rId1" Type="${M}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  z.file('xl/workbook.xml',X+`<workbook xmlns="${M}spreadsheetml/2006/main" xmlns:r="${M}officeDocument/2006/relationships"><sheets><sheet name="Koordinaten" sheetId="1" r:id="rId1"/></sheets></workbook>`);z.file('xl/_rels/workbook.xml.rels',X+`<Relationships xmlns="${M}package/2006/relationships"><Relationship Id="rId1" Type="${M}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${M}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  z.file('xl/styles.xml',X+`<styleSheet xmlns="${M}spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.000000"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf fontId="0" xfId="0"/><xf fontId="1" xfId="0" applyFont="1"/><xf fontId="0" numFmtId="164" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Standard" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
  z.file('xl/worksheets/sheet1.xml',X+`<worksheet xmlns="${M}spreadsheetml/2006/main"><cols>${w.map((x,i)=>`<col min="${i+1}" max="${i+1}" width="${x}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((q,i)=>`<row r="${i+1}">${q.map((v,j)=>{const st=(fett==='spalte'?j===0:i===0)?1:typeof v==='number'&&!Number.isInteger(v)?2:0,at=`r="${col(j)}${i+1}" s="${st}"`;return v===''||v==null?'':typeof v==='number'?`<c ${at}><v>${v}</v></c>`:`<c ${at} t="inlineStr"><is><t xml:space="preserve">${xe(v)}</t></is></c>`}).join('')}</row>`).join('')}</sheetData></worksheet>`);return z.generateAsync({type:'blob',compression:'DEFLATE',mimeType:ct+'sheet'})}
// Datei „Koordinaten <Projekt> <Anlage>“ für den Auftragsordner, sobald der Standort gemessen oder eingetragen ist
async function koordDatei(eid){akSync();const e=ZT.ein(eid),x=e&&ZT.src(e),a=x&&(W_.ak||{})[akKey(x)],p=a&&a.gps;if(!p)return null;const R=[['Name der Anlage',p.name||akName(a)],['Kunde',x.firma],['Anlagennummer',x.anlage],['Projektnummer',x.projekt],['Anlagentyp',x.typ],['Adresse',[x.strasse,x.ort].filter(Boolean).join(', ')],['Land',a.land],['Standortkoordinaten',p.lat.toFixed(6)+', '+p.lon.toFixed(6)],['Breitengrad',p.lat],['Längengrad',p.lon],['Genauigkeit',akBy(p)],['Gespeichert am',isoDe(p.d)],['Einsatz',x.einsatz]].filter(r=>r[1]!==''&&r[1]!=null);
  return{dir:'',name:safeName('Koordinaten '+[x.projekt,x.anlage].filter(Boolean).join(' '))+'.xlsx',data:await miniX(R,[24,60],'spalte')}}
$('akCsv').onclick=()=>{const M=Object.values(W_.ak||{});if(!M.length){$('akM').textContent='Es gibt noch keine Anlagen.';return}const R=[['Kunde','Anlage','Projekt','Anlagentyp','Ort','Land','Breitengrad','Längengrad','Koordinaten','Genauigkeit (m)','Herkunft','Gemessen am','Letzter Einsatz','Einsätze','Kalibrierung fällig','Notiz'],...M.map(a=>{const p=akPos(a);return[a.gps&&a.gps.name||a.kunde,a.anlage,a.projekt,a.typ,a.ort,a.land,p?p.lat:'',p?p.lon:'',p?p.lat.toFixed(6)+', '+p.lon.toFixed(6):'',a.gps&&a.gps.acc||'',a.gps?({gps:'gemessen',foto:'aus Foto'}[a.gps.by]||'von Hand'):p?'nur Ortsmitte':'fehlt',a.gps?isoDe(a.gps.d):'',isoDe((a.b[0]||{}).bis),a.b.length,kalAm(a)?kalAm(a).toLocaleDateString('de-DE'):'',a.notiz||'']})];miniX(R,[34,12,12,20,20,16,14,14,26,14,14,14,14,10,18,40]).then(b=>{download('Standortkoordinaten alle Anlagen '+today()+'.xlsx',b);$('akM').textContent=(M.length===1?'1 Anlage':M.length+' Anlagen')+' gespeichert.'})};
// Verlauf von Linearitätsfehler und größter Abweichung über die Besuche
function akVerlauf(a){const P=a.b.filter(b=>b.mess&&b.bis).map(b=>({d:b.bis,nl:b.mess[0].nl,mx:Math.abs(b.mess[0].mx??0)})).sort((x,y)=>x.d.localeCompare(y.d));if(!P.length)return'<p class="mut">Noch keine Messwerte mit Soll und Ist gespeichert.</p>';const mx=Math.max(...P.flatMap(p=>[p.nl,p.mx]),.001)*1.15,X=i=>P.length===1?180:44+i/(P.length-1)*280,Y=v=>140-v/mx*125,li=(k,c)=>`<path d="M${P.map((p,i)=>X(i).toFixed(1)+' '+Y(p[k]).toFixed(1)).join('L')}" fill="none" stroke="${c}" stroke-width="2"/>`+P.map((p,i)=>`<circle cx="${X(i).toFixed(1)}" cy="${Y(p[k]).toFixed(1)}" r="3.5" fill="${c}"/>`).join('');
  const f=P[0],l=P[P.length-1],dr=l.nl-f.nl;return`<svg viewBox="0 0 340 170" class="kurve" role="img" aria-label="Verlauf der Messgenauigkeit"><line x1="38" x2="330" y1="140" y2="140" class="k0"/><text x="34" y="${Y(mx/1.15)+4}" text-anchor="end">${esc(AN.f(mx/1.15,2))}</text><text x="34" y="144" text-anchor="end">0</text>${li('mx','#d9730d')}${li('nl','#0a65ab')}${P.map((p,i)=>i===0||i===P.length-1?`<text x="${X(i)}" y="160" text-anchor="${P.length===1?'middle':i?'end':'start'}">${isoDe(p.d)}</text>`:'').join('')}</svg><p class="mut kl"><i style="background:#0a65ab"></i>Linearitätsfehler <i style="background:#d9730d"></i>größte Abweichung, beides in %.</p>${P.length>1?`<p>${Math.abs(dr)<=Math.max(.01,f.nl*.1)?'Die Linearität ist seit '+isoDe(f.d)+' praktisch gleich geblieben.':'Seit '+isoDe(f.d)+' ist der Linearitätsfehler um '+AN.f(Math.abs(dr),3)+' Prozentpunkte '+(dr>0?'gestiegen.':'gesunken.')}</p>`:''}<p class="mut">Spalten automatisch erkannt. Bitte bei Auffälligkeiten in der Auswertung nachsehen.</p>`}
function openAk(k){const a=(W_.ak||{})[k];if(!a)return;const p=akPos(a),n=kalTage(a),off=a.b.find(b=>b.off&&Object.values(b.off).some(x=>x.length)),lz=a.b.find(b=>b.off),O=lz?Object.values(lz.off).flat():[];
  full(akName(a),`<div class="akd"><section class="card"><dl>${[['Kunde',a.kunde],['Anlage',a.anlage],['Typ',a.typ],['Projekt',a.projekt],['Ort',[a.ort,a.land].filter(Boolean).join(', ')]].filter(x=>x[1]).map(([t,v])=>`<dt>${t}</dt><dd>${esc(v)}</dd>`).join('')}</dl></section>
  <section class="card" style="margin-top:10px"><h2>Standort</h2>${a.gps?`<p><b>${a.gps.lat.toFixed(6)}, ${a.gps.lon.toFixed(6)}</b><br><span class="mut">${esc(a.gps.name||'')}${esc(', '+akBy(a.gps)+', gespeichert am '+isoDe(a.gps.d))}</span></p>`:`<p class="mut">${p?'Bisher nur die Mitte von '+esc(a.ort)+'. Miss den Standort, wenn du an der Anlage bist.':'Der Ort wurde nicht gefunden. Miss den Standort oder trag Koordinaten ein.'}</p>`}<div class="row"><button class="${a.gps?'':'pri'}" data-q="gps" style="flex:1 1 150px">${a.gps?'Standort ändern':'Standort speichern'}</button>${p?'<button class="ghost" data-q="map" style="flex:1 1 150px">In Karten-App öffnen</button>':''}</div>${p?'<p class="mut" style="margin-top:6px">Die Karten-App bekommt dabei die Koordinaten.</p>':''}</section>
  <section class="card" style="margin-top:10px"><h2>Kalibrierung</h2>${n!=null?`<p class="${n<=30?'note':''}">${kalTxt(n)} (${kalAm(a).toLocaleDateString('de-DE')})</p>`:''}<div class="rf"><div><label for="kaD">Zuletzt am</label><input id="kaD" type="date" value="${esc(a.kal&&a.kal.d||'')}"></div><div><label for="kaM">Alle … Monate</label><input id="kaM" type="number" min="1" max="120" inputmode="numeric" value="${esc(a.kal&&a.kal.m||12)}"></div></div></section>
  <section class="card" style="margin-top:10px"><h2>Offen beim letzten Mal</h2>${lz?(O.length?'<ul>'+O.map(x=>`<li>${esc(x)}</li>`).join('')+'</ul>':'<p>Nichts offen.</p>')+`<p class="mut">Stand vom ${isoDe(lz.bis)||'letzten Speichern'}</p>`:'<p class="mut">Wird beim Speichern eines Auftrags gemerkt.</p>'}</section>
  <section class="card" style="margin-top:10px"><h2>Messverlauf</h2>${akVerlauf(a)}</section>
  <section class="card" style="margin-top:10px"><h2>Einsätze (${a.b.length})</h2>${a.b.map(b=>`<div class="bes"><b>${b.von?isoDe(b.von)+(b.bis!==b.von?' bis '+isoDe(b.bis):''):'Noch keine Zeiten'}</b><span class="mut">${esc([b.art,b.nr&&'Einsatz '+b.nr].filter(Boolean).join(', '))}</span></div>`).join('')||'<p class="mut">Keine.</p>'}</section>
  <section class="card" style="margin-top:10px"><h2>Notizen</h2><textarea id="kaN" aria-label="Notizen" placeholder="Zufahrt, Ansprechpartner, Besonderheiten" style="min-height:80px">${esc(a.notiz||'')}</textarea><button class="ghost sm" data-q="weg" style="margin-top:10px">Anlage aus der Akte löschen</button></section></div>`,[]);
  const F=$('fuIn');F.oninput=F.onchange=e=>{const x=e.target;if(x.id==='kaN')a.notiz=x.value;else if(x.id==='kaD'||x.id==='kaM'){const m=Math.max(1,Math.min(120,+$('kaM').value||12));a.kal=$('kaD').value?{d:$('kaD').value,m}:null;if(e.type==='change'&&x.id==='kaD'){akSave();renderKal();return openAk(k)}}else return;akSave();renderKal()};
  F.onclick=async e=>{const q=e.target.closest('[data-q]');if(!q)return;const v=q.dataset.q;if(v==='gps')standort(k,true);else if(v==='map')window.open((isIOS?'https://maps.apple.com/?q='+encodeURIComponent(akName(a))+'&ll=':'https://www.google.com/maps/search/?api=1&query=')+p.lat+','+p.lon,'_blank','noopener,noreferrer');else if(v==='weg'){if(await ask('Anlage löschen?',`<p><b>${esc(akName(a))}</b></p><p class="mut">Standort, Kalibrierung, Notizen und Besuche dieser Anlage werden aus der Akte entfernt. Aufträge bleiben.${a.gps?' <b>Auch die Nadel auf der Weltkarte ist dann weg.</b>':''}${a.b.some(b=>ZT.alle().some(z=>z.id===b.e))?' Solange ein Arbeitsnachweis dazu in der App ist, legt sie die Anlage ohne diese Angaben wieder an.':''}</p>`,[['nein','Behalten','pri'],['ja','Löschen']])==='ja'&&KEY){delete W_.ak[k];for(const z of['w','b']){queue(()=>kdel('hi:'+k+'|'+z));if(W_.hist)delete W_.hist[k+'|'+z]}closeFull();akSave();akSync()}}}}
// Standort an der Anlage messen; der Name kommt aus dem Arbeitsnachweis
let akG=null;
function standort(k,zur){const a=(W_.ak||{})[k];if(!a)return;let m=a.gps?{...a.gps}:null,ausF=false;const nm=a.gps&&a.gps.name||[a.kunde,a.anlage&&'Anlage '+a.anlage,a.typ].filter(Boolean).join(', '),st=()=>{const b=$('gpS');if(b)b.innerHTML=m?`<b style="font-size:18px">${m.lat.toFixed(6)}, ${m.lon.toFixed(6)}</b><br>${akBy(m)+(m.by==='gps'&&m.acc>50?'. Das ist ungenau, geh wenn möglich ans Fenster oder vor die Halle und miss noch einmal.':'')}`:'Noch nicht gemessen.'};
  const id=full('Standort der Anlage',`<label for="gpN">Name</label><input id="gpN" value="${esc(nm)}"><section class="card" style="margin:12px 0"><p id="gpS" role="status"></p><button class="pri" id="gpB" style="width:100%;min-height:52px">Standort jetzt messen</button><div class="msg" id="gpM" role="status"></div></section><label class="drop" style="margin-bottom:12px">Aus einem Foto übernehmen<input type="file" id="gpF" accept="image/*"></label><label for="gpK">Oder Koordinaten einfügen</label><input id="gpK" placeholder="51.326100, 6.970500" autocomplete="off" autocorrect="off" spellcheck="false"><details class="more" id="gpH" style="margin-top:10px"><summary>Messen klappt nicht?</summary>${isIOS?'<p><b>Schnellster Weg:</b> Öffne die App „Kompass“. Unten stehen die Koordinaten. Halte den Finger darauf, tippe auf „Kopieren“ und füge sie oben ein.</p><p>Oder in „Karten“: Finger auf die Anlage halten, nach oben wischen und die Koordinaten kopieren.</p><p><b>Freigabe prüfen:</b> iPhone-Einstellungen, Datenschutz &amp; Sicherheit, Ortungsdienste. Bei „Safari-Websites“ „Beim Verwenden der App“ und „Genauer Standort“ einschalten.</p><p><b>Wurde einmal „Nicht erlauben“ gewählt:</b> Einstellungen, Apps, Safari, Standort. Steht dort ${esc(location.hostname)}, stell es auf „Erlauben“, bei „Andere Websites“ auf „Fragen“. Danach die App ganz schließen und neu öffnen.</p>':'<p><b>Schnellster Weg:</b> In Google Maps den Finger auf die Anlage halten. Oben im Suchfeld stehen die Koordinaten. Kopieren und oben einfügen.</p><p><b>Freigabe prüfen:</b> In den Einstellungen bei Chrome oder der App unter „Berechtigungen“ den Standort erlauben.</p>'}</details><p class="mut" style="margin-top:12px">Die Koordinaten liegen nur verschlüsselt in der App. Zum Messen nutzt dein Handy GPS und je nach Einstellung WLAN- und Mobilfunkdaten.</p>`,
  [['Abbrechen','',()=>{if(akG)akG.stop();zur?openAk(k):closeFull()}],['Speichern','pri',()=>{const t=$('gpK').value.trim();if(t){const q=KA.koord(t);if(!q){$('gpM').textContent='Die Koordinaten habe ich nicht verstanden. Schreib sie zum Beispiel so: 51.326100, 6.970500';return}m={...q,by:'hand'}}if(!m){$('gpM').textContent='Miss zuerst den Standort oder trag Koordinaten ein.';return}if(akG)akG.stop();a.gps={...m,d:today(),name:$('gpN').value.trim()||nm};akSave();renderNx();zur?openAk(k):closeFull()}]]);st();
  $('gpF').onchange=async e=>{const f=e.target.files[0],M=$('gpM');e.target.value='';if(!f)return;M.textContent='Lese Foto …';const q=await KA.fotoOrt(f);if(id!==fuId)return;if(!q){M.textContent='In diesem Foto steht kein Standort. Nimm ein Foto, das du mit der Kamera-App des Handys gemacht hast, und lass bei der Auswahl unter „Optionen“ den Standort eingeschaltet.';return}ausF=true;if(akG)akG.stop();$('gpK').value='';m={lat:q.lat,lon:q.lon,acc:q.acc,by:'foto'};st();M.textContent='Aus dem Foto'+(q.d?' vom '+isoDe(q.d):'')+' gelesen. Tippe auf „Speichern“.'};
  $('gpB').onclick=async()=>{const b=$('gpB'),M=$('gpM');b.disabled=true;ausF=false;$('gpK').value='';M.textContent='Messe … bleib kurz stehen.';akG=KA.messen(q=>{if(id!==fuId||ausF)return;m={...q,by:'gps'};st()});try{const q=await akG.p;W_.geo=1;if(id===fuId&&!ausF){m={...q,by:'gps'};st();M.textContent='Fertig gemessen. Tippe auf „Speichern“.'}}catch(e){if(id===fuId){if(ausF){akG=null;b.disabled=false;return}M.innerHTML=esc(e.message)+(e.info?`<span class="mut" style="display:block;font-weight:400;margin-top:4px">Technik: ${esc(e.info)}</span>`:'');$('gpH').open=true;if(e.nein)$('gpH').scrollIntoView({behavior:'smooth',block:'center'})}}akG=null;if(id===fuId){b.disabled=false;b.textContent='Noch einmal messen'}};if(!m)$('gpB').click()}
// Standort ohne Zutun: beim Stempeln der Ankunft (wenn Messen auf diesem Handy schon einmal ging) und aus frischen Fotos für den Bericht
const setGps=(a,q,by)=>{a.gps={lat:q.lat,lon:q.lon,acc:q.acc,by,d:today(),name:[a.kunde,a.anlage&&'Anlage '+a.anlage,a.typ].filter(Boolean).join(', ')};akSave();renderNx()};
async function ankunft(eid){akSync();const e=ZT.ein(eid),a=e&&(W_.ak||{})[akKey(ZT.src(e))];if(!a||a.gps||!W_.geo||akG)return'';try{const q=await KA.messen(null,20).p;if(!KEY||a.gps||q.acc>100||a.pos&&KA.km(q,a.pos)>60)return'';setGps(a,q,'gps');return'Standort der Anlage gespeichert.'}catch(x){return''}}
async function ausFoto(f){akSync();const a=akCur();if(!a||a.gps)return'';const q=await KA.fotoOrt(f);if(!q||!KEY||a.gps||!q.d||Math.abs(new Date(today())-new Date(q.d))>2*864e5||a.pos&&KA.km(q,a.pos)>60)return'';setGps(a,q,'foto');return' Standort der Anlage aus dem Foto übernommen.'}
// Frühere Einsätze, die nie in der App waren
$('akNeu').onclick=()=>{let w=null,t0;full('Früheren Einsatz eintragen','<label for="nwK">Kunde oder Name</label><input id="nwK" autocapitalize="words"><label for="nwA" style="margin-top:10px">Anlage (optional)</label><input id="nwA"><label for="nwO" style="margin-top:10px">Ort</label><input id="nwO" autocapitalize="words" autocomplete="off" placeholder="Ort eintippen und auswählen"><div class="opts" id="nwL"></div><label for="nwD">Wann (optional)</label><input id="nwD" type="date"><div class="msg" id="nwM" role="status"></div>',[['Abbrechen','',()=>closeFull()],['Eintragen','pri',()=>{const n=$('nwK').value.trim(),m=$('nwM');if(!n){m.textContent='Bitte einen Namen eintragen.';return}if(!w){m.textContent='Bitte einen Ort aus der Liste auswählen.';return}const x={firma:n,projekt:'',anlage:$('nwA').value.trim(),stadt:w.n},k=akKey(x),d=$('nwD').value,M=W_.ak=W_.ak||{},a=M[k]=M[k]||{kunde:n,projekt:'',anlage:x.anlage,typ:'',ort:w.n,land:ZT.landName(w.cc),cc:w.cc,b:[]};a.man=1;a.pos=a.pos||{lat:w.lat,lon:w.lon};a.b.push({e:'m'+uid(),nr:'',von:d,bis:d,art:'von Hand eingetragen'});a.b.sort((p,q)=>(q.bis||'').localeCompare(p.bis||''));saveW();closeFull();akDraw(true)}]]);
  $('nwO').oninput=()=>{w=null;clearTimeout(t0);t0=setTimeout(async()=>{const q=$('nwO');if(!q)return;const v=q.value.trim(),L=v.length>1?await KA.finde(v,'',8).catch(()=>[]):[];if(!$('nwL')||$('nwO').value.trim()!==v)return;$('nwL').innerHTML=L.map((o,i)=>`<button data-i="${i}">${esc(o.n)}, ${esc(ZT.landName(o.cc))}</button>`).join('')||(v.length>1?'<p class="mut">Kein Ort gefunden. Versuch den englischen Namen oder den nächsten größeren Ort.</p>':'');$('nwL').onclick=e=>{const b=e.target.closest('[data-i]');if(!b)return;w=L[+b.dataset.i];$('nwO').value=w.n;$('nwL').innerHTML=`<p class="mut">Ausgewählt: ${esc(w.n)}, ${esc(ZT.landName(w.cc))}</p>`}},250)}};

// ---------- Fotos markieren: Pfeil, Kreis, Freihand ----------
async function markieren(f){if(!f||f.kind!=='img')return;const roh=await getB('f:'+f.id),alt=f.mk?await getB('fo:'+f.id):null;if(!roh)return;const bmp=await createImageBitmap(new Blob([roh],{type:'image/jpeg'})),p0=cur(),L=[];let art='pfeil',far='#e3260b',l=null;const did=S.did;
  full('Foto markieren',`<div class="tl"><button data-a="pfeil">Pfeil</button><button data-a="kreis">Kreis</button><button data-a="frei">Stift</button>${['#e3260b','#ffd21f','#19b34a'].map((c,i)=>`<button class="fa" data-c="${c}" aria-label="${['Rot','Gelb','Grün'][i]}"><i style="background:${c}"></i></button>`).join('')}<button data-z="1" class="ghost">Zurück</button></div><canvas id="mkC" width="${bmp.width}" height="${bmp.height}" style="width:100%"></canvas>${alt?'<button class="ghost sm" data-o="1" style="margin-top:8px">Original wiederherstellen</button>':''}`,[['Abbrechen','',()=>closeFull()],['Speichern','pri',async()=>{if(!L.length)return closeFull();const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.88));if(!KEY||S.did!==did)return;await sichern(new Uint8Array(await b.arrayBuffer()),true)}]]);
  const c=$('mkC'),g=c.getContext('2d'),B=Math.max(5,Math.round(Math.max(bmp.width,bmp.height)/150)),sichern=async(b,m)=>{if(m&&!f.mk)await queue(()=>putB('fo:'+f.id,roh));await queue(()=>putB('f:'+f.id,b));if(m)f.mk=1;else{delete f.mk;queue(()=>kdel('fo:'+f.id))}if(urls[f.id]){URL.revokeObjectURL(urls[f.id]);delete urls[f.id]}saveMeta();closeFull();renderStep();schedPrev()};
  const linie=(q,w,co)=>{g.lineWidth=w;g.strokeStyle=co;g.lineCap=g.lineJoin='round';g.beginPath();const[a,b,x,y]=[q.p[0],q.p[1],q.p[q.p.length-2],q.p[q.p.length-1]];if(q.a==='kreis')g.ellipse((a+x)/2,(b+y)/2,Math.max(2,Math.abs(x-a)/2),Math.max(2,Math.abs(y-b)/2),0,0,7);else if(q.a==='pfeil'){const h=Math.atan2(y-b,x-a),s=B*5;g.moveTo(a,b);g.lineTo(x,y);g.moveTo(x-s*Math.cos(h-.5),y-s*Math.sin(h-.5));g.lineTo(x,y);g.lineTo(x-s*Math.cos(h+.5),y-s*Math.sin(h+.5))}else{g.moveTo(a,b);for(let i=2;i<q.p.length;i+=2)g.lineTo(q.p[i],q.p[i+1])}g.stroke()};
  const mal=()=>{g.drawImage(bmp,0,0);for(const q of l?[...L,l]:L){linie(q,B+Math.max(3,B*.5),'rgba(255,255,255,.85)');linie(q,B,q.c)}},T=()=>{for(const b of $('fuIn').querySelectorAll('.tl [data-a],.tl [data-c]'))b.setAttribute('aria-pressed',b.dataset.a?b.dataset.a===art:b.dataset.c===far)},at=e=>{const r=c.getBoundingClientRect();return[(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height]};mal();T();
  c.onpointerdown=e=>{e.preventDefault();try{c.setPointerCapture(e.pointerId)}catch(x){}l={a:art,c:far,p:[...at(e),...at(e)]};mal()};c.onpointermove=e=>{if(!l)return;e.preventDefault();const p=at(e);if(l.a==='frei')l.p.push(...p);else l.p.splice(2,2,...p);mal()};c.onpointerup=()=>{if(!l)return;const p=l.p;if(l.a==='frei'?p.length>6:Math.hypot(p[2]-p[0],p[3]-p[1])>B*3)L.push(l);l=null;mal()};c.onpointercancel=()=>{l=null;mal()};
  $('fuIn').onclick=async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.a)art=b.dataset.a;else if(b.dataset.c)far=b.dataset.c;else if(b.dataset.z)L.pop();else if(b.dataset.o)return sichern(alt,false);mal();T()}}

// ---------- Abschluss: Vorschau und Versand ----------
function renderSend(){const t=trip(),D=$('doneBox');if(!t||!t.docs.length){D.innerHTML='';return}$('st2').classList.toggle('zu',!canGo());
  D.innerHTML=t.saved&&!t.fertig?'<button data-f="1" style="width:100%;margin-top:14px">Auftrag abschließen und ins Archiv legen</button>':t.fertig?'<p class="mut" style="margin-top:14px">Dieser Auftrag ist abgeschlossen und liegt im Archiv.</p>':''}
$('doneBox').onclick=async e=>{if(!e.target.closest('[data-f]'))return;const t=trip();t.fertig=Date.now();saveW();const n=W_.list.find(x=>!x.fertig);if(n)await openTrip(n.id);else await newTrip()};
$('outDocs').onclick=async e=>{const q=e.target.closest('button');if(!q)return;const D=q.dataset;if(D.rk)return view('rk');if(D.p)return ansehen(q);if(D.s)return senden(q);if(D.k)return kundeBer(D.k);if(D.o){if(D.o!==S.did)await openDoc(D.o);const j=openFrom(0);if(j>=0)go(j)}};
// Der Kunde unterschreibt den Bericht. Die Unterschrift gilt nur für genau diesen Stand.
const sigOk=()=>!!S.sig&&S.sig.h===stand();
async function kundeBer(id){if(id!==S.did){await openDoc(id);view('out')}syncDoc();if(sigOk())return berZeigen();const e=S.eid&&ZT.ein(S.eid),x=e?ZT.src(e):{};let pad=null;
  full('Kunde unterschreibt den Bericht',`<h2 style="margin-top:0">${esc(x.firma||folderName())}</h2><p class="mut">${esc([x.einsatz&&'Einsatz '+x.einsatz,x.anlage&&'Anlage '+x.anlage,mich().voll||''].filter(Boolean).join(', '))}</p><button id="kbV" style="width:100%;margin-bottom:6px">Fassung für den Kunden ansehen</button><p class="mut">Ohne die internen Kapitel. Komm danach mit „Kunde unterschreibt“ hierher zurück.</p><label for="kbN">Name in Druckbuchstaben</label><input id="kbN" autocomplete="off" autocapitalize="words" value="${esc(x.kontakt||'')}"><label style="margin-top:12px">Mit der Unterschrift bestätige ich den Bericht.</label><canvas id="kbC" class="pad" width="640" height="240" role="img" aria-label="Unterschriftenfeld"></canvas><button class="ghost sm" id="kbX" style="margin-top:8px">Feld leeren</button><div class="msg" id="kbM" role="status"></div>`,
  [['Abbrechen','',()=>closeFull()],['Unterschrift übernehmen','pri',async ev=>{const n=$('kbN').value.trim(),m=$('kbM');if(!n||!pad.s.length||pad.s.reduce((a,l)=>a+l.length,0)<12){m.textContent=n?'Bitte im Feld unterschreiben.':'Bitte den Namen eintragen.';m.scrollIntoView({block:'center'});return}ev.target.disabled=true;m.textContent='PDF wird erstellt …';const d=new Date();S.sig={name:n,d:d.toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'}),t:d.toTimeString().slice(0,5),sig:{w:pad.w,h:pad.h,s:pad.s},h:stand()};saveMeta();syncDoc();saveW();renderOut();try{await berZeigen()}catch(q){m.textContent='Unterschrift gespeichert, aber das PDF konnte nicht erstellt werden: '+q.message}}]]);
  pad=sigPad($('kbC'));$('kbX').onclick=()=>pad.leer();$('kbV').onclick=async e=>{e.target.disabled=true;$('kbM').textContent='';try{await berZeigen('Fassung für den Kunden')}catch(q){$('kbM').textContent=q.message}}}
async function berZeigen(T){const q=await buildDocx(),b=await docxToPdf(q.xml,q.z,q.rels,{kunde:true}),n=folderName();await zeigePdf(T||'Unterschriebener Bericht',b,n+'.pdf',{title:n,text:n})}
async function ansehen(b){const[k,id]=b.dataset.p.split(','),m=$('outMsg');m.textContent='Erzeuge Vorschau …';b.disabled=true;try{flushMeta();await saveQ;let x,n;if(k==='d')[x,n]=await withDoc(id,async()=>{const n=folderName()+'.pdf';if(S.job.kind==='bereit')return[await bereitPdf(),n];const q=await buildDocx();return[await docxToPdf(q.xml,q.z,q.rels),n]});else if(k==='z')[x,n]=await ZT.pdfOf(id);else[x,n]=await RK.pdfOf(trip(),id);m.textContent='';await(LAP.matches?outZeig:zeigePdf)(n.replace(/\.pdf$/i,''),x,n)}catch(q){m.textContent='Fehler: '+q.message}b.disabled=false}
// Gesendet wird immer nur eine Anlage, damit kein Kunde Unterlagen eines anderen bekommt
async function senden(b){if(!canGo())return;const[k,did]=b.dataset.s.split(','),m=$('outMsg'),t=trip(),dd=t.docs.filter(d=>d.id===did),L=[],pd=x=>new Blob([x],{type:'application/pdf'});b.disabled=true;m.textContent='Stelle Dateien zusammen …';try{flushMeta();await saveQ;
    if(k==='buero'){for(const f of await RK.files(t))L.push([(f.dir?f.dir+' ':'')+f.name,f.data instanceof Blob?f.data:new Blob([f.data],{type:/pdf$/i.test(f.name)?'application/pdf':/jpg$/i.test(f.name)?'image/jpeg':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})])}
    else for(const d of dd){if(!d.tpl||viele(t)&&!frei(d))continue;await withDoc(d.id,async()=>{const n=folderName()+'.pdf';if(k==='bereit')L.push([n,pd(await bereitPdf())]);else{const q=await buildDocx();L.push([n,pd(await docxToPdf(q.xml,q.z,q.rels,{kunde:k==='kunde'}))])}})}
    if(k==='kunde')for(const id of tripEins({docs:dd})){const x=await ZT.pdfOf(id).catch(()=>null);if(x)L.push([x[1],pd(x[0])])}
    if(!L.length)throw new Error('Es gibt noch nichts zu senden.');const U={};for(const x of L){let n=x[0],i=2;while(U[n.toLowerCase()])n=x[0].replace(/(\.[^.]*)$/,' '+i+++'$1');U[n.toLowerCase()]=1;x[0]=n}downloadAll(L,true);m.textContent=L.length+(L.length===1?' Datei ist':' Dateien sind')+' bereit.'}catch(q){m.textContent='Fehler: '+q.message}renderOut()}

// ---------- Sicherungskopie: die verschlüsselten Einträge unverändert in einer Datei ----------
const MAG='IMSBAK1\n';
function renderBakN(){if(PL)PL.note();renderVor();const b=$('bakNote'),t=W_&&W_.list.some(x=>x.docs.length),tg=W_&&W_.bak?Math.floor((Date.now()-W_.bak)/864e5):null,z=t&&(tg==null||tg>=14)&&!(W_.bakX&&Date.now()-W_.bakX<7*864e5)&&W_.list.some(x=>x.saved);$('bakT').textContent=tg==null?'Noch keine Sicherung gemacht.':'Letzte Sicherung: '+new Date(W_.bak).toLocaleDateString('de-DE');b.hidden=!z;b.innerHTML=z?`<b>${tg==null?'Noch keine Sicherungskopie':'Letzte Sicherung vor '+tg+' Tagen'}</b><p class="mut" style="margin:4px 0 8px">Geht das Handy verloren, sind die Daten sonst weg.</p><div class="row"><button class="sm" data-b="1">Jetzt sichern</button><button class="sm ghost" data-b="0">Später</button></div>`:''}
$('bakNote').onclick=e=>{const b=e.target.closest('[data-b]');if(!b)return;if(b.dataset.b==='1'){view('set');$('secBak').open=true;$('secBak').scrollIntoView()}else{W_.bakX=Date.now();saveW();renderBakN()}};
async function bakBlob(){flushMeta();await saveQ;const keys=(await kkeys()).filter(k=>k!=='salt'&&k!=='fid'&&!/^syb?(:|$)/.test(k)),K=[],P=[];for(const k of keys){const o=await kget(k);if(!o||!o.ct)continue;const c=new Uint8Array(o.ct);K.push([k,c.length]);P.push(o.iv,new Blob([c]))}
    const h=te.encode(JSON.stringify({v:1,at:new Date().toISOString(),salt:[...await kget('salt')],k:K})),n=new Uint8Array(4);new DataView(n.buffer).setUint32(0,h.length);return new Blob([MAG,n,h,...P],{type:'application/octet-stream'})}
$('bakS').onclick=async()=>{const m=$('bakM');$('bakS').disabled=true;m.textContent='Sicherung wird erstellt …';try{W_.bak=Date.now();saveW();const b=await bakBlob();download('IMS Sicherung '+today()+'.imsb',b);m.textContent='Fertig, '+(b.size/1048576).toFixed(1).replace('.',',')+' MB. Zum Öffnen brauchst du dein jetziges Passwort.';renderBakN()}catch(e){m.textContent='Fehler: '+e.message}$('bakS').disabled=false};
async function bakLoad(f){const z=!!(await kget('salt'));let H,off;try{const a=new Uint8Array(await f.slice(0,MAG.length+4).arrayBuffer());if(td.decode(a.slice(0,MAG.length))!==MAG)throw 0;const n=new DataView(a.buffer).getUint32(MAG.length);off=MAG.length+4+n;H=JSON.parse(td.decode(new Uint8Array(await f.slice(MAG.length+4,off).arrayBuffer())));if(H.v!==1||!Array.isArray(H.k)||H.salt.length!==16||off+H.k.reduce((s,x)=>s+12+x[1],0)!==f.size)throw 0}catch(e){full('Sicherung laden','<p class="msg">Diese Datei ist keine vollständige Sicherung der App.</p>');return}
  full('Sicherung laden',`<p>Sicherung vom <b>${new Date(H.at).toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short'})}</b>.</p>${z?'<p class="note">Alles, was jetzt in der App ist, wird durch die Sicherung ersetzt.</p>':''}<label for="bkP">Passwort der Sicherung</label><input id="bkP" type="password" autocomplete="current-password"><div class="msg" id="bkM" role="status"></div>`,[['Abbrechen','',()=>closeFull()],[z?'Ersetzen und laden':'Laden','pri',async e=>{const b=e.target,m=$('bkM');b.disabled=true;m.textContent='Prüfe …';try{const salt=new Uint8Array(H.salt),k=await derive($('bkP').value,salt),at=[];let o=off;for(const[n,l]of H.k){at.push([n,o,l]);o+=12+l}const rd=async([n,o,l])=>{const a=new Uint8Array(await f.slice(o,o+12+l).arrayBuffer());return{iv:a.slice(0,12),ct:a.slice(12).buffer}},mt0=at.find(x=>x[0]==='meta');
        try{await decB(await rd(mt0),k)}catch(q){throw new Error('Das Passwort passt nicht zu dieser Sicherung.')}
        // erst alles prüfen, dann ersetzen: eine beschädigte Datei darf nichts löschen
        for(const x of at)try{await decB(await rd(x),k)}catch(q){throw new Error('Die Sicherung ist beschädigt. Es wurde nichts verändert.')}
        m.textContent='Lade …';clearTimeout(mt);clearTimeout(altT);await saveQ;const L=[];for(const x of at)L.push([x[0],await rd(x)]);KEY=null;if(SY){SY.lock();await SY.vergiss()}await kall([...L,['salt',salt]],true);closeFull();showLock('Sicherung geladen. Entsperre mit dem Passwort der Sicherung.')}catch(q){m.textContent=q.message;b.disabled=false}}]])}
$('bakF').onchange=$('lockBakF').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)bakLoad(f)};

// ---------- Entsperren mit Face ID oder Fingerabdruck (Passkey mit PRF, das Passwort liegt nur verschlüsselt auf dem Gerät) ----------
const rnd=n=>crypto.getRandomValues(new Uint8Array(n));
async function fidGet(o){const c=await navigator.credentials.get({publicKey:{challenge:rnd(32),allowCredentials:[{type:'public-key',id:o.id}],userVerification:'required',timeout:60000,extensions:{prf:{eval:{first:o.salt}}}}}),r=c.getClientExtensionResults().prf;if(!r||!r.results||!r.results.first)throw new Error('Dieses Gerät gibt den Schlüssel nicht frei.');return crypto.subtle.importKey('raw',r.results.first,'AES-GCM',false,['encrypt','decrypt'])}
async function fidShow(){let ok=false;try{ok=!!(window.PublicKeyCredential&&navigator.credentials&&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())}catch(e){}$('fidW').hidden=!ok;$('sFid').checked=!!(await kget('fid'));return ok}
async function fidLock(neu){const f=neu?null:await kget('fid').catch(()=>null);$('fidBtn').hidden=!f}
$('fidBtn').onclick=async()=>{const er=$('lockErr');er.textContent='';try{const o=await kget('fid'),k=await fidGet(o);$('pw1').value=td.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:o.iv},k,o.ct));$('lockForm').requestSubmit()}catch(e){er.textContent=e.name==='NotAllowedError'?'Abgebrochen. Du kannst auch das Passwort eingeben.':'Das hat nicht geklappt. Bitte gib das Passwort ein.'}};
$('sFid').onchange=async e=>{if(!e.target.checked){await kdel('fid');$('secMsg').textContent='Entsperren mit Face ID ist aus.';return}e.target.checked=false;
  full('Face ID einschalten','<p>Gib zur Bestätigung dein App-Passwort ein. Danach fragt dein Handy nach Face ID oder Fingerabdruck.</p><label for="fdP">Passwort</label><input id="fdP" type="password" autocomplete="current-password"><div class="msg" id="fdM" role="status"></div>',[['Abbrechen','',()=>closeFull()],['Einschalten','pri',async q=>{const m=$('fdM'),pw=$('fdP').value,b=q.target;b.disabled=true;m.textContent='Bitte warten …';try{const k=await derive(pw,await kget('salt'));try{await decB(await kget('meta'),k)}catch(x){throw new Error('Falsches Passwort.')}
      const salt=rnd(32),c=await navigator.credentials.create({publicKey:{challenge:rnd(32),rp:{name:'IMS IBN & Bericht'},user:{id:rnd(16),name:'IMS IBN & Bericht',displayName:'IMS IBN & Bericht'},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'preferred',userVerification:'required'},timeout:60000,extensions:{prf:{eval:{first:salt}}}}}),x=c.getClientExtensionResults().prf;if(!x||!(x.enabled||x.results))throw new Error('Dein Handy unterstützt das für diese Verschlüsselung nicht. Es bleibt beim Passwort.');
      const o={id:new Uint8Array(c.rawId),salt},fk=await fidGet(o),iv=rnd(12);await kput('fid',{...o,iv,ct:await crypto.subtle.encrypt({name:'AES-GCM',iv},fk,te.encode(pw))});closeFull();$('secMsg').textContent='Entsperren mit Face ID ist an.';fidShow()}catch(x){m.textContent=x.name==='NotAllowedError'?'Abgebrochen.':x.message;b.disabled=false}}]])};
fidShow();
// ---------- Einstellungen ----------
$('sSpeak').onchange=e=>{S.set.speak=e.target.checked;saveMeta()};
$('sNorm').onchange=e=>{S.set.norm=e.target.checked;saveMeta()};
$('sKorr').onchange=e=>{S.set.korr=e.target.checked;kLast=null;saveMeta();renderKorr();loadKorr()};
$('bOwn').onclick=()=>{W_.own=[];KO.setOwn([]);saveW();renderAll()};
$('sRec').onchange=e=>{S.set.rec=e.target.checked;if(!e.target.checked)stopRec();saveMeta();renderStep()};
$('bPw').onclick=()=>{$('pwBox').innerHTML=`<div class="card" style="margin-top:10px"><label for="np1">Neues Passwort</label><input id="np1" type="password" autocomplete="new-password"><label for="np2" style="margin-top:8px">Wiederholen</label><input id="np2" type="password" autocomplete="new-password"><div class="row" style="margin-top:10px"><button class="pri" id="npOk">Ändern</button><button id="npNo">Abbrechen</button></div></div>`;
  $('npNo').onclick=()=>$('pwBox').innerHTML='';
  $('npOk').onclick=async()=>{const pw=$('np1').value,m=$('secMsg');if(pw.length<8){m.textContent='Mindestens 8 Zeichen.';return}if(pw!==$('np2').value){m.textContent='Passwörter stimmen nicht überein.';return}
    m.textContent='Verschlüssle neu …';await saveQ;const s=crypto.getRandomValues(new Uint8Array(16)),nk=await derive(pw,s);
    const keys=(await kkeys()).filter(k=>k!=='salt'&&k!=='fid');const L=[];for(const k of keys)L.push([k,await encB(await getB(k),nk)]);await kall([...L,['salt',s]]);KEY=nk;$('pwBox').innerHTML='';const f=await kget('fid');if(f)await kdel('fid');fidShow();m.textContent='Passwort geändert.'+(f?' Face ID bitte neu einschalten.':'')+' Mach am besten gleich eine neue Sicherungskopie.'}};
$('bWipe').onclick=()=>{$('pwBox').innerHTML='<div class="card" style="margin-top:10px"><b>Wirklich alles löschen?</b> Alle Aufträge, Vorlagen, Bilder, Messwerte, Belege und Arbeitszeiten werden von diesem Gerät entfernt. Die Weltkarte mit den gespeicherten Standorten kannst du behalten.<div class="row" style="margin-top:10px"><button class="pri" id="wKeep">Löschen, Weltkarte behalten</button><button id="wYes">Alles löschen, auch Weltkarte und Passwort</button><button id="wNo" class="ghost">Abbrechen</button></div></div>';
  $('wNo').onclick=()=>$('pwBox').innerHTML='';
  // Nur die Anlagen mit Standort und ihre Besuche bleiben, verschlüsselt mit dem bisherigen Passwort
  $('wKeep').onclick=async()=>{clearTimeout(mt);clearTimeout(altT);akSync();await saveQ;const ak={};for(const[k,a]of Object.entries(W_.ak||{}))if(akPos(a)){const{kunde,projekt,anlage,typ,ort,land,cc,pos,gps,man,kal,notiz}=a;ak[k]={kunde,projekt,anlage,typ,ort,land,cc,pos,gps,man,kal,notiz,b:a.b.map(({e,nr,von,bis,art})=>({e,nr,von,bis,art}))}}
    const t=mkTrip(),E=async o=>encB(te.encode(JSON.stringify(o)),KEY),L=[['salt',await kget('salt')],['meta',await E(fresh())],['wsp',await E({v:1,act:t.id,list:[t],anl:{},ak,...(W_.geo?{geo:1}:{})})]];await kall(L,true);if(window.IMSWhisper)await IMSWhisper.wipe();const n=Object.keys(ak).length;showLock('Gelöscht. '+(n===1?'1 Anlage bleibt':n+' Anlagen bleiben')+' auf der Weltkarte. Dein Passwort gilt weiter.')};
  $('wYes').onclick=async()=>{clearTimeout(mt);await saveQ;if(SY)await SY.vergiss();await kclear();try{localStorage.removeItem('ims-logo')}catch(e){}try{indexedDB.deleteDatabase('ims-ordner')}catch(e){}if(window.IMSWhisper)await IMSWhisper.wipe();showLock('Alles gelöscht.')}};

function renderAll(){anzeige();if(WH){$('sWh').checked=!!S.set.wh;$('sWhSmall').checked=!!S.set.whSmall}$('sNorm').checked=S.set.norm!==false;$('sKorr').checked=S.set.korr!==false;{const n=(W_&&W_.own||[]).length;$('bOwn').hidden=!n;$('bOwn').textContent=n+(n===1?' eigenes Wort':' eigene Wörter')+' vergessen'}$('sSpeak').checked=S.set.speak;$('sRec').checked=S.set.rec;if(!W_)return;syncDoc();renderTrip();renderStep();renderList();renderJob();if(ZT)ZT.render();if(RK)RK.render();renderOut();renderLib();renderMe();renderBau();if(document.body.dataset.view==='akte'&&!akK)akShow();schedPrev()}
if(window.speechSynthesis)speechSynthesis.onvoiceschanged=()=>{};
// Sperre, wenn die App länger als 2 Minuten im Hintergrund war
let hiddenAt=0;document.addEventListener('visibilitychange',()=>{if(document.hidden){hiddenAt=Date.now();try{speechSynthesis.cancel()}catch(e){}stopRec();if(KEY){clearTimeout(mt);const snap=snapS();queue(()=>putJ('meta',snap))}}
  else if(KEY&&hiddenAt&&Date.now()-hiddenAt>120000)saveQ.then(()=>showLock('Gesperrt, weil die App im Hintergrund war.'))});
// Offline-Betrieb und Updates
if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost')){navigator.serviceWorker.register('sw.js',{scope:'./'}).then(reg=>{
  const offer=w=>{const b=$('updBar');b.hidden=false;$('updGo').onclick=()=>{clearTimeout(mt);const snap=KEY?snapS():null;(snap?queue(()=>putJ('meta',snap)):Promise.resolve()).then(()=>saveQ).then(()=>{window.__updReq=true;w.postMessage('skip')})}};
  if(reg.waiting&&navigator.serviceWorker.controller)offer(reg.waiting);
  reg.addEventListener('updatefound',()=>{const w=reg.installing;w&&w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)offer(w)})});
  setInterval(()=>reg.update().catch(()=>{}),6*3600*1000)}).catch(()=>{});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(window.__updReq){window.__updReq=false;location.reload()}})}
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
// ---------- Ablage: Aufträge als Ordner ansehen (überall) und am Laptop automatisch in einen echten Ordner speichern ----------
// Der gewählte Ordner steht in einer eigenen kleinen Datenbank, was dort liegt in W_.abl (je Dokument) und W_.ablS (Jahres- und Monatsdateien).
const OR={h:null,ok:false,lauf:false,msg:''},ORD='showDirectoryPicker'in window,ALT='Frühere Fassungen';
const ordDb=(m,f)=>new Promise((r,j)=>{const o=indexedDB.open('ims-ordner',1);o.onupgradeneeded=()=>o.result.createObjectStore('k');o.onerror=()=>j(o.error);o.onsuccess=()=>{const d=o.result,t=d.transaction('k',m),q=f(t.objectStore('k'));t.oncomplete=()=>{r(q.result);d.close()};t.onerror=()=>{j(t.error);d.close()}}});
async function ordLaden(){if(!ORD)return;try{OR.h=await ordDb('readonly',s=>s.get('h'))||null;OR.ok=!!OR.h&&await OR.h.queryPermission({mode:'readwrite'})==='granted'}catch(e){OR.h=null}if(!W_)return;abKopf();renderOrd();
  // Einmal am Tag die Übersichten und wöchentlich eine Sicherungskopie erneuern
  if(OR.ok&&!W_.ablAus&&W_.ablJ!==today())setTimeout(async()=>{if(!KEY||!ordAn()||!OR.ok||OR.lauf)return;OR.lauf=true;try{if(ZT.alle().length||PL&&PL.liste().length)await jahrAblegen(new Date().getFullYear());await bakAblegen();if(KEY){W_.ablJ=today();saveW()}}catch(e){OR.msg='Übersicht nicht erneuert: '+e.message}finally{OR.lauf=false;if(KEY)abKopf()}},6000)}
const ordAn=()=>!!(ORD&&OR.h&&W_);
async function ordRecht(){if(!OR.h)return false;try{OR.ok=await OR.h.queryPermission({mode:'readwrite'})==='granted'||await OR.h.requestPermission({mode:'readwrite'})==='granted'}catch(e){OR.ok=false}return OR.ok}
async function ordWahl(){const v=await ask('Ordner für die Ablage wählen','<p>Wähle oder erstelle einen Hauptordner, zum Beispiel „IMS Einsätze“. Die Unterordner legt die App selbst an.</p><p class="note">Dateien in diesem Ordner sind nicht verschlüsselt. Jeder mit Zugang zum Laptop kann sie öffnen. Liegt der Ordner in OneDrive, landen sie auch dort.</p>',[['ja','Ordner wählen','pri'],['nein','Abbrechen']]);if(v!=='ja'||!KEY)return;
  try{const h=await window.showDirectoryPicker({id:'ims-ablage',mode:'readwrite'}),gl=OR.h&&await OR.h.isSameEntry(h).catch(()=>false);if(!KEY)return;OR.h=h;await ordDb('readwrite',s=>s.put(h,'h'));OR.ok=await ordRecht();if(!gl){W_.abl={};W_.ablS={};saveW()}OR.msg='Ordner „'+h.name+'“ ist verbunden.'}catch(e){if(e.name!=='AbortError')OR.msg='Der Ordner konnte nicht verbunden werden: '+e.message}abKopf();renderAbl();renderOrd()}
async function ordWeg(){const v=await ask('Ordner trennen?','<p>Die App speichert dann wieder als ZIP. Die Dateien im Ordner bleiben liegen.</p>',[['nein','Verbunden lassen','pri'],['ja','Trennen']]);if(v!=='ja'||!KEY)return;OR.h=null;OR.ok=false;await ordDb('readwrite',s=>s.delete('h'));OR.msg='';abKopf();renderAbl();renderOrd()}
const ordDir=async(p,neu)=>{let d=OR.h;for(const n of p)d=await d.getDirectoryHandle(n,{create:!!neu});return d};
const ordDatei=async(p,n)=>{try{return await(await(await ordDir(p)).getFileHandle(n)).getFile()}catch(e){if(e.name==='NotFoundError')return null;throw e}};
async function ordSchreib(p,n,data){const b=data instanceof Blob?data:new Blob([data]),fh=await(await ordDir(p,true)).getFileHandle(n,{create:true});try{const w=await fh.createWritable();await w.write(b);await w.close()}catch(e){throw new Error(/NoModification|InvalidState|NotAllowed/.test(e.name)?'„'+n+'“ ist gerade in einem anderen Programm geöffnet. Bitte schließen und noch einmal ablegen.':n+': '+e.message)}
  const f=await fh.getFile();if(f.size!==b.size)throw new Error('„'+n+'“ wurde nicht vollständig gespeichert.');return f.lastModified}
const gleich=async(f,data)=>{const b=data instanceof Blob?data:new Blob([data]);if(f.size!==b.size)return false;const[x,y]=await Promise.all([f.arrayBuffer(),b.arrayBuffer()]),p=new Uint8Array(x),q=new Uint8Array(y);for(let i=0;i<p.length;i++)if(p[i]!==q[i])return false;return true};
// Jahr und Ordnernamen eines Dokuments
function abOrt(t,d){const e=d.eid&&ZT.ein(d.eid),x=e&&ZT.src(e),k=e&&Object.keys(e.days).sort()[0],j=k?k.slice(0,4):String(new Date(t.saved||Date.now()).getFullYear());
  return{j,k:safeName(x&&x.firma||(e&&e.name)||(d.kind==='bereit'?'Bereitschaft':'Ohne Kunde')).slice(0,60)||'Ohne Kunde',a:safeName([x&&(x.einsatz||e.nr),x&&x.anlage&&'Anlage '+x.anlage,d.kind==='bereit'?(d.name||'Bereitschaft '+(k||'')):KN[d.kind]||'Bericht'].filter(Boolean).join(' '))||'Auftrag'}}
function abPfad(t,d){const r=(W_.abl||{})[d.id];if(r&&r.p)return r.p;const o=abOrt(t,d),da=new Set(Object.values(W_.abl||{}).map(r=>r.p.join('/').toLowerCase()));let a=o.a,i=2;while(da.has([o.j,o.k,a].join('/').toLowerCase()))a=o.a+' '+i++;return[o.j,o.k,a]}
// Fingerabdruck von Dokument, Zeiten und Standort: nur bei einem neuen Stand wird neu abgelegt
const abFp=o=>{const s=JSON.stringify(o)||'';let a=5381,b=52711;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=(a*33^c)|0;b=(b*31^c)|0}return(a>>>0).toString(36)+(b>>>0).toString(36)};
const abE=id=>{const e=id&&ZT.ein(id);return e?[ZT.daysOf(e),e.fin,e.kd&&e.kd.h,e.sc,((W_.ak||{})[akKey(ZT.src(e))]||{}).gps]:0},abSt=d=>abFp([d.h,abE(d.eid)]),abRk=t=>abFp([t.rk,tripEins(t).map(abE)]);
const abFrei=(t,d)=>viele(t)?frei(d):!!(d.h&&(d.fr===d.h||d.sv===d.h));
// ids: Dokumente, die abgelegt werden. auto: nach der Freigabe, ohne Rückfrage bei unverändertem Stand
async function ablegen(t,ids,auto){if(!ordAn()||OR.lauf||!t)return false;const sag=x=>{OR.msg=x;abKopf();const m=$('outMsg');if(m&&document.body.dataset.view==='out')m.textContent=x};
  if(!await ordRecht()){sag('Der Browser hat den Zugriff auf den Ordner nicht erlaubt. Unter „Archiv“, „Ordner“ kannst du ihn wieder erlauben.');return false}
  OR.lauf=true;abKopf();try{flushMeta();await saveQ;W_.abl=W_.abl||{};const A=[],docs=t.docs.filter(d=>ids.includes(d.id));
    for(const d of docs){const r=W_.abl[d.id];if(auto&&r&&r.h===abSt(d))continue;sag('Lege '+docNm(d)+' ab …');histOn=t===trip();let p;try{p=await withDoc(d.id,()=>S.points.length?plan():null)}finally{histOn=false}if(!p||!KEY)continue;const P=abPfad(t,d),F=p.files.map(f=>({p:f.dir?[...P,...f.dir.split('/')]:P,n:f.name,b:f.data}));if(d.eid){const k=await koordDatei(d.eid);if(k)F.push({p:P,n:k.name,b:k.data})}for(const x of p.dirs)await ordDir([...P,...x.split('/')],true);A.push({id:d.id,h:abSt(d),P,F})}
    // Reisekosten: bei einer Anlage in ihren Ordner, bei mehreren in einen eigenen
    if(RK&&RK.started(t)&&!RK.missing(t).length&&docs.length&&t.docs.every(d=>docs.includes(d)||abFrei(t,d))&&!(auto&&(W_.abl['rk:'+t.id]||{}).h===abRk(t))){const R=await RK.files(t,null);if(R.length&&KEY){const ein=t.docs.length===1,P=(W_.abl['rk:'+t.id]||{}).p||(ein?[...abPfad(t,t.docs[0]),'Reisekosten']:[abOrt(t,t.docs[0]).j,'Reisekosten',tripName(t)]);A.push({id:'rk:'+t.id,h:abRk(t),P,F:R.map(f=>({p:f.dir?[...P,...f.dir.split('/')]:P,n:f.name,b:f.data}))})}}
    if(!KEY)return false;const neu=[],anders=[],weg=[];let same=0;
    for(const a of A){a.m={};const r=W_.abl[a.id]||{},alt=r.f||{},soll=new Set();for(const f of a.F){f.k=[...f.p,f.n].join('/');soll.add(f.k);const da=await ordDatei(f.p,f.n);if(!da)neu.push([a,f]);else if(r.h===a.h&&alt[f.k]===da.lastModified||await gleich(da,f.b)){same++;a.m[f.k]=da.lastModified}else anders.push([a,f,da])}
      for(const k in alt)if(!soll.has(k)){const q=k.split('/'),n=q.pop(),da=await ordDatei(q,n);if(da)weg.push([a,{p:q,n,k},da])}}
    let wie='er';if(anders.length||weg.length){const nm=L=>L.slice(0,5).map(x=>`<li>${esc(x[1].n)}</li>`).join('')+(L.length>5?`<li>und ${L.length-5} weitere</li>`:'');wie=await ask('Dateien im Ordner ersetzen?',`<p>Im Ordner liegt schon eine frühere Fassung.</p>${anders.length?`<p style="margin-bottom:0"><b>Neu geschrieben:</b></p><ul style="margin-top:4px">${nm(anders)}</ul>`:''}${weg.length?`<p style="margin-bottom:0"><b>Nicht mehr im Auftrag:</b></p><ul style="margin-top:4px">${nm(weg)}</ul>`:''}`,[['er','Ersetzen','pri'],['alt','Ersetzen, frühere Fassung aufheben'],['nein','Nichts ändern']]);if((wie!=='er'&&wie!=='alt')||!KEY){if(KEY)sag('Nicht abgelegt. Die Dateien im Ordner sind unverändert.');return false}}
    const st=new Date(),z=st.toLocaleDateString('sv')+' '+pad(st.getHours())+'.'+pad(st.getMinutes());
    for(const[a,f,da]of[...anders,...weg]){if(wie==='alt')await ordSchreib([...a.P,ALT,z,...f.p.slice(a.P.length)],f.n,da);if(!f.b)await(await ordDir(f.p)).removeEntry(f.n)}
    for(const[a,f]of[...neu,...anders])a.m[f.k]=await ordSchreib(f.p,f.n,f.b);
    if(!KEY)return false;const jetzt=Date.now();for(const a of A){W_.abl[a.id]={p:a.P,h:a.h,at:jetzt,f:a.m};const d=t.docs.find(d=>d.id===a.id);if(d)d.sv=d.h}
    if(!t.docs.some(d=>d.sv!==d.h))t.saved=jetzt;saveW();
    const J=new Set(docs.map(d=>abPfad(t,d)[0]));for(const j of J)await jahrAblegen(+j);await bakAblegen();
    const n=neu.length+anders.length;sag(A.length?`Abgelegt in „${OR.h.name}“: ${n?n+(n===1?' Datei':' Dateien')+' geschrieben':'alles unverändert'}${same&&n?', '+same+' unverändert':''}.`:'Dieser Stand liegt schon im Ordner.');return true}
  catch(e){if(KEY)sag('Nicht vollständig abgelegt: '+e.message);return false}finally{OR.lauf=false;if(KEY){abKopf();if(document.body.dataset.view==='abl')renderAbl();if(document.body.dataset.view==='out')renderOut()}}}
// Eigene Übersichten still erneuern; wurden sie außerhalb der App geändert, daneben speichern statt überschreiben
async function ordStill(p,n,b){W_.ablS=W_.ablS||{};const k=[...p,n].join('/'),da=await ordDatei(p,n);if(da&&W_.ablS[k]!==da.lastModified&&!await gleich(da,b)){const m=n.replace(/(\.[^.]+)$/,' (App)$1');await ordSchreib(p,m,b);return}W_.ablS[k]=await ordSchreib(p,n,b)}
async function jahrAblegen(y){if(PL)await ordStill([String(y)],'Jahresübersicht '+y+'.xlsx',await PL.datei(y));for(let m=1;m<13;m++){const b=await ZT.monatsDatei(y,m);if(b)await ordStill([String(y),'Arbeitszeit'],'Arbeitszeit '+y+'-'+pad(m)+'.xlsx',b)}if(KEY)saveW()}
async function bakAblegen(){if(W_.ablB&&Date.now()-W_.ablB<7*864e5)return;const b=await bakBlob();if(!KEY)return;await ordSchreib(['Sicherungskopien'],'IMS Sicherung '+new Date().toLocaleDateString('sv')+'.imsb',b);W_.ablB=W_.bak=Date.now();saveW()}
// Freigabe im Abschluss: danach von selbst ablegen
let abT=0;const abAuto=()=>{clearTimeout(abT);const t=trip();if(!ordAn()||!t||W_.ablAus)return;ordRecht();const L=t.docs.filter(d=>abFrei(t,d)).map(d=>d.id);if(L.length)abT=setTimeout(()=>{if(KEY&&trip()===t)ablegen(t,t.docs.filter(d=>abFrei(t,d)).map(d=>d.id),true)},1200)};
function renderOrd(){const an=ordAn();$('bMake').textContent=an?'Gesamtes Projekt ablegen':'Gesamtes Projekt speichern';$('bZip').hidden=!an;$('bZip').disabled=$('bMake').disabled;$('outHow').hidden=an;const o=$('ordHin');o.hidden=!ORD||!LAP.matches;o.innerHTML=an?`<b>Ablage in „${esc(OR.h.name)}“</b><span class="mut">${W_.ablAus?'Nur auf Knopfdruck':'Automatisch, sobald du freigibst'}</span>`:'<span class="mut">Die App kann alles gleich in Ordner auf deinem Laptop ablegen.</span><button class="sm" data-o="1">Ordner einrichten</button>'}
$('ordHin').onclick=e=>{if(e.target.closest('[data-o]')){AR.m='o';view('abl')}};$('bZip').onclick=()=>speichern(null,true);

// Seite „Ablage“: Jahr, Kunde, Auftrag, Inhalt. Am Handy eine Ebene nach der anderen, am Laptop nebeneinander.
const AB={j:'',k:'',d:'',n:0,url:[]};
const abListe=()=>W_.list.flatMap(t=>t.docs.filter(d=>d.tpl||d.eid).map(d=>({t,d,o:abOrt(t,d)})));
function abKopf(){const b=$('abKopf');if(!b||!W_)return;const an=ordAn();b.innerHTML=!ORD?`<p class="mut" style="margin:0">Hier findest du alle Dateien deiner Aufträge. ${isIOS?'Am iPhone speicherst du den ganzen Ordner unter „Abschluss“ in „Dateien“.':'Automatisch in einen Ordner speichern geht am Laptop mit Chrome oder Edge.'}</p>`:an?`<div class="abo"><span class="abi ${OR.ok?'ok':'no'}"></span><span><b>${esc(OR.h.name)}</b><small>${OR.lauf?'Speichert gerade …':!OR.ok?'Der Browser fragt nach einem Neustart noch einmal nach.':W_.ablAus?'Verbunden, speichert nur auf Knopfdruck':'Verbunden, speichert automatisch nach der Freigabe'}</small></span><span class="abk">${OR.ok?'':'<button class="pri sm" data-r="1">Zugriff erlauben</button>'}<button class="sm" data-a="1" aria-pressed="${!W_.ablAus}">Automatisch</button><button class="sm ghost" data-w="1">Ordner wechseln</button><button class="sm ghost" data-t="1">Trennen</button></span></div>${OR.msg?`<p class="abm" role="status">${esc(OR.msg)}</p>`:''}`:`<div class="abo"><span class="abi"></span><span><b>Noch kein Ordner verbunden</b><small>Einmal wählen, danach legt die App alles in Unterordner nach Jahr, Kunde und Anlage.</small></span><span class="abk"><button class="pri" data-w="1">Ordner wählen</button></span></div>${OR.msg?`<p class="abm">${esc(OR.msg)}</p>`:''}`}
$('abKopf').onclick=async e=>{const b=e.target.closest('button');if(!b)return;const D=b.dataset;if(D.w)return ordWahl();if(D.t)return ordWeg();if(D.a){W_.ablAus=!W_.ablAus;saveW();abKopf();renderOrd();return}if(D.r){await ordRecht();OR.msg=OR.ok?'':'Der Zugriff wurde nicht erlaubt.';abKopf()}};
const ICF='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h6l2 2h10v11H3z"/></svg>';
function abWahl(){const L=abListe(),t=trip();if(!L.length){AB.j=AB.k=AB.d='';return}if(!LAP.matches){if(AB.d&&!L.some(x=>x.d.id===AB.d))AB.d='';return}
  let x=L.find(x=>x.d.id===AB.d)||L.find(x=>x.o.j===AB.j&&x.o.k===AB.k)||L.find(x=>x.o.j===AB.j)||L.find(x=>x.t===t)||L[0];AB.j=x.o.j;AB.k=x.o.k;AB.d=x.d.id}
function renderAbl(){if(!W_||document.body.dataset.view!=='abl')return;for(const b of $('arZ').children)b.setAttribute('aria-pressed',b.dataset.m===AR.m);$('arP').hidden=AR.m!=='z';$('arO').hidden=AR.m!=='o';if(AR.m==='z')return renderArchiv();abWahl();abKopf();const L=abListe(),b=$('abB');if(!L.length){b.innerHTML='<p class="mut" style="padding:8px 4px">Noch keine Aufträge. Sobald du einen Arbeitsnachweis oder ein Dokument anlegst, erscheint er hier als Ordner.</p>';b.className='';$('abW').innerHTML='';return}
  const zl=n=>n===1?'1 Auftrag':n+' Aufträge',J=[...new Set(L.map(x=>x.o.j))].sort().reverse(),K=[...new Set(L.filter(x=>x.o.j===AB.j).map(x=>x.o.k))].sort((a,b)=>a.localeCompare(b,'de')),A=L.filter(x=>x.o.j===AB.j&&x.o.k===AB.k),cur=A.find(x=>x.d.id===AB.d),eb=cur?3:AB.k?2:AB.j?1:0,z=(attr,v,on,n,s,m)=>`<button data-${attr}="${esc(v)}" aria-current="${on}">${ICF}<span><b>${esc(n)}</b><small>${esc(s)}</small></span>${m||''}</button>`;
  $('abW').innerHTML=[['0','Ablage'],AB.j&&['1',AB.j],AB.k&&['2',AB.k],cur&&['3',cur.o.a]].filter(Boolean).filter((x,q,a)=>!(cur&&q===a.length-1)).map(([i,n],q,a)=>!cur&&q===a.length-1?`<b>${esc(n)}</b>`:`<button data-e="${i}">${esc(n)}</button>`).join('<i>›</i>');
  b.className='abs e'+eb;b.innerHTML=`<div class="ab0">${J.map(j=>z('j',j,j===AB.j,j,zl(L.filter(x=>x.o.j===j).length))).join('')}</div><div class="ab1">${K.map(k=>z('k',k,k===AB.k,k,zl(L.filter(x=>x.o.j===AB.j&&x.o.k===k).length))).join('')}</div><div class="ab2">${A.map(x=>{const r=(W_.abl||{})[x.d.id];return z('d',x.d.id,x.d.id===AB.d,x.o.a,(x.d.d||0)+' von '+(x.d.n||0)+' Punkten',ordAn()&&r?`<em class="${r.h===abSt(x.d)?'ok':''}">${r.h===abSt(x.d)?'abgelegt':'geändert'}</em>`:'')}).join('')}</div><div class="ab3" id="abI">${cur?'<p class="mut">Lade …</p>':''}</div>`;if(cur)abInhalt(cur)}
$('abW').onclick=e=>{const b=e.target.closest('[data-e]');if(!b)return;const n=+b.dataset.e;if(n<3)AB.d='';if(n<2)AB.k='';if(n<1)AB.j='';renderAbl()};
$('abB').onclick=e=>{const b=e.target.closest('button');if(!b)return;const D=b.dataset;if(D.j){AB.j=D.j;AB.k=AB.d=''}else if(D.k){AB.k=D.k;AB.d=''}else if(D.d)AB.d=D.d;else{if(D.f)abAuf(b);else if(D.ab)abJetzt();else if(D.geh)abGeh(D.geh);return}renderAbl()};
const abCur=()=>abListe().find(x=>x.d.id===AB.d);
async function abInhalt({t,d,o}){const n=++AB.n;for(const u of AB.url)URL.revokeObjectURL(u);AB.url=[];const st=d.id===S.did?S:await getJ('doc:'+d.id);if(n!==AB.n||!KEY)return;const B=[],M=[],X=[];for(const p of(st&&st.points)||[])for(const f of((st.ans||{})[p.id]||{}).files||[])(f.kind==='img'&&p.type!=='mess'?B:M).push([f,p.label]);for(const[k,l]of[['fa','Endabnahme'],['ec','Endkontrolle']])for(const f of(st&&st.extra||{})[k]||[])X.push([f,l]);
  const e=d.eid&&ZT.ein(d.eid),R=RK&&RK.started(t)?RK.keys(t):[],r=(W_.abl||{})[d.id],fr=abFrei(t,d),zeile=(f,n,s)=>`<li><button data-f="${esc(f)}"><b>${esc(n)}</b><small>${esc(s)}</small></button></li>`,grp=(n,h)=>h?`<h3>${n}</h3><ul class="abf">${h}</ul>`:'',box=$('abI');if(!box)return;
  box.innerHTML=`<div class="abt"><h2>${esc(o.a)}</h2><p class="mut">${esc(o.k)}${r?`, abgelegt am ${new Date(r.at).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'})} um ${new Date(r.at).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})}${r.h===abSt(d)?'':', danach geändert'}`:''}</p><div class="row">${ordAn()?`<button class="pri sm" data-ab="1"${fr&&!OR.lauf?'':' disabled'}>Jetzt ablegen</button>`:''}<button class="sm" data-geh="fill">Auftrag öffnen</button></div>${ordAn()&&!fr?'<p class="mut">Abgelegt wird nach der Freigabe unter „Abschluss“.</p>':''}</div>
  ${grp('Bericht',d.tpl?zeile('pdf',(KN[d.kind]||'Bericht')+' als PDF','Ansehen und senden')+zeile('docx',(KN[d.kind]||'Bericht')+' als Word','Zum Bearbeiten speichern'):'')}
  ${B.length?`<h3>Bilder (${B.length})</h3><div class="abg">${B.map(([f,l],i)=>`<button data-f="img,${esc(f.id)}" data-n="${esc(f.name)}" aria-label="${esc(l+': '+f.name)}" title="${esc(l)}"><i data-i="${i<24?esc(f.id):''}"></i><small>${esc(l)}</small></button>`).join('')}</div>`:''}
  ${grp('Messwerte',M.map(([f,l])=>zeile((f.kind==='img'?'img,':'mess,')+f.id,f.name,l)).join(''))}
  ${grp('Stundennachweis',e?(Object.keys(e.days).length&&e.pdf?zeile('zeit','Ausgefüllter Stundennachweis','PDF'):'')+(Object.keys(e.days).length?'':'<li class="mut">Noch keine Zeiten</li>'):'')}
  ${grp('Reisekosten',R.map(([k,q])=>zeile('rk,'+k,'Reisekosten'+(q||''),RK.state(t))).join(''))}
  ${grp('Weitere Dateien',X.map(([f,l])=>zeile('ext,'+f.id,f.name,l)).join(''))}`;
  for(const i of box.querySelectorAll('i[data-i]')){if(!i.dataset.i)continue;const y=await getB('f:'+i.dataset.i);if(n!==AB.n||!KEY)return;if(y){const u=URL.createObjectURL(new Blob([y],{type:'image/jpeg'}));AB.url.push(u);i.style.backgroundImage=`url(${u})`}}}
const abTab=R=>{if(!Array.isArray(R)||!R.length||!Array.isArray(R[0]))return'';const n=Math.max(...R.slice(0,400).map(r=>r.length));if(n<2)return'';const z=x=>/^[-+]?[\d.,]+(e[-+]?\d+)?\s*%?$/i.test(String(x??'').trim()),kopf=!R[0].some(z);return`<div class="abT"><table>${kopf?`<thead><tr>${[...Array(n)].map((_,i)=>`<th>${esc(R[0][i]??'')}</th>`).join('')}</tr></thead>`:''}<tbody>${R.slice(kopf?1:0,400).map(r=>`<tr>${[...Array(n)].map((_,i)=>`<td${z(r[i])?' class="z"':''}>${esc(r[i]??'')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${R.length>400?`<p class="mut">Gezeigt werden die ersten 400 von ${R.length} Zeilen.</p>`:''}`};
async function abJetzt(){const x=abCur();if(!x)return;syncDoc();await ablegen(x.t,[x.d.id],false)}
async function abGeh(){const x=abCur();if(!x)return;if(x.t!==trip())await openTrip(x.t.id);if(x.d.id!==S.did)await openDoc(x.d.id);view('fill')}
async function abAuf(b,von){const x=von||abCur();if(!x)return;const[a,...q]=b.dataset.f.split(','),id=q.join(','),nm=b.dataset.n||b.querySelector('b')&&b.querySelector('b').textContent||'Datei';b.disabled=true;try{flushMeta();await saveQ;
    if(a==='pdf'){const[y,n]=await withDoc(x.d.id,async()=>{const n=folderName()+'.pdf';if(S.job.kind==='bereit')return[await bereitPdf(),n];const q=await buildDocx();return[await docxToPdf(q.xml,q.z,q.rels),n]});await zeigePdf(n.replace(/\.pdf$/,''),y,n)}
    else if(a==='docx'){const[y,n]=await withDoc(x.d.id,async()=>[(await buildDocx()).blob,folderName()+'.docx']);download(n,y)}
    else if(a==='zeit'){const[y,n]=await ZT.pdfOf(x.d.eid);await zeigePdf(n.replace(/\.pdf$/,''),y,n)}
    else if(a==='rk'){const[y,n]=await RK.pdfOf(x.t,id);await zeigePdf(n.replace(/\.pdf$/,''),y,n)}
    else if(a==='img'){const y=await getB('f:'+id);if(!y)throw new Error('Das Bild fehlt.');const bl=new Blob([y],{type:'image/jpeg'}),u=URL.createObjectURL(bl);full(nm,`<img src="${u}" alt="${esc(nm)}" class="abimg">`,[['Senden oder sichern','pri',()=>download(safeName(nm.replace(/\.[^.]+$/,''))+'.jpg',bl)]]);const im=$('fuIn').querySelector('img');im.onload=()=>URL.revokeObjectURL(u)}
    else{const o=await getB((a==='ext'?'x:':'o:')+id),rows=!o&&a==='mess'?await getJ('f:'+id):null;if(!o&&!rows)throw new Error('Die Datei fehlt.');const y=new Blob([o||csvOf(rows)]),txt=/\.(csv|txt|asc|dat|log)$/i.test(nm)||rows;if(txt&&y.size<3e6){let s=new TextDecoder().decode(await y.arrayBuffer());if(s.includes('\uFFFD'))s=new TextDecoder('windows-1252').decode(await y.arrayBuffer());full(nm,abTab(rows||parseCsv(s))||`<pre class="abtx">${esc(s.split(/\r?\n/).slice(0,400).join('\n'))}</pre>`,[['Senden oder sichern','pri',()=>download(safeName(nm.replace(/\.[^.]+$/,''))+(extOf(nm)||'.csv'),y)]])}else if(/\.pdf$/i.test(nm))await zeigePdf(nm,new Uint8Array(await y.arrayBuffer()),nm);else download(nm,y)}
  }catch(e){if(von)throw e;OR.msg=e.message;if(ORD)abKopf();else full(nm,`<p class="msg">${esc(e.message)}</p>`)}b.disabled=false}
// ---------- Archiv: alle Einsätze als Jahresband mit Monaten, ein Klick zeigt alle Dokumente ----------
const AR={m:'z',y:0,q:'',f:'',k:'',n:0,cov:{},neu:true},ARF={ibn:'IBN',service:'Service',wartung:'Wartung',bereit:'Bereitschaft',eigen:'Eigene Unterlagen',zeit:'Nur Zeiten'},ARM=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const arD=k=>k.split('-').reverse().join('.'),arT=(a,b)=>Math.round((Date.parse(b+'T12:00Z')-Date.parse(a+'T12:00Z'))/864e5)+1,arVB=x=>!x.von?'ohne Datum':x.von===x.bis?arD(x.von):x.von.slice(0,4)===x.bis.slice(0,4)?arD(x.von).slice(0,6)+' bis '+arD(x.bis):arD(x.von)+' bis '+arD(x.bis);
const arKind=a=>({IBN:'ibn',Service:'service',Wartung:'wartung',Bereitschaft:'bereit'})[String(a||'').split(', ')[0]];
// Zeichnung je Einsatzart, wenn es kein Foto gibt: Walzgerüst, Messbügel über dem Band, Messbügel mit Zahnrad
const arZ=a=>`<svg viewBox="0 0 120 84" aria-hidden="true"><path d="${{ibn:'M30 6v72M42 6v72M78 6v72M90 6v72M26 6h68M26 78h68M42 26h36M42 58h36M4 42h112M60 34a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM60 68a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',wartung:'M12 12h62v14H28v32h46v14H12zM34 42h82M60 26v32M96 30l3-7h6l3 7 7 3v6l-7 3-3 7h-6l-3-7-7-3v-6zM102 38a3 3 0 1 0 0-4',bereit:'M60 14a28 28 0 1 0 0 56 28 28 0 0 0 0-56zM60 24v18l12 8'}[a]||'M12 12h70v14H28v32h54v14H12zM36 42h80M62 26l-6 32M66 26l6 32M54 26h22M50 58h28'}"/></svg>`;
function arListe(){if(!W_||!ZT)return[];const L=[],da=new Set();
  for(const t of W_.list){const G={};for(const d of t.docs)if(d.tpl||d.eid)(G[d.eid||d.id]=G[d.eid||d.id]||[]).push(d);
    for(const g in G){const D=G[g],e=ZT.alle().find(e=>e.id===D[0].eid),x=e?ZT.src(e):{},T=e?Object.keys(e.days).map(ZT.dk).sort():[],l=e&&ZT.landOf(e),m=/(\d\d)\.(\d\d)\.(\d{4}).*?(\d\d)\.(\d\d)\.(\d{4})/.exec(D[0].zr||'');let v=T[0]||'',b=T[T.length-1]||'';if(!v&&m){v=[m[3],m[2],m[1]].join('-');b=[m[6],m[5],m[4]].join('-')}if(!v&&t.saved)v=b=new Date(t.saved).toLocaleDateString('sv');if(!e&&t.vor)continue;if(e)da.add(e.id);
      L.push({key:D[0].id,t,D,e,prj:x.projekt||'',n:x.firma||(D[0].kind==='bereit'?'Bereitschaft':e&&e.name||tripName(t)),o:x.stadt||'',anl:x.anlage||'',typ:x.typ||'',nr:x.einsatz||e&&e.nr||'',land:l&&!l.in?ZT.landName(l.n)||'Ausland':'',von:v,bis:b,art:D[0].kind||'service',arten:[...new Set(D.map(d=>KN[d.kind]||'Bericht'))]})}}
  for(const e of ZT.alle()){if(da.has(e.id))continue;const T=Object.keys(e.days).map(ZT.dk).sort();if(!T.length)continue;const x=ZT.src(e),l=ZT.landOf(e),v=Object.values(W_.ak||{}).flatMap(a=>a.b).find(b=>b.e===e.id),ka=v&&v.art||'';da.add(e.id);L.push({key:'e:'+e.id,D:[],e,prj:x.projekt||v&&(Object.values(W_.ak).find(a=>a.b.includes(v))||{}).projekt||'',n:x.firma||e.name,o:x.stadt||'',anl:x.anlage||'',typ:x.typ||'',nr:x.einsatz||e.nr||'',land:l&&!l.in?ZT.landName(l.n)||'Ausland':'',von:T[0],bis:T[T.length-1],art:arKind(ka)||'zeit',arten:ka?ka.split(', '):[]})}
  for(const[k,a]of Object.entries(W_.ak||{}))a.b.forEach((b,i)=>{if(b.e&&da.has(b.e)||!b.von&&!b.bis)return;L.push({key:'a:'+(b.e||k+'#'+i),D:[],prj:a.projekt||'',n:a.kunde||k.split('|')[0],o:a.ort||'',anl:a.anlage||'',typ:a.typ||'',nr:b.nr||'',land:a.land&&a.land!=='Deutschland'?a.land:'',von:b.von||b.bis,bis:b.bis||b.von,art:arKind(b.art)||'zeit',arten:b.art?String(b.art).split(', '):[]})});
  for(const x of W_.arx||[])L.push({key:'x:'+x.id,x,D:[],prj:x.prj||'',n:x.n,o:x.o,anl:x.anl,typ:'',nr:'',land:'',von:x.v,bis:x.b,art:arKind(x.art)||'eigen',arten:x.art?[x.art]:[]});
  for(const x of L){x.f=((W_.arz||{})[x.key]||[]);x.such=suN([x.n,x.o,x.anl,x.prj,x.typ,x.nr,x.land,...x.arten,arVB(x),...x.f.map(f=>f.name)].join(' '))}return L.sort((a,b)=>(b.von||'9')<(a.von||'9')?-1:1)}
const arJahre=L=>[...new Set([String(new Date().getFullYear()),...L.flatMap(x=>x.von?[x.von.slice(0,4),x.bis.slice(0,4)]:[])])].sort();
const arFil=L=>{const w=suN(AR.q).split(/\s+/).filter(Boolean);return L.filter(x=>(!AR.f||x.art===AR.f||x.D.some(d=>d.kind===AR.f))&&w.every(q=>x.such.includes(q)))};
// Balken so stapeln, dass sich nichts überdeckt
function arBand(L,y){const A=Date.parse(y+'-01-01T12:00Z'),N=arT(y+'-01-01',y+'-12-31'),R=[],h=new Date().toLocaleDateString('sv');const P=L.filter(x=>x.von&&x.von<=y+'-12-31'&&x.bis>=y+'-01-01').sort((a,b)=>a.von<b.von?-1:1).map(x=>{const a=Math.max(0,(Date.parse(x.von+'T12:00Z')-A)/864e5),b=Math.min(N-1,(Date.parse(x.bis+'T12:00Z')-A)/864e5),l=a/N*100,w=Math.max(.7,(b-a+1)/N*100),t=(x.n.length*7+16)/(LAP.matches?1080:900)*100,s=w>=t?'':l+w+t<=100?'re':'li',v=s==='li'?l-t:l,e=s==='re'?l+w+t:l+w;let r=R.findIndex(Q=>Q.every(([p,q])=>q<=v||p>=e));if(r<0)r=R.push([])-1;R[r].push([v,e]);return{x,l,w,r,s}});
  const mw=ARM.map((n,i)=>new Date(Date.UTC(y,i+1,0)).getUTCDate()/N*100),zl=ARM.map((_,i)=>L.filter(x=>x.von&&x.von.slice(0,7)<=y+'-'+pad(i+1)&&x.bis.slice(0,7)>=y+'-'+pad(i+1)).length),hp=h.slice(0,4)===y?((Date.parse(h+'T12:00Z')-A)/864e5+.5)/N*100:-1;
  return`<div class="arb"><div class="arm">${ARM.map((n,i)=>`<button data-mo="${i+1}" style="width:${mw[i]}%"${zl[i]?'':' disabled'}><b>${n.slice(0,3)}</b><small>${zl[i]||''}</small></button>`).join('')}</div><div class="arl" style="--r:${Math.max(1,R.length)}"><div class="arg">${mw.map(w=>`<i style="width:${w}%"></i>`).join('')}</div>${hp>=0?`<u style="left:${hp}%"></u>`:''}${P.map(({x,l,w,r,s},i)=>`<button class="k-${x.art} ${s}" data-k="${esc(x.key)}" style="left:${l}%;width:${w}%;--z:${r};--d:${Math.min(i*18,500)}ms" title="${esc(x.n+(x.o?', '+x.o:'')+': '+arVB(x))}" aria-label="${esc(x.n+', '+arVB(x))}"><i></i><span>${esc(x.n)}</span></button>`).join('')}</div></div>`}
const ARI={pdf:'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',docx:'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3',zeit:'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',xfdf:'M8 4H5v16h3M16 4h3v16h-3M9 12h6',rk:'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6',mess:'M4 20V4M4 20h16M7 15l4-5 3 3 5-7',img:'M4 5h16v14H4zM4 16l5-5 4 4 3-2 4 4M15 9h.01',koord:'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',ext:'M8 12l6-6a3 3 0 0 1 4 4l-8 8a5 5 0 0 1-7-7l8-8',zip:'M3 6h6l2 2h10v11H3z'},arI=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ARI[k]}"/></svg>`;
function renderArchiv(){const all=arListe(),J=arJahre(all);if(!AR.y)AR.y=J[J.length-1]===String(new Date().getFullYear()+1)?String(new Date().getFullYear()):J[J.length-1];if(!all.some(x=>x.von&&x.von.slice(0,4)<=AR.y&&x.bis.slice(0,4)>=AR.y)&&AR.neu){const y=J.filter(j=>all.some(x=>x.von.slice(0,4)===j)).pop();if(y)AR.y=y}AR.neu=false;
  const F=arFil(all),q=!!AR.q.trim(),L=q?F:F.filter(x=>!x.von||x.von.slice(0,4)<=AR.y&&x.bis.slice(0,4)>=AR.y),i=J.indexOf(String(AR.y)),art=Object.keys(ARF).filter(k=>all.some(x=>x.art===k||x.D.some(d=>d.kind===k)));
  $('arY').innerHTML=`<button class="iconbtn" data-y="-1" aria-label="Voriges Jahr"${i>0?'':' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><b>${AR.y}</b><button class="iconbtn" data-y="1" aria-label="Nächstes Jahr"${i<J.length-1?'':' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`;
  $('arF').innerHTML=art.length>1?['',...art].map(k=>`<button data-f="${k}" aria-pressed="${AR.f===k}">${k?`<i class="k-${k}"></i>`:''}${k?ARF[k]:'Alle'}</button>`).join(''):'';$('arB').innerHTML=arBand(F,String(AR.y));
  const G={};for(const x of L){const m=!x.von?'0':q?x.von.slice(0,7):x.von.slice(0,4)<AR.y?AR.y+'-01':x.von.slice(0,7);(G[m]=G[m]||[]).push(x)}
  $('arL').innerHTML=L.length?Object.keys(G).sort().reverse().map(m=>`<section class="arS" id="arm-${m}" style="--n:${Math.min(3,G[m].length)}"><header><h2>${m==='0'?'Ohne Datum':ARM[+m.slice(5)-1]}</h2><span>${m==='0'?'':m.slice(0,4)}</span><small>${G[m].length===1?'1 Einsatz':G[m].length+' Einsätze'}</small></header><div class="arC">${G[m].map(x=>{const n=x.D.length,s=[x.o,x.land].filter(Boolean).join(', ');return`<button class="arK k-${x.art}" data-k="${esc(x.key)}"><span class="arV" data-c="${esc(x.key)}">${arZ(x.art)}<b>${x.von?`${+x.von.slice(8)}.${+x.von.slice(5,7)}.${x.bis!==x.von?`<i>bis</i>${+x.bis.slice(8)}.${+x.bis.slice(5,7)}.`:''}`:'–'}</b></span><span class="arN"><b>${esc(x.n)}</b><small>${esc([s,x.anl&&'Anlage '+x.anl].filter(Boolean).join(' · ')||'\u00a0')}</small><em>${esc((x.arten.length?x.arten.join(', '):ARF[x.art])+(x.von?' · '+(k=>k===1?'1 Tag':k+' Tage')(arT(x.von,x.bis)):''))}</em></span></button>`}).join('')}</div></section>`).join(''):`<div class="arX"><h2>${q?'Nichts gefunden':'Noch keine Einsätze in '+AR.y}</h2><p class="mut">${q?'Versuch einen anderen Kunden, Ort oder eine Anlagennummer.':'Sobald du einen Auftrag anlegst oder alte Unterlagen hinzufügst, erscheint er hier.'}</p></div>`;arCover(L)}
// Titelbild: erstes Foto des Einsatzes, verkleinert und nur im Speicher
async function arCover(L){const n=++AR.n;for(const x of L.slice(0,60)){const c=AR.cov[x.key];let u=c;if(c===undefined){u='';for(const d of x.D){if(!KEY||n!==AR.n)return;const s=d.id===S.did?S:await getJ('doc:'+d.id);let id=null;for(const p of(s&&s.points)||[]){if(p.type==='mess')continue;const f=(((s.ans||{})[p.id]||{}).files||[]).find(f=>f.kind==='img');if(f){id=f.id;break}}if(!id)continue;try{const y=await getB('f:'+id);if(!y||!KEY)continue;const b=await createImageBitmap(new Blob([y],{type:'image/jpeg'}),{resizeWidth:480,resizeQuality:'medium'}),k=document.createElement('canvas');k.width=b.width;k.height=b.height;k.getContext('2d').drawImage(b,0,0);b.close();const bl=await new Promise(r=>k.toBlob(r,'image/jpeg',.8));if(!KEY)return;u=URL.createObjectURL(bl)}catch(e){}break}AR.cov[x.key]=u}
    if(n!==AR.n||!KEY)return;if(u){const v=[...$('arL').querySelectorAll('[data-c]')].find(v=>v.dataset.c===x.key);if(v){v.style.backgroundImage=`linear-gradient(180deg,rgba(3,20,34,.05) 30%,rgba(3,20,34,.8)),url(${u})`;v.classList.add('foto')}}}}
// Auswahl: „Welches Dokument möchtest du sehen?“
async function arAuf(key){const x=arListe().find(x=>x.key===key);if(!x)return;AR.k=key;const b=$('arD');b.innerHTML='<div class="arP" role="dialog" aria-modal="true" aria-label="Dokument auswählen"><p class="mut">Lade …</p></div>';document.body.classList.add('auswahl');
  const H=[],fehlt=[],k=(ic,f,n,s,d)=>`<button data-f="${esc(f)}"${d?` data-x="${esc(d.id)}"`:''} data-n="${esc(n)}">${arI(ic)}<span><b>${esc(n)}</b><small>${esc(s)}</small></span></button>`,vi=x.D.length>1;let bild='',mess='',ext='';
  for(const d of x.D){const n=KN[d.kind]==='Wartung'?'Wartungscheckliste':d.kind==='bereit'?'Bereitschaft':d.kind==='ibn'?'IBN-Bericht':'Servicebericht';if(d.tpl)H.push(k('pdf','pdf',n,'PDF, '+(d.n&&d.d>=d.n?'vollständig':(d.d||0)+' von '+(d.n||0)+' Punkten'),d),k('docx','docx',n+' in Word','Zum Bearbeiten',d));else fehlt.push(n)}
  const e=x.e,hatZ=e&&Object.keys(e.days).length;if(e&&!e.arch&&e.pdf&&hatZ)H.push(k('zeit','zeit:'+e.id,'Arbeitsnachweis',ZT.kdOk(e)?'PDF, vom Kunden unterschrieben':'PDF mit deinen Zeiten'));else if(!x.x)fehlt.push('Arbeitsnachweis');
  if(e&&!e.arch&&x.D[0]&&hatZ&&Object.keys(e.fields).length)H.push(k('xfdf','xfdf','Arbeitsnachweis als XFDF','Daten für das Formular',x.D[0]));
  if(x.t&&RK&&RK.started(x.t))for(const[q,z]of RK.keys(x.t))H.push(k('rk','rk,'+q,'Reisekosten'+(z||''),'PDF, '+RK.state(x.t),x.D[0]));else if(!x.x)fehlt.push('Reisekosten');
  let nB=0,nM=0;for(const d of x.D){const s=d.id===S.did?S:await getJ('doc:'+d.id);if(!KEY||AR.k!==key)return;for(const p of(s&&s.points)||[])for(const f of((s.ans||{})[p.id]||{}).files||[])if(f.kind==='img'&&p.type!=='mess'){nB++;bild+=`<button data-f="img,${esc(f.id)}" data-x="${esc(d.id)}" data-n="${esc(f.name)}" title="${esc(p.label)}" aria-label="${esc(p.label+': '+f.name)}"><i data-i="${nB<=24?esc(f.id):''}"></i></button>`}else{nM++;mess+=k('mess',(f.kind==='img'?'img,':'mess,')+f.id,f.name,p.label+(vi?', '+docNm(d):''),d)}
    for(const[q,l]of[['fa','Endabnahme'],['ec','Endkontrolle']])for(const f of(s&&s.extra||{})[q]||[])ext+=k('ext','ext,'+f.id,f.name,l,d);if(s&&s.alt&&s.alt.kurve&&AN)mess=`<div class="akv">${AN.svg(s.alt.kurve)}</div>`+mess}
  if(!nM&&!mess&&!x.x)fehlt.push('Messwerte');if(!nB&&!x.x)fehlt.push('Bilder');const ak=e&&(W_.ak||{})[akKey(ZT.src(e))];if(ak&&ak.gps)H.push(k('koord','koord:'+e.id,'Koordinaten',ak.gps.lat.toFixed(5)+', '+(ak.gps.lon!=null?ak.gps.lon:ak.gps.lng).toFixed(5)));
  for(const f of x.f)ext+=k('ext','ext,'+f.id,f.name,'Von dir hinzugefügt');if(!$('arD').firstChild||AR.k!==key)return;const c=AR.cov[key];
  $('arD').firstChild.innerHTML=`<div class="arH k-${x.art}"${c?` style="background-image:linear-gradient(180deg,rgba(3,20,34,.25),rgba(3,20,34,.86)),url(${c})"`:''}><button id="arZu" aria-label="Schließen">✕</button><p>${esc(arVB(x))}${x.von?', '+(n=>n===1?'1 Tag':n+' Tage')(arT(x.von,x.bis)):''}</p><h2>${esc(x.n)}</h2><p>${esc([[x.o,x.land].filter(Boolean).join(', '),x.anl&&'Anlage '+x.anl,x.typ,x.nr].filter(Boolean).join(' · '))}</p></div>
  <div class="arI"><h3>Welches Dokument möchtest du sehen?</h3>${H.length?`<div class="arW">${H.join('')}</div>`:''}${mess?`<h4>Messwerte und Tabellen</h4><div class="arW">${mess}</div>`:''}${nB?`<h4>Bilder (${nB})</h4><div class="abg">${bild}</div>`:''}${ext?`<h4>Weitere Unterlagen</h4><div class="arW">${ext}</div>`:''}
  ${!H.length&&!mess&&!nB&&!ext?`<p class="note">Zu diesem Einsatz sind nur ${x.e?'die Zeiten':'Ort und Datum'} gespeichert. Der Auftrag selbst wurde gelöscht. Du kannst alte Unterlagen hinzufügen.</p>`:fehlt.length?`<p class="mut">Nicht vorhanden: ${[...new Set(fehlt)].map(esc).join(', ')}.</p>`:''}
  <div class="arE">${x.D.length?'<button data-h="auf">Auftrag öffnen</button><button data-h="zip">Alles als ZIP</button>':''}<label class="drop">Unterlagen hinzufügen<input type="file" id="arU" multiple></label>${x.x?'<button data-h="edit" class="ghost">Eintrag ändern</button>':''}</div><div class="msg" id="arMsg" role="status"></div></div>`;
  for(const i of $('arD').querySelectorAll('i[data-i]')){if(!i.dataset.i)continue;const y=await getB('f:'+i.dataset.i);if(!KEY||AR.k!==key)return;if(y){const u=URL.createObjectURL(new Blob([y],{type:'image/jpeg'}));AB.url.push(u);i.style.backgroundImage=`url(${u})`}}}
function arZu(){AR.k='';document.body.classList.remove('auswahl');$('arD').innerHTML='';for(const u of AB.url)URL.revokeObjectURL(u);AB.url=[]}
$('arD').onclick=async e=>{if(e.target===$('arD')||e.target.closest('#arZu'))return arZu();const b=e.target.closest('button');if(!b)return;const x=arListe().find(x=>x.key===AR.k),m=$('arMsg');if(!x)return;const f=b.dataset.f;
  if(f){m.textContent='';const d=x.D.find(d=>d.id===b.dataset.x);b.disabled=true;try{if(f.startsWith('zeit:')){const[y,n]=await ZT.pdfOf(f.slice(5));await zeigePdf(n.replace(/\.pdf$/,''),y,n)}else if(f.startsWith('koord:')){const k=await koordDatei(f.slice(6));if(k)download(k.name,new Blob([k.data]))}else if(f==='xfdf'){flushMeta();await saveQ;const q=(await withDoc(d.id,()=>ZT.files())).find(q=>/\.xfdf$/i.test(q.name));if(!q)throw new Error('Die XFDF-Datei fehlt.');download(q.name,new Blob([q.data],{type:'application/vnd.adobe.xfdf'}))}else await abAuf(b,{t:x.t,d})}catch(q){m.textContent=q.message}b.disabled=false;return}
  const h=b.dataset.h;if(h==='auf'){const d=x.D[0];arZu();if(x.t!==trip())await openTrip(x.t.id);if(d.id!==S.did)await openDoc(d.id);view('fill')}
  else if(h==='zip'){b.disabled=true;try{flushMeta();await saveQ;for(const d of x.D){m.textContent='Packe '+docNm(d)+' …';const p=await withDoc(d.id,()=>S.points.length?plan():null);if(p){if(RK&&x.t&&d===x.D[0]&&RK.started(x.t))for(const f of await RK.files(x.t,null)){p.files.push({...f,dir:'Reisekosten'+(f.dir?'/'+f.dir:'')})}await writeZip(p)}}m.textContent='Fertig.'}catch(q){m.textContent='Fehler: '+q.message}b.disabled=false}
  else if(h==='edit')arForm(x.x)};
$('arD').onchange=async e=>{if(e.target.id!=='arU')return;const fs=[...e.target.files],key=AR.k,m=$('arMsg');e.target.value='';if(!fs.length)return;m.textContent='Speichere …';try{for(const f of fs){if(f.size>6e7)throw new Error(f.name+' ist größer als 60 MB.');const id=uid(),b=new Uint8Array(await f.arrayBuffer());if(!KEY)return;await queue(()=>putB('x:'+id,b));W_.arz=W_.arz||{};(W_.arz[key]=W_.arz[key]||[]).push({id,name:f.name,size:f.size})}saveW();renderAbl();await arAuf(key);$('arMsg').textContent=fs.length===1?'Hinzugefügt.':fs.length+' Dateien hinzugefügt.'}catch(q){m.textContent=q.message}};
// Einsatz von früher eintragen, zu dem es keinen Auftrag in der App gibt
function arForm(x){const neu=!x;x=x||{id:uid(),n:'',o:'',anl:'',v:'',b:'',art:'Service'};full(neu?'Alten Einsatz hinzufügen':'Eintrag ändern',`<div class="pf"><label for="axN">Kunde</label><input id="axN" autocomplete="off" value="${esc(x.n)}"><div class="g2"><div><label for="axV">Von</label><input id="axV" type="date" value="${x.v}"></div><div><label for="axB">Bis</label><input id="axB" type="date" value="${x.b}"></div></div><div class="g2"><div><label for="axO">Ort</label><input id="axO" autocomplete="off" value="${esc(x.o)}"></div><div><label for="axA">Anlage (optional)</label><input id="axA" autocomplete="off" value="${esc(x.anl)}"></div></div><label for="axP">Projektnummer (optional)</label><input id="axP" autocomplete="off" value="${esc(x.prj||'')}"><label for="axK">Art</label><select id="axK">${['IBN','Service','Wartung','Bereitschaft','Sonstiges'].map(a=>`<option${a===x.art?' selected':''}>${a}</option>`).join('')}</select><p class="mut">Danach kannst du Berichte, Checklisten, Arbeitsnachweise und Messwerte dazu ablegen, zum Beispiel als PDF, Word oder Excel.</p><div class="msg" id="axM" role="alert"></div></div>`,
  [...(neu?[]:[['Löschen','ghost',async()=>{const F=(W_.arz||{})['x:'+x.id]||[];if(await ask('Eintrag löschen?',`<p><b>${esc(x.n)}</b>${F.length?' mit '+(F.length===1?'einer Datei':F.length+' Dateien'):''} wird aus der App gelöscht.</p>`,[['nein','Behalten','pri'],['ja','Löschen']])!=='ja'||!KEY)return;for(const f of F)queue(()=>kdel('x:'+f.id));delete(W_.arz||{})['x:'+x.id];W_.arx=W_.arx.filter(q=>q!==x);saveW();closeFull();arZu();renderAbl()}]]),['Speichern','pri',()=>{const n=$('axN').value.trim(),v=$('axV').value,b=$('axB').value||v,m=$('axM');if(!n){m.textContent='Bitte den Kunden eintragen.';return}if($('fuIn').querySelector('.dtx.bad')||!/^\d{4}-\d\d-\d\d$/.test(v)){m.textContent='Bitte den Beginn eintragen, zum Beispiel 01.03.2025.';return}if(b<v){m.textContent='Das Ende liegt vor dem Beginn.';return}Object.assign(x,{n,v,b,o:$('axO').value.trim(),anl:$('axA').value.trim(),prj:$('axP').value.trim(),art:$('axK').value});if(neu)(W_.arx=W_.arx||[]).push(x);saveW();closeFull();AR.y=v.slice(0,4);AR.q='';$('arQ').value='';AR.f='';renderAbl();arAuf('x:'+x.id)}]])}
$('arN').onclick=()=>arForm();$('arZ').onclick=e=>{const b=e.target.closest('[data-m]');if(b){AR.m=b.dataset.m;renderAbl()}};
$('arY').onclick=e=>{const b=e.target.closest('[data-y]');if(!b)return;const J=arJahre(arListe()),i=J.indexOf(String(AR.y))+ +b.dataset.y;if(J[i]){AR.y=J[i];renderAbl()}};
$('arF').onclick=e=>{const b=e.target.closest('[data-f]');if(b){AR.f=b.dataset.f;renderAbl()}};let arQT=0;$('arQ').oninput=()=>{clearTimeout(arQT);arQT=setTimeout(()=>{AR.q=$('arQ').value;renderAbl()},150)};
$('arB').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.k)return arAuf(b.dataset.k);const m=$('arm-'+AR.y+'-'+pad(b.dataset.mo));if(m)m.scrollIntoView({behavior:'smooth',block:'start'})};
$('arL').onclick=e=>{const b=e.target.closest('[data-k]');if(b)arAuf(b.dataset.k)};
addEventListener('keydown',e=>{if(e.key==='Escape'&&AR.k&&$('full').hidden&&$('dlg').hidden)arZu()});
const arGeh=()=>{AR.m='z';AR.neu=true;view('abl')};$('arGo').onclick=arGeh;
// ---------- Plantafel und Archiv: bekannte Anlage erkennen und das nächste Dokument vorbereiten ----------
const vK=a=>suN(a).replace(/\b(gmbh|ag|kg|se|co|ltd|inc|spa|sa|sas|ab|nv|bv)\b/g,'').replace(/[^a-z0-9]+/g,' ').trim(),vZ=a=>suN(a).replace(/[^a-z0-9]/g,''),vKd=(a,b)=>{a=vK(a);b=vK(b);return a.length>2&&b.length>2&&(a===b||(' '+a+' ').includes(' '+b+' ')||(' '+b+' ').includes(' '+a+' '))};
// Gleiche Anlage: Kunde und Anlagennummer (oder Projektnummer) passen und widersprechen sich nicht
const vAnl=(a,b)=>{const k=vKd(a.n,b.n),A=vZ(a.anl),B=vZ(b.anl),P=vZ(a.prj),Q=vZ(b.prj),x=!!A&&A===B,y=!!P&&P===Q;if(A&&B&&!x)return false;if(P&&Q&&!y)return false;return x&&y||k&&(x||y)};
const vDok=x=>x.D.filter(d=>d.tpl&&d.kind!=='bereit').length?1:x.f.some(f=>/\.(docx|dotx|pdf)$/i.test(f.name))?2:0;
function frueher(p,L){L=(L||arListe()).filter(x=>x.von&&x.bis<(p.v||today())&&!(x.t&&x.t.vor&&x.t.vor.pid===p.id));const A=L.filter(x=>vAnl(p,x)),K=L.filter(x=>vKd(p.n,x.n));return A.length?{art:'anlage',L:A,q:A.find(x=>vDok(x)===1)||A.find(vDok)||null}:K.length?{art:'kunde',L:K,q:null}:null}
const VART={IBN:'ibn',Service:'service',Wartung:'wartung'},vName=k=>k==='wartung'?'Wartungscheckliste':k==='ibn'?'IBN-Bericht':'Servicebericht',vTage=k=>Math.round((Date.parse(k+'T12:00Z')-Date.parse(today()+'T12:00Z'))/864e5),vWann=n=>n<0?'läuft seit '+(n===-1?'gestern':-n+' Tagen'):n===0?'heute':n===1?'morgen':'in '+n+' Tagen';
const vFertig=p=>!!p.vb&&W_.list.some(t=>t.id===p.vb.t);
function vListe(tage){if(!PL||!W_)return[];const h=today(),L=arListe();return PL.liste().filter(p=>!p.k&&p.b>=h&&vTage(p.v)<=tage&&!vFertig(p)&&!p.vx).sort((a,b)=>a.v<b.v?-1:1).map(p=>({p,f:frueher(p,L)})).filter(x=>x.f)}
const vZuletzt=x=>`${x.arten.length?x.arten.join(', ')+' ':''}${arVB(x)}`;
function renderVor(){const b=$('vorCard');if(!b)return;const L=W_&&KEY?vAlle(45).slice(0,3):[];b.hidden=!L.length;b.innerHTML=L.map(({p,f})=>{if(!f)f={L:[]};const k=VART[p.art],an=f.art==='anlage',n=vTage(p.v),x=f.q||f.L[0];return`<div class="vo${n<=1&&an&&f.q&&k?' bald':''}"><div class="vt${n>1?'':' w'}">${n>1?`in<b>${n}</b>Tagen`:n===1?'Morgen':n===0?'Heute':'Läuft'}</div><div class="vx"><h2>${esc(p.n)}</h2><p><b>${esc([p.o,p.anl&&'Anlage '+p.anl].filter(Boolean).join(', '))}</b></p><p class="mut">${esc(p.art)} vom ${esc(arVB({von:p.v,bis:p.b}))}. ${!x?'':an?`An dieser Anlage warst du zuletzt: ${esc(vZuletzt(x))}.`:`Bei diesem Kunden warst du schon: ${esc(vZuletzt(x))}${x.anl?', Anlage '+esc(x.anl):''}.${p.anl||p.prj?'':' Trag die Anlagennummer ein, dann erkennt die App dieselbe Anlage.'}`}</p></div>${!x?'':`<div class="row">${an&&f.q&&k?`<button class="${n<=1?'pri':''}" data-v="ja" data-p="${esc(p.id)}">${vName(k)} vorbereiten</button>`:''}<button class="ghost" data-v="alt" data-k="${esc(x.key)}">Alte Unterlagen</button>${!an?`<button class="ghost" data-v="edit" data-p="${esc(p.id)}">Einsatz ergänzen</button>`:n>1&&f.q&&k?`<button class="ghost" data-v="ics" data-p="${esc(p.id)}">Im Kalender erinnern</button>`:''}<button class="ghost" data-v="weg" data-p="${esc(p.id)}">Ausblenden</button></div>`}</div>`}).join('')}
$('vorCard').onclick=async e=>{const b=e.target.closest('[data-v]');if(!b)return;const D=b.dataset,p=D.p&&PL.liste().find(q=>q.id===D.p);if(D.v==='alt'){arGeh();return arAuf(D.k)}if(!p)return;if(D.v==='ja')return vorbereiten(p);if(D.v==='edit')return PL.form(p.id);if(D.v==='ics')return vKal(p);p.vx=1;saveW();renderVor()};
function vKal(p){const d=new Date(p.v+'T17:00');d.setDate(d.getDate()-1);const z=d.toLocaleDateString('sv').replace(/-/g,''),s=x=>String(x).replace(/([\\,;])/g,'\\$1');download('Vorbereitung '+safeName(p.n)+'.ics',new Blob([['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//IMS IBN Bericht//DE','BEGIN:VEVENT','UID:vor-'+p.id+'@ims','DTSTAMP:'+new Date().toISOString().replace(/[-:]|\.\d+/g,''),'DTSTART:'+z+'T170000','DTEND:'+z+'T171000','SUMMARY:'+s('Morgen '+p.art+' bei '+p.n+': Dokument vorbereiten'),'DESCRIPTION:'+s('IMS IBN & Bericht öffnen. Die App fragt dann, ob sie das Dokument mit den offenen Punkten vorbereiten soll.'),'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Dokument vorbereiten','TRIGGER:PT0M','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n')],{type:'text/calendar'}))}
// Der nächste geplante Einsatz steht immer da, auch bei neuen Kunden
function vAlle(t){const L=vListe(t),h=today(),p=PL&&PL.liste().filter(p=>!p.k&&p.v>=h&&vTage(p.v)<=t&&!p.vx).sort((a,b)=>a.v<b.v?-1:1)[0];return p&&!L.some(x=>x.p.id===p.id)?[{p,f:null},...L].sort((a,b)=>a.p.v<b.p.v?-1:1):L}
// Einen Tag vorher (und solange der Einsatz läuft) fragen
async function vorFrage(){if(!KEY||!W_||!$('dlg').hidden||!$('full').hidden)return;const x=vListe(1).find(({p,f})=>f.art==='anlage'&&f.q&&VART[p.art]&&p.vs!==today());if(!x)return;const{p,f}=x,k=VART[p.art];
  const v=await ask(vTage(p.v)===1?'Morgen geht es los':vTage(p.v)===0?'Heute geht es los':'Dokument vorbereiten?',`<p><b>${esc(p.n)}</b>${p.anl?', Anlage '+esc(p.anl):''}<br>${esc(p.art)} vom ${esc(arVB({von:p.v,bis:p.b}))}</p><p>An dieser Anlage warst du schon: ${esc(vZuletzt(f.q))}. Soll ich ${k==='wartung'?'die Wartungscheckliste':'den '+vName(k)} mit den Anlagendaten und den offenen Punkten von damals vorbereiten?</p><p class="mut">Den Arbeitsnachweis (XFDF) kannst du später laden.</p>`,[['ja','Ja, vorbereiten','pri'],['spaeter','Später fragen'],['nein','Nein, nicht für diesen Einsatz']]);
  if(!KEY)return;if(v==='ja')return vorbereiten(p);if(v==='nein')p.vx=1;else p.vs=today();saveW();renderVor()}
// Nur Daten der Anlage: keine Zeiten, keine Ansprechpartner, keine alten Texte, Bilder oder Haken
const VKEY=new Set(['firma','projanl','bez','adresse','strasse','ort','land','projekt','anlage','betreiber','typ','liefer']),VSER=/serien|serial/i;
async function vorLesen(x,k){const D=x.D.filter(d=>d.tpl&&d.kind!=='bereit'),V=await vorl();if(D.length){const w=k==='wartung',d=D.find(d=>(d.kind==='wartung')===w)||D[0];return withDoc(d.id,async()=>{const{blob}=await buildDocx(),r=AN.auswerten(await AN.docxSecs(new Uint8Array(await blob.arrayBuffer())),V.fix),v={};let ser='';for(const q of S.points){const s=ZT.srcFor(q),t=((S.ans[q.id]||{}).text||'').trim();if(!t)continue;if(VKEY.has(s)&&!v[s])v[s]=t;if(VSER.test(q.label)&&!ser)ser=t}const e=S.eid&&ZT.ein(S.eid),y=e?ZT.src(e):{};for(const s of VKEY)if(!v[s]&&y[s])v[s]=y[s];const an=S.points.find(p=>p.virt);return{grp:AN.stichpunkte(r),v,ser,lang:S.lang,mess:await messRows(),vals:an&&vals(an).some(q=>q!=null)?[...vals(an)]:null,name:vName(d.kind)}})}
  let f=null,r=null,err='';for(const q of x.f.filter(f=>/\.(docx|dotx|pdf)$/i.test(f.name))){try{const b=await getB('x:'+q.id),s=/\.pdf$/i.test(q.name)?await AN.pdfSecs(b,V.titel):await AN.docxSecs(b);if(!s.some(z=>z.h))continue;const o=AN.auswerten(s,V.fix);if(!f||o.wartung===(k==='wartung')){f=q;r=o;if(o.wartung===(k==='wartung'))break}}catch(e){err=e.message}}
  if(!f)throw new Error('In den alten Unterlagen ist kein lesbarer Bericht und keine Checkliste von IMS.'+(err?' '+err:''));const h=r.kopf||{},v={};if(h.kunde)v.firma=h.kunde;if(h.projekt)v[/\//.test(h.projekt)?'projanl':'projekt']=h.projekt;if(h.anlage)v.anlage=h.anlage;if(h.typ)v.bez=v.typ=h.typ;return{grp:AN.stichpunkte(r),v,ser:'',lang:/maintenance|commissioning|service report/i.test((r.titel||[]).join(' '))?'en':'de',mess:[],vals:null,name:f.name}}
let vLauf=false;
async function vorbereiten(p){if(vLauf)return;const k=VART[p.art],f=frueher(p);if(!k||!f||!f.q)return;if(!langsOf(k).length){await ask('Vorlage fehlt','<p>Lade zuerst unter „Mehr“ dein Vorlagenpaket.</p>',[['ok','Verstanden','pri']]);return}vLauf=true;full('Dokument wird vorbereitet','<p class="mut">Lese den letzten Stand der Anlage …</p>');
  try{flushMeta();await saveQ;const x=f.q,o=await vorLesen(x,k);if(!KEY)return;const L=langsOf(k),lang=L.includes(o.lang)?o.lang:L[0],anl=p.anl||x.anl||'',prj=p.prj||x.prj||'';await newTrip(true);const t=trip();t.n=1;await newDoc({kind:k,lang});if(!KEY)return;
    S.vk=[p.n,prj,anl].join('|');t.vor={pid:p.id,n:p.n,anl,prj,v:p.v,b:p.b,nm:safeName(['Vorbereitet',p.n.split(/\s+/).slice(0,2).join(' '),anl].filter(Boolean).join(' '))};t.name=t.vor.nm;
    const v={...o.v};if(!v.firma||!vKd(p.n,v.firma))v.firma=p.n;if(anl)v.anlage=anl;if(prj)v.projekt=prj;if(prj||anl)v.projanl=[prj,anl].filter(Boolean).join(' / ');if(!v.bez&&x.typ)v.bez=x.typ;v.auftrag=p.auf||'';v.monat=p.v.slice(5,7)+'/'+p.v.slice(0,4);v.tech=mich().voll;let n=0;
    for(const q of S.points){const s=ZT.srcFor(q),w=s&&v[s]||VSER.test(q.label)&&o.ser||'';if(!w)continue;const a=A(q.id);if((a.text||'').trim())continue;a.text=w;a.auto=w;a.vor=1;n++}
    const q=S.points.find(p=>p.virt),mk=Object.keys(W_.anl||{}).find(z=>{const[a,b,c]=z.split('|');return vAnl({n:p.n,anl,prj},{n:a,prj:b,anl:c})}),vl=o.vals||mk&&W_.anl[mk];if(q&&vl){A(q.id).vals=q.rows.map((_,i)=>vl[i]??null);applyAnl()}
    altD={did:S.did,name:o.name,d:arD(x.bis),grp:o.grp.map(g=>({...g,p:g.p.map(z=>({...z,an:SELG.test(g.art)}))})),mess:o.mess||[],neu:[],sel:{},einheit:'mm',tol:'',notiz:''};const u=uebN();altSave();if(u)altUeb();
    p.vb={t:t.id,at:today()};saveW();saveMeta();syncDoc();closeFull();setFocus(false);renderAll();view('fill');
    await ask(vName(k)+' ist vorbereitet',`<p><b>${esc(p.n)}</b>${anl?', Anlage '+esc(anl):''}</p><ul><li>${n===1?'1 Angabe':n+' Angaben'} zur Anlage übernommen</li><li>${u?(u===1?'1 offener Punkt':u+' offene Punkte')+' vom '+esc(arD(x.bis))+' eingetragen':'Beim letzten Mal war nichts offen'}</li>${q&&vl?'<li>Ausstattung der Anlage übernommen</li>':''}</ul><p class="mut">Lade den Arbeitsnachweis (XFDF und PDF), sobald du ihn hast. Die App ordnet ihn diesem Dokument zu.</p>`,[['ok','Verstanden','pri']])}
  catch(e){if(KEY){closeFull();await ask('Nicht vorbereitet',`<p>${esc(e.message)}</p>`,[['ok','Schließen','pri']])}}finally{vLauf=false}}
// Später geladener Arbeitsnachweis: zum vorbereiteten Dokument, auch wenn gerade ein anderer Auftrag offen ist
const vOffen=t=>!!t&&!!t.vor&&!t.fertig&&t.docs.some(d=>!d.eid&&d.kind!=='bereit'),vXf=id=>{const e=ZT.ein(id),x=e&&ZT.src(e);return x?{n:x.firma,anl:x.anlage,prj:x.projekt}:null};
async function vorZu(ids){if(add&&add.kind)return;const x=ids.length===1&&vXf(ids[0]);if(!x)return;const t=trip(),pa=q=>vAnl(q.vor,x)||(!q.vor.anl&&!q.vor.prj&&vKd(q.vor.n,x.n)),z=W_.list.filter(vOffen).filter(pa).sort((a,b)=>Math.abs(vTage(a.vor.v))-Math.abs(vTage(b.vor.v)))[0];
  if(z){if(z!==t)await openTrip(z.id);const d=z.docs.find(d=>!d.eid&&d.kind!=='bereit');if(d&&d.id!==S.did)await openDoc(d.id);return}
  if(vOffen(t)){const v=await ask('Passt der Arbeitsnachweis?',`<p>Vorbereitet ist <b>${esc(t.vor.n)}${t.vor.anl?', Anlage '+esc(t.vor.anl):''}</b>.<br>Der Arbeitsnachweis ist für <b>${esc(x.n||'unbekannt')}${x.anl?', Anlage '+esc(x.anl):''}</b>.</p>`,[['neu','Neuen Auftrag anlegen','pri'],['da','Trotzdem hier verwenden']]);if(KEY&&v!=='da')await newTrip(true)}}

function ablLock(){OR.h=null;OR.ok=false;OR.lauf=false;OR.msg='';clearTimeout(abT);AB.n++;for(const u of AB.url)URL.revokeObjectURL(u);AB.url=[];AB.j=AB.k=AB.d='';AR.n++;for(const u of Object.values(AR.cov))if(u)URL.revokeObjectURL(u);Object.assign(AR,{m:'z',y:0,q:'',f:'',k:'',cov:{},neu:true});$('arQ').value='';document.body.classList.remove('auswahl');for(const i of['arB','arL','arD','arF','arY'])$(i).innerHTML='';$('vorCard').hidden=true;$('vorCard').innerHTML='';for(const i of['abKopf','abW','abB','ordHin'])$(i).innerHTML=''}
$('abGo').onclick=()=>view('abl');$('abBack').onclick=()=>view('set');LAP.addEventListener('change',()=>{if(KEY&&W_){renderAbl();renderOrd()}});

// ---------- Abgleich zwischen Handy und Laptop (sync.js), nur wenn eingeschaltet ----------
const SYN={zuletzt:'',busyT:0};
for(const x of['input','keydown'])addEventListener(x,()=>{SYN.busyT=Date.now()},true);
const synZeit=t=>{const m=Math.round((Date.now()-t)/6e4);return m<1?'gerade eben':m<60?'vor '+(m===1?'1 Minute':m+' Minuten'):'am '+new Date(t).toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' Uhr'};
function synZeig(){if(!SY)return;const s=SY.stand(),an=SY.verbunden(),b=$('syB');b.hidden=!an||(!LAP.matches&&!/^(frage|fehler)$/.test(s.s));b.className='iconbtn sy-'+s.s;const T={lauf:s.t||'Gleiche ab …',ok:s.t||'Abgeglichen '+(s.last?synZeit(s.last):''),offline:s.t,frage:s.t,fehler:s.t}[s.s]||'';b.title=T;b.setAttribute('aria-label','Abgleich: '+T);
  if(!KEY)return;$('syBox').innerHTML=!SY.an()?'<p class="note">Der Abgleich ist vorbereitet, aber noch nicht mit einer Dropbox-App verknüpft.</p>':an?`<p class="syS sy-${s.s}" role="status"><i></i><span><b>${esc(T)}</b><small>${esc(['Dropbox',s.mail].filter(Boolean).join(', '))}${s.offen?' · '+(s.offen===1?'1 Änderung wird':s.offen+' Änderungen werden')+' noch gesendet':''}</small></span></p><div class="row">${s.s==='frage'?'<button data-sy="frage" class="pri">Widersprüche ansehen</button>':'<button data-sy="jetzt">Jetzt abgleichen</button>'}<button data-sy="aus" class="ghost">Trennen</button></div><p class="mut">Am iPhone gleicht die App nur ab, solange sie offen ist.</p>`:`${s.t?`<p class="note">${esc(s.t)}</p>`:''}<p class="mut">Fang am Handy an und mach am Laptop weiter. Alles wird auf dem Gerät verschlüsselt, bevor es in dein Dropbox geht. Dropbox kann nichts davon lesen.</p><button data-sy="an" class="pri" style="width:100%">Mit Dropbox verbinden</button>`}
if(SY){SY.attach({tx:ktx,kkeys,getB,getJ,putJ,enc:encB,key:()=>KEY,zeig:synZeig,offen:()=>'doc:'+S.did,
  // Offenes Dokument unter seinem eigenen Namen ablegen, aber nur wenn sich etwas geändert hat
  async flush(){if(!KEY||SW||!W_)return;flushMeta();const o=snapS();delete o.set;const s=JSON.stringify(o);if(o.did&&docIdx()&&s!==SYN.zuletzt){SYN.zuletzt=s;await queue(()=>putJ('doc:'+o.did,o))}await saveQ},
  stand:()=>{const o={...S,set:0,idx:0};return JSON.stringify([o,W_,ZT&&ZT.roh(),altD])},
  belegt:()=>!!SW||!!add||sigOn||!$('dlg').hidden||!$('full').hidden||!!(OR&&OR.lauf)||vLauf||recWant||!!rec||!!(WH&&WH.listening)||Date.now()-SYN.busyT<5000,
  dateiNeu(k){const id=k.slice(k.indexOf(':')+1);delete rowsCache[id];if(urls[id]){URL.revokeObjectURL(urls[id]);delete urls[id]}AR.cov={}},
  erstes(w,r,l){w.list=w.list.filter(t=>t.docs.length||Object.keys(t.rk||{}).length||(t.box||[]).length||(t.sl||[]).length||(r.list||[]).some(x=>x.id===t.id));if(!w.list.some(t=>t.id===w.act&&t.docs.length))w.act=r.act;return w},
  // Neuen Stand in einem Zug speichern und neu anzeigen. Hat sich inzwischen etwas geändert, passiert nichts.
  async uebernehmen(S0,puts,K){await saveQ;if(!KEY||SY_ZU||this.stand()!==S0||this.belegt())return false;SY_ZU=true;const did=S.did,ak=document.activeElement,fo=ak&&ak.id==='ans'?[ak.selectionStart,S.points[S.idx]&&S.points[S.idx].id]:null;
    try{await ktx(puts,[]);if(!KEY)return true;clearTimeout(mt);clearTimeout(altT);const w=await getJ('wsp');
      let n=did&&w.list.some(t=>t.docs.some(d=>d.id===did))?did:null;if(!n){const t=w.list.find(t=>t.id===w.act)||w.list[0];n=t&&t.docs[0]?t.docs[0].id:null}
      const m=n?await getJ('doc:'+n):null;if(!KEY)return true;S=m?{...fresh(),...m,set:S.set,did:n,idx:Math.min(n===did?S.idx:m.idx||0,Math.max(0,(m.points||[]).length-1))}:blankS();tplBytes=S.tplName?await getB('dt:'+n):null;altD=null;lastCur='';SYN.zuletzt='';for(const k in rowsCache)delete rowsCache[k];
      await loadTrips();if(ZT)await ZT.unlock();await saveQ}finally{SY_ZU=false}
    if(!KEY)return true;flushMeta();AR.cov={};KO.setOwn(W_.own||[]);renderAll();neuZeig();if(fo&&S.points[S.idx]&&S.points[S.idx].id===fo[1]){const e=$('ans');e.focus({preventScroll:true});try{e.setSelectionRange(fo[0],fo[0])}catch(x){}}return true},
  widerspruch:K=>synFrage(K)})}
// Beide Geräte haben dieselbe Stelle verschieden ausgefüllt
function synFrage(K){if(!KEY||!K.length)return;const hier=SY.geraet(),W=K.map(()=>''),wert=(x,v)=>{const p=x.p;if(v==null||v==='')return'leer';if(p[2]==='vals'||p[2]==='check'){const q=((x.L||{}).points||[]).find(q=>q.id===p[1]);if(p[2]==='check')return q&&q.opts?(q.opts[v]||{}).label||String(v):v===true?'Ja':v===false?'Nein':String(v);const g=v=>v==null?'leer':q&&q.virt?(v?'Nein':'Ja'):OPT5[v]||String(v);return Array.isArray(v)?v.map(g).join(', '):g(v)}return/^\d{4}-\d\d-\d\d$/.test(v)?v.split('-').reverse().join('.'):typeof v==='object'?JSON.stringify(v):String(v)},
  name=x=>{const p=x.p;if(x.k.startsWith('doc:')){const id=x.k.slice(4),t=W_.list.find(t=>t.docs.some(d=>d.id===id)),d=t&&t.docs.find(d=>d.id===id),q=((x.L||{}).points||[]).find(q=>q.id===p[1]),e=d&&d.eid&&ZT.ein(d.eid);return[[KN[d&&d.kind]||'Dokument',e?ZT.src(e).firma:t&&t.vor?t.vor.n:''].filter(Boolean).join(', '),(q?q.label:'Punkt')+(p[2]==='vals'&&q&&q.rows?': '+(q.rows[+p[3]]||''):'')]}
    if(x.k==='zeit'){const e=(x.L.list||[]).find(e=>e.id===p[1]);return['Zeiten'+(e?', '+(ZT.src(e).firma||e.name||''):''),String(p[3]).slice(0,10).split('-').reverse().join('.')+', '+({s:'Start',k:'Ankunft beim Kunden',x:'Fertig beim Kunden',e:'Ende',p:'Pause in Minuten',n:'Notiz'}[p[4]]||'')]}
    if(p[0]==='plan'){const q=(x.L.plan||[]).find(q=>q.id===p[1]);return['Planung'+(q&&q.n?', '+q.n:''),{n:'Kunde oder Einsatz',v:'Beginn',b:'Ende',art:'Art',anl:'Anlagennummer',prj:'Projektnummer',auf:'Auftragsnummer',o:'Ort'}[p[2]]||'']}return['Reisekosten','Angabe zur Abrechnung']};
  const zeig=()=>{$('fuIn').innerHTML=`<p>Diese Stellen hast du auf beiden Geräten verschieden ausgefüllt. Was soll gelten?</p>`+K.map((x,i)=>{const[a,b]=name(x),bt=(w,t,v)=>`<button data-i="${i}" data-w="${w}" aria-pressed="${W[i]===w}"><small>${esc(t)}</small><span>${esc(v)}</span></button>`,and=x.g===hier?'Anderes Gerät ('+x.g+')':x.g;return`<section class="card syK"><small class="mut">${esc(a)}</small><h3>${esc(b)}</h3><div>${bt('l','Dieses Gerät ('+hier+')',wert(x,x.l))}${bt('r',and,wert(x,x.r))}</div>${x.k.startsWith('doc:')&&x.p[2]==='text'?`<button class="sm ghost" data-i="${i}" data-w="b" aria-pressed="${W[i]==='b'}">Beide Texte behalten</button>`:''}</section>`}).join('');const f=$('fuB').querySelector('.pri');if(f)f.disabled=W.some(w=>!w)};
  full(K.length===1?'Ein Widerspruch':K.length+' Widersprüche','',[['Später','ghost',()=>{closeFull();synZeig()}],['Übernehmen','pri',()=>{closeFull();SY.waehle(K.map((x,i)=>({...x,w:W[i]})))}]]);$('fuIn').onclick=e=>{const b=e.target.closest('[data-w]');if(b){W[+b.dataset.i]=b.dataset.w;zeig()}};zeig()}
// Einrichten: Anmeldung bei Dropbox, danach das Abgleich-Passwort
async function synAn(){const alt=isIOS&&(navigator.standalone||matchMedia('(display-mode: standalone)').matches);
  full('Mit Dropbox verbinden',`<p>Die App bekommt nur einen eigenen Ordner in deinem Dropbox, an andere Dateien kommt sie nicht heran.</p><p class="note">Kläre mit deiner Firma, ob verschlüsselte Kundendaten bei Dropbox liegen dürfen.</p><p class="mut">Mach vorher eine Sicherungskopie, wenn auf diesem Gerät schon Aufträge sind.</p><div id="syC"${alt?'':' hidden'}><ol class="syO"><li>Tippe auf „Dropbox öffnen“ und erlaube den Zugriff.</li><li>Kopiere den Code, den Dropbox anzeigt.</li><li>Komm hierher zurück und füge ihn ein.</li></ol><button id="syO" style="width:100%">Dropbox öffnen</button><label for="syCo" style="margin-top:12px">Code von Dropbox</label><input id="syCo" autocomplete="off" autocapitalize="off" spellcheck="false"></div>${alt?'':'<button class="sm ghost" id="syH">Es klappt nicht? Mit Code verbinden</button>'}<div class="msg" id="syM" role="status"></div>`,[['Abbrechen','',()=>closeFull()],[alt?'Weiter':'Bei Dropbox anmelden','pri',async e=>{const b=e.target;if(!$('syC').hidden){const c=$('syCo').value.trim();if(!c){$('syM').textContent='Füge zuerst den Code ein.';return}b.disabled=true;$('syM').textContent='Prüfe …';await synCode(c,b);return}b.disabled=true;const u=await SY.start(false);flushMeta();await saveQ;location.href=u}]]);
  let u='';const vor=()=>SY.start(true).then(x=>u=x);if(alt)vor();$('syO').onclick=()=>{if(u)window.open(u,'_blank','noopener,noreferrer')};if(!alt)$('syH').onclick=async()=>{await vor();$('syC').hidden=false;$('syH').hidden=true;$('fuB').querySelector('.pri').textContent='Weiter'}}
async function synCode(c,b){try{const a=await SY.einloesen(c);if(KEY)synPw(a)}catch(e){if(!KEY)return;if(b){b.disabled=false;$('syM').textContent=e.message}else ask('Nicht verbunden',`<p>${esc(e.message)}</p>`,[['ok','Schließen','pri']])}}
function synPw(a){const da=!!a.T;full(da?'Abgleich-Passwort eingeben':'Abgleich-Passwort festlegen',(da?'<p>In deinem Dropbox liegen schon Daten der App. Gib das Abgleich-Passwort ein, das du auf dem ersten Gerät festgelegt hast.</p><p class="mut">Was auf diesem Gerät schon steht, bleibt erhalten und wird dazugelegt.</p>':'<p>Damit werden deine Daten verschlüsselt, bevor sie in Dropbox landen. Du brauchst es nur, wenn du ein weiteres Gerät verbindest.</p><p class="note">Schreib es dir auf. Niemand kann es wiederherstellen.</p>')+`<label for="syP">Abgleich-Passwort${da?'':' (mindestens 10 Zeichen)'}</label><input id="syP" type="password" autocomplete="off">${da?'':'<label for="syQ" style="margin-top:10px">Wiederholen</label><input id="syQ" type="password" autocomplete="off">'}<div class="msg" id="syM" role="status"></div>`,[['Abbrechen','',()=>closeFull()],['Abgleich starten','pri',async e=>{const b=e.target,m=$('syM'),p=$('syP').value;if(!da&&p.length<10){m.textContent='Mindestens 10 Zeichen.';return}if(!da&&p!==$('syQ').value){m.textContent='Die Passwörter stimmen nicht überein.';return}b.disabled=true;m.textContent='Bitte warten …';try{await SY.verbinden(a,p);if(!KEY)return;closeFull();synZeig();view('set');$('secSy').open=true}catch(x){if(KEY){m.textContent=x.message;b.disabled=false}}}]])}
if(SY){$('secSy').addEventListener('click',async e=>{const b=e.target.closest('[data-sy]');if(!b)return;const v=b.dataset.sy;if(v==='an')synAn();else if(v==='jetzt')SY.runde();else if(v==='frage')synFrage(SY.wart());else if(v==='aus'){const q=await ask('Abgleich trennen?','<p>Auf diesem Gerät bleibt alles erhalten.</p><p class="mut">Du kannst auch die verschlüsselten Daten in Dropbox löschen. Dann endet der Abgleich auf allen Geräten.</p>',[['nein','Verbunden bleiben','pri'],['ja','Nur dieses Gerät trennen'],['alles','Trennen und in Dropbox löschen']]);if(q!=='ja'&&q!=='alles'||!KEY)return;try{await SY.trennen(q==='alles')}catch(x){ask('Nicht getrennt',`<p>${esc(x.message)}</p>`,[['ok','Schließen','pri']])}synZeig()}});
  $('syB').onclick=()=>{if(SY.stand().s==='frage')synFrage(SY.wart());else{view('set');$('secSy').open=true;$('secSy').scrollIntoView({block:'center'})}};LAP.addEventListener('change',()=>KEY&&synZeig());setInterval(()=>{if(KEY&&SY.verbunden()&&document.visibilityState==='visible')synZeig()},60000)}
const synStart=()=>{if(!SY)return;SYN.zuletzt='';SY.unlock().then(()=>{if(!KEY)return;synZeig();const c=SY.rueck();if(c)synCode(c)})};
if(SY&&SY.fremd()){const c=SY.fremd();setTimeout(()=>{$('lockErr').innerHTML=`Kopiere diesen Code und füge ihn in der App auf deinem Home-Bildschirm ein:<br><b style="user-select:all;word-break:break-all">${esc(c)}</b>`},300)}

// ---------- Nur ein Fenster darf die Daten bearbeiten ----------
let FEN=null;const FK='BroadcastChannel'in window?new BroadcastChannel('ims-fenster'):null;
if(FK)FK.onmessage=async e=>{if(e.data!=='frei'||!FEN)return;if(KEY){try{flushMeta();if(!SW)await storeCur();await saveQ}catch(x){}showLock('Die App ist jetzt in einem anderen Fenster offen. Entsperre, um hier weiterzumachen.')}fenFrei()};
const fenFrei=()=>{if(FEN){FEN();FEN=null}};
async function fenHol(){if(FEN||!navigator.locks||!FK)return;const nimm=o=>new Promise(r=>navigator.locks.request('ims-fenster',o,l=>{if(!l){r(false);return}return new Promise(f=>{FEN=f;r(true)})}).catch(()=>r(false)));if(await nimm({ifAvailable:true}))return;FK.postMessage('frei');const c=new AbortController(),t=setTimeout(()=>c.abort(),4000);if(await nimm({signal:c.signal})){clearTimeout(t);return}await nimm({steal:true})}

// ---------- Seite „Messwerte“ (mess.js): alle Dateien und Kanäle des offenen Dokuments ----------
const MW=window.IMSMess;let mwE=null,mwQ=[],mwN=0,mwF='alle',mwV=null;
const mwS=()=>S.mw||(S.mw={tol:.1,sys:'',f:{}});
// Welche Dateien liegen im Bericht unter Messwerte?
async function mwLade(){const L=[],s=S.mw||{f:{}};for(const p of S.points)for(const f of(S.ans[p.id]?.files||[]))if(f.kind==='data'){const rows=await getJ('f:'+f.id);if(!rows)continue;const T=MW.lese(rows),c={...MW.rate(T),...(s.f[f.id]||{})};L.push({id:f.id,pid:p.id,name:f.name,rows,T,c,aus:!!c.aus})}return L}
const mwRechne=L=>MW.rechne(L.filter(q=>!q.aus),S.mw&&S.mw.tol!=null?S.mw.tol:.1);
async function mwZeig(){if(!KEY||document.body.dataset.view!=='mw')return;const n=++mwN,did=S.did,L=await mwLade();if(n!==mwN||!KEY||did!==S.did)return;mwQ=L;mwE=mwRechne(L);
  let alt=null;try{const h=(await altLoad()).mess.length?{mess:altD.mess,d:altD.d}:await altHist();if(h&&h.mess&&h.mess.length){const E=MW.rechne(h.mess.map((m,i)=>{const T=MW.lese(m.rows);return{id:i,name:m.name,T,c:MW.rate(T)}}),mwE.tol);if(E.lw)alt={d:h.d,E}}}catch(e){}if(n!==mwN||!KEY)return;mwV=alt;mwMal()}
function mwMal(){const E=mwE,s=S.mw||{tol:.1,sys:''},u=MW.urteil(E),mp=S.points.some(p=>p.type==='mess'),IC={ok:'M5 12.5l4.5 4.5L19 7.5',aus:'M12 7v6M12 17v.01','prüf':'M12 7v6M12 17v.01',leer:'M7 15l4-5 3 3 5-7'};
  const kf=(n,w,t,c)=>`<div class="${c||''}"><small>${n}</small><b>${w}</b><span>${t}</span></div>`,v=mwV&&mwV.E.lw,df=v&&E.lw?E.lw.l.nlp-v.l.nlp:null;
  $('mwE').innerHTML=`<div class="mwu ${u[0]}"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[u[0]]}"/></svg></i><div><h2>${esc(u[1])}</h2><p class="mut">${E.M.length?`${E.KN.length===1?'1 Kanal':E.KN.length+' Kanäle'}, ${E.SW.length===1?'1 Dicke':E.SW.length+' Dicken'} von ${MW.f(E.SW[0],3)} bis ${MW.f(E.SW[E.SW.length-1],3)} mm, Toleranz ±${MW.f(E.tol,2)} %`:mp?'Lade die Messdateien der Anlage. Die App prüft jede einzelne Messung.':S.did?'Dieses Dokument hat keinen Punkt für Messwerte. Öffne einen IBN-, Service- oder Wartungsauftrag.':'Beginne zuerst einen Auftrag. Die Messwerte gehören zu seinem Bericht.'}</p></div></div>
  ${E.W.length?`<details class="mww"><summary>${E.W.length===1?'1 Wert ist nicht lesbar und fehlt in der Auswertung':E.W.length+' Werte sind nicht lesbar und fehlen in der Auswertung'}</summary><ul>${E.W.slice(0,30).map(x=>`<li>${esc(x.q)}, Zeile ${x.z}: ${esc(x.g)}<br><small class="mut">${esc(x.t.slice(0,90))}</small></li>`).join('')}</ul></details>`:''}${E.F.map(x=>`<p class="note">${esc(x)}. Bitte unter „Dateien und Kanäle“ prüfen.</p>`).join('')}
  ${E.M.length?`<div class="mwk">${kf('Größte Abweichung',MW.sg(E.w.p,3)+' %',esc(E.w.k)+', Soll '+MW.f(E.w.s,3)+' mm',E.w.aus?'rot':'')}${kf('Linearitätsfehler',E.lw?MW.f(E.lw.l.nlp,3)+' %':'–',E.lw?esc(E.lw.k)+(df!=null?`, vorher ${MW.f(v.l.nlp,3)} %`:''):'braucht drei Dicken')}${kf('Größte Streuung',E.sd?MW.f(E.sd.v,3)+' %':'–',E.sd?esc(E.sd.g.k)+', Soll '+MW.f(E.sd.g.s,3)+' mm':'braucht Wiederholungen')}${kf('Außerhalb',E.aus+' von '+E.M.length,E.aus?esc([...new Set(E.M.filter(m=>m.aus).map(m=>m.k))].slice(0,3).join(', ')):'keine Messung',E.aus?'rot':'')}</div>
  <div class="row mwb"><button class="pri" data-m="txt">Ergebnis in den Bericht</button><button data-m="xl">Messwerttabelle (Excel)</button><button data-m="pdf">PDF für den Kunden</button></div><div class="msg" id="mwM" role="status"></div>`:''}`;
  $('mwD').hidden=!E.M.length;$('mwD').innerHTML=E.M.length?`<h2>Abweichung vom Sollwert in %</h2>${MW.legende(E)}<div class="mwp">${MW.svg(E,LAP.matches?760:innerWidth>700?700:358,LAP.matches?330:innerWidth>700?320:270)}<div class="mwt" hidden></div></div><p class="mut">Jeder Punkt ist eine Messung. Die Linie verbindet die Mittelwerte, die grüne Fläche ist die Toleranz.</p>`:'';
  $('mwQ').innerHTML=`<h2>Dateien und Kanäle</h2><div class="rf"><div><label for="mwSy">Name des Messsystems</label><input id="mwSy" value="${esc(s.sys||'')}" placeholder="zum Beispiel Dickenmessung 1" autocomplete="off"></div><div><label for="mwTo">Toleranz ± %</label><input id="mwTo" inputmode="decimal" value="${esc(String(s.tol??.1).replace('.',','))}"></div></div>
  ${mwQ.map((q,i)=>{const c=q.c,o=(sel,L)=>L.map(([v,t])=>`<option value="${v}"${v===sel?' selected':''}>${esc(t)}</option>`).join(''),N=q.T.cols.filter(x=>x.num),eh=[['','bitte wählen'],['mm','mm'],['µm','µm (my)']];return`<div class="mwf${q.aus?' zu':''}"><div class="mh"><b>${esc(q.name)}</b><label class="chk"><input type="checkbox" data-a="${i}"${q.aus?'':' checked'}><span>auswerten</span></label></div>${q.aus?'':`<div class="rf"><div><label>Sollwert steht in</label><select data-s="${i}">${o(c.s,[[-1,'bitte wählen'],...N.map(x=>[x.i,x.name])])}</select></div><div><label>Einheit Soll</label><select data-e="${i},eS">${o(c.eS,eh)}</select></div></div><div class="mwc"><label>Messkanäle</label><div>${N.filter(x=>x.i!==c.s).map(x=>`<button class="sm" data-k="${i},${x.i}" aria-pressed="${c.k.includes(x.i)}">${esc(x.name)}</button>`).join('')||'<span class="mut">keine weiteren Zahlenspalten</span>'}</div></div><div class="rf"><div><label>Einheit der Kanäle</label><select data-e="${i},eI">${o(c.eI,eh)}</select></div></div>`}</div>`}).join('')}
  ${mp?`<label class="drop${mwQ.length?'':' main'}" style="margin-top:12px">${mwQ.length?'Weitere Messdateien laden':'Messdateien laden (CSV, TXT, Excel)'}<input type="file" id="mwU" multiple accept=".csv,.txt,.tsv,.xlsx,text/csv,text/plain"></label>`:''}<div class="msg" id="mwUm" role="status"></div>`;mwTab()}
function mwTab(){const E=mwE,b=$('mwT');b.hidden=!E.M.length;if(b.hidden){b.innerHTML='';return}const bl=E.M.some(m=>m.b),L=mwF==='aus'?E.M.filter(m=>m.aus):E.M,z=(v,c)=>`<td class="${c||''}">${v}</td>`;
  b.innerHTML=`<div class="mh"><h2>Messwerttabelle</h2><div class="seg" role="group" aria-label="Tabelle">${[['alle','Einzelmessungen'],['mit','Je Dicke'],...(E.aus?[['aus','Nur außerhalb']]:[])].map(([k,n])=>`<button data-f="${k}" aria-pressed="${mwF===k}">${n}</button>`).join('')}</div></div><div class="scroll mwx">${mwF==='mit'?`<table><thead><tr><th>Soll mm</th><th>Kanal</th><th>Anzahl</th><th>Mittelwert mm</th><th>Abw. µm</th><th>Abw. %</th><th>Streuung µm</th><th>Größte Einzelabw. %</th></tr></thead><tbody>${E.G.map(g=>`<tr class="${g.aus?'aus':''}">${z(MW.mm(g.s))}${z(esc(g.k),'t')}${z(g.n)}${z(MW.mm(g.m))}${z(MW.sg(g.d,2))}${z(MW.sg(g.p,3))}${z(MW.f(g.sd,2))}${z(MW.sg(g.mx,3),'w')}</tr>`).join('')}</tbody></table>`:`<table><thead><tr><th>Soll mm</th><th>Kanal</th>${bl?'<th class="t">Bleche</th>':''}<th>Nr.</th><th>Ist mm</th><th>Abw. µm</th><th>Abw. %</th><th class="t">Status</th></tr></thead><tbody>${L.slice(0,600).map(m=>`<tr class="${m.aus?'aus':''}">${z(MW.mm(m.s))}${z(esc(m.k),'t')}${bl?z(esc(m.b),'t'):''}${z(m.n)}${z(MW.mm(m.i))}${z(MW.sg(m.d,2))}${z(MW.sg(m.p,3),'w')}${z(m.p==null?'nicht bewertet':m.aus?'✕ außerhalb':'✓ in Ordnung','t s')}</tr>`).join('')}</tbody></table>`}</div>${mwF!=='mit'&&L.length>600?`<p class="mut">Hier stehen die ersten 600 von ${L.length} Messungen. In der Excel-Datei stehen alle.</p>`:''}`}
const mwKopf=()=>{const e=S.eid&&ZT.ein(S.eid),x=e?ZT.src(e):{};return{x,kopf:[['Kunde',x.firma],['Anlage',x.anlage],['Projekt',x.projekt],['Auftrag',x.einsatz],['Anlagentyp',x.typ],['Datum',deT()]],titel:[x.firma,x.anlage&&'Anlage '+x.anlage].filter(Boolean).join(', ')}};
async function mwXlsx(L,E){const k=mwKopf();return PL.mappe(MW.xl(E,{kopf:k.kopf,sys:S.mw&&S.mw.sys,roh:L.filter(q=>!q.aus)}))}
const mwName=()=>{const{x}=mwKopf();return safeName(['Messwerttabelle',x.projekt,x.anlage,S.mw&&S.mw.sys].filter(Boolean).join(' '))};
if(MW){$('mwGo').onclick=()=>view('mw');$('mwBack').onclick=()=>view('set');
  $('mwE').onclick=async e=>{const b=e.target.closest('[data-m]');if(!b||!mwE)return;const m=$('mwM'),D=b.dataset.m;b.disabled=true;try{if(D==='xl'){m.textContent='Datei wird erstellt …';download(mwName()+'.xlsx',await mwXlsx(mwQ,mwE));m.textContent='';haken('Tabelle erstellt')}
    else if(D==='pdf'){m.textContent='PDF wird erstellt …';let lo='';try{lo=localStorage.getItem('ims-logo')||''}catch(x){}const k=mwKopf(),en=S.lang==='en',EN={Kunde:'Customer',Anlage:'Plant',Projekt:'Project',Auftrag:'Order',Anlagentyp:'Type',Datum:'Date'},y=await MW.pdf(mwE,{...k,kopf:en?k.kopf.map(([a,q])=>[EN[a],q]):k.kopf,sys:S.mw&&S.mw.sys,en,heute:deT()},pdfSafe,lo);m.textContent='';await zeigePdf('Messergebnisse für den Kunden',y,mwName().replace('Messwerttabelle','Messergebnisse')+'.pdf')}
    else{const p=S.points.find(p=>p.type==='mess'&&mwQ.some(q=>q.pid===p.id));if(!p)return;const a=A(p.id),t=MW.text(mwE,S.mw&&S.mw.sys,S.lang==='en'),alt=S.mw&&S.mw.txt,v=(a.text||'').trim();a.text=alt&&v.includes(alt)?v.replace(alt,t):[v,t].filter(Boolean).join('\n');mwS().txt=t;saveMeta();renderAll();m.textContent='Steht jetzt unter „'+p.label+'“.';haken('Im Bericht')}}catch(x){m.textContent='Fehler: '+x.message}b.disabled=false};
  const setz=(q,o)=>{mwS().f[q.id]={...(S.mw.f[q.id]||{}),...o};saveMeta();mwZeig()};
  $('mwQ').addEventListener('change',async e=>{const x=e.target,D=x.dataset;if(x.id==='mwTo'){const v=parseFloat(x.value.replace(',','.'));if(!(v>0&&v<=100)){x.classList.add('bad');$('mwUm').textContent='Die Toleranz muss eine Zahl über 0 sein.';return}mwS().tol=v;saveMeta();return mwZeig()}if(x.id==='mwSy'){mwS().sys=x.value.trim();saveMeta();return}
    if(D.a!=null)return setz(mwQ[D.a],{aus:!x.checked});if(D.s!=null){const q=mwQ[D.s];return setz(q,{s:+x.value,k:q.c.k.filter(k=>k!==+x.value)})}if(D.e){const[i,k]=D.e.split(',');return setz(mwQ[i],{[k]:x.value})}
    if(x.id==='mwU'){const fs=[...x.files],m=$('mwUm'),p=S.points.find(p=>p.type==='mess');x.value='';if(!fs.length||!p)return;let er='';m.textContent='Lese Dateien …';for(const f of fs)try{const ab=await f.arrayBuffer(),xs=/\.xlsx$/i.test(f.name);if(/\.xls$/i.test(f.name))throw new Error('altes Excel-Format, bitte als .xlsx oder .csv speichern');const rows=xs?await parseXlsx(ab):parseCsv(decodeText(ab));if(!MW.lese(rows).cols.length)throw new Error('keine Zahlen gefunden');const id=uid();await queue(()=>putJ('f:'+id,rows));await queue(()=>putB('o:'+id,new Uint8Array(ab)));if(!KEY)return;A(p.id).files.push({id,kind:'data',name:f.name,nrows:rows.length,preview:rows.slice(0,3).map(r=>r.slice(0,6))})}catch(q){er+=f.name+': '+q.message+'. '}saveMeta();renderAll();await mwZeig();$('mwUm').textContent=er;if(!er)haken(fs.length===1?'Datei geladen':fs.length+' Dateien geladen')}});
  $('mwQ').onclick=e=>{const b=e.target.closest('[data-k]');if(!b)return;const[i,k]=b.dataset.k.split(',').map(Number),q=mwQ[i];setz(q,{k:q.c.k.includes(k)?q.c.k.filter(x=>x!==k):[...q.c.k,k].sort((a,b)=>a-b)})};
  $('mwT').onclick=e=>{const b=e.target.closest('[data-f]');if(b){mwF=b.dataset.f;mwTab()}};
  const tip=e=>{const c=e.target.closest&&e.target.closest('.pk'),t=$('mwD').querySelector('.mwt');if(!t)return;t.hidden=!c;if(!c)return;t.innerText=c.dataset.t;const r=t.parentNode.getBoundingClientRect(),k=c.getBoundingClientRect(),x=k.left-r.left+k.width/2;t.style.left=Math.max(70,Math.min(r.width-70,x))+'px';t.style.top=(k.top-r.top)+'px'};$('mwD').addEventListener('pointerover',tip);$('mwD').addEventListener('click',tip)}

// ---------- Kleine Feinheiten: Kopfzeile beim Scrollen, Bestätigung, Wischen ----------
addEventListener('scroll',()=>document.body.classList.toggle('roll',scrollY>36),{passive:true});
let okT=0;function haken(t){const b=$('okP');b.lastElementChild.textContent=t||'Gespeichert';b.classList.remove('an');void b.offsetWidth;b.classList.add('an');clearTimeout(okT);okT=setTimeout(()=>b.classList.remove('an'),1700)}
let svT=0,svW=0;$('secStep').addEventListener('input',()=>{clearTimeout(svW);$('svOk').classList.remove('an');svW=setTimeout(async()=>{if(!KEY)return;flushMeta();await saveQ;if(saveErr&&Date.now()-saveErr<3000)return;$('svOk').classList.add('an');clearTimeout(svT);svT=setTimeout(()=>$('svOk').classList.remove('an'),1500)},900)});
{let x=0,y=0,z=0;const s=$('secStep'),nein=t=>t.closest('input,textarea,select,canvas,.chips,.scroll,.seg,.grp,.thumbs')&&!0;
  s.addEventListener('touchstart',e=>{z=e.touches.length===1&&!nein(e.target)?Date.now():0;x=e.touches[0].clientX;y=e.touches[0].clientY},{passive:true});
  s.addEventListener('touchend',e=>{if(!z||Date.now()-z>700)return;const t=e.changedTouches[0],dx=t.clientX-x,dy=t.clientY-y;z=0;if(Math.abs(dx)<70||Math.abs(dy)>45||x<24||x>innerWidth-24)return;const b=$(dx<0?'bNext':'bPrev');if(b.disabled)return;const i=S.idx;b.click();if(S.idx!==i){s.classList.remove('nl','nr');void s.offsetWidth;s.classList.add(dx<0?'nl':'nr');setTimeout(()=>s.classList.remove('nl','nr'),260)}},{passive:true})}

if(PL)PL.attach({W:()=>KEY&&W_,LAP,saveW,ask,full,closeFull,download,view,belegt:()=>!$('dlg').hidden||!$('full').hidden,name:()=>mich().voll||'',neu:()=>{lapKopf();renderVor()},frueher:p=>{const f=frueher(p);return f&&{art:f.art,q:!!f.q,L:f.L.slice(0,6).map(x=>({key:x.key,n:x.n,o:x.o,anl:x.anl,prj:x.prj||'',land:x.land,t:vZuletzt(x)}))}},archiv:k=>{arGeh();arAuf(k)},vorb:id=>{const p=PL.liste().find(p=>p.id===id);if(p){closeFull();vorbereiten(p)}},vbar:p=>!!VART[p.art]&&!vFertig(p)});
if(ZT)ZT.attach({getJ,putJ,getB,putB,kdel,queue,S:()=>S,A,saveMeta,renderAll,download,downloadAll,safeName,loadTpl,view,assign,vorLaden,frage,akSync:()=>akSync(),askOld,ask,full,closeFull,sigPad,zeigePdf,ankunft:id=>ankunft(id),heute:o=>heute(o),belegt:()=>!$('dlg').hidden||!$('full').hidden,neben:()=>trip()?tripEins(trip()):[],tripEins:()=>trip()?tripEins(trip()):[],loadPack,mich});
if(RK)RK.attach({getB,putB,kdel,queue,trip,tripEins,saveW:()=>{saveW();renderOut();rkVor()},saved:()=>saveQ,lib:libGet,profil:mich,mem:()=>W_.rkm||(W_.rkm={}),download,safeName,toJpeg,uid,pdfSafe,view,KN,isIOS,zipTime});
showLock();
}
