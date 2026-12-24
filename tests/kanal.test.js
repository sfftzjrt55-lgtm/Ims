// Prüft das Ein-/Ausblenden einzelner Kanäle in den Diagrammen: node tests/kanal.test.js.
// Wichtig: Es ist nur die Ansicht. Die Messwerte (E) und damit die gespeicherte Datei bleiben unverändert. Alle Daten sind erfunden.
const vm = require('vm'),
  W = '.';
global.window = global;
for (const f of ['analyse.js', 'mess.js']) vm.runInThisContext(require('./wo').lies(f), { filename: f });
const M = IMSMess;
let n = 0,
  x = 0;
const ok = (b, t) => {
  n++;
  if (!b) {
    x++;
    console.log('FALSCH', t);
  }
};

// Drei Kanäle, mehrere Dicken, je zweimal gemessen
const rows = [['Soll', 'Kanal 1', 'Kanal 2', 'Kanal 3']];
for (const s of [0.5, 1.0, 2.0, 3.0]) for (const r of [0, 1]) rows.push([s.toFixed(4), (s + 0.002).toFixed(4), (s - 0.001).toFixed(4), (s + 0.004).toFixed(4)]);
const T = M.lese(rows),
  E = M.rechne([{ name: 'a', T, c: M.rate(T) }], { tol: 0.1 });
ok(E.KN.length === 3, 'drei Kanäle erkannt: ' + JSON.stringify(E.KN));

const vorKN = E.KN.length,
  vorM = E.M.length,
  vorG = E.G.length;
const hatKanal = (O, k) => O.some(o => o.t && o.t.startsWith(k));

for (const art of ['kanal', 'dicke']) {
  const voll = M.bild(art, E, 700, 320),
    aus = M.bild(art, E, 700, 320, false, null, null, new Set([E.KN[0]]));
  ok(voll && aus, art + ': beide Bilder da');
  if (!voll || !aus) continue;
  ok(aus.length < voll.length, art + ': ausgeblendet hat weniger Linien/Punkte (' + voll.length + ' → ' + aus.length + ')');
  ok(hatKanal(voll, E.KN[0]), art + ': vollständig zeigt Kanal 1');
  ok(!hatKanal(aus, E.KN[0]), art + ': ausgeblendet zeigt Kanal 1 nicht');
  ok(hatKanal(aus, E.KN[1]), art + ': die anderen Kanäle bleiben sichtbar');
}

// Zwei Kanäle ausblenden
const zwei = M.bild('kanal', E, 700, 320, false, null, null, new Set([E.KN[0], E.KN[1]]));
ok(zwei && !hatKanal(zwei, E.KN[0]) && !hatKanal(zwei, E.KN[1]) && hatKanal(zwei, E.KN[2]), 'zwei Kanäle aus, der dritte bleibt');

// Export-Gleichheit: ohne hide genau wie mit leerem Set (die gespeicherte Datei bekommt alle Kanäle)
const a = M.bild('kanal', E, 700, 320),
  b = M.bild('kanal', E, 700, 320, false, null, null, new Set());
ok(a.length === b.length, 'kein hide = leeres hide: alle Kanäle (' + a.length + '/' + b.length + ')');

// Die Messwerte selbst sind unberührt
ok(E.KN.length === vorKN && E.M.length === vorM && E.G.length === vorG, 'E (Messwerte) unverändert: nur die Ansicht wurde gefiltert');

console.log(n + ' Prüfungen, ' + x + ' falsch');
process.exit(x ? 1 : 0);
