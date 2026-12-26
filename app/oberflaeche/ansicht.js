/* Service Tool 2.19 – Große Ansicht, Sammelmappe, Textbausteine, letzter Stand der Anlage */
// ---------- Große Ansicht: PDF, Unterschrift, Auswertung ----------
let fuId = 0;
function closeFull() {
  const zu = fuZu;
  fuZu = null;
  if (zu) setTimeout(() => KEY && zu(), 0);
  if ($('full').hidden) return;
  fuId++;
  $('full').hidden = true;
  $('fuIn').innerHTML = '';
  $('fuB').innerHTML = '';
  $('fuIn').onclick = $('fuIn').onchange = $('fuIn').oninput = null;
}
$('fuX').onclick = () => closeFull();
let fuZu = null;
// Bildschirm anlassen, solange ein geführter Ablauf offen ist. Kann das Gerät das nicht, bleibt alles wie bisher
let waL = null,
  waAn = false;
async function wach(an) {
  waAn = an;
  try {
    if (an && !waL && navigator.wakeLock && document.visibilityState === 'visible') {
      const l = await navigator.wakeLock.request('screen');
      if (!waAn) return void l.release();
      waL = l;
      l.addEventListener('release', () => (waL = null));
    } else if (!an && waL) await waL.release();
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => waAn && wach(!$('full').hidden));
function full(title, html, btns, zu) {
  fuId++;
  fuZu = zu || null;
  $('fuB').onclick = null;
  $('fuT').textContent = title;
  $('fuT').dataset.de = $('full').dataset.t = title;
  $('fuIn').innerHTML = html;
  $('fuIn').onclick = $('fuIn').onchange = $('fuIn').oninput = null;
  $('fuB').innerHTML = '';
  for (const [l, c, fn] of btns || []) {
    const b = document.createElement('button');
    b.textContent = l;
    b.className = c || '';
    b.dataset.fb = l;
    b.onclick = fn;
    $('fuB').append(b);
  }
  $('full').hidden = false;
  $('fuIn').scrollTop = 0;
  return fuId;
}
async function zeigePdf(title, bytes, name, mail) {
  const id = full(title, '<p class="mut">PDF wird geöffnet …</p>', [
    [
      mail ? 'Per Mail senden' : 'Senden oder sichern',
      'pri',
      async () => {
        const f = new File([bytes], name, { type: 'application/pdf' });
        if (navigator.canShare && navigator.canShare({ files: [f] })) {
          try {
            await navigator.share({ files: [f], ...(mail || {}) });
          } catch (e) {
            if (e.name !== 'AbortError') anchorSave(name, f);
          }
        } else anchorSave(name, f);
      }
    ]
  ]);
  try {
    await AN.showPdf(bytes, $('fuIn'), () => id === fuId);
  } catch (e) {
    if (id === fuId) $('fuIn').innerHTML = `<p class="msg">${esc(fehlerText(e))} Senden und Sichern geht trotzdem.</p>`;
  }
}
// Unterschriftenfeld: Linienzüge statt Bild, dadurch scharf und klein
function sigPad(c, on) {
  const x = c.getContext('2d'),
    g = { w: c.width, h: c.height, s: [] };
  let l = null;
  x.lineWidth = 4;
  x.lineCap = x.lineJoin = 'round';
  x.strokeStyle = '#10243a';
  const at = e => {
    const r = c.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) * c.width) / r.width), Math.round(((e.clientY - r.top) * c.height) / r.height)];
  };
  c.onpointerdown = e => {
    e.preventDefault();
    try {
      c.setPointerCapture(e.pointerId);
    } catch (z) {}
    g.s.push((l = at(e)));
    x.beginPath();
    x.moveTo(l[0], l[1]);
    x.lineTo(l[0] + 0.1, l[1]);
    x.stroke();
  };
  c.onpointermove = e => {
    if (!l) return;
    e.preventDefault();
    const p = at(e),
      n = l.length;
    if (Math.hypot(p[0] - l[n - 2], p[1] - l[n - 1]) < 3) return;
    x.beginPath();
    x.moveTo(l[n - 2], l[n - 1]);
    x.lineTo(...p);
    x.stroke();
    l.push(...p);
  };
  c.onpointerup = c.onpointercancel = () => {
    if (l) {
      l = null;
      on && on(g);
    }
  };
  g.leer = () => {
    g.s = [];
    x.clearRect(0, 0, c.width, c.height);
    on && on(g);
  };
  return g;
}

