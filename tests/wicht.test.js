// Wichten, Trennung der Ursachen und Prüfpunkte. Zufällige Bleche und Fehler, das Ergebnis wird mit der bekannten Wahrheit verglichen. Alle Zahlen erfunden.
// Aufruf: node tests/wicht.test.js [Läufe je Fall]
const { lade, ok, ende } = require('./lade');
lade('analyse.js', 'guete.js', 'mess.js', 'wicht.js', 'befund.js');
const M = IMSMess, W = IMSWicht, B = IMSBefund, Z = +process.argv[2] || 60, laut = process.argv.length > 2;
let s = 20270112;
const r = () => (s = (s * 48271) % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(6.283185307 * r()), k = (v, d) => v.toFixed(d).replace('.', ',');
const satz = (n, m, um) => [...Array(n)].map((_, i) => ['T-' + (100 + i), +(100 + r() * 1.6 - 0.8).toFixed(2), um]).concat([...Array(m)].map((_, i) => ['D-' + (200 + i), +(950 + r() * 20 - 10).toFixed(2), um])), su = (P, b, f = i => i[1]) => b.reduce((a, x) => a + f(P.find(p => p[0] === x)), 0);
// Messdateien bauen: plan [{t,b,s}], wahr: Name -> wahre Dicke, f: eingebaute Fehler, zwei Durchgänge
function messen(plan, wahr, f, K = 3, dg = 2) {
  const seq = dg === 2 ? [...plan.keys(), ...[...plan.keys()].reverse()] : [...plan.keys()], mx = Math.max(...plan.map(p => p.t)), Q = [];
  for (let c = 1; c <= K; c++) {
    const L = [M.ORD, ...seq.map((i, j) => {
      const p = plan[i], w = p.b.reduce((a, b) => a + wahr.get(b), 0) * (p.s === 2 ? 1 + (f.satz2 || 0) / 100 : 1) + (f.stapel === i ? 100 : 0);
      let y = g() * (f.sr || 0.012) + (f.abgl || 0) + (f.bogen || 0) * 4 * (w / mx) * (1 - w / mx) + (f.drift || 0) * (j / (seq.length - 1)) + (f.kanal === c ? f.kv : 0) + (f.ausr === j && c === 1 ? 0.6 : 0);
      const v = w * (1 + y / 100) + (f.null || 0), mi = 480 + j * 2;
      return [k(p.t / 1000, 5), '1', '1', k(v / 0.96, 5), k(v, 5), k(v, 5), k(v - p.t, 5), k((v / p.t - 1) * 100, 5), '0,1', '0,009', '12.01.2027', String(mi / 60 | 0).padStart(2, 0) + ':' + String(mi % 60).padStart(2, 0) + ':00', '0', '1', String(c), '25000', '1', '0', '1', '1', '1', '0,96', '1', '95', '0,94'];
    })], T = M.lese(L);
    Q.push({ id: c, name: 'K' + c + '.csv', T, c: M.rate(T) });
  }
  return Q;
}
const wahrheit = (P, um) => new Map(P.map(p => [p[0], p[1] + g() * um / 2]));
// ---------- Wichten: genauer als vorher, Unsicherheit ehrlich, Zuordnung vollständig ----------
for (const um of [1, 2]) {
  let v = 0, n = 0, c = 0, N = 0, F = 0, bad = 0;
  for (let i = 0; i < Z; i++) {
    const P = satz(9, 3, um), wahr = wahrheit(P, um), pl = W.plan(P, W.stufen(P.length)[1], 2800, () => um / 2), E = M.rechne(messen(pl, wahr, { null: g() * 0.05, abgl: g() * 0.04, drift: g() * 0.08 }), { tol: 0.1, zw: 'wart' }), z = W.zuordnen(E, pl);
    if (z.R.length !== pl.length * 2 || z.fehlt.length || z.fremd.length) { bad++; continue; }
    const e = W.loese(z.R, P.map(p => [p[0], p[1], um / 2]));
    for (const b of e.bleche) { const d = (b.g / wahr.get(b.n) - 1) * 100; v += ((b.m / wahr.get(b.n) - 1) * 100) ** 2; n += d * d; N++; if (Math.abs(b.g - wahr.get(b.n)) <= b.U + 1e-9) c++; }
    F++;
  }
  v = Math.sqrt(v / N); n = Math.sqrt(n / N);
  if (laut) console.log('Wichten ±' + um + ' µm: mechanisch', v.toFixed(3), '% gewichtet', n.toFixed(3), '% Unsicherheit deckt', (c / N * 100).toFixed(1), '%');
  ok(!bad, 'Messungen werden den Stapeln zugeordnet', bad); ok(n < v / 4, 'gewichtet mindestens viermal genauer', [v, n]); ok(c / N > 0.93, 'Unsicherheit deckt den wahren Wert', c / N);
}
// ---------- Ursachen trennen ----------
const plaene = P => { const t = P.filter(p => p[1] < 500).map(p => p[0]), d = P.filter(p => p[1] > 500).map(p => p[0]), L = [[t[0]], t.slice(0, 2), t.slice(0, 3), t.slice(0, 5), t.slice(0, 7), t.slice(0, 8), [t[0], d[0]], [...t.slice(0, 4), d[0]], [...t.slice(0, 7), d[0]], [t[0], t[1], d[0], d[1]], [...t.slice(0, 8), d[0], d[1]]].map(b => ({ b, t: +su(P, b).toFixed(4) })); return { ibn: [...L, ...W.kontrolle(P, L)], wartung: [L[0], L[3], L[6], L[10]] }; };
const lauf = (art, f, ns, um = 0.03) => {
  const P = satz(10, 3, um), wahr = wahrheit(P, um); let pl = plaene(P)[art], PP = P;
  if (typeof f === 'function') f = f(pl, P, wahr);
  if (ns === 2) { const P2 = satz(3, 2, um).map(p => [p[0] + ' (2)', p[1], um]); for (const p of P2) wahr.set(p[0], p[1] + g() * um / 2); PP = [...P, ...P2]; const a = P2.map(p => p[0]); pl = [...pl, ...[[a[0]], [a[0], a[3]], [a[3], a[4], a[1]]].map(b => ({ b, s: 2, t: +su(P2, b).toFixed(4) }))]; }
  pl = [...pl].sort((a, b) => a.t - b.t); const E = M.rechne(messen(pl, wahr, f), { tol: 0.1, zw: art === 'ibn' ? 'ibn' : 'wart', plan: pl, satz: P }), T = W.trenne(E, pl, PP.map(p => [p[0], p[1], 0.5]), 0.1, null);
  if (T) B.klaeren(E, T, ns); B.einzeln(E); const h = B.haupt(E); return { E, T, h, pl, x: { E, T, plan: pl, y: {} } };
};
const zeichen = () => (r() < 0.5 ? -1 : 1), FAELLE = [
  ['gut', () => ({}), q => !q.E.aus && !q.h, 'ibn', 1, 0.95], ['gut, Wartung', () => ({}), q => !q.E.aus && !q.h, 'wartung', 1, 0.95],
  ['Nullpunkt', () => ({ null: zeichen() * (0.3 + r() * 0.3) }), q => q.h && q.h.id === 'null' && !/oder Blech/.test(q.h.t), 'ibn', 1, 0.95],
  ['Grundblech', (pl, P, w) => { w.set(P[0][0], P[0][1] + zeichen() * (0.3 + r() * 0.3)); return {}; }, q => q.h && q.h.id === 'sollblech' && /T-100/.test(q.h.t), 'ibn', 1, 0.95],
  ['Nullpunkt, Wartung ohne Kontrolle', () => ({ null: zeichen() * 0.4 }), q => q.h && /Nullpunkt oder Blech/.test(q.h.t), 'wartung', 1, 0.95],
  ['Nullpunkt, Wartung, zwei Sätze', () => ({ null: zeichen() * 0.4 }), q => q.h && q.h.id === 'null' && !/oder Blech/.test(q.h.t), 'wartung', 2, 0.95],
  ['Grundblech, Wartung, zwei Sätze', (pl, P, w) => { w.set(P[0][0], P[0][1] + zeichen() * 0.4); return {}; }, q => q.h && q.h.id === 'sollblech', 'wartung', 2, 0.95],
  ['Abgleich, ein Satz', () => ({ abgl: zeichen() * (0.15 + r() * 0.2) }), q => q.h && q.h.id === 'versatz' && q.h.g === 'v', 'ibn', 1, 0.95],
  ['Abgleich, zwei Sätze', () => ({ abgl: zeichen() * (0.15 + r() * 0.2) }), q => q.h && q.h.id === 'versatz' && q.h.g === 'w', 'ibn', 2, 0.95],
  ['zweiter Satz falsch', () => ({ satz2: zeichen() * (0.25 + r() * 0.2) }), q => q.h && q.h.id === 'satz', 'ibn', 2, 0.95],
  ['Bogen', () => ({ bogen: zeichen() * (0.2 + r() * 0.2) }), q => q.h && q.h.id === 'krumm', 'ibn', 1, 0.95],
  ['Drift', () => ({ drift: zeichen() * (0.25 + r() * 0.2) }), q => q.h && q.h.id === 'drift', 'ibn', 1, 0.95],
  ['Kanal', () => ({ kanal: 2, kv: zeichen() * (0.2 + r() * 0.2) }), q => q.h && q.h.id === 'kanal', 'ibn', 1, 0.95],
  ['Ausreißer', () => ({ ausr: r() * 20 | 0 }), q => q.h && q.h.id === 'ausr', 'ibn', 1, 0.95],
  ['ungenaue Bleche ±1 µm', () => ({}), q => !q.h || !/^(null|krumm|versatz|drift)$/.test(q.h.id) || q.h.g === 'v', 'ibn', 1, 0.9, 1],
  ['ungenaue Bleche ±0,2 µm', () => ({}), q => !q.h || !/^(null|krumm|versatz|drift)$/.test(q.h.id) || q.h.g === 'v', 'ibn', 1, 0.9, 0.2],
  ['falscher Stapel', pl => ({ stapel: 1 + (r() * (pl.length - 2) | 0) }), q => q.h && /falsches Blech|stapel|^blech/.test(q.h.t + q.h.id), 'ibn', 1, 0.95]
];
for (const [n, f, gut, art, ns, min, um] of FAELLE) {
  let c = 0; const o = {};
  for (let i = 0; i < Z; i++) { const q = lauf(art, f.length ? f : f(), ns, um); gut(q) ? c++ : (o[q.h ? q.h.id + (q.T && q.T.klar ? ' ' + q.T.ur.map(u => u.k) : ' unklar') : 'nichts ' + q.E.P.map(p => p.id + p.st)] = (o[q.h ? q.h.id + (q.T && q.T.klar ? ' ' + q.T.ur.map(u => u.k) : ' unklar') : 'nichts ' + q.E.aus + ' ' + q.E.P.map(p => p.id + p.st)] || 0) + 1); }
  if (laut) console.log(n.padEnd(36), c + '/' + Z, c < Z ? JSON.stringify(o).slice(0, 260) : ''); ok(c / Z >= min, n + ' erkannt', [c, Z]);
}
// ---------- Prüfpunkte ----------
{ const q = lauf('ibn', {}, 1), L = B.punkte(q.x); ok(L.length === 8 && L.every(p => B.ST[p.st] && p.t && p.n), 'acht Prüfpunkte mit Text', L); ok(L.every(p => p.st === 'ok') && !B.funde(q.x).length, 'gute Messung: alles unauffällig, kein Fund', L.filter(p => p.st !== 'ok'));
  const d = lauf('ibn', { drift: 0.35 }, 1), F = B.funde(d.x); ok(F.length === 1 && F[0].n === 'Drift', 'Drift: genau ein Fund, keine Folgefehler', F);
  const b = lauf('ibn', (pl, P, w) => { w.set(P[0][0], P[0][1] + 0.5); return {}; }, 1); ok(B.bsSperre(b.E, b.T, 0.06, true) === 'ursache', 'falsches Blech: kein neuer BS-Faktor'); }
// ---------- Große Sätze bleiben schnell ----------
{ const P = [...Array(120)].map((_, i) => ['G' + i, 100 + ((i * 17.3) % 900)]), t = Date.now(), p = W.plan(P, W.stufen(120)[1], 2800, () => 0.5); ok(p.length === 144 && Date.now() - t < 4000, 'Plan für 120 Bleche', [p.length, Date.now() - t]); }
// ---------- Jedes Blech im Messbereich kommt im Plan vor ----------
for (const n of [3, 5, 9, 13, 27, 40]) { const P = [...Array(n)].map((_, i) => ['H' + i, [50, 100, 200, 500, 750, 1000, 1500, 2000][i % 8] + i * 0.37]); for (const [i, N] of W.stufen(n).entries()) { const p = W.plan(P, N, 2800, () => 0.5), da = new Set(p.flatMap(q => q.b)); ok(P.every(q => da.has(q[0])), 'Plan enthält jedes Blech', [n, i, P.length - da.size]); } }
{ const p = W.plan([['D1', 100], ['D2', 200], ['D3', 4000]], 4, 2800, () => 0.5); ok(!p.some(q => q.b.includes('D3')) && p.length > 1, 'zu dickes Blech bleibt draußen', p); }
// ---------- Unruhig ist nicht dasselbe wie wandern ----------
for (const [n, an, id] of [['unruhiger Kanal', c => (c === 5 ? g() * 0.09 : g() * 0.012), 'streu'], ['wandernder Kanal', (c, u) => g() * 0.012 + (c === 5 ? 0.3 * u : 0), 'kdrift']]) {
  let c = 0;
  for (let z = 0; z < 30; z++) {
    const S = [100, 200, 400, 700, 1000, 1500, 2000, 2800], q = [...S, ...[...S].reverse()], Q = [];
    for (let kn = 1; kn <= 6; kn++) { const T = M.lese([['Soll [µm]', 'Kanal ' + kn + ' [µm]'], ...q.map((s, j) => [k(s, 2), k(s * (1 + an(kn, j / 15) / 100), 5)])]); Q.push({ id: kn, name: 'K' + kn + '.csv', T, c: M.rate(T) }); }
    const E = M.rechne(Q, { tol: 0.1, zw: 'ibn' }); const h = B.haupt(E); if (h && h.id === id) c++;
  }
  ok(c >= 27, n + ' richtig benannt', c);
}
ende();
