/* Service Tool – Ordner-Assistent, Kern: einen Ordnerbaum nach einer gelernten Regel ablaufen und die passenden Dateien sammeln.
   Rein rechnend, ohne Browser und ohne Netz. Liest nur, was ihm als Baum übergeben wird. Alle Testdaten sind erfunden. */
window.IMSHolen = (() => {
  'use strict';
  // Name vereinheitlichen: Groß/klein und Randzeichen weg
  const norm = s =>
    String(s || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
  const endung = n => {
    const m = /\.([a-z0-9]+)$/i.exec(String(n || ''));
    return m ? m[1].toLowerCase() : '';
  };
  // Dateiname ohne Endung und ohne eine Nummer oder „v3“ am Ende – so gehören Fassungen zusammen
  const basis = n =>
    norm(String(n || '').replace(/\.[^.]+$/, ''))
      .replace(/[ _.\-]*\(?v?\d+\)?$/i, '')
      .trim();
  // Letzte ganze Zahl im Namen: so viel ist „die höchste Nummer“ wert
  const zahl = n => {
    const m = String(n || '')
      .replace(/\.[^.]+$/, '')
      .match(/\d+/g);
    return m ? +m[m.length - 1] : -Infinity;
  };
  // Enthält der Ordnername diese Nummer als eigenständige Ziffernfolge?
  const hatZahl = (name, num) => {
    const q = String(num).trim();
    if (!/^\d+$/.test(q)) return norm(name).includes(norm(q));
    return new RegExp('(?:^|\\D)' + q + '(?:\\D|$)').test(String(name));
  };
  // Passen mehrere Ordner, gilt der ohne „alt“ oder „Kopie“, danach der kürzeste Name
  const ALT = /(?:^|[^a-zäöü])(alt|old|archiv|archive|backup|kopie|copy)(?:[^a-zäöü]|$)/i,
    naeher = (a, b) => ALT.test(a.name) - ALT.test(b.name) || a.name.length - b.name.length || a.name.localeCompare(b.name, 'de');
  // Fester Ordnername: erst genau, sonst „enthält“
  const gleichName = (name, wert) => {
    const a = norm(name),
      b = norm(wert);
    return !!b && (a === b || a.includes(b));
  };
  const erlaubt = (name, arten) => {
    if (!arten || !arten.length) return true;
    const e = endung(name);
    return arten.some(a => norm(a) === e);
  };
  // Aus einem gesammelten Stapel je Gruppe (gleicher Ordner, gleicher Grundname) nur die höchste Nummer behalten
  function neueste(roh) {
    const G = new Map();
    for (const f of roh) {
      // Messdateien gehören als Satz zusammen, eine je Kanal: keine weglassen. Word und PDF desselben Berichts sind zwei Dateien
      const e = endung(f.name),
        k = f.pfad.join('/').toLowerCase() + '|' + (/^(csv|txt|tsv|xlsx)$/.test(e) ? f.name : e + '|' + basis(f.name));
      const a = G.get(k);
      if (!a || f.z > a.z || (f.z === a.z && (f.zeit || 0) > (a.zeit || 0))) G.set(k, f);
    }
    return [...G.values()];
  }
  // Baum: Knoten = { name, art:'ordner'|'datei', kinder:async()=>[Knoten], datei:async()=>Datei }
  async function sammle(dir, pfad, tiefe, opt, roh) {
    if (tiefe < 0 || roh.length >= 2000) return;
    let kinder;
    try {
      kinder = await dir.kinder();
    } catch (e) {
      return;
    }
    for (const k of kinder) {
      if (k.art === 'datei') {
        if (erlaubt(k.name, opt.arten)) roh.push({ name: k.name, pfad, knoten: k, z: zahl(k.name), zeit: k.zeit || 0 });
      } else if (k.art === 'ordner') {
        await sammle(k, [...pfad, k.name], tiefe - 1, opt, roh);
      }
    }
  }
  // Die Regel ablaufen: feste Ordner und Nummern-Ordner, dann nach unten nach Dateien suchen
  async function suche(wurzel, schritte, werte, opt) {
    opt = Object.assign({ tiefe: 6, arten: null, jeGruppe: true }, opt || {});
    let dir = wurzel,
      nr = 0;
    const pfad = [];
    for (const s of schritte || []) {
      let kinder;
      try {
        kinder = (await dir.kinder()).filter(k => k.art === 'ordner');
      } catch (e) {
        return { fehler: 'Ordner kann nicht gelesen werden.', pfad };
      }
      let hit;
      if (s.art === 'nummer') {
        // Die Nummern gehören der Reihe nach zu den Schritten
        const w = (werte || [])[nr++],
          num = String(w == null ? '' : w).trim();
        if (!num) return { fehler: 'Bitte die Nummer eingeben.', pfad };
        hit = kinder.filter(k => hatZahl(k.name, num)).sort(naeher)[0];
        if (!hit) return { fehler: 'Kein Ordner mit „' + num + '“ gefunden.', pfad };
      } else {
        hit = kinder.find(k => norm(k.name) === norm(s.wert)) || kinder.filter(k => gleichName(k.name, s.wert)).sort(naeher)[0];
        if (!hit) return { fehler: 'Ordner „' + s.wert + '“ nicht gefunden.', pfad };
      }
      dir = hit;
      pfad.push(hit.name);
    }
    const roh = [];
    await sammle(dir, pfad, opt.tiefe, opt, roh);
    const dateien = (opt.jeGruppe ? neueste(roh) : roh.slice()).sort(
      (a, b) => a.pfad.join('/').localeCompare(b.pfad.join('/'), 'de') || b.z - a.z || a.name.localeCompare(b.name, 'de')
    );
    return { pfad, dateien, alle: roh.length };
  }
  // Wie viele Nummern verlangt die Regel?
  const nummern = schritte => (schritte || []).filter(s => s.art === 'nummer').length;
  return Object.freeze({ suche, neueste, basis, zahl, hatZahl, gleichName, endung, erlaubt, nummern, norm });
})();
if (typeof module !== 'undefined' && module.exports) module.exports = window.IMSHolen;
