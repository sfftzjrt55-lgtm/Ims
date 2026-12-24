/* IMS IBN & Bericht 2.19 – Wache: prüft alles, was von außen oder aus dem Speicher kommt, bevor die App es benutzt.
   Keine Oberfläche, keine Verschlüsselung. Wird als Erstes geladen. Regeln: sicherheit/SECURITY-CONTRACT.md */
// Eigene, verständliche Fehler. Alles andere (Browser, Bibliotheken) bekommt der Nutzer nur als kurze Nummer zu sehen
class IMSFehler extends Error {
  constructor(t, c) {
    super(t);
    this.name = 'IMSFehler';
    if (c) this.c = c;
  }
}
function fehlerText(e) {
  if (e instanceof IMSFehler) return e.message;
  const n = (e && e.name) || '',
    m = {
      QuotaExceededError: 'Der Speicher des Geräts ist voll',
      NotAllowedError: 'Das wurde nicht erlaubt oder abgebrochen',
      AbortError: 'Abgebrochen',
      NotReadableError: 'Die Datei lässt sich nicht lesen',
      NotFoundError: 'Die Datei wurde nicht gefunden',
      InvalidStateError: 'Der Speicher ist gerade nicht erreichbar. Schließe die App und öffne sie neu'
    }[n];
  if (m) return m;
  let h = 0;
  for (const z of n + '|' + ((e && e.message) || e || '')) h = (h * 31 + z.codePointAt(0)) >>> 0;
  return 'Unerwarteter Fehler F-' + (h % 65536).toString(16).toUpperCase().padStart(4, '0');
}
// Die große PDF-Bibliothek wird erst geladen, wenn die erste PDF entsteht. Die Prüfsumme trägt tools/build-sri.py ein
const PDFLIB_SUM = 'sha384-weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI';
let pdfLibL = null;
function pdfLib() {
  return window.PDFLib
    ? Promise.resolve(window.PDFLib)
    : pdfLibL ||
        (pdfLibL = new Promise((ok, no) => {
          const s = document.createElement('script');
          s.src = 'pdf-lib.min.js';
          s.integrity = PDFLIB_SUM;
          s.onload = () => ok(window.PDFLib);
          s.onerror = () => {
            pdfLibL = null;
            s.remove();
            no(new IMSFehler('Die PDF-Funktion konnte nicht geladen werden. Öffne die App einmal mit Internet neu'));
          };
          document.head.append(s);
        }));
}
window.IMSWache = (() => {
  'use strict';
  const MB = 1048576,
    G = { json: 80 * MB, tiefe: 60, felder: 3e6, zipDatei: 200 * MB, zipInhalt: 600 * MB, zipZahl: 6000, xml: 80 * MB };
  const BOESE = /"(?:__proto__|constructor|prototype)"\s*:/,
    boese = k => k === '__proto__' || k === 'constructor' || k === 'prototype';
  const F = (t, c) => new IMSFehler(t, c);

  // ---------- JSON ----------
  // Tiefe zählen, bevor der Browser liest: so kann eine verschachtelte Bombe nichts überlaufen lassen
  function tiefe(s, max) {
    let d = 0,
      t = false;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (t) {
        if (c === 92) i++;
        else if (c === 34) t = false;
      } else if (c === 34) t = true;
      else if (c === 123 || c === 91) {
        if (++d > max) return false;
      } else if (c === 125 || c === 93) d--;
    }
    return true;
  }
  // Fremde Dateien (streng): alle drei Namen verboten. Eigene Daten: ein Fachwort darf „constructor“ heißen, gefährlich ist nur die verschachtelte Form
  function rein(o, streng) {
    const L = [[o, 0]];
    let n = 0;
    while (L.length) {
      const [x, d] = L.pop();
      if (!x || typeof x !== 'object') continue;
      if (d > G.tiefe || ++n > G.felder) return false;
      for (const k of Object.keys(x)) {
        if (
          k === '__proto__' ||
          (streng && boese(k)) ||
          (k === 'constructor' && x[k] && typeof x[k] === 'object' && Object.hasOwn(x[k], 'prototype'))
        )
          return false;
        L.push([x[k], d + 1]);
      }
    }
    return true;
  }
  function json(b, { max, streng } = {}) {
    if ((typeof b === 'string' ? b.length : b.byteLength) > (max || G.json))
      throw F('Zu viele Daten auf einmal. Es wurde nichts übernommen', 'W-GROSS');
    if (typeof b !== 'string') b = new TextDecoder().decode(b);
    if (!tiefe(b, G.tiefe)) throw F('Die Daten sind ungewöhnlich verschachtelt und wurden nicht übernommen', 'W-TIEF');
    let o;
    try {
      o = JSON.parse(b);
    } catch (e) {
      throw F('Die Daten sind beschädigt und wurden nicht übernommen', 'W-JSON');
    }
    // Verkleidete Feldnamen (\u005f…) findet nur der Gang durch das Ergebnis
    if (BOESE.test(b) || b.includes('\\u') ? !rein(o, streng) : false)
      throw F('Die Daten enthalten unerlaubte Felder und wurden nicht übernommen', 'W-FELD');
    return o;
  }

  // ---------- Aufbau ----------
  const obj = x => !!x && typeof x === 'object' && !Array.isArray(x),
    T = { o: obj, a: Array.isArray, s: x => typeof x === 'string', z: x => typeof x === 'number' && isFinite(x) };
  const doc = { points: 'a', ans: 'o', chaps: 'a', del: 'a', job: 'o', extra: 'o', idx: 'z', set: 'o', lang: 's' };
  const PLAN = {
    meta: doc,
    doc,
    wsp: { list: 'a', plan: 'a', anl: 'o', ak: 'o', act: 's', own: 'a', hist: 'o' },
    zeit: { list: 'a', act: 's' },
    lib: { items: 'o', profil: 'o' },
    sy: { rt: 's', K: 's', rem: 'o', st: 'o', cur: 's', tot: 'o' }
  };
  // Nur was da ist, muss passen: alte Stände kennen manche Felder noch nicht
  function form(k, o) {
    const a = String(k).split(':')[0],
      P = PLAN[a];
    if (!P) return o;
    if (!obj(o)) throw F('Ein gespeicherter Eintrag hat einen unerwarteten Aufbau und wurde nicht benutzt', 'W-FORM');
    for (const f in P)
      if (o[f] != null && !T[P[f]](o[f]))
        throw F('Ein gespeicherter Eintrag hat einen unerwarteten Aufbau und wurde nicht benutzt', 'W-FORM');
    if (a === 'wsp' && (o.list || []).some(t => !obj(t) || !Array.isArray(t.docs)))
      throw F('Ein gespeicherter Eintrag hat einen unerwarteten Aufbau und wurde nicht benutzt', 'W-FORM');
    return o;
  }

  // ---------- ZIP (Word, Excel, Vorlagenpaket) ----------
  async function zip(b) {
    const n = b.byteLength ?? b.size ?? 0;
    if (n > G.zipDatei) throw F('Die Datei ist zu groß (mehr als ' + G.zipDatei / MB + ' MB)', 'W-GROSS');
    const z = await JSZip.loadAsync(b).catch(() => {
      throw F('Das ist keine gültige Word-, Excel- oder ZIP-Datei', 'W-ZIP');
    });
    let s = 0,
      i = 0;
    for (const k in z.files) {
      const f = z.files[k];
      s += ((f._data && f._data.uncompressedSize) || 0) >>> 0;
      if (++i > G.zipZahl || s > G.zipInhalt) throw F('Die Datei enthält ungewöhnlich viele Daten und wurde nicht geöffnet', 'W-BOMBE');
      if (/(^|[\\/])\.\.([\\/]|$)|^[\\/]|^[a-z]:/i.test(f.unsafeOriginalName || k))
        throw F('Die Datei enthält unerlaubte Dateinamen und wurde nicht geöffnet', 'W-PFAD');
    }
    return z;
  }

  // ---------- XML ----------
  function xml(s, typ) {
    s = String(s);
    if (s.length > G.xml) throw F('Die Datei ist zu groß', 'W-GROSS');
    if (/<!ENTITY/i.test(s)) throw F('Die Datei enthält unerlaubte Teile und wurde nicht geöffnet', 'W-XML');
    return new DOMParser().parseFromString(s, typ || 'application/xml');
  }

  // ---------- Ausgewählte Dateien: Größe prüfen, bevor irgendetwas gelesen wird ----------
  const GR = [
    [/\.imsb$/i, 8192],
    [/\.(imsv|zip)$/i, 200],
    [/\.(docx|dotx|docm|xlsx|xlsm|pdf)$/i, 150],
    [/\.(csv|txt|tsv|xfdf|xml|json)$/i, 40],
    [/./, 150]
  ];
  const zuGross = f => {
    const m = (GR.find(g => g[0].test(f.name || 'x')) || GR[GR.length - 1])[1];
    return f.size > m * MB ? m : 0;
  };
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener(
      'change',
      e => {
        const t = e.target;
        if (!t || t.type !== 'file' || !t.files) return;
        for (const f of t.files) {
          const m = zuGross(f);
          if (m) {
            e.stopImmediatePropagation();
            e.preventDefault();
            t.value = '';
            window.dispatchEvent(new CustomEvent('ims-zugross', { detail: { n: f.name, m } }));
            return;
          }
        }
      },
      true
    );
    document.addEventListener(
      'drop',
      e => {
        for (const f of (e.dataTransfer && e.dataTransfer.files) || []) {
          const m = zuGross(f);
          if (m) {
            e.stopImmediatePropagation();
            e.preventDefault();
            window.dispatchEvent(new CustomEvent('ims-zugross', { detail: { n: f.name, m } }));
            return;
          }
        }
      },
      true
    );
  }

  // ---------- HTML: zweite Linie hinter esc() ----------
  // Jede Zuweisung von HTML läuft hier durch. Harmloses geht sofort weiter, Verdächtiges wird zerlegt und von allem befreit, was Code ausführen könnte
  const VERB =
      'script|iframe|object|embed|link|meta|base|frame|frameset|applet|portal|noscript|template|animate|animatetransform|animatemotion|set|foreignobject|form',
    VER = new RegExp('^(?:' + VERB + ')$', 'i');
  const VERD = new RegExp(
    '<\\/?(?:' + VERB + ')\\b|[\\s"\'\\/]on[a-z]{3,}\\s*=|script\\s*:|srcdoc|data:(?!image\\/)|(?:href|src|action)\\s*=\\s*["\']?[^"\'>]*&',
    'i'
  );
  const gut = u => {
    const s = String(u).replace(/[\u0000-\u0020\u007f-\u00a0]/g, '');
    return !/^[a-z][a-z0-9+.-]*:/i.test(s) || /^(?:https:|blob:|mailto:|tel:|data:image\/(?:png|jpe?g|webp|gif);)/i.test(s);
  };
  let abgewehrt = 0,
    roh = null;
  function sauber(h) {
    h = String(h);
    if (!VERD.test(h)) return h;
    const t = document.createElement('template');
    roh.call(t, h);
    let n = 0;
    for (const e of [...t.content.querySelectorAll('*')]) {
      if (VER.test(e.localName)) {
        e.remove();
        n++;
        continue;
      }
      for (const a of [...e.attributes])
        if (
          /^on/i.test(a.name) ||
          /^srcdoc$/i.test(a.name) ||
          (/^(?:xlink:)?(?:href|src|action|formaction)$/i.test(a.name) && !gut(a.value))
        ) {
          e.removeAttribute(a.name);
          n++;
        }
    }
    if (!n) return h;
    abgewehrt += n;
    return t.innerHTML;
  }
  if (typeof Element !== 'undefined') {
    const P = Element.prototype;
    for (const k of ['innerHTML', 'outerHTML']) {
      const d = Object.getOwnPropertyDescriptor(P, k);
      if (k === 'innerHTML') roh = d.set;
      Object.defineProperty(P, k, {
        ...d,
        set(v) {
          d.set.call(this, v == null ? v : sauber(v));
        }
      });
    }
    const ia = P.insertAdjacentHTML;
    P.insertAdjacentHTML = function (w, h) {
      return ia.call(this, w, sauber(h));
    };
  }

  // ---------- Eingebettet in eine fremde Seite? ----------
  const fremd = (() => {
    try {
      return typeof window !== 'undefined' && window.top !== window.self;
    } catch (e) {
      return true;
    }
  })();
  // Text für langsame Suchmuster kürzen
  const kurz = (s, n) => {
    s = String(s ?? '');
    return s.length > n ? s.slice(0, n) : s;
  };
  return Object.freeze({ G, json, form, rein, zip, xml, zuGross, sauber, kurz, fremd, abwehr: () => abgewehrt });
})();
