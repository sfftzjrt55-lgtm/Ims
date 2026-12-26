/* Service Tool 2.19 – Mängel: Widersprüche finden, mit dem letzten Besuch vergleichen, Dringlichkeit und Frist, Fotopaare mit Bildunterschrift, gesperrte Berichte, Werksmodus, Fachwörter. */
const nz = t =>
    String(t || '')
      .toLowerCase()
      .replace(/[^a-z0-9äöüß]+/g, ''),
  EN = () => S.lang === 'en';
// ---------- Widersprüche: Dinge, die in einem Bericht nicht zusammenpassen ----------
// Liefert [Text, Punkt, Zeile, 'r' rot | 'y' gelb]
function wider() {
  const L = [],
    add = (t, p, r, s) => L.push([t, p ? p.id : '', r == null ? -1 : r, s || 'y']);
  if (!S.points.length || S.job.kind === 'bereit') return L;
  const P = S.points.filter(p => !isDel(p)),
    tx = q => (q && S.ans[q.id] && S.ans[q.id].text) || '';
  let off = 0,
    erst = null,
    bemT = '';
  for (const p of P) {
    if (p.lay !== 'm' || p.virt) continue;
    const N = (S.ans[p.id] || {}).nio || {},
      v = (S.ans[p.id] || {}).vals || [],
      q = nioB(p),
      T = tx(q),
      leer = [];
    p.rows.forEach((r, i) => {
      const m = marks(v[i]);
      if (!m.length) return;
      const t = ((N[i] || {}).t || '').trim(),
        da =
          t ||
          T.split('\n').some(l => l.startsWith(r + ':') && l.length > r.length + 2) ||
          (m.includes(1) && /\S/.test(T) && !T.includes(': ') && p.rows.filter((_, j) => marks(v[j]).includes(1)).length === 1);
      if (m.includes(1) && !m.includes(2)) {
        off++;
        erst = erst || [p, i];
        if (!da) add(p.label + ', ' + r + ': nicht in Ordnung, aber ohne Bemerkung', p, i, 'r');
      } else if (m.includes(2) && !da && !T.trim()) add(p.label + ', ' + r + ': behoben, aber nicht beschrieben, was gemacht wurde', p, i);
      else if (m.includes(3) && !T.trim()) leer.push(i);
    });
    if (leer.length)
      add(
        p.label +
          ': ' +
          (leer.length === 1 ? p.rows[leer[0]] + ' nicht bearbeitet' : leer.length + ' Zeilen nicht bearbeitet') +
          ', aber ohne Grund',
        p,
        leer[0]
      );
  }
  const o = nioO(),
    oT = tx(o).trim();
  if (off && /^(-\s*)?(keine?|none|nichts|no open points|-)\.?$/i.test(oT))
    add(
      'Offene Punkte: Dort steht „' + oT + '“, aber ' + (off === 1 ? 'ein Mangel ist' : off + ' Mängel sind') + ' nicht behoben',
      o,
      null,
      'r'
    );
  for (const p of P)
    if (p.type === 'pick' && /abgeschlossen|completed|finished/i.test(p.label + ' ' + (p.ctx || ''))) {
      const c = (S.ans[p.id] || {}).check,
        w = (p.opts && p.opts[c] && p.opts[c].label) || '';
      if (/^(ja|yes)\b/i.test(w) && off)
        add('„Arbeiten abgeschlossen: Ja“, aber ' + (off === 1 ? 'ein Mangel ist' : off + ' Mängel sind') + ' noch offen', p, null);
      if (/^(nein|no)\b/i.test(w) && o && !oT) add('„Arbeiten abgeschlossen: Nein“, aber es ist kein offener Punkt eingetragen', o, null);
    }
  const mw = S.mw || {};
  if (mw.u && mw.u.u === 'aus')
    for (const p of P) {
      if (p.type === 'check' || p.type === 'pick' || p.lay === 'm') continue;
      const t = tx(p).replace(mw.txt || '\u0000', ''),
        z = t
          .split(/[\n.]/)
          .find(
            l =>
              /(messwert|messung|genauigkeit|kalibrier|toleran|accura|calibrat|readings)/i.test(l) &&
              /(in ordnung|i\.\s?o\b|innerhalb|in der toleranz|bestanden|passt|within|passed|\bok\b)/i.test(l) &&
              !/(nicht|außerhalb|not |outside)/i.test(l)
          );
      if (z) {
        add('Im Text steht „' + z.trim().slice(0, 70) + '“, die Messwerte liegen aber außerhalb der Toleranz', p, null, 'r');
        break;
      }
    }
  for (const p of P) if (p.lay === 'n' || p.type === 'text' || p.type === 'img') bemT += '\n' + tx(p);
  {
    const t = trip(),
      m = /\b(ausgetauscht|getauscht|ersetzt|erneuert|replaced|exchanged)\b/i.exec(bemT);
    if (m && t && !(t.et || []).length && !P.some(p => p.lay === 'g' && /artikel|article|ersatzteil|spare/i.test(p.label) && isDone(p)))
      add('Im Text steht „' + m[1] + '“, bei den Ersatzteilen ist aber nichts eingetragen', null, null);
  }
  const jz = Date.now();
  for (const p of P)
    if (dKind(p) === 'd') {
      const t = tx(p),
        m = /^(\d\d)\.(\d\d)\.(\d{4})$/.exec(t.trim());
      if (m) {
        const d = (new Date(+m[3], m[2] - 1, +m[1]) - jz) / 864e5;
        if (d > 90 || d < -400) add(p.label + ': ' + t.trim() + ' liegt weit weg von heute', p, null);
      }
    }
  return L;
}
// Ergebnis am Dokument merken, damit der Abschluss es auch für die anderen Dokumente kennt
function widerSync(d) {
  const w = wider().slice(0, 24),
    f = fristSammeln(),
    a = JSON.stringify([w, f]),
    b = JSON.stringify([d.wi || [], d.mg || []]);
  if (a === b) return false;
  if (w.length) d.wi = w;
  else delete d.wi;
  if (f.length) d.mg = f;
  else delete d.mg;
  return true;
}
function widerListe() {
  syncDoc();
  const d = docIdx(),
    L = (d && d.wi) || [];
  full(
    'Passt das zusammen?',
    L.length
      ? `<p class="mut">Diese Angaben widersprechen sich oder sind unvollständig. Tippe auf einen Punkt, um ihn zu öffnen.</p><div class="dl">${L.map((x, i) => `<button class="${x[3]}" data-g="${i}"><span>${esc(x[0])}</span></button>`).join('')}</div>`
      : '<p>Keine Widersprüche gefunden.</p>',
    [['Schließen', 'pri', () => closeFull()]]
  );
  $('fuIn').onclick = e => {
    const b = e.target.closest('[data-g]');
    if (!b) return;
    const x = L[+b.dataset.g];
    closeFull();
    x[1] ? widerZu('wi:' + x[1] + ':' + x[2]) : view('out');
  };
}
function widerZu(k) {
  const [, id, r] = k.split(':'),
    j = S.points.findIndex(p => p.id === id);
  if (j < 0) {
    view('out');
    return;
  }
  if (+r >= 0) {
    mR = +r;
    keepRow = true;
    nioAn = marks(vals(S.points[j])[+r]).includes(1) ? id + '|' + r : '';
  }
  go(j);
}

