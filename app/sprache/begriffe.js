/* Service Tool – kurze Hilfe zu Fachbegriffen und feste Fachwortliste Deutsch/Englisch. */
window.IMSBegriffe = (() => {
  'use strict';
  // Begriff: [Überschrift, Erklärung, Beispiel]
  const HILFE = {
    soll: [
      'Sollwert und Istwert',
      'Sollwert ist die Dicke, die das Prüfblech laut Zertifikat hat. Istwert ist das, was die Anlage anzeigt.',
      'Blech 1000 µm, Anzeige 1001 µm: Soll 1000, Ist 1001.'
    ],
    abw: [
      'Abweichung',
      'Istwert minus Sollwert. Plus heißt, die Anlage misst zu dick, Minus heißt zu dünn. In Prozent wird durch den Sollwert geteilt.',
      '+1 µm bei 1000 µm sind +0,1 %. Bei 100 µm wären es schon +1 %.'
    ],
    tol: [
      'Toleranz',
      'So viel darf die Anlage höchstens abweichen. Standard ist ±0,1 % vom Sollwert. Zusätzlich lassen sich Grenzen in µm festlegen.',
      '±0,1 % bei 2000 µm sind ±2 µm.'
    ],
    mitte: [
      'Mittendicke',
      'Mittelwert der Kanäle in der Mitte des Bandes. Bei Multikanalern ist das der Wert, der meistens zugesagt ist.',
      'Bei 40 Kanälen zum Beispiel Kanal 14 bis 26.'
    ],
    alle: [
      'Dicke über alle Kanäle',
      'Mittelwert aller Kanäle über die ganze Breite. Jeder Kanal zählt gleich viel. Weicht er deutlich von der Mittendicke ab, misst die Anlage in der Mitte anders als am Rand.',
      'Mitte +0,050 %, alle Kanäle +0,012 %: In der Mitte zeigt die Anlage etwas mehr an.'
    ],
    lin: [
      'Linearität',
      'Zeigt, ob die Anlage bei dünnen und dicken Blechen gleich gut misst. Die App legt eine Gerade durch alle Mittelwerte. „Vom Endwert“ ist der größte Abstand zu dieser Geraden, in Prozent der größten Dicke. „Vom Messwert“ bezieht den Abstand auf die gemessene Dicke selbst. Das ist strenger und zeigt Fehler bei dünnen Blechen.',
      'Dünn und dick passen, nur die Mitte liegt daneben: Die Kurve ist krumm, der Linearitätsfehler wird groß.'
    ],
    streu: [
      'Streuung',
      'Wie weit die Werte auseinanderliegen, wenn dasselbe Blech mehrmals gemessen wird (Standardabweichung). Große Streuung heißt unruhiges Signal. Ein Abgleich hilft dagegen nicht.',
      '1000 / 1001 / 1000 µm streut wenig. 997 / 1004 / 1000 µm streut stark.'
    ],
    drift: [
      'Drift',
      'Die Werte wandern während der Messung langsam in eine Richtung, zum Beispiel weil sich die Anlage erwärmt. Darum die erste Dicke am Schluss noch einmal messen.',
      'Morgens 1000 µm, eine Stunde später 1002 µm bei demselben Blech.'
    ],
    wdh: [
      'Wiederholbarkeit',
      'Dasselbe Blech, mehrmals gemessen, nichts verändert: Kommt immer derselbe Wert heraus?',
      'Dreimal messen reicht für einen ersten Eindruck.'
    ],
    vers: [
      'Versatz',
      'Alle Werte eines Kanals liegen um etwa denselben Betrag zu hoch oder zu tief. Das lässt sich mit dem BS-Faktor ausgleichen.',
      'Kanal 7 liegt bei jeder Dicke +0,08 % zu hoch.'
    ],
    bs: [
      'BS alt und BS neu',
      'BS ist der Korrekturfaktor eines Kanals. BS alt stand bei der Messung in der Anlage. BS neu ist ein Vorschlag, mit dem die größte Abweichung nach oben und unten gleich groß wird. BS Total ist der gesamte Faktor: Die Anzeige LS ist LW mal BS Total. Der Korrekturwert ist neu geteilt durch alt.',
      'Nach dem Eintragen immer noch einmal messen.'
    ],
    wi: [
      'Wichten',
      'Eine Rechnung, die aus vielen Messungen für jedes Prüfblech eine genauere Dicke bestimmt. Jedes Blech wird einzeln und in Stapeln gemessen.',
      'Mechanisch 100,00 µm, gewichtet 99,68 µm: Das Blech ist in Wirklichkeit etwas dünner.'
    ],
    sf: [
      'Sampleset-Faktor',
      'Anzeige des Messsystems geteilt durch die mechanische Dicke, gemittelt über den ganzen Blechsatz. Er gilt nur für diesen Blechsatz an diesem Messsystem.',
      '1,00050 heißt: Das Messsystem zeigt diesen Satz 0,05 % dicker an.'
    ],
    aus: [
      'Ausreißer',
      'Ein einzelner Wert, der gar nicht zu den anderen Messungen desselben Blechs passt. Oft lag das Blech schief oder es war Schmutz dazwischen.',
      '999 / 1000 / 1012 µm: Der letzte Wert ist ein Ausreißer.'
    ],
    un: [
      'Messunsicherheit',
      'Jede Messung hat selbst einen kleinen Fehler. Liegt das Ergebnis nahe an der Grenze, kann man nicht sicher sagen, ob es in Ordnung ist. Die App nennt das „grenzwertig“.',
      'Abweichung 0,9 µm, Toleranz 1 µm, Unsicherheit ±0,3 µm: grenzwertig.'
    ],
    cg: [
      'Cg und Cgk',
      'Zeigt, ob das Messgerät für die Toleranz des Produkts genau genug ist. Cg bewertet nur die Streuung, Cgk auch die Lage. Üblich sind mindestens 1,33.',
      'Dafür ein Blech 25- bis 50-mal messen.'
    ],
    sigma: [
      'Sigma',
      'Maß für die Streuung. Im Bereich von ±2 Sigma liegen etwa 95 von 100 Messungen, bei ±3 Sigma fast alle.',
      'Sigma 0,5 µm: 95 von 100 Werten liegen innerhalb von ±1 µm.'
    ],
    farb: [
      'Farbtafel',
      'Jedes Feld ist ein Kanal bei einer Dicke. Grau heißt nahe am Soll, blau zu dünn, orange zu dick. Je kräftiger die Farbe, desto näher an der Toleranzgrenze. Ein roter Punkt heißt: außerhalb.',
      'Eine farbige Zeile deutet auf das Blech oder den Stapel hin, eine farbige Spalte auf den Kanal.'
    ]
  };
  // Feste Übersetzungen. Reihenfolge egal, längere Einträge gehen vor. Eigene Wörter stehen in W_.fach
  const FACH = [
    ['Abnahme', 'acceptance test'],
    ['Abschirmung', 'shielding'],
    ['Abweichung', 'deviation'],
    ['Anlage', 'system'],
    ['Anlagensteuerung', 'system control'],
    ['Anschlusskasten', 'junction box'],
    ['Antrieb', 'drive'],
    ['Bandmitte', 'strip centre'],
    ['Bandkante', 'strip edge'],
    ['Bandbreite', 'strip width'],
    ['Blechsatz', 'plate set'],
    ['C-Bügel', 'C-frame'],
    ['Dickenmessung', 'thickness measurement'],
    ['Dickenmessanlage', 'thickness gauge'],
    ['Dichtung', 'seal'],
    ['Detektor', 'detector'],
    ['Druckluft', 'compressed air'],
    ['Endschalter', 'limit switch'],
    ['Ersatzteil', 'spare part'],
    ['Fensterfolie', 'window foil'],
    ['Filter', 'filter'],
    ['Genauigkeitskontrolle', 'accuracy check'],
    ['Hochspannung', 'high voltage'],
    ['Hochspannungserzeuger', 'high-voltage generator'],
    ['Inbetriebnahme', 'commissioning'],
    ['Ionisationskammer', 'ionisation chamber'],
    ['Istwert', 'actual value'],
    ['Kalibrierung', 'calibration'],
    ['Kaltwalzwerk', 'cold rolling mill'],
    ['Kanal', 'channel'],
    ['Kettenspannung', 'chain tension'],
    ['Kollimator', 'collimator'],
    ['Kühlwasser', 'cooling water'],
    ['Kühlung', 'cooling'],
    ['Linearität', 'linearity'],
    ['Mehrkanalmessung', 'multi-channel measurement'],
    ['Messbereich', 'measuring range'],
    ['Messbügel', 'measuring frame'],
    ['Messkopf', 'measuring head'],
    ['Messkurve', 'measuring curve'],
    ['Messwagen', 'measuring carriage'],
    ['Messwert', 'measured value'],
    ['Mittendicke', 'centre thickness'],
    ['Netzteil', 'power supply'],
    ['Nullpunkt', 'zero point'],
    ['Parkposition', 'park position'],
    ['Prüfblech', 'test plate'],
    ['Prüfkörper', 'test piece'],
    ['Rohrwalzwerk', 'tube mill'],
    ['Röntgenröhre', 'X-ray tube'],
    ['Röntgenstrahler', 'X-ray source'],
    ['Rückkühler', 'recooler'],
    ['Schaltschrank', 'control cabinet'],
    ['Schleppkette', 'drag chain'],
    ['Shutter', 'shutter'],
    ['Sicherheitskreis', 'safety circuit'],
    ['Sollwert', 'nominal value'],
    ['Spülluft', 'purge air'],
    ['Steckverbinder', 'connector'],
    ['Steuerung', 'controller'],
    ['Strahler', 'source'],
    ['Strahlenschutz', 'radiation protection'],
    ['Strahlenschutzbeauftragter', 'radiation protection officer'],
    ['Strahlenwarnleuchte', 'radiation warning lamp'],
    ['Streuung', 'scatter'],
    ['Szintillator', 'scintillator'],
    ['Temperaturfühler', 'temperature sensor'],
    ['Toleranz', 'tolerance'],
    ['Verdrahtung', 'wiring'],
    ['Verschleiß', 'wear'],
    ['Walzgerüst', 'mill stand'],
    ['Walzstraße', 'rolling mill line'],
    ['Warmbandstraße', 'hot strip mill'],
    ['Wartung', 'maintenance'],
    ['Wärmetauscher', 'heat exchanger'],
    ['Zentralschmierung', 'central lubrication']
  ];
  const nrm = t =>
    String(t || '')
      .toLowerCase()
      .trim();
  // Gesamte Liste, eigene Einträge ersetzen feste mit demselben Wort
  function liste(own) {
    const m = new Map(FACH.map(([a, b]) => [nrm(a), { a, b }]));
    for (const [a, b] of own || []) if (a && b) m.set(nrm(a), { a, b, own: 1 });
    return [...m.values()].sort((x, y) => x.a.localeCompare(y.a, 'de'));
  }
  // Über dieser Länge laufen die Fachwort-Funktionen nicht: ein Antwortfeld ist kurz, ein Riesentext würde die App bremsen
  const GRENZE = 20000;
  const RX = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Welche Fachwörter stehen im Text? Auch mit Beugung (Detektoren, der Röntgenröhre) und als letzter Teil eines zusammengesetzten Wortes nicht
  const ENDE = '(?:e|en|er|ern|es|s|n|nen|se|sen)?';
  function finde(t, own, von = 'a') {
    const zu = von === 'a' ? 'b' : 'a',
      o = [];
    let r = String(t || '');
    if (r.length > GRENZE) return [];
    for (const x of liste(own).sort((p, q) => q[von].length - p[von].length)) {
      const re = new RegExp('(^|[^\\p{L}\\p{N}])(' + RX(x[von]) + (von === 'a' ? ENDE : '(?:s|es)?') + ')(?![\\p{L}\\p{N}])', 'giu');
      let n = 0;
      r = r.replace(re, (m, a) => {
        n++;
        return a + ' '.repeat(m.length - a.length);
      });
      if (n) o.push({ von: x[von], zu: x[zu], own: x.own });
    }
    return o.sort((p, q) => p.von.localeCompare(q.von, 'de'));
  }
  // Fremde Wörter im englischen Text durch die festen Begriffe ersetzen; liefert Text und Zahl der Ersetzungen
  function ersetze(t, own) {
    let n = 0;
    if (String(t || '').length > GRENZE) return { t, n: 0 };
    for (const x of liste(own).sort((p, q) => q.a.length - p.a.length)) {
      if (nrm(x.a) === nrm(x.b)) continue;
      const re = new RegExp('(^|[^\\p{L}\\p{N}])(' + RX(x.a) + '(' + ENDE.slice(3, -2) + ')?)(?![\\p{L}\\p{N}])', 'giu');
      t = t.replace(re, (m, a, w, e, at, all) => {
        n++;
        const mz = e && /^(e|en|er|ern|n|nen|se|sen)$/.test(e),
          b = mz && !/s$/.test(x.b) ? (/[^aeiou]y$/.test(x.b) ? x.b.slice(0, -1) + 'ies' : x.b + 's') : x.b;
        const start = at === 0 || /[.!?\n]\s*$/.test(all.slice(Math.max(0, at - 80), at) + a);
        return a + (start ? b[0].toUpperCase() + b.slice(1) : b);
      });
    }
    return { t, n };
  }
  return { HILFE, FACH, liste, finde, ersetze };
})();
