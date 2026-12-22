/* IMS IBN & Bericht – Stempeluhr, Einsatzdaten (XFDF/PDF) und Monatsübersicht.
   Alle Daten liegen im selben verschlüsselten Speicher wie der Bericht (Schlüssel „zeit“, PDF unter „zp:<id>“). */
window.IMSZeit=(()=>{
'use strict';
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const xe=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const noon=k=>new Date(k+'T12:00');
const addDay=(k,n)=>{const d=noon(k);d.setDate(d.getDate()+n);return ymd(d)};
const deD=k=>k.split('-').reverse().join('.');
const mins=t=>/^\d\d:\d\d$/.test(t||'')?+t.slice(0,2)*60+ +t.slice(3):null;
const hhmm=m=>pad(Math.floor(m/60))+':'+pad(m%60);
const hm=m=>{m=Math.round(m);return Math.floor(m/60)+':'+pad(m%60)};
const WD=['So','Mo','Di','Mi','Do','Fr','Sa'],MON=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const ROWS=43;

// ---------- Feiertage Nordrhein-Westfalen ----------
function easter(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),n=h+l-7*m+114;return new Date(y,Math.floor(n/31)-1,n%31+1,12)}
const holC={};
function holidays(y){if(holC[y])return holC[y];const o={},e=ymd(easter(y));
  o[y+'-01-01']='Neujahr';o[addDay(e,-2)]='Karfreitag';o[addDay(e,1)]='Ostermontag';o[y+'-05-01']='Tag der Arbeit';o[addDay(e,39)]='Christi Himmelfahrt';o[addDay(e,50)]='Pfingstmontag';o[addDay(e,60)]='Fronleichnam';
  o[y+'-10-03']='Tag der Deutschen Einheit';o[y+'-11-01']='Allerheiligen';o[y+'-12-25']='1. Weihnachtstag';o[y+'-12-26']='2. Weihnachtstag';return holC[y]=o}
const holiday=(k,d)=>holidays(+k.slice(0,4))[k]||(d&&d.f?'Feiertag im Einsatzland':'');

// ---------- Rechnen – wie im IMS-Stundennachweis ----------
// d: s Start Einsatz, k Start Kunde, x Ende Kunde, e Ende Einsatz, p Pause (min), r Reisetag, f Feiertag vor Ort, n Notiz
function calc(d){const s=mins(d.s),k=mins(d.k),x=mins(d.x),e=mins(d.e),p=+d.p||0;
  const site=k!=null&&x!=null&&x>k?x-k:0;return{az:Math.max(0,site-p),rz:s!=null&&e!=null&&e>s?Math.max(0,e-s-site):0}}
// t: 'an' Anreisetag (Zuhause → Einsatzort), 'ab' Abreisetag (Einsatzort → Zuhause)
const TR={an:'Anreisetag',ab:'Abreisetag'};
const TL={an:['Abfahrt Zuhause','Ankunft vor Ort'],ab:['Abfahrt vor Ort','Ankunft Zuhause']};
const isTravel=d=>d.r!=null?!!d.r:!!(d.s&&d.e&&!d.k&&!d.x);
// Einsatz über Mitternacht auf zwei Tage teilen (das PDF rechnet nur innerhalb eines Tages)
function splitNight(d){const ks=['s','k','x','e'],set=ks.filter(q=>d[q]);let cut=-1;
  for(let i=1;i<set.length;i++)if(mins(d[set[i]])<mins(d[set[i-1]])){if(cut>=0)return{err:'Die Uhrzeiten passen nicht zusammen. Bitte prüfen.'};cut=i}
  if(cut<0)return{a:d};
  const last=set[cut-1],a={...d,p:0},b={...d,p:0,n:''};
  for(const q of set.slice(cut))a[q]='';for(const q of set.slice(0,cut))b[q]='';
  a.e='23:59';b.s='00:00';
  if(last==='k'){a.x='23:59';b.k='00:00'}
  // Rest nach Mitternacht macht aus einem Arbeitstag keinen Reisetag
  if(d.r==null){const tr=isTravel(d);for(const q of[a,b])if(isTravel(q)!==tr)q.r=tr}
  const la=calc(a).az,lb=calc(b).az;if(la>=lb)a.p=+d.p||0;else b.p=+d.p||0;
  return{a,b}}

// ---------- Zustand ----------
let H=null,Z=null,view=null,edit=null,tick=null;
const fresh=()=>({v:3,act:null,list:[],map:{},round:0});
const save=()=>{const snap=JSON.parse(JSON.stringify(Z));H.queue(()=>H.putJ('zeit',snap))};
const ein=id=>Z&&Z.list.find(e=>e.id===id)||null;
const act=()=>Z?ein(Z.act):null;
const rep=()=>ein(H.S().eid);
const uid=()=>crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random().toString(36).slice(2);

// ---------- Inland / Ausland ----------
// Land aus der Einsatzdatei (Feld „Country/Land“, sonst Länderkürzel vor der PLZ, z. B. „GR 32011“). Fehlt beides, fragt die App nach.
const INL=/^(d|de|deu|ger|deutschland|germany|allemagne|niemcy|bundesrepublik.*)$/i;
function landOf(e){if(e.land)return{in:e.land.in,n:e.land.n||(e.land.in?'Deutschland':'Ausland')};
  const f=e.fields||{},l=(f.ANLLAND||'').trim();if(l)return{in:INL.test(l),n:l};
  const m=/^([A-Z]{1,3})[-\s]+\d/.exec((f.ANLPLZORT||'').trim());if(m)return{in:INL.test(m[1]),n:m[1]};return null}

// ---------- Sicherheitscheck (Seite 3) ----------
// Wird am ersten Arbeitstag beim Kunden angeboten. Häkchen und Stempel entstehen nur durch Bestätigung am Gerät,
// der Stempel trägt immer den echten Zeitpunkt der Bestätigung.
const QC=['Erstmaliger Sicherheitscheck vor Beginn der Arbeit','Arbeiten mit anderen Gewerken sind abgesprochen, Vorkehrungen gegen gegenseitige Gefährdung getroffen','Gefährdungen und Schutzmaßnahmen sind allen bekannt','Notfallorganisation ist allen bekannt','Jeder trägt seine persönliche Schutzausrüstung, sie ist mängelfrei','Werkzeuge und Geräte sind bekannt, in Ordnung und geprüft (besonders Leitern, Tritte)','Verkehrswege und Arbeitsumfeld sind sauber und abgesichert','Sozialräume sind vorhanden und zumutbar','Gefahrenbereiche sind gekennzeichnet und abgesperrt','Mitarbeiter wurde in die Gefahren und Maßnahmen unterwiesen'];
const KIND=[['SC_Service_checkbox','Service'],['SC_Neuinstallation_checkbox','Neuinstallation'],['SC_Schulung_checkbox','Schulung'],['SC_Software_checkbox','Software']];
const firstWork=e=>(daysOf(e).find(([,d])=>d.k&&!isTravel(d))||[])[0]||null;
const scDue=e=>!!(e&&!e.sc&&Object.keys(e.fields).length&&firstWork(e));
function scValues(e){const c=e.sc,o={};const t=src(e).tech;if(t)o.PVNAME=t;if(!c)return o;for(const k of c.kind)o[k]='Ja';c.q.forEach((v,i)=>{if(v)o[i<9?'SC_Quickcheck_0'+(i+1)+'_checkbox':'SC_Unterweisung_checkbox']='Ja'});o.SC_Teilnehmer_Firma_01_txt='IMS';o.SC_Datum_date=c.d;return o}
let scQ=null,scK=null,scId=null;
function renderSafe(){const e=act(),b=$('zSafe'),due=scDue(e);$('zDot').hidden=!Z.list.some(scDue);
  if(!e||(!due&&!e.sc)){b.hidden=true;b.innerHTML='';return}b.hidden=false;
  if(e.sc){const op=QC.filter((_,i)=>!e.sc.q[i]);b.className='card scok';b.innerHTML=`<span><b>Sicherheitscheck ${op.length?'gestempelt, '+op.length+' offen':'gestempelt'}</b><span class="mut">${esc(e.sc.name)}, ${esc(e.sc.d)}, ${esc(e.sc.t)} Uhr${op.length?'. Offen: '+esc(op.join('; ')):''}</span></span><button class="ghost sm" data-c="redo">Neu ausfüllen</button>`;return}
  b.className='card';
  if(scId!==e.id){scId=e.id;scQ=QC.map(()=>false);scK=['SC_Service_checkbox']}
  const k=firstWork(e),late=k<ymd(new Date())||(mins(nowRaw())-mins(e.days[k].k)>=60);
  b.innerHTML=`<h2>Sicherheitscheck</h2><p class="${late?'msg':'mut'}" style="margin:0 0 8px">${late?'Noch offen. ':''}Erster Arbeitstag beim Kunden: Geh die Punkte kurz durch und bestätige sie.</p><div class="row">${KIND.map(([f,n])=>`<button class="sm" data-k="${f}" aria-pressed="${scK.includes(f)}">${n}</button>`).join('')}</div>
  <div style="margin-top:6px">${QC.map((q,i)=>`<label class="chk"><input type="checkbox" data-q="${i}"${scQ[i]?' checked':''}><span>${esc(q)}</span></label>`).join('')}</div>
  <button data-c="all" style="width:100%;margin-top:10px">Alle Punkte geprüft und in Ordnung</button><button class="pri" data-c="ok" style="width:100%;margin-top:8px"${scQ.some(Boolean)?'':' disabled'}>Bestätigen und stempeln</button>`}
const nowRaw=()=>{const d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes())};
function safeClick(ev){const e=act();if(!e)return;const k=ev.target.closest('[data-k]'),c=ev.target.closest('[data-c]');
  if(k){const f=k.dataset.k;scK=scK.includes(f)?scK.filter(x=>x!==f):[...scK,f];renderSafe();return}if(!c)return;
  if(c.dataset.c==='all'){scQ=QC.map(()=>true);renderSafe()}
  else if(c.dataset.c==='redo'){delete e.sc;scId=null;save();renderSafe()}
  else if(c.dataset.c==='ok'){e.sc={q:[...scQ],kind:[...scK],d:deD(ymd(new Date())),t:nowRaw(),name:src(e).tech||'Techniker'};scId=null;save();renderSafe()}}

