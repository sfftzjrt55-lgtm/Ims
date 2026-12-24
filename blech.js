/* IMS IBN & Bericht – Prüfbleche: Blechliste lesen, Dicken und Stapel für Messbereich oder Wunschdicken suchen. Dicken der Bleche in µm. */
window.IMSBlech = (() => {
  'use strict';
  const num = s => {
    if (typeof s === 'number') return s;
    s = String(s ?? '')
      .trim()
      .replace(/\s|µm$|μm$/g, '');
    if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(s)) s = s.replace(/\./g, '');
    s = s.replace(',', '.');
    return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s) ? +s : NaN;
  };
  // ---------- Blechliste: Spalte mit Blechnummern und Spalte mit Dicken finden ----------
  function lese(R, datei) {
    const idOk = v => /[a-z]/i.test(v) && /\d/.test(v) && /^[\w.\-\/äöüÄÖÜß ]{2,40}$/.test(v) && !/:/.test(v);
    let hc = -1,
      mm = false;
    R = R.map(r => r.map(c => String(c ?? '').trim()));
    R.slice(0, 60).forEach(r =>
      r.forEach((v, i) => {
        if (hc < 0 && /dicke|thick/i.test(v) && !/bekannt|angezeigt|mitten/i.test(v) && isNaN(num(v))) {
          hc = i;
          mm = /\[?\bmm\b\]?/i.test(v);
        }
      })
    );
    let best = [],
      sc0 = 0;
    const W = Math.min(30, Math.max(0, ...R.map(r => r.length)));
    for (let a = 0; a < W; a++)
      for (let b = 0; b < W; b++) {
        if (a === b) continue;
        const P = [];
        for (const r of R) if (idOk(r[a] || '') && num(r[b]) > 0) P.push([r[a], num(r[b])]);
        const sc = P.length + (b === hc ? 0.5 : 0) + (P.some(p => p[1] % 1) ? 0.3 : 0);
        if (P.length && sc > sc0) {
          best = P;
          sc0 = sc;
        }
      }
    if (!best.length) throw new IMSFehler('keine Blechliste gefunden. Erwartet wird eine Spalte mit Blechnummern und eine mit Dicken');
    const med = best.map(p => p[1]).sort((x, y) => x - y)[best.length >> 1];
    if (mm || (med < 20 && Math.max(...best.map(p => p[1])) < 20)) best = best.map(([i, t]) => [i, Math.round(t * 1e6) / 1e3]);
    const seen = new Set(),
      dop = [];
    best = best.filter(([i]) => {
      if (seen.has(i)) {
        dop.push(i);
        return false;
      }
      seen.add(i);
      return true;
    });
    let n = '';
    for (const q of R.slice(0, 40)) {
      for (let i = 0; i < q.length && !n; i++) {
        const m =
          /^(?:blechsatz|prüfkörpersatz|satz(?:name)?|plate ?set|sample ?set|set ?name|set|stack(?: name)?)\s*(?:name|nr\.?)?\s*:?\s*(.*)$/i.exec(
            q[i]
          );
        if (!m) continue;
        const v = m[1] || q.slice(i + 1).find(x => x !== '');
        if (v && v.length < 50) n = v;
      }
      if (n) break;
    }
    return {
      n: n || (datei || '').replace(/\.\w+$/, '').replace(/[_ -]*(?:stack[_ -]?list|stapel(?:liste|tabelle)|bleche)$/i, '') || 'Blechsatz',
      p: best,
      dop
    };
  }
  // ---------- Stapelsuche ----------
  const S1 = P => P.map(([i, t]) => ({ k: i, t }));
  // Gleich dicke Bleche bilden eine Gruppe und werden immer in Listenreihenfolge benutzt
  function states(P, limit, maxp) {
    const G = [];
    [...P]
      .sort((a, b) => a.t - b.t)
      .forEach(p => {
        const g = G[G.length - 1];
        g && p.t <= g.min * 1.045 ? g.k.add(p.k) : G.push({ min: p.t, k: new Set([p.k]) });
      });
    const W = Math.max(limit / 6000, 0.02);
    let M = new Map([[0, { s: 0, n: 0, c: [] }]]);
    for (const g of G) {
      const L = P.filter(p => g.k.has(p.k)),
        N = new Map(M);
      for (const st of M.values()) {
        let s = st.s;
        for (let i = 0; i < L.length; i++) {
          s += L[i].t;
          const n = st.n + i + 1;
          if (s > limit || n > maxp) break;
          const b = Math.round(s / W),
            o = N.get(b);
          if (!o || n < o.n) N.set(b, { s, n, c: [...st.c, [L, i + 1]] });
        }
      }
      M = N;
    }
    M.delete(0);
    return [...M.values()];
  }
  const keys = st =>
    !st.c
      ? (q => {
          const o = [];
          for (; q.v; q = q.v) o.unshift(q.k);
          return o;
        })(st)
      : st.c.flatMap(([L, n]) => L.slice(0, n).map(p => p.k));
  // Für Wunschdicken: alle Kombinationen, je Summe die mit den wenigsten Blechen
  function nah(P, w, maxp) {
    const mn = Math.min(...P.map(p => p.t)),
      lim = Math.max(w * 1.02 + mn, mn * 1.05),
      W = Math.max(0.02, lim / 20000),
      A = new Array(Math.ceil(lim / W) + 2);
    A[0] = { s: 0, n: 0 };
    for (const p of P)
      for (let b = Math.floor((lim - p.t) / W) + 1; b >= 0; b--) {
        const a = A[b];
        if (!a || a.n >= maxp) continue;
        const s = a.s + p.t;
        if (s > lim) continue;
        const z = Math.round(s / W),
          o = A[z];
        if (z > b && (!o || a.n + 1 < o.n || (a.n + 1 === o.n && Math.abs(s - w) < Math.abs(o.s - w) - 1e-6)))
          A[z] = { s, n: a.n + 1, k: p.k, v: a };
      }
    return A.filter(q => q && q.n);
  }
  function wunsch(p0, w, maxp = 30) {
    const P = S1(p0),
      L = nah(P, w, maxp);
    if (!L.length) return null;
    const d = q => Math.abs(q.s - w),
      g = Math.min(...L.map(d)) + Math.max(0.05, w * 0.0002),
      q = L.filter(x => d(x) <= g).reduce((a, x) => (x.n < a.n || (x.n === a.n && d(x) < d(a)) ? x : a));
    return { t: q.s, b: sortiert(p0, keys(q)), ab: ((q.s - w) / w) * 100 };
  }
  const sortiert = (p0, k) => {
    const s = new Set(k);
    return p0.filter(p => s.has(p[0])).map(p => p[0]);
  };
  // Messbereich abdecken: Dicken liegen unten enger, weil dort kleine Fehler in Prozent am stärksten zählen
  function bereich(p0, von, bis, n, maxp = 30) {
    const P = S1(p0),
      mn = Math.min(...P.map(p => p.t)),
      mx = P.reduce((a, p) => a + p.t, 0),
      a = Math.max(mn, von),
      b = Math.min(mx, bis);
    if (!(b > a * 1.05)) return { L: [], mn, mx };
    const all = states(P, b * 1.05, maxp);
    if (!all.length) return { L: [], mn, mx };
    const abs = x => all.reduce((r, s) => (!r || Math.abs(s.s - x) < Math.abs(r.s - x) ? s : r), null),
      near = (x, tol) => {
        let r = null;
        for (const s of all) {
          const d = Math.abs(s.s - x);
          if (d <= tol && (!r || s.n < r.n || (s.n === r.n && d < Math.abs(r.s - x)))) r = s;
        }
        return r;
      };
    const T = [...Array(n)].map((_, i) => {
        const q = n > 1 ? i / (n - 1) : 0;
        return 0.35 * (a + (b - a) * q) + 0.65 * a * Math.pow(b / a, q);
      }),
      out = [];
    T.forEach((x, i) => {
      const gap = Math.min(i ? x - T[i - 1] : Infinity, i < n - 1 ? T[i + 1] - x : Infinity),
        s = i === 0 || i === n - 1 ? abs(x) : near(x, gap * 0.3) || near(x, gap * 0.5);
      if (s && !out.some(o => Math.abs(o.s - s.s) < Math.max(a * 0.05, s.s * 0.03))) out.push(s);
    });
    return { L: out.sort((x, y) => x.s - y.s).map(s => ({ t: s.s, b: sortiert(p0, keys(s)) })), mn, mx };
  }
  // ---------- Eingabe „50 my, 1 mm, 1,5 mm“: Ergebnis in µm. Nennt der Text nur eine Einheit, gilt sie für alle ----------
  const UNIT = {
    my: 1,
    mü: 1,
    mue: 1,
    µ: 1,
    μ: 1,
    µm: 1,
    μm: 1,
    um: 1,
    mym: 1,
    mikrometer: 1,
    mikron: 1,
    mm: 1000,
    millimeter: 1000,
    cm: 10000
  };
  function dicken(txt, std) {
    const out = [];
    txt = String(txt).replace(/\d{1,3}(?:\.\d{3})+,\d+/g, q => q.replace(/\./g, '').replace(',', '.'));
    const re = /(\d+(?:[.,]\d+)?)\s*(mikrometer|millimeter|mikron|mym|mue|µm|μm|um|mm|cm|my|mü|µ|μ)?(?![a-zäöü])/gi;
    let m;
    while ((m = re.exec(txt))) out.push({ r: m[1], u: m[2] && UNIT[m[2].toLowerCase()] });
    const E = [...new Set(out.map(o => o.u).filter(Boolean))],
      s = E.length === 1 ? E[0] : std === 'mm' ? 1000 : std === 'µm' ? 1 : 0;
    return out
      .map(o => {
        const u = o.u || s;
        return u ? Math.round(parseFloat(o.r.replace(',', '.')) * u * 1e4) / 1e4 : NaN;
      })
      .filter(v => !(v <= 0));
  }
  // „DS-1001 bis DS-1004“ statt vier Namen
  const kurz = b =>
    b
      .reduce((L, q) => {
        const z = /^(.*?)(\d+)$/.exec(q) || [0, q, NaN],
          l = L[L.length - 1];
        if (l && l.v === z[1] && +z[2] === l.n + 1) {
          l.n = +z[2];
          l.b = q;
          l.c++;
        } else L.push({ v: z[1], n: +z[2], a: q, b: q, c: 1 });
        return L;
      }, [])
      .map(l => (l.c === 1 ? l.a : l.a + (l.c > 2 ? ' bis ' : ', ') + l.b))
      .join(', ');
  // Liste im Aufbau der IMS-Stapelliste: Nummer;Dicke ohne Kopfzeile, auf 62 Zeilen aufgefüllt
  const csv = L => {
    const z = L.map(([i, t]) => String(i).replace(/;/g, ',') + ';' + t.toFixed(2).replace('.', ','));
    while (z.length < 62) z.push(';');
    return z.join('\r\n') + '\r\n';
  };
  return { lese, wunsch, bereich, dicken, kurz, csv, num };
})();
