/* Service Tool 2.19 – Geführte Eingabe: Punkte, Tabellen, Checkliste, Sprache, Diktieren */
// ---------- Geführte Eingabe ----------
const TYPE_Q = {
  text: 'Was soll hier stehen?',
  img: 'Bitte füge die Bilder hinzu.',
  mess: 'Bitte füge die Messwerte hinzu, als Datei oder Bild, oder sprich sie.',
  check: 'Ja oder nein?',
  pick: 'Bitte wählen.'
};
// ---------- Datum, Uhrzeit und Autokorrektur ----------
const ICO = {
  d: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/></svg>',
  t: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z"/></svg>'
};
const pickBtn = (k, iso, at, txt) =>
  `<span class="dtp${txt ? ' big' : ''}">${ICO[k === 't' ? 't' : 'd']}${txt ? `<span>${txt}</span>` : ''}<input class="raw" type="${k === 't' ? 'time' : 'date'}" value="${iso}" ${at} aria-label="${k === 't' ? 'Uhrzeit auswählen' : 'Datum im Kalender auswählen'}"></span>`;
// Alle Datums- und Uhrzeitfelder der App: links schreiben, rechts auswählen. Das Originalfeld liegt unsichtbar über dem Symbol und behält den Wert;
// falsch Geschriebenes wird rot und kommt dort nicht an.
const PV = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
function dualInput(n) {
  if (n.dataset.dual || n.classList.contains('raw')) return;
  n.dataset.dual = '1';
  const k = n.type === 'time' ? 't' : 'd',
    w = document.createElement('span'),
    t = document.createElement('input'),
    ic = document.createElement('span');
  w.className = 'dt';
  ic.className = 'dtp';
  ic.innerHTML = ICO[k];
  t.type = 'text';
  t.inputMode = 'numeric';
  t.autocomplete = 'off';
  t.placeholder = k === 't' ? 'hh:mm' : 'tt.mm.jjjj';
  t.className = 'dtx' + (n.classList.contains('miss') ? ' miss' : '');
  const lb = (n.id && n.parentNode.querySelector(`label[for="${n.id}"]`)) || n.parentNode.querySelector('label');
  t.setAttribute(
    'aria-label',
    (lb ? lb.textContent.replace(/automatisch$/, '').trim() : k === 't' ? 'Uhrzeit' : 'Datum') +
      (k === 't' ? ', Format 19:00' : ', Format 01.01.2027')
  );
  n.parentNode.insertBefore(w, n);
  w.append(t, ic);
  ic.append(n);
  if (VB[n.id]) {
    n.tabIndex = -1;
    n.style.pointerEvents = 'none';
    n.setAttribute('aria-hidden', 'true');
    ic.setAttribute('role', 'button');
    ic.tabIndex = 0;
    ic.setAttribute('aria-label', 'Zeitraum im Kalender auswählen');
    ic.onclick = () => vbOffen(n.id);
    ic.onkeydown = e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        vbOffen(n.id);
      }
    };
  }
  const show = () => {
    const v = PV.get.call(n);
    t.value = !v ? '' : k === 't' ? v.slice(0, 5) : v.split('-').reverse().join('.');
    t.classList.remove('bad');
  };
  Object.defineProperty(n, 'value', {
    configurable: true,
    get() {
      return PV.get.call(n);
    },
    set(v) {
      PV.set.call(n, v);
      show();
    }
  });
  show();
  const send = v => {
    if (PV.get.call(n) === v) return;
    PV.set.call(n, v);
    for (const e of ['input', 'change']) n.dispatchEvent(new Event(e, { bubbles: true }));
  };
  let own = false;
  t.addEventListener('input', e => {
    e.stopPropagation();
    if (!/^delete/.test(e.inputType || '') && t.selectionEnd === t.value.length) t.value = KO.auto(k, t.value);
    const r = KO.check(k, t.value),
      full = t.value.length >= (k === 't' ? 5 : 10);
    t.classList.toggle('bad', !r.ok && !KO.typing(k, t.value));
    if (t.value && r.ok && full) {
      own = true;
      send(KO.isoOf(k, r.val));
      own = false;
    }
  });
  t.addEventListener('change', e => {
    e.stopPropagation();
    const r = KO.check(k, t.value);
    own = true;
    if (!t.value.trim()) send('');
    else if (r.ok && !/ - /.test(r.val)) {
      t.value = r.val;
      t.classList.remove('bad');
      send(KO.isoOf(k, r.val));
    } else {
      t.classList.add('bad');
      send('');
    }
    own = false;
  });
  n.addEventListener('change', () => {
    if (!own) show();
  });
}
const VB = { pfV: ['pfV', 'pfB'], pfB: ['pfV', 'pfB'], axV: ['axV', 'axB'], axB: ['axV', 'axB'], dV: ['dV', 'dB'], dB: ['dV', 'dB'] };
const dualAll = r => {
  if (r.nodeType !== 1) return;
  if (r.matches('input[type=date],input[type=time]')) dualInput(r);
  r.querySelectorAll('input[type=date],input[type=time]').forEach(dualInput);
};
dualAll(document.body);
new MutationObserver(L => {
  for (const m of L) m.addedNodes.forEach(dualAll);
}).observe(document.body, { childList: true, subtree: true });
const dKind = p => (p && p.type === 'text' && !['g', 'm', 'n'].includes(p.lay) ? KO.kind(p.label) : '');
const colKind = (p, c) => KO.kind(p.cols[c]);
const isBad = p => {
  const a = S.ans[p.id];
  return !!a && (a.bad != null || a.gbad > 0 || (p.type !== 'check' && p.type !== 'pick' && !dKind(p) && KO.odd(a.text).length > 0));
};
// Antwort speichern: falsch geschriebenes Datum wird nicht übernommen, nur als a.bad zum Korrigieren gemerkt
function putAns(p, raw) {
  const a = A(p.id),
    k = dKind(p);
  if (a.lz && raw.trim()) delete a.lz;
  if (!k) {
    a.text = raw;
    return true;
  }
  const r = KO.check(k, raw);
  if (r.ok) {
    delete a.bad;
    a.text = r.val;
    return true;
  }
  a.text = '';
  a.bad = raw;
  return false;
}
function markAns(typing) {
  const p = cur(),
    ta = $('ans'),
    er = $('ansErr');
  if (!p || p.lay === 'g' || p.lay === 'm') {
    er.textContent = '';
    return;
  }
  const a = A(p.id),
    k = dKind(p);
  let m = '';
  if (a.bad != null && !(typing && KO.typing(k, ta.value))) m = KO.check(k, a.bad).msg || '';
  else if (!k) {
    const o = KO.odd(typing ? ta.value.slice(0, ta.selectionEnd).replace(/\S*$/, '') + ta.value.slice(ta.selectionEnd) : a.text);
    if (o.length) m = 'Bitte korrigieren: „' + o.join('“, „') + '“. Datum so: 01.01.2027, Uhrzeit so: 19:00';
  }
  ta.classList.toggle('bad', !!m);
  ta.setAttribute('aria-invalid', String(!!m));
  er.textContent = m;
}
const korrOn = p =>
  S.set.korr !== false &&
  KO.ready() &&
  p &&
  !dKind(p) &&
  (!ZT || ['', 'grund'].includes(ZT.srcFor(p))) &&
  !/name|nummer|number|\bnr\b|kunde|customer|company|ansprech|contact|mitarbeiter|employee|reporter|ausführende|executor/i.test(
    p.lay === 'g' ? '' : p.label
  );
let kLast = null,
  xKey = '',
  kT;
