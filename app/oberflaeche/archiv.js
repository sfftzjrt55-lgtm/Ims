/* Service Tool 2.19 – Ablage in Ordner, Archiv, Vorbereitung aus der Planung */
// ---------- Ablage: Aufträge als Ordner ansehen (überall) und am Laptop automatisch in einen echten Ordner speichern ----------
// Der gewählte Ordner steht in einer eigenen kleinen Datenbank, was dort liegt in W_.abl (je Dokument) und W_.ablS (Jahres- und Monatsdateien).
const OR = { h: null, ok: false, lauf: false, msg: '' },
  ORD = 'showDirectoryPicker' in window,
  ALT = 'Frühere Fassungen';
// Einheitliche Statuszeile für längere Vorgänge, überall sichtbar
window.IMSStat = (() => {
  let t;
  const bar = () => document.getElementById('statBar'),
    txt = () => document.getElementById('statTxt');
  return {
    zeige(s) {
      clearTimeout(t);
      const b = bar();
      if (!b) return;
      txt().textContent = s;
      b.classList.add('lauf');
      b.hidden = false;
    },
    fertig(s) {
      const b = bar();
      if (!b) return;
      if (s) txt().textContent = s;
      b.classList.remove('lauf');
      clearTimeout(t);
      t = setTimeout(() => (b.hidden = true), 2800);
    },
    weg() {
      clearTimeout(t);
      const b = bar();
      if (b) b.hidden = true;
    }
  };
})();
const ordDb = (m, f) =>
  new Promise((r, j) => {
    const o = indexedDB.open('ims-ordner', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('k');
    o.onerror = () => j(o.error);
    o.onsuccess = () => {
      const d = o.result,
        t = d.transaction('k', m),
        q = f(t.objectStore('k'));
      t.oncomplete = () => {
        r(q.result);
        d.close();
      };
      t.onerror = () => {
        j(t.error);
        d.close();
      };
    };
  });
async function ordLaden() {
  if (!ORD) return;
  try {
    OR.h = (await ordDb('readonly', s => s.get('h'))) || null;
    OR.ok = !!OR.h && (await OR.h.queryPermission({ mode: 'readwrite' })) === 'granted';
  } catch (e) {
    OR.h = null;
  }
  if (!W_) return;
  abKopf();
  renderOrd();
  // Einmal am Tag die Übersichten und wöchentlich eine Sicherungskopie erneuern
  if (OR.ok && !W_.ablAus && W_.ablJ !== today())
    setTimeout(async () => {
      if (!KEY || !ordAn() || !OR.ok || OR.lauf) return;
      OR.lauf = true;
      try {
        if (ZT.alle().length || (PL && PL.liste().length)) await jahrAblegen(new Date().getFullYear());
        await bakAblegen();
        if (KEY) {
          W_.ablJ = today();
          saveW();
        }
      } catch (e) {
        OR.msg = 'Übersicht nicht erneuert: ' + fehlerText(e);
      } finally {
        OR.lauf = false;
        if (KEY) abKopf();
      }
    }, 6000);
}
const ordAn = () => !!(ORD && OR.h && W_);
async function ordRecht() {
  if (!OR.h) return false;
  try {
    OR.ok =
      (await OR.h.queryPermission({ mode: 'readwrite' })) === 'granted' ||
      (await OR.h.requestPermission({ mode: 'readwrite' })) === 'granted';
  } catch (e) {
    OR.ok = false;
  }
  return OR.ok;
}
async function ordWahl() {
  const v = await ask(
    'Ordner für die Ablage wählen',
    '<p>Wähle oder erstelle einen Hauptordner, zum Beispiel „IMS Einsätze“. Die Unterordner legt die App selbst an.</p><p class="note">Dateien in diesem Ordner sind nicht verschlüsselt. Jeder mit Zugang zum Laptop kann sie öffnen. Liegt der Ordner in OneDrive, landen sie auch dort.</p>',
    [
      ['ja', 'Ordner wählen', 'pri'],
      ['nein', 'Abbrechen']
    ]
  );
  if (v !== 'ja' || !KEY) return;
  try {
    const h = await window.showDirectoryPicker({ id: 'ims-ablage', mode: 'readwrite' }),
      gl = OR.h && (await OR.h.isSameEntry(h).catch(() => false));
    if (!KEY) return;
    OR.h = h;
    await ordDb('readwrite', s => s.put(h, 'h'));
    OR.ok = await ordRecht();
    if (!gl) {
      W_.abl = {};
      W_.ablS = {};
      saveW();
    }
    OR.msg = 'Ordner „' + h.name + '“ ist verbunden.';
  } catch (e) {
    if (e.name !== 'AbortError') OR.msg = 'Der Ordner konnte nicht verbunden werden: ' + fehlerText(e);
  }
  abKopf();
  renderAbl();
  renderOrd();
}
async function ordWeg() {
  const v = await ask('Ordner trennen?', '<p>Die App speichert dann wieder als ZIP. Die Dateien im Ordner bleiben liegen.</p>', [
    ['nein', 'Verbunden lassen', 'pri'],
    ['ja', 'Trennen']
  ]);
  if (v !== 'ja' || !KEY) return;
  OR.h = null;
  OR.ok = false;
  await ordDb('readwrite', s => s.delete('h'));
  OR.msg = '';
  abKopf();
  renderAbl();
  renderOrd();
}
const ordDir = async (p, neu) => {
  let d = OR.h;
  for (const n of p) d = await d.getDirectoryHandle(n, { create: !!neu });
  return d;
};
const ordDatei = async (p, n) => {
  try {
    return await (await (await ordDir(p)).getFileHandle(n)).getFile();
  } catch (e) {
    if (e.name === 'NotFoundError') return null;
    throw e;
  }
};
async function ordSchreib(p, n, data) {
  const b = data instanceof Blob ? data : new Blob([data]),
    fh = await (await ordDir(p, true)).getFileHandle(n, { create: true });
  try {
    const w = await fh.createWritable();
    await w.write(b);
    await w.close();
  } catch (e) {
    throw new IMSFehler(
      /NoModification|InvalidState|NotAllowed/.test(e.name)
        ? '„' + n + '“ ist gerade in einem anderen Programm geöffnet. Bitte schließen und noch einmal ablegen.'
        : n + ': ' + fehlerText(e)
    );
  }
  const f = await fh.getFile();
  if (f.size !== b.size) throw new IMSFehler('„' + n + '“ wurde nicht vollständig gespeichert.');
  return f.lastModified;
}
const gleich = async (f, data) => {
  const b = data instanceof Blob ? data : new Blob([data]);
  if (f.size !== b.size) return false;
  const [x, y] = await Promise.all([f.arrayBuffer(), b.arrayBuffer()]),
    p = new Uint8Array(x),
    q = new Uint8Array(y);
  for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) return false;
  return true;
};
// Jahr und Ordnernamen eines Dokuments
function abOrt(t, d) {
  const e = d.eid && ZT.ein(d.eid),
    x = e && ZT.src(e),
    k = e && Object.keys(e.days).sort()[0],
    j = k ? k.slice(0, 4) : String(new Date(t.saved || Date.now()).getFullYear());
  return {
    j,
    k: safeName((x && x.firma) || (e && e.name) || (d.kind === 'bereit' ? 'Bereitschaft' : 'Ohne Kunde')).slice(0, 60) || 'Ohne Kunde',
    a:
      safeName(
        [
          x && (x.einsatz || e.nr),
          x && x.anlage && 'Anlage ' + x.anlage,
          d.kind === 'bereit' ? d.name || 'Bereitschaft ' + (k || '') : KN[d.kind] || 'Bericht'
        ]
          .filter(Boolean)
          .join(' ')
      ) || 'Auftrag'
  };
}
function abPfad(t, d) {
  const r = (W_.abl || {})[d.id];
  if (r && r.p) return r.p;
  const o = abOrt(t, d),
    da = new Set(Object.values(W_.abl || {}).map(r => r.p.join('/').toLowerCase()));
  let a = o.a,
    i = 2;
  while (da.has([o.j, o.k, a].join('/').toLowerCase())) a = o.a + ' ' + i++;
  return [o.j, o.k, a];
}
// Fingerabdruck von Dokument, Zeiten und Standort: nur bei einem neuen Stand wird neu abgelegt
const abFp = o => {
  const s = JSON.stringify(o) || '';
  let a = 5381,
    b = 52711;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = ((a * 33) ^ c) | 0;
    b = ((b * 31) ^ c) | 0;
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
};
const abE = id => {
    const e = id && ZT.ein(id);
    return e ? [ZT.daysOf(e), e.fin, e.kd && e.kd.h, e.sc, ((W_.ak || {})[akKey(ZT.src(e))] || {}).gps] : 0;
  },
  abSt = d => abFp([d.h, abE(d.eid)]),
  abRk = t => abFp([t.rk, tripEins(t).map(abE)]);
