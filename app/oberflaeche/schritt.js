/* Service Tool 2.19 – Schritt zurück, Seite leeren, Kapitel weglassen, Zeitraum im Kalender, Wischen zwischen den Seiten. */
// ---------- Schritt zurück: jede Änderung wird als Unterschied zum Stand davor gemerkt (nur im Arbeitsspeicher, bis zur Sperre) ----------
const SC = { basis: null, L: [], V: [], B: new Map(), dirty: false, aus: 0, halt: 0, klick: 0, view: 'fill', wr: false, t: 0, by: 0 },
  SC_MAX = 60,
  SC_MB = 120e6;
const scLeer = v =>
    v == null || v === '' || (Array.isArray(v) ? v.every(scLeer) : typeof v === 'object' ? Object.values(v).every(scLeer) : false),
  scKl = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const SC_S = ['tplName', 'points', 'ans', 'lang', 'chaps', 'del', 'job', 'extra', 'eid', 'sig', 'mw'],
  scS = () => {
    const o = { did: S.did, idx: S.idx };
    for (const k of SC_S) if (S[k] !== undefined) o[k] = S[k];
    return o;
  };
// Was die App selbst mitschreibt, ist kein eigener Schritt
const SC_D = /^(n|d|bad|pics|mess|kind|eid|lang|tpl|name|zr|h|sg|wi|mg|mu|zu|fs|sv|ok|se)$/;
const scIgn = {
  S: p => p[0] === 'set' || p[0] === 'idx' || p[0] === 'did' || (p[0] === 'mw' && p[1] === 'u') || (p[0] === 'ans' && p[2] === 'nl'),
  W: (p, a, b) =>
    /^(act|hist|bak|bakX|abl[A-Z]|abl|ablAus|verl|csvf|geo|anl|wz|v|log|arf|pmX)$/.test(p[0]) ||
    (p[0] === 'ak' &&
      p.length > 1 &&
      !(p.length === 2 && b === undefined) &&
      !(p.length > 2 && /^(gps|notiz|kal|str)$/.test(p[2])) &&
      p.length !== 2) ||
    (p[0] === 'ak' && p.length === 2 && a === undefined) ||
    (p[0] === 'list' && (p[2] === 'saved' || (p[2] === 'docs' && p.length > 4 && SC_D.test(p[4])))),
  Z: p => /^(act|v)$/.test(p[0])
};
function scDiff(a, b, ig, p = [], o = []) {
  if (a === b || (p.length && ig(p, a, b))) return o;
  const oa = a && typeof a === 'object',
    ob = b && typeof b === 'object';
  if (scLeer(a) && scLeer(b)) return o;
  if (oa && ob && Array.isArray(a) === Array.isArray(b) && (!Array.isArray(a) || a.length === b.length)) {
    const K = Array.isArray(a) ? a.map((_, i) => i) : [...new Set([...Object.keys(a), ...Object.keys(b)])];
    // Listen mit Kennung: andere Reihenfolge oder anderer Eintrag gilt als Ganzes
    if (Array.isArray(a) && a.some((x, i) => x && x.id && b[i] && x.id !== b[i].id)) {
      o.push([p, scKl(a), scKl(b)]);
      return o;
    }
    for (const k of K) scDiff(a[k], b[k], ig, [...p, k], o);
    return o;
  }
  o.push([p, scKl(a), scKl(b)]);
  return o;
}
function scSetz(r, p, v) {
  // Diese Namen würden nicht das Feld, sondern alle Objekte der App ändern
  if (p.some(k => k === '__proto__' || k === 'prototype' || k === 'constructor')) return;
  let o = r;
  for (let i = 0; i < p.length - 1; i++) {
    if (o[p[i]] == null || typeof o[p[i]] !== 'object') o[p[i]] = {};
    o = o[p[i]];
  }
  const k = p[p.length - 1];
  if (v === undefined && !Array.isArray(o)) delete o[k];
  else o[k] = scKl(v);
}
const scZ = () => (ZT && ZT.roh ? ZT.roh() : null);
function scBasis() {
  SC.dirty = false;
  if (!KEY || !W_) {
    SC.basis = null;
    return;
  }
  SC.basis = { S: scKl(scS()), W: scKl(W_), Z: scKl(scZ() || {}), act: W_.act };
}
function scWeg() {
  SC.basis = null;
  SC.L = [];
  SC.V = [];
  SC.B = new Map();
  SC.dirty = false;
  SC.by = 0;
  clearTimeout(SC.t);
  scKnopf();
}
function schmutz() {
  if (SC.aus) return;
  SC.dirty = true;
  clearTimeout(SC.t);
  SC.t = setTimeout(scNimm, 1100);
}
// Dateien, die ein Schritt löscht oder ersetzt, bleiben verschlüsselt im Arbeitsspeicher
SPEICHER.vorher = scDatei;
async function scDatei(k, weg) {
  if (SC.aus || !SC.basis || !/^(f|o|fo|x|dt|doc|al|zp):/.test(k)) return;
  const top = SC.L[SC.L.length - 1],
    m = weg && !SC.dirty && !SC.halt && top ? top.B : SC.B;
  if (m.has(k)) return;
  let alt = null;
  try {
    alt = await kget(k);
  } catch (e) {}
  if (m.has(k) || (!weg && alt && k.startsWith('doc:'))) return;
  m.set(k, alt || null);
  if (alt && alt.ct) SC.by += alt.ct.byteLength || 0;
  while (SC.by > SC_MB && SC.L.length > 1) scRaus();
}
function scRaus() {
  const s = SC.L.shift();
  for (const v of s.B.values()) if (v && v.ct) SC.by -= v.ct.byteLength || 0;
}
const scP = pid => (S.points || []).find(p => p.id === pid);
function scName(st) {
  const P = st.P,
    ps = P.S || [],
    sm = ps.find(x => x[0][0] === 'ans'),
    w = P.W.find(x => x[0][0] === 'list'),
    z = P.Z[0],
    l = (a, b) => (a && b ? b.length - a.length : 0),
    fort = (a, b) => (a || []).some(x => x && x.id && !(b || []).some(y => y && y.id === x.id));
  if (w && w[0].length === 1) {
    const n = l(w[1], w[2]);
    return fort(w[1], w[2]) ? 'Auftrag gelöscht' : n > 0 ? 'Auftrag angelegt' : 'Aufträge geändert';
  }
  if (w && w[0][2] === 'docs' && w[0].length === 3) {
    return fort(w[1], w[2]) ? 'Dokument gelöscht' : 'Dokument angelegt';
  }
  if (sm) {
    const p = scP(sm[0][1]),
      n = p ? p.label : '',
      f = ps.find(x => x[0][2] === 'files');
    if (f) {
      const d = l(f[1] || [], f[2] || []);
      if (d) return (d > 0 ? 'Datei hinzugefügt' : 'Datei entfernt') + (n ? ': ' + n : '');
    }
    return n || 'Eingabe';
  }
  if (ps.some(x => x[0][0] === 'del')) return 'Kapitel im Bericht';
  if (ps.some(x => x[0][0] === 'sig')) return 'Unterschrift';
  if (ps.some(x => x[0][0] === 'mw')) return 'Messwerte';
  if (w) return { rk: 'Reisekosten', box: 'Sammelmappe', fertig: 'Auftrag ins Archiv' }[w[0][2]] || 'Auftrag';
  if (z) return 'Zeiten';
  const q = P.W[0];
  if (q)
    return (
      {
        plan: 'Planung',
        bleche: 'Blechsatz',
        pm: 'Prüfmittel',
        regel: 'Wortdatenbank',
        wort: 'Wortdatenbank',
        fach: 'Wortdatenbank',
        own: 'Wortdatenbank',
        ak: 'Anlage',
        bau: 'Textbausteine',
        arx: 'Archiv',
        arz: 'Archiv',
        azh: 'Einstellung'
      }[q[0][0]] || 'Eingabe'
    );
  return ps.length ? 'Eingabe' : 'Weiter';
}
function scNimm() {
  clearTimeout(SC.t);
  if (SC.aus || SC.halt || !SC.dirty || !KEY || !W_ || SW) return;
  if (!SC.basis) {
    scBasis();
    return;
  }
  SC.dirty = false;
  const b = SC.basis,
    n = scS(),
    z = scZ() || {},
    gl = n.did === b.S.did,
    P = { W: scDiff(b.W, W_, scIgn.W), Z: scDiff(b.Z, z, scIgn.Z), S: gl ? scDiff(b.S, n, scIgn.S) : null },
    was = P.W.length + P.Z.length + (P.S || []).length,
    nav = !was && gl && n.idx !== b.S.idx && !!(S.points || []).length;
  if (was || nav) {
    const st = {
        P,
        did: b.S.did,
        didN: n.did,
        idx: b.S.idx || 0,
        idxN: n.idx || 0,
        act: b.act,
        actN: W_.act,
        view: SC.view,
        viewN: document.body.dataset.view,
        B: SC.B,
        nav,
        k: SC.klick,
        z: Date.now()
      },
      top = SC.L[SC.L.length - 1],
      key = q => ['W', 'Z', 'S'].map(r => (q.P[r] || []).map(x => r + x[0].join('/')).join()).join('|');
    st.t = nav ? 'Punkt ' + (b.S.idx + 1) : scName(st);
    SC.B = new Map();
    const eq = (x, y) => JSON.stringify(x) === JSON.stringify(y);
    if (
      SC.wr &&
      top &&
      was &&
      ['W', 'Z', 'S'].every(r => {
        const T = top.P[r] || [];
        return (P[r] || []).every(x =>
          T.some(y => y[0].join('/') === x[0].join('/') && (eq(y[1], x[2]) || (scLeer(y[1]) && scLeer(x[2]))))
        );
      })
    )
      SC.L.pop();
    // Tippen im selben Feld ist ein Schritt
    else if (
      top &&
      was &&
      top.k === st.k &&
      !top.nav &&
      top.did === st.did &&
      top.idx === st.idx &&
      !st.B.size &&
      key(top) === key(st) &&
      ['W', 'Z', 'S'].every(r => (P[r] || []).every(x => typeof x[2] !== 'object' && typeof x[2] !== 'boolean'))
    ) {
      for (const r of ['W', 'Z', 'S']) (P[r] || []).forEach((x, i) => (top.P[r][i][2] = x[2]));
      top.z = st.z;
    } else {
      SC.L.push(st);
      while (SC.L.length > SC_MAX) scRaus();
    }
    if (was) SC.V = [];
  }
  SC.wr = false;
  for (const [p, , v] of P.W) scSetz(b.W, p, v);
  for (const [p, , v] of P.Z) scSetz(b.Z, p, v);
  if (gl) {
    for (const [p, , v] of P.S) scSetz(b.S, p, v);
    b.S.idx = n.idx;
  } else b.S = scKl(n);
  b.act = W_.act;
  scKnopf();
}
function scKnopf() {
  const b = $('bZur');
  if (!b) return;
  const s = SC.L[SC.L.length - 1];
  b.disabled = !s;
  const t = 'Schritt zurück' + (s ? ': ' + s.t : '');
  b.setAttribute('aria-label', t);
  b.title = t;
}
// Mehrere Speichervorgänge als ein einziger Schritt
async function alsSchritt(fn) {
  scNimm();
  SC.halt++;
  try {
    return await fn();
  } finally {
    try {
      await saveQ;
    } catch (e) {}
    SC.halt--;
    SC.dirty = true;
    scNimm();
  }
}
// Nach einer Kundenunterschrift nur mit Bestätigung
async function scFrage(st, vor) {
  const S1 = (st.P.S || []).filter(x => x[0][0] !== 'sig'),
    hier = S.did === (vor ? st.didN : st.did),
    Z = scZ();
  let t = '';
  if ((st.P.S || []).some(x => x[0][0] === 'sig')) t = 'Dieser Schritt betrifft die Unterschrift des Kunden im Bericht.';
  else if (st.P.Z.some(x => x[0].includes('kd'))) t = 'Dieser Schritt betrifft die Unterschrift des Kunden im Arbeitsnachweis.';
  else if (hier && S1.length && S.sig && S.sig.h === stand())
    t = 'Der Kunde hat diesen Stand unterschrieben. Danach muss er neu unterschreiben.';
  else if (Z && st.P.Z.some(x => x[0][0] === 'list' && x[0][2] === 'days' && ZT.kdOk((Z.list || [])[x[0][1]])))
    t = 'Der Kunde hat diese Zeiten unterschrieben. Danach muss er neu unterschreiben.';
  if (
    t &&
    (await ask('Schritt wirklich zurücknehmen?', `<p>${t}</p>`, [
      ['x', 'Nichts ändern', 'pri'],
      ['ok', 'Trotzdem']
    ])) !== 'ok'
  )
    return false;
  if (hier && S1.length && istZu()) return await zuAuf();
  return true;
}
async function scWende(st, vor) {
  const v = x => (vor ? x[2] : x[1]),
    neuT = JSON.stringify([st.P.W, st.P.Z, st.P.S].map(L => (L || []).map(x => x[2]))),
    altT = JSON.stringify([st.P.W, st.P.Z, st.P.S].map(L => (L || []).map(x => x[1])));
  await storeCur();
  await saveQ;
  const nB = new Map();
  for (const [k, alt] of st.B) {
    const id = k.slice(k.indexOf(':') + 1),
      jetzt = await kget(k);
    if (alt) {
      nB.set(k, jetzt || null);
      await kput(k, alt.v === undefined ? await encB(k, await KR.auf(KEY, k, alt, true)) : alt);
    } else if (vor || (neuT.includes(id) && !altT.includes(id))) {
      nB.set(k, jetzt || null);
      if (jetzt) await kdel(k);
    }
  }
  for (const x of st.P.W) scSetz(W_, x[0], v(x));
  const Z = scZ();
  if (Z) for (const x of st.P.Z) scSetz(Z, x[0], v(x));
  const did = vor ? st.didN : st.did,
    act = vor ? st.actN : st.act;
  if (W_.list.some(t => t.id === act)) W_.act = act;
  else if (!trip() && W_.list[0]) W_.act = W_.list[0].id;
  if (did !== S.did || nB.has('doc:' + did)) {
    stopRec();
    S = did ? await loadDocState(did) : blankS();
    lastCur = '';
    ctxOpen = false;
    resetOut();
    tplBytes = did && S.tplName ? await getB('dt:' + did) : null;
  }
  if (st.P.S && S.did === did) {
    for (const x of st.P.S) scSetz(S, x[0], v(x));
    for (const k of ['ans', 'extra']) if (!S[k]) S[k] = fresh()[k];
    if (st.P.S.some(x => x[0][0] === 'tplName' || x[0][0] === 'points')) {
      lastCur = '';
      tplBytes = S.tplName ? await getB('dt:' + did) : null;
    }
  }
  S.idx = vor ? st.idxN : st.idx;
  for (const k in urls) {
    URL.revokeObjectURL(urls[k]);
    delete urls[k];
  }
  for (const k in rowsCache) delete rowsCache[k];
  nioAn = '';
  kLast = null;
  await queue(() => putJ('meta', snapS()));
  await storeCur();
  saveW();
  if (ZT && ZT.sichern) ZT.sichern();
  return { ...st, B: nB };
}
let scLauf = false;
async function schrittZurueck(vor) {
  if (!KEY || scLauf || SC.halt) return false;
  scLauf = true;
  try {
    const f = document.activeElement;
    if (f && /^(INPUT|TEXTAREA)$/.test(f.tagName)) f.blur();
    clearTimeout(normT);
    if (S.points.length && !$('txtBox').hidden) applyNorm(true);
    SC.dirty = true;
    scNimm();
    const L = vor ? SC.V : SC.L,
      st = L[L.length - 1];
    if (!st) {
      haken('Es gibt keinen Schritt zum Zurücknehmen');
      return false;
    }
    if (!(await scFrage(st, vor)) || !KEY) return false;
    SC.aus++;
    let r = null;
    try {
      r = await scWende(st, vor);
    } finally {
      if (!r) {
        SC.L = [];
        SC.V = [];
      }
      SC.aus--;
    }
    if (!KEY) return false;
    L.pop();
    (vor ? SC.L : SC.V).push(r);
    closeFull();
    SC.aus++;
    const v = vor ? st.viewN || st.view : st.view;
    if (document.body.dataset.view !== v) view(v);
    renderAll();
    neuZeig();
    if (v === 'fill' && (st.nav || (st.P.S || []).length) && cur()) setFocus(true);
    SC.aus--;
    scBasis();
    scKnopf();
    widerruf(
      (vor ? 'Wiederhergestellt: ' : 'Zurückgenommen: ') + (st.nav ? st.t : TX(st.t)),
      () => schrittZurueck(!vor),
      vor ? 'Schritt zurück' : 'Wiederherstellen',
      true
    );
    return true;
  } finally {
    scLauf = false;
  }
}
// Die letzten Schritte als Liste: Tippen nimmt alles bis dorthin zurück
function schrittListe() {
  SC.dirty = true;
  scNimm();
  const L = SC.L.map((s, i) => [s, i])
    .filter(([s]) => !s.nav)
    .reverse()
    .slice(0, 20);
  full(
    'Letzte Schritte',
    L.length
      ? `<p class="mut">Tippe auf einen Schritt, um ihn und alles danach zurückzunehmen. Die Liste gilt, bis die App gesperrt wird.</p><ul class="etl">${L.map(([s, i]) => `<li><button data-i="${i}"><b>${esc(TX(s.t))}</b><small>${new Date(s.z).toTimeString().slice(0, 5)}</small></button></li>`).join('')}</ul>`
      : '<p>Seit dem Entsperren hast du noch nichts geändert.</p>',
    [['Schließen', 'pri', () => closeFull()]]
  );
  $('fuIn').onclick = async e => {
    const b = e.target.closest('[data-i]');
    if (!b) return;
    const n = SC.L.length - +b.dataset.i;
    closeFull();
    for (let i = 0; i < n; i++) if (!(await schrittZurueck())) break;
  };
}
addEventListener(
  'click',
  () => {
    if (!KEY || !W_) return;
    if (!SC.basis) scBasis();
    else {
      SC.klick++;
      scNimm();
    }
    SC.view = document.body.dataset.view;
  },
  true
);
addEventListener(
  'keydown',
  () => {
    if (KEY && W_ && !SC.basis) scBasis();
  },
  true
);
{
  let lp = 0,
    lang = false;
  const b = $('bZur');
  b.onclick = () => {
    if (lang) {
      lang = false;
      return;
    }
    schrittZurueck();
  };
  b.addEventListener('pointerdown', () => {
    lang = false;
    clearTimeout(lp);
    lp = setTimeout(() => {
      lang = true;
      schrittListe();
    }, 600);
  });
  for (const x of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(x, () => clearTimeout(lp));
  b.oncontextmenu = e => {
    e.preventDefault();
  };
}

// ---------- Seite leeren und Kapitel weglassen ----------
const kapFest = n =>
  S.job.kind === 'wartung' &&
  S.points.some(p => p.chap === n && (p.lay === 'm' || p.lay === 'n' || p.type === 'check' || p.type === 'pick'));
const seiteAuto = p => !!ZT && !!ZT.srcFor(p) && !['', 'grund'].includes(ZT.srcFor(p));
const seiteVoll = p => {
  const a = S.ans[p.id];
  return (
    !!a &&
    (!!(a.text || '').trim() ||
      a.bad != null ||
      a.check != null ||
      !!(a.files || []).length ||
      (a.vals || []).some(x => x != null) ||
      (a.rows || []).some(r => r.some(c => String(c || '').trim())))
  );
};
function fussZeig() {
  rkFuss();
  const p = cur(),
    b = $('stFuss');
  if (!b) return;
  const zu = !p || istZu();
  $('bLeer').hidden = zu || !!S.set.werk || !seiteVoll(p) || seiteAuto(p);
  $('bOhne').hidden = zu || !!S.set.werk || !p.chap || isDel(p) || kapFest(p.chap);
  lzZeig();
  b.hidden = $('bLeer').hidden && $('bOhne').hidden && $('bLz').hidden;
}
// Seltene Aktionen liegen hinter dem Punkte-Menü
const mnu = an => {
  $('stMnu').hidden = !an;
  $('bKopf').hidden = !kopfPunkte().length;
  $('bMnu').setAttribute('aria-expanded', !!an);
};
$('bMnu').onclick = () => mnu($('stMnu').hidden);
$('stMnu').addEventListener('click', e => e.target.closest('button') && mnu(false));
async function seiteLeeren() {
  const p = cur();
  if (!p || istZu()) return;
  clearTimeout(normT);
  clearTimeout(kT);
  stopRec();
  await alsSchritt(async () => {
    const a = A(p.id);
    const F = a.files || [];
    S.ans[p.id] = { text: '', check: null, files: [] };
    if (p.lay === 'm') {
      nioAn = '';
      mR = 0;
      p.virt ? applyAnl() : nioSync();
    }
    if (F.length) await dropFiles({ files: F });
    if (S.mw && S.mw.f) for (const f of F) delete S.mw.f[f.id];
    kLast = null;
    $('ans').value = '';
    saveMeta();
    renderStep();
    renderList();
    schedPrev();
  });
  widerruf('Seite geleert', () => schrittZurueck(), 0, true);
}
async function kapOhne(name) {
  if (kapFest(name) || istZu()) return;
  const P = S.points.filter(p => p.chap === name),
    n = P.filter(isDone).length;
  if (
    (await ask(
      'Kapitel nicht in den Bericht?',
      `<p><b>${esc(name)}</b> fehlt dann im Dokument, in der PDF und im Inhaltsverzeichnis.</p>${
        P.length > 1
          ? `<p>Das betrifft ${P.length} Punkte: ${esc(
              P.slice(0, 6)
                .map(p => p.label)
                .join(', ')
            )}${P.length > 6 ? ' …' : ''}</p>`
          : ''
      }${n ? `<p class="note">${n === 1 ? '1 Punkt ist' : n + ' Punkte sind'} schon ausgefüllt. Die Eingaben bleiben gespeichert, falls du das Kapitel wieder aufnimmst.</p>` : ''}`,
      [
        ['x', 'Im Bericht lassen', 'pri'],
        ['ok', 'Weglassen']
      ]
    )) !== 'ok' ||
    !KEY
  )
    return;
  scNimm();
  setChap(name, true, false);
  if (document.body.dataset.view === 'fill' && isDel(cur())) {
    const j = S.points.findIndex((q, i) => i > S.idx && !isDel(q) && !isSkip(q));
    if (j >= 0) go(j);
  }
  SC.dirty = true;
  scNimm();
  widerruf('Kapitel weggelassen', () => setChap(name, false, false));
}
$('bLeer').onclick = seiteLeeren;
$('bOhne').onclick = () => {
  const p = cur();
  if (p && p.chap) kapOhne(p.chap);
};

// Reisekosten leeren
function rkFuss() {
  const t = trip(),
    b = $('rkWeg');
  if (b) b.hidden = !(RK && t && RK.started(t));
}
$('rkLeer').onclick = async () => {
  const t = trip();
  if (
    !t ||
    (await ask(
      'Reisekosten leeren?',
      '<p>Alle Angaben und Belege der Reisekosten in diesem Auftrag werden gelöscht. Berichte und Zeiten bleiben.</p>',
      [
        ['x', 'Behalten', 'pri'],
        ['ok', 'Leeren']
      ]
    )) !== 'ok' ||
    !KEY
  )
    return;
  await alsSchritt(async () => {
    for (const f of RK.fileIds(t)) queue(() => kdel('x:' + f));
    t.rk = {};
    saveW();
    renderAll();
    rkFuss();
  });
  widerruf('Reisekosten geleert', () => schrittZurueck(), 0, true);
};
$('rkBox').addEventListener('input', () => setTimeout(rkFuss, 50));

// ---------- Zeitraum im Kalender: erster Tipp Beginn, zweiter Tipp Ende ----------
let vbS = null;
const vbM = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
  vbT = (a, b) => Math.round((Date.parse(b + 'T12:00Z') - Date.parse(a + 'T12:00Z')) / 864e5) + 1;
function vbOffen(id) {
  const q = VB[id];
  if (!q || !$(q[0]) || $(q[0]).disabled) return;
  const v = $(q[0]).value,
    b = $(q[1]).value,
    m = (v || today()).slice(0, 7);
  vbS = { q, v, b: v && b >= v ? b : '', m, fertig: !!(v && b), z: document.activeElement };
  const k = $('vbK');
  k.hidden = false;
  vbMal();
  k.querySelector('button').focus();
}
function vbZu() {
  const k = $('vbK');
  if (k.hidden) return;
  k.hidden = true;
  k.innerHTML = '';
  const z = vbS && vbS.z;
  vbS = null;
  if (z && z.isConnected) z.focus();
}
function vbMal() {
  const s = vbS,
    [y, m] = s.m.split('-').map(Number),
    mo = (Y, M) => {
      const d = new Date(Y, M - 1, 1),
        n = new Date(Y, M, 0).getDate(),
        vor = (d.getDay() + 6) % 7;
      let h = `<div class="vbm"><b>${vbM[M - 1]} ${Y}</b><div class="vbg">${['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map(w => `<i>${w}</i>`).join('')}${'<span></span>'.repeat(vor)}`;
      for (let i = 1; i <= n; i++) {
        const k = Y + '-' + pad(M) + '-' + pad(i),
          f = ZT && ZT.holiday(k),
          w = (vor + i - 1) % 7,
          in_ = s.v && (s.b ? k >= s.v && k <= s.b : k === s.v);
        h += `<button data-t="${k}" class="${in_ ? 'in' : ''}${k === s.v ? ' v' : ''}${k === (s.b || s.v) && s.v ? ' b' : ''}${w > 4 ? ' we' : ''}${f ? ' ft' : ''}${k === today() ? ' hh' : ''}" aria-pressed="${!!in_}" aria-label="${isoDe(k)}${f ? ', ' + esc(f) : ''}"${f ? ` title="${esc(f)}"` : ''}>${i}</button>`;
      }
      return h + '</div></div>';
    },
    n2 = m === 12 ? [y + 1, 1] : [y, m + 1];
  $('vbK').innerHTML =
    `<div class="vbi" role="document"><div class="mh"><button class="iconbtn" data-b="-1" aria-label="Vormonat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><h2>${s.v ? (s.b ? 'Zeitraum gewählt' : 'Tippe auf das Ende') : 'Tippe auf den Beginn'}</h2><button class="iconbtn" data-b="1" aria-label="Nächster Monat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div>
  <p class="vbz" role="status">${s.v ? isoDe(s.v) + (s.b ? ` bis ${isoDe(s.b)}, ${vbT(s.v, s.b) === 1 ? '1 Tag' : vbT(s.v, s.b) + ' Tage'}` : ' bis …') : 'Erst der erste Tag, dann der letzte Tag. Für einen einzelnen Tag zweimal darauf tippen.'}</p><div class="vbw">${mo(y, m)}${mo(n2[0], n2[1])}</div><div class="row"><button data-x="1">Abbrechen</button><button class="pri" data-ok="1"${s.v && s.b ? '' : ' disabled'}>Übernehmen</button></div></div>`;
}
$('vbK').onclick = e => {
  if (e.target === $('vbK')) return vbZu();
  const b = e.target.closest('button');
  if (!b || !vbS) return;
  const s = vbS;
  if (b.dataset.x) return vbZu();
  if (b.dataset.b) {
    const d = new Date(+s.m.slice(0, 4), +s.m.slice(5) - 1 + +b.dataset.b, 1);
    s.m = d.getFullYear() + '-' + pad(d.getMonth() + 1);
    vbMal();
    $('vbK').querySelector(`[data-b="${b.dataset.b}"]`).focus();
    return;
  }
  if (b.dataset.t) {
    const t = b.dataset.t;
    if (!s.v || s.b || t < s.v) {
      s.v = t;
      s.b = '';
    } else s.b = t;
    vbMal();
    const q = $('vbK').querySelector(`[data-t="${t}"]`);
    if (q) q.focus();
    return;
  }
  if (b.dataset.ok && s.v && s.b) {
    const [a, c] = s.q,
      v = s.v,
      w = s.b;
    vbZu();
    $(a).value = v;
    $(c).value = w;
    for (const i of [c, a]) $(i).dispatchEvent(new Event('change', { bubbles: true }));
  }
};
$('vbK').addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    e.stopPropagation();
    vbZu();
  }
});

