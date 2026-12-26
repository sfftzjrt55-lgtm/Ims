/* Service Tool 2.19 – Sicherung, Face ID, Passwort, Einstellungen, Sperre im Hintergrund, Updates */
// ---------- Sicherungskopie: die verschlüsselten Einträge unverändert in einer Datei ----------
const MAG = 'IMSBAK1\n';
function renderBakN() {
  if (PL) PL.note();
  renderVor();
  const b = $('bakNote'),
    t = W_ && W_.list.some(x => x.docs.length),
    tg = W_ && W_.bak ? Math.floor((Date.now() - W_.bak) / 864e5) : null,
    z = t && (tg == null || tg >= 14) && !(W_.bakX && Date.now() - W_.bakX < 7 * 864e5) && W_.list.some(x => x.saved);
  $('bakT').textContent =
    tg == null ? 'Noch keine Sicherung gemacht.' : 'Letzte Sicherung: ' + new Date(W_.bak).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  b.hidden = !z;
  b.innerHTML = z
    ? `<b>${tg == null ? 'Noch keine Sicherungskopie' : 'Letzte Sicherung vor ' + tg + ' Tagen'}</b><p class="mut" style="margin:4px 0 8px">Geht das Handy verloren, sind die Daten sonst weg.</p><div class="row"><button class="sm" data-b="1">Jetzt sichern</button><button class="sm ghost" data-b="0">Später</button></div>`
    : '';
}
$('bakNote').onclick = e => {
  const b = e.target.closest('[data-b]');
  if (!b) return;
  if (b.dataset.b === '1') {
    view('set');
    $('secBak').open = true;
    $('secBak').scrollIntoView();
  } else {
    W_.bakX = Date.now();
    saveW();
    renderBakN();
  }
};
async function bakBlob() {
  flushMeta();
  await saveQ;
  const keys = (await kkeys()).filter(k => k !== 'salt' && k !== 'fid' && k !== 'hol' && !/^syb?(:|$)/.test(k)),
    K = [],
    P = [];
  for (const k of keys) {
    const o = await kget(k);
    if (!o || !o.ct) continue;
    const c = new Uint8Array(o.ct);
    K.push([k, c.length, o.v || 1]);
    P.push(o.iv, new Blob([c]));
  }
  const kf = { v: 2, at: new Date().toISOString(), salt: [...(await kget('salt'))], k: K },
    pr = await encB('sicherung', await KR.hash(te.encode(JSON.stringify(kf)))),
    h = te.encode(JSON.stringify({ ...kf, p: { iv: KR.b64(pr.iv), ct: KR.b64(pr.ct) } })),
    n = new Uint8Array(4);
  new DataView(n.buffer).setUint32(0, h.length);
  return new Blob([MAG, n, h, ...P], { type: 'application/octet-stream' });
}
// Probe: Kopf lesen, Länge vergleichen und einen Eintrag aus der fertigen Datei wirklich entschlüsseln
async function bakProbe(b) {
  const a = new Uint8Array(await b.slice(0, MAG.length + 4).arrayBuffer()),
    n = new DataView(a.buffer).getUint32(MAG.length),
    off = MAG.length + 4 + n,
    kf = WA.json(new Uint8Array(await b.slice(MAG.length + 4, off).arrayBuffer()), { streng: true });
  if (off + kf.k.reduce((s, x) => s + 12 + x[1], 0) !== b.size) throw new IMSFehler('Die Sicherung ist unvollständig. Bitte noch einmal versuchen.');
  let p = off;
  for (const [k, l, v] of kf.k) {
    if (k === 'wsp') {
      const q = new Uint8Array(await b.slice(p, p + 12 + l).arrayBuffer());
      await decB(k, { iv: q.slice(0, 12), ct: q.slice(12), ...(v > 1 ? { v } : {}) });
      return;
    }
    p += 12 + l;
  }
}
$('bakS').onclick = async () => {
  const m = $('bakM');
  $('bakS').disabled = true;
  m.textContent = 'Sicherung wird erstellt …';
  try {
    const b = await bakBlob();
    await bakProbe(b);
    download('IMS Sicherung ' + today() + '.imsb', b);
    // Erst jetzt gilt die Sicherung als gemacht: Bricht sie vorher ab, erinnert die App weiter
    W_.bak = Date.now();
    merkLog('si', (b.size / 1048576).toFixed(1).replace('.', ',') + ' MB');
    m.textContent = 'Fertig, ' + (b.size / 1048576).toFixed(1).replace('.', ',') + ' MB. Zum Öffnen brauchst du dein jetziges Passwort.';
    renderBakN();
  } catch (e) {
    m.textContent = 'Fehler: ' + fehlerText(e);
  }
  $('bakS').disabled = false;
};
async function bakLoad(f) {
  const z = !!(await kget('salt'));
  let H, off;
  try {
    const a = new Uint8Array(await f.slice(0, MAG.length + 4).arrayBuffer());
    if (td.decode(a.slice(0, MAG.length)) !== MAG) throw 0;
    const n = new DataView(a.buffer).getUint32(MAG.length);
    if (n > 4e7) throw 0;
    off = MAG.length + 4 + n;
    H = WA.json(new Uint8Array(await f.slice(MAG.length + 4, off).arrayBuffer()), { streng: true });
    if (
      (H.v !== 1 && H.v !== 2) ||
      !Array.isArray(H.k) ||
      !Array.isArray(H.salt) ||
      H.salt.length !== 16 ||
      new Set(H.k.map(x => x[0])).size !== H.k.length ||
      H.k.some(
        x =>
          typeof x[0] !== 'string' ||
          !x[0] ||
          x[0].length > 600 ||
          !Number.isInteger(x[1]) ||
          x[1] < 16 ||
          x[0] === 'salt' ||
          x[0] === 'fid'
      ) ||
      off + H.k.reduce((s, x) => s + 12 + x[1], 0) !== f.size
    )
      throw 0;
  } catch (e) {
    full('Sicherung laden', '<p class="msg">Diese Datei ist keine vollständige Sicherung der App.</p>');
    return;
  }
  full(
    'Sicherung laden',
    `<p>Sicherung vom <b>${new Date(H.at).toLocaleString(IMSSprache.loc, { dateStyle: 'medium', timeStyle: 'short' })}</b>.</p>${z ? '<p class="note">Alles, was jetzt in der App ist, wird durch die Sicherung ersetzt.</p>' : ''}<label for="bkP">Passwort der Sicherung</label><input id="bkP" type="password" autocomplete="current-password"><div class="msg" id="bkM" role="status"></div>`,
    [
      ['Abbrechen', '', () => closeFull()],
      [
        z ? 'Ersetzen und laden' : 'Laden',
        'pri',
        async e => {
          const b = e.target,
            m = $('bkM');
          b.disabled = true;
          m.textContent = 'Prüfe …';
          try {
            const salt = new Uint8Array(H.salt),
              k = await derive($('bkP').value, salt),
              at = [];
            let o = off;
            for (const [n, l, v] of H.k) {
              at.push([n, o, l, H.v === 2 ? v : 1]);
              o += 12 + l;
            }
            const rd = async ([n, o, l, v]) => {
                const a = new Uint8Array(await f.slice(o, o + 12 + l).arrayBuffer());
                return { ...(v === 2 ? { v: 2 } : {}), iv: a.slice(0, 12), ct: a.slice(12).buffer };
              },
              mt0 = at.find(x => x[0] === 'meta');
            if (!mt0) throw new IMSFehler('Die Sicherung ist unvollständig. Es wurde nichts verändert.');
            let mb;
            try {
              mb = await decB('meta', await rd(mt0), k, true);
            } catch (q) {
              throw new IMSFehler('Das Passwort passt nicht zu dieser Sicherung.');
            }
            if (H.v === 2) {
              const { p, ...kf } = H,
                s = KR.hex(await KR.hash(te.encode(JSON.stringify(kf))));
              let q = '';
              try {
                q = KR.hex(await decB('sicherung', { v: 2, iv: KR.ub64(p.iv), ct: KR.ub64(p.ct) }, k, false));
              } catch (x) {}
              if (q !== s) throw new IMSFehler('Die Sicherung ist beschädigt. Es wurde nichts verändert.');
            }
            WA.form('meta', WA.json(mb));
            // erst alles prüfen, dann ersetzen: eine beschädigte Datei darf nichts löschen
            for (const x of at)
              try {
                const b = await decB(x[0], await rd(x), k, true);
                if (/^(wsp|zeit|lib)$|^doc:/.test(x[0])) WA.form(x[0], WA.json(b));
              } catch (q) {
                throw new IMSFehler('Die Sicherung ist beschädigt. Es wurde nichts verändert.');
              }
            m.textContent = 'Lade …';
            clearTimeout(mt);
            clearTimeout(altT);
            await saveQ;
            const L = [];
            for (const x of at) L.push([x[0], await rd(x)]);
            KEY = null;
            if (SY) {
              SY.lock();
              await SY.vergiss();
            }
            await kall([...L, ['salt', salt]], true);
            closeFull();
            showLock('Sicherung geladen. Entsperre mit dem Passwort der Sicherung.');
          } catch (q) {
            m.textContent = fehlerText(q);
            b.disabled = false;
          }
        }
      ]
    ]
  );
}
$('bakF').onchange = $('lockBakF').onchange = e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (f) bakLoad(f);
};

