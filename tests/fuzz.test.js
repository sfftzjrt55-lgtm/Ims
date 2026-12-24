// Fuzzing-Kampagne: zufällig kaputte Daten gegen die Prüf- und Entschlüsselungsstellen. node tests/fuzz.js
const { lade } = require('./lade');
lade('wache.js', 'krypto.js');
const K = IMSKrypto, te = new TextEncoder();
(async () => {
  const key = await K.ausRoh(K.zufall(32));
  const gueltig = await K.zu(key, 'doc:1', te.encode(JSON.stringify({ a: 1, b: 'text', c: [1, 2, 3] })));
  const paket = await K.paket(key, 'datei.ims', { k: 'doc:1', t: 1, g: 'Handy', c: 5 }, te.encode('inhalt'));
  const rnd = n => K.zufall(n);
  let crashes = 0, langsam = 0, falschAkzeptiert = 0, laeufe = 0, maxMs = 0;
  const RUNDEN = 60000;
  // Verschiedene Mutationen einer gültigen Vorlage
  function mutiere(src) {
    const b = Uint8Array.from(new Uint8Array(src)); // immer frische Kopie, nie die Vorlage verändern
    const art = Math.random();
    if (art < 0.3) b[(Math.random() * b.length) | 0] ^= 1 << ((Math.random() * 8) | 0);
    else if (art < 0.5) return b.slice(0, (Math.random() * b.length) | 0);
    else if (art < 0.7) { const c = new Uint8Array(b.length + 1 + ((Math.random() * 40) | 0)); c.set(b); return c; }
    else for (let i = 0; i < 5; i++) b[(Math.random() * b.length) | 0] = (Math.random() * 256) | 0;
    // sicherstellen, dass sich wirklich etwas geändert hat (sonst wäre es keine kaputte Datei)
    if (b.length === src.byteLength && b.every((x, i) => x === new Uint8Array(src)[i])) b[0] ^= 1;
    return b;
  }
  for (let i = 0; i < RUNDEN; i++) {
    laeufe++;
    const w = Math.random();
    const t0 = process.hrtime.bigint();
    try {
      if (w < 0.25) {
        // JSON-Prüfer mit völlig zufälligen Bytes und zufälligem Text
        const s = Math.random() < 0.5 ? Buffer.from(rnd(1 + (Math.random() * 300 | 0))).toString('binary') : '{' + Buffer.from(rnd(60)).toString('binary');
        IMSWache.json(s, { streng: Math.random() < 0.5 });
      } else if (w < 0.6) {
        // Entschlüsselung mit mutiertem Geheimtext: darf NIE Klartext liefern
        const m = mutiere(gueltig.ct);
        const r = await K.auf(key, 'doc:1', { v: 2, iv: gueltig.iv, ct: m.buffer }).catch(e => e);
        if (!(r instanceof Error)) { falschAkzeptiert++; }
      } else {
        // Dropbox-Paket mutiert: darf NIE entschlüsselt werden
        const mm = mutiere(paket); const r = await K.auspacken(key, 'datei.ims', mm, true).catch(e => e);
        if (!(r instanceof Error)) { falschAkzeptiert++; }
      }
    } catch (e) {
      // Nur eigene, klare Fehler sind in Ordnung; alles andere ist ein Absturz
      if (e && e.name === 'IMSFehler') { /* ok */ } else { crashes++; if (crashes <= 3) console.log('ABSTURZ', (e && e.name) || e, String((e && e.message) || '').slice(0, 80)); }
    }
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    if (ms > maxMs) maxMs = ms;
    if (ms > 50) langsam++;
  }
  console.log(laeufe + ' kaputte Eingaben | Abstürze: ' + crashes + ' | fälschlich akzeptiert: ' + falschAkzeptiert + ' | über 50 ms: ' + langsam + ' | langsamste: ' + maxMs.toFixed(1) + ' ms');
  process.exit(crashes || falschAkzeptiert ? 1 : 0);
})();