function korrText(p, t, skip) {
  if (!korrOn(p)) return t;
  const g = wdbErsetze(t, skip);
  if (skip != null && g.ch.length) skip += g.text.length - t.length;
  const r = KO.fix(g.text, KO.lang(g.text, S.lang === 'en' ? 'en' : 'de'), skip);
  r.ch = [...g.ch, ...r.ch];
  if (r.ch.length || r.un.length || (kLast && kLast.pid === p.id && kLast.did === S.did)) {
    const old = kLast && kLast.pid === p.id && kLast.did === S.did ? kLast.ch.filter(c => !r.ch.some(x => x[0] === c[0])) : [];
    kLast = { pid: p.id, did: S.did, label: p.label, ch: [...old, ...r.ch].slice(-4), un: r.un.slice(0, 3), nav: 0 };
  }
  return r.text;
}
function renderKorr() {
  const b = $('korrBox'),
    k = kLast;
  if (!k || k.did !== S.did || (!k.ch.length && !k.un.length && !(k.lr || []).length)) {
    b.innerHTML = '';
    return;
  }
  const here = cur() && cur().id === k.pid;
  b.innerHTML =
    (k.lr || [])
      .map(
        (l, i) =>
          `<div class="kz"><span class="mut">„<span data-nt="1">${esc(l[0])}</span>“ künftig immer als „<span data-nt="1">${esc(l[1])}</span>“ schreiben?</span><button class="sm" data-kl="${i}">Ja, merken</button><button class="sm ghost" data-kn="${i}">Nein</button></div>`
      )
      .join('') +
    (k.ch.length
      ? `<div class="kz"><span class="mut">Korrigiert${here ? '' : ' in „' + esc(k.label) + '“'}:</span>${k.ch.map((c, i) => `<button class="sm" data-kb="${i}" aria-label="${esc(c[1])} zurück zu ${esc(c[0])}"><s>${esc(c[0])}</s> ${esc(c[1])} <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7L4 12l5 5M4 12h10a6 6 0 0 1 0 12"/></svg></button>`).join('')}</div>`
      : '') +
    (here
      ? k.un
          .map(
            (u, i) =>
              `<div class="kz"><span class="mut">„${esc(u[0])}“ gemeint als</span>${u[1].map((s, j) => `<button class="sm" data-ks="${i}" data-j="${j}">${esc(s)}</button>`).join('')}<button class="sm ghost" data-kk="${i}">So lassen</button></div>`
          )
          .join('')
      : '');
}
function ownWord(w) {
  W_.own = [...new Set([...(W_.own || []), w.toLowerCase()])];
  saveW();
  wdbLaden();
}
function swapWord(p, from, to) {
  const L = 'A-Za-zÀ-ÖØ-öø-ÿ',
    re = new RegExp('(?<![' + L + '])' + from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![' + L + '])', 'g');
  if (p.lay === 'g') {
    for (const r of gRows(p)) r.forEach((c, i) => (r[i] = c.replace(re, to)));
    gSave(p);
  } else {
    const a = A(p.id);
    a.text = a.text.replace(re, to);
    saveMeta();
  }
}
$('korrBox').onclick = e => {
  const b = e.target.closest('button'),
    k = kLast;
  if (!b || !k) return;
  const p = S.points.find(q => q.id === k.pid);
  if (!p) return;
  clearTimeout(normT);
  if (b.dataset.kl != null || b.dataset.kn != null) {
    const [l] = k.lr.splice(+(b.dataset.kl ?? b.dataset.kn), 1);
    if (b.dataset.kl != null) {
      if (wdbMerk(l[0], l[1])) haken('Gemerkt');
    } else wdbNein.add(wdbK(l[0]) + '|' + wdbK(l[1]));
    renderKorr();
    return;
  }
  if (b.dataset.kb != null) {
    const [c] = k.ch.splice(+b.dataset.kb, 1);
    if (c[2] === 'r') {
      wdbVergiss(c[0]);
      haken('Dieser Hörfehler ist wieder gelöscht');
    } else ownWord(c[0]);
    swapWord(p, c[1], c[0]);
  } else if (b.dataset.ks != null) {
    const [u] = k.un.splice(+b.dataset.ks, 1);
    swapWord(p, u[0], u[1][+b.dataset.j]);
  } else if (b.dataset.kk != null) {
    const [u] = k.un.splice(+b.dataset.kk, 1);
    ownWord(u[0]);
  }
  renderStep();
  renderList();
};
async function loadKorr() {
  if (!KEY || S.set.korr === false) return;
  try {
    await KO.load();
    wdbLaden();
  } catch (e) {
    $('korrMsg').textContent = 'Die Wortlisten konnten nicht geladen werden. Öffne die App einmal mit Internet.';
  }
}
// Wörter aus der Vorlage und dem Einsatz (Kunde, Ort, Namen) nie korrigieren
async function korrExtra() {
  const k = S.did + '|' + S.tplName + '|' + S.eid;
  if (k === xKey || !tplBytes) return;
  xKey = k;
  try {
    const x = (await openDocx(tplBytes)).xml,
      e = ZT && S.eid && ZT.ein(S.eid);
    if (xKey === k)
      KO.setExtra(
        txtOf(kid(x.documentElement, 'body')) +
          ' ' +
          S.points.map(p => p.label + ' ' + (p.rows || []).join(' ')).join(' ') +
          ' ' +
          (e ? ['firma', 'strasse', 'ort', 'kontakt', 'tech', 'anlage', 'typ', 'betreiber'].map(q => ZT.src(e)[q]).join(' ') : '')
      );
  } catch (e) {}
}
function isDone(p) {
  const a = S.ans[p.id];
  if (!a) return false;
  if (a.lz) return true;
  // Ein Text ersetzt kein Bild
  if (p.type === 'img') return !!a.files.length;
  if (p.lay === 'm') return !!a.vals && p.rows.every((_, i) => a.vals[i] != null);
  return p.type === 'check' || p.type === 'pick' ? a.check != null : !!(a.text.trim() || a.files.length);
}
function renderStep() {
  const has = S.points.length;
  document.body.classList.toggle('has', !!has);
  $('secTpl').classList.toggle('done-tpl', !!has);
  $('secDoc').hidden = !has;
  $('tplTools').hidden = !has;
  $('secJob').hidden = !has;
  $('treeWrap').hidden = !has;
  $('secStep').hidden = !has;
  $('secList').hidden = !has;
  kopf();
  if (!has) {
    renderCtx();
    $('zMsg').textContent = '';
    return;
  }
  S.idx = Math.max(0, Math.min(S.idx, S.points.length - 1));
  const p = cur(),
    a = A(p.id);
  $('stepNo').firstElementChild.textContent = 'Punkt ' + (S.idx + 1) + ' von ' + S.points.length;
  $('bFoto').hidden = p.type === 'img' || p.type === 'mess' || !!S.set.werk;
  $('bIns').hidden = p.type === 'check' || p.type === 'pick' || p.lay === 'g' || p.lay === 'm' || !!dKind(p);
  renderGrp();
  {
    const g = grp(p),
      P = S.points.filter(q => grp(q) === g && !isDel(q) && (!q.opt || isDone(q)));
    $('stepChap').textContent = [
      $('grpBar').hidden ? '' : GN[g] + ' ' + P.filter(isDone).length + ' von ' + P.length,
      p.chap && p.chap !== p.label ? p.chap : ''
    ]
      .filter(Boolean)
      .join(' · ');
  }
  const act = S.points.filter(q => !isDel(q) && (!q.opt || isDone(q))),
    dn = act.filter(isDone).length;
  $('progBar').style.width = (act.length ? (dn / act.length) * 100 : 0) + '%';
  {
    const op = act.length - dn;
    $('bOpen').hidden = !op || (op === 1 && isOpen(p));
    $('bOpen').textContent = op + (op === 1 ? ' offener' : ' offene');
  }
  renderCtx();
  $('stepLabel').textContent = p.label;
  $('stepHint').textContent = [p.ctx ? 'Im Dokument: ' + p.ctx : '', p.hint && !(p.ctx || '').includes(p.hint) ? p.hint : '']
    .filter(Boolean)
    .join(' · ');
  for (const b of $('seg').children) b.setAttribute('aria-pressed', b.dataset.t === p.type);
  $('ynBox').hidden = p.type !== 'check';
  $('txtBox').hidden = p.type === 'check' || p.type === 'pick' || p.lay === 'g' || p.lay === 'm';
  $('mxBox').hidden = p.lay !== 'm';
  if (p.lay === 'm') renderMx();
  $('datBox').hidden = !isZeitraum(p);
  if (isZeitraum(p)) renderDat();
  $('gridBox').hidden = p.lay !== 'g';
  if (p.lay === 'g') renderGrid();
  $('delNote').hidden = !isDel(p);
  if (isDel(p))
    $('delNote').innerHTML =
      `Kapitel „${esc(p.chap)}“ ist aus dem Dokument entfernt. <button class="ghost" id="bUndel">Wiederherstellen</button>`;
  $('pickBox').hidden = p.type !== 'pick';
  $('seg').hidden = p.type === 'pick' || !!p.lay;
  if (p.type === 'pick')
    $('pickBox').innerHTML = p.opts
      .map((o, k) => `<button data-k="${k}" aria-pressed="${a.check === k}">${esc(o.label)}</button>`)
      .join('');
  $('fileBox').hidden = !['img', 'mess'].includes(p.type) && p.lay !== 'n';
  $('ansLbl').textContent =
    p.type === 'text'
      ? 'Antwort'
      : p.type === 'img'
        ? 'Beschreibung zu den Bildern (optional)'
        : 'Messwerte oder Bemerkung (optional) – auch diktieren';
  $('ans').value = a.bad ?? a.text;
  $('ans').lang = S.lang === 'en' ? 'en' : 'de';
  $('ans').inputMode = ['d', 't', 'm'].includes(dKind(p)) ? 'numeric' : 'text';
  {
    const k = dKind(p);
    $('dtRow').hidden = !k || isZeitraum(p);
    $('dtRow').innerHTML =
      !k || isZeitraum(p) ? '' : pickBtn(k, KO.isoOf(k, a.text), 'id="dtPick"', k === 't' ? 'Uhrzeit auswählen' : 'Im Kalender auswählen');
  }
  markAns();
  renderKorr();
  korrExtra();
  $('bYes').setAttribute('aria-pressed', a.check === true);
  $('bNo').setAttribute('aria-pressed', a.check === false);
  $('fileTxt').textContent = p.type === 'img' || p.lay === 'n' ? 'Aus Galerie' : 'Datei oder Bild wählen (CSV, TXT, XLSX)';
  $('fIn').accept = p.type === 'img' || p.lay === 'n' ? 'image/*' : '.csv,.txt,.tsv,.xlsx,text/csv,text/plain,image/*';
  $('bPrev').disabled = S.idx === 0;
  $('bNext').textContent = S.idx === S.points.length - 1 ? 'Zum Abschluss' : 'Weiter';
  $('bMic').hidden = !micReady();
  $('bMic').classList.toggle('soft', !micReady());
  if (!live() && !rec) $('bMic').querySelector('span').textContent = micReady() ? 'Diktieren' : 'Diktieren einrichten';
  document.body.classList.toggle('werk', !!S.set.werk);
  $('bWerk').hidden = !S.set.werk;
  $('toDoc').hidden = !!S.set.werk;
  renderFiles().then(zuZeigen);
  markCur();
  zuZeigen();
  fachZeig();
  mLade();
  ntZeig();
  fussZeig();
}
async function fileURL(f) {
  if (urls[f.id]) return urls[f.id];
  const b = await getB('f:' + f.id);
  if (!b) return '';
  return (urls[f.id] = URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })));
}
async function renderFiles() {
  const p = cur();
  if (!p) return;
  const a = A(p.id),
    box = $('thumbs');
  const parts = await Promise.all(
    a.files.map(async (f, i) => {
      if (f.kind === 'img')
        return `<figure><img alt="Bild markieren" role="button" tabindex="0" data-mk="${i}" src="${esc(await fileURL(f))}"><button class="capb" data-cap="${i}">${f.vn ? `<i>${VN[f.vn][0]}</i>` : ''}${f.cap ? esc(f.cap) : '<span class="mut">Beschriften</span>'}</button><button class="x" data-del="${i}" aria-label="Entfernen">✕</button></figure>`;
      const rows = f.preview || [];
      return `<figure style="padding:8px;aspect-ratio:auto"><figcaption><b>${esc(f.name)}</b><br>${f.nrows} Zeilen</figcaption><div class="scroll" tabindex="0" role="region" aria-label="Vorschau der Datei"><table class="tbl">${rows.map(r => '<tr>' + r.map(c => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('')}</table></div><button class="x" data-del="${i}" aria-label="Entfernen">✕</button></figure>`;
    })
  );
  if (cur() === p) box.innerHTML = parts.join('');
}
$('thumbs').onclick = async e => {
  if (istZu()) return;
  const cq = e.target.closest('[data-cap]');
  if (cq) return capForm(A(cur().id).files[+cq.dataset.cap], cur());
  const q = e.target.closest('[data-mk]');
  if (q) return markieren(A(cur().id).files[+q.dataset.mk]);
  const b = e.target.closest('[data-del]');
  if (!b) return;
  const a = A(cur().id),
    i = +b.dataset.del,
    f = a.files[i],
    did = S.did,
    B = [];
  for (const k of ['f:', 'o:', 'fo:'])
    try {
      const y = await getB(k + f.id);
      if (y) B.push([k + f.id, y]);
    } catch (x) {}
  if (a.files[i] !== f) return;
  a.files.splice(i, 1);
  await dropFiles({ files: [f] });
  saveMeta();
  renderStep();
  renderList();
  widerruf(f.kind === 'img' ? 'Bild gelöscht' : 'Datei gelöscht', async () => {
    if (S.did !== did) return haken('Bitte zuerst das Dokument öffnen');
    for (const [k, y] of B) await queue(() => putB(k, y));
    a.files.splice(Math.min(i, a.files.length), 0, f);
    saveMeta();
    renderStep();
    renderList();
  });
};
async function dropFiles(a) {
  for (const f of a.files || []) {
    queue(() => kdel('f:' + f.id));
    queue(() => kdel('o:' + f.id));
    if (f.mk) queue(() => kdel('fo:' + f.id));
    if (urls[f.id]) {
      URL.revokeObjectURL(urls[f.id]);
      delete urls[f.id];
    }
  }
}
let normT;
function applyNorm(final) {
  const ta = $('ans'),
    p = cur();
  if (!p || p.lay === 'g' || p.lay === 'm' || p.type === 'check' || p.type === 'pick') return;
  final = final === true;
  const v = ta.value;
  let n = S.set.norm ? normSpeech(v) : v;
  if (dKind(p)) {
    const ok = putAns(p, n);
    if (final && ok) n = A(p.id).text;
    else if (!final) n = v;
    if (ta.value !== n) ta.value = n;
    markAns(!final);
    saveMeta();
    renderList();
    return;
  }
  n = korrText(p, n, final ? null : n.length - (v.length - ta.selectionEnd));
  clearTimeout(kT);
  if (final) kT = setTimeout(renderKorr, 300);
  else renderKorr();
  if (n === v) {
    markAns(!final);
    return;
  }
  const atEnd = ta.selectionEnd >= v.length - 1,
    fromEnd = v.length - ta.selectionEnd;
  ta.value = n;
  const pos = atEnd ? n.length : Math.max(0, n.length - fromEnd);
  try {
    ta.setSelectionRange(pos, pos);
  } catch (e) {}
  A(p.id).text = n;
  markAns(!final);
  saveMeta();
  renderList();
}
$('dtRow').addEventListener('change', e => {
  const p = cur(),
    k = dKind(p);
  if (e.target.id !== 'dtPick' || !k || !e.target.value) return;
  putAns(p, KO.pick(k, $('ans').value, e.target.value));
  saveMeta();
  renderStep();
  renderList();
});
$('ans').oninput = e => {
  const dk = dKind(cur()),
    ta = $('ans');
  if (['d', 't', 'm'].includes(dk) && !/^delete/.test(e.inputType || '') && ta.selectionEnd === ta.value.length)
    ta.value = KO.auto(dk, ta.value);
  putAns(cur(), $('ans').value);
  markAns(true);
  saveMeta();
  renderList();
  clearTimeout(normT);
  normT = setTimeout(applyNorm, e.inputType === 'insertText' && e.data && e.data.length < 2 ? 1200 : 400);
  if (isZeitraum(cur())) bereitAuto();
};
$('ans').onblur = () => {
  clearTimeout(normT);
  applyNorm(true);
};
$('bAnsRead').onclick = () => {
  const t = $('ans').value.trim();
  sayText(t ? 'Ich habe notiert: ' + t.replace(/\n/g, '. ') : 'Noch nichts eingetragen.');
};
$('seg').onclick = e => {
  const b = e.target.closest('[data-t]');
  if (!b) return;
  cur().type = b.dataset.t;
  saveMeta();
  renderAll();
};
const setCheck = v => {
  A(cur().id).check = v;
  saveMeta();
  renderAll();
};
// ---------- Tabellen Zeile für Zeile (Täglicher Report, Artikel, Probleme …) ----------
let gCur = { r: 0, c: 0 },
  gAsk = false;
