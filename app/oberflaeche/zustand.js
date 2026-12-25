/* Service Tool 2.19 – Zustand des geöffneten Auftrags und die Warteschlange zum Speichern */
const SY = window.IMSSync || null;
SPEICHER.geaendert = k => {
  if (SY) SY.mark(k);
};
let saveQ = Promise.resolve();
let saveErr = 0,
  saveBad = false;
// Solange nicht gespeichert werden kann, bleibt das oben sichtbar stehen
const saveZeig = b => {
  if (saveBad === b) return;
  saveBad = b;
  $('nichtS').hidden = !b;
};
const queue = fn =>
  (saveQ = saveQ.then(async () => {
    const r = await fn();
    saveZeig(false);
    return r;
  }).catch(e => {
    saveZeig(true);
    $('secMsg').textContent = 'Speichern fehlgeschlagen: ' + fehlerText(e);
    if (KEY && Date.now() - saveErr > 60000) {
      saveErr = Date.now();
      ask(
        'Speichern fehlgeschlagen',
        `<p>Die letzte Eingabe wurde nicht gespeichert.${/quota/i.test(e.name) ? ' Der Speicher des Handys ist voll. Gib Platz frei oder lösche fertige Aufträge.' : ''}</p><p class="mut">${esc(fehlerText(e))}</p>`,
        [['ok', 'Verstanden', 'pri']]
      );
    }
  }));

// ---------- Zustand ----------
const fresh = () => ({
  tplName: null,
  points: [],
  ans: {},
  idx: 0,
  set: { speak: true, rec: false, norm: true, korr: true, wh: false, whSmall: false, th: 'auto', gross: false, leer: 15, deckel: 60 },
  lang: IMSSprache.l,
  chaps: [],
  del: [],
  job: { kind: null, name: '' },
  extra: { fa: [], ec: [] },
  eid: null,
  did: null
});
const ZT = window.IMSZeit || null,
  RK = window.IMSReise || null,
  KO = window.IMSKorr;
let S = fresh(),
  tplBytes = null;
const urls = {};
// Beim Erzeugen mehrerer Dokumente wird S kurz ausgetauscht (withDoc); gespeichert wird immer der Stand auf dem Bildschirm (SW).
let SW = null;
const snapS = () => JSON.parse(JSON.stringify(SW ? SW.S : S));
let mt;
function saveMeta() {
  if (SW) return;
  schmutz();
  schedPrev();
  clearTimeout(mt);
  mt = setTimeout(flushMeta, 400);
}
function flushMeta() {
  clearTimeout(mt);
  if (!KEY || SW) return;
  syncDoc();
  const snap = snapS();
  queue(() => putJ('meta', snap));
}
const A = pid => S.ans[pid] || (S.ans[pid] = { text: '', check: null, files: [] });
const cur = () => S.points[S.idx];
