/* Service Tool – Ordner-Assistent (nur Laptop): einen Quellordner nach einer gelernten Regel ablaufen, die passenden alten
   Berichte, Checklisten und Messwerttabellen finden, in einer Liste zur Bestätigung zeigen und die ausgewählten direkt in die
   Auswertung geben (offene Punkte übernehmen, alte und neue Messwerte vergleichen). Danach werden die Quelldateien restlos verworfen:
   Die Rohdaten liegen nur im Arbeitsspeicher, nichts wird auf die Platte oder in die App-Daten geschrieben, abgeglichen oder exportiert,
   und das erzeugte Dokument trägt keinen Hinweis auf die Herkunft. Die gelernte Regel liegt getrennt und verschlüsselt (Schlüssel „hol“),
   die nur der Assistent öffnet; sie ist nicht Teil von Abgleich, Sicherung oder Datenschutz-Auskunft. Der Quellordner ist nur zum Lesen geöffnet. */
const HL = { h: null, ok: false, msg: '', res: null, sel: {}, lauf: false, regel: null };
const HOLD = 'showDirectoryPicker' in window;
const BER = ['pdf', 'docx', 'dotx'],
  MESS = ['csv', 'txt', 'tsv', 'xlsx'];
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
const holRegel = () => (HL.regel = HL.regel || { schritte: [{ art: 'name', wert: '' }, { art: 'nummer' }], arten: [...BER], eine: true });
const holSave = () => {
  if (KEY) queue(() => putJ('hol', HL.regel));
};
function holSetz(m) {
  HL.regel = m;
  holSave();
  renderHol();
}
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
    if (r && Array.isArray(r.schritte)) HL.regel = r;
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
    HL.msg = 'Quelle „' + h.name + '“ verbunden (nur lesen).';
    HL.res = null;
  } catch (e) {
    if (e.name !== 'AbortError') HL.msg = 'Der Ordner konnte nicht verbunden werden: ' + fehlerText(e);
  }
  renderHol();
}
const holNummern = () => [...document.querySelectorAll('#holBox input[id^="holN"]')];
function holLeeren() {
  for (const el of holNummern()) el.value = '';
  HL.res = null;
  HL.sel = {};
}
async function holSuchen() {
  if (!W_ || HL.lauf) return;
  const m = holRegel();
  if (!HL.h) {
    HL.msg = 'Wähle zuerst den Quellordner.';
    return renderHol();
  }
  if (!(await holRecht())) {
    HL.msg = 'Der Browser hat den Zugriff auf den Ordner nicht erlaubt.';
    return renderHol();
  }
  const werte = m.schritte.filter(s => s.art === 'nummer').map((s, i) => ((document.getElementById('holN' + i) || {}).value || '').trim());
  HL.lauf = true;
  HL.msg = 'Suche …';
  HL.res = null;
  renderHol();
  try {
    const r = await IMSHolen.suche(holNode(HL.h), m.schritte, werte, { arten: m.arten, jeGruppe: m.eine !== false, tiefe: 8 });
    if (!KEY) return;
    if (r.fehler) {
      HL.msg = r.fehler;
      HL.res = null;
    } else {
      HL.res = r.dateien;
      HL.sel = {};
      r.dateien.forEach((_, i) => (HL.sel[i] = true));
      HL.msg = r.dateien.length
        ? r.dateien.length + (r.dateien.length === 1 ? ' Datei gefunden' : ' Dateien gefunden') + (m.eine !== false && r.alle > r.dateien.length ? ' (nur die neueste je Name)' : '') + '.'
        : 'Im Zielordner wurde nichts Passendes gefunden.';
    }
  } catch (e) {
    HL.msg = 'Suche fehlgeschlagen: ' + fehlerText(e);
  } finally {
    HL.lauf = false;
    renderHol();
  }
}
// Ausgewählte Dateien direkt in die Auswertung geben und danach restlos verwerfen
async function holUeber() {
  if (!W_ || !KEY) return;
  if (!trip() || !S.points.length) {
    HL.msg = 'Öffne zuerst den Auftrag bzw. das Dokument, in das du übernehmen willst.';
    return renderHol();
  }
  const sel = (HL.res || []).filter((_, i) => HL.sel[i]);
  if (!sel.length) return;
  HL.lauf = true;
  HL.msg = 'Lade und werte aus …';
  renderHol();
  await altLoad();
  let ber = 0,
    mess = 0;
  const err = [];
  for (const node of sel) {
    let f = null;
    try {
      f = await node.knoten.datei(); // nur im Arbeitsspeicher
      const e = (f.name.match(/\.([a-z0-9]+)$/i) || [])[1];
      if (e && MESS.includes(e.toLowerCase())) {
        await altFile(f, 'mess', true);
        mess++;
      } else if (e && BER.includes(e.toLowerCase())) {
        await altFile(f, '', true);
        ber++;
      } else throw new IMSFehler('nur Berichte, Checklisten oder Messwerttabellen');
    } catch (e) {
      err.push((f ? f.name : node.name) + ': ' + fehlerText(e));
    }
    f = null; // Rohdaten freigeben
  }
  if (!KEY) return;
  altSave();
  // Herkunft hart trennen: Nummern und Fundliste weg, Regel und Quellordner bleiben
  holLeeren();
  HL.lauf = false;
  HL.msg =
    ber || mess
      ? 'Ausgewertet und die Quelldateien verworfen – nur dein Dokument bleibt.' + (err.length ? ' Nicht geladen: ' + err.join(' ') : '')
      : 'Nichts übernommen.' + (err.length ? ' ' + err.join(' ') : '');
  renderHol();
  renderAll();
  if (ber || mess) openAlt();
}
function renderHol() {
  const b = $('holBox');
  if (!b || !W_) return;
  if (!HOLD || !LAP.matches) {
    b.innerHTML = '<p class="mut">Der Ordner-Assistent läuft am Laptop mit Chrome oder Edge. Dort findet er alte Berichte, Checklisten und Messwerte in deinen Ordnern und gibt sie direkt in die Auswertung – offene Punkte übernehmen, Messwerte vergleichen.</p>';
    return;
  }
  const m = holRegel(),
    schr = m.schritte
      .map(
        (s, i) =>
          `<div class="holR" data-i="${i}"><select data-art>${[['name', 'Fester Ordner'], ['nummer', 'Nummer, die ich eingebe']]
            .map(([v, t]) => `<option value="${v}"${s.art === v ? ' selected' : ''}>${t}</option>`)
            .join('')}</select>${s.art === 'name' ? `<input data-wert placeholder="Ordnername" value="${esc(s.wert || '')}" autocomplete="off">` : '<span class="mut holN">Nummer unten</span>'}<button class="iconbtn" data-up aria-label="nach oben"${i ? '' : ' disabled'}>↑</button><button class="iconbtn" data-del aria-label="entfernen">✕</button></div>`
      )
      .join(''),
    nums = m.schritte.filter(s => s.art === 'nummer'),
    numIn = nums
      .map((s, i) => `<div><label for="holN${i}">${nums.length > 1 ? i + 1 + '. ' : ''}Nummer</label><input id="holN${i}" inputmode="numeric" autocomplete="off" value=""></div>`)
      .join(''),
    art = [['ber', 'Berichte & Checklisten'], ['mess', 'Messwerte']]
      .map(
        ([v, t]) =>
          `<label class="chk sm"><input type="checkbox" data-typ="${v}"${(v === 'ber' ? m.arten.includes('pdf') : m.arten.includes('csv')) ? ' checked' : ''}><span>${t}</span></label>`
      )
      .join(''),
    res = HL.res
      ? HL.res.length
        ? `<ul class="holL">${HL.res.map((f, i) => `<li><label class="chk"><input type="checkbox" data-sel="${i}"${HL.sel[i] ? ' checked' : ''}><span><b>${esc(f.name)}</b><small class="mut">${esc((f.pfad || []).join(' › '))}</small></span></label></li>`).join('')}</ul><button class="pri" id="holTake" style="width:100%;margin-top:8px"${HL.lauf ? ' disabled' : ''}>Laden und auswerten (${Object.values(HL.sel).filter(Boolean).length})</button>`
        : ''
      : '';
  b.innerHTML = `<div class="holQ"><span class="abi ${HL.h ? (HL.ok ? 'ok' : 'no') : ''}"></span><span><b>${HL.h ? esc(HL.h.name) : 'Kein Quellordner'}</b><small class="mut">${HL.h ? (HL.ok ? 'Verbunden, nur lesen' : 'Nach einem Neustart erneut erlauben') : 'Einmal wählen – zum Beispiel den Hauptordner mit allen Projekten'}</small></span><button class="sm" data-q>${HL.h ? 'Ordner wechseln' : 'Quelle wählen'}</button></div>
  <p class="mut" style="margin:10px 0 2px">Die gefundenen Dateien dienen nur der Auswertung am Laptop. Sie werden nicht gespeichert, nicht abgeglichen und nach dem Auswerten verworfen.</p>
  <p class="mut" style="margin:8px 0 4px"><b>Weg zu den Dateien</b> – von oben nach unten. Zuletzt sucht die App weiter nach unten nach den Dateien.</p>
  <div class="holS">${schr}</div>
  <div class="row" style="margin-top:6px"><button class="sm" data-add="name">+ Fester Ordner</button><button class="sm" data-add="nummer">+ Nummer</button></div>
  <p class="mut" style="margin:10px 0 2px">Welche Dateien?</p><div class="row">${art}<label class="chk sm"><input type="checkbox" data-eine${m.eine !== false ? ' checked' : ''}><span>Nur die neueste je Name</span></label></div>
  ${numIn ? `<div class="rf" style="margin-top:8px">${numIn}</div>` : '<p class="mut">Füge oben mindestens einen Schritt „Nummer“ hinzu.</p>'}
  <button class="pri" id="holGo" style="width:100%;margin-top:10px"${HL.lauf ? ' disabled' : ''}>Dateien suchen</button>
  ${HL.msg ? `<p class="msg" role="status" style="margin-top:8px">${esc(HL.msg)}</p>` : ''}
  ${res}`;
}
// Bedienung im Assistenten
$('holBox').onclick = async e => {
  const t = e.target;
  if (t.closest('[data-q]')) return holQuelle();
  if (t.id === 'holGo') return holSuchen();
  if (t.id === 'holTake') return holUeber();
  const add = t.closest('[data-add]');
  if (add) {
    const m = holRegel();
    m.schritte.push(add.dataset.add === 'nummer' ? { art: 'nummer' } : { art: 'name', wert: '' });
    return holSetz(m);
  }
  const row = t.closest('.holR');
  if (row) {
    const i = +row.dataset.i,
      m = holRegel();
    if (t.closest('[data-del]')) {
      m.schritte.splice(i, 1);
      if (!m.schritte.length) m.schritte.push({ art: 'nummer' });
      return holSetz(m);
    }
    if (t.closest('[data-up]') && i) {
      [m.schritte[i - 1], m.schritte[i]] = [m.schritte[i], m.schritte[i - 1]];
      return holSetz(m);
    }
  }
};
$('holBox').onchange = e => {
  const t = e.target,
    m = holRegel();
  if (t.matches('[data-sel]')) {
    HL.sel[+t.dataset.sel] = t.checked;
    const bt = $('holTake');
    if (bt) bt.textContent = 'Laden und auswerten (' + Object.values(HL.sel).filter(Boolean).length + ')';
    return;
  }
  if (t.matches('[data-eine]')) {
    m.eine = t.checked;
    return holSetz(m);
  }
  if (t.matches('[data-typ]')) {
    const ber = $('holBox').querySelector('[data-typ="ber"]').checked,
      me = $('holBox').querySelector('[data-typ="mess"]').checked;
    let arten = [];
    if (ber) arten.push(...BER);
    if (me) arten.push(...MESS);
    m.arten = arten.length ? arten : [...BER];
    return holSetz(m);
  }
  const row = t.closest('.holR');
  if (row) {
    const i = +row.dataset.i;
    if (t.matches('[data-art]')) {
      m.schritte[i] = t.value === 'nummer' ? { art: 'nummer' } : { art: 'name', wert: '' };
      return holSetz(m);
    }
    if (t.matches('[data-wert]')) {
      m.schritte[i].wert = t.value;
      holSave();
    }
  }
};