const gN = p => p.cols.length;
function textToRows(t, n) {
  return (t || '')
    .split('\n')
    .filter(l => l.trim())
    .map(l => {
      let ps = l.split(/\s*\|\s*/);
      while (ps.length < n) ps.push('');
      if (ps.length > n) ps = [...ps.slice(0, n - 1), ps.slice(n - 1).join(' / ')];
      return ps.map(x => x.trim());
    });
}
function rowsToText(rows) {
  const r = rows.map(x =>
    x.map(c =>
      String(c || '')
        .replace(/\s*\|\s*/g, ' / ')
        .replace(/\s*\n\s*/g, ' ')
        .trim()
    )
  );
  while (r.length && r[r.length - 1].every(c => !c)) r.pop();
  return r.map(x => x.join(' | ')).join('\n');
}
function gRows(p) {
  const a = A(p.id);
  if (!Array.isArray(a.rows)) a.rows = textToRows(a.text, gN(p));
  const min = Math.max(1, p.nrows || 1);
  while (a.rows.length < min) a.rows.push(Array(gN(p)).fill(''));
  return a.rows;
}
function gSave(p) {
  const a = A(p.id);
  let b = 0;
  a.text = rowsToText(
    a.rows.map(r =>
      r.map((c, j) => {
        const k = colKind(p, j),
          q = k ? KO.check(k, c) : null;
        if (q && !q.ok) {
          b++;
          return '';
        }
        return q ? q.val : c;
      })
    )
  );
  if (b) a.gbad = b;
  else delete a.gbad;
  saveMeta();
  renderList();
}
function gFirstEmpty(p) {
  const rows = gRows(p);
  for (let r = 0; r < rows.length; r++) if (rows[r].every(c => !c.trim())) return { r, c: 0 };
  for (let r = 0; r < rows.length; r++) for (let c = 0; c < gN(p); c++) if (!rows[r][c].trim()) return { r, c };
  return { r: rows.length - 1, c: 0 };
}
const gQ = p => (gAsk ? 'Weitere Zeile hinzufügen? Ja oder nein.' : 'Zeile ' + (gCur.r + 1) + ' – ' + p.cols[gCur.c]);
function renderGrid() {
  const p = cur();
  if (!p || p.lay !== 'g') return;
  const rows = gRows(p);
  if (gCur.r >= rows.length) gCur = { r: rows.length - 1, c: 0 };
  $('gridBox').innerHTML =
    `<div class="gq">${esc(gQ(p))}</div>` +
    rows
      .map((r, i) =>
        i === gCur.r
          ? `<div class="grow on"><div class="gh"><b>Zeile ${i + 1}</b><button class="gx ghost" data-gdel="${i}">Zeile löschen</button></div>${p.cols.map((c, j) => `<label class="gc${colKind(p, j) ? ' gd' : ''}">${esc(c)}<textarea rows="1" data-r="${i}" data-c="${j}" class="${j === gCur.c && !gAsk ? 'cc' : ''}${KO.check(colKind(p, j), r[j]).ok ? '' : ' bad'}"${['d', 't'].includes(colKind(p, j)) ? ' inputmode="numeric"' : ''}>${esc(r[j])}</textarea>${colKind(p, j) ? pickBtn(colKind(p, j), KO.isoOf(colKind(p, j), r[j]), `data-gp="${i},${j}"`) : ''}</label>`).join('')}</div>`
          : `<button class="grow" data-gr="${i}"><b>${i + 1}</b><span>${esc(r.filter(Boolean).join(' · ') || 'leer')}</span></button>`
      )
      .join('') +
    `<div class="row" style="margin-top:8px"><button id="gAdd" class="ghost">＋ Zeile hinzufügen</button></div>`;
  $('gridBox').querySelectorAll('textarea').forEach(gGrow);
}
const gGrow = t => {
  t.style.height = 'auto';
  t.style.height = Math.min(200, t.scrollHeight + 2) + 'px';
};
$('gridBox').addEventListener('click', e => {
  const p = cur();
  if (!p || p.lay !== 'g') return;
  const b = e.target.closest('[data-gr],[data-gdel],#gAdd');
  if (!b) return;
  if (b.dataset.gr != null) {
    gCur = { r: +b.dataset.gr, c: 0 };
    gAsk = false;
    renderGrid();
    const t = $('gridBox').querySelector('textarea.cc');
    if (t) t.focus();
  } else if (b.dataset.gdel != null) gDelRow(p, +b.dataset.gdel);
  else {
    gAddRow(p);
    const t = $('gridBox').querySelector('textarea.cc');
    if (t) t.focus();
  }
});
$('gridBox').addEventListener('focusin', e => {
  const t = e.target.closest('textarea[data-r]');
  if (!t) return;
  gCur = { r: +t.dataset.r, c: +t.dataset.c };
  gAsk = false;
  $('gridBox')
    .querySelectorAll('textarea.cc')
    .forEach(x => x.classList.remove('cc'));
  t.classList.add('cc');
  $('gridBox').querySelector('.gq').textContent = gQ(cur());
});
$('gridBox').addEventListener('input', e => {
  const t = e.target.closest('textarea[data-r]'),
    p = cur();
  if (!t || !p) return;
  const k = colKind(p, +t.dataset.c);
  if (k && !/^delete/.test(e.inputType || '') && t.selectionEnd === t.value.length) t.value = KO.auto(k, t.value);
  gRows(p)[+t.dataset.r][+t.dataset.c] = t.value;
  if (k) t.classList.toggle('bad', !KO.check(k, t.value).ok && !KO.typing(k, t.value));
  gGrow(t);
  gSave(p);
});
$('gridBox').addEventListener('change', e => {
  const g = e.target.dataset.gp,
    p = cur();
  if (!g || !p || !e.target.value) return;
  const [r, c] = g.split(',').map(Number),
    R = gRows(p)[r];
  if (!R) return;
  R[c] = KO.pick(colKind(p, c), R[c], e.target.value);
  gCur = { r, c };
  $('ansErr').textContent = '';
  gSave(p);
  renderGrid();
});
$('gridBox').addEventListener('focusout', e => {
  const t = e.target.closest('textarea[data-r]'),
    p = cur();
  if (!t || !p || p.lay !== 'g') return;
  const R = gRows(p)[+t.dataset.r],
    c = +t.dataset.c,
    k = colKind(p, c);
  if (!R) return;
  let v = t.value;
  if (k) {
    const q = KO.check(k, v);
    t.classList.toggle('bad', !q.ok);
    $('ansErr').textContent = q.ok ? '' : q.msg;
    if (q.ok) v = q.val;
  } else if (!/nummer|number|anzahl|quantity/i.test(p.cols[c])) v = korrText(p, v);
  if (v !== t.value) {
    t.value = v;
    gGrow(t);
  }
  R[c] = v;
  gSave(p);
  clearTimeout(kT);
  kT = setTimeout(renderKorr, 300);
});
function gStep(p, d) {
  const n = gN(p),
    rows = gRows(p);
  gAsk = false;
  const k = gCur.r * n + gCur.c + d;
  if (k < 0) {
    gCur = { r: 0, c: 0 };
    return;
  }
  if (k >= rows.length * n) {
    gAsk = true;
    gCur = { r: rows.length - 1, c: n - 1 };
    return;
  }
  gCur = { r: Math.floor(k / n), c: k % n };
}
function gAddRow(p) {
  const rows = gRows(p);
  rows.push(Array(gN(p)).fill(''));
  gCur = { r: rows.length - 1, c: 0 };
  gAsk = false;
  gSave(p);
  renderGrid();
}
function gDelRow(p, i) {
  const rows = gRows(p),
    alt = [...rows],
    did = S.did;
  if (rows[i] && rows[i].some(c => String(c || '').trim()))
    widerruf('Zeile gelöscht', () => {
      if (S.did !== did) return haken('Bitte zuerst das Dokument öffnen');
      A(p.id).rows = alt;
      gSave(p);
      renderStep();
      renderList();
    });
  rows.splice(i, 1);
  if (!rows.length) rows.push(Array(gN(p)).fill(''));
  gCur = { r: Math.min(i, rows.length - 1), c: 0 };
  gAsk = false;
  gSave(p);
  renderGrid();
}
function sayThen(t, cb) {
  if (!S.set.speak || !window.speechSynthesis) {
    cb && cb();
    return;
  }
  const u = new SpeechSynthesisUtterance(TX(t));
  u.lang = IMSSprache.loc;
  const v = voice();
  if (v) u.voice = v;
  u.onend = () => cb && cb();
  u.onerror = () => cb && cb();
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
function gTell(p) {
  renderGrid();
  if (!S.set.speak) return;
  const on = !!(WH && WH.listening);
  if (on) stopRec();
  sayThen(gQ(p), () => {
    if (on && cur() === p) startRec();
  });
}
function gLeave(p) {
  gAsk = false;
  next(live());
}
function gridHeard(p, t, c) {
  if (cur() !== p) return;
  if (gAsk && /^(ja|ja bitte|gerne|yes)$/.test(c)) {
    gAddRow(p);
    return gTell(p);
  }
  if ((gAsk && /^(nein|nein danke|no)$/.test(c)) || /^(fertig|nächster punkt)$/.test(c)) return gLeave(p);
  if (/^((neue|weitere|nächste) zeile|zeile (hinzufügen|anfügen|dazu))$/.test(c)) {
    gAddRow(p);
    return gTell(p);
  }
  if (/^zeile löschen$/.test(c)) {
    gDelRow(p, gCur.r);
    return gTell(p);
  }
  if (/^(weiter|nächste spalte|nächstes feld|überspringen|leer)$/.test(c)) {
    gStep(p, 1);
    return gTell(p);
  }
  if (c === 'zurück') {
    gStep(p, -1);
    return gTell(p);
  }
  if (/^(stopp|stop)$/.test(c)) {
    stopRec();
    return;
  }
  if (gAsk) return;
  const rows = gRows(p);
  let v = joinT((rows[gCur.r][gCur.c] || '').trim(), whClean(t));
  if (S.set.norm) v = normSpeech(v);
  const ck = colKind(p, gCur.c);
  if (ck) {
    let q = KO.check(ck, S.set.norm ? normSpeech(whClean(t)) : whClean(t));
    rows[gCur.r][gCur.c] = q.ok ? q.val : whClean(t);
    gSave(p);
    if (!q.ok) {
      renderGrid();
      $('ansErr').textContent = q.msg;
      return;
    }
    gStep(p, 1);
    gTell(p);
    return;
  }
  v = korrText(p, v);
  rows[gCur.r][gCur.c] = v.replace(/\s*\|\s*/g, ' / ');
  gSave(p);
  gStep(p, 1);
  gTell(p);
}
$('pickBox').onclick = e => {
  const b = e.target.closest('[data-k]');
  if (b) setCheck(A(cur().id).check === +b.dataset.k && cur().lay === 'f' ? null : +b.dataset.k);
};
// ---------- Checkliste: ein Abschnitt je Schritt, eine Antwort je Zeile ----------
let mR = 0;
const SHORT5 = ['I.O.', 'n. I.O.', 'behoben', 'n. bearb.', 'n. vorh.'];
const ICO5 = [
  '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
  '<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>',
  '<path d="M14.500 6.500a4 4 0 0 0 4.800 4.800L12 18.600a2.200 2.200 0 0 1-3.200-3.200l7.300-7.300M14.500 6.500l3-1.500"/>',
  '<circle cx="12" cy="12" r="7" stroke-dasharray="3 3.200"/>',
  '<path d="M6 12h12"/>'
].map(x => '<svg viewBox="0 0 24 24" aria-hidden="true">' + x + '</svg>');
const mFirst = p => {
  const i = vals(p).findIndex(x => x == null);
  return i < 0 ? p.rows.length - 1 : i;
};
function renderMx() {
  const p = cur();
  if (!p || p.lay !== 'm') return;
  const v = vals(p),
    nv = A(p.id).nv,
    L = p.virt ? p.opts : SHORT5;
  if (mR >= p.rows.length) mR = 0;
  const rest = v.filter(x => x == null).length;
  $('mxBox').innerHTML =
    (p.virt ? '' : mKopf(p)) +
    (S.set.werk ? werkNav(p) : '') +
    `<div class="mq"${rest ? '' : ' hidden'}>${p.virt ? '<button class="sm" data-all="1">Rest: Nein</button><button class="sm" data-all="0">Rest: Ja</button>' : '<button class="sm" data-all="0">Rest: I.O.</button><button class="sm" data-all="4">Rest: nicht vorhanden</button>'}</div>` +
    (!p.virt && abwP().filter(abwN).length ? '<button data-abw="1" style="width:100%;margin-bottom:8px">Nach Baugruppen prüfen</button>' : '') +
    (p.virt || S.set.werk
      ? ''
      : '<button class="ghost sm" data-werk="1" style="width:100%;margin-bottom:8px">Werksmodus: eine Zeile, sehr große Knöpfe</button>') +
    p.rows
      .map(
        (r, i) =>
          `<div class="mr${i === mR ? ' cur' : ''}" data-r="${i}"><div class="ml">${esc(r)}${nv[i] ? '<i class="tag">aus Anlage</i>' : ''}${p.virt ? '' : altTag(p, i)}</div><div class="mb${p.virt ? ' two' : ''}" role="group" aria-label="${esc(r)}">${L.map((l, k) => `<button data-k="${k}" class="k${p.virt ? 'v' : ''}${k}" aria-pressed="${marks(v[i]).includes(k)}" aria-label="${esc(p.opts[k])}">${p.virt ? '' : ICO5[k]}${l}</button>`).join('')}</div>${!p.virt && nioAn === p.id + '|' + i && marks(v[i]).includes(1) ? nioHtml(p, i) : ''}</div>`
      )
      .join('');
}
// „Nicht i.O.“: gleich beschreiben und fotografieren. Text und Fotos kommen in die Bemerkungen des Abschnitts,
// nicht Behobenes zusätzlich in die offenen Punkte. Von Hand geänderte Zeilen bleiben unberührt.
const nioB = p => S.points.find(q => q.lay === 'n' && q.label.endsWith(' – ' + p.label)),
  nioO = () => S.points.find(q => q.lay === 's' && /nächsten|next/i.test(q.label) && !isDel(q));
let nioAn = '';
function nioHtml(p, i) {
  const x = (A(p.id).nio || {})[i] || {},
    o = nioO(),
    q = nioB(p),
    f = q ? A(q.id).files.filter(y => y.nr === p.id + '|' + i).length : 0,
    be = marks(vals(p)[i]).includes(2);
  return `<div class="nio"><p class="mut">Zusätzlich möglich: „behoben“ oder „n. bearb.“</p><label for="nioT">Was ist nicht in Ordnung?</label><textarea id="nioT" rows="2" placeholder="Kurz beschreiben">${esc(x.t || '')}</textarea><div class="row"><label class="drop">Vorher-Foto<input type="file" data-nf="v" accept="image/*" capture="environment"></label><label class="drop">Nachher-Foto<input type="file" data-nf="n" accept="image/*" capture="environment"></label><label class="drop">Galerie<input type="file" data-nf="g" accept="image/*" multiple></label></div>${be ? '' : drForm(x)}<div class="row"><button data-nw="1" class="pri">Fertig</button></div><p class="mut" id="nioM">${f ? f + (f === 1 ? ' Foto. ' : ' Fotos. ') : ''}Steht unter „Bemerkungen“${o && !be ? ' und bei den offenen Punkten' : ''}.</p></div>`;
}
function nioSync() {
  const mix = (q, L) => {
      if (!q) return;
      const a = A(q.id),
        alt = a.nl || [];
      if (!L.length && !alt.length) return;
      let T = a.text ? a.text.split('\n') : [];
      for (const o of alt) {
        const i = T.indexOf(o[1]),
          n = L.find(x => x[0] === o[0]);
        if (i < 0) continue;
        if (n) T[i] = n[1];
        else T.splice(i, 1);
      }
      for (const n of L) if (!alt.some(o => o[0] === n[0]) && !T.some(x => x.startsWith(n[0]))) T.push(n[1]);
      if (L.some(n => n[2])) {
        const S1 = L.filter(n => T.includes(n[1])).sort((x, y) => x[2] - y[2]),
          J = T.map((z, i) => (L.some(n => n[1] === z) ? i : -1)).filter(i => i >= 0);
        if (J.length === S1.length) J.forEach((j, i) => (T[j] = S1[i][1]));
      }
      a.nl = L;
      a.text = T.join('\n').trim();
    },
    O = [];
  for (const p of S.points) {
    if (p.lay !== 'm' || p.virt || isDel(p)) continue;
    const N = A(p.id).nio || {},
      v = vals(p),
      B = [];
    p.rows.forEach((r, i) => {
      const m = marks(v[i]);
      if (!m.includes(1)) return;
      const t = ((N[i] || {}).t || '').trim().replace(/\s*\n\s*/g, ' ');
      if (t) B.push([r + ':', r + ': ' + t]);
      if (!m.includes(2))
        O.push(['- ' + p.label + ', ' + r, '- ' + p.label + ', ' + r + drTxt(N[i]) + (t ? ': ' + t : ''), (N[i] || {}).dr || 9]);
    });
    mix(nioB(p), B);
  }
  mix(nioO(), O);
}
$('mxBox').oninput = e => {
  if (e.target.id !== 'nioT') return;
  const p = cur(),
    N = (A(p.id).nio = A(p.id).nio || {});
  const i = +nioAn.split('|').pop();
  (N[i] = N[i] || {}).t = e.target.value;
  nioSync();
  saveMeta();
};
$('mxBox').onchange = async e => {
  if (e.target.id === 'nioF') {
    const p = cur(),
      N = (A(p.id).nio = A(p.id).nio || {}),
      i = +nioAn.split('|').pop(),
      x = (N[i] = N[i] || {});
    if (/^\d{4}-\d\d-\d\d$/.test(e.target.value)) x.fr = e.target.value;
    else delete x.fr;
    nioSync();
    saveMeta();
    return;
  }
  if (!e.target.dataset.nf) return;
  const vn = /^[vn]$/.test(e.target.dataset.nf) ? e.target.dataset.nf : '';
  const p = cur(),
    i = +nioAn.split('|').pop(),
    fs = [...e.target.files],
    q = nioB(p);
  e.target.value = '';
  if (!q || !fs.length) return;
  $('nioM').textContent = 'Speichere Foto …';
  let ort = '';
  try {
    for (const f of fs) {
      const j = await toJpeg(f),
        id = uid();
      await queue(() => putB('f:' + id, j.bytes));
      A(q.id).files.push({
        id,
        kind: 'img',
        name: safeName(p.rows[i]).slice(0, 60) + '.jpg',
        w: j.w,
        h: j.h,
        nr: p.id + '|' + i,
        cap: p.label + ', ' + p.rows[i],
        ...(vn ? { vn } : {})
      });
      ort = ort || (await ausFoto(f));
    }
    saveMeta();
    if (cur() === p) {
      renderMx();
      $('nioM').textContent += ort;
    }
    renderList();
  } catch (x) {
    const m = $('nioM');
    if (m) m.textContent = 'Foto nicht gespeichert: ' + fehlerText(x);
  }
};
function mSet(p, i, k, toggle) {
  const a = A(p.id),
    v = vals(p);
  const m = marks(v[i]);
  delete a.nv[i];
  if (p.virt) v[i] = toggle && v[i] === k ? null : k;
  else if (k === 0 || k === 4) v[i] = toggle && v[i] === k ? null : k;
  else if (k === 1)
    v[i] = m.includes(1) && toggle ? (v[i] > 9 ? v[i] - 10 : null) : v[i] === 2 || v[i] === 3 ? v[i] + 10 : v[i] > 9 ? v[i] : 1;
  else v[i] = m.includes(k) && toggle ? (v[i] > 9 ? 1 : null) : m.includes(1) ? 10 + k : k;
  if (p.virt) applyAnl();
  else nioSync();
  saveMeta();
}
function mAll(p, k) {
  const v = vals(p);
  v.forEach((x, i) => {
    if (x == null) v[i] = k;
  });
  if (p.virt) applyAnl();
  saveMeta();
}
$('mxBox').onclick = e => {
  const p = cur();
  if (!p || p.lay !== 'm' || istZu()) return;
  if (e.target.closest('[data-mvg]')) return mVergl();
  if (e.target.closest('[data-abw]')) return abwAuf();
  if (e.target.closest('[data-werk]')) return werk(true);
  {
    const w = e.target.closest('[data-wz]');
    if (w) {
      mR = Math.max(0, Math.min(p.rows.length - 1, mR + +w.dataset.wz));
      nioAn = marks(vals(p)[mR]).includes(1) ? p.id + '|' + mR : '';
      renderMx();
      return;
    }
    const d = e.target.closest('[data-dr]');
    if (d) {
      const N = (A(p.id).nio = A(p.id).nio || {}),
        i = +nioAn.split('|').pop(),
        x = (N[i] = N[i] || {});
      x.dr = x.dr === +d.dataset.dr ? 0 : +d.dataset.dr;
      nioSync();
      saveMeta();
      for (const q of d.parentNode.children) q.setAttribute('aria-pressed', +q.dataset.dr === x.dr);
      return;
    }
  }
  const q = e.target.closest('[data-all]');
  if (q) {
    const a = A(p.id),
      alt = JSON.stringify([a.vals, a.nv]),
      n = vals(p).filter(x => x == null).length;
    mAll(p, +q.dataset.all);
    renderStep();
    renderList();
    widerruf(n === 1 ? '1 Zeile gesetzt' : n + ' Zeilen gesetzt', () => {
      [a.vals, a.nv] = JSON.parse(alt);
      if (p.virt) applyAnl();
      else nioSync();
      saveMeta();
      renderStep();
      renderList();
    });
    return;
  }
  const b = e.target.closest('[data-k]'),
    r = e.target.closest('[data-r]');
  if (!r) return;
  const i = +r.dataset.r;
  if (e.target.closest('[data-nw]')) {
    const n = vals(p).findIndex((x, j) => j > i && x == null);
    mR = n < 0 ? mFirst(p) : n;
    nioAn = '';
    renderStep();
    renderList();
    return;
  }
  if (e.target.closest('.nio')) return;
  if (!b) {
    mR = i;
    nioAn = p.id + '|' + i;
    renderMx();
    return;
  }
  mSet(p, i, +b.dataset.k, true);
  if (!p.virt && marks(vals(p)[i]).includes(1)) {
    mR = i;
    nioAn = p.id + '|' + i;
    renderStep();
    renderList();
    return;
  }
  const n = vals(p).findIndex((x, j) => j > i && x == null);
  mR = n < 0 ? mFirst(p) : n;
  renderStep();
  renderList();
};
const mQ = p => p.rows[mR].replace(/\((.*?)\)/g, ', $1,') + '?';
function mTell(p) {
  renderStep();
  renderList();
  if (!S.set.speak) return;
  const on = !!(WH && WH.listening);
  if (on) stopRec();
  sayThen(mQ(p), () => {
    if (on && cur() === p) startRec();
  });
}
const MX5 = [
  [
    /^(alles |der |den )?rest(liche[ns]?)?( ist| sind)? (in ordnung|i ?o|okay|ok)$|^(alle|alles)( ist| sind)? (in ordnung|i ?o|okay|ok)$/,
    'all0'
  ],
  [/^(alles |der |den )?rest(liche[ns]?)?( ist| sind)? nicht vorhanden$|^alles nicht vorhanden$/, 'all4'],
  [/^nicht (in ordnung|i ?o|okay|ok)$|^defekt$|^not ok(ay)?$/, 1],
  [/^(in ordnung|i ?o|okay|ok|gut|passt)$/, 0],
  [/^(behoben|repariert|erledigt|corrected)$/, 2],
  [/^nicht (bearbeitet|gemacht|geprüft)$|^not done$/, 3],
  [/^nicht (vorhanden|da|verfügbar)$|^gibt es nicht$|^not available$/, 4]
];
const MX2 = [
  [/^(der )?rest (nein|nicht)$|^alles nein$/, 'all1'],
  [/^(der )?rest ja$|^alles ja$/, 'all0'],
  [/^(ja|ja bitte|vorhanden|yes)$/, 0],
  [/^(nein|nein danke|nicht vorhanden|gibt es nicht|no)$/, 1]
];
function mxHeard(p, t, c) {
  if (cur() !== p) return;
  c = c
    .replace(/-/g, ' ')
    .replace(/\bi\s*o\b/, 'io')
    .replace(/\s+/g, ' ');
  if (/^(stopp|stop)$/.test(c)) {
    stopRec();
    return;
  }
  if (/^(fertig|nächster punkt|nächster abschnitt)$/.test(c)) return next(live());
  const bm = /^(?:bemerkung(?:en)?|remarks?)\W+(.+)$/is.exec(t.trim());
  if (bm && !p.virt) {
    const q = S.points.find(x => x.lay === 'n' && x.chap === p.chap);
    if (q) {
      let x = joinT(getAns(q).replace(/[ \t]+$/, ''), whClean(bm[1]));
      if (S.set.norm) x = normSpeech(x);
      x = korrText(q, x);
      A(q.id).text = x;
      saveMeta();
      renderList();
      $('recState').textContent = 'Bemerkung notiert: ' + x;
    }
    return;
  }
  if (/^(weiter|überspringen)$/.test(c)) {
    if (mR + 1 < p.rows.length) {
      mR++;
      mTell(p);
    } else next(live());
    return;
  }
  if (c === 'zurück') {
    if (mR > 0) {
      mR--;
      mTell(p);
    } else prev(live());
    return;
  }
  const h = (p.virt ? MX2 : MX5).find(([r]) => r.test(c));
  if (!h) {
    $('recState').textContent =
      '„' + t + '“ nicht erkannt. Sag z. B. ' + (p.virt ? '„ja“ oder „nein“.' : '„in Ordnung“, „nicht vorhanden“ oder „Rest in Ordnung“.');
    return;
  }
  if (typeof h[1] === 'string') mAll(p, +h[1].slice(3));
  else mSet(p, mR, h[1]);
  const n = vals(p).findIndex((x, j) => j > mR && x == null),
    m = n < 0 ? vals(p).findIndex(x => x == null) : n;
  if (m < 0) {
    renderStep();
    renderList();
    next(live());
  } else {
    mR = m;
    mTell(p);
  }
}
// ---------- Bereitschaft: Zeitraum wählen, Feiertage trägt die App selbst ein ----------
const isZeitraum = p => !!p && S.job.kind === 'bereit' && p.label === 'Zeitraum';
const zrOf = t => {
  const m = [...String(t || '').matchAll(/(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})/g)].map(
    x => (x[3].length === 2 ? '20' + x[3] : x[3]) + '-' + pad(x[2]) + '-' + pad(x[1])
  );
  return m.length ? [m[0], m[1] || m[0]] : null;
};
function renderDat() {
  const z = zrOf(A(cur().id).text) || ['', ''];
  $('dV').value = z[0];
  $('dB').value = z[1];
}
function setDat() {
  const a = $('dV').value,
    b = $('dB').value || a;
  if (!a) return;
  const d = x => x.split('-').reverse().join('.');
  A(cur().id).text = d(a) + ' - ' + d(b < a ? a : b);
  bereitAuto();
  saveMeta();
  renderAll();
}
$('dV').onchange = setDat;
$('dB').onchange = setDat;
function bereitAuto() {
  if (!ZT) return;
  const z = zrOf(getAns(S.points.find(isZeitraum)));
  if (!z) return;
  const f = [],
    h = [];
  let k = z[0];
  for (let i = 0; i < 120 && k <= z[1]; i++) {
    const n = ZT.holiday(k);
    if (n) f.push(ZT.deD(k) + ' (' + n + ')');
    if (/-12-24$/.test(k)) h.push('Heiligabend ' + ZT.deD(k));
    if (/-12-31$/.test(k)) h.push('Silvester ' + ZT.deD(k));
    k = ZT.addDay(k, 1);
  }
  const put = (p, v) => {
    if (!p) return;
    const a = A(p.id);
    if (!a.text.trim() || a.text === a.auto) {
      a.text = v || '';
      a.auto = v || '';
    }
  };
  for (let i = 0; i < 3; i++)
    put(
      S.points.find(p => p.label === i + 1 + '. Feiertag'),
      i === 2 && f.length > 3 ? f.slice(2).join(', ') : f[i]
    );
  put(
    S.points.find(p => /^Heiligabend/.test(p.label)),
    h.join(', ')
  );
}
$('bYes').onclick = () => setCheck(true);
$('bNo').onclick = () => setCheck(false);
let keepRow = false;
function go(i, keep) {
  clearTimeout(normT);
  applyNorm(true);
  if (kLast && kLast.nav++ > 0) kLast = null;
  if (!keep) stopRec();
  S.idx = i;
  const gp = S.points[i];
  if (gp && gp.lay === 'g') {
    gCur = gFirstEmpty(gp);
    gAsk = false;
  }
  if (gp && gp.lay === 'm' && !keepRow) mR = mFirst(gp);
  keepRow = false;
  saveMeta();
  renderAll();
  if (!docEdit) {
    setFocus(true);
    reveal($('secStep'));
  }
  say();
}
// ---------- Bereiche (Tab-Leiste) ----------
// Im Dokument bearbeiten: dieselbe Eingabekarte sitzt dann als Leiste unter dem Dokument
let docEdit = false;
function placeStep() {
  const st = $('secStep'),
    sh = $('docSheet');
  if (docEdit) {
    if (st.parentNode !== sh) sh.append(st);
  } else if (st.parentNode === sh) $('ctx').after(st);
  document.body.classList.toggle('sheet', docEdit);
  fitDoc();
  $('bDocDone').hidden = !docEdit;
}
function closeSheet() {
  if (!docEdit) return;
  clearTimeout(normT);
  applyNorm(true);
  stopRec();
  docEdit = false;
  placeStep();
}
$('bDocDone').onclick = closeSheet;
// Dokument so hoch wie der Platz über der Leiste, damit das gewählte Feld immer sichtbar ist
function fitDoc() {
  const dv = $('docView');
  dv.style.maxHeight = docEdit ? Math.max(120, $('docSheet').getBoundingClientRect().top - dv.getBoundingClientRect().top - 8) + 'px' : '';
  if (docEdit) {
    lastCur = '';
    markCur();
  }
}
if (window.ResizeObserver) new ResizeObserver(fitDoc).observe($('docSheet'));
if (window.visualViewport) {
  const kb = () => {
    document.documentElement.style.setProperty(
      '--kb',
      Math.max(0, Math.round(innerHeight - visualViewport.height - visualViewport.offsetTop)) + 'px'
    );
    if (docEdit) requestAnimationFrame(fitDoc);
  };
  visualViewport.addEventListener('resize', kb);
  visualViewport.addEventListener('scroll', kb);
}
function neuZeig() {
  const v = document.body.dataset.view;
  if (!/^(abl|plan|akte|out|rk|mw)$/.test(v)) return;
  const y = rollY();
  document.body.classList.add('still');
  document.body.dataset.view = '';
  view(v);
  rollZu(y);
  setTimeout(() => document.body.classList.remove('still'), 60);
}
function view(v) {
  if (document.body.dataset.view === v) return;
  if (v !== 'doc') closeSheet();
  document.body.dataset.view = v;
  {
    const n = document.querySelector('.app .view[data-view="' + v + '"]'),
      wi = document.body.classList.contains('wi');
    for (const x of document.querySelectorAll('.view.ein')) x.classList.remove('ein');
    if (n && !wi && !pgTab(v)) n.classList.add('ein');
  }
  for (const b of document.querySelectorAll('.tabbar [data-v]'))
    b.setAttribute(
      'aria-current',
      b.dataset.v === (v === 'list' || v === 'doc' ? 'fill' : !LAP.matches && /^(akte|plan|abl|rk|anl|pm|zu|ve)$/.test(v) ? 'set' : v === 've' ? 'zu' : v)
        ? 'page'
        : 'false'
    );
  pgBau();
  rollZu(0);
  if (v === 'doc') schedPrev();
  if (v === 'akte') akShow();
  else akHide();
  if (KEY && W_) {
    if (v === 'rk' && RK) {
      RK.render();
      rkFuss();
      rkH = '';
      rkVor(80);
    }
    if (v === 'out') {
      syncDoc();
      renderOut();
      outAuto();
      if (MW)
        MW.stand().then(async j => {
          while (j && pgLauf()) await new Promise(r => setTimeout(r, 250));
          if (j && KEY && document.body.dataset.view === 'out') {
            syncDoc();
            renderOut();
          }
        });
    }
    if (v === 'plan' && PL) {
      PL.zeig();
      PL.render();
    }
    if (v === 'abl') renderAbl();
    if (v === 'mw' && MW) MW.zeig();
    // Beim Wischen soll die Nachbarseite schon gefüllt sein
    if ((v === 'time' || v === 'out') && MW && PGM.matches) setTimeout(() => KEY && document.body.dataset.view === v && MW.zeig(), 500);
    if (v === 'pm') renderPm();
    if (v === 'zu') renderZust();
    if (v === 've') renderVerl();
  }
  if (v === 'anl') anZeig();
  kopf();
}
function reveal(el) {
  if (/^(ctx|tripCard|secJob)$/.test(el.id)) setFocus(false);
  const v = el.closest('.view')?.dataset.view;
  if (v) view(v);
  if (PGM.matches && el.id === 'secStep') {
    pgBau();
    rollZu(0);
  } else if (document.body.classList.contains('wi')) el.scrollIntoView({ behavior: 'instant', block: 'start' });
  else requestAnimationFrame(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }));
}
document.querySelector('.tabbar').onclick = e => {
  const b = e.target.closest('[data-v]');
  if (!b) return;
  if (b.dataset.v === 'fill' && document.body.dataset.view === 'fill') setFocus(false);
  view(b.dataset.v);
};
// Falsches Datum oder falsche Uhrzeit: erst korrigieren, dann weiter
function stopBad() {
  clearTimeout(normT);
  applyNorm(true);
  const p = cur(),
    a = p && A(p.id);
  if (!a || (a.bad == null && !a.gbad)) return false;
  if (p.lay === 'g') {
    renderGrid();
    $('ansErr').textContent = 'Rot markierte Felder sind nicht übernommen. Datum so: 01.01.2027, Uhrzeit so: 19:00';
  } else {
    markAns();
    $('ans').focus();
  }
  return true;
}
const next = keep => {
  if (stopBad()) return;
  let j = S.idx + 1;
  while (j < S.points.length && (isDel(S.points[j]) || isSkip(S.points[j]))) j++;
  if (j < S.points.length) go(j, keep === true);
  else {
    stopRec();
    reveal($('secOut'));
  }
};
const prev = keep => {
  let j = S.idx - 1;
  while (j > 0 && (isDel(S.points[j]) || isSkip(S.points[j]))) j--;
  if (j >= 0) go(j, keep === true);
};
const openFrom = i => {
  const n = S.points.length;
  for (let k = 0; k < n; k++) {
    const j = (i + k) % n,
      q = S.points[j];
    if (isOpen(q)) return j;
  }
  return -1;
};
$('bOpen').onclick = () => {
  const j = openFrom(S.idx + 1);
  if (j >= 0) go(j);
};
$('stepNo').onclick = () => view('list');
const live = () => !!(WH && WH.listening);
$('bNext').onclick = () => next();
$('bPrev').onclick = () => prev();

