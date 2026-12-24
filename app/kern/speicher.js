/* IMS IBN & Bericht 2.19 – Speicher auf dem Gerät: jeder Eintrag verschlüsselt und an seinen Namen gebunden. Ohne Oberfläche */
// ---------- verschlüsselter Speicher (IndexedDB) ----------
let _db;
function idb() {
  return (
    _db ||
    (_db = new Promise((res, rej) => {
      const r = indexedDB.open('formular-assistent', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }))
  );
}
async function tx(mode, fn) {
  const d = await idb();
  return new Promise((res, rej) => {
    const t = d.transaction('kv', mode);
    const r = fn(t.objectStore('kv'));
    t.oncomplete = () => res(r?.result);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  });
}
const kget = k => tx('readonly', s => s.get(k)),
  kput = async (k, v) => {
    await SPEICHER.vorher(k, false);
    SPEICHER.geaendert(k);
    return tx('readwrite', s => s.put(v, k));
  },
  kdel = async k => {
    await SPEICHER.vorher(k, true);
    SPEICHER.geaendert(k);
    return tx('readwrite', s => s.delete(k));
  },
  ktx = (L, W) =>
    tx('readwrite', s => {
      for (const [k, v] of L) s.put(v, k);
      for (const k of W) s.delete(k);
    }),
  kclear = () => tx('readwrite', s => s.clear()),
  kkeys = () => tx('readonly', s => s.getAllKeys()),
  kall = (L, leer) =>
    tx('readwrite', s => {
      if (leer) s.clear();
      for (const [k, v] of L) s.put(v, k);
    });
// Der Speicher kennt weder Oberfläche noch Abgleich. Wer vor oder nach dem Schreiben etwas tun muss, trägt sich hier ein:
// Rückgängig in schritt.js, Abgleich in zustand.js
const SPEICHER = { vorher: async () => {}, geaendert: () => {} };
let KEY = null,
  lockT = null,
  SY_ZU = false;
// Verschlüsselt wird nur in krypto.js. Jeder Eintrag ist an seinen Namen gebunden. ALTF: es gibt noch Einträge von vor 2.18
const KR = IMSKrypto,
  WA = IMSWache;
let ALTF = false;
const derive = (pw, salt) => KR.ableiten(pw, salt);
const encB = (k, b, key = KEY) => KR.zu(key, k, b),
  decB = (k, o, key = KEY, alt = ALTF) => KR.auf(key, k, o, alt);
const putB = async (k, b) => kput(k, await encB(k, b)),
  getB = async k => {
    const o = await kget(k);
    return o ? decB(k, o) : null;
  };
const putJ = async (k, o) => (SY_ZU && /^(meta|wsp|zeit|lib|doc:|al:)/.test(k) ? undefined : putB(k, te.encode(JSON.stringify(o)))),
  getJ = async k => {
    const b = await getB(k);
    return b ? WA.form(k, WA.json(b)) : null;
  };
// Umstellung auf das Format von 2.18: Eintrag für Eintrag, jederzeit unterbrechbar. Hat die App einen Eintrag inzwischen selbst neu geschrieben, bleibt ihrer
const tausch = (k, alt, neu) =>
  idb().then(
    d =>
      new Promise((res, rej) => {
        const t = d.transaction('kv', 'readwrite'),
          s = t.objectStore('kv'),
          r = s.get(k);
        r.onsuccess = () => {
          const o = r.result;
          if (o && o.v === undefined && o.iv && KR.hex(o.iv) === KR.hex(alt.iv)) s.put(neu, k);
        };
        t.oncomplete = () => res();
        t.onerror = t.onabort = () => rej(t.error);
      })
  );
let umL = null;
const umstellen = () =>
  umL ||
  (umL = (async () => {
    const key = KEY;
    if (!ALTF || !key) return;
    for (let runde = 0; runde < 5; runde++) {
      let n = 0;
      for (const k of await kkeys()) {
        if (KEY !== key) return;
        if (k === 'salt' || k === 'fid') continue;
        const o = await kget(k);
        if (!o || !o.ct || o.v !== undefined) continue;
        let b;
        try {
          b = await KR.auf(key, k, o, true);
        } catch (e) {
          continue;
        }
        await tausch(k, o, await KR.zu(key, k, b));
        KR.leeren(b);
        n++;
      }
      if (!n) break;
    }
    if (KEY !== key) return;
    const m = await KR.zu(key, 'fmt', te.encode('2'));
    if (KEY !== key) return;
    await tx('readwrite', s => s.put(m, 'fmt'));
    ALTF = false;
  })()
    .catch(() => {})
    .finally(() => {
      umL = null;
    }));
