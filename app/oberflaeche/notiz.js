/* Service Tool – Notizen mit Uhrzeit, Entwurf für „Durchgeführte Arbeiten“ und Checkliste nach Abweichung.
   In den Bericht kommt nur, was im Fenster gelesen und bestätigt wurde. */
const ntL = () => {
  const t = trip();
  return t ? (t.nt = t.nt || []) : [];
};
const ntTag = z => new Date(z).toLocaleDateString(IMSSprache.loc, { weekday: 'short', day: '2-digit', month: '2-digit' }),
  ntZeit = z => new Date(z).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }),
  ntIso = z => new Date(z).toLocaleDateString('sv-SE');
let ntHoert = false;
function ntAus() {
  if (!ntHoert) return;
  ntHoert = false;
  WH.stop(true);
}
function ntAuf() {
  if (!trip()) return;
  stopRec();
  full(
    'Was habe ich gerade gemacht?',
    `<textarea id="noT" rows="3" autocapitalize="sentences" spellcheck="true" lang="${IMSSprache.en ? 'en' : 'de'}" aria-label="Notiz" placeholder="Kurz sprechen oder schreiben, zum Beispiel: Filter an der Kühlung getauscht"></textarea>
    <div class="row"><button class="pri" id="noS" style="flex:2 1 150px">Notiz merken</button>${whOn() ? '<button id="noM" aria-pressed="false" style="flex:1 1 110px">Diktieren</button>' : ''}</div><p class="mut" id="noH" role="status">${whOn() ? '' : 'Diktieren geht mit der Mikrofontaste der Tastatur.'}</p><div id="noL"></div>`,
    [],
    ntAus
  );
  ntListe();
  $('fuIn').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'noS') return ntMerk();
    if (b.id === 'noM') return ntDikt(b);
    if (b.dataset.nox) {
      const L = ntL(),
        i = L.findIndex(x => x.id === b.dataset.nox),
        x = L[i];
      if (i < 0) return;
      L.splice(i, 1);
      saveW();
      ntListe();
      renderHeuteNt();
      widerruf('Notiz entfernt', () => {
        L.splice(i, 0, x);
        saveW();
        ntListe();
        renderHeuteNt();
      });
    }
  };
  $('fuIn').onchange = e => {
    const x = e.target.dataset.noe && ntL().find(q => q.id === e.target.dataset.noe);
    if (!x) return;
    if (e.target.value.trim()) x.x = e.target.value.trim();
    else e.target.value = x.x;
    saveW();
  };
  $('noT').focus({ preventScroll: true });
}
function ntDikt(b) {
  if (ntHoert) {
    ntAus();
    b.setAttribute('aria-pressed', 'false');
    b.textContent = 'Diktieren';
    return;
  }
  ntHoert = true;
  WH.start(whModel(), {
    text: t => {
      const a = $('noT');
      if (a) a.value = joinT(a.value.trim(), whClean(t));
    },
    state: (st, n, m) => {
      if (!$('noH')) return;
      $('noH').textContent = st === 'load' || st === 'error' ? m : st === 'listen' ? 'Ich höre zu.' : '';
      if (st === 'error') ntHoert = false;
      b.setAttribute('aria-pressed', String(ntHoert));
      b.textContent = ntHoert ? 'Stopp' : 'Diktieren';
    }
  });
}
function ntMerk() {
  const a = $('noT'),
    x = a.value.trim();
  if (!x) return a.focus();
  ntL().push({ id: uid(), t: Date.now(), x });
  a.value = '';
  saveW();
  ntListe();
  renderHeuteNt();
  haken('Notiz gemerkt');
  a.focus({ preventScroll: true });
}
function ntListe() {
  const L = [...ntL()].sort((a, b) => b.t - a.t);
  if (!$('noL')) return;
  let tg = '';
  $('noL').innerHTML = L.length
    ? L.map(x => {
        const k = ntTag(x.t),
          h = k === tg ? '' : `<h3 class="mvt">${esc(k)}</h3>`;
        tg = k;
        return (
          h +
          `<div class="noz"><b>${ntZeit(x.t)}</b><textarea rows="${Math.min(5, 1 + Math.floor(x.x.length / 38))}" data-noe="${esc(x.id)}" aria-label="Notiz" data-nt="1">${esc(x.x)}</textarea><button class="iconbtn" data-nox="${esc(x.id)}" aria-label="Notiz entfernen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`
        );
      }).join('') + '<p class="mut">Beim Punkt „Durchgeführte Arbeiten“ macht die App daraus einen Entwurf.</p>'
    : '<p class="mut">Noch keine Notiz. Jede Notiz bekommt die Uhrzeit dazu, der Bericht schreibt sich am Abend dann fast allein.</p>';
}
// Zeile unter der Stempeluhr
const ntKnopf = () => {
  const n = ntL().filter(x => ntIso(x.t) === ntIso(Date.now())).length;
  return `<button data-noz="1" id="noK">${n ? (n === 1 ? '1 Notiz heute' : n + ' Notizen heute') : 'Was habe ich gerade gemacht?'}</button>`;
};
function renderHeuteNt() {
  if ($('noK')) $('noK').outerHTML = ntKnopf();
}
// ---------- Entwurf für „Durchgeführte Arbeiten“ ----------
const ntAr = /durchgef(ü|ue)hrte?\s+(\S+\s+)?(arbeit|tätigk|leistung)|^arbeiten$|work (carried out|done|performed)|(performed|completed) work|activities performed/i,
  istAr = p => !!p && !p.virt && p.type === 'text' && !['g', 'm'].includes(p.lay) && !dKind(p) && !isDel(p) && ntAr.test(p.label);
