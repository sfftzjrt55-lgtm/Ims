/* Service Tool – Termine aus Dokumenten: Kalenderdatei (.ics), Liste oder Einsatzplan aus Excel und CSV, Text aus PDF, Word oder E-Mail.
   Liefert nur Vorschläge. In den Plan kommt, was im Fenster bestätigt wurde. Schreibt auch Kalenderdateien. */
window.IMSTermine = (() => {
  'use strict';
  const p2 = n => String(n).padStart(2, '0'),
    tn = k => Math.round(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) / 864e5),
    nt = n => new Date(n * 864e5).toISOString().slice(0, 10),
    MO = ['jan', 'feb', 'mär|mar|mrz', 'apr', 'mai|may', 'jun', 'jul', 'aug', 'sep', 'okt|oct', 'nov', 'dez|dec'],
    MR = '(?:jan|feb|mär|mar|mrz|apr|mai|may|jun|jul|aug|sep|okt|oct|nov|dez|dec)[a-zä]*',
    glatt = t => String(t ?? '').replace(/[\u00a0\t]+/g, ' ').replace(/ {2,}/g, ' ').trim();
  const gueltig = (y, m, d) => {
    const x = new Date(Date.UTC(y, m - 1, d));
    return y > 1999 && y < 2100 && x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? y + '-' + p2(m) + '-' + p2(d) : '';
  };
  // Fehlt das Jahr: das nächste passende, höchstens vier Monate zurück
  const jahrFuer = (m, d, o) => {
    if (o.jahr) return gueltig(o.jahr, m, d);
    const y = +o.heute.slice(0, 4),
      k = gueltig(y, m, d) || gueltig(y + 1, m, d);
    return k && tn(k) < tn(o.heute) - 120 ? gueltig(y + 1, m, d) : k;
  };
  const kw = (w, y) => {
    const v = tn(y + '-01-04'),
      mo = v - ((v + 3) % 7) + (w - 1) * 7;
    return w > 0 && w < 54 ? [nt(mo), nt(mo + 4)] : null;
  };
  const D1 = '(\\d{4})-(\\d{1,2})-(\\d{1,2})',
    D2 = '(\\d{1,2})\\s?[./]\\s?(\\d{1,2})(?:\\s?[./]\\s?(\\d{4}|\\d{2})(?!\\d)|\\.)?',
    D3 = '(\\d{1,2})\\.?\\s(' + MR + ')\\.?(?:\\s(\\d{4}))?',
    RD = new RegExp('(?<![\\d.,/])(?:' + D1 + '(?!-\\d)|' + D2 + '|' + D3 + ')(?![\\d,]\\d)', 'gi');
  // Alle Daten eines Textes: [{k, a, e, j}] mit Stelle im Text. j: Jahr stand dabei
  function daten(t, o) {
    const L = [];
    for (const m of t.matchAll(RD)) {
      let y, mo, d;
      if (m[1]) [y, mo, d] = [+m[1], +m[2], +m[3]];
      else if (m[4]) {
        if (!m[6] && !/\.$/.test(m[0]) && !/\d\s?\.\s?\d{1,2}$/.test(m[0])) continue;
        // „3.5“ ohne Punkt am Ende und ohne führende Null ist eine Zahl, kein Datum
        if (!m[6] && !/\.$/.test(m[0]) && !/^\d\d\.\d\d$/.test(m[0])) continue;
        [d, mo, y] = [+m[4], +m[5], m[6] ? (+m[6] < 100 ? 2000 + +m[6] : +m[6]) : 0];
      } else [d, mo, y] = [+m[7], MO.findIndex(r => new RegExp('^(' + r + ')', 'i').test(m[8])) + 1, m[9] ? +m[9] : 0];
      const k = y ? gueltig(y, mo, d) : jahrFuer(mo, d, o);
      if (k) L.push({ k, a: m.index, e: m.index + m[0].length, j: !!y, mo, d });
    }
    return L;
  }
  const BIS = /^\s*(?:-|–|—|bis(?: zum)?|to|until|till|through)\s*(?:(?:mo|di|mi|do|fr|sa|so|mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s*)?$/i;
  // Zeiträume eines Textes
  function spannen(t, o) {
    const L = [];
    t = String(t || '');
    // „18.-22.01.2027“
    for (const m of t.matchAll(/(?<![\d.])(\d{1,2})\.\s?(?:-|–|bis)\s?(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4}|\d{2})?(?!\d)/g)) {
      const y = m[4] ? (+m[4] < 100 ? 2000 + +m[4] : +m[4]) : 0,
        b = y ? gueltig(y, +m[3], +m[2]) : jahrFuer(+m[3], +m[2], o),
        v = b && gueltig(+b.slice(0, 4), +m[3], +m[1]);
      if (v && b >= v) L.push({ v, b, a: m.index, e: m.index + m[0].length });
    }
    // „18. bis 22. Januar 2027“
    for (const m of t.matchAll(new RegExp('(?<!\\d)(\\d{1,2})\\.?\\s?(?:-|–|bis|to)\\s?(\\d{1,2})\\.?\\s(' + MR + ')(?:\\s(\\d{4}))?', 'gi'))) {
      const mo = MO.findIndex(r => new RegExp('^(' + r + ')', 'i').test(m[3])) + 1,
        b = m[4] ? gueltig(+m[4], mo, +m[2]) : jahrFuer(mo, +m[2], o),
        v = b && gueltig(+b.slice(0, 4), mo, +m[1]);
      if (v && b >= v) L.push({ v, b, a: m.index, e: m.index + m[0].length });
    }
    for (const m of t.matchAll(/\b(?:KW|CW|week|Kalenderwoche)\s?(\d{1,2})(?:\s?[/ ]\s?(20\d\d))?\b/gi)) {
      let y = m[2] ? +m[2] : o.jahr || +o.heute.slice(0, 4),
        q = kw(+m[1], y);
      if (q && !m[2] && !o.jahr && tn(q[1]) < tn(o.heute) - 120) q = kw(+m[1], y + 1);
      if (q) L.push({ v: q[0], b: q[1], a: m.index, e: m.index + m[0].length, kw: true });
    }
    const D = daten(t, o).filter(d => !L.some(x => d.a < x.e && d.e > x.a));
    for (let i = 0; i < D.length; i++) {
      const a = D[i],
        z = D[i + 1];
      if (z && BIS.test(t.slice(a.e, z.a))) {
        // Jahr steht oft nur beim Ende
        let v = !a.j && z.j ? gueltig(+z.k.slice(0, 4), a.mo, a.d) : a.k;
        if (v > z.k) v = gueltig(+z.k.slice(0, 4) - 1, a.mo, a.d);
        if (v && tn(z.k) - tn(v) <= 366) {
          L.push({ v, b: z.k, a: a.a, e: z.e });
          i++;
          continue;
        }
      }
      L.push({ v: a.k, b: a.k, a: a.a, e: a.e, ein: true });
    }
    // Steht ein Zeitraum da, ist die Kalenderwoche daneben nur Zusatz
    return (L.some(x => x.kw) && L.some(x => !x.kw && !x.ein) ? L.filter(x => !x.kw) : L).sort((x, y) => x.a - y.a);
  }
  const ART = [
      ['IBN', /inbetriebnahme|\bibn\b|commission|start-?up/i],
      ['Wartung', /wartung|maintenance|inspektion/i],
      ['Bereitschaft', /bereitschaft|stan[d]-?by|on-?call/i],
      ['Schulung', /schulung|training|seminar|lehrgang/i],
      ['Service', /service|reparatur|störung|repair|entstörung|kalibrier|calibrat/i]
    ],
    art = t => (ART.find(([, r]) => r.test(t)) || ['Service'])[0],
    frei = t => (/\b(urlaub|vacation|annual leave|holiday leave)\b/i.test(t) ? 'u' : /\b(gleitzeit|gleittag|zeitausgleich|überstundenabbau|time off in lieu)\b/i.test(t) ? 'g' : ''),
    // „Wartung Musterwerk GmbH“ -> „Musterwerk GmbH“
    ohneArt = t => glatt(t.replace(/^(?:service ?einsatz|serviceauftrag|service|wartung|inbetriebnahme|ibn|reparatur|maintenance|commissioning|repair|einsatz|termin)\b\s*(?:(?:bei|at|for|für|fuer)\s+(?:der |dem )?)?[:,–-]*\s*/i, '')) || glatt(t),
    nummern = t => {
      const o = {}, g = (r, k) => { const m = r.exec(t); if (m && /\d/.test(m[1])) o[k] = m[1]; };
      g(/(?:anlagen?(?:-?\s?(?:nr|nummer|no))?|system(?: ?no)?|plant(?: ?no)?)\.?\s*:?\s*([A-Z]{0,4}-?\d[\w/-]{2,})/i, 'anl');
      g(/(?:projekt|project)(?:-?\s?(?:nr|nummer|no|number))?\.?\s*:?\s*([A-Z]{0,4}-?\d[\w./-]{2,})/i, 'prj');
      g(/(?:auftrags?|ims-?order|order)(?:-?\s?(?:nr|nummer|no|number))?\.?\s*:?\s*([A-Z]{0,4}-?\d[\w./-]{2,})/i, 'auf');
      return o;
    };
  // Steht die Nummer schon in ihrem Feld, braucht der Kundenname sie nicht mehr
  const ohneNr = x => ['anl', 'prj', 'auf'].reduce((t, k) => (x[k] ? t.replace(new RegExp('[,;|–(-]?\\s*(?:anlagen?|projekt|auftrags?|ims-?order|system|plant|project|order)(?:-?\\s?(?:nr|nummer|no|number))?\\.?\\s*:?\\s*' + x[k].replace(/[^\w]/g, '\\$&') + '\\)?', 'i'), '') : t), glatt(x.n)) || glatt(x.n);
  const mach = x => {
    const n = ohneNr(x).replace(/^[\s,;:|–-]+|[\s,;:|–-]+$/g, ''), al = [x.n, x.art, x.t].join(' '), k = frei(al);
    return { v: x.v, b: x.b, n: k ? n : ohneArt(n), o: glatt(x.o), land: glatt(x.land), anl: glatt(x.anl), prj: glatt(x.prj), auf: glatt(x.auf), art: art(al), t: glatt(x.t).slice(0, 400), wer: glatt(x.wer), ...(k ? { k } : {}), ...(x.uid ? { uid: x.uid } : {}) };
  };

  // ---------- Kalenderdatei ----------
  function ics(t) {
    const L = [], Z = String(t || '').replace(/\r?\n[ \t]/g, '').split(/\r?\n/), un = s => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
    let e = null, serie = 0, tief = 0;
    for (const z of Z) {
      if (/^BEGIN:VEVENT/i.test(z)) { e = {}; tief = 0; continue; }
      if (!e) continue;
      if (/^BEGIN:/i.test(z)) { tief++; continue; }
      if (/^END:VEVENT/i.test(z)) {
        if (e.v && !e.weg) {
          let b = e.b || (e.dauer ? nt(tn(e.v) + e.dauer) : e.v);
          if (e.vd && (e.b || e.dauer)) b = nt(tn(b) - 1);
          else if (!e.vd && e.b0 && b > e.v) b = nt(tn(b) - 1);
          if (b < e.v) b = e.v;
          if (e.rr) serie++;
          L.push(mach({ ...nummern((e.n || '') + '\n' + (e.t || '')), v: e.v, b, n: e.n || 'Termin', o: (e.o || '').split('\n')[0], t: e.t, uid: e.uid }));
        }
        e = null;
        continue;
      }
      if (/^END:/i.test(z)) { tief--; continue; }
      if (tief) continue;
      const m = /^([A-Z-]+)((?:;[^:"]*(?:"[^"]*"[^:"]*)*)*):(.*)$/i.exec(z);
      if (!m) continue;
      const K = m[1].toUpperCase(), W = m[3], d = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?/.exec(W);
      if (K === 'DTSTART' || K === 'DTEND') {
        if (!d) continue;
        let k = d[1] + '-' + d[2] + '-' + d[3], h = d[4], mi = d[5];
        // UTC in die Zeit des Geräts, sonst kippt ein Termin um Mitternacht auf den falschen Tag
        if (d[7]) { const x = new Date(Date.UTC(+d[1], d[2] - 1, +d[3], +h, +mi)); k = x.getFullYear() + '-' + p2(x.getMonth() + 1) + '-' + p2(x.getDate()); h = p2(x.getHours()); mi = p2(x.getMinutes()); }
        if (K === 'DTSTART') { e.v = k; e.vd = !h; } else { e.b = k; e.b0 = h === '00' && mi === '00'; }
      } else if (K === 'DURATION') { const q = /^P(?:(\d+)W)?(?:(\d+)D)?/.exec(W); e.dauer = q ? (+q[1] || 0) * 7 + (+q[2] || 0) : 0; }
      else if (K === 'SUMMARY') e.n = un(W);
      else if (K === 'LOCATION') e.o = un(W);
      else if (K === 'DESCRIPTION') e.t = un(W);
      else if (K === 'UID') e.uid = W;
      else if (K === 'STATUS' && /CANCEL/i.test(W)) e.weg = true;
      else if (K === 'RRULE') e.rr = true;
    }
    return { L, art: 'kalender', hin: serie ? 'Bei wiederkehrenden Terminen steht nur der erste in der Liste.' : '' };
  }

  // ---------- Tabelle: Liste mit Überschriften oder Plan mit Tagen als Spalten ----------
  const SP = [
    ['v', /^(beginn|start|von|anreise|anfang|from|begin|datum von|start ?(datum|date|termin)|beginn ?datum|(plan)?start|date from|geplant von|anfangsdatum|ab)$/],
    ['b', /^(ende|bis|end|to|until|abreise|datum bis|end ?(datum|date|termin)|(plan)?ende|date to|geplant bis|enddatum|fertig)$/],
    ['vb', /^(zeitraum|termin|datum|date|period|dates|wann|einsatzzeitraum|kw|woche|week|kalenderwoche)$/],
    ['n', /^(kunde|kundenname|firma|customer|client|company|auftraggeber|betreiber|endkunde|kunde einsatz|bezeichnung|betreff|einsatz|titel|subject|name des kunden|vorgang)$/],
    ['o', /^(ort|stadt|einsatzort|standort|city|location|place|site|plz ort|wer[k])$/],
    ['land', /^(land|country)$/],
    ['anl', /^(anlage|anlagen ?(nr|nummer)|system( no)?|plant( no)?)$/],
    ['prj', /^(projekt|projekt ?(nr|nummer)|project( (no|number))?)$/],
    ['auf', /^(auftrag|auftrags ?(nr|nummer)|order( (no|number))?|ims order|serviceauftrag)$/],
    ['art', /^(art|tätigkeit|auftragsart|einsatzart|type|kind|was|leistung|typ|activity)$/],
    ['wer', /^(techniker|monteur|mitarbeiter|name|engineer|technician|employee|ressource|resource|person|wer|kapazität|personal)$/],
    ['t', /^(bemerkung(en)?|notiz(en)?|beschreibung|remarks?|notes?|comment|kommentar|info|hinweis|details)$/]
  ];
  const kopfN = s => glatt(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  function dat(s, o) {
    s = glatt(s);
    // Excel speichert Tage als Zahl seit 1900
    const m = /^(\d{5})(?:[.,]\d+)?$/.exec(s);
    if (m && +m[1] > 36500 && +m[1] < 73000) return nt(+m[1] - 25569);
    const L = daten(s, o);
    return L.length ? L[0].k : '';
  }
  function tabelle(R, o) {
    R = (R || []).map(z => [...z].map(c => glatt(c && typeof c === 'object' ? c.t : c)));
    const kopf = R.slice(0, 25).map((z, i) => {
      const S = {};
      z.forEach((c, j) => { const k = (SP.find(([, r]) => r.test(kopfN(c))) || [])[0]; if (k && !(k in S)) S[k] = j; });
      return { i, S, n: Object.keys(S).length };
    }).filter(x => ('v' in x.S || 'vb' in x.S) && ['n', 'o', 'anl', 'prj', 'auf', 't', 'art'].some(k => k in x.S)).sort((a, b) => b.n - a.n || a.i - b.i)[0];
    if (kopf) {
      const L = [], S = kopf.S;
      let ohne = 0;
      for (const z of R.slice(kopf.i + 1)) {
        const g = k => (k in S ? z[S[k]] || '' : '');
        let v = '', b = '';
        if ('v' in S) { v = dat(g('v'), o); b = 'b' in S ? dat(g('b'), o) : ''; }
        if (!v && 'vb' in S) { const n = dat(g('vb'), o), q = /^\d{5}/.test(g('vb')) ? null : spannen(/^\d{1,2}$/.test(g('vb')) ? 'KW ' + g('vb') : g('vb'), o)[0]; if (q) [v, b] = [q.v, q.b]; else if (n) v = n; }
        if (!v) { if (z.some(Boolean)) ohne++; continue; }
        if (!b || b < v) b = v;
        const x = mach({ v, b, n: g('n') || g('o') || g('t') || g('art'), ...Object.fromEntries(['o', 'land', 'anl', 'prj', 'auf', 'art', 't', 'wer'].map(k => [k, g(k)])) });
        if (x.n && tn(b) - tn(v) <= 366) L.push(x);
      }
      if (L.length) return { L, art: 'liste', hin: ohne ? ohne + (ohne === 1 ? ' Zeile ohne Datum übersprungen.' : ' Zeilen ohne Datum übersprungen.') : '' };
    }
    // Plan: eine Zeile mit mindestens fünf aufeinander folgenden Tagen
    for (let i = 0; i < Math.min(R.length, 25); i++) {
      const D = R[i].map(c => (/^\d{5}([.,]\d+)?$/.test(c) || /^\D{0,6}\d{1,2}\.\d{1,2}\.?(\d{2,4})?\D{0,3}$/.test(c) || /^\d{4}-\d\d-\d\d$/.test(c) ? dat(c, o) : ''));
      const S = D.map((k, j) => [k, j]).filter(x => x[0]);
      if (S.length < 5 || S.some((x, q) => q && tn(x[0]) <= tn(S[q - 1][0]))) continue;
      const erste = S[0][1], L = [], mz = R.mz || (R.mz = []);
      let wer = '';
      for (let r = i + 1; r < R.length; r++) {
        const z = R[r], w = z.slice(0, erste).filter(c => /\p{L}{2}/u.test(c)).join(' ');
        if (w) wer = w;
        let q = null;
        for (const [k, j] of S) {
          const c = z[j] || '';
          if (!c || !/\p{L}{2}|\d{4}/u.test(c)) { q = null; continue; }
          if (q && q.n === c && tn(k) - tn(q.b) <= 3) q.b = k;
          else { q = { v: k, b: k, n: c, wer }; L.push(q); }
          const m = (o.mz || mz).find(m => m[0] === r && m[1] === j);
          if (m) { const E = S.filter(x => x[1] <= m[2]).pop(); if (E && E[0] > q.b) q.b = E[0]; }
        }
      }
      if (L.length) return { L: L.map(x => mach({ ...nummern(x.n), ...x })), art: 'plan', hin: '' };
    }
    return text(R.map(z => z.filter(Boolean).join('  ')), o);
  }

  // ---------- Freier Text ----------
  const FELD = [
      ['n', /^(?:kunde|firma|customer|company|client|auftraggeber|betreiber|endkunde)\s*[:|]\s*(.+)$/i],
      ['o', /^(?:ort|einsatzort|standort|location|city|site|plz[ /]*ort|adresse|address)\s*[:|]\s*(.+)$/i],
      ['land', /^(?:land|country)\s*[:|]\s*(.+)$/i],
      ['art', /^(?:art|tätigkeit|auftragsart|einsatzart|betreff|subject|type of service)\s*[:|]\s*(.+)$/i]
    ],
    KEIN = /\b(druck|gedruckt|erstellt|stan[d]|rechnung|angebot|bestell(?:ung|datum)|ausgestellt|printed|created|issued|invoice|quotation|gültig|valid|geburts|vom:|gesendet|sent|datum:|date:)/i,
    BEG = /\b(beginn|anreise|start|ankunf[t]|arrival|von|from|ab)\b\s*:?\s*$/i,
    END = /\b(ende|abreise|departure|bis|to|until)\b\s*:?\s*$/i;
  function text(Z, o) {
    Z = (Array.isArray(Z) ? Z : String(Z || '').split(/\r?\n/)).map(glatt).filter(Boolean);
    const F = {}, L = [];
    let beg = null;
    for (const z of Z) for (const [k, r] of FELD) { const m = r.exec(z); if (m && !F[k]) F[k] = m[1]; }
    const N = nummern(Z.join('\n'));
    for (const z of Z) {
      const S = spannen(z, o);
      for (const s of S) {
        const vor = z.slice(0, s.a), nach = z.slice(s.e);
        if (s.ein) {
          if (KEIN.test(z)) continue;
          if (END.test(vor) && beg && s.b >= beg.v && tn(s.b) - tn(beg.v) <= 366) { beg.b = s.b; beg = null; continue; }
        }
        const x = { v: s.v, b: s.b, rest: glatt((vor + ' ' + nach).replace(/\b(?:von|vom|bis|from|to|beginn|ende|start|anreise|abreise|zeitraum|termin|datum|einsatzzeitraum|period|kw ?\d+)\b\s*:?/gi, ' ').replace(/\b\d{1,2}:\d\d(?: ?uhr)?\b/gi, ' ').replace(/\b(?:mo|di|mi|do|fr|sa|so)\.(?=\s|$)/gi, ' ')).replace(/^[\s,;:|()–-]+|[\s,;:|()–-]+$/g, ''), z };
        L.push(x);
        if (s.ein && BEG.test(vor)) beg = x;
      }
    }
    const eins = L.length === 1;
    return {
      L: L.map(x => {
        const m = x.rest.split(/\s*[,;|]\s*|\s{2,}|\s[–-]\s/).filter(Boolean), nur = !/\p{L}{3}/u.test(x.rest);
        return mach({ v: x.v, b: x.b, ...(eins ? N : nummern(x.z)), n: (eins || nur) && F.n ? F.n : nur ? F.art || 'Einsatz' : m[0], o: eins && F.o ? F.o : nur ? F.o : m[1] && !/\d{4}|anlage|projekt|auftrag/i.test(m[1]) ? m[1] : '', land: eins ? F.land : '', art: (eins && F.art) || x.z, t: nur ? '' : x.rest });
      }),
      art: 'text',
      hin: ''
    };
  }

  // ---------- Kalenderdatei schreiben ----------
  const falt = z => {
      // Zeilen höchstens 75 Byte, RFC 5545
      const E = new TextEncoder();
      let o = '', n = 0;
      for (const c of z) { const l = E.encode(c).length; if (n + l > 74) { o += '\r\n '; n = 1; } o += c; n += l; }
      return o;
    },
    s = x => String(x ?? '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
  function schreib(L, jetzt) {
    const f = k => k.replace(/-/g, '');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Service Tool//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      ...L.flatMap(p => ['BEGIN:VEVENT', 'UID:plan-' + p.id + '@ims', 'DTSTAMP:' + jetzt.toISOString().replace(/[-:]|\.\d+/g, ''), 'DTSTART;VALUE=DATE:' + f(p.v), 'DTEND;VALUE=DATE:' + f(nt(tn(p.b) + 1)),
        'SUMMARY:' + s(p.k ? p.n : [p.art, p.n].filter(Boolean).join(' ')), ...(p.o ? ['LOCATION:' + s([p.o, p.in ? '' : p.land].filter(Boolean).join(', '))] : []),
        ...([p.anl, p.prj, p.auf, p.t].some(Boolean) ? ['DESCRIPTION:' + s([p.anl && 'Anlage ' + p.anl, p.prj && 'Projekt ' + p.prj, p.auf && 'Auftrag ' + p.auf, p.t].filter(Boolean).join('\n'))] : []),
        'TRANSP:' + (p.k ? 'TRANSPARENT' : 'OPAQUE'), 'END:VEVENT']), 'END:VCALENDAR', ''].map(falt).join('\r\n');
  }
  return { ics, tabelle, text, spannen, schreib };
})();
