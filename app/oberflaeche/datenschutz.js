/* Service Tool 2.19 – Datenschutz: Auskunft über gespeicherte Daten, Suche nach Personen, Aufbewahrung und Aufräumen */
// ---------- Seite „Datenschutz“, auch ohne Anmeldung lesbar ----------
const DS_ABGLEICH = () => !!(SY && KEY && SY.an());
function dsZeig() {
  const A = [
    [
      'Wozu die App da ist',
      'Mit der App schreibst du Berichte, Checklisten, Zeiten und Reisekosten für deine Einsätze. Sie wertet nichts über dich oder andere aus, zeigt keine Werbung und zählt keine Besuche.'
    ],
    [
      'Welche Daten',
      'Deine Angaben (Name, Personalnummer, Startort, Unterschrift), Angaben zu Kunden und Ansprechpartnern, Einsatz- und Arbeitszeiten, Fotos, Messwerte, Belege, Dokumente zu Ersatzteilen und Standorte von Anlagen, die du selbst speicherst.'
    ],
    [
      'Wo sie liegen',
      'Nur auf deinem Gerät, verschlüsselt mit deinem Passwort (AES-256). Unverschlüsselt sind dort nur technische Angaben: gewählte Sprache, Firmenlogo der Sperrseite, ein Zufallswert für die Verschlüsselung, Zähler für falsche Passwörter, die Face-ID-Kennung und am Laptop der gewählte Ablageordner. Dateien, die du speicherst oder sendest, sind nicht mehr durch die App geschützt.'
    ],
    [
      'Wer sie bekommt',
      'Niemand, solange du nichts sendest. Der Abgleich über Dropbox ist ausgeschaltet, bis du ihn einrichtest. Dann liegen die Daten verschlüsselt bei Dropbox, einem Anbieter aus den USA. Er kann sie nicht lesen, sieht aber Größe und Zeitpunkt.'
    ],
    [
      'Internet',
      'Die App selbst kommt von GitHub, einem Anbieter aus den USA. Beim ersten Öffnen und bei Updates sieht GitHub wie jeder Webserver deine Internetadresse. Danach läuft die App ohne Internet. Links zu Karten öffnen sich erst, wenn du tippst, und übergeben nur Koordinaten.'
    ],
    [
      'Wer verantwortlich ist',
      'Für Kunden- und Einsatzdaten ist die Firma verantwortlich, für die du arbeitest. Kläre dort, ob du die App und den Abgleich dafür benutzen darfst und wie lange Daten bleiben sollen.'
    ],
    [
      'Rechte',
      'Wer wissen will, was über ihn gespeichert ist, kann Auskunft, Berichtigung und Löschung verlangen. Mit „Person oder Firma suchen“ findest du die Stellen. Beschwerden nimmt die Datenschutzbehörde des Bundeslands an.'
    ],
    [
      'Löschen',
      'Einzelne Aufträge löschst du im Auftrag oder über „Alte Aufträge aufräumen“, alles zusammen über „Alles löschen“. Schon gesendete Dateien und Sicherungen musst du selbst löschen.'
    ]
  ];
  full('Datenschutz', `<div class="dsT">${A.map(([t, x]) => `<h3>${t}</h3><p>${x}</p>`).join('')}</div>`, [
    ['Schließen', 'pri', () => closeFull()]
  ]);
}
$('bDs').onclick = $('lockDs').onclick = dsZeig;

