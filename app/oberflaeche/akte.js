/* Service Tool 2.19 – Anzeige, Anlagenakte und Weltkarte, Fotos markieren */
// ---------- Anzeige: Farben und Größe ----------
let akK = null;
function anzeige() {
  const t = S.set.th || 'auto',
    g = !!S.set.gross,
    r = document.documentElement;
  r.style.colorScheme = t === 'auto' ? '' : t;
  r.classList.toggle('gross', g);
  for (const b of $('thSeg').children) b.setAttribute('aria-pressed', b.dataset.th === t);
  if (akK) akK.farben();
  $('sGross').checked = g;
  $('sInfo').checked = S.set.info !== false;
  document.body.classList.toggle('ohnei', S.set.info === false);
  document.body.classList.toggle('handschuh', !!S.set.werk);
  schutzZeig();
}
$('thSeg').onclick = e => {
  const b = e.target.closest('[data-th]');
  if (!b) return;
  S.set.th = b.dataset.th;
  saveMeta();
  anzeige();
};
const azS = () => ({ r: 11, t: 10, a: 1, ...((W_ && W_.azh) || {}) }),
  azZ = () => {
    const o = azS();
    $('azA').checked = !!o.a;
    $('azM2').checked = !!o.m;
    $('azR').value = String(o.r).replace('.', ',');
    $('azT').value = String(o.t).replace('.', ',');
  };
$('secAz').addEventListener('toggle', () => W_ && azZ());
$('secAz').onchange = () => {
  const r = parseFloat($('azR').value.replace(',', '.')),
    t = parseFloat($('azT').value.replace(',', '.'));
  if (!(r >= 0 && r <= 24 && t > 0 && t <= 24)) {
    $('azM').textContent = 'Bitte Stunden zwischen 0 und 24 eintragen.';
    return;
  }
  $('azM').textContent = '';
  W_.azh = { r, t, a: $('azA').checked ? 1 : 0, ...($('azM2').checked ? { m: 1 } : {}) };
  saveW();
  if (ZT) ZT.render && ZT.render();
  haken('Gespeichert');
};
$('sInfo').onchange = e => {
  S.set.info = e.target.checked;
  saveMeta();
  anzeige();
};
$('sGross').onchange = e => {
  S.set.gross = e.target.checked;
  saveMeta();
  anzeige();
  fitDoc();
};

// ---------- Anlagenakte ----------
// W_.ak: je Anlage {kunde,projekt,anlage,typ,ort,land,cc,pos (aus dem Ortsnamen),gps (gemessen),kal,notiz,b:[Besuche]}
const KA = window.IMSKarte;
const akKey = x => (x && x.firma ? (x.anlage || x.projekt ? [x.firma, x.projekt, x.anlage] : [x.firma, x.stadt, '']).join('|') : '');
const akCur = () => {
  const e = S.eid && ZT && ZT.ein(S.eid);
  return e && W_ && W_.ak ? W_.ak[akKey(ZT.src(e))] || null : null;
};
const akName = a => [a.kunde, a.anlage && 'Anlage ' + a.anlage].filter(Boolean).join(', ') || 'Ohne Namen',
  akPos = a => a.gps || a.pos || null,
  isoDe = d => (d ? d.split('-').reverse().join('.') : '');
const akBy = p =>
  p.by === 'gps'
    ? 'gemessen, etwa ' + p.acc + ' m genau'
    : p.by === 'foto'
      ? 'aus einem Foto übernommen' + (p.acc ? ', etwa ' + p.acc + ' m genau' : '')
      : 'von Hand eingetragen';
function akSync() {
  if (!W_ || !KEY || !ZT) return;
  const M = (W_.ak = W_.ak || {}),
    vor = JSON.stringify(M);
  for (const e of ZT.alle()) {
    const x = ZT.src(e);
    if (!x.firma) continue;
    let k = akKey(x);
    const da = Object.keys(M).find(q => M[q].b.some(b => b.e === e.id));
    if (e.arch && da) k = da;
    if (da && da !== k) {
      const b = M[da].b.find(q => q.e === e.id);
      M[da].b = M[da].b.filter(q => q !== b);
      if (!M[da].b.length && !M[da].gps && !M[da].man && !M[da].notiz && !M[da].kal && !M[da].str) delete M[da];
      (M[k] = M[k] || { b: [] }).b.push(b);
    }
    const a = (M[k] = M[k] || { b: [] }),
      l = ZT.landOf(e),
      n = l ? ZT.landName(l.n) || '' : '';
    if (!e.arch || !a.kunde)
      Object.assign(a, {
        kunde: x.firma,
        projekt: x.projekt || a.projekt || '',
        anlage: x.anlage || a.anlage || '',
        typ: x.typ || a.typ || ''
      });
    if (x.stadt && x.stadt !== a.ort) {
      a.ort = x.stadt;
      delete a.pos;
      delete a.px;
    }
    if (n && n !== a.land) {
      a.land = n;
      a.cc = ZT.landCode(n);
      delete a.px;
    }
    const D = Object.keys(e.days).map(ZT.dk).sort();
    let b = a.b.find(q => q.e === e.id);
    if (!b) a.b.push((b = { e: e.id }));
    const d = W_.list
      .flatMap(t => t.docs)
      .filter(q => q.eid === e.id)
      .map(q => KN[q.kind])
      .filter(Boolean);
    Object.assign(b, { nr: x.einsatz || e.nr || b.nr || '', von: D[0] || b.von || '', bis: D[D.length - 1] || b.bis || '' });
    if (d.length) b.art = [...new Set(d)].join(', ');
    a.b.sort((p, q) => (q.bis || '9').localeCompare(p.bis || '9'));
  }
  if (JSON.stringify(M) !== vor) saveW();
  kpMerk();
  akOrte();
}
// Orte ohne gemessenen Standort aus dem Ortsverzeichnis ergänzen
let akO = null;
const akOrte = () =>
  akO ||
  (akO = (async () => {
    try {
      for (const a of Object.values(W_.ak || {})) {
        if (a.pos || a.gps || a.px || !a.ort) continue;
        const f = await KA.finde(a.ort, a.cc || '', 5),
          q = f[0];
        if (!W_) return;
        if (q && (a.cc || f.every(x => x.cc === q.cc))) {
          a.pos = { lat: q.lat, lon: q.lon };
        } else a.px = 1;
        saveW();
      }
      if (document.body.dataset.view === 'akte') akDraw();
    } catch (e) {
    } finally {
      akO = null;
    }
  })());