// ---------- Vergleich mit dem letzten Besuch ----------
let altM = null,
  altMl = '';
async function mLade() {
  if (!S.did || S.job.kind === 'bereit' || !S.points.some(p => p.lay === 'm' && !p.virt)) {
    altM = null;
    return;
  }
  const key = [S.did, altKey(), altD && altD.did === S.did ? altD.name + altD.grp.length : ''].join('|');
  if ((altM && altM.key === key) || altMl === key) return;
  altMl = key;
  const did = S.did;
  try {
    const o = await altLoad(),
      h = o.grp.length ? { grp: o.grp, d: o.d } : await altHist();
    if (!KEY || did !== S.did) return;
    const R = new Map(),
      gr = ((h && h.grp) || []).filter(g => /^(nio|nb|behoben|bem)$/.test(g.art));
    for (const p of S.points)
      if (p.lay === 'm' && !p.virt) {
        const s = nz(p.label),
          im = x => {
            const q = nz(x.s);
            return q && (q === s || q.endsWith(s) || s.endsWith(q));
          };
        p.rows.forEach((r, i) => {
          const z = nz(r);
          for (const g of gr)
            if (g.art !== 'bem')
              for (const x of g.p) {
                const t = nz(x.t);
                if (im(x) && (t === z || t.endsWith(z))) {
                  const b = gr
                    .filter(q => q.art === 'bem')
                    .flatMap(q => q.p)
                    .find(q => im(q) && nz(q.t).startsWith(z) && q.t.includes(':'));
                  R.set(p.id + '|' + i, { art: g.art, bem: b ? b.t.slice(b.t.indexOf(':') + 1).trim() : '' });
                }
              }
        });
      }
    altM = { key, R, d: (h && h.d) || '', da: !!(h && h.grp) };
    if (cur() && cur().lay === 'm' && R.size) renderMx();
    renderMvg();
  } catch (e) {
  } finally {
    altMl = '';
  }
}
const altRow = (p, i) => (altM && altM.R.get(p.id + '|' + i)) || null,
  ALTW = { nio: ['nicht i.O.', 'not OK'], nb: ['nicht gemacht', 'not done'], behoben: ['behoben', 'fixed'] };
