/* IMS IBN & Bericht – Ersatzteilliste je Auftrag: erfassen, Bestellliste, in den Bericht, verbaute Teile je Anlage. */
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
    b.innerHTML = `<div class="mh"><h2>Ersatzteile</h2><button class="sm" data-et="neu">Teil eintragen</button></div>${E.length ? `<ul class="etl">${E.map((x, i) => `<li><button data-et="${i}"><b>${esc(x.m)} × ${esc(x.n)}</b><small>${esc([x.nr && 'Nr. ' + x.nr, x.sn && 'Serie ' + x.sn, A.length > 1 && (A.find(a => a.id === x.e) || {}).n].filter(Boolean).join(', ')) || 'ohne Teilenummer'}</small></button><button class="sm st ${x.s}" data-st="${i}" aria-label="Status von ${esc(x.n)}: ${ST[x.s]}, antippen zum Weiterschalten">${ST[x.s]}</button></li>`).join('')}</ul><div class="row">${n ? `<button data-et="xl">Bestellliste (${n})</button>` : ''}<button data-et="txt">In den Bericht</button></div>` : '<p class="mut">Trag hier ein, was bestellt oder eingebaut wurde. Daraus macht die App eine Bestellliste und merkt sich eingebaute Teile bei der Anlage.</p>'}<div class="msg" id="etM" role="status"></div>`;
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
      const en = H.S().lang === 'en',
        W = en ? { b: 'to be ordered', o: 'ordered', v: 'installed' } : { b: 'zu bestellen', o: 'bestellt', v: 'eingebaut' },
        e0 = H.S().eid,
        E = L().filter(x => anl().length < 2 || x.e === e0),
        P = H.S().points,
        p =
          P.find(q => q.type === 'text' && /ersatzteil|spare/i.test(q.label)) ||
          P.find(q => q.type === 'text' && /artikel|article|material/i.test(q.label)) ||
          [...P].reverse().find(q => q.type === 'text' && /bemerkung|anmerkung|remark|note/i.test(q.label)),
        m = $('etM');
      if (!p || !E.length) {
        m.textContent = E.length
          ? 'Im offenen Dokument gibt es kein passendes Feld.'
          : 'Für die Anlage im offenen Dokument ist kein Teil eingetragen.';
        return;
      }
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
        a = H.A(p.id),
        v = (a.text || '').trim(),
        alt = t.ett;
      a.text = alt && v.includes(alt) ? v.replace(alt, s) : [v, s].filter(Boolean).join('\n');
      t.ett = s;
      H.saveW();
      H.saveMeta();
      H.renderAll();
      $('etM').textContent = 'Steht jetzt unter „' + p.label + '“.';
      H.haken('Im Bericht');
      return;
    }
    if (D.et != null) form(+D.et);
  }
  return {
    attach(h) {
      H = h;
      $('etCard').onclick = klick;
    },
    zeig,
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
