/* Service Tool 2.19 – Aufträge: Dokumente, Vorlagen, eigene Angaben, Rückfragen, mehrere Anlagen */
// ---------- Aufträge: mehrere Dokumente (IBN, Service, Wartung, Bereitschaft) und Arbeitsnachweise in einem Auftrag ----------
// „wsp“ hält die Liste, „doc:<id>“ den Stand eines Dokuments, „dt:<id>“ dessen Word-Datei. Das geöffnete Dokument steht wie bisher in S („meta“).
let W_ = null,
  add = null,
  LIB = { items: {}, profil: null };
const uid = () => IMSKrypto.kennung(20);
const trip = () => (W_ && W_.list.find(t => t.id === W_.act)) || null;
const docIdx = () => {
  const t = trip();
  return t && S.did ? t.docs.find(d => d.id === S.did) : null;
};
const mkTrip = () => ({ id: uid(), name: '', docs: [], rk: {} });
const saveW = () => {
  if (!KEY || !W_) return;
  schmutz();
  const o = JSON.parse(JSON.stringify(W_));
  queue(() => putJ('wsp', o));
};
const docBytes = async id => (id && (await getB('dt:' + id))) || (await getB('tpl'));
const tripName = t => {
  const n = safeName(t.name);
  if (n) return n;
  const e = tripEins(t).map(id => ZT.ein(id)),
    k = [...new Set(e.map(x => (ZT.src(x).firma || x.name).split(/\s+/).slice(0, 2).join(' ')))];
  return safeName(
    [
      TX(t.docs.some(d => d.kind === 'bereit') ? 'Bereitschaft' : 'Auftrag'),
      ...e
        .map(x => x.nr)
        .filter(Boolean)
        .slice(0, 3),
      ...k.slice(0, 2)
    ].join(' ') + (e.length ? '' : ' ' + today())
  );
};
const tripEins = t => [...new Set(t.docs.map(d => d.eid).filter(Boolean))].filter(id => ZT && ZT.ein(id));
// Kurzer Fingerabdruck des Inhalts, damit eine Freigabe nur für genau diesen Stand gilt
const stand = () => {
  const kl = v => {
      if (Array.isArray(v)) {
        const a = v.map(kl);
        return a.some(x => x !== undefined) ? a.map(x => (x === undefined ? 0 : x)) : undefined;
      }
      if (v && typeof v === 'object') {
        const o = {};
        let n = 0;
        for (const k of Object.keys(v).sort()) {
          if (k === 'auto' || k === 'preview') continue;
          const x = kl(v[k]);
          if (x !== undefined) {
            o[k] = x;
            n++;
          }
        }
        return n ? o : undefined;
      }
      return v === '' || v == null || v === false ? undefined : v;
    },
    s = JSON.stringify([kl(S.ans), kl(S.del), S.eid, S.lang, S.job.kind, kl(S.extra)]);
  let a = 5381,
    b = 52711;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = ((a * 33) ^ c) | 0;
    b = ((b * 31) ^ c) | 0;
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
};
function syncDoc() {
  const d = docIdx();
  if (!d) return;
  const act = S.points.filter(q => !isDel(q) && (!q.opt || isDone(q)));
  const fz = t =>
    S.points.filter(p => p.type === t).length
      ? S.points.filter(p => p.type === t).reduce((a, p) => a + ((S.ans[p.id] || {}).files || []).length, 0)
      : null;
  if (MW && S.mw && S.mw.u) d.mu = S.mw.u;
  else delete d.mu;
  const wS = widerSync(d);
  const n = {
    bad: S.points.filter(p => !isDel(p) && isBad(p)).length,
    pics: act.some(p => p.type === 'img' && !(S.ans[p.id] || {}).lz) ? fz('img') : null,
    mess: act.some(p => p.type === 'mess') ? act.filter(p => p.type === 'mess' && isDone(p)).length : null,
    // Leere Punkte: wie viele davon ausgefüllt sein müssen, wie viele offen bleiben dürfen. Bilder und Messwerte haben eigene Zeilen
    lp: act.filter(p => !isDone(p) && pflicht(p)).length,
    lo: act.filter(p => !isDone(p) && !pflicht(p) && p.type !== 'img' && p.type !== 'mess').length,
    fa: S.job.kind === 'ibn' ? ((S.extra || {}).fa || []).length : null,
    ec: S.job.kind === 'ibn' ? ((S.extra || {}).ec || []).length : null,
    kind: S.job.kind,
    eid: S.eid,
    lang: S.lang,
    tpl: !!S.tplName,
    n: act.length,
    d: act.filter(isDone).length,
    name: S.job.name,
    zr: (q => (q && S.ans[q.id] ? S.ans[q.id].text : ''))(S.job.kind === 'bereit' && S.points.find(isZeitraum)),
    h: stand(),
    sg: S.sig ? S.sig.h : ''
  };
  if (wS || Object.keys(n).some(k => d[k] !== n[k])) {
    Object.assign(d, n);
    saveW();
    renderTrip();
  }
}
async function loadTrips() {
  W_ = await getJ('wsp');
  LIB = { items: {}, profil: null, ...((await getJ('lib')) || {}) };
  if (!W_) {
    const t = mkTrip();
    W_ = { v: 1, act: t.id, list: [t], anl: {} };
    // Bisheriger Bericht wird das erste Dokument
    if (S.tplName || S.job.kind || S.eid) {
      S.did = uid();
      t.docs.push({ id: S.did, kind: S.job.kind, eid: S.eid });
      if (tplBytes) {
        const b = tplBytes;
        await queue(() => putB('dt:' + S.did, b));
      }
    }
    await queue(() => putJ('meta', snapS()));
    saveW();
  }
  if (!trip()) {
    if (!W_.list.length) W_.list.push(mkTrip());
    W_.act = W_.list[0].id;
  }
  if (S.did && !docIdx()) {
    const t = W_.list.find(t => t.docs.some(d => d.id === S.did));
    if (t) W_.act = t.id;
    else S.did = null;
  }
  if (S.tplName && tplBytes && isForm(S.job.kind))
    try {
      await learn(S.tplName, tplBytes);
    } catch (e) {}
}
async function storeCur() {
  clearTimeout(mt);
  if (!KEY || !S.did) return;
  syncDoc();
  const o = snapS();
  delete o.set;
  await queue(() => putJ('doc:' + o.did, o));
}
async function loadDocState(id) {
  const m = await getJ('doc:' + id);
  return { ...fresh(), ...(m || {}), set: S.set, did: id };
}
async function openDoc(id) {
  if (id === S.did) return;
  closeSheet();
  stopRec();
  await storeCur();
  const n = await loadDocState(id);
  S = n;
  tplBytes = S.tplName ? await getB('dt:' + id) : null;
  lastCur = '';
  ctxOpen = false;
  resetOut();
  await queue(() => putJ('meta', snapS()));
  if (ZT) {
    ZT.autofill();
    if (S.eid) ZT.setAct(S.eid);
  }
  saveMeta();
  renderAll();
}
const blankS = () => ({ ...fresh(), set: S.set });
function resetOut() {
  $('okChk').checked = false;
  $('bMake').disabled = true;
  $('bDoc').disabled = true;
  $('outDocs').innerHTML = '';
  $('outMsg').textContent = '';
  for (const i of ['cleanHint', 'cleanBox', 'docView']) $(i).innerHTML = '';
  $('tplMsg').textContent = '';
}
// Dokument anlegen; Vorlage kommt aus dem festen Vorrat, wenn vorhanden
async function newDoc({ kind, lang, eid, name, bytes }) {
  closeSheet();
  stopRec();
  await storeCur();
  const t = trip();
  if (kind === 'bereit' && t.split == null && tripEins(t).length > 1) t.split = false;
  S = blankS();
  tplBytes = null;
  S.did = uid();
  S.job.kind = kind || null;
  S.eid = eid || null;
  if (lang) S.lang = lang;
  t.docs.push({ id: S.did, kind: S.job.kind, eid: S.eid, lang: S.lang });
  resetOut();
  ctxOpen = false;
  if (!bytes) {
    const k = tplKey(kind, lang),
      b = k && (await libGet(k));
    if (b) {
      bytes = b;
      name = LIB.items[k].name;
    }
  }
  if (bytes) await setTemplate(name, bytes, false);
  if (kind === 'bereit') {
    const p = S.points.find(p => /^Name/.test(p.label)),
      q = mich();
    if (p && q.name) A(p.id).text = [q.name, q.vorname].filter(Boolean).join(', ');
  }
  await queue(() => putJ('meta', snapS()));
  saveW();
  saveMeta();
}
async function delDoc(id) {
  const t = trip(),
    cur0 = id === S.did,
    m = cur0 ? S : await loadDocState(id);
  await dropFiles({ files: Object.values(m.ans || {}).flatMap(a => a.files || []) });
  for (const k of ['fa', 'ec']) for (const f of (m.extra || {})[k] || []) queue(() => kdel('x:' + f.id));
  t.docs = t.docs.filter(d => d.id !== id);
  if (cur0) {
    clearTimeout(mt);
    S = blankS();
    tplBytes = null;
    resetOut();
  }
  if (cur0 && t.docs[0]) await openDoc(t.docs[0].id);
  else if (cur0) await queue(() => putJ('meta', snapS()));
  queue(() => kdel('doc:' + id));
  queue(() => kdel('dt:' + id));
  queue(() => kdel('al:' + id));
  saveW();
  renderAll();
}
async function openTrip(id) {
  setFocus(false);
  await storeCur();
  W_.act = id;
  add = null;
  const t = trip();
  if (t.docs[0]) {
    S = blankS();
    await openDoc(t.docs[0].id);
  } else {
    S = blankS();
    tplBytes = null;
    resetOut();
    await queue(() => putJ('meta', snapS()));
  }
  saveW();
  $('tripList').innerHTML = '';
  renderAll();
  view('fill');
}
async function newTrip(still) {
  if (trip() && !trip().docs.length && !Object.keys(trip().rk).length && !slEins(trip()).length && !(trip().box || []).length) {
    const t = trip();
    delete t.n;
    delete t.sl;
    add = null;
    saveW();
    view('fill');
    renderAll();
    return;
  }
  const t = mkTrip();
  W_.list.unshift(t);
  await openTrip(t.id);
  if (!still) sayText('Hat der Einsatz eine Anlage oder mehrere?');
}
async function delTrip() {
  const t = trip();
  for (const d of [...t.docs].reverse()) await delDoc(d.id);
  if (RK) for (const f of RK.fileIds(t)) queue(() => kdel('x:' + f));
  for (const f of t.box || []) queue(() => kdel('x:' + f.id));
  if (TE) for (const f of TE.fileIds(t)) queue(() => kdel('x:' + f));
  W_.list = W_.list.filter(x => x !== t);
  logWeg(t.id);
  if (!W_.list.length) W_.list.push(mkTrip());
  await openTrip(W_.list[0].id);
}
// Funktion mit einem anderen Dokument des Auftrags ausführen, ohne die Anzeige zu wechseln
async function withDoc(id, fn) {
  if (id === S.did) {
    if (ZT && ZT.autofill()?.n) flushMeta();
    return fn();
  }
  const S0 = S,
    t0 = tplBytes;
  clearTimeout(mt);
  SW = { S: S0 };
  try {
    const n = await loadDocState(id);
    S = n;
    tplBytes = S.tplName ? await getB('dt:' + id) : null;
    if (ZT) ZT.autofill();
    return await fn();
  } finally {
    SW = null;
    if (KEY) {
      S = S0;
      tplBytes = t0;
    }
  }
}
// ---------- Feste Vorlagen (verschlüsselt auf dem Gerät, nie im öffentlichen Repo) ----------
const tplKey = (kind, lang) =>
  kind === 'bereit' ? 'bereit' : kind === 'wartung' ? 'wartung_' + (lang || 'de') : 'bericht_' + (lang || 'de');