// Stand einer Zeile jetzt gegen damals
function mStand(p, i) {
  const a = altRow(p, i),
    m = marks(((S.ans[p.id] || {}).vals || [])[i]),
    o = (m.includes(1) && !m.includes(2)) || m.includes(3),
    war = a && a.art !== 'behoben';
  if (!m.length) return war ? 'offen?' : '';
  if (m.includes(1) || (m.includes(3) && war)) return o ? (war ? 'weiter' : 'neu') : war ? 'gut' : 'neugut';
  return war ? 'gut' : '';
}
function mListe() {
  const G = { weiter: [], neu: [], 'offen?': [], gut: [] };
  if (!altM) return G;
  for (const p of S.points)
    if (p.lay === 'm' && !p.virt && !isDel(p))
      p.rows.forEach((r, i) => {
        const s = mStand(p, i);
        if (G[s]) G[s].push({ p, i, r, a: altRow(p, i), t: (((S.ans[p.id] || {}).nio || {})[i] || {}).t || '' });
      });
  return G;
}
const altTag = (p, i) => {
  const a = altRow(p, i);
  if (!a) return '';
  const s = mStand(p, i);
  return `<i class="tag alt ${s === 'gut' ? 'ok' : s === 'weiter' ? 'no' : ''}">${altM.d ? esc(altM.d) : 'Letztes Mal'}: ${ALTW[a.art][0]}${a.bem ? ' – ' + esc(a.bem.slice(0, 90)) : ''}${s === 'gut' ? ' → jetzt erledigt' : s === 'weiter' ? ' → weiter offen' : ''}</i>`;
};
function mKopf(p) {
  if (!altM || !altM.R.size) return '';
  const n = p.rows.filter((_, i) => altRow(p, i)).length;
  return n
    ? `<p class="mvk"><span>${n === 1 ? '1 Zeile war' : n + ' Zeilen waren'} beim letzten Besuch auffällig.</span><button class="sm" data-mvg="1">Vergleich</button></p>`
    : '';
}
function mVergl() {
  const G = mListe(),
    T = {
      weiter: ['Weiter offen', 'no'],
      neu: ['Neu', 'no'],
      'offen?': ['Noch nicht geprüft', ''],
      gut: ['Seit dem letzten Besuch erledigt', 'ok']
    },
    h = Object.entries(T)
      .map(([k, [t, c]]) =>
        G[k].length
          ? `<h3 class="mvt ${c}">${t} (${G[k].length})</h3><ul class="etl">${G[k].map(x => `<li><button data-g="${esc(x.p.id)}:${x.i}"><b>${esc(x.r)}</b><small>${esc([x.p.label, x.a && x.a.bem && 'damals: ' + x.a.bem, x.t && 'jetzt: ' + x.t].filter(Boolean).join(' · '))}</small></button></li>`).join('')}</ul>`
          : ''
      )
      .join('');
  full(
    'Mängel im Vergleich',
    `<p class="mut">${altM && altM.da ? 'Letzter Besuch' + (altM.d ? ' am ' + esc(altM.d) : '') + ' gegen heute.' : 'Von dieser Anlage ist noch kein früherer Stand gespeichert. Lade den letzten Bericht unter „Letztes Mal auswerten“.'}</p>${h || (altM && altM.da ? '<p>Damals war nichts auffällig, und jetzt ist auch nichts eingetragen.</p>' : '')}`,
    [['Schließen', 'pri', () => closeFull()]]
  );
  $('fuIn').onclick = e => {
    const b = e.target.closest('[data-g]');
    if (b) {
      closeFull();
      widerZu('wi:' + b.dataset.g);
    }
  };
}
function renderMvg() {
  const b = $('mvgB');
  if (b) b.hidden = !(altM && altM.R.size) && !mListe().neu.length;
}