function akBesuch(h) {
  akSync();
  const a = akCur(),
    b = a && a.b.find(q => q.e === S.eid);
  if (!b) return;
  const art = S.job.kind === 'wartung' ? 'w' : 'b';
  b.off = {
    ...(b.off || {}),
    [art]: h.grp
      .filter(g => SELG.test(g.art))
      .flatMap(g => g.p.map(x => (g.art === 'nio' ? 'Nicht i.O.: ' : g.art === 'nb' ? 'Nicht gemacht: ' : '') + AN.zeile(x)))
      .slice(0, 60)
  };
  if (h.mw && h.mw.length) b.mess = h.mw;
}
const kalAm = a => {
    if (!a.kal || !a.kal.d) return null;
    const [y, m, d] = a.kal.d.split('-').map(Number),
      t = new Date(y, m - 1 + (+a.kal.m || 12), 1);
    t.setDate(Math.min(d, new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()));
    return t;
  },
  kalTage = a => {
    const t = kalAm(a);
    return t ? Math.round((t - new Date(new Date().toDateString())) / 864e5) : null;
  };
const kalTxt = n =>
  n < 0
    ? 'Kalibrierung überfällig seit ' + -n + (n === -1 ? ' Tag' : ' Tagen')
    : n === 0
      ? 'Kalibrierung heute fällig'
      : 'Kalibrierung fällig in ' + n + (n === 1 ? ' Tag' : ' Tagen');
