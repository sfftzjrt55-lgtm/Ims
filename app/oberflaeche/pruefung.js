/* Service Tool – Vollständigkeit: Alle Anzeigen „erledigt“ kommen aus derselben Liste missing(), damit Grün überall dasselbe heißt.
   Grün: nichts offen. Gelb: offen, darf aber bleiben. Rot: muss noch erledigt werden. */
// Welche leeren Punkte ausgefüllt sein müssen: in Checkliste und Bereitschaft alles zum Ankreuzen, im Bericht die Arbeiten selbst
const PFL = /durchgef(ü|ue)hrt|servicegrund|arbeiten|reason for|service reason|work (carried|done|performed)|performed work/i,
  pflicht = p => !p.opt && p.type !== 'img' && p.type !== 'mess' && (S.job.kind === 'wartung' ? p.lay === 'm' || p.type === 'check' || p.type === 'pick' : S.job.kind === 'bereit' ? p.type === 'check' || p.type === 'pick' || isZeitraum(p) : PFL.test(p.label || ''));
// Zeiten, Unterschriften und Reisekosten stehen nicht im Bericht, gehören aber zum Ordner
// Ersatzteile gehören zum gespeicherten Ordner, heben aber die Freigabe des Formulars nicht auf
function aussen(t, teile) {
  const E = t.docs.map(d => d.eid && ZT && ZT.ein(d.eid)).filter(Boolean),
    s = JSON.stringify([E.map(e => [e.days, e.fz, e.fin && 1, e.kd && 1, e.sc || 0]), t.rk || 0, (teile && t.et) || 0]);
  let a = 5381;
  for (let i = 0; i < s.length; i++) a = ((a * 33) ^ s.charCodeAt(i)) | 0;
  return (a >>> 0).toString(36);
}
// Bei einer Anlage: freigegeben und seitdem nichts geändert
const freiEins = t => {
  const d = t && t.docs[0];
  return !!(d && d.fr && d.fr === d.h && (!t.fz || t.fz === aussen(t)));
};
// 0 nie gespeichert, 1 gespeichert und unverändert, 2 seitdem geändert
const spStand = t => (!t.saved ? 0 : t.docs.some(d => d.sv !== d.h) || (t.sz && t.sz !== aussen(t, true)) ? 2 : 1);
// Die sechs Schritte des Auftrags: [Name, Farbe (ok, gelb, rot), Text, Ziel, Anzahl]
function schritte(t) {
  const M = missing(),
    zahl = i => {
      const L = M.filter(x => x[5] === i),
        r = L.filter(x => x[3] === 'r').length;
      return { n: L.length, r, c: r ? 'rot' : L.length ? 'gelb' : 'ok' };
    },
    nb = t.docs.some(d => d.kind !== 'bereit'),
    E = t.docs.map(d => d.eid && ZT.ein(d.eid)).filter(Boolean),
    Z = [0, 1, 2, 3, 4].map(zahl),
    of = t.docs.reduce((a, d) => a + Math.max(0, (d.n || 0) - (d.d || 0)), 0),
    sp = spStand(t),
    // Ohne Arbeitsnachweis gibt es bei Bereitschaft nichts zu stempeln, sonst ist der Schritt offen
    ohne = nb ? ['rot', 'offen'] : ['ok', 'nicht nötig'],
    z = (i, gut) => (!E.length ? ohne : [Z[i].c, Z[i].c === 'ok' ? gut : Z[i].n === 1 ? '1 Punkt offen' : Z[i].n + ' Punkte offen']),
    zeit = z(1, 'eingetragen');
  return [
    ['Arbeitsnachweis', ...(!E.length ? (nb ? ['rot', 'fehlt'] : ['ok', 'nicht nötig']) : Z[0].c === 'ok' ? ['ok', 'geladen'] : [Z[0].c, Z[0].r ? 'fehlt' : M.some(x => x[1] === 'gps') ? 'Standort offen' : 'PDF fehlt']), 'fill'],
    ['Zeiten', ...zeit, 'time'],
    ['Bericht', !t.docs.length ? 'rot' : Z[2].c, !t.docs.length ? 'offen' : Z[2].c === 'ok' ? 'vollständig' : of ? of + (of === 1 ? ' Punkt offen' : ' Punkte offen') : 'bitte prüfen', of ? 'punkt' : 'out'],
    // Grün nur, wenn beide Unterschriften wirklich da sind. Ohne Zeiten gibt es noch nichts zu unterschreiben
    ['Unterschriften', ...(!E.length || Z[3].r ? z(3, '') : !E.every(e => e.fin) ? ['rot', 'offen'] : !E.every(e => ZT.kdOk(e)) ? ['gelb', 'Kunde offen'] : z(3, 'vorhanden')), 'time'],
    ['Reisekosten', ...(!E.length ? ohne : Z[4].c === 'ok' ? ['ok', 'vollständig'] : [Z[4].c, 'offen']), 'rk'],
    ['Speichern', sp === 1 ? 'ok' : sp ? 'gelb' : 'rot', sp === 1 ? 'gespeichert' : sp ? 'seitdem geändert' : 'offen', 'out']
  ];
}
// Freigabe mit offenen roten Punkten nur nach Rückfrage. true = freigeben
async function freiFrage(id) {
  const L = missing().filter(x => x[3] === 'r' && (!id || x[2] === id));
  if (!L.length) return true;
  const v = await ask(
    'Es ist noch nicht alles erledigt',
    '<p class="mut">Mit der Freigabe bestätigst du, dass alles geprüft ist. Tippe auf einen Punkt, um ihn zu erledigen.</p><div class="dl">' +
      L.map((x, i) => `<button class="r" data-v="${i}"><span>${esc(x[0])}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`).join('') +
      '</div>',
    [
      ['x', 'Zurück', 'pri'],
      ['ok', 'Trotzdem freigeben']
    ]
  );
  if (v === 'ok') return true;
  if (/^\d+$/.test(v || '')) await missZu(L[+v]);
  return false;
}
// ---------- Punkt, der absichtlich leer bleibt ----------
function lzZeig() {
  const p = cur(),
    a = p && A(p.id),
    b = $('bLz');
  if (!b) return;
  const zu = !p || p.opt || istZu() || !!S.set.werk || p.lay === 'm' || p.type === 'check' || p.type === 'pick' || isDel(p) || (!a.lz && isDone(p));
  b.hidden = zu;
  b.lastChild.textContent = a && a.lz ? 'Doch ausfüllen' : 'Bleibt leer';
  $('lzH').hidden = !(a && a.lz);
}
$('bLz').onclick = $('lzW').onclick = () => {
  const p = cur(),
    a = p && A(p.id);
  if (!p || istZu()) return;
  const alt = a.lz;
  if (alt) delete a.lz;
  else a.lz = 1;
  saveMeta();
  renderStep();
  renderList();
  widerruf(alt ? 'Wieder offen' : 'Bleibt absichtlich leer', () => {
    if (alt) A(p.id).lz = 1;
    else delete A(p.id).lz;
    saveMeta();
    renderStep();
    renderList();
  });
};
