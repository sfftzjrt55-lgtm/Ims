/* Service Tool – Seite „Messwerte“: Ergebnis, Auffälligkeiten, Diagramme, Messplan mit Blechen, Dateien, Toleranz, Vergleich, Tabelle. */
window.IMSMessUI = (() => {
  'use strict';
  const HF = window.IMSBegriffe.HILFE,
    MW = window.IMSMess,
    PR = window.IMSPruef,
    GU = window.IMSGuete,
    BL = window.IMSBlech,
    BE = window.IMSBefund,
    WI = window.IMSWicht,
    WU = window.IMSWichtUI,
    $ = i => document.getElementById(i),
    esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
    f = MW.f,
    sg = MW.sg,
    um = MW.um,
    us = MW.us,
    kom = x => (x == null || x === '' ? '' : String(x).replace('.', ',')),
    zahl = v => {
      const x = parseFloat(String(v).trim().replace(',', '.'));
      return isFinite(x) ? x : null;
    },
    viel = (n, a, b) => n + ' ' + (n === 1 ? a : b),
    // Eingaben in µm: „1.000“ ist nicht eindeutig (1 oder 1000) und wird deshalb nicht angenommen
    dopp = t => /^\s*\d{1,3}\.\d{3}\s*$/.test(t),
    dick = t => (dopp(t) ? null : zahl(t)),
    alsUm = t => (String(t).trim() && zahl(t) != null ? kom(MW.inUm(zahl(t), 'mm')) : String(t));
  let H,
    X = null,
    Nr = 0,
    tab = 'alle',
    dia = 'dicke',
    sort = null,
    filt = '',
    msg = '',
    bmsg = '',
    offen = new Set(),
    mark = null,
    versteckt = new Set(),
    mt = 'erg',
    mtDid = null,
    TL = [];
  const hq = (k, n) => `<button class="hq" data-h="${k}" aria-label="Was bedeutet ${esc(n || HF[k][0])}?">i</button>`;
  const S = () => H.S(),
    ZW = { ibn: 'IBN: ganze Messkurve', wart: 'Wartung: Kalibrierprüfung' };
  const OPT = [
      ['drift', 'Drift', 'Wandern die Werte während der Messung? Dafür die erste Dicke am Schluss noch einmal messen.'],
      ['wdh', 'Wiederholbarkeit', 'Zeigt jeder Kanal bei gleicher Dicke immer dasselbe? Dafür eine Dicke mehrmals messen.'],
      ['kanal', 'Kanäle untereinander', 'Fällt ein Kanal gegenüber den anderen heraus?'],
      ['un', 'Messunsicherheit', 'Ist das Ergebnis sicher oder nur grenzwertig? Braucht die Genauigkeit der Bleche aus dem Zertifikat.'],
      ['cg', 'Fähigkeit Cg und Cgk', 'Nachweis nach Verfahren 1 an einem Prüfkörper. Braucht mindestens 25 Wiederholungen.'],
      ['test', 'Testvorschläge', 'Zeigt bei Auffälligkeiten, wie du die Ursache findest.']
    ],
    AN = { drift: 1, wdh: 1, kanal: 1, un: 1, cg: 0, test: 1 };
  // ---------- Einstellungen je Dokument; ältere Stände werden übernommen ----------
  function M() {
    const s = S(),
      m = s.mw || (s.mw = {});
    if (m.tol == null) m.tol = 0.1;
    if (!m.f) m.f = {};
    if (!m.sy || !m.sy.length) m.sy = [{ id: 'a', n: m.sys || '', str: 'Straße 1' }];
    if (!m.opt) m.opt = {};
    if (!(m.ak >= 0 && m.ak < m.sy.length)) m.ak = 0;
    delete m.sys;
    return m;
  }
  const lesen = () => {
    const s = S().mw || {},
      sy = s.sy && s.sy.length ? s.sy : [{ id: 'a', n: s.sys || '', str: 'Straße 1' }];
    return { tol: 0.1, f: {}, opt: {}, ak: 0, ...s, sy };
  };
  const zweck = m => m.zw || ((S().job || {}).kind === 'ibn' ? 'ibn' : 'wart'),
    opt = (m, k) => m.opt[k] ?? AN[k],
    nrm = t =>
      String(t || '')
        .toLowerCase()
        .replace(/[^a-z0-9äöüß]/g, '') || '-',
    sName = (m, i) => (m.sy[i].n || '').trim() || (m.sy.length > 1 ? 'Messsystem ' + (i + 1) : '');
  // Messbereich der Anlage: am System eingetragen, sonst von dieser Anlage gemerkt
  const berei = (m, y) => {
    // vu, bu: µm. Bis 2.28 stand der Bereich als von, bis in mm im Auftrag und als mb bei der Anlage
    if (y.bu > y.vu) return [+y.vu, +y.bu, ''];
    if (y.bis > y.von) return [MW.inUm(+y.von, 'mm'), MW.inUm(+y.bis, 'mm'), ''];
    const a = H.anlage(),
      hol = o => o && (o[nrm(y.n)] || (m.sy.length === 1 ? Object.values(o)[0] : null)),
      gm = a && hol(a.mb),
      g = (a && hol(a.mu)) || (gm && gm.map(x => MW.inUm(+x, 'mm')));
    return g ? [g[0], g[1], 'von dieser Anlage gemerkt'] : [null, null, ''];
  };
  const konf = (m, y) => {
    const [v, b] = berei(m, y);
    return {
      tol: +m.tol,
      art: m.art || 'p',
      mi: +m.mi || 0,
      mx: +m.mx || 0,
      zw: zweck(m),
      von: v,
      bis: b,
      typ: y.typ || '',
      mv: y.mv,
      mb: y.mb,
      opt: { drift: opt(m, 'drift'), wdh: opt(m, 'wdh'), kanal: opt(m, 'kanal') }
    };
  };
  async function dateien() {
    const L = [],
      s = S(),
      m = lesen();
    for (const p of s.points)
      for (const d of s.ans[p.id]?.files || [])
        if (d.kind === 'data') {
          const rows = await H.getJ('f:' + d.id);
          if (!rows) continue;
          const T = MW.lese(rows, H.folge()),
            c = { ...MW.rate(T), ...(m.f[d.id] || {}) };
          L.push({
            id: d.id,
            pid: p.id,
            name: d.name,
            rows,
            T,
            c,
            aus: !!c.aus,
            sy: Math.max(
              0,
              m.sy.findIndex(y => y.id === c.sy)
            ),
            hand: !!c.hand
          });
        }
    return L;
  }
  // Gewichtete Dicke jedes Blechs, wenn der Satz gewichtet ist und dieses Messsystem sie benutzen soll
  const gewVon = y => {
    const s = satzVon(y);
    return y.sw === 1 && s && s.w && s.w.d ? s.w : null;
  };
  const planVon = y => {
    const p = y.pl,
      w = gewVon(y),
      s2 = satz2Von(y),
      F = w && y.sf === 1 && w.sys && w.sys[sysKey(y)] ? w.sys[sysKey(y)].f : 1;
    if (!p || !p.m || !p.m.length) return [];
    return p.m.map(q => {
      // Bleche des zweiten Satzes können gleich heißen: Sie bekommen einen eigenen Namen
      const b = q.s === 2 ? q.b.map(x => x + (s2 ? ' (' + s2.n + ')' : ' (2)')) : q.b,
        t = w && q.s !== 2 ? +(q.b.reduce((a, x) => a + (w.d[x] || 0), q.t) * F).toFixed(4) : q.t;
      return { t, t0: q.t, b, ...(q.s ? { s: q.s } : {}), ...(q.ko ? { ko: 1 } : {}) };
    });
  };
  const sysKey = y => {
    const a = H.anlage && H.anlage();
    return ((a && a.id) || ((S().job || {}).name || '-')) + '|' + nrm(y.n);
  };
  // Alles rechnen: je System ein Ergebnis
  // Zwei Messreihen: Datei als „vorher“ markiert oder alle Zeilen vor der Uhrzeit des Abgleichs. E ist immer die gültige Reihe, B die davor
  const reihen = (Q, y) => {
    const zw = !!(y.vn || y.ab);
    if (!zw) return [Q, []];
    const t = (q, r) => ({ ...q, c: { ...q.c, teil: [r, y.ab] } }),
      V = Q.filter(q => q.c.ph === 'v'),
      N = Q.filter(q => q.c.ph !== 'v');
    return y.ab ? [N.map(q => t(q, 'n')), [...V, ...N.map(q => t(q, 'v'))]] : [N, V];
  };
  // Von Hand Eingetipptes zählt nur, solange es keine Messdatei gibt. Danach dient es zum Vergleich
  async function rechnen() {
    const m = lesen(),
      Q = await dateien(),
      L = m.sy.map((y, i) => {
        const wq = Q.filter(q => q.sy === i && !q.aus && q.c.ph === 'w'),
          dr = Q.filter(q => q.sy === i && !q.aus && q.c.ph === 'g'),
          rue = Q.filter(q => q.sy === i && !q.aus && q.c.ph === 'd'),
          da = Q.filter(q => q.sy === i && !q.aus && !/^[gdw]$/.test(q.c.ph || '')),
          HA = da.filter(q => q.hand),
          dt = da.some(q => !q.hand);
        if (dt) for (const q of HA) q.ruht = true;
        const [N, V] = reihen(
            da.filter(q => !q.ruht),
            y
          ),
          plan = planVon(y),
          sa = satzVon(y),
          gw = gewVon(y),
          k = {
            ...konf(m, y),
            plan,
            satz: (sa || {}).p || [],
            ab: !!(y.vn || y.ab),
            ...(gw ? { soll: plan.filter(q => q.t !== q.t0).map(q => ({ t0: q.t0, t: q.t })) } : {})
          },
          x = { i, y, n: sName(m, i), str: y.str || '', E: MW.rechne(N, k), plan },
          B = V.length ? MW.rechne(V, k) : null;
        if (B && B.M.length) {
          if (x.E.M.length) x.B = B;
          else {
            x.E = B;
            x.nurV = true;
          }
        }
        if (dr.length) {
          const d = MW.rechne(dr, k);
          if (d.M.length) x.D = d;
        }
        if (rue.length) {
          const d = MW.rechne(rue, k);
          if (d.M.length) x.R = d;
        }
        // Unsicherheit mit dem Zertifikat des Blechsatzes, sonst mit dem von Hand eingetragenen Wert
        {
          const s = sa || {},
            // Bleche ohne Gewichtung behalten die Unsicherheit ihrer mechanischen Dicke
            ue = gw && new Map([...sa.p.map(p => [p[0], 2 * BE.genau(sa)(p[1])]), ...((s2 => (s2 ? s2.p.map(p => [p[0] + ' (' + s2.n + ')', 2 * BE.genau(s2)(p[1])]) : []))(satz2Von(y))), ...Object.entries(gw.u || {})]),
            c = gw ? { ue, ug: gw.ug || 0 } : s.um > 0 ? { um: s.um } : { bl: s.u > 0 ? s.u : +m.bl || 0 };
          x.cert = !!(c.um || c.bl || c.ue);
          x.U = GU && opt(m, 'un') && x.E.M.length ? GU.unsicher(x.E, { ...c, plan }) : [];
          x.uu = GU ? GU.urteil(x.U) : '';
          if (GU && GU.nurBlech(x.U)) x.uu = 'blech';
        }
        // Fehler trennen: Anlage, Blech, Kennlinie, Drift. Mit einem oder zwei Blechsätzen
        if (sa && plan.length && x.E.M.length) {
          const s2 = satz2Von(y),
            um = BE.genau(sa),
            u = gw ? t => Math.max(0.01, t * 0.0005) : um,
            u2 = s2 ? BE.genau(s2) : null,
            P = [...sa.p.map(p => [p[0], p[1] + (gw ? gw.d[p[0]] || 0 : 0), gw && gw.u && gw.u[p[0]] > 0 ? gw.u[p[0]] / 2 : um(p[1])]), ...(s2 ? s2.p.map(p => [p[0] + ' (' + s2.n + ')', p[1], u2(p[1])]) : [])];
          x.T = WI.trenne(x.E, plan, P, k.tol, x.R);
          x.uS = BE.satzGenau(sa.p.filter(p => plan.some(q => q.b.includes(p[0]))), u);
          if (x.T) BE.klaeren(x.E, x.T, y.ns);
        }
        if (x.E.M.length) BE.einzeln(x.E);
        for (const e of [x.E, x.B]) if (e && e.M.length) BE.sperre(e, BE.bsSperre(x.E, x.T, x.uS, !(x.T && x.T.zwei)));
        if (wq.length && y.wp) {
          const d = MW.rechne(wq, { ...konf(m, y), plan: [] });
          if (d.M.length) x.W = d;
        }
        x.hand = !dt && x.E.M.length > 0;
        if (dt && HA.length) {
          const h = MW.rechne(HA, k);
          if (h.M.length) x.H = h;
        }
        // Gegenprüfung auf einem zweiten Rechenweg, für beide Messreihen
        const pr = (A, e) => (e && e.M.length ? PR.pruefe(A, e, k) : null),
          a = x.nurV ? null : pr(N, x.E),
          b = pr(V, x.nurV ? x.E : x.B);
        if (a || b) {
          const z = [a, b].filter(Boolean),
            s = q => z.flatMap(c => c[q]);
          x.C = {
            n: z.reduce((t, c) => t + c.n, 0),
            nD: z.reduce((t, c) => t + c.nD, 0),
            stumm: z.reduce((t, c) => t + c.stumm, 0),
            R: s('R'),
            D: s('D'),
            P: s('P')
          };
          if (x.hand)
            for (const q of x.E.M)
              if (q.p != null && Math.abs(q.p) > 5)
                x.C.P.push(q.k + ', Soll ' + us(q.s) + ' µm: ' + um(q.i) + ' µm weicht mehr als 5 % ab. Vertippt?');
          x.C.key = PRk(x.C);
          x.C.ok = !x.C.R.length && !x.C.D.length && !x.C.P.length;
        }
        return x;
      });
    return { m, Q, L };
  }
  const PRk = c => {
    const t = JSON.stringify([c.R, c.D, c.P]);
    let h = 5381;
    for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  };
  const alsQ = L =>
    L.filter(x => !(x.c && x.c.ph === 'v')).map((x, i) => {
      const T = MW.lese(x.rows, H.folge());
      return { id: i, name: x.name, T, c: { ...MW.rate(T), ...(x.c || {}) } };
    });
  async function zeig() {
    if (!H.da() || document.body.dataset.view !== 'mw') return;
    const n = ++Nr,
      did = S().did,
      R = await rechnen();
    if (n !== Nr || !H.da() || did !== S().did) return;
    try {
      const h = await H.alt();
      if (h && h.mess && h.mess.length)
        for (const x of R.L) {
          const p = h.mess.filter(q => (q.sy != null && R.L.length > 1 ? nrm(q.sy) === nrm(x.n) : true));
          if (p.length) {
            const A = MW.rechne(alsQ(p), konf(R.m, x.y));
            x.V = MW.vergl(x.E, A);
            x.Vd = h.d;
            x.VA = A;
          }
        }
    } catch (e) {}
    if (n !== Nr || !H.da()) return;
    X = R;
    mark = null;
    versteckt.clear();
    merk();
    malen();
  }
  // Kurzstand für die Prüfliste im Abschluss
  function merk() {
    const m = S().mw,
      L = X.L.filter(x => x.E.M.length);
    let u = null;
    if (L.length) {
      const a = L.map(x => MW.urteil(x.E)[0]),
        w = L.flatMap(x => x.E.P.filter(p => p.st === 'warn').map(p => (L.length > 1 ? x.n + ': ' : '') + p.t))[0] || 'nicht lesbare Werte',
        t = satz(X, S().lang === 'en'),
        p = m && m.txt === t && S().points.some(p => ((S().ans[p.id] || {}).text || '').includes(t));
      const g = a.includes('aus') && m && (m.mas || '').trim() ? 1 : undefined;
      u = { g, u: a.includes('aus') ? 'aus' : a.includes('prüf') ? 'prüf' : 'ok', t: w, b: !!p };
    }
    const mm = m || (u ? M() : null);
    if (mm && JSON.stringify(mm.u || null) !== JSON.stringify(u)) {
      if (u) mm.u = u;
      else delete mm.u;
      H.saveMeta();
    }
  }
  const REITER = [
    ['erg', 'Ergebnis'],
    ['dia', 'Diagramme'],
    ['plan', 'Plan'],
    ['dat', 'Dateien']
  ];
  function reiter(t) {
    if (t) mt = t;
    const v = document.querySelector('.view[data-view=mw]');
    v.dataset.mt = mt;
    $('mwR').innerHTML = REITER.map(([k, n]) => `<button data-mt="${k}" aria-pressed="${k === mt}">${n}</button>`).join('');
  }
  // Reiter wechseln und dort zur gewünschten Karte gehen
  const zuReiter = (t, id) => {
    reiter(t);
    if (t === 'plan') {
      const d = document.querySelector('[data-o=plan]');
      if (d) d.open = true;
    }
    H.oben(id ? $(id) : null);
  };
  const akt = () => X.L[Math.min(X.m.ak || 0, X.L.length - 1)];
  const IC = { ok: 'M5 12.5l4.5 4.5L19 7.5', aus: 'M12 7v6M12 17v.01', prüf: 'M12 7v6M12 17v.01', leer: 'M7 15l4-5 3 3 5-7' },
    hak = u => `<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[u]}"/></svg></i>`;
  function malen() {
    const { m, Q, L } = X,
      a = akt(),
      E = a.E,
      mp = S().points.some(p => p.type === 'mess'),
      v = L.length > 1;
    document.querySelector('.view[data-view=mw]').classList.toggle('leer', !E.M.length);
    {
      const k = L.map(x => (x.C && !x.C.ok ? x.C.key : '')).join();
      if (k !== prfK) {
        prfK = k;
        /\w/.test(k) ? offen.add('prf') : offen.delete('prf');
      }
    }
    if (mtDid !== S().did) {
      mtDid = S().did;
      mt = 'erg';
    }
    reiter();
    const b = $('mwS');
    b.hidden = !v;
    b.innerHTML = v
      ? L.map((x, i) => {
          const u = MW.urteil(x.E)[0];
          return `<button data-sy="${i}" aria-pressed="${i === a.i}"><span>${esc(x.n)}</span><small class="u ${u}">${{ ok: 'in Ordnung', aus: 'außerhalb', prüf: 'prüfen', leer: 'noch keine Daten' }[u]}</small></button>`;
        }).join('')
      : '';
    ergebnis(a, mp);
    auff(a);
    guete(a);
    diagramm(a);
    messplan(a);
    laden(a, mp, Q);
    einst(m, a);
    abgleich(a);
    handZeig(a, mp);
    vergleich(a);
    tabelle(a);
    for (const d of document.querySelectorAll('.view[data-view=mw] details[data-o]')) d.open = offen.has(d.dataset.o);
  }
  // ---------- Dreifach geprüft: gleiche Zahl auf zwei Rechenwegen, gleiche Abweichung wie in der Datei, Datei vollständig ----------
  function pruefZeile(x) {
    const c = x.C;
    if (!c) return '';
    const z = (st, t, s) => `<li class="${st}"><b>${t}</b><small>${s}</small></li>`,
      L = (A, n) =>
        A.length
          ? `<ul>${A.slice(0, 12)
              .map(t => `<li>${esc(t)}</li>`)
              .join('')}${A.length > 12 ? `<li>und ${A.length - 12} weitere</li>` : ''}</ul>`
          : '';
    return `<details class="prf ${c.ok ? 'ok' : 'no'}" data-o="prf"${c.ok ? '' : ' open'}><summary>${hak(c.ok ? 'ok' : 'aus')}<span>${c.ok ? 'Rechnung geprüft, beide Rechenwege stimmen überein' : 'Die Gegenprüfung hat etwas gefunden'}</span></summary><ul class="prl">${z(c.R.length ? 'no' : 'ok', 'Zweimal gerechnet', c.R.length ? 'Die beiden Rechenwege stimmen nicht überein.' : c.n + ' Werte auf zwei verschiedenen Rechenwegen, beide gleich.')}${L(c.R)}${x.hand ? z('', 'Mit der Messdatei verglichen', 'Noch nicht möglich, die Werte sind von Hand eingetragen.') : z(c.D.length ? 'no' : c.nD ? 'ok' : '', 'Mit der Messdatei verglichen', c.D.length ? 'Diese Zeilen passen nicht zu der Abweichung, die in der Datei steht.' : c.nD ? c.nD + ' Abweichungen stimmen mit denen des Messsystems überein.' : c.stumm ? 'Die Abweichungen in der Datei beziehen sich auf andere Werte und werden nicht verglichen.' : 'In der Datei stehen keine eigenen Abweichungen.')}${L(c.D)}${z(c.P.length ? 'no' : 'ok', x.hand ? 'Eingaben geprüft' : 'Dateien geprüft', c.P.length ? 'Bitte ansehen:' : x.hand ? 'Kein Wert weicht auffällig weit ab.' : 'Nichts doppelt, alles aus einem Einsatz.')}${L(c.P)}</ul>${!c.ok && !c.R.length ? (X.m.gp === c.key ? '<p class="mut">Du hast das geprüft und freigegeben.</p>' : '<p>Das Ergebnis kommt erst in den Bericht, wenn du das geprüft hast.</p><button class="sm" data-gp="1">Geprüft, Werte sind richtig</button>') : ''}</details>`;
  }
  const offenC = () => X.L.filter(x => x.C && !x.C.ok && (x.C.R.length || X.m.gp !== x.C.key));
  // Vor jeder Ausgabe: Originaldatei noch einmal lesen und mit dem gespeicherten Stand vergleichen
  async function dateiEcht() {
    const o = [];
    for (const q of X.Q) {
      if (q.aus || q.hand || !/\.(csv|txt|tsv)$/i.test(q.name)) continue;
      const b = await H.getB('o:' + q.id).catch(() => null);
      if (b && JSON.stringify(H.parseCsv(H.decodeText(b))) !== JSON.stringify(q.rows)) o.push(q.name);
    }
    return o;
  }
  async function freiC() {
    const bad = await dateiEcht();
    if (bad.length) {
      await H.ask(
        'Bitte die Messdatei neu laden',
        `<p>Der gespeicherte Stand passt nicht mehr zur Originaldatei: ${esc(bad.join(', '))}.</p>`,
        [['x', 'Verstanden', 'pri']]
      );
      return false;
    }
    const L = offenC();
    if (L.length) {
      await H.ask(
        'Bitte zuerst prüfen',
        `<p>${L[0].C.R.length ? 'Die beiden Rechenwege kommen nicht auf dasselbe Ergebnis. Lade die Messdateien neu. Bleibt der Hinweis, benutze das Ergebnis nicht.' : 'Die Gegenprüfung hat Unterschiede gefunden. Sie stehen oben unter „Gegenprüfung“.'}</p><ul>${[
          ...L[0].C.R,
          ...L[0].C.D,
          ...L[0].C.P
        ]
          .slice(0, 6)
          .map(t => `<li>${esc(t)}</li>`)
          .join('')}</ul>`,
        [['x', 'Ansehen', 'pri']]
      );
      offen.add('prf');
      mt = 'erg';
      malen();
      const d = document.querySelector('[data-o=prf]');
      if (d) d.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }
    if (
      X.L.some(x => x.hand) &&
      (await H.ask(
        'Nur von Hand eingetragen',
        `<p>Für das Endergebnis sind die Messdateien der Anlage sicherer. Sie enthalten jede Messung ohne Tippfehler.</p><p class="mut">Im Bericht steht sonst dabei, dass die Werte von Hand eingetragen und vorläufig sind.</p>`,
        [
          ['x', 'Erst Messdateien laden', 'pri'],
          ['ok', 'Vorläufig übernehmen']
        ]
      )) !== 'ok'
    )
      return false;
    return true;
  }
  // ---------- Messwerte von Hand: live an der Anlage tippen ----------
  let hS = null,
    hT = 0,
    prfK = '';
  const KMAX = 190,
    hName = 'Von Hand eingetragen',
    hLeer = n => ['', ...Array(n).fill(''), '', ''],
    hKopf = n => ['Soll [µm]', ...Array.from({ length: n }, (_, i) => 'Kanal ' + (i + 1)), 'Datum', 'Uhrzeit'];
  function handZeig(a, mp) {
    const b = $('mwH');
    if (
      b.contains(document.activeElement) &&
      /^(INPUT)$/.test(document.activeElement.tagName) &&
      hS &&
      hS.sy === a.y.id &&
      hS.did === S().did
    ) {
      handVgl(a);
      return;
    }
    const q = X.Q.find(q => q.hand && q.sy === a.i && !q.aus);
    b.hidden = !mp;
    if (!mp) {
      b.innerHTML = '';
      hS = null;
      return;
    }
    if (q) {
      const n = Math.max(1, q.rows[0].length - 3),
        // Bis 2.28 wurde in mm eingetippt: beim Öffnen genau umrechnen
        R = q.rows.slice(1).map(r => r.map((c, i) => (i < r.length - 2 && q.c.eS === 'mm' ? alsUm(c) : c)));
      hS = { id: q.id, sy: a.y.id, did: S().did, n, R: R.length ? R : [hLeer(n)] };
    } else if (!(hS && hS.neu && hS.sy === a.y.id && hS.did === S().did)) hS = null;
    if (!hS) {
      b.innerHTML = `<h2>Von Hand eintippen</h2><p class="mut">Zum schnellen Prüfen direkt an der Anlage. Für das Endergebnis bitte immer die Messdateien laden.</p><button data-hn="1">Messwerte eintippen</button>`;
      return;
    }
    const s = hS;
    b.innerHTML = `<h2>Von Hand eintippen</h2><p class="note">${a.H ? 'Es sind Messdateien geladen. Sie zählen für das Ergebnis, deine Werte hier dienen zum Vergleich.' : 'Vorläufig. Für das Endergebnis bitte die Messdateien der Anlage laden.'}</p><div class="hnk"><label for="mwHk">Anzahl Kanäle</label><div class="zz"><button data-hk="-1" aria-label="Ein Kanal weniger"${s.n < 2 ? ' disabled' : ''}>−</button><input id="mwHk" inputmode="numeric" enterkeyhint="done" value="${s.n}" autocomplete="off" aria-describedby="mwHkT"><button data-hk="1" aria-label="Ein Kanal mehr"${s.n >= KMAX ? ' disabled' : ''}>＋</button></div><small id="mwHkT">Auf die Zahl tippen und eingeben, oder − und ＋. 1 bis ${KMAX}.</small>${a.plan.length ? '<button class="sm ghost" data-hp="1">Dicken aus dem Messplan</button>' : ''}</div>
  <div class="hnl nowi">${s.R.map((r, i) => `<div class="hnr" data-i="${i}"><div class="hns"><label>Soll in µm<input data-c="0" inputmode="decimal" autocomplete="off" value="${esc(r[0])}"></label><button class="x" data-hx="${i}" aria-label="Zeile ${i + 1} löschen">✕</button></div><p class="hnh" role="status"></p><div class="hng">${Array.from({ length: s.n }, (_, k) => `<label>${s.n > 1 ? 'Kanal ' + (k + 1) : 'Messwert in µm'}<input data-c="${k + 1}" inputmode="decimal" autocomplete="off" value="${esc(r[k + 1] || '')}"><small></small></label>`).join('')}</div></div>`).join('')}</div>
  <div class="row"><button data-hz="neu">＋ Dicke</button><button class="ghost" data-hz="noch">Letzte Dicke noch einmal messen</button></div><div class="row"><button class="ghost sm" data-hw="1">Alle eingetippten Werte löschen</button></div><div class="msg" id="mwHm" role="status"></div><div id="mwHv"></div>`;
    for (const r of b.querySelectorAll('.hnr')) handAbw(r);
    handVgl(a);
  }
  function handVgl(a) {
    const b = $('mwHv');
    if (!b) return;
    if (!a.H) {
      b.innerHTML = '';
      return;
    }
    const V = MW.vergl(a.E, a.H);
    if (!V || !V.D.length) {
      b.innerHTML = '<p class="mut">Keine eingetippte Dicke kommt in den Messdateien vor.</p>';
      return;
    }
    const w = V.D.reduce((p, q) => (Math.abs(q.df) > Math.abs(p.df) ? q : p)),
      gut = V.D.every(q => !q.l || Math.abs((q.df * q.s) / 100) <= q.l);
    b.innerHTML = `<h3>Vergleich mit den Messdateien</h3><p class="${gut ? 'mut' : 'note'}">${gut ? 'Deine Werte passen zu den Messdateien.' : 'Deine Werte weichen von den Messdateien ab. Bitte die markierten Dicken prüfen.'} Größter Unterschied ${sg(w.df, 3)} % bei ${us(w.s)} µm.</p><div class="scroll mwx" tabindex="0" role="region" aria-label="Von Hand und Datei"><table><thead><tr><th>Soll µm</th><th>Von Hand %</th><th>Datei %</th><th>Unterschied</th></tr></thead><tbody>${V.D.map(q => `<tr><td>${us(q.s)}</td><td>${sg(q.a, 3)}</td><td>${sg(q.n, 3)}</td><td class="w${q.l && Math.abs((q.df * q.s) / 100) > q.l ? ' bad' : ''}">${sg(q.df, 3)}</td></tr>`).join('')}</tbody></table></div>`;
  }
  // Abweichung direkt unter dem Feld; mehr als 5 % ist fast immer vertippt
  function handAbw(r) {
    const I = [...r.querySelectorAll('input')],
      s = dick(I[0].value),
      k = konf(X.m, X.m.sy[X.m.ak] || X.m.sy[0]);
    I[0].classList.toggle('bad', !!I[0].value.trim() && !(s > 0 && handOk(I[0].value)));
    // 1 µm als Sollwert: fast immer in mm gedacht
    const t0 = I[0].value.trim(),
      hi = r.querySelector('.hnh');
    hi.textContent = dopp(t0)
      ? 'Bitte ohne Punkt: ' + t0.replace('.', '')
      : s > 0 && s < 20 && t0
        ? 'Nur ' + kom(s) + ' µm? 1 mm sind 1000 µm.'
        : '';
    for (const i of I.slice(1)) {
      const v = dick(i.value),
        m = i.nextElementSibling,
        leer = !i.value.trim();
      i.classList.toggle('bad', !leer && !(v > 0 && handOk(i.value)));
      if (leer || !(v > 0) || !(s > 0)) {
        m.textContent = '';
        m.className = '';
        continue;
      }
      const p = ((v - s) / s) * 100,
        g = MW.grenz(s, k),
        raus = g && Math.abs(MW.diff(v, s)) > g + 1e-6;
      m.textContent = Math.abs(p) > 5 ? 'vertippt?' : sg(p, 3) + ' %';
      m.className = Math.abs(p) > 5 || raus ? 'rot' : 'gut';
    }
  }
  const handOk = t => !dopp(t) && /^\s*\d{1,6}(?:[.,]\d{1,4})?\s*$/.test(t);
  async function handSpeich(gleich) {
    const s = hS;
    if (!s || s.did !== S().did) return;
    clearTimeout(hT);
    const m = M(),
      p = S().points.find(p => p.type === 'mess');
    if (!p) return;
    const jetzt = new Date(),
      dt = String(jetzt.getDate()).padStart(2, '0') + '.' + String(jetzt.getMonth() + 1).padStart(2, '0') + '.' + jetzt.getFullYear(),
      um = jetzt.toTimeString().slice(0, 8);
    for (const r of s.R)
      if (r[0].trim() && r.slice(1, -2).some(x => x.trim()) && !r[r.length - 1]) {
        r[r.length - 2] = dt;
        r[r.length - 1] = um;
      }
    const G = s.R.filter(r => handOk(r[0]) && r.slice(1, -2).some(x => handOk(x))).map(r =>
        r.map((c, i) => (i && i < r.length - 2 && !handOk(c) ? '' : c.trim()))
      ),
      F = H.A(p.id).files;
    if (!G.length) {
      if (s.id) {
        const j = F.findIndex(x => x.id === s.id);
        if (j >= 0) F.splice(j, 1);
        delete m.f[s.id];
        const id = s.id;
        s.id = null;
        s.neu = true;
        await H.queue(() => H.kdel('f:' + id));
        H.cacheWeg(id);
        H.saveMeta();
        await zeig();
      }
      return;
    }
    const rows = [hKopf(s.n), ...G];
    if (!s.id) {
      s.id = H.uid();
      s.neu = false;
      F.push({ id: s.id, kind: 'data', name: hName, hand: 1, v: 0 });
    }
    const d = F.find(x => x.id === s.id);
    if (!d) return;
    d.nrows = rows.length;
    d.v = (d.v || 0) + 1;
    d.preview = rows.slice(0, 3).map(r => r.slice(0, 6));
    m.f[s.id] = { sy: s.sy, hand: 1, s: 0, k: Array.from({ length: s.n }, (_, i) => i + 1), eS: 'µm', eI: 'µm' };
    const id = s.id;
    await H.queue(() => H.putJ('f:' + id, rows));
    H.cacheWeg(id);
    if (!H.da()) return;
    H.saveMeta();
    if (gleich) H.renderAll();
    await zeig();
  }
  function handTipp(e) {
    const i = e.target,
      r = i.closest('.hnr');
    if (!r || !hS) return;
    hS.R[+r.dataset.i][+i.dataset.c] = i.value;
    handAbw(r);
    clearTimeout(hT);
    hT = setTimeout(handSpeich, 700);
  }
  function handK(n) {
    const s = hS;
    n = Math.round(n);
    if (!s || !(n >= 1 && n <= KMAX) || n === s.n) return;
    s.R = s.R.map(r => {
      const a = r.slice(1, -2);
      while (a.length < n) a.push('');
      return [r[0], ...a.slice(0, n), ...r.slice(-2)];
    });
    s.n = n;
  }
  // Weniger Kanäle: Eingetipptes in den wegfallenden Feldern lässt sich zurückholen
  async function handN(n) {
    const s = hS,
      alt = s.n,
      R = s.R.map(r => [...r]);
    n = Math.round(n);
    if (!(n >= 1 && n <= KMAX)) {
      $('mwHk').value = s.n;
      $('mwHm').textContent = '';
      H.haken('Bitte eine Zahl von 1 bis ' + KMAX + ' eingeben');
      return;
    }
    const voll = R.some(r => r.slice(1 + n, -2).some(x => x.trim()));
    handK(n);
    handMal();
    await handSpeich();
    if (voll)
      H.weg('Kanäle mit Werten entfernt', async () => {
        if (!hS) return;
        hS.n = alt;
        hS.R = R;
        handMal();
        await handSpeich();
      });
  }
  // Mehrere Werte auf einmal einfügen, zum Beispiel aus Excel: Sie laufen ab dem Feld nach rechts weiter
  function handEin(e) {
    const i = e.target,
      r = i.closest('.hnr');
    if (!r || !hS || !(+i.dataset.c >= 1)) return;
    const L = ((e.clipboardData && e.clipboardData.getData('text')) || '').trim().split(/[\t\r\n; ]+/).filter(Boolean);
    if (L.length < 2 || !L.every(handOk)) return;
    e.preventDefault();
    const I = [...r.querySelectorAll('input')].slice(+i.dataset.c);
    L.slice(0, I.length).forEach((v, k) => {
      I[k].value = v;
      hS.R[+r.dataset.i][+I[k].dataset.c] = v;
    });
    handAbw(r);
    clearTimeout(hT);
    hT = setTimeout(handSpeich, 300);
    if (L.length > I.length) H.haken(L.length - I.length + ' Werte hatten keinen Kanal mehr');
  }
  const handMal = () => {
    const f = document.activeElement;
    if (f && $('mwH').contains(f)) f.blur();
    if (!hS.id) handZeig(akt(), true);
    else {
      const q = X.Q.find(q => q.id === hS.id);
      if (q) {
        const R = hS.R,
          n = hS.n;
        handZeig0(R, n);
      }
    }
  };
  function handZeig0(R, n) {
    const q = X.Q.find(q => q.id === hS.id),
      alt = q.rows;
    q.rows = [hKopf(n), ...R];
    handZeig(akt(), true);
    q.rows = alt;
  }
  async function handKlick(D) {
    const y = M().sy[M().ak];
    if (D.hn) {
      const pl = planVon(y),
        n = Math.max(1, Math.min(KMAX, (akt().V && akt().V.length) || akt().E.KN.length || 1));
      hS = { neu: true, sy: y.id, did: S().did, n, R: pl.length ? pl.map(q => [kom(+q.t.toFixed(4)), ...hLeer(n).slice(1)]) : [hLeer(n)] };
      handZeig(akt(), true);
      const i = $('mwH').querySelector(pl.length ? '[data-c="1"]' : '[data-c="0"]');
      if (i) i.focus();
      return;
    }
    if (!hS) return;
    clearTimeout(hT);
    const s = hS;
    if (D.hk) {
      return handN(s.n + +D.hk);
    }
    if (D.hx != null) {
      const alt = s.R.map(r => [...r]),
        voll = s.R[+D.hx].slice(0, -2).some(x => x.trim());
      s.R.splice(+D.hx, 1);
      if (!s.R.length) s.R.push(hLeer(s.n));
      handMal();
      await handSpeich();
      if (voll)
        H.weg('Zeile gelöscht', async () => {
          if (!hS) return;
          hS.R = alt;
          handMal();
          await handSpeich();
        });
      return;
    }
    if (D.hz) {
      s.R.push([D.hz === 'noch' ? (s.R.filter(r => r[0].trim()).pop() || [''])[0] : '', ...hLeer(s.n).slice(1)]);
      handMal();
      const r = $('mwH').querySelectorAll('.hnr'),
        i = r[r.length - 1].querySelector(D.hz === 'noch' ? '[data-c="1"]' : '[data-c="0"]');
      if (i) i.focus();
      return;
    }
    if (D.hp) {
      const da = new Set(s.R.map(r => zahl(r[0])));
      s.R = s.R.filter(r => r.slice(0, -2).some(x => x.trim()));
      for (const q of planVon(y)) {
        const t = +q.t.toFixed(4);
        if (!da.has(t)) s.R.push([kom(t), ...hLeer(s.n).slice(1)]);
      }
      if (!s.R.length) s.R.push(hLeer(s.n));
      handMal();
      return;
    }
    if (D.hw) {
      if (
        (await H.ask('Eingetippte Werte löschen?', '<p>Geladene Messdateien bleiben.</p>', [
          ['x', 'Behalten', 'pri'],
          ['ok', 'Löschen']
        ])) !== 'ok'
      )
        return;
      const q = X.Q.filter(q => q.id === s.id);
      hS = null;
      if (q.length) {
        const zr = await dateiWeg(q);
        await zeig();
        H.weg('Eingetippte Werte gelöscht', zr);
      } else handZeig(akt(), true);
    }
  }
  function ergebnis({ E, n, i, B, nurV, C, hand }, mp) {
    const ax = akt(),
      grenz = !!(GU && ax.cert && ax.uu === 'grenz' && !E.aus && MW.urteil(E)[0] === 'ok'),
      u = grenz ? ['prüf', 'In der Toleranz, aber grenzwertig'] : MW.urteil(E),
      kf = (t, w, s, c, k) => `<div class="${c || ''}"><small>${t}${k ? hq(k) : ''}</small><b>${w}</b><span>${s}</span></div>`,
      zd = E.Z.filter(z => z.p != null).reduce((p, z) => (!p || Math.abs(z.p) > Math.abs(p.p) ? z : p), null),
      zq = E.ZA.filter(z => z.p != null).reduce((p, z) => (!p || Math.abs(z.p) > Math.abs(p.p) ? z : p), null),
      mehr = X.L.filter(x => x.E.M.length).length > 1;
    $('mwE').innerHTML =
      `<div class="mwu ${u[0]}">${hak(u[0])}<div><h2>${esc(u[1])}</h2><p class="mut">${E.M.length ? `${n ? esc(n) + ': ' : ''}${viel(E.KN.length, 'Kanal', 'Kanäle')}, ${viel(E.SW.length, 'Dicke', 'Dicken')} von ${us(E.SW[0])} bis ${us(E.SW[E.SW.length - 1])} µm, Toleranz ${esc(MW.tolTxt(E.o))}${nurV ? '. Stand vor dem Abgleich' : B ? '. Stand nach dem Abgleich' : ''}${hand ? '. Vorläufig, von Hand eingetragen' : ''}` : mp ? 'Plane zuerst die Messung oder lade gleich die Messdateien der Anlage.' : S().did ? 'Dieses Dokument hat keinen Punkt für Messwerte. Öffne einen IBN-, Service- oder Wartungsauftrag.' : 'Beginne zuerst einen Auftrag. Die Messwerte gehören zu seinem Bericht.'}</p></div></div>${
        !E.M.length && mp
          ? `<ol class="mws3">${[
              ['1', 'Messplan', 'Welche Dicken, welche Bleche'],
              ['2', 'Auflegen und messen', 'Stapel für Stapel abhaken'],
              ['3', 'Dateien laden', 'Ergebnis und Tests sofort']
            ]
              .map(
                ([n, t, s], i) =>
                  `<li${i === (X.L.some(x => x.plan.length) ? 1 : 0) ? ' class="da"' : ''}><button data-sch="${n}"><i>${n}</i><span><b>${t}</b><small>${s}</small></span></button></li>`
              )
              .join('')}</ol>`
          : !E.M.length
            ? '<button class="pri" data-heute="1" style="width:100%;margin-top:14px">Auftrag beginnen</button>'
            : ''
      }
  ${GU && ax.cert && ax.uu === 'blech' && !E.aus ? `<p class="mut">Die Anlage misst ruhig und in der Toleranz. Die mechanische Dicke der Bleche ist aber nicht genau genug bekannt, um das für jede Dicke sicher zu beweisen. ${ax.y.sw === 1 ? 'Mehr Sicherheit gibt nur ein Blechsatz mit genauerem Zertifikat.' : satzVon(ax.y) ? 'Genauer wird es mit gewichteten Blechen.' : 'Genauer wird es mit einem besseren Zertifikat.'}</p>` : ''}${grenz ? '<p class="note">Alle Messungen liegen in der Toleranz. Mit der Messunsicherheit gerechnet ist das an mindestens einer Dicke aber nicht sicher. Mehr Wiederholungen oder genauere Bleche helfen.</p>' : ''}${zertNote(ax)}${ursache(akt())}${
    E.W.length
      ? `<details class="mww" data-o="w"><summary>${E.W.length === 1 ? '1 Wert ist nicht lesbar und fehlt in der Auswertung' : E.W.length + ' Werte sind nicht lesbar und fehlen in der Auswertung'}</summary><ul>${E.W.slice(
          0,
          30
        )
          .map(x => `<li>${esc(x.q)}, Zeile ${x.z}: ${esc(x.g)}<br><small class="mut">${esc(x.t.slice(0, 90))}</small></li>`)
          .join('')}</ul></details>`
      : ''
  }${E.F.map(x => `<p class="note">${esc(x)}. Bitte unter „Dateien“ prüfen.</p>`).join('')}
  ${
    E.M.length
      ? `${kennwerte([E.KN.length > 1 && zd ? kf(E.multi ? 'Mittendicke' : 'Dicke', sg(zd.p, 3) + ' %', (E.multi ? 'Kanal ' + E.mv + ' bis ' + E.mb + ', ' : 'über alle Kammern, ') + 'bei ' + us(zd.s) + ' µm', E.Z.some(z => z.aus) ? 'rot' : '', E.multi ? 'mitte' : 'soll') : '', E.multi && E.KN.length > 1 && zq ? kf('Alle Kanäle', sg(zq.p, 3) + ' %', 'Mittel aus ' + zq.n + ', bei ' + us(zq.s) + ' µm', E.ZA.some(z => z.aus) ? 'rot' : '', 'alle') : '', kf('Größte Abweichung', E.w.p == null ? sg(E.w.d, 2) + ' µm' : sg(E.w.p, 3) + ' %', esc(E.w.k) + ', Soll ' + us(E.w.s) + ' µm', E.w.aus ? 'rot' : '', 'abw'), kf('Linearität vom Messwert', E.lg ? f(E.lg.mx, 3) + ' %' : '–', E.lg ? esc(E.lg.k) + ', bei ' + us(E.lg.s) + ' µm' : 'braucht drei Dicken', '', 'lin')], [unKf(akt(), kf), kf('Linearität vom Endwert', E.lw ? f(E.lw.l.nlp, 3) + ' %' : '–', E.lw ? esc(E.lw.k) + ', bezogen auf die dickste Dicke' : 'braucht drei Dicken', '', 'lin'), kf('Größte Streuung', E.sd ? f(E.sd.v, 3) + ' %' : '–', E.sd ? esc(E.sd.g.k) + ', Soll ' + us(E.sd.g.s) + ' µm' : 'braucht Wiederholungen', '', 'streu')])}
  ${X.L.some(x => x.E.aus) ? `<div class="mas${(X.m.mas || '').trim() ? '' : ' fe'}"><label for="mwMas">Begründung oder Maßnahme</label><textarea id="mwMas" rows="2" maxlength="600" placeholder="zum Beispiel: Kanal 3 neu abgeglichen">${esc(X.m.mas || '')}</textarea><p class="mut">Pflicht, solange Messwerte außerhalb liegen. Der Text kommt mit in den Bericht.</p></div>` : ''}<div class="mwz"><button class="pri" data-m="txt">${mehr ? 'Alle Ergebnisse' : 'Ergebnis'} in den Bericht</button><button data-m="pdf">PDF für den Kunden</button><button data-m="xl">Tabelle in Excel</button></div><details class="mwm" data-o="mehr"><summary>Weitere Ausgaben und Hilfe</summary><div class="mwz2"><button data-m="int">Komplette Auswertung, nur intern</button><button data-m="acc">Accuracy-Tabelle füllen (.xlsm)</button><button data-h="alle">Fachbegriffe kurz erklärt</button></div></details>`
      : ''
  }<div class="msg" id="mwM" role="status"></div>${pruefZeile({ C, hand })}`;
  }
  // War das Zertifikat des Blechsatzes am Messtag gültig?
  const zertNote = x => {
    const s = satzVon(x.y),
      g = GU && s && x.E.mitT && GU.gueltig(s.kal, s.mon, x.E.t1);
    return g && !g.ok ? `<p class="note">${g.vor ? 'Der Blechsatz wurde erst nach dieser Messung kalibriert.' : 'Das Zertifikat des Blechsatzes war am Messtag abgelaufen, gültig bis ' + tagDe(g.bis) + '.'} <button class="lnk" data-pm="1">Zu den Prüfmitteln</button></p>` : '';
  };
  // Was ist wahrscheinlich los und was hilft als Nächstes? Steht direkt unter dem Urteil
  const DREH = /^(kanal|ukanal|block)$/;
  const UG = { s: 'Festgestellt', w: 'Wahrscheinliche Ursache', v: 'Nur ein Verdacht, bitte prüfen' };
  function ursache(x) {
    const p = x.E.P.find(p => p.st === 'warn');
    if (!p) return '';
    return `<div class="urs"><small>${UG[p.g] || UG.v}</small><b>${esc(p.t)}</b><p>${esc(opt(X.m, 'test') ? p.te : p.w)}</p>${DREH.test(p.id) || x.D ? `<button data-dt="1">${x.D ? 'Drehtest ansehen' : 'Drehtest starten'}</button>` : ''}${driftKnopf(x)}${zusatzKnopf(x, p)}</div>${satzFrage(x, p)}${wichtTipp(x, p)}${klarHtml(x)}`;
  }
  // Der Drift-Test ist eine Zusatzmessung. Angeboten wird er nur, wenn etwas auffällt und Drift noch nicht geklärt ist
  const driftKnopf = x => (x.R || MW.driftFrage(x.E) ? `<button data-df="1">${x.R ? 'Drift-Test ansehen' : 'Drift-Test starten'}</button>` : '');
  // Ohne diese Angabe weiß die App nicht, welcher Test vor Ort überhaupt möglich ist
  const SF = /^(null|versatz|krumm|offen|sollblech|stapel)$/;
  const satzFrage = (x, p) =>
    !x.y.ns && satzVon(x.y) && SF.test(p.id)
      ? '<div class="note sfr"><p><b>Hast du einen oder zwei Blechsätze dabei?</b> Danach richtet sich, welcher Test hilft und wie gerechnet wird.</p><div class="row"><button class="sm" data-ns="1">Einen</button><button class="sm" data-ns="2">Zwei</button></div></div>'
      : '';
  const zusatzKnopf = (x, p) => {
    const L = (x.y.pl && x.y.pl.m) || [];
    if (!x.y.ns || !satzVon(x.y) || !L.length || !SF.test(p.id) || p.id === 'sollblech') return '';
    if (x.y.ns === 2) return L.some(q => q.s === 2) ? '' : '<button data-zus="1">Zweiten Blechsatz einplanen</button>';
    return L.some(q => q.ko) || (x.T && !(x.T.ur.some(u => u.k === 'blech') || p.id === 'offen')) ? '' : '<button data-zus="1">Kontrolle mit anderen Blechen einplanen</button>';
  };
  // Liegt es wahrscheinlich an den Blechen, hilft kein Abgleich, sondern das Wichten
  const wichtTipp = (x, p) => {
    const s = satzVon(x.y);
    if (!s || x.y.sw === 1 || !(p.id === 'sollblech' || (x.E.bsWarum === 'satz' && p.id === 'versatz'))) return '';
    return `<div class="note wti"><p><b>Wichten empfohlen.</b> ${p.id === 'sollblech' ? 'Der Fehler folgt dem Blech, nicht der Anlage. Einen BS-Faktor zu ändern wäre falsch.' : 'Die Abweichung ist nicht größer als die Genauigkeit deiner Bleche (± ' + f(x.uS, 3) + ' % für den ganzen Satz). Sie kann an den Blechen liegen.'}</p><button class="sm" data-zw="wich">Bleche wichten</button></div>`;
  };
  const klarHtml = x => {
    const K = MW.klar(x.E);
    return K.length ? `<div class="note klar"><p>Mit ${K.length === 1 ? 'einer weiteren Dicke' : 'zwei weiteren Dicken'} wird die Ursache klarer: etwa ${K.map(s => us(s) + ' µm').join(' und ')}.</p>${satzVon(x.y) ? '<button class="sm" data-kl="1">In den Messplan aufnehmen</button>' : ''}</div>` : '';
  };
  function klarPlan() {
    const x = akt(),
      y = M().sy[M().ak],
      s = satzVon(y),
      K = MW.klar(x.E);
    if (!s || !K.length) return;
    const p = y.pl && y.pl.m ? y.pl.m : [],
      neu = K.map(w => BL.wunsch(s.p, w)).filter(r => r && !p.some(q => q.b.join() === r.b.join()));
    if (!neu.length) return;
    y.pl = { ...(y.pl || {}), satz: s.id, m: [...p, ...neu.map(r => ({ t: r.t, b: r.b }))].sort((a, b) => a.t - b.t) };
    bmsg = neu.length === 1 ? 'Eine Dicke ergänzt.' : neu.length + ' Dicken ergänzt.';
    H.saveMeta();
    offen.add('plan');
    zeig();
    zuReiter('plan', 'mwP');
  }
  const UU = { gut: ['sicher in der Toleranz', ''], grenz: ['grenzwertig', 'gelb'], blech: ['Bleche nicht genauer bekannt', ''], aus: ['sicher außerhalb', 'rot'] };
  // Drei Kennwerte sofort, der Rest eingeklappt. Fehlt einer der drei, rückt der nächste nach
  const kennwerte = (A, B) => {
    const L = [...A, ...B].filter(Boolean),
      V = L.slice(0, 3),
      W = L.slice(3);
    return `<div class="mwk k3">${V.join('')}</div>${W.length ? `<details class="mwm kwm" data-o="kw"><summary>Weitere Kennwerte</summary><div class="mwk k3">${W.join('')}</div></details>` : ''}`;
  };
  const unKf = (x, kf) => {
    if (!x.U.length) return '';
    const U = x.U.reduce((a, u) => (u.l && a.l && u.U / u.l > a.U / a.l ? u : a)),
      r = UU[x.uu];
    if (x.cert && x.U.some(u => u.ohne)) return kf('Unsicherheit', '–', 'jede Dicke mindestens zweimal messen', 'gelb', 'un');
    return x.cert
      ? kf('Unsicherheit', '±' + f((U.U / U.s) * 100, 3) + ' %', (r ? r[0] + ', ' : '') + 'bei ' + us(U.s) + ' µm', r ? r[1] : '', 'un')
      : `<div class="lk"><small>Unsicherheit</small><b>–</b><button class="lnk" data-pm="1">Zertifikat eintragen</button></div>`;
  };
  // ---------- Güte der Messung: Unsicherheit, Ursache der Streuung, Querprofil, Messzeit, Trend, Vorschau ----------
  const QN = { kanal: 'Unterschied der Kanäle', dicke: 'Dicken und Stapel', kenn: 'Kennlinie einzelner Kanäle', wdh: 'Wiederholung' },
    QT = {
      kanal: 'Vor allem die Kanäle unterscheiden sich. Ein neuer BS-Faktor hilft.',
      dicke: 'Vor allem einzelne Dicken fallen auf. Prüfe zuerst Stapel und Bleche.',
      kenn: 'Einzelne Kanäle verhalten sich je nach Dicke anders. Prüfe deren Kennlinie.',
      wdh: 'Es bleibt fast nur die normale Streuung beim Wiederholen.'
    };
  // Alt und neu nebeneinander, so wie die Werte in der Messdatei heißen
  const bsTab = E => {
    const L = E.KA.filter(k => k.kor != null).slice(0, 12),
      T = L.some(k => k.bt != null),
      r = (n, a, b, c) => `<tr><td class="t">${n}</td><td>${a == null ? '–' : f(a, 5)}</td><td>${c ? `<b>${f(b, 5)}</b>` : f(b, 5)}</td></tr>`;
    return `${L.map(k => `<div class="scroll mwx bsn" tabindex="0" role="region" aria-label="Neue BS-Faktoren"><table><thead><tr><th class="t">${esc(k.k)}</th><th>alt</th><th>neu</th></tr></thead><tbody>${k.bt != null ? r('BS Total', k.bt, k.btn, 1) : ''}${r(T ? 'BS Customer' : 'BS-Faktor', k.alt, k.neu, !T)}${r('Korrekturwert', null, k.kor)}</tbody></table></div>`).join('')}${T ? '<p class="note">Ändere nur einen der beiden Faktoren, BS Total oder BS Customer. Beide zusammen könnten doppelt korrigieren.</p>' : ''}`;
  };
  // Mittlere Spannung je Dicke in mV, so wie sie in den Dateien des Messsystems steht
  const signal = E => {
    if (!E.ims) return null;
    const o = {};
    for (const s of E.SW.filter(s => s > 0)) {
      const v = E.M.filter(m => Math.abs(m.s - s) < 1e-4 && m.mv > 0).map(m => m.mv);
      if (v.length) o[+s.toFixed(1)] = +MW.med(v).toFixed(2);
    }
    return Object.keys(o).length ? o : null;
  };
  function guete(x) {
    const b = $('mwG'),
      E = x.E;
    b.hidden = !GU || !E.M.length;
    if (b.hidden) {
      b.innerHTML = '';
      return;
    }
    const o = [],
      U = x.cert ? x.U : [];
    if (U.length)
      o.push(
        `<details data-o="gu"><summary>Messunsicherheit je Dicke</summary><div class="scroll mwx" tabindex="0" role="region" aria-label="Messunsicherheit"><table><thead><tr><th>Soll µm</th><th>Abw. µm</th><th>Unsicherheit µm</th><th>Toleranz µm</th><th class="t">Urteil</th></tr></thead><tbody>${U.map(u => `<tr class="${u.e === 'aus' ? 'aus' : ''}"><td>${us(u.s)}</td><td>${sg(u.d, 2)}</td><td>${u.ohne ? '–' : '±' + f(u.U, 2)}</td><td>${u.l ? '±' + f(u.l, 2) : '–'}</td><td class="t">${u.e ? UU[u.e][0] : u.ohne ? 'nur einmal gemessen' : ''}</td></tr>`).join('')}</tbody></table></div><p class="mut">Etwa 95 % sicher, ${E.KN.length > 1 ? 'für ' + (E.multi ? 'die Mittendicke' : 'die Dicke über alle Kammern') + ', ' : ''}aus Streuung, Blechen und Anzeige. Der Faktor richtet sich nach der Zahl der Messungen.${U.some(u => u.ohne) ? ' Ohne Wiederholungen fehlt der Anteil der Streuung.' : ''}</p></details>`
      );
    const q = GU.quellen(E);
    if (q)
      o.push(
        `<details data-o="gq"><summary>Woher kommt die Streuung?</summary><p>${QT[q.top]}</p><ul class="qb">${q.A.map(a => `<li><span>${QN[a.k]}</span><i style="--w:${(a.a * 100).toFixed(1)}%"></i><b>${f(a.a * 100, 0)} %</b></li>`).join('')}</ul></details>`
      );
    const ra = GU.rauschen(E);
    if (ra && ra.art)
      o.push(
        `<details data-o="gr"><summary>Woher kommt das Rauschen?</summary><p>${{ strahler: 'Das Rauschen steigt mit der Dicke stark an. Das passt zur Statistik des Strahlers: längere Messzeit hilft, zusätzlich Strahleralter prüfen.', elektronik: 'Das Rauschen ist bei allen Dicken in µm etwa gleich. Das passt eher zu Elektronik oder Nullpunkt als zum Strahler. Längere Messzeit hilft dann wenig.', auflage: 'Das Rauschen wächst im gleichen Maß wie die Dicke. Das passt eher zu Auflage, Schwingung oder Bandlage als zum Strahler.' }[ra.art]}</p><ul class="qb">${ra.P.map(p => `<li><span>${us(p.s)} µm</span><i style="--w:${((p.v / Math.max(...ra.P.map(x => x.v))) * 100).toFixed(1)}%"></i><b>${f(p.v, 2)} µm</b></li>`).join('')}</ul></details>`
      );
    const sm = signal(E),
      si = sm && H.signal && H.signal(x.n, X.L.length, sm);
    if (si) o.push(`<details data-o="gs" open><summary>Signal im Vergleich zu früher</summary>${si}</details>`);
    const p = E.multi && GU.quer(E);
    if (p)
      o.push(
        `<details data-o="gp"${p.k || p.b ? ' open' : ''}><summary>Querprofil</summary><p>${p.k ? 'Die Werte laufen quer über die Breite schräg: ' + sg(p.keil, 3) + ' % vom ersten bis zum letzten Kanal. Entweder liegt das Blech schräg oder ein Rand ist verschoben. Der Drehtest zeigt, was es ist.' : p.b ? 'Die Mitte liegt ' + f(Math.abs(p.ball), 3) + ' % ' + (p.ball < 0 ? 'über' : 'unter') + ' dem Rand. Das kann das Blech sein oder der Abgleich der Ränder.' : 'Kein Keil und kein Bogen über die Breite.'}</p></details>`
      );
    const z = GU.messzeit(E);
    if (z)
      o.push(
        `<details data-o="gz"${z.gut ? '' : ' open'}><summary>Messzeit</summary><p>${z.gut ? 'Die Messzeit reicht. Das Rauschen ist klein gegen die Toleranz.' : (z.soll ? 'Empfohlen sind etwa ' + f(z.soll, 0) + ' ms statt ' + f(z.ist, 0) + ' ms' : 'Miss etwa ' + f(z.f, 1) + '-mal so lange') + ', gerechnet für ' + us(z.s) + ' µm. Vierfache Zeit halbiert das Rauschen.'}</p></details>`
      );
    if (E.KA.some(k => k.lohnt && k.alt))
      o.push(
        `<details data-o="gn"><summary>So sähe es nach neuen BS-Faktoren aus</summary>${(() => {
          const n = GU.nach(E),
            [w, h] = mass();
          return `<p>${n.aus ? n.aus + ' von ' + n.M.length + ' Messungen blieben außerhalb.' : 'Alle Messungen lägen in der Toleranz.'} ${E.KN.length > 1 ? 'Alle Faktoren stehen unter „Diagramme“ in der Tabelle „Je Kanal“.' : ''}</p>${bsTab(E)}<div class="mwp">${MW.svg(MW.bild('dicke', n, w, h), w, h, 'Vorschau nach dem Abgleich')}</div><p class="mut">Nur eine Rechnung. Nach dem Abgleich immer neu messen.</p>`;
        })()}</details>`
      );
    if (E.bsWarum)
      o.push(
        `<details data-o="gb" open><summary>Kein neuer BS-Faktor vorgeschlagen</summary><p>${E.bsWarum === 'satz' ? 'Die Abweichung ist nicht größer als die Genauigkeit der Bleche. Ein neuer Faktor könnte den Fehler der Bleche in die Anlage übertragen.' : 'Ein neuer Faktor behebt diese Ursache nicht. Kläre zuerst, was unter dem Ergebnis steht, und miss dann neu.'}</p></details>`
      );
    const tr = H.trend && H.trend(x.n, X.L.length);
    if (tr) o.push(`<details data-o="gt" open><summary>Trend dieser Anlage</summary>${tr}</details>`);
    b.innerHTML = `<h2>Güte der Messung</h2>${o.join('') || '<p class="mut">Mit Wiederholungen und mehreren Dicken kann die App hier mehr sagen.</p>'}`;
  }
  // ---------- Drehtest: dieselbe Dicke normal und um 180° gedreht ----------
  const DF = {
      kanal: ['liegt am Kanal', 'Der Fehler blieb nach dem Drehen beim Kanal. BS-Faktor anpassen und zur Kontrolle neu messen.'],
      blech: ['liegt am Blech', 'Der Fehler ist mit dem Blech auf die andere Seite gewandert. Den Faktor nicht ändern, das Blech tauschen.'],
      weg: ['ist verschwunden', 'Nach dem Drehen war der Fehler weg. Es war wohl Schmutz oder Luft im Stapel. Alle Dicken neu messen.'],
      beides: ['nicht eindeutig', 'Kanal und Blech tragen beide bei. Miss noch einmal mit einem anderen Blech.'],
      mitte: ['mit Drehen nicht zu klären', 'Dieser Kanal liegt in der Mitte und misst nach dem Drehen dieselbe Stelle. Verschiebe das Blech quer um einige Zentimeter.']
    },
    dGramm = x => {
      const r = GU.drehtest(x.E, x.D);
      if (!r) return '<p class="note">Der Drehtest passt nicht zu den Messdateien. Er braucht dieselben Kanäle und mindestens eine gleiche Dicke.</p>';
      if (!r.A.length) return '<p>Kein Kanal liegt gegenüber den anderen außerhalb. Der Drehtest ist unauffällig.</p>';
      return r.A.map(a => `<div class="urs"><b>Kanal ${a.k} ${DF[a.f][0]}</b><p>${DF[a.f][1]}</p><p class="mut">Abweichung im Vergleich zur Toleranz: vorher ${sg(a.n * 100, 0)} %, gedreht ${sg(a.g * 100, 0)} %, gegenüber Kanal ${a.m} ${sg((r.L.find(q => q.k === a.m) || a).g * 100, 0)} %.</p></div>`).join('');
    };
  function drehen() {
    const x = akt();
    H.full(
      'Drehtest',
      `<p>So findest du heraus, ob der Fehler am Kanal oder am Blech liegt.</p><ol class="dts"><li>Nimm eine Dicke, bei der der Fehler deutlich ist.</li><li>Drehe das Blech um 180°, ohne sonst etwas zu ändern.</li><li>Miss dreimal und speichere die Dateien.</li><li>Lade sie hier.</li></ol><p class="mut">Arbeiten an Strahler und Detektoren nur nach den Strahlenschutzregeln der Anlage.</p><label class="drop main">Messdateien mit gedrehtem Blech laden<small>${x.D ? 'geladen, ' + viel(x.D.M.length, 'Messung', 'Messungen') : 'Sie zählen nicht zum Ergebnis'}</small><input type="file" id="dtF" multiple accept=".csv,.txt,.tsv,.xlsx,.xlsm,.zip,text/csv,text/plain"></label><div id="dtE" style="margin-top:14px">${x.D ? dGramm(x) : ''}</div>`,
      x.D ? [['Drehtest löschen', '', async () => { const zr = await dateiWeg(X.Q.filter(q => q.c.ph === 'g' && q.sy === x.i)); H.closeFull(); await zeig(); H.weg('Drehtest gelöscht', zr); }], ['Fertig', 'pri', () => H.closeFull()]] : []
    );
    $('dtF').onchange = async e => {
      const fs = [...e.target.files];
      e.target.value = '';
      await einlesen(fs, 'g');
      if (!H.da() || !$('dtE')) return;
      drehen();
      if (!akt().D) $('dtE').textContent = msg || 'Diese Dateien sind schon geladen oder enthalten keine Messwerte.';
    };
  }
  // ---------- Drift-Test: alle Dicken noch einmal, von dick nach dünn ----------
  const DA = {
      drift: ['Es ist Drift', 'Die Anzeige wandert während der Messung. Die Kennlinie ist in Ordnung.', 'Aufwärmzeit, Temperatur und Nullabgleich prüfen. Danach alle Dicken neu messen. Nicht linearisieren.'],
      beides: ['Drift und eine bleibende Abweichung', 'Die Anzeige wandert, und auch ohne Drift liegt etwas außerhalb der Toleranz.', 'Zuerst die Drift beheben, dann neu messen. Erst danach abgleichen oder linearisieren.'],
      fest: ['Keine Drift', 'Hin und zurück kommt dasselbe heraus. Die Abweichung gehört zur Anlage oder zu den Blechen.', 'Kennlinie, Abgleich und Blechsatz prüfen. Drift ist ausgeschlossen.'],
      sprung: ['Zwischen den Durchgängen hat sich etwas geändert', 'Alle Werte sind um etwa denselben Betrag verschoben.', 'Wurde dazwischen abgeglichen oder etwas gereinigt? Wenn nicht, beide Durchgänge wiederholen.'],
      nichts: ['Alles in Ordnung', 'Keine Drift, und im Mittel liegen alle Dicken in der Toleranz.', 'Die Auffälligkeit kam nicht wieder. Im Bericht als einmalige Störung erwähnen.'],
      folge: ['Nicht auswertbar', 'Die zweite Messung hat dieselbe Reihenfolge wie die erste.', 'Von dick nach dünn messen, dann hier laden.']
    },
    drRes = x => (x.R && GU ? GU.drifttest(x.E, x.R) : null);
  function drErg(x) {
    const r = drRes(x);
    if (!r) return '<p class="note">Der Drift-Test passt nicht zu den Messdateien. Er braucht dieselben Kanäle und mindestens drei gleiche Dicken.</p>';
    const [t, w, te] = DA[r.art];
    return `<div class="urs"><b>${t}${r.art === 'drift' || r.art === 'beides' ? ': ' + sg(r.b, 3) + ' %' + (r.min ? ' in ' + f(r.min, 0) + ' Minuten' : ' vom Anfang bis zum Ende') : ''}</b><p>${w}</p><p>${te}</p></div>${
      r.art === 'folge' ? '' : `<div class="scroll mwx" tabindex="0" role="region" aria-label="Drift-Test"><table><thead><tr><th>Soll µm</th><th>Hin %</th><th>Zurück %</th><th>${/^(drift|beides)$/.test(r.art) ? 'Ohne Drift %' : 'Mittel %'}</th></tr></thead><tbody>${r.P.map(p => `<tr><td>${us(p.s)}</td><td>${sg(p.h, 3)}</td><td>${sg(p.r, 3)}</td><td class="${Math.abs(p.m) > p.l ? 'bad' : ''}">${sg(p.m, 3)}</td></tr>`).join('')}</tbody></table></div><p class="mut">Die letzte Spalte zeigt, was ohne Drift übrig bleibt. Das gehört zur Kennlinie oder zu den Blechen.</p>`
    }`;
  }
  function driften() {
    const x = akt(),
      plan = x.plan.length > 2;
    H.full(
      'Drift-Test',
      `<p>So findest du heraus, ob die Werte wandern oder ob die Kennlinie krumm ist. Du misst dieselben Dicken noch einmal, nur rückwärts.</p><ol class="dts"><li>Nichts abgleichen und nichts verstellen.</li><li>Gleich weitermessen, von dick nach dünn.</li><li>Diese Messung als eigene Dateien speichern.</li><li>Hier laden.</li></ol>${plan ? '<button id="dfP" style="width:100%;margin-bottom:10px">Stapelplan rückwärts</button>' : `<p class="mut">Reihenfolge: ${[...x.E.SW].filter(s => s > 0).reverse().slice(0, 12).map(us).join(', ')} µm</p>`}<label class="drop main">Messdateien vom Rückweg laden<small>${x.R ? 'geladen, ' + viel(x.R.M.length, 'Messung', 'Messungen') : 'Sie zählen nicht zum Ergebnis'}</small><input type="file" id="dfF" multiple accept=".csv,.txt,.tsv,.xlsx,.xlsm,.zip,text/csv,text/plain"></label><div id="dfE" style="margin-top:14px">${x.R ? drErg(x) : ''}</div>`,
      x.R ? [['Drift-Test löschen', '', async () => { const zr = await dateiWeg(X.Q.filter(q => q.c.ph === 'd' && q.sy === x.i)); H.closeFull(); await zeig(); H.weg('Drift-Test gelöscht', zr); }], ['Fertig', 'pri', () => H.closeFull()]] : []
    );
    if (plan) $('dfP').onclick = () => live(true);
    $('dfF').onchange = async e => {
      const fs = [...e.target.files];
      e.target.value = '';
      await einlesen(fs, 'd');
      if (!H.da() || !$('dfE')) return;
      driften();
      if (!akt().R) $('dfE').textContent = msg || 'Diese Dateien sind schon geladen oder enthalten keine Messwerte.';
    };
  }
  function auff({ E, y }) {
    const b = $('mwA'),
      L = E.P;
    b.hidden = !E.M.length;
    if (b.hidden) return;
    const t = opt(X.m, 'test'),
      w = L.filter(p => p.st === 'warn').length;
    b.innerHTML = L.length
      ? `<h2>${w ? viel(w, 'Punkt bitte prüfen', 'Punkte bitte prüfen') : 'Hinweis'}</h2>${L.map((p, i) => `<details class="tst ${p.st}" data-o="t${p.id}"><summary><span><b>${esc(p.t)}</b><small>${esc(p.w)}</small><em class="stf s${p.g}">${{ s: 'Festgestellt', w: 'Wahrscheinlich', v: 'Verdacht' }[p.g] || ''}</em></span></summary>${t ? `<p><b>${p.ja ? 'Test:' : 'So geht es weiter:'}</b> ${esc(p.te)}</p>${p.ja ? `<ul><li>${esc(p.ja)}</li><li>${esc(p.nein)}</li></ul>` : ''}` : ''}</details>`).join('')}${E.naht && !y.vn && !y.ab && L.some(p => /^(drift|kdrift|streu|versatz|null|kanal|ukanal|block)$/.test(p.id)) ? `<div class="note abn"><p>Du hast alle Dicken zweimal gemessen. Hast du dazwischen abgeglichen?</p><button class="sm" data-ab="${E.naht}">Ja, um ${uhr(E.naht)} Uhr trennen</button></div>` : ''}${L.some(p => p.ja) ? '<p class="mut">Vorschläge aus dem Muster der Messwerte. Arbeiten an Strahler und Detektoren nur nach den Strahlenschutzregeln der Anlage.</p>' : ''}`
      : '<h2>Nichts Auffälliges</h2><p class="mut">Die App hat nach Drift, Versatz, Krümmung, Ausreißern, fehlenden Dicken und auffälligen Kanälen gesucht.</p>';
  }
  const uhr = t => new Date(t).toISOString().slice(11, 16);
  const DN = {
    dicke: [
      'Über der Dicke',
      'Jeder Punkt ist eine Messung. Die Linie verbindet die Mittelwerte, die grüne Fläche ist die Toleranz.',
      'Abweichung vom Sollwert in %'
    ],
    alle: [
      'Alle Kanäle',
      'Die kräftige Linie ist der Mittelwert über alle Kanäle, jeder zählt gleich viel. Die Fläche reicht vom kleinsten bis zum größten Kanal.',
      'Dicke über alle Kanäle: Abweichung in %'
    ],
    kammern: [
      'Alle Kammern',
      'Die kräftige Linie ist der Mittelwert über alle Kammern, jede zählt gleich viel. Die Fläche reicht von der kleinsten bis zur größten Kammer.',
      'Dicke über alle Kammern: Abweichung in %'
    ],
    kanal: ['Je Kanal', 'Jede Linie ist eine Dicke: hell ist dünn, dunkel ist dick.', 'Abweichung je Kanal in %'],
    farbe: [
      'Farbtafel',
      'Eine Spalte je Kanal, eine Zeile je Dicke. Je kräftiger die Farbe, desto näher an der Grenze.',
      'Alle Kanäle und Dicken auf einen Blick'
    ],
    folge: [
      'Reihenfolge',
      'Abstand jeder Messung zum Mittelwert derselben Dicke. Steigt oder fällt die Linie, wandern die Werte.',
      'Verlauf während der Messung in %'
    ],
    linear: ['Linearität', 'Abstand der Mittelwerte zur Ausgleichsgeraden.', 'Abstand zur Geraden in µm']
  };
  const mass = () => (H.LAP.matches ? [760, 330] : innerWidth > 700 ? [700, 320] : [358, 280]);
  // Kanäle ein- und ausblenden: nur die Ansicht. Die Messwerte und die gespeicherte Datei behalten alle Kanäle.
  const kvRow = E =>
    E.KN.length > 1
      ? `${E.KN.length > 8 ? `<details class="mwm" data-o="kv"><summary>Kanäle ein- und ausblenden${versteckt.size ? ', ' + versteckt.size + ' ausgeblendet' : ''}</summary>` : ''}<div class="mwkv" role="group" aria-label="Kanäle ein- und ausblenden"><span class="mut">Kanäle:</span>${E.KN.map(
          k => `<button data-kv="${esc(k)}" aria-pressed="${!versteckt.has(k)}">${esc(k)}</button>`
        ).join('')}${versteckt.size ? '<button class="ghost" data-kv="*">Alle</button>' : ''}</div>${E.KN.length > 8 ? '</details>' : ''}`
      : '';
  // Auswertung zum Diagramm „Alle Kanäle“: Mittel aller Kanäle neben der Mittendicke
  function alleTab(E) {
    const L = E.ZA.filter(z => z.p != null),
      u = L.filter(z => z.u != null).reduce((a, z) => (!a || Math.abs(z.u) > Math.abs(a.u) ? z : a), null),
      li = q => (q && q.nlp != null ? f(q.nlp, 3) + ' %' : 'braucht drei Dicken');
    return `<div class="scroll mwx" tabindex="0" role="region" aria-label="${E.multi ? 'Dicke über alle Kanäle' : 'Dicke über alle Kammern'}"><table><thead><tr><th>Soll µm</th><th>Mittel µm</th><th>Alle %</th>${E.multi ? '<th>Mitte %</th><th>Mitte − alle %</th>' : ''}<th>Kleinster %</th><th>Größter %</th></tr></thead><tbody>${L.map(z => `<tr class="${z.aus ? 'aus' : ''}"><td>${us(z.s)}</td><td>${us(z.m)}</td><td class="w">${sg(z.p, 3)}</td>${E.multi ? `<td>${z.mp == null ? '–' : sg(z.mp, 3)}</td><td>${z.u == null ? '–' : sg(z.u, 3)}</td>` : ''}<td>${sg(z.lo, 3)}</td><td>${sg(z.hi, 3)}</td></tr>`).join('')}</tbody></table></div>${
      E.multi && u
        ? `<p>${Math.abs(u.u) < 0.0005 ? 'Mitte und alle Kanäle zeigen dieselbe Dicke.' : `Größter Unterschied zwischen Mitte und allen Kanälen: ${sg(u.u, 3)} % bei ${us(u.s)} µm.`} Linearitätsfehler: Mittendicke ${li(E.zl)}, alle Kanäle ${li(E.za)}.</p><p class="mut">Für das Urteil zählt weiter jede einzelne Messung.</p>`
        : `<p>Linearitätsfehler über alle Kammern: ${li(E.za)}.</p>`
    }`;
  }
  function diagramm({ E, V, B }) {
    const b = $('mwD');
    b.hidden = !E.M.length;
    if (b.hidden) {
      b.innerHTML = '';
      return;
    }
    const [w, h] = mass(),
      C = B ? MW.vergl(E, B) : null,
      v = dia !== 'dicke' ? null : C && C.D.length > 1 ? C : V && V.D.length > 1 && offen.has('vor') ? V : null,
      da = Object.keys(DN).filter(k => k !== 'kammern' && MW.bild(k, E, w, h));
    if (!da.includes(dia)) dia = da[0] || 'dicke';
    // Beim Dickenmesser heißen die Kanäle Kammern
    const dn = (k, i) => (k === 'alle' && !E.multi ? DN.kammern : DN[k])[i],
      sys = X.L.filter(x => x.E.Z.length),
      O = dia === 'sys' ? null : MW.bild(dia, E, w, h, false, v, mark, versteckt);
    b.innerHTML = `<h2>${dn(dia, 2)}${{ alle: E.multi ? hq('alle') : '', farbe: hq('farb'), linear: hq('lin'), folge: hq('drift') }[dia] || ''}</h2>${da.length > 1 ? `<div class="seg mws" role="group" aria-label="Diagramm">${da.map(k => `<button data-g="${k}" aria-pressed="${k === dia}">${dn(k, 0)}</button>`).join('')}</div>` : ''}<p class="mwl">${MW.legende(
      dia,
      E
    )
      .map(
        ([c, t]) =>
          `<span><i class="${c === 'au' ? 'au' : ''}" style="background:${c === 'au' ? 'none' : `var(--mw-${c})`}"></i>${esc(t)}</span>`
      )
      .join(
        ''
      )}${v ? '<span><i style="background:var(--mw-alt)"></i>' + (C && v === C ? 'vor dem Abgleich' : 'vorher') + '</span>' : ''}</p>${dia === 'alle' ? '' : kvRow(E)}<div class="mwp">${MW.svg(O, w, h, dn(dia, 2))}<div class="mwt" hidden></div></div>${mark ? `<p class="mwh"><span><b>Markiert:</b> ${esc(mark.t.split('\n').join(', '))}</span><button class="sm" data-mx="1">Aufheben</button></p>` : ''}<p class="mut">${dn(dia, 1)}</p>${dia === 'alle' ? alleTab(E) : ''}${
      sys.length > 1
        ? `<h2 style="margin-top:22px">Alle Systeme im Vergleich</h2><p class="mwl">${sys.map((x, i) => `<span><i style="background:var(--mw-s${i % 6})"></i>${esc(x.n)}</span>`).join('')}</p><div class="mwp">${MW.svg(MW.bildSys(sys, w, h), w, h, 'Dicke aller Systeme')}<div class="mwt" hidden></div></div>${MW.strassen(
            sys
          )
            .map(g =>
              g.Z.length
                ? `<h3>Systeme zueinander, ${esc(g.str)}</h3><div class="scroll mwx" tabindex="0" role="region" aria-label="Vergleich der Systeme"><table><thead><tr><th>Soll µm</th>${g.g.map(x => `<th>${esc(x.n)} %</th>`).join('')}<th>Unterschied %</th></tr></thead><tbody>${g.Z.map(z => `<tr><td>${us(z.s)}</td>${z.p.map(p => `<td>${sg(p, 3)}</td>`).join('')}<td class="w">${f(z.sp, 3)}</td></tr>`).join('')}</tbody></table></div>`
                : `<p class="mut">In ${esc(g.str)} haben die Systeme keine gemeinsame Dicke. Ein Vergleich ist so nicht möglich.</p>`
            )
            .join('')}`
        : ''
    }`;
  }
  // ---------- Messplan ----------
  const saetze = () => H.W().bleche || [],
    satzVon = y => saetze().find(s => s.id === (y.pl && y.pl.satz)) || (saetze().length === 1 ? saetze()[0] : null),
    // Der zweite Blechsatz ist immer ein anderer als der erste
    satz2Von = y => (y.ns === 2 ? saetze().find(s => s.id === y.s2 && s !== satzVon(y)) || null : null);

  function messplan({ y, E }) {
    const m = X.m,
      z = zweck(m),
      [v, b, q] = berei(m, y),
      s = satzVon(y),
      p = y.pl && y.pl.m && y.pl.m.length ? y.pl : null,
      modus = y.mod || 'b',
      n = y.anz || (v ? MW.autoN(b / v, z) : z === 'ibn' ? 10 : 4),
      zwei = y.dg !== 1,
      D = p ? p.m.filter(x => x.ok && (!zwei || x.ok2)).length : 0,
      wi = !!y.wm,
      s2 = satz2Von(y),
      art = s && s.u > 0 && !(s.um > 0) ? 'p' : y.ba === 'p' ? 'p' : 'm',
      gk = s && s.w && s.w.sys && s.w.sys[sysKey(y)];
    $('mwP').innerHTML =
      `<details data-o="plan" class="gr"><summary><h2>Messplan</h2><small>${wi ? 'Bleche wichten' : p ? viel(p.m.length, 'Dicke', 'Dicken') + ' geplant' + (D ? ', ' + D + ' gemessen' : '') : ZW[z]}</small></summary>
  <div class="seg" role="group" aria-label="Wofür wird gemessen?">${Object.entries(ZW)
    .map(([k, t]) => `<button data-zw="${k}" aria-pressed="${!wi && z === k}">${t.replace(': ', '<small>')}</small></button>`)
    .join(
      ''
    )}<button data-zw="wich" aria-pressed="${wi}">Wichten<small>Bleche genauer machen</small></button></div>${wi ? '' : `<p class="mut">${z === 'ibn' ? 'Die Dicken decken den ganzen Messbereich der Anlage ab, damit die Linearität der kompletten Kurve geprüft ist.' : 'Wenige Dicken reichen: dünn, mittel und dick. Geprüft wird nur, ob die Kalibrierung noch stimmt.'}</p>`}
  <div class="rf"${wi ? ' style="margin-top:12px"' : ''}><div><label for="mwVo">Messbereich von (µm)</label><input id="mwVo" inputmode="decimal" autocomplete="off" value="${esc(kom(v))}" placeholder="100"></div><div><label for="mwBi">bis (µm)</label><input id="mwBi" inputmode="decimal" autocomplete="off" value="${esc(kom(b))}" placeholder="6000"></div></div>${q ? `<p class="mut">Messbereich ${q}.</p>` : ''}
  <div class="rf" style="margin-top:12px"><div><label for="mwSa">Blechsatz</label><select id="mwSa">${
    saetze().length
      ? `${s ? '' : '<option value="">bitte wählen</option>'}${saetze()
          .map(
            x => `<option value="${esc(x.id)}"${s === x ? ' selected' : ''}>${esc(x.n)} (${viel(x.p.length, 'Blech', 'Bleche')})</option>`
          )
          .join('')}`
      : '<option value="">noch keiner geladen</option>'
  }</select></div><div style="align-self:end"><label class="btnl">Blechliste laden<input type="file" id="mwBl" accept=".csv,.txt,.xlsx,.xlsm"></label></div><div style="align-self:end"><label class="btnl">Blechliste fotografieren<input type="file" id="mwFo" accept="image/*"></label></div></div>
  ${
    s
      ? `<p class="mut">${us(Math.min(...s.p.map(x => x[1])))} bis ${us(Math.max(...s.p.map(x => x[1])))} µm, alle zusammen ${us(s.p.reduce((a, x) => a + x[1], 0))} µm. <button class="lnk" data-bx="${esc(s.id)}">Satz entfernen</button></p>
  <div class="rf btol"><div><label for="mwBt">Genauigkeit der mechanischen Dicke ±</label><input id="mwBt" inputmode="decimal" autocomplete="off" value="${esc(kom(art === 'p' ? s.u : s.um))}" placeholder="${art === 'p' ? '0,1' : '1'}"></div><div class="seg" role="group" aria-label="Einheit der Genauigkeit"><button data-ba="m" aria-pressed="${art === 'm'}">µm je Blech</button><button data-ba="p" aria-pressed="${art === 'p'}">% der Dicke</button></div></div>${s.um > 0 || s.u > 0 ? '' : '<p class="mut">Steht im Zertifikat des Blechsatzes. Ohne Angabe rechnet die App beim Suchen der Ursache mit ± 1 µm.</p>'}
  ${wi ? WU.karte({ y, E, n: sName(m, m.ak), W: akt().W }, s, b, H, sName(m, m.ak)) : `<span class="lb" style="margin-top:14px;display:block">Wie viele Blechsätze hast du dabei?</span><div class="seg" role="group" aria-label="Wie viele Blechsätze hast du dabei?"><button data-ns="1" aria-pressed="${y.ns === 1}">Einen</button><button data-ns="2" aria-pressed="${y.ns === 2}">Zwei</button></div>${
    y.ns === 2
      ? saetze().length > 1
        ? `<label for="mwS2" style="margin-top:12px">Zweiter Blechsatz</label><select id="mwS2"><option value="">bitte wählen</option>${saetze()
            .filter(x => x !== s)
            .map(x => `<option value="${esc(x.id)}"${s2 === x ? ' selected' : ''}>${esc(x.n)} (${viel(x.p.length, 'Blech', 'Bleche')})</option>`)
            .join('')}</select><p class="mut">${s2 ? 'Der Messplan enthält zusätzlich drei Stapel aus diesem Satz. So trennt die App den Abgleich vom Blechsatz.' : 'Wähle den zweiten Satz. Danach neu planen.'}</p>`
        : '<p class="note">Lade auch die Blechliste des zweiten Satzes. Danach wählst du hier beide aus.</p>'
      : y.ns === 1
        ? `<label class="chk"><input type="checkbox" id="mwKo"${kontrolleAn(y, z) ? ' checked' : ''}><span>Kontrolle mit anderen Blechen<span class="mut">Bis zu drei kurze Messungen mehr. Damit trennt die App auch mit einem Satz den Nullpunkt von einem falschen Blech.</span></span></label>`
        : ''
  }${
    s.w
      ? `<span class="lb" style="margin-top:14px;display:block">Welche Dicken gelten als Soll?</span><div class="seg" role="group" aria-label="Welche Dicken gelten als Soll?"><button data-sw="0" aria-pressed="${y.sw !== 1}">Mechanisch</button><button data-sw="1" aria-pressed="${y.sw === 1}">Gewichtet<small>vom ${esc(s.w.tag)}</small></button></div>${y.sw === 1 ? (gk ? `<label class="chk"><input type="checkbox" id="mwSf"${y.sf === 1 ? ' checked' : ''}><span>Sampleset-Faktor ${f(gk.f, 5)} anwenden<span class="mut">Bestimmt am ${esc(gk.tag)} für dieses Messsystem.</span></span></label>` : '<p class="mut">Für dieses Messsystem ist noch kein Sampleset-Faktor bestimmt. Es gelten die Faktoren je Blech.</p>') : ''}`
      : ''
  }
  <div class="seg" role="group" aria-label="Wie soll geplant werden?" style="margin-top:12px"><button data-mo="b" aria-pressed="${modus === 'b'}">App wählt die Dicken</button><button data-mo="d" aria-pressed="${modus === 'd'}">Ich gebe Dicken vor</button></div>
  ${modus === 'b' ? `<div class="rf" style="margin-top:12px"><div><label for="mwAn">Anzahl Dicken</label><input id="mwAn" inputmode="numeric" value="${n}"></div><div style="align-self:end"><button class="pri" data-pl="b" style="width:100%">${p ? 'Neu planen' : 'Messplan erstellen'}</button></div></div>` : `<label for="mwWu" style="margin-top:12px">Dicken in µm</label><input id="mwWu" autocomplete="off" value="${esc(y.wu || '')}" placeholder="50, 1000, 1500"><button class="pri" data-pl="d" style="margin-top:10px;width:100%">Passende Bleche suchen</button>`}
  <span class="lb" style="margin-top:14px;display:block">Durchgänge</span><div class="seg" role="group" aria-label="Durchgänge"><button data-dg="2" aria-pressed="${zwei}">Zwei<small>hin und zurück, empfohlen</small></button><button data-dg="1" aria-pressed="${!zwei}">Einer<small>ohne Drift-Prüfung</small></button></div>`}`
      : '<p class="mut">Mit der Blechliste sucht die App die passenden Stapel. Spalten: Blechnummer und Dicke.</p>'
  }
  <div class="msg" id="mwPm" role="status">${esc(bmsg)}</div>
  ${p && !wi ? `<ol class="mpl">${p.m.map((x, i) => `<li class="${x.ok && (!zwei || x.ok2) ? 'ok' : ''}"><b>${us(x.t)} µm</b>${x.s === 2 ? `<small>Zweiter Blechsatz${s2 ? ', ' + esc(s2.n) : ''}</small>` : x.ko ? '<small>Kontrolle mit einem anderen Blech</small>' : ''}${x.w ? `<small>Wunsch ${us(x.w)} µm, ${sg(((x.t - x.w) / x.w) * 100, 1)} %</small>` : ''}<span>${viel(x.b.length, 'Blech', 'Bleche')}: ${esc(BL.kurz(x.b))}</span></li>`).join('')}</ol><div class="row mwb"><button class="pri" data-pl="live">${D ? 'Stapelplan fortsetzen' : 'Stapelplan öffnen'}</button><button data-pl="csv">Bleche als CSV</button><button data-pl="xl">Bleche als Excel</button></div>` : ''}</details>`;
  }
  function laden({ i, y, n }, mp, Q) {
    const m = X.m,
      L = X.L.length,
      o = (sel, A) => A.map(([v, t]) => `<option value="${v}"${String(v) === String(sel) ? ' selected' : ''}>${esc(t)}</option>`).join(''),
      eh = [
        ['', 'bitte wählen'],
        ['mm', 'mm'],
        ['µm', 'µm (my)']
      ],
      D = Q.map((q, k) => [q, k]).filter(([q]) => q.sy === i && !q.hand && !/^[gdw]$/.test(q.c.ph || '')),
      ims = D.length > 2 && D.every(([q]) => q.T.ims),
      vn = !!(y.vn || y.ab),
      vo = D.filter(([q]) => q.c.ph === 'v').length,
      zt = X.L[i].E.mitT || (X.L[i].B && X.L[i].B.mitT),
      ta = y.ab ? new Date(y.ab).toISOString() : '';
    const eins = ([q, k]) => {
      const c = q.c,
        N = q.T.cols.filter(x => x.num);
      return `<div class="mwf${q.aus ? ' zu' : ''}"><div class="mh"><b>${esc(q.name)}</b><label class="chk"><input type="checkbox" data-a="${k}"${q.aus ? '' : ' checked'}><span>auswerten</span></label></div>${
        q.aus
          ? ''
          : `${q.T.ims ? `<p class="mut">Datei aus dem Messsystem${q.T.geraten ? ', Kopfzeile fehlt, bekannte Spaltenfolge benutzt' : ''}. Gemessen wird mit ${esc(c.k.map(x => q.T.cols[x].name).join(', '))}.</p>` : ''}<details data-o="z${q.id}"${q.T.ims || (c.s >= 0 && c.k.length && c.eS) ? '' : ' open'}><summary>Spalten zuordnen</summary><div class="rf"><div><label for="s${k}">Sollwert steht in</label><select id="s${k}" data-s="${k}">${o(c.s, [[-1, 'bitte wählen'], ...N.map(x => [x.i, x.name])])}</select></div><div><label for="u${k}">Einheit Soll in der Datei</label><select id="u${k}" data-e="${k},eS">${o(c.eS, eh)}</select></div></div><div class="mwc" role="group" aria-label="Messkanäle"><span class="lb">Messkanäle</span><div>${
              N.filter(x => x.i !== c.s)
                .map(x => `<button class="sm" data-k="${k},${x.i}" aria-pressed="${c.k.includes(x.i)}">${esc(x.name)}</button>`)
                .join('') || '<span class="mut">keine weiteren Zahlenspalten</span>'
            }</div></div><div class="rf"><div><label for="v${k}">Einheit der Kanäle in der Datei</label><select id="v${k}" data-e="${k},eI">${o(c.eI, eh)}</select></div></div></details>`
      }${vn && !y.ab ? `<div class="seg" role="group" aria-label="Messreihe"><button data-ph="${k},v" aria-pressed="${c.ph === 'v'}">vor dem Abgleich</button><button data-ph="${k},n" aria-pressed="${c.ph !== 'v'}">nach dem Abgleich</button></div>` : ''}${
        L > 1
          ? `<div class="rf"><div><label for="y${k}">Messsystem</label><select id="y${k}" data-y="${k}">${o(
              q.sy,
              m.sy.map((_, j) => [j, sName(m, j)])
            )}</select></div></div>`
          : ''
      }</div>`;
    };
    // Was wurde in den Dateien erkannt? Unklares steht oben und in Gelb
    const erk = D.map(([q]) => {
        const c = q.c,
          M = q.aus ? 0 : (X.L[i].E.M.concat(X.L[i].B ? X.L[i].B.M : [])).filter(m => m.f === q.id || m.q === q.name).length,
          gut = !q.aus && c.s >= 0 && c.k.length && c.eS && c.eI;
        return [gut || q.aus ? 1 : 0, `<li><i class="mkr ${q.aus ? '' : gut ? 'ok' : 'gelb'}"></i><span><b>${esc(q.name)}</b><small>${q.aus ? 'wird nicht ausgewertet' : gut ? '' + (c.eS === 'mm' || c.eI === 'mm' ? 'mm in der Datei, umgerechnet in µm' : 'Soll und Messwert in µm') + (M ? ', ' + viel(M, 'Messung', 'Messungen') : '') : 'Spalten oder Einheit bitte unten zuordnen, die Datei zählt noch nicht mit'}</small></span></li>`];
      }),
      erkannt = erk.length ? `<h3>Erkannt</h3><ul class="ve">${erk.sort((a, b) => a[0] - b[0]).map(x => x[1]).join('')}</ul>` : '';
    const chk = `<label class="chk"><input type="checkbox" id="mwVn"${vn ? ' checked' : ''}><span>Vor und nach dem Abgleich gemessen<span class="mut">Zwei Messreihen getrennt auswerten und vergleichen.</span></span></label>`;
    $('mwQ').innerHTML = `<h2>Messdateien${L > 1 ? ' von ' + esc(n) : ''}</h2>${mp && vn ? chk : ''}${
      mp && vn && !y.ab
        ? `<div class="vnl">${[
            ['v', 'Vorher', 'Messdateien vor dem Abgleich', vo],
            ['n', 'Nachher', 'Messdateien nach dem Abgleich', D.length - vo]
          ]
            .map(
              ([p, t, s, z]) =>
                `<label class="drop${z ? '' : ' main'}">${t} laden<small>${z ? viel(z, 'Datei', 'Dateien') + ' geladen' : s}</small><input type="file" data-mu="${p}" multiple accept=".csv,.txt,.tsv,.xlsx,.xlsm,.zip,text/csv,text/plain"></label>`
            )
            .join('')}</div>`
        : mp
          ? `<label class="drop${Q.length ? '' : ' main'}">${D.length ? 'Weitere Messdateien laden' : 'Messdateien laden (CSV, TXT, Excel, ZIP)'}<small>Eine Datei je Kanal oder alle Kanäle in einer Datei</small><input type="file" id="mwU" multiple accept=".csv,.txt,.tsv,.xlsx,.xlsm,.zip,text/csv,text/plain"></label>`
          : ''
    }<div class="msg" id="mwUm" role="status">${esc(msg)}</div>${erkannt}${mp && !vn ? chk : ''}${mp ? `${vn && !vo && (zt || y.ab) ? `<div class="rf"><div><label for="mwAd">Abgleich am</label><input id="mwAd" type="date" value="${ta.slice(0, 10)}"></div><div><label for="mwAu">um</label><input id="mwAu" type="time" value="${ta.slice(11, 16)}"></div></div><p class="mut">Nur ausfüllen, wenn beide Reihen in denselben Dateien stehen.</p>` : ''}` : ''}${ims ? `<details data-o="fl" class="mwfl"><summary>${D.length} Dateien geladen, je Kanal eine</summary>${D.map(eins).join('')}</details>` : D.map(eins).join('')}${D.length ? `<button class="ghost sm" data-lw="1">${D.length > 1 ? `Alle ${D.length} Dateien${L > 1 ? ' dieses Systems' : ''} entfernen` : 'Messdatei entfernen'}</button>` : ''}`;
  }
  function einst(m, { y, E, i }) {
    const v = X.L.length > 1,
      cb = (k, t, d) =>
        `<label class="chk"><input type="checkbox" data-op="${k}"${opt(m, k) ? ' checked' : ''}><span>${t}<span class="mut">${d}</span></span></label>`,
      b = m.art === 'b';
    let ex = '';
    const sa = satzVon(y);
    if (opt(m, 'un') && !(sa && (sa.u > 0 || sa.um > 0))) {
      ex += `<label for="mwBg">Bleche genau auf ± % (Zertifikat)</label><input id="mwBg" inputmode="decimal" value="${esc(kom(m.bl))}" placeholder="0,03"><p class="mut">Besser beim Blechsatz unter „Prüfmittel“ eintragen, dann gilt es für jeden Auftrag.</p>`;
    }
    if (opt(m, 'cg')) {
      const c = E.M.length && m.T > 0 ? MW.cg(E, +m.T) : null;
      ex += `<label for="mwT0" style="margin-top:12px">Toleranz des Produkts, ganze Breite in µm</label><input id="mwT0" inputmode="decimal" value="${esc(kom(m.T))}" placeholder="zum Beispiel 20">${c ? (c.zuwenig ? `<p class="note">Höchstens ${c.g.n} Wiederholungen bei ${us(c.g.s)} µm. Für Cg und Cgk braucht es mindestens 25, üblich sind 50.</p>` : `<div class="mwk"><div class="${c.cg < 1.33 ? 'rot' : ''}"><small>Cg</small><b>${f(c.cg, 2)}</b><span>Ziel mindestens 1,33</span></div><div class="${c.cgk < 1.33 ? 'rot' : ''}"><small>Cgk</small><b>${f(c.cgk, 2)}</b><span>${esc(c.g.k)}, ${us(c.g.s)} µm, ${c.g.n} Messungen</span></div></div>`) : ''}`;
    }
    $('mwO').innerHTML =
      `<details data-o="ein" class="gr"><summary><h2>Toleranz und Messsystem</h2><small>${esc(MW.tolTxt(E.o))}</small></summary>
  <div class="seg" role="group" aria-label="Art der Toleranz"><button data-ta="p" aria-pressed="${!b}">Nur Prozent</button><button data-ta="b" aria-pressed="${b}">Prozent mit Grenzen in µm</button></div>
  <div class="rf" style="margin-top:12px"><div><label for="mwTo">Toleranz ± %</label><input id="mwTo" inputmode="decimal" value="${esc(kom(m.tol))}"></div>${b ? `<div><label for="mwMi">nicht besser als ± µm</label><input id="mwMi" inputmode="decimal" value="${esc(kom(m.mi))}" placeholder="leer = keine"></div><div><label for="mwMx">nicht schlechter als ± µm</label><input id="mwMx" inputmode="decimal" value="${esc(kom(m.mx))}" placeholder="leer = keine"></div>` : ''}</div>
  ${
    b
      ? `<p class="mut">${(() => {
          const D = [...new Set([E.o.von, 100, 1000, E.o.bis || 5000].filter(s => s > 0))].sort((p, q) => p - q);
          return 'So wird bewertet: ' + D.map(s => us(s) + ' µm mit ±' + f(MW.grenz(s, E.o), 2) + ' µm').join(', ') + '.';
        })()}</p>`
      : ''
  }
  <h3>Messsystem</h3>${m.sy.map((s, j) => `<div class="rf"><div><label for="mwN${j}">Name${v ? ' ' + (j + 1) : ''}</label><input id="mwN${j}" data-sn="${j}" value="${esc(s.n || '')}" placeholder="zum Beispiel RM0${j + 1}" autocomplete="off"></div>${v ? `<div><label for="mwR${j}">Straße</label><input id="mwR${j}" data-sr="${j}" value="${esc(s.str || '')}" autocomplete="off"></div><div class="wegk"><button class="sm" data-sx="${j}" aria-label="${esc(sName(m, j))} entfernen">Entfernen</button></div>` : ''}</div>`).join('')}<button class="ghost" data-sp="1">Weiteres Messsystem</button>
  ${E.KN.length > 1 || y.typ ? `<h3>Art${v ? ' von ' + esc(sName(m, i)) : ''}</h3><div class="seg" role="group" aria-label="Art des Messsystems"><button data-ty="multi" aria-pressed="${E.multi}">Multikanaler</button><button data-ty="dicke" aria-pressed="${!E.multi}">Dickenmesser</button></div>${E.multi ? `<div class="rf" style="margin-top:12px"><div><label for="mwMv">Mitte von Kanal</label><input id="mwMv" inputmode="numeric" value="${E.mv}"></div><div><label for="mwMb">bis Kanal</label><input id="mwMb" inputmode="numeric" value="${E.mb}"></div></div>` : '<p class="mut">Die Dicke ist der Mittelwert aller Kammern.</p>'}` : ''}
  <h3>Prüfungen</h3>${OPT.map(x => cb(...x)).join('')}${ex}</details>`;
  }
  function abgleich({ E, B }) {
    const b = $('mwB');
    b.hidden = !B;
    if (!B) {
      b.innerHTML = '';
      return;
    }
    const d = MW.abgl(E, B),
      k = (t, w, n, a) =>
        `<div class="${n ? 'rot' : 'gut'}"><small>${t}</small><b>${w.p == null ? sg(w.d, 2) + ' µm' : sg(w.p, 3) + ' %'}</b><span>${n} von ${a} außerhalb</span></div>`,
      r = (q, p) => (q.l && Math.abs((p * q.s) / 100) > q.l + 1e-6 ? ' class="bad"' : '');
    b.innerHTML = `<h2>Vor und nach dem Abgleich</h2><div class="mwk vn">${k('Vorher', d.a, d.aa, d.an)}${k('Nachher', d.n, d.na, d.nn)}</div>${d.V.D.length ? `<div class="scroll mwx" tabindex="0" role="region" aria-label="Vor und nach dem Abgleich"><table><thead><tr><th>Soll µm</th><th>Vorher %</th><th>Nachher %</th><th>Änderung</th></tr></thead><tbody>${d.V.D.map(q => `<tr><td>${us(q.s)}</td><td${r(q, q.a)}>${sg(q.a, 3)}</td><td${r(q, q.n)}>${sg(q.n, 3)}</td><td class="w">${sg(q.df, 3)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mut">Keine Dicke kommt in beiden Messreihen vor. Miss nach dem Abgleich dieselben Dicken noch einmal.</p>'}${(() => {
      const v = MW.abglSicher(E, B);
      return v == null ? '' : v ? '<p>Die Verbesserung ist größer als die Streuung der Messung.</p>' : '<p class="note">Der Unterschied ist nicht größer als die Streuung. Ob der Abgleich geholfen hat, zeigt erst eine Messung mit mehr Wiederholungen.</p>';
    })()}<p class="mut">Für das Urteil zählt die Messung nach dem Abgleich.</p>`;
  }
  function vergleich({ V, Vd, VA, E }) {
    const b = $('mwV');
    b.hidden = !V || !E.M.length;
    if (b.hidden) {
      b.innerHTML = '';
      return;
    }
    const li = (t, L, c) =>
      L.length
        ? `<p class="${c || ''}"><b>${t}:</b> ${esc(L.length > 8 ? L.slice(0, 8).join(', ') + ' und ' + (L.length - 8) + ' weitere' : L.join(', '))}</p>`
        : '';
    b.innerHTML = `<details data-o="vor" class="gr"><summary><h2>Vergleich mit dem letzten Besuch</h2><small>${Vd ? esc(Vd) + ', ' : ''}${V.neu.length ? viel(V.neu.length, 'Kanal neu außerhalb', 'Kanäle neu außerhalb') : V.D.length ? 'keine neuen Ausfälle' : 'keine gemeinsame Dicke'}</small></summary>${V.D.length ? `<div class="scroll mwx" tabindex="0" role="region" aria-label="Vergleich"><table><thead><tr><th>Soll µm</th><th>vorher %</th><th>jetzt %</th><th>Änderung</th></tr></thead><tbody>${V.D.map(d => `<tr><td>${us(d.s)}</td><td>${sg(d.a, 3)}</td><td>${sg(d.n, 3)}</td><td class="w">${sg(d.df, 3)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="mut">Keine Solldicke kommt in beiden Messungen vor.</p>'}${V.la && V.ln ? `<p>Linearitätsfehler: vorher ${f(V.la.l.nlp, 3)} %, jetzt ${f(V.ln.l.nlp, 3)} %.</p>` : ''}${li('Neu außerhalb', V.neu, 'bad')}${li('Wieder in der Toleranz', V.gut)}${li('Weiter außerhalb', V.beide)}</details>`;
  }
  // ---------- Tabelle: sortieren, filtern ----------
  const SP = {
    alle: [
      ['s', 'Soll µm'],
      ['kn', 'Kanal', 1],
      ['b', 'Bleche'],
      ['n', 'Nr.'],
      ['i', 'Ist µm'],
      ['d', 'Abw. µm'],
      ['p', 'Abw. %'],
      ['l', 'Tol. µm'],
      ['aus', 'Status']
    ],
    mit: [
      ['s', 'Soll µm'],
      ['kn', 'Kanal', 1],
      ['n', 'Anzahl'],
      ['m', 'Mittelwert µm'],
      ['d', 'Abw. µm'],
      ['p', 'Abw. %'],
      ['sd', 'Streuung µm'],
      ['mx', 'Größte Einzelabw. %']
    ],
    kan: [
      ['kn', 'Kanal', 1],
      ['aus', 'Außerhalb'],
      ['lo', 'Kleinste Abw. %'],
      ['hi', 'Größte Abw. %'],
      ['mi', 'Versatz %'],
      ['kor', 'Korrekturwert'],
      ['bt', 'BS Total alt'],
      ['btn', 'BS Total neu'],
      ['alt', 'BS alt'],
      ['neu', 'BS neu'],
      ['rest', 'Danach ± %'],
      ['z', 'Fazit']
    ]
  };
  function tabelle({ E }) {
    const b = $('mwT');
    b.hidden = !E.M.length;
    if (b.hidden) {
      b.innerHTML = '';
      return;
    }
    const hatB = E.M.some(m => m.b),
      t = tab === 'aus' ? 'alle' : tab,
      hatT = E.KA.some(k => k.bt != null),
      K = SP[t]
        .filter(k => (k[0] !== 'b' || hatB) && (!/^btn?$/.test(k[0]) || hatT))
        .map(k => (hatT && k[0] === 'alt' ? ['alt', 'BS Customer alt'] : hatT && k[0] === 'neu' ? ['neu', 'BS Customer neu'] : k));
    let L = t === 'kan' ? E.KA : t === 'mit' ? E.G : tab === 'aus' ? E.M.filter(m => m.aus) : E.M;
    if (filt && t !== 'kan') {
      const [a, v] = filt.split('|');
      L = L.filter(m => (a === 'k' ? m.k === v : String(+m.s.toFixed(4)) === v));
    }
    if (sort) {
      const [k, r] = sort;
      if (K.some(q => q[0] === k)) {
        const g = x => (k === 'kn' ? E.N.get(x.k) : typeof x[k] === 'boolean' ? +x[k] : x[k]);
        L = [...L].sort((p, q) => {
          const a = g(p),
            c = g(q);
          return (a == null ? 1 : c == null ? -1 : typeof a === 'string' ? a.localeCompare(c) : a - c) * r;
        });
      }
    }
    const mx = Math.max(...E.G.map(g => Math.abs(g.p || 0)), E.tol || 0) || 1,
      z = (v, c) => `<td class="${c || ''}">${v}</td>`,
      bal = (p, c) =>
        p == null
          ? z('–', c)
          : `<td class="${c || ''} bal"><i class="${p < 0 ? 'n' : ''}" style="--w:${Math.min(50, (Math.abs(p) / mx) * 50).toFixed(1)}%"></i><span>${sg(p, 3)}</span></td>`;
    b.innerHTML = `<div class="mh"><h2>Messwerttabelle</h2>${H.LAP.matches && E.Z.length ? '<small class="mut">Zeile anklicken: Punkt im Diagramm hervorheben</small>' : ''}</div><div class="seg" role="group" aria-label="Tabelle">${[['alle', 'Einzelmessungen'], ['mit', 'Je Dicke'], ...(E.KN.length > 1 ? [['kan', 'Je Kanal']] : []), ...(E.aus ? [['aus', 'Nur außerhalb']] : [])].map(([k, n]) => `<button data-f="${k}" aria-pressed="${tab === k}">${n}</button>`).join('')}</div>${t === 'kan' ? `<p class="mut">BS neu ist ein Vorschlag: Er bringt die größte Abweichung nach oben und unten auf denselben Betrag. „bleibt“ heißt: Der Versatz ist kleiner als die Streuung, ein neuer Faktor würde nicht sicher helfen. ${hq('bs')}</p>` : `<label for="mwFi" class="flt">Anzeigen</label><select id="mwFi"><option value="">alles</option>${E.KN.length > 1 ? `<optgroup label="Kanal">${E.KN.map(k => `<option value="k|${esc(k)}"${filt === 'k|' + k ? ' selected' : ''}>${esc(k)}</option>`).join('')}</optgroup>` : ''}<optgroup label="Dicke">${E.SW.map(s => `<option value="s|${s}"${filt === 's|' + s ? ' selected' : ''}>${us(s)} µm</option>`).join('')}</optgroup></select>`}
  <div class="scroll mwx" tabindex="0" role="region" aria-label="Messwerttabelle"><table><thead><tr>${K.map(([k, n]) => `<th class="${/^(b|aus|z|kn)$/.test(k) ? 't' : ''}" aria-sort="${sort && sort[0] === k ? (sort[1] > 0 ? 'ascending' : 'descending') : 'none'}"><button data-so="${k}">${n}<i>${sort && sort[0] === k ? (sort[1] > 0 ? '▲' : '▼') : ''}</i></button></th>`).join('')}</tr></thead><tbody>${(TL = L.slice(0, 600)).map((x, j) => `<tr data-mk="${j}" class="${x.aus ? 'aus' : ''}${mark && mark.x === x ? ' mk' : ''}">${t === 'kan' ? z(esc(x.k), 't') + z(x.aus + ' von ' + x.n, 't') + z(sg(x.lo, 3)) + z(sg(x.hi, 3)) + z(sg(x.mi, 3)) + z(x.kor == null ? 'bleibt' : f(x.kor, 5)) + (hatT ? z(f(x.bt, 5)) + z(x.btn == null ? 'bleibt' : f(x.btn, 5)) : '') + z(f(x.alt, 5)) + z(x.neu == null ? 'bleibt' : f(x.neu, 5)) + z(f(x.rest, 3)) + z(x.z, 't s') : t === 'mit' ? z(um(x.s)) + z(esc(x.k), 't') + z(x.n) + z(um(x.m)) + z(sg(x.d, 2)) + bal(x.p, 'w') + z(f(x.sd, 2)) + z(sg(x.mx, 3)) : z(um(x.s)) + z(esc(x.k), 't') + (hatB ? z(esc(x.b), 't') : '') + z(x.n) + z(um(x.i)) + z(sg(x.d, 2)) + bal(x.p, 'w') + z(x.l == null ? '–' : f(x.l, 2)) + z(x.l == null ? 'nicht bewertet' : x.aus ? '✕ außerhalb' : x.out ? '! Ausreißer' : '✓ in Ordnung', 't s')}</tr>`).join('')}</tbody></table></div>${L.length > 600 ? `<p class="mut">Hier stehen die ersten 600 von ${L.length} Zeilen. In der Excel-Datei stehen alle.</p>` : ''}`;
  }
  // ---------- Ausgaben ----------
  const kopfEn = { Kunde: 'Customer', Anlage: 'Plant', Projekt: 'Project', Auftrag: 'Order', Anlagentyp: 'Type', Einsatz: 'Service order', 'Gemessen am': 'Measured on', 'Erstellt am': 'Created on', Messunsicherheit: 'Uncertainty', App: 'App', Dokument: 'Document' };
  // Messtag aus den Dateien; steht dort keiner, bleibt nur der Tag der Erstellung
  const tagDe = t => new Date(t).toISOString().slice(0, 10).split('-').reverse().join('.');
  // Größte Unsicherheit im Verhältnis zur Toleranz, nur mit Zertifikat und nur bei einem Messsystem eindeutig
  const unZeile = L => {
    const x = L.filter(q => q.E.M.length);
    if (x.length !== 1 || !x[0].cert || !x[0].U.length || x[0].U.some(u => u.ohne)) return [];
    const U = x[0].U.reduce((a, u) => (u.l && a.l && u.U / u.l > a.U / a.l ? u : a));
    return [['Messunsicherheit', '±' + f((U.U / U.s) * 100, 3) + ' %, ' + us(U.s) + ' µm, 95 %']];
  };
  const kopfM = L => {
    const k = H.kopf(),
      E = L.map(x => x.E).filter(e => e.M.length),
      t = E.length && E.every(e => e.mitT) ? [Math.min(...E.map(e => e.t0)), Math.max(...E.map(e => e.t1))].map(tagDe) : null;
    return { ...k, kopf: [...k.kopf, ...(t ? [['Gemessen am', t[0] === t[1] ? t[0] : t[0] + ' bis ' + t[1]]] : []), ['Erstellt am', H.heute()], ...unZeile(L), ...(GU && E.length ? [['Dokument', GU.nummer(E, (t ? t[1] : H.heute()).split('.').reverse().join(''))]] : []), ['App', H.ver()]] };
  };
  const dName = (x, art) => {
    const k = H.kopf().x;
    return H.safeName([TX(art), k.projekt, k.anlage, x && x.n].filter(Boolean).join(' '));
  };
  const mappe = x =>
    H.mappe(
      MW.xl(x.E, {
        kopf: x.hand ? [...kopfM([x]).kopf, ['Hinweis', 'Von Hand eingetragen, vorläufig']] : kopfM([x]).kopf,
        sys: x.n,
        plan: x.plan,
        roh: X.Q.filter(q => q.sy === x.i && !q.aus && !q.ruht),
        vor: x.B
      })
    );
  // ---------- Bleche wichten ----------
  const wichtName = d => H.safeName(['Wichtung', d.satz, d.anlage && 'Anlage ' + d.anlage, d.sys].filter(Boolean).join(' '));
  const wichtPdf = d => {
    let lo = '';
    try {
      lo = localStorage.getItem('ims-logo') || '';
    } catch (e) {}
    const me = H.mich();
    return WU.pdf(d, { safe: H.pdfSafe, logo: lo, pr: me.voll, sp: null, ver: H.ver(), heute: H.heute() });
  };
  const gewText = (y, en) => {
    const w = gewVon(y),
      g = y.sf === 1 && w.sys && w.sys[sysKey(y)];
    return en
      ? `Nominal values: weighted plate set of ${w.tag}${g ? ', sample set factor ' + g.f.toFixed(5) : ''}.`
      : `Sollwerte: gewichteter Blechsatz vom ${w.tag}${g ? ', Sampleset-Faktor ' + f(g.f, 5) : ''}.`;
  };
  async function wichtKlick(a, b) {
    const m = M(),
      y = m.sy[m.ak],
      x = akt(),
      s = satzVon(y);
    if (!s) return;
    if (a === 'live') return live(false, true);
    if (a === 'neu') {
      const bis = berei(m, y)[1];
      if (!(bis > 0)) {
        bmsg = 'Trag zuerst den Messbereich der Anlage ein.';
        return malen();
      }
      if (
        y.wp && y.wp.m && x.W &&
        (await H.ask('Neu planen?', '<p>Die geladenen Messdateien passen dann vielleicht nicht mehr zum Plan.</p>', [
          ['x', 'Plan behalten', 'pri'],
          ['ok', 'Neu planen']
        ])) !== 'ok'
      )
        return;
      const st = (y.wp && y.wp.st) ?? 1,
        nur = y.wp && y.wp.nur ? 1 : 0,
        P = WU.auswahl(s, y);
      b.disabled = true;
      b.textContent = 'Plan wird berechnet …';
      await new Promise(r => setTimeout(r, 30));
      y.wp = { satz: s.id, st, nur, m: WI.plan(P, WI.stufen(P.length)[st], bis, BE.genau(s)) };
      bmsg = 'Plan mit ' + y.wp.m.length + ' Messungen erstellt.';
      return speich();
    }
    if (a === 'weg') {
      const zr = await dateiWeg(X.Q.filter(q => q.c.ph === 'w' && q.sy === x.i));
      await zeig();
      return H.weg('Messdateien vom Wichten entfernt', zr);
    }
    const w = WU.werte(x, s);
    if (!w || !w.r) return;
    const st = WU.stand(x, s, w, H.kopf().x, H.heute());
    if (a === 'pdf') {
      try {
        await H.zeigePdf('Protokoll vom Wichten', await wichtPdf(y.wi && JSON.stringify(y.wi.b) === JSON.stringify(st.b) ? y.wi : st), wichtName(st) + '.pdf');
      } catch (e) {
        $('mwPm').textContent = 'Fehler: ' + fehlerText(e);
      }
      return;
    }
    if (a === 'nimm') {
      const v = await H.ask(
        'Faktoren übernehmen?',
        `<p>Ab jetzt rechnet die App bei diesem Auftrag mit den gewichteten Dicken. Im Bericht steht das dabei.</p><p>Sampleset-Faktor für dieses Messsystem: <b>${f(w.r.faktor.f, 5)}</b>. Benutze ihn nur, wenn die Anlage vorher abgeglichen war. Sonst verdeckt er einen Fehler der Anlage.</p>`,
        [
          ['b', 'Nur die Faktoren je Blech', 'pri'],
          ['s', 'Auch den Sampleset-Faktor'],
          ['x', 'Abbrechen']
        ]
      );
      if (v !== 'b' && v !== 's') return;
      const alt = s.w ? JSON.parse(JSON.stringify(s.w)) : null,
        k = sysKey(y);
      s.w = {
        tag: st.tag,
        anl: st.anlage,
        sysn: st.sys,
        ug: 0,
        d: Object.fromEntries(w.r.bleche.map(q => [q.n, +q.d.toFixed(5)])),
        u: Object.fromEntries(w.r.bleche.map(q => [q.n, +q.U.toFixed(5)])),
        sys: { ...((alt && alt.sys) || {}), [k]: { f: +w.r.faktor.f.toFixed(7), U: +w.r.faktor.U.toFixed(7), tag: st.tag, anl: st.anlage, n: st.sys } }
      };
      // Bei einem anderen Wichten bestimmte Bleche, die jetzt nicht dabei waren, behalten ihren Wert
      if (alt && alt.d) for (const n of Object.keys(alt.d)) if (!(n in s.w.d)) ((s.w.d[n] = alt.d[n]), (s.w.u[n] = (alt.u || {})[n] || 0));
      const vor = { sw: y.sw, sf: y.sf, wi: y.wi };
      y.sw = 1;
      y.sf = v === 's' ? 1 : 0;
      y.wi = st;
      H.saveW();
      await speich();
      H.weg('Faktoren übernommen', () => {
        if (alt) s.w = alt;
        else delete s.w;
        Object.assign(y, vor);
        H.saveW();
        speich();
      });
      await H.zeigePdf('Protokoll vom Wichten', await wichtPdf(st), wichtName(st) + '.pdf');
    }
  }
  async function fuerOrdner() {
    const v = X,
      R = await rechnen();
    X = R;
    try {
      const o = [];
      for (const x of R.L) if (x.E.M.length) o.push({ name: dName(x, 'Messwerttabelle') + '.xlsx', data: await mappe(x) });
      for (const x of R.L)
        if (x.y.wi) {
          const n = wichtName(x.y.wi);
          o.push({ name: n + '.pdf', data: await wichtPdf(x.y.wi) }, { name: n + '.csv', data: new Blob([WU.csv(x.y.wi)], { type: 'text/csv' }) });
        }
      return o;
    } finally {
      X = v || R;
    }
  }
  const vTit = t =>
    t + (X.L.some(q => q.hand) ? (S().lang === 'en' ? ' (preliminary, entered by hand)' : ' (vorläufig, von Hand eingetragen)') : '');
  const vorl = en => (en ? ' Values entered by hand, preliminary.' : ' Werte von Hand eingetragen, vorläufig.');
  const UT = {
      mittel: ['Der Mittelwert jeder Dicke liegt sicher in der Toleranz, einzelne Messungen nicht.', 'The mean of every thickness is reliably within tolerance, single readings are not.'],
      gut: ['Mit Messunsicherheit (95 %) sicher in der Toleranz.', 'Reliably within tolerance, measurement uncertainty (95 %) included.'],
      blech: ['Die Anlage misst ruhig in der Toleranz. Die Unsicherheit kommt von der Genauigkeit der Bleche.', 'The system measures steadily within tolerance. The uncertainty comes from the accuracy of the plates.'],
      grenz: ['Mit Messunsicherheit (95 %) grenzwertig.', 'Borderline when measurement uncertainty (95 %) is included.'],
      aus: ['Auch mit Messunsicherheit (95 %) außerhalb der Toleranz.', 'Outside tolerance even with measurement uncertainty (95 %).']
    },
    DB = { drift: ['die Anzeige wandert, die Kennlinie ist in Ordnung', 'the reading drifts, the characteristic is fine'], beides: ['die Anzeige wandert, zusätzlich bleibt eine Abweichung', 'the reading drifts, and a deviation remains'], fest: ['keine Drift', 'no drift'], nichts: ['keine Drift', 'no drift'] },
    DT = { kanal: ['der Fehler liegt am Kanal', 'the error is caused by the channel'], blech: ['der Fehler liegt am Blech', 'the error is caused by the plate'] };
  // Auffälliges für den Kunden: Die Antwort gilt nur für genau diese Funde. Ändert sich etwas, fragt die App neu
  const fundL = R => R.L.filter(x => x.E.M.length).flatMap(x => BE.funde(x).map(q => ({ ...q, sys: R.L.length > 1 ? x.n : '' }))),
    fundKey = R => JSON.stringify(fundL(R).map(q => [q.sys, q.n, q.st, q.t])),
    mitFund = R => {
      const q = (R.m || {}).mit;
      return !!q && q.v === 1 && q.k === fundKey(R);
    },
    fundHtml = R => `<ul>${fundL(R).map(q => `<li><b>${q.sys ? esc(q.sys) + ', ' : ''}${esc(q.n)}</b>, ${BE.ST[q.st]}: ${esc(q.t)}</li>`).join('')}</ul>`;
  const satz = (R, en) => {
    const L = R.L.filter(x => x.E.M.length),
      v = L.length > 1,
      mas = L.some(x => x.E.aus) ? ((R.m || {}).mas || '').trim() : '';
    return [
      ...L.map(x => {
        const t = MW.text(x.E, v ? x.n : x.y.n, en) + (x.hand ? vorl(en) : '');
        return x.nurV ? (en ? 'Before adjustment: ' : 'Vor dem Abgleich: ') + t : x.B ? t + ' ' + MW.abglText(x.E, x.B, en) : t;
      }),
      ...(v
        ? MW.strassen(L)
            .filter(g => g.Z.length)
            .map(g => {
              const z = g.Z.reduce((a, q) => (q.sp > a.sp ? q : a)),
                N = (x, n) => (en ? x.toFixed(n) : f(x, n));
              return en
                ? `Systems compared, ${g.str}: largest difference ${N(z.sp, 3)} % at ${+z.s.toFixed(2)} µm.`
                : `Systeme zueinander, ${g.str}: größter Unterschied ${N(z.sp, 3)} % bei ${us(z.s)} µm.`;
            })
        : []),
      // Sicherheit des Urteils und Ergebnis des Drehtests, nur wenn beides eindeutig vorliegt
      ...L.filter(x => x.cert && x.uu && UT[x.uu] && !(x.E.aus && /^(grenz|blech)$/.test(x.uu))).map(x => (v ? x.n + ': ' : '') + UT[x.uu === 'gut' && x.E.aus ? 'mittel' : x.uu][en ? 1 : 0]),
      ...L.filter(x => gewVon(x.y)).map(x => (v ? x.n + ': ' : '') + gewText(x.y, en)),
      // Funde kommen nur in das Dokument, wenn du das bestätigt hast
      ...(mitFund(R) ? L.flatMap(x => {
        const r = x.D && GU.drehtest(x.E, x.D);
        return r ? r.A.filter(a => DT[a.f]).map(a => (en ? `Rotation test: channel ${a.k}, ${DT[a.f][1]}.` : `Drehtest: Kanal ${a.k}, ${DT[a.f][0]}.`)) : [];
      }) : []),
      ...(mitFund(R) ? L.flatMap(x => {
        const r = x.R && drRes(x),
          t = r && DB[r.art];
        return t ? [(v ? x.n + ': ' : '') + (en ? 'Drift test: ' + t[1] : 'Drift-Test: ' + t[0]) + (r.art === 'drift' || r.art === 'beides' ? ' (' + (en ? (r.b > 0 ? '+' : '-') + Math.abs(r.b).toFixed(3) : sg(r.b, 3)) + ' %)' : '') + '.'] : [];
      }) : []),
      ...(mitFund(R) ? L.flatMap(x => BE.fundText(BE.funde(x).filter(q => q.n !== 'Drehtest' && !(q.n === 'Drift' && x.R)), en).map(t => (v ? x.n + ': ' : '') + t)) : []),
      ...(mas ? [(en ? 'Reason or action: ' : 'Begründung oder Maßnahme: ') + mas] : [])
    ].join('\n');
  };
  // Für den Word-Bericht: statt vieler Rohdaten je System eine kurze Tabelle und Diagramme. null = Rohdaten einfügen
  let berM = null;
  async function fuerBericht(pid) {
    const s = S(),
      F = (s.ans[pid]?.files || []).filter(d => d.kind === 'data');
    if (!F.length) return null;
    const { u, txt, ...r } = s.mw || {},
      key = JSON.stringify([s.did, pid, F.map(d => d.id + (d.v || '')), r, s.lang, (s.job || {}).kind]);
    if (berM && berM.key === key) return berM.o;
    const R = await rechnen(),
      en = s.lang === 'en',
      T = (a, b) => (en ? b : a),
      Q = R.Q.filter(q => q.pid === pid && !q.aus && !q.ruht),
      N = (x, n) => (x == null ? '' : en ? x.toFixed(n) : MW.fu(x, n)),
      G = (x, n) => (x == null ? '' : ((x = +x.toFixed(n)), (x > 0 ? '+' : x < 0 ? '-' : '') + N(Math.abs(x), n)));
    let o = null;
    if (Q.length && (Q.length > 3 || Q.some(q => q.T.ims || q.T.cols.length > 8))) {
      const L = R.L.filter(x => x.E.M.length);
      if (L.length && L.every(x => x.E.Z.length)) {
        o = [];
        for (const x of L) {
          const E = x.E,
            v = E.KN.length > 1,
            n = x.n || x.y.n;
          o.push({
            t:
              (n ? n + ': ' : '') +
              (v
                ? E.multi
                  ? T('Mittendicke, Kanal ', 'Centre thickness, channels ') + E.mv + T(' bis ', ' to ') + E.mb
                  : T('Dicke über alle Kammern', 'Thickness over all chambers')
                : T('Mittelwerte je Dicke', 'Mean per thickness')),
            rows: [
              [
                T('Soll (µm)', 'Nominal (µm)'),
                T('Mittel (µm)', 'Mean (µm)'),
                T('Abweichung (µm)', 'Deviation (µm)'),
                T('Abweichung (%)', 'Deviation (%)'),
                T('Toleranz (µm)', 'Tolerance (µm)'),
                v ? T('Kanäle außerhalb', 'Channels outside') : T('Messungen', 'Readings')
              ],
              ...E.Z.map(z => [
                N(z.s, 2),
                N(z.m, 2),
                G(z.d, 2),
                G(z.p, 3),
                z.l ? '±' + N(z.l, 2) : '',
                v ? z.ka + T(' von ', ' of ') + z.kn : String(E.G.find(g => g.s === z.s).n)
              ])
            ]
          });
          const C = x.B ? MW.vergl(E, x.B) : null;
          if (C && C.D.length)
            o.push({
              t: (n ? n + ': ' : '') + T('Vor und nach dem Abgleich', 'Before and after adjustment'),
              rows: [
                [
                  T('Soll (µm)', 'Nominal (µm)'),
                  T('Vorher (%)', 'Before (%)'),
                  T('Nachher (%)', 'After (%)'),
                  T('Änderung (%)', 'Change (%)'),
                  T('Toleranz (µm)', 'Tolerance (µm)')
                ],
                ...C.D.map(q => [N(q.s, 2), G(q.a, 3), G(q.n, 3), G(q.df, 3), q.l ? '±' + N(q.l, 2) : ''])
              ]
            });
          for (const [a, t] of [
            ['dicke', T('Abweichung vom Sollwert in %', 'Deviation from nominal in %')],
            ...(v ? [['alle', E.multi ? T('Dicke über alle Kanäle und Mittendicke in %', 'Thickness over all channels and centre thickness in %') : T('Dicke über alle Kammern in %', 'Thickness over all chambers in %')]] : []),
            ...(v ? [['kanal', T('Abweichung je Kanal in %', 'Deviation per channel in %')]] : [])
          ]) {
            const v2 = a === 'dicke' && C && C.D.length > 1 ? C : null,
              O = MW.bild(a, E, 640, 260, en, v2);
            if (O)
              o.push({
                t,
                bild: await MW.raster(
                  O,
                  640,
                  260,
                  [...MW.legende(a, E, en), ...(v2 ? [['alt', T('vor dem Abgleich', 'before adjustment')]] : [])],
                  t
                )
              });
          }
        }
        o.push({
          t0: T(
            'Alle Einzelmessungen stehen in der Messwerttabelle und in den Originaldateien.',
            'All single readings are in the measurement table and in the original files.'
          )
        });
      }
    }
    // Kleine Dateien stehen ganz im Bericht. Sind sie in mm, kommen sie genau umgerechnet in µm hinein
    if (!o && Q.some(q => q.c.eS === 'mm' || q.c.eI === 'mm')) {
      o = Q.map(q => {
        const eh = i => (i === q.c.s ? q.c.eS : q.c.k.includes(i) ? q.c.eI : '');
        return {
          t: q.name,
          rows: q.rows.map((r, z) =>
            r.map((c, i) => {
              if (eh(i) !== 'mm') return c;
              const v = window.IMSAna.num(c);
              return v == null ? String(c).replace(/\bmm\b/, 'µm') + (z === 0 && !/\bmm\b|µm/.test(c) && c ? ' [µm]' : '') : String(MW.inUm(v, 'mm')).replace('.', en ? '.' : ',');
            })
          )
        };
      });
    }
    berM = { key, o };
    return o;
  }
  // Was die PDF je Messsystem zusätzlich braucht: intern alle Prüfpunkte und Tests, beim Kunden nur bestätigte Funde
  const fuerPdf = (R, kunde, en) =>
    R.L.filter(q => q.E.M.length).map(x => {
      const o = { ...x, gt: gewVon(x.y) ? gewText(x.y, en) : '' };
      if (kunde) {
        o.funde = mitFund(R) ? BE.fundText(BE.funde(x), en) : [];
        return o;
      }
      o.PP = BE.punkte(x);
      o.un = [
        x.cert && x.uu && !(x.E.aus && /^(grenz|blech)$/.test(x.uu)) ? UT[x.uu === 'gut' && x.E.aus ? 'mittel' : x.uu][0] : '',
        x.y.ns === 2 && x.T && x.T.zwei ? 'Gemessen mit zwei Blechsätzen.' : satzVon(x.y) ? 'Gemessen mit einem Blechsatz. Er bestätigt den Abgleich im Ganzen auf ± ' + f(x.uS, 3) + ' % genau.' : ''
      ].filter(Boolean).join(' ');
      o.tests = [];
      const r = drRes(x);
      if (r)
        o.tests.push({
          t: 'Drift-Test',
          w: DA[r.art][0] + (r.art === 'drift' || r.art === 'beides' ? ': ' + sg(r.b, 3) + ' %' : '') + '. ' + DA[r.art][1] + ' ' + DA[r.art][2],
          ...(r.art === 'folge' ? {} : { K: ['Soll (µm)', 'Hin (%)', 'Zurück (%)', /^(drift|beides)$/.test(r.art) ? 'Ohne Drift (%)' : 'Mittel (%)'], R: r.P.map(p => [f(p.s, 2), sg(p.h, 3), sg(p.r, 3), sg(p.m, 3)]), b: [95, 100, 100, 100] })
        });
      const d = x.D && GU.drehtest(x.E, x.D);
      if (d) o.tests.push({ t: 'Drehtest', w: d.A.length ? d.A.map(a => 'Kanal ' + a.k + ' ' + DF[a.f][0] + '. ' + DF[a.f][1]).join(' ') : 'Kein Kanal liegt gegenüber den anderen außerhalb. Der Drehtest ist unauffällig.' });
      return o;
    });
  async function aus(b) {
    if (/^(pdf|txt|acc)$/.test(b.dataset.m) && !(await freiC())) return;
    if (b.dataset.m === 'pdf') return kundePdf();
    if (b.dataset.m === 'acc') return accWahl();
    const D = b.dataset.m,
      m = $('mwM'),
      en = S().lang === 'en',
      x = akt();
    b.disabled = true;
    try {
      if (D === 'xl') {
        m.textContent = 'Datei wird erstellt …';
        H.download(dName(x, 'Messwerttabelle') + '.xlsx', await mappe(x));
        m.textContent = '';
        H.haken('Tabelle erstellt');
      } else if (D === 'pdf' || D === 'int') {
        m.textContent = 'PDF wird erstellt …';
        let lo = '';
        try {
          lo = localStorage.getItem('ims-logo') || '';
        } catch (e) {}
        const k = kopfM(X.L),
          kunde = D === 'pdf',
          e2 = en && kunde,
          y = await MW.pdf(
            fuerPdf(X, kunde, e2),
            { titel: vTit(k.titel), kopf: e2 ? k.kopf.map(([a, q]) => [kopfEn[a] || a, q]) : k.kopf, en: e2, kunde, heute: H.heute() },
            H.pdfSafe,
            lo
          );
        m.textContent = '';
        await H.zeigePdf(
          kunde ? 'Messergebnisse für den Kunden' : 'Komplette Auswertung, nur intern',
          y,
          dName(X.L.length > 1 ? null : x, kunde ? 'Messergebnisse' : 'Auswertung komplett') + '.pdf'
        );
      } else {
        const p = S().points.find(p => p.type === 'mess' && X.Q.some(q => q.pid === p.id));
        if (!p) return;
        if (fundL(X).length) {
          const v = await H.ask('Soll das mit in den Bericht?', `<p>Bei der Messung ist etwas aufgefallen:</p>${fundHtml(X)}<p class="mut">Werte außerhalb der Toleranz stehen in jedem Fall im Bericht. Die interne Auswertung enthält immer alles.</p>`, [
            ['n', 'Nein, nur die Werte', 'pri'],
            ['j', 'Ja, mit aufnehmen']
          ]);
          if (v !== 'j' && v !== 'n') return void (b.disabled = false);
          X.m.mit = M().mit = { k: fundKey(X), v: v === 'j' ? 1 : 0 };
        }
        const a = H.A(p.id),
          t = satz(X, en),
          q = M(),
          v = (a.text || '').trim();
        a.text = q.txt && v.includes(q.txt) ? v.replace(q.txt, t) : [v, t].filter(Boolean).join('\n');
        q.txt = t;
        merk();
        H.saveMeta();
        H.renderAll();
        m.textContent = 'Steht jetzt unter „' + p.label + '“.';
        H.haken('Im Bericht');
      }
    } catch (e) {
      m.textContent = 'Fehler: ' + fehlerText(e);
    }
    b.disabled = false;
  }
  // ---------- Hilfe zu Fachbegriffen, Zeile im Diagramm zeigen ----------
  function hilfe(k) {
    const eins = q => `<h3>${esc(HF[q][0])}</h3><p>${esc(HF[q][1])}</p><p class="mut">Beispiel: ${esc(HF[q][2])}</p>`,
      alle = k === 'alle';
    H.full(alle ? 'Fachbegriffe' : HF[k][0], (alle ? Object.keys(HF) : [k]).map(eins).join(''), [
      ...(alle ? [] : [['Alle Begriffe', '', () => hilfe('alle')]]),
      ['Verstanden', 'pri', () => H.closeFull()]
    ]);
  }
  function hervor(x) {
    const a = akt();
    if (!x || (mark && mark.x === x)) mark = null;
    else {
      const kan = x.lo !== undefined && x.i === undefined && x.m === undefined,
        s = kan ? null : x.s,
        t =
          x.k +
          (s == null ? '' : '\nSoll ' + um(s) + ' µm') +
          (x.i != null ? '\nIst ' + um(x.i) + ' µm' : x.m != null ? '\nMittel ' + um(x.m) + ' µm' : '') +
          (x.p != null ? '\n' + sg(x.p, 3) + ' %' : kan ? '\nVersatz ' + sg(x.mi, 3) + ' %' : '');
      mark = { x, s: s == null ? null : +s.toFixed(4), p: kan ? null : x.p, kn: a.E.N.get(x.k), k: x.k, t };
      if (kan && dia !== 'farbe') dia = 'kanal';
      else if (!kan && !/^(dicke|kanal|farbe)$/.test(dia)) dia = 'dicke';
    }
    diagramm(a);
    for (const r of document.querySelectorAll('#mwT tr[data-mk]')) r.classList.toggle('mk', !!mark && TL[+r.dataset.mk] === mark.x);
    const d = $('mwD').getBoundingClientRect();
    if (mark && (d.bottom < 220 || d.top > innerHeight - 120)) $('mwD').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  // ---------- PDF für den Kunden: Prüfer, Blechsatz, Temperatur und Unterschriften ----------
  const isoDe = d => (/^\d{4}-\d\d-\d\d$/.test(d || '') ? d.split('-').reverse().join('.') : '');
  function kundePdf() {
    const m = M(),
      x = akt(),
      s = satzVon(x.y),
      me = H.mich(),
      kd = m.kd || {},
      q = s || kd,
      en = S().lang === 'en',
      t0 = satz(X, en),
      alt = kd.sk && kd.sk.t === t0 ? kd.sk : null;
    let pad = null;
    const alter = v => {
      const d = /^\d{4}-\d\d-\d\d$/.test(v) ? (Date.now() - new Date(v)) / 864e5 : 0;
      return d > 366
        ? 'Die Kalibrierung ist älter als ein Jahr. Prüfe, ob das Zertifikat noch gilt.'
        : d < -1
          ? 'Das Datum liegt in der Zukunft.'
          : '';
    };
    H.full(
      'PDF für den Kunden',
      `${fundL(X).length ? `<div class="note" id="kpFu"><p><b>Bei der Messung ist etwas aufgefallen:</b></p>${fundHtml(X)}<p>Soll das mit in das Dokument für den Kunden?</p><div class="seg" role="group" aria-label="Soll das mit in das Dokument für den Kunden?"><button data-mit="0" aria-pressed="${!!(m.mit && m.mit.k === fundKey(X) && !m.mit.v)}">Nein, nur die Werte</button><button data-mit="1" aria-pressed="${mitFund(X)}">Ja, mit aufnehmen</button></div><p class="mut">Werte außerhalb der Toleranz stehen in jedem Fall im PDF.</p></div>` : ''}<p class="mut">Diese Angaben stehen im PDF. Leere Felder lässt die App weg.</p><div class="rf"><div><label for="kpP">Prüfer</label><input id="kpP" value="${esc(kd.pr ?? me.voll)}" autocomplete="off"></div><div><label for="kpT">Temperatur in °C</label><input id="kpT" inputmode="decimal" value="${esc(kd.temp || '')}" placeholder="zum Beispiel 21" autocomplete="off"></div><div><label for="kpS">Blechsatz</label><input id="kpS" value="${esc(s ? s.n : kd.satz || '')}"${s ? ' readonly' : ''} autocomplete="off"></div><div><label for="kpK">Blechsatz kalibriert am</label><input id="kpK" type="date" value="${esc(q.kal || '')}"></div><div><label for="kpZ">Zertifikat Nr.</label><input id="kpZ" value="${esc(q.zert || '')}" autocomplete="off"></div><div><label for="kpO">Ort</label><input id="kpO" value="${esc(kd.ort ?? ((H.kopf().x || {}).ort || ''))}" autocomplete="off"></div></div><p class="mut" id="kpW">${alter(q.kal || '')}</p>
  <label class="chk"><input type="checkbox" id="kpF"${kd.feld === 0 ? '' : ' checked'}><span>Unterschriftsfelder am Ende<span class="mut">Eine Zeile für den Prüfer, eine für den Kunden. Zum Ausdrucken oder gleich hier unterschreiben.</span></span></label>
  <div id="kpU"${kd.feld === 0 ? ' hidden' : ''}>${me.sig && me.sig.s && me.sig.s.length ? `<label class="chk"><input type="checkbox" id="kpI"${kd.ich ? ' checked' : ''}><span>Meine gespeicherte Unterschrift einsetzen</span></label>` : ''}<label for="kpN">Name des Kunden (optional)</label><input id="kpN" value="${esc(kd.kn || '')}" autocapitalize="words" autocomplete="off">${alt ? `<p class="note">Der Kunde hat dieses Ergebnis schon unterschrieben. Neu unterschreiben ersetzt die alte Unterschrift.</p>` : ''}<label for="kpC" style="margin-top:10px">Kunde unterschreibt hier (optional)</label><canvas id="kpC" class="pad" width="640" height="240" role="img" aria-label="Unterschrift des Kunden"></canvas><button class="ghost sm" id="kpX">Unterschrift löschen</button></div><p class="msg" id="kpM" role="status"></p>`,
      [
        ['Abbrechen', '', () => H.closeFull()],
        [
          'PDF erstellen',
          'pri',
          async ev => {
            if ($('kpFu')) {
              const q = $('kpFu').querySelector('[data-mit][aria-pressed=true]');
              if (!q) {
                $('kpM').textContent = 'Bitte zuerst oben auswählen, ob die Auffälligkeiten mit ins Dokument sollen.';
                $('kpFu').scrollIntoView({ block: 'center' });
                return;
              }
              X.m.mit = m.mit = { k: fundKey(X), v: +q.dataset.mit };
            }
            const g = i => $(i).value.trim(),
              n = (m.kd = {
                pr: g('kpP'),
                temp: g('kpT'),
                ort: g('kpO'),
                kn: g('kpN'),
                feld: $('kpF').checked ? 1 : 0,
                ich: $('kpI') && $('kpI').checked ? 1 : 0,
                satz: g('kpS'),
                kal: g('kpK'),
                zert: g('kpZ')
              });
            if (s) {
              s.kal = n.kal;
              s.zert = n.zert;
              H.saveW();
            }
            if (pad.s.reduce((a, l) => a + l.length, 0) >= 12) n.sk = { w: pad.w, h: pad.h, s: pad.s, t: t0 };
            else if (alt && !pad.weg) n.sk = alt;
            H.saveMeta();
            const b = ev.target;
            b.disabled = true;
            $('kpM').textContent = 'PDF wird erstellt …';
            try {
              let lo = '';
              try {
                lo = localStorage.getItem('ims-logo') || '';
              } catch (e) {}
              const k = kopfM(X.L),
                tz = zahl(n.temp),
                y = await MW.pdf(
                  fuerPdf(X, true, en),
                  {
                    titel: vTit(k.titel),
                    kopf: en ? k.kopf.map(([a, q]) => [kopfEn[a] || a, q]) : k.kopf,
                    en,
                    kunde: true,
                    heute: H.heute(),
                    kd: {
                      pr: n.pr,
                      satz: n.satz,
                      kal: isoDe(n.kal),
                      zert: n.zert,
                      temp: n.temp ? (tz != null && /^[\d.,+-]+$/.test(n.temp) ? (en ? String(tz) : kom(tz)) + ' °C' : n.temp) : '',
                      ort: n.ort,
                      feld: n.feld,
                      kn: n.kn,
                      sk: n.feld ? n.sk : null,
                      sp: n.feld && n.ich ? me.sig : null
                    }
                  },
                  H.pdfSafe,
                  lo
                );
              await H.zeigePdf('Messergebnisse für den Kunden', y, dName(X.L.length > 1 ? null : x, 'Messergebnisse') + '.pdf');
            } catch (e) {
              const q = $('kpM');
              if (q) q.textContent = 'Fehler: ' + fehlerText(e);
              b.disabled = false;
            }
          }
        ]
      ]
    );
    if ($('kpFu'))
      $('kpFu').onclick = e => {
        const q = e.target.closest('[data-mit]');
        if (q) for (const x of $('kpFu').querySelectorAll('[data-mit]')) x.setAttribute('aria-pressed', String(x === q));
      };
    pad = H.sigPad($('kpC'));
    $('kpX').onclick = () => {
      pad.leer();
      pad.weg = 1;
    };
    $('kpF').onchange = () => ($('kpU').hidden = !$('kpF').checked);
    $('kpK').onchange = () => ($('kpW').textContent = alter($('kpK').value));
  }
  // ---------- Alte Accuracy-Tabelle füllen ----------
  async function accWahl() {
    const da = H.W().acct,
      v = da
        ? await H.ask(
            'Accuracy-Tabelle füllen',
            `<p class="mut">Die App trägt Blechsatz, Stapel und Mittelwerte je Kanal in deine Tabelle ein. Zuletzt benutzt: ${esc(da.n)}</p>`,
            [
              ['alt', 'Diese Tabelle füllen', 'pri'],
              ['neu', 'Andere Tabelle wählen'],
              ['x', 'Abbrechen']
            ]
          )
        : await H.ask(
            'Accuracy-Tabelle füllen',
            '<p class="mut">Wähle deine Accuracy-Tabelle (.xlsm). Die App trägt Blechsatz, Stapel und Mittelwerte je Kanal ein. Format, Makro und Diagramme bleiben. Die leere Tabelle merkt sie sich verschlüsselt für das nächste Mal.</p>',
            [
              ['neu', 'Tabelle wählen', 'pri'],
              ['x', 'Abbrechen']
            ]
          );
    if (v === 'alt') {
      const b = await H.getB('acct').catch(() => null);
      if (b) return acc(b, da.n);
    } else if (v !== 'neu') return;
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = '.xlsm,.xlsx';
    i.onchange = async () => {
      const d = i.files[0];
      if (!d) return;
      const b = new Uint8Array(await d.arrayBuffer());
      if (await acc(b, d.name)) {
        await H.queue(() => H.putB('acct', b));
        H.W().acct = { n: d.name };
        H.saveW();
      }
    };
    i.click();
  }
  async function acc(b, name) {
    const m = $('mwM'),
      x = akt(),
      E = x.E;
    m.textContent = 'Tabelle wird gefüllt …';
    try {
      const k = H.kopf().x,
        s = satzVon(x.y),
        pl = x.plan,
        SW = E.SW.filter(q => q > 0),
        mitB = SW.map(q => {
          const p = window.IMSAna.imPlan(pl, q, q * 0.005);
          return { t: +q.toFixed(4), b: p ? p.b : [] };
        }),
        G = new Map(E.G.map(g => [g.k + '|' + g.s, g])),
        n = E.KN.length > 1 ? Math.max(...E.KN.map(q => E.N.get(q))) : 1,
        ab = E.KN.length > 1 && Math.min(...E.KN.map(q => E.N.get(q))) < 1 ? 0 : 1,
        ch = [];
      for (let i = ab; i <= n; i++) {
        const kn = E.KN.length > 1 ? E.KN.find(q => E.N.get(q) === i) : E.KN[0],
          q = kn && X.Q.find(q => q.sy === x.i && !q.aus && E.KN.length === 1);
        ch.push({
          n: kn ? (E.KN.length > 1 ? kn : q ? q.name : kn) : '',
          v: SW.map(w => {
            const g = kn && G.get(kn + '|' + w);
            return g ? +g.m.toFixed(4) : null;
          })
        });
      }
      const d = new Date(),
        o = await window.IMSAcc.fuelle(b, {
          auftrag: [k.projekt, k.anlage].filter(Boolean).join('/') || k.einsatz,
          kunde: k.firma,
          stelle: x.n,
          wer: (M().kd || {}).pr || H.mich().voll,
          satz: s ? s.n : '',
          datum: [d.getFullYear(), d.getMonth() + 1, d.getDate()],
          bleche: s ? s.p : [],
          m: mitB,
          ch
        }),
        en = /\.(xls[mx])$/i.exec(name);
      H.download(dName(x, 'Accuracy') + '.' + (en ? en[1].toLowerCase() : 'xlsm'), o);
      m.textContent = mitB.some(q => !q.b.length)
        ? 'Gefüllt. Für Dicken ohne Messplan steht nur der Sollwert in der Tabelle, keine Bleche.'
        : 'Gefüllt. Excel rechnet beim Öffnen alles neu.';
      return true;
    } catch (e) {
      m.textContent = fehlerText(e) + '.';
      return false;
    }
  }
  // ---------- Dateien laden ----------
  async function einlesen(fs, ph) {
    const m = M(),
      p = S().points.find(p => p.type === 'mess');
    if (!fs.length || !p) return;
    // Alle Kanäle in einer ZIP-Datei: auspacken und laden, als wären sie einzeln ausgewählt
    try {
      fs = await window.IMSAus.dateien(fs, /\.(csv|txt|tsv|xls[xm]?)$/i);
    } catch (e) {
      msg = fehlerText(e);
      malen();
      msg = '';
      return;
    }
    let sy = m.sy[m.ak].id;
    if (m.sy.length > 1) {
      const v = await H.ask(
        `Zu welchem Messsystem ${fs.length === 1 ? 'gehört diese Datei' : 'gehören diese ' + fs.length + ' Dateien'}?`,
        `<p class="mut">${esc(fs[0].name)}${fs.length > 1 ? ' bis ' + esc(fs[fs.length - 1].name) : ''}</p>`,
        [...m.sy.map((y, i) => [y.id, sName(m, i), y.id === sy ? 'pri' : '']), ['x', 'Abbrechen']]
      );
      if (!v || v === 'x') return;
      sy = v;
      m.ak = m.sy.findIndex(y => y.id === v);
    }
    let er = '',
      n = 0;
    const doppelt = new Set(X ? X.Q.map(q => q.name + '|' + JSON.stringify(q.rows)) : []),
      um = $('mwUm');
    for (const [i, d] of fs.entries())
      try {
        um.textContent = 'Lese Datei ' + (i + 1) + ' von ' + fs.length + ' …';
        if (/\.xls$/i.test(d.name)) throw new IMSFehler('altes Excel-Format, bitte als .xlsx oder .csv speichern');
        const ab = await d.arrayBuffer(),
          rows = /\.xls[xm]$/i.test(d.name) ? await H.parseXlsx(ab, B => blatt(d.name, B)) : H.parseCsv(H.decodeText(ab));
        if (!rows) continue;
        const T = MW.lese(rows, H.folge());
        if (!T.cols.length) throw new IMSFehler('keine Zahlen gefunden');
        if (doppelt.has(d.name + '|' + JSON.stringify(rows))) {
          er += d.name + ' ist schon geladen. ';
          continue;
        }
        if (T.ims && !T.geraten && T.H.length > 8) H.folgeSetz(T.H);
        const id = H.uid();
        await H.queue(() => H.putJ('f:' + id, rows));
        await H.queue(() => H.putB('o:' + id, new Uint8Array(ab)));
        if (!H.da()) return;
        H.A(p.id).files.push({ id, kind: 'data', name: d.name, nrows: rows.length, preview: rows.slice(0, 3).map(r => r.slice(0, 6)) });
        M().f[id] = { sy, ...(/^[vgdw]$/.test(ph || '') ? { ph } : {}) };
        n++;
      } catch (e) {
        er += d.name + ': ' + fehlerText(e) + '. ';
      }
    msg = er;
    if (n && !/^[gdw]$/.test(ph || '')) {
      for (const k of ['ein']) offen.delete(k);
      mt = 'erg';
    }
    H.saveMeta();
    H.renderAll();
    await zeig();
    msg = '';
    if (n) H.haken(n === 1 ? 'Datei geladen' : n + ' Dateien geladen');
  }
  async function blatt(name, B) {
    const v = await H.ask('Welches Blatt enthält die Messwerte?', `<p class="mut">${esc(name)}</p>`, [
      ...B.slice(0, 8).map((n, i) => [String(i), n, i ? '' : 'pri']),
      ['x', 'Datei auslassen']
    ]);
    return v == null || v === 'x' ? -1 : +v;
  }
  // Blechliste vom Foto: Vorschlag zum Prüfen, erst danach wird ein Blechsatz daraus
  async function blechFoto(d) {
    const LS = window.IMSLesen;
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
      'Blechliste auslesen',
      '<p id="blS" role="status">Einen Moment …</p><div class="warten"></div>',
      [['Abbrechen', '', () => H.closeFull()]],
      () => (zu = true)
    );
    const sag = t => {
      const s = $('blS');
      if (s) s.textContent = t;
    };
    let L, j;
    try {
      j = await H.toJpeg(d);
      const t = await LS.lies(j.bytes, sag, '6');
      L = LS.bleche(t.t);
    } catch (e) {
      if (!zu) H.full('Blechliste auslesen', `<p>${esc(fehlerText(e))}.</p>`, [['Schließen', 'pri', () => H.closeFull()]]);
      return;
    }
    if (zu) return;
    const url = URL.createObjectURL(new Blob([j.bytes], { type: 'image/jpeg' })),
      dz = L.map(x => zahl(x[1])),
      // Ohne Einheit und alles unter 20: gemeint sind mm
      mm = L.length > 0 && (L.filter(x => x[2] === 'mm').length > L.length / 2 || (L.every(x => !x[2]) && dz.every(x => x < 20)));
    H.full(
      'Bitte prüfen',
      `<p class="${L.length ? 'mut' : 'note'}">${L.length ? viel(L.length, 'Blech', 'Bleche') + ' erkannt. Vergleiche jede Zeile mit dem Foto. 0 und O oder 1 und I werden leicht verwechselt.' : 'Auf dem Foto war keine Blechliste lesbar. Du kannst die Zeilen selbst eintragen: Nummer; Dicke.'}</p><label for="bfN">Name des Blechsatzes</label><input id="bfN" autocomplete="off" placeholder="zum Beispiel DS-Al 5">${mm ? '<p class="note">Auf dem Foto stehen die Dicken in mm. Die App hat sie in µm umgerechnet.</p>' : ''}<label for="bfT" style="margin-top:12px">Blechnummer; Dicke in µm</label><textarea id="bfT" rows="${Math.min(18, Math.max(6, L.length + 1))}" spellcheck="false" autocapitalize="off" autocorrect="off" class="mono">${esc(L.map(x => x[0] + '; ' + (x[2] === 'mm' || (mm && !x[2]) ? alsUm(x[1]) : x[1])).join('\n'))}</textarea><p class="msg" id="bfM" role="status"></p><img class="belb" alt="Foto der Blechliste" src="${url}">`,
      [
        ['Verwerfen', '', () => H.closeFull()],
        [
          'Blechsatz anlegen',
          'pri',
          () => {
            const m = $('bfM'),
              n = $('bfN').value.trim(),
              R = [],
              no = [];
            $('bfT')
              .value.split('\n')
              .forEach((l, i) => {
                if (!l.trim()) return;
                const q = l.split(';'),
                  t = BL.num((q[1] || '').trim());
                if (q.length < 2 || !q[0].trim() || !(t > 0) || dopp(q[1])) no.push(i + 1);
                else R.push([q[0].trim(), t]);
              });
            if (no.length || !R.length) {
              m.textContent = no.length
                ? 'Zeile ' + no.slice(0, 6).join(', ') + ' ist unvollständig. Erwartet wird: Nummer; Dicke in µm, ohne Tausenderpunkt.'
                : 'Bitte mindestens ein Blech eintragen.';
              return;
            }
            if (!n) {
              m.textContent = 'Bitte einen Namen eintragen.';
              $('bfN').focus();
              return;
            }
            const dop = R.map(x => x[0]).filter((x, i, a) => a.indexOf(x) !== i);
            if (dop.length) {
              m.textContent = 'Doppelte Blechnummer: ' + [...new Set(dop)].slice(0, 4).join(', ') + '.';
              return;
            }
            H.closeFull();
            satzNeu({ n, p: R, dop: [] });
          }
        ]
      ],
      () => URL.revokeObjectURL(url)
    );
  }
  // Gleicher Satz neu geladen: Zertifikat, Gültigkeit und Genauigkeit bleiben. Gewichtete Werte bleiben nur, wenn sich keine Dicke geändert hat
  const behalten = (alt, p) => {
    const { p: vor, w, ...rest } = alt,
      m = new Map(vor.map(x => [x[0], x[1]])),
      gleich = vor.length === p.length && p.every(x => Math.abs((m.get(x[0]) ?? -1) - x[1]) < 1e-6);
    return { ...rest, ...(w && gleich ? { w } : {}) };
  };
  async function satzNeu(q) {
    const W = H.W(),
      alt = saetze().find(s => s.n === q.n),
      id = alt ? alt.id : 'b' + H.uid().slice(0, 8);
    W.bleche = [...saetze().filter(s => s !== alt), { ...(alt ? behalten(alt, q.p) : {}), id, n: q.n, p: q.p }].sort((a, b) =>
      a.n.localeCompare(b.n)
    );
    H.saveW();
    const y = M().sy[M().ak];
    y.pl = { satz: id, m: [] };
    H.saveMeta();
    bmsg =
      'Blechsatz „' +
      q.n +
      '“ mit ' +
      viel(q.p.length, 'Blech', 'Blechen') +
      ' geladen.' +
      (q.dop.length ? ' Doppelte Nummern ausgelassen: ' + q.dop.slice(0, 5).join(', ') + '.' : '');
    offen.add('plan');
    await zeig();
    H.haken('Blechliste geladen');
  }
  async function blechLaden(d) {
    try {
      const ab = await d.arrayBuffer(),
        R = /\.xls[xm]$/i.test(d.name) ? await H.parseXlsx(ab, B => blatt(d.name, B)) : H.parseCsv(H.decodeText(ab));
      if (!R) return;
      await satzNeu(BL.lese(R, d.name));
    } catch (e) {
      $('mwPm').textContent = d.name + ': ' + fehlerText(e) + '.';
    }
  }
  // Kontrolle mit anderen Blechen: bei der IBN von selbst, bei der Wartung nur auf Wunsch
  const kontrolleAn = (y, z) => y.ns === 1 && (y.ko ?? (z === 'ibn' ? 1 : 0)) === 1;
  // Zusätzliche Stapel, die Anlage und Bleche voneinander trennen
  function mitZusatz(L, y, s, z) {
    const s2 = satz2Von(y);
    let o = L;
    if (kontrolleAn(y, z)) o = [...o, ...WI.kontrolle(s.p, L)];
    if (s2) {
      const T = L.map(q => q.t),
        Z = [T[0], T[Math.floor(T.length / 2)], T[T.length - 1]];
      for (const w of [...new Set(Z)]) {
        const r = BL.wunsch(s2.p, w);
        if (r && Math.abs(r.ab) <= 30 && !o.some(q => q.s === 2 && q.b.join() === r.b.join())) o = [...o, { t: r.t, b: r.b, s: 2 }];
      }
    }
    return o === L ? L : WI.ordne(o);
  }
  // Nach einer Auffälligkeit: die Zusatzmessungen in den bestehenden Plan aufnehmen
  function zusatzPlan() {
    const m = M(),
      y = m.sy[m.ak],
      s = satzVon(y);
    if (!s) return;
    if (y.ns === 2 && !satz2Von(y)) {
      bmsg = 'Wähle den zweiten Blechsatz aus.';
      offen.add('plan');
      zeig();
      return zuReiter('plan', 'mwP');
    }
    if (y.ns !== 2) y.ko = 1;
    const vor = y.pl && y.pl.m ? y.pl.m : [],
      L = vor.filter(q => !q.ko && q.s !== 2),
      neu = mitZusatz(L, y, s, zweck(m)),
      alt = new Map(vor.map(q => [(q.s || 1) + q.b.join(), q]));
    y.pl = { ...(y.pl || {}), satz: s.id, m: neu.map(q => alt.get((q.s || 1) + q.b.join()) || q) };
    const n = y.pl.m.length - vor.length;
    bmsg = n > 0 ? (n === 1 ? 'Eine Messung ergänzt.' : n + ' Messungen ergänzt.') + ' Miss nur diese und lade die Dateien dazu.' : 'Der Messplan enthält diese Messungen schon.';
    H.saveMeta();
    offen.add('plan');
    zeig();
    zuReiter('plan', 'mwP');
  }
  function planen(art) {
    const m = M(),
      y = m.sy[m.ak],
      s = satzVon(y);
    bmsg = '';
    if (!s) return;
    if (art === 'b') {
      const [v, b] = berei(m, y);
      if (!(b > v && v > 0)) {
        bmsg = 'Trag zuerst den Messbereich der Anlage ein.';
        return malen();
      }
      const n = Math.max(2, Math.min(18, Math.round(zahl($('mwAn').value) || MW.autoN(b / v, zweck(m))))),
        r = BL.bereich(s.p, v, b, n);
      if (r.L.length < 2) {
        bmsg =
          'Mit diesem Blechsatz lässt sich der Messbereich nicht prüfen. Er reicht von ' +
          us(r.mn) +
          ' bis ' +
          us(r.mx) +
          ' µm.';
        return malen();
      }
      y.pl = { satz: s.id, m: mitZusatz(r.L.map(q => ({ t: +q.t.toFixed(6), b: q.b })), y, s, zweck(m)) };
      const u = r.L[0].t,
        o = r.L[r.L.length - 1].t,
        F = [];
      if (u > v * 1.1 && u - v > (b - v) * 0.005) F.push('unten von ' + us(v) + ' bis ' + us(u) + ' µm');
      if (o < b * 0.97) F.push('oben von ' + us(o) + ' bis ' + us(b) + ' µm');
      bmsg = F.length
        ? 'Der Blechsatz deckt den Messbereich nicht ganz ab. Es fehlt ' + F.join(' und ') + '.'
        : 'Der Messbereich ist von unten bis oben abgedeckt.' +
          (r.L.length < n ? ' Mehr als ' + r.L.length + ' gut verteilte Dicken gibt der Satz nicht her.' : '');
    } else {
      const t = $('mwWu').value,
        D = [...new Set(BL.dicken(t))];
      y.wu = t;
      if (D.some(isNaN)) {
        bmsg = 'Bitte ohne Tausenderpunkt eingeben, zum Beispiel 1000 statt 1.000.';
        H.saveMeta();
        return malen();
      }
      if (!D.length) {
        bmsg = 'Bitte Dicken eingeben, zum Beispiel 50, 1000, 1500.';
        H.saveMeta();
        return malen();
      }
      const no = [],
        weit = [],
        P = [],
        mx = s.p.reduce((a, x) => a + x[1], 0),
        mn = Math.min(...s.p.map(x => x[1]));
      for (const w of D) {
        const r = w <= mx * 1.2 && w >= mn * 0.45 ? BL.wunsch(s.p, w) : null;
        if (!r) {
          no.push(w);
          continue;
        }
        r.t = +r.t.toFixed(6);
        if (Math.abs(r.ab) > 10) {
          weit.push(us(w) + ' µm (am nächsten liegen ' + us(r.t) + ' µm)');
          continue;
        }
        if (P.some(q => q.b.join() === r.b.join())) continue;
        P.push({ t: r.t, b: r.b, w });
      }
      if (no.length)
        bmsg =
          'Nicht möglich: ' +
          no.map(w => us(w) + ' µm').join(', ') +
          '. Der Satz reicht von ' +
          us(mn) +
          ' bis ' +
          us(mx) +
          ' µm.' +
          (no.some(w => w < 20) ? ' Bitte in µm eingeben: 1 mm sind 1000 µm.' : '');
      if (weit.length) bmsg += (bmsg ? ' ' : '') + 'Mit diesem Satz nicht zu legen: ' + weit.join(', ') + '.';
      if (P.length) y.pl = { satz: s.id, m: mitZusatz(P.sort((a, b) => a.t - b.t), y, s, zweck(m)) };
    }
    H.saveMeta();
    zeig();
  }
  // ---------- Stapelplan: Schritt für Schritt auflegen und abhaken ----------
  function live(rueck, wicht) {
    const m = M(),
      y = m.sy[m.ak],
      p = wicht ? y.wp : y.pl,
      zwei = wicht || y.dg !== 1,
      s = satzVon(y);
    if (!p || !p.m.length) return;
    const s2 = satz2Von(y),
      d1 = new Map((s ? s.p : []).map(x => [x[0], x[1]])),
      d2 = new Map((s2 ? s2.p : []).map(x => [x[0], x[1]])),
      dik = (q, b) => (q.s === 2 ? d2 : d1).get(b),
      L = rueck ? p.m.map((q, i) => ({ q, i, k: 'rk' })).reverse() : [
        ...p.m.map((q, i) => ({ q, i, k: 'ok' })),
        ...(zwei ? p.m.map((q, i) => ({ q, i, k: 'ok2' })).reverse() : []),
        ...(!zwei && opt(m, 'drift') ? [{ q: p.m[0], i: 0, k: 'dr', t: 'Drift: die erste Dicke noch einmal messen' }] : [])
      ];
    let c = L.findIndex(x => !x.q[x.k]);
    if (c < 0) c = 0;
    const mal = () => {
      const n = L.filter(x => x.q[x.k]).length,
        x = L[c],
        gleich = c > 0 && (L[c - 1].q.s || 1) === (x.q.s || 1),
        vor = c ? new Set(L[c - 1].q.b.map(b => (gleich ? b : '\u0000' + b))) : new Set(),
        jetzt = new Set(x.q.b),
        weg = [...vor].filter(b => !jetzt.has(b)).map(b => b.replace('\u0000', '')),
        B = [...x.q.b].sort((a, b) => (dik(x.q, a) || 0) - (dik(x.q, b) || 0)),
        n1 = p.m.length,
        dg = x.k === 'ok2' ? 2 : 1,
        fertig = n === L.length;
      $('fuIn').innerHTML =
        `<div class="lpl"><div class="lb" role="progressbar" aria-valuemin="0" aria-valuemax="${L.length}" aria-valuenow="${n}" aria-label="Fortschritt"><i style="width:${(n / L.length) * 100}%"></i></div>${fertig ? '<div class="now"><h2>Alle Dicken sind gemessen</h2><p>Lade jetzt die Messdateien. Die Stapelung steht später in der Messwerttabelle.</p></div>' : `<div class="now" aria-live="polite"><small>${x.t || (zwei && !rueck ? 'Durchgang ' + dg + ' von 2, Messung ' + (dg === 2 ? c - n1 + 1 : c + 1) + ' von ' + n1 : 'Messung ' + (c + 1) + ' von ' + n1)}</small><b>${us(x.q.t)} µm</b>${x.q.s === 2 ? `<p class="s2">Zweiter Blechsatz${s2 ? ': ' + esc(s2.n) : ''}</p>` : ''}${c === n1 && zwei && !rueck ? '<p class="mut">Jetzt zurück: Dieser Stapel liegt noch auf. Miss ihn ein zweites Mal, ohne ihn anzufassen.</p>' : ''}${weg.length ? `<p class="wgn">Wegnehmen: ${esc(BL.kurz(weg))}</p>` : ''}<div class="pl">${B.map(k => `<div class="${c && !vor.has(k) ? 'n' : ''}"><span>${esc(k)}${c && !vor.has(k) ? '<em>dazulegen</em>' : ''}</span><span>${dik(x.q, k) != null ? us(dik(x.q, k)) + ' µm' : ''}</span></div>`).join('')}</div><p class="mut">${viel(B.length, 'Blech', 'Bleche')}, das dickste liegt unten.</p></div>`}<h3>Alle Messungen</h3><div class="ls">${L.map((q, j) => `<button data-j="${j}" class="${q.q[q.k] ? 'ok' : ''}"${j === c && !fertig ? ' aria-current="step"' : ''}><i>${q.q[q.k] ? '✓' : j + 1}</i><span>${q.k === 'dr' ? 'Drift, ' : ''}${us(q.q.t)} µm${q.k === 'ok2' ? '<em class="zr">zurück</em>' : ''}</span><small>${esc(BL.kurz(q.q.b))}</small></button>`).join('')}</div></div>`;
      $('fuB').innerHTML = fertig
        ? '<button data-l="neu">Haken löschen</button><button class="pri" data-l="ende">Fertig, zu den Dateien</button>'
        : `<button data-l="z"${c ? '' : ' disabled'}>Zurück</button><button class="pri" data-l="ok">Gemessen, weiter</button>`;
    };
    H.full(wicht ? 'Stapelplan zum Wichten' : rueck ? 'Stapelplan rückwärts' : 'Stapelplan', '', [], () => {
      H.wach(false);
      $('fuIn').onclick = $('fuB').onclick = null;
      zeig();
    });
    mal();
    H.wach(true);
    $('fuIn').onclick = e => {
      const b = e.target.closest('[data-j]');
      if (b) {
        c = +b.dataset.j;
        const x = L[c];
        if (L.every(q => q.q[q.k])) delete x.q[x.k];
        H.saveMeta();
        mal();
        $('fuIn').scrollTop = 0;
      }
    };
    $('fuB').onclick = e => {
      const b = e.target.closest('[data-l]');
      if (!b) return;
      const a = b.dataset.l;
      if (a === 'ok') {
        L[c].q[L[c].k] = 1;
        let j = L.findIndex((x, i) => i > c && !x.q[x.k]);
        if (j < 0) j = L.findIndex(x => !x.q[x.k]);
        if (j >= 0) c = j;
      } else if (a === 'z') c--;
      else if (a === 'neu') {
        for (const x of L) delete x.q[x.k];
        c = 0;
      } else {
        H.saveMeta();
        H.closeFull();
        setTimeout(() => (wicht ? zuReiter('plan', 'mwP') : rueck ? driften() : zuReiter('dat', 'mwQ')), 200);
        return;
      }
      H.saveMeta();
      mal();
      $('fuIn').scrollTop = 0;
    };
  }
  // ---------- Ereignisse ----------
  const setz = (q, o) => {
      const m = M();
      m.f[q.id] = { ...(m.f[q.id] || {}), ...o };
      H.saveMeta();
      return zeig();
    },
    speich = () => {
      H.saveMeta();
      return zeig();
    };
  async function klick(e) {
    const b = e.target.closest('button');
    if (!b) {
      const r = e.target.closest('tr[data-mk]');
      if (r && X && H.LAP.matches && !String(getSelection() || '')) hervor(TL[+r.dataset.mk]);
      return;
    }
    if (!X) return;
    if (b.dataset.h) return hilfe(b.dataset.h);
    if (b.dataset.mt) return zuReiter(b.dataset.mt);
    if (b.dataset.dt) return drehen();
    if (b.dataset.df) return driften();
    if (b.dataset.kl) return klarPlan();
    if (b.dataset.pm) return H.pruefmittel((satzVon(akt().y) || {}).id);
    if (b.dataset.gp) {
      const c = offenC()[0];
      if (c && c.C) M().gp = c.C.key;
      return speich();
    }
    {
      const d = b.dataset;
      if (d.hn || d.hk || d.hx != null || d.hz || d.hp || d.hw) return handKlick(d);
    }
    if (b.dataset.mx) return hervor(null);
    if (b.dataset.sch) {
      const n = b.dataset.sch;
      if (n === '3') {
        reiter('dat');
        const u = $('mwU');
        return u && u.click();
      }
      const y = akt().y;
      if (n === '2' && y.pl && y.pl.m && y.pl.m.length) return live();
      offen.add('plan');
      document.querySelector('[data-o=plan]').open = true;
      return zuReiter('plan');
    }
    const D = b.dataset,
      m = M(),
      y = m.sy[m.ak];
    if (D.sy != null) {
      m.ak = +D.sy;
      filt = '';
      mark = null;
      return speich();
    }
    if (D.m) return aus(b);
    if (D.g) {
      dia = D.g;
      return diagramm(akt());
    }
    if (D.kv) {
      if (D.kv === '*') versteckt.clear();
      else if (versteckt.has(D.kv)) versteckt.delete(D.kv);
      else versteckt.add(D.kv);
      return diagramm(akt());
    }
    if (D.f) {
      tab = D.f;
      return tabelle(akt());
    }
    if (D.so) {
      sort = sort && sort[0] === D.so ? (sort[1] > 0 ? [D.so, -1] : null) : [D.so, 1];
      return tabelle(akt());
    }
    if (D.ab) {
      y.vn = 1;
      y.ab = +D.ab;
      return speich();
    }
    if (D.ph) {
      const [i, p] = D.ph.split(',');
      return setz(X.Q[i], { ph: p === 'v' ? 'v' : undefined });
    }
    if (D.zw === 'wich') {
      y.wm = 1;
      offen.add('plan');
      const von = b.closest('#mwE');
      await speich();
      if (von) zuReiter('plan', 'mwP');
      return;
    }
    if (D.ns) {
      y.ns = +D.ns;
      if (b.closest('#mwE')) return speich();
      offen.add('plan');
      return speich();
    }
    if (D.zus) return zusatzPlan();
    if (D.dg) {
      y.dg = +D.dg;
      return speich();
    }
    if (D.sw) {
      y.sw = +D.sw;
      return speich();
    }
    if (D.ba) {
      y.ba = D.ba;
      const s = satzVon(y);
      if (s) {
        // Der Zahlenwert bleibt stehen und gilt ab jetzt in der anderen Einheit
        const v = s.um > 0 ? s.um : s.u;
        s.um = D.ba === 'm' && v > 0 ? v : '';
        s.u = D.ba === 'p' && v > 0 ? v : '';
        H.saveW();
      }
      return speich();
    }
    if (D.wst) {
      y.wp = { ...(y.wp || {}), st: +D.wst };
      return speich();
    }
    if (D.wnur) {
      y.wp = { ...(y.wp || {}), nur: +D.wnur };
      return speich();
    }
    if (D.wpl) return wichtKlick(D.wpl, b);
    if (D.zw) {
      delete y.wm;
      m.zw = D.zw;
      delete y.anz;
      return speich();
    }
    if (D.mo) {
      y.mod = D.mo;
      return speich();
    }
    if (D.ta) {
      m.art = D.ta;
      return speich();
    }
    if (D.ty) {
      y.typ = D.ty;
      return speich();
    }
    if (D.k) {
      const [i, k] = D.k.split(',').map(Number),
        q = X.Q[i];
      return setz(q, { k: q.c.k.includes(k) ? q.c.k.filter(x => x !== k) : [...q.c.k, k].sort((a, b) => a - b), kc: -1 });
    }
    if (D.sp) {
      m.sy.push({ id: 's' + H.uid().slice(0, 6), n: '', str: y.str || 'Straße 1', von: y.von, bis: y.bis, vu: y.vu, bu: y.bu });
      m.ak = m.sy.length - 1;
      await speich();
      $('mwN' + m.ak).focus();
      return;
    }
    if (D.sx != null) {
      const j = +D.sx,
        n = X.Q.filter(q => q.sy === j).length;
      if (
        n &&
        (await H.ask(sName(m, j) + ' entfernen?', `<p>${viel(n, 'Messdatei wird', 'Messdateien werden')} mit entfernt.</p>`, [
          ['x', 'Behalten', 'pri'],
          ['ok', 'Entfernen']
        ])) !== 'ok'
      )
        return;
      const rück = await dateiWeg(X.Q.filter(q => q.sy === j));
      {
        const alt = JSON.parse(JSON.stringify(m.sy)),
          fA = JSON.parse(JSON.stringify(m.f));
        m.sy.splice(j, 1);
        m.ak = 0;
        await speich();
        H.weg('Messsystem entfernt', async () => {
          M().sy = alt;
          Object.assign(M().f, fA);
          await rück();
        });
        return;
      }
    }
    if (D.lw) {
      // Drift-Test und Drehtest gehören zu dieser Messung. Blieben sie liegen, würden sie mit der nächsten Messung vermischt
      const L = X.Q.filter(q => q.sy === m.ak && !q.hand && q.c.ph !== 'w'),
        zus = L.some(q => /^[gd]$/.test(q.c.ph || ''));
      if (
        (await H.ask('Messdateien entfernen?', `<p>${viel(L.length, 'Datei wird', 'Dateien werden')} aus dem Bericht entfernt.</p>${zus ? '<p class="mut">Drift-Test und Drehtest gehören zu dieser Messung und werden mit entfernt.</p>' : ''}`, [
          ['x', 'Behalten', 'pri'],
          ['ok', 'Entfernen']
        ])) !== 'ok'
      )
        return;
      const zr = await dateiWeg(L);
      await speich();
      H.weg('Messdateien entfernt', zr);
      return;
    }
    if (D.bx) {
      if (
        (await H.ask('Blechsatz entfernen?', '<p>Der Messplan mit diesem Satz bleibt im Bericht erhalten.</p>', [
          ['x', 'Behalten', 'pri'],
          ['ok', 'Entfernen']
        ])) !== 'ok'
      )
        return;
      const W = H.W(),
        alt = saetze();
      W.bleche = alt.filter(s => s.id !== D.bx);
      H.saveW();
      await zeig();
      H.weg('Blechsatz entfernt', () => {
        W.bleche = alt;
        H.saveW();
        zeig();
      });
      return;
    }
    if (D.pl === 'b' || D.pl === 'd') return planen(D.pl);
    if (D.pl === 'live') return live();
    if (D.pl === 'csv' || D.pl === 'xl') {
      const s = satzVon(y);
      if (!s) return;
      const u = new Set(y.pl.m.flatMap(q => q.b)),
        L = s.p.filter(x => u.has(x[0])),
        n = dName(akt(), 'Bleche ' + s.n);
      if (D.pl === 'csv') H.download(n + '.csv', new Blob([BL.csv(L)], { type: 'text/csv' }));
      else
        H.download(
          n + '.xlsx',
          await H.mappe([
            [
              'Bleche',
              {
                R: L.map(([i, t]) => [i, { v: +t.toFixed(2), s: 'm2' }]),
                W: [
                  [1, 1, 22],
                  [2, 2, 14]
                ]
              }
            ]
          ])
        );
      H.haken('Blechliste erstellt');
    }
  }
  // Liefert eine Funktion, die alles zurückholt
  async function dateiWeg(L) {
    const s = S(),
      did = s.did,
      ids = new Set(L.map(q => q.id)),
      AF = [],
      F = {},
      B = [];
    for (const p of s.points) {
      const a = s.ans[p.id];
      if (a && a.files && a.files.some(x => ids.has(x.id))) {
        AF.push([p.id, [...a.files]]);
        a.files = a.files.filter(x => !ids.has(x.id));
      }
    }
    for (const i of ids) {
      F[i] = M().f[i];
      delete M().f[i];
      const r = await H.getJ('f:' + i).catch(() => null),
        o = await H.getB('o:' + i).catch(() => null);
      B.push([i, r, o]);
      for (const k of ['f:', 'o:']) await H.queue(() => H.kdel(k + i));
    }
    H.saveMeta();
    H.renderAll();
    return async () => {
      if (S().did !== did) return;
      for (const [i, r, o] of B) {
        if (r) await H.queue(() => H.putJ('f:' + i, r));
        if (o) await H.queue(() => H.putB('o:' + i, o));
      }
      for (const [p, q] of AF) H.A(p).files = q;
      for (const i in F) if (F[i]) M().f[i] = F[i];
      H.saveMeta();
      H.renderAll();
      await zeig();
    };
  }
  async function aendern(e) {
    const x = e.target,
      D = x.dataset;
    if (x.closest('#mwH')) {
      if (x.id === 'mwHk') {
        return handN(zahl(x.value));
      }
      clearTimeout(hT);
      return handSpeich();
    }
    const m = M(),
      y = m.sy[m.ak];
    if (x.id === 'mwU') {
      const fs = [...x.files];
      x.value = '';
      return einlesen(fs);
    }
    if (D.mu) {
      const fs = [...x.files];
      x.value = '';
      return einlesen(fs, D.mu);
    }
    if (x.id === 'mwMas') {
      m.mas = x.value.trim();
      return speich();
    }
    if (x.id === 'mwVn') {
      if (x.checked) y.vn = 1;
      else {
        const nv = X.Q.filter(q => q.sy === m.ak && q.c.ph === 'v');
        if (
          nv.length &&
          (await H.ask(
            'Messreihen zusammenlegen?',
            `<p>${viel(nv.length, 'Datei von', 'Dateien von')} vor dem Abgleich zählt dann mit zum Ergebnis.</p>`,
            [
              ['x', 'Getrennt lassen', 'pri'],
              ['ok', 'Zusammenlegen']
            ]
          )) !== 'ok'
        ) {
          x.checked = true;
          return;
        }
        for (const q of nv) delete M().f[q.id].ph;
        delete y.vn;
        delete y.ab;
      }
      return speich();
    }
    if (x.id === 'mwAd' || x.id === 'mwAu') {
      const E = akt().B || akt().E,
        d = $('mwAd').value || (E.t0 ? new Date(E.t0).toISOString().slice(0, 10) : ''),
        u = $('mwAu').value;
      if (d && u) y.ab = Date.parse(d + 'T' + u + ':00Z');
      else if (!u) delete y.ab;
      else return;
      return speich();
    }
    if (x.id === 'mwBl') {
      const d = x.files[0];
      x.value = '';
      return d && blechLaden(d);
    }
    if (x.id === 'mwFo') {
      const d = x.files[0];
      x.value = '';
      return d && blechFoto(d);
    }
    if (x.id === 'mwFi') {
      filt = x.value;
      return tabelle(akt());
    }
    if (D.op) {
      m.opt[D.op] = x.checked ? 1 : 0;
      return speich();
    }
    if (D.a != null) return setz(X.Q[D.a], { aus: !x.checked });
    if (D.s != null) {
      const q = X.Q[D.s];
      return setz(q, { s: +x.value, k: q.c.k.filter(k => k !== +x.value) });
    }
    if (D.e) {
      const [i, k] = D.e.split(',');
      return setz(X.Q[i], { [k]: x.value });
    }
    if (D.y != null) return setz(X.Q[D.y], { sy: m.sy[+x.value].id });
    if (D.sn != null) {
      m.sy[D.sn].n = x.value.trim();
      return speich();
    }
    if (D.sr != null) {
      m.sy[D.sr].str = x.value.trim();
      return speich();
    }
    if (x.id === 'mwBt') {
      const s = satzVon(y),
        v = zahl(x.value),
        art = document.querySelector('[data-ba=p][aria-pressed=true]') ? 'p' : 'm';
      if (!s) return;
      if (x.value.trim() && !(v > 0 && v < (art === 'p' ? 10 : 200))) {
        x.classList.add('bad');
        x.setAttribute('aria-invalid', 'true');
        $('mwPm').textContent = art === 'p' ? 'Bitte eine Zahl in % über 0 und unter 10 eintragen.' : 'Bitte eine Zahl in µm über 0 und unter 200 eintragen.';
        return;
      }
      s.um = art === 'm' && v > 0 ? v : '';
      s.u = art === 'p' && v > 0 ? v : '';
      y.ba = art;
      H.saveW();
      return speich();
    }
    if (x.id === 'mwS2') {
      y.s2 = x.value;
      return speich();
    }
    if (x.id === 'mwKo') {
      y.ko = x.checked ? 1 : 0;
      return speich();
    }
    if (x.id === 'mwSf') {
      y.sf = x.checked ? 1 : 0;
      return speich();
    }
    if (x.id === 'mwSa') {
      y.pl = { satz: x.value, m: [] };
      return speich();
    }
    if (x.id === 'mwWu') {
      y.wu = x.value;
      H.saveMeta();
      return;
    }
    const v = zahl(x.value),
      falsch = t => {
        x.classList.add('bad');
        x.setAttribute('aria-invalid', 'true');
        const g = x.closest('.card').querySelector('.msg') || $('mwM');
        g.textContent = t;
      };
    if (x.id === 'mwTo') {
      if (!(v > 0 && v <= 100)) return falsch('Die Toleranz muss eine Zahl über 0 sein.');
      m.tol = v;
      return speich();
    }
    if (x.id === 'mwMi' || x.id === 'mwMx') {
      const k = x.id === 'mwMi' ? 'mi' : 'mx';
      if (x.value.trim() && !(v > 0)) return falsch('Bitte eine Zahl in µm eintragen oder das Feld leer lassen.');
      const n = { mi: m.mi, mx: m.mx, [k]: x.value.trim() ? v : '' };
      if (n.mi > 0 && n.mx > 0 && n.mi > n.mx) return falsch('„Nicht besser als“ muss kleiner sein als „nicht schlechter als“.');
      m[k] = n[k];
      return speich();
    }
    if (x.id === 'mwVo' || x.id === 'mwBi') {
      const a = dick($('mwVo').value),
        b = dick($('mwBi').value);
      if (dopp(x.value)) return falsch('Bitte ohne Punkt eintragen, zum Beispiel ' + x.value.trim().replace('.', '') + '.');
      if (!(v > 0)) return falsch('Bitte eine Dicke in µm eintragen.');
      if (a > 0 && b > 0) {
        if (a >= b) return falsch('„Von“ muss kleiner sein als „bis“. Beide Werte in µm.');
        if (b < 20) return falsch('Bis ' + kom(b) + ' µm? Bitte in µm eintragen: 1 mm sind 1000 µm.');
        y.vu = a;
        y.bu = b;
        delete y.von;
        delete y.bis;
        delete y.anz;
        const g = H.anlage();
        if (g) {
          (g.mu = g.mu || {})[nrm(y.n)] = [a, b];
          if (g.mb) delete g.mb[nrm(y.n)];
          H.saveW();
        }
        bmsg = '';
        return speich();
      }
      return;
    }
    if (x.id === 'mwAn') {
      if (!(v >= 2 && v <= 18)) return falsch('Bitte 2 bis 18 Dicken.');
      y.anz = Math.round(v);
      H.saveMeta();
      return;
    }
    if (x.id === 'mwBg') {
      m.bl = v > 0 ? v : '';
      return speich();
    }
    if (x.id === 'mwT0') {
      m.T = v > 0 ? v : '';
      return speich();
    }
    if (x.id === 'mwMv' || x.id === 'mwMb') {
      const a = Math.round(zahl($('mwMv').value)),
        b = Math.round(zahl($('mwMb').value)),
        n = akt().E.n;
      if (!(a >= 1 && b >= a && b <= n)) return falsch('Bitte Kanäle von 1 bis ' + n + ' eintragen.');
      y.mv = a;
      y.mb = b;
      return speich();
    }
  }
  function tip(e) {
    const c = e.target.closest && e.target.closest('.pk'),
      q = e.target.closest && e.target.closest('.mwp');
    for (const t of document.querySelectorAll('#mwD .mwt')) if (!q || t.parentNode !== q || !c) t.hidden = true;
    if (!c || !q) return;
    const t = q.querySelector('.mwt');
    t.hidden = false;
    t.innerText = c.dataset.t;
    const r = q.getBoundingClientRect(),
      k = c.getBoundingClientRect(),
      x = k.left - r.left + k.width / 2;
    t.style.left = Math.max(80, Math.min(r.width - 80, x)) + 'px';
    t.style.top = k.top - r.top + 'px';
  }
  function attach(h) {
    H = h;
    const v = document.querySelector('.view[data-view=mw]');
    v.addEventListener('click', klick);
    v.addEventListener('change', aendern);
    $('mwH').addEventListener('input', handTipp);
    $('mwH').addEventListener('paste', handEin);
    $('mwH').addEventListener('focusin', e => e.target.id === 'mwHk' && e.target.select());
    $('mwH').addEventListener('keydown', e => e.target.id === 'mwHk' && e.key === 'Enter' && e.target.blur());
    v.addEventListener(
      'toggle',
      e => {
        const o = e.target.dataset && e.target.dataset.o;
        if (!o) return;
        e.target.open ? offen.add(o) : offen.delete(o);
        if (o === 'vor' && X && dia === 'dicke') diagramm(akt());
      },
      true
    );
    $('mwD').addEventListener('pointerover', tip);
    $('mwD').addEventListener('click', tip);
    let rt;
    addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => X && H.da() && document.body.dataset.view === 'mw' && diagramm(akt()), 200);
    });
  }
  // Kurzfassung für Anlagenakte und Archiv
  async function kurz() {
    const R = await rechnen();
    return R.L.filter(x => x.E.M.length).map(x => {
      const E = x.E,
        z = E.Z.filter(q => q.p != null).reduce((a, q) => (!a || Math.abs(q.p) > Math.abs(a.p) ? q : a), null);
      return {
        v: 2,
        n: x.n,
        nl: E.lw ? +E.lw.l.nlp.toFixed(4) : null,
        mx: E.w && E.w.p != null ? +E.w.p.toFixed(4) : null,
        mi: z ? +z.p.toFixed(4) : null,
        aus: E.aus,
        k: E.M.length,
        mv: signal(E) || undefined,
        w: E.warn,
        u: MW.urteil(E)[0],
        c: E.KN.length > 1 && E.n <= 1024 ? Object.fromEntries(E.KA.map(k => [k.kn, +k.mi.toFixed(4)])) : undefined
      };
    });
  }
  const lock = () => {
    X = null;
    hS = null;
    clearTimeout(hT);
    mark = null;
    TL = [];
    berM = null;
    Nr++;
    msg = bmsg = '';
    filt = '';
    for (const i of ['mwS', 'mwE', 'mwA', 'mwD', 'mwP', 'mwQ', 'mwO', 'mwB', 'mwV', 'mwT', 'mwH', 'mwG', 'mwR']) $(i).innerHTML = '';
    mt = 'erg';
    mtDid = null;
  };
  // Ergebnis auch dann kennen, wenn die Seite nie offen war
  async function stand() {
    try {
      const did = S().did,
        m = S().mw,
        v = JSON.stringify((m && m.u) || null),
        R = await rechnen();
      if (!H.da() || did !== S().did) return false;
      const a = X;
      X = R;
      merk();
      if (a) X = R;
      return JSON.stringify((S().mw || {}).u || null) !== v;
    } catch (e) {
      return false;
    }
  }
  return {
    attach,
    zeig,
    laden: f => einlesen(f),
    blechliste: blechLaden,
    stand,
    ruht: id => {
      const m = lesen(),
        c = m.f[id] || {};
      return (
        !!c.hand &&
        S().points.some(p =>
          ((S().ans[p.id] || {}).files || []).some(
            d =>
              d.kind === 'data' &&
              d.id !== id &&
              !d.hand &&
              !(m.f[d.id] || {}).aus &&
              ((m.f[d.id] || {}).sy || m.sy[0].id) === (c.sy || m.sy[0].id)
          )
        )
      );
    },
    fuerBericht,
    fuerOrdner,
    kurz,
    lock,
    sysVon: id => {
      const m = lesen(),
        i = m.sy.findIndex(y => y.id === (m.f[id] || {}).sy);
      return sName(m, Math.max(0, i));
    },
    // Zusatzmessungen wie der Drehtest zählen nicht zum Ergebnis
    neben: id => /^[gdw]$/.test((lesen().f[id] || {}).ph || ''),
    vorher: id => (lesen().f[id] || {}).ph === 'v',
    spalten: id => {
      const m = lesen(),
        { s, k, eS, eI, kc, ph, sy, hand } = m.f[id] || {},
        y = m.sy.find(y => y.id === sy) || m.sy[0],
        vn = y.vn || y.ab,
        o = { s, k, eS, eI, kc, hand, ph: vn ? ph : undefined, teil: y.ab && ph !== 'v' ? ['n', y.ab] : undefined };
      for (const q in o) if (o[q] === undefined) delete o[q];
      return o;
    }
  };
})();
