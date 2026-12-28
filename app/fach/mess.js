/* Service Tool – Messwerte: jede einzelne Messung aller Kanäle prüfen, Auffälligkeiten mit Tests, Diagramme, Excel und PDF. Rechnet nur, zeigt nichts an. */
window.IMSMess = (() => {
  'use strict';
  const AN = window.IMSAna,
    num = AN.num,
    esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const f = (x, n) =>
      x == null || !isFinite(x) ? '–' : (+x).toLocaleString('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n }),
    sg = (x, n) => (x == null || !isFinite(x) ? '–' : ((x = +(+x).toFixed(n)), (x > 0 ? '+' : x < 0 ? '−' : '') + f(Math.abs(x), n))),
    // Dicken stehen überall in µm, ohne Tausenderpunkt: 1.000 könnte sonst als 1 gelesen werden
    fu = (x, n) =>
      x == null || !isFinite(x)
        ? '–'
        : (+x).toLocaleString('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n, useGrouping: false }),
    um = x => fu(x, 2),
    us = x => (x == null || !isFinite(x) ? '–' : String(+(+x).toFixed(2)).replace('.', ','));
  const sort = a => a.filter(x => x != null && isFinite(x)).sort((p, q) => p - q),
    med = a => {
      const s = sort(a),
        n = s.length;
      return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : null;
    },
    mean = a => a.reduce((s, x) => s + x, 0) / a.length,
    sdev = a => {
      const m = mean(a);
      return Math.sqrt(a.reduce((t, x) => t + (x - m) ** 2, 0) / (a.length - 1));
    };
  // ---------- Umrechnung in µm: Das Komma wird verschoben, nicht mal 1000 gerechnet. So entsteht kein Rundungsfehler ----------
  // 0,0041 mm · 1000 ergibt am Rechner 4,1000000000000005, verschoben genau 4,1
  const EH = { mm: 3, µm: 0 },
    komma = (x, n) => {
      if (!n || !x) return x;
      const [a, e] = String(x).split('e');
      return +(a + 'e' + (+(e || 0) + n));
    },
    inUm = (x, e) => komma(x, EH[e] ?? 3),
    // Differenz zweier Dicken ohne die Reste der Zweierzahlen (1000,5 − 1000,4 = 0,1)
    diff = (a, b) => +(a - b).toFixed(9),
    ein = t => (/µm|μm|\bum\b|\bmy\b|micron|mikro/i.test(t) ? 'µm' : /\bmm\b/i.test(t) ? 'mm' : '');
  const runs = a => {
    const r = [];
    for (const x of a) {
      const l = r[r.length - 1];
      l && x === l[1] + 1 ? (l[1] = x) : r.push([x, x]);
    }
    return r.map(([p, q]) => (p === q ? '' + p : q === p + 1 ? p + ', ' + q : p + ' bis ' + q)).join(', ');
  };
  // Spaltenfolge der CSV-Dateien aus dem IMS-Messsystem, falls die Kopfzeile fehlt
  const ORD = [
    'Nom. Thick. [mm]',
    'MN',
    'MM [mV]',
    'LW [µm]',
    'LS [µm]',
    'LK [µm]',
    'Abs. Dev. [µm]',
    'Rel. Dev. [%]',
    'Std. Dev. [µm]',
    'Max-Min. Dev. [%]',
    'Date',
    'Time',
    'C-Frame',
    'Meas. Head',
    'Meas. Channel',
    'Int.Time [ms]',
    'Cycles',
    'Meas. Range',
    'Meas. Ranges',
    'Corr. Factor',
    'Scaling Factor',
    'BS Total',
    'BS Customer',
    'CZ1',
    'CS'
  ];
  const DAT = /^(\d{2})\.(\d{2})\.(\d{4})$|^(\d{4})-(\d{2})-(\d{2})/,
    UHR = /(\d{1,2}):(\d{2})(?::(\d{2}))?/;
  // ---------- Datei lesen, ohne etwas stillschweigend wegzulassen ----------
  function lese(rows, ord = ORD) {
    let R = (rows || []).map(r => r.map(c => String(c ?? '').trim()));
    if (R.length && R.filter(r => r.length === 1).length > R.length * 0.6)
      R = R.map(r => (r.length === 1 ? r[0].split(/\t|\s*;\s*|\s{2,}|\s+(?=[-+\d])/).map(c => c.trim()) : r));
    const isD = r => {
      const v = r.filter(c => c !== '');
      return v.length > 0 && v.filter(c => num(c) != null).length >= Math.max(1, v.length * 0.5);
    };
    let a = R.findIndex((r, i) => isD(r) && (i + 1 >= R.length || isD(R[i + 1]) || R.length < 4));
    if (a < 0) a = R.findIndex(isD);
    if (a < 0) return { cols: [], D: [] };
    let H = [],
      ims = false,
      geraten = false;
    const h = R.findIndex(r => r.some(c => /^\W*nom\.?\s*thick/i.test(c)));
    if (h >= 0) {
      ims = true;
      H = R[h]
        .flatMap(c => c.split(/,\s*(?=[A-Za-z])/))
        .map(c => c.trim().replace(/\[[^\]a-z%]?m\]/i, q => (/^\[mm\]$/i.test(q) ? q : '[µm]')));
      a = R.findIndex((r, i) => i > h && isD(r));
      if (a < 0) return { cols: [], D: [] };
      if (H[0] === '' && H.length > R[a].length) H = H.slice(1);
    } else {
      const di = ord.findIndex(c => /^date/i.test(c)),
        L = R[a].slice();
      while (L.length && L[L.length - 1] === '') L.pop();
      if (di > 0 && ord.length > 8 && Math.abs(L.length - ord.length) <= 1 && DAT.test(L[di] || '')) {
        H = ord;
        ims = geraten = true;
      } else for (let i = a - 1; i >= 0 && !H.length; i--) if (R[i].filter(c => c !== '').length > 1 || a === 1) H = R[i];
    }
    const D = [];
    for (let i = a; i < R.length; i++) if (R[i].some(c => c !== '')) D.push({ z: i + 1, r: R[i] });
    const w = Math.max(...D.map(d => d.r.length)),
      cols = [],
      tau = ims ? [] : tausender(D, w, H);
    for (let c = 0; c < w; c++) {
      const v = D.map(d => num(d.r[c])),
        n = v.filter(x => x != null).length;
      cols.push({
        i: c,
        name: (H[c] || '').replace(/\s+/g, ' ') || 'Spalte ' + (c + 1),
        kopf: !!H[c],
        v,
        num: n >= Math.max(1, D.length * 0.5),
        e: ein(H[c] || '')
      });
    }
    return { cols, D, H, ims, geraten, ...(tau.length ? { tau } : {}) };
  }
  // „1.000“ ohne Komma: 1000 oder 1,000? Entscheidet nur, wenn die übrige Spalte es eindeutig zeigt. Ändert die Zellen und meldet, was nur angenommen ist
  function tausender(D, w, H) {
    const P = /^[-+]?[1-9]\d{0,2}(\.\d{3})+$/,
      an = [];
    for (let c = 0; c < w; c++) {
      const v = D.map(d => d.r[c] || '').filter(x => num(x) != null),
        t = v.filter(x => P.test(x));
      if (!t.length) continue;
      const rest = v.filter(x => !P.test(x)),
        // Deutsche Kommazahl oder ganze Zahl ab 100 daneben: Der Punkt trennt Tausender
        komma = rest.some(x => /^[-+]?\d{1,3}(\.\d{3})*,\d+$/.test(x)) && rest.every(x => /^[-+]?\d{1,3}(\.\d{3})*(,\d+)?$/.test(x)),
        ganz = rest.some(x => /^\d{3}$/.test(x)) && rest.every(x => /^\d{1,3}$/.test(x)),
        // Nur solche Zahlen in einer µm-Spalte: 1.000 µm ist als Blech sinnvoll, 1,000 µm nicht
        nur = !rest.length && ein(H[c] || '') === 'µm' && !NEIN.test(H[c]) && t.every(x => Math.abs(+x.split('.')[0]) < 100);
      if (!komma && !ganz && !nur) continue;
      for (const d of D) if (P.test(d.r[c] || '')) d.r[c] = d.r[c].replace(/\./g, '');
      if (nur) an.push(t[0]);
    }
    return an;
  }
  const NEIN =
      /abw|dev|diff|fehler|error|%|toler|\bnr|no\.|lfd|zeit|time|datum|date|zähl|count|rate|temp|spannung|volt|strom|streu|sigma|factor|faktor|frame|head|range|cycle|channel|\bbs\b/i,
    MIT = /mittel(?!l)|durchschnitt|\bmean\b|average|\bavg\b|\bmedian\b|^(min|max)(imum|imal)?\b/i,
    BL = /blech|platte|plate|stapel|stack|prüfk|probe\b/i;
  // Vorschlag: Sollspalte, Messkanäle und Einheiten
  function rate(T) {
    const fi = r => {
        const c = T.cols.find(c => r.test(c.name));
        return c ? c.i : -1;
      },
      x = { dt: fi(/^date|^datum/i), tm: fi(/^time|^uhr|^zeit(?!\s*\[)/i) };
    if (T.ims) {
      const ls = T.cols.filter(c => /^LS(?:\b|\s*\d)/i.test(c.name)).map(c => c.i),
        s = fi(/^\W*nom/i),
        mc = fi(/^meas\.? channel/i),
        v = mc >= 0 ? [...new Set(T.cols[mc].v)] : [];
      Object.assign(x, { sd: fi(/^std/i), mm: fi(/^max-?\s*min/i), mv: fi(/^MM\b/i), bs: fi(/^bs customer/i), hd: fi(/^meas\.? head/i), it: fi(/^int\.?\s*time/i), cy: fi(/^cycles/i) });
      return {
        s,
        k: ls.length
          ? ls
          : T.cols
              .filter(c => /^L[KW]\b/i.test(c.name))
              .map(c => c.i)
              .slice(0, 1),
        eS: (s >= 0 && T.cols[s].e) || 'mm',
        eI: (ls.length && T.cols[ls[0]].e) || 'µm',
        b: -1,
        kc: ls.length === 1 && v.length > 1 ? mc : -1,
        x
      };
    }
    const C = T.cols.filter(c => c.num),
      t = { cols: C },
      r = C.length ? AN.raten(t) : { s: -1, i: -1 },
      S = C[r.s];
    let eS = S ? S.e : '',
      eI = '';
    const K = [];
    if (S)
      for (const c of C) {
        if (c === S || (NEIN.test(c.name) && !/^(mess)?kanal\s*\d|^channel\s*\d|^ch\s*\d/i.test(c.name))) continue;
        const q = med(c.v.map((x, k) => (x != null && S.v[k] ? x / S.v[k] : null)));
        if (q == null) continue;
        const g = q > 0.6 && q < 1.6 ? 1 : q > 600 && q < 1600 ? 1000 : q > 0.0006 && q < 0.0016 ? 0.001 : 0;
        if (g) {
          K.push(c.i);
          if (!eI) eI = c.e || (g === 1 ? eS : g === 1000 ? 'µm' : 'mm');
          if (!eS && g !== 1) eS = g === 1000 ? 'mm' : 'µm';
        }
      }
    // Mittelwert, Kleinst- und Größtwert neben mehreren Messspalten sind Rechenwerte und kein eigener Kanal
    const echt = K.filter(i => !MIT.test(T.cols[i].name));
    if (echt.length && echt.length < K.length) K.splice(0, K.length, ...echt);
    // Ohne Einheit in der Datei entscheidet die Größe: 500 kann kein Blech in mm sein, 0,5 keines in µm
    let eg = '';
    if (S && !eS) {
      const mx = Math.max(...S.v.filter(v => v != null).map(Math.abs));
      eS = mx >= 100 ? 'µm' : 'mm';
      eg = mx >= 100 || mx < 20 ? 'klar' : 'unklar';
      if (!eI) eI = eS;
    }
    const b = T.cols.find(c => BL.test(c.name) && c !== S && !K.includes(c.i));
    return { s: S ? S.i : -1, k: K, eS, eI: eI || eS, b: b ? b.i : -1, kc: -1, x, ...(eg ? { eg, eg0: eS } : {}) };
  }
  const zeit = (d, x) => {
    const a = x && x.dt >= 0 && DAT.exec(d.r[x.dt] || ''),
      b = x && x.tm >= 0 ? UHR.exec(d.r[x.tm] || '') : a && UHR.exec(d.r[x.dt]);
    if (!a || !b) return null;
    return a[1] ? Date.UTC(a[3], a[2] - 1, a[1], b[1], b[2], b[3] || 0) : Date.UTC(a[4], a[5] - 1, a[6], b[1], b[2], b[3] || 0);
  };
  const stamm = n => n.replace(/\.[^.]+$/, ''),
    // Kanalnummer im Dateinamen: „K3“ oder „Kanal 3“ geht vor, sonst die letzte Zahl. Uhrzeiten und Datum sind keine Kanäle
    endNr = n => {
      const s = stamm(n),
        k = /(?:^|[^a-zäöü])(?:kanal|channel|kan|ch|k)[ _.-]?(\d{1,4})(?!\d)/i.exec(s),
        m = k || /(\d+)\D*$/.exec(s);
      return m && +m[1] <= 1024 ? +m[1] : null;
    };
  // ---------- Toleranz: Prozent vom Sollwert, wahlweise nicht enger als mi und nicht weiter als mx (µm) ----------
  const grenz = (s, o) => {
    let l = o.tol > 0 ? (Math.abs(s) * o.tol) / 100 : 0;
    if (o.art === 'b') {
      if (o.mx > 0) l = Math.min(l || o.mx, o.mx);
      if (o.mi > 0) l = Math.max(l, o.mi);
    }
    return l > 0 ? l : null;
  };
  const tolTxt = (o, en) => {
    const z = x => (en ? String(x) : f(x, x % 1 ? String(x).split('.')[1].length : 0));
    return (
      '±' +
      z(o.tol) +
      ' %' +
      (o.art === 'b'
        ? (o.mi > 0 ? (en ? ', at least ±' : ', mindestens ±') + z(o.mi) + ' µm' : '') +
          (o.mx > 0 ? (en ? ', at most ±' : ', höchstens ±') + z(o.mx) + ' µm' : '')
        : '')
    );
  };
  const mitte = (n, v, b) => {
    if (v >= 1 && b >= v && b <= n) return [v, b];
    const c = Math.min(20, Math.max(1, Math.round(n / 3))),
      q = Math.floor((n - c) / 2);
    return [q + 1, q + c];
  };
  // Student-Faktor für 95 %
  const T95 = n => [12.71, 4.3, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23][Math.max(0, Math.min(9, n - 1))];
  // ---------- Rechnen: intern alles in µm ----------
  // Q: Dateien eines Messsystems [{id,name,T,c}], o: {tol,art,mi,mx,zw,von,bis,typ,mv,mb,opt}
  function rechne(Q, o) {
    if (typeof o !== 'object' || !o) o = { tol: o };
    const M = [],
      W = [],
      F = [];
    let fehlS = 0,
      unklar = 0;
    const ims = Q.length > 0 && Q.every(q => q.T.ims),
      nrs = Q.map(q => endNr(q.name)),
      je =
        ims &&
        Q.length > 1 &&
        Q.every(q => q.c.k.length === 1 && !(q.c.kc >= 0)) &&
        nrs.every(n => n != null) &&
        new Set(nrs).size === Q.length,
      null0 = je && nrs.includes(0) ? 1 : 0,
      bs = {},
      bt = {};
    for (const [qi, q] of Q.entries()) {
      const { T, c } = q;
      if (!T.cols.length) {
        F.push(q.name + ': keine Zahlen gefunden');
        continue;
      }
      if (c.s < 0 || !c.k.length) {
        fehlS++;
        F.push(q.name + (c.s < 0 ? ': Sollwert nicht erkannt' : ': kein Messkanal gewählt'));
        continue;
      }
      if (c.eS === '' || c.eI === '') {
        fehlS++;
        F.push(q.name + ': Einheit nicht zugeordnet, zählt nicht zum Ergebnis');
        continue;
      }
      const eI = EH[c.eI] ?? 3,
        alt = e => (e === 'µm' ? 0.001 : 1),
        allein = c.k.length === 1 && Q.length > 1,
        S = T.cols[c.s],
        x = c.x || {},
        kz = T.ims && (c.kc >= 0 || c.k.length > 1),
        // Auch bei früher geladenen Dateien: die Spalte direkt nach dem Namen suchen
        ct = T.ims ? T.cols.findIndex(k => /^bs total/i.test(k.name)) : -1;
      if (T.tau) F.push(q.name + ': „' + T.tau[0] + '“ wurde mit Tausenderpunkt gelesen, also ' + T.tau[0].replace(/\./g, '') + ' µm');
      if (!c.eS || !c.eI) F.push(q.name + ': Einheit steht nicht in der Datei, gelesen wird mm und in µm umgerechnet');
      else if (c.eg && c.eS === c.eg0) {
        F.push(q.name + ': Einheit steht nicht in der Datei, gelesen wird ' + c.eS);
        if (c.eg === 'unklar') unklar++;
      }
      const nl = c.kc >= 0 ? (Math.min(...T.cols[c.kc].v.filter(v => v != null)) === 0 ? 1 : 0) : 0,
        koepfe = c.kc >= 0 && x.hd >= 0 ? [...new Set(T.cols[x.hd].v)] : [];
      T.D.forEach((d, j) => {
        const s = S.v[j];
        if (s == null) {
          if (!c.teil || c.teil[0] === 'n') W.push({ q: q.name, z: d.z, t: d.r.join('; '), g: 'Sollwert fehlt' });
          return;
        }
        const t = zeit(d, x);
        if (c.teil && (t != null && t < c.teil[1] ? 'v' : 'n') !== c.teil[0]) return;
        c.k.forEach((k, ki) => {
          let n,
            kn = null;
          if (je) kn = nrs[qi] + null0;
          else if (kz)
            kn = c.kc >= 0 ? (T.cols[c.kc].v[j] ?? 0) + nl + (koepfe.length > 1 ? koepfe.indexOf(T.cols[x.hd].v[j]) * 1e3 : 0) : ki + 1;
          n =
            kn != null
              ? 'Kanal ' + kn
              : T.ims && Q.length === 1 && c.k.length === 1
                ? nrs[0] != null
                  ? 'Kanal ' + nrs[0]
                  : 'Messkanal'
                : allein
                  ? stamm(q.name)
                  : T.cols[k].name.replace(/\s*[\[(].*?[\])]\s*$/, '') + (Q.length > 1 ? ' · ' + stamm(q.name) : '');
          const v = T.cols[k].v[j],
            roh = d.r[k] || '';
          if (v == null && c.hand && !roh) return;
          if (v == null) {
            W.push({ q: q.name, z: d.z, t: d.r.join('; '), g: n + ' nicht lesbar' });
            return;
          }
          // Gewichtete Bleche: Statt der eingetragenen Dicke gilt die gewichtete Summe des Stapels
          const a0 = inUm(s, c.eS),
            ge = o.soll && o.soll.find(q => Math.abs(q.t0 - a0) <= Math.max(0.03, q.t0 * 2e-5)),
            a = ge ? ge.t : a0,
            b = inUm(v, c.eI),
            df = diff(b, a),
            l = grenz(a, o),
            dz = (/[.,](\d+)\s*$/.exec(roh) || [0, ''])[1].length,
            hol = i => (i >= 0 && i != null ? T.cols[i].v[j] : null);
          M.push({
            q: q.name,
            qi,
            z: d.z,
            k: n,
            kn,
            s: a,
            s0: a0,
            i: b,
            d: df,
            p: a ? (df / a) * 100 : null,
            l,
            aus: l != null && Math.abs(df) > l + 1e-6,
            b: c.b >= 0 ? d.r[c.b] || '' : '',
            t,
            j,
            st: 10 ** (eI - dz),
            // Bis 2.28 stand hier mm. Die Dokumentnummer rechnet weiter damit, sonst passte sie nicht mehr zu alten Berichten
            h: [s * alt(c.eS), v * alt(c.eI)],
            sd: hol(x.sd),
            mm: hol(x.mm),
            mv: hol(x.mv),
            it: hol(x.it)
          });
          if (x.bs >= 0) {
            const y = hol(x.bs);
            if (y > 0) bs[n] = y;
          }
          if (ct >= 0 && T.cols[ct].v[j] > 0) bt[n] = T.cols[ct].v[j];
        });
      });
    }
    let KN = [...new Set(M.map(m => m.k))];
    const N = new Map();
    for (const m of M) if (!N.has(m.k)) N.set(m.k, m.kn ?? (/(\d+)\s*$/.exec(m.k) || [])[1] ?? null);
    if (KN.every(k => N.get(k) != null) && new Set(KN.map(k => +N.get(k))).size === KN.length) {
      for (const k of KN) N.set(k, +N.get(k));
      KN.sort((a, b) => N.get(a) - N.get(b));
    } else KN.forEach((k, i) => N.set(k, i + 1));
    const key = s => +s.toFixed(4),
      SW = [...new Set(M.map(m => key(m.s)))].sort((a, b) => a - b),
      nr = new Map(),
      grp = new Map();
    for (const m of M) {
      const k = m.k + '|' + key(m.s);
      nr.set(k, (nr.get(k) || 0) + 1);
      m.n = nr.get(k);
      if (!grp.has(k)) grp.set(k, []);
      grp.get(k).push(m);
    }
    // Reihenfolge 0..1: nach Uhrzeit, sonst nach Zeile
    const mitT = M.length > 0 && M.every(m => m.t != null),
      t0 = mitT ? Math.min(...M.map(m => m.t)) : 0,
      t1 = mitT ? Math.max(...M.map(m => m.t)) : 0,
      jm = new Map();
    for (const m of M) jm.set(m.qi, Math.max(jm.get(m.qi) || 0, m.j));
    for (const m of M) m.o = mitT && t1 > t0 ? (m.t - t0) / (t1 - t0) : jm.get(m.qi) ? m.j / jm.get(m.qi) : 0;
    const G = [];
    for (const s of SW)
      for (const k of KN) {
        const L = grp.get(k + '|' + s);
        if (!L) continue;
        const I = L.map(m => m.i),
          a = mean(I);
        G.push({
          s,
          k,
          kn: N.get(k),
          n: L.length,
          m: a,
          d: diff(a, s),
          p: s ? ((a - s) / s) * 100 : null,
          sd: L.length > 1 ? sdev(I) : null,
          mi: Math.min(...I),
          ma: Math.max(...I),
          mx: L.reduce((t, m) => (Math.abs(m.d) > Math.abs(t.d) ? m : t)).p,
          aus: L.filter(m => m.aus).length,
          l: L[0].l,
          L
        });
      }
    const rel = m => (m.l ? Math.abs(m.d) / m.l : Math.abs(m.p || 0) * 1e-6);
    const KA = KN.map(k => {
      const g = G.filter(x => x.k === k),
        l = AN.linear(g.map(x => [x.s, x.m])),
        L = M.filter(m => m.k === k),
        w = L.reduce((t, m) => (rel(m) > rel(t) ? m : t)),
        P = g.filter(x => x.p != null).map(x => x.p),
        lo = P.length ? Math.min(...P) : 0,
        hi = P.length ? Math.max(...P) : 0,
        mi = (lo + hi) / 2,
        alt = bs[k] || 1,
        aus = L.filter(m => m.aus).length;
      // Lohnt ein neuer Faktor? Nur, wenn der Versatz größer ist als seine eigene Unsicherheit und gegen die Toleranz zählt
      const dn = P.length,
        dm = dn ? mean(P) : 0,
        se = dn > 2 ? Math.sqrt(P.reduce((t, x) => t + (x - dm) ** 2, 0) / (dn - 1) / dn) : null,
        tp = med(g.filter(x => x.l && x.s).map(x => (x.l / x.s) * 100)),
        lohnt = aus > 0 || (se != null && Math.abs(dm) > T95(dn - 1) * se && Math.abs(mi) > 0.25 * (tp || 0.1));
      const q = 1 + mi / 100,
        geht = P.length > 0 && g.every(x => !x.l || Math.abs(x.m / q - x.s) <= x.l + 1e-6);
      return {
        k,
        kn: N.get(k),
        n: L.length,
        aus,
        l,
        w,
        soll: g.length,
        lo,
        hi,
        mi,
        alt,
        lohnt,
        neu: lohnt ? alt / q : null,
        // Die Anzeige LS ist LW mal BS Total: Der neue Gesamtfaktor ist der alte mal Korrektur
        kor: lohnt ? 1 / q : null,
        bt: bt[k] ?? null,
        btn: lohnt && bt[k] ? bt[k] / q : null,
        rest: lohnt ? (hi - mi) / q : Math.max(Math.abs(lo), Math.abs(hi)),
        z: aus ? (geht ? 'Faktor hilft' : 'Faktor reicht nicht') : 'i.O.'
      };
    });
    const n = KN.length ? Math.max(...KN.map(k => N.get(k))) : 0,
      multi = o.typ ? o.typ === 'multi' : KN.length > 8,
      [mv, mb] = multi ? mitte(n, +o.mv, +o.mb) : [1, n];
    // Mittendicke (Multikanaler) oder Dicke über alle Kammern
    const Z = SW.map(s => {
        const g = G.filter(x => x.s === s && (!multi || (x.kn >= mv && x.kn <= mb)));
        if (!g.length) return null;
        const m = mean(g.map(x => x.m)),
          d = diff(m, s),
          l = grenz(s, o),
          A = G.filter(x => x.s === s);
        return {
          s,
          m,
          d,
          p: s ? (d / s) * 100 : null,
          l,
          aus: l != null && Math.abs(d) > l + 1e-6,
          n: g.length,
          lo: Math.min(...A.map(x => x.p ?? 0)),
          hi: Math.max(...A.map(x => x.p ?? 0)),
          ka: A.filter(x => x.aus).length,
          kn: A.length
        };
      }).filter(Boolean),
      zl = AN.linear(Z.map(z => [z.s, z.m])),
      // Dicke über alle Kanäle: Mittelwert der Kanalmittel, jeder Kanal zählt gleich viel. Beim Dickenmesser ist das dasselbe wie Z
      ZA = !multi
        ? Z
        : SW.map(s => {
            const g = G.filter(x => x.s === s);
            if (!g.length) return null;
            const m = mean(g.map(x => x.m)),
              d = diff(m, s),
              l = grenz(s, o),
              p = s ? (d / s) * 100 : null,
              q = Z.find(z => z.s === s);
            return {
              s,
              m,
              d,
              p,
              l,
              aus: l != null && Math.abs(d) > l + 1e-6,
              n: g.length,
              lo: Math.min(...g.map(x => x.p ?? 0)),
              hi: Math.max(...g.map(x => x.p ?? 0)),
              // Mitte gegen alle Kanäle, in % vom Soll
              mp: q ? q.p : null,
              u: q && q.p != null ? q.p - p : null
            };
          }).filter(Boolean),
      za = multi ? AN.linear(ZA.map(z => [z.s, z.m])) : zl;
    const w = M.length ? M.reduce((t, m) => (rel(m) > rel(t) ? m : t)) : null,
      lw = KA.filter(k => k.l && k.l.nlp != null).reduce((t, k) => (!t || k.l.nlp > t.l.nlp ? k : t), null),
      sd = G.filter(g => g.sd != null && g.s).reduce((t, g) => {
        const v = (g.sd / g.s) * 100;
        return !t || v > t.v ? { v, g } : t;
      }, null),
      aus = M.filter(m => m.aus).length,
      ohneP = M.filter(m => m.l == null).length;
    const E = {
      M,
      W,
      F,
      G,
      KA,
      KN,
      N,
      SW,
      Z,
      zl,
      ZA,
      za,
      w,
      lw,
      sd,
      aus,
      ohneP,
      o,
      tol: o.tol,
      multi,
      mv,
      mb,
      n,
      ims,
      mitT,
      t0,
      t1,
      unklar,
      ok: M.length > 0 && !aus && !W.length && !fehlS && !ohneP && !unklar
    };
    E.lg = window.IMSGuete ? window.IMSGuete.linear(E) : null;
    E.naht = o.ab ? null : naht(E);
    E.P = pruef(E);
    E.warn = E.P.filter(p => p.st === 'warn').length;
    return E;
  }

  // ---------- Auffälligkeiten erkennen und den passenden Test nennen ----------
  const ANZ = { ibn: [5, 2], wart: [3, 1] };
  const autoN = (r, zw) =>
    zw === 'ibn'
      ? Math.max(5, Math.min(15, Math.round(5 + 4 * Math.log10(Math.max(1, r)))))
      : Math.max(3, Math.min(5, Math.round(3 + Math.log10(Math.max(1, r)))));
  function quad(P) {
    // Parabel durch [x,y]; liefert Pfeilhöhe über die Spanne und Anteil der erklärten Restabweichung
    const n = P.length,
      x0 = Math.min(...P.map(p => p[0])),
      x1 = Math.max(...P.map(p => p[0])),
      h = (x1 - x0) / 2 || 1,
      c = (x0 + x1) / 2,
      X = P.map(p => (p[0] - c) / h),
      Y = P.map(p => p[1]),
      S = k => X.reduce((s, x) => s + x ** k, 0),
      T = k => X.reduce((s, x, i) => s + x ** k * Y[i], 0);
    const A = [
      [n, S(1), S(2), T(0)],
      [S(1), S(2), S(3), T(1)],
      [S(2), S(3), S(4), T(2)]
    ];
    for (let i = 0; i < 3; i++) {
      let p = i;
      for (let r = i + 1; r < 3; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
      [A[i], A[p]] = [A[p], A[i]];
      if (Math.abs(A[i][i]) < 1e-12) return null;
      for (let r = 0; r < 3; r++)
        if (r !== i) {
          const q = A[r][i] / A[i][i];
          for (let k = i; k < 4; k++) A[r][k] -= q * A[i][k];
        }
    }
    const [a, b, q] = A.map((r, i) => r[3] / r[i]),
      l = AN.linear(P),
      r1 = P.reduce((s, p) => s + (p[1] - l.a - l.b * p[0]) ** 2, 0),
      r2 = X.reduce((s, x, i) => s + (Y[i] - a - b * x - q * x * x) ** 2, 0);
    return { h: q, r: r1 > 0 ? 1 - r2 / r1 : 0, F: n > 3 ? (r1 - r2) / (r2 / (n - 3) || 1e-15) : 0 };
  }
  function abdeckung(E) {
    const { o, SW } = E,
      ibn = o.zw === 'ibn',
      P = [];
    const v = +o.von,
      b = +o.bis,
      z = s => us(s) + ' µm';
    if (!SW.length) return P;
    const S = SW.filter(s => s > 0),
      lo = S[0],
      hi = S[S.length - 1];
    if (ibn && !(b > v && v > 0))
      P.push({
        st: 'warn',
        id: 'bereich',
        t: 'Messbereich der Anlage fehlt',
        w: 'Bei einer IBN muss die ganze Messkurve geprüft werden. Ohne den Messbereich kann die App das nicht beurteilen.',
        te: 'Trag den Messbereich unter „Messplan“ ein.'
      });
    if (b > v && v > 0) {
      const fehl = [];
      if (lo > v * 1.1 && lo - v > (b - v) * 0.005) fehl.push(z(v) + ' bis ' + z(lo));
      if (hi < b * 0.97) fehl.push(z(hi) + ' bis ' + z(b));
      if (ibn) {
        // Lücken: Schrittweite wie im Messplan, mit Reserve
        const ab = x => (0.35 * (x - v)) / (b - v) + (0.65 * Math.log(x / v)) / Math.log(b / v),
          L = (1 / (Math.max(5, Math.min(8, autoN(b / v, 'ibn'))) - 1)) * 2.05;
        for (let i = 1; i < S.length; i++)
          if (S[i] > v && S[i - 1] < b && ab(Math.min(b, S[i])) - ab(Math.max(v, S[i - 1])) > L) fehl.push(z(S[i - 1]) + ' bis ' + z(S[i]));
        if (fehl.length)
          P.push({
            st: 'warn',
            id: 'luecke',
            t: 'Die Messkurve ist nicht ganz geprüft',
            w: 'Nicht abgedeckt: ' + fehl.join(', ') + '.',
            te: 'Miss dort noch weitere Dicken. Der Messplan schlägt passende vor.'
          });
      }
    }
    const [nd, nw] = ANZ[ibn ? 'ibn' : 'wart'],
      wh = Math.min(...KNmin(E));
    if (S.length < nd)
      P.push({
        st: 'warn',
        id: 'anzahl',
        t: S.length === 1 ? 'Nur eine Dicke gemessen' : 'Nur ' + S.length + ' Dicken gemessen',
        w: ibn
          ? 'Für die ganze Messkurve bei einer IBN braucht es mindestens ' + nd + ' Dicken.'
          : 'Auch für eine Kalibrierprüfung sind mindestens ' + nd + ' Dicken nötig: dünn, mittel und dick.',
        te: 'Miss weitere Dicken. Der Messplan schlägt passende vor.'
      });
    else if (ibn && wh < nw)
      P.push({
        st: 'info',
        id: 'wdh',
        t: 'Dicken nur einmal gemessen',
        w: 'Ohne Wiederholung lässt sich die Streuung nicht beurteilen.',
        te: 'Miss jede Dicke zwei- bis dreimal.'
      });
    return P;
  }
  const KNmin = E => E.G.map(g => g.n);
  const nahe = (a, b) => Math.abs(a - b) <= Math.max(b * 0.005, 0.5);
  // Geplante Dicken, die noch fehlen, und Kanäle ohne Messung bei einzelnen Dicken
  function fehlt(E, add, kl) {
    const S = E.SW.filter(s => s > 0),
      P = (E.o.plan || []).filter(p => p.t > 0),
      z = s => us(s) + ' µm',
      li = L => L.slice(0, 6).map(z).join(', ') + (L.length > 6 ? ' und ' + (L.length - 6) + ' weitere' : '');
    if (P.length) {
      const da = new Set();
      for (const s of S) {
        const q = P.filter(p => nahe(s, p.t)).sort((a, b) => Math.abs(a.t - s) - Math.abs(b.t - s))[0];
        if (q) da.add(q);
      }
      const L = P.filter(p => !da.has(p) && !S.some(s => Math.abs(s - p.t) <= 0.5)).map(p => p.t);
      E.fehlt = da.size ? L : [];
      if (!da.size)
        add(
          'info',
          'planfalsch',
          'Messplan und Messdateien passen nicht zusammen',
          'Keine der geplanten Dicken kommt in den Messdateien vor.',
          'Prüfe, ob die richtigen Dateien geladen sind. Oder plane die Messung neu.'
        );
      else if (L.length)
        add(
          'warn',
          'plan',
          L.length === 1 ? 'Eine geplante Dicke fehlt noch' : L.length + ' geplante Dicken fehlen noch',
          'Im Messplan stehen, aber nicht gemessen: ' + li(L) + '.',
          'Miss die fehlenden Dicken, solange du an der Anlage bist. Danach die Messdateien neu laden.'
        );
    }
    if (E.KN.length > 1) {
      const M = new Map();
      for (const s of S) {
        const h = new Set(E.G.filter(g => g.s === s).map(g => g.k));
        for (const k of E.KN) if (!h.has(k)) M.set(k, [...(M.get(k) || []), s]);
      }
      if (M.size && [...M.values()].reduce((a, l) => a + l.length, 0) < E.KN.length * S.length * 0.3) {
        const a = [...M][0];
        add(
          'warn',
          'loch',
          kl([...M.keys()]) + (M.size === 1 ? ' fehlt' : ' fehlen') + ' bei einzelnen Dicken',
          M.size === 1
            ? 'Keine Messung bei ' + li(a[1]) + '.'
            : 'Betroffen: ' + li([...new Set([...M.values()].flat())].sort((x, y) => x - y)) + '.',
          'Dateien auf Vollständigkeit prüfen und die Dicken dort nachmessen.'
        );
      }
    }
  }
  // Passt der Unterschied zu genau einem Blech des Satzes?
  function blechTipp(E, v) {
    const p = window.IMSAna.imPlan(E.o.plan, v.s, Math.max(v.s * 0.005, 0.5)),
      B = E.o.satz || [];
    if (!p || !B.length) return '';
    const a = Math.abs(v.d),
      L = B.filter(([n, t]) => v.d < 0 === p.b.includes(n) && Math.abs(t - a) <= Math.max(2, a * 0.01));
    if (L.length !== 1) return '';
    return v.d < 0
      ? 'Der Unterschied passt zu Blech ' + L[0][0] + ' (' + us(L[0][1]) + ' µm): Es fehlte vielleicht im Stapel.'
      : 'Der Unterschied passt zu Blech ' + L[0][0] + ' (' + us(L[0][1]) + ' µm): Es lag vielleicht zusätzlich im Stapel.';
  }
  // Zwei vollständige Durchgänge hintereinander? Dann könnte dazwischen abgeglichen worden sein. Liefert die Uhrzeit dazwischen
  function naht(E) {
    if (!E.mitT) return null;
    const S = new Map();
    for (const m of E.M)
      if (m.s > 0) {
        const k = +m.s.toFixed(4),
          a = S.get(k);
        a ? ((a[0] = Math.min(a[0], m.t)), (a[1] = Math.max(a[1], m.t))) : S.set(k, [m.t, m.t]);
      }
    if (S.size < 2) return null;
    const T = [...new Set(E.M.map(m => m.t))].sort((a, b) => a - b),
      A = [...S.values()];
    let b = null;
    for (let i = 1; i < T.length; i++) {
      const c = T[i - 1] + Math.floor((T[i] - T[i - 1]) / 2),
        n = A.filter(a => a[0] < c && a[1] >= c).length,
        g = T[i] - T[i - 1],
        m = -Math.abs(2 * i - T.length);
      if (!b || n > b.n || (n === b.n && (g > b.g || (g === b.g && m > b.m)))) b = { c, n, g, m };
    }
    return b && b.n >= Math.max(2, S.size * 0.7) ? b.c : null;
  }
  // Zwei Kanäle, nur einer liegt daneben und der andere deutlich in der Toleranz? Liefert den auffälligen Kanal
  function einKanal(E) {
    const r = E.KN.map(k => {
      const g = E.G.filter(x => x.k === k && x.l && x.s > 0);
      return g.length ? { k, m: med(g.map(x => Math.abs(x.d) / x.l)) } : null;
    });
    if (r.some(x => !x)) return null;
    const [a, b] = r[0].m > r[1].m ? r : [r[1], r[0]];
    return a.m > 1 && b.m < 0.5 ? a.k : null;
  }
  function pruef(E) {
    const { o, M, G, KN, SW, N } = E,
      A = [],
      opt = { drift: 1, wdh: 1, kanal: 1, ...(o.opt || {}) };
    if (!M.length) return A;
    const add = (st, id, t, w, te, ja, nein) => A.push({ st, id, t, w, te, ja, nein }),
      lm = s => grenz(s, o),
      viele = KN.length >= 5,
      paar = KN.length === 2 ? einKanal(E) : null,
      wo = k => (KN.length > 1 ? k : ''),
      kl = L =>
        E.n && L.every(k => /^Kanal \d+$/.test(k))
          ? 'Kanal ' + runs(L.map(k => N.get(k)).sort((a, b) => a - b))
          : L.slice(0, 5).join(', ') + (L.length > 5 ? ' und ' + (L.length - 5) + ' weitere' : '');
    A.push(...abdeckung(E));
    fehlt(E, add, kl);
    // Sehr große Abweichung: nicht die Anlage, sondern Blech, Sollwert oder Einheit
    const falsch = new Set();
    {
      const L = SW.filter(s => s > 0).map(s => {
          const d = med(G.filter(x => x.s === s).map(x => x.d));
          return { s, d, p: (d / s) * 100, l: lm(s) };
        }),
        B = L.filter(v => Math.abs(v.p) > 5 && Math.abs(v.d) > 10 && (!v.l || Math.abs(v.d) > 10 * v.l));
      if (B.length >= 2 && B.length >= L.length * 0.7) {
        B.forEach(v => falsch.add(v.s));
        add(
          'warn',
          'sollwert',
          'Die Sollwerte passen nicht zu den Messwerten',
          'Fast alle Dicken liegen weit daneben, im Mittel ' + sg(med(B.map(v => v.p)), 1) + ' %. So stark weicht eine Anlage kaum ab.',
          'Unter „Messdateien“ Sollspalte und Einheit prüfen, danach Blechsatz und eingestelltes Material.',
          'Etwas davon war falsch: korrigieren, die App rechnet neu.',
          'Alles stimmt: die Anlage nicht verstellen, zuerst eine einzelne bekannte Dicke messen.'
        );
      } else
        for (const v of B) {
          falsch.add(v.s);
          const h = blechTipp(E, v);
          add(
            'warn',
            'blech' + v.s,
            'Bei ' + us(v.s) + ' µm liegt wahrscheinlich ein falsches Blech (' + sg(v.p, 1) + ' %)',
            'Gemessen wurden etwa ' +
              us(v.s + v.d) +
              ' µm. So stark weicht eine Anlage kaum ab. Wahrscheinlich stimmt der Stapel oder der eingetragene Sollwert nicht.' +
              (h ? ' ' + h : ''),
            'Blechnummern mit dem Messplan vergleichen und die Dicke neu messen. Bis dahin nichts abgleichen.',
            'Der Fehler ist weg: Den alten Wert nicht verwenden.',
            'Der Fehler bleibt: Sollwert in der Datei und Zertifikat des Blechsatzes prüfen.'
          );
        }
    }
    // Auflösung der Anzeige
    const gr = G.filter(g => g.l && g.s > 0 && Math.min(...g.L.map(m => m.st)) > g.l / 2 + 1e-9);
    if (gr.length && M.some(m => m.st < 100)) {
      const s = [...new Set(gr.map(g => g.s))],
        q = Math.min(...gr[0].L.map(m => m.st));
      add(
        'warn',
        'aufl',
        'Die Anzeige ist zu grob für die Toleranz',
        'Bei ' +
          (s.length === 1 ? '' : 'bis zu ') +
          us(Math.max(...s)) +
          ' µm sind nur ±' +
          f(lm(Math.max(...s)), 3) +
          ' µm erlaubt, die Datei zeigt aber nur Schritte von ' +
          f(q, q < 1 ? 2 : 0) +
          ' µm. Das Ergebnis ist dort nicht aussagekräftig.',
        'Exportiere die Messwerte mit mehr Nachkommastellen. Oder stell eine Untergrenze in µm ein, wenn sie für diese Anlage gilt.'
      );
    }
    // Ausreißer: eine Messung passt nicht zu ihren Wiederholungen
    const out = new Set(),
      // Übliche Streuung aller Dicken zusammen in %, unempfindlich gegen den Ausreißer selbst
      gs = G.filter(g => g.n >= 3 && g.s > 0),
      pool = gs.length >= 4 ? med(gs.map(g => { const v = g.L.map(x => x.i), m = med(v); return (med(v.map(x => Math.abs(x - m))) / g.s) * 100; })) * 2.2 : null;
    for (const g of G)
      if (g.n === 3 && pool != null && g.s > 0) {
        // Zwei liegen beieinander, der dritte weit weg
        const v = [...g.L].sort((a, b) => a.i - b.i),
          a = v[1].i - v[0].i,
          b = v[2].i - v[1].i,
          x = a > b ? v[0] : v[2],
          e = Math.max((pool * g.s) / 100, 0.02);
        if (Math.min(a, b) < 4 * e && Math.max(a, b) > Math.max(8 * e, (g.l || 0) * 0.8, 6 * Math.min(a, b))) {
          x.out = true;
          out.add(x);
        }
      } else if (g.n >= 4) {
        const m = med(g.L.map(x => x.i)),
          s = Math.max(med(g.L.map(x => Math.abs(diff(x.i, m)))) * 1.4826, 0.02),
          L = g.L.filter(x => Math.abs(diff(x.i, m)) > Math.max(8 * s, (g.l || 0) * 0.8));
        if (L.length && L.length <= g.n * 0.25)
          L.forEach(x => {
            x.out = true;
            out.add(x);
          });
      }
    if (out.size) {
      const L = [...out];
      add(
        'warn',
        'ausr',
        L.length === 1 ? 'Ein einzelner Ausreißer' : L.length + ' einzelne Ausreißer',
        L.slice(0, 4)
          .map(m => (wo(m.k) ? m.k + ', ' : '') + us(m.s) + ' µm, ' + m.n + '. Messung: ' + sg(m.p, 3) + ' %')
          .join('; ') +
          (L.length > 4 ? ' …' : '') +
          '. Die übrigen Wiederholungen liegen beieinander.',
        'Dieselbe Dicke noch dreimal messen, ohne etwas zu verändern.',
        'Der Wert kommt nicht wieder: einmalige Störung. Im Bericht erwähnen, nicht löschen.',
        'Er kommt wieder: Kabel, Stecker und Detektor prüfen.'
      );
    }
    // Drift: innerhalb jeder Dicke und jedes Kanals gegen die Reihenfolge
    if (opt.drift) {
      let sxx = 0,
        sxy = 0,
        syy = 0,
        n = 0,
        g0 = 0,
        sp = 0;
      const kd = new Map();
      for (const g of G) {
        const L = g.L.filter(m => !m.out && m.p != null);
        if (L.length < 2) continue;
        const ox = mean(L.map(m => m.o)),
          oy = mean(L.map(m => m.p));
        sp = Math.max(sp, Math.max(...L.map(m => m.o)) - Math.min(...L.map(m => m.o)));
        g0++;
        for (const m of L) {
          const x = m.o - ox,
            y = m.p - oy;
          sxx += x * x;
          sxy += x * y;
          syy += y * y;
          n++;
          const k = kd.get(m.k) || [0, 0, 0, -1, null];
          k[0] += x * x;
          k[1] += x * y;
          k[2] += y * y;
          k[3] += k[4] === L ? 1 : 0;
          k[4] = L;
          kd.set(m.k, k);
        }
      }
      const fg = n - g0 - 1;
      if (sp >= 0.45 && fg >= 3 && sxx > 0) {
        const b = sxy / sxx,
          se = Math.sqrt(Math.max(0, syy - b * sxy) / fg / sxx),
          t = Math.abs(b) / (se || 1e-12);
        E.drift = { b, t, n };
        const lp = med(SW.filter(s => s > 0).map(s => (lm(s) / s) * 100));
        if (t > 3.5 && Math.abs(b) > lp / 2)
          add(
            'warn',
            'drift',
            'Die Messwerte wandern (' + sg(b, 3) + ' % vom Anfang bis zum Ende)',
            'Die Anzeige verschiebt sich während der Messung. Das passiert zum Beispiel, wenn die Anlage noch nicht warm ist oder die Temperatur sich ändert.',
            'Ein Blech liegen lassen und eine Stunde lang alle 10 Minuten messen, ohne es zu berühren.',
            'Der Wert wandert weiter: Aufwärmzeit, Temperatur und Nullabgleich prüfen, danach alle Dicken neu messen.',
            'Der Wert bleibt stehen: Der Stapel lag anders. Bleche reinigen und bündig neu auflegen.'
          );
        else if (viele) {
          // Ein Kanal wandert nur dann, wenn sich seine Richtung klar von seiner eigenen Unruhe abhebt
          const L = [...kd].filter(([, [x, y, z, f]]) => x > 0 && Math.abs(y / x - b) > Math.max(lp, f > 0 ? 3.5 * Math.sqrt(Math.max(0, z - (y * y) / x) / f / x) : 0)).map(q => q[0]);
          if (L.length && L.length < KN.length / 3)
            add(
              'warn',
              'kdrift',
              kl(L) + ' wandert anders als die übrigen',
              'Dieser Kanal selbst ist nicht stabil.',
              'Dieselbe Dicke nach einer Stunde noch einmal messen.',
              'Die Abweichung wächst: Detektor und Elektronik dieses Kanals prüfen.',
              'Die Abweichung ist weg: weiter beobachten.'
            );
        }
      }
    }
    // Zu wenige Wiederholungen für die Rechnung oben: Hat sich die Dicke verändert, die am Ende noch einmal gemessen wurde?
    if (opt.drift && !E.drift) {
      const D = G.filter(g => g.n === 2 && g.l && Math.abs(g.L[1].o - g.L[0].o) >= 0.45).map(g => {
        const [a, b] = g.L[0].o < g.L[1].o ? g.L : [g.L[1], g.L[0]];
        return { s: g.s, r: diff(b.i, a.i) / g.l, p: ((b.i - a.i) / g.s) * 100 };
      });
      const r = med(D.map(d => d.r));
      if (D.length && Math.abs(r) > (D.length > 2 ? 0.45 : 0.6)) {
        E.verdacht = true;
        add(
          'warn',
          'driftv',
          'Die wiederholte Dicke zeigt am Ende etwas anderes (' + sg(med(D.map(d => d.p)), 3) + ' %)',
          'Bei ' + us(D[0].s) + ' µm stimmen die erste und die letzte Messung nicht überein. Das spricht für Drift. Sicher ist es mit einer einzigen Wiederholung nicht.',
          'Alle Dicken noch einmal messen, diesmal von dick nach dünn.',
          'Die Werte sind weiter gewandert: Aufwärmzeit, Temperatur und Nullabgleich prüfen.',
          'Hin und zurück gleich: Der Stapel lag anders. Bleche reinigen und bündig auflegen.'
        );
      }
    }
    // Gemeinsamer Versatz und Krümmung, beurteilt an den Mittelwerten
    const V = SW.filter(s => s > 0).map(s => {
        const g = G.filter(x => x.s === s),
          d = med(
            g.map(x =>
              mean(
                x.L.filter(m => !m.out)
                  .map(m => m.d)
                  .concat(x.L.every(m => m.out) ? [x.d] : [])
              )
            )
          );
        return { s, d, p: (d / s) * 100, l: lm(s) };
      }),
      ref = V.filter(v => v.l && !falsch.has(v.s)),
      vb = ref.length >= 2 ? med(ref.map(v => v.d / v.l)) : 0;
    const gross = new Set();
    if (viele || V.length >= 4)
      for (const v of ref) {
        const q = med(ref.filter(x => x !== v).map(x => x.d / x.l));
        if (ref.length >= 4 && Math.abs(v.d / v.l - q) > 0.6 && ref.filter(x => x !== v).every(x => Math.abs(x.d / x.l - q) < 0.3))
          gross.add(v);
      }
    if (gross.size === 1) {
      const v = [...gross][0];
      add(
        'warn',
        'stapel',
        'Nur ' + us(v.s) + ' µm fällt heraus (' + sg(v.p, 3) + ' %)',
        'Der Stapel lag falsch, zwischen den Blechen war Luft oder Schmutz, oder ein Blech hat eine andere Dicke als eingetragen.',
        'Bleche reinigen, neu stapeln und dieselbe Dicke möglichst aus anderen Blechen legen.',
        'Der Fehler ist weg: Es lag am Stapel. Den alten Wert nicht verwenden.',
        'Der Fehler bleibt: die Kennlinie dort mit zwei Nachbardicken prüfen.'
      );
    }
    let vers = false;
    const R = ref.filter(v => !gross.has(v));
    if (R.length >= 2) {
      const Q = h => {
          // h: konstant in % oder in µm
          const w = R.map(v => 1 / v.l ** 2),
            x = R.map(h),
            b = R.reduce((s, v, i) => s + w[i] * x[i] * v.d, 0) / R.reduce((s, v, i) => s + w[i] * x[i] ** 2, 0),
            r = R.reduce((s, v, i) => s + w[i] * (v.d - b * x[i]) ** 2, 0),
            r0 = R.reduce((s, v, i) => s + w[i] * v.d ** 2, 0);
          return { b, r: 1 - r / (r0 || 1), m: Math.max(...R.map((v, i) => Math.abs(b * x[i]) / v.l)) };
        },
        pz = Q(v => v.s / 100),
        um = Q(() => 1),
        pc = pz.r >= um.r;
      const q = pc ? pz : um;
      if (!paar && q.r > 0.85 && Math.abs(vb) > (pc ? 0.5 : 0.2) && q.m > 0.5) {
        vers = true;
        pc
          ? add(
              'warn',
              'versatz',
              'Alle Dicken liegen gleichmäßig daneben (' + sg(q.b, 3) + ' %)',
              'Der Abgleich stimmt nicht mehr, oder Legierung und Blechsatz passen nicht zusammen.',
              'Zwei oder drei Dicken mit einem anderen, zertifizierten Blechsatz messen.',
              'Die Abweichung bleibt: Anlage neu abgleichen und Legierungskorrektur prüfen.',
              'Die Abweichung ist weg: Dicken und Material des ersten Blechsatzes prüfen.'
            )
          : add(
              'warn',
              'null',
              'Alle Dicken liegen um denselben Betrag daneben (' + sg(q.b, 2) + ' µm)',
              'Der Nullpunkt ist verschoben, zum Beispiel durch Schmutz auf dem Fenster.',
              'Fenster reinigen, leer messen und eine dünne Dicke wiederholen.',
              'Der Fehler ist weg: Es war Schmutz. Alle Dicken neu messen.',
              'Der Fehler bleibt: Nullabgleich durchführen.'
            );
      }
    }
    if (R.length >= 5) {
      const q = quad(R.map(v => [v.s, v.d])),
        l = med(R.map(v => v.l));
      if (q && q.r > 0.8 && q.F > ({ 5: 90, 6: 45, 7: 30 }[R.length] || 20) && Math.abs(q.h) > l * 0.25)
        E.drift
          ? add(
              'warn',
              'krumm',
              'Die Kennlinie ist gekrümmt',
              'In der Mitte des Messbereichs liegen die Werte um etwa ' +
                f(Math.abs(q.h), 2) +
                ' µm ' +
                (q.h < 0 ? 'höher' : 'tiefer') +
                ' als an den Enden. Das ist kein Zufall und keine Streuung.',
              'Zwei weitere Dicken in der Mitte des Messbereichs messen.',
              'Der Bogen bestätigt sich: Kennlinie neu aufnehmen (Linearisierung).',
              'Der Bogen verschwindet: Stapel und Bleche prüfen.'
            )
          : // Nur ein Durchgang: Wandern die Werte während der Messung, sieht das genauso aus wie eine krumme Kennlinie
            add(
              'warn',
              'krumm',
              'Die Werte liegen über die Dicke in einem Bogen',
              'Das kann die Kennlinie sein. Es kann aber auch Drift sein, weil jede Dicke nur einmal hintereinander gemessen wurde.',
              'Dieselben Dicken noch einmal messen, diesmal von dick nach dünn. Vorher nichts linearisieren.',
              'Hin und zurück derselbe Bogen: Kennlinie neu aufnehmen (Linearisierung).',
              'Die Werte haben sich verschoben: Es ist Drift. Aufwärmzeit, Temperatur und Nullabgleich prüfen.'
            );
    }
    // Kanäle untereinander: gemeinsame Abweichung abziehen
    // Bei zwei Kanälen gibt es keine Mehrheit: Dann zählt der Kanal, der allein neben dem Sollwert liegt
    if ((KN.length >= 3 || paar) && opt.kanal) {
      const gem = new Map(V.map(v => [v.s, paar ? 0 : v.d])),
        bad = [],
        un = [];
      for (const k of KN) {
        const g = G.filter(x => x.k === k && x.l && gem.has(x.s));
        if (!g.length) continue;
        const d = g.map(
            x =>
              diff(
                mean(
                  x.L.filter(m => !m.out)
                    .map(m => m.d)
                    .concat(x.L.every(m => m.out) ? [x.d] : [])
                ),
                gem.get(x.s)
              )
          ),
          mx = Math.max(...d.map((v, i) => Math.abs(v) / g[i].l));
        if (mx > 1) {
          const w = g.map(x => 1 / x.l ** 2),
            q = d.reduce((t, v, i) => t + w[i] * v * g[i].s, 0) / g.reduce((t, x, i) => t + w[i] * x.s * x.s, 0),
            re = Math.max(...d.map((v, i) => Math.abs(v - q * g[i].s) / g[i].l));
          (g.length > 1 && re > 0.6 ? un : bad).push(k);
        }
      }
      const all = [...bad, ...un].map(k => N.get(k)).sort((a, b) => a - b),
        bl = [];
      for (let i = 0; i < all.length;) {
        let j = i;
        while (all[j + 1] === all[j] + 1) j++;
        if (j - i >= 2) bl.push([all[i], all[j]]);
        i = j + 1;
      }
      const inB = k => bl.some(([a, b]) => N.get(k) >= a && N.get(k) <= b);
      if (bl.length && all.length < KN.length * 0.7)
        add(
          'warn',
          'block',
          'Benachbarte Kanäle ' + bl.map(([a, b]) => a + ' bis ' + b).join(', ') + ' liegen gemeinsam daneben',
          'Schmutz auf dem Fenster, das Blech ist dort dicker oder dünner, oder der ganze Bereich ist verschoben.',
          'Fenster reinigen, dann das Blech quer um einige Kanäle verschieben und dieselbe Dicke noch einmal messen.',
          'Der Fehler wandert mit dem Blech: Es liegt am Blech.',
          'Der Fehler bleibt bei denselben Kanälen: Diese Kanäle neu abgleichen.'
        );
      const e = bad.filter(k => !inB(k)),
        u = un.filter(k => !inB(k));
      if (e.length)
        add(
          'warn',
          'kanal',
          kl(e) + (e.length === 1 ? ' ist' : ' sind') + ' bei allen Dicken ähnlich verschoben',
          'Der BS-Faktor stimmt nicht mehr, oder das Blech ist an dieser Stelle anders dick.',
          'Dieselbe Dicke dreimal messen, dann das Blech um 180° drehen und noch einmal messen.',
          'Der Fehler bleibt beim Kanal: BS-Faktor anpassen und zur Kontrolle neu messen.',
          'Der Fehler wandert auf die andere Seite: Es liegt am Blech, den Faktor nicht ändern.'
        );
      if (u.length)
        add(
          'warn',
          'ukanal',
          kl(u) + (u.length === 1 ? ' weicht' : ' weichen') + ' je nach Dicke unterschiedlich ab',
          'Der Kanal streut, oder seine Kennlinie ist krumm.',
          'Die schlechteste Dicke fünfmal hintereinander messen, nichts verändern.',
          'Immer fast derselbe Wert: Kennlinie. Kanal mit mindestens fünf Dicken neu kalibrieren.',
          'Die Werte springen: Messzeit verlängern, Kabel und Detektor prüfen.'
        );
      if (u.length) A[A.length - 1].kan = u;
    }
    if (E.ims && KN.length > 1 && E.n <= 1024) {
      const l = [];
      for (let k = 1; k <= E.n; k++) if (![...N.values()].includes(k)) l.push(k);
      if (l.length && l.length < E.n * 0.5)
        add(
          'warn',
          'leer',
          'Kanal ' + runs(l) + ' hat keine Messwerte',
          'Die Datei fehlt, oder der Kanal liefert kein Signal.',
          'Die CSV-Datei suchen und das Rohsignal (MM in mV) am Messsystem ansehen.',
          'Signal ist da: Datei neu exportieren.',
          'Kein Signal: Detektor, Kabel und Elektronik prüfen.'
        );
    }
    // Streuung bei Wiederholung
    if (opt.wdh && !A.some(a => a.id === 'drift')) {
      const rk = new Map();
      for (const g of G)
        if (g.n > 1 && g.l) {
          const v = g.L.filter(m => !m.out).map(m => m.i);
          if (v.length < 2) continue;
          const q = rk.get(g.k) || [0, 0];
          q[0] += (v.length - 1) * (sdev(v) / g.l) ** 2;
          q[1] += v.length - 1;
          rk.set(g.k, q);
        }
      // Bei wenigen Messungen fällt ein unruhiger Kanal eher im Vergleich mit den anderen auf als an der Toleranz
      const sk = new Map([...rk].map(([k, q]) => [k, Math.sqrt(q[0] / q[1])])),
        ruhe = k => med([...sk].filter(([j]) => j !== k).map(q => q[1])),
        L = [...rk]
          .filter(([k, q]) => q[1] >= 3 && (sk.get(k) > (q[1] < 8 ? 0.62 : 0.5) || (E.aus && sk.size > 1 && sk.get(k) > 0.3 && sk.get(k) > 3.5 * ruhe(k) && !M.some(m => m.aus && m.k !== k))))
          .map(q => q[0]);
      if (L.length)
        add(
          'warn',
          'streu',
          (KN.length > 1 ? kl(L) + (L.length === 1 ? ' streut' : ' streuen') : 'Die Messwerte streuen') + ' stark bei Wiederholung',
          'Das Signal ist unruhig. Ein Abgleich hilft hier nicht.',
          'Dieselbe Dicke fünfmal mit doppelter Messzeit messen.',
          'Die Streuung wird deutlich kleiner: Messzeit verlängern und das Fenster auf Schmutz prüfen.',
          'Die Streuung bleibt: Kontakt, Kabel und Elektronik prüfen.'
        );
      // Streut ein Kanal stark, ist sein unregelmäßiges Verhalten über der Dicke nur die Folge davon
      const w = A.findIndex(a => a.id === 'ukanal');
      if (L.length && w >= 0 && A[w].kan.every(k => L.includes(k))) A.splice(w, 1);
    }
    // Sicherheitsnetz: Liegt etwas außerhalb, sagt die App nie „nichts Auffälliges“
    // Hinweise zum Plan oder zum Messbereich erklären keine Abweichung und zählen hier nicht als Ursache
    if (E.aus && !A.some(a => a.st === 'warn' && !/^(bereich|luecke|anzahl|wdh|plan|planfalsch|loch|leer|aufl)$/.test(a.id))) {
      const L = M.filter(m => m.aus),
        K = [...new Set(L.map(m => m.k))],
        D = [...new Set(L.map(m => m.s))].sort((a, b) => a - b);
      add(
        'warn',
        'offen',
        (E.aus === 1 ? 'Eine Messung liegt' : E.aus + ' Messungen liegen') + ' außerhalb, ein klares Muster gibt es nicht',
        (KN.length > 1 ? kl(K) + ' bei ' : 'Betroffen: ') + D.slice(0, 6).map(s => us(s) + ' µm').join(', ') + (D.length > 6 ? ' und weitere' : '') + '.',
        'Die betroffenen Dicken noch dreimal messen, ohne etwas zu verändern.',
        'Der Fehler ist weg: einmalige Störung. Im Bericht erwähnen.',
        'Der Fehler bleibt: Stapel, Fenster und Abgleich an dieser Dicke prüfen.'
      );
    }
    // Wie belastbar ist die Aussage? s: steht so in den Daten, w: wahrscheinlich, v: nur ein Verdacht
    const viel = SW.filter(s => s > 0).length >= 5 && G.reduce((t, g) => t + g.n - 1, 0) >= 5;
    for (const a of A)
      a.g = 'planfalsch,plan,loch,leer,aufl,bereich'.split(',').includes(a.id)
        ? 's'
        : /^(drift|ausr|streu|sollwert)$|^blech/.test(a.id) || (viel && /^(kanal|block|versatz|null|stapel|krumm)$/.test(a.id))
          ? 'w'
          : 'v';
    return A;
  }
  // Nur wenige Dicken und keine klare Ursache: welche zwei weiteren bringen Klarheit? Jeweils die Mitte der größten Lücken
  function klar(E) {
    const S = E.SW.filter(s => s > 0);
    if (S.length < 2 || S.length > 4 || !E.P.some(p => /^(offen|krumm|null|versatz|stapel)$/.test(p.id))) return [];
    return S.slice(1)
      .map((s, i) => ({ m: Math.sqrt(s * S[i]), r: s / S[i] }))
      .filter(x => x.r > 1.15)
      .sort((a, b) => b.r - a.r)
      .slice(0, 2)
      .map(x => +x.m.toPrecision(2))
      .sort((a, b) => a - b);
  }
  // Drift-Test sinnvoll? Nur, wenn etwas auffällt und die Messung selbst Drift weder zeigen noch ausschließen kann
  const driftFrage = E => !E.drift && E.P.some(p => p.st === 'warn' && /^(krumm|offen|null|versatz|stapel|driftv|ukanal)$/.test(p.id));
  const urteil = E =>
    !E.M.length
      ? ['leer', 'Noch kein Ergebnis']
      : E.aus
        ? ['aus', (E.aus === 1 ? '1 Messung' : E.aus + ' Messungen') + ' außerhalb der Toleranz']
        : E.ok && !E.warn
          ? ['ok', 'Alle ' + E.M.length + ' Messungen in der Toleranz']
          : ['prüf', E.ok ? 'In der Toleranz, aber bitte prüfen' : 'Lesbare Messungen in der Toleranz, bitte prüfen'];

  // ---------- Zusätzliche Kennwerte ----------
  // Messunsicherheit (k = 2): Wiederholstreuung, Genauigkeit der Bleche (Zertifikat, k = 2) und Auflösung
  function unsicher(E, bl) {
    return E.Z.filter(z => z.s > 0).map(z => {
      const g = E.G.filter(x => x.s === z.s),
        s = g.map(x => x.sd).filter(x => x != null),
        n = Math.max(1, Math.min(...g.map(x => x.n))),
        sr = s.length ? Math.sqrt(mean(s.map(x => x * x))) / Math.sqrt(n) : 0,
        ub = ((bl || 0) * z.s) / 200,
        ua = Math.min(...g.flatMap(x => x.L.map(m => m.st))) / Math.sqrt(12),
        U = 2 * Math.sqrt(sr * sr + ub * ub + ua * ua),
        a = Math.abs(z.d);
      return {
        s: z.s,
        d: z.d,
        U,
        l: z.l,
        ohne: !s.length,
        e: !z.l ? '' : a + U <= z.l ? 'sicher in der Toleranz' : a - U > z.l ? 'sicher außerhalb' : 'grenzwertig'
      };
    });
  }
  // Fähigkeit nach Verfahren 1 an der Dicke mit den meisten Wiederholungen. T: Toleranzbreite des Produkts in µm
  function cg(E, T) {
    const L = E.SW.filter(s => s > 0)
        .map(s => {
          const g = E.G.filter(x => x.s === s).sort((a, b) => b.n - a.n)[0];
          return g;
        })
        .filter(Boolean)
        .sort((a, b) => b.n - a.n),
      g = L[0];
    if (!g || !(T > 0)) return null;
    if (g.n < 25 || !g.sd) return { g, zuwenig: true };
    return { g, cg: (0.2 * T) / (6 * g.sd), cgk: (0.1 * T - Math.abs(g.d)) / (3 * g.sd) };
  }
  // Vergleich mit einer früheren Messung desselben Systems
  function vergl(E, A) {
    if (!A || !A.M.length || !E.M.length) return null;
    const nah = (a, b) => Math.abs(a - b) <= Math.max(Math.abs(b) * 0.005, 1e-3),
      D = E.Z.map(z => {
        const q = A.Z.filter(x => nah(x.s, z.s)).sort((x, y) => Math.abs(x.s - z.s) - Math.abs(y.s - z.s))[0];
        return q && z.p != null ? { s: z.s, a: q.p, n: z.p, df: z.p - q.p, l: z.l } : null;
      }).filter(Boolean);
    const S = new Map(A.KA.map(k => [k.kn, k])),
      K = E.KA.filter(k => S.has(k.kn)),
      pass = K.length === E.KA.length || K.length >= 3,
      z = q => (pass ? K.filter(q).map(k => k.k) : []);
    return {
      D,
      neu: z(k => k.aus && !S.get(k.kn).aus),
      gut: z(k => !k.aus && S.get(k.kn).aus),
      beide: z(k => k.aus && S.get(k.kn).aus),
      la: A.lw,
      ln: E.lw
    };
  }
  // Vor und nach dem Abgleich: größte Abweichung und Messungen außerhalb, Text für Bericht und PDF
  const abgl = (E, B) => ({ V: vergl(E, B), a: B.w, n: E.w, aa: B.aus, na: E.aus, an: B.M.length, nn: E.M.length });
  // Ist die Änderung durch den Abgleich größer als die Streuung? Vergleich je Kanal und Dicke, null: ohne Wiederholungen nicht zu sagen
  function abglSicher(E, B) {
    const q = new Map(B.G.map(g => [g.k + '|' + g.s, g])),
      D = E.G.map(g => ({ g, b: q.get(g.k + '|' + g.s) })).filter(x => x.b && x.g.s > 0 && x.g.sd != null && x.b.sd != null);
    if (D.length < 3) return null;
    const v = D.map(({ g, b }) => (Math.abs(b.d) - Math.abs(g.d)) / g.s),
      se = Math.sqrt(D.reduce((a, { g, b }) => a + (g.sd ** 2 / g.n + b.sd ** 2 / b.n) / g.s ** 2, 0)) / D.length;
    return mean(v) > 2 * se;
  }
  function abglText(E, B, en) {
    const d = abgl(E, B),
      X = (x, n) => (en ? String(+x.toFixed(n)) : f(x, n)),
      G = w => (w.p == null ? X(w.d, 2) + ' µm' : (w.p > 0 ? '+' : w.p < 0 ? (en ? '-' : '−') : '') + X(Math.abs(w.p), 3) + ' %');
    if (!d.a || !d.n) return '';
    return en
      ? `Before adjustment the largest deviation was ${G(d.a)} (${d.aa} of ${d.an} readings outside the tolerance), after adjustment ${G(d.n)} (${d.na} of ${d.nn}).`
      : `Vor dem Abgleich betrug die größte Abweichung ${G(d.a)} (${d.aa} von ${d.an} Messungen außerhalb der Toleranz), nach dem Abgleich ${G(d.n)} (${d.na} von ${d.nn}).`;
  }
  // Systeme derselben Straße untereinander. L: [{n,str,E}]
  function strassen(L) {
    const G = new Map();
    for (const x of L)
      if (x.E.Z.length && (x.str || '').trim()) {
        const k = x.str.trim().toLowerCase();
        if (!G.has(k)) G.set(k, []);
        G.get(k).push(x);
      }
    return [...G.values()]
      .filter(g => g.length > 1)
      .map(g => {
        const N = g[0].E.Z.map(z => z.s).filter(s => s > 0 && g.every(x => x.E.Z.some(z => Math.abs(z.s - s) <= s * 0.005)));
        return {
          str: g[0].str,
          g,
          Z: N.map(s => {
            const p = g.map(x => x.E.Z.reduce((a, z) => (Math.abs(z.s - s) < Math.abs(a.s - s) ? z : a)).p);
            return { s, p, sp: Math.max(...p) - Math.min(...p) };
          })
        };
      });
  }

  // ---------- Text für den Bericht ----------
  function text(E, sys, en) {
    const u = E.M.length - E.ohneP,
      o = [],
      d = E.w,
      T = (a, b) => (en ? b : a),
      X = (x, n) => (en ? String(+x.toFixed(n)) : f(x, n)),
      N = x => (en ? String(+x.toFixed(2)) : us(x)),
      G = x => (x == null ? '' : (x > 0 ? '+' : x < 0 ? (en ? '-' : '−') : '') + X(Math.abs(x), 3) + ' %');
    if (!u) return '';
    const all = !E.W.length && !E.ohneP,
      kn = k => (en ? k.replace(/^Kanal /, 'channel ').replace(/^Messkanal$/, 'measuring channel') : k);
    if (E.o.zw === 'ibn')
      o.push(
        T('Geprüft wurde die Messkurve mit ', 'The measuring curve was checked with ') +
          E.SW.length +
          T(E.SW.length === 1 ? ' Dicke' : ' Dicken', E.SW.length === 1 ? ' thickness' : ' thicknesses') +
          T(' von ', ' from ') +
          N(E.SW[0]) +
          T(' bis ', ' to ') +
          N(E.SW[E.SW.length - 1]) +
          ' µm.'
      );
    else if (E.o.zw === 'wart')
      o.push(
        T('Kalibrierprüfung mit ', 'Calibration check with ') +
          E.SW.length +
          T(E.SW.length === 1 ? ' Dicke' : ' Dicken', E.SW.length === 1 ? ' thickness' : ' thicknesses') +
          T(' von ', ' from ') +
          N(E.SW[0]) +
          T(' bis ', ' to ') +
          N(E.SW[E.SW.length - 1]) +
          ' µm.'
      );
    o.push(
      (en
        ? (E.aus
            ? E.aus + ' of ' + u + (E.aus === 1 ? ' readings is' : ' readings are')
            : (all ? 'All ' : 'All evaluated ') + u + ' readings are') +
          (E.aus ? ' outside' : ' within') +
          ' the tolerance'
        : (E.aus
            ? E.aus + ' von ' + u + ' Messungen ' + (E.aus === 1 ? 'liegt' : 'liegen') + ' außerhalb'
            : (all ? 'Alle ' + u + ' Messungen' : 'Die ' + u + ' ausgewerteten Messungen') + ' liegen innerhalb') + ' der Toleranz') +
        ' (' +
        tolTxt(E.o, en) +
        ').'
    );
    o.push(
      T('Größte Abweichung ', 'Largest deviation ') +
        (d.p == null ? X(d.d, 2) + ' µm' : G(d.p)) +
        ' (' +
        (E.KN.length > 1 ? kn(d.k) + ', ' : '') +
        T('Soll ', 'nominal ') +
        N(d.s) +
        ' µm).'
    );
    if (E.KN.length > 1 && E.Z.length) {
      const z = E.Z.filter(z => z.p != null).reduce((a, z) => (!a || Math.abs(z.p) > Math.abs(a.p) ? z : a), null);
      if (z)
        o.push(
          (E.multi
            ? T('Mittendicke (Kanal ', 'Centre thickness (channels ') + E.mv + T(' bis ', ' to ') + E.mb + ')'
            : T('Dicke über alle Kammern', 'Thickness over all chambers')) +
            ': ' +
            (z.l
              ? E.Z.some(z => z.aus)
                ? T('außerhalb der Toleranz, ', 'outside the tolerance, ')
                : T('innerhalb der Toleranz, ', 'within the tolerance, ')
              : '') +
            T('größte Abweichung ', 'largest deviation ') +
            G(z.p) +
            '.'
        );
      if (E.multi && z) {
        const g = E.ZA.filter(z => z.p != null).reduce((a, z) => (!a || Math.abs(z.p) > Math.abs(a.p) ? z : a), null);
        o.push(
          T('Dicke über alle ', 'Thickness over all ') +
            E.KN.length +
            T(' Kanäle: ', ' channels: ') +
            (g.l ? (E.ZA.some(z => z.aus) ? T('außerhalb der Toleranz, ', 'outside the tolerance, ') : T('innerhalb der Toleranz, ', 'within the tolerance, ')) : '') +
            T('größte Abweichung ', 'largest deviation ') +
            G(g.p) +
            '.'
        );
      }
    }
    if (E.lw)
      o.push(
        T('Linearitätsfehler ', 'Linearity error ') +
          X(E.lw.l.nlp, 3) +
          T(' % vom größten Sollwert', ' % of the largest nominal value') +
          (E.KN.length > 1 ? ' (' + kn(E.lw.k) + ')' : '') +
          (E.lg
            ? T(', vom Messwert höchstens ', ', of the reading at most ') + X(E.lg.mx, 3) + T(' % bei ', ' % at ') + N(E.lg.s) + ' µm'
            : '') +
          '.'
      );
    if (E.aus) {
      const S = [...new Set(E.M.filter(m => m.aus).map(m => (E.KN.length > 1 ? kn(m.k) + T(' bei ', ' at ') : '') + N(m.s) + ' µm'))];
      o.push(
        T('Außerhalb: ', 'Outside: ') +
          S.slice(0, 6).join(', ') +
          (S.length > 6 ? T(' und ', ' and ') + (S.length - 6) + T(' weitere', ' more') : '') +
          '.'
      );
    }
    if (E.W.length)
      o.push(
        en ? E.W.length + ' values could not be read.' : E.W.length + (E.W.length === 1 ? ' Wert war' : ' Werte waren') + ' nicht lesbar.'
      );
    if (E.ohneP)
      o.push(
        en
          ? E.ohneP + ' readings at nominal 0 have no tolerance.'
          : E.ohneP + (E.ohneP === 1 ? ' Messung' : ' Messungen') + ' bei Soll 0 ohne Toleranz.'
      );
    return (sys ? sys + ': ' : '') + o.join(' ');
  }

  // ---------- Diagramme als Zeichenliste: eine Quelle für Bildschirm und PDF ----------
  // {k:'r'|'l'|'c'|'t'}, Farben als Namen
  function achsen(w, h, { x0, x1, y0, y1, xl, xt, ys, L = 58, R = 16, T = 12, B = 40, dz }) {
    const O = [],
      X = x => L + (x1 === x0 ? 0.5 : (x - x0) / (x1 - x0)) * (w - L - R),
      Y = y => T + ((y1 - y) / (y1 - y0 || 1)) * (h - T - B),
      st = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100].find(s => (y1 - y0) / s <= 7) || [1, 2, 5, 10].map(q => q * 10 ** Math.floor(Math.log10((y1 - y0) / 7))).find(s => (y1 - y0) / s <= 7),
      n = dz ?? (st < 0.01 ? 3 : st < 0.1 ? 2 : st < 1 ? String(st).split('.')[1].length : 0);
    for (let v = Math.ceil(y0 / st - 1e-9) * st; v <= y1 + 1e-9; v += st) {
      const q = Math.abs(v) < st / 2;
      O.push(
        {
          k: 'l',
          p: [
            [L, Y(v)],
            [w - R, Y(v)]
          ],
          c: q ? 'mut' : 'line',
          w: 1
        },
        { k: 't', x: L - 8, y: Y(v) + 4, s: q ? '0' : sg(v, n), an: 'e', c: 'mut' }
      );
    }
    let last = -99;
    for (const [v, s] of xt) {
      const x = X(v);
      if (x - last < Math.max(34, String(s).length * 7 + 8)) continue;
      O.push({ k: 't', x, y: h - B + 18, s, an: 'm', c: 'mut' });
      last = x;
    }
    O.push({ k: 't', x: w - R, y: h - 4, s: xl, an: 'e', c: 'mut' });
    return { O, X, Y, L, R, T, B };
  }
  const sx = (S, en) =>
    S.map(s => [s, en ? String(+s.toFixed(s < 100 ? 1 : 0)) : String(+s.toFixed(s < 100 ? 1 : 0)).replace('.', ',')]);
  const wfarbe = E => {
    const nr = E.KA.filter(k => k.aus).length,
      viel = E.KN.length > 3 || (E.KN.length > 1 && nr > 0 && nr < E.KN.length),
      wk = E.KN.length
        ? E.KA.reduce((a, k) => (Math.abs(k.w.l ? k.w.d / k.w.l : k.w.p || 0) > Math.abs(a.w.l ? a.w.d / a.w.l : a.w.p || 0) ? k : a)).k
        : '';
    return { viel, wk, c: k => (viel ? (k === wk ? 'c2' : 'c0') : 'c' + (1 + E.KN.indexOf(k))) };
  };
  // Farbe eines Feldes nach dem Anteil an der Toleranz; ohne Toleranz nach 0,1 %
  const farbe = g => {
    const r = g.l ? g.d / g.l : g.p / 0.1,
      a = Math.abs(r);
    return a <= 0.25 ? 'd3' : r < 0 ? (a > 1 ? 'd0' : a > 0.6 ? 'd1' : 'd2') : a > 1 ? 'd6' : a > 0.6 ? 'd5' : 'd4';
  };
  const ziel = (x, y, t) => [{ k: 'c', x, y, r: 9, c: 'ink', ring: 1, ...(t ? { t } : {}) }];
  // hide: Kanäle, die nur in der Ansicht ausgeblendet werden. Die Messwerte und der Export bleiben unberührt (fin filtert nur die Zeichnung).
  function bild(art, E, w, h, en, X2, HL, hide) {
    const T = (a, b) => (en ? b : a),
      { viel, wk, c } = wfarbe(E),
      lp = s => {
        const l = grenz(s, E.o);
        return l && s ? (l / s) * 100 : null;
      },
      S = E.SW.filter(s => s > 0);
    const H = hide instanceof Set && hide.size ? hide : null,
      zeig = k => !H || !H.has(k);
    if (!S.length) return null;
    if (art === 'dicke') {
      const P = E.M.filter(m => m.p != null && zeig(m.k)),
        x0 = S[0],
        x1 = S[S.length - 1],
        mx =
          Math.max((med(S.map(s => lp(s) || 0)) || 0) * 1.25, ...P.map(m => Math.abs(m.p)), ...(X2 ? X2.D.map(d => Math.abs(d.a)) : [])) *
            1.15 || 0.1,
        a = achsen(w, h, { x0, x1, y0: -mx, y1: mx, xl: T('Soll in µm', 'Nominal in µm'), xt: sx(S, en) }),
        O = [];
      const n = 120,
        B = x1 > x0 ? [...Array(n + 1)].map((_, i) => x0 + ((x1 - x0) * i) / n) : [x0];
      if (lp(x0) && B.length > 1) {
        const q = s => Math.min(mx, lp(s)),
          o = B.map(s => [a.X(s), a.Y(q(s))]),
          u = B.map(s => [a.X(s), a.Y(-q(s))]);
        O.push(
          { k: 'p', p: [...o, ...u.slice().reverse()], c: 'band' },
          { k: 'l', p: o, c: 'ok', w: 1.2, da: 1 },
          { k: 'l', p: u, c: 'ok', w: 1.2, da: 1 }
        );
      } else if (lp(x0)) {
        const l = lp(x0);
        for (const y of [l, -l])
          O.push({
            k: 'l',
            p: [
              [a.L, a.Y(y)],
              [w - a.R, a.Y(y)]
            ],
            c: 'ok',
            w: 1.2,
            da: 1
          });
      }
      O.push(...a.O);
      if (X2) O.push({ k: 'l', p: X2.D.map(d => [a.X(d.s), a.Y(d.a)]), c: 'alt', w: 2, da: 1 });
      for (const k of [...E.KN.filter(zeig)].sort((p, q) => (viel ? (p === wk) - (q === wk) : 0)))
        O.push({
          k: 'l',
          p: E.G.filter(g => g.k === k && g.p != null).map(g => [a.X(g.s), a.Y(g.p)]),
          c: c(k),
          w: viel && k !== wk ? 1 : 2
        });
      if (viel && E.multi) O.push({ k: 'l', p: E.Z.filter(z => z.p != null).map(z => [a.X(z.s), a.Y(z.p)]), c: 'c1', w: 2.4 });
      for (const m of P)
        if (!viel || m.k === wk || m.aus)
          O.push({
            k: 'c',
            x: a.X(m.s),
            y: a.Y(m.p),
            r: m.aus ? 4.6 : 3.6,
            c: c(m.k),
            au: m.aus,
            t: m.k + '\nSoll ' + um(m.s) + ' µm\nIst ' + um(m.i) + ' µm\n' + sg(m.p, 3) + ' %'
          });
      if (HL && HL.p != null && HL.s >= x0 - 1e-6 && HL.s <= x1 + 1e-6) O.push(...ziel(a.X(HL.s), a.Y(HL.p), HL.t));
      return O;
    }
    if (art === 'alle') {
      // Dicke über alle Kanäle, dazu die Mittendicke und die Spanne vom kleinsten bis zum größten Kanal
      const P = E.ZA.filter(z => z.p != null && z.s > 0);
      if (E.KN.length < 2 || !P.length) return null;
      const x0 = P[0].s,
        x1 = P[P.length - 1].s,
        lt = z => (z.l && z.s ? (z.l / z.s) * 100 : 0),
        mx = Math.max((med(P.map(lt)) || 0) * 1.25, ...P.map(z => Math.max(Math.abs(z.lo), Math.abs(z.hi)))) * 1.15 || 0.1,
        a = achsen(w, h, { x0, x1, y0: -mx, y1: mx, xl: T('Soll in µm', 'Nominal in µm'), xt: sx(P.map(z => z.s), en) }),
        O = [],
        // Beide Werte im Hinweis: Mitte und alle Kanäle liegen im Diagramm oft übereinander
        ti = z =>
          T('Soll ', 'Nominal ') +
          um(z.s) +
          ' µm\n' +
          (E.multi ? T('Alle Kanäle ', 'All channels ') : T('Alle Kammern ', 'All chambers ')) +
          sg(z.p, 3) +
          ' %' +
          (z.mp != null ? T('\nMittendicke ', '\nCentre thickness ') + sg(z.mp, 3) + ' %' : ''),
        pk = (z, p, c, r, au) => ({ k: 'c', x: a.X(z.s), y: a.Y(p), r, c, au, t: ti(z) });
      if (P.length > 1)
        O.push({ k: 'p', p: [...P.map(z => [a.X(z.s), a.Y(z.hi)]), ...P.slice().reverse().map(z => [a.X(z.s), a.Y(z.lo)])], c: 'feld' });
      else O.push({ k: 'l', p: [[a.X(x0), a.Y(P[0].lo)], [a.X(x0), a.Y(P[0].hi)]], c: 'c0', w: 6 });
      O.push(...a.O);
      if (lt(P[0])) {
        const gl = P.every(z => Math.abs(lt(z) - lt(P[0])) < 1e-9),
          B = x1 > x0 && !gl ? [...Array(121)].map((_, i) => x0 + ((x1 - x0) * i) / 120) : [];
        for (const v of [1, -1])
          O.push({
            k: 'l',
            p: B.length ? B.map(s => [a.X(s), a.Y(v * Math.min(mx, lp(s)))]) : [[a.L, a.Y(v * lt(P[0]))], [w - a.R, a.Y(v * lt(P[0]))]],
            c: 'ok',
            w: 1.2,
            da: 1
          });
      }
      O.push({ k: 'l', p: P.map(z => [a.X(z.s), a.Y(z.p)]), c: 'c2', w: 3.2 });
      for (const z of P) O.push(pk(z, z.p, 'c2', 4.4, z.aus));
      if (E.multi) {
        const M = P.filter(z => z.mp != null);
        O.push({ k: 'l', p: M.map(z => [a.X(z.s), a.Y(z.mp)]), c: 'c1', w: 1.6, da: 1 });
        for (const z of M) O.push(pk(z, z.mp, 'c1', 2.2, false));
      }
      return O;
    }
    if (art === 'kanal') {
      if (E.KN.length < 2) return null;
      const P = E.G.filter(g => g.p != null && zeig(g.k)),
        n = Math.max(...P.map(g => g.kn)),
        x0 = Math.min(...P.map(g => g.kn)),
        l = med(S.map(s => lp(s) || 0)),
        mx = Math.max(l, ...P.map(g => Math.abs(g.p))) * 1.15 || 0.1,
        st = [1, 2, 4, 5, 8, 10, 16, 20, 25, 50, 100].find(q => (n - x0) / q <= (w > 500 ? 12 : 7)) || 200,
        xt = [];
      for (let i = x0; i <= n; i += st) xt.push([i, String(i)]);
      const a = achsen(w, h, {
          x0: x0 - 0.5,
          x1: n + 0.5,
          y0: -mx,
          y1: mx,
          xl: E.multi ? T('Kanal', 'Channel') : T('Kammer', 'Chamber'),
          xt
        }),
        O = [];
      if (E.multi) O.push({ k: 'r', x: a.X(E.mv - 0.5), y: a.T, w: a.X(E.mb + 0.5) - a.X(E.mv - 0.5), h: h - a.T - a.B, c: 'feld' });
      O.push(...a.O);
      const lk = E.o.art === 'b' ? null : l;
      if (lk)
        for (const y of [lk, -lk])
          O.push({
            k: 'l',
            p: [
              [a.L, a.Y(y)],
              [w - a.R, a.Y(y)]
            ],
            c: 'ok',
            w: 1.2,
            da: 1
          });
      S.forEach((s, i) => {
        const g = P.filter(x => x.s === s).sort((p, q) => p.kn - q.kn),
          r = 'r' + (S.length === 1 ? 4 : Math.round((i / (S.length - 1)) * 5));
        O.push({ k: 'l', p: g.map(x => [a.X(x.kn), a.Y(x.p)]), c: r, w: 1.6 });
        if (n - x0 < 70)
          for (const x of g)
            O.push({
              k: 'c',
              x: a.X(x.kn),
              y: a.Y(x.p),
              r: x.aus ? 4 : 2.8,
              c: r,
              au: !!x.aus,
              t: x.k + '\nSoll ' + um(s) + ' µm\nMittel ' + um(x.m) + ' µm\n' + sg(x.p, 3) + ' %'
            });
        else
          for (const x of g)
            if (x.aus)
              O.push({
                k: 'c',
                x: a.X(x.kn),
                y: a.Y(x.p),
                r: 3.4,
                c: r,
                au: true,
                t: x.k + '\nSoll ' + um(s) + ' µm\n' + sg(x.p, 3) + ' %'
              });
      });
      if (HL && HL.kn != null)
        for (const x of P)
          if (x.kn === HL.kn && (HL.s == null || x.s === HL.s))
            O.push(...ziel(a.X(x.kn), a.Y(x.p), x.k + '\nSoll ' + um(x.s) + ' µm\nMittel ' + um(x.m) + ' µm\n' + sg(x.p, 3) + ' %'));
      return O;
    }
    // Farbtafel: eine Spalte je Kanal, eine Zeile je Dicke
    if (art === 'farbe') {
      if (E.KN.length < 7 || S.length < 2) return null;
      const L = 58,
        R = 16,
        T0 = 12,
        B0 = 40,
        P = E.G.filter(g => g.p != null && g.s > 0 && zeig(g.k)),
        n0 = Math.min(...P.map(g => g.kn)),
        n1 = Math.max(...P.map(g => g.kn)),
        cw = (w - L - R) / (n1 - n0 + 1),
        ch = (h - T0 - B0) / S.length,
        lu = cw > 5 ? 1 : cw > 3 ? 0.5 : 0,
        O = [];
      S.forEach((s, i) => {
        const y = h - B0 - (i + 1) * ch;
        O.push({ k: 't', x: L - 8, y: y + ch / 2 + 4, s: sx([s], en)[0][1], an: 'e', c: 'mut' });
        for (const g of P)
          if (g.s === s)
            O.push({
              k: 'r',
              x: L + (g.kn - n0) * cw,
              y,
              w: cw - lu,
              h: ch - 1,
              c: farbe(g),
              t:
                g.k +
                '\nSoll ' +
                um(s) +
                ' µm\nMittel ' +
                um(g.m) +
                ' µm\n' +
                sg(g.p, 3) +
                ' %' +
                (g.l ? '\n' + f((Math.abs(g.d) / g.l) * 100, 0) + ' % der Toleranz' : '')
            });
      });
      for (const g of P)
        if (g.aus)
          O.push({
            k: 'c',
            x: L + (g.kn - n0) * cw + (cw - lu) / 2,
            y: h - B0 - (S.indexOf(g.s) + 0.5) * ch,
            r: Math.max(1.6, Math.min(4, cw * 0.3)),
            c: 'ink',
            au: true,
            fest: 1
          });
      const st = [1, 2, 4, 5, 8, 10, 16, 20, 25, 50, 100].find(q => (n1 - n0) / q <= (w > 500 ? 12 : 7)) || 200;
      for (let k = n0; k <= n1; k += st) O.push({ k: 't', x: L + (k - n0 + 0.5) * cw, y: h - B0 + 18, s: String(k), an: 'm', c: 'mut' });
      O.push({
        k: 't',
        x: w - R,
        y: h - 4,
        s: E.multi
          ? T('Kanal, nach oben Soll in µm', 'Channel, upwards nominal in µm')
          : T('Kammer, nach oben Soll in µm', 'Chamber, upwards nominal in µm'),
        an: 'e',
        c: 'mut'
      });
      if (HL && HL.kn != null)
        for (const g of P)
          if (g.kn === HL.kn && (HL.s == null || g.s === HL.s))
            O.push(...ziel(L + (g.kn - n0) * cw + (cw - lu) / 2, h - B0 - (S.indexOf(g.s) + 0.5) * ch));
      return O;
    }
    if (art === 'folge') {
      const gm = new Map(E.G.map(g => [g.k + '|' + g.s, g])),
        P = E.M.filter(m => m.p != null && zeig(m.k))
          .map(m => {
            const g = gm.get(m.k + '|' + +m.s.toFixed(4));
            return { m, g, y: m.p - g.p };
          })
          .filter(q => q.g.n > 1);
      if (P.length < 4) return null;
      const l = med(S.map(s => lp(s) || 0)),
        mx = Math.max(l, ...P.map(q => Math.abs(q.y))) * 1.15 || 0.1,
        zt = E.mitT && E.t1 > E.t0,
        U = o => new Date(E.t0 + o * (E.t1 - E.t0)).toISOString().slice(11, 16),
        nz = Math.max(...E.M.map(m => m.j)) + 1,
        xt = [0, 0.25, 0.5, 0.75, 1].map(o => [o, zt ? U(o) : String(Math.round(o * (nz - 1)) + 1)]),
        a = achsen(w, h, {
          x0: 0,
          x1: 1,
          y0: -mx,
          y1: mx,
          xl: zt ? T('Uhrzeit', 'Time') : T('Reihenfolge der Messung', 'Order of measurement'),
          xt
        }),
        O = [...a.O];
      if (P.length < 1500)
        for (const q of P)
          O.push({
            k: 'c',
            x: a.X(q.m.o),
            y: a.Y(q.y),
            r: q.m.out ? 4.6 : viel ? 2 : 3.4,
            c: c(q.m.k),
            au: !!q.m.out,
            t:
              q.m.k +
              '\nSoll ' +
              um(q.m.s) +
              ' µm\n' +
              (q.m.t ? new Date(q.m.t).toISOString().slice(11, 19) + '\n' : q.m.n + '. Messung\n') +
              sg(q.y, 3) +
              ' % zum Mittel'
          });
      if (E.drift)
        O.push({
          k: 'l',
          p: [
            [a.X(0), a.Y(-E.drift.b / 2)],
            [a.X(1), a.Y(E.drift.b / 2)]
          ],
          c: 'ink',
          w: 2.2
        });
      return O;
    }
    if (art === 'linear') {
      const L = E.KA.filter(k => k.l && k.l.nl != null && zeig(k.k));
      if (!L.length || S.length < 3) return null;
      const g = L.flatMap(k => E.G.filter(x => x.k === k.k).map(x => ({ x, k, y: x.m - k.l.a - k.l.b * x.s }))),
        mx = Math.max(...g.map(q => Math.abs(q.y))) * 1.2 || 0.1,
        a = achsen(w, h, { x0: S[0], x1: S[S.length - 1], y0: -mx, y1: mx, xl: T('Soll in µm', 'Nominal in µm'), xt: sx(S, en) }),
        O = [...a.O];
      for (const k of [...L].sort((p, q) => (viel ? (p.k === wk) - (q.k === wk) : 0))) {
        const q = g.filter(y => y.k === k);
        O.push({ k: 'l', p: q.map(y => [a.X(y.x.s), a.Y(y.y)]), c: c(k.k), w: viel && k.k !== wk ? 1 : 2 });
        if (!viel || k.k === wk)
          for (const y of q)
            O.push({
              k: 'c',
              x: a.X(y.x.s),
              y: a.Y(y.y),
              r: 3.6,
              c: c(k.k),
              t: k.k + '\nSoll ' + um(y.x.s) + ' µm\n' + sg(y.y, 2) + ' µm zur Geraden'
            });
      }
      return O;
    }
    // Diagramme für die interne Auswertung: je Fehlerart eines
    const flach = (a, y, c, da) => ({
      k: 'l',
      p: [
        [a.L, a.Y(y)],
        [w - a.R, a.Y(y)]
      ],
      c,
      w: da ? 1.2 : 2.2,
      da
    });
    if (art === 'null' || art === 'versatz') {
      const um_ = art === 'null',
        Z = E.Z.filter(z => z.p != null && z.s > 0),
        W = z => (um_ ? z.d : z.p);
      if (Z.length < 2) return null;
      const v = med(Z.map(W)),
        l = um_ ? Z[0].l || 0 : med(S.map(s => lp(s) || 0)),
        mx = Math.max(l, ...Z.map(z => Math.abs(W(z)))) * 1.15 || 0.1,
        a = achsen(w, h, { x0: S[0], x1: S[S.length - 1], y0: -mx, y1: mx, xl: T('Soll in µm', 'Nominal in µm'), xt: sx(S, en) }),
        O = [...a.O];
      if (l && !um_) O.push(flach(a, l, 'ok', 1), flach(a, -l, 'ok', 1));
      O.push({ ...flach(a, v, 'c2'), da: 1, w: 1.6 }, { k: 'l', p: Z.map(z => [a.X(z.s), a.Y(W(z))]), c: 'c1', w: 2 });
      for (const z of Z)
        O.push({ k: 'c', x: a.X(z.s), y: a.Y(W(z)), r: 3.8, c: 'c1', au: z.aus, t: 'Soll ' + um(z.s) + ' µm\n' + (um_ ? sg(z.d, 2) + ' µm' : sg(z.p, 3) + ' %') });
      return O;
    }
    if (art === 'ausr') {
      const P = E.G.filter(g => g.n > 1 && g.s > 0 && g.l && zeig(g.k)).flatMap(g => {
        const q = med(g.L.map(m => m.i));
        return g.L.map(m => ({ m, y: ((m.i - q) / g.s) * 100 }));
      });
      if (P.length < 4) return null;
      const l = med(S.map(s => lp(s) || 0)),
        mx = Math.max(l, ...P.map(q => Math.abs(q.y))) * 1.15 || 0.1,
        a = achsen(w, h, { x0: S[0], x1: S[S.length - 1], y0: -mx, y1: mx, xl: T('Soll in µm', 'Nominal in µm'), xt: sx(S, en) }),
        O = [...a.O];
      if (l) O.push(flach(a, l, 'ok', 1), flach(a, -l, 'ok', 1));
      for (const q of P.length > 1500 ? P.filter(q => q.m.out || Math.abs(q.y) > l / 2) : P)
        O.push({ k: 'c', x: a.X(q.m.s), y: a.Y(q.y), r: q.m.out ? 5 : viel ? 2.2 : 3.4, c: c(q.m.k), au: !!q.m.out, t: q.m.k + '\nSoll ' + um(q.m.s) + ' µm\n' + sg(q.y, 3) + ' % zur Mitte' });
      return O;
    }
    if (art === 'streu') {
      const L = E.KN.filter(zeig)
        .map(k => {
          const g = E.G.filter(x => x.k === k && x.sd != null && x.s > 0),
            n = g.reduce((s, x) => s + x.n - 1, 0);
          return n ? { k, kn: E.N.get(k), v: Math.sqrt(g.reduce((s, x) => s + ((x.sd / x.s) * 100) ** 2 * (x.n - 1), 0) / n) } : null;
        })
        .filter(Boolean);
      if (!L.length) return null;
      const l = (med(S.map(s => lp(s) || 0)) || 0) / 2,
        x0 = Math.min(...L.map(q => q.kn)),
        x1 = Math.max(...L.map(q => q.kn)),
        st = [1, 2, 4, 5, 8, 10, 16, 20, 25, 50, 100].find(q => (x1 - x0) / q <= (w > 500 ? 12 : 7)) || 200,
        xt = [];
      for (let i = x0; i <= x1; i += st) xt.push([i, String(i)]);
      const a = achsen(w, h, { x0: x0 - 0.6, x1: x1 + 0.6, y0: 0, y1: Math.max(l, ...L.map(q => q.v)) * 1.2 || 0.1, xl: T('Kanal', 'Channel'), xt }),
        O = [...a.O],
        bw = Math.min(46, (a.X(x0 + 1) - a.X(x0)) * 0.7);
      for (const q of L) O.push({ k: 'r', x: a.X(q.kn) - bw / 2, y: a.Y(q.v), w: bw, h: Math.max(0.6, a.Y(0) - a.Y(q.v)), c: l && q.v > l ? 'c2' : 'c1', t: q.k + '\nStreuung ' + f(q.v, 3) + ' %' });
      if (l) O.push(flach(a, l, 'ok', 1));
      return O;
    }
    // Fehler der Bleche und Schmutz zwischen ihnen wachsen mit der Zahl der Bleche im Stapel
    if (art === 'stapel') {
      const P = E.Z.filter(z => z.s > 0)
        .map(z => ({ z, p: window.IMSAna.imPlan(E.o.plan, z.s, Math.max(0.05, z.s * 1e-3)) }))
        .filter(q => q.p && q.p.b && q.p.b.length);
      if (P.length < 3) return null;
      const n = Math.max(...P.map(q => q.p.b.length)),
        mx = Math.max(...P.map(q => Math.abs(q.z.p)), med(S.map(s => lp(s) || 0)) || 0) * 1.15 || 0.1,
        l = med(S.map(s => lp(s) || 0)),
        a = achsen(w, h, { x0: 0.5, x1: n + 0.5, y0: -mx, y1: mx, xl: T('Zahl der Bleche im Stapel', 'Number of plates in the stack'), xt: [...Array(n)].map((_, i) => [i + 1, String(i + 1)]) }),
        O = [...a.O];
      if (l) O.push(flach(a, l, 'ok', 1), flach(a, -l, 'ok', 1));
      for (const q of P) O.push({ k: 'c', x: a.X(q.p.b.length), y: a.Y(q.z.p), r: 4, c: 'c1', au: q.z.aus, t: us(q.z.s) + ' µm\n' + q.p.b.length + (q.p.b.length === 1 ? ' Blech' : ' Bleche') + '\n' + sg(q.z.p, 3) + ' %' });
      return O;
    }
    return null;
  }
  function bildSys(L, w, h, en) {
    const P = L.map(x => x.E.Z.filter(z => z.p != null && z.s > 0)),
      S = [...new Set(P.flat().map(z => z.s))].sort((a, b) => a - b);
    if (!S.length) return null;
    const mx = Math.max(med(P.flat().map(z => (z.l ? (z.l / z.s) * 100 : 0))), ...P.flat().map(z => Math.abs(z.p))) * 1.15 || 0.1,
      a = achsen(w, h, { x0: S[0], x1: S[S.length - 1], y0: -mx, y1: mx, xl: en ? 'Nominal in µm' : 'Soll in µm', xt: sx(S, en) }),
      O = [...a.O];
    P.forEach((z, i) => {
      const c = 's' + (i % 6);
      O.push({ k: 'l', p: z.map(q => [a.X(q.s), a.Y(q.p)]), c, w: 2 });
      for (const q of z)
        O.push({
          k: 'c',
          x: a.X(q.s),
          y: a.Y(q.p),
          r: q.aus ? 4.6 : 3.6,
          c,
          au: q.aus,
          t: L[i].n + '\nSoll ' + um(q.s) + ' µm\n' + sg(q.p, 3) + ' %'
        });
    });
    return O;
  }
  const svg = (O, w, h, l) => {
    if (!O) return '';
    const n = v => +v.toFixed(1),
      V = c => `var(--mw-${c})`;
    return `<svg viewBox="0 0 ${w} ${h}" class="mwd" role="img" aria-label="${esc(l)}">${O.map(o => (o.k === 'r' ? `<rect x="${n(o.x)}" y="${n(o.y)}" width="${n(o.w)}" height="${n(o.h)}"${o.t ? ` class="pk fe" data-t="${esc(o.t)}"` : ''} style="fill:${V(o.c)}"/>` : o.k === 'p' ? `<path d="M${o.p.map(p => n(p[0]) + ' ' + n(p[1])).join('L')}Z" style="fill:${V(o.c)}"/>` : o.k === 'l' ? (o.p.length > 1 ? `<path d="M${o.p.map(p => n(p[0]) + ' ' + n(p[1])).join('L')}" style="stroke:${V(o.c)};stroke-width:${o.w}${o.da ? ';stroke-dasharray:5 4' : ''}"/>` : '') : o.k === 'c' ? `<circle cx="${n(o.x)}" cy="${n(o.y)}" r="${o.r}" class="${o.fest ? 'fest' : 'pk'}${o.au ? ' au' : ''}${o.ring ? ' ziel' : ''}" style="fill:${o.ring ? 'none' : V(o.c)}"${o.t ? ` data-t="${esc(o.t)}"` : ''}/>` : `<text x="${n(o.x)}" y="${n(o.y)}" text-anchor="${{ e: 'end', m: 'middle', s: 'start' }[o.an]}">${esc(o.s)}</text>`)).join('')}</svg>`;
  };
  // Dasselbe Diagramm als Bild für den Bericht, mit Legende
  const HX = {
    ink: '#0c2233',
    mut: '#536a7d',
    line: '#dbe4ec',
    ok: '#137a50',
    band: '#e8f4ee',
    feld: '#e6f0fa',
    c0: '#9fbdd4',
    c1: '#0a65ab',
    c2: '#d9730d',
    c3: '#0f8a7a',
    alt: '#8a5a00',
    r0: '#a9cbe8',
    r1: '#7fb0da',
    r2: '#4f93c9',
    r3: '#2377b4',
    r4: '#0a5a98',
    r5: '#06365f',
    s0: '#0a65ab',
    s1: '#d9730d',
    s2: '#0f8a7a',
    s3: '#7a3fb0',
    s4: '#b0326e',
    s5: '#5b7f00',
    au: '#b9301a',
    d0: '#0a4f9e',
    d1: '#5b94c9',
    d2: '#b3cfe6',
    d3: '#e3e8ec',
    d4: '#f4d2ab',
    d5: '#e39a4b',
    d6: '#b35400'
  };
  function raster(O, w, h, L, tt) {
    const z = 2,
      c = document.createElement('canvas'),
      g = c.getContext('2d'),
      F = '13px Arial,Helvetica,sans-serif';
    g.font = F;
    const P = [];
    let x = 10,
      r = 0;
    for (const [k, t] of L) {
      const b = g.measureText(t).width + 30;
      if (x + b > w && x > 10) {
        x = 10;
        r++;
      }
      P.push([k, t, x, r]);
      x += b;
    }
    const K = 30,
      H = K + h + 14 + (r + 1) * 20;
    c.width = w * z;
    c.height = H * z;
    g.scale(z, z);
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, H);
    g.fillStyle = HX.ink;
    g.font = 'bold 15px Arial,Helvetica,sans-serif';
    g.fillText(tt || '', 8, 18);
    g.translate(0, K);
    g.font = F;
    for (const o of O) {
      const f = HX[o.c] || HX.ink;
      if (o.k === 'r') {
        g.fillStyle = f;
        g.fillRect(o.x, o.y, o.w, o.h);
      } else if (o.k === 't') {
        g.fillStyle = HX.mut;
        g.textAlign = { e: 'right', m: 'center', s: 'left' }[o.an];
        g.fillText(o.s, o.x, o.y);
      } else if (o.k === 'c') {
        g.fillStyle = o.au ? HX.au : f;
        g.beginPath();
        g.arc(o.x, o.y, o.r, 0, 7);
        g.fill();
      } else if (o.p.length) {
        g.beginPath();
        o.p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
        if (o.k === 'p') {
          g.fillStyle = f;
          g.fill();
        } else {
          g.strokeStyle = f;
          g.lineWidth = o.w;
          g.setLineDash(o.da ? [5, 4] : []);
          g.stroke();
          g.setLineDash([]);
        }
      }
    }
    g.textAlign = 'left';
    for (const [k, t, a, q] of P) {
      const y = h + 18 + q * 20;
      g.fillStyle = HX[k] || HX.ink;
      g.beginPath();
      g.arc(a + 6, y - 4, 4.5, 0, 7);
      g.fill();
      g.fillStyle = HX.mut;
      g.fillText(t, a + 16, y);
    }
    return new Promise(k => c.toBlob(async b => k({ bytes: new Uint8Array(await b.arrayBuffer()), w, h: H }), 'image/jpeg', 0.92));
  }
  function legende(art, E, en) {
    const { viel, wk } = wfarbe(E),
      T = (a, b) => (en ? b : a),
      kn = k => (en ? k.replace(/^Kanal /, 'Channel ').replace(/^Messkanal$/, 'Measuring channel') : k),
      S = E.SW.filter(s => s > 0);
    if (art === 'farbe')
      return [
        ['d0', T('zu dünn, außerhalb', 'too thin, outside')],
        ['d1', T('zu dünn, nahe der Grenze', 'too thin, near the limit')],
        ['d3', T('nahe am Soll', 'near nominal')],
        ['d5', T('zu dick, nahe der Grenze', 'too thick, near the limit')],
        ['d6', T('zu dick, außerhalb', 'too thick, outside')],
        ...(E.aus ? [['au', T('mindestens eine Messung außerhalb', 'at least one reading outside')]] : [])
      ];
    if (art === 'alle')
      return [
        ['c2', E.multi ? T('Mittel aller ', 'Mean of all ') + E.KN.length + T(' Kanäle', ' channels') : T('Mittel aller Kammern', 'Mean of all chambers')],
        ...(E.multi ? [['c1', T('Mittendicke, Kanal ', 'Centre thickness, channels ') + E.mv + T(' bis ', ' to ') + E.mb]] : []),
        ['feld', E.multi ? T('kleinster bis größter Kanal', 'lowest to highest channel') : T('kleinste bis größte Kammer', 'lowest to highest chamber')],
        ['ok', T('Toleranz', 'Tolerance')],
        ...(E.ZA.some(z => z.aus) ? [['au', T('Mittel außerhalb', 'mean outside')]] : [])
      ];
    if (art === 'kanal')
      return S.map((s, i) => ['r' + (S.length === 1 ? 4 : Math.round((i / (S.length - 1)) * 5)), sx([s], en)[0][1] + ' µm']).concat(
        E.multi ? [['feld', T('Mitte', 'Centre')]] : []
      );
    if (/^(null|versatz)$/.test(art)) return [['c1', E.KN.length > 1 ? (E.multi ? T('Mittendicke', 'Centre thickness') : T('Mittel aller Kammern', 'Mean of all chambers')) : kn(E.KN[0])], ['c2', T('gemeinsamer Anteil', 'common part')]];
    if (art === 'streu') return [['c1', T('Streuung bei Wiederholung', 'Scatter on repetition')], ['ok', T('halbe Toleranz', 'half the tolerance')]];
    if (art === 'stapel') return [['c1', T('je Stapel', 'per stack')], ['ok', T('Toleranz', 'Tolerance')]];
    const L = viel
      ? [
          ['c0', T('alle ', 'all ') + E.KN.length + T(' Kanäle', ' channels')],
          ['c2', kn(wk) + T(' (größte Abweichung)', ' (largest deviation)')]
        ]
      : E.KN.map((k, i) => ['c' + (i + 1), kn(k)]);
    if (art === 'dicke' && viel && E.multi) L.push(['c1', T('Mittendicke', 'Centre thickness')]);
    if (art === 'dicke' && E.aus) L.push(['au', T('außerhalb', 'outside')]);
    if (art === 'ausr' && E.M.some(m => m.out)) L.push(['au', T('Ausreißer', 'outlier')]);
    if (art === 'folge' && E.drift) L.push(['ink', 'Trend']);
    return L;
  }

  // ---------- Excel mit Formeln und Diagrammen ----------
  const CL = n => {
    let s = '';
    while (n) {
      const r = (n - 1) % 26;
      s = String.fromCharCode(65 + r) + s;
      n = (n - 1 - r) / 26;
    }
    return s;
  };
  const xl = (E, o) => {
    const c = (v, s, q) => (q ? { v, s, f: q } : { v, s }),
      hd = L =>
        L.map(x =>
          c(
            x,
            /\((mm|µm|%|mV)\)|^\d.* µm$|^(Wiederholung|Messungen|Außerhalb|Steigung|R²|Nr\.|Zeile|Kanal Nr\.|BS .*)$/.test(x) ? 'hr' : 'h'
          )
        ),
      z = (v, n, r, q) => (v == null || !isFinite(v) ? '' : c(+v.toFixed(n), (r ? 'r' : 'm') + n, q)),
      // Dicke in µm: gezeigt werden 2 Stellen, gespeichert 6. So rechnen die Formeln mit dem vollen Wert
      di = (v, q) => (v == null || !isFinite(v) ? '' : c(+v.toFixed(6), 'm2', q)),
      u = urteil(E),
      B = [],
      mi = E.o.art === 'b' && E.o.mi > 0 ? E.o.mi : '',
      mx = E.o.art === 'b' && E.o.mx > 0 ? E.o.mx : '',
      name = {};
    const b = E.M.some(m => m.b),
      zt = E.M.some(m => m.t != null),
      R1 = [
        [c('Messwerttabelle', 'titel')],
        [],
        ...o.kopf.filter(x => x[1]).map(([a, b]) => [c(a, 'b'), b]),
        [c('Messsystem', 'b'), o.sys || ''],
        [c('Zweck', 'b'), E.o.zw === 'ibn' ? 'IBN, ganze Messkurve' : E.o.zw === 'wart' ? 'Kalibrierprüfung' : ''],
        [c('Gemessen', 'b'), E.SW.length ? um(E.SW[0]) + ' bis ' + um(E.SW[E.SW.length - 1]) + ' µm' : '']
      ];
    if (E.o.bis > E.o.von) R1.push([c('Messbereich der Anlage', 'b'), us(E.o.von) + ' bis ' + us(E.o.bis) + ' µm']);
    R1.push([c('Toleranz ± %', 'b'), z(E.tol, 2)]);
    name.t = "'Übersicht'!$B$" + R1.length;
    R1.push([c('Mindestens erlaubt ± µm', 'b'), mi === '' ? '' : z(mi, 2)]);
    name.mi = "'Übersicht'!$B$" + R1.length;
    R1.push([c('Höchstens erlaubt ± µm', 'b'), mx === '' ? '' : z(mx, 2)]);
    name.mx = "'Übersicht'!$B$" + R1.length;
    const LF = s => `MAX(${name.mi},IF(${name.mx}="",ABS(${s})*${name.t}/100,MIN(${name.mx},ABS(${s})*${name.t}/100)))`,
      nM = E.M.length + 1,
      SP = { s: 'E', i: b ? 'H' : 'G' };
    const cI = b ? 8 : 7,
      cd = CL(cI + 1),
      cp = CL(cI + 2),
      cl = CL(cI + 3),
      cs = CL(cI + 4),
      nE = "'Einzelmessungen'!",
      rg = q => `${nE}$${q}$2:$${q}$${nM}`;
    R1.push(
      [],
      [c('Ergebnis', 'b'), c(u[1], E.aus ? 'rot' : 'b')],
      [c('Messungen', 'b'), c(E.M.length, 'l', `COUNT(${rg(CL(cI))})`)],
      [c('Außerhalb', 'b'), c(E.aus, 'l', `COUNTIF(${rg(cs)},"außerhalb")`)],
      [
        c('Größte Abweichung', 'b'),
        E.w ? (E.w.p == null ? sg(E.w.d, 2) + ' µm' : sg(E.w.p, 3) + ' %') + ', ' + E.w.k + ', Soll ' + um(E.w.s) + ' µm' : ''
      ]
    );
    if (E.P.length) R1.push([], [c('Auffällig', 'b')], ...E.P.map(p => [c('', 'b'), p.t + '. ' + p.w]));
    R1.push(
      [],
      hd([
        E.multi ? 'Mittendicke, Soll (µm)' : 'Dicke, Soll (µm)',
        'Mittel (µm)',
        'Abweichung (µm)',
        'Abweichung (%)',
        'Toleranz (µm)',
        'Kleinster Kanal (%)',
        'Größter Kanal (%)',
        ...(E.multi ? ['Alle Kanäle, Mittel (µm)', 'Alle Kanäle, Abweichung (%)', 'Mitte minus alle (%)'] : [])
      ])
    );
    const z0 = R1.length + 1;
    E.Z.forEach(q => R1.push([di(q.s), di(q.m), z(q.d, 2, q.aus), z(q.p, 3, q.aus), z(q.l, 2), z(q.lo, 3), z(q.hi, 3), ...(E.multi ? (a => [di(a.m), z(a.p, 3, a.aus), z(a.u, 3)])(E.ZA.find(a => a.s === q.s)) : [])]));
    const z1 = R1.length,
      hatT = E.KA.some(k => k.bt != null);
    R1.push(
      [],
      hd([
        'Kanal',
        'Messungen',
        'Außerhalb',
        'Größte Abweichung (%)',
        'Linearitätsfehler (%)',
        'Steigung',
        'Nullpunkt (µm)',
        'R²',
        'Versatz (%)',
        'Korrekturwert',
        ...(hatT ? ['BS Total alt', 'BS Total neu (Vorschlag)', 'BS Customer alt', 'BS Customer neu (Vorschlag)'] : ['BS alt', 'BS neu (Vorschlag)']),
        'Fazit'
      ]),
      ...E.KA.map(k => [
        k.k,
        c(k.n, 'lr'),
        c(k.aus, 'lr'),
        z(k.w.p, 3, k.aus),
        z(k.l && k.l.nlp, 3),
        z(k.l && k.l.b, 6),
        z(k.l && k.l.a, 3),
        z(k.l && k.l.r2, 8),
        z(k.mi, 3),
        k.kor == null ? 'bleibt' : z(k.kor, 6),
        ...(hatT ? [z(k.bt, 6), k.btn == null ? 'bleibt' : z(k.btn, 6)] : []),
        z(k.alt, 6),
        k.neu == null ? 'bleibt' : z(k.neu, 6),
        k.z
      ]),
      [],
      [c('Linearitätsfehler: größter Abstand der Mittelwerte zur Ausgleichsgeraden, bezogen auf den größten Sollwert.', 'gr')]
    );
    const R2 = [
      hd([
        'Nr.',
        'Datei',
        'Zeile',
        'Kanal',
        'Soll (µm)',
        ...(b ? ['Bleche'] : []),
        'Wiederholung',
        'Ist (µm)',
        'Abweichung (µm)',
        'Abweichung (%)',
        'Toleranz (µm)',
        'Status',
        ...(zt ? ['Datum und Uhrzeit'] : []),
        ...(E.ims ? ['Std. Dev. (µm)', 'Max-Min (%)', 'MM (mV)'] : [])
      ]),
      ...E.M.map((m, i) => {
        const r = i + 2,
          s = 'E' + r,
          I = CL(cI) + r;
        return [
          c(i + 1, 'lr'),
          m.q,
          c(m.z, 'lr'),
          m.k,
          di(m.s),
          ...(b ? [m.b] : []),
          c(m.n, 'lr'),
          di(m.i),
          z(m.d, 2, m.aus, `${I}-${s}`),
          m.p == null ? '' : z(m.p, 3, m.aus, `(${I}-${s})/${s}*100`),
          m.l == null ? '' : z(m.l, 3, 0, LF(s)),
          m.l == null
            ? 'nicht bewertet'
            : c(m.aus ? 'außerhalb' : 'in Toleranz', m.aus ? 'rot' : '', `IF(ABS(${cd}${r})>${cl}${r}+0.000001,"außerhalb","in Toleranz")`),
          ...(zt
            ? [
                m.t == null
                  ? ''
                  : new Date(m.t)
                      .toISOString()
                      .slice(0, 19)
                      .replace('T', ' ')
                      .replace(/^(\d+)-(\d+)-(\d+)/, '$3.$2.$1')
              ]
            : []),
          ...(E.ims ? [z(m.sd, 3), z(m.mm, 4), z(m.mv, 2)] : [])
        ];
      })
    ];
    const R3 = [
      hd([
        'Soll (µm)',
        'Kanal',
        'Messungen',
        'Mittelwert (µm)',
        'Abweichung (µm)',
        'Abweichung (%)',
        'Streuung s (µm)',
        'Kleinster Wert (µm)',
        'Größter Wert (µm)',
        'Größte Einzelabweichung (%)',
        'Außerhalb'
      ]),
      ...E.G.map((g, i) => {
        const r = i + 2;
        return [
          di(g.s),
          g.k,
          c(g.n, 'lr', `COUNTIFS(${rg('D')},B${r},${rg('E')},A${r})`),
          di(g.m, `AVERAGEIFS(${rg(CL(cI))},${rg('D')},B${r},${rg('E')},A${r})`),
          z(g.d, 2, 0, `D${r}-A${r}`),
          g.p == null ? '' : z(g.p, 3, 0, `(D${r}-A${r})/A${r}*100`),
          z(g.sd, 3),
          di(g.mi),
          di(g.ma),
          z(g.mx, 3, g.aus),
          c(g.aus, 'lr', `COUNTIFS(${rg('D')},B${r},${rg('E')},A${r},${rg(cs)},"außerhalb")`)
        ];
      })
    ];
    // Kreuztabelle: Kanal nach unten, Dicke nach rechts
    const D = E.SW.filter(s => s > 0),
      gm = new Map(E.G.map(g => [g.k + '|' + g.s, g])),
      R4 = [
        hd(['Kanal', 'Kanal Nr.', ...D.map(s => us(s) + ' µm')]),
        ...E.KN.map(k => [
          k,
          c(E.N.get(k), 'lr'),
          ...D.map(s => {
            const g = gm.get(k + '|' + s);
            return g ? z(g.p, 3, g.aus) : '';
          })
        ])
      ];
    const ch = [];
    if (z1 - z0 >= 1)
      ch.push({
        t: E.multi ? 'Mittendicke: Abweichung in %' : 'Dicke: Abweichung in %',
        x: "'Übersicht'!$A$" + z0 + ':$A$' + z1,
        xv: E.Z.map(q => q.s),
        xl: 'Soll in µm',
        S: [
          ['D', E.multi ? 'Mittendicke' : 'Dicke', 'p'],
          ['F', 'Kleinster Kanal', 'lo'],
          ['G', 'Größter Kanal', 'hi'],
          ['I', 'Alle Kanäle', 'ap']
        ]
          .slice(0, E.multi ? 4 : E.KN.length > 1 ? 3 : 1)
          .map(([q, n, k]) => ({ n, r: `'Übersicht'!$${q}$${z0}:$${q}$${z1}`, v: E.Z.map(y => (k === 'ap' ? E.ZA.find(a => a.s === y.s).p : y[k])) })),
        at: [13, 1]
      });
    B.push(
      [
        'Übersicht',
        {
          R: R1,
          W: [
            [1, 1, 28],
            [2, 2, 30],
            [3, 16, 25]
          ],
          quer: true,
          ch
        }
      ],
      [
        'Einzelmessungen',
        {
          R: R2,
          W: [
            [1, 1, 9],
            [2, 2, 26],
            [3, 3, 9],
            [4, 4, 18],
            [5, 17, 19]
          ],
          fix: [0, 1],
          filter: 'A1:' + CL(R2[0].length) + R2.length,
          quer: true
        }
      ],
      [
        'Je Dicke und Kanal',
        {
          R: R3,
          W: [
            [1, 1, 12],
            [2, 2, 18],
            [3, 11, 24]
          ],
          fix: [0, 1],
          filter: 'A1:K' + R3.length,
          quer: true
        }
      ]
    );
    if (E.KN.length > 1)
      B.push([
        'Abweichung je Kanal',
        {
          R: R4,
          W: [
            [1, 1, 16],
            [2, 2, 10],
            [3, 2 + D.length, 13]
          ],
          fix: [2, 1],
          quer: true,
          ch: [
            {
              t: 'Abweichung je Kanal in %',
              x: `'Abweichung je Kanal'!$B$2:$B$${E.KN.length + 1}`,
              xv: E.KN.map(k => E.N.get(k)),
              xl: 'Kanal',
              S: D.map((s, i) => ({
                n: us(s) + ' µm',
                r: `'Abweichung je Kanal'!$${CL(i + 3)}$2:$${CL(i + 3)}$${E.KN.length + 1}`,
                v: E.KN.map(k => (gm.get(k + '|' + s) || {}).p)
              })),
              at: [D.length + 3, 1]
            }
          ]
        }
      ]);
    if (o.vor) {
      const B0 = o.vor,
        d = abgl(E, B0),
        K = new Map(B0.KA.map(k => [k.kn, k])),
        R = [
          [c('Vor und nach dem Abgleich', 'titel')],
          [],
          hd(['', 'Vorher', 'Nachher']),
          [c('Messungen', 'b'), c(d.an, 'lr'), c(d.nn, 'lr')],
          [c('Außerhalb der Toleranz', 'b'), c(d.aa, 'lr'), c(d.na, 'lr')],
          [c('Größte Abweichung (%)', 'b'), z(d.a.p, 3, d.aa), z(d.n.p, 3, d.na)],
          [],
          hd(['Soll (µm)', 'Vorher (%)', 'Nachher (%)', 'Änderung (%)', 'Toleranz (µm)']),
          ...d.V.D.map((q, i) => {
            const r = 9 + i;
            return [
              di(q.s),
              z(q.a, 3, q.l && Math.abs((q.a * q.s) / 100) > q.l + 1e-6),
              z(q.n, 3, q.l && Math.abs((q.n * q.s) / 100) > q.l + 1e-6),
              z(q.df, 3, 0, `C${r}-B${r}`),
              z(q.l, 2)
            ];
          })
        ];
      if (E.KN.length > 1)
        R.push(
          [],
          hd(['Kanal', 'Vorher, größte Abweichung (%)', 'Nachher, größte Abweichung (%)']),
          ...E.KA.filter(k => K.has(k.kn)).map(k => {
            const a = K.get(k.kn);
            return [k.k, z(a.w.p, 3, a.aus), z(k.w.p, 3, k.aus)];
          })
        );
      B.push(
        [
          'Vor und nach dem Abgleich',
          {
            R,
            W: [
              [1, 1, 28],
              [2, 3, 30],
              [4, 5, 18]
            ]
          }
        ],
        [
          'Einzelmessungen vorher',
          {
            R: [
              hd([
                'Nr.',
                'Datei',
                'Zeile',
                'Kanal',
                'Soll (µm)',
                'Wiederholung',
                'Ist (µm)',
                'Abweichung (µm)',
                'Abweichung (%)',
                'Toleranz (µm)',
                'Status'
              ]),
              ...B0.M.map((m, i) => [
                c(i + 1, 'lr'),
                m.q,
                c(m.z, 'lr'),
                m.k,
                di(m.s),
                c(m.n, 'lr'),
                di(m.i),
                z(m.d, 2, m.aus),
                z(m.p, 3, m.aus),
                z(m.l, 3),
                m.l == null ? 'nicht bewertet' : c(m.aus ? 'außerhalb' : 'in Toleranz', m.aus ? 'rot' : '')
              ])
            ],
            W: [
              [1, 1, 9],
              [2, 2, 26],
              [3, 3, 9],
              [4, 4, 18],
              [5, 11, 19]
            ],
            fix: [0, 1],
            filter: 'A1:K' + (B0.M.length + 1),
            quer: true
          }
        ]
      );
    }
    if (o.plan && o.plan.length)
      B.push([
        'Stapelung',
        {
          R: [hd(['Messung', 'Dicke (µm)', 'Aufgelegte Bleche']), ...o.plan.map((p, i) => [i + 1, di(p.t), p.b.join(' + ')])],
          W: [
            [1, 1, 10],
            [2, 2, 14],
            [3, 3, 90]
          ],
          fix: [0, 1]
        }
      ]);
    if (E.W.length)
      B.push([
        'Nicht lesbar',
        {
          R: [hd(['Datei', 'Zeile', 'Grund', 'Inhalt']), ...E.W.map(x => [x.q, x.z, x.g, x.t])],
          W: [
            [1, 1, 26],
            [2, 2, 8],
            [3, 3, 28],
            [4, 4, 60]
          ]
        }
      ]);
    if (o.roh.length <= 12)
      for (const [i, q] of o.roh.entries())
        B.push(['Original ' + (i + 1), { R: [[c(q.name, 'gr')], ...q.rows.map(r => r.map(String))], W: [[1, 25, 14]] }]);
    return B;
  };

  // ---------- PDF ----------
  // L: [{n,str,E,V}] je Messsystem. kunde: nur Ergebnisse, sonst mit Auffälligkeiten und Linearität
  async function pdf(LS, o, safe, logo) {
    const L = await pdfLib(),
      p = await L.PDFDocument.create(),
      A = await p.embedFont(L.StandardFonts.Helvetica),
      B = await p.embedFont(L.StandardFonts.HelveticaBold),
      C = h => {
        const n = parseInt(h, 16);
        return L.rgb((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
      },
      FA = {
        ink: '0c2233',
        mut: '536a7d',
        line: 'dbe4ec',
        ok: '137a50',
        band: 'e8f4ee',
        feld: 'e6f0fa',
        c0: '9fbdd4',
        c1: '0a65ab',
        c2: 'd9730d',
        c3: '0f8a7a',
        alt: '8a5a00',
        r0: 'a9cbe8',
        r1: '7fb0da',
        r2: '4f93c9',
        r3: '2377b4',
        r4: '0a5a98',
        r5: '06365f',
        s0: '0a65ab',
        s1: 'd9730d',
        s2: '0f8a7a',
        s3: '7a3fb0',
        s4: 'b0326e',
        s5: '5b7f00',
        d0: '0a4f9e',
        d1: '5b94c9',
        d2: 'b3cfe6',
        d3: 'e3e8ec',
        d4: 'f4d2ab',
        d5: 'e39a4b',
        d6: 'b35400'
      },
      bl = C('00599a'),
      or = C('f39200'),
      ink = C(FA.ink),
      mut = C(FA.mut),
      li = C(FA.line),
      rot = C('b9301a'),
      gr = C(FA.ok),
      en = o.en,
      T = (d, e) => (en ? e : d);
    let pg,
      y,
      img = null;
    if (logo)
      try {
        img = /^data:image\/png/.test(logo) ? await p.embedPng(logo) : await p.embedJpg(logo);
      } catch (e) {}
    p.setTitle(safe(T('Messergebnisse ', 'Measurement results ') + (o.titel || '')));
    const S = (s, x, yy, z = 10, F = A, c = ink, re) => {
        s = safe(TX(String(s)));
        pg.drawText(s, { x: re ? x - F.widthOfTextAtSize(s, z) : x, y: yy, size: z, font: F, color: c });
      },
      N = (x, n) => (x == null || !isFinite(x) ? '-' : en ? x.toFixed(n) : fu(x, n)),
      G = (x, n) => (x == null || !isFinite(x) ? '-' : ((x = +x.toFixed(n)), (x > 0 ? '+' : x < 0 ? '-' : '') + N(Math.abs(x), n))),
      kn = k => (en ? k.replace(/^Kanal /, 'Channel ').replace(/^Messkanal$/, 'Measuring channel') : k);
    const neu = () => {
        pg = p.addPage([595.28, 841.89]);
        if (img) {
          const s = Math.min(118 / img.width, 38 / img.height);
          pg.drawImage(img, { x: 545 - img.width * s, y: 780, width: img.width * s, height: img.height * s });
        }
        pg.drawRectangle({ x: 50, y: 768, width: 110, height: 2, color: bl });
        pg.drawRectangle({ x: 160, y: 768, width: 385, height: 2, color: or });
        y = 744;
      },
      need = h => {
        if (y - h < 54) neu();
      },
      wrap = (t, F, z, w) => {
        const r = [];
        let l = '';
        for (const q of safe(TX(String(t))).split(' ')) {
          const n = l ? l + ' ' + q : q;
          if (l && F.widthOfTextAtSize(n, z) > w) {
            r.push(l);
            l = q;
          } else l = n;
        }
        return [...r, l];
      },
      text = (t, z = 10, F = A, c = ink, g = 4) => {
        for (const l of wrap(t, F, z, 495)) {
          need(z + 4);
          S(l, 50, y - z, z, F, c);
          y -= z * 1.38;
        }
        y -= g;
      },
      h = t => {
        need(60);
        y -= 6;
        S(t, 50, y - 12, 12, B, bl);
        y -= 22;
      };
    const mal = (O, hh, W1, H1) => {
        need(hh + 6);
        const k = 495 / W1,
          oy = y;
        for (const q of O) {
          const c = C(FA[q.c] || FA.ink);
          if (q.k === 'r') pg.drawRectangle({ x: 50 + q.x * k, y: oy - (q.y + q.h) * k, width: q.w * k, height: q.h * k, color: c });
          else if (q.k === 'p')
            pg.drawSvgPath('M' + q.p.map(r => (r[0] * k).toFixed(2) + ' ' + (r[1] * k).toFixed(2)).join('L') + 'Z', {
              x: 50,
              y: oy,
              color: c
            });
          else if (q.k === 'l')
            for (let i = 1; i < q.p.length; i++)
              pg.drawLine({
                start: { x: 50 + q.p[i - 1][0] * k, y: oy - q.p[i - 1][1] * k },
                end: { x: 50 + q.p[i][0] * k, y: oy - q.p[i][1] * k },
                thickness: q.w * k,
                color: c,
                ...(q.da && q.p.length < 6 ? { dashArray: [4, 3] } : {})
              });
          else if (q.k === 'c')
            pg.drawCircle({
              x: 50 + q.x * k,
              y: oy - q.y * k,
              size: q.r * k * 0.9,
              ...(q.fest ? { color: C('ffffff'), borderColor: rot, borderWidth: 1.2 } : { color: q.au ? rot : c })
            });
          else {
            const t = safe(TX(q.s).replace(/−/g, '-')),
              z = 11 * k,
              b = A.widthOfTextAtSize(t, z);
            pg.drawText(t, {
              x: 50 + q.x * k - (q.an === 'm' ? b / 2 : q.an === 'e' ? b : 0),
              y: oy - q.y * k,
              size: z,
              font: A,
              color: mut
            });
          }
        }
        y -= hh + 4;
      },
      leg = L => {
        let x = 50;
        need(14);
        for (const [c, s] of L) {
          const b = 24 + A.widthOfTextAtSize(safe(TX(s)), 8.5);
          if (x + b > 545) {
            x = 50;
            y -= 12;
          }
          pg.drawCircle({ x: x + 4, y: y - 5, size: 3, color: c === 'au' ? rot : C(FA[c]) });
          S(s, x + 11, y - 8, 8.5, A, mut);
          x += b;
        }
        y -= 18;
      },
      dia = (t, O, L, hh = 190) => {
        if (!O) return;
        need(hh + 44);
        S(t, 50, y - 11, 11, B);
        y -= 18;
        mal(O, hh, 640, (hh * 640) / 495);
        leg(L);
      },
      bi = (a, E, hh = 190, V) => bild(a, E, 640, (hh * 640) / 495, en, V),
      tab = (K, R, w, bad) => {
        const z = 8.5,
          kopf = () => {
            let x = 50;
            K.forEach((t, i) => {
              const ls = wrap(t, B, z, w[i] - 6);
              ls.forEach((l, j) => S(l, i ? x + w[i] - 4 : x, y - 10 - j * 10, z, B, ink, !!i));
              x += w[i];
            });
            y -= 14 + 10 * (Math.max(...K.map((t, i) => wrap(t, B, z, w[i] - 6).length)) - 1);
            pg.drawLine({ start: { x: 50, y }, end: { x: 50 + w.reduce((a, b) => a + b), y }, thickness: 1, color: bl });
          };
        need(50);
        kopf();
        R.forEach((r, ri) => {
          if (y < 70) {
            neu();
            kopf();
          }
          let x = 50;
          r.forEach((t, i) => {
            S(t, i ? x + w[i] - 4 : x, y - 11, 9, i ? A : B, bad && bad(ri, i) ? rot : ink, !!i);
            x += w[i];
          });
          y -= 15;
          pg.drawLine({ start: { x: 50, y }, end: { x, y }, thickness: 0.4, color: li });
        });
        y -= 10;
      };
    // Mittelwert und Abweichung je Kanal, Kanäle nach unten, Dicken nach rechts, mehrere Blöcke nebeneinander
    const zahlen = E => {
      const D = E.SW.filter(s => s > 0),
        gm = new Map(E.G.map(g => [g.k + '|' + g.s, g])),
        n = E.KN.length,
        z = n > 24 ? 6.4 : 8,
        lh = z * 1.42,
        c0 = n > 24 ? 20 : 54,
        cw = z * 8.6,
        ps = Math.max(1, Math.floor((495 - c0) / cw));
      for (let a = 0; a < D.length; a += ps) {
        const Q = D.slice(a, a + ps),
          bw = c0 + Q.length * cw,
          nb = Math.max(1, Math.min(3, Math.floor(503 / (bw + 8)))),
          bb = n > 12 ? nb : 1;
        let i = 0;
        while (i < n) {
          need(90);
          if (y < 250 && ((n - i) / bb) * lh > y - 90) neu();
          S(
            T('Mittelwert je Kanal in µm, daneben Abweichung in %', 'Mean per channel in µm, deviation in %') +
              (i || a ? T(' (Fortsetzung)', ' (continued)') : ''),
            50,
            y - 11,
            11,
            B
          );
          y -= 20;
          const rows = Math.min(Math.ceil((n - i) / bb), Math.floor((y - 60) / lh) - 1),
            y0 = y;
          let tief = 0;
          for (let b = 0; b < bb && i < n; b++) {
            const x = 50 + b * (bw + 8);
            S(n > 24 ? T('K', 'Ch') : T('Kanal', 'Channel'), x, y0 - z, z, B);
            Q.forEach((s, j) => S(N(s, s < 1000 ? 2 : 1) + ' µm', x + c0 + (j + 1) * cw - 2, y0 - z, z, B, ink, true));
            for (let r = 1; r <= rows && i < n; r++, i++) {
              const k = E.KN[i],
                yy = y0 - r * lh - z,
                kr = E.N.get(k);
              if (E.multi && kr >= E.mv && kr <= E.mb)
                pg.drawRectangle({ x: x - 1, y: yy - 1.6, width: bw + 1, height: lh, color: C(FA.feld) });
              S(n > 24 ? String(kr) : kn(k).slice(0, 12), x, yy, z, B);
              Q.forEach((s, j) => {
                const g = gm.get(k + '|' + s);
                if (!g) return;
                const xx = x + c0 + j * cw;
                S(N(g.m, 2), xx + cw * 0.52, yy, z, A, ink, true);
                S(G(g.p, 3), xx + cw - 2, yy, z, g.aus ? B : A, g.aus ? rot : mut, true);
              });
              tief = Math.max(tief, r);
            }
          }
          y = y0 - (tief + 1) * lh - 10;
        }
      }
      if (E.multi || E.aus)
        text(
          (E.multi ? T('Blau hinterlegt: Mittendicke.', 'Blue: centre thickness.') : '') +
            (E.aus ? T(' Rot: mindestens eine Messung außerhalb.', ' Red: at least one reading outside.') : ''),
          8,
          A,
          mut
        );
    };
    const kasten = (E, n) => {
      const v = E.w;
      need(66);
      pg.drawRectangle({ x: 50, y: y - 46, width: 495, height: 46, color: C('f2f6fa') });
      pg.drawRectangle({ x: 50, y: y - 46, width: 5, height: 46, color: E.aus ? rot : gr });
      S(
        (n ? n + ': ' : '') +
          (E.aus
            ? T(
                E.aus + ' von ' + E.M.length + ' Messungen außerhalb der Toleranz',
                E.aus + ' of ' + E.M.length + ' readings outside the tolerance'
              )
            : T(
                'Alle ' + (E.M.length - E.ohneP) + ' Messungen in der Toleranz',
                'All ' + (E.M.length - E.ohneP) + ' readings within the tolerance'
              )),
        66,
        y - 19,
        13,
        B,
        E.aus ? rot : gr
      );
      S(
        T('Größte Abweichung ', 'Largest deviation ') +
          (v.p == null ? G(v.d, 2) + ' µm' : G(v.p, 3) + ' %') +
          (E.lw ? '     ' + T('Linearitätsfehler ', 'Linearity error ') + N(E.lw.l.nlp, 3) + ' %' : ''),
        66,
        y - 37,
        10
      );
      y -= 62;
    };
    neu();
    S(T('Messergebnisse', 'Measurement results'), 50, 786, 20, B);
    S(o.titel || '', 50, y, 12, B);
    y -= 18;
    const E0 = LS[0].E,
      ein1 = LS.length === 1,
      kd = (o.kunde && o.kd) || {},
      K = [
        ...o.kopf.filter(x => x[1]),
        ...(ein1
          ? [
              [T('Messsystem', 'Gauge'), LS[0].n],
              [T('Gemessen', 'Measured'), N(E0.SW[0], 2) + ' - ' + N(E0.SW[E0.SW.length - 1], 2) + ' µm']
            ]
          : []),
        [T('Prüfer', 'Inspector'), kd.pr],
        [T('Blechsatz', 'Plate set'), kd.satz],
        [T('Kalibriert am', 'Calibrated on'), kd.kal],
        [T('Zertifikat', 'Certificate'), kd.zert],
        [T('Temperatur', 'Temperature'), kd.temp]
      ].filter(x => x[1]);
    K.forEach(([a, b], i) => {
      const x = 50 + (i % 2) * 250;
      S(a, x, y, 9, A, mut);
      {
        const v = wrap(b, A, 9.5, 160);
        S(v[0] + (v.length > 1 ? ' ...' : ''), x + 80, y, 9.5);
      }
      if (i % 2 || i === K.length - 1) y -= 15;
    });
    text(T('Toleranz: ', 'Tolerance: ') + tolTxt(E0.o, en), 9.5, A, mut, 6);
    if (!ein1) {
      for (const x of LS) kasten(x.E, x.n);
      dia(
        T('Dicke aller Systeme, Abweichung in %', 'Thickness of all systems, deviation in %'),
        bildSys(LS, 640, 250, en),
        LS.map((x, i) => ['s' + (i % 6), x.n]),
        190
      );
      for (const g of strassen(LS))
        if (g.Z.length) {
          h(T('Systeme zueinander, ', 'Systems compared, ') + g.str);
          const w = (495 - 75) / (g.g.length + 1);
          tab(
            [T('Soll (µm)', 'Nominal (µm)'), ...g.g.map(x => x.n + ' (%)'), T('Unterschied (%)', 'Difference (%)')],
            g.Z.map(z => [N(z.s, 2), ...z.p.map(q => G(q, 3)), N(z.sp, 3)]),
            [75, ...g.g.map(() => w), w]
          );
        }
    }
    for (const x of LS) {
      const E = x.E;
      if (!ein1) {
        neu();
        S(x.n, 50, 786, 20, B);
      }
      kasten(E, '');
      const vor = x.B ? abgl(E, x.B) : null,
        O = bi('dicke', E, 190, vor ? vor.V : o.kunde ? null : x.V);
      dia(T('Abweichung vom Sollwert in %', 'Deviation from nominal in %'), O, [
        ...legende('dicke', E, en),
        ['ok', T('Toleranz', 'Tolerance')],
        ...(vor ? [['alt', T('vor dem Abgleich', 'before adjustment')]] : !o.kunde && x.V ? [['alt', T('vorher', 'before')]] : [])
      ]);
      if (vor) {
        need(60 + vor.V.D.length * 15);
        S(T('Vor und nach dem Abgleich', 'Before and after adjustment'), 50, y - 11, 11, B);
        y -= 18;
        text(abglText(E, x.B, en), 9.5, A, ink, 4);
        if (vor.V.D.length)
          tab(
            [
              T('Soll (µm)', 'Nominal (µm)'),
              T('Vorher (%)', 'Before (%)'),
              T('Nachher (%)', 'After (%)'),
              T('Änderung (%)', 'Change (%)'),
              T('Toleranz (µm)', 'Tolerance (µm)')
            ],
            vor.V.D.map(q => [N(q.s, 2), G(q.a, 3), G(q.n, 3), G(q.df, 3), q.l ? '±' + N(q.l, 2) : '-']),
            [95, 100, 100, 100, 100],
            (r, c) => {
              const q = vor.V.D[r];
              return q.l && ((c === 1 && Math.abs((q.a * q.s) / 100) > q.l + 1e-6) || (c === 2 && Math.abs((q.n * q.s) / 100) > q.l + 1e-6));
            }
          );
      }
      if (E.KN.length > 1) {
        S(E.multi ? T('Mittendicke', 'Centre thickness') : T('Dicke über alle Kammern', 'Thickness over all chambers'), 50, y - 11, 11, B);
        y -= 18;
        tab(
          [
            T('Soll (µm)', 'Nominal (µm)'),
            T('Mittel (µm)', 'Mean (µm)'),
            T('Abw. (µm)', 'Dev. (µm)'),
            T('Abw. (%)', 'Dev. (%)'),
            T('Toleranz (µm)', 'Tolerance (µm)'),
            T('Kanäle außerhalb', 'Channels outside')
          ],
          E.Z.map(z => [N(z.s, 2), N(z.m, 2), G(z.d, 2), G(z.p, 3), z.l ? '±' + N(z.l, 2) : '-', z.ka + T(' von ', ' of ') + z.kn]),
          [80, 83, 83, 83, 83, 83],
          (r, c) => (c === 3 && E.Z[r].aus) || (c === 5 && E.Z[r].ka > 0)
        );
        if (E.multi) {
          need(60 + E.ZA.length * 15);
          S(T('Dicke über alle Kanäle', 'Thickness over all channels'), 50, y - 11, 11, B);
          y -= 18;
          tab(
            [
              T('Soll (µm)', 'Nominal (µm)'),
              T('Mittel (µm)', 'Mean (µm)'),
              T('Alle Kanäle (%)', 'All channels (%)'),
              T('Mittendicke (%)', 'Centre (%)'),
              T('Mitte - alle (%)', 'Centre - all (%)'),
              T('Kanäle', 'Channels')
            ],
            E.ZA.map(z => [N(z.s, 2), N(z.m, 2), G(z.p, 3), z.mp == null ? '-' : G(z.mp, 3), z.u == null ? '-' : G(z.u, 3), z.n]),
            [80, 83, 83, 83, 83, 83],
            (r, c) => c === 2 && E.ZA[r].aus
          );
        }
        dia(
          E.multi ? T('Dicke über alle Kanäle und Mittendicke, Abweichung in %', 'Thickness over all channels and centre thickness, deviation in %') : T('Dicke über alle Kammern, Abweichung in %', 'Thickness over all chambers, deviation in %'),
          bi('alle', E, 180),
          legende('alle', E, en),
          180
        );
        dia(
          T('Alle Kanäle bei jeder Dicke, Abweichung in %', 'All channels at each thickness, deviation in %'),
          bi('kanal', E, 180),
          legende('kanal', E, en),
          180
        );
        const FT = bi('farbe', E, Math.min(230, 60 + E.SW.length * 18));
        if (FT)
          dia(
            T('Farbtafel: alle Kanäle und Dicken', 'Colour chart: all channels and thicknesses'),
            FT,
            legende('farbe', E, en),
            Math.min(230, 60 + E.SW.length * 18)
          );
        zahlen(E);
      } else {
        S(T('Mittelwerte je Dicke', 'Mean per thickness'), 50, y - 11, 11, B);
        y -= 18;
        tab(
          [
            T('Soll (µm)', 'Nominal (µm)'),
            T('Messungen', 'Readings'),
            T('Mittel (µm)', 'Mean (µm)'),
            T('Abw. (µm)', 'Dev. (µm)'),
            T('Abw. (%)', 'Dev. (%)'),
            T('Toleranz (µm)', 'Tolerance (µm)')
          ],
          E.G.map(g => [N(g.s, 2), g.n, N(g.m, 2), G(g.d, 2), G(g.p, 3), g.l ? '±' + N(g.l, 2) : '-']),
          [80, 83, 83, 83, 83, 83],
          (r, c) => c === 4 && E.G[r].aus > 0
        );
        if (E.aus)
          text(
            T(
              'Rot: mindestens eine Einzelmessung dieser Dicke liegt außerhalb.',
              'Red: at least one single reading at this thickness is outside.'
            ),
            8.5,
            A,
            mut
          );
      }
      if (x.gt) text(x.gt, 9.5, A, ink, 6);
      if (o.kunde && x.funde && x.funde.length) {
        h(T('Hinweise zur Messung', 'Notes on the measurement'));
        for (const q of x.funde) text(q, 9.5, A, ink, 2);
        y -= 6;
      }
      if (!o.kunde) {
        // Jeder Prüfpunkt mit Diagramm, auch wenn alles unauffällig ist
        const PP = x.PP || [],
          FB = { ok: [gr, 'unauffällig'], auff: [rot, 'auffällig'], mag: [C('9a5b00'), 'möglich'], nein: [mut, 'nicht prüfbar'] },
          DT = {
            folge: 'Drift: Abstand zum Mittel derselben Dicke in %, nach der Zeit',
            linear: 'Kennlinie: Abstand zur Ausgleichsgeraden in µm',
            null: 'Nullpunkt: Abweichung in µm über der Dicke',
            versatz: 'Versatz: Abweichung in % über der Dicke',
            kanal: 'Kanäle untereinander: Abweichung je Kanal in %',
            ausr: 'Ausreißer: Abstand jeder Messung zur Mitte ihrer Wiederholungen in %',
            streu: 'Streuung bei Wiederholung je Kanal in %',
            stapel: 'Stapel: Abweichung in % nach Zahl der Bleche'
          },
          LS2 = {
            folge: 'Steigt oder fällt die Linie, wandern die Werte während der Messung.',
            linear: 'Ein Bogen heißt: Die Kennlinie ist krumm. Zacken ohne Muster sind normale Streuung.',
            null: 'Liegen alle Punkte gleich weit neben null, ist der Nullpunkt verschoben.',
            versatz: 'Liegen alle Punkte um denselben Prozentsatz daneben, stimmt der Abgleich nicht oder der ganze Blechsatz.',
            kanal: 'Eine Linie, die bei einem Kanal bei allen Dicken ausschlägt, zeigt einen verschobenen Kanal.',
            ausr: 'Ein einzelner Punkt weit weg von den anderen ist ein Ausreißer.',
            streu: 'Ein Balken über der gestrichelten Linie heißt: Dieser Kanal ist unruhig.',
            stapel: 'Wächst die Abweichung mit der Zahl der Bleche, liegt es an Blechen, Schmutz oder Luft im Stapel.'
          };
        if (PP.length) {
          h('Alle Prüfpunkte im Überblick');
          for (const q of PP) {
            const Z = wrap(q.t, A, 9, 285);
            need(Z.length * 12 + 6);
            S(q.n, 50, y - 10, 9.5, B);
            pg.drawCircle({ x: 178, y: y - 7, size: 3.4, color: FB[q.st][0] });
            S(FB[q.st][1], 186, y - 10, 9.5, A, FB[q.st][0]);
            Z.forEach((l, i) => S(l, 260, y - 10 - i * 12, 9));
            y -= Math.max(1, Z.length) * 12 + 5;
            pg.drawLine({ start: { x: 50, y }, end: { x: 545, y }, thickness: 0.4, color: li });
          }
          y -= 10;
          if (x.un) text(x.un, 9.5, A, ink, 6);
          for (const q of PP) {
            const O = bi(q.art, E, 150);
            if (!O) continue;
            need(222);
            S(DT[q.art], 50, y - 11, 11, B);
            S(FB[q.st][1], 545, y - 11, 9.5, B, FB[q.st][0], true);
            y -= 18;
            mal(O, 150, 640, (150 * 640) / 495);
            leg(legende(q.art, E));
            text(LS2[q.art], 8.5, A, mut, 8);
          }
          for (const q of PP) if (!bi(q.art, E, 150) && q.st !== 'nein') text(q.n + ': Für ein Diagramm reichen die Messungen nicht.', 8.5, A, mut, 2);
        } else {
          dia('Abstand zur Ausgleichsgeraden in µm', bi('linear', E, 160), legende('linear', E), 160);
          dia('Reihenfolge: Abstand zum Mittel derselben Dicke in %', bi('folge', E, 160), legende('folge', E), 160);
        }
        if (x.tests)
          for (const t of x.tests) {
            h(t.t);
            text(t.w, 9.5, A, ink, 4);
            if (t.R) tab(t.K, t.R, t.b);
          }
        if (E.P.length) {
          h('Auffälligkeiten und Tests');
          E.P.forEach((q, j) => {
            text(j + 1 + '. ' + q.t, 10, B, ink, 1);
            text(q.w + (q.te ? ' Test: ' + q.te : '') + (q.ja ? ' ' + q.ja + ' ' + q.nein : ''));
          });
        }
        if (x.plan && x.plan.length) {
          h('Stapelung der Bleche');
          x.plan.forEach((q, j) => text(j + 1 + '. ' + us(q.t) + ' µm: ' + q.b.join(' + ') + (q.ko ? ' (Kontrolle)' : ''), 9, A, ink, 1));
        }
      }
      if (E.W.length)
        text(
          T(E.W.length + ' nicht lesbare Werte sind nicht enthalten.', E.W.length + ' unreadable values are not included.'),
          8.5,
          A,
          mut
        );
    }
    if (kd.feld) {
      need(168 + LS.length * 14);
      h(T('Bestätigung der Messung', 'Confirmation of the measurement'));
      for (const x of LS) {
        const n = x.E.M.length - x.E.ohneP;
        text(
          (x.n ? x.n + ': ' : '') +
            (x.E.aus
              ? T(x.E.aus + ' von ' + n + ' Messungen außerhalb der Toleranz', x.E.aus + ' of ' + n + ' readings outside the tolerance')
              : T('Alle ' + n + ' Messungen in der Toleranz', 'All ' + n + ' readings within the tolerance')) +
            ' (' +
            tolTxt(x.E.o, en) +
            ').',
          9.5,
          A,
          ink,
          1
        );
      }
      y -= 10;
      const hh = 54,
        zug = (g, x) => {
          const X = [],
            Y = [];
          for (const l of g.s)
            for (let i = 0; i < l.length; i += 2) {
              X.push(l[i]);
              Y.push(l[i + 1]);
            }
          const x0 = Math.min(...X),
            y0 = Math.min(...Y),
            gw = Math.max(...X) - x0 || 1,
            gh = Math.max(...Y) - y0 || 1,
            k = Math.min(200 / gw, (hh - 8) / gh);
          for (const l of g.s)
            for (let i = 0; i + 3 < l.length; i += 2)
              pg.drawLine({
                start: { x: x + 6 + (l[i] - x0) * k, y: y - hh + 4 + (gh - l[i + 1] + y0) * k },
                end: { x: x + 6 + (l[i + 2] - x0) * k, y: y - hh + 4 + (gh - l[i + 3] + y0) * k },
                thickness: 1,
                color: C('10243a')
              });
        };
      [
        [50, T('Prüfer', 'Inspector'), kd.pr, kd.sp],
        [305, T('Kunde', 'Customer'), kd.kn, kd.sk]
      ].forEach(([x, t, n, g]) => {
        if (g && g.s && g.s.length) zug(g, x);
        pg.drawLine({ start: { x, y: y - hh }, end: { x: x + 240, y: y - hh }, thickness: 0.8, color: ink });
        S(t + (n ? ': ' + n : ''), x, y - hh - 12, 9, A, mut);
        S(
          T('Ort, Datum: ', 'Place, date: ') +
            (g && g.s && g.s.length ? [kd.ort, o.heute].filter(Boolean).join(', ') : '______________________'),
          x,
          y - hh - 26,
          9,
          A,
          mut
        );
      });
      y -= hh + 34;
    }
    const n = p.getPageCount();
    p.getPages().forEach((q, i) => {
      pg = q;
      S(o.heute, 50, 32, 8, A, mut);
      S(i + 1 + ' / ' + n, 545, 32, 8, A, mut, true);
    });
    return p.save();
  }
  return {
    abgl,
    abglText,
    abglSicher,
    raster,
    lese,
    rate,
    rechne,
    urteil,
    text,
    bild,
    bildSys,
    svg,
    legende,
    xl,
    pdf,
    vergl,
    strassen,
    unsicher,
    klar,
    driftFrage,
    endNr,
    cg,
    grenz,
    tolTxt,
    autoN,
    runs,
    f,
    fu,
    sg,
    um,
    us,
    EH,
    ein,
    komma,
    inUm,
    diff,
    ORD,
    med
  };
})();
