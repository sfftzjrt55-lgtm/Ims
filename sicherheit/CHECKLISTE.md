# Checkliste zum Gegenlesen (Version 2.19)

Für einen Menschen mit Programmiererfahrung, am besten nicht der Autor. Rund zwei Stunden.

1. **`app/kern/krypto.js` (ganz):** Kommt der Nonce immer aus `zufall(12)`? Steht in jedem `gcmZu` eine AAD? Wird Version 1 nur angenommen, wo `altOk === true` übergeben wird?
2. **`app/kern/sync.js`, Funktionen `auspack`, `eine`, `verbinden`, `trennen`:** Kann eine ältere oder fremde Datei übernommen werden? Bricht jeder Fehler ab, bevor etwas gespeichert wird?
3. **`app/kern/speicher.js` (`umstellen`) und `app/oberflaeche/sperre.js`:** Kann bei der Umstellung ein Eintrag verloren gehen, wenn die App mittendrin beendet wird oder gleichzeitig speichert?
4. **`app/oberflaeche/zugang.js`, Sicherung laden, Passwort ändern und Face ID:** Wird wirklich erst alles geprüft und dann ersetzt?
5. **`index.html`, Zeile 6 (Content-Security-Policy), und `app/kern/wache.js`, Funktion `sauber`:** Ist eine Adresse oder Quelle erlaubt, die nicht nötig ist?

Danach einmal von Hand: Sicherung erstellen, auf einem zweiten Gerät laden, stichprobenartig Einträge vergleichen.
