/* Service Tool – Termine aus Dokumenten in die Planung holen, eigene Einsätze in den Kalender geben, Karte „Bereit für den Einsatz?“ */
let teL = null;
const teO = () => ({ heute: today() });
// Eine Datei lesen: Kalender, Tabelle, PDF, Word, Foto geht über die Texterkennung
async function teLies(f) {
  const n = f.name.toLowerCase(),
    TM = window.IMSTermine;
  if (/\.ics$/.test(n) || f.type === 'text/calendar') return TM.ics(decodeText(await f.arrayBuffer()));
  if (/\.xls[xm]$/.test(n)) {
    const R = await parseXlsx(await f.arrayBuffer(), async B => {
      const v = await ask('Welches Blatt enthält die Termine?', `<p class="mut" data-nt="1">${esc(f.name)}</p>`, [...B.slice(0, 8).map((q, i) => [String(i), q, i ? '' : 'pri']), ['x', 'Abbrechen']]);
      return v == null || v === 'x' ? -1 : +v;
    });
    return R ? TM.tabelle(R, { ...teO(), mz: R.mz }) : null;
  }
  if (/\.(csv|tsv)$/.test(n)) return TM.tabelle(parseCsv(decodeText(await f.arrayBuffer())), teO());
  if (/\.txt$/.test(n)) return TM.text(decodeText(await f.arrayBuffer()), teO());
  const y = new Uint8Array(await f.arrayBuffer());
  if (/\.pdf$/.test(n) || f.type === 'application/pdf') {
    const p = await IMSAna.pdfZeilen(y);
    if (!p.n) throw new IMSFehler('Die PDF ist ein Scan ohne Text. Trage den Termin von Hand ein oder lade ein Foto davon');
    return TM.text(p.R.map(z => z.map(c => c.t ?? c).join('  ')), teO());
  }
  if (/\.docx$/.test(n)) {
    const Q = await IMSAna.docxSecs(y),
      T = Q.flatMap(s => s.tabs).map(t => TM.tabelle(t, teO())).filter(r => r.L.length && r.art !== 'text');
    if (T.length) return { L: T.flatMap(r => r.L), art: 'liste', hin: '' };
    return TM.text(Q.flatMap(s => s.rows.map(r => (r.cells ? r.cells.join('  ') : r.t))), teO());
  }
  if (/^image\//.test(f.type) || /\.(jpe?g|png|heic|heif|webp)$/.test(n)) {
    const LS = window.IMSLesen;
    if (!(await LS.bereit()) && (await ask('Texterkennung laden?', `<p>Zum Auslesen braucht die App einmalig etwa ${LS.MB} MB. Danach geht es auch ohne Internet. Deine Dokumente bleiben auf dem Gerät.</p>`, [['ok', 'Laden', 'pri'], ['x', 'Abbrechen']])) !== 'ok') return null;
    const q = await LS.zeilen(f, () => {});
    return { ...TM.text(q.R.map(z => z.map(c => c.t ?? c).join('  ')), teO()), foto: true };
  }
  throw new IMSFehler('Diese Dateiart kann die App nicht lesen. Es gehen Kalender (.ics), Excel, CSV, PDF, Word, Fotos, ZIP und E-Mails');
}
const teGleich = (p, x) => p.v === x.v && p.b === x.b && !!p.k === !!x.k && (!!x.k || p.n.toLowerCase() === x.n.toLowerCase());
async function terLaden(fs) {
  if (!KEY || !W_ || !fs.length) return;
  const m = $('plH'),
    L = [],
    H = [];
  m.textContent = 'Termine werden gelesen …';
  const D = [];
  for (const f of fs)
    try {
      D.push(...(window.IMSAus.PAKET.test(f.name) ? await window.IMSAus.dateien([f]) : [f]));
    } catch (e) {
      H.push(f.name + ': ' + fehlerText(e));
    }
  for (const f of D)
    try {
      const r = await teLies(f);
      if (!KEY || !W_) return;
      if (!r) continue;
      if (r.hin) H.push(r.hin);
      if (r.foto) H.push('Vom Foto gelesen: Bitte jede Zahl vergleichen.');
      if (!r.L.length) H.push('In „' + f.name + '“ steht kein Termin, den die App erkennt.');
      for (const x of r.L) if (!L.some(q => teGleich(q, x) && q.wer === x.wer)) L.push(x);
    } catch (e) {
      H.push(f.name + ': ' + fehlerText(e));
    }
  m.textContent = '';
  if (!L.length) return void (m.textContent = H.join(' ') || 'Kein Termin gefunden.');
  L.sort((a, b) => (a.v < b.v ? -1 : a.v > b.v ? 1 : 0));
  terZeig(L.slice(0, 120), H);
}
function terZeig(L, H) {
  const h = today(),
    P = PL.liste(),
    N = [...new Set(L.map(x => x.wer).filter(Boolean))],
    ich = (mich().voll || '').toLowerCase().split(/\s+/).filter(w => w.length > 2),
    meins = N.filter(w => ich.length && ich.some(q => w.toLowerCase().split(/[^\p{L}]+/u).includes(q)));
  let wer = N.length > 1 ? (meins.length === 1 ? meins[0] : '') : null;
  for (const x of L) {
    x.da = P.some(p => teGleich(p, x));
    // Gleicher Kunde, überlappender Zeitraum: vermutlich derselbe Einsatz mit neuem Datum
    x.alt = x.da || x.k ? null : P.find(p => !p.k && p.n.toLowerCase() === x.n.toLowerCase() && (!p.anl || !x.anl || p.anl === x.anl) && Math.abs(Date.parse(p.v) - Date.parse(x.v)) < 21 * 864e5 && p.b >= h) || null;
    x.an = !x.da && x.b >= h;
  }
  const da = () => L.filter(x => wer == null || x.wer === wer),
    K = k => k.slice(8) + '.' + k.slice(5, 7) + '.' + k.slice(0, 4),
    zeig = () => {
      const Q = da(),
        n = Q.filter(x => x.an).length;
      $('teL').innerHTML = Q.length
        ? Q.map(x => {
            const i = L.indexOf(x),
              st = x.da ? 'Steht schon im Plan' : x.b < h ? 'Schon vorbei' : x.alt ? 'Ersetzt ' + K(x.alt.v) + ' bis ' + K(x.alt.b) : P.some(p => p.v <= x.b && p.b >= x.v) ? 'Überschneidet sich mit ' + P.find(p => p.v <= x.b && p.b >= x.v).n : '';
            return `<li class="${x.an ? '' : 'aus'}"><label class="chk"><input type="checkbox" data-ta="${i}"${x.an ? ' checked' : ''}> <span>${x.k ? (x.k === 'u' ? 'Urlaub' : 'Gleitzeit') : 'Einsatz'}${st ? `<small class="mut">${esc(st)}</small>` : ''}</span></label>
            <div class="g2"><div><label for="tv${i}">Beginn</label><input type="date" id="tv${i}" data-tf="v" data-i="${i}" value="${x.v}"></div><div><label for="tb${i}">Ende</label><input type="date" id="tb${i}" data-tf="b" data-i="${i}" value="${x.b}"></div></div>
            ${x.k ? '' : `<label for="tn${i}">Kunde oder Einsatz</label><input id="tn${i}" data-tf="n" data-i="${i}" value="${esc(x.n)}" autocomplete="off"><div class="g2"><div><label for="to${i}">Ort</label><input id="to${i}" data-tf="o" data-i="${i}" value="${esc(x.o)}" autocomplete="off"></div><div><label for="tk${i}">Art</label><select id="tk${i}" data-tf="art" data-i="${i}">${['IBN', 'Service', 'Wartung', 'Bereitschaft', 'Schulung', 'Sonstiges'].map(a => `<option${a === x.art ? ' selected' : ''}>${a}</option>`).join('')}</select></div></div>${[x.anl && 'Anlage ' + x.anl, x.prj && 'Projekt ' + x.prj, x.auf && 'Auftrag ' + x.auf].some(Boolean) ? `<p class="mut">${esc([x.anl && 'Anlage ' + x.anl, x.prj && 'Projekt ' + x.prj, x.auf && 'Auftrag ' + x.auf].filter(Boolean).join(', '))}</p>` : ''}`}</li>`;
          }).join('')
        : '<li class="mut">Wähle oben, wessen Termine du übernehmen willst.</li>';
      const b = $('fuB').querySelector('.pri');
      b.textContent = n === 1 ? '1 Termin übernehmen' : n + ' Termine übernehmen';
      b.disabled = !n;
    };
  full(
    'Termine aus Dokument',
    `${H.length ? `<p class="note">${esc(H.join(' '))}</p>` : ''}<p class="mut">Das hat die App gelesen. Prüfe Datum und Kunde. Übernommen wird nur, was angehakt ist.</p>${wer != null ? `<label for="teW">Wessen Termine?</label><select id="teW"><option value="">Bitte wählen</option>${N.map(w => `<option value="${esc(w)}"${w === wer ? ' selected' : ''}>${esc(w)}</option>`).join('')}</select>` : ''}<ul class="teL" id="teL"></ul><div class="msg" id="teM" role="alert"></div>`,
    [
      ['Abbrechen', 'ghost', () => closeFull()],
      ['Übernehmen', 'pri', () => terNimm(da().filter(x => x.an))]
    ]
  );
  zeig();
  $('fuIn').onchange = e => {
    const D = e.target.dataset;
    if (e.target.id === 'teW') {
      wer = e.target.value;
      return zeig();
    }
    if (D.ta != null) {
      L[+D.ta].an = e.target.checked;
      return zeig();
    }
    if (!D.tf) return;
    const x = L[+D.i];
    x[D.tf] = e.target.value.trim();
    if (D.tf === 'v' && x.v && x.b < x.v) x.b = x.v;
    if (D.tf === 'v' || D.tf === 'b') zeig();
  };
}
function terNimm(Q) {
  const m = $('teM'),
    f = Q.find(x => !/^\d{4}-\d\d-\d\d$/.test(x.v) || !/^\d{4}-\d\d-\d\d$/.test(x.b) || x.b < x.v || (!x.k && !x.n));
  if (f) return void (m.textContent = !f.n && !f.k ? 'Bitte bei jedem Einsatz den Kunden eintragen.' : 'Bitte Beginn und Ende prüfen: Das Ende liegt vor dem Beginn oder fehlt.');
  const alt = JSON.stringify(W_.plan || []);
  for (const x of Q) {
    if (x.k) {
      PL.liste().push({ id: 'p' + Date.now().toString(36) + IMSKrypto.kennung(4), k: x.k, n: x.k === 'u' ? 'Urlaub' : 'Gleitzeit', v: x.v, b: x.b, t: '', halb: false });
      continue;
    }
    const c = x.land || ZT.cityLand(x.o) || '',
      inl = c ? /^(de|deutschland|germany|d)$/i.test(c) : true;
    if (x.alt) {
      const p = PL.liste().find(p => p.id === x.alt.id);
      if (p) {
        Object.assign(p, { v: x.v, b: x.b });
        for (const k of ['o', 'anl', 'prj', 'auf']) if (!p[k] && x[k]) p[k] = x[k];
        delete p.vx;
        delete p.vs;
        continue;
      }
    }
    const lang = x.b > x.v;
    PL.liste().push({ id: 'p' + Date.now().toString(36) + IMSKrypto.kennung(4), v: x.v, b: x.b, n: x.n, o: x.o, anl: x.anl, prj: x.prj, auf: x.auf, art: x.art, in: inl, land: inl ? 'Deutschland' : c || 'Ausland', an: lang, ab: lang, t: x.t });
  }
  saveW();
  closeFull();
  renderAll();
  PL.render();
  widerruf(Q.length === 1 ? '1 Termin übernommen' : Q.length + ' Termine übernommen', () => {
    W_.plan = JSON.parse(alt);
    saveW();
    renderAll();
    PL.render();
  });
}
$('plDok').onchange = async e => {
  const f = [...e.target.files];
  e.target.value = '';
  await terLaden(f);
};
$('plCal').onclick = () => {
  const L = PL.liste().filter(p => p.b >= today());
  if (!L.length) return void ($('plH').textContent = 'Es gibt noch keinen kommenden Termin.');
  download('Meine Einsätze.ics', new Blob([window.IMSTermine.schreib(L, new Date())], { type: 'text/calendar' }));
  $('plH').textContent = (L.length === 1 ? '1 Termin' : L.length + ' Termine') + ' in der Kalenderdatei. Änderst du später etwas, speichere sie neu: Der Kalender erkennt dieselben Termine wieder.';
};
// ---------- Bereit für den Einsatz? ----------
const beNaechster = () => PL.liste().filter(p => !p.k && p.b >= today() && vTage(p.v) <= 30).sort((a, b) => (a.v < b.v ? -1 : 1))[0] || null;
// [Farbe, Text, Zusatz, Ziel]
function beListe(p) {
  const L = [],
    f = frueher(p),
    bis = vTage(p.b),
    // Nur der Teil des Plans, der sich ohne Wissen über die Anlage sicher sagen lässt
    A = p.anl && W_.list.filter(t => t.docs.some(d => { const e = d.eid && ZT.ein(d.eid); return e && ZT.src(e).anlage === p.anl; })),
    T = A ? A.flatMap(t => (t.et || []).filter(x => x.s !== 'v')) : [],
    G = pmListe();
  L.push(p.anl ? ['ok', 'Anlagennummer ' + p.anl, '', 'edit'] : ['gelb', 'Anlagennummer fehlt', 'Damit findet die App alte Unterlagen und offene Teile.', 'edit']);
  if (VART[p.art])
    L.push(vFertig(p) ? ['ok', 'Dokument vorbereitet', '', ''] : f && f.art === 'anlage' && f.q ? ['gelb', 'Dokument vorbereiten', 'Mit den offenen Punkten vom letzten Mal.', 'vorb'] : ['', 'Noch kein Dokument', f ? 'Von dieser Anlage liegt kein alter Bericht in der App.' : 'An dieser Anlage warst du mit der App noch nicht.', LAP.matches && HOLD ? 'hol' : '']);
  if (!G.length) L.push(['', 'Keine Prüfmittel eingetragen', 'Trage Blechsatz und Geräte ein, dann warnt die App vor abgelaufenen Zertifikaten.', 'pm']);
  else {
    const ab = G.filter(g => g.t != null && g.t < bis),
      le = G.filter(g => g.t == null);
    L.push(ab.length ? ['rot', ab.length === 1 ? ab[0].x.n + ': Zertifikat läuft vor dem Einsatzende ab' : ab.length + ' Zertifikate laufen vor dem Einsatzende ab', ab.map(g => g.x.n + ' am ' + g.bis).join(', '), 'pm'] : le.length ? ['gelb', le.length === 1 ? '1 Prüfmittel ohne Kalibrierdatum' : le.length + ' Prüfmittel ohne Kalibrierdatum', '', 'pm'] : ['ok', 'Zertifikate gültig bis nach dem Einsatz', '', 'pm']);
  }
  if (T.length) L.push([T.some(x => x.s === 'b') ? 'gelb' : 'ok', T.some(x => x.s === 'b') ? (T.length === 1 ? '1 Ersatzteil noch zu bestellen' : T.filter(x => x.s === 'b').length + ' Ersatzteile noch zu bestellen') : 'Ersatzteile sind bestellt', T.slice(0, 4).map(x => x.n).join(', '), '']);
  const pk = p.pk || [],
    ok = pk.filter(x => x.ok).length;
  L.push(!pk.length ? ['', 'Keine Packliste', 'Ein Vorschlag passend zur Art liegt bereit.', 'edit'] : ok === pk.length ? ['ok', 'Alles eingepackt', '', 'edit'] : ['gelb', ok + ' von ' + pk.length + ' eingepackt', pk.filter(x => !x.ok).slice(0, 4).map(x => x.t).join(', '), 'edit']);
  const u = PL.liste().find(q => q !== p && q.v <= p.b && q.b >= p.v);
  if (u) L.push(['rot', 'Überschneidet sich mit ' + u.n, '', 'edit']);
  return L;
}
function renderBereit() {
  const c = $('plB'),
    p = W_ && KEY && PL && beNaechster();
  c.hidden = !p;
  if (!p) return void (c.innerHTML = '');
  const L = beListe(p),
    n = L.filter(x => x[0] !== 'ok').length;
  c.innerHTML = `<div class="mh"><h2>Bereit für den Einsatz?</h2><span class="bz ${n ? 'gelb' : 'ok'}">${n ? (n === 1 ? '1 Punkt offen' : n + ' Punkte offen') : 'Alles bereit'}</span></div><p class="mut"><b data-nt="1">${esc(p.n)}</b>, ${esc(arVB({ von: p.v, bis: p.b }))}</p><ul class="ve beL">${L.map(x => `<li>${x[3] ? `<button data-be="${x[3]}" data-p="${esc(p.id)}">` : '<div>'}<i class="mkr ${x[0]}"></i><span><b>${esc(x[1])}</b>${x[2] ? `<small>${esc(x[2])}</small>` : ''}</span>${x[3] ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>' : '</div>'}</li>`).join('')}</ul>`;
}
$('plB').onclick = e => {
  const b = e.target.closest('[data-be]'),
    p = b && PL.liste().find(q => q.id === b.dataset.p);
  if (!p) return;
  const z = b.dataset.be;
  if (z === 'edit') return PL.form(p.id);
  if (z === 'vorb') return vorbereiten(p);
  if (z === 'pm') return view('pm');
  if (z === 'hol') {
    HL.anl = p.anl || '';
    HL.prj = p.prj || '';
    view('set');
    $('secHol').open = true;
    renderHol();
    requestAnimationFrame(() => $('secHol').scrollIntoView({ block: 'start' }));
  }
};
