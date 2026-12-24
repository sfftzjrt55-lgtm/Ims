# Security Contract – verbindliche Regeln für dieses Projekt

Jede Änderung muss diese Regeln einhalten. Punkte mit ✔ prüft `tests/` automatisch, `tools/live.sh` veröffentlicht sonst nicht.

1. **Bibliotheken:** Neue Pakete nur nach ausdrücklicher Freigabe. Alle liegen im Repo, mit genauer Version und Prüfsumme in `BIBLIOTHEKEN.md`. Nichts wird von fremden Servern geladen. ✔
2. **Netz:** Die App verbindet sich nur mit der eigenen Adresse, `https://api.dropboxapi.com` und `https://content.dropboxapi.com`. Andere Adressen dürfen nur als Link stehen, der sich nach Tippen öffnet, und nur wenn sie in `ADRESSEN.md` begründet sind. ✔
3. **Verschlüsselung:** `crypto.subtle` wird nur in `krypto.js` benutzt. AES-256-GCM, neuer 12-Byte-Zufallswert je Vorgang, Name und Version als AAD, PBKDF2-SHA-256 mit mindestens 600.000 Runden und 16-Byte-Salt. ✔
4. **Im Zweifel abbrechen:** Falscher Prüfwert, unbekannte Version, falscher Aufbau, älterer Stand oder überschrittene Grenze beendet den Vorgang **ohne** etwas zu ändern. Vorhandene Daten werden dabei nie gelöscht. ✔
5. **Kein dynamischer Code:** kein `eval`, `new Function`, `document.write`, keine Zeitgeber mit Text, keine Inline-Handler. Eingesetzter Text geht durch `esc()`, jede HTML-Zuweisung zusätzlich durch `wache.js`. ✔
6. **Eingelesenes:** JSON nur über `IMSWache.json`, ZIP nur über `IMSWache.zip`, XML nur über `IMSWache.xml`. ✔
7. **Nichts Vertrauliches** im Klartext in `localStorage`, Adresszeile, Repo, Konsole oder Fehlermeldungen. Meldungen an die Oberfläche: `fehlerText(e)`. ✔
8. **Browser-Regel (CSP):** `default-src 'none'`, Skripte nur `'self'`, `blob:` (geprüfte Teile für Texterkennung und Diktat) und `'wasm-unsafe-eval'`. Kein `unsafe-eval`, kein `unsafe-inline` für Skripte, keine Platzhalter. ✔
9. **Öffentliches Repo:** keine Firmenvorlagen, keine Kundendaten, keine Namen, keine Zugangsdaten. Testdaten sind erfunden. ✔
10. **Schichten:** Keine Schicht greift nach oben, Regeln in `ARCHITEKTUR.md`. ✔
11. **Neue Passwörter** laufen durch `IMSPasswort.pruefe`. Das alte Passwort wird vor jeder Änderung verlangt. ✔
12. **Veröffentlichen** nur mit `tools/live.sh` und nur nach dem Ja des Besitzers.
