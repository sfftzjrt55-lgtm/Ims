/* Service Tool – Offline-Speicher der App-Dateien (keine Nutzerdaten). Das Sprachmodell liegt nicht hier, sondern verschlüsselt in der App (whisper.js). */
const CACHE = 'ims-ibn-2.41-8ca15b442a';
// Hintergrundbilder lädt nur das Laptop-Design; danach sind sie dort auch offline da
const BILDER = 'ims-bilder-1',
  LESEN = 'ims-ocr-1'; // Texterkennung: lädt und prüft lesen.js selbst
// Anleitung mit Bildern und PDF: eigener Speicher, wird nur bei einer neuen Anleitung neu geladen
const ANL = 'ims-anleitung-ea9f0eb64e',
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
  'n_akte.webp',
  'n_dat.webp',
  'n_et1.webp',
  'n_et2.webp',
  'n_guete.webp',
  'n_hand.webp',
  'n_inf1.webp',
  'n_inf2.webp',
  'n_kal.webp',
  'n_kopf.webp',
  'n_korr.webp',
  'n_leer.webp',
  'n_loe.webp',
  'n_pm.webp',
  'n_prf.webp',
  'n_tage.webp',
  'n_urs.webp',
  'n_verl.webp',
  'n_wort.webp',
  'n_zur.webp',
  'n_zust.webp',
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
  'app/gestaltung/grund.css',
  'app/gestaltung/plan.css',
  'app/gestaltung/stil.css',
  'app/gestaltung/laptop.css',
  'jszip.min.js',
  'app/kern/wache.js',
  'app/kern/krypto.js',
  'app/kern/passwort.js',
  'app/kern/hilfe.js',
  'app/kern/speicher.js',
  'app/kern/sync.js',
  'app/sprache/woerter-en.js',
  'app/sprache/sprache.js',
  'app/sprache/neues.js',
  'app/sprache/infos.js',
  'app/sprache/satz.js',
  'app/sprache/korrektur.js',
  'app/sprache/begriffe.js',
  'app/fach/analyse.js',
  'app/fach/pruefen.js',
  'app/fach/mess.js',
  'app/fach/guete.js',
  'app/fach/wicht.js',
  'app/fach/befund.js',
  'app/fach/teileliste.js',
  'app/fach/blech.js',
  'app/fach/accuracy.js',
  'app/fach/feiertage.js',
  'app/fach/termine.js',
  'app/fach/holen.js',
  'app/dienste/whisper.js',
  'app/dienste/karte.js',
  'app/dienste/auspacken.js',
  'app/dienste/lesen.js',
  'app/bausteine/zeit.js',
  'app/bausteine/reise.js',
  'app/bausteine/plan.js',
  'app/bausteine/wichten.js',
  'app/bausteine/messwerte.js',
  'app/bausteine/teileladen.js',
  'app/bausteine/teile.js',
  'app/oberflaeche/zustand.js',
  'app/oberflaeche/sperre.js',
  'app/oberflaeche/word.js',
  'app/oberflaeche/eingabe.js',
  'app/oberflaeche/ausgabe.js',
  'app/oberflaeche/auftrag.js',
  'app/oberflaeche/pruefung.js',
  'app/oberflaeche/uebersicht.js',
  'app/oberflaeche/ansicht.js',
  'app/oberflaeche/mangel.js',
  'app/oberflaeche/schritt.js',
  'app/oberflaeche/wortdb.js',
  'app/oberflaeche/schutz.js',
  'app/oberflaeche/akte.js',
  'app/oberflaeche/abschluss.js',
  'app/oberflaeche/zugang.js',
  'app/oberflaeche/notiz.js',
  'app/oberflaeche/archiv.js',
  'app/oberflaeche/eingang.js',
  'app/oberflaeche/holen.js',
  'app/oberflaeche/termine.js',
  'app/oberflaeche/datenschutz.js',
  'app/oberflaeche/seiten.js',
  'app/oberflaeche/app.js',
  'app/oberflaeche/einfuehrung.js',
  'app/oberflaeche/info.js',
  'bilder/start.jpg',
  'bilder/giessen-m.jpg',
  'bilder/walzen-m.jpg',
  'bilder/strang-m.jpg',
  'schrift/barlow-400.woff2',
  'schrift/barlow-500.woff2',
  'schrift/barlow-600.woff2',
  'schrift/barlow-700.woff2',
  'karte/welt.json',
  'karte/orte.txt',
  'pdfjs/pdf.min.mjs',
  'pdfjs/pdf.worker.min.mjs',
  'pdfjs/openjpeg.wasm',
  'pdfjs/jbig2.wasm',
  'pdf-lib.min.js',
  'korrektur/de.txt',
  'korrektur/en.txt',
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