// ---------- XFDF lesen und schreiben ----------
function readXfdf(txt){const x=new DOMParser().parseFromString(txt,'application/xml');if(x.getElementsByTagName('parsererror').length)throw new Error('XFDF-Datei konnte nicht gelesen werden.');
  const f={};const walk=(el,pre)=>{for(const c of el.children){if(c.localName!=='field')continue;const n=(pre?pre+'.':'')+(c.getAttribute('name')||'');const v=[...c.children].filter(q=>q.localName==='value');
    if(v.length)f[n]=v.map(q=>q.textContent).join(', ').trim();walk(c,n)}};
  const root=x.getElementsByTagNameNS('*','fields')[0];if(!root)throw new Error('In dieser XFDF-Datei stehen keine Formularfelder.');walk(root,'');
  const h=x.getElementsByTagNameNS('*','f')[0];return{fields:f,href:h&&h.getAttribute('href')||''}}
const daysOf=e=>Object.keys(e.days).sort().map(k=>[k,e.days[k]]);
function rowValues(e){const o={},ds=daysOf(e).slice(0,ROWS);let A=0,R=0,A1=0,R1=0;
  ds.forEach(([k,d],i)=>{const n=i+1,c=calc(d),az=c.az/60,rz=c.rz/60;A+=az;R+=rz;if(n<=15){A1+=az;R1+=rz}
    o['Datum'+n]=deD(k);o['Start'+n]=d.s||'';o['StartKunde'+n]=d.k||'';o['EndeKunde'+n]=d.x||'';o['Ende'+n]=d.e||'';o['Pause'+n]=+d.p?hhmm(+d.p):d.pz&&d.k&&d.x?'00:00':'';o['AZ'+n]=String(+az.toFixed(4));o['RZ'+n]=String(+rz.toFixed(4));if(isTravel(d))o['Checkbox'+n]='Ja'});
  o.AZSUMME=String(+A1.toFixed(4));o.RZSUMME=String(+R1.toFixed(4));o.AZSUMME2=String(+A.toFixed(4));o.RZSUMME2=String(+R.toFixed(4));return o}
function buildXfdf(e){const all={...e.fields,...rowValues(e),...scValues(e)};
  return '<?xml version="1.0" encoding="utf-8"?><xfdf xmlns="http://ns.adobe.com/xfdf/" xml:space="preserve">\n<fields>\n'+Object.keys(all).map(n=>`<field name="${xe(n)}">\n<value>${xe(all[n])}</value>\n</field>`).join('\n')+`\n</fields>\n<f href="${xe(e.href||e.name+'.pdf')}"/>\n</xfdf>\n`}
// Ausgefüllte PDF-Kopie zum Ansehen und Verschicken. Das Original bleibt unverändert.
const deN=v=>(+v).toFixed(2).replace('.',',');
async function fillPdf(e,bytes){const P=PDFLib,doc=await P.PDFDocument.load(bytes,{ignoreEncryption:true,updateMetadata:false});
  doc.catalog.delete(P.PDFName.of('Perms'));const form=doc.getForm(),font=await doc.embedFont(P.StandardFonts.Helvetica);
  const rv=rowValues(e),vals={...e.fields,...rv,...scValues(e)};
  const ok=s=>[...String(s)].map(c=>{try{font.encodeText(c);return c}catch(x){return'?'}}).join('');
  for(const fl of form.getFields()){const n=fl.getName();if(/^AN_Unterschrift|Unterschrift|^Senden/.test(n)&&!(fl instanceof P.PDFTextField))continue;
    try{fl.enableReadOnly&&fl.disableReadOnly();
      if(fl instanceof P.PDFCheckBox){if(vals[n]&&vals[n]!=='Off'){fl.check();fl.updateAppearances();if(/^SC_(?!Unterweisung)/.test(n))for(const w of fl.acroField.getWidgets()){const r=w.getRectangle();doc.getPages()[2].drawRectangle({x:Math.min(r.x,r.x+r.width)-.5,y:Math.min(r.y,r.y+r.height)-.5,width:Math.abs(r.width)+1,height:Math.abs(r.height)+1,borderColor:P.rgb(0,0,0),borderWidth:1.4})}}continue}
      if(!(fl instanceof P.PDFTextField)||vals[n]==null)continue;
      const num=/^(AZ|RZ)(\d+|SUMME2?)$/.test(n);fl.setText(ok(num?deN(vals[n]):vals[n]));
      if(!num&&!/^(Datum|Start|Ende|Pause)/.test(n))for(const w of fl.acroField.getWidgets()){const r=w.getRectangle();if(n!=='ANP_BEMERKUNG'){const t=ok(vals[n]);let fs=9;while(fs>5&&font.widthOfTextAtSize(t,fs)>Math.abs(r.width)-5)fs-=.5;fl.setFontSize(fs)}}
      fl.updateAppearances(font)}catch(x){}}
  // Sichtbarer Stempel in beiden Unterschriftsfeldern des Sicherheitschecks
  if(e.sc){const bold=await doc.embedFont(P.StandardFonts.HelveticaBold),pg=doc.getPages()[2],col=P.rgb(.05,.25,.5);
    for(const n of['SC_Teilnehmer_Unterschrift_01','Unterschrift Verantwortlicher Kunde'])try{const w=form.getField(n).acroField.getWidgets()[0].getRectangle(),fh=Math.abs(w.height),H2=Math.min(28,fh-6),W2=Math.abs(w.width)-8,x=Math.min(w.x,w.x+w.width)+4,y=Math.min(w.y,w.y+w.height)+(fh-H2)/2;
    pg.drawRectangle({x,y,width:W2,height:H2,borderColor:col,borderWidth:1.2});
    pg.drawText(ok(e.sc.name),{x:x+6,y:y+H2-11,size:9.5,font:bold,color:col});pg.drawText(ok('Digital bestätigt am '+e.sc.d+', '+e.sc.t+' Uhr'),{x:x+6,y:y+5,size:7,font,color:col})}catch(x){}}
  return doc.save({updateFieldAppearances:false})}

