// Güte der Messung gegen bekannte Lösungen: node tests/guete.test.js. Alle Daten sind künstlich.
const vm = require('vm'), { lies } = require('./wo');
global.window = global;
for (const f of ['analyse.js', 'mess.js', 'guete.js']) vm.runInThisContext(lies(f), { filename: f });
const M = IMSMess, G = IMSGuete;
let s = 11, n = 0, x = 0;
const r = () => (s = (s * 16807) % 2147483647) / 2147483647, g = () => { let t = 0; for (let i = 0; i < 12; i++) t += r(); return t - 6; },
  ok = (b, t, z) => { n++; if (!b) { x++; console.log('FALSCH', t, z === undefined ? '' : z); } }, nah = (a, b, e = 1e-9) => Math.abs(a - b) <= e,
  k = (v, d = 4) => v.toFixed(d).replace('.', ','), p2 = v => String(v).padStart(2, '0');
function daten({ S = [0.2, 0.5, 1, 2, 4, 6], K = 1, w = 3, sd = 0.012, fn = () => 0, it = 1000 }) {
  const R = []; for (let i = 0; i < w; i++) for (const q of S) R.push(q);
  return [...Array(K)].map((_, c) => ({ name: 'M_K' + (c + 1) + '.csv', rows: [M.ORD, ...R.map((q, i) => { const v = q * 1000 * (1 + (g() * sd) / 100) + fn({ s: q, c: c + 1, i }); return [k(q, 3), '10', '500', k(v, 2), k(v, 4), k(v, 2), k(v - q * 1000, 2), '0', '0,1', '0,01', '23.12.2026', p2(9 + (Math.floor((i * 2) / 60) % 14)) + ':' + p2((i * 2) % 60) + ':00', '1', '1', '0', String(it), '10', '1', '1', '1,0', '1', '1', '1,0123', '0', '0']; })] }));
}
const E = (D, o = {}) => M.rechne(D.map((d, i) => { const T = M.lese(d.rows); return { id: i, name: d.name, T, c: M.rate(T) }; }), { tol: 0.1, zw: 'wart', ...o }), ids = e => e.P.filter(p => p.st === 'warn').map(p => p.id);
// 1. Kanalfehler bei wenigen Kanälen (Fehler bis 2.22: bei 3 und 4 Kanälen keine Meldung)
for (const K of [2, 3, 4, 5, 8]) { let t = 0, f = 0; for (let i = 0; i < 60; i++) { const e = E(daten({ K, fn: q => (q.c === K ? q.s * 10 * 0.14 : 0) })), p = e.P.find(p => p.id === 'kanal'); if (p && p.t.includes('Kanal ' + K + ' ')) t++; if (ids(e).includes('versatz')) f++; } ok(t === 60 && !f, 'Kanal verschoben bei ' + K, [t, f]); }
for (const K of [2, 3, 4]) { let f = 0; for (let i = 0; i < 200; i++) if (ids(E(daten({ K }))).length) f++; ok(f <= 4, 'Fehlalarm bei ' + K + ' Kanälen', f); }
{ let t = 0; for (let i = 0; i < 60; i++) if (ids(E(daten({ K: 2, fn: q => q.s * 10 * 0.14 }))).includes('versatz')) t++; ok(t >= 57, 'beide Kanäle verschoben bleibt Versatz', t); }
for (let i = 0; i < 300; i++) { const e = E(daten({ K: 1 + (i % 6), w: 1 + (i % 4), sd: 0.02 + r() * 0.09, fn: q => (r() < 0.05 ? q.s * 10 * 0.2 : 0) })); if (e.aus && !ids(e).length) { ok(false, 'außerhalb ohne Hinweis', i); break; } if (i === 299) ok(true); }
// 2. Gewichtete Gerade: exakte Gerade ergibt null, ein Fehler bei dünn bleibt sichtbar
{ const P = [0.2, 0.5, 1, 2, 4, 6].map(q => [q, 0.001 + 1.002 * q]), l = G.gerade(P); ok(nah(l.a, 0.001) && nah(l.b, 1.002) && l.mx < 1e-9, 'exakte Gerade', l); ok(G.gerade(P.slice(0, 2)) === null, 'zwei Dicken reichen nicht'); const D = P.map(([a]) => [a, a + (a === 1 ? 0.002 : 0)]); ok(G.gerade(D).s === 1 && G.gerade(D).mx > 0.1, 'Fehler bei 1 mm', G.gerade(D)); ok(G.gerade([[1, 1], [1, 1.1], [1, 1]]) === null, 'eine Dicke dreimal'); }
// 3. Faktor nach Student, Unsicherheit
ok(G.faktor(2) === 4.53 && G.faktor(4) === 2.87 && G.faktor(1e6) === 2 && G.faktor(11) === 2.28, 'Student-Faktor');
{ const e = E(daten({ S: [1], w: 3, sd: 0.02 })), u = G.unsicher(e, { bl: 0 })[0]; ok(u.k > 4 && u.e === '', 'drei Messungen: großer Faktor, ohne Zertifikat kein Urteil', u); }
{ const e = E(daten({ S: [1, 2, 4], sd: 0.001, w: 5 })), u = G.unsicher(e, { bl: 0.05 }); ok(u.every(q => nah((q.U / q.s) * 100, 0.05, 0.004)) && G.urteil(u) === 'gut', 'Blechanteil in %', u.map(q => q.U)); }
{ const e = E(daten({ S: [2], sd: 0.0005, w: 5 })), a = G.unsicher(e, { um: 0.4, plan: [{ t: 2000, b: ['a', 'b', 'c', 'd'] }] })[0]; ok(nah(a.teile.blech, 0.4), 'vier Bleche quadratisch: 0,2 · √4', a.teile); }
{ const f = v => { const e = E(daten({ S: [1, 2, 4], sd: 0.002, w: 4, fn: q => q.s * 10 * v })); return G.urteil(G.unsicher(e, { bl: 0.03 })); }; ok(f(0.02) === 'gut' && f(0.095) === 'grenz' && f(0.2) === 'aus', 'drei Urteile', [f(0.02), f(0.095), f(0.2)]); }
// 4. Ursache der Streuung
{ const t = fn => G.quellen(E(daten({ K: 6, w: 4, sd: 0.01, fn }))).top; ok(t(q => q.s * 10 * [0.1, -0.1, 0.05, -0.05, 0.1, -0.08][q.c - 1]) === 'kanal', 'Kanal'); ok(t(q => q.s * 10 * ({ 0.2: 0.1, 0.5: -0.1, 1: 0.1, 2: -0.1, 4: 0.1, 6: -0.1 }[q.s])) === 'dicke', 'Dicke'); ok(t(() => 0) === 'wdh', 'Wiederholung'); ok(t(q => q.s * 10 * ((q.c + Math.round(q.s * 10)) % 2 ? 0.1 : -0.1)) !== 'wdh', 'Kennlinie je Kanal'); const a = G.quellen(E(daten({ K: 6 }))).A.reduce((p, q) => p + q.a, 0); ok(nah(a, 1), 'Summe 100 %'); ok(G.quellen(E(daten({ K: 1 }))) === null, 'ein Kanal'); }
// 5. Drehtest: Kanalfehler bleibt, Blechfehler wandert
for (const K of [2, 3, 4, 12]) { const c = K, a = E(daten({ K, fn: q => (q.c === c ? q.s * 10 * 0.2 : 0) })), b = E(daten({ K, fn: q => (q.c === 1 ? q.s * 10 * 0.2 : 0) })), z = E(daten({ K })); const f = d => G.drehtest(a, d).A.map(q => q.k + q.f).join(); ok(f(a) === c + 'kanal', 'bleibt beim Kanal ' + K, f(a)); ok(f(b) === c + 'blech', 'wandert mit dem Blech ' + K, f(b)); ok(f(z) === c + 'weg', 'verschwunden ' + K, f(z)); }
{ const a = E(daten({ K: 3, fn: q => (q.c === 2 ? q.s * 10 * 0.2 : 0) })); ok(G.drehtest(a, a).A[0].f === 'mitte', 'mittlerer Kanal ist mit Drehen nicht zu trennen'); }
// 6. Keil und Balligkeit
{ const e = f => G.quer(E(daten({ K: 40, fn: q => q.s * 10 * f((q.c - 20.5) / 19.5) }))); let q = e(v => 0.08 * v); ok(q.k && !q.b && nah(q.keil, 0.16, 0.01), 'Keil', q); q = e(v => 0.08 * v * v); ok(q.b && !q.k && nah(q.ball, 0.08, 0.01), 'Balligkeit', q); q = e(() => 0); ok(!q.k && !q.b, 'gerade'); }
// 7. Messzeit: doppeltes Rauschen braucht die vierfache Zeit
{ const f = sd => { const L = []; for (let i = 0; i < 40; i++) L.push(G.messzeit(E(daten({ S: [1, 2], w: 10, K: 4, sd }))).f); return L.reduce((a, b) => a + b) / 40; }, a = f(0.03), b = f(0.06); ok(nah(b / a, 4, 0.5), 'Wurzelgesetz', b / a); const m = G.messzeit(E(daten({ S: [1], w: 10, sd: 0.06, it: 1000 }))); ok(m.ist === 1000 && m.soll > 1500 && !m.gut, 'Empfehlung', m); }
// 8. Strahleralter
{ const t = Date.parse('2026-01-01'), q = G.strahler({ iso: 'Kr-85', d: '2015-04-06', mv: 1000, ist: 400 }, t); ok(nah(q.a, 0.5, 0.002) && nah(q.soll, 500, 2) && nah(q.diff, -20, 0.5), 'Halbwertszeit Kr-85', q); ok(nah(G.strahler({ iso: 'Cs-137', d: '2025-01-01' }, t).jahr, 0.0228, 0.0003), 'Cs-137 im Jahr'); ok(G.strahler({ iso: 'Am-241', d: '2030-01-01' }, t) === null, 'Datum in der Zukunft'); }
// 9. Trend
{ const J = 365.25 * 864e5, T = Y => Y.map((v, i) => ({ t: i * J, v })), a = G.trend(T([0.01, 0.03, 0.05, 0.07]), 0.1); ok(a.sicher && nah(a.wann, 4.5 * J, 1e6), 'Grenze in 1,5 Jahren', a.wann / J); ok(!G.trend(T([0.01, 0.05, 0.02, 0.04]), 0.1).sicher, 'Zufall ist kein Trend'); ok(G.trend(T([0.01, 0.03]), 0.1) === null, 'zwei Besuche'); let f = 0; for (let i = 0; i < 1000; i++) if (G.trend(T([0, 0, 0, 0, 0].map(() => g() * 0.02)), 0.1).sicher) f++; ok(f < 90, 'falsche Trends in 1000', f); const b = G.trend(T([-0.01, -0.03, -0.05, -0.07]), 0.1); ok(b.sicher && b.wann > 0, 'fallend'); }
// 10. Vorschau nach dem Abgleich
{ const e = E(daten({ K: 3, fn: q => (q.c === 3 ? q.s * 10 * 0.14 : 0) })), q = G.nach(e); ok(e.aus > 0 && !q.aus && e.M.some(m => m.aus), 'nach neuem Faktor in der Toleranz, Original unverändert', [e.aus, q.aus]); }
// 11. Dokumentnummer und Zertifikat am Messtag
{ const a = [{ tol: 0.1, M: [{ k: 'Kanal 1', s: 1, i: 1.001 }] }], b = JSON.parse(JSON.stringify(a)); b[0].M[0].i = 1.002; ok(G.nummer(a, '20270105') === G.nummer(a, '20270105') && G.nummer(a, '20270105') !== G.nummer(b, '20270105') && /^M20270105-[0-9A-F]{8}$/.test(G.nummer(a, '20270105')), 'Dokumentnummer', G.nummer(a, '20270105')); }
{ const T = s => Date.parse(s + 'T10:00:00Z'); ok(G.gueltig('2026-01-10', 12, T('2027-01-10')).ok && !G.gueltig('2026-01-10', 12, T('2027-01-12')).ok && G.gueltig('2026-01-10', 12, T('2026-01-01')).vor && G.gueltig('', 12, T('2027-01-01')) === null, 'Zertifikat am Messtag'); }
console.log(n + ' Prüfungen, ' + x + ' falsch'); process.exit(x ? 1 : 0);
