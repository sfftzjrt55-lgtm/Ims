/* Service Tool – Bleche wichten und Fehler trennen: gemeinsame gewichtete Ausgleichsrechnung über alle Stapel.
   Unbekannt sind der Fehler jedes Blechs (µm), Nullpunkt (µm), Abgleich (%), Bogen der Kennlinie (%) und Drift (%).
   Rechnet nur, zeigt nichts an. Dicken in µm, Abweichungen in %. */
window.IMSWicht = (() => {
  'use strict';
  const mean = a => a.reduce((s, x) => s + x, 0) / a.length,
    // Wie stark dürfen die Anlagenfehler höchstens sein? Weite Vorgaben, damit die Messung entscheidet
    VOR = { null: 5, abgl: 5, bogen: 0.3, drift: 2 },
    NG = 7;
  // Spalten der Anlage je Messung: Nullpunkt, Abgleich, vier Formen der Kennlinie, Drift
  const kurve = (S, a, b) => {
    const u = b > a ? (2 * (Math.log(S) - Math.log(a))) / (Math.log(b) - Math.log(a)) - 1 : 0,
      s = S / b;
    return [4 * s * (1 - s), 2 * s - 1, (3 * u * u - 1) / 2, (5 * u ** 3 - 3 * u) / 2];
  };
  const chol = A => {
    const n = A.length,
      L = A.map(r => new Float64Array(r.length));
    for (let i = 0; i < n; i++)
      for (let j = 0; j <= i; j++) {
        let s = A[i][j];
        for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
        if (i === j) {
          if (!(s > 0)) return null;
          L[i][i] = Math.sqrt(s);
        } else L[i][j] = s / L[j][j];
      }
    return L;
  };
  // Kehrmatrix einer symmetrischen, positiven Matrix
  const kehr = A => {
    const L = chol(A),
      n = A.length;
    if (!L) return null;
    const C = A.map(() => new Float64Array(n));
    for (let c = 0; c < n; c++) {
      const y = new Float64Array(n);
      for (let i = c; i < n; i++) {
        let s = i === c ? 1 : 0;
        for (let k = c; k < i; k++) s -= L[i][k] * y[k];
        y[i] = s / L[i][i];
      }
      for (let i = n - 1; i >= 0; i--) {
        let s = y[i];
        for (let k = i + 1; k < n; k++) s -= L[k][i] * C[k][c];
        C[i][c] = s / L[i][i];
      }
    }
    return C;
  };
  // B: [[Name, Dicke, Unsicherheit 1 s in µm]], q: {b: Namen, t: Zeit 0..1}
  const zeile = (B, ix, q, lo, hi) => {
    const x = new Float64Array(B.length + NG);
    let S = 0;
    for (const b of q.b) S += B[ix.get(b)][1];
    // Blech in Wirklichkeit dicker: Die Anlage zeigt gegen den eingetragenen Sollwert mehr an
    for (const b of q.b) x[ix.get(b)] = 100 / S;
    const g = B.length;
    x[g] = 100 / S;
    x[g + 1] = 1;
    kurve(S, lo, hi).forEach((v, i) => (x[g + 2 + i] = v));
    x[g + 6] = (q.t ?? 0.5) - 0.5;
    return { x, S };
  };
  const vorgabe = B => [...B.map(b => 1 / b[2] ** 2), 1 / VOR.null ** 2, 1 / VOR.abgl ** 2, ...Array(4).fill(1 / VOR.bogen ** 2), 1 / VOR.drift ** 2];
  const spanne = (B, ix, R) => {
    const S = R.map(q => q.b.reduce((s, b) => s + B[ix.get(b)][1], 0));
    return [Math.min(...S), Math.max(...S)];
  };
  // R: [{b, y: Abweichung in % gegen die eingetragene Dicke, n: Zahl der Einzelwerte, t}]
  function loese(R, B, o = {}) {
    const ix = new Map(B.map((b, i) => [b[0], i]));
    R = R.filter(r => r.b.length && r.b.every(b => ix.has(b)) && isFinite(r.y));
    if (R.length < 3) return null;
    const [lo, hi] = spanne(B, ix, R),
      Z = R.map(r => zeile(B, ix, r, lo, hi)),
      m = B.length + NG,
      P = vorgabe(B),
      n = R.length;
    let sr = o.sr || 0.015,
      C,
      th,
      fg = 0;
    for (let it = 0; it < 12; it++) {
      const A = Array.from({ length: m }, (_, i) => {
          const r = new Float64Array(m);
          r[i] = P[i];
          return r;
        }),
        v = new Float64Array(m);
      Z.forEach(({ x }, k) => {
        const w = 1 / sr ** 2;
        for (let i = 0; i < m; i++)
          if (x[i]) {
            v[i] += w * x[i] * R[k].y;
            for (let j = 0; j < m; j++) A[i][j] += w * x[i] * x[j];
          }
      });
      C = kehr(A);
      if (!C) return null;
      th = C.map(r => r.reduce((s, c, j) => s + c * v[j], 0));
      // Streuung aus dem Rest: so viele Freiheitsgrade, wie die Messung nicht für Unbekannte verbraucht
      let rss = 0,
        sp = 0;
      Z.forEach(({ x }, k) => {
        const f = x.reduce((s, q, i) => s + q * th[i], 0);
        rss += (R[k].y - f) ** 2;
        let h = 0;
        for (let i = 0; i < m; i++) if (x[i]) for (let j = 0; j < m; j++) h += x[i] * C[i][j] * x[j];
        sp += h / sr ** 2;
      });
      fg = n - sp;
      if (!(fg > 0.5)) break;
      const neu = Math.max(0.003, Math.min(0.5, Math.sqrt(rss / fg)));
      if (Math.abs(neu - sr) < 1e-5) break;
      sr = neu;
    }
    // Wenige Freiheitsgrade: vorsichtigerer Faktor statt 2
    const k = fg > 20 ? 2 : fg > 8 ? 2.3 : fg > 4 ? 2.8 : 3.3,
      g = B.length,
      U = i => k * Math.sqrt(Math.max(0, C[i][i])),
      kontrast = w => {
        const v = w.reduce((s, [i, a]) => s + a * th[i], 0);
        let q = 0;
        for (const [i, a] of w) for (const [j, b] of w) q += a * b * C[i][j];
        return { v, U: k * Math.sqrt(Math.max(0, q)) };
      },
      SS = Z.map(z => z.S),
      ku = s => {
        const c = kurve(s, lo, hi);
        return [
          [g + 2, c[0]],
          [g + 3, c[1]],
          [g + 4, c[2]],
          [g + 5, c[3]]
        ];
      },
      // Bogen: wie weit liegt die Mitte des Bereichs neben der Verbindung der Enden?
      bogen = (() => {
        let best = { v: 0, U: 0, s: lo };
        for (let i = 1; i < 12; i++) {
          const f = i / 12,
            s = lo * (hi / lo) ** f,
            q = (s - lo) / (hi - lo || 1),
            r = kontrast([...ku(s), ...ku(lo).map(([j, a]) => [j, -a * (1 - q)]), ...ku(hi).map(([j, a]) => [j, -a * q])]);
          if (Math.abs(r.v) > Math.abs(best.v) || !best.U) best = { ...r, s };
        }
        return best;
      })(),
      // Sampleset-Faktor: Anzeige des Messsystems geteilt durch mechanische Dicke. Dicke Stapel zählen mehr,
      // denn dort macht ein Fehler von 1 µm am Blech am wenigsten aus
      sw = SS.reduce((s, x) => s + x * x, 0),
      mk = [0, 1, 2, 3].map(i => SS.reduce((s, x) => s + kurve(x, lo, hi)[i] * x * x, 0) / sw),
      f = kontrast([[g + 1, 1], ...mk.map((a, i) => [g + 2 + i, a])]);
    const rest = R.map((r, i) => ({ ...r, S: SS[i], r: r.y - Z[i].x.reduce((s, q, j) => s + q * th[j], 0) }));
    return {
      n,
      fg,
      sr,
      k,
      lo,
      hi,
      rest,
      bleche: B.map((b, i) => ({ n: b[0], m: b[1], d: th[i], U: U(i), g: b[1] + th[i], f: 1 + th[i] / b[1], z: R.filter(r => r.b.includes(b[0])).length })),
      null: { v: th[g], U: U(g) },
      abgl: f,
      bogen,
      drift: { v: th[g + 6], U: U(g + 6) },
      faktor: { f: 1 + f.v / 100, U: f.U / 100 }
    };
  }
  // ---------- Welche Stapel verraten am meisten? ----------
  // Gieriger Aufbau: Jede neue Messung ist die, nach der die Unsicherheit am stärksten sinkt
  const zufall = s => () => (s = (s * 48271) % 2147483647) / 2147483647;
  function kandidaten(P, max, lang) {
    const r = zufall(12345),
      n = P.length,
      M = new Map(),
      add = b => {
        const t = b.reduce((s, i) => s + P[i][1], 0);
        if (b.length && t <= max) M.set([...b].sort((x, y) => x - y).join(), b);
      };
    P.forEach((_, i) => add([i]));
    for (let i = 0; i < 700 && n > 1; i++) {
      const z = 2 + Math.floor(r() * (Math.min(n, lang) - 1)),
        s = new Set();
      while (s.size < Math.min(z, n)) s.add(Math.floor(r() * n));
      add([...s]);
    }
    return [...M.values()].map(b => [...b].sort((x, y) => x - y));
  }
  function such(B, fest, N, o) {
    const ix = new Map(B.map((b, i) => [b[0], i])),
      K = kandidaten(B, o.bis * 1.03, o.lang || 7).map(b => ({ b: b.map(i => B[i][0]) })),
      R0 = fest.length ? spanne(B, ix, fest) : [Infinity, 0],
      lo = Math.min(R0[0], ...B.map(b => b[1])),
      hi = Math.max(R0[1], Math.min(o.bis, B.reduce((s, b) => s + b[1], 0))),
      s2 = 0.012 ** 2 / 2,
      m = B.length + NG,
      C = vorgabe(B).map((p, i) => {
        const r = new Float64Array(m);
        r[i] = 1 / p;
        return r;
      });
    // Drift ist durch den zweiten, rückwärts gemessenen Durchgang getrennt
    C[m - 1][m - 1] = 1e-12;
    const w = o.gew || [...B.map(b => 1 / b[1] ** 2), 0, 0, 0, 0, 0, 0, 0],
      X = K.map(q => zeile(B, ix, q, lo, hi).x),
      // Die meisten Einträge sind null: nur die belegten Spalten rechnen. Bei 120 Blechen spart das auf dem Handy viele Sekunden
      mal = x => {
        const J = [],
          v = new Float64Array(m);
        for (let j = 0; j < m; j++) if (x[j]) J.push(j);
        for (let i = 0; i < m; i++) {
          let t = 0;
          const r = C[i];
          for (const j of J) t += r[j] * x[j];
          v[i] = t;
        }
        let q = s2;
        for (const j of J) q += x[j] * v[j];
        return [v, q];
      },
      nimm = x => {
        const [v, q] = mal(x);
        for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) C[i][j] -= (v[i] * v[j]) / q;
      },
      wert = x => {
        const [v, q] = mal(x);
        let t = 0;
        for (let i = 0; i < m; i++) if (w[i]) t += w[i] * v[i] * v[i];
        return t / q;
      };
    for (const q of fest) nimm(zeile(B, ix, q, lo, hi).x);
    const out = [],
      da = new Set(fest.map(q => [...q.b].sort().join()));
    const KY = K.map(q => [...q.b].sort().join()),
      offen = o.jedes ? new Set(B.filter(b => b[1] <= o.bis * 1.03).map(b => b[0])) : null;
    while (out.length < N) {
      let b = -1,
        bw = -1;
      // Jedes Blech kommt mindestens einmal vor: Reichen die restlichen Messungen gerade noch, geht es nur um die fehlenden Bleche
      const eng = offen && offen.size && offen.size >= N - out.length;
      K.forEach((q, i) => {
        if (da.has(KY[i]) || (eng && q.b.filter(x => offen.has(x)).length !== 1)) return;
        // Weniger Bleche sind schneller aufgelegt: bei fast gleichem Nutzen gewinnt der kleinere Stapel
        const z = wert(X[i]) * (1 - 0.01 * q.b.length);
        if (z > bw) {
          bw = z;
          b = i;
        }
      });
      if (b < 0) break;
      da.add(KY[b]);
      nimm(X[b]);
      out.push(K[b]);
      if (offen) for (const x of K[b].b) offen.delete(x);
    }
    return out;
  }
  const mitS = (P, u) => P.map(p => [p[0], p[1], Math.max(0.005, u(p[1]))]),
    summe = (P, b) => {
      const d = new Map(P.map(p => [p[0], p[1]]));
      return +b.reduce((s, x) => s + d.get(x), 0).toFixed(6);
    },
    // Gleiche Sollwerte nicht direkt hintereinander, sonst lassen sie sich in der Datei nicht unterscheiden
    ordne = L => {
      L = [...L].sort((a, b) => a.t - b.t);
      for (let i = 1; i < L.length; i++)
        if (Math.abs(L[i].t - L[i - 1].t) < 0.03) {
          const j = L.findIndex((q, k) => k > i && Math.abs(q.t - L[i].t) >= 0.03);
          if (j > 0) L.splice(i, 0, ...L.splice(j, 1));
        }
      return L;
    };
  const stufen = n => [n + 1, n + Math.max(3, Math.round(n * 0.2)), n + Math.max(6, Math.round(n * 0.5))];
  // Plan zum Wichten. u(Dicke): Genauigkeit des Blechs als 1 s in µm
  function plan(P, N, bis, u) {
    const B = mitS(P, u),
      L = such(B, [], N, { bis, lang: 7, jedes: true });
    return ordne(L.map(q => ({ t: summe(P, q.b), b: P.filter(p => q.b.includes(p[0])).map(p => p[0]) })));
  }
  // Kontrollmessungen aus demselben Satz: andere Bleche mit fast gleicher Dicke, einzeln aufgelegt.
  // Zeigen sie denselben Fehler, liegt es an der Anlage, sonst an dem Blech, das sonst immer dabei ist
  function kontrolle(P, fest) {
    const n = new Map(P.map(p => [p[0], fest.filter(q => q.b.includes(p[0])).length])),
      da = P.filter(p => n.get(p[0]) > 0),
      out = [],
      einzeln = x => fest.some(q => q.b.length === 1 && q.b[0] === x) || out.some(q => q.b[0] === x),
      nimm = (g, k) => {
        if (!g) return;
        // Der Sollwert muss sich von allen anderen Messungen unterscheiden, sonst ist die Datei nicht eindeutig
        P.filter(p => p[0] !== g[0] && Math.abs(p[1] - g[1]) <= g[1] * 0.1 && !einzeln(p[0]) && !fest.some(q => Math.abs(q.t - p[1]) < 0.03))
          .sort((a, b) => n.get(a[0]) - n.get(b[0]) || Math.abs(a[1] - g[1]) - Math.abs(b[1] - g[1]))
          .slice(0, k)
          .forEach(p => out.push({ t: p[1], b: [p[0]], ko: 1 }));
      };
    if (!da.length) return out;
    const mn = Math.min(...da.map(p => p[1])),
      viel = L => L.reduce((a, p) => (!a || n.get(p[0]) > n.get(a[0]) ? p : a), null);
    nimm(viel(da.filter(p => p[1] <= mn * 1.1)), 2);
    nimm(viel(da.filter(p => p[1] > mn * 3)), 1);
    return out;
  }
  // ---------- Messdatei den Stapeln zuordnen ----------
  // E: Ergebnis aus mess.js. Gleiche Sollwerte werden nach der Reihenfolge verteilt: erster Durchgang vorwärts, zweiter rückwärts
  function zuordnen(E, plan, mechanisch) {
    const n = plan.length,
      je = new Map();
    for (const m of E.M) {
      if (!je.has(m.k)) je.set(m.k, []);
      je.get(m.k).push(m);
    }
    const T = Array.from({ length: 2 * n }, () => []),
      nah = (a, b) => Math.abs(a - b) <= Math.max(0.03, b * 2e-5);
    let art = 'soll',
      fremd = new Set();
    for (const L of je.values()) {
      L.sort((a, b) => (a.t != null && b.t != null && a.t !== b.t ? a.t - b.t : a.qi - b.qi || a.j - b.j));
      const G = new Map();
      let gut = true;
      for (const m of L) {
        const s = m.s0 ?? m.s,
          i = plan.reduce((a, p, j) => (nah(s, p.t) && (a < 0 || Math.abs(s - p.t) < Math.abs(s - plan[a].t) - 1e-9) ? j : a), -1);
        if (i < 0) {
          fremd.add(+s.toFixed(4));
          gut = false;
          continue;
        }
        const key = plan[i].t.toFixed(2);
        if (!G.has(key)) G.set(key, []);
        G.get(key).push(m);
      }
      if (!gut && (L.length % n === 0) && L.length) {
        // Andere Sollwerte eingetippt, aber Zahl und Reihenfolge passen
        const q = L.length / n,
          zwei = q >= 2 && q % 2 === 0,
          r = zwei ? q / 2 : q,
          F = zwei ? [...plan.keys(), ...[...plan.keys()].reverse().map(i => i + n)] : [...plan.keys()];
        const hin = F.every((f, i) => L.slice(i * r, (i + 1) * r).every(m => Math.abs(m.i - plan[f % n].t) <= plan[f % n].t * 0.03 + 2));
        if (hin) {
          art = 'folge';
          F.forEach((f, i) => T[f].push(...L.slice(i * r, (i + 1) * r)));
          fremd = new Set();
          continue;
        }
      }
      for (const [key, A] of G) {
        const I = [...plan.keys()].filter(i => plan[i].t.toFixed(2) === key),
          voll = [...I, ...[...I].reverse().map(i => i + n)],
          F = A.length >= voll.length ? voll : I;
        A.forEach((m, j) => {
          const f = F[Math.min(F.length - 1, Math.floor((j * F.length) / A.length))];
          T[f].push(m);
        });
      }
    }
    const kn = je.size,
      al = E.M.length ? Math.max(...E.M.map(m => m.o)) : 1,
      R = [];
    T.forEach((A, f) => {
      if (!A.length) return;
      const p = plan[f % n],
        S = mechanisch ? mechanisch(p) : p.t,
        K = new Map();
      for (const m of A) {
        if (!K.has(m.k)) K.set(m.k, []);
        K.get(m.k).push(m.i);
      }
      const i = mean([...K.values()].map(mean));
      R.push({ b: p.b, i: f % n, d: f < n ? 1 : 2, S, ist: i, y: ((i - S) / S) * 100, n: A.length, kan: K.size, t: mean(A.map(m => m.o)) / (al || 1), z: A[0].t });
    });
    const da = new Set(R.map(r => r.i)),
      fehlt = [...plan.keys()].filter(i => !da.has(i));
    return { R, fehlt, fremd: [...fremd].sort((a, b) => a - b), art, zwei: R.some(r => r.d === 2), kn };
  }
  // ---------- Fehler trennen: normale Messung mit bekannten Stapeln ----------
  // Jede mögliche Ursache wird allein durchgerechnet. Übrig bleibt, was das Muster erklärt. Erklären es mehrere gleich gut, werden alle genannt
  function trenne(E, plan, P, tol, Rue) {
    const zeilen = (Q, dt, da) => {
        const W = new Map();
        for (const m of Q.M) {
          const p = window.IMSAna.imPlan(plan, m.s, Math.max(0.05, m.s * 1e-3));
          if (!p || !p.b || !p.b.length || m.p == null || m.out) continue;
          const k = plan.indexOf(p) + '|' + m.n;
          if (!W.has(k)) W.set(k, { p, A: [] });
          W.get(k).A.push(m);
        }
        return [...W.values()].map(({ p, A }) => ({ p, b: p.b, S: p.t, y: med(A.map(m => m.p)), n: A.length, t: da + mean(A.map(m => m.o)) * dt }));
      };
    if (!E.M.length || !plan.length || !P.length) return null;
    const R = [...zeilen(E, Rue ? 0.5 : 1, 0), ...(Rue ? zeilen(Rue, 0.5, 0.5) : [])],
      n = R.length,
      g = tol > 0 ? tol : 0.1;
    if (new Set(R.map(r => r.S)).size < 3) return null;
    // Reine Wiederholstreuung aus gleichen Stapeln, ohne Anteil einer gleichmäßigen Drift
    const je = new Map();
    for (const r of R) je.set(r.p, [...(je.get(r.p) || []), r]);
    const mehr = [...je.values()].filter(L => L.length > 1),
      zeit = mehr.length > 1 && Math.max(...mehr.flatMap(L => [Math.max(...L.map(r => r.t)) - Math.min(...L.map(r => r.t))])) > 0.4,
      lo = Math.min(...R.map(r => r.S)),
      hi = Math.max(...R.map(r => r.S)),
      d0 = new Map(P.map(p => [p[0], p[1]])),
      zwei = R.some(r => r.p.s === 2) && R.some(r => r.p.s !== 2),
      be = [...new Set(R.flatMap(r => r.b))].filter(b => d0.has(b)),
      H = [
        { k: 'null', X: R.map(r => [100 / r.S]) },
        { k: 'abgl', X: R.map(() => [1]) },
        { k: 'bogen', X: R.map(r => (c => [c[0], c[2]])(kurve(r.S, lo, hi))) },
        ...(zeit ? [{ k: 'drift', X: R.map(r => [r.t, 1]) }] : []),
        // Zwei Blechsätze: Liegt nur einer daneben?
        ...(zwei ? [1, 2].map(n => ({ k: 'satz', b: n, X: R.map(r => [(r.p.s === 2 ? 2 : 1) === n ? 1 : 0]) })) : []),
        ...be.map(b => ({ k: 'blech', b, X: R.map(r => [r.b.includes(b) ? 100 / r.S : 0]) }))
      ],
      // Ohne eigene Ursache: Alle Bleche weichen im Rahmen ihrer Genauigkeit etwas ab
      KEIN = { k: 'bleche', X: R.map(() => []) };
    // Streuung: aus den Wiederholungen, mindestens aber 0,006 %, damit zwei zufällig gleiche Werte nichts vortäuschen
    let q = 0,
      f = 0;
    const dm = zeit
      ? (() => {
          // Steigung aus den Wiederholungen desselben Stapels, unabhängig von allen Blechen
          let o = 0,
            u = 0;
          for (const A of mehr) {
            const mt = mean(A.map(r => r.t)),
              my = mean(A.map(r => r.y));
            for (const r of A) {
              o += (r.t - mt) * (r.y - my);
              u += (r.t - mt) ** 2;
            }
          }
          return u > 0 ? o / u : 0;
        })()
      : 0;
    for (const A of mehr) {
      const z = A.map(r => r.y - dm * r.t),
        m = mean(z);
      q += z.reduce((s, x) => s + (x - m) ** 2, 0);
      f += A.length - 1;
    }
    const s = Math.max(0.006, f > 1 ? Math.sqrt(q / f) : 0.015);
    // Jede Erklärung wird mit der Annahme verglichen, dass zusätzlich alle Bleche ein wenig ungenau sind. Wie sehr, bestimmen die Messwerte selbst,
    // höchstens so viel wie die angegebene Genauigkeit. Je kleiner pt, desto besser passt die Erklärung (Likelihood-Vergleich)
    const du = new Map(P.map(p => [p[0], p[2] > 0 ? p[2] : 0.5])),
      z0 = be.map(b => R.map(r => (r.b.includes(b) ? (100 / r.S) * du.get(b) : 0))),
      best = new Map();
    for (const w of [0, 0.02, 0.04, 0.07, 0.12, 0.2, 0.35, 0.6, 1]) {
      const V = Array.from({ length: n }, (_, i) => Float64Array.from({ length: n }, (_, j) => (i === j ? s * s : 0) + w * w * z0.reduce((q, z) => q + z[i] * z[j], 0))),
        T = chol(V);
      if (!T) continue;
      const ld = T.reduce((q, r, i) => q + 2 * Math.log(r[i]), 0) - 2 * n * Math.log(s),
        glatt = v => {
          const o = new Float64Array(n);
          for (let i = 0; i < n; i++) {
            let q = v[i];
            for (let j = 0; j < i; j++) q -= T[i][j] * o[j];
            o[i] = q / T[i][i];
          }
          return o;
        },
        yw = glatt(R.map(r => r.y));
      for (const h of [KEIN, ...H]) {
        const m = h.X[0].length,
          S = Array.from({ length: m }, (_, i) => glatt(h.X.map(x => x[i]))),
          A = Array.from({ length: m }, (_, i) => Float64Array.from({ length: m }, (_, j) => S[i].reduce((q, x, k) => q + x * S[j][k], 0) + (i === j ? 1e-9 : 0))),
          C = m ? kehr(A) : [];
        if (!C) continue;
        const v = S.map(q => q.reduce((o, x, k) => o + x * yw[k], 0)),
          th = C.map(r => r.reduce((q, c, j) => q + c * v[j], 0)),
          chi = yw.reduce((q, y, k) => q + (y - S.reduce((o, x, i) => o + x[k] * th[i], 0)) ** 2, 0),
          pt = chi + ld + 2 * m;
        if (!best.has(h) || pt < best.get(h).pt) best.set(h, { ...h, th, C, chi, pt, w });
      }
    }
    const L = [...best.values()].sort((a, b) => a.pt - b.pt),
      // Eine Drift, die kaum steigt, ist keine: Sie würde sonst jeden gleichmäßigen Versatz mit erklären
      echt = h => h.k !== 'drift' || Math.abs(h.th[0]) >= g / 2,
      top = L.find(echt),
      groß = Math.max(...[...je.values()].map(A => Math.abs(mean(A.map(r => r.y))))),
      ruhig = groß <= g / 2 && Math.abs(dm) <= g / 2,
      klar = !ruhig && top.chi < n + 4 * Math.sqrt(2 * n);
    // Gleich gut: Der Unterschied ist kleiner als das, was Streuung allein ausmacht
    let U = klar ? L.filter(h => echt(h) && h.pt - top.pt < 6 && h.chi < n + 4 * Math.sqrt(2 * n)) : [];
    if (U.some(h => h.k === 'bleche'))
      U = U.every(h => /^blech/.test(h.k)) ? [U.find(h => h.k === 'bleche')] : U.filter(h => h.k !== 'bleche');
    const wert = h => {
        if (!h.th.length) return { v: 0, U: 0 };
        const sd = Math.sqrt(h.C[0][0]) * 2;
        return h.k === 'bogen' ? { v: bogenMax(h.th, lo, hi), U: sd } : { v: h.th[0], U: sd };
      },
      von = k => {
        const h = L.find(h => h.k === k);
        return h ? wert(h) : null;
      };
    return {
      n,
      s,
      g,
      ruhig,
      klar,
      // Außer der genannten Ursache sind auch die übrigen Bleche spürbar ungenau
      mehr: klar && top.k === 'blech' && Math.min(...be.map(b => d0.get(b) / (top.w * du.get(b) || 1e-9))) < 200 / g,
      ur: U.map(h => ({ k: h.k, b: h.b, ...wert(h) })),
      drift: zeit ? von('drift') : null,
      null: von('null'),
      abgl: von('abgl'),
      bogen: von('bogen'),
      bleche: L.filter(h => h.k === 'blech').map(h => ({ b: h.b, ...wert(h) })),
      groß,
      zeit,
      zwei
    };
  }
  const med = a => {
      const s = [...a].sort((p, q) => p - q),
        n = s.length;
      return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2;
    },
    bogenMax = (th, lo, hi) => {
      let b = 0;
      for (let i = 0; i <= 20; i++) {
        const c = kurve(lo * (hi / lo) ** (i / 20), lo, hi),
          v = th[0] * c[0] + th[1] * c[2];
        if (Math.abs(v) > Math.abs(b)) b = v;
      }
      return b;
    };
  return { loese, plan, kontrolle, zuordnen, trenne, stufen, ordne };
})();