// Dateien
async function toJpeg(file) {
  const bmp = await createImageBitmap(file);
  const sc = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * sc);
  c.height = Math.round(bmp.height * sc);
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
  return { bytes: new Uint8Array(await blob.arrayBuffer()), w: c.width, h: c.height };
}
function decodeText(buf) {
  // Excel speichert „Unicode-Text“ als UTF-16: am Anfangszeichen erkennbar, sonst an den vielen Nullen
  const k = new Uint8Array(buf.buffer || buf, buf.byteOffset || 0, Math.min(400, buf.byteLength)),
    n0 = k.reduce((a, x, i) => (x === 0 ? (a[i % 2]++, a) : a), [0, 0]),
    u = k[0] === 0xff && k[1] === 0xfe ? 'utf-16le' : k[0] === 0xfe && k[1] === 0xff ? 'utf-16be' : n0[1] > k.length * 0.3 ? 'utf-16le' : n0[0] > k.length * 0.3 ? 'utf-16be' : '';
  if (u) return new TextDecoder(u).decode(buf).replace(/^\uFEFF/, '');
  let t = new TextDecoder('utf-8').decode(buf);
  if (t.includes('\uFFFD'))
    try {
      t = new TextDecoder('windows-1252').decode(buf);
    } catch (e) {}
  return t.replace(/^\uFEFF/, '');
}
function parseCsv(t) {
  const lines = t.split(/\r?\n/).filter(l => l.trim() !== '');
  if (!lines.length) return [];
  const v = lines.slice(0, 8),
    d = [';', '\t'].find(q => v.some(l => l.split(q).length > 1)) || ',';
  const sp = l => {
    if (v.every(q => q.split(d).length < 2)) return [l];
    const out = [];
    let c = '',
      q = false;
    for (let i = 0; i < l.length; i++) {
      const ch = l[i];
      if (ch === '"') {
        if (q && l[i + 1] === '"') {
          c += '"';
          i++;
        } else q = !q;
      } else if (ch === d && !q) {
        out.push(c);
        c = '';
      } else c += ch;
    }
    out.push(c);
    return out.map(s => s.trim());
  };
  return lines.map(sp);
}
async function parseXlsx(buf, frag) {
  const z = await IMSWache.zip(buf);
  const P = s => IMSWache.xml(s, 'application/xml');
  const gt = (d, n) => [...d.getElementsByTagName(n)];
  let ss = [];
  const sf = z.file('xl/sharedStrings.xml');
  if (sf)
    ss = gt(P(await sf.async('string')), 'si').map(si =>
      gt(si, 't')
        .map(t => t.textContent)
        .join('')
    );
  let path = 'xl/worksheets/sheet1.xml',
    bl = 0;
  try {
    const wb = P(await z.file('xl/workbook.xml').async('string')),
      BS = gt(wb, 'sheet').filter(s => !/hidden/i.test(s.getAttribute('state') || ''));
    if (frag && BS.length > 1) {
      bl = await frag(BS.map(s => s.getAttribute('name')));
      if (bl < 0) return null;
    }
    const rid = BS[bl].getAttribute('r:id');
    const rel = gt(P(await z.file('xl/_rels/workbook.xml.rels').async('string')), 'Relationship').find(r => r.getAttribute('Id') === rid);
    if (rel) {
      const t = rel.getAttribute('Target');
      path = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '');
    }
  } catch (e) {}
  const sh = z.file(path);
  if (!sh) throw new IMSFehler('Tabellenblatt nicht gefunden');
  const rows = [],
    nrn = [],
    blatt = P(await sh.async('string'));
  for (const r of gt(blatt, 'row')) {
    const row = [];
    for (const c of gt(r, 'c')) {
      const ref = c.getAttribute('r') || '';
      let col = 0;
      for (const ch of ref.replace(/\d/g, '')) col = col * 26 + ch.charCodeAt(0) - 64;
      col = col ? col - 1 : row.length;
      const t = c.getAttribute('t'),
        v = gt(c, 'v')[0]?.textContent ?? '';
      let val =
        t === 's'
          ? (ss[+v] ?? '')
          : t === 'inlineStr'
            ? gt(c, 't')
                .map(x => x.textContent)
                .join('')
            : t === 'b'
              ? v === '1'
                ? 'WAHR'
                : 'FALSCH'
              : v;
      if (!t || t === 'n') {
        const n = +v;
        if (v !== '' && isFinite(n)) val = String(Math.round(n * 1e10) / 1e10).replace('.', ',');
      }
      row[col] = val;
    }
    for (let i = 0; i < row.length; i++) if (row[i] == null) row[i] = '';
    if (row.some(x => x !== '')) {
      nrn.push(+r.getAttribute('r') || nrn.length + 1);
      rows.push(row);
    }
  }
  // Verbundene Zellen einer Zeile: [Zeile, erste Spalte, letzte Spalte]. Nur der Einsatzplan braucht sie
  rows.mz = gt(blatt, 'mergeCell').flatMap(m => {
    const q = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(m.getAttribute('ref') || ''),
      sp = s => [...s].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1,
      i = q ? nrn.indexOf(+q[2]) : -1;
    return i < 0 ? [] : [[i, sp(q[1]), sp(q[3])]];
  });
  return rows;
}
$('fCam').onchange = $('fIn').onchange = async ev => {
  const p = cur(),
    a = A(p.id),
    msg = $('fileMsg');
  const fs = [...ev.target.files];
  ev.target.value = '';
  let n = 0,
    ort = '';
  for (const f of fs) {
    msg.textContent = 'Verarbeite ' + f.name + ' …';
    try {
      const id = IMSKrypto.kennung(20);
      if (/^image\//.test(f.type) || /\.(jpe?g|png|heic|heif|webp|gif|bmp)$/i.test(f.name)) {
        const j = await toJpeg(f);
        await queue(() => putB('f:' + id, j.bytes));
        a.files.push({ id, kind: 'img', name: f.name, w: j.w, h: j.h });
        ort = ort || (await ausFoto(f));
      } else if (/\.xlsx$/i.test(f.name)) {
        const ab = await f.arrayBuffer();
        const rows = await parseXlsx(ab);
        await queue(() => putJ('f:' + id, rows));
        await queue(() => putB('o:' + id, new Uint8Array(ab)));
        a.files.push({ id, kind: 'data', name: f.name, nrows: rows.length, preview: rows.slice(0, 3).map(r => r.slice(0, 6)) });
      } else if (/\.(csv|txt|tsv)$/i.test(f.name) || /^text\//.test(f.type)) {
        const ab = await f.arrayBuffer();
        const rows = parseCsv(decodeText(ab));
        await queue(() => putJ('f:' + id, rows));
        await queue(() => putB('o:' + id, new Uint8Array(ab)));
        a.files.push({ id, kind: 'data', name: f.name, nrows: rows.length, preview: rows.slice(0, 3).map(r => r.slice(0, 6)) });
      } else if (/\.xls$/i.test(f.name)) throw new IMSFehler('Altes Excel-Format (.xls) – bitte als .xlsx oder .csv speichern');
      else throw new IMSFehler('Dateityp nicht unterstützt');
      n++;
    } catch (e) {
      msg.textContent = f.name + ': ' + fehlerText(e);
      saveMeta();
      renderStep();
      renderList();
      return;
    }
  }
  msg.textContent = n ? n + ' Datei(en) verschlüsselt gespeichert.' + ort : '';
  saveMeta();
  renderStep();
  renderList();
};