// ---------- Einsatzdaten → Bericht ----------
const SNO=/\bSNO[-\s]?\d[\w-]*/gi;
function src(e){const f=e.fields||{},g=n=>(f[n]||'').trim(),bem=g('ANP_BEMERKUNG'),ds=daysOf(e),lf=g('AUFTRAGLIEFERAUFTRAGSNUMMER'),nr=lf.replace(/\([^)]*\)/g,' ').match(/[\w.-]+/),kl=/\(\s*([^)]+?)\s*\)/.exec(lf);
  const per=ds.length?(ds.length>1?deD(ds[0][0])+' – '+deD(ds[ds.length-1][0]):deD(ds[0][0])):'';
  return{firma:g('ANLFIRMA'),strasse:g('ANLSTRASSE'),ort:g('ANLPLZORT'),land:g('ANLLAND'),adresse:[g('ANLSTRASSE'),g('ANLPLZORT'),g('ANLLAND')].filter(Boolean).join(', '),kontakt:g('ANLENAME'),tel:g('ANLTEL'),mobil:g('ANLEMOBIL'),email:g('ANLEMAIL'),
    projekt:nr?nr[0]:'',auftrag:g('AUFTRAG'),anlage:kl?kl[1]:'',einsatz:g('SESERVICEEINSATZ'),liefer:lf,bestell:g('AUFTRAGBESTELLUNG'),art:g('AUFTRAGSART'),betreiber:g('BETREIBERANLAGE'),typ:g('AUFTRAGANLAGENTYP_TXT'),
    sno:(bem.match(SNO)||[]).join(', '),grund:bem.replace(SNO,'').replace(/^[\s,;:\/|-]+|[\s,;:\/|-]+$/g,''),tech:g('PVNAME').replace(/^(Herrn?|Frau|Mr\.?|Mrs\.?|Ms\.?)\s+/i,''),zeitraum:per}}
const SRC={firma:'Kunde',adresse:'Adresse komplett',strasse:'Straße',ort:'PLZ / Ort',land:'Land',kontakt:'Ansprechpartner',tel:'Telefon',mobil:'Mobil',email:'E-Mail',projekt:'Projektnummer',auftrag:'Auftragsnummer (IMS-Order)',anlage:'Anlagennummer',einsatz:'Serviceeinsatz-Nr.',liefer:'Lieferauftragsnr. komplett',bestell:'Kunden-Bestellnr.',art:'Auftragsart',betreiber:'Betreiberanlage',typ:'Anlagentyp',sno:'SNO-Nummer',grund:'Servicegrund',tech:'Techniker',zeitraum:'Zeitraum (Stempeluhr)'};
const nl=s=>String(s||'').toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const GUESS=[[/bestell|customer order|purchase|\bpo\b/,'bestell'],[/projekt|project/,'projekt'],[/liefer\w*auftrag|supply order/,'liefer'],[/service ?einsatz|service order|einsatz ?(nr|nummer|no)/,'einsatz'],
  [/(auftrags?|order) ?(nr|nummer|no|number)\b|^auftrag$|^order$/,'auftrag'],[/auftragsart|type of service/,'art'],
  [/\bsno\b|(serien|serial) ?(nr|nummer|no|number)\b/,'sno'],[/(anlagen?|system|maschinen?|geräte|plant|machine) ?(nr|nummer|no|number)\b|^anlage$|^plant$|^system$/,'anlage'],[/anlagen ?typ|system ?(type|config)|type of (system|plant)/,'typ'],
  [/betreiber ?anlage|operating facility|^facility$|^walzwerk$|^mill$/,'betreiber'],
  [/ansprechpartner|contact/,'kontakt'],[/mobil/,'mobil'],[/telefon|phone|^tel\b/,'tel'],[/e ?mail/,'email'],
  [/service ?grund|(grund|anlass) (des|der|für|vom)|^grund$|^anlass$|reason|purpose/,'grund'],
  [/techniker|service engineer|bearbeiter|ersteller|verfasser|author|ausführender|inbetriebnehmer|commissioning engineer/,'tech'],
  [/zeitraum|period|einsatzdauer/,'zeitraum'],[/adresse|anschrift|address/,'adresse'],[/straße|strasse|street/,'strasse'],[/^(plz|ort|standort|einsatzort|location|site|city|plz ort|ort plz)$/,'ort'],[/^land$|^country$/,'land'],
  [/^(kunde|kundenname|customer|client|firma|auftraggeber|endkunde|company|kunde firma|name des kunden|customer name|name of customer)$/,'firma']];
const usable=p=>p.type==='text'&&p.lay!=='g';
const guess=l=>(GUESS.find(([r])=>r.test(l))||['',''])[1];
function srcFor(p){if(!usable(p))return'';const l=nl(p.label);return Object.hasOwn(Z.map,l)?Z.map[l]:guess(l)}
function autofill(){const e=Z&&rep(),S=H.S(),r={n:0,kept:0,ziel:0};if(!e||!S.points.length)return r;const v=src(e);
  for(const p of S.points){const k=srcFor(p);if(!k||!(k in v))continue;r.ziel++;const val=v[k];const a=H.A(p.id);
    if(!a.text.trim()||(a.auto!=null&&a.text===a.auto)){if(a.text!==(val||'')){a.text=val||'';r.n++}a.auto=val||''}
    else if(a.text.trim()!==val)r.kept++}
  if(!S.job.name.trim()&&v.einsatz)S.job.name=H.safeName([v.einsatz,v.firma.split(/\s+/).slice(0,2).join(' ')].filter(Boolean).join(' '));
  return r}
function applyMsg(r){const S=H.S();if(!S.points.length)return'Einsatzdaten geladen. Lade noch deinen Word-Bericht, dann werden die Felder automatisch gefüllt.';
  if(!r.ziel)return'Einsatzdaten geladen, aber kein passendes Feld im Bericht erkannt. Ordne die Felder unten einmal zu.';
  return'Bericht gefüllt: '+r.n+(r.n===1?' Feld':' Felder')+' übernommen'+(r.kept?', '+r.kept+' eigene Eintragungen behalten':'')+'.'}

async function importFiles(files){const msg=$('zMsg');let e=null,out='';
  const fs=[...files].sort((a,b)=>/\.pdf$/i.test(a.name)-/\.pdf$/i.test(b.name));
  try{for(const f of fs){
      if(/\.xfdf$/i.test(f.name)||/xfdf|xml/.test(f.type)){if(f.size>5e6)throw new Error('Die XFDF-Datei ist zu groß.');
        const x=readXfdf(await f.text()),nr=(x.fields.SESERVICEEINSATZ||'').trim();
        if(!nr&&!x.fields.ANLFIRMA)throw new Error('In „'+f.name+'“ stehen keine Einsatzdaten von IMS.');
        e=Z.list.find(q=>nr&&q.nr===nr);const days={};const own={};
        for(const n in x.fields){const m=/^(Datum|Start|StartKunde|EndeKunde|Ende|Pause|Checkbox)(\d+)$/.exec(n);if(m)(own[m[2]]=own[m[2]]||{})[m[1]]=x.fields[n];}
        for(const n in own){const o=own[n],m=/^(\d\d)\.(\d\d)\.(\d{4})$/.exec(o.Datum||'');if(!m)continue;const d={s:o.Start||'',k:o.StartKunde||'',x:o.EndeKunde||'',e:o.Ende||'',p:mins(o.Pause)||0,n:''};if(o.Checkbox&&o.Checkbox!=='Off')d.r=true;else if(isTravel(d))d.r=false;days[m[3]+'-'+m[2]+'-'+m[1]]=d}
        const base=Object.fromEntries(Object.entries(x.fields).filter(([n])=>!/^(Datum|Start|StartKunde|EndeKunde|Ende|Pause|Checkbox|AZ|RZ)(\d+|SUMME2?)$|^SC_/.test(n)));
        if(!e){e={id:uid(),nr,days:{},pdf:null};Z.list.unshift(e)}
        e.fields=base;e.href=x.href;e.file=f.name;e.name=[nr,x.fields.ANLFIRMA].filter(Boolean).join(' ')||f.name;e.days={...days,...e.days}}
      else if(/\.pdf$/i.test(f.name)){const t=e||rep()||act();if(!t)throw new Error('Bitte zuerst die XFDF-Datei wählen, dann gehört die PDF zum richtigen Einsatz.');
        if(t.fields.ANLFIRMA&&!e&&t.nr&&/\d{8}/.test(f.name)&&!f.name.includes(t.nr))throw new Error('„'+f.name+'“ gehört nicht zu Einsatz '+t.nr+'.');
        const b=new Uint8Array(await f.arrayBuffer());if(String.fromCharCode(...b.slice(0,4))!=='%PDF')throw new Error('„'+f.name+'“ ist keine PDF.');
        await H.queue(()=>H.putB('zp:'+t.id,b));t.pdf=f.name;e=t;out='PDF gespeichert. '}
      else throw new Error('„'+f.name+'“ ist weder XFDF noch PDF.')}
    if(e){H.S().eid=e.id;Z.act=e.id;save();const r=autofill();H.saveMeta();H.renderAll();$('zMsg').textContent=out+applyMsg(r)}
  }catch(x){if(e)save();render();msg.textContent=x.message}}