const libGet = async k => (LIB.items[k] ? getB('lb:' + k) : null);
const saveLib = () => {
  const o = JSON.parse(JSON.stringify(LIB));
  return queue(() => putJ('lib', o));
};
// ---------- Meine Angaben: eigene Eingabe geht vor, sonst gelten die Angaben aus dem Vorlagenpaket ----------
const mich = () => {
  const p = LIB.profil || {},
    m = LIB.me || {},
    o = {};
  for (const k of ['name', 'vorname', 'nr', 'start']) o[k] = String(m[k] != null ? m[k] : p[k] || '').trim();
  o.sig = m.sig || null;
  o.voll = [o.vorname, o.name].filter(Boolean).join(' ');
  o.fremd = !!p.name && o.voll.toLowerCase() !== [p.vorname, p.name].filter(Boolean).join(' ').toLowerCase();
  return o;
};
let sigOn = false,
  sigP = null;
function drawSig() {
  const c = $('meSig'),
    x = c.getContext('2d'),
    s = (LIB.me || {}).sig;
  x.clearRect(0, 0, c.width, c.height);
  x.lineWidth = 4;
  x.lineCap = x.lineJoin = 'round';
  x.strokeStyle = '#10243a';
  for (const l of s ? s.s : []) {
    x.beginPath();
    x.moveTo(l[0], l[1]);
    for (let i = 2; i < l.length; i += 2) x.lineTo(l[i], l[i + 1]);
    if (l.length < 4) x.lineTo(l[0] + 0.1, l[1]);
    x.stroke();
  }
}
function renderMe() {
  const m = mich(),
    n = !m.name || !m.vorname;
  for (const [i, k] of [
    ['meV', 'vorname'],
    ['meN', 'name'],
    ['meP', 'nr'],
    ['meS', 'start']
  ]) {
    if (document.activeElement !== $(i)) $(i).value = m[k];
    if (k !== 'start') $(i).classList.toggle('miss', !m[k]);
  }
  const has = !!(m.sig && m.sig.s.length);
  $('meSig').classList.toggle('on', sigOn);
  $('meSigB').textContent = sigOn ? 'Fertig' : has ? 'Neu unterschreiben' : 'Unterschreiben';
  $('meSigB').className = sigOn ? 'pri' : '';
  $('meSigX').hidden = !has;
  $('meSigT').textContent = sigOn
    ? 'Unterschreib jetzt mit dem Finger im Feld.'
    : has
      ? 'Kommt auf den Ersatzbeleg.'
      : (LIB.profil || {}).name && !m.fremd
        ? 'Deine Unterschrift steckt schon im Vorlagenpaket. Hier kannst du sie ersetzen.'
        : 'Noch keine Unterschrift. Der Ersatzbeleg bleibt dann ohne Unterschrift.';
  $('meView').innerHTML = m.voll
    ? `<b>${esc(m.voll)}</b><span>Digital bestätigt am ${today().split('-').reverse().join('.')}, 08:00 Uhr</span>`
    : '<span>Hier erscheint dein Stempel.</span>';
  $('meCard').hidden = !n;
  drawSig();
}
const setMe = o => {
  LIB.me = { ...LIB.me, ...o };
  saveLib();
};
for (const [i, k] of [
  ['meV', 'vorname'],
  ['meN', 'name'],
  ['meP', 'nr'],
  ['meS', 'start']
]) {
  $(i).oninput = () => {
    if (!KEY) return;
    setMe({ [k]: $(i).value });
    renderMe();
  };
  $(i).onchange = () => {
    if (!KEY) return;
    if (ZT && ZT.autofill()?.n) saveMeta();
    renderAll();
  };
}
$('meGo').onclick = () => {
  einricht(0);
};
$('meSigB').onclick = () => {
  if (!sigOn) setMe({ sig: null });
  sigOn = !sigOn;
  renderMe();
};
$('meSigX').onclick = () => {
  sigOn = false;
  setMe({ sig: null });
  renderMe();
};
{
  const c = $('meSig'),
    at = e => {
      const r = c.getBoundingClientRect();
      return [Math.round(((e.clientX - r.left) * c.width) / r.width), Math.round(((e.clientY - r.top) * c.height) / r.height)];
    };
  c.onpointerdown = e => {
    if (!sigOn || !KEY) return;
    e.preventDefault();
    try {
      c.setPointerCapture(e.pointerId);
    } catch (x) {}
    const s = (LIB.me || {}).sig || { w: c.width, h: c.height, s: [] };
    LIB.me = { ...LIB.me, sig: s };
    s.s.push((sigP = at(e)));
    drawSig();
  };
  c.onpointermove = e => {
    if (!sigP || !KEY) return;
    e.preventDefault();
    const p = at(e),
      n = sigP.length;
    if (Math.hypot(p[0] - sigP[n - 2], p[1] - sigP[n - 1]) < 3) return;
    sigP.push(...p);
    drawSig();
  };
  c.onpointerup = c.onpointercancel = () => {
    if (!sigP) return;
    sigP = null;
    if (!KEY) return;
    saveLib();
    renderMe();
  };
}
const LN = {
  bericht_de: 'Bericht Deutsch',
  bericht_en: 'Bericht Englisch',
  wartung_de: 'Wartungscheckliste Deutsch',
  wartung_en: 'Wartungscheckliste Englisch',
  bereit: 'Bereitschaft',
  rk: 'Reisekostenabrechnung',
  beleg: 'Ersatzbeleg'
};
// Ein geladener Bericht wird bereinigt als feste Vorlage behalten, dann muss er nie wieder geladen werden
async function learn(name, bytes, force) {
  const { xml } = await openDocx(bytes);
  if (docMode(xml)) return;
  const k = 'bericht_' + docLang(xml);
  if (LIB.items[k] && !force) return;
  const c = await cleanDocx(bytes);
  await queue(() => putB('lb:' + k, c.bytes));
  LIB.items[k] = { name };
  await saveLib();
}
// Firmenlogo für den Anmeldebildschirm: kommt aus den geladenen Vorlagen und bleibt nur auf diesem Gerät
async function logoAus(neu) {
  try {
    if (!neu && localStorage.getItem('ims-logo')) return;
    for (const k of ['wartung_de', 'bericht_de', 'wartung_en', 'bericht_en']) {
      if (!LIB.items[k]) continue;
      const b = await getB('lb:' + k);
      if (!b) continue;
      const z = await IMSWache.zip(b);
      let best = null;
      for (const n of Object.keys(z.files))
        if (/media\/.+\.(jpe?g|png)$/i.test(n)) {
          const bl = new Blob([await z.file(n).async('uint8array')], { type: /png$/i.test(n) ? 'image/png' : 'image/jpeg' }),
            i = await createImageBitmap(bl),
            q = i.width / i.height;
          const w = i.width + (q < 2.9 ? 1e5 : 0);
          if (q > 2.4 && q < 4.5 && i.width > 300 && (!best || w > best.w)) best = { w, bl };
          i.close();
        }
      if (best && best.bl.size < 4e5) {
        const u = await new Promise(r => {
          const f = new FileReader();
          f.onload = () => r(f.result);
          f.readAsDataURL(best.bl);
        });
        localStorage.setItem('ims-logo', u);
        return;
      }
    }
  } catch (e) {}
}
function logoZeigen() {
  let u = '';
  try {
    u = localStorage.getItem('ims-logo') || '';
  } catch (e) {}
  const i = $('lockLogo');
  if (/^data:image\/(png|jpeg);base64,/.test(u)) i.src = u;
  else i.removeAttribute('src');
}
async function loadPack(file) {
  const z = await IMSWache.zip(await file.arrayBuffer()),
    mf = z.file('manifest.json');
  let m = null;
  try {
    m = WA.json(await mf.async('string'), { max: 1e6, streng: true });
  } catch (e) {}
  if (!m || m.type !== 'ims-vorlagen' || !m.files || typeof m.files !== 'object' || Array.isArray(m.files))
    throw new IMSFehler('„' + file.name + '“ ist kein Vorlagenpaket für diese App.');
  for (const k in m.files) {
    if (!/^[a-z_]{2,20}$/.test(k)) continue;
    const f = z.file('files/' + k);
    if (!f) continue;
    let b = await f.async('uint8array');
    if (/\.(docx|dotx)$/i.test(m.files[k])) {
      const c = await cleanDocx(b);
      if (c.fields + c.checks + c.imgs) b = c.bytes;
    }
    await queue(() => putB('lb:' + k, b));
    LIB.items[k] = { name: WA.kurz(m.files[k], 200) };
  }
  if (m.profil && typeof m.profil === 'object' && JSON.stringify(m.profil).length < 2e6) LIB.profil = m.profil;
  await saveLib();
  await logoAus(true);
  renderAll();
  return Object.keys(m.files).filter(k => LN[k]).length + ' Vorlagen sind jetzt fest in der App gespeichert.';
}
function renderLib() {
  if (W_ && !Object.keys(LIB.items).length) $('secLib').open = true;
  $('libList').innerHTML = Object.keys(LN)
    .map(k => {
      const it = LIB.items[k];
      return `<li class="${it ? 'on' : ''}"><b>${LN[k]}</b><span>${esc(it ? it.name : 'fehlt, Vorlagenpaket laden')}</span></li>`;
    })
    .join('');
}
$('libFile').onchange = async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  const m = $('libMsg');
  m.textContent = 'Lese …';
  try {
    if (/\.(docx|dotx)$/i.test(f.name)) {
      const b = new Uint8Array(await f.arrayBuffer());
      if (docMode((await openDocx(b)).xml)) throw new IMSFehler('Checkliste und Bereitschaft kommen aus dem Vorlagenpaket.');
      await learn(f.name, b, true);
      m.textContent = 'Berichtsvorlage gespeichert.';
      renderAll();
    } else m.textContent = await loadPack(f);
  } catch (x) {
    m.textContent = fehlerText(x);
  }
};
// ---------- Modus wählen ----------
// add: {kind, eins:[Einsatz-IDs]} – Auswahl läuft, Sprache fehlt noch
// In der englischen App gibt es nur englische Berichte und Checklisten
const langsOf = k => (IMSSprache.en ? ['en'] : ['de', 'en']).filter(l => LIB.items[tplKey(k, l)]);
// Weiteres Dokument: immer erst fragen, welcher Arbeitsnachweis dazugehört
const needSrc = () => !!(add && add.kind && add.kind !== 'bereit' && !add.src && !(add.eins && add.eins.length) && trip().docs.length);
async function pickKind(k) {
  if (S.did && S.points.length && !S.job.kind && isForm(k)) {
    setJob(k);
    add = null;
    renderAll();
    return;
  }
  const t = trip();
  if (k === 'bereit' && t.docs.some(d => d.kind === 'bereit')) {
    add = null;
    await openDoc(t.docs.find(d => d.kind === 'bereit').id);
    return;
  }
  add = { ...add, eins: (add && add.eins) || [], kind: k };
  if (needSrc()) {
    renderTrip();
    sayText('Welcher Arbeitsnachweis gehört dazu?');
    return;
  }
  if (k === 'bereit') return LIB.items.bereit ? makeDocs(null) : renderTrip();
  const l = langsOf(k);
  if (l.length && l.length < 2) return makeDocs(l[0]);
  renderTrip();
  if (l.length) sayText(k === 'wartung' ? 'Checkliste auf Deutsch oder Englisch?' : 'Bericht auf Deutsch oder Englisch?');
}
async function makeDocs(lang) {
  const a = add;
  add = null;
  const L = a.kind === 'bereit' ? [null] : a.eins.length ? a.eins : [null];
  let first = null;
  for (const id of L) {
    const k = a.mixed ? artKind(ZT.ein(id)) || 'service' : a.kind,
      ls = langsOf(k);
    await newDoc({ kind: k, lang: ls.includes(lang) ? lang : ls[0] || lang, eid: id });
    first = first || S.did;
  }
  if (L.length > 1) await openDoc(first);
  if (ZT) {
    ZT.autofill();
    if (S.eid) ZT.setAct(S.eid);
  }
  renderAll();
  if (a.kind === 'bereit') {
    const i = S.points.findIndex(isZeitraum);
    if (i >= 0) go(i);
  } else if (a.kind === 'wartung') {
    setFocus(false);
    if (!S.eid) $('tplMsg').textContent = 'Lade jetzt den Arbeitsnachweis (XFDF und PDF), dann werden Kunde und Nummern eingetragen.';
  } else {
    setFocus(false);
    rollZu(0);
  }
  // Dateien, die zusammen mit dem Arbeitsnachweis kamen
  await einWeiter();
}
// Geladene Arbeitsnachweise zuordnen: erst dem offenen Dokument ohne Einsatz, dann je Einsatz ein eigenes Dokument
const artKind = e => {
  const t = ZT.src(e).art;
  return /wartung|maintenance/i.test(t)
    ? 'wartung'
    : /inbetrieb|commission|\bibn\b/i.test(t)
      ? 'ibn'
      : /service|störung|reparatur|repair/i.test(t)
        ? 'service'
        : null;
};
async function assign(ids) {
  {
    const t = trip();
    if (!t.docs.length && !(add && add.kind)) {
      if (!t.n) {
        t.n = ids.length > 1 ? 2 : 1;
        saveW();
      }
      if (t.n === 2) {
        slFill(ids);
        return false;
      }
    }
  }
  // Nachweis für ein weiteres Dokument geladen: keine Frage nach neuem Projekt, direkt weiter mit der Sprache
  if (add && add.kind && add.kind !== 'bereit' && trip().docs.length) {
    add.eins = [...new Set(ids)];
    add.src = true;
    await pickKind(add.kind);
    return !!add;
  }
  // Neuer Arbeitsnachweis, obwohl der Auftrag schon einen hat: gleicher Auftrag oder neues Projekt?
  {
    const t = trip(),
      have = tripEins(t),
      neu = ids.filter(id => !have.includes(id));
    if (have.length && neu.length && !t.docs.some(d => !d.eid && d.kind && d.kind !== 'bereit') && !t.docs.some(d => d.kind === 'bereit')) {
      if ((pre ? pre.p : 'neu') !== 'dazu') {
        await newTrip(true);
        trip().n = ids.length > 1 ? 2 : 1;
        saveW();
        if (ids.length > 1) {
          slFill(ids);
          return false;
        }
      }
    }
  }
  const t = trip();
  if (!t.docs.length && t.n === 1 && add) add.eins = [];
  for (const id of ids) {
    const have = t.docs.find(d => d.eid === id);
    if (have) {
      if (ids.length === 1) await openDoc(have.id);
      continue;
    }
    if (!t.docs.length) {
      add = { kind: null, ...add };
      add.eins = [...new Set([...(add.eins || []), id])];
      continue;
    }
    if (S.did && !S.eid && S.job.kind !== 'bereit') {
      S.eid = id;
      if (t.vor && t.name === t.vor.nm) t.name = '';
      prefillAnl();
      continue;
    }
    const free = t.docs.find(d => !d.eid && d.kind !== 'bereit' && d.id !== S.did);
    if (free) {
      await openDoc(free.id);
      S.eid = id;
      ZT.autofill();
      continue;
    }
    const last = [...t.docs].reverse().find(d => d.kind && d.kind !== 'bereit'),
      k = artKind(ZT.ein(id)) || (last ? last.kind : 'service'),
      ls = langsOf(k),
      l = last && ls.includes(last.lang) ? last.lang : ls[0];
    if (!last && ls.length > 1) {
      add = { kind: k, eins: [...((add && add.eins) || []), id], mixed: !!(add && add.kind && add.kind !== k) };
      continue;
    }
    await newDoc({ kind: k, lang: l, eid: id });
  }
  if (add && !add.kind && add.eins.length) {
    const k = [...new Set(add.eins.map(id => artKind(ZT.ein(id))))];
    if (k.length === 1 && k[0]) add.hint = k[0];
  }
  saveMeta();
  return false;
}
// ---------- Rückfragen ----------
let dlgRes = null;
function closeDlg(v) {
  const d = $('dlg');
  d.hidden = true;
  $('dlgIn').innerHTML = '';
  const r = dlgRes;
  dlgRes = null;
  if (r) r(v);
}
function ask(title, html, btns) {
  closeDlg(null);
  $('wegP').hidden = true;
  $('dlgIn').innerHTML =
    `<h2 id="dlgT">${esc(title)}</h2>${html}<div class="db">${btns.map(([v, l, c]) => `<button data-v="${v}" class="${c || ''}">${esc(l)}</button>`).join('')}</div>`;
  $('dlg').hidden = false;
  $('dlgIn').querySelector('button').focus({ preventScroll: true });
  return new Promise(r => (dlgRes = r));
}
$('dlg').onclick = e => {
  const b = e.target.closest('[data-v]');
  if (b) closeDlg(b.dataset.v);
};
// Neues Projekt mit neuem Arbeitsnachweis: fragen, ob die alten gelöscht werden sollen
const oldList = (neu, ohne) => {
  const t = trip(),
    mine = new Set([...(ohne ? [] : [...tripEins(t), ...(t.keep || [])]), ...slEins(t), ...((add && add.eins) || []), ...neu]);
  const fe = new Set(W_.list.filter(x => x.fertig).flatMap(x => x.docs.map(d => d.eid)));
  return ZT.aktiv().filter(e => !mine.has(e.id) && !fe.has(e.id) && Object.keys(e.fields).length);
};
let pre = null;
// Alle Fragen beim Laden eines Arbeitsnachweises in einem Fenster
async function frage(ids, voll) {
  await vorZu(ids);
  const t = trip();
  if (!t) return {};
  const have = tripEins(t),
    neu = ids.filter(id => !have.includes(id)),
    proj =
      have.length &&
      neu.length &&
      !(add && add.kind) &&
      !t.docs.some(d => !d.eid && d.kind && d.kind !== 'bereit') &&
      !t.docs.some(d => d.kind === 'bereit'),
    st = { z: 'zeiten', p: 'neu', a: 'nein' };
  const old = () => (add && add.kind && t.docs.length ? [] : oldList(ids, proj && st.p === 'neu')),
    seg = (k, o) =>
      `<div class="opts">${o.map(([v, l]) => `<button data-st="${k},${v}" aria-pressed="${st[k] === v}">${esc(l)}</button>`).join('')}</div>`;
  const html = () => {
    const O = old();
    return (
      (proj
        ? `<b>Der Arbeitsnachweis ist neu. Wohin gehört er?</b>${seg('p', [
            ['neu', 'Neuer Auftrag'],
            ['dazu', 'Weitere Anlage im offenen Auftrag „' + tripName(t) + '“']
          ])}`
        : '') +
      (voll.length
        ? `<b>Es stehen schon Zeiten drin</b><p class="mut">${voll.map(q => esc(q.name) + ': ' + (Object.keys(q.days).length === 1 ? '1 Eintrag' : Object.keys(q.days).length + ' Einträge')).join('<br>')}. Alte Stempel und Unterschriften sind schon entfernt.</p>${seg(
            'z',
            [
              ['zeiten', 'Zeiten übernehmen'],
              ['leer', 'Leer anfangen']
            ]
          )}`
        : '') +
      (O.length
        ? `<b>Noch geladen</b><p class="mut">${O.map(e => esc(e.name)).join('<br>')}<br>Zeiten und Reisetage bleiben in der Monatsübersicht. Reisekosten dazu kannst du nach dem Löschen nicht mehr erstellen.</p>${W_.list.some(x => x !== t && !x.saved && x.docs.some(d => O.some(e => e.id === d.eid))) || (proj && st.p === 'neu' && !t.saved) ? '<p class="note">Der Auftrag dazu ist noch nicht gespeichert.</p>' : ''}${seg('a', [...(W_.list.some(x => x.docs.some(d => O.some(e => e.id === d.eid))) ? [['archiv', 'Ins Archiv legen, alles bleibt erhalten']] : []), ['nein', 'Offen lassen'], ['ja', 'Arbeitsnachweis löschen'], ...(W_.list.some(x => x.docs.some(d => O.some(e => e.id === d.eid))) ? [['alles', 'Auch Berichte und Reisekosten dazu löschen']] : [])])}`
        : '')
    );
  };
  {
    const O = old(),
      Q = W_.list.filter(x => x.docs.some(d => O.some(e => e.id === d.eid)));
    if (Q.length && Q.every(x => x.saved)) st.a = 'archiv';
  }
  if (!proj && !voll.length && !old().length) return (pre = { ...st });
  const p = ask('Arbeitsnachweis geladen', '<div id="frH">' + html() + '</div>', [['ok', 'Weiter', 'pri']]);
  $('frH').onclick = e => {
    const b = e.target.closest('[data-st]');
    if (!b) return;
    const [k, v] = b.dataset.st.split(',');
    st[k] = v;
    $('frH').innerHTML = html();
  };
  await p;
  if (!KEY) return {};
  if (voll.length && st.z === 'leer') for (const q of voll) q.days = {};
  return (pre = { ...st });
}
async function askOld(neu) {
  const t = trip(),
    v = pre ? pre.a : 'nein';
  pre = null;
  if (!t) return;
  const old = oldList(neu);
  if (!old.length || v === 'nein' || v === 'archiv') {
    if (old.length) {
      if (v === 'archiv')
        for (const x of W_.list)
          if (x !== t && !x.fertig && x.docs.length && x.docs.every(d => !d.eid || old.some(e => e.id === d.eid) || !ZT.ein(d.eid)))
            x.fertig = Date.now();
      t.keep = [...new Set([...(t.keep || []), ...old.map(e => e.id)])];
      saveW();
    }
    return;
  }
  const tr = W_.list.filter(x => x !== t && x.docs.some(d => old.some(e => e.id === d.eid))),
    one = old.length === 1;
  const act = W_.act;
  for (const x of tr) if (!x.name) x.name = tripName(x);
  for (const e of old) ZT.archive(e.id);
  if (v === 'alles') {
    const ids = new Set(old.map(e => e.id));
    for (const x of tr) {
      if (x.docs.some(d => d.eid && !ids.has(d.eid) && ZT.ein(d.eid))) continue;
      await dropTrip(x);
    }
  }
  W_.act = act;
  saveW();
  renderAll();
  $('zMsg').textContent =
    (one ? 'Alter Arbeitsnachweis' : 'Alte Arbeitsnachweise') +
    ' gelöscht' +
    (v === 'alles' ? ', Berichte und Reisekosten dazu auch' : '') +
    '.';
}
// Auftrag löschen, der gerade nicht geöffnet ist
async function dropTrip(t) {
  for (const d of t.docs) {
    const m = await loadDocState(d.id);
    await dropFiles({ files: Object.values(m.ans || {}).flatMap(a => a.files || []) });
    for (const k of ['fa', 'ec']) for (const f of (m.extra || {})[k] || []) queue(() => kdel('x:' + f.id));
    queue(() => kdel('doc:' + d.id));
    queue(() => kdel('dt:' + d.id));
    queue(() => kdel('al:' + d.id));
  }
  for (const f of t.box || []) queue(() => kdel('x:' + f.id));
  if (TE) for (const f of TE.fileIds(t)) queue(() => kdel('x:' + f));
  if (RK) for (const f of RK.fileIds(t)) queue(() => kdel('x:' + f));
  W_.list = W_.list.filter(x => x !== t);
}
// Was fehlt noch, bevor der Auftragsordner gespeichert wird? [Text, Ziel, Dokument]
function missing() {
  const t = trip(),
    L = [],
    many = t.docs.length > 1;
  for (const d of t.docs) {
    const e = d.eid && ZT.ein(d.eid),
      n = many
        ? (KN[d.kind] || 'Bericht') + (e && e.nr ? ' ' + e.nr : '') + (e ? ' ' + (ZT.src(e).firma || '') : '')
        : KN[d.kind] || 'Bericht',
      add = (x, v, s, k) => L.push([x, v, d.id, s || 'y', n, k ?? (v === 'time' ? 1 : 2)]);
    if (!d.tpl) {
      add('Vorlage fehlt', 'fill', 'r', 2);
      continue;
    }
    if (d.bad)
      add(
        d.bad === 1 ? '1 Datum oder eine Uhrzeit ist falsch geschrieben' : d.bad + ' Punkte mit falschem Datum oder falscher Uhrzeit',
        'bad',
        'r'
      );
    if (d.kind !== 'bereit') {
      if (!e || !Object.keys(e.fields).length) add('Arbeitsnachweis fehlt', 'fill', 'r', 0);
      else {
        if (!Object.keys(e.days).length) add('Im Arbeitsnachweis sind keine Zeiten eingetragen', 'time', 'r');
        else {
          for (const [k, q] of ZT.luecken(e)) add(isoDe(ZT.dk(k)).slice(0, 6) + ' ' + q, 'time', 'r');
          for (const q of ZT.doppelZeit(e)) add('Doppelte Zeit am ' + q, 'time', 'r');
          for (const q of ZT.ueberschn(e)) add('Zeilen überschneiden sich am ' + q, 'time', 'r');
          if (ZT.laeuft(e)) add('Die Stempeluhr läuft noch', 'time', 'r');
          else if (!e.fin) add('Deine Unterschrift im Arbeitsnachweis fehlt', 'time', 'r', 3);
          if (ZT.pauseOffen(e)) add('Die Pause ist noch nicht angegeben', 'time', 'r');
          if (ZT.scDue(e)) add('Sicherheitscheck ist noch offen', 'time', 'r');
          else {
            const o = ZT.scOffen(e);
            if (o) add(o === 1 ? 'Im Sicherheitscheck ist 1 Punkt nicht bestätigt' : 'Im Sicherheitscheck sind ' + o + ' Punkte nicht bestätigt', 'time', 'r');
          }
        }
        if (!e.pdf) add('PDF des Arbeitsnachweises fehlt, es gibt nur die XFDF', 'fill', 'y', 0);
        else if (e.fin && !ZT.kdOk(e))
          add(
            e.kd
              ? 'Zeiten nach der Kundenunterschrift geändert, bitte neu unterschreiben lassen'
              : 'Der Kunde hat noch nicht in der App unterschrieben',
            'time',
            e.kd ? 'r' : 'y',
            3
          );
      }
      if (e) {
        const a = (W_.ak || {})[akKey(ZT.src(e))];
        if (a && !a.gps) add('Standortkoordinaten sind noch nicht gespeichert', 'gps', 'y', 0);
      }
      if (d.kind === 'ibn') {
        if (d.fa === 0) add('Noch keine Dateien zur Endabnahme', 'fill');
        if (d.ec === 0) add('Noch keine Dateien zur Endkontrolle', 'fill');
      }
      if (d.pics === 0) add('Keine Bilder hinzugefügt', 'fill');
      if (d.mess === 0) add('Keine Messwerte hinzugefügt', 'fill');
      else if (d.mu) {
        if (d.mu.u === 'aus')
          d.mu.g
            ? add('Messwerte liegen außerhalb der Toleranz, die Maßnahme ist eingetragen', 'mw')
            : add('Messwerte liegen außerhalb der Toleranz: Maßnahme eintragen', 'mw', 'r');
        else if (d.mu.u === 'prüf') add('Messwerte bitte prüfen: ' + d.mu.t, 'mw');
        if (!d.mu.b) add('Das Ergebnis der Messwerte steht noch nicht im Bericht', 'mw');
      }
    }
    for (const w of d.wi || []) add(w[0], w[1] ? 'wi:' + w[1] + ':' + w[2] : 'out', w[3]);
    if (e && ZT.ruhe) for (const x of ZT.ruhe(e)) add(x, 'time');
    // Ältere Aufträge kennen die Aufteilung noch nicht
    const lp = d.lp || 0,
      lo = d.lo ?? Math.max(0, (d.n || 0) - (d.d || 0));
    if (lp) add(lp === 1 ? '1 Punkt muss noch ausgefüllt werden' : lp + ' Punkte müssen noch ausgefüllt werden', 'fill', 'r');
    if (lo) add(lo === 1 ? '1 Punkt ist noch leer' : lo + ' Punkte sind noch leer', 'fill');
  }
  if (RK && RK.started(t) && !LIB.items.rk) L.push(['Die Reisekosten-Vorlage fehlt, lade das Vorlagenpaket', 'set', null, 'r', 'Reisekosten', 4]);
  if (RK && tripEins(t).length) for (const m of RK.missing(t)) L.push([m, 'rk', null, 'r', 'Reisekosten', 4]);
  if (t.box && t.box.length)
    L.push([
      t.box.length === 1 ? '1 Foto ist noch nicht zugeordnet' : t.box.length + ' Fotos sind noch nicht zugeordnet',
      'box',
      null,
      'y',
      'Sammelmappe',
      2
    ]);
  return L;
}
// true = speichern, sonst zurück oder direkt zur fehlenden Stelle
async function checkSave(nur) {
  syncDoc();
  const L = missing().filter(x => !nur || nur.includes(x[2]));
  if (!L.length) return true;
  let g = '';
  const v = await ask(
    'Bist du sicher? Es fehlt noch etwas',
    '<p class="mut">Rot sollte ausgefüllt sein, Gelb darf leer bleiben. Tippe auf einen Punkt, um ihn zu ergänzen.</p><div class="dl">' +
      L.map(
        (x, i) =>
          (x[4] !== g ? `<div class="mg">${esc((g = x[4]))}</div>` : '') +
          `<button class="${x[3]}" data-v="${i}"><span>${esc(x[0])}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`
      ).join('') +
      '</div>',
    [
      ['x', 'Zurück', 'pri'],
      ['ok', 'Trotzdem speichern']
    ]
  );
  if (v === 'ok') return true;
  const m = L[+v];
  if (v == null || v === 'x' || !m) return false;
  return missZu(m);
}
// Zu der Stelle gehen, an der sich ein fehlender Punkt erledigen lässt
async function missZu(m) {
  if (m[1] === 'box') {
    setFocus(false);
    view('fill');
    return false;
  }
  if (m[2] && m[2] !== S.did) await openDoc(m[2]);
  if (m[1] === 'mw') {
    view('mw');
    return false;
  }
  if (m[1].startsWith('wi:')) {
    view('fill');
    widerZu(m[1]);
    return false;
  }
  if (m[1] === 'gps') {
    standort(akKey(ZT.src(ZT.ein(S.eid))));
    return false;
  }
  if (m[1] === 'time' && S.eid) ZT.setAct(S.eid);
  if (m[1] === 'bad') {
    const j = S.points.findIndex(p => !isDel(p) && isBad(p));
    if (j >= 0) go(j);
    return false;
  }
  if (m[1] !== 'fill') {
    view(m[1]);
    return false;
  }
  const want = /Bilder/.test(m[0]) ? 'img' : /Messwerte/.test(m[0]) ? 'mess' : '';
  if (/Arbeitsnachweis|Vorlage/.test(m[0])) {
    ctxOpen = true;
    renderCtx();
    reveal($('ctx'));
  } else {
    const j = want ? S.points.findIndex(p => p.type === want) : openFrom(0);
    if (j >= 0) go(j);
    else view('fill');
  }
  return false;
}
// ---------- Mehrere Anlagen: je Auftrag ein Arbeitsnachweis, eine Art und eine Sprache ----------
// trip.n: 1 = eine Anlage, 2 = mehrere Anlagen; trip.sl: Aufträge, solange noch keine Dokumente angelegt sind
let slAt = null,
  slOk = false,
  slMsg = '';
