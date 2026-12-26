/* Service Tool – Prüfmittel, Zustand der App, Verlauf, Dateikontrolle, Trend und Einrichtung */
// ---------- Verlauf: Was wurde wann freigegeben, unterschrieben, gespeichert, gesendet? ----------
const LOGN = { frei: 'Freigegeben', kd: 'Zeiten vom Kunden unterschrieben', kb: 'Bericht vom Kunden unterschrieben', sp: 'Gespeichert', ab: 'Im Ordner abgelegt', se: 'Zum Senden geöffnet', auf: 'Wieder geöffnet', fe: 'Abgeschlossen', si: 'Sicherung erstellt' },
  LOGI = { frei: 'ok', kd: 'ok', kb: 'ok', sp: 'ok', ab: 'ok', se: '', auf: 'gelb', fe: 'ok', si: '' };
function merkLog(a, n, t) {
  if (!W_) return;
  const L = (W_.log = Array.isArray(W_.log) ? W_.log : []);
  L.push({ id: uid(), t: Date.now(), a, n: String(n || '').slice(0, 160), ...(t ? { i: t } : {}) });
  if (L.length > 400) L.splice(0, L.length - 400);
  saveW();
}
// Mit einem Auftrag verschwindet auch sein Verlauf
const logWeg = id => {
  if (W_ && Array.isArray(W_.log)) W_.log = W_.log.filter(x => x.i !== id);
};
function renderVerl() {
  const L = [...(W_.log || [])].reverse();
  let tag = '';
  $('veB').innerHTML = L.length
    ? `<section class="card"><ul class="ve">${L.slice(0, 200)
        .map(x => {
          const d = new Date(x.t).toLocaleDateString(IMSSprache.loc, { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }),
            k = d !== tag ? `<li class="vt0">${esc(d)}</li>` : '';
          tag = d;
          return `${k}<li><i class="mkr ${LOGI[x.a] || ''}"></i><span><b>${LOGN[x.a] || ''}</b><small>${esc(x.n)}</small></span><time>${new Date(x.t).toTimeString().slice(0, 5)}</time></li>`;
        })
        .join('')}</ul><button data-vc="1" style="width:100%;margin-top:12px">Verlauf als Tabelle speichern</button></section>`
    : '<section class="card leerS"><h2>Noch kein Verlauf</h2><p class="mut">Ab jetzt merkt sich die App hier Freigaben, Unterschriften, Speichern und Senden.</p></section>';
}

// ---------- Zustand der App ----------
const mbT = n => (n >= 1e9 ? (n / 1e9).toFixed(1).replace('.', ',') + ' GB' : Math.max(1, Math.round(n / 1e6)) + ' MB');
async function speicher() {
  try {
    const s = await navigator.storage.estimate(),
      q = s.quota || 0,
      u = s.usage || 0;
    return { u, q, p: q ? u / q : 0, fest: navigator.storage.persisted ? await navigator.storage.persisted() : false };
  } catch (e) {
    return null;
  }
}
const pmZust = () => {
  const L = pmListe(),
    n = s => L.filter(x => x.st === s).length,
    T = [n('aus') && n('aus') + ' abgelaufen', n('bald') && n('bald') + (n('bald') === 1 ? ' läuft bald ab' : ' laufen bald ab'), n('leer') && n('leer') + ' ohne Kalibrierdatum'].filter(Boolean);
  return ['Prüfmittel', !L.length ? 'noch keine eingetragen' : T.length ? T.join(', ') : 'alle gültig', !L.length ? '' : n('aus') ? 'rot' : T.length ? 'gelb' : 'ok', ''];
};
async function renderZust() {
  const s = await speicher();
  if (!KEY || !W_ || document.body.dataset.view !== 'zu') return;
  const tg = W_.bak ? Math.floor((Date.now() - W_.bak) / 864e5) : null,
    vo = Object.keys(LIB.items).length,
    vn = Object.keys(LN).length,
    L = [
      ['Version', APPV, '', ''],
      s
        ? [
            'Speicherplatz',
            mbT(s.u) + (s.q ? ' von ' + mbT(s.q) + ', ' + Math.round(s.p * 100) + ' %' : ''),
            s.p > 0.8 ? 'rot' : 'ok',
            s.p > 0.8 ? 'Der Platz wird knapp. Räume alte Aufträge auf.' : ''
          ]
        : ['Speicherplatz', 'nicht abfragbar', '', ''],
      s ? ['Schutz vor dem Aufräumen', s.fest ? 'dauerhaft gespeichert' : 'nicht zugesagt', s.fest ? 'ok' : 'gelb', s.fest ? '' : 'Der Browser darf Daten bei Platzmangel löschen. Mach regelmäßig eine Sicherung.'] : null,
      ['Letzte Sicherung', tg == null ? 'noch keine' : tg === 0 ? 'heute' : tg === 1 ? 'gestern' : 'vor ' + tg + ' Tagen', tg == null || tg >= 14 ? 'gelb' : 'ok', ''],
      ['Abgleich', $('syB') && !$('syB').hidden ? 'eingeschaltet' : 'aus', '', ''],
      ['Vorlagen', vo + ' von ' + vn + ' geladen', vo >= vn ? 'ok' : 'gelb', vo >= vn ? '' : 'Lade das Vorlagenpaket unter „Mehr“, „Vorlagen“.'],
      pmZust(),
      ['Speichern', saveBad ? 'Die letzte Eingabe wurde nicht gespeichert' : 'in Ordnung', saveBad ? 'rot' : 'ok', '']
    ].filter(Boolean);
  $('zuB').innerHTML = `<section class="card"><ul class="ve">${L.map(([n, v, c, h]) => `<li><i class="mkr ${c}"></i><span><b>${n}</b><small>${esc(v)}${h ? '. ' + h : ''}</small></span></li>`).join('')}</ul><div class="row" style="margin-top:14px"><button class="pri" data-z="bak">Jetzt sichern</button><button data-z="alt">Alte Aufträge aufräumen</button></div></section>`;
}

