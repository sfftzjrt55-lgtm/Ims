// Liest die App Teile richtig aus Dokumenten? Alle Beispiele sind erfunden. Aufruf: node tests/teileliste.test.js
const { lade, ok, ende } = require('./lade');
global.window = global;
lade('app/fach/teileliste.js');
const T = IMSTeileliste,
  k = L => L.map(x => [x.m, x.n, x.nr, x.sn].join('|')).join(' / '),
  P = (...z) => z.map(r => r.map(([x, w, t]) => ({ x, w, t })));
const soll = (R, fest, s, t) => {
  const L = T.lese(R, fest);
  ok(k(L) === s, t, k(L));
  return L;
};
// 1. Tabellen aus Excel und CSV, Spalten in beliebiger Reihenfolge, deutsch und englisch
soll([['Lieferschein 1'], [], ['Pos', 'Artikel-Nr.', 'Bezeichnung', 'Menge', 'Einheit', 'Preis'], ['1', '4711-22', 'Röntgenröhre', '2', 'Stk', '1200,00'], ['2', 'A 100.5', 'Dichtung 40 mm', '10', 'Stk', '1,50'], ['Summe', '', '', '', '', '2415,00']], true, '2|Röntgenröhre|4711-22| / 10|Dichtung 40 mm|A 100.5|', 'Excel deutsch');
soll([['Qty', 'Part No.', 'Description', 'Serial No.'], ['1', 'XR-200', 'X-ray tube', 'SN7781'], ['3', 'F-12', 'Window foil', '']], true, '1|X-ray tube|XR-200|SN7781 / 3|Window foil|F-12|', 'Excel englisch');
soll([['Artikel', 'Bezeichnung', 'Bestellmenge', 'Liefermenge'], ['K-1', 'Kabel', '5', '3']], true, '3|Kabel|K-1|', 'gelieferte Menge zählt');
soll([['Teil', 'Anzahl'], ['Lüfter', '2']], true, '2|Lüfter||', 'nur Teil und Anzahl');
ok(T.lese([['Teil', 'Anzahl'], ['Lüfter', '2']], true)[0].w.includes('keine Teilenummer gefunden'), 'fehlende Nummer wird genannt');
// 2. PDF mit Lage auf der Seite: rechtsbündige Mengen, leere Zellen, Folgezeilen, Seitenwechsel, Summe, Versand
const H = [[50, 20, 'Pos.'], [80, 45, 'Artikel-Nr.'], [170, 60, 'Bezeichnung'], [380, 30, 'Menge'], [440, 40, 'Einzelpreis'], [510, 30, 'Gesamt']];
soll(P([[50, 90, 'Musterfirma GmbH']], [[50, 60, 'Lieferschein'], [120, 40, '2027-001']], H, [[50, 5, '1'], [80, 50, '70.123-4'], [170, 80, 'Detektor'], [255, 40, 'kpl.'], [400, 10, '2'], [445, 35, '1.250,00'], [510, 30, '2.500,00']], [[170, 90, 'mit Vorverstärker']], [[170, 110, 'Serien-Nr.: D1001, D1002']], [[50, 5, '2'], [80, 30, '88-001'], [170, 60, 'Dichtring'], [395, 15, '12'], [510, 30, '6,00']], [[50, 60, 'Übertrag'], [510, 30, '2.506,00']], [[50, 50, 'Seite 1 von 2']], [[50, 90, 'Musterfirma GmbH']], H, [[50, 5, '3'], [80, 30, '99-7'], [170, 60, 'Kühlschlauch'], [390, 20, '1,5'], [415, 8, 'm']], [[50, 5, '4'], [170, 60, 'Versandkosten'], [400, 10, '1']], [[50, 60, 'Gesamtsumme'], [510, 30, '2.700,00']], [[50, 5, '7'], [80, 60, 'Bankverbindung']]), false, '2|Detektor kpl. mit Vorverstärker|70.123-4|D1001, D1002 / 12|Dichtring|88-001| / 1.5|Kühlschlauch|99-7|', 'PDF');
// 3. Freie Zeilen
soll([['2 Stk 4711-22 Röntgenröhre 1.200,00 €'], ['3 x Sicherung 10 A, Art.-Nr. SI-10A'], ['Ansprechpartner: Max Muster, Tel. 0201 123456'], ['45127 Essen'], ['1. 5 Stück Filterfolie']], false, '2|Röntgenröhre|4711-22| / 3|Sicherung 10 A|SI-10A| / 5|Filterfolie||', 'freie Zeilen');
// 4. Typenschild
soll([['Beispiel Hochspannung'], ['Type: HV-Generator 60 kV'], ['Part No.: HV60-200'], ['S/N 2024-0815']], false, '1|HV-Generator 60 kV|HV60-200|2024-0815', 'Typenschild');
// 5. Nichts erfinden
for (const R of [[['Sehr geehrte Damen und Herren'], ['Tel. 0201 123456'], ['Datum 12.01.2027']], [], [['']], [['Soll mm', 'Ist mm'], ['1', '1,001']]]) ok(!T.lese(R, false).length, 'nichts erfunden', k(T.lese(R, false)));
// 6. Unklare Menge wird markiert, Steuerzeichen und Überlänge schaden nicht
ok(T.lese([['Menge', 'Bezeichnung', 'Teilenummer'], ['1.000', 'Schraube', 'M8-20']], true)[0].w.includes('Menge prüfen'), '1.000 ist unklar');
{
  const L = T.lese([['Menge', 'Bezeichnung', 'Teilenummer'], ['1', 'a\u202eb\u0000' + 'x'.repeat(5000), 'N-1']], true);
  ok(L[0].n.length <= 120 && !/[\u0000-\u001f\u202e]/.test(L[0].n), 'gesäubert');
}
ok(T.lese([['Menge', 'Bezeichnung'], ...Array(5000).fill(['1', 'Teil'])], true).length === T.MAX, 'Obergrenze');
{
  const t = Date.now();
  T.lese([['1 ' + 'a-'.repeat(200)], ['Serien-Nr. ' + 'A1,'.repeat(130)], ['9'.repeat(400)]].flatMap(r => Array(300).fill(r)), false);
  ok(Date.now() - t < 1500, 'nicht ausbremsbar', Date.now() - t);
}
ok(T.bestellt([['Lieferschein Nr. 5']]) && !T.bestellt([['Angebot']]), 'Lieferschein heißt bestellt');
ende();