// ---------- Dringlichkeit und Frist ----------
const DR = [null, ['Sofort', 'urgent', 'dringend'], ['Bald', 'soon', 'bald'], ['Beobachten', 'monitor', 'beobachten']],
  drTxt = x => {
    const L = [];
    if (x && x.dr) L.push(EN() ? DR[x.dr][1] : DR[x.dr][2]);
    if (x && x.fr) L.push((EN() ? 'by ' : 'bis ') + isoDe(x.fr));
    return L.length ? ' [' + L.join(', ') + ']' : '';
  };
const drForm = x =>
  `<span class="lbl">Wie dringend?</span><div class="seg drs" role="group" aria-label="Dringlichkeit">${[1, 2, 3].map(k => `<button data-dr="${k}" aria-pressed="${x.dr === k}">${DR[k][0]}</button>`).join('')}</div><label for="nioF">Erledigen bis (optional)</label><input id="nioF" type="date" value="${esc(x.fr || '')}">`;
function fristSammeln() {
  const L = [];
  for (const p of S.points) {
    if (p.lay !== 'm' || p.virt || isDel(p)) continue;
    const N = (S.ans[p.id] || {}).nio || {},
      v = (S.ans[p.id] || {}).vals || [];
    for (const i in N) {
      const x = N[i],
        m = marks(v[i]);
      if (m.includes(1) && !m.includes(2) && (x.fr || x.dr === 1))
        L.push({
          k: p.id + '|' + i,
          t: p.rows[i],
          c: p.label,
          b: (x.t || '').trim().slice(0, 120),
          ...(x.fr ? { fr: x.fr } : {}),
          ...(x.dr ? { dr: x.dr } : {})
        });
    }
  }
  return L;
}
// Alle Mängel mit Frist, ältere Einsätze derselben Anlage zählen nur bis zum nächsten Bericht
function fristen() {
  const L = [],
    neu = {};
  if (!W_) return L;
  for (const t of W_.list)
    for (const d of t.docs) {
      const e = d.eid && ZT.ein(d.eid),
        x = e ? ZT.src(e) : null,
        k = (x ? akKey(x) : t.id) + '|' + (d.kind === 'wartung' ? 'w' : 'b'),
        z = t.id === W_.act ? 9e15 : t.saved || 0;
      if (d.tpl && (d.d || 0) > 0 && (!neu[k] || neu[k][0] < z)) neu[k] = [z, d.id];
      for (const f of d.mg || [])
        if (!(d.fo || {})[f.k])
          L.push({
            t,
            d,
            f,
            k,
            wo: x ? [x.firma, x.anlage && 'Anlage ' + x.anlage].filter(Boolean).join(', ') : t.name || '',
            tg: f.fr ? Math.round((new Date(f.fr + 'T00:00') - new Date(new Date().toDateString())) / 864e5) : null
          });
    }
  return L.filter(x => !neu[x.k] || neu[x.k][1] === x.d.id).sort(
    (a, b) => (a.tg == null ? 9999 : a.tg) - (b.tg == null ? 9999 : b.tg) || (a.f.dr || 9) - (b.f.dr || 9)
  );
}
const frTxt = n =>
  n == null
    ? 'ohne Frist'
    : n < 0
      ? 'seit ' + -n + (n === -1 ? ' Tag' : ' Tagen') + ' überfällig'
      : n === 0
        ? 'heute fällig'
        : n === 1
          ? 'morgen fällig'
          : 'fällig in ' + n + ' Tagen';
let frL = [],
  frAlle = false;
