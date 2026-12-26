/* Service Tool – Hinweis auf Neues nach einem Update, Fenster „Was ist neu“ und die Einführung mit Lichtkegel. Texte: sprache/neues.js. */
const EF = (() => {
  'use strict';
  const { V, E } = window.IMSNeues,
    en = () => IMSSprache.en,
    T = (d, e) => (en() ? e : d),
    jetzt = V[0][0],
    karte = $('neuKa'),
    tour = $('tour');
  let schritt = 0,
    weg = [],
    zurueck = null;
  // Zahlen vergleichen, nicht Text: 2.9 ist älter als 2.32
  const neuer = (a, b) => {
    const [x, y] = [a, b].map(v => String(v).split('.').map(Number));
    return x[0] - y[0] || (x[1] || 0) - (y[1] || 0) || (x[2] || 0) - (y[2] || 0);
  };
  const frisch = () => !W_.neuV && !W_.list.some(t => t.docs.length) && !$('meV').value.trim();
  function gelesen() {
    if (!W_ || W_.neuV === jetzt) return;
    W_.neuV = jetzt;
    saveW();
    zeig();
  }
  // ---------- Hinweis auf „Heute“ ----------
  function zeig() {
    karte.hidden = !W_ || !!W_.neuV && neuer(W_.neuV, jetzt) >= 0;
    if (karte.hidden) {
      karte.innerHTML = '';
      return;
    }
    const f = frisch();
    karte.innerHTML = `<div><b>${f ? T('Neu hier?', 'New here?') : T('Neu in Version ', 'New in version ') + jetzt}</b><p class="mut">${esc(f ? T('Eine Minute zeigt dir das Wichtigste.', 'One minute shows you the most important things.') : (en() ? V[0][3] : V[0][2])[0])}</p></div><div class="row"><button class="sm" id="neuX">${f ? T('Nein danke', 'No thanks') : T('Ausblenden', 'Hide')}</button><button class="sm pri" id="neuA">${f ? T('Einführung starten', 'Start introduction') : T('Ansehen', 'View')}</button></div>`;
    $('neuX').onclick = gelesen;
    $('neuA').onclick = () => {
      gelesen();
      f ? los() : fenster();
    };
  }
  function fenster() {
    full(
      'Was ist neu',
      `<div data-nt="1"><button id="neuT" style="width:100%">${T('Einführung starten', 'Start introduction')}</button>${V.map(([v, d, a, b], i) => `<section class="card neuV"><h2>${T('Version ', 'Version ')}${v}${i ? '' : ` <i class="tag">${T('deine Version', 'your version')}</i>`}</h2><p class="mut">${d}</p><ul>${(en() ? b : a).map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>`).join('')}</div>`,
      [['Schließen', 'pri', () => closeFull()]]
    );
    $('neuT').onclick = () => {
      closeFull();
      los();
    };
  }
  // ---------- Einführung ----------
  const ziel = q => q && [...document.querySelectorAll(q)].find(e => e.checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().width);
  function los() {
    closeFull();
    view('fill');
    setFocus(false);
    schritt = 0;
    setTimeout(() => {
      if (!KEY) return;
      weg = E.filter(x => !x[0] || ziel(x[0]));
      zurueck = document.activeElement;
      if (!tour.open) tour.showModal();
      male();
    }, 350);
  }
  function male() {
    const [q, d, e] = weg[schritt],
      z = ziel(q),
      letzter = schritt === weg.length - 1;
    if (z && !z.closest('.appbar,.tabbar')) z.scrollIntoView({ block: 'center' });
    $('toT').textContent = T(d, e)[0];
    $('toX').textContent = T(d, e)[1];
    $('toN').textContent = schritt + 1 + T(' von ', ' of ') + weg.length;
    $('toZ').textContent = T('Zurück', 'Back');
    $('toZ').hidden = !schritt;
    $('toE').textContent = T('Überspringen', 'Skip');
    $('toE').hidden = letzter;
    $('toW').textContent = letzter ? T('Loslegen', 'Get started') : T('Weiter', 'Next');
    lege();
    $('toT').focus({ preventScroll: true });
  }
  // Lichtkegel um das Ziel, Karte darüber oder darunter, wo mehr Platz ist
  function lege() {
    if (!tour.open) return;
    const z = ziel(weg[schritt][0]),
      k = $('toK').style,
      c = $('toC').style;
    $('toK').hidden = !z;
    tour.classList.toggle('mitte', !z);
    c.top = c.bottom = c.left = '';
    if (!z) return;
    const r = z.getBoundingClientRect(),
      p = 6,
      o = Math.max(4, r.top - p),
      u = Math.min(innerHeight - 4, r.bottom + p),
      l = Math.max(4, r.left - p),
      w = Math.min(innerWidth - 4, r.right + p) - l;
    Object.assign(k, { top: o + 'px', left: l + 'px', width: w + 'px', height: u - o + 'px' });
    const b = $('toC').offsetWidth,
      h = $('toC').offsetHeight;
    // Hohe schmale Ziele wie die Leiste am Laptop: Karte daneben
    if (u - o > innerHeight * 0.6 && innerWidth - l - w > b + 24) {
      c.left = l + w + 16 + 'px';
      c.top = Math.max(16, (innerHeight - h) / 2) + 'px';
      return;
    }
    c.left = Math.min(Math.max(12, l + w / 2 - b / 2), innerWidth - b - 12) + 'px';
    if (innerHeight - u >= h + 20 || innerHeight - u > o) c.top = Math.min(u + 12, innerHeight - h - 12) + 'px';
    else c.top = Math.max(12, o - h - 12) + 'px';
  }
  const ende = () => tour.open && tour.close();
  $('toW').onclick = () => (schritt < weg.length - 1 ? (schritt++, male()) : ende());
  $('toZ').onclick = () => schritt && (schritt--, male());
  $('toE').onclick = ende;
  tour.addEventListener('close', () => {
    gelesen();
    if (zurueck && zurueck.isConnected) zurueck.focus({ preventScroll: true });
    zurueck = null;
  });
  tour.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'ArrowRight') $('toW').click();
    else if (e.key === 'ArrowLeft') $('toZ').click();
  });
  addEventListener('resize', lege);
  $('neuGo').onclick = fenster;
  $('tourGo').onclick = los;
  let war = document.body.classList.contains('locked');
  new MutationObserver(() => {
    const ist = document.body.classList.contains('locked');
    if (ist === war) return;
    war = ist;
    if (ist) {
      // Sperren mitten in der Einführung: ohne etwas zu merken schließen
      if (tour.open) tour.close();
      karte.hidden = true;
      karte.innerHTML = '';
    } else zeig();
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  return { zeig, fenster, los, ende, neuer, jetzt };
})();
