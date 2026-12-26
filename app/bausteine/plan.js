/* Service Tool – Planung kommender Einsätze (Balkenplan) und Jahresübersicht 01.01. bis 31.12. mit Excel-Datei.
   Geplante Einsätze liegen verschlüsselt in „wsp“ (W.plan), gestempelte Tage kommen aus zeit.js. */
window.IMSPlan = (() => {
  'use strict';
  const $ = i => document.getElementById(i),
    ZT = window.IMSZeit;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const xe = s =>
    String(s ?? '')
      .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
    WDL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'],
    MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const ARTEN = ['IBN', 'Service', 'Wartung', 'Bereitschaft', 'Schulung', 'Sonstiges'];
  const p2 = n => String(n).padStart(2, '0'),
    ymd = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()),
    heute = () => ymd(new Date());
  const de = k => k.split('-').reverse().join('.'),
    kz = k => k.slice(8) + '.' + k.slice(5, 7) + '.';
  const tn = k => Math.round(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) / 864e5),
    nt = n => new Date(n * 864e5).toISOString().slice(0, 10),
    wd = k => (tn(k) + 4) % 7;
  const zahl = (n, a, b) => n + ' ' + (n === 1 ? a : b),
    tage = n => zahl(n, 'Tag', 'Tage'),
    h1 = m => (m / 60).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  let H = null,
    jahrV = new Date().getFullYear(),
    zoom = 'm',
    pos = null,
    oben = 0;
  const plan = () => {
    const W = H.W();
    return W ? (W.plan = W.plan || []) : [];
  };
  const eins = () => plan().filter(p => !p.k),
    AB = { u: 'Urlaub', g: 'Gleitzeit' };
  const range = (a, b) => {
    const L = [];
    for (let i = tn(a), e = tn(b); i <= e && L.length < 800; i++) L.push(nt(i));
    return L;
  };

  // ---------- Zeilen des Balkenplans: geplante Einsätze und gestempelte Tage gehören zusammen ----------
  const norm = t =>
    String(t || '')
      .toLowerCase()
      .replace(/\b(gmbh|ag|kg|se|co|ltd|inc|s\.?a\.?|sp\.? z o\.?o\.?)\b/g, '')
      .replace(/[^\p{L}\d]+/gu, ' ')
      .trim();
  const firma = e => ZT.src(e).firma || (e.fields || {}).ANLFIRMA || e.name || 'Einsatz';
  const passt = (a, b) => {
    a = norm(a);
    b = norm(b);
    return a.length > 2 && b.length > 2 && (a.includes(b) || b.includes(a));
  };
  function zeilen(y) {
    const A = y + '-01-01',
      B = y + '-12-31',
      R = eins().map(p => ({ p, E: [], von: p.v, bis: p.b }));
    for (const e of ZT.alle()) {
      const T = [...new Set(ZT.daysOf(e).map(([k]) => ZT.dk(k)))].sort();
      if (!T.length) continue;
      const v = T[0],
        b = T[T.length - 1],
        x = ZT.src(e);
      const r = R.find(
        r =>
          r.p &&
          passt(r.p.n, firma(e)) &&
          (!r.p.anl || !x.anlage || norm(r.p.anl) === norm(x.anlage)) &&
          tn(r.p.v) - 3 <= tn(b) &&
          tn(v) <= tn(r.p.b) + 3
      );
      if (r) {
        r.E.push(e);
        if (v < r.von) r.von = v;
        if (b > r.bis) r.bis = b;
      } else R.push({ p: null, E: [e], von: v, bis: b });
    }
    return R.filter(r => r.von <= B && r.bis >= A).sort((a, b) => (a.von < b.von ? -1 : a.von > b.von ? 1 : a.bis < b.bis ? -1 : 1));
  }
  const infoOf = r => {
    if (r.p) {
      const p = r.p;
      return { n: p.n, o: p.o, in: p.in, land: p.land || (p.in ? 'Deutschland' : ''), art: p.art, anl: p.anl };
    }
    const e = r.E[0],
      x = ZT.src(e),
      l = ZT.landOf(e);
    return { n: firma(e), o: x.stadt || '', in: l ? l.in : null, land: l ? ZT.landName(l.n) || l.n : '', art: '', anl: x.anlage || '' };
  };
  // Tag → Art (r Reise, w Arbeit) für gestempelte Tage einer Zeile
  const istTage = r => {
    const o = {};
    for (const e of r.E)
      for (const [k, d] of ZT.daysOf(e)) {
        const D = ZT.dk(k),
          t = ZT.isTravel(d);
        if (!o[D] || !t) o[D] = t ? 'r' : 'w';
      }
    return o;
  };
  const sollTage = p => {
    const L = range(p.v, p.b),
      o = {};
    L.forEach((k, i) => (o[k] = (p.an && !i) || (p.ab && i === L.length - 1) ? 'r' : 'w'));
    return o;
  };
  const konflikt = p => plan().filter(q => q.id !== p.id && q.v <= p.b && q.b >= p.v);

  // ---------- Jahreszahlen ----------
  // Ein Kalendertag zählt einmal; war er teils im Ausland, zählt er als Ausland.
  function jahr(y) {
    const D = {},
      g = k =>
        D[k] ||
        (D[k] = { k, w: 0, land: '', in: null, r: false, an: false, ab: false, f: '', az: 0, rz: 0, N: new Set(), z: [], soll: false }),
      A = y + '-01-01',
      B = y + '-12-31';
    for (const e of ZT.alle()) {
      const l = ZT.landOf(e),
        ds = ZT.daysOf(e),
        t0 = ds.length && ZT.dk(ds[0][0]),
        t1 = ds.length && ZT.dk(ds[ds.length - 1][0]);
      for (const [k, d] of ds) {
        const t = ZT.dk(k);
        if (t < A || t > B) continue;
        const o = g(t),
          c = ZT.calc(d),
          w = l ? (l.in ? 1 : 3) : 2;
        o.az += c.az;
        o.rz += c.rz;
        o.N.add(firma(e));
        if (ZT.isTravel(d)) {
          o.r = true;
          if (d.t === 'an' || (!d.t && t === t0)) o.an = true;
          else if (d.t === 'ab' || (!d.t && t === t1)) o.ab = true;
        }
        if (w > o.w) {
          o.w = w;
          o.in = l ? l.in : null;
          o.land = l ? ZT.landName(l.n) || l.n : 'Land offen';
        }
        const f = ZT.holiday(t, d);
        if (f) o.f = f;
        if (d.n) o.z.push(d.n);
      }
    }
    const P = {};
    for (const p of eins()) {
      const S = sollTage(p);
      for (const k in S) {
        if (k < A || k > B || D[k]) continue;
        const o =
          P[k] ||
          (P[k] = { k, w: 0, r: false, an: false, ab: false, f: ZT.holiday(k) || '', az: 0, rz: 0, N: new Set(), z: [], soll: true });
        const w = p.in ? 1 : 3;
        o.N.add(p.n);
        if (S[k] === 'r') o.r = true;
        if (p.an && k === p.v) o.an = true;
        if (p.ab && k === p.b) o.ab = true;
        if (w > o.w) {
          o.w = w;
          o.in = p.in;
          o.land = p.land || (p.in ? 'Deutschland' : 'Ausland');
        }
      }
    }
    const summe = L => {
      const s = {
        t: L.length,
        w: 0,
        r: 0,
        an: 0,
        ab: 0,
        rx: 0,
        sa: 0,
        so: 0,
        ft: 0,
        in: 0,
        out: 0,
        open: 0,
        rin: 0,
        rout: 0,
        az: 0,
        rz: 0,
        land: {}
      };
      for (const o of L) {
        const w = wd(o.k);
        s.az += o.az;
        s.rz += o.rz;
        if (o.r) {
          s.r++;
          if (w === 0 || o.f) s.rx++;
        } else s.w++;
        if (o.an) s.an++;
        if (o.ab) s.ab++;
        if (w === 6) s.sa++;
        if (w === 0) s.so++;
        if (o.f) s.ft++;
        if (o.w === 1) {
          s.in++;
          if (o.r) s.rin++;
        } else if (o.w === 3) {
          s.out++;
          if (o.r) s.rout++;
        } else s.open++;
        const n = o.land || 'Land offen',
          q = s.land[n] || (s.land[n] = { t: 0, r: 0, in: o.in });
        q.t++;
        if (o.r) q.r++;
      }
      return s;
    };
    const kal = { sa: 0, so: 0, ft: [] };
    for (const k of range(A, B)) {
      const w = wd(k),
        f = ZT.holiday(k);
      if (w === 6) kal.sa++;
      if (w === 0) kal.so++;
      if (f) kal.ft.push([k, f]);
    }
    const L = Object.values(D),
      h = heute(),
      Q = Object.values(P),
      kom = Q.filter(o => o.k >= h),
      off = Q.filter(o => o.k < h),
      mon = MON.map((n, i) => {
        const m = y + '-' + p2(i + 1);
        return { n, ist: summe(L.filter(o => o.k.startsWith(m))), soll: summe(kom.filter(o => o.k.startsWith(m))) };
      });
    return { y, D, P, ist: summe(L), soll: summe(kom), off, mon, kal, A, B };
  }
  function saetze(J) {
    const s = J.ist,
      y = J.y,
      h = heute(),
      lfd = y === +h.slice(0, 4),
      L = [],
      liste = a => (a.length > 1 ? a.slice(0, -1).join(', ') + ' und ' + a[a.length - 1] : a[0] || '');
    if (!s.t) L.push(`Für ${y} sind noch keine Zeiten gestempelt.`);
    else {
      L.push(
        `Vom 01.01.${y} bis ${lfd ? de(h) : '31.12.' + y} waren es ${tage(s.t)} im Einsatz, davon ${zahl(s.w, 'Arbeitstag', 'Arbeitstage')} beim Kunden und ${zahl(s.r, 'Reisetag', 'Reisetage')}.`
      );
      L.push(
        `Reisetage: ${s.r}, davon ${zahl(s.an, 'Anreisetag', 'Anreisetage')} und ${zahl(s.ab, 'Abreisetag', 'Abreisetage')}.${s.rx ? ` ${s.rx} davon ${s.rx === 1 ? 'lag' : 'lagen'} auf einem Sonntag oder Feiertag und ${s.rx === 1 ? 'zählt' : 'zählen'} in der Reisekostenabrechnung nicht als Reisetag.` : ''}`
      );
      L.push(
        `Im Inland: ${tage(s.in)}. Im Ausland: ${tage(s.out)}.${s.open ? ` Bei ${s.open === 1 ? 'einem Tag' : s.open + ' Tagen'} fehlt das Land.` : ''}`
      );
      const la = Object.entries(s.land)
        .filter(([n]) => n !== 'Land offen')
        .sort((a, b) => b[1].t - a[1].t);
      if (la.length) L.push(`Länder: ${liste(la.map(([n, o]) => `${n} ${tage(o.t)}`))}.`);
      L.push(
        `Im Einsatz an ${zahl(s.sa, 'Samstag', 'Samstagen')}, ${zahl(s.so, 'Sonntag', 'Sonntagen')} und ${zahl(s.ft, 'Feiertag', 'Feiertagen')}.${
          s.ft
            ? ' Feiertage: ' +
              Object.values(J.D)
                .filter(o => o.f)
                .sort((a, b) => (a.k < b.k ? -1 : 1))
                .map(o => `${kz(o.k)} ${o.f}`)
                .join(', ') +
              '.'
            : ''
        }`
      );
      L.push(`Arbeitszeit ${h1(s.az)} Stunden, Reisezeit ${h1(s.rz)} Stunden.`);
    }
    if (J.soll.t) {
      const p = J.soll;
      L.push(
        `Noch geplant: ${tage(p.t)}, davon ${zahl(p.r, 'Reisetag', 'Reisetage')}, ${p.in} im Inland und ${p.out} im Ausland. Darunter ${zahl(p.sa, 'Samstag', 'Samstage')}, ${zahl(p.so, 'Sonntag', 'Sonntage')} und ${zahl(p.ft, 'Feiertag', 'Feiertage')}.`
      );
    }
    if (J.off.length)
      L.push(
        `${J.off.length === 1 ? 'Ein geplanter Tag ist' : J.off.length + ' geplante Tage sind'} vorbei, aber nicht gestempelt. Sie zählen hier nicht mit.`
      );
    {
      const u = urlaub(y),
        S = stand(),
        g = [0, 0];
      for (const p of plan()) if (p.k === 'g') for (const k of abTage(p)) if (+k.slice(0, 4) === y) g[k <= h ? 0 : 1]++;
      if (u.gen || u.gep || u.da)
        L.push(
          `Urlaub: ${kom(u.gen)} ${u.gen === 1 ? 'Tag' : 'Tage'} genommen, ${kom(u.gep)} geplant${u.da ? `, ${kom(u.frei)} von ${kom(u.ges)} noch frei` : ''}.`
        );
      if (g[0] || g[1]) L.push(`Gleitzeit: ${zahl(g[0], 'Tag', 'Tage')} genommen, ${g[1]} geplant.`);
      if (S && lfd) L.push(`Überstundenkonto am ${de(h)}: ${uh(S.saldo)}.`);
    }
    L.push(
      `Das Jahr ${y} hat ${range(J.A, J.B).length} Tage, davon ${J.kal.sa} Samstage, ${J.kal.so} Sonntage und ${J.kal.ft.length} Feiertage (Nordrhein-Westfalen).`
    );
    return L;
  }

  // ---------- Urlaub, Gleitzeit und Überstundenkonto (gerechnet in Minuten) ----------
  // Samstag gearbeitet: +8 h. Gleittag genommen: −8 h. Sonntage und Feiertage: echte Arbeitszeit, extra gemeldet (auf Wunsch aufs Konto).
  const T8 = 480,
    konto = () => {
      const W = H.W();
      if (!W) return { u: {}, b: {} };
      const k = (W.konto = W.konto || {});
      k.u = k.u || {};
      k.b = k.b || {};
      return k;
    };
  const uh = m => {
      const a = Math.abs(Math.round(m));
      return (m < 0 ? '−' : '') + Math.floor(a / 60) + (a % 60 ? ':' + p2(a % 60) : '') + ' h';
    },
    pm = m => (m > 0 ? '+' : '') + uh(m),
    kom = n => String(n).replace('.', ',');
  const werk = k => {
      const w = wd(k);
      return w > 0 && w < 6 && !ZT.holiday(k);
    },
    ymN = ym => MON[+ym.slice(5) - 1] + ' ' + ym.slice(0, 4),
    letzter = ym => ym + '-' + p2(new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5), 0)).getUTCDate());
  const abTage = p => range(p.v, p.b).filter(werk),
    abZahl = p => abTage(p).length * (p.halb ? 0.5 : 1);
  function urlaub(y) {
    const K = konto(),
      c = K.u[y],
      h = heute();
    let o = c;
    if (!o) {
      const v = Object.keys(K.u)
        .map(Number)
        .filter(q => q < y)
        .sort((a, b) => b - a)[0];
      o = v ? { a: K.u[v].a, r: Math.max(0, urlaub(y - 1).frei), v: 0 } : null;
    }
    let gen = 0,
      gep = 0;
    for (const p of plan())
      if (p.k === 'u') for (const k of abTage(p)) if (+k.slice(0, 4) === y) k <= h ? (gen += p.halb ? 0.5 : 1) : (gep += p.halb ? 0.5 : 1);
    const e = o || { a: 0, r: 0, v: 0 },
      ges = e.a + e.r;
    return { da: !!o, fest: !!c, a: e.a, r: e.r, v: e.v || 0, ges, gen: gen + (e.v || 0), gep, frei: ges - (e.v || 0) - gen - gep };
  }
  function stempelTage() {
    const o = {};
    for (const e of ZT.alle())
      for (const [k, d] of ZT.daysOf(e)) {
        const t = ZT.dk(k),
          c = ZT.calc(d),
          x = o[t] || (o[t] = { az: 0, rz: 0, f: '' });
        x.az += c.az;
        x.rz += c.rz;
        const f = ZT.holiday(t, d);
        if (f) x.f = f;
      }
    return o;
  }
  function stand() {
    const K = konto(),
      s = K.s;
    if (!s) return null;
    const h = heute(),
      D = stempelTage(),
      M = {},
      m = ym => M[ym] || (M[ym] = { ym, sa: [], sr: [], g: [], sf: [], net: 0, plus: 0, minus: 0 });
    for (let y = +s.ab.slice(0, 4), i = +s.ab.slice(5, 7); y + '-' + p2(i) <= h.slice(0, 7); i === 12 ? (y++, (i = 1)) : i++)
      m(y + '-' + p2(i));
    for (const k of Object.keys(D).sort()) {
      if (k <= s.ab || k > h) continue;
      const o = D[k],
        w = wd(k),
        q = m(k.slice(0, 7));
      if (o.f || w === 0) {
        if (o.az || o.rz) q.sf.push({ k, n: o.f || 'Sonntag', az: o.az, rz: o.rz });
      } else if (w === 6) (o.az ? q.sa : q.sr).push(k);
    }
    let gp = [];
    for (const p of plan())
      if (p.k === 'g')
        for (const k of abTage(p))
          if (k > h) gp.push(k);
          else if (k > s.ab) m(k.slice(0, 7)).g.push(k);
    let saldo = s.m;
    const L = Object.values(M).sort((a, b) => (a.ym < b.ym ? -1 : 1)),
      dop = [];
    for (const q of L) {
      q.g.sort();
      q.plus = q.sa.length * T8 + (K.sf ? q.sf.reduce((a, x) => a + x.az, 0) : 0);
      q.minus = q.g.length * T8;
      q.net = q.plus - q.minus;
      q.vor = saldo;
      q.b = K.b[q.ym] || null;
      q.diff = q.b ? q.net - (q.b.ok != null ? q.b.ok : q.b.net) : 0;
      saldo += q.b ? q.b.net : q.net;
      q.nach = saldo;
      const E = letzter(q.ym);
      q.ende = q.ym < h.slice(0, 7) || h === E;
      q.was = !!(q.net || q.plus || q.minus || q.sf.some(x => x.az));
      for (const k of q.g) if (D[k] && D[k].az) dop.push(k);
    }
    return {
      s,
      M: L,
      saldo,
      gp: gp.sort(),
      nach: saldo - gp.length * T8,
      tage: Math.max(0, Math.floor((saldo - gp.length * T8) / T8)),
      due: L.filter(q => q.ende && ((!q.b && q.was) || q.diff)),
      dop
    };
  }
  const kl = L => L.map(kz).join(', ');
  function monatHtml(q, K) {
    const z = (a, b, c) => `<li><span>${a}${c ? `<small>${c}</small>` : ''}</span><b>${b}</b></li>`,
      d = q.b ? q.diff : q.net;
    return `<div class="km${(q.ende && !q.b && q.was) || q.diff ? ' due' : ''}"><h3>${ymN(q.ym)}${q.b ? ` <small>fest eingetragen am ${de(q.b.at)}</small>` : ''}</h3><ul class="kl">${z(`${zahl(q.sa.length, 'Samstag', 'Samstage')} gearbeitet`, pm(q.sa.length * T8) || '0 h', kl(q.sa))}${z(`${zahl(q.g.length, 'Gleittag', 'Gleittage')} genommen`, q.minus ? '−' + uh(q.minus) : '0 h', kl(q.g))}${K.sf && q.sf.length ? z('Sonntage und Feiertage', pm(q.plus - q.sa.length * T8), '') : ''}</ul>
  <p class="kerg">${q.diff ? 'Nachträglich geändert, noch eintragen' : 'In deiner Arbeit eintragen'} <strong>${d ? (d > 0 ? 'plus ' : 'minus ') + uh(Math.abs(d)).replace(' h', '') + ' Stunden' : 'nichts'}</strong></p>
  ${q.sf.length ? `<div class="ksf"><b>Sonntage und Feiertage, Stunden aus dem Arbeitsnachweis</b><ul class="kl">${q.sf.map(x => z(`${WD[wd(x.k)]} ${kz(x.k)} ${esc(x.n === 'Sonntag' ? '' : x.n)}`, x.az ? uh(x.az) : 'nur Reise', x.rz ? 'Reisezeit ' + uh(x.rz) : '')).join('')}</ul></div>` : ''}${q.sr.length ? `<p class="mut">Samstag nur mit Reise, zählt nicht: ${kl(q.sr)}.</p>` : ''}
  ${q.diff ? `<div class="row"><button class="pri" data-kb="${q.ym}">Eingetragen, übernehmen</button><button data-kk="${q.ym}">Alten Stand behalten</button></div>` : q.b ? '' : q.ende && q.was ? `<button class="pri" data-kb="${q.ym}" style="width:100%">Fest eintragen</button>` : `<p class="mut">Am ${de(letzter(q.ym))} erinnert dich die App. Bis dahin rechnet sie laufend mit.</p>`}</div>`;
  }
  function renderKonto() {
    const b = $('plK');
    if (!b) return;
    const K = konto(),
      u = urlaub(jahrV),
      S = stand(),
      y = jahrV,
      pr = n => (u.ges > 0 ? Math.max(0, Math.min(100, (n / u.ges) * 100)) : 0),
      cur = S && S.M[S.M.length - 1],
      alt = S
        ? S.M.slice(0, -1)
            .filter(q => q.was)
            .reverse()
        : [],
      off = S ? S.due.filter(q => q !== cur) : [];
    b.innerHTML = `<section class="card" id="kU"><div class="mh"><h2>Urlaub ${y}</h2><button class="ghost sm" data-ku="1">${u.da ? 'Anspruch ändern' : 'Anspruch eintragen'}</button></div>${u.da ? `<p class="kgr"><strong>${kom(u.frei)}</strong> ${Math.abs(u.frei) === 1 ? 'Tag' : 'Tage'} frei von ${kom(u.ges)}</p><div class="ub"><i class="g" style="width:${pr(u.gen)}%"></i><i class="p" style="width:${pr(u.gep)}%"></i></div><p class="gleg"><i class="ug"></i>${kom(u.gen)} genommen <i class="up"></i>${kom(u.gep)} geplant</p>${u.r ? `<p class="mut">Darin ${kom(u.r)} Resttage aus ${y - 1}${u.fest ? '' : ', von der App übernommen'}.</p>` : ''}${u.frei < 0 ? '<p class="msg">Du hast mehr Urlaub eingetragen, als dir zusteht.</p>' : ''}` : '<p class="mut">Trag einmal ein, wie viele Urlaubstage du im Jahr hast. Dann zeigt die App, wie viele noch frei sind.</p>'}<button data-neu="u" style="width:100%;margin-top:10px">Urlaub eintragen</button></section>
  <section class="card" id="kZ"><div class="mh"><h2>Überstundenkonto</h2><button class="ghost sm" data-ks="1">${S ? 'Stand ändern' : 'Stand eintragen'}</button></div>${S ? `<p class="kgr"><strong>${uh(S.saldo)}</strong> ${S.saldo >= T8 || S.saldo <= -T8 ? '= ' + kom(Math.round(S.saldo / 48) / 10) + ' Tage' : ''}</p><p>${S.gp.length ? `Geplant: ${zahl(S.gp.length, 'Gleittag', 'Gleittage')} (${kl(S.gp)}). Danach ${uh(S.nach)}.` : 'Keine Gleittage geplant.'} <b>Du kannst noch ${zahl(S.tage, 'Tag', 'Tage')} Gleitzeit nehmen.</b></p>${S.nach < 0 ? '<p class="msg">Mit den geplanten Gleittagen geht dein Konto ins Minus.</p>' : ''}${S.dop.length ? `<p class="msg">An einem Gleittag wurde auch gestempelt: ${kl(S.dop)}. Bitte prüfen.</p>` : ''}` : '<p class="mut">Trag einmal deine jetzigen Überstunden ein. Danach rechnet die App selbst: Samstag gearbeitet plus 8 Stunden, Gleittag minus 8 Stunden.</p>'}<button data-neu="g" style="width:100%;margin-top:10px">Gleitzeit eintragen</button></section>
  ${S ? `<section class="card" id="kM">${off.map(q => monatHtml(q, K)).join('')}${monatHtml(cur, K)}<div class="row" style="margin-top:12px"><button class="ghost sm" data-ki="1">Monatliche Erinnerung in den Kalender</button></div>${alt.length ? `<details class="more"><summary>Frühere Monate</summary><table class="zt"><tr><th></th><td>Samstage</td><td>Gleittage</td><td>Ergebnis</td><td>Konto</td></tr>${alt.map(q => `<tr><th>${ymN(q.ym)}</th><td>${q.sa.length}</td><td>${q.g.length}</td><td>${pm(q.b ? q.b.net : q.net)}</td><td>${uh(q.nach)}${q.b ? '' : ' offen'}</td></tr>`).join('')}</table></details>` : ''}</section>` : ''}`;
  }
  async function kontoKlick(e) {
    const b = e.target.closest('button');
    if (!b) return;
    const D = b.dataset,
      K = konto();
    if (D.neu) return form(null, null, null, D.neu);
    if (D.ku) return formU();
    if (D.ks) return formS();
    if (D.ki) return kalender();
    if (D.kb || D.kk) {
      const S = stand(),
        q = S && S.M.find(x => x.ym === (D.kb || D.kk));
      if (!q) return;
      if (D.kk) K.b[q.ym].ok = q.net;
      else K.b[q.ym] = { net: q.net, at: heute() };
      H.saveW();
      fertig();
    }
  }
  const zahlIn = t => {
    t = String(t).trim().replace(/^[−–]/, '-').replace(',', '.');
    const m = /^([+-]?)(\d+):([0-5]\d)$/.exec(t);
    return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) : /^[+-]?\d+(\.\d+)?$/.test(t) ? Math.round(+t * 60) : null;
  };
  function formU() {
    const y = jahrV,
      u = urlaub(y),
      f = (i, l, v) => `<label for="${i}">${l}</label><input id="${i}" inputmode="decimal" autocomplete="off" value="${kom(v)}">`;
    H.full(
      'Urlaub ' + y,
      `<div class="pf">${f('kuA', 'Urlaubstage im Jahr', u.da ? u.a : 30)}${f('kuR', 'Resttage aus ' + (y - 1), u.r)}${f('kuV', 'Schon genommen, bevor du die App dafür nutzt', u.v)}<p class="mut">Urlaub, den du hier in der Planung einträgst, zählt die App selbst. Gezählt werden nur Montag bis Freitag ohne Feiertage (Nordrhein-Westfalen).</p><div class="msg" id="kuM" role="alert"></div></div>`,
      [
        [
          'Speichern',
          'pri',
          () => {
            const v = ['kuA', 'kuR', 'kuV'].map(i => {
              const t = $(i).value.trim().replace(',', '.');
              return t === '' ? 0 : /^\d+(\.5|\.0)?$/.test(t) ? +t : NaN;
            });
            if (v.some(x => !(x >= 0 && x <= 200))) {
              $('kuM').textContent = 'Bitte ganze oder halbe Tage eintragen, zum Beispiel 30 oder 2,5.';
              return;
            }
            konto().u[y] = { a: v[0], r: v[1], v: v[2] };
            H.saveW();
            H.closeFull();
            fertig();
          }
        ]
      ]
    );
  }
  function formS() {
    const K = konto(),
      s = K.s,
      S = stand();
    H.full(
      'Überstundenkonto',
      `<div class="pf"><label for="ksH">Überstunden (Stunden)</label><input id="ksH" inputmode="text" autocomplete="off" placeholder="z. B. 24 oder 24:30" value="${s ? esc(uh(S.saldo).replace(' h', '').replace('−', '-')) : ''}"><label for="ksD">Stand am</label><input id="ksD" type="date" value="${heute()}"><p class="mut">Samstage und Gleittage nach diesem Tag rechnet die App dazu. Alles bis zu diesem Tag gilt als in deinem Stand enthalten. Hast du diesen Monat noch nichts in deiner Arbeit eingetragen, nimm den letzten Tag des Vormonats und den Stand von damals.</p><label class="chk"><input type="checkbox" id="ksF"${K.sf ? ' checked' : ''}><span>Stunden von Sonntagen und Feiertagen auch aufs Konto rechnen<span class="mut">Sonst meldet die App sie am Monatsende nur extra.</span></span></label><div class="msg" id="ksM" role="alert"></div></div>`,
      [
        [
          'Speichern',
          'pri',
          () => {
            const v = zahlIn($('ksH').value),
              d = $('ksD').value,
              m = $('ksM');
            if (v == null || Math.abs(v) > 120000) {
              m.textContent = 'Bitte Stunden eintragen, zum Beispiel 24, 24,5 oder 24:30.';
              return;
            }
            if (!/^\d{4}-\d\d-\d\d$/.test(d) || $('fuIn').querySelector('.dtx.bad')) {
              m.textContent = 'Bitte ein Datum eintragen, zum Beispiel 01.01.2027.';
              return;
            }
            if (d > heute()) {
              m.textContent = 'Das Datum darf nicht in der Zukunft liegen.';
              return;
            }
            const neu = !s || v !== Math.round(S.saldo) || d !== heute();
            K.sf = $('ksF').checked;
            if (neu) {
              K.s = { m: v, ab: d };
              K.b = {};
            }
            H.saveW();
            H.closeFull();
            fertig();
          }
        ]
      ]
    );
  }
  function kalender() {
    const L = letzter(heute().slice(0, 7)).replace(/-/g, '');
    H.download(
      'Monatsabschluss Überstunden.ics',
      new Blob(
        [
          [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//Service Tool//DE',
            'BEGIN:VEVENT',
            'UID:monatsabschluss-ueberstunden@ims',
            'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''),
            'DTSTART:' + L + 'T160000',
            'DTEND:' + L + 'T161000',
            'RRULE:FREQ=MONTHLY;BYMONTHDAY=-1',
            'SUMMARY:Überstunden eintragen',
            'DESCRIPTION:Service Tool öffnen\\, Planung\\, Monat fest eintragen',
            'BEGIN:VALARM',
            'ACTION:DISPLAY',
            'DESCRIPTION:Überstunden eintragen',
            'TRIGGER:PT0M',
            'END:VALARM',
            'END:VEVENT',
            'END:VCALENDAR',
            ''
          ].join('\r\n')
        ],
        { type: 'text/calendar' }
      )
    );
  }
  const satz = q => {
    const d = q.b ? q.diff : q.net;
    return `${ymN(q.ym)}: ${d ? `in deiner Arbeit ${d > 0 ? 'plus' : 'minus'} ${uh(Math.abs(d)).replace(' h', '')} Stunden eintragen` : 'nichts einzutragen'}.${
      q.sf.some(x => x.az)
        ? ' Dazu gearbeitet: ' +
          q.sf
            .filter(x => x.az)
            .map(x => `${x.n} ${kz(x.k)} ${uh(x.az)}`)
            .join(', ') +
          '.'
        : ''
    }`;
  };
  function note() {
    const b = $('kontoNote'),
      S = H && H.W() ? stand() : null,
      L = S ? S.due : [];
    if (!b) return;
    b.hidden = !L.length;
    b.innerHTML = L.length
      ? `<b>Monat abschließen</b>${L.map(q => `<p>${esc(satz(q))}</p>`).join('')}<button class="pri" data-n="1" style="width:100%">Ansehen und fest eintragen</button>`
      : '';
  }
  const zumKonto = () => {
    H.view('plan');
    setTimeout(() => {
      const k = $('kM');
      if (k) k.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }, 80);
  };
  async function erinnern() {
    if (!H.W() || H.belegt()) return;
    const S = stand(),
      K = konto(),
      h = heute();
    if (!S || !S.due.length || K.er === h) return;
    K.er = h;
    H.saveW();
    const v = await H.ask(
      'Überstunden eintragen',
      S.due.map(q => `<p>${esc(satz(q))}</p>`).join('') + `<p class="mut">Konto danach: ${uh(S.saldo)}.</p>`,
      [
        ['ja', 'Ansehen', 'pri'],
        ['nein', 'Später']
      ]
    );
    if (v === 'ja' && H.W()) zumKonto();
  }

  // ---------- Anzeige ----------
  // Urlaub und Gleitzeit: je eine Zeile, freie Tage und Wochenenden im Balken heller
  function balkenAb(p, a, b, dw) {
    const v = Math.max(tn(p.v), a),
      e = Math.min(tn(p.b), b),
      n = e - v + 1,
      W = n * dw,
      z = abZahl(p),
      t = kom(z) + (z === 1 ? ' Tag' : ' Tage'),
      aus = W < t.length * 7 + 14,
      seg = [];
    for (let i = v; i <= e; i++) {
      const c = p.k + (werk(nt(i)) ? '' : 'f'),
        l = seg[seg.length - 1];
      l && l[0] === c ? l[1]++ : seg.push([c, 1]);
    }
    return `<button class="gbar pl${aus ? ((b - e) * dw < 70 ? ' aus li' : ' aus') : ''}" data-r="p:${esc(p.id)}" style="left:${(v - a) * dw}px;width:${W}px" title="${AB[p.k]}: ${de(p.v)} bis ${de(p.b)}, ${t}">${seg.map(([c, m]) => `<i class="${c}" style="width:${m * dw}px"></i>`).join('')}<span${aus ? '' : ' style="left:8px"'}>${zoom === 'j' ? '' : t}</span>${dw >= 12 ? '<b class="gz"></b>' : ''}</button>`;
  }
  function balken(r, a, b, dw, txt) {
    const I = istTage(r),
      S = r.p ? sollTage(r.p) : {},
      i = infoOf(r),
      v = Math.max(tn(r.von), a),
      e = Math.min(tn(r.bis), b),
      seg = [];
    for (let n = v; n <= e; n++) {
      const k = nt(n),
        c = I[k] ? 'i' + I[k] : S[k] ? 's' + S[k] : 'l',
        l = seg[seg.length - 1];
      if (l && l.c === c && c !== 'l') l.n++;
      else if (l && c === 'l' && l.c === 'l') l.n++;
      else seg.push({ c, n: 1, k });
    }
    const n = e - v + 1,
      W = n * dw,
      re = (b - e) * dw,
      t = H.LAP.matches ? `${i.n}${i.o ? ', ' + i.o : ''} · ${tage(n)}` : tage(n),
      aus = W - (dw >= 26 && r.p ? (r.p.an ? dw : 0) + (r.p.ab ? dw : 0) : 0) < t.length * 6.3 + 16;
    return `<button class="gbar${aus ? (re < t.length * 7 + 20 ? ' aus li' : ' aus') : ''}${r.p ? ' pl' : ''}" data-r="${r.p ? 'p:' + esc(r.p.id) : 'e:' + esc(r.E[0].id)}" style="left:${(v - a) * dw}px;width:${W}px" title="${esc(`${i.n}${i.o ? ', ' + i.o : ''}: ${de(r.von)} bis ${de(r.bis)}, ${tage(tn(r.bis) - tn(r.von) + 1)}`)}">${seg.map(s => `<i class="${s.c}" style="width:${s.n * dw}px">${dw >= 26 && /r$/.test(s.c) ? (s.k === r.von ? 'An' : s.k === r.bis ? 'Ab' : '') : ''}</i>`).join('')}${txt ? `<span>${esc(t)}</span>` : ''}${r.p && dw >= 12 ? '<b class="gz"></b>' : ''}</button>`;
  }
  function gantt() {
    const y = jahrV,
      A = tn(y + '-01-01'),
      B = tn(y + '-12-31'),
      N = B - A + 1,
      box = $('plG'),
      lb = H.LAP.matches ? 250 : 118,
      frei = Math.max(200, (box.clientWidth || 700) - lb - 2),
      dw =
        zoom === 'm'
          ? Math.max(30, Math.min(40, frei / 31))
          : zoom === 'q'
            ? 15
            : Math.max(frei / N, H.LAP.matches ? 2 : 1.9),
      R = zeilen(y),
      h = heute(),
      K = range(nt(A), nt(B));
    const tagK = k => {
      const w = wd(k),
        f = ZT.holiday(k);
      return (f ? 'ft' : w === 0 ? 'so' : w === 6 ? 'sa' : '') + (k === h ? ' hh' : '');
    };
    const mon = MON.map((n, i) => {
      const d = new Date(Date.UTC(y, i + 1, 0)).getUTCDate();
      return `<div style="width:${d * dw}px"><b>${zoom === 'j' ? n.slice(0, 3) : n + ' ' + y}</b></div>`;
    }).join('');
    const days =
      zoom === 'j'
        ? ''
        : `<div class="gd"><div class="gl"></div>${K.map(k => `<div class="${tagK(k)}" style="width:${dw}px" title="${WDL[wd(k)]}, ${de(k)}${ZT.holiday(k) ? ', ' + esc(ZT.holiday(k)) : ''}"><span>${WD[wd(k)]} ${kz(k)}</span></div>`).join('')}</div>`;
    const bg = K.map((k, i) => [tagK(k).trim(), i])
      .filter(x => x[0] && (zoom !== 'j' || /ft|hh/.test(x[0])))
      .map(([c, i]) => `<i class="${c}" style="left:${i * dw}px;width:${Math.max(1, dw)}px"></i>`)
      .join('');
    const zeile = r => {
      const i = infoOf(r),
        fertig = r.E.length && r.bis < h,
        n = tn(r.bis) - tn(r.von) + 1;
      return `<div class="gr"><div class="gl"><b>${esc(i.n)}</b><small>${esc([i.o, i.in == null ? '' : i.in ? 'Inland' : i.land && i.land !== 'Ausland' ? i.land : 'Ausland'].filter(Boolean).join(' · '))}</small><small>${kz(r.von)} bis ${kz(r.bis)} · ${tage(n)}${fertig ? ' · erledigt' : r.p && r.p.b >= h && (f => f && f.q)(H.frueher(r.p)) ? ' · Unterlagen da' : ''}</small></div><div class="gt">${balken(r, A, B, dw, true)}</div></div>`;
    };
    box.innerHTML = `<div class="gi z${zoom}" style="--lb:${lb}px;--dw:${dw}px;width:${lb + N * dw}px"><div class="gh"><div class="gl">${zahl(R.length, 'Einsatz', 'Einsätze')}</div>${mon}</div>${days}<div class="gb"><div class="gbg">${bg}</div>${[
      'u',
      'g'
    ]
      .map(k => {
        const L = plan().filter(p => p.k === k && p.v <= nt(B) && p.b >= nt(A));
        if (!L.length) return '';
        const u = k === 'u' ? urlaub(y) : null,
          S = k === 'g' ? stand() : null;
        return `<div class="gr ab"><div class="gl"><b>${AB[k]}</b><small>${k === 'u' ? (u.da ? kom(u.frei) + ' Tage frei' : zahl(L.length, 'Eintrag', 'Einträge')) : S ? 'Konto ' + uh(S.saldo) : zahl(L.length, 'Eintrag', 'Einträge')}</small></div><div class="gt">${L.map(p => balkenAb(p, A, B, dw)).join('')}</div></div>`;
      })
      .join(
        ''
      )}${R.map(zeile).join('')}<div class="gr neu"><div class="gl"><button id="plN2" class="ghost sm">＋ Eintragen</button></div><div class="gt" data-neu="1">${R.length ? '' : '<em>Noch nichts geplant. Ziehe hier über die Tage oder tippe auf „Einsatz eintragen“.</em>'}</div></div></div></div>`;
    box._dw = dw;
    box._A = A;
    if (pos == null) {
      const t = y === +h.slice(0, 4) ? tn(h) - A : R.length ? Math.max(0, tn(R[0].von) - A) : 0;
      pos = Math.max(0, t - (zoom === 'q' ? 12 : 4));
      const z = R.findIndex(r => r.bis >= nt(A + Math.round(pos)));
      oben = zoom === 'j' ? 0 : z <= 0 && R.length < 6 ? 0 : Math.max(0, (z < 0 ? R.length : z) * 62);
    }
    box.scrollLeft = pos * dw;
    box.scrollTop = oben;
  }
  function monatsbild(J) {
    const max = Math.max(8, ...J.mon.map(m => m.ist.t + m.soll.t)),
      b = (n, c) => (n ? `<i class="${c}" style="height:${(n / max) * 100}%"></i>` : '');
    return `<div class="mb12" role="img" aria-label="Einsatztage je Monat, Inland, Ausland und geplant">${J.mon.map(m => `<div title="${m.n}: ${m.ist.in} Inland, ${m.ist.out} Ausland, ${m.soll.t} geplant"><em>${m.ist.t + m.soll.t || ''}</em><span>${b(m.soll.t, 'pp')}${b(m.ist.open, 'po')}${b(m.ist.out, 'pa')}${b(m.ist.in, 'pi')}</span><small>${m.n.slice(0, 3)}</small></div>`).join('')}</div><p class="gleg"><i class="pi"></i>Inland <i class="pa"></i>Ausland <i class="pp"></i>geplant${J.ist.open ? ' <i class="po"></i>Land fehlt' : ''}</p>`;
  }
  function render() {
    if (!H || !H.W() || document.body.dataset.view !== 'plan') return;
    const y = jahrV,
      J = jahr(y),
      s = J.ist,
      p = J.soll;
    $('plY').textContent = y;
    for (const b of $('plZ').children) b.setAttribute('aria-pressed', b.dataset.z === zoom);
    gantt();
    {
      // Am Handy zuerst die Liste, die Balken sind dort schmal
      const L = naechste();
      $('plL').innerHTML = `<h2>Nächste Termine</h2>${L.length ? `<ul class="ve klk">${L.map(p => `<li><button data-pi="${esc(p.id)}"><span><b>${esc(p.n)}</b><small>${esc(kz(p.v))} bis ${esc(kz(p.b))}${tn(p.v) > tn(heute()) ? ', in ' + tage(tn(p.v) - tn(heute())).replace('Tage', 'Tagen') : ', läuft'}</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></li>`).join('')}</ul>` : '<p class="mut">Noch nichts geplant. Trage deinen nächsten Einsatz ein.</p>'}`;
      $('plL').onclick = e => {
        const b = e.target.closest('[data-pi]');
        const p = b && plan().find(x => x.id === b.dataset.pi);
        if (p) form(p);
      };
    }
    if (H.bereit) H.bereit();
    renderKonto();
    const K = [
      ['Einsatztage', s.t, p.t],
      ['Reisetage', s.r, p.r],
      ['Inland', s.in, p.in],
      ['Ausland', s.out, p.out],
      ['Samstage', s.sa, p.sa],
      ['Sonntage', s.so, p.so],
      ['Feiertage', s.ft, p.ft]
    ];
    $('plJ').innerHTML =
      `<div class="mh"><h2>Das Jahr ${y}</h2><span class="mut">01.01.${y} bis 31.12.${y}</span></div><dl class="kz7">${K.map(([n, a, b]) => `<div><dt>${n}</dt><dd>${a}<small>${b ? '+ ' + b + ' geplant' : '\u00a0'}</small></dd></div>`).join('')}</dl><div class="jz"><div>${monatsbild(J)}</div><div class="jt">${saetze(
        J
      )
        .map(t => `<p>${esc(t)}</p>`)
        .join(
          ''
        )}</div></div><button class="pri" id="plX">Jahresdatei ${y} speichern (Excel)</button><p class="mut" style="margin:8px 0 0">Mit Beschreibung, Monaten, allen Tagen vom 01.01. bis 31.12., Einsätzen und Balkenplan. Die Zeiten bleiben auch erhalten, wenn du einen Auftrag löschst und dabei die gestempelten Stunden nicht mitlöschst.</p><div class="msg" id="plM" role="status"></div>`;
    $('plX').onclick = async () => {
      const m = $('plM');
      m.textContent = 'Datei wird erstellt …';
      try {
        const b = await datei(y);
        H.download('Jahresübersicht ' + y + '.xlsx', b);
        m.textContent = '';
      } catch (x) {
        m.textContent = 'Fehler: ' + fehlerText(x);
      }
    };
  }
  // Kurze Vorschau für „Heute“: die nächsten drei Einsätze
  function naechste() {
    const h = heute();
    return plan()
      .filter(p => p.b >= h)
      .sort((a, b) => (a.v < b.v ? -1 : 1))
      .slice(0, 3);
  }
  function mini() {
    const L = naechste(),
      h = heute(),
      a = tn(h),
      b = a + 20,
      w = 100 / 21;
    return `<div class="mh"><b>Nächste Termine</b><button class="ghost sm" data-pl="1">Planung</button></div>${
      L.length
        ? `<div class="nem"><div class="nemd">${range(h, nt(b))
            .map(
              k =>
                `<span class="${wd(k) === 0 || ZT.holiday(k) ? 'so' : wd(k) === 6 ? 'sa' : ''}${k === h ? ' hh' : ''}">${WD[wd(k)][0]}<br>${+k.slice(8)}</span>`
            )
            .join('')}</div>${L.map(p => {
            const v = Math.max(a, tn(p.v)),
              e = Math.min(b, tn(p.b)),
              in3 = tn(p.v) - a;
            return `<button data-pi="${esc(p.id)}" class="${p.k || ''}"><span><b>${esc(p.n)}</b><small>${kz(p.v)} bis ${kz(p.b)}${in3 > 0 ? ', in ' + tage(in3).replace('Tage', 'Tagen') : ', läuft'}</small></span><i>${v <= b ? `<u style="left:${(v - a) * w}%;width:${Math.max(1, e - v + 1) * w}%"></u>` : ''}</i></button>`;
          }).join('')}</div>`
        : '<p class="mut" style="margin:6px 0 0">Noch nichts geplant. Trage deine kommenden Einsätze unter „Planung“ ein.</p>'
    }`;
  }

  // ---------- Eintragen und ändern ----------
  function form(p, v, b, art) {
    if ((p && p.k) || art) return formAb(p, v, b, p ? p.k : art);
    const neu = !p;
    p = p || {
      id: 'p' + Date.now().toString(36) + IMSKrypto.kennung(4),
      v: v || heute(),
      b: b || v || heute(),
      n: '',
      o: '',
      anl: '',
      prj: '',
      auf: '',
      art: 'Service',
      in: true,
      land: '',
      an: true,
      ab: true,
      t: ''
    };
    let hand = !neu;
    const PK = {
      g: ['Laptop und Netzteil', 'Dosimeter', 'Schutzausrüstung', 'Arbeitsnachweis und Einsatzunterlagen'],
      IBN: ['Blechsatz für den ganzen Messbereich', 'Werkzeug', 'Kalibrierzertifikate'],
      Wartung: ['Blechsatz', 'Verschleißteile', 'Reinigungsmittel für die Fenster', 'Werkzeug'],
      Service: ['Blechsatz', 'Ersatzteile', 'Werkzeug', 'Multimeter']
    };
    let pk = (p.pk || []).map(x => ({ ...x }));
    const kun = [...new Set([...ZT.alle().map(firma), ...eins().map(q => q.n)])].filter(Boolean).slice(0, 60);
    const speichern = () => {
      const m = $('pfM'),
        V = $('pfV').value,
        B = $('pfB').value,
        n = $('pfN').value.trim();
      if (!n) {
        m.textContent = 'Bitte den Kunden oder Einsatz eintragen.';
        $('pfN').focus();
        return;
      }
      if ($('fuIn').querySelector('.dtx.bad') || !/^\d{4}-\d\d-\d\d$/.test(V) || !/^\d{4}-\d\d-\d\d$/.test(B)) {
        m.textContent = 'Bitte Beginn und Ende eintragen, zum Beispiel 01.01.2027.';
        return;
      }
      if (B < V) {
        m.textContent = 'Das Ende liegt vor dem Beginn.';
        return;
      }
      if (tn(B) - tn(V) > 366) {
        m.textContent = 'Ein Einsatz kann höchstens ein Jahr lang sein.';
        return;
      }
      Object.assign(p, {
        v: V,
        b: B,
        n,
        o: $('pfO').value.trim(),
        anl: $('pfA').value.trim(),
        prj: $('pfP').value.trim(),
        auf: $('pfG').value.trim(),
        art: $('pfK').value,
        in: $('pfI').getAttribute('aria-pressed') === 'true',
        an: $('pfAn').checked,
        ab: $('pfAb').checked,
        t: $('pfT').value.trim()
      });
      if (pk.length) p.pk = pk;
      else delete p.pk;
      p.land = p.in ? 'Deutschland' : $('pfL').value.trim() || 'Ausland';
      if (neu) plan().push(p);
      delete p.vx;
      delete p.vs;
      H.saveW();
      H.closeFull();
      jahrV = +p.v.slice(0, 4);
      pos = Math.max(0, tn(p.v) - tn(jahrV + '-01-01') - 4);
      fertig();
    };
    H.full(
      neu ? 'Einsatz eintragen' : 'Einsatz ändern',
      `<div class="pf">${neu ? wahl('') : ''}<label for="pfN">Kunde oder Einsatz</label><input id="pfN" list="pfK2" autocomplete="off" value="${esc(p.n)}"><datalist id="pfK2">${kun.map(x => `<option value="${esc(x)}">`).join('')}</datalist><div id="pfF"></div><label>Was wird gemacht?</label><div class="seg pfk" role="group" aria-label="Art des Einsatzes">${['IBN', 'Service', 'Wartung'].map(a => `<button data-art="${a}" aria-pressed="${a === p.art}">${a}</button>`).join('')}<button data-art="" aria-pressed="${!['IBN', 'Service', 'Wartung'].includes(p.art)}">Anderes</button></div>
  <div class="g2"><div><label for="pfV">Beginn</label><input id="pfV" type="date" value="${p.v}"></div><div><label for="pfB">Ende</label><input id="pfB" type="date" value="${p.b}"></div></div>
  <label class="chk"><input type="checkbox" id="pfAn"${p.an ? ' checked' : ''}><span>Erster Tag ist Anreise</span></label><label class="chk"><input type="checkbox" id="pfAb"${p.ab ? ' checked' : ''}><span>Letzter Tag ist Abreise</span></label>
  <div class="g2"><div><label for="pfO">Ort</label><input id="pfO" autocomplete="off" value="${esc(p.o)}"></div><div><label for="pfA">Anlagennummer</label><input id="pfA" autocomplete="off" value="${esc(p.anl)}"></div></div><div class="g2"><div><label for="pfP">Projektnummer</label><input id="pfP" autocomplete="off" value="${esc(p.prj || '')}"></div><div><label for="pfG">Auftragsnummer (IMS-Order)</label><input id="pfG" autocomplete="off" value="${esc(p.auf || '')}"></div></div>
  <div class="g2"><div><label>Wo ist der Einsatz?</label><div class="yn" style="margin:0"><button id="pfI" aria-pressed="${!!p.in}">Inland</button><button id="pfX" aria-pressed="${!p.in}">Ausland</button></div></div><div id="pfLw"${p.in ? ' hidden' : ''}><label for="pfL">Land</label><input id="pfL" autocomplete="off" value="${esc(p.in || p.land === 'Ausland' ? '' : p.land)}"></div></div>
  <div id="pfKw"${['IBN', 'Service', 'Wartung'].includes(p.art) ? ' hidden' : ''}><label for="pfK">Art</label><select id="pfK">${ARTEN.map(a => `<option${a === p.art ? ' selected' : ''}>${a}</option>`).join('')}</select></div><label for="pfT">Notiz</label><textarea id="pfT" rows="2">${esc(p.t)}</textarea><p class="mut" id="pfS"></p><details class="pack" id="pfQ"${pk.length ? ' open' : ''}><summary>Packliste<span id="pfQn"></span></summary><ul id="pfQl"></ul><div class="hinz"><input id="pfQi" placeholder="Was kommt mit?" autocomplete="off" aria-label="Neuer Eintrag für die Packliste"><button id="pfQa">Hinzufügen</button></div><button class="ghost sm" id="pfQv" style="margin-top:8px">Vorschlag für diese Art übernehmen</button></details><div class="msg" id="pfM" role="alert"></div></div>`,
      [
        ...(neu
          ? []
          : [
              [
                'Löschen',
                'ghost',
                async () => {
                  const q = await H.ask(
                    'Einsatz löschen?',
                    `<p><b>${esc(p.n)}</b>, ${de(p.v)} bis ${de(p.b)}. Gestempelte Zeiten bleiben erhalten.</p>`,
                    [
                      ['nein', 'Behalten', 'pri'],
                      ['ja', 'Löschen']
                    ]
                  );
                  if (q !== 'ja') return;
                  const W = H.W();
                  W.plan = plan().filter(x => x !== p);
                  H.saveW();
                  H.closeFull();
                  fertig();
                  H.widerruf('Einsatz gelöscht', () => {
                    H.W().plan = [...plan(), p];
                    H.saveW();
                    fertig();
                  });
                }
              ]
            ]),
        ['Speichern', 'pri', speichern]
      ]
    );
    const pkZ = () => {
        $('pfQn').textContent = pk.length ? `: ${pk.filter(x => x.ok).length} von ${pk.length} eingepackt` : '';
        $('pfQl').innerHTML = pk
          .map(
            (x, i) =>
              `<li><label class="chk"><input type="checkbox" data-pk="${i}"${x.ok ? ' checked' : ''}><span>${esc(x.t)}</span></label><button class="x" data-pw="${i}" aria-label="${esc(x.t)} entfernen">✕</button></li>`
          )
          .join('');
      },
      pkN = () => {
        const v = $('pfQi').value.trim();
        if (v && !pk.some(x => x.t === v)) pk.push({ t: v });
        $('pfQi').value = '';
        pkZ();
        $('pfQi').focus();
      };
    pkZ();
    $('pfQa').onclick = pkN;
    $('pfQi').onkeydown = e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        pkN();
      }
    };
    $('pfQl').onchange = e => {
      pk[e.target.dataset.pk].ok = e.target.checked ? 1 : 0;
      pkZ();
    };
    $('pfQl').onclick = e => {
      const b = e.target.closest('[data-pw]');
      if (b) {
        pk.splice(+b.dataset.pw, 1);
        pkZ();
      }
    };
    $('pfQv').onclick = () => {
      for (const t of [...PK.g, ...(PK[$('pfK').value] || PK.Service)]) if (!pk.some(x => x.t === t)) pk.push({ t });
      pkZ();
    };
    const land = i => {
      $('pfI').setAttribute('aria-pressed', i);
      $('pfX').setAttribute('aria-pressed', !i);
      $('pfLw').hidden = i;
    };
    $('pfI').onclick = () => {
      hand = true;
      land(true);
    };
    $('pfX').onclick = () => {
      hand = true;
      land(false);
      $('pfL').focus();
    };
    const info = () => {
      const V = $('pfV').value,
        B = $('pfB').value,
        s = $('pfS');
      if (!V || !B || B < V) {
        s.textContent = '';
        return;
      }
      const L = range(V, B),
        k = konflikt({ id: p.id, v: V, b: B }),
        f = L.map(x => [x, ZT.holiday(x)]).filter(x => x[1]);
      s.textContent = `${tage(L.length)}, ${zahl(L.filter(x => wd(x) === 6).length, 'Samstag', 'Samstage')}, ${zahl(L.filter(x => wd(x) === 0).length, 'Sonntag', 'Sonntage')}, ${f.length ? f.map(x => kz(x[0]) + ' ' + x[1]).join(', ') : 'kein Feiertag'}.${k.length ? ' Achtung, überschneidet sich mit ' + k.map(q => q.n).join(', ') + '.' : ''}`;
    };
    $('pfO').oninput = () => {
      if (hand) return;
      const c = ZT.cityLand($('pfO').value);
      if (c) {
        land(c === 'Deutschland');
        $('pfL').value = c === 'Deutschland' ? '' : c;
      }
    };
    $('fuIn').onchange = e => {
      if (e.target.id === 'pfV' && $('pfV').value && $('pfB').value < $('pfV').value) $('pfB').value = $('pfV').value;
      info();
    };
    info();
    // Schon einmal dort gewesen? Vorschläge aus dem Archiv
    let ft = 0;
    const alt = () => {
      const b = $('pfF');
      if (!b) return;
      const n = $('pfN').value.trim(),
        q = { id: p.id, n, anl: $('pfA').value, prj: $('pfP').value, v: $('pfV').value, art: $('pfK').value },
        f = n.length > 2 && H.frueher(q);
      if (!f) {
        b.innerHTML = '';
        return;
      }
      const da = new Set(),
        V = f.L.filter(x => {
          const k = x.anl + '|' + x.prj;
          return (x.anl || x.prj) && !da.has(k) && da.add(k);
        });
      b.innerHTML =
        f.art === 'anlage'
          ? `<div class="pfi ok"><b>An dieser Anlage warst du schon</b><span>${esc(f.L[0].t)}</span><span class="row"><button data-ar="${esc(f.L[0].key)}">Alte Unterlagen</button>${!neu && f.q && H.vbar(p) ? '<button data-vb="1">Dokument jetzt vorbereiten</button>' : ''}</span>${f.q ? '' : '<span>Es ist kein Bericht und keine Checkliste davon in der App.</span>'}</div>`
          : `<div class="pfi"><b>Bei diesem Kunden warst du schon</b>${V.length ? `<span>Welche Anlage ist es diesmal?</span><span class="row">${V.map((x, i) => `<button data-an="${i}">Anlage ${esc(x.anl || x.prj)}<small>${esc(x.t)}</small></button>`).join('')}</span>` : `<span>${esc(f.L[0].t)}</span>`}</div>`;
      b.onclick = e => {
        const t = e.target.closest('button');
        if (!t) return;
        if (t.dataset.ar) {
          H.closeFull();
          return H.archiv(t.dataset.ar);
        }
        if (t.dataset.vb) return H.vorb(p.id);
        const x = V[+t.dataset.an];
        $('pfA').value = x.anl;
        $('pfP').value = x.prj;
        if (x.o && !$('pfO').value) $('pfO').value = x.o;
        if ($('pfO').value) $('pfO').oninput();
        alt();
      };
    };
    for (const i of ['pfN', 'pfA', 'pfP'])
      $(i).addEventListener('input', () => {
        clearTimeout(ft);
        ft = setTimeout(alt, 250);
      });
    alt();
    $('fuIn').querySelector('.pfk').onclick = e => {
      const b = e.target.closest('[data-art]');
      if (!b) return;
      for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b);
      $('pfK').value = b.dataset.art || 'Bereitschaft';
      $('pfKw').hidden = !!b.dataset.art;
      alt();
    };
    wahlKlick();
    if (neu && H.LAP.matches) $('pfN').focus();
  }
  const wahl = k =>
      `<div class="seg pfw" role="group" aria-label="Was eintragen?">${[
        ['', 'Einsatz'],
        ['u', 'Urlaub'],
        ['g', 'Gleitzeit']
      ]
        .map(([v, n]) => `<button data-k="${v}" class="w${v}" aria-pressed="${v === k}">${n}</button>`)
        .join('')}</div>`,
    wahlKlick = () => {
      const w = $('fuIn').querySelector('.pfw');
      if (w)
        w.onclick = e => {
          const b = e.target.closest('[data-k]');
          if (b && b.getAttribute('aria-pressed') !== 'true')
            form(null, $('pfV').value || undefined, $('pfB').value || undefined, b.dataset.k);
        };
    };
  function formAb(p, v, b, k) {
    const neu = !p;
    p = p || {
      id: 'p' + Date.now().toString(36) + IMSKrypto.kennung(4),
      k,
      n: AB[k],
      v: v || heute(),
      b: b || v || heute(),
      t: '',
      halb: false
    };
    const akt = () => ({
        ...p,
        v: $('pfV').value,
        b: $('pfB').value,
        halb: k === 'u' && $('pfH').checked && $('pfV').value === $('pfB').value
      }),
      ok = q => /^\d{4}-\d\d-\d\d$/.test(q.v) && /^\d{4}-\d\d-\d\d$/.test(q.b) && q.b >= q.v;
    H.full(
      AB[k] + (neu ? ' eintragen' : ' ändern'),
      `<div class="pf">${neu ? wahl(k) : ''}<div class="g2"><div><label for="pfV">Erster freier Tag</label><input id="pfV" type="date" value="${p.v}"></div><div><label for="pfB">Letzter freier Tag</label><input id="pfB" type="date" value="${p.b}"></div></div><label class="chk" id="pfHw"><input type="checkbox" id="pfH"${p.halb ? ' checked' : ''}><span>Halber Tag</span></label><label for="pfT">Notiz</label><textarea id="pfT" rows="2">${esc(p.t || '')}</textarea><p id="pfS"></p><div class="msg" id="pfM" role="alert"></div></div>`,
      [
        ...(neu
          ? []
          : [
              [
                'Löschen',
                'ghost',
                async () => {
                  const q = await H.ask(AB[k] + ' löschen?', `<p>${de(p.v)} bis ${de(p.b)}</p>`, [
                    ['nein', 'Behalten', 'pri'],
                    ['ja', 'Löschen']
                  ]);
                  if (q !== 'ja') return;
                  H.W().plan = plan().filter(x => x !== p);
                  H.saveW();
                  H.closeFull();
                  fertig();
                  H.widerruf('Eintrag gelöscht', () => {
                    H.W().plan = [...plan(), p];
                    H.saveW();
                    fertig();
                  });
                }
              ]
            ]),
        [
          'Speichern',
          'pri',
          () => {
            const q = akt(),
              m = $('pfM');
            if ($('fuIn').querySelector('.dtx.bad') || !ok(q)) {
              m.textContent =
                q.b && q.v && q.b < q.v ? 'Das Ende liegt vor dem Beginn.' : 'Bitte beide Tage eintragen, zum Beispiel 01.01.2027.';
              return;
            }
            if (tn(q.b) - tn(q.v) > 366) {
              m.textContent = 'Das ist länger als ein Jahr.';
              return;
            }
            if (!abZahl(q)) {
              m.textContent = 'In diesem Zeitraum liegt kein Arbeitstag.';
              return;
            }
            Object.assign(p, q, { t: $('pfT').value.trim() });
            if (neu) plan().push(p);
            H.saveW();
            H.closeFull();
            jahrV = +p.v.slice(0, 4);
            pos = Math.max(0, tn(p.v) - tn(jahrV + '-01-01') - 4);
            oben = 0;
            fertig();
          }
        ]
      ]
    );
    const info = () => {
      const q = akt(),
        s = $('pfS');
      $('pfHw').hidden = k !== 'u' || q.v !== q.b;
      if (!ok(q)) {
        s.textContent = '';
        return;
      }
      const n = abZahl(q),
        x = konflikt(q),
        frei = range(q.v, q.b).length - abTage(q).length;
      let t = `${kom(n)} ${n === 1 ? 'Arbeitstag' : 'Arbeitstage'}${frei ? `, ${zahl(frei, 'freier Tag', 'freie Tage')} (Wochenende oder Feiertag) nicht mitgezählt` : ''}. `;
      if (k === 'u') {
        const u = urlaub(+q.v.slice(0, 4)),
          alt = neu ? 0 : abZahl(p);
        t += u.da ? `Danach noch ${kom(u.frei + alt - n)} Tage frei.` : 'Anspruch noch nicht eingetragen.';
      } else {
        const S = stand(),
          alt = neu ? 0 : abTage(p).filter(d => !S || d > S.s.ab).length;
        t +=
          `Das sind ${n * 8} Stunden. ` +
          (S
            ? `Danach ${uh(S.nach + alt * T8 - abTage(q).filter(d => d > S.s.ab).length * T8)} auf dem Konto.`
            : 'Überstunden noch nicht eingetragen.');
      }
      if (x.length) t += ' Achtung, überschneidet sich mit ' + x.map(c => c.n).join(', ') + '.';
      s.textContent = t;
    };
    $('fuIn').onchange = e => {
      if (e.target.id === 'pfV' && $('pfV').value && $('pfB').value < $('pfV').value) $('pfB').value = $('pfV').value;
      info();
    };
    info();
    wahlKlick();
  }
  const fertig = () => {
    render();
    note();
    H.neu();
  };
  function wire() {
    $('plAdd').onclick = () => form();
    $('plK').onclick = kontoKlick;
    $('kontoNote').onclick = e => {
      if (e.target.closest('[data-n]')) zumKonto();
    };
    $('plV').onclick = () => {
      jahrV--;
      pos = null;
      render();
    };
    $('plW').onclick = () => {
      jahrV++;
      pos = null;
      render();
    };
    $('plT').onclick = () => {
      jahrV = +heute().slice(0, 4);
      pos = null;
      render();
    };
    $('plZ').onclick = e => {
      const b = e.target.closest('[data-z]');
      if (!b || b.dataset.z === zoom) return;
      const g = $('plG');
      pos = g._dw ? g.scrollLeft / g._dw : null;
      if (zoom === 'j') pos = null;
      zoom = b.dataset.z;
      render();
    };
    const g = $('plG');
    let z = null,
      lief = false,
      rt = 0;
    g.onscroll = () => {
      if (g._dw) {
        pos = g.scrollLeft / g._dw;
        oben = g.scrollTop;
      }
    };
    const tag = e => {
      const r = g.querySelector('.gt').getBoundingClientRect();
      return Math.max(0, Math.floor((e.clientX - r.left) / g._dw));
    };
    g.onclick = e => {
      if (lief) {
        lief = false;
        return;
      }
      if (e.target.closest('#plN2')) return form();
      const b = e.target.closest('[data-r]');
      if (b) {
        const [a, id] = [b.dataset.r[0], b.dataset.r.slice(2)];
        if (a === 'p') form(plan().find(p => p.id === id));
        else if (ZT.ein(id)) {
          ZT.setAct(id);
          H.view('time');
        } else
          H.ask(
            'Früherer Einsatz',
            '<p>Der Arbeitsnachweis ist schon gelöscht. Die Tage bleiben für die Übersicht erhalten und sind unter „Zeiten“, „Monat“ änderbar.</p>',
            [['ok', 'Schließen', 'pri']]
          );
        return;
      }
      if (e.target.closest('[data-neu]') && zoom !== 'j') {
        const k = nt(g._A + tag(e));
        form(null, k, k);
      }
    };
    // Mit der Maus: Balken verschieben, am Ende länger ziehen, oder in der leeren Zeile einen Zeitraum aufziehen
    g.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button || zoom === 'j') return;
      const b = e.target.closest('.gbar.pl'),
        n = e.target.closest('[data-neu]');
      if (!b && !n) return;
      e.preventDefault();
      const t = tag(e);
      if (b) {
        const p = plan().find(q => q.id === b.dataset.r.slice(2));
        if (p) z = { b, p, t, x: e.clientX, m: e.target.closest('.gz') ? 'lang' : 'schieb', w: b.offsetWidth, l: b.offsetLeft, d: 0 };
      } else {
        const el = document.createElement('div');
        el.className = 'gneu';
        n.append(el);
        z = { n, el, t, x: e.clientX, m: 'neu', d: 0 };
      }
    });
    addEventListener('pointermove', e => {
      if (!z) return;
      const d = Math.round((e.clientX - z.x) / g._dw);
      if (Math.abs(e.clientX - z.x) > 4) lief = true;
      if (!lief) return;
      z.d = d;
      if (z.m === 'schieb') z.b.style.left = z.l + d * g._dw + 'px';
      else if (z.m === 'lang') {
        z.d = Math.max(d, tn(z.p.v) - tn(z.p.b));
        z.b.style.width = z.w + z.d * g._dw + 'px';
      } else {
        const a = Math.min(z.t, z.t + d),
          n = Math.abs(d) + 1;
        z.el.style.cssText = `left:${a * g._dw}px;width:${n * g._dw}px`;
        z.el.textContent = tage(n);
      }
    });
    addEventListener('pointerup', () => {
      if (!z) return;
      const q = z;
      z = null;
      setTimeout(() => (lief = false), 50);
      if (!lief) {
        if (q.el) q.el.remove();
        return;
      }
      if (q.m === 'neu') {
        const a = Math.min(q.t, q.t + q.d);
        q.el.remove();
        form(null, nt(g._A + a), nt(g._A + a + Math.abs(q.d)));
        return;
      }
      if (!q.d) return render();
      if (q.m === 'schieb') q.p.v = nt(tn(q.p.v) + q.d);
      q.p.b = nt(tn(q.p.b) + q.d);
      H.saveW();
      fertig();
      const k = konflikt(q.p);
      $('plH').textContent =
        `${q.p.n}: jetzt ${de(q.p.v)} bis ${de(q.p.b)}.${k.length ? ' Überschneidet sich mit ' + k.map(x => x.n).join(', ') + '.' : ''}`;
    });
    addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => H.W() && document.body.dataset.view === 'plan' && gantt(), 200);
    });
  }

  // ---------- Jahresdatei (Excel) ----------
  const XS = (() => {
    const F = [
        '',
        '<b/>',
        '<b/><color rgb="FFFFFFFF"/>',
        '<b/><color rgb="FF00599A"/>',
        '<color rgb="FF5B6B78"/>',
        '<b/><color rgb="FFB9301A"/>'
      ].map(
        (f, i) =>
          `<font>${f.replace(/<color.*/, '')}<sz val="${i === 3 ? 16 : 10}"/>${(/<color.*/.exec(f) || [''])[0]}<name val="Arial"/></font>`
      ),
      C = ['FF00599A', 'FFE8EDF2', 'FFFCE4C4', 'FF2E8B62', 'FFA9D8C2', 'FF2F86C8', 'FFB5D8F3'],
      // [Schrift, Füllung, Format, Ausrichtung]
      X = {
        n: [0, 0, 0, 't'],
        mi: [0, 0, 0, 'c'],
        zm: [0, 0, 2, 'c'],
        bm: [1, 0, 0, 'c'],
        hm: [2, 1, 0, 'c'],
        h: [2, 1, 0, 'm'],
        hr: [2, 1, 0, 'R'],
        lr: [0, 0, 0, 'R'],
        titel: [3, 0, 0, ''],
        b: [1, 0, 0, 't'],
        d: [0, 0, 14, 'l'],
        dm: [0, 0, 14, 'c'],
        z: [0, 0, 2, ''],
        w: [0, 0, 0, 'w'],
        we: [0, 2, 0, ''],
        wed: [0, 2, 14, 'l'],
        wez: [0, 2, 2, ''],
        ft: [0, 3, 0, ''],
        ftd: [0, 3, 14, 'l'],
        ftz: [0, 3, 2, ''],
        v: [1, 0, 0, 'v'],
        vw: [1, 2, 0, 'v'],
        vf: [1, 3, 0, 'v'],
        iw: [2, 4, 0, 'c'],
        ir: [1, 5, 0, 'c'],
        sw: [2, 6, 0, 'c'],
        sr: [1, 7, 0, 'c'],
        gr: [4, 0, 0, 'w'],
        rot: [5, 0, 0, 't'],
        l: [0, 0, 0, 'l'],
        m2: [0, 0, 2, 'R'],
        m3: [0, 0, 165, 'R'],
        m4: [0, 0, 166, 'R'],
        m6: [0, 0, 167, 'R'],
        m8: [0, 0, 168, 'R'],
        r2: [5, 0, 2, 'R'],
        r3: [5, 0, 165, 'R']
      };
    const A = {
        R: '<alignment horizontal="right" vertical="top" indent="1"/>',
        t: '<alignment vertical="top"/>',
        m: '<alignment vertical="center"/>',
        l: '<alignment horizontal="left"/>',
        w: '<alignment vertical="top" wrapText="1"/>',
        v: '<alignment horizontal="center" vertical="bottom" textRotation="90"/>',
        c: '<alignment horizontal="center"/>'
      },
      id = {};
    const xfs = Object.entries(X).map(([k, [f, g, n, a]], i) => {
      id[k] = i;
      return `<xf numFmtId="${n === 14 ? 164 : n}" fontId="${f}" fillId="${g ? g + 1 : 0}" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1"${a ? ` applyAlignment="1">${A[a]}</xf>` : '/>'}`;
    });
    return {
      id,
      css: `<numFmts count="5"><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy"/><numFmt numFmtId="165" formatCode="0.000"/><numFmt numFmtId="166" formatCode="0.0000"/><numFmt numFmtId="167" formatCode="0.000000"/><numFmt numFmtId="168" formatCode="0.00000000"/></numFmts><fonts count="${F.length}">${F.join('')}</fonts><fills count="${C.length + 2}"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${C.map(c => `<fill><patternFill patternType="solid"><fgColor rgb="${c}"/></patternFill></fill>`).join('')}</fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Standard" xfId="0" builtinId="0"/></cellStyles>`
    };
  })();
  const col = i => {
      let s = '';
      for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
      return s;
    },
    sd = k => tn(k) + 25569,
    c = (v, s) => ({ v, s });
  function blatt({ R, W, fix, filter, H: hh, merge, quer, breit, ch }) {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0">${fix ? `<pane ${fix[0] ? `xSplit="${fix[0]}" ` : ''}ySplit="${fix[1]}" topLeftCell="${col(fix[0])}${fix[1] + 1}" activePane="${fix[0] ? 'bottomRight' : 'bottomLeft'}" state="frozen"/>` : ''}</sheetView></sheetViews><cols>${W.map(([a, b, w]) => `<col min="${a}" max="${b}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${R.map(
      (r, i) =>
        `<row r="${i + 1}"${hh && hh[i] ? ` ht="${hh[i]}" customHeight="1"` : ''}>${r
          .map((x, j) => {
            const o = x && typeof x === 'object',
              v = o ? x.v : x,
              at = `r="${col(j)}${i + 1}" s="${XS.id[(o && x.s) || 'n'] ?? XS.id.n}"`;
            const F = o && x.f ? `<f>${xe(IMSSprache.formel(x.f))}</f>` : '';
            return v === '' || v == null
              ? o
                ? `<c ${at}/>`
                : ''
              : typeof v === 'number'
                ? `<c ${at}>${F}<v>${v}</v></c>`
                : F
                  ? `<c ${at} t="str">${F}<v>${xe(TX(v))}</v></c>`
                  : `<c ${at} t="inlineStr"><is><t xml:space="preserve">${xe(TX(v))}</t></is></c>`;
          })
          .join('')}</row>`
    ).join(
      ''
    )}</sheetData>${filter ? `<autoFilter ref="${filter}"/>` : ''}${merge && merge.length ? `<mergeCells count="${merge.length}">${merge.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${quer ? 'landscape' : 'portrait'}" fitToWidth="${breit || 1}" fitToHeight="0"/>${ch && ch.length ? '<drawing r:id="rId1"/>' : ''}</worksheet>`;
  }
  // Blatt „Urlaub und Überstunden“
  function R6(y) {
    const u = urlaub(y),
      S = stand(),
      hd = L => L.map((x, i) => c(x, i ? 'hm' : 'h')),
      q = m => c(+(m / 60).toFixed(2), 'zm'),
      mi = v => c(v, 'mi'),
      R = [
        [c('Urlaub und Überstunden ' + y, 'titel')],
        [],
        hd(['Urlaub', 'Anspruch', 'Resttage Vorjahr', 'Genommen', 'Geplant', 'Noch frei']),
        [String(y), mi(u.a), mi(u.r), mi(u.gen), mi(u.gep), mi(u.frei)],
        [],
        hd(['Eintrag', 'Beginn', 'Ende', 'Arbeitstage', 'Stunden', 'Status'])
      ];
    for (const p of plan()
      .filter(p => p.k && p.v <= y + '-12-31' && p.b >= y + '-01-01')
      .sort((a, b) => (a.v < b.v ? -1 : 1)))
      R.push([
        AB[p.k],
        c(sd(p.v), 'dm'),
        c(sd(p.b), 'dm'),
        mi(abZahl(p)),
        p.k === 'g' ? mi(-8 * abZahl(p)) : '',
        mi(p.b <= heute() ? 'genommen' : p.v > heute() ? 'geplant' : 'läuft')
      ]);
    if (S) {
      R.push(
        [],
        hd([
          'Überstundenkonto',
          'Anfang (h)',
          'Samstage',
          'plus (h)',
          'Gleittage',
          'minus (h)',
          'In der Arbeit eintragen (h)',
          'Konto (h)',
          'Fest eingetragen',
          'Sonntage und Feiertage'
        ])
      );
      for (const m of S.M.filter(m => +m.ym.slice(0, 4) === y && (m.was || m.b || m.ym === heute().slice(0, 7))))
        R.push([
          ymN(m.ym),
          q(m.vor),
          mi(m.sa.length),
          q(m.plus),
          mi(m.g.length),
          q(-m.minus),
          q(m.b ? m.b.net : m.net),
          q(m.nach),
          m.b ? c(sd(m.b.at), 'dm') : mi('offen'),
          m.sf.map(x => `${kz(x.k)} ${x.n} ${x.az ? uh(x.az) : 'nur Reise ' + uh(x.rz)}`).join(', ')
        ]);
    }
    return R;
  }
  async function datei(y) {
    const J = jahr(y),
      s = J.ist,
      p = J.soll,
      q = m => +(m / 60).toFixed(2),
      hd = L => L.map(x => c(x, 'h')),
      ich = H.name(),
      T = saetze(J),
      merge = [],
      R1 = [[c('Jahresübersicht ' + y, 'titel')], [c(`${ich ? ich + ', ' : ''}01.01.${y} bis 31.12.${y}, Stand ${de(heute())}`, 'gr')], []],
      h1_ = [24];
    merge.push('A2:D2');
    for (const t of T) {
      R1.push([c(t, 'w')]);
      merge.push(`A${R1.length}:D${R1.length}`);
      h1_[R1.length - 1] = 14 * Math.ceil(t.length / 92) + 3;
    }
    R1.push([], hd(['Zusammenfassung', 'Gestempelt', 'Noch geplant', 'Zusammen']));
    for (const [n, k] of [
      ['Einsatztage', 't'],
      ['Arbeitstage beim Kunden', 'w'],
      ['Reisetage', 'r'],
      ['  davon Anreisetage', 'an'],
      ['  davon Abreisetage', 'ab'],
      ['  davon an Sonn- und Feiertagen', 'rx'],
      ['Tage im Inland', 'in'],
      ['Tage im Ausland', 'out'],
      ...(s.open ? [['Tage ohne Land', 'open']] : []),
      ['Samstage im Einsatz', 'sa'],
      ['Sonntage im Einsatz', 'so'],
      ['Feiertage im Einsatz', 'ft']
    ])
      R1.push([n, s[k], p[k], s[k] + p[k]]);
    R1.push(
      ['Arbeitszeit (Stunden)', c(q(s.az), 'z')],
      ['Reisezeit (Stunden)', c(q(s.rz), 'z')],
      [],
      hd(['Land', 'Tage', 'davon Reisetage', 'Einordnung'])
    );
    const LA = {};
    for (const [S, f] of [
      [s, 1],
      [p, 1]
    ])
      for (const n in S.land) {
        const o = LA[n] || (LA[n] = { t: 0, r: 0, in: S.land[n].in });
        o.t += S.land[n].t * f;
        o.r += S.land[n].r * f;
      }
    for (const [n, o] of Object.entries(LA).sort((a, b) => b[1].t - a[1].t))
      R1.push([n, o.t, o.r, o.in == null ? 'offen' : o.in ? 'Inland' : 'Ausland']);
    R1.push([], hd(['Feiertage ' + y + ' (Nordrhein-Westfalen)', 'Datum', 'Wochentag', 'Im Einsatz']));
    for (const [k, n] of J.kal.ft) R1.push([n, c(sd(k), 'd'), WDL[wd(k)], J.D[k] ? 'ja' : J.P[k] ? 'geplant' : 'nein']);
    const R2 = [
      hd([
        'Monat',
        'Einsatztage',
        'Arbeitstage',
        'Reisetage',
        'Inland',
        'Ausland',
        'Samstage',
        'Sonntage',
        'Feiertage',
        'Arbeitszeit (h)',
        'Reisezeit (h)',
        'Noch geplant'
      ]),
      ...J.mon.map(({ n, ist: m, soll: g }) => [n, m.t, m.w, m.r, m.in, m.out, m.sa, m.so, m.ft, c(q(m.az), 'z'), c(q(m.rz), 'z'), g.t]),
      ['Jahr ' + y, s.t, s.w, s.r, s.in, s.out, s.sa, s.so, s.ft, q(s.az), q(s.rz), p.t].map(v => c(v, 'b'))
    ];
    const R3 = [
      hd([
        'Datum',
        'Wochentag',
        'Status',
        'Einsatz',
        'Land',
        'Inland/Ausland',
        'Art des Tages',
        'Feiertag',
        'Arbeitszeit (h)',
        'Reisezeit (h)',
        'Notiz'
      ])
    ];
    for (const k of range(J.A, J.B)) {
      const o = J.D[k] || J.P[k],
        ab = !o || o.soll ? plan().find(p => p.k && p.v <= k && p.b >= k && werk(k)) : null,
        w = wd(k),
        f = (o && o.f) || ZT.holiday(k) || '',
        S = f ? 'ft' : w === 0 || w === 6 ? 'we' : '',
        x = v => (S ? c(v, S) : v);
      R3.push([
        c(sd(k), S ? S + 'd' : 'd'),
        x(WDL[w]),
        x(
          ab
            ? AB[ab.k] + (k > heute() ? ' geplant' : ab.halb ? ', halber Tag' : '')
            : !o
              ? 'frei'
              : o.soll
                ? k < heute()
                  ? 'geplant, nicht gestempelt'
                  : 'geplant'
                : 'gestempelt'
        ),
        x(o ? [...o.N].join(', ') : ''),
        x(o ? o.land : ''),
        x(!o ? '' : o.w === 1 ? 'Inland' : o.w === 3 ? 'Ausland' : 'offen'),
        x(!o ? '' : o.r ? (o.an && o.ab ? 'An- und Abreise' : o.an ? 'Anreisetag' : o.ab ? 'Abreisetag' : 'Reisetag') : 'Arbeitstag'),
        x(f),
        o && !o.soll ? c(q(o.az), S ? S + 'z' : 'z') : x(''),
        o && !o.soll ? c(q(o.rz), S ? S + 'z' : 'z') : x(''),
        x(o ? o.z.join('; ') : '')
      ]);
    }
    const Z = zeilen(y),
      st = r => {
        const h = heute();
        return r.E.length ? (r.bis < h ? 'erledigt' : 'läuft') : r.bis < h ? 'geplant, nicht gestempelt' : 'geplant';
      },
      R4 = [
        hd([
          'Einsatz',
          'Ort',
          'Land',
          'Inland/Ausland',
          'Anlage',
          'Art',
          'Beginn',
          'Ende',
          'Tage',
          'Reisetage',
          'Samstage',
          'Sonntage',
          'Feiertage',
          'Status',
          'Notiz'
        ])
      ];
    for (const r of Z) {
      const i = infoOf(r),
        t = istTage(r),
        S = r.p ? sollTage(r.p) : {},
        all = Object.keys(Object.keys(t).length && r.bis < heute() ? t : { ...S, ...t });
      R4.push([
        i.n,
        i.o,
        i.land,
        i.in == null ? 'offen' : i.in ? 'Inland' : 'Ausland',
        i.anl,
        i.art,
        c(sd(r.von), 'd'),
        c(sd(r.bis), 'd'),
        all.length,
        all.filter(k => (t[k] || S[k]) === 'r').length,
        all.filter(k => wd(k) === 6).length,
        all.filter(k => wd(k) === 0).length,
        all.filter(k => ZT.holiday(k)).length,
        st(r),
        r.p ? r.p.t : ''
      ]);
    }
    const K = range(J.A, J.B),
      tk = k => (ZT.holiday(k) ? 'f' : wd(k) === 0 || wd(k) === 6 ? 'w' : ''),
      R5 = [
        [c('Balkenplan ' + y, 'titel')],
        [c('Grün: gestempelt. Blau: geplant. Heller: Reisetag. Orange: Feiertag.', 'gr')],
        [c('Einsatz', 'h'), c('Ort', 'h'), ...K.map(k => c(WD[wd(k)] + ' ' + kz(k), 'v' + tk(k)))],
        ...Z.map(r => {
          const i = infoOf(r),
            t = istTage(r),
            S = r.p ? sollTage(r.p) : {};
          return [
            i.n,
            i.o,
            ...K.map(k =>
              t[k]
                ? c(t[k] === 'r' ? 'R' : '', 'i' + t[k])
                : S[k]
                  ? c(S[k] === 'r' ? 'R' : '', 's' + S[k])
                  : tk(k)
                    ? c('', tk(k) === 'f' ? 'ft' : 'we')
                    : ''
            )
          ];
        })
      ];
    // Zahlenspalten in Übersicht und Monaten mittig, damit sie unter ihrer Überschrift stehen
    for (const R of [R1, R2])
      for (const r of R)
        r.forEach((v, j) => {
          if (!j) return;
          if (typeof v === 'number') r[j] = c(v, 'mi');
          else if (v && v.s === 'z') v.s = 'zm';
          else if (v && v.s === 'h') v.s = 'hm';
          else if (v && v.s === 'b') v.s = 'bm';
          else if (typeof v === 'string') r[j] = c(v, 'mi');
          else if (v && v.s === 'd') v.s = 'dm';
        });
    const B = [
      [
        'Beschreibung',
        {
          R: R1,
          W: [
            [1, 1, 40],
            [2, 4, 18]
          ],
          H: h1_,
          merge
        }
      ],
      [
        'Monate',
        {
          R: R2,
          W: [
            [1, 1, 14],
            [2, 12, 14]
          ],
          fix: [0, 1],
          quer: true
        }
      ],
      [
        'Kalender',
        {
          R: R3,
          W: [
            [1, 1, 12],
            [2, 2, 12],
            [3, 3, 14],
            [4, 4, 34],
            [5, 5, 16],
            [6, 6, 15],
            [7, 7, 15],
            [8, 8, 24],
            [9, 10, 14],
            [11, 11, 36]
          ],
          fix: [0, 1],
          filter: 'A1:K' + R3.length,
          quer: true
        }
      ],
      [
        'Einsätze',
        {
          R: R4,
          W: [
            [1, 1, 34],
            [2, 3, 18],
            [4, 6, 14],
            [7, 8, 12],
            [9, 13, 10],
            [14, 14, 16],
            [15, 15, 36]
          ],
          fix: [0, 1],
          filter: 'A1:O' + Math.max(2, R4.length),
          quer: true
        }
      ],
      [
        'Balkenplan',
        {
          R: R5,
          W: [
            [1, 1, 30],
            [2, 2, 18],
            [3, K.length + 2, 3.1]
          ],
          fix: [2, 3],
          H: [24, null, 52],
          quer: true,
          breit: 12
        }
      ],
      [
        'Urlaub und Überstunden',
        {
          R: R6(y),
          W: [
            [1, 1, 26],
            [2, 9, 17],
            [10, 10, 44]
          ],
          quer: true
        }
      ]
    ];
    return mappe(B, `<definedName name="_xlnm.Print_Titles" localSheetId="4">'Balkenplan'!$A:$B,'Balkenplan'!$1:$3</definedName>`);
  }
  // Punktdiagramm mit Linien für Excel. d: {t,xl,x:Bezug,xv:Werte,S:[{n,r,v}]}
  const FD = ['0A65AB', 'D9730D', '0F8A7A', '7A3FB0', 'B0326E', '5B7F00', '3D4A55', 'C3122B', '0099B8', 'A35A00'];
  function diagr(d) {
    const M = 'http://schemas.openxmlformats.org/drawingml/2006/',
      N = L =>
        `<c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${L.length}"/>${L.map((v, i) => (v == null || !isFinite(v) ? '' : `<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>`)).join('')}</c:numCache>`,
      T = (t, z) =>
        `<c:title><c:tx><c:rich><a:bodyPr/><a:p><a:pPr><a:defRPr sz="${z}" b="${z > 1000 ? 1 : 0}"/></a:pPr><a:r><a:rPr lang="de-DE" sz="${z}" b="${z > 1000 ? 1 : 0}"/><a:t>${xe(TX(t))}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>`,
      ax = (i, j, p, t, g) =>
        `<c:valAx><c:axId val="${i}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${p}"/>${g ? '<c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="D5DCE2"/></a:solidFill></a:ln></c:spPr></c:majorGridlines>' : ''}${T(t, 900)}<c:numFmt formatCode="${g ? '0.00' : 'General'}" sourceLinked="0"/><c:majorTickMark val="out"/><c:minorTickMark val="none"/><c:tickLblPos val="low"/><c:crossAx val="${j}"/><c:crosses val="${g ? 'min' : 'autoZero'}"/></c:valAx>`,
      vl = d.xv.length > 60;
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><c:chartSpace xmlns:c="${M}chart" xmlns:a="${M}main"><c:roundedCorners val="0"/><c:chart>${T(d.t, 1200)}<c:autoTitleDeleted val="0"/><c:plotArea><c:layout/><c:scatterChart><c:scatterStyle val="lineMarker"/><c:varyColors val="0"/>${d.S.map(
      (s, i) => {
        const f = FD[i % FD.length];
        return `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:v>${xe(TX(s.n))}</c:v></c:tx><c:spPr><a:ln w="${vl ? 12700 : 22225}"><a:solidFill><a:srgbClr val="${f}"/></a:solidFill></a:ln></c:spPr><c:marker>${vl ? '<c:symbol val="none"/>' : `<c:symbol val="circle"/><c:size val="5"/><c:spPr><a:solidFill><a:srgbClr val="${f}"/></a:solidFill></c:spPr>`}</c:marker><c:xVal><c:numRef><c:f>${xe(IMSSprache.formel(d.x))}</c:f>${N(d.xv)}</c:numRef></c:xVal><c:yVal><c:numRef><c:f>${xe(IMSSprache.formel(s.r))}</c:f>${N(s.v)}</c:numRef></c:yVal><c:smooth val="0"/></c:ser>`;
      }
    ).join(
      ''
    )}<c:axId val="101"/><c:axId val="102"/></c:scatterChart>${ax(101, 102, 'b', d.xl)}${ax(102, 101, 'l', 'Abweichung in %', 1)}</c:plotArea>${d.S.length > 1 ? '<c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend>' : ''}<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>`;
  }
  // Excel-Datei mit mehreren Blättern
  async function mappe(B, dn = '') {
    B = B.map(([n, o]) => [TX(n).slice(0, 31), o]);
    dn = IMSSprache.formel(dn);
    const z = new JSZip(),
      X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      M = 'http://schemas.openxmlformats.org/',
      ct = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    z.file(
      '[Content_Types].xml',
      X +
        `<Types xmlns="${M}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}styles+xml"/>${B.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${ct}worksheet+xml"/>`).join('')}${B.map(([, o], i) => ((o.ch || []).length ? `<Override PartName="/xl/drawings/drawing${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>${o.ch.map((_, j) => `<Override PartName="/xl/charts/chart${i + 1}_${j + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`).join('')}` : '')).join('')}</Types>`
    );
    const RL = L =>
        X +
        `<Relationships xmlns="${M}package/2006/relationships">${L.map(([t, g], i) => `<Relationship Id="rId${i + 1}" Type="${M}officeDocument/2006/relationships/${t}" Target="${g}"/>`).join('')}</Relationships>`,
      dm = M + 'drawingml/2006/';
    B.forEach(([, o], i) => {
      if (!(o.ch || []).length) return;
      z.file(`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, RL([['drawing', `../drawings/drawing${i + 1}.xml`]]));
      z.file(`xl/drawings/_rels/drawing${i + 1}.xml.rels`, RL(o.ch.map((_, j) => ['chart', `../charts/chart${i + 1}_${j + 1}.xml`])));
      z.file(
        `xl/drawings/drawing${i + 1}.xml`,
        X +
          `<xdr:wsDr xmlns:xdr="${dm}spreadsheetDrawing" xmlns:a="${dm}main" xmlns:r="${M}officeDocument/2006/relationships">${o.ch.map((d, j) => `<xdr:twoCellAnchor><xdr:from><xdr:col>${d.at[0]}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${d.at[1]}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${d.at[0] + 9}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${d.at[1] + 22}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${j + 2}" name="Diagramm ${j + 1}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${dm}chart"><c:chart xmlns:c="${dm}chart" r:id="rId${j + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`).join('')}</xdr:wsDr>`
      );
      o.ch.forEach((d, j) => z.file(`xl/charts/chart${i + 1}_${j + 1}.xml`, diagr(d)));
    });
    z.file(
      '_rels/.rels',
      X +
        `<Relationships xmlns="${M}package/2006/relationships"><Relationship Id="rId1" Type="${M}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`
    );
    z.file(
      'xl/workbook.xml',
      X +
        `<workbook xmlns="${M}spreadsheetml/2006/main" xmlns:r="${M}officeDocument/2006/relationships"><sheets>${B.map(([n], i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${dn || B.some(b => b[1].filter) ? '<definedNames>' : ''}${B.map(([n, o], i) => (o.filter ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${n}'!${o.filter.replace(/([A-Z]+)(\d+)/g, '$$$1$$$2')}</definedName>` : '')).join('')}${dn}${dn || B.some(b => b[1].filter) ? '</definedNames>' : ''}<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`
    );
    z.file(
      'xl/_rels/workbook.xml.rels',
      X +
        `<Relationships xmlns="${M}package/2006/relationships">${B.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${M}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId99" Type="${M}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`
    );
    z.file('xl/styles.xml', X + `<styleSheet xmlns="${M}spreadsheetml/2006/main">${XS.css}</styleSheet>`);
    B.forEach(([, o], i) => z.file(`xl/worksheets/sheet${i + 1}.xml`, blatt(o)));
    return z.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: ct + 'sheet' });
  }

  return {
    attach(h) {
      H = h;
      wire();
    },
    render,
    mini,
    note,
    erinnern,
    urlaub,
    stand,
    formNeu: k => form(null, null, null, k),
    form: id => form(id ? plan().find(p => p.id === id) : null),
    liste: () => plan(),
    jahr,
    datei,
    mappe,
    zeig() {
      pos = null;
      jahrV = new Date().getFullYear();
    },
    lock() {
      pos = null;
      for (const i of ['plG', 'plL', 'plB', 'plJ', 'plK', 'kontoNote']) $(i).innerHTML = '';
      $('kontoNote').hidden = true;
      $('plH').textContent = '';
    }
  };
})();
