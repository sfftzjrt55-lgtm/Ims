/* Service Tool 2.19 – Abgleich, Fenster, Messwerte-Seite, Anleitung, Fehlerbericht, Start */
// ---------- Abgleich zwischen Handy und Laptop (sync.js), nur wenn eingeschaltet ----------
const SYN = { zuletzt: '', busyT: 0 };
for (const x of ['input', 'keydown'])
  addEventListener(
    x,
    () => {
      SYN.busyT = Date.now();
    },
    true
  );
const synZeit = t => {
  const m = Math.round((Date.now() - t) / 6e4);
  return m < 1
    ? 'gerade eben'
    : m < 60
      ? 'vor ' + (m === 1 ? '1 Minute' : m + ' Minuten')
      : 'am ' + new Date(t).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ' Uhr';
};
function synZeig() {
  if (!SY) return;
  const s = SY.stand(),
    an = SY.verbunden(),
    b = $('syB');
  b.hidden = !an || (!LAP.matches && !/^(frage|fehler)$/.test(s.s));
  b.className = 'iconbtn sy-' + s.s;
  const T =
    { lauf: s.t || 'Gleiche ab …', ok: s.t || 'Abgeglichen ' + (s.last ? synZeit(s.last) : ''), offline: s.t, frage: s.t, fehler: s.t }[
      s.s
    ] || '';
  b.title = T;
  b.setAttribute('aria-label', 'Abgleich: ' + T);
  if (!KEY) return;
  $('syBox').innerHTML = !SY.an()
    ? '<p class="note">Der Abgleich ist vorbereitet, aber noch nicht mit einer Dropbox-App verknüpft.</p>'
    : an
      ? `<p class="syS sy-${s.s}" role="status"><i></i><span><b>${esc(T)}</b><small>${esc(['Dropbox', s.mail].filter(Boolean).join(', '))}${s.offen ? ' · ' + (s.offen === 1 ? '1 Änderung wird' : s.offen + ' Änderungen werden') + ' noch gesendet' : ''}</small></span></p><div class="row">${s.s === 'frage' ? '<button data-sy="frage" class="pri">Widersprüche ansehen</button>' : '<button data-sy="jetzt">Jetzt abgleichen</button>'}<button data-sy="aus" class="ghost">Trennen</button></div><p class="mut">Am iPhone gleicht die App nur ab, solange sie offen ist.</p>`
      : `${s.t ? `<p class="note">${esc(s.t)}</p>` : ''}<p class="mut">Fang am Handy an und mach am Laptop weiter. Alles wird auf dem Gerät verschlüsselt, bevor es in dein Dropbox geht. Dropbox kann nichts davon lesen.</p><button data-sy="an" class="pri" style="width:100%">Mit Dropbox verbinden</button>`;
}
if (SY) {
  SY.attach({
    tx: ktx,
    kkeys,
    getB,
    getJ,
    putJ,
    enc: encB,
    key: () => KEY,
    zeig: synZeig,
    offen: () => 'doc:' + S.did,
    // Offenes Dokument unter seinem eigenen Namen ablegen, aber nur wenn sich etwas geändert hat
    async flush() {
      if (!KEY || SW || !W_) return;
      flushMeta();
      const o = snapS();
      delete o.set;
      const s = JSON.stringify(o);
      if (o.did && docIdx() && s !== SYN.zuletzt) {
        SYN.zuletzt = s;
        await queue(() => putJ('doc:' + o.did, o));
      }
      await saveQ;
    },
    stand: () => {
      const o = { ...S, set: 0, idx: 0 };
      return JSON.stringify([o, W_, ZT && ZT.roh(), altD]);
    },
    belegt: () =>
      pgLauf() ||
      !!SW ||
      scLauf ||
      !!SC.halt ||
      !$('vbK').hidden ||
      !!add ||
      sigOn ||
      !$('dlg').hidden ||
      !$('full').hidden ||
      !!(OR && OR.lauf) ||
      vLauf ||
      recWant ||
      !!rec ||
      !!(WH && WH.listening) ||
      Date.now() - SYN.busyT < 5000,
    dateiNeu(k) {
      const id = k.slice(k.indexOf(':') + 1);
      delete rowsCache[id];
      if (urls[id]) {
        URL.revokeObjectURL(urls[id]);
        delete urls[id];
      }
      AR.cov = {};
    },
    erstes(w, r, l) {
      w.list = w.list.filter(
        t =>
          t.docs.length ||
          Object.keys(t.rk || {}).length ||
          (t.box || []).length ||
          (t.sl || []).length ||
          (t.et || []).length ||
          (t.etd || []).length ||
          (r.list || []).some(x => x.id === t.id)
      );
      if (!w.list.some(t => t.id === w.act && t.docs.length)) w.act = r.act;
      return w;
    },
    // Neuen Stand in einem Zug speichern und neu anzeigen. Hat sich inzwischen etwas geändert, passiert nichts.
    async uebernehmen(S0, puts, K) {
      await saveQ;
      if (!KEY || SY_ZU || this.stand() !== S0 || this.belegt()) return false;
      SY_ZU = true;
      const did = S.did,
        ak = document.activeElement,
        fo = ak && ak.id === 'ans' ? [ak.selectionStart, S.points[S.idx] && S.points[S.idx].id] : null;
      try {
        await ktx(puts, []);
        if (!KEY) return true;
        clearTimeout(mt);
        clearTimeout(altT);
        const w = await getJ('wsp');
        let n = did && w.list.some(t => t.docs.some(d => d.id === did)) ? did : null;
        if (!n) {
          const t = w.list.find(t => t.id === w.act) || w.list[0];
          n = t && t.docs[0] ? t.docs[0].id : null;
        }
        const m = n ? await getJ('doc:' + n) : null;
        if (!KEY) return true;
        S = m
          ? {
              ...fresh(),
              ...m,
              set: S.set,
              did: n,
              idx: Math.min(n === did ? S.idx : m.idx || 0, Math.max(0, (m.points || []).length - 1))
            }
          : blankS();
        tplBytes = S.tplName ? await getB('dt:' + n) : null;
        altD = null;
        lastCur = '';
        SYN.zuletzt = '';
        for (const k in rowsCache) delete rowsCache[k];
        scWeg();
        await loadTrips();
        if (ZT) await ZT.unlock();
        await saveQ;
      } finally {
        SY_ZU = false;
      }
      if (!KEY) return true;
      flushMeta();
      AR.cov = {};
      wdbLaden();
      renderAll();
      neuZeig();
      if (fo && S.points[S.idx] && S.points[S.idx].id === fo[1]) {
        const e = $('ans');
        e.focus({ preventScroll: true });
        try {
          e.setSelectionRange(fo[0], fo[0]);
        } catch (x) {}
      }
      return true;
    },
    widerspruch: K => synFrage(K)
  });
}
// Beide Geräte haben dieselbe Stelle verschieden ausgefüllt
function synFrage(K) {
  if (!KEY || !K.length) return;
  const hier = SY.geraet(),
    W = K.map(() => ''),
    wert = (x, v) => {
      const p = x.p;
      if (v == null || v === '') return 'leer';
      if (p[2] === 'vals' || p[2] === 'check') {
        const q = ((x.L || {}).points || []).find(q => q.id === p[1]);
        if (p[2] === 'check')
          return q && q.opts ? (q.opts[v] || {}).label || String(v) : v === true ? 'Ja' : v === false ? 'Nein' : String(v);
        const g = v => (v == null ? 'leer' : q && q.virt ? (v ? 'Nein' : 'Ja') : OPT5[v] || String(v));
        return Array.isArray(v) ? v.map(g).join(', ') : g(v);
      }
      return /^\d{4}-\d\d-\d\d$/.test(v) ? v.split('-').reverse().join('.') : typeof v === 'object' ? JSON.stringify(v) : String(v);
    },
    name = x => {
      const p = x.p;
      if (x.k.startsWith('doc:')) {
        const id = x.k.slice(4),
          t = W_.list.find(t => t.docs.some(d => d.id === id)),
          d = t && t.docs.find(d => d.id === id),
          q = ((x.L || {}).points || []).find(q => q.id === p[1]),
          e = d && d.eid && ZT.ein(d.eid);
        return [
          [KN[d && d.kind] || 'Dokument', e ? ZT.src(e).firma : t && t.vor ? t.vor.n : ''].filter(Boolean).join(', '),
          (q ? q.label : 'Punkt') + (p[2] === 'vals' && q && q.rows ? ': ' + (q.rows[+p[3]] || '') : '')
        ];
      }
      if (x.k === 'zeit') {
        const e = (x.L.list || []).find(e => e.id === p[1]);
        return [
          'Zeiten' + (e ? ', ' + (ZT.src(e).firma || e.name || '') : ''),
          String(p[3]).slice(0, 10).split('-').reverse().join('.') +
            ', ' +
            ({ s: 'Start', k: 'Ankunft beim Kunden', x: 'Fertig beim Kunden', e: 'Ende', p: 'Pause in Minuten', n: 'Notiz' }[p[4]] || '')
        ];
      }
      if (p[0] === 'plan') {
        const q = (x.L.plan || []).find(q => q.id === p[1]);
        return [
          'Planung' + (q && q.n ? ', ' + q.n : ''),
          {
            n: 'Kunde oder Einsatz',
            v: 'Beginn',
            b: 'Ende',
            art: 'Art',
            anl: 'Anlagennummer',
            prj: 'Projektnummer',
            auf: 'Auftragsnummer',
            o: 'Ort'
          }[p[2]] || ''
        ];
      }
      return ['Reisekosten', 'Angabe zur Abrechnung'];
    };
  const zeig = () => {
    $('fuIn').innerHTML =
      `<p>Diese Stellen hast du auf beiden Geräten verschieden ausgefüllt. Was soll gelten?</p>` +
      K.map((x, i) => {
        const [a, b] = name(x),
          bt = (w, t, v) =>
            `<button data-i="${i}" data-w="${w}" aria-pressed="${W[i] === w}"><small>${esc(t)}</small><span>${esc(v)}</span></button>`,
          and = x.g === hier ? 'Anderes Gerät (' + x.g + ')' : x.g;
        return `<section class="card syK"><small class="mut">${esc(a)}</small><h3>${esc(b)}</h3><div>${bt('l', 'Dieses Gerät (' + hier + ')', wert(x, x.l))}${bt('r', and, wert(x, x.r))}</div>${x.k.startsWith('doc:') && x.p[2] === 'text' ? `<button class="sm ghost" data-i="${i}" data-w="b" aria-pressed="${W[i] === 'b'}">Beide Texte behalten</button>` : ''}</section>`;
      }).join('');
    const f = $('fuB').querySelector('.pri');
    if (f) f.disabled = W.some(w => !w);
  };
  full(K.length === 1 ? 'Ein Widerspruch' : K.length + ' Widersprüche', '', [
    [
      'Später',
      'ghost',
      () => {
        closeFull();
        synZeig();
      }
    ],
    [
      'Übernehmen',
      'pri',
      () => {
        closeFull();
        SY.waehle(K.map((x, i) => ({ ...x, w: W[i] })));
      }
    ]
  ]);
  $('fuIn').onclick = e => {
    const b = e.target.closest('[data-w]');
    if (b) {
      W[+b.dataset.i] = b.dataset.w;
      zeig();
    }
  };
  zeig();
}
// Einrichten: Anmeldung bei Dropbox, danach das Abgleich-Passwort
const synErlaubt = () => {
  const ok = $('syF').checked;
  $('syM').textContent = ok ? '' : 'Setz zuerst den Haken, dass deine Firma das erlaubt.';
  if (ok && !W_.dbok) {
    W_.dbok = today();
    saveW();
  }
  return ok;
};
async function synAn() {
  const alt = isIOS && (navigator.standalone || matchMedia('(display-mode: standalone)').matches);
  full(
    'Mit Dropbox verbinden',
    `<p>Die App bekommt nur einen eigenen Ordner in deinem Dropbox, an andere Dateien kommt sie nicht heran.</p><p class="note">Die Daten liegen danach verschlüsselt bei Dropbox, einem Anbieter aus den USA. Lesen kann er sie nicht, sieht aber Größe und Zeitpunkt.</p><label class="chk"><input type="checkbox" id="syF"><span>Meine Firma erlaubt das für Kunden- und Einsatzdaten<span class="mut">Ohne Erlaubnis nutze die Sicherungskopie, um Daten auf ein anderes Gerät zu bringen.</span></span></label><p class="mut">Mach vorher eine Sicherungskopie, wenn auf diesem Gerät schon Aufträge sind.</p><div id="syC"${alt ? '' : ' hidden'}><ol class="syO"><li>Tippe auf „Dropbox öffnen“ und erlaube den Zugriff.</li><li>Kopiere den Code, den Dropbox anzeigt.</li><li>Komm hierher zurück und füge ihn ein.</li></ol><button id="syO" style="width:100%">Dropbox öffnen</button><label for="syCo" style="margin-top:12px">Code von Dropbox</label><input id="syCo" autocomplete="off" autocapitalize="off" spellcheck="false"></div>${alt ? '' : '<button class="sm ghost" id="syH">Es klappt nicht? Mit Code verbinden</button>'}<div class="msg" id="syM" role="status"></div>`,
    [
      ['Abbrechen', '', () => closeFull()],
      [
        alt ? 'Weiter' : 'Bei Dropbox anmelden',
        'pri',
        async e => {
          const b = e.target;
          if (!synErlaubt()) return;
          if (!$('syC').hidden) {
            const c = $('syCo').value.trim();
            if (!c) {
              $('syM').textContent = 'Füge zuerst den Code ein.';
              return;
            }
            b.disabled = true;
            $('syM').textContent = 'Prüfe …';
            await synCode(c, b);
            return;
          }
          b.disabled = true;
          const u = await SY.start(false);
          flushMeta();
          await saveQ;
          location.href = u;
        }
      ]
    ]
  );
  let u = '';
  const vor = () => SY.start(true).then(x => (u = x));
  if (alt) vor();
  $('syO').onclick = () => {
    if (synErlaubt() && u) window.open(u, '_blank', 'noopener,noreferrer');
  };
  if (!alt)
    $('syH').onclick = async () => {
      await vor();
      $('syC').hidden = false;
      $('syH').hidden = true;
      $('fuB').querySelector('.pri').textContent = 'Weiter';
    };
}
async function synCode(c, b) {
  try {
    const a = await SY.einloesen(c);
    if (KEY) synPw(a);
  } catch (e) {
    if (!KEY) return;
    if (b) {
      b.disabled = false;
      $('syM').textContent = fehlerText(e);
    } else ask('Nicht verbunden', `<p>${esc(fehlerText(e))}</p>`, [['ok', 'Schließen', 'pri']]);
  }
}
function synPw(a) {
  const da = !!a.T;
  full(
    da ? 'Abgleich-Passwort eingeben' : 'Abgleich-Passwort festlegen',
    (da
      ? '<p>In deinem Dropbox liegen schon Daten der App. Gib das Abgleich-Passwort ein, das du auf dem ersten Gerät festgelegt hast.</p><p class="mut">Was auf diesem Gerät schon steht, bleibt erhalten und wird dazugelegt.</p>'
      : '<p>Damit werden deine Daten verschlüsselt, bevor sie in Dropbox landen. Du brauchst es nur, wenn du ein weiteres Gerät verbindest.</p><p class="note">Schreib es dir auf. Niemand kann es wiederherstellen.</p>') +
      `<label for="syP">Abgleich-Passwort${da ? '' : ' (mindestens 12 Zeichen)'}</label><input id="syP" type="password" autocomplete="off">${da ? '' : '<label for="syQ" style="margin-top:10px">Wiederholen</label><input id="syQ" type="password" autocomplete="off">'}<div class="msg" id="syM" role="status"></div>`,
    [
      ['Abbrechen', '', () => closeFull()],
      [
        'Abgleich starten',
        'pri',
        async e => {
          const b = e.target,
            m = $('syM'),
            p = $('syP').value;
          const zuLeicht = da ? '' : IMSPasswort.pruefe(p);
          if (zuLeicht) {
            m.textContent = zuLeicht;
            return;
          }
          if (!da && p !== $('syQ').value) {
            m.textContent = 'Die Passwörter stimmen nicht überein.';
            return;
          }
          b.disabled = true;
          m.textContent = 'Bitte warten …';
          try {
            await SY.verbinden(a, p);
            if (!KEY) return;
            closeFull();
            synZeig();
            view('set');
            $('secSy').open = true;
          } catch (x) {
            if (KEY) {
              m.textContent = fehlerText(x);
              b.disabled = false;
            }
          }
        }
      ]
    ]
  );
}
if (SY) {
  $('secSy').addEventListener('click', async e => {
    const b = e.target.closest('[data-sy]');
    if (!b) return;
    const v = b.dataset.sy;
    if (v === 'an') synAn();
    else if (v === 'jetzt') SY.runde();
    else if (v === 'frage') synFrage(SY.wart());
    else if (v === 'aus') {
      const q = await ask(
        'Abgleich trennen?',
        '<p>Auf diesem Gerät bleibt alles erhalten.</p><p class="mut">Du kannst auch die verschlüsselten Daten in Dropbox löschen. Dann endet der Abgleich auf allen Geräten.</p>',
        [
          ['nein', 'Verbunden bleiben', 'pri'],
          ['ja', 'Nur dieses Gerät trennen'],
          ['alles', 'Trennen und in Dropbox löschen']
        ]
      );
      if ((q !== 'ja' && q !== 'alles') || !KEY) return;
      try {
        if (!(await SY.trennen(q === 'alles')))
          await ask(
            'Getrennt, aber noch nicht widerrufen',
            '<p>Auf diesem Gerät ist der Abgleich aus und der Zugang gelöscht. Dropbox konnte ich das aber nicht mitteilen, wahrscheinlich fehlt Internet.</p><p>So entfernst du den Zugang selbst: dropbox.com öffnen, „Einstellungen“, „Verbundene Apps“, dort die App entfernen.</p>',
            [['ok', 'Verstanden', 'pri']]
          );
      } catch (x) {
        ask('Nicht getrennt', `<p>${esc(fehlerText(x))}</p>`, [['ok', 'Schließen', 'pri']]);
      }
      synZeig();
    }
  });
  $('syB').onclick = () => {
    if (SY.stand().s === 'frage') synFrage(SY.wart());
    else {
      view('set');
      $('secSy').open = true;
      $('secSy').scrollIntoView({ block: 'center' });
    }
  };
  LAP.addEventListener('change', () => KEY && synZeig());
  setInterval(() => {
    if (KEY && SY.verbunden() && document.visibilityState === 'visible') synZeig();
  }, 60000);
}
const synStart = () => {
  if (!SY) return;
  SYN.zuletzt = '';
  SY.unlock().then(() => {
    if (!KEY) return;
    synZeig();
    const c = SY.rueck();
    if (c) synCode(c);
  });
};
if (SY && SY.fremd()) {
  const c = SY.fremd();
  setTimeout(() => {
    $('lockErr').innerHTML =
      `Kopiere diesen Code und füge ihn in der App auf deinem Home-Bildschirm ein:<br><b style="user-select:all;word-break:break-all">${esc(c)}</b>`;
  }, 300);
}

