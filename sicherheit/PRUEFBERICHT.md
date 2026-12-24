# Prüfbericht Sicherheit, Version 2.18

Stand 24.12.2026. Geprüft wurde der fertige Code von 2.18 im Vergleich zu 2.17.1. Dateien und Zeilen beziehen sich auf 2.18. Seit 2.19 liegen sie in `app/`.

**Einordnung:** Entwickelt und geprüft hat dieselbe KI (Claude). Das ist kein unabhängiger Penetrationstest. Für das Gegenlesen durch einen Menschen gibt es `CHECKLISTE.md`.

## Gefunden und behoben

| Nr. | Schwere | Fund in 2.17.1 | Was hätte passieren können | Lösung in 2.18 |
|---|---|---|---|---|
| 1 | Mittel | Der Abgleich erkannte nicht, wenn in Dropbox eine ältere Fassung lag. Vertauschte Dateien wies er schon ab | Wer Zugriff auf das Dropbox-Konto hat, legt eine ältere Fassung zurück, ohne sie lesen zu können | Zähler je Datei, ältere Fassungen halten den Abgleich an (`sync.js` 75–80 und 104) |
| 2 | Mittel | Einträge auf dem Gerät waren nicht an ihren Namen gebunden | Wer den Gerätespeicher ändern kann, vertauscht verschlüsselte Einträge | Neues Format mit Namensbindung (`krypto.js` 20, `kern.js` `umstellen`) |
| 3 | Mittel | Kunde, Projekt und Anlage standen unverschlüsselt im Namen des Messverlaufs | Wer den Gerätespeicher auslesen kann, sieht diese Angaben ohne Passwort | Zufällige Kennungen, alte Namen werden beim Entsperren ersetzt (`ansicht.js` 46–47) |
| 4 | Mittel | Kein gemeinsames Limit für ZIP-Inhalt, Dateigröße und Datenaufbau | Eine präparierte Datei bringt die App zum Absturz | Zentraler Prüfer (`wache.js` 35–45) |
| 5 | Mittel | pdf.js 3.11.174 mit bekannter Lücke CVE-2024-4367 | Eine präparierte PDF führt Code aus. Die App hatte den nötigen Schalter bereits aus und die Browser-Regeln sperren es zusätzlich, ausnutzbar war es im Test nicht | pdf.js 6.5.438 (`analyse.js` 12) |
| 6 | Mittel | Neue Passwörter ab 8 Zeichen erlaubt | Kurze Passwörter lassen sich mit einer kopierten Sicherung schneller durchprobieren | Neue Passwörter ab 12 Zeichen (`kern.js` 41). Das alte gilt weiter |
| 7 | Niedrig | Die App-Vorschau des Handys konnte Kundendaten zeigen | Blick auf die Liste der offenen Apps | Vorschau wird verdeckt, die App bleibt offen (`zugang.js` 64–69) |
| 8 | Niedrig | Die App ließ sich in fremde Seiten einbetten | Eine fremde Seite verleitet zu Klicks | Eingebettet lässt sie sich nicht entsperren (`wache.js` 57) |
| 9 | Niedrig | Beim Trennen ohne Internet blieb der Zugang bei Dropbox bestehen, ohne Hinweis | Der Zugang bleibt gültig | Hinweis, wo er sich entziehen lässt (`sync.js` 92) |
| 10 | Niedrig | Fehlermeldungen konnten technische Einzelheiten zeigen | Hinweise auf den inneren Aufbau | Feste Texte mit Nummer (`wache.js` 6) |
| 11 | Funktion | Entsperren, bevor alles geladen war, scheiterte auf langsamen Geräten | Kein Datenverlust, aber die App blieb gesperrt | Entsperren wartet auf das Laden (`kern.js` 66) |

## Angegriffen, ohne Erfolg

- Schadcode in 118 Textfeldern mit sechs Angriffsarten. Auch mit absichtlich abgeschalteter erster Schutzschicht lief nichts.
- Vertauschte, gekürzte, veränderte und ältere Dropbox-Dateien.
- Acht manipulierte Sicherungen und eine mit falschem Passwort. Vorhandene Daten blieben unverändert.
- ZIP mit gefälschter Größenangabe, präparierte PDF, verbotene Feldnamen in Dateien.
- Umstellung der Daten mittendrin abgebrochen und fortgesetzt: 75 von 75 Einträgen erhalten.

