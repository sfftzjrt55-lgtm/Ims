/* Service Tool – Auswertung alter Berichte und Checklisten, Messwertvergleich und eigener Kurzbericht. Läuft vollständig auf dem Gerät. */
window.IMSAna = (() => {
  'use strict';
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const tidy = s =>
    String(s || '')
      .replace(/[\u2002\u00A0\s]+/g, ' ')
      .trim();

  // ---------- PDF lesen und anzeigen (pdf.js, liegt in der App) ----------
  const SUM = {
    lib: 'sha384-8Nzt4NtLKsO5Ksqwrdc+JzLh0297H8590bi0lcBPKcMRxReio/DNZsRsiBMZydqe',
    worker: 'sha384-h2OX4gf3I6e1sZFfB/7wpAKzqaygzUba1e7GWT5x1gZqWrNDRIrSERQHlEFPSfu+',
    jpx: 'sha384-zUaz4HmvfKEHP9lus9TOMat1FFL0UcpbPw5V11mhoW2ma/L1IDw03o1QQqv7AkF2',
    jbig2: 'sha384-iaCfit7ahDwR6i0sUBtQtjqoUs/cixFPu1hRkl4j14vBZ9WWoGkJhy0wQ9N9P5ED'
  };
  // Jede Datei wird geladen, gegen ihre Prüfsumme geprüft und erst dann aus dem Speicher gestartet
  let pj = null;
  const nicht = () => new IMSFehler('Die PDF-Anzeige konnte nicht geladen werden.');
  const teil = (k, f) =>
      fetch('pdfjs/' + f, { integrity: SUM[k] })
        .then(r => {
          if (!r.ok) throw nicht();
          return r.arrayBuffer();
        })
        .catch(() => {
          throw nicht();
        }),
    alsJs = b => URL.createObjectURL(new Blob([b], { type: 'text/javascript' }));
  const EXTRA = { 'openjpeg.wasm': 'jpx', 'jbig2.wasm': 'jbig2' };
  class Teile {
    async fetch({ kind, filename }) {
      if (kind !== 'wasmUrl' || !Object.hasOwn(EXTRA, filename)) throw nicht();
      return new Uint8Array(await teil(EXTRA[filename], filename));
    }
  }
  const pdfjs = () =>
    pj ||
    (pj = (async () => {
      const [a, b] = await Promise.all([teil('lib', 'pdf.min.mjs'), teil('worker', 'pdf.worker.min.mjs')]),
        u = alsJs(a),
        L = await import(u);
      URL.revokeObjectURL(u);
      L.GlobalWorkerOptions.workerSrc = alsJs(b);
      return L;
    })().catch(e => {
      pj = null;
      throw e instanceof IMSFehler ? e : nicht();
    }));
  const openPdf = async b => {
    const L = await pdfjs();
    try {
      return await L.getDocument({
        data: b.slice(),
        isEvalSupported: false,
        useSystemFonts: true,
        useWorkerFetch: false,
        BinaryDataFactory: Teile,
        wasmUrl: 'pdfjs/',
        enableXfa: false,
        verbosity: 0
      }).promise;
    } catch (e) {
      throw new IMSFehler(
        e && e.name === 'PasswordException'
          ? 'Die PDF ist mit einem Passwort geschützt'
          : 'Die PDF ist beschädigt und lässt sich nicht öffnen'
      );
    }
  };
  async function showPdf(b, box, alive) {
    const d = await openPdf(b),
      w = Math.min(900, Math.max(280, box.clientWidth || 360)),
      z = Math.min(2, window.devicePixelRatio || 1);
    box.textContent = '';
    for (let i = 1; i <= d.numPages; i++) {
      if (alive && !alive()) break;
      const p = await d.getPage(i),
        v0 = p.getViewport({ scale: 1 }),
        v = p.getViewport({ scale: (w / v0.width) * z }),
        c = document.createElement('canvas');
      c.width = Math.round(v.width);
      c.height = Math.round(v.height);
      c.style.width = '100%';
      c.setAttribute('role', 'img');
      c.setAttribute('aria-label', 'Seite ' + i);
      box.append(c);
      await p.render({ canvas: c, viewport: v }).promise;
      p.cleanup();
    }
    const n = d.numPages;
    d.loadingTask.destroy();
    return n;
  }

  // Zeilen mit Lage auf der Seite für Tabellen: { R: [[{x, w, t}]], n: Zahl der Textstücke, seiten }
  async function pdfZeilen(b, max = 40) {
    const d = await openPdf(b),
      R = [],
      seiten = d.numPages;
    let n = 0;
    for (let i = 1; i <= Math.min(seiten, max); i++) {
      const p = await d.getPage(i),
        v = p.getViewport({ scale: 1 }),
        T = v.transform,
        L = [];
      for (const it of (await p.getTextContent()).items) {
        if (!it.str || !it.str.trim()) continue;
        n++;
        // Gedrehte Seiten: Lage so umrechnen, wie man die Seite sieht
        const [, , , , e, f] = it.transform,
          x = T[0] * e + T[2] * f + T[4],
          y = T[1] * e + T[3] * f + T[5],
          h = Math.hypot(it.transform[2], it.transform[3]) || it.height || 10;
        let l = L.find(q => Math.abs(q.y - y) < Math.max(2, h * 0.35));
        if (!l) L.push((l = { y, it: [] }));
        l.it.push({ x, w: it.width || 0, h, t: it.str });
      }
      L.sort((a, q) => a.y - q.y);
      for (const l of L) {
        const Z = [];
        for (const c of l.it.sort((a, q) => a.x - q.x)) {
          const z = Z[Z.length - 1],
            g = z ? c.x - z.x - z.w : 0;
          if (z && g < Math.max(4, c.h * 0.75)) {
            z.t += (g > c.h * 0.12 && !/\s$/.test(z.t) ? ' ' : '') + c.t;
            z.w = c.x + c.w - z.x;
          } else Z.push({ x: c.x, w: c.w, t: c.t });
        }
        R.push(Z);
      }
      p.cleanup();
    }
    d.loadingTask.destroy();
    return { R, n, seiten };
  }
  async function pdfBild(b, i, lang) {
    const d = await openPdf(b),
      p = await d.getPage(i),
      v0 = p.getViewport({ scale: 1 }),
      v = p.getViewport({ scale: lang / Math.max(v0.width, v0.height) }),
      c = document.createElement('canvas');
    c.width = Math.round(v.width);
    c.height = Math.round(v.height);
    await p.render({ canvas: c, viewport: v }).promise;
    d.loadingTask.destroy();
    return c;
  }

  // ---------- Alte Dokumente in Abschnitte zerlegen: [{h, rows:[{t, cb, cells}]}] ----------
  const isBox = /[☐☒☑□■✓✗]/,
    ON = /[☒☑■✓✗]/;
  function rowOf(t) {
    const b = [...t].filter(c => isBox.test(c));
    const o = { t: tidy(t.replace(/[☐☒☑□■✓✗]/g, ' ')) };
    if (b.length >= 5) {
      o.cb = b.slice(-5).map(c => ON.test(c));
    } else if (b.length >= 2) {
      o.opt = [...t.matchAll(/([☐☒☑□■✓✗])\s*([^☐☒☑□■✓✗]*)/g)].map(m => [ON.test(m[1]), tidy(m[2])]);
      o.t = tidy(t.split(isBox)[0]);
    }
    return o;
  }
  async function docxSecs(b) {
    const z = await IMSWache.zip(b),
      f = z.file('word/document.xml');
    if (!f) throw new IMSFehler('Das ist keine Word-Datei.');
    const x = IMSWache.xml(await f.async('string'), 'application/xml'),
      body = x.getElementsByTagNameNS(W, 'body')[0];
    let sec = { h: '', rows: [], tabs: [] };
    const out = [sec];
    const at = (e, n) => (e ? e.getAttributeNS(W, n) || e.getAttribute('w:' + n) : ''),
      kid = (e, n) => e && [...e.children].find(c => c.namespaceURI === W && c.localName === n);
    const txt = el => {
      let s = '';
      (function w(n) {
        for (const c of n.children) {
          if (c.localName === 'instrText' || c.localName === 'AlternateContent') continue;
          if (c.localName === 't') s += c.textContent;
          else if (c.localName === 'tab') s += ' ';
          else if (c.localName === 'br') s += '\n';
          else w(c);
        }
      })(el);
      return s;
    };
    const walk = el => {
      for (const c of el.children) {
        if (c.namespaceURI !== W) continue;
        if (c.localName === 'sdt') {
          const k = kid(c, 'sdtContent');
          if (k) walk(k);
          continue;
        }
        if (c.localName === 'p') {
          const st = at(kid(kid(c, 'pPr'), 'pStyle'), 'val') || '',
            t = txt(c);
          if (/^(toc|verzeichnis)/i.test(st)) continue;
          if (/berschrift|heading/i.test(st) && tidy(t)) {
            sec = { h: tidy(t), rows: [], tabs: [] };
            out.push(sec);
            continue;
          }
          for (const l of t.split('\n')) if (tidy(l)) sec.rows.push(rowOf(l));
          continue;
        }
        if (c.localName === 'tbl') {
          const T = [];
          for (const tr of c.getElementsByTagNameNS(W, 'tr')) {
            const cells = [];
            (function tcs(n) {
              for (const q of n.children) {
                if (q.localName === 'tc')
                  cells.push(
                    tidy([...q.getElementsByTagNameNS(W, 'p')].map(txt).join('\n').replace(/\n+/g, ' / ')).replace(
                      /^( ?\/ ?)+|( ?\/ ?)+$/g,
                      ''
                    )
                  );
                else if (q.localName === 'sdt' || q.localName === 'sdtContent') tcs(q);
              }
            })(tr);
            if (cells.some(Boolean)) {
              T.push(cells);
              sec.rows.push({ ...rowOf(cells.filter(Boolean).join(' | ')), cells });
            }
          }
          if (T.length > 1) sec.tabs.push(T);
        }
      }
    };
    walk(body);
    return out;
  }
  const nrm = s =>
    tidy(s)
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  async function pdfSecs(b, titles) {
    const d = await openPdf(b),
      T = new Set(titles.map(nrm));
    let sec = { h: '', rows: [], tabs: [] };
    const out = [sec];
    let any = 0;
    for (let i = 1; i <= d.numPages; i++) {
      const p = await d.getPage(i),
        c = await p.getTextContent(),
        L = [];
      for (const it of c.items) {
        if (!it.str || !it.str.trim()) continue;
        any++;
        const x = it.transform[4],
          y = it.transform[5];
        let l = L.find(q => Math.abs(q.y - y) < 3);
        if (!l) L.push((l = { y, it: [] }));
        l.it.push([x, it.str, it.width || 0]);
      }
      L.sort((a, b) => b.y - a.y);
      for (const l of L) {
        l.it.sort((a, b) => a[0] - b[0]);
        let s = '',
          end = null;
        const cells = [''];
        for (const [x, t, w] of l.it) {
          if (end != null && x - end > 14) {
            cells.push('');
            s += ' ';
          } else if (end != null && x - end > 1.2) ((s += ' '), (cells[cells.length - 1] += ' '));
          s += t;
          cells[cells.length - 1] += t;
          end = x + w;
        }
        const t = tidy(s);
        if (/\.{6,}|^(seite )?\d+ ?(von|\/) ?\d+$/i.test(t)) continue;
        const h = tidy(t.replace(/^\d+(\.\d+)*\.?\s+/, ''));
        if (T.has(nrm(h)) && h.length > 2) {
          if (sec.h && nrm(sec.h) === nrm(h)) continue;
          sec = { h, rows: [], tabs: [] };
          out.push(sec);
          continue;
        }
        const r = rowOf(t);
        if (cells.length > 1) r.cells = cells.map(tidy);
        r.pg = i;
        sec.rows.push(r);
      }
    }
    // Kopf- und Fußzeilen: Zeilen, die auf mindestens drei Seiten gleich stehen (Seitenzahl egal)
    const nz = t => t.replace(/\d+/g, '#'),
      cn = {};
    for (const s of out)
      for (const r of s.rows) {
        const k = nz(r.t);
        (cn[k] = cn[k] || new Set()).add(r.pg);
      }
    for (const s of out) s.rows = s.rows.filter(r => r.cb || cn[nz(r.t)].size < 3);
    d.loadingTask.destroy();
    if (!any) throw new IMSFehler('In dieser PDF steht kein lesbarer Text, zum Beispiel weil sie eingescannt ist. Nimm die Word-Datei.');
    return out;
  }

  // ---------- Auswertung in Stichpunkten ----------
  const R = {
    last: /^(offene punkte aus|open points from)/i,
    open: /offene.*punkte|restpunkte|open (points|items)/i,
    prob: /problem.*(mehrauf|additional)|^problem/i,
    arr: /anreise|arrival/i,
    dep: /abreise|departure/i,
    note: /anmerkung|^notes?$/i,
    mess: /messwert|measuring values|measurement$/i,
    gen: /allgemeine angaben|general information/i
  };
  const FIX =
    /^(beschreibung|description|datum|date|kunde|customer|ims|bemerkungen?:?|remarks?:?|problem beschreibung|problem description|lösung|solution|bild|picture|zeitaufwand.*|expenses?.*|ort,? datum|place,? date|ims mitarbeiter|ims employee|-|\.)$/i;
  const SIGN = /^(ort,? datum|place,? date)\b.*(ims|$)/i;
  const key = r => nrm(r.t);
  // leer: Texte der leeren Vorlage, damit feste Hinweise nicht als Eintragung zählen
  function auswerten(secs, leer) {
    const o = { kopf: {}, offen: [], nio: [], nb: [], ohne: [], behoben: [], prob: [], bem: [], fertig: '', tabs: [], wartung: false },
      fix = leer || new Set(),
      frei = r => r.t && !FIX.test(r.t) && !fix.has(key(r)) && !(r.cells && r.cells.filter(Boolean).every(c => FIX.test(c)));
    for (const s of secs)
      for (const r of s.rows) {
        const c = r.cells && r.cells.filter(Boolean),
          m = c && c.length === 2 ? [c[0].replace(/\s*:$/, ''), c[1]] : (/^([^:]{3,48}?)\s*:\s*(\S.*)$/.exec(r.t) || []).slice(1);
        if (m.length !== 2) continue;
        if (s.h && !R.gen.test(s.h)) continue;
        const l = m[0],
          v = m[1].replace(/^[:\s]+/, '');
        if (!v) continue;
        if (/tt\.mm|dd\.mm/i.test(v)) continue;
        const k = /^(projekt|project)/i.test(l)
          ? 'projekt'
          : /anlagenbez|system designation/i.test(l)
            ? 'typ'
            : /^(anlage|installation)/i.test(l)
              ? 'anlage'
              : /^(kunde|company|customer)/i.test(l)
                ? 'kunde'
                : /durchgeführt am|carried out on|(^| )(bis|to)$|travel to/i.test(l)
                  ? 'datum'
                  : /^(von|reise von|travel date)/i.test(l)
                    ? 'von'
                    : /auftrag|order/i.test(l)
                      ? 'auftrag'
                      : '';
        if (k && !o.kopf[k]) o.kopf[k] = v;
      }
    for (const s of secs) {
      let bem = false,
        prev = '';
      for (const [i, r] of s.rows.entries()) {
        if (r.cb) {
          o.wartung = true;
          const k = r.cb.findIndex(Boolean),
            t = tidy(prev + ' ' + r.t),
            e = { s: s.h, t };
          prev = '';
          bem = false;
          if (r.cb[2]) o.behoben.push(e);
          else if (r.cb[1]) o.nio.push(e);
          else if (r.cb[3]) o.nb.push(e);
          else if (k < 0) o.ohne.push(e);
          continue;
        }
        if (r.opt) {
          const c = r.opt.find(x => x[0]);
          if (/abgeschlossen|completed/i.test(r.t) && c) o.fertig = c[1];
          continue;
        }
        if (/^(bemerkung(en)?|remarks?)\s*:?/i.test(r.t) && !R.open.test(s.h)) {
          bem = true;
          const q = r.t.replace(/^(bemerkung(en)?|remarks?)\s*:?\s*/i, '');
          if (q) o.bem.push({ s: s.h, t: q });
          continue;
        }
        if (s.rows[i + 1] && s.rows[i + 1].cb && !bem) {
          prev = r.t;
          continue;
        }
        if (!frei(r) || (s.rows[i + 1] && SIGN.test(s.rows[i + 1].t))) continue;
        const e = { s: s.h, t: r.t };
        if (R.last.test(s.h)) o.alt = [...(o.alt || []), e];
        else if (R.open.test(s.h)) o.offen.push(e);
        else if (R.prob.test(s.h)) o.prob.push(e);
        else if (bem || R.note.test(s.h) || R.dep.test(s.h)) o.bem.push(e);
      }
      if (R.mess.test(s.h)) o.tabs.push(...s.tabs);
    }
    // Nicht angekreuzte Checkliste: nur zählen, wenn sie überhaupt benutzt wurde
    o.titel = secs.filter(s => s.h).map(s => s.h);
    if (o.wartung && !o.nio.length && !o.nb.length && !o.behoben.length && !secs.some(s => s.rows.some(r => r.cb && r.cb.some(Boolean))))
      o.leerCheck = true;
    return o;
  }
  const fixOf = secs => {
    const f = new Set();
    for (const s of secs) for (const r of s.rows) if (!r.cb && r.t) f.add(key(r));
    return f;
  };
  const zahl = (n, a, b) => n + ' ' + (n === 1 ? a : b);
  function stichpunkte(o) {
    const L = [],
      g = (t, a, art) => {
        if (a.length) L.push({ t, art, p: a.map(x => ({ ...x })) });
      };
    g('Offene Punkte', o.offen, 'offen');
    g('Nicht in Ordnung', o.nio, 'nio');
    g('Nicht gemacht', o.nb, 'nb');
    g('Ohne Haken geblieben', o.leerCheck ? [] : o.ohne, 'ohne');
    g('Probleme und Mehraufwände', o.prob, 'prob');
    g('Behoben, bitte nachsehen', o.behoben, 'behoben');
    g('Bemerkungen', o.bem, 'bem');
    g('Stand davor (aus der vorletzten Wartung)', o.alt || [], 'alt');
    return L;
  }
  const zeile = x => (x.s && !R.open.test(x.s) && !R.prob.test(x.s) ? x.s + ': ' : '') + x.t;

  // ---------- Messwerte ----------
  const num = t => {
    let s = String(t ?? '').trim();
    if (!s) return null;
    s = s
      .replace(/^([<>≈~±]\s*)/, '')
      .replace(/\s*(µm|um|mm|cm|nm|m|%|g\/m²|g\/m2|v|mv|a|ma|µa|°c|s|ms|hz|khz|cps)$/i, '')
      .replace(/\s/g, '');
    if (!/^[+-]?[\d.,]+(e[+-]?\d+)?$/i.test(s)) return null;
    if (s.includes(',') && s.includes('.'))
      s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (s.includes(',')) s = s.match(/,/g).length > 1 ? s.replace(/,/g, '') : s.replace(',', '.');
    else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
    const n = +s;
    return isFinite(n) ? n : null;
  };
  function spalten(rows) {
    let R0 = rows.map(r =>
      r.length === 1
        ? String(r[0])
            .trim()
            .split(/\t|\s*;\s*|\s{2,}/)
        : r
    );
    if (R0.filter(r => r.length === 1).length > R0.length * 0.6) R0 = R0.map(r => (r.length === 1 ? String(r[0]).trim().split(/\s+/) : r));
    const isD = r => {
      const f = r.filter(c => String(c).trim() !== '');
      return f.length && f.filter(c => num(c) != null).length >= Math.max(1, f.length * 0.5);
    };
    let first = R0.findIndex((r, i) => isD(r) && (i + 1 >= R0.length || isD(R0[i + 1]) || R0.length < 4));
    if (first < 0) first = R0.findIndex(isD);
    if (first < 0) return { cols: [], n: 0 };
    const D = R0.slice(first).filter(isD),
      H = first > 0 ? R0[first - 1] : [],
      w = Math.max(...D.map(r => r.length)),
      cols = [];
    for (let c = 0; c < w; c++) {
      const v = D.map(r => num(r[c]));
      if (v.filter(x => x != null).length >= Math.max(1, D.length * 0.6)) cols.push({ i: c, name: tidy(H[c]) || 'Spalte ' + (c + 1), v });
    }
    return { cols, n: D.length };
  }
  const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
  const korr = (a, b) => {
    const P = a.map((x, i) => [x, b[i]]).filter(p => p[0] != null && p[1] != null);
    if (P.length < 3) return 0;
    const mx = mean(P.map(p => p[0])),
      my = mean(P.map(p => p[1]));
    let xy = 0,
      xx = 0,
      yy = 0;
    for (const [x, y] of P) {
      xy += (x - mx) * (y - my);
      xx += (x - mx) ** 2;
      yy += (y - my) ** 2;
    }
    return xx && yy ? xy / Math.sqrt(xx * yy) : 0;
  };
  // Spalten für Soll und Ist vorschlagen: erst nach Namen, sonst nach dem Zusammenhang der Zahlen
  function raten(T) {
    const C = T.cols,
      S = /soll|nominal|nenn|referen|reference|target|zertif|certif|probe|sample|standard|normal/i,
      I = /\bist\b|ist[- ]?wert|mess|actual|measured|anzeige|reading|mittel|mean|average|\bavg\b/i,
      X = /abw|dev|diff|fehler|error|%|toler|nr|no\.|lfd|zeit|time|datum|date/i;
    let s = C.findIndex(c => S.test(c.name) && !X.test(c.name)),
      i = C.findIndex((c, k) => k !== s && I.test(c.name) && !X.test(c.name));
    const lauf = c => c.v.every((x, k) => x === k + (c.v[0] || 0));
    if (s < 0 || i < 0) {
      let b = null;
      for (let x = 0; x < C.length; x++)
        for (let y = 0; y < C.length; y++) {
          if (
            x === y ||
            (s >= 0 && x !== s) ||
            (i >= 0 && y !== i) ||
            (s < 0 && i < 0 && y < x) ||
            lauf(C[x]) ||
            X.test(C[x].name) ||
            X.test(C[y].name)
          )
            continue;
          const k = korr(C[x].v, C[y].v),
            r = mean(C[y].v.filter(q => q != null)) / (mean(C[x].v.filter(q => q != null)) || 1);
          if (k > 0.95 && r > 0.7 && r < 1.4 && (!b || k > b[2])) b = [x, y, k];
        }
      if (b) {
        s = b[0];
        i = b[1];
      }
    }
    if (i < 0) i = C.findIndex((c, k) => k !== s && !lauf(c) && !X.test(c.name));
    return { s, i };
  }
  function paare(T, s, i) {
    const a = T.cols[s],
      b = T.cols[i];
    if (!b) return [];
    if (!a) return b.v.filter(x => x != null).map((y, k) => [k + 1, y]);
    const m = new Map();
    a.v.forEach((x, k) => {
      const y = b.v[k];
      if (x == null || y == null) return;
      const q = m.get(x) || [];
      q.push(y);
      m.set(x, q);
    });
    return [...m]
      .map(([x, y]) => [x, mean(y), y.length, y.reduce((p, q) => (Math.abs(q - x) > Math.abs(p - x) ? q : p)), { sd: y.length > 1 ? statOf(y.map(z => [0, z])).sd : 0, df: y.length - 1 }])
      .sort((p, q) => p[0] - q[0]);
  }
  function linear(P) {
    const n = P.length;
    if (n < 2) return null;
    const X = P.map(p => p[0]),
      Y = P.map(p => p[1]),
      mx = mean(X),
      my = mean(Y);
    let xx = 0,
      xy = 0,
      yy = 0;
    for (let i = 0; i < n; i++) {
      xx += (X[i] - mx) ** 2;
      xy += (X[i] - mx) * (Y[i] - my);
      yy += (Y[i] - my) ** 2;
    }
    if (!xx) return null;
    const b = xy / xx,
      a = my - b * mx,
      res = P.map(([x, y]) => y - (a + b * x)),
      fs = Math.max(...X.map(Math.abs)) || 1,
      nl = n > 2 ? Math.max(...res.map(Math.abs)) : null,
      k = nl == null ? 0 : res.findIndex(r => Math.abs(r) === nl);
    const d = P.map(([x, y]) => y - x),
      dp = P.map(([x, y]) => (x ? ((y - x) / x) * 100 : null));
    return {
      n,
      a,
      b,
      r2: yy ? 1 - res.reduce((s, r) => s + r * r, 0) / yy : 1,
      nl,
      nlp: nl == null ? null : (nl / fs) * 100,
      nlx: P[k][0],
      fs,
      d,
      dp,
      md: mean(d),
      max: P.reduce((m, p, i) => (Math.abs(d[i]) > Math.abs(m.d) ? { x: p[0], d: d[i], p: dp[i] } : m), { x: P[0][0], d: 0, p: 0 })
    };
  }
  const statOf = P => {
    const Y = P.map(p => p[1]),
      m = mean(Y);
    return {
      n: Y.length,
      m,
      sd: Y.length > 1 ? Math.sqrt(Y.reduce((s, y) => s + (y - m) ** 2, 0) / (Y.length - 1)) : 0,
      min: Math.min(...Y),
      max: Math.max(...Y)
    };
  };
  const f = (x, n) =>
      x == null || !isFinite(x)
        ? '–'
        : (+x).toLocaleString('de-DE', { useGrouping: false, maximumFractionDigits: n ?? (Math.abs(x) >= 100 ? 2 : Math.abs(x) >= 1 ? 3 : 4) }),
    sg = (x, n) => (x > 0 ? '+' : '') + f(x, n);
  // Wie genau ist der Linearitätsfehler selbst bekannt? Aus der Streuung der Wiederholungen, in % vom Endwert. P: [Soll, Mittel, Zahl, , {sd, df}]
  function linRausch(P) {
    const Q = P.filter(p => p[4] && p[4].df > 0 && p[0]),
      df = Q.reduce((t, p) => t + p[4].df, 0);
    if (df < 2 || P.length < 3) return null;
    const r = Math.sqrt(Q.reduce((t, p) => t + p[4].df * (p[4].sd / p[0]) ** 2, 0) / df),
      X = P.map(p => p[0]),
      n = X.length,
      mx = mean(X),
      xx = X.reduce((t, x) => t + (x - mx) ** 2, 0),
      // Unsicherheit des Abstands zur Geraden an jeder Dicke, die größte zählt
      s = X.map((x, i) => Math.sqrt(X.reduce((t, y, j) => t + (((i === j ? 1 : 0) - 1 / n - ((x - mx) * (y - mx)) / xx) * ((r * y) / Math.sqrt(P[j][2] || 1))) ** 2, 0)));
    return { v: ((Math.max(...s) / Math.max(...X.map(Math.abs))) * 100) ** 2, df };
  }
  const TQ = df => (df < 3 ? 4.3 : df < 4 ? 3.18 : df < 6 ? 2.78 : df < 10 ? 2.45 : df < 20 ? 2.23 : 2.09);
  function vergleich(alt, neu, soll, einheit, tol) {
    const E = einheit ? ' ' + einheit : '',
      o = { soll, einheit: einheit || '', tol: tol > 0 ? tol : null, txt: [], rows: [] };
    if (!neu.length) throw new IMSFehler('In den neuen Messwerten stehen keine passenden Zahlen.');
    if (!soll) {
      const a = alt.length ? statOf(alt) : null,
        n = statOf(neu);
      o.sa = a;
      o.sn = n;
      if (a) {
        o.txt.push(
          'Der Mittelwert hat sich von ' +
            f(a.m) +
            E +
            ' auf ' +
            f(n.m) +
            E +
            ' verändert (' +
            sg(n.m - a.m) +
            E +
            (a.m ? ', ' + sg(((n.m - a.m) / a.m) * 100, 2) + ' %' : '') +
            ').'
        );
        if (a.n > 1 && n.n > 1) o.txt.push('Streuung (Standardabweichung): früher ' + f(a.sd) + E + ', jetzt ' + f(n.sd) + E + '.');
      } else o.txt.push('Mittelwert ' + f(n.m) + E + ', Streuung ' + f(n.sd) + E + ', Bereich ' + f(n.min) + ' bis ' + f(n.max) + E + '.');
      o.txt.push('Ohne Sollwerte lässt sich keine Linearität berechnen. Wähle dafür eine Spalte mit Sollwerten.');
      return o;
    }
    const la = linear(alt),
      ln = linear(neu);
    o.la = la;
    o.ln = ln;
    for (const [x, y, , w] of neu) {
      const q = alt.find(p => Math.abs(p[0] - x) <= Math.max(Math.abs(x) * 0.005, 1e-9));
      o.rows.push({
        x,
        alt: q ? q[1] : null,
        neu: y,
        da: q ? q[1] - q[0] : null,
        dn: y - x,
        pa: q && q[0] ? ((q[1] - q[0]) / q[0]) * 100 : null,
        pn: x ? ((y - x) / x) * 100 : null,
        pw: x ? (((w ?? y) - x) / x) * 100 : null,
        diff: q ? y - q[1] - (x - q[0]) : null
      });
    }
    for (const [x, y] of alt)
      if (!neu.some(p => Math.abs(p[0] - x) <= Math.max(Math.abs(x) * 0.005, 1e-9)))
        o.rows.push({ x, alt: y, neu: null, da: y - x, dn: null, pa: x ? ((y - x) / x) * 100 : null, pn: null, diff: null });
    o.rows.sort((p, q) => p.x - q.x);
    const g = o.rows.filter(r => r.diff != null);
    if (ln)
      o.txt.push(
        'Größte Abweichung jetzt: ' +
          sg(ln.max.d) +
          E +
          (ln.max.p != null ? ' (' + sg(ln.max.p, 2) + ' %)' : '') +
          ' bei Soll ' +
          f(ln.max.x) +
          E +
          '.' +
          (la
            ? ' Beim letzten Mal: ' +
              sg(la.max.d) +
              E +
              (la.max.p != null ? ' (' + sg(la.max.p, 2) + ' %)' : '') +
              ' bei ' +
              f(la.max.x) +
              E +
              '.'
            : '')
      );
    if (ln && ln.nl != null)
      o.txt.push(
        'Linearitätsfehler (größter Abstand zur Ausgleichsgeraden): jetzt ' +
          f(ln.nl) +
          E +
          ', das sind ' +
          f(ln.nlp, 3) +
          ' % vom größten Sollwert.' +
          (la && la.nl != null ? ' Vorher ' + f(la.nl) + E + ' (' + f(la.nlp, 3) + ' %).' : '')
      );
    else o.txt.push('Für die Linearität braucht es mindestens drei verschiedene Sollwerte.');
    if (la && la.nl != null && ln && ln.nl != null) {
      const d = ln.nlp - la.nlp,
        ra = linRausch(alt),
        rn = linRausch(neu),
        // Nur was größer ist als die eigene Streuung, zählt als Änderung
        ra2 = ra && rn ? TQ(Math.min(ra.df, rn.df)) * Math.sqrt(ra.v + rn.v) : null,
        q = Math.max(0.01, la.nlp * 0.1);
      o.urteil = Math.abs(d) <= q ? 'gleich' : ra2 == null ? 'offen' : Math.abs(d) <= ra2 ? 'rauschen' : d > 0 ? 'schlechter' : 'besser';
      o.txt.push(
        o.urteil === 'gleich'
          ? 'Die Linearität ist praktisch gleich geblieben.'
          : o.urteil === 'offen'
            ? 'Ob sich die Linearität wirklich geändert hat, lässt sich nicht sagen. Dafür muss bei beiden Besuchen jede Dicke mindestens zweimal gemessen sein.'
          : o.urteil === 'rauschen'
            ? 'Der Unterschied der Linearität ist nicht größer als die Streuung der Messung.'
          : o.urteil === 'besser'
            ? 'Die Linearität ist besser geworden, um ' + f(-d, 3) + ' Prozentpunkte.'
            : 'Die Linearität ist schlechter geworden, um ' + f(d, 3) + ' Prozentpunkte.'
      );
    }
    if (la && ln)
      o.txt.push(
        'Steigung: ' +
          f(la.b, 5) +
          ' vorher, ' +
          f(ln.b, 5) +
          ' jetzt (' +
          sg(((ln.b - la.b) / la.b) * 100, 3) +
          ' %). Nullpunkt: ' +
          sg(la.a) +
          E +
          ' vorher, ' +
          sg(ln.a) +
          E +
          ' jetzt.'
      );
    if (g.length) {
      const m = g.reduce((a, r) => (Math.abs(r.diff) > Math.abs(a.diff) ? r : a));
      o.txt.push(
        'Größte Veränderung zum letzten Mal: ' +
          sg(m.diff) +
          E +
          ' bei Soll ' +
          f(m.x) +
          E +
          '. ' +
          zahl(g.length, 'Sollwert ist', 'Sollwerte sind') +
          ' in beiden Messungen vorhanden.'
      );
    } else if (alt.length) o.txt.push('Kein Sollwert kommt in beiden Messungen vor, deshalb gibt es keinen Vergleich Punkt für Punkt.');
    if (o.tol) {
      const bad = o.rows.filter(r => r.pw != null && Math.abs(r.pw) > o.tol + 1e-9);
      o.bad = bad.map(r => r.x);
      o.txt.push(
        bad.length
          ? zahl(bad.length, 'Sollwert hat', 'Sollwerte haben') +
              ' mindestens eine Messung außerhalb deiner Toleranz von ±' +
              f(o.tol) +
              ' %: ' +
              bad.map(r => f(r.x)).join(', ') +
              E +
              '.'
          : 'Alle neuen Messungen liegen innerhalb deiner Toleranz von ±' + f(o.tol) + ' %.'
      );
    }
    return o;
  }
  // Abweichung über Sollwert, alt und neu. Liefert Linien für SVG und PDF.
  function kurve(o, w, h) {
    const P = o.rows.filter(r => r.da != null || r.dn != null);
    if (P.length < 2) return null;
    const pc = P.every(r => r.x),
      y = r => [pc ? r.pa : r.da, pc ? r.pn : r.dn],
      V = P.flatMap(y).filter(v => v != null),
      t = pc && o.tol ? [o.tol, -o.tol] : [];
    let lo = Math.min(0, ...V, ...t),
      hi = Math.max(0, ...V, ...t);
    if (hi === lo) hi = lo + 1;
    const m = (hi - lo) * 0.12;
    lo -= m;
    hi += m;
    const x0 = P[0].x,
      x1 = P[P.length - 1].x || 1,
      L = 44,
      B = 22,
      X = x => L + ((x - x0) / (x1 - x0 || 1)) * (w - L - 12),
      Y = v => 8 + ((hi - v) / (hi - lo)) * (h - 8 - B);
    return {
      pc,
      alt: P.filter(r => y(r)[0] != null).map(r => [X(r.x), Y(y(r)[0])]),
      neu: P.filter(r => y(r)[1] != null).map(r => [X(r.x), Y(y(r)[1])]),
      null0: Y(0),
      tol: t.map(Y),
      lo,
      hi,
      x0,
      x1,
      L,
      B,
      w,
      h,
      Y,
      ticks: [lo + m, 0, hi - m].filter((v, i, a) => a.findIndex(q => Math.abs(q - v) < (hi - lo) * 0.08) === i)
    };
  }
  function svg(o) {
    const k = kurve(o, 340, 190);
    if (!k) return '';
    const li = (a, c, d) =>
      `<path d="M${a.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="${c}" stroke-width="2"${d ? ' stroke-dasharray="5 4"' : ''}/>${a.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3" fill="${c}"/>`).join('')}`;
    return `<svg viewBox="0 0 340 190" class="kurve" role="img" aria-label="Abweichung vom Sollwert, vorher und jetzt"><line x1="${k.L}" x2="328" y1="${k.null0}" y2="${k.null0}" class="k0"/>${k.tol.map(y => `<line x1="${k.L}" x2="328" y1="${y}" y2="${y}" class="kt"/>`).join('')}${k.ticks.map(v => `<text x="${k.L - 6}" y="${(k.Y(v) + 4).toFixed(1)}" text-anchor="end">${esc(f(v, 2))}</text>`).join('')}<text x="${k.L}" y="185">${esc(f(k.x0))}</text><text x="328" y="185" text-anchor="end">${esc(f(k.x1))} ${esc(o.einheit)}</text>${k.alt.length ? li(k.alt, '#d9730d', 1) : ''}${k.neu.length ? li(k.neu, '#0a65ab') : ''}</svg><p class="mut kl"><i style="background:#d9730d"></i>vorher <i style="background:#0a65ab"></i>jetzt${k.tol.length ? ', rot: Toleranz' : ''}. Abweichung vom Sollwert in ${k.pc ? '%' : esc(o.einheit || 'der Einheit')}.</p>`;
  }

  // ---------- Kurzbericht nur für mich (PDF) ----------
  async function kurzbericht(d, safe) {
    const L = await pdfLib(),
      p = await L.PDFDocument.create(),
      F = await p.embedFont(L.StandardFonts.Helvetica),
      B = await p.embedFont(L.StandardFonts.HelveticaBold),
      C = (r, g, b) => L.rgb(r / 255, g / 255, b / 255),
      ink = C(12, 34, 51),
      mut = C(83, 106, 125),
      acc = C(0, 89, 154);
    p.setTitle('Auswertung ' + (d.titel || ''));
    let pg, y;
    const neu = () => {
        pg = p.addPage([595.28, 841.89]);
        pg.drawRectangle({ x: 50, y: 806, width: 110, height: 2, color: C(0, 89, 154) });
        pg.drawRectangle({ x: 160, y: 806, width: 385, height: 2, color: C(243, 146, 0) });
        y = 790;
      },
      need = h => {
        if (y - h < 56) neu();
      },
      wrap = (t, f0, z, w) => {
        const o = [];
        for (const para of safe(TX(String(t))).split('\n')) {
          let l = '';
          for (const q of para.split(' ')) {
            const n = l ? l + ' ' + q : q;
            if (l && f0.widthOfTextAtSize(n, z) > w) {
              o.push(l);
              l = q;
            } else l = n;
          }
          o.push(l);
        }
        return o;
      };
    const text = (t, { z = 10.5, f0 = F, c = ink, x = 50, w = 495, g = 3 } = {}) => {
        for (const l of wrap(t, f0, z, w)) {
          need(z + 4);
          pg.drawText(l, { x, y: y - z, size: z, font: f0, color: c });
          y -= z * 1.38;
        }
        y -= g;
      },
      h = t => {
        need(60);
        y -= 10;
        pg.drawText(safe(TX(t)), { x: 50, y: y - 14, size: 14, font: B, color: acc });
        y -= 24;
      };
    neu();
    text('Auswertung, nur für mich', { z: 9.5, f0: B, c: acc, g: 4 });
    text(d.titel || 'Auswertung', { z: 19, f0: B, g: 4 });
    text(
      d.kopf
        .filter(x => x[1])
        .map(x => x[0] + ': ' + x[1])
        .join('   '),
      { c: mut, g: 4 }
    );
    if (d.gruppen.length) {
      h('Stand beim letzten Mal' + (d.altDatum ? ' (' + d.altDatum + ')' : ''));
      for (const g of d.gruppen) {
        text(g.t + ' (' + g.p.length + ')', { f0: B, g: 1 });
        let P = g.p;
        if (g.art === 'ohne' && P.length > 8) {
          const m = new Map();
          for (const x of P) m.set(x.s, (m.get(x.s) || 0) + 1);
          P = [...m].map(([s, n]) => ({ s, t: zahl(n, 'Zeile', 'Zeilen') }));
        }
        for (const x of P) {
          const s = x.st === 'ja' ? 'erledigt' : x.st === 'nein' ? 'weiter offen' : '';
          need(16);
          pg.drawText('\u2022', { x: 54, y: y - 10.5, size: 10.5, font: F, color: ink });
          text(zeile(x) + (s ? '  [' + s + ']' : ''), { x: 66, w: 479, g: 1 });
        }
        y -= 5;
      }
      const all = d.gruppen.flatMap(g => g.p),
        j = all.filter(x => x.st === 'ja').length,
        n = all.filter(x => x.st === 'nein').length;
      if (j || n) text(j + ' erledigt, ' + n + ' weiter offen, ' + (all.length - j - n) + ' nicht beurteilt.', { f0: B });
    }
    if (d.v) {
      const o = d.v,
        E = o.einheit ? ' ' + o.einheit : '';
      h('Messwerte: vorher und jetzt');
      text(d.mess, { c: mut, z: 9.5 });
      for (const t of o.txt) text(t, { g: 2 });
      const k = kurve(o, 495, 190);
      if (k) {
        need(215);
        const oy = y - 4,
          ln = (a, b, c, w, ds) =>
            pg.drawLine({
              start: { x: 50 + a[0], y: oy - a[1] },
              end: { x: 50 + b[0], y: oy - b[1] },
              thickness: w,
              color: c,
              ...(ds ? { dashArray: ds } : {})
            }),
          al = C(217, 115, 13),
          ne = C(10, 101, 171);
        ln([k.L, k.null0], [483, k.null0], mut, 0.7);
        for (const q of k.tol) ln([k.L, q], [483, q], C(200, 40, 30), 0.7, [3, 3]);
        for (const v of k.ticks) {
          const t = safe(f(v, 2));
          pg.drawText(t, { x: 50 + k.L - 6 - F.widthOfTextAtSize(t, 8), y: oy - k.Y(v) - 3, size: 8, font: F, color: mut });
        }
        for (const [a, c, ds] of [
          [k.alt, al, [5, 4]],
          [k.neu, ne]
        ]) {
          for (let i = 1; i < a.length; i++) ln(a[i - 1], a[i], c, 1.6, ds);
          for (const q of a) pg.drawCircle({ x: 50 + q[0], y: oy - q[1], size: 2.4, color: c });
        }
        pg.drawText(safe(f(k.x0)), { x: 50 + k.L, y: oy - 186, size: 8, font: F, color: mut });
        {
          const t = safe(TX('Sollwert ' + f(k.x1) + E));
          pg.drawText(t, { x: 533 - F.widthOfTextAtSize(t, 8), y: oy - 186, size: 8, font: F, color: mut });
        }
        y -= 200;
        text(
          'Abweichung vom Sollwert in ' +
            (k.pc ? '%' : o.einheit || 'Einheit') +
            '. Orange gestrichelt: vorher. Blau: jetzt.' +
            (k.tol.length ? ' Rot: Toleranz.' : ''),
          { z: 9, c: mut }
        );
      }
      if (o.soll && o.rows.length) {
        const X = [50, 125, 205, 285, 365, 455],
          row = (a, f0) => {
            need(16);
            a.forEach((t, i) => pg.drawText(safe(TX(t)), { x: X[i], y: y - 9.5, size: 9.5, font: f0, color: ink }));
            pg.drawLine({ start: { x: 50, y: y - 13 }, end: { x: 545, y: y - 13 }, thickness: 0.4, color: C(207, 218, 222) });
            y -= 15;
          };
        row(['Soll', 'vorher', 'jetzt', 'Abw. vorher', 'Abw. jetzt', 'Veränderung'], B);
        for (const r of o.rows)
          row(
            [
              f(r.x),
              f(r.alt),
              f(r.neu),
              r.pa != null ? sg(r.pa, 2) + ' %' : r.da != null ? sg(r.da) : '–',
              r.pn != null ? sg(r.pn, 2) + ' %' : r.dn != null ? sg(r.dn) : '–',
              r.diff != null ? sg(r.diff) : '–'
            ],
            F
          );
        y -= 6;
      }
    }
    if (d.notiz) {
      h('Meine Notizen');
      text(d.notiz);
    }
    y -= 6;
    text('Automatisch aus den geladenen Dateien berechnet. Bitte vor Entscheidungen mit den Originalen abgleichen.', { z: 8.5, c: mut });
    const N = p.getPageCount();
    p.getPages().forEach((q, i) =>
      q.drawText(safe(TX('Nur für den eigenen Gebrauch, ') + d.heute + '     ' + (i + 1) + ' / ' + N), {
        x: 50,
        y: 30,
        size: 8,
        font: F,
        color: mut
      })
    );
    return p.save();
  }
  // Die Messung des Plans, die am nächsten liegt. Bleche mit fast gleicher Dicke dürfen nicht verwechselt werden
  const imPlan = (plan, s, g) => (plan || []).reduce((a, p) => (Math.abs(p.t - s) <= g && (!a || Math.abs(p.t - s) < Math.abs(a.t - s) - 1e-9) ? p : a), null);
  return { imPlan,
    showPdf,
    pdfZeilen,
    pdfBild,
    docxSecs,
    pdfSecs,
    auswerten,
    fixOf,
    stichpunkte,
    zeile,
    num,
    spalten,
    raten,
    paare,
    linear,
    vergleich,
    svg,
    kurzbericht,
    f
  };
})();
