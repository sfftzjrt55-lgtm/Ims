// Sind die Erklärungen vollständig und in beiden Sprachen gleich aufgebaut? Aufruf: node tests/infos.test.js
const { lade, ok, ende } = require('./lade');
global.window = global;
lade('app/sprache/infos.js');
const { K, S, F } = IMSInfos,
  text = (x, wo) => {
    for (const i of [0, 1]) {
      const [t, w, L, g] = x[i];
      ok(t && t.length <= 48, wo + ': Titel', t);
      ok(w && w.length >= 40, wo + ': Beschreibung zu kurz', w);
      ok(Array.isArray(L) && L.every(s => s.length > 5), wo + ': Schritte');
      ok(typeof g === 'string', wo + ': Hinweis');
      ok(!/\d[.,]\d+ ?mm\b/.test(JSON.stringify(x[i])), wo + ': Dicken nur in µm');
      ok(!/[–—]/.test(JSON.stringify(x[i])), wo + ': Gedankenstrich');
    }
    ok(x[0][2].length === x[1][2].length && !x[0][3] === !x[1][3], wo + ': DE und EN verschieden aufgebaut');
    ok(!/[äöüß„]/.test(JSON.stringify(x[1]).replace(/IMS Vorlagen/g, '')), wo + ': Deutsch im englischen Text', x[1]);
  };
for (const k of K) {
  ok('krxdns'.includes(k[3]), k[0] + ': Folgen');
  text([k[4], k[5]], k[0]);
}
for (const s in S) text(S[s], s);
for (const f of F) text([f[1], f[2]], String(f[0]));
ok(new Set(K.map(k => k[0])).size === K.length, 'Kürzel doppelt');
const fs = require('fs'),
  A = fs.readFileSync(__dirname + '/../anleitung/anleitung.html', 'utf8'),
  E = fs.readFileSync(__dirname + '/../anleitung/en/anleitung.html', 'utf8');
for (const s in S) if (S[s][0][4]) ok(A.includes('id="' + S[s][0][4] + '"') && E.includes('id="' + S[s][1][4] + '"'), s + ': Kapitel der Anleitung fehlt', S[s][0][4]);
ende();
