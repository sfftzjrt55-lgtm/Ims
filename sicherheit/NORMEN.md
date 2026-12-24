# Gesetze und Normen, Version 2.19

Stand 24.12.2026. Fachliche Einordnung durch Claude (KI), **keine Rechtsberatung und kein Zertifikat**. Ein Zertifikat vergeben nur zugelassene Stellen, und zwar für Organisationen oder Produkte, nicht für ein privates Projekt.

## 1. Was gilt?

| Vorschrift | Gilt hier? | Warum |
|---|---|---|
| **DSGVO, BDSG** | **Ja**, sobald echte Kunden- oder Mitarbeiterdaten in der App stehen | Verantwortlich ist in der Regel die Firma. Sie muss die Nutzung erlauben |
| **TDDDG § 25** | Ja | Speichern auf dem Gerät. Ohne Einwilligung erlaubt, weil für die gewünschte Funktion nötig. Kein Tracking |
| **BetrVG § 87** | Möglich, Sache der Firma | Elektronische Zeiterfassung ist mitbestimmungspflichtig, wenn die Firma sie einführt |
| **ArbZG, Arbeitszeiterfassung** | Pflicht der Firma | Die App ersetzt das amtliche System der Firma nicht |
| **BSIG (NIS-2)** | Nicht für die App selbst. Möglich für die Firma, auch im Maschinenbau, ab bestimmter Größe | Die Firma muss dann auch Werkzeuge ihrer Mitarbeiter in ihr Risikomanagement aufnehmen |
| **Cyber Resilience Act (EU 2024/2847)** | Derzeit wohl nein | Gilt für Produkte, die geschäftlich angeboten werden. Meldepflichten für Hersteller seit 11.09.2026, übrige Pflichten ab 11.12.2027. Verkauft oder vertreibt die Firma die App, ist neu zu prüfen |
| **BFSG (Barrierefreiheit)** | Nein | Betrifft Angebote an Verbraucher |
| **EU-KI-Verordnung** | Keine besonderen Pflichten erkennbar | Diktat und Texterkennung laufen auf dem Gerät und entscheiden nichts über Menschen |
| **BSI TR-02102-1 (2026-01)** | Empfehlung, freiwillig | Stand der Technik für Verschlüsselung |
| **BSI IT-Grundschutz** (CON.8, CON.10, APP.7), **Grundschutz++** | Freiwillig, für Firmen | Maßstab für sichere Entwicklung |
| **ISO/IEC 27001** | Freiwillig, für Firmen | Regelt die Organisation, nicht eine einzelne App |
| **OWASP ASVS 5.0** | Freiwillig | Prüfkatalog für Web-Apps, hier als Maßstab benutzt |

## 2. Erfüllt die App die Anforderungen?

✔ erfüllt, ◐ teilweise, ✘ nicht erfüllt, F liegt bei der Firma oder beim Nutzer

### DSGVO

| Artikel | Stand | Umsetzung |
|---|---|---|
| 5 Datensparsamkeit, Zweck | ✔ | Kein Tracking, kein Konto. Fotos ohne Ortsdaten. An Karten gehen nur Koordinaten |
| 5 Speicherbegrenzung | ✔ neu | Erinnerung nach 12, 24 oder 36 Monaten und Löschen in einem Schritt. F: Fristen festlegen |
| 6 Rechtsgrundlage | F | Legt die Firma fest |
| 13, 14 Information | ✔ neu | Seite „Datenschutz“, auch vor der Anmeldung. Hinweis unter der Kundenunterschrift. F: Hinweise der Firma an ihre Kunden |
| 15 bis 17 Auskunft, Berichtigung, Löschung | ✔ neu | „Person oder Firma suchen“ mit Ausgabe als Textdatei. Fotos und Dateien muss man selbst ansehen |
| 20 Übertragbarkeit | ✔ | Word, Excel, PDF, ZIP |
| 25 Datenschutz durch Voreinstellung | ✔ | Abgleich und Diktatmodell sind aus, bis man sie einschaltet |
| 28 Auftragsverarbeitung (Dropbox) | F | Vor dem Verbinden verlangt die App jetzt die Bestätigung, dass die Firma es erlaubt. Den Vertrag schließt die Firma |
| 30 Verzeichnis | F | Angaben dafür in Abschnitt 4 |
| 32 Sicherheit | ✔ | Siehe unten |
| 33 Meldung binnen 72 Stunden | F | „Gerät verloren“ führt durch die Schritte und erinnert daran, die Firma zu informieren |
| 44 ff. Übermittlung in die USA | F | Nur bei eingeschaltetem Abgleich, dort nur verschlüsselt, der Schlüssel bleibt beim Nutzer |

### Verschlüsselung (Maßstab BSI TR-02102-1)

| Punkt | Stand | Umsetzung |
|---|---|---|
| AES-256-GCM, 96-Bit-Nonce zufällig, 128-Bit-Prüfwert | ✔ | `app/kern/krypto.js` |
| Passwortableitung | ◐ | PBKDF2-SHA-256 mit 600.000 Runden (Empfehlung OWASP). Das BSI nennt Argon2id. Browser bieten es nicht an, es bräuchte eine weitere fremde Bibliothek im Kern. Ausgleich: strengere Passwortregeln |
| Zufall | ✔ | `crypto.getRandomValues`, sonst nichts |
| Quantencomputer | ✔ | Gespeicherte Daten sind nur symmetrisch mit 256 Bit geschützt. Die Verbindung selbst (TLS) bestimmen Browser und Anbieter |
| Schlüsselwechsel | ◐ | Passwortwechsel verschlüsselt alles neu. Neuer Abgleich-Schlüssel über Trennen und neu Verbinden |