// ---------- Fotos und Belege unterwegs: Sammelmappe ----------
$('camIn').onchange = e => {
  const fs = [...e.target.files];
  e.target.value = '';
  return fotoEin(fs);
};
async function fotoEin(fs) {
  const t = trip();
  if (!fs.length || !t || !KEY) return;
  const neu = [],
    err = [];
  for (const f of fs)
    try {
      const id = uid();
      let b, o;
      if (/^image\//.test(f.type) || /\.(jpe?g|png|heic|heif|webp)$/i.test(f.name)) {
        const j = await toJpeg(f);
        b = j.bytes;
        o = { id, art: 'img', w: j.w, h: j.h, name: f.name.replace(/\.[^.]+$/, '') + '.jpg' };
      } else {
        b = new Uint8Array(await f.arrayBuffer());
        if (String.fromCharCode(...b.slice(0, 4)) !== '%PDF') throw new IMSFehler('nur Bilder und PDF');
        o = { id, art: 'pdf', name: f.name };
      }
      await queue(() => putB('x:' + id, b));
      neu.push(o);
    } catch (x) {
      err.push(f.name + ': ' + fehlerText(x));
    }
  (t.box = t.box || []).push(...neu);
  saveW();
  renderTrip();
  if (neu.length)
    await boxAsk(
      neu.map(x => x.id),
      err.join(' ')
    );
}
async function boxZiele() {
  const t = trip(),
    L = [];
  for (const d of t.docs) {
    const s = d.id === S.did ? S : await loadDocState(d.id),
      e = d.eid && ZT.ein(d.eid);
    for (const p of s.points || [])
      if (p.type === 'img' || p.type === 'mess')
        L.push([
          d.id + '|' + p.id,
          p.label + (t.docs.length > 1 ? ' · ' + (KN[d.kind] || 'Bericht') + ' ' + (e ? ZT.src(e).anlage || e.nr : '') : '')
        ]);
  }
  return L;
}
async function boxAsk(ids, err) {
  const t = trip(),
    B = (t.box || []).filter(f => ids.includes(f.id)),
    pdf = B.some(f => f.art === 'pdf'),
    Z = pdf ? [] : await boxZiele();
  if (!B.length) return;
  const v = await ask(
    B.length === 1 ? 'Wohin damit?' : B.length + ' Fotos: wohin damit?',
    (err ? `<p class="msg">${esc(err)}</p>` : '') +
      `<div class="dl">${tripEins(t).length ? '<button data-v="rk"><span>Beleg für die Reisekosten</span></button>' : ''}${Z.map(([k, l]) => `<button data-v="${esc(k)}"><span>${esc(l)}</span></button>`).join('')}</div>`,
    [
      ['spaeter', 'Später zuordnen', 'pri'],
      ['weg', 'Löschen']
    ]
  );
  if (!v || v === 'spaeter' || !KEY) return;
  const zr = [];
  for (const f of B) {
    if (v === 'weg') {
      const y = await getB('x:' + f.id).catch(() => null);
      if (y) zr.push([f, y]);
      queue(() => kdel('x:' + f.id));
      continue;
    }
    if (v === 'rk') {
      RK.addBeleg(t, { id: f.id, name: f.name });
      continue;
    }
    const [did, pid] = v.split('|'),
      b = await getB('x:' + f.id),
      o = { id: f.id, kind: 'img', name: f.name, w: f.w, h: f.h };
    await queue(() => putB('f:' + f.id, b));
    queue(() => kdel('x:' + f.id));
    if (did === S.did) A(pid).files.push(o);
    else
      await withDoc(did, async () => {
        A(pid).files.push(o);
        const m = JSON.parse(JSON.stringify(S));
        delete m.set;
        await queue(() => putJ('doc:' + did, m));
        const d = t.docs.find(x => x.id === did),
          p = S.points.find(q => q.id === pid);
        if (d && p) {
          const k = p.type === 'img' ? 'pics' : 'mess';
          d[k] = (d[k] || 0) + 1;
          d.d = S.points.filter(q => !isDel(q) && (!q.opt || isDone(q))).filter(isDone).length;
        }
      });
  }
  t.box = t.box.filter(f => !ids.includes(f.id));
  saveMeta();
  saveW();
  renderAll();
  if (zr.length)
    widerruf(zr.length === 1 ? 'Foto gelöscht' : zr.length + ' Fotos gelöscht', async () => {
      for (const [f, y] of zr) {
        await queue(() => putB('x:' + f.id, y));
        (t.box = t.box || []).push(f);
      }
      saveW();
      renderAll();
    });
}
async function renderBox() {
  const t = trip(),
    b = $('boxCard'),
    B = (t && t.box) || [];
  b.hidden = !B.length;
  if (!B.length) {
    b.innerHTML = '';
    return;
  }
  const T = await Promise.all(
    B.map(async f => {
      if (f.art === 'pdf') return '';
      if (!urls[f.id]) {
        const x = await getB('x:' + f.id).catch(() => null);
        if (x) urls[f.id] = URL.createObjectURL(new Blob([x], { type: 'image/jpeg' }));
      }
      return urls[f.id] || '';
    })
  );
  if (trip() !== t || !t.box) return;
  b.innerHTML = `<div class="mh"><b>Sammelmappe</b><span class="mut">noch nicht zugeordnet</span></div><div class="box" style="margin-top:8px">${B.map((f, i) => `<button data-b="${esc(f.id)}" aria-label="${esc(f.name)} zuordnen">${T[i] ? `<img alt="" src="${esc(T[i])}">` : 'PDF'}</button>`).join('')}</div>${B.length > 1 ? '<button class="sm ghost" data-b="*" style="margin-top:8px">Alle zusammen zuordnen</button>' : ''}`;
}
$('boxCard').onclick = e => {
  const b = e.target.closest('[data-b]');
  if (b) boxAsk(b.dataset.b === '*' ? trip().box.map(f => f.id) : [b.dataset.b]);
};

// ---------- Textbausteine und Texte aus anderen Anlagen ----------
function renderBau() {
  $('bauL').innerHTML = ((W_ && W_.bau) || [])
    .map((x, i) => `<li><span>${esc(x)}</span><button data-i="${i}" aria-label="Löschen">✕</button></li>`)
    .join('');
}
const bauNeu = t => {
  t = String(t || '').trim();
  if (!t || !W_) return false;
  W_.bau = [...new Set([...(W_.bau || []), t])];
  saveW();
  renderBau();
  return true;
};
$('bauA').onclick = () => {
  const leer = !$('bauT').value.trim();
  $('bauM').textContent = leer ? 'Schreib zuerst einen Satz in das Feld.' : '';
  if (leer) return $('bauT').focus();
  if (bauNeu($('bauT').value)) $('bauT').value = '';
};
$('bauL').onclick = e => {
  const b = e.target.closest('[data-i]');
  if (!b) return;
  const i = +b.dataset.i,
    [x] = W_.bau.splice(i, 1);
  saveW();
  renderBau();
  widerruf('Textbaustein gelöscht', () => {
    W_.bau.splice(i, 0, x);
    saveW();
    renderBau();
  });
};
$('bIns').onclick = async () => {
  const p = cur(),
    t = trip(),
    T = [],
    did = S.did;
  let h = '';
  clearTimeout(normT);
  applyNorm(true);
  const add = (l, L) => {
    if (L.length)
      h +=
        `<div class="mg">${esc(l)}</div>` +
        L.map(x => {
          T.push(x);
          return `<button data-v="${T.length - 1}"><span>${esc(x.length > 140 ? x.slice(0, 140) + ' …' : x)}</span></button>`;
        }).join('');
  };
  add('Textbausteine', W_.bau || []);
  for (const d of t.docs) {
    if (d.id === S.did) continue;
    const m = await loadDocState(d.id),
      q = (m.points || []).find(x => x.id === p.id || x.label === p.label),
      x = q && m.ans[q.id] && m.ans[q.id].text;
    if (x && x.trim()) {
      const e = d.eid && ZT.ein(d.eid);
      add('Von ' + (KN[d.kind] || 'Bericht') + ' ' + (e ? ZT.src(e).anlage || e.nr : ''), [x.trim()]);
    }
  }
  const own = A(p.id).text.trim(),
    v = await ask(
      'Text einfügen',
      h
        ? `<div class="dl">${h}</div>`
        : '<p class="mut">Noch keine Textbausteine. Schreib einen Satz ins Feld und speichere ihn hier als Baustein.</p>',
      [...(own ? [['neu', 'Diesen Text als Baustein speichern']] : []), ['x', 'Schließen', 'pri']]
    );
  if (!KEY || S.did !== did) return;
  if (v === 'neu') {
    bauNeu(own);
    return;
  }
  if (v == null || v === 'x' || !T[+v]) return;
  putAns(p, own ? own + (/[.!?]$/.test(own) ? ' ' : '\n') + T[+v] : T[+v]);
  saveMeta();
  renderStep();
  renderList();
};

