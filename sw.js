/* IMS IBN & Bericht – Offline-Speicher der App-Dateien (keine Nutzerdaten). Das Sprachmodell liegt nicht hier, sondern verschlüsselt in der App (whisper.js). */
const CACHE = 'ims-ibn-2.13.0-2b5ede1e5b';
// Hintergrundbilder lädt nur das Laptop-Design; danach sind sie dort auch offline da
const BILDER = 'ims-bilder-1', LESEN = 'ims-ocr-1'; // Texterkennung: lädt und prüft lesen.js selbst
const ASSETS = ['./', 'index.html', 'laptop.css', 'plan.css', 'stil.css', 'bilder/giessen-m.jpg', 'bilder/walzen-m.jpg', 'bilder/strang-m.jpg', 'schrift/barlow-400.woff2', 'schrift/barlow-500.woff2', 'schrift/barlow-600.woff2', 'schrift/barlow-700.woff2', 'plan.js', 'kern.js', 'word.js', 'eingabe.js', 'ausgabe.js', 'auftrag.js', 'mangel.js', 'schutz.js', 'app.js', 'zeit.js', 'reise.js', 'korrektur.js', 'analyse.js', 'sync.js', 'mess.js', 'blech.js', 'begriffe.js', 'lesen.js', 'accuracy.js', 'messwerte.js', 'teile.js', 'karte.js', 'karte/welt.json', 'karte/orte.txt', 'pdfjs/pdf.min.js', 'pdfjs/pdf.worker.min.js', 'korrektur/de.txt', 'korrektur/en.txt', 'whisper.js', 'jszip.min.js', 'pdf-lib.min.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(a => new Request(a, {cache: 'reload'}))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== BILDER && k !== LESEN).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (/\/ocr\//.test(u.pathname)) return;
  if (/\/(bilder\/[a-z-]+\.jpg|schrift\/[a-z0-9-]+\.woff2)$/.test(u.pathname)) return e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(a => { if (a.ok) { const k = a.clone(); caches.open(BILDER).then(c => c.put(r, k)); } return a; })));
  e.respondWith(caches.match(r, {ignoreSearch: true}).then(hit => hit || (r.mode === 'navigate' ? caches.match('index.html') : null)).then(hit => hit || fetch(r)));
});
