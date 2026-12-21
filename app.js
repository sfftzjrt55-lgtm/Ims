/* IMS IBN & Bericht 1.0.0 */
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
const kget=k=>tx('readonly',s=>s.get(k)),kput=(k,v)=>tx('readwrite',s=>s.put(v,k)),kdel=k=>tx('readwrite',s=>s.delete(k)),kclear=()=>tx('readwrite',s=>s.clear()),kkeys=()=>tx('readonly',s=>s.getAllKeys());
let KEY=null,lockT=null;
async function derive(pw,salt){const k=await crypto.subtle.importKey('raw',te.encode(pw),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function encB(bytes,key=KEY){const iv=crypto.getRandomValues(new Uint8Array(12));return{iv,ct:await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes)}}
async function decB(o,key=KEY){return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:o.iv},key,o.ct))}
const putB=async(k,b)=>kput(k,await encB(b)),getB=async k=>{const o=await kget(k);return o?decB(o):null};
const putJ=(k,o)=>putB(k,te.encode(JSON.stringify(o))),getJ=async k=>{const b=await getB(k);return b?JSON.parse(td.decode(b)):null};
let saveQ=Promise.resolve();const queue=fn=>(saveQ=saveQ.then(fn).catch(e=>$('secMsg').textContent='Speichern fehlgeschlagen: '+e.message));

// ---------- Zustand ----------
const fresh=()=>({tplName:null,points:[],ans:{},idx:0,set:{speak:true,rec:false,norm:true,wh:false,whSmall:false},job:{kind:null,name:''},extra:{fa:[],ec:[]}});
let S=fresh(),tplBytes=null;const urls={};
let mt;function saveMeta(){schedPrev();clearTimeout(mt);mt=setTimeout(()=>{if(KEY){const snap=JSON.parse(JSON.stringify(S));queue(()=>putJ('meta',snap))}},400)}
const A=pid=>S.ans[pid]||(S.ans[pid]={text:'',check:null,files:[]});
const cur=()=>S.points[S.idx];

// ---------- Sperre ----------
async function showLock(msg){
  KEY=null;stopRec();if(window.IMSWhisper)IMSWhisper.lock();try{speechSynthesis.cancel()}catch(e){}
  S=fresh();tplBytes=null;for(const k in urls){URL.revokeObjectURL(urls[k]);delete urls[k]}
  ['thumbs','plist','pwBox','newBox','cleanBox','cleanHint','docView'].forEach(i=>$(i).innerHTML='');for(const k in rowsCache)delete rowsCache[k];for(const k in tplUrls){if(tplUrls[k])URL.revokeObjectURL(tplUrls[k]);delete tplUrls[k]}$('ans').value='';$('tpl').value='';
  document.body.classList.add('locked');
  let neu=true;try{neu=!(await kget('salt'))}catch(e){}
  $('lockTitle').textContent=neu?'Passwort festlegen':'Gesperrt';
  $('lockText').textContent=neu?'Lege ein Passwort fest (mindestens 8 Zeichen). Damit wird alles auf diesem Gerät verschlüsselt. Ein vergessenes Passwort lässt sich nicht wiederherstellen.':'Gib dein Passwort ein, um deine Formulare zu entschlüsseln.';
  $('pw2wrap').hidden=!neu;$('lockBtn').textContent=neu?'Festlegen & starten':'Entsperren';
  $('pw1').autocomplete=neu?'new-password':'current-password';$('pw1').value='';$('pw2').value='';$('lockErr').textContent=msg||'';
  if(!window.crypto?.subtle||!window.indexedDB)$('lockErr').textContent='Dieser Browser bietet hier keine Verschlüsselung oder keinen Speicher. Bitte in Chrome, Edge, Firefox oder Safari öffnen.';
  setTimeout(()=>$('pw1').focus(),50);
}
$('lockForm').onsubmit=async ev=>{ev.preventDefault();const pw=$('pw1').value,err=$('lockErr');if(!window.crypto?.subtle)return;
  $('lockBtn').disabled=true;err.textContent='Bitte warten …';
  try{const salt=await kget('salt');
    if(!salt){if(pw.length<8)throw new Error('Mindestens 8 Zeichen.');if(pw!==$('pw2').value)throw new Error('Passwörter stimmen nicht überein.');
      const s=crypto.getRandomValues(new Uint8Array(16));KEY=await derive(pw,s);await kput('salt',s);await putJ('meta',S)}
    else{const k=await derive(pw,salt);let m;try{const o=await kget('meta');m=JSON.parse(td.decode(await decB(o,k)))}catch(e){throw new Error('Falsches Passwort.')}
      KEY=k;S={...fresh(),...m,set:{...fresh().set,...m.set},job:{...fresh().job,...m.job},extra:{...fresh().extra,...m.extra}};if(S.tplName){tplBytes=await getB('tpl');try{const f=findPoints((await openDocx(tplBytes)).xml);for(const p of S.points){const q=f.find(x=>x.id===p.id);if(q)p.ctx=q.ctx}}catch(e){}}}
    $('pw1').value='';$('pw2').value='';err.textContent='';document.body.classList.remove('locked');if(window.IMSWhisper)IMSWhisper.unlock({getB,putB});renderAll();poke();if(window.IMSWhisper)whRefresh();
  }catch(e){err.textContent=e.message}
  $('lockBtn').disabled=false};
function poke(){clearTimeout(lockT);if(KEY)lockT=setTimeout(()=>{saveMeta();saveQ.then(()=>showLock('Nach 15 Minuten ohne Eingabe automatisch gesperrt.'))},15*60000)}
for(const x of['pointerdown','keydown'])addEventListener(x,poke,true);
$('bLock').onclick=()=>{clearTimeout(mt);if(KEY){const snap=JSON.parse(JSON.stringify(S));queue(()=>putJ('meta',snap))}saveQ.then(()=>showLock())};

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
const guessType=l=>/bild|foto|photo|abbildung|image|aufnahme/i.test(l)?'img':/messwert|messung|messdaten|messprotokoll|werte|measure/i.test(l)?'mess':'text';
function findPoints(xml){
  const body=xml.documentElement,found=[];
  all(body,'sdt').forEach((sdt,i)=>{
    if(sdt.getElementsByTagNameNS(W,'sdt').length)return;const content=kid(sdt,'sdtContent');if(!content||kids(content,'tr').length)return;
    const pr=kid(sdt,'sdtPr'),alias=wv(kid(pr,'alias')),tag=wv(kid(pr,'tag'));
    const isCheck=[...(pr?.children||[])].some(c=>c.localName==='checkbox'),isPic=!!kid(pr,'picture');
    const ph=all(content,'t').map(t=>t.textContent).join('').trim();
    found.push({id:'sdt:'+i,el:sdt,label:alias||tag||ph.slice(0,60)||('Feld '+(i+1)),hint:ph&&ph!==alias&&ph!==tag?ph:'',kind:isCheck?'check':isPic?'img':''})});
  all(body,'fldChar').forEach((fc,i)=>{if(wa(fc,'fldCharType')!=='begin')return;const ff=kid(fc,'ffData');if(!ff)return;
    const tIn=kid(ff,'textInput'),cb=kid(ff,'checkBox');if(!tIn&&!cb)return;const name=wv(kid(ff,'name'));const help=wv(kid(ff,'statusText'))||wv(kid(ff,'helpText'))||'';
    found.push({id:'ff:'+i,el:fc,label:help||name||('Formularfeld '+(i+1)),hint:help&&name?name:'',kind:cb?'check':''})});
  const seen=new Set();
  all(body,'p').forEach(p=>{for(const m of ownText(p).matchAll(PH)){const n=(m[1]||m[2]||m[3]).trim();if(seen.has(n))continue;seen.add(n);found.push({id:'ph:'+n,el:p,label:n,hint:'',kind:''})}});
  found.sort((a,b)=>a.el===b.el?0:(a.el.compareDocumentPosition(b.el)&Node.DOCUMENT_POSITION_FOLLOWING)?-1:1);
  return found.map(({el,kind,...p})=>({...p,ctx:ctxFor(p,el),type:kind||guessType(p.label+' '+p.hint)}));
}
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
async function setTemplate(name,bytes,wipe){
  const {xml}=await openDocx(bytes);const pts=findPoints(xml);
  if(!pts.length)throw new Error('In „'+name+'“ wurden keine ausfüllbaren Punkte gefunden. Erkannt werden Inhaltssteuerelemente, Word-Formularfelder und Platzhalter wie {{Befund}}.');
  const keep={};if(!wipe)for(const p of pts){const o=S.points.find(q=>q.id===p.id&&q.label===p.label);if(o){p.type=o.type;if(S.ans[p.id])keep[p.id]=S.ans[p.id]}}
  for(const id in S.ans)if(!keep[id])await dropFiles(S.ans[id]);
  if(wipe){for(const k of['fa','ec'])for(const f of S.extra[k])queue(()=>kdel('x:'+f.id));S.extra={fa:[],ec:[]};S.job={kind:null,name:''}}
  S.tplName=name;S.points=pts;S.ans=keep;S.idx=0;tplBytes=bytes;await queue(()=>putB('tpl',bytes));saveMeta();return pts}