// ---------- Prüfmittel: Blechsätze und Geräte mit Zertifikat ----------
// st: ok, bald (30 Tage), aus (abgelaufen), leer (kein Datum)
function pmStand(x) {
  if (!/^\d{4}-\d\d-\d\d$/.test(x.kal || '')) return { st: 'leer', t: null };
  const d = new Date(x.kal + 'T12:00:00');
  d.setMonth(d.getMonth() + (x.mon > 0 ? +x.mon : 12));
  const t = Math.ceil((d - Date.now()) / 864e5);
  return { st: t < 0 ? 'aus' : t <= 30 ? 'bald' : 'ok', t, bis: d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) };
}
const pmListe = () => [...((W_ && W_.bleche) || []).map(x => ({ x, art: 'b', ...pmStand(x) })), ...((W_ && W_.pm) || []).map(x => ({ x, art: 'g', ...pmStand(x) }))];
const pmTxt = q => (q.st === 'leer' ? 'Kein Kalibrierdatum' : q.st === 'aus' ? 'Abgelaufen am ' + q.bis : q.st === 'bald' ? 'Läuft in ' + q.t + (q.t === 1 ? ' Tag ab' : ' Tagen ab') : 'Gültig bis ' + q.bis),
  PMF = { ok: 'ok', bald: 'gelb', aus: 'rot', leer: '' };
