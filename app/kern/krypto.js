/* IMS IBN & Bericht 2.18 – Kryptokern: die einzige Stelle, an der die App verschlüsselt. Ohne Oberfläche, ohne Netz, ohne Speicher.
   Nur Web Crypto. Formate und Lebenslauf der Schlüssel: sicherheit/THREAT-MODEL.md */
window.IMSKrypto = (() => {
  'use strict';
  const RUNDEN = 600000,
    RUNDEN_MAX = 2000000,
    VER = 2,
    MAG = 'IMSP';
  const te = new TextEncoder(),
    su = () => {
      const s = globalThis.crypto && crypto.subtle;
      if (!s) throw new IMSFehler('Dieser Browser bietet hier keine Verschlüsselung', 'K-FEHLT');
      return s;
    };
  const zufall = n => crypto.getRandomValues(new Uint8Array(n));
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''),
    b64 = b => {
      let s = '';
      for (const x of new Uint8Array(b)) s += String.fromCharCode(x);
      return btoa(s);
    },
    ub64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)),
    url64 = b => b64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  // Kurze Kennung für Einträge (Buchstaben und Ziffern, gleichverteilt)
  const kennung = (n = 10) => {
    const A = '0123456789abcdefghijklmnopqrstuvwxyz';
    let s = '';
    while (s.length < n) for (const x of zufall(n * 2)) if (x < 252 && s.length < n) s += A[x % 36];
    return s;
  };
  const leeren = (...L) => {
    for (const b of L) if (b && b.fill) b.fill(0);
  };
  const lang = b => (b ? b.byteLength : 0),
    hash = async (b, art = 'SHA-256') => new Uint8Array(await su().digest(art, b));

  // ---------- Schlüssel ----------
  async function ableiten(pw, salt, it = RUNDEN) {
    if (typeof pw !== 'string' || !pw) throw new IMSFehler('Das Passwort fehlt.', 'K-PW');
    if (lang(salt) !== 16) throw new IMSFehler('Die Daten sind beschädigt. Es wurde nichts verändert.', 'K-SALT');
    if (!Number.isInteger(it) || it < RUNDEN || it > RUNDEN_MAX)
      throw new IMSFehler('Die Daten wurden verändert und nicht angenommen.', 'K-RUNDEN');
    const b = te.encode(pw);
    try {
      const k = await su().importKey('raw', b, 'PBKDF2', false, ['deriveKey']);
      return await su().deriveKey({ name: 'PBKDF2', salt, iterations: it, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, [
        'encrypt',
        'decrypt'
      ]);
    } finally {
      leeren(b);
    }
  }
  async function ausRoh(b) {
    if (lang(b) !== 32) throw new IMSFehler('Der Schlüssel hat eine falsche Länge.', 'K-ROH');
    return su().importKey('raw', b, 'AES-GCM', false, ['encrypt', 'decrypt']);
  }

  // ---------- AES-256-GCM. aad ist Pflicht, nur für Daten vor 2.18 darf sie fehlen ----------
  async function gcmZu(key, aad, b) {
    const iv = zufall(12);
    return { iv, ct: await su().encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(aad) }, key, b) };
  }
  async function gcmAuf(key, aad, iv, ct) {
    if (lang(iv) !== 12 || lang(ct) < 16) throw new IMSFehler('Die Daten sind beschädigt. Es wurde nichts verändert.', 'K-FORM');
    let r;
    try {
      r = await su().decrypt({ name: 'AES-GCM', iv, ...(aad === null ? {} : { additionalData: te.encode(aad) }) }, key, ct);
    } catch (e) {
      throw new IMSFehler('Die Daten sind beschädigt oder das Passwort ist falsch. Es wurde nichts verändert.', 'K-ECHT');
    }
    return new Uint8Array(r);
  }

  // ---------- Eintrag im Gerät: {v:2, iv, ct}, an seinen Namen gebunden ----------
  const NAM = k => 'ims|' + VER + '|' + k;
  const zu = async (key, k, b) => ({ v: VER, ...(await gcmZu(key, NAM(k), b)) });
  async function auf(key, k, o, altOk) {
    if (!o || typeof o !== 'object') throw new IMSFehler('Die Daten sind beschädigt. Es wurde nichts verändert.', 'K-FORM');
    if (o.v === VER) return gcmAuf(key, NAM(k), o.iv, o.ct);
    if (o.v === undefined && altOk === true) return gcmAuf(key, null, o.iv, o.ct);
    throw new IMSFehler('Die Daten haben eine unbekannte oder veraltete Version. Es wurde nichts verändert.', 'K-VERSION');
  }

  // ---------- Datei in Dropbox: "IMSP" | Version | Nonce | Geheimtext ----------
  const KOPF = te.encode(MAG),
    PAAD = n => MAG + '|' + VER + '|' + n;
  async function paket(key, name, kopf, b) {
    const h = te.encode(JSON.stringify(kopf)),
      a = new Uint8Array(4 + h.length + b.length);
    new DataView(a.buffer).setUint32(0, h.length);
    a.set(h, 4);
    a.set(b, 4 + h.length);
    const { iv, ct } = await gcmZu(key, PAAD(name), a);
    leeren(a);
    const o = new Uint8Array(17 + ct.byteLength);
    o.set(KOPF);
    o[4] = VER;
    o.set(iv, 5);
    o.set(new Uint8Array(ct), 17);
    return o;
  }
  async function auspacken(key, name, a, altOk) {
    let p, v;
    if (a.length >= 5 && KOPF.every((x, i) => a[i] === x)) {
      if (a[4] !== VER)
        throw new IMSFehler(
          'Eine Datei in Dropbox stammt von einer neueren App-Version. Bitte aktualisiere die App auf diesem Gerät.',
          'K-VERSION'
        );
      v = VER;
      p = await gcmAuf(key, PAAD(name), a.slice(5, 17), a.slice(17));
    } else {
      if (altOk !== true) throw new IMSFehler('Eine Datei in Dropbox hat eine veraltete Version und wurde nicht angenommen.', 'K-VERSION');
      v = 1;
      p = await gcmAuf(key, name, a.slice(0, 12), a.slice(12));
    }
    const l = p.length >= 4 ? new DataView(p.buffer, p.byteOffset).getUint32(0) : 0;
    if (l < 2 || l > 4096 || 4 + l > p.length)
      throw new IMSFehler('Eine Datei in Dropbox ist beschädigt. Auf diesem Gerät wurde nichts verändert.', 'K-FORM');
    return { v, h: IMSWache.json(p.slice(4, 4 + l), { max: 4096, streng: true }), b: p.slice(4 + l) };
  }

  // ---------- Tresor: der zufällige Abgleich-Schlüssel, verschlossen mit dem Abgleich-Passwort ----------
  const TAAD = (it, s) => 'ims|tresor|2|' + it + '|' + s;
  async function tresorNeu(pw, raw) {
    const salt = zufall(16),
      s = b64(salt),
      k = await ableiten(pw, salt),
      { iv, ct } = await gcmZu(k, TAAD(RUNDEN, s), raw);
    return { v: 2, it: RUNDEN, salt: s, iv: b64(iv), ct: b64(ct) };
  }
  async function tresorAuf(T, pw) {
    let s, iv, ct;
    try {
      s = ub64(T.salt);
      iv = ub64(T.iv);
      ct = ub64(T.ct);
    } catch (e) {
      throw new IMSFehler('Der Abgleich-Ordner in Dropbox ist beschädigt. Es wurde nichts verändert.', 'K-FORM');
    }
    if (T.v !== 1 && T.v !== 2)
      throw new IMSFehler('Der Abgleich-Ordner stammt von einer neueren App-Version. Bitte aktualisiere die App.', 'K-VERSION');
    const k = await ableiten(pw, s, T.it);
    let r;
    try {
      r = await gcmAuf(k, T.v === 2 ? TAAD(T.it, T.salt) : null, iv, ct);
    } catch (e) {
      throw new IMSFehler('Das Abgleich-Passwort stimmt nicht.', 'pw');
    }
    if (r.length !== 32) throw new IMSFehler('Der Abgleich-Ordner in Dropbox ist beschädigt. Es wurde nichts verändert.', 'K-FORM');
    return r;
  }
  // Aus einem Schlüssel zwei machen: einer für Daten, einer für Dateinamen
  async function abgleich(raw) {
    const k = await su().importKey('raw', raw, 'HKDF', false, ['deriveKey']),
      d = (i, a, u) => su().deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: te.encode(i) }, k, a, false, u);
    return {
      daten: await d('ims-daten', { name: 'AES-GCM', length: 256 }, ['encrypt', 'decrypt']),
      namen: await d('ims-namen', { name: 'HMAC', hash: 'SHA-256', length: 256 }, ['sign'])
    };
  }
  const dateiname = async (mac, k) => hex(await su().sign('HMAC', mac, te.encode(k))).slice(0, 40) + '.ims';

  return Object.freeze({
    RUNDEN,
    RUNDEN_MAX,
    VER,
    zufall,
    kennung,
    hex,
    b64,
    ub64,
    url64,
    leeren,
    hash,
    ableiten,
    ausRoh,
    gcmZu,
    gcmAuf,
    zu,
    auf,
    paket,
    auspacken,
    tresorNeu,
    tresorAuf,
    abgleich,
    dateiname
  });
})();