// ---------- Sprache ----------
function voice() {
  const vs = speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith(IMSSprache.l));
  return vs.find(v => v.localService && /de-DE|en-GB/i.test(v.lang)) || vs.find(v => v.localService) || null;
}
function say() {
  if (!S.set.speak || !window.speechSynthesis || !cur()) return;
  const p = cur();
  if (live()) stopRec();
  const cx = p.ctx && p.ctx !== p.label ? ' Im Dokument steht: ' + p.ctx.replace(/…/g, ', Lücke, ') + '.' : '';
  const u = new SpeechSynthesisUtterance(
    TX('Punkt ' + (S.idx + 1) + ' von ' + S.points.length) +
      '. ' +
      p.label +
      '.' +
      TX(cx) +
      ' ' +
      TX(
        p.type === 'pick'
          ? 'Bitte wählen: ' + p.opts.map(o => o.label).join(', ') + '.'
          : p.lay === 'g'
            ? gQ(p) + '?'
            : p.lay === 'm'
              ? mQ(p)
              : TYPE_Q[p.type]
      )
  );
  u.lang = IMSSprache.loc;
  const v = voice();
  if (v) u.voice = v;
  else if (speechSynthesis.getVoices().length && !speechSynthesis.getVoices().some(x => x.localService)) return;
  u.onend = () => {
    if ((whOn() || S.set.rec) && p.type !== 'img' && cur() === p) startRec();
  };
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
$('bSpeak').onclick = () => {
  const s = S.set.speak;
  S.set.speak = true;
  say();
  S.set.speak = s;
};
// ---------- Gesprochene Zahlen und Satzzeichen umwandeln ----------
const NU = { null: 0, eins: 1, ein: 1, eine: 1, zwei: 2, zwo: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9 };
const NT = {
  zehn: 10,
  elf: 11,
  zwölf: 12,
  dreizehn: 13,
  vierzehn: 14,
  fünfzehn: 15,
  sechzehn: 16,
  siebzehn: 17,
  achtzehn: 18,
  neunzehn: 19
};
const NZ = { zwanzig: 20, dreißig: 30, dreissig: 30, vierzig: 40, fünfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90 };
function p99(s) {
  if (s === '') return 0;
  if (s in NT) return NT[s];
  if (s in NZ) return NZ[s];
  if (s in NU && s !== 'null') return NU[s];
  const m = s.match(
    /^(ein|zwei|drei|vier|fünf|sechs|sieben|acht|neun)und(zwanzig|dreißig|dreissig|vierzig|fünfzig|sechzig|siebzig|achtzig|neunzig)$/
  );
  return m ? NU[m[1]] + NZ[m[2]] : null;
}
function p999(s) {
  const m = s.match(/^(.*?)hundert(.*)$/);
  if (m) {
    const h = m[1] === '' ? 1 : p99(m[1]),
      r = p99(m[2]);
    return h == null || r == null || h > 9 ? null : h * 100 + r;
  }
  return p99(s);
}
function pNum(s) {
  s = s.toLowerCase();
  if (s === 'null') return 0;
  if (!s) return null;
  let m = s.match(/^(.*?)million(?:en)?(.*)$/);
  if (m) {
    const a = m[1] === '' ? 1 : p999(m[1].replace(/e$/, '')),
      b = pNum0(m[2]);
    return a == null || b == null ? null : a * 1e6 + b;
  }
  return pNum0(s);
}
function pNum0(s) {
  if (s === '') return 0;
  const m = s.match(/^(.*?)tausend(.*)$/);
  if (m) {
    const a = m[1] === '' ? 1 : p999(m[1]),
      b = p999(m[2]);
    return a == null || b == null ? null : a * 1000 + b;
  }
  return p999(s);
}
const ARTICLE = /^(ein|eine)$/i;
const SIGNS = {
  punkt: '.',
  komma: ',',
  doppelpunkt: ':',
  fragezeichen: '?',
  ausrufezeichen: '!',
  semikolon: ';',
  strichpunkt: ';',
  bindestrich: '-',
  schrägstrich: '/',
  prozent: '%'
};
function normSpeech(text) {
  if (IMSSprache.en) return IMSSprache.zahlen(text);
  text = text.replace(/[^\S\n]*\b(nächste|neue) spalte\b[.,]?[^\S\n]*/gi, ' | ');
  const tk = (text.match(/\n|[^\S\n]+|[\p{L}]+|\d+(?:[.,]\d+)*|[^\s\p{L}\d]/gu) || []).map(t => ({
    t,
    k: t === '\n' ? 'nl' : /^\s+$/.test(t) ? 'ws' : /^\p{L}+$/u.test(t) ? 'w' : /^\d/.test(t) ? 'n' : 'p'
  }));
  const nxt = (i, d = 1) => {
    let j = i + d;
    while (tk[j] && (tk[j].k === 'ws' || tk[j].k === 'x')) j += d;
    return j;
  };
  // 1) Zahlwörter (auch über Leerzeichen hinweg: „zwei tausend fünfhundert“)
  for (let i = 0; i < tk.length; i++) {
    const x = tk[i];
    if (x.k !== 'w' || pNum(x.t) == null) continue;
    let j = i,
      group = [i];
    while (true) {
      const k = nxt(j);
      if (tk[k] && tk[k].k === 'w' && pNum(tk[k].t) != null && tk[k - 1].k === 'ws' && tk[k - 1].t.length < 3) {
        group.push(k);
        j = k;
      } else break;
    }
    let best = null;
    for (let e = group.length; e > 0; e--) {
      const v = pNum(
        group
          .slice(0, e)
          .map(g => tk[g].t)
          .join('')
      );
      if (v != null) {
        best = { e, v };
        break;
      }
    }
    if (!best) continue;
    const used = group.slice(0, best.e);
    if (used.length === 1 && ARTICLE.test(x.t)) {
      const k = nxt(i);
      const s = tk[k] && tk[k].k === 'w' && /^(punkt|komma)$/i.test(tk[k].t);
      const k2 = s && nxt(k);
      if (!(s && tk[k2] && (tk[k2].k === 'n' || (tk[k2].k === 'w' && pNum(tk[k2].t) != null)))) continue;
    }
    tk[i] = { t: String(best.v), k: 'n' };
    for (let q = i + 1; q <= used[used.length - 1]; q++) tk[q] = { t: '', k: 'x' };
    i = used[used.length - 1];
  }
  const L = tk.filter(x => x.k !== 'x');
  tk.length = 0;
  tk.push(...L);
  // 2) Dezimalzahlen: 2 Punkt 5 → 2.5, 2 Komma 5 → 2,5
  for (let i = 0; i < tk.length; i++) {
    if (tk[i].k !== 'n') continue;
    const k = nxt(i);
    if (!tk[k] || tk[k].k !== 'w' || !/^(punkt|komma)$/i.test(tk[k].t)) continue;
    const k2 = nxt(k);
    if (tk[k2] && tk[k2].k === 'n' && /^\d+$/.test(tk[k2].t)) {
      tk[i] = { t: tk[i].t + (/^punkt$/i.test(tk[k].t) ? '.' : ',') + tk[k2].t, k: 'n' };
      for (let q = i + 1; q <= k2; q++) tk[q] = { t: '', k: 'x' };
      i--;
    }
  }
  // 3) gesprochene Satzzeichen und Befehle
  let out = [];
  const trimL = () => {
    while (out.length && out[out.length - 1].k === 'ws') out.pop();
  };
  for (let i = 0; i < tk.length; i++) {
    const x = tk[i];
    if (x.k === 'x') continue;
    const lw = x.k === 'w' ? x.t.toLowerCase() : '';
    if (lw === 'neue' || lw === 'neuer') {
      const k = nxt(i);
      if (tk[k] && /^(zeile|absatz)$/i.test(tk[k].t)) {
        trimL();
        out.push({ t: '\n', k: 'nl' });
        i = k;
        while (tk[i + 1] && tk[i + 1].k === 'ws') i++;
        continue;
      }
    }
    if (lw === 'absatz' && (out.length === 0 || out[out.length - 1].k === 'ws')) {
      trimL();
      out.push({ t: '\n', k: 'nl' });
      while (tk[i + 1] && tk[i + 1].k === 'ws') i++;
      continue;
    }
    if (lw === 'minus') {
      const k = nxt(i);
      if (tk[k] && tk[k].k === 'n') {
        out.push({ t: '-' + tk[k].t, k: 'n' });
        i = k;
        continue;
      }
    }
    if (lw === 'grad' && out.length && (out[out.length - 1].k === 'n' || (out[out.length - 2] || {}).k === 'n')) {
      trimL();
      const k = nxt(i);
      if (tk[k] && /^celsius$/i.test(tk[k].t)) {
        out.push({ t: ' °C', k: 'p' });
        i = k;
      } else out.push({ t: '°', k: 'p' });
      continue;
    }
    if (lw in SIGNS) {
      const sg = SIGNS[lw];
      trimL();
      if (sg === '%' && out.length && out[out.length - 1].k === 'n') out.push({ t: ' %', k: 'p' });
      else out.push({ t: sg, k: 'p' });
      if (sg === '-' || sg === '/') {
        while (tk[i + 1] && tk[i + 1].k === 'ws') i++;
      }
      continue;
    }
    out.push(x);
  }
  // 4) Großschreibung nach Satzende
  let cap = false,
    res = '';
  for (const x of out) {
    if (x.k === 'w' && cap) {
      res += x.t[0].toUpperCase() + x.t.slice(1);
      cap = false;
      continue;
    }
    if (x.k === 'p' && /[.?!]/.test(x.t) && !/^\d/.test(x.t)) cap = true;
    else if (x.k === 'nl') cap = true;
    else if (x.k !== 'ws') cap = false;
    res += x.t;
  }
  return res.replace(/[^\S\n]+\n/g, '\n');
}

const SR = () => window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null,
  recWant = false,
  recBase = '',
  recRestarts = 0;
const joinT = (a, b) => (!b ? a : !a ? b : a.endsWith('\n') || b.startsWith('\n') || a.endsWith(' ') ? a + b : a + ' ' + b);
function stopRec(flush) {
  if (WH && WH.listening) {
    WH.stop(!!flush);
    return;
  }
  recWant = false;
  if (rec) {
    const r = rec;
    rec = null;
    try {
      r.abort();
    } catch (e) {}
  }
  $('bMic').setAttribute('aria-pressed', 'false');
  $('recState').textContent = '';
  $('recLive').textContent = '';
}
function startRec() {
  if (whOn()) {
    whStart();
    return;
  }
  const C = SR();
  if (!C || !S.set.rec) return;
  stopRec();
  try {
    speechSynthesis.cancel();
  } catch (e) {}
  recWant = true;
  recRestarts = 0;
  recBase = $('ans').value.replace(/\s+$/, '');
  openRec();
}
function openRec() {
  const C = SR(),
    p = cur();
  if (!p) return;
  const r = new C();
  rec = r;
  r.lang = IMSSprache.loc;
  r.interimResults = true;
  r.continuous = true;
  r.maxAlternatives = 1;
  const done = new Set();
  r.onresult = e => {
    if (rec !== r) return;
    if (
      p.lay === 'g' ||
      p.lay === 'm' ||
      [...e.results].some(x => {
        const q = befKurz(
          IMSSprache.bef(
            x[0].transcript
              .toLowerCase()
              .replace(/[.!?,;:…]+/g, '')
              .trim()
          )
        );
        return x.isFinal && (DEL.test(q) || UNDEL.test(q));
      })
    ) {
      for (let i = 0; i < e.results.length; i++) {
        const x = e.results[i];
        if (x.isFinal && !done.has(i)) {
          done.add(i);
          whText(p, (x[0].transcript || '').trim());
        }
      }
      return;
    }
    const fin = [];
    let inter = '',
      cmd = null;
    for (let i = 0; i < e.results.length; i++) {
      const res = e.results[i],
        t = (res[0]?.transcript || '').trim();
      if (!t) continue;
      if (!res.isFinal) {
        inter += (inter ? ' ' : '') + t;
        continue;
      }
      const c = IMSSprache.bef(
        t
          .toLowerCase()
          .replace(/[.!?,;:]+$/, '')
          .trim()
      );
      if (/^(neue zeile|neuer absatz|absatz)$/.test(c)) {
        fin.push('\n');
        continue;
      }
      if (c.length <= 160 && GOTO.test(c) && findPoint(GOTO.exec(c)[1]) >= 0) {
        if (!done.has(i)) {
          done.add(i);
          cmd = 'goto:' + c;
        }
        continue;
      }
      if (/^(weiter|nächster punkt|zurück|stopp|stop|fertig)$/.test(c) || (p.type === 'check' && /^(ja|nein)$/.test(c))) {
        if (!done.has(i)) {
          done.add(i);
          cmd = c;
        }
        continue;
      }
      fin.push(t);
    }
    let add = fin.reduce((a, t) => (t === '\n' ? a.replace(/ $/, '') + '\n' : joinT(a, t)), '');
    let text = joinT(recBase, add);
    if (S.set.norm) text = normSpeech(text);
    if (fin.length) text = korrText(p, text);
    if (p.type !== 'check' && p.type !== 'pick') {
      setAns(p, text);
    }
    $('recLive').textContent = inter ? '… ' + (S.set.norm ? normSpeech(inter) : inter) : '';
    if (cmd && cmd.startsWith('goto:')) {
      goSpoken(cmd.slice(5));
      return;
    }
    if (cmd) {
      if (cmd === 'zurück') prev();
      else if (/^(stopp|stop|fertig)$/.test(cmd)) stopRec();
      else if (cmd === 'ja' || cmd === 'nein') {
        stopRec();
        setCheck(cmd === 'ja');
      } else next();
    }
  };
  r.onerror = e => {
    if (rec !== r) return;
    if (e.error === 'no-speech' || e.error === 'aborted') return;
    recWant = false;
    $('recState').textContent =
      e.error === 'not-allowed' || e.error === 'service-not-allowed'
        ? 'Mikrofon nicht erlaubt – bitte in den Browser-Einstellungen freigeben, oder das Mikrofon der Tastatur nutzen.'
        : e.error === 'network'
          ? 'Die Spracherkennung dieses Browsers braucht Internet – nutze das Mikrofon der Tastatur.'
          : 'Spracherkennung: ' + e.error;
  };
  r.onend = () => {
    if (rec !== r) return;
    if (recWant && recRestarts < 40 && cur() === p) {
      recRestarts++;
      recBase = $('ans').value.replace(/\s+$/, '');
      setTimeout(() => {
        if (recWant && rec === r) openRec();
      }, 150);
    } else {
      rec = null;
      recWant = false;
      $('bMic').setAttribute('aria-pressed', 'false');
      $('recState').textContent = '';
      $('recLive').textContent = '';
    }
  };
  try {
    r.start();
    $('bMic').setAttribute('aria-pressed', 'true');
    $('recState').textContent = '🎤 Ich höre zu – sprich ganz normal. Befehle: „weiter“, „zurück“, „neue Zeile“, „stopp“.';
  } catch (e) {
    recWant = false;
    $('recState').textContent = 'Spracherkennung nicht verfügbar.';
  }
}
const micReady = () => whOn() || !!(S.set.rec && SR());
$('bMic').onclick = () => {
  if (rec || (WH && WH.listening)) stopRec(true);
  else if (micReady()) startRec();
  else {
    reveal($('whBox'));
    $('whMsg').textContent =
      'Zum Diktieren einmal das Sprachmodell laden und den Haken bei „Offline-Spracherkennung“ setzen. Danach steht der Knopf in jedem Feld bereit.';
  }
};

// ---------- Offline-Spracherkennung (Whisper, läuft auf dem Gerät) ----------
const WH = window.IMSWhisper || null;
let whHave = { base: false, small: false };
const whModel = () => (S.set.whSmall ? 'small' : 'base');
function whOn() {
  return !!(WH && WH.available && S.set.wh && whHave[whModel()]);
}
const getAns = p => A(p.id).text || '';
function setAns(p, t) {
  putAns(p, t);
  const a = A(p.id);
  if (cur() === p) {
    $('ans').value = a.bad ?? a.text;
    markAns();
    renderKorr();
    szZeig(200, true);
  }
  saveMeta();
  renderList();
}
// Whisper hängt an jeden Abschnitt selbst einen Punkt an. Mit „Zahlen und Satzzeichen umwandeln“ gilt nur der gesprochene („… Punkt“).
const whClean = t => (S.set.norm ? t.replace(/\s*[.!?…]+$/, '').trim() : t);
// „gehe zu Messwerte“, „spring zu Punkt 5“, „zeige Bilder“ …
// Sprachbefehle sind kurz: gekürzt und mit einfachen Leerzeichen bleiben auch die langen Suchmuster schnell
const befKurz = c => WA.kurz(c, 160).replace(/\s+/g, ' ').trim();
const GOTO =
  /^(?:geh(?:e|t|en)?|spring(?:e|t)?|wechsle|wechsel|navigiere)\s+(?:mal\s+|bitte\s+)?(?:zu(?:m|r)?|auf|nach|in|zu dem|zu der)?\s*(?:den\s+|die\s+|das\s+)?(.+)$/;
const nrm = x =>
  x
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\p{N} ]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
function bestMatch(labels, q) {
  const qw = q.split(' ').filter(w => w.length > 1);
  let best = -1,
    bs = 0;
  labels.forEach((lb, i) => {
    const l = nrm(lb);
    if (!l) return;
    let sc = 0;
    if (l === q) sc = 100;
    else if (l.startsWith(q)) sc = 80;
    else if (l.includes(q)) sc = 60;
    else {
      const lw = l.split(' ');
      const hit = qw.filter(w =>
        lw.some(
          x =>
            x.startsWith(w.slice(0, Math.max(4, Math.ceil(w.length * 0.7)))) ||
            w.startsWith(x.slice(0, Math.max(4, Math.ceil(x.length * 0.7))))
        )
      ).length;
      sc = qw.length ? (hit / qw.length) * 50 : 0;
    }
    if (sc > bs) {
      bs = sc;
      best = i;
    }
  });
  return bs >= 25 ? best : -1;
}
const numOf = q => (/^\d+$/.test(q) ? +q : pNum(q.replace(/\s+/g, '')));
function findPoint(q) {
  q = nrm(q).replace(/^(punkt|feld|abschnitt|nummer)\s+/, '');
  if (!q) return -1;
  const d = numOf(q);
  if (d != null && d >= 1 && d <= S.points.length) return d - 1;
  return bestMatch(
    S.points.map(p => p.label),
    q
  );
}
function findChap(q) {
  q = nrm(q).replace(/^(punkt|kapitel|abschnitt|nummer)\s+/, '');
  const ch = S.chaps || [];
  if (!q || !ch.length) return -1;
  const d = numOf(q);
  if (d != null && d >= 1 && d <= ch.length) return d - 1;
  let i = bestMatch(ch, q);
  if (i < 0) {
    const k = bestMatch(
      S.points.map(p => p.label),
      q
    );
    if (k >= 0 && S.points[k].chap) i = ch.indexOf(S.points[k].chap);
  }
  return i;
}
// „lösche Punkt Hardcopys“, „Kapitel 5 löschen“, „Punkt Hardcopys wiederherstellen“
const DEL =
  /^(?:lösch(?:e)?|entfern(?:e)?|streich(?:e)?)\s+(?:bitte\s+)?(?:den\s+|das\s+|die\s+)?(?:punkt|kapitel|abschnitt)\s+(.+)$|^(?:punkt|kapitel|abschnitt)\s+(.+?)\s+(?:löschen|entfernen|streichen)$/;
