/* IMS IBN & Bericht – Whisper-Worker (läuft komplett auf dem Gerät).
   Wird nicht direkt geladen: whisper.js prüft diese Datei per SHA-256 und startet sie aus dem Speicher.
   Der Worker hat keinen Netzzugang: Alle Dateien bekommt er geprüft und entschlüsselt von der App. */
const block = () => Promise.reject(new Error('Netzzugriff im Sprach-Worker gesperrt'));
self.fetch = block;
try { self.XMLHttpRequest = undefined; self.WebSocket = undefined; self.EventSource = undefined; self.importScripts = () => { throw new Error('gesperrt') }; } catch (e) {}

let asr = null, files = null;
// typische Whisper-„Halluzinationen“ bei Stille oder Rauschen (nur wenn der ganze Abschnitt so lautet)
const BAD = /^(.*untertitel.*|.*amara\.org.*|copyright.*|.*\bzdf\b.*|vielen dank( für(s)? (ihre aufmerksamkeit|zuschauen|zuhören))?|danke( schön)?|tschüss|bis zum nächsten mal|♪.*|\W*)[.!]?$/i;

self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'init') {
    try {
      const T = await import(m.tUrl);
      const env = T.env;
      files = m.files;
      env.allowLocalModels = false;
      env.allowRemoteModels = true;                 // „remote“ heißt hier: aus dem Speicher der App, siehe env.fetch
      env.remoteHost = 'https://ims.invalid/';      // Adresse wird nie aufgerufen
      env.remotePathTemplate = '{model}/';
      env.useBrowserCache = false; env.useFSCache = false; env.useCustomCache = false; env.useWasmCache = false;
      env.fetch = async (url) => {
        const u = String(url);
        const k = Object.keys(files).find(k => u.endsWith('/' + k));
        if (!k) return new Response(null, { status: 404, statusText: 'Not Found' });
        const body = files[k];
        if (k.endsWith('.onnx')) delete files[k];  // große Dateien nur einmal im Speicher halten
        return new Response(body, { status: 200, headers: { 'content-type': 'application/octet-stream', 'content-length': String(body.byteLength) } });
      };
      const w = env.backends.onnx.wasm;
      w.wasmPaths = { mjs: m.mjsUrl };
      w.wasmBinary = m.wasm;
      w.numThreads = 1;
      w.proxy = false;
      asr = await T.pipeline('automatic-speech-recognition', 'ims/' + m.model, { dtype: 'q8', device: 'wasm' });
      files = null; w.wasmBinary = undefined;
      // kurzer Probelauf, damit der erste echte Satz nicht extra warten muss
      try { await asr(new Float32Array(16000), { language: 'german', task: 'transcribe' }); } catch (x) {}
      self.postMessage({ type: 'ready' });
    } catch (err) {
      self.postMessage({ type: 'error', msg: String(err && err.message || err) });
    }
  } else if (m.type === 'asr') {
    try {
      const out = await asr(m.audio, { language: 'german', task: 'transcribe', return_timestamps: false });
      let t = String(out && out.text || '').replace(/\s+/g, ' ').trim();
      if (BAD.test(t)) t = '';
      self.postMessage({ type: 'text', id: m.id, text: t });
    } catch (err) {
      self.postMessage({ type: 'text', id: m.id, text: '', msg: String(err && err.message || err) });
    }
  }
};