// ---------- Stempeln ----------
const STEPS=[['s','Abfahrt','Start Einsatz'],['k','Ankunft beim Kunden','Start Kunde'],['x','Fertig beim Kunden','Ende Kunde'],['e','Zurück','Ende Einsatz']];
function openDay(e){const t=ymd(new Date()),y=addDay(t,-1);for(const k of[t,y]){const d=e.days[k];if(d&&(d.s||d.k)&&!d.e&&(k===t||d.live))return k}return t}
function nowT(){const d=new Date();let m=d.getHours()*60+d.getMinutes();const r=+Z.round||0;if(r)m=Math.min(1439,Math.round(m/r)*r);return hhmm(m)}
// Doppeltipp-Schutz und Rückgängig für den letzten Stempel
let undo=null,hold=false,holdT=null;
const setHold=v=>{hold=v;for(const b of $('zBtns').querySelectorAll('button'))b.disabled=v};
function lockBtns(){clearTimeout(holdT);setHold(true);holdT=setTimeout(()=>setHold(false),900)}
function said(t,e,before){undo={id:e.id,days:before};const m=$('zStampMsg');m.innerHTML=`<span>${esc(t)}</span><button class="sm" data-u="1">Rückgängig</button>`;lockBtns()}
function doUndo(){const e=undo&&ein(undo.id);if(!e)return;e.days=JSON.parse(undo.days);undo=null;clearTimeout(holdT);hold=false;save();render();$('zStampMsg').textContent='Stempel zurückgenommen.'}
function stamp(q,typ,at){const e=act();if(!e||hold)return;const before=JSON.stringify(e.days);const k=openDay(e),d=e.days[k]||(e.days[k]={s:'',k:'',x:'',e:'',p:0,n:''});d.live=true;
  if(typ){d.t=typ;d.r=true}
  if(d.ps&&(q==='x'||q==='e'))pauseEnd(d);
  d[q]=at||nowT();if(q==='k')delete d.arr;if(q==='k'&&!d.s)d.s=d.k;if(q==='e')delete d.live;
  let info='';
  if(q==='e'){const r=splitNight(d);if(r.err)info=r.err;else if(r.b){const nk=addDay(k,1);if(e.days[nk]&&(e.days[nk].s||e.days[nk].k))info='Über Mitternacht: Für den Folgetag gibt es schon einen Eintrag, bitte von Hand aufteilen.';else{e.days[k]=r.a;e.days[nk]=r.b;info='Über Mitternacht – auf zwei Tage aufgeteilt (23:59 / 00:00).'}}}
  save();render();kind=null;said(info||(TR[d.t]?TR[d.t]+(q==='e'?', Ankunft':', Abfahrt'):LBL[q])+' '+(e.days[k]&&e.days[k][q]||nowT())+' gestempelt.',e,before)}
// Tagesart ist jederzeit frei wählbar. Anreise, Arbeit und Abreise am selben Tag ergeben eine Zeile im Stundennachweis.
function setKind(t){const e=act(),d=e&&e.days[openDay(e)];if(!e)return;if(!d){kind=t;renderStamp();return}
  if(hold||kindNow(e,d)===t)return;kind=null;const b=JSON.stringify(e.days);let m='';
  if(!d.k){
    if(t==='w'){if(d.e){d.arr=d.e;d.e='';d.live=true;m='Die Anreise gehört jetzt zum Arbeitstag. Stempele die Ankunft beim Kunden.'}else m='Als Arbeitstag markiert.';delete d.t;delete d.r}
    else{d.t=t;d.r=true;m='Als '+TR[t]+' markiert.'}}
  else if(t==='an'){renderStamp();$('zStampMsg').textContent='Du bist heute schon beim Kunden gestempelt. Deine Anreise ist die Zeit bei „Abfahrt“, tippe darauf, um sie zu ändern.';return}
  else if(t==='w'){if(d.ab){delete d.ab;m='Als Arbeitstag markiert.'}else{renderStamp();return}}
  else if(d.x&&!d.e){d.ab=true;m='Abreise läuft seit '+d.x+'.'}
  else{kind='ab';renderStamp();$('zStampMsg').textContent='';return}
  save();render();said(m,e,b)}
function startLeave(){const e=act(),d=e&&e.days[openDay(e)];if(!d||hold)return;const b=JSON.stringify(e.days);if(d.ps)pauseEnd(d);if(!d.x)d.x=nowT();d.e='';d.ab=true;d.live=true;kind=null;save();render();said('Abreise '+nowT()+' gestempelt.',e,b)}
function setPause(m){const e=act(),d=e&&e.days[openDay(e)];if(!d)return;m=Math.round(+m);if(!(m>=0&&m<=600))return;d.p=m;d.pz=true;save();render();$('zStampMsg').textContent=m?'Pause '+m+' min eingetragen.':'Keine Pause eingetragen.'}
function pauseEnd(d){d.p=(+d.p||0)+Math.max(0,Math.round((Date.now()-d.ps)/60000));delete d.ps}
function pause(){const e=act();if(!e)return;const d=e.days[openDay(e)];if(!d)return;if(d.ps)pauseEnd(d);else d.ps=Date.now();save();render()}
const LBL={s:'Abfahrt',k:'Ankunft',x:'Fertig',e:'Zurück'};
// Nach „Fertig beim Kunden“ muss die Pause beantwortet sein (0 oder Minuten)
const needPause=d=>!!(d&&d.live&&d.x&&!(+d.p)&&!d.pz&&!TR[d.t]);
let kind=null;
// ab: Abreise am Arbeitstag begonnen (Tageseinsatz) · arr: Ankunft einer Anreise, der am selben Tag Arbeit folgt
const kindNow=(e,d)=>d?kind||(TR[d.t]?d.t:d.ab?'ab':'w'):kind||(Object.keys(e.days).length?'w':'an');
const nextStep=d=>!d?'s':d.e?null:!d.s&&!d.k?'s':!d.k?'k':!d.x?'x':'e';

