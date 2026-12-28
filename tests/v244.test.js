// 2.44: Sprachmodell-Liste gegen die echten Dateien, Achsen bei falscher Zuordnung, Einheit ohne Zuordnung
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const W = path.join(__dirname, '..');
let n = 0, x = 0;
const ok = (b, t) => { n++; if (!b) { x++; console.log('FALSCH', t); } };
const q = fs.readFileSync(path.join(W, 'app/dienste/whisper.js'), 'utf8');
const E = [...q.matchAll(/n: '([^']+)',\s*size: (\d+),\s*sha: '([0-9a-f]{64})',\s*parts: \[([\s\S]*?)\]/g)];
ok(E.length > 10, 'Dateiliste gefunden: ' + E.length);
// GitHub lädt für die Tests die großen Modelldateien nicht mit (sparse-checkout). Dann zählt, dass alle Teile im Verzeichnis von Git stehen.
// Der Inhalt wird vor jeder Veröffentlichung auf dem eigenen Rechner geprüft, dort sind alle Dateien da.
let GIT = [];
try { GIT = require('child_process').execFileSync('git', ['ls-files', '-t', '-z', 'whisper'], { cwd: W, maxBuffer: 1e7 }).toString().split('\0').filter(z => z.startsWith('S ')).map(z => z.slice(2)); } catch (e) { GIT = []; }
let nur = 0;
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
for (const [, f, g, h, P] of E) {
  const T = [...P.matchAll(/size: (\d+), sha: '([0-9a-f]{64})'/g)], w = path.join(W, f);
  const G = GIT.filter(d => d === f || (path.posix.dirname(d) === path.posix.dirname(f) && path.posix.basename(d).startsWith(path.posix.basename(f) + '.')));
  if (G.length) { nur++; ok(G.length === T.length, f + ': Zahl der Teile in Git ' + G.length + '/' + T.length); continue; }
  const L = fs.existsSync(w) ? [w] : fs.existsSync(path.dirname(w)) ? fs.readdirSync(path.dirname(w)).filter(d => d.startsWith(path.basename(f) + '.')).sort().map(d => path.join(path.dirname(w), d)) : [];
  ok(L.length === T.length, f + ': Zahl der Teile ' + L.length + '/' + T.length);
  const B = L.map(d => fs.readFileSync(d));
  ok(Buffer.concat(B).length === +g, f + ': Größe');
  ok(sha(Buffer.concat(B)) === h, f + ': Prüfsumme');
  B.forEach((b, i) => T[i] && ok(b.length === +T[i][1] && sha(b) === T[i][2], f + ': Teil ' + i));
}
const { lade } = require('./lade');
lade('analyse.js', 'guete.js', 'mess.js', 'pruefen.js', 'befund.js');
const M = IMSMess, bau = (f, c = {}) => [1, 2].map(k => {
  const T = M.lese([['Soll [µm]', 'Kanal ' + k + ' [µm]'], ...[100, 500, 1500, 2500].flatMap(s => [[s, s * f(k)], [s, s * f(k) * 1.0001]]).map(z => z.map(v => String(+v.toFixed(5)).replace('.', ',')))]);
  return { id: k, name: 'K' + k + '.csv', T, c: { ...M.rate(T), ...(k === 1 ? c : {}) } };
}), R = Q => M.rechne(Q, { tol: 0.1, zw: 'ibn' });
const G = R(bau(() => 1));
ok(G.M.length === 16, 'beide Dateien zählen: ' + G.M.length);
for (const c of [{ eI: '' }, { eS: '' }]) {
  const E = R(bau(() => 1, c));
  ok(E.M.length === 8 && E.KN.length === 1, 'ohne Einheit zählt die Datei nicht: ' + E.M.length);
  ok(JSON.stringify(E).includes('Einheit nicht zugeordnet'), 'und es steht dabei');
}
// Riesige Abweichungen (falsche Spalte, falsche Einheit): Diagramme bleiben klein und brechen nicht ab
for (const g of [1, 1.5, 30, 1e3, 1e6, 1e9]) {
  const Q = bau(k => (k === 1 ? 1 : 1)), E0 = Q.map((q, i) => (i ? q : { ...q, T: { ...q.T, cols: q.T.cols.map((c, j) => (j === q.c.k[0] ? { ...c, v: c.v.map(v => v * g) } : c)) } })), E = R(E0);
  for (const a of ['dicke', 'kanal', 'alle', 'folge', 'linear', 'farbe']) {
    let O; try { O = M.bild(a, E, 358, 280); } catch (e) { O = e; }
    ok(O === null || (Array.isArray(O) && O.length < 2000 && O.filter(q => q.k === 'l' && q.c === 'line').length < 40), a + ' bei Faktor ' + g + ': ' + (O && O.length || O));
  }
}
const m = fs.readFileSync(path.join(W, 'app/fach/mess.js'), 'utf8');
ok(!/<= 7\) \|\| 200,\n {6}n =/.test(m), 'Achsen haben keine feste Obergrenze für den Abstand der Linien');
if (nur) console.log(nur + ' Modelldateien nur in Git gezählt, Inhalt hier nicht geladen');
console.log(n + ' Prüfungen, ' + x + ' falsch');
process.exit(x ? 1 : 0);