// ---------- Nur ein Fenster darf die Daten bearbeiten ----------
let FEN = null;
const FK = 'BroadcastChannel' in window ? new BroadcastChannel('ims-fenster') : null;
if (FK)
  FK.onmessage = async e => {
    if (e.data !== 'frei' || !FEN) return;
    if (KEY) {
      try {
        flushMeta();
        if (!SW) await storeCur();
        await saveQ;
      } catch (x) {}
      showLock('Die App ist jetzt in einem anderen Fenster offen. Entsperre, um hier weiterzumachen.');
    }
    fenFrei();
  };
const fenFrei = () => {
  if (FEN) {
    FEN();
    FEN = null;
  }
};
async function fenHol() {
  if (FEN || !navigator.locks || !FK) return;
  const nimm = o =>
    new Promise(r =>
      navigator.locks
        .request('ims-fenster', o, l => {
          if (!l) {
            r(false);
            return;
          }
          return new Promise(f => {
            FEN = f;
            r(true);
          });
        })
        .catch(() => r(false))
    );
  if (await nimm({ ifAvailable: true })) return;
  FK.postMessage('frei');
  const c = new AbortController(),
    t = setTimeout(() => c.abort(), 4000);
  if (await nimm({ signal: c.signal })) {
    clearTimeout(t);
    return;
  }
  await nimm({ steal: true });
}

