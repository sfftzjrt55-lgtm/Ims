// Prüft den Ordner-Assistenten (Kern): node tests/holen.test.js. Alle Ordner und Dateien sind erfunden.
const vm = require('vm'),
  path = require('path');
global.window = global;
vm.runInThisContext(require('./wo').lies('holen.js'), { filename: 'holen.js' });
const H = IMSHolen;
let n = 0,
  x = 0;
const ok = (b, t) => {
  n++;
  if (!b) {
    x++;
    console.log('FALSCH', t);
  }
};

// --- Baum zum Testen bauen ---
const ordner = (name, kinder) => ({ name, art: 'ordner', kinder: async () => kinder });
const datei = (name, zeit = 0) => ({ name, art: 'datei', zeit, datei: async () => ({ name }) });

const baum = ordner('Hauptordner', [
  ordner('Unterordner', [
    ordner('4711 Projekt', [
      ordner('88 Anlage', [
        ordner('Unterordner', [
          datei('Bericht v1.pdf', 10),
          datei('Bericht v2.pdf', 20),
          datei('Hinweis.txt', 5),
          ordner('Dokumente', [datei('Messung 3.csv', 1), datei('Messung 5.csv', 2), datei('Foto.jpg', 3)])
        ])
      ]),
      ordner('77 Anlage', [ordner('Unterordner', [datei('Falsch.pdf', 99)])])
    ]),
    ordner('5555 Projekt', [ordner('88 Anlage', [ordner('Unterordner', [datei('Egal.pdf', 1)])])])
  ])
]);

const regel = [
  { art: 'name', wert: 'Unterordner' },
  { art: 'nummer', pos: 0 },
  { art: 'nummer', pos: 1 },
  { art: 'name', wert: 'Unterordner' }
];

(async () => {
  // 1 Regel läuft bis zum Ziel, Pfad stimmt
  const r = await H.suche(baum, regel, ['4711', '88'], { arten: null });
  ok(!r.fehler, 'kein Fehler: ' + (r.fehler || ''));
  ok(r.pfad.join('/') === 'Unterordner/4711 Projekt/88 Anlage/Unterordner', 'Pfad: ' + r.pfad.join('/'));

  // 2 Mal Ordner, mal Dateien: beide Tiefen gesammelt, je Gruppe die höchste Nummer
  const nm = r.dateien.map(f => f.name).sort();
  ok(nm.join(',') === 'Bericht v2.pdf,Foto.jpg,Hinweis.txt,Messung 5.csv', 'neueste je Gruppe: ' + nm.join(','));
  ok(!nm.includes('Bericht v1.pdf') && !nm.includes('Messung 3.csv'), 'alte Fassungen weg');
  ok(!nm.includes('Falsch.pdf') && !nm.includes('Egal.pdf'), 'andere Nummern nicht genommen');

  // 3 Nur bestimmte Arten
  const p = await H.suche(baum, regel, ['4711', '88'], { arten: ['pdf'] });
  ok(p.dateien.length === 1 && p.dateien[0].name === 'Bericht v2.pdf', 'nur PDF: ' + p.dateien.map(f => f.name));

  // 4 Alle Fassungen zeigen (ohne Gruppieren)
  const a = await H.suche(baum, regel, ['4711', '88'], { jeGruppe: false, arten: ['pdf'] });
  ok(a.dateien.length === 2, 'alle PDF-Fassungen: ' + a.dateien.length);

  // 5 Fehlende Nummer meldet verständlich, ohne Absturz
  const f1 = await H.suche(baum, regel, ['9999', '88'], {});
  ok(f1.fehler && f1.fehler.includes('9999'), 'Fehler nennt Nummer: ' + f1.fehler);
  const f2 = await H.suche(baum, regel, ['4711', ''], {});
  ok(f2.fehler && /Nummer/.test(f2.fehler), 'leere Nummer gemeldet: ' + f2.fehler);

  // 6 Fester Ordner ohne Rücksicht auf Groß/Klein
  const g = await H.suche(baum, [{ art: 'name', wert: 'UNTERORDNER' }, { art: 'nummer', pos: 0 }, { art: 'nummer', pos: 1 }, { art: 'name', wert: 'unterordner' }], ['4711', '88'], { arten: ['pdf'] });
  ok(!g.fehler && g.dateien[0].name === 'Bericht v2.pdf', 'Groß/klein egal: ' + (g.fehler || g.dateien[0].name));

  // 7 Hilfsfunktionen
  ok(H.zahl('Bericht v12.pdf') === 12 && H.zahl('ohne.pdf') === -Infinity, 'zahl');
  ok(H.hatZahl('88 Anlage', '88') && !H.hatZahl('880 Anlage', '88'), 'hatZahl grenzt ab');
  ok(H.nummern(regel) === 2, 'nummern zählt');

  console.log(n + ' Prüfungen, ' + x + ' falsch');
  process.exit(x ? 1 : 0);
})();
