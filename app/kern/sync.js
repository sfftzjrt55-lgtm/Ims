/* Service Tool – Abgleich zwischen Handy und Laptop über den eigenen App-Ordner in Dropbox.
   Standardmäßig aus. Alles wird auf dem Gerät mit AES-256-GCM verschlüsselt, auch die Dateinamen sind nur Prüfwerte.
   Verschlüsselung und Paketformat: krypto.js, Regeln: sicherheit/THREAT-MODEL.md. Diese Datei kennt keine Oberfläche, sie bekommt alles über attach().
   Je Speicherschlüssel eine Datei; geänderte Einträge werden mit dem letzten gemeinsamen Stand (Basis) zusammengeführt. */
(() => {
  'use strict';
  // App-Schlüssel der Dropbox-App (öffentlich, kein Geheimnis: Anmeldung läuft mit PKCE ohne App-Secret)
  const APP = 'wak91imkzd4ta21';
  const API = 'https://api.dropboxapi.com/',
    CON = 'https://content.dropboxapi.com/2/files/',
    SEITE = location.origin + location.pathname.replace(/index\.html$/, '');
  const K = IMSKrypto,
    WA = IMSWache,
    te = new TextEncoder(),
    { hex, b64, ub64, url64 } = K,
    rnd = K.zufall;
  // Genau die Rechte, die der Abgleich braucht: eigene Dateien im App-Ordner und die Adresse des Kontos für die Anzeige
  const RECHTE = 'account_info.read files.metadata.read files.content.read files.content.write',
    DATEI_MAX = 250 * 1048576;

  // ---------- Zusammenführen ----------
  // Gleicher Inhalt ergibt immer denselben Text, egal in welcher Reihenfolge die Felder stehen
  const canon = o => {
    if (o === undefined) return '';
    if (o === null || typeof o !== 'object') return JSON.stringify(o);
    if (Array.isArray(o)) return '[' + o.map(x => (x === undefined ? 'null' : canon(x))).join(',') + ']';
    return (
      '{' +
      Object.keys(o)
        .filter(k => o[k] !== undefined)
        .sort()
        .map(k => JSON.stringify(k) + ':' + canon(o[k]))
        .join(',') +
      '}'
    );
  };
  const eq = (a, b) => a === b || canon(a) === canon(b),
    leer = v => v == null || v === '' || (Array.isArray(v) && !v.length),
    obj = v => !!v && typeof v === 'object' && !Array.isArray(v),
    mitId = a => a.every(x => obj(x) && typeof x.id === 'string');
  // c: neu 'l'|'r' (wer bei stillen Feldern gewinnt), frag(pfad), wahl{pfad:'l'|'r'|'b'}, K offene Widersprüche
  function mrg(b, l, r, p, c) {
    if (eq(l, r)) return l;
    if (eq(l, b)) return r;
    if (eq(r, b)) return l;
    if (l === undefined) return r;
    if (r === undefined) return l; // gelöscht gegen geändert: geändert bleibt
    if (b === undefined && leer(l) !== leer(r)) return leer(l) ? r : l;
    if (obj(l) && obj(r) && !/^(sig|kd|sc|gps)$/.test(p[p.length - 1])) {
      const B = obj(b) ? b : {},
        o = {};
      // Ein automatisch eingesetzter Text ist keine Eingabe: die echte Eingabe gewinnt
      if (p[0] === 'ans' && p.length === 2 && !eq(l.text, r.text) && !eq(l.text, B.text) && !eq(r.text, B.text)) {
        // Tabellenzeilen entstehen wieder aus dem gewählten Text
        l = { ...l };
        r = { ...r };
        for (const x of [l, r]) {
          delete x.rows;
          delete x.gbad;
        }
        const al = l.auto != null && l.auto === l.text,
          ar = r.auto != null && r.auto === r.text;
        if (al !== ar) c = { ...c, wahl: { ...c.wahl, [[...p, 'text'].join('/')]: { w: al ? 'r' : 'l' } } };
        if (al !== ar) delete (al ? l : r).auto;
      }
      for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
        const v = mrg(B[k], l[k], r[k], [...p, k], c);
        if (v !== undefined) o[k] = v;
      }
      return o;
    }
    if (Array.isArray(l) && Array.isArray(r)) {
      const B = Array.isArray(b) ? b : [];
      if (mitId(l) && mitId(r) && mitId(B)) {
        const M = a => new Map(a.map(x => [x.id, x])),
          mb = M(B),
          ml = M(l),
          mr = M(r),
          nur = eq(
            l.map(x => x.id),
            B.map(x => x.id)
          ),
          A = nur ? r : l,
          Z = nur ? l : r,
          F = A.map(x => x.id);
        Z.forEach((x, i) => {
          if (!F.includes(x.id)) {
            const v = i ? F.indexOf(Z[i - 1].id) : -1;
            F.splice(v + 1, 0, x.id);
          }
        });
        return F.map(id => mrg(mb.get(id), ml.get(id), mr.get(id), [...p, id], c)).filter(x => x !== undefined);
      }
      if ([...l, ...r, ...B].every(x => typeof x === 'string')) {
        const aus = l.filter(x => r.includes(x) || !B.includes(x));
        for (const x of r) if (!aus.includes(x) && !B.includes(x)) aus.push(x);
        return aus;
      }
      if (l.length === r.length && (!Array.isArray(b) || b.length === l.length) && p[0] === 'ans')
        return l.map((x, i) => {
          const v = mrg(B[i] === null ? undefined : B[i], x, r[i], [...p, String(i)], c);
          return v === undefined ? null : v;
        });
    }
    const q = p.join('/'),
      W = c.wahl[q],
      w = W && (!W.h || W.h === canon([l, r])) ? W.w : '';
    if (w) return w === 'b' && typeof l === 'string' && typeof r === 'string' ? l + '\n' + r : w === 'r' ? r : l;
    if (c.frag(p)) {
      c.K.push({ p, l, r });
      return l;
    }
    return c.neu === 'l' ? l : r;
  }

  // ---------- Was abgeglichen wird ----------
  const JS = /^(wsp|zeit|lib|doc:|al:|hi:)/,
    BIN = /^(dt:|f:|o:|x:|fo:|lb:|zp:)/,
    mit = k => typeof k === 'string' && (JS.test(k) || BIN.test(k));
  // Bleibt auf jedem Gerät für sich: was gerade offen ist, Ordner am Laptop, Datum der Sicherung
  const EIGEN = { wsp: ['act', 'abl', 'ablS', 'ablAus', 'ablB', 'ablJ', 'bak', 'bakX', 'arf', 'pmX'], zeit: ['act'], doc: ['idx', 'set'] };
  const art = k => (k.startsWith('doc:') ? 'doc' : k),
    ohne = (k, o) => {
      const E = EIGEN[art(k)];
      if (!E || !o) return o;
      const x = { ...o };
      for (const f of E) delete x[f];
      return x;
    },
    zurueck = (k, m, l, r) => {
      const E = EIGEN[art(k)];
      if (!E) return m;
      const x = { ...m },
        q = l || r || {};
      for (const f of E) if (q[f] !== undefined && f !== 'set') x[f] = q[f];
      return x;
    };
  // Nur bei echten Eingaben wird gefragt, alles andere entscheidet der neuere Stand
  const FRAG = {
    doc: p => p[0] === 'ans' && /^(text|check|vals)$/.test(p[2]),
    zeit: p => p[0] === 'list' && p[2] === 'days' && /^[skxepn]$/.test(p[4]),
    wsp: p => (p[0] === 'plan' && /^(n|v|b|art|anl|prj|auf|o)$/.test(p[2])) || (p[0] === 'list' && p[2] === 'rk' && p.length > 3)
  };
  const fragt = k => FRAG[art(k)] || (() => false);

  // ---------- Zustand ----------
  let H = null,
    Y = null,
    lauf = false,
    noch = false,
    tick = 0,
    spaet = 0,
    st = { s: 'aus', t: '' },
    wart = [],
    wahl = {},
    mod = {},
    namen = new Map(),
    gefragt = '',
    acc = { t: '', bis: 0 },
    macKey = null,
    encKey = null,
    gen = 0;
  const LS = {
    g: k => {
      try {
        return localStorage.getItem(k);
      } catch (e) {
        return null;
      }
    },
    s: (k, v) => {
      try {
        v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
        return true;
      } catch (e) {
        return false;
      }
    }
  };
  // Geänderte Schlüssel stehen als Namen im Browser, damit auch nach einem Absturz nichts vergessen wird
  let D = new Map(
      (() => {
        try {
          return JSON.parse(LS.g('ims-sy-d') || '[]');
        } catch (e) {
          return [];
        }
      })().map(k => [k, 1])
    ),
    dn = 1;
  const dSave = () => {
    const L = [...D.keys()].filter(k => !k.includes('|'));
    /* alte Namen mit Kundendaten nie im Klartext merken */ LS.s('ims-sy-d', L.length ? JSON.stringify(L) : null);
  };
  function mark(k) {
    if (k === 'meta') {
      bald(4000);
      return;
    }
    if (!mit(k) || LS.g('ims-sy-an') !== '1') return;
    const neu = !D.has(k);
    D.set(k, ++dn);
    mod[k] = Date.now();
    if (neu) dSave();
    bald(4000);
  }
  const geraet = () =>
    /iPhone|Android.*Mobile/.test(navigator.userAgent)
      ? 'Handy'
      : /iPad|Android/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
        ? 'Tablet'
        : 'Laptop';
  function sag(s, t) {
    st = { s, t: t || '' };
    H.zeig(st);
  }
  const F = (c, m) => new IMSFehler(m, c);

  // ---------- Dropbox ----------
  async function netz(u, o, mal = 0) {
    let r;
    try {
      r = await fetch(u, { ...o, referrerPolicy: 'no-referrer', credentials: 'omit', cache: 'no-store' });
    } catch (e) {
      throw F('netz', 'Kein Internet');
    }
    if ((r.status === 429 || r.status >= 500) && mal < 4) {
      const w = Math.min(60, +(r.headers.get('retry-after') || 0) || 2 ** mal);
      await new Promise(z => setTimeout(z, w * 1000));
      if (!Y && !H.key()) throw F('zu', '');
      return netz(u, o, mal + 1);
    }
    return r;
  }
  const form = o => new URLSearchParams(o).toString();
  async function token(o) {
    const r = await netz(API + 'oauth2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form({ client_id: APP, ...o })
      }),
      j = await r.json().catch(() => ({}));
    if (!r.ok)
      throw F(
        j.error === 'invalid_grant' ? 'anmelden' : 'dbx',
        j.error === 'invalid_grant' ? 'Die Anmeldung bei Dropbox ist abgelaufen.' : 'Dropbox lehnt die Anmeldung ab.'
      );
    acc = { t: j.access_token, bis: Date.now() + (j.expires_in - 120) * 1000 };
    return j;
  }
  async function ruf(u, o, rt, zwei) {
    if (!acc.t || Date.now() > acc.bis) await token({ grant_type: 'refresh_token', refresh_token: rt || Y.rt });
    const r = await netz(u, { method: 'POST', ...o, headers: { ...o.headers, Authorization: 'Bearer ' + acc.t } });
    if (r.status === 401 && !zwei) {
      acc.t = '';
      return ruf(u, o, rt, true);
    }
    if (r.ok) return r;
    const x = await r.text();
    if (r.status === 401) throw F('anmelden', 'Dropbox verlangt eine neue Anmeldung.');
    if (/insufficient_space/.test(x)) throw F('voll', 'In deinem Dropbox ist kein Platz mehr.');
    if (/conflict/.test(x)) throw F('konflikt', '');
    if (/not_found/.test(x)) throw F('weg', '');
    if (/reset/.test(x)) throw F('reset', '');
    throw F('dbx', 'Dropbox meldet einen Fehler (' + r.status + ').');
  }
  const rpc = async (p, o, rt) =>
    (await ruf(API + '2/' + p, o === null ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) }, rt)).json();
  const hoch = async (n, b, mode, rt) =>
    (
      await ruf(
        CON + 'upload',
        {
          headers: {
            'Content-Type': 'application/octet-stream',
            'Dropbox-API-Arg': JSON.stringify({ path: '/' + n, mode, autorename: false, mute: true })
          },
          body: b
        },
        rt
      )
    ).json();
  const runter = async (p, rt, max = DATEI_MAX) => {
    const r = await ruf(CON + 'download', { headers: { 'Dropbox-API-Arg': JSON.stringify({ path: p }) } }, rt);
    if (+(r.headers.get('content-length') || 0) > max)
      throw F('gross', 'Eine Datei in Dropbox ist ungewöhnlich groß und wurde nicht geladen. Es wurde nichts verändert.');
    const b = new Uint8Array(await r.arrayBuffer());
    if (b.length > max) throw F('gross', 'Eine Datei in Dropbox ist ungewöhnlich groß und wurde nicht geladen. Es wurde nichts verändert.');
    return b;
  };

  // ---------- Verschlüsselung für Dropbox ----------
  async function schluessel(raw) {
    const k = await K.abgleich(raw);
    K.leeren(raw);
    encKey = k.daten;
    macKey = k.namen;
    namen = new Map();
  }
  async function nam(k) {
    let n = namen.get(k);
    if (!n) {
      n = await K.dateiname(macKey, k);
      namen.set(k, n);
    }
    return n;
  }
  const hash = async b => hex(await K.hash(b)).slice(0, 32),
    hashJ = o => hash(te.encode(canon(o)));
  // Zähler: steigt mit jeder Fassung einer Datei. Daran erkennt jedes Gerät, wenn eine ältere Fassung zurückgelegt wurde
  const zahl = n => Math.max(((Y.st[n] || {}).c || (Y.tot || {})[n] || 0) + 1, Date.now());
  const pack = async (k, b, t, c) => K.paket(encKey, await nam(k), { k, t, g: geraet(), c }, b);
  const ALTER = () =>
    F(
      'alt',
      'In Dropbox liegt eine ältere Fassung als zuletzt. Der Abgleich hat angehalten, hier wurde nichts verändert. Hast du in Dropbox selbst etwas wiederhergestellt? Dann trenne den Abgleich und verbinde neu.'
    );
  async function auspack(n, a) {
    const s = Y.st[n] || {},
      x = await K.auspacken(encKey, n, a, !s.c && !(Y.tot || {})[n]).catch(e => {
        throw e.c === 'K-ECHT' || e.c === 'K-FORM'
          ? F('dbx', 'Eine Datei in Dropbox ist beschädigt. Auf diesem Gerät wurde nichts verändert.')
          : e;
      }),
      h = x.h;
    if (
      !h ||
      typeof h.k !== 'string' ||
      h.k.length > 600 ||
      !mit(h.k) ||
      (await nam(h.k)) !== n ||
      (h.t != null && !Number.isFinite(h.t)) ||
      (x.v === 2 && !(Number.isSafeInteger(h.c) && h.c > 0))
    )
      throw F('dbx', 'Eine Datei in Dropbox passt nicht zur App. Es wurde nichts verändert.');
    const c = x.v === 2 ? h.c : 0,
      da = s.c || (Y.tot || {})[n] || 0;
    return { k: h.k, t: +h.t || 0, g: /^(Handy|Tablet|Laptop)$/.test(h.g) ? h.g : 'Anderes Gerät', c, b: x.b, alt: !!da && c <= da };
  }

  // ---------- Anmelden ----------
  async function start(hand) {
    const v = url64(rnd(48)),
      s = url64(rnd(16)),
      q = {
        client_id: APP,
        response_type: 'code',
        scope: RECHTE,
        code_challenge: url64(await K.hash(te.encode(v))),
        code_challenge_method: 'S256',
        token_access_type: 'offline',
        state: s
      };
    if (!hand) q.redirect_uri = SEITE;
    LS.s('ims-dbx', JSON.stringify({ v, s, hand: !!hand, at: Date.now() }));
    return 'https://www.dropbox.com/oauth2/authorize?' + form(q);
  }
  // Rückkehr von Dropbox: Code sofort aus der Adresse nehmen
  let code = '',
    fremd = '';
  {
    const q = new URLSearchParams(location.search);
    if (q.has('code') || q.has('error')) {
      let p = null;
      try {
        p = JSON.parse(LS.g('ims-dbx'));
      } catch (e) {}
      if (q.get('code')) {
        if (p && p.s === q.get('state')) code = q.get('code');
        else fremd = q.get('code');
      } else LS.s('ims-dbx', null);
      history.replaceState(null, '', location.pathname);
    } else {
      let p = null;
      try {
        p = JSON.parse(LS.g('ims-dbx'));
      } catch (e) {}
      if (p && Date.now() - p.at > 15 * 60000) LS.s('ims-dbx', null);
    }
  }
  async function einloesen(c) {
    let p = null;
    try {
      p = JSON.parse(LS.g('ims-dbx'));
    } catch (e) {}
    if (!p || Date.now() - p.at > 15 * 60000) {
      LS.s('ims-dbx', null);
      throw F('dbx', 'Die Anmeldung hat zu lange gedauert. Bitte noch einmal starten.');
    }
    const j = await token({
      grant_type: 'authorization_code',
      code: c.trim(),
      code_verifier: p.v,
      ...(p.hand ? {} : { redirect_uri: SEITE })
    });
    LS.s('ims-dbx', null);
    if (!j.refresh_token) throw F('dbx', 'Dropbox hat keine dauerhafte Freigabe erteilt.');
    let mail = '';
    try {
      mail = (await rpc('users/get_current_account', null, j.refresh_token)).email || '';
    } catch (e) {}
    let T = null;
    try {
      T = WA.json(await runter('/tresor.json', j.refresh_token, 8192), { max: 8192, streng: true });
    } catch (e) {
      if (e.c !== 'weg') throw e;
    }
    return { rt: j.refresh_token, mail, T };
  }
  async function verbinden(a, pw) {
    let raw;
    if (a.T) raw = await K.tresorAuf(a.T, pw);
    else {
      raw = rnd(32);
      try {
        await hoch('tresor.json', te.encode(JSON.stringify(await K.tresorNeu(pw, raw))), { '.tag': 'add' }, a.rt);
      } catch (e) {
        if (e.c === 'konflikt') throw F('dbx', 'Ein anderes Gerät hat den Abgleich gerade eingerichtet. Bitte noch einmal verbinden.');
        throw e;
      }
    }
    if (!H.key()) throw F('zu', '');
    const K64 = b64(raw);
    await schluessel(raw);
    Y = { v: 1, rt: a.rt, mail: a.mail, K: K64, tot: {}, f2: a.T ? 0 : 1, cur: '', rem: {}, st: {}, voll: true, neu: !!a.T, last: 0 };
    await H.putJ('sy', Y);
    LS.s('ims-sy-an', '1');
    gen++;
    runde();
  }
  async function trennen(auch) {
    gen++;
    const rt = Y && Y.rt;
    if (auch) {
      sag('lauf', 'Lösche in Dropbox …');
      let j = await rpc('files/list_folder', { path: '', limit: 2000 }),
        L = j.entries;
      while (j.has_more) {
        j = await rpc('files/list_folder/continue', { cursor: j.cursor });
        L = L.concat(j.entries);
      }
      for (const e of L)
        await rpc('files/delete_v2', { path: '/' + e.name }).catch(e => {
          if (e.c !== 'weg') throw e;
        });
    }
    let weg = !rt;
    try {
      if (rt) {
        await ruf(API + '2/auth/token/revoke', {});
        weg = true;
      }
    } catch (e) {
      weg = e.c === 'anmelden';
    }
    await vergiss();
    return weg;
  }
  async function vergiss() {
    Y = null;
    acc = { t: '', bis: 0 };
    encKey = macKey = null;
    clearTimeout(spaet);
    LS.s('ims-sy-an', null);
    D.clear();
    dSave();
    wart = [];
    wahl = {};
    if (H.key())
      await H.tx(
        [],
        (await H.kkeys()).filter(k => /^syb?(:|$)/.test(k))
      );
    sag('aus');
  }

  // ---------- Eine Runde ----------
  const viele = async (L, fn, n = 3) => {
    const q = [...L];
    let f = null;
    await Promise.all(
      Array.from({ length: n }, async () => {
        while (q.length && !f) {
          try {
            await fn(q.shift());
          } catch (e) {
            f = f || e;
          }
        }
      })
    );
    if (f) throw f;
  };
  function bald(ms) {
    if (!Y) return;
    const z = Date.now() + ms;
    if (spaet && tick && tick <= z && tick > Date.now()) return;
    clearTimeout(spaet);
    tick = z;
    spaet = setTimeout(() => {
      tick = 0;
      runde();
    }, ms);
  }
  async function runde() {
    if (!Y || !H.key()) return;
    if (lauf) {
      noch = true;
      return;
    }
    lauf = true;
    noch = false;
    clearTimeout(spaet);
    tick = 0;
    const g = gen,
      ok = () => {
        if (g !== gen || !Y || !H.key()) throw F('zu', '');
      };
    let naechst = 30000;
    try {
      if (st.s !== 'frage') sag('lauf', 'Gleiche ab …');
      const r = await eine(ok);
      ok();
      Y.last = Date.now();
      if (r === 'ok') delete Y.neu;
      await H.putJ('sy', Y);
      if (wart.length) sag('frage', wart.length === 1 ? '1 Widerspruch wartet auf dich' : wart.length + ' Widersprüche warten auf dich');
      else if (r === 'spaeter') {
        sag('ok', 'Neue Änderungen warten, bis du fertig getippt hast');
        naechst = 4000;
      } else sag('ok');
      if (r === 'nochmal') naechst = 500;
    } catch (e) {
      if (e.c === 'zu') {
        lauf = false;
        if (Y && noch) bald(300);
        return;
      }
      if (e.c === 'netz') {
        sag('offline', 'Kein Internet. Der Abgleich wird nachgeholt.');
      } else if (e.c === 'anmelden') sag('fehler', e.message + ' Bitte trennen und neu verbinden.');
      else if (e.c === 'leer') {
        await vergiss();
        lauf = false;
        sag('fehler', e.message);
        return;
      } else if (e.c === 'konflikt' || e.c === 'weg') {
        naechst = 1500;
        sag('lauf', 'Gleiche ab …');
      } else {
        sag('fehler', e.c ? fehlerText(e) : 'Der Abgleich hat nicht geklappt: ' + fehlerText(e));
        naechst = 120000;
      }
      try {
        if (Y && H.key()) await H.putJ('sy', Y);
      } catch (x) {}
    }
    lauf = false;
    if (Y && (document.visibilityState === 'visible' || D.size)) bald(noch ? 1500 : naechst);
  }

  // Letzten Zähler gelöschter Dateien behalten (die jüngsten 5000)
  function merk(n, s) {
    if (!s || !s.c) return;
    const t = Y.tot || (Y.tot = {});
    t[n] = s.c;
    const L = Object.keys(t);
    if (L.length > 5000) for (const k of L.sort((a, b) => t[a] - t[b]).slice(0, L.length - 5000)) delete t[k];
  }
  async function eine(ok) {
    await H.flush();
    ok();
    // 1. Was hat sich in Dropbox geändert?
    let j;
    try {
      j = Y.cur ? await rpc('files/list_folder/continue', { cursor: Y.cur }) : await rpc('files/list_folder', { path: '', limit: 2000 });
    } catch (e) {
      if (e.c !== 'reset') throw e;
      Y.cur = '';
      Y.rem = {};
      j = await rpc('files/list_folder', { path: '', limit: 2000 });
    }
    for (;;) {
      ok();
      if (!Y.cur && !j._w) Y.rem = {};
      for (const e of j.entries)
        if (e['.tag'] === 'file') Y.rem[e.name] = e.rev;
        else if (e['.tag'] === 'deleted') delete Y.rem[e.name];
      const c = j.cursor;
      if (!j.has_more) {
        Y.cur = c;
        break;
      }
      j = await rpc('files/list_folder/continue', { cursor: c });
      j._w = 1;
    }
    if (!Y.rem['tresor.json'])
      throw F('leer', 'Der Abgleich-Ordner in Dropbox wurde gelöscht. Der Abgleich ist aus, auf diesem Gerät bleibt alles erhalten.');
    const da = new Set((await H.kkeys()).filter(mit));
    ok();
    if (Y.voll) {
      for (const k of da) if (!D.has(k)) D.set(k, 1);
      for (const n in Y.st) if (!da.has(Y.st[n].k)) D.set(Y.st[n].k, 1);
      dSave();
      Y.voll = false;
    }
    // 2. Geänderte Dateien holen; Bilder und Dateien gleich ablegen, Daten erst zusammen am Ende
    const neu = Object.keys(Y.rem).filter(n => /^[0-9a-f]{40}\.ims$/.test(n) && (!Y.st[n] || Y.st[n].r !== Y.rem[n])),
      R = new Map();
    let i = 0;
    await viele(neu, async n => {
      const rev = Y.rem[n],
        a = await auspack(n, await runter('rev:' + rev));
      ok();
      const alt0 = Y.st[n];
      // Ältere Fassung zurückgelegt? Derselbe Inhalt ist harmlos, alles andere hält den Abgleich an
      if (a.alt) {
        const hr = JS.test(a.k) ? await hashJ(ohne(a.k, WA.json(a.b))) : await hash(a.b);
        if (!alt0 || hr !== alt0.h) throw ALTER();
        a.c = alt0.c;
      }
      if (neu.length > 4) sag('lauf', 'Hole ' + ++i + ' von ' + neu.length + ' …');
      const alt = Y.st[n];
      if (JS.test(a.k)) {
        R.set(a.k, { o: WA.form(a.k, WA.json(a.b)), t: a.t, g: a.g, rev, c: a.c });
        return;
      }
      const h = await hash(a.b),
        L = da.has(a.k) ? await H.getB(a.k) : null,
        hl = L ? await hash(L) : '';
      ok();
      if (h !== hl) {
        const lokal = L && (alt ? hl !== alt.h : true);
        if (!lokal || (mod[a.k] || 0) < a.t) {
          const e = await H.enc(a.k, a.b);
          ok();
          await H.tx([[a.k, e]], []);
          da.add(a.k);
          if (!lokal || h === hl) D.delete(a.k);
          else D.delete(a.k);
          H.dateiNeu(a.k);
        } else if (!D.has(a.k)) D.set(a.k, ++dn);
      } else D.delete(a.k);
      Y.st[n] = { k: a.k, r: rev, h, c: a.c };
    });
    dSave();
    if (neu.length) await H.putJ('sy', Y);
    ok();
    // 3. Daten zusammenführen
    const weg = Object.keys(Y.st).filter(n => !Y.rem[n]),
      wegK = new Set(weg.map(n => Y.st[n].k)),
      K = [],
      puts = [],
      ohneAend = [],
      mitAend = [],
      marke = new Map(D);
    await H.flush();
    const S0 = H.stand();
    for (const k of new Set([...R.keys(), ...[...D.keys()].filter(k => JS.test(k) && !R.has(k) && !wegK.has(k))])) {
      const n = await nam(k),
        s = Y.st[n],
        r = R.get(k);
      if (!r) continue;
      const L0 = await H.getJ(k),
        B = s ? await H.getJ('syb:' + k) : undefined;
      ok();
      const l = L0 ? ohne(k, L0) : undefined,
        rr = ohne(k, r.o),
        b = B || undefined;
      let m;
      if (!l) m = rr;
      else {
        const c = { neu: (mod[k] || 0) > r.t ? 'l' : 'r', wahl: wahl[k] || {}, K: [], frag: fragt(k) };
        m = mrg(b, l, rr, [], c);
        if (c.K.length) {
          for (const x of c.K) K.push({ ...x, k, g: r.g, L: l, R: rr });
          continue;
        }
      }
      const x = { k, n, m, rr, rev: r.rev, l, c: r.c };
      x.voll = zurueck(k, m, L0, r.o);
      if (k.startsWith('doc:') && L0 && !D.has(k) && k !== H.offen() && r.o.idx != null) x.voll.idx = r.o.idx;
      delete wahl[k];
      if (k === 'wsp' && !s && Y.neu) {
        x.voll = H.erstes(x.voll, r.o, L0);
      }
      if (L0 && canon(x.voll) === canon(L0)) ohneAend.push(x);
      else mitAend.push(x);
    }
    // Kommt ein hier gelöschter Auftrag zurück, zuerst alle Dateien dazu wieder holen
    {
      let hol = false;
      const will = async k => {
        if (da.has(k) || R.has(k)) return;
        const n = await nam(k);
        if (Y.rem[n] && Y.st[n]) {
          Y.st[n].r = '';
          hol = true;
        }
      };
      for (const x of [...mitAend, ...ohneAend]) {
        if (x.k === 'wsp')
          for (const t of x.voll.list || [])
            for (const d of t.docs || []) {
              await will('doc:' + d.id);
              await will('dt:' + d.id);
            }
        if (x.k.startsWith('doc:'))
          for (const a of Object.values(x.voll.ans || {}))
            for (const f of (a && a.files) || [])
              if (f && f.id) {
                await will('f:' + f.id);
                await will('o:' + f.id);
              }
      }
      ok();
      if (hol) return 'nochmal';
    }
    wart = K;
    {
      const q = canon(K.map(x => [x.k, x.p, x.l, x.r]));
      if (K.length && q !== gefragt && !H.belegt()) {
        gefragt = q;
        setTimeout(() => H.widerspruch(K), 50);
      }
    }
    let spaeter = false,
      tun = ohneAend;
    if (mitAend.length) {
      if (H.stand() === S0 && !H.belegt()) tun = [...ohneAend, ...mitAend];
      else spaeter = true;
    }
    if (tun.length) {
      const aend = tun.some(x => mitAend.includes(x)),
        schreib = async () => {
          for (const x of tun) {
            const hr = await hashJ(x.rr);
            if (mitAend.includes(x)) puts.push([x.k, await H.enc(x.k, te.encode(JSON.stringify(x.voll)))]);
            puts.push(['syb:' + x.k, await H.enc('syb:' + x.k, te.encode(JSON.stringify(x.rr)))]);
            x.st = { k: x.k, r: x.rev, h: hr, c: x.c };
            x.gleich = canon(ohne(x.k, x.voll)) === canon(x.rr);
          }
          const Y2 = { ...Y, st: { ...Y.st } };
          for (const x of tun) Y2.st[x.n] = x.st;
          puts.push(['sy', await H.enc('sy', te.encode(JSON.stringify(Y2)))]);
          return Y2;
        };
      const Y2 = await schreib();
      ok();
      if (aend) {
        const ging = await H.uebernehmen(
          S0,
          puts,
          tun.map(x => x.k)
        );
        if (!ging) return 'nochmal';
      } else await H.tx(puts, []);
      Y.st = Y2.st;
      for (const x of tun)
        if (x.gleich) {
          if (D.get(x.k) === marke.get(x.k)) D.delete(x.k);
        } else if (!D.has(x.k)) D.set(x.k, ++dn);
      dSave();
      ok();
    }
    // 4. In Dropbox gelöscht: hier auch löschen, außer es wird noch gebraucht oder wurde geändert
    if (weg.length && !spaeter && !K.length) {
      const br = await gebraucht();
      ok();
      const dels = [];
      for (const n of weg) {
        const s = Y.st[n];
        merk(n, s);
        delete Y.st[n];
        if (!da.has(s.k)) {
          D.delete(s.k);
          dels.push('syb:' + s.k);
          continue;
        }
        const h = JS.test(s.k) ? await hashJ(ohne(s.k, await H.getJ(s.k))) : await hash(await H.getB(s.k));
        if (br(s.k) || h !== s.h) D.set(s.k, ++dn);
        else {
          dels.push(s.k, 'syb:' + s.k);
          D.delete(s.k);
        }
      }
      ok();
      if (dels.length) await H.tx([], dels);
      dSave();
    }
    // 5. Eigene Änderungen senden: erst Dateien, dann Daten, zuletzt die Auftragsliste
    const offen = new Set([...K.map(x => x.k), ...(spaeter ? mitAend.map(x => x.k) : [])]),
      rang = k => (BIN.test(k) ? 0 : k === 'wsp' ? 3 : /^(zeit|lib)$/.test(k) ? 2 : 1),
      U = [...D.keys()].filter(k => mit(k) && !offen.has(k)).sort((a, b) => rang(a) - rang(b)),
      loesch = [];
    let z = 0,
      wieder = false;
    const nach = async () => {
      await H.putJ('sy', Y);
      dSave();
    };
    for (const stufe of [0, 1, 2, 3]) {
      const L = U.filter(k => rang(k) === stufe);
      await viele(
        L,
        async k => {
          ok();
          const nr = D.get(k),
            n = await nam(k),
            s = Y.st[n],
            b = JS.test(k) ? null : await H.getB(k),
            o = JS.test(k) ? await H.getJ(k) : null;
          if (!b && !o) {
            if (s) loesch.push([k, n, nr]);
            else D.delete(k);
            return;
          }
          const inh = o
              ? te.encode(
                  JSON.stringify(
                    k.startsWith('doc:') ? { ...ohne(k, o), idx: o.idx } : k === 'wsp' ? { ...ohne(k, o), act: o.act } : ohne(k, o)
                  )
                )
              : b,
            h = o ? await hashJ(ohne(k, o)) : await hash(b);
          if (s && s.h === h && s.r === Y.rem[n] && (s.c || BIN.test(k))) {
            if (D.get(k) === nr) D.delete(k);
            return;
          }
          const zn = zahl(n),
            e = await hoch(
              n,
              await pack(k, inh, mod[k] || Date.now(), zn),
              s ? { '.tag': 'update', update: s.r } : { '.tag': 'add' }
            ).catch(e => {
              if (e.c === 'konflikt') {
                wieder = true;
                return null;
              }
              throw e;
            });
          if (!e) return;
          ok();
          if (U.length > 4) sag('lauf', 'Sende ' + ++z + ' von ' + U.length + ' …');
          if (o) await H.tx([['syb:' + k, await H.enc('syb:' + k, te.encode(JSON.stringify(ohne(k, o))))]], []);
          Y.st[n] = { k, r: e.rev, h, c: zn };
          if (Y.tot) delete Y.tot[n];
          Y.rem[n] = e.rev;
          if (D.get(k) === nr) D.delete(k);
          if (z % 10 === 9) await nach();
        },
        stufe === 0 ? 3 : 1
      );
      if (wieder) {
        await nach();
        return 'nochmal';
      }
    }
    if (loesch.length && !offen.size) {
      const br = await gebraucht();
      for (const [k, n, nr] of loesch) {
        ok();
        if (br(k)) {
          Y.st[n].r = '';
          D.delete(k);
          wieder = true;
          continue;
        }
        try {
          await rpc('files/delete_v2', { path: '/' + n, parent_rev: Y.st[n].r });
        } catch (e) {
          if (e.c === 'konflikt') {
            wieder = true;
            continue;
          }
          if (e.c !== 'weg') throw e;
        }
        merk(n, Y.st[n]);
        delete Y.st[n];
        delete Y.rem[n];
        await H.tx([], ['syb:' + k]);
        if (D.get(k) === nr) D.delete(k);
      }
    }
    // Einmalig nach dem ersten vollständigen Abgleich: Daten im alten Dateiformat neu senden, damit auch für sie der Schutz vor älteren Fassungen gilt
    if (!Y.f2 && !spaeter && !wieder && !offen.size) {
      Y.f2 = 1;
      for (const n in Y.st)
        if (JS.test(Y.st[n].k) && !Y.st[n].c && !D.has(Y.st[n].k)) {
          D.set(Y.st[n].k, ++dn);
          wieder = true;
        }
    }
    await nach();
    return spaeter ? 'spaeter' : wieder ? 'nochmal' : 'ok';
  }
  // Wird ein Eintrag noch von einem Auftrag, Dokument oder Arbeitsnachweis gebraucht?
  async function gebraucht() {
    const w = (await H.getJ('wsp')) || {},
      W = JSON.stringify(w),
      Z = (await H.getJ('zeit')) || { list: [] },
      L = JSON.stringify((await H.getJ('lib')) || {});
    let T = W;
    for (const k of await H.kkeys()) if (typeof k === 'string' && k.startsWith('doc:')) T += JSON.stringify(await H.getJ(k));
    return k => {
      const i = k.indexOf(':'),
        a = i < 0 ? k : k.slice(0, i),
        id = k.slice(i + 1);
      if (i < 0) return true;
      if (a === 'fo') return false;
      if (a === 'zp') return (Z.list || []).some(e => e.id === id && !e.arch && e.pdf);
      if (a === 'lb') return L.includes(JSON.stringify(id));
      if (a === 'doc' || a === 'dt') return W.includes(id);
      if (a === 'hi' || a === 'al') return false;
      return T.includes(id);
    };
  }

  const API_ = {
    an: () => !!APP,
    verbunden: () => !!Y,
    stand: () => ({ ...st, mail: Y && Y.mail, last: Y && Y.last, offen: D.size }),
    geraet,
    mark,
    start,
    einloesen,
    verbinden,
    trennen,
    vergiss,
    runde: () => {
      gefragt = '';
      return runde();
    },
    wart: () => wart,
    mrg,
    canon,
    attach(h) {
      H = h;
    },
    rueck: () => {
      const c = code;
      code = '';
      return c;
    },
    fremd: () => fremd,
    // Antwort auf Widersprüche: gilt nur für genau diese beiden Texte
    waehle(L) {
      for (const x of L) (wahl[x.k] = wahl[x.k] || {})[x.p.join('/')] = { w: x.w, h: canon([x.l, x.r]) };
      wart = [];
      gefragt = '';
      setTimeout(runde, 50);
    },
    spaeter() {},
    async unlock() {
      gen++;
      try {
        const y = await H.getJ('sy');
        if (!y || !APP) {
          if (!y) LS.s('ims-sy-an', null);
          sag('aus');
          return;
        }
        Y = y;
        await schluessel(ub64(Y.K));
        if (LS.g('ims-sy-an') !== '1') {
          LS.s('ims-sy-an', '1');
          Y.voll = true;
        }
        sag('ok');
        bald(1200);
      } catch (e) {
        Y = null;
        sag('fehler', 'Der Abgleich konnte nicht gestartet werden.');
      }
    },
    lock() {
      gen++;
      Y = null;
      encKey = macKey = null;
      acc = { t: '', bis: 0 };
      namen = new Map();
      wart = [];
      wahl = {};
      clearTimeout(spaet);
      tick = 0;
      st = { s: 'aus', t: '' };
    }
  };
  window.IMSSync = API_;
  addEventListener('online', () => bald(500));
  document.addEventListener('visibilitychange', () => {
    if (!Y) return;
    if (document.visibilityState === 'visible') bald(300);
    else if (D.size) runde();
  });
})();