const abFrei = (t, d) => (viele(t) ? frei(d) : !!(d.h && (d.fr === d.h || d.sv === d.h)));
// ids: Dokumente, die abgelegt werden. auto: nach der Freigabe, ohne Rückfrage bei unverändertem Stand
async function ablegen(t, ids, auto) {
  if (!ordAn() || OR.lauf || !t) return false;
  const sag = x => {
    OR.msg = x;
    abKopf();
    const m = $('outMsg');
    if (m && document.body.dataset.view === 'out') m.textContent = x;
    if (OR.lauf) IMSStat.zeige(x);
  };
  if (!(await ordRecht())) {
    sag('Der Browser hat den Zugriff auf den Ordner nicht erlaubt. Unter „Archiv“, „Ordner“ kannst du ihn wieder erlauben.');
    return false;
  }
  OR.lauf = true;
  abKopf();
  IMSStat.zeige('Wird abgelegt …');
  try {
    flushMeta();
    await saveQ;
    W_.abl = W_.abl || {};
    const A = [],
      docs = t.docs.filter(d => ids.includes(d.id));
    for (const d of docs) {
      const r = W_.abl[d.id];
      if (auto && r && r.h === abSt(d)) continue;
      sag('Lege ' + docNm(d) + ' ab …');
      histOn = t === trip();
      let p;
      try {
        p = await withDoc(d.id, () => (S.points.length ? plan() : null));
      } finally {
        histOn = false;
      }
      if (!p || !KEY) continue;
      if (p.fehl.length) {
        // Von selbst wird nie etwas Unvollständiges abgelegt
        if (auto) {
          sag('Nicht abgelegt: ' + p.fehl.map(x => x.n).join(', ') + ' fehlt.');
          return false;
        }
        const wie = await fehltFrage(p.fehl);
        if (!KEY) return false;
        if (wie !== true) {
          sag('Nicht abgelegt. Es fehlen noch Dateien.');
          return false;
        }
      }
      const P = abPfad(t, d),
        F = p.files.map(f => ({ p: f.dir ? [...P, ...f.dir.split('/')] : P, n: f.name, b: f.data }));
      if (d.eid) {
        const k = await koordDatei(d.eid);
        if (k) F.push({ p: P, n: k.name, b: k.data });
      }
      {
        const L = F.map(f => ({ dir: f.p.slice(P.length).join('/'), name: f.n, data: f.b })),
          I = await inhalt(p.n, L, fassNr(d));
        F.push({ p: P, n: I.name, b: I.data });
      }
      for (const x of p.dirs) await ordDir([...P, ...x.split('/')], true);
      A.push({ id: d.id, h: abSt(d), P, F });
    }
    // Reisekosten: bei einer Anlage in ihren Ordner, bei mehreren in einen eigenen
    if (
      RK &&
      RK.started(t) &&
      !RK.missing(t).length &&
      docs.length &&
      t.docs.every(d => docs.includes(d) || abFrei(t, d)) &&
      !(auto && (W_.abl['rk:' + t.id] || {}).h === abRk(t))
    ) {
      const R = await RK.files(t, null);
      if (R.length && KEY) {
        const ein = t.docs.length === 1,
          P =
            (W_.abl['rk:' + t.id] || {}).p ||
            (ein ? [...abPfad(t, t.docs[0]), 'Reisekosten'] : [abOrt(t, t.docs[0]).j, 'Reisekosten', tripName(t)]);
        A.push({ id: 'rk:' + t.id, h: abRk(t), P, F: R.map(f => ({ p: f.dir ? [...P, ...f.dir.split('/')] : P, n: f.name, b: f.data })) });
      }
    }
    if (!KEY) return false;
    const neu = [],
      anders = [],
      weg = [];
    let same = 0;
    for (const a of A) {
      a.m = {};
      const r = W_.abl[a.id] || {},
        alt = r.f || {},
        soll = new Set();
      for (const f of a.F) {
        f.k = [...f.p, f.n].join('/');
        soll.add(f.k);
        const da = await ordDatei(f.p, f.n);
        if (!da) neu.push([a, f]);
        else if ((r.h === a.h && alt[f.k] === da.lastModified) || (await gleich(da, f.b))) {
          same++;
          a.m[f.k] = da.lastModified;
        } else anders.push([a, f, da]);
      }
      for (const k in alt)
        if (!soll.has(k)) {
          const q = k.split('/'),
            n = q.pop(),
            da = await ordDatei(q, n);
          if (da) weg.push([a, { p: q, n, k }, da]);
        }
    }
    let wie = 'er';
    if (anders.length || weg.length) {
      const nm = L =>
        L.slice(0, 5)
          .map(x => `<li>${esc(x[1].n)}</li>`)
          .join('') + (L.length > 5 ? `<li>und ${L.length - 5} weitere</li>` : '');
      wie = await ask(
        'Dateien im Ordner ersetzen?',
        `<p>Im Ordner liegt schon eine frühere Fassung.</p>${anders.length ? `<p style="margin-bottom:0"><b>Neu geschrieben:</b></p><ul style="margin-top:4px">${nm(anders)}</ul>` : ''}${weg.length ? `<p style="margin-bottom:0"><b>Nicht mehr im Auftrag:</b></p><ul style="margin-top:4px">${nm(weg)}</ul>` : ''}`,
        [
          ['er', 'Ersetzen', 'pri'],
          ['alt', 'Ersetzen, frühere Fassung aufheben'],
          ['nein', 'Nichts ändern']
        ]
      );
      if ((wie !== 'er' && wie !== 'alt') || !KEY) {
        if (KEY) sag('Nicht abgelegt. Die Dateien im Ordner sind unverändert.');
        return false;
      }
    }
    const st = new Date(),
      z = st.toLocaleDateString('sv') + ' ' + pad(st.getHours()) + '.' + pad(st.getMinutes());
    for (const [a, f, da] of [...anders, ...weg]) {
      if (wie === 'alt') await ordSchreib([...a.P, ALT, z, ...f.p.slice(a.P.length)], f.n, da);
      if (!f.b) await (await ordDir(f.p)).removeEntry(f.n);
    }
    for (const [a, f] of [...neu, ...anders]) a.m[f.k] = await ordSchreib(f.p, f.n, f.b);
    if (!KEY) return false;
    const jetzt = Date.now();
    for (const a of A) {
      W_.abl[a.id] = { p: a.P, h: a.h, at: jetzt, f: a.m };
      const d = t.docs.find(d => d.id === a.id);
      if (d) fasse(d);
    }
    if (!t.docs.some(d => d.sv !== d.h)) {
      t.saved = jetzt;
      t.sz = aussen(t, true);
    }
    if (!auto) fertigSperren(t, ids);
    if (A.length) merkLog('ab', tripName(t), t.id);
    saveW();
    const J = new Set(docs.map(d => abPfad(t, d)[0]));
    for (const j of J) await jahrAblegen(+j);
    await bakAblegen();
    const n = neu.length + anders.length;
    sag(
      A.length
        ? `Abgelegt in „${OR.h.name}“: ${n ? n + (n === 1 ? ' Datei' : ' Dateien') + ' geschrieben' : 'alles unverändert'}${same && n ? ', ' + same + ' unverändert' : ''}.`
        : 'Dieser Stand liegt schon im Ordner.'
    );
    return true;
  } catch (e) {
    if (KEY) sag('Nicht vollständig abgelegt: ' + fehlerText(e));
    return false;
  } finally {
    OR.lauf = false;
    IMSStat.fertig();
    if (KEY) {
      abKopf();
      if (document.body.dataset.view === 'abl') renderAbl();
      if (document.body.dataset.view === 'out') renderOut();
    }
  }
}
// Eigene Übersichten still erneuern; wurden sie außerhalb der App geändert, daneben speichern statt überschreiben
async function ordStill(p, n, b) {
  W_.ablS = W_.ablS || {};
  const k = [...p, n].join('/'),
    da = await ordDatei(p, n);
  if (da && W_.ablS[k] !== da.lastModified && !(await gleich(da, b))) {
    const m = n.replace(/(\.[^.]+)$/, ' (App)$1');
    await ordSchreib(p, m, b);
    return;
  }
  W_.ablS[k] = await ordSchreib(p, n, b);
}
async function jahrAblegen(y) {
  if (PL) await ordStill([String(y)], TX('Jahresübersicht ' + y + '.xlsx'), await PL.datei(y));
  for (let m = 1; m < 13; m++) {
    const b = await ZT.monatsDatei(y, m);
    if (b) await ordStill([String(y), TX('Arbeitszeit')], TX('Arbeitszeit') + ' ' + y + '-' + pad(m) + '.xlsx', b);
  }
  if (KEY) saveW();
}
async function bakAblegen() {
  if (W_.ablB && Date.now() - W_.ablB < 7 * 864e5) return;
  const b = await bakBlob();
  if (!KEY) return;
  await bakProbe(b);
  await ordSchreib([TX('Sicherungskopien')], TX('IMS Sicherung ') + new Date().toLocaleDateString('sv') + '.imsb', b);
  W_.ablB = W_.bak = Date.now();
  saveW();
}
// Freigabe im Abschluss: danach von selbst ablegen
let abT = 0;
const abAuto = () => {
  clearTimeout(abT);
  const t = trip();
  if (!ordAn() || !t || W_.ablAus) return;
  ordRecht();
  const L = t.docs.filter(d => abFrei(t, d)).map(d => d.id);
  if (L.length)
    abT = setTimeout(() => {
      if (KEY && trip() === t)
        ablegen(
          t,
          t.docs.filter(d => abFrei(t, d)).map(d => d.id),
          true
        );
    }, 1200);
};
function renderOrd() {
  const an = ordAn();
  $('bMake').textContent = an ? 'Projekt in den Ordner exportieren' : 'Projekt exportieren';
  $('bZip').hidden = !an;
  $('bZip').disabled = $('bMake').disabled;
  $('outHow').hidden = an;
  const o = $('ordHin');
  o.hidden = !ORD || !LAP.matches;
  o.innerHTML = an
    ? `<b>Ablage in „${esc(OR.h.name)}“</b><span class="mut">${W_.ablAus ? 'Nur auf Knopfdruck' : 'Automatisch, sobald du freigibst'}</span>`
    : '<span class="mut">Die App kann alles gleich in Ordner auf deinem Laptop ablegen.</span><button class="sm" data-o="1">Ordner einrichten</button>';
}
$('ordHin').onclick = e => {
  if (e.target.closest('[data-o]')) {
    AR.m = 'o';
    view('abl');
  }
};
$('bZip').onclick = () => speichern(null, true);