async function ntEntwurf() {
  const en = S.lang === 'en',
    D = (a, b) => (en ? b : a),
    pkt = s => (/[.!?]$/.test(s) ? s : s + '.'),
    gr = s => s.charAt(0).toUpperCase() + s.slice(1),
    t = trip(),
    L = [],
    N = [...ntL()].sort((a, b) => a.t - b.t),
    tage = new Set(N.map(x => ntIso(x.t))).size;
  for (const x of N)
    L.push([
      'Notiz ' + ntTag(x.t) + ', ' + ntZeit(x.t),
      (tage > 1 ? new Date(x.t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) + ': ' : '') +
        pkt(gr(x.x.replace(/\s*\n\s*/g, ' ')))
    ]);
  const gp = [];
  for (const p of S.points) {
    if (p.lay !== 'm' || p.virt || isDel(p)) continue;
    const v = vals(p),
      I = A(p.id).nio || {};
    if (v.length && v.every(x => x != null) && !v.every(x => marks(x).some(m => m === 3 || m === 4))) gp.push(p.label);
    p.rows.forEach((r, i) => {
      if (!marks(v[i]).includes(2)) return;
      const q = ((I[i] || {}).t || '').trim().replace(/\s*\n\s*/g, ' ');
      L.push(['Checkliste, behoben', p.label + ', ' + r + ': ' + (q ? pkt(q) + ' ' : '') + D('Behoben.', 'Corrected.')]);
    });
  }
  if (gp.length) L.push(['Checkliste, vollständig geprüft', D('Geprüft: ', 'Checked: ') + gp.join(', ') + '.']);
  const E = ((t && t.et) || []).filter(x => x.s === 'v' && x.n && (!x.e || x.e === S.eid));
  if (E.length)
    L.push([
      'Eingebaute Ersatzteile',
      D('Eingebaut: ', 'Installed: ') +
        E.map(x => `${x.m || 1} x ${x.n}` + (x.nr || x.sn ? ' (' + [x.nr, x.sn && 'SN ' + x.sn].filter(Boolean).join(', ') + ')' : '')).join(', ') +
        '.'
    ]);
  const M = MW ? await MW.kurz().catch(() => []) : [];
  for (const m of M) {
    if (m.mx == null && m.mi == null) continue;
    const z = Math.abs(m.mi ?? m.mx).toLocaleString(en ? 'en-GB' : 'de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    L.push([
      'Messwerte',
      D('Messwerte geprüft', 'Measurements checked') +
        (m.n ? ' (' + m.n + ')' : '') +
        D(`: ${m.k} Messungen, größte mittlere Abweichung ${z} %, `, `: ${m.k} measurements, largest mean deviation ${z} %, `) +
        (m.aus ? D(m.aus + ' davon außerhalb der Toleranz.', m.aus + ' of them outside tolerance.') : D('innerhalb der Toleranz.', 'within tolerance.'))
    ]);
  }
  return L;
}
async function ntOeffne() {
  const p = cur(),
    did = S.did;
  if (!istAr(p) || istZu()) return;
  const alt = getAns(p),
    L = (await ntEntwurf()).filter(x => !alt.includes(x[1]));
  if (S.did !== did || cur() !== p) return;
  full(
    'Entwurf aus diesem Einsatz',
    L.length
      ? `<p class="mut">Lies jede Zeile. Haken weg heißt: kommt nicht in den Bericht. Den Text kannst du hier ändern.</p>${L.map((x, i) => `<div class="noe"><label class="chk"><input type="checkbox" data-ni="${i}" checked> <span>${esc(x[0])}</span></label><textarea data-nx="${i}" rows="${Math.min(6, 1 + Math.ceil(x[1].length / 44))}" lang="${S.lang === 'en' ? 'en' : 'de'}" aria-label="Text" data-nt="1">${esc(x[1])}</textarea></div>`).join('')}${S.lang === 'en' && ntL().length ? '<p class="note">Notizen stehen so da, wie du sie eingegeben hast. Der Bericht ist auf Englisch.</p>' : ''}`
      : '<p class="note">Noch nichts da. Der Entwurf entsteht aus deinen Notizen, behobenen Mängeln der Checkliste, eingebauten Ersatzteilen und Messwerten.</p>',
    L.length
      ? [
          ['Notiz ergänzen', 'ghost', () => ntAuf()],
          [
            'Gelesen, in den Bericht',
            'pri',
            () => {
              const T = L.map((_, i) => ($('fuIn').querySelector(`[data-ni="${i}"]`).checked ? $('fuIn').querySelector(`[data-nx="${i}"]`).value.trim() : '')).filter(Boolean);
              closeFull();
              if (!T.length || S.did !== did || istZu()) return;
              const v = getAns(p);
              setAns(p, [v.trim(), ...T].filter(Boolean).join('\n'));
              saveMeta();
              renderStep();
              renderList();
              widerruf(T.length === 1 ? '1 Zeile übernommen' : T.length + ' Zeilen übernommen', () => {
                if (S.did !== did) return;
                setAns(p, v);
                saveMeta();
                renderStep();
                renderList();
              });
            }
          ]
        ]
      : [['Notiz schreiben', 'pri', () => ntAuf()]]
  );
}
// ---------- Ansprechpartner vom letzten Besuch ----------
const KPF = ['kontakt', 'tel', 'mobil', 'email'];
function kpMerk() {
  const a = akCur(),
    K = a && ZT.kontakt();
  if (!K || !K.kontakt) return;
  const n = Object.fromEntries(KPF.map(k => [k, K[k] || (a.kp && a.kp.kontakt === K.kontakt && a.kp[k]) || '']));
  if (JSON.stringify(n) === JSON.stringify(a.kp || {})) return;
  a.kp = n;
  saveW();
}
const kpFuer = p => {
  const a = akCur(),
    k = a && a.kp && ZT.feldVon(p);
  return k && KPF.includes(k) && a.kp[k] && !getAns(p).trim() ? a.kp[k] : '';
};
function ntZeig() {
  const p = cur(),
    b = $('noB');
  if (!b) return;
  const z = !!p && !istZu(),
    k = z ? kpFuer(p) : '';
  b.hidden = !(k || (z && istAr(p)));
  b.innerHTML = b.hidden
    ? ''
    : k
      ? `<button data-nok="1">Wie beim letzten Besuch: <span data-nt="1">${esc(k)}</span></button>`
      : '<button data-noe="1">Entwurf aus diesem Einsatz</button>';
}
$('noB').onclick = e => {
  const b = e.target.closest('button'),
    p = cur();
  if (!b || !p || istZu()) return;
  if (b.dataset.noe) return ntOeffne();
  const a = akCur(),
    did = S.did,
    L = S.points.filter(q => kpFuer(q)).map(q => [q, kpFuer(q)]);
  if (!a) return;
  for (const [q, t] of L) putAns(q, t);
  saveMeta();
  renderStep();
  renderList();
  widerruf('Ansprechpartner übernommen', () => {
    if (S.did !== did) return;
    for (const [q] of L) putAns(q, '');
    saveMeta();
    renderStep();
    renderList();
  });
};
// ---------- Checkliste nach Abweichung: Baugruppe prüfen, nur Auffälliges antippen, Rest mit einer Bestätigung i.O. ----------
const abwP = () => S.points.filter(p => p.lay === 'm' && !p.virt && !isDel(p)),
  abwN = p => vals(p).filter(x => x == null).length;
