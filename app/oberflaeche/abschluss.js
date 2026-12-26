/* Service Tool 2.19 – Abschluss: Vorschau und Versand */
// ---------- Abschluss: Vorschau und Versand ----------
function renderSend() {
  const t = trip(),
    D = $('doneBox');
  if (!t || !t.docs.length) {
    D.innerHTML = '';
    return;
  }
  $('st2').classList.toggle('zu', !canGo());
  D.innerHTML =
    t.saved && !t.fertig
      ? '<button data-f="1" style="width:100%;margin-top:14px">Auftrag abschließen und ins Archiv legen</button>'
      : t.fertig
        ? '<p class="mut" style="margin-top:14px">Dieser Auftrag ist abgeschlossen und liegt im Archiv.</p>'
        : '';
}
$('doneBox').onclick = e => e.target.closest('[data-f]') && abschliessen();
async function abschliessen() {
  syncDoc();
  const t = trip();
  t.fertig = Date.now();
  merkLog('fe', tripName(t), t.id);
  for (const d of t.docs) if (d.tpl && !d.zu) sperre(d);
  saveW();
  const n = W_.list.find(x => !x.fertig);
  if (n) await openTrip(n.id);
  else await newTrip();
}
$('outDocs').onclick = $('outSend').onclick = async e => {
  const q = e.target.closest('button');
  if (!q) return;
  const D = q.dataset;
  if (D.rk) return view('rk');
  if (D.p) return ansehen(q);
  if (D.s) return senden(q);
  if (D.k) return kundeBer(D.k);
  if (D.o) {
    if (D.o !== S.did) await openDoc(D.o);
    const j = openFrom(0);
    if (j >= 0) go(j);
  }
};
// Der Kunde unterschreibt den Bericht. Die Unterschrift gilt nur für genau diesen Stand.
const sigOk = () => !!S.sig && S.sig.h === stand();
async function kundeBer(id) {
  if (id !== S.did) {
    await openDoc(id);
    view('out');
  }
  syncDoc();
  if (sigOk()) return berZeigen();
  const e = S.eid && ZT.ein(S.eid),
    x = e ? ZT.src(e) : {};
  let pad = null;
  full(
    'Kunde unterschreibt den Bericht',
    `<h2 style="margin-top:0">${esc(x.firma || folderName())}</h2><p class="mut">${esc([x.einsatz && 'Einsatz ' + x.einsatz, x.anlage && 'Anlage ' + x.anlage, mich().voll || ''].filter(Boolean).join(', '))}</p><button id="kbV" style="width:100%;margin-bottom:6px">Fassung für den Kunden ansehen</button><p class="mut">Ohne die internen Kapitel. Komm danach mit „Kunde unterschreibt“ hierher zurück.</p><label for="kbN">Name in Druckbuchstaben</label><input id="kbN" autocomplete="off" autocapitalize="words" value="${esc(x.kontakt || '')}"><label style="margin-top:12px">Mit der Unterschrift bestätige ich den Bericht.</label><canvas id="kbC" class="pad" width="640" height="240" role="img" aria-label="Unterschriftenfeld"></canvas><button class="ghost sm" id="kbX" style="margin-top:8px">Feld leeren</button><p class="mut" style="margin:8px 0 0">Name und Unterschrift stehen nur in diesem Dokument. Es wird verschlüsselt gespeichert und nur für diesen Einsatz verwendet.</p><div class="msg" id="kbM" role="status"></div>`,
    [
      ['Abbrechen', '', () => closeFull()],
      [
        'Unterschrift übernehmen',
        'pri',
        async ev => {
          const n = $('kbN').value.trim(),
            m = $('kbM');
          if (!n || !pad.s.length || pad.s.reduce((a, l) => a + l.length, 0) < 12) {
            m.textContent = n ? 'Bitte im Feld unterschreiben.' : 'Bitte den Namen eintragen.';
            m.scrollIntoView({ block: 'center' });
            return;
          }
          ev.target.disabled = true;
          m.textContent = 'PDF wird erstellt …';
          const d = new Date();
          S.sig = {
            name: n,
            d: d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }),
            t: d.toTimeString().slice(0, 5),
            sig: { w: pad.w, h: pad.h, s: pad.s },
            h: stand()
          };
          saveMeta();
          syncDoc();
          merkLog('kb', [x.firma || folderName(), n].join(', '), trip().id);
          renderOut();
          try {
            await berZeigen();
          } catch (q) {
            m.textContent = 'Unterschrift gespeichert, aber das PDF konnte nicht erstellt werden: ' + fehlerText(q);
          }
        }
      ]
    ]
  );
  pad = sigPad($('kbC'));
  $('kbX').onclick = () => pad.leer();
  $('kbV').onclick = async e => {
    e.target.disabled = true;
    $('kbM').textContent = '';
    try {
      await berZeigen('Fassung für den Kunden');
    } catch (q) {
      $('kbM').textContent = fehlerText(q);
    }
  };
}
// Sind die Zeiten unterschrieben und ist der Bericht fertig, geht es ohne Umweg mit dem Bericht weiter
async function nachKunde(eid) {
  const t = trip(),
    d = t && t.docs.find(q => q.eid === eid && q.tpl && isForm(q.kind) && !((q.n || 0) - (q.d || 0)) && !q.bad && q.sg !== q.h);
  if (!d) return false;
  const v = await ask('Auch gleich den Bericht unterschreiben?', '<p>Die Zeiten sind unterschrieben. Der Bericht ist vollständig ausgefüllt und kann direkt danach unterschrieben werden.</p>', [
    ['ja', 'Bericht unterschreiben', 'pri'],
    ['x', 'Nur die Zeiten']
  ]);
  if (v !== 'ja' || !KEY) return false;
  closeFull();
  await kundeBer(d.id);
  return true;
}
async function berZeigen(T) {
  const q = await buildDocx(),
    b = await docxToPdf(q.xml, q.z, q.rels, { kunde: true }),
    n = folderName();
  await zeigePdf(T || 'Unterschriebener Bericht', b, n + '.pdf', { title: n, text: n });
}
async function ansehen(b) {
  const [k, id] = b.dataset.p.split(','),
    m = $('outMsg');
  m.textContent = 'Erzeuge Vorschau …';
  b.disabled = true;
  try {
    flushMeta();
    await saveQ;
    let x, n;
    if (k === 'd')
      [x, n] = await withDoc(id, async () => {
        const n = folderName() + '.pdf';
        if (S.job.kind === 'bereit') return [await bereitPdf(), n];
        const q = await buildDocx();
        return [await docxToPdf(q.xml, q.z, q.rels), n];
      });
    else if (k === 'z') [x, n] = await ZT.pdfOf(id);
    else [x, n] = await RK.pdfOf(trip(), id);
    m.textContent = '';
    await (LAP.matches ? outZeig : zeigePdf)(n.replace(/\.pdf$/i, ''), x, n);
  } catch (q) {
    m.textContent = 'Fehler: ' + fehlerText(q);
  }
  b.disabled = false;
}
// Gesendet wird immer nur eine Anlage, damit kein Kunde Unterlagen eines anderen bekommt
async function senden(b) {
  if (!canGo()) return;
  const [k, did] = b.dataset.s.split(','),
    m = $('outMsg'),
    t = trip(),
    dd = t.docs.filter(d => d.id === did),
    L = [],
    pd = x => new Blob([x], { type: 'application/pdf' });
  b.disabled = true;
  m.textContent = 'Stelle Dateien zusammen …';
  try {
    flushMeta();
    await saveQ;
    if (k === 'buero') {
      for (const f of await RK.files(t))
        L.push([
          (f.dir ? f.dir + ' ' : '') + f.name,
          f.data instanceof Blob
            ? f.data
            : new Blob([f.data], {
                type: /pdf$/i.test(f.name)
                  ? 'application/pdf'
                  : /jpg$/i.test(f.name)
                    ? 'image/jpeg'
                    : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
              })
        ]);
    } else
      for (const d of dd) {
        if (!d.tpl || (viele(t) && !frei(d))) continue;
        await withDoc(d.id, async () => {
          const n = folderName() + '.pdf';
          if (k === 'bereit') L.push([n, pd(await bereitPdf())]);
          else {
            const q = await buildDocx();
            L.push([n, pd(await docxToPdf(q.xml, q.z, q.rels, { kunde: k === 'kunde' }))]);
          }
        });
      }
    if (k === 'kunde')
      for (const id of tripEins({ docs: dd })) {
        const x = await ZT.pdfOf(id).catch(() => null);
        if (x) L.push([x[1], pd(x[0])]);
      }
    if (!L.length) throw new IMSFehler('Es gibt noch nichts zu senden.');
    const U = {};
    for (const x of L) {
      let n = x[0],
        i = 2;
      while (U[n.toLowerCase()]) n = x[0].replace(/(\.[^.]*)$/, ' ' + i++ + '$1');
      U[n.toLowerCase()] = 1;
      x[0] = n;
    }
    downloadAll(L, true);
    if (dd[0]) dd[0].se = Date.now();
    if (k === 'buero') t.rkSe = Date.now();
    merkLog('se', (k === 'buero' ? 'Reisekosten' : docNm(dd[0])) + ', ' + L.length + (L.length === 1 ? ' Datei' : ' Dateien'), t.id);
    m.textContent = L.length + (L.length === 1 ? ' Datei ist' : ' Dateien sind') + ' bereit.';
  } catch (q) {
    m.textContent = 'Fehler: ' + fehlerText(q);
  }
  renderOut();
  // Alles gespeichert und jedes Dokument mindestens einmal gesendet: dann ist der Auftrag fertig
  if (KEY && k !== 'buero' && t === trip() && t.saved && !t.fertig && !t.fragF && t.docs.every(d => !d.tpl || d.se)) {
    t.fragF = 1;
    saveW();
    const v = await ask('Auftrag abschließen?', '<p>Alles ist gespeichert und gesendet. Der Auftrag kommt dann ins Archiv und lässt sich dort jederzeit wieder öffnen.</p>', [
      ['ja', 'Abschließen', 'pri'],
      ['x', 'Offen lassen']
    ]);
    if (v === 'ja' && KEY && t === trip()) await abschliessen();
  }
}
