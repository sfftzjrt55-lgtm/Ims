// Rotes Team gegen den Kryptokern: node tests/red.test.js
const { lade, ok, wehrt, ende } = require('./lade');
lade('wache.js', 'krypto.js', 'passwort.js');
const K = IMSKrypto, te = new TextEncoder(), td = new TextDecoder();
(async () => {
  const key = await K.ausRoh(K.zufall(32)), key2 = await K.ausRoh(K.zufall(32));
  const ivs = new Set();
  for (let i = 0; i < 4000; i++) ivs.add(K.hex((await K.zu(key, 'meta', te.encode('x' + i))).iv));
  ok(ivs.size === 4000, 'Nonce wiederholt sich', 4000 - ivs.size);
  const a = await K.zu(key, 'doc:1', te.encode('geheim'));
  await wehrt('Eintrag unter fremdem Namen', () => K.auf(key, 'doc:2', a), 'K-ECHT');
  ok(td.decode(await K.auf(key, 'doc:1', a)) === 'geheim', 'eigener Name geht noch');
  await wehrt('fremder Schlüssel', () => K.auf(key2, 'doc:1', a), 'K-ECHT');
  await wehrt('v2 als v1 ohne AAD', () => K.auf(key, 'doc:1', { iv: a.iv, ct: a.ct }, true), 'K-ECHT');
  await wehrt('v1 ohne Erlaubnis', () => K.auf(key, 'doc:1', { iv: a.iv, ct: a.ct }), 'K-VERSION');
  for (const i of [0, 7, 15, -1]) { const c = new Uint8Array(a.ct).slice(); c[i < 0 ? c.length + i : i] ^= 1; await wehrt('Bit ' + i, () => K.auf(key, 'doc:1', { v: 2, iv: a.iv, ct: c.buffer }), 'K-ECHT'); }
  await wehrt('Prüfwert abgeschnitten', () => K.auf(key, 'doc:1', { v: 2, iv: a.iv, ct: new Uint8Array(a.ct).slice(0, 8).buffer }), ['K-ECHT', 'K-FORM']);
  const pk = await K.paket(key, 'datei-A', { k: 'doc:1', t: 1, g: 'Handy', c: 5 }, te.encode('inhalt'));
  ok((await K.auspacken(key, 'datei-A', pk, false)).h.c === 5, 'eigenes Paket geht');
  await wehrt('Paket unter fremdem Namen', () => K.auspacken(key, 'datei-B', pk, false), 'K-ECHT');
  await wehrt('PBKDF2 zu wenige Runden', () => K.ableiten('passwortlang', K.zufall(16), 1000), 'K-RUNDEN');
  await wehrt('PBKDF2 zu viele Runden', () => K.ableiten('passwortlang', K.zufall(16), 9000000), 'K-RUNDEN');
  const buf = K.zufall(32); K.leeren(buf);
  ok([...buf].every(x => x === 0), 'leeren überschreibt nicht');
  ende();
})();
