/* Service Tool 2.19 – Übersicht, Startseite, Laptop-Menü und Schnellsuche */
// ---------- Übersicht und Schreibseite ----------
const COL = ['#0a65ab', '#c26a00', '#6b4fbb', '#2e7d32', '#b3365b', '#50616b'],
  AN = window.IMSAna;
function setFocus(v) {
  v = !!v && S.points.length > 0;
  if (document.body.classList.contains('schreib') === v) return;
  document.body.classList.toggle('schreib', v);
  pgBau();
  if (!v) {
    closeSheet();
    stopRec();
    rollZu(0);
    if (W_) renderTrip();
  }
}
$('toOv').onclick = () => {
  clearTimeout(normT);
  applyNorm(true);
  setFocus(false);
};
$('toDoc').onclick = () => {
  clearTimeout(normT);
  applyNorm(true);
  view('doc');
};
$('docBack').onclick = () => view('fill');
// Kopfzeile: Kunde und Anlage statt Dateiname, dazu bei mehreren Dokumenten eine Farbe je Anlage
function kopf() {
  const t = trip(),
    i = t ? t.docs.findIndex(d => d.id === S.did) : -1,
    e = S.eid && ZT ? ZT.ein(S.eid) : null,
    x = e && ZT.src(e),
    has = S.points.length > 0;
  $('hT').textContent = has ? (x && x.firma) || (!e && S.vk && S.vk.split('|')[0]) || KN[S.job.kind] || 'Bericht' : 'Service Tool';
  $('tplLine').textContent = has
    ? [KN[S.job.kind], x ? (x.anlage ? 'Anlage ' + x.anlage : x.einsatz) : S.vk && S.vk.split('|')[2] && 'Anlage ' + S.vk.split('|')[2]]
        .filter(Boolean)
        .join(' · ') || S.tplName
    : 'Noch kein Auftrag begonnen';
  document.body.style.setProperty('--an', t && t.docs.length > 1 && i >= 0 ? COL[i % COL.length] : 'transparent');
  // Am Handy steht auf den übrigen Seiten der Seitenname in der Kopfzeile
  const v = document.body.dataset.view;
  if (TI[v] && !LAP.matches) {
    if (has) $('tplLine').textContent = [$('hT').textContent, $('tplLine').textContent].join(' · ');
    else $('tplLine').textContent = TI[v][1];
    $('hT').textContent = TI[v][0];
  }
  lapKopf();
}
// Vier Bereiche statt einer langen Zahlenreihe
const GN = { k: 'Kopfdaten', a: 'Arbeiten', b: 'Bilder und Messwerte', e: 'Abschluss' };
function grp(p) {
  if (!p) return 'a';
  if (S.job.kind === 'bereit') return 'k';
  if (p.type === 'img' || p.type === 'mess') return 'b';
  const c = (p.chap || '') + ' ' + p.label;
  if (
    /abreise|departure|restpunkte|open points –|open points$|anmerkung|notes|probleme|problems|verwendete artikel|article used|nächsten|next (service|intervention)|abgeschlossen|completed|ort,? datum|place,? date|ims (mitarbeiter|employee)|gesamtzustand|condition of the system/i.test(
      c
    )
  )
    return 'e';
  if (
    p.virt ||
    p.lay === 'c' ||
    p.lay === 'l' ||
    (/^sdt/.test(p.id) && (dKind(p) || !p.chap)) ||
    (ZT && !['', 'grund'].includes(ZT.srcFor(p)))
  )
    return 'k';
  return 'a';
}
function renderGrp() {
  const g = grp(cur()),
    L = Object.keys(GN)
      .map(k => {
        const P = S.points.filter(p => grp(p) === k && !isDel(p) && (!p.opt || isDone(p)));
        return [k, P.length, P.filter(isDone).length];
      })
      .filter(x => x[1] || x[0] === g);
  $('grpBar').hidden = L.length < 2;
  $('grpBar').innerHTML = L.map(
    ([k, n, d]) =>
      `<button data-g="${k}" class="${n && d === n ? 'ok' : ''}" aria-pressed="${k === g}">${k === 'b' ? 'Bilder' : GN[k]}<small>${d}/${n}</small></button>`
  ).join('');
}
$('grpBar').onclick = e => {
  const b = e.target.closest('[data-g]');
  if (!b || stopBad()) return;
  const f = q => S.points.findIndex(p => grp(p) === b.dataset.g && !isDel(p) && q(p));
  let i = f(isOpen);
  if (i < 0) i = f(() => true);
  if (i >= 0) go(i);
};
$('onlyOpen').onchange = () => renderList();
// Stand je Anlage: Bericht, Zeiten, Sicherheitscheck, Kunde
function tagsOf(d, e) {
  const L = [];
  if (!d.tpl) return [['no', 'Vorlage fehlt']];
  const o = (d.n || 0) - (d.d || 0);
  L.push(o > 0 ? ['', o === 1 ? '1 Punkt offen' : o + ' Punkte offen'] : ['ok', 'Bericht fertig']);
  if (d.bad) L.push(['no', 'Bitte korrigieren']);
  if (d.kind === 'bereit') return L;
  if (!e || !Object.keys(e.fields).length) L.push(['no', 'Arbeitsnachweis fehlt']);
  else {
    L.push(
      ZT.laeuft(e)
        ? ['', 'Uhr läuft']
        : !Object.keys(e.days).length
          ? ['', 'Keine Zeiten']
          : e.fin
            ? ['ok', 'Zeiten fertig']
            : ['', 'Zeiten offen']
    );
    if (ZT.scDue(e)) L.push(['no', 'Sicherheitscheck']);
    if (ZT.kdOk(e)) L.push(['ok', 'Kunde unterschrieben']);
  }
  return L;
}
// Der nächste sinnvolle Schritt
function naechstes() {
  const t = trip();
  if (!t || !t.docs.length || t.fertig) return [];
  const L = [],
    many = t.docs.length > 1,
    nm = d => {
      const e = d.eid && ZT.ein(d.eid);
      return many ? ' (' + (KN[d.kind] || 'Bericht') + (e ? ' ' + (ZT.src(e).anlage || e.nr) : '') + ')' : '';
    };
  for (const d of t.docs) {
    const e = d.eid && ZT.ein(d.eid);
    if (!e) continue;
    if (ZT.pauseOffen(e)) L.push(['Pause angeben' + nm(d), 'time', d]);
    if (ZT.scDue(e)) L.push(['Sicherheitscheck bestätigen' + nm(d), 'safe', d]);
  }
  for (const v of ZT.vergessen())
    L.unshift(['Uhr läuft seit ' + v.h + ' h: Ende nachtragen (' + (v.e.nr || v.e.name) + ')', 'stamp', null, v]);
  for (const d of t.docs) if (d.kind !== 'bereit' && !(d.eid && ZT.ein(d.eid))) L.push(['Arbeitsnachweis laden' + nm(d), 'load', d]);
  const E = t.docs.filter(d => d.eid && ZT.ein(d.eid));
  if (E.length && E.every(d => !Object.keys(ZT.ein(d.eid).days).length)) L.push(['Anreise oder Arbeitstag stempeln', 'time', E[0]]);
  for (const d of t.docs) if (d.bad) L.push(['Falsches Datum oder falsche Uhrzeit korrigieren' + nm(d), 'bad', d]);
  for (const d of t.docs) {
    const o = (d.n || 0) - (d.d || 0);
    if (d.tpl && o > 0) L.push([(o === 1 ? '1 offenen Punkt' : o + ' offene Punkte') + ' ausfüllen' + nm(d), 'fill', d]);
    const wn = (d.wi || []).length;
    if (wn) L.push([(wn === 1 ? '1 Widerspruch' : wn + ' Widersprüche') + ' im Bericht prüfen' + nm(d), 'wi', d]);
  }
  for (const d of E) {
    const e = ZT.ein(d.eid);
    if (Object.keys(e.days).length && !e.fin && !ZT.laeuft(e)) L.push(['Arbeitsnachweis unterschreiben' + nm(d), 'time', d]);
    else if (e.fin && e.pdf && !ZT.kdOk(e)) L.push(['Kunden unterschreiben lassen' + nm(d), 'kunde', d]);
  }
  if (RK && E.length && RK.missing(t).length) L.push([RK.started(t) ? 'Reisekosten vervollständigen' : 'Reisekosten ausfüllen', 'rk']);
  for (const d of E)
    if (d.kind === 'ibn') {
      const a = (W_.ak || {})[akKey(ZT.src(ZT.ein(d.eid)))];
      if (a && !a.gps) L.push(['Standort der Anlage speichern' + nm(d), 'gps', d]);
    }
  if ((t.box || []).length) L.push(['Fotos zuordnen', 'box']);
  L.push([t.saved ? 'Auftrag abschließen' : 'Prüfen und speichern', 'out']);
  const R = { stamp: 0, safe: 1, load: 2, bad: 3, fill: 4, wi: 4.5, box: 5, gps: 6, kunde: 8, rk: 9, out: 10 },
    rg = x => (x[1] === 'time' ? (/unterschreiben/.test(x[0]) ? 7 : /Pause/.test(x[0]) ? 1 : 2) : (R[x[1]] ?? 4));
  for (const x of L) {
    const r = rg(x);
    x[4] = r < 3 ? 'jetzt' : r < 7 ? 'vor Ort' : r < 9 ? 'vor der Abreise' : r < 10 ? 'nach der Reise' : '';
  }
  return L.map((x, i) => [x, rg(x), i])
    .sort((a, b) => a[1] - b[1] || a[2] - b[2])
    .map(x => x[0]);
}
// ---------- Heute: Stempeluhr und weitere Aufträge auf der Startseite ----------
function heute(o) {
  const b = $('heuteCard'),
    t = W_ && trip();
  if (!b) return;
  b.hidden = !o || !t || !t.docs.length || !t.docs.some(d => d.eid) || o.fertig;
  if (b.hidden) {
    b.innerHTML = '';
    return;
  }
  b.innerHTML = `<div class="mh"><b>${o.laeuft ? 'Uhr läuft' : 'Stempeluhr'}</b><button class="ghost sm" data-z="1">Alle Zeiten</button></div><p class="mut">${esc(o.name)}<br><b class="hz">${esc(o.txt)}</b></p>${o.frage ? '<button class="pri" data-z="1" style="width:100%">Pause eintragen</button>' : `<div class="hb">${o.btn}</div>`}${o.msg ? `<div class="msg hm">${o.msg}</div>` : ''}`;
}
$('heuteCard').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.z) return view('time');
  if (b.dataset.u) return ZT.zurueck();
  if (b.dataset.r) return ZT.frueher(+b.dataset.r);
  if (b.dataset.q && ZT.tippe(b.dataset.q, b.dataset.t, b.dataset.at)) view('time');
};
// ---------- Laptop: Menü mit Aufträgen, Seitentitel, Tastatur und Dateien per Maus ----------
const LAP = matchMedia('(min-width:1150px) and (min-height:560px) and (hover:hover) and (pointer:fine)'),
  TI = {
    time: ['Zeiten', 'Stempeln, nachtragen und unterschreiben lassen'],
    mw: ['Messwerte', 'Jede Messung geprüft, mit Linearität und Tabelle'],
    abl: ['Archiv', 'Alle Einsätze, Berichte, Nachweise und Messwerte'],
    plan: ['Planung', 'Einsätze, Urlaub, Gleitzeit und das ganze Jahr'],
    rk: ['Reisekosten', 'Abrechnung und Belege'],
    out: ['Abschluss', 'Prüfen, speichern und senden'],
    set: ['Mehr', 'Angaben, Vorlagen und Sicherheit'],
    akte: ['Anlagen und Weltkarte', 'Alle Standorte und Besuche'],
    anl: ['Anleitung', 'Die App Schritt für Schritt'],
    pm: ['Prüfmittel', 'Blechsätze und Geräte mit Zertifikat'],
    zu: ['Zustand der App', 'Speicherplatz, Sicherung und Vorlagen'],
    ve: ['Verlauf', 'Freigaben, Unterschriften, Speichern, Senden']
  };
