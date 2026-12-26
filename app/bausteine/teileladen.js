/* Service Tool – Ersatzteile aus einem Dokument: PDF, Word, Excel, CSV oder Foto auf dem Gerät lesen, prüfen lassen, übernehmen.
   Gelesen wird nur ein Vorschlag. In die Liste kommt erst, was der Nutzer mit „Übernehmen“ bestätigt. */
window.IMSTeileLaden = (() => {
  'use strict';
  const $ = i => document.getElementById(i),
    esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
    TL = window.IMSTeileliste,
    ART = '.pdf,.docx,.xlsx,.csv,.txt,.tsv,image/*,application/pdf',
    SEITEN = 12,
    gl = s =>
      String(s || '')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]/gu, ''),
    RANG = { b: 0, o: 1, v: 2 };
  let H;
  // Foto verkleinern: 2600 Punkte reichen für kleine Schrift, mehr kostet nur Speicher
  async function foto(f) {
    let b;
    try {
      b = await createImageBitmap(f);
    } catch (e) {
      throw new IMSFehler('Das Foto lässt sich nicht öffnen');
    }
    const z = Math.min(1, 2600 / Math.max(b.width, b.height)),
      c = document.createElement('canvas');
    c.width = Math.round(b.width * z);
    c.height = Math.round(b.height * z);
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(b, 0, 0, c.width, c.height);
    b.close?.();
    return jpg(c);
  }
  const jpg = async c => {
    const y = new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9))).arrayBuffer());
    c.width = c.height = 0;
    return y;
  };
  // Texterkennung braucht einmalig Dateien: vorher fragen
  async function darf() {
    const LS = window.IMSLesen;
    return (
      (await LS.bereit()) ||
      (await H.ask(
        'Texterkennung laden?',
        `<p>Zum Auslesen braucht die App einmalig etwa ${LS.MB} MB. Danach geht es auch ohne Internet. Deine Dokumente bleiben auf dem Gerät.</p>`,
        [
          ['ok', 'Laden', 'pri'],
          ['x', 'Abbrechen']
        ]
      )) === 'ok'
    );
  }
  // Ergebnis: L Teile, R alle Zeilen, bild Seitenbilder zum Vergleichen, un unsicher gelesene Wörter
  async function lesen(f, sag, lauf) {
    const n = f.name || '',
      o = { L: [], R: [], bild: [], un: [], ocr: false, hin: '' },
      nimm = (R, fest) => {
        o.R.push(...R);
        o.L.push(...TL.lese(R, fest));
      },
      erkennen = async B => {
        o.ocr = true;
        for (const [i, b] of B.entries()) {
          if (!lauf()) return;
          const q = await IMSLesen.zeilen(b, t => sag(B.length > 1 ? 'Lese Seite ' + (i + 1) + ' von ' + B.length + ' …' : t));
          o.un.push(...q.un);
          nimm(q.R, false);
        }
      };
    if (/^image\//.test(f.type) || /\.(jpe?g|png|heic|heif|webp)$/i.test(n)) {
      const b = await foto(f);
      o.bild.push(b);
      if (!(await darf())) return null;
      dialog(lauf);
      await erkennen([b]);
      return o;
    }
    const y = new Uint8Array(await f.arrayBuffer());
    if (/\.pdf$/i.test(n) || f.type === 'application/pdf') {
      const p = await IMSAna.pdfZeilen(y);
      if (p.n) {
        nimm(p.R, false);
        return o;
      }
      // Eingescannt: Seiten als Bild lesen
      const N = Math.min(p.seiten, SEITEN);
      if (!(await darf())) return null;
      dialog(lauf);
      for (let i = 1; i <= N && lauf(); i++) {
        sag('Lese Seite ' + i + ' von ' + N + ' …');
        const b = await jpg(await IMSAna.pdfBild(y, i, 2400));
        if (o.bild.length < 3) o.bild.push(b);
        const q = await IMSLesen.zeilen(b);
        o.ocr = true;
        o.un.push(...q.un);
        nimm(q.R, false);
      }
      if (p.seiten > N) o.hin = 'Gelesen wurden die ersten ' + N + ' Seiten.';
      return o;
    }
    if (/\.docx$/i.test(n)) {
      const S = await IMSAna.docxSecs(y),
        T = S.flatMap(s => s.tabs);
      for (const t of T) {
        o.R.push(...t);
        if (t.some(z => TL.spalten(z.map(c => ({ t: c }))))) o.L.push(...TL.lese(t, true));
      }
      if (!o.L.length) nimm(S.flatMap(s => s.rows.map(r => r.cells || [r.t])), false);
      else o.R.unshift(...S.flatMap(s => s.rows.map(r => r.cells || [r.t])));
      return o;
    }
    if (/\.xlsx$/i.test(n)) {
      const R = await H.xlsx(y.buffer, async B => {
        const v = await H.ask(
          'Welches Blatt enthält die Teile?',
          `<p class="mut">${esc(n)}</p>`,
          [...B.slice(0, 8).map((q, i) => [String(i), q, i ? '' : 'pri']), ['x', 'Abbrechen']]
        );
        return v == null || v === 'x' ? -1 : +v;
      });
      if (!R) return null;
      nimm(R, true);
      return o;
    }
    if (/\.(csv|txt|tsv)$/i.test(n)) {
      const R = H.csv(H.text(y.buffer)),
        tab = R.some(z => TL.spalten(z.map(c => ({ t: c }))));
      nimm(R, tab);
      return o;
    }
    throw new IMSFehler(
      /\.(doc|xls)$/i.test(n)
        ? 'Dieses alte Format kann die App nicht lesen. Speichere die Datei als docx, xlsx oder PDF'
        : 'Diese Dateiart kann die App nicht lesen. Es gehen PDF, Word, Excel, CSV und Fotos'
    );
  }
  let zuFn = null;
  function dialog() {
    H.full(
      'Dokument auslesen',
      '<p id="tlS" role="status">Einen Moment …</p><div class="warten"></div>',
      [['Abbrechen', '', () => H.closeFull()]],
      () => zuFn && zuFn()
    );
  }
  async function laden(f, i, N) {
    let zu = false;
    zuFn = () => (zu = true);
    const t = H.trip(),
      lauf = () => !zu && H.trip() === t,
      sag = s => {
        const e = $('tlS');
        if (e) e.textContent = s;
      };
    dialog();
    let o;
    try {
      o = await lesen(f, sag, lauf);
    } catch (e) {
      if (lauf())
        await new Promise(r =>
          H.full('Dokument auslesen', `<p>${esc(f.name)}: ${esc(fehlerText(e))}.</p>`, [['Schließen', 'pri', () => H.closeFull()]], r)
        );
      return;
    }
    if (!lauf()) return;
    if (!o) return H.closeFull();
    const un = o.un.map(gl).filter(x => x.length > 2);
    for (const x of o.L)
      if (un.length && un.some(u => gl(x.n + x.nr + x.sn).includes(u))) x.w.push('Schrift unsicher gelesen');
    return pruefen(f, o, t, i, N);
  }
  // Steht das Teil schon in der Liste? Gleiche Teilenummer zählt, ohne Nummer die gleiche Bezeichnung
  const schon = (t, x, e) =>
    (t.et || []).find(q => (!e || !q.e || q.e === e) && (x.nr && q.nr ? gl(q.nr) === gl(x.nr) : gl(q.n) === gl(x.n) && !!gl(x.n)));
  const zahl = m => String(m).replace('.', ',');
  function zeile(x, i, t) {
    const a = schon(t, x, x.e),
      w = [...x.w],
      feld = (k, l, v, z) =>
        `<div${z ? ` class="${z}"` : ''}><label for="tl${k}${i}">${l}</label><input id="tl${k}${i}" data-k="${k}" autocomplete="off"${k === 'm' ? ' inputmode="decimal"' : ''} value="${esc(v)}"></div>`;
    if (a)
      w.unshift(
        gl(a.m) === gl(zahl(x.m)) ? 'Steht schon in der Liste, wird ergänzt' : `In der Liste steht Menge ${a.m}, sie bleibt so`
      );
    return `<li data-i="${i}"${x.w.length ? ' class="un"' : ''}><label class="chk"><input type="checkbox" data-k="an"${x.an ? ' checked' : ''}><span>Teil ${i + 1}</span></label>${feld('n', 'Bezeichnung', x.n)}<div class="rf">${feld('nr', 'Teilenummer', x.nr)}${feld('m', 'Menge', zahl(x.m))}</div>${feld('sn', 'Seriennummer', x.sn)}${w.length ? `<p class="tlw">${w.map(q => `<span>${esc(q)}</span>`).join('')}</p>` : ''}</li>`;
  }
  function pruefen(f, o, t, nr, N) {
    const A = H.anlagen(),
      leer = !o.L.length,
      P = o.L.map(x => ({ ...x, an: true })),
      url = o.bild.map(b => URL.createObjectURL(new Blob([b], { type: 'image/jpeg' }))),
      st = TL.bestellt(o.R) ? 'o' : 'b',
      ziel = H.berichtFeld();
    if (leer) P.push({ n: '', nr: '', sn: '', m: 1, w: [], an: true });
    return new Promise(fertig => {
      const liste = () => {
          $('tlL').innerHTML = P.map((x, i) => zeile(x, i, t)).join('');
          zahlen();
        },
        zahlen = () => {
          const n = P.filter(x => x.an).length,
            b = $('fuB').lastElementChild;
          b.textContent = n === 1 ? '1 Teil übernehmen' : n + ' Teile übernehmen';
          b.disabled = !n;
        },
        seg = i => $(i).querySelector('[aria-pressed=true]').dataset.s;
      H.full(
        N > 1 ? 'Bitte prüfen (' + nr + ' von ' + N + ')' : 'Bitte prüfen',
        `<p class="${leer || o.ocr ? 'note' : 'mut'}">${
          leer
            ? 'In „' + esc(f.name) + '“ war keine Teileliste erkennbar. Du kannst die Teile hier selbst eintragen.'
            : (P.length === 1 ? '1 Teil' : P.length + ' Teile') +
              ' in „' +
              esc(f.name) +
              '“ gefunden. ' +
              (o.ocr
                ? 'Der Text stammt aus einem Bild. Vergleiche Teilenummern und Mengen genau: 0 und O oder 1 und I werden leicht verwechselt.'
                : 'Vergleiche kurz mit dem Dokument und nimm den Haken weg, wo ein Teil nicht gebraucht wird.')
        }${o.hin ? ' ' + esc(o.hin) : ''}</p><label id="tlStL">Status für alle</label><div class="seg" id="tlSt" role="group" aria-labelledby="tlStL">${Object.entries(
          H.ST
        )
          .map(([k, n]) => `<button data-s="${k}" aria-pressed="${k === st}">${n}</button>`)
          .join(
            ''
          )}</div>${A.length > 1 ? `<label for="tlE">Anlage</label><select id="tlE">${A.map(a => `<option value="${esc(a.id)}"${a.id === H.S().eid ? ' selected' : ''}>${esc(a.n)}</option>`).join('')}</select>` : ''}<ul class="tei" id="tlL"></ul><button class="sm" id="tlP">Weitere Zeile</button>${ziel ? `<label class="chk"><input type="checkbox" id="tlB" checked><span>Auch in den Bericht schreiben, unter „${esc(ziel)}“</span></label>` : ''}<label class="chk"><input type="checkbox" id="tlD" checked><span>Dokument beim Auftrag aufheben. Es kommt im Projekt in den Ordner „Ersatzteile“.</span></label><div class="msg" id="tlF" role="alert"></div>${url.map((u, i) => `<img class="belb" alt="Bild ${i + 1} des Dokuments" src="${u}">`).join('')}`,
        [
          ['Verwerfen', '', () => H.closeFull()],
          ['Übernehmen', 'pri', ok]
        ],
        () => {
          url.forEach(u => URL.revokeObjectURL(u));
          fertig();
        }
      );
      const e1 = $('tlE') ? $('tlE').value : (A[0] || {}).id;
      for (const x of P) x.e = e1;
      liste();
      $('tlSt').onclick = e => {
        const b = e.target.closest('[data-s]');
        if (b) for (const q of $('tlSt').children) q.setAttribute('aria-pressed', q === b);
      };
      if ($('tlE'))
        $('tlE').onchange = () => {
          for (const x of P) x.e = $('tlE').value;
          liste();
        };
      $('tlP').onclick = () => {
        P.push({ n: '', nr: '', sn: '', m: 1, w: [], an: true, e: $('tlE') ? $('tlE').value : e1 });
        liste();
        $('tln' + (P.length - 1)).focus();
      };
      $('tlL').oninput = $('tlL').onchange = e => {
        const k = e.target.dataset.k,
          li = e.target.closest('li');
        if (!k || !li) return;
        const x = P[+li.dataset.i];
        if (k === 'an') x.an = e.target.checked;
        else x[k] = e.target.value;
        if (k === 'n' || k === 'm') e.target.classList.remove('miss');
        zahlen();
      };
      async function ok() {
        const W = P.filter(x => x.an),
          sag = (i, k, s) => {
            $('tlF').textContent = s;
            const q = $('tl' + k + i);
            q.classList.add('miss');
            q.focus();
          };
        for (const x of W) {
          const i = P.indexOf(x),
            m = /^\s*\d+([.,]\d+)?\s*$/.test(x.m) ? parseFloat(String(x.m).replace(',', '.')) : 0;
          if (!x.n.trim() && !x.nr.trim()) return sag(i, 'n', 'Bei Teil ' + (i + 1) + ' fehlt die Bezeichnung.');
          if (!(m > 0)) return sag(i, 'm', 'Bei Teil ' + (i + 1) + ' muss die Menge eine Zahl über 0 sein.');
          x.q = m;
        }
        const b = $('fuB').lastElementChild;
        if (b.disabled || H.trip() !== t) return;
        b.disabled = true;
        const s = seg('tlSt'),
          auf = $('tlD').checked,
          ber = $('tlB') && $('tlB').checked,
          vor = structuredClone([t.et || [], t.etd || []]);
        let datei = null;
        if (auf && !(t.etd || []).some(d => d.name === f.name && d.size === f.size))
          try {
            datei = { id: IMSKrypto.kennung(20), name: f.name || 'Foto.jpg', size: f.size };
            const y = new Uint8Array(await f.arrayBuffer());
            await H.queue(() => H.putB('x:' + datei.id, y));
          } catch (e) {
            b.disabled = false;
            $('tlF').textContent = 'Das Dokument konnte nicht gespeichert werden: ' + fehlerText(e) + '.';
            return;
          }
        const E = (t.et = t.et || []);
        let neu = 0,
          erg = 0;
        for (const x of W) {
          const y = { n: x.n.trim() || x.nr.trim(), nr: x.nr.trim(), sn: x.sn.trim() },
            a = schon(t, y, x.e);
          if (a) {
            // Vorhandenes bleibt, nur Leeres wird ergänzt. Der Status geht nur vorwärts
            a.nr = a.nr || y.nr;
            a.sn = a.sn || y.sn;
            if (RANG[s] > RANG[a.s]) a.s = s;
            if (a.s === 'v' && !a.d) a.d = H.heute();
            erg++;
          } else {
            E.push({
              id: 't' + Date.now().toString(36) + IMSKrypto.kennung(3),
              ...y,
              m: zahl(x.q),
              s,
              e: x.e,
              ...(s === 'v' ? { d: H.heute() } : {})
            });
            neu++;
          }
        }
        if (datei) (t.etd = t.etd || []).push(datei);
        H.saveW();
        H.merken();
        const zur = ber ? H.bericht() : null;
        H.closeFull();
        H.zeig();
        H.weg(
          [neu && (neu === 1 ? '1 Teil eingetragen' : neu + ' Teile eingetragen'), erg && erg + ' ergänzt'].filter(Boolean).join(', '),
          () => {
            [t.et, t.etd] = structuredClone(vor);
            if (datei) H.queue(() => H.kdel('x:' + datei.id));
            H.saveW();
            H.merken();
            if (zur) zur();
            H.zeig();
          }
        );
      }
    });
  }
  return {
    attach: h => (H = h),
    ART,
    async start(F) {
      for (const [i, f] of F.entries()) await laden(f, i + 1, F.length);
    }
  };
})();
