/* Service Tool – Ein Ladefeld für alles: erkennt am Inhalt, was für Dateien es sind, packt ZIP und E-Mail aus und gibt jede an die richtige Stelle.
   Bei eindeutigen Dateien geht es ohne Rückfrage weiter. Sonst zeigt eine Liste, was erkannt wurde, und jede Zeile lässt sich ändern. */
const EIN = {
  nachweis: ['Arbeitsnachweis', 'Auftrag anlegen oder ergänzen'],
  messen: ['Messwerte', 'Auswertung dieses Auftrags'],
  altmess: ['Alte Messwerte', 'Vergleich mit dem letzten Mal'],
  bleche: ['Blechliste', 'Prüfmittel'],
  alt: ['Alter Bericht oder Checkliste', 'Offene Punkte auswerten'],
  teile: ['Ersatzteile', 'Teile auslesen'],
  termine: ['Termine', 'In die Planung'],
  foto: ['Foto oder Beleg', 'Auftrag oder Reisekosten'],
  vorlage: ['Vorlage', 'Leere Berichtsvorlage'],
  paket: ['Vorlagenpaket', 'Alle Vorlagen auf einmal'],
  nicht: ['Nicht laden', '']
};
// Was passt zu welcher Endung? Nur diese Möglichkeiten stehen zur Wahl
const EWAHL = {
  tab: ['messen', 'altmess', 'bleche', 'teile', 'termine', 'nicht'],
  pdf: ['nachweis', 'alt', 'teile', 'foto', 'termine', 'nicht'],
  word: ['alt', 'vorlage', 'teile', 'termine', 'nicht'],
  kal: ['termine', 'nicht'],
  bild: ['foto', 'teile', 'nicht'],
  xml: ['nachweis', 'nicht']
};
// Liefert {art, sicher, typ, info}
async function einKenn(f) {
  const n = f.name.toLowerCase(),
    e = (/\.([a-z0-9]+)$/.exec(n) || [])[1] || '';
  if (/^(xfdf|xml)$/.test(e) || /xfdf/.test(f.type)) return { typ: 'xml', art: 'nachweis', sicher: true };
  if (e === 'ics' || f.type === 'text/calendar') return { typ: 'kal', art: 'termine', sicher: true };
  if (/^image\//.test(f.type) || /^(jpe?g|png|heic|heif|webp)$/.test(e)) return { typ: 'bild', art: 'foto', sicher: true };
  if (e === 'pdf') {
    const x = await ZT.pdfDaten(f).catch(() => null);
    if (x) return { typ: 'pdf', art: 'nachweis', sicher: true, info: x.voll ? 'mit Einsatzdaten' : '' };
    if (/angebot|liefer|auftragsbest|bestell|rechnung|teileliste|quotation|delivery|invoice|parts/.test(n)) return { typ: 'pdf', art: 'teile' };
    if (/beleg|quittung|ticket|hotel|tank|receipt/.test(n)) return { typ: 'pdf', art: 'foto' };
    return { typ: 'pdf', art: 'alt' };
  }
  if (/^(docx|dotx|docm)$/.test(e)) {
    const b = new Uint8Array(await f.arrayBuffer());
    let leer = e === 'dotx';
    try {
      const c = await cleanDocx(b);
      leer = leer || !(c.fields + c.checks + c.imgs);
    } catch (x) {}
    return { typ: 'word', art: leer ? 'vorlage' : 'alt', sicher: false };
  }
  if (/^(csv|txt|tsv|xlsx|xlsm)$/.test(e)) {
    const ab = await f.arrayBuffer(),
      R = /^xls/.test(e) ? await parseXlsx(ab) : parseCsv(decodeText(ab)),
      T = R && IMSMess.lese(R, (W_ && W_.csvf) || undefined);
    if (T && T.ims) return { typ: 'tab', art: 'messen', sicher: true };
    try {
      const L = window.IMSBlech.lese(R, f.name);
      if (L.p.length >= 3 && L.p.length >= R.length * 0.4) return { typ: 'tab', art: 'bleche', info: L.p.length + ' Bleche' };
    } catch (x) {}
    if (T && T.cols.length) {
      const c = IMSMess.rate(T);
      if (c.s >= 0 && c.k.length) return { typ: 'tab', art: 'messen' };
    }
    return { typ: 'tab', art: 'teile' };
  }
  return null;
}
// Rückgabe: true, wenn alles hier erledigt ist. false: der bisherige Weg macht weiter
async function eingang(fs) {
  if (!KEY || !W_ || !fs.length) return true;
  const sag = t => ($('zMsg').textContent = t);
  if (fs.some(f => /\.imsb$/i.test(f.name))) {
    sag('Das ist eine Sicherung. Du lädst sie unter „Mehr“, „Sicherungskopie“.');
    return true;
  }
  // Nur Arbeitsnachweise als XFDF: ohne Umweg
  if (fs.every(f => /\.xfdf$/i.test(f.name))) return false;
  const L = [],
    err = [];
  sag('Erkenne ' + (fs.length === 1 ? 'die Datei' : fs.length + ' Dateien') + ' …');
  for (const f of fs)
    try {
      if (/\.(imsv|zip)$/i.test(f.name)) {
        const z = await IMSWache.zip(await f.arrayBuffer());
        if (z.file('manifest.json')) {
          L.push({ f, typ: '', art: 'paket', sicher: true });
          continue;
        }
      }
      const D = window.IMSAus.PAKET.test(f.name) ? await window.IMSAus.dateien([f]) : [f];
      for (const x of D) {
        const k = await einKenn(x).catch(() => null);
        if (k) L.push({ f: x, von: x === f ? '' : f.name, ...k });
        // Bilder in Signaturen und Ähnliches aus E-Mails stillschweigend übergehen wäre falsch: Unbekanntes wird genannt
        else err.push(x.name);
      }
    } catch (x) {
      err.push(f.name + ' (' + fehlerText(x) + ')');
    }
  if (!KEY) return true;
  // Kleine Bilder aus einer E-Mail sind fast immer Logos
  for (const x of L) if (x.von && !/\.zip$/i.test(x.von) && x.typ === 'bild' && x.f.size < 30000) x.art = 'nicht';
  if (!L.length) {
    sag('Damit kann die App nichts anfangen: ' + err.join(', ') + '. Es gehen XFDF, PDF, Word, Excel, CSV, Kalender (.ics), Bilder, ZIP und E-Mails.');
    return true;
  }
  const arten = new Set(L.map(x => x.art)),
    klar = L.every(x => x.sicher) && arten.size === 1 && !err.length;
  if (!klar) {
    sag('');
    if (!(await einFrage(L, err)) || !KEY) return true;
  }
  await einTu(L);
  return true;
}
const einZahl = n => (n === 1 ? '1 Datei' : n + ' Dateien');
async function einFrage(L, err) {
  // Gleiche Art und gleicher Typ in einer Zeile, sonst wird die Liste bei 40 Kanälen unlesbar
  const G = [];
  for (const x of L) {
    const g = G.find(g => g.art === x.art && g.typ === x.typ && g.L.length && (x.typ === 'tab' || x.typ === 'bild'));
    if (g) g.L.push(x);
    else G.push({ art: x.art, typ: x.typ, L: [x] });
  }
  const mitDoc = S.points.length > 0,
    wahl = g => (EWAHL[g.typ] || [g.art]).filter(a => a === g.art || mitDoc || /^(nachweis|vorlage|termine|nicht)$/.test(a));
  const v = ask(
    'Das habe ich erkannt',
    `<ul class="einL">${G.map(
      (g, i) =>
        `<li><b data-nt="1">${esc(g.L[0].f.name)}</b>${g.L.length > 1 ? `<small>und ${einZahl(g.L.length - 1)} mehr</small>` : g.L[0].info ? `<small>${esc(g.L[0].info)}</small>` : ''}<select data-ein="${i}" aria-label="Verwenden als">${wahl(g)
          .map(a => `<option value="${a}"${a === g.art ? ' selected' : ''}>${EIN[a][0]}</option>`)
          .join('')}</select></li>`
    ).join('')}</ul>${err.length ? `<p class="note">Nicht erkannt: ${esc(err.join(', '))}</p>` : ''}${!mitDoc && G.some(g => !/^(nachweis|vorlage|paket|termine|nicht)$/.test(g.art)) ? '<p class="mut">Für Messwerte, alte Berichte und Teile braucht es zuerst einen Auftrag. Lade den Arbeitsnachweis mit oder lege den Auftrag an.</p>' : ''}`,
    [
      ['ok', 'Übernehmen', 'pri'],
      ['x', 'Abbrechen']
    ]
  );
  $('dlgIn').onchange = e => {
    const i = e.target.dataset.ein;
    if (i != null) for (const x of G[+i].L) x.art = e.target.value;
  };
  const r = await v;
  $('dlgIn').onchange = null;
  return r === 'ok';
}
async function einTu(L) {
  const nur = a => L.filter(x => x.art === a).map(x => x.f),
    out = [],
    sag = t => ($('zMsg').textContent = t);
  sag('Lese …');
  const versuch = async (a, fn) => {
    const F = nur(a);
    if (!F.length || !KEY) return;
    try {
      await fn(F);
    } catch (e) {
      out.push(EIN[a][0] + ': ' + fehlerText(e));
    }
  };
  await versuch('paket', async F => out.push(await loadPack(F[0])));
  await versuch('vorlage', async F => {
    for (const f of F) await loadTpl(f);
  });
  await versuch('nachweis', async F => {
    // Neuer Auftrag: Zahl der Anlagen aus der Zahl der Arbeitsnachweise
    const t = trip(),
      neu = !t.docs.length && !t.n && !(add && add.eins && add.eins.length),
      x = F.filter(isX).length || F.length;
    if (neu) setAnl(x > 1 ? 2 : 1);
    await ZT.load(F);
    if (neu && KEY && trip() === t && !t.docs.length && !slEins(t).length && !(add && add.eins && add.eins.length)) {
      const m = $('zMsg').textContent;
      setAnl(0);
      throw new IMSFehler(m || 'nicht gelesen');
    }
  });
  if (!KEY) return;
  // Messwerte, alte Berichte und Teile gehören zu einem Dokument
  const rest = L.filter(x => /^(messen|altmess|bleche|alt|teile|foto)$/.test(x.art));
  if (rest.length && !S.points.length) {
    // Erst die Art des Auftrags wählen lassen, die Dateien warten so lange
    EINR = L.filter(x => rest.includes(x));
    sag((out.length ? out.join(' ') + ' ' : '') + 'Wähle, was ansteht. Danach geht es mit ' + (rest.length === 1 ? 'der anderen Datei' : 'den anderen ' + rest.length + ' Dateien') + ' weiter.');
    return;
  }
  if (!rest.length) {
    if (out.length) sag(out.join(' '));
    return;
  }
  sag('');
  let ziel = '';
  await versuch('bleche', async F => {
    view('mw');
    for (const f of F) await MW.blechliste(f);
    ziel = 'mw';
  });
  await versuch('messen', async F => {
    if (!S.points.some(p => p.type === 'mess')) throw new IMSFehler('In diesem Dokument gibt es kein Feld für Messwerte.');
    view('mw');
    await MW.laden(F);
    ziel = 'mw';
  });
  const A1 = nur('alt'),
    A2 = nur('altmess');
  if ((A1.length || A2.length) && KEY) {
    await altLoad();
    for (const f of [...A1, ...A2])
      try {
        await altFile(f, A2.includes(f) ? 'alt' : '');
      } catch (e) {
        out.push(f.name + ': ' + fehlerText(e));
      }
    altSave();
    renderAll();
    if (altD.grp.length || altD.mess.length) {
      await openAlt(out.length ? out.join(' ') : undefined);
      ziel = 'alt';
    }
  }
  await versuch('foto', fotoEin);
  await versuch('teile', async F => {
    if (ziel === 'alt') closeFull();
    view('out');
    await IMSTeileLaden.start(F);
  });
  if (out.length) {
    sag(out.join(' '));
    if (ziel !== 'alt') await ask('Nicht alles geladen', `<p>${esc(out.join(' '))}</p>`, [['ok', 'Verstanden', 'pri']]);
  }
}
// Dateien, die auf den neuen Auftrag warten
let EINR = null;
async function einWeiter() {
  if (!EINR || !S.points.length || !KEY) return;
  const L = EINR;
  EINR = null;
  await einTu(L);
}
