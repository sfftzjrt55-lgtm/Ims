/* IMS IBN & Bericht 2.19 – Word lesen: IMS-Vorlagen, Checklisten, Bereinigen */
// ---------- Word lesen ----------
const kids = (el, n) => (el ? [...el.children].filter(c => c.namespaceURI === W && c.localName === n) : []);
const kid = (el, n) => kids(el, n)[0];
const all = (el, n) => [...el.getElementsByTagNameNS(W, n)];
const wv = el => (el ? el.getAttributeNS(W, 'val') || el.getAttribute('w:val') : null);
const wa = (el, n) => (el ? el.getAttributeNS(W, n) || el.getAttribute('w:' + n) : null);
const closestP = n => {
  n = n.parentNode;
  while (n && !(n.namespaceURI === W && n.localName === 'p')) n = n.parentNode;
  return n;
};
const ownText = p =>
  all(p, 't')
    .filter(t => closestP(t) === p)
    .map(t => t.textContent)
    .join('');
async function openDocx(bytes) {
  const z = await IMSWache.zip(bytes);
  const f = z.file('word/document.xml');
  if (!f) throw new IMSFehler('Das ist keine Word-Datei (.docx).');
  const xml = IMSWache.xml(await f.async('string'), 'application/xml');
  if (xml.getElementsByTagName('parsererror').length) throw new IMSFehler('Word-Datei konnte nicht gelesen werden.');
  return { z, xml };
}
const guessType = l =>
  /bild|foto|photo|picture|abbildung|image|aufnahme|hardcop|screenshot/i.test(l)
    ? 'img'
    : /messwert|messung|messdaten|messprotokoll|werte|measur/i.test(l)
      ? 'mess'
      : 'text';
