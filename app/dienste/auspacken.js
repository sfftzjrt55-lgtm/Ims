/* Service Tool – Auspacken: macht aus einer ZIP-Datei die Dateien darin, damit man sie laden kann wie einzeln ausgewählt.
   Prüft Größe und Zahl über IMSWache. Speichert nichts und zeigt nichts an. */
window.IMSAus = (() => {
  'use strict';
  const MAX = 400;
  // Verhält sich wie eine ausgewählte Datei
  const datei = (name, b, von) => ({
    name,
    size: b.length,
    type: '',
    von,
    arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length),
    text: async () => new TextDecoder().decode(b)
  });
  const kurz = n => String(n).split(/[\\/]/).pop();
  // Müll von macOS und Windows, versteckte Dateien
  const muell = n => /(^|\/)(__MACOSX|\.|Thumbs\.db|desktop\.ini)/i.test(n);
  async function ausZip(f) {
    const z = await IMSWache.zip(new Uint8Array(await f.arrayBuffer())),
      L = Object.values(z.files).filter(e => !e.dir && !muell(e.name));
    if (L.length > MAX) throw new IMSFehler('In „' + f.name + '“ sind mehr als ' + MAX + ' Dateien.');
    const o = [];
    for (const e of L) o.push(datei(kurz(e.name), await e.async('uint8array'), f.name));
    return o;
  }
  // Alles andere bleibt, wie es ist. nur: Muster der Dateien, die aus einem Paket gebraucht werden
  async function dateien(fs, nur) {
    const o = [];
    for (const f of fs) {
      if (!/\.zip$/i.test(f.name)) {
        o.push(f);
        continue;
      }
      const L = (await ausZip(f)).filter(x => !nur || nur.test(x.name));
      if (!L.length) throw new IMSFehler('In „' + f.name + '“ ist keine passende Datei.');
      o.push(...L.sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true })));
    }
    return o;
  }
  return { dateien, datei };
})();
