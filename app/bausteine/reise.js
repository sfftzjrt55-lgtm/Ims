/* Service Tool – Reisekostenabrechnung: füllt die IMS-Excel-Vorlage aus den Arbeitsnachweisen, dazu PDF-Kopie, Belege und Ersatzbeleg.
   Vorlagen, Name und Personalnummer stammen aus dem Vorlagenpaket auf dem Gerät und stehen nicht in diesem (öffentlichen) Code. */
window.IMSReise = (() => {
  'use strict';
  const $ = i => document.getElementById(i);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const Z = window.IMSZeit;
  let H = null,
    sel = null,
    openAuto = false,
    arts = null;
  const today = () => {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  const de = k => (k ? k.split('-').reverse().join('.') : '');
  const num = t => {
    t = String(t ?? '').replace(/[^\d.,-]/g, '');
    if (!t) return null;
    if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    const n = +t;
    return isFinite(n) ? n : null;
  };
  const eur = n =>
    (Math.round(n * 100) / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: true });

  // ---------- Reisen eines Auftrags ----------
  // Eine Abrechnung für den ganzen Auftrag, oder je Einsatz eine (Vorgabe bei Bereitschaft, weil man dazwischen zu Hause ist)
  const splitOf = t => (t.split != null ? t.split : t.docs.some(d => d.kind === 'bereit'));
  function groups(t) {
    const e = t ? H.tripEins(t) : [];
    if (!e.length) return [];
    if (e.length > 1 && splitOf(t)) {
      if (t.rk.all && !t.rk[e[0]]) {
        t.rk[e[0]] = t.rk.all;
        delete t.rk.all;
      }
      return e.map(id => ({ key: id, eins: [id] }));
    }
    return [{ key: 'all', eins: e }];
  }
  const blank = () => ({ ov: {}, nacht: null, verpf: null, vors: null, fahrt: null, fl: [], rech: null, q: [], bem: null, x: [] });
  const rkOf = (t, g) => t.rk[g.key] || blank();
  const edit = (t, g) => t.rk[g.key] || (t.rk[g.key] = blank());

  // ---------- Automatische Werte aus den Arbeitsnachweisen ----------
  const GR = { ibn: 'Inbetriebnahme', service: 'Service', wartung: 'Wartung' };
  function auto(t, g) {
    const E = g.eins.map(id => Z.ein(id)).filter(Boolean),
      o = {},
      info = { miss: [] };
    const D = E.flatMap(e =>
      Z.daysOf(e).map(([k, d]) => ({ e, k: Z.dk(k), d, tr: Z.isTravel(d), s: d.s || d.k || '', z: d.e || d.x || '' }))
    )
      .filter(x => x.s || x.z)
      .sort((a, b) => (a.k + a.s < b.k + b.s ? -1 : 1));
    const src = new Map(E.map(e => [e, Z.src(e)])),
      land = new Map(E.map(e => [e, Z.landOf(e)])),
      uniq = a => [...new Set(a.filter(Boolean))];
    o.region = E.some(e => land.get(e) && !land.get(e).in) ? 'Ausland' : 'Inland';
    const kinds = uniq(t.docs.filter(d => g.eins.includes(d.eid)).map(d => GR[d.kind]));
    o.grund = (t.docs.some(d => d.kind === 'bereit') ? 'Bereitschaft, ' : '') + (kinds.join(' / ') || 'Service');
    o.kunde = uniq(E.map(e => src.get(e).firma)).join(' / ');
    // Kostenverteilung: Arbeitszeit an Arbeitstagen je Auftragsnummer, auf 0,1 % gerundet, Summe immer 100 %
    const by = new Map();
    for (const e of E) {
      const nr = src.get(e).auftrag || '';
      by.set(nr, (by.get(nr) || 0) + D.filter(x => x.e === e && !x.tr).reduce((a, x) => a + Z.calc(x.d).az, 0));
    }
    let L = [...by].map(([nr, m]) => ({ nr, m }));
    const sum = L.reduce((a, x) => a + x.m, 0);
    L.forEach(x => (x.p = L.length === 1 ? 1000 : Math.floor((sum ? x.m / sum : 1 / L.length) * 1000)));
    if (L.length) {
      const r = 1000 - L.reduce((a, x) => a + x.p, 0);
      L.reduce((a, x) => (x.m > a.m ? x : a)).p += r;
    }
    L.slice(0, 3).forEach((x, i) => {
      o['n' + i] = x.nr;
      o['p' + i] = String(x.p / 10).replace('.', ',');
    });
    info.many = L.length;
    info.noTime = L.length > 1 && !sum;
    // Beginn = Anreisetag mit Abfahrtszeit, Ende = Abreisetag mit Ankunftszeit; ohne An- oder Abreise der erste bzw. letzte Tag
    const w0 = D.find(x => !x.tr),
      w1 = D.filter(x => !x.tr).pop(),
      vor = x => !w0 || x.k + x.s <= w0.k + w0.s,
      nach = x => !w1 || x.k + x.s >= w1.k + w1.s,
      f = D.find(x => x.tr && x.d.t === 'an') || D.find(x => x.tr && x.d.t !== 'ab' && vor(x)) || D[0],
      l =
        D.filter(x => x.tr && x.d.t === 'ab').pop() || D.filter(x => x.tr && x.d.t !== 'an' && nach(x) && x !== f).pop() || D[D.length - 1];
    o.bd = f ? f.k : '';
    o.bt = f ? f.s : '';
    o.ed = l ? l.k : '';
    o.et = l ? l.z : '';
    // Besuchte Länder: Ankunft = Ende der Anreise vor dem ersten Arbeitstag, sonst Ankunft beim Kunden
    const V = E.map(e => {
      const own = D.filter(x => x.e === e),
        w = own.find(x => !x.tr),
        an = own.filter(x => x.tr && (!w || x.k + x.s < w.k + w.s) && x.d.t !== 'ab').pop() || null,
        a = an && an.z ? { k: an.k, t: an.z } : w ? { k: w.k, t: w.d.k || w.s } : { k: '', t: '' };
      const q = land.get(e),
        n = q ? Z.landName(q.n) : '';
      return { land: n, ort: src.get(e).stadt, ...a };
    }).sort((a, b) => ((a.k + a.t || '9') < (b.k + b.t || '9') ? -1 : 1));
    const seen = new Set();
    let i = 0;
    for (const v of V) {
      const n = [v.land, v.ort].filter(Boolean).join('/');
      if (seen.has(n) || i > 3) continue;
      seen.add(n);
      o['l' + i] = n;
      o['ld' + i] = v.k;
      o['lt' + i] = v.t;
      if (!v.land) info.miss.push('l' + i);
      i++;
    }
    o.ziel = uniq(V.map(v => v.ort)).join('/') || uniq(V.map(v => v.land)).join('/');
    // Übernachtungen: jeder Kalendertag zählt einmal, von der Anreise bis zum letzten Arbeitstag, Abreisetage nie
    const work = D.filter(x => !x.tr),
      lw = work.length ? work[work.length - 1] : null,
      any = D.some(x => x.tr);
    let n = 0;
    const nd = [];
    if (lw && any) {
      const day = k => D.filter(x => x.k === k),
        isAb = x => x.tr && (x.d.t === 'ab' || x.k + x.s > lw.k + lw.s);
      let away = false,
        hasAb = D.some(isAb);
      for (let k = f.k, c = 0; k <= lw.k && c < 400; k = Z.addDay(k, 1), c++) {
        const X = day(k);
        if (X.length) away = !isAb(X[X.length - 1]);
        if (away && (k < lw.k || hasAb)) {
          n++;
          nd.push(k);
        }
      }
    }
    o.naechte = String(n);
    info.nd = nd;
    info.noTravel = !!lw && !any;
    // Reisetage: jeder An- oder Abreisetag einmal, Sonntage und Feiertage (NRW oder als Feiertag im Einsatzland angehakt) nicht
    const rt = uniq(D.filter(x => x.tr).map(x => x.k)),
      so = rt.filter(k => Z.noon(k).getDay() === 0),
      ft = rt.filter(k => !so.includes(k) && D.some(x => x.k === k && Z.holiday(k, x.d))),
      ok = rt.filter(k => !so.includes(k) && !ft.includes(k));
    o.rt = String(ok.length);
    info.rt = ok;
    info.so = [so.length && 'Sonntag', ft.length && 'Feiertag'].filter(Boolean).join(' und ');
    for (const k of ['kunde', 'n0', 'bd', 'bt', 'ed', 'et', 'ziel']) if (!o[k]) info.miss.push(k);
    if (!D.length) info.empty = true;
    o.bem = 'Reisetage: ' + ok.length + (ok.length ? ' (' + ok.map(k => de(k).slice(0, 6)).join(', ') + ')' : '');
    info.auto = E.some(e => land.get(e) && land.get(e).auto);
    return { o, info, E };
  }
  const val = (r, a, k) => (k === 'bem' ? (r.bem ?? a.o.bem) : (r.ov[k] ?? a.o[k] ?? ''));

  // ---------- Belegarten aus der Vorlage ----------
  async function loadArts() {
    if (arts) return arts;
    const b = await H.lib('rk');
    if (!b) return [];
    const z = await IMSWache.zip(b),
      P = async n => IMSWache.xml(await z.file(n).async('string'), 'application/xml');
    const ss = [...(await P('xl/sharedStrings.xml')).getElementsByTagName('si')].map(s =>
      [...s.getElementsByTagName('t')].map(t => t.textContent).join('')
    );
    arts = [...(await P('xl/worksheets/sheet3.xml')).getElementsByTagName('c')]
      .filter(c => /^G([2-9]|\d\d)$/.test(c.getAttribute('r')) && c.getAttribute('t') === 's')
      .map(c => ss[+c.getElementsByTagName('v')[0].textContent])
      .filter(Boolean);
    return arts;
  }
  const plain = a =>
    String(a || '')
      .replace(/^\d+-/, '')
      .replace(/ (In|Aus)land$/, '');
  const sumOf = q => {
    const b = num(q.b),
      k = num(q.k) || 1;
    return b == null ? 0 : b / (q.w && q.w !== 'EUR' ? k : 1);
  };
  const cnt = q => (q.n != null && q.n !== '' ? +q.n || 1 : Math.max(1, (q.files || []).length + (q.ers ? 1 : 0)));

  // ---------- Anzeige ----------
  const yn = (k, label, v) =>
    `<div class="ask2${v == null ? ' miss' : ''}"><span>${label}</span><span class="p"><button class="sm" data-yn="${k}" data-v="1" aria-pressed="${v === true}">Ja</button><button class="sm" data-yn="${k}" data-v="0" aria-pressed="${v === false}">Nein</button></span></div>`;
  const inp = (r, a, k, label, type, cls) => {
    const v = val(r, a, k),
      m = (!String(v).trim() && a.info.miss.includes(k)) || (k[0] === 'l' && a.info.miss.includes(k) && r.ov[k] == null);
    return `<div class="${cls || ''}"><label for="rk_${k}">${label}${r.ov[k] != null ? ` <em data-auto="${k}">automatisch</em>` : ''}</label><input id="rk_${k}" data-f="${k}" type="${type || 'text'}" value="${esc(v)}"${m ? ' class="miss"' : ''}></div>`;
  };
  function openItems(t, g, r, a) {
    const o = [],
      me = H.profil();
    if (!me.name || !me.vorname || !me.nr) o.push('Name und Personalnummer (unter „Mehr“)');
    if (a.info.miss.some(k => r.ov[k] == null)) o.push('Daten aus dem Arbeitsnachweis ergänzen');
    if (r.nacht == null) o.push('Übernachtungspauschale');
    if (r.verpf == null) o.push('Verpflegungspauschale');
    if (r.vors == null) o.push('Vorschuss');
    if (r.fahrt == null) o.push('Fahrtkosten');
    if (r.rech == null) o.push('Rechnungen');
    if (r.fahrt && r.fl.some(f => !f.d || !f.v || !f.z || num(f.km) == null)) o.push('Fahrten ausfüllen');
    if (r.rech) {
      if (!r.q.length || r.q.some(q => !q.a || num(q.b) == null)) o.push('Rechnungen ausfüllen');
      if (r.q.some(q => q.fk == null)) o.push('Firmenkreditkarte');
      if (r.q.some(q => q.w !== 'EUR' && num(q.k) == null)) o.push('Wechselkurs');
      if (r.q.some(q => !q.files.length && !q.ers)) o.push('Belege');
    }
    const p = [0, 1, 2].reduce((s, i) => s + (num(val(r, a, 'p' + i)) || 0), 0);
    if (Math.abs(p - 100) > 0.01) o.push('Anteile ergeben ' + String(Math.round(p * 10) / 10).replace('.', ',') + ' % statt 100 %');
    return o;
  }
  const cardAuto = (t, g, r, a) => {
    const v = k => val(r, a, k),
      i = a.info,
      miss = i.miss.some(k => r.ov[k] == null),
      L = [];
    L.push(
      ['Reise', (de(v('bd')) || '?') + ' ' + v('bt') + ' bis ' + (de(v('ed')) || '?') + ' ' + v('et')],
      [
        'Ziel',
        [0, 1, 2, 3]
          .map(n => v('l' + n))
          .filter(Boolean)
          .join(', ') ||
          v('ziel') ||
          'fehlt'
      ],
      [
        'Aufträge',
        [0, 1, 2]
          .filter(n => v('n' + n))
          .map(n => v('n' + n) + ' (' + v('p' + n) + ' %)')
          .join(', ') || 'fehlt'
      ],
      [
        'Übernachtungen',
        v('naechte') +
          (r.ov.naechte == null && i.nd.length
            ? ', ' + de(i.nd[0]).slice(0, 6) + (i.nd.length > 1 ? ' bis ' + de(i.nd[i.nd.length - 1]).slice(0, 6) : '')
            : '')
      ],
      ['Reisetage', i.rt.length + (i.so ? ', ' + i.so + ' nicht gezählt' : '')]
    );
    const w = [];
    if (i.empty) w.push('Im Arbeitsnachweis stehen noch keine Tage. Stempel sie oder lade die ausgefüllte Datei.');
    if (i.noTravel) w.push('Ohne An- und Abreise zählen die Tage als Tageseinsätze, also 0 Übernachtungen.');
    if (i.many > 3) w.push('Das Formular hat nur 3 Zeilen für Auftragsnummern, du hast ' + i.many + '.');
    if (i.noTime) w.push('Noch keine Arbeitszeit erfasst, deshalb gleiche Anteile.');
    if (i.auto) w.push('Land aus dem Ort ergänzt, bitte kurz prüfen.');
    if (i.miss.some(k => /^l\d/.test(k) && r.ov[k] == null)) w.push('Land fehlt. Trag es unten vor dem Ort ein.');
    return `<section class="card"><div class="mh"><h2>Aus dem Arbeitsnachweis</h2><button class="ghost sm" data-o="1">${openAuto || miss ? 'Fertig' : 'Ändern'}</button></div><p class="msg w" id="rkMiss" role="alert" hidden></p><ul class="fl">${L.map(([n, x]) => `<li class="on"><b style="color:inherit">${n}</b><span style="white-space:normal;text-align:right">${esc(x)}</span></li>`).join('')}</ul>${w.map(x => `<div class="note">${esc(x)}</div>`).join('')}
  ${
    openAuto || miss
      ? `<div class="rf" style="margin-top:12px"><div><label for="rk_region">Reiseregion</label><select id="rk_region" data-f="region">${['Inland', 'Ausland'].map(x => `<option${x === v('region') ? ' selected' : ''}>${x}</option>`).join('')}</select></div>${inp(r, a, 'naechte', 'Übernachtungen', 'number')}${inp(r, a, 'grund', 'Grund der Reise', '', 'w')}${inp(r, a, 'kunde', 'Kunde', '', 'w')}
  ${[0, 1, 2].map(n => (n < Math.max(1, Math.min(3, i.many)) || v('n' + n) ? inp(r, a, 'n' + n, 'Auftragsnummer ' + (n + 1)) + inp(r, a, 'p' + n, 'Anteil %') : '')).join('')}
  ${inp(r, a, 'bd', 'Beginn', 'date')}${inp(r, a, 'bt', 'Uhrzeit', 'time')}${inp(r, a, 'ed', 'Ende', 'date')}${inp(r, a, 'et', 'Uhrzeit', 'time')}${inp(r, a, 'ziel', 'Zielort', '', 'w')}
  ${[0, 1, 2, 3].map(n => (n === 0 || v('l' + n) ? inp(r, a, 'l' + n, 'Land/Ort ' + (n + 1), '', 'w') + inp(r, a, 'ld' + n, 'Ankunft', 'date') + inp(r, a, 'lt' + n, 'Ortszeit', 'time') : '')).join('')}</div>`
      : ''
  }</section>`;
  };
  const qCard = (q, i, reg) => {
    const A = arts || [],
      f = A.filter(x => reg === 'Ausland' || !/Ausland$/.test(x)),
      L = [...new Set([...(q.a ? [q.a] : []), ...f])].sort((x, y) => plain(x).localeCompare(plain(y), 'de'));
    return `<div class="rq" data-q="${i}"><div class="mh"><b>Rechnung ${i + 1}</b><button class="ghost sm" data-qx="${i}">Entfernen</button></div><div class="rf">
  <div class="w"><label>Belegart</label><select data-qf="a"${q.a ? '' : ' class="miss"'}><option value="">Bitte wählen</option>${L.map(x => `<option${x === q.a ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
  <div><label>Betrag</label><input data-qf="b" inputmode="decimal" value="${esc(q.b)}" placeholder="0,00"${num(q.b) == null ? ' class="miss"' : ''}></div><div><label>Währung</label><input data-qf="w" value="${esc(q.w)}" maxlength="3" autocapitalize="characters"></div>
  <div data-kurs${q.w !== 'EUR' ? '' : ' hidden'}><label>Kurs (Fremdwährung je EUR)</label><input data-qf="k" inputmode="decimal" value="${esc(q.k)}"${num(q.k) == null ? ' class="miss"' : ''}></div><div><label>Anzahl Belege</label><input data-qf="n" type="number" min="1" inputmode="numeric" value="${esc(cnt(q))}"></div></div>
  ${yn('q' + i, 'Mit Firmenkreditkarte bezahlt?', q.fk)}
  <div class="mh" style="margin-top:8px"><b>Beleg</b>${q.files.length || q.ers ? '<span style="color:var(--ok);font-weight:600">vorhanden</span>' : '<span class="mut">fehlt</span>'}</div><div class="row"><label class="drop" style="flex:1 1 150px">Beleg hochladen<input type="file" data-up="${i}" multiple accept="image/*,application/pdf"></label>${q.files.some(f => !/\.pdf$/i.test(f.name)) ? `<button data-les="${i}" style="flex:1 1 130px;min-height:46px">Beleg auslesen</button>` : ''}${q.ers ? '' : `<button data-ers="${i}" style="flex:1 1 130px;min-height:46px">Ersatzbeleg</button>`}</div>${thumbs(q.files, i)}
  ${q.ers ? ersForm(q.ers, 'e' + i) : ''}</div>`;
  };
  const thumbs = (fs, at) =>
    fs.length
      ? `<ul class="xl">${fs.map((f, j) => `<li><span>${esc(f.name)}</span><button data-fx="${at}" data-j="${j}" aria-label="Entfernen">✕</button></li>`).join('')}</ul>`
      : '';
  const ersForm = (e, at) =>
    `<div class="rf" style="margin-top:10px" data-e="${at}"><div class="w mh"><b>Ersatzbeleg</b><button class="ghost sm" data-ex="${at}">Entfernen</button></div><div><label>Summe EURO</label><input data-ef="b" inputmode="decimal" value="${esc(e.b)}"${num(e.b) == null ? ' class="miss"' : ''}></div><div><label>Datum auf dem Beleg</label><input data-ef="d" type="date" value="${esc(e.d)}"></div><div class="w"><label>Grund (steht hinter „für“)</label><input data-ef="g" value="${esc(e.g)}"${e.g ? '' : ' class="miss"'}></div></div>`;
  function render() {
    const b = $('rkBox');
    if (!b || !H) return;
    const t = H.trip(),
      G = groups(t);
    if (!t || !G.length) {
      b.innerHTML =
        '<section class="card"><h2>Reisekosten</h2><p class="mut">Lade zuerst unter „Heute“ den Arbeitsnachweis. Daraus füllt die App die Abrechnung aus.</p><button class="pri" data-heute="1">Auftrag beginnen</button></section>';
      return;
    }
    if (!arts) {
      loadArts()
        .then(a => {
          if (a.length) render();
        })
        .catch(() => {});
    }
    if (!G.some(g => g.key === sel)) sel = G[0].key;
    const g = G.find(x => x.key === sel),
      r = rkOf(t, g),
      a = auto(t, g),
      n = H.tripEins(t).length,
      reg = val(r, a, 'region');
    const sum = r.q.reduce((s, q) => s + sumOf(q), 0);
    b.innerHTML =
      (n > 1
        ? `<section class="card"><div class="seg" style="margin:0" role="group" aria-label="Abrechnung"><button data-split="0" aria-pressed="${!splitOf(t)}">Eine Reise</button><button data-split="1" aria-pressed="${splitOf(t)}">Je Anlage eine</button></div>${
            G.length > 1
              ? `<div class="docs">${G.map(x => {
                  const e = Z.ein(x.eins[0]);
                  return `<button class="doc" data-g="${esc(x.key)}" aria-pressed="${x === g}"><b>${esc(e.nr || 'Einsatz')}</b><i></i><span>${esc(Z.src(e).firma || e.name)}</span></button>`;
                }).join('')}</div>`
              : ''
          }</section>`
        : '') +
      (() => {
        const F = [r.nacht, r.verpf, r.vors, r.fahrt, r.rech],
          n = F.filter(v => v != null).length;
        return `<div class="rkF" role="status"><span>${n} von ${F.length} Fragen beantwortet</span><b>${r.q.length ? 'Rechnungen ' + sum.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €' : ''}</b><i style="--w:${(n / F.length) * 100}%"></i></div>`;
      })() +
      cardAuto(t, g, r, a) +
      `<section class="card"><h2>Kurz beantworten</h2>${mv(r) ? '<button data-mem="1" style="width:100%;margin-bottom:8px">Wie beim letzten Mal: ' + esc(mv(r)) + '</button>' : ''}${yn('nacht', 'Übernachtungspauschale?', r.nacht)}${yn('verpf', 'Verpflegungspauschale?', r.verpf)}${yn('vors', 'Vorschuss verrechnen?', r.vors)}${yn('fahrt', 'Fahrtkosten mit Privatfahrzeug?', r.fahrt)}${yn('rech', 'Rechnungen oder Quittungen?', r.rech)}</section>` +
      (r.fahrt
        ? `<section class="card"><h2>Fahrtkosten</h2>${r.fl.map((f, i) => `<div class="rq" data-r="${i}"><div class="mh"><b>Fahrt ${i + 1}</b><button class="ghost sm" data-rx="${i}">Entfernen</button></div><div class="rf"><div><label>Datum</label><input data-rf="d" type="date" value="${esc(f.d)}"></div><div><label>Anzahl km</label><input data-rf="km" inputmode="decimal" value="${esc(f.km)}"${num(f.km) == null ? ' class="miss"' : ''}></div><div><label>Abfahrtsort</label><input data-rf="v" value="${esc(f.v)}"></div><div><label>Ankunftsort</label><input data-rf="z" value="${esc(f.z)}"${f.z ? '' : ' class="miss"'}></div><div><label>Fahrzeugart</label><select data-rf="a">${['PKW', 'Motorrad', 'Moped'].map(x => `<option${x === f.a ? ' selected' : ''}>${x}</option>`).join('')}</select></div><div><label>Kennzeichen</label><input data-rf="kz" value="${esc(f.kz)}" autocapitalize="characters"></div></div></div>`).join('')}${r.fl.length < 4 ? `<div class="row" style="margin-top:8px"><button class="sm" data-add="r">Fahrt hinzufügen</button>${r.fl.length === 1 ? '<button class="sm" data-add="back">Rückfahrt ergänzen</button>' : ''}</div>` : '<p class="mut">Das Formular hat Platz für 4 Fahrten.</p>'}</section>`
        : '') +
      (r.rech
        ? `<section class="card"><h2>Rechnungen</h2>${r.q.map((q, i) => qCard(q, i, reg)).join('')}<button data-add="q" style="width:100%;margin-top:6px">Rechnung hinzufügen</button>${r.q.length > 12 ? '<p class="mut">Mehr als 12 Rechnungen: Gleiche Belegarten werden im Formular zusammengefasst.</p>' : ''}<div class="rsum" style="margin-top:10px"><span>Summe</span><span id="rkSum">${eur(sum)} EUR</span></div></section>`
        : '') +
      `<div id="rkBel">${belege(r)}</div>` +
      `<section class="card"><h2>Bemerkungen</h2><textarea id="rkBem" aria-label="Bemerkungen" style="min-height:72px">${esc(val(r, a, 'bem'))}</textarea></section>` +
      `<section class="card"><h2>Speichern</h2><p class="mut" id="rkOp">${openTxt(t, g, r, a)}</p><button class="pri" id="rkSave" style="width:100%">Reisekosten-Ordner speichern</button><p class="mut" style="margin:8px 0 0">${esc(nameOf(a.E))}. Der Ordner liegt auch im Auftragsordner unter „Abschluss“.</p><div class="msg" id="rkMsg" role="status"></div></section>`;
  }
  // Antworten der letzten Abrechnung anbieten
  const mv = r => {
    const m = H.mem();
    return m.nacht == null || r.nacht != null || r.verpf != null || r.vors != null
      ? ''
      : 'Übernachtung ' +
          (m.nacht ? 'ja' : 'nein') +
          ', Verpflegung ' +
          (m.verpf ? 'ja' : 'nein') +
          ', Vorschuss ' +
          (m.vors ? 'ja' : 'nein');
  };
  const merk = r => {
    const m = H.mem();
    if (r.nacht != null && r.verpf != null && r.vors != null) Object.assign(m, { nacht: r.nacht, verpf: r.verpf, vors: r.vors });
    for (const f of r.fl) {
      if (f.kz) m.kz = f.kz;
      if (f.v && f.z && num(f.km) != null) (m.km = m.km || {})[f.v + '|' + f.z] = f.km;
    }
  };
  const openTxt = (t, g, r, a) => {
    const op = openItems(t, g, r, a);
    return op.length ? 'Noch offen: ' + esc(op.join(', ')) + '.' : 'Alles ausgefüllt.';
  };
  const belege = r =>
    r.rech || r.fahrt
      ? `<section class="card" style="margin-top:8px"><h2>Weitere Dateien</h2><p class="mut">Zum Beispiel Hotelbestätigung oder Mietwagenvertrag.</p><label class="drop" style="margin-top:10px">Weitere Dateien beilegen<input type="file" data-up="x" multiple accept="image/*,application/pdf"></label>${thumbs(r.x, 'x')}</section>`
      : '';
  // Beim Tippen nur abhängige Stellen erneuern, damit Feld und Tastatur offen bleiben
  // ---------- Beleg vom Foto lesen: Vorschlag, den der Nutzer prüft ----------
  async function auslesen(r, i, a, fertig) {
    const q = r.q[i],
      F = q.files.filter(f => !/\.pdf$/i.test(f.name)),
      LS = window.IMSLesen;
    if (!F.length) return;
    if (
      !(await LS.bereit()) &&
      (await H.ask(
        'Texterkennung laden?',
        `<p>Zum Auslesen braucht die App einmalig etwa ${LS.MB} MB. Danach geht es auch ohne Internet. Deine Fotos bleiben auf dem Gerät.</p>`,
        [
          ['ok', 'Laden', 'pri'],
          ['x', 'Abbrechen']
        ]
      )) !== 'ok'
    )
      return;
    let zu = false;
    H.full(
      'Beleg auslesen',
      '<p id="blS" role="status">Einen Moment …</p><div class="warten"></div>',
      [['Abbrechen', '', () => H.closeFull()]],
      () => (zu = true)
    );
    const sag = t => {
      const s = $('blS');
      if (s) s.textContent = t;
    };
    let o;
    try {
      const y = await H.getB('x:' + F[0].id);
      if (!y) throw new IMSFehler('Das Foto ist nicht mehr da');
      o = await LS.belegFoto(y, today(), sag);
    } catch (e) {
      if (!zu)
        H.full('Beleg auslesen', `<p>${esc(fehlerText(e))}. Du kannst die Summe von Hand eintragen.</p>`, [
          ['Schließen', 'pri', () => H.closeFull()]
        ]);
      return;
    }
    if (zu) return;
    const y = await H.getB('x:' + F[0].id),
      url = URL.createObjectURL(new Blob([y], { type: 'image/jpeg' })),
      alt = q.b && num(q.b) != null,
      aus = val(r, a, 'region') === 'Ausland',
      AL = [...new Set([...(q.a ? [q.a] : []), ...(arts || []).filter(x => aus || !/Ausland$/.test(x))])].sort((x, y) =>
        plain(x).localeCompare(plain(y), 'de')
      ),
      RX = {
        Hotel: /hotel|übernacht|unterk/i,
        Tanken: /benzin|diesel|tank|kraftst|sprit/i,
        Taxi: /taxi/i,
        Parken: /park/i,
        Bahn: /bahn|zug|nahverk|öpnv/i,
        Mietwagen: /^(?!.*benzin).*(miet|leih)wagen/i,
        Maut: /maut|straßengeb/i,
        Flug: /flug/i
      }[o.a],
      TR = RX ? AL.filter(x => RX.test(x)) : [],
      av = q.a || TR.find(x => /Ausland$/.test(x) === aus) || TR[0] || '';
    H.full(
      'Bitte prüfen',
      `<p class="${o.b == null ? 'note' : 'mut'}">${o.b == null ? 'Auf dem Foto war keine Summe sicher lesbar. Trag sie bitte selbst ein.' : o.sicher ? 'Vergleiche kurz mit dem Foto.' : 'Die Summe ist unsicher. Vergleiche sie genau mit dem Foto.'}</p>${o.b2 != null ? `<p>Andere Lesart: <button class="sm" id="blZ">${esc(eur(o.b2))}</button></p>` : ''}<div class="rf"><div><label for="blB">Summe</label><input id="blB" inputmode="decimal" value="${o.b == null ? '' : esc(eur(o.b))}"></div><div><label for="blW">Währung</label><input id="blW" value="${esc(o.w || q.w || 'EUR')}" maxlength="3" autocapitalize="characters"></div><div class="w"><label for="blA">Belegart</label><select id="blA"><option value="">Bitte wählen</option>${AL.map(x => `<option${x === av ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div></div>${o.d ? `<p class="mut">Datum auf dem Beleg: ${o.d.split('-').reverse().join('.')}${o.n ? ', ' + esc(o.n) : ''}</p>` : ''}${alt ? `<p class="note">Bisher eingetragen: ${esc(q.b)} ${esc(q.w)}. „Übernehmen“ ersetzt das.</p>` : ''}<img class="belb" alt="Foto des Belegs" src="${url}">`,
      [
        ['Verwerfen', '', () => H.closeFull()],
        [
          'Übernehmen',
          'pri',
          () => {
            const v = num($('blB').value),
              w = $('blW').value.trim().toUpperCase();
            if (v == null) {
              $('blB').classList.add('miss');
              $('blB').focus();
              return;
            }
            const vor = { b: q.b, w: q.w, a: q.a };
            q.b = eur(v);
            if (/^[A-Z]{3}$/.test(w)) q.w = w;
            const t = $('blA').value;
            if (t) q.a = t;
            if (q.ers && o.d) q.ers.d = o.d;
            H.closeFull();
            fertig();
            H.widerruf('Beleg übernommen', () => {
              Object.assign(q, vor);
              fertig();
            });
          }
        ]
      ],
      () => URL.revokeObjectURL(url)
    );
    if ($('blZ')) $('blZ').onclick = () => ($('blB').value = eur(o.b2));
  }
  function tail(c, bel) {
    const { t, g, r, a } = c,
      s = $('rkSum');
    if (s) s.textContent = eur(r.q.reduce((p, q) => p + sumOf(q), 0)) + ' EUR';
    const o = $('rkOp');
    if (o) o.innerHTML = openTxt(t, g, r, a);
    if (bel && $('rkBel')) $('rkBel').innerHTML = belege(r);
  }

  // ---------- Eingaben ----------
  function ctx() {
    const t = H.trip(),
      g = groups(t).find(x => x.key === sel);
    return g ? { t, g, r: edit(t, g), a: auto(t, g) } : null;
  }
  const done = re => {
    {
      const c = ctx();
      if (c) merk(c.r);
    }
    H.saveW();
    if (re) {
      const y = rollY();
      render();
      rollZu(y);
    }
  };
  const newQ = () => ({ id: H.uid(), a: '', b: '', w: 'EUR', k: '', n: null, fk: null, files: [], ers: null });
  const newF = (t, g, r, a, back) => {
    const f = r.fl[0],
      p = H.profil() || {},
      S = p.start || '';
    if (back && f) return { ...f, d: val(r, a, 'ed'), v: f.z, z: f.v };
    const kz = H.trip() && lastKz(),
      m = H.mem(),
      z = val(r, a, 'ziel');
    return { d: val(r, a, 'bd'), v: S, z, a: 'PKW', kz: kz || m.kz || '', km: (m.km && m.km[S + '|' + z]) || '' };
  };
  let kzMem = '';
  const lastKz = () => {
    const t = H.trip();
    for (const k in t.rk) for (const f of t.rk[k].fl) if (f.kz) kzMem = f.kz;
    return kzMem;
  };
  async function upload(files, arr, msg) {
    for (const f of files) {
      try {
        const id = H.uid();
        let b,
          name = f.name;
        if (/^image\//.test(f.type) || /\.(jpe?g|png|heic|heif|webp)$/i.test(f.name)) {
          b = (await H.toJpeg(f)).bytes;
          name = name.replace(/\.[^.]+$/, '') + '.jpg';
        } else {
          b = new Uint8Array(await f.arrayBuffer());
          if (String.fromCharCode(...b.slice(0, 4)) !== '%PDF') throw new IMSFehler('nur Bilder und PDF');
        }
        await H.queue(() => H.putB('x:' + id, b));
        arr.push({ id, name });
      } catch (e) {
        alertMsg(f.name + ': ' + fehlerText(e));
      }
    }
  }
  let note = '';
  const alertMsg = t => {
    note = t;
  };
  function wire() {
    const b = $('rkBox');
    b.addEventListener('click', async e => {
      const x = e.target.closest('button,[data-auto]');
      if (!x) return;
      const d = x.dataset;
      if (d.g) {
        sel = d.g;
        return render();
      }
      if (d.o) {
        const c = ctx(),
          fehlt = c ? c.a.info.miss.filter(k => c.r.ov[k] == null) : [];
        openAuto = fehlt.length ? true : !openAuto;
        render();
        if (!fehlt.length) return;
        // Solange Pflichtangaben fehlen, bleibt die Karte offen: sagen, was fehlt, und dorthin springen
        const F = fehlt.map(k => $('rk_' + k)).filter(Boolean),
          m = $('rkMiss'),
          ziel = F[0] && F[0].closest('.rf>div');
        if (!ziel) return;
        ziel.before(m);
        m.hidden = false;
        m.textContent = 'Noch offen: ' + [...new Set(F.map(x => x.labels[0].firstChild.textContent.trim()))].join(', ');
        m.scrollIntoView({ block: 'center' });
        const e1 = [...ziel.querySelectorAll('input')].find(x => x.getClientRects().length);
        if (e1) e1.focus({ preventScroll: true });
        return;
      }
      const c = ctx();
      if (!c) return;
      const { t, g, r, a } = c;
      if (d.split != null) {
        t.split = d.split === '1';
        if (!t.split && !t.rk.all) {
          const k = H.tripEins(t).find(id => t.rk[id]);
          if (k) {
            t.rk.all = t.rk[k];
            delete t.rk[k];
          }
        }
        return done(true);
      }
      if (d.mem) {
        const m = H.mem();
        Object.assign(r, { nacht: m.nacht, verpf: m.verpf, vors: m.vors });
        return done(true);
      }
      if (d.auto) {
        delete r.ov[d.auto];
        return done(true);
      }
      if (d.yn) {
        const v = d.v === '1';
        if (d.yn[0] === 'q' && /^q\d/.test(d.yn)) r.q[+d.yn.slice(1)].fk = v;
        else {
          r[d.yn] = v;
          if (d.yn === 'fahrt' && v && !r.fl.length) r.fl.push(newF(t, g, r, a));
          if (d.yn === 'rech' && v && !r.q.length) r.q.push(newQ());
        }
        return done(true);
      }
      if (d.les) return auslesen(r, +d.les, a, () => done(true));
      if (d.add) {
        if (d.add === 'q') r.q.push(newQ());
        else r.fl.push(newF(t, g, r, a, d.add === 'back'));
        return done(true);
      }
      // Löschen mit „Rückgängig“: Eintrag und Dateien werden so lange aufgehoben
      const zurueck = async (txt, fs, fn) => {
        const B = [];
        for (const f of fs) {
          const y = await H.getB('x:' + f.id).catch(() => null);
          if (y) B.push([f.id, y]);
          H.queue(() => H.kdel('x:' + f.id));
        }
        done(true);
        H.widerruf(txt, async () => {
          for (const [i, y] of B) await H.queue(() => H.putB('x:' + i, y));
          fn();
          done(true);
        });
      };
      if (d.rx) {
        const i = +d.rx,
          [q] = r.fl.splice(i, 1);
        return zurueck('Fahrt gelöscht', [], () => r.fl.splice(i, 0, q));
      }
      if (d.qx) {
        const i = +d.qx,
          [q] = r.q.splice(i, 1);
        return zurueck('Rechnung gelöscht', q.files, () => r.q.splice(i, 0, q));
      }
      if (d.fx) {
        const L = d.fx === 'x' ? r.x : r.q[+d.fx].files,
          i = +d.j,
          f = L.splice(i, 1)[0];
        if (!f) return done(true);
        return zurueck('Datei gelöscht', [f], () => L.splice(i, 0, f));
      }
      if (d.ers) {
        const q = r.q[+d.ers],
          s = sumOf(q);
        q.ers = { b: s ? eur(s) : '', g: plain(q.a) + (val(r, a, 'ziel') ? ' ' + val(r, a, 'ziel') : ''), d: today() };
        return done(true);
      }
      if (d.ex) {
        const q = r.q[+d.ex.slice(1)],
          alt = q.ers;
        q.ers = null;
        return zurueck('Ersatzbeleg gelöscht', [], () => {
          q.ers = alt;
        });
      }
      if (x.id === 'rkSave') {
        const m = $('rkMsg');
        x.disabled = true;
        m.textContent = 'Erzeuge Reisekosten …';
        try {
          await H.saved();
          const G = groups(t).length,
            fs = await files(t),
            z = (H.zipTime(), new JSZip()),
            n =
              G > 1
                ? TX('Reisekosten') +
                  ' ' +
                  Z.docName(a.E[0]) +
                  (IMSSprache.en ? ' and ' + (G - 1) + ' more' : ' und ' + (G - 1) + ' weitere')
                : nameOf(a.E),
            root = z.folder(n);
          for (const f of fs) (f.dir ? root.folder(f.dir) : root).file(f.name, f.data);
          H.download(n + '.zip', await z.generateAsync({ type: 'blob', compression: 'DEFLATE' }));
          m.textContent = 'Gespeichert: ' + n + '.zip';
        } catch (q) {
          m.textContent = 'Fehler: ' + fehlerText(q);
        }
        x.disabled = false;
      }
    });
    const inputs = (e, fin) => {
      const x = e.target,
        c = ctx();
      if (!c) return;
      const { r, a } = c,
        d = x.dataset,
        mark = bad => x.classList.toggle('miss', !!bad);
      if (x.id === 'rkBem') {
        r.bem = x.value;
        return done();
      }
      if (d.f) {
        if (x.value === String(a.o[d.f] ?? '')) delete r.ov[d.f];
        else r.ov[d.f] = x.value;
        if (d.f === 'region' && fin) return done(true);
        mark(!x.value && a.info.miss.includes(d.f));
        done();
        return tail(c);
      }
      const q = x.closest('[data-q]');
      if (d.qf && q) {
        const o = r.q[+q.dataset.q];
        o[d.qf] = d.qf === 'w' ? x.value.toUpperCase().trim() : x.value;
        mark(d.qf === 'a' ? !x.value : /^[bk]$/.test(d.qf) && num(x.value) == null);
        if (d.qf === 'w') q.querySelector('[data-kurs]').hidden = o.w === 'EUR';
        done();
        return tail(c, fin);
      }
      const w = x.closest('[data-r]');
      if (d.rf && w) {
        r.fl[+w.dataset.r][d.rf] = x.value;
        mark(d.rf === 'km' ? num(x.value) == null : d.rf === 'z' && !x.value);
        done();
        return tail(c);
      }
      const k = x.closest('[data-e]');
      if (d.ef && k) {
        r.q[+k.dataset.e.slice(1)].ers[d.ef] = x.value;
        mark(d.ef === 'b' ? num(x.value) == null : d.ef === 'g' && !x.value);
        return done();
      }
    };
    b.addEventListener('input', e => {
      if (e.target.type !== 'file') inputs(e, false);
    });
    b.addEventListener('change', async e => {
      const x = e.target;
      if (x.type !== 'file') return inputs(e, true);
      const c = ctx(),
        fs = [...x.files];
      if (!c || !fs.length) return;
      const L = x.dataset.up === 'x' ? c.r.x : c.r.q[+x.dataset.up].files;
      note = '';
      await upload(fs, L);
      done(true);
      if (note && $('rkMsg')) $('rkMsg').textContent = note;
    });
  }

  // ---------- Werte für Formular ----------
  function sheetVals(t, g) {
    const r = rkOf(t, g),
      a = auto(t, g),
      v = k => String(val(r, a, k) ?? '').trim(),
      p = H.profil() || {};
    let q = (r.rech ? r.q : [])
      .filter(x => x.a || num(x.b) != null)
      .map(x => ({ a: x.a, b: num(x.b), w: x.w || 'EUR', k: x.w === 'EUR' ? 1 : num(x.k) || 1, n: cnt(x), fk: x.fk }));
    if (q.length > 12) {
      const m = new Map();
      for (const x of q) {
        const k = [x.a, x.w, x.k, x.fk].join('|'),
          o = m.get(k);
        if (o) {
          o.b = Math.round(((o.b || 0) + (x.b || 0)) * 100) / 100;
          o.n += x.n;
        } else m.set(k, { ...x });
      }
      q = [...m.values()];
    }
    if (q.length > 12) throw new IMSFehler('Das Formular hat nur 12 Zeilen für Rechnungen, du hast ' + q.length + ' verschiedene.');
    return { v, p, r, a, q, fl: (r.fahrt ? r.fl : []).slice(0, 4), j: x => (x == null ? '' : x ? 'Ja' : 'Nein') };
  }
  const nameOf = E => H.safeName(TX('Reisekosten') + ' ' + E.map(e => Z.docName(e)).join(IMSSprache.en ? ' and ' : ' und '));

  // ---------- Excel: nur Werte in die Originalvorlage schreiben ----------
  const serial = k => Math.round((Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 864e5);
  const dayFrac = t => {
    const m = Z.mins(t);
    return m == null ? null : m / 1440;
  };
  // Text einer Auswahlliste (ActiveX „Forms.ComboBox“) setzen: Wert steht binär in activeXn.bin
  function comboBin(b, text) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength),
      cb = dv.getUint16(18, true),
      has = !!(b[22] & 0x40),
      end = 20 + cb,
      fix = b.slice(28, 40),
      p = has ? 44 : 40,
      mid = b.slice(p, p + 12),
      t = [...text].map(c => c.charCodeAt(0) & 255),
      pad = (4 - (t.length % 4)) % 4;
    const head = b.slice(0, 28);
    head[22] = t.length ? head[22] | 0x40 : head[22] & ~0x40;
    const L = new Uint8Array(4);
    new DataView(L.buffer).setUint32(0, (t.length | 0x80000000) >>> 0, true);
    const body = [...head, ...fix, ...(t.length ? L : []), ...mid, ...t, ...Array(pad).fill(0)];
    const n = body.length - 20;
    body[18] = n & 255;
    body[19] = n >> 8;
    return new Uint8Array([...body, ...b.slice(end)]);
  }
  // Vorschaubild der Auswahlliste (EMF) mit neuem Text; das eingebettete WMF-Duplikat entfällt
  function emfRecs(b) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength),
      o = [];
    for (let i = 0; i + 8 <= b.length;) {
      const n = dv.getUint32(i + 4, true);
      if (n < 8) break;
      o.push([dv.getUint32(i, true), b.slice(i, i + n)]);
      i += n;
    }
    return o;
  }
  const emfHasText = b => emfRecs(b).some(([t, r]) => t === 84 && new DataView(r.buffer).getUint32(44, true) > 0);
  const emfW = b => new DataView(b.buffer, b.byteOffset).getInt32(16, true);
  function emfText(b, text, font) {
    let px = 11;
    const out = [];
    for (const [t, r] of emfRecs(b)) {
      if (t === 70) continue;
      const d = new DataView(r.buffer);
      if (t === 82) px = Math.abs(d.getInt32(12, true)) || px;
      if (t === 84 && d.getUint32(44, true) > 0) {
        const n = text.length,
          s = 2 * n + (n % 2 ? 2 : 0),
          q = new Uint8Array(76 + s + 4 * n);
        q.set(r.slice(0, 76));
        const w = new DataView(q.buffer);
        w.setUint32(4, q.length, true);
        w.setUint32(44, n, true);
        w.setUint32(48, 76, true);
        w.setUint32(72, 76 + s, true);
        let x = 0;
        for (let i = 0; i < n; i++) {
          w.setUint16(76 + 2 * i, text.charCodeAt(i), true);
          const a = Math.round(font.widthOfTextAtSize(text[i], px));
          w.setUint32(76 + s + 4 * i, a, true);
          x += a;
        }
        w.setInt32(16, w.getInt32(8, true) + x, true);
        out.push(q);
      } else out.push(r);
    }
    const len = out.reduce((a, x) => a + x.length, 0),
      o = new Uint8Array(len);
    let i = 0;
    for (const x of out) {
      o.set(x, i);
      i += x.length;
    }
    const w = new DataView(o.buffer);
    w.setUint32(48, len, true);
    w.setUint32(52, out.length, true);
    return o;
  }
  async function xlsx(t, g) {
    const tpl = await H.lib('rk');
    if (!tpl) throw new IMSFehler('Die Reisekosten-Vorlage fehlt. Lade unter „Mehr“ das Vorlagenpaket.');
    const s = sheetVals(t, g),
      { v } = s,
      z = await IMSWache.zip(tpl),
      SH = 'xl/worksheets/sheet1.xml',
      M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
      P = x => IMSWache.xml(x, 'application/xml');
    const x = P(await z.file(SH).async('string')),
      cell = {},
      rows = {};
    for (const c of x.getElementsByTagNameNS(M, 'c')) cell[c.getAttribute('r')] = c;
    for (const q of x.getElementsByTagNameNS(M, 'row')) rows[q.getAttribute('r')] = q;
    const cn = r => [...r.replace(/\d/g, '')].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0);
    const get = ref => {
      if (cell[ref]) return cell[ref];
      const n = ref.replace(/\D/g, ''),
        row = rows[n];
      const c = x.createElementNS(M, 'c');
      c.setAttribute('r', ref);
      const nx = [...row.children].find(q => cn(q.getAttribute('r')) > cn(ref));
      row.insertBefore(c, nx || null);
      return (cell[ref] = c);
    };
    const clear = c => {
      for (const n of [...c.childNodes]) if (n.localName !== 'f') n.remove();
      c.removeAttribute('t');
    };
    const setN = (ref, n) => {
      const c = get(ref);
      clear(c);
      if (n == null || !isFinite(n)) return;
      const e = x.createElementNS(M, 'v');
      e.textContent = String(n);
      c.append(e);
    };
    const setS = (ref, tx) => {
      const c = get(ref);
      clear(c);
      if (!tx) return;
      c.setAttribute('t', 'inlineStr');
      const i = x.createElementNS(M, 'is'),
        e = x.createElementNS(M, 't');
      e.textContent = tx;
      e.setAttribute('xml:space', 'preserve');
      i.append(e);
      c.append(i);
    };
    const setA = (ref, tx) => (/^[1-9]\d{0,14}$/.test(tx) ? setN(ref, +tx) : setS(ref, tx)),
      setD = (ref, k) => setN(ref, k ? serial(k) : null),
      setT = (ref, k) => setN(ref, k ? dayFrac(k) : null);
    setS('F11', s.p.name);
    setS('P11', s.p.vorname);
    setA('AA11', String(s.p.nr || ''));
    setS('H13', v('grund'));
    setS('T13', v('kunde'));
    let ps = 0;
    [0, 1, 2].forEach(i => {
      const n = v('n' + i),
        p = num(v('p' + i));
      setA('D' + (20 + i), n);
      setN('J' + (20 + i), n && p != null ? Math.round(p * 10) / 1000 : null);
      if (n && p != null) ps += Math.round(p * 10);
    });
    setN('Y22', ps / 1000);
    setD('C31', v('bd'));
    setT('G31', v('bt'));
    setD('J31', v('ed'));
    setT('N31', v('et'));
    setS('R31', s.p.start || 'Heiligenhaus');
    setS('Y31', v('ziel'));
    [33, 35, 37, 39].forEach((n, i) => {
      setS('I' + n, v('l' + i));
      setD('S' + n, v('l' + i) && v('ld' + i));
      setT('AB' + n, v('l' + i) && v('lt' + i));
    });
    setN('I48', num(v('naechte')));
    ['F', 'L', 'R', 'X'].forEach((c, i) => {
      const f = s.fl[i];
      if (!f) return;
      setD(c + 54, f.d);
      setS(c + 56, f.v);
      setS(c + 58, f.z);
      setS(c + 60, f.a);
      setS(c + 62, f.kz);
      setN(c + 64, num(f.km));
    });
    let tot = 0;
    s.q.forEach((q, i) => {
      const n = 75 + i;
      setN('D' + n, q.n);
      setN('N' + n, q.b);
      setS('R' + n, q.w);
      setN('U' + n, q.k);
      const e = (q.b || 0) / q.k;
      tot += e;
      setN('Y' + n, e);
    });
    setN('Y87', tot);
    setS('C100', v('bem'));
    setN('V105', serial(today()));
    // Auswahllisten: Wert im Steuerelement, im Vorschaubild und zusätzlich in der verdeckten Zelle darunter (für Programme ohne ActiveX, z. B. am iPhone)
    const C = {
      ComboBox5: [v('region'), 'G6'],
      ComboBox14: [s.j(s.r.nacht), 'C48'],
      ComboBox15: [s.j(s.r.verpf), 'O48'],
      ComboBox54: [s.j(s.r.vors), 'R95']
    };
    s.q.forEach((q, i) => {
      C['ComboBox' + (18 + i)] = [q.a, 'F' + (75 + i)];
      C['ComboBox' + (34 + i)] = [s.j(q.fk), 'AC' + (75 + i)];
    });
    for (const k in C) {
      const [tx, ref] = C[k];
      if (tx) setS(ref, tx);
    }
    const relP = async n => {
        const d = P(await z.file(n).async('string'));
        return { d, m: Object.fromEntries([...d.documentElement.children].map(e => [e.getAttribute('Id'), e.getAttribute('Target')])) };
      },
      RN = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
      IM = RN + '/image';
    const addRel = (d, id, target) => {
      const e = d.createElementNS('http://schemas.openxmlformats.org/package/2006/relationships', 'Relationship');
      e.setAttribute('Id', id);
      e.setAttribute('Type', IM);
      e.setAttribute('Target', target);
      d.documentElement.append(e);
    };
    const SR = 'xl/worksheets/_rels/sheet1.xml.rels',
      VR = 'xl/drawings/_rels/vmlDrawing1.vml.rels',
      VM = 'xl/drawings/vmlDrawing1.vml',
      sr = await relP(SR),
      vr = await relP(VR);
    let vml = await z.file(VM).async('string');
    const font = await (await (await pdfLib()).PDFDocument.create()).embedFont(PDFLib.StandardFonts.Helvetica),
      emfs = [];
    for (const n of Object.keys(z.files)) if (/^xl\/media\/.*\.emf$/.test(n)) emfs.push([n, await z.file(n).async('uint8array')]);
    let ni = 0;
    for (const c of x.getElementsByTagNameNS(M, 'control')) {
      const nm = c.getAttribute('name'),
        w = C[nm],
        pr = [...c.children].find(q => q.localName === 'controlPr');
      if (!w || !w[0] || !pr) continue;
      const ax = 'xl/activeX/' + sr.m[c.getAttributeNS(RN, 'id')].split('/').pop(),
        bin =
          'xl/activeX/' +
          Object.values((await relP('xl/activeX/_rels/' + ax.split('/').pop() + '.rels')).m)[0]
            .split('/')
            .pop();
      z.file(bin, comboBin(await z.file(bin).async('uint8array'), w[0]));
      const old = emfs.find(([n]) => n === 'xl/media/' + sr.m[pr.getAttributeNS(RN, 'id')].split('/').pop()),
        base = emfHasText(old[1]) ? old : emfs.find(([, b]) => emfW(b) === emfW(old[1]) && emfHasText(b)) || null;
      if (!base) continue;
      const f = 'imsfeld' + ++ni + '.emf',
        id = 'rIdIms' + ni;
      z.file('xl/media/' + f, emfText(base[1], w[0], font));
      addRel(sr.d, id, '../media/' + f);
      addRel(vr.d, id, '../media/' + f);
      pr.setAttributeNS(RN, 'r:id', id);
      vml = vml.replace(new RegExp('(<v:shape id="' + nm + '"[\\s\\S]*?<v:imagedata o:relid=")[^"]*'), '$1' + id);
    }
    const ser = d => {
      const o = new XMLSerializer().serializeToString(d);
      return o.startsWith('<?xml') ? o : '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + o;
    };
    z.file(SH, ser(x));
    z.file(SR, ser(sr.d));
    z.file(VR, ser(vr.d));
    z.file(VM, vml);
    z.file(
      '[Content_Types].xml',
      (await z.file('[Content_Types].xml').async('string')).replace('spreadsheetml.template.main+xml', 'spreadsheetml.sheet.main+xml')
    );
    z.file('xl/workbook.xml', (await z.file('xl/workbook.xml').async('string')).replace(/<calcPr /, '<calcPr fullCalcOnLoad="1" '));
    return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  }

  // ---------- PDF-Kopie auf der Originalseite ----------
  async function pdf(t, g) {
    const L = await pdfLib(),
      b = await H.lib('rk_pdf');
    if (!b) throw new IMSFehler('Das Vorlagenpaket ist unvollständig.');
    const s = sheetVals(t, g),
      { v } = s,
      d = await L.PDFDocument.load(b),
      pg = d.getPages()[0],
      F = await d.embedFont(L.StandardFonts.Helvetica),
      HG = pg.getHeight();
    d.setTitle(nameOf(s.a.E));
    const K = L.rgb(0, 0, 0);
    const put = (tx, x0, x1, top, o = {}) => {
      tx = H.pdfSafe(String(tx ?? ''));
      if (!tx) return;
      let z = o.z || 7.2;
      while (z > 4 && F.widthOfTextAtSize(tx, z) > x1 - x0 - 3) z -= 0.2;
      const w = F.widthOfTextAtSize(tx, z),
        x = o.a === 'r' ? x1 - w - 1.5 : o.a === 'c' ? (x0 + x1 - w) / 2 : x0 + 1.5;
      pg.drawText(tx, { x, y: HG - top - (o.h || 9.2) / 2 - z * 0.35, size: z, font: F, color: K });
    };
    const combo = (tx, x0, x1, top, h) => {
      pg.drawRectangle({
        x: x0,
        y: HG - top - h,
        width: x1 - x0,
        height: h,
        color: L.rgb(0.878, 0.878, 0.878),
        borderColor: K,
        borderWidth: 0.5
      });
      put(tx, x0 + 2, x1, top, { h, z: h > 10 ? 9 : 7.2 });
    };
    combo(v('region'), 101.8, 195.9, 59.5, 12.5);
    put(s.p.name, 83, 177, 91.8, { h: 10.8, z: 8.5 });
    put(s.p.vorname, 271.2, 365.3, 91.8, { h: 10.8, z: 8.5 });
    put(s.p.nr, 478.2, 553.5, 91.8, { h: 10.8, z: 8.5 });
    put(v('grund'), 120.6, 290, 105.8, { h: 10.8, z: 8.5 });
    put(v('kunde'), 346.4, 553.5, 105.8, { h: 10.8, z: 8.5 });
    let ps = 0;
    [0, 1, 2].forEach(i => {
      const y = 149.5 + 9.15 * i,
        n = v('n' + i),
        p = num(v('p' + i));
      if (!n) return;
      put(n, 45.4, 120.7, y);
      if (p != null) {
        ps += Math.round(p * 10);
        put(p.toFixed(1).replace('.', ',') + ' %', 158.3, 195.9, y, { a: 'r' });
      }
    });
    put((ps / 10).toFixed(1).replace('.', ',') + ' %', 440.5, 478.2, 167.8, { a: 'r' });
    put(de(v('bd')), 26.6, 83, 234.1);
    put(v('bt'), 101.8, 139.5, 234.1);
    put(de(v('ed')), 158.3, 214.7, 234.1);
    put(v('et'), 233.5, 271.2, 234.1);
    put(s.p.start || 'Heiligenhaus', 308.8, 421.7, 234.1);
    put(v('ziel'), 440.5, 553.5, 234.1);
    [252.4, 264.8, 277.2, 289.6].forEach((y, i) => {
      if (!v('l' + i)) return;
      put(v('l' + i), 139.5, 252.4, y);
      put(de(v('ld' + i)), 327.6, 384.1, y);
      put(v('lt' + i), 497, 534.6, y);
    });
    combo(s.j(s.r.nacht), 26.6, 83, 349.9, 9.2);
    put(v('naechte'), 139.5, 195.9, 349.9);
    combo(s.j(s.r.verpf), 252.4, 308.8, 349.9, 9.2);
    s.fl.forEach((f, i) => {
      const x = 83 + 112.95 * i;
      put(de(f.d), x, x + 56.5, 394.7);
      put(f.v, x, x + 94, 407);
      put(f.z, x, x + 94, 419.4);
      put(f.a, x, x + 56.5, 431.8);
      put(f.kz, x, x + 56.5, 444.2);
      put(f.km, x, x + 37.6, 456.6, { a: 'r' });
    });
    let tot = 0;
    for (let i = 0; i < 12; i++) {
      const y = 529.3 + 9.17 * i,
        q = s.q[i];
      combo(q ? q.a : '', 73, 222.9, y, 9.17);
      combo(q ? s.j(q.fk) : '', 515.9, 553.5, y, 9.17);
      if (!q) continue;
      put(q.n, 45.4, 64.2, y, { a: 'c' });
      if (q.b != null) put(eur(q.b), 233.5, 290, y, { a: 'r' });
      put(q.w, 308.8, 346.5, y, { a: 'c' });
      put(q.k.toFixed(4).replace('.', ','), 365.3, 421.7, y, { a: 'r' });
      const e = (q.b || 0) / q.k;
      tot += e;
      put(eur(e), 440.5, 497, y, { a: 'r' });
    }
    if (s.q.length) put(eur(tot), 440.5, 497, 639.3, { a: 'r' });
    combo(s.j(s.r.vors), 308.8, 346.5, 696.3, 9.2);
    const lines = [];
    for (const para of v('bem').split('\n').map(H.pdfSafe)) {
      let l = '';
      for (const w of para.split(' ')) {
        const n = l ? l + ' ' + w : w;
        if (l && F.widthOfTextAtSize(n, 7.2) > 520) {
          lines.push(l);
          l = w;
        } else l = n;
      }
      lines.push(l);
    }
    const lh = Math.min(8.8, 37 / Math.max(1, lines.length));
    lines.forEach((l, i) => put(l, 26.6, 553.5, 727 + lh * i, { h: lh, z: Math.min(7.2, lh * 0.85) }));
    put(de(today()), 389, 470, 792);
    return d.save();
  }

  // ---------- Ersatzbeleg: Summe, Grund und Datum auf das Originalformular ----------
  // Eine Unterschrift, die als Bild in der Vorlage steckt, wird samt Bilddaten entfernt, sobald eine eigene gezeichnet oder ein anderer Name eingetragen ist
  function ohneBild(L, d, pg) {
    const N = x => L.PDFName.of(x),
      cx = d.context,
      sub = n => n.lookupMaybe(N('XObject'), L.PDFDict),
      X = sub(pg.node.Resources());
    if (!X) return;
    const hole = (r, L2) => {
      const o = cx.lookup(r);
      if (!(o instanceof L.PDFStream) || L2.includes(r)) return false;
      L2.push(r);
      if (String(o.dict.get(N('Subtype'))) === '/Image') {
        L2.push(o.dict.get(N('SMask')));
        return true;
      }
      const R = o.dict.lookupMaybe(N('Resources'), L.PDFDict),
        Y = R && sub(R);
      return Y
        ? Y.keys()
            .map(k => hole(Y.get(k), L2))
            .some(Boolean)
        : false;
    };
    for (const k of X.keys()) {
      const L2 = [];
      if (!hole(X.get(k), L2)) continue;
      X.set(k, cx.register(cx.stream('', { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, 1, 1] })));
      for (const q of L2) if (q instanceof L.PDFRef) cx.delete(q);
    }
  }
  function unterschrift(L, pg, g, b) {
    const xs = [],
      ys = [];
    for (const l of g.s)
      for (let i = 0; i < l.length; i += 2) {
        xs.push(l[i]);
        ys.push(l[i + 1]);
      }
    const x0 = Math.min(...xs),
      y0 = Math.min(...ys),
      w = Math.max(...xs) - x0 || 1,
      h = Math.max(...ys) - y0 || 1,
      z = Math.min(b.w / w, b.h / h);
    const X = x => b.x + (x - x0) * z,
      Y = y => b.y + (b.h - h * z) / 2 + (h - (y - y0)) * z;
    for (const l of g.s)
      for (let i = 0; i < Math.max(1, l.length / 2 - 1); i++) {
        const j = Math.min(i * 2 + 2, l.length - 2);
        pg.drawLine({
          start: { x: X(l[i * 2]), y: Y(l[i * 2 + 1]) },
          end: { x: X(l[j]) + (l.length < 4 ? 0.1 : 0), y: Y(l[j + 1]) },
          thickness: 1.1,
          color: L.rgb(0.06, 0.14, 0.23),
          lineCap: L.LineCapStyle.Round
        });
      }
  }
  async function beleg(e) {
    const b = await H.lib('beleg');
    if (!b) throw new IMSFehler('Die Ersatzbeleg-Vorlage fehlt. Lade unter „Mehr“ das Vorlagenpaket.');
    const L = await pdfLib(),
      d = await L.PDFDocument.load(b),
      pg = d.getPages()[0],
      F = await d.embedFont(L.StandardFonts.Helvetica),
      HG = pg.getHeight(),
      n = num(e.b),
      me = H.profil();
    if ((me.sig && me.sig.s.length) || me.fremd) ohneBild(L, d, pg);
    if (me.sig && me.sig.s.length) unterschrift(L, pg, me.sig, { x: 484, y: 252, w: 92, h: 46 });
    if (n != null) pg.drawText(eur(n), { x: 172, y: HG - 307.2, size: 14, font: F });
    let l = '',
      y = HG - 307.2;
    const out = [];
    for (const w of H.pdfSafe((e.g || '').replace(/\s+/g, ' ').trim()).split(' ')) {
      const q = l ? l + ' ' + w : w;
      if (l && F.widthOfTextAtSize(q, 14) > 185) {
        out.push(l);
        l = w;
      } else l = q;
    }
    if (l) out.push(l);
    out.slice(0, 5).forEach((q, i) => {
      let z = 14;
      while (z > 6 && F.widthOfTextAtSize(q, z) > 190) z -= 0.5;
      pg.drawText(q, { x: 370, y: y - 16.2 * i, size: z, font: F });
    });
    pg.drawText(de(e.d), { x: 236, y: HG - 573.6, size: 14, font: F });
    return d.save();
  }

  // ---------- Ordner ----------
  async function files(t, nur) {
    const G = groups(t),
      out = [];
    for (const g of G) {
      if (nur && (G.length < 2 || !g.eins.every(i => nur.includes(i)))) continue;
      const r = t.rk[g.key];
      if (!r) continue;
      const E = g.eins.map(id => Z.ein(id)),
        n = nameOf(E),
        dir = G.length > 1 ? n : '';
      out.push({ dir, name: n + '.xlsx', data: await xlsx(t, g) }, { dir, name: n + '.pdf', data: await pdf(t, g) });
      let i = 0,
        k = 0;
      const add = async (f, l) => {
        const b = await H.getB('x:' + f.id);
        if (b)
          out.push({
            dir,
            name: H.safeName('Beleg ' + String(++i).padStart(2, '0') + ' ' + l) + f.name.slice(f.name.lastIndexOf('.')).toLowerCase(),
            data: b
          });
      };
      if (r.rech)
        for (const q of r.q) {
          for (const f of q.files) await add(f, plain(q.a) || f.name.replace(/\.[^.]+$/, ''));
          if (q.ers)
            out.push({
              dir,
              name: H.safeName('Ersatzbeleg ' + String(++k).padStart(2, '0') + ' ' + (plain(q.a) || q.ers.g)) + '.pdf',
              data: await beleg(q.ers)
            });
        }
      for (const f of r.x) await add(f, f.name.replace(/\.[^.]+$/, ''));
    }
    return out;
  }
  return {
    attach(h) {
      H = h;
      wire();
    },
    render() {
      try {
        render();
      } catch (e) {
        const b = $('rkBox');
        if (b) b.textContent = 'Reisekosten: ' + fehlerText(e);
      }
    },
    lock() {
      sel = null;
      openAuto = false;
      arts = null;
      kzMem = '';
      const b = $('rkBox');
      if (b) b.innerHTML = '';
    },
    files,
    started: t => !!t && groups(t).some(g => t.rk[g.key]),
    state(t) {
      const n = groups(t).reduce((s, g) => s + (t.rk[g.key] ? openItems(t, g, t.rk[g.key], auto(t, g)).length : 1), 0);
      return n ? n + (n === 1 ? ' Angabe offen' : ' Angaben offen') : 'vollständig';
    },
    // Fehlendes für die Rückfrage beim Speichern
    missing: t => {
      const G = groups(t);
      return G.flatMap(g => {
        const n = G.length > 1 ? 'Reisekosten ' + (Z.ein(g.eins[0]).nr || '') + ' ' : 'Reisekosten ',
          r = t.rk[g.key];
        if (!r) return [n + 'noch nicht ausgefüllt'];
        const o = openItems(t, g, r, auto(t, g));
        return o.length ? [n + 'unvollständig: ' + o.join(', ')] : [];
      });
    },
    // Beleg aus der Sammelmappe: wird eine neue Rechnung mit angehängtem Bild
    addBeleg(t, f) {
      const g = groups(t)[0];
      if (!g) return;
      const r = edit(t, g);
      r.rech = true;
      r.q = r.q.filter(q => q.a || q.b || q.files.length || q.ers);
      r.q.push({ ...newQ(), files: [f] });
    },
    keys: t => {
      const G = groups(t);
      return G.filter(g => t.rk[g.key]).map(g => [g.key, G.length > 1 ? ' ' + (Z.ein(g.eins[0]).nr || '') : '']);
    },
    pdfOf: async (t, k) => {
      const g = groups(t).find(x => x.key === k);
      return [await pdf(t, g), nameOf(g.eins.map(id => Z.ein(id))) + '.pdf'];
    },
    fileIds: t =>
      Object.values(t.rk)
        .flatMap(r => [...r.x, ...r.q.flatMap(q => q.files)])
        .map(f => f.id),
    _auto: auto,
    _groups: groups
  };
})();