// ---------- Letzter Stand der Anlage, Messwertvergleich und Kurzbericht ----------
let histOn = false,
  altD = null; // altD: große Daten der Auswertung des offenen Dokuments
const altKey = () => {
    const k = anlKey();
    return k ? k + '|' + (S.job.kind === 'wartung' ? 'w' : 'b') : '';
  },
  deT = () => today().split('-').reverse().join('.');
let fixMem = null;
async function vorl() {
  const n = Object.keys(LIB.items)
    .filter(k => /^(bericht|wartung)/.test(k))
    .join();
  if (fixMem && fixMem.n === n) return fixMem;
  const fix = new Set(),
    titel = new Set();
  for (const k of n.split(',').filter(Boolean)) {
    const b = await libGet(k);
    if (!b) continue;
    const s = await AN.docxSecs(b);
    for (const x of AN.fixOf(s)) fix.add(x);
    for (const q of s) if (q.h) titel.add(q.h);
  }
  return (fixMem = { n, fix, titel: [...titel] });
}
const messRows = async () => {
  const L = [];
  for (const p of S.points)
    for (const f of S.ans[p.id]?.files || [])
      if (f.kind === 'data' && !((S.mw || {}).f || {})[f.id]?.aus && !(MW && (MW.ruht(f.id) || MW.neben(f.id))))
        L.push({ name: f.name, rows: await getJ('f:' + f.id), ...(MW ? { sy: MW.sysVon(f.id), c: MW.spalten(f.id) } : {}) });
  return L.filter(x => x.rows && x.rows.length);
};
// Der Messverlauf einer Anlage liegt unter einer zufälligen Kennung. Kunde und Nummern stehen nur im verschlüsselten Inhalt, nie im Namen des Eintrags
const hiSchl = (k, neu) => {
  const H = W_.hid || (W_.hid = {});
  if (!H[k] && neu) H[k] = IMSKrypto.kennung(16);
  return H[k] ? 'hi:' + H[k] : '';
};
async function hiUm() {
  try {
    const L = (await kkeys()).filter(k => typeof k === 'string' && /^hi:.*\|/.test(k));
    for (const k of L) {
      const b = await getB(k);
      if (b) {
        const n = hiSchl(k.slice(3), true);
        if (!(await kget(n))) await putB(n, b);
      }
      await kdel(k);
    }
    if (L.length) {
      saveW();
      await saveQ;
    }
  } catch (e) {}
}
// Beim Speichern merkt sich die App je Anlage, was offen geblieben ist, und die Messwerte
async function histSave(blob) {
  try {
    if (S.job.kind === 'bereit' || !altKey()) return;
    const V = await vorl(),
      o = AN.auswerten(await AN.docxSecs(new Uint8Array(await blob.arrayBuffer())), V.fix),
      k = altKey(),
      h = { d: deT(), did: S.did, grp: AN.stichpunkte(o), mess: await messRows() };
    const mw = MW ? await MW.kurz().catch(() => []) : [];
    const hk = hiSchl(k, true),
      alt = await getJ(hk);
    const last = alt && alt.did === S.did ? alt.vor : alt ? { ...alt, vor: undefined } : undefined;
    await queue(() => putJ(hk, { ...h, vor: last }));
    (W_.hist = W_.hist || {})[k] = h.d;
    akBesuch({ ...h, mw });
    saveW();
  } catch (e) {}
}
const altHist = async () => {
  const k = altKey(),
    h = k && hiSchl(k) ? await getJ(hiSchl(k)) : null;
  return h ? (h.did === S.did ? h.vor || null : h) : null;
};
async function altLoad() {
  if (altD && altD.did === S.did) return altD;
  const did = S.did,
    o = await getJ('al:' + did).catch(() => null);
  return (altD = { did, name: '', d: '', grp: [], mess: [], neu: [], sel: {}, einheit: 'mm', tol: '0,1', notiz: '', ...(o || {}) });
}
let altT;
const altSave = () => {
  const o = altD;
  S.alt =
    o.grp.length || o.mess.length
      ? {
          name: o.name,
          d: o.d,
          n: o.grp.filter(g => SELG.test(g.art)).reduce((s, g) => s + g.p.length, 0),
          ueb: o.ueb || 0,
          kurve: (o.mess.length && S.alt && S.alt.kurve) || undefined
        }
      : null;
  clearTimeout(altT);
  altT = setTimeout(() => {
    if (KEY) queue(() => putJ('al:' + o.did, o));
  }, 300);
  saveMeta();
};
function renderAltC() {
  renderKal();
  const b = $('altCard'),
    ok = AN && S.points.length && S.job.kind !== 'bereit' && !add;
  b.hidden = !ok;
  if (!ok) {
    b.innerHTML = '';
    return;
  }
  const a = S.alt,
    k = altKey(),
    hd = W_.hist && W_.hist[k];
  b.innerHTML = `<div class="mh"><b>Diese Anlage</b>${akTag()}</div>${LAP.matches && a && a.kurve ? '<div class="akv">' + AN.svg(a.kurve) + '</div>' : ''}<p class="mut" style="margin:4px 0 8px">${a ? esc([a.name, a.d].filter(Boolean).join(', ')) + ': ' + (a.n ? (a.n === 1 ? '1 Punkt war' : a.n + ' Punkte waren') + ' offen oder nicht gemacht.' : 'nichts Offenes gefunden.') + (a.ueb ? ' ' + a.ueb + ' übernommen.' : '') : hd ? 'Vom ' + esc(hd) + ' ist ein Stand gespeichert.' : 'Alten Bericht oder alte Checkliste laden. Die App zeigt, was offen war, und vergleicht die Messwerte.'}</p><div class="row"><button data-alt="1" style="flex:1 1 130px">${a ? 'Auswertung öffnen' : 'Letztes Mal auswerten'}</button>${LAP.matches && HOLD ? '<button data-hol="1" style="flex:1 1 130px">Im Ordner suchen</button>' : ''}${S.points.some(p => p.lay === 'm' && !p.virt) ? '<button data-mvg="1" style="flex:1 1 130px">Mängel vergleichen</button>' : ''}<button data-gps="1" style="flex:1 1 130px">${akCur() && akCur().gps ? 'Standort ansehen' : 'Standort speichern'}</button><button class="ghost" data-ak="1" style="flex:1 1 100%">Akte dieser Anlage</button></div>`;
}
$('altCard').onclick = e => {
  if (e.target.closest('[data-hol]')) {
    view('set');
    $('secHol').open = true;
    renderHol();
    requestAnimationFrame(() => $('secHol').scrollIntoView({ block: 'start' }));
  } else if (e.target.closest('[data-alt]')) openAlt();
  else if (e.target.closest('[data-mvg]')) mLade().then(mVergl);
  else if (e.target.closest('[data-gps]')) {
    akSync();
    akCur()
      ? standort(akKey(ZT.src(ZT.ein(S.eid))))
      : full('Standort speichern', '<p>Lade zuerst den Arbeitsnachweis. Daraus kommt der Name der Anlage.</p>');
  } else if (e.target.closest('[data-ak]')) {
    akSync();
    akCur() ? openAk(akKey(ZT.src(ZT.ein(S.eid)))) : view('akte');
  }
};
const SELG = /^(offen|nio|nb|prob)$/;
async function openAlt(msg) {
  const o = await altLoad();
  if (!o.grp.length && !o.mess.length) {
    const h = await altHist();
    if (h) {
      o.name = 'Dein letzter Einsatz';
      o.d = h.d;
      o.grp = h.grp.map(g => ({ ...g, p: g.p.map(x => ({ ...x, an: SELG.test(g.art) })) }));
      o.mess = h.mess || [];
      altSave();
    }
  }
  full('Letztes Mal und heute', '', [['Kurzbericht nur für mich', 'pri', altPdf]]);
  drawAlt(msg);
  const F = $('fuIn');
  F.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    const D = b.dataset;
    if (D.st) {
      const [g, i, v] = D.st.split(','),
        x = o.grp[g].p[i];
      x.st = x.st === v ? '' : v;
      altSave();
      drawAlt();
    } else if (D.hand) {
      o.sel = D.hand === '1' ? { hand: 1 } : {};
      altSave();
      drawVgl();
    } else if (D.vgl) vglSpeichern();
    else if (D.ueb) altUeb();
    else if (D.neu) {
      o.grp = [];
      o.mess = [];
      o.name = '';
      o.d = '';
      o.ueb = 0;
      o.sel = {};
      altSave();
      drawAlt();
    }
  };
  F.oninput = e => {
    const x = e.target;
    if (x.id === 'alN') o.notiz = x.value;
    else if (x.id === 'alE') o.einheit = x.value.trim();
    else if (x.id === 'alT') o.tol = x.value;
    else return;
    altSave();
    if (x.id !== 'alN') drawVgl();
  };
  F.onchange = async e => {
    const x = e.target,
      D = x.dataset;
    if (D.an) {
      const [g, i] = D.an.split(',');
      o.grp[g].p[i].an = x.checked;
      altSave();
      $('alU').textContent = uebT();
      return;
    }
    if (D.s) {
      o.sel[D.s] = +x.value;
      if (D.s === 'af') {
        delete o.sel.as;
        delete o.sel.ai;
      }
      if (D.s === 'nf') {
        delete o.sel.ns;
        delete o.sel.ni;
      }
      altSave();
      drawVgl();
      return;
    }
    if (x.type !== 'file') return;
    const fs = [...x.files];
    x.value = '';
    if (!fs.length) return;
    $('alM').textContent = 'Lese und werte aus …';
    let m = '';
    for (const f of fs)
      try {
        await altFile(f, D.f);
      } catch (q) {
        m += f.name + ': ' + fehlerText(q) + ' ';
      }
    altSave();
    drawAlt(m || undefined);
  };
}
async function altFile(f, wo, anon) {
  const o = altD,
    b = new Uint8Array(await f.arrayBuffer());
  if (/\.(csv|txt|tsv|xlsx)$/i.test(f.name)) {
    const rows = /\.xlsx$/i.test(f.name) ? await parseXlsx(b.buffer) : parseCsv(decodeText(b));
    if (!AN.spalten(rows).cols.length) throw new IMSFehler('keine Zahlen gefunden');
    const ziel = wo === 'neu' ? 'neu' : 'mess';
    o[ziel].push({ name: anon ? (wo === 'neu' ? 'Neue Messwerte ' : 'Alte Messwerte ') + (o[ziel].length + 1) : f.name, rows });
    const L = wo === 'neu' ? await neuList() : o.mess;
    o.sel[wo === 'neu' ? 'nf' : 'af'] = L.length - 1;
    for (const k of wo === 'neu' ? ['ns', 'ni'] : ['as', 'ai']) delete o.sel[k];
    return;
  }
  if (wo) throw new IMSFehler('Messwerte bitte als CSV, TXT oder XLSX');
  const pdf = /\.pdf$/i.test(f.name);
  if (!pdf && !/\.(docx|dotx)$/i.test(f.name)) throw new IMSFehler('Bitte Word (.docx) oder PDF laden');
  const V = await vorl(),
    s = pdf ? await AN.pdfSecs(b, V.titel) : await AN.docxSecs(b),
    r = AN.auswerten(s, V.fix);
  if (!s.some(q => q.h)) throw new IMSFehler('Das ist kein Bericht und keine Checkliste von IMS.');
  o.name = anon ? '' : f.name.replace(/\.[^.]+$/, '');
  o.d = anon ? '' : r.kopf.datum || '';
  o.kopf = anon ? {} : r.kopf;
  o.fertig = r.fertig;
  o.leerCheck = !!r.leerCheck;
  o.pdf = pdf;
  o.keinH = pdf && !r.wartung && r.titel.some(t => /schaltschränke|cubicles|messbügel|measuring frame/i.test(t));
  o.ueb = 0;
  o.grp = AN.stichpunkte(r).map(g => ({ ...g, p: g.p.map(x => ({ ...x, an: SELG.test(g.art) })) }));
  o.mess = [
    ...o.mess.filter(m => !m.doc),
    ...r.tabs.filter(t => AN.spalten(t).cols.length).map((t, i) => ({ name: anon || !o.name ? 'Tabelle ' + (i + 1) : 'Tabelle ' + (i + 1) + ' aus ' + o.name, rows: t, doc: 1 }))
  ];
}
const neuList = async () => [...(await messRows()), ...altD.neu];
const uebN = () => altD.grp.flatMap(g => g.p).filter(x => x.an && x.st !== 'ja').length,
  uebT = () => {
    const n = uebN();
    return n ? (n === 1 ? '1 Punkt' : n + ' Punkte') + ' in den neuen Bericht übernehmen' : 'Nichts ausgewählt';
  };
