/* Service Tool 2.19 – Gegenprüfung der Messwerte: rechnet alles ein zweites Mal auf einem anderen Weg (exakte Ganzzahlen statt Kommazahlen), vergleicht mit den Abweichungen in der Datei des Messsystems und sucht Doppeltes. Benutzt absichtlich nichts aus mess.js. */
window.IMSPruef = (() => {
  'use strict';
  // Text → exakte Zahl: [ganze Zahl, Nachkommastellen]
  function dez(t) {
    let s = String(t ?? '')
      .replace(/[\s\u00a0]/g, '')
      .replace(/\u2212/g, '-')
      .replace(/^[<>≈~±]/, '')
      .replace(/[a-zA-ZµμΩ°%²/]+$/, '');
    if (!s) return null;
    const p = s.lastIndexOf('.'),
      k = s.lastIndexOf(',');
    if (p >= 0 && k >= 0) s = k > p ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else s = s.replace(',', '.');
    let e = 0;
    const x = /^([-+]?[\d.]+)[eE]([-+]?\d{1,2})$/.exec(s);
    if (x) {
      s = x[1];
      e = +x[2];
    }
    const m = /^([-+]?)(\d*)(?:\.(\d*))?$/.exec(s);
    if (!m || !(m[2] || m[3])) return null;
    const n = BigInt((m[2] || '0') + (m[3] || '')) * (m[1] === '-' ? -1n : 1n);
    let st = (m[3] || '').length - e;
    return st < 0 ? [n * 10n ** BigInt(-st), 0] : [n, st];
  }
  // in Billionstel Millimeter (10^-12 mm)
  const FEIN = 12,
    hoch = ([n, st], eh) => {
      const z = FEIN - st - (eh === 'µm' ? 3 : 0);
      return z >= 0 ? n * 10n ** BigInt(z) : n / 10n ** BigInt(-z);
    },
    um = x => Number(x) / 1e9,
    nah = (a, b, g) => Math.abs(a - b) <= (g || 1e-6) + Math.abs(a) * 1e-9;
  const de = (x, n) => x.toLocaleString('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n });
  // Q: ausgewertete Dateien, E: Ergebnis aus mess.js, o: Toleranz
  function pruefe(Q, E, o) {
    const R = [],
      D = [],
      P = [];
    let n = 0,
      nD = 0,
      stumm = 0;
    const fehl = t => {
      if (R.length < 50) R.push(t);
    };
    if (!E || !E.M.length) return { n, nD, R, D, P, stumm, ok: true };
    // ---------- 1. Jede Messung neu ausrechnen ----------
    const je = new Map();
    for (const m of E.M) {
      const k = m.qi + '|' + m.j;
      if (!je.has(k)) je.set(k, []);
      je.get(k).push(m);
    }
    const G = new Map();
    let gelesen = 0,
      aus = 0,
      gross = null;
    Q.forEach((q, qi) => {
      const c = q.c;
      if (!q.T.cols.length || c.s < 0 || !c.k.length) return;
      q.T.D.forEach((d, j) => {
        const L = je.get(qi + '|' + j) || [],
          a = dez(d.r[c.s]);
        if (!a) {
          if (L.length) fehl(q.name + ', Zeile ' + d.z + ': Sollwert ist nicht lesbar, wurde aber verwendet');
          return;
        }
        let i = 0;
        for (const k of c.k) {
          const b = dez(d.r[k]);
          if (!b) continue;
          const m = L[i++];
          if (!m) {
            if (!c.teil) fehl(q.name + ', Zeile ' + d.z + ': Messwert fehlt in der Auswertung');
            continue;
          }
          gelesen++;
          n++;
          const s0 = hoch(a, c.eS),
            // Gewichtete Bleche: der Sollwert des Stapels, auf 0,0001 µm genau
            ge = o.soll && o.soll.find(q => Math.abs(q.t0 - um(s0)) <= Math.max(0.03, q.t0 * 2e-5)),
            s = ge ? BigInt(Math.round(ge.t * 1e4)) * 100000n : s0,
            v = hoch(b, c.eI || c.eS),
            df = v - s,
            dm = um(df),
            pr = s !== 0n ? Number((df * 1000000000n) / s) / 1e7 : null;
          if (
            !nah(m.s, um(s), 1e-9) ||
            !nah(m.i, um(v), 1e-9) ||
            !nah(m.d, dm) ||
            (m.p == null) !== (pr == null) ||
            (pr != null && !nah(m.p, pr, 2e-7))
          )
            fehl(q.name + ', Zeile ' + d.z + ': Abweichung ' + de(m.d, 3) + ' µm, Gegenrechnung ' + de(dm, 3) + ' µm');
          let g = o.tol > 0 ? (Math.abs(um(s)) * o.tol) / 100 : 0;
          if (o.art === 'b') {
            if (o.mx > 0 && (!g || g > o.mx)) g = +o.mx;
            if (o.mi > 0 && g < o.mi) g = +o.mi;
          }
          const raus = g > 0 && Math.abs(dm) > g + 1e-6;
          if (raus) aus++;
          if (raus !== m.aus && Math.abs(Math.abs(dm) - g) > 1e-5)
            fehl(q.name + ', Zeile ' + d.z + ': Urteil zur Toleranz stimmt nicht überein');
          const rel = g ? Math.abs(dm) / g : Math.abs(pr || 0) * 1e-6;
          if (!gross || rel > gross) gross = rel;
          const kk = m.k + '|' + s;
          const z = G.get(kk) || { k: m.k, s, L: [] };
          z.L.push(v);
          G.set(kk, z);
        }
      });
    });
    if (gelesen !== E.M.length) fehl('Es wurden ' + E.M.length + ' Messungen ausgewertet, die Gegenprüfung findet ' + gelesen);
    // ---------- 2. Mittelwerte, Streuung, Mittendicke, Linearität ----------
    if (G.size !== E.G.length) fehl('Zahl der Mittelwerte stimmt nicht überein');
    const M2 = new Map();
    for (const z of G.values()) {
      let su = 0n;
      for (const x of z.L) su += x;
      const nn = BigInt(z.L.length),
        mi = um((su * 1000n) / nn) / 1000,
        g = E.G.find(g => g.k === z.k && Math.abs(g.s - um(z.s)) < 1e-4);
      n++;
      if (!g || g.n !== z.L.length || !nah(g.m, mi, 1e-9)) {
        fehl(z.k + ', Soll ' + de(um(z.s), 2) + ' µm: Mittelwert stimmt nicht überein');
        continue;
      }
      M2.set(z.k + '|' + g.s, [g.s, mi, z.k, g.kn]);
      if (z.L.length > 1) {
        let q = 0n;
        for (const x of z.L) {
          const y = x * nn - su;
          q += y * y;
        }
        const sd = Math.sqrt(Number(q / (nn * nn)) / (z.L.length - 1)) / 1e9;
        if (!nah(g.sd, sd, 1e-4)) fehl(z.k + ', Soll ' + de(um(z.s), 2) + ' µm: Streuung stimmt nicht überein');
      }
    }
    for (const z of E.Z) {
      const L = [...M2.values()].filter(x => x[0] === z.s && (!E.multi || (x[3] >= E.mv && x[3] <= E.mb)));
      n++;
      if (L.length !== z.n || !nah(z.m, L.reduce((a, x) => a + x[1], 0) / L.length, 1e-8))
        fehl('Soll ' + de(z.s, 2) + ' µm: ' + (E.multi ? 'Mittendicke' : 'Dicke') + ' stimmt nicht überein');
    }
    if (E.multi)
      for (const z of E.ZA) {
        const L = [...M2.values()].filter(x => x[0] === z.s);
        n++;
        if (L.length !== z.n || !nah(z.m, L.reduce((a, x) => a + x[1], 0) / L.length, 1e-8))
          fehl('Soll ' + de(z.s, 2) + ' µm: Dicke über alle Kanäle stimmt nicht überein');
      }
    if (aus !== E.aus && !R.length) fehl('Zahl der Messungen außerhalb der Toleranz stimmt nicht überein');
    if (E.w && gross != null) {
      const w = E.w.l ? Math.abs(E.w.d) / E.w.l : Math.abs(E.w.p || 0) * 1e-6;
      if (!nah(w, gross, 1e-6)) fehl('Größte Abweichung stimmt nicht überein');
    }
    for (const k of E.KA) {
      if (!k.l || k.l.nlp == null) continue;
      const L = [...M2.values()].filter(x => x[2] === k.k);
      if (L.length < 3) continue;
      n++;
      const mx = L.reduce((a, x) => a + x[0], 0) / L.length,
        my = L.reduce((a, x) => a + x[1] - x[0], 0) / L.length;
      let xy = 0,
        xx = 0;
      for (const x of L) {
        xy += (x[0] - mx) * (x[1] - x[0] - my);
        xx += (x[0] - mx) ** 2;
      }
      const st = xx ? xy / xx : 0,
        nl = (Math.max(...L.map(x => Math.abs(x[1] - x[0] - my - st * (x[0] - mx)))) / Math.max(...L.map(x => x[0]))) * 100;
      if (!nah(k.l.nlp, nl, 1e-6)) fehl(k.k + ': Linearitätsfehler stimmt nicht überein');
    }
    // ---------- 3. Mit den Abweichungen vergleichen, die das Messsystem selbst in die Datei geschrieben hat ----------
    for (const q of Q) {
      const T = q.T,
        c = q.c;
      if (!T.ims || c.s < 0) continue;
      const sp = r => {
          const x = T.cols.find(x => r.test(x.name));
          return x ? x.i : -1;
        },
        A = sp(/^abs\.?\s*dev/i),
        B = sp(/^rel\.?\s*dev/i);
      if (A < 0 && B < 0) continue;
      // Auf welche Dickenspalte beziehen sich die Abweichungen der Datei? Die, bei der fast alle Zeilen passen
      const KD = [...new Set([...c.k, ...T.cols.filter(x => /^L[SWK]\b/i.test(x.name)).map(x => x.i)])];
      let best = null;
      for (const k of KD)
        for (const vz of [1, -1]) {
          const F = [];
          let g = 0;
          for (const d of T.D) {
            const s0 = dez(d.r[c.s]),
              v0 = dez(d.r[k]);
            if (!s0 || !v0) continue;
            const ek = (T.cols[k].e || c.eI) === 'mm' ? 'mm' : 'µm',
              s = hoch(s0, c.eS),
              x = um(hoch(v0, ek) - s) * vz,
              ru = (z, e) => 0.5 * 10 ** -z[1] * (e === 'mm' ? 1000 : 1),
              sl = ru(s0, c.eS) + ru(v0, ek);
            let gut = true,
              was = '';
            if (A >= 0) {
              const a = dez(d.r[A]);
              if (a) {
                g++;
                const w = Number(a[0]) / 10 ** a[1];
                if (Math.abs(w - x) > (sl + 0.5 * 10 ** -a[1]) * 1.2 + 1e-6) {
                  gut = false;
                  was = 'in der Datei ' + de(w, 2) + ' µm, gerechnet ' + de(x, 2) + ' µm';
                }
              }
            }
            if (B >= 0 && gut && s > 0n) {
              const b = dez(d.r[B]);
              if (b) {
                if (A < 0) g++;
                const w = Number(b[0]) / 10 ** b[1],
                  y = (x / um(s)) * 100;
                if (Math.abs(w - y) > ((sl / um(s)) * 100 + 0.5 * 10 ** -b[1]) * 1.2 + 1e-7) {
                  gut = false;
                  was = 'in der Datei ' + de(w, 3) + ' %, gerechnet ' + de(y, 3) + ' %';
                }
              }
            }
            if (!gut) F.push(q.name + ', Zeile ' + d.z + ': Abweichung ' + was);
          }
          if (g && (!best || F.length < best.F.length)) best = { F, g, k };
        }
      if (!best) continue;
      if (best.F.length > best.g * 0.2 && best.F.length > 1) {
        stumm++;
        continue;
      }
      nD += best.g;
      D.push(...best.F);
    }
    // ---------- 4. Doppelte Messungen, verschiedene Tage ----------
    const da = new Map();
    let dop = 0,
      erst = '';
    for (const m of E.M) {
      if (m.t == null) continue;
      const k = [m.kn ?? m.k, m.t, m.s, m.i].join('|');
      if (da.has(k) && da.get(k) !== m.qi + '|' + m.j) {
        dop++;
        erst = erst || m.k + ' um ' + new Date(m.t).toISOString().slice(11, 16) + ' Uhr';
      } else da.set(k, m.qi + '|' + m.j);
    }
    if (dop)
      P.push(
        (dop === 1 ? '1 Messung ist' : dop + ' Messungen sind') +
          ' doppelt vorhanden (zum Beispiel ' +
          erst +
          '). Ist eine Datei zweimal geladen?'
      );
    const in_ = new Map();
    for (const q of Q) {
      const k = JSON.stringify(q.T.D.map(d => d.r));
      if (q.T.D.length > 2 && in_.has(k)) P.push(in_.get(k) + ' und ' + q.name + ' haben denselben Inhalt.');
      else in_.set(k, q.name);
    }
    if (E.mitT && E.t1 - E.t0 > 3 * 864e5)
      P.push('Die Messungen liegen ' + Math.round((E.t1 - E.t0) / 864e5) + ' Tage auseinander. Gehören alle Dateien zu diesem Einsatz?');
    return { n, nD, R, D, P, stumm, ok: !R.length && !D.length && !P.length };
  }
  return { pruefe, dez };
})();