function renderPm() {
  renderPmNote();
  const L = pmListe(),
    li = q => {
      const x = q.x,
        s = q.art === 'b' ? `${x.p.length} Bleche, ${window.IMSMess.us(Math.min(...x.p.map(p => p[1])))} bis ${window.IMSMess.us(Math.max(...x.p.map(p => p[1])))} µm` : [x.typ, x.nr && 'Nr. ' + x.nr].filter(Boolean).join(', ');
      return `<li><button data-pm="${esc(x.id)}"><i class="mkr ${PMF[q.st]}"></i><span><b>${esc(x.n)}</b><small>${esc([s, x.zert && 'Zertifikat ' + x.zert].filter(Boolean).join(' · '))}</small><small class="${PMF[q.st]}">${esc(pmTxt(q))}</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></li>`;
    },
    g = a => L.filter(q => q.art === a);
  $('pmB').innerHTML =
    `<section class="card"><h2>Blechsätze</h2>${g('b').length ? `<ul class="ve klk">${g('b').map(li).join('')}</ul>` : '<p class="mut">Noch kein Blechsatz. Du lädst ihn unter „Messwerte“, „Plan“ als Liste oder Foto.</p>'}</section>` +
    `<section class="card"><h2>Weitere Prüfmittel</h2>${g('g').length ? `<ul class="ve klk">${g('g').map(li).join('')}</ul>` : '<p class="mut">Zum Beispiel Multimeter, Dosisleistungsmessgerät oder Messschieber.</p>'}<button data-pmn="1" style="width:100%;margin-top:10px">Prüfmittel hinzufügen</button></section>`;
}
function pmForm(id) {
  const b = (W_.bleche || []).find(x => x.id === id),
    x = b || (W_.pm || []).find(x => x.id === id) || {},
    neu = !x.id,
    z = v => esc(v == null || v === '' ? '' : String(v).replace('.', ',')),
    zahlE = i => {
      const v = parseFloat($(i).value.trim().replace(',', '.'));
      return v > 0 && isFinite(v) ? v : '';
    };
  full(
    neu ? 'Prüfmittel hinzufügen' : x.n,
    `<div class="rf">${b ? '' : `<div class="w"><label for="pfN">Bezeichnung</label><input id="pfN" value="${esc(x.n || '')}" autocomplete="off" maxlength="80"></div><div><label for="pfT">Typ oder Hersteller</label><input id="pfT" value="${esc(x.typ || '')}" autocomplete="off" maxlength="80"></div><div><label for="pfS">Seriennummer</label><input id="pfS" value="${esc(x.nr || '')}" autocomplete="off" maxlength="60"></div>`}<div><label for="pfZ">Zertifikat Nr.</label><input id="pfZ" value="${esc(x.zert || '')}" autocomplete="off" maxlength="60"></div><div><label for="pfK">Kalibriert am</label><input id="pfK" type="date" value="${esc(x.kal || '')}"></div><div><label for="pfM">Gültig für Monate</label><input id="pfM" inputmode="numeric" value="${esc(x.mon || 12)}"></div></div>${
      b
        ? `<h2 style="margin-top:18px">Genauigkeit laut Zertifikat</h2><p class="mut">Daraus rechnet die App die Messunsicherheit. Füll nur ein Feld aus. Steht im Zertifikat ein Wert je Blech, nimm das linke.</p><div class="rf"><div><label for="pfUm">± µm je Blech</label><input id="pfUm" inputmode="decimal" value="${z(x.um)}" placeholder="0,3"></div><div><label for="pfU">oder ± % der Dicke</label><input id="pfU" inputmode="decimal" value="${z(x.u)}" placeholder="0,03"></div></div>`
        : ''
    }<div class="msg" id="pfMs" role="status"></div>`,
    [
      ...(neu || b ? [] : [['Löschen', 'del', () => { const alt = W_.pm; W_.pm = alt.filter(q => q !== x); saveW(); closeFull(); renderPm(); widerruf('Prüfmittel gelöscht', () => { W_.pm = alt; saveW(); renderPm(); }); }]]),
      ['Abbrechen', '', () => closeFull()],
      [
        'Speichern',
        'pri',
        () => {
          const m = Math.round(+$('pfM').value);
          if (!b && !$('pfN').value.trim()) return ($('pfMs').textContent = 'Bitte eine Bezeichnung eintragen.');
          if (!(m >= 1 && m <= 120)) return ($('pfMs').textContent = 'Die Gültigkeit muss zwischen 1 und 120 Monaten liegen.');
          if ($('pfK').value > today()) return ($('pfMs').textContent = 'Das Kalibrierdatum liegt in der Zukunft.');
          if (b && zahlE('pfUm') && zahlE('pfU')) return ($('pfMs').textContent = 'Bitte nur eines der beiden Felder zur Genauigkeit ausfüllen.');
          Object.assign(x, { zert: $('pfZ').value.trim(), kal: $('pfK').value, mon: m });
          if (b) Object.assign(x, { um: zahlE('pfUm'), u: zahlE('pfU') });
          else Object.assign(x, { n: $('pfN').value.trim(), typ: $('pfT').value.trim(), nr: $('pfS').value.trim() });
          if (neu) (W_.pm = W_.pm || []).push(Object.assign(x, { id: 'p' + uid().slice(0, 8) }));
          saveW();
          closeFull();
          renderPm();
          if (MW && document.body.dataset.view === 'mw') MW.zeig();
          haken('Gespeichert');
        }
      ]
    ]
  );
}

