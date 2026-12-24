# Threat Model – IMS IBN & Bericht

Stand: Version 2.19. Methode: STRIDE (Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege).
Dieses Dokument beschreibt, was geschützt wird, gegen wen, womit, und was **nicht** geschützt werden kann.

## 1. Was geschützt wird

| Wert | Wo |
|---|---|
| Berichte, Checklisten, Zeiten, Reisekosten, Kundendaten, Fotos, Unterschriften | IndexedDB `formular-assistent`, Dropbox-App-Ordner, Sicherungsdatei `.imsb` |
| App-Passwort | nur im Kopf des Nutzers; für Face ID zusätzlich verschlüsselt auf dem Gerät |
| Hauptschlüssel (lokal) | nur Arbeitsspeicher, nicht auslesbar (`extractable: false`) |
| Abgleich-Schlüssel (Dropbox) | verschlüsselt mit dem Hauptschlüssel (lokal), verschlüsselt mit dem Abgleich-Passwort (`tresor.json`) |
| Dropbox-Zugang | Refresh-Token verschlüsselt lokal, Access-Token nur im Arbeitsspeicher |
| Der App-Code selbst | GitHub-Repo, Auslieferung über GitHub Pages |

## 2. Angreifer

- **A1** findet oder stiehlt das gesperrte Gerät.
- **A2** kann Dateien im Dropbox-App-Ordner lesen, ändern, löschen, zurückspielen (gestohlenes Konto, Anbieter).
- **A3** schickt eine präparierte Datei (Word, Excel, PDF, XFDF, CSV, Foto, Vorlagenpaket, Sicherung).
- **A4** lockt auf eine Webseite, die die App einbettet oder die Dropbox-Rückkehr fälscht.
- **A5** übernimmt das GitHub-Konto oder eine Bibliothek.
- Nicht betrachtet: Schadsoftware mit vollem Zugriff auf das entsperrte Gerät, erpresste Passwörter.

## 3. Vertrauensgrenzen

```
 Nutzer ──(G1)── Browser-Sandbox: App-Code + Arbeitsspeicher
                    │(G2)          │(G3)              │(G4)             │(G5)
               IndexedDB/Cache   Dateien rein/raus   Dropbox (HTTPS)   GitHub Pages (Code)
```

Einen lokalen Helfer oder Server gibt es nicht.

| Grenze | Regel |
|---|---|
| G2 Speicher | Alles außer Salt, Face-ID-Kennung und Formatmarke ist AES-256-GCM-verschlüsselt und an seinen Namen gebunden |
| G3 Dateien | Größe, ZIP-Inhalt, Tiefe, Feldnamen und Aufbau werden in `wache.js` geprüft, bevor etwas übernommen wird |
| G4 Dropbox | Nur Verschlüsseltes geht hinaus. Was hereinkommt, muss echt, neuer als der bekannte Stand und richtig aufgebaut sein |
| G5 Code | Prüfsummen (SRI), Content-Security-Policy, Update nur nach Tippen, Tests vor jeder Veröffentlichung |

## 4. STRIDE

