/* Service Tool – Befund: führt alle Prüfungen zusammen. Welche Ursache bleibt übrig, was lässt sich mit einem oder zwei Blechsätzen sicher sagen,
   und welche Prüfpunkte sind unauffällig, auffällig oder nicht prüfbar? Rechnet nur, zeigt nichts an. */
window.IMSBefund = (() => {
  'use strict';
  const MW = window.IMSMess,
    GU = window.IMSGuete,
    WI = window.IMSWicht,
    sg = MW.sg,
    us = MW.us,
    f = MW.f;
  // Genauigkeit eines Blechs als 1 s in µm. Ohne Angabe gilt ± 1 µm
  const genau = s => t => (s && s.um > 0 ? s.um / 2 : s && s.u > 0 ? (t * s.u) / 200 : 0.5);
  // So genau kann der Blechsatz den Abgleich im Ganzen bestätigen, in % (95 %)
  const satzGenau = (P, u) => {
    const w = P.reduce((s, p) => s + (p[1] / u(p[1])) ** 2, 0);
    return w > 0 ? 200 / Math.sqrt(w) : null;
  };
  const NEBEN = /^(bereich|luecke|anzahl|wdh|plan|planfalsch|loch|leer|aufl)$/;
  const haupt = E => E.P.find(p => p.st === 'warn' && !NEBEN.test(p.id)) || null;
  // ---------- Ursache genauer benennen ----------
  // ns: Zahl der Blechsätze vor Ort (1, 2 oder unbekannt)
  function klaeren(E, T, ns) {
    const p = haupt(E);
    if (!p || !T || !T.klar) return;
    const U = T.ur,
      sicher = U.length === 1 && /^(blech|satz)$/.test(U[0].k);
    if (!/^(null|versatz|krumm|offen|driftv|stapel)$/.test(p.id) && !(p.id === 'streu' && sicher)) return;
    const
      B = U.filter(u => u.k === 'blech'),
      hat = k => U.find(u => u.k === k),
      neu = (id, t, w, te, ja, nein, g) => Object.assign(p, { id, t, w, te, ja, nein, g });
    if (hat('bleche') && U.length === 1)
      return neu(
        'sollblech',
        'Die Bleche sind nicht genau genug für diese Prüfung',
        'Mehrere Bleche weichen etwas von ihrer eingetragenen Dicke ab, ohne gemeinsames Muster. Für die Anlage spricht nichts.',
        'Bleche reinigen und die auffälligen Dicken neu messen.',
        'Die Werte passen jetzt: Es war Schmutz.',
        'Die Abweichungen bleiben gleich: Blechsatz wichten. Die Anlage nicht verstellen.',
        'w'
      );
    const um_ = v => sg(v, 2) + ' µm';
    if (B.length === 1 && U.length === 1)
      return neu(
        'sollblech',
        (T.mehr ? 'Vor allem Blech ' : 'Blech ') + B[0].b + ' ist wahrscheinlich etwa ' + f(Math.abs(B[0].v), 2) + ' µm ' + (B[0].v < 0 ? 'dünner' : 'dicker') + ' als eingetragen',
        T.mehr ? 'Auch andere Bleche weichen von ihrer eingetragenen Dicke ab. Für die Anlage spricht nichts.' : 'Die Stapel mit diesem Blech liegen daneben, die ohne dieses Blech stimmen. Die Anlage ist in Ordnung.',
        T.mehr ? 'Alle Bleche reinigen, dann den Blechsatz wichten.' : 'Blech reinigen, Nummer prüfen und einzeln neu messen.',
        'Der Fehler ist weg: Es war Schmutz oder ein falsches Blech. Betroffene Dicken neu messen.',
        'Der Fehler bleibt: Blechsatz wichten oder ohne dieses Blech planen. Die Anlage nicht verstellen.',
        'w'
      );
    if (hat('null') && B.length) {
      const n = B.slice(0, 2).map(b => b.b);
      return neu(
        'null',
        'Nullpunkt oder Blech ' + n.join(' oder ') + ' (' + um_(hat('null').v) + ')',
        (n.length === 1 ? 'Dieses Blech liegt' : 'Diese Bleche liegen') + ' in jedem Stapel. Mit den bisherigen Messungen lässt sich beides nicht trennen.',
        'Zwei andere Bleche mit fast gleicher Dicke einzeln messen.',
        'Sie zeigen denselben Fehler: Es ist der Nullpunkt. Fenster reinigen, danach Nullabgleich.',
        'Sie stimmen: Es liegt am Blech. Den Abgleich nicht ändern.',
        'v'
      );
    }
    if (B.length > 1 && B.length === U.length)
      return neu(
        'sollblech',
        'Ein Blech stimmt nicht: ' + B.slice(0, 3).map(b => b.b).join(' oder '),
        'Diese Bleche liegen immer zusammen im Stapel. Welches es ist, zeigen erst einzelne Messungen.',
        'Diese Bleche reinigen und einzeln messen.',
        'Der Fehler ist weg: Es war Schmutz. Betroffene Dicken neu messen.',
        'Der Fehler bleibt bei einem Blech: Blechsatz wichten oder ohne dieses Blech planen.',
        'v'
      );
    if (hat('satz') && U.length === 1)
      return neu(
        'satz',
        'Die beiden Blechsätze passen nicht zusammen (' + sg(hat('satz').v, 3) + ' %)',
        'Blechsatz ' + hat('satz').b + ' liegt daneben, der andere stimmt. Die Anlage ist wahrscheinlich in Ordnung.',
        'Zertifikat und Material von Blechsatz ' + hat('satz').b + ' prüfen.',
        'Er hat ein anderes Material: Legierungskorrektur einstellen und neu messen.',
        'Material und Zertifikat stimmen: Blechsatz ' + hat('satz').b + ' wichten.',
        'w'
      );
    if (hat('bogen') && U.length === 1 && p.id !== 'krumm')
      return neu(
        'krumm',
        'Die Werte liegen über die Dicke in einem Bogen',
        'Größter Abstand etwa ' + sg(hat('bogen').v, 3) + ' %. ' + (T.zeit ? 'Drift ist es nicht, hin und zurück kommt dasselbe heraus.' : 'Das kann die Kennlinie sein oder Drift, weil jede Dicke nur einmal gemessen wurde.'),
        T.zeit ? 'Zwei weitere Dicken in der größten Lücke messen.' : 'Dieselben Dicken noch einmal messen, diesmal von dick nach dünn.',
        T.zeit ? 'Der Bogen bestätigt sich: Kennlinie neu aufnehmen (Linearisierung).' : 'Hin und zurück derselbe Bogen: Kennlinie neu aufnehmen (Linearisierung).',
        T.zeit ? 'Der Bogen verschwindet: Stapel und Bleche prüfen.' : 'Die Werte haben sich verschoben: Es ist Drift.',
        T.zeit ? 'w' : 'v'
      );
    if (hat('abgl') && p.id === 'versatz') {
      if (T.zwei)
        return neu(
          'versatz',
          p.t,
          'Beide Blechsätze zeigen dieselbe Abweichung. Es liegt am Abgleich oder an der Legierungskorrektur.',
          'Eingestelltes Material und Legierungskorrektur prüfen.',
          'Das Material war falsch: richtig einstellen und neu messen.',
          'Das Material stimmt: Anlage neu abgleichen.',
          'w'
        );
      if (ns === 1)
        return neu(
          'versatz',
          p.t,
          'Der Abgleich stimmt nicht mehr, oder der ganze Blechsatz liegt gleich weit daneben. Mit einem Blechsatz allein ist das nicht zu trennen.',
          'Eingestelltes Material prüfen. Dann mit dem letzten Besuch vergleichen, bei dem derselbe Blechsatz benutzt wurde.',
          'Damals stimmten die Werte: Die Anlage hat sich verstellt. Neu abgleichen.',
          'Damals war es genauso: Es liegt am Blechsatz. Den Faktor nicht ändern, den Satz wichten.',
          'v'
        );
    }
  }
  // ---------- Eine einzelne Messung daneben ----------
  // Bei nur zwei Wiederholungen: Springt genau ein Paar weit auseinander und liegt sonst nichts außerhalb, war es eine einmalige Störung
  function einzeln(E) {
    const p = haupt(E),
      G = E.G.filter(g => g.s > 0 && g.n > 1 && g.l);
    if (!E.aus || E.aus > 2 || !p || !/^(ukanal|kanal|offen|streu|null|krumm)$/.test(p.id) || G.length < 6) return;
    const aus = E.M.filter(m => m.aus);
    if (new Set(aus.map(m => m.k + '|' + m.s)).size !== 1) return;
    const W = g => (Math.max(...g.L.map(m => m.i)) - Math.min(...g.L.map(m => m.i))) / g.s * 100,
      a = G.find(g => g.k === aus[0].k && g.s === aus[0].s);
    if (!a) return;
    const S = G.filter(g => g !== a).map(W).sort((x, y) => x - y),
      gross = Math.max(6 * S[S.length >> 1], 1.5 * S[S.length - 1], (a.l / a.s) * 100);
    if (W(a) <= gross) return;
    const m = aus.reduce((x, y) => (Math.abs(y.d) > Math.abs(x.d) ? y : x));
    E.P = E.P.filter(q => q === p || !/^(ukanal|kanal|offen|streu|null|krumm)$/.test(q.id));
    Object.assign(p, {
      id: 'ausr',
      t: 'Eine einzelne Messung fällt aus der Reihe',
      w: (E.KN.length > 1 ? m.k + ' bei ' : 'Bei ') + us(m.s) + ' µm liegt ein Wert ' + sg((m.d / m.s) * 100, 3) + ' % daneben. Die Wiederholung und alle anderen Messungen passen.',
      te: 'Dieselbe Dicke noch dreimal messen, ohne etwas zu verändern.',
      ja: 'Der Fehler ist weg: einmalige Störung. Im Bericht erwähnen.',
      nein: 'Der Fehler kommt wieder: Kontakt, Kabel und Detektor dieses Kanals prüfen.',
      g: 'w'
    });
  }
  // ---------- Hilft ein neuer BS-Faktor wirklich? ----------
  // Liefert '' oder den Grund, warum die App keinen Faktor vorschlägt
  function bsSperre(E, T, satzU, eins) {
    const p = haupt(E);
    if (!p) return '';
    if (/^(null|krumm|driftv?|kdrift|streu|ausr|sollwert|sollblech|satz|stapel|offen)$|^blech/.test(p.id)) return 'ursache';
    if (p.id === 'versatz' && eins && T && T.abgl && satzU != null && Math.abs(T.abgl.v) <= satzU) return 'satz';
    return '';
  }
  const sperre = (E, warum) => {
    if (!warum) return;
    for (const k of E.KA) {
      if (k.kor == null) continue;
      Object.assign(k, { lohnt: false, neu: null, kor: null, btn: null, rest: Math.max(Math.abs(k.lo), Math.abs(k.hi)) });
      if (k.aus) k.z = 'Erst Ursache klären';
    }
    E.bsWarum = warum;
  };
  // ---------- Alle Prüfpunkte, auch wenn alles in Ordnung ist ----------
  const ST = { ok: 'unauffällig', auff: 'auffällig', mag: 'möglich', nein: 'nicht prüfbar' };
  function punkte(x) {
    const E = x.E,
      T = x.T,
      ids = new Set(E.P.map(p => p.id)),
      hatP = r => E.P.find(p => r.test(p.id)),
      mehr = E.G.some(g => g.n > 1),
      ur = k => (T && T.klar ? T.ur.filter(u => u.k === k) : []),
      allein = T && T.klar && T.ur.length === 1,
      r = x.R && GU.drifttest(E, x.R),
      L = [],
      add = (k, n, art, st, t) => L.push({ k, n, art, st, t });
    // Drift
    if (r && r.art !== 'folge')
      add('drift', 'Drift', 'folge', /^(drift|beides)$/.test(r.art) ? 'auff' : 'ok', /^(drift|beides)$/.test(r.art) ? 'Der Drift-Test zeigt ' + sg(r.b, 3) + ' % vom Anfang bis zum Ende.' : 'Der Drift-Test zeigt keine Drift.');
    else if (E.drift) add('drift', 'Drift', 'folge', ids.has('drift') ? 'auff' : ids.has('kdrift') ? 'auff' : 'ok', sg(E.drift.b, 3) + ' % vom Anfang bis zum Ende der Messung.' + (ids.has('kdrift') ? ' Ein Kanal wandert anders als die übrigen.' : ''));
    else if (ids.has('driftv')) add('drift', 'Drift', 'folge', 'mag', hatP(/^driftv$/).w);
    else if (T && T.drift) add('drift', 'Drift', 'folge', ur('drift').length ? (allein ? 'auff' : 'mag') : 'ok', sg(T.drift.v, 3) + ' % vom Anfang bis zum Ende der Messung.');
    else add('drift', 'Drift', 'folge', 'nein', 'Jede Dicke wurde nur einmal gemessen. Ein zweiter Durchgang von dick nach dünn zeigt, ob die Werte wandern.');
    // Kennlinie
    const n = E.SW.filter(s => s > 0).length;
    if (n < 4) add('krumm', 'Kennlinie', 'linear', 'nein', 'Dafür braucht es mindestens vier Dicken.');
    else
      add('krumm', 'Kennlinie', 'linear', ur('bogen').length ? (allein && T.zeit ? 'auff' : 'mag') : ids.has('krumm') ? (hatP(/^krumm$/).g === 'w' ? 'auff' : 'mag') : 'ok', (E.lw ? 'Linearitätsfehler ' + f(E.lw.l.nlp, 3) + ' % vom größten Sollwert.' : '') + (ur('bogen').length ? ' Bogen etwa ' + sg(ur('bogen')[0].v, 3) + ' %.' : ''));
    // Nullpunkt
    const z = E.Z.filter(q => q.s > 0 && q.p != null);
    if (n < 2) add('null', 'Nullpunkt', 'null', 'nein', 'Dafür braucht es mindestens zwei Dicken.');
    else
      add('null', 'Nullpunkt', 'null', ur('null').length ? (allein ? 'auff' : 'mag') : ids.has('null') && !(T && T.klar) ? 'mag' : 'ok', ur('null').length ? sg(ur('null')[0].v, 2) + ' µm bei allen Dicken.' + (allein ? '' : ' Es kann auch an einem Blech liegen.') : 'Die dünnste Dicke liegt ' + sg(z[0].d, 2) + ' µm neben dem Soll.');
    // Versatz
    if (n < 2) add('versatz', 'Versatz', 'versatz', 'nein', 'Dafür braucht es mindestens zwei Dicken.');
    else {
      const m = z.map(q => q.p).sort((a, b) => a - b)[z.length >> 1],
        // Erklärt eine andere Ursache alles, ist der Versatz nur ihre Folge
        ve = ur('abgl').length || (ids.has('versatz') && !allein);
      add('versatz', 'Versatz', 'versatz', ve ? (T && T.zwei ? 'auff' : 'mag') : 'ok', 'Im Mittel liegen die Dicken ' + sg(m, 3) + ' % neben dem Soll.' + (ve && !(T && T.zwei) ? ' Ob es der Abgleich oder der Blechsatz ist, zeigt ein zweiter Blechsatz.' : !ve && ids.has('drift') ? ' Das kommt von der Drift.' : ''));
    }
    // Kanäle
    if (E.KN.length < 2) add('kanal', 'Kanäle untereinander', 'kanal', 'nein', 'Es gibt nur einen Kanal.');
    else {
      const p = hatP(/^(kanal|ukanal|block)$/),
        m = E.KA.map(k => k.mi).sort((a, b) => a - b),
        md = m[m.length >> 1],
        w = E.KA.reduce((a, k) => (Math.abs(k.mi - md) > Math.abs(a.mi - md) ? k : a));
      add('kanal', 'Kanäle untereinander', 'kanal', p ? 'auff' : 'ok', p ? p.t + '.' : 'Am weitesten von den anderen entfernt ist ' + w.k + ' mit ' + sg(w.mi - md, 3) + ' %.');
    }
    // Ausreißer und Streuung
    const wdh = 'Jede Dicke wurde nur einmal gemessen.';
    if (!mehr) {
      add('ausr', 'Ausreißer', 'ausr', 'nein', wdh);
      add('streu', 'Streuung', 'streu', 'nein', wdh);
    } else {
      const p = hatP(/^ausr/),
        q = hatP(/^streu$/),
        na = E.G.every(g => g.n < 3);
      add('ausr', 'Ausreißer', 'ausr', p ? 'auff' : 'ok', p ? p.w : 'Kein einzelner Wert fällt aus der Reihe.' + (na ? ' Bei zwei Wiederholungen sind nur große Sprünge erkennbar.' : ''));
      add('streu', 'Streuung', 'streu', q ? 'auff' : 'ok', q ? q.t + '.' : E.sd ? 'Größte Streuung ' + f(E.sd.v, 3) + ' % bei ' + E.sd.g.k + ', ' + us(E.sd.g.s) + ' µm.' + (ids.has('drift') ? ' Das kommt von der Drift.' : '') : '');
    }
    // Stapel und Bleche
    const bl = hatP(/^(blech|stapel|sollblech|satz)/),
      ub = ur('blech'),
      meh = ur('bleche').length;
    if (!x.plan || !x.plan.length) add('stapel', 'Stapel und Bleche', 'stapel', 'nein', 'Ohne Messplan weiß die App nicht, welche Bleche auflagen.');
    else
      add('stapel', 'Stapel und Bleche', 'stapel', bl ? 'auff' : ub.length || meh ? 'mag' : 'ok', bl ? bl.t + '.' : ub.length ? 'Infrage kommt Blech ' + ub.slice(0, 3).map(b => b.b).join(' oder ') + '.' : meh ? 'Mehrere Bleche weichen etwas ab.' : 'Kein Blech und kein Stapel fällt auf.');
    return L;
  }
  // Auffälliges für die Frage, ob es ins Dokument für den Kunden soll
  const funde = x => {
    const o = [];
    for (const p of punkte(x)) if (p.st === 'auff' || p.st === 'mag') o.push({ n: p.n, st: p.st, t: p.t });
    if (x.D && GU) {
      const r = GU.drehtest(x.E, x.D);
      if (r) for (const a of r.A) if (/^(kanal|blech)$/.test(a.f)) o.push({ n: 'Drehtest', st: 'auff', t: 'Kanal ' + a.k + ': Der Fehler liegt am ' + (a.f === 'kanal' ? 'Kanal' : 'Blech') + '.' });
    }
    return o;
  };
  // Dieselben Funde als kurzer Text für den Bericht
  const EN = { Drift: 'Drift', Kennlinie: 'Characteristic', Nullpunkt: 'Zero point', Versatz: 'Offset', 'Kanäle untereinander': 'Channels compared', Ausreißer: 'Outlier', Streuung: 'Scatter', 'Stapel und Bleche': 'Stacks and plates', Drehtest: 'Rotation test' },
    fundText = (L, en) => L.map(q => (en ? EN[q.n] + ': ' + (q.st === 'auff' ? 'conspicuous' : 'possible') + '.' : q.n + ': ' + q.t));
  return { einzeln, fundText, genau, satzGenau, haupt, klaeren, bsSperre, sperre, punkte, funde, ST, WI };
})();
