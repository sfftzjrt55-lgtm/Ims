/* IMS IBN & Bericht – Sprache der App (Deutsch oder Englisch). Die App ist auf Deutsch geschrieben; ist Englisch gewählt,
   ersetzt diese Datei jeden Text beim Anzeigen durch den englischen aus woerter-en.js. Dokumente holen ihre Texte mit t(). */
window.IMSSprache = (() => {
  'use strict';
  let wahl = null;
  try {
    wahl = localStorage.getItem('ims-sprache');
  } catch (e) {}
  const en = wahl === 'en',
    W = new Map(),
    P = [],
    C = new Map(),
    RX = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (en && window.IMSWoerterEN) {
    for (const z of window.IMSWoerterEN.split('\n')) {
      const [a, b] = z.split('\t');
      if (!/\{\d+\}/.test(a)) {
        W.set(a, b);
        continue;
      }
      const T = a.split(/\{(\d+)\}/),
        L = T.filter((_, i) => i % 2 === 0),
        n = L.join('').replace(/[^\p{L}]/gu, '').length;
      P.push({
        re: new RegExp('^' + T.map((x, i) => (i % 2 ? '([\\s\\S]*?)' : RX(x))).join('') + '$'),
        ix: T.filter((_, i) => i % 2),
        b,
        n,
        lit: L.reduce((p, q) => (q.length > p.length ? q : p), ''),
        vorn: L[0].length,
        kurz: n < 4 && !/\p{L}/u.test(L[0])
      });
    }
    P.sort((x, y) => y.n - x.n || y.vorn - x.vorn);
  }
  // {2?s}: „s“ nur, wenn der Platzhalter 2 gefüllt ist
  const fuell = (b, V) => b.replace(/\{(\d+)(?:\?([^}]*))?\}/g, (m, i, x) => (x == null ? (V[i] ?? '') : V[i] ? x : ''));
  // Mehrere Sätze in einem Text: immer die längste bekannte Folge zuerst
  const EIG = /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Mon|Tue|Wed|Thu|Fri|Sat|Sun|[A-Z]{2})/;
  const absatz = (s, d) => {
    const L = s.split(/(?<=[^\d\s][.!?]|\d{3}[.]) (?=[\p{Lu}„\d])/u);
    if (L.length < 2) return s;
    const o = [];
    for (let i = 0; i < L.length;) {
      let j = L.length,
        x = '',
        y = '';
      for (; j > i; j--) {
        if (j - i === L.length) continue;
        x = L.slice(i, j).join(' ');
        y = um(x, j - i > 1 ? 9 : d + 1);
        if (y !== x) break;
      }
      if (j <= i) {
        j = i + 1;
        y = L[i];
      }
      o.push(y);
      i = j;
    }
    return o.join(' ');
  };
  function kern(s, d) {
    const w = W.get(s);
    if (w != null) return w;
    const fest = d > 8;
    if ((d > 4 && !fest) || !/\p{L}/u.test(s)) return s;
    let saetze = /[.!?] \S/.test(s);
    for (const p of P) {
      if (fest && p.n < 14) return s;
      if (saetze && p.n < 10) {
        saetze = false;
        const r = absatz(s, d);
        if (r !== s) return r;
      }
      if (p.lit && !s.includes(p.lit)) continue;
      const m = p.re.exec(s);
      if (!m) continue;
      const V = {};
      let neu = false;
      p.ix.forEach((i, k) => {
        const a = m[k + 1],
          b = um(a, fest ? 1 : d + 1);
        if (b !== a || /^\s*[\d„]/.test(a)) neu = true;
        V[i] = b;
      });
      if (p.kurz && !neu) continue;
      return fuell(p.b, V);
    }
    if (fest) return s;
    for (const t of [' · ', ', ', ' – ', ': ', '; ', '\n', ' ']) {
      if (!s.includes(t)) continue;
      const L = s.split(t),
        N = L.map((x, i) => {
          if (t !== ' ') return um(x, d + 1);
          const y = W.get(x);
          return y == null ? x : i && /^\d+$/.test(L[i - 1]) && !EIG.test(y) ? y[0].toLowerCase() + y.slice(1) : y;
        });
      if (t === ' ' && L.some((x, i) => N[i] === x && /\p{L}{2}/u.test(x))) continue;
      if (N.some((x, i) => x !== L[i])) return N.join(t);
    }
    const k = /^([("„+·✓✗→\s]*)([\s\S]*?)([)"“.:!?…*\s]*)$/.exec(s);
    if (k && (k[1] || k[3]) && k[2]) {
      const x = um(k[2], d + 1);
      if (x !== k[2]) return k[1].replace('„', '“') + x + k[3].replace('“', '”');
    }
    const q = /^(\d+(?:[.,]\d+)?\s?[%×.]?\s*)([\s\S]+)$/.exec(s);
    if (q) {
      let x = um(q[2], d + 1);
      if (x !== q[2] && /^\p{Lu}\p{Ll}+(?: |$|,)/u.test(x) && !EIG.test(x) && !/\./.test(q[1])) x = x[0].toLowerCase() + x.slice(1);
      if (x !== q[2])
        return (
          q[1].replace(
            /\.(\s*)$/,
            W.has(q[2].split(' ')[0]) && /^(Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)/.test(q[2])
              ? '$1'
              : '.$1'
          ) + x
        );
    }
    return s;
  }
  function um(s, d) {
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
    return m[2]
      ? m[1] +
          kern(
            m[2].replace(/\s+/g, x => (x.includes('\n') ? '\n' : ' ')),
            d
          ) +
          m[3]
      : s;
  }
  function t(s) {
    if (!en || typeof s !== 'string' || !s) return s;
    let r = C.get(s);
    if (r === undefined) {
      r = um(s, 0);
      const g = /^\s*(\p{Lu})/u.test(s);
      if (g && r !== s) r = r.replace(/^(\s*)(\p{Ll})/u, (m, x, y) => x + y.toUpperCase());
      if (C.size > 8000) C.clear();
      C.set(s, r);
    }
    return r;
  }
  // Formeln in Excel: Blattnamen und Vergleichstexte mitziehen
  const formel = f =>
    en
      ? String(f)
          .replace(/'([^']+)'!/g, (m, a) => "'" + t(a) + "'!")
          .replace(/"([^"]+)"/g, (m, a) => '"' + t(a) + '"')
      : f;
  // ---------- Anzeige ----------
  const AT = ['aria-label', 'title', 'placeholder', 'alt', 'label', 'data-l'],
    AUS = 'script,style,textarea,#docSheet,#docView,#anB,[data-nt],.docpage';
  const zu = n => {
    const e = n.nodeType === 1 ? n : n.parentElement;
    return !e || e.closest(AUS);
  };
  function tn(n) {
    const a = n.data;
    if (!/\p{L}/u.test(a)) return;
    const b = t(a);
    if (b === a) return;
    const o = n.parentElement;
    if (o && o.localName === 'option' && !o.hasAttribute('value')) o.setAttribute('value', a.trim());
    n.data = b;
  }
  function at(e) {
    for (const k of AT) {
      const a = e.getAttribute(k);
      if (a) {
        const b = t(a);
        if (b !== a) e.setAttribute(k, b);
      }
    }
  }
  function baum(n) {
    if (n.nodeType === 3) {
      if (!zu(n)) tn(n);
      return;
    }
    if (n.nodeType !== 1) return;
    if (n.closest(AUS)) {
      at(n);
      return;
    }
    at(n);
    const w = document.createTreeWalker(n, 5, { acceptNode: x => (x.nodeType === 1 && x.matches(AUS) ? (at(x), 2) : 1) });
    const L = [];
    while (w.nextNode()) L.push(w.currentNode);
    for (const x of L) x.nodeType === 3 ? tn(x) : at(x);
  }
  if (en) {
    document.documentElement.lang = 'en';
    new MutationObserver(M => {
      for (const m of M) {
        if (m.type === 'childList') for (const n of m.addedNodes) baum(n);
        else if (m.type === 'characterData') {
          if (!zu(m.target)) tn(m.target);
        } else at(m.target);
      }
    }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: AT });
    baum(document.documentElement);
  }
  function setz(l) {
    try {
      localStorage.setItem('ims-sprache', l);
      return localStorage.getItem('ims-sprache') === l;
    } catch (e) {
      return false;
    }
  }
  // Gesprochene englische Befehle in die deutschen übersetzen, die eingabe.js kennt
  const BEF = [
    [/^(next|next item|next field|next column|continue|skip)$/, 'weiter'],
    [/^(back|go back|previous|previous item)$/, 'zurück'],
    [/^(stop|stop listening)$/, 'stopp'],
    [/^(done|finished|finish)$/, 'fertig'],
    [/^(new line|new paragraph|next line)$/, 'neue zeile'],
    [/^(new row|add row|add a row|another row)$/, 'neue zeile'],
    [/^(delete row|remove row)$/, 'zeile löschen'],
    [/^(yes|yes please)$/, 'ja'],
    [/^(no|no thanks|no thank you)$/, 'nein'],
    [/^(?:please )?(?:go|jump|switch|move) to (?:the )?(?:item |point |field |number )?(.+)$/, 'gehe zu $1'],
    [/^(?:please )?(?:delete|remove) (?:the )?(?:item|point|chapter|section) (.+)$/, 'lösche punkt $1'],
    [/^restore (?:the )?(?:item |point |chapter |section )?(.+)$/, 'kapitel $1 wiederherstellen'],
    [/^(?:the )?rest (.+)$/, (m, a) => 'rest ' + bef(a)],
    [/^(ok|okay|in order|all right)$/, 'in ordnung'],
    [/^(not ok|not okay|not in order)$/, 'nicht in ordnung'],
    [/^(corrected|fixed)$/, 'behoben'],
    [/^(not done|not processed)$/, 'nicht bearbeitet'],
    [/^(not available|not present|n a)$/, 'nicht vorhanden']
  ];
  function bef(c) {
    if (!en) return c;
    for (const [r, b] of BEF) if (r.test(c)) return c.replace(r, b);
    return c;
  }
  const ZE = {
    zero: 0,
    oh: 0,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
    thirteen: 13,
    fourteen: 14,
    fifteen: 15,
    sixteen: 16,
    seventeen: 17,
    eighteen: 18,
    nineteen: 19,
    twenty: 20,
    thirty: 30,
    forty: 40,
    fifty: 50,
    sixty: 60,
    seventy: 70,
    eighty: 80,
    ninety: 90
  };
  // „two point five“ wird 2.5, „comma“ ein Komma. Einzelne kleine Zahlwörter ohne Punkt bleiben stehen
  function zahlen(s) {
    const Z = Object.keys(ZE).join('|'),
      z = '(?:\\d+|(?:' + Z + ')(?:[ -](?:' + Z + '))*)',
      w = x => {
        if (/^\d+$/.test(x)) return x;
        const L = x
          .toLowerCase()
          .split(/[ -]/)
          .map(q => ZE[q]);
        return L.length === 2 && L[0] >= 20 && L[1] < 10 && L[1] > 0 ? String(L[0] + L[1]) : L.join('');
      };
    return s
      .replace(new RegExp('\\b(minus )?(' + z + ') (?:point|dot) (' + z + ')\\b', 'gi'), (m, v, a, b) => (v ? '-' : '') + w(a) + '.' + w(b))
      .replace(
        /\s*\b(comma|full stop|period|question mark|colon|semicolon)\b/gi,
        (m, x) => ({ comma: ',', 'full stop': '.', period: '.', 'question mark': '?', colon: ':', semicolon: ';' })[x.toLowerCase()]
      )
      .replace(/\s*\bnew line\b\s*/gi, '\n');
  }
  return { en, l: en ? 'en' : 'de', gewaehlt: !!wahl, t, formel, setz, bef, zahlen, loc: en ? 'en-GB' : 'de-DE' };
})();
const TX = window.IMSSprache.t;
