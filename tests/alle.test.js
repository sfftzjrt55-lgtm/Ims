// Dicke über alle Kanäle neben der Mittendicke: gegen eine eigene Rechnung, dazu Diagramm, Text und Grenzfälle. Alle Zahlen erfunden.
const { lade, ok, ende } = require('./lade');
lade('analyse.js', 'guete.js', 'mess.js', 'pruefen.js', 'befund.js');
const M = IMSMess, k = (v, d) => v.toFixed(d).replace('.', ',');
let s = 4711;
const r = () => (s = (s * 48271) % 2147483647) / 2147483647, S = [100, 250, 600, 1200, 2500];
const bau = (K, o = {}, weg = () => false, dg = 2) => {
  const W = [], Q = [];
  for (let c = 1; c <= K; c++) {
    const L = [['Soll [µm]', 'Kanal ' + c + ' [µm]']];
    for (let d = 0; d < dg; d++) for (const x of o.S || S) { if (weg(c, x)) continue; const v = +(x * (1 + ((r() - 0.5) * 0.06 + 0.0004 * Math.abs(c - (K + 1) / 2)) / 100)).toFixed(5); W.push([c, x, v]); L.push([k(x, 2), k(v, 5)]); }
    const T = M.lese(L); Q.push({ id: c, name: 'K' + c + '.csv', T, c: M.rate(T) });
  }
  return { W, Q, E: M.rechne(Q, { tol: 0.1, zw: 'ibn', ...o }) };
};
const mw = L => L.reduce((a, b) => a + b, 0) / L.length;
for (const K of [1, 2, 6, 8, 9, 24, 64, 90, 190]) {
  const { W, Q, E } = bau(K);
  ok(E.ZA.length === S.length, 'jede Dicke da', [K, E.ZA.length]);
  for (const z of E.ZA) {
    const je = c => mw(W.filter(w => w[0] === c && w[1] === z.s).map(w => w[2])), A = [...Array(K)].map((_, i) => je(i + 1));
    ok(Math.abs(z.m - mw(A)) < 1e-6 && z.n === K, 'Mittel über alle Kanäle', [K, z.s, z.m, mw(A)]);
    ok(Math.abs(z.lo - Math.min(...A.map(a => (a / z.s - 1) * 100))) < 1e-6 && Math.abs(z.hi - Math.max(...A.map(a => (a / z.s - 1) * 100))) < 1e-6, 'kleinster und größter Kanal', [K, z.s]);
    if (E.multi) { const m = mw(A.slice(E.mv - 1, E.mb)); ok(Math.abs(z.mp - (m / z.s - 1) * 100) < 1e-6 && Math.abs(z.u - ((m - mw(A)) / z.s) * 100) < 1e-6, 'Mitte minus alle', [K, z.s]); }
  }
  ok(E.multi === K > 8, 'Art unverändert', K); if (K === 90) ok(E.mv === 36 && E.mb === 55, 'Mitte bei 90 Kanälen', [E.mv, E.mb]);
  const O = M.bild('alle', E, 358, 280);
  ok(K < 2 ? O === null : O.every(q => (q.p || [[q.x ?? 0, q.y ?? 0]]).flat().every(Number.isFinite)), 'Diagramm ohne leere Punkte', K);
  if (K > 1) ok(M.legende('alle', E).length >= 3 && !M.legende('alle', E, true).some(l => /Kan[aä]l|Kammer/.test(l[1])), 'Legende Deutsch und Englisch', K);
}
// Kanäle fehlen bei einzelnen Dicken, sogar die ganze Mitte
{ const { E } = bau(24, {}, (c, x) => x === 600 && c >= 9 && c <= 16), z = E.ZA.find(q => q.s === 600); ok(z && z.n === 16 && z.mp === null && z.u === null, 'Mitte fehlt bei einer Dicke', z); ok(M.bild('alle', E, 760, 330), 'Diagramm trotzdem da'); }
// Eine einzige Dicke, Soll 0, Art von Hand umgestellt
ok(M.bild('alle', bau(24, { S: [500] }).E, 358, 280).every(q => (q.p || [[q.x ?? 0, q.y ?? 0]]).flat().every(Number.isFinite)), 'eine Dicke');
{ const { E } = bau(12, { S: [0, 200, 900] }); const O = M.bild('alle', E, 358, 280); ok(O && O.every(q => (q.p || [[q.x ?? 0, q.y ?? 0]]).flat().every(Number.isFinite)), 'Soll 0 stört nicht'); }
ok(bau(3, { typ: 'multi' }).E.ZA[0].mp != null && bau(24, { typ: 'dicke' }).E.ZA[0].mp === undefined, 'Art von Hand');
ende();