// Seite „Ablage“: Jahr, Kunde, Auftrag, Inhalt. Am Handy eine Ebene nach der anderen, am Laptop nebeneinander.
const AB = { j: '', k: '', d: '', n: 0, url: [] };
const abListe = () => W_.list.flatMap(t => t.docs.filter(d => d.tpl || d.eid).map(d => ({ t, d, o: abOrt(t, d) })));
function abKopf() {
  const b = $('abKopf');
  if (!b || !W_) return;
  const an = ordAn();
  b.innerHTML = !ORD
    ? `<p class="mut" style="margin:0">Hier findest du alle Dateien deiner Aufträge. ${isIOS ? 'Am iPhone speicherst du den ganzen Ordner unter „Abschluss“ in „Dateien“.' : 'Automatisch in einen Ordner speichern geht am Laptop mit Chrome oder Edge.'}</p>`
    : an
      ? `<div class="abo"><span class="abi ${OR.ok ? 'ok' : 'no'}"></span><span><b>${esc(OR.h.name)}</b><small>${OR.lauf ? 'Speichert gerade …' : !OR.ok ? 'Der Browser fragt nach einem Neustart noch einmal nach.' : W_.ablAus ? 'Verbunden, speichert nur auf Knopfdruck' : 'Verbunden, speichert automatisch nach der Freigabe'}</small></span><span class="abk">${OR.ok ? '' : '<button class="pri sm" data-r="1">Zugriff erlauben</button>'}<button class="sm" data-a="1" aria-pressed="${!W_.ablAus}">Automatisch</button><button class="sm ghost" data-w="1">Ordner wechseln</button><button class="sm ghost" data-t="1">Trennen</button></span></div>${OR.msg ? `<p class="abm" role="status">${esc(OR.msg)}</p>` : ''}`
      : `<div class="abo"><span class="abi"></span><span><b>Noch kein Ordner verbunden</b><small>Einmal wählen, danach legt die App alles in Unterordner nach Jahr, Kunde und Anlage.</small></span><span class="abk"><button class="pri" data-w="1">Ordner wählen</button></span></div>${OR.msg ? `<p class="abm">${esc(OR.msg)}</p>` : ''}`;
}
$('abKopf').onclick = async e => {
  const b = e.target.closest('button');
  if (!b) return;
  const D = b.dataset;
  if (D.w) return ordWahl();
  if (D.t) return ordWeg();
  if (D.a) {
    W_.ablAus = !W_.ablAus;
    saveW();
    abKopf();
    renderOrd();
    return;
  }
  if (D.r) {
    await ordRecht();
    OR.msg = OR.ok ? '' : 'Der Zugriff wurde nicht erlaubt.';
    abKopf();
  }
};
const ICF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h6l2 2h10v11H3z"/></svg>';
function abWahl() {
  const L = abListe(),
    t = trip();
  if (!L.length) {
    AB.j = AB.k = AB.d = '';
    return;
  }
  if (!LAP.matches) {
    if (AB.d && !L.some(x => x.d.id === AB.d)) AB.d = '';
    return;
  }
  let x =
    L.find(x => x.d.id === AB.d) ||
    L.find(x => x.o.j === AB.j && x.o.k === AB.k) ||
    L.find(x => x.o.j === AB.j) ||
    L.find(x => x.t === t) ||
    L[0];
  AB.j = x.o.j;
  AB.k = x.o.k;
  AB.d = x.d.id;
}
function renderAbl() {
  if (!W_ || document.body.dataset.view !== 'abl') return;
  for (const b of $('arZ').children) b.setAttribute('aria-pressed', b.dataset.m === AR.m);
  $('arP').hidden = AR.m !== 'z';
  $('arO').hidden = AR.m !== 'o';
  if (AR.m === 'z') return renderArchiv();
  abWahl();
  abKopf();
  const L = abListe(),
    b = $('abB');
  if (!L.length) {
    b.innerHTML =
      '<p class="mut" style="padding:8px 4px">Noch keine Aufträge. Sobald du einen Arbeitsnachweis oder ein Dokument anlegst, erscheint er hier als Ordner.</p>';
    b.className = '';
    $('abW').innerHTML = '';
    return;
  }
  const zl = n => (n === 1 ? '1 Auftrag' : n + ' Aufträge'),
    J = [...new Set(L.map(x => x.o.j))].sort().reverse(),
    K = [...new Set(L.filter(x => x.o.j === AB.j).map(x => x.o.k))].sort((a, b) => a.localeCompare(b, 'de')),
    A = L.filter(x => x.o.j === AB.j && x.o.k === AB.k),
    cur = A.find(x => x.d.id === AB.d),
    eb = cur ? 3 : AB.k ? 2 : AB.j ? 1 : 0,
    z = (attr, v, on, n, s, m) =>
      `<button data-${attr}="${esc(v)}" aria-current="${on}">${ICF}<span><b>${esc(n)}</b><small>${esc(s)}</small></span>${m || ''}</button>`;
  $('abW').innerHTML = [['0', 'Ablage'], AB.j && ['1', AB.j], AB.k && ['2', AB.k], cur && ['3', cur.o.a]]
    .filter(Boolean)
    .filter((x, q, a) => !(cur && q === a.length - 1))
    .map(([i, n], q, a) => (!cur && q === a.length - 1 ? `<b>${esc(n)}</b>` : `<button data-e="${i}">${esc(n)}</button>`))
    .join('<i>›</i>');
  b.className = 'abs e' + eb;
  b.innerHTML = `<div class="ab0">${J.map(j => z('j', j, j === AB.j, j, zl(L.filter(x => x.o.j === j).length))).join('')}</div><div class="ab1">${K.map(k => z('k', k, k === AB.k, k, zl(L.filter(x => x.o.j === AB.j && x.o.k === k).length))).join('')}</div><div class="ab2">${A.map(
    x => {
      const r = (W_.abl || {})[x.d.id];
      return z(
        'd',
        x.d.id,
        x.d.id === AB.d,
        x.o.a,
        (x.d.d || 0) + ' von ' + (x.d.n || 0) + ' Punkten',
        ordAn() && r ? `<em class="${r.h === abSt(x.d) ? 'ok' : ''}">${r.h === abSt(x.d) ? 'abgelegt' : 'geändert'}</em>` : ''
      );
    }
  ).join('')}</div><div class="ab3" id="abI">${cur ? '<p class="mut">Lade …</p>' : ''}</div>`;
  if (cur) abInhalt(cur);
}
$('abW').onclick = e => {
  const b = e.target.closest('[data-e]');
  if (!b) return;
  const n = +b.dataset.e;
  if (n < 3) AB.d = '';
  if (n < 2) AB.k = '';
  if (n < 1) AB.j = '';
  renderAbl();
};
$('abB').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  const D = b.dataset;
  if (D.j) {
    AB.j = D.j;
    AB.k = AB.d = '';
  } else if (D.k) {
    AB.k = D.k;
    AB.d = '';
  } else if (D.d) AB.d = D.d;
  else {
    if (D.f) abAuf(b);
    else if (D.ab) abJetzt();
    else if (D.geh) abGeh(D.geh);
    return;
  }
  renderAbl();
};
const abCur = () => abListe().find(x => x.d.id === AB.d);
async function abInhalt({ t, d, o }) {
  const n = ++AB.n;
  for (const u of AB.url) URL.revokeObjectURL(u);
  AB.url = [];
  const st = d.id === S.did ? S : await getJ('doc:' + d.id);
  if (n !== AB.n || !KEY) return;
  const B = [],
    M = [],
    X = [];
  for (const p of (st && st.points) || [])
    for (const f of ((st.ans || {})[p.id] || {}).files || []) (f.kind === 'img' && p.type !== 'mess' ? B : M).push([f, p.label]);
  for (const [k, l] of [
    ['fa', 'Endabnahme'],
    ['ec', 'Endkontrolle']
  ])
    for (const f of ((st && st.extra) || {})[k] || []) X.push([f, l]);
  const e = d.eid && ZT.ein(d.eid),
    R = RK && RK.started(t) ? RK.keys(t) : [],
    r = (W_.abl || {})[d.id],
    fr = abFrei(t, d),
    zeile = (f, n, s) => `<li><button data-f="${esc(f)}"><b>${esc(n)}</b><small>${esc(s)}</small></button></li>`,
    grp = (n, h) => (h ? `<h3>${n}</h3><ul class="abf">${h}</ul>` : ''),
    box = $('abI');
  if (!box) return;
  box.innerHTML = `<div class="abt"><h2>${esc(o.a)}</h2><p class="mut">${esc(o.k)}${r ? `, abgelegt am ${new Date(r.at).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })} um ${new Date(r.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}${r.h === abSt(d) ? '' : ', danach geändert'}` : ''}</p><div class="row">${ordAn() ? `<button class="pri sm" data-ab="1"${fr && !OR.lauf ? '' : ' disabled'}>Jetzt ablegen</button>` : ''}<button class="sm" data-geh="fill">Auftrag öffnen</button></div>${ordAn() && !fr ? '<p class="mut">Abgelegt wird nach der Freigabe unter „Abschluss“.</p>' : ''}</div>
  ${grp('Bericht', d.tpl ? zeile('pdf', (KN[d.kind] || 'Bericht') + ' als PDF', 'Ansehen und senden') + zeile('docx', (KN[d.kind] || 'Bericht') + ' als Word', 'Zum Bearbeiten speichern') : '')}
  ${B.length ? `<h3>Bilder (${B.length})</h3><div class="abg">${B.map(([f, l], i) => `<button data-f="img,${esc(f.id)}" data-n="${esc(f.name)}" aria-label="${esc(l + ': ' + f.name)}" title="${esc(l)}"><i data-i="${i < 24 ? esc(f.id) : ''}"></i><small>${esc(l)}</small></button>`).join('')}</div>` : ''}
  ${grp('Messwerte', M.map(([f, l]) => zeile((f.kind === 'img' ? 'img,' : 'mess,') + f.id, f.name, l)).join(''))}
  ${grp('Stundennachweis', e ? (Object.keys(e.days).length && e.pdf ? zeile('zeit', 'Ausgefüllter Stundennachweis', 'PDF') : '') + (Object.keys(e.days).length ? '' : '<li class="mut">Noch keine Zeiten</li>') : '')}
  ${grp('Reisekosten', R.map(([k, q]) => zeile('rk,' + k, 'Reisekosten' + (q || ''), RK.state(t))).join(''))}
  ${grp('Weitere Dateien', X.map(([f, l]) => zeile('ext,' + f.id, f.name, l)).join(''))}`;
  for (const i of box.querySelectorAll('i[data-i]')) {
    if (!i.dataset.i) continue;
    const y = await getB('f:' + i.dataset.i);
    if (n !== AB.n || !KEY) return;
    if (y) {
      const u = URL.createObjectURL(new Blob([y], { type: 'image/jpeg' }));
      AB.url.push(u);
      i.style.backgroundImage = `url(${u})`;
    }
  }
}
const abTab = R => {
  if (!Array.isArray(R) || !R.length || !Array.isArray(R[0])) return '';
  const n = Math.max(...R.slice(0, 400).map(r => r.length));
  if (n < 2) return '';
  const z = x => /^[-+]?[\d.,]+(e[-+]?\d+)?\s*%?$/i.test(String(x ?? '').trim()),
    kopf = !R[0].some(z);
  return `<div class="abT"><table>${kopf ? `<thead><tr>${[...Array(n)].map((_, i) => `<th>${esc(R[0][i] ?? '')}</th>`).join('')}</tr></thead>` : ''}<tbody>${R.slice(
    kopf ? 1 : 0,
    400
  )
    .map(r => `<tr>${[...Array(n)].map((_, i) => `<td${z(r[i]) ? ' class="z"' : ''}>${esc(r[i] ?? '')}</td>`).join('')}</tr>`)
    .join('')}</tbody></table></div>${R.length > 400 ? `<p class="mut">Gezeigt werden die ersten 400 von ${R.length} Zeilen.</p>` : ''}`;
};
async function abJetzt() {
  const x = abCur();
  if (!x) return;
  syncDoc();
  await ablegen(x.t, [x.d.id], false);
}
async function abGeh() {
  const x = abCur();
  if (!x) return;
  if (x.t !== trip()) await openTrip(x.t.id);
  if (x.d.id !== S.did) await openDoc(x.d.id);
  view('fill');
}
async function abAuf(b, von) {
  const x = von || abCur();
  if (!x) return;
  const [a, ...q] = b.dataset.f.split(','),
    id = q.join(','),
    nm = b.dataset.n || (b.querySelector('b') && b.querySelector('b').textContent) || 'Datei';
  b.disabled = true;
  try {
    flushMeta();
    await saveQ;
    if (a === 'pdf') {
      const [y, n] = await withDoc(x.d.id, async () => {
        const n = folderName() + '.pdf';
        if (S.job.kind === 'bereit') return [await bereitPdf(), n];
        const q = await buildDocx();
        return [await docxToPdf(q.xml, q.z, q.rels), n];
      });
      await zeigePdf(n.replace(/\.pdf$/, ''), y, n);
    } else if (a === 'docx') {
      const [y, n] = await withDoc(x.d.id, async () => [(await buildDocx()).blob, folderName() + '.docx']);
      download(n, y);
    } else if (a === 'zeit') {
      const [y, n] = await ZT.pdfOf(x.d.eid);
      await zeigePdf(n.replace(/\.pdf$/, ''), y, n);
    } else if (a === 'rk') {
      const [y, n] = await RK.pdfOf(x.t, id);
      await zeigePdf(n.replace(/\.pdf$/, ''), y, n);
    } else if (a === 'img') {
      const y = await getB('f:' + id);
      if (!y) throw new IMSFehler('Das Bild fehlt.');
      const bl = new Blob([y], { type: 'image/jpeg' }),
        u = URL.createObjectURL(bl);
      full(nm, `<img src="${u}" alt="${esc(nm)}" class="abimg">`, [
        ['Senden oder sichern', 'pri', () => download(safeName(nm.replace(/\.[^.]+$/, '')) + '.jpg', bl)]
      ]);
      const im = $('fuIn').querySelector('img');
      im.onload = () => URL.revokeObjectURL(u);
    } else {
      const o = await getB((a === 'ext' ? 'x:' : 'o:') + id),
        rows = !o && a === 'mess' ? await getJ('f:' + id) : null;
      if (!o && !rows) throw new IMSFehler('Die Datei fehlt.');
      const y = new Blob([o || csvOf(rows)]),
        txt = /\.(csv|txt|asc|dat|log)$/i.test(nm) || rows;
      if (txt && y.size < 3e6) {
        let s = new TextDecoder().decode(await y.arrayBuffer());
        if (s.includes('\uFFFD')) s = new TextDecoder('windows-1252').decode(await y.arrayBuffer());
        full(nm, abTab(rows || parseCsv(s)) || `<pre class="abtx">${esc(s.split(/\r?\n/).slice(0, 400).join('\n'))}</pre>`, [
          ['Senden oder sichern', 'pri', () => download(safeName(nm.replace(/\.[^.]+$/, '')) + (extOf(nm) || '.csv'), y)]
        ]);
      } else if (/\.pdf$/i.test(nm)) await zeigePdf(nm, new Uint8Array(await y.arrayBuffer()), nm);
      else download(nm, y);
    }
  } catch (e) {
    if (von) throw e;
    OR.msg = fehlerText(e);
    if (ORD) abKopf();
    else full(nm, `<p class="msg">${esc(fehlerText(e))}</p>`);
  }
  b.disabled = false;
}
// ---------- Archiv: alle Einsätze als Jahresband mit Monaten, ein Klick zeigt alle Dokumente ----------
const AR = { m: 'z', y: 0, q: '', f: '', k: '', n: 0, cov: {}, neu: true },
  ARF = { ibn: 'IBN', service: 'Service', wartung: 'Wartung', bereit: 'Bereitschaft', eigen: 'Eigene Unterlagen', zeit: 'Nur Zeiten' },
  ARM = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const arD = k => k.split('-').reverse().join('.'),
  arT = (a, b) => Math.round((Date.parse(b + 'T12:00Z') - Date.parse(a + 'T12:00Z')) / 864e5) + 1,
  arVB = x =>
    !x.von
      ? 'ohne Datum'
      : x.von === x.bis
        ? arD(x.von)
        : x.von.slice(0, 4) === x.bis.slice(0, 4)
          ? arD(x.von).slice(0, 6) + ' bis ' + arD(x.bis)
          : arD(x.von) + ' bis ' + arD(x.bis);
