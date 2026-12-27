/* Service Tool – Bleche wichten: Plan, Auswertung, Faktoren übernehmen und Protokoll. Gehört zur Seite „Messwerte“ und bekommt von dort alles, was sie braucht. */
window.IMSWichtUI = (() => {
  'use strict';
  const MW = window.IMSMess,
    WI = window.IMSWicht,
    BE = window.IMSBefund,
    esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
    f = MW.f,
    sg = MW.sg,
    us = MW.us,
    viel = (n, a, b) => n + ' ' + (n === 1 ? a : b);
  // Genauigkeit der mechanischen Dicke als Text
  const tolT = s => (s.um > 0 ? '± ' + us(s.um) + ' µm je Blech' : s.u > 0 ? '± ' + String(s.u).replace('.', ',') + ' % der Dicke' : '± 1 µm je Blech angenommen');
  const grenzD = (s, t) => (s.um > 0 ? s.um : s.u > 0 ? (t * s.u) / 100 : 1);
  // ---------- Auswerten ----------
  function werte(x, s) {
    const wp = x.y.wp;
    if (!x.W || !wp || !wp.m || !wp.m.length || !s) return null;
    const u = BE.genau(s),
      z = WI.zuordnen(x.W, wp.m),
      da = new Set(z.R.flatMap(r => r.b)),
      B = s.p.filter(p => da.has(p[0])).map(p => [p[0], p[1], Math.max(0.005, u(p[1]))]),
      r = z.R.length ? WI.loese(z.R, B) : null,
      F = [],
      N = [];
    if (z.fremd.length)
      F.push('In den Dateien stehen Sollwerte, die nicht im Plan vorkommen: ' + z.fremd.slice(0, 6).map(us).join(', ') + ' µm. Trag an der Anlage genau die Dicken aus dem Stapelplan ein.');
    if (z.fehlt.length) F.push((z.fehlt.length === 1 ? 'Es fehlt noch eine Messung: ' : 'Es fehlen noch ' + z.fehlt.length + ' Messungen: ') + z.fehlt.slice(0, 8).map(i => i + 1 + '. (' + us(wp.m[i].t) + ' µm)').join(', ') + '.');
    if (!r) return { z, r, F, N, gut: false };
    const ohne = s.p.filter(p => !da.has(p[0]));
    if (ohne.length && !z.fehlt.length) N.push(viel(ohne.length, 'Blech kommt', 'Bleche kommen') + ' im Plan nicht vor und ' + (ohne.length === 1 ? 'behält' : 'behalten') + ' die mechanische Dicke.');
    if (!z.zwei) N.push('Nur ein Durchgang geladen. Mit dem zweiten, rückwärts gemessen, trennt die App eine Drift sicher ab.');
    // Passt eine einzelne Messung nicht zu allen anderen, stimmte wahrscheinlich der Stapel nicht
    const gr = Math.max(5 * r.sr, 0.06),
      aus = r.rest.filter(q => Math.abs(q.r) > gr);
    if (aus.length)
      F.push('Messung ' + [...new Set(aus.map(q => q.i + 1))].slice(0, 5).join(', ') + ' passt nicht zu den übrigen. Stapel und Blechnummern prüfen und neu messen.');
    if (r.sr > 0.06) F.push('Die Messung streut zu stark (' + f(r.sr, 3) + ' %). Messzeit verlängern, Bleche reinigen und neu messen.');
    if (Math.abs(r.drift.v) > 0.1 && Math.abs(r.drift.v) > r.drift.U) N.push('Die Anlage ist während der Messung um ' + sg(r.drift.v, 3) + ' % gewandert. Die App hat das herausgerechnet. Lass die Anlage vor dem nächsten Messen länger warm werden.');
    const auf = r.bleche.filter(b => Math.abs(b.d) > grenzD(s, b.m) && Math.abs(b.d) > b.U);
    return { z, r, F, N, auf, gut: !F.length };
  }
  const tabelle = r =>
    `<div class="scroll mwx" tabindex="0" role="region" aria-label="Gewichtete Bleche"><table><thead><tr><th class="t">Blech</th><th>mechanisch µm</th><th>gewichtet µm</th><th>Faktor</th><th>± µm</th></tr></thead><tbody>${r.bleche
      .map(b => `<tr class="${r.aufN && r.aufN.has(b.n) ? 'aus' : ''}"><td class="t">${esc(b.n)}</td><td>${f(b.m, 2)}</td><td>${f(b.g, 2)}</td><td>${f(b.f, 5)}</td><td>${f(b.U, 2)}</td></tr>`)
      .join('')}</tbody></table></div>`;
  // Alle Bleche des Satzes oder nur die, die der Messplan wirklich auflegt
  const imPlan = (s, y) => {
    const n = new Set(((y.pl && y.pl.m) || []).filter(q => q.s !== 2).flatMap(q => q.b));
    return s.p.filter(p => n.has(p[0]));
  };
  const auswahl = (s, y) => {
    const L = y.wp && y.wp.nur ? imPlan(s, y) : s.p;
    return L.length > 1 ? L : s.p;
  };
  // ---------- Karte im Messplan ----------
  function karte(x, s, bis, H, sysName) {
    const y = x.y,
      wp = y.wp && y.wp.m ? y.wp : null,
      S = s ? WI.stufen(auswahl(s, y).length) : [],
      ip = s ? imPlan(s, y).length : 0,
      st = (y.wp && y.wp.st) ?? 1,
      zw = wp && wp.dg === 1 ? 1 : 2,
      ok = wp ? wp.m.filter(q => q.ok && (zw === 1 || q.ok2)).length : 0,
      w = werte(x, s),
      ge = s && s.w,
      im = new Set(wp ? wp.m.flatMap(q => q.b) : []),
      dick = wp ? auswahl(s, y).filter(p => !im.has(p[0]) && p[1] > bis) : [];
    if (!s) return '<p class="mut">Lade zuerst die Blechliste. Sie enthält die mechanische Dicke jedes Blechs.</p>';
    const vor = ge
      ? `<p class="note">Dieser Blechsatz wurde am ${esc(ge.tag)} gewichtet${ge.anl ? ', an Anlage ' + esc(ge.anl) : ''}${ge.sysn ? ', Messsystem ' + esc(ge.sysn) : ''}.</p>`
      : '';
    return `<p class="mut">Misst jedes Blech einzeln und in Stapeln. Daraus berechnet die App für jedes Blech einen genaueren Sollwert und für dieses Messsystem den Sampleset-Faktor. Die Anlage muss warm und abgeglichen sein.</p>${vor}
  ${ip > 1 && ip < s.p.length ? `<div class="seg" role="group" aria-label="Welche Bleche?" style="margin-top:12px">${[['Alle Bleche', s.p.length, 'genauer'], ['Nur aus dem Messplan', ip, 'schneller']].map(([n, z, g], i) => `<button data-wnur="${i}" aria-pressed="${+!!(y.wp && y.wp.nur) === i}">${n} <small>${z} Bleche, ${g}</small></button>`).join('')}</div>` : ''}
  <div class="seg" role="group" aria-label="Wie viele Messungen?" style="margin-top:12px">${['Kurz', 'Normal', 'Genau'].map((n, i) => `<button data-wst="${i}" aria-pressed="${st === i}">${n} <small>${S[i]} Messungen</small></button>`).join('')}</div>
  <button class="${wp ? '' : 'pri'}" data-wpl="neu" style="width:100%;margin-top:12px">${wp ? 'Neu planen' : 'Plan zum Wichten erstellen'}</button>
  ${
    wp
      ? `<ol class="mpl">${wp.m.map(q => `<li class="${q.ok && (zw === 1 || q.ok2) ? 'ok' : ''}"><b>${us(q.t)} µm</b><span>${viel(q.b.length, 'Blech', 'Bleche')}: ${esc(q.b.join(', '))}</span></li>`).join('')}</ol>${dick.length ? `<p class="note">${viel(dick.length, 'Blech ist', 'Bleche sind')} dicker als dein Messbereich und ${dick.length === 1 ? 'bleibt' : 'bleiben'} ohne Wichtung: ${esc(dick.map(p => p[0]).slice(0, 6).join(', ') + (dick.length > 6 ? ' …' : ''))}</p>` : ''}
  <button class="pri" data-wpl="live" style="width:100%">${ok ? 'Stapelplan fortsetzen' : 'Stapelplan öffnen'}</button>
  <p class="mut" style="margin-top:12px">Miss alles zweimal: erst von 1 bis ${wp.m.length}, dann zurück. Trag an der Anlage genau diese Dicken als Sollwert ein.</p>
  <label class="drop${x.W ? '' : ' main'}">Messdateien vom Wichten laden<small>${x.W ? 'geladen, ' + viel(x.W.M.length, 'Messung', 'Messungen') : 'Sie zählen nicht zum Ergebnis der Prüfung'}</small><input type="file" data-mu="w" multiple accept=".csv,.txt,.tsv,.xlsx,.xlsm,.zip,text/csv,text/plain"></label>${x.W ? '<button class="ghost sm" data-wpl="weg">Messdateien vom Wichten entfernen</button>' : ''}`
      : ''
  }${w ? ergebnis(w, s, y) : ''}`;
  }
  function ergebnis(w, s, y) {
    const r = w.r;
    if (r) r.aufN = new Set((w.auf || []).map(b => b.n));
    return `<h3 style="margin-top:20px">Ergebnis vom Wichten</h3>${w.F.map(t => `<p class="note">${esc(t)}</p>`).join('')}${
      r
        ? `<div class="mwk k3"><div><small>Sampleset-Faktor</small><b>${f(r.faktor.f, 5)}</b><span>± ${f(r.faktor.U, 5)}, Anzeige geteilt durch mechanische Dicke</span></div><div class="${w.auf.length ? 'gelb' : ''}"><small>Bleche</small><b>${w.auf.length ? viel(w.auf.length, 'prüfen', 'prüfen') : 'in Ordnung'}</b><span>${viel(r.bleche.length, 'Blech', 'Bleche')} gewichtet</span></div><div><small>Streuung</small><b>${f(r.sr, 3)} %</b><span>${viel(w.z.R.length, 'Stapelmessung', 'Stapelmessungen')}</span></div></div>
  ${w.auf.length ? `<p class="note">${esc(w.auf.slice(0, 4).map(b => b.n + ' weicht um ' + sg(b.d, 2) + ' µm ab').join(', '))}. Das ist mehr als die angegebene Genauigkeit. Blech reinigen, Nummer prüfen und neu messen.</p>` : ''}${w.N.map(t => `<p class="mut">${esc(t)}</p>`).join('')}${w.z.art === 'folge' ? '<p class="mut">Die Sollwerte in der Datei sind gerundet. Die App hat die Messungen nach ihrer Reihenfolge zugeordnet.</p>' : ''}${tabelle(r)}
  <button class="pri" data-wpl="nimm" style="width:100%;margin-top:12px"${w.gut ? '' : ' disabled'}>Faktoren übernehmen</button><button data-wpl="pdf" style="width:100%;margin-top:8px">Protokoll ansehen</button>${y.wi ? `<p class="mut">Übernommen am ${esc(y.wi.tag)}. Protokoll und Faktorenliste kommen beim Export in den Ordner „Messwerte“.</p>` : ''}`
        : ''
    }`;
  }
  // Alles, was das Protokoll braucht, fest im Auftrag gespeichert. So bleibt es auch nach späteren Änderungen am Blechsatz gleich
  const stand = (x, s, w, k, tag) => ({
    tag,
    satz: s.n,
    tol: tolT(s),
    zert: s.zert || '',
    kal: s.kal || '',
    firma: k.firma || '',
    projekt: k.projekt || '',
    anlage: k.anlage || '',
    einsatz: k.einsatz || '',
    ort: k.ort || '',
    sys: x.n || '',
    kan: w.z.kn,
    t0: x.W.mitT ? x.W.t0 : null,
    t1: x.W.mitT ? x.W.t1 : null,
    q: [...new Set(x.W.M.map(m => m.q))],
    fk: [w.r.faktor.f, w.r.faktor.U],
    nu: [w.r.null.v, w.r.null.U],
    dr: [w.r.drift.v, w.r.drift.U],
    bo: [w.r.bogen.v, w.r.bogen.U],
    sr: w.r.sr,
    b: w.r.bleche.map(b => [b.n, b.m, +b.g.toFixed(4), +b.f.toFixed(7), +b.U.toFixed(4)]),
    m: x.y.wp.m.map((p, i) => ({ t: p.t, b: p.b, r: [1, 2].map(d => ((q => (q ? [+q.ist.toFixed(4), q.n, q.z] : null))(w.z.R.find(r => r.i === i && r.d === d)))) }))
  });
  // ---------- Protokoll als PDF ----------
  async function pdf(d, { safe, logo, pr, sp, ver, heute }) {
    const L = await pdfLib(),
      p = await L.PDFDocument.create(),
      A = await p.embedFont(L.StandardFonts.Helvetica),
      B = await p.embedFont(L.StandardFonts.HelveticaBold),
      C = h => L.rgb(parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4), 16) / 255),
      ink = C('0c2233'),
      mut = C('536a7d'),
      bl = C('00599a'),
      or = C('f39200'),
      li = C('dbe4ec');
    let pg,
      y,
      img = null;
    if (logo)
      try {
        img = /^data:image\/png/.test(logo) ? await p.embedPng(logo) : await p.embedJpg(logo);
      } catch (e) {}
    const T = s => safe(TX(String(s)).replace(/−/g, '-')),
      S = (s, x, yy, z = 10, F = A, c = ink, re) => {
        s = T(s);
        pg.drawText(s, { x: re ? x - F.widthOfTextAtSize(s, z) : x, y: yy, size: z, font: F, color: c });
      },
      neu = () => {
        pg = p.addPage([595.28, 841.89]);
        if (img) {
          const k = Math.min(118 / img.width, 38 / img.height);
          pg.drawImage(img, { x: 545 - img.width * k, y: 780, width: img.width * k, height: img.height * k });
        }
        pg.drawRectangle({ x: 50, y: 768, width: 110, height: 2, color: bl });
        pg.drawRectangle({ x: 160, y: 768, width: 385, height: 2, color: or });
        y = 744;
      },
      need = h => {
        if (y - h < 54) neu();
      },
      wrap = (t, F, z, w) => {
        const r = [];
        let l = '';
        for (const q of T(t).split(' ')) {
          const n = l ? l + ' ' + q : q;
          if (l && F.widthOfTextAtSize(n, z) > w) {
            r.push(l);
            l = q;
          } else l = n;
        }
        return [...r, l];
      },
      text = (t, z = 9.5, F = A, c = ink, g = 6) => {
        for (const l of wrap(t, F, z, 495)) {
          need(z + 4);
          S(l, 50, y - z, z, F, c);
          y -= z * 1.4;
        }
        y -= g;
      },
      h = (t, platz = 70) => {
        need(platz);
        y -= 8;
        S(t, 50, y - 12, 12, B, bl);
        y -= 24;
      },
      // links: Spalten, die linksbündig stehen
      tab = (K, R, w, links = [0]) => {
        const z = 8.5,
          X = w.map((_, i) => 50 + w.slice(0, i).reduce((a, b) => a + b, 0)),
          kopf = () => {
            const H = K.map((t, i) => wrap(t, B, z, w[i] - 6)),
              n = Math.max(...H.map(q => q.length));
            H.forEach((q, i) => q.forEach((l, j) => S(l, links.includes(i) ? X[i] : X[i] + w[i] - 4, y - 10 - j * 10, z, B, ink, !links.includes(i))));
            y -= 14 + 10 * (n - 1);
            pg.drawLine({ start: { x: 50, y }, end: { x: 545, y }, thickness: 1, color: bl });
          };
        need(60);
        kopf();
        for (const r of R) {
          const Z = r.map((t, i) => (links.includes(i) ? wrap(t, i ? A : B, z, w[i] - 8) : [T(t)])),
            n = Math.max(...Z.map(q => q.length)),
            hh = 5 + n * 10.5;
          if (y - hh < 60) {
            neu();
            kopf();
          }
          Z.forEach((q, i) => q.forEach((l, j) => S(l, links.includes(i) ? X[i] : X[i] + w[i] - 4, y - 11 - j * 10.5, z, i ? A : B, ink, !links.includes(i))));
          y -= hh;
          pg.drawLine({ start: { x: 50, y }, end: { x: 545, y }, thickness: 0.4, color: li });
        }
        y -= 10;
      },
      uhr = t => (t == null ? '' : new Date(t).toISOString().slice(11, 16)),
      tag = t => new Date(t).toISOString().slice(0, 10).split('-').reverse().join('.'),
      iso = t => (/^\d{4}-\d\d-\d\d$/.test(t) ? t.split('-').reverse().join('.') : t);
    p.setTitle(T('Blechsatz ' + d.satz + ' gewichtet'));
    neu();
    S('Blechsatz gewichtet', 50, 786, 20, B);
    const wo = [d.anlage && 'Anlage ' + d.anlage, d.sys && 'Messsystem ' + d.sys].filter(Boolean).join(', ');
    S('Blechsatz ' + d.satz + (wo ? ', ' + wo : ''), 50, y, 12, B);
    y -= 20;
    const K = [
      ['Kunde', d.firma],
      ['Projekt', d.projekt],
      ['Anlage', d.anlage],
      ['Messsystem', d.sys],
      ['Einsatz', d.einsatz],
      ['Blechsatz', d.satz],
      ['Gemessen am', d.t0 != null ? tag(d.t0) + ', ' + uhr(d.t0) + ' bis ' + uhr(d.t1) + ' Uhr' : ''],
      ['Übernommen am', d.tag],
      ['Zertifikat', [d.zert, d.kal && 'vom ' + iso(d.kal)].filter(Boolean).join(' ')],
      ['Mech. Dicke', d.tol],
      ['Prüfer', pr],
      ['App', ver]
    ].filter(q => q[1]);
    K.forEach(([a, b], i) => {
      const x = 50 + (i % 2) * 250;
      S(a, x, y, 9, A, mut);
      S(wrap(b, A, 9.5, 165)[0], x + 78, y, 9.5);
      if (i % 2 || i === K.length - 1) y -= 15;
    });
    y -= 6;
    need(80);
    pg.drawRectangle({ x: 50, y: y - 58, width: 495, height: 58, color: C('f2f6fa') });
    pg.drawRectangle({ x: 50, y: y - 58, width: 5, height: 58, color: bl });
    S('Sampleset-Faktor für ' + (d.sys ? 'Messsystem ' + d.sys : 'dieses Messsystem') + ': ' + f(d.fk[0], 5), 66, y - 20, 14, B, bl);
    S('Unsicherheit ± ' + f(d.fk[1], 5) + ' (95 %). Faktor = Anzeige des Messsystems geteilt durch mechanische Dicke.', 66, y - 37, 9.5);
    S('Er gilt nur für diesen Blechsatz an diesem Messsystem und nur, wenn die Anlage vorher abgeglichen war.', 66, y - 50, 8.5, A, mut);
    y -= 74;
    h('Faktor je Blech');
    tab(
      ['Blech', 'Mechanisch (µm)', 'Gewichtet (µm)', 'Unterschied (µm)', 'Faktor', 'Unsicherheit ± (µm)'],
      d.b.map(([n, m, g, k, u]) => [n, f(m, 2), f(g, 2), sg(g - m, 2), f(k, 5), f(u, 2)]),
      [125, 74, 74, 74, 74, 74]
    );
    text('Faktor je Blech = gewichtete Dicke geteilt durch mechanische Dicke. Gewichtet heißt: aus allen Stapeln gemeinsam berechnet.', 8.5, A, mut);
    h('So wurden die Bleche gelegt und gemessen', 110);
    text('Durchgang 1 lief von Messung 1 bis ' + d.m.length + '.' + (d.m.some(q => q.r[1]) ? ' Durchgang 2 lief zurück, von ' + d.m.length + ' bis 1.' : ' Es gab nur einen Durchgang.') + ' Das dickste Blech lag jeweils unten. Die Anzeige ist der Mittelwert ' + (d.kan > 1 ? 'aller ' + d.kan + ' Kanäle.' : 'der Messungen.'), 9.5);
    const dk = new Map(d.b.map(q => [q[0], q])),
      ab = (v, s) => (v ? sg(((v[0] - s) / s) * 100, 3) : '-');
    tab(
      ['Nr.', 'Aufgelegte Bleche, von unten nach oben', 'Soll mech. (µm)', 'Anzeige 1 (µm)', 'Abw. 1 (%)', 'Anzeige 2 (µm)', 'Abw. 2 (%)'],
      d.m.map((q, i) => [i + 1 + '.', [...q.b].sort((a, b) => ((dk.get(b) || [0, 0])[1] - (dk.get(a) || [0, 0])[1])).join(', '), f(q.t, 2), q.r[0] ? f(q.r[0][0], 2) : '-', ab(q.r[0], q.t), q.r[1] ? f(q.r[1][0], 2) : '-', ab(q.r[1], q.t)]),
      [26, 179, 58, 58, 58, 58, 58],
      [0, 1]
    );
    h('Kontrolle: vorher und nachher', 110);
    text('Dieselben Messungen, einmal gegen die mechanische und einmal gegen die gewichtete Dicke gerechnet. Die gleichmäßige Abweichung des Messsystems steckt im Sampleset-Faktor und ist hier abgezogen.', 9.5);
    const geS = q => q.b.reduce((s, b) => s + (dk.get(b) || [0, 0, 0])[2], 0),
      mi = q => (r => (r.length ? r.reduce((s, v) => s + v[0], 0) / r.length : null))(q.r.filter(Boolean)),
      FF = d.m.map(q => {
        const v = mi(q);
        return v == null ? null : [v / d.fk[0], q.t, geS(q)];
      });
    tab(
      ['Nr.', 'Soll mechanisch (µm)', 'Abweichung vorher (%)', 'Soll gewichtet (µm)', 'Abweichung nachher (%)'],
      d.m.map((q, i) => [i + 1 + '.', f(q.t, 2), FF[i] ? sg((FF[i][0] / FF[i][1] - 1) * 100, 3) : '-', f(geS(q), 2), FF[i] ? sg((FF[i][0] / FF[i][2] - 1) * 100, 3) : '-']),
      [40, 113, 114, 114, 114]
    );
    h('Was die Rechnung noch gefunden hat', 80);
    tab(
      ['Größe', 'Wert', 'Unsicherheit (95 %)'],
      [
        ['Nullpunkt der Anlage', sg(d.nu[0], 2) + ' µm', '± ' + f(d.nu[1], 2) + ' µm'],
        ['Drift vom Anfang bis zum Ende', sg(d.dr[0], 3) + ' %', '± ' + f(d.dr[1], 3) + ' %'],
        ['Bogen der Kennlinie', sg(d.bo[0], 3) + ' %', '± ' + f(d.bo[1], 3) + ' %'],
        ['Streuung einer Messung', f(d.sr, 3) + ' %', '']
      ],
      [255, 120, 120]
    );
    text('Diese Anteile sind in den Blechfaktoren nicht enthalten. Sind alle Bleche um denselben Prozentsatz falsch, sieht die Rechnung das nicht: Es steckt dann im Sampleset-Faktor.', 8.5, A, mut);
    if (d.q && d.q.length) text('Messdateien: ' + d.q.slice(0, 12).join(', ') + (d.q.length > 12 ? ' und ' + (d.q.length - 12) + ' weitere' : '') + '.', 8.5, A, mut);
    if (sp && sp.s && sp.s.length) {
      need(80);
      const XX = [],
        YY = [];
      for (const l of sp.s)
        for (let i = 0; i < l.length; i += 2) {
          XX.push(l[i]);
          YY.push(l[i + 1]);
        }
      const x0 = Math.min(...XX),
        y0 = Math.min(...YY),
        k = Math.min(200 / (Math.max(...XX) - x0 || 1), 44 / (Math.max(...YY) - y0 || 1));
      for (const l of sp.s)
        for (let i = 0; i + 3 < l.length; i += 2)
          pg.drawLine({ start: { x: 56 + (l[i] - x0) * k, y: y - 6 - (l[i + 1] - y0) * k }, end: { x: 56 + (l[i + 2] - x0) * k, y: y - 6 - (l[i + 3] - y0) * k }, thickness: 1, color: ink });
      pg.drawLine({ start: { x: 50, y: y - 54 }, end: { x: 290, y: y - 54 }, thickness: 0.8, color: ink });
      S('Prüfer' + (pr ? ': ' + pr : ''), 50, y - 66, 9, A, mut);
    }
    const n = p.getPageCount();
    p.getPages().forEach((q, i) => {
      pg = q;
      S(d.tag || heute, 50, 32, 8, A, mut);
      S(i + 1 + ' / ' + n, 545, 32, 8, A, mut, true);
    });
    return p.save();
  }
  // Faktorenliste für Excel: dieselben Zahlen wie im Protokoll
  const csv = d => {
    const k = (v, n) => v.toFixed(n).replace('.', ','),
      q = s => (/[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s);
    return (
      '\ufeff' +
      [
        ['Blechsatz', d.satz],
        ['Anlage', d.anlage],
        ['Messsystem', d.sys],
        ['Gewichtet am', d.tag],
        ['Sampleset-Faktor', k(d.fk[0], 6)],
        [],
        ['Nummer', 'Dicke mechanisch [µm]', 'Dicke gewichtet [µm]', 'Faktor', 'Unsicherheit [µm]'],
        ...d.b.map(b => [b[0], k(b[1], 2), k(b[2], 3), k(b[3], 6), k(b[4], 3)]),
        [],
        ['Messung', 'Aufgelegte Bleche', 'Soll mechanisch [µm]', 'Anzeige Durchgang 1 [µm]', 'Anzeige Durchgang 2 [µm]'],
        ...d.m.map((m, i) => [String(i + 1), m.b.join(' + '), k(m.t, 2), m.r[0] ? k(m.r[0][0], 3) : '', m.r[1] ? k(m.r[1][0], 3) : ''])
      ]
        .map(r => r.map(x => q(String(x ?? ''))).join(';'))
        .join('\r\n') +
      '\r\n'
    );
  };
  return { auswahl, karte, werte, stand, pdf, csv, tolT };
})();
