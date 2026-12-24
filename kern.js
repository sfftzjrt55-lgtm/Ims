/* IMS IBN & Bericht 2.18 – Grundlagen: verschlüsselter Speicher, Zustand, Sperre */
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const xe = s =>
  String(s ?? '')
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
const te = new TextEncoder(),
  td = new TextDecoder();
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const NS = {
  w: W,
  wp: 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing',
  a: 'http://schemas.openxmlformats.org/drawingml/2006/main',
  pic: 'http://schemas.openxmlformats.org/drawingml/2006/picture',
  r: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  w14: 'http://schemas.microsoft.com/office/word/2010/wordml'
};
const PH = /\{\{([^{}]{1,300})\}\}|«([^«»]{1,300})»|\[\[([^\[\]]{1,300})\]\]/g;
const pad = n => String(n).padStart(2, '0');
const today = () => {
  const d = new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
};

// ---------- verschlüsselter Speicher (IndexedDB) ----------
let _db;
function idb() {
  return (
    _db ||
    (_db = new Promise((res, rej) => {
      const r = indexedDB.open('formular-assistent', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }))
  );
}
async function tx(mode, fn) {
  const d = await idb();
  return new Promise((res, rej) => {
    const t = d.transaction('kv', mode);
    const r = fn(t.objectStore('kv'));
    t.oncomplete = () => res(r?.result);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  });
}
const kget = k => tx('readonly', s => s.get(k)),
  kput = async (k, v) => {
    await scDatei(k);
    if (SY) SY.mark(k);
    return tx('readwrite', s => s.put(v, k));
  },
  kdel = async k => {
    await scDatei(k, true);
    if (SY) SY.mark(k);
    return tx('readwrite', s => s.delete(k));
  },
  ktx = (L, W) =>
    tx('readwrite', s => {
      for (const [k, v] of L) s.put(v, k);
      for (const k of W) s.delete(k);
    }),
  kclear = () => tx('readwrite', s => s.clear()),
  kkeys = () => tx('readonly', s => s.getAllKeys()),
  kall = (L, leer) =>
    tx('readwrite', s => {
      if (leer) s.clear();
      for (const [k, v] of L) s.put(v, k);
    });
let KEY = null,
  lockT = null,
  SY_ZU = false;
const SY = window.IMSSync || null;
// Verschlüsselt wird nur in krypto.js. Jeder Eintrag ist an seinen Namen gebunden. ALTF: es gibt noch Einträge von vor 2.18
const KR = IMSKrypto,
  WA = IMSWache;
let ALTF = false;
const derive = (pw, salt) => KR.ableiten(pw, salt);
const encB = (k, b, key = KEY) => KR.zu(key, k, b),
  decB = (k, o, key = KEY, alt = ALTF) => KR.auf(key, k, o, alt);
const putB = async (k, b) => kput(k, await encB(k, b)),
  getB = async k => {
    const o = await kget(k);
    return o ? decB(k, o) : null;
  };
const putJ = async (k, o) => (SY_ZU && /^(meta|wsp|zeit|lib|doc:|al:)/.test(k) ? undefined : putB(k, te.encode(JSON.stringify(o)))),
  getJ = async k => {
    const b = await getB(k);
    return b ? WA.form(k, WA.json(b)) : null;
  };
// Umstellung auf das Format von 2.18: Eintrag für Eintrag, jederzeit unterbrechbar. Hat die App einen Eintrag inzwischen selbst neu geschrieben, bleibt ihrer
const tausch = (k, alt, neu) =>
  idb().then(
    d =>
      new Promise((res, rej) => {
        const t = d.transaction('kv', 'readwrite'),
          s = t.objectStore('kv'),
          r = s.get(k);
        r.onsuccess = () => {
          const o = r.result;
          if (o && o.v === undefined && o.iv && KR.hex(o.iv) === KR.hex(alt.iv)) s.put(neu, k);
        };
        t.oncomplete = () => res();
        t.onerror = t.onabort = () => rej(t.error);
      })
  );
let umL = null;
const umstellen = () =>
  umL ||
  (umL = (async () => {
    const key = KEY;
    if (!ALTF || !key) return;
    for (let runde = 0; runde < 5; runde++) {
      let n = 0;
      for (const k of await kkeys()) {
        if (KEY !== key) return;
        if (k === 'salt' || k === 'fid') continue;
        const o = await kget(k);
        if (!o || !o.ct || o.v !== undefined) continue;
        let b;
        try {
          b = await KR.auf(key, k, o, true);
        } catch (e) {
          continue;
        }
        await tausch(k, o, await KR.zu(key, k, b));
        KR.leeren(b);
        n++;
      }
      if (!n) break;
    }
    if (KEY !== key) return;
    const m = await KR.zu(key, 'fmt', te.encode('2'));
    if (KEY !== key) return;
    await tx('readwrite', s => s.put(m, 'fmt'));
    ALTF = false;
  })()
    .catch(() => {})
    .finally(() => {
      umL = null;
    }));
let saveQ = Promise.resolve();
let saveErr = 0;
const queue = fn =>
  (saveQ = saveQ.then(fn).catch(e => {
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
  set: { speak: true, rec: false, norm: true, korr: true, wh: false, whSmall: false, th: 'auto', gross: false },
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

// ---------- Sperre ----------
const PW_MIN = 12;
async function showLock(msg) {
  // In eine fremde Seite eingebettet: gesperrt bleiben und nichts anbieten, worauf jemand getäuscht tippen könnte
  if (WA.fremd) {
    document.body.classList.add('locked');
    $('lockForm').textContent = 'Diese App läuft aus Sicherheitsgründen nicht innerhalb einer anderen Seite. Öffne sie direkt.';
    return;
  }
  KEY = null;
  scWeg();
  vbZu();
  fenFrei();
  if (MW) MW.lock();
  if (SY) {
    SY.lock();
    $('syB').hidden = true;
    $('syBox').innerHTML = '';
  }
  kLast = null;
  xKey = '';
  KO.setOwn([]);
  KO.setExtra('');
  closeDlg(null);
  W_ = null;
  SW = null;
  add = null;
  slAt = null;
  slMsg = '';
  LIB = { items: {}, profil: null };
  pre = null;
  altD = null;
  akHide();
  for (const i of ['akL', 'akStat', 'kalCard', 'akM']) $(i).innerHTML = '';
  $('akS').value = '';
  closeFull();
  document.body.classList.remove('schreib', 'has');
  $('hT').textContent = 'IMS IBN & Bericht';
  $('tplLine').textContent = '';
  document.body.style.removeProperty('--an');
  for (const i of ['nxCard', 'bakNote', 'boxCard', 'altCard', 'heuteCard', 'mehrA', 'side', 'doneBox', 'bauL', 'grpBar'])
    $(i).innerHTML = '';
  $('bauT').value = '';
  sigOn = false;
  sigP = null;
  drawSig();
  for (const i of ['meV', 'meN', 'meP', 'meS']) $(i).value = '';
  $('meView').innerHTML = '';
  docEdit = false;
  placeStep();
  if (ZT) ZT.lock();
  if (RK) RK.lock();
  if (PL) PL.lock();
  ablLock();
  suZu();
  outN++;
  $('outPrev').innerHTML = '';
  for (const i of ['wocheCard', 'miniCard', 'zmCal']) $(i).innerHTML = '';
  stopRec();
  if (window.IMSWhisper) IMSWhisper.lock();
  try {
    speechSynthesis.cancel();
  } catch (e) {}
  S = fresh();
  tplBytes = null;
  for (const k in urls) {
    URL.revokeObjectURL(urls[k]);
    delete urls[k];
  }
  [
    'thumbs',
    'plist',
    'pwBox',
    'newBox',
    'cleanBox',
    'cleanHint',
    'docView',
    'docs',
    'addBox',
    'tripList',
    'libList',
    'mxBox',
    'outDocs',
    'korrBox'
  ].forEach(i => ($(i).innerHTML = ''));
  for (const k in rowsCache) delete rowsCache[k];
  for (const k in tplUrls) {
    if (tplUrls[k]) URL.revokeObjectURL(tplUrls[k]);
    delete tplUrls[k];
  }
  $('ans').value = '';
  $('tpl').value = '';
  document.body.classList.add('locked');
  let neu = true;
  try {
    neu = !(await kget('salt'));
  } catch (e) {}
  // Beim ersten Start zuerst die Sprache wählen
  {
    const w = neu && !IMSSprache.gewaehlt;
    $('sprW').hidden = !w;
    $('lockForm').classList.toggle('waehl', w);
    $('sprB').hidden = w;
    $('sprB').textContent = IMSSprache.en ? 'Auf Deutsch umstellen' : 'Switch to English';
    $('sprB').lang = IMSSprache.en ? 'de' : 'en';
  }
  logoZeigen();
  $('lockTitle').textContent = neu ? 'Passwort festlegen' : 'Gesperrt';
  $('lockText').textContent = neu
    ? 'Lege ein Passwort fest (mindestens 12 Zeichen, zum Beispiel drei Wörter). Damit wird alles auf diesem Gerät verschlüsselt. Ein vergessenes Passwort lässt sich nicht wiederherstellen.'
    : 'Gib dein Passwort ein, um deine Formulare zu entschlüsseln.';
  $('pw2wrap').hidden = !neu;
  $('lockBtn').textContent = neu ? 'Festlegen & starten' : 'Entsperren';
  $('lockBak').hidden = !neu;
  const fid = fidLock(neu);
  $('pw1').autocomplete = neu ? 'new-password' : 'current-password';
  $('pw1').value = '';
  $('pw2').value = '';
  $('lockErr').textContent = msg || '';
  if (!window.crypto?.subtle || !window.indexedDB)
    $('lockErr').textContent =
      'Dieser Browser bietet hier keine Verschlüsselung oder keinen Speicher. Bitte in Chrome, Edge, Firefox oder Safari öffnen.';
  // Mit Face ID bleibt das Passwortfeld in Ruhe. Sonst fragt das iPhone gleichzeitig nach dem gespeicherten Passwort
  fid.then(
    f =>
      f ||
      setTimeout(() => {
        if (!$('sprW').hidden || KEY) return;
        if (document.activeElement === document.body || document.activeElement === $('lockBtn')) $('pw1').focus();
      }, 50)
  );
}
// Sprache der App: gespeichert ohne Passwort, damit schon die Sperrseite stimmt. Nach dem Wechsel startet die App neu
function sprSetz(l) {
  if (!IMSSprache.setz(l)) return false;
  location.reload();
  return true;
}
$('sprW').onclick = e => {
  const b = e.target.closest('[data-spr]');
  if (!b) return;
  if (b.dataset.spr === IMSSprache.l) {
    if (!IMSSprache.setz(b.dataset.spr)) $('sprH').textContent = '';
    $('sprW').hidden = true;
    $('lockForm').classList.remove('waehl');
    $('sprB').hidden = false;
    $('pw1').focus();
  } else if (!sprSetz(b.dataset.spr))
    $('sprH').textContent = 'The language could not be saved on this device. Please allow website data in the browser.';
};
$('sprB').onclick = () => {
  if (!sprSetz(IMSSprache.en ? 'de' : 'en')) $('lockErr').textContent = 'Die Sprache konnte auf diesem Gerät nicht gespeichert werden.';
};
$('lockForm').onsubmit = async ev => {
  ev.preventDefault();
  if (WA.fremd) return;
  const pw = $('pw1').value,
    err = $('lockErr');
  if (!window.crypto?.subtle) return;
  // Auf langsamen Geräten: erst weiter, wenn alle Teile der App geladen sind
  if (document.readyState !== 'complete') {
    err.textContent = 'Bitte warten …';
    await new Promise(r => addEventListener('load', r, { once: true }));
  }
  $('lockBtn').disabled = true;
  fidNr++;
  clearTimeout(fidHin);
  if (fidLauf) {
    fidLauf.abort();
    fidLauf = null;
  }
  err.textContent = 'Bitte warten …';
  try {
    await fenHol();
    const salt = await kget('salt');
    if (!salt) {
      if (pw.length < PW_MIN) throw new IMSFehler('Mindestens ' + PW_MIN + ' Zeichen.');
      if (pw !== $('pw2').value) throw new IMSFehler('Passwörter stimmen nicht überein.');
      const s = KR.zufall(16);
      KEY = await derive(pw, s);
      ALTF = false;
      await kput('salt', s);
      await putB('fmt', te.encode('2'));
      await putJ('meta', S);
    } else {
      const k = await derive(pw, salt);
      let m;
      const o = await kget('meta'),
        fm = await kget('fmt');
      try {
        m = await decB('meta', o, k, true);
      } catch (e) {
        throw new IMSFehler('Falsches Passwort.');
      }
      // Marke vorhanden: ab jetzt gilt nur noch das neue Format
      if (fm) {
        await decB('fmt', fm, k, false);
        if (o.v === undefined) throw new IMSFehler('Der Speicher wurde verändert. Es wurde nichts übernommen. Lade deine Sicherung.');
      }
      ALTF = !fm;
      m = WA.form('meta', WA.json(m));
      KEY = k;
      S = {
        ...fresh(),
        ...m,
        set: { ...fresh().set, ...m.set },
        job: { ...fresh().job, ...m.job },
        extra: { ...fresh().extra, ...m.extra }
      };
      tplBytes = S.tplName ? await docBytes(S.did) : null;
    }
    await loadTrips();
    await hiUm();
    $('pw1').value = '';
    $('pw2').value = '';
    err.textContent = '';
    if (window.IMSWhisper) IMSWhisper.unlock({ getB, putB });
    if (ZT)
      try {
        await ZT.unlock();
      } catch (e) {
        ZT.lock();
        $('secMsg').textContent =
          'Die Arbeitszeiten konnten nicht gelesen werden. Der Bericht funktioniert weiter, gespeicherte Zeiten wurden nicht verändert.';
      }
    document.body.classList.remove('locked');
    renderAll();
    neuZeig();
    poke();
    if (window.IMSWhisper) whRefresh();
    setTimeout(loadKorr, 1200);
    setTimeout(() => KEY && logoAus(), 2500);
    setTimeout(async () => {
      if (!KEY || !PL) return;
      await PL.erinnern();
      setTimeout(vorFrage, 300);
    }, 1800);
    ordLaden();
    synStart();
    if (ALTF) setTimeout(umstellen, 3000);
  } catch (e) {
    err.textContent = fehlerText(e);
  }
  $('lockBtn').disabled = false;
};
function poke() {
  clearTimeout(lockT);
  if (KEY)
    lockT = setTimeout(() => {
      saveMeta();
      appSperre('Nach 15 Minuten ohne Eingabe automatisch gesperrt.');
    }, 15 * 60000);
}
for (const x of ['pointerdown', 'keydown']) addEventListener(x, poke, true);
$('bLock').onclick = () => {
  clearTimeout(mt);
  if (KEY) {
    const snap = snapS();
    queue(() => putJ('meta', snap));
  }
  saveQ.then(() => showLock());
};