// ---------- Trend einer Anlage über die Besuche ----------
function trendHtml(n, viele, akte) {
  const G = window.IMSGuete,
    a = akte || akCur();
  if (!a || !G) return '';
  const B = (a.b || []).filter(b => b.mess && b.bis),
    // Der Name des Messsystems muss passen; bei nur einem System gilt das einzige
    M = B.map(b => ({ t: Date.parse(b.bis), m: b.mess.find(m => (m.n || '') === (n || '')) || (!viele || viele < 2 ? b.mess[0] : null) })).filter(x => x.m && isFinite(x.t));
  if (M.length < 3) return '';
  const lim = (S.mw && +S.mw.tol) || 0.1,
    z = v => (v > 0 ? '+' : '−') + Math.abs(v).toLocaleString('de-DE', { minimumFractionDigits: 3, maximumFractionDigits: 3 }),
    satz = (w, r) => {
      const d = r.wann && new Date(r.wann).toLocaleDateString(IMSSprache.loc, { month: 'long', year: 'numeric' });
      return `<p><b>${esc(w)}</b> wandert um etwa ${z(r.b)} % im Jahr. ${r.schon ? 'Die Toleranz ist schon überschritten.' : r.wann ? (r.wann < Date.now() ? 'Die Toleranzgrenze könnte schon erreicht sein.' : 'Die Toleranzgrenze wird voraussichtlich im ' + esc(d) + ' erreicht.') : 'Die Toleranz bleibt noch lange eingehalten.'}</p>`;
    },
    o = [],
    g = G.trend(M.filter(x => x.m.mi != null).map(x => ({ t: x.t, v: x.m.mi })), lim);
  if (g && g.sicher) o.push(satz('Die Dicke', g));
  const K = new Set(M.flatMap(x => Object.keys(x.m.c || {}))),
    R = [];
  for (const k of K) {
    const r = G.trend(M.filter(x => x.m.c && x.m.c[k] != null).map(x => ({ t: x.t, v: x.m.c[k] })), lim);
    if (r && r.sicher) R.push([k, r]);
  }
  R.sort((p, q) => (p[1].wann || 9e15) - (q[1].wann || 9e15));
  for (const [k, r] of R.slice(0, 3)) o.push(satz('Kanal ' + k, r));
  return o.length ? o.join('') + `<p class="mut">Aus ${M.length} Besuchen. Eine Schätzung, kein Ersatz für die nächste Messung.</p>` : `<p class="mut">Über ${M.length} Besuche ist keine sichere Richtung zu erkennen.</p>`;
}

// ---------- Signal in mV: heute gegen frühere Besuche, bei derselben Dicke. Der Zerfall des Strahlers ist herausgerechnet, wenn er eingetragen ist ----------
function signalHtml(n, viele, jetzt) {
  const a = akCur(),
    G = window.IMSGuete;
  if (!a || !G) return '';
  const B = (a.b || [])
    .filter(b => b.mess && b.bis && b.e !== S.eid)
    .map(b => ({ t: b.bis, m: b.mess.find(m => (m.n || '') === (n || '')) || (viele < 2 ? b.mess[0] : null) }))
    .filter(x => x.m && x.m.mv)
    .sort((p, q) => p.t.localeCompare(q.t));
  const nah = (o, s) => Object.keys(o).find(k => Math.abs(k - s) <= s * 0.005),
    l = [...B].reverse().find(x => Object.keys(jetzt).some(s => nah(x.m.mv, +s)));
  if (!l) return '';
  const S2 = Object.keys(jetzt).filter(s => nah(l.m.mv, +s)),
    p = S2.map(s => (jetzt[s] / l.m.mv[nah(l.m.mv, +s)] - 1) * 100).sort((x, y) => x - y),
    d = p[p.length >> 1],
    j = (Date.now() - Date.parse(l.t)) / 864e5 / 365.25,
    h = a.str && G.ISO[a.str.iso],
    er = h ? (0.5 ** (j / h) - 1) * 100 : null,
    z = (v, k) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toLocaleString('de-DE', { minimumFractionDigits: k, maximumFractionDigits: k }),
    ab = d - (er || 0);
  return `<p>Seit dem ${esc(l.t.split('-').reverse().join('.'))} hat sich die Spannung um <b>${z(d, 1)} %</b> geändert, verglichen bei ${S2.length === 1 ? 'einer Dicke' : S2.length + ' gleichen Dicken'}.${er != null ? ' Der Zerfall des Strahlers erklärt ' + z(er, 1) + ' %.' : ''}</p>${ab < -5 ? '<p class="note">Das Signal ist deutlich schwächer geworden. Fenster, Schmutz und Detektor prüfen, bevor die Dicke falsch wird.</p>' : ab > 5 ? '<p class="note">Das Signal ist stärker als früher. Wurde etwas getauscht oder verstellt?</p>' : ''}${er == null ? '<p class="mut">Trägst du in der Akte der Anlage den Strahler ein, rechnet die App den Zerfall heraus.</p>' : ''}`;
}