| | Angriff | Gegenmaßnahme | Rest |
|---|---|---|---|
| **S** | A4 fälscht die Rückkehr von Dropbox | PKCE (S256) + zufälliges `state`, 15 Minuten gültig, danach gelöscht | – |
| **S** | A4 bettet die App ein (Clickjacking) | App bleibt gesperrt, wenn sie nicht das oberste Fenster ist | `frame-ancestors` geht nur als Server-Kopfzeile, GitHub Pages bietet das nicht |
| **T** | A2 ändert ein Bit, kürzt, vertauscht Dateien | GCM-Prüfwert, Name und Version in den Zusatzdaten (AAD) | – |
| **T** | A2 spielt eine ältere echte Datei zurück | Steigender Zähler im verschlüsselten Kopf, Gerät merkt sich den letzten | Ein **neu verbundenes** Gerät kennt den letzten Stand nicht |
| **T** | A2 löscht Dateien | Wird nur übernommen, wenn nichts mehr darauf verweist und lokal nichts geändert ist | Löschen im Dropbox selbst ist nicht zu verhindern: Sicherung |
| **T** | A1 vertauscht Einträge in IndexedDB | Eintrag ist an seinen Schlüsselnamen gebunden | Zurückspielen älterer eigener Einträge auf demselben Gerät |
| **T** | A5 ändert den Code | SRI, Tests, Zwei-Faktor-Anmeldung, kleine Zahl fester Bibliotheken | Wer das GitHub-Konto hat, kann eine neue Version ausliefern |
| **R** | „Das habe ich nicht geändert“ | Änderungsverlauf in der App, Freigabe-Prüfwert je Dokument | Kein rechtsverbindlicher Nachweis |
| **I** | A1 liest den Speicher | PBKDF2-SHA-256, 600.000 Runden, 16 Byte Salt; Sperre nach 15 min / 2 min im Hintergrund | Alte Passwörter von vor 2.18 dürfen kürzer sein. Neue: ab 12 Zeichen, leicht zu erratende abgelehnt |
| **S** | A1 probiert Passwörter am Gerät | Nach fünf Fehlern Wartezeit, bis 15 Minuten | Wer den Speicher kopiert oder Websitedaten ändert, umgeht die Wartezeit |
| **T** | A1 ändert am offenen Gerät das Passwort | Jetziges Passwort nötig (fehlte bis 2.18) | – |
| **I** | Daten bleiben länger als nötig | Erinnerung und Aufräumen, Suche nach Personen | Exportierte Dateien und Sicherungen |
| **I** | A1 sieht die App-Vorschau | Abdeckung, sobald die App verlassen wird | Zeitpunkt des Bildes bestimmt das Betriebssystem |
| **I** | A1 liest die Namen der Einträge | Nur zufällige Kennungen. Bis 2.17.1 standen Kunde und Nummern im Namen des Messverlaufs, wird beim Entsperren umbenannt | Alte Sicherungsdateien enthalten diese Namen weiter |
| **I** | A2 liest Dropbox | Inhalt und Dateinamen verschlüsselt bzw. HMAC | Zahl, Größe und Zeitpunkt der Dateien sind sichtbar |
| **I** | Fehlermeldungen verraten Technik | Nur eigene Texte, sonst kurze Nummer | – |
| **I** | Karten-App erfährt den Kunden | Nur Koordinaten, erst nach Tippen | Koordinaten selbst |
| **D** | A3 schickt ZIP-Bombe, tiefes JSON, Riesendatei | Grenzen in `wache.js` | Große gültige Dateien brauchen Zeit |
| **D** | A2 setzt die Rundenzahl im Tresor hoch | Nur 600.000 bis 2.000.000 erlaubt | – |
| **E** | A3 schleust HTML/Skript ein | Text wird beim Einsetzen entschärft, `wache.js` prüft zusätzlich jede HTML-Zuweisung, CSP ohne Inline-Skripte und ohne `eval` | `style-src 'unsafe-inline'` |
| **E** | Präparierte PDF (CVE-2024-4367) | pdf.js auf korrigierter Version | – |
| **E** | Prototype Pollution | `__proto__`, `constructor`, `prototype` werden abgelehnt | – |

## 5. Lebenslauf der Schlüssel

1. **Eingabe:** Passwortfeld, nach dem Entsperren geleert. Text lässt sich in JavaScript nicht sicher überschreiben (Restrisiko).
2. **Ableitung:** `PBKDF2-SHA-256`, 600.000 Runden, Salt 16 Byte aus `getRandomValues`, Ergebnis ist ein nicht auslesbarer `CryptoKey`.
3. **Nutzung:** AES-256-GCM, jede Verschlüsselung mit neuem 12-Byte-Zufallswert.
4. **Sperren:** von Hand, nach 15 Minuten ohne Eingabe, nach mehr als 2 Minuten im Hintergrund. `KEY`, Abgleich-Schlüssel und Access-Token werden verworfen, ein laufender Abgleich bricht ab, Zwischenwerte (Bytefolgen) werden mit Nullen überschrieben.
   Beim bloßen App-Wechsel wird **nicht** gesperrt, sonst wäre jede Foto- oder Dateiauswahl eine Neuanmeldung.
