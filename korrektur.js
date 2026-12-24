/* IMS IBN & Bericht – Autokorrektur Deutsch/Englisch und strenge Prüfung von Datum und Uhrzeit. Läuft ganz auf dem Gerät.
   Wortlisten: korrektur/de.txt, korrektur/en.txt (Wortform + Häufigkeit 0–7, sortiert), nur von der eigenen Adresse, per Prüfsumme geprüft. */
window.IMSKorr = (() => {
  'use strict';
  const SUM = {
    de: 'sha384-Bdk0mUvRkkSEurZVvYfM42GOcD/TojJD5rq09x0zPR39TrsSGPp5op2TkKeZn/Oj',
    en: 'sha384-+68jx/g2uvL9IplqWABvwIbme3491McajtFc1197zJV5eXSP03RtkHPu9hiufmA8'
  };
  const D = { de: null, en: null };
  let loading = null,
    own = new Set(),
    extra = new Set(),
    fach = new Map(),
    fachT = [];
  const TECH = new Set(
    'shutter detektor hardcopy hardcopys raid firewall switch ethernet profinet profibus szintillator kollimator server client backup update reset display encoder trigger offset sensor sensoren fokus ims ibn sno koax repeater router patchkabel tableau standby setup layout interface netzteil'.split(
      ' '
    )
  );
  function mk(raw) {
    const n = [0];
    for (let i = raw.indexOf('\n'); i >= 0; i = raw.indexOf('\n', i + 1)) n.push(i + 1);
    n.push(raw.length + 1);
    const at = Int32Array.from(n);
    const line = i => raw.slice(at[i], at[i + 1] - 1),
      key = i => raw.slice(at[i], at[i + 1] - 2).toLowerCase();
    const find = w => {
      let a = 0,
        b = at.length - 2;
      while (a < b) {
        const m = (a + b) >> 1;
        if (key(m) < w) a = m + 1;
        else b = m;
      }
      const o = [];
      for (; a < at.length - 1 && key(a) === w; a++) {
        const l = line(a);
        o.push({ w: l.slice(0, -1), c: +l.slice(-1) });
      }
      return o;
    };
    // häufige Wörter nach Länge, für zwei Fehler in einem Wort
    const freq = [];
    for (let i = 0; i < at.length - 1; i++) {
      const c = raw.charCodeAt(at[i + 1] - 2) - 48;
      if (c >= 3) {
        const w = raw.slice(at[i], at[i + 1] - 2);
        (freq[w.length] = freq[w.length] || []).push([w, c]);
      }
    }
    return { find, freq };
  }
  async function load() {
    if (D.de && D.en) return true;
    return (
      loading ||
      (loading = (async () => {
        for (const l of ['de', 'en']) {
          const r = await fetch('korrektur/' + l + '.txt', { integrity: SUM[l] });
          if (!r.ok) throw new IMSFehler('Wortliste ' + l + ' fehlt');
          D[l] = mk(await r.text());
        }
        return true;
      })().catch(e => {
        loading = null;
        throw e;
      }))
    );
  }
  const cap = w => w[0].toUpperCase() + w.slice(1),
    isCap = w => w[0] !== w[0].toLowerCase(),
    memo = new Map();
  function has(l, lw) {
    const k = l + lw;
    let v = memo.get(k);
    if (!v) {
      v = D[l].find(lw);
      if (memo.size > 40000) memo.clear();
      memo.set(k, v);
    }
    return v;
  }
  // Zusammengesetzte Wörter (Kettenspannung, Messbügelantrieb): alle Teile bekannt; liefert den letzten Teil
  function comp(lw, depth = 0) {
    if (lw.length < 7 || depth > 3) return null;
    for (let i = lw.length - 4; i >= 3; i--) {
      const a = lw.slice(0, i),
        b = lw.slice(i);
      const pa =
        has('de', a).some(e => e.c >= (a.length < 4 ? 4 : a.length < 5 ? 3 : 2)) ||
        (a.length > 4 &&
          /(s|es|n|en)$/.test(a) &&
          [a.replace(/s$/, ''), a.replace(/es$/, ''), a.replace(/n$/, ''), a.replace(/en$/, '')].some(
            x => x !== a && x.length > 3 && has('de', x).some(e => e.c >= 2)
          ));
      if (!pa) continue;
      const e = has('de', b).filter(e => e.c >= (b.length < 5 ? 3 : 2));
      if (e.length) return e;
      const c = comp(b, depth + 1);
      if (c) return c;
    }
    return null;
  }
  const AZ = { de: 'abcdefghijklmnopqrstuvwxyzäöüß', en: "abcdefghijklmnopqrstuvwxyz'" },
    KB = ['qwertzuiopü', 'asdfghjklöä', 'yxcvbnm'];
  const near = (a, b) => {
    for (let r = 0; r < 3; r++) {
      const i = KB[r].indexOf(a);
      if (i < 0) continue;
      for (let q = Math.max(0, r - 1); q <= Math.min(2, r + 1); q++) {
        const j = KB[q].indexOf(b);
        if (j >= 0 && Math.abs(i - j) <= 1) return true;
      }
    }
    return false;
  };
  const UML = { ä: 'a', ö: 'o', ü: 'u', ß: 's' };
  function edits(w, l) {
    const m = new Map(),
      put = (x, s) => {
        if (x !== w && (m.get(x) || 0) < s) m.set(x, s);
      },
      n = w.length;
    for (let i = 0; i < n; i++) {
      const f = i === 0 ? 0.15 : 1;
      put(w.slice(0, i) + w.slice(i + 1), (w[i] === w[i + 1] || w[i] === w[i - 1] ? 4 : 1) * f);
      if (i < n - 1) put(w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2), 4 * f);
      for (const c of AZ[l])
        if (c !== w[i]) put(w.slice(0, i) + c + w.slice(i + 1), (UML[c] === w[i] || UML[w[i]] === c ? 5 : near(c, w[i]) ? 2 : 0.7) * f);
    }
    for (let i = 0; i <= n; i++)
      for (const c of AZ[l]) put(w.slice(0, i) + c + w.slice(i), (c === w[i] || c === w[i - 1] ? 4 : 1) * (i === 0 ? 0.15 : 1));
    return m;
  }
  // Abstand mit Vertauschung, Abbruch über 2
  function dist(a, b) {
    const n = a.length,
      m = b.length;
    if (Math.abs(n - m) > 2) return 9;
    let p2 = null,
      p = Array.from({ length: m + 1 }, (_, j) => j);
    for (let i = 1; i <= n; i++) {
      const c = [i];
      let lo = i;
      for (let j = 1; j <= m; j++) {
        let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        c[j] = v;
        if (v < lo) lo = v;
      }
      if (lo > 2) return 9;
      p2 = p;
      p = c;
    }
    return p[m];
  }
  const shape = (w, form) => {
    if (isCap(w)) return isCap(form) ? form : cap(form);
    if (isCap(form)) {
      const l = form.toLowerCase();
      if (
        has('de', l)
          .concat(has('en', l))
          .some(x => x.w === l && x.c >= 2)
      )
        return l;
    }
    return form;
  };
  // Kölner Phonetik: gleich klingende Wörter bekommen denselben Code (Schatter, Shutter)
  function klang(t) {
    const w = t
      .toLowerCase()
      .replace(/ä/g, 'a')
      .replace(/ö/g, 'o')
      .replace(/ü/g, 'u')
      .replace(/ß/g, 's')
      .replace(/sch/g, 'sh')
      .replace(/ph/g, 'f')
      .replace(/[^a-z]/g, '');
    let o = '',
      l = '';
    for (let i = 0; i < w.length; i++) {
      const c = w[i],
        n = w[i + 1] || '',
        v = w[i - 1] || '';
      let k = '';
      if ('aeijouy'.includes(c)) k = '0';
      else if (c === 'h') continue;
      else if (c === 'b' || c === 'p') k = '1';
      else if (c === 'd' || c === 't') k = 'csz'.includes(n) && n ? '8' : '2';
      else if ('fvw'.includes(c)) k = '3';
      else if ('gkq'.includes(c)) k = '4';
      else if (c === 'c') k = (i === 0 ? 'ahkloqrux' : 'ahkoqux').includes(n) && n && !'sz'.includes(v || '-') ? '4' : '8';
      else if (c === 'x') k = 'ckq'.includes(v) && v ? '8' : '48';
      else if (c === 'l') k = '5';
      else if (c === 'm' || c === 'n') k = '6';
      else if (c === 'r') k = '7';
      else k = '8';
      if (k !== l) o += k;
      l = k;
    }
    return o[0] + o.slice(1).replace(/0/g, '');
  }
  // Das nächste Wort aus der Wortdatenbank: eindeutig ähnlich geschrieben oder gleich klingend
  function fachNah(w, lw) {
    if (lw.length < 5 || !fachT.length) return null;
    const k = klang(lw),
      L = [];
    for (const f of fachT) {
      if (Math.abs(f.l.length - lw.length) > 3) continue;
      const d = dist(lw, f.l),
        mx = lw.length >= 9 ? 2 : 1,
        g = f.k === k && k.length > 3;
      if (d <= mx || g) L.push([f.w, Math.min(d, 3) - (g ? 0.5 : 0)]);
    }
    if (!L.length) return null;
    L.sort((a, b) => a[1] - b[1]);
    const b = L.filter(x => x[1] === L[0][1]);
    return b.length === 1 && (!L[1] || L[1][1] - L[0][1] >= 0.5)
      ? { to: shape(w, L[0][0]) }
      : { sug: [...new Set(L.slice(0, 3).map(x => shape(w, x[0])))] };
  }
  // Ein Wort prüfen: null = in Ordnung, {to} = sicher korrigieren, {sug} = nur vorschlagen
  function word(w, l) {
    const lw = w.toLowerCase(),
      o = l === 'de' ? 'en' : 'de';
    if (own.has(lw) || extra.has(lw) || fach.has(lw) || TECH.has(lw)) return null;
    if (w === 'i' && l === 'en') return { to: 'I' };
    if (w.length < 3 || /\d/.test(w) || w === w.toUpperCase() || /[a-zäöüß][A-ZÄÖÜ]/.test(w)) return null;
    const e = has(l, lw);
    if (e.some(x => x.w === w || x.w === lw)) return null;
    if (e.length) {
      const f = e[0];
      if (isCap(w)) return null;
      return /[A-ZÄÖÜ]{2}/.test(f.w) ? null : has(o, lw).some(x => x.w === lw && x.c >= 4) ? null : { to: f.w };
    }
    if (l === 'de') {
      if (/ae|oe|ue|ss/.test(lw)) {
        const v = new Set([lw]);
        for (const [a, b] of [
          ['ae', 'ä'],
          ['oe', 'ö'],
          ['ue', 'ü'],
          ['ss', 'ß']
        ])
          for (const x of [...v]) if (x.includes(a)) v.add(x.split(a).join(b));
        for (const x of v)
          if (x !== lw) {
            const h = has('de', x);
            if (h.length) return { to: shape(w, h.find(q => isCap(w) === isCap(q.w))?.w || h[0].w) };
          }
      }
      const c = comp(lw);
      if (c) return !isCap(w) && c.every(x => isCap(x.w)) ? { to: cap(w) } : null;
    }
    if (has(o, lw).length || (o === 'de' && isCap(w) && comp(lw))) return null;
    {
      const f = fachNah(w, lw);
      if (f) return f;
    }
    const C = new Map(),
      add = (form, s) => {
        const k = form.toLowerCase();
        if (!C.has(k) || C.get(k).s < s) C.set(k, { w: form, s });
      };
    for (const [x, s] of edits(lw, l))
      for (const f of has(l, x)) {
        let q = s * Math.pow(10, f.c);
        if (l === 'de' && isCap(w) && !isCap(f.w)) q *= 0.3;
        if (l === 'en' && /[^aeiou]d$/.test(lw) && /ed$/.test(x)) q *= 15;
        add(f.w, q);
      }
    let L = [...C.values()].sort((a, b) => b.s - a.s);
    if (L.length) {
      const [a, b] = L,
        r = a.s / (b ? b.s : 1),
        n = w.length;
      if (n >= 4 && a.s >= (n < 6 ? 1e4 : n < 8 ? 1e3 : 300) && r >= (n < 6 ? 20 : n < 8 ? 8 : 5)) return { to: shape(w, a.w) };
      return a.s >= 100 ? { sug: L.slice(0, 3).map(x => shape(w, x.w)) } : null;
    }
    if (l === 'de' && w.length > 8) {
      const S = [];
      for (const [x] of edits(lw, l)) {
        const c = comp(x);
        if (c) S.push(c.every(q => isCap(q.w)) ? cap(x) : shape(w, x));
        if (S.length > 3) break;
      }
      if (S.length) return S.length < 4 ? { sug: S } : null;
    }
    if (w.length >= 7) {
      L = [];
      for (let n = w.length - 2; n <= w.length + 2; n++)
        for (const [f, c] of D[l].freq[n] || []) {
          if (f[0].toLowerCase() !== lw[0]) continue;
          if (dist(lw, f.toLowerCase()) === 2) L.push({ w: f, s: Math.pow(10, c) });
        }
      L.sort((a, b) => b.s - a.s);
      if (L.length) {
        const r = L[0].s / (L[1] ? L[1].s : 1);
        if (w.length >= 9 && (r >= 10 || L.length === 1)) return { to: shape(w, L[0].w) };
        return { sug: [...new Set(L.slice(0, 3).map(x => shape(w, x.w)))] };
      }
    }
    return null;
  }
  const WRE = /[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['’][A-Za-z]+)*/g;
  // Text prüfen. skip = Position des Cursors: das Wort, an dem gerade geschrieben wird, bleibt in Ruhe
  function fix(text, l, skip) {
    const ch = [],
      un = [];
    if (!D.de || !D.en || !text) return { text, ch, un };
    let out = '',
      last = 0;
    for (const m of text.matchAll(WRE)) {
      const i = m.index,
        j = i + m[0].length;
      if (skip != null && skip >= i && skip <= j) continue;
      if (
        /[\d@\/_\\]/.test(text[i - 1] || '') ||
        /[\d@_\\]/.test(text[j] || '') ||
        (/\./.test(text[j] || '') && /[a-z]/i.test(text[j + 1] || ''))
      )
        continue;
      const r = word(m[0], l);
      if (!r) continue;
      if (r.to && r.to !== m[0]) {
        out += text.slice(last, i) + r.to;
        last = j;
        ch.push([m[0], r.to]);
      } else if (r.sug && r.sug.length && !un.some(u => u[0] === m[0])) un.push([m[0], r.sug]);
    }
    return { text: out + text.slice(last), ch, un };
  }

  // ---------- Datum und Uhrzeit ----------
  const MO = {
      jan: 1,
      feb: 2,
      mär: 3,
      mar: 3,
      apr: 4,
      mai: 5,
      may: 5,
      jun: 6,
      jul: 7,
      aug: 8,
      sep: 9,
      okt: 10,
      oct: 10,
      nov: 11,
      dez: 12,
      dec: 12
    },
    p2 = n => String(n).padStart(2, '0');
  const okD = (d, m, y) => {
    d = +d;
    m = +m;
    y = +y;
    const t = new Date(y, m - 1, d);
    return y >= 1900 && y <= 2100 && t.getMonth() === m - 1 && t.getDate() === d && t.getFullYear() === y;
  };
  // Ein Datum: nur Punkte als Trennzeichen. „1.1.27“ wird zu 01.01.2027 ergänzt, gesprochene Monate werden umgewandelt.
  function date1(t) {
    t = t.trim().replace(/^(\d\d)(\d\d)(\d{4})$/, '$1.$2.$3');
    let m = /^(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})$/.exec(t);
    if (!m) {
      const q = /^(\d{1,2})\.?\s+(\p{L}{3})\p{L}*\.?\s+(\d{4})$/u.exec(t),
        n = q && MO[q[2].toLowerCase()];
      if (n) m = [0, q[1], n, q[3]];
    }
    if (!m) return null;
    const y = String(m[3]).length === 2 ? '20' + m[3] : m[3];
    return okD(m[1], m[2], y) ? p2(m[1]) + '.' + p2(m[2]) + '.' + y : null;
  }
  function time1(t) {
    t = t.trim().replace(/^(\d\d)(\d\d)$/, '$1:$2');
    let m = /^(\d{1,2}):(\d{2})(?:\s*uhr)?$/i.exec(t) || /^(\d{1,2})\s*uhr(?:\s*(\d{1,2}))?$/i.exec(t);
    if (!m) return null;
    const h = +m[1],
      n = +(m[2] || 0);
    return h < 24 && n < 60 ? p2(h) + ':' + p2(n) : null;
  }
  const span = (t, f) => {
    const a = t.split(/\s+(?:-|–|bis|to)\s+|\s*–\s*/i);
    if (a.length > 2) return null;
    const r = a.map(f);
    return r.every(Boolean) ? r.join(' - ') : null;
  };
  // Art des Feldes aus der Beschriftung: d Datum, t Uhrzeit, m Monat/Jahr, e Text mit Datum darin
  function kind(label) {
    const l = String(label || '').toLowerCase();
    if (/monat\s*\/\s*jahr|month\s*\/\s*year/.test(l)) return 'm';
    if (/^ort, datum|^place, date|feiertag|heiligabend|zeitraum/.test(l)) return 'e';
    if (/(^|[\s(])(datum|date)\b|^reise (von|bis)$|^travel (date )?(from|to)$/.test(l)) return 'd';
    if (/uhrzeit|\btime\b/.test(l)) return 't';
    return '';
  }
  // Verdächtige Datums- und Zeitangaben in freiem Text
  const BADT =
    /(?<![\d.,])\d{1,2}\s?[.,;:\/\-]\s?\d{1,2}\s?[.,;:\/\-]\s?(?:(?:19|20)\d{2})(?!\d)|(?<![\d.,:])\d{1,2}[.,;]\d{2}\s*uhr\b|(?<![\d.,:])\d{1,2}:\d{1,2}\s*uhr\b/gi;
  const odd = t =>
    [...String(t || '').matchAll(BADT)]
      .map(m => m[0].trim())
      .filter(x => (/uhr$/i.test(x) ? !/^([01]\d|2[0-3]):[0-5]\d\s*uhr$/i.test(x) : !(/^\d\d\.\d\d\.\d{4}$/.test(x) && date1(x))));
  const MSG = {
    d: 'Kein gültiges Datum. Schreib es so: 01.01.2027',
    t: 'Keine gültige Uhrzeit. Schreib sie so: 19:00',
    m: 'Schreib Monat und Jahr so: 01/2027',
    e: 'Das Datum stimmt nicht. Schreib es so: 01.01.2027'
  };
  // {ok,val,msg}: ok=false heißt nicht übernehmen
  function check(k, t) {
    const s = String(t || '').trim();
    if (!s || !k) return { ok: true, val: t };
    let v = null;
    if (k === 'd') v = span(s, date1);
    else if (k === 't') v = span(s, time1);
    else if (k === 'm') v = /^(0?[1-9]|1[0-2])\/(\d{4})$/.test(s) ? s.replace(/^(\d)\//, '0$1/') : null;
    else {
      const x = s.replace(/(?<![\d.])(\d{1,2}\.\d{1,2}\.(?:\d{4}|\d{2}))(?![\d.])/g, m => date1(m) || m),
        rest = x.replace(/(?<!\d)\d\d\.\d\d\.\d{4}(?!\d)/g, m => (date1(m) ? '' : m));
      v = /\d\s*[.,;:\/\-]\s*\d/.test(rest) || /\d{5,}/.test(rest) || !/\d\d\.\d\d\.\d{4}/.test(x) ? null : x;
    }
    return v == null ? { ok: false, msg: MSG[k] } : { ok: true, val: v };
  }
  // Beim Tippen: Zwischenstand noch nicht rot, falsche Zeichen sofort
  const typing = (k, t) => {
    const s = String(t || '').trim();
    if (k === 'd') return /^[\d.]*$/.test(s) && s.length < 10 && !/\d{3}\.|\.\.|^\d{3}/.test(s);
    if (k === 't') return /^\d{0,2}(:\d{0,1})?$/.test(s);
    if (k === 'm') return /^\d{0,2}(\/\d{0,3})?$/.test(s);
    return k === 'e' && !/\d\s*[,;:\/]\s*\d/.test(s) && !/\d\d\.\d\d\.\d{4}/.test(s);
  };
  // Text steht überwiegend in der anderen Sprache (z. B. deutsch im englischen Bericht): dann diese Wortliste nehmen
  function lang(t, d) {
    if (!D.de || !D.en) return d;
    const n = { de: 0, en: 0 };
    for (const w of (String(t || '').match(WRE) || []).slice(-60)) {
      const l = w.toLowerCase(),
        a = has('de', l).length > 0,
        b = has('en', l).length > 0;
      if (a !== b) n[a ? 'de' : 'en']++;
    }
    const o = d === 'de' ? 'en' : 'de';
    return n[o] > n[d] + 1 ? o : d;
  }
  // Trennzeichen beim Tippen selbst setzen: 01012027 → 01.01.2027, 1900 → 19:00
  const auto = (k, t0) => {
    const t = String(t0).replace(/([.:\/])\1$/, '$1');
    return k === 'd'
      ? /^\d\d$|^\d\d\.\d\d$/.test(t)
        ? t + '.'
        : t.replace(/^(\d\d)(\d)$/, '$1.$2').replace(/^(\d\d\.\d\d)(\d)$/, '$1.$2')
      : k === 't'
        ? /^\d\d$/.test(t)
          ? t + ':'
          : t.replace(/^(\d\d)(\d)$/, '$1:$2')
        : k === 'm'
          ? /^\d\d$/.test(t)
            ? t + '/'
            : t.replace(/^(\d\d)(\d)$/, '$1/$2')
          : t;
  };
  // Im Kalender gewählten Wert (JJJJ-MM-TT oder HH:MM) in den Text einsetzen
  function pick(k, t, iso) {
    if (!iso) return t;
    if (k === 't') return iso.slice(0, 5);
    const d = iso.split('-').reverse().join('.');
    if (k === 'm') return iso.slice(5, 7) + '/' + iso.slice(0, 4);
    if (k === 'd') return d;
    const r = /\d{1,2}\s?[.,;:\/\-]\s?\d{1,2}\s?[.,;:\/\-]\s?\d{2,4}/;
    t = String(t || '').trim();
    return r.test(t) ? t.replace(r, d) : t ? t.replace(/,$/, '') + ', ' + d : d;
  }
  const isoOf = (k, t) => {
    if (k === 't') return time1(String(t || '')) || '';
    const m = /\d\d\.\d\d\.\d{4}/.exec(String(t || '')),
      v = date1(m ? m[0] : String(t || ''));
    return v ? v.split('.').reverse().join('-') : '';
  };
  return {
    auto,
    pick,
    isoOf,
    load,
    lang,
    ready: () => !!(D.de && D.en),
    fix,
    word,
    kind,
    check,
    typing,
    odd,
    setFach(a, b) {
      fach = new Map();
      fachT = [];
      for (const t of a || [])
        for (const w of String(t).match(WRE) || []) {
          const l = w.toLowerCase();
          if (l.length < 3 || fach.has(l)) continue;
          fach.set(l, w);
          if (l.length >= 5 && String(t).trim() === w) {
            fachT.push({ w, l, k: klang(l) });
            for (const e of /[aeiouy]$/.test(l)
              ? ['n', 's']
              : /(el|er|en)$/.test(l)
                ? ['s', 'n']
                : /or$/.test(l)
                  ? ['en', 's']
                  : ['e', 'en', 's', 'es'])
              if (!fach.has(l + e)) {
                fach.set(l + e, w + e);
                if (D.de && !has('de', l + e).length) fachT.push({ w: w + e, l: l + e, k: klang(l + e) });
              }
          }
        }
      for (const t of b || []) for (const w of String(t).match(WRE) || []) if (!fach.has(w.toLowerCase())) fach.set(w.toLowerCase(), w);
    },
    nah: (a, b) => {
      const x = a.toLowerCase().replace(/ /g, ''),
        y = b.toLowerCase().replace(/ /g, ''),
        k = klang(x);
      return (k.length > 2 && k === klang(y)) || dist(x, y) <= (Math.max(x.length, y.length) > 5 ? 2 : 1);
    },
    kennt: w => {
      const l = w.toLowerCase();
      return own.has(l) || fach.has(l) || has('de', l).length > 0 || has('en', l).length > 0 || !!comp(l);
    },
    offen: w =>
      !!D.de &&
      !!D.en &&
      (q => !own.has(q) && !fach.has(q) && !extra.has(q) && !TECH.has(q) && !has('de', q).length && !has('en', q).length && !comp(q))(
        w.toLowerCase()
      ),
    setOwn(a) {
      own = new Set((a || []).map(x => x.toLowerCase()));
    },
    setExtra(t) {
      extra = new Set((String(t || '').match(WRE) || []).map(x => x.toLowerCase()));
    }
  };
})();
