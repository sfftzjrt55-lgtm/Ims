// Passwortregeln und Bremse: node tests/passwort.test.js
const { lade, ok, ende, sp } = require('./lade');
lade('wache.js', 'passwort.js');
const P = IMSPasswort;
for (const s of ['kurz1234', 'passwort1234', 'Passwort2026!', 'P@ssw0rt1234', '123456789012', 'qwertzuiop12', 'aaaaaaaaaaaaaa', 'abababababab', 'abcabcabcabc', 'IMSBericht2026', 'Sommer2026!!', 'testtest1234', 'Hallo Hallo Hallo', '987654321098', 'Messsysteme123', 'asdfghjkl123', 'Januar2026Mai', 'x'.repeat(300)]) ok(P.pruefe(s), 'zu leicht, aber angenommen: ' + s.slice(0, 20));
for (const s of ['blaue4lampe7', 'Pferd Batterie Klammer', 'kaffee-regen-tisch', 'Xk7!pQ2#vLm9', 'drei gute woerter', 'мойкотикспит', 'Zug nach Oslo um 7', 'grünertee am fluss']) ok(!P.pruefe(s), 'gut, aber abgelehnt: ' + s, P.pruefe(s));
let jetzt = 1e12;
const echt = Date.now;
Date.now = () => jetzt;
for (let i = 0; i < 4; i++) P.falsch();
ok(P.warten() === 0, 'vier Versuche ohne Warten');
P.falsch();
ok(P.warten() === 30, 'fünfter Versuch: 30 Sekunden', P.warten());
let e = null;
try {
  P.frei();
} catch (q) {
  e = q;
}
ok(e && e.name === 'IMSFehler' && /30 Sekunden/.test(e.message), 'Meldung');
jetzt += 30000;
ok(P.warten() === 0, 'nach 30 Sekunden frei');
P.falsch();
ok(P.warten() === 60, 'danach doppelt so lang', P.warten());
for (let i = 0; i < 30; i++) P.falsch();
ok(P.warten() === 900, 'höchstens 15 Minuten', P.warten());
jetzt -= 1e9;
ok(P.warten() <= 900, 'zurückgestellte Uhr sperrt nicht für immer', P.warten());
P.richtig();
ok(P.warten() === 0 && !sp.has('ims-fehl'), 'richtig setzt zurück');
sp.set('ims-fehl', '<img>|x');
ok(P.warten() === 0, 'Unsinn im Speicher stört nicht');
Date.now = echt;
ende();
