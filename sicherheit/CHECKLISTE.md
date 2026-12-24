# Checkliste zum Gegenlesen (Version 2.18)

Für einen Menschen mit Programmiererfahrung, am besten nicht der Autor. Rund zwei Stunden.

1. **`krypto.js` (ganz, etwa 80 Zeilen):** Kommt der Nonce immer aus `zufall(12)`? Steht in jedem `gcmZu` eine AAD? Wird Version 1 nur angenommen, wo `altOk === true` übergeben wird?
2. **`sync.js`, Funktionen `auspack`, `eine`, `verbinden`, `trennen`:** Kann eine ältere oder fremde Datei übernommen werden? Bricht jeder Fehler ab, bevor etwas gespeichert wird?
3. **`kern.js`, `umstellen` und das Entsperren:** Kann bei der Umstellung ein Eintrag verloren gehen, wenn die App mittendrin beendet wird oder gleichzeitig speichert?
4. **`zugang.js`, Sicherung laden und Face ID:** Wird wirklich erst alles geprüft und dann ersetzt?
5. **`index.html`, Zeile 6 (Content-Security-Policy), und `wache.js`, Funktion `sauber`:** Ist eine Adresse oder Quelle erlaubt, die nicht nötig ist?

Danach einmal von Hand: Sicherung erstellen, auf einem zweiten Gerät laden, stichprobenartig Einträge vergleichen.
