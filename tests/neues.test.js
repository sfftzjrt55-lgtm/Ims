// Hat die aktuelle Version einen Eintrag unter „Was ist neu“, und sind alle Texte in beiden Sprachen da? Aufruf: node tests/neues.test.js
const { lade, ok, ende } = require('./lade');
const fs = require('fs');
global.window = global;
lade('app/sprache/neues.js');
const { V, E } = IMSNeues,
  ver = /VERSION = '([\d.]+)'/.exec(fs.readFileSync(__dirname + '/../tools/build-sri.py', 'utf8'))[1];
ok(V[0][0] === ver, 'Kein Eintrag für die aktuelle Version', V[0][0] + ' statt ' + ver);
for (const [v, d, a, b] of V) {
  ok(/^\d+\.\d+(\.\d+)?$/.test(v) && /^\d\d\.\d\d\.\d{4}$/.test(d), v + ': Nummer und Datum');
  ok(a.length > 0 && a.length === b.length, v + ': DE und EN verschieden lang');
  ok(!/[äöüß„]/.test(b.join('')), v + ': Deutsch im englischen Text');
}
ok(new Set(V.map(x => x[0])).size === V.length, 'Version doppelt');
for (const [, a, b] of E) {
  ok(a.length === 2 && b.length === 2 && a[1].length < 230 && b[1].length < 230, 'Einführung: ' + a[0]);
  ok(!/[äöüß„]/.test(b.join('')), 'Einführung: Deutsch im englischen Text', b[0]);
}
ende();