function findPoints(xml) {
  const body = xml.documentElement,
    found = [],
    mode = docMode(xml);
  if (!mode)
    realSdts(body).forEach((sdt, i) => {
      if (sdt.getElementsByTagNameNS(W, 'sdt').length) return;
      const content = kid(sdt, 'sdtContent');
      if (!content || kids(content, 'tr').length) return;
      const pr = kid(sdt, 'sdtPr'),
        alias = wv(kid(pr, 'alias')),
        tg = wv(kid(pr, 'tag')),
        tag = tg && !/^imsv:/.test(tg) ? tg : null;
      const isCheck = [...(pr?.children || [])].some(c => c.localName === 'checkbox'),
        isPic = !!kid(pr, 'picture');
      const ph =
        tg && /^imsv:/.test(tg)
          ? tg.slice(5)
          : all(content, 't')
              .map(t => t.textContent)
              .join('')
              .trim();
      let label = alias || tag || '';
      // Feld ohne Namen in einer Tabellenzeile (z. B. Datum „tt.mm.jj“): Beschriftung der Zeile nehmen
      if (!label && !isCheck) {
        const tc = up(sdt, 'tc') || kids(content, 'tc')[0],
          tr = up(sdt, 'tr');
        const c0 = tr && kids(tr, 'tc')[0];
        if (c0 && c0 !== tc) {
          let l = txtOf(c0).replace(/\s*:$/, '');
          if (/^[a-zäöü]/.test(l)) {
            let r = tr.previousElementSibling;
            while (r) {
              const t = kids(r, 'tc')[0] && txtOf(kids(r, 'tc')[0]);
              if (t) {
                l = t.split(' ')[0] + ' ' + l;
                break;
              }
              r = r.previousElementSibling;
            }
          }
          label = l;
        }
      }
      found.push({
        id: 'sdt:' + i,
        el: sdt,
        label: label || ph.slice(0, 60) || 'Feld ' + (i + 1),
        hint: ph && ph !== label ? ph : '',
        kind: isCheck ? 'check' : isPic ? 'img' : '',
        noName: !alias && !tag
      });
    });
  // mehrere unbenannte Kästchen in einem Absatz = eine Auswahl (z. B. „Arbeiten abgeschlossen: ☐ Ja ☐ Nein ☐ Prüfen“)
  const groups = new Map();
  for (const f of found)
    if (f.kind === 'check' && f.noName) {
      const p = up(f.el, 'p');
      if (p) {
        if (!groups.has(p)) groups.set(p, []);
        groups.get(p).push(f);
      }
    }
  for (const [p, fs] of groups) {
    if (fs.length < 2) continue;
    const txt = x => {
      let s = '';
      for (const c of x.children) {
        if (c.namespaceURI !== W) continue;
        if (c.localName === 'sdt') s += '\u0001';
        else if (c.localName === 'r')
          s += [...c.children].map(n => (n.localName === 't' ? n.textContent : n.localName === 'tab' ? ' ' : '')).join('');
      }
      return s;
    };
    const parts = txt(p).split('\u0001');
    const opts = fs.map((f, k) => ({ i: +f.id.slice(4), label: tidy(parts[k + 1] || 'Option ' + (k + 1)) }));
    const label = tidy(parts[0]).replace(/\s*:$/, '') || 'Auswahl';
    fs.forEach(f => (f.skip = true));
    found.push({ id: 'pick:' + fs[0].id.slice(4), el: fs[0].el, label, hint: opts.map(o => o.label).join(' / '), kind: 'pick', opts });
  }
  if (!mode)
    all(body, 'fldChar').forEach((fc, i) => {
      if (wa(fc, 'fldCharType') !== 'begin') return;
      const ff = kid(fc, 'ffData');
      if (!ff) return;
      const tIn = kid(ff, 'textInput'),
        cb = kid(ff, 'checkBox');
      if (!tIn && !cb) return;
      const name = wv(kid(ff, 'name'));
      const help = wv(kid(ff, 'statusText')) || wv(kid(ff, 'helpText')) || '';
      found.push({
        id: 'ff:' + i,
        el: fc,
        label: help || name || 'Formularfeld ' + (i + 1),
        hint: help && name ? name : '',
        kind: cb ? 'check' : ''
      });
    });
  const seen = new Set();
  all(body, 'p').forEach(p => {
    for (const m of ownText(p).matchAll(PH)) {
      const n = (m[1] || m[2] || m[3]).trim();
      if (seen.has(n)) continue;
      seen.add(n);
      found.push({ id: 'ph:' + n, el: p, label: n, hint: '', kind: '' });
    }
  });
  for (const r of layFind(xml))
    if (r.k === 'm')
      found.push({ id: r.id, el: r.el, label: r.label, hint: '', kind: 'mx', lay: 'm', rows: r.rows.map(q => q.label), opts: OPT5 });
    else
      found.push({
        id: r.id,
        el: r.el,
        label: r.label,
        opts: r.opts,
        opt: r.opt,
        nrows: r.rows ? r.rows.filter(t => !isClone(t)).length : undefined,
        hint: r.k === 'g' ? 'Spalten: ' + r.cols.join(' · ') : r.hint,
        kind: r.type,
        lay: r.k,
        cols: r.cols,
        ctxT: r.k === 'g' || r.k === 'b' || r.k === 's' ? r.hint : ''
      });
  const list = found.filter(f => !f.skip);
  list.sort((a, b) => (a.el === b.el ? 0 : a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  // Kapitel (Überschriften) – zum Löschen ganzer Abschnitte samt Eintrag im Inhaltsverzeichnis
  const bd = kid(body, 'body') || body,
    chapOf = new Map();
  let curC = '';
  for (const x of bd.children) {
    if (isHead(x)) curC = txtOf(x);
    chapOf.set(x, curC);
  }
  const topOf = el => {
    let x = el;
    while (x.parentNode && x.parentNode !== bd) x = x.parentNode;
    return x;
  };
  for (const f of list) {
    f.chap = isHead(f.el) ? txtOf(f.el) : chapOf.get(topOf(f.el)) || '';
  }
  const pts = list.map(({ el, kind, noName, skip, ctxT, ...p }) => ({
    ...p,
    ctx: p.lay ? (p.lay === 'g' ? ctxT : '') : ctxFor(p, el),
    type: kind || guessType(p.label + ' ' + p.hint)
  }));
  return mode === 'wartung' ? [anlPoint(), ...pts] : pts;
}
function chapters(xml) {
  const b = kid(xml.documentElement, 'body') || xml.documentElement;
  return [...b.children].filter(isHead).map(txtOf);
}
const tidy = s =>
  String(s || '')
    .replace(/[\u2002\u00A0\s]+/g, ' ')
    .trim();
const up = (el, n) => {
  let x = el.parentNode;
  while (x && !(x.namespaceURI === W && x.localName === n)) x = x.parentNode;
  return x;
};
function ctxFor(pt, el) {
  try {
    const kind = pt.id.split(':')[0],
      doc = el.ownerDocument;
    const mk = () => {
      const r = doc.createElementNS(W, 'w:r'),
        t = doc.createElementNS(W, 'w:t');
      t.textContent = ' … ';
      r.appendChild(t);
      return r;
    };
    let txt = '';
    const para = kind === 'ph' ? el : up(el, 'p');
    if (para) {
      const pc = para.cloneNode(true);
      if (kind === 'sdt') {
        const t = all(pc, 'sdt')[all(para, 'sdt').indexOf(el)];
        if (t) t.replaceWith(mk());
      } else if (kind === 'ff') {
        const fc = all(pc, 'fldChar')[all(para, 'fldChar').indexOf(el)];
        let x = fc.parentNode.nextElementSibling,
          sep = false;
        const rm = [];
        while (x) {
          const f = all(x, 'fldChar')[0],
            ty = f && wa(f, 'fldCharType');
          if (ty === 'separate') sep = true;
          else if (ty === 'end') {
            x.parentNode.insertBefore(mk(), x);
            break;
          } else if (sep) rm.push(x);
          x = x.nextElementSibling;
        }
        rm.forEach(n => n.remove());
      }
      txt = all(pc, 't')
        .filter(t => closestP(t) === pc)
        .map(t => t.textContent)
        .join('');
      if (kind === 'ph') txt = txt.replace(PH, (m0, a, b, c) => ('ph:' + (a || b || c).trim() === pt.id ? ' … ' : (a || b || c).trim()));
      txt = tidy(txt);
      if (/^…?$/.test(txt)) txt = '';
    }
    const tc = up(el, 'tc') || kids(kid(el, 'sdtContent'), 'tc')[0];
    const parts = [];
    if (tc) {
      const tr = up(tc, 'tr'),
        cells = tr ? all(tr, 'tc').filter(c => up(c, 'tr') === tr) : [],
        i = cells.indexOf(tc);
      const tbl = tr && up(tr, 'tbl');
      const rows = tbl ? all(tbl, 'tr').filter(r => up(r, 'tbl') === tbl) : [];
      const cellTxt = c =>
        tidy(
          all(c, 't')
            .map(t => t.textContent)
            .join('')
        );
      if (rows[0] && rows[0] !== tr) {
        const h = rows[0] && all(rows[0], 'tc').filter(c => up(c, 'tr') === rows[0])[i];
        if (h) parts.push(cellTxt(h));
      }
      if (i > 0) parts.push(cellTxt(cells[0]));
    } else if (!para || !txt) {
      const start = para || el;
      let x = start.previousElementSibling;
      const plain = y =>
        y.localName === 'p' &&
        tidy(ownText(y)) &&
        !all(y, 'sdt').length &&
        !all(y, 'fldChar').length &&
        !PH.test(ownText(y)) &&
        ((PH.lastIndex = 0), true);
      while (x && !plain(x)) {
        PH.lastIndex = 0;
        x = x.previousElementSibling;
      }
      PH.lastIndex = 0;
      if (x) parts.push(tidy(ownText(x)));
    }
    if (txt) parts.push(txt);
    return [...new Set(parts.filter(Boolean))].join(' – ').slice(0, 180);
  } catch (e) {
    return '';
  }
}
// ---------- IMS-Vorlagen: Felder aus Tabellen und Abschnitten ----------
// Erkennt: „Beschriftung: | leere Zelle“, Beschreibungs-Tabellen (fette Kopfzeile + leere Zeilen),
// Tabellen mit Spalten (fette Kopfzeile + leere Zeilen) und Abschnitte unter Überschriften mit leeren Zeilen (Bilder, Messwerte …).
// Ausgefüllte Bereiche werden in ein unsichtbares Inhaltssteuerelement „ims:<Anzahl Leerzeilen>:<Punkt>“ gepackt,
// damit „Bereinigen“ genau den Rohzustand wiederherstellen kann. Zusätzliche Tabellenzeilen tragen ein verstecktes Lesezeichen „_ims_add…“.
const IMS_RE = /^ims:(\d+)(?::(.*))?$/;
const tagOf = s => wv(kid(kid(s, 'sdtPr'), 'tag')) || '';
const isIms = s => !!s && s.localName === 'sdt' && IMS_RE.test(tagOf(s));
const realSdts = el => all(el, 'sdt').filter(s => !isIms(s) && !inIms(s, null));
function inIms(n, stop) {
  for (let x = n.parentNode; x && x !== stop && x.nodeType === 1; x = x.parentNode) if (isIms(x)) return true;
  return false;
}
function txtOf(el) {
  let s = '';
  (function w(n) {
    for (const c of n.children) {
      if (c.namespaceURI !== W) continue;
      const ln = c.localName;
      if (ln === 't') s += c.textContent;
      else if (ln === 'tab') s += ' ';
      else if (!(ln === 'sdt' && isIms(c))) w(c);
    }
  })(el);
  return tidy(s);
}
const hasPic = el =>
  [...el.getElementsByTagNameNS(W, 'drawing'), ...el.getElementsByTagNameNS(W, 'pict'), ...el.getElementsByTagNameNS(W, 'object')].some(
    d => !inIms(d, el)
  );
const blank = el =>
  !txtOf(el) && !hasPic(el) && !realSdts(el).filter(s => el.contains(s)).length && !all(el, 'tbl').some(t => !inIms(t, el));
const brk = p => !!kid(kid(p, 'pPr'), 'sectPr') || all(p, 'br').some(b => wa(b, 'type') === 'page') || all(p, 'fldChar').length > 0;
const isHead = p => p.localName === 'p' && /berschrift|heading/i.test(wv(kid(kid(p, 'pPr'), 'pStyle')) || '') && !!txtOf(p);
function boldRow(tr) {
  const rs = all(tr, 'r').filter(r => all(r, 't').some(t => t.textContent.trim()));
  if (!rs.length) return false;
  return rs.every(r => {
    const b = kid(kid(r, 'rPr'), 'b');
    return !!b && !/^(0|false)$/.test(wv(b) || '');
  });
}
const isClone = r => all(r, 'bookmarkStart').some(b => /^_ims_add/.test(wa(b, 'name') || ''));
// ---------- Wartungscheckliste und Bereitschaft ----------
// Wartungscheckliste: Zeilen mit genau fünf Kästchen (I.O. … nicht vorhanden), „Bemerkungen:“ je Abschnitt, Angaben als „Text :“.
const isCb = s => [...(kid(s, 'sdtPr')?.children || [])].some(c => c.localName === 'checkbox');
const cb5 = p => {
  if (p.localName !== 'p') return null;
  const c = all(p, 'sdt').filter(isCb);
  return c.length === 5 ? c : null;
};
const OPT5 = ['I.O.', 'nicht I.O.', 'behoben', 'nicht bearbeitet', 'nicht vorhanden'],
  NV = 4;
const MODES = new WeakMap();
function docMode(xml) {
  if (MODES.has(xml)) return MODES.get(xml);
  const b = kid(xml.documentElement, 'body') || xml.documentElement;
  let m = '';
  if ([...b.children].filter(cb5).length >= 10) m = 'wartung';
  else {
    const t = txtOf(b);
    if (/Bereitschaftsdienst/.test(t) && /Bereitschaftsart/.test(t)) m = 'bereit';
  }
  MODES.set(xml, m);
  return m;
}
const setCb = (sdt, on) => {
  const cb = [...kid(sdt, 'sdtPr').children].find(x => x.localName === 'checkbox'),
    ch = [...cb.children].find(x => x.localName === 'checked'),
    t = all(kid(sdt, 'sdtContent'), 't')[0];
  if (ch) ch.setAttributeNS(NS.w14, 'w14:val', on ? '1' : '0');
  if (t) t.textContent = on ? '☒' : '☐';
};
const mkUid = () => {
  const ids = new Set();
  return (k, l) => {
    const b =
      'lay:' +
      k +
      ':' +
      (l
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 36) || 'x');
    let id = b,
      i = 2;
    while (ids.has(id)) id = b + '-' + i++;
    ids.add(id);
    return id;
  };
};
function layWartung(xml) {
  const body = kid(xml.documentElement, 'body'),
    ch = [...body.children],
    out = [],
    uid = mkUid();
  let sec = '',
    m = null,
    prev = '';
  const slotsFrom = j => {
    const a = [];
    for (; j < ch.length; j++) {
      const x = ch[j];
      if (isIms(x)) {
        a.push(x);
        continue;
      }
      if (x.localName !== 'p' || brk(x) || isHead(x) || !blank(x)) break;
      a.push(x);
    }
    return a;
  };
  for (let i = 0; i < ch.length; i++) {
    const x = ch[i];
    if (x.localName === 'tbl') {
      const r = kids(x, 'tr'),
        lab = r.length === 2 && kids(r[1], 'tc').map(txtOf);
      if (lab && lab.length === 2 && lab.every(Boolean) && i > ch.length - 5)
        kids(r[0], 'tc').forEach((tc, k) =>
          out.push({ k: 'c', id: uid('c', lab[k]), label: lab[k], el: tc, cell: tc, hint: '', type: 'text' })
        );
      continue;
    }
    if (x.localName !== 'p') continue;
    if (isHead(x)) {
      sec = txtOf(x);
      m = null;
      prev = '';
      const sl = slotsFrom(i + 1);
      if (sl.length) {
        out.push({
          k: 's',
          id: uid('s', sec),
          label: sec,
          el: x,
          slots: sl,
          hint: '',
          type: guessType(sec),
          opt: /^(offene punkte|open points)/i.test(sec)
        });
        i += sl.length;
      }
      continue;
    }
    const cb = cb5(x);
    if (cb) {
      if (!m) {
        m = { k: 'm', id: uid('m', sec), label: sec, el: x, rows: [], type: 'mx' };
        out.push(m);
      }
      m.rows.push({ p: x, cb, label: tidy(prev + ' ' + txtOf(x).replace(/[☐☒]/g, ' ')) });
      prev = '';
      continue;
    }
    const t = txtOf(x);
    if (m && t && !brk(x) && ch[i + 1] && cb5(ch[i + 1])) {
      prev = t;
      continue;
    }
    if (/^(bemerkung(en)?|remarks?)\s*:?$/i.test(t)) {
      const sl = slotsFrom(i + 1);
      out.push({
        k: 'n',
        id: uid('n', sec),
        label: (/^r/i.test(t) ? 'Remarks' : 'Bemerkungen') + ' – ' + sec,
        el: x,
        slots: sl,
        hint: '',
        type: 'text',
        opt: true
      });
      i += sl.length;
      m = null;
      continue;
    }
    if (/^.{3,60}\s:$/.test(t) && all(x, 'tab').some(q => q.parentNode.localName === 'r'))
      out.push({ k: 'l', id: uid('l', t.replace(/\s*:$/, '')), label: t.replace(/\s*:$/, ''), el: x, hint: '', type: 'text' });
  }
  return out;
}
function layBereit(xml) {
  const body = kid(xml.documentElement, 'body'),
    out = [],
    uid = mkUid();
  for (const tr of all(body, 'tr')) {
    const c = kids(tr, 'tc');
    if (c.length !== 2) continue;
    const l = txtOf(c[0]);
    if (!l) continue;
    const ps = all(c[1], 'p')
      .map(p => ({ p, fc: all(p, 'fldChar').find(f => kid(kid(f, 'ffData'), 'checkBox')) }))
      .filter(q => q.fc);
    if (ps.length > 1) {
      out.push({
        k: 'f',
        id: uid('f', l),
        label: l,
        el: c[1],
        boxes: ps.map(q => q.fc),
        opts: ps.map(q => ({ label: txtOf(q.p) })),
        type: 'pick',
        hint: ''
      });
      continue;
    }
    if (blank(c[1]) || kids(c[1], 'sdt').some(isIms))
      out.push({ k: 'c', id: uid('c', l), label: l, el: c[1], cell: c[1], hint: '', type: 'text', opt: /feiertag|heiligabend/i.test(l) });
  }
  return out;
}
const setFf = (fc, on) => {
  const cb = kid(kid(fc, 'ffData'), 'checkBox');
  kids(cb, 'checked').forEach(n => n.remove());
  const c = fc.ownerDocument.createElementNS(W, 'w:checked');
  c.setAttributeNS(W, 'w:val', on ? '1' : '0');
  cb.appendChild(c);
};
// Anlagen-Fragen: Was mit „Nein“ beantwortet wird, hakt die App in der Checkliste als „nicht vorhanden“ an.
// s = ganzer Abschnitt, r = einzelne Zeilen (Deutsch und Englisch)
const ANL = [
  {
    q: 'Röntgensystem',
    r: /röntgen|x-ray|hochspannungsstecker|high voltage plug|^generator|clean generator|vorspannung prüfen|contact pressure/i
  },
  {
    q: 'Optik (Breitenmessung)',
    s: /^opti[kc]/i,
    r: /^sichtfenster|^hinterleuchtung|^objektive|^viewing window|^backlight|^lenses/i,
    x: (sec, row) => /^radiometrie/i.test(sec) && /^kamera$/i.test(row)
  },
  { q: 'Rückkühler / Kühlgerät', s: /^kühlgeräte|^cooling units/i },
  { q: 'Kühlwasserschrank', s: /^kühlwasser|^cooling water/i },
  { q: 'Druckluft', s: /^druckluft|^compressed air/i },
  { q: 'Beschichtungsmessung', s: /^beschichtung|^coat/i, r: /beschichtungsmessung|coat thickness/i },
  { q: 'LasCon', s: /^lascon/i },
  { q: 'TIAS', r: /\(tias\)/i },
  { q: 'Antrieb: Kette', s: /kettenantrieb|chain drive/i },
  { q: 'Antrieb: direkt betriebene Räder', s: /betriebenen rädern|driven wheels/i },
  { q: 'Antrieb: Oszillation', s: /os[zc]il/i },
  { q: 'Antrieb: Zahnstange', s: /zahnstange|rack/i },
  { q: 'Antrieb: Pneumatik', s: /pneumat/i },
  { q: 'Antrieb: Riemen / Lineareinheit', s: /riemen|belt drive/i }
];
const anlPoint = () => ({
  id: 'anlage',
  label: 'Was hat die Anlage?',
  hint: 'Was du mit Nein beantwortest, wird in der Checkliste als „nicht vorhanden“ angehakt. Jeder Haken bleibt änderbar.',
  type: 'mx',
  lay: 'm',
  virt: true,
  rows: ANL.map(a => a.q),
  opts: ['Ja', 'Nein'],
  chap: '',
  ctx: ''
});
const gates = (sec, row) =>
  ANL.map((a, i) => ((a.s && a.s.test(sec)) || (a.r && a.r.test(row)) || (a.x && a.x(sec, row)) ? i : -1)).filter(i => i >= 0);
// Ein Haken als Zahl 0–4; „nicht i.O.“ zusammen mit „behoben“ ist 12, mit „nicht bearbeitet“ 13
const marks = v => (v == null ? [] : v > 9 ? [1, v - 10] : [v]);
const vals = p => {
  const a = A(p.id);
  if (!Array.isArray(a.vals)) a.vals = p.rows.map(() => null);
  if (!a.nv) a.nv = {};
  return a.vals;
};
function applyAnl() {
  const q = S.points.find(p => p.virt);
  if (!q) return;
  const v = vals(q);
  for (const p of S.points) {
    if (p.lay !== 'm' || p.virt) continue;
    const w = vals(p),
      nv = A(p.id).nv;
    p.rows.forEach((r, i) => {
      const no = gates(p.label, r).some(g => v[g] === 1);
      if (no && (w[i] == null || nv[i])) {
        w[i] = NV;
        nv[i] = 1;
      } else if (!no && nv[i]) {
        w[i] = null;
        delete nv[i];
      }
    });
  }
  // Angaben zur Anlage merken: beim nächsten Einsatz an derselben Anlage sind sie schon ausgefüllt
  const k = anlKey();
  if (k && W_) {
    W_.anl[k] = [...v];
    saveW();
  }
}
const anlKey = () => {
  const e = ZT && S.eid && ZT.ein(S.eid),
    x = e && ZT.src(e);
  return x && (x.anlage || x.projekt) ? [x.firma, x.projekt, x.anlage].join('|') : !e && S.vk && /\|[^|]*[^|]/.test(S.vk) ? S.vk : '';
};
function prefillAnl() {
  const q = S.points.find(p => p.virt),
    k = q && anlKey(),
    o = k && W_ && W_.anl[k];
  if (!o || vals(q).some(x => x != null)) return;
  A(q.id).vals = q.rows.map((_, i) => o[i] ?? null);
  applyAnl();
}
// Abschnitt fehlt an dieser Anlage komplett: beim Durchgehen überspringen
const allNv = p => p.lay === 'm' && !p.virt && vals(p).every((x, i) => x === NV && A(p.id).nv[i]);
const isSkip = p => allNv(p) || (p.lay === 'n' && S.points.some(q => q.lay === 'm' && q.chap === p.chap && allNv(q)));
const isOpen = p => !isDone(p) && !isDel(p) && !p.opt;
function layFind(xml) {
  const mode = docMode(xml);
  if (mode === 'wartung') return layWartung(xml);
  if (mode === 'bereit') return layBereit(xml);
  const body = kid(xml.documentElement, 'body') || xml.documentElement,
    out = [],
    ids = new Set(),
    used = new Set();
  const uid = (k, l) => {
    const b =
      'lay:' +
      k +
      ':' +
      (l
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 36) || 'x');
    let id = b,
      i = 2;
    while (ids.has(id)) id = b + '-' + i++;
    ids.add(id);
    return id;
  };
  const top = el => {
    let x = el;
    while (x.parentNode && x.parentNode !== body) x = x.parentNode;
    return x;
  };
  const headOf = el => {
    let x = top(el).previousElementSibling;
    while (x && !isHead(x)) x = x.previousElementSibling;
    return x;
  };
  const hintOf = (h, stop) => {
    const a = [];
    let x = h && h.nextElementSibling;
    while (x && x !== stop && a.join(' ').length < 240) {
      if (x.localName === 'p' && !isHead(x) && !realSdts(x).length) {
        const t = txtOf(x);
        if (t && t !== '.') a.push(t);
      }
      x = x.nextElementSibling;
    }
    return a.join(' ').slice(0, 240);
  };
  const C = r => kids(r, 'tc');
  for (const tbl of all(body, 'tbl')) {
    if (inIms(tbl, body)) continue;
    const rows = kids(tbl, 'tr');
    if (!rows.length) continue;
    const H = headOf(tbl),
      sec = H ? txtOf(H) : '',
      hint = H ? hintOf(H, top(tbl)) : '';
    if (rows.length > 1 && rows.every(r => C(r).length === 1)) {
      let hr = null,
        b = [];
      const flush = () => {
        if (hr && b.length) {
          const h = txtOf(hr);
          const lab = /^(beschreibung|description)$/i.test(h) && sec ? sec + ' – ' + h : h;
          out.push({ k: 'b', id: uid('b', lab), label: lab, el: b[0], rows: b, hint, type: 'text' });
          used.add(tbl);
        }
        hr = null;
        b = [];
      };
      for (const r of rows) {
        if (boldRow(r)) {
          flush();
          hr = r;
        } else if (hr) b.push(r);
      }
      flush();
      if (used.has(tbl)) continue;
    }
    const h0 = C(rows[0]);
    if (rows.length > 1 && h0.length >= 2 && boldRow(rows[0])) {
      const b = rows.slice(1).filter(r => C(r).length === h0.length && !boldRow(r));
      if (b.length === rows.length - 1) {
        const cols = h0.map(txtOf),
          lab = sec || cols.join(' / ');
        out.push({ k: 'g', id: uid('g', lab), label: lab, el: rows[0], rows: b, cols, hint, type: 'text' });
        used.add(tbl);
        continue;
      }
    }
    for (const tr of rows) {
      const c = C(tr);
      if (c.length !== 2) continue;
      const l = txtOf(c[0]);
      if (!l || l.length > 40 || !/:$/.test(l) || realSdts(c[0]).length) continue;
      if (realSdts(c[1]).filter(s => c[1].contains(s)).length || all(c[1], 'tbl').length) continue;
      const lab = l.replace(/\s*:$/, '');
      out.push({ k: 'c', id: uid('c', lab), label: lab, el: c[1], cell: c[1], hint: '', type: 'text' });
    }
  }
  // Ankreuzkästchen als Zeichen (☐ Yes ☐ No ☐ Check) ohne Inhaltssteuerelement
  for (const p of all(body, 'p')) {
    if (realSdts(p).length) continue;
    const ts = all(p, 't').filter(t => /^\s*[☐☒]\s*$/.test(t.textContent));
    if (ts.length < 2) continue;
    let txt = '';
    const marks = [];
    for (const r of all(p, 'r'))
      for (const c of r.children) {
        if (c.localName === 't') {
          if (ts.includes(c)) {
            marks.push(txt.length);
            txt += '\u0001';
          } else txt += c.textContent;
        } else if (c.localName === 'tab') txt += ' ';
      }
    const parts = txt.split('\u0001'),
      lab = tidy(parts[0]).replace(/\s*:$/, '') || 'Auswahl';
    out.push({
      k: 'x',
      id: uid('x', lab),
      label: lab,
      el: p,
      boxes: ts,
      opts: parts.slice(1).map((o, k) => ({ label: tidy(o) || 'Option ' + (k + 1) })),
      type: 'pick',
      hint: parts.slice(1).map(tidy).join(' / ')
    });
  }
  const ch = [...body.children];
  for (let i = 0; i < ch.length; i++) {
    const h = ch[i];
    if (!isHead(h)) continue;
    const hints = [],
      slots = [];
    let ok = true,
      started = false;
    for (let j = i + 1; j < ch.length; j++) {
      const x = ch[j];
      if (isHead(x)) break;
      if (x.localName === 'tbl') {
        if (used.has(x)) ok = false;
        break;
      }
      if (x.localName === 'sdt') {
        if (isIms(x)) {
          slots.push(x);
          started = true;
          continue;
        }
        ok = false;
        break;
      }
      if (x.localName !== 'p' || brk(x)) break;
      if (realSdts(x).filter(s => x.contains(s)).length) {
        ok = false;
        break;
      }
      if (!started && !blank(x) && !hasPic(x)) {
        hints.push(txtOf(x));
        continue;
      }
      started = true;
      slots.push(x);
    }
    if (ok && slots.length) {
      const sec = txtOf(h),
        hint = hints
          .filter(t => t !== '.')
          .join(' ')
          .slice(0, 240);
      out.push({ k: 's', id: uid('s', sec), label: sec, el: h, slots, hint, type: guessType(sec + ' ' + hint) });
    }
  }
  return out;
}
const serX = n => (n ? new XMLSerializer().serializeToString(n) : '');
function unIms(s, F) {
  const c = kid(s, 'sdtContent'),
    p0 = c && all(c, 'p')[0],
    pp = p0 ? serX(kid(p0, 'pPr')) : '';
  const n = +(IMS_RE.exec(tagOf(s)) || [])[1] || 1;
  const nodes = F(`<w:p>${pp}</w:p>`.repeat(Math.max(1, n)));
  nodes.forEach(x => s.parentNode.insertBefore(x, s));
  s.remove();
  return nodes;
}
function resetCell(tc, F) {
  let n = 0;
  for (const s of kids(tc, 'sdt'))
    if (isIms(s)) {
      unIms(s, F);
      n++;
    }
  if (!blank(tc)) {
    const p0 = kids(tc, 'p')[0] || all(tc, 'p')[0];
    const pp = p0 ? serX(kid(p0, 'pPr')) : '';
    tc.replaceChildren(...kids(tc, 'tcPr'), ...F(`<w:p>${pp}</w:p>`));
    n++;
  }
  return n;
}
function resetSlots(sl, F) {
  let n = 0;
  const out = [];
  for (const s of sl) {
    if (s.localName === 'sdt') {
      out.push(...unIms(s, F));
      n++;
    } else out.push(s);
  }
  const full = out.filter(p => !blank(p));
  if (full.length) {
    n += full.length;
    const ref = out[0],
      pp = serX(kid(out.find(blank) || ref, 'pPr'));
    const keep = out.filter(blank);
    const add = Math.max(0, 4 - keep.length);
    const nodes = F(`<w:p>${pp}</w:p>`.repeat(add));
    nodes.forEach(x => ref.parentNode.insertBefore(x, ref));
    full.forEach(p => p.remove());
    return { n, slots: [...nodes, ...keep] };
  }
  return { n, slots: out };
}
// Bereich auf Rohzustand bringen; liefert Anzahl geleerter Stellen und Bilder
function layReset(r, F) {
  let n = 0,
    im = 0;
  const pics = el => el.getElementsByTagNameNS(W, 'drawing').length + el.getElementsByTagNameNS(W, 'pict').length;
  if (r.k === 'c') {
    im += pics(r.cell);
    n += resetCell(r.cell, F);
  } else if (r.k === 'b' || r.k === 'g') {
    for (const tr of r.rows)
      if (isClone(tr)) {
        im += pics(tr);
        n++;
        tr.remove();
      }
    r.rows = r.rows.filter(t => t.isConnected);
    for (const tr of r.rows)
      for (const tc of kids(tr, 'tc')) {
        im += pics(tc);
        n += resetCell(tc, F);
      }
  } else if (r.k === 's') {
    for (const s of r.slots) im += pics(s);
    const x = resetSlots(r.slots, F);
    r.slots = x.slots;
    n += x.n;
  } else if (r.k === 'n') {
    for (const s of r.slots) im += pics(s);
    r.slots = r.slots.filter(s => {
      if (isIms(s) && /^ims:0/.test(tagOf(s))) {
        s.remove();
        n++;
        return false;
      }
      return true;
    });
    if (r.slots.length) {
      const x = resetSlots(r.slots, F);
      r.slots = x.slots;
      n += x.n;
    }
  } else if (r.k === 'l') {
    for (const s of kids(r.el, 'sdt'))
      if (isIms(s)) {
        s.remove();
        n++;
      }
  } else if (r.k === 'f') {
    for (const f of r.boxes) {
      const c = kid(kid(kid(f, 'ffData'), 'checkBox'), 'checked');
      if (c && !/^(0|false)$/.test(wv(c) || '1')) {
        setFf(f, false);
        n++;
      }
    }
  } else if (r.k === 'x') {
    for (const t of r.boxes)
      if (t.textContent.includes('☒')) {
        t.textContent = t.textContent.replace('☒', '☐');
        n++;
      }
  }
  return { n, im };
}
// Kapitel samt Inhalt und Eintrag im Inhaltsverzeichnis entfernen
function delChapters(xml, names) {
  const bd = kid(xml.documentElement, 'body');
  if (!bd || !names.length) return 0;
  let n = 0;
  const toc = all(bd, 'p').filter(
    p =>
      all(p, 'hyperlink').some(h => /^_Toc/.test(wa(h, 'anchor') || '')) ||
      all(p, 'instrText').some(t => /PAGEREF\s+_Toc/.test(t.textContent))
  );
  for (const h of [...bd.children].filter(x => isHead(x) && names.includes(txtOf(x)))) {
    const nodes = [h];
    let x = h.nextElementSibling;
    while (x && !isHead(x) && x.localName !== 'sectPr') {
      nodes.push(x);
      x = x.nextElementSibling;
    }
    // Abschnittswechsel (Seitenformat, Kopf-/Fußzeile) erhalten
    const secs = nodes.filter(y => y.localName === 'p' && kid(kid(y, 'pPr'), 'sectPr'));
    const last = secs[secs.length - 1];
    if (last) {
      let prev = h.previousElementSibling;
      const prevSec = prev && prev.localName === 'p' && kid(kid(prev, 'pPr'), 'sectPr');
      if (!prevSec && prev) {
        const sp = kid(kid(last, 'pPr'), 'sectPr');
        if (prev.localName !== 'p') {
          const np = xml.createElementNS(W, 'w:p');
          prev.parentNode.insertBefore(np, prev.nextSibling);
          prev = np;
        }
        let pp = kid(prev, 'pPr');
        if (!pp) {
          pp = xml.createElementNS(W, 'w:pPr');
          prev.insertBefore(pp, prev.firstChild);
        }
        const rp = kid(pp, 'rPr');
        pp.insertBefore(sp, rp ? rp.nextSibling : null);
      }
    }
    const anchors = new Set(
      all(h, 'bookmarkStart')
        .map(b => wa(b, 'name'))
        .filter(Boolean)
    );
    nodes.forEach(y => y.remove());
    n++;
    // Inhaltsverzeichnis
    for (const tp of toc) {
      if (!tp.isConnected) continue;
      const a = all(tp, 'hyperlink').map(l => wa(l, 'anchor'));
      const ins = all(tp, 'instrText').map(t => (t.textContent.match(/PAGEREF\s+(_Toc\d+)/) || [])[1]);
      if (![...a, ...ins].some(v => v && anchors.has(v))) continue;
      // Beginn des Verzeichnis-Feldes in den nächsten Absatz verschieben
      if (all(tp, 'instrText').some(t => /\bTOC\b/.test(t.textContent))) {
        const keep = [];
        for (const c of [...tp.children]) {
          if (c.localName === 'pPr') continue;
          if (c.localName === 'hyperlink') break;
          keep.push(c);
        }
        const nx = tp.nextElementSibling;
        if (nx && nx.localName === 'p') {
          const ppn = kid(nx, 'pPr');
          const ref = ppn ? ppn.nextSibling : nx.firstChild;
          keep.forEach(c => nx.insertBefore(c, ref));
        }
      }
      tp.remove();
    }
  }
  // Nummern im Inhaltsverzeichnis neu zählen
  let k = 0;
  for (const tp of toc) {
    if (!tp.isConnected) continue;
    const t = all(tp, 't').find(t => /^\s*\d+\s*$/.test(t.textContent));
    if (t) t.textContent = String(++k);
  }
  // leerer letzter Abschnitt: Einstellungen des vorherigen übernehmen
  const ch = [...bd.children],
    bs = ch[ch.length - 1];
  if (bs && bs.localName === 'sectPr') {
    let y = bs.previousElementSibling;
    while (y && y.localName === 'p' && !kid(kid(y, 'pPr'), 'sectPr') && blank(y)) y = y.previousElementSibling;
    const sp = y && y.localName === 'p' && kid(kid(y, 'pPr'), 'sectPr');
    if (sp && n) {
      bs.replaceWith(sp);
    }
  }
  // Seitenumbrüche am Dokumentende entfernen (sonst leere letzte Seite)
  if (n) {
    let y = bd.lastElementChild;
    if (y && y.localName === 'sectPr') y = y.previousElementSibling;
    while (y && y.localName === 'p' && !txtOf(y) && !hasPic(y)) {
      all(y, 'br')
        .filter(b => wa(b, 'type') === 'page')
        .forEach(b => b.remove());
      y = y.previousElementSibling;
    }
  }
  return n;
}
// Sprache der Vorlage (für Ordnernamen)
function docLang(xml) {
  const t = txtOf(kid(xml.documentElement, 'body') || xml.documentElement).toLowerCase();
  const c = re => (t.match(re) || []).length;
  return c(/\b(the|and|must|customer|report|date|with|for|is|be)\b/g) >
    c(/\b(und|der|die|das|muss|kunde|bericht|datum|mit|für|ist|werden)\b/g)
    ? 'en'
    : 'de';
}
const DIRS = {
  de: { word: 'Word zum Bearbeiten', pic: 'Bilder', mess: 'Messwerte', fa: 'Endabnahme', ec: 'Endkontrolle', zeit: 'Stundennachweis' },
  en: { word: 'Word for editing', pic: 'pictures', mess: 'measurements', fa: 'final acceptance', ec: 'endcheck', zeit: 'timesheet' }
};
const dirs = () => DIRS[S.lang === 'en' ? 'en' : 'de'];
async function setTemplate(name, bytes, wipe) {
  const { xml } = await openDocx(bytes);
  const pts = findPoints(xml);
  if (!pts.length)
    throw new IMSFehler(
      'In „' +
        name +
        '“ wurden keine ausfüllbaren Punkte gefunden. Erkannt werden Inhaltssteuerelemente, Word-Formularfelder und Platzhalter wie {{Befund}}.'
    );
  const keep = {};
  if (!wipe)
    for (const p of pts) {
      const o = S.points.find(q => q.id === p.id && q.label === p.label);
      if (o) {
        p.type = o.type;
        if (S.ans[p.id]) keep[p.id] = S.ans[p.id];
      }
    }
  for (const id in S.ans) if (!keep[id]) await dropFiles(S.ans[id]);
  if (wipe) {
    for (const k of ['fa', 'ec']) for (const f of S.extra[k]) queue(() => kdel('x:' + f.id));
    S.extra = { fa: [], ec: [] };
    S.job = { kind: S.job.kind, name: '' };
  }
  S.lang = docLang(xml);
  S.chaps = chapters(xml);
  if (wipe || name !== S.tplName) S.del = [];
  S.del = (S.del || []).filter(c => S.chaps.includes(c));
  S.tplName = name;
  S.points = pts;
  S.ans = keep;
  S.idx = 0;
  tplBytes = bytes;
  await queue(() => putB('dt:' + S.did, bytes));
  if (ZT) ZT.autofill();
  prefillAnl();
  saveMeta();
  return pts;
}
const sumClean = c =>
  [
    [c.fields, 'ausgefülltes Feld', 'ausgefüllte Felder'],
    [c.imgs, 'Bild', 'Bilder'],
    [c.checks, 'Häkchen', 'Häkchen']
  ]
    .filter(x => x[0])
    .map(x => x[0] + ' ' + (x[0] === 1 ? x[1] : x[2]))
    .join(', ');
