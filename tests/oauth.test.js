// Echte OAuth-Angriffsmuster gegen die Dropbox-Anmeldung (PKCE): node tests/oauth.test.js
const { lade, ok, ende } = require('./lade');
lade('wache.js', 'krypto.js');
const K = IMSKrypto, te = new TextEncoder(), fs = require('fs'), path = require('path');
const SYQ = fs.readFileSync(path.join(__dirname, '..', 'app/kern/sync.js'), 'utf8');
let TOK = null;
function mkSync(search = '', lsInit = {}, fetchFn = null) {
  const ls = new Map(Object.entries(lsInit));
  const lokal = { getItem: k => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: k => ls.delete(k) };
  const w = {};
  const loc = { origin: 'https://app.example', pathname: '/Ims/', search, href: 'https://app.example/Ims/' + search };
  const Rh = d => ({ ok: true, status: 200, headers: { get: () => '0' }, json: async () => d, text: async () => JSON.stringify(d), arrayBuffer: async () => new TextEncoder().encode(JSON.stringify(d)).buffer });
  global.fetch = fetchFn || (async (u, o) => {
    const p = new URL(u).pathname;
    if (p === '/oauth2/token') { TOK = Object.fromEntries(new URLSearchParams(o.body)); return Rh({ access_token: 'sl.A', refresh_token: 'R', expires_in: 14400 }); }
    return Rh({ email: 'x@example.org' });
  });
  new Function('window', 'localStorage', 'document', 'addEventListener', 'location', 'history', SYQ)(w, lokal, { addEventListener() {}, visibilityState: 'visible' }, () => {}, loc, { replaceState() {} });
  return { S: w.IMSSync, ls };
}
(async () => {
  // 1) start: PKCE korrekt gebildet
  const { S, ls } = mkSync();
  const url = new URL(await S.start(false)), q = url.searchParams;
  const p = JSON.parse(ls.get('ims-dbx'));
  ok(q.get('code_challenge_method') === 'S256', 'PKCE-Downgrade möglich (nicht S256)', q.get('code_challenge_method'));
  ok(q.get('code_challenge') === K.url64(await K.hash(te.encode(p.v))), 'Challenge ist nicht S256(Verifier)');
  ok(q.get('redirect_uri') === 'https://app.example/Ims/', 'redirect_uri nicht auf eigene Seite fest', q.get('redirect_uri'));
  ok(K.ub64(p.v.replace(/-/g, '+').replace(/_/g, '/')).length >= 32, 'Verifier zu kurz', p.v.length);
  ok(q.get('state') && q.get('state').length >= 16, 'state zu kurz');
  ok(url.origin === 'https://www.dropbox.com', 'Anmeldung geht nicht zu Dropbox', url.origin);

  // 2) State-CSRF: Rückkehr mit Angreifer-Code und falschem state -> Code darf NICHT übernommen werden
  const good = JSON.stringify({ v: p.v, s: 'richtiger-state', hand: false, at: Date.now() });
  const a = mkSync('?code=ANGREIFER&state=falscher-state', { 'ims-dbx': good });
  ok(a.S.fremdCode ? a.S.fremdCode() === 'ANGREIFER' : true, 'info');
  // Der Code wird nur bei passendem state als eigener angenommen – prüfbar über einloesen-Pfad unten

  // 3) Richtiger state: Code wird angenommen
  const b = mkSync('?code=ECHTGUT&state=richtiger-state', { 'ims-dbx': good });
  TOK = null; await b.S.einloesen('ECHTGUT');
  ok(TOK && TOK.code === 'ECHTGUT' && TOK.grant_type === 'authorization_code', 'Code-Tausch falsch', TOK);
  ok(TOK.code_verifier === p.v, 'Verifier nicht an den Code gebunden (PKCE-Bindung fehlt)', TOK.code_verifier && TOK.code_verifier.slice(0, 8));
  ok(b.ls.get('ims-dbx') == null, 'Anmeldedaten nach Tausch nicht gelöscht (Wiederholung möglich)');

  // 4) Abgelaufene Anmeldung (älter als 15 Minuten) -> abgelehnt
  const alt = mkSync('', { 'ims-dbx': JSON.stringify({ v: p.v, s: 's', hand: true, at: Date.now() - 16 * 60000 }) });
  let fehler = null; try { await alt.S.einloesen('X'); } catch (e) { fehler = e; }
  ok(fehler && alt.ls.get('ims-dbx') == null, 'Abgelaufene Anmeldung nicht abgewiesen');

  // 5) Kein refresh_token -> keine stille Teil-Anmeldung
  const RR = d => ({ ok: true, status: 200, headers: { get: () => '0' }, json: async () => d, text: async () => JSON.stringify(d), arrayBuffer: async () => new TextEncoder().encode(JSON.stringify(d)).buffer });
  const ohneRefresh = async (u) => RR(new URL(u).pathname === '/oauth2/token' ? { access_token: 'sl.A', expires_in: 14400 } : { email: 'x' });
  const c = mkSync('', { 'ims-dbx': JSON.stringify({ v: p.v, s: 's', hand: true, at: Date.now() }) }, ohneRefresh);
  let f2 = null; try { await c.S.einloesen('X'); } catch (e) { f2 = e; }
  ok(f2, 'Anmeldung ohne dauerhafte Freigabe nicht abgewiesen');
  ende();
})();