// ---------- Entsperren mit Face ID oder Fingerabdruck (Passkey mit PRF, das Passwort liegt nur verschlüsselt auf dem Gerät) ----------
const rnd = KR.zufall;
// Es darf immer nur eine Abfrage laufen. Die gespeicherten Angaben liegen schon bereit, damit die Abfrage direkt auf den Tipp folgt: das iPhone verlangt das
let fidRec = null,
  fidLauf = null,
  fidNr = 0,
  fidHin = 0;
const fidKey = async b => {
  const k = await KR.ausRoh(b);
  KR.leeren(new Uint8Array(b.buffer || b));
  return k;
};
async function fidGet(o) {
  const ab = new AbortController();
  if (fidLauf) {
    fidLauf.abort();
    fidLauf = null;
    await new Promise(r => setTimeout(r, 120));
  }
  fidLauf = ab;
  try {
    const c = await navigator.credentials.get({
        signal: ab.signal,
        publicKey: {
          challenge: rnd(32),
          allowCredentials: [{ type: 'public-key', id: o.id }],
          userVerification: 'required',
          timeout: 60000,
          extensions: { prf: { eval: { first: o.salt } } }
        }
      }),
      r = c.getClientExtensionResults().prf;
    if (!r || !r.results || !r.results.first) throw new IMSFehler('Dieses Gerät gibt den Schlüssel nicht frei.');
    return await fidKey(r.results.first);
  } finally {
    if (fidLauf === ab) fidLauf = null;
  }
}
async function fidShow() {
  let ok = false;
  try {
    ok = !!(
      window.PublicKeyCredential &&
      navigator.credentials &&
      (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
    );
  } catch (e) {}
  $('fidW').hidden = !ok;
  $('sFid').checked = !!(await kget('fid').catch(() => null));
  return ok;
}
async function fidLock(neu) {
  fidNr++;
  clearTimeout(fidHin);
  if (fidLauf) {
    fidLauf.abort();
    fidLauf = null;
  }
  fidRec = neu ? null : (await kget('fid').catch(() => null)) || null;
  const b = $('fidBtn');
  b.hidden = !fidRec;
  b.disabled = false;
  b.classList.toggle('pri', !!fidRec);
  $('lockBtn').classList.toggle('pri', !fidRec);
  return !!fidRec;
}
// Manchmal antwortet das iPhone auf die Abfrage gar nicht. Der Knopf bleibt deshalb immer benutzbar: ein neuer Tipp bricht die alte Abfrage ab und fragt neu
$('fidBtn').onclick = async () => {
  const er = $('lockErr'),
    o = fidRec,
    nr = ++fidNr;
  if (!o || KEY) return;
  er.textContent = '';
  const p = fidGet(o);
  let pw = '';
  clearTimeout(fidHin);
  fidHin = setTimeout(() => {
    if (nr === fidNr && fidLauf && !KEY)
      er.textContent =
        'Fragt dein Handy nicht nach? Tippe noch einmal. Hilft das nicht, schließe die App ganz und öffne sie neu, oder gib das Passwort ein.';
  }, 6000);
  try {
    const fk = await p;
    pw = td.decode(await KR.auf(fk, 'fid', o, true));
  } catch (e) {
    if (nr !== fidNr || KEY) return;
    clearTimeout(fidHin);
    er.textContent =
      e.name === 'NotAllowedError' || e.name === 'AbortError'
        ? 'Abgebrochen. Tippe noch einmal oder gib das Passwort ein.'
        : e.c === 'K-ECHT'
          ? 'Face ID passt nicht mehr zu deinem Passwort. Gib es ein und schalte Face ID unter „Mehr“ neu ein.'
          : 'Das hat nicht geklappt. Bitte gib das Passwort ein.';
  }
  if (nr !== fidNr) return;
  clearTimeout(fidHin);
  if (!pw || KEY || !document.body.classList.contains('locked')) return;
  fidOk = true;
  $('pw1').value = pw;
  $('lockForm').requestSubmit();
};
// Eine feste Kennung je Gerät: Neu einschalten ersetzt den alten Eintrag im Schlüsselbund, statt einen weiteren anzulegen
function fidUser() {
  let u = null;
  try {
    u = localStorage.getItem('ims-fid');
  } catch (e) {}
  if (!/^[0-9a-f]{32}$/.test(u || '')) {
    u = [...rnd(16)].map(x => x.toString(16).padStart(2, '0')).join('');
    try {
      localStorage.setItem('ims-fid', u);
    } catch (e) {}
  }
  return new Uint8Array(u.match(/../g).map(x => parseInt(x, 16)));
}
$('sFid').onchange = async e => {
  if (!e.target.checked) {
    await kdel('fid');
    $('secMsg').textContent = 'Entsperren mit Face ID ist aus.';
    return;
  }
  e.target.checked = false;
  let gut = '',
    o = null;
  full(
    'Face ID einschalten',
    '<p>Gib zur Bestätigung dein App-Passwort ein. Danach fragt dein Handy nach Face ID oder Fingerabdruck.</p><label for="fdP">Passwort</label><input id="fdP" type="password" autocomplete="current-password"><div class="msg" id="fdM" role="status"></div>',
    [
      ['Abbrechen', '', () => closeFull()],
      [
        'Einschalten',
        'pri',
        async q => {
          const m = $('fdM'),
            pw = $('fdP').value,
            b = q.target;
          b.disabled = true;
          m.textContent = 'Bitte warten …';
          try {
            if (gut !== pw) {
              o = null;
              const k = await derive(pw, await kget('salt'));
              try {
                await decB('meta', await kget('meta'), k);
              } catch (x) {
                throw new IMSFehler('Falsches Passwort.');
              }
              gut = pw;
            }
            let fk = null;
            if (!o) {
              const salt = rnd(32),
                c = await navigator.credentials.create({
                  publicKey: {
                    challenge: rnd(32),
                    rp: { name: 'Service Tool' },
                    user: { id: fidUser(), name: 'Service Tool', displayName: 'Service Tool' },
                    pubKeyCredParams: [
                      { type: 'public-key', alg: -7 },
                      { type: 'public-key', alg: -257 }
                    ],
                    authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
                    timeout: 60000,
                    extensions: { prf: { eval: { first: salt } } }
                  }
                }),
                x = c.getClientExtensionResults().prf;
              if (!x || !(x.enabled || x.results))
                throw new IMSFehler('Dein Handy unterstützt das für diese Verschlüsselung nicht. Es bleibt beim Passwort.');
              o = { id: new Uint8Array(c.rawId), salt };
              if (x.results && x.results.first) fk = await fidKey(x.results.first);
            }
            if (!fk) fk = await fidGet(o);
            await kput('fid', { ...o, ...(await KR.zu(fk, 'fid', te.encode(pw))) });
            closeFull();
            $('secMsg').textContent = 'Entsperren mit Face ID ist an.';
            fidShow();
          } catch (x) {
            m.textContent =
              x.name === 'NotAllowedError'
                ? gut
                  ? 'Noch nicht bestätigt. Tippe noch einmal auf „Einschalten“.'
                  : 'Abgebrochen.'
                : fehlerText(x);
            b.disabled = false;
          }
        }
      ]
    ]
  );
};
fidShow();
// ---------- Einstellungen ----------
$('sSpeak').onchange = e => {
  S.set.speak = e.target.checked;
  saveMeta();
};
$('sNorm').onchange = e => {
  S.set.norm = e.target.checked;
  saveMeta();
};
for (const b of $('sprSeg').children) b.setAttribute('aria-pressed', b.dataset.spr === IMSSprache.l);
$('sprSeg').onclick = async e => {
  const b = e.target.closest('[data-spr]');
  if (!b || b.dataset.spr === IMSSprache.l) return;
  if (
    (await ask(
      'Sprache wechseln?',
      '<p>Die App startet dafür neu und fragt noch einmal nach deinem Passwort. Deine Daten bleiben erhalten.</p>',
      [
        ['ja', 'Wechseln', 'pri'],
        ['nein', 'Abbrechen']
      ]
    )) !== 'ja' ||
    !KEY
  )
    return;
  flushMeta();
  await saveQ;
  if (!sprSetz(b.dataset.spr)) $('secMsg').textContent = 'Die Sprache konnte auf diesem Gerät nicht gespeichert werden.';
};
$('sSatz').onchange = e => {
  S.set.satz = e.target.checked;
  saveMeta();
  szZeig(0);
};
$('sKorr').onchange = e => {
  S.set.korr = e.target.checked;
  kLast = null;
  saveMeta();
  renderKorr();
  loadKorr();
};
$('bOwn').onclick = () => wortDb();
$('sRec').onchange = e => {
  S.set.rec = e.target.checked;
  if (!e.target.checked) stopRec();
  saveMeta();
  renderStep();
};
// Sperr-Zeiten: Leerlauf stufenlos, dazu der feste Deckel nach der Anmeldung
const zeitTxt = m => (m === 0 ? 'aus' : m % 60 === 0 ? m / 60 + (m === 60 ? ' Stunde' : ' Stunden') : m + ' Minuten');
function sperrZeige() {
  $('sLeerV').textContent = sperrMin() + (sperrMin() === 1 ? ' Minute' : ' Minuten');
  $('sDeckelV').textContent = zeitTxt(deckelMin());
}
$('sLeer').oninput = e => {
  S.set.leer = +e.target.value;
  sperrZeige();
};
$('sLeer').onchange = () => {
  saveMeta();
  poke();
};
$('sDeckel').oninput = e => {
  S.set.deckel = +e.target.value;
  sperrZeige();
};
$('sDeckel').onchange = () => saveMeta();
$('bPw').onclick = () => {
  $('pwBox').innerHTML =
    `<div class="card" style="margin-top:10px"><label for="np0">Jetziges Passwort</label><input id="np0" type="password" autocomplete="current-password"><label for="np1" style="margin-top:8px">Neues Passwort</label><input id="np1" type="password" autocomplete="new-password"><label for="np2" style="margin-top:8px">Wiederholen</label><input id="np2" type="password" autocomplete="new-password"><button class="ghost sm" data-pwz="np0 np1 np2" aria-pressed="false" style="margin-top:8px">Passwort anzeigen</button><div class="row" style="margin-top:10px"><button class="pri" id="npOk">Ändern</button><button id="npNo">Abbrechen</button></div></div>`;
  $('npNo').onclick = () => ($('pwBox').innerHTML = '');
  $('npOk').onclick = async () => {
    const pw = $('np1').value,
      m = $('secMsg');
    const zuLeicht = IMSPasswort.pruefe(pw);
    if (zuLeicht) {
      m.textContent = zuLeicht;
      return;
    }
    if (pw !== $('np2').value) {
      m.textContent = 'Passwörter stimmen nicht überein.';
      return;
    }
    // Wer nur das offene Gerät in der Hand hat, soll niemanden aussperren können
    const b = $('npOk');
    b.disabled = true;
    m.textContent = 'Prüfe …';
    try {
      IMSPasswort.frei();
      const alt = await derive($('np0').value, await kget('salt'));
      try {
        await decB('meta', await kget('meta'), alt);
      } catch (x) {
        IMSPasswort.falsch();
        IMSPasswort.frei();
        throw new IMSFehler('Das jetzige Passwort ist falsch.');
      }
      IMSPasswort.richtig();
    } catch (x) {
      m.textContent = fehlerText(x);
      b.disabled = false;
      return;
    }
    if (!KEY) return;
    m.textContent = 'Verschlüssle neu …';
    await saveQ;
    if (umL) await umL;
    const s = KR.zufall(16),
      nk = await derive(pw, s);
    const keys = (await kkeys()).filter(k => k !== 'salt' && k !== 'fid');
    const L = [];
    for (const k of keys) L.push([k, await encB(k, await getB(k), nk)]);
    if (!keys.includes('fmt')) L.push(['fmt', await encB('fmt', te.encode('2'), nk)]);
    await kall([...L, ['salt', s]]);
    KEY = nk;
    ALTF = false;
    scWeg();
    $('pwBox').innerHTML = '';
    const f = await kget('fid');
    if (f) await kdel('fid');
    fidShow();
    m.textContent =
      'Passwort geändert.' + (f ? ' Face ID bitte neu einschalten.' : '') + ' Mach am besten gleich eine neue Sicherungskopie.';
  };
};
$('bWipe').onclick = () => {
  $('pwBox').innerHTML =
    '<div class="card" style="margin-top:10px"><b>Wirklich alles löschen?</b> Alle Aufträge, Vorlagen, Bilder, Messwerte, Belege und Arbeitszeiten werden von diesem Gerät entfernt. Die Weltkarte mit den gespeicherten Standorten kannst du behalten.<div class="row" style="margin-top:10px"><button class="pri" id="wKeep">Löschen, Weltkarte behalten</button><button id="wYes">Alles löschen, auch Weltkarte und Passwort</button><button id="wNo" class="ghost">Abbrechen</button></div></div>';
  $('wNo').onclick = () => ($('pwBox').innerHTML = '');
  // Nur die Anlagen mit Standort und ihre Besuche bleiben, verschlüsselt mit dem bisherigen Passwort
  $('wKeep').onclick = async () => {
    clearTimeout(mt);
    clearTimeout(altT);
    akSync();
    await saveQ;
    const ak = {};
    for (const [k, a] of Object.entries(W_.ak || {}))
      if (akPos(a)) {
        const { kunde, projekt, anlage, typ, ort, land, cc, pos, gps, man, kal, notiz } = a;
        ak[k] = {
          kunde,
          projekt,
          anlage,
          typ,
          ort,
          land,
          cc,
          pos,
          gps,
          man,
          kal,
          notiz,
          b: a.b.map(({ e, nr, von, bis, art }) => ({ e, nr, von, bis, art }))
        };
      }
    const t = mkTrip(),
      E = async (k, o) => [k, await encB(k, te.encode(JSON.stringify(o)))],
      L = [
        ['salt', await kget('salt')],
        ['fmt', await encB('fmt', te.encode('2'))],
        await E('meta', fresh()),
        await E('wsp', { v: 1, act: t.id, list: [t], anl: {}, ak, ...(W_.geo ? { geo: 1 } : {}) })
      ];
    await kall(L, true);
    ALTF = false;
    if (window.IMSWhisper) await IMSWhisper.wipe();
    const n = Object.keys(ak).length;
    showLock('Gelöscht. ' + (n === 1 ? '1 Anlage bleibt' : n + ' Anlagen bleiben') + ' auf der Weltkarte. Dein Passwort gilt weiter.');
  };
  $('wYes').onclick = async () => {
    clearTimeout(mt);
    await saveQ;
    if (SY) await SY.vergiss();
    await kclear();
    try {
      localStorage.removeItem('ims-logo');
    } catch (e) {}
    try {
      indexedDB.deleteDatabase('ims-ordner');
    } catch (e) {}
    if (window.IMSWhisper) await IMSWhisper.wipe();
    showLock('Alles gelöscht.');
  };
};

function renderAll() {
  anzeige();
  if (WH) {
    $('sWh').checked = !!S.set.wh;
    $('sWhSmall').checked = !!S.set.whSmall;
  }
  $('sNorm').checked = S.set.norm !== false;
  $('sKorr').checked = S.set.korr !== false;
  $('sSatz').checked = S.set.satz !== false;
  wortKnopf();
  $('sSpeak').checked = S.set.speak;
  $('sRec').checked = S.set.rec;
  $('sLeer').value = sperrMin();
  $('sDeckel').value = deckelMin();
  sperrZeige();
  if (!W_) return;
  syncDoc();
  renderTrip();
  renderStep();
  renderList();
  renderJob();
  if (ZT) ZT.render();
  if (RK) RK.render();
  renderOut();
  renderLib();
  renderMe();
  renderBau();
  renderHol();
  renderPm();
  if (document.body.dataset.view === 'akte' && !akK) akShow();
  schedPrev();
}
if (window.speechSynthesis) speechSynthesis.onvoiceschanged = () => {};
// Sperre, wenn die App länger als 2 Minuten im Hintergrund war
// Zwei Auslöser zugleich sperren nur einmal, und nie den Zugang, der danach schon wieder offen ist
function appSperre(t) {
  const k = KEY;
  if (k)
    saveQ
      .catch(() => {})
      .then(() => {
        if (KEY === k) showLock(t);
      });
}
// Vorschaubild beim App-Wechsel: zudecken, die App bleibt offen. Zurück ist sie sofort wieder da
const decke = z => document.documentElement.classList.toggle('zu', !!z && !!KEY);
addEventListener('pagehide', () => decke(true));
for (const x of ['pageshow', 'focus', 'pointerdown'])
  addEventListener(
    x,
    () => {
      if (!document.hidden) decke(false);
    },
    true
  );
addEventListener('ims-zugross', e =>
  ask('Datei zu groß', `<p>„${esc(e.detail.n)}“ ist größer als ${e.detail.m} MB und wurde nicht geladen.</p>`, [
    ['ok', 'Verstanden', 'pri']
  ])
);
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    decke(true);
    hiddenAt = Date.now();
    try {
      speechSynthesis.cancel();
    } catch (e) {}
    stopRec();
    if (KEY) {
      clearTimeout(mt);
      const snap = snapS();
      queue(() => putJ('meta', snap));
    }
  } else {
    decke(false);
    const lang = hiddenAt && Date.now() - hiddenAt > 120000;
    hiddenAt = 0;
    if (KEY && lang) appSperre('Gesperrt, weil die App im Hintergrund war.');
  }
});
// Offline-Betrieb und Updates
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker
    .register('sw.js', { scope: './' })
    .then(reg => {
      const offer = w => {
        const b = $('updBar');
        b.hidden = false;
        $('updGo').onclick = () => {
          clearTimeout(mt);
          const snap = KEY ? snapS() : null;
          (snap ? queue(() => putJ('meta', snap)) : Promise.resolve())
            .then(() => saveQ)
            .then(() => {
              window.__updReq = true;
              w.postMessage('skip');
            });
        };
      };
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        w &&
          w.addEventListener('statechange', () => {
            if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w);
          });
      });
      setInterval(() => reg.update().catch(() => {}), 6 * 3600 * 1000);
    })
    .catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (window.__updReq) {
      window.__updReq = false;
      location.reload();
    }
  });
}
try {
  navigator.storage && navigator.storage.persist && navigator.storage.persist();
} catch (e) {}