async function loadTpl(f) {
  const msg = $('tplMsg');
  msg.textContent = 'Lese ' + f.name + ' …';
  $('cleanBox').innerHTML = '';
  try {
    const raw = new Uint8Array(await f.arrayBuffer()),
      dx = (await openDocx(raw)).xml,
      mode = docMode(dx);
    if (IMSSprache.en && mode !== 'bereit' && docLang(dx) === 'de') {
      msg.textContent = 'Diese Vorlage ist auf Deutsch. In der englischen App werden nur englische Berichte und Checklisten verwendet.';
      $('tpl').value = '';
      return;
    }
    // Ein neues Projekt beginnt immer mit einem leeren Dokument: alte Eintragungen werden beim Laden entfernt
    const c = await cleanDocx(raw),
      tot = c.fields + c.checks + c.imgs,
      bytes = tot ? c.bytes : raw;
    $('cleanHint').innerHTML = '';
    // Checkliste oder Bereitschaft ersetzt nie einen angefangenen Bericht, sondern wird ein eigenes Dokument
    const md = k => (isForm(k) ? '' : k);
    if (!S.did || (S.points.length && mode !== md(S.job.kind)))
      await newDoc({
        kind: mode || (add && isForm(add.kind) ? add.kind : null),
        eid: mode === 'bereit' ? null : S.eid,
        name: f.name,
        bytes
      });
    else {
      if (mode) S.job.kind = mode;
      await setTemplate(f.name, bytes, false);
    }
    add = null;
    const pts = S.points;
    if (!mode) await learn(f.name, bytes);
    msg.textContent = pts.length + ' Punkte erkannt.';
    $('tpl').value = '';
    renderAll();
    if (tot) {
      $('cleanHint').innerHTML =
        `<div class="card" style="margin-top:10px"><b>Automatisch bereinigt</b><p class="mut" style="margin:6px 0">In der Datei standen schon Eintragungen: ${esc(sumClean(c))}. Du startest mit dem leeren Dokument, deine Datei selbst bleibt unverändert.</p><div class="row"><button class="pri" id="hOk">Leer weiter</button><button id="hBack">Eintragungen zurückholen</button></div></div>`;
      const did = S.did;
      $('hOk').onclick = () => {
        $('cleanHint').innerHTML = '';
        renderCtx();
      };
      $('hBack').onclick = async () => {
        if (S.did !== did) return;
        $('cleanHint').innerHTML = '';
        try {
          await setTemplate(f.name, raw, false);
          msg.textContent = 'Eintragungen sind wieder da.';
          renderAll();
        } catch (e) {
          msg.textContent = fehlerText(e);
        }
      };
      sayText('In der Datei standen schon Eintragungen. Ich habe sie bereinigt.');
    } else {
      const cnt = t => S.points.filter(p => p.type === t).length;
      sayText(
        'Ich habe das Dokument analysiert und ' +
          S.points.length +
          ' Punkte gefunden: ' +
          [
            [cnt('text'), 'Textfelder'],
            [cnt('img'), 'Bildfelder'],
            [cnt('mess'), 'Messwertfelder'],
            [cnt('check'), 'Ankreuzfelder']
          ]
            .filter(x => x[0])
            .map(x => x[0] + ' ' + x[1])
            .join(', ') +
          '.' +
          (S.job.kind ? '' : ' Ist das eine IBN, ein Serviceauftrag oder eine Wartung?')
      );
      if (!S.job.kind) reveal($('secJob'));
      else setTimeout(say, 200);
    }
  } catch (e) {
    msg.textContent = fehlerText(e);
  }
}
$('tpl').onchange = ev => {
  const f = ev.target.files[0];
  if (f) loadTpl(f);
};

