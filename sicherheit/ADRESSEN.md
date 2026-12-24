# Alle Internetadressen in der App

`tests/regeln.test.js` stoppt, sobald im eigenen Code eine Adresse steht, die hier fehlt.

## Dorthin verbindet sich die App selbst

| Adresse | Wofür | Wann |
|---|---|---|
| eigene Adresse (GitHub Pages) | App-Dateien, Wortlisten, Karte, Anleitung, Sprachmodell, Texterkennung | beim Laden, Update, erste Nutzung |
| `https://api.dropboxapi.com` | Abgleich: Liste, Anmeldung, Löschen | nur wenn eingeschaltet |
| `https://content.dropboxapi.com` | Abgleich: verschlüsselte Dateien | nur wenn eingeschaltet |

Alles andere sperrt die Content-Security-Policy in `index.html`.

## Links, die sich erst nach Tippen im Browser öffnen

| Adresse | Wofür | Was dabei übergeben wird |
|---|---|---|
| `https://www.dropbox.com` | Anmeldung (`sync.js`), verbundene Apps ansehen (`schutz.js`) | App-Kennung und PKCE-Prüfwert, sonst nichts |
| `https://maps.apple.com` | „In Karten-App öffnen“ am iPhone (`akte.js`) | nur Koordinaten |
| `https://www.google.com` | „In Karten-App öffnen“ sonst (`akte.js`), Gerät finden (`schutz.js`) | nur Koordinaten bzw. nichts |
| `https://www.icloud.com` | Gerät finden (`schutz.js`) | nichts |

## Nur Namen, keine Verbindungen

`http://schemas.openxmlformats.org`, `http://schemas.microsoft.com`, `http://www.w3.org`, `http://ns.adobe.com`, `http://purl.org`: feste Kennungen in Word-, Excel- und PDF-Dateien.

`https://ims.invalid` im Diktat-Worker ist absichtlich unerreichbar: Der Worker beantwortet seine Dateien selbst aus dem Speicher und hat keinen Netzzugang.

Adressen in den Bibliotheken (z. B. `cdn.jsdelivr.net`, `huggingface.co`, `github.com`) sind Lizenzhinweise oder Voreinstellungen, die die App durch eigene Dateien ersetzt. Die Content-Security-Policy würde jede Verbindung dorthin verweigern.
