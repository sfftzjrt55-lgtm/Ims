/* Service Tool – Was ist neu? Je Version kurze Punkte, Deutsch und Englisch nebeneinander. Die neueste steht oben.
   Bei jeder neuen Version hier einen Eintrag ergänzen, sonst schlägt tests/neues.test.js fehl.
   Einführung: [Auswahl des Ziels, Titel, Text] je Schritt, ohne Ziel steht der Hinweis in der Mitte. */
window.IMSNeues = (() => {
  'use strict';
  const V = [
    [
      '2.44',
      '28.12.2026',
      ['Diktat: Das Sprachmodell lässt sich wieder auf jedem Gerät laden.', 'Die Suche am Handy ist nicht mehr verdeckt, im Werksmodus überlappt nichts mehr.', 'Messwerte: Ab neun Kanälen sind die Kanalknöpfe eingeklappt, das Diagramm ist sofort zu sehen. Eine falsch zugeordnete Spalte lässt die Diagramme nicht mehr leer.', 'Eine Messdatei ohne zugeordnete Einheit zählt erst mit, wenn du sie zuordnest.', 'Reisekosten: „Fertig“ sagt, was noch fehlt, und springt dorthin.', 'Die Laptop-Ansicht gibt es jetzt auch in kleineren Fenstern. Im Querformat am Handy ist beim Schreiben mehr Platz.'],
      ['Dictation: the speech model can be loaded on every device again.', 'The search on the phone is no longer covered, and nothing overlaps in workshop mode.', 'Measurements: from nine channels on, the channel buttons are folded away and the chart is visible at once. A wrongly assigned column no longer leaves the charts empty.', 'A measurement file without an assigned unit only counts once you assign it.', 'Travel expenses: “Done” tells you what is missing and takes you there.', 'The laptop layout is now available in smaller windows too. In landscape on the phone there is more room for writing.']
    ],
    [
      '2.43',
      '28.12.2026',
      ['Neue Auswertung „Alle Kanäle“: Du siehst die Dicke über alle Kanäle neben der Mittendicke, mit Diagramm und Tabelle.', 'Das neue Diagramm zeigt auch, wie weit der kleinste und der größte Kanal auseinanderliegen.', 'Beim Dickenmesser gibt es dasselbe Diagramm über alle Kammern.', 'Die Auswertung steht auch im PDF, in Excel und im Bericht. Für das Urteil zählt weiter jede einzelne Messung.'],
      ['New evaluation “All channels”: you see the thickness over all channels next to the centre thickness, with chart and table.', 'The new chart also shows how far apart the lowest and highest channels are.', 'For a thickness gauge there is the same chart over all chambers.', 'The evaluation is also in the PDF, in Excel and in the report. The verdict still depends on every single reading.']
    ],
    [
      '2.42',
      '27.12.2026',
      ['Wichten: Du wählst, ob alle Bleche oder nur die aus dem Messplan gewichtet werden. Alle Bleche sind genauer.', 'Suche nach der Ursache: Die App berücksichtigt jetzt, dass jedes Blech ein wenig ungenau ist. Ein falsches Blech und ein falscher zweiter Blechsatz werden viel sicherer erkannt.', 'Bleche mit fast gleicher Dicke werden nicht mehr verwechselt.', 'Die Suche nach der Ursache läuft auch, wenn der Messbereich nicht ganz geprüft wurde.', 'Misst die Anlage ruhig in der Toleranz, steht das Ergebnis auf Grün. Sind nur die Bleche nicht genau genug bekannt, sagt die App das getrennt.', 'Der Plan zum Wichten enthält jedes Blech, das in den Messbereich passt.', 'Ein unruhiger Kanal wird auch bei wenigen Messungen erkannt und nicht mehr mit einem wandernden Kanal verwechselt.', 'Deine interne Auswertung sagt dazu, wenn Streuung und Versatz nur von einer Drift kommen.', 'Entfernst du die Messdateien, gehen Drift-Test und Drehtest mit. Sie vermischen sich nicht mehr mit der nächsten Messung.', 'Pläne für sehr große Blechsätze sind sofort fertig.'],
      ['Weighting: you choose whether all plates or only those in the plan are weighted. All plates are more accurate.', 'Search for the cause: the app now takes into account that each plate is slightly inaccurate. A wrong plate and a wrong second plate set are recognised far more reliably.', 'Plates of almost the same thickness are no longer mixed up.', 'The search for the cause also works if the measuring range was not fully checked.', 'If the system measures steadily within tolerance, the result is green. If only the plates are not known accurately enough, the app says so separately.', 'The weighting plan contains every plate that fits the measuring range.', 'A noisy channel is recognised even with few measurements and is no longer confused with a drifting channel.', 'Your internal evaluation tells you when scatter and offset only come from a drift.', 'When you remove the measurement files, the drift test and rotation test go with them. They no longer mix with the next measurement.', 'Plans for very large plate sets are ready immediately.']
    ],
    [
      '2.41',
      '27.12.2026',
      ['Bleche wichten: Aus Einzelmessungen und Stapeln berechnet die App für jedes Blech einen genaueren Sollwert und den Sampleset-Faktor für das Messsystem. Dazu gibt es ein Protokoll mit Anlage, Stapelung und beiden Durchgängen.', 'Der Messplan fragt, ob du einen oder zwei Blechsätze dabei hast, und rechnet danach. Eine kurze Kontrolle trennt auch mit einem Satz den Nullpunkt von einem falschen Blech.', 'Genauigkeit der mechanischen Dicke: wählbar in µm oder in Prozent.', 'Der Stapelplan führt durch zwei Durchgänge, hin und zurück.', 'Deine interne Auswertung zeigt jetzt immer alle Diagramme und Prüfpunkte, auch wenn alles in der Toleranz ist.', 'Auffälligkeiten kommen nur ins PDF für den Kunden und in den Bericht, wenn du zustimmst.', 'Kein neuer BS-Faktor mehr, wenn die Ursache am Blech, Nullpunkt oder Stapel liegt.', 'Ein einzelner Ausreißer wird als solcher erkannt. Bis zu 190 Kanäle.'],
      ['Weight plates: from single and stacked measurements the app calculates a more accurate nominal value for each plate and the sampleset factor for the gauge. A record shows system, stacking and both passes.', 'The measurement plan asks whether you have one or two plate sets with you and calculates accordingly. A short check separates the zero point from a wrong plate even with one set.', 'Accuracy of the mechanical thickness: selectable in µm or in percent.', 'The stacking plan guides you through two passes, there and back.', 'Your internal evaluation now always shows all charts and checks, even if everything is within tolerance.', 'Findings only appear in the PDF for the customer and in the report if you agree.', 'No new BS factor any more if the cause is a plate, the zero point or a stack.', 'A single outlier is recognised as such. Up to 190 channels.']
    ],
    [
      '2.40',
      '27.12.2026',
      ['Messunsicherheit: Die Spalte „Std. Dev.“ der Messdatei zählt nicht mehr als Streuung. Gute Messungen heißen nicht mehr fälschlich „grenzwertig“.', 'Ohne Wiederholung sagt die App klar: jede Dicke mindestens zweimal messen.', 'Neue BS-Faktoren: Korrekturwert, BS Total und BS Customer stehen alt und neu nebeneinander.', 'Linearität alt gegen neu: „besser“ oder „schlechter“ nur, wenn der Unterschied größer ist als die Streuung.', 'Fremde Tabellen: 1.000 mit Tausenderpunkt wird erkannt, eine Mittelwert-Spalte zählt nicht mehr als Kanal.', 'Bei jeder Auffälligkeit steht, ob sie festgestellt, wahrscheinlich oder nur ein Verdacht ist.'],
      ['Measurement uncertainty: the “Std. Dev.” column of the measurement file no longer counts as scatter. Good measurements are no longer wrongly called “borderline”.', 'Without repeats the app says clearly: measure every thickness at least twice.', 'New BS factors: correction value, BS Total and BS Customer are shown side by side, old and new.', 'Linearity old against new: “better” or “worse” only if the difference is larger than the scatter.', 'Other tables: 1.000 with a thousands point is recognised, a mean column no longer counts as a channel.', 'Every finding shows whether it is established, probable or only a suspicion.']
    ],
    [
      '2.39',
      '26.12.2026',
      ['Ergebnis der Messung: erst die drei wichtigsten Kennwerte, der Rest auf einen Tipp.', 'Alle Knöpfe sind am Handy mindestens so groß wie eine Fingerkuppe, mit „Große Knöpfe“ noch größer.', 'Kein Reiter mehr am Rand abgeschnitten.', 'Der Bildschirm bleibt an, solange der Stapelplan offen ist.', 'Weltkarte: besuchte Länder sind grün und sehen nicht mehr wie Meer aus. Unter „Mehr“ gibt es jetzt den Bereich „Hilfe“.'],
      ['Measurement result: first the three most important figures, the rest with one tap.', 'On the phone all buttons are at least as large as a fingertip, even larger with “Large buttons”.', 'No more tabs cut off at the edge.', 'The screen stays on while the stacking plan is open.', 'World map: visited countries are green and no longer look like sea. Under “More” there is now a section “Help”.']
    ],
    [
      '2.38',
      '26.12.2026',
      ['Planung: Termine aus Kalenderdatei, Excel, CSV, PDF, Word, Foto oder E-Mail laden. Von Hand eintragen geht weiter wie bisher.', 'Eigene Einsätze als Kalenderdatei für iPhone und Outlook speichern.', '„Bereit für den Einsatz?“ zeigt Dokument, Zertifikate, Ersatzteile und Packliste für den nächsten Termin.', 'Beim Stempeln lässt sich jede andere Uhrzeit wählen. Zeitverschiebung wird erklärt.', 'Hinweise auf andere Feiertage am Einsatzort und auf fehlende Ersatzruhetage.'],
      ['Planning: load appointments from a calendar file, Excel, CSV, PDF, Word, photo or e-mail. Entering by hand still works as before.', 'Save your own jobs as a calendar file for iPhone and Outlook.', '“Ready for the job?” shows document, certificates, spare parts and packing list for the next appointment.', 'When clocking you can choose any other time. Time differences are explained.', 'Notes on different public holidays at the job site and on missing compensatory rest days.']
    ],
    [
      '2.37',
      '26.12.2026',
      ['„Was habe ich gerade gemacht?“: kurze Notiz mit Uhrzeit, direkt unter der Stempeluhr.', 'Entwurf für „Durchgeführte Arbeiten“ aus Notizen, behobenen Mängeln, eingebauten Teilen und Messwerten. Du liest und bestätigst.', 'Checkliste nach Baugruppen: nur Auffälliges antippen, den Rest mit einer Bestätigung auf i.O.', 'Der Ansprechpartner vom letzten Besuch wird vorgeschlagen.'],
      ['“What have I just done?”: a short note with the time, right below the time clock.', 'Draft for “Work carried out” from notes, corrected defects, installed parts and measurements. You read and confirm.', 'Checklist by assembly: only tap what is unusual, set the rest to OK with one confirmation.', 'The contact person of the last visit is suggested.']
    ],
    [
      '2.36',
      '26.12.2026',
      ['Ein Ladefeld für alles: Die App erkennt selbst, ob es Arbeitsnachweis, Messwerte, alter Bericht, Blechliste, Teile oder Fotos sind.', 'ZIP und E-Mails (.eml, Outlook .msg) packt sie selbst aus. Am Laptop einfach auf die Seite ziehen.', 'Neuer Ordner-Assistent: Nummer genügt, Funde nach Besuchen sortiert, der neueste ist vorgewählt.', 'Steht alles in der PDF, braucht es keine XFDF-Datei mehr.'],
      ['One loading field for everything: the app recognises timesheets, measurements, old reports, plate lists, parts and photos by itself.', 'It unpacks ZIP files and e-mails (.eml, Outlook .msg). On the laptop just drag them onto the page.', 'New folder assistant: the number is enough, results sorted by visit, the latest is preselected.', 'If the PDF contains all data, no XFDF file is needed any more.']
    ],
    [
      '2.35',
      '26.12.2026',
      ['Drift-Test: Fällt etwas auf, bietet die App eine Zusatzmessung von dick nach dünn an und sagt, ob es Drift ist.', 'Alle Kanäle auf einmal als ZIP laden.', 'Neuer BS-Faktor nur noch, wenn er sicher hilft.', 'Ist die Ursache unklar, nennt die App zwei weitere Dicken für den Messplan.', 'Signal in mV im Vergleich zum letzten Besuch.'],
      ['Drift test: if something is unusual, the app offers an additional measurement from thick to thin and tells you whether it is drift.', 'Load all channels at once as a ZIP file.', 'New BS factor only if it is sure to help.', 'If the cause is unclear, the app names two more thicknesses for the measurement plan.', 'Signal in mV compared with the last visit.']
    ],
    [
      '2.34',
      '26.12.2026',
      ['Der Ordner-Assistent findet und übernimmt Dateien wieder, auch alle Kanäle.', '„Letztes Mal und heute“ rechnet jetzt wie die Seite „Messwerte“ und nimmt alle Kanäle auf einmal.', '„Sicher in der Toleranz“ gibt es nur noch, wenn jede Dicke mindestens zweimal gemessen ist.', 'Drift und krumme Kennlinie werden nicht mehr verwechselt.', 'Fehlt die Einheit in der Datei, erkennt die App µm an der Größe der Werte.'],
      ['The folder assistant finds and takes over files again, including all channels.', '“Last time and today” now calculates like the “Measurements” page and takes all channels at once.', '“Reliably within tolerance” only appears when every thickness was measured at least twice.', 'Drift and a curved characteristic are no longer mixed up.', 'If the file has no unit, the app recognises µm from the size of the values.']
    ],
    [
      '2.33',
      '26.12.2026',
      ['Grün heißt jetzt überall: wirklich nichts mehr offen.', '„Dateien prüfen“ zeigt auch, ob der Inhalt vollständig ist.', 'Freigabe mit offenen Punkten nur nach Rückfrage.', 'Punkte lassen sich als „Bleibt leer“ kennzeichnen.'],
      ['Green now means everywhere: really nothing open any more.', '“Check files” also shows whether the content is complete.', 'Approval with open items only after confirming.', 'Items can be marked as “Stays empty”.']
    ],
    [
      '2.32',
      '26.12.2026',
      ['Kurze Einführung in sieben Schritten, jederzeit wieder aufrufbar.', '„Was ist neu“ nach jedem Update und unter „Mehr“.', 'Auch in den Fenstern ist jetzt jeder Knopf erklärt, dazu wichtige Felder.'],
      ['Short introduction in seven steps, available again at any time.', '“What’s new” after every update and under “More”.', 'Every button in the windows is now explained, too, plus important fields.']
    ],
    [
      '2.31',
      '26.12.2026',
      ['Das kleine „i“ in den Knöpfen erklärt, was der Knopf macht.', 'Info zu jeder Seite und Info-Modus über das „i“ oben.'],
      ['The small “i” in the buttons explains what the button does.', 'Info about every page and info mode through the “i” at the top.']
    ],
    ['2.30', '26.12.2026', ['Neues Hintergrundbild auf der Anmeldung.'], ['New background picture on the sign-in page.']],
    [
      '2.29',
      '26.12.2026',
      ['Alle Dicken stehen überall in µm.', 'Die Zahl der Kanäle stellst du mit Plus und Minus ein oder tippst sie direkt.'],
      ['All thicknesses are shown in µm everywhere.', 'Set the number of channels with plus and minus or type it directly.']
    ],
    ['2.28', '26.12.2026', ['Ersatzteile aus Lieferschein, Angebot, Teileliste oder Foto übernehmen.'], ['Take over spare parts from a delivery note, quotation, parts list or photo.']]
  ];
  const E = [
    [
      '',
      ['Willkommen im Service Tool', 'Die App begleitet dich vom Arbeitsnachweis bis zum fertigen Projektordner. Diese Einführung dauert etwa eine Minute.'],
      ['Welcome to the Service Tool', 'The app guides you from the timesheet to the finished project folder. This introduction takes about one minute.']
    ],
    [
      '#nxCard,#meCard,#addBox',
      ['Hier geht es weiter', 'Oben auf „Heute“ steht immer der nächste Schritt. Folge dem orangen Knopf, dann vergisst du nichts.'],
      ['This is where you continue', 'The top of “Today” always shows the next step. Follow the orange button and you will not forget anything.']
    ],
    [
      '.tabbar',
      ['Deine Bereiche', 'Hier wechselst du zwischen Heute, Zeiten, Messwerten und Abschluss. Eine Zahl zeigt, wie viel dort noch offen ist.'],
      ['Your areas', 'Here you switch between today, times, measurements and completion. A number shows how much is still open there.']
    ],
    [
      '#bInf',
      ['Fragen? Tippe auf das i', 'Das i oben erklärt die ganze Seite, das kleine i in einem Knopf genau diesen Knopf. Es wird dabei nichts ausgelöst.'],
      ['Questions? Tap the i', 'The i at the top explains the whole page, the small i in a button exactly that button. Nothing is triggered.']
    ],
    [
      '#bZur',
      ['Vertippt? Kein Problem', '„Schritt zurück“ nimmt deine letzten Eingaben zurück, auch gelöschte Dateien. Gespeichert wird immer von selbst.'],
      ['Made a mistake? No problem', '“Step back” takes back your last entries, including deleted files. Everything is always saved automatically.']
    ],
    [
      '#bLock',
      ['Deine Daten sind verschlüsselt', 'Das Schloss sperrt die App sofort. Ein vergessenes Passwort kann niemand wiederherstellen, bewahre es also sicher auf.'],
      ['Your data is encrypted', 'The lock closes the app immediately. Nobody can restore a forgotten password, so keep it in a safe place.']
    ],
    [
      '',
      ['Das Wichtigste zum Schluss', 'Speichere nach jedem Einsatz eine Sicherung unter „Mehr“ oder richte den Abgleich mit deinem Laptop ein. Sonst sind die Daten weg, wenn das Gerät verloren geht.'],
      ['The most important thing', 'Save a backup under “More” after every job or set up synchronisation with your laptop. Otherwise the data is gone if the device is lost.']
    ]
  ];
  return { V, E };
})();