function akTag() {
  const a = akCur();
  if (!a) return '';
  const n = kalTage(a);
  return n != null && n <= 30
    ? `<span class="tags"><em class="no">${kalTxt(n)}</em></span>`
    : a.gps
      ? '<span class="tags"><em class="ok">Standort gespeichert</em></span>'
      : '';
}
function renderKal() {
  const b = $('kalCard'),
    L = Object.entries((W_ && W_.ak) || {})
      .map(([k, a]) => [k, a, kalTage(a)])
      .filter(x => x[2] != null && x[2] <= 30)
      .sort((p, q) => p[2] - q[2]);
  b.hidden = !L.length;
  b.innerHTML = L.length
    ? `<b>Kalibrierung fällig</b><div class="dl">${L.slice(0, 4)
        .map(
          ([k, a, n]) =>
            `<button class="${n < 0 ? 'r' : 'y'}" data-k="${esc(k)}"><span>${esc(akName(a))}<small class="mut" style="display:block">${kalTxt(n)}</small></span></button>`
        )
        .join('')}</div>`
    : '';
}
$('kalCard').onclick = e => {
  const b = e.target.closest('[data-k]');
  if (b) openAk(b.dataset.k);
};
function akMake() {
  if (!akK && $('akMap').offsetParent !== null)
    akK = KA.karte($('akMap'), {
      onPin: p => (p.length === 1 ? openAk(p[0].k) : akMehr(p)),
      onLand: L => {
        const n = $('akLn');
        if (n) {
          n.textContent = L.length;
          n.nextElementSibling.textContent = L.length === 1 ? 'Land' : 'Länder';
        }
      },
      onErr: e => ($('akM').textContent = fehlerText(e))
    });
}
function akShow() {
  akSync();
  akMake();
  akDraw(true);
}
function akHide() {
  if (akK) {
    akK.ende();
    akK = null;
  }
}
const akMehr = async p => {
  const v = await ask(
    p.length + ' Anlagen hier',
    '<div class="dl">' + p.map((q, i) => `<button data-v="${i}"><span>${esc(q.t)}</span></button>`).join('') + '</div>',
    [['x', 'Schließen', 'pri']]
  );
  if (v != null && v !== 'x') openAk(p[+v].k);
};
function akDraw(neu) {
  if (!W_) return;
  const M = Object.entries(W_.ak || {}),
    q = $('akS').value.trim().toLowerCase(),
    P = M.filter(([, a]) => akPos(a)).map(([k, a]) => ({
      k,
      lat: akPos(a).lat,
      lon: akPos(a).lon,
      t: akName(a),
      gps: !!a.gps,
      plan: !a.man && !a.b.some(b => b.von)
    }));
  const nE = M.reduce((s, x) => s + x[1].b.filter(b => b.von || x[1].man).length, 0);
  $('akStat').innerHTML =
    `<div><b>${M.length}</b><span>${M.length === 1 ? 'Anlage' : 'Anlagen'}</span></div><div><b id="akLn">0</b><span>Länder</span></div><div><b>${nE}</b><span>${nE === 1 ? 'Einsatz' : 'Einsätze'}</span></div>`;
  if (akK) {
    akK.setz(P);
    if (neu) setTimeout(() => akK && akK.alle(), 60);
  }
  const L = M.filter(
    ([, a]) => !q || [a.kunde, a.anlage, a.ort, a.land, a.projekt, a.typ, ...a.b.map(b => b.nr)].join(' ').toLowerCase().includes(q)
  ).sort((x, y) => ((y[1].b[0] || {}).bis || '').localeCompare((x[1].b[0] || {}).bis || ''));
  $('akL').innerHTML =
    L.map(([k, a]) => {
      const b = a.b[0] || {},
        n = kalTage(a);
      return `<li><button data-k="${esc(k)}"><span class="akI" data-i="${esc(k)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h13v3H7v10h10v3H4zM9 12h13M13 7v10"/></svg></span><span><b>${esc(akName(a))}</b><br><span class="s">${esc([[a.ort, a.land].filter(Boolean).join(', '), b.bis ? 'zuletzt ' + isoDe(b.bis) : a.man ? 'Datum nicht eingetragen' : 'geplant', !akPos(a) ? 'Ort nicht gefunden' : ''].filter(Boolean).join(' · '))}</span></span>${akZ(a, n)}</button></li>`;
    }).join('') ||
    `<li class="mut" style="padding:12px 0">${q ? 'Nichts gefunden.' : 'Noch keine Anlagen. Sie kommen mit dem ersten Arbeitsnachweis von selbst dazu.'}</li>`;
  akFotos(L);
}
// Zustand der Anlage: Kalibrierfrist, dann offene Punkte vom letzten Besuch
function akZ(a, n) {
  const l = a.b.find(b => b.off),
    o = l ? Object.values(l.off).flat().length : 0;
  return n != null && n < 0
    ? '<span class="akz b">Kalibrierung überfällig</span>'
    : n != null && n <= 30
      ? `<span class="akz w">Kalibrierung in ${n === 1 ? '1 Tag' : n + ' Tagen'}</span>`
      : o
        ? `<span class="akz w">${o === 1 ? '1 Punkt' : o + ' Punkte'} offen</span>`
        : l
          ? '<span class="akz">nichts offen</span>'
          : '';
}
async function akFotos(L) {
  const A = arListe(),
    W = L.slice(0, 30)
      .map(([k, a]) => [k, A.filter(x => x.D.length && x.anl && x.anl === a.anlage && vKd(x.n, a.kunde))])
      .filter(x => x[1].length);
  await arCover(W.flatMap(x => x[1].slice(0, 2)));
  if (!KEY) return;
  for (const [k, X] of W) {
    const u = X.map(x => AR.cov[x.key]).find(Boolean),
      e = u && [...$('akL').querySelectorAll('[data-i]')].find(e => e.dataset.i === k);
    if (e) {
      e.style.backgroundImage = `url(${u})`;
      e.classList.add('foto');
    }
  }
}
$('akGo').onclick = () => view('akte');
$('plGo').onclick = () => view('plan');
$('plBack').onclick = () => view('set');
$('akBack').onclick = () => view('set');
$('akSeg').onclick = e => {
  const b = e.target.closest('[data-ak]');
  if (!b) return;
  document.body.classList.toggle('akmap', b.dataset.ak === 'map');
  for (const x of $('akSeg').children) x.setAttribute('aria-pressed', x === b);
  akMake();
  akDraw(true);
};
$('kPlus').onclick = () => akK && akK.zoom(2);
$('kMin').onclick = () => akK && akK.zoom(0.5);
$('kAll').onclick = () => akK && akK.alle();
$('akS').oninput = () => akDraw();
$('akL').onclick = e => {
  const b = e.target.closest('[data-k]');
  if (b) openAk(b.dataset.k);
};
const akSave = () => {
  saveW();
  if (document.body.dataset.view === 'akte') akDraw();
  else if (W_) renderAltC();
};
// Kleine Excel-Datei: erste Zeile fett, Zahlen als Zahlen
async function miniX(rows, w, fett) {
  const M = 'http://schemas.openxmlformats.org/',
    X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    ct = 'application/vnd.openxmlformats-officedocument.spreadsheetml.',
    z = new JSZip(),
    col = i => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26));
  zipTime();
  z.file(
    '[Content_Types].xml',
    X +
      `<Types xmlns="${M}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${ct}worksheet+xml"/></Types>`
  );
  z.file(
    '_rels/.rels',
    X +
      `<Relationships xmlns="${M}package/2006/relationships"><Relationship Id="rId1" Type="${M}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`
  );
  z.file(
    'xl/workbook.xml',
    X +
      `<workbook xmlns="${M}spreadsheetml/2006/main" xmlns:r="${M}officeDocument/2006/relationships"><sheets><sheet name="${TX('Koordinaten')}" sheetId="1" r:id="rId1"/></sheets></workbook>`
  );
  z.file(
    'xl/_rels/workbook.xml.rels',
    X +
      `<Relationships xmlns="${M}package/2006/relationships"><Relationship Id="rId1" Type="${M}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${M}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`
  );
  z.file(
    'xl/styles.xml',
    X +
      `<styleSheet xmlns="${M}spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.000000"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf fontId="0" xfId="0"/><xf fontId="1" xfId="0" applyFont="1"/><xf fontId="0" numFmtId="164" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Standard" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
  );
  z.file(
    'xl/worksheets/sheet1.xml',
    X +
      `<worksheet xmlns="${M}spreadsheetml/2006/main"><cols>${w.map((x, i) => `<col min="${i + 1}" max="${i + 1}" width="${x}" customWidth="1"/>`).join('')}</cols><sheetData>${rows
        .map(
          (q, i) =>
            `<row r="${i + 1}">${q
              .map((v, j) => {
                const st = (fett === 'spalte' ? j === 0 : i === 0) ? 1 : typeof v === 'number' && !Number.isInteger(v) ? 2 : 0,
                  at = `r="${col(j)}${i + 1}" s="${st}"`;
                return v === '' || v == null
                  ? ''
                  : typeof v === 'number'
                    ? `<c ${at}><v>${v}</v></c>`
                    : `<c ${at} t="inlineStr"><is><t xml:space="preserve">${xe(TX(v))}</t></is></c>`;
              })
              .join('')}</row>`
        )
        .join('')}</sheetData></worksheet>`
  );
  return z.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: ct + 'sheet' });
}
// Datei „Koordinaten <Projekt> <Anlage>“ für den Auftragsordner, sobald der Standort gemessen oder eingetragen ist
async function koordDatei(eid) {
  akSync();
  const e = ZT.ein(eid),
    x = e && ZT.src(e),
    a = x && (W_.ak || {})[akKey(x)],
    p = a && a.gps;
  if (!p) return null;
  const R = [
    ['Name der Anlage', p.name || akName(a)],
    ['Kunde', x.firma],
    ['Anlagennummer', x.anlage],
    ['Projektnummer', x.projekt],
    ['Anlagentyp', x.typ],
    ['Adresse', [x.strasse, x.ort].filter(Boolean).join(', ')],
    ['Land', a.land],
    ['Standortkoordinaten', p.lat.toFixed(6) + ', ' + p.lon.toFixed(6)],
    ['Breitengrad', p.lat],
    ['Längengrad', p.lon],
    ['Genauigkeit', akBy(p)],
    ['Gespeichert am', isoDe(p.d)],
    ['Einsatz', x.einsatz]
  ].filter(r => r[1] !== '' && r[1] != null);
  return {
    dir: '',
    name: safeName(TX('Koordinaten') + ' ' + [x.projekt, x.anlage].filter(Boolean).join(' ')) + '.xlsx',
    data: await miniX(R, [24, 60], 'spalte')
  };
}
$('akCsv').onclick = () => {
  const M = Object.values(W_.ak || {});
  if (!M.length) {
    $('akM').textContent = 'Es gibt noch keine Anlagen.';
    return;
  }
  const R = [
    [
      'Kunde',
      'Anlage',
      'Projekt',
      'Anlagentyp',
      'Ort',
      'Land',
      'Breitengrad',
      'Längengrad',
      'Koordinaten',
      'Genauigkeit (m)',
      'Herkunft',
      'Gemessen am',
      'Letzter Einsatz',
      'Einsätze',
      'Kalibrierung fällig',
      'Notiz'
    ],
    ...M.map(a => {
      const p = akPos(a);
      return [
        (a.gps && a.gps.name) || a.kunde,
        a.anlage,
        a.projekt,
        a.typ,
        a.ort,
        a.land,
        p ? p.lat : '',
        p ? p.lon : '',
        p ? p.lat.toFixed(6) + ', ' + p.lon.toFixed(6) : '',
        (a.gps && a.gps.acc) || '',
        a.gps ? { gps: 'gemessen', foto: 'aus Foto' }[a.gps.by] || 'von Hand' : p ? 'nur Ortsmitte' : 'fehlt',
        a.gps ? isoDe(a.gps.d) : '',
        isoDe((a.b[0] || {}).bis),
        a.b.length,
        kalAm(a) ? kalAm(a).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '',
        a.notiz || ''
      ];
    })
  ];
  miniX(R, [34, 12, 12, 20, 20, 16, 14, 14, 26, 14, 14, 14, 14, 10, 18, 40]).then(b => {
    download('Standortkoordinaten alle Anlagen ' + today() + '.xlsx', b);
    $('akM').textContent = (M.length === 1 ? '1 Anlage' : M.length + ' Anlagen') + ' gespeichert.';
  });
};
// Verlauf von Linearitätsfehler und größter Abweichung über die Besuche
function akVerlauf(a) {
  const B = a.b.filter(b => b.mess && b.bis).sort((x, y) => x.bis.localeCompare(y.bis)),
    N = [...new Set(B.flatMap(b => b.mess.map(m => (m.v ? m.n || '' : ''))))];
  if (!B.length) return '<p class="mut">Noch keine Messwerte mit Soll und Ist gespeichert.</p>';
  return N.map(n => {
    const P = B.map(b => [
      b,
      b.mess.find(m => (m.v ? (m.n || '') === n : !n || N.length === 1)) || (!n || N.length === 1 ? b.mess[0] : null)
    ])
      .filter(x => x[1] && x[1].nl != null)
      .map(([b, m]) => ({ d: b.bis, nl: m.nl, mx: Math.abs((m.v ? m.mi : m.mx) ?? 0), m }));
    if (!P.length) return n ? `<p class="mut">${esc(n)}: zu wenige Dicken für die Linearität.</p>` : '';
    const mx = Math.max(...P.flatMap(p => [p.nl, p.mx]), 0.001) * 1.15,
      X = i => (P.length === 1 ? 180 : 44 + (i / (P.length - 1)) * 280),
      Y = v => 140 - (v / mx) * 125,
      li = (k, c) =>
        `<path d="M${P.map((p, i) => X(i).toFixed(1) + ' ' + Y(p[k]).toFixed(1)).join('L')}" fill="none" stroke="${c}" stroke-width="2"/>` +
        P.map((p, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(p[k]).toFixed(1)}" r="3.5" fill="${c}"/>`).join(''),
      f = P[0],
      l = P[P.length - 1],
      dr = l.nl - f.nl;
    // Kanäle, die über mindestens drei Besuche stetig in dieselbe Richtung laufen
    const C = P.filter(p => p.m.c).map(p => p.m.c),
      T =
        C.length > 2
          ? Object.keys(C[C.length - 1])
              .map(k => [
                k,
                C.slice(-4)
                  .map(c => c[k])
                  .filter(v => v != null)
              ])
              .filter(
                ([, v]) =>
                  v.length > 2 &&
                  Math.abs(v[v.length - 1] - v[0]) > 0.05 &&
                  v.slice(1).every((x, i) => (x - v[i]) * (v[v.length - 1] - v[0]) > 0)
              )
          : [],
      U = { ok: 'in Ordnung', aus: 'außerhalb', prüf: 'prüfen' };
    return `${n ? `<h3>${esc(n)}</h3>` : ''}<svg viewBox="0 0 340 170" class="kurve" role="img" aria-label="Verlauf der Messgenauigkeit"><line x1="38" x2="330" y1="140" y2="140" class="k0"/><text x="34" y="${Y(mx / 1.15) + 4}" text-anchor="end">${esc(AN.f(mx / 1.15, 2))}</text><text x="34" y="144" text-anchor="end">0</text>${li('mx', '#d9730d')}${li('nl', '#0a65ab')}${P.map((p, i) => (i === 0 || i === P.length - 1 ? `<text x="${X(i)}" y="160" text-anchor="${P.length === 1 ? 'middle' : i ? 'end' : 'start'}">${isoDe(p.d)}</text>` : '')).join('')}</svg><p class="mut kl"><i style="background:#0a65ab"></i>Linearitätsfehler <i style="background:#d9730d"></i>größte Abweichung der Dicke, beides in %.</p>${l.m.u ? `<p>Letztes Ergebnis: <b>${U[l.m.u] || ''}</b>, ${l.m.aus} von ${l.m.k} Messungen außerhalb.</p>` : ''}${P.length > 1 ? `<p>${Math.abs(dr) <= Math.max(0.01, f.nl * 0.1) ? 'Die Linearität ist seit ' + isoDe(f.d) + ' praktisch gleich geblieben.' : 'Seit ' + isoDe(f.d) + ' ist der Linearitätsfehler um ' + AN.f(Math.abs(dr), 3) + ' Prozentpunkte ' + (dr > 0 ? 'gestiegen.' : 'gesunken.')}</p>` : ''}${
      T.length
        ? `<p class="note"><b>Laufen stetig weg:</b> ${T.slice(0, 8)
            .map(([k, v]) => 'Kanal ' + k + ' (' + v.map(x => (x > 0 ? '+' : '') + AN.f(x, 3)).join(' → ') + ' %)')
            .join(', ')}</p>`
        : ''
    }`;
  }).join('');
}
// Das Wichtigste vor dem Einsatz auf einen Blick
function akBlick(a, n, O, lz) {
  const l = [...a.b].filter(b => b.bis).sort((x, y) => y.bis.localeCompare(x.bis))[0],
    m = [...a.b].filter(b => b.mess && b.mess[0] && b.bis).sort((x, y) => y.bis.localeCompare(x.bis))[0],
    U = { ok: ['in Ordnung', ''], aus: ['außerhalb', 'rot'], prüf: ['prüfen', 'gelb'] },
    u = m && (m.mess.map(x => x.u).find(x => x === 'aus') || m.mess.map(x => x.u).find(x => x === 'prüf') || m.mess[0].u),
    k = (t, w, s, c) => `<div class="${c || ''}"><small>${t}</small><b>${w}</b><span>${s}</span></div>`;
  return `<section class="card"><h2>Auf einen Blick</h2><div class="mwk akb">${k('Letzter Besuch', l ? isoDe(l.bis) : '–', l ? esc([l.art, l.nr].filter(Boolean).join(', ')) : 'noch keiner')}${k('Offene Punkte', lz ? O.length : '–', lz ? (O.length ? 'vom letzten Mal' : 'nichts offen') : 'noch nichts gemerkt', O.length ? 'gelb' : '')}${k('Kalibrierung', n == null ? '–' : n < 0 ? 'überfällig' : n + (n === 1 ? ' Tag' : ' Tage'), n == null ? 'kein Termin eingetragen' : n < 0 ? 'seit ' + kalAm(a).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : 'bis ' + kalAm(a).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }), n == null ? '' : n < 0 ? 'rot' : n <= 30 ? 'gelb' : '')}${k('Letzte Messung', u && U[u] ? U[u][0] : '–', m ? isoDe(m.bis) : 'keine gespeichert', u && U[u] ? U[u][1] : '')}</div></section>`;
}
function openAk(k) {
  const a = (W_.ak || {})[k];
  if (!a) return;
  const p = akPos(a),
    n = kalTage(a),
    lz = a.b.find(b => b.off),
    O = lz ? Object.values(lz.off).flat() : [];
  full(
    akName(a),
    `<div class="akd">${akBlick(a, n, O, lz)}<section class="card"><dl>${[
      ['Kunde', a.kunde],
      ['Anlage', a.anlage],
      ['Typ', a.typ],
      ['Projekt', a.projekt],
      ['Ort', [a.ort, a.land].filter(Boolean).join(', ')]
    ]
      .filter(x => x[1])
      .map(([t, v]) => `<dt>${t}</dt><dd>${esc(v)}</dd>`)
      .join('')}</dl></section>
  <section class="card" style="margin-top:10px"><h2>Standort</h2>${a.gps ? `<p><b>${a.gps.lat.toFixed(6)}, ${a.gps.lon.toFixed(6)}</b><br><span class="mut">${esc(a.gps.name || '')}${esc(', ' + akBy(a.gps) + ', gespeichert am ' + isoDe(a.gps.d))}</span></p>` : `<p class="mut">${p ? 'Bisher nur die Mitte von ' + esc(a.ort) + '. Miss den Standort, wenn du an der Anlage bist.' : 'Der Ort wurde nicht gefunden. Miss den Standort oder trag Koordinaten ein.'}</p>`}<div class="row"><button class="${a.gps ? '' : 'pri'}" data-q="gps" style="flex:1 1 150px">${a.gps ? 'Standort ändern' : 'Standort speichern'}</button>${p ? '<button class="ghost" data-q="map" style="flex:1 1 150px">In Karten-App öffnen</button>' : ''}</div>${p ? '<p class="mut" style="margin-top:6px">Die Karten-App bekommt dabei die Koordinaten.</p>' : ''}</section>
  <section class="card" style="margin-top:10px"><h2>Kalibrierung</h2>${n != null ? `<p class="${n <= 30 ? 'note' : ''}">${kalTxt(n)} (${kalAm(a).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })})</p>` : ''}<div class="rf"><div><label for="kaD">Zuletzt am</label><input id="kaD" type="date" value="${esc((a.kal && a.kal.d) || '')}"></div><div><label for="kaM">Alle … Monate</label><input id="kaM" type="number" min="1" max="120" inputmode="numeric" value="${esc((a.kal && a.kal.m) || 12)}"></div></div></section>
  <section class="card" style="margin-top:10px"><h2>Offen beim letzten Mal</h2>${lz ? (O.length ? '<ul>' + O.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>' : '<p>Nichts offen.</p>') + `<p class="mut">Stand vom ${isoDe(lz.bis) || 'letzten Speichern'}</p>` : '<p class="mut">Wird beim Speichern eines Auftrags gemerkt.</p>'}</section>
  <section class="card" style="margin-top:10px"><h2>Messverlauf</h2>${akVerlauf(a)}${(h => (h ? '<h3>Trend</h3>' + h : ''))(trendHtml('', 0, a))}</section>
  <section class="card" style="margin-top:10px"><h2>Strahler</h2>${strahlForm(a.str || {})}</section>
  <section class="card" style="margin-top:10px"><h2>Eingebaute Teile</h2>${TE ? TE.liste(a) : ''}</section>
  <section class="card" style="margin-top:10px"><h2>Einsätze (${a.b.length})</h2>${a.b.map(b => `<div class="bes"><b>${b.von ? isoDe(b.von) + (b.bis !== b.von ? ' bis ' + isoDe(b.bis) : '') : 'Noch keine Zeiten'}</b><span class="mut">${esc([b.art, b.nr && 'Einsatz ' + b.nr].filter(Boolean).join(', '))}</span></div>`).join('') || '<p class="mut">Keine.</p>'}</section>
  <section class="card" style="margin-top:10px"><h2>Notizen</h2><textarea id="kaN" aria-label="Notizen" placeholder="Zufahrt, Ansprechpartner, Besonderheiten" style="min-height:80px">${esc(a.notiz || '')}</textarea><button class="ghost sm" data-q="weg" style="margin-top:10px">Anlage aus der Akte löschen</button></section></div>`,
    []
  );
  const F = $('fuIn');
  F.oninput = F.onchange = e => {
    const x = e.target;
    if (x.id === 'kaN') a.notiz = x.value;
    else if (/^ks[IDMN]$/.test(x.id)) {
      a.str = { iso: $('ksI').value, d: $('ksD').value, mv: $('ksM').value.trim(), ist: $('ksN').value.trim() };
      $('ksE').innerHTML = strahlHtml(a.str);
    }
    else if (x.id === 'kaD' || x.id === 'kaM') {
      const m = Math.max(1, Math.min(120, +$('kaM').value || 12));
      a.kal = $('kaD').value ? { d: $('kaD').value, m } : null;
      if (e.type === 'change' && x.id === 'kaD') {
        akSave();
        renderKal();
        return openAk(k);
      }
    } else return;
    akSave();
    renderKal();
  };
  F.onclick = async e => {
    const q = e.target.closest('[data-q]');
    if (!q) return;
    const v = q.dataset.q;
    if (v === 'gps') standort(k, true);
    else if (v === 'map')
      window.open(
        (isIOS ? 'https://maps.apple.com/?ll=' : 'https://www.google.com/maps/search/?api=1&query=') +
          p.lat +
          ',' +
          p.lon +
          (isIOS ? '&q=' + p.lat + ',' + p.lon : ''),
        '_blank',
        'noopener,noreferrer'
      );
    else if (v === 'weg') {
      if (
        (await ask(
          'Anlage löschen?',
          `<p><b>${esc(akName(a))}</b></p><p class="mut">Standort, Kalibrierung, Notizen und Besuche dieser Anlage werden aus der Akte entfernt. Aufträge bleiben.${a.gps ? ' <b>Auch die Nadel auf der Weltkarte ist dann weg.</b>' : ''}${a.b.some(b => ZT.alle().some(z => z.id === b.e)) ? ' Solange ein Arbeitsnachweis dazu in der App ist, legt sie die Anlage ohne diese Angaben wieder an.' : ''}</p>`,
          [
            ['nein', 'Behalten', 'pri'],
            ['ja', 'Löschen']
          ]
        )) === 'ja' &&
        KEY
      ) {
        delete W_.ak[k];
        for (const z of ['w', 'b']) {
          {
            const hk = hiSchl(k + '|' + z);
            if (hk) queue(() => kdel(hk));
            if (W_.hid) delete W_.hid[k + '|' + z];
          }
          if (W_.hist) delete W_.hist[k + '|' + z];
        }
        closeFull();
        akSave();
        akSync();
      }
    }
  };
}
// Standort an der Anlage messen; der Name kommt aus dem Arbeitsnachweis
let akG = null;
function standort(k, zur) {
  const a = (W_.ak || {})[k];
  if (!a) return;
  let m = a.gps ? { ...a.gps } : null,
    ausF = false;
  const nm = (a.gps && a.gps.name) || [a.kunde, a.anlage && 'Anlage ' + a.anlage, a.typ].filter(Boolean).join(', '),
    st = () => {
      const b = $('gpS');
      if (b)
        b.innerHTML = m
          ? `<b style="font-size:18px">${m.lat.toFixed(6)}, ${m.lon.toFixed(6)}</b><br>${akBy(m) + (m.by === 'gps' && m.acc > 50 ? '. Das ist ungenau, geh wenn möglich ans Fenster oder vor die Halle und miss noch einmal.' : '')}`
          : 'Noch nicht gemessen.';
    };
  const id = full(
    'Standort der Anlage',
    `<label for="gpN">Name</label><input id="gpN" value="${esc(nm)}"><section class="card" style="margin:12px 0"><p id="gpS" role="status"></p><button class="pri" id="gpB" style="width:100%;min-height:52px">Standort jetzt messen</button><div class="msg" id="gpM" role="status"></div></section><label class="drop" style="margin-bottom:12px">Aus einem Foto übernehmen<input type="file" id="gpF" accept="image/*"></label><label for="gpK">Oder Koordinaten einfügen</label><input id="gpK" placeholder="51.326100, 6.970500" autocomplete="off" autocorrect="off" spellcheck="false"><details class="more" id="gpH" style="margin-top:10px"><summary>Messen klappt nicht?</summary>${isIOS ? '<p><b>Schnellster Weg:</b> Öffne die App „Kompass“. Unten stehen die Koordinaten. Halte den Finger darauf, tippe auf „Kopieren“ und füge sie oben ein.</p><p>Oder in „Karten“: Finger auf die Anlage halten, nach oben wischen und die Koordinaten kopieren.</p><p><b>Freigabe prüfen:</b> iPhone-Einstellungen, Datenschutz &amp; Sicherheit, Ortungsdienste. Bei „Safari-Websites“ „Beim Verwenden der App“ und „Genauer Standort“ einschalten.</p><p><b>Wurde einmal „Nicht erlauben“ gewählt:</b> Einstellungen, Apps, Safari, Standort. Steht dort ${esc(location.hostname)}, stell es auf „Erlauben“, bei „Andere Websites“ auf „Fragen“. Danach die App ganz schließen und neu öffnen.</p>' : '<p><b>Schnellster Weg:</b> In Google Maps den Finger auf die Anlage halten. Oben im Suchfeld stehen die Koordinaten. Kopieren und oben einfügen.</p><p><b>Freigabe prüfen:</b> In den Einstellungen bei Chrome oder der App unter „Berechtigungen“ den Standort erlauben.</p>'}</details><p class="mut" style="margin-top:12px">Die Koordinaten liegen nur verschlüsselt in der App. Zum Messen nutzt dein Handy GPS und je nach Einstellung WLAN- und Mobilfunkdaten.</p>`,
    [
      [
        'Abbrechen',
        '',
        () => {
          if (akG) akG.stop();
          zur ? openAk(k) : closeFull();
        }
      ],
      [
        'Speichern',
        'pri',
        () => {
          const t = $('gpK').value.trim();
          if (t) {
            const q = KA.koord(t);
            if (!q) {
              $('gpM').textContent = 'Die Koordinaten habe ich nicht verstanden. Schreib sie zum Beispiel so: 51.326100, 6.970500';
              return;
            }
            m = { ...q, by: 'hand' };
          }
          if (!m) {
            $('gpM').textContent = 'Miss zuerst den Standort oder trag Koordinaten ein.';
            return;
          }
          if (akG) akG.stop();
          a.gps = { ...m, d: today(), name: $('gpN').value.trim() || nm };
          akSave();
          renderNx();
          zur ? openAk(k) : closeFull();
        }
      ]
    ]
  );
  st();
  $('gpF').onchange = async e => {
    const f = e.target.files[0],
      M = $('gpM');
    e.target.value = '';
    if (!f) return;
    M.textContent = 'Lese Foto …';
    const q = await KA.fotoOrt(f);
    if (id !== fuId) return;
    if (!q) {
      M.textContent =
        'In diesem Foto steht kein Standort. Nimm ein Foto, das du mit der Kamera-App des Handys gemacht hast, und lass bei der Auswahl unter „Optionen“ den Standort eingeschaltet.';
      return;
    }
    ausF = true;
    if (akG) akG.stop();
    $('gpK').value = '';
    m = { lat: q.lat, lon: q.lon, acc: q.acc, by: 'foto' };
    st();
    M.textContent = 'Aus dem Foto' + (q.d ? ' vom ' + isoDe(q.d) : '') + ' gelesen. Tippe auf „Speichern“.';
  };
  $('gpB').onclick = async () => {
    const b = $('gpB'),
      M = $('gpM');
    b.disabled = true;
    ausF = false;
    $('gpK').value = '';
    M.textContent = 'Messe … bleib kurz stehen.';
    akG = KA.messen(q => {
      if (id !== fuId || ausF) return;
      m = { ...q, by: 'gps' };
      st();
    });
    try {
      const q = await akG.p;
      W_.geo = 1;
      if (id === fuId && !ausF) {
        m = { ...q, by: 'gps' };
        st();
        M.textContent = 'Fertig gemessen. Tippe auf „Speichern“.';
      }
    } catch (e) {
      if (id === fuId) {
        if (ausF) {
          akG = null;
          b.disabled = false;
          return;
        }
        M.innerHTML =
          esc(fehlerText(e)) +
          (e.info ? `<span class="mut" style="display:block;font-weight:400;margin-top:4px">Technik: ${esc(e.info)}</span>` : '');
        $('gpH').open = true;
        if (e.nein) $('gpH').scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    akG = null;
    if (id === fuId) {
      b.disabled = false;
      b.textContent = 'Noch einmal messen';
    }
  };
  if (!m) $('gpB').click();
}
// Standort ohne Zutun: beim Stempeln der Ankunft (wenn Messen auf diesem Handy schon einmal ging) und aus frischen Fotos für den Bericht
const setGps = (a, q, by) => {
  a.gps = {
    lat: q.lat,
    lon: q.lon,
    acc: q.acc,
    by,
    d: today(),
    name: [a.kunde, a.anlage && 'Anlage ' + a.anlage, a.typ].filter(Boolean).join(', ')
  };
  akSave();
  renderNx();
};
async function ankunft(eid) {
  akSync();
  const e = ZT.ein(eid),
    a = e && (W_.ak || {})[akKey(ZT.src(e))];
  if (!a || a.gps || !W_.geo || akG) return '';
  try {
    const q = await KA.messen(null, 20).p;
    if (!KEY || a.gps || q.acc > 100 || (a.pos && KA.km(q, a.pos) > 60)) return '';
    setGps(a, q, 'gps');
    return 'Standort der Anlage gespeichert.';
  } catch (x) {
    return '';
  }
}
async function ausFoto(f) {
  akSync();
  const a = akCur();
  if (!a || a.gps) return '';
  const q = await KA.fotoOrt(f);
  if (!q || !KEY || a.gps || !q.d || Math.abs(new Date(today()) - new Date(q.d)) > 2 * 864e5 || (a.pos && KA.km(q, a.pos) > 60)) return '';
  setGps(a, q, 'foto');
  return ' Standort der Anlage aus dem Foto übernommen.';
}
// Frühere Einsätze, die nie in der App waren
$('akNeu').onclick = () => {
  let w = null,
    t0;
  full(
    'Früheren Einsatz eintragen',
    '<label for="nwK">Kunde oder Name</label><input id="nwK" autocapitalize="words"><label for="nwA" style="margin-top:10px">Anlage (optional)</label><input id="nwA"><label for="nwO" style="margin-top:10px">Ort</label><input id="nwO" autocapitalize="words" autocomplete="off" placeholder="Ort eintippen und auswählen"><div class="opts" id="nwL"></div><label for="nwD">Wann (optional)</label><input id="nwD" type="date"><div class="msg" id="nwM" role="status"></div>',
    [
      ['Abbrechen', '', () => closeFull()],
      [
        'Eintragen',
        'pri',
        () => {
          const n = $('nwK').value.trim(),
            m = $('nwM');
          if (!n) {
            m.textContent = 'Bitte einen Namen eintragen.';
            return;
          }
          if (!w) {
            m.textContent = 'Bitte einen Ort aus der Liste auswählen.';
            return;
          }
          const x = { firma: n, projekt: '', anlage: $('nwA').value.trim(), stadt: w.n },
            k = akKey(x),
            d = $('nwD').value,
            M = (W_.ak = W_.ak || {}),
            a = (M[k] = M[k] || { kunde: n, projekt: '', anlage: x.anlage, typ: '', ort: w.n, land: ZT.landName(w.cc), cc: w.cc, b: [] });
          a.man = 1;
          a.pos = a.pos || { lat: w.lat, lon: w.lon };
          a.b.push({ e: 'm' + uid(), nr: '', von: d, bis: d, art: 'von Hand eingetragen' });
          a.b.sort((p, q) => (q.bis || '').localeCompare(p.bis || ''));
          saveW();
          closeFull();
          akDraw(true);
        }
      ]
    ]
  );
  $('nwO').oninput = () => {
    w = null;
    clearTimeout(t0);
    t0 = setTimeout(async () => {
      const q = $('nwO');
      if (!q) return;
      const v = q.value.trim(),
        L = v.length > 1 ? await KA.finde(v, '', 8).catch(() => []) : [];
      if (!$('nwL') || $('nwO').value.trim() !== v) return;
      $('nwL').innerHTML =
        L.map((o, i) => `<button data-i="${i}">${esc(o.n)}, ${esc(ZT.landName(o.cc))}</button>`).join('') ||
        (v.length > 1 ? '<p class="mut">Kein Ort gefunden. Versuch den englischen Namen oder den nächsten größeren Ort.</p>' : '');
      $('nwL').onclick = e => {
        const b = e.target.closest('[data-i]');
        if (!b) return;
        w = L[+b.dataset.i];
        $('nwO').value = w.n;
        $('nwL').innerHTML = `<p class="mut">Ausgewählt: ${esc(w.n)}, ${esc(ZT.landName(w.cc))}</p>`;
      };
    }, 250);
  };
};

// ---------- Fotos markieren: Pfeil, Kreis, Freihand ----------
async function markieren(f) {
  if (!f || f.kind !== 'img') return;
  const roh = await getB('f:' + f.id),
    alt = f.mk ? await getB('fo:' + f.id) : null;
  if (!roh) return;
  const bmp = await createImageBitmap(new Blob([roh], { type: 'image/jpeg' })),
    p0 = cur(),
    L = [];
  let art = 'pfeil',
    far = '#e3260b',
    l = null;
  const did = S.did;
  full(
    'Foto markieren',
    `<div class="tl"><button data-a="pfeil">Pfeil</button><button data-a="kreis">Kreis</button><button data-a="frei">Stift</button>${['#e3260b', '#ffd21f', '#19b34a'].map((c, i) => `<button class="fa" data-c="${c}" aria-label="${['Rot', 'Gelb', 'Grün'][i]}"><i style="background:${c}"></i></button>`).join('')}<button data-z="1" class="ghost">Zurück</button></div><canvas id="mkC" width="${bmp.width}" height="${bmp.height}" style="width:100%"></canvas>${alt ? '<button class="ghost sm" data-o="1" style="margin-top:8px">Original wiederherstellen</button>' : ''}`,
    [
      ['Abbrechen', '', () => closeFull()],
      [
        'Speichern',
        'pri',
        async () => {
          if (!L.length) return closeFull();
          const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.88));
          if (!KEY || S.did !== did) return;
          await sichern(new Uint8Array(await b.arrayBuffer()), true);
        }
      ]
    ]
  );
  const c = $('mkC'),
    g = c.getContext('2d'),
    B = Math.max(5, Math.round(Math.max(bmp.width, bmp.height) / 150)),
    sichern = async (b, m) => {
      if (m && !f.mk) await queue(() => putB('fo:' + f.id, roh));
      await queue(() => putB('f:' + f.id, b));
      if (m) f.mk = 1;
      else {
        delete f.mk;
        queue(() => kdel('fo:' + f.id));
      }
      if (urls[f.id]) {
        URL.revokeObjectURL(urls[f.id]);
        delete urls[f.id];
      }
      saveMeta();
      closeFull();
      renderStep();
      schedPrev();
    };
  const linie = (q, w, co) => {
    g.lineWidth = w;
    g.strokeStyle = co;
    g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    const [a, b, x, y] = [q.p[0], q.p[1], q.p[q.p.length - 2], q.p[q.p.length - 1]];
    if (q.a === 'kreis') g.ellipse((a + x) / 2, (b + y) / 2, Math.max(2, Math.abs(x - a) / 2), Math.max(2, Math.abs(y - b) / 2), 0, 0, 7);
    else if (q.a === 'pfeil') {
      const h = Math.atan2(y - b, x - a),
        s = B * 5;
      g.moveTo(a, b);
      g.lineTo(x, y);
      g.moveTo(x - s * Math.cos(h - 0.5), y - s * Math.sin(h - 0.5));
      g.lineTo(x, y);
      g.lineTo(x - s * Math.cos(h + 0.5), y - s * Math.sin(h + 0.5));
    } else {
      g.moveTo(a, b);
      for (let i = 2; i < q.p.length; i += 2) g.lineTo(q.p[i], q.p[i + 1]);
    }
    g.stroke();
  };
  const mal = () => {
      g.drawImage(bmp, 0, 0);
      for (const q of l ? [...L, l] : L) {
        linie(q, B + Math.max(3, B * 0.5), 'rgba(255,255,255,.85)');
        linie(q, B, q.c);
      }
    },
    T = () => {
      for (const b of $('fuIn').querySelectorAll('.tl [data-a],.tl [data-c]'))
        b.setAttribute('aria-pressed', b.dataset.a ? b.dataset.a === art : b.dataset.c === far);
    },
    at = e => {
      const r = c.getBoundingClientRect();
      return [((e.clientX - r.left) * c.width) / r.width, ((e.clientY - r.top) * c.height) / r.height];
    };
  mal();
  T();
  c.onpointerdown = e => {
    e.preventDefault();
    try {
      c.setPointerCapture(e.pointerId);
    } catch (x) {}
    l = { a: art, c: far, p: [...at(e), ...at(e)] };
    mal();
  };
  c.onpointermove = e => {
    if (!l) return;
    e.preventDefault();
    const p = at(e);
    if (l.a === 'frei') l.p.push(...p);
    else l.p.splice(2, 2, ...p);
    mal();
  };
  c.onpointerup = () => {
    if (!l) return;
    const p = l.p;
    if (l.a === 'frei' ? p.length > 6 : Math.hypot(p[2] - p[0], p[3] - p[1]) > B * 3) L.push(l);
    l = null;
    mal();
  };
  c.onpointercancel = () => {
    l = null;
    mal();
  };
  $('fuIn').onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.a) art = b.dataset.a;
    else if (b.dataset.c) far = b.dataset.c;
    else if (b.dataset.z) L.pop();
    else if (b.dataset.o) return sichern(alt, false);
    mal();
    T();
  };
}
