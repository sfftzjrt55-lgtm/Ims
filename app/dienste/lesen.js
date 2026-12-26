/* Service Tool – Texterkennung auf dem Gerät: Belege und Blechlisten vom Foto lesen (Tesseract.js 7, ocr/; eine Zeile geändert: Sprachdaten aus dem Speicher statt aus dem Netz).
   Die Dateien kommen nur von der eigenen Adresse, werden einmal geladen und vor jedem Start gegen die Prüfsummen hier geprüft.
   Fotos verlassen das Gerät nie: Die Erkennung läuft in einem Blob-Worker unter den Sicherheitsregeln der Seite, ohne fremde Adressen. */
window.IMSLesen = (() => {
  'use strict';
  const SUM = {
    lib: 'sha384-54/qOfmo6nkx6UdVmZp8rThMYJ1TKt7YYcgxfzE7UvbIM2JguVoD4UNU5URQIrBE',
    worker: 'sha384-Qsq0d2JGkmOZ+bACb+eUX2owNS5mkzEZ1eX2xhkuynhF+fmawj2aFhvZdZdxciPt',
    core: 'sha384-1PHRxr8cs/w6IDh6HZYHEHS+Li9cfjahWYKnioD1xvjs7wZD20qpwhD2+ZvhDmHU',
    deu: 'sha384-srS3CZZowVVBKjNuUvaycD8RSCQCqe0Fgwxf5fZMmWy3qXrA3zEQ3uTsbOM4ezDl'
  };
  const DAT = {
      lib: 'ocr/tesseract.min.js',
      worker: 'ocr/worker.min.js',
      core: 'ocr/tesseract-core-simd-lstm.wasm.js',
      deu: 'ocr/deu.traineddata.gz'
    },
    LAGER = 'ims-ocr-1',
    MB = 6;
  const stimmt = async (b, k) => 'sha384-' + IMSKrypto.b64(await IMSKrypto.hash(b, 'SHA-384')) === SUM[k];
  const lager = () => ('caches' in window ? caches.open(LAGER).catch(() => null) : Promise.resolve(null));
  async function hol(k, meld) {
    const c = await lager(),
      u = DAT[k] + '?' + SUM[k].slice(7, 17);
    if (c) {
      const h = await c.match(u);
      if (h) {
        const b = await h.arrayBuffer();
        if (await stimmt(b, k)) return b;
        await c.delete(u);
      }
    }
    if (meld) meld();
    const r = await fetch(u, { cache: 'no-store' }).catch(() => null);
    if (!r || !r.ok) throw new IMSFehler('Die Texterkennung konnte nicht geladen werden. Sie braucht beim ersten Mal Internet');
    const b = await r.arrayBuffer();
    if (!(await stimmt(b, k))) throw new IMSFehler('Die Texterkennung ist beschädigt angekommen und wurde nicht gestartet');
    if (c)
      try {
        await c.put(u, new Response(b.slice(0)));
      } catch (e) {}
    return b;
  }
  async function bereit() {
    const c = await lager();
    if (!c) return false;
    for (const k in DAT) if (!(await c.match(DAT[k] + '?' + SUM[k].slice(7, 17)))) return false;
    return true;
  }
  let W = null,
    laed = null,
    ruhe = 0;
  async function start(meld) {
    clearTimeout(ruhe);
    if (W) return W;
    return (
      laed ||
      (laed = (async () => {
        const B = {};
        let i = 0;
        for (const k in DAT) {
          B[k] = await hol(k, () => meld && meld('Lade Texterkennung, Teil ' + ++i + ' von 4 …'));
        }
        meld && meld('Starte Texterkennung …');
        const url = b => URL.createObjectURL(new Blob([b], { type: 'text/javascript' }));
        if (!window.Tesseract)
          await new Promise((a, z) => {
            const s = document.createElement('script'),
              u = url(B.lib);
            s.src = u;
            s.onload = () => {
              URL.revokeObjectURL(u);
              a();
            };
            s.onerror = () => z(new IMSFehler('Die Texterkennung lässt sich in diesem Browser nicht starten'));
            document.head.append(s);
          });
        const wu = url(B.worker),
          cu = url(B.core);
        W = await Promise.race([
          Tesseract.createWorker([{ code: 'deu', data: new Uint8Array(B.deu) }], 1, {
            workerPath: wu,
            corePath: cu + '#.js',
            workerBlobURL: false,
            cacheMethod: 'none',
            logger: () => {},
            errorHandler: () => {}
          }),
          new Promise((_, z) => setTimeout(() => z(new IMSFehler('Die Texterkennung startet auf diesem Gerät nicht')), 45000))
        ]);
        URL.revokeObjectURL(wu);
        URL.revokeObjectURL(cu);
        return W;
      })().finally(() => (laed = null)))
    );
  }
  function ende() {
    clearTimeout(ruhe);
    const w = W;
    W = null;
    if (w) w.terminate().catch(() => {});
  }
  // Schatten und Falten ausgleichen: jedes Feld durch die Helligkeit seiner Umgebung teilen
  async function aufbereiten(bytes, kl) {
    const bmp = await createImageBitmap(new Blob([bytes])),
      z = Math.min(2.2, Math.max(1, 1700 / Math.max(bmp.width, bmp.height))) * (kl || 1),
      w = Math.round(bmp.width * z),
      h = Math.round(bmp.height * z),
      c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.drawImage(bmp, 0, 0, w, h);
    const D = g.getImageData(0, 0, w, h),
      d = D.data,
      G = new Uint8Array(w * h);
    for (let i = 0, j = 0; j < G.length; i += 4, j++) G[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
    const k = Math.max(8, Math.round(Math.max(w, h) / 60)),
      kw = Math.ceil(w / k) + 1,
      kh = Math.ceil(h / k) + 1,
      M = new Float32Array(kw * kh);
    for (let y = 0; y < kh; y++)
      for (let x = 0; x < kw; x++) {
        const H = new Uint16Array(32);
        let n = 0;
        for (let b = y * k; b < Math.min(h, y * k + k); b += 2)
          for (let a = x * k; a < Math.min(w, x * k + k); a += 2) {
            H[G[b * w + a] >> 3]++;
            n++;
          }
        let s = 0,
          q = 31;
        for (; q > 0; q--) {
          s += H[q];
          if (s > n * 0.25) break;
        }
        M[y * kw + x] = n ? q * 8 + 7 : 255;
      }
    // Alles außerhalb des Papiers (dunkler Rand, vom Bildrand aus erreichbar) wird weiß, samt einem Feld Abstand
    const S9 = [...M].sort((a, b) => a - b)[Math.floor(M.length * 0.9)],
      aus = new Uint8Array(M.length),
      st = [];
    for (let y = 0; y < kh; y++) for (let x = 0; x < kw; x++) if (!x || !y || x >= kw - 2 || y >= kh - 2) st.push(y * kw + x);
    while (st.length) {
      const i = st.pop();
      if (aus[i] || M[i] > S9 * 0.56) continue;
      aus[i] = 1;
      const x = i % kw,
        y = (i / kw) | 0;
      if (x) st.push(i - 1);
      if (x < kw - 1) st.push(i + 1);
      if (y) st.push(i - kw);
      if (y < kh - 1) st.push(i + kw);
    }
    const naus = aus.reduce((s, v) => s + v, 0),
      R = new Uint8Array(M.length);
    if (naus < M.length * 0.75)
      for (let i = 0; i < aus.length; i++)
        if (aus[i]) {
          const x = i % kw,
            y = (i / kw) | 0;
          for (let b = -1; b <= 1; b++)
            for (let a = -1; a <= 1; a++) if (x + a >= 0 && x + a < kw && y + b >= 0 && y + b < kh) R[(y + b) * kw + x + a] = 1;
        }
    const F = new Float32Array(M.length);
    for (let y = 0; y < kh; y++)
      for (let x = 0; x < kw; x++) {
        let s = 0,
          n = 0;
        for (let b = -1; b <= 1; b++)
          for (let a = -1; a <= 1; a++) {
            const q = M[(y + b) * kw + x + a];
            if (y + b >= 0 && y + b < kh && x + a >= 0 && x + a < kw) {
              s += q;
              n++;
            }
          }
        F[y * kw + x] = s / n;
      }
    for (let y = 0, j = 0, i = 0; y < h; y++) {
      const fy = Math.min(kh - 1.001, Math.max(0, y / k - 0.5)),
        y0 = fy | 0,
        ty = fy - y0;
      for (let x = 0; x < w; x++, j++, i += 4) {
        const fx = Math.min(kw - 1.001, Math.max(0, x / k - 0.5)),
          x0 = fx | 0,
          tx = fx - x0,
          o = y0 * kw + x0,
          b = (F[o] * (1 - tx) + F[o + 1] * tx) * (1 - ty) + (F[o + kw] * (1 - tx) + F[o + kw + 1] * tx) * ty,
          v = R[((y / k) | 0) * kw + ((x / k) | 0)] ? 255 : Math.max(0, Math.min(255, (G[j] / Math.max(40, b) - 0.45) * 510));
        d[i] = d[i + 1] = d[i + 2] = v;
      }
    }
    g.putImageData(D, 0, 0);
    return c;
  }
  async function lies(bytes, meld, modus, kl) {
    const w = await start(meld);
    meld && meld('Lese das Foto …');
    const c = await aufbereiten(bytes, kl);
    await w.setParameters({ tessedit_pageseg_mode: modus || '4', preserve_interword_spaces: '0' });
    const r = await w.recognize(c, { rotateAuto: true }, { text: true });
    c.width = c.height = 0;
    clearTimeout(ruhe);
    ruhe = setTimeout(ende, 90000);
    return { t: r.data.text || '', c: r.data.confidence || 0 };
  }

  // Tabelle vom Foto: Wörter nach Höhe zu Zeilen und nach Abstand zu Zellen fügen
  async function zeilen(bytes, meld) {
    const w = await start(meld);
    clearTimeout(ruhe);
    meld && meld('Lese das Foto …');
    const c = await aufbereiten(bytes);
    await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '0' });
    const r = await w.recognize(c, { rotateAuto: true }, { text: true, blocks: true });
    c.width = c.height = 0;
    clearTimeout(ruhe);
    ruhe = setTimeout(ende, 90000);
    const W1 = [];
    for (const b of r.data.blocks || [])
      for (const p of b.paragraphs || [])
        for (const l of p.lines || [])
          for (const q of l.words || []) {
            const t = q.text.replace(/^[|\[\]{}_—]+|[|\[\]{}_—]+$/g, '');
            if (!/[\p{L}\p{N}]/u.test(t)) continue;
            W1.push({ x: q.bbox.x0, w: q.bbox.x1 - q.bbox.x0, y: (q.bbox.y0 + q.bbox.y1) / 2, h: q.bbox.y1 - q.bbox.y0, t, c: q.confidence });
          }
    const S1 = W1.map(q => q.h).sort((a, b) => a - b),
      h = S1[S1.length >> 1] || 20,
      L = [];
    for (const q of W1.sort((a, b) => a.y - b.y)) {
      const l = L.find(z => Math.abs(z.y - q.y) < h * 0.6);
      if (l) l.it.push(q);
      else L.push({ y: q.y, it: [q] });
    }
    const R = L.map(l => {
      const Z = [];
      for (const q of l.it.sort((a, b) => a.x - b.x)) {
        const z = Z[Z.length - 1];
        if (z && q.x - z.x - z.w < h * 0.95) {
          z.t += ' ' + q.t;
          z.w = q.x + q.w - z.x;
        } else Z.push({ x: q.x, w: q.w, t: q.t });
      }
      return Z;
    });
    return { R, un: W1.filter(q => q.c < 75).map(q => q.t) };
  }

  // Die Summe allein noch einmal lesen: Vor einem Betrag mit großer Lücke erfindet die Erkennung sonst manchmal eine Ziffer
  async function nurZahl(w, c, B, v) {
    const T = [];
    for (const b of B || [])
      for (const p of b.paragraphs || [])
        for (const l of p.lines || [])
          for (const q of l.words || []) {
            const m = new RegExp(BET).exec(q.text);
            if (m && Math.abs(zahl(m[0]) - v) < 0.005) T.push(q.bbox);
          }
    const b = T[T.length - 1] || null;
    if (!b) return null;
    const g = c.getContext('2d', { willReadFrequently: true }),
      x0 = Math.max(0, b.x0 - 4),
      y0 = Math.max(0, b.y0 - 6),
      bw = Math.min(c.width - x0, b.x1 - b.x0 + 10),
      bh = Math.min(c.height - y0, b.y1 - b.y0 + 12);
    if (bw < 8 || bh < 8) return null;
    const D = g.getImageData(x0, y0, bw, bh).data,
      voll = x => {
        let n = 0;
        for (let y = 0; y < bh; y++) if (D[(y * bw + x) * 4] < 110) n++;
        return n >= Math.max(2, bh * 0.06);
      };
    let a = 0,
      e = bw - 1;
    while (a < e && !voll(a)) a++;
    while (e > a && !voll(e)) e--;
    const n = document.createElement('canvas'),
      r = Math.round(bh * 0.6);
    n.width = e - a + 1 + 2 * r;
    n.height = bh + 2 * r;
    const h = n.getContext('2d');
    h.fillStyle = '#fff';
    h.fillRect(0, 0, n.width, n.height);
    h.drawImage(c, x0 + a, y0, e - a + 1, bh, r, r, e - a + 1, bh);
    await w.setParameters({ tessedit_pageseg_mode: '7' });
    const t = (await w.recognize(n, {}, { text: true })).data.text || '',
      m = new RegExp(BET).exec(t.replace(/[^\d.,\s]/g, ' ').trim());
    return m ? zahl(m[0]) : null;
  }
  async function belegFoto(bytes, heute, meld) {
    const w = await start(meld);
    clearTimeout(ruhe);
    const lesen = async (modus, kl) => {
      const c = await aufbereiten(bytes, kl);
      await w.setParameters({ tessedit_pageseg_mode: modus, preserve_interword_spaces: '0' });
      const r = await w.recognize(c, {}, { text: true, blocks: true }),
        o = beleg(r.data.text || '', heute);
      o.z = o.b == null ? null : await nurZahl(w, c, r.data.blocks, o.b);
      c.width = c.height = 0;
      return o;
    };
    meld && meld('Lese das Foto …');
    const a = await lesen('4');
    meld && meld('Prüfe noch einmal …');
    const z = await lesen('6', 0.62);
    clearTimeout(ruhe);
    ruhe = setTimeout(ende, 90000);
    for (const k of ['w', 'd', 'n', 'a']) a[k] = a[k] || z[k];
    const S = [a.z, z.z, a.b, z.b].filter(v => v != null),
      n = v => S.filter(q => Math.abs(q - v) < 0.005).length;
    if (!S.length) return a;
    const best = a.z != null && z.z != null && Math.abs(a.z - z.z) < 0.005 ? a.z : [...S].sort((p, q) => n(q) - n(p))[0],
      and = S.find(v => Math.abs(v - best) > 0.005);
    a.sicher = S.length === 4 && and == null;
    a.b = best;
    if (and != null) a.b2 = and;
    return a;
  }
  // ---------- Beleg: Summe, Währung, Datum, Anbieter ----------
  const BET = "(?:\\d{1,3}(?:[.\\s’']\\d{3})+|\\d{1,6})\\s?[.,]\\s?\\d{2}(?!\\d)",
    zahl = s => {
      s = s.replace(/[\s’']/g, '');
      const m = /^(.*)[.,](\d{2})$/.exec(s);
      return m ? +(m[1].replace(/[.,]/g, '') + '.' + m[2]) : NaN;
    };
  function beleg(text, heute) {
    const L = text
        .split('\n')
        .map(l => l.replace(/[|_]+/g, ' ').replace(/\s+/g, ' ').trim())
        .filter(Boolean),
      o = { b: null, w: '', d: '', n: '', a: '', sicher: false, L },
      re = new RegExp(BET, 'g'),
      K = [];
    L.forEach((l, i) => {
      const z = l
        .replace(/\d{1,2}[.,:]\d{2}\s*(uhr)\b/gi, '')
        .replace(/\b\d{1,2}\.\s?\d{1,2}\.\s?(\d{4}|\d{2})\b/g, ' ')
        .replace(/\d{1,2}:\d{2}(:\d{2})?/g, ' ');
      let p = 0;
      if (
        /zu\s*zahlen|zahlbetrag|gesamt\s*betrag|gesamt\s*summe|end\s*(betrag|summe)|rechnungs\s*betrag|grand total|total due|amount due|total amount/i.test(
          z
        )
      )
        p = 5;
      else if (/\b(summe|gesamt|total|totale|somme|betrag|suma)\b/i.test(z)) p = 4;
      else if (/\b(brutto|kartenzahlung|visa|mastercard|maestro|girocard|ec[- ]?karte|kreditkarte|card)\b/i.test(z)) p = 2.5;
      if (
        /netto|mwst|ust\b|u\.?st|steuer|\bvat\b|\btax\b|rückgeld|rueckgeld|gegeben|change|zwischen|subtotal|sub total|rabatt|trinkgeld|\btip\b/i.test(
          z
        )
      )
        p = p >= 5 ? 3 : -1;
      let T = [...z.matchAll(re)].map(m => zahl(m[0]));
      if (!T.length && p >= 4 && L[i + 1]) T = [...L[i + 1].matchAll(re)].map(m => zahl(m[0])).slice(0, 1);
      for (const v of T) if (v > 0 && v < 100000) K.push({ v, p, i, mx: Math.max(...T) });
    });
    if (K.length) {
      const mx = Math.max(...K.map(k => k.p)),
        B = K.filter(k => k.p === mx),
        v = mx >= 2.5 ? Math.max(...B.map(k => k.v)) : Math.max(...K.map(k => k.v));
      o.b = v;
      o.sicher = (mx >= 4 && K.filter(k => Math.abs(k.v - v) < 0.005).length > 1) || mx >= 5;
    }
    const T = text;
    o.w = /€|\beur\b|\beuro\b/i.test(T)
      ? 'EUR'
      : /\bchf\b|\bsfr\b/i.test(T)
        ? 'CHF'
        : /£|\bgbp\b/i.test(T)
          ? 'GBP'
          : /\bpln\b|\bzł/i.test(T)
            ? 'PLN'
            : /\bczk\b|\bkč/i.test(T)
              ? 'CZK'
              : /\bsek\b/i.test(T)
                ? 'SEK'
                : /\bdkk\b/i.test(T)
                  ? 'DKK'
                  : /\bnok\b/i.test(T)
                    ? 'NOK'
                    : /\bhuf\b/i.test(T)
                      ? 'HUF'
                      : /\bron\b/i.test(T)
                        ? 'RON'
                        : /\btry\b|₺/i.test(T)
                          ? 'TRY'
                          : /\binr\b|₹/i.test(T)
                            ? 'INR'
                            : /\bcny\b|\brmb\b|¥/i.test(T)
                              ? 'CNY'
                              : /\$|\busd\b/i.test(T)
                                ? 'USD'
                                : '';
    const h = heute ? new Date(heute + 'T12:00') : new Date(),
      D = [];
    for (const m of T.matchAll(/\b(\d{1,2})\s?[.\/-]\s?(\d{1,2})\s?[.\/-]\s?(20\d{2}|\d{2})\b/g))
      D.push([m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]]);
    for (const m of T.matchAll(/\b(20\d{2})[-.\/](\d{2})[-.\/](\d{2})\b/g)) D.push([+m[1], +m[2], +m[3]]);
    for (const [y, m, d] of D) {
      const t = new Date(y, m - 1, d, 12);
      if (t.getMonth() === m - 1 && t.getDate() === d && t - h < 864e5 * 1.5 && h - t < 864e5 * 400) {
        o.d = y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        break;
      }
    }
    o.n = (
      L.slice(0, 8).find(
        l =>
          (l.match(/[a-zäöüß]/gi) || []).length >= 4 &&
          (l.match(/[a-zäöüß]/gi) || []).length > l.length * 0.55 &&
          !/^(rechnung|quittung|beleg|kundenbeleg|kassenbon|receipt|invoice|herzlich|willkommen|datum|tel)/i.test(l)
      ) || ''
    )
      .replace(/^[^\p{L}\d]+|[^\p{L}\d.)&]+$/gu, '')
      .slice(0, 60);
    const AR = [
        [/hotel|pension|übernachtung|gasthof|zimmer|logis|city tax|bettensteuer/i, 'Hotel'],
        [/diesel|super e|tankstelle|\baral\b|\bshell\b|\besso\b|\bjet\b|\bliter\b|zapfs/i, 'Tanken'],
        [/\btaxi\b|\buber\b/i, 'Taxi'],
        [/park(haus|platz|schein|gebühr|ing)|parkdauer/i, 'Parken'],
        [/deutsche bahn|\bdb\b.*(ticket|fern)|fahrkarte|fahrschein|\bbvg\b|\brmv\b|zugticket/i, 'Bahn'],
        [/mietwagen|\bsixt\b|\bavis\b|europcar|\bhertz\b|enterprise/i, 'Mietwagen'],
        [/maut|\btoll\b|autobahngebühr|vignette/i, 'Maut'],
        [/boarding|\bflug|airline|lufthansa|eurowings|ryanair/i, 'Flug']
      ],
      oben = L.slice(0, 2).join('\n');
    o.a = (AR.find(([r]) => r.test(oben)) || AR.find(([r]) => r.test(T)) || [])[1] || '';
    return o;
  }
  // ---------- Blechliste: Zeilen aus Blechnummer und Dicke ----------
  function bleche(text) {
    const o = [];
    for (let l of text.split('\n')) {
      l = l
        .replace(/[|\[\]{}=»«~]+/g, ' ')
        .replace(/(\d)\s?([.,])\s(\d)/g, '$1$2$3')
        .replace(/(\d[.,]\s?\d{1,4}(?:\s*(?:µm|μm|um|mm|my))?)(?:\s+\S)?\s*[.;:]*\s*$/, '$1')
        .replace(/^\s*(?:\S\s+)(?=\S{4,}\s)/, '')
        .replace(/\s+/g, ' ')
        .trim();
      const m =
        /([A-Za-zÄÖÜ][A-Za-z0-9ÄÖÜäöü]{0,8}(?:\s?[-–—_.\/]\s?[A-Za-z0-9ÄÖÜäöü]{1,8}){0,4}|\b\d{3,6}\b)\s*[:;.]?\s+(?:.*?\s)?(\d{1,5}(?:\s?[.,]\s?\d{1,4})?)\s*(µm|μm|um|pm|mm|my)?\s*$/.exec(
          l
        );
      if (!m || !/\d/.test(m[1])) continue;
      const id = m[1].replace(/\s*[-–—]\s*/g, '-').replace(/\s*([_.\/])\s*/g, '$1');
      o.push([id, m[2].replace(/\s/g, '').replace('.', ','), m[3] === 'mm' ? 'mm' : m[3] ? 'µm' : '']);
    }
    // Gleicher Anfang, nur anders groß geschrieben: die häufigste Schreibweise gilt für alle
    const Z = {},
      vor = i => /^(.*?)(\d+)$/.exec(i);
    for (const x of o) {
      const q = vor(x[0]);
      if (q && q[1]) {
        const k = q[1].toLowerCase();
        (Z[k] = Z[k] || {})[q[1]] = (Z[k][q[1]] || 0) + 1;
      }
    }
    for (const x of o) {
      const q = vor(x[0]);
      if (q && q[1]) {
        const B = Object.entries(Z[q[1].toLowerCase()]).sort((a, b) => b[1] - a[1]);
        x[0] = B[0][0] + q[2];
      }
    }
    return o;
  }
  return { bereit, lies, zeilen, belegFoto, beleg, bleche, ende, MB, SUM };
})();
