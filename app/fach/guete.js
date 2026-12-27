/* Service Tool – Güte der Messung: gewichtete Gerade, Messunsicherheit, Ursachen der Streuung, Drehtest, Querprofil, Messzeit, Strahleralter, Trend.
   Rechnet nur mit dem Ergebnis aus mess.js (E) und zeigt nichts an. Längen in µm, Abweichungen in µm oder %. */
window.IMSGuete = (() => {
  'use strict';
  const mean = a => a.reduce((s, x) => s + x, 0) / a.length,
    vari = a => {
      const m = mean(a);
      return a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1);
    },
    med = a => {
      const s = a.filter(x => x != null && isFinite(x)).sort((p, q) => p - q),
        n = s.length;
      return n ? (n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2) : null;
    },
    TAG = 864e5;
  // ---------- Gerade mit Gewicht 1/s²: Jede Dicke zählt nach ihrem Fehler in Prozent, dünne gehen nicht unter ----------
  // P: [[Soll, Ist]]; r: Abstand zur Geraden in % vom Sollwert
  function gerade(P) {
    P = P.filter(([x]) => x > 0);
    if (new Set(P.map(p => p[0])).size < 3) return null;
    let w = 0,
      x = 0,
      y = 0,
      xx = 0,
      xy = 0;
    for (const [a, b] of P) {
      const g = 1 / (a * a);
      w += g;
      x += g * a;
      y += g * b;
      xx += g * a * a;
      xy += g * a * b;
    }
    const N = w * xx - x * x;
    if (!(Math.abs(N) > 1e-12 * w * xx)) return null;
    const b = (w * xy - x * y) / N,
      a = (y - b * x) / w,
      R = P.map(([s, i]) => ({ s, p: ((i - a - b * s) / s) * 100 })),
      g = R.reduce((t, r) => (Math.abs(r.p) > Math.abs(t.p) ? r : t));
    return { a, b, R, mx: Math.abs(g.p), s: g.s };
  }
  // Schlechtester Kanal
  function linear(E) {
    let o = null;
    for (const k of E.KN) {
      const g = gerade(E.G.filter(x => x.k === k).map(x => [x.s, x.m]));
      if (g && (!o || g.mx > o.mx)) o = { ...g, k };
    }
    return o;
  }
  // ---------- Erweiterungsfaktor für etwa 95 % nach der Student-Verteilung (GUM, Tabelle G.2) ----------
  const TT = [
    [1, 13.97],
    [2, 4.53],
    [3, 3.31],
    [4, 2.87],
    [5, 2.65],
    [6, 2.52],
    [7, 2.43],
    [8, 2.37],
    [9, 2.32],
    [10, 2.28],
    [12, 2.23],
    [15, 2.18],
    [20, 2.13],
    [30, 2.09],
    [50, 2.05],
    [100, 2.025]
  ];
  const faktor = v => {
    if (!(v >= 1)) return TT[0][1];
    let t = TT[0][1];
    for (const [n, x] of TT) if (v >= n) t = x; // Zwischenwerte: der größere, also vorsichtigere Faktor
    return v > 200 ? 2 : t;
  };
  // Unsicherheit der Dicke. c: {bl: Genauigkeit in % (k = 2), um: µm je Blech (k = 2), plan: [{t,b}]}
  // Mit µm je Blech werden die Anteile eines Stapels quadratisch addiert, mit Prozent gilt der Wert für den ganzen Stapel
  function unsicher(E, c) {
    const cert = c.um > 0 || c.bl > 0 || !!c.ue,
      wh = E.G.filter(x => x.sd != null && x.s > 0),
      dfA = wh.reduce((t, x) => t + x.n - 1, 0),
      alle = wh.length ? Math.sqrt(wh.reduce((t, x) => t + ((x.sd / x.s) * 100) ** 2 * (x.n - 1), 0) / wh.reduce((t, x) => t + x.n - 1, 0)) : 0;
    return E.Z.filter(z => z.s > 0).map(z => {
      const g = E.G.filter(x => x.s === z.s),
        q = g.filter(x => x.sd != null),
        df = q.reduce((s, x) => s + x.n - 1, 0),
        n = Math.max(1, Math.min(...g.map(x => x.n))),
        // Die Spalte „Std. Dev.“ der Messdatei zählt hier nicht: Sie beschreibt das Rauschen der Rohwerte und ist viel größer als die Streuung des gemittelten Messwerts
        // Aus sehr wenigen Wiederholungen kommt leicht eine zufällig kleine Streuung heraus: dann zählt die größte bekannte
        s = Math.max(
          df ? Math.sqrt(q.reduce((t, x) => t + x.sd * x.sd * (x.n - 1), 0) / df) : 0,
          df && df < 5 ? (alle * z.s) / 100 : 0
        ),
        uw = s / Math.sqrt(n),
        p = window.IMSAna.imPlan(c.plan, z.s, Math.max(z.s * 0.005, 0.5)),
        nb = p && p.b && p.b.length ? p.b.length : 1,
        // Gewichtete Bleche haben jedes ihre eigene Genauigkeit
        ub = c.ue && p && p.b ? Math.hypot(Math.sqrt(p.b.reduce((t, b) => t + ((c.ue.get(b) || 0) / 2) ** 2, 0)), ((c.ug || 0) * z.s) / 200) : c.um > 0 ? (c.um / 2) * Math.sqrt(nb) : ((c.bl || 0) * z.s) / 200,
        ua = Math.min(...g.flatMap(x => x.L.map(m => m.st))) / Math.sqrt(12),
        u = Math.sqrt(uw * uw + ub * ub + ua * ua),
        // Freiheitsgrade nach Welch-Satterthwaite: nur die Streuung stammt aus wenigen Messungen
        v = uw > 0 && df ? (df * u ** 4) / uw ** 4 : Infinity,
        // Bei sehr wenigen Wiederholungen (alle Dicken zusammen) den Streuanteil allein mit seinem vollen Faktor rechnen, sonst täuschen zwei zufällig gleiche Werte
        U = Math.max(faktor(v) * u, df && df < 5 ? Math.hypot(faktor(dfA) * uw, 2 * ub, 2 * ua) : 0),
        k = u > 0 ? U / u : 2,
        a = Math.abs(z.d),
        // Nur Streuung und Anzeige, ohne die Genauigkeit der Bleche
        U0 = Math.hypot((df ? faktor(df) : 2) * uw, 2 * ua);
      return {
        s: z.s,
        d: z.d,
        l: z.l,
        U,
        k,
        n: nb,
        ohne: !df,
        teile: { streu: uw, blech: ub, anzeige: ua },
        ruhig: !!(cert && z.l && df && a + U0 <= z.l),
        // Ohne Wiederholung ist die Streuung unbekannt: dann kein Urteil zur Sicherheit
        e: !cert || !z.l || !df ? '' : a + U <= z.l ? 'gut' : a - U > z.l ? 'aus' : 'grenz'
      };
    });
  }
  // Ein Urteil für alle Dicken: das schlechteste
  // Die Anlage misst ruhig in der Toleranz, nur die Bleche sind nicht genau genug bekannt
  const nurBlech = U => U.length > 0 && urteil(U) === 'grenz' && U.every(u => u.ruhig);
  const urteil = U => (U.some(u => u.e === 'aus') ? 'aus' : U.some(u => u.e === 'grenz') ? 'grenz' : U.length && U.every(u => u.e === 'gut') ? 'gut' : '');
  // ---------- Woher kommt die Streuung? Anteile von Kanal, Dicke (Stapel), Kennlinie je Kanal und Wiederholung ----------
  function quellen(E) {
    const S = E.SW.filter(s => s > 0),
      K = E.KN,
      M = new Map(E.G.map(g => [g.k + '|' + g.s, g]));
    if (K.length < 2 || S.length < 2 || K.some(k => S.some(s => !M.has(k + '|' + s)))) return null;
    const T = K.map(k => S.map(s => M.get(k + '|' + s))),
      all = T.flat(),
      w = all.filter(g => g.n > 1);
    if (!w.length) return null;
    const df = w.reduce((a, g) => a + g.n - 1, 0),
      sw = w.reduce((a, g) => a + ((g.sd / g.s) * 100) ** 2 * (g.n - 1), 0) / df,
      nn = all.length / all.reduce((a, g) => a + 1 / g.n, 0),
      zk = T.map(r => mean(r.map(g => g.p))),
      zs = S.map((_, j) => mean(T.map(r => r[j].p))),
      m = mean(zk),
      re = T.reduce((a, r, i) => a + r.reduce((b, g, j) => b + (g.p - zk[i] - zs[j] + m) ** 2, 0), 0) / ((K.length - 1) * (S.length - 1)),
      vk = Math.max(0, vari(zk) - re / S.length),
      vs = Math.max(0, vari(zs) - re / K.length),
      vi = Math.max(0, re - sw / nn),
      sum = vk + vs + vi + sw;
    if (!(sum > 0)) return null;
    const A = [
      ['kanal', vk],
      ['dicke', vs],
      ['kenn', vi],
      ['wdh', sw]
    ].map(([k, v]) => ({ k, a: v / sum, s: Math.sqrt(v) }));
    return { A, top: A.reduce((a, b) => (b.a > a.a ? b : a)).k };
  }
  // ---------- Drehtest: gleiche Dicken, Blech um 180° gedreht. Bleibt der Fehler beim Kanal oder wandert er mit dem Blech? ----------
  function drehtest(E, D) {
    const S = E.SW.filter(s => s > 0 && D.SW.some(x => Math.abs(x - s) <= s * 0.005)),
      K = E.KN.map(k => E.N.get(k)),
      n = Math.max(...K),
      von = Math.min(...K);
    if (!S.length || E.KN.length < 2 || K.length !== n - von + 1) return null;
    const rel = (Q, kn, s) => {
      const g = Q.G.find(x => x.kn === kn && Math.abs(x.s - s) <= s * 0.005);
      return g && g.l ? g.d / g.l : null;
    };
    // gemeinsame Verschiebung je Dicke abziehen, damit nur der Unterschied der Kanäle zählt; bei zwei Kanälen gegen den Sollwert
    const wert = (Q, kn) => {
      const v = S.map(s => {
        const x = rel(Q, kn, s);
        return x == null ? null : x - (K.length > 2 ? med(K.map(k => rel(Q, k, s))) : 0);
      }).filter(x => x != null);
      return v.length ? mean(v) : null;
    };
    const L = K.map(k => ({ k, n: wert(E, k), g: wert(D, k), m: von + n - k }));
    if (L.some(x => x.n == null || x.g == null)) return null;
    const A = L.filter(x => Math.abs(x.n) > 1).map(x => {
      const q = L.find(y => y.k === x.m),
        a = Math.abs(x.n);
      let f = 'beides';
      if (x.m === x.k) f = 'mitte';
      else if (Math.abs(x.g - x.n) < 0.35 * a) f = 'kanal';
      else if (Math.abs(x.g) < 0.5 * a) f = Math.abs(q.g - x.n) < 0.5 * a ? 'blech' : 'weg';
      return { ...x, f };
    });
    return { S, L, A };
  }
  // ---------- Drift-Test: dieselben Dicken noch einmal in umgekehrter Reihenfolge ----------
  // Drift verschiebt die Werte mit der Zeit, eine krumme Kennlinie bleibt hin und zurück gleich. Liefert für jede Dicke hin, zurück und Mittel in %
  function drifttest(E, R) {
    const P = [];
    let n = 0;
    const S = E.SW.filter(s => s > 0),
      uhr = E.mitT && R.mitT && R.t0 >= E.t1 - 6e4;
    for (const s of S) {
      const h = E.G.filter(g => Math.abs(g.s - s) < 1e-4 && R.G.some(q => q.kn === g.kn && Math.abs(q.s - s) <= s * 0.005));
      if (!h.length) continue;
      const L = h.map(g => {
        const r = R.G.find(q => q.kn === g.kn && Math.abs(q.s - s) <= s * 0.005);
        return { h: g.p, r: r.p, th: mean(g.L.map(m => (uhr ? m.t : m.o))), tr: mean(r.L.map(m => (uhr ? m.t : 1 + m.o))), l: (g.l / g.s) * 100 };
      });
      n = Math.max(n, L.length);
      P.push({ s, h: mean(L.map(x => x.h)), r: mean(L.map(x => x.r)), dt: mean(L.map(x => x.tr - x.th)), l: mean(L.map(x => x.l)), k: L.length });
    }
    if (P.length < 3) return null;
    const T = uhr ? R.t1 - E.t0 : 2,
      X = P.map(p => p.dt / T),
      Y = P.map(p => p.r - p.h),
      xx = X.reduce((a, x) => a + x * x, 0);
    // Reihenfolge nicht umgekehrt oder kein zeitlicher Abstand: nicht auswertbar
    if (!(xx > 0) || Math.max(...X) - Math.min(...X) < 0.3) return { P, art: 'folge' };
    // Drift über die ganze Zeit in %, dazu ein fester Sprung zwischen den Durchgängen
    const mx = mean(X),
      my = mean(Y),
      sx = X.reduce((a, x) => a + (x - mx) ** 2, 0),
      b1 = X.reduce((a, x, i) => a + (x - mx) * (Y[i] - my), 0) / sx,
      a1 = my - b1 * mx,
      s1 = Math.sqrt(Y.reduce((a, y, i) => a + (y - a1 - b1 * X[i]) ** 2, 0) / Math.max(1, P.length - 2)),
      l = med(P.map(p => p.l)),
      // Gab es zwischen den Durchgängen einen Sprung, zum Beispiel durch einen Abgleich? Ohne Sprung ist die Rechnung genauer
      sp = Math.abs(a1) > 0.4 * l && Math.abs(a1) > 1.25 * faktor(P.length - 2) * s1 * Math.sqrt(1 / P.length + mx ** 2 / sx),
      b = sp ? b1 : X.reduce((a, x, i) => a + x * Y[i], 0) / xx,
      fg = P.length - (sp ? 2 : 1),
      se = sp ? s1 : Math.sqrt(Y.reduce((a, y, i) => a + (y - b * X[i]) ** 2, 0) / fg),
      tb = Math.abs(b) / (se / Math.sqrt(sp ? sx : xx) || 1e-12),
      drift = tb > 1.25 * faktor(fg) && Math.abs(b) > 0.4 * l,
      sprung = sp && !drift,
      // Im Mittel aus hin und zurück ist gleichmäßige Drift bei jeder Dicke gleich groß. Zieht man sie ab, bleibt, was zur Kennlinie gehört
      M = P.map(p => (p.h + p.r) / 2 - (drift ? b / 2 : 0)),
      rest = Math.max(...M.map(Math.abs));
    return { P: P.map((p, i) => ({ ...p, m: M[i] })), b, tb, sprung: sprung ? my : 0, l, rest, min: uhr ? T / 6e4 : null, k: n, art: drift ? (rest > l ? 'beides' : 'drift') : sprung ? 'sprung' : rest > l ? 'fest' : 'nichts' };
  }
  // ---------- Rauschen über der Dicke: Statistik des Strahlers oder Elektronik? Nur eine Aussage, wenn ein Verlauf klar besser passt ----------
  function rauschen(E) {
    const P = E.SW.filter(s => s > 0)
      .map(s => {
        const g = E.G.filter(x => x.s === s && x.sd > 0),
          df = g.reduce((a, x) => a + x.n - 1, 0);
        return df ? { s, df, v: Math.sqrt(g.reduce((a, x) => a + x.sd * x.sd * (x.n - 1), 0) / df) } : null;
      })
      .filter(Boolean);
    if (P.length < 5 || P.reduce((a, p) => a + p.df, 0) < 20) return null;
    const w = P.map(p => 2 * p.df),
      W = w.reduce((a, x) => a + x, 0),
      y = P.map(p => Math.log(p.v)),
      chi = f => {
        const c = P.reduce((a, p, i) => a + w[i] * (y[i] - f(p.s)), 0) / W;
        return P.reduce((a, p, i) => a + w[i] * (y[i] - f(p.s) - c) ** 2, 0);
      },
      xm = P.reduce((a, p, i) => a + w[i] * p.s, 0) / W,
      ym = P.reduce((a, p, i) => a + w[i] * y[i], 0) / W,
      b = P.reduce((a, p, i) => a + w[i] * (p.s - xm) * (y[i] - ym), 0) / P.reduce((a, p, i) => a + w[i] * (p.s - xm) ** 2, 0),
      A = [
        ['elektronik', chi(() => 0)],
        ['auflage', chi(s => Math.log(s))],
        ...(b > 0 ? [['strahler', chi(s => b * s) + 4]] : [])
      ].sort((p, q) => p[1] - q[1]);
    return { P, art: A[1][1] - A[0][1] > 6 ? A[0][0] : '' };
  }
  // ---------- Querprofil bei Mehrkanalmessern: Keil (schräg) und Balligkeit (Bogen) über die Breite ----------
  function quer(E) {
    const K = E.KN.map(k => ({ x: E.N.get(k), y: mean(E.G.filter(g => g.k === k && g.s > 0).map(g => g.p)) })).filter(q => isFinite(q.y));
    if (K.length < 8) return null;
    const a = Math.min(...K.map(q => q.x)),
      b = Math.max(...K.map(q => q.x)),
      X = K.map(q => ((q.x - a) / (b - a)) * 2 - 1),
      Y = K.map(q => q.y),
      my = mean(Y),
      ss = Y.reduce((s, y) => s + (y - my) ** 2, 0);
    if (!(ss > 0)) return null;
    // Legendre-Polynome 1 und 2, orthogonalisiert auf den vorhandenen Kanälen
    const mx = mean(X),
      P1 = X.map(x => x - mx),
      s1 = P1.reduce((s, x) => s + x * x, 0),
      Q = X.map(x => x * x),
      mq = mean(Q),
      c = P1.reduce((s, x, i) => s + x * Q[i], 0) / s1,
      P2 = Q.map((q, i) => q - mq - c * P1[i]),
      s2 = P2.reduce((s, x) => s + x * x, 0),
      k1 = P1.reduce((s, x, i) => s + x * Y[i], 0) / s1,
      k2 = P2.reduce((s, x, i) => s + x * Y[i], 0) / s2,
      l = med(E.G.filter(g => g.l && g.s > 0).map(g => (g.l / g.s) * 100)) || 0.1;
    const o = { keil: 2 * k1, ball: k2, rk: (k1 * k1 * s1) / ss, rb: (k2 * k2 * s2) / ss, l };
    o.k = o.rk > 0.6 && Math.abs(o.keil) > 0.6 * l;
    o.b = o.rb > 0.6 && Math.abs(o.ball) > 0.4 * l;
    return o;
  }
  // ---------- Messzeit: Rauschen sinkt mit der Wurzel der Zeit. Ziel: zwei Standardabweichungen höchstens die halbe Toleranz ----------
  function messzeit(E) {
    let v = 0,
      s = null;
    for (const x of E.SW) {
      const g = E.G.filter(q => q.s === x && q.sd != null && q.l),
        df = g.reduce((a, q) => a + q.n - 1, 0);
      if (df < 4) continue;
      const r = Math.sqrt(g.reduce((a, q) => a + (q.sd / q.l) ** 2 * (q.n - 1), 0) / df);
      if (r > v) {
        v = r;
        s = x;
      }
    }
    if (!s) return null;
    const f = (v / 0.25) ** 2,
      t = med(E.M.map(m => m.it).filter(x => x > 0));
    return { f, s, ist: t, soll: t ? Math.ceil((t * f) / 100) * 100 : null, gut: f <= 1 };
  }
  // ---------- Strahleralter ----------
  // Halbwertszeiten in Jahren
  const ISO = { 'Am-241': 432.6, 'Cs-137': 30.05, 'Kr-85': 10.74, 'Sr-90': 28.8, 'Pm-147': 2.62, 'Co-60': 5.27 };
  function strahler(o, heute = Date.now()) {
    const h = ISO[o.iso],
      t = Date.parse(o.d);
    if (!h || !isFinite(t) || t > heute) return null;
    const j = (heute - t) / TAG / 365.25,
      a = 0.5 ** (j / h);
    return { j, a, jahr: 1 - 0.5 ** (1 / h), soll: o.mv > 0 ? o.mv * a : null, diff: o.mv > 0 && o.ist > 0 ? (o.ist / (o.mv * a) - 1) * 100 : null };
  }
  // ---------- Trend über die Besuche: nur wenn die Richtung statistisch gesichert ist ----------
  // P: [{t: Zeit in ms, v: Abweichung in %}], g: Grenze in %
  function trend(P, g) {
    P = P.filter(p => isFinite(p.t) && p.v != null && isFinite(p.v)).sort((a, b) => a.t - b.t);
    const n = P.length;
    if (n < 3 || P[n - 1].t - P[0].t < 60 * TAG) return null;
    const X = P.map(p => (p.t - P[0].t) / TAG / 365.25),
      Y = P.map(p => p.v),
      mx = mean(X),
      my = mean(Y),
      sx = X.reduce((s, x) => s + (x - mx) ** 2, 0),
      b = X.reduce((s, x, i) => s + (x - mx) * (Y[i] - my), 0) / sx,
      r = X.reduce((s, x, i) => s + (Y[i] - my - b * (x - mx)) ** 2, 0),
      se = Math.sqrt(r / (n - 2) / sx),
      sicher = Math.abs(b) > faktor(n - 2) * se && Math.abs(b) * (X[n - 1] - X[0]) > 0.2 * (g || 0.1),
      y1 = my + b * (X[n - 1] - mx);
    let wann = null;
    if (sicher && g > 0) {
      const z = (Math.sign(b) * g - y1) / b;
      if (z >= 0 && z < 10) wann = P[n - 1].t + z * 365.25 * TAG;
    }
    return { b, sicher, wann, schon: g > 0 && Math.abs(y1) > g };
  }
  // ---------- Vorschau: So sähe die Messung mit den vorgeschlagenen BS-Faktoren aus ----------
  function nach(E) {
    const q = new Map(E.KA.map(k => [k.k, k.lohnt ? 1 + k.mi / 100 : 1])),
      neu = x => {
        const i = (x.i ?? x.m) / q.get(x.k),
          d = i - x.s;
        return { ...x, ...(x.i != null ? { i } : { m: i }), d, p: x.s ? (d / x.s) * 100 : null, aus: undefined };
      },
      M = E.M.map(x => {
        const y = neu(x);
        y.aus = y.l != null && Math.abs(y.d) > y.l + 1e-6;
        return y;
      }),
      G = E.G.map(x => {
        const y = neu(x);
        y.aus = M.filter(m => m.k === y.k && Math.abs(m.s - y.s) < 1e-4 && m.aus).length;
        return y;
      });
    return { ...E, M, G, aus: M.filter(m => m.aus).length };
  }
  // ---------- Dokumentnummer: gleiche Messwerte und gleiche Toleranz ergeben immer dieselbe Nummer ----------
  function nummer(LE, tag) {
    let h = 0x811c9dc5;
    const s = LE.map(E => [E.tol, ...E.M.map(m => [m.k, ...(m.h || [m.s, m.i])])].join(';')).join('|');
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
    return 'M' + tag + '-' + (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
  }
  // Zertifikat eines Blechsatzes am Messtag: d Kalibrierdatum, mon Gültigkeit in Monaten
  function gueltig(kal, mon, tag) {
    const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(kal || '');
    if (!m || !isFinite(tag)) return null;
    const a = Date.UTC(+m[1], +m[2] - 1, +m[3]),
      z = new Date(a);
    z.setUTCMonth(z.getUTCMonth() + (mon > 0 ? +mon : 12));
    return { ok: tag < +z + TAG && tag >= a, bis: +z, vor: tag < a };
  }
  return { nummer, gueltig, gerade, linear, faktor, unsicher, urteil, nurBlech, quellen, drehtest, drifttest, rauschen, quer, messzeit, strahler, trend, nach, ISO };
})();
