/* Service Tool – Ersatzteilliste je Auftrag: erfassen, Bestellliste, in den Bericht, verbaute Teile je Anlage. */
window.IMSTeile = (() => {
  'use strict';
  const $ = i => document.getElementById(i),
    esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
    ST = { b: 'bestellen', o: 'bestellt', v: 'eingebaut' };
  let H;
  const L = () => {
      const t = H.trip();
      return (t && t.et) || [];
    },
    anl = () => H.anlagen();
  function zeig() {
    const b = $('etCard'),
      t = H.trip();
    b.hidden = !t || !t.docs.length;
    if (b.hidden) {
      b.innerHTML = '';
      return;
    }
    const E = L(),
      A = anl(),
      n = E.filter(x => x.s === 'b').length;
    b.innerHTML = `<div class="mh"><h2>Ersatzteile</h2><button class="sm" data-et="neu">Teil eintragen</button></div><label class="drop etd">Dokument laden<input type="file" id="etF0" multiple accept="${IMSTeileLaden.ART}"></label><p class="mut">Lieferschein, Angebot, Teileliste oder Foto. Die App trägt die Teile in die Zeilen ein, du prüfst sie vorher.</p>${E.length ? `<ul class="etl">${E.map((x, i) => `<li><button data-et="${i}"><b>${esc(x.m)} × ${esc(x.n)}</b><small>${esc([x.nr && 'Nr. ' + x.nr, x.sn && 'Serie ' + x.sn, A.length > 1 && (A.find(a => a.id === x.e) || {}).n].filter(Boolean).join(', ')) || 'ohne Teilenummer'}</small></button><button class="sm st ${x.s}" data-st="${i}" aria-label="Status von ${esc(x.n)}: ${ST[x.s]}, antippen zum Weiterschalten">${ST[x.s]}</button></li>`).join('')}</ul><div class="row">${n ? `<button data-et="xl">Bestellliste (${n})</button>` : ''}<button data-et="txt">In den Bericht</button></div>` : '<p class="mut">Trag hier ein, was bestellt oder eingebaut wurde. Daraus macht die App eine Bestellliste und merkt sich eingebaute Teile bei der Anlage.</p>'}${(t.etd || []).length ? `<h3>Dokumente</h3><ul class="etl">${t.etd.map((d, i) => `<li><button data-dok="${i}"><b>${esc(d.name)}</b><small>${esc(Math.max(1, Math.round(d.size / 1024)) + ' KB')}</small></button></li>`).join('')}</ul>` : ''}<div class="msg" id="etM" role="status"></div>`;
  }
  function form(i) {
    const t = H.trip(),
      neu = i == null,
      x = neu ? { m: 1, s: 'b', e: (anl()[0] || {}).id } : t.et[i],
      A = anl();
    const ok = () => {
      const n = $('etN').value.trim(),
        m = parseFloat($('etA').value.replace(',', '.'));
      if (!n) {
        $('etF').textContent = 'Bitte eintragen, welches Teil es ist.';
        $('etN').focus();
        return;
      }
      if (!(m > 0)) {
        $('etF').textContent = 'Die Menge muss eine Zahl über 0 sein.';
        $('etA').focus();
        return;
      }
      const o = {
        ...x,
        id: x.id || 't' + Date.now().toString(36) + IMSKrypto.kennung(3),
        n,
        nr: $('etR').value.trim(),
        sn: $('etS').value.trim(),
        m: String(m).replace('.', ','),
        s: $('etSt').querySelector('[aria-pressed=true]').dataset.s,
        e: $('etE') ? $('etE').value : x.e
      };
      if (o.s === 'v' && !o.d) o.d = H.heute();
      if (neu) (t.et = t.et || []).push(o);
      else t.et[i] = o;
      H.saveW();
      H.closeFull();
      merken();
      zeig();
      H.haken('Gespeichert');
    };
    H.full(
      neu ? 'Ersatzteil eintragen' : 'Ersatzteil ändern',
      `<label for="etN">Bezeichnung</label><input id="etN" autocomplete="off" value="${esc(x.n || '')}" placeholder="zum Beispiel Röntgenröhre"><div class="rf"><div><label for="etR">Teilenummer</label><input id="etR" autocomplete="off" value="${esc(x.nr || '')}"></div><div><label for="etA">Menge</label><input id="etA" inputmode="decimal" value="${esc(x.m)}"></div></div><label for="etS">Seriennummer (falls vorhanden)</label><input id="etS" autocomplete="off" value="${esc(x.sn || '')}">${A.length > 1 ? `<label for="etE">Anlage</label><select id="etE">${A.map(a => `<option value="${esc(a.id)}"${a.id === x.e ? ' selected' : ''}>${esc(a.n)}</option>`).join('')}</select>` : ''}<label>Status</label><div class="seg" id="etSt" role="group" aria-label="Status">${Object.entries(
        ST
      )
        .map(([k, n]) => `<button data-s="${k}" aria-pressed="${k === x.s}">${n}</button>`)
        .join('')}</div><div class="msg" id="etF" role="alert"></div>`,
      [
        ...(neu
          ? []
          : [
              [
                'Löschen',
                'ghost',
                () => {
                  const w = t.et.splice(i, 1)[0];
                  H.saveW();
                  H.closeFull();
                  merken();
                  zeig();
                  H.weg('Teil gelöscht', () => {
                    t.et.splice(i, 0, w);
                    H.saveW();
                    merken();
                    zeig();
                  });
                }
              ]
            ]),
        ['Speichern', 'pri', ok]
      ]
    );
    $('etSt').onclick = e => {
      const b = e.target.closest('[data-s]');
      if (b) for (const q of $('etSt').children) q.setAttribute('aria-pressed', q === b);
    };
    if (neu) $('etN').focus();
  }
  // Eingebaute Teile stehen bei der Anlage, auch wenn der Auftrag später gelöscht wird
  function merken() {
    const t = H.trip();
    for (const a of anl()) {
      const k = H.akte(a.id);
      if (!k) continue;
      k.teile = (k.teile || []).filter(x => x.t !== t.id);
      for (const x of L())
        if (x.s === 'v' && (x.e === a.id || anl().length === 1))
          k.teile.push({ t: t.id, n: x.n, nr: x.nr, sn: x.sn, m: x.m, d: x.d || H.heute() });
      if (!k.teile.length) delete k.teile;
    }
    H.saveW();
  }
  // Wohin im Bericht? Am besten in eine Ersatzteil-Tabelle, sonst in ein Textfeld
  function feld() {
    const P = H.S().points.filter(q => q.type === 'text' && q.lay !== 'm'),
      g = P.filter(q => q.lay === 'g' && spalten(q).filter(Boolean).length >= 2);
    return (
      g.find(q => /ersatzteil|spare/i.test(q.label)) ||
      P.find(q => /ersatzteil|spare/i.test(q.label)) ||
      g.find(q => /artikel|article|material/i.test(q.label)) ||
      P.find(q => q.lay !== 'g' && /artikel|article|material/i.test(q.label)) ||
      [...P].reverse().find(q => q.lay !== 'g' && /bemerkung|anmerkung|remark|note/i.test(q.label))
    );
  }
  // Tabellenspalten der Vorlage: was gehört in welche Zelle
  const spalten = p => {
    const K = p.cols.map(c => IMSTeileliste.kopf(c));
    if (!K.includes('n')) {
      const i = K.indexOf('art');
      if (i >= 0) K[i] = 'n';
    }
    if (!K.includes('nr')) {
      const i = K.findIndex(k => k === 'art' || k === 'nr2');
      if (i >= 0) K[i] = 'nr';
    }
    return K.map((k, i) => (['n', 'nr', 'm', 'sn', 'pos', 'st'].includes(k) && K.indexOf(k) === i ? k : ''));
  };
  // Schreibt die Teile in den Bericht. Ergebnis: Funktion zum Zurücknehmen, oder null, wenn nichts zu schreiben war
  function bericht() {
    const t = H.trip(),
      en = H.S().lang === 'en',
      W = en ? { b: 'to be ordered', o: 'ordered', v: 'installed' } : { b: 'zu bestellen', o: 'bestellt', v: 'eingebaut' },
      e0 = H.S().eid,
      E = L().filter(x => anl().length < 2 || x.e === e0),
      p = feld();
    if (!p || !E.length) return null;
    const a = H.A(p.id),
      did = H.S().did,
      alt = structuredClone([a.text || '', a.rows || null, a.etz || null, t.ett || '']),
      sichern = () => {
        H.saveW();
        H.saveMeta();
        H.renderAll();
      };
    if (p.lay === 'g' && spalten(p).filter(Boolean).length >= 2) {
      const K = spalten(p),
        z = r => r.join('\u0001'),
        vor = new Set(a.etz || []),
        eigen = H.zeilen(p).filter(r => r.some(c => c.trim()) && !vor.has(z(r))),
        neu = E.map((x, i) =>
          K.map(k =>
            k === 'pos'
              ? String(eigen.length + i + 1)
              : k === 'st'
                ? W[x.s]
                : k === 'n'
                  ? x.n + (x.nr && !K.includes('nr') ? ' (' + (en ? 'part no. ' : 'Nr. ') + x.nr + ')' : '') + (x.sn && !K.includes('sn') ? ', ' + (en ? 'serial no. ' : 'Seriennummer ') + x.sn : '')
                  : k
                    ? x[k] || ''
                    : ''
          )
        );
      a.rows = [...eigen, ...neu];
      a.etz = neu.map(z);
      H.gitter(p);
    } else {
      const s =
          (en ? 'Spare parts: ' : 'Ersatzteile: ') +
          E.map(
            x =>
              x.m +
              ' × ' +
              x.n +
              (x.nr ? ' (' + (en ? 'part no. ' : 'Nr. ') + x.nr + ')' : '') +
              (x.sn ? ', ' + (en ? 'serial no. ' : 'Seriennummer ') + x.sn : '') +
              ', ' +
              W[x.s]
          ).join('; ') +
          '.',
        v = (a.text || '').trim();
      a.text = t.ett && v.includes(t.ett) ? v.replace(t.ett, () => s) : [v, s].filter(Boolean).join('\n');
      t.ett = s;
    }
    sichern();
    return () => {
      if (H.S().did !== did) return;
      const [x, r, z, w] = structuredClone(alt);
      a.text = x;
      if (r) a.rows = r;
      else delete a.rows;
      if (z) a.etz = z;
      else delete a.etz;
      t.ett = w;
      sichern();
    };
  }
  // Aufgehobenes Dokument ansehen oder entfernen
  async function dok(i) {
    const t = H.trip(),
      d = (t.etd || [])[i],
      y = d && (await H.getB('x:' + d.id).catch(() => null));
    if (!d) return;
    const raus = [
        'Entfernen',
        'ghost',
        () => {
          t.etd.splice(i, 1);
          H.queue(() => H.kdel('x:' + d.id));
          H.saveW();
          H.closeFull();
          zeig();
          H.weg('Dokument entfernt', async () => {
            if (y) await H.queue(() => H.putB('x:' + d.id, y));
            (t.etd = t.etd || []).splice(i, 0, d);
            H.saveW();
            zeig();
          });
        }
      ],
      pdf = /\.pdf$/i.test(d.name),
      bild = /\.(jpe?g|png|webp|heic|heif)$/i.test(d.name),
      url = y && bild ? URL.createObjectURL(new Blob([y])) : '';
    H.full(
      d.name,
      !y
        ? '<p class="note">Das Dokument ist auf diesem Gerät noch nicht da.</p>'
        : pdf
          ? '<div id="etV"><p class="mut">PDF wird geöffnet …</p></div>'
          : bild
            ? `<img class="belb" alt="${esc(d.name)}" src="${url}">`
            : '<p>Diese Datei öffnest du nach dem Sichern mit Word oder Excel.</p>',
      [raus, ...(y ? [['Senden oder sichern', 'pri', () => H.download(d.name, y)]] : [])],
      () => url && URL.revokeObjectURL(url)
    );
    if (y && pdf)
      IMSAna.showPdf(y, $('etV'), () => !!$('etV')).catch(e => {
        if ($('etV')) $('etV').innerHTML = `<p class="note">${esc(fehlerText(e))}.</p>`;
      });
  }
  async function klick(e) {
    const b = e.target.closest('button');
    if (!b) return;
    const t = H.trip(),
      D = b.dataset;
    if (D.st != null) {
      const x = t.et[D.st];
      x.s = { b: 'o', o: 'v', v: 'b' }[x.s];
      if (x.s === 'v') x.d = H.heute();
      else delete x.d;
      H.saveW();
      merken();
      return zeig();
    }
    if (D.et === 'neu') return form();
    if (D.et === 'xl') {
      const E = L().filter(x => x.s === 'b'),
        A = anl(),
        c = (v, s) => ({ v, s }),
        R = [
          [c('Bestellliste Ersatzteile', 'titel')],
          [],
          [c('Auftrag', 'b'), A.map(a => a.lang).join('; ')],
          [c('Datum', 'b'), H.heute()],
          [],
          ['Menge', 'Bezeichnung', 'Teilenummer', 'Anlage'].map(x => c(x, 'h')),
          ...E.map(x => [isFinite(+x.m) ? c(+x.m, 'l') : x.m, x.n, x.nr || '', (A.find(a => a.id === x.e) || A[0] || {}).n || ''])
        ];
      H.download(
        H.safeName('Bestellliste ' + (A[0] ? A[0].kurz : '')) + '.xlsx',
        await H.mappe([
          [
            'Bestellliste',
            {
              R,
              W: [
                [1, 1, 10],
                [2, 2, 44],
                [3, 3, 24],
                [4, 4, 30]
              ]
            }
          ]
        ])
      );
      const v = await H.ask('Als bestellt markieren?', '<p>Die Bestellliste ist gespeichert.</p>', [
        ['nein', 'Noch nicht'],
        ['ja', 'Ja, bestellt', 'pri']
      ]);
      if (v === 'ja') {
        for (const x of E) x.s = 'o';
        H.saveW();
        zeig();
      }
      return;
    }
    if (D.et === 'txt') {
      const p = feld(),
        z = p && bericht();
      $('etM').textContent = z
        ? 'Steht jetzt unter „' + p.label + '“.'
        : p
          ? 'Für die Anlage im offenen Dokument ist kein Teil eingetragen.'
          : 'Im offenen Dokument gibt es kein passendes Feld.';
      if (z) H.haken('Im Bericht');
      return;
    }
    if (D.dok != null) return dok(+D.dok);
    if (D.et != null) form(+D.et);
  }
  return {
    attach(h) {
      H = h;
      $('etCard').onclick = klick;
      $('etCard').addEventListener('change', async e => {
        if (e.target.id !== 'etF0') return;
        const F = [...e.target.files];
        e.target.value = '';
        await IMSTeileLaden.start(F);
      });
      IMSTeileLaden.attach({ ...h, ST, zeig, merken, bericht, berichtFeld: () => (feld() || {}).label || '' });
    },
    zeig,
    fileIds: t => (t.etd || []).map(d => d.id),
    dateien: async t => {
      const o = [],
        da = new Set();
      for (const d of t.etd || []) {
        const b = await H.getB('x:' + d.id).catch(() => null);
        if (!b) continue;
        const m = /^(.*?)(\.[^.]*)?$/.exec(H.safeName(d.name.replace(/\.[^.]*$/, '')) + (/\.[^.]*$/.exec(d.name) || [''])[0]);
        let n = m[0],
          i = 2;
        while (da.has(n.toLowerCase())) n = m[1] + ' ' + i++ + (m[2] || '');
        da.add(n.toLowerCase());
        o.push({ name: n, data: b });
      }
      return o;
    },
    liste: k =>
      k.teile && k.teile.length
        ? `<ul class="etl">${[...k.teile]
            .reverse()
            .map(
              x =>
                `<li><span><b>${esc(x.m)} × ${esc(x.n)}</b><small>${esc([x.nr && 'Nr. ' + x.nr, x.sn && 'Serie ' + x.sn, 'eingebaut am ' + x.d].filter(Boolean).join(', '))}</small></span></li>`
            )
            .join('')}</ul>`
        : '<p class="mut">Noch keine eingebauten Teile. Du trägst sie im Auftrag unter „Abschluss“ ein.</p>'
  };
})();
