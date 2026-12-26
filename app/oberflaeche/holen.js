/* Service Tool – Ordner-Assistent (nur Laptop): sucht im gewählten Ordner nach der Anlagennummer, ordnet alte Berichte, Checklisten und
   Messwerttabellen nach Besuchen, schlägt den besten Satz vor und gibt ihn nach Bestätigung in die Auswertung (offene Punkte übernehmen,
   alte und neue Messwerte vergleichen). Danach werden die Quelldateien restlos verworfen: Die Rohdaten liegen nur im Arbeitsspeicher,
   nichts wird auf die Platte oder in die App-Daten geschrieben, abgeglichen oder exportiert, und das erzeugte Dokument trägt keinen Hinweis
   auf die Herkunft. Der gelernte Weg liegt getrennt und verschlüsselt (Schlüssel „hol“), den nur der Assistent öffnet; er ist nicht Teil von
   Abgleich, Sicherung oder Datenschutz-Auskunft. Der Quellordner ist nur zum Lesen geöffnet. */
const HL = { h: null, ok: false, msg: '', res: null, sel: new Set(), lauf: '', weg: null, stop: false, anl: null, prj: null, ganz: false };
const HOLD = 'showDirectoryPicker' in window;
// Echten Ordner in die einfache Baum-Form für den Kern übersetzen (nur lesen)
const holNode = h => ({
  name: h.name,
  art: 'ordner',
  kinder: async () => {
    const a = [];
    for await (const e of h.values())
      if (e.kind === 'directory') a.push(holNode(e));
      else a.push({ name: e.name, art: 'datei', datei: () => e.getFile() });
    return a;
  }
});
async function holLaden() {
  if (!HOLD) return;
  try {
    HL.h = (await ordDb('readonly', s => s.get('q'))) || null;
    HL.ok = !!HL.h && (await HL.h.queryPermission({ mode: 'read' })) === 'granted';
  } catch (e) {
    HL.h = null;
  }
  try {
    const r = await getJ('hol');
    if (r && Array.isArray(r.weg)) HL.weg = r.weg.filter(x => typeof x === 'string').slice(0, 10);
  } catch (e) {}
  if (W_ && KEY) renderHol();
}
async function holRecht() {
  if (!HL.h) return false;
  try {
    HL.ok = (await HL.h.queryPermission({ mode: 'read' })) === 'granted' || (await HL.h.requestPermission({ mode: 'read' })) === 'granted';
  } catch (e) {
    HL.ok = false;
  }
  return HL.ok;
}
async function holQuelle() {
  try {
    const h = await window.showDirectoryPicker({ id: 'ims-quelle', mode: 'read' });
    if (!KEY) return;
    HL.h = h;
    await ordDb('readwrite', s => s.put(h, 'q'));
    HL.ok = await holRecht();
    HL.msg = 'Ordner „' + h.name + '“ ist verbunden, nur zum Lesen.';
    HL.res = null;
    HL.weg = null;
    queue(() => putJ('hol', { weg: null }));
  } catch (e) {
    if (e.name !== 'AbortError') HL.msg = 'Der Ordner konnte nicht verbunden werden: ' + fehlerText(e);
  }
  renderHol();
}
// Nummern des offenen Auftrags, änderbar
const holNr = () => {
  const x = S.eid && ZT && ZT.ein(S.eid) ? ZT.src(ZT.ein(S.eid)) : {},
    v = (trip() || {}).vor || {};
  return { anl: HL.anl ?? (x.anlage || v.anl || ''), prj: HL.prj ?? (x.projekt || v.prj || '') };
};
function holLeeren() {
  HL.anl = HL.prj = null;
  HL.res = null;
  HL.sel.clear();
}
async function holSuchen(ganz) {
  if (!W_ || HL.lauf) return;
  if (!HL.h) {
    HL.msg = 'Wähle zuerst den Ordner, in dem gesucht werden soll.';
    return renderHol();
  }
  if (!(await holRecht())) {
    HL.msg = 'Der Browser hat den Zugriff auf den Ordner nicht erlaubt.';
    return renderHol();
  }
  const { anl, prj } = holNr();
  HL.lauf = 'suche';
  HL.stop = false;
  HL.msg = '';
  HL.res = null;
  HL.sel.clear();
  renderHol();
  const sag = t => {
    const m = $('holLauf');
    if (m) m.textContent = t;
  };
  try {
    const r = await IMSHolen.finde(holNode(HL.h), anl, {
      projekt: prj,
      zuerst: ganz ? null : HL.weg,
      stop: () => HL.stop || !KEY,
      sag: n => sag('Suche … ' + n + ' Ordner durchsucht')
    });
    if (!KEY) return;
    if (r.fehler) HL.msg = r.fehler;
    else {
      // Änderungsdatum nur für die gefundenen Dateien holen, der Name verrät es oft nicht
      const Z = new Map(),
        alle = r.O.flatMap(o => o.D).slice(0, 1500);
      sag('Ordne ' + alle.length + ' Dateien …');
      for (let i = 0; i < alle.length; i += 40)
        await Promise.all(
          alle.slice(i, i + 40).map(f =>
            f.knoten
              .datei()
              .then(x => Z.set(f, x.lastModified))
              .catch(() => {})
          )
        );
      if (!KEY) return;
      r.O = r.O.filter(o => o.D.length || r.O.length === 1).map(o => ({ ...o, B: IMSHolen.besuche(o.D, f => Z.get(f)) }));
      HL.res = r;
      HL.i = 0;
      holWahl();
      if (r.weg && !ganz !== !!r.gelernt) {
        HL.weg = r.weg;
        queue(() => putJ('hol', { weg: r.weg }));
      }
      HL.msg = !r.O.length || !r.O.some(o => o.D.length) ? (r.O.length ? 'Der Ordner „' + r.O[0].name + '“ enthält keine Berichte oder Messwerte.' : 'Kein Ordner mit ' + [anl && 'der Nummer ' + anl, prj && 'dem Projekt ' + prj].filter(Boolean).join(' oder ') + ' gefunden.') : '';
    }
  } catch (e) {
    HL.msg = 'Suche fehlgeschlagen: ' + fehlerText(e);
  } finally {
    HL.lauf = '';
    renderHol();
  }
}
function holWahl() {
  HL.sel.clear();
  const o = HL.res && HL.res.O[HL.i];
  if (!o) return;
  o.V = IMSHolen.vorschlag(o.B);
  for (const f of o.V.L) HL.sel.add(f.knoten);
}
const holSel = () => (HL.res && HL.res.O[HL.i] ? HL.res.O[HL.i].B.flatMap(b => b.L).filter(f => HL.sel.has(f.knoten)) : []);
// Ausgewählte Dateien direkt in die Auswertung geben und danach restlos verwerfen
async function holUeber() {
  if (!W_ || !KEY || HL.lauf) return;
  if (!trip() || !S.points.length) {
    HL.msg = 'Öffne zuerst den Auftrag, in den du übernehmen willst.';
    return renderHol();
  }
  // Ältester Bericht zuerst: Was im neueren steht, gilt
  const sel = holSel(),
    dok = sel.filter(f => f.art !== 'mess').sort((a, b) => (a.tag < b.tag ? -1 : 1)),
    mes = sel.filter(f => f.art === 'mess').sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }));
  if (!sel.length) return;
  HL.lauf = 'lade';
  HL.msg = '';
  renderHol();
  const err = [];
  let ber = 0,
    mess = 0;
  try {
    await altLoad();
    altD.mess = [];
    let grp = null;
    for (const f of dok)
      try {
        const vor = altD.mess;
        await altFile(await f.knoten.datei(), '', true); // nur im Arbeitsspeicher
        altD.mess = [...vor, ...altD.mess.filter(m => !vor.includes(m))];
        grp = grp ? holMisch(grp, altD.grp) : altD.grp;
        ber++;
      } catch (e) {
        err.push(f.name + ': ' + fehlerText(e));
      }
    if (grp) altD.grp = grp;
    if (mes.length) altD.mess = [];
    for (const f of mes)
      try {
        await altFile(await f.knoten.datei(), 'mess', true);
        // Die Kanalnummer bleibt, sonst passt der Vergleich je Kanal nicht
        const k = mes.length > 1 && window.IMSMess.endNr(f.name);
        if (k != null && k !== false) altD.mess[altD.mess.length - 1].name = 'Alte Messwerte Kanal ' + k;
        mess++;
      } catch (e) {
        err.push(f.name + ': ' + fehlerText(e));
      }
    if (!KEY) return;
    altSave();
    // Herkunft hart trennen: Nummern und Fundliste weg, gelernter Weg und Quellordner bleiben
    holLeeren();
    HL.msg =
      (ber || mess
        ? [ber && (ber === 1 ? '1 Dokument' : ber + ' Dokumente'), mess && (mess === 1 ? '1 Messdatei' : mess + ' Messdateien')].filter(Boolean).join(' und ') + ' ausgewertet. Die Quelldateien wurden nicht gespeichert.'
        : 'Nichts übernommen.') + (err.length ? ' Nicht gelesen: ' + err.join(' ') : '');
  } finally {
    HL.lauf = '';
    renderHol();
  }
  renderAll();
  if (ber || mess) openAlt(err.length ? 'Nicht gelesen: ' + err.join(' ') : undefined);
}
// Offene Punkte aus Bericht und Checkliste zusammen, gleiche nur einmal
function holMisch(a, b) {
  const o = a.map(g => ({ ...g, p: [...g.p] })),
    k = x => (x.s || '') + '|' + (x.t || '');
  for (const g of b) {
    const z = o.find(q => q.art === g.art && q.t === g.t);
    if (!z) o.push(g);
    else for (const x of g.p) if (!z.p.some(y => k(y) === k(x))) z.p.push(x);
  }
  return o;
}
const HART = { bericht: 'Bericht', check: 'Checkliste', mess: 'Messwerte' };
function renderHol() {
  const b = $('holBox');
  if (!b || !W_) return;
  if (!HOLD || !LAP.matches) {
    b.innerHTML = '<p class="mut">Der Ordner-Assistent läuft am Laptop mit Chrome oder Edge. Dort findet er alte Berichte, Checklisten und Messwerte einer Anlage und gibt sie direkt in die Auswertung.</p>';
    return;
  }
  const { anl, prj } = holNr(),
    r = HL.res,
    o = r && r.O[HL.i],
    n = holSel().length,
    tag = t => (t.length === 10 ? t.split('-').reverse().join('.') : t || 'ohne Datum'),
    zeile = (f, i) =>
      `<li><label class="chk"><input type="checkbox" data-sel="${i}"${HL.sel.has(f.knoten) ? ' checked' : ''}><span><b>${esc(f.name)}</b><small class="mut">${HART[f.art]}${f.tag ? ', ' + tag(f.tag) : ''}${f.unter.length > 1 ? ', ' + esc(f.unter.slice(1).join(' › ')) : ''}</small></span></label></li>`;
  const besuch = (g, j) => {
    const M = g.L.filter(f => f.art === 'mess'),
      D = g.L.filter(f => f.art !== 'mess' && !f.alt),
      A = g.L.filter(f => f.alt),
      nr = new Map(o.B.flatMap(x => x.L).map((f, k) => [f, k])),
      gew = g.L.filter(f => HL.sel.has(f.knoten)).length;
    return `<details class="holB"${gew || j === 0 ? ' open' : ''}><summary><b>${esc(g.titel || tag(g.t))}</b><small class="mut">${[g.titel && g.t && g.titel !== g.t && tag(g.t), D.length && (D.length === 1 ? '1 Dokument' : D.length + ' Dokumente'), M.length && (M.length === 1 ? '1 Messdatei' : M.length + ' Messdateien')].filter(Boolean).join(', ')}${o.V.b === g ? ' · <em>Vorschlag: ' + o.V.grund + '</em>' : ''}</small></summary><ul class="holL">${D.map(f => zeile(f, nr.get(f))).join('')}${
      M.length > 3
        ? `<li><label class="chk"><input type="checkbox" data-satz="${j}"${M.every(f => HL.sel.has(f.knoten)) ? ' checked' : ''}><span><b>Alle ${M.length} Messdateien</b><small class="mut">${esc(M[0].name)} bis ${esc(M[M.length - 1].name)}</small></span></label></li>`
        : M.map(f => zeile(f, nr.get(f))).join('')
    }</ul>${A.length ? `<details class="holA"><summary>${A.length === 1 ? '1 ältere Fassung' : A.length + ' ältere Fassungen'}</summary><ul class="holL">${A.map(f => zeile(f, nr.get(f))).join('')}</ul></details>` : ''}</details>`;
  };
  b.innerHTML = `<div class="holQ"><span class="abi ${HL.h ? (HL.ok ? 'ok' : 'no') : ''}"></span><span><b>${HL.h ? esc(HL.h.name) : 'Noch kein Ordner gewählt'}</b><small class="mut">${HL.h ? (HL.ok ? 'Verbunden, nur lesen' : 'Der Browser fragt beim Suchen nach dem Zugriff') : 'Wähle den obersten Ordner, in dem eure Berichte liegen'}</small></span><button class="sm" data-q="1">${HL.h ? 'Ändern' : 'Ordner wählen'}</button></div>
  <div class="rf" style="margin-top:12px"><div><label for="holAnl">Anlagennummer</label><input id="holAnl" autocomplete="off" value="${esc(anl)}"></div><div><label for="holPrj">Projektnummer</label><input id="holPrj" autocomplete="off" value="${esc(prj)}" placeholder="falls bekannt"></div></div>
  ${HL.lauf ? `<div class="holW" role="status"><div class="warten"></div><p id="holLauf">${HL.lauf === 'lade' ? 'Lese und werte aus …' : 'Suche …'}</p>${HL.lauf === 'suche' ? '<button class="sm" id="holStop">Abbrechen</button>' : ''}</div>` : `<button class="${r ? '' : 'pri'}" id="holGo" style="width:100%;margin-top:10px">${r ? 'Neu suchen' : 'Suchen'}</button>`}
  ${HL.msg ? `<p class="msg" role="status" style="margin-top:8px">${esc(HL.msg)}</p>` : ''}
  ${
    r
      ? `${r.O.length > 1 ? `<label for="holO" style="margin-top:12px">${r.O.length} Ordner passen</label><select id="holO">${r.O.map((x, k) => `<option value="${k}"${k === HL.i ? ' selected' : ''}>${esc(x.pfad.join(' › '))}</option>`).join('')}</select>` : o ? `<p class="mut" style="margin:12px 0 4px">${esc(o.pfad.join(' › '))}</p>` : ''}${r.unsicher ? '<p class="note">Die Projektnummer steht in keinem dieser Ordner. Bitte prüfe, ob es die richtige Anlage ist.</p>' : ''}${r.nurPrj ? '<p class="note">Einen Ordner für die Anlage gibt es nicht. Das hier ist der Ordner des Projekts.</p>' : ''}${o ? o.B.slice(0, 12).map(besuch).join('') : ''}${o && o.B.length > 12 ? `<p class="mut">und ${o.B.length - 12} ältere Besuche</p>` : ''}${n || (o && o.D.length) ? `<button class="pri" id="holTake" style="width:100%;margin-top:10px"${n ? '' : ' disabled'}>${n ? (n === 1 ? '1 Datei auswerten' : n + ' Dateien auswerten') : 'Nichts ausgewählt'}</button>` : ''}${r.gelernt ? '<button class="ghost sm" id="holGanz" style="width:100%;margin-top:6px">Im ganzen Ordner suchen</button>' : ''}${r.abbruch ? `<p class="note">${r.abbruch === 'max' ? 'Der Ordner ist sehr groß. Nach ' + r.n + ' Ordnern hat die App aufgehört. Wähle einen Ordner weiter unten.' : 'Suche abgebrochen, die Liste kann unvollständig sein.'}</p>` : ''}${r.zu.length ? `<details class="holA"><summary>${r.zu.length === 1 ? '1 Ordner war nicht lesbar' : r.zu.length + ' Ordner waren nicht lesbar'}</summary><p class="mut">${esc(r.zu.slice(0, 20).join(', '))}</p></details>` : ''}`
      : '<p class="mut" style="margin-top:10px">Die App durchsucht den Ordner, sortiert die Funde nach Besuchen und wählt den neuesten vor. Sie liest nur. Gespeichert oder abgeglichen wird davon nichts.</p>'
  }`;
}
$('holBox').onclick = async e => {
  const t = e.target;
  if (t.closest('[data-q]')) return holQuelle();
  if (t.id === 'holGo') return holSuchen();
  if (t.id === 'holGanz') return holSuchen(true);
  if (t.id === 'holStop') {
    HL.stop = true;
    t.disabled = true;
    return;
  }
  if (t.id === 'holTake') return holUeber();
};
$('holBox').addEventListener('keydown', e => {
  if (e.key === 'Enter' && /^hol(Anl|Prj)$/.test(e.target.id)) {
    e.preventDefault();
    e.target.blur();
    holSuchen();
  }
});
$('holBox').addEventListener('input', e => {
  if (e.target.id === 'holAnl') HL.anl = e.target.value.trim();
  if (e.target.id === 'holPrj') HL.prj = e.target.value.trim();
});
$('holBox').onchange = e => {
  const t = e.target,
    D = t.dataset,
    o = HL.res && HL.res.O[HL.i];
  if (t.id === 'holO') {
    HL.i = +t.value;
    holWahl();
    return renderHol();
  }
  if (!o) return;
  const F = D.sel != null ? [o.B.flatMap(b => b.L)[+D.sel]] : D.satz != null ? o.B[+D.satz].L.filter(f => f.art === 'mess') : [];
  if (!F.length) return;
  for (const f of F) t.checked ? HL.sel.add(f.knoten) : HL.sel.delete(f.knoten);
  const n = holSel().length,
    b = $('holTake');
  b.disabled = !n;
  b.textContent = n ? (n === 1 ? '1 Datei auswerten' : n + ' Dateien auswerten') : 'Nichts ausgewählt';
};