const UNDEL =
  /^(?:stell(?:e)?|hol(?:e)?)\s+(?:den\s+|das\s+|die\s+)?(?:punkt|kapitel|abschnitt)\s+(.+?)\s+wieder\s*(?:her|zurück)$|^(?:punkt|kapitel|abschnitt)\s+(.+?)\s+wieder\s*(?:herstellen|her)$/;
const isDel = p => !!p && !!p.chap && (S.del || []).includes(p.chap);
function setChap(name, del, spoken) {
  S.del = (S.del || []).filter(x => x !== name);
  if (del) S.del.push(name);
  saveMeta();
  renderAll();
  const t = del
    ? 'Kapitel „' + name + '“ wird aus Dokument und Inhaltsverzeichnis entfernt.'
    : 'Kapitel „' + name + '“ ist wieder im Dokument.';
  $('recState').textContent = t + (del ? ' Rückgängig: „Kapitel ' + name + ' wiederherstellen“.' : '');
  if (spoken) sayText(t.replace(/[„“]/g, ''), true);
}
// Whisper macht aus „Punkt“ oft einen Satzpunkt – kurze Befehle „lösche Hardcopys“ deshalb auch ohne „Punkt/Kapitel“
const DEL3 = /^(?:lösch\w*|entfern\w*|streich\w*)\s+(?:bitte\s+)?(?:den\s+|das\s+|die\s+)?(.+)$/,
  UNDEL3 = /^(.+?)\s+wieder\s*(?:herstellen|her)$/;