$('tpl').onchange=async ev=>{const f=ev.target.files[0];if(!f)return;const msg=$('tplMsg');msg.textContent='Lese '+f.name+' …';$('cleanBox').innerHTML='';
  try{const bytes=new Uint8Array(await f.arrayBuffer());const pts=await setTemplate(f.name,bytes,false);
    msg.textContent=pts.length+' Punkte erkannt.';$('tpl').value='';renderAll();
    const c=await cleanDocx(bytes);const tot=c.fields+c.checks+c.imgs;
    $('cleanHint').innerHTML=tot?`<div class="card" style="margin-top:10px"><b>Das Dokument enthält bereits Eintragungen</b> – ${esc(c.fields)} ausgefüllte Felder, ${esc(c.imgs)} Bilder, ${esc(c.checks)} gesetzte Häkchen.<div class="row" style="margin-top:10px"><button class="pri" id="hClean">Jetzt bereinigen</button><button id="hKeep">So lassen</button></div></div>`:'';
    if(tot){$('hClean').onclick=()=>openClean();$('hKeep').onclick=()=>$('cleanHint').innerHTML='';sayText('Das Dokument enthält bereits Eintragungen. Soll ich es bereinigen?')}
    else{const cnt=t=>S.points.filter(p=>p.type===t).length;sayText('Ich habe das Dokument analysiert und '+S.points.length+' Punkte gefunden: '+[[cnt('text'),'Textfelder'],[cnt('img'),'Bildfelder'],[cnt('mess'),'Messwertfelder'],[cnt('check'),'Ankreuzfelder']].filter(x=>x[0]).map(x=>x[0]+' '+x[1]).join(', ')+'.'+(S.job.kind?'':' Ist das eine IBN oder ein Serviceauftrag?'));if(!S.job.kind)$('secJob').scrollIntoView({behavior:'smooth'});else setTimeout(say,200)}
  }catch(e){msg.textContent=e.message}};