// Überschrift und Unterzeile einer Seite
function kopfText(v, s) {
  const h = new Date().getHours(),
    x = TI[v],
    nm = (mich().voll || '').split(' ')[0];
  return (
    x ||
    (s
      ? [$('hT').textContent, $('tplLine').textContent]
      : [
          (h < 11 ? 'Guten Morgen' : h < 18 ? 'Guten Tag' : 'Guten Abend') + (nm ? ', ' + nm : ''),
          new Date().toLocaleDateString(IMSSprache.loc, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
        ])
  );
}
function lapKopf() {
  const nx = $('nxCard'),
    hc = $('heuteCard'),
    su = $('sideU');
  if (LAP.matches !== (hc.parentNode === su)) LAP.matches ? su.append(hc) : nx.after(hc);
  if (!KEY || !W_) return;
  const t = kopfText(document.body.dataset.view, document.body.classList.contains('schreib')),
    o = $('lapH');
  o.firstElementChild.textContent = t[0];
  lapKarten();
  o.lastElementChild.textContent = t[1];
  pgKopf();
  lapSeite();
}
function lapSeite() {
  const t = trip();
  if (!LAP.matches || !t) return;
  const L = W_.list.filter(x => x !== t && !x.fertig && x.docs.length);
  $('side').innerHTML =
    (t.docs.length && (document.body.dataset.view !== 'fill' || document.body.classList.contains('schreib'))
      ? `<h2>Dieser Auftrag</h2>${t.docs.map(d => `<button data-d="${esc(d.id)}" aria-current="${d.id === S.did}">${esc(docNm(d))}<small>${d.d || 0} von ${d.n || 0} Punkten</small></button>`).join('')}`
      : '') +
    (L.length
      ? `<h3 style="margin-top:14px">Weitere Aufträge</h3>${L.map(x => `<button data-t="${esc(x.id)}">${esc(tripName(x))}</button>`).join('')}`
      : '');
}
// Woche in Balken, nächste Einsätze, Suche und Vorschau: nur am Laptop
const PL = window.IMSPlan;
let woV = 0,
  outN = 0,
  suS = [],
  suP = 0;
function lapKarten() {
  if (!LAP.matches || !ZT) return;
  $('miniCard').innerHTML = PL ? PL.mini() : '';
  const n = new Date();
  n.setHours(12, 0, 0, 0);
  n.setDate(n.getDate() - ((n.getDay() + 6) % 7) + woV * 7);
  const K = [...Array(7)].map((_, i) => {
      const d = new Date(n);
      d.setDate(d.getDate() + i);
      return d;
    }),
    iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'),
    D = Object.fromEntries(K.map(d => [iso(d), { a: 0, r: 0 }]));
  for (const e of ZT.alle())
    for (const [k, d] of ZT.daysOf(e)) {
      const o = D[ZT.dk(k)];
      if (o) {
        const c = ZT.calc(d);
        o.a += c.az;
        o.r += c.rz;
      }
    }
  const V = Object.values(D),
    mx = Math.max(600, ...V.map(o => o.a + o.r)),
    A = V.reduce((s, o) => s + o.a, 0),
    R = V.reduce((s, o) => s + o.r, 0),
    h = iso(new Date()),
    f = d => d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
  $('wocheCard').innerHTML =
    `<div class="mh"><b>Stunden der Woche</b><span class="wn"><button class="ghost sm" data-w="-1" aria-label="Vorige Woche">‹</button><small>${f(K[0])} bis ${f(K[6])}</small><button class="ghost sm" data-w="1" aria-label="Nächste Woche">›</button></span></div><div class="wo" style="--z:${(600 / mx) * 100}%">${K.map(
      d => {
        const k = iso(d),
          o = D[k];
        return `<div class="${k === h ? 'h' : ''}${ZT.holiday(k) || d.getDay() === 0 ? ' f' : ''}" title="${f(d)}: Arbeit ${ZT.hm(o.a)} h, Reise ${ZT.hm(o.r)} h"><em>${o.a + o.r ? ZT.hm(o.a + o.r) : ''}</em><span><i class="r" style="height:${(o.r / mx) * 100}%"></i><i class="a${o.a > 600 ? ' u' : ''}" style="height:${(o.a / mx) * 100}%"></i></span><small>${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'][(d.getDay() + 6) % 7]}</small></div>`;
      }
    ).join('')}</div><p class="gleg"><i class="a"></i>Arbeit ${ZT.hm(A)} h <i class="r"></i>Reise ${ZT.hm(R)} h</p>`;
}
$('wocheCard').onclick = e => {
  const b = e.target.closest('[data-w]');
  if (b) {
    woV += +b.dataset.w;
    lapKarten();
  }
};
$('miniCard').onclick = e => {
  const b = e.target.closest('[data-pl],[data-pi]');
  if (!b) return;
  b.dataset.pi ? PL.form(b.dataset.pi) : view('plan');
};
// Abschluss: Vorschau rechts neben der Prüfliste
async function outZeig(titel, bytes, name, box) {
  const id = ++outN,
    b = $(box || 'outPrev');
  b.innerHTML = `<div class="mh"><b>${esc(titel)}</b><button class="sm" data-g="1">Groß ansehen</button></div><div class="ob2" tabindex="0" role="region" aria-label="Dokument"><p class="mut">PDF wird geöffnet …</p></div>`;
  b.querySelector('[data-g]').onclick = () => zeigePdf(titel, bytes, name);
  try {
    await AN.showPdf(bytes, b.querySelector('.ob2'), () => id === outN);
  } catch (e) {
    if (id === outN) b.querySelector('.ob2').innerHTML = `<p class="msg">${esc(fehlerText(e))}</p>`;
  }
}
// Reisekosten: rechts daneben steht immer die fertige Abrechnung
let rkT = 0,
  rkH = '';
function rkVor(ms) {
  clearTimeout(rkT);
  if (!LAP.matches || document.body.dataset.view !== 'rk' || !RK) return;
  rkT = setTimeout(async () => {
    const t = trip();
    if (!KEY || !t || document.body.dataset.view !== 'rk') return;
    const b = $('rkPrev'),
      leer = x => {
        b.innerHTML = `<div class="mh"><b>Vorschau</b></div><p class="mut">${esc(x)}</p>`;
      };
    if (!tripEins(t).length) return leer('Sobald ein Arbeitsnachweis geladen ist, siehst du hier die Abrechnung.');
    if (!RK.started(t)) return leer('Beantworte links die erste Frage. Danach siehst du hier die fertige Abrechnung.');
    const h = abRk(t);
    if (h === rkH) return;
    if (!rkH) leer('Die Abrechnung wird erstellt …');
    rkH = h;
    const y = (b.querySelector('.ob2') || {}).scrollTop || 0;
    try {
      await saveQ;
      const k = RK.keys(t)[0],
        [x, n] = await RK.pdfOf(t, k[0]);
      if (rkH === h && document.body.dataset.view === 'rk') {
        await outZeig(n.replace(/\.pdf$/i, ''), x, n, 'rkPrev');
        const o = b.querySelector('.ob2');
        if (o) o.scrollTop = y;
      }
    } catch (e) {
      if (rkH === h) leer(fehlerText(e));
    }
  }, ms || 900);
}
function outAuto() {
  if (!LAP.matches) return;
  const b = $('outDocs').querySelector(`[data-p="d,${S.did}"]`) || $('outDocs').querySelector('[data-p]');
  $('outPrev').innerHTML = b
    ? '<div class="mh"><b>Vorschau</b></div><p class="mut">Das Dokument wird erstellt …</p>'
    : '<div class="mh"><b>Vorschau</b></div><p class="mut">Sobald ein Dokument angelegt ist, siehst du es hier.</p>';
  if (b)
    setTimeout(() => {
      if (KEY && document.body.dataset.view === 'out' && b.isConnected && !b.disabled) ansehen(b);
    }, 60);
}
// Schnellsuche mit Strg+K
const suN = t =>
  String(t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
function suAlle() {
  const L = [],
    p = (t, s, f) => L.push({ t, s, f, k: suN(t + ' ' + s) });
  for (const [v, n] of [
    ['fill', 'Heute'],
    ['time', 'Zeiten'],
    ['plan', 'Planung'],
    ['abl', 'Archiv'],
    ['rk', 'Reisekosten'],
    ['mw', 'Messwerte'],
    ['out', 'Abschluss'],
    ['akte', 'Anlagen und Weltkarte'],
    ['pm', 'Prüfmittel'],
    ['zu', 'Zustand der App'],
    ['ve', 'Verlauf'],
    ['anl', 'Anleitung'],
    ['set', 'Mehr']
  ])
    p(n, 'Seite', () => {
      view(v);
      if (v === 'fill') setFocus(false);
    });
  if (PL) {
    p('Einsatz eintragen', 'Planung', () => PL.form());
    p('Urlaub eintragen', 'Planung', () => PL.formNeu('u'));
    p('Gleitzeit eintragen', 'Planung', () => PL.formNeu('g'));
    p('Überstundenkonto', 'Planung', () => view('plan'));
  }
  const zuM = i => () => {
    view('set');
    $(i).open = true;
    $(i).scrollIntoView({ block: 'center' });
  };
  p('Stempeln', 'Aktion', () => view('time'));
  {
    const z = document.querySelector('#zBtns .pri');
    if (z && !z.disabled && trip().docs.some(d => d.eid)) p(z.textContent.trim(), 'Stempeluhr', () => (view('time'), z.isConnected ? z.click() : 0));
    const k = document.querySelector('#mwE [data-m=pdf]');
    if (k) p('Messergebnisse als PDF für den Kunden', 'Aktion', () => (view('mw'), setTimeout(() => (document.querySelector('#mwE [data-m=pdf]') || k).click(), 600)));
  }
  p('Neuer Auftrag', 'Aktion', () => newTrip());
  p('Projekt speichern', 'Aktion', () => view('out'));
  p('Prüfmittel hinzufügen', 'Aktion', () => {
    view('pm');
    pmForm();
  });
  if (kopfPunkte().length) p('Kopfdaten prüfen', 'Aktion', () => kopfSeite());
  p('Sicherung speichern', 'Aktion', zuM('secBak'));
  p('Meine Angaben', 'Einstellung', zuM('secMe'));
  p('Vorlagen laden', 'Einstellung', zuM('secLib'));
  p('Passwort ändern', 'Einstellung', zuM('secSec'));
  p('Sprache der App', 'Einstellung', zuM('secSpr'));
  p('Hell, dunkel, große Knöpfe', 'Einstellung', zuM('secAnz'));
  p('Sperren', 'Aktion', () => $('bLock').click());
  for (const [i, t] of anT) p(t, 'Anleitung', () => anZeig(i));
  p('Was ist neu', 'Aktion', () => EF.fenster());
  p('Einführung', 'Aktion', () => EF.los());
  for (const [t, f] of IN.themen()) p(t, 'Erklärung', f);
  S.points.forEach((q, i) => {
    if (isDel(q)) return;
    if (Array.isArray(q.rows))
      for (const r of q.rows) {
        const n = typeof r === 'string' ? r : r && (r.l || r.label || r.t);
        if (typeof n === 'string' && n.trim())
          p(n, q.label, () => {
            view('fill');
            setFocus(true);
            go(i);
          });
      }
    p(q.label, 'Punkt ' + (i + 1) + (q.chap && q.chap !== q.label ? ' · ' + q.chap : ''), () => {
      view('fill');
      setFocus(true);
      go(i);
    });
  });
  for (const t of W_.list)
    for (const d of t.docs)
      p(docNm(d), 'Auftrag · ' + tripName(t), async () => {
        if (t !== trip()) await openTrip(t.id);
        if (d.id !== S.did) await openDoc(d.id);
        view('fill');
        setFocus(true);
      });
  for (const [k, a] of Object.entries(W_.ak || {})) p(k.split('|').filter(Boolean).join(', '), 'Anlage', () => openAk(k));
  for (const x of arListe())
    p(x.n + (x.anl ? ', Anlage ' + x.anl : ''), 'Archiv · ' + arVB(x), () => {
      arGeh();
      arAuf(x.key);
    });
  if (PL)
    for (const q of PL.liste())
      p(q.n + (q.o ? ', ' + q.o : ''), (q.k ? 'Ab ' : 'Geplant ab ') + q.v.split('-').reverse().join('.'), () => PL.form(q.id));
  return L;
}
function suAuf() {
  if (!KEY || !$('dlg').hidden || !$('full').hidden) return;
  document.body.classList.add('sucht');
  $('suI').value = '';
  suS = suAlle();
  suZeig();
  $('suI').focus();
  if (!anT.length)
    anHol().then(ok => {
      if (ok && document.body.classList.contains('sucht')) {
        suS = suAlle();
        suZeig();
      }
    });
}
function suZu() {
  document.body.classList.remove('sucht');
  $('suL').innerHTML = '';
  $('suI').value = '';
  suS = [];
}
function suTreffer() {
  const w = suN($('suI').value).split(/\s+/).filter(Boolean);
  return suS
    .filter(x => w.every(q => x.k.includes(q)))
    .map(x => [x, w.length && suN(x.t).startsWith(w[0]) ? 0 : w.length && suN(x.t).includes(w[0]) ? 1 : 2])
    .sort((a, b) => a[1] - b[1])
    .slice(0, 9)
    .map(x => x[0]);
}
function suZeig() {
  suP = 0;
  const L = suTreffer();
  $('suL').innerHTML = L.length
    ? L.map((x, i) => `<li><button data-i="${i}" aria-selected="${!i}"><b>${esc(x.t)}</b><small>${esc(x.s)}</small></button></li>`).join('')
    : '<li class="mut">Nichts gefunden.</li>';
}
$('suI').oninput = suZeig;
$('bSuch').onclick = suAuf;
for (const b of document.querySelectorAll('[data-such]')) b.onclick = suAuf;
$('suche').onclick = e => {
  const b = e.target.closest('[data-i]');
  if (b) {
    const x = suTreffer()[+b.dataset.i];
    suZu();
    if (x) x.f();
  } else if (e.target === $('suche')) suZu();
};
$('suI').onkeydown = e => {
  const B = [...$('suL').querySelectorAll('button')];
  if (e.key === 'Escape') {
    e.preventDefault();
    suZu();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (B[suP]) B[suP].click();
  } else if (/^Arrow(Up|Down)$/.test(e.key) && B.length) {
    e.preventDefault();
    suP = (suP + (e.key === 'ArrowDown' ? 1 : B.length - 1)) % B.length;
    B.forEach((b, i) => b.setAttribute('aria-selected', i === suP));
    B[suP].scrollIntoView({ block: 'nearest' });
  }
  e.stopPropagation();
};
addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k' && LAP.matches && KEY) {
    e.preventDefault();
    document.body.classList.contains('sucht') ? suZu() : suAuf();
  }
});
$('side').onclick = async e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.t) {
    await openTrip(b.dataset.t);
    view('fill');
    return;
  }
  if (b.dataset.d !== S.did) await openDoc(b.dataset.d);
  view('fill');
  setFocus(true);
};
LAP.addEventListener('change', () => {
  lapKopf();
  if (KEY && W_) renderNx();
});
addEventListener('keydown', e => {
  if (
    !LAP.matches ||
    !KEY ||
    document.body.dataset.view !== 'fill' ||
    !document.body.classList.contains('schreib') ||
    !$('dlg').hidden ||
    !$('full').hidden
  )
    return;
  const f = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
  if ((e.key === 'Enter' && (e.ctrlKey || e.metaKey)) || (!f && e.key === 'ArrowRight' && !e.altKey)) {
    e.preventDefault();
    $('bNext').click();
  } else if (!f && e.key === 'ArrowLeft' && !e.altKey) {
    e.preventDefault();
    $('bPrev').click();
  }
});
// Datei auf ein Ladefeld ziehen oder beim Schreiben einfach auf die Seite
{
  let da = null;
  const ziel = e => {
      if (!KEY || !e.dataTransfer || ![...e.dataTransfer.types].includes('Files')) return null;
      const l = e.target.closest && e.target.closest('label:has(input[type=file])');
      if (l) return [l, l.querySelector('input')];
      return document.body.dataset.view === 'fill' && document.body.classList.contains('schreib') && !$('fileBox').hidden
        ? [$('secStep'), $('fIn')]
        : null;
    },
    aus = () => {
      if (da) da.classList.remove('auf');
      da = null;
    };
  addEventListener('dragover', e => {
    if (!LAP.matches) return;
    e.preventDefault();
    const z = ziel(e);
    if (!z) {
      aus();
      e.dataTransfer.dropEffect = 'none';
      return;
    }
    if (da !== z[0]) {
      aus();
      da = z[0];
      da.classList.add('auf');
    }
    e.dataTransfer.dropEffect = 'copy';
  });
  addEventListener('dragleave', e => {
    if (!e.relatedTarget) aus();
  });
  addEventListener('drop', e => {
    if (!LAP.matches) return;
    e.preventDefault();
    const z = ziel(e);
    aus();
    if (!z || !e.dataTransfer.files.length) return;
    const d = new DataTransfer();
    for (const f of z[1].multiple ? e.dataTransfer.files : [e.dataTransfer.files[0]]) d.items.add(f);
    z[1].files = d.files;
    z[1].dispatchEvent(new Event('change', { bubbles: true }));
  });
}
function renderMehrA() {
  lapKopf();
  const t = trip(),
    b = $('mehrA'),
    L = W_.list.filter(x => x !== t && !x.fertig && x.docs.length);
  b.hidden = !L.length;
  b.innerHTML = L.length
    ? `<b>Weitere offene Aufträge</b><div class="dl">${L.slice(0, 4)
        .map(x => {
          const o = x.docs.reduce((a, d) => a + Math.max(0, (d.n || 0) - (d.d || 0)), 0);
          return `<button data-t="${esc(x.id)}"><span>${esc(tripName(x))}<small class="mut" style="display:block">${o ? o + (o === 1 ? ' Punkt offen' : ' Punkte offen') : 'alles ausgefüllt'}</small></span></button>`;
        })
        .join('')}</div>${L.length > 4 ? `<p class="mut">und ${L.length - 4} weitere unter „Aufträge“</p>` : ''}`
    : '';
}
$('mehrA').onclick = e => {
  const b = e.target.closest('[data-t]');
  if (b) openTrip(b.dataset.t);
};
// Ablauf des Auftrags als Linie, nur am Laptop
function weg(t) {
  const E = t.docs.filter(d => d.eid && ZT.ein(d.eid)).map(d => ZT.ein(d.eid)),
    nb = t.docs.filter(d => d.kind !== 'bereit'),
    of = t.docs.reduce((a, d) => a + Math.max(0, (d.n || 0) - (d.d || 0)), 0),
    z = E.length && E.every(e => Object.keys(e.days).length && !ZT.laeuft(e) && !ZT.scDue(e) && !ZT.pauseOffen(e)),
    u = E.length && E.every(e => e.fin && ZT.kdOk(e)),
    r = RK && E.length ? !RK.missing(t).length : null;
  return [
    ['Arbeitsnachweis', !nb.length || E.length >= nb.length, nb.length && E.length < nb.length ? 'fehlt' : 'geladen', 'fill'],
    ['Zeiten', z, z ? 'eingetragen' : 'offen', 'time'],
    ['Bericht', !of, of ? of + (of === 1 ? ' Punkt offen' : ' Punkte offen') : 'vollständig', 'punkt'],
    ['Unterschriften', u, u ? 'vorhanden' : 'offen', 'time'],
    ['Reisekosten', r, r ? 'vollständig' : 'offen', 'rk'],
    ['Speichern', !!t.saved, t.saved ? 'gespeichert' : 'offen', 'out']
  ];
}
const WEGK = ['Nachweis', 'Zeiten', 'Bericht', 'Kunde', 'Reise', 'Speichern'];
function wegHtml() {
  const t = trip();
  if (!t || !ZT) return '';
  let j = 0;
  return `<ol class="weg">${weg(t)
    .map(
      ([n, ok, x, v], i) =>
        `<li class="${ok ? 'ok' : !j++ ? 'jetzt' : ''}"><button data-w="${v}" aria-label="${n}: ${x}"><i>${ok ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : ''}</i><b><span class="lang">${n}</span><span class="kurz">${WEGK[i]}</span></b><small>${x}</small></button></li>`
    )
    .join('')}</ol>`;
}
function renderNx() {
  if (W_) renderMehrA();
  const L = naechstes(),
    b = $('nxCard');
  badges(L);
  renderNoch();
  renderFr();
  b.hidden = !L.length;
  if (!L.length) {
    b.innerHTML = '';
    return;
  }
  b.innerHTML = `<div class="jd"><p class="mut">Jetzt dran</p><h2>${esc(L[0][0])}</h2>${
    L.length > 1
      ? `<small class="mut">${TX('Danach')}: ${L.slice(1, 3)
          .map(x => esc(TX(x[0])))
          .join(', ')}${L.length > 3 ? ' …' : ''}</small>`
      : ''
  }</div><button class="pri" data-n="0">${JDK[L[0][1]] || 'Weiter'}</button>${wegHtml()}`;
}
const JDK = { stamp: 'Ende nachtragen', time: 'Zu den Zeiten', safe: 'Jetzt prüfen', load: 'Datei laden', bad: 'Korrigieren', fill: 'Weiter ausfüllen', wi: 'Ansehen', box: 'Zuordnen', gps: 'Standort speichern', kunde: 'Unterschreiben lassen', rk: 'Zu den Reisekosten', out: 'Zum Abschluss' };
// Am Menüpunkt steht, wie viele Dinge dort fehlen
function badges(L) {
  for (const [i, z, n] of [
    ['zDot', ['time', 'safe', 'kunde', 'stamp'], 'Zeiten'],
    ['rDot', ['rk'], 'Reise']
  ]) {
    const F = L.filter(x => z.includes(x[1])),
      b = $(i);
    b.hidden = !F.length;
    b.textContent = F.length || '';
    const t = F.length ? 'Fehlt noch: ' + F.map(x => x[0]).join(', ') : '';
    b.parentNode.title = t;
    b.parentNode.setAttribute('aria-label', n + (F.length ? ' ' + F.length + '. ' + t : ''));
  }
}
// Abschluss: zuerst nur das, was bis zum Versand noch fehlt
// Dieselbe Liste wie in der Rückfrage vor dem Speichern
let nochL = [];
function renderNoch() {
  const b = $('noch'),
    t = trip();
  if (!b) return;
  nochL = t && t.docs.length ? missing().sort((x, y) => (x[3] === 'r' ? 0 : 1) - (y[3] === 'r' ? 0 : 1)) : [];
  const n = nochL.length,
    r = nochL.filter(x => x[3] === 'r').length,
    li = (x, i) =>
      `<li><button data-i="${i}"><i class="mkr ${x[3] === 'r' ? 'rot' : 'gelb'}"></i><span>${esc(x[0])}<small>${x[3] === 'r' ? '' : TX('Darf offen bleiben') + ', '}${esc(TX(x[4]))}</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></li>`;
  b.className = 'stp ' + (n ? '' : 'da');
  b.innerHTML =
    !t || !t.docs.length
      ? ''
      : n
        ? `<h2><i>1</i>Fehlt noch</h2><p class="mut">${r ? r + (r === 1 ? ' Punkt muss' : ' Punkte müssen') + ' noch erledigt werden.' : 'Nichts Wichtiges mehr. Gelbe Punkte dürfen offen bleiben.'}</p><ul class="ve klk">${nochL.slice(0, 5).map(li).join('')}</ul>${n > 5 ? `<details class="more"><summary>${n - 5} weitere</summary><ul class="ve klk">${nochL.slice(5).map((x, i) => li(x, i + 5)).join('')}</ul></details>` : ''}`
        : `<h2><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i>${t.saved ? 'Alles erledigt' : 'Nichts fehlt'}</h2>`;
}
$('noch').onclick = e => {
  const b = e.target.closest('[data-i]');
  if (b) missZu(nochL[+b.dataset.i]);
};
$('nxCard').onclick = async e => {
  const w = e.target.closest('[data-w]');
  if (w) {
    const v = w.dataset.w;
    if (v === 'punkt') setFocus(true);
    else if (v !== 'fill') view(v);
    else {
      ctxOpen = true;
      renderCtx();
      reveal($('ctx'));
    }
    return;
  }
  if (e.target.closest('[data-n]')) schritt(naechstes()[0]);
};
async function schritt(x) {
  const [, z, d, v] = x || [];
  if (!z) return;
  if (z === 'stamp') {
    ZT.setAct(v.e.id);
    view('time');
    ZT.nachtrag(v.e.id, v.k);
    return;
  }
  if (z === 'gps') {
    standort(akKey(ZT.src(ZT.ein(d.eid))));
    return;
  }
  if (d && d.id !== S.did) await openDoc(d.id);
  if (d && d.eid && ZT) ZT.setAct(d.eid);
  if (z === 'time' || z === 'rk' || z === 'out' || z === 'mw') view(z);
  else if (z === 'safe') {
    view('time');
    ZT.scOpen();
  } else if (z === 'kunde') {
    view('time');
    ZT.kunde(d.eid);
  } else if (z === 'load') {
    view('fill');
    setFocus(false);
    ctxOpen = true;
    renderCtx();
    reveal($('ctx'));
  } else if (z === 'wi') {
    view('fill');
    widerListe();
  } else if (z === 'box') {
    view('fill');
    setFocus(false);
    $('boxCard').scrollIntoView({ behavior: 'smooth' });
  } else {
    // Beim ersten Mal zuerst alles aus dem Arbeitsnachweis auf einer Seite bestätigen
    if (z === 'fill' && !S.kopfOk && kopfPunkte().length > 1 && !istZu()) return kopfSeite(true);
    view('fill');
    const j = z === 'bad' ? S.points.findIndex(p => !isDel(p) && isBad(p)) : openFrom(0);
    if (j >= 0) go(j);
  }
}