const strongChap = q => {
  const i = findChap(q);
  if (i < 0) return false;
  const a = nrm(S.chaps[i]),
    b = nrm(q).replace(/^(punkt|kapitel|abschnitt)\s+/, '');
  return /^\d+$/.test(b) || a.includes(b) || b.includes(a) || a.split(' ').some(w => w.length > 3 && b.includes(w.slice(0, 5)));
};
function delSpoken(c) {
  c = befKurz(c);
  let m = DEL.exec(c),
    undo = false;
  if (!m) {
    m = UNDEL.exec(c);
    undo = true;
  }
  if (!m && c.split(' ').length <= 5) {
    m = DEL3.exec(c);
    undo = false;
    if (!m) {
      m = UNDEL3.exec(c);
      undo = true;
    }
    if (m && !strongChap(m[1])) m = null;
  }
  if (!m) return false;
  const q = m[1] || m[2],
    i = findChap(q);
  if (i >= 0 && !undo && kapFest(S.chaps[i])) {
    $('recState').textContent = 'Kapitel mit Kästchen oder Bemerkungen bleiben in der Checkliste.';
    sayText('Kapitel mit Kästchen oder Bemerkungen bleiben in der Checkliste.', true);
    return true;
  }
  if (i < 0) {
    $('recState').textContent = 'Kapitel „' + q + '“ nicht gefunden.';
    sayText('Kapitel ' + q + ' nicht gefunden.', true);
    return true;
  }
  setChap(S.chaps[i], !undo, true);
  return true;
}
// Whisper verhört „gehe zu“ manchmal als „die zu“ / „geht zu“ – kurze Sätze dieser Form auch akzeptieren
const GOTO2 = /^(?:die|sie|geh\w*|jetzt|bitte|ich)\s+(?:zu(?:m|r)?|nach|auf|jetzt)\s+(?:den\s+|die\s+|das\s+)?(.+)$/;
function goSpoken(c) {
  c = befKurz(c);
  let m = GOTO.exec(c);
  if (!m) {
    m = GOTO2.exec(c);
    if (!m || c.split(' ').length > 6 || findPoint(m[1]) < 0) return false;
  }
  const i = findPoint(m[1]);
  if (i < 0) {
    $('recState').textContent = 'Punkt „' + m[1] + '“ nicht gefunden – sag z. B. „gehe zu Messwerte“ oder „gehe zu Punkt 5“.';
    sayText('Punkt ' + m[1] + ' nicht gefunden.');
    return true;
  }
  go(i, live());
  return true;
}
function whText(p, t) {
  poke();
  const c = IMSSprache.bef(
    t
      .toLowerCase()
      .replace(/[.!?,;:…]+/g, '')
      .trim()
  );
  if (delSpoken(c)) return;
  if (goSpoken(c)) return;
  if (p.lay === 'g') {
    gridHeard(p, t, c);
    return;
  }
  if (p.lay === 'm') {
    mxHeard(p, t, c);
    return;
  }
  if (p.type === 'pick') {
    if (cur() !== p) return;
    const k = p.opts.findIndex(o => nrm(o.label) === nrm(c) || nrm(c).endsWith(nrm(o.label)));
    if (k >= 0) {
      setCheck(k);
      return;
    }
  }
  if (/^(neue zeile|neuer absatz|absatz)$/.test(c)) {
    if (p.type !== 'check') setAns(p, getAns(p).replace(/[ \t]+$/, '') + '\n');
    return;
  }
  if (/^(weiter|nächster punkt|zurück|stopp|stop|fertig)$/.test(c) || (p.type === 'check' && /^(ja|nein)$/.test(c))) {
    if (cur() !== p) return;
    if (/^(stopp|stop|fertig)$/.test(c)) {
      stopRec();
      return;
    }
    if (c === 'ja' || c === 'nein') {
      setCheck(c === 'ja');
      return;
    }
    if (c === 'zurück') prev(live());
    else next(live());
    return;
  }
  if (p.type === 'check') return;
  let text = joinT(getAns(p).replace(/[ \t]+$/, ''), whClean(t));
  if (S.set.norm) text = normSpeech(text);
  const k = dKind(p);
  if (k && k !== 'e') text = S.set.norm ? normSpeech(whClean(t)) : whClean(t);
  else text = korrText(p, text);
  setAns(p, text);
}
function whStart() {
  const p = cur();
  if (!p) return;
  try {
    speechSynthesis.cancel();
  } catch (e) {}
  WH.start(whModel(), {
    text: t => {
      const q = cur();
      if (q) whText(q, t);
    },
    state: (st, n, msg) => {
      const on = st === 'listen' || (st === 'busy' && WH.listening);
      $('bMic').setAttribute('aria-pressed', String(on || st === 'load'));
      const sp = $('bMic').querySelector('span');
      if (sp) sp.textContent = on || st === 'load' ? 'Stopp' : 'Diktieren';
      $('recState').textContent =
        st === 'load'
          ? '⏳ ' + msg
          : st === 'listen'
            ? '🎤 Ich höre zu (offline) – sprich normal, kurze Pause nach jedem Satz. Befehle: „weiter“, „zurück“, „gehe zu …“, „neue Zeile“, „stopp“.'
            : st === 'error'
              ? msg
              : WH.listening
                ? $('recState').textContent
                : '';
      $('recLive').textContent = n ? '… erkenne Sprache' : '';
    }
  });
}
async function whRefresh() {
  if (!WH || !WH.available) {
    $('whBox').hidden = true;
    return;
  }
  try {
    whHave.base = (await WH.status('base')).ok;
    whHave.small = (await WH.status('small')).ok;
  } catch (e) {}
  const m = whModel(),
    have = whHave[m];
  $('whLoad').hidden = have;
  $('whDel').hidden = !(whHave.base || whHave.small);
  $('whLoad').textContent = 'Sprachmodell „' + m + '“ laden (' + WH.mb(WH.sizes[m]) + ')';
  if (!$('whProg').hidden) return;
  $('whMsg').textContent = have
    ? 'Modell „' + m + '“ ist auf dem Gerät (verschlüsselt). 🎤 tippen zum Sprechen.'
    : S.set.wh
      ? 'Modell „' + m + '“ fehlt noch – einmal laden (WLAN empfohlen), danach geht alles offline.'
      : '';
  renderStep();
}
async function whGet() {
  const m = whModel(),
    bar = $('whProg'),
    msg = $('whMsg');
  $('whLoad').disabled = true;
  bar.hidden = false;
  try {
    await WH.download(m, (d, t) => {
      bar.value = t ? d / t : 0;
      msg.textContent = 'Lade „' + m + '“ von der eigenen Adresse und prüfe jede Datei: ' + WH.mb(d) + ' von ' + WH.mb(t);
    });
    bar.hidden = true;
    await whRefresh();
    msg.textContent = 'Fertig: Modell „' + m + '“ geprüft und verschlüsselt gespeichert. Ab jetzt offline nutzbar.';
  } catch (e) {
    bar.hidden = true;
    msg.textContent = 'Laden abgebrochen: ' + fehlerText(e) + ' – „Sprachmodell laden“ setzt dort fort, wo es aufgehört hat.';
    $('whLoad').hidden = false;
  }
  $('whLoad').disabled = false;
}
if (WH) {
  $('sWh').onchange = e => {
    S.set.wh = e.target.checked;
    if (!S.set.wh) stopRec();
    saveMeta();
    whRefresh().then(() => {
      if (S.set.wh && !whHave[whModel()]) whGet();
    });
  };
  $('sWhSmall').onchange = e => {
    S.set.whSmall = e.target.checked;
    stopRec();
    WH.unload();
    saveMeta();
    whRefresh().then(() => {
      if (S.set.wh && !whHave[whModel()]) {
        $('whMsg').textContent =
          'Modell „' +
          whModel() +
          '“ ist noch nicht auf dem Gerät (' +
          WH.mb(WH.sizes[whModel()]) +
          '). Zum Laden auf „Sprachmodell laden“ tippen.';
      }
    });
  };
  $('whLoad').onclick = whGet;
  $('whDel').onclick = async () => {
    stopRec();
    for (const m of ['base', 'small']) if (whHave[m]) await WH.remove(m);
    await whRefresh();
    $('whMsg').textContent = 'Sprachmodelle vom Gerät gelöscht.';
  };
} else $('whBox').hidden = true;
