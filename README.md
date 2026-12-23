# Ims

IMS IBN & Bericht – Offline-App zum Ausfüllen von IBN- und Serviceberichten: https://sfftzjrt55-lgtm.github.io/Ims/

## Aufträge, Modi und Vorlagen

- Ein Auftrag enthält beliebig viele Dokumente (IBN, Service, Wartung, Bereitschaft), je Arbeitsnachweis eines. Speicher: `wsp` (Liste), `doc:<id>` (Stand), `dt:<id>` (Word-Datei), `meta` (geöffnetes Dokument). Alles AES-verschlüsselt.
- Wartungscheckliste (DE/EN) und Bereitschaft werden am Inhalt erkannt (`docMode` in `app.js`). Die Anlagen-Fragen (`ANL`) setzen fehlende Teile auf „nicht vorhanden“.
- `reise.js` – Reisekostenabrechnung aus den Arbeitsnachweisen: füllt die Excel-Vorlage (auch die ActiveX-Auswahllisten), PDF-Kopie, Belege, Ersatzbeleg.
- `korrektur.js`, `korrektur/` – Autokorrektur Deutsch/Englisch (offline, Wortlisten siehe dortige Lizenzen, gebaut mit `tools/build-korrektur.py`) und strenge Prüfung von Datum (01.01.2027) und Uhrzeit (19:00).
- `laptop.css`, `bilder/` – eigenes Laptop-Design (nur breite Fenster mit Maus). Die drei Stahlwerk-Bilder sind selbst mit Blender gerendert, keine Fremdrechte. Handy und Tablet laden sie nicht.
- `plan.js`, `plan.css` – Planung kommender Einsätze (Balkenplan) und Jahresübersicht mit Excel-Datei. `schrift/` – Schrift Barlow (SIL Open Font License), nur am Laptop geladen.
- **Firmenvorlagen und persönliche Angaben gehören nicht in dieses öffentliche Repo.** `tools/build-vorlagen.py` baut daraus „IMS Vorlagen.zip“, das einmal in der App geladen wird.

## Genauigkeitskontrolle mit Prüfkörpern

- `pruef.js` – Blechsätze, Stapel berechnen, Linearitätsplan, Messdateien je Kanal, Mittendicke und alle Lamellen gegen die Toleranz, Vergleich mit einer alten Messung, Excel-Tabelle. Läuft im Shadow-DOM, speichert nur über die App (verschlüsselt: `pk:<id>`, `pks`, `pkv` (Verlauf je Anlage), `pkt`, `pkx:<id>`).
- Gebaut aus `tools/pruef-quelle.html` mit `tools/build-pruef.py`, danach `tools/build-sri.py`.
- Mehrere Messsysteme je Auftrag, Vergleich untereinander je Straße. Der Auswertungstext kommt automatisch unter Bemerkungen (Bericht: Anmerkungen), Tabellen und Diagramme direkt unter Messwerte, Excel und Kunden-PDF in den Ordner Messwerte. Von Hand geänderter Text wird nicht überschrieben.
- **Blechdaten und Kundentabellen gehören nicht in dieses öffentliche Repo.**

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