function renderFr() {
  const b = $('mgCard');
  if (!b) return;
  frL = fristen();
  b.hidden = !frL.length;
  if (!frL.length) {
    b.innerHTML = '';
    return;
  }
  const n = frAlle ? frL.length : 4;
  b.innerHTML = `<h2>Offene Mängel nach Frist</h2><ul class="etl">${frL
    .slice(0, n)
    .map(
      (x, i) =>
        `<li><button data-i="${i}"><b>${esc(x.f.t)}</b><small>${esc([x.wo, x.f.b || x.f.c].filter(Boolean).join(' · '))}</small><small class="fr ${x.tg != null && x.tg <= 0 ? 'no' : x.tg != null && x.tg < 8 ? 'ba' : ''}">${esc([x.f.dr === 1 ? 'sofort' : '', x.f.fr ? isoDe(x.f.fr) + ', ' + frTxt(x.tg) : x.f.dr === 1 ? '' : 'ohne Frist'].filter(Boolean).join(', '))}</small></button><button class="sm" data-ok="${i}" aria-label="${esc(x.f.t)} erledigt">Erledigt</button></li>`
    )
    .join('')}</ul>${frL.length > n ? `<button class="ghost sm" data-alle="1">Alle ${frL.length} zeigen</button>` : ''}`;
}

// ---------- Fotos: Vorher/Nachher als festes Paar, Bildunterschrift ----------
const VN = { v: ['Vorher', 'Before'], n: ['Nachher', 'After'] },
  vnW = f => (f.vn ? VN[f.vn][EN() ? 1 : 0] : '');