// ---------- Dokument bereinigen ----------
async function cleanDocx(bytes){
  const {z,xml}=await openDocx(bytes);const ser=new XMLSerializer();const P=t=>new DOMParser().parseFromString(t,'application/xml');
  const frag=t=>{const d=P(`<x ${Object.entries(NS).map(([k,v])=>`xmlns:${k}="${v}"`).join(' ')}>${t}</x>`);return [...d.documentElement.childNodes].map(n=>xml.importNode(n,true))};
  const rpOf=el=>{const r=all(el,'r')[0],rp=r&&kid(r,'rPr');return rp?ser.serializeToString(rp):''};
  const ppOf=el=>{const p=el.localName==='p'?el:all(el,'p')[0],pp=p&&kid(p,'pPr');return pp?ser.serializeToString(pp):''};
  const body=xml.documentElement,n={fields:0,checks:0,imgs:0};const BLANK='\u2002'.repeat(5);
  const drawings=el=>el.getElementsByTagNameNS(W,'drawing').length+el.getElementsByTagNameNS(W,'pict').length;
  for(const sdt of all(body,'sdt').reverse()){
    if(!sdt.isConnected||sdt.getElementsByTagNameNS(W,'sdt').length)continue;const pr=kid(sdt,'sdtPr'),c=kid(sdt,'sdtContent');if(!pr||!c||kids(c,'tr').length)continue;
    const tag=wv(kid(pr,'tag'))||'',cb=[...pr.children].find(x=>x.localName==='checkbox');
    if(cb){const ch=[...cb.children].find(x=>x.localName==='checked');const on=ch&&/^(1|true)$/.test(ch.getAttributeNS(NS.w14,'val')||ch.getAttribute('w14:val')||'');
      if(on){ch.setAttributeNS(NS.w14,'w14:val','0');const un=[...cb.children].find(x=>x.localName==='uncheckedState');const code=un&&(un.getAttributeNS(NS.w14,'val')||un.getAttribute('w14:val'));const t=all(c,'t')[0];if(t)t.textContent=code?String.fromCharCode(parseInt(code,16)):'☐';n.checks++}continue}
    const block=kids(c,'p').length||kids(c,'tbl').length||kids(c,'tc').length;
    if(tag.startsWith('fa:ph:')){const nm=tag.slice(6),im=drawings(c);n.imgs+=im;n.fields++;const ph=`<w:r>${rpOf(c)}<w:t xml:space="preserve">{{${xe(nm)}}}</w:t></w:r>`;
      const nodes=frag(block?`<w:p>${ppOf(c)}${ph}</w:p>`:ph);nodes.forEach(x=>sdt.parentNode.insertBefore(x,sdt));sdt.remove();continue}
    if(kid(pr,'showingPlcHdr'))continue;
    const im=drawings(c),txt=all(c,'t').map(t=>t.textContent).join('').trim();if(!txt&&!im)continue;n.fields++;n.imgs+=im;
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
const TYPE_Q={text:'Was soll hier stehen?',img:'Bitte füge die Bilder hinzu.',mess:'Bitte füge die Messwerte hinzu, als Datei oder Bild, oder sprich sie.',check:'Ja oder nein?'};
function isDone(p){const a=S.ans[p.id];if(!a)return false;return p.type==='check'?a.check!=null:!!(a.text.trim()||a.files.length)}
function renderStep(){
  const has=S.points.length;$('secDoc').hidden=!has;$('tplTools').hidden=!has;$('secJob').hidden=!has;$('secStep').hidden=!has;$('secList').hidden=!has;$('secOut').hidden=!has;
  $('tplLine').textContent=S.tplName?S.tplName+' · '+S.points.length+' Punkte':'Noch kein Formular gewählt';
  if(!has)return;S.idx=Math.max(0,Math.min(S.idx,S.points.length-1));
  const p=cur(),a=A(p.id),done=S.points.filter(isDone).length;
  $('stepNo').textContent='Punkt '+(S.idx+1)+' von '+S.points.length;$('stepDone').textContent=done+' erledigt';
  $('progBar').style.width=(done/S.points.length*100)+'%';
  $('stepLabel').textContent=p.label;$('stepHint').textContent=[p.ctx?'Im Dokument: '+p.ctx:'',p.hint&&!(p.ctx||'').includes(p.hint)?p.hint:''].filter(Boolean).join(' · ');
  for(const b of $('seg').children)b.setAttribute('aria-pressed',b.dataset.t===p.type);
  $('ynBox').hidden=p.type!=='check';$('txtBox').hidden=p.type==='check';$('fileBox').hidden=!['img','mess'].includes(p.type);
  $('ansLbl').textContent=p.type==='text'?'Antwort – tippen oder per Mikrofon der Tastatur diktieren':p.type==='img'?'Beschreibung zu den Bildern (optional)':'Messwerte oder Bemerkung (optional) – auch diktieren';
  $('ans').value=a.text;$('bYes').setAttribute('aria-pressed',a.check===true);$('bNo').setAttribute('aria-pressed',a.check===false);
  $('fileTxt').textContent=p.type==='img'?'Bilder hinzufügen (Kamera oder Galerie)':'Messwert-Dateien (CSV, TXT, XLSX) oder Bilder hinzufügen';
  $('fIn').accept=p.type==='img'?'image/*':'.csv,.txt,.tsv,.xlsx,text/csv,text/plain,image/*';
  $('bPrev').disabled=S.idx===0;$('bNext').textContent=S.idx===S.points.length-1?'Fertig ›':'Weiter ›';
  $('bMic').hidden=!(whOn()||(S.set.rec&&SR()));
  renderFiles();markCur();
}
async function fileURL(f){if(urls[f.id])return urls[f.id];const b=await getB('f:'+f.id);if(!b)return'';return urls[f.id]=URL.createObjectURL(new Blob([b],{type:'image/jpeg'}))}
async function renderFiles(){const p=cur();if(!p)return;const a=A(p.id),box=$('thumbs');
  const parts=await Promise.all(a.files.map(async(f,i)=>{if(f.kind==='img')return `<figure><img alt="" src="${esc(await fileURL(f))}"><figcaption>${esc(f.name)}</figcaption><button class="x" data-del="${i}" aria-label="Entfernen">✕</button></figure>`;
    const rows=f.preview||[];return `<figure style="padding:8px;aspect-ratio:auto"><figcaption><b>${esc(f.name)}</b><br>${f.nrows} Zeilen</figcaption><div class="scroll"><table class="tbl">${rows.map(r=>'<tr>'+r.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')}</table></div><button class="x" data-del="${i}" aria-label="Entfernen">✕</button></figure>`}));
  if(cur()===p)box.innerHTML=parts.join('')}
$('thumbs').onclick=async e=>{const b=e.target.closest('[data-del]');if(!b)return;const a=A(cur().id),f=a.files.splice(+b.dataset.del,1)[0];await dropFiles({files:[f]});saveMeta();renderStep();renderList()};
async function dropFiles(a){for(const f of a.files||[]){queue(()=>kdel('f:'+f.id));queue(()=>kdel('o:'+f.id));if(urls[f.id]){URL.revokeObjectURL(urls[f.id]);delete urls[f.id]}}}
let normT;
function applyNorm(){const ta=$('ans'),p=cur();if(!p||!S.set.norm)return;const v=ta.value,n=normSpeech(v);if(n===v)return;
  const atEnd=ta.selectionEnd>=v.length-1,fromEnd=v.length-ta.selectionEnd;ta.value=n;const pos=atEnd?n.length:Math.max(0,n.length-fromEnd);try{ta.setSelectionRange(pos,pos)}catch(e){}A(p.id).text=n;saveMeta();renderList()}
$('ans').oninput=e=>{A(cur().id).text=$('ans').value;saveMeta();renderList();clearTimeout(normT);if(S.set.norm)normT=setTimeout(applyNorm,e.inputType==='insertText'&&e.data&&e.data.length<2?1200:400)};
$('ans').onblur=()=>{clearTimeout(normT);applyNorm()};
$('bAnsRead').onclick=()=>{const t=$('ans').value.trim();sayText(t?'Ich habe notiert: '+t.replace(/\n/g,'. '):'Noch nichts eingetragen.')};
$('seg').onclick=e=>{const b=e.target.closest('[data-t]');if(!b)return;cur().type=b.dataset.t;saveMeta();renderAll()};
const setCheck=v=>{A(cur().id).check=v;saveMeta();renderAll()};
$('bYes').onclick=()=>setCheck(true);$('bNo').onclick=()=>setCheck(false);
function go(i){clearTimeout(normT);applyNorm();stopRec();S.idx=i;saveMeta();renderAll();window.scrollTo({top:$('secStep').offsetTop-8,behavior:'smooth'});say()}
const next=()=>{if(S.idx<S.points.length-1)go(S.idx+1);else{stopRec();$('secOut').scrollIntoView({behavior:'smooth'})}};
const prev=()=>{if(S.idx>0)go(S.idx-1)};
$('bNext').onclick=next;$('bPrev').onclick=prev;

// Dateien
async function toJpeg(file){const bmp=await createImageBitmap(file);const sc=Math.min(1,2000/Math.max(bmp.width,bmp.height));const c=document.createElement('canvas');c.width=Math.round(bmp.width*sc);c.height=Math.round(bmp.height*sc);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(bmp,0,0,c.width,c.height);bmp.close?.();
  const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.85));return{bytes:new Uint8Array(await blob.arrayBuffer()),w:c.width,h:c.height}}