// ---------- Anzeige ----------
function render(){if(!H||!Z)return;renderCard();renderStamp();renderLand();renderSafe();renderDays();renderMonth()}
function options(sel,empty){return(empty?`<option value="">${esc(empty)}</option>`:'')+Z.list.map(e=>`<option value="${esc(e.id)}"${e.id===sel?' selected':''}>${esc(e.name)}</option>`).join('')}
function renderCard(){const e=rep(),S=H.S();$('zSel').innerHTML=options(S.eid,'Kein Einsatz');$('zSelWrap').hidden=!Z.list.length;$('zMapWrap').hidden=!e;$('zMsg').textContent='';$('zFiles').innerHTML=[['Einsatzdatei',e&&e.file&&e.href?e.file:''],['Stundennachweis',e&&e.pdf||''],['Word-Bericht',S.tplName||'']].map(([n,v])=>`<li class="${v?'on':''}"><b>${n}</b><span>${esc(v||'fehlt noch')}</span></li>`).join('');if(!e){$('zMap').innerHTML='';return}
  const v=src(e),pts=S.points.filter(usable);
  $('zMap').innerHTML=Object.keys(SRC).filter(k=>v[k]).map(k=>{const t=pts.filter(p=>srcFor(p)===k);
    return`<li><div><span class="mut">${esc(SRC[k])}</span><b>${esc(v[k])}</b></div>${pts.length?`<select data-src="${k}" aria-label="Feld im Bericht für ${esc(SRC[k])}"><option value="">nicht übernehmen</option>${pts.map(p=>`<option value="${esc(nl(p.label))}"${p===t[0]?' selected':''}>→ ${esc(p.label)}</option>`).join('')}</select>`:''}</li>`}).join('')
    +(v.grund?'':'<li><span class="mut">Kein Servicegrund in der Datei. Er wird aus dem Feld „Arbeitsbeschreibung“ gelesen, sobald dort mehr als die SNO-Nummer steht.</span></li>')}
// Tageslinie: ein Impuls je Stempel – wie im App-Symbol
function trace(on){const N=on.length,X=on.map((_,i)=>N===2?(i?273:91):44+92*i),n=on.lastIndexOf(true);let p='M0 40';X.forEach((x,i)=>{p+=on[i]?` L${x-12} 40 Q${x-5} 40 ${x} 8 Q${x+5} 40 ${x+12} 40`:` L${x} 40`});p+=' L364 40';
  return`<svg viewBox="0 0 364 48" class="trace" aria-hidden="true"><path d="${p}" class="t0"/><path d="${p}" class="t1" style="clip-path:inset(0 ${n<0?100:n===N-1?0:Math.round((1-(X[n]+14)/364)*100)}% 0 0)"/></svg>`}
function status(d){if(!d)return'Heute noch nicht gestempelt';const c=calc(d),tr=TR[d.t],run=t=>hm(Math.max(0,(mins(nowRaw())-mins(t)+1440)%1440));
  if(d.e&&tr)return tr+' beendet, Reisezeit '+hm(c.rz)+' h';if(tr)return tr+' seit '+run(d.s)+' h';if(d.e)return'Arbeitszeit '+hm(c.az)+' h, Reisezeit '+hm(c.rz)+' h';if(d.ps)return'Pause seit '+hm((Date.now()-d.ps)/60000)+' h';if(needPause(d))return'Pause angeben';if(d.x)return(d.ab?'Abreise seit ':'Rückweg seit ')+run(d.x)+' h';if(d.arr)return'Angekommen um '+d.arr;if(d.k)return'Beim Kunden seit '+run(d.k)+' h';return'Unterwegs seit '+run(d.s)+' h'}
function renderHead(){const b=$('hStat'),e=act();const k=e&&openDay(e),d=e&&e.days[k],live=d&&(d.s||d.k)&&!d.e;b.hidden=!e;if(!e)return;b.classList.toggle('live',!!live);b.lastElementChild.textContent=live?status(d).replace('Beim Kunden','Kunde').replace(' seit','').replace(/ h$/,''):'Stempeln'}
function renderStamp(){renderHead();const e=act();$('zAct').innerHTML=options(Z.act,'Einsatz wählen');$('zClock').textContent=nowRaw();
  const dn=$('zDay');$('zTrace').innerHTML='';$('zMarks').innerHTML='';if(!e){dn.textContent='Lade zuerst die Einsatzdatei im Bereich Bericht oder lege unten einen Einsatz ohne Datei an.';$('zBtns').innerHTML='';$('zPause').hidden=true;$('zKind').hidden=true;$('zAsk').hidden=true;return}
  const k=openDay(e),d=e.days[k],nx=nextStep(d);
  const kd=kindNow(e,d),tr=TL[d?d.t:kd],marks=tr?[['s',tr[0]],['e',tr[1]]]:STEPS.map(([q])=>[q,LBL[q]]),work=!!(d&&d.k);
  $('zKind').hidden=false;$('zKind').innerHTML=[['an','Anreise','zum Ort'],['w','Arbeitstag','beim Kunden'],['ab','Abreise','vom Ort']].map(([v,n,x])=>`<button data-k="${v}" aria-pressed="${v===kd}">${n}<small>${x}</small></button>`).join('');
  $('zTrace').innerHTML=trace(marks.map(([q])=>!!(d&&d[q])));$('zMarks').style.gridTemplateColumns=`repeat(${marks.length},1fr)`;
  $('zMarks').innerHTML=marks.map(([q,l])=>`<button data-m="${q}" class="${d&&d[q]?'on':''}"><b>${esc(d&&d[q]||'–')}</b><span>${l}</span></button>`).join('');
  const ask=needPause(d);$('zAsk').hidden=!ask;$('zBtns').innerHTML=ask?'':!d?`<button class="pri" data-q="s"${tr?` data-t="${kd}"`:''}>${tr?(kd==='an'?'Anreise starten':'Abreise starten'):'Arbeitstag starten'}</button>`:work&&kind==='ab'?'<button class="pri" data-go="1">Abreise starten</button>':d.e?'<button data-m="new">Weiteren Tag nachtragen</button>':tr||(work&&d.ab)?'<button class="pri" data-q="e">Angekommen</button>':d.arr?`<button class="pri" data-q="k">Ankunft beim Kunden</button><button data-q="k" data-at="${esc(d.arr)}">War um ${esc(d.arr)}</button>`:`<button class="pri" data-q="${nx}">${esc(STEPS.find(x=>x[0]===nx)[1])}</button>`;
  if(hold)setHold(true);
  $('zPause').hidden=!(d&&d.k&&!d.x)||kind==='ab';$('zPause').textContent=d&&d.ps?'Pause beenden':'Pause';$('zPause').setAttribute('aria-pressed',!!(d&&d.ps));
  dn.textContent=(k===ymd(new Date())?'':deD(k)+': ')+status(d)+(d&&+d.p?', Pause '+d.p+' min':'')}
const tags=(k,d)=>{const w=noon(k).getDay(),t=[];if(w===6)t.push('Samstag');if(w===0)t.push('Sonntag');const h=holiday(k,d);if(h)t.push(h);if(isTravel(d))t.push(TR[d.t]||'Reisetag');return t};
function dayRow(e,k,d,showE){const c=calc(d);return`<li><button data-e="${esc(e.id)}" data-d="${k}"><span class="wd">${WD[noon(k).getDay()]}<b>${+k.slice(8)}.${+k.slice(5,7)}.</b></span><span class="tm">${!d.k&&!d.x?esc((d.s||'–')+' bis '+(d.e||'offen')):[d.s,d.k,d.x,d.e].map(x=>`<u>${esc(x||'–')}</u>`).join('')}${+d.p?` <span class="mut">Pause ${esc(d.p)}</span>`:''}${tags(k,d).map(t=>`<i class="tag">${esc(t)}</i>`).join('')}${showE?`<span class="mut">${esc(e.name)}</span>`:''}${d.n?`<span class="mut">${esc(d.n)}</span>`:''}</span><span class="hr${c.az>600?' over':''}"><b>${hm(c.az)}</b><span class="mut">R ${hm(c.rz)}</span></span></button></li>`}
function renderLand(){const e=act(),b=$('zLand');b.hidden=!e;if(!e){b.innerHTML='';return}const l=landOf(e);
  if(l&&!e.askLand){b.innerHTML=`<span>${esc(l.n)} · <b>${l.in?'Inland':'Ausland'}</b></span><button class="ghost sm" data-l="ask">Ändern</button>`;b.className='zl';return}
  b.className='zl ask';b.innerHTML=`<span><b>${l?'Wo ist der Einsatz?':'In der Einsatzdatei steht kein Land. Wo ist der Einsatz?'}</b></span><input id="zLn" placeholder="Land (optional)" aria-label="Land" value="${esc(l&&l.n||'')}"><button data-l="in">Inland</button><button data-l="out">Ausland</button>`}
