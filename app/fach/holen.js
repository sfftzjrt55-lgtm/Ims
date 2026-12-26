/* Service Tool – Ordner-Assistent, Kern: einen Ordnerbaum nach der Anlagennummer durchsuchen, die Dateien nach Besuchen ordnen und den besten Satz vorschlagen.
   Rein rechnend, ohne Browser und ohne Netz. Liest nur, was ihm als Baum übergeben wird. Alle Testdaten sind erfunden. */
window.IMSHolen = (() => {
  'use strict';
  // Name vereinheitlichen: Groß/klein und Randzeichen weg
  const norm = s =>
    String(s || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
  const endung = n => {
    const m = /\.([a-z0-9]+)$/i.exec(String(n || ''));
    return m ? m[1].toLowerCase() : '';
  };
  // Dateiname ohne Endung und ohne eine Nummer oder „v3“ am Ende – so gehören Fassungen zusammen
  const basis = n =>
    norm(String(n || '').replace(/\.[^.]+$/, ''))
      .replace(/[ _.\-]*\(?v?\d+\)?$/i, '')
      .trim();
  // Letzte ganze Zahl im Namen: so viel ist „die höchste Nummer“ wert
  const zahl = n => {
    const m = String(n || '')
      .replace(/\.[^.]+$/, '')
      .match(/\d+/g);
    return m ? +m[m.length - 1] : -Infinity;
  };
  // Enthält der Ordnername diese Nummer als eigenständige Ziffernfolge?
  const hatZahl = (name, num) => {
    const q = String(num).trim();
    if (!/^\d+$/.test(q)) return norm(name).includes(norm(q));
    return new RegExp('(?:^|\\D)' + q + '(?:\\D|$)').test(String(name));
  };
  // Passen mehrere Ordner, gilt der ohne „alt“ oder „Kopie“, danach der kürzeste Name
  const ALT = /(?:^|[^a-zäöü])(alt|old|archiv|archive|backup|kopie|copy)(?:[^a-zäöü]|$)/i,
    naeher = (a, b) => ALT.test(a.name) - ALT.test(b.name) || a.name.length - b.name.length || a.name.localeCompare(b.name, 'de');
  // ---------- Suche ohne vorgegebenen Weg: den ganzen gewählten Ordner nach der Anlagennummer durchgehen ----------
  // Datum aus einem Namen: 2026-02-03, 20260203, 03.02.2026, 03_02_26 oder nur das Jahr. Liefert JJJJ-MM-TT, bei nur Jahr JJJJ
  function datum(n) {
    n = String(n || '');
    const p = (j, m, t) => (+m >= 1 && +m <= 12 && +t >= 1 && +t <= 31 ? j + '-' + String(m).padStart(2, '0') + '-' + String(t).padStart(2, '0') : '');
    let m = /(?:^|\D)(20\d\d)[-_. ]?(\d\d)[-_. ]?(\d\d)(?!\d)/.exec(n),
      d = m && p(m[1], m[2], m[3]);
    if (!d && (m = /(?:^|\D)(\d{1,2})[-_.](\d{1,2})[-_.](20\d\d)(?!\d)/.exec(n))) d = p(m[3], m[2], m[1]);
    if (!d && (m = /(?:^|\D)(\d\d)[-_.](\d\d)[-_.](\d\d)(?!\d)/.exec(n))) d = p('20' + m[3], m[2], m[1]);
    if (!d && (m = /(?:^|\D)(20\d\d)(?!\d)/.exec(n))) d = m[1];
    return d || '';
  }
  const ART = [
    ['mess', /\.(csv|txt|tsv|xlsx)$/i],
    ['check', /check|wartung|maintenance|prüfliste|protokoll.*wartung/i],
    ['bericht', /\.(docx|dotx|pdf)$/i]
  ];
  const artVon = n => (ART[0][1].test(n) ? 'mess' : !ART[2][1].test(n) ? '' : ART[1][1].test(n) ? 'check' : 'bericht');
  // opt: {max: Ordner, stop: () => bool, sag: Zahl der Ordner, zuerst: gelernter Weg als Liste von Namen}
  async function finde(wurzel, nummer, opt) {
    opt = Object.assign({ max: 20000, tiefe: 10 }, opt || {});
    const num = String(nummer || '').trim(),
      prj = String(opt.projekt || '').trim();
    if (!num && !prj) return { fehler: 'Bitte die Nummer eingeben.' };
    let treffer = [];
    const zu = [],
      // Ordner des Projekts: gelten nur, wenn es keinen eigenen Ordner für die Anlage gibt
      proj = [];
    let n = 0,
      abbruch = '';
    const lies = async (k, pfad) => {
      n++;
      if (opt.sag && n % 25 === 0) opt.sag(n);
      try {
        return await k.kinder();
      } catch (e) {
        zu.push(pfad.join(' › ') || wurzel.name);
        return [];
      }
    };
    const halt = () => {
      if (opt.stop && opt.stop()) abbruch = 'stop';
      else if (n >= opt.max) abbruch = 'max';
      return !!abbruch;
    };
    // Breite zuerst: Der Ordner der Anlage liegt meist weit oben. In einen Treffer hinein wird nicht weitergesucht
    const durch = async (start, pfad0) => {
      let S = [[start, pfad0]];
      while (S.length && !halt()) {
        const N = [];
        for (const [k, pfad] of S) {
          if (halt()) break;
          for (const c of await lies(k, pfad))
            if (c.art === 'ordner') {
              const p = [...pfad, c.name];
              if (num && hatZahl(c.name, num)) treffer.push({ k: c, pfad: p });
              else {
                if (prj && hatZahl(c.name, prj) && !proj.some(q => p.join('/').startsWith(q.pfad.join('/') + '/'))) proj.push({ k: c, pfad: p });
                if (p.length < opt.tiefe) N.push([c, p]);
              }
            }
        }
        S = N;
      }
    };
    // Gelernter Weg: dort zuerst nachsehen
    let gelernt = false;
    if (opt.zuerst && opt.zuerst.length) {
      // „#“ im gelernten Weg steht für den Ordner mit der Projektnummer
      let k = wurzel;
      const w0 = [];
      for (const w of opt.zuerst) {
        k = k && (await lies(k, w0)).find(c => c.art === 'ordner' && (w === '#' ? prj && hatZahl(c.name, prj) : norm(c.name) === norm(w)));
        if (k) w0.push(k.name);
      }
      if (k && num) for (const c of await lies(k, w0)) if (c.art === 'ordner' && hatZahl(c.name, num)) treffer.push({ k: c, pfad: [...w0, c.name] });
      gelernt = treffer.length > 0;
    }
    if (!treffer.length) {
      zu.length = 0;
      await durch(wurzel, []);
    }
    // Dieselbe Anlagennummer kann es bei mehreren Kunden geben: Der Ordner im richtigen Projekt geht vor
    const imPrj = prj ? treffer.filter(t => t.pfad.some(n => hatZahl(n, prj))) : [];
    if (imPrj.length) treffer = imPrj;
    const nurPrj = !treffer.length && proj.length > 0;
    if (nurPrj) treffer = proj;
    treffer.sort((a, b) => naeher(a.k, b.k));
    // Dateien je Treffer sammeln
    const O = [];
    for (const t of treffer.slice(0, 30)) {
      const D = [];
      const tief = async (k, pfad, unter, z) => {
        if (z > 8 || D.length >= 3000 || halt()) return;
        for (const c of await lies(k, pfad))
          if (c.art === 'ordner') await tief(c, [...pfad, c.name], [...unter, c.name], z + 1);
          else if (artVon(c.name)) D.push({ name: c.name, pfad, unter, knoten: c, art: artVon(c.name), d: datum(c.name) || [...unter].reverse().map(datum).find(Boolean) || '' });
      };
      await tief(t.k, t.pfad, [], 0);
      O.push({ name: t.k.name, pfad: t.pfad, D });
    }
    return {
      O,
      n,
      zu,
      abbruch,
      gelernt,
      nurPrj,
      unsicher: !!(prj && num && treffer.length && !imPrj.length && !nurPrj),
      weg: treffer.length && !nurPrj ? treffer[0].pfad.slice(0, -1).map(x => (prj && hatZahl(x, prj) ? '#' : x)) : null
    };
  }
  // Dateien eines Ordners nach Besuchen ordnen, neuester zuerst. z: Änderungsdatum je Datei für Namen ohne Datum
  function besuche(D, z) {
    const G = new Map();
    for (const f of D) {
      const m = z && z(f),
        t = f.d.length === 10 ? f.d : '',
        // Unterordner wie „2026“ oder „Einsatz 12.02.2026“ gehören zusammen, sonst der Tag aus dem Namen oder der letzten Änderung
        o = f.unter.length ? f.unter[0] : '',
        k = o ? 'o|' + o : 'd|' + (t || (m ? new Date(m).toISOString().slice(0, 10) : ''));
      const g = G.get(k) || { titel: o, t: '', L: [] };
      const tag = t || (f.d.length === 4 ? '' : m ? new Date(m).toISOString().slice(0, 10) : '') || (f.d ? f.d + (m && String(new Date(m).getUTCFullYear()) === f.d ? new Date(m).toISOString().slice(4, 10) : '') : '');
      if (tag > g.t) g.t = tag;
      g.L.push({ ...f, m: m || 0, tag });
      G.set(k, g);
    }
    const B = [...G.values()].sort((a, b) => (a.t < b.t ? 1 : a.t > b.t ? -1 : 0));
    for (const b of B) {
      // Ältere Fassungen desselben Dokuments einklappen
      const F = new Map();
      for (const f of b.L)
        if (f.art !== 'mess') {
          const k = f.pfad.join('/') + '|' + endung(f.name) + '|' + basis(f.name),
            a = F.get(k),
            neuer = !a || (f.tag !== a.tag ? f.tag > a.tag : zahl(f.name) !== zahl(a.name) ? zahl(f.name) > zahl(a.name) : f.m > a.m);
          if (neuer) {
            if (a) a.alt = true;
            F.set(k, f);
          } else f.alt = true;
        }
      const r = { bericht: 0, check: 1, mess: 2 };
      b.L.sort((p, q) => !!p.alt - !!q.alt || r[p.art] - r[q.art] || p.name.localeCompare(q.name, 'de', { numeric: true }));
    }
    return B;
  }
  // Vorschlag: im neuesten Besuch mit Bericht oder Messwerten ein Bericht, eine Checkliste und alle Kanäle. Word vor PDF
  function vorschlag(B) {
    const b = B.find(b => b.L.some(f => f.art !== 'mess')) || B[0];
    if (!b) return { b: null, L: [], grund: '' };
    const eins = a => {
        const L = b.L.filter(f => f.art === a && !f.alt).sort((p, q) => (p.tag < q.tag ? 1 : p.tag > q.tag ? -1 : 0) || /docx$/i.test(q.name) - /docx$/i.test(p.name) || p.unter.length - q.unter.length);
        return L.slice(0, 1);
      },
      M0 = b.L.filter(f => f.art === 'mess'),
      B2 = M0.length ? null : B.find(x => x.L.some(f => f.art === 'mess')),
      Q = M0.length ? M0 : B2 ? B2.L.filter(f => f.art === 'mess') : [],
      // Mehrere Ordner mit Messwerten: nur den neuesten Satz
      o = [...new Set(Q.map(f => f.pfad.join('/')))].map(p => Q.filter(f => f.pfad.join('/') === p)).sort((p, q) => (p[0].tag < q[0].tag ? 1 : p[0].tag > q[0].tag ? -1 : q.length - p.length))[0] || [];
    return { b, L: [...eins('bericht'), ...eins('check'), ...o], grund: 'neuester Besuch' + (B2 ? ', Messwerte vom Besuch davor' : '') };
  }
  return Object.freeze({ finde, besuche, vorschlag, datum, artVon, basis, zahl, hatZahl, endung, norm });
})();
if (typeof module !== 'undefined' && module.exports) module.exports = window.IMSHolen;
