/* Service Tool – Teileliste aus Lieferschein, Angebot, Bestellung oder Typenschild: Zeilen in Bezeichnung, Teilenummer, Menge und Seriennummer zerlegen.
   Eingang sind Zeilen aus Zellen, entweder Texte (Tabelle) oder { x, w, t } mit Lage auf der Seite (PDF, Foto). Was nicht eindeutig ist, wird markiert und nie still geraten. */
window.IMSTeileliste = (() => {
  'use strict';
  const MAX = 200;
  const glatt = s =>
    String(s ?? '')
      .replace(/[\u0000-\u001f\u007f\u00ad\u200b-\u200f\u2028-\u202e]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 400);
  // ---------- Spaltenköpfe ----------
  const KOPF = [
    ['sn', /^(serien|serial|s\/n|sn$|fabrik-?nr|ser\.? ?-?(nr|no))/i],
    ['pos', /^(pos|position|lfd|line|zeile|item$|#$)/i],
    ['weg', /preis|price|betrag|amount|summe|total|rabatt|discount|eur$|€|steuer|vat|mwst|gewicht|weight|termin|datum|date|zoll|ursprung|origin|einheit|^unit|^me$|^uom$|offen|rückstand|backorder/i],
    ['m', /^(menge|anzahl|anz\.?$|stück|stk|st\.?$|qty|quantity|pcs|liefermenge|(gelieferte?|bestellte?|bestell-?) ?menge|geliefert|delivered|shipped)/i],
    ['nr', /^((artikel|art|teile?|material|mat|sach|ident|bestell|best|ersatzteil|produkt|part|article|item|order|product|material|catalog|ref)[\s.\-]*(nr|nummer|no|number|code|id)\b|p\/n|pn$|sachnummer|mpn|referenz|sku|ident$)/i],
    ['n', /^(bezeichnung|beschreibung|benennung|artikelbezeichnung|artikeltext|artikelbeschreibung|teilebezeichnung|description|designation|text|name|leistung|warenbezeichnung|ersatzteil$|spare part$|teil$|part$|produkt$|product$)/i],
    ['art', /^(artikel|material|article|item|ware)\b/i],
    ['nr2', /^(nr|no|nummer|number|code)\.?$/i],
    ['st', /^(status|zustand|bemerkung|anmerkung|remark|note|comment)/i]
  ];
  const kopf = t => {
    t = glatt(t).replace(/^[^\p{L}\d#/]+|[:*]+$/gu, '');
    return !t || t.length > 40 ? '' : (KOPF.find(([, r]) => r.test(t)) || [''])[0];
  };
  // Welche Spalte ist was? Ergebnis je Zelle, oder null, wenn die Zeile kein Tabellenkopf ist
  function spalten(z) {
    const K = z.map(c => kopf(c.t ?? c)),
      hat = k => K.includes(k);
    for (let i = 0; i < K.length; i++) {
      if (K[i] === 'art') K[i] = hat('n') ? (hat('nr') ? 'weg' : 'nr') : 'n';
      if (K[i] === 'nr2') K[i] = hat('nr') || (i === 0 && K.length > 3) ? 'pos' : 'nr';
    }
    const M = K.flatMap((k, i) => (k === 'm' ? [i] : []));
    if (M.length > 1) {
      const g = M.find(i => /liefer|deliver|ship/i.test(z[i].t ?? z[i])) ?? M[0];
      for (const i of M) if (i !== g) K[i] = 'weg';
    }
    for (const k of ['nr', 'n', 'sn']) K.forEach((q, i) => q === k && K.indexOf(k) !== i && (K[i] = 'weg'));
    return (hat('n') || K.includes('nr')) && K.filter(k => k === 'n' || k === 'nr' || k === 'm' || k === 'sn').length >= 2 ? K : null;
  }
  // ---------- Zahlen und Nummern ----------
  const EINH = 'stk|stck|stück|st|pcs|pce|pc|ea|each|set|sets|satz|sätze|paar|pair|mtr|m|rollen?|pack|pkg|vpe|x|×';
  function menge(s) {
    const m = new RegExp('^(\\d{1,6}(?:[.,]\\d{1,3})?)\\s*(?:(?:' + EINH + ')\\.?)?$', 'i').exec(glatt(s));
    if (!m) return null;
    const v = parseFloat(m[1].replace(',', '.'));
    // 1.000 kann eintausend oder eins heißen
    return v > 0 ? { v, un: /\.\d{3}$/.test(m[1]) } : null;
  }
  const MASS = /^[±+-]?\d+([.,]\d+)?\s*(mm|cm|m|µm|v|kv|mv|a|ma|w|kw|vdc|vac|hz|khz|mhz|bar|kg|g|l|ml|°c|%|zoll|nm|ip)$/i,
    DATUM = /^\d{1,2}[./-]\d{1,2}[./-]\d{2,4}$|^\d{4}-\d\d-\d\d$/,
    PREIS = /^(€|eur|usd|chf|\$)?\s*\d{1,3}(?:[.,' ]?\d{3})*[.,]\d{2}\s*(€|eur|usd|chf|\$)?$/i,
    NUMMER = /^(?=.*\d)[A-Z0-9][A-Z0-9._\-/+]{3,39}$/i;
  const istNr = t => NUMMER.test(t) && !MASS.test(t) && !DATUM.test(t) && !PREIS.test(t);
  const RSN = /(?:serien(?:nummern?|[\s.\-]*nrn?)|serial(?:[\s.\-]*(?:no|number|nr))?s?|s\/n|\bsn|fabrik[\s.\-]*nr)\.?\s*[:#]?\s*((?:(?=[A-Z0-9._\-/]*\d)[A-Z0-9][A-Z0-9._\-/]{2,30})(?:\s*[,;]\s*(?=[A-Z0-9._\-/]*\d)[A-Z0-9][A-Z0-9._\-/]{2,30})*)/i,
    RNR = /(?:(?:artikel|art|teile?|ersatzteil|material|mat|sach|ident|bestell|part|item|article|product|order)[\s.\-]*(?:nummer|nr|number|no)\b|\bp\/n|\bpn\b)\.?\s*[:#]?\s*((?=[A-Z0-9._\-/]*\d)[A-Z0-9][A-Z0-9._\-/+]{2,39})/i;
  const ENDE = /^(zwischen|gesamt|netto|brutto|end)?\s*-?(summe|betrag|total)\b|^(subtotal|sub total|grand total|net|gross|total|übertrag|mwst|ust|vat|zzgl|versand(kosten)?|fracht|lieferbedingung|zahlungs|payment|shipping|freight|mit freundlich|unterschrift|signature|ware erhalten|bankverbindung|geschäftsführer|es gelten|bitte prüfen|vielen dank|seite \d|page \d)/i;
  const KOSTEN = /^(versand|fracht|porto|verpackung|shipping|freight|packing|mindermengen|anfahrt|arbeitszeit|montage(stunde|zeit)|rabatt|discount)/i;
  // Serien- und Teilenummern, die mitten in der Bezeichnung stehen, gehören in ihr eigenes Feld
  function putz(o) {
    const raus = (r, k) => {
      const m = r.exec(o.n);
      if (!m) return;
      if (!o[k]) o[k] = m[1].replace(/\s*([,;])\s*/g, ', ');
      o.n = glatt(o.n.replace(m[0], ' ')).replace(/^[\s,;:()–-]+|[\s,;:(–-]+$/g, '');
    };
    raus(RSN, 'sn');
    raus(RNR, 'nr');
    return o;
  }
  function fertig(o) {
    putz(o);
    o.n = o.n.slice(0, 120);
    o.nr = o.nr.slice(0, 40);
    o.sn = o.sn.slice(0, 120);
    const W = [];
    if (!o.n) W.push('Bezeichnung fehlt');
    if (!o.nr) W.push('keine Teilenummer gefunden');
    if (o.m == null) {
      W.push('Menge nicht gefunden');
      o.m = 1;
    } else if (o.un) W.push('Menge prüfen');
    return { n: o.n, nr: o.nr, sn: o.sn, m: o.m, w: W };
  }
  // ---------- Tabelle mit Kopfzeile ----------
  function zuordnen(z, K, k0) {
    const o = {};
    for (const c of z) {
      let b = -1,
        u = 0;
      k0.forEach((h, i) => {
        const q = Math.min(c.x + c.w, h.x + h.w) - Math.max(c.x, h.x);
        if (q > u) {
          u = q;
          b = i;
        }
      });
      // Kein Kopf darüber: Die Zelle gehört zur Spalte, die links davon anfängt
      if (b < 0) k0.forEach((h, i) => h.x <= c.x + 2 && (b < 0 || h.x > k0[b].x) && (b = i));
      if (b < 0) b = 0;
      const k = K[b];
      if (k && k !== 'weg') o[k] = o[k] ? o[k] + ' ' + c.t : c.t;
    }
    return o;
  }
  function tabelle(R, fest) {
    const L = [];
    let K = null,
      k0 = null,
      vor = null,
      nach = 0;
    for (const z of R) {
      const s = spalten(z);
      if (s) {
        K = s;
        k0 = z;
        vor = null;
        continue;
      }
      if (!K) continue;
      const text = glatt(z.map(c => c.t).join(' '));
      if (ENDE.test(text)) {
        vor = null;
        // Übertrag und Seitenwechsel: Erst ein neuer Kopf öffnet die Tabelle wieder
        if (!fest) K = null;
        continue;
      }
      const o = zuordnen(z, K, k0),
        q = o.m == null ? null : menge(o.m),
        nr = glatt(o.nr || ''),
        n = glatt(o.n || '');
      const teil = K.includes('m') ? !!q && !!(nr || n) : !!(nr || (n && fest)) && (!nr || /\d/.test(nr));
      if (teil && !KOSTEN.test(n)) {
        vor = { n, nr, sn: glatt(o.sn || ''), m: q ? q.v : null, un: q && q.un };
        nach = 0;
        L.push(vor);
        if (L.length >= MAX) break;
      } else if (vor && !fest && !q && ++nach <= 4) {
        // Folgezeile: Seriennummer immer übernehmen, Text nur aus der ersten Zeile unter der Bezeichnung
        const m = RSN.exec(text);
        if (m && !vor.sn) vor.sn = m[1].replace(/\s*([,;])\s*/g, ', ');
        else if (!vor.nr && RNR.test(text)) vor.nr = RNR.exec(text)[1];
        else if (n && nach === 1 && !nr && n === text && n.length <= 60) vor.n = vor.n ? vor.n + ' ' + n : n;
      } else if (teil) vor = null;
    }
    return L.map(fertig);
  }
  // ---------- Freie Zeilen: „2 Stk 4711-22 Röntgenröhre“ ----------
  function frei(R) {
    const L = [],
      rq = new RegExp('(?:^|\\s)(\\d{1,5}(?:[.,]\\d{1,3})?)\\s*(' + EINH + ')\\.?(?=\\s|$)', 'i');
    for (const z of R) {
      let t = glatt(z.map(c => c.t).join(' ')).replace(/^[-–•*·]\s*/, '');
      const m = rq.exec(t);
      if (!m || ENDE.test(t)) continue;
      const q = menge(m[1]);
      if (!q) continue;
      const vorn = t.slice(0, m.index).replace(/^\d{1,3}[.)]?$/, '');
      t = glatt(vorn + ' ' + t.slice(m.index + m[0].length));
      const o = putz({ n: t, nr: '', sn: '' }),
        W = o.n.split(' ');
      while (W.length && (PREIS.test(W[W.length - 1]) || /^(€|eur|usd|chf|\$)$/i.test(W[W.length - 1]))) W.pop();
      if (!o.nr) {
        const i = W.findIndex(istNr);
        if (i >= 0) o.nr = W.splice(i, 1)[0];
      }
      o.n = glatt(W.join(' ')).replace(/^[\s,;:()–-]+|[\s,;:(–-]+$/g, '');
      if (KOSTEN.test(o.n) || (!o.nr && (o.n.match(/\p{L}/gu) || []).length < 4)) continue;
      if (/^m$/i.test(m[2]) && !o.nr) continue;
      L.push(fertig({ ...o, m: q.v, un: q.un }));
      if (L.length >= MAX) break;
    }
    return L;
  }
  // ---------- Typenschild oder Etikett: ein einzelnes Teil ----------
  function schild(R) {
    const T = R.map(z => glatt(z.map(c => c.t).join(' '))).filter(Boolean),
      t = T.join('\n'),
      nr = RNR.exec(t),
      sn = RSN.exec(t),
      b = /(?:^|\n)\s*(?:bezeichnung|benennung|beschreibung|description|designation|product|produkt|artikel|typ|type|modell|model)\s*[:.]?\s+([^\n]{2,80})/i.exec(t);
    if (!nr && !sn) return [];
    const q = fertig({ n: b ? glatt(b[1]) : '', nr: nr ? nr[1] : '', sn: sn ? sn[1].replace(/\s*([,;])\s*/g, ', ') : '', m: 1 });
    q.w.push('Menge prüfen');
    return [q];
  }
  // Ein Blatt lesen. fest: echte Tabelle (Excel, CSV, Word), dort gibt es keine Folgezeilen
  function lese(R, fest) {
    const Z = (R || [])
      .map(z =>
        z
          .map((c, i) => (c && typeof c === 'object' ? { x: +c.x || 0, w: +c.w || 0, t: glatt(c.t) } : { x: i * 10, w: 9, t: glatt(c) }))
          .filter(c => c.t)
      )
      .filter(z => z.length);
    const a = tabelle(Z, fest);
    if (a.length) return a;
    const b = frei(Z);
    return b.length ? b : schild(Z);
  }
  // Lieferschein, Bestellung und Auftragsbestätigung heißen: schon bestellt
  const bestellt = R =>
    /lieferschein|delivery note|packing (list|slip)|auftragsbestätigung|order confirmation|bestellung nr|purchase order|rechnung|invoice/i.test(
      (R || [])
        .slice(0, 40)
        .map(z => z.map(c => (c && c.t) ?? c).join(' '))
        .join('\n')
    );
  return { lese, spalten, kopf, menge, bestellt, MAX };
})();