### Sichere App (Maßstab OWASP ASVS 5.0, eigene Auswahl der hier zutreffenden Punkte)

| Bereich | Stand | Umsetzung |
|---|---|---|
| Entschärfen von Eingaben | ✔ | Zwei Schichten und Content-Security-Policy, 118 Textfelder je Angriff geprüft |
| Prüfen von Dateien | ✔ | Größe, Aufbau, ZIP-Grenzen, Feldnamen |
| Passwortregeln | ✔ neu | Mindestens 12 Zeichen, leicht zu erratende werden abgelehnt, keine Pflicht zu Sonderzeichen, Anzeigen möglich |
| Abgleich mit Listen gestohlener Passwörter | ✘ bewusst | Bräuchte Internet oder eine sehr große Liste |
| Altes Passwort beim Ändern | ✔ neu | Fehlte bis 2.18 |
| Bremse bei falschen Versuchen | ✔ neu | Nach fünf Fehlern 30 Sekunden, dann immer doppelt so lang bis 15 Minuten |
| Automatische Sperre | ✔ | 15 Minuten ohne Eingabe, 2 Minuten im Hintergrund |
| Anmeldung bei Dropbox | ✔ | PKCE, `state`, nur App-Ordner |
| Kopfzeilen des Servers (HSTS-Dauer, `frame-ancestors`) | ◐ | GitHub Pages erlaubt keine eigenen. Ersatz: Regeln in der Seite, eingebettet bleibt die App gesperrt |
| Protokoll von Sicherheitsereignissen | ✘ bewusst | Es gibt keinen Server. Ein Protokoll auf dem Gerät könnte ein Angreifer mit Zugriff ändern |

### Sichere Entwicklung (Maßstab CON.8, CON.10, Grundgedanken des Cyber Resilience Act)

| Punkt | Stand | Umsetzung |
|---|---|---|
| Anforderungen, Bedrohungsanalyse | ✔ | `SECURITY-CONTRACT.md`, `THREAT-MODEL.md` |
| Dokumentierte Architektur | ✔ neu | `ARCHITEKTUR.md`, automatisch geprüft |
| Versionsverwaltung, Tests vor jeder Veröffentlichung | ✔ | `tools/live.sh`, GitHub Actions |
| Stückliste der Bestandteile | ✔ neu | `stueckliste.cdx.json` (CycloneDX) |
| Suche nach bekannten Lücken | ✔ neu | vor jeder Veröffentlichung und jede Woche automatisch |
| Meldeweg für Lücken | ◐ neu | `SECURITY.md`. Der Besitzer muss „Private vulnerability reporting“ bei GitHub einschalten |
| Updates | ✔ | Werden angeboten, nicht erzwungen |
| Prüfung durch eine zweite Person | ✘ | Entwickelt und geprüft hat dieselbe KI. `CHECKLISTE.md` liegt für einen Menschen bereit |
| Zwei-Faktor-Anmeldung, geschützter Hauptzweig | F | Beim Besitzer |

## 3. Was die Firma klären muss

1. Darf die App für Kunden- und Einsatzdaten benutzt werden, auch auf einem privaten Gerät?
2. Darf der Abgleich über Dropbox benutzt werden? Wenn ja: über ein Firmenkonto mit Vertrag zur Auftragsverarbeitung.
3. Wie lange müssen Berichte und Arbeitsnachweise bleiben, wann müssen sie weg?
4. Ist der Betriebsrat zu beteiligen, falls andere Kollegen die Stempeluhr benutzen?
5. Fällt die Firma unter das BSIG (NIS-2)?

## 4. Angaben für das Verzeichnis der Verarbeitungen (Art. 30, 32)

- **Zweck:** Berichte, Checklisten, Arbeitsnachweise und Reisekosten für Einsätze beim Kunden.
- **Betroffene:** Techniker, Ansprechpartner beim Kunden.
- **Daten:** Name, Personalnummer, Unterschrift, Einsatz- und Arbeitszeiten, dienstliche Kontaktdaten, Fotos der Anlage, Belege, Messwerte, Standorte der Anlagen.
- **Empfänger:** keine. Wahlweise Dropbox (nur Verschlüsseltes). GitHub liefert den Programmcode und sieht dabei die Internetadresse, keine Inhalte.
- **Löschung:** Erinnerung nach eingestellter Frist, Löschen durch den Nutzer.
- **Schutz:** AES-256-GCM auf dem Gerät und im Abgleich, Passwort ab 12 Zeichen oder Face ID, automatische Sperre, verdeckte App-Vorschau, geprüfte Dateien, Content-Security-Policy, Prüfsummen für allen Code, Sicherungskopie, Ablauf bei Verlust.

## 5. Quellen

- BSI TR-02102-1, Version 2026-01: https://www.bsi.bund.de/dok/TR-02102
- DSK, Orientierungshilfe Digitale Dienste (§ 25 TDDDG): https://datenschutzkonferenz-online.de/media/oh/OH_Digitale_Dienste.pdf
- Cyber Resilience Act, BSI: https://www.bsi.bund.de/dok/cra-en
- NIS-2 für Unternehmen, IHK: https://www.ihk.de/darmstadt/produktmarken/digitalisierung/datenschutz-und-it-sicherheit2/nis-2-pflichten-fuer-unternehmen-6218248
- BFSG § 1: https://www.gesetze-im-internet.de/bfsg/__1.html
- Arbeitszeiterfassung, IHK: https://www.ihk.de/ulm/recht-und-steuern/arbeitsrecht/arbeitszeitrecht/arbeitszeiterfassung-5655902
- OWASP ASVS 5.0: https://github.com/OWASP/ASVS