## Was bleibt

1. Fotos und Vorlagen, die schon vor 2.18 in Dropbox lagen, haben den Schutz gegen ältere Fassungen erst, wenn sie sich ändern.
2. Ein neu verbundenes Gerät kann nicht erkennen, ob der Dropbox-Stand insgesamt veraltet ist.
3. Ist das Gerät selbst mit Schadsoftware befallen, während die App offen ist, schützt keine Web-App.
4. Wer das GitHub-Konto übernimmt, kann eine veränderte App ausliefern. Dagegen helfen Zwei-Faktor-Anmeldung und ein geschützter Hauptzweig.
5. Nach der Umstellung kann 2.17.1 die Daten nicht mehr lesen. Ein Zurück geht nur über eine Sicherung von vorher.
6. Alte Sicherungsdateien enthalten die Namen aus Fund 3 weiterhin.

## Nachprüfung 2.19

| Nr. | Schwere | Fund in 2.18 | Was hätte passieren können | Lösung in 2.19 |
|---|---|---|---|---|
| 12 | Mittel | Passwort ändern ging ohne das jetzige Passwort | Wer das offene Gerät kurz in der Hand hat, sperrt den Besitzer aus | Jetziges Passwort nötig (`app/oberflaeche/zugang.js`) |
| 13 | Mittel | Leicht zu erratende Passwörter wie „passwort1234“ wurden angenommen | Eine kopierte Sicherung lässt sich schnell durchprobieren | Prüfung in `app/kern/passwort.js` |
| 14 | Niedrig | Beliebig viele Versuche am Gerät | Durchprobieren von Hand | Wartezeit nach fünf Fehlern |
| 15 | Niedrig | Keine Löschfristen, keine Suche nach Personen, keine Datenschutzseite | Kundendaten bleiben unbegrenzt, Auskunft ist mühsam | `app/oberflaeche/datenschutz.js` |
| 16 | Niedrig | Verbinden mit Dropbox ohne Bestätigung | Kundendaten liegen ohne Erlaubnis der Firma bei einem Dritten | Haken vor dem Verbinden |
| 17 | Niedrig | Neue Lücken in Bibliotheken wären nur zufällig aufgefallen | Bekannte Lücke bleibt offen | Wöchentliche Prüfung und Prüfung vor jeder Veröffentlichung |

## Prüfung mit fremden Werkzeugen, 2.19.1

| Werkzeug | Umfang | Ergebnis |
|---|---|---|
| semgrep 1.190.0, offizielle Regeln (Stand 14.12.2026) | 835 Regeln, 81 Dateien | 1123 Hinweise. Nicht zutreffend oder schon abgesichert, bis auf Fund 18 im selben Bereich (HTML-Bau) |
| Regeln von gitleaks (Stand 23.10.2026) | 222 Regeln, ganze Git-Geschichte, 839 Textfassungen | 4 Hinweise, alle falscher Alarm. Das Programm selbst war hier nicht installierbar, die Regeln liefen in einem eigenen kleinen Programm |
| npm audit | 6 Bibliotheken | keine bekannte Lücke |
| osv-scanner | – | nicht möglich, Adresse gesperrt |

| Nr. | Schwere | Fund in 2.19 | Was hätte passieren können | Lösung in 2.19.1 |
|---|---|---|---|---|
| 18 | Niedrig | Die Art des Auftrags kam im Archiv unentschärft in die Seite (3 Stellen) | Eine manipulierte Sicherung verändert die Anzeige. Code lief nicht, die zweite Schutzschicht griff | Entschärft und auf bekannte Arten begrenzt (`app/oberflaeche/archiv.js`), neuer Test `tests/browser/felder.py` |
| 19 | Hinweis | „Schritt zurück“ prüfte Feldnamen nicht selbst | Nicht ausnutzbar, die Namen werden schon beim Lesen abgelehnt | Zusätzliche Sperre (`app/oberflaeche/schritt.js`) |