function decodeText(buf){let t=new TextDecoder('utf-8').decode(buf);if(t.includes('\uFFFD'))try{t=new TextDecoder('windows-1252').decode(buf)}catch(e){}return t.replace(/^\uFEFF/,'')}
function parseCsv(t){const lines=t.split(/\r?\n/).filter(l=>l.trim()!=='');if(!lines.length)return[];const h=lines[0];const d=[';','\t',','].sort((a,b)=>h.split(b).length-h.split(a).length)[0];
  const sp=l=>{if(h.split(d).length<2)return[l];const out=[];let c='',q=false;for(let i=0;i<l.length;i++){const ch=l[i];if(ch==='"'){if(q&&l[i+1]==='"'){c+='"';i++}else q=!q}else if(ch===d&&!q){out.push(c);c=''}else c+=ch}out.push(c);return out.map(s=>s.trim())};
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
$('fIn').onchange=async ev=>{const p=cur(),a=A(p.id),msg=$('fileMsg');const fs=[...ev.target.files];ev.target.value='';let n=0;
  for(const f of fs){msg.textContent='Verarbeite '+f.name+' …';try{const id=crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(36).slice(2);
      if(/^image\//.test(f.type)||/\.(jpe?g|png|heic|heif|webp|gif|bmp)$/i.test(f.name)){const j=await toJpeg(f);await queue(()=>putB('f:'+id,j.bytes));a.files.push({id,kind:'img',name:f.name,w:j.w,h:j.h})}
      else if(/\.xlsx$/i.test(f.name)){const ab=await f.arrayBuffer();const rows=await parseXlsx(ab);await queue(()=>putJ('f:'+id,rows));await queue(()=>putB('o:'+id,new Uint8Array(ab)));a.files.push({id,kind:'data',name:f.name,nrows:rows.length,preview:rows.slice(0,3).map(r=>r.slice(0,6))})}
      else if(/\.(csv|txt|tsv)$/i.test(f.name)||/^text\//.test(f.type)){const ab=await f.arrayBuffer();const rows=parseCsv(decodeText(ab));await queue(()=>putJ('f:'+id,rows));await queue(()=>putB('o:'+id,new Uint8Array(ab)));a.files.push({id,kind:'data',name:f.name,nrows:rows.length,preview:rows.slice(0,3).map(r=>r.slice(0,6))})}
      else if(/\.xls$/i.test(f.name))throw new Error('Altes Excel-Format (.xls) – bitte als .xlsx oder .csv speichern');
      else throw new Error('Dateityp nicht unterstützt');n++}catch(e){msg.textContent=f.name+': '+e.message;saveMeta();renderStep();renderList();return}}
  msg.textContent=n?n+' Datei(en) verschlüsselt gespeichert.':'';saveMeta();renderStep();renderList()};

// ---------- Sprache ----------
function voice(){const vs=speechSynthesis.getVoices().filter(v=>/^de/i.test(v.lang));return vs.find(v=>v.localService&&/de-DE/i.test(v.lang))||vs.find(v=>v.localService)||null}
function say(){if(!S.set.speak||!window.speechSynthesis||!cur())return;const p=cur();
  const cx=p.ctx&&p.ctx!==p.label?' Im Dokument steht: '+p.ctx.replace(/…/g,', Lücke, ')+'.':'';const u=new SpeechSynthesisUtterance('Punkt '+(S.idx+1)+' von '+S.points.length+'. '+p.label+'.'+cx+' '+TYPE_Q[p.type]);u.lang='de-DE';const v=voice();if(v)u.voice=v;else if(speechSynthesis.getVoices().length&&!speechSynthesis.getVoices().some(x=>x.localService))return;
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
  r.onresult=e=>{if(rec!==r)return;const fin=[];let inter='',cmd=null;
    for(let i=0;i<e.results.length;i++){const res=e.results[i],t=(res[0]?.transcript||'').trim();if(!t)continue;
      if(!res.isFinal){inter+=(inter?' ':'')+t;continue}
      const c=t.toLowerCase().replace(/[.!?,;:]+$/,'').trim();
      if(/^(neue zeile|neuer absatz|absatz)$/.test(c)){fin.push('\n');continue}
      if(/^(weiter|nächster punkt|zurück|stopp|stop|fertig)$/.test(c)||(p.type==='check'&&/^(ja|nein)$/.test(c))){if(!done.has(i)){done.add(i);cmd=c}continue}
      fin.push(t)}
    let add=fin.reduce((a,t)=>t==='\n'?a.replace(/ $/,'')+'\n':joinT(a,t),'');let text=joinT(recBase,add);if(S.set.norm)text=normSpeech(text);
    if(p.type!=='check'){$('ans').value=text;A(p.id).text=text;saveMeta();renderList()}
    $('recLive').textContent=inter?'… '+(S.set.norm?normSpeech(inter):inter):'';
    if(cmd){if(cmd==='zurück')prev();else if(/^(stopp|stop|fertig)$/.test(cmd))stopRec();else if(cmd==='ja'||cmd==='nein'){stopRec();setCheck(cmd==='ja')}else next()}};
  r.onerror=e=>{if(rec!==r)return;if(e.error==='no-speech'||e.error==='aborted')return;recWant=false;
    $('recState').textContent=e.error==='not-allowed'||e.error==='service-not-allowed'?'Mikrofon nicht erlaubt – bitte in den Browser-Einstellungen freigeben, oder das Mikrofon der Tastatur nutzen.':e.error==='network'?'Die Spracherkennung dieses Browsers braucht Internet – nutze das Mikrofon der Tastatur.':'Spracherkennung: '+e.error};
  r.onend=()=>{if(rec!==r)return;if(recWant&&recRestarts<40&&cur()===p){recRestarts++;recBase=$('ans').value.replace(/\s+$/,'');setTimeout(()=>{if(recWant&&rec===r)openRec()},150)}else{rec=null;recWant=false;$('bMic').setAttribute('aria-pressed','false');$('recState').textContent='';$('recLive').textContent=''}};
  try{r.start();$('bMic').setAttribute('aria-pressed','true');$('recState').textContent='🎤 Ich höre zu – sprich ganz normal. Befehle: „weiter“, „zurück“, „neue Zeile“, „stopp“.'}catch(e){recWant=false;$('recState').textContent='Spracherkennung nicht verfügbar.'}}
$('bMic').onclick=()=>(rec||(WH&&WH.listening))?stopRec(true):startRec();

// ---------- Offline-Spracherkennung (Whisper, läuft auf dem Gerät) ----------
const WH=window.IMSWhisper||null;let whHave={base:false,small:false};
const whModel=()=>S.set.whSmall?'small':'base';
const whOn=()=>!!(WH&&WH.available&&S.set.wh&&whHave[whModel()]);
const getAns=p=>A(p.id).text||'';
function setAns(p,t){A(p.id).text=t;if(cur()===p)$('ans').value=t;saveMeta();renderList()}
// Whisper hängt an jeden Abschnitt selbst einen Punkt an. Mit „Zahlen und Satzzeichen umwandeln“ gilt nur der gesprochene („… Punkt“).
const whClean=t=>S.set.norm?t.replace(/\s*[.!?…]+$/,'').trim():t;
function whText(p,t){poke();const c=t.toLowerCase().replace(/[.!?,;:…]+/g,'').trim();
  if(/^(neue zeile|neuer absatz|absatz)$/.test(c)){if(p.type!=='check')setAns(p,getAns(p).replace(/[ \t]+$/,'')+'\n');return}
  if(/^(weiter|nächster punkt|zurück|stopp|stop|fertig)$/.test(c)||(p.type==='check'&&/^(ja|nein)$/.test(c))){if(cur()!==p)return;
    if(/^(stopp|stop|fertig)$/.test(c)){stopRec();return}
    if(c==='ja'||c==='nein'){stopRec();setCheck(c==='ja');return}
    const keep=!S.set.speak;if(c==='zurück')prev();else next();if(keep&&cur()!==p&&cur().type!=='img')startRec();return}
  if(p.type==='check')return;
  let text=joinT(getAns(p).replace(/[ \t]+$/,''),whClean(t));if(S.set.norm)text=normSpeech(text);setAns(p,text)}
function whStart(){const p=cur();if(!p)return;try{speechSynthesis.cancel()}catch(e){}
  WH.start(whModel(),{text:t=>whText(p,t),state:(st,n,msg)=>{const on=st==='listen'||(st==='busy'&&WH.listening);$('bMic').setAttribute('aria-pressed',String(on||st==='load'));
    $('recState').textContent=st==='load'?'⏳ '+msg:st==='listen'?'🎤 Ich höre zu (offline) – sprich normal, kurze Pause nach jedem Satz. Befehle: „weiter“, „zurück“, „neue Zeile“, „stopp“.':st==='error'?msg:WH.listening?$('recState').textContent:'';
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
function schedPrev(){clearTimeout(prevT);prevT=setTimeout(renderPreview,350)}
const MIME={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',bmp:'image/bmp',webp:'image/webp'};
async function renderPreview(){if(!KEY||!tplBytes||!S.points.length)return;const gen=++prevGen;
  try{const imgMap={};const {xml,z,rels}=await buildDocx({preview:true,imgMap});
    const relMap={};for(const r of rels.getElementsByTagName('Relationship'))relMap[r.getAttribute('Id')]=r.getAttribute('Target');
    const src=async rid=>{if(imgMap[rid])return fileURL(imgMap[rid]);const t=relMap[rid];if(!t)return'';const path=t.startsWith('/')?t.slice(1):'word/'+t.replace(/^\.\//,'');const key=S.tplName+'|'+path;
      if(key in tplUrls)return tplUrls[key];const f=z.file(path),ext=(path.split('.').pop()||'').toLowerCase();if(!f||!MIME[ext])return tplUrls[key]='';return tplUrls[key]=URL.createObjectURL(new Blob([await f.async('uint8array')],{type:MIME[ext]}))};
    const pidOf=el=>{const a=el.getAttribute('fapid');if(a)return a;const tg=wv(kid(kid(el,'sdtPr'),'tag'))||'';return tg.startsWith('fa:ph:')?'ph:'+tg.slice(6):''};
    const pa=id=>id?` data-pid="${esc(id)}"`:'';
    const phMark=t=>{let o='',last=0;for(const m of t.matchAll(PH)){o+=esc(t.slice(last,m.index))+`<mark class="pt" data-pid="${esc('ph:'+(m[1]||m[2]||m[3]).trim())}">${esc(m[0])}</mark>`;last=m.index+m[0].length}return o+esc(t.slice(last))};
    async function para(p){const pp=kid(p,'pPr'),stl=wv(kid(pp,'pStyle'))||'',jc=wv(kid(pp,'jc'))||'';const head=/heading|berschrift|title|titel/i.test(stl);let h='';const st={code:false,pend:'',open:0};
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
      for(const tr of rows){h+='<tr>';const cells=[];const cc=(el,id)=>{for(const n of el.children){if(n.namespaceURI!==W)continue;if(n.localName==='tc')cells.push({tc:n,id});else if(n.localName==='sdt'){const c=kid(n,'sdtContent');if(c)cc(c,pidOf(n))}}};cc(tr,'');
        for(const {tc,id} of cells){const sp=+wv(kid(kid(tc,'tcPr'),'gridSpan'))||1;const inner=await blocks(tc);h+=`<td${sp>1?` colspan="${sp}"`:''}>${id?`<div class="pt"${pa(id)}>${inner}</div>`:inner}</td>`}h+='</tr>'}
      return h+'</table>'}
    async function blocks(el){let h='';for(const n of el.children){if(n.namespaceURI!==W)continue;const ln=n.localName;
      if(ln==='p')h+=await para(n);else if(ln==='tbl')h+=await table(n);else if(ln==='sdt'){const c=kid(n,'sdtContent'),id=pidOf(n);h+=`<div class="${id?'pt':''}"${pa(id)}>`+(c?await blocks(c):'')+'</div>'}}return h}
    const html=await blocks(kid(xml.documentElement,'body')||xml.documentElement);
    if(gen!==prevGen)return;const dv=$('docView'),top=dv.scrollTop;dv.innerHTML=html;dv.scrollTop=top;markCur(true);
  }catch(e){$('docView').textContent='Vorschau nicht möglich: '+e.message}}
let lastCur='';
function markCur(force){const dv=$('docView'),p=cur();if(!dv||!p)return;dv.querySelectorAll('.cur').forEach(e=>e.classList.remove('cur'));
  const els=[...dv.querySelectorAll('[data-pid]')].filter(e=>e.dataset.pid===p.id);els.forEach(e=>e.classList.add('cur'));
  if(els[0]){if(lastCur!==p.id){const r=els[0].getBoundingClientRect(),d=dv.getBoundingClientRect();dv.scrollTo({top:dv.scrollTop+r.top-d.top-dv.clientHeight/3,behavior:'smooth'})}lastCur=p.id}}
$('docView').onclick=e=>{const el=e.target.closest('[data-pid]');if(!el)return;const i=S.points.findIndex(p=>p.id===el.dataset.pid);if(i>=0)go(i)};
// Dokument vorlesen
let reading=false;
function readDoc(){if(!window.speechSynthesis)return;stopRec();speechSynthesis.cancel();const dv=$('docView');
  const items=[...dv.querySelectorAll(':scope > p, :scope > div > p, :scope > div p, tr')].filter(e=>!(e.tagName==='P'&&e.closest('td')));
  const say=e=>{let t=e.tagName==='TR'?[...e.children].map(td=>td.innerText.trim()).filter(Boolean).join(', '):e.innerText;
    t=t.replace(/\{\{\s*([^{}]+?)\s*\}\}|«([^«»]+)»|\[\[([^\[\]]+)\]\]/g,(m,a,b,c)=>(a||b||c)+', noch leer,').replace(/☒/g,' angekreuzt ').replace(/☐/g,' nicht angekreuzt ').replace(/[\u2002]+/g,' leer ').replace(/\s+/g,' ').trim();return t};
  const list=items.map(e=>({e,t:say(e)})).filter(x=>x.t&&x.t!=='leer');if(!list.length)return;
  reading=true;$('bRead').hidden=true;$('bStop').hidden=false;const v=voice();
  list.forEach(({e,t},i)=>{const u=new SpeechSynthesisUtterance(t);u.lang='de-DE';if(v)u.voice=v;u.rate=1.02;
    u.onstart=()=>{dv.querySelectorAll('.rd').forEach(x=>x.classList.remove('rd'));e.classList.add('rd');const r=e.getBoundingClientRect(),d=dv.getBoundingClientRect();dv.scrollTo({top:dv.scrollTop+r.top-d.top-40,behavior:'smooth'})};
    if(i===list.length-1)u.onend=stopRead;speechSynthesis.speak(u)})}
function stopRead(){reading=false;try{speechSynthesis.cancel()}catch(e){}$('bRead').hidden=false;$('bStop').hidden=true;$('docView').querySelectorAll('.rd').forEach(x=>x.classList.remove('rd'))}
$('bRead').onclick=readDoc;$('bStop').onclick=stopRead;

// ---------- Liste ----------
function summary(p){const a=S.ans[p.id];if(!a)return'—';if(p.type==='check')return a.check==null?'—':a.check?'Ja':'Nein';
  const ni=a.files.filter(f=>f.kind==='img').length,nd=a.files.length-ni;return [a.text.trim().slice(0,80),ni?ni+' Bild(er)':'',nd?nd+' Messwert-Datei(en)':''].filter(Boolean).join(' · ')||'—'}
function renderList(){if(!S.points.length)return;
  $('plist').innerHTML=S.points.map((p,i)=>`<li><button data-i="${i}"${i===S.idx?' aria-current="step"':''}><span class="dot${isDone(p)?' ok':''}"></span><span><b>${esc(p.label)}</b><br><span class="s">${esc(summary(p))}</span></span><span class="mut">${i+1}</span></button></li>`).join('');
  const open=S.points.filter(p=>!isDone(p));
  $('outSum').textContent=open.length?open.length+' Punkt(e) noch leer: '+open.slice(0,6).map(p=>p.label).join(', ')+(open.length>6?' …':'')+'. Leere Punkte bleiben im Dokument unverändert.':'Alle '+S.points.length+' Punkte sind ausgefüllt.'}
$('plist').onclick=e=>{const b=e.target.closest('[data-i]');if(b)go(+b.dataset.i)};

// ---------- Word schreiben ----------
const EMU=914400/96;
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
  const body=xml.documentElement,sdts=all(body,'sdt'),flds=all(body,'fldChar');
  const byId=Object.fromEntries(S.points.map(p=>[p.id,p]));
  if(PV){sdts.forEach((x,i)=>x.setAttribute('fapid','sdt:'+i));flds.forEach((x,i)=>{if(wa(x,'fldCharType')==='begin')x.parentNode.setAttribute('fapid','ff:'+i)})}
  // Inhaltssteuerelemente
  for(const [i,sdt] of sdts.entries()){const p=byId['sdt:'+i];if(!p||!isDone(p))continue;const a=S.ans[p.id],pr=kid(sdt,'sdtPr'),c=kid(sdt,'sdtContent');if(!c)continue;
    kids(pr,'showingPlcHdr').forEach(n=>n.remove());
    const cb=[...(pr?.children||[])].find(x=>x.localName==='checkbox');
    if(p.type==='check'||cb){const on=a.check===true||(a.check==null&&/^(ja|x|1)$/i.test(a.text.trim()));
      if(cb){const ch=[...cb.children].find(x=>x.localName==='checked');if(ch)ch.setAttributeNS(NS.w14,'w14:val',on?'1':'0');const t=all(c,'t')[0];if(t)t.textContent=on?'☒':'☐';continue}
      const r=firstR(c),rp=r?cleanRPr(r):'';const t=on?'Ja':'Nein';if(kids(c,'p').length)c.replaceChildren(...frag(`<w:p>${pPrOf(kids(c,'p')[0])}${runsT(t,rp)}</w:p>`));else c.replaceChildren(...frag(runsT(t,rp)));continue}
    kids(pr,'text').forEach(n=>n.remove());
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
  if(PV)return{xml,z,rels};
  const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const out=d=>{const t=ser.serializeToString(d);return t.startsWith('<?xml')?t:decl+t};z.file('word/document.xml',out(xml));z.file(relsPath,out(rels));z.file('[Content_Types].xml',out(ct));
  const blob=await z.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
  return{blob,z,xml,rels};
}
// ---------- Auftrag (IBN / Service) ----------
const safeName=s=>String(s||'').normalize('NFC').replace(/[^\p{L}\p{N} ._-]/gu,'_').replace(/\s+/g,' ').replace(/^[ .]+|[ .]+$/g,'').slice(0,100);
const tplBase=()=>(S.tplName||'Formular').replace(/\.(docx|dotx)$/i,'');
const jobLabel=()=>S.job.kind==='ibn'?'IBN':S.job.kind==='service'?'Service':'';
const folderName=()=>safeName(S.job.name)||safeName(jobLabel()+' '+tplBase()+' '+today())||'Auftrag';
function sayText(t,keep){if(!S.set.speak||!window.speechSynthesis)return;const u=new SpeechSynthesisUtterance(t);u.lang='de-DE';const v=voice();if(v)u.voice=v;if(!keep)speechSynthesis.cancel();speechSynthesis.speak(u)}
function askJob(){$('secJob').scrollIntoView({behavior:'smooth'});sayText('Ist das eine IBN oder ein Serviceauftrag?')}
function setJob(k){const first=!S.job.kind;S.job.kind=k;if(!S.job.name.trim())S.job.name=safeName((k==='ibn'?'IBN':'Service')+' '+tplBase()+' '+today());saveMeta();renderJob();if(first&&S.points.length)go(S.idx)}
$('jIbn').onclick=()=>setJob('ibn');$('jSrv').onclick=()=>setJob('service');
$('jName').oninput=e=>{S.job.name=e.target.value;saveMeta();renderTree()};
function renderTree(){const ibn=S.job.kind==='ibn',n=folderName();const pics=[],mess=[];
  S.points.forEach(p=>{for(const f of (S.ans[p.id]?.files||[]))(p.type==='mess'?mess:pics).push(f)});
  const lines=[n+'/','├─ '+n+'.docx','├─ '+n+'.pdf','├─ pictures/  ('+pics.length+')',''+(ibn?'├':'└')+'─ measurements/  ('+mess.length+')'];
  if(ibn)lines.push('├─ final acceptance/  ('+S.extra.fa.length+')','└─ endcheck/  ('+S.extra.ec.length+')');
  $('tree').textContent=S.job.kind?lines.join('\n'):'Wähle zuerst die Art des Auftrags.'}
function renderX(listId,arr){$(listId).innerHTML=arr.map((f,i)=>`<li><span>${esc(f.name)} <span class="mut">${(f.size/1024).toFixed(0)} KB</span></span><button data-x="${listId}" data-i="${i}" aria-label="Entfernen">✕</button></li>`).join('')}
function renderJob(){if(!S.points.length)return;const k=S.job.kind;
  $('jIbn').setAttribute('aria-pressed',k==='ibn');$('jSrv').setAttribute('aria-pressed',k==='service');
  $('jobQ').textContent=k?'Auftragsart: '+(k==='ibn'?'IBN':'Serviceauftrag'):'Ist das eine IBN oder ein Serviceauftrag?';
  if(document.activeElement!==$('jName'))$('jName').value=S.job.name;$('ibnBox').hidden=k!=='ibn';
  renderX('lFa',S.extra.fa);renderX('lEc',S.extra.ec);renderTree();
  $('outHow').textContent='Der komplette Hauptordner mit allen Unterordnern, der Word-Datei und der PDF-Kopie wird als eine ZIP-Datei gespeichert.'}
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
async function docxToPdf(xml,z,rels){
  const L=PDFLib,pdf=await L.PDFDocument.create(),F=await pdf.embedFont(L.StandardFonts.Helvetica),FB=await pdf.embedFont(L.StandardFonts.HelveticaBold);
  pdf.setTitle(folderName());pdf.setProducer('Formular-Assistent');pdf.setCreator('Formular-Assistent');
  const relMap={};for(const r of rels.getElementsByTagName('Relationship'))relMap[r.getAttribute('Id')]=r.getAttribute('Target');
  const cache={};const img=async rid=>{if(rid in cache)return cache[rid];const t=relMap[rid];const f=t&&z.file(t.startsWith('/')?t.slice(1):'word/'+t.replace(/^\.\//,''));let o=null;
    if(f){const b=await f.async('uint8array');try{o=b[0]===0xFF&&b[1]===0xD8?await pdf.embedJpg(b):b[0]===0x89&&b[1]===0x50?await pdf.embedPng(b):null}catch(e){}}return cache[rid]=o};
  const PW=595.28,PH_=841.89,M=50,CW=PW-2*M;let page,y;const newPage=()=>{page=pdf.addPage([PW,PH_]);y=PH_-M};newPage();
  const atomsOf=(p)=>{const out=[],st={code:false};
    const walk=el=>{for(const n of el.children){if(n.namespaceURI!==W)continue;const ln=n.localName;
      if(ln==='r')run(n);else if(ln==='sdt'){const c=kid(n,'sdtContent');if(c)walk(c)}else if(['hyperlink','smartTag','ins','fldSimple','customXml'].includes(ln))walk(n)}};
    const run=r=>{const rp=kid(r,'rPr'),bt=kid(rp,'b'),bold=!!bt&&!/^(0|false)$/.test(wv(bt)||''),sz=(+wv(kid(rp,'sz'))||0)/2;
      for(const c of r.children){const ln=c.localName;
        if(c.namespaceURI===W&&ln==='fldChar'){const ty=wa(c,'fldCharType');if(ty==='begin'){st.code=true;const cb=kid(kid(c,'ffData'),'checkBox');if(cb){const ch=kid(cb,'checked'),df=kid(cb,'default');const on=ch?!/^(0|false)$/.test(wv(ch)||'1'):!!df&&!/^(0|false)$/.test(wv(df)||'0');out.push({t:'x',s:on?'[X]':'[ ]',bold,sz})}}else st.code=false;continue}
        if(st.code)continue;
        if(ln==='t')out.push({t:'x',s:c.textContent,bold,sz});else if(ln==='tab')out.push({t:'x',s:'    ',bold,sz});else if(ln==='br'||ln==='cr')out.push({t:'br'});
        else if(ln==='drawing'||ln==='AlternateContent'){const bl=c.getElementsByTagNameNS(NS.a,'blip')[0],ex=c.getElementsByTagNameNS(NS.wp,'extent')[0];if(bl)out.push({t:'img',rid:bl.getAttributeNS(NS.r,'embed'),w:(+ex?.getAttribute('cx')||1270000)/12700,h:(+ex?.getAttribute('cy')||1270000)/12700})}}};
    walk(p);return out};
  const pInfo=p=>{const pp=kid(p,'pPr'),st=wv(kid(pp,'pStyle'))||'',jc=wv(kid(pp,'jc'))||'';const head=/heading|berschrift|title|titel/i.test(st);return{head,size:head?(/1|title|titel/i.test(st)?16:13):10,align:/center/.test(jc)?'c':/right|end/.test(jc)?'r':'l'}};
  async function layout(atoms,width,info){const lines=[];let cur={items:[],w:0,h:info.size*1.35};const push=()=>{lines.push(cur);cur={items:[],w:0,h:info.size*1.35}};
    for(const a of atoms){if(a.t==='br'){push();continue}
      if(a.t==='img'){const im=await img(a.rid);let w=a.w,h=a.h;const s=Math.min(1,width/w,(PH_-2*M)/h);w*=s;h*=s;if(cur.w+w>width&&cur.items.length)push();cur.items.push(im?{t:'img',im,w,h}:{t:'txt',s:'[Grafik]',f:F,size:info.size,w:F.widthOfTextAtSize('[Grafik]',info.size)});cur.w+=w;cur.h=Math.max(cur.h,h+4);continue}
      const f=(a.bold||info.head)?FB:F,size=info.head?info.size:(a.sz?Math.max(7,Math.min(22,a.sz)):info.size);
      for(const tok of pdfSafe(a.s).split(/(\s+)/)){if(!tok)continue;let w=f.widthOfTextAtSize(tok,size);
        if(cur.w+w>width&&cur.items.length){if(/^\s+$/.test(tok))continue;push()}
        if(w>width){let part='';for(const ch of tok){const pw=f.widthOfTextAtSize(part+ch,size);if(pw>width-cur.w&&part){cur.items.push({t:'txt',s:part,f,size,w:f.widthOfTextAtSize(part,size)});push();part=''}part+=ch}w=f.widthOfTextAtSize(part,size);cur.items.push({t:'txt',s:part,f,size,w});cur.w+=w;continue}
        cur.items.push({t:'txt',s:tok,f,size,w});cur.w+=w;cur.h=Math.max(cur.h,size*1.35)}}
    if(cur.items.length||!lines.length)push();return lines}
  const drawLines=(lines,x,width,align,top)=>{let yy=top;for(const ln of lines){let xx=x+(align==='c'?(width-ln.w)/2:align==='r'?width-ln.w:0);
      for(const it of ln.items){if(it.t==='img')page.drawImage(it.im,{x:xx,y:yy-it.h-2,width:it.w,height:it.h});else page.drawText(it.s,{x:xx,y:yy-ln.h+ln.h*0.28,size:it.size,font:it.f,color:L.rgb(0,0,0)});xx+=it.w}yy-=ln.h}return top-yy};
  async function para(p){const info=pInfo(p),lines=await layout(atomsOf(p),CW,info);for(const ln of lines){if(y-ln.h<M)newPage();drawLines([ln],M,CW,info.align,y);y-=ln.h}y-=info.head?6:4}
  const cellBlocks=tc=>{const ps=[];const walk=el=>{for(const n of el.children){if(n.namespaceURI!==W)continue;if(n.localName==='p')ps.push(n);else if(n.localName==='tbl')all(n,'p').forEach(x=>ps.push(x));else if(n.localName==='sdt'){const c=kid(n,'sdtContent');if(c)walk(c)}}};walk(tc);return ps};
  async function table(t){const grid=kids(kid(t,'tblGrid'),'gridCol').map(g=>+wa(g,'w')||1000);const tot=grid.reduce((a,b)=>a+b,0)||1;const cw=grid.map(g=>g/tot*CW);
    const rows=[];const collectRows=el=>{for(const n of el.children){if(n.namespaceURI!==W)continue;if(n.localName==='tr')rows.push(n);else if(n.localName==='sdt'){const c=kid(n,'sdtContent');if(c)collectRows(c)}}};collectRows(t);
    for(const tr of rows){const cells=[];const collect=el=>{for(const n of el.children){if(n.namespaceURI!==W)continue;if(n.localName==='tc')cells.push(n);else if(n.localName==='sdt'){const c=kid(n,'sdtContent');if(c)collect(c)}}};collect(tr);
      let gi=0;const lay=[];for(const tc of cells){const span=+wv(kid(kid(tc,'tcPr'),'gridSpan'))||1;const w=cw.slice(gi,gi+span).reduce((a,b)=>a+b,0)||CW/cells.length;const x=M+cw.slice(0,gi).reduce((a,b)=>a+b,0);gi+=span;
        const blocks=[];for(const p of cellBlocks(tc)){const info=pInfo(p);info.size=Math.min(info.size,9);blocks.push({info,lines:await layout(atomsOf(p),w-8,info)})}
        lay.push({x,w,blocks,h:blocks.reduce((a,b)=>a+b.lines.reduce((s,l)=>s+l.h,0),0)+6})}
      const rh=Math.max(14,...lay.map(c=>c.h));if(y-rh<M&&y<PH_-M-1)newPage();
      for(const c of lay){page.drawRectangle({x:c.x,y:y-rh,width:c.w,height:rh,borderColor:L.rgb(.55,.55,.55),borderWidth:.5});let top=y-3;for(const b of c.blocks)top-=drawLines(b.lines,c.x+4,c.w-8,b.info.align,top)}
      y-=rh}y-=8}
  async function blocks(el){for(const n of el.children){if(n.namespaceURI!==W)continue;const ln=n.localName;if(ln==='p')await para(n);else if(ln==='tbl')await table(n);else if(ln==='sdt'){const c=kid(n,'sdtContent');if(c)await blocks(c)}}}
  await blocks(kid(xml.documentElement,'body')||xml.documentElement);
  return pdf.save();
}

// ---------- Ordner / ZIP erzeugen ----------
const isIOS=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function anchorSave(name,blob){const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)}
function download(name,blob){let file=null;try{file=new File([blob],name,{type:blob.type||'application/octet-stream'})}catch(e){}
  if(isIOS&&file&&navigator.canShare&&navigator.canShare({files:[file]})){showSave(file);return}anchorSave(name,blob)}
function showSave(file){const bar=$('saveBar');bar.hidden=false;$('saveName').textContent=file.name;
  $('saveGo').onclick=async()=>{try{await navigator.share({files:[file],title:file.name});bar.hidden=true}catch(e){if(e.name!=='AbortError'){anchorSave(file.name,file);bar.hidden=true}}};
  $('saveX').onclick=()=>{bar.hidden=true}}
const extOf=n=>(n.match(/\.[^.]+$/)||[''])[0];
const csvOf=rows=>te.encode('\uFEFF'+rows.map(r=>r.map(c=>/[;"\n]/.test(c)?'"'+String(c).replace(/"/g,'""')+'"':c).join(';')).join('\r\n'));
async function plan(){
  const {blob,z,xml,rels}=await buildDocx();const n=folderName();const files=[];const used={};
  const uniq=(dir,name)=>{name=safeName(name.replace(/\.[^.]+$/,''))+extOf(name).toLowerCase();let k=dir+'/'+name.toLowerCase(),i=2,b=name;while(used[k]){name=b.replace(/(\.[^.]*)?$/,' ('+(i++)+')$1');k=dir+'/'+name.toLowerCase()}used[k]=1;return name};
  files.push({dir:'',name:n+'.docx',data:blob});
  $('outMsg').textContent='Erzeuge PDF-Kopie …';files.push({dir:'',name:n+'.pdf',data:new Blob([await docxToPdf(xml,z,rels)],{type:'application/pdf'})});
  for(const [i,p] of S.points.entries())for(const f of (S.ans[p.id]?.files||[])){const dir=p.type==='mess'?'measurements':'pictures';
    if(f.kind==='img'){const b=await getB('f:'+f.id);if(b)files.push({dir,name:uniq(dir,pad(i+1)+' '+f.name.replace(/\.[^.]+$/,'')+'.jpg'),data:b})}
    else{const o=await getB('o:'+f.id);if(o)files.push({dir:'measurements',name:uniq('measurements',f.name),data:o});else{const rows=await getJ('f:'+f.id);if(rows)files.push({dir:'measurements',name:uniq('measurements',f.name.replace(/\.[^.]+$/,'')+'.csv'),data:csvOf(rows)})}}}
  const dirs=['pictures','measurements'];
  if(S.job.kind==='ibn'){dirs.push('final acceptance','endcheck');for(const [key,dir] of [['fa','final acceptance'],['ec','endcheck']])for(const f of S.extra[key]){const b=await getB('x:'+f.id);if(b)files.push({dir,name:uniq(dir,f.name),data:b})}}
  return{n,dirs,files}}
async function writeZip({n,dirs,files}){const zz=new JSZip();const root=zz.folder(n);for(const d of dirs)root.folder(d);for(const f of files)(f.dir?root.folder(f.dir):root).file(f.name,f.data);
  download(n+'.zip',await zz.generateAsync({type:'blob',compression:'DEFLATE'}));return n+'.zip'}
const canGo=()=>$('okChk').checked;
$('okChk').onchange=()=>{$('bMake').disabled=!canGo();$('bDoc').disabled=!canGo()};
$('bMake').onclick=async()=>{const msg=$('outMsg');if(!S.job.kind){msg.textContent='Bitte zuerst wählen: IBN oder Serviceauftrag.';askJob();return}
  $('bMake').disabled=true;msg.textContent='Erzeuge Word-Datei …';
  try{await saveQ;const pl=await plan();let where;
    msg.textContent='Packe ZIP-Datei …';where=await writeZip(pl);msg.textContent='Gespeichert: '+where+' – kompletter Hauptordner mit '+pl.dirs.join(', ')+', Word-Datei und PDF-Kopie.'
  }catch(e){msg.textContent='Fehler: '+e.message}$('bMake').disabled=!canGo()};
$('bDoc').onclick=async()=>{const msg=$('outMsg');$('bDoc').disabled=true;msg.textContent='Erzeuge Word-Datei …';
  try{await saveQ;const {blob}=await buildDocx();const name=folderName()+'.docx';download(name,blob);msg.textContent='Gespeichert: '+name}catch(e){msg.textContent='Fehler: '+e.message}$('bDoc').disabled=!canGo()};
$('bNew').onclick=()=>{$('newBox').innerHTML='<div class="card" style="margin-top:12px">Alle Antworten, Bilder, Messwerte und Auftragsdateien löschen? Die Vorlage bleibt gespeichert.<div class="row" style="margin-top:10px"><button class="pri" id="nYes">Ja, löschen</button><button id="nNo">Abbrechen</button></div></div>';
  $('nNo').onclick=()=>$('newBox').innerHTML='';
  $('nYes').onclick=async()=>{for(const id in S.ans)await dropFiles(S.ans[id]);for(const k of['fa','ec'])for(const f of S.extra[k])queue(()=>kdel('x:'+f.id));
    S.ans={};S.idx=0;S.job={kind:null,name:''};S.extra={fa:[],ec:[]};saveMeta();$('newBox').innerHTML='';$('okChk').checked=false;$('bMake').disabled=true;$('bDoc').disabled=true;$('outMsg').textContent='';renderAll();askJob()}};

// ---------- Einstellungen ----------
$('sSpeak').onchange=e=>{S.set.speak=e.target.checked;saveMeta()};
$('sNorm').onchange=e=>{S.set.norm=e.target.checked;saveMeta()};
$('sRec').onchange=e=>{S.set.rec=e.target.checked;if(!e.target.checked)stopRec();saveMeta();renderStep()};
$('bPw').onclick=()=>{$('pwBox').innerHTML=`<div class="card" style="margin-top:10px"><label for="np1">Neues Passwort</label><input id="np1" type="password" autocomplete="new-password"><label for="np2" style="margin-top:8px">Wiederholen</label><input id="np2" type="password" autocomplete="new-password"><div class="row" style="margin-top:10px"><button class="pri" id="npOk">Ändern</button><button id="npNo">Abbrechen</button></div></div>`;
  $('npNo').onclick=()=>$('pwBox').innerHTML='';
  $('npOk').onclick=async()=>{const pw=$('np1').value,m=$('secMsg');if(pw.length<8){m.textContent='Mindestens 8 Zeichen.';return}if(pw!==$('np2').value){m.textContent='Passwörter stimmen nicht überein.';return}
    m.textContent='Verschlüssle neu …';await saveQ;const s=crypto.getRandomValues(new Uint8Array(16)),nk=await derive(pw,s);
    const keys=(await kkeys()).filter(k=>k!=='salt');const plain={};for(const k of keys)plain[k]=await getB(k);
    for(const k of keys)await kput(k,await encB(plain[k],nk));await kput('salt',s);KEY=nk;$('pwBox').innerHTML='';m.textContent='Passwort geändert.'}};
$('bWipe').onclick=()=>{$('pwBox').innerHTML='<div class="card" style="margin-top:10px"><b>Wirklich alles löschen?</b> Vorlage, Antworten, Bilder, Messwerte und Passwort werden von diesem Gerät entfernt.<div class="row" style="margin-top:10px"><button class="pri" id="wYes">Alles löschen</button><button id="wNo">Abbrechen</button></div></div>';
  $('wNo').onclick=()=>$('pwBox').innerHTML='';$('wYes').onclick=async()=>{clearTimeout(mt);await saveQ;await kclear();if(window.IMSWhisper)await IMSWhisper.wipe();showLock('Alles gelöscht.')}};

function renderAll(){if(WH){$('sWh').checked=!!S.set.wh;$('sWhSmall').checked=!!S.set.whSmall}$('sNorm').checked=S.set.norm!==false;$('sSpeak').checked=S.set.speak;$('sRec').checked=S.set.rec;renderStep();renderList();renderJob();schedPrev()}
if(window.speechSynthesis)speechSynthesis.onvoiceschanged=()=>{};
// Sperre, wenn die App länger als 2 Minuten im Hintergrund war
let hiddenAt=0;document.addEventListener('visibilitychange',()=>{if(document.hidden){hiddenAt=Date.now();try{speechSynthesis.cancel()}catch(e){}stopRec();if(KEY){clearTimeout(mt);const snap=JSON.parse(JSON.stringify(S));queue(()=>putJ('meta',snap))}}
  else if(KEY&&hiddenAt&&Date.now()-hiddenAt>120000)saveQ.then(()=>showLock('Gesperrt, weil die App im Hintergrund war.'))});
// Offline-Betrieb und Updates
if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost')){navigator.serviceWorker.register('sw.js',{scope:'./'}).then(reg=>{
  const offer=w=>{const b=$('updBar');b.hidden=false;$('updGo').onclick=()=>{clearTimeout(mt);const snap=KEY?JSON.parse(JSON.stringify(S)):null;(snap?queue(()=>putJ('meta',snap)):Promise.resolve()).then(()=>saveQ).then(()=>{window.__updReq=true;w.postMessage('skip')})}};
  if(reg.waiting&&navigator.serviceWorker.controller)offer(reg.waiting);
  reg.addEventListener('updatefound',()=>{const w=reg.installing;w&&w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)offer(w)})});
  setInterval(()=>reg.update().catch(()=>{}),6*3600*1000)}).catch(()=>{});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(window.__updReq){window.__updReq=false;location.reload()}})}
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
showLock();
}
