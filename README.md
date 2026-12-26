# Ims

Service Tool – Offline-App zum Ausfüllen von IBN- und Serviceberichten: https://sfftzjrt55-lgtm.github.io/Ims/

Aufbau des Codes: `ARCHITEKTUR.md`. Dateien stehen unten nur mit Namen, sie liegen in `app/<Schicht>/`.

## Aufträge, Modi und Vorlagen

- Ein Auftrag enthält beliebig viele Dokumente (IBN, Service, Wartung, Bereitschaft), je Arbeitsnachweis eines. Speicher: `wsp` (Liste), `doc:<id>` (Stand), `dt:<id>` (Word-Datei), `meta` (geöffnetes Dokument). Alles AES-verschlüsselt.
- Wartungscheckliste (DE/EN) und Bereitschaft werden am Inhalt erkannt (`docMode` in `app.js`). Die Anlagen-Fragen (`ANL`) setzen fehlende Teile auf „nicht vorhanden“.
- `reise.js` – Reisekostenabrechnung aus den Arbeitsnachweisen: füllt die Excel-Vorlage (auch die ActiveX-Auswahllisten), PDF-Kopie, Belege, Ersatzbeleg.
- `korrektur.js`, `korrektur/` – Autokorrektur Deutsch/Englisch (offline, Wortlisten siehe dortige Lizenzen, gebaut mit `tools/build-korrektur.py`) und strenge Prüfung von Datum (01.01.2027) und Uhrzeit (19:00).
- `laptop.css`, `bilder/` – eigenes Laptop-Design (nur breite Fenster mit Maus). Die drei Stahlwerk-Bilder sind selbst mit Blender gerendert, keine Fremdrechte. Handy und Tablet laden sie nicht. `start.jpg` ist der Hintergrund der Sperrseite auf allen Geräten.
- `plan.js`, `plan.css` – Planung kommender Einsätze (Balkenplan) und Jahresübersicht mit Excel-Datei. `schrift/` – Schrift Barlow (SIL Open Font License), nur am Laptop geladen.
- **Firmenvorlagen und persönliche Angaben gehören nicht in dieses öffentliche Repo.** `tools/build-vorlagen.py` baut daraus „IMS Vorlagen.zip“, das einmal in der App geladen wird.

## Stempeluhr und Einsatzdaten

- `zeit.js` – liest die IMS-Einsatzdatei (XFDF), füllt passende Felder im Bericht, erfasst Zeiten je Einsatz (Arbeitstag, Anreisetag, Abreisetag) und gibt den Stundennachweis als XFDF und PDF-Kopie aus. Monatsübersicht mit Samstagen, Sonntagen, Feiertagen (NRW), Reisetagen und Inland/Ausland als Excel-Datei. Alles verschlüsselt auf dem Gerät.
- `tools/build-sri.py` – nach jeder Änderung an den Skripten ausführen (Prüfsummen und Versionskennung).

## Offline-Spracherkennung (Whisper)

- `whisper.js` – lädt das Sprachmodell einmalig **nur von der eigenen Adresse**, prüft jeden Teil und jede Datei per SHA-256 gegen die darin fest eingetragenen Prüfsummen und speichert alles AES-256-GCM-verschlüsselt auf dem Gerät (Schlüssel durch das App-Passwort geschützt). Mikrofon, Sprechpausen-Erkennung, Befehle.
- `whisper-worker.js` – führt Whisper im Hintergrund aus; ohne Netzzugang.
- `whisper/engine/` – transformers.js 4.3.2 und onnxruntime-web 1.31 (WebAssembly).
- `whisper/base/`, `whisper/small/` – Modelle `onnx-community/whisper-base` und `-small` (8-Bit), große Dateien als Teile `.p00`, `.p01` … (je 20 MiB, unter der 25-MB-Grenze).
- `tools/build-whisper.py` – baut die Teile und trägt Prüfsummen in `whisper.js`, `index.html` (SRI) und `sw.js` ein.

Der Ton verlässt das Gerät nie. Die Content-Security-Policy erlaubt Verbindungen nur zur eigenen Adresse (`connect-src 'self'`).

Name, Personalnummer, Startort und Unterschrift trägt jeder Nutzer unter „Mehr“ → „Meine Angaben“ selbst ein. Sie bleiben verschlüsselt auf dem Gerät.