const leerS = () => ({ eid: null, kind: null, lang: null }),
  slots = t => t.sl || (t.sl = [leerS()]);
const slEins = t => (t.sl || []).map(s => s.eid).filter(id => id && ZT && ZT.ein(id)),
  isX = f => /\.(xfdf|xml)$/i.test(f.name) || /xfdf|(?:text|application)\/xml/.test(f.type);
const setAnl = n => {
  const t = trip();
  if (n) t.n = n;
  else delete t.n;
  if (n !== 2) delete t.sl;
  add = null;
  slMsg = '';
  saveW();
  renderTrip();
};
function slFill(ids) {
  const L = slots(trip());
  let i = slAt != null ? slAt : L.findIndex(s => !s.eid);
  for (const id of ids) {
    if (i < 0 || i >= L.length) {
      L.push(leerS());
      i = L.length - 1;
    }
    const s = L[i];
    s.eid = id;
    const k = artKind(ZT.ein(id));
    if (!s.kind && k) s.kind = s.tip = k;
    i = L.findIndex((x, j) => j > i && !x.eid);
  }
  slAt = null;
  slOk = true;
  slMsg = '';
  saveW();
}
const slLang = s => {
  const l = langsOf(s.kind);
  return l.includes(s.lang) ? s.lang : l[0] || null;
};
function slHtml(t) {
  const L = slots(t),
    nr = L.filter(s => s.eid || s.kind).length;
  return (
    L.map((s, i) => {
      const e = s.eid && ZT.ein(s.eid),
        l = s.kind ? langsOf(s.kind) : [],
        g = e ? L.findIndex(x => x.eid === s.eid) : i;
      return `<div class="slot${e && s.kind ? ' ok' : ''}"><div class="mh"><b>Auftrag ${i + 1}</b>${s.eid || s.kind || L.length > 1 ? `<button class="ghost sm" data-sx="${i}">${L.length > 1 ? 'Entfernen' : 'Leeren'}</button>` : ''}</div>
    ${e ? `<div class="sle"><span><b>${esc(e.name)}</b><small>${e.pdf ? 'XFDF und PDF geladen' : 'XFDF geladen, PDF fehlt noch'}${g < i ? '. Gleicher Nachweis wie Auftrag ' + (g + 1) + ', gemeinsame Zeiten' : ''}</small></span></div>` : ''}
    <label class="drop${e ? '' : ' main'}">${e ? (e.pdf ? 'Anderen Arbeitsnachweis laden' : 'PDF nachladen') : 'Arbeitsnachweis laden'}<input type="file" data-sf="${i}" multiple></label>
    <div class="slk" role="group" aria-label="Art von Auftrag ${i + 1}">${KBTN.slice(0, 3)
      .map(([k, x]) => `<button data-sk="${i},${k}" aria-pressed="${s.kind === k}">${x}</button>`)
      .join('')}</div>
    ${
      s.kind
        ? l.length
          ? `<div class="slk two" role="group" aria-label="Sprache von Auftrag ${i + 1}">${[
              ['de', 'Deutsch'],
              ['en', 'Englisch']
            ]
              .filter(x => l.includes(x[0]))
              .map(([k, x]) => `<button class="sm" data-sl="${i},${k}" aria-pressed="${slLang(s) === k}">${x}</button>`)
              .join('')}</div>`
          : '<div class="note"><span>Dafür fehlt das Vorlagenpaket. Du lädst es nur einmal.</span><button class="sm" data-pack="1">Paket laden</button></div>'
        : e
          ? '<p class="msg" style="margin:6px 0 0">Wähle noch IBN, Service oder Wartung.</p>'
          : ''
    }</div>`;
    }).join('') +
    `<button class="ghost" data-sadd="1" style="width:100%;margin-top:8px">＋ Weiteren Auftrag hinzufügen</button>${slMsg ? `<p class="msg" role="status">${esc(slMsg)}</p>` : ''}<button class="pri" data-sgo="1" style="width:100%;margin-top:8px;min-height:52px"${nr ? '' : ' disabled'}>${nr ? 'Weiter mit ' + (nr === 1 ? '1 Auftrag' : nr + ' Aufträgen') : 'Weiter'}</button>`
  );
}
async function slGo() {
  const t = trip(),
    L = slots(t).filter(s => s.eid || s.kind),
    nr = s => t.sl.indexOf(s) + 1;
  const o = L.filter(s => !s.kind);
  if (o.length) {
    slMsg = 'Wähle bei Auftrag ' + o.map(nr).join(', ') + ' noch IBN, Service oder Wartung.';
    renderTrip();
    return;
  }
  const f = L.filter(s => !langsOf(s.kind).length);
  if (f.length) {
    slMsg = 'Für Auftrag ' + f.map(nr).join(', ') + ' fehlt die Vorlage. Lade zuerst das Vorlagenpaket.';
    renderTrip();
    return;
  }
  const m = L.filter(s => !s.eid || !ZT.ein(s.eid));
  if (
    m.length &&
    (await ask('Arbeitsnachweis fehlt', `<p>Bei Auftrag ${m.map(nr).join(', ')} ist noch kein Arbeitsnachweis geladen.</p>`, [
      ['nein', 'Zurück', 'pri'],
      ['ja', 'Weiter und später laden']
    ])) !== 'ja'
  )
    return;
  if (!KEY || trip() !== t || !t.sl) return;
  const P = L.map(s => ({ kind: s.kind, lang: slLang(s), eid: s.eid && ZT.ein(s.eid) ? s.eid : null }));
  delete t.sl;
  slMsg = '';
  add = null;
  let first = null;
  for (const p of P) {
    await newDoc(p);
    first = first || S.did;
  }
  if (P.length > 1) await openDoc(first);
  if (ZT) {
    ZT.autofill();
    if (S.eid) ZT.setAct(S.eid);
  }
  saveW();
  renderAll();
  setFocus(false);
  rollZu(0);
}
// Bei „Eine Anlage“ ist nur ein Arbeitsnachweis möglich
async function vorLaden(files) {
  const t = trip();
  if (!t || t.docs.length || t.n !== 1 || files.filter(isX).length < 2) return true;
  if (
    (await ask(
      'Mehrere Arbeitsnachweise',
      `<p>Du hast „Eine Anlage“ gewählt, aber ${files.filter(isX).length} Arbeitsnachweise ausgesucht.</p>`,
      [
        ['m', 'Zu „Mehrere Anlagen“ wechseln', 'pri'],
        ['x', 'Abbrechen']
      ]
    )) !== 'm' ||
    !KEY
  )
    return false;
  setAnl(2);
  return true;
}
// Sprache nach dem Land des Einsatzes, änderbar
const spr = (e, ls) => {
  if (IMSSprache.en && ls.includes('en')) return 'en';
  const l = ZT.landOf(e),
    de = !l || l.in || /österreich|austria|schweiz|switzerland|liechtenstein|luxemb/i.test(l.n || '');
  return ls.includes(de ? 'de' : 'en') ? (de ? 'de' : 'en') : ls[0];
};
const KBTN = [
  ['ibn', 'IBN', IMSSprache.en ? 'IBN report' : 'Inbetriebnahme'],
  ['service', 'Service', 'Serviceauftrag'],
  ['wartung', 'Wartung', 'Checkliste'],
  ['bereit', 'Bereitschaft', 'Rufbereitschaft']
];
function renderTrip() {
  const t = trip();
  if (!t) return;
  const n = t.docs.length,
    ask = !n || add,
    wahl = !n && !t.n && !(add && add.eins && add.eins.length),
    viele = !n && t.n === 2;
  $('tripT').innerHTML = n
    ? `<b>${esc(n > 1 ? tripName(t) : 'Auftrag')}</b>${t.fertig ? ' <span class="mut">fertig</span>' : ''}`
    : wahl
      ? '<b>Neuer Auftrag</b>'
      : viele
        ? '<b>Mehrere Anlagen</b>'
        : '<b>Eine Anlage: Was steht an?</b>';
  $('docs').className = 'docs rows';
  $('docs').innerHTML =
    t.docs
      .map((d, i) => {
        const e = d.eid && ZT && ZT.ein(d.eid),
          x = e && ZT.src(e);
        return `<button class="doc" data-d="${esc(d.id)}" style="--c:${COL[i % COL.length]};--p:${d.n ? Math.round((100 * (d.d || 0)) / d.n) : 0}%" aria-pressed="${d.id === S.did}"><b>${esc(KN[d.kind] || 'Bericht')}${x && x.firma ? ' · ' + esc(x.firma) : ''}</b><i>${d.tpl ? (d.d || 0) + '/' + (d.n || 0) : '–'}</i><span>${esc(x ? [x.einsatz || e.nr, x.anlage && 'Anlage ' + x.anlage, x.stadt].filter(Boolean).join(', ') : d.kind === 'bereit' ? 'Formular' : t.vor ? [t.vor.n, t.vor.anl && 'Anlage ' + t.vor.anl, 'ab ' + arD(t.vor.v)].filter(Boolean).join(', ') : 'ohne Arbeitsnachweis')}</span><span class="tags">${tagsOf(
          d,
          e
        )
          .map(([c, q]) => `<em class="${c}">${esc(q)}</em>`)
          .join('')}</span></button>`;
      })
      .join('') + (n && !add ? '<button class="doc plus" data-plus="1">＋ Weiteres Dokument</button><label class="drop sm alles">Dateien laden<small>Nachweis, Messwerte, alter Bericht, Teile, Fotos. Auch ZIP und E-Mail</small><input type="file" id="allF" multiple></label>' : '');
  let h = !n && !wahl ? '<button class="ghost sm" data-anl="0">‹ Anzahl der Anlagen ändern</button>' : '';
  if (wahl)
    h +=
      `<label class="drop main schn"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4"/></svg><span>Arbeitsnachweis laden<small>XFDF und PDF, auch als ZIP oder E-Mail. Mehrere Anlagen auch auf einmal.</small></span><input type="file" id="qFile" multiple></label>${slMsg ? `<p class="msg" role="status">${esc(slMsg)}</p>` : ''}<p class="oder"><span>oder ohne Datei anfangen</span></p>` +
      '<div class="modes"><button data-anl="1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6zM15 3v4h4"/></svg>Eine Anlage<small>ein Arbeitsnachweis</small></button><button data-anl="2"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5"/></svg>Mehrere<small>je Anlage einer</small></button></div><button class="ghost" data-kind="bereit" style="width:100%;margin-top:8px">Nur Bereitschaft</button>';
  else if (viele) h += slHtml(t);
  else if (ask) {
    const a = add || {};
    if (n)
      h += '<div class="mh" style="margin-top:10px"><b>Weiteres Dokument</b><button class="ghost sm" data-x="1">Abbrechen</button></div>';
    if (a.eins && a.eins.length)
      h += `<p class="mut" style="margin:6px 0 0">Geladen: ${a.eins.map(id => esc(ZT.ein(id) ? ZT.ein(id).name : '')).join(', ')}${a.eins.length > 1 ? '. Je Arbeitsnachweis entsteht ein eigenes Dokument.' : ''}</p>`;
    {
      const q = !n && a.eins && a.eins.length === 1 && a.hint && !a.kind && ZT.ein(a.eins[0]),
        ls = q ? langsOf(a.hint) : [];
      if (q && ls.length) {
        const x = ZT.src(q),
          l = spr(q, ls);
        h += `<div class="erk"><small>Aus dem Arbeitsnachweis erkannt</small><b>${esc(x.firma || q.name)}</b><span>${esc([x.anlage && 'Anlage ' + x.anlage, x.stadt, x.einsatz || q.nr].filter(Boolean).join(', '))}</span><span>${KN[a.hint]}, ${l === 'en' ? 'Englisch' : 'Deutsch'}${q.pdf ? '' : '. Die PDF fehlt noch'}</span><button class="pri" data-schn="${l}">Auftrag so anlegen</button></div><p class="oder"><span>oder ändern</span></p>`;
      }
    }
    h += `<div class="modes">${KBTN.map(([k, x, y]) => `<button data-kind="${k}" aria-pressed="${a.kind === k && !a.mixed}"${a.hint === k ? ' class="tip"' : ''}>${x}<small>${a.hint === k ? 'laut Arbeitsnachweis' : y}</small></button>`).join('')}</div>`;
    const mk = a.eins && a.eins.length > 1 ? a.eins.map(id => artKind(ZT.ein(id))) : [],
      mixed = mk.length && mk.every(Boolean) && new Set(mk).size > 1;
    if (mixed)
      h += `<button data-mixed="1" class="tip" aria-pressed="${!!a.mixed}" style="width:100%;margin-top:8px;min-height:50px">Gemischt laut Arbeitsnachweis: ${[...new Set(mk)].map(k => KN[k]).join(' und ')}</button>`;
    if (needSrc()) {
      const used = id =>
          t.docs
            .filter(d => d.eid === id)
            .map(d => KN[d.kind] || 'Bericht')
            .join(', '),
        all = new Set(W_.list.flatMap(x => [...x.docs, ...(x.sl || [])]).map(d => d.eid)),
        mine = tripEins(t),
        L = [
          ...mine,
          ...ZT.aktiv()
            .filter(e => !all.has(e.id) && Object.keys(e.fields).length)
            .map(e => e.id)
        ];
      h += `<div class="askl"><b>Welcher Arbeitsnachweis gehört dazu?</b><div class="srcs"><label class="drop main">Neuen Arbeitsnachweis laden<input type="file" id="addFile" multiple></label>${L.map(id => `<button data-src="${esc(id)}"><span>${esc(ZT.ein(id).name)}<small>${mine.includes(id) ? 'derselbe wie ' + esc(used(id)) + ', gemeinsame Zeiten' : 'schon geladen'}</small></span></button>`).join('')}<button class="ghost" data-src="">Später laden</button></div></div>`;
    } else if (a.kind) {
      const l = langsOf(a.kind),
        bad = a.kind === 'bereit' ? !LIB.items.bereit : !l.length;
      if (!bad && a.kind !== 'bereit')
        h += `<div class="askl"><b>${a.mixed ? 'Dokumente' : a.kind === 'wartung' ? 'Checkliste' : 'Bericht'} auf Deutsch oder Englisch?</b><div class="yn"><button data-lang="de">Deutsch</button><button data-lang="en">Englisch</button></div></div>`;
      else if (bad)
        h += isForm(a.kind)
          ? '<p class="note">Die Berichtsvorlage fehlt noch. Lade sie einmal unter „Dateien laden“, danach ist sie fest gespeichert.</p>'
          : '<div class="note"><span>Für diesen Modus fehlt das Vorlagenpaket. Du lädst es nur einmal.</span><button class="sm" data-pack="1">Paket laden</button></div>';
    }
  }
  // Geladene Arbeitsnachweise, die zu keinem Auftrag gehören
  if (!n && !(add && add.eins && add.eins.length) && ZT) {
    const used = new Set(W_.list.flatMap(x => [...x.docs, ...(x.sl || [])]).map(d => d.eid)),
      L = ZT.aktiv().filter(e => !used.has(e.id) && Object.keys(e.fields).length);
    if (L.length)
      h +=
        '<div class="orph"><b>Noch geladen</b>' +
        L.map(
          e =>
            `<div class="mh"><span>${esc(e.name)}</span><span class="row"><button class="sm" data-use="${esc(e.id)}">Verwenden</button><button class="sm ghost" data-rm="${esc(e.id)}">Löschen</button></span></div>`
        ).join('') +
        '</div>';
  }
  $('addBox').innerHTML = h;
  renderNx();
  renderBox();
  renderAltC();
  renderBakN();
  renderAltNote();
  $('ctx').classList.toggle('nodoc', !n);
  $('ctx').classList.toggle('aus', wahl || viele);
  $('zHint').textContent = n
    ? 'Arbeitsnachweise als XFDF und PDF, auch mehrere auf einmal. Kunde und Nummern werden übernommen.'
    : 'Ein Arbeitsnachweis: XFDF und PDF zusammen auswählen. Kunde und Nummern werden übernommen.';
}
$('docs').onclick = async e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.plus) {
    add = { kind: null };
    renderTrip();
    return;
  }
  await openDoc(b.dataset.d);
  if (S.points.length) {
    setFocus(true);
    const j = openFrom(0);
    if (!isOpen(cur()) && j >= 0) S.idx = j;
    renderAll();
    rollZu(0);
  }
};
$('addBox').onclick = async e => {
  const b = e.target.closest('button');
  if (!b) return;
  const T = trip(),
    D = b.dataset,
    sv = () => {
      slMsg = '';
      saveW();
      renderTrip();
    };
  if (D.anl != null) {
    const n = +D.anl;
    if (
      !n &&
      T.sl &&
      slEins(T).length &&
      (await ask(
        'Zurück zur Auswahl?',
        '<p>Die Aufteilung auf die Aufträge geht verloren. Die Arbeitsnachweise bleiben unter „Noch geladen“.</p>',
        [
          ['nein', 'Hier bleiben', 'pri'],
          ['ja', 'Zurück zur Auswahl']
        ]
      )) !== 'ja'
    )
      return;
    if (KEY) setAnl(n);
    return;
  }
  if (D.sk) {
    const [i, k] = D.sk.split(',');
    T.sl[i].kind = k;
    return sv();
  }
  if (D.sl) {
    const [i, l] = D.sl.split(',');
    T.sl[i].lang = l;
    return sv();
  }
  if (D.sx != null) {
    if (T.sl.length > 3) T.sl.splice(+D.sx, 1);
    else T.sl[+D.sx] = leerS();
    return sv();
  }
  if (D.sadd) {
    slots(T).push(leerS());
    return sv();
  }
  if (D.sgo) return slGo();
  if (D.schn && add && add.hint) {
    add.kind = add.hint;
    return makeDocs(D.schn);
  }
  if (D.use && T.n === 2 && !T.docs.length) {
    slFill([D.use]);
    return renderTrip();
  }
  if (!T.docs.length && !T.n && (D.use || D.kind)) {
    T.n = 1;
    saveW();
  }
  if (b.dataset.use) {
    add = { kind: null, eins: [b.dataset.use] };
    const k = artKind(ZT.ein(b.dataset.use));
    if (k) add.hint = k;
    renderTrip();
    return;
  }
  if (b.dataset.rm) {
    const e = ZT.ein(b.dataset.rm);
    if (
      e &&
      (await ask(
        'Arbeitsnachweis löschen?',
        `<p><b>${esc(e.name)}</b></p><p class="mut">Deine Zeiten und Reisetage bleiben in der Monatsübersicht erhalten.</p>`,
        [
          ['nein', 'Behalten', 'pri'],
          ['ja', 'Löschen']
        ]
      )) === 'ja' &&
      KEY
    ) {
      ZT.archive(e.id);
      renderAll();
    }
    return;
  }
  if (b.dataset.src != null) {
    add.eins = b.dataset.src ? [b.dataset.src] : [];
    add.src = true;
    await pickKind(add.kind);
    return;
  }
  if (b.dataset.x) {
    add = null;
    if (S.eid && ZT) ZT.setAct(S.eid);
    renderTrip();
  } else if (b.dataset.pack) $('libFile').click();
  else if (b.dataset.lang) makeDocs(b.dataset.lang);
  else if (b.dataset.mixed) {
    add.kind = 'wartung';
    add.mixed = true;
    const L = add.eins.map(id => artKind(ZT.ein(id)));
    add.kind = L.find(k => langsOf(k).length > 1) || L.find(k => !langsOf(k).length) || L[0];
    renderTrip();
  } else if (b.dataset.kind) {
    if (add) delete add.mixed;
    pickKind(b.dataset.kind);
  }
};
$('addBox').addEventListener('change', async e => {
  const at = e.target.dataset.sf;
  if (at != null) {
    const f = [...e.target.files],
      s = slots(trip())[+at];
    e.target.value = '';
    if (!f.length) return;
    if (!f.some(isX) && !s.eid) {
      slMsg = 'Wähle für Auftrag ' + (+at + 1) + ' die XFDF und die PDF zusammen aus.';
      return renderTrip();
    }
    if (s.eid && ZT) ZT.setAct(s.eid);
    slAt = +at;
    slOk = false;
    await ZT.load(f);
    slAt = null;
    if (!KEY) return;
    if (!slOk) slMsg = $('zMsg').textContent;
    renderTrip();
    return;
  }
  if (e.target.id === 'qFile') {
    const f = [...e.target.files];
    e.target.value = '';
    if (!f.length) return;
    const x = f.filter(isX).length;
    if (!x || !f.every(q => isX(q) || /\.pdf$/i.test(q.name))) {
      slMsg = '';
      await eingang(f);
      if (!KEY) return;
      if (!trip().docs.length) slMsg = $('zMsg').textContent;
      return renderTrip();
    }
    const t = trip();
    setAnl(x > 1 ? 2 : 1);
    await ZT.load(f);
    if (!KEY || trip() !== t) return;
    if (!t.docs.length && !slEins(t).length && !(add && add.eins && add.eins.length)) {
      const m = $('zMsg').textContent;
      setAnl(0);
      slMsg = m;
      renderTrip();
    }
    return;
  }
  if (e.target.id !== 'addFile') return;
  const f = [...e.target.files];
  e.target.value = '';
  if (f.length) await ZT.load(f);
});
$('docs').addEventListener('change', async e => {
  if (e.target.id !== 'allF') return;
  const f = [...e.target.files];
  e.target.value = '';
  if (!f.length) return;
  if (!(await eingang(f)) && KEY) await ZT.load(f);
  // Die Meldung steht bei den Einsatzdaten. Sind sie zugeklappt, erscheint sie als Hinweis
  if (KEY && $('zMsg').textContent && !$('zMsg').offsetParent && $('dlg').hidden) ask('Dateien laden', `<p>${esc($('zMsg').textContent)}</p>`, [['ok', 'Verstanden', 'pri']]);
});
$('tripMenu').onclick = () => {
  const b = $('tripList');
  if (b.innerHTML) {
    b.innerHTML = '';
    return;
  }
  const t = trip();
  const li = x =>
      `<li><button data-t="${esc(x.id)}"${x === t ? ' aria-current="step"' : ''}><span class="dot${x === t ? ' ok' : ''}"></span><span><b>${esc(x.docs.length ? tripName(x) : 'Neuer Auftrag')}</b><br><span class="s">${x.docs.map(d => KN[d.kind] || 'Bericht').join(', ') || 'noch leer'}${x.fertig ? ', fertig am ' + new Date(x.fertig).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : ''}</span></span></button></li>`,
    fe = W_.list.filter(x => x.fertig);
  b.innerHTML = `<ul class="plist">${W_.list
    .filter(x => !x.fertig)
    .map(li)
    .join(
      ''
    )}</ul>${fe.length ? `<details class="tr"><summary>Im Archiv (${fe.length})</summary><ul class="plist">${fe.map(li).join('')}</ul></details>` : ''}
  <div class="row" style="margin-top:8px"><button class="pri sm" data-new="1">Neuer Auftrag</button>${t.docs.length > 1 && S.did ? '<button class="sm ghost" data-deld="1">Dieses Dokument löschen</button>' : ''}<button class="sm ghost" data-del="1">Diesen Auftrag löschen</button>${t.fertig ? '<button class="sm ghost" data-auf="1">Wieder öffnen</button>' : ''}</div>`;
};
$('tripList').onclick = async e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.new) {
    $('tripList').innerHTML = '';
    return newTrip();
  }
  if (b.dataset.t) {
    if (b.dataset.t === W_.act) {
      $('tripList').innerHTML = '';
      return;
    }
    return openTrip(b.dataset.t);
  }
  if (b.dataset.auf) {
    delete trip().fertig;
    saveW();
    $('tripList').innerHTML = '';
    return renderAll();
  }
  $('tripList').innerHTML = '';
  const t = trip(),
    one = !!b.dataset.deld,
    docs = one ? t.docs.filter(d => d.id === S.did) : t.docs,
    rest = W_.list
      .flatMap(x => x.docs)
      .filter(d => !docs.includes(d))
      .map(d => d.eid);
  // Alles, was nur zu diesem Auftrag gehört, geht mit: Berichte, Messwerte, Reisekosten, Fotos und der offene Arbeitsnachweis samt laufender Uhr
  const E = [...new Set([...docs.map(d => d.eid), ...(one ? [] : slEins(t))].filter(Boolean))].filter(
      id => ZT.ein(id) && !rest.includes(id)
    ),
    w = one ? 'Dokument' : 'Auftrag',
    nm = one ? folderName() : docs.length ? tripName(t) : 'Neuer Auftrag',
    tage = E.reduce((n, id) => n + Object.keys(ZT.ein(id).days).length, 0),
    uhr = E.some(id => ZT.laeuft(ZT.ein(id)));
  syncDoc();
  const J = [];
  for (const d of docs) J.push((KN[d.kind] || 'Bericht') + (d.n ? ': ' + (d.d || 0) + ' von ' + d.n + ' Punkten ausgefüllt' : ''));
  {
    const f = docs.reduce((n, d) => n + (d.pics || 0), 0) + (one ? 0 : (t.box || []).length),
      m = docs.reduce((n, d) => n + (d.mess || 0), 0);
    if (f) J.push(f === 1 ? '1 Foto' : f + ' Fotos');
    if (m || docs.some(d => d.mu)) J.push('Messwerte');
  }
  if (!one && RK && RK.started(t)) J.push('Reisekosten');
  for (const id of E) J.push('Arbeitsnachweis ' + ZT.ein(id).name);
  if (uhr) J.push('Die laufende Stempeluhr wird beendet');
  const frage = ask(
    w + ' löschen?',
    `<p><b>${esc(nm)}</b></p>${J.length ? `<p>Das wird alles gelöscht:</p><ul class="lö">${J.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${!t.saved && docs.length ? '<p class="note">Noch nicht als Auftragsordner gespeichert.</p>' : ''}${tage ? `<label class="chk"><input type="checkbox" id="loeZ"><span>Auch die gestempelten Stunden löschen<span class="mut">Ohne Haken bleiben ${tage === 1 ? '1 Tag' : tage + ' Tage'} in deiner Monatsübersicht.</span></span></label>` : ''}`,
    [
      ...(!one && docs.length && !t.fertig ? [['archiv', 'Ins Archiv legen statt löschen', 'pri']] : []),
      ['nein', 'Nichts löschen', !one && docs.length && !t.fertig ? '' : 'pri'],
      ['alles', w + ' komplett löschen']
    ]
  );
  let mitZ = false;
  if ($('loeZ')) $('loeZ').onchange = e => (mitZ = e.target.checked);
  const v = await frage;
  if (KEY && v === 'archiv') {
    t.fertig = Date.now();
    saveW();
    const n = W_.list.find(x => !x.fertig);
    if (n) await openTrip(n.id);
    else await newTrip(true);
    return;
  }
  if (!KEY || v !== 'alles') return;
  await alsSchritt(async () => {
    if (one) await delDoc(docs[0].id);
    else await delTrip();
    if (!KEY) return;
    for (const id of E) mitZ ? ZT.entfernen(id) : ZT.archive(id);
    renderAll();
  });
  if (KEY) widerruf(w + ' gelöscht', () => schrittZurueck(), 0, true);
};
// Bei mehreren Anlagen wird jede einzeln freigegeben. Ändert sich danach etwas im Dokument, gilt die Freigabe nicht mehr.
// Jede gespeicherte Fassung bekommt eine Nummer; eine Änderung danach ist sichtbar
const fasse = d => {
    d.sv = d.h;
    const F = (d.fs = d.fs || []),
      l = F[F.length - 1];
    if (!l || l.h !== d.h) F.push({ v: (l ? l.v : 0) + 1, h: d.h, at: today() });
    if (F.length > 20) F.shift();
  },
  fassT = d => {
    const l = d.fs && d.fs[d.fs.length - 1];
    return !l ? '' : l.h === d.h ? 'Fassung ' + l.v + ' vom ' + isoDe(l.at) : 'geändert nach Fassung ' + l.v + ' vom ' + isoDe(l.at);
  };
const frei = d => !!d.ok && d.ok === d.h,
  viele = t => !!t && t.docs.length > 1,
  freiL = t => t.docs.filter(frei),
  docNm = d => {
    const e = d.eid && ZT && ZT.ein(d.eid);
    return (KN[d.kind] || 'Bericht') + (e ? ' ' + (ZT.src(e).anlage || e.nr || '') : '');
  };
function renderOut() {
  const t = trip();
  if (TE) TE.zeig();
  if (!t) return;
  setTimeout(() => KEY && W_ && renderOrd());
  $('secOut').hidden = !t.docs.length;
  $('outLeer').hidden = !!t.docs.length;
  const vi = viele(t),
    fr = vi ? freiL(t).length : 0,
    al = vi && fr === t.docs.length;
  // Die Freigabe gilt nur für den Stand, der geprüft wurde. Nach einer Änderung verschwindet der Haken
  $('okChk').checked = vi ? al : freiEins(t);
  $('okTxt').textContent = vi ? 'Alle Anlagen geprüft und freigegeben' : 'Ich habe alle Punkte geprüft und gebe das Formular frei.';
  $('teilW').hidden = !(vi && fr && !al);
  $('bTeil').textContent = 'Nur Freigegebene speichern (' + fr + ' von ' + t.docs.length + ')';
  $('bMake').disabled = vi ? !al : !canGo();
  $('bDoc').disabled = vi ? !t.docs.some(d => d.id === S.did && frei(d)) : !canGo();
  const an = d => (vi ? frei(d) : canGo()),
    go1 = canGo();
  $('outDocs').innerHTML =
    t.docs
      .map(d => {
        const e = d.eid && ZT.ein(d.eid),
          x = e && ZT.src(e),
          o = (d.n || 0) - (d.d || 0),
          be = d.kind === 'bereit',
          T = `<span><b>${esc(docNm(d))}${x && x.firma ? ', ' + esc(x.firma) : ''}</b><small>${vi ? (frei(d) ? (d.sv === d.h ? 'freigegeben und gespeichert' : 'freigegeben') : 'noch nicht freigegeben') : (d.d || 0) + ' von ' + (d.n || 0) + ' Punkten'}${fassT(d) ? '<br>' + esc(fassT(d)) : ''}</small></span>`,
          un = d.sg ? (d.sg === d.h ? 1 : 2) : 0;
        return `<li class="oc">${vi ? `<label class="frl"><input type="checkbox" data-fr="${esc(d.id)}"${frei(d) ? ' checked' : ''}>${T}</label>` : `<div class="frl">${T}</div>`}<div class="ob">${o > 0 ? `<button class="sm" data-o="${esc(d.id)}">${o === 1 ? '1 Punkt' : o + ' Punkte'} offen</button>` : ''}${d.tpl ? `<button class="sm" data-p="d,${esc(d.id)}">${be ? 'Formular' : d.kind === 'wartung' ? 'Checkliste' : 'Bericht'} ansehen</button>` : ''}${e && e.pdf && Object.keys(e.days).length ? `<button class="sm" data-p="z,${esc(d.eid)}">Zeiten ansehen</button>` : ''}${isForm(d.kind) && d.tpl ? `<button class="sm" data-k="${esc(d.id)}">${un === 1 ? 'Bericht unterschrieben' : un ? 'Neu unterschreiben' : 'Kunde unterschreibt'}</button>` : ''}</div>${un === 2 ? '<p class="mut">Der Bericht wurde nach der Unterschrift geändert.</p>' : ''}</li>`;
      })
      .join('') +
    (RK && tripEins(t).length
      ? `<li class="oc"><div class="frl"><span><b>Reisekosten</b><small>${RK.started(t) ? RK.state(t) : 'noch nicht angefangen'}</small></span></div><div class="ob">${
          RK.started(t)
            ? RK.keys(t)
                .map(([k, n]) => `<button class="sm" data-p="r,${esc(k)}">Ansehen${esc(n)}</button>`)
                .join('')
            : '<button class="sm" data-rk="1">Jetzt ausfüllen</button>'
        }</div></li>`
      : '');
  // Gesendet wird erst, wenn freigegeben ist. Das Datum erinnert daran, was schon raus ist
  const am = x => (x ? `<small>Zuletzt gesendet am ${new Date(x).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })}, ${new Date(x).toTimeString().slice(0, 5)} Uhr</small>` : '<small>Noch nicht gesendet</small>'),
    sl = (n, s, w) => `<li><span><b>${n}</b>${am(w)}</span><button class="send" data-s="${s}">Senden</button></li>`;
  $('outSend').innerHTML =
    t.docs
      .filter(d => d.tpl && an(d))
      .map(d => sl(esc(docNm(d)) + ', ' + (d.kind === 'bereit' ? 'Formular' : 'an den Kunden'), (d.kind === 'bereit' ? 'bereit' : 'kunde') + ',' + esc(d.id), d.se))
      .join('') + (go1 && RK && tripEins(t).length && RK.started(t) ? sl('Reisekosten, ans Büro', 'buero', t.rkSe) : '');
  // Frisch rechnen: Beim Stempeln ändert sich, was noch fehlt
  renderNoch();
  datZeig();
  renderSend();
}
// ---------- Bereitschaft als PDF auf dem Originalformular ----------
async function bereitPdf() {
  const L = await pdfLib(),
    b = await libGet('bereit_pdf');
  if (!b) {
    const { z, xml, rels } = await buildDocx();
    return docxToPdf(xml, z, rels);
  }
  const pdf = await L.PDFDocument.load(b),
    pg = pdf.getPages()[0],
    F = await pdf.embedFont(L.StandardFonts.Helvetica),
    H = pg.getHeight();
  pdf.setTitle(folderName());
  const art = S.points.find(p => p.lay === 'f'),
    k = art && A(art.id).check;
  if (k != null) {
    const y = H - [130, 153, 176, 199][k],
      x = 236.9;
    for (const [a, c] of [
      [
        [x + 1.5, y - 1.5],
        [x + 7.5, y - 7.5]
      ],
      [
        [x + 7.5, y - 1.5],
        [x + 1.5, y - 7.5]
      ]
    ])
      pg.drawLine({ start: { x: a[0], y: a[1] }, end: { x: c[0], y: c[1] }, thickness: 1.4 });
  }
  for (const [l, top] of [
    ['Name, Vorname', 222.5],
    ['Zeitraum', 316],
    ['1. Feiertag', 339.3],
    ['2. Feiertag', 362.6],
    ['3. Feiertag', 385.9],
    ['Heiligabend, Silvester', 409.2]
  ]) {
    const p = S.points.find(q => q.label === l),
      t =
        p &&
        pdfSafe(
          A(p.id)
            .text.trim()
            .replace(/\s*\n\s*/g, ', ')
        );
    if (!t) continue;
    let z = 10;
    while (z > 5 && F.widthOfTextAtSize(t, z) > 300) z -= 0.25;
    pg.drawText(t, { x: 235.8, y: H - top - 8, size: z, font: F });
  }
  return pdf.save();
}