function renderDays(){const e=act();$('zSheet').hidden=!e;if(!e)return;const ds=daysOf(e);let a=0,r=0;for(const[,d]of ds){const c=calc(d);a+=c.az;r+=c.rz}
  $('zSum').textContent=ds.length?ds.length+(ds.length===1?' Tag':' Tage')+', Arbeitszeit '+hm(a)+' h, Reisezeit '+hm(r)+' h':'Noch keine Tage erfasst.';
  $('zDays').innerHTML=ds.map(([k,d])=>dayRow(e,k,d)).join('');
  if(scDue(e))$('zSum').textContent+=', Sicherheitscheck offen';
  const over=ds.length>ROWS;$('zWarn').textContent=over?'Das Formular hat nur '+ROWS+' Zeilen. Die übrigen '+(ds.length-ROWS)+' Tage fehlen im Stundennachweis.':ds.some(([,d])=>calc(d).az>600)?'Rot markierte Tage haben mehr als 10 Stunden Arbeitszeit, auch das PDF färbt sie rot.':'';
  $('zX').disabled=!ds.length||!Object.keys(e.fields).length;$('zP').disabled=!ds.length||!e.pdf;$('zHow').textContent=!Object.keys(e.fields).length?'Für den Stundennachweis fehlt die XFDF-Datei. Lade sie im Bereich „Bericht“.':e.pdf?'':'Für die PDF-Kopie lade zusätzlich die PDF-Datei im Bereich „Bericht“.'}
function monthData(){const ym=view.getFullYear()+'-'+pad(view.getMonth()+1),all=[];for(const e of Z.list)for(const[k,d]of daysOf(e))if(k.startsWith(ym))all.push([e,k,d]);all.sort((a,b)=>a[1]<b[1]?-1:a[1]>b[1]?1:0);return all}
const GR=[['Samstage',(k)=>noon(k).getDay()===6],['Sonntage',(k)=>noon(k).getDay()===0],['Feiertage',(k,d)=>!!holiday(k,d)],['Reisetage',(k,d)=>isTravel(d)],['Anreisetage',(k,d)=>isTravel(d)&&d.t==='an'],['Abreisetage',(k,d)=>isTravel(d)&&d.t==='ab']];
// Ein Kalendertag zählt einmal; war er teils im Ausland, zählt er als Ausland.
function landCount(all){const by={},miss=new Set();for(const[e,k,d]of all){const l=landOf(e),w=l?(l.in?1:3):2;if(!l)miss.add(e);const o=by[k]||(by[k]={w:0,r:false});if(w>o.w)o.w=w;if(isTravel(d))o.r=true}
  const c={in:{t:0,r:0},open:{t:0,r:0},out:{t:0,r:0},miss:[...miss]};for(const k in by){const x=c[by[k].w===1?'in':by[k].w===2?'open':'out'];x.t++;if(by[k].r)x.r++}return c}
function renderMonth(){const all=monthData();$('zmT').textContent=MON[view.getMonth()]+' '+view.getFullYear();let a=0,r=0;for(const[,,d]of all){const c=calc(d);a+=c.az;r+=c.rz}
  $('zmK').innerHTML=`<div><span class="mut">Arbeitszeit</span><b>${hm(a)}</b></div><div><span class="mut">Reisezeit</span><b>${hm(r)}</b></div><div><span class="mut">Tage</span><b>${new Set(all.map(x=>x[1])).size}</b></div>`;
  const L=landCount(all),lr=(n,x)=>`<tr><th>${n}</th><td>${x.t}</td><td>${x.r}</td></tr>`;$('zmL').innerHTML='<tr><th></th><td>Einsatztage</td><td>davon Reisetage</td></tr>'+lr('Inland',L.in)+lr('Ausland',L.out)+(L.open.t?lr('Land offen',L.open):'');
  $('zmA').innerHTML=L.miss.map(e=>`<div class="note"><span>Land fehlt: ${esc(e.name)}</span><span class="row"><button data-e="${esc(e.id)}" data-l="in">Inland</button><button data-e="${esc(e.id)}" data-l="out">Ausland</button></span></div>`).join('');
  $('zmG').innerHTML=GR.map(([n,t])=>{const m=all.filter(([,k,d])=>t(k,d)),ks=[...new Set(m.map(x=>x[1]))];let q=0;for(const[,,d]of m){const c=calc(d);q+=c.az+c.rz}return`<li><span><b>${n}</b><span class="mut">${ks.length?ks.map(k=>+k.slice(8)+'.').join(' '):'keine'}</span></span><span class="hr"><b>${ks.length}</b><span class="mut">${hm(q)} h</span></span></li>`}).join('');
  $('zmD').innerHTML=all.length?all.map(([e,k,d])=>dayRow(e,k,d,true)).join(''):'<li class="mut" style="padding:10px 0">Keine Einträge in diesem Monat.</li>';$('zmC').disabled=!all.length}

