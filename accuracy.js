/* IMS IBN & Bericht – vorhandene Accuracy-Tabelle (Excel mit Makro) füllen. Nur Zellinhalte werden geändert; Format, Makro und Diagramme bleiben.
   Aufbau: Kopf B4–B9, Faktor F8, Bleche D15:F46, Stapel A18:B38, Messwerte ab C88 (eine Spalte je Kanal). */
window.IMSAcc = (() => {
  'use strict';
  const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
    CH = 128,
    BM = 32,
    ZM = 21;
  const cn = s => [...s].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0),
    cl = n => {
      let s = '';
      while (n) {
        const r = (n - 1) % 26;
        s = String.fromCharCode(65 + r) + s;
        n = (n - 1 - r) / 26;
      }
      return s;
    };
  async function auf(buf) {
    const z = await IMSWache.zip(buf),
      px = async p => {
        const f = z.file(p);
        if (!f) throw new IMSFehler('Das ist keine Excel-Datei');
        return IMSWache.xml(await f.async('string'), 'application/xml');
      },
      wb = await px('xl/workbook.xml'),
      rel = await px('xl/_rels/workbook.xml.rels'),
      R = {};
    for (const r of rel.getElementsByTagName('Relationship')) R[r.getAttribute('Id')] = r;
    const ss = z.file('xl/sharedStrings.xml')
      ? [...(await px('xl/sharedStrings.xml')).getElementsByTagNameNS(NS, 'si')].map(si =>
          [...si.getElementsByTagNameNS(NS, 't')]
            .filter(t => t.parentNode.localName !== 'rPh')
            .map(t => t.textContent)
            .join('')
        )
      : [];
    const sh = [];
    for (const s of wb.getElementsByTagNameNS(NS, 'sheet')) {
      const r = R[s.getAttribute('r:id')];
      if (r && /worksheet$/.test(r.getAttribute('Type'))) {
        const t = r.getAttribute('Target'),
          p = t[0] === '/' ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '');
        sh.push({ p, doc: await px(p) });
      }
    }
    return { z, wb, rel, ss, sh };
  }
  function zellen(x, doc) {
    const M = new Map();
    for (const c of doc.getElementsByTagNameNS(NS, 'c')) {
      const v = c.getElementsByTagNameNS(NS, 'v')[0],
        t = c.getAttribute('t');
      let w = null;
      if (t === 'inlineStr') w = c.textContent;
      else if (v)
        w =
          t === 's' ? x.ss[+v.textContent] : t === 'str' || t === 'e' ? v.textContent : t === 'b' ? v.textContent === '1' : +v.textContent;
      M.set(c.getAttribute('r'), { c, w, f: c.getElementsByTagNameNS(NS, 'f')[0] || null });
    }
    return M;
  }
  const istAcc = M => /Genauigkeitskontrolle/.test((M.get('B1') || {}).w || '') && /Dateiname/.test((M.get('B86') || {}).w || '');
  const folge = a => {
    const r = [];
    for (const x of a) {
      const l = r[r.length - 1];
      l && x === l[1] + 1 ? (l[1] = x) : r.push([x, x]);
    }
    return r;
  };
  // d: {auftrag,kunde,stelle,wer,satz,datum:[j,m,t], bleche:[[nr,µm]], m:[{t:µm,b:[nr]}], ch:[{n:Name,v:[µm|null je Dicke]}]}
  async function fuelle(buf, d) {
    if (d.ch.length > CH) throw new IMSFehler('Die Accuracy-Tabelle fasst ' + CH + ' Kanäle, gemessen sind ' + d.ch.length);
    if (d.m.length > ZM) throw new IMSFehler('Die Accuracy-Tabelle fasst ' + ZM + ' Dicken, gemessen sind ' + d.m.length);
    let B = d.bleche;
    if (B.length > BM) {
      const u = new Set(d.m.flatMap(q => q.b || []));
      B = B.filter(p => u.has(p[0]));
    }
    if (B.length > BM) throw new IMSFehler('Die Accuracy-Tabelle fasst ' + BM + ' Bleche, benutzt sind ' + B.length);
    const x = await auf(buf);
    let s = null,
      M = null;
    for (const q of x.sh) {
      const m = zellen(x, q.doc);
      if (istAcc(m)) {
        s = q;
        M = m;
        break;
      }
    }
    if (!s) throw new IMSFehler('Das ist keine Accuracy-Tabelle. Erwartet wird ein Blatt mit „Genauigkeitskontrolle“ in Zelle B1');
    const doc = s.doc,
      reihe = n => {
        const SD = doc.getElementsByTagNameNS(NS, 'sheetData')[0];
        for (const r of SD.children) {
          const i = +r.getAttribute('r');
          if (i === n) return r;
          if (i > n) {
            const q = doc.createElementNS(NS, 'row');
            q.setAttribute('r', n);
            SD.insertBefore(q, r);
            return q;
          }
        }
        const q = doc.createElementNS(NS, 'row');
        q.setAttribute('r', n);
        SD.append(q);
        return q;
      },
      neu = r => {
        const [, a, n] = /([A-Z]+)(\d+)/.exec(r),
          R = reihe(+n),
          c = doc.createElementNS(NS, 'c');
        c.setAttribute('r', r);
        const v = [...R.children].find(q => cn(/[A-Z]+/.exec(q.getAttribute('r'))[0]) > cn(a));
        v ? R.insertBefore(c, v) : R.append(c);
        const o = { c, w: null, f: null };
        M.set(r, o);
        return o;
      };
    const set = (r, v, f) => {
      let o = M.get(r);
      if (!o) {
        if (v == null && !f) return;
        o = neu(r);
      }
      if (o.f && o.f.getAttribute('t') === 'shared') throw new IMSFehler('Zelle ' + r + ' enthält eine verknüpfte Formel');
      while (o.c.firstChild) o.c.firstChild.remove();
      o.c.removeAttribute('t');
      o.f = null;
      const add = (n, t) => {
        const q = doc.createElementNS(NS, n);
        q.textContent = t;
        o.c.appendChild(q);
        return q;
      };
      if (f) {
        o.f = add('f', f);
        if (v != null) add('v', v);
      } else if (typeof v === 'number') add('v', v);
      else if (v != null && v !== '') {
        o.c.setAttribute('t', 'inlineStr');
        const i = doc.createElementNS(NS, 'is'),
          t = doc.createElementNS(NS, 't');
        t.textContent = v;
        t.setAttribute('xml:space', 'preserve');
        i.appendChild(t);
        o.c.appendChild(i);
      }
    };
    for (const [r, v] of [
      ['B4', d.auftrag],
      ['B5', d.kunde],
      ['B6', d.stelle],
      ['B7', d.wer],
      ['B8', d.satz]
    ])
      set(r, v ? String(v) : null);
    if (d.datum) set('B9', Math.round((Date.UTC(d.datum[0], d.datum[1] - 1, d.datum[2]) - Date.UTC(1899, 11, 30)) / 864e5));
    set('F8', 1);
    for (let i = 0; i < BM; i++) {
      set('D' + (15 + i), B[i] ? String(B[i][0]) : null);
      set('F' + (15 + i), B[i] ? B[i][1] : null);
    }
    for (let i = 0; i < ZM; i++) {
      const m = d.m[i],
        a = 'A' + (18 + i),
        b = 'B' + (18 + i);
      if (!m) {
        set(a, null);
        set(b, null);
        continue;
      }
      const J = B.map((p, j) => ((m.b || []).includes(p[0]) ? j + 1 : 0)).filter(Boolean);
      if (!J.length) {
        set(a, null);
        set(b, m.t);
        continue;
      }
      const R = folge(J);
      set(a, R.map(([p, q]) => (p === q ? '' + p : p + '-' + q)).join(', '));
      set(
        b,
        +J.reduce((t, j) => t + B[j - 1][1], 0).toFixed(6),
        'F$8*SUM(' + R.map(([p, q]) => 'F$' + (14 + p) + (p === q ? '' : ':F$' + (14 + q))).join(',') + ')'
      );
    }
    for (let k = 1; k <= CH; k++) {
      const c = cl(k + 2),
        h = d.ch[k - 1];
      for (let i = 0; i < ZM; i++) set(c + (88 + i), h && typeof h.v[i] === 'number' ? h.v[i] : null);
      if (h) set(c + '86', h.n);
    }
    // Excel rechnet beim Öffnen alles neu; alte Ergebnisse der übrigen Formeln entfernen, damit nirgends Werte einer früheren Messung stehen
    const eig = new Set(d.m.map((_, i) => 'B' + (18 + i)));
    for (const [r, o] of M)
      if (o.f && !eig.has(r)) {
        for (const v of [...o.c.getElementsByTagNameNS(NS, 'v')]) v.remove();
        o.c.removeAttribute('t');
      }
    const ser = q => {
      const t = new XMLSerializer().serializeToString(q);
      return t.startsWith('<?xml') ? t : '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + t;
    };
    x.z.file(s.p, ser(doc));
    let cp = x.wb.getElementsByTagNameNS(NS, 'calcPr')[0];
    if (!cp) {
      cp = x.wb.createElementNS(NS, 'calcPr');
      const n = x.wb.documentElement,
        v = [...n.children].find(q => /^(oleSize|customWorkbookViews|pivotCaches|extLst|fileRecoveryPr|webPublishing)$/.test(q.localName));
      v ? n.insertBefore(cp, v) : n.append(cp);
    }
    cp.setAttribute('fullCalcOnLoad', '1');
    x.z.file('xl/workbook.xml', ser(x.wb));
    if (x.z.file('xl/calcChain.xml')) {
      x.z.remove('xl/calcChain.xml');
      for (const r of [...x.rel.getElementsByTagName('Relationship')]) if (/calcChain$/.test(r.getAttribute('Type'))) r.remove();
      x.z.file('xl/_rels/workbook.xml.rels', ser(x.rel));
      const ct = IMSWache.xml(await x.z.file('[Content_Types].xml').async('string'), 'application/xml');
      for (const o of [...ct.getElementsByTagName('Override')]) if (/calcChain/.test(o.getAttribute('PartName'))) o.remove();
      x.z.file('[Content_Types].xml', ser(ct));
    }
    return x.z.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.ms-excel.sheet.macroEnabled.12' });
  }
  async function pruef(buf) {
    const x = await auf(buf);
    return x.sh.some(s => istAcc(zellen(x, s.doc)));
  }
  return { fuelle, pruef };
})();