## Messwerte

- `mess.js` – rechnet: liest die CSV-Dateien des Messsystems (auch ohne Kopfzeile), prüft jede Messung gegen Prozent und wahlweise Grenzen in µm, sucht Drift, Versatz, Krümmung, Ausreißer und auffällige Kanäle, erzeugt Excel und PDF.
- Vor und nach dem Abgleich: Dateien mit `ph: "v"` oder Zeilen vor der Uhrzeit `ab` bilden die Reihe „vorher“; für das Urteil zählt immer die Reihe danach. `fehlt()` meldet geplante, nicht gemessene Dicken, `blech…` ein wahrscheinlich falsches Blech.
- `blech.js` – Blechliste lesen, Dicken und Stapel für den Messbereich oder für Wunschdicken suchen.
- `messwerte.js` – die Seite dazu. `teile.js` – Ersatzteilliste und eingebaute Teile je Anlage. `teileladen.js` – Teile aus PDF, Word, Excel, CSV oder Foto vorschlagen, prüfen, übernehmen; `fach/teileliste.js` zerlegt die Zeilen.

## Sprache der App

- `sprache.js`, `woerter-en.js` – Deutsch oder Englisch, gewählt beim ersten Start, änderbar unter „Mehr“ → „Sprache der App“. Die App ist auf Deutsch geschrieben; auf Englisch wird jeder Text beim Anzeigen ersetzt, in Excel- und PDF-Dateien mit `TX()`. **Neue deutsche Texte immer auch in `woerter-en.js` eintragen** (deutsch, Tabulator, englisch; `{0}` ist ein Platzhalter). In der englischen App gibt es nur englische Berichte und Checklisten.
- `satz.js` – Satzvorschläge: feste Regeln für fachliche Formulierungen, Deutsch und Englisch, ganz auf dem Gerät. Beispiele in `tests/satz.test.js`.

## Anleitung

- `anleitung/` (Deutsch) und `anleitung/en/` (Englisch) – Anleitung in der App („Mehr“ → „Anleitung“): `anleitung.html` mit Bildern und `Anleitung.pdf` zum Herunterladen. Alle Daten darin sind erfunden. Neu bauen: Dicken in der App stehen immer in µm. `tools/anleitung/daten.py <Daten>`, dann `bilder.py <Daten> <Ziel> de` und `en` (Bilder aus der laufenden App), `diagramme.py <Ziel> de` und `en` (Kapitel 5), Bilder nach `anleitung/` kopieren, `pdf.py de` und `en`, zum Schluss `tools/build-sri.py`.

## Sicherheit

Regeln, Threat Model, Gesetze und Normen, Bibliotheken und Adressen stehen in `sicherheit/`. Lücken melden: `SECURITY.md`. Verschlüsselt wird nur in `krypto.js`, Eingelesenes prüft `wache.js`, der Abgleich steht in `sync.js`. Diese drei Dateien haben keine Oberfläche.

Zum Gegenlesen: `sicherheit/CHECKLISTE.md`.

## Info-Funktion

- `sprache/infos.js` – alle Erklärungen zu Knöpfen, Seiten und Fenstern, Deutsch und Englisch nebeneinander. Neuer Knopf: dort einen Eintrag ergänzen, sonst schlägt `tests/browser/info.py` fehl.
- `oberflaeche/info.js` – das „i“ in den Knöpfen, das Fenster, die Info zur Seite und der Info-Modus. Das Zeichen malt die Gestaltung über `data-inf`, im Knopf selbst steht nichts Zusätzliches.

## Was ist neu und Einführung

- `sprache/neues.js` – je Version kurze Punkte und die sieben Schritte der Einführung. Neue Version: oben einen Eintrag ergänzen, sonst schlägt `tests/neues.test.js` fehl. `oberflaeche/einfuehrung.js` zeigt beides.
- `tests/browser/safari.py` – prüft die App in WebKit, der Browser-Technik von Safari (`apt install webkit2gtk-driver xvfb`).

## Tests

`for t in tests/*.test.js; do node "$t"; done` – nur künstliche Daten. Browser-Tests mit Angriffen: `python3 tests/browser/sicherheit.py`. GitHub führt sie bei jedem Push aus (`.github/workflows/tests.yml`).
