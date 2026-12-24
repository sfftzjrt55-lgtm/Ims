/* IMS IBN & Bericht 2.19 – Gerät verloren: Schritt für Schritt Zugriffe sperren. Dazu die Schalter für Berichtssperre, Werksmodus und Fachwörter. */
const VL = () => W_.verl || (W_.verl = {});
function verloren() {
  const an = !!(window.IMSSync && IMSSync.verbunden()),
    v = VL(),
    S9 = [
      [
        'orten',
        'Gerät orten und sperren',
        'Beim iPhone in „Wo ist?“ auf „Als verloren markieren“, beim Android-Handy unter „Mein Gerät finden“ auf „Sperren“. Ist es weg, dort auch „Gerät löschen“ wählen.',
        [
          ['iPhone: Wo ist?', 'https://www.icloud.com/find'],
          ['Android: Gerät finden', 'https://www.google.com/android/find']
        ]
      ],
      [
        'abgl',
        'Abgleich trennen und Dropbox-Ordner leeren',
        an || v.abgl
          ? 'Danach kommen auf dem verlorenen Gerät keine neuen Daten mehr an. Auf diesem Gerät bleibt alles erhalten.'
          : 'Auf diesem Gerät ist kein Abgleich eingeschaltet. War das verlorene Gerät verbunden, mach trotzdem Schritt 3.',
        an ? [['Jetzt trennen und leeren', '#trennen']] : []
      ],
      [
        'drop',
        'In Dropbox der App den Zugriff nehmen',
        'Melde dich bei Dropbox an, öffne „Verbundene Apps“, wähle die IMS-App und tippe auf „Trennen“. Erst damit ist auch die Anmeldung des verlorenen Geräts ungültig.',
        [['Dropbox: Verbundene Apps', 'https://www.dropbox.com/account/connected_apps']]
      ],
      [
        'pw',
        'Passwort auf diesem Gerät ändern',
        'Nötig, wenn jemand dein Passwort gesehen haben könnte oder es irgendwo notiert war. Das verlorene Gerät behält sein altes Passwort.',
        [['Passwort ändern', '#pw']]
      ],
      [
        'neu',
        'Abgleich mit neuem Schlüssel einrichten',
        'Beim Verbinden erzeugt die App einen neuen Schlüssel. Der alte passt dann zu nichts mehr. Wähle dabei auch ein neues Abgleich-Passwort. Dein neues Handy verbindest du danach wie beim ersten Mal.',
        [['Zum Abgleich', '#sy']]
      ],
      [
        'ims',
        'Deine Firma informieren',
        'Auf dem Gerät liegen Kundendaten, wenn auch verschlüsselt. Sag deinem Vorgesetzten oder dem Datenschutz bei IMS Bescheid, am besten noch heute.',
        []
      ]
    ],
    n = S9.filter(x => v[x[0]]).length;
  full(
    'Gerät verloren oder gestohlen',
    `<p>Die Daten in der App sind mit deinem Passwort verschlüsselt. Ohne Passwort kann ein Finder sie nicht lesen. Ein kurzes oder leicht zu erratendes Passwort schützt aber wenig. Geh diese Punkte der Reihe nach durch.</p><p class="mut" id="vlN">${n} von ${S9.length} erledigt</p><ol class="vl">${S9.map(([k, t, x, B]) => `<li class="${v[k] ? 'ok' : ''}"><label class="chk"><input type="checkbox" data-k="${k}"${v[k] ? ' checked' : ''}><span>${t}<span class="mut">${x}</span></span></label>${B.length ? `<div class="row">${B.map(([l, u]) => `<button class="sm" data-u="${u}">${l}</button>`).join('')}</div>` : ''}</li>`).join('')}</ol><p class="msg" id="vlM" role="status"></p><button class="ghost sm" id="vlX">Haken zurücksetzen</button>`,
    [['Schließen', 'pri', () => closeFull()]]
  );
  $('fuIn').onchange = e => {
    const k = e.target.dataset.k;
    if (!k) return;
    if (e.target.checked) v[k] = today();
    else delete v[k];
    saveW();
    e.target.closest('li').classList.toggle('ok', e.target.checked);
    $('vlN').textContent = S9.filter(x => v[x[0]]).length + ' von ' + S9.length + ' erledigt';
  };
  $('fuIn').onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'vlX') {
      delete W_.verl;
      saveW();
      return verloren();
    }
    const u = b.dataset.u;
    if (!u) return;
    if (u[0] !== '#') {
      window.open(u, '_blank', 'noopener,noreferrer');
      return;
    }
    if (u === '#pw') {
      closeFull();
      view('set');
      for (const i of ['secSec']) $(i).open = true;
      $('bPw').click();
      $('pwBox').scrollIntoView({ block: 'center' });
      return;
    }
    if (u === '#sy') {
      closeFull();
      view('set');
      $('secSy').open = true;
      $('secSy').scrollIntoView();
      return;
    }
    if (
      (await ask(
        'Abgleich trennen?',
        '<p>Die App löscht den verschlüsselten Ordner in Dropbox und trennt dieses Gerät. Deine Aufträge auf diesem Gerät bleiben erhalten.</p>',
        [
          ['x', 'Abbrechen', 'pri'],
          ['ok', 'Trennen und leeren']
        ]
      )) !== 'ok' ||
      !KEY
    )
      return;
    b.disabled = true;
    $('vlM').textContent = 'Lösche in Dropbox …';
    try {
      await SY.trennen(true);
      if (!KEY) return;
      VL().abgl = today();
      saveW();
      verloren();
      $('vlM').textContent = 'Getrennt. Der Ordner in Dropbox ist leer. Mach jetzt mit Schritt 3 weiter.';
    } catch (x) {
      b.disabled = false;
      $('vlM').textContent =
        'Das hat nicht geklappt: ' +
        (fehlerText(x) || 'kein Internet') +
        ' Versuch es noch einmal oder lösche den App-Ordner direkt in Dropbox.';
    }
  };
}
$('bVerl').onclick = verloren;
$('sWerk').onchange = e => werk(e.target.checked);
$('sSperr').onchange = e => {
  if (e.target.checked) delete W_.nzu;
  else W_.nzu = 1;
  saveW();
};

const schutzZeig = () => {
  if (!W_) return;
  $('sWerk').checked = !!S.set.werk;
  $('sSperr').checked = !W_.nzu;
};