// ---------- Dokument bereinigen ----------
async function cleanDocx(bytes) {
  const { z, xml } = await openDocx(bytes);
  const ser = new XMLSerializer();
  const P = t => IMSWache.xml(t, 'application/xml');
  const frag = t => {
    const d = P(
      `<x ${Object.entries(NS)
        .map(([k, v]) => `xmlns:${k}="${v}"`)
        .join(' ')}>${t}</x>`
    );
    return [...d.documentElement.childNodes].map(n => xml.importNode(n, true));
  };
  const rpOf = el => {
    const r = all(el, 'r')[0],
      rp = r && kid(r, 'rPr');
    return rp ? ser.serializeToString(rp) : '';
  };
  const ppOf = el => {
    const p = el.localName === 'p' ? el : all(el, 'p')[0],
      pp = p && kid(p, 'pPr');
    return pp ? ser.serializeToString(pp) : '';
  };
  const body = xml.documentElement,
    n = { fields: 0, checks: 0, imgs: 0 };
  const BLANK = '\u2002'.repeat(5);
  const drawings = el => el.getElementsByTagNameNS(W, 'drawing').length + el.getElementsByTagNameNS(W, 'pict').length;
  // Tabellenzellen, Beschreibungs-Tabellen und Abschnitte der Vorlage auf den Rohzustand
  for (const r of layFind(xml)) {
    const x = layReset(r, frag);
    n.fields += x.n;
    n.imgs += x.im;
  }
  for (const s of all(body, 'sdt').filter(isIms)) {
    if (!s.isConnected) continue;
    n.imgs += drawings(s);
    n.fields++;
    unIms(s, frag);
  }
  for (const sdt of realSdts(body).reverse()) {
    if (!sdt.isConnected || sdt.getElementsByTagNameNS(W, 'sdt').length) continue;
    const pr = kid(sdt, 'sdtPr'),
      c = kid(sdt, 'sdtContent');
    if (!pr || !c || kids(c, 'tr').length) continue;
    const tag = wv(kid(pr, 'tag')) || '',
      cb = [...pr.children].find(x => x.localName === 'checkbox');
    if (cb) {
      const ch = [...cb.children].find(x => x.localName === 'checked');
      const on = ch && /^(1|true)$/.test(ch.getAttributeNS(NS.w14, 'val') || ch.getAttribute('w14:val') || '');
      if (on) {
        ch.setAttributeNS(NS.w14, 'w14:val', '0');
        const un = [...cb.children].find(x => x.localName === 'uncheckedState');
        const code = un && (un.getAttributeNS(NS.w14, 'val') || un.getAttribute('w14:val'));
        const t = all(c, 't')[0];
        if (t) t.textContent = code ? String.fromCharCode(parseInt(code, 16)) : '☐';
        n.checks++;
      }
      continue;
    }
    const block = kids(c, 'p').length || kids(c, 'tbl').length || kids(c, 'tc').length;
    if (tag.startsWith('fa:ph:')) {
      const nm = tag.slice(6),
        im = drawings(c);
      n.imgs += im;
      n.fields++;
      const ph = `<w:r>${rpOf(c)}<w:t xml:space="preserve">{{${xe(nm)}}}</w:t></w:r>`;
      const nodes = frag(block ? `<w:p>${ppOf(c)}${ph}</w:p>` : ph);
      nodes.forEach(x => sdt.parentNode.insertBefore(x, sdt));
      sdt.remove();
      continue;
    }
    if (kid(pr, 'showingPlcHdr')) continue;
    const im = drawings(c),
      txt = all(c, 't')
        .map(t => t.textContent)
        .join('')
        .trim();
    if (!txt && !im) continue;
    n.fields++;
    n.imgs += im;
    // ursprünglichen Text (z. B. „tt.mm.jj“) wiederherstellen
    const tgv = tag.startsWith('imsv:') ? tag.slice(5) : null,
      isDate = !!kid(pr, 'date');
    if (tgv != null || isDate) {
      const orig =
        tgv != null
          ? tgv
          : /^[a-z]{2}\.[a-z]{2}\.[a-z]{2,4}$/i.test(txt)
            ? txt
            : S.lang === 'en' || docLang(xml) === 'en'
              ? 'dd.mm.yy'
              : 'tt.mm.jj';
      if (txt === orig && !im) {
        n.fields--;
        continue;
      }
      const rp = serX(kid(pr, 'rPr')),
        p0 = all(c, 'p')[0],
        pp = p0 ? serX(kid(p0, 'pPr')) : '';
      const run = `<w:r>${rp}<w:t xml:space="preserve">${xe(orig)}</w:t></w:r>`;
      c.replaceChildren(...frag(block && !kids(c, 'tc').length ? `<w:p>${pp}${run}</w:p>` : run));
      if (tgv != null) kids(pr, 'tag').forEach(x => x.remove());
      continue;
    }
    const tc = kids(c, 'tc')[0],
      host = tc || c;
    if (block) {
      const pp = ppOf(host),
        keep = tc ? kids(tc, 'tcPr') : [];
      host.replaceChildren(...keep, ...frag(`<w:p>${pp}</w:p>`));
    } else c.replaceChildren(...frag(`<w:r>${rpOf(c)}<w:t xml:space="preserve">${BLANK}</w:t></w:r>`));
  }
  for (const fc of all(body, 'fldChar')) {
    if (wa(fc, 'fldCharType') !== 'begin') continue;
    const ff = kid(fc, 'ffData');
    if (!ff) continue;
    const cbx = kid(ff, 'checkBox');
    if (cbx) {
      const ch = kid(cbx, 'checked');
      const on = ch ? !/^(0|false)$/.test(wv(ch) || '1') : /^(1|true)$/.test(wv(kid(cbx, 'default')) || '');
      if (on) {
        kids(cbx, 'checked').forEach(x => x.remove());
        const df = kid(cbx, 'default');
        if (df) df.setAttributeNS(W, 'w:val', '0');
        n.checks++;
      }
      continue;
    }
    if (!kid(ff, 'textInput')) continue;
    const r0 = fc.parentNode;
    let x = r0.nextElementSibling,
      sep = null,
      end = null;
    const res = [];
    while (x) {
      const f = all(x, 'fldChar')[0],
        ty = f && wa(f, 'fldCharType');
      if (ty === 'separate' && !sep) sep = x;
      else if (ty === 'end') {
        end = x;
        break;
      } else if (sep) res.push(x);
      x = x.nextElementSibling;
    }
    if (!sep || !end) continue;
    const txt = res
        .map(r =>
          all(r, 't')
            .map(t => t.textContent)
            .join('')
        )
        .join('')
        .replace(/[\s\u2002]/g, ''),
      im = res.reduce((a, r) => a + drawings(r), 0);
    if (!txt && !im) continue;
    n.fields++;
    n.imgs += im;
    const rp = (() => {
      const q = kid(r0, 'rPr');
      return q ? ser.serializeToString(q) : '';
    })();
    res.forEach(r => r.remove());
    frag(`<w:r>${rp}<w:t xml:space="preserve">${BLANK}</w:t></w:r>`).forEach(y => end.parentNode.insertBefore(y, end));
  }
  // nicht mehr benutzte Bilder entfernen
  const docStr = ser.serializeToString(xml),
    relsPath = 'word/_rels/document.xml.rels',
    rf = z.file(relsPath);
  if (rf) {
    const rels = P(await rf.async('string'));
    const others = [];
    for (const name of Object.keys(z.files)) if (/\.rels$/.test(name) && name !== relsPath) others.push(await z.file(name).async('string'));
    for (const r of [...rels.getElementsByTagName('Relationship')]) {
      if (!/\/image$/.test(r.getAttribute('Type') || '')) continue;
      const id = r.getAttribute('Id');
      if (docStr.includes('"' + id + '"')) continue;
      const t = r.getAttribute('Target') || '';
      r.remove();
      const path = t.startsWith('/') ? t.slice(1) : 'word/' + t.replace(/^\.\//, '');
      const base = t.split('/').pop();
      if (
        !others.some(o => o.includes(base)) &&
        ![...rels.getElementsByTagName('Relationship')].some(q => (q.getAttribute('Target') || '').endsWith(base))
      )
        z.remove(path);
    }
    let rs = ser.serializeToString(rels);
    if (!rs.startsWith('<?xml')) rs = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + rs;
    z.file(relsPath, rs);
  }
  let ds = docStr;
  if (!ds.startsWith('<?xml')) ds = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + ds;
  z.file('word/document.xml', ds);
  n.bytes = await z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  return n;
}
function openClean() {
  $('cleanHint').innerHTML = '';
  $('cleanBox').innerHTML =
    `<div class="card" style="margin-top:10px"><b>Alle Eintragungen aus „${esc(S.tplName)}“ entfernen?</b><p class="mut" style="margin:6px 0">Texte, Bilder und Häkchen in den Formularfeldern werden gelöscht. Das reine Dokument mit Logo, Kopfzeilen, festen Texten und Tabellen bleibt erhalten.</p>
  <label class="chk"><input type="checkbox" id="cAlso" checked><span>Auch die in der App gespeicherten Antworten, Bilder, Messwerte und Auftragsdateien löschen</span></label>
  <div class="row"><button class="pri" id="cYes">Bereinigen</button><button id="cNo">Abbrechen</button></div></div>`;
  $('cNo').onclick = () => ($('cleanBox').innerHTML = '');
  $('cYes').onclick = async () => {
    const msg = $('tplMsg'),
      wipe = $('cAlso').checked;
    $('cleanBox').innerHTML = '';
    msg.textContent = 'Bereinige …';
    try {
      const c = await cleanDocx(tplBytes);
      const pts = await setTemplate(S.tplName, c.bytes, wipe);
      msg.textContent =
        'Bereinigt: ' +
        c.fields +
        ' Felder geleert, ' +
        c.imgs +
        ' Bilder und ' +
        c.checks +
        ' Häkchen entfernt' +
        (wipe ? ', App-Daten gelöscht' : '') +
        '. ' +
        pts.length +
        ' Punkte bereit.';
      $('okChk').checked = false;
      $('bMake').disabled = true;
      $('bDoc').disabled = true;
      $('outMsg').textContent = '';
      renderAll();
      if (!S.job.kind) askJob();
      else go(0);
    } catch (e) {
      msg.textContent = 'Fehler: ' + fehlerText(e);
    }
  };
}
$('bClean').onclick = openClean;
$('bTplDl').onclick = async () => {
  const msg = $('tplMsg');
  try {
    const c = await cleanDocx(tplBytes);
    const nm = S.tplName.replace(/\.(docx|dotx)$/i, '') + ' leer.docx';
    download(nm, new Blob([c.bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
    msg.textContent = 'Gespeichert: ' + nm;
  } catch (e) {
    msg.textContent = 'Fehler: ' + fehlerText(e);
  }
};