// ---------- Seite „Messwerte“ (mess.js rechnet, blech.js plant, messwerte.js zeigt) ----------
const MW = window.IMSMessUI;
const mwKopf = () => {
  const e = S.eid && ZT.ein(S.eid),
    x = e ? ZT.src(e) : {};
  return {
    x,
    kopf: [
      ['Kunde', x.firma],
      ['Anlage', x.anlage],
      ['Projekt', x.projekt],
      ['Auftrag', x.auftrag],
      ['Einsatz', x.einsatz],
      ['Anlagentyp', x.typ]
    ],
    titel: [x.firma, x.anlage && 'Anlage ' + x.anlage].filter(Boolean).join(', ')
  };
};
const TE = window.IMSTeile;
if (TE)
  TE.attach({
    trip,
    W: () => W_,
    S: () => S,
    A,
    saveW,
    saveMeta,
    renderAll,
    full,
    closeFull,
    ask,
    haken,
    weg: widerruf,
    download,
    safeName,
    heute: deT,
    mappe: B => PL.mappe(B),
    getB,
    putB,
    kdel,
    queue,
    text: decodeText,
    csv: parseCsv,
    xlsx: parseXlsx,
    zeilen: gRows,
    gitter: gSave,
    akte: id => {
      akSync();
      const e = ZT.ein(id);
      return e && (W_.ak || {})[akKey(ZT.src(e))];
    },
    anlagen: () => {
      const t = trip();
      return t
        ? tripEins(t).map(id => {
            const x = ZT.src(ZT.ein(id));
            return {
              id,
              n: x.anlage ? 'Anlage ' + x.anlage : x.firma || id,
              lang: [x.firma, x.anlage && 'Anlage ' + x.anlage, x.einsatz].filter(Boolean).join(', '),
              kurz: [x.projekt, x.anlage].filter(Boolean).join(' ')
            };
          })
        : [];
    }
  });