// ---------- Strahler der Anlage: Zerfall und erwartete Spannung ----------
function strahlHtml(o) {
  const r = window.IMSGuete && window.IMSGuete.strahler({ iso: o.iso, d: o.d, mv: zahlDe(o.mv), ist: zahlDe(o.ist) });
  if (!r) return '<p class="mut">Mit Isotop und Datum rechnet die App aus, wie stark der Strahler noch ist.</p>';
  const z = (v, n) => v.toLocaleString('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n });
  return `<p>Noch <b>${z(r.a * 100, 1)} %</b> der Stärke von damals, etwa ${z(r.jahr * 100, 1)} % weniger im Jahr.</p>${r.soll ? `<p>Erwartete Spannung heute: <b>${z(r.soll, 0)} mV</b>${r.diff != null ? '. Gemessen sind ' + z(Math.abs(r.diff), 1) + ' % ' + (r.diff < 0 ? 'weniger' : 'mehr') + '.' : '.'}</p>` : ''}${r.diff != null && r.diff < -10 ? '<p class="note">Das ist mehr als der Zerfall erklärt. Prüfe Fenster, Schmutz und Detektor.</p>' : ''}`;
}
const zahlDe = x => {
  const v = parseFloat(String(x || '').replace(',', '.'));
  return v > 0 && isFinite(v) ? v : 0;
};
const strahlForm = o =>
  `<div class="rf"><div><label for="ksI">Isotop</label><select id="ksI"><option value="">Nicht eingetragen</option>${Object.keys((window.IMSGuete || {}).ISO || {}).map(i => `<option${o.iso === i ? ' selected' : ''}>${i}</option>`).join('')}</select></div><div><label for="ksD">Gemessen am</label><input id="ksD" type="date" value="${esc(o.d || '')}"></div><div><label for="ksM">Spannung damals (mV)</label><input id="ksM" inputmode="decimal" value="${esc(o.mv || '')}"></div><div><label for="ksN">Spannung heute (mV)</label><input id="ksN" inputmode="decimal" value="${esc(o.ist || '')}"></div></div><div id="ksE" role="status" style="margin-top:10px">${strahlHtml(o)}</div>`;

// ---------- Dateikontrolle: alles, was in den Ordner kommt, mit Größe und Prüfsumme ----------
const grT = n => (n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB');
const bytesVon = async d => (d instanceof Blob ? new Uint8Array(await d.arrayBuffer()) : d);
async function inhalt(n, files, fass) {
  const Z = [];
  for (const f of files) {
    const b = await bytesVon(f.data);
    Z.push([(f.dir ? f.dir + '/' : '') + f.name, b.length, KR.hex(await KR.hash(b))]);
  }
  Z.sort((a, b) => a[0].localeCompare(b[0]));
  const D = dirs(),
    o = [TX('Inhalt des Ordners') + ': ' + n, ...(fass ? [TX('Fassung') + ': ' + fass] : []), TX('Dateien') + ': ' + Z.length, ''];
  for (const [d, t] of [
    [D.pic, 'Bilder'],
    [D.mess, 'Messwerte']
  ])
    if (!Z.some(z => z[0].split('/').includes(d))) o.push(TX(t) + ': ' + TX('keine'));
  if (o[o.length - 1] !== '') o.push('');
  o.push(TX('Datei') + ' | ' + TX('Größe in Byte') + ' | SHA-256', ...Z.map(z => z.join(' | ')), '');
  return { dir: '', name: TX('Inhalt') + '.txt', data: te.encode('\uFEFF' + o.join('\r\n')) };
}
const fassNr = d => {
  const F = d && d.fs,
    l = F && F[F.length - 1];
  return !l ? 1 : l.h === d.h ? l.v : l.v + 1;
};
let datL = null;
function datZeig() {
  const b = $('datCard'),
    t = trip();
  if (!b) return;
  b.hidden = !t || !t.docs.some(d => d.tpl);
  if (b.hidden) {
    b.innerHTML = '';
    datL = null;
    return;
  }
  if (datL && datL.t !== t.id) datL = null;
  // Lesbar ist nicht dasselbe wie vollständig: Beides steht getrennt da, und Grün gibt es nur, wenn auch der Inhalt fertig ist
  const G = new Map();
  if (datL)
    for (const f of datL.files) {
      const k = f.dir || '';
      G.set(k, [...(G.get(k) || []), f]);
    }
  const M = missing(),
    rot = M.filter(x => x[3] === 'r').length,
    gelb = M.length - rot,
    St = schritte(t),
    D = dirs(),
    schlecht = (...I) => (I.some(i => St[i][1] === 'rot') ? 'rot' : I.some(i => St[i][1] === 'gelb') ? 'gelb' : 'ok'),
    // Zu welchem Schritt gehört der Ordner?
    farbe = k => {
      const T = k.split('/');
      if (T.includes(D.pic)) return ['ok', ''];
      if (T.includes(D.mess)) return M.some(x => x[1] === 'mw' && x[3] === 'r') ? ['rot', 'außerhalb der Toleranz'] : M.some(x => x[1] === 'mw') ? ['gelb', 'bitte prüfen'] : ['ok', ''];
      if (/reisekosten|travel/i.test(k)) return [schlecht(4), St[4][1] === 'ok' ? '' : 'noch nicht vollständig'];
      if (/nachweis|timesheet|time sheet/i.test(k)) return [schlecht(1, 3), schlecht(1, 3) === 'ok' ? '' : 'Zeiten oder Unterschrift offen'];
      if (/ersatz|spare|koord|coord/i.test(k)) return ['ok', ''];
      return [schlecht(2), St[2][1] === 'ok' ? '' : St[2][2]];
    },
    // Nur Ordner nennen, die zu dieser Vorlage gehören und nicht bewusst leer bleiben
    leer = !datL ? [] : [[D.pic, 'pics'], [D.mess, 'mess']].filter(([n, f]) => t.docs.some(d => d[f] === 0) && ![...G.keys()].some(k => k.split('/').includes(n))).map(x => x[0]),
    kopfT = M.length ? [rot && rot + (rot === 1 ? ' Punkt muss' : ' Punkte müssen') + ' noch erledigt werden', gelb && gelb + (gelb === 1 ? ' weiterer ist offen' : ' weitere sind offen')].filter(Boolean).join(', ') : 'Alles ausgefüllt und vollständig',
    zeile = (c, n, s, r) => `<li><i class="mkr ${c}"></i><span><b>${esc(n)}</b><small${c === 'rot' ? ' class="rot"' : ''}>${esc(s)}</small></span>${r || ''}</li>`;
  b.innerHTML = `<div class="mh"><h2>Dateien</h2>${datL ? `<small class="mut">${datL.fehl.length ? datL.fehl.length + ' nicht lesbar' : datL.files.length + ' lesbar'}</small>` : ''}</div>${
    datL
      ? `<button class="dtI ${rot ? 'rot' : gelb ? 'gelb' : 'ok'}" data-di="1"><i class="mkr ${rot ? 'rot' : gelb ? 'gelb' : 'ok'}"></i><span><b>${M.length ? 'Inhalt noch nicht vollständig' : 'Inhalt vollständig'}</b><small>${kopfT}</small></span></button><ul class="ve">${datL.fehl.map(f => zeile('rot', f.n, 'fehlt: ' + f.w)).join('')}${[...G]
          .map(([k, L]) => {
            const [c, w] = farbe(k);
            return zeile(c, k || TX('Hauptordner'), (w ? TX(w) + '. ' : '') + L.map(f => f.name).slice(0, 4).join(', ') + (L.length > 4 ? ' und ' + (L.length - 4) + ' weitere' : ''), `<time>${grT(L.reduce((a, f) => a + f.g, 0))}</time>`);
          })
          .join('')}${leer.map(n => zeile('gelb', n, TX('leer'))).join('')}</ul>`
      : '<p class="mut">Die App stellt alle Dateien probeweise zusammen. Du siehst, ob sich alles lesen lässt und ob der Inhalt vollständig ist. Gespeichert wird dabei nichts.</p>'
  }<button data-dp="1" style="width:100%;margin-top:10px">${datL ? 'Noch einmal prüfen' : 'Dateien prüfen'}</button><div class="msg" id="datM" role="status"></div>`;
}
async function datPruef() {
  const t = trip(),
    m = $('datM'),
    k = $('datCard').querySelector('[data-dp]');
  k.disabled = true;
  try {
    flushMeta();
    await saveQ;
    const p = await planTrip(x => {
      if (m.isConnected) m.textContent = x;
    }, null);
    if (!KEY || trip() !== t) return;
    datMerk(p);
  } catch (e) {
    if (m.isConnected) m.textContent = 'Fehler: ' + fehlerText(e);
  }
  // Beim Zusammenstellen schreibt die App ihren Fortschritt auch oben hin. Danach steht dort nichts mehr
  $('outMsg').textContent = '';
  k.disabled = false;
}
function datMerk(p) {
  datL = { t: trip().id, fehl: p.fehl || [], files: p.files.map(f => ({ dir: f.dir, name: f.name, g: f.data.size ?? f.data.byteLength ?? f.data.length })) };
  datZeig();
}

// ---------- Einrichtung: drei Schritte nacheinander ----------
function einricht(i = me0()) {
  const T = ['Deine Angaben', 'Vorlagen', 'Sichern und abgleichen'],
    da = Object.keys(LIB.items).length,
    feld = [
      ['V', 'Vorname'],
      ['N', 'Nachname'],
      ['P', 'Personalnummer'],
      ['S', 'Startort']
    ];
  full(
    'Einrichtung, Schritt ' + (i + 1) + ' von 3',
    `<ol class="eis">${T.map((t, j) => `<li class="${j < i ? 'ok' : j === i ? 'da' : ''}">${t}</li>`).join('')}</ol><h2>${T[i]}</h2>${
      i === 0
        ? `<p class="mut">Damit stempelst du Sicherheitscheck und Arbeitsnachweis. Personalnummer und Startort gehen in die Reisekosten.</p><div class="rf">${feld.map(([k, n]) => `<div><label for="ei${k}">${n}</label><input id="ei${k}" value="${esc($('me' + k).value)}" autocomplete="off" maxlength="40"${k === 'P' ? ' inputmode="numeric"' : ''}></div>`).join('')}</div>`
        : i === 1
          ? `<p class="mut">Bericht, Checkliste, Bereitschaft und Reisekosten. Du lädst sie nur einmal.</p><p>${da ? '<b>' + da + ' von ' + Object.keys(LN).length + ' Vorlagen sind geladen.</b>' : 'Noch keine Vorlage geladen.'}</p><label class="drop${da ? '' : ' main'}">Vorlagenpaket laden<input type="file" id="eiF"></label>`
          : '<p class="mut">Ohne Sicherung oder Abgleich sind alle Daten weg, wenn das Gerät verloren geht.</p><button data-ei="sy" style="width:100%">Handy und Laptop abgleichen</button><p class="mut" style="margin-top:10px">Den Abgleich kannst du auch später unter „Mehr“ einrichten.</p>'
    }<div class="msg" id="eiM" role="status"></div>`,
    [
      [i ? 'Zurück' : 'Später', '', () => (i ? einricht(i - 1) : closeFull())],
      [
        i < 2 ? 'Weiter' : 'Fertig',
        'pri',
        () => {
          if (i === 0) {
            if (!$('eiV').value.trim() || !$('eiN').value.trim()) return ($('eiM').textContent = 'Bitte Vor- und Nachnamen eintragen.');
            for (const [k] of feld) {
              const x = $('me' + k);
              if (x.value === $('ei' + k).value) continue;
              x.value = $('ei' + k).value;
              x.dispatchEvent(new Event('input', { bubbles: true }));
              x.dispatchEvent(new Event('change', { bubbles: true }));
            }
          }
          if (i < 2) return einricht(i + 1);
          closeFull();
          renderAll();
        }
      ]
    ]
  );
  if ($('eiF'))
    $('eiF').onchange = async e => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      const m = $('eiM');
      m.textContent = 'Lese …';
      try {
        await loadPack(f);
        if ($('eiF')) einricht(1);
      } catch (x) {
        if (m.isConnected) m.textContent = fehlerText(x);
      }
    };
  $('fuIn').onclick = e => {
    if (!e.target.closest('[data-ei]')) return;
    closeFull();
    view('set');
    $('secSy').open = true;
    $('secSy').scrollIntoView({ block: 'center' });
  };
}
const me0 = () => (!mich().voll ? 0 : !Object.keys(LIB.items).length ? 1 : 2);

// ---------- Kopfdaten auf einer Seite ----------
const kopfPunkte = () => S.points.filter(p => !isDel(p) && p.type === 'text' && !p.cols && p.lay !== 'n' && !p.chap);
function kopfSeite(weiter) {
  const L = kopfPunkte();
  if (!L.length) return;
  full(
    'Kopfdaten',
    `<p class="mut">Alles aus dem Arbeitsnachweis auf einen Blick. Ändere, was nicht stimmt.</p><div class="rf">${L.map((p, i) => `<div class="w"><label for="kf${i}">${esc(p.label)}</label><input id="kf${i}" value="${esc((A(p.id).bad ?? A(p.id).text) || '')}"${istZu() ? ' readonly' : ''} autocomplete="off"></div>`).join('')}</div>`,
    [
      ['Abbrechen', '', () => closeFull()],
      [
        'Alles richtig',
        'pri',
        () => {
          if (!istZu()) L.forEach((p, i) => $('kf' + i).value !== (A(p.id).text || '') && setAns(p, $('kf' + i).value));
          S.kopfOk = 1;
          closeFull();
          saveMeta();
          renderAll();
          haken('Kopfdaten bestätigt');
          if (weiter) {
            const j = openFrom(0);
            view('fill');
            if (j >= 0) go(j);
          }
        }
      ]
    ]
  );
}

$('veB').onclick = e => {
  if (!e.target.closest('[data-vc]')) return;
  const z = x => '"' + String(x).replace(/^[=+@-]/, "'$&").replace(/"/g, '""') + '"',
    L = [[TX('Datum'), TX('Uhrzeit'), TX('Vorgang'), TX('Betrifft')], ...(W_.log || []).map(x => [new Date(x.t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }), new Date(x.t).toTimeString().slice(0, 5), TX(LOGN[x.a] || ''), x.n])];
  download('Verlauf ' + today() + '.csv', new Blob(['\uFEFF' + L.map(r => r.map(z).join(';')).join('\r\n')], { type: 'text/csv' }));
};
// Läuft ein Zertifikat ab, steht das rechtzeitig auf Heute
function renderPmNote() {
  const b = $('pmNote'),
    L = W_ && !(W_.pmX && Date.now() - W_.pmX < 7 * 864e5) ? pmListe().filter(q => q.st === 'aus' || q.st === 'bald') : [];
  b.hidden = !L.length;
  b.innerHTML = L.length ? `<b>${L.length === 1 ? 'Ein Zertifikat braucht Aufmerksamkeit' : L.length + ' Zertifikate brauchen Aufmerksamkeit'}</b><ul class="ve">${L.slice(0, 3).map(q => `<li><i class="mkr ${PMF[q.st]}"></i><span><b>${esc(q.x.n)}</b><small>${esc(pmTxt(q))}</small></span></li>`).join('')}</ul><div class="row" style="margin-top:8px"><button class="sm" data-pn="1">Prüfmittel öffnen</button><button class="sm ghost" data-pn="0">In einer Woche erinnern</button></div>` : '';
}
$('pmNote').onclick = e => {
  const b = e.target.closest('[data-pn]');
  if (!b) return;
  if (b.dataset.pn === '1') return view('pm');
  W_.pmX = Date.now();
  saveW();
  renderPmNote();
};
$('bKopf').onclick = () => kopfSeite();
$('pmB').onclick = e => {
  const b = e.target.closest('button');
  if (b) pmForm(b.dataset.pm);
};
$('zuB').onclick = e => {
  const b = e.target.closest('[data-z]');
  if (!b) return;
  if (b.dataset.z === 'alt') return $('bDsA').click();
  view('set');
  $('secBak').open = true;
  $('secBak').scrollIntoView({ block: 'center' });
};
$('datCard').onclick = e => {
  if (e.target.closest('[data-dp]')) datPruef();
  if (e.target.closest('[data-di]')) {
    const n = $('noch');
    n.scrollIntoView({ block: 'start', behavior: 'smooth' });
    const b = n.querySelector('button');
    if (b) b.focus({ preventScroll: true });
  }
};
for (const [i, v] of [
  ['rkGo', 'rk'],
  ['pmGo', 'pm'],
  ['zuGo', 'zu'],
  ['veGo', 've']
])
  $(i).onclick = () => view(v);
document.addEventListener('click', e => {
  if (!e.target.closest('[data-heute]')) return;
  view('fill');
  setFocus(false);
});
{
  let z = 1;
  const zoom = f => {
    z = Math.min(2, Math.max(0.7, Math.round(z * f * 20) / 20));
    $('docView').style.setProperty('--dz', z);
  };
  $('docMin').onclick = () => zoom(1 / 1.15);
  $('docPl').onclick = () => zoom(1.15);
}
for (const b of document.querySelectorAll('[data-zset]')) b.onclick = () => view('set');
