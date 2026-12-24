/* IMS IBN & Bericht 2.19 – Sperre: abschließen, alles Sichtbare leeren, entsperren */
// ---------- Sperre ----------
// Wahr, wenn das Passwort gerade von Face ID kommt
let fidOk = false;
async function showLock(msg) {
  // In eine fremde Seite eingebettet: gesperrt bleiben und nichts anbieten, worauf jemand getäuscht tippen könnte
  if (WA.fremd) {
    document.body.classList.add('locked');
    $('lockForm').textContent = 'Diese App läuft aus Sicherheitsgründen nicht innerhalb einer anderen Seite. Öffne sie direkt.';
    return;
  }
  KEY = null;
  herzStop();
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
  for (const i of ['nxCard', 'bakNote', 'altNote', 'boxCard', 'altCard', 'heuteCard', 'mehrA', 'side', 'doneBox', 'bauL', 'grpBar'])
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
  for (const b of document.querySelectorAll('[data-pwz="pw1 pw2"]')) if (b.getAttribute('aria-pressed') === 'true') b.click();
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
    // Face ID ist selbst begrenzt und darf auch während der Wartezeit
    if (salt && !fidOk) IMSPasswort.frei();
    if (!salt) {
      const zuLeicht = IMSPasswort.pruefe(pw);
      if (zuLeicht) throw new IMSFehler(zuLeicht);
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
        IMSPasswort.falsch();
        IMSPasswort.frei();
        throw new IMSFehler('Falsches Passwort.');
      }
      IMSPasswort.richtig();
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
    herzStart();
    if (window.IMSWhisper) whRefresh();
    setTimeout(loadKorr, 1200);
    setTimeout(() => KEY && logoAus(), 2500);
    setTimeout(async () => {
      if (!KEY || !PL) return;
      await PL.erinnern();
      setTimeout(vorFrage, 300);
    }, 1800);
    ordLaden();
    holLaden();
    synStart();
    if (ALTF) setTimeout(umstellen, 3000);
  } catch (e) {
    err.textContent = fehlerText(e);
  }
  fidOk = false;
  $('lockBtn').disabled = false;
};
// Automatisch sperren: Leerlauf (einstellbar), ein fester Deckel nach der Anmeldung und sofort bei Ruhezustand oder Zeitsprung.
// Ein Herzschlag prüft die Zeit regelmäßig – so greift der Deckel auch bei ununterbrochener Arbeit und ein verschlafener Laptop sperrt beim Aufwachen.
let lastAct = 0,
  unlockAt = 0,
  lastTick = 0,
  herz = null;
const sperrMin = () => {
    const m = +(S.set && S.set.leer);
    return m >= 1 ? Math.min(m, 180) : 15;
  },
  deckelMin = () => {
    const m = +(S.set && S.set.deckel);
    return m === 0 ? 0 : m >= 15 ? Math.min(m, 600) : 60;
  };
function herzStart() {
  unlockAt = lastAct = lastTick = Date.now();
  clearInterval(herz);
  herz = setInterval(herzSchlag, 15000);
}
function herzStop() {
  clearInterval(herz);
  herz = null;
  unlockAt = 0;
}
function zuMit(t) {
  herzStop();
  saveMeta();
  appSperre(t);
}
function herzSchlag() {
  if (!KEY) return herzStop();
  const now = Date.now(),
    sprung = now - lastTick;
  lastTick = now;
  if (sprung > 90000 && !document.hidden) return zuMit('Gesperrt nach Ruhezustand oder Zeitsprung.');
  if (now - lastAct >= sperrMin() * 60000) return zuMit('Nach ' + sperrMin() + ' Minuten ohne Eingabe automatisch gesperrt.');
  const dk = deckelMin();
  if (dk && now - unlockAt >= dk * 60000) return zuMit('Automatisch gesperrt – die eingestellte Zeit nach der Anmeldung ist erreicht.');
}
function poke() {
  if (!KEY) return;
  lastAct = Date.now();
  if (!herz) {
    lastTick = Date.now();
    if (!unlockAt) unlockAt = Date.now();
    herz = setInterval(herzSchlag, 15000);
  }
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
