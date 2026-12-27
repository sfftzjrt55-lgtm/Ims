// Hält der Code die Schichten ein? Regeln: ARCHITEKTUR.md. Aufruf: node tests/architektur.test.js
const fs = require('fs'),
  path = require('path'),
  { ok, ende } = require('./lade'),
  { W, SCHICHTEN } = require('./wo');
const h = fs.readFileSync(path.join(W, 'index.html'), 'utf8');
const JS = [...h.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]).filter(f => !/\.min\.js$/.test(f));
const stufe = f => SCHICHTEN.indexOf(f.split('/')[1]);
const text = f => fs.readFileSync(path.join(W, f), 'utf8');
// Kommentare und Texte zählen nicht als Benutzung
const nackt = t => t.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '').replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, "''");

// 1 Jede Datei liegt in einer Schicht, ist eingebunden und kommt erst nach allen tieferen Schichten
for (const f of JS) ok(/^app\/[a-z]+\/[a-z-]+\.js$/.test(f) && stufe(f) >= 0, 'liegt in keiner Schicht: ' + f);
JS.reduce((v, f) => (ok(stufe(f) >= stufe(v), f + ' wird vor ' + v + ' gebraucht: Reihenfolge der Schichten'), f), JS[0]);
for (const d of fs.readdirSync(path.join(W, 'app'))) {
  if (d === 'gestaltung') continue;
  ok(SCHICHTEN.includes(d), 'unbekannte Schicht: ' + d);
  for (const n of fs.readdirSync(path.join(W, 'app', d)))
    ok(JS.includes(`app/${d}/${n}`) || n === 'whisper-worker.js', `app/${d}/${n} ist nirgends eingebunden`);
}
ok(!/<style/.test(h), 'Gestaltung gehört nach app/gestaltung');

// 2 Wem gehört welcher Name?
const oben = t => {
  const N = [];
  let sammeln = false;
  for (const z of t.split('\n')) {
    const m = /^(?:(?:async )?function\*? ([\w$]+)\(|class ([\w$]+)|(?:const|let) ([\w$]+)\b)/.exec(z);
    if (m) N.push(m[1] || m[2] || m[3]);
    if (/^(const|let) /.test(z)) sammeln = !/;\s*$/.test(z);
    else if (sammeln) {
      const w = /^  ([\w$]+)(?: = |,$|;$)/.exec(z);
      if (w) N.push(w[1]);
      if (/^\S|^  .*;\s*$/.test(z)) sammeln = false;
    }
  }
  for (const m of t.matchAll(/window\.(IMS\w+) = /g)) N.push(m[1]);
  return N;
};
const WEM = new Map();
for (const f of JS) for (const n of oben(text(f))) if (!WEM.has(n)) WEM.set(n, f);
ok(WEM.size > 700, 'zu wenige Namen erkannt', WEM.size);

// Diese Namen kommen in tieferen Schichten nur in Texten und Suchmustern vor (von Hand geprüft)
const WORT = new Set(['plan', 'viele', 'ansehen', 'vals', 'summary', 'speichern', 'standort', 'anzeige', 'full', 'next']);

// 3 Keine Schicht greift nach oben. Kurze Namen (unter 4 Zeichen) sind in Funktionen oft örtlich, sie zählen nur bei IMS…
for (const f of JS) {
  if (/woerter-en/.test(f)) continue; // reine Wortliste
  const t = nackt(text(f)),
    eigene = new Set([...t.matchAll(/\b(?:const|let|var|function|class)\s+([\w$]+)|[(,{\s]([\w$]+)(?=\s*(?:=[^=]|,|\)|\}| =>))/g)].map(m => m[1] || m[2]));
  for (const m of t.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]{3,})(?![\w$]|\s*:)/g)) {
    const z = WEM.get(m[1]);
    if (!z || stufe(z) <= stufe(f) || WORT.has(m[1])) continue;
    if (!/^IMS/.test(m[1]) && eigene.has(m[1])) continue;
    ok(false, `${f} benutzt ${m[1]} aus ${z}`);
  }
  for (const m of t.matchAll(/window\.(IMS\w+)/g)) if (WEM.has(m[1])) ok(stufe(WEM.get(m[1])) <= stufe(f), `${f} benutzt ${m[1]} aus höherer Schicht`);
}

// 4 Kern, Sprache, Fach und Dienste geben nur einen Namen nach außen (außer den gemeinsamen Hilfen)
for (const f of JS.filter(f => stufe(f) < 5 && !/\/(hilfe|speicher|wache|passwort)\.js$/.test(f))) {
  const N = oben(text(f)).filter(n => !/^IMS/.test(n) && n !== 'TX');
  ok(!N.length, f + ' legt eigene Namen offen', N);
}

// 5 Kern und Fach bauen keine Oberfläche
for (const f of JS.filter(f => /^app\/(kern|fach)\//.test(f) && !/\/(wache|hilfe)\.js$/.test(f)))
  ok(!/getElementById|querySelector|\$\('/.test(text(f)), f + ' greift auf Seitenelemente zu');
ende();
