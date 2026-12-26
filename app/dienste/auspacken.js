/* Service Tool – Auspacken: macht aus einer ZIP-Datei oder E-Mail (.eml, Outlook .msg) die Dateien darin, damit man sie laden kann wie einzeln ausgewählt.
   Prüft Größe und Zahl über IMSWache. Speichert nichts und zeigt nichts an. */
window.IMSAus = (() => {
  'use strict';
  const MAX = 400;
  // Verhält sich wie eine ausgewählte Datei
  const TYP = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', csv: 'text/csv', txt: 'text/plain' },
    datei = (name, b) => new File([b], name, { type: TYP[(/\.([a-z0-9]+)$/i.exec(name) || ['', ''])[1].toLowerCase()] || '' });
  const kurz = n => String(n).split(/[\\/]/).pop();
  // Müll von macOS und Windows, versteckte Dateien
  const muell = n => /(^|\/)(__MACOSX|\.|Thumbs\.db|desktop\.ini)/i.test(n);
  async function ausZip(f) {
    const z = await IMSWache.zip(new Uint8Array(await f.arrayBuffer())),
      L = Object.values(z.files).filter(e => !e.dir && !muell(e.name));
    if (L.length > MAX) throw new IMSFehler('In „' + f.name + '“ sind mehr als ' + MAX + ' Dateien.');
    const o = [];
    for (const e of L) o.push(datei(kurz(e.name), await e.async('uint8array')));
    return o;
  }
  // ---------- E-Mail als .eml: Anhänge aus dem MIME-Aufbau ----------
  const latin = b => {
      let s = '';
      for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
      return s;
    },
    roh = s => Uint8Array.from(s, c => c.charCodeAt(0) & 255),
    b64 = s => {
      try {
        return roh(atob(s.replace(/[^A-Za-z0-9+/=]/g, '')));
      } catch (e) {
        return new Uint8Array(0);
      }
    },
    qp = s => roh(s.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))),
    dek = (b, z) => {
      try {
        return new TextDecoder(z || 'utf-8').decode(b);
      } catch (e) {
        return new TextDecoder().decode(b);
      }
    },
    wort = s => s.replace(/\?=\s+=\?/g, '?==?').replace(/=\?([\w-]+)\?([bq])\?([^?]*)\?=/gi, (_, z, a, t) => dek(/b/i.test(a) ? b64(t) : qp(t.replace(/_/g, ' ')), z));
  function kopf(s) {
    const o = {};
    for (const l of s.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) {
      const m = /^([\w-]+):\s*(.*)$/.exec(l);
      if (m && !(m[1].toLowerCase() in o)) o[m[1].toLowerCase()] = m[2];
    }
    return o;
  }
  // name="…", name*=utf-8''… und auf mehrere Teile verteilte Namen
  function wert(h, k) {
    const T = [...String(h || '').matchAll(new RegExp(k + '(\\*\\d+)?(\\*)?=\\s*("([^"]*)"|[^;]*)', 'gi'))].map(m => [m[4] ?? m[3].trim(), !!m[2]]);
    if (!T.length) return '';
    const s = T.map(t => t[0]).join('');
    if (!T.some(t => t[1])) return wort(s);
    const m = /^([\w-]*)'[^']*'(.*)$/.exec(s) || ['', 'utf-8', s];
    return dek(roh(m[2].replace(/%([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))), m[1]);
  }
  function teile(s, o, tiefe) {
    if (tiefe > 12 || o.length >= MAX) return;
    const i = s.search(/\r?\n\r?\n/),
      h = kopf(i < 0 ? s : s.slice(0, i)),
      b = i < 0 ? '' : s.slice(i).replace(/^\r?\n\r?\n/, ''),
      ct = h['content-type'] || '',
      g = wert(ct, 'boundary');
    if (/^multipart\//i.test(ct) && g) {
      for (const t of b.split('--' + g).slice(1)) if (!/^--/.test(t)) teile(t.replace(/^\r?\n/, ''), o, tiefe + 1);
      return;
    }
    const n = wert(h['content-disposition'], 'filename') || wert(ct, 'name');
    if (/^message\/rfc822/i.test(ct)) return teile(b, o, tiefe + 1);
    if (!n) return;
    const e = (h['content-transfer-encoding'] || '').trim().toLowerCase();
    o.push([kurz(n), e === 'base64' ? b64(b) : e === 'quoted-printable' ? qp(b) : roh(b)]);
  }
  async function ausEml(f) {
    const o = [];
    teile(latin(new Uint8Array(await f.arrayBuffer())), o, 0);
    return o.map(([n, b]) => datei(n, b));
  }
  // ---------- Outlook-Nachricht (.msg): Verbunddatei mit einem Ordner je Anhang ----------
  async function ausMsg(f) {
    const b = new Uint8Array(await f.arrayBuffer()),
      v = new DataView(b.buffer, b.byteOffset, b.length),
      nein = () => new IMSFehler('„' + f.name + '“ ist keine lesbare Outlook-Nachricht.');
    if (b.length < 1536 || v.getUint32(0, true) !== 0xe011cfd0) throw nein();
    try {
      const gr = 1 << v.getUint16(30, true),
        mg = 1 << v.getUint16(32, true),
        am = i => (i + 1) * gr,
        n = Math.floor(b.length / gr),
        DIF = [];
      for (let i = 0; i < 109; i++) DIF.push(v.getUint32(76 + i * 4, true));
      for (let d = v.getUint32(68, true), z = 0; d < 0xfffffffa && z++ < n; ) {
        for (let i = 0; i < gr / 4 - 1; i++) DIF.push(v.getUint32(am(d) + i * 4, true));
        d = v.getUint32(am(d) + gr - 4, true);
      }
      const FAT = [];
      for (const d of DIF) if (d < 0xfffffffa) for (let i = 0; i < gr / 4; i++) FAT.push(v.getUint32(am(d) + i * 4, true));
      const kette = (s, T) => {
          const o = [];
          for (let z = 0; s < 0xfffffffa; s = T[s]) {
            if (s === undefined || z++ > T.length) throw nein();
            o.push(s);
          }
          return o;
        },
        lies = s => {
          const K = kette(s, FAT),
            o = new Uint8Array(K.length * gr);
          K.forEach((x, i) => o.set(b.subarray(am(x), am(x) + gr), i * gr));
          return o;
        },
        dir = lies(v.getUint32(48, true)),
        dv = new DataView(dir.buffer),
        E = [];
      for (let i = 0; i + 128 <= dir.length; i += 128) {
        const l = dv.getUint16(i + 64, true);
        E.push({ n: new TextDecoder('utf-16le').decode(dir.subarray(i, i + Math.max(0, Math.min(64, l) - 2))), t: dir[i + 66], l: dv.getUint32(i + 68, true), r: dv.getUint32(i + 72, true), k: dv.getUint32(i + 76, true), s: dv.getUint32(i + 116, true), g: dv.getUint32(i + 120, true) });
      }
      const mini = E[0].g ? lies(E[0].s) : new Uint8Array(0),
        mf = v.getUint32(64, true) ? lies(v.getUint32(60, true)) : new Uint8Array(0),
        MF = new Uint32Array(mf.buffer, 0, mf.length >> 2),
        daten = e => {
          if (e.g >= v.getUint32(56, true)) return lies(e.s).subarray(0, e.g);
          const o = new Uint8Array(e.g);
          if (e.g) kette(e.s, MF).forEach((x, i) => i * mg < e.g && o.set(mini.subarray(x * mg, x * mg + Math.min(mg, e.g - i * mg)), i * mg));
          return o;
        },
        kinder = i => {
          const o = [],
            W = [E[i].k],
            da = new Set();
          while (W.length) {
            const x = W.pop();
            if (x >= E.length || da.has(x)) continue;
            da.add(x);
            o.push(E[x]);
            W.push(E[x].l, E[x].r);
          }
          return o;
        },
        o = [];
      for (const a of kinder(0).filter(e => e.t === 1 && /^__attach_version/i.test(e.n))) {
        const K = kinder(E.indexOf(a)),
          q = r => K.find(e => r.test(e.n)),
          d = q(/^__substg1\.0_37010102$/i),
          nm = q(/^__substg1\.0_3707001[EF]$/i) || q(/^__substg1\.0_3704001[EF]$/i);
        if (d && nm) o.push(datei(kurz(new TextDecoder(/F$/i.test(nm.n) ? 'utf-16le' : 'windows-1252').decode(daten(nm)).replace(/\0+$/, '')), daten(d).slice()));
        if (o.length >= MAX) break;
      }
      return o;
    } catch (e) {
      throw e.name === 'IMSFehler' ? e : nein();
    }
  }
  const PAKET = /\.(zip|eml|msg)$/i;
  async function einzeln(f) {
    if (f.size > 200 * 1048576) throw new IMSFehler('„' + f.name + '“ ist zu groß.');
    const L = /\.zip$/i.test(f.name) ? await ausZip(f) : /\.eml$/i.test(f.name) ? await ausEml(f) : await ausMsg(f);
    return L;
  }
  // Alles andere bleibt, wie es ist. nur: Muster der Dateien, die aus einem Paket gebraucht werden
  async function dateien(fs, nur) {
    const o = [];
    for (const f of fs) {
      if (!PAKET.test(f.name)) {
        o.push(f);
        continue;
      }
      let L = await einzeln(f);
      // Eine ZIP-Datei im Anhang einer E-Mail: eine Ebene tiefer
      L = (await Promise.all(L.map(x => (/\.zip$/i.test(x.name) && !/\.zip$/i.test(f.name) ? ausZip(x) : [x])))).flat().filter(x => !nur || nur.test(x.name));
      if (!L.length) throw new IMSFehler('In „' + f.name + '“ ist keine passende Datei.');
      o.push(...L.sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true })));
    }
    return o;
  }
  return { dateien, datei, einzeln, PAKET };
})();
