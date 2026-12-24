/* IMS IBN & Bericht 2.19 – Regeln für neue Passwörter und Bremse bei falschen Versuchen. Ohne Oberfläche, ohne Internet */
const PW_MIN = 12;
window.IMSPasswort = (() => {
  // Wörter und Tastenfolgen, die beim Raten zuerst probiert werden
  const LEICHT = (
    'passwort password kennwort geheim secret hallo hello willkommen welcome admin test muster demo login start sommer winter herbst ' +
    'fruehling schatz liebe love baby super master dragon monkey football fussball bayern schalke berlin hamburg muenchen koeln ' +
    'deutschland germany iphone samsung apple google dropbox messsysteme messsystem bericht service wartung ibn ims firma arbeit ' +
    'montag dienstag mittwoch donnerstag freitag samstag sonntag januar februar maerz april mai juni juli august september oktober november dezember'
  )
    .split(' ')
    .sort((a, b) => b.length - a.length);
  const REIHEN = ['abcdefghijklmnopqrstuvwxyz', '01234567890', 'qwertzuiop', 'qwertyuiop', 'asdfghjkl', 'yxcvbnm', 'zxcvbnm'];
  const glatt = s =>
    s
      .toLowerCase()
      .replace(/ä/g, 'ae')
      .replace(/ö/g, 'oe')
      .replace(/ü/g, 'ue')
      .replace(/ß/g, 'ss')
      .replace(/[^a-z0-9]/g, '');
  const buchstaben = s => s.replace(/[@4]/g, 'a').replace(/3/g, 'e').replace(/1/g, 'i').replace(/0/g, 'o').replace(/[5$]/g, 's');
  // Länge des Teils, der nicht erraten wird: ohne leichte Wörter, Tastenreihen, Jahre und Wiederholungen
  function rest(s) {
    for (const w of LEICHT) s = s.split(w).join('|');
    s = s.replace(/(?:19|20)\d\d/g, '|');
    for (const r of REIHEN)
      for (const q of [r, [...r].reverse().join('')])
        for (let n = q.length; n >= 3; n--) for (let i = 0; i + n <= q.length; i++) s = s.split(q.slice(i, i + n)).join('|');
    s = s.replace(/(.{1,6}?)\1+/g, '$1');
    return s.replace(/\|/g, '').length;
  }
  /** Prüft ein neues Passwort. Rückgabe: '' oder ein Satz, was fehlt. Länge zählt mehr als Sonderzeichen (OWASP ASVS 6.2). */
  function pruefe(pw) {
    if (pw.length < PW_MIN) return 'Mindestens ' + PW_MIN + ' Zeichen.';
    if (pw.length > 256) return 'Höchstens 256 Zeichen.';
    if (new Set(pw).size < 5) return 'Das ist zu leicht zu erraten. Nimm verschiedene Zeichen.';
    // Zeichen anderer Schriften zählen voll
    const g = glatt(pw),
      fremd = [...pw].filter(c => /[^\u0000-\u024f]/.test(c)).length;
    if (Math.min(rest(g), rest(glatt(buchstaben(pw.toLowerCase())))) + fremd < 5)
      return 'Das ist zu leicht zu erraten. Nimm zum Beispiel drei Wörter, die nichts miteinander zu tun haben.';
    return '';
  }
  // ---------- Bremse: nach fünf falschen Versuchen warten, jedes Mal doppelt so lang, höchstens 15 Minuten ----------
  // Gegen das Probieren am Gerät. Wer den Speicher kopiert, umgeht sie, dagegen helfen Passwortlänge und Rechenaufwand.
  const N = 'ims-fehl';
  const lese = () => {
    try {
      const m = /^(\d{1,4})\|(\d{1,15})$/.exec(localStorage.getItem(N) || '');
      return m ? { n: +m[1], t: Math.min(+m[2], Date.now()) } : { n: 0, t: 0 };
    } catch (e) {
      return { n: 0, t: 0 };
    }
  };
  const pause = n => (n < 5 ? 0 : Math.min(900, 30 * 2 ** (n - 5)) * 1000);
  /** Sekunden bis zum nächsten erlaubten Versuch */
  const warten = () => {
    const f = lese();
    return Math.max(0, Math.ceil((f.t + pause(f.n) - Date.now()) / 1000));
  };
  function falsch() {
    try {
      localStorage.setItem('ims-fehl', Math.min(9999, lese().n + 1) + '|' + Date.now());
    } catch (e) {}
  }
  function richtig() {
    try {
      localStorage.removeItem(N);
    } catch (e) {}
  }
  /** Wirft, solange gewartet werden muss */
  function frei() {
    const s = warten();
    if (s) throw new IMSFehler('Zu viele falsche Versuche. Warte noch ' + (s < 91 ? s + ' Sekunden.' : Math.ceil(s / 60) + ' Minuten.'));
  }
  return Object.freeze({ pruefe, warten, falsch, richtig, frei });
})();