// ---------- Person oder Firma suchen (Auskunft, Berichtigung, Löschung) ----------
// Durchsucht jeden Text in allen Einträgen. Fotos, PDF- und Word-Dateien enthalten keinen durchsuchbaren Eintrag und stehen als Hinweis dabei.
const DS_JSON = /^(meta|wsp|zeit|lib|doc:.*|al:.*|hi:.*)$/;
function dsTexte(o, fn, tiefe = 0) {
  if (tiefe > 40 || o == null) return;
  if (typeof o === 'string' || typeof o === 'number') return fn(String(o));
  if (typeof o !== 'object') return;
  for (const k of Object.keys(o)) {
    fn(k);
    dsTexte(o[k], fn, tiefe + 1);
  }
}
const dsWo = k => {
  if (k === 'wsp') return ['Auftragsliste, Archiv, Planung und Anlagenakte', ''];
  if (k === 'zeit') return ['Arbeitsnachweise und Zeiten', ''];
  if (k === 'lib') return ['Vorlagen und eigene Angaben', ''];
  if (k.startsWith('hi:')) return ['Messverlauf einer Anlage', ''];
  const id = k === 'meta' ? S.did : k.slice(k.indexOf(':') + 1),
    t = W_.list.find(t => t.docs.some(d => d.id === id));
  if (!t) return ['Bericht ohne Auftrag', ''];
  const d = t.docs.find(d => d.id === id);
  return [`${k.startsWith('al:') ? 'Früherer Bericht zu ' : ''}${tripName(t)}, ${KN[d.kind] || 'Bericht'}`, id];
};
async function dsSuche(wort) {
  const w = wort.trim().toLowerCase(),
    key = KEY,
    M = new Map();
  flushMeta();
  await saveQ;
  for (const k of await kkeys()) {
    if (KEY !== key) return null;
    // Das geöffnete Dokument steht in „meta“, seine Kopie unter doc: zählt nicht doppelt
    if (typeof k !== 'string' || !DS_JSON.test(k) || k === 'doc:' + S.did) continue;
    const o = await getJ(k).catch(() => null);
    if (!o) continue;
    const T = [];
    dsTexte(o, s => {
      const i = s.toLowerCase().indexOf(w);
      if (i >= 0) T.push(s.slice(Math.max(0, i - 30), i + w.length + 50).replace(/\s+/g, ' '));
    });
    if (!T.length) continue;
    const [n, id] = dsWo(k),
      e = M.get(n) || { n, id, z: 0, T: new Set() };
    e.z += T.length;
    for (const x of T) if (e.T.size < 4) e.T.add(x);
    M.set(n, e);
  }
  return [...M.values()].sort((a, b) => b.z - a.z);
}
function dsPerson() {
  let L = [];
  full(
    'Person oder Firma suchen',
    '<p>Zeigt, wo ein Name in deinen Daten vorkommt. Das brauchst du, wenn jemand Auskunft oder Löschung verlangt.</p><label for="dsN">Name</label><input id="dsN" autocomplete="off" autocapitalize="words" spellcheck="false"><button class="pri" id="dsG" style="width:100%;margin-top:10px">Suchen</button><div class="msg" id="dsM" role="status"></div><div id="dsL"></div>',
    [['Schließen', '', () => closeFull()]]
  );
  const los = async () => {
    const w = $('dsN').value.trim(),
      m = $('dsM');
    $('dsL').innerHTML = '';
    if (w.length < 3) {
      m.textContent = 'Gib mindestens drei Zeichen ein.';
      return;
    }
    m.textContent = 'Suche …';
    $('dsG').disabled = true;
    const r = await dsSuche(w).catch(() => null);
    if (!KEY || !$('dsL')) return;
    $('dsG').disabled = false;
    if (!r) {
      m.textContent = 'Die Suche hat nicht geklappt. Versuch es noch einmal.';
      return;
    }
    L = r;
    m.textContent = r.length ? (r.length === 1 ? 'An 1 Stelle gefunden.' : `An ${r.length} Stellen gefunden.`) : 'Nichts gefunden.';
    $('dsL').innerHTML =
      r
        .map(
          (x, i) =>
            `<div class="dsE"><b>${esc(x.n)}</b><span class="mut">${x.z === 1 ? '1 Treffer' : x.z + ' Treffer'}</span><ul>${[...x.T].map(t => `<li>${esc(t)}</li>`).join('')}</ul>${x.id ? `<button class="sm" data-ds="${i}">Öffnen</button>` : ''}</div>`
        )
        .join('') +
      '<p class="mut">Fotos, PDF- und Word-Dateien kann die Suche nicht lesen. Sieh sie bei den gefundenen Aufträgen selbst durch.</p>' +
      (r.length ? '<button id="dsT">Ergebnis als Textdatei speichern</button>' : '');
  };
  $('dsG').onclick = los;
  $('dsN').onkeydown = e => {
    if (e.key === 'Enter') los();
  };
  $('fuIn').onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'dsT') {
      const t = [
        TX('Gespeicherte Daten zu') + ': ' + $('dsN').value.trim(),
        TX('Stand') + ': ' + today().split('-').reverse().join('.'),
        '',
        ...L.flatMap(x => [x.n + ' (' + x.z + ')', ...[...x.T].map(s => '  - ' + s), ''])
      ].join('\r\n');
      download('Auskunft ' + today() + '.txt', new Blob(['\ufeff' + t], { type: 'text/plain' }));
    } else if (b.dataset.ds) {
      const x = L[+b.dataset.ds];
      closeFull();
      if (x.id !== S.did) await openDoc(x.id);
      if (KEY) view('fill');
    }
  };
}
$('bDsP').onclick = dsPerson;

