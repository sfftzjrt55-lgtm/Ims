/* Service Tool – Stempeluhr, Einsatzdaten (XFDF/PDF) und Monatsübersicht.
   Alle Daten liegen im selben verschlüsselten Speicher wie der Bericht (Schlüssel „zeit“, PDF unter „zp:<id>“). */
window.IMSZeit = (() => {
  'use strict';
  const $ = i => document.getElementById(i);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const xe = s =>
    String(s ?? '')
      .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  // Schlüssel eines Eintrags: Datum, bei weiteren Zeilen am selben Tag mit Zusatz (2026-12-22, 2026-12-22~2 …)
  const dk = k => k.slice(0, 10);
  const newKey = (days, D) => {
    let k = D,
      n = 2;
    while (days[k]) k = D + '~' + n++;
    return k;
  };
  const noon = k => new Date(dk(k) + 'T12:00');
  const addDay = (k, n) => {
    const d = noon(k);
    d.setDate(d.getDate() + n);
    return ymd(d);
  };
  const deD = k => dk(k).split('-').reverse().join('.');
  const mins = t => (/^\d\d:\d\d$/.test(t || '') ? +t.slice(0, 2) * 60 + +t.slice(3) : null);
  const hhmm = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
  const hm = m => {
    m = Math.round(m);
    return Math.floor(m / 60) + ':' + pad(m % 60);
  };
  const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
    MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const ROWS = 43;

  // ---------- Feiertage Nordrhein-Westfalen ----------
  function easter(y) {
    const a = y % 19,
      b = Math.floor(y / 100),
      c = y % 100,
      d = Math.floor(b / 4),
      e = b % 4,
      f = Math.floor((b + 8) / 25),
      g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30,
      i = Math.floor(c / 4),
      k = c % 4,
      l = (32 + 2 * e + 2 * i - h - k) % 7,
      m = Math.floor((a + 11 * h + 22 * l) / 451),
      n = h + l - 7 * m + 114;
    return new Date(y, Math.floor(n / 31) - 1, (n % 31) + 1, 12);
  }
  const holC = {};
  function holidays(y) {
    if (holC[y]) return holC[y];
    const o = {},
      e = ymd(easter(y));
    o[y + '-01-01'] = 'Neujahr';
    o[addDay(e, -2)] = 'Karfreitag';
    o[addDay(e, 1)] = 'Ostermontag';
    o[y + '-05-01'] = 'Tag der Arbeit';
    o[addDay(e, 39)] = 'Christi Himmelfahrt';
    o[addDay(e, 50)] = 'Pfingstmontag';
    o[addDay(e, 60)] = 'Fronleichnam';
    o[y + '-10-03'] = 'Tag der Deutschen Einheit';
    o[y + '-11-01'] = 'Allerheiligen';
    o[y + '-12-25'] = '1. Weihnachtstag';
    o[y + '-12-26'] = '2. Weihnachtstag';
    return (holC[y] = o);
  }
  const holiday = (k, d) => holidays(+k.slice(0, 4))[k] || (d && d.f ? 'Feiertag im Einsatzland' : '');

  // ---------- Rechnen – wie im IMS-Arbeitsnachweis ----------
  // d: s Start Einsatz, k Start Kunde, x Ende Kunde, e Ende Einsatz, p Pause (min), r Reisetag, f Feiertag vor Ort, n Notiz
  function calc(d) {
    const s = mins(d.s),
      k = mins(d.k),
      x = mins(d.x),
      e = mins(d.e),
      p = +d.p || 0;
    const site = k != null && x != null && x > k ? x - k : 0;
    return { az: Math.max(0, site - p), rz: s != null && e != null && e > s ? Math.max(0, e - s - site) : 0 };
  }
  // t: 'an' Anreisetag (Zuhause → Einsatzort), 'ab' Abreisetag (Einsatzort → Zuhause)
  const TR = { an: 'Anreisetag', ab: 'Abreisetag' };
  const TL = { an: ['Abfahrt Zuhause', 'Ankunft vor Ort'], ab: ['Abfahrt vor Ort', 'Ankunft Zuhause'] };
  const isTravel = d => (d.r != null ? !!d.r : !!(d.s && d.e && !d.k && !d.x));
  // Einsatz über Mitternacht auf zwei Tage teilen (das PDF rechnet nur innerhalb eines Tages)
  function splitNight(d) {
    const ks = ['s', 'k', 'x', 'e'],
      set = ks.filter(q => d[q]);
    let cut = -1;
    for (let i = 1; i < set.length; i++)
      if (mins(d[set[i]]) < mins(d[set[i - 1]])) {
        if (cut >= 0) return { err: 'Die Uhrzeiten passen nicht zusammen. Bitte prüfen.' };
        cut = i;
      }
    if (cut < 0) return { a: d };
    const last = set[cut - 1],
      a = { ...d, p: 0 },
      b = { ...d, p: 0, n: '' };
    for (const q of set.slice(cut)) a[q] = '';
    for (const q of set.slice(0, cut)) b[q] = '';
    a.e = '23:59';
    b.s = '00:00';
    if (last === 'k') {
      a.x = '23:59';
      b.k = '00:00';
    }
    // Rest nach Mitternacht macht aus einem Arbeitstag keinen Reisetag
    if (d.r == null) {
      const tr = isTravel(d);
      for (const q of [a, b]) if (isTravel(q) !== tr) q.r = tr;
    }
    const la = calc(a).az,
      lb = calc(b).az;
    if (la >= lb) a.p = +d.p || 0;
    else b.p = +d.p || 0;
    return { a, b };
  }

  // ---------- Zustand ----------
  let H = null,
    Z = null,
    view = null,
    edit = null,
    tick = null;
  const fresh = () => ({ v: 7, act: null, list: [], map: {}, round: 0 });
  const save = () => {
    if (H.schmutz) H.schmutz();
    const snap = JSON.parse(JSON.stringify(Z));
    H.queue(() => H.putJ('zeit', snap));
  };
  // Gelöschte Arbeitsnachweise bleiben nur mit ihren Tagen für die Monatsübersicht erhalten (arch)
  const alle = id => (Z && Z.list.find(e => e.id === id)) || null,
    ein = id => {
      const e = alle(id);
      return e && !e.arch ? e : null;
    },
    aktiv = () => (Z ? Z.list.filter(e => !e.arch) : []);
  function archive(id) {
    const e = ein(id);
    if (!e) return;
    H.akSync();
    H.queue(() => H.kdel('zp:' + id));
    if (!Object.keys(e.days).length) Z.list = Z.list.filter(q => q !== e);
    else {
      e.arch = true;
      e.pdf = null;
      e.href = '';
      e.fields = Object.fromEntries(
        Object.entries(e.fields).filter(([k]) => /^(ANLFIRMA|ANLSTRASSE|ANLPLZORT|ANLLAND|SESERVICEEINSATZ)$/.test(k))
      );
      delete e.sc;
      delete e.fin;
    }
    if (Z.act === id) Z.act = (aktiv()[0] && aktiv()[0].id) || null;
    save();
    render();
  }
  const act = () => (Z ? ein(Z.act) : null);
  const rep = () => ein(H.S().eid);
  const uid = () => IMSKrypto.kennung(20);

  // ---------- Inland / Ausland ----------
  // Land aus der Einsatzdatei (Feld „Country/Land“, sonst Länderkürzel vor der PLZ, z. B. „GR 32011“). Fehlt beides, fragt die App nach.
  const INL = /^(d|de|deu|ger|deutschland|germany|allemagne|niemcy|bundesrepublik.*)$/i;
  function landOf(e) {
    if (e.land) return { in: e.land.in, n: e.land.n || (e.land.in ? 'Deutschland' : 'Ausland') };
    const f = e.fields || {},
      l = (f.ANLLAND || '').trim();
    if (l) return { in: INL.test(l), n: l };
    const m = /^([A-Z]{1,3})[-\s]+\d/.exec((f.ANLPLZORT || '').trim());
    if (m) return { in: INL.test(m[1]), n: m[1] };
    // Nur Stadt oder Straße angegeben: Land aus dem Ortsnamen ergänzen (offline, bekannte Industriestandorte)
    const c = cityLand(f.ANLPLZORT) || cityLand(f.ANLSTRASSE);
    return c ? { in: c === 'Deutschland', n: c, auto: true } : null;
  }
  const CITY = `Deutschland:duisburg,dortmund,bochum,essen,düsseldorf,salzgitter,peine,bremen,eisenhüttenstadt,dillingen,völklingen,siegen,kreuztal,hagen,hamm,witten,krefeld,neuss,grevenbroich,andernach,rasselstein,hamburg,nachterstedt,göttingen,singen,gelsenkirchen,mülheim an der ruhr,oberhausen,ratingen,heiligenhaus,velbert,finnentrop,hohenlimburg,werdohl,altena,plettenberg,lüdenscheid,iserlohn,riesa,gröditz,freital,hennigsdorf,brandenburg an der havel,georgsmarienhütte,lingen,saarbrücken,neunkirchen,burbach,ilsenburg,stuttgart,münchen,köln,berlin,leipzig,osnabrück,wuppertal,remscheid,solingen,düren,trier,koblenz
Österreich:linz,leoben,donawitz,kapfenberg,mürzzuschlag,krieglach,ranshofen,braunau am inn,kindberg,wien,graz,ternitz,krems,judenburg,ybbsitz,lend
Schweiz:gerlafingen,emmenbrücke,sierre,chippis,menziken,biel
Frankreich:dunkerque,fos-sur-mer,florange,mardyck,gravelines,neuf-brisach,issoire,montataire,isbergues,gueugnon,ugine,le creusot,saint-chély-d'apcher,basse-indre,desvres,mouzon,vallourec,aulnoye-aymeries,ruitz
Belgien:gent,ghent,liège,lüttich,charleroi,genk,geel,duffel,châtelet,seraing,la louvière
Niederlande:ijmuiden,velsen,koblenz-ijmuiden,delfzijl
Luxemburg:esch-sur-alzette,belval,differdange,dudelange,bissen,rodange
Italien:taranto,tarent,terni,cremona,genova,genua,novi ligure,piombino,brescia,dalmine,ravenna,udine,san giorgio di nogaro,cividale,lecco,arvedi,verona,bergamo,mantova,osoppo,fusina
Spanien:avilés,gijón,sagunto,sagunt,algeciras,los barrios,etxebarri,sestao,basauri,amorebieta,zumarraga,lesaka,castellbisbal,alicante,amorebieta-etxano
Portugal:seixal,maia
Großbritannien:port talbot,llanwern,scunthorpe,sheffield,rotherham,shotton,newport,redcar,corby,hartlepool,skinningrove
Irland:limerick
Schweden:luleå,borlänge,oxelösund,sandviken,avesta,hofors,hagfors,degerfors,finspång,smedjebacken,surahammar
Finnland:raahe,tornio,hämeenlinna,pori,imatra
Norwegen:mo i rana,holmestrand,karmøy
Dänemark:frederiksværk
Polen:kraków,krakau,krakow,dąbrowa górnicza,dabrowa gornicza,częstochowa,czestochowa,katowice,kattowitz,ostrowiec świętokrzyski,zawiercie,konin,gliwice,świętochłowice,ruda śląska,stalowa wola,warszawa,skawina,kęty,bochnia
Tschechien:ostrava,ostrau,třinec,trinec,vítkovice,frýdek-místek,kladno,chomutov,břidličná,bohumín
Slowakei:košice,kosice,podbrezová,žiar nad hronom
Ungarn:dunaújváros,dunaujvaros,székesfehérvár,szekesfehervar,ózd,miskolc
Slowenien:jesenice,ravne na koroškem,štore,kidričevo,slovenska bistrica
Kroatien:sisak,šibenik
Serbien:smederevo,sevojno
Bosnien und Herzegowina:zenica
Nordmazedonien:skopje
Rumänien:galați,galati,târgoviște,targoviste,slatina,reșița,câmpia turzii,călărași
Bulgarien:pernik,burgas,plovdiv
Griechenland:oinofyta,inofyta,thessaloniki,volos,almyros,elefsina,aspropyrgos
Türkei:ereğli,eregli,karabük,karabuk,iskenderun,payas,aliağa,aliaga,gebze,gemlik,osmaniye,dilovası,borçelik,bursa,istanbul,kırıkkale,tekirdağ
Ukraine:mariupol,zaporizhzhia,saporischschja,kryvyi rih,dnipro,kamianske,nikopol
USA:pittsburgh,burns harbor,east chicago,cleveland,middletown,dearborn,gary,calvert,decatur,sinton,crawfordsville,blytheville,osceola,butler,big river,portage,fairfield,granite city,weirton,davenport,alcoa,lafayette,mobile,berkeley,ghent kentucky
Kanada:hamilton,sault ste. marie,sault ste marie,nanticoke,kingston
Mexiko:monterrey,monclova,lázaro cárdenas,lazaro cardenas,pesquería,san luis potosí,san luis potosi,ramos arizpe,puebla
Brasilien:volta redonda,ipatinga,ouro branco,serra,cubatão,cubatao,pindamonhangaba,timóteo,porto real,são francisco do sul,pecém
Argentinien:ramallo,san nicolás,puerto madryn,ensenada
Indien:jamshedpur,kalinganagar,angul,bhilai,rourkela,bokaro,durgapur,vijayanagar,bellary,toranagallu,dolvi,hazira,visakhapatnam,kolkata,mumbai,pune,hirakud,raigarh,salem,jajpur,khopoli,tarapur
China:shanghai,baoshan,wuhan,anshan,tangshan,handan,maanshan,ma'anshan,taiyuan,benxi,zhangjiagang,jiangyin,qingdao,tianjin,beijing,peking,guangzhou,zhanjiang,ningbo,caofeidian,rizhao,nanjing,chongqing,panzhihua,baotou,lanzhou,wuxi,changzhou,suzhou
Taiwan:kaohsiung,taichung
Südkorea:pohang,gwangyang,dangjin,incheon,busan,ulsan,suncheon,seoul,yeongju
Japan:kimitsu,kashima,mizushima,fukuyama,chiba,kakogawa,nagoya,tokyo,osaka,oita,yawata
Vietnam:hà tĩnh,ha tinh,phú mỹ,phu my,vung tau
Thailand:rayong,map ta phut,bang saphan,bangkok
Malaysia:kuala lumpur,klang,shah alam,gebeng
Indonesien:cilegon,jakarta,morowali
Australien:port kembla,whyalla,newcastle nsw
Südafrika:vanderbijlpark,middelburg,saldanha,richards bay,pietermaritzburg,vereeniging
Ägypten:ain sokhna,ain suchna,alexandria,suez,sadat city,nag hammadi
Algerien:annaba,bethioua,jijel
Saudi-Arabien:jubail,al jubail,hadeed,dammam,rabigh,jeddah
Vereinigte Arabische Emirate:abu dhabi,dubai,fujairah
Bahrain:hidd,manama
Oman:sohar
Katar:mesaieed
Iran:isfahan,ahvaz,mobarakeh`;
  let CI = null;
  const cn = t =>
    ' ' +
    String(t || '')
      .toLowerCase()
      .normalize('NFC')
      .replace(/[^\p{L}'.-]+/gu, ' ')
      .trim() +
    ' ';
  function cityLand(t) {
    if (!CI)
      CI = CITY.split('\n')
        .flatMap(l => {
          const [c, o] = l.split(':');
          return o.split(',').map(q => [q, c]);
        })
        .sort((a, b) => b[0].length - a[0].length);
    t = cn(t);
    const h = CI.find(([q]) => t.includes(' ' + q + ' ') || t.includes(' ' + q + '-'));
    return h ? h[1] : null;
  }
  // Landesname auf Deutsch, auch aus Kürzel oder englischer Schreibweise
  const LAND = {
    D: 'Deutschland',
    DE: 'Deutschland',
    A: 'Österreich',
    AT: 'Österreich',
    CH: 'Schweiz',
    F: 'Frankreich',
    FR: 'Frankreich',
    B: 'Belgien',
    BE: 'Belgien',
    NL: 'Niederlande',
    L: 'Luxemburg',
    LU: 'Luxemburg',
    I: 'Italien',
    IT: 'Italien',
    E: 'Spanien',
    ES: 'Spanien',
    P: 'Portugal',
    PT: 'Portugal',
    GB: 'Großbritannien',
    UK: 'Großbritannien',
    IE: 'Irland',
    S: 'Schweden',
    SE: 'Schweden',
    FI: 'Finnland',
    FIN: 'Finnland',
    N: 'Norwegen',
    NO: 'Norwegen',
    DK: 'Dänemark',
    PL: 'Polen',
    CZ: 'Tschechien',
    SK: 'Slowakei',
    H: 'Ungarn',
    HU: 'Ungarn',
    SI: 'Slowenien',
    SLO: 'Slowenien',
    HR: 'Kroatien',
    RS: 'Serbien',
    BA: 'Bosnien und Herzegowina',
    MK: 'Nordmazedonien',
    RO: 'Rumänien',
    BG: 'Bulgarien',
    GR: 'Griechenland',
    TR: 'Türkei',
    UA: 'Ukraine',
    US: 'USA',
    USA: 'USA',
    CA: 'Kanada',
    MX: 'Mexiko',
    BR: 'Brasilien',
    AR: 'Argentinien',
    IN: 'Indien',
    IND: 'Indien',
    CN: 'China',
    TW: 'Taiwan',
    KR: 'Südkorea',
    JP: 'Japan',
    J: 'Japan',
    VN: 'Vietnam',
    TH: 'Thailand',
    MY: 'Malaysia',
    ID: 'Indonesien',
    AU: 'Australien',
    ZA: 'Südafrika',
    EG: 'Ägypten',
    DZ: 'Algerien',
    SA: 'Saudi-Arabien',
    AE: 'Vereinigte Arabische Emirate',
    BH: 'Bahrain',
    OM: 'Oman',
    QA: 'Katar',
    IR: 'Iran',
    GERMANY: 'Deutschland',
    GER: 'Deutschland',
    AUSTRIA: 'Österreich',
    SWITZERLAND: 'Schweiz',
    FRANCE: 'Frankreich',
    BELGIUM: 'Belgien',
    NETHERLANDS: 'Niederlande',
    'THE NETHERLANDS': 'Niederlande',
    LUXEMBOURG: 'Luxemburg',
    ITALY: 'Italien',
    SPAIN: 'Spanien',
    'UNITED KINGDOM': 'Großbritannien',
    'GREAT BRITAIN': 'Großbritannien',
    ENGLAND: 'Großbritannien',
    IRELAND: 'Irland',
    SWEDEN: 'Schweden',
    FINLAND: 'Finnland',
    NORWAY: 'Norwegen',
    DENMARK: 'Dänemark',
    POLAND: 'Polen',
    'CZECH REPUBLIC': 'Tschechien',
    CZECHIA: 'Tschechien',
    SLOVAKIA: 'Slowakei',
    HUNGARY: 'Ungarn',
    SLOVENIA: 'Slowenien',
    CROATIA: 'Kroatien',
    SERBIA: 'Serbien',
    ROMANIA: 'Rumänien',
    BULGARIA: 'Bulgarien',
    GREECE: 'Griechenland',
    TURKEY: 'Türkei',
    TÜRKIYE: 'Türkei',
    CANADA: 'Kanada',
    MEXICO: 'Mexiko',
    BRAZIL: 'Brasilien',
    ARGENTINA: 'Argentinien',
    INDIA: 'Indien',
    'SOUTH KOREA': 'Südkorea',
    KOREA: 'Südkorea',
    INDONESIA: 'Indonesien',
    AUSTRALIA: 'Australien',
    'SOUTH AFRICA': 'Südafrika',
    EGYPT: 'Ägypten',
    ALGERIA: 'Algerien',
    'SAUDI ARABIA': 'Saudi-Arabien',
    'UNITED ARAB EMIRATES': 'Vereinigte Arabische Emirate',
    QATAR: 'Katar'
  };
  const landCode = n => {
    const t = landName(n);
    return Object.keys(LAND).find(k => k.length === 2 && k !== 'UK' && LAND[k] === t) || '';
  };
  const landName = n => {
    n = String(n || '').trim();
    if (/^ausland$/i.test(n)) return '';
    return LAND[n.toUpperCase()] || n;
  };

  // ---------- Sicherheitscheck (Seite 3) ----------
  // Wird am ersten Arbeitstag beim Kunden angeboten. Häkchen und Stempel entstehen nur durch Bestätigung am Gerät,
  // der Stempel trägt immer den echten Zeitpunkt der Bestätigung.
  const QC = [
    'Erstmaliger Sicherheitscheck vor Beginn der Arbeit',
    'Arbeiten mit anderen Gewerken sind abgesprochen, Vorkehrungen gegen gegenseitige Gefährdung getroffen',
    'Gefährdungen und Schutzmaßnahmen sind allen bekannt',
    'Notfallorganisation ist allen bekannt',
    'Jeder trägt seine persönliche Schutzausrüstung, sie ist mängelfrei',
    'Werkzeuge und Geräte sind bekannt, in Ordnung und geprüft (besonders Leitern, Tritte)',
    'Verkehrswege und Arbeitsumfeld sind sauber und abgesichert',
    'Sozialräume sind vorhanden und zumutbar',
    'Gefahrenbereiche sind gekennzeichnet und abgesperrt',
    'Mitarbeiter wurde in die Gefahren und Maßnahmen unterwiesen'
  ];
  const KIND = [
    ['SC_Service_checkbox', 'Service'],
    ['SC_Neuinstallation_checkbox', 'Neuinstallation'],
    ['SC_Schulung_checkbox', 'Schulung'],
    ['SC_Software_checkbox', 'Software']
  ];
  const firstWork = e => (daysOf(e).find(([, d]) => d.k && !isTravel(d)) || [])[0] || null;
  const scDue = e => !!(e && !e.sc && Object.keys(e.fields).length && firstWork(e));
  function scValues(e) {
    const c = e.sc,
      o = {};
    const t = pvName(e);
    if (t) o.PVNAME = t;
    if (!c) return o;
    for (const k of c.kind) o[k] = 'Ja';
    c.q.forEach((v, i) => {
      if (v) o[i < 9 ? 'SC_Quickcheck_0' + (i + 1) + '_checkbox' : 'SC_Unterweisung_checkbox'] = 'Ja';
    });
    o.SC_Teilnehmer_Firma_01_txt = 'IMS';
    o.SC_Datum_date = c.d;
    return o;
  }
  // Gestempelt wird der Name aus „Meine Angaben“, ohne Eingabe der Name aus dem Arbeitsnachweis
  const pvName = e => ((e.fields || {}).PVNAME || '').trim().replace(/^(Herrn?|Frau|Mr\.?|Mrs\.?|Ms\.?)\s+/i, '');
  const ich = e => (H.mich ? H.mich().voll : '') || pvName(e);
  const andrer = e => {
    const p = pvName(e),
      n = H.mich ? H.mich().name : '';
    return p && n && !p.toLowerCase().includes(n.toLowerCase()) ? `Im Arbeitsnachweis steht ${p}, gestempelt wird ${ich(e)}.` : '';
  };
  const ohneName = e => {
    if (ich(e)) return false;
    H.view('set');
    $('meV').focus();
    return true;
  };
  let scQ = null,
    scK = null,
    scId = null,
    scAuf = null;
  function renderSafe() {
    const e = act(),
      b = $('zSafe'),
      due = scDue(e);
    if (!e || (!due && !e.sc)) {
      b.hidden = true;
      b.innerHTML = '';
      return;
    }
    b.hidden = false;
    if (e.sc) {
      const op = QC.filter((_, i) => !e.sc.q[i]);
      b.className = op.length ? 'card' : 'card scok';
      b.innerHTML = `<span><b>Sicherheitscheck ${op.length ? 'gestempelt, ' + op.length + ' offen' : 'gestempelt'}</b><span class="mut">${esc(e.sc.name)}, ${esc(e.sc.d)}, ${esc(e.sc.t)} Uhr${op.length ? '. Offen: ' + esc(op.join('; ')) : ''}</span></span><button class="ghost sm" data-c="redo">Neu ausfüllen</button>`;
      return;
    }
    if (scAuf !== e.id) {
      b.className = 'card scok due';
      b.innerHTML = `<span><b>Sicherheitscheck offen</b><span class="mut">Erster Arbeitstag beim Kunden</span></span><button class="pri sm" data-c="open">Jetzt prüfen</button>`;
      return;
    }
    b.className = 'card open';
    if (scId !== e.id) {
      scGel = false;
      scId = e.id;
      scQ = QC.map(() => false);
      scK = ['SC_Service_checkbox'];
    }
    const k = firstWork(e),
      late = dk(k) < ymd(new Date()) || mins(nowRaw()) - mins(e.days[k].k) >= 60;
    b.innerHTML = `<h2>Sicherheitscheck</h2><p class="${late ? 'msg' : 'mut'}" style="margin:0 0 8px">${late ? 'Noch offen. ' : ''}Erster Arbeitstag beim Kunden: Geh die Punkte kurz durch und bestätige sie.</p><div class="row">${KIND.map(([f, n]) => `<button class="sm" data-k="${f}" aria-pressed="${scK.includes(f)}">${n}</button>`).join('')}</div>
  <div style="margin-top:6px">${QC.map((q, i) => `<label class="chk"><input type="checkbox" data-q="${i}"${scQ[i] ? ' checked' : ''}><span>${esc(q)}</span></label>`).join('')}</div>${andrer(e) ? `<p class="msg">${esc(andrer(e))}</p>` : ''}
  <div class="scf"><button data-c="all" style="width:100%"${scGel ? '' : ' disabled'}>${scGel ? 'Alle Punkte geprüft und in Ordnung' : 'Bitte bis zum Ende lesen'}</button><button class="pri" data-c="ok" style="width:100%;margin-top:8px"${scQ.some(Boolean) ? '' : ' disabled'}>Bestätigen und stempeln</button><button class="ghost" data-c="later" style="width:100%;margin-top:8px">Später</button></div>`;
    requestAnimationFrame(scRoll);
  }
  const nowRaw = () => {
    const d = new Date();
    return pad(d.getHours()) + ':' + pad(d.getMinutes());
  };
  // Der Knopf geht erst, wenn die Liste bis zum Ende zu sehen war
  const scRoll = () => {
    const b = $('zSafe');
    if (scGel || !b.classList.contains('open') || b.scrollHeight - b.clientHeight - b.scrollTop > 24) return;
    scGel = true;
    const q = b.querySelector('[data-c=all]');
    if (q) {
      q.disabled = false;
      q.textContent = 'Alle Punkte geprüft und in Ordnung';
    }
  };
  function safeClick(ev) {
    const e = act();
    if (!e) return;
    const k = ev.target.closest('[data-k]'),
      c = ev.target.closest('[data-c]');
    if (k) {
      const f = k.dataset.k;
      scK = scK.includes(f) ? scK.filter(x => x !== f) : [...scK, f];
      renderSafe();
      return;
    }
    if (!c) return;
    if (c.dataset.c === 'open') {
      scAuf = e.id;
      renderSafe();
      $('zSafe').scrollTop = 0;
      return;
    }
    if (c.dataset.c === 'later') {
      scAuf = null;
      renderSafe();
      return;
    }
    if (c.dataset.c === 'all') {
      scQ = QC.map(() => true);
      renderSafe();
    } else if (c.dataset.c === 'redo') {
      delete e.sc;
      scId = null;
      save();
      renderSafe();
    } else if (c.dataset.c === 'ok') {
      if (ohneName(e)) return;
      e.sc = { q: [...scQ], kind: [...scK], d: deD(ymd(new Date())), t: nowRaw(), name: ich(e) };
      scId = null;
      scAuf = null;
      save();
      renderSafe();
    }
  }

  // ---------- XFDF lesen und schreiben ----------
  function readXfdf(txt) {
    const x = IMSWache.xml(txt, 'application/xml');
    if (x.getElementsByTagName('parsererror').length) throw new IMSFehler('XFDF-Datei konnte nicht gelesen werden.');
    const f = {};
    const walk = (el, pre) => {
      for (const c of el.children) {
        if (c.localName !== 'field') continue;
        const n = (pre ? pre + '.' : '') + (c.getAttribute('name') || '');
        const v = [...c.children].filter(q => q.localName === 'value');
        if (v.length)
          f[n] = v
            .map(q => q.textContent)
            .join(', ')
            .trim();
        walk(c, n);
      }
    };
    const root = x.getElementsByTagNameNS('*', 'fields')[0];
    if (!root) throw new IMSFehler('In dieser XFDF-Datei stehen keine Formularfelder.');
    walk(root, '');
    const h = x.getElementsByTagNameNS('*', 'f')[0];
    return { fields: f, href: (h && h.getAttribute('href')) || '' };
  }
  const daysOf = e => {
    const at = k => {
      const d = e.days[k];
      return dk(k) + (d.s || d.k || d.x || d.e || '') + k.slice(11).padStart(3, '0');
    };
    return Object.keys(e.days)
      .sort((a, b) => (at(a) < at(b) ? -1 : 1))
      .map(k => [k, e.days[k]]);
  };
  function rowValues(e) {
    const o = {},
      ds = daysOf(e).slice(0, ROWS);
    let A = 0,
      R = 0,
      A1 = 0,
      R1 = 0;
    ds.forEach(([k, d], i) => {
      const n = i + 1,
        c = calc(d),
        az = c.az / 60,
        rz = c.rz / 60;
      A += az;
      R += rz;
      if (n <= 15) {
        A1 += az;
        R1 += rz;
      }
      o['Datum' + n] = deD(k);
      o['Start' + n] = d.s || '';
      o['StartKunde' + n] = d.k || '';
      o['EndeKunde' + n] = d.x || '';
      o['Ende' + n] = d.e || '';
      o['Pause' + n] = +d.p ? hhmm(+d.p) : d.pz && d.k && d.x ? '00:00' : '';
      o['AZ' + n] = String(+az.toFixed(4));
      o['RZ' + n] = String(+rz.toFixed(4));
      if (isTravel(d)) o['Checkbox' + n] = 'Ja';
    });
    o.AZSUMME = String(+A1.toFixed(4));
    o.RZSUMME = String(+R1.toFixed(4));
    o.AZSUMME2 = String(+A.toFixed(4));
    o.RZSUMME2 = String(+R.toFixed(4));
    return o;
  }
  // ---------- Abschluss ----------
  // Nach der Abreise (oder über den Knopf) werden Datum und Unterschrift des Ausführenden gestempelt, immer mit dem echten Zeitpunkt.
  // Die Felder „Auftraggeber“ bleiben leer: dort bestätigt der Kunde die Stunden selbst.
  function sign(e) {
    if (!ich(e)) return;
    e.fin = { name: ich(e), d: deD(ymd(new Date())), t: nowRaw() };
  }
  // ---------- Unterschrift des Kunden ----------
  // Sie gilt nur für genau die Zeiten, die der Kunde gesehen hat (kd.n). Diese Zeiten sind danach gesperrt; nur die Abreise kann noch dazukommen.
  const kdTeil = e => (e.kd && e.kd.n ? { ...e, days: Object.fromEntries(e.kd.n.filter(k => e.days[k]).map(k => [k, e.days[k]])) } : e),
    // Zur Unterschrift gehören seit 2.23 auch Kunde, Anlage und Nummern. Ältere Unterschriften (ohne v) behalten ihre Prüfung
    wer = f => ['SESERVICEEINSATZ', 'ANLFIRMA', 'AUFTRAG', 'AUFTRAGLIEFERAUFTRAGSNUMMER'].map(n => String((f || {})[n] || '').trim()),
    kdH = (e, v = (e.kd || {}).v) => JSON.stringify(v === 2 ? [wer(e.fields), rowValues(kdTeil(e))] : rowValues(kdTeil(e))),
    kdNeu = e => (e.kd.n ? Object.keys(e.days).length - e.kd.n.length : 0),
    fest = (e, k) => kdOk(e) && (!e.kd.n || e.kd.n.includes(k));
  const ZU = 'Der Kunde hat schon unterschrieben. Die Zeiten sind gesperrt, nur die Abreise geht noch.',
    zuMsg = () => {
      render();
      $('zStampMsg').textContent = ZU;
    };
  async function aufheben(e) {
    const v = await H.ask(
      'Unterschrift des Kunden löschen?',
      `<p>Danach kannst du die Zeiten wieder ändern. ${esc(e.kd.name)} muss dann neu unterschreiben.</p>`,
      [
        ['nein', 'Behalten', 'pri'],
        ['ja', 'Unterschrift löschen']
      ]
    );
    if (v !== 'ja' || !Z) return;
    delete e.kd;
    undo = null;
    save();
    closeEdit();
    H.renderAll();
  }
  const kdOk = e => !!(e && e.kd && e.kd.h === kdH(e)),
    KD = /^AN_.*(auftraggeber|kunde|customer|client)/i;
  const kdWert = (e, n) => (!kdOk(e) || !KD.test(n) ? null : /dat/i.test(n) ? e.kd.d : /name/i.test(n) ? e.kd.name : null);
  const kdValues = e =>
    Object.fromEntries(
      Object.keys(e.fields)
        .map(n => [n, kdWert(e, n)])
        .filter(x => x[1])
    );
  // Ein Tag ist vollständig, wenn Beginn und Ende da sind und die Zeiten aufeinander folgen
  const luecke = d => {
    const t = [d.s, d.k, d.x, d.e].map(mins).filter(v => v != null);
    if (t.some((v, i) => i && v < t[i - 1])) return 'Reihenfolge der Zeiten stimmt nicht';
    if (d.k && !d.x) return 'Ende beim Kunden fehlt';
    if (!d.k && d.x) return 'Ankunft beim Kunden fehlt';
    if (!d.k && !(d.s && d.e)) return d.s ? 'Ende fehlt' : 'Beginn fehlt';
    return '';
  };
  const luecken = e =>
    e
      ? daysOf(e)
          .map(([k, d]) => [k, luecke(d)])
          .filter(x => x[1] && x[0] !== cur(e))
      : [];
  // Zeiten, die sich mit einem anderen Einsatz überschneiden: Dieselben Stunden würden doppelt zählen
  function doppelZeit(e) {
    const iv = q =>
      daysOf(q)
        .map(([k, d]) => ({ k: dk(k), a: mins(d.s || d.k), b: mins(d.e || d.x) }))
        .filter(x => x.a != null && x.b != null && x.b > x.a);
    const L = iv(e),
      o = new Map();
    for (const q of Z.list)
      if (q !== e && L.length)
        for (const y of iv(q))
          for (const x of L)
            if (x.k === y.k && Math.min(x.b, y.b) - Math.max(x.a, y.a) > 0)
              o.set(x.k + q.id, deD(x.k).slice(0, 6) + ' ' + hhmm(Math.max(x.a, y.a)) + ' bis ' + hhmm(Math.min(x.b, y.b)) + ' mit ' + (q.nr || q.name));
    return [...o.values()];
  }
  function kunde(id) {
    const e = ein(id) || act();
    if (!e) return;
    const lu = luecken(e);
    if (lu.length && !cur(e)) {
      Z.act = e.id;
      render();
      $('zWarn').textContent = 'Der Kunde kann noch nicht unterschreiben. ' + lu.map(([k, t]) => deD(k).slice(0, 6) + ' ' + t).join('. ') + '.';
      openEdit(e.id, lu[0][0]);
      return;
    }
    if (cur(e) || askKey(e)) {
      Z.act = e.id;
      render();
      $('zWarn').textContent = cur(e)
        ? 'Die Uhr läuft noch. Beende zuerst den Tag, dann kann der Kunde unterschreiben.'
        : 'Gib zuerst oben die Pause an, dann kann der Kunde unterschreiben.';
      $('zWarn').scrollIntoView({ block: 'center' });
      return;
    }
    if (!e.fin) {
      if (ohneName(e)) return;
      sign(e);
      save();
      render();
    }
    const v = src(e),
      ds = daysOf(e);
    let a = 0,
      r = 0;
    for (const [, d] of ds) {
      const c = calc(d);
      a += c.az;
      r += c.rz;
    }
    let pad = null;
    H.full(
      'Unterschrift des Kunden',
      `<h2 style="margin-top:0">${esc(v.firma || e.name)}</h2><p class="mut">${esc([v.einsatz && 'Einsatz ' + v.einsatz, v.anlage && 'Anlage ' + v.anlage, 'Techniker ' + e.fin.name].filter(Boolean).join(', '))}</p>
  <table class="zt"><tr><th>Datum</th><td>Beginn</td><td>Ende</td><td>Pause</td><td>Arbeit</td><td>Reise</td></tr>${ds
    .map(([k, d]) => {
      const c = calc(d);
      return `<tr><th>${deD(k).slice(0, 6)}</th><td>${esc(d.k || d.s || '–')}</td><td>${esc(d.x || d.e || '–')}</td><td>${+d.p ? d.p + ' min' : '–'}</td><td>${hm(c.az)}</td><td>${hm(c.rz)}</td></tr>`;
    })
    .join('')}<tr><th>Summe</th><td></td><td></td><td></td><td><b>${hm(a)}</b></td><td><b>${hm(r)}</b></td></tr></table>
  <label for="kdN" style="margin-top:12px">Name in Druckbuchstaben</label><input id="kdN" autocomplete="off" autocapitalize="words" value="${esc(kdOk(e) ? e.kd.name : v.kontakt || '')}">
  <label style="margin-top:12px">Mit der Unterschrift bestätige ich die oben aufgeführten Zeiten. Sie können danach nicht mehr geändert werden.</label><canvas id="kdC" class="pad" width="640" height="240" role="img" aria-label="Unterschriftenfeld"></canvas><button class="ghost sm" id="kdX" style="margin-top:8px">Feld leeren</button><p class="mut" style="margin:8px 0 0">Name und Unterschrift stehen nur in diesem Dokument. Es wird verschlüsselt gespeichert und nur für diesen Einsatz verwendet.</p><div class="msg" id="kdM" role="status"></div>`,
      [
        ['Abbrechen', '', () => H.closeFull()],
        [
          'Unterschrift übernehmen',
          'pri',
          async ev => {
            const n = $('kdN').value.trim(),
              m = $('kdM');
            if (!n) {
              m.textContent = 'Bitte den Namen eintragen.';
              m.scrollIntoView({ block: 'center' });
              $('kdN').focus();
              return;
            }
            if (!pad.s.length || pad.s.reduce((s, l) => s + l.length, 0) < 12) {
              m.textContent = 'Bitte im Feld unterschreiben.';
              m.scrollIntoView({ block: 'center' });
              return;
            }
            ev.target.disabled = true;
            m.textContent = 'PDF wird erstellt …';
            delete e.kd;
            e.kd = {
              name: n,
              d: deD(ymd(new Date())),
              t: nowRaw(),
              sig: { w: pad.w, h: pad.h, s: pad.s },
              v: 2,
              h: kdH(e, 2),
              n: Object.keys(e.days)
            };
            undo = null;
            save();
            H.merk('kd', [v.firma || e.name, n].join(', '));
            H.renderAll();
            if (await H.nachKunde(e.id)) return;
            if (!e.pdf) {
              H.closeFull();
              $('zWarn').textContent = 'Unterschrift gespeichert. Für das PDF fehlt noch die PDF-Datei des Arbeitsnachweises.';
              return;
            }
            try {
              const [b, f] = await pdfOf(e.id);
              await H.zeigePdf('Unterschriebener Arbeitsnachweis', b, f, {
                title: 'Arbeitsnachweis ' + (v.einsatz || e.nr),
                text: 'Arbeitsnachweis ' + [v.einsatz || e.nr, v.firma].filter(Boolean).join(', ')
              });
            } catch (x) {
              m.textContent = 'Unterschrift gespeichert, aber das PDF konnte nicht erstellt werden: ' + fehlerText(x);
              m.scrollIntoView({ block: 'center' });
              ev.target.disabled = false;
            }
          }
        ]
      ]
    );
    pad = H.sigPad($('kdC'));
    $('kdX').onclick = () => pad.leer();
  }
  async function pdfOf(id) {
    const e = ein(id),
      b = e && e.pdf && (await H.getB('zp:' + e.id));
    if (!b) throw new IMSFehler('Die PDF des Arbeitsnachweises fehlt.');
    return [await fillPdf(e, b), baseN(e).replace(/_Daten$/i, '') + ' ' + TX(kdOk(e) ? 'unterschrieben' : 'ausgefüllt') + '.pdf'];
  }
  const finValues = e => (e.fin ? { AN_UnterschriftAusfuehrender_Datum_af_date: e.fin.d } : {});
  function renderFin(e) {
    const b = $('zFin');
    b.hidden = !e.fin && (!Object.keys(e.days).length || !!cur(e));
    if (b.hidden) {
      b.innerHTML = '';
      return;
    }
    b.innerHTML = e.fin
      ? `<span><b>Arbeitsnachweis gestempelt</b><span class="mut">${esc(e.fin.name)}, ${esc(e.fin.d)}, ${esc(e.fin.t)} Uhr.${kdOk(e) ? ' Unterschrieben von ' + esc(e.kd.name) + ' am ' + esc(e.kd.d) + ', ' + esc(e.kd.t) + ' Uhr. Die Zeiten sind gesperrt.' + (kdNeu(e) ? ' Die Abreise kam danach dazu.' : '') : e.kd ? ' Die Zeiten wurden nach der Kundenunterschrift geändert. Bitte neu unterschreiben lassen.' : ''}${e.fin.name !== ich(e) && ich(e) ? ' Jetzt eingetragen: ' + esc(ich(e)) + '.' : ''}</span></span>${e.fin.name !== ich(e) && ich(e) ? '<button class="sm ghost" data-f="1">Neu stempeln</button>' : ''}<button class="sm${kdOk(e) ? ' ghost' : ' pri'}" data-kd="1">${kdOk(e) ? 'PDF öffnen' : 'Kunde unterschreibt'}</button>`
      : `<span class="mut">Deine Unterschrift fehlt noch. ${esc(andrer(e))}</span><button class="sm" data-f="1">Jetzt stempeln</button>`;
  }
  function buildXfdf(e) {
    const all = { ...e.fields, ...rowValues(e), ...scValues(e), ...finValues(e), ...kdValues(e) };
    return (
      '<?xml version="1.0" encoding="utf-8"?><xfdf xmlns="http://ns.adobe.com/xfdf/" xml:space="preserve">\n<fields>\n' +
      Object.keys(all)
        .map(n => `<field name="${xe(n)}">\n<value>${xe(all[n])}</value>\n</field>`)
        .join('\n') +
      `\n</fields>\n<f href="${xe(e.href || e.name + '.pdf')}"/>\n</xfdf>\n`
    );
  }
  // Ausgefüllte PDF-Kopie. Das Original bleibt unverändert. Alle Felder werden mit ihrer Originaldarstellung und der im Formular
  // eingebetteten Schrift fest auf die Seite gezeichnet: Betrachter (z. B. am iPhone) zeichnen Formularfelder sonst selbst neu und
  // verändern Kopfzeilen, Schrift und Zahlen. Nur leere Unterschriftszeilen (AN_…) bleiben ausfüllbar.
  const deN = v => (+v).toFixed(2).replace('.', ',');
  const W52 = {
    '€': 128,
    '‚': 130,
    ƒ: 131,
    '„': 132,
    '…': 133,
    '†': 134,
    '‡': 135,
    ˆ: 136,
    '‰': 137,
    Š: 138,
    '‹': 139,
    Œ: 140,
    Ž: 142,
    '‘': 145,
    '’': 146,
    '“': 147,
    '”': 148,
    '•': 149,
    '–': 150,
    '—': 151,
    '˜': 152,
    '™': 153,
    š: 154,
    '›': 155,
    œ: 156,
    ž: 158,
    Ÿ: 159
  };
  const win = t =>
    [...String(t)].map(c => {
      const n = c.codePointAt(0);
      return (n > 31 && n < 127) || (n > 159 && n < 256) ? n : W52[c] || 63;
    });
  async function fillPdf(e, bytes) {
    const P = await pdfLib(),
      N = x => P.PDFName.of(x),
      doc = await P.PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false }),
      cx = doc.context,
      form = doc.getForm(),
      af = form.acroForm.dict;
    const pages = doc.getPages(),
      helv = await doc.embedFont(P.StandardFonts.Helvetica),
      rv = rowValues(e),
      vals = { ...e.fields, ...rv, ...scValues(e), ...finValues(e) };
    if (+rv.AZSUMME2 > +rv.AZSUMME) vals.AZSUMME = null;
    if (+rv.RZSUMME2 > +rv.RZSUMME) vals.RZSUMME = null; // wie im Original: Summe steht dann auf Seite 2
    const dr = af.lookupMaybe(N('DR'), P.PDFDict),
      dfs = dr && dr.lookupMaybe(N('Font'), P.PDFDict),
      fonts = {};
    const fontOf = n => {
      if (fonts[n]) return fonts[n];
      const f = dfs && dfs.lookupMaybe(N(n), P.PDFDict),
        w = f && f.lookupMaybe(N('Widths'), P.PDFArray);
      if (!w)
        return (fonts[n] = {
          ref: helv.ref,
          w: b => b.reduce((a, c) => a + helv.widthOfTextAtSize(c > 126 && c < 161 ? 'n' : String.fromCharCode(c), 1), 0)
        });
      const fc = f.lookup(N('FirstChar'), P.PDFNumber).asNumber(),
        ws = w.asArray().map(x => cx.lookup(x).asNumber());
      return (fonts[n] = { ref: dfs.get(N(n)), w: b => b.reduce((a, c) => a + (ws[c - fc] || 0), 0) / 1000 });
    };
    const inh = (d, k) => {
      for (let i = 0; d && i < 9; i++) {
        const v = d.lookup(N(k));
        if (v !== undefined) return v;
        d = d.lookupMaybe(N('Parent'), P.PDFDict);
      }
    };
    // Zeilen, die in einer schon ausgefüllten PDF standen, aber hier nicht mehr vorkommen, bleiben leer
    const hatV = w => {
        const V = inh(w, 'V');
        return !!(V && V.decodeText && V.decodeText().trim());
      },
      alt = new Set();
    for (const pg of pages) {
      const an = pg.node.Annots();
      if (an)
        for (const r of an.asArray()) {
          const w = cx.lookup(r),
            T = w instanceof P.PDFDict && inh(w, 'T'),
            m = T && T.decodeText && /^(?:Datum|Start|StartKunde|EndeKunde|Ende)(\d+)$/.exec(T.decodeText());
          if (m && hatV(w)) alt.add(m[1]);
        }
    }
    const weg = (n, w) => {
      const m = /^(?:Datum|Start|StartKunde|EndeKunde|Ende|Pause|AZ|RZ)(\d+)$/.exec(n);
      return m ? alt.has(m[1]) : /^SC_(Datum|Teilnehmer)/.test(n) && hatV(w);
    };
    const F2 = v => String(+v.toFixed(3)),
      op = (pg, t) => pg.node.addContentStream(cx.register(cx.stream(t))),
      keep = new Set();
    let id = 0;
    for (const pg of pages) {
      const an = pg.node.Annots();
      if (!an) continue;
      let out = '';
      const rest = [];
      for (const ref of an.asArray()) {
        const w = cx.lookup(ref);
        if (!(w instanceof P.PDFDict) || String(w.get(N('Subtype'))) !== '/Widget') {
          rest.push(ref);
          continue;
        }
        const T = inh(w, 'T'),
          n = T ? T.decodeText() : '',
          ft = String(inh(w, 'FT')),
          v = (ft === '/Tx' && kdWert(e, n)) || vals[n],
          flag = w.lookupMaybe(N('F'), P.PDFNumber);
        if (ft === '/Sig' || (/^AN_/.test(n) && (v == null || v === '' || v === 'Off'))) {
          if (ft === '/Tx' && hatV(w)) {
            for (let d = w, i = 0; d && i < 9; i++) {
              d.delete(N('V'));
              d = d.lookupMaybe(N('Parent'), P.PDFDict);
            }
            w.delete(N('AP'));
          }
          rest.push(ref);
          keep.add(n);
          continue;
        }
        if (ft === '/Tx' && v == null && weg(n, w)) continue;
        if ((flag && flag.asNumber() & 34) || (/^[AR]ZSUMME$/.test(n) && v === null)) continue;
        const R = w
            .lookup(N('Rect'), P.PDFArray)
            .asArray()
            .map(x => cx.lookup(x).asNumber()),
          x = Math.min(R[0], R[2]),
          y = Math.min(R[1], R[3]),
          bw = Math.abs(R[2] - R[0]),
          bh = Math.abs(R[3] - R[1]);
        if (ft === '/Tx' && v != null) {
          const num = /^(AZ|RZ)(\d+|SUMME2?)$/.test(n),
            da = inh(w, 'DA'),
            m = /\/([^\s]+)\s+([\d.]+)\s+Tf/.exec(da ? da.decodeText() : '') || ['', 'Helv', '8'],
            f = fontOf(m[1]),
            q = inh(w, 'Q'),
            al = q ? q.asNumber() : 0,
            ff = inh(w, 'Ff'),
            multi = ff && ff.asNumber() & 4096;
          let fs = +m[2] || 8;
          const txt = num ? deN(v) : String(v),
            lines = [];
          const wrap = () => {
            lines.length = 0;
            for (const para of txt.split(/\r\n|\r|\n/)) {
              let l = '';
              for (const wd of para.split(' ')) {
                const t = l ? l + ' ' + wd : wd;
                if (l && f.w(win(t)) * fs > bw - 4) {
                  lines.push(l);
                  l = wd;
                } else l = t;
              }
              lines.push(l);
            }
          };
          if (multi) {
            wrap();
            while (fs > 5 && lines.length * fs * 1.338 > bh - 4) {
              fs -= 0.5;
              wrap();
            }
          } else {
            lines.push(txt.replace(/[\r\n]+/g, ' '));
            while (fs > 3 && f.w(win(lines[0])) * fs > bw - 4) fs -= 0.25;
          }
          if (num) out += `q ${/^AZ\d/.test(n) && +v > 10 ? '1 0 0' : '1 1 1'} rg ${R.length && [x, y, bw, bh].map(F2).join(' ')} re f Q\n`;
          if (txt) {
            const nm = 'ImsF' + Object.keys(fonts).indexOf(m[1]);
            pg.node.setFontDictionary(N(nm), f.ref);
            out +=
              `q ${[x + 1, y + 1, bw - 2, bh - 2].map(F2).join(' ')} re W n 0 g BT /${nm} ${F2(fs)} Tf\n` +
              lines
                .map((l, i) => {
                  const b = win(l),
                    tw = f.w(b) * fs,
                    tx = al === 1 ? x + (bw - tw) / 2 : al === 2 ? x + bw - 2 - tw : x + 2,
                    ty = multi ? y + bh - 2 - 1.338 * fs * (i + 1) : y + bh / 2 - 0.357 * fs;
                  return `1 0 0 1 ${F2(tx)} ${F2(ty)} Tm <${b.map(c => c.toString(16).padStart(2, '0')).join('')}> Tj\n`;
                })
                .join('') +
              'ET Q\n';
          }
          continue;
        }
        // Kästchen, Kopfzeilen, Symbole: Darstellung aus dem Original
        const ap = w.lookupMaybe(N('AP'), P.PDFDict);
        let a = ap && ap.get(N('N')),
          o = a && cx.lookup(a);
        if (o instanceof P.PDFDict) {
          const on = ft === '/Btn' && v && v !== 'Off',
            st = on ? o.keys().find(k => String(k) !== '/Off') : N('Off');
          a = st && o.get(st);
          o = a && cx.lookup(a);
        }
        if (!(o instanceof P.PDFStream)) continue;
        if (!(a instanceof P.PDFRef)) a = cx.register(o);
        const rs = o.dict.lookupMaybe(N('Resources'), P.PDFDict);
        if (dr && !(rs && rs.has(N('Font')))) o.dict.set(N('Resources'), dr);
        o.dict.set(N('Type'), N('XObject'));
        o.dict.set(N('Subtype'), N('Form'));
        const B = (o.dict.lookupMaybe(N('BBox'), P.PDFArray) || cx.obj([0, 0, bw, bh])).asArray().map(z => cx.lookup(z).asNumber()),
          sx = bw / (B[2] - B[0] || 1),
          sy = bh / (B[3] - B[1] || 1),
          nm = 'ImsX' + id++;
        pg.node.setXObject(N(nm), a);
        out += `q ${[sx, 0, 0, sy, x - B[0] * sx, y - B[1] * sy].map(F2).join(' ')} cm /${nm} Do Q\n`;
      }
      if (out) op(pg, out);
      pg.node.set(N('Annots'), cx.obj(rest));
    }
    // Feldliste passend zur Seite, ohne die Rechenskripte des Originals (deren Felder stehen jetzt fest auf der Seite)
    const top = af
      .lookup(N('Fields'), P.PDFArray)
      .asArray()
      .filter(q => {
        const t = cx.lookup(q).lookup(N('T'));
        return t && keep.has(t.decodeText());
      });
    af.set(N('Fields'), cx.obj(top));
    af.delete(N('CO'));
    doc.catalog.delete(N('Perms'));
    const nm = doc.catalog.lookupMaybe(N('Names'), P.PDFDict);
    if (nm) nm.delete(N('JavaScript'));
    // Sichtbare Stempel: Sicherheitscheck (Seite 3) und Ausführender (Seite 1 und 2)
    const todo = [
      ...(e.sc
        ? [
            [e.sc, 2, 'SC_Teilnehmer_Unterschrift_01'],
            [e.sc, 2, 'Unterschrift Verantwortlicher Kunde']
          ]
        : []),
      ...(e.fin
        ? [
            [e.fin, 0, 'AN_UnterschriftAusführender'],
            [e.fin, 1, 'AN_UnterschriftAusführender2']
          ]
        : [])
    ];
    if (todo.length) {
      const done = [],
        bold = await doc.embedFont(P.StandardFonts.HelveticaBold),
        col = P.rgb(0.05, 0.25, 0.5),
        ok = t =>
          [...String(t)]
            .map(c => {
              try {
                helv.encodeText(c);
                return c;
              } catch (z) {
                return '?';
              }
            })
            .join('');
      for (const [c, no, n] of todo)
        try {
          const pg = pages[no],
            w = form.getField(n).acroField.getWidgets()[0].getRectangle(),
            fh = Math.abs(w.height),
            h = Math.min(28, fh - (fh < 28 ? 2 : 6)),
            W2 = Math.abs(w.width) - 8,
            x = Math.min(w.x, w.x + w.width) + 4,
            y = Math.min(w.y, w.y + w.height) + (fh - h) / 2,
            z = h / 28;
          pg.drawRectangle({ x, y, width: W2, height: h, borderColor: col, borderWidth: z < 1 ? 0.8 : 1.2 });
          pg.drawText(ok(c.name), { x: x + 6, y: y + 17 * z, size: Math.max(7, 9.5 * z), font: bold, color: col });
          pg.drawText(ok(TX('Digital bestätigt am ' + c.d + ', ' + c.t + ' Uhr')), {
            x: x + 6,
            y: y + 5 * z - (z < 1 ? 0.8 : 0),
            size: Math.max(5.5, 7 * z),
            font: helv,
            color: col
          });
          done.push(n);
        } catch (z) {}
      for (const pg of new Set(todo.map(q => pages[q[1]]).filter(Boolean))) {
        const an = pg.node.Annots();
        if (an)
          pg.node.set(
            N('Annots'),
            cx.obj(
              an.asArray().filter(q => {
                const t = inh(cx.lookup(q, P.PDFDict), 'T');
                return !t || !done.includes(t.decodeText());
              })
            )
          );
      }
      af.set(N('Fields'), cx.obj(top.filter(q => !done.includes(cx.lookup(q).lookup(N('T')).decodeText()))));
    }
    // Unterschrift des Kunden in die Felder „Auftraggeber“; gibt es keine, kommt eine eigene Bestätigungsseite dazu
    if (kdOk(e)) {
      const g = e.kd.sig,
        xs = [],
        ys = [],
        ok = t =>
          [...String(t)]
            .map(c => {
              try {
                helv.encodeText(c);
                return c;
              } catch (z) {
                return '?';
              }
            })
            .join('');
      for (const l of g.s)
        for (let i = 0; i < l.length; i += 2) {
          xs.push(l[i]);
          ys.push(l[i + 1]);
        }
      const x0 = Math.min(...xs),
        y0 = Math.min(...ys),
        gw = Math.max(...xs) - x0 || 1,
        gh = Math.max(...ys) - y0 || 1,
        ink = P.rgb(0.06, 0.14, 0.23);
      const draw = (pg, x, y, w, h) => {
          const s = Math.min(w / gw, h / gh),
            X = q => x + (q - x0) * s,
            Y = q => y + (h - gh * s) / 2 + (gh - (q - y0)) * s;
          for (const l of g.s)
            for (let i = 0; i + 3 < l.length; i += 2)
              pg.drawLine({
                start: { x: X(l[i]), y: Y(l[i + 1]) },
                end: { x: X(l[i + 2]), y: Y(l[i + 3]) },
                thickness: 0.9,
                color: ink,
                lineCap: P.LineCapStyle.Round
              });
        },
        cap = TX(
          e.kd.name + ', digital unterschrieben am ' + e.kd.d + ', ' + e.kd.t + ' Uhr' + (kdNeu(e) ? ', Abreise danach ergänzt' : '')
        ),
        kv = rowValues(kdTeil(e));
      let n = 0;
      for (const pg of pages) {
        const an = pg.node.Annots();
        if (!an) continue;
        const rest = [];
        for (const ref of an.asArray()) {
          const w = cx.lookup(ref),
            T = w instanceof P.PDFDict && inh(w, 'T'),
            nm = T && T.decodeText ? T.decodeText() : '';
          if (!KD.test(nm) || /dat|name/i.test(nm)) {
            rest.push(ref);
            continue;
          }
          const R = w
              .lookup(N('Rect'), P.PDFArray)
              .asArray()
              .map(q => cx.lookup(q).asNumber()),
            x = Math.min(R[0], R[2]),
            y = Math.min(R[1], R[3]),
            bw = Math.abs(R[2] - R[0]),
            bh = Math.abs(R[3] - R[1]),
            c = bh > 18 ? 6.5 : 0;
          draw(pg, x + 4, y + c + 1, bw - 8, Math.max(6, bh - c - 2));
          if (c) {
            let z = 6;
            const t = ok(cap);
            while (z > 3.5 && helv.widthOfTextAtSize(t, z) > bw - 6) z -= 0.25;
            pg.drawText(t, { x: x + 3, y: y + 1.5, size: z, font: helv, color: ink });
          }
          n++;
        }
        if (rest.length !== an.size()) pg.node.set(N('Annots'), cx.obj(rest));
      }
      if (n)
        af.set(
          N('Fields'),
          cx.obj(
            af
              .lookup(N('Fields'), P.PDFArray)
              .asArray()
              .filter(q => {
                const t = cx.lookup(q).lookup(N('T')),
                  m = t ? t.decodeText() : '';
                return !KD.test(m) || /dat|name/i.test(m);
              })
          )
        );
      else {
        const pg = doc.addPage([595.28, 841.89]),
          b = await doc.embedFont(P.StandardFonts.HelveticaBold),
          v = src(e);
        let y = 770;
        const t = (s, z, f) => {
          pg.drawText(ok(TX(s)), { x: 56, y, size: z, font: f || helv, color: ink });
          y -= z * 1.7;
        };
        t('Bestätigung durch den Kunden', 17, b);
        t('Arbeitsnachweis ' + (v.einsatz || e.nr) + ', ' + (v.firma || ''), 11);
        t('Arbeitszeit ' + deN(kv.AZSUMME2) + ' h, Reisezeit ' + deN(kv.RZSUMME2) + ' h', 11);
        t('Die aufgeführten Zeiten werden bestätigt.', 11);
        y -= 70;
        draw(pg, 60, y, 220, 64);
        y -= 8;
        pg.drawLine({ start: { x: 56, y }, end: { x: 330, y }, thickness: 0.6, color: ink });
        y -= 14;
        t(cap, 9);
      }
    }
    return doc.save({ updateFieldAppearances: false });
  }

  // ---------- Einsatzdaten → Bericht ----------
  // Ticketnummer: „SNO“ und die darauf folgende Nummer in der Arbeitsbeschreibung, auch „SNO 12345“, „SNO: 12345“ oder „SNO Nr. 12345“
  const SNO = /\bSNO[\s\-–:.#]*(?:(?:nr|no|nummer)\b[\s.:\-–]*)?(\d[\w-]*)/gi;
  function src(e) {
    const f = e.fields || {},
      g = n => (f[n] || '').trim(),
      bem = g('ANP_BEMERKUNG'),
      ds = daysOf(e),
      lf = g('AUFTRAGLIEFERAUFTRAGSNUMMER'),
      nr = lf.replace(/\([^)]*\)/g, ' ').match(/[\w.-]+/),
      kl = /\(([^()]{1,200})\)/.exec(lf);
    const per = ds.length
      ? dk(ds[0][0]) !== dk(ds[ds.length - 1][0])
        ? deD(ds[0][0]) + ' – ' + deD(ds[ds.length - 1][0])
        : deD(ds[0][0])
      : '';
    const lw = ds.filter(([, d]) => !isTravel(d) && (d.k || d.s)).pop(),
      ld = lw ? dk(lw[0]) : ymd(new Date()),
      stadt = g('ANLPLZORT')
        .replace(/^([A-Z]{1,3}[-\s]+)?[\d\s-]+/, '')
        .trim(),
      pj = nr ? nr[0] : '',
      an = kl ? kl[1].trim() : '';
    return {
      von: ds.length ? deD(ds[0][0]) : '',
      bis: ds.length ? deD(ds[ds.length - 1][0]) : '',
      projanl: [pj, an].filter(Boolean).join(' / '),
      bez: g('AUFTRAGANLAGENTYP_TXT') || g('BETREIBERANLAGE'),
      monat: ld.slice(5, 7) + '/' + ld.slice(0, 4),
      ortdatum: [stadt, deD(ld)].filter(Boolean).join(', '),
      stadt,
      firma: g('ANLFIRMA'),
      strasse: g('ANLSTRASSE'),
      ort: g('ANLPLZORT'),
      land: g('ANLLAND'),
      adresse: [g('ANLSTRASSE'), g('ANLPLZORT'), g('ANLLAND')].filter(Boolean).join(', '),
      kontakt: g('ANLENAME'),
      tel: g('ANLTEL'),
      mobil: g('ANLEMOBIL'),
      email: g('ANLEMAIL'),
      projekt: nr ? nr[0] : '',
      auftrag: g('AUFTRAG'),
      anlage: kl ? kl[1].trim() : '',
      einsatz: g('SESERVICEEINSATZ'),
      liefer: lf,
      bestell: g('AUFTRAGBESTELLUNG'),
      art: g('AUFTRAGSART'),
      betreiber: g('BETREIBERANLAGE'),
      typ: g('AUFTRAGANLAGENTYP_TXT'),
      sno: [...new Set([...bem.matchAll(SNO)].map(m => 'SNO-' + m[1]))].join(', '),
      grund: bem.replace(SNO, '').replace(/^[\s,;:\/|-]+|[\s,;:\/|-]+$/g, ''),
      tech: ich(e),
      zeitraum: per
    };
  }
  const SRC = {
    firma: 'Kunde',
    projanl: 'Projekt / Anlage',
    bez: 'Anlagenbezeichnung',
    monat: 'Monat / Jahr der Wartung',
    ortdatum: 'Ort, Datum',
    von: 'Reise von',
    bis: 'Reise bis',
    adresse: 'Adresse komplett',
    strasse: 'Straße',
    ort: 'PLZ / Ort',
    land: 'Land',
    kontakt: 'Ansprechpartner',
    tel: 'Telefon',
    mobil: 'Mobil',
    email: 'E-Mail',
    projekt: 'Projektnummer',
    auftrag: 'Auftragsnummer (IMS-Order)',
    anlage: 'Anlagennummer',
    einsatz: 'Serviceeinsatz-Nr.',
    liefer: 'Lieferauftragsnr. komplett',
    bestell: 'Kunden-Bestellnr.',
    art: 'Auftragsart',
    betreiber: 'Betreiberanlage',
    typ: 'Anlagentyp',
    sno: 'Ticketnummer (SNO)',
    grund: 'Servicegrund',
    tech: 'Techniker',
    zeitraum: 'Zeitraum (Stempeluhr)'
  };
  const nl = s =>
    String(s || '')
      .toLowerCase()
      .normalize('NFC')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  const GUESS = [
    [/^(service ?einsatz|service) (beschreibung|description)( |$)/, 'grund'],
    [/^(reise von|travel date from)$/, 'von'],
    [/^(reise bis|travel to|travel date to)$/, 'bis'],
    [/^(reporter|ausführende|executor)$/, 'tech'],
    [/^installation (number|no)$/, 'anlage'],
    [/bestell|customer order|purchase|\bpo\b/, 'bestell'],
    [/projekt|project/, 'projekt'],
    [/liefer\w*auftrag|supply order/, 'liefer'],
    [/service ?einsatz|service order|einsatz ?(nr|nummer|no)/, 'einsatz'],
    [/(auftrags?|order) ?(nr|nummer|no|number)\b|^auftrag$|^order$/, 'auftrag'],
    [/auftragsart|type of service/, 'art'],
    [/\bsno\b|ticket/, 'sno'],
    [/(anlagen?|system|maschinen?|geräte|plant|machine) ?(nr|nummer|no|number)\b|^anlage$|^plant$|^system$/, 'anlage'],
    [/anlagen ?typ|system ?(type|config)|type of (system|plant)/, 'typ'],
    [/betreiber ?anlage|operating facility|^facility$|^walzwerk$|^mill$/, 'betreiber'],
    [/ansprechpartner|contact/, 'kontakt'],
    [/mobil/, 'mobil'],
    [/telefon|phone|^tel\b/, 'tel'],
    [/e ?mail/, 'email'],
    [/service ?grund|(grund|anlass) (des|der|für|vom)|^grund$|^anlass$|reason|purpose/, 'grund'],
    [/techniker|service engineer|bearbeiter|ersteller|verfasser|author|ausführender|inbetriebnehmer|commissioning engineer/, 'tech'],
    [/zeitraum|period|einsatzdauer/, 'zeitraum'],
    [/adresse|anschrift|address/, 'adresse'],
    [/straße|strasse|street/, 'strasse'],
    [/^(plz|ort|standort|einsatzort|location|site|city|plz ort|ort plz)$/, 'ort'],
    [/^land$|^country$/, 'land'],
    [
      /^(kunde|kundenname|customer|client|firma|auftraggeber|endkunde|company|kunde firma|name des kunden|customer name|name of customer)$/,
      'firma'
    ]
  ];
  const usable = p => p.type === 'text' && !['g', 'm', 'n'].includes(p.lay);
  // Felder der Wartungscheckliste (Deutsch und Englisch)
  const GUESS_W = [
    [/^(projekt anlage|project system)$/, 'projanl'],
    [/^(anlagenbezeichnung|system designation)$/, 'bez'],
    [/^(kunde betreiber|customer operator)$/, 'firma'],
    [/^(serviceauftragsnummer|service order number)$/, 'auftrag'],
    [/durchgeführt von|carried out by|^ims (mitarbeiter|employee)$/, 'tech'],
    [/durchgeführt am|carried out on/, 'monat'],
    [/^(ort datum|place date)$/, 'ortdatum']
  ];
  const isW = () => H.S().job.kind === 'wartung',
    mk = l => (isW() ? 'w:' + l : l);
  const guess = l => (GUESS.find(([r]) => r.test(l)) || ['', ''])[1];
  function srcFor(p) {
    if (!usable(p)) return '';
    const l = nl(p.label);
    return Object.hasOwn(Z.map, mk(l)) ? Z.map[mk(l)] : isW() ? (GUESS_W.find(([r]) => r.test(l)) || ['', ''])[1] : guess(l);
  }
  function autofill() {
    const e = Z && rep(),
      S = H.S(),
      r = { n: 0, kept: 0, ziel: 0 };
    if (!e || !S.points.length || (H.gesp && H.gesp())) return r;
    const v = src(e);
    for (const p of S.points) {
      const k = srcFor(p);
      if (!k || !(k in v)) continue;
      r.ziel++;
      const val = v[k];
      const a = H.A(p.id);
      if (a.bad) {
        r.kept++;
        continue;
      }
      if (!val && a.vor) continue;
      if (!a.text.trim() || (a.auto != null && a.text === a.auto)) {
        if (a.text !== (val || '')) {
          a.text = val || '';
          r.n++;
        }
        a.auto = val || '';
      } else if (a.text.trim() !== val) r.kept++;
    }
    if (!S.job.name.trim() && v.einsatz)
      S.job.name = H.safeName([v.einsatz, v.firma.split(/\s+/).slice(0, 2).join(' ')].filter(Boolean).join(' '));
    return r;
  }
  const filled = () =>
    H.S().points.filter(p => {
      const a = H.S().ans[p.id];
      return a && a.auto && a.text === a.auto;
    }).length;
  function applyMsg(r) {
    const S = H.S();
    if (!S.points.length)
      return H.S().did
        ? 'Einsatzdaten geladen. Lade noch deinen Word-Bericht, dann werden die Felder automatisch gefüllt.'
        : 'Einsatzdaten geladen. Wähle oben, was ansteht.';
    if (S.job.kind === 'bereit') return 'Einsatzdaten geladen. Wähle oben, was ansteht.';
    if (!r.ziel) return 'Einsatzdaten geladen, aber kein passendes Feld im Bericht erkannt. Ordne die Felder unten einmal zu.';
    return (
      'Bericht gefüllt: ' +
      r.n +
      (r.n === 1 ? ' Feld' : ' Felder') +
      ' übernommen' +
      (r.kept ? ', ' + r.kept + ' eigene Eintragungen behalten' : '') +
      '.'
    );
  }

  // Was unterscheidet eine neu geladene Einsatzdatei von der bisherigen?
  const anders = (a, b) =>
    [
      ['ANLFIRMA', 'Kunde'],
      ['ANLSTRASSE', 'Straße'],
      ['ANLPLZORT', 'Ort'],
      ['AUFTRAG', 'Auftragsnummer'],
      ['AUFTRAGLIEFERAUFTRAGSNUMMER', 'Projekt und Anlage'],
      ['AUFTRAGSART', 'Auftragsart'],
      ['AUFTRAGANLAGENTYP_TXT', 'Anlagentyp'],
      ['ANP_BEMERKUNG', 'Servicegrund']
    ]
      .filter(([n]) => String(a[n] || '').trim() !== String(b[n] || '').trim())
      .map(x => x[1]);
  // Stehen die Einsatzdaten schon in den Formularfeldern der PDF, braucht es keine XFDF-Datei.
  // null: keine PDF von IMS, sonst {voll, fields}
  async function pdfDaten(f) {
    const b = new Uint8Array(await f.arrayBuffer());
    if (String.fromCharCode(...b.slice(0, 4)) !== '%PDF') return null;
    const F = (await (await pdfLib()).PDFDocument.load(b, { ignoreEncryption: true, updateMetadata: false })).getForm();
    if (!F.getFieldMaybe('Datum1')) return null;
    const o = {};
    for (const q of F.getFields()) {
      const n = q.getName();
      try {
        const v = q.getText ? q.getText() : q.isChecked ? (q.isChecked() ? 'Yes' : 'Off') : q.getSelected ? [].concat(q.getSelected()).join(', ') : '';
        if (v && !(q.isChecked && v === 'Off')) o[n] = String(v).trim();
      } catch (x) {}
    }
    return { voll: !!(o.SESERVICEEINSATZ || o.ANLFIRMA), fields: o };
  }
  async function importFiles(files) {
    // Nur PDF geladen: Daten aus der PDF selbst nehmen
    if (![...files].some(f => /\.(xfdf|xml)$/i.test(f.name)))
      for (const f of [...files].filter(f => /\.pdf$/i.test(f.name))) {
        const x = await pdfDaten(f).catch(() => null);
        if (x && x.voll && !(x.fields.SESERVICEEINSATZ && Z.list.some(q => q.nr === x.fields.SESERVICEEINSATZ)))
          files = [Object.assign(new File([''], f.name.replace(/\.pdf$/i, '.xfdf')), { daten: { fields: x.fields, href: f.name } }), ...files];
      }
    const msg = $('zMsg');
    if (!(await H.vorLaden([...files]))) {
      msg.textContent = '';
      return;
    }
    if (!Z) return;
    let e = null,
      out = '';
    const got = [],
      voll = [],
      neuD = [];
    const fs = [...files].sort((a, b) => /\.pdf$/i.test(a.name) - /\.pdf$/i.test(b.name));
    try {
      for (const f of fs) {
        if (/\.(xfdf|xml)$/i.test(f.name) || /xfdf|(?:text|application)\/xml/.test(f.type)) {
          if (f.size > 5e6) throw new IMSFehler('Die XFDF-Datei ist zu groß.');
          const x = f.daten || readXfdf(await f.text()),
            nr = (x.fields.SESERVICEEINSATZ || '').trim();
          if (!nr && !x.fields.ANLFIRMA) throw new IMSFehler('In „' + f.name + '“ stehen keine Einsatzdaten von IMS.');
          e = Z.list.find(q => nr && q.nr === nr);
          const days = {};
          const own = {};
          for (const n in x.fields) {
            const m = /^(Datum|Start|StartKunde|EndeKunde|Ende|Pause|Checkbox)(\d+)$/.exec(n);
            if (m) (own[m[2]] = own[m[2]] || {})[m[1]] = x.fields[n];
          }
          for (const n in own) {
            const o = own[n],
              m = /^(\d\d)\.(\d\d)\.(\d{4})$/.exec(o.Datum || '');
            if (!m) continue;
            const d = { s: o.Start || '', k: o.StartKunde || '', x: o.EndeKunde || '', e: o.Ende || '', p: mins(o.Pause) || 0, n: '' };
            if (o.Checkbox && o.Checkbox !== 'Off') d.r = true;
            else if (isTravel(d)) d.r = false;
            days[newKey(days, m[3] + '-' + m[2] + '-' + m[1])] = d;
          }
          const base = Object.fromEntries(
            Object.entries(x.fields)
              .filter(([n]) => !/^(Datum|Start|StartKunde|EndeKunde|Ende|Pause|Checkbox|AZ|RZ)(\d+|SUMME2?)$|^SC_/.test(n))
              .map(([n, v]) => [n, /^AN_/.test(n) ? '' : v])
          ); // alte Stempel und Unterschriften nie übernehmen
          if (!e) {
            e = { id: uid(), nr, days: {}, pdf: null };
            Z.list.unshift(e);
            if (Object.keys(days).length) voll.push(e);
          }
          // Andere Kundendaten passen nicht mehr zur Unterschrift
          if (kdOk(e) && JSON.stringify(wer(e.fields)) !== JSON.stringify(wer(base))) {
            const v = await H.ask(
              'Der Kunde hat schon unterschrieben',
              `<p>In „${esc(f.name)}“ stehen andere Angaben zu Kunde, Anlage oder Auftrag. Die Unterschrift von ${esc(e.kd.name)} gilt dafür nicht.</p>`,
              [
                ['x', 'Bisherige Daten behalten', 'pri'],
                ['ok', 'Neue Daten laden, Unterschrift löschen']
              ]
            );
            if (!Z) return;
            if (v !== 'ok') {
              if (!got.includes(e)) got.push(e);
              continue;
            }
            delete e.kd;
          }
          if (Object.keys(e.fields || {}).length) neuD.push(...anders(e.fields, base));
          delete e.arch;
          e.fields = base;
          e.href = x.href;
          e.file = f.name;
          e.name = [nr, x.fields.ANLFIRMA].filter(Boolean).join(' ') || f.name;
          const have = new Set(Object.keys(e.days).map(dk));
          if (!kdOk(e)) for (const k in days) if (!have.has(dk(k))) e.days[k] = days[k];
          if (!got.includes(e)) got.push(e);
        } else if (/\.pdf$/i.test(f.name)) {
          const base = q => q.split(/[\\/]/).pop().toLowerCase(),
            t =
              (got.length > 1 || !e
                ? [...got, ...aktiv()].find(q => (q.href && base(q.href) === base(f.name)) || (q.nr && f.name.includes(q.nr)))
                : null) ||
              e ||
              rep() ||
              act();
          if (!t) throw new IMSFehler('In dieser PDF stehen noch keine Einsatzdaten. Lade die XFDF-Datei dazu, dann gehört die PDF zum richtigen Einsatz.');
          if (t.fields.ANLFIRMA && !e && t.nr && /\d{8}/.test(f.name) && !f.name.includes(t.nr))
            throw new IMSFehler('„' + f.name + '“ gehört nicht zu Einsatz ' + t.nr + '.');
          const b = new Uint8Array(await f.arrayBuffer());
          if (String.fromCharCode(...b.slice(0, 4)) !== '%PDF') throw new IMSFehler('„' + f.name + '“ ist keine PDF.');
          let orig = true;
          try {
            const q = (await (await pdfLib()).PDFDocument.load(b, { ignoreEncryption: true, updateMetadata: false })).getForm();
            orig = !!q.getFieldMaybe('Datum1');
          } catch (x) {
            orig = false;
          }
          if (!orig)
            throw new IMSFehler(
              '„' + f.name + '“ hat keine Formularfelder von IMS. Bitte lade den ursprünglichen Arbeitsnachweis, nicht die fertige Kopie.'
            );
          await H.queue(() => H.putB('zp:' + t.id, b));
          t.pdf = f.name;
          if (!e) e = t;
          if (!got.includes(t)) got.push(t);
          out = 'PDF gespeichert. ';
        } else throw new IMSFehler('„' + f.name + '“ ist weder XFDF noch PDF.');
      }
      // Schon ausgefüllter Arbeitsnachweis: Zeiten nur mit Zustimmung entfernen oder übernehmen
      if (got.length) {
        await H.frage(
          got.map(q => q.id),
          voll
        );
        if (!Z) return;
      }
      if (got.length) {
        Z.act = got[0].id;
        save();
        H.akSync();
        if (await H.assign(got.map(q => q.id))) {
          $('zMsg').textContent = 'Arbeitsnachweis geladen. Wähle oben noch die Sprache.';
          return;
        }
        const r = autofill();
        r.n = filled();
        H.saveMeta();
        H.renderAll();
        $('zMsg').textContent = out + (got.length > 1 ? got.length + ' Arbeitsnachweise geladen. ' : '') + applyMsg(r) + (neuD.length ? ' Geändert gegenüber vorher: ' + [...new Set(neuD)].join(', ') + '.' : '');
        await H.askOld(got.map(q => q.id));
      }
    } catch (x) {
      if (e) save();
      render();
      msg.textContent = fehlerText(x);
    }
  }

  // ---------- Stempeln ----------
  const STEPS = [
    ['s', 'Abfahrt', 'Start Einsatz'],
    ['k', 'Ankunft beim Kunden', 'Start Kunde'],
    ['x', 'Fertig beim Kunden', 'Ende Kunde'],
    ['e', 'Zurück', 'Ende Einsatz']
  ];
  // Laufender Eintrag: heute begonnen oder gestern gestempelt und noch nicht beendet
  function cur(e) {
    if (!e) return null;
    const t = ymd(new Date()),
      y = addDay(t, -1);
    let c = null;
    for (const [k, d] of daysOf(e)) if ((d.s || d.k) && !d.e && (dk(k) === t || (dk(k) === y && d.live))) c = k;
    return c;
  }
  // Vergessene Stempel: Uhr läuft ungewöhnlich lange oder ist seit früheren Tagen offen
  function vergessen() {
    const L = [],
      now = Date.now();
    for (const e of aktiv())
      for (const [k, d] of daysOf(e)) {
        if (!(d.s || d.k) || d.e || !d.live) continue;
        const t = new Date(dk(k) + 'T' + (d.s || d.k) + ':00').getTime(),
          h = Math.floor((now - t) / 36e5);
        if (h >= (TR[d.t] ? 16 : 12) && h < 24 * 60) L.push({ e, k, h });
      }
    return L;
  }
  // Nach 8 Stunden Arbeitstag nachfragen, ob noch gearbeitet wird; bei „Ja“ nach 2 Stunden erneut
  let fragt = false;
  async function nochDa() {
    if (!Z || fragt || edit || H.belegt()) return;
    for (const e of aktiv()) {
      const k = cur(e),
        d = k && e.days[k];
      if (!d || !d.k || d.x || TR[d.t]) continue;
      const h = (Date.now() - new Date(dk(k) + 'T' + d.k + ':00').getTime()) / 36e5;
      if (h < 8 || (d.er && Date.now() - d.er < 72e5)) continue;
      fragt = true;
      try {
        const v = await H.ask(
          'Arbeitest du noch?',
          `<p>Bei <b>${esc(src(e).firma || e.name)}</b> läuft die Uhr seit ${esc(d.k)} Uhr, das sind ${hm(Math.floor(h * 60))} Stunden${d.ps ? ' (gerade Pause)' : ''}.</p>`,
          [
            ['ja', 'Ja, ich arbeite noch', 'pri'],
            ['nein', 'Vergessen, Ende nachtragen']
          ]
        );
        if (!Z || v == null) return;
        d.er = Date.now();
        save();
        if (v === 'nein') {
          Z.act = e.id;
          H.view('time');
          render();
          openEdit(e.id, k);
        }
      } finally {
        fragt = false;
      }
      return;
    }
  }
  // Kalendereintrag mit Alarm: Eine geschlossene App kann sich nicht selbst melden
  function erinnern() {
    const e = act(),
      k = e && cur(e),
      d = k && e.days[k];
    if (!d || !d.k) return;
    const t = new Date(new Date(dk(k) + 'T' + d.k + ':00').getTime() + 288e5),
      f = x => x.toISOString().replace(/[-:]|\.\d+/g, ''),
      s = x => String(x).replace(/([\\,;])/g, '\\$1');
    d.ek = 1;
    save();
    render();
    H.download(
      'Ausstempeln ' + deD(dk(k)) + '.ics',
      new Blob(
        [
          [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//Service Tool//DE',
            'BEGIN:VEVENT',
            'UID:' + e.id + '-' + k + '@ims',
            'DTSTAMP:' + f(new Date()),
            'DTSTART:' + f(t),
            'DTEND:' + f(new Date(t.getTime() + 6e5)),
            'SUMMARY:' + s('Noch am Arbeiten? Ausstempeln nicht vergessen'),
            'DESCRIPTION:' + s('Uhr läuft seit ' + d.k + ' Uhr bei ' + (src(e).firma || e.name)),
            'BEGIN:VALARM',
            'ACTION:DISPLAY',
            'DESCRIPTION:Ausstempeln',
            'TRIGGER:PT0M',
            'END:VALARM',
            'END:VEVENT',
            'END:VCALENDAR',
            ''
          ].join('\r\n')
        ],
        { type: 'text/calendar' }
      )
    );
  }
  // Arbeitstag, bei dem die Pause noch nicht angegeben ist
  const askKey = e =>
    (daysOf(e)
      .reverse()
      .find(([, d]) => d.aq) || [])[0] || null;
  function nowT() {
    const d = new Date();
    let m = d.getHours() * 60 + d.getMinutes();
    const r = +Z.round || 0;
    if (r) m = Math.min(1439, Math.round(m / r) * r);
    return hhmm(m);
  }
  // Doppeltipp-Schutz und Rückgängig für den letzten Stempel
  let undo = null,
    undoFin = null,
    hold = false,
    holdT = null;
  const setHold = v => {
    hold = v;
    for (const b of $('zBtns').querySelectorAll('button')) b.disabled = v;
  };
  function lockBtns() {
    clearTimeout(holdT);
    setHold(true);
    holdT = setTimeout(() => setHold(false), 900);
  }
  // Kurzfassung der Stempeluhr für die Startseite
  function kurz() {
    const e = act();
    if (!H.heute) return;
    if (!e) {
      H.heute(null);
      return;
    }
    const k = cur(e),
      l = daysOf(e).pop(),
      x = src(e);
    H.heute({
      name: [x.firma || e.name, x.anlage && 'Anlage ' + x.anlage].filter(Boolean).join(', '),
      txt: $('zDay').textContent,
      btn: $('zBtns').innerHTML,
      laeuft: !!k,
      frage: !!askKey(e),
      fertig: !k && !askKey(e) && !!e.fin && !!l && l[1].t === 'ab',
      msg: undo && undo.id === e.id ? $('zStampMsg').innerHTML : ''
    });
  }
  function said(t, e, before, fr) {
    undo = { id: e.id, days: before, fin: undoFin, fr: fr || null };
    const m = $('zStampMsg');
    m.innerHTML = `<span>${esc(t)}</span><button class="sm" data-u="1">Rückgängig</button>${fr ? '<div class="frh" role="group" aria-label="Stempel früher setzen"><small>Zu spät gestempelt?</small>' + [5, 10, 15, 30].map(n => `<button class="sm" data-r="${n}">−${n} min</button>`).join('') + '<label class="rz">Andere Uhrzeit<input type="time" data-rz="1"></label></div>' : ''}`;
    lockBtns();
    kurz();
  }
  // Zeitzone je Stempel (Minuten vor UTC). Der Nachweis rechnet mit der Ortszeit, die Zone erklärt nur den Unterschied
  function zoneMerken(e, undoAlt) {
    const A = JSON.parse(undoAlt),
      z = -new Date().getTimezoneOffset();
    for (const [k, d] of Object.entries(e.days))
      for (const f of ['s', 'k', 'x', 'e']) if (d[f] && (!A[k] || A[k][f] !== d[f])) (d.tz = d.tz || {})[f] = z;
  }
  // [Verschiebung in Minuten, Reise laut Nachweis, wirklich unterwegs] oder null
  function zoneWeg(d) {
    if (!d.tz || !isTravel(d) || !d.s || !d.e || d.tz.s == null || d.tz.e == null || d.tz.s === d.tz.e) return null;
    const v = d.tz.e - d.tz.s,
      n = mins(d.e) - mins(d.s);
    return n - v > 0 ? [v, n, n - v] : null;
  }
  // Letzten Stempel ein paar Minuten zurücksetzen, nie vor den Stempel davor
  const frueher = n => setzeAuf(m => m - n);
  // Uhrzeit frei wählen: nicht vor dem Stempel davor und nicht in der Zukunft
  function genau(t) {
    const m = mins(t);
    if (m == null || !undo || !undo.fr) return;
    if (m > mins(nowRaw())) {
      $('zStampMsg').querySelector('span').textContent = 'Diese Uhrzeit liegt in der Zukunft.';
      return kurz();
    }
    setzeAuf(() => m);
  }
  function setzeAuf(fn) {
    const e = undo && ein(undo.id),
      r = undo && undo.fr,
      d = e && r && e.days[r.k];
    if (!d || !d[r.f]) return;
    const F = ['s', 'k', 'x', 'e'],
      vor = r.f === 'k' && d.fa ? 0 : Math.max(0, ...F.slice(0, F.indexOf(r.f)).map(q => mins(d[q]) || 0)),
      z = fn(mins(d[r.f]));
    if (z === mins(d[r.f])) return;
    if (z < vor) {
      $('zStampMsg').querySelector('span').textContent = 'Früher geht nicht, davor liegt schon der Stempel um ' + hhmm(vor) + '.';
      return kurz();
    }
    const alt = d[r.f];
    d[r.f] = hhmm(z);
    if (r.f === 'k' && d.s === alt) d.s = d.k;
    if (r.f === 'x' && d.e === alt) d.e = d.x;
    if (r.f === 'e' && d.x === alt) d.x = alt;
    recalc(e);
    if (e.fin) sign(e);
    save();
    const m = $('zStampMsg').innerHTML;
    render();
    $('zStampMsg').innerHTML = m;
    $('zStampMsg').querySelector('span').textContent = 'Zeit geändert auf ' + d[r.f] + '.';
    kurz();
  }
  function doUndo() {
    const e = undo && ein(undo.id);
    if (!e) return;
    e.days = JSON.parse(undo.days);
    if (undo.fin) e.fin = undo.fin;
    else delete e.fin;
    if (undo.mehr) {
      const o = ein(undo.mehr.id);
      if (o) {
        o.days = JSON.parse(undo.mehr.days);
        if (undo.mehr.fin) o.fin = undo.mehr.fin;
        Z.act = o.id;
      }
    }
    scAuf = null;
    undo = null;
    clearTimeout(holdT);
    hold = false;
    save();
    H.renderAll();
    $('zStampMsg').textContent = 'Stempel zurückgenommen.';
  }
  const blank = () => ({ s: '', k: '', x: '', e: '', p: 0, n: '', live: true });
  // Arbeitstag: Start = Ankunft minus Fahrzeit (fa), Ende = Fertig plus Fahrzeit (ea). d.fz ist die Fahrzeit dieses Tages; fehlt sie,
  // gelten Ankunft und Fertig, bis sie nachgetragen wird. Überschneidungen mit anderen Zeilen meldet overlap().
  const autoStart = (k, f) => hhmm(Math.max(0, mins(k) - f));
  function recalc(e) {
    // Hinfahrt begann vor Mitternacht: Der Teil vom Vortag bekommt dort eine eigene Zeile
    for (const [k, d] of daysOf(e))
      if (d.vor) {
        const z = e.days[d.vor];
        if (!z || !z.fa || !z.k || (+z.fz || 0) <= mins(z.k)) delete e.days[k];
      }
    for (const [k, d] of daysOf(e))
      if (d.fa && d.k && (+d.fz || 0) > mins(d.k)) {
        const s = hhmm(1440 + mins(d.k) - d.fz),
          v = daysOf(e).find(([, x]) => x.vor === k);
        if (v) v[1].s = s;
        else e.days[newKey(e.days, addDay(dk(k), -1))] = { s, k: '', x: '', e: '23:59', p: 0, n: 'Fahrt zum Kunden', r: false, vor: k };
      }
    for (const [k, d] of daysOf(e)) {
      if (!d.k) continue;
      if (d.fa) d.s = autoStart(d.k, +d.fz || 0);
      if (d.ea && d.x) {
        const m = mins(d.x) + (+d.fz || 0);
        if (m < 1440) d.e = hhmm(m);
        else {
          delete d.ea;
          finish(e, k, hhmm(m - 1440));
        }
      }
    }
  }
  function overlap(e) {
    const L = daysOf(e),
      o = new Set();
    for (let i = 1; i < L.length; i++)
      for (let j = 0; j < i; j++)
        if (dk(L[i][0]) === dk(L[j][0]) && L[j][1].e && mins(L[i][1].s) < mins(L[j][1].e)) o.add(deD(L[i][0]).slice(0, 6));
    return [...o];
  }
  const noFz = e => daysOf(e).filter(([, d]) => d.k && (d.fa || d.ea) && d.fz == null).length;
  function begin(e, t) {
    const k = newKey(e.days, ymd(new Date())),
      d = (e.days[k] = blank());
    if (TR[t]) {
      d.t = t;
      d.r = true;
      d.s = nowT();
    } else {
      d.k = nowT();
      d.fa = true;
      if (e.fz != null) d.fz = +e.fz;
      d.s = d.k;
    }
    recalc(e);
    return k;
  }
  // Eintrag beenden; geht er über Mitternacht, werden zwei Zeilen daraus
  function finish(e, k, at) {
    const d = e.days[k];
    d.e = at;
    delete d.live;
    const r = splitNight(d);
    if (r.err) return r.err;
    if (!r.b) return '';
    delete r.b.fa;
    delete r.a.ea;
    if (calc(r.a).az >= calc(r.b).az) delete r.b.aq;
    else delete r.a.aq;
    e.days[k] = r.a;
    e.days[newKey(e.days, addDay(k, 1))] = r.b;
    return 'Über Mitternacht, auf zwei Tage aufgeteilt (23:59 / 00:00).';
  }
  function atCust(d) {
    if (d.ps) pauseEnd(d);
    d.x = nowT();
    d.ea = true;
    if (!+d.p) d.aq = true;
  }
  // Läuft bei einem anderen Einsatz noch die Uhr? Sonst zählen dieselben Stunden doppelt
  async function doppelt(o, e, q, t) {
    const k = cur(o),
      d = o.days[k],
      nm = x => [src(x).firma || x.name, src(x).anlage && 'Anlage ' + src(x).anlage].filter(Boolean).join(', '),
      beim = d.k && !d.x && !TR[d.t];
    const v = await H.ask(
      'Dort läuft noch eine Uhr',
      `<p>Bei <b>${esc(nm(o))}</b> läuft die Uhr seit ${esc(d.k || d.s)} Uhr. Laufen beide, zählen dieselben Stunden doppelt.</p>`,
      [
        ['weg', 'Dort jetzt beenden, hier starten', 'pri'],
        ['beide', 'Beide laufen lassen'],
        ['x', 'Abbrechen']
      ]
    );
    if (!Z || v == null || v === 'x') return;
    if (v === 'weg') {
      if (beim && !TR[t]) {
        Z.act = o.id;
        wechsel(e.id);
        H.renderAll();
        return;
      }
      Z.act = o.id;
      const b = JSON.stringify(o.days),
        f = o.fin || null;
      if (d.k && !d.x) atCust(d);
      if (d.k) delete d.ea;
      finish(o, k, d.k ? d.x : nowT());
      Z.act = e.id;
      hold = false;
      stamp(q, t, null, true);
      if (undo && undo.id === e.id) undo.mehr = { id: o.id, days: b, fin: f };
    } else {
      hold = false;
      stamp(q, t, null, true);
    }
    H.renderAll();
  }
  function stamp(q, t, at, frei) {
    const e = act();
    if (!e || hold) return;
    if (q === 'kd') return kunde(e.id);
    if (q === 'out') return H.view('out');
    if (q === 'new' && !frei) {
      const o = aktiv().find(o => o !== e && cur(o));
      if (o) {
        doppelt(o, e, q, t);
        return;
      }
    }
    if (kdOk(e) && (q === 'new' || q === 'go') && t !== 'ab') return zuMsg();
    const b = JSON.stringify(e.days);
    undoFin = e.fin || null;
    let k = cur(e),
      d = k && e.days[k],
      m = '';
    if (q === 'new') {
      delete e.fin;
      k = begin(e, t);
      d = e.days[k];
      m = TR[t] ? TR[t] + ': Start ' + d.s : 'Arbeitstag: Ankunft beim Kunden ' + d.k + (d.fz != null ? ', Start ' + d.s : '');
    } else if (!d) return;
    // Wechsel bei laufendem Eintrag: beenden und den nächsten beginnen
    else if (q === 'go') {
      delete e.fin;
      const n = nowT();
      if (d.k && !d.x) atCust(d);
      // Direkter Wechsel: Die An- oder Abreise ist selbst die Fahrt, dazwischen kommt keine weitere Fahrzeit
      if (d.k) delete d.ea;
      m = finish(e, k, d.k ? d.x : n);
      const z = e.days[begin(e, t)];
      if (z.k) {
        delete z.fa;
        z.s = z.k;
      }
      m = (m ? m + ' ' : '') + (TR[t] ? TR[t] + ': Start ' + z.s : 'Arbeitstag: Ankunft beim Kunden ' + z.k);
    } else if (q === 'k') {
      d.k = nowT();
      if (!d.s) d.s = d.k;
      m = 'Ankunft beim Kunden ' + d.k;
    } else if (q === 'x') {
      atCust(d);
      const z = d.x;
      m = 'Fertig beim Kunden ' + z;
      const n = finish(e, k, z);
      recalc(e);
      if (n) m = n;
      else if (d.fz != null) m += ', Ende ' + d.e;
    } else if (q === 'e') {
      const z = at || nowT();
      m = finish(e, k, z) || (TR[d.t] || 'Arbeitstag') + ': Ende ' + z;
      if (d.t === 'ab') sign(e);
      recalc(e);
    }
    if (e.fin) m += (/\.$/.test(m) ? '' : '.') + ' Arbeitsnachweis gestempelt.';
    zoneMerken(e, b);
    kind = null;
    if ((q === 'k' || ((q === 'new' || q === 'go') && !TR[t])) && scDue(e)) scAuf = e.id;
    save();
    render();
    said(
      m + (/\.$/.test(m) ? '' : '.'),
      e,
      b,
      !at && q !== 'go' && !/Mitternacht/.test(m) && e.days[k] && { k, f: q === 'new' ? (TR[t] ? 's' : 'k') : q }
    );
    if (q === 'k' || ((q === 'new' || q === 'go') && !TR[t])) {
      const u = undo;
      H.ankunft(e.id).then(x => {
        const s = $('zStampMsg').querySelector('span');
        if (x && Z && undo === u && s) s.append(' ' + x);
      });
    }
  }
  // Direkt zur nächsten Anlage im selben Auftrag: hier „Fertig“, dort „Ankunft“, ohne Fahrzeit dazwischen
  function wechsel(id) {
    const e = act(),
      o = ein(id),
      k = e && cur(e),
      d = k && e.days[k];
    if (!d || !o || hold) return;
    if (kdOk(o)) {
      $('zStampMsg').textContent = 'An der anderen Anlage hat der Kunde schon unterschrieben. Dort sind die Zeiten gesperrt.';
      return;
    }
    const b = JSON.stringify(e.days),
      bo = JSON.stringify(o.days),
      f = e.fin || null,
      p = !!+d.p;
    atCust(d);
    if (!p) delete d.aq;
    delete d.ea;
    const n = finish(e, k, d.x);
    undoFin = o.fin || null;
    delete o.fin;
    const z = o.days[begin(o, 'w')];
    delete z.fa;
    z.s = z.k;
    Z.act = o.id;
    kind = null;
    if (scDue(o)) scAuf = o.id;
    save();
    render();
    said('Gewechselt um ' + z.k + '.' + (n ? ' ' + n : '') + (p ? '' : ' Pause bei der ersten Anlage bei Bedarf unten eintragen.'), o, bo);
    undo.mehr = { id: e.id, days: b, fin: f };
  }
  // Tagesart ist jederzeit frei wählbar. Jede Art bekommt ihre eigene Zeile im Arbeitsnachweis.
  function setKind(t) {
    const e = act();
    if (!e) return;
    if (kdOk(e) && t !== 'ab') return zuMsg();
    const k = cur(e),
      d = k && e.days[k];
    $('zStampMsg').textContent = '';
    if (d && TR[d.t] && TR[t] && d.t !== t) {
      if (hold) return;
      const b = JSON.stringify(e.days);
      undoFin = e.fin || null;
      d.t = t;
      kind = null;
      save();
      render();
      said('In ' + TR[t] + ' geändert.', e, b);
      return;
    }
    if (d && t === 'an' && !TR[d.t]) {
      kind = null;
      renderStamp();
      $('zStampMsg').textContent = 'Der Arbeitstag läuft noch. Beende ihn zuerst.';
      return;
    }
    kind = t;
    renderStamp();
  }
  // Fahrzeit eintragen, auch nachträglich: ergänzt alle Tage ohne Fahrzeit und den heutigen, frühere Tage bleiben
  function setFz(v) {
    const e = act();
    if (!e) return;
    if (kdOk(e)) return zuMsg();
    v = v === '' ? null : Math.round(+v);
    if (v != null && !(v >= 0 && v <= 600)) {
      render();
      return;
    }
    e.fz = v;
    let n = 0;
    if (v != null) {
      for (const [k, d] of daysOf(e))
        if (d.k && (d.fa || d.ea) && (d.fz == null || d.live || dk(k) === ymd(new Date()))) {
          d.fz = v;
          n++;
        }
      if (n) {
        recalc(e);
        if (e.fin) sign(e);
      }
    }
    save();
    render();
    if (n) $('zStampMsg').textContent = 'Fahrzeit ' + v + ' min eingetragen, Start, Ende und Reisezeit berechnet.';
  }
  function setPause(m) {
    const e = act(),
      k = e && askKey(e),
      d = k && e.days[k];
    if (!d || fest(e, k)) return;
    m = Math.round(+m);
    if (!(m >= 0 && m <= 600)) return;
    d.p = m;
    d.pz = true;
    delete d.aq;
    if (e.fin) sign(e);
    save();
    render();
    $('zStampMsg').textContent = m ? 'Pause ' + m + ' min eingetragen.' : 'Keine Pause eingetragen.';
  }
  function pauseEnd(d) {
    d.p = (+d.p || 0) + Math.max(0, Math.round((Date.now() - d.ps) / 60000));
    delete d.ps;
  }
  function pause() {
    const e = act(),
      k = e && cur(e),
      d = k && e.days[k];
    if (!d) return;
    if (d.ps) pauseEnd(d);
    else d.ps = Date.now();
    save();
    render();
  }
  // Fahrzeit vom letzten Einsatz beim selben Kunden am selben Ort
  const fzVor = e => {
    const a = src(e),
      q = Z.list.find(o => o !== e && o.fz != null && src(o).firma && src(o).firma === a.firma && src(o).stadt === a.stadt);
    return q ? +q.fz : null;
  };
  const LBL = { s: 'Start', k: 'Ankunft', x: 'Fertig', e: 'Ende' };
  let kind = null;
  // Vorauswahl: nach Anreise und Arbeitstag folgt automatisch der nächste Arbeitstag
  const kindNow = (e, d) => {
    if (kind) return kind;
    if (d) return TR[d.t] ? d.t : 'w';
    if (kdOk(e)) return 'ab';
    const l = daysOf(e).pop();
    return !l || l[1].t === 'ab' ? 'an' : 'w';
  };

  // ---------- Anzeige ----------
  function render() {
    if (!H || !Z) return;
    renderCard();
    renderStamp();
    renderLand();
    renderSafe();
    renderDays();
    renderMonth();
  }
  function options(sel, empty) {
    return (
      (empty ? `<option value="">${esc(empty)}</option>` : '') +
      aktiv()
        .map(e => `<option value="${esc(e.id)}"${e.id === sel ? ' selected' : ''}>${esc(e.name)}</option>`)
        .join('')
    );
  }
  function renderCard() {
    const e = rep(),
      S = H.S();
    $('zSel').innerHTML = options(S.eid, 'Keiner');
    $('zSelWrap').hidden = !aktiv().length;
    $('zMapWrap').hidden = !e;
    $('zMsg').textContent = '';
    $('zFiles').innerHTML = [
      ['Arbeitsnachweis XFDF', e && e.file && e.href ? e.file : ''],
      ['Arbeitsnachweis PDF', (e && e.pdf) || ''],
      [S.job.kind === 'wartung' ? 'Checkliste' : S.job.kind === 'bereit' ? 'Formular' : 'Word-Bericht', S.tplName || '']
    ]
      .filter((_, i) => S.job.kind !== 'bereit' || i === 2)
      .map(([n, v]) => `<li class="${v ? 'on' : ''}"><b>${n}</b><span>${esc(v || 'fehlt noch')}</span></li>`)
      .join('');
    if (!e) {
      $('zMap').innerHTML = '';
      return;
    }
    const v = src(e),
      pts = S.points.filter(usable);
    $('zMap').innerHTML =
      Object.keys(SRC)
        .filter(k => v[k] && (isW() || !/^(projanl|bez|monat|ortdatum)$/.test(k)))
        .map(k => {
          const t = pts.filter(p => srcFor(p) === k);
          return `<li><div><span class="mut">${esc(SRC[k])}</span><b>${esc(v[k])}</b></div>${pts.length ? `<select data-src="${k}" aria-label="Feld im Bericht für ${esc(SRC[k])}"><option value="">nicht übernehmen</option>${pts.map(p => `<option value="${esc(nl(p.label))}"${p === t[0] ? ' selected' : ''}>→ ${esc(p.label)}</option>`).join('')}</select>` : ''}</li>`;
        })
        .join('') +
      (v.grund
        ? ''
        : '<li><span class="mut">Kein Servicegrund in der Datei. Er wird aus dem Feld „Arbeitsbeschreibung“ gelesen, sobald dort mehr als die SNO-Nummer steht.</span></li>');
  }
  // Tageslinie: ein Impuls je Stempel – wie im App-Symbol
  function trace(on) {
    const N = on.length,
      X = on.map((_, i) => (N === 2 ? (i ? 273 : 91) : 44 + 92 * i)),
      n = on.lastIndexOf(true);
    let p = 'M0 40';
    X.forEach((x, i) => {
      p += on[i] ? ` L${x - 12} 40 Q${x - 5} 40 ${x} 8 Q${x + 5} 40 ${x + 12} 40` : ` L${x} 40`;
    });
    p += ' L364 40';
    return `<svg viewBox="0 0 364 48" class="trace" aria-hidden="true"><path d="${p}" class="t0"/><path d="${p}" class="t1" style="clip-path:inset(0 ${n < 0 ? 100 : n === N - 1 ? 0 : Math.round((1 - (X[n] + 14) / 364) * 100)}% 0 0)"/></svg>`;
  }
  function status(d) {
    const c = calc(d),
      tr = TR[d.t],
      run = t => hm(Math.max(0, (mins(nowRaw()) - mins(t) + 1440) % 1440));
    if (d.e && tr) return tr + ' beendet, Reisezeit ' + hm(c.rz) + ' h';
    if (tr) return tr + ' seit ' + run(d.s) + ' h';
    if (d.e) return 'Arbeitszeit ' + hm(c.az) + ' h, Reisezeit ' + hm(c.rz) + ' h';
    if (d.ps) return 'Pause seit ' + hm((Date.now() - d.ps) / 60000) + ' h';
    if (d.aq) return 'Pause angeben';
    if (d.x) return 'Rückweg seit ' + run(d.x) + ' h';
    if (d.k) return 'Beim Kunden seit ' + run(d.k) + ' h';
    return 'Unterwegs seit ' + run(d.s) + ' h';
  }
  function renderHead() {
    const b = $('hStat'),
      e = act(),
      k = e && cur(e),
      d = k && e.days[k];
    b.hidden = !e;
    if (!e) return;
    b.classList.toggle('live', !!d);
    // Am Handy reicht neben dem Seitentitel die Zeit, das Wort davor steht nur bei genug Platz
    {
      const t = d ? status(d).replace('Beim Kunden', 'Kunde').replace(' seit', '').replace(/ h$/, '') : 'Stempeln',
        m = /^(.*) (\d+:\d\d)$/.exec(t);
      b.lastElementChild.innerHTML = m ? `<span class="hsW">${esc(TX(m[1]))} </span>${m[2]}` : esc(t);
      b.setAttribute('aria-label', TX(t));
    }
  }
  // Jeder Einsatz hat seine eigene Uhr. Reiter: Einsätze des geöffneten Auftrags und alle, bei denen gerade eine Uhr läuft
  function renderTabs() {
    const ids = H.tripEins(),
      L = aktiv()
        .filter(e => ids.includes(e.id) || cur(e) || e.id === Z.act)
        .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)),
      b = $('zTabs');
    b.hidden = L.length < 2;
    $('zAct').hidden = L.length > 1 && aktiv().length === L.length;
    $('zDel').hidden = !act();
    b.innerHTML = b.hidden
      ? ''
      : L.map(e => {
          const k = cur(e),
            n = Object.keys(e.days).length;
          return `<button class="doc" data-a="${esc(e.id)}" aria-pressed="${e.id === Z.act}"><b>${esc(e.nr || e.name)}</b><i class="${k ? 'live' : ''}"></i><span>${esc(k ? status(e.days[k]) : (src(e).firma || e.name) + (n ? ', ' + n + (n === 1 ? ' Eintrag' : ' Einträge') : ''))}</span></button>`;
        }).join('');
  }
  function renderStamp() {
    renderHead();
    const e = act();
    {
      const k = e && cur(e),
        d = k && e.days[k];
      $('zErin').hidden = !(d && d.k && !d.x && !TR[d.t] && !d.ek && Date.now() - new Date(dk(k) + 'T' + d.k + ':00').getTime() < 288e5);
    }
    $('zAct').innerHTML = options(Z.act, 'Arbeitsnachweis wählen');
    renderTabs();
    $('zClock').textContent = nowRaw();
    $('zClock').classList.remove('uhr');
    const dn = $('zDay');
    $('zTrace').innerHTML = '';
    $('zMarks').innerHTML = '';
    for (const i of ['zPause', 'zKind', 'zAsk', 'zFzW']) $(i).hidden = true;
    $('zWe').innerHTML = '';
    if (!e) {
      dn.textContent = 'Lade zuerst unter „Heute“ den Arbeitsnachweis oder lege unten einen Eintrag ohne Datei an.';
      $('zBtns').innerHTML = '';
      return;
    }
    const k = cur(e),
      d = k && e.days[k],
      kd = kindNow(e, d),
      L0 = !d && !kind && daysOf(e).pop(),
      heut = L0 && dk(L0[0]) === ymd(new Date()) ? L0[1] : null,
      own = d ? (TR[d.t] ? d.t : 'w') : heut && !askKey(e) ? (TR[heut.t] ? heut.t : 'w') : kd,
      fertig = !d && !kind && !askKey(e) && !!e.fin && !!L0 && L0[1].t === 'ab',
      sw = !!d && kd !== own,
      sd = d || (askKey(e) ? e.days[askKey(e)] : heut),
      tr = TL[askKey(e) && !d ? 'w' : own],
      marks = tr
        ? [
            ['s', tr[0]],
            ['e', tr[1]]
          ]
        : STEPS.map(([q]) => [q, LBL[q]]),
      ask = askKey(e),
      open = noFz(e),
      fz = e.fz != null ? +e.fz : null;
    $('zKind').hidden = false;
    $('zKind').innerHTML = [
      ['an', 'Anreise', 'zum Ort'],
      ['w', 'Arbeitstag', 'beim Kunden'],
      ['ab', 'Abreise', 'vom Ort']
    ]
      .map(
        ([v, n, x]) =>
          `<button data-k="${v}" aria-pressed="${v === kd && !fertig}"${kdOk(e) && v !== 'ab' ? ' disabled' : ''}>${n}<small>${x}</small></button>`
      )
      .join('');
    $('zTrace').innerHTML = trace(marks.map(([q]) => !!(sd && sd[q])));
    $('zMarks').style.gridTemplateColumns = `repeat(${marks.length},1fr)`;
    $('zMarks').innerHTML = marks
      .map(
        ([q, l]) => `<button data-m="${q}" class="${sd && sd[q] ? 'on' : ''}"><b>${esc((sd && sd[q]) || '–')}</b><span>${l}</span></button>`
      )
      .join('');
    $('zAsk').hidden = !ask;
    if (ask) {
      const q = e.days[ask],
        w = mins(q.x) - mins(q.k),
        m = w > 570 ? 45 : w > 360 ? 30 : 0;
      $('zAskT').textContent = m ? 'Bei ' + hm(w) + ' h beim Kunden sind mindestens ' + m + ' min vorgeschrieben.' : '';
      for (const b of $('zAsk').querySelectorAll('[data-p]')) b.className = b.dataset.p === String(m) ? 'pri' : '';
    }
    $('zFzW').hidden = (kd !== 'w' && !open) || kdOk(e) || (fertig && !open);
    {
      const v = fz == null ? fzVor(e) : null,
        z = !$('zFzW').hidden && fz == null;
      $('zFzV').hidden = !z;
      $('zFzV').innerHTML = z
        ? (v != null ? `<button class="sm" data-v="${v}">Wie letztes Mal: ${v} min</button>` : '') +
          [0, 15, 30, 45, 60]
            .filter(n => n !== v)
            .slice(0, v != null ? 4 : 5)
            .map(n => `<button class="sm" data-v="${n}">${n ? n + ' min' : 'keine'}</button>`)
            .join('')
        : '';
    }
    $('zFzL').textContent = open ? 'Fahrzeit fehlt noch, jetzt oder später eintragen' : 'Fahrzeit zum Kunden (einfach)';
    if (document.activeElement !== $('zFz')) $('zFz').value = fz == null ? '' : fz;
    const B = (t, q, x = '', c = ' class="pri"') => `<button${c} data-q="${q}"${x}>${t}</button>`,
      go = ` data-t="${kd}"`;
    $('zBtns').innerHTML = ask
      ? ''
      : fertig
        ? e.pdf && !kdOk(e)
          ? B('Kunde unterschreiben lassen', 'kd')
          : B('Weiter zum Abschluss', 'out')
        : !d
          ? B(kd === 'an' ? 'Anreise starten' : kd === 'ab' ? 'Abreise starten' : 'Beim Kunden angekommen', 'new', go)
          : sw
            ? B(kd === 'ab' ? 'Abreise starten' : 'Beim Kunden angekommen', 'go', go)
            : tr
              ? B(own === 'an' ? 'Anreise beenden' : 'Abreise beenden', 'e')
              : !d.k
                ? B('Ankunft beim Kunden', 'k')
                : !d.x
                  ? B('Fertig beim Kunden', 'x')
                  : B('Jetzt zurück', 'e');
    if (hold) setHold(true);
    $('zPause').hidden = !(d && d.k && !d.x) || sw || !!ask;
    $('zPause').textContent = d && d.ps ? 'Pause beenden' : 'Pause';
    $('zPause').setAttribute('aria-pressed', !!(d && d.ps));
    {
      const W =
        d && d.k && !d.x && !tr && !sw
          ? H.neben()
              .map(ein)
              .filter(o => o && o !== e && !o.arch && !cur(o))
          : [];
      $('zWe').innerHTML = W.map(
        o =>
          `<button data-w="${esc(o.id)}">Weiter bei ${esc([src(o).anlage ? 'Anlage ' + src(o).anlage : o.nr, src(o).firma !== src(e).firma ? src(o).firma : ''].filter(Boolean).join(', '))}</button>`
      ).join('');
    }
    const l = !d && daysOf(e).pop();
    if (d) {
      const t0 = d.ps ? null : mins(d.x || d.k || d.s),
        r = d.ps ? (Date.now() - d.ps) / 60000 : (mins(nowRaw()) - t0 + 1440) % 1440;
      $('zClock').textContent = hm(r) + ' h';
      $('zClock').classList.add('uhr');
    }
    dn.textContent = ask
      ? 'Pause angeben'
      : d
        ? (dk(k) === ymd(new Date()) ? '' : deD(k) + ': ') +
          (d.ps
            ? 'Pause läuft'
            : TR[d.t]
              ? TR[d.t] + ' seit ' + d.s + ' Uhr'
              : d.x
                ? 'Rückweg seit ' + d.x + ' Uhr'
                : d.k
                  ? 'Beim Kunden seit ' + d.k + ' Uhr'
                  : 'Unterwegs seit ' + d.s + ' Uhr') +
          (+d.p ? ', Pause ' + d.p + ' min' : '')
        : fertig
          ? 'Einsatz beendet, ' + deD(l[0]).slice(0, 6)
          : l
            ? (heut ? 'Heute ' : 'Zuletzt ' + deD(l[0]).slice(0, 6) + ' ') +
              (TR[l[1].t] || (isTravel(l[1]) ? 'Reisetag' : 'Arbeitstag')) +
              ', ' +
              hm(isTravel(l[1]) ? calc(l[1]).rz : calc(l[1]).az) +
              '\u00a0h'
            : 'Noch nicht gestempelt';
    kurz();
  }
  const tags = (k, d) => {
    const w = noon(k).getDay(),
      t = [];
    if (w === 6) t.push('Samstag');
    if (w === 0) t.push('Sonntag');
    const h = holiday(k, d);
    if (h) t.push(h);
    if (isTravel(d)) t.push(TR[d.t] || 'Reisetag');
    return t;
  };
  // Reise hell, Arbeit dunkel, von 0 bis 24 Uhr. Wann die Pause war, weiß die App nicht, deshalb steht sie nur als Zahl da
  function balken(d) {
    const m = t => (/^\d\d?:\d\d$/.test(t || '') ? mins(t) : null),
      P = [m(d.s), m(d.k), m(d.x), m(d.e)],
      o = [],
      s = (a, b, c) => {
        if (a == null || b == null || a === b) return;
        const w = b < a ? 1440 : b;
        o.push(`<i class="${c}" style="left:${((a / 1440) * 100).toFixed(2)}%;width:${(((w - a) / 1440) * 100).toFixed(2)}%"></i>`);
      };
    if (P[1] == null && P[2] == null) s(P[0], P[3], calc(d).az ? 'a' : 'r');
    else {
      s(P[0], P[1], 'r');
      s(P[1] ?? P[0], P[2] ?? P[3], 'a');
      if (P[2] != null) s(P[2], P[3], 'r');
    }
    return o.length ? `<span class="tb" aria-hidden="true">${o.join('')}</span>` : '';
  }
  let zBear = false,
    scGel = false;
  function dayRow(e, k, d, showE) {
    const c = calc(d);
    const lu = luecken(e).find(x => x[0] === k),
      offenT = lu && !cur(e);
    const weg = !showE && zBear && !fest(e, k) && !kdOk(e);
    return `<li${weg ? ' class="mx"' : ''}><button data-e="${esc(e.id)}" data-d="${k}"><span class="wd">${WD[noon(k).getDay()]}<b>${+k.slice(8, 10)}.${+k.slice(5, 7)}.</b></span><span class="tm">${!d.k && !d.x ? esc((d.s || '–') + ' bis ' + (d.e || 'offen')) : [d.s, d.k, d.x, d.e].map(x => `<u>${esc(x || '–')}</u>`).join('')}${+d.p ? ` <span class="mut">Pause ${esc(d.p)}</span>` : ''}${tags(
      k,
      d
    )
      .map(t => `<i class="tag">${esc(t)}</i>`)
      .join(
        ''
      )}${showE ? `<span class="mut">${esc(e.name)}</span>` : ''}${d.n ? `<span class="mut">${esc(d.n)}</span>` : ''}${fest(e, k) ? '<i class="tag">gesperrt</i>' : ''}${offenT ? `<b class="fehlE">${esc(lu[1])}, antippen und ergänzen</b>` : ''}${balken(d)}</span><span class="hr${c.az > 600 ? ' over' : ''}"><b>${hm(c.az)}</b><span class="mut">R ${hm(c.rz)}</span></span></button>${weg ? `<button class="x" data-zw="${k}" aria-label="${deD(dk(k))} löschen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5"/></svg></button>` : ''}</li>`;
  }
  function renderLand() {
    const e = act(),
      b = $('zLand');
    b.hidden = !e;
    if (!e) {
      b.innerHTML = '';
      return;
    }
    const l = landOf(e);
    if (l && !e.askLand) {
      b.innerHTML = `<span>${esc(landName(l.n) || l.n)}${l.auto ? ' (aus dem Ort ergänzt)' : ''} · <b>${l.in ? 'Inland' : 'Ausland'}</b></span><button class="ghost sm" data-l="ask">Ändern</button>`;
      b.className = 'zl';
      return;
    }
    b.className = 'zl ask';
    b.innerHTML = `<span><b>${l ? 'Wo ist der Einsatz?' : 'In der Einsatzdatei steht kein Land. Wo ist der Einsatz?'}</b></span><input id="zLn" placeholder="Land (optional)" aria-label="Land" value="${esc((l && l.n) || '')}"><button data-l="in">Inland</button><button data-l="out">Ausland</button>`;
  }
  // Zu kurze Ruhezeit und zu lange Tage, über alle Einsätze hinweg. Nur Hinweise, Grenzen einstellbar
  // § 4 Arbeitszeitgesetz: über 6 Stunden 30 Minuten, über 9 Stunden 45 Minuten
  const pauseMin = az => (az > 540 ? 45 : az > 360 ? 30 : 0);
  function ruhe(e) {
    const o = H.azh ? H.azh() : {};
    if (!o.a || !e) return [];
    const T = new Map();
    for (const q of Z.list)
      for (const [k, d] of daysOf(q)) {
        const a = [d.s, d.k, d.x, d.e].map(mins).filter(v => v != null);
        if (a.length < 2) continue;
        const t = dk(k),
          x = T.get(t) || { a: 1e9, b: -1, z: 0, w: 0, e: new Set() };
        x.w += calc(d).az;
        x.a = Math.min(x.a, ...a);
        x.b = Math.max(x.b, ...a);
        x.z += calc(d).az + (o.m ? calc(d).rz : 0);
        x.n = (x.n || 0) + (d.k && d.x ? 1 : 0);
        x.p = (x.p || 0) + (+d.p || 0);
        x.q = x.q || !!d.aq;
        x.e.add(q.id);
        T.set(t, x);
      }
    const L = [...T].sort((p, q) => (p[0] < q[0] ? -1 : 1)),
      w = [],
      n = k => Math.round(noon(k).getTime() / 864e5);
    L.forEach(([k, x], i) => {
      if (x.e.has(e.id) && x.z > o.t * 60 && o.t !== 10)
        w.push(deD(k) + ': ' + hm(x.z) + (o.m ? ' h Arbeits- und Reisezeit, mehr als ' : ' h Arbeitszeit, mehr als ') + String(o.t).replace('.', ',') + ' Stunden');
      {
        const m = x.n === 1 && !x.q ? pauseMin(x.w) : 0;
        if (x.e.has(e.id) && m > x.p)
          w.push(
            deD(k) +
              ': ' +
              hm(x.w) +
              ' h Arbeit ' +
              (x.p ? 'mit ' + x.p + ' min' : 'ohne') +
              ' Pause, vorgeschrieben sind mindestens ' +
              m +
              ' min'
          );
      }
      if (!i) return;
      const [v, y] = L[i - 1];
      if (n(k) - n(v) !== 1 || !(x.e.has(e.id) || y.e.has(e.id))) return;
      if (y.b >= 1439 && x.a <= 1) return;
      const r = x.a + 1440 - y.b;
      if (r < o.r * 60)
        w.push(
          'Vom ' +
            deD(v).slice(0, 6) +
            ' auf den ' +
            deD(k).slice(0, 6) +
            ' nur ' +
            hm(r) +
            ' h Ruhezeit, mindestens ' +
            String(o.r).replace('.', ',') +
            ' Stunden'
        );
    });
    return w;
  }
  // Feiertage, die am Einsatzort anders sind als in NRW, und fehlende Ersatzruhetage
  function sonderTage(e, ds) {
    const w = [],
      l = landOf(e),
      T = window.IMSTage;
    if (l && l.in) {
      const a = T.anders((e.fields || {}).ANLPLZORT, ds.map(([k]) => dk(k)));
      if (a)
        for (const [k, n, da] of a.L) {
          if (da && ds.some(([q, d]) => dk(q) === k && d.f)) continue;
          w.push(da ? deD(k).slice(0, 6) + ' ist in ' + a.land + ' Feiertag (' + n + '). Hake am Tag „Feiertag im Einsatzland“ an, falls er bei euch zählt.' : deD(k).slice(0, 6) + ' ist in ' + a.land + ' kein Feiertag, in NRW schon (' + n + ').');
        }
    }
    if ((H.azh ? H.azh() : {}).a) {
      const A = new Map(),
        S1 = new Set(),
        frei = k => !!holiday(k);
      for (const q of Z.list)
        for (const [k, d] of daysOf(q)) {
          const c = calc(d),
            t = dk(k);
          if (!(c.az || c.rz)) continue;
          A.set(t, true);
          if (c.az && (noon(k).getDay() === 0 || holiday(k, d))) S1.add(t);
        }
      for (const [v, b] of H.geplant ? H.geplant() : []) for (let k = v, i = 0; k <= b && i < 400; k = addDay(k, 1), i++) A.set(k, true);
      const M = new Set(ds.map(([k]) => dk(k)));
      for (const x of T.ersatz(A, S1, frei))
        if (!x.r && M.has(x.k) && x.bis >= ymd(new Date())) w.push('Für ' + (x.so ? 'Sonntag, ' : 'den Feiertag ') + deD(x.k).slice(0, 6) + ' fehlt ein freier Tag bis ' + deD(x.bis) + '. Bis dahin ist jeder Werktag belegt oder verplant.');
    }
    return w;
  }
  function renderDays() {
    const e = act();
    $('zSheet').hidden = !e;
    if (!e) return;
    const ds = daysOf(e);
    let a = 0,
      r = 0;
    for (const [, d] of ds) {
      const c = calc(d);
      a += c.az;
      r += c.rz;
    }
    $('zSum').textContent = ds.length
      ? (n => n + (n === 1 ? ' Tag' : ' Tage'))(new Set(ds.map(x => dk(x[0]))).size) +
        ', Arbeitszeit ' +
        hm(a) +
        ' h, Reisezeit ' +
        hm(r) +
        ' h'
      : 'Noch keine Tage erfasst.';
    $('zDays').innerHTML = ds.map(([k, d]) => dayRow(e, k, d)).join('');
    if (scDue(e)) $('zSum').textContent += ', Sicherheitscheck offen';
    renderFin(e);
    const w = [],
      ov = overlap(e);
    if (ds.length > ROWS)
      w.push('Das Formular hat nur ' + ROWS + ' Zeilen. Die übrigen ' + (ds.length - ROWS) + ' Einträge fehlen im Arbeitsnachweis.');
    {
      const r = ruhe(e);
      if (r.length) w.push(r.slice(0, 4).join('. ') + '.');
    }
    for (const [k, d] of ds) {
      const z = zoneWeg(d);
      if (z) w.push(deD(k).slice(0, 6) + ' ' + 'Zeitverschiebung ' + (z[0] > 0 ? '+' : '−') + hm(Math.abs(z[0])) + ' h: Im Nachweis stehen ' + hm(z[1]) + ' h Reise, wirklich unterwegs warst du ' + hm(z[2]) + ' h.');
    }
    w.push(...sonderTage(e, ds));
    if (ds.some(([, d]) => calc(d).az > 600))
      w.push('Rot markierte Tage haben mehr als 10 Stunden Arbeitszeit, auch das PDF färbt sie rot.');
    if (ov.length)
      w.push(
        'Zeilen überschneiden sich am ' +
          ov.join(' ') +
          ' Die Reisezeit zählt dort doppelt. Tippe den Arbeitstag an und setze die Fahrzeit auf 0, falls die Anreise die Fahrt schon enthält.'
      );
    {
      const l = luecken(e),
        q = doppelZeit(e);
      if (l.length) w.unshift('Unvollständig: ' + l.map(([k, t]) => deD(k).slice(0, 6) + ' ' + t).join(', ') + '.');
      if (q.length) w.unshift('Doppelte Zeit am ' + q.slice(0, 4).join(', ') + '.');
    }
    $('zWarn').textContent = w.join(' ');
    $('zAlle').hidden = !zBear || ds.length < 2 || kdOk(e);
    $('zBea').hidden = !ds.length || kdOk(e);
    $('zBea').textContent = zBear ? 'Fertig' : 'Bearbeiten';
    $('zBea').setAttribute('aria-pressed', zBear);
    $('zX').disabled = !ds.length || !Object.keys(e.fields).length;
    $('zX').className = e.fin ? 'pri' : '';
    $('zHow').textContent = !Object.keys(e.fields).length
      ? 'Für den Arbeitsnachweis fehlt die XFDF-Datei. Lade sie unter „Heute“.'
      : e.pdf
        ? ''
        : 'Damit auch die PDF gespeichert wird, lade zusätzlich die PDF-Datei unter „Heute“.';
  }
  function monthData() {
    const ym = view.getFullYear() + '-' + pad(view.getMonth() + 1),
      all = [];
    for (const e of Z.list) for (const [k, d] of daysOf(e)) if (k.startsWith(ym)) all.push([e, dk(k), d, k]);
    all.sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
    return all;
  }
  const GR = [
    ['Samstage', k => noon(k).getDay() === 6],
    ['Sonntage', k => noon(k).getDay() === 0],
    ['Feiertage', (k, d) => !!holiday(k, d)],
    ['Reisetage', (k, d) => isTravel(d)],
    ['Anreisetage', (k, d) => isTravel(d) && d.t === 'an'],
    ['Abreisetage', (k, d) => isTravel(d) && d.t === 'ab']
  ];
  // Ein Kalendertag zählt einmal; war er teils im Ausland, zählt er als Ausland.
  function landCount(all) {
    const by = {},
      miss = new Set();
    for (const [e, k, d] of all) {
      const l = landOf(e),
        w = l ? (l.in ? 1 : 3) : 2;
      if (!l) miss.add(e);
      const o = by[k] || (by[k] = { w: 0, r: false });
      if (w > o.w) o.w = w;
      if (isTravel(d)) o.r = true;
    }
    const c = { in: { t: 0, r: 0 }, open: { t: 0, r: 0 }, out: { t: 0, r: 0 }, miss: [...miss] };
    for (const k in by) {
      const x = c[by[k].w === 1 ? 'in' : by[k].w === 2 ? 'open' : 'out'];
      x.t++;
      if (by[k].r) x.r++;
    }
    return c;
  }
  function renderMonth() {
    const all = monthData();
    $('zmT').textContent = MON[view.getMonth()] + ' ' + view.getFullYear();
    let a = 0,
      r = 0;
    for (const [, , d] of all) {
      const c = calc(d);
      a += c.az;
      r += c.rz;
    }
    $('zmK').innerHTML =
      `<div><span class="mut">Arbeitszeit</span><b>${hm(a)}</b></div><div><span class="mut">Reisezeit</span><b>${hm(r)}</b></div><div><span class="mut">Tage</span><b>${new Set(all.map(x => x[1])).size}</b></div>`;
    const L = landCount(all),
      lr = (n, x) => `<tr><th>${n}</th><td>${x.t}</td><td>${x.r}</td></tr>`;
    $('zmL').innerHTML =
      '<tr><th></th><td>Einsatztage</td><td>davon Reisetage</td></tr>' +
      lr('Inland', L.in) +
      lr('Ausland', L.out) +
      (L.open.t ? lr('Land offen', L.open) : '');
    $('zmA').innerHTML = L.miss
      .map(
        e =>
          `<div class="note"><span>Land fehlt: ${esc(e.name)}</span><span class="row"><button data-e="${esc(e.id)}" data-l="in">Inland</button><button data-e="${esc(e.id)}" data-l="out">Ausland</button></span></div>`
      )
      .join('');
    {
      const y = view.getFullYear(),
        m = view.getMonth(),
        n = new Date(y, m + 1, 0).getDate(),
        v = (new Date(y, m, 1).getDay() + 6) % 7,
        by = {};
      for (const x of all) (by[x[1]] || (by[x[1]] = [])).push(x);
      let c = '';
      for (const w of ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']) c += `<b>${w}</b>`;
      c += '<span></span>'.repeat(v);
      for (let i = 1; i <= n; i++) {
        const k = y + '-' + pad(m + 1) + '-' + pad(i),
          L = by[k] || [],
          f = holiday(k, (L[0] || [])[2]),
          w = noon(k).getDay();
        let q = 0,
          tr = false;
        for (const [, , d] of L) {
          const z = calc(d);
          q += z.az + z.rz;
          tr = tr || isTravel(d);
        }
        const l = L.length && landOf(L[0][0]);
        c += `<button class="${f ? 'ft ' : ''}${w === 0 || w === 6 ? 'we ' : ''}${k === ymd(new Date()) ? 'hh ' : ''}${L.length ? (tr ? 'r' : 'a') : ''}"${L.length ? ` data-e="${esc(L[0][0].id)}" data-d="${L[0][3]}"` : ' disabled'} title="${esc([deD(k), f, ...L.map(x => x[0].name)].filter(Boolean).join(', '))}"><i>${i}</i>${L.length ? `<strong>${hm(q)}</strong><small>${tr ? 'Reise' : 'Arbeit'}${l && !l.in ? ', Ausland' : ''}</small>` : f ? `<small>${esc(f).replace('Weihnachtstag', 'Weihnachts\u00adtag')}</small>` : ''}</button>`;
      }
      $('zmCal').innerHTML = c;
    }
    $('zmG').innerHTML = GR.map(([n, t]) => {
      const m = all.filter(([, k, d]) => t(k, d)),
        ks = [...new Set(m.map(x => x[1]))];
      let q = 0;
      for (const [, , d] of m) {
        const c = calc(d);
        q += c.az + c.rz;
      }
      return `<li><span><b>${n}</b><span class="mut">${ks.length ? ks.map(k => +k.slice(8) + '.').join(' ') : 'keine'}</span></span><span class="hr"><b>${ks.length}</b><span class="mut">${hm(q)} h</span></span></li>`;
    }).join('');
    $('zmD').innerHTML = all.length
      ? all.map(([e, , d, k]) => dayRow(e, k, d, true)).join('')
      : '<li class="mut" style="padding:10px 0">Keine Einträge in diesem Monat.</li>';
    $('zmC').disabled = !all.length;
  }

  // ---------- Tag bearbeiten ----------
  function openEdit(eid, k) {
    const e = alle(eid);
    if (!e) return;
    const d = (k && e.days[k]) || { s: '', k: '', x: '', e: '', p: 0, n: '' };
    edit = { eid, k };
    const box = $('zEdit'),
      zu = kdOk(e);
    if (k && fest(e, k)) {
      const c = calc(d);
      box.innerHTML = `<div class="card"><h2>${deD(k)}</h2><p>${esc(
        [
          ['Start', d.s],
          ['Ankunft', d.k],
          ['Fertig', d.x],
          ['Ende', d.e]
        ]
          .filter(x => x[1])
          .map(x => x.join(' '))
          .join(', ')
      )}${+d.p ? ', Pause ' + d.p + ' min' : ''}<br>Arbeitszeit ${hm(c.az)} h, Reisezeit ${hm(c.rz)} h</p><p class="note">Gesperrt: ${esc(e.kd.name)} hat diese Zeiten am ${esc(e.kd.d)} um ${esc(e.kd.t)} Uhr unterschrieben.</p><div class="row" style="margin-top:12px"><button class="pri" id="zeC">Schließen</button><button class="ghost" id="zeU">Unterschrift des Kunden löschen</button></div></div>`;
      box.hidden = false;
      $('zeC').onclick = closeEdit;
      $('zeU').onclick = () => aufheben(e);
      box.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const nk = k || ymd(new Date());
    box.innerHTML = `<div class="card"><h2>${k ? 'Tag bearbeiten' : 'Tag nachtragen'}</h2><div class="mut" style="margin-bottom:8px">${esc(e.name)}</div>${zu ? `<p class="note">${ZU}</p>` : ''}
  <label for="zeD">Datum</label><input id="zeD" type="date" value="${dk(nk)}">
  <div class="g2">${STEPS.map(([q, l, s]) => `<div id="zeB_${q}"><label for="ze_${q}">${esc(s)}</label><input id="ze_${q}" type="time" value="${esc(d[q])}"></div>`).join('')}</div>
  <div id="zeB_t"><label for="zeT">Fahrzeit einfach (Minuten), berechnet Start und Ende</label><input id="zeT" type="number" min="0" max="600" inputmode="numeric" value="${d.fz != null ? esc(d.fz) : ''}"></div>
  <div class="g2"><div id="zeB_p"><label for="zeP">Pause (Minuten)</label><input id="zeP" type="number" min="0" max="600" inputmode="numeric" value="${esc(+d.p || 0)}"></div><div><label for="zeN">Notiz</label><input id="zeN" value="${esc(d.n || '')}"></div></div>
  <label for="zeR" style="margin-top:10px">Art des Tages</label><select id="zeR">${[
    ['', 'Arbeitstag'],
    ['an', 'Anreisetag (Zuhause zum Einsatzort)'],
    ['ab', 'Abreisetag (Einsatzort nach Hause)'],
    ['r', 'Reisetag (sonstiger)']
  ]
    .filter(([v]) => !zu || v === 'ab')
    .map(
      ([v, n]) => `<option value="${v}"${v === (isTravel(d) && (d.s || d.k) ? (TR[d.t] ? d.t : 'r') : '') ? ' selected' : ''}>${n}</option>`
    )
    .join('')}</select>
  <label class="chk"><input type="checkbox" id="zeF"${d.f ? ' checked' : ''}><span>Feiertag im Einsatzland<span class="mut">Feiertage in NRW erkennt die App von selbst. Auf andere am Einsatzort weist sie hin.</span></span></label>
  <div class="msg" id="zeM" role="alert"></div>
  <div class="row" style="margin-top:12px"><button class="pri" id="zeS">Speichern</button><button id="zeC">Abbrechen</button>${k ? '<button id="zeX" class="ghost">Löschen</button>' : ''}</div></div>`;
    box.hidden = false;
    const auto = () => isTravel({ s: $('ze_s').value, k: $('ze_k').value, x: $('ze_x').value, e: $('ze_e').value });
    let touched = zu || d.r != null;
    // An- und Abreise haben nur Start und Ende
    const slim = () => {
      const h = !!TR[$('zeR').value];
      for (const q of ['k', 'x', 'p', 't']) $('zeB_' + q).hidden = h;
    };
    slim();
    let fa = !!d.fa || !k,
      ea = !!d.ea || !k;
    const zt = () => {
      const v = $('zeT').value;
      return v === '' || !(+v >= 0 && +v <= 600) ? null : Math.round(+v);
    };
    const drive = () => {
      const f = zt() || 0,
        a = mins($('ze_k').value),
        b = mins($('ze_x').value);
      if (fa && a != null) $('ze_s').value = hhmm(Math.max(0, a - f));
      if (ea && b != null) $('ze_e').value = hhmm((b + f) % 1440);
    };
    $('zeT').onchange = () => {
      fa = ea = true;
      drive();
    };
    if (!k && e.fz != null) $('zeT').value = e.fz;
    for (const [q] of STEPS)
      $('ze_' + q).onchange = () => {
        if (!touched) $('zeR').value = auto() ? 'r' : '';
        if (q === 's') fa = false;
        else if (q === 'e') ea = false;
        else drive();
      };
    $('zeR').onchange = () => {
      touched = true;
      slim();
    };
    $('zeC').onclick = closeEdit;
    if (k)
      $('zeX').onclick = () => {
        const b = $('zeX');
        if (!b.dataset.sure) {
          b.dataset.sure = 1;
          b.textContent = 'Wirklich löschen?';
          return;
        }
        const alt = e.days[k];
        delete e.days[k];
        recalc(e);
        if (e.fin) sign(e);
        save();
        closeEdit();
        render();
        H.widerruf('Zeiteintrag gelöscht', () => {
          if (e.days[k]) return;
          e.days[k] = alt;
          recalc(e);
          if (e.fin) sign(e);
          save();
          render();
        });
      };
    $('zeS').onclick = () => {
      const m = $('zeM'),
        D = $('zeD').value;
      if (box.querySelector('.dtx.bad')) {
        m.textContent = 'Bitte korrigiere die rot markierten Felder. Datum so: 01.01.2027, Uhrzeit so: 19:00';
        return;
      }
      if (!/^\d{4}-\d\d-\d\d$/.test(D)) {
        m.textContent = 'Bitte ein Datum wählen.';
        return;
      }
      const n = {
        s: $('ze_s').value,
        k: $('ze_k').value,
        x: $('ze_x').value,
        e: $('ze_e').value,
        p: Math.max(0, Math.round(+$('zeP').value || 0)),
        n: $('zeN').value.trim()
      };
      const ty = $('zeR').value;
      if (TR[ty]) {
        n.k = '';
        n.x = '';
        n.p = 0;
      }
      if (!n.s && !n.k && !n.x && !n.e) {
        m.textContent = 'Bitte mindestens eine Uhrzeit eintragen.';
        return;
      }
      if (!!n.k !== !!n.x && n.e) {
        m.textContent = 'Start und Ende beim Kunden gehören zusammen.';
        return;
      }
      if (TR[ty]) {
        n.t = ty;
        n.r = true;
      } else if (!!ty !== auto()) n.r = !!ty;
      if ($('zeF').checked) n.f = true;
      if (n.k && n.x) n.pz = true;
      if (n.k && !n.t) {
        const f = zt();
        if (f != null) n.fz = f;
        if (fa || !n.s) {
          n.fa = true;
          n.s = n.s || n.k;
        }
        if (n.x && (ea || !n.e)) {
          n.ea = true;
          n.e = n.e || n.x;
        }
      }
      if (d.live && !n.e) n.live = true;
      if (d.ps && !n.x && !n.e) n.ps = d.ps;
      const r = splitNight(n);
      if (r.b) {
        delete r.b.fa;
        delete r.a.ea;
      }
      if (r.err) {
        m.textContent = r.err;
        return;
      }
      if (k) delete e.days[k];
      e.days[k && dk(k) === D ? k : newKey(e.days, D)] = r.a;
      if (r.b) e.days[newKey(e.days, addDay(D, 1))] = r.b;
      recalc(e);
      if (e.fin || (n.t === 'ab' && n.e)) sign(e);
      save();
      closeEdit();
      render();
      if (r.b) $('zStampMsg').textContent = 'Über Mitternacht, auf zwei Tage aufgeteilt (23:59 / 00:00).';
    };
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function closeEdit() {
    edit = null;
    undo = null;
    $('zStampMsg').textContent = '';
    $('zEdit').hidden = true;
    $('zEdit').innerHTML = '';
  }

  // ---------- Ausgabe ----------
  const baseN = e => H.safeName((e.file || e.name || 'Stundennachweis').replace(/\.xfdf$/i, ''));
  const pdfN = e => (e.href || e.pdf || 'Stundennachweis.pdf').split(/[\\/]/).pop();
  async function files() {
    const e = Z && rep();
    if (!e || !Object.keys(e.days).length || !Object.keys(e.fields).length) return [];
    const o = [{ name: baseN(e) + '.xfdf', data: new TextEncoder().encode(buildXfdf(e)) }];
    if (e.pdf) {
      const b = await H.getB('zp:' + e.id);
      if (b) {
        o.push({ name: pdfN(e), data: b });
        try {
          o.push({ name: baseN(e).replace(/_Daten$/i, '') + ' ' + TX('ausgefüllt') + '.pdf', data: await fillPdf(e, b) });
        } catch (x) {}
      }
    }
    return o;
  }
  // Monatsdatei als Excel: Blatt „Übersicht“ und Blatt „Tage“
  async function xlsx() {
    const all = monthData(),
      L = landCount(all),
      t = MON[view.getMonth()] + ' ' + view.getFullYear();
    let a = 0,
      r = 0;
    for (const [, , d] of all) {
      const c = calc(d);
      a += c.az;
      r += c.rz;
    }
    const h = m => +(m / 60).toFixed(2),
      B = v => ({ b: v });
    const grp = GR.map(([n, f]) => {
      const m = all.filter(([, k, d]) => f(k, d)),
        ks = [...new Set(m.map(x => x[1]))];
      let w = 0,
        q = 0;
      for (const [, , d] of m) {
        const c = calc(d);
        w += c.az;
        q += c.rz;
      }
      return [n, ks.length, h(w), h(q), ks.map(deD).join(', ')];
    });
    const lands = {};
    for (const [e, k, d] of all) {
      const l = landOf(e),
        n = l ? l.n : 'Land offen',
        o = lands[n] || (lands[n] = { i: l ? (l.in ? 'Inland' : 'Ausland') : 'offen', t: new Set(), r: new Set() });
      o.t.add(k);
      if (isTravel(d)) o.r.add(k);
    }
    const over = [
      [B('Arbeitszeit ' + t)],
      [],
      [B('Summe'), B('Tage'), B('Arbeitszeit (h)'), B('Reisezeit (h)')],
      ['Gesamt', new Set(all.map(x => x[1])).size, h(a), h(r)],
      [],
      [B('Inland / Ausland'), B('Einsatztage'), B('davon Reisetage')],
      ['Inland', L.in.t, L.in.r],
      ['Ausland', L.out.t, L.out.r],
      ...(L.open.t ? [['Land offen', L.open.t, L.open.r]] : []),
      [],
      [B('Land'), B('Einsatztage'), B('davon Reisetage'), B('Einordnung')],
      ...Object.entries(lands).map(([n, o]) => [n, o.t.size, o.r.size, o.i]),
      [],
      [B('Besondere Tage'), B('Anzahl'), B('Arbeitszeit (h)'), B('Reisezeit (h)'), B('Datum')],
      ...grp
    ];
    const days = [
      [
        'Datum',
        'Tag',
        'Einsatz',
        'Land',
        'Inland/Ausland',
        'Start Einsatz',
        'Start Kunde',
        'Ende Kunde',
        'Ende Einsatz',
        'Pause (min)',
        'Arbeitszeit (h)',
        'Reisezeit (h)',
        'Reisetag',
        'Besonderheit',
        'Notiz'
      ].map(B),
      ...all.map(([e, k, d]) => {
        const c = calc(d),
          l = landOf(e);
        return [
          deD(k),
          WD[noon(k).getDay()],
          e.name,
          l ? l.n : 'offen',
          l ? (l.in ? 'Inland' : 'Ausland') : 'offen',
          d.s || '',
          d.k || '',
          d.x || '',
          d.e || '',
          +d.p || 0,
          h(c.az),
          h(c.rz),
          isTravel(d) ? TR[d.t] || 'ja' : '',
          tags(k, d)
            .filter(x => !/reisetag$/i.test(x))
            .join(', '),
          d.n || ''
        ];
      })
    ];
    const col = i => String.fromCharCode(65 + i),
      sheet = (rows, w) =>
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>' +
        w.map((x, i) => `<col min="${i + 1}" max="${i + 1}" width="${x}" customWidth="1"/>`).join('') +
        '</cols><sheetData>' +
        rows
          .map(
            (q, i) =>
              `<row r="${i + 1}">` +
              q
                .map((v, j) => {
                  const b = v && typeof v === 'object',
                    x = b ? v.b : v,
                    at = `r="${col(j)}${i + 1}"${b ? ' s="1"' : ''}`;
                  return x === '' || x == null
                    ? ''
                    : typeof x === 'number'
                      ? `<c ${at}><v>${x}</v></c>`
                      : `<c ${at} t="inlineStr"><is><t xml:space="preserve">${xe(TX(x))}</t></is></c>`;
                })
                .join('') +
              '</row>'
          )
          .join('') +
        '</sheetData></worksheet>';
    const z = new JSZip(),
      X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      M = 'http://schemas.openxmlformats.org/',
      ct = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    z.file(
      '[Content_Types].xml',
      X +
        `<Types xmlns="${M}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${ct}worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="${ct}worksheet+xml"/></Types>`
    );
    z.file(
      '_rels/.rels',
      X +
        `<Relationships xmlns="${M}package/2006/relationships"><Relationship Id="rId1" Type="${M}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`
    );
    z.file(
      'xl/workbook.xml',
      X +
        `<workbook xmlns="${M}spreadsheetml/2006/main" xmlns:r="${M}officeDocument/2006/relationships"><sheets><sheet name="Übersicht" sheetId="1" r:id="rId1"/><sheet name="Tage" sheetId="2" r:id="rId2"/></sheets></workbook>`
    );
    z.file(
      'xl/_rels/workbook.xml.rels',
      X +
        `<Relationships xmlns="${M}package/2006/relationships"><Relationship Id="rId1" Type="${M}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${M}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${M}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`
    );
    z.file(
      'xl/styles.xml',
      X +
        `<styleSheet xmlns="${M}spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf fontId="0" xfId="0"/><xf fontId="1" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Standard" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
    );
    z.file('xl/worksheets/sheet1.xml', sheet(over, [30, 14, 17, 16, 60]));
    z.file('xl/worksheets/sheet2.xml', sheet(days, [12, 6, 44, 16, 15, 13, 12, 12, 13, 12, 15, 14, 10, 26, 30]));
    return z.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: ct + 'sheet' });
  }
  const setLand = (e, isIn, n) => {
    e.land = { in: isIn, n: n && !INL.test(n) === !isIn ? n : isIn ? 'Deutschland' : 'Ausland' };
    delete e.askLand;
    save();
    render();
  };

  function showSeg(v) {
    for (const b of $('zSeg').children) b.setAttribute('aria-pressed', b.dataset.s === v);
    $('zPaneE').hidden = v !== 'e';
    $('zPaneM').hidden = v !== 'm';
  }
  function wire() {
    $('zFile').onchange = async ev => {
      const f = [...ev.target.files];
      ev.target.value = '';
      if (!f.length || !Z) return;
      // Alles andere als reine Einsatzdateien erkennt und verteilt die App selbst
      if (H.eingang && (await H.eingang(f))) return;
      const pk = f.filter(x => /\.zip$/i.test(x.name)),
        w = f.filter(x => /\.(docx|dotx)$/i.test(x.name)),
        o = f.filter(x => !w.includes(x) && !pk.includes(x));
      $('zMsg').textContent = 'Lese …';
      if (pk.length) {
        try {
          const t = await H.loadPack(pk[0]);
          $('zMsg').textContent = t;
        } catch (x) {
          $('zMsg').textContent = fehlerText(x);
        }
      }
      if (o.length) await importFiles(o);
      if (w.length) {
        const m = $('zMsg').textContent;
        await H.loadTpl(w[0]);
        const r = autofill();
        $('zMsg').textContent = rep() ? applyMsg({ ...r, n: filled() }) : o.length ? m : '';
      }
    };
    $('zSel').onchange = ev => {
      H.S().eid = ev.target.value || null;
      if (ev.target.value) Z.act = ev.target.value;
      save();
      const r = autofill();
      H.saveMeta();
      H.renderAll();
      if (ev.target.value) $('zMsg').textContent = applyMsg(r);
    };
    $('zMap').onchange = ev => {
      const k = ev.target.dataset.src;
      if (!k) return;
      const S = H.S(),
        l = ev.target.value;
      for (const p of S.points)
        if (srcFor(p) === k && nl(p.label) !== l) {
          Z.map[mk(nl(p.label))] = '';
          const a = H.A(p.id);
          if (a.auto != null && a.text === a.auto) {
            a.text = '';
            delete a.auto;
          }
        }
      if (l) Z.map[mk(l)] = k;
      save();
      const r = autofill();
      H.saveMeta();
      H.renderAll();
      $('zMsg').textContent = applyMsg(r) + ' Die Zuordnung ist gemerkt.';
    };
    $('zAct').onchange = ev => {
      kind = null;
      Z.act = ev.target.value || null;
      save();
      closeEdit();
      render();
    };
    $('zTabs').onclick = ev => {
      const b = ev.target.closest('[data-a]');
      if (!b || b.dataset.a === Z.act) return;
      kind = null;
      undo = null;
      $('zStampMsg').textContent = '';
      Z.act = b.dataset.a;
      save();
      closeEdit();
      render();
    };
    $('zBtns').onclick = ev => {
      const b = ev.target.closest('button');
      if (!b) return;
      stamp(b.dataset.q, b.dataset.t, b.dataset.at);
    };
    $('zWe').onclick = ev => {
      const b = ev.target.closest('[data-w]');
      if (b) wechsel(b.dataset.w);
    };
    $('zKind').onclick = ev => {
      const b = ev.target.closest('[data-k]');
      if (b) setKind(b.dataset.k);
    };
    $('zAsk').onclick = ev => {
      const b = ev.target.closest('[data-p]');
      if (b) setPause(b.dataset.p === 'x' ? $('zPin').value || NaN : b.dataset.p);
    };
    $('zMarks').onclick = ev => {
      const b = ev.target.closest('[data-m]'),
        e = act();
      if (!b || !e) return;
      openEdit(e.id, cur(e) || askKey(e));
    };
    $('zStampMsg').onclick = ev => {
      if (ev.target.closest('[data-u]')) doUndo();
      const r = ev.target.closest('[data-r]');
      if (r) frueher(+r.dataset.r);
    };
    $('zStampMsg').addEventListener('focusout', ev => {
      if (ev.target.dataset.rz) genau(ev.target.value);
    });
    $('zFzV').onclick = ev => {
      const b = ev.target.closest('[data-v]');
      if (b) setFz(b.dataset.v);
    };
    $('zFz').onchange = ev => setFz(ev.target.value);
    $('zSeg').onclick = ev => {
      const b = ev.target.closest('[data-s]');
      if (b) showSeg(b.dataset.s);
    };
    $('hStat').onclick = () => H.view('time');
    $('zErin').onclick = erinnern;
    $('zPause').onclick = pause;
    $('zSafe').onclick = safeClick;
    $('zSafe').addEventListener('scroll', scRoll, { passive: true });
    $('zBea').onclick = () => {
      zBear = !zBear;
      renderDays();
    };
    $('zSafe').onchange = ev => {
      const q = ev.target.dataset.q;
      if (q != null) {
        scQ[+q] = ev.target.checked;
        $('zSafe').querySelector('[data-c=ok]').disabled = !scQ.some(Boolean);
      }
    };
    const pick = ev => {
      const b = ev.target.closest('[data-d]');
      if (b) openEdit(b.dataset.e, b.dataset.d);
    };
    $('zDays').onclick = pick;
    $('zmCal').onclick = pick;
    $('zmD').onclick = pick;
    $('zAdd').onclick = () => act() && openEdit(Z.act, null);
    // Stunden löschen: eine Zeile oder alle, immer mit Rückfrage. Nach der Kundenunterschrift gesperrt
    const stundenWeg = async K => {
      const e = act();
      if (!e || !K.length) return;
      if (kdOk(e)) return zuMsg();
      const L = K.map(k => [k, e.days[k]]).filter(x => x[1]),
        lf = cur(e),
        q = L.reduce((s, [, d]) => {
          const c = calc(d);
          return s + c.az + c.rz;
        }, 0),
        eins = L.length === 1;
      if (
        (await H.ask(
          eins ? 'Diese Zeile löschen?' : 'Alle Stunden löschen?',
          `<p><b>${eins ? deD(L[0][0]) + ', ' + hm(q) + ' h' : L.length + ' Einträge mit zusammen ' + hm(q) + ' h'}</b><br>${esc(e.name)}</p>${lf && K.includes(lf) ? '<p class="note">Die Stempeluhr läuft gerade in diesem Eintrag. Sie wird dabei beendet.</p>' : ''}<p class="mut">Die Stunden fehlen dann auch in der Monatsübersicht.</p>`,
          [
            ['x', 'Behalten', 'pri'],
            ['ok', eins ? 'Zeile löschen' : 'Alle löschen']
          ]
        )) !== 'ok' ||
        !Z
      )
        return;
      const f = e.fin ? JSON.parse(JSON.stringify(e.fin)) : null;
      for (const [k] of L) delete e.days[k];
      if (!Object.keys(e.days).length) delete e.fin;
      else {
        recalc(e);
        if (e.fin) sign(e);
      }
      save();
      closeEdit();
      render();
      H.renderAll();
      H.widerruf(eins ? 'Zeile gelöscht' : 'Alle Stunden gelöscht', () => {
        for (const [k, d] of L) if (!e.days[k]) e.days[k] = d;
        if (f) e.fin = f;
        recalc(e);
        save();
        render();
        H.renderAll();
      });
    };
    $('zDays').addEventListener(
      'click',
      ev => {
        const b = ev.target.closest('[data-zw]');
        if (b) {
          ev.stopImmediatePropagation();
          stundenWeg([b.dataset.zw]);
        }
      },
      true
    );
    $('zAlle').onclick = () => {
      const e = act();
      if (e) stundenWeg(Object.keys(e.days));
    };
    $('zNew').onclick = () => {
      if (!Z) return;
      const b = $('zNewBox');
      b.innerHTML =
        '<div class="row" style="margin-top:8px"><input id="zNn" placeholder="Name, z. B. Werkstatt oder Kunde" style="flex:1 1 180px"><button class="pri" id="zNo">Anlegen</button></div>';
      $('zNn').focus();
      $('zNo').onclick = () => {
        const n = $('zNn').value.trim();
        if (!n) return;
        const e = { id: uid(), nr: '', name: n, fields: {}, href: '', file: n, pdf: null, days: {} };
        Z.list.unshift(e);
        Z.act = e.id;
        save();
        b.innerHTML = '';
        render();
      };
    };
    $('zDel').onclick = async () => {
      const e = act();
      if (!e) return;
      const n = Object.keys(e.days).length;
      const v = await H.ask('Arbeitsnachweis löschen?', `<p><b>${esc(e.name)}</b></p>`, [
        ['nein', 'Behalten', 'pri'],
        ...(n
          ? [
              ['arch', 'Löschen, Zeiten in der Monatsübersicht behalten'],
              ['ganz', 'Mit allen ' + n + ' Zeiteinträgen löschen']
            ]
          : [['ganz', 'Löschen']])
      ]);
      if (!Z || (v !== 'arch' && v !== 'ganz')) return;
      if (H.S().eid === e.id) {
        H.S().eid = null;
        H.saveMeta();
      }
      closeEdit();
      if (v === 'arch') archive(e.id);
      else {
        Z.list = Z.list.filter(q => q !== e);
        H.queue(() => H.kdel('zp:' + e.id));
        Z.act = (aktiv()[0] && aktiv()[0].id) || null;
        save();
      }
      H.renderAll();
    };
    $('zFin').onclick = async ev => {
      const e = act();
      if (e && ev.target.closest('[data-kd]')) {
        if (!kdOk(e)) return kunde(e.id);
        const v = src(e);
        try {
          const [b, f] = await pdfOf(e.id);
          await H.zeigePdf('Unterschriebener Arbeitsnachweis', b, f, {
            title: 'Arbeitsnachweis ' + (v.einsatz || e.nr),
            text: 'Arbeitsnachweis ' + [v.einsatz || e.nr, v.firma].filter(Boolean).join(', ')
          });
        } catch (x) {
          $('zWarn').textContent = fehlerText(x);
        }
        return;
      }
      if (e && ev.target.closest('[data-f]')) {
        if (ohneName(e)) return;
        sign(e);
        save();
        renderDays();
      }
    };
    // Speichern gibt immer beide Dateien aus: XFDF und ausgefüllte PDF
    $('zX').onclick = async () => {
      const e = act(),
        m = $('zWarn'),
        o = [[baseN(e) + '.xfdf', new Blob([buildXfdf(e)], { type: 'application/vnd.adobe.xfdf' })]];
      let err = '';
      if (e.pdf) {
        m.textContent = 'Erzeuge PDF …';
        $('zX').disabled = true;
        try {
          const b = await H.getB('zp:' + e.id);
          o.push([
            baseN(e).replace(/_Daten$/i, '') + ' ' + TX('ausgefüllt') + '.pdf',
            new Blob([await fillPdf(e, b)], { type: 'application/pdf' })
          ]);
        } catch (x) {
          err = 'PDF konnte nicht erzeugt werden, nur die XFDF wird gespeichert: ' + fehlerText(x);
        }
        if (!Z) return;
      }
      renderDays();
      if (err) m.textContent = err;
      H.downloadAll(o);
    };
    $('zmP').onclick = () => {
      if (!Z) return;
      view.setMonth(view.getMonth() - 1);
      renderMonth();
    };
    $('zmN').onclick = () => {
      if (!Z) return;
      view.setMonth(view.getMonth() + 1);
      renderMonth();
    };
    $('zmC').onclick = async () => {
      if (!Z) return;
      const m = $('zmM');
      m.textContent = '';
      const o = landCount(monthData()).miss;
      if (o.length && !$('zmC').dataset.sure) {
        $('zmC').dataset.sure = 1;
        m.textContent =
          'Bei ' +
          o.length +
          (o.length === 1 ? ' Einsatz' : ' Einsätzen') +
          ' fehlt das Land. Wähle oben Inland oder Ausland. Nochmal tippen speichert trotzdem.';
        $('zmA').scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      delete $('zmC').dataset.sure;
      try {
        H.download('Arbeitszeit ' + view.getFullYear() + '-' + pad(view.getMonth() + 1) + '.xlsx', await xlsx());
      } catch (x) {
        m.textContent = 'Fehler: ' + fehlerText(x);
      }
    };
    $('zmA').onclick = ev => {
      const b = ev.target.closest('[data-l]');
      if (b) {
        delete $('zmC').dataset.sure;
        $('zmM').textContent = '';
        setLand(alle(b.dataset.e), b.dataset.l === 'in');
      }
    };
    $('zLand').onclick = ev => {
      const b = ev.target.closest('[data-l]'),
        e = act();
      if (!b || !e) return;
      if (b.dataset.l === 'ask') {
        e.askLand = true;
        renderLand();
        return;
      }
      setLand(e, b.dataset.l === 'in', $('zLn').value.trim());
    };
    $('zRound').onchange = ev => {
      if (!Z) return;
      Z.round = +ev.target.value;
      save();
    };
  }

  return {
    ruhe,
    feldVon: p => srcFor(p),
    kontakt: () => {
      const o = {};
      for (const p of H.S().points) {
        const k = /^(kontakt|tel|mobil|email)$/.test(srcFor(p)) && srcFor(p),
          t = k && ((H.S().ans[p.id] || {}).text || '').trim();
        if (t && !o[k]) o[k] = t;
      }
      return o;
    },
    attach(h) {
      H = h;
      wire();
    },
    async unlock() {
      Z = { ...fresh(), ...((await H.getJ('zeit')) || {}) };
      if (Z.v < 3) {
        Z.v = 3;
        for (const l in Z.map) {
          if (Z.map[l] === 'liefer' && /projekt|project/.test(l)) Z.map[l] = 'projekt';
          else if (guess(l) === 'anlage' || guess(l) === 'auftrag') delete Z.map[l];
        }
        if (autofill().n) H.saveMeta();
        save();
      }
      if (Z.v < 4) {
        Z.v = 4;
        for (const e of Z.list)
          for (const [, d] of daysOf(e)) {
            if (d.arr) {
              d.e = d.arr;
              d.t = 'an';
              d.r = true;
              delete d.live;
            }
            delete d.arr;
            delete d.ab;
            if (d.live && d.x && !+d.p && !d.pz && !d.t) d.aq = true;
          }
        save();
      }
      // v5: gestempelte Arbeitstage bekommen Ende und Reisezeit aus der Fahrzeit, auch nachträglich
      if (Z.v < 5) {
        Z.v = 5;
        for (const e of Z.list) {
          for (const [k, d] of daysOf(e)) {
            if (!d.k || TR[d.t]) continue;
            if (d.live) {
              if (d.fa || d.s === d.k) {
                d.fa = true;
                if (e.fz != null) d.fz = +e.fz;
              } else if (d.s) d.fz = Math.max(0, mins(d.k) - mins(d.s));
              if (d.x && !d.e) {
                d.ea = true;
                finish(e, k, d.x);
              }
            } else if (d.pz && e.fz == null && d.s === d.k && d.e === d.x) d.fa = d.ea = true;
          }
          recalc(e);
        }
        save();
      }
      // v6: gestempelte Arbeitstage ohne jede Reisezeit nachrechnen; ein geänderter Arbeitsnachweis muss neu gestempelt werden
      if (Z.v < 6) {
        Z.v = 6;
        for (const e of Z.list) {
          const b = JSON.stringify(rowValues(e));
          for (const [, d] of daysOf(e)) {
            if (!d.k || !d.x || d.live || (!d.pz && !d.aq) || TR[d.t] || d.s !== d.k || d.e !== d.x) continue;
            d.fa = d.ea = true;
            if (!+d.fz) {
              if (e.fz != null) d.fz = +e.fz;
              else delete d.fz;
            }
          }
          recalc(e);
          if (e.fin && JSON.stringify(rowValues(e)) !== b) delete e.fin;
        }
        save();
      }
      // v7: SNO ist die Ticketnummer, nicht die Seriennummer. Früher automatisch eingetragene Werte dort wieder leeren.
      if (Z.v < 7) {
        Z.v = 7;
        const S = H.S();
        let n = 0;
        for (const q of S.points)
          if (/(serien|serial) ?(nr|nummer|no|number)/.test(nl(q.label)) && !Z.map[nl(q.label)]) {
            const a = S.ans[q.id];
            if (a && a.auto && a.text === a.auto) {
              a.text = '';
              delete a.auto;
              n++;
            }
          }
        if (autofill().n || n) H.saveMeta();
        save();
      }
      // Unterschriften aus älteren Versionen: die damals gezeigten Tage festhalten
      for (const e of Z.list) if (e.kd && !e.kd.n && kdOk(e)) e.kd.n = Object.keys(e.days);
      view = new Date();
      view.setDate(1);
      $('zRound').value = String(Z.round || 0);
      clearInterval(tick);
      tick = setInterval(() => {
        if (Z && !edit) {
          renderStamp();
          nochDa();
        }
      }, 20000);
      render();
      setTimeout(nochDa, 900);
    },
    lock() {
      clearInterval(tick);
      Z = null;
      edit = null;
      scId = null;
      scAuf = null;
      kind = null;
      undo = null;
      hold = false;
      clearTimeout(holdT);
      $('zSafe').innerHTML = '';
      $('zSafe').hidden = true;
      $('hStat').hidden = true;
      for (const i of [
        'zTabs',
        'zSel',
        'zMap',
        'zFiles',
        'zTrace',
        'zMarks',
        'zLand',
        'zmL',
        'zmA',
        'zAct',
        'zBtns',
        'zDays',
        'zEdit',
        'zmK',
        'zmG',
        'zmD',
        'zNewBox',
        'zFin'
      ])
        $(i).innerHTML = '';
      for (const i of ['zMsg', 'zDay', 'zSum', 'zWarn', 'zStampMsg', 'zHow', 'zmM']) $(i).textContent = '';
      $('zEdit').hidden = true;
    },
    render() {
      render();
    },
    ein,
    src,
    daysOf,
    calc,
    isTravel,
    landOf,
    landName,
    cityLand,
    holiday: (k, d) => holiday(k, d),
    deD,
    dk,
    addDay,
    mins,
    hhmm,
    hm,
    noon,
    nochDa,
    zurueck: doUndo,
    frueher,
    genau: t => genau(t),
    tippe(q, t, at) {
      const e = act();
      stamp(q, t, at);
      H.renderAll();
      const x = act();
      return !!(e && x && (askKey(x) || scAuf));
    },
    srcFor: p => (Z ? srcFor(p) : ''),
    load: f => importFiles(f),
    aktiv,
    archive,
    roh: () => Z,
    sichern() {
      if (!Z) return;
      closeEdit();
      save();
      render();
    },
    entfernen(id) {
      const e = alle(id);
      if (!e) return;
      Z.list = Z.list.filter(q => q !== e);
      H.queue(() => H.kdel('zp:' + id));
      if (Z.act === id) Z.act = (aktiv()[0] && aktiv()[0].id) || null;
      save();
      render();
    },
    alle: () => (Z ? Z.list : []),
    landCode,
    vergessen,
    nachtrag: (id, k) => openEdit(id, k),
    scDue,
    scOffen: e => (e && e.sc ? QC.filter((_, i) => !e.sc.q[i]).length : 0),
    laeuft: e => !!cur(e),
    pauseOffen: e => !!askKey(e),
    kdOk,
    pdfDaten,
    luecken,
    doppelZeit,
    ueberschn: e => (e ? overlap(e) : []),
    kunde,
    pdfOf,
    scOpen() {
      const e = act();
      if (scDue(e)) {
        scAuf = e.id;
        renderSafe();
        $('zSafe').scrollTop = 0;
      }
    },
    setAct(id) {
      if (Z && ein(id) && Z.act !== id) {
        Z.act = id;
        kind = null;
        undo = null;
        $('zStampMsg').textContent = '';
        save();
        render();
      }
    },
    // Name des Arbeitsnachweises: PDF-Name ohne Endung, sonst Einsatzdatei ohne „_Daten“
    docName: e =>
      H.safeName(
        (e.pdf || e.href || e.file || e.name || '')
          .split(/[\\/]/)
          .pop()
          .replace(/\.(pdf|xfdf)$/i, '')
          .replace(/_Daten$/i, '')
      ),
    setLand(e, isIn, n) {
      e.land = { in: isIn, n };
      delete e.askLand;
      save();
      render();
    },
    autofill() {
      return Z ? autofill() : null;
    },
    files() {
      return files();
    },
    // Monatsdatei für die Ablage, ohne die Ansicht zu ändern
    async monatsDatei(y, m) {
      const v = view;
      view = new Date(y, m - 1, 1);
      try {
        return monthData().length ? await xlsx() : null;
      } finally {
        view = v;
      }
    },
    tree() {
      const e = Z && rep();
      return !!(e && Object.keys(e.days).length && Object.keys(e.fields).length);
    }
  };
})();