const arKind = a => ({ IBN: 'ibn', Service: 'service', Wartung: 'wartung', Bereitschaft: 'bereit' })[String(a || '').split(', ')[0]];
// Zeichnung je Einsatzart, wenn es kein Foto gibt: Walzgerüst, Messbügel über dem Band, Messbügel mit Zahnrad
const arZ = a =>
  `<svg viewBox="0 0 120 84" aria-hidden="true"><path d="${{ ibn: 'M30 6v72M42 6v72M78 6v72M90 6v72M26 6h68M26 78h68M42 26h36M42 58h36M4 42h112M60 34a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM60 68a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', wartung: 'M12 12h62v14H28v32h46v14H12zM34 42h82M60 26v32M96 30l3-7h6l3 7 7 3v6l-7 3-3 7h-6l-3-7-7-3v-6zM102 38a3 3 0 1 0 0-4', bereit: 'M60 14a28 28 0 1 0 0 56 28 28 0 0 0 0-56zM60 24v18l12 8' }[a] || 'M12 12h70v14H28v32h54v14H12zM36 42h80M62 26l-6 32M66 26l6 32M54 26h22M50 58h28'}"/></svg>`;
function arListe() {
  if (!W_ || !ZT) return [];
  const L = [],
    da = new Set();
  for (const t of W_.list) {
    const G = {};
    for (const d of t.docs) if (d.tpl || d.eid) (G[d.eid || d.id] = G[d.eid || d.id] || []).push(d);
    for (const g in G) {
      const D = G[g],
        e = ZT.alle().find(e => e.id === D[0].eid),
        x = e ? ZT.src(e) : {},
        T = e ? Object.keys(e.days).map(ZT.dk).sort() : [],
        l = e && ZT.landOf(e),
        m = /(\d\d)\.(\d\d)\.(\d{4}).*?(\d\d)\.(\d\d)\.(\d{4})/.exec(D[0].zr || '');
      let v = T[0] || '',
        b = T[T.length - 1] || '';
      if (!v && m) {
        v = [m[3], m[2], m[1]].join('-');
        b = [m[6], m[5], m[4]].join('-');
      }
      if (!v && t.saved) v = b = new Date(t.saved).toLocaleDateString('sv');
      if (!e && t.vor) continue;
      if (e) da.add(e.id);
      L.push({
        key: D[0].id,
        t,
        D,
        e,
        prj: x.projekt || '',
        n: x.firma || (D[0].kind === 'bereit' ? 'Bereitschaft' : (e && e.name) || tripName(t)),
        o: x.stadt || '',
        anl: x.anlage || '',
        typ: x.typ || '',
        nr: x.einsatz || (e && e.nr) || '',
        land: l && !l.in ? ZT.landName(l.n) || 'Ausland' : '',
        von: v,
        bis: b,
        art: KN[D[0].kind] ? D[0].kind : 'service',
        arten: [...new Set(D.map(d => KN[d.kind] || 'Bericht'))]
      });
    }
  }
  for (const e of ZT.alle()) {
    if (da.has(e.id)) continue;
    const T = Object.keys(e.days).map(ZT.dk).sort();
    if (!T.length) continue;
    const x = ZT.src(e),
      l = ZT.landOf(e),
      v = Object.values(W_.ak || {})
        .flatMap(a => a.b)
        .find(b => b.e === e.id),
      ka = (v && v.art) || '';
    da.add(e.id);
    L.push({
      key: 'e:' + e.id,
      D: [],
      e,
      prj: x.projekt || (v && (Object.values(W_.ak).find(a => a.b.includes(v)) || {}).projekt) || '',
      n: x.firma || e.name,
      o: x.stadt || '',
      anl: x.anlage || '',
      typ: x.typ || '',
      nr: x.einsatz || e.nr || '',
      land: l && !l.in ? ZT.landName(l.n) || 'Ausland' : '',
      von: T[0],
      bis: T[T.length - 1],
      art: arKind(ka) || 'zeit',
      arten: ka ? ka.split(', ') : []
    });
  }
  for (const [k, a] of Object.entries(W_.ak || {}))
    a.b.forEach((b, i) => {
      if ((b.e && da.has(b.e)) || (!b.von && !b.bis)) return;
      L.push({
        key: 'a:' + (b.e || k + '#' + i),
        D: [],
        prj: a.projekt || '',
        n: a.kunde || k.split('|')[0],
        o: a.ort || '',
        anl: a.anlage || '',
        typ: a.typ || '',
        nr: b.nr || '',
        land: a.land && a.land !== 'Deutschland' ? a.land : '',
        von: b.von || b.bis,
        bis: b.bis || b.von,
        art: arKind(b.art) || 'zeit',
        arten: b.art ? String(b.art).split(', ') : []
      });
    });
  for (const x of W_.arx || [])
    L.push({
      key: 'x:' + x.id,
      x,
      D: [],
      prj: x.prj || '',
      n: x.n,
      o: x.o,
      anl: x.anl,
      typ: '',
      nr: '',
      land: '',
      von: x.v,
      bis: x.b,
      art: arKind(x.art) || 'eigen',
      arten: x.art ? [x.art] : []
    });
  for (const x of L) {
    x.f = (W_.arz || {})[x.key] || [];
    x.such = suN([x.n, x.o, x.anl, x.prj, x.typ, x.nr, x.land, ...x.arten, arVB(x), ...x.f.map(f => f.name)].join(' '));
  }
  return L.sort((a, b) => ((b.von || '9') < (a.von || '9') ? -1 : 1));
}
const arJahre = L =>
  [...new Set([String(new Date().getFullYear()), ...L.flatMap(x => (x.von ? [x.von.slice(0, 4), x.bis.slice(0, 4)] : []))])].sort();
const arFil = L => {
  const w = suN(AR.q).split(/\s+/).filter(Boolean);
  return L.filter(x => (!AR.f || x.art === AR.f || x.D.some(d => d.kind === AR.f)) && w.every(q => x.such.includes(q)));
};
// Balken so stapeln, dass sich nichts überdeckt
function arBand(L, y) {
  const A = Date.parse(y + '-01-01T12:00Z'),
    N = arT(y + '-01-01', y + '-12-31'),
    R = [],
    h = new Date().toLocaleDateString('sv');
  const P = L.filter(x => x.von && x.von <= y + '-12-31' && x.bis >= y + '-01-01')
    .sort((a, b) => (a.von < b.von ? -1 : 1))
    .map(x => {
      const a = Math.max(0, (Date.parse(x.von + 'T12:00Z') - A) / 864e5),
        b = Math.min(N - 1, (Date.parse(x.bis + 'T12:00Z') - A) / 864e5),
        l = (a / N) * 100,
        w = Math.max(0.7, ((b - a + 1) / N) * 100),
        t = ((x.n.length * 7 + 16) / (LAP.matches ? 1080 : 900)) * 100,
        s = w >= t ? '' : l + w + t <= 100 ? 're' : 'li',
        v = s === 'li' ? l - t : l,
        e = s === 're' ? l + w + t : l + w;
      let r = R.findIndex(Q => Q.every(([p, q]) => q <= v || p >= e));
      if (r < 0) r = R.push([]) - 1;
      R[r].push([v, e]);
      return { x, l, w, r, s };
    });
  const mw = ARM.map((n, i) => (new Date(Date.UTC(y, i + 1, 0)).getUTCDate() / N) * 100),
    zl = ARM.map(
      (_, i) => L.filter(x => x.von && x.von.slice(0, 7) <= y + '-' + pad(i + 1) && x.bis.slice(0, 7) >= y + '-' + pad(i + 1)).length
    ),
    hp = h.slice(0, 4) === y ? (((Date.parse(h + 'T12:00Z') - A) / 864e5 + 0.5) / N) * 100 : -1;
  return `<div class="arb"><div class="arm">${ARM.map((n, i) => `<button data-mo="${i + 1}" style="width:${mw[i]}%"${zl[i] ? '' : ' disabled'}><b>${n.slice(0, 3)}</b><small>${zl[i] || ''}</small></button>`).join('')}</div><div class="arl" style="--r:${Math.max(1, R.length)}"><div class="arg">${mw.map(w => `<i style="width:${w}%"></i>`).join('')}</div>${hp >= 0 ? `<u style="left:${hp}%"></u>` : ''}${P.map(({ x, l, w, r, s }, i) => `<button class="k-${esc(x.art)} ${s}" data-k="${esc(x.key)}" style="left:${l}%;width:${w}%;--z:${r};--d:${Math.min(i * 18, 500)}ms" title="${esc(x.n + (x.o ? ', ' + x.o : '') + ': ' + arVB(x))}" aria-label="${esc(x.n + ', ' + arVB(x))}"><i></i><span>${esc(x.n)}</span></button>`).join('')}</div></div>`;
}
const ARI = {
    pdf: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
    docx: 'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3',
    zeit: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    xfdf: 'M8 4H5v16h3M16 4h3v16h-3M9 12h6',
    rk: 'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6',
    mess: 'M4 20V4M4 20h16M7 15l4-5 3 3 5-7',
    img: 'M4 5h16v14H4zM4 16l5-5 4 4 3-2 4 4M15 9h.01',
    koord: 'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
    ext: 'M8 12l6-6a3 3 0 0 1 4 4l-8 8a5 5 0 0 1-7-7l8-8',
    zip: 'M3 6h6l2 2h10v11H3z'
  },
  arI = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ARI[k]}"/></svg>`;
