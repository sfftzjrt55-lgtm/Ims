/* IMS IBN & Bericht – Satzvorschläge: macht aus schnell geschriebenen Sätzen fachliche Berichtssprache, auf Deutsch und Englisch.
   Arbeitet nur mit festen Regeln auf dem Gerät. Zahlen, Namen und Fachwörter bleiben stehen, es wird nichts dazuerfunden:
   Passt keine Regel sicher, gibt es keinen Vorschlag. */
window.IMSSatz = (() => {
  'use strict';
  const up = s => (s ? s[0].toUpperCase() + s.slice(1) : s),
    low = s => (s ? s[0].toLowerCase() + s.slice(1) : s),
    B = '(?<![\\p{L}\\p{N}-])',
    E = '(?![\\p{L}\\p{N}-])',
    rx = (s, f = 'giu') => new RegExp(B + '(?:' + s + ')' + E, f);
  const gleich = (a, m) => (/^\p{Lu}/u.test(m) ? up(a) : a),
    tausch = (s, L) => {
      for (const [r, z] of L)
        s = s.replace(
          r,
          typeof z === 'function'
            ? z
            : (m, ...a) =>
                gleich(
                  z.replace(/\$(\d)/g, (q, i) => a[i - 1] || ''),
                  m
                )
        );
      return s
        .replace(/ {2,}/g, ' ')
        .replace(/ ([,.;])/g, '$1')
        .trim();
    };
  // ---------- Deutsch ----------
  const DW = [
    [rx('halt|eben mal|mal eben|mal kurz|irgendwie|quasi|sozusagen|eigentlich|natürlich'), ''],
    [rx('noch ?mal|noch einmal'), 'erneut'],
    [rx('ein (?:kleines )?bisschen|ein bissl|bisschen'), 'leicht'],
    [rx('ein paar'), 'einige'],
    [rx('jede menge|ganz viel|total viel'), 'viel'],
    [rx('kaputt(e[rsnm]?|)'), 'defekt$1'],
    [rx('kaputt ?gegangen'), 'ausgefallen'],
    [rx('ok(?:ay)?|i\\.? ?o\\.?|in ordnung'), 'in Ordnung'],
    [rx('dreckig(e[rsnm]?|)'), 'verschmutzt$1'],
    [rx('dreck'), 'Schmutz'],
    [rx('komisch(e[rsnm]?|)'), 'auffällig$1'],
    [rx('nicht mehr geht'), 'nicht mehr funktioniert'],
    [rx('nicht geht'), 'nicht funktioniert'],
    [rx('nicht (mehr )?ging'), 'nicht $1funktionierte'],
    [rx('geht (gar |überhaupt )?nicht'), 'funktioniert nicht'],
    [rx('gehen (gar |überhaupt )?nicht'), 'funktionieren nicht'],
    [rx('ging (gar |überhaupt )?nicht'), 'funktionierte nicht'],
    [rx('geht (jetzt )?wieder'), 'funktioniert wieder'],
    [rx('gehen (jetzt )?wieder'), 'funktionieren wieder'],
    [rx('läuft (jetzt )?wieder'), 'ist wieder in Betrieb'],
    [rx('gecheckt|durchgecheckt'), 'geprüft'],
    [rx('angeschaut|angeguckt'), 'begutachtet'],
    [rx('ausgewechselt|ausgetauscht|getauscht|gewechselt|neu gemacht'), 'ausgetauscht'],
    [rx('sauber ?gemacht|geputzt|abgewischt'), 'gereinigt'],
    [rx('rein ?gemacht|rein ?gebaut|reingesetzt'), 'eingebaut'],
    [rx('raus ?gemacht|raus ?genommen|raus ?gebaut'), 'ausgebaut'],
    [rx('fest ?gemacht'), 'befestigt'],
    [rx('dran ?gemacht|angemacht|angebaut'), 'montiert'],
    [rx('ab ?gemacht|abgebaut'), 'demontiert'],
    [rx('ganz gemacht|heile gemacht|gefixt|wieder hingekriegt|hingekriegt'), 'repariert'],
    [rx('nachgezogen'), 'nachgezogen'],
    [rx('neu gestartet'), 'neu gestartet'],
    [rx('rausgefunden|herausgefunden'), 'festgestellt'],
    [/,? weil(?= )/giu, ', da'],
    [rx('und dann|und danach'), 'und anschließend'],
    [rx('zu hause|daheim'), 'zu Hause'],
    [rx('superschnell'), 'sehr schnell']
  ];
  // Geschlecht häufiger Wörter; bei zusammengesetzten Wörtern zählt das Ende
  const GM =
      'filter detektor sensor motor antrieb schrank bügel kopf wagen schalter stecker verbinder strahler fühler tauscher kollimator shutter szintillator kreis fehler riss defekt test abgleich nullabgleich kontakt schlauch lüfter ventilator server rechner monitor bildschirm drucker drucksensor encoder geber riemen ring bolzen stift deckel anschluss kasten verstärker generator erzeuger transformator trafo umrichter regler messwert wert nullpunkt punkt kanal bericht kühler rückkühler zylinder magnet akku treiber switch router spalt taster knopf kompressor halter flansch'.split(
        ' '
      ),
    GF =
      'pumpe röhre anlage steuerung dichtung kühlung kette folie leuchte lampe batterie leitung verbindung sicherung schraube platine karte software hardware spannung messung kalibrierung kurve linearität wartung schmierung verdrahtung verschmutzung undichtigkeit feder kammer mutter klammer welle achse rolle walze straße spindel kurbel optik kamera antenne tastatur maus festplatte klemme elektronik schleppkette abdeckung halterung störung ursache abweichung bremse bürste düse scheibe stange hülse buchse schiene klappe schelle kante fläche stelle probe datei tabelle taste spule blende quelle kappe haube wanne tür lichtschranke'.split(
        ' '
      ),
    GN =
      'kabel fenster netzteil ventil gerät system blech rohr relais modul display lager gehäuse programm protokoll signal teil ersatzteil wasser kühlwasser öl fett backup update messsystem gestell schloss gewinde rad getriebe ventil thermometer manometer'.split(
        ' '
      );
  const PL =
    /(drähte|kabelbinder|räder|netzteile|strahler|ungen|heiten|keiten|ionen|filter|detektoren|sensoren|motoren|kabel|leitungen|schrauben|stecker|werte|bleche|geräte|antriebe|anschlüsse|teile|kontakte|schläuche|kanäle|köpfe|lampen|leuchten|röhren|pumpen|platinen|karten|sicherungen|klemmen|rollen|walzen|ketten|folien|schalter|fenster|ventile|rohre|relais|module|lager|kammern|federn|muttern|klammern|dicken|kurven|messwerte|parameter|daten|einstellungen|fehler|punkte|bolzen|ringe|riemen|abdeckungen|dichtungen|fühler|tauscher|lüfter|verbinder|arbeiten|funktionen|signale|systeme|anlagen|batterien|protokolle|spalten|taster|halter)$/i;
  const genus = w => {
    w = w.toLowerCase();
    for (const [L, g] of [
      [GF, 'die'],
      [GN, 'das'],
      [GM, 'der']
    ])
      if (L.includes(w)) return g;
    let b = '',
      o = null;
    for (const [L, g] of [
      [GF, 'die'],
      [GN, 'das'],
      [GM, 'der']
    ])
      for (const x of L)
        if (x.length > b.length && w.endsWith(x) && w.length > x.length + 1) {
          b = x;
          o = g;
        }
    if (o) return o;
    if (/(ung|heit|keit|ion|schaft|tät|ik)$/.test(w)) return 'die';
    return null;
  };
  const mzF = w => /(en|ln|rn)$/.test(w) && ((w = w.toLowerCase().replace(/n$/, '')), GF.some(x => w === x || w.endsWith(x)));
  const nomen = t => /^\p{Lu}/u.test(t),
    PRAEP =
      /^(am|an|auf|im|in|ins|aus|bei|beim|mit|nach|vom|von|vor|zum|zur|zu|unter|über|für|gegen|durch|ohne|zwischen|neben|hinter|um|wegen|laut|per|bis|seit|ab)$/i;
  // Akkusativ in Nominativ; liefert Text, Mehrzahl und Länge der ersten Wortgruppe
  function gruppe(s) {
    const T = s.split(' ');
    let i = 0,
      mz = false,
      a = (T[0] || '').toLowerCase(),
      art = '';
    const adj = m => {
      while (T[i] && !nomen(T[i]) && /^\p{Ll}[\p{L}-]*e[nrs]?$/u.test(T[i]) && !PRAEP.test(T[i])) {
        if (m) T[i] = T[i].replace(/en$/, m);
        i++;
      }
    };
    if (a === 'den') {
      T[0] = 'der';
      art = 'der';
      i = 1;
      adj('e');
    } else if (/^(einen|keinen|meinen|unseren|ihren)$/.test(a)) {
      T[0] = a.slice(0, -2);
      art = 'der';
      i = 1;
      adj('er');
    } else if (/^(das|ein|kein|dieses|jedes)$/.test(a)) {
      art = 'das';
      i = 1;
      adj();
    } else if (/^(eine|keine|diese|jede)$/.test(a)) {
      art = 'die';
      i = 1;
      adj();
      if (a === 'keine' && T[i] && genus(T[i]) !== 'die') mz = true;
    } else if (a === 'diesen' || a === 'jeden') {
      T[0] = a.slice(0, -1) + 'r';
      art = 'der';
      i = 1;
      adj('e');
    } else if (a === 'die') {
      art = 'die';
      i = 1;
      adj();
    } else if (
      a === 'alle' ||
      a === 'beide' ||
      a === 'einige' ||
      a === 'mehrere' ||
      a === 'viele' ||
      /^(zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|\d+)$/.test(a)
    ) {
      mz = true;
      i = 1;
      if (/^(alle|beide|einige)$/.test(a) && /^(die|beiden)$/.test(T[1] || '')) i = 2;
      adj();
    } else if (nomen(T[0] || '')) {
      const w0 = T[0].replace(/[^\p{L}-]/gu, ''),
        g = genus(w0),
        pl = (PL.test(w0) && !g) || /(ungen|oren|werte)$/i.test(w0) || mzF(w0);
      if (pl) {
        mz = true;
        T.unshift('die');
        i = 1;
      } else if (g) {
        T.unshift(g);
        art = g;
        i = 1;
      } else return null;
    } else {
      const j = i;
      adj();
      if (i === j || !T[i] || !nomen(T[i])) return null;
      const w0 = T[i].replace(/[^\p{L}-]/gu, ''),
        g = genus(w0);
      if (/e$/.test(T[j])) {
        if (g === 'die' && !mzF(w0)) {
          T.unshift('die');
          i++;
        } else if (PL.test(w0) || mzF(w0) || g) mz = true;
        else return null;
      } else if (/en$/.test(T[j]) && g === 'der') {
        for (let q = j; q < i; q++) T[q] = T[q].replace(/en$/, 'e');
        T.unshift('der');
        i++;
      } else if (/(er|es)$/.test(T[j])) {
        T.unshift('ein');
        i++;
      } else return null;
    }
    if (!T[i] || !nomen(T[i])) return null;
    const n = T[i].replace(/[^\p{L}-]/gu, '');
    if (art === 'die' && /^(die|diese)$/i.test(T[0])) {
      const g = genus(n);
      if (mzF(n) || (g !== 'die' && (PL.test(n) || /(en|ern|eln)$/.test(n)))) mz = true;
      else if (g !== 'die') return null;
    }
    i++;
    while (T[i] && /^(\d[\d.,/-]*|[A-Z]{1,4}\d*|Nr\.?|links|rechts|oben|unten)$/.test(T[i])) i++;
    while (T[i] && /^(des|der|vom|von|am|an|im|in)$/.test(T[i]) && T[i + 1]) {
      let j = i + 1;
      if (/^(der|dem|den)$/.test(T[j])) j++;
      while (T[j] && /^\p{Ll}\p{L}*(en|er)$/u.test(T[j])) j++;
      if (!T[j] || !nomen(T[j])) break;
      i = j + 1;
      while (T[i] && /^(\d[\d.,/-]*|[A-Z]\d*)$/.test(T[i])) i++;
    }
    return { t: T.slice(0, i).join(' '), r: T.slice(i).join(' '), mz };
  }
  // Mehrere Gruppen: „den Filter und die Dichtung“, „Filter, Kabel und Stecker“
  function gruppen(s) {
    const g = gruppe(s);
    if (!g) return null;
    const m = /^(,|und|sowie)\s*/.exec(g.r) || (/,$/.test(g.t) ? [','] : null);
    if (!m) return g;
    let r = g.r.replace(/^(,|und|sowie)\s*/, '');
    const h = gruppen(r);
    if (!h) return g;
    return { t: g.t.replace(/,$/, '') + (m[1] === ',' || !m[1] ? ', ' : ' ' + m[1] + ' ') + h.t, r: h.r, mz: true };
  }
  const PP =
      '(?:(?:ab|an|auf|aus|ein|mit|nach|vor|zu|um|zurück|wieder|fest|los|her|hin|weg|durch|frei|kalt|neu |leer|hoch|runter|heraus|herunter)?ge\\p{Ll}{2,}(?:t|en)|\\p{Ll}+iert|(?:be|ver|er|ent|zer|über|unter)\\p{Ll}{3,}(?:t|en)|(?:ab|an|auf|aus|nach|vor|ein|neu )(?:be|ver)\\p{Ll}{2,}(?:t|en)|montiert)',
    KEINPP =
      /^(bereit|bekannt|defekt|direkt|erst|verkehrt|gesamt|gesamten|gegen|gern|genommen den|unten|überhaupt|gestern|gerade|geöffneten|verschiedenen|neuen|über|betriebsbereit)$/;
  const PZ = new RegExp('^(.*?)\\s*\\b(' + PP + ')((?:,| und| und anschließend| sowie) (?:' + PP + '))*$', 'u');
  const ZEIT =
      '(?:heute|gestern|vorgestern|zunächst|zuerst|als erstes|dann|danach|anschließend|am (?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)|am ende|zum schluss|zuletzt|vor ort|außerdem|zusätzlich|heute morgen|heute früh|am vormittag|am nachmittag)',
    ZT = {
      'als erstes': 'Zunächst',
      zuerst: 'Zunächst',
      dann: 'Anschließend',
      danach: 'Anschließend',
      'am ende': 'Abschließend',
      'zum schluss': 'Abschließend',
      zuletzt: 'Abschließend',
      außerdem: 'Zusätzlich'
    };
  const zeit = z =>
    ZT[z.toLowerCase()] ||
    up(
      z.replace(/(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|morgen|vormittag|nachmittag|ort)$/i, (m, x) =>
        x.toLowerCase() === 'ort' ? 'Ort' : x.toLowerCase() === 'morgen' ? 'Morgen' : up(x.toLowerCase())
      )
    );
  // „den Filter ausgebaut und gereinigt“ → Passiv
  function passiv(k, vor) {
    const m = PZ.exec(k);
    if (!m) return null;
    const pp = k.slice(m[1].length).trim();
    for (const w of pp.split(/, | und anschließend | und | sowie /))
      if (KEINPP.test(w) || new RegExp('^' + PP + '$', 'u').test(w) === false) return null;
    let o = m[1].trim(),
      dat = '';
    const nochv = /^(auch|noch|erneut|bereits|schon|nur) /.exec(o);
    if (nochv) o = o.slice(nochv[0].length);
    if (!o) return null;
    const d = /^(dem [\p{Ll} ]*\p{Lu}[\p{L}-]*|den (?:Kunden|Mitarbeitern|Bedienern|Kollegen))\s+(?=\S)/u.exec(o);
    if (d) {
      dat = d[1];
      o = o.slice(d[0].length);
    }
    const g = gruppen(o);
    if (!g) {
      if (dat || (PRAEP.test(o.split(' ')[0]) && !/ (den|die|das|einen|eine|ein) /.test(' ' + o + ' ')))
        return (vor ? vor + ' wurde ' : 'Es wurde ') + (dat ? dat + ' ' : '') + o + ' ' + pp;
      return null;
    }
    const r = (nochv ? (nochv[1] === 'auch' ? 'ebenfalls ' : nochv[0]) : '') + (g.r ? g.r + ' ' : ''),
      w = g.mz ? 'wurden' : 'wurde';
    if (/ (den|einen|dem) \p{Lu}/u.test(' ' + g.r) && !PRAEP.test(g.r.split(' ')[0])) return null;
    if (dat) return up(dat) + ' ' + w + ' ' + g.t + ' ' + r + pp;
    return vor ? vor + ' ' + w + ' ' + g.t + ' ' + r + pp : up(g.t) + ' ' + w + ' ' + r + pp;
  }
  const MZ = s => {
    const g = gruppen(s);
    return g && !g.r ? g : null;
  };
  const INF = {
    austauschen: 'ausgetauscht',
    tauschen: 'ausgetauscht',
    wechseln: 'ausgetauscht',
    auswechseln: 'ausgetauscht',
    prüfen: 'geprüft',
    checken: 'geprüft',
    reinigen: 'gereinigt',
    putzen: 'gereinigt',
    einstellen: 'eingestellt',
    nachstellen: 'nachgestellt',
    nachziehen: 'nachgezogen',
    bestellen: 'bestellt',
    einbauen: 'eingebaut',
    ausbauen: 'ausgebaut',
    abdichten: 'abgedichtet',
    schmieren: 'geschmiert',
    messen: 'gemessen',
    nachmessen: 'nachgemessen',
    abgleichen: 'abgeglichen',
    befestigen: 'befestigt',
    erneuern: 'erneuert',
    verlegen: 'verlegt',
    auffüllen: 'aufgefüllt',
    nachfüllen: 'nachgefüllt',
    beobachten: 'beobachtet',
    klären: 'geklärt',
    ersetzen: 'ersetzt',
    instandsetzen: 'instand gesetzt',
    anpassen: 'angepasst',
    überprüfen: 'überprüft',
    sichern: 'gesichert',
    aktualisieren: 'aktualisiert'
  };
  const inf = v => INF[v] || (/ieren$/.test(v) ? v.replace(/en$/, 't') : null);
  const LEIT =
    '(?:am \\d[\\d.]*|um \\d[\\d:.]* Uhr|(?:an|bei|in|auf) (?:der|dem) \\p{Lu}[\\p{L}-]*(?: \\d+)?|(?:am|im|beim) \\p{Lu}[\\p{L}-]*(?: \\d+)?)';
  function haupt(k) {
    let m;
    if (/ gemacht$/.test(k) && /(ung|[Tt]est|[Aa]bgleich|[Cc]heck|[Bb]ackup)(en|s)?( |$)/.test(k))
      k = k.replace(/gemacht$/, 'durchgeführt');
    if ((m = /^((?:Den|Die|Das|Einen|Eine|Ein|Alle) .+?) (?:hab|habe|haben) (?:ich|wir) (.+)$/iu.exec(k)))
      return passiv(low(m[1]) + ' ' + m[2], '');
    k = k.replace(/^(so|also|ja|und)[, ]+(?=\S+ )/i, '');
    // „Danach haben wir den Filter gewechselt“, „Ich habe …“, „Habe …“, „Wir haben …“
    if ((m = new RegExp('^(' + ZEIT + ') (?:hab|habe|haben|hat) (?:ich|wir) (.+)$', 'iu').exec(k))) return passiv(m[2], zeit(m[1]));
    if (
      (m = new RegExp(
        '^(?:(?:ich|wir) )?(?:hab|habe|haben) (?:(?:ich|wir) )?(' + LEIT + ') ((?:den|die|das|einen|eine|ein|alle|beide|neue|\\d+) .+)$',
        'iu'
      ).exec(k))
    )
      return passiv(m[2], up(m[1]));
    if ((m = new RegExp('^(?:(?:ich|wir) )?(?:hab|habe|haben) (?:(?:ich|wir) )?(?:(' + ZEIT + ') )?(.+)$', 'iu').exec(k)))
      return passiv(m[2], m[1] ? zeit(m[1]) : '');
    if (
      (m =
        /^(?:(?:ich|wir|man) )?(?:muss|müssen|musst) (?:ich |wir )?((?:noch|bald|dringend|unbedingt|demnächst) )?(.+) (\p{Ll}+en)$/iu.exec(
          k
        ))
    ) {
      const p = inf(m[3]),
        g = p && gruppen(m[2].replace(/^noch /, ''));
      if (g)
        return (
          up(g.t) +
          (g.mz ? ' müssen ' : ' muss ') +
          (m[1] || /^noch /.test(m[2]) ? (m[1] || 'noch ').replace('unbedingt', 'dringend') : '') +
          (g.r ? g.r + ' ' : '') +
          p +
          ' werden'
        );
    }
    // „Filter muss noch getauscht werden“
    if (
      (m =
        /^(.+?) (muss|müssen|wurde|wurden|ist|sind|funktioniert|funktionieren|funktionierte|funktionierten|soll|sollte|hat|haben|war|waren|zeigt|zeigen|misst|läuft) (.+)$/iu.exec(
          k
        ))
    ) {
      if (/^(ich|wir|du|ihr)$/i.test(m[1])) return null;
      const g =
        nomen(m[1]) && !/^(Der|Die|Das|Ein|Eine|Es|Alle|Dem|Den|Alles|Beim|Am|Im|Bei|Kunde|Kein|Keine)\b/.test(m[1]) ? MZ(m[1]) : null;
      return (g ? up(g.t) : up(m[1])) + ' ' + m[2].toLowerCase() + ' ' + m[3];
    }
    // Stichwort: „Detektor 3 defekt“, „Filter gewechselt“
    if (
      (m =
        /^(.+?) ((?:leicht |stark |sehr |nicht |wieder )?(?:defekt|undicht|verschmutzt|locker|verstellt|verschlissen|in Ordnung|ausgefallen|gerissen|abgenutzt|korrodiert|verbogen|leer|voll|laut|betriebsbereit))$/iu.exec(
          k
        ))
    ) {
      const g = MZ(m[1]);
      if (g) return up(g.t) + (g.mz ? ' sind ' : ' ist ') + m[2];
    }
    if ((m = new RegExp('^(' + ZEIT + ') (.+)$', 'iu').exec(k))) {
      const p = passiv(m[2], zeit(m[1]));
      if (p) return p;
    }
    return passiv(
      /^\p{Lu}\p{L}*$/u.test(k.split(' ')[0]) && /^(den|die|das|einen|eine|ein|alle|beide|neue|neuen|neues)$/i.test(k.split(' ')[0])
        ? low(k)
        : k,
      ''
    );
  }
  // Zwei Aussagen mit „und“: „den Filter ausgebaut und den neuen Filter eingebaut“
  function geteilt(k) {
    const M = k.split(', ');
    if (M.length === 2 && M.every(x => new RegExp('(?:^| )' + PP + '$', 'u').test(x))) {
      const a = haupt(M[0]),
        b = haupt(M[1]);
      if (a && b && /^(Der|Die|Das|Ein|Eine|Alle) /.test(b)) return a + ' und ' + low(b);
    }
    const L = k.split(/ und (?=(?:anschließend )?(?:den|die|das|einen|eine|ein|alle) )/);
    if (L.length !== 2) return null;
    const kopf = /^((?:(?:ich|wir) )?(?:hab|habe|haben) (?:ich |wir )?)/i.exec(L[0]);
    if (!new RegExp('(?:^| )' + PP + '$', 'u').test(L[0])) return null;
    const a = haupt(L[0]);
    let s = L[1],
      z = '';
    if (/^anschließend /.test(s)) {
      z = 'anschließend';
      s = s.slice(13);
    }
    const b = passiv(s, z);
    return a && b ? a + ' und ' + low(b) : null;
  }
  const GROSS = new RegExp(
    B +
      '(' +
      [...GM, ...GF, ...GN]
        .filter(
          w =>
            !/^(defekt|test|punkt|wert|kreis|ring|teil|öl|fett|rad|maus|karte|halter|taster|feder|achse|optik|riss|kopf|knopf|kasten|stelle|mutter|probe|quelle|tür)$/.test(
              w
            )
        )
        .join('|') +
      ')' +
      E,
    'gu'
  );
  // „…, das hab ich gereinigt“, „…, dann haben wir ihn getauscht“, „anschließend hab ich den Filter gewechselt“
  const DANN = 'dann|danach|anschließend|daraufhin|gleich|sofort',
    nurPP = new RegExp(
      '^(?:(?:wieder|neu|noch|gleich|sofort|komplett|vollständig|vor Ort|erneut) )?' + PP + '(?:(?:,| und| und anschließend) ' + PP + ')*$',
      'u'
    );
  function nachsatz(t) {
    const m = new RegExp(
      '^(.{6,}?)(?:,| und|, und| -) (?:(' +
        DANN +
        ') )?(?:(?:das|den|die|ihn|sie|es|diesen|diese|dieses|dies) )?(?:hab|habe|haben) (?:ich|wir) (?:(?:das|den|die|ihn|sie|es|diesen|diese|dieses|dies) (?!\\p{Lu}))?(?:(' +
        DANN +
        ') )?(.+)$',
      'u'
    ).exec(t);
    if (!m || /\b(?:da|weil|dass|ob|damit|wenn|nachdem|bevor|obwohl)$/.test(m[1]) || /^(da|damit|nachdem|bevor|wenn|obwohl) /i.test(m[1]))
      return null;
    const z = (m[2] || m[3] || '').replace(/^(dann|danach|daraufhin)$/, 'anschließend'),
      r = m[4].trim(),
      a = haupt(m[1]) || up(m[1]);
    if (/\b(ich|wir|hab|habe|haben)\b/i.test(a + ' ' + r)) return null;
    {
      const f = /(?:^|\s)(den|die|ihn|sie)(?=\s)/.exec(t.slice(m[1].length, t.length - m[4].length));
      if (f && nurPP.test(r) && !(/^(den|ihn)$/.test(f[1]) ? /^(Der|Ein|Dieser) / : /^(Die|Eine|Alle|Beide|Einige|Diese|\d+) /).test(a))
        return null;
    }
    if (nurPP.test(r)) {
      for (const w of r.split(/, | und anschließend | und | /))
        if (KEINPP.test(w) && !/^(wieder|neu|noch|gleich|sofort|vor|Ort)$/.test(w)) return null;
      const S = /^(?:(?:Die|Alle|Beide|Einige) \p{Lu}[\p{L}-]*(?:en|n|er|s|e)? .*?)?\b(sind|waren|wurden|haben|hatten|müssen)\b/u.test(a);
      return a + ' und ' + (S ? 'wurden ' : 'wurde ') + (z ? z + ' ' : '') + r;
    }
    const b = passiv(r, z ? up(z) : '');
    return b ? a + '. ' + b : null;
  }
  function deSatz(s) {
    let t = tausch(
      s.replace(GROSS, m => up(m)),
      DW
    )
      .replace(/\b(?:total|voll|mega|extrem|richtig|ziemlich) (?=verschmutzt|verschlissen|verbogen|korrodiert|abgenutzt)/g, 'stark ')
      .replace(/\b(?:total|voll|mega|komplett|ganz) (?=defekt)/g, '')
      .replace(
        /\b(da|weil) (der|die|das) (?=(?:\p{Ll}+ ){1,4}?(?:war|ist|waren|sind|hatte|hat|wurde)$)/u,
        (m, a, b) => 'da ' + { der: 'er', die: 'sie', das: 'es' }[b] + ' '
      );
    {
      const n = nachsatz(t);
      if (n) return n;
    }
    t = t.replace(/,? und (?:ich habe|wir haben) (?:ihn|sie|es) (?=\S+$)/iu, () =>
      / (sind|waren) /.test(t) ? ' und wurden ' : ' und wurde '
    );
    const n = /^(.*?)(, da .+|,? (?:damit|sodass|so dass|dass|ob|nachdem|bevor|obwohl|wenn) .+)$/iu.exec(t),
      k = n && !/^(da|damit|nachdem|bevor|wenn|obwohl)\b/i.test(t) ? n[1].replace(/,$/, '') : t,
      r = n && k !== t ? n[2].replace(/^,? /, ', ') : '';
    if (/^(da|damit|nachdem|bevor|wenn|obwohl)\b/i.test(t)) return up(t);
    const a = /^(.*?),? aber (.+)$/i.exec(k);
    if (a) {
      const x = geteilt(a[1]) || haupt(a[1]),
        y = haupt(a[2]);
      return (x || up(a[1])) + ', aber ' + low(y || a[2]) + r;
    }
    const h = geteilt(k) || haupt(k);
    return (h || up(k)) + r;
  }
  // Nomen am Satzanfang nach „low“ wieder groß: nur Artikel und Zeitwörter werden klein geschrieben
  // ---------- Englisch ----------
  const EW = [
    [/\b(?:just|basically|actually|kind of|kinda|sort of|really|totally|simply)\b ?/gi, ''],
    [/\ba (?:little )?bit\b/gi, 'slightly'],
    [/\ba lot of\b/gi, 'considerable'],
    [/\bgonna\b/gi, 'going to'],
    [/\b(?:broken|busted|bust|kaput|dead)\b/gi, 'defective'],
    [/\bdoesn'?t work\b/gi, 'does not work'],
    [/\bdon'?t work\b/gi, 'do not work'],
    [/\bdidn'?t work\b/gi, 'did not work'],
    [/\bisn'?t working\b/gi, 'is not working'],
    [/\bwasn'?t working\b/gi, 'was not working'],
    [/\bcan'?t\b/gi, 'cannot'],
    [/\bwon'?t\b/gi, 'will not'],
    [/\bisn'?t\b/gi, 'is not'],
    [/\baren'?t\b/gi, 'are not'],
    [/\bwasn'?t\b/gi, 'was not'],
    [/\bweren'?t\b/gi, 'were not'],
    [/\b(?:ok|okay|all good)\b/gi, 'in order'],
    [
      /\bcos\b|\bcuz\b|(?<=\w )(?<!\b(?:the|root|a|possible|main|likely|no|and|will|can|may) )\bcause (?=(?:it|they|there) )/gi,
      m => 'because' + (/ $/.test(m) ? ' ' : '')
    ],
    [/\bweird\b/gi, 'abnormal'],
    [/\bworks again\b/gi, 'is operational again'],
    [/\bis (?:up and )?running again\b/gi, 'is operational again']
  ];
  const EV = {
      changed: 'replaced',
      swapped: 'replaced',
      'swapped out': 'replaced',
      exchanged: 'replaced',
      replaced: 'replaced',
      checked: 'checked',
      inspected: 'inspected',
      cleaned: 'cleaned',
      'cleaned up': 'cleaned',
      wiped: 'cleaned',
      fixed: 'repaired',
      repaired: 'repaired',
      mended: 'repaired',
      adjusted: 'adjusted',
      calibrated: 'calibrated',
      recalibrated: 'recalibrated',
      tightened: 'tightened',
      'took out': 'removed',
      removed: 'removed',
      'put in': 'installed',
      installed: 'installed',
      mounted: 'mounted',
      measured: 'measured',
      tested: 'tested',
      found: 'found',
      ordered: 'ordered',
      greased: 'lubricated',
      lubricated: 'lubricated',
      updated: 'updated',
      connected: 'connected',
      disconnected: 'disconnected',
      restarted: 'restarted',
      rebooted: 'restarted',
      reset: 'reset',
      set: 'set',
      'set up': 'set up',
      refilled: 'refilled',
      filled: 'filled',
      topped: 'topped',
      aligned: 'aligned',
      realigned: 'realigned',
      sealed: 'sealed',
      wired: 'wired',
      rewired: 'rewired',
      verified: 'verified',
      carried: 'carried',
      performed: 'performed',
      did: 'performed',
      done: 'performed',
      made: 'made',
      saved: 'saved',
      trained: 'trained',
      instructed: 'instructed',
      explained: 'explained',
      showed: 'demonstrated',
      configured: 'configured',
      opened: 'opened',
      closed: 'closed',
      marked: 'marked',
      noticed: 'noticed',
      detected: 'detected',
      discovered: 'found',
      backed: 'backed'
    },
    EI = {
      change: 'replaced',
      replace: 'replaced',
      swap: 'replaced',
      exchange: 'replaced',
      check: 'checked',
      clean: 'cleaned',
      fix: 'repaired',
      repair: 'repaired',
      adjust: 'adjusted',
      calibrate: 'calibrated',
      tighten: 'tightened',
      order: 'ordered',
      install: 'installed',
      remove: 'removed',
      measure: 'measured',
      test: 'tested',
      lubricate: 'lubricated',
      inspect: 'inspected',
      update: 'updated',
      monitor: 'monitored',
      align: 'aligned',
      seal: 'sealed',
      refill: 'refilled',
      clarify: 'clarified'
    };
  const EK = Object.keys(EV)
      .sort((a, b) => b.length - a.length)
      .join('|'),
    EZ =
      '(?:today|yesterday|then|after that|afterwards|first|finally|at the end|on site|also|additionally|this morning|on (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))',
    ET = { then: 'Subsequently', 'after that': 'Subsequently', afterwards: 'Subsequently', 'at the end': 'Finally', also: 'Additionally' },
    ezt = z => ET[z.toLowerCase()] || up(z.toLowerCase().replace(/(mon|tues|wednes|thurs|fri|satur|sun)day/, up));
  const mzE = o => {
    const a = o.trim(),
      h = a.split(/ (?:on|in|at|with|from|to|for|near|inside|under|of|by) /i)[0],
      w = (
        h
          .replace(/ [\dA-Z][\d.,A-Z-]*$/, '')
          .split(' ')
          .pop() || ''
      ).toLowerCase();
    return /^\d[\d.,]* ?(?:mm|µm|um|kV|V|mA|A|bar|°C|%|kg|m)\b/.test(a)
      ? false
      : / and /.test(h) ||
          (/^(all|both|several|some|two|three|four|five|six|seven|eight|nine|ten|\d+) /i.test(a) && !/^some [^s]+$/i.test(a)) ||
          (/[^s]s$/.test(w) && !/(ss|us|is|chassis|gas|lens|bias|optics|electronics)$/.test(w));
  };
  const dieE = o =>
    /^(?:everything|nothing|something|anything)\b/i.test(o) ||
    (/^[a-z-]+(?: [a-z-]+)? \d+$/i.test(o) && !/^(?:the|a|an|this|that) /i.test(o))
      ? o
      : /^(?:the|a|an|all|both|some|several|two|three|four|five|six|seven|eight|nine|ten|\d+|this|that|these|those|no|new|our|each|every|it|them)\b/i.test(
            o
          )
        ? o.replace(/^our /i, 'the ')
        : 'the ' + o;
  function trennE(o) {
    const m = /^(.*?)(?: (because|since|so that|as) (.+))?$/i.exec(o);
    let k = m[1],
      r = m[2] ? ' ' + m[2].toLowerCase() + ' ' + m[3] : '';
    const pr = /^(.+?)( (?:to|with|using|by|at) .+)$/i.exec(k);
    if (pr) {
      k = pr[1];
      r = pr[2] + r;
    }
    const e = /^(.+?)( (?:again|twice|once|successfully|today|yesterday|on site))$/i.exec(k);
    if (e) {
      k = e[1];
      r = e[2] + r;
    }
    return [k, r];
  }
  function hauptE(k) {
    let m,
      z = '';
    k = k.replace(/^(?:so|well|ok)[, ]+/i, '');
    if ((m = new RegExp('^(' + EZ + '),? (?=.)', 'i').exec(k))) {
      const q = k.slice(m[0].length);
      if (/^(i|we|the|"|changed|replaced|cleaned|checked)/i.test(q) || new RegExp('^(?:' + EK + ') ', 'i').test(q)) {
        z = ezt(m[1]);
        k = q;
      }
    }
    const vor = (s, o) => (z ? z + ', ' + low(s) : up(s));
    if ((m = /^(?:i|we|you|they)(?:'ve| have|'ll| will)? ?(?:still )?(?:need to|have to|must|got to|should) (\w+) (.+)$/i.exec(k))) {
      const p = EI[m[1].toLowerCase()];
      if (p) {
        const [o, r] = trennE(m[2]),
          n = dieE(o);
        return vor(n + (/should/i.test(k) ? ' should' : mzE(n) ? ' need to' : ' needs to') + ' be ' + p + r);
      }
    }
    if ((m = /^(.+?) (?:still )?needs? (?:changing|replacing)$/i.exec(k))) {
      const n = dieE(m[1]);
      return vor(n + (mzE(n) ? ' need' : ' needs') + ' to be replaced');
    }
    if ((m = new RegExp("^(?:(?:i|we)(?:'ve| have|'d| had)? (?:also |then |just )?)?(" + EK + ') (.+)$', 'i').exec(k))) {
      const v1 = m[1].toLowerCase();
      let rest = m[2];
      if (/^(that|if|whether|out|up)\b/i.test(rest)) {
        if (/^that /i.test(rest) && /^(found|noticed|detected|discovered)$/.test(v1)) return vor('it was found ' + rest);
        return null;
      }
      if (/^(it|them|this|that)\b/i.test(rest) && !/^(this|that) \w/i.test(rest))
        return vor((/^them/i.test(rest) ? 'they were ' : rest.split(' ')[0].toLowerCase() + ' was ') + EV[v1] + rest.replace(/^\w+/, ''));
      let v2 = '';
      const u = new RegExp('^and (?:then )?(' + EK + ') (.+)$', 'i').exec(rest);
      if (u) {
        v2 = EV[u[1].toLowerCase()];
        rest = u[2];
      }
      const u2 = new RegExp('^(.+?),? and (?:then )?(' + EK + ') (.+)$', 'i').exec(rest);
      if (u2 && !/^(it|them)$/i.test(u2[3])) {
        const n1 = dieE(u2[1]),
          [o2, r2] = trennE(u2[3]),
          n2 = dieE(o2);
        return vor(
          n1 + (mzE(n1) ? ' were ' : ' was ') + EV[v1] + ' and ' + n2 + (mzE(n2) ? ' were ' : ' was ') + EV[u2[2].toLowerCase()] + r2
        );
      }
      if (u2) {
        v2 = EV[u2[2].toLowerCase()];
        rest = u2[1];
      }
      const [o, r] = trennE(rest),
        n = dieE(o);
      return vor(n + (mzE(n) ? ' were ' : ' was ') + EV[v1] + (v2 ? ' and ' + v2 : '') + r);
    }
    if (
      (m = new RegExp(
        '^((?:the |new |old )?[a-z][\\w -]*?) (?:is |are |was |were |has been |have been |got )?(changed|swapped|exchanged|replaced|checked|cleaned|fixed|repaired|adjusted|calibrated|tightened|removed|installed|measured|tested|ordered|lubricated|greased|updated)( .+)?$',
        'i'
      ).exec(k))
    ) {
      if (/^(i|we|it|not|he|she|they)$/i.test(m[1]) || /\b(not|to|be)$/i.test(m[1])) return null;
      const n = dieE(m[1]),
        jetzt = / (?:is|are) /.test(k.slice(m[1].length, m[1].length + 5));
      return vor(n + (jetzt ? (mzE(n) ? ' are ' : ' is ') : mzE(n) ? ' were ' : ' was ') + EV[m[2].toLowerCase()] + (m[3] || ''));
    }
    if (
      (m =
        /^((?:the )?[a-z][\w -]*?) ((?:slightly |badly |not )?(?:defective|leaking|dirty|loose|worn|in order|empty|cracked|corroded|misaligned))$/i.exec(
          k
        ))
    ) {
      if (/\b(is|are|was|were|be|the|looks|seems)$/i.test(m[1])) return null;
      const n = dieE(m[1]);
      return vor(n + (mzE(n) ? ' are ' : ' is ') + m[2]);
    }
    return null;
  }
  function enSatz(s) {
    const t = tausch(s, EW),
      a = /^(.*?),? but (.+)$/i.exec(t);
    if (a) {
      const x = hauptE(a[1]),
        y = hauptE(a[2]);
      return (x || up(a[1])) + ', but ' + (y ? low(y) : a[2]);
    }
    const c = /^(.*?),? and ((?:it|they|now|everything) .+)$/i.exec(t);
    if (c) return (hauptE(c[1]) || up(c[1])) + ' and ' + c[2];
    return hauptE(t) || up(t);
  }
  // ---------- Zusammenfassen: gleiche Sache oder gleiche Arbeit in zwei Sätzen ----------
  function teile(s, l) {
    const m =
      l === 'de'
        ? /^(?:(Anschließend|Zusätzlich) (wurden?) ((?:der|die|das|ein|eine|alle|beide|einige) .+?)|((?:Der|Die|Das|Ein|Eine|Alle|Beide|Einige) .+?) (wurden?)) ([^,;.]+)$/u.exec(
            s
          )
        : /^((?:The|All|Both|A|An|Some|Several) .+?) (was|were) ([^,;.]+)$/.exec(s);
    if (!m) return null;
    if (l === 'en') return { o: m[1], w: m[2], p: m[3], z: '' };
    let o = m[3],
      p = m[6];
    if (m[1]) {
      const i = p.search(new RegExp('(?:^| )' + PP + '(?:$| und| anschl)', 'u'));
      const k = o + ' ' + p,
        j = PZ.exec(k);
      if (!j) return null;
      o = j[1].trim();
      p = k.slice(j[1].length).trim();
      if (i < 0 && !p) return null;
    }
    return { o: up(o || m[4]), w: m[2] || m[5], p, z: m[1] || '' };
  }
  const reinPP = (p, l) =>
    l === 'en' ? /^\w+(ed|t|n)( and \w+(ed|t|n))*$/.test(p) : new RegExp('^' + PP + '(( und|,) ' + PP + ')*$', 'u').test(p);
  function verbinde(a, b, l) {
    const x = teile(a, l),
      y = teile(b, l);
    if (!x || !y) return null;
    const u = l === 'en' ? ' and ' : ' und ';
    if (y.z === 'Zusätzlich' || x.z) return null;
    if (x.o.toLowerCase() === y.o.toLowerCase() && reinPP(x.p, l) && reinPP(y.p, l) && x.p !== y.p)
      return x.o + ' ' + x.w + ' ' + (x.p.includes(u) ? x.p.replace(u, ', ') : x.p) + u + (y.z ? 'anschließend ' : '') + y.p;
    if (!y.z && x.p === y.p && reinPP(x.p, l) && x.o !== y.o && (x.o + y.o).length < 110)
      return (x.o.includes(u) ? x.o.replace(u, ', ') : x.o) + u + low(y.o) + (l === 'en' ? ' were ' : ' wurden ') + x.p;
    return null;
  }
  // ---------- Aufruf ----------
  // Text in Sätze zerlegen, mit Position. Abkürzungen, Zahlen und Daten trennen nicht
  function saetze(t) {
    const o = [];
    let a = 0;
    for (let i = 0; i <= t.length; i++) {
      const c = t[i],
        ende =
          i === t.length ||
          c === '\n' ||
          (/[.!?;]/.test(c) &&
            (i + 1 === t.length || /\s/.test(t[i + 1])) &&
            !(
              c === '.' &&
              (/(?:^|[\s(])(?:\p{L}|Nr|ca|bzw|usw|inkl|evtl|ggf|max|min|approx|No|incl|Fa|Str|Tel|ehem)$/iu.test(t.slice(a, i)) ||
                (/(?:^|\s)\d{1,2}$/.test(t.slice(a, i)) && i + 1 < t.length))
            ));
      if (!ende) continue;
      const roh = t.slice(a, c === '\n' || i === t.length ? i : i + 1),
        v = /^\s*(?:[-–•*]\s+|\d+\)\s+)?/.exec(roh)[0].length;
      if (roh.trim()) o.push({ a: a + v, e: a + roh.trimEnd().length, s: roh.trimEnd().slice(v), fertig: i < t.length });
      a = i + 1;
    }
    return o;
  }
  // Ein Satz; null, wenn nichts zu verbessern ist
  function satz(s, l) {
    const m = /^([\s\S]*?)([.!?;]*)$/.exec(s.trim()),
      k = m[1].trim();
    if (/\?/.test(m[2]) || k.length < 6 || k.length > 260 || k.split(/\s+/).length < 2 || /[:|\t\n„“"]/.test(k) || /https?:|@/.test(k))
      return null;
    let r;
    try {
      r = (l === 'en' ? enSatz : deSatz)(k);
    } catch (e) {
      return null;
    }
    if (!r) return null;
    r = up(r.replace(/\s+/g, ' ').trim());
    // Sicherheit: jede Zahl und jedes Kürzel muss noch da sein
    const z = x => (x.match(/\d+(?:[.,:]\d+)*/g) || []).join(' ');
    if (
      z(r).split(' ').sort().join() !== z(k).split(' ').sort().join() ||
      (l === 'en' ? /^(I|We)\b/ : /^(Ich|Wir|Hab|Habe|Haben)\b|\b(habe|haben) (ich|wir)\b|\b(ich habe|wir haben)\b/).test(r) ||
      /(\bder den\b|\bdas die\b|\bwurden? (?:war|waren|ist|sind|hat|haben|wurden?|worden)\b|, (?:das|den|die|ihn) (?:\p{Ll}+)$|\b(?:hab|habe|haben) (?:ich|wir)\b|undefined)/u.test(
        r
      )
    )
      return null;
    r += /[.!]$/.test(r) ? '' : '.';
    return r.replace(/[.!]+$/, '') === k ? null : r;
  }
  // Vorschlag für den letzten fertigen Satz; mit dem Satz davor zusammengefasst, wenn beide zusammengehören
  function vorschlag(t, l, pos = t.length, alles) {
    const L = saetze(t.slice(0, pos)).filter(x => alles || x.fertig || /[.!?;]$/.test(x.s));
    if (!L.length) return null;
    const x = L[L.length - 1],
      n = satz(x.s, l),
      v = L[L.length - 2];
    if (v && !/\n/.test(t.slice(v.e, x.a))) {
      const c = verbinde((satz(v.s, l) || v.s).replace(/[.!;]+$/, ''), (n || x.s).replace(/[.!;]+$/, ''), l);
      if (c && c.replace(/[\s.]/g, '') !== (v.s + x.s).replace(/[\s.]/g, ''))
        return { a: v.a, e: x.e, alt: t.slice(v.a, x.e), neu: c + '.', zus: true };
    }
    return n ? { a: x.a, e: x.e, alt: x.s, neu: n } : null;
  }
  return { satz, saetze, vorschlag, verbinde };
})();
