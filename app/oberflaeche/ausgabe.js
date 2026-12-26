/* Service Tool 2.19 – Ausgabe: Live-Dokument, Liste, Word, PDF, Ordner und ZIP */
// ---------- Live-Dokument ----------
const rowsCache = {},
  tplUrls = {};
let prevT = null,
  prevGen = 0;
function schedPrev() {
  if (SW) return;
  clearTimeout(prevT);
  prevT = setTimeout(renderPreview, 350);
}
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp' };
async function renderPreview() {
  if (SW) {
    prevT = setTimeout(renderPreview, 500);
    return;
  }
  if (!KEY || !tplBytes || !S.points.length) return;
  const gen = ++prevGen;
  try {
    const imgMap = {};
    const { xml, z, rels } = await buildDocx({ preview: true, imgMap });
    const relMap = {};
    for (const r of rels.getElementsByTagName('Relationship')) relMap[r.getAttribute('Id')] = r.getAttribute('Target');
    const src = async rid => {
      if (imgMap[rid]) return fileURL(imgMap[rid]);
      const t = relMap[rid];
      if (!t) return '';
      const path = t.startsWith('/') ? t.slice(1) : 'word/' + t.replace(/^\.\//, '');
      const key = S.tplName + '|' + path;
      if (key in tplUrls) return tplUrls[key];
      const f = z.file(path),
        ext = (path.split('.').pop() || '').toLowerCase();
      if (!f || !MIME[ext]) return (tplUrls[key] = '');
      return (tplUrls[key] = URL.createObjectURL(new Blob([await f.async('uint8array')], { type: MIME[ext] })));
    };
    const pidOf = el => {
      const a = el.getAttribute('fapid');
      if (a) return a;
      const tg = wv(kid(kid(el, 'sdtPr'), 'tag')) || '';
      const m = IMS_RE.exec(tg);
      if (m) return m[2] || '';
      return tg.startsWith('fa:ph:') ? 'ph:' + tg.slice(6) : '';
    };
    const pa = id => (id ? ` data-pid="${esc(id)}"` : '');
    const phMark = t => {
      let o = '',
        last = 0;
      for (const m of t.matchAll(PH)) {
        o += esc(t.slice(last, m.index)) + `<mark class="pt" data-pid="${esc('ph:' + (m[1] || m[2] || m[3]).trim())}">${esc(m[0])}</mark>`;
        last = m.index + m[0].length;
      }
      return o + esc(t.slice(last));
    };
    let mxTop = false;
    async function para(p) {
      if (p.hasAttribute('farow')) {
        const c = cb5(p) || [],
          i = p.getAttribute('farow'),
          q = S.points.find(x => x.id === p.getAttribute('fapid')),
          hd = mxTop ? '' : `<div class="mxh"><span></span>${OPT5.map(o => `<i>${o}</i>`).join('')}</div>`;
        mxTop = true;
        return (
          hd +
          `<div class="mxr" data-pid="${esc(p.getAttribute('fapid'))}" data-r="${i}"><span>${esc(q ? q.rows[i] : '')}</span>${c.map((s, k) => `<button data-k="${k}" aria-label="${TX(OPT5[k])}">${txtOf(s)}</button>`).join('')}</div>`
        );
      }
      if (txtOf(p)) mxTop = false;
      const pp = kid(p, 'pPr'),
        stl = wv(kid(pp, 'pStyle')) || '',
        jc = wv(kid(pp, 'jc')) || '';
      const head = /heading|berschrift|title|titel/i.test(stl);
      let h = '';
      const st = { code: false, pend: '', open: 0 };
      async function inl(el) {
        for (const n of el.children) {
          if (n.namespaceURI !== W) continue;
          const ln = n.localName;
          if (ln === 'r') await run(n);
          else if (ln === 'sdt') {
            const c = kid(n, 'sdtContent'),
              id = pidOf(n);
            h += `<span class="${id ? 'pt' : ''}"${pa(id)}>`;
            if (c) await inl(c);
            h += '</span>';
          } else if (['hyperlink', 'smartTag', 'ins', 'fldSimple', 'customXml'].includes(ln)) await inl(n);
        }
      }
      async function run(r) {
        const rp = kid(r, 'rPr'),
          on = x => {
            const e = kid(rp, x);
            return !!e && !/^(0|false|none)$/.test(wv(e) || '');
          };
        const b = on('b'),
          i = on('i'),
          u = on('u');
        const wrap = t =>
          (b ? '<b>' : '') + (i ? '<i>' : '') + (u ? '<u>' : '') + t + (u ? '</u>' : '') + (i ? '</i>' : '') + (b ? '</b>' : '');
        for (const c of r.children) {
          const ln = c.localName;
          if (c.namespaceURI === W && ln === 'fldChar') {
            const ty = wa(c, 'fldCharType');
            if (ty === 'begin') {
              st.code = true;
              st.pend = r.getAttribute('fapid') || '';
              const cb = kid(kid(c, 'ffData'), 'checkBox');
              if (cb) {
                const ch = kid(cb, 'checked'),
                  df = kid(cb, 'default');
                const x = ch ? !/^(0|false)$/.test(wv(ch) || '1') : !!df && !/^(0|false)$/.test(wv(df) || '0');
                h += `<span class="${st.pend ? 'pt' : ''}"${pa(st.pend)}>${x ? '☒' : '☐'}</span>`;
                st.pend = '';
              }
            } else if (ty === 'separate') {
              st.code = false;
              if (st.pend) {
                h += `<span class="pt"${pa(st.pend)}>`;
                st.open++;
                st.pend = '';
              }
            } else if (ty === 'end') {
              st.code = false;
              st.pend = '';
              if (st.open) {
                h += '</span>';
                st.open--;
              }
            }
            continue;
          }
          if (st.code) continue;
          if (ln === 't') h += wrap(phMark(c.textContent));
          else if (ln === 'tab') h += '&emsp;&emsp;';
          else if (ln === 'br' || ln === 'cr') h += '<br>';
          else if (ln === 'sym') h += '•';
          else if (ln === 'drawing' || ln === 'AlternateContent' || ln === 'pict') {
            const bl = c.getElementsByTagNameNS(NS.a, 'blip')[0],
              ex = c.getElementsByTagNameNS(NS.wp, 'extent')[0];
            if (bl) {
              const u = await src(bl.getAttributeNS(NS.r, 'embed'));
              const w = ex ? Math.round(+ex.getAttribute('cx') / 9525) : '';
              h += u ? `<img alt="" src="${esc(u)}"${w ? ` style="width:${w}px"` : ''}>` : '<i>[Grafik]</i>';
            }
          }
        }
      }
      await inl(p);
      while (st.open-- > 0) h += '</span>';
      return `<p class="${head ? 'h' : ''}" style="text-align:${/center/.test(jc) ? 'center' : /right|end/.test(jc) ? 'right' : 'left'}">${h || '&nbsp;'}</p>`;
    }
    async function table(t) {
      const grid = kids(kid(t, 'tblGrid'), 'gridCol').map(g => +wa(g, 'w') || 1000),
        tot = grid.reduce((a, b) => a + b, 0) || 1;
      let h =
        '<table>' +
        (grid.length ? '<colgroup>' + grid.map(g => `<col style="width:${((g / tot) * 100).toFixed(1)}%">`).join('') + '</colgroup>' : '');
      const rows = [];
      const cr = el => {
        for (const n of el.children) {
          if (n.namespaceURI !== W) continue;
          if (n.localName === 'tr') rows.push(n);
          else if (n.localName === 'sdt') {
            const c = kid(n, 'sdtContent');
            if (c) cr(c);
          }
        }
      };
      cr(t);
      for (const tr of rows) {
        h += '<tr>';
        const cells = [];
        const cc = (el, id) => {
          for (const n of el.children) {
            if (n.namespaceURI !== W) continue;
            if (n.localName === 'tc') cells.push({ tc: n, id: id || n.getAttribute('fapid') || '' });
            else if (n.localName === 'sdt') {
              const c = kid(n, 'sdtContent');
              if (c) cc(c, pidOf(n));
            }
          }
        };
        cc(tr, '');
        for (const { tc, id } of cells) {
          const sp = +wv(kid(kid(tc, 'tcPr'), 'gridSpan')) || 1;
          const inner = await blocks(tc);
          h += `<td${sp > 1 ? ` colspan="${sp}"` : ''}>${id ? `<div class="pt"${pa(id)}>${inner}</div>` : inner}</td>`;
        }
        h += '</tr>';
      }
      return h + '</table>';
    }
    async function blocks(el) {
      let h = '';
      for (const n of el.children) {
        if (n.namespaceURI !== W) continue;
        const ln = n.localName;
        if (ln === 'p') {
          const id = n.getAttribute('fapid');
          h += id && !n.hasAttribute('farow') ? `<div class="pt"${pa(id)}>${await para(n)}</div>` : await para(n);
        } else if (ln === 'tbl') h += await table(n);
        else if (ln === 'sdt') {
          const c = kid(n, 'sdtContent'),
            id = pidOf(n);
          h += `<div class="${id ? 'pt' : ''}"${pa(id)}>` + (c ? await blocks(c) : '') + '</div>';
        }
      }
      return h;
    }
    const html = await blocks(kid(xml.documentElement, 'body') || xml.documentElement);
    if (gen !== prevGen) return;
    const dv = $('docView'),
      top = dv.scrollTop;
    dv.innerHTML = html;
    dv.scrollTop = top;
    markCur(true);
  } catch (e) {
    $('docView').textContent = 'Vorschau nicht möglich: ' + fehlerText(e);
  }
}
let lastCur = '';
function markCur(force) {
  const dv = $('docView'),
    p = cur();
  if (!dv || !p) return;
  dv.querySelectorAll('.cur').forEach(e => e.classList.remove('cur'));
  const els = [...dv.querySelectorAll('[data-pid]')].filter(e => e.dataset.pid === p.id);
  els.forEach(e => e.classList.add('cur'));
  if (els[0]) {
    if (lastCur !== p.id) {
      const r = els[0].getBoundingClientRect(),
        d = dv.getBoundingClientRect();
      const y = r.top - d.top - dv.clientHeight / 3;
      dv.scrollTo({ top: dv.scrollTop + y, behavior: Math.abs(y) > dv.clientHeight * 2 ? 'instant' : 'smooth' });
    }
    lastCur = p.id;
  }
}
$('docView').onclick = e => {
  const el = e.target.closest('[data-pid]');
  if (!el || istZu()) return;
  const i = S.points.findIndex(p => p.id === el.dataset.pid);
  if (i < 0) return;
  // Kästchen direkt im Dokument antippen: sofort setzen, ohne die Leiste zu öffnen
  const bx = e.target.closest('[data-k]');
  if (bx && el.dataset.r != null) {
    const p = S.points[i],
      r = +el.dataset.r,
      k = +bx.dataset.k;
    mSet(p, r, k, true);
    const v = vals(p)[r];
    el.querySelectorAll('[data-k]').forEach((b, j) => (b.textContent = marks(v).includes(j) ? '☒' : '☐'));
    if (S.idx === i || docEdit) {
      S.idx = i;
      mR = r;
    }
    renderStep();
    renderList();
    return;
  }
  if (el.dataset.r != null) {
    mR = +el.dataset.r;
    keepRow = true;
  }
  docEdit = true;
  placeStep();
  go(i);
};
// Dokument vorlesen
function readDoc() {
  if (!window.speechSynthesis) return;
  stopRec();
  speechSynthesis.cancel();
  const dv = $('docView');
  const items = [...dv.querySelectorAll(':scope > p, :scope > div > p, :scope > div p, tr, .mxr')].filter(
    e => !(e.tagName === 'P' && e.closest('td'))
  );
  const say = e => {
    if (e.classList.contains('mxr')) {
      const k = [...e.querySelectorAll('button')].map((b, i) => (b.textContent === '☒' ? OPT5[i] : '')).filter(Boolean);
      return e.firstElementChild.innerText + ': ' + (k.join(' und ') || 'noch offen');
    }
    let t =
      e.tagName === 'TR'
        ? [...e.children]
            .map(td => td.innerText.trim())
            .filter(Boolean)
            .join(', ')
        : e.innerText;
    t = t
      .replace(/\{\{([^{}]{1,300})\}\}|«([^«»]{1,300})»|\[\[([^\[\]]{1,300})\]\]/g, (m, a, b, c) => (a || b || c).trim() + ', noch leer,')
      .replace(/☒/g, ' angekreuzt ')
      .replace(/☐/g, ' nicht angekreuzt ')
      .replace(/[\u2002]+/g, ' leer ')
      .replace(/\s+/g, ' ')
      .trim();
    return t;
  };
  const list = items.map(e => ({ e, t: say(e) })).filter(x => x.t && x.t !== 'leer');
  if (!list.length) return;
  $('bRead').hidden = true;
  $('bStop').hidden = false;
  const v = voice();
  list.forEach(({ e, t }, i) => {
    const u = new SpeechSynthesisUtterance(TX(t));
    u.lang = IMSSprache.loc;
    if (v) u.voice = v;
    u.rate = 1.02;
    u.onstart = () => {
      dv.querySelectorAll('.rd').forEach(x => x.classList.remove('rd'));
      e.classList.add('rd');
      const r = e.getBoundingClientRect(),
        d = dv.getBoundingClientRect();
      dv.scrollTo({ top: dv.scrollTop + r.top - d.top - 40, behavior: 'smooth' });
    };
    if (i === list.length - 1) u.onend = stopRead;
    speechSynthesis.speak(u);
  });
}
function stopRead() {
  try {
    speechSynthesis.cancel();
  } catch (e) {}
  $('bRead').hidden = false;
  $('bStop').hidden = true;
  $('docView')
    .querySelectorAll('.rd')
    .forEach(x => x.classList.remove('rd'));
}
$('bRead').onclick = readDoc;
$('bStop').onclick = stopRead;
// Kann der Browser nicht sprechen, gibt es auch keine Knöpfe dafür
if (!window.speechSynthesis) for (const i of ['bRead', 'bSpeak', 'bAnsRead']) $(i).style.display = 'none';

// ---------- Liste ----------
function summary(p) {
  const a = S.ans[p.id];
  if (!a) return '—';
  if (a.bad != null) return 'Bitte korrigieren: ' + a.bad;
  if (a.gbad) return a.gbad + (a.gbad === 1 ? ' Feld' : ' Felder') + ' bitte korrigieren';
  if (p.lay === 'm') {
    const v = vals(p),
      n = v.filter(x => x != null).length,
      c = k => v.filter(x => marks(x).includes(k)).length;
    return !n
      ? '—'
      : p.virt
        ? 'Vorhanden: ' +
          (p.rows
            .filter((_, i) => v[i] === 0)
            .map(x => x.replace('Antrieb: ', ''))
            .join(', ') || 'nichts angegeben') +
          (n < v.length ? ' · ' + (v.length - n) + ' offen' : '')
        : allNv(p)
          ? 'nicht vorhanden'
          : n + ' von ' + v.length + [1, 2, 3].map(k => (c(k) ? ' · ' + c(k) + ' ' + OPT5[k] : '')).join('');
  }
  if (p.type === 'check') return a.check == null ? '—' : a.check ? 'Ja' : 'Nein';
  if (p.type === 'pick') return a.check == null ? '—' : (p.opts[a.check] || {}).label || '—';
  if (p.lay === 'g') {
    const n = a.text.trim() ? a.text.trim().split('\n').length : 0;
    return n ? n + (n === 1 ? ' Zeile' : ' Zeilen') + ' · ' + a.text.split('\n')[0].replace(/ \| /g, ' · ').slice(0, 60) : '—';
  }
  const ni = a.files.filter(f => f.kind === 'img').length,
    nd = a.files.length - ni;
  return [a.text.trim().slice(0, 80), ni ? ni + ' Bild(er)' : '', nd ? nd + ' Messwert-Datei(en)' : ''].filter(Boolean).join(' · ') || '—';
}
function renderList() {
  if (!S.points.length) return;
  const oo = $('onlyOpen').checked;
  let lg = '';
  $('plist').innerHTML =
    S.points
      .map((p, i) =>
        oo && !isOpen(p) && !isBad(p)
          ? ''
          : (grp(p) !== lg ? `<li class="gh">${GN[(lg = grp(p))]}</li>` : '') +
            `<li${isDel(p) ? ' class="del"' : ''}><button data-i="${i}"${i === S.idx ? ' aria-current="step"' : ''}><span class="dot${isBad(p) ? ' bad' : isDone(p) ? ' ok' : ''}"></span><span><b>${esc(p.label)}</b><br><span class="s"${!isDel(p) && (p.type === 'text' || p.lay === 'n') && A(p.id).text ? ' data-nt="1"' : ''}>${isDel(p) ? 'Kapitel entfernt' : esc(summary(p))}</span></span><span class="mut">${i + 1}</span></button></li>`
      )
      .join('') || '<li class="mut" style="padding:10px 0">Alles ausgefüllt.</li>';
  $('chapList').innerHTML = (S.chaps || [])
    .map((c, i) => {
      const d = (S.del || []).includes(c);
      return `<li${d ? ' class="del"' : ''}><span><span class="mut">${i + 1}</span> ${esc(c)}</span>${!d && kapFest(c) ? '<span class="mut">Prüfpunkte, bleibt</span>' : `<button class="${d ? '' : 'ghost'}" data-chap="${i}">${d ? 'Wiederherstellen' : 'Nicht im Bericht'}</button>`}</li>`;
    })
    .join('');
  {
    const n = (S.del || []).length;
    $('kapN').textContent = n ? n + (n === 1 ? ' Kapitel ist entfernt' : ' Kapitel sind entfernt') : 'Nicht benötigte Kapitel weglassen';
  }
  fussZeig();
  $('outSum').innerHTML = '';
}
$('plist').onclick = e => {
  const b = e.target.closest('[data-i]');
  if (b) go(+b.dataset.i);
};
$('chapList').onclick = e => {
  const b = e.target.closest('[data-chap]');
  if (!b) return;
  const c = S.chaps[+b.dataset.chap];
  (S.del || []).includes(c) ? setChap(c, false, false) : kapOhne(c);
};
$('delNote').onclick = e => {
  if (e.target.id === 'bUndel') setChap(cur().chap, false, false);
};
// Punkte-Leiste (Chips) zum schnellen Springen
// Formular & Auftrag: eingeklappt, sobald alles gewählt ist
let ctxOpen = false;
function renderCtx() {
  const has = S.points.length,
    k = S.job.kind;
  const fold = has && k && !ctxOpen && !$('cleanHint').innerHTML && !$('cleanBox').innerHTML;
  $('ctx').classList.toggle('fold', !!fold);
  $('ctxLine').innerHTML = has && k ? `<b>${esc(folderName())}</b><span>${KN[k]}${S.lang === 'en' ? ', Englisch' : ''}</span>` : '';
  $('ctxEdit').textContent = fold ? 'Ändern' : 'Einklappen';
  $('ctxEdit').hidden = !(has && k);
}
$('ctxEdit').onclick = () => {
  ctxOpen = !ctxOpen;
  renderCtx();
};
$('stepHint').onclick = e => e.currentTarget.classList.toggle('open');

// ---------- Word schreiben ----------
const EMU = 914400 / 96;
// Unterschriftszeile des Berichts: Datum, Kunde, IMS
const sigZ = t => {
  const r = kids(t, 'tr'),
    c = r.length === 1 ? kids(r[0], 'tc') : [];
  return c.length === 3 && /^(datum|date)\b/i.test(txtOf(c[0])) && /^(kunde|customer)\b/i.test(txtOf(c[1])) && /^IMS\b/.test(txtOf(c[2]))
    ? c
    : null;
};
async function buildDocx(opts = {}) {
  const { z, xml } = await openDocx(tplBytes);
  const PV = !!opts.preview;
  const ser = new XMLSerializer();
  const P = s => IMSWache.xml(s, 'application/xml');
  const relsPath = 'word/_rels/document.xml.rels';
  const rels = P(
    z.file(relsPath)
      ? await z.file(relsPath).async('string')
      : '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>'
  );
  const ct = P(await z.file('[Content_Types].xml').async('string'));
  const CTN = 'http://schemas.openxmlformats.org/package/2006/content-types',
    RN = 'http://schemas.openxmlformats.org/package/2006/relationships';
  if (
    ![...ct.documentElement.children].some(
      e => e.localName === 'Default' && /^jpe?g$/i.test(e.getAttribute('Extension')) && e.getAttribute('Extension').toLowerCase() === 'jpg'
    )
  ) {
    const d = ct.createElementNS(CTN, 'Default');
    d.setAttribute('Extension', 'jpg');
    d.setAttribute('ContentType', 'image/jpeg');
    ct.documentElement.insertBefore(d, ct.documentElement.firstChild);
  }
  for (const o of [...ct.documentElement.children])
    if (o.getAttribute('PartName') === '/word/document.xml')
      o.setAttribute('ContentType', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml');
  let nImg = 0,
    docPr = 7000;
  const imgRun = async (f, B1) => {
    let b = f.bytes || null;
    if (!PV && !b) {
      b = await getB('f:' + f.id);
      if (!b) return '';
    }
    nImg++;
    const nm = 'fa_bild' + nImg + '.jpg',
      rid = 'rIdFa' + nImg;
    if (PV) opts.imgMap[rid] = f;
    else z.file('word/media/' + nm, b);
    const r = rels.createElementNS(RN, 'Relationship');
    r.setAttribute('Id', rid);
    r.setAttribute('Type', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image');
    r.setAttribute('Target', 'media/' + nm);
    rels.documentElement.appendChild(r);
    let w = Math.round(f.w * EMU),
      h = Math.round(f.h * EMU);
    const mw = B1 || 5400000,
      mh = B1 ? 3300000 : 6480000,
      s = Math.min(1, mw / w, mh / h);
    w = Math.round(w * s);
    h = Math.round(h * s);
    const id = ++docPr;
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${w}" cy="${h}"/><wp:docPr id="${id}" name="Bild ${id}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="${nm}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  };
  const runsT = (t, rPr) =>
    t
      .split('\n')
      .map(l => (l ? `<w:r>${rPr}<w:t xml:space="preserve">${xe(l)}</w:t></w:r>` : ''))
      .join(`<w:r>${rPr}<w:br/></w:r>`);
  const tbl = rows => {
    const cut = rows.slice(0, 500),
      nc = Math.max(1, ...cut.map(r => r.length)),
      cw = Math.floor(9000 / nc);
    const b =
      '<w:top w:val="single" w:sz="4" w:space="0" w:color="808080"/><w:left w:val="single" w:sz="4" w:space="0" w:color="808080"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="808080"/><w:right w:val="single" w:sz="4" w:space="0" w:color="808080"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="808080"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="808080"/>';
    return (
      `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>${b}</w:tblBorders><w:tblLook w:val="04A0"/></w:tblPr><w:tblGrid>${('<w:gridCol w:w="' + cw + '"/>').repeat(nc)}</w:tblGrid>${cut.map((r, i) => '<w:tr>' + Array.from({ length: nc }, (_, j) => `<w:tc><w:tcPr><w:tcW w:w="${cw}" w:type="dxa"/></w:tcPr><w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr><w:r><w:rPr>${i === 0 ? '<w:b/>' : ''}<w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">${xe(r[j] ?? '')}</w:t></w:r></w:p></w:tc>`).join('') + '</w:tr>').join('')}</w:tbl>` +
      (rows.length > 500
        ? `<w:p><w:r><w:rPr><w:i/></w:rPr><w:t>… ${rows.length - 500} weitere Zeilen in der Originaldatei</w:t></w:r></w:p>`
        : '') +
      '<w:p/>'
    );
  };
  async function content(p, pPr, rPr) {
    const a = S.ans[p.id];
    const blocks = [],
      inl = [];
    const t = a.text.replace(/\s+$/, '');
    if (t) {
      t.split('\n').forEach(l => blocks.push(`<w:p>${pPr}${runsT(l, rPr)}</w:p>`));
      inl.push(runsT(t, rPr));
    }
    const kz = p.type === 'mess' && MW ? await MW.fuerBericht(p.id).catch(() => null) : null;
    if (kz) {
      const h = (x, b) =>
        `<w:p>${b ? '<w:pPr><w:keepNext/><w:spacing w:before="160" w:after="60"/></w:pPr>' : pPr}<w:r><w:rPr>${b ? '<w:b/>' : '<w:i/>'}</w:rPr><w:t xml:space="preserve">${xe(x)}</w:t></w:r></w:p>`;
      for (const q of kz) {
        if (q.t0) {
          blocks.push(h(q.t0));
          continue;
        }
        if (q.rows) {
          blocks.push(h(q.t, 1));
          blocks.push(tbl(q.rows));
          inl.push(runsT(q.t + '\n' + q.rows.map(r => r.join('; ')).join('\n'), rPr));
        } else {
          if (!q.bild.id) {
            q.bild.id = 'mwd' + uid();
            urls[q.bild.id] = URL.createObjectURL(new Blob([q.bild.bytes], { type: 'image/jpeg' }));
          }
          blocks.push(`<w:p>${await imgRun(q.bild)}</w:p>`);
        }
      }
    }
    // Vorher/Nachher nebeneinander, darunter die Bildunterschrift
    const cap = t =>
        `<w:p><w:pPr><w:spacing w:before="40" w:after="160"/></w:pPr><w:r><w:rPr><w:i/><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">${xe(t)}</w:t></w:r></w:p>`,
      halt = x =>
        x
          ? /<w:keepNext\b/.test(x)
            ? x
            : x
                .replace(/<w:pPr([^>]*)\/>/, '<w:pPr$1><w:keepNext/></w:pPr>')
                .replace(/(<w:pPr[^>\/]*>)(<w:pStyle[^>]*\/>)?(?!<w:keepNext)/, '$1$2<w:keepNext/>')
          : '<w:pPr><w:keepNext/></w:pPr>';
    for (const q of paare(a.files)) {
      const f = q[0];
      if (q.length === 2) {
        const [v, n] = q,
          x = await imgRun(v, 2640000),
          y = await imgRun(n, 2640000);
        if (!x || !y) {
          for (const r of [x, y]) if (r) blocks.push(`<w:p>${pPr}${r}</w:p>`);
          continue;
        }
        const en = S.lang === 'en',
          lk = en ? 'Left before' : 'Links vorher',
          re = en ? 'Right after' : 'Rechts nachher',
          u =
            (v.cap || '') === (n.cap || '')
              ? (v.cap ? v.cap + '. ' : '') + lk + ', ' + re.toLowerCase() + '.'
              : lk + (v.cap ? ': ' + v.cap : '') + '. ' + re + (n.cap ? ': ' + n.cap : '') + '.',
          r = x + '<w:r><w:t xml:space="preserve">  </w:t></w:r>' + y;
        blocks.push(`<w:p>${halt(pPr)}${r}</w:p>`, cap(u));
        inl.push(r, runsT(u, rPr));
        continue;
      }
      if (kz && f.kind === 'data' && !((S.mw || {}).f || {})[f.id]?.aus) continue;
      if (MW && MW.ruht(f.id)) continue;
      if (f.kind === 'img') {
        const r = await imgRun(f);
        if (r) {
          const u = [f.vn ? vnW(f) : '', f.cap || ''].filter(Boolean).join(': ');
          blocks.push(`<w:p>${u ? halt(pPr) : pPr}${r}</w:p>`);
          inl.push(r);
          if (u) {
            blocks.push(cap(u));
            inl.push(runsT(u, rPr));
          }
        }
      } else {
        const rows = rowsCache[f.id] || (rowsCache[f.id] = (await getJ('f:' + f.id)) || []);
        blocks.push(`<w:p>${pPr}<w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${xe(f.name)}</w:t></w:r></w:p>` + tbl(rows));
        inl.push(
          runsT(
            rows
              .slice(0, 200)
              .map(r => r.join('; '))
              .join('\n'),
            rPr
          )
        );
      }
    }
    return { blocks: blocks.join(''), inline: inl.join(`<w:r>${rPr}<w:br/></w:r>`), simple: a.files.length === 0 && !t.includes('\n') };
  }
  const phName = m => (m[1] || m[2] || m[3]).trim();
  const wrapI = (n, x) =>
    `<w:sdt><w:sdtPr><w:alias w:val="${xe(n)}"/><w:tag w:val="fa:ph:${xe(n)}"/></w:sdtPr><w:sdtContent>${x || '<w:r/>'}</w:sdtContent></w:sdt>`;
  const frag = s => {
    const d = P(
      `<x ${Object.entries(NS)
        .map(([k, v]) => `xmlns:${k}="${v}"`)
        .join(' ')}>${s}</x>`
    );
    if (d.getElementsByTagName('parsererror').length) throw new IMSFehler('Interner Fehler beim Erzeugen');
    return [...d.documentElement.childNodes].map(n => xml.importNode(n, true));
  };
  const cleanRPr = r => {
    const rp = kid(r, 'rPr');
    if (!rp) return '';
    const c = rp.cloneNode(true);
    kids(c, 'rStyle').forEach(s => {
      if (/placeholder|platzhalter/i.test(wv(s) || '')) s.remove();
    });
    kids(c, 'color').forEach(s => {
      if (/808080|7F7F7F|A6A6A6/i.test(wv(s) || '')) s.remove();
    });
    return ser.serializeToString(c);
  };
  const firstR = el => all(el, 'r')[0];
  const pPrOf = p => {
    const x = kid(p, 'pPr');
    return x ? ser.serializeToString(x) : '';
  };
  const body = xml.documentElement,
    sdts = realSdts(body),
    flds = all(body, 'fldChar');
  const byId = Object.fromEntries(S.points.map(p => [p.id, p]));
  if (PV) {
    sdts.forEach((x, i) => x.setAttribute('fapid', 'sdt:' + i));
    flds.forEach((x, i) => {
      if (wa(x, 'fldCharType') === 'begin') x.parentNode.setAttribute('fapid', 'ff:' + i);
    });
    for (const p of S.points) if (p.type === 'pick') for (const o of p.opts || []) if (sdts[o.i]) sdts[o.i].setAttribute('fapid', p.id);
  }
  const regs = layFind(xml);
  // Inhaltssteuerelemente
  for (const [i, sdt] of sdts.entries()) {
    const p = byId['sdt:' + i];
    if (!p || !isDone(p)) continue;
    const a = S.ans[p.id],
      pr = kid(sdt, 'sdtPr'),
      c = kid(sdt, 'sdtContent');
    if (!c) continue;
    kids(pr, 'showingPlcHdr').forEach(n => n.remove());
    const cb = [...(pr?.children || [])].find(x => x.localName === 'checkbox');
    if (p.type === 'check' || cb) {
      const on = a.check === true || (a.check == null && /^(ja|x|1)$/i.test(a.text.trim()));
      if (cb) {
        const ch = [...cb.children].find(x => x.localName === 'checked');
        if (ch) ch.setAttributeNS(NS.w14, 'w14:val', on ? '1' : '0');
        const t = all(c, 't')[0];
        if (t) t.textContent = on ? '☒' : '☐';
        continue;
      }
      const r = firstR(c),
        rp = r ? cleanRPr(r) : '';
      const t = on ? 'Ja' : 'Nein';
      if (kids(c, 'p').length) c.replaceChildren(...frag(`<w:p>${pPrOf(kids(c, 'p')[0])}${runsT(t, rp)}</w:p>`));
      else c.replaceChildren(...frag(runsT(t, rp)));
      continue;
    }
    kids(pr, 'text').forEach(n => n.remove());
    if (!kid(pr, 'tag') && !kid(pr, 'alias')) {
      const o = all(c, 't')
        .map(t => t.textContent)
        .join('')
        .trim();
      if (o && o.length <= 40) {
        const tg = xml.createElementNS(W, 'w:tag');
        tg.setAttributeNS(W, 'w:val', 'imsv:' + o);
        const id = kid(pr, 'id');
        pr.insertBefore(tg, id || pr.firstChild?.nextSibling || null);
      }
    }
    let host = c;
    const tc = kids(c, 'tc')[0];
    if (tc) host = tc;
    const blockLvl = kids(host, 'p').length || kids(host, 'tbl').length;
    const r = firstR(host),
      rp = r ? cleanRPr(r) : '';
    if (blockLvl) {
      const p0 = kids(host, 'p')[0];
      const pp = p0 ? pPrOf(p0) : '';
      const cc = await content(p, pp, rp);
      const keep = kids(host, 'tcPr');
      host.replaceChildren(...keep, ...frag(cc.blocks || `<w:p>${pp}</w:p>`));
      const last = host.lastElementChild;
      if (tc && last?.localName !== 'p') host.appendChild(frag('<w:p/>')[0]);
    } else {
      const cc = await content(p, '', rp);
      c.replaceChildren(...frag(cc.inline || ''));
    }
  }
  // Alte Formularfelder
  for (const [i, fc] of flds.entries()) {
    const p = byId['ff:' + i];
    if (!p || !isDone(p)) continue;
    const a = S.ans[p.id],
      ff = kid(fc, 'ffData'),
      cbx = kid(ff, 'checkBox'),
      r0 = fc.parentNode;
    if (cbx) {
      const on = a.check === true;
      kids(cbx, 'checked').forEach(n => n.remove());
      cbx.appendChild(frag(`<w:checked w:val="${on ? 1 : 0}"/>`)[0]);
      continue;
    }
    const rp = cleanRPr(r0);
    let n = r0.nextElementSibling,
      sep = null,
      end = null;
    const between = [];
    while (n) {
      const f = all(n, 'fldChar')[0],
        ty = f && wa(f, 'fldCharType');
      if (ty === 'separate' && !sep) sep = n;
      else if (ty === 'end') {
        end = n;
        break;
      } else if (sep) between.push(n);
      n = n.nextElementSibling;
    }
    if (!end) continue;
    between.forEach(x => x.remove());
    const cc = await content(p, '', rp);
    const nodes = frag((sep ? '' : `<w:r>${rp}<w:fldChar w:fldCharType="separate"/></w:r>`) + cc.inline);
    nodes.forEach(x => end.parentNode.insertBefore(x, end));
  }
  // Platzhalter
  for (const pEl of all(body, 'p')) {
    const full = ownText(pEl);
    if (!PH.test(full)) {
      PH.lastIndex = 0;
      continue;
    }
    PH.lastIndex = 0;
    const ms = [...full.matchAll(PH)].map(m => ({ m, p: byId['ph:' + (m[1] || m[2] || m[3]).trim()] }));
    if (!ms.some(x => x.p && isDone(x.p))) continue;
    const r = all(pEl, 'r').find(x => closestP(x) === pEl),
      rp = r ? cleanRPr(r) : '',
      pp = pPrOf(pEl);
    const special = all(pEl, 'drawing').length || all(pEl, 'pict').length || all(pEl, 'txbxContent').length;
    if (ms.length === 1 && full.trim() === ms[0].m[0].trim() && ms[0].p && isDone(ms[0].p) && !special) {
      const cc = await content(ms[0].p, pp, rp);
      if (!cc.simple) {
        const nodes = frag(wrapI(phName(ms[0].m), cc.blocks));
        nodes.forEach(x => pEl.parentNode.insertBefore(x, pEl));
        pEl.remove();
        continue;
      }
    }
    if (special) {
      for (const t of all(pEl, 't'))
        if (closestP(t) === pEl)
          t.textContent = t.textContent.replace(PH, (m0, a, b, c) => {
            const q = byId['ph:' + (a || b || c).trim()];
            return q && isDone(q) ? (q.type === 'check' ? (S.ans[q.id].check ? 'Ja' : 'Nein') : S.ans[q.id].text.replace(/\n/g, ' ')) : m0;
          });
      continue;
    }
    let out = '',
      last = 0;
    for (const { m, p } of ms) {
      out += runsT(full.slice(last, m.index), rp);
      last = m.index + m[0].length;
      if (p && isDone(p)) {
        out += wrapI(phName(m), p.type === 'check' ? runsT(S.ans[p.id].check ? 'Ja' : 'Nein', rp) : (await content(p, '', rp)).inline);
      } else out += runsT(m[0], rp);
    }
    out += runsT(full.slice(last), rp);
    const keepP = kids(pEl, 'pPr');
    pEl.replaceChildren(...keepP, ...frag(out));
  }
  // Auswahl-Kästchen (Ja / Nein / Prüfen)
  for (const p of S.points) {
    if (p.type !== 'pick' || !isDone(p)) continue;
    (p.opts || []).forEach((o, k) => {
      const sdt = sdts[o.i];
      if (!sdt) return;
      const pr = kid(sdt, 'sdtPr'),
        c = kid(sdt, 'sdtContent');
      const cb = [...(pr?.children || [])].find(x => x.localName === 'checkbox');
      if (!cb) return;
      const on = S.ans[p.id].check === k;
      const ch = [...cb.children].find(x => x.localName === 'checked');
      if (ch) ch.setAttributeNS(NS.w14, 'w14:val', on ? '1' : '0');
      const t = all(c, 't')[0];
      if (t) t.textContent = on ? '☒' : '☐';
    });
  }
  // Tabellenzellen, Beschreibungs-Tabellen und Abschnitte
  let bmk = 90000;
  const rpOfP = p0 => {
    const r = p0 && kid(kid(p0, 'pPr'), 'rPr');
    if (!r) return '';
    const c = r.cloneNode(true);
    [...c.children].filter(x => /^(ins|del|moveFrom|moveTo|rPrChange)$/.test(x.localName)).forEach(x => x.remove());
    return ser.serializeToString(c);
  };
  const wrapL = (n, id, inner) =>
    `<w:sdt><w:sdtPr><w:tag w:val="ims:${n}:${xe(id.slice(0, 48))}"/><w:id w:val="${100000000 + (new DataView(IMSKrypto.zufall(4).buffer).getUint32(0) % 800000000)}"/></w:sdtPr><w:sdtContent>${inner}</w:sdtContent></w:sdt>`;
  const fillCell = (tc, lines, id, mark) => {
    const ps = kids(tc, 'p'),
      n = Math.max(1, ps.length),
      pp = ps[0] ? pPrOf(ps[0]) : '',
      rp = rpOfP(ps[0]);
    const bm = mark
      ? (() => {
          const k = ++bmk;
          return `<w:bookmarkStart w:id="${k}" w:name="_ims_add${k}"/><w:bookmarkEnd w:id="${k}"/>`;
        })()
      : '';
    const inner = (lines.length ? lines : ['']).map((l, i) => `<w:p>${pp}${i === 0 ? bm : ''}${runsT(l, rp)}</w:p>`).join('');
    tc.replaceChildren(...kids(tc, 'tcPr'), ...frag(wrapL(n, id, inner)));
  };
  const linesOf = t =>
    t
      .replace(/\s+$/, '')
      .split('\n')
      .map(l => l.replace(/\s+$/, ''));
  const wart = docMode(xml) === 'wartung',
    padB = (n, t, pp, files) => (wart ? `<w:p>${pp}</w:p>`.repeat(Math.max(0, n - (t ? t.split('\n').length : 0) - files * 8)) : '');
  for (const r of regs) {
    const p = byId[r.id];
    if (r.k === 'm') {
      const v = (S.ans[r.id] || {}).vals || [];
      r.rows.forEach((q, i) => {
        q.cb.forEach((s, k) => setCb(s, marks(v[i]).includes(k)));
        if (PV) {
          q.p.setAttribute('fapid', r.id);
          q.p.setAttribute('farow', i);
        }
      });
      continue;
    }
    if (r.k === 'f') {
      const v = (S.ans[r.id] || {}).check;
      r.boxes.forEach((f, k) => setFf(f, v === k));
      if (PV) r.el.setAttribute('fapid', r.id);
      continue;
    }
    if (!p || !isDone(p)) {
      if (PV) {
        if (r.k === 'x') r.el.setAttribute('fapid', r.id);
        else if (r.k === 'c') r.cell.setAttribute('fapid', r.id);
        else if (r.k === 'l') r.el.setAttribute('fapid', r.id);
        else if (r.k === 'n') [r.el, ...r.slots].forEach(x => x.setAttribute('fapid', r.id));
        else if (r.k === 's') r.slots.forEach(x => x.setAttribute('fapid', r.id));
        else r.rows.forEach(tr => kids(tr, 'tc').forEach(tc => tc.setAttribute('fapid', r.id)));
      }
      continue;
    }
    layReset(r, frag);
    const a = S.ans[p.id],
      L = linesOf(a.text || '');
    if (r.k === 'x') {
      if (PV) r.el.setAttribute('fapid', r.id);
      const t = r.boxes[a.check];
      if (t) t.textContent = t.textContent.replace('☐', '☒');
      continue;
    }
    if (r.k === 'l') {
      const rp = rpOfP(r.el);
      r.el.append(...frag(wrapL(0, r.id, runsT(L.join(', '), rp))));
      continue;
    }
    if (r.k === 'n') {
      const sl = r.slots,
        p0 = sl.find(x => x.localName === 'p'),
        pp = p0 ? pPrOf(p0) : '',
        cc = await content(p, pp, rpOfP(p0)),
        ref = sl[0] || r.el.nextSibling;
      let b = cc.blocks;
      if (!b) continue;
      if (!b.startsWith('<w:p')) b = `<w:p>${pp}</w:p>` + b;
      frag(wrapL(sl.length, r.id, b + padB(sl.length, a.text.trim(), pp, a.files.length))).forEach(x =>
        r.el.parentNode.insertBefore(x, ref)
      );
      sl.forEach(x => x.remove());
      continue;
    }
    if (r.k === 'c') fillCell(r.cell, L, r.id);
    else if (r.k === 'b' || r.k === 'g') {
      const rows = r.rows,
        tmpl = rows[rows.length - 1].cloneNode(true),
        body1 = r.k === 'b' && rows.length === 1;
      if (body1) fillCell(kids(rows[0], 'tc')[0], L, r.id);
      else {
        const lines = L.filter(l => l.trim());
        lines.forEach((l, i) => {
          let tr = rows[i],
            mark = false;
          if (!tr) {
            tr = tmpl.cloneNode(true);
            const last = rows[rows.length - 1];
            last.parentNode.insertBefore(tr, last.nextSibling);
            rows.push(tr);
            mark = true;
          }
          const cells = kids(tr, 'tc');
          if (r.k === 'b') {
            fillCell(cells[0], [l], r.id, mark);
            return;
          }
          let parts = l.split(/\s*\|\s*/);
          if (parts.length > cells.length) parts = [...parts.slice(0, cells.length - 1), parts.slice(cells.length - 1).join(' | ')];
          cells.forEach((tc, j) => fillCell(tc, [parts[j] || ''], r.id, mark && j === 0));
        });
      }
    } else if (r.k === 's') {
      const sl = r.slots;
      if (!sl.length) continue;
      const p0 = sl.find(x => x.localName === 'p') || sl[0],
        pp = pPrOf(p0),
        rp = rpOfP(p0);
      const cc = await content(p, pp, rp);
      let b = cc.blocks;
      if (!b) continue;
      if (!b.startsWith('<w:p')) b = `<w:p>${pp}</w:p>` + b;
      frag(wrapL(sl.length, r.id, b + padB(sl.length, a.text.trim(), pp, a.files.length))).forEach(x =>
        sl[0].parentNode.insertBefore(x, sl[0])
      );
      sl.forEach(x => x.remove());
    }
  }
  delChapters(xml, S.del || []);
  if (sigOk() && isForm(S.job.kind))
    for (const t of kids(body.localName === 'body' ? body : kid(body, 'body') || body, 'tbl')) {
      const c = sigZ(t);
      if (!c) continue;
      const W3 = [S.sig.d, S.sig.name + ' (digital unterschrieben, ' + S.sig.t + ' Uhr)', mich().voll || ''];
      c.forEach((tc, i) => {
        const p = kids(tc, 'p')[0],
          r = p && firstR(p);
        if (p && W3[i]) p.append(...frag(runsT(' ' + W3[i], r ? cleanRPr(r) : '')));
      });
    }
  if (PV) return { xml, z, rels };
  {
    const sf = z.file('word/settings.xml');
    if (sf) {
      let st = await sf.async('string');
      if (!/<w:updateFields\b/.test(st)) st = st.replace(/<\/w:settings>\s*$/, '<w:updateFields w:val="true"/></w:settings>');
      z.file('word/settings.xml', st);
    }
  }
  const decl = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const out = d => {
    const t = ser.serializeToString(d);
    return t.startsWith('<?xml') ? t : decl + t;
  };
  z.file('word/document.xml', out(xml));
  z.file(relsPath, out(rels));
  z.file('[Content_Types].xml', out(ct));
  const blob = await z.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  });
  return { blob, z, xml, rels };
}
// ---------- Auftrag (IBN / Service) ----------
const safeName = s =>
  String(s || '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{N} ._-]/gu, '_')
    .replace(/\s+/g, ' ')
    .replace(/^[ .]+|[ .]+$/g, '')
    .slice(0, 100);
const tplBase = () => (S.tplName || 'Formular').replace(/\.(docx|dotx)$/i, '');
const KN = { ibn: IMSSprache.en ? 'Commissioning' : 'IBN', service: 'Service', wartung: TX('Wartung'), bereit: TX('Bereitschaft') },
  jobLabel = () => KN[S.job.kind] || '';
const isForm = k => k !== 'wartung' && k !== 'bereit';
const folderName = () => {
  if (S.job.kind === 'bereit') {
    const p = S.points.find(isZeitraum),
      z = p && S.ans[p.id] && S.ans[p.id].text;
    return safeName(S.job.name) || safeName(TX('Bereitschaft') + ' ' + (z || today()));
  }
  const n = safeName(S.job.name),
    t = trip();
  if (n) return t && t.docs.length > 1 && !n.startsWith(jobLabel()) ? safeName(jobLabel() + ' ' + n) : n;
  return safeName((isForm(S.job.kind) ? jobLabel() + ' ' + tplBase() : jobLabel()) + ' ' + today()) || TX('Auftrag');
};
function sayText(t, keep) {
  if (!S.set.speak || !window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(TX(t));
  u.lang = IMSSprache.loc;
  const v = voice();
  if (v) u.voice = v;
  if (!keep) speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
function askJob() {
  reveal(S.points.length && !S.job.kind ? $('secJob') : $('tripCard'));
  sayText(S.points.length ? 'Ist das eine IBN oder ein Serviceauftrag?' : 'Was steht an? IBN, Service, Wartung oder Bereitschaft?');
}
function setJob(k) {
  const first = !S.job.kind;
  S.job.kind = k;
  if (!S.job.name.trim()) S.job.name = safeName(KN[k] + ' ' + tplBase() + ' ' + today());
  saveMeta();
  renderJob();
  if (first && S.points.length) {
    const j = openFrom(S.idx);
    go(j < 0 ? S.idx : j);
  }
}
$('jIbn').onclick = () => setJob('ibn');
$('jSrv').onclick = () => setJob('service');
$('jName').oninput = e => {
  S.job.name = e.target.value;
  saveMeta();
  renderTree();
};
function renderTree() {
  const ibn = S.job.kind === 'ibn',
    n = folderName();
  const pics = [],
    mess = [];
  S.points.forEach(p => {
    for (const f of S.ans[p.id]?.files || []) (p.type === 'mess' ? mess : pics).push(f);
  });
  const D = dirs();
  const lines = [
    n + '/',
    '├─ ' + n + '.pdf',
    '├─ ' + D.word + '/',
    '├─ ' + D.pic + '/  (' + pics.length + ')',
    '' + (ibn ? '├' : '└') + '─ ' + D.mess + '/  (' + mess.length + ')'
  ];
  if (ibn) lines.push('├─ ' + D.fa + '/  (' + S.extra.fa.length + ')', '└─ ' + D.ec + '/  (' + S.extra.ec.length + ')');
  if (ZT && ZT.tree()) lines.splice(3, 0, '├─ ' + D.zeit + '/');
  const t = trip();
  if (t && t.docs.length > 1) {
    lines.forEach((l, i) => (lines[i] = '   ' + l));
    lines.unshift(tripName(t) + '/', '   (je Dokument ein Ordner, hier das aktuelle)');
  }
  if (t && tripEins(t).some(id => ((W_.ak || {})[akKey(ZT.src(ZT.ein(id)))] || {}).gps))
    lines.push((t.docs.length > 1 ? '   ' : '') + '└─ Koordinaten …xlsx');
  if (t && (t.etd || []).length) lines.push((t.docs.length > 1 ? '   ' : '') + '└─ Ersatzteile/  (' + t.etd.length + ')');
  if (RK && t && RK.started(t)) lines.push((t.docs.length > 1 ? '   ' : '') + '└─ Reisekosten/');
  $('faName').textContent = D.fa;
  $('ecName').textContent = D.ec;
  $('tree').textContent = S.job.kind ? lines.join('\n') : 'Wähle zuerst die Art des Auftrags.';
}
function renderX(listId, arr) {
  $(listId).innerHTML = arr
    .map(
      (f, i) =>
        `<li><span>${esc(f.name)} <span class="mut">${(f.size / 1024).toFixed(0)} KB</span></span><button data-x="${listId}" data-i="${i}" aria-label="Entfernen">✕</button></li>`
    )
    .join('');
}
function renderJob() {
  if (!S.points.length) return;
  const k = S.job.kind;
  $('jobYn').hidden = !isForm(k);
  $('jIbn').setAttribute('aria-pressed', k === 'ibn');
  $('jSrv').setAttribute('aria-pressed', k === 'service');
  $('jobQ').hidden = !!k;
  if (document.activeElement !== $('jName')) $('jName').value = S.job.name;
  $('ibnBox').hidden = k !== 'ibn';
  renderX('lFa', S.extra.fa);
  renderX('lEc', S.extra.ec);
  renderTree();
  renderCtx();
  $('outHow').textContent =
    'Der komplette Hauptordner mit allen Unterordnern, dem Bericht als PDF und der Word-Datei zum Bearbeiten wird als eine ZIP-Datei gespeichert.';
}
async function addExtra(ev, key) {
  const fs = [...ev.target.files];
  ev.target.value = '';
  const msg = $('jobMsg');
  for (const f of fs) {
    try {
      const id = IMSKrypto.kennung(20);
      msg.textContent = 'Speichere ' + f.name + ' …';
      const bytes = new Uint8Array(await f.arrayBuffer());
      await queue(() => putB('x:' + id, bytes));
      S.extra[key].push({ id, name: f.name, size: f.size });
    } catch (e) {
      msg.textContent = f.name + ': ' + fehlerText(e);
    }
  }
  msg.textContent = fs.length ? fs.length + ' Datei(en) verschlüsselt gespeichert.' : '';
  saveMeta();
  renderJob();
}
$('xFa').onchange = e => addExtra(e, 'fa');
$('xEc').onchange = e => addExtra(e, 'ec');
$('secJob').addEventListener('click', e => {
  const b = e.target.closest('[data-x]');
  if (!b) return;
  const key = b.dataset.x === 'lFa' ? 'fa' : 'ec';
  const i = +b.dataset.i,
    f = S.extra[key].splice(i, 1)[0],
    did = S.did;
  saveMeta();
  renderJob();
  if (f)
    getB('x:' + f.id)
      .catch(() => null)
      .then(y => {
        queue(() => kdel('x:' + f.id));
        if (y)
          widerruf('Datei entfernt', async () => {
            if (S.did !== did) return haken('Bitte zuerst das Dokument öffnen');
            await queue(() => putB('x:' + f.id, y));
            S.extra[key].splice(i, 0, f);
            saveMeta();
            renderJob();
          });
      });
});

// ---------- PDF-Kopie der Word-Datei ----------
const WIN = new Set([...'€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ']);
const pdfSafe = s =>
  [...String(s).replace(/−/g, '-')]
    .map(c => {
      const k = c.charCodeAt(0);
      if ((k >= 32 && k < 127) || (k >= 160 && k <= 255) || WIN.has(c)) return c;
      if (c === '☒' || c === '☑') return '[X]';
      if (c === '☐') return '[ ]';
      if (c === '\t') return '    ';
      const b = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (b.length === 1 && b.charCodeAt(0) < 256) return b;
      return { ł: 'l', Ł: 'L', đ: 'd', Đ: 'D', ı: 'i' }[c] || '?';
    })
    .join('');
// opt.kunde: Kapitel, die in der Vorlage (unsichtbar) als „Nicht für den Kunden bestimmt“ markiert sind, weglassen
async function docxToPdf(xml, z, rels, opt = {}) {
  const L = await pdfLib(),
    pdf = await L.PDFDocument.create(),
    F = await pdf.embedFont(L.StandardFonts.Helvetica),
    FB = await pdf.embedFont(L.StandardFonts.HelveticaBold);
  pdf.setTitle(folderName());
  pdf.setProducer('Formular-Assistent');
  pdf.setCreator('Formular-Assistent');
  const relMap = {};
  for (const r of rels.getElementsByTagName('Relationship')) relMap[r.getAttribute('Id')] = r.getAttribute('Target');
  const cache = {};
  const img = async rid => {
    if (rid in cache) return cache[rid];
    const t = relMap[rid];
    const f = t && z.file(t.startsWith('/') ? t.slice(1) : 'word/' + t.replace(/^\.\//, ''));
    let o = null;
    if (f) {
      const b = await f.async('uint8array');
      try {
        o = b[0] === 0xff && b[1] === 0xd8 ? await pdf.embedJpg(b) : b[0] === 0x89 && b[1] === 0x50 ? await pdf.embedPng(b) : null;
      } catch (e) {}
    }
    return (cache[rid] = o);
  };
  const PW = 595.28,
    PH_ = 841.89,
    M = docMode(xml) === 'wartung' ? 56 : 50,
    CW = PW - 2 * M;
  let page, y;
  const newPage = () => {
    page = pdf.addPage([PW, PH_]);
    y = PH_ - M;
  };
  newPage();
  const wart = docMode(xml) === 'wartung',
    body = kid(xml.documentElement, 'body') || xml.documentElement,
    tab1 = kids(body, 'tbl')[0],
    ber = !wart && isForm(S.job.kind) && !!tab1 && all(tab1, 'tbl').length > 0;
  let mxTop = false,
    blanks = 0,
    h1 = 0,
    h2 = 0,
    pend = false,
    tabNo = 0,
    toc = null;
  const heads = [];
  const van = rp => {
      const v = kid(rp, 'vanish');
      return !!v && !/^(0|false)$/.test(wv(v) || '');
    },
    intern = new Set();
  if (opt.kunde) {
    let k = [];
    const zu = () => {
      if (
        k.some(
          e =>
            all(e, 'r').some(r => van(kid(r, 'rPr'))) &&
            /nicht für den kunden|not (intended|meant) for (the )?customer/i.test(
              all(e, 't')
                .map(t => t.textContent)
                .join('')
            )
        )
      )
        k.forEach(e => intern.add(e));
      k = [];
    };
    for (const e of body.children) {
      if (isHead(e)) zu();
      if (k.length || isHead(e)) k.push(e);
    }
    zu();
  }
  let berT = '',
    fuss = '',
    vers = '';
  if (ber)
    for (const n of Object.keys(z.files))
      if (/^word\/(header|footer)\d+\.xml$/.test(n)) {
        const P = [...IMSWache.xml(await z.file(n).async('string'), 'application/xml').getElementsByTagNameNS(W, 'p')].map(p =>
          tidy(
            all(p, 't')
              .map(t => t.textContent)
              .join('')
          )
        );
        for (const t of P) {
          if (/header/.test(n) && /bericht|report/i.test(t) && !/vorlage/i.test(t)) berT = t;
          if (/footer/.test(n) && /^[^\d]*(bericht|report)/i.test(t)) {
            fuss = t.replace(/Vers\..*$/, '').trim();
            const m = /Vers\.:\s*[\d.]*\d/.exec(P.join(' '));
            if (m) vers = m[0];
          }
        }
      }
  // Kästchen als echte Linien zeichnen
  const box = (x, yy, s, on) => {
    page.drawRectangle({ x, y: yy, width: s, height: s, borderColor: L.rgb(0, 0, 0), borderWidth: 0.7 });
    if (on)
      for (const [a, b] of [
        [
          [0, 0],
          [s, s]
        ],
        [
          [0, s],
          [s, 0]
        ]
      ])
        page.drawLine({
          start: { x: x + a[0] + 1.4 * (a[0] ? -1 : 1), y: yy + a[1] + 1.4 * (a[1] ? -1 : 1) },
          end: { x: x + b[0] + 1.4 * (b[0] ? -1 : 1), y: yy + b[1] + 1.4 * (b[1] ? -1 : 1) },
          thickness: 1.2,
          color: L.rgb(0, 0, 0)
        });
  };
  let coverDone = false;
  const docTitle = S.lang === 'en' ? 'Maintenance Checklist' : 'Wartungscheckliste';
  // Logos aus der Vorlage: das mit Schriftzug (411 × 160) für die Titelseite, das breite für die Kopfzeile
  const logo = async big => {
    let best = null;
    for (const n of Object.keys(z.files))
      if (/^word\/media\/image\d+\.jpe?g$/i.test(n))
        try {
          const b = await pdf.embedJpg(await z.file(n).async('uint8array')),
            r = b.width / b.height;
          if (!best || (big ? r < best.r : r > best.r)) best = { b, r };
        } catch (e) {}
    return best && best.b;
  };
  const HD = S.lang === 'en' ? ['OK', 'Not OK', 'Corrected', 'Not done', 'Not available'] : OPT5,
    BX = i => M + CW - 88 + i * 18;
  // Spaltenköpfe stehen wie im Original rechts neben der Überschrift
  const mxHead = () => {
    y = Math.min(y, PH_ - M - 62);
    HD.forEach((t, i) => page.drawText(pdfSafe(t), { x: BX(i) + 8.5, y: y + 3, size: 8, font: F, rotate: L.degrees(90) }));
    mxTop = true;
  };
  const mxLab = {};
  {
    let q = null;
    for (const c of kid(xml.documentElement, 'body').children) {
      const t = c.localName === 'p' ? txtOf(c) : '';
      if (cb5(c)) {
        if (q && q.t && !isHead(q.p)) {
          (mxLab.skip = mxLab.skip || new Set()).add(q.p);
          (mxLab.pre = mxLab.pre || new Map()).set(c, q.t);
        }
        q = null;
      } else q = t && !brk(c) && !/^(bemerkung|remark)/i.test(t) ? { p: c, t } : null;
    }
  }
  function mxRow(p, cb) {
    const lab = pdfSafe(tidy(((mxLab.pre && mxLab.pre.get(p)) || '') + ' ' + txtOf(p).replace(/[☐☒]/g, ' '))),
      need = mxTop ? 16 : 32;
    if (y - need < M) {
      newPage();
      mxTop = false;
    }
    if (!mxTop) mxHead();
    let z = 9.5;
    while (z > 6 && F.widthOfTextAtSize(lab, z) > CW - 100) z -= 0.25;
    page.drawText(lab, { x: M, y: y - 11, size: z, font: F });
    cb.forEach((s, i) => box(BX(i), y - 12.5, 9.5, /☒/.test(txtOf(s))));
    page.drawLine({ start: { x: M, y: y - 15.5 }, end: { x: M + CW, y: y - 15.5 }, thickness: 0.3, color: L.rgb(0.8, 0.8, 0.8) });
    y -= 16;
  }
  const atomsOf = p => {
    const out = [],
      st = { code: false };
    const walk = el => {
      for (const n of el.children) {
        if (n.namespaceURI !== W) continue;
        const ln = n.localName;
        if (ln === 'r') run(n);
        else if (ln === 'sdt') {
          const c = kid(n, 'sdtContent');
          if (c) walk(c);
        } else if (['hyperlink', 'smartTag', 'ins', 'fldSimple', 'customXml'].includes(ln)) walk(n);
      }
    };
    const run = r => {
      const rp = kid(r, 'rPr'),
        bt = kid(rp, 'b'),
        bold = !!bt && !/^(0|false)$/.test(wv(bt) || ''),
        sz = (+wv(kid(rp, 'sz')) || 0) / 2;
      if (van(rp) && !st.code && !r.getElementsByTagNameNS(W, 'fldChar').length) return;
      for (const c of r.children) {
        const ln = c.localName;
        if (c.namespaceURI === W && ln === 'fldChar') {
          const ty = wa(c, 'fldCharType');
          if (ty === 'begin') {
            st.code = true;
            const cb = kid(kid(c, 'ffData'), 'checkBox');
            if (cb) {
              const ch = kid(cb, 'checked'),
                df = kid(cb, 'default');
              const on = ch ? !/^(0|false)$/.test(wv(ch) || '1') : !!df && !/^(0|false)$/.test(wv(df) || '0');
              out.push({ t: 'box', on });
            }
          } else st.code = false;
          continue;
        }
        if (st.code) continue;
        if (ln === 't') {
          for (const q of c.textContent.split(/([☐☒☑])/))
            if (q) out.push(/^[☐☒☑]$/.test(q) ? { t: 'box', on: q !== '☐' } : { t: 'x', s: q, bold, sz });
        } else if (ln === 'tab') out.push({ t: 'x', s: '    ', bold, sz });
        else if (ln === 'br' || ln === 'cr') out.push({ t: 'br' });
        else if (ln === 'drawing' || ln === 'AlternateContent') {
          const bl = c.getElementsByTagNameNS(NS.a, 'blip')[0],
            ex = c.getElementsByTagNameNS(NS.wp, 'extent')[0];
          if (bl)
            out.push({
              t: 'img',
              rid: bl.getAttributeNS(NS.r, 'embed'),
              w: (+ex?.getAttribute('cx') || 1270000) / 12700,
              h: (+ex?.getAttribute('cy') || 1270000) / 12700
            });
        }
      }
    };
    walk(p);
    if ((wart || ber) && isHead(p)) {
      const two = /2$/.test(wv(kid(kid(p, 'pPr'), 'pStyle')) || '');
      if (two) h2++;
      else {
        h1++;
        h2 = 0;
      }
      while (out[0] && out[0].t === 'br') out.shift();
      out.unshift({ t: 'x', s: (two ? h1 + '.' + h2 : h1) + '   ', bold: true, sz: 0 });
    }
    return out;
  };
  const pInfo = p => {
    const pp = kid(p, 'pPr'),
      st = wv(kid(pp, 'pStyle')) || '',
      jc = wv(kid(pp, 'jc')) || '';
    const head = /heading|berschrift|title|titel/i.test(st);
    return {
      head,
      size: head ? (/1|title|titel/i.test(st) ? 16 : 13) : 10,
      align: /center/.test(jc) ? 'c' : /right|end/.test(jc) ? 'r' : 'l'
    };
  };
  async function layout(atoms, width, info) {
    const lines = [];
    let cur = { items: [], w: 0, h: info.size * 1.35 };
    {
      const Z = k =>
        pdfSafe(atoms.map(a => (a.t === 'x' ? a.s : ' ')).join(''))
          .split(/\s+/)
          .some(w => FB.widthOfTextAtSize(w, k) > width);
      if (ber) while (info.size > 6 && !info.head && Z(info.size)) info = { ...info, size: info.size - 0.5 };
    }
    const push = () => {
      lines.push(cur);
      cur = { items: [], w: 0, h: info.size * 1.35 };
    };
    for (const a of atoms) {
      if (a.t === 'br') {
        push();
        continue;
      }
      if (a.t === 'box') {
        const w = info.size + 1;
        if (cur.w + w > width && cur.items.length) push();
        cur.items.push({ t: 'box', on: a.on, w });
        cur.w += w;
        continue;
      }
      if (a.t === 'img') {
        const im = await img(a.rid);
        let w = a.w,
          h = a.h;
        const s = Math.min(1, width / w, (PH_ - 2 * M) / h);
        w *= s;
        h *= s;
        if (cur.w + w > width && cur.items.length) push();
        cur.items.push(
          im ? { t: 'img', im, w, h } : { t: 'txt', s: '[Grafik]', f: F, size: info.size, w: F.widthOfTextAtSize('[Grafik]', info.size) }
        );
        cur.w += w;
        cur.h = Math.max(cur.h, h + 4);
        continue;
      }
      const f = a.bold || info.head ? FB : F,
        size = info.head ? info.size : a.sz ? Math.max(7, Math.min(22, a.sz)) : info.size;
      for (const tok of pdfSafe(a.s).split(/(\s+)/)) {
        if (!tok) continue;
        let w = f.widthOfTextAtSize(tok, size);
        if (cur.w + w > width && cur.items.length) {
          if (/^\s+$/.test(tok)) continue;
          push();
        }
        if (w > width) {
          let part = '';
          for (const ch of tok) {
            const pw = f.widthOfTextAtSize(part + ch, size);
            if (pw > width - cur.w && part) {
              cur.items.push({ t: 'txt', s: part, f, size, w: f.widthOfTextAtSize(part, size) });
              push();
              part = '';
            }
            part += ch;
          }
          w = f.widthOfTextAtSize(part, size);
          cur.items.push({ t: 'txt', s: part, f, size, w });
          cur.w += w;
          continue;
        }
        cur.items.push({ t: 'txt', s: tok, f, size, w });
        cur.w += w;
        cur.h = Math.max(cur.h, size * 1.35);
      }
    }
    if (cur.items.length || !lines.length) push();
    return lines;
  }
  const drawLines = (lines, x, width, align, top) => {
    let yy = top;
    for (const ln of lines) {
      let xx = x + (align === 'c' ? (width - ln.w) / 2 : align === 'r' ? width - ln.w : 0);
      for (const it of ln.items) {
        if (it.t === 'img') page.drawImage(it.im, { x: xx, y: yy - it.h - 2, width: it.w, height: it.h });
        else if (it.t === 'box') box(xx + 0.5, yy - ln.h + ln.h * 0.24, it.w - 2, it.on);
        else page.drawText(it.s, { x: xx, y: yy - ln.h + ln.h * 0.28, size: it.size, font: it.f, color: L.rgb(0, 0, 0) });
        xx += it.w;
      }
      yy -= ln.h;
    }
    return top - yy;
  };
  const merke = (p, t) => heads.push({ nr: h2 ? h1 + '.' + h2 : '' + h1, t, s: pdf.getPageCount() });
  async function para(p) {
    // Inhaltsverzeichnis: Platz lassen, am Ende mit den echten Seitenzahlen füllen
    if ((wart || ber) && /^(verzeichnis|toc)/i.test(wv(kid(kid(p, 'pPr'), 'pStyle')) || '')) {
      if (pend) {
        pend = false;
        newPage();
      }
      if (!toc) toc = { page, y, n: 0 };
      toc.n++;
      y -= 15;
      return;
    }
    if (ber) {
      const um =
          all(p, 'br').some(b => wa(b, 'type') === 'page') ||
          (!!kid(kid(p, 'pPr'), 'sectPr') && !/continuous/.test(wv(kid(kid(kid(p, 'pPr'), 'sectPr'), 'type')) || '')),
        at = atomsOf(p).filter(a => a.t !== 'br' || !um),
        voll = at.some(a => (a.t !== 'x' && a.t !== 'br') || (a.s && a.s.trim()));
      if (!tabNo) return;
      if (!voll) {
        if (um) pend = true;
        else if (!pend && y < PH_ - M - 1 && !van(kid(kid(p, 'pPr'), 'rPr')) && !all(p, 't').length && ++blanks < 3) y -= 12;
        return;
      }
      if (pend) {
        pend = false;
        if (y < PH_ - M - 1) newPage();
      }
      blanks = 0;
      const kopf = isHead(p);
      if (kopf) {
        let q = p.nextElementSibling,
          bild = false;
        for (let i = 0; q && i < 3 && !isHead(q); i++, q = q.nextElementSibling)
          if (q.getElementsByTagNameNS(NS.a, 'blip').length) bild = true;
        if (y < M + (bild ? 260 : 130)) newPage();
        else if (y < PH_ - M - 1) y -= 10;
      }
      const info = pInfo(p),
        lines = await layout(at, CW, info);
      if (kopf) {
        info.size = 14;
        merke(
          p,
          tidy(
            at
              .slice(1)
              .map(a => a.s || '')
              .join('')
          )
        );
      }
      for (const ln of lines) {
        if (y - ln.h < M) newPage();
        drawLines([ln], M, CW, info.align, y);
        y -= ln.h;
      }
      y -= kopf ? 8 : 4;
      if (um) pend = true;
      return;
    }
    if (!wart && txtOf(p) && !atomsOf(p).some(a => a.t !== 'x' || a.s.trim())) return;
    if (wart) {
      const cb = cb5(p);
      if (cb) return mxRow(p, cb);
      if (mxLab.skip && mxLab.skip.has(p)) return;
      if (/^(bemerkung|remark)/i.test(txtOf(p)) && y < M + 60) newPage();
      if (all(p, 'br').some(b => wa(b, 'type') === 'page') || kid(kid(p, 'pPr'), 'sectPr')) {
        mxTop = false;
        if (y < PH_ - M - 1) newPage();
        if (!txtOf(p) && !hasPic(p)) return;
      }
      if (!txtOf(p) && !hasPic(p) && !p.getElementsByTagNameNS(NS.a, 'blip').length) {
        if (++blanks > 3 || y > PH_ - M - 1) return;
      } else blanks = 0;
      if (isHead(p)) {
        mxTop = false;
        let q = p.nextElementSibling,
          pic = false;
        for (let i = 0; q && i < 3 && !isHead(q); i++, q = q.nextElementSibling)
          if (q.getElementsByTagNameNS(NS.a, 'blip').length) pic = true;
        if (y < M + (pic ? 260 : 130)) newPage();
        else if (y < PH_ - M - 1) y -= 14;
      }
    }
    const kopf = wart && isHead(p),
      at0 = atomsOf(p);
    if (kopf)
      merke(
        p,
        tidy(
          at0
            .slice(1)
            .map(a => a.s || '')
            .join('')
        )
      );
    const info = pInfo(p),
      lines = await layout(at0, CW, info);
    for (const ln of lines) {
      if (y - ln.h < M) newPage();
      drawLines([ln], M, CW, info.align, y);
      y -= ln.h;
    }
    y -= info.head ? 6 : 4;
  }
  const cellBlocks = tc => {
    const ps = [];
    const walk = el => {
      for (const n of el.children) {
        if (n.namespaceURI !== W) continue;
        if (n.localName === 'p') ps.push(n);
        else if (n.localName === 'tbl') all(n, 'p').forEach(x => ps.push(x));
        else if (n.localName === 'sdt') {
          const c = kid(n, 'sdtContent');
          if (c) walk(c);
        }
      }
    };
    walk(tc);
    return ps;
  };
  const zellTxt = e =>
      tidy(
        cellBlocks(e)
          .flatMap(p => [...atomsOf(p).map(a => (a.t === 'x' ? a.s : ' ')), ' '])
          .join('')
      ),
    zeilen = e =>
      all(e, 'p')
        .map(p =>
          tidy(
            atomsOf(p)
              .map(a => (a.t === 'x' ? a.s : a.t === 'br' ? ' ' : ''))
              .join('')
          )
        )
        .filter(Boolean);
  // Deckblatt und Herstellerseite des Berichts wie in der Vorlage
  async function deck(t) {
    const b = await logo(true),
      g = L.rgb(0.82, 0.82, 0.82);
    if (b) {
      const w = 130,
        h = (w * b.height) / b.width;
      page.drawImage(b, { x: PW - M - w, y: PH_ - M - h + 10, width: w, height: h });
    }
    page.drawRectangle({ x: M, y: PH_ - M - 60, width: 102, height: 5, color: L.rgb(0, 0.33, 0.6) });
    page.drawRectangle({ x: M + 106, y: PH_ - M - 60, width: CW - 106, height: 5, color: L.rgb(0.95, 0.58, 0.08) });
    page.drawRectangle({ x: M, y: 90, width: 102, height: PH_ - M - 156, color: g });
    const x = M + 124,
      w = CW - 124,
      FI = await pdf.embedFont(L.StandardFonts.HelveticaOblique),
      inn = all(t, 'tbl')[0],
      T = all(t, 'p')
        .filter(p => !inn.contains(p))
        .map(p =>
          tidy(
            atomsOf(p)
              .map(a => a.s || '')
              .join('')
          )
        )
        .filter(Boolean)
        .join(' ');
    let yy = PH_ - 250,
      l = '';
    const put = () => {
      page.drawText(l, { x, y: yy, size: 24, font: FI });
      yy -= 29;
    };
    for (const wd of pdfSafe(T).split(' ')) {
      if (l && FI.widthOfTextAtSize(l + ' ' + wd, 24) > w) {
        put();
        l = wd;
      } else l = l ? l + ' ' + wd : wd;
    }
    if (l) put();
    yy -= 40;
    for (const tr of all(inn, 'tr')) {
      const C = kidsTc(tr).map(zellTxt),
        leer = !C.some(Boolean),
        h = leer ? 11 : 19;
      page.drawRectangle({
        x,
        y: yy - h,
        width: w,
        height: h,
        borderColor: L.rgb(0, 0, 0),
        borderWidth: 0.6,
        ...(leer ? { color: g } : {})
      });
      if (!leer) {
        page.drawLine({ start: { x: x + w * 0.38, y: yy }, end: { x: x + w * 0.38, y: yy - h }, thickness: 0.6 });
        page.drawText(pdfSafe(C[0]), { x: x + 5, y: yy - 13, size: 10.5, font: F });
        const v = pdfSafe(C.slice(1).join(' ').trim());
        let k = 10.5;
        while (k > 6 && F.widthOfTextAtSize(v, k) > w * 0.62 - 10) k -= 0.25;
        page.drawText(v, { x: x + w * 0.38 + 5, y: yy - 13, size: k, font: F });
      }
      yy -= h;
    }
    y = M;
    pend = true;
  }
  const kidsTc = tr => {
    const o = [];
    (function q(e) {
      for (const n of e.children) {
        if (n.localName === 'tc') o.push(n);
        else if (n.localName === 'sdt') {
          const c = kid(n, 'sdtContent');
          if (c) q(c);
        }
      }
    })(tr);
    return o;
  };
  function herst(t) {
    page.drawRectangle({ x: M, y: 90, width: 102, height: 330, color: L.rgb(0.91, 0.91, 0.91) });
    const A = zeilen(t);
    let yy = 335;
    for (const [i, a] of A.entries()) {
      const cr = /^\(c\)|©/.test(a),
        k = cr ? 7 : i ? 9 : 12;
      if (cr) yy = Math.min(yy, 130);
      let l = '';
      const put = () => {
        page.drawText(l, { x: M + 124, y: yy, size: k, font: i || cr ? F : FB });
        yy -= k * 1.35;
      };
      for (const wd of pdfSafe(a).split(' ')) {
        if (l && F.widthOfTextAtSize(l + ' ' + wd, k) > CW - 124) {
          put();
          l = wd;
        } else l = l ? l + ' ' + wd : wd;
      }
      if (l) put();
      if (!i) yy -= 5;
    }
    y = M;
    pend = true;
  }
  async function table(t) {
    if (ber) {
      tabNo++;
      if (tabNo === 1) return deck(t);
      if (pend) {
        pend = false;
        if (y < PH_ - M - 1) newPage();
      }
      blanks = 0;
      if (tabNo === 2 && zeilen(t).some(a => /^\(c\)|©/.test(a))) return herst(t);
    }
    if (wart && !coverDone) {
      coverDone = true;
      const b = await logo(true);
      if (b) {
        const w = 130,
          h = (w * b.height) / b.width;
        page.drawImage(b, { x: PW - M - w, y: PH_ - M - h, width: w, height: h });
      }
      page.drawRectangle({ x: M, y: PH_ - M - 70, width: 110, height: 4, color: L.rgb(0, 0.33, 0.6) });
      page.drawRectangle({ x: M + 114, y: PH_ - M - 70, width: CW - 114, height: 4, color: L.rgb(0.95, 0.58, 0.08) });
      page.drawText(pdfSafe(docTitle), { x: M + 114, y: PH_ - 240, size: 26, font: FB });
      let yy = PH_ - 290;
      for (const p of S.points.filter(p => p.lay === 'l')) {
        const v = pdfSafe(A(p.id).text.trim());
        if (!v) continue;
        page.drawText(pdfSafe(p.label), { x: M + 114, y: yy, size: 9, font: F, color: L.rgb(0.35, 0.35, 0.35) });
        let z = 12;
        while (z > 7 && F.widthOfTextAtSize(v, z) > CW - 114) z -= 0.5;
        page.drawText(v, { x: M + 114, y: yy - 15, size: z, font: F });
        yy -= 38;
      }
      newPage();
      return;
    }
    const grid = kids(kid(t, 'tblGrid'), 'gridCol').map(g => +wa(g, 'w') || 1000);
    const tot = grid.reduce((a, b) => a + b, 0) || 1;
    const cw = grid.map(g => (g / tot) * CW);
    const rows = [];
    const collectRows = el => {
      for (const n of el.children) {
        if (n.namespaceURI !== W) continue;
        if (n.localName === 'tr') rows.push(n);
        else if (n.localName === 'sdt') {
          const c = kid(n, 'sdtContent');
          if (c) collectRows(c);
        }
      }
    };
    collectRows(t);
    for (const tr of rows) {
      const cells = [];
      const collect = el => {
        for (const n of el.children) {
          if (n.namespaceURI !== W) continue;
          if (n.localName === 'tc') cells.push(n);
          else if (n.localName === 'sdt') {
            const c = kid(n, 'sdtContent');
            if (c) collect(c);
          }
        }
      };
      collect(tr);
      let gi = 0;
      const lay = [];
      for (const tc of cells) {
        const span = +wv(kid(kid(tc, 'tcPr'), 'gridSpan')) || 1;
        const w = cw.slice(gi, gi + span).reduce((a, b) => a + b, 0) || CW / cells.length;
        const x = M + cw.slice(0, gi).reduce((a, b) => a + b, 0);
        gi += span;
        const blocks = [];
        for (const p of cellBlocks(tc)) {
          const info = pInfo(p);
          info.size = Math.min(info.size, 9);
          blocks.push({ info, lines: await layout(atomsOf(p), w - 8, info) });
        }
        lay.push({ x, w, blocks, h: blocks.reduce((a, b) => a + b.lines.reduce((s, l) => s + l.h, 0), 0) + 6 });
      }
      const un = ber && sigOk() && sigZ(t),
        rh = Math.max(un ? 70 : 14, ...lay.map(c => c.h));
      if (y - rh < M && y < PH_ - M - 1) newPage();
      if (wart && rows.length === 2 && tr === rows[1])
        for (const c of lay) page.drawLine({ start: { x: c.x + 20, y }, end: { x: c.x + c.w - 20, y }, thickness: 0.6 });
      for (const c of lay) {
        if (!wart)
          page.drawRectangle({
            x: c.x,
            y: y - rh,
            width: c.w,
            height: rh,
            borderColor: ber ? L.rgb(0, 0, 0) : L.rgb(0.55, 0.55, 0.55),
            borderWidth: 0.5
          });
        let top = y - 3;
        for (const b of c.blocks) top -= drawLines(b.lines, c.x + 4, c.w - 8, b.info.align, top);
      }
      if (un) {
        const g = S.sig.sig,
          X = [],
          Y = [];
        for (const l of g.s)
          for (let i = 0; i < l.length; i += 2) {
            X.push(l[i]);
            Y.push(l[i + 1]);
          }
        const x0 = Math.min(...X),
          y0 = Math.min(...Y),
          gw = Math.max(...X) - x0 || 1,
          gh = Math.max(...Y) - y0 || 1,
          c = lay[1],
          k = Math.min((c.w - 12) / gw, 34 / gh);
        for (const l of g.s)
          for (let i = 0; i + 3 < l.length; i += 2)
            page.drawLine({
              start: { x: c.x + 6 + (l[i] - x0) * k, y: y - rh + 4 + (gh - l[i + 1] + y0) * k },
              end: { x: c.x + 6 + (l[i + 2] - x0) * k, y: y - rh + 4 + (gh - l[i + 3] + y0) * k },
              thickness: 0.9,
              color: L.rgb(0.06, 0.14, 0.23)
            });
      }
      y -= rh;
    }
    y -= 8;
  }
  // Bilder: zwei nebeneinander, ein einzelnes etwas größer
  const nurBild = p => {
    if (p.localName !== 'p' || isHead(p) || !p.getElementsByTagNameNS(NS.a, 'blip').length || all(p, 't').some(t => t.textContent.trim()))
      return null;
    const a = atomsOf(p).filter(x => x.t === 'img');
    return a.length ? a : null;
  };
  async function bilder(A) {
    if (pend) {
      pend = false;
      if (y < PH_ - M - 1) newPage();
    }
    blanks = 0;
    const B = [];
    for (const a of A) {
      const im = await img(a.rid);
      if (im) B.push({ im, r: a.w / a.h || 1 });
    }
    for (let i = 0; i < B.length; i += 2) {
      const Z = B.slice(i, i + 2),
        bw = B.length === 1 ? CW * 0.66 : (CW - 10) / 2,
        mh = B.length === 1 ? 290 : 230,
        G = Z.map(b => {
          const w = Math.min(bw, mh * b.r);
          return [b.im, w, w / b.r];
        }),
        h = Math.max(...G.map(g => g[2]));
      if (y - h < M) {
        newPage();
        mxTop = false;
      }
      G.forEach((g, k) => page.drawImage(g[0], { x: M + k * (bw + 10), y: y - g[2], width: g[1], height: g[2] }));
      y -= h + 10;
    }
  }
  async function blocks(el) {
    const K = [...el.children];
    for (let i = 0; i < K.length; i++) {
      const n = K[i];
      if (n.namespaceURI !== W || intern.has(n)) continue;
      if ((wart || ber) && tabNo + wart) {
        const A = [];
        let j = i;
        for (; j < K.length; j++) {
          const q = nurBild(K[j]);
          if (!q) break;
          A.push(...q);
        }
        if (A.length) {
          await bilder(A);
          i = j - 1;
          continue;
        }
      }
      const ln = n.localName;
      if (ln === 'p') await para(n);
      else if (ln === 'tbl') await table(n);
      else if (ln === 'sdt') {
        const c = kid(n, 'sdtContent');
        if (c) await blocks(c);
      }
    }
  }
  await blocks(body);
  if (toc) {
    let yy = toc.y - 11;
    const d = heads.length > toc.n ? (15 * toc.n) / heads.length : 15;
    for (const h of heads) {
      const f = h.nr.includes('.') ? F : FB,
        t = pdfSafe(h.t),
        n = '' + h.s,
        w = f.widthOfTextAtSize(n, 10);
      toc.page.drawText(h.nr, { x: M, y: yy, size: 10, font: f });
      toc.page.drawText(t, { x: M + 36, y: yy, size: 10, font: f });
      const a = M + 42 + f.widthOfTextAtSize(t, 10),
        e = M + CW - w - 5;
      if (e > a)
        toc.page.drawText('.'.repeat(Math.floor((e - a) / F.widthOfTextAtSize('.', 10))), {
          x: a,
          y: yy,
          size: 10,
          font: F,
          color: L.rgb(0.55, 0.55, 0.55)
        });
      toc.page.drawText(n, { x: M + CW - w, y: yy, size: 10, font: f });
      yy -= d;
    }
  }
  if (ber) {
    const b = await logo(false),
      pp = pdf.getPages(),
      g = L.rgb(0.6, 0.6, 0.6),
      T = pdfSafe(berT || 'IMS'),
      V = pdfSafe([vers, fassFuss()].filter(Boolean).join('  ·  '));
    pp.forEach((p, i) => {
      if (!i) return;
      if (b) p.drawImage(b, { x: PW - M - 42, y: PH_ - 41, width: 42, height: (42 * b.height) / b.width });
      p.drawText(T, { x: (PW - F.widthOfTextAtSize(T, 8)) / 2, y: PH_ - 38, size: 8, font: F });
      p.drawLine({ start: { x: M, y: PH_ - 45 }, end: { x: PW - M, y: PH_ - 45 }, thickness: 0.5, color: g });
      const n = i + 1 + '/' + pp.length;
      p.drawLine({ start: { x: M, y: 38 }, end: { x: PW - M, y: 38 }, thickness: 0.5, color: g });
      p.drawText(pdfSafe(fuss), { x: M, y: 28, size: 7.5, font: F });
      p.drawText(V, { x: (PW - F.widthOfTextAtSize(V, 7.5)) / 2, y: 28, size: 7.5, font: F });
      p.drawText(n, { x: PW - M - F.widthOfTextAtSize(n, 7.5), y: 28, size: 7.5, font: F });
    });
  }
  if (wart) {
    let ver = '';
    for (const n of Object.keys(z.files))
      if (!ver && /^word\/footer\d+\.xml$/.test(n)) {
        const m = /Vers\.:\s*[\d.]+/.exec((await z.file(n).async('string')).replace(/<[^>]+>/g, ''));
        if (m) ver = m[0];
      }
    ver = pdfSafe([ver, fassFuss()].filter(Boolean).join('  ·  '));
    const b = await logo(false),
      pp = pdf.getPages(),
      g = L.rgb(0.6, 0.6, 0.6);
    pp.forEach((p, i) => {
      if (!i) return;
      if (b) p.drawImage(b, { x: M, y: PH_ - 41, width: 42, height: (42 * b.height) / b.width });
      p.drawText(docTitle, { x: (PW - F.widthOfTextAtSize(docTitle, 8)) / 2, y: PH_ - 38, size: 8, font: F });
      p.drawLine({ start: { x: M, y: PH_ - 45 }, end: { x: PW - M, y: PH_ - 45 }, thickness: 0.5, color: g });
      const n = i + 1 + '/' + pp.length;
      p.drawLine({ start: { x: M, y: 38 }, end: { x: PW - M, y: 38 }, thickness: 0.5, color: g });
      p.drawText(n, { x: M, y: 28, size: 7.5, font: F });
      p.drawText(ver, { x: (PW - F.widthOfTextAtSize(ver, 7.5)) / 2, y: 28, size: 7.5, font: F });
    });
  }
  return pdf.save();
}

// Fassung für die Fußzeile der PDF. Im Word-Dokument bleibt die Fußzeile der Firma unverändert
const fassFuss = () => {
  const t = trip(),
    d = t && t.docs.find(x => x.id === S.did);
  return d ? (S.lang === 'en' ? 'Issue ' : 'Fassung ') + fassNr(d) : '';
};
// ---------- Ordner / ZIP erzeugen ----------
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function anchorSave(name, blob) {
  const u = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = u;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 30000);
}
function download(name, blob) {
  return downloadAll([[TX(name), blob]]);
}
// Eine oder mehrere Dateien speichern. Am iPhone gemeinsam über „Teilen“; nimmt iOS sie nicht zusammen an, nacheinander.
function downloadAll(list, teilen) {
  let fs = null;
  try {
    fs = list.map(([n, b]) => new File([b], n, { type: b.type || 'application/octet-stream' }));
  } catch (e) {}
  const can = f => {
    try {
      return !!(navigator.canShare && navigator.canShare({ files: f }));
    } catch (e) {
      return false;
    }
  };
  if ((isIOS || teilen) && fs) {
    if (!isIOS && !can(fs)) {
      list.forEach(([n, b], i) => setTimeout(() => anchorSave(n, b), i * 600));
      return;
    }
    if (can(fs)) {
      showSave([fs]);
      return;
    }
    if (fs.length > 1) {
      showSave(fs.map(f => [f]));
      return;
    }
  }
  list.forEach(([n, b], i) => setTimeout(() => anchorSave(n, b), i * 600));
}
function showSave(steps) {
  const bar = $('saveBar'),
    fs = steps[0],
    next = () => {
      if (steps.length > 1) showSave(steps.slice(1));
      else bar.hidden = true;
    };
  bar.hidden = false;
  $('saveName').textContent =
    (fs.length > 1 ? fs.map(f => f.name.split('.').pop().toUpperCase()).join(' und ') : fs[0].name) +
    (steps.length > 1 ? ' (danach noch ' + (steps.length - 1) + ')' : '');
  const plain = () => {
    fs.forEach((f, i) => setTimeout(() => anchorSave(f.name, f), i * 600));
    next();
  };
  $('saveGo').onclick = async () => {
    if (!navigator.canShare || !navigator.canShare({ files: fs })) {
      plain();
      return;
    }
    try {
      await navigator.share({ files: fs });
      next();
    } catch (e) {
      if (e.name !== 'AbortError') plain();
    }
  };
  $('saveX').onclick = () => {
    bar.hidden = true;
  };
}
const extOf = n => (n.match(/\.[^.]+$/) || [''])[0];
const csvOf = rows =>
  te.encode(
    '\uFEFF' + rows.map(r => r.map(c => (/[;"\n]/.test(c) ? '"' + String(c).replace(/"/g, '""') + '"' : c)).join(';')).join('\r\n')
  );
async function plan() {
  const { blob, z, xml, rels } = await buildDocx();
  if (histOn) await histSave(blob);
  const n = folderName();
  const files = [],
    fehl = [];
  const used = {};
  const uniq = (dir, name) => {
    name = safeName(name.replace(/\.[^.]+$/, '')) + extOf(name).toLowerCase();
    let k = dir + '/' + name.toLowerCase(),
      i = 2,
      b = name;
    while (used[k]) {
      name = b.replace(/(\.[^.]*)?$/, ' (' + i++ + ')$1');
      k = dir + '/' + name.toLowerCase();
    }
    used[k] = 1;
    return name;
  };
  files.push({ dir: dirs().word, name: n + '.docx', data: blob });
  $('outMsg').textContent = 'Erzeuge PDF-Kopie …';
  files.push({
    dir: '',
    name: n + '.pdf',
    data: new Blob([S.job.kind === 'bereit' ? await bereitPdf() : await docxToPdf(xml, z, rels)], { type: 'application/pdf' })
  });
  const D = dirs();
  for (const [i, p] of S.points.entries())
    for (const f of S.ans[p.id]?.files || []) {
      const dir = p.type === 'mess' ? D.mess : D.pic;
      if (f.kind === 'img') {
        const b = await getB('f:' + f.id);
        if (b) files.push({ dir, name: uniq(dir, pad(i + 1) + ' ' + f.name.replace(/\.[^.]+$/, '') + '.jpg'), data: b });
        else fehl.push({ n: f.name, w: p.label, pid: p.id });
      } else {
        const o = await getB('o:' + f.id);
        const vn = MW && MW.vorher && MW.vorher(f.id) ? TX('vor Abgleich') + ' ' : '';
        if (o) files.push({ dir: D.mess, name: uniq(D.mess, vn + f.name), data: o });
        else {
          const rows = await getJ('f:' + f.id);
          if (rows) files.push({ dir: D.mess, name: uniq(D.mess, f.name.replace(/\.[^.]+$/, '') + '.csv'), data: csvOf(rows) });
          else fehl.push({ n: f.name, w: p.label, pid: p.id });
        }
      }
    }
  if (MW && PL && files.some(f => f.dir === D.mess))
    try {
      for (const q of await MW.fuerOrdner()) files.push({ dir: D.mess, name: uniq(D.mess, q.name), data: q.data });
    } catch (e) {
      fehl.push({ n: TX('Messwerttabelle'), w: fehlerText(e) });
    }
  const dl = S.job.kind === 'bereit' ? [] : [D.pic, D.mess];
  if (S.job.kind === 'ibn') {
    dl.push(D.fa, D.ec);
    for (const [key, dir] of [
      ['fa', D.fa],
      ['ec', D.ec]
    ])
      for (const f of S.extra[key]) {
        const b = await getB('x:' + f.id);
        if (b) files.push({ dir, name: uniq(dir, f.name), data: b });
        else fehl.push({ n: f.name, w: dir });
      }
  }
  if (ZT)
    for (const f of await ZT.files()) {
      const dir = D.zeit;
      if (!dl.includes(dir)) dl.push(dir);
      files.push({ dir, name: f.name, data: f.data });
    }
  // Leere Ordner werden nicht angelegt, in der Inhaltsliste steht dafür „keine“
  return { n, dirs: dl.filter(d => files.some(f => f.dir === d)), files, fehl };
}
// Fehlt eine Datei, erfährt es der Benutzer vor dem Speichern und entscheidet selbst. true = trotzdem speichern
async function fehltFrage(L) {
  if (!L.length) return true;
  const v = await ask(
    L.length === 1 ? 'Eine Datei fehlt' : L.length + ' Dateien fehlen',
    `<p>Diese Dateien ließen sich nicht lesen oder nicht erstellen. Ohne sie ist der Ordner unvollständig.</p><ul class="lö">${L.slice(0, 12)
      .map(x => `<li><b>${esc(x.n)}</b><br><span class="mut">${esc(x.w)}</span></li>`)
      .join('')}${L.length > 12 ? `<li>und ${L.length - 12} weitere</li>` : ''}</ul>`,
    [
      ['x', 'Nicht speichern', 'pri'],
      ['neu', 'Noch einmal versuchen'],
      ['ok', 'Unvollständig speichern']
    ]
  );
  return v === 'ok' ? true : v === 'neu' ? 'neu' : false;
}
async function writeZip({ n, dirs, files }) {
  zipTime();
  const zz = new JSZip();
  const root = zz.folder(n);
  for (const d of dirs) root.folder(d);
  for (const f of files) (f.dir ? root.folder(f.dir) : root).file(f.name, f.data);
  download(n + '.zip', await zz.generateAsync({ type: 'blob', compression: 'DEFLATE' }));
  return n + '.zip';
}
// Kompletter Auftrag: bei einem Dokument wie bisher, bei mehreren je Dokument ein Unterordner, dazu der Reisekosten-Ordner
async function planTrip(say, nur) {
  const T0 = trip(),
    t = nur ? { ...T0, docs: T0.docs.filter(d => nur.includes(d.id)) } : T0,
    parts = [],
    used = new Set();
  for (const [i, d] of t.docs.entries()) {
    if (t.docs.length > 1) say('Erzeuge Dokument ' + (i + 1) + ' von ' + t.docs.length + ' …');
    const p = await withDoc(d.id, () => (S.points.length ? plan() : null));
    if (p) parts.push(p);
  }
  if (!parts.length) throw new IMSFehler('Es ist noch kein Dokument geladen.');
  const fehl = parts.flatMap(p => p.fehl || []);
  let out = parts[0];
  if (t.docs.length > 1) {
    out = { n: tripName(t), dirs: [], files: [] };
    for (const p of parts) {
      let n = p.n,
        i = 2;
      while (used.has(n.toLowerCase())) n = p.n + ' ' + i++;
      used.add(n.toLowerCase());
      for (const d of p.dirs) out.dirs.push(n + '/' + d);
      for (const f of p.files) out.files.push({ ...f, name: !f.dir ? n + extOf(f.name) : f.name, dir: n + (f.dir ? '/' + f.dir : '') });
    }
  }
  // Scheitert ein Teil, steht er als fehlend in der Liste. Der Rest des Ordners entsteht trotzdem
  const teil = async (n, f) => {
    try {
      await f();
    } catch (e) {
      if (!KEY) throw e;
      fehl.push({ n: TX(n), w: fehlerText(e) });
    }
  };
  await teil('Standort', async () => {
    const da = new Set();
    for (const id of tripEins(t)) {
      const f = await koordDatei(id);
      if (f && !da.has(f.name)) {
        da.add(f.name);
        out.files.push(f);
      }
    }
  });
  if (RK && RK.started(t)) {
    say('Erzeuge Reisekosten …');
    await teil('Reisekosten', async () => {
    const R = await RK.files(T0, nur ? tripEins(t) : null);
    for (const f of R) out.files.push({ ...f, dir: TX('Reisekosten') + (f.dir ? '/' + f.dir : '') });
    if (R.length) out.dirs.push(TX('Reisekosten'));
    });
  }
  if (TE && T0.etd && T0.etd.length)
    await teil('Ersatzteile', async () => {
    for (const f of await TE.dateien(T0)) out.files.push({ ...f, dir: TX('Ersatzteile') });
    out.dirs.push(TX('Ersatzteile'));
    });
  out.fehl = fehl;
  out.files.push(await inhalt(out.n, out.files, t.docs.length === 1 ? fassNr(t.docs[0]) : 0));
  return out;
}
// ZIP kennt keine Zeitzone: Ortszeit eintragen, sonst zeigt das iPhone eine Stunde zu wenig
const zipTime = () => {
  const d = new Date();
  JSZip.defaults.date = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
};
const canGo = () => (viele(trip()) ? freiL(trip()).length > 0 : freiEins(trip()));
$('okChk').onchange = async e => {
  const t = trip();
  if (e.target.checked) {
    syncDoc();
    e.target.checked = false;
    if (!(await freiFrage()) || !KEY || trip() !== t) return;
    $('okChk').checked = true;
  }
  if (viele(t)) {
    syncDoc();
    for (const d of t.docs) d.ok = $('okChk').checked ? d.h || (d.h = '0') : '';
    saveW();
  } else if (t && t.docs[0]) {
    syncDoc();
    const d = t.docs[0];
    d.fr = $('okChk').checked ? d.h || (d.h = '0') : '';
    t.fz = d.fr ? aussen(t) : '';
    saveW();
  }
  renderOut();
  if ($('okChk').checked) {
    const o = missing().filter(x => x[3] === 'r').length;
    merkLog('frei', tripName(t) + (o ? ' (' + o + ' offen)' : ''), t.id);
    abAuto();
  }
};
$('outDocs').onchange = async e => {
  const i = e.target.dataset.fr,
    an = e.target.checked,
    t = trip(),
    d = i && t.docs.find(x => x.id === i);
  if (!d) return;
  syncDoc();
  if (an) {
    e.target.checked = false;
    if (!(await freiFrage(d.id)) || !KEY || trip() !== t) return;
  }
  d.ok = an ? d.h || (d.h = '0') : '';
  saveW();
  renderOut();
  if (an) {
    merkLog('frei', docNm(d), t.id);
    abAuto();
  }
};
$('bTeil').onclick = () => {
  syncDoc();
  const L = freiL(trip());
  if (!L.length) {
    renderOut();
    return;
  }
  return speichern(L.map(d => d.id));
};
$('bMake').onclick = () => speichern(null);
async function speichern(nur, zip) {
  const msg = $('outMsg');
  if (!S.job.kind) {
    msg.textContent = 'Bitte zuerst wählen: IBN oder Serviceauftrag.';
    askJob();
    return;
  }
  msg.textContent = '';
  // Hat sich seit dem Haken etwas geändert, gilt die Freigabe nicht mehr
  syncDoc();
  if (!canGo() || (!nur && viele(trip()) && freiL(trip()).length < trip().docs.length)) {
    renderOut();
    msg.textContent = 'Seit der Freigabe wurde etwas geändert. Prüfe es und gib neu frei.';
    return;
  }
  if (ordAn() && !zip) await ordRecht();
  if (!(await checkSave(nur)) || !KEY) return;
  if (ordAn() && !zip) {
    const t = trip();
    syncDoc();
    await ablegen(t, nur || t.docs.map(d => d.id), false);
    return;
  }
  $('bMake').disabled = $('bTeil').disabled = true;
  msg.textContent = 'Erzeuge Word-Datei …';
  try {
    flushMeta();
    await saveQ;
    histOn = true;
    let pl;
    try {
      pl = await planTrip(t => (msg.textContent = t), nur);
    } finally {
      histOn = false;
    }
    const wie = await fehltFrage(pl.fehl);
    if (!KEY) return;
    if (wie !== true) {
      msg.textContent = 'Nicht gespeichert.';
      $('bTeil').disabled = false;
      renderOut();
      return wie === 'neu' ? speichern(nur, zip) : undefined;
    }
    msg.textContent = 'Packe ZIP-Datei …';
    const w = await writeZip(pl),
      t = trip();
    if (t) {
      if (!nur) {
        t.saved = Date.now();
        t.sz = aussen(t, true);
      }
      for (const d of t.docs) if (!nur || nur.includes(d.id)) fasse(d);
      fertigSperren(t, nur);
      datMerk(pl);
      merkLog('sp', w, t.id);
    }
    msg.textContent =
      'Gespeichert: ' +
      w +
      (nur && RK && RK.started(t) && !pl.dirs.includes('Reisekosten') ? '. Die Reisekosten kommen mit dem gesamten Projekt.' : '');
  } catch (e) {
    msg.textContent = 'Fehler: ' + fehlerText(e);
  }
  $('bTeil').disabled = false;
  renderOut();
}
$('bDoc').onclick = async () => {
  const msg = $('outMsg');
  $('bDoc').disabled = true;
  msg.textContent = 'Erzeuge Word-Datei …';
  try {
    await saveQ;
    const { blob } = await buildDocx();
    const name = folderName() + '.docx';
    download(name, blob);
    msg.textContent = 'Gespeichert: ' + name;
  } catch (e) {
    msg.textContent = 'Fehler: ' + fehlerText(e);
  }
  renderOut();
};
$('bNew').onclick = () => newTrip();
