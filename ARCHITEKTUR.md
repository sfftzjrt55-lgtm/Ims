# Architektur

Eine Web-App ohne Server. Alles läuft im Browser des Geräts, `sw.js` hält die App offline bereit. Kein Bauschritt mit fremden Werkzeugen: Was im Repo steht, läuft genau so auf dem Gerät und lässt sich dort nachprüfen.

## Schichten

Eine Schicht darf nur sich selbst und die Schichten **unter** ihr benutzen. `tests/architektur.test.js` prüft das bei jeder Änderung.

| Ordner | Aufgabe | Darf Seitenelemente anfassen |
|---|---|---|
| `app/oberflaeche` | Seiten, Dialoge, Ablauf eines Auftrags | ja |
| `app/bausteine` | in sich geschlossene Seiten: Stempeluhr, Reisekosten, Planung, Messwerte, Ersatzteile | ja |
| `app/dienste` | Gerätefunktionen: Texterkennung, Diktat, Weltkarte | nur eigene |
| `app/fach` | Rechnen und Auswerten: Messwerte, Blechstapel, alte Berichte, Accuracy-Tabelle | nein |
| `app/sprache` | Deutsch und Englisch, Autokorrektur, Satzvorschläge, Fachwörter | nein |
| `app/kern` | Sicherheit und Speicher | nein |

`app/gestaltung` enthält die Stile: `grund`, `plan`, `stil`, zuletzt `laptop`.

Fremde Bibliotheken und Daten liegen getrennt in `pdfjs`, `ocr`, `whisper`, `schrift`, `karte`, `korrektur` und als `*.min.js`.

## Der Kern

| Datei | Aufgabe |
|---|---|
| `wache.js` | prüft alles Eingelesene, entschärft HTML, feste Fehlertexte |
| `krypto.js` | einzige Stelle mit Verschlüsselung |
| `passwort.js` | Regeln für neue Passwörter, Bremse bei falschen Versuchen |
| `hilfe.js` | kleine Hilfen ohne Zustand |
| `speicher.js` | Einträge lesen und schreiben, immer verschlüsselt |
| `sync.js` | Abgleich über Dropbox |

`speicher.js` kennt weder Oberfläche noch Abgleich. Wer beim Schreiben etwas tun muss, trägt sich in `SPEICHER.vorher` oder `SPEICHER.geaendert` ein.

## Weg der Daten

```
Eingabe / Datei ─> wache.js ─> Oberfläche ─> speicher.js ─> krypto.js ─> IndexedDB
                                                 │
                                                 └─> sync.js ─> krypto.js ─> Dropbox (nur wenn eingeschaltet)
```

## Regeln beim Ändern

1. Neue Datei: in die passende Schicht legen, in `index.html` eintragen, `python3 tools/build-sri.py` ausführen. Offline-Liste und Prüfsummen entstehen daraus von selbst.
2. Module unterhalb der Oberfläche geben genau einen Namen nach außen (`IMS…`).
3. Rechnen gehört nach `fach` und bekommt einen Test ohne Browser.
4. Neue deutsche Texte auch in `app/sprache/woerter-en.js` eintragen.
5. Die Versionsnummer steht nur in `tools/build-sri.py`.

## Bekannte Grenze

Die Dateien in `app/oberflaeche` teilen sich einen gemeinsamen Namensraum und rufen sich gegenseitig auf. Sie sind nach Seiten getrennt, aber nicht voneinander unabhängig. Ein Umbau auf echte Module lohnt sich erst, wenn mehrere Personen daran arbeiten, und dann Seite für Seite.