5. **Face ID:** Der Passkey (PRF) liefert einen Schlüssel, der nur das Passwort entschlüsselt. Ausschalten oder Passwortwechsel löscht den Eintrag.

### Dropbox-Zugang

- Anmeldung: Authorization Code + PKCE, kein App-Geheimnis, nur App-Ordner. Rechte: `account_info.read files.metadata.read files.content.read files.content.write`.
- Access-Token: nur Arbeitsspeicher, etwa 4 Stunden gültig, beim Sperren verworfen.
- Refresh-Token: im Eintrag `sy`, mit dem Hauptschlüssel verschlüsselt. Nicht in der Sicherungsdatei.
- Trennen: Widerruf bei Dropbox, dann lokal gelöscht. Klappt der Widerruf nicht (kein Internet), sagt die App das und nennt den Weg über dropbox.com.

## 6. Paketformate

### Lokal (IndexedDB), Version 2
`{v:2, iv: 12 Byte, ct: Geheimtext + 16 Byte Prüfwert}` – AAD: `ims|2|<Schlüsselname>`.
Version 1 (bis 2.17.1) hatte keine AAD. Nach dem Entsperren stellt die App Eintrag für Eintrag um, unterbrechbar. Danach steht die verschlüsselte Marke `fmt`; ab dann wird Version 1 abgelehnt.

### Dropbox-Datei, Version 2
`"IMSP" (4) | 0x02 (1) | Nonce (12) | Geheimtext + Prüfwert (16)` – AAD: `IMSP|2|<Dateiname>`.
Inhalt: `Länge (4) | Kopf {k: Name, t: Zeit, g: Gerät, c: Zähler} | Daten`. Dateiname: HMAC-SHA-256 über den Schlüsselnamen, 40 Hexzeichen + `.ims`.
Ein Salt steht nicht in der Datei: Der Schlüssel ist zufällig (256 Bit) und wird per HKDF getrennt.

- **Zähler:** `c = max(letzter + 1, Uhrzeit in ms)`. Kommt für eine bekannte Datei ein nicht größerer Zähler mit anderem Inhalt, bricht der Abgleich ab, ohne etwas zu ändern. Auch gelöschte Dateien behalten ihren letzten Zähler.
- **Version 1** (bis 2.17.1) wird nur angenommen, solange für diese Datei noch nie Version 2 gesehen wurde. Nach dem ersten vollständigen Abgleich sendet die App alle Daten (Berichte, Zeiten, Listen) einmal neu im Format 2. Fotos und Vorlagen aus der Zeit davor bleiben in Version 1, bis sie sich ändern (Restrisiko: ältere Fassung desselben Fotos).
- **Gemischte Versionen:** Ein Gerät mit 2.17.1 kann Version 2 nicht lesen. Es meldet einen Fehler, ändert und sendet nichts. Nach dem Update läuft der Abgleich weiter.
- **Parallele Änderungen:** Dropbox nimmt eine Datei nur an, wenn sie auf der letzten Fassung beruht (`update` mit `rev`). Sonst wird neu geholt und dreiseitig zusammengeführt; bei echten Widersprüchen fragt die App.

### Tresor (`tresor.json`)
`{v, it, salt (16), iv (12), ct}` – der Abgleich-Schlüssel, verschlüsselt mit dem Abgleich-Passwort. Version 2 bindet `it` und `salt` als AAD ein.

### Sicherung (`.imsb`)
`Kennung | Länge | Kopf {v, at, salt, k: [Name, Länge, Version], p} | Einträge`. `p` ist der verschlüsselte SHA-256 über den Kopf. Vor dem Ersetzen wird **alles** geprüft. Sicherungen der Version 1 bleiben lesbar.

## 7. Bewusst nicht umgesetzt

- Sperren bei jedem App-Wechsel, Salt in jeder Datei, Verzicht auf alle Bibliotheken, Umbau der ganzen Oberfläche auf einzelne DOM-Befehle: siehe `SECURITY-CONTRACT.md`.