// Zusammengehörige Bilder: gleiche Paarnummer, oder Vorher/Nachher derselben Zeile der Checkliste
function paare(F) {
  const o = [],
    weg = new Set();
  F.forEach((f, i) => {
    if (weg.has(i)) return;
    if (f.kind === 'img' && f.vn) {
      const j = F.findIndex(
        (g, k) =>
          k !== i && !weg.has(k) && g.kind === 'img' && g.vn && g.vn !== f.vn && (f.pa ? g.pa === f.pa : !g.pa && f.nr && g.nr === f.nr)
      );
      if (j >= 0) {
        weg.add(j);
        o.push(f.vn === 'v' ? [f, F[j]] : [F[j], f]);
        return;
      }
    }
    o.push([f]);
  });
  return o;
}
function capVor(p, f) {
  const L = [],
    add = t => {
      t = String(t || '')
        .replace(/\s+/g, ' ')
        .trim();
      if (t && !L.includes(t)) L.push(t);
    },
    [pid, i] = (f.nr || '').split('|'),
    q = pid && S.points.find(x => x.id === pid),
    r = q && q.rows && q.rows[i],
    x = (q && ((S.ans[pid] || {}).nio || {})[i]) || {},
    e = EN();
  if (r) {
    if (x.t) add(r + ': ' + x.t.split('\n')[0]);
    add(q.label + ', ' + r);
    if (f.vn)
      add(r + (e ? (f.vn === 'v' ? ', before repair' : ', after repair') : f.vn === 'v' ? ', vor der Reparatur' : ', nach der Reparatur'));
  }
  const l = p.label
    .replace(/^\d+(\.\d+)*\s*/, '')
    .replace(/\s*[–-]\s*(bilder|pictures|fotos|photos|bemerkungen|remarks).*$/i, '')
    .replace(/^(bilder|pictures|bild|picture|bemerkungen|remarks)\s*[:–-]?\s*/i, '');
  if (l) add(l + (f.vn ? (e ? (f.vn === 'v' ? ', before' : ', after') : f.vn === 'v' ? ', vorher' : ', nachher') : ''));
  if (p.chap && p.chap !== p.label) add(p.chap);
  const tx = (S.ans[p.id] || {}).text || '';
  for (const z of tx.split('\n')) if (z.trim().length > 5 && z.length < 90) add(z);
  const en = S.eid && ZT.ein(S.eid),
    s = en && ZT.src(en);
  if (s && s.anlage) add((e ? 'System ' : 'Anlage ') + s.anlage + (s.typ ? ', ' + s.typ : ''));
  for (const a of Object.values(S.ans)) for (const g of a.files || []) if (g.cap && g !== f) add(g.cap);
  return L.slice(0, 8);
}
function capForm(f, p) {
  const F = A(p.id).files,
    B = F.filter(g => g.kind === 'img' && g !== f),
    zu = paare(F).find(q => q.length === 2 && q.includes(f)),
    pt = zu && zu.find(g => g !== f);
  let vn = f.vn || '',
    pa = pt ? pt.id : '';
  const V = capVor(p, f);
  full(
    'Foto beschriften',
    `<label for="cpT">Bildunterschrift im Bericht</label><textarea id="cpT" rows="2" maxlength="200" placeholder="leer lassen = keine">${esc(f.cap || '')}</textarea>${V.length ? `<span class="lbl">Vorschläge</span><div class="chips cps">${V.map((t, i) => `<button class="sm" data-c="${i}">${esc(t)}</button>`).join('')}</div>` : ''}<h3>Vorher und Nachher</h3><div class="seg" role="group" aria-label="Vorher oder Nachher">${[
      ['', 'Einzelbild'],
      ['v', 'Vorher'],
      ['n', 'Nachher']
    ]
      .map(([k, t]) => `<button data-vn="${k}" aria-pressed="${vn === k}">${t}</button>`)
      .join('')}</div><div id="cpP"></div><p class="mut">Ein Paar steht im Bericht nebeneinander.</p>`,
    [
      ['Abbrechen', '', () => closeFull()],
      [
        'Übernehmen',
        'pri',
        () => {
          const c = $('cpT').value.replace(/\s+/g, ' ').trim();
          if (c) f.cap = c;
          else delete f.cap;
          for (const g of F)
            if (g !== f && f.pa && g.pa === f.pa) {
              delete g.pa;
              if (!g.nr) delete g.vn;
            }
          delete f.pa;
          if (vn) f.vn = vn;
          else delete f.vn;
          const g = vn && F.find(x => x.id === pa);
          if (g) {
            for (const x of F)
              if (x !== g && g.pa && x.pa === g.pa) {
                delete x.pa;
                if (!x.nr) delete x.vn;
              }
            g.vn = vn === 'v' ? 'n' : 'v';
            f.pa = g.pa = uid().slice(0, 8);
          }
          saveMeta();
          closeFull();
          renderStep();
          renderList();
          schedPrev();
        }
      ]
    ]
  );
  const mal = async () => {
    const q = $('cpP');
    if (!vn) {
      q.innerHTML = '';
      return;
    }
    const T = await Promise.all(B.map(g => fileURL(g)));
    if ($('cpP') !== q) return;
    q.innerHTML = B.length
      ? `<span class="lbl">Welches Foto ist das ${vn === 'v' ? 'Nachher' : 'Vorher'}-Bild?</span><div class="cpw">${B.map((g, i) => `<button data-pa="${esc(g.id)}" aria-pressed="${pa === g.id}" aria-label="${esc(g.cap || g.name)}"><img alt="" src="${esc(T[i])}"></button>`).join('')}</div>`
      : `<p class="mut">Füge das ${vn === 'v' ? 'Nachher' : 'Vorher'}-Foto beim selben Punkt hinzu, dann kannst du es hier zuordnen.</p>`;
  };
  mal();
  $('fuIn').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.c != null) $('cpT').value = V[+b.dataset.c];
    else if (b.dataset.vn != null) {
      vn = b.dataset.vn;
      for (const q of b.parentNode.children) q.setAttribute('aria-pressed', q === b);
      mal();
    } else if (b.dataset.pa) {
      pa = pa === b.dataset.pa ? '' : b.dataset.pa;
      mal();
    }
  };
}