// ---------- Seiten nebeneinander wie auf dem Startbildschirm ----------
// Handy: Die fünf Bereiche liegen wirklich nebeneinander, und das Gerät selbst rollt sie. Es entscheidet über Richtung, Schwung und Einrasten,
// auch wenn die App gerade rechnet. Die App schaut nur nach, auf welcher Seite man gelandet ist.
const pgTab = v => PGM.matches && PGT.includes(v) && !document.body.classList.contains('schreib');
function rollMerk() {
  document.body.classList.toggle('roll', rollY() > 36);
}
// Welche Seite oder welcher Punkt kommt daneben? r: 1 = weiter, -1 = davor
const wiSeiten = () =>
  PGM.matches ? PGT : [...document.querySelectorAll('.tabbar [data-v]')].filter(b => b.offsetParent !== null).map(b => b.dataset.v);
const wiZiel = (r, punkt) => {
  const v = document.body.dataset.view,
    L = wiSeiten(),
    i = L.indexOf(v);
  if (punkt) {
    if ((A(cur().id) || {}).bad != null && r > 0) return null;
    let j = S.idx + r;
    while (j >= 0 && j < S.points.length && (isDel(S.points[j]) || isSkip(S.points[j]))) j += r;
    return S.points[j] ? { k: 'p', j } : r < 0 ? { k: 'ov', v: 'fill' } : { k: 'v', v: 'out' };
  }
  if (v === 'doc') return null;
  if (v === 'list') return r < 0 ? { k: 'v', v: 'fill' } : null;
  if (i < 0) return r < 0 ? { k: 'v', v: 'set' } : null;
  return L[i + r] ? { k: 'v', v: L[i + r] } : null;
};
const wiTu = z => {
  if (z.k === 'p') go(z.j);
  else if (z.k === 'ov') $('toOv').click();
  else {
    if (z.v === 'fill') setFocus(false);
    view(z.v);
  }
};
const wiMarke = v => {
  for (const b of document.querySelectorAll('.tabbar [data-v]')) {
    const c = b.dataset.v === v ? 'page' : 'false';
    if (b.getAttribute('aria-current') !== c) b.setAttribute('aria-current', c);
  }
};
const wiBlur = () => {
  const f = document.activeElement;
  if (f && /^(INPUT|TEXTAREA)$/.test(f.tagName) && f.closest('.app')) f.blur();
};
const wiSchritt = z => {
  wiBlur();
  if (SC.basis) {
    SC.view = document.body.dataset.view;
    SC.klick++;
    SC.dirty = true;
    scNimm();
  }
  wiTu(z);
};
let pgBau = () => {},
  pgKopf = () => {},
  pgLauf = () => false;
{
  const B = document.body,
    APP = document.querySelector('.app'),
    SS = $('secStep'),
    TB = document.querySelector('.tabbar'),
    AB = document.querySelector('.appbar');
  const seite = v => APP.querySelector(':scope>.view[data-view="' + v + '"]:not(.pgK)');
  // Jede Seite bekommt ihr eigenes Bild und ihre eigene Überschrift, damit beides mitläuft
  for (const n of APP.querySelectorAll(':scope>.view')) {
    const v = n.dataset.view;
    if (v === 'doc' || v === 'list') continue;
    const h = document.createElement('div'),
      k = document.createElement('div');
    h.className = 'held';
    h.setAttribute('aria-hidden', 'true');
    k.className = 'lapK';
    k.append(document.createElement('h1'), document.createElement('p'));
    n.prepend(h, k);
  }
  pgKopf = () => {
    if (!PGM.matches || !KEY) return;
    for (const k of APP.querySelectorAll(':scope>.view:not(.pgK)>.lapK')) {
      const t = kopfText(k.parentNode.dataset.view, false);
      t.forEach((x, i) => {
        const s = TX(x),
          n = k.children[i];
        if (n.textContent !== s) n.textContent = s;
      });
    }
  };
  // Im Bericht liegen links und rechts Abbilder der Nachbarpunkte. Nach dem Einrasten tritt der echte Punkt an ihre Stelle
  const neb = ['l', 'r'].map(x => {
    const d = document.createElement('div');
    d.className = 'view pgK';
    d.dataset.s = x;
    d.inert = true;
    d.setAttribute('aria-hidden', 'true');
    APP.append(d);
    return d;
  });
  let ids = null;
  const cssIds = () => {
    if (ids) return ids;
    ids = new Set();
    const f = L => {
      for (const r of L) {
        if (r.selectorText) for (const m of r.selectorText.matchAll(/#([\w-]+)/g)) ids.add(m[1]);
        if (r.cssRules) f(r.cssRules);
      }
    };
    for (const s of document.styleSheets)
      try {
        f(s.cssRules);
      } catch (e) {}
    return ids;
  };
  const abbild = n => {
    const c = n.cloneNode(true),
      q = 'input,textarea,select,canvas',
      X = n.querySelectorAll(q),
      Y = c.querySelectorAll(q),
      I = cssIds();
    for (const m of c.querySelectorAll('[name]')) m.removeAttribute('name');
    X.forEach((x, i) => {
      const y = Y[i];
      if (x.tagName === 'CANVAS') {
        if (x.width && x.height)
          try {
            y.getContext('2d').drawImage(x, 0, 0);
          } catch (e) {}
      } else if (x.type !== 'file') {
        y.value = x.value;
        if ('checked' in x) y.checked = x.checked;
      }
    });
    for (const m of [c, ...c.querySelectorAll('[id]')]) if (m.id && !I.has(m.id)) m.removeAttribute('id');
    return c;
  };
  const spicken = j => {
    const o = [S.idx, mR, gCur, gAsk],
      p = S.points[j];
    SC.aus++;
    try {
      S.idx = j;
      if (p.lay === 'g') {
        gCur = gFirstEmpty(p);
        gAsk = false;
      }
      if (p.lay === 'm') mR = mFirst(p);
      renderStep();
      return abbild(SS);
    } finally {
      [S.idx, mR, gCur, gAsk] = o;
      renderStep();
      SC.aus--;
    }
  };
  let key = '',
    ziel = [null, null],
    offenK = false,
    tK = 0,
    tL = 0,
    finger = false,
    meins = false,
    zuletzt = 0;
  const punkt = () => B.classList.contains('schreib') && B.dataset.view === 'fill' && S.points.length > 0 && !docEdit;
  const reihe = () =>
    B.classList.contains('pgT')
      ? PGT.map(seite)
      : B.classList.contains('pgP')
        ? [ziel[0] && neb[0], seite('fill'), ziel[1] && neb[1]].filter(Boolean)
        : [seite(B.dataset.view)].filter(Boolean);
  const jetzt = () => seite(B.dataset.view);
  const stell = () => {
    const i = reihe().indexOf(jetzt());
    if (i < 0) return;
    const x = i * APP.clientWidth;
    if (Math.abs(APP.scrollLeft - x) > 0.5) APP.scrollTo({ left: x, behavior: 'instant' });
  };
  function fuell() {
    clearTimeout(tK);
    if (!offenK || !punkt() || !PGM.matches) return;
    if (SS.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
    offenK = false;
    neb.forEach((d, i) => {
      const z = ziel[i];
      if (!z) {
        d.textContent = '';
        return;
      }
      d.dataset.view = z.v || 'fill';
      d.classList.toggle('pkt', z.k === 'p');
      try {
        if (z.k === 'p') {
          d.replaceChildren(spicken(z.j));
        } else {
          if (z.v === 'out') {
            syncDoc();
            renderOut();
          } else renderTrip();
          const c = abbild(seite(z.v));
          for (const s of c.querySelectorAll('#secStep')) s.remove();
          d.replaceChildren(...c.childNodes);
        }
      } catch (e) {
        d.textContent = '';
      }
      d.scrollTop = 0;
    });
  }
  pgBau = () => {
    const pg = PGM.matches,
      ta = pgTab(B.dataset.view) && !B.classList.contains('locked'),
      pu = pg && punkt(),
      k = [pg, ta, pu, B.dataset.view, pu ? S.did + '|' + S.idx : ''].join();
    if (k === key) return;
    key = k;
    clearTimeout(tL);
    B.classList.toggle('pgT', ta);
    B.classList.toggle('pgP', pu);
    for (const n of APP.querySelectorAll(':scope>.view:not(.pgK)')) n.inert = ta && n.dataset.view !== B.dataset.view;
    ziel = pu ? [wiZiel(-1, true), wiZiel(1, true)] : [null, null];
    neb.forEach((d, i) => {
      d.hidden = !ziel[i];
      d.textContent = '';
    });
    if (pu) {
      offenK = true;
      clearTimeout(tK);
      tK = setTimeout(fuell, 30);
    } else offenK = false;
    if (pg) {
      stell();
      for (const v of PGT) if (v !== B.dataset.view) seite(v).scrollTop = 0;
      pgKopf();
    }
    rollMerk();
  };
  // Gelandet: erst wenn die Seite genau eingerastet ist und kein Finger mehr zieht
  function land() {
    clearTimeout(tL);
    if (!PGM.matches || !KEY || !W_ || meins) return;
    const L = reihe(),
      W = APP.clientWidth,
      i = Math.round(APP.scrollLeft / W),
      n = L[i];
    if (!n || L.length < 2 || Math.abs(APP.scrollLeft - i * W) > 1.5) return;
    if (n === jetzt()) return wiMarke(B.dataset.view);
    meins = true;
    try {
      if (B.classList.contains('pgT')) wiSchritt({ k: 'v', v: n.dataset.view });
      else {
        clearTimeout(normT);
        applyNorm(true);
        const r = n === neb[0] ? -1 : 1,
          z = wiZiel(r, true);
        if (!z) {
          APP.scrollTo({ left: L.indexOf(jetzt()) * W, behavior: 'smooth' });
          stopBad();
        } else {
          wiSchritt(z);
          key = '';
          pgBau();
        }
      }
    } finally {
      meins = false;
    }
  }
  APP.addEventListener(
    'scroll',
    e => {
      if (e.target !== APP || !PGM.matches) return;
      clearTimeout(tL);
      const L = reihe();
      if (L.length < 2) return;
      const W = APP.clientWidth,
        x = APP.scrollLeft / W,
        i = Math.round(x),
        n = L[i];
      if (n && B.classList.contains('pgT')) {
        wiMarke(n.dataset.view);
        B.classList.toggle('roll', n.scrollTop > 36);
      }
      zuletzt = Date.now();
      tL = setTimeout(land, finger ? 500 : Math.abs(x - i) * W < 1.5 ? 50 : 160);
    },
    { passive: true }
  );
  APP.addEventListener('scrollend', e => {
    if (e.target === APP) land();
  });
  // Wird das Teil unter dem Finger gerade neu gezeichnet, kommt das Loslassen nur noch dort an. Deshalb hört es auch das Teil selbst
  const pgHoch = e => {
    finger = e.touches.length > 0;
    if (!finger && PGM.matches) {
      clearTimeout(tL);
      tL = setTimeout(land, 120);
    }
  };
  document.addEventListener(
    'touchstart',
    e => {
      finger = true;
      zuletzt = Date.now();
      for (const x of ['touchend', 'touchcancel']) e.target.addEventListener(x, pgHoch, { passive: true, once: true });
      if (!PGM.matches) return;
      land();
      if (offenK) fuell();
    },
    { passive: true, capture: true }
  );
  for (const x of ['touchend', 'touchcancel']) document.addEventListener(x, pgHoch, { passive: true, capture: true });
  pgLauf = () => PGM.matches && Date.now() - zuletzt < (finger ? 4000 : 700);
  document.addEventListener('focusout', () => {
    if (offenK) {
      clearTimeout(tK);
      tK = setTimeout(fuell, 60);
    }
  });
  // Auf der Leiste unten zur Seite streichen wechselt ebenfalls die Seite, auch aus dem Bericht heraus
  {
    let a = null;
    TB.addEventListener(
      'touchstart',
      e => {
        const t = e.touches[0];
        a = PGM.matches && e.touches.length === 1 && KEY ? [t.clientX, t.clientY] : null;
      },
      { passive: true }
    );
    TB.addEventListener('touchend', e => {
      const t = e.changedTouches[0],
        q = a;
      a = null;
      if (!q) return;
      const d = t.clientX - q[0];
      if (Math.abs(d) < 36 || Math.abs(d) < Math.abs(t.clientY - q[1])) return;
      const z = wiZiel(d < 0 ? 1 : -1, false);
      if (!z) return;
      if (e.cancelable) e.preventDefault();
      const L = reihe(),
        i = z.v ? L.indexOf(seite(z.v)) : -1;
      if (B.classList.contains('pgT') && i >= 0) APP.scrollTo({ left: i * APP.clientWidth, behavior: 'smooth' });
      else wiSchritt(z);
    });
  }
  new MutationObserver(() => pgBau()).observe(B, { attributes: true, attributeFilter: ['class', 'data-view'] });
  let bw = 0;
  new ResizeObserver(() => {
    if (APP.clientWidth && APP.clientWidth !== bw) {
      bw = APP.clientWidth;
      if (PGM.matches) stell();
    }
  }).observe(APP);
  new ResizeObserver(() => {
    const h = AB.getBoundingClientRect().height;
    if (h) document.documentElement.style.setProperty('--ab', h + 'px');
  }).observe(AB);
  PGM.addEventListener('change', () => {
    key = '';
    pgBau();
  });
  pgBau();
}
// ---------- Tablet quer und Laptop mit Touch: die Karte folgt dem Finger ----------
{
  let g = null,
    zu = 0,
    offen = null,
    letzt = null;
  const ruhig = matchMedia('(prefers-reduced-motion:reduce)'),
    NEIN = 'input[type=range],canvas,.paper,.mwp,.kwrap,#plG,#docSheet,.nowi',
    SS = $('secStep'),
    B = document.body,
    el = () => document.querySelector('.app>.view[data-view="' + B.dataset.view + '"]:not(.pgK)');
  const quer = t => {
      const L = [];
      for (let n = t; n && n !== B; n = n.parentElement)
        if (n.scrollWidth > n.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(n).overflowX)) L.push(n);
      return L;
    },
    rollt = (q, r) => q.quer.some(n => (r > 0 ? n.scrollLeft < n.scrollWidth - n.clientWidth - 2 : n.scrollLeft > 2));
  const T = (q, x, ms, ez) => {
    const n = q.n0;
    n.style.transition = ms ? `transform ${ms}ms ${ez},opacity ${ms}ms linear` : 'none';
    n.style.transform = x ? `translate3d(${x}px,0,0)` : '';
    n.style.opacity = x ? String(Math.max(0.3, 1 - (Math.abs(x) / innerWidth) * 0.8)) : '';
  };
  const rein = () => {
    for (const n of [SS, ...document.querySelectorAll('.app>.view')]) {
      n.style.transition = '';
      n.style.transform = '';
      n.style.opacity = '';
    }
    B.classList.remove('wi');
  };
  function fertig() {
    clearTimeout(zu);
    zu = 0;
    const o = offen;
    offen = null;
    if (o) o();
  }
  function wiFrei(q) {
    q.n.removeEventListener('touchmove', zieh);
    q.n.removeEventListener('touchend', los);
    q.n.removeEventListener('touchcancel', halt);
  }
  function an(q, x) {
    q.an = true;
    q.x = x;
    if (q.p) {
      wiBlur();
      clearTimeout(normT);
      applyNorm(true);
    }
    SC.view = B.dataset.view;
    SC.aus++;
    B.classList.add('wi');
  }
  document.addEventListener(
    'touchstart',
    e => {
      if (g) halt();
      if (PGM.matches || e.touches.length > 1) return;
      while (offen) fertig();
      if (
        !KEY ||
        !W_ ||
        !$('dlg').hidden ||
        !$('full').hidden ||
        !$('vbK').hidden ||
        docEdit ||
        B.classList.contains('locked') ||
        B.classList.contains('sucht') ||
        [...document.querySelectorAll('#zSafe.open')].some(n => n.getClientRects().length)
      )
        return;
      const t = e.touches[0],
        n = e.target;
      if (!n.closest) return;
      const leiste = !!n.closest('.tabbar,.appbar');
      if ((!leiste && !n.closest('.app')) || t.clientX < 16 || t.clientX > innerWidth - 16) return;
      if (!leiste && (n.closest(NEIN) || (n === document.activeElement && /^(INPUT|TEXTAREA)$/.test(n.tagName)))) return;
      const p = !leiste && !!n.closest('#secStep') && S.points.length > 0;
      g = {
        x: t.clientX,
        x0: t.clientX,
        y: t.clientY,
        sy: rollY(),
        quer: leiste ? [] : quer(n),
        an: false,
        p,
        n0: p ? SS : el(),
        d: 0,
        Z: {},
        L: [[t.clientX, e.timeStamp]],
        n
      };
      if (!g.n0) {
        g = null;
        return;
      }
      n.addEventListener('touchmove', zieh, { passive: false });
      n.addEventListener('touchend', los);
      n.addEventListener('touchcancel', halt);
    },
    { passive: true }
  );
  const ziel = (q, r) => (r in q.Z ? q.Z[r] : (q.Z[r] = wiZiel(r, q.p)));
  function zieh(e) {
    if (!g || e === letzt || e.touches.length !== 1) return;
    letzt = e;
    const q = g,
      t = e.touches[0],
      dx = t.clientX - q.x,
      dy = t.clientY - q.y;
    if (!q.an) {
      const X = Math.abs(dx),
        Y = Math.abs(dy);
      if (X < 8 && Y < 8) return;
      if (X < Y * 0.85) {
        q.steil = true;
        if (rollY() !== q.sy) q.roll = true;
        return;
      }
      if (q.steil && (X < 20 || q.roll || !e.cancelable)) return;
      if (rollt(q, dx < 0 ? 1 : -1)) {
        wiFrei(q);
        g = null;
        return;
      }
      an(q, t.clientX);
    }
    if (e.cancelable) e.preventDefault();
    const d = t.clientX - q.x;
    q.L.push([t.clientX, e.timeStamp]);
    if (q.L.length > 5) q.L.shift();
    q.r = d < 0 || (!d && dx < 0) ? 1 : -1;
    q.d = ziel(q, q.r) ? d : Math.sign(d) * innerWidth * 0.28 * (1 - Math.exp((-Math.abs(d) / innerWidth) * 1.6));
    if (!ruhig.matches) T(q, q.d);
  }
  const zurueck = q => {
    SC.aus--;
    schmutz();
    if (ruhig.matches) return rein();
    T(q, 0, 240, 'cubic-bezier(.2,.9,.3,1)');
    offen = rein;
    zu = setTimeout(fertig, 250);
  };
  function los(e) {
    const q = g;
    if (!q) return;
    g = null;
    wiFrei(q);
    if (!q.an) return;
    const a = q.L[0],
      b = q.L[q.L.length - 1],
      z = ziel(q, q.r),
      v = e.timeStamp - b[1] > 120 || b[1] <= a[1] ? 0 : (-(b[0] - a[0]) / (b[1] - a[1])) * q.r,
      x = Math.abs(q.d);
    if (!z || x < 4 || v < -0.12 || Math.max(x, (q.x0 - b[0]) * q.r) + v * 190 < 90) return zurueck(q);
    const tu = () => {
      SC.aus--;
      wiSchritt(z);
    };
    if (z.v) wiMarke(z.v);
    if (ruhig.matches) {
      rein();
      return tu();
    }
    T(q, -q.r * innerWidth * 0.5, 130, 'ease-in');
    offen = () => {
      rein();
      tu();
      const n = z.k === 'p' ? SS : el();
      if (!n) return;
      B.classList.add('wi');
      const k = { n0: n };
      T(k, q.r * innerWidth * 0.3);
      void n.offsetWidth;
      T(k, 0, 200, 'cubic-bezier(.2,.9,.3,1)');
      offen = rein;
      zu = setTimeout(fertig, 210);
    };
    zu = setTimeout(fertig, 130);
  }
  function halt() {
    const q = g;
    if (!q) return;
    g = null;
    wiFrei(q);
    if (q.an) zurueck(q);
  }
}