// ---------- Aufbewahrung: alte, fertige Aufträge melden und nach Bestätigung löschen ----------
const DS_FRIST = [12, 24, 36, 0];
const dsMonate = () => (DS_FRIST.includes(W_.auf) ? W_.auf : 24);
function dsAlt() {
  const m = dsMonate();
  if (!W_ || !m) return [];
  const g = new Date();
  g.setMonth(g.getMonth() - m);
  const grenze = g.toLocaleDateString('sv'),
    akt = trip(),
    M = new Map();
  for (const x of arListe()) {
    if (x.t === akt || (x.t && !x.t.fertig && !x.t.saved)) continue;
    const k = x.t || x.e,
      a = M.get(k) || { t: x.t || null, E: new Set(), n: x.n, nr: x.nr, bis: '' };
    if (x.e) a.E.add(x.e.id);
    if (x.bis > a.bis) a.bis = x.bis;
    M.set(k, a);
  }
  return [...M.values()].filter(a => a.bis && a.bis < grenze).sort((a, b) => a.bis.localeCompare(b.bis));
}
function dsAuf() {
  const L = dsAlt(),
    m = dsMonate();
  full(
    'Alte Aufträge aufräumen',
    `<p>Kundendaten sollen nur so lange bleiben, wie du sie brauchst. Die App erinnert dich, löscht aber nie von selbst.</p><label for="dsF">Erinnern nach</label><select id="dsF">${DS_FRIST.map(x => `<option value="${x}"${x === m ? ' selected' : ''}>${x ? x + ' Monaten' : 'Nie'}</option>`).join('')}</select>${
      L.length
        ? `<h3 style="margin:18px 0 6px">${L.length === 1 ? '1 Auftrag ist älter' : L.length + ' Aufträge sind älter'}</h3><p class="note">Frag deine Firma, welche Unterlagen noch aufgehoben werden müssen, und speichere vorher den Auftragsordner.</p>${L.map((a, i) => `<label class="chk"><input type="checkbox" data-al="${i}"><span>${esc(a.n)}<span class="mut">${esc([a.nr, 'bis ' + arD(a.bis)].filter(Boolean).join(', '))}</span></span></label>`).join('')}`
        : `<p class="mut" style="margin-top:14px">${m ? 'Kein fertiger Auftrag ist älter.' : 'Die Erinnerung ist aus.'}</p>`
    }<div class="msg" id="dsM" role="status"></div>`,
    [
      ['Schließen', '', () => closeFull()],
      ...(L.length
        ? [
            [
              'Ausgewählte löschen',
              'pri',
              async () => {
                const W = [...$('fuIn').querySelectorAll('[data-al]:checked')].map(b => L[+b.dataset.al]);
                if (!W.length) {
                  $('dsM').textContent = 'Wähle zuerst Aufträge aus.';
                  return;
                }
                const v = await ask(
                  W.length === 1 ? 'Auftrag endgültig löschen?' : W.length + ' Aufträge endgültig löschen?',
                  '<p>Berichte, Fotos, Messwerte, Belege und Arbeitsnachweise dieser Aufträge werden gelöscht. Mit eingeschaltetem Abgleich auch auf deinen anderen Geräten.</p><p class="mut">Die Anlage bleibt mit Datum und Art des Besuchs in der Anlagenakte.</p>',
                  [
                    ['nein', 'Abbrechen', 'pri'],
                    ['ja', 'Endgültig löschen']
                  ]
                );
                if (v !== 'ja' || !KEY) return;
                await dsLoesch(W);
                if (!KEY) return;
                dsAuf();
                $('dsM').textContent = W.length === 1 ? '1 Auftrag gelöscht.' : W.length + ' Aufträge gelöscht.';
              }
            ]
          ]
        : [])
    ]
  );
  $('dsF').onchange = e => {
    W_.auf = +e.target.value;
    saveW();
    dsAuf();
  };
}
async function dsLoesch(W) {
  for (const a of W) {
    if (a.t && a.t !== trip()) await dropTrip(a.t);
    if (!KEY) return;
    for (const id of a.E) if (ZT.ein(id) && !W_.list.some(t => t.docs.some(d => d.eid === id))) ZT.entfernen(id);
  }
  saveW();
  await saveQ;
  if (!KEY) return;
  renderAll();
  renderAltNote();
}
$('bDsA').onclick = dsAuf;
// Hinweis auf „Heute“, höchstens alle 90 Tage
function renderAltNote() {
  const b = $('altNote'),
    n = W_ && !(W_.aufX && Date.now() - W_.aufX < 90 * 864e5) ? dsAlt().length : 0;
  b.hidden = !n;
  b.innerHTML = n
    ? `<b>${n === 1 ? '1 alter Auftrag' : n + ' alte Aufträge'}</b><p class="mut" style="margin:4px 0 8px">Seit mehr als ${dsMonate()} Monaten fertig. Brauchst du die Kundendaten noch?</p><div class="row"><button class="sm" data-b="1">Ansehen</button><button class="sm ghost" data-b="0">Später</button></div>`
    : '';
}
$('altNote').onclick = e => {
  const b = e.target.closest('[data-b]');
  if (!b) return;
  W_.aufX = Date.now();
  saveW();
  renderAltNote();
  if (b.dataset.b === '1') dsAuf();
};

// ---------- Passwort beim Eintippen ansehen ----------
document.addEventListener('click', e => {
  const b = e.target.closest('[data-pwz]');
  if (!b) return;
  const an = b.getAttribute('aria-pressed') !== 'true';
  b.setAttribute('aria-pressed', an);
  const n = TX(an ? 'Passwort verbergen' : 'Passwort anzeigen');
  if (b.querySelector('svg')) b.setAttribute('aria-label', n);
  else b.textContent = n;
  for (const i of b.dataset.pwz.split(' ')) if ($(i)) $(i).type = an ? 'text' : 'password';
});
