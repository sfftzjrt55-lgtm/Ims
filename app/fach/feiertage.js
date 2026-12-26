/* Service Tool – Feiertage am Einsatzort (Bundesland aus der Postleitzahl) und Ersatzruhetage nach § 11 Arbeitszeitgesetz.
   Liefert nur Hinweise. Gerechnet und abgerechnet wird weiter wie im Arbeitsnachweis. */
window.IMSTage = (() => {
  'use strict';
  const NAME = {
    BW: 'Baden-Württemberg',
    BY: 'Bayern',
    BE: 'Berlin',
    BB: 'Brandenburg',
    HH: 'Hamburg',
    HE: 'Hessen',
    MV: 'Mecklenburg-Vorpommern',
    NI: 'Niedersachsen',
    NW: 'Nordrhein-Westfalen',
    RP: 'Rheinland-Pfalz',
    SL: 'Saarland',
    SN: 'Sachsen',
    ST: 'Sachsen-Anhalt',
    SH: 'Schleswig-Holstein',
    TH: 'Thüringen'
  };
  // Nur Gebiete, die sicher in einem Land liegen. An Grenzen mit gemischten Nummern gibt es keinen Hinweis statt eines falschen
  const G = [
    [10100, 10999, 'BE'], [12000, 13699, 'BE'], [15200, 16399, 'BB'], [17400, 18599, 'MV'],
    [20000, 21149, 'HH'], [22000, 22799, 'HH'], [24100, 25799, 'SH'], [26100, 26999, 'NI'], [30000, 31699, 'NI'], [38000, 38499, 'NI'],
    [1000, 1999, 'SN'], [2600, 2899, 'SN'], [4100, 4399, 'SN'], [8000, 9699, 'SN'], [6100, 6899, 'ST'], [39000, 39599, 'ST'],
    [7300, 7399, 'TH'], [7500, 7999, 'TH'], [98500, 99999, 'TH'],
    [40000, 41999, 'NW'], [42100, 42999, 'NW'], [44000, 47999, 'NW'], [50000, 53359, 'NW'], [57000, 57489, 'NW'], [58000, 58999, 'NW'], [59000, 59969, 'NW'],
    [54200, 54689, 'RP'], [56000, 56869, 'RP'], [67000, 67829, 'RP'], [66000, 66459, 'SL'], [66540, 66839, 'SL'],
    [60300, 61479, 'HE'], [64200, 64589, 'HE'], [35000, 35799, 'HE'],
    [70000, 73999, 'BW'], [75000, 76709, 'BW'], [77600, 79879, 'BW'], [80000, 87999, 'BY'], [90000, 96489, 'BY'], [97000, 97859, 'BY']
  ];
  const land = ort => {
      const m = /(?:^|[^\d])(?:D[-\s])?(\d{5})(?!\d)/i.exec(String(ort || '')),
        n = m && +m[1],
        g = n && G.find(x => n >= x[0] && n <= x[1]);
      return g ? g[2] : '';
    },
    p2 = n => String(n).padStart(2, '0'),
    tn = k => Math.round(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)) / 864e5),
    nt = n => new Date(n * 864e5).toISOString().slice(0, 10),
    wd = k => (tn(k) + 4) % 7;
  // Gauß/Butcher
  function ostern(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    return y + '-' + p2(Math.floor(n / 31)) + '-' + p2((n % 31) + 1);
  }
  const IN = (l, s) => s.split(' ').includes(l);
  function feiertage(y, l) {
    const o = {}, e = tn(ostern(y));
    o[y + '-01-01'] = 'Neujahr';
    if (IN(l, 'BW BY ST')) o[y + '-01-06'] = 'Heilige Drei Könige';
    if (IN(l, 'BE MV')) o[y + '-03-08'] = 'Internationaler Frauentag';
    o[nt(e - 2)] = 'Karfreitag';
    o[nt(e + 1)] = 'Ostermontag';
    o[y + '-05-01'] = 'Tag der Arbeit';
    o[nt(e + 39)] = 'Christi Himmelfahrt';
    o[nt(e + 50)] = 'Pfingstmontag';
    if (IN(l, 'BW BY HE NW RP SL')) o[nt(e + 60)] = 'Fronleichnam';
    if (l === 'SL') o[y + '-08-15'] = 'Mariä Himmelfahrt';
    if (l === 'TH') o[y + '-09-20'] = 'Weltkindertag';
    o[y + '-10-03'] = 'Tag der Deutschen Einheit';
    if (IN(l, 'BB HH MV NI SN ST SH TH')) o[y + '-10-31'] = 'Reformationstag';
    if (IN(l, 'BW BY NW RP SL')) o[y + '-11-01'] = 'Allerheiligen';
    if (l === 'SN') {
      const x = tn(y + '-11-23');
      o[nt(x - 1 - ((((x - 1 + 4) % 7) - 3 + 7) % 7))] = 'Buß- und Bettag';
    }
    o[y + '-12-25'] = '1. Weihnachtstag';
    o[y + '-12-26'] = '2. Weihnachtstag';
    return o;
  }
  // Unterschied zu Nordrhein-Westfalen am Einsatzort: [['31.10.', 'Reformationstag', true], …], true = dort Feiertag, hier nicht
  function anders(ort, tage) {
    const l = land(ort);
    if (!l || l === 'NW') return null;
    const L = [];
    for (const k of [...new Set(tage)].sort()) {
      const a = feiertage(+k.slice(0, 4), l)[k], b = feiertage(+k.slice(0, 4), 'NW')[k];
      if (!a !== !b) L.push([k, a || b, !!a]);
    }
    return L.length ? { land: NAME[l], L } : null;
  }
  /* § 11 Abs. 3 ArbZG: für einen gearbeiteten Sonntag ein Ersatzruhetag innerhalb von zwei Wochen, für einen Feiertag auf einem Werktag
     innerhalb von acht Wochen, jeweils einschließlich des Arbeitstags. Ein ohnehin freier Werktag (auch Samstag) zählt, jeder nur einmal.
     arbeit: Map Tag -> true (auch geplante Tage), sonder: gearbeitete Tage, frei(k): gesetzlicher Feiertag */
  function ersatz(arbeit, sonder, frei) {
    const nutz = new Set(), L = [];
    const F = [...new Set(sonder)].map(k => ({ k, so: wd(k) === 0 })).sort((a, b) => (a.k < b.k ? -1 : 1)).map(x => ({ ...x, w: x.so ? 14 : 56 }));
    // Kürzeste Frist zuerst, damit ein Sonntag nicht leer ausgeht, weil ein Feiertag seinen Ruhetag schon belegt
    for (const x of F.sort((a, b) => tn(a.k) + a.w - (tn(b.k) + b.w) || (a.k < b.k ? -1 : 1))) {
      const t = tn(x.k), bis = nt(t + x.w - 1);
      let r = '';
      for (let i = 1; i < x.w && !r; i++)
        for (const n of [t - i, t + i]) {
          const k = nt(n);
          if (!r && wd(k) !== 0 && !frei(k) && !arbeit.has(k) && !nutz.has(k)) r = k;
        }
      if (r) nutz.add(r);
      L.push({ k: x.k, so: x.so, bis, r });
    }
    return L.sort((a, b) => (a.k < b.k ? -1 : 1));
  }
  return { land, NAME, ostern, feiertage, anders, ersatz };
})();
