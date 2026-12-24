/* IMS IBN & Bericht – Weltkarte, Ortsverzeichnis und Standortmessung. Karte und Orte liegen in der App, es werden keine Kartendienste abgefragt. */
window.IMSKarte = (() => {
  'use strict';
  const SUM = {
    welt: 'sha384-Aw4s9pX1PTPntIYkZ/qV9IYiF5Gv8eTl6Dd/TT56zfO1Wwd+owFwYUuuXNUMrWkc',
    orte: 'sha384-udJLbMsVy/W6pP7v4SpL8CZuywJY8kMOOei3rJS90tPTeZBc5N+jJO3n8Vk9/saY'
  };

  const hol = async (f, s) => {
    const r = await fetch('karte/' + f, { integrity: s });
    if (!r.ok) throw new IMSFehler('Die Karte konnte nicht geladen werden.');
    return r;
  };
  // ---------- Länderflächen ----------
  let wP = null;
  const welt = () =>
    wP ||
    (wP = (async () => {
      const t = await (await hol('welt.json', SUM.welt)).json(),
        [sx, sy] = t.transform.scale,
        [tx, ty] = t.transform.translate;
      const A = t.arcs.map(a => {
          let x = 0,
            y = 0;
          return a.map(([dx, dy]) => {
            x += dx;
            y += dy;
            return [x * sx + tx, y * sy + ty];
          });
        }),
        ring = r => {
          const o = [];
          for (const i of r) {
            const a = i < 0 ? [...A[~i]].reverse() : A[i];
            o.push(...(o.length ? a.slice(1) : a));
          }
          return o;
        };
      // Flächen über der Datumsgrenze (Russland, Fidschi): Längen fortlaufend machen und auf beiden Seiten zeichnen
      const glatt = q => {
        let o = 0;
        const n = q.map(([x, y], i) => {
          if (i) {
            const d = x - q[i - 1][0];
            if (d > 180) o -= 360;
            else if (d < -180) o += 360;
          }
          return [x + o, y];
        });
        return Math.abs(n[n.length - 1][0] - n[0][0]) > 180 ? q : n;
      };
      return t.objects.countries.geometries
        .filter(g => g.arcs)
        .map(g => {
          const P = (g.type === 'Polygon' ? [g.arcs] : g.arcs)
            .flatMap(p => {
              const R = p.map(r => glatt(ring(r))),
                lo = Math.min(...R[0].map(q => q[0])),
                hi = Math.max(...R[0].map(q => q[0])),
                V = [R];
              if (hi > 180.001) V.push(R.map(r => r.map(([x, y]) => [x - 360, y])));
              if (lo < -180.001) V.push(R.map(r => r.map(([x, y]) => [x + 360, y])));
              return V;
            })
            .map(p =>
              p.map(r => {
                const q = r;
                let a = 180,
                  b = -180,
                  c = 90,
                  d = -90;
                const m = new Float64Array(q.length * 2);
                q.forEach(([x, y], i) => {
                  m[2 * i] = mx(x);
                  m[2 * i + 1] = my(y);
                  if (x < a) a = x;
                  if (x > b) b = x;
                  if (y < c) c = y;
                  if (y > d) d = y;
                });
                return { q, m, b: [a, b, c, d] };
              })
            );
          return { n: g.properties.name, P };
        });
    })().catch(e => {
      wP = null;
      throw e;
    }));
  // Mercator, Welt = 0…1
  const mx = lon => (lon + 180) / 360,
    my = lat => {
      const s = Math.sin((Math.max(-84, Math.min(84, lat)) * Math.PI) / 180);
      return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
    },
    ux = x => x * 360 - 180,
    uy = y => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;
  const inR = (q, x, y) => {
    let c = false;
    for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
      const [a, b] = q[i],
        [d, e] = q[j];
      if (b > y !== e > y && x < ((d - a) * (y - b)) / (e - b) + a) c = !c;
    }
    return c;
  };
  const landAn = (L, lat, lon) =>
    L.findIndex(g =>
      g.P.some(p => {
        const b = p[0].b;
        return (
          lon >= b[0] && lon <= b[1] && lat >= b[2] && lat <= b[3] && inR(p[0].q, lon, lat) && !p.slice(1).some(h => inR(h.q, lon, lat))
        );
      })
    );
  // ---------- Orte ----------
  let oP = null;
  const nrm = s =>
    String(s || '')
      .toLowerCase()
      .replace(/ß/g, 'ss')
      .replace(/ł/g, 'l')
      .replace(/ø/g, 'o')
      .replace(/ä/g, 'a')
      .replace(/ö/g, 'o')
      .replace(/ü/g, 'u')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  const orte = () =>
    oP ||
    (oP = (async () => {
      const T = await (await hol('orte.txt', SUM.orte)).text(),
        L = [],
        I = new Map();
      let cc = '',
        r = 0;
      const DE = {};
      for (const k in DN) DE[DN[k]] = k;
      for (const z of T.split('\n')) {
        if (z[0] === '#') {
          cc = z.slice(1);
          r = 0;
          continue;
        }
        const p = z.split('|');
        if (p.length !== 3) continue;
        const k = nrm(p[0]),
          o = { n: DE[cc + p[0]] || p[0], lat: +p[1], lon: +p[2], cc, r: r++ };
        L.push(o);
        if (I.has(k)) I.get(k).push(o);
        else I.set(k, [o]);
      }
      return { L, I };
    })().catch(e => {
      oP = null;
      throw e;
    }));
  // Deutsche Namen für die Anzeige
  const DN = {
    München: 'DEMunich',
    Wien: 'ATVienna',
    Prag: 'CZPrague',
    Warschau: 'PLWarsaw',
    Krakau: 'PLKraków',
    Kattowitz: 'PLKatowice',
    Breslau: 'PLWrocław',
    Posen: 'PLPoznań',
    Danzig: 'PLGdańsk',
    Mailand: 'ITMilan',
    Rom: 'ITRome',
    Neapel: 'ITNaples',
    Venedig: 'ITVenice',
    Florenz: 'ITFlorence',
    Genua: 'ITGenoa',
    Lissabon: 'PTLisbon',
    Brüssel: 'BEBrussels',
    Kopenhagen: 'DKCopenhagen',
    Moskau: 'RUMoscow',
    Athen: 'GRAthens',
    Bukarest: 'ROBucharest',
    Belgrad: 'RSBelgrade',
    Peking: 'CNBeijing',
    Kairo: 'EGCairo',
    Kiew: 'UAKyiv',
    Genf: 'CHGenève',
    'Den Haag': 'NLThe Hague',
    Straßburg: 'FRStrasbourg',
    Singapur: 'SGSingapore',
    Teheran: 'IRTehran',
    Tokio: 'JPTokyo',
    Luxemburg: 'LULuxembourg',
    'Mexiko-Stadt': 'MXMexico City'
  };
  const EX = {
    wien: 'vienna',
    prag: 'prague',
    warschau: 'warsaw',
    krakau: 'krakow',
    kattowitz: 'katowice',
    breslau: 'wroclaw',
    posen: 'poznan',
    danzig: 'gdansk',
    stettin: 'szczecin',
    mailand: 'milan',
    turin: 'turin',
    rom: 'rome',
    neapel: 'naples',
    venedig: 'venice',
    florenz: 'florence',
    genua: 'genoa',
    lissabon: 'lisbon',
    brussel: 'brussels',
    antwerpen: 'antwerpen',
    luttich: 'liege',
    gent: 'gent',
    brugge: 'brugge',
    kopenhagen: 'copenhagen',
    moskau: 'moscow',
    athen: 'athens',
    bukarest: 'bucharest',
    belgrad: 'belgrade',
    peking: 'beijing',
    kairo: 'cairo',
    'sankt petersburg': 'saint petersburg',
    kiew: 'kyiv',
    genf: 'geneve',
    den: 'the hague',
    'den haag': 'the hague',
    strassburg: 'strasbourg',
    dunkirchen: 'dunkerque',
    ostrau: 'ostrava',
    brunn: 'brno',
    pilsen: 'pilsen',
    laibach: 'ljubljana',
    agram: 'zagreb',
    singapur: 'singapore',
    teheran: 'tehran',
    tokio: 'tokyo',
    bombay: 'mumbai',
    kalkutta: 'kolkata',
    neudelhi: 'new delhi',
    'neu delhi': 'new delhi',
    'mexiko stadt': 'mexico city',
    goteborg: 'goteborg',
    lulea: 'lulea',
    nurnberg: 'nurnberg',
    koln: 'koln',
    hannover: 'hannover',
    cologne: 'koln',
    milano: 'milan',
    roma: 'rome',
    torino: 'turin',
    napoli: 'naples',
    venezia: 'venice',
    firenze: 'florence',
    genova: 'genoa',
    praha: 'prague',
    warszawa: 'warsaw',
    bruxelles: 'brussels',
    lisboa: 'lisbon',
    kobenhavn: 'copenhagen',
    kbenhavn: 'copenhagen',
    bucuresti: 'bucharest',
    beograd: 'belgrade',
    moskva: 'moscow',
    athina: 'athens',
    antwerp: 'antwerpen',
    ghent: 'gent',
    munchen: 'munich',
    nuremberg: 'nurnberg',
    gothenburg: 'goteborg',
    krakow: 'krakow',
    cracow: 'krakow',
    geneva: 'geneve',
    calcutta: 'kolkata'
  };
  async function finde(ort, cc, max) {
    const { L, I } = await orte();
    let t = String(ort || '')
      .replace(/^([A-Z]{1,3}[-\s]+)?\d[\d\s-]*/, '')
      .trim();
    if (!t) return [];
    const V = [t, t.split(/[,(\/]/)[0], t.split(/\s+-\s+|-/)[0], t.replace(/\s+(am|an der|im|in|a\.|b\.|bei|ot|upon|sur|nad)\b.*$/i, '')]
        .map(nrm)
        .filter(Boolean),
      W = [
        ...new Set(
          V.flatMap(v => [
            v,
            EX[v],
            v.replace(/\b(st|skt)\b/g, 'sankt'),
            v.replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u')
          ]).filter(Boolean)
        )
      ];
    for (const w of W) {
      const h = (I.get(w) || []).filter(o => !cc || o.cc === cc);
      if (h.length) return h.sort((a, b) => a.r - b.r).slice(0, max || 8);
    }
    const w = W[0];
    if (w.length < 3) return [];
    const h = [];
    for (const o of L) {
      if (cc && o.cc !== cc) continue;
      if (nrm(o.n).startsWith(w)) {
        h.push(o);
        if (h.length > 200) break;
      }
    }
    return h.sort((a, b) => a.r - b.r).slice(0, max || 8);
  }
  // ---------- Karte auf Canvas: ziehen, zwei Finger, Doppeltipp, Mausrad ----------
  function karte(cv, o) {
    const g = cv.getContext('2d'),
      st = { x: 0.5, y: 0.36, z: 1 };
    let L = null,
      pins = [],
      an = new Set(),
      W = 0,
      H = 0,
      D = 1,
      raf = 0,
      ruhe = 0,
      orteL = null,
      tot = false,
      hits = [];
    const s = () => W * st.z,
      X = x => (x - st.x) * s() + W / 2,
      Y = y => (y - st.y) * s() + H / 2,
      pro = cv.parentNode.appendChild(document.createElement('span')),
      css = n => {
        pro.style.color = 'var(' + n + ')';
        return getComputedStyle(pro).color;
      };
    pro.hidden = true;
    const klemm = () => {
      st.z = Math.max(Math.max(1, H / W / 0.95), Math.min(4000, st.z));
      const hx = 0.5 / st.z,
        hy = ((H / W) * 0.5) / st.z;
      st.x = hx >= 0.5 ? 0.5 : Math.max(hx, Math.min(1 - hx, st.x));
      st.y = hy >= 0.5 ? 0.5 : Math.max(hy, Math.min(1 - hy, st.y));
    };
    const mal = () => {
      raf = 0;
      if (tot || !L || !W) return;
      const f = {
        see: css('--k-see'),
        land: css('--k-land'),
        war: css('--k-war'),
        rand: css('--k-rand'),
        txt: css('--k-txt'),
        pin: css('--k-pin'),
        hal: css('--k-see')
      };
      g.setTransform(D, 0, 0, D, 0, 0);
      g.fillStyle = f.see;
      g.fillRect(0, 0, W, H);
      const S = s(),
        ox = W / 2 - st.x * S,
        oy = H / 2 - st.y * S,
        px = 0.6;
      g.lineWidth = 0.7;
      g.strokeStyle = f.rand;
      L.forEach((c, i) => {
        g.beginPath();
        let any = false;
        for (const p of c.P)
          for (const r of p) {
            const b = r.b;
            if (X(mx(b[1])) < 0 || X(mx(b[0])) > W || Y(my(b[2])) < 0 || Y(my(b[3])) > H || X(mx(b[1])) - X(mx(b[0])) < 0.8) continue;
            any = true;
            const m = r.m;
            let lx = 1e9,
              ly = 1e9;
            for (let k = 0; k < m.length; k += 2) {
              const x = m[k] * S + ox,
                y = m[k + 1] * S + oy;
              if (k && k < m.length - 2 && Math.abs(x - lx) < px && Math.abs(y - ly) < px) continue;
              k ? g.lineTo(x, y) : g.moveTo(x, y);
              lx = x;
              ly = y;
            }
            g.closePath();
          }
        if (any) {
          g.fillStyle = an.has(i) ? f.war : f.land;
          g.fill('evenodd');
          g.stroke();
        }
      });
      const bel = [];
      const frei = (x, y, w, h) => {
        if (bel.some(b => x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + h > b[1])) return false;
        bel.push([x, y, w, h]);
        return true;
      };
      // Nadeln, nah beieinander zusammengefasst
      const G = [];
      for (const p of pins) {
        const x = X(mx(p.lon)),
          y = Y(my(p.lat));
        if (x < -20 || x > W + 20 || y < -10 || y > H + 40) continue;
        const q = G.find(t => Math.hypot(t.x - x, t.y - y) < 22);
        if (q) {
          q.p.push(p);
          q.x = (q.x * (q.p.length - 1) + x) / q.p.length;
          q.y = (q.y * (q.p.length - 1) + y) / q.p.length;
        } else G.push({ x, y, p: [p] });
      }
      hits = G;
      for (const q of G) bel.push([q.x - 12, q.y - 32, 24, 34]);
      if (orteL && !ruhe && st.z > 5) {
        g.font = '11px system-ui,sans-serif';
        g.textBaseline = 'middle';
        let n = 0;
        const max = Math.min(26, (W * H) / 7000),
          lim = st.z > 250 ? 1e9 : st.z > 90 ? 400 : st.z > 35 ? 60 : st.z > 14 ? 18 : 5,
          l0 = ux(st.x - 0.5 / st.z),
          l1 = ux(st.x + 0.5 / st.z),
          t1 = uy(st.y - ((H / W) * 0.5) / st.z),
          t0 = uy(st.y + ((H / W) * 0.5) / st.z);
        const K = [];
        for (const c of orteL) if (c.r < lim && c.lon > l0 && c.lon < l1 && c.lat > t0 && c.lat < t1) K.push(c);
        K.sort((a, b) => a.r - b.r);
        for (const c of K) {
          if (n >= max) break;
          const x = X(mx(c.lon)),
            y = Y(my(c.lat)),
            w = g.measureText(c.n).width;
          if (!frei(x - 3, y - 8, w + 12, 16)) continue;
          n++;
          g.fillStyle = f.txt;
          g.beginPath();
          g.arc(x, y, 1.8, 0, 7);
          g.fill();
          g.lineWidth = 3;
          g.strokeStyle = f.land;
          g.strokeText(c.n, x + 6, y);
          g.fillText(c.n, x + 6, y);
        }
      }
      for (const q of G) {
        const n = q.p.length,
          plan = q.p.every(p => p.plan),
          x = q.x,
          y = q.y,
          r = n > 1 ? 11 : 8.5,
          cy = y - 20;
        g.strokeStyle = f.pin;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, cy + r);
        g.stroke();
        g.beginPath();
        g.arc(x, cy, r, 0, 7);
        g.fillStyle = plan ? f.see : f.pin;
        g.fill();
        g.lineWidth = 2;
        g.strokeStyle = plan ? f.pin : '#fff';
        g.stroke();
        if (n > 1) {
          g.fillStyle = plan ? f.pin : '#fff';
          g.font = '700 11px system-ui,sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(n, x, cy + 0.5);
          g.textAlign = 'start';
        } else if (q.p[0].gps && !plan) {
          g.fillStyle = '#fff';
          g.beginPath();
          g.arc(x, cy, 3, 0, 7);
          g.fill();
        }
        if (st.z > 20 && n === 1 && !ruhe) {
          g.font = '600 12px system-ui,sans-serif';
          g.textBaseline = 'middle';
          const t = q.p[0].t,
            w = g.measureText(t).width,
            tx = Math.min(W - w - 6, x + 13);
          if (frei(tx - 2, cy - 9, w + 4, 18)) {
            g.lineWidth = 3.5;
            g.strokeStyle = f.land;
            g.strokeText(t, tx, cy);
            g.fillStyle = f.txt;
            g.fillText(t, tx, cy);
          }
        }
      }
    };
    const neu = () => {
      if (!raf) raf = requestAnimationFrame(mal);
    };
    let rt;
    const beweg = () => {
      ruhe = 1;
      clearTimeout(rt);
      rt = setTimeout(() => {
        ruhe = 0;
        neu();
      }, 180);
      klemm();
      neu();
    };
    const mass = () => {
      const r = cv.getBoundingClientRect();
      W = cv.clientWidth || r.width;
      H = cv.clientHeight || r.height;
      D = Math.min(2.5, devicePixelRatio || 1);
      cv.width = Math.round(W * D);
      cv.height = Math.round(H * D);
      klemm();
      neu();
    };
    const ro = window.ResizeObserver && new ResizeObserver(mass);
    if (ro) ro.observe(cv);
    const at = e => {
        const r = cv.getBoundingClientRect();
        return [((e.clientX - r.left) * W) / r.width, ((e.clientY - r.top) * H) / r.height];
      },
      zoom = (f, x, y) => {
        const a = (x - W / 2) / s() + st.x,
          b = (y - H / 2) / s() + st.y;
        st.z *= f;
        klemm();
        st.x = a - (x - W / 2) / s();
        st.y = b - (y - H / 2) / s();
        beweg();
      };
    const P = new Map();
    let weg = 0,
      lt = 0,
      lp = [0, 0];
    cv.onpointerdown = e => {
      e.preventDefault();
      try {
        cv.setPointerCapture(e.pointerId);
      } catch (q) {}
      P.set(e.pointerId, at(e));
      if (P.size === 1) weg = 0;
    };
    cv.onpointermove = e => {
      const a = P.get(e.pointerId);
      if (!a) return;
      e.preventDefault();
      const b = at(e);
      if (P.size === 1) {
        weg += Math.hypot(b[0] - a[0], b[1] - a[1]);
        st.x -= (b[0] - a[0]) / s();
        st.y -= (b[1] - a[1]) / s();
        beweg();
      } else {
        weg = 99;
        const o2 = [...P].find(q => q[0] !== e.pointerId)[1],
          d0 = Math.hypot(a[0] - o2[0], a[1] - o2[1]) || 1,
          d1 = Math.hypot(b[0] - o2[0], b[1] - o2[1]) || 1;
        zoom(d1 / d0, (b[0] + o2[0]) / 2, (b[1] + o2[1]) / 2);
      }
      P.set(e.pointerId, b);
    };
    cv.onpointerup = cv.onpointercancel = e => {
      if (!P.has(e.pointerId)) return;
      P.delete(e.pointerId);
      if (e.type !== 'pointerup' || P.size || weg > 9) return;
      const [x, y] = at(e),
        h = hits
          .filter(q => Math.hypot(q.x - x, q.y - 18 - y) < 24)
          .sort((a, b) => Math.hypot(a.x - x, a.y - 18 - y) - Math.hypot(b.x - x, b.y - 18 - y))[0];
      if (h) {
        if (h.p.length > 1) {
          const la = h.p.map(p => p.lat),
            lo = h.p.map(p => p.lon),
            d = Math.max(Math.max(...la) - Math.min(...la), Math.max(...lo) - Math.min(...lo));
          if (d > 0.003 && st.z < 3000) {
            zeig(h.p, 1.6);
            return;
          }
        }
        o.onPin && o.onPin(h.p);
        return;
      }
      const t = Date.now();
      if (t - lt < 350 && Math.hypot(x - lp[0], y - lp[1]) < 30) {
        zoom(2.4, x, y);
        lt = 0;
      } else {
        lt = t;
        lp = [x, y];
      }
    };
    cv.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        zoom(Math.exp(-e.deltaY / 300), ...at(e));
      },
      { passive: false }
    );
    function zeig(p, rand) {
      if (!p.length) {
        st.x = 0.53;
        st.y = 0.36;
        st.z = 1;
        return beweg();
      }
      const x = p.map(q => mx(q.lon)),
        y = p.map(q => my(q.lat)),
        a = Math.min(...x),
        b = Math.max(...x),
        c = Math.min(...y),
        d = Math.max(...y);
      st.x = (a + b) / 2;
      st.y = (c + d) / 2 - 0.03 * (b - a);
      st.z = Math.min(p.length > 1 ? 1200 : 40, 1 / Math.max(0.0004, (b - a) * (rand || 1.35), ((d - c) * (rand || 1.35) * W) / (H || 1)));
      beweg();
    }
    welt()
      .then(l => {
        L = l;
        setz(pins);
        mass();
      })
      .catch(e => o.onErr && o.onErr(e));
    orte()
      .then(q => {
        orteL = q.L;
        neu();
      })
      .catch(() => {});
    function setz(p) {
      pins = p;
      an = new Set();
      if (L)
        for (const q of p)
          if (!q.plan) {
            const i = landAn(L, q.lat, q.lon);
            if (i >= 0) an.add(i);
          }
      o.onLand && o.onLand([...an].map(i => L[i].n));
      neu();
    }
    return {
      setz,
      alle: () => zeig(pins),
      zoom: f => zoom(f, W / 2, H / 2),
      zeig,
      farben: neu,
      ende() {
        tot = true;
        pro.remove();
        if (ro) ro.disconnect();
        clearTimeout(rt);
      }
    };
  }
  // ---------- Standort messen: beste von mehreren Messungen ----------
  // Standort messen. Lehnt das Handy die genaue Messung ab, folgt sofort ein zweiter, einfacher Versuch. e.info hilft bei der Fehlersuche.
  function messen(onP, sek) {
    const G = navigator.geolocation,
      S = (sek || 25) * 1000;
    let id = null,
      best = null,
      t = null,
      fin,
      zu = false;
    const p = new Promise((ok, no) => {
      if (!G) return no(Object.assign(new IMSFehler('Dieses Gerät kann keinen Standort messen.'), { info: 'keine Ortung' }));
      fin = e => {
        if (zu) return;
        zu = true;
        if (id != null) G.clearWatch(id);
        clearTimeout(t);
        best
          ? ok(best)
          : no(
              e ||
                Object.assign(new IMSFehler('Kein Standort gefunden. Geh wenn möglich ins Freie oder ans Fenster.'), {
                  info: 'Zeit abgelaufen'
                })
            );
      };
      const da = q => {
        if (zu) return;
        const c = q.coords;
        if (!best || c.accuracy < best.acc)
          best = { lat: +c.latitude.toFixed(6), lon: +c.longitude.toFixed(6), acc: Math.max(1, Math.round(c.accuracy)) };
        onP && onP(best);
        if (best.acc <= 10) fin();
      };
      const nein = async e => {
        let r = '?';
        try {
          r = (await navigator.permissions.query({ name: 'geolocation' })).state;
        } catch (x) {}
        const I =
          'Code ' +
          e.code +
          ', ' +
          (e.message || 'ohne Text') +
          ', Freigabe ' +
          r +
          ', ' +
          (navigator.standalone || matchMedia('(display-mode: standalone)').matches ? 'App' : 'Browser');
        fin(
          Object.assign(
            new IMSFehler(
              e.code === 1
                ? 'Das Handy gibt den Standort nicht frei.'
                : 'Das Handy findet gerade keinen Standort. Geh wenn möglich ins Freie oder ans Fenster.'
            ),
            { nein: e.code === 1, info: I }
          )
        );
      };
      id = G.watchPosition(
        da,
        e => {
          if (zu || best) return;
          if (e.code === 3) return;
          G.clearWatch(id);
          G.getCurrentPosition(
            q => {
              da(q);
              fin();
            },
            nein,
            { enableHighAccuracy: false, maximumAge: 60000, timeout: 12000 }
          );
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: S }
      );
      t = setTimeout(() => fin(), S);
    });
    return { p, stop: () => fin && fin() };
  }
  // Standort und Aufnahmezeit aus einem Foto lesen (EXIF, JPEG und HEIC). Alles bleibt auf dem Gerät.
  async function fotoOrt(file) {
    try {
      const b = new Uint8Array(await file.slice(0, 6e6).arrayBuffer());
      let o = -1;
      for (let i = 0; i < b.length - 14; i++)
        if (
          b[i] === 0x45 &&
          b[i + 1] === 0x78 &&
          b[i + 2] === 0x69 &&
          b[i + 3] === 0x66 &&
          !b[i + 4] &&
          !b[i + 5] &&
          ((b[i + 6] === 0x49 && b[i + 7] === 0x49) || (b[i + 6] === 0x4d && b[i + 7] === 0x4d))
        ) {
          o = i + 6;
          break;
        }
      if (o < 0) return null;
      const v = new DataView(b.buffer, o),
        le = b[o] === 0x49,
        u2 = p => v.getUint16(p, le),
        u4 = p => v.getUint32(p, le),
        ifd = p => {
          const m = {};
          for (let i = 0, n = u2(p); i < n && i < 200; i++) {
            const q = p + 2 + i * 12;
            m[u2(q)] = q;
          }
          return m;
        },
        rat = (q, i) => {
          const p = u4(q + 8) + i * 8;
          return u4(p) / (u4(p + 4) || 1);
        },
        txt = (q, n) => {
          const l = u4(q + 4),
            p = l > 4 ? u4(q + 8) : q + 8;
          let s = '';
          for (let i = 0; i < Math.min(l, n); i++) {
            const c = v.getUint8(p + i);
            if (c) s += String.fromCharCode(c);
          }
          return s;
        };
      const A = ifd(u4(4));
      if (!A[0x8825]) return null;
      const g = ifd(u4(A[0x8825] + 8));
      if (!g[2] || !g[4]) return null;
      const w = q => rat(q, 0) + rat(q, 1) / 60 + rat(q, 2) / 3600,
        lat = w(g[2]) * (g[1] && txt(g[1], 2) === 'S' ? -1 : 1),
        lon = w(g[4]) * (g[3] && txt(g[3], 2) === 'W' ? -1 : 1);
      if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || (!lat && !lon)) return null;
      let d = '';
      if (A[0x8769]) {
        const x = ifd(u4(A[0x8769] + 8));
        if (x[0x9003]) d = txt(x[0x9003], 19).slice(0, 10).replace(/:/g, '-');
      }
      const ac = g[31] ? Math.round(rat(g[31], 0)) : 0;
      return { lat: +lat.toFixed(6), lon: +lon.toFixed(6), acc: ac > 0 && ac < 1e5 ? ac : null, d };
    } catch (e) {
      return null;
    }
  }
  // Entfernung in km
  const km = (a, b) => {
    const r = Math.PI / 180,
      x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(x));
  };
  // Koordinaten aus fast jeder Schreibweise: 51.3261, 6.9705 · 51,3261 6,9705 · 51,32610° N, 6,97050° O · 51°19'34" N 6°58'14" O · Karten-Links
  const koord = t => {
    let s = String(t || '').trim();
    const ok = (a, b) =>
      isFinite(a) && isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180 ? { lat: +a.toFixed(6), lon: +b.toFixed(6) } : null;
    if (/^https?:/i.test(s)) {
      try {
        s = decodeURIComponent(s);
      } catch (e) {}
      const m =
        s.match(/[?&](?:ll|coordinate|q|query|center|sll)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/i) ||
        s.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/) ||
        s.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
      return m ? ok(+m[1], +m[2]) : null;
    }
    s = s
      .replace(/[′’‘´`]/g, "'")
      .replace(/[″“”]|''/g, '"')
      .replace(/−/g, '-');
    const Z = '(-?\\d+(?:[.,]\\d+)?)',
      W = `${Z}\\s*°?\\s*(?:(\\d+(?:[.,]\\d+)?)\\s*'\\s*)?(?:(\\d+(?:[.,]\\d+)?)\\s*"\\s*)?`,
      n = x => (x == null ? 0 : +x.replace(',', '.')),
      w = (g, m, q, h) => {
        const v = Math.abs(n(g)) + n(m) / 60 + n(q) / 3600;
        return /^[sw]$/i.test(h || '') || g[0] === '-' ? -v : v;
      };
    let m = s.match(new RegExp(`^${W}([NS])[\\s,;]*${W}([EOW])[a-z]*[\\s\\S]{0,60}$`, 'i'));
    if (m)
      return n(m[2]) < 60 && n(m[3]) < 60 && n(m[6]) < 60 && n(m[7]) < 60 ? ok(w(m[1], m[2], m[3], m[4]), w(m[5], m[6], m[7], m[8])) : null;
    m = s.match(new RegExp(`^([NS])\\s*${W}[\\s,;]*([EOW])\\s*${W}$`, 'i'));
    if (m) return ok(w(m[2], m[3], m[4], m[1]), w(m[6], m[7], m[8], m[5]));
    m = s.includes('.')
      ? s.match(/^(-?\d+(?:\.\d+)?)°?[\s,;]+(-?\d+(?:\.\d+)?)°?$/)
      : s.match(/^(-?\d+(?:,\d+)?)°?(?:\s*;\s*|,?\s+)(-?\d+(?:,\d+)?)°?$/);
    return m ? ok(n(m[1]), n(m[2])) : null;
  };
  return { karte, finde, messen, fotoOrt, km, koord, welt, orte, landAn };
})();