function renderArchiv() {
  if (AR.neu && W_.arf != null) AR.f = W_.arf;
  const all = arListe(),
    J = arJahre(all);
  if (!AR.y) AR.y = J[J.length - 1] === String(new Date().getFullYear() + 1) ? String(new Date().getFullYear()) : J[J.length - 1];
  if (!all.some(x => x.von && x.von.slice(0, 4) <= AR.y && x.bis.slice(0, 4) >= AR.y) && AR.neu) {
    const y = J.filter(j => all.some(x => x.von.slice(0, 4) === j)).pop();
    if (y) AR.y = y;
  }
  AR.neu = false;
  if (AR.f && !all.some(x => x.art === AR.f || x.D.some(d => d.kind === AR.f))) AR.f = '';
  const F = arFil(all),
    q = !!AR.q.trim(),
    L = q ? F : F.filter(x => !x.von || (x.von.slice(0, 4) <= AR.y && x.bis.slice(0, 4) >= AR.y)),
    i = J.indexOf(String(AR.y)),
    art = Object.keys(ARF).filter(k => all.some(x => x.art === k || x.D.some(d => d.kind === k)));
  $('arY').innerHTML =
    `<button class="iconbtn" data-y="-1" aria-label="Voriges Jahr"${i > 0 ? '' : ' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><b>${AR.y}</b><button class="iconbtn" data-y="1" aria-label="Nächstes Jahr"${i < J.length - 1 ? '' : ' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`;
  $('arF').innerHTML =
    art.length > 1
      ? ['', ...art]
          .map(
            k => `<button data-f="${k}" aria-pressed="${AR.f === k}">${k ? `<i class="k-${k}"></i>` : ''}${k ? ARF[k] : 'Alle'}</button>`
          )
          .join('')
      : '';
  $('arB').innerHTML = arBand(F, String(AR.y));
  const G = {};
  for (const x of L) {
    const m = !x.von ? '0' : q ? x.von.slice(0, 7) : x.von.slice(0, 4) < AR.y ? AR.y + '-01' : x.von.slice(0, 7);
    (G[m] = G[m] || []).push(x);
  }
  $('arL').innerHTML = L.length
    ? Object.keys(G)
        .sort()
        .reverse()
        .map(
          m =>
            `<section class="arS" id="arm-${m}" style="--n:${Math.min(3, G[m].length)}"><header><h2>${m === '0' ? 'Ohne Datum' : ARM[+m.slice(5) - 1]}</h2><span>${m === '0' ? '' : m.slice(0, 4)}</span><small>${G[m].length === 1 ? '1 Einsatz' : G[m].length + ' Einsätze'}</small></header><div class="arC">${G[
              m
            ]
              .map(x => {
                const s = [x.o, x.land].filter(Boolean).join(', ');
                return `<button class="arK k-${esc(x.art)}" data-k="${esc(x.key)}"><span class="arV" data-c="${esc(x.key)}">${arZ(x.art)}<b>${x.von ? `${+x.von.slice(8)}.${+x.von.slice(5, 7)}.${x.bis !== x.von ? `<i>bis</i>${+x.bis.slice(8)}.${+x.bis.slice(5, 7)}.` : ''}` : '–'}</b></span><span class="arN"><b>${esc(x.n)}</b><small>${esc([s, x.anl && 'Anlage ' + x.anl].filter(Boolean).join(' · ') || '\u00a0')}</small><em>${esc((x.arten.length ? x.arten.join(', ') : ARF[x.art]) + (x.von ? ' · ' + (k => (k === 1 ? '1 Tag' : k + ' Tage'))(arT(x.von, x.bis)) : ''))}</em></span></button>`;
              })
              .join('')}</div></section>`
        )
        .join('')
    : `<div class="arX"><h2>${q ? 'Nichts gefunden' : 'Noch keine Einsätze in ' + AR.y}</h2><p class="mut">${q ? 'Versuch einen anderen Kunden, Ort oder eine Anlagennummer.' : 'Sobald du einen Auftrag anlegst oder alte Unterlagen hinzufügst, erscheint er hier.'}</p></div>`;
  arCover(L);
}
// Titelbild: erstes Foto des Einsatzes, verkleinert und nur im Speicher
async function arCover(L) {
  const n = ++AR.n;
  for (const x of L.slice(0, 60)) {
    const c = AR.cov[x.key];
    let u = c;
    if (c === undefined) {
      u = '';
      for (const d of x.D) {
        if (!KEY || n !== AR.n) return;
        const s = d.id === S.did ? S : await getJ('doc:' + d.id);
        let id = null;
        for (const p of (s && s.points) || []) {
          if (p.type === 'mess') continue;
          const f = (((s.ans || {})[p.id] || {}).files || []).find(f => f.kind === 'img');
          if (f) {
            id = f.id;
            break;
          }
        }
        if (!id) continue;
        try {
          const y = await getB('f:' + id);
          if (!y || !KEY) continue;
          const b = await createImageBitmap(new Blob([y], { type: 'image/jpeg' }), { resizeWidth: 480, resizeQuality: 'medium' }),
            k = document.createElement('canvas');
          k.width = b.width;
          k.height = b.height;
          k.getContext('2d').drawImage(b, 0, 0);
          b.close();
          const bl = await new Promise(r => k.toBlob(r, 'image/jpeg', 0.8));
          if (!KEY) return;
          u = URL.createObjectURL(bl);
        } catch (e) {}
        break;
      }
      AR.cov[x.key] = u;
    }
    if (n !== AR.n || !KEY) return;
    if (u) {
      const v = [...$('arL').querySelectorAll('[data-c]')].find(v => v.dataset.c === x.key);
      if (v) {
        v.style.backgroundImage = `linear-gradient(180deg,rgba(3,20,34,.05) 30%,rgba(3,20,34,.8)),url(${u})`;
        v.classList.add('foto');
      }
    }
  }
}
// Auswahl: „Welches Dokument möchtest du sehen?“
// Offene Mängel dieses Einsatzes, direkt oben in der Karte
function arMgl(x) {
  const L = [],
    e = x.e,
    q = e && ((W_.ak || {})[akKey(ZT.src(e))] || { b: [] }).b.find(b => b.e === e.id),
    ds = x.D.map(d => d.id);
  for (const f of fristen())
    if (ds.includes(f.d.id))
      L.push([
        f.f.t + (f.f.b ? ': ' + f.f.b : ''),
        [f.f.dr === 1 ? 'sofort' : '', f.f.fr ? isoDe(f.f.fr) + ', ' + frTxt(f.tg) : ''].filter(Boolean).join(', '),
        f.tg != null && f.tg <= 0
      ]);
  const da = new Set(L.map(y => nz(y[0].split(':')[0])));
  for (const t of Object.values((q && q.off) || {}).flat()) {
    const z = String(t).replace(/^(Nicht i\.O\.|Nicht gemacht): /, ''),
      n = nz(z);
    if ([...da].some(d => d && n.includes(d))) continue;
    const g = nz(z.replace(/^\s*[-–•]\s*/, '').split(/:|\[/)[0]);
    if (g) da.add(g);
    L.push([z.replace(/^\s*[-–•]\s*/, ''), /^Nicht gemacht/.test(t) ? 'nicht gemacht' : '', false]);
  }
  return (q && q.off) || L.length
    ? `<h3>Offene Mängel${L.length ? ' (' + L.length + ')' : ''}</h3>${
        L.length
          ? `<ul class="etl">${L.slice(0, 6)
              .map(
                ([a, b, o]) => `<li><span><b>${esc(a)}</b>${b ? `<small class="${o ? 'fr no' : ''}">${esc(b)}</small>` : ''}</span></li>`
              )
              .join('')}</ul>${
              L.length > 6
                ? `<details><summary>${L.length - 6} weitere</summary><ul class="etl">${L.slice(6)
                    .map(([a, b]) => `<li><span><b>${esc(a)}</b>${b ? `<small>${esc(b)}</small>` : ''}</span></li>`)
                    .join('')}</ul></details>`
                : ''
            }`
          : '<p class="mut">Bei diesem Einsatz blieb nichts offen.</p>'
      }`
    : '';
}
async function arAuf(key) {
  const x = arListe().find(x => x.key === key);
  if (!x) return;
  AR.k = key;
  const b = $('arD');
  b.innerHTML = '<div class="arP" role="dialog" aria-modal="true" aria-label="Dokument auswählen"><p class="mut">Lade …</p></div>';
  document.body.classList.add('auswahl');
  const H = [],
    fehlt = [],
    k = (ic, f, n, s, d) =>
      `<button data-f="${esc(f)}"${d ? ` data-x="${esc(d.id)}"` : ''} data-n="${esc(n)}">${arI(ic)}<span><b>${esc(n)}</b><small>${esc(s)}</small></span></button>`,
    vi = x.D.length > 1;
  let bild = '',
    mess = '',
    ext = '';
  for (const d of x.D) {
    const n =
      KN[d.kind] === 'Wartung'
        ? 'Wartungscheckliste'
        : d.kind === 'bereit'
          ? 'Bereitschaft'
          : d.kind === 'ibn'
            ? 'IBN-Bericht'
            : 'Servicebericht';
    if (d.tpl)
      H.push(
        k('pdf', 'pdf', n, 'PDF, ' + (d.n && d.d >= d.n ? 'vollständig' : (d.d || 0) + ' von ' + (d.n || 0) + ' Punkten'), d),
        k('docx', 'docx', n + ' in Word', 'Zum Bearbeiten', d)
      );
    else fehlt.push(n);
  }
  const e = x.e,
    hatZ = e && Object.keys(e.days).length;
  if (e && !e.arch && e.pdf && hatZ)
    H.push(k('zeit', 'zeit:' + e.id, 'Arbeitsnachweis', ZT.kdOk(e) ? 'PDF, vom Kunden unterschrieben' : 'PDF mit deinen Zeiten'));
  else if (!x.x) fehlt.push('Arbeitsnachweis');
  if (e && !e.arch && x.D[0] && hatZ && Object.keys(e.fields).length)
    H.push(k('xfdf', 'xfdf', 'Arbeitsnachweis als XFDF', 'Daten für das Formular', x.D[0]));
  if (x.t && RK && RK.started(x.t))
    for (const [q, z] of RK.keys(x.t)) H.push(k('rk', 'rk,' + q, 'Reisekosten' + (z || ''), 'PDF, ' + RK.state(x.t), x.D[0]));
  else if (!x.x) fehlt.push('Reisekosten');
  let nB = 0,
    nM = 0;
  for (const d of x.D) {
    const s = d.id === S.did ? S : await getJ('doc:' + d.id);
    if (!KEY || AR.k !== key) return;
    for (const p of (s && s.points) || [])
      for (const f of ((s.ans || {})[p.id] || {}).files || [])
        if (f.kind === 'img' && p.type !== 'mess') {
          nB++;
          bild += `<button data-f="img,${esc(f.id)}" data-x="${esc(d.id)}" data-n="${esc(f.name)}" title="${esc(p.label)}" aria-label="${esc(p.label + ': ' + f.name)}"><i data-i="${nB <= 24 ? esc(f.id) : ''}"></i></button>`;
        } else {
          nM++;
          mess += k('mess', (f.kind === 'img' ? 'img,' : 'mess,') + f.id, f.name, p.label + (vi ? ', ' + docNm(d) : ''), d);
        }
    for (const [q, l] of [
      ['fa', 'Endabnahme'],
      ['ec', 'Endkontrolle']
    ])
      for (const f of ((s && s.extra) || {})[q] || []) ext += k('ext', 'ext,' + f.id, f.name, l, d);
    if (s && s.alt && s.alt.kurve && AN) mess = `<div class="akv">${AN.svg(s.alt.kurve)}</div>` + mess;
  }
  {
    const q = e && ((W_.ak || {})[akKey(ZT.src(e))] || { b: [] }).b.find(b => b.e === e.id),
      R = q && (q.mess || []).filter(m => m.v),
      U = { ok: 'in der Toleranz', aus: 'außerhalb der Toleranz', prüf: 'in der Toleranz, mit Auffälligkeiten' };
    if (R && R.length)
      mess =
        `<div class="arm1">${R.map(m => `<p><b>${esc(m.n || 'Messergebnis')}:</b> ${U[m.u] || ''}${m.aus ? ', ' + m.aus + ' von ' + m.k + ' Messungen' : ''}${m.nl != null ? ', Linearitätsfehler ' + AN.f(m.nl, 3) + ' %' : ''}</p>`).join('')}</div>` +
        mess;
  }
  if (!nM && !mess && !x.x) fehlt.push('Messwerte');
  if (!nB && !x.x) fehlt.push('Bilder');
  const mgl = arMgl(x);
  const ak = e && (W_.ak || {})[akKey(ZT.src(e))];
  if (ak && ak.gps)
    H.push(
      k('koord', 'koord:' + e.id, 'Koordinaten', ak.gps.lat.toFixed(5) + ', ' + (ak.gps.lon != null ? ak.gps.lon : ak.gps.lng).toFixed(5))
    );
  for (const f of x.f) ext += k('ext', 'ext,' + f.id, f.name, 'Von dir hinzugefügt');
  if (!$('arD').firstChild || AR.k !== key) return;
  const c = AR.cov[key];
  $('arD').firstChild.innerHTML =
    `<div class="arH k-${esc(x.art)}"${c ? ` style="background-image:linear-gradient(180deg,rgba(3,20,34,.25),rgba(3,20,34,.86)),url(${c})"` : ''}><button id="arZu" aria-label="Schließen">✕</button><p>${esc(arVB(x))}${x.von ? ', ' + (n => (n === 1 ? '1 Tag' : n + ' Tage'))(arT(x.von, x.bis)) : ''}</p><h2>${esc(x.n)}</h2><p>${esc([[x.o, x.land].filter(Boolean).join(', '), x.anl && 'Anlage ' + x.anl, x.typ, x.nr].filter(Boolean).join(' · '))}</p></div>
  <div class="arI">${mgl}<h3>Welches Dokument möchtest du sehen?</h3>${H.length ? `<div class="arW">${H.join('')}</div>` : ''}${mess ? `<h4>Messwerte und Tabellen</h4><div class="arW">${mess}</div>` : ''}${nB ? `<h4>Bilder (${nB})</h4><div class="abg">${bild}</div>` : ''}${ext ? `<h4>Weitere Unterlagen</h4><div class="arW">${ext}</div>` : ''}
  ${!H.length && !mess && !nB && !ext ? `<p class="note">Zu diesem Einsatz sind nur ${x.e ? 'die Zeiten' : 'Ort und Datum'} gespeichert. Der Auftrag selbst wurde gelöscht. Du kannst alte Unterlagen hinzufügen.</p>` : fehlt.length ? `<p class="mut">Nicht vorhanden: ${[...new Set(fehlt)].map(esc).join(', ')}.</p>` : ''}
  <div class="arE">${x.D.length ? '<button data-h="auf">Auftrag öffnen</button><button data-h="zip">Alles als ZIP</button>' : ''}<label class="drop">Unterlagen hinzufügen<input type="file" id="arU" multiple></label>${x.x ? '<button data-h="edit" class="ghost">Eintrag ändern</button>' : ''}</div><div class="msg" id="arMsg" role="status"></div></div>`;
  for (const i of $('arD').querySelectorAll('i[data-i]')) {
    if (!i.dataset.i) continue;
    const y = await getB('f:' + i.dataset.i);
    if (!KEY || AR.k !== key) return;
    if (y) {
      const u = URL.createObjectURL(new Blob([y], { type: 'image/jpeg' }));
      AB.url.push(u);
      i.style.backgroundImage = `url(${u})`;
    }
  }
}
function arZu() {
  AR.k = '';
  document.body.classList.remove('auswahl');
  $('arD').innerHTML = '';
  for (const u of AB.url) URL.revokeObjectURL(u);
  AB.url = [];
}
$('arD').onclick = async e => {
  if (e.target === $('arD') || e.target.closest('#arZu')) return arZu();
  const b = e.target.closest('button');
  if (!b) return;
  const x = arListe().find(x => x.key === AR.k),
    m = $('arMsg');
  if (!x) return;
  const f = b.dataset.f;
  if (f) {
    m.textContent = '';
    const d = x.D.find(d => d.id === b.dataset.x);
    b.disabled = true;
    try {
      if (f.startsWith('zeit:')) {
        const [y, n] = await ZT.pdfOf(f.slice(5));
        await zeigePdf(n.replace(/\.pdf$/, ''), y, n);
      } else if (f.startsWith('koord:')) {
        const k = await koordDatei(f.slice(6));
        if (k) download(k.name, new Blob([k.data]));
      } else if (f === 'xfdf') {
        flushMeta();
        await saveQ;
        const q = (await withDoc(d.id, () => ZT.files())).find(q => /\.xfdf$/i.test(q.name));
        if (!q) throw new IMSFehler('Die XFDF-Datei fehlt.');
        download(q.name, new Blob([q.data], { type: 'application/vnd.adobe.xfdf' }));
      } else await abAuf(b, { t: x.t, d });
    } catch (q) {
      m.textContent = fehlerText(q);
    }
    b.disabled = false;
    return;
  }
  const h = b.dataset.h;
  if (h === 'auf') {
    const d = x.D[0];
    arZu();
    if (x.t !== trip()) await openTrip(x.t.id);
    if (d.id !== S.did) await openDoc(d.id);
    view('fill');
  } else if (h === 'zip') {
    b.disabled = true;
    try {
      flushMeta();
      await saveQ;
      for (const d of x.D) {
        m.textContent = 'Packe ' + docNm(d) + ' …';
        const p = await withDoc(d.id, () => (S.points.length ? plan() : null));
        if (p) {
          if (RK && x.t && d === x.D[0] && RK.started(x.t))
            for (const f of await RK.files(x.t, null)) {
              p.files.push({ ...f, dir: 'Reisekosten' + (f.dir ? '/' + f.dir : '') });
            }
          await writeZip(p);
        }
      }
      m.textContent = 'Fertig.';
    } catch (q) {
      m.textContent = 'Fehler: ' + fehlerText(q);
    }
    b.disabled = false;
  } else if (h === 'edit') arForm(x.x);
};
$('arD').onchange = async e => {
  if (e.target.id !== 'arU') return;
  const fs = [...e.target.files],
    key = AR.k,
    m = $('arMsg');
  e.target.value = '';
  if (!fs.length) return;
  m.textContent = 'Speichere …';
  try {
    for (const f of fs) {
      if (f.size > 6e7) throw new IMSFehler(f.name + ' ist größer als 60 MB.');
      const id = uid(),
        b = new Uint8Array(await f.arrayBuffer());
      if (!KEY) return;
      await queue(() => putB('x:' + id, b));
      W_.arz = W_.arz || {};
      (W_.arz[key] = W_.arz[key] || []).push({ id, name: f.name, size: f.size });
    }
    saveW();
    renderAbl();
    await arAuf(key);
    $('arMsg').textContent = fs.length === 1 ? 'Hinzugefügt.' : fs.length + ' Dateien hinzugefügt.';
  } catch (q) {
    m.textContent = fehlerText(q);
  }
};
// Einsatz von früher eintragen, zu dem es keinen Auftrag in der App gibt
function arForm(x) {
  const neu = !x;
  x = x || { id: uid(), n: '', o: '', anl: '', v: '', b: '', art: 'Service' };
  full(
    neu ? 'Alten Einsatz hinzufügen' : 'Eintrag ändern',
    `<div class="pf"><label for="axN">Kunde</label><input id="axN" autocomplete="off" value="${esc(x.n)}"><div class="g2"><div><label for="axV">Von</label><input id="axV" type="date" value="${x.v}"></div><div><label for="axB">Bis</label><input id="axB" type="date" value="${x.b}"></div></div><div class="g2"><div><label for="axO">Ort</label><input id="axO" autocomplete="off" value="${esc(x.o)}"></div><div><label for="axA">Anlage (optional)</label><input id="axA" autocomplete="off" value="${esc(x.anl)}"></div></div><label for="axP">Projektnummer (optional)</label><input id="axP" autocomplete="off" value="${esc(x.prj || '')}"><label for="axK">Art</label><select id="axK">${['IBN', 'Service', 'Wartung', 'Bereitschaft', 'Sonstiges'].map(a => `<option${a === x.art ? ' selected' : ''}>${a}</option>`).join('')}</select><p class="mut">Danach kannst du Berichte, Checklisten, Arbeitsnachweise und Messwerte dazu ablegen, zum Beispiel als PDF, Word oder Excel.</p><div class="msg" id="axM" role="alert"></div></div>`,
    [
      ...(neu
        ? []
        : [
            [
              'Löschen',
              'ghost',
              async () => {
                const F = (W_.arz || {})['x:' + x.id] || [];
                if (
                  (await ask(
                    'Eintrag löschen?',
                    `<p><b>${esc(x.n)}</b>${F.length ? ' mit ' + (F.length === 1 ? 'einer Datei' : F.length + ' Dateien') : ''} wird aus der App gelöscht.</p>`,
                    [
                      ['nein', 'Behalten', 'pri'],
                      ['ja', 'Löschen']
                    ]
                  )) !== 'ja' ||
                  !KEY
                )
                  return;
                for (const f of F) queue(() => kdel('x:' + f.id));
                delete (W_.arz || {})['x:' + x.id];
                W_.arx = W_.arx.filter(q => q !== x);
                saveW();
                closeFull();
                arZu();
                renderAbl();
              }
            ]
          ]),
      [
        'Speichern',
        'pri',
        () => {
          const n = $('axN').value.trim(),
            v = $('axV').value,
            b = $('axB').value || v,
            m = $('axM');
          if (!n) {
            m.textContent = 'Bitte den Kunden eintragen.';
            return;
          }
          if ($('fuIn').querySelector('.dtx.bad') || !/^\d{4}-\d\d-\d\d$/.test(v)) {
            m.textContent = 'Bitte den Beginn eintragen, zum Beispiel 01.03.2025.';
            return;
          }
          if (b < v) {
            m.textContent = 'Das Ende liegt vor dem Beginn.';
            return;
          }
          Object.assign(x, {
            n,
            v,
            b,
            o: $('axO').value.trim(),
            anl: $('axA').value.trim(),
            prj: $('axP').value.trim(),
            art: $('axK').value
          });
          if (neu) (W_.arx = W_.arx || []).push(x);
          saveW();
          closeFull();
          AR.y = v.slice(0, 4);
          AR.q = '';
          $('arQ').value = '';
          AR.f = '';
          renderAbl();
          arAuf('x:' + x.id);
        }
      ]
    ]
  );
}
$('arN').onclick = () => arForm();
$('arZ').onclick = e => {
  const b = e.target.closest('[data-m]');
  if (b) {
    AR.m = b.dataset.m;
    renderAbl();
  }
};
$('arY').onclick = e => {
  const b = e.target.closest('[data-y]');
  if (!b) return;
  const J = arJahre(arListe()),
    i = J.indexOf(String(AR.y)) + +b.dataset.y;
  if (J[i]) {
    AR.y = J[i];
    renderAbl();
  }
};
$('arF').onclick = e => {
  const b = e.target.closest('[data-f]');
  if (b) {
    AR.f = W_.arf = b.dataset.f;
    saveW();
    renderAbl();
  }
};
let arQT = 0;
$('arQ').oninput = () => {
  clearTimeout(arQT);
  arQT = setTimeout(() => {
    AR.q = $('arQ').value;
    renderAbl();
  }, 150);
};
$('arB').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.k) return arAuf(b.dataset.k);
  const m = $('arm-' + AR.y + '-' + pad(b.dataset.mo));
  if (m) m.scrollIntoView({ behavior: 'smooth', block: 'start' });
};
$('arL').onclick = e => {
  const b = e.target.closest('[data-k]');
  if (b) arAuf(b.dataset.k);
};
addEventListener('keydown', e => {
  if (e.key === 'Escape' && AR.k && $('full').hidden && $('dlg').hidden) arZu();
});
const arGeh = () => {
  AR.m = 'z';
  AR.neu = true;
  view('abl');
};
$('arGo').onclick = arGeh;
// ---------- Plantafel und Archiv: bekannte Anlage erkennen und das nächste Dokument vorbereiten ----------
const vK = a =>
    suN(a)
      .replace(/\b(gmbh|ag|kg|se|co|ltd|inc|spa|sa|sas|ab|nv|bv)\b/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim(),
  vZ = a => suN(a).replace(/[^a-z0-9]/g, ''),
  vKd = (a, b) => {
    a = vK(a);
    b = vK(b);
    return a.length > 2 && b.length > 2 && (a === b || (' ' + a + ' ').includes(' ' + b + ' ') || (' ' + b + ' ').includes(' ' + a + ' '));
  };
// Gleiche Anlage: Kunde und Anlagennummer (oder Projektnummer) passen und widersprechen sich nicht
const vAnl = (a, b) => {
  const k = vKd(a.n, b.n),
    A = vZ(a.anl),
    B = vZ(b.anl),
    P = vZ(a.prj),
    Q = vZ(b.prj),
    x = !!A && A === B,
    y = !!P && P === Q;
  if (A && B && !x) return false;
  if (P && Q && !y) return false;
  return (x && y) || (k && (x || y));
};
const vDok = x => (x.D.filter(d => d.tpl && d.kind !== 'bereit').length ? 1 : x.f.some(f => /\.(docx|dotx|pdf)$/i.test(f.name)) ? 2 : 0);
function frueher(p, L) {
  L = (L || arListe()).filter(x => x.von && x.bis < (p.v || today()) && !(x.t && x.t.vor && x.t.vor.pid === p.id));
  const A = L.filter(x => vAnl(p, x)),
    K = L.filter(x => vKd(p.n, x.n));
  return A.length
    ? { art: 'anlage', L: A, q: A.find(x => vDok(x) === 1) || A.find(vDok) || null }
    : K.length
      ? { art: 'kunde', L: K, q: null }
      : null;
}
const VART = { IBN: 'ibn', Service: 'service', Wartung: 'wartung' },
  vName = k => (k === 'wartung' ? 'Wartungscheckliste' : k === 'ibn' ? 'IBN-Bericht' : 'Servicebericht'),
  vTage = k => Math.round((Date.parse(k + 'T12:00Z') - Date.parse(today() + 'T12:00Z')) / 864e5);
const vFertig = p => !!p.vb && W_.list.some(t => t.id === p.vb.t);
function vListe(tage) {
  if (!PL || !W_) return [];
  const h = today(),
    L = arListe();
  return PL.liste()
    .filter(p => !p.k && p.b >= h && vTage(p.v) <= tage && !vFertig(p) && !p.vx)
    .sort((a, b) => (a.v < b.v ? -1 : 1))
    .map(p => ({ p, f: frueher(p, L) }))
    .filter(x => x.f);
}
const vZuletzt = x => `${x.arten.length ? x.arten.join(', ') + ' ' : ''}${arVB(x)}`;
function renderVor() {
  const b = $('vorCard');
  if (!b) return;
  const L = W_ && KEY ? vAlle(45).slice(0, 3) : [];
  b.hidden = !L.length;
  b.innerHTML = L.map(({ p, f }) => {
    if (!f) f = { L: [] };
    const k = VART[p.art],
      an = f.art === 'anlage',
      n = vTage(p.v),
      x = f.q || f.L[0];
    return `<div class="vo${n <= 1 && an && f.q && k ? ' bald' : ''}"><div class="vt${n > 1 ? '' : ' w'}">${n > 1 ? `in<b>${n}</b>Tagen` : n === 1 ? 'Morgen' : n === 0 ? 'Heute' : 'Läuft'}</div><div class="vx"><h2>${esc(p.n)}</h2><p><b>${esc([p.o, p.anl && 'Anlage ' + p.anl].filter(Boolean).join(', '))}</b></p><p class="mut">${esc(p.art)} vom ${esc(arVB({ von: p.v, bis: p.b }))}. ${!x ? '' : an ? `An dieser Anlage warst du zuletzt: ${esc(vZuletzt(x))}.` : `Bei diesem Kunden warst du schon: ${esc(vZuletzt(x))}${x.anl ? ', Anlage ' + esc(x.anl) : ''}.${p.anl || p.prj ? '' : ' Trag die Anlagennummer ein, dann erkennt die App dieselbe Anlage.'}`}</p></div>${!x ? '' : `<div class="row">${an && f.q && k ? `<button class="${n <= 1 ? 'pri' : ''}" data-v="ja" data-p="${esc(p.id)}">${vName(k)} vorbereiten</button>` : ''}<button class="ghost" data-v="alt" data-k="${esc(x.key)}">Alte Unterlagen</button>${!an ? `<button class="ghost" data-v="edit" data-p="${esc(p.id)}">Einsatz ergänzen</button>` : n > 1 && f.q && k ? `<button class="ghost" data-v="ics" data-p="${esc(p.id)}">Im Kalender erinnern</button>` : ''}<button class="ghost" data-v="weg" data-p="${esc(p.id)}">Ausblenden</button></div>`}</div>`;
  }).join('');
}
$('vorCard').onclick = async e => {
  const b = e.target.closest('[data-v]');
  if (!b) return;
  const D = b.dataset,
    p = D.p && PL.liste().find(q => q.id === D.p);
  if (D.v === 'alt') {
    arGeh();
    return arAuf(D.k);
  }
  if (!p) return;
  if (D.v === 'ja') return vorbereiten(p);
  if (D.v === 'edit') return PL.form(p.id);
  if (D.v === 'ics') return vKal(p);
  p.vx = 1;
  saveW();
  renderVor();
};
function vKal(p) {
  const d = new Date(p.v + 'T17:00');
  d.setDate(d.getDate() - 1);
  const z = d.toLocaleDateString('sv').replace(/-/g, ''),
    s = x => String(x).replace(/([\\,;])/g, '\\$1');
  download(
    'Vorbereitung ' + safeName(p.n) + '.ics',
    new Blob(
      [
        [
          'BEGIN:VCALENDAR',
          'VERSION:2.0',
          'PRODID:-//Service Tool//DE',
          'BEGIN:VEVENT',
          'UID:vor-' + p.id + '@ims',
          'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''),
          'DTSTART:' + z + 'T170000',
          'DTEND:' + z + 'T171000',
          'SUMMARY:' + s('Morgen ' + p.art + ' bei ' + p.n + ': Dokument vorbereiten'),
          'DESCRIPTION:' + s('Service Tool öffnen. Die App fragt dann, ob sie das Dokument mit den offenen Punkten vorbereiten soll.'),
          'BEGIN:VALARM',
          'ACTION:DISPLAY',
          'DESCRIPTION:Dokument vorbereiten',
          'TRIGGER:PT0M',
          'END:VALARM',
          'END:VEVENT',
          'END:VCALENDAR',
          ''
        ].join('\r\n')
      ],
      { type: 'text/calendar' }
    )
  );
}
// Der nächste geplante Einsatz steht immer da, auch bei neuen Kunden
function vAlle(t) {
  const L = vListe(t),
    h = today(),
    p =
      PL &&
      PL.liste()
        .filter(p => !p.k && p.v >= h && vTage(p.v) <= t && !p.vx)
        .sort((a, b) => (a.v < b.v ? -1 : 1))[0];
  return p && !L.some(x => x.p.id === p.id) ? [{ p, f: null }, ...L].sort((a, b) => (a.p.v < b.p.v ? -1 : 1)) : L;
}
// Einen Tag vorher (und solange der Einsatz läuft) fragen
async function vorFrage() {
  if (!KEY || !W_ || !$('dlg').hidden || !$('full').hidden) return;
  const x = vListe(1).find(({ p, f }) => f.art === 'anlage' && f.q && VART[p.art] && p.vs !== today());
  if (!x) return;
  const { p, f } = x,
    k = VART[p.art];
  const v = await ask(
    vTage(p.v) === 1 ? 'Morgen geht es los' : vTage(p.v) === 0 ? 'Heute geht es los' : 'Dokument vorbereiten?',
    `<p><b>${esc(p.n)}</b>${p.anl ? ', Anlage ' + esc(p.anl) : ''}<br>${esc(p.art)} vom ${esc(arVB({ von: p.v, bis: p.b }))}</p><p>An dieser Anlage warst du schon: ${esc(vZuletzt(f.q))}. Soll ich ${k === 'wartung' ? 'die Wartungscheckliste' : 'den ' + vName(k)} mit den Anlagendaten und den offenen Punkten von damals vorbereiten?</p><p class="mut">Den Arbeitsnachweis (XFDF) kannst du später laden.</p>`,
    [
      ['ja', 'Ja, vorbereiten', 'pri'],
      ['spaeter', 'Später fragen'],
      ['nein', 'Nein, nicht für diesen Einsatz']
    ]
  );
  if (!KEY) return;
  if (v === 'ja') return vorbereiten(p);
  if (v === 'nein') p.vx = 1;
  else p.vs = today();
  saveW();
  renderVor();
}
// Nur Daten der Anlage: keine Zeiten, keine Ansprechpartner, keine alten Texte, Bilder oder Haken
const VKEY = new Set(['firma', 'projanl', 'bez', 'adresse', 'strasse', 'ort', 'land', 'projekt', 'anlage', 'betreiber', 'typ', 'liefer']),
  VSER = /serien|serial/i;
async function vorLesen(x, k) {
  const D = x.D.filter(d => d.tpl && d.kind !== 'bereit'),
    V = await vorl();
  if (D.length) {
    const w = k === 'wartung',
      d = D.find(d => (d.kind === 'wartung') === w) || D[0];
    return withDoc(d.id, async () => {
      const { blob } = await buildDocx(),
        r = AN.auswerten(await AN.docxSecs(new Uint8Array(await blob.arrayBuffer())), V.fix),
        v = {};
      let ser = '';
      for (const q of S.points) {
        const s = ZT.srcFor(q),
          t = ((S.ans[q.id] || {}).text || '').trim();
        if (!t) continue;
        if (VKEY.has(s) && !v[s]) v[s] = t;
        if (VSER.test(q.label) && !ser) ser = t;
      }
      const e = S.eid && ZT.ein(S.eid),
        y = e ? ZT.src(e) : {};
      for (const s of VKEY) if (!v[s] && y[s]) v[s] = y[s];
      const an = S.points.find(p => p.virt);
      return {
        grp: AN.stichpunkte(r),
        v,
        ser,
        lang: S.lang,
        mess: await messRows(),
        vals: an && vals(an).some(q => q != null) ? [...vals(an)] : null,
        name: vName(d.kind)
      };
    });
  }
  let f = null,
    r = null,
    err = '';
  for (const q of x.f.filter(f => /\.(docx|dotx|pdf)$/i.test(f.name))) {
    try {
      const b = await getB('x:' + q.id),
        s = /\.pdf$/i.test(q.name) ? await AN.pdfSecs(b, V.titel) : await AN.docxSecs(b);
      if (!s.some(z => z.h)) continue;
      const o = AN.auswerten(s, V.fix);
      if (!f || o.wartung === (k === 'wartung')) {
        f = q;
        r = o;
        if (o.wartung === (k === 'wartung')) break;
      }
    } catch (e) {
      err = fehlerText(e);
    }
  }
  if (!f) throw new IMSFehler('In den alten Unterlagen ist kein lesbarer Bericht und keine Checkliste von IMS.' + (err ? ' ' + err : ''));
  const h = r.kopf || {},
    v = {};
  if (h.kunde) v.firma = h.kunde;
  if (h.projekt) v[/\//.test(h.projekt) ? 'projanl' : 'projekt'] = h.projekt;
  if (h.anlage) v.anlage = h.anlage;
  if (h.typ) v.bez = v.typ = h.typ;
  return {
    grp: AN.stichpunkte(r),
    v,
    ser: '',
    lang: /maintenance|commissioning|service report/i.test((r.titel || []).join(' ')) ? 'en' : 'de',
    mess: [],
    vals: null,
    name: f.name
  };
}
let vLauf = false;
async function vorbereiten(p) {
  if (vLauf) return;
  const k = VART[p.art],
    f = frueher(p);
  if (!k || !f || !f.q) return;
  if (!langsOf(k).length) {
    await ask('Vorlage fehlt', '<p>Lade zuerst unter „Mehr“ dein Vorlagenpaket.</p>', [['ok', 'Verstanden', 'pri']]);
    return;
  }
  vLauf = true;
  full('Dokument wird vorbereitet', '<p class="mut">Lese den letzten Stand der Anlage …</p>');
  try {
    flushMeta();
    await saveQ;
    const x = f.q,
      o = await vorLesen(x, k);
    if (!KEY) return;
    const L = langsOf(k),
      lang = L.includes(o.lang) ? o.lang : L[0],
      anl = p.anl || x.anl || '',
      prj = p.prj || x.prj || '';
    await newTrip(true);
    const t = trip();
    t.n = 1;
    await newDoc({ kind: k, lang });
    if (!KEY) return;
    S.vk = [p.n, prj, anl].join('|');
    t.vor = {
      pid: p.id,
      n: p.n,
      anl,
      prj,
      v: p.v,
      b: p.b,
      nm: safeName(['Vorbereitet', p.n.split(/\s+/).slice(0, 2).join(' '), anl].filter(Boolean).join(' '))
    };
    t.name = t.vor.nm;
    const v = { ...o.v };
    if (!v.firma || !vKd(p.n, v.firma)) v.firma = p.n;
    if (anl) v.anlage = anl;
    if (prj) v.projekt = prj;
    if (prj || anl) v.projanl = [prj, anl].filter(Boolean).join(' / ');
    if (!v.bez && x.typ) v.bez = x.typ;
    v.auftrag = p.auf || '';
    v.monat = p.v.slice(5, 7) + '/' + p.v.slice(0, 4);
    v.tech = mich().voll;
    let n = 0;
    for (const q of S.points) {
      const s = ZT.srcFor(q),
        w = (s && v[s]) || (VSER.test(q.label) && o.ser) || '';
      if (!w) continue;
      const a = A(q.id);
      if ((a.text || '').trim()) continue;
      a.text = w;
      a.auto = w;
      a.vor = 1;
      n++;
    }
    const q = S.points.find(p => p.virt),
      mk = Object.keys(W_.anl || {}).find(z => {
        const [a, b, c] = z.split('|');
        return vAnl({ n: p.n, anl, prj }, { n: a, prj: b, anl: c });
      }),
      vl = o.vals || (mk && W_.anl[mk]);
    if (q && vl) {
      A(q.id).vals = q.rows.map((_, i) => vl[i] ?? null);
      applyAnl();
    }
    altD = {
      did: S.did,
      name: o.name,
      d: arD(x.bis),
      grp: o.grp.map(g => ({ ...g, p: g.p.map(z => ({ ...z, an: SELG.test(g.art) })) })),
      mess: o.mess || [],
      neu: [],
      sel: {},
      einheit: 'mm',
      tol: '',
      notiz: ''
    };
    const u = uebN();
    altSave();
    if (u) altUeb();
    p.vb = { t: t.id, at: today() };
    saveW();
    saveMeta();
    syncDoc();
    closeFull();
    setFocus(false);
    renderAll();
    view('fill');
    await ask(
      vName(k) + ' ist vorbereitet',
      `<p><b>${esc(p.n)}</b>${anl ? ', Anlage ' + esc(anl) : ''}</p><ul><li>${n === 1 ? '1 Angabe' : n + ' Angaben'} zur Anlage übernommen</li><li>${u ? (u === 1 ? '1 offener Punkt' : u + ' offene Punkte') + ' vom ' + esc(arD(x.bis)) + ' eingetragen' : 'Beim letzten Mal war nichts offen'}</li>${q && vl ? '<li>Ausstattung der Anlage übernommen</li>' : ''}</ul><p class="mut">Lade den Arbeitsnachweis (XFDF und PDF), sobald du ihn hast. Die App ordnet ihn diesem Dokument zu.</p>`,
      [['ok', 'Verstanden', 'pri']]
    );
  } catch (e) {
    if (KEY) {
      closeFull();
      await ask('Nicht vorbereitet', `<p>${esc(fehlerText(e))}</p>`, [['ok', 'Schließen', 'pri']]);
    }
  } finally {
    vLauf = false;
  }
}
// Später geladener Arbeitsnachweis: zum vorbereiteten Dokument, auch wenn gerade ein anderer Auftrag offen ist
const vOffen = t => !!t && !!t.vor && !t.fertig && t.docs.some(d => !d.eid && d.kind !== 'bereit'),
  vXf = id => {
    const e = ZT.ein(id),
      x = e && ZT.src(e);
    return x ? { n: x.firma, anl: x.anlage, prj: x.projekt } : null;
  };
async function vorZu(ids) {
  if (add && add.kind) return;
  const x = ids.length === 1 && vXf(ids[0]);
  if (!x) return;
  const t = trip(),
    pa = q => vAnl(q.vor, x) || (!q.vor.anl && !q.vor.prj && vKd(q.vor.n, x.n)),
    z = W_.list
      .filter(vOffen)
      .filter(pa)
      .sort((a, b) => Math.abs(vTage(a.vor.v)) - Math.abs(vTage(b.vor.v)))[0];
  if (z) {
    if (z !== t) await openTrip(z.id);
    const d = z.docs.find(d => !d.eid && d.kind !== 'bereit');
    if (d && d.id !== S.did) await openDoc(d.id);
    return;
  }
  if (vOffen(t)) {
    const v = await ask(
      'Passt der Arbeitsnachweis?',
      `<p>Vorbereitet ist <b>${esc(t.vor.n)}${t.vor.anl ? ', Anlage ' + esc(t.vor.anl) : ''}</b>.<br>Der Arbeitsnachweis ist für <b>${esc(x.n || 'unbekannt')}${x.anl ? ', Anlage ' + esc(x.anl) : ''}</b>.</p>`,
      [
        ['neu', 'Neuen Auftrag anlegen', 'pri'],
        ['da', 'Trotzdem hier verwenden']
      ]
    );
    if (KEY && v !== 'da') await newTrip(true);
  }
}

function ablLock() {
  OR.h = null;
  OR.ok = false;
  OR.lauf = false;
  OR.msg = '';
  clearTimeout(abT);
  AB.n++;
  for (const u of AB.url) URL.revokeObjectURL(u);
  AB.url = [];
  AB.j = AB.k = AB.d = '';
  AR.n++;
  for (const u of Object.values(AR.cov)) if (u) URL.revokeObjectURL(u);
  Object.assign(AR, { m: 'z', y: 0, q: '', f: '', k: '', cov: {}, neu: true });
  $('arQ').value = '';
  document.body.classList.remove('auswahl');
  for (const i of ['arB', 'arL', 'arD', 'arF', 'arY']) $(i).innerHTML = '';
  $('vorCard').hidden = true;
  $('vorCard').innerHTML = '';
  for (const i of ['abKopf', 'abW', 'abB', 'ordHin']) $(i).innerHTML = '';
}
$('abGo').onclick = () => view('abl');
$('abBack').onclick = () => view('set');
LAP.addEventListener('change', () => {
  if (KEY && W_) {
    renderAbl();
    renderOrd();
  }
});
