/* IMS IBN & Bericht 2.18 – Wortdatenbank: eigene Fachwörter, Englisch dazu, Hörfehler. Lernt aus Korrekturen, liegt verschlüsselt auf dem Gerät. */
// W_.wort: {klein: Schreibweise}, W_.regel: {falsch klein: [falsch, richtig, wie oft geholfen]}, W_.fach: [[Deutsch, Englisch]], W_.own: Wörter, die so bleiben
const wdbK = t =>
    String(t || '')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim(),
  wdbMAX = 5000;
const wdbWorte = () =>
  W_
    ? [...new Set([...Object.values(W_.wort || {}), ...FW.liste(W_.fach).map(x => x.a), ...Object.values(W_.regel || {}).map(r => r[1])])]
    : [];
let wdbR = null,
  wdbNein = new Set();
function wdbLaden() {
  wdbR = null;
  KO.setOwn(W_ && W_.own);
  KO.setFach(wdbWorte(), W_ ? [...FW.liste(W_.fach).map(x => x.b)] : []);
  xKey = '';
  korrExtra();
}
const wdbZahl = () => ({ f: new Set(wdbWorte().map(wdbK)).size, r: Object.keys(W_.regel || {}).length });
function wortKnopf() {
  const n = W_ ? wdbZahl() : { f: 0, r: 0 };
  $('wdbZ').textContent =
    n.f +
    ' Fachwörter, ' +
    (n.r === 1 ? '1 gemerkter Hörfehler' : n.r + ' gemerkte Hörfehler') +
    '. Hilft beim Diktieren und Schreiben, nur auf deinen Geräten.';
}
// Gemerkte Hörfehler im Text ersetzen. Nur ganze Wörter; das Wort, an dem gerade geschrieben wird, bleibt in Ruhe
function wdbRegeln() {
  if (wdbR) return wdbR;
  const R = Object.values((W_ && W_.regel) || {})
    .filter(r => r && r[0] && r[1])
    .sort((a, b) => b[0].length - a[0].length);
  wdbR = R.length
    ? {
        m: new Map(R.map(r => [wdbK(r[0]), r])),
        re: new RegExp(
          '(?<![\\p{L}\\p{N}])(?:' +
            R.map(r =>
              r[0]
                .trim()
                .split(/\s+/)
                .map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
                .join('\\s+')
            ).join('|') +
            ')(?![\\p{L}\\p{N}])',
          'giu'
        )
      }
    : { m: new Map(), re: null };
  return wdbR;
}
function wdbErsetze(t, skip) {
  const R = wdbRegeln(),
    ch = [];
  if (!R.re || !t) return { text: t, ch };
  const text = t.replace(R.re, (m, at) => {
    if (skip != null && skip >= at && skip <= at + m.length) return m;
    const r = R.m.get(wdbK(m));
    if (!r || r[1] === m) return m;
    const zu =
      /^\p{Lu}/u.test(m) && /^\p{Ll}/u.test(r[1]) && /(^|[.!?\n]\s*)$/.test(t.slice(0, at)) ? r[1][0].toUpperCase() + r[1].slice(1) : r[1];
    if (zu !== m) {
      ch.push([m, zu, 'r']);
      r[2] = (r[2] || 0) + 1;
    }
    return zu;
  });
  return { text, ch };
}
function wdbMerk(falsch, richtig) {
  const f = falsch.replace(/\s+/g, ' ').trim(),
    r = richtig.replace(/\s+/g, ' ').trim(),
    k = wdbK(f);
  if (!k || !r || (k === wdbK(r) && f === r)) return false;
  const R = W_.regel || (W_.regel = {});
  // Keine Kreise: was einmal richtig ist, darf nicht zugleich als falsch gelten
  for (const q in R) if (wdbK(R[q][1]) === k) R[q][1] = r;
  delete R[wdbK(r)];
  if (Object.keys(R).length >= wdbMAX) return false;
  R[k] = [f, r, 0];
  if (W_.own) W_.own = W_.own.filter(w => w !== k);
  saveW();
  wdbLaden();
  return true;
}
function wdbVergiss(falsch) {
  if (W_.regel) delete W_.regel[wdbK(falsch)];
  saveW();
  wdbLaden();
}
// ---------- Lernen: Was hast du an einem Text von Hand verbessert? ----------
let wdbAlt = null;
const wdbW = t => String(t || '').match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || [];
function wdbDiff(a, b) {
  // ein bis zwei Wörter gegen ein bis zwei Wörter, mit gleichen Nachbarn
  const A = wdbW(a),
    B = wdbW(b),
    o = [];
  if (!A.length || !B.length || A.length > 600 || B.length > 600) return o;
  const n = A.length,
    m = B.length,
    L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  if (L[0][0] < Math.min(n, m) * 0.5 && n > 2) return o;
  let i = 0,
    j = 0,
    x = [],
    y = [];
  const ab = () => {
    if (x.length && y.length && x.length < 3 && y.length < 3) o.push([x.join(' '), y.join(' ')]);
    x = [];
    y = [];
  };
  while (i < n || j < m) {
    if (i < n && j < m && A[i] === B[j]) {
      ab();
      i++;
      j++;
    } else if (j >= m || (i < n && L[i + 1][j] >= L[i][j + 1])) x.push(A[i++]);
    else y.push(B[j++]);
  }
  ab();
  return o;
}
function wdbStart() {
  const p = cur();
  wdbAlt = p && korrOn(p) && p.lay !== 'g' ? { pid: p.id, did: S.did, t: A(p.id).text || '' } : null;
}
function wdbEnde() {
  const v = wdbAlt;
  wdbAlt = null;
  if (!v || !W_ || !KO.ready() || v.did !== S.did) return;
  const p = S.points.find(q => q.id === v.pid),
    t = p && S.ans[p.id] && S.ans[p.id].text;
  if (!t || t === v.t) return;
  const F = new Set(wdbWorte().map(wdbK)),
    R = W_.regel || {},
    fr = [];
  for (const [a, b] of wdbDiff(v.t, t)) {
    const ka = wdbK(a),
      kb = wdbK(b);
    if (ka === kb || /\d/.test(b) || a.length < 3 || b.length < 3 || F.has(ka) || R[ka] || wdbNein.has(ka + '|' + kb) || !KO.nah(a, b))
      continue;
    const bek = w => w.split(' ').every(q => KO.kennt(q));
    if (F.has(kb) && !bek(a)) {
      if (wdbMerk(a, b)) haken('Gemerkt: ' + a + ' wird zu ' + b);
    } else if (bek(b) || F.has(kb)) fr.push([a, b]);
  }
  if (fr.length) {
    const g = kLast && kLast.did === S.did ? kLast : { pid: p.id, did: S.did, label: p.label, ch: [], un: [], nav: 0 };
    g.lr = fr.slice(0, 2);
    g.nav = 0;
    kLast = g;
    renderKorr();
  }
  // Ein unbekanntes Wort, das du an drei Stellen so stehen lässt, gilt ab dann als richtig
  const wz = W_.wz || (W_.wz = {});
  let neu = 0;
  for (const w of new Set(wdbW(t))) {
    const k = wdbK(w);
    if (w.length < 4 || /\d/.test(w) || F.has(k) || !KO.offen(w)) continue;
    const z = wz[k] || (wz[k] = []),
      s = (S.did + p.id).slice(0, 60);
    if (!z.includes(s)) z.push(s);
    if (z.length >= 3) {
      delete wz[k];
      (W_.wort = W_.wort || {})[k] = w;
      neu++;
    }
  }
  const K = Object.keys(wz);
  for (const k of K.slice(0, Math.max(0, K.length - 400))) delete wz[k];
  if (neu) wdbLaden();
  if (neu || K.length) saveW();
}
$('ans').addEventListener('focus', wdbStart);
$('ans').addEventListener('blur', () =>
  setTimeout(() => {
    if (KEY && document.activeElement !== $('ans')) wdbEnde();
  }, 30)
);
// ---------- Seite: füttern, suchen, ändern, sichern ----------
function wdbListe() {
  const M = new Map(),
    z = d => {
      const k = wdbK(d);
      if (!M.has(k)) M.set(k, { d, e: '', v: [], own: false });
      return M.get(k);
    };
  for (const x of FW.liste(W_.fach)) {
    const q = z(x.a);
    q.e = x.b;
    if (x.own) q.own = true;
  }
  for (const k in W_.wort || {}) {
    const q = z(W_.wort[k]);
    q.d = W_.wort[k];
    q.own = true;
  }
  for (const w of W_.own || []) z(w).own = true;
  for (const k in W_.regel || {}) {
    const r = W_.regel[k],
      q = z(r[1]);
    q.v.push(r[0]);
    q.own = true;
  }
  return [...M.values()].sort((a, b) => a.d.localeCompare(b.d, 'de'));
}
function wdbSetz(x, alt) {
  const k = wdbK(x.d);
  if (!k) return;
  const fest = FW.liste([]).some(q => wdbK(q.a) === k && q.b === x.e);
  if (alt && wdbK(alt) !== k) wdbLoe(alt);
  (W_.wort = W_.wort || {})[k] = x.d.trim();
  W_.own = (W_.own || []).filter(w => w !== k);
  W_.fach = (W_.fach || []).filter(q => wdbK(q[0]) !== k);
  if (x.e && !fest) W_.fach.push([x.d.trim(), x.e.trim()]);
  const R = W_.regel || (W_.regel = {});
  if (x.v) {
    for (const q in R) if (wdbK(R[q][1]) === k) delete R[q];
    for (const f of x.v) {
      const g = wdbK(f);
      if (g && g !== k && !(W_.wort || {})[g]) R[g] = [f.trim(), x.d.trim(), 0];
    }
  }
}
function wdbLoe(d) {
  const k = wdbK(d);
  if (W_.wort) delete W_.wort[k];
  W_.own = (W_.own || []).filter(w => w !== k);
  W_.fach = (W_.fach || []).filter(q => wdbK(q[0]) !== k);
  for (const q in W_.regel || {}) if (wdbK(W_.regel[q][1]) === k) delete W_.regel[q];
}
// Zeilen lesen: Deutsch ; Englisch ; falsch verstanden (mehrere mit Komma oder |). Auch Deutsch = Englisch
function wdbLies(rows) {
  const o = [],
    da = new Set();
  for (const r0 of rows) {
    let r = (Array.isArray(r0) ? r0 : [r0]).map(c => String(c ?? '').trim());
    if (r.filter(Boolean).length === 1 && r[0]) r = r[0].split(/\t|\s*;\s*|\s+=\s+|\s+[–-]\s+/).map(c => c.trim());
    const d = (r[0] || '').replace(/^[-•*]\s*/, ''),
      k = wdbK(d);
    if (!d || d.length > 60 || /^(deutsch|german|fachwort|wort|begriff)$/i.test(d) || !/\p{L}{2}/u.test(d) || da.has(k)) continue;
    da.add(k);
    o.push({
      d,
      e: (r[1] || '').slice(0, 80),
      v: (r[2] || '')
        .split(/\s*[|,]\s*/)
        .filter(Boolean)
        .slice(0, 12)
    });
  }
  return o;
}
async function wdbDatei(f) {
  const ab = await f.arrayBuffer();
  if (/\.xls[xm]$/i.test(f.name)) return parseXlsx(ab);
  if (/\.do[ct][xm]$/i.test(f.name)) {
    const x = (await openDocx(new Uint8Array(ab))).xml;
    return { text: txtOf(kid(x.documentElement, 'body')) };
  }
  if (/\.(csv|txt|tsv)$/i.test(f.name) || /^text\//.test(f.type)) return parseCsv(decodeText(ab));
  throw new IMSFehler('Bitte eine Excel-, CSV-, Text- oder Word-Datei wählen');
}
let wdbAuf = '';
function wortDb(suche) {
  if (!W_) return;
  let ed = null,
    nurE = false;
  const Z = () => {
    const q = wdbK($('wdS').value),
      L = wdbListe().filter(x => (!nurE || x.own) && (!q || [x.d, x.e, ...x.v].some(t => wdbK(t).includes(q))));
    $('wdL').innerHTML =
      L.slice(0, 400)
        .map(
          x =>
            `<li><button data-w="${esc(x.d)}"><b data-nt="1">${esc(x.d)}</b>${x.e ? `<small lang="en" data-nt="1">${esc(x.e)}</small>` : ''}${x.v.length ? `<small>Auch gehört als: <span data-nt="1">${esc(x.v.join(', '))}</span></small>` : ''}</button>${x.own ? `<button class="x" data-l="${esc(x.d)}" aria-label="${esc(x.d)} löschen">✕</button>` : ''}</li>`
        )
        .join('') || '<li><span class="mut">Nichts gefunden.</span></li>';
    const n = wdbZahl();
    $('wdN').textContent = n.f + ' Fachwörter, ' + (n.r === 1 ? '1 gemerkter Hörfehler' : n.r + ' gemerkte Hörfehler');
  };
  full(
    'Wortdatenbank',
    `<p class="mut">Je mehr Wörter du eingibst, desto besser versteht die App dein Diktat. Hörfehler ersetzt sie beim Schreiben, du kannst jede Änderung mit einem Tipp zurücknehmen.</p>
  <h3 id="wdT">Neues Wort</h3><label for="wdA">Fachwort</label><input id="wdA" autocomplete="off" autocapitalize="words" placeholder="z. B. Messbügel"><label for="wdB">Englisch (optional)</label><input id="wdB" lang="en" autocomplete="off" autocapitalize="off"><label for="wdV">Wird falsch verstanden als (optional)</label><input id="wdV" autocomplete="off" autocapitalize="off" placeholder="z. B. Messbübel, Mess Bügel"><p class="msg" id="wdM" role="status"></p><div class="row"><button class="pri" id="wdOk">Eintragen</button><button id="wdX" class="ghost" hidden>Abbrechen</button></div>
  <details class="more" id="wdD"><summary>Viele Wörter auf einmal</summary><p class="mut">Eine Zeile je Wort: Deutsch; Englisch; falsch verstanden. Englisch und Hörfehler dürfen fehlen.</p><textarea id="wdP" rows="5" placeholder="Strahler; X-ray source; Straler&#10;Nullabgleich; zero adjustment"></textarea><div class="row"><button id="wdPo">Einlesen</button><label class="drop">Datei laden (Excel, CSV, Text)<input type="file" id="wdF" accept=".xlsx,.xlsm,.csv,.txt,.tsv,text/plain,text/csv"></label></div></details>
  <details class="more" id="wdC"><summary>Wörter aus Texten sammeln</summary><p class="mut">Die App sucht Wörter, die sie noch nicht kennt. Du wählst aus, was in die Datenbank soll.</p><div class="row"><button data-sa="1">Aus diesem Auftrag</button><label class="drop">Aus Dateien (Word, Text)<input type="file" id="wdQ" multiple accept=".docx,.dotx,.docm,.txt,text/plain"></label></div></details>
  <h3>Alle Wörter</h3><p class="mut" id="wdN"></p><input id="wdS" type="search" placeholder="Suchen" aria-label="Wörter suchen" autocomplete="off" value="${esc(suche || '')}"><label class="chk"><input type="checkbox" id="wdE"><span>Nur eigene Einträge</span></label><ul class="etl wdl" id="wdL"></ul>`,
    [
      ['Sichern (CSV)', '', () => wdbSichern()],
      [
        'Fertig',
        'pri',
        () => {
          closeFull();
          renderAll();
        }
      ]
    ]
  );
  const frei = () => {
    ed = null;
    for (const i of ['wdA', 'wdB', 'wdV']) $(i).value = '';
    $('wdT').textContent = 'Neues Wort';
    $('wdOk').textContent = 'Eintragen';
    $('wdX').hidden = true;
  };
  const fertig = (t, neu) => {
    saveW();
    wdbLaden();
    $('wdM').textContent = t;
    Z();
  };
  Z();
  $('wdS').oninput = Z;
  $('wdE').onchange = e => {
    nurE = e.target.checked;
    Z();
  };
  $('wdX').onclick = frei;
  $('wdOk').onclick = () => {
    const d = $('wdA').value.replace(/\s+/g, ' ').trim(),
      e = $('wdB').value.trim(),
      v = $('wdV')
        .value.split(/\s*[,;|]\s*/)
        .map(x => x.trim())
        .filter(Boolean);
    if (d.length < 2) {
      $('wdM').textContent = 'Bitte das Fachwort eintragen.';
      $('wdA').focus();
      return;
    }
    const b = v.find(x => wdbK(x) === wdbK(d));
    if (b) {
      $('wdM').textContent = '„' + b + '“ ist das richtige Wort und kann nicht zugleich falsch sein.';
      return;
    }
    const F = v.find(x => wdbListe().some(q => wdbK(q.d) === wdbK(x)));
    if (F) {
      $('wdM').textContent = '„' + F + '“ steht selbst als richtiges Wort in der Liste.';
      return;
    }
    scNimm();
    wdbSetz({ d, e, v }, ed);
    const neu = !ed;
    frei();
    fertig('„' + d + '“ ist ' + (neu ? 'eingetragen.' : 'geändert.'));
  };
  const viele = async L => {
    if (!L.length) {
      $('wdM').textContent = 'Keine Wörter gefunden.';
      return;
    }
    const da = new Set(wdbListe().map(x => wdbK(x.d))),
      n = L.filter(x => !da.has(wdbK(x.d))).length;
    if (
      (await ask(
        'Wörter einlesen?',
        `<p>${L.length === 1 ? '1 Wort' : L.length + ' Wörter'} gefunden, davon ${n} neu.</p><p class="mut" data-nt="1">${esc(
          L.slice(0, 8)
            .map(x => x.d + (x.e ? ' = ' + x.e : ''))
            .join(', ')
        )}${L.length > 8 ? ' …' : ''}</p>`,
        [
          ['x', 'Abbrechen'],
          ['ok', 'Einlesen', 'pri']
        ]
      )) !== 'ok' ||
      !KEY
    )
      return;
    scNimm();
    const alt = new Map(wdbListe().map(x => [wdbK(x.d), x]));
    for (const x of L.slice(0, wdbMAX)) {
      const q = alt.get(wdbK(x.d));
      wdbSetz({ d: x.d, e: x.e || (q ? q.e : ''), v: q ? [...new Set([...q.v, ...x.v])] : x.v });
    }
    $('wdP').value = '';
    fertig(L.length === 1 ? '1 Wort eingelesen.' : L.length + ' Wörter eingelesen.');
  };
  $('wdPo').onclick = () => viele(wdbLies($('wdP').value.split('\n')));
  $('wdF').onchange = async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const r = await wdbDatei(f);
      await viele(wdbLies(Array.isArray(r) ? r : r.text.split('\n')));
    } catch (x) {
      $('wdM').textContent = fehlerText(x);
    }
  };
  $('wdQ').onchange = async e => {
    const F = [...e.target.files];
    e.target.value = '';
    let t = '';
    try {
      for (const f of F) {
        const r = await wdbDatei(f);
        t += '\n' + (Array.isArray(r) ? r.map(x => x.join(' ')).join('\n') : r.text);
      }
      wdbSammeln(t);
    } catch (x) {
      $('wdM').textContent = fehlerText(x);
    }
  };
  $('fuIn').onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.sa) {
      let t = '';
      syncDoc();
      for (const d of trip() ? trip().docs : []) {
        const m = d.id === S.did ? S : await loadDocState(d.id);
        for (const a of Object.values(m.ans || {}))
          t +=
            '\n' +
            (a.text || '') +
            ' ' +
            Object.values(a.nio || {})
              .map(x => x.t || '')
              .join(' ');
      }
      return wdbSammeln(t);
    }
    if (b.dataset.l) {
      scNimm();
      const alt = JSON.stringify([W_.wort, W_.own, W_.fach, W_.regel]);
      wdbLoe(b.dataset.l);
      fertig('');
      widerruf('Eintrag gelöscht', () => {
        [W_.wort, W_.own, W_.fach, W_.regel] = JSON.parse(alt).map(x => x || undefined);
        saveW();
        wdbLaden();
        if ($('wdL')) Z();
      });
      return;
    }
    if (b.dataset.w) {
      const x = wdbListe().find(q => q.d === b.dataset.w);
      if (!x) return;
      ed = x.d;
      $('wdA').value = x.d;
      $('wdB').value = x.e;
      $('wdV').value = x.v.join(', ');
      $('wdT').textContent = 'Wort ändern';
      $('wdOk').textContent = 'Speichern';
      $('wdX').hidden = false;
      $('wdM').textContent = '';
      $('wdT').scrollIntoView({ block: 'start' });
    }
  };
}
function wdbSammeln(t) {
  const N = new Map();
  for (const w of wdbW(t)) {
    if (w.length < 4 || w.length > 40 || /\d/.test(w) || (w === w.toUpperCase() && w.length < 5) || !KO.offen(w)) continue;
    const k = wdbK(w),
      q = N.get(k) || [w, 0];
    q[1]++;
    if (/^\p{Lu}/u.test(w)) q[0] = w;
    N.set(k, q);
  }
  const L = [...N.values()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'de')).slice(0, 120);
  full(
    'Unbekannte Wörter',
    L.length
      ? `<p class="mut">${L.length === 1 ? 'Dieses Wort kennt' : 'Diese ' + L.length + ' Wörter kennt'} die App noch nicht. Setze den Haken nur bei Wörtern, die richtig geschrieben sind.</p><div class="wds">${L.map((x, i) => `<label class="chk"><input type="checkbox" data-i="${i}"><span data-nt="1">${esc(x[0])}<span class="mut">${x[1]}×</span></span></label>`).join('')}</div>`
      : '<p>Keine unbekannten Wörter gefunden.</p>',
    [
      ['Zurück', '', () => wortDb()],
      ...(L.length
        ? [
            [
              'Übernehmen',
              'pri',
              () => {
                const W = [...$('fuIn').querySelectorAll('input:checked')].map(i => L[+i.dataset.i][0]);
                scNimm();
                for (const w of W) wdbSetz({ d: w, e: '' });
                saveW();
                wdbLaden();
                wortDb();
                haken(W.length === 1 ? '1 Wort übernommen' : W.length + ' Wörter übernommen');
              }
            ]
          ]
        : [])
    ]
  );
}
// Ein Eintrag, der wie eine Formel aussieht, darf in Excel nicht als Formel laufen
function wdbSichern() {
  const q = t => (/[;"\n]/.test((t = /^[=+\-@\t\r]/.test(t) ? "'" + t : t)) ? '"' + t.replace(/"/g, '""') + '"' : t),
    L = wdbListe();
  download(
    'IMS Wortdatenbank.csv',
    new Blob(['\ufeffDeutsch;Englisch;Falsch verstanden\r\n' + L.map(x => [x.d, x.e, x.v.join('|')].map(q).join(';')).join('\r\n')], {
      type: 'text/csv'
    })
  );
}