let abwM = null;
function abwAuf() {
  if (istZu()) return;
  abwM = {};
  full('Nach Baugruppen prüfen', '<div id="abL"></div>', [], () => {
    abwM = null;
    renderStep();
    renderList();
  });
  abwZeig();
  $('fuIn').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    const p = S.points.find(q => q.id === (b.dataset.abp || b.dataset.abf));
    if (!p || istZu()) return;
    if (b.dataset.abp) {
      const k = p.id + '|' + b.dataset.abr;
      abwM[k] = { 0: 1, 1: 4, 4: 0 }[abwM[k] || 0];
      return abwZeig();
    }
    const a = A(p.id),
      alt = JSON.stringify([a.vals, a.nv]),
      did = S.did,
      M = { ...abwM };
    vals(p).forEach((x, i) => {
      if (x != null) return;
      mSet(p, i, abwM[p.id + '|' + i] || 0);
      delete abwM[p.id + '|' + i];
    });
    abwZeig();
    widerruf(p.label + ' geprüft', () => {
      if (S.did !== did) return;
      [a.vals, a.nv] = JSON.parse(alt);
      if (abwM) abwM = M;
      nioSync();
      saveMeta();
      if ($('abL')) abwZeig();
      else {
        renderStep();
        renderList();
      }
    });
  };
}
function abwZeig() {
  const P = abwP(),
    off = P.filter(abwN),
    b = [];
  for (const p of P)
    vals(p).forEach((x, i) => {
      if (marks(x).includes(1) && !((A(p.id).nio || {})[i] || {}).t) b.push([p, i]);
    });
  $('abL').innerHTML =
    `<p class="mut">Erst prüfen, dann bestätigen. Tippe an, was auffällt: einmal „n. I.O.“, zweimal „n. vorh.“. Alles andere wird i.O.</p>` +
    off
      .map(p => {
        const v = vals(p),
          n = v.filter((x, i) => x == null && abwM[p.id + '|' + i]).length,
          r = abwN(p) - n;
        return `<section class="abw"><h3><span data-nt="1">${esc(p.label)}</span> <small>${abwN(p)} offen</small></h3><div class="abc">${p.rows
          .map((q, i) => {
            const m = abwM[p.id + '|' + i] || 0;
            return v[i] != null
              ? ''
              : `<button data-abp="${esc(p.id)}" data-abr="${i}" class="${m === 1 ? 'no' : m === 4 ? 'nv' : ''}" aria-pressed="${!!m}"><span data-nt="1">${esc(q)}</span>${m ? `<small>${SHORT5[m]}</small>` : ''}</button>`;
          })
          .join('')}</div><button class="pri" data-abf="${esc(p.id)}">${n ? (r ? `Geprüft: ${n} auffällig, ${r} i.O.` : `Geprüft: ${n} auffällig`) : 'Geprüft: alles i.O.'}</button></section>`;
      })
      .join('') +
    (off.length ? '' : '<p class="ds ok">Alle Baugruppen sind geprüft.</p>');
  $('fuB').innerHTML = '';
  if (b.length) {
    const k = document.createElement('button');
    k.className = off.length ? '' : 'pri';
    k.id = 'abwB';
    k.textContent = b.length === 1 ? '1 Mangel beschreiben' : b.length + ' Mängel beschreiben';
    k.onclick = () => {
      const [p, i] = b[0];
      closeFull();
      setTimeout(() => {
        go(S.points.indexOf(p));
        mR = i;
        nioAn = p.id + '|' + i;
        renderStep();
      }, 30);
    };
    $('fuB').append(k);
  }
  $('fuB').hidden = !b.length;
}
