/* IMS IBN & Bericht – Offline-Speicher der App-Dateien (keine Nutzerdaten). Das Sprachmodell liegt nicht hier, sondern verschlüsselt in der App (whisper.js). */
const CACHE = 'ims-ibn-2.18-1fd9bbef84';
// Hintergrundbilder lädt nur das Laptop-Design; danach sind sie dort auch offline da
const BILDER = 'ims-bilder-1',
  LESEN = 'ims-ocr-1'; // Texterkennung: lädt und prüft lesen.js selbst
// Anleitung mit Bildern und PDF: eigener Speicher, wird nur bei einer neuen Anleitung neu geladen
const ANL = 'ims-anleitung-8e383a9efd',
  ANLF = [
    'Anleitung.pdf',
    'anleitung.html',
    'b_bild.webp',
    'b_doc.webp',
    'b_liste.webp',
    'b_text.webp',
    'd_dicke.webp',
    'd_ex1.webp',
    'd_ex2.webp',
    'd_farbe.webp',
    'd_folge.webp',
    'd_kanal.webp',
    'd_linear.webp',
    'd_sys.webp',
    'k_1.webp',
    'k_monat.webp',
    'l_abl.webp',
    'l_fill.webp',
    'l_plan.webp',
    'l_schreib.webp',
    'l_sy1.webp',
    'l_sy3.webp',
    'm_aus.webp',
    'm_dat0.webp',
    'm_erg.webp',
    'm_live2.webp',
    'm_plan1.webp',
    'm_plan2.webp',
    'm_tol.webp',
    'm_vn.webp',
    'm_vn0.webp',
    'n_hand.webp',
    'n_kal.webp',
    'n_korr.webp',
    'n_leer.webp',
    'n_loe.webp',
    'n_prf.webp',
    'n_tage.webp',
    'n_wort.webp',
    'n_zur.webp',
    'o_1.webp',
    'o_2.webp',
    'o_3.webp',
    'o_4.webp',
    'p_auftrag.webp',
    'p_bak.webp',
    'p_heute0.webp',
    'p_lang.webp',
    'p_lib.webp',
    'p_lib0.webp',
    'p_lock.webp',
    'p_me.webp',
    'p_sy1.webp',
    'p_sy3.webp',
    'p_sy4.webp',
    'qr.webp',
    'r_2.webp',
    'r_3.webp',
    's_nio.webp',
    's_satz.webp',
    's_satz2.webp',
    's_wahl.webp',
    't_ab0.webp',
    't_an0.webp',
    't_an1.webp',
    't_frage.webp',
    't_lauf.webp',
    't_pause.webp',
    't_pdf.webp',
    't_safe2.webp',
    't_safe3.webp',
    't_unter.webp',
    't_w0.webp',
    'w_anlage.webp',
    'w_check.webp',
    'w_mehrere.webp'
  ];
const ASSETS = [
  './',
  'index.html',
  'laptop.css',
  'plan.css',
  'stil.css',
  'bilder/giessen-m.jpg',
  'bilder/walzen-m.jpg',
  'bilder/strang-m.jpg',
  'schrift/barlow-400.woff2',
  'schrift/barlow-500.woff2',
  'schrift/barlow-600.woff2',
  'schrift/barlow-700.woff2',
  'wache.js',
  'krypto.js',
  'plan.js',
  'woerter-en.js',
  'sprache.js',
  'satz.js',
  'kern.js',
  'word.js',
  'eingabe.js',
  'ausgabe.js',
  'auftrag.js',
  'uebersicht.js',
  'ansicht.js',
  'mangel.js',
  'schritt.js',
  'wortdb.js',
  'schutz.js',
  'akte.js',
  'abschluss.js',
  'zugang.js',
  'archiv.js',
  'app.js',
  'zeit.js',
  'reise.js',
  'korrektur.js',
  'analyse.js',
  'sync.js',
  'pruefen.js',
  'mess.js',
  'blech.js',
  'begriffe.js',
  'lesen.js',
  'accuracy.js',
  'messwerte.js',
  'teile.js',
  'karte.js',
  'karte/welt.json',
  'karte/orte.txt',
  'pdfjs/pdf.min.mjs',
  'pdfjs/pdf.worker.min.mjs',
  'pdfjs/openjpeg.wasm',
  'pdfjs/jbig2.wasm',
  'korrektur/de.txt',
  'korrektur/en.txt',
  'whisper.js',
  'jszip.min.js',
  'pdf-lib.min.js',
  'manifest.webmanifest',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png'
];
self.addEventListener('install', e =>
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(a => new Request(a, { cache: 'reload' })))))
);
self.addEventListener('install', e =>
  e.waitUntil(
    caches
      .has(ANL)
      .then(da => da || caches.open(ANL).then(c => c.addAll(ANLF.map(a => new Request('anleitung/' + a, { cache: 'reload' })))))
      .catch(() => caches.delete(ANL))
  )
);
self.addEventListener('activate', e =>
  e.waitUntil(
    caches
      .keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== BILDER && k !== LESEN && k !== ANL).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  )
);
self.addEventListener('message', e => {
  if (e.data === 'skip') self.skipWaiting();
});
self.addEventListener('fetch', e => {
  const r = e.request,
    u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (/\/anleitung\//.test(u.pathname))
    return e.respondWith(
      caches.open(ANL).then(c =>
        c.match(r).then(
          hit =>
            hit ||
            fetch(r).then(a => {
              if (a.ok && /\/anleitung\/en\//.test(u.pathname)) c.put(r, a.clone());
              return a;
            })
        )
      )
    );
  if (/\/ocr\//.test(u.pathname)) return;
  if (/\/(bilder\/[a-z-]+\.jpg|schrift\/[a-z0-9-]+\.woff2)$/.test(u.pathname))
    return e.respondWith(
      caches.match(r).then(
        hit =>
          hit ||
          fetch(r).then(a => {
            if (a.ok) {
              const k = a.clone();
              caches.open(BILDER).then(c => c.put(r, k));
            }
            return a;
          })
      )
    );
  e.respondWith(
    caches
      .match(r, { ignoreSearch: true })
      .then(hit => hit || (r.mode === 'navigate' ? caches.match('index.html') : null))
      .then(hit => hit || fetch(r))
  );
});