function drawAlt(msg) {
  const o = altD,
    F = $('fuIn'),
    y = F.scrollTop,
    hat = o.grp.length > 0,
    x = S.eid && ZT.ein(S.eid) ? ZT.src(ZT.ein(S.eid)) : null,
    fremd = o.kopf && o.kopf.kunde && x && x.firma && !nrm(o.kopf.kunde).includes(nrm(x.firma).split(' ')[0]);
  F.innerHTML = `<section class="card"><h2>Was war offen?</h2>${o.name ? `<p class="mut">${esc([o.name, o.d, o.kopf && o.kopf.kunde].filter(Boolean).join(', '))}${o.fertig ? '. Arbeiten abgeschlossen: ' + esc(o.fertig) : ''}</p>` : '<p class="mut">Lade den alten Bericht oder die alte Checkliste als Word oder PDF, auf Deutsch oder Englisch.</p>'}
  ${fremd ? `<p class="note">Im alten Dokument steht „${esc(o.kopf.kunde)}“, im neuen „${esc(x.firma)}“. Bitte prüfen, ob es dieselbe Anlage ist.</p>` : ''}${o.keinH ? '<p class="note">Die Haken der Checkliste sind in dieser PDF nicht lesbar. Texte und offene Punkte siehst du unten, für die Haken lade bitte die Word-Datei.</p>' : o.pdf ? '<p class="note">Aus einer PDF liest die App Haken und Zeilen weniger sicher als aus Word. Bitte kurz gegenprüfen.</p>' : ''}${o.leerCheck ? '<p class="note">In dieser Checkliste ist kein einziger Haken gesetzt.</p>' : ''}${o.name && !hat ? '<p>Es steht nichts Offenes drin.</p>' : ''}
  <label class="drop${o.name ? '' : ' main'}">${o.name ? 'Anderes Dokument laden' : 'Alten Bericht oder Checkliste laden'}<input type="file" data-f="" accept=".docx,.dotx,.pdf,application/pdf"></label><div class="msg" id="alM" role="status">${esc(msg || '')}</div>
  ${o.grp.map((g, i) => `<details class="tr"${(g.zu ?? (g.art === 'ohne' || g.art === 'alt')) ? '' : ' open'} data-gr="${i}"><summary><b>${esc(g.t)} (${g.p.length})</b></summary><ul class="sti">${g.p.map((q, j) => `<li><label class="chk" style="margin:0"><input type="checkbox" data-an="${i},${j}"${q.an ? ' checked' : ''}><span>${esc(AN.zeile(q))}</span></label><span class="row"><button class="sm" data-st="${i},${j},ja" aria-pressed="${q.st === 'ja'}" aria-label="erledigt">✓</button><button class="sm" data-st="${i},${j},nein" aria-pressed="${q.st === 'nein'}" aria-label="weiter offen">✗</button></span></li>`).join('')}</ul></details>`).join('')}
  ${hat ? `<p class="mut" style="margin:10px 0 8px">Angehakte Punkte kommen in den neuen Bericht. ✓ heißt inzwischen erledigt, ✗ weiter offen.</p><button class="pri" id="alU" data-ueb="1" style="width:100%"${uebN() ? '' : ' disabled'}>${uebT()}</button><div class="msg" id="alUm" role="status">${o.ueb ? o.ueb + ' Punkte sind übernommen.' : ''}</div>` : ''}</section>
  <section class="card" style="margin-top:10px" id="alV"></section>
  <section class="card" style="margin-top:10px"><h2>Meine Notizen</h2><textarea id="alN" aria-label="Meine Notizen" placeholder="Nur für dich, erscheint im Kurzbericht" style="min-height:80px">${esc(o.notiz)}</textarea><p class="mut">Der Kurzbericht liegt nicht im Auftragsordner und wird nicht mitgesendet.</p>${o.name || o.mess.length ? '<button class="ghost sm" data-neu="1">Auswertung leeren</button>' : ''}</section>`;
  F.scrollTop = y;
  for (const d of F.querySelectorAll('[data-gr]'))
    d.ontoggle = () => {
      o.grp[d.dataset.gr].zu = !d.open;
    };
  drawVgl();
}
// Offene Punkte an die passende Stelle des neuen Dokuments schreiben
function altUeb() {
  const um = x => {
      const q = $('alUm');
      if (q) q.textContent = x;
    },
    o = altD,
    L = o.grp.flatMap(g =>
      g.p
        .filter(x => x.an && x.st !== 'ja')
        .map(
          x =>
            (g.art === 'nio'
              ? S.lang === 'en'
                ? 'Not OK: '
                : 'Nicht i.O.: '
              : g.art === 'nb'
                ? S.lang === 'en'
                  ? 'Not done: '
                  : 'Nicht gemacht: '
                : '') + AN.zeile(x).replace(/^\s*[-–•]\s*/, '')
        )
    ),
    fd = re => S.points.find(p => re.test(p.label) && p.type !== 'pick' && p.type !== 'check' && p.lay !== 'm' && !isDel(p)),
    p = fd(/^(offene punkte aus|open points from)/i) || fd(/restpunkte|^open points|^offene/i) || fd(/anmerkung|notes/i);
  if (!L.length) return;
  if (!p) {
    um('Im neuen Dokument gibt es kein Feld für offene Punkte.');
    return;
  }
  const kopf = (S.lang === 'en' ? 'From last visit' : 'Vom letzten Einsatz') + (o.d ? ' (' + o.d + ')' : '') + ':',
    a = A(p.id),
    neu = L.filter(x => !(a.text || '').includes(x));
  if (!neu.length) {
    um('Diese Punkte stehen schon unter „' + p.label + '“.');
    return;
  }
  if (p.lay === 'g') {
    const n = gN(p),
      R = gRows(p).filter(r => r.some(c => c.trim()));
    a.rows = [...R, ...neu.map(x => [x, ...Array(n - 1).fill('')])];
    gSave(p);
  } else a.text = [(a.text || '').trim(), (a.text || '').includes(kopf) ? '' : kopf, ...neu.map(x => '- ' + x)].filter(Boolean).join('\n');
  o.ueb = (o.ueb || 0) + neu.length;
  altSave();
  renderAll();
  um((neu.length === 1 ? '1 Punkt steht' : neu.length + ' Punkte stehen') + ' jetzt unter „' + p.label + '“.');
}
let altV = null;
// Eine Rechnung, ein Ergebnis: Erkennt der Rechenkern der Seite „Messwerte“ alle Dateien, vergleicht er alle Kanäle auf einmal.
// Liefert null, wenn Spalten von Hand gewählt werden müssen
function vglKern(alt, neu, tol) {
  const M = IMSMess,
    folge = (W_ && W_.csvf) || undefined,
    lies = L =>
      L.filter(f => !(f.c && f.c.ph === 'v')).map((f, i) => {
        const T = M.lese(f.rows, folge);
        return { id: i, name: f.name, T, c: { ...M.rate(T), ...(f.c || {}) } };
      }),
    A = lies(alt),
    N = lies(neu);
  if (!N.length || [...A, ...N].some(q => !q.T.cols.length || q.c.s < 0 || !q.c.k.length)) return null;
  const mw = S.mw || {},
    o = { tol: tol > 0 ? tol : +mw.tol || 0.1, art: mw.art || 'p', mi: +mw.mi || 0, mx: +mw.mx || 0, zw: 'wart' },
    EA = A.length ? M.rechne(A, o) : null,
    EN = M.rechne(N, o);
  if (!EN.M.length || (EA && !EA.M.length)) return null;
  // Je Dicke: Mittelwert über die Kanäle und die schlechteste Einzelmessung
  const P = E =>
      E.Z.filter(z => z.s > 0).map(z => {
        const L = E.M.filter(m => Math.abs(m.s - z.s) < 1e-4);
        // Streuung nur innerhalb eines Kanals: Unterschiede der Kanäle sind kein Rauschen
        const W = E.G.filter(g => g.s === z.s && g.n > 1),
          df = W.reduce((t, g) => t + g.n - 1, 0);
        return [z.s, z.m, L.length, L.reduce((a, m) => (Math.abs(m.d) > Math.abs(a.d) ? m : a)).i, { sd: df ? Math.sqrt(W.reduce((t, g) => t + (g.n - 1) * g.sd ** 2, 0) / df) : 0, df }];
      }),
    v = AN.vergleich(EA ? P(EA) : [], P(EN), true, 'µm', o.tol),
    nr = E => E.KN.map(k => E.N.get(k)).join(','),
    groe = E => E.w && (E.KN.length > 1 ? E.w.k + ', ' : '') + 'Soll ' + M.us(E.w.s) + ' µm: ' + M.sg(E.w.p, 3) + ' %',
    T = ['Schlechteste Messung jetzt: ' + groe(EN) + (EA ? '. Beim letzten Mal: ' + groe(EA) : '') + '.'];
  if (EN.KN.length > 1) {
    T.push('Verglichen ist die Dicke über ' + (EN.multi ? 'die Kanäle ' + EN.mv + ' bis ' + EN.mb : 'alle ' + EN.KN.length + ' Kanäle') + '.');
    const g = EA && M.vergl(EN, EA),
      li = L => L.slice(0, 6).join(', ') + (L.length > 6 ? ' und ' + (L.length - 6) + ' weitere' : '');
    if (g && g.neu.length) T.push('Neu außerhalb der Toleranz: ' + li(g.neu) + '.');
    if (g && g.beide.length) T.push('Schon beim letzten Mal außerhalb: ' + li(g.beide) + '.');
    if (g && g.gut.length) T.push('Wieder in der Toleranz: ' + li(g.gut) + '.');
  }
  if (EA && nr(EA) !== nr(EN)) T.push('Achtung: Die Kanäle sind nicht dieselben, vorher ' + EA.KN.length + ', jetzt ' + EN.KN.length + '. Sind alle Dateien geladen?');
  for (const E of [EA, EN]) if (E && (E.W.length || E.unklar)) T.push('Achtung: ' + (E.W.length ? (E.W.length === 1 ? '1 Wert ist' : E.W.length + ' Werte sind') + ' nicht lesbar und nicht ausgewertet.' : E.F[0] + '.'));
  v.txt.unshift(...T);
  v.quelle = [A.length ? A.map(q => q.name).join(', ') : '', N.map(q => q.name).join(', ')];
  v.kern = [EA, EN];
  return v;
}
async function drawVgl() {
  const o = altD,
    id = fuId,
    N = await neuList(),
    V = $('alV');
  altV = null;
  if (!V || id !== fuId) return;
  const f = document.activeElement && document.activeElement.id,
    s = o.sel,
    opt = (L, v) => L.map((x, i) => `<option value="${i}"${i === v ? ' selected' : ''}>${esc(x)}</option>`).join('');
  const fa = o.mess[s.af ?? 0],
    fn = N[s.nf ?? 0],
    Ta = fa && AN.spalten(fa.rows),
    Tn = fn && AN.spalten(fn.rows),
    ra = Ta && AN.raten(Ta),
    rn = Tn && AN.raten(Tn),
    as = s.as ?? (ra ? ra.s : -1),
    ai = s.ai ?? (ra ? ra.i : -1),
    ns = s.ns ?? (rn ? rn.s : -1),
    ni = s.ni ?? (rn ? rn.i : -1);
  let r = '',
    err = '',
    kern = null;
  if (N.length && !s.hand)
    try {
      kern = vglKern(o.mess, N, parseFloat(String(o.tol).replace(',', '.')));
    } catch (e) {}
  if (kern) altV = kern;
  else if (Tn && Tn.cols.length)
    try {
      const soll = ns >= 0 && (!Ta || as >= 0),
        // Dicken immer in µm: Die Einheit steht im Spaltenkopf, sonst gilt die Angabe unten
        M = IMSMess,
        dk = /^(mm|µm|um|my)$/i.test(o.einheit.trim()),
        P = (T, s, i) =>
          AN.paare(
            dk
              ? {
                  cols: T.cols.map(c => {
                    const e = M.ein(c.name) || (/^mm$/i.test(o.einheit.trim()) ? 'mm' : 'µm');
                    return { ...c, v: c.v.map(x => (x == null ? x : M.inUm(x, e))) };
                  })
                }
              : T,
            s,
            i
          );
      altV = AN.vergleich(
        Ta && ai >= 0 ? P(Ta, soll ? as : -1, ai) : [],
        P(Tn, soll ? ns : -1, ni),
        soll,
        dk ? 'µm' : o.einheit,
        parseFloat(String(o.tol).replace(',', '.'))
      );
      altV.quelle = [fa && fa.name, fn.name];
      {
        const v = x =>
            x
              .map(p => (p[0] ? Math.abs(p[1] / p[0]) : 0))
              .filter(Boolean)
              .sort((a, b) => a - b),
          q = soll ? v(P(Tn, ns, ni)) : [],
          m = q[q.length >> 1];
        if (m && (m > 500 || m < 0.002))
          throw new IMSFehler(
            'Soll und Messwert haben verschiedene Einheiten (mm und µm). Werte die Datei auf der Seite „Messwerte“ aus, dort kannst du die Einheiten wählen.'
          );
      }
      if (MW) {
        const T = IMSMess.lese(fn.rows),
          r = IMSMess.rate(T),
          W = T.D.length - Tn.n;
        if (r.k.length > 1)
          altV.txt.unshift(
            'Achtung: Diese Datei hat ' +
              r.k.length +
              ' Messkanäle, hier ist nur „' +
              (Tn.cols[ni] || {}).name +
              '“ ausgewertet. Alle Kanäle siehst du auf der Seite „Messwerte“.'
          );
        if (W > 0) altV.txt.unshift('Achtung: ' + (W === 1 ? '1 Zeile ist' : W + ' Zeilen sind') + ' nicht lesbar und nicht ausgewertet.');
      }
    } catch (e) {
      altV = null;
      err = fehlerText(e);
    }
  if (altV) {
    if (S.alt) {
      S.alt.kurve = { rows: altV.rows, einheit: altV.einheit, tol: altV.tol };
      saveMeta();
      renderAltC();
    }
    r = AN.svg(altV) + '<ul>' + altV.txt.map(t => `<li>${esc(t)}</li>`).join('') + '</ul>';
  }
  const col = (T, k, v, soll) =>
    T && T.cols.length
      ? `<div><label>${soll ? 'Sollwert' : 'Messwert'}</label><select data-s="${k}">${soll ? `<option value="-1"${v < 0 ? ' selected' : ''}>keiner</option>` : ''}${opt(
          T.cols.map(c => c.name),
          v
        )}</select></div>`
      : '';
  const teil = (t, L, k, T, a, b, ka, kb, wo) =>
    `<div class="mg">${t}</div>${
      L.length > 1
        ? `<select data-s="${k}" aria-label="${t}">${opt(
            L.map(x => x.name),
            s[k] ?? 0
          )}</select>`
        : L.length
          ? `<p class="mut" style="margin:0">${esc(L[0].name)}</p>`
          : ''
    }<div class="rf" style="margin-top:6px">${col(T, ka, a, true)}${col(T, kb, b)}</div><label class="drop" style="margin-top:6px">${L.length ? 'Weitere Dateien laden' : 'Messwerte laden (CSV, TXT, Excel)'}<small>Alle Kanäle auf einmal</small><input type="file" data-f="${wo}" multiple accept=".csv,.txt,.tsv,.xlsx"></label>`,
    // Automatisch erkannt: nur zeigen, womit gerechnet wird
    auto = (t, L, E, wo) =>
      `<div class="mg">${t}</div>${E ? `<p class="mut" style="margin:0">${L.length === 1 ? esc(L[0].name) : L.length + ' Dateien'}, ${E.KN.length} ${E.KN.length === 1 ? 'Kanal' : 'Kanäle'}, ${E.SW.length} ${E.SW.length === 1 ? 'Dicke' : 'Dicken'}</p>` : ''}<label class="drop" style="margin-top:6px">${L.length ? 'Weitere Dateien laden' : 'Messwerte laden (CSV, TXT, Excel)'}<small>Alle Kanäle auf einmal</small><input type="file" data-f="${wo}" multiple accept=".csv,.txt,.tsv,.xlsx"></label>`;
  V.innerHTML = `<h2>Messwerte vergleichen</h2>${kern ? auto('Vorher', o.mess, kern.kern[0], 'alt') + auto('Jetzt', N, kern.kern[1], 'neu') : teil('Vorher', o.mess, 'af', Ta, as, ai, 'as', 'ai', 'alt') + teil('Jetzt', N, 'nf', Tn, ns, ni, 'ns', 'ni', 'neu')}<div class="rf" style="margin-top:10px">${kern ? '' : `<div><label for="alE">Einheit in der Datei</label><input id="alE" value="${esc(o.einheit)}" maxlength="8"></div>`}<div><label for="alT">Toleranz ± % (optional)</label><input id="alT" inputmode="decimal" value="${esc(o.tol)}"></div></div>${r ? '<div style="margin-top:12px">' + r + '</div>' + (kern ? '<p class="mut">Gerechnet wie auf der Seite „Messwerte“. <button class="lnk" data-hand="1">Spalten selbst wählen</button></p>' : `<p class="note">Prüfe kurz, ob die richtigen Spalten gewählt sind.${s.hand ? ' <button class="lnk" data-hand="0">Automatisch erkennen</button>' : ''}</p>`) + '<button class="pri sm" data-vgl="1" style="width:100%;margin-top:8px">Vergleich in die Ablage speichern</button><div class="msg" id="alVM" role="status"></div>' : err ? `<p class="msg">${esc(err)}</p>` : ''}`;
  if (f === 'alE' || f === 'alT') {
    const x = $(f);
    x.focus();
    try {
      x.setSelectionRange(99, 99);
    } catch (e) {}
  }
}
// Alt/Neu-Vergleich als eigene App-Auswertungsdatei in die Ablage schreiben: Unterordner „Vergleich alte-neue Messungen“ im Messwerte-Ordner des Auftrags.
// Beschriftung (Anlagennummer, Einsatz, Projekt, Datum) kommt aus dem aktuellen Auftrag, nicht aus der geladenen Datei. Die Datei enthält den vollständigen Vergleich.
async function vglSpeichern() {
  const o = altD,
    msg = x => {
      const m = $('alVM') || $('alM');
      if (m) m.textContent = x;
    };
  if (!altV) return msg('Lade und vergleiche zuerst die Messwerte.');
  if (!ordAn()) return msg('Verbinde zuerst unter „Archiv“ einen Ordner für die Ablage. Dann wird der Vergleich dort im Messwerte-Ordner gespeichert.');
  const t = trip(),
    d = t && t.docs.find(x => x.id === S.did);
  if (!t || !d) return msg('Öffne zuerst das Dokument.');
  if (!(await ordRecht())) return msg('Der Browser hat den Zugriff auf den Ordner nicht erlaubt.');
  const x = S.eid && ZT.ein(S.eid) ? ZT.src(ZT.ein(S.eid)) : {};
  msg('Speichere …');
  try {
    const b = await AN.kurzbericht(
      {
        titel: [KN[S.job.kind], x.firma, x.anlage && 'Anlage ' + x.anlage].filter(Boolean).join(', ') || 'Messwerte',
        kopf: [
          ['Einsatz', x.einsatz],
          ['Projekt', x.projekt],
          ['Anlage', x.anlage],
          ['Heute', deT()]
        ].filter(r => r[1]),
        altDatum: '',
        gruppen: [],
        v: altV,
        mess: 'Vergleich der alten und der neuen Messwerte.',
        notiz: o.notiz.trim(),
        heute: deT()
      },
      pdfSafe
    );
    const pfad = [...abPfad(t, d), dirs().mess, 'Vergleich alte-neue Messungen'],
      name = safeName('Vergleich ' + [x.anlage, today()].filter(Boolean).join(' ')) + '.pdf';
    await ordSchreib(pfad, name, b);
    if (!KEY) return;
    msg('Gespeichert in „' + OR.h.name + ' › … › ' + dirs().mess + ' › Vergleich alte-neue Messungen“.');
  } catch (e) {
    msg('Nicht gespeichert: ' + fehlerText(e));
  }
}
async function altPdf() {
  const o = altD;
  try {
    const x = S.eid && ZT.ein(S.eid) ? ZT.src(ZT.ein(S.eid)) : {},
      G = o.grp;
    if (!G.length && !altV && !o.notiz.trim()) {
      $('alM').textContent = 'Lade zuerst einen alten Bericht oder Messwerte.';
      return;
    }
    const b = await AN.kurzbericht(
      {
        titel: [KN[S.job.kind], x.firma, x.anlage && 'Anlage ' + x.anlage].filter(Boolean).join(', '),
        kopf: [
          ['Einsatz', x.einsatz],
          ['Projekt', x.projekt],
          ['Heute', deT()]
        ],
        altDatum: o.d,
        gruppen: G,
        v: altV,
        mess: altV ? 'Vorher: ' + (altV.quelle[0] || 'keine Datei') + '. Jetzt: ' + altV.quelle[1] + '.' : '',
        notiz: o.notiz.trim(),
        heute: deT()
      },
      pdfSafe
    );
    await zeigePdf(
      'Kurzbericht nur für mich',
      b,
      safeName('Auswertung ' + [x.firma, x.anlage, today()].filter(Boolean).join(' ')) + '.pdf'
    );
  } catch (e) {
    const m = $('alM');
    if (m) m.textContent = 'Fehler: ' + fehlerText(e);
  }
}