// ---------- Gespeicherte Berichte sind gesperrt, bis man sie bewusst wieder öffnet ----------
const istZu = () => {
  const d = docIdx();
  return !!(d && d.zu);
};
function sperre(d, wann) {
  if (W_.nzu) return;
  d.zu = wann || today();
}
// Nach dem Speichern: vollständige Berichte sperren. Fehlt noch etwas Rotes, bleibt der Bericht offen
function fertigSperren(t, nur) {
  const off = new Set(
    missing()
      .filter(x => x[2] && x[3] === 'r')
      .map(x => x[2])
  );
  for (const d of t.docs) if (d.tpl && (!nur || nur.includes(d.id)) && !off.has(d.id) && (d.n || 0) <= (d.d || 0)) sperre(d);
  zuZeigen();
}
function zuZeigen() {
  const z = istZu(),
    b = $('zuBar');
  document.body.classList.toggle('gesp', z);
  for (const i of [
    'seg',
    'bMic',
    'ynBox',
    'pickBox',
    'gridBox',
    'mxBox',
    'datBox',
    'txtBox',
    'dtRow',
    'bIns',
    'bFoto',
    'fwBox',
    'docView',
    'chapList',
    'secJob',
    'mwP',
    'mwQ',
    'mwH',
    'mwO'
  ])
    if ($(i)) $(i).inert = z;
  for (const x of document.querySelectorAll('#fileBox label,#fileBox .x,#fileBox [data-cap],#fileBox [data-rq]')) x.inert = z;
  if (z && ((WH && WH.listening) || live())) stopRec();
  if (!b) return;
  b.hidden = !z;
  if (z) {
    const d = docIdx(),
      l = d.fs && d.fs[d.fs.length - 1];
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/></svg><span><b>Gespeichert und gesperrt</b><small>${l ? 'Fassung ' + l.v + ' vom ' + isoDe(l.at) : 'am ' + isoDe(d.zu)}. So ändert sich nichts aus Versehen.</small></span><button class="sm" data-zu="1">Bearbeiten</button>`;
  }
}
async function zuAuf() {
  const d = docIdx();
  if (!d || !d.zu) return true;
  const n = (d.fs && d.fs.length ? d.fs[d.fs.length - 1].v : 0) + 1,
    sg = S.sig && S.sig.h === stand();
  if (
    (await ask(
      'Bericht wieder bearbeiten?',
      `<p>Nach einer Änderung speicherst du ihn als <b>Fassung ${n}</b>. Die alten Dateien bleiben, wie sie sind.</p>${sg ? '<p class="note">Der Kunde hat diese Fassung unterschrieben. Nach einer Änderung muss er neu unterschreiben.</p>' : ''}`,
      [
        ['x', 'Gesperrt lassen', 'pri'],
        ['ok', 'Bearbeiten']
      ]
    )) !== 'ok' ||
    !KEY
  )
    return false;
  delete d.zu;
  merkLog('auf', docNm(d), trip().id);
  zuZeigen();
  renderAll();
  return true;
}

// ---------- Werksmodus: nur der aktuelle Prüfpunkt, sehr große Knöpfe ----------
function werk(an) {
  S.set.werk = !!an;
  document.body.classList.toggle('handschuh', !!an);
  saveMeta();
  if ($('sWerk')) $('sWerk').checked = !!an;
  if (cur()) renderStep();
}
const werkNav = p =>
  `<div class="wnav"><button data-wz="-1"${mR <= 0 ? ' disabled' : ''}>‹ Zeile davor</button><span>${mR + 1} von ${p.rows.length}</span><button data-wz="1"${mR >= p.rows.length - 1 ? ' disabled' : ''}>Zeile danach ›</button></div>`;

// ---------- Feste Fachwörter: deutsche Begriffe im englischen Bericht erkennen und ersetzen ----------
const FW = window.IMSBegriffe;
let fwT = 0;
function fachZeig() {
  clearTimeout(fwT);
  fwT = setTimeout(() => {
    const b = $('fwBox'),
      p = cur();
    if (!b) return;
    const t = p && EN() && (p.type === 'text' || p.lay === 'n') && !$('txtBox').hidden ? $('ans').value : '',
      L = t ? FW.finde(t, W_ && W_.fach) : [];
    b.hidden = !L.length;
    b.innerHTML = L.length
      ? `<span class="lbl">Deutsche Fachwörter im englischen Bericht</span><p>${L.slice(0, 8)
          .map(x => `${esc(x.von)} → <b lang="en">${esc(x.zu)}</b>`)
          .join('<br>')}</p><button class="sm" data-fw="1">${L.length === 1 ? 'Ersetzen' : 'Alle ersetzen'}</button>`
      : '';
  }, 250);
}
function fachErs() {
  const p = cur(),
    a = A(p.id),
    alt = a.text,
    r = FW.ersetze($('ans').value, W_.fach);
  if (!r.n) return;
  a.text = r.t;
  delete a.bad;
  $('ans').value = r.t;
  saveMeta();
  markAns();
  renderList();
  schedPrev();
  fachZeig();
  widerruf(r.n === 1 ? '1 Wort ersetzt' : r.n + ' Wörter ersetzt', () => {
    a.text = alt;
    saveMeta();
    renderStep();
    renderList();
  });
}
// ---------- Ereignisse ----------
$('zuBar').onclick = e => {
  if (e.target.closest('[data-zu]')) zuAuf();
};
$('bWerk').onclick = () => werk(!S.set.werk);
$('fwBox').onclick = e => {
  if (e.target.closest('[data-fw]')) fachErs();
};
$('ans').addEventListener('input', fachZeig);

// ---------- Satzvorschläge: nach jedem fertigen Satz eine fachliche Formulierung (satz.js), nur mit einem Tipp übernommen ----------
const SZ = window.IMSSatz,
  szNein = new Set();
let szT = 0,
  szV = null;
const szL = () => (S.lang === 'en' ? 'en' : 'de'),
  szAn = p =>
    !!p &&
    S.set.satz !== false &&
    (p.type === 'text' || p.lay === 'n' || p.type === 'img' || p.type === 'mess') &&
    !dKind(p) &&
    !p.cols &&
    !$('txtBox').hidden &&
    !istZu();
function szZeig(ms = 350, alles) {
  clearTimeout(szT);
  szT = setTimeout(() => {
    const b = $('saBox'),
      p = cur();
    if (!b) return;
    const ta = $('ans'),
      t = szAn(p) ? ta.value : '',
      v = t ? SZ.vorschlag(t, szL(), document.activeElement === ta ? ta.selectionStart || t.length : t.length, alles) : null;
    szV = v && !szNein.has(v.alt) ? { ...v, pid: p.id, did: S.did } : null;
    b.hidden = !szV;
    b.innerHTML = szV
      ? `<span class="lbl">${v.zus ? 'Zusammengefasst' : 'Fachlicher Vorschlag'}</span><p lang="${szL()}" data-nt="1">${esc(v.neu)}</p><div class="row"><button class="sm pri" data-sz="1">Übernehmen</button><button class="sm ghost" data-sz="0">Nein danke</button></div>`
      : '';
  }, ms);
}
function szNimm() {
  const v = szV,
    p = cur();
  if (!v || !p || v.pid !== p.id || v.did !== S.did) return;
  const ta = $('ans'),
    alt = ta.value;
  if (alt.slice(v.a, v.e) !== v.alt) return szZeig(0);
  const neu = alt.slice(0, v.a) + v.neu + alt.slice(v.e),
    did = S.did;
  szNein.add(v.neu);
  putAns(p, neu);
  ta.value = neu;
  const c = v.a + v.neu.length + (neu[v.a + v.neu.length] === ' ' ? 1 : 0);
  if (document.activeElement === ta) ta.setSelectionRange(c, c);
  saveMeta();
  markAns(true);
  renderList();
  schedPrev();
  fachZeig();
  szZeig(0);
  widerruf('Satz übernommen', () => {
    if (S.did !== did) return;
    szNein.add(v.alt);
    putAns(p, alt);
    saveMeta();
    if (cur() === p) renderStep();
    renderList();
  });
}
$('saBox').addEventListener('pointerdown', e => {
  if (e.target.closest('button')) e.preventDefault();
});
$('saBox').onclick = e => {
  const b = e.target.closest('[data-sz]');
  if (!b) return;
  if (b.dataset.sz === '1') return szNimm();
  if (szV) szNein.add(szV.alt);
  szZeig(0);
};
$('ans').addEventListener('input', e =>
  szZeig(/[.!?;]\s*$|\n$/.test($('ans').value.slice(0, $('ans').selectionStart)) ? 250 : 1600, !/[.!?;\n]\s*$/.test($('ans').value))
);
$('ans').addEventListener('blur', () => szZeig(150, true));
$('mgCard').onclick = async e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.alle) {
    frAlle = true;
    return renderFr();
  }
  const x = frL[+(b.dataset.i ?? b.dataset.ok)];
  if (!x) return;
  if (b.dataset.ok != null) {
    (x.d.fo = x.d.fo || {})[x.f.k] = today();
    saveW();
    renderFr();
    widerruf('Als erledigt markiert', () => {
      delete x.d.fo[x.f.k];
      saveW();
      renderFr();
    });
    return;
  }
  if (x.t.id !== W_.act) await openTrip(x.t.id);
  if (x.d.id !== S.did) await openDoc(x.d.id);
  view('fill');
  widerZu('wi:' + x.f.k.replace('|', ':'));
};
