/* IMS IBN & Bericht – Offline-Spracherkennung mit Whisper
   - Alle Dateien kommen nur von der eigenen Adresse (gleiche Herkunft wie die App).
   - Jeder Teil wird vor dem Speichern per SHA-256 gegen die hier fest eingetragenen Prüfsummen geprüft,
     jede zusammengesetzte Datei vor dem Laden noch einmal.
   - Auf dem Gerät liegen die Teile AES-256-GCM-verschlüsselt; der Schlüssel ist mit dem App-Passwort geschützt.
   - Ton verlässt das Gerät nie. Der Sprach-Worker hat keinen Netzzugang. */
(() => {
  'use strict';
  const MANIFEST = /*MANIFEST*/ {
    engine: [
      {
        n: 'app/dienste/whisper-worker.js',
        size: 3092,
        sha: '7138ba4cfe904dbece5e25fddb7522da9a442ea2b365eed877f9ef63de51208b',
        parts: [{ size: 3092, sha: '7138ba4cfe904dbece5e25fddb7522da9a442ea2b365eed877f9ef63de51208b' }]
      },
      {
        n: 'whisper/engine/transformers.min.js',
        size: 587917,
        sha: '8b5a3171f8876bab2b1820a7d65eb87628e3d30bb5ea85b9dd398e76eb34decb',
        parts: [{ size: 587917, sha: '8b5a3171f8876bab2b1820a7d65eb87628e3d30bb5ea85b9dd398e76eb34decb' }]
      },
      {
        n: 'whisper/engine/ort-wasm-simd-threaded.mjs',
        size: 24381,
        sha: 'c57ca56328877353a575e51bbca6f18450027d6c9bf2307a2cb2c41363b4de9f',
        parts: [{ size: 24381, sha: 'c57ca56328877353a575e51bbca6f18450027d6c9bf2307a2cb2c41363b4de9f' }]
      },
      {
        n: 'whisper/engine/ort-wasm-simd-threaded.wasm',
        size: 14264838,
        sha: '06ba057753da3847e4c24f02d91ab133455b0817c69a44993a9a53a2146df9e3',
        parts: [{ size: 14264838, sha: '06ba057753da3847e4c24f02d91ab133455b0817c69a44993a9a53a2146df9e3' }]
      }
    ],
    base: [
      {
        n: 'whisper/base/config.json',
        size: 2243,
        sha: 'f4d0608f7d918166da7edb3e188de5ef1bfe70d9802e785d271fd88111e9cf4b',
        parts: [{ size: 2243, sha: 'f4d0608f7d918166da7edb3e188de5ef1bfe70d9802e785d271fd88111e9cf4b' }]
      },
      {
        n: 'whisper/base/generation_config.json',
        size: 3832,
        sha: '61070cf8de25b1e9256e8e102ded49d8d24a8369ed36ef84fdf21549e68125a0',
        parts: [{ size: 3832, sha: '61070cf8de25b1e9256e8e102ded49d8d24a8369ed36ef84fdf21549e68125a0' }]
      },
      {
        n: 'whisper/base/preprocessor_config.json',
        size: 339,
        sha: 'a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d',
        parts: [{ size: 339, sha: 'a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d' }]
      },
      {
        n: 'whisper/base/tokenizer.json',
        size: 2480466,
        sha: '27fc476bfe7f17299480be2273fc0608e4d5a99aba2ab5dec5374b4482d1a566',
        parts: [{ size: 2480466, sha: '27fc476bfe7f17299480be2273fc0608e4d5a99aba2ab5dec5374b4482d1a566' }]
      },
      {
        n: 'whisper/base/tokenizer_config.json',
        size: 282682,
        sha: '2e036e4dbacfdeb7242c7d4ec4149f4a16e86026048f94d1637e3a8ee9c6a573',
        parts: [{ size: 282682, sha: '2e036e4dbacfdeb7242c7d4ec4149f4a16e86026048f94d1637e3a8ee9c6a573' }]
      },
      {
        n: 'whisper/base/onnx/encoder_model_quantized.onnx',
        size: 23201314,
        sha: '5862993336bf33acd23736071aae2b32261d3b1b2f37780194460d4ef974dd46',
        parts: [
          { size: 20971520, sha: '8f526e1f4e48adc64c9befec59712d1b2fd334129c06848903f2490e6b621f8c' },
          { size: 2229794, sha: '36b163d755fb503f00fcf00e16e3523b5001d65d06f4be47f84173316c4c79b1' }
        ]
      },
      {
        n: 'whisper/base/onnx/decoder_model_merged_quantized.onnx',
        size: 53693315,
        sha: 'fa3ef9902734ce5ae6f9ef2bdb2ba9a6c4b5785b09f4f420ce036573dc9d090b',
        parts: [
          { size: 20971520, sha: '062061a860f1e8e6a149c14f66fa22f5ad4a645ed0105285903c293eb77f79d2' },
          { size: 20971520, sha: 'bc9f8eaedc82dda9489369a0184db67373b30cead1225981a84ef7027db7e39a' },
          { size: 11750275, sha: '40c0b11b0a567174acc9146573a57c95a020c56a8c98ca99222d5b149a62dc58' }
        ]
      }
    ],
    small: [
      {
        n: 'whisper/small/config.json',
        size: 2227,
        sha: '457854d452f17661e197d74aee12b8e74fb75ba30ebfaa7426d0d61ea1e08a18',
        parts: [{ size: 2227, sha: '457854d452f17661e197d74aee12b8e74fb75ba30ebfaa7426d0d61ea1e08a18' }]
      },
      {
        n: 'whisper/small/generation_config.json',
        size: 3893,
        sha: 'f538b28220c6a6d6f1af1458d4141cacb4ef4963df3de98a19490440c412ddf0',
        parts: [{ size: 3893, sha: 'f538b28220c6a6d6f1af1458d4141cacb4ef4963df3de98a19490440c412ddf0' }]
      },
      {
        n: 'whisper/small/preprocessor_config.json',
        size: 339,
        sha: 'a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d',
        parts: [{ size: 339, sha: 'a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d' }]
      },
      {
        n: 'whisper/small/tokenizer.json',
        size: 2480466,
        sha: '27fc476bfe7f17299480be2273fc0608e4d5a99aba2ab5dec5374b4482d1a566',
        parts: [{ size: 2480466, sha: '27fc476bfe7f17299480be2273fc0608e4d5a99aba2ab5dec5374b4482d1a566' }]
      },
      {
        n: 'whisper/small/tokenizer_config.json',
        size: 282683,
        sha: '2a4c4281cf9f51ac6ccc406fdc711a087afe6530f671fa7b80953edc498275ce',
        parts: [{ size: 282683, sha: '2a4c4281cf9f51ac6ccc406fdc711a087afe6530f671fa7b80953edc498275ce' }]
      },
      {
        n: 'whisper/small/onnx/encoder_model_quantized.onnx',
        size: 92326160,
        sha: 'a43a83f3c5361cd591cfa7c36f14b43cf7cb22f47a415cc14a8d557be800fa92',
        parts: [
          { size: 20971520, sha: 'bb120863b412ee78cf4875f7a9415bbb0d4f841278a0a0f620adc956dc66c838' },
          { size: 20971520, sha: '1354aee98b6e36a855ae5459fc9886b5412ba0a2b1e9201854a9d8aa2261afca' },
          { size: 20971520, sha: '4846494ff783e6394f08f4341535bdcfb596f9e51de0dc5beaeced5bf6343b17' },
          { size: 20971520, sha: 'abad9f8191b770518b261063a0971bf79a1edc742062d4a9934ca5fa63085d36' },
          { size: 8440080, sha: 'c5193431de195a54a051a2bf80b88eefcedc93b6dd966eebc460663a742858f1' }
        ]
      },
      {
        n: 'whisper/small/onnx/decoder_model_merged_quantized.onnx',
        size: 156750845,
        sha: 'ec07c3cbb64172c39791e26ee870a65ac22b458c36722bfe2776b3dbf741e0c9',
        parts: [
          { size: 20971520, sha: 'cefd912b49fee15e9ce99460522f6100653e60bf4ee4cbc2b5987ae197c61cae' },
          { size: 20971520, sha: 'e07ce637684f235054b6af9cc3b3fc7df8a5de9d07cbfeb4ab5d11c7aa2075cb' },
          { size: 20971520, sha: '5550c210a8c9ebcd8bb4f054a722badc195fa200485877c8782e5091d624acb0' },
          { size: 20971520, sha: '9702722e4cf4667f744663ef31e75f93501874fd4b6fa45c1c7948735abc2907' },
          { size: 20971520, sha: '3ef57517c51cff351aa272dae8e2955738bf696ea2fc886049b7e3059a1a9dee' },
          { size: 20971520, sha: '4ab9e2ee41cebc1444878ee0ad7c3db8936a26f1be5fedee497e07afcb8f61a9' },
          { size: 20971520, sha: 'e5d24b6552e11f99c3a37201fd833fea9a9bb15c846c84856fb5d4d0f7c5b91e' },
          { size: 9950205, sha: '3f4b7a858aaeb35c5e66ab579469e77fecdadc4f1bcb0ac7f0e846825c68505a' }
        ]
      }
    ]
  }; /*END*/

  const te = new TextEncoder();
  const sha = async b => IMSKrypto.hex(await IMSKrypto.hash(b));

  // ---------- Speicher (eigene IndexedDB, nur verschlüsselte Teile) ----------
  let _db;
  function db() {
    return (
      _db ||
      (_db = new Promise((res, rej) => {
        const r = indexedDB.open('ims-whisper', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('p');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      }))
    );
  }
  async function tx(mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction('p', mode);
      const r = fn(t.objectStore('p'));
      t.oncomplete = () => res(r && r.result);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error || new IMSFehler('Speicher voll?'));
    });
  }
  const pget = k => tx('readonly', s => s.get(k));
  const pput = (k, v) => tx('readwrite', s => s.put(v, k));
  const pdel = k => tx('readwrite', s => s.delete(k));
  const pkeys = () => tx('readonly', s => s.getAllKeys());

  // ---------- Schlüssel ----------
  let io = null,
    MK = null; // io = {getB, putB} der App (mit Passwort verschlüsselt)
  async function key() {
    if (MK) return MK;
    if (!io) throw new IMSFehler('App ist gesperrt.');
    let raw = await io.getB('wk');
    if (!raw) {
      raw = IMSKrypto.zufall(32);
      await io.putB('wk', raw);
    }
    MK = await IMSKrypto.ausRoh(raw);
    IMSKrypto.leeren(raw);
    return MK;
  }
  async function enc(bytes, id) {
    return IMSKrypto.gcmZu(await key(), id, bytes);
  }
  async function dec(o, id) {
    return IMSKrypto.gcmAuf(await key(), id, o.iv, o.ct);
  }

  // ---------- Dateien ----------
  const filesFor = m => (MANIFEST ? [...MANIFEST.engine, ...MANIFEST[m]] : []);
  // Kleine Dateien liegen unverändert im Repo, große als Teile datei.p00, datei.p01 … (je unter 25 MB)
  const partsFor = m =>
    filesFor(m).flatMap(f => f.parts.map((p, i) => ({ ...p, url: f.parts.length === 1 ? f.n : f.n + '.p' + String(i).padStart(2, '0') })));
  const sizeOf = m => partsFor(m).reduce((a, p) => a + p.size, 0);
  const mb = n => (n / 1048576).toFixed(0) + ' MB';

  async function status(m) {
    if (!MANIFEST) return { ok: false, have: 0, total: 0 };
    const ks = new Set(await pkeys());
    const ps = partsFor(m);
    const have = ps.filter(p => ks.has(p.sha)).reduce((a, p) => a + p.size, 0);
    return { ok: have === sizeOf(m), have, total: sizeOf(m) };
  }

  async function getPart(p) {
    const u = new URL(p.url, location.href);
    if (u.origin !== location.origin) throw new IMSFehler('Fremde Adresse abgelehnt.');
    let last;
    for (let i = 0; i < 3; i++) {
      try {
        const r = await fetch(u.href, { cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' });
        if (!r.ok) throw new IMSFehler('HTTP ' + r.status + ' bei ' + p.url);
        const b = new Uint8Array(await r.arrayBuffer());
        if (b.byteLength !== p.size) throw new IMSFehler('Falsche Größe bei ' + p.url);
        if ((await sha(b)) !== p.sha)
          throw new IMSFehler('Prüfsumme falsch bei ' + p.url + ' – Datei wurde verändert oder ist beschädigt.');
        return b;
      } catch (e) {
        last = e;
        if (/Prüfsumme/.test(e.message)) break;
        await new Promise(r => setTimeout(r, 1500 * (i + 1)));
      }
    }
    throw last;
  }

  let busy = false;
  async function download(m, onProg) {
    if (!MANIFEST) throw new IMSFehler('Die Sprachdateien fehlen in dieser App-Version.');
    if (busy) throw new IMSFehler('Läuft bereits.');
    busy = true;
    try {
      await key();
      try {
        navigator.storage && navigator.storage.persist && (await navigator.storage.persist());
      } catch (e) {}
      const ks = new Set(await pkeys());
      const ps = partsFor(m),
        total = sizeOf(m);
      let done = ps.filter(p => ks.has(p.sha)).reduce((a, p) => a + p.size, 0);
      onProg && onProg(done, total);
      for (const p of ps) {
        if (ks.has(p.sha)) continue;
        const b = await getPart(p);
        await pput(p.sha, await enc(b, p.sha));
        ks.add(p.sha);
        done += p.size;
        onProg && onProg(done, total);
      }
      await tidy();
    } finally {
      busy = false;
    }
  }

  // Teile löschen, die zu keiner Datei dieser App-Version mehr gehören (z. B. nach einem Update)
  async function tidy() {
    if (!MANIFEST) return;
    const want = new Set(['engine', 'base', 'small'].flatMap(k => MANIFEST[k].flatMap(f => f.parts.map(p => p.sha))));
    for (const k of await pkeys()) if (!want.has(k)) await pdel(k);
  }
  async function remove(m) {
    unload();
    const other = m === 'base' ? 'small' : 'base';
    const keep = new Set((await status(other)).have ? partsFor(other).map(p => p.sha) : []);
    for (const f of MANIFEST ? MANIFEST[m] : []) for (const p of f.parts) if (!keep.has(p.sha)) await pdel(p.sha);
    if (!keep.size) for (const f of MANIFEST ? MANIFEST.engine : []) for (const p of f.parts) await pdel(p.sha);
  }
  async function wipe() {
    unload();
    MK = null;
    try {
      await tx('readwrite', s => s.clear());
    } catch (e) {}
  }

  async function readFile(f) {
    const out = new Uint8Array(f.size);
    let o = 0;
    for (const p of f.parts) {
      const e = await pget(p.sha);
      if (!e) throw new IMSFehler('Sprachmodell unvollständig – bitte in den Einstellungen neu laden.');
      let b;
      try {
        b = await dec(e, p.sha);
      } catch (x) {
        throw new IMSFehler('Sprachdatei lässt sich nicht entschlüsseln – bitte Modell löschen und neu laden.');
      }
      out.set(b, o);
      o += b.byteLength;
    }
    if (o !== f.size || (await sha(out)) !== f.sha) throw new IMSFehler('Prüfsumme von ' + f.n + ' stimmt nicht.');
    return out;
  }

  // ---------- Worker ----------
  let worker = null,
    wModel = null,
    wReady = null,
    seq = 0;
  const waiting = new Map();
  const blobs = [];
  function unload() {
    stop(false);
    dropWorker();
  }
  function dropWorker() {
    if (worker) {
      worker.terminate();
      worker = null;
    }
    wModel = null;
    wReady = null;
    for (const [, w] of waiting) w('');
    waiting.clear();
    while (blobs.length) URL.revokeObjectURL(blobs.pop());
  }
  function load(m, onStep) {
    if (wReady && wModel === m) return wReady;
    dropWorker();
    wModel = m;
    wReady = (async () => {
      if (!(await status(m)).ok) throw new IMSFehler('Sprachmodell ist noch nicht auf dem Gerät – bitte in den Einstellungen laden.');
      onStep && onStep('Sprachmodell wird entschlüsselt und geprüft …');
      const files = {};
      let tUrl, mjsUrl, wUrl, wasm;
      const js = b => {
        const u = URL.createObjectURL(new Blob([b], { type: 'text/javascript' }));
        blobs.push(u);
        return u;
      };
      for (const f of filesFor(m)) {
        const b = await readFile(f);
        const n = f.n.split('/').pop();
        if (n === 'whisper-worker.js')
          wUrl = js(
            IMSSprache.en
              ? new TextEncoder().encode(
                  new TextDecoder()
                    .decode(b)
                    .replaceAll("language: 'german'", "language: 'english'")
                    .replace('|vielen dank(', '|thank you( for watching)?|thanks for watching.*|you|vielen dank(')
                )
              : b
          ); // geprüfte Datei, nur die Sprache umgestellt
        else if (n === 'transformers.min.js') tUrl = js(b);
        else if (n.endsWith('.mjs')) mjsUrl = js(b);
        else if (n.endsWith('.wasm')) wasm = b.buffer;
        else files[f.n.replace(/^whisper\/(base|small)\//, '')] = b.buffer;
      }
      onStep && onStep('Sprachmodell wird gestartet …');
      const w = new Worker(wUrl, { type: 'module', name: 'ims-whisper' });
      worker = w;
      await new Promise((res, rej) => {
        w.onerror = ev => rej(new IMSFehler('Sprach-Worker: ' + (ev.message || 'Fehler beim Start')));
        w.onmessage = ev => {
          const d = ev.data;
          if (d.type === 'ready') res();
          else if (d.type === 'error') rej(new IMSFehler(d.msg));
        };
        w.postMessage({ type: 'init', model: m, tUrl, mjsUrl, wasm, files }, [wasm, ...Object.values(files)]);
      });
      w.onerror = null;
      w.onmessage = ev => {
        const d = ev.data;
        if (d.type === 'text') {
          const cb = waiting.get(d.id);
          waiting.delete(d.id);
          cb && cb(d.text || '');
        }
      };
      return true;
    })();
    wReady.catch(() => {
      if (worker) {
        worker.terminate();
        worker = null;
      }
      wReady = null;
      wModel = null;
    });
    return wReady;
  }
  function transcribe(audio) {
    return new Promise(res => {
      if (!worker) return res('');
      const id = ++seq;
      waiting.set(id, res);
      worker.postMessage({ type: 'asr', id, audio }, [audio.buffer]);
    });
  }

  // ---------- Mikrofon & Sprechpausen-Erkennung ----------
  let ctx = null,
    stream = null,
    src = null,
    proc = null,
    on = false,
    cb = null;
  let pre = [],
    seg = null,
    segMs = 0,
    spMs = 0,
    silMs = 0,
    noise = 0.004,
    pending = 0,
    chain = Promise.resolve();
  const SIL_MS = 900,
    MAX_MS = 28000,
    MIN_SP = 250;

  function resample(f, from) {
    if (from === 16000) return f;
    const r = from / 16000,
      n = Math.floor(f.length / r),
      out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      // Mittelwert über das Quellfenster (einfacher Tiefpass)
      const a = Math.floor(i * r),
        b = Math.min(f.length, Math.floor((i + 1) * r)) || a + 1;
      let s = 0;
      for (let j = a; j < b; j++) s += f[j];
      out[i] = s / Math.max(1, b - a);
    }
    return out;
  }
  function flush() {
    const s = seg;
    const sp = spMs;
    seg = null;
    segMs = 0;
    spMs = 0;
    silMs = 0;
    if (!s || sp < MIN_SP) return;
    const len = s.reduce((a, b) => a + b.length, 0);
    const all = new Float32Array(len);
    let o = 0;
    for (const b of s) {
      all.set(b, o);
      o += b.length;
    }
    const a16 = resample(all, ctx.sampleRate);
    let pk = 0;
    for (let i = 0; i < a16.length; i++) {
      const v = Math.abs(a16[i]);
      if (v > pk) pk = v;
    }
    if (pk > 0 && pk < 0.5) {
      const g = Math.min(8, 0.5 / pk);
      for (let i = 0; i < a16.length; i++) a16[i] *= g;
    }
    const c = cb;
    pending++;
    c && c.state && c.state('busy', pending);
    chain = chain
      .then(() => transcribe(a16))
      .then(t => {
        pending--;
        c && c.state && c.state(on ? 'listen' : 'idle', pending);
        if (t && c && c.text) c.text(t);
      })
      .catch(() => {
        pending--;
      });
  }
  function onFrame(d) {
    let e = 0;
    for (let i = 0; i < d.length; i++) e += d[i] * d[i];
    const rms = Math.sqrt(e / d.length),
      ms = (d.length / ctx.sampleRate) * 1000;
    const thr = Math.max(0.012, noise * 3.5);
    if (cb && cb.level) cb.level(rms, thr);
    if (rms > thr) {
      if (!seg) {
        seg = pre.slice();
        segMs = pre.length * ms;
        pre = [];
      }
      seg.push(d);
      segMs += ms;
      spMs += ms;
      silMs = 0;
    } else if (seg) {
      seg.push(d);
      segMs += ms;
      silMs += ms;
      if (silMs >= SIL_MS) flush();
    } else {
      pre.push(d);
      if (pre.length > 8) pre.shift();
      noise = noise * 0.95 + rms * 0.05;
    }
    if (seg && segMs >= MAX_MS) flush();
  }
  async function start(m, callbacks) {
    stop(false);
    cb = callbacks || {};
    on = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!ctx || ctx.state === 'closed') ctx = new AC();
      const resumed = ctx.state === 'suspended' ? ctx.resume() : Promise.resolve();
      // Mikrofon sofort im Tipp-Ereignis anfragen (iPhone verlangt das), Modell parallel laden
      const ready = load(m, s => cb.state && cb.state('load', 0, s));
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      if (!on) {
        stream.getTracks().forEach(t => t.stop());
        stream = null;
        return;
      }
      await resumed;
      await ready;
      if (ctx.state === 'suspended') await ctx.resume();
      if (!on) return stop(false);
      src = ctx.createMediaStreamSource(stream);
      proc = ctx.createScriptProcessor(4096, 1, 1);
      proc.onaudioprocess = ev => {
        if (!on) return;
        onFrame(new Float32Array(ev.inputBuffer.getChannelData(0)));
        ev.outputBuffer.getChannelData(0).fill(0);
      };
      src.connect(proc);
      proc.connect(ctx.destination);
      pre = [];
      seg = null;
      noise = 0.004;
      cb.state && cb.state('listen', pending);
    } catch (e) {
      const c = cb;
      stop(false);
      let msg = (e && e.message) || String(e);
      if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError'))
        msg = 'Mikrofon nicht erlaubt – bitte in den Einstellungen des iPhones/Browsers für diese App freigeben.';
      else if (e && e.name === 'NotFoundError') msg = 'Kein Mikrofon gefunden.';
      c && c.state && c.state('error', 0, msg);
    }
  }
  function stop(keep = true) {
    const was = on;
    on = false;
    if (keep && seg && ctx) flush();
    else {
      seg = null;
      segMs = spMs = silMs = 0;
    }
    pre = [];
    try {
      proc && ((proc.onaudioprocess = null), proc.disconnect());
    } catch (e) {}
    try {
      src && src.disconnect();
    } catch (e) {}
    proc = src = null;
    if (stream) {
      stream.getTracks().forEach(t => t.stop());
      stream = null;
    }
    if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
    if (was && cb && cb.state) cb.state(pending ? 'busy' : 'idle', pending);
  }

  window.IMSWhisper = Object.freeze({
    available: !!(
      MANIFEST &&
      window.indexedDB &&
      window.isSecureContext &&
      window.Worker &&
      navigator.mediaDevices &&
      navigator.mediaDevices.getUserMedia
    ),
    sizes: { base: MANIFEST ? sizeOf('base') : 0, small: MANIFEST ? sizeOf('small') : 0 },
    mb,
    unlock(api) {
      io = api;
      MK = null;
    },
    lock() {
      unload();
      io = null;
      MK = null;
    },
    status,
    download,
    remove,
    wipe,
    load,
    unload,
    start,
    stop,
    get listening() {
      return on;
    },
    get pending() {
      return pending;
    },
    get loadedModel() {
      return wModel;
    }
  });
})();