// ---------- Tag bearbeiten ----------
function openEdit(eid,k){const e=ein(eid);if(!e)return;const d=k&&e.days[k]||{s:'',k:'',x:'',e:'',p:0,n:''};edit={eid,k};const box=$('zEdit');
  const nk=k||ymd(new Date());
  box.innerHTML=`<div class="card"><h2>${k?'Tag bearbeiten':'Tag nachtragen'}</h2><div class="mut" style="margin-bottom:8px">${esc(e.name)}</div>
  <label for="zeD">Datum</label><input id="zeD" type="date" value="${nk}">
  <div class="g2">${STEPS.map(([q,l,s])=>`<div><label for="ze_${q}">${esc(s)}</label><input id="ze_${q}" type="time" value="${esc(d[q])}"></div>`).join('')}</div>
  <div class="g2"><div><label for="zeP">Pause (Minuten)</label><input id="zeP" type="number" min="0" max="600" inputmode="numeric" value="${esc(+d.p||0)}"></div><div><label for="zeN">Notiz</label><input id="zeN" value="${esc(d.n||'')}"></div></div>
  <label for="zeR" style="margin-top:10px">Art des Tages</label><select id="zeR">${[['','Arbeitstag'],['an','Anreisetag (Zuhause zum Einsatzort)'],['ab','Abreisetag (Einsatzort nach Hause)'],['r','Reisetag (sonstiger)']].map(([v,n])=>`<option value="${v}"${v===(isTravel(d)&&(d.s||d.k)?TR[d.t]?d.t:'r':'')?' selected':''}>${n}</option>`).join('')}</select>
  <label class="chk"><input type="checkbox" id="zeF"${d.f?' checked':''}><span>Feiertag im Einsatzland<span class="mut">Feiertage in NRW erkennt die App von selbst.</span></span></label>
  <div class="msg" id="zeM" role="alert"></div>
  <div class="row" style="margin-top:12px"><button class="pri" id="zeS">Speichern</button><button id="zeC">Abbrechen</button>${k?'<button id="zeX" class="ghost">Löschen</button>':''}</div></div>`;
  box.hidden=false;const auto=()=>isTravel({s:$('ze_s').value,k:$('ze_k').value,x:$('ze_x').value,e:$('ze_e').value});let touched=d.r!=null;
  for(const[q]of STEPS)$('ze_'+q).onchange=()=>{if(!touched)$('zeR').value=auto()?'r':''};$('zeR').onchange=()=>{touched=true};
  $('zeC').onclick=closeEdit;
  if(k)$('zeX').onclick=()=>{const b=$('zeX');if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Wirklich löschen?';return}delete e.days[k];save();closeEdit();render()};
  $('zeS').onclick=()=>{const m=$('zeM'),D=$('zeD').value;if(!/^\d{4}-\d\d-\d\d$/.test(D)){m.textContent='Bitte ein Datum wählen.';return}
    const n={s:$('ze_s').value,k:$('ze_k').value,x:$('ze_x').value,e:$('ze_e').value,p:Math.max(0,Math.round(+$('zeP').value||0)),n:$('zeN').value.trim()};
    if(!n.s&&!n.k&&!n.x&&!n.e){m.textContent='Bitte mindestens eine Uhrzeit eintragen.';return}
    if(!!n.k!==!!n.x&&n.e){m.textContent='Start und Ende beim Kunden gehören zusammen.';return}
    const ty=$('zeR').value;if(TR[ty]){n.t=ty;n.r=true}else if(!!ty!==auto())n.r=!!ty;if($('zeF').checked)n.f=true;if(n.k&&n.x)n.pz=true;if(d.live&&!n.e)n.live=true;if(d.ab&&n.x)n.ab=true;if(d.ps&&!n.x&&!n.e)n.ps=d.ps;
    if(D!==k&&e.days[D]){m.textContent='Für '+deD(D)+' gibt es in diesem Einsatz schon einen Eintrag.';return}
    const r=splitNight(n);if(r.err){m.textContent=r.err;return}
    if(r.b&&e.days[addDay(D,1)]&&addDay(D,1)!==k){m.textContent='Die Zeiten gehen über Mitternacht, aber für den Folgetag gibt es schon einen Eintrag.';return}
    if(k&&k!==D)delete e.days[k];e.days[D]=r.a;if(r.b)e.days[addDay(D,1)]=r.b;save();closeEdit();render();if(r.b)$('zStampMsg').textContent='Über Mitternacht – auf zwei Tage aufgeteilt (23:59 / 00:00).'};
  box.scrollIntoView({behavior:'smooth',block:'start'})}
function closeEdit(){edit=null;undo=null;$('zStampMsg').textContent='';$('zEdit').hidden=true;$('zEdit').innerHTML=''}

// ---------- Ausgabe ----------
const baseN=e=>H.safeName((e.file||e.name||'Stundennachweis').replace(/\.xfdf$/i,''));
const pdfN=e=>(e.href||e.pdf||'Stundennachweis.pdf').split(/[\\/]/).pop();
async function files(){const e=Z&&rep();if(!e||!Object.keys(e.days).length||!Object.keys(e.fields).length)return[];
  const o=[{name:baseN(e)+'.xfdf',data:new TextEncoder().encode(buildXfdf(e))}];
  if(e.pdf){const b=await H.getB('zp:'+e.id);if(b){o.push({name:pdfN(e),data:b});try{o.push({name:baseN(e).replace(/_Daten$/i,'')+' ausgefüllt.pdf',data:await fillPdf(e,b)})}catch(x){}}}
  return o}
// Monatsdatei als Excel: Blatt „Übersicht“ und Blatt „Tage“
async function xlsx(){const all=monthData(),L=landCount(all),t=MON[view.getMonth()]+' '+view.getFullYear();let a=0,r=0;for(const[,,d]of all){const c=calc(d);a+=c.az;r+=c.rz}
  const h=m=>+(m/60).toFixed(2),B=v=>({b:v});
  const grp=GR.map(([n,f])=>{const m=all.filter(([,k,d])=>f(k,d)),ks=[...new Set(m.map(x=>x[1]))];let w=0,q=0;for(const[,,d]of m){const c=calc(d);w+=c.az;q+=c.rz}return[n,ks.length,h(w),h(q),ks.map(deD).join(', ')]});
  const lands={};for(const[e,k,d]of all){const l=landOf(e),n=l?l.n:'Land offen',o=lands[n]||(lands[n]={i:l?(l.in?'Inland':'Ausland'):'offen',t:new Set(),r:new Set()});o.t.add(k);if(isTravel(d))o.r.add(k)}
  const over=[[B('Arbeitszeit '+t)],[],[B('Summe'),B('Tage'),B('Arbeitszeit (h)'),B('Reisezeit (h)')],['Gesamt',new Set(all.map(x=>x[1])).size,h(a),h(r)],[],
    [B('Inland / Ausland'),B('Einsatztage'),B('davon Reisetage')],['Inland',L.in.t,L.in.r],['Ausland',L.out.t,L.out.r],...(L.open.t?[['Land offen',L.open.t,L.open.r]]:[]),[],
    [B('Land'),B('Einsatztage'),B('davon Reisetage'),B('Einordnung')],...Object.entries(lands).map(([n,o])=>[n,o.t.size,o.r.size,o.i]),[],
    [B('Besondere Tage'),B('Anzahl'),B('Arbeitszeit (h)'),B('Reisezeit (h)'),B('Datum')],...grp];
  const days=[['Datum','Tag','Einsatz','Land','Inland/Ausland','Start Einsatz','Start Kunde','Ende Kunde','Ende Einsatz','Pause (min)','Arbeitszeit (h)','Reisezeit (h)','Reisetag','Besonderheit','Notiz'].map(B),
    ...all.map(([e,k,d])=>{const c=calc(d),l=landOf(e);return[deD(k),WD[noon(k).getDay()],e.name,l?l.n:'offen',l?(l.in?'Inland':'Ausland'):'offen',d.s||'',d.k||'',d.x||'',d.e||'',+d.p||0,h(c.az),h(c.rz),isTravel(d)?TR[d.t]||'ja':'',tags(k,d).filter(x=>!/reisetag$/i.test(x)).join(', '),d.n||'']})];
  const col=i=>String.fromCharCode(65+i),sheet=(rows,w)=>'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>'+w.map((x,i)=>`<col min="${i+1}" max="${i+1}" width="${x}" customWidth="1"/>`).join('')+'</cols><sheetData>'+rows.map((q,i)=>`<row r="${i+1}">`+q.map((v,j)=>{const b=v&&typeof v==='object',x=b?v.b:v,at=`r="${col(j)}${i+1}"${b?' s="1"':''}`;return x===''||x==null?'':typeof x==='number'?`<c ${at}><v>${x}</v></c>`:`<c ${at} t="inlineStr"><is><t xml:space="preserve">${xe(x)}</t></is></c>`}).join('')+'</row>').join('')+'</sheetData></worksheet>';
  const z=new JSZip(),X='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',M='http://schemas.openxmlformats.org/',ct='application/vnd.openxmlformats-officedocument.spreadsheetml.';
  z.file('[Content_Types].xml',X+`<Types xmlns="${M}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${ct}worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="${ct}worksheet+xml"/></Types>`);
  z.file('_rels/.rels',X+`<Relationships xmlns="${M}package/2006/relationships"><Relationship Id="rId1" Type="${M}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  z.file('xl/workbook.xml',X+`<workbook xmlns="${M}spreadsheetml/2006/main" xmlns:r="${M}officeDocument/2006/relationships"><sheets><sheet name="Übersicht" sheetId="1" r:id="rId1"/><sheet name="Tage" sheetId="2" r:id="rId2"/></sheets></workbook>`);
  z.file('xl/_rels/workbook.xml.rels',X+`<Relationships xmlns="${M}package/2006/relationships"><Relationship Id="rId1" Type="${M}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${M}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${M}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  z.file('xl/styles.xml',X+`<styleSheet xmlns="${M}spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf fontId="0" xfId="0"/><xf fontId="1" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Standard" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
  z.file('xl/worksheets/sheet1.xml',sheet(over,[30,14,17,16,60]));z.file('xl/worksheets/sheet2.xml',sheet(days,[12,6,44,16,15,13,12,12,13,12,15,14,10,26,30]));
  return z.generateAsync({type:'blob',compression:'DEFLATE',mimeType:ct+'sheet'})}
const setLand=(e,isIn,n)=>{e.land={in:isIn,n:n&&!INL.test(n)===!isIn?n:isIn?'Deutschland':'Ausland'};delete e.askLand;save();render()};

function showSeg(v){for(const b of $('zSeg').children)b.setAttribute('aria-pressed',b.dataset.s===v);$('zPaneE').hidden=v!=='e';$('zPaneM').hidden=v!=='m'}
function wire(){
  $('zFile').onchange=async ev=>{const f=[...ev.target.files];ev.target.value='';if(!f.length||!Z)return;const w=f.filter(x=>/\.(docx|dotx)$/i.test(x.name)),o=f.filter(x=>!w.includes(x));$('zMsg').textContent='Lese …';if(o.length)await importFiles(o);if(w.length){const m=$('zMsg').textContent;await H.loadTpl(w[0]);const r=autofill();$('zMsg').textContent=rep()?applyMsg({...r,n:H.S().points.filter(p=>{const a=H.S().ans[p.id];return a&&a.auto&&a.text===a.auto}).length}):o.length?m:''}};
  $('zSel').onchange=ev=>{H.S().eid=ev.target.value||null;if(ev.target.value)Z.act=ev.target.value;save();const r=autofill();H.saveMeta();H.renderAll();if(ev.target.value)$('zMsg').textContent=applyMsg(r)};
  $('zMap').onchange=ev=>{const k=ev.target.dataset.src;if(!k)return;const S=H.S(),l=ev.target.value;
    for(const p of S.points)if(srcFor(p)===k&&nl(p.label)!==l){Z.map[nl(p.label)]='';const a=H.A(p.id);if(a.auto!=null&&a.text===a.auto){a.text='';delete a.auto}}
    if(l)Z.map[l]=k;save();const r=autofill();H.saveMeta();H.renderAll();$('zMsg').textContent=applyMsg(r)+' Die Zuordnung ist gemerkt.'};
  $('zAct').onchange=ev=>{kind=null;Z.act=ev.target.value||null;save();closeEdit();render()};
  $('zBtns').onclick=ev=>{const b=ev.target.closest('button');if(!b)return;if(b.dataset.m)openEdit(Z.act,null);else if(b.dataset.go)startLeave();else stamp(b.dataset.q,b.dataset.t,b.dataset.at)};
  $('zKind').onclick=ev=>{const b=ev.target.closest('[data-k]');if(b)setKind(b.dataset.k)};
  $('zAsk').onclick=ev=>{const b=ev.target.closest('[data-p]');if(b)setPause(b.dataset.p==='x'?$('zPin').value||NaN:b.dataset.p)};
  $('zMarks').onclick=ev=>{const b=ev.target.closest('[data-m]'),e=act();if(!b||!e)return;const k=openDay(e);openEdit(e.id,e.days[k]?k:null)};
  $('zStampMsg').onclick=ev=>{if(ev.target.closest('[data-u]'))doUndo()};
  $('zSeg').onclick=ev=>{const b=ev.target.closest('[data-s]');if(b)showSeg(b.dataset.s)};
  $('hStat').onclick=()=>H.view('time');
  $('zPause').onclick=pause;$('zSafe').onclick=safeClick;$('zSafe').onchange=ev=>{const q=ev.target.dataset.q;if(q!=null){scQ[+q]=ev.target.checked;$('zSafe').querySelector('[data-c=ok]').disabled=!scQ.some(Boolean)}};
  const pick=ev=>{const b=ev.target.closest('[data-d]');if(b)openEdit(b.dataset.e,b.dataset.d)};$('zDays').onclick=pick;$('zmD').onclick=pick;
  $('zAdd').onclick=()=>act()&&openEdit(Z.act,null);
  $('zNew').onclick=()=>{if(!Z)return;const b=$('zNewBox');b.innerHTML='<div class="row" style="margin-top:8px"><input id="zNn" placeholder="Name, z. B. Werkstatt oder Kunde" style="flex:1 1 180px"><button class="pri" id="zNo">Anlegen</button></div>';$('zNn').focus();$('zNo').onclick=()=>{const n=$('zNn').value.trim();if(!n)return;const e={id:uid(),nr:'',name:n,fields:{},href:'',file:n,pdf:null,days:{}};Z.list.unshift(e);Z.act=e.id;save();b.innerHTML='';render()}};
  $('zDel').onclick=()=>{const e=act(),b=$('zDel');if(!e)return;if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Mit '+Object.keys(e.days).length+' Tagen löschen?';setTimeout(()=>{delete b.dataset.sure;b.textContent='Einsatz löschen'},5000);return}
    delete b.dataset.sure;b.textContent='Einsatz löschen';Z.list=Z.list.filter(q=>q!==e);H.queue(()=>H.kdel('zp:'+e.id));Z.act=Z.list[0]&&Z.list[0].id||null;if(H.S().eid===e.id){H.S().eid=null;H.saveMeta()}save();closeEdit();render()};
  $('zX').onclick=()=>{const e=act();H.download(baseN(e)+'.xfdf',new Blob([buildXfdf(e)],{type:'application/vnd.adobe.xfdf'}))};
  $('zP').onclick=async()=>{const e=act(),m=$('zWarn');m.textContent='Erzeuge PDF …';try{const b=await H.getB('zp:'+e.id);H.download(baseN(e).replace(/_Daten$/i,'')+' ausgefüllt.pdf',new Blob([await fillPdf(e,b)],{type:'application/pdf'}));renderDays()}catch(x){m.textContent='PDF konnte nicht erzeugt werden: '+x.message}};
  $('zmP').onclick=()=>{if(!Z)return;view.setMonth(view.getMonth()-1);renderMonth()};$('zmN').onclick=()=>{if(!Z)return;view.setMonth(view.getMonth()+1);renderMonth()};
  $('zmC').onclick=async()=>{if(!Z)return;const m=$('zmM');m.textContent='';const o=landCount(monthData()).miss;if(o.length&&!$('zmC').dataset.sure){$('zmC').dataset.sure=1;m.textContent='Bei '+o.length+(o.length===1?' Einsatz':' Einsätzen')+' fehlt das Land. Wähle oben Inland oder Ausland. Nochmal tippen speichert trotzdem.';$('zmA').scrollIntoView({behavior:'smooth',block:'center'});return}
    delete $('zmC').dataset.sure;try{H.download('Arbeitszeit '+view.getFullYear()+'-'+pad(view.getMonth()+1)+'.xlsx',await xlsx())}catch(x){m.textContent='Fehler: '+x.message}};
  $('zmA').onclick=ev=>{const b=ev.target.closest('[data-l]');if(b){delete $('zmC').dataset.sure;$('zmM').textContent='';setLand(ein(b.dataset.e),b.dataset.l==='in')}};
  $('zLand').onclick=ev=>{const b=ev.target.closest('[data-l]'),e=act();if(!b||!e)return;if(b.dataset.l==='ask'){e.askLand=true;renderLand();return}setLand(e,b.dataset.l==='in',$('zLn').value.trim())};
  $('zRound').onchange=ev=>{if(!Z)return;Z.round=+ev.target.value;save()}}

return{
  attach(h){H=h;wire()},
  async unlock(){Z={...fresh(),...(await H.getJ("zeit")||{})};if(Z.v<3){Z.v=3;for(const l in Z.map){if(Z.map[l]==='liefer'&&/projekt|project/.test(l))Z.map[l]='projekt';else if(guess(l)==='anlage'||guess(l)==='auftrag')delete Z.map[l]}if(autofill().n)H.saveMeta();save()}view=new Date();view.setDate(1);$('zRound').value=String(Z.round||0);clearInterval(tick);tick=setInterval(()=>{if(Z&&!edit)renderStamp()},20000);render()},
  lock(){clearInterval(tick);Z=null;edit=null;scId=null;kind=null;undo=null;hold=false;clearTimeout(holdT);$('zSafe').innerHTML='';$('zSafe').hidden=true;$('zDot').hidden=true;$('hStat').hidden=true;for(const i of['zSel','zMap','zFiles','zTrace','zMarks','zLand','zmL','zmA','zAct','zBtns','zDays','zEdit','zmK','zmG','zmD','zNewBox'])$(i).innerHTML='';for(const i of['zMsg','zDay','zSum','zWarn','zStampMsg','zHow','zmM'])$(i).textContent='';$('zEdit').hidden=true},
  render(){render()},
  autofill(){return Z?autofill():null},
  files(){return files()},
  tree(){const e=Z&&rep();return!!(e&&Object.keys(e.days).length&&Object.keys(e.fields).length)}
};
})();