if (MW) {
  MW.attach({
    wach: an => wach(an),
    cacheWeg: id => {
      delete rowsCache[id];
    },
    S: () => S,
    A,
    W: () => W_,
    da: () => !!(KEY && W_),
    LAP,
    getJ,
    putJ,
    putB,
    kdel,
    queue,
    saveMeta,
    saveW,
    renderAll,
    ask,
    full,
    closeFull,
    download,
    haken,
    zeigePdf,
    safeName,
    pdfSafe,
    uid,
    getB,
    mich,
    sigPad,
    toJpeg,
    parseXlsx,
    parseCsv,
    decodeText,
    kopf: mwKopf,
    heute: deT,
    mappe: B => PL.mappe(B),
    anlage: () => {
      akSync();
      return akCur();
    },
    weg: widerruf,
    // Nach oben oder zu einer Karte rollen, ohne unter der Kopfzeile zu verschwinden
    oben: el => (el ? requestAnimationFrame(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' })) : rollZu(0)),
    pruefmittel: id => (id ? pmForm(id) : view('pm')),
    trend: trendHtml,
    signal: signalHtml,
    ver: () => APPV,
    alt: async () => {
      const o = await altLoad();
      return o.mess.length ? { mess: o.mess, d: o.d } : altHist();
    },
    folge: () => (W_ && W_.csvf) || undefined,
    folgeSetz: h => {
      if (JSON.stringify(W_.csvf) !== JSON.stringify(h)) {
        W_.csvf = h;
        saveW();
      }
    }
  });
}

// ---------- Anleitung: liegt als fertige Seite mit Bildern im Ordner „anleitung“, dazu als PDF ----------
const AN_SUM = {
    de: 'sha384-uQtZDmtHUBiIf/sskONHWSyNkzqLnQSDRaCoRHDuDgkZRfZRzXyYvp7ooeuWrG0h',
    en: 'sha384-OK68Gcq7T7LEdfSRrmfZMy/MGELa8c2nvUSEA9xqwEc3UwXzaHOKvKymUpcg7JwP'
  },
  AN_D = IMSSprache.en ? 'anleitung/en/' : 'anleitung/';
let anT = [],
  anL = null;
const anHol = () =>
  anL ||
  (anL = (async () => {
    try {
      const r = await fetch(AN_D + 'anleitung.html', { integrity: AN_SUM[IMSSprache.l] });
      if (!r.ok) throw 0;
      $('anB').innerHTML = await r.text();
      for (const h of $('anB').querySelectorAll('header')) h.setAttribute('role', 'presentation');
      for (const s of $('anB').querySelectorAll('.scroll')) s.tabIndex = 0;
      const h1 = $('anB').querySelector('.ah');
      if (h1) h1.setAttribute('aria-level', '2');
      anT = [...$('anB').querySelectorAll('article')].map(a => [a.id, a.querySelector('.ah').textContent]);
      if (IMSSprache.en) anVor();
      return true;
    } catch (e) {
      anL = null;
      $('anB').innerHTML =
        '<p class="note">' +
        TX('Die Anleitung konnte nicht geladen werden. Verbinde dich einmal mit dem Internet und öffne die Seite noch einmal.') +
        '</p>';
      return false;
    }
  })());
// Die englische Anleitung holt sw.js erst bei Bedarf in den Speicher: beim ersten Öffnen alle Bilder und die PDF nachladen
async function anVor() {
  if (!navigator.serviceWorker?.controller) return;
  for (const f of [...new Set([...$('anB').querySelectorAll('img')].map(i => i.getAttribute('src'))), AN_D + 'Anleitung.pdf'])
    try {
      await (await fetch(f)).arrayBuffer();
    } catch (e) {
      return;
    }
}
async function anZeig(i) {
  view('anl');
  if ((await anHol()) && i) {
    const e = $(i);
    if (e) e.scrollIntoView({ block: 'start' });
  }
}
$('anGo').onclick = () => view('anl');
$('anBack').onclick = () => view('set');
$('anB').onclick = e => {
  const k = e.target.closest('[data-a]'),
    b = e.target.closest('.ab');
  if (k) {
    const z = $(k.dataset.a);
    if (z) z.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else if (b) {
    const m = b.querySelector('img');
    full(m.alt, `<img class="anG" src="${esc(m.getAttribute('src'))}" alt="${esc(m.alt)}">`);
  }
};
$('anPdf').onclick = async e => {
  const b = e.currentTarget,
    m = $('anM');
  b.disabled = true;
  m.textContent = 'PDF wird geladen …';
  try {
    const r = await fetch(AN_D + 'Anleitung.pdf');
    if (!r.ok) throw 0;
    download('Service Tool Anleitung.pdf', new Blob([await r.arrayBuffer()], { type: 'application/pdf' }));
    m.textContent = '';
  } catch (x) {
    m.textContent = 'Die PDF konnte nicht geladen werden. Bitte mit Internet noch einmal versuchen.';
  }
  b.disabled = false;
};

// ---------- Fehlerbericht: nur technische Angaben, bleibt im Speicher bis zum Schließen ----------
const FEHL = [],
  fehl = (m, s) => {
    m = String(m || '')
      .replace(/[„"'»][^“"'«]*[“"'«]/g, '…')
      .replace(/\d{4,}/g, '…')
      .slice(0, 200);
    if (FEHL.length < 30 && !FEHL.some(x => x.m === m && x.s === s))
      FEHL.push({ t: new Date().toLocaleTimeString('de-DE'), v: document.body.dataset.view, m, s });
  };
addEventListener('error', e => fehl(e.message, (e.filename || '').split('/').pop() + ':' + e.lineno + ':' + e.colno));
addEventListener('unhandledrejection', e => {
  const r = e.reason || {};
  fehl(r.message || r, ((r.stack || '').match(/[\w-]+\.js:\d+:\d+/) || [''])[0]);
});
const APPV = 'Service Tool 2.40';
$('bFehl').onclick = () => {
  const t = [
    APPV,
    navigator.userAgent,
    'Bildschirm ' + innerWidth + ' x ' + innerHeight,
    ...(FEHL.length ? FEHL.map(x => `${x.t} Seite ${x.v}: ${x.m} (${x.s})`) : ['Kein Fehler seit dem Öffnen der App.'])
  ].join('\n');
  full(
    'Fehlerbericht',
    '<p>Nur technische Angaben, keine Texte, Namen oder Bilder aus deinen Aufträgen. Die App sendet nichts von selbst.</p><textarea id="feT" rows="10" readonly aria-label="Fehlerbericht"></textarea>',
    [
      [
        'Kopieren',
        'pri',
        async () => {
          try {
            await navigator.clipboard.writeText(t);
            haken('Kopiert');
          } catch (e) {
            $('feT').select();
          }
        }
      ]
    ]
  );
  $('feT').value = t;
};

// ---------- Kleine Feinheiten: Kopfzeile beim Scrollen, Bestätigung, Wischen ----------
addEventListener('scroll', rollMerk, { passive: true, capture: true });
// Gelöschtes lässt sich einige Sekunden lang zurückholen
let wegT = 0;
function widerruf(t, fn, kn, ganz) {
  const b = $('wegP');
  clearTimeout(wegT);
  b.hidden = true;
  if (!fn) return haken(t);
  b.firstElementChild.textContent = t;
  b.lastElementChild.textContent = kn || 'Rückgängig';
  b.lastElementChild.onclick = async () => {
    b.hidden = true;
    if (!KEY) return;
    if (ganz) return fn();
    await fn();
    await saveQ;
    SC.wr = true;
    SC.dirty = true;
    scNimm();
  };
  b.hidden = false;
  wegT = setTimeout(() => (b.hidden = true), 7000);
}
let okT = 0;
function haken(t) {
  const b = $('okP');
  b.lastElementChild.textContent = t || 'Gespeichert';
  b.classList.remove('an');
  void b.offsetWidth;
  b.classList.add('an');
  clearTimeout(okT);
  okT = setTimeout(() => b.classList.remove('an'), 1700);
}
let svT = 0,
  svW = 0;
$('secStep').addEventListener('input', () => {
  clearTimeout(svW);
  $('svOk').classList.remove('an');
  svW = setTimeout(async () => {
    if (!KEY) return;
    flushMeta();
    await saveQ;
    if (saveErr && Date.now() - saveErr < 3000) return;
    $('svOk').classList.add('an');
    clearTimeout(svT);
    svT = setTimeout(() => $('svOk').classList.remove('an'), 1500);
  }, 900);
});

if (PL)
  PL.attach({
    bereit: () => renderBereit(),
    widerruf: (t, fn) => widerruf(t, fn),
    W: () => KEY && W_,
    LAP,
    saveW,
    ask,
    full,
    closeFull,
    download,
    view,
    belegt: () => !$('dlg').hidden || !$('full').hidden,
    name: () => mich().voll || '',
    neu: () => {
      lapKopf();
      renderVor();
    },
    frueher: p => {
      const f = frueher(p);
      return (
        f && {
          art: f.art,
          q: !!f.q,
          L: f.L.slice(0, 6).map(x => ({ key: x.key, n: x.n, o: x.o, anl: x.anl, prj: x.prj || '', land: x.land, t: vZuletzt(x) }))
        }
      );
    },
    archiv: k => {
      arGeh();
      arAuf(k);
    },
    vorb: id => {
      const p = PL.liste().find(p => p.id === id);
      if (p) {
        closeFull();
        vorbereiten(p);
      }
    },
    vbar: p => !!VART[p.art] && !vFertig(p)
  });
if (ZT)
  ZT.attach({
    eingang: f => eingang(f),
    schmutz: () => schmutz(),
    gesp: () => istZu(),
    widerruf: (t, fn) => widerruf(t, fn),
    azh: () => azS(),
    geplant: () => ((W_ && W_.plan) || []).filter(p => !p.k).map(p => [p.v, p.b]),
    getJ,
    putJ,
    getB,
    putB,
    kdel,
    queue,
    S: () => S,
    A,
    saveMeta,
    renderAll,
    download,
    downloadAll,
    safeName,
    loadTpl,
    view,
    assign,
    vorLaden,
    frage,
    akSync: () => akSync(),
    askOld,
    ask,
    full,
    closeFull,
    sigPad,
    zeigePdf,
    ankunft: id => ankunft(id),
    merk: (a, n) => merkLog(a, n, trip() && trip().id),
    nachKunde: id => nachKunde(id),
    heute: o => heute(o),
    belegt: () => !$('dlg').hidden || !$('full').hidden,
    neben: () => (trip() ? tripEins(trip()) : []),
    tripEins: () => (trip() ? tripEins(trip()) : []),
    loadPack,
    mich
  });
if (RK)
  RK.attach({
    ask,
    full: (...a) => full(...a),
    closeFull: () => closeFull(),
    widerruf: (t, fn) => widerruf(t, fn),
    getB,
    putB,
    kdel,
    queue,
    trip,
    tripEins,
    saveW: () => {
      saveW();
      renderOut();
      rkVor();
    },
    saved: () => saveQ,
    lib: libGet,
    profil: mich,
    mem: () => W_.rkm || (W_.rkm = {}),
    download,
    safeName,
    toJpeg,
    uid,
    pdfSafe,
    view,
    KN,
    isIOS,
    zipTime
  });
showLock();
