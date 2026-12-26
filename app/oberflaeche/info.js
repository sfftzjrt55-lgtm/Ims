/* Service Tool – Info-Funktion: kleines „i“ in Knöpfen, Info zur Seite, Info-Modus. Texte: sprache/infos.js.
   Das Zeichen malt die Gestaltung über data-inf, im Knopf selbst steht nichts Zusätzliches. */
const IN = (() => {
  'use strict';
  const { K, S: SEITE, F } = window.IMSInfos,
    ZONE = 44,
    ZIEL = 'button,summary,label,select,input:not([type=checkbox],[type=file]),textarea,a[href],[role=button]',
    // Auffang-Einträge stehen nicht in der Liste, sie sagen dort nichts Neues
    REST = ['f-datum', 'f-ok', 'f-zu', 'f-ab', 'f-feldx'],
    MIT_I = K.filter(k => k[2])
      .map(k => k[1])
      .join(','),
    en = () => IMSSprache.en,
    T = (d, e) => (en() ? e : d),
    X = k => (en() ? k[5] : k[4]),
    FOLGE = {
      k: ['Zeigt nur an, ändert nichts', 'Only shows, changes nothing'],
      r: ['Lässt sich wieder ändern', 'Can be changed again'],
      x: ['Löscht oder ersetzt Daten', 'Deletes or replaces data'],
      s: ['Sperrt die unterschriebenen Zeiten', 'Locks the signed times'],
      d: ['Erstellt eine Datei', 'Creates a file'],
      n: ['Braucht Internet', 'Needs internet']
    };
  const dlg = $('inf');
  let modus = false,
    durch = false,
    zurueck = null;
  // ---------- Finden ----------
  const eintrag = e => K.find(k => e.matches(k[1]));
  const seite = () => {
    if (document.body.classList.contains('locked')) return 'lock';
    const v = document.body.dataset.view || 'fill';
    return v === 'fill' && document.body.classList.contains('schreib') ? 'bericht' : SEITE[v] ? v : 'fill';
  };
  const fenster = () => {
    if ($('full').hidden) return null;
    const t = $('fuT').dataset.de || '',
      d = F.find(f => f[0].test(t));
    return d ? (en() ? d[2] : d[1]) : null;
  };
  const sicht = e => !e.closest('[hidden]') && getComputedStyle(e).display !== 'none';
  // ---------- Zeichen in den Knöpfen ----------
  let warte = 0;
  const merk = new WeakMap(),
    // Suchen kostet Zeit. Solange sich ein Knopf nicht ändert, gilt der gemerkte Eintrag.
    schnell = e => {
      const s = e.id + '|' + e.className + '|' + (e.dataset.inf ? e.attributes.length - 1 : e.attributes.length) + (e.hasAttribute('data-eng') ? 'e' : ''),
        m = merk.get(e);
      if (m && m.s === s) return m.k;
      const k = e.matches(MIT_I) ? eintrag(e) : null;
      merk.set(e, { s, k });
      return k;
    };
  function malen() {
    warte = 0;
    for (const e of document.querySelectorAll('button,label')) {
      const k = schnell(e);
      if (!k || !k[2] || e.closest('#side,#sideU,#lock')) {
        if (e.dataset.inf) delete e.dataset.inf;
        continue;
      }
      if (e.dataset.inf !== k[0]) e.dataset.inf = k[0];
      // Sehr schmale Knöpfe bekommen kein Zeichen, sie sind über Info-Modus und Seiten-Info erklärt
      const b = e.offsetWidth;
      if (b) e.toggleAttribute('data-eng', b < 104);
    }
    // Nur bei echter Änderung setzen: Sonst löst das den Beobachter unten wieder aus, und die App arbeitet im Leerlauf
    const zu = !fenster();
    if ($('fuI').hidden !== zu) $('fuI').hidden = zu;
  }
  const plane = () => warte || (warte = setTimeout(malen, 60));
  new MutationObserver(plane).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'open', 'data-view'] });
  addEventListener('resize', plane);
  // ---------- Fenster ----------
  const absatz = x => `<p>${esc(x[1])}</p>${x[2].length ? `<h3>${T('So geht’s', 'How to')}</h3><ol>${x[2].map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}${x[3] ? `<div class="inT"><b>${T('Gut zu wissen', 'Good to know')}</b><p>${esc(x[3])}</p></div>` : ''}`,
    marke = k => (FOLGE[k[3]] ? `<p class="inM ${k[3]}">${T(...FOLGE[k[3]])}</p>` : '');
  function auf(titel, html, knoepfe) {
    $('inT').textContent = titel;
    $('inI').innerHTML = html;
    $('inB').innerHTML = '';
    for (const [l, c, f] of knoepfe) {
      const b = document.createElement('button');
      b.textContent = l;
      b.className = c;
      b.onclick = f;
      $('inB').append(b);
    }
    if (!dlg.open) {
      zurueck = document.activeElement;
      dlg.showModal();
    }
    $('inI').scrollTop = 0;
    $('inT').focus({ preventScroll: true });
  }
  const zu = () => dlg.open && dlg.close();
  dlg.addEventListener('close', () => {
    if (zurueck && zurueck.isConnected) zurueck.focus({ preventScroll: true });
    zurueck = null;
  });
  dlg.addEventListener('keydown', e => e.stopPropagation());
  dlg.addEventListener('click', e => e.target === dlg && zu());
  $('inX').onclick = zu;
  const fertig = () => [T('Verstanden', 'Got it'), 'pri', zu],
    alle = () => (fenster() ? [T('Alle Infos dieses Fensters', 'All info on this window'), '', zeigFenster] : [T('Alle Infos dieser Seite', 'All info on this page'), '', zeigSeite]);
  function zeigKnopf(k, e) {
    const x = X(k),
      aus = e && e.disabled ? `<p class="inA">${T('Dieser Knopf ist gerade nicht aktiv. Es fehlt noch ein Schritt davor, oder es gibt nichts zu tun.', 'This button is not active right now. A step before it is missing, or there is nothing to do.')}</p>` : '';
    // Ohne eigene Erklärung steht wenigstens der Name des Felds in der Überschrift
    const f = k[0] === 'f-feldx' && e && ((e.labels && e.labels[0]) || (e.tagName === 'LABEL' && e));
    const kn = [alle()];
    if (modus && e && !e.disabled && k[3] === 'k')
      kn.unshift([
        T('Jetzt öffnen', 'Open now'),
        '',
        () => {
          zu();
          aus_();
          durch = true;
          try {
            e.click();
          } finally {
            durch = false;
          }
        }
      ]);
    auf((f && f.textContent.trim().slice(0, 60)) || x[0], aus + absatz(x) + marke(k), [...kn, fertig()]);
  }
  // Alle Funktionen in einem Bereich, jede einmal, als aufklappbare Liste
  const funde = wo => {
      const da = new Set();
      for (const e of wo.querySelectorAll(ZIEL)) {
        if (e.closest('[hidden]')) continue;
        const k = eintrag(e);
        if (k && !REST.includes(k[0])) da.add(k);
      }
      return da;
    },
    liste = (da, t) =>
      da.size
        ? `<h3>${t}</h3><div class="inL">${[...da]
            .map(k => [k, X(k)])
            .map(([k, d]) => `<details><summary>${esc(d[0])}</summary><div>${absatz(d)}${marke(k)}</div></details>`)
            .join('')}</div>`
        : '',
    modusKnopf = () =>
      `<button class="inG" id="inMo"><b>${T('Info-Modus einschalten', 'Switch on info mode')}</b><span>${T('Danach erklärt sich jeder Knopf, den du antippst, statt etwas auszuführen.', 'Every button you tap then explains itself instead of doing something.')}</span></button>`,
    modusAn = () => $('inMo') && ($('inMo').onclick = () => (zu(), an_()));
  function zeigSeite() {
    const s = seite(),
      x = SEITE[s][en() ? 1 : 0],
      wo = s === 'lock' ? $('lock') : document.querySelector('.app .view[data-view="' + document.body.dataset.view + '"]'),
      da = funde(wo || document.body);
    if (s !== 'lock')
      for (const e of document.querySelectorAll('.appbar button,.appbar label')) {
        const k = sicht(e) && eintrag(e);
        if (k) da.add(k);
      }
    const kn = [];
    if (x[4] && s !== 'lock')
      kn.push([
        T('Zur Anleitung', 'Open the guide'),
        '',
        () => {
          zu();
          closeFull();
          anZeig(x[4]);
        }
      ]);
    auf(
      x[0],
      absatz(x) +
        (s === 'lock' ? '' : modusKnopf()) +
        liste(da, T('Funktionen auf dieser Seite', 'Functions on this page')),
      [...kn, fertig()]
    );
    modusAn();
  }
  const zeigFenster = () => {
    const x = fenster();
    if (!x) return;
    auf(x[0], absatz(x) + modusKnopf() + liste(funde($('full')), T('Funktionen in diesem Fenster', 'Functions in this window')), [fertig()]);
    modusAn();
  };
  // ---------- Info-Modus ----------
  function an_() {
    modus = true;
    document.body.classList.add('infm');
    $('imT').textContent = T('Info-Modus: Tippe an, was du wissen willst.', 'Info mode: tap what you want to know.');
    $('imX').textContent = T('Beenden', 'Finish');
    $('imB').hidden = false;
  }
  function aus_() {
    modus = false;
    document.body.classList.remove('infm');
    $('imB').hidden = true;
  }
  $('imX').onclick = aus_;
  const halt = e => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  // Ausgegraute Knöpfe melden keinen Tipp. Sie werden über ihre Lage gefunden.
  const unter = e => {
    const z = e.target.closest && e.target.closest(ZIEL);
    if (z) return z;
    for (const b of document.querySelectorAll('button:disabled')) {
      const r = b.getBoundingClientRect();
      if (r.width && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom && (e.target === b || e.target.contains(b))) return b;
    }
    return null;
  };
  const imZeichen = (b, e) => {
    if (!b.dataset.inf || b.hasAttribute('data-eng') || document.body.classList.contains('ohnei')) return false;
    if (!e.detail) return false; // Tastatur
    const r = b.getBoundingClientRect();
    return e.clientX >= r.right - ZONE && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  };
  addEventListener(
    'click',
    e => {
      if (durch || dlg.open || (e.target.closest && e.target.closest('#imB,#bInf,#lockI,#fuI,#fuX,#dlg,#tour'))) return;
      const b = unter(e);
      if (modus) {
        if (!b) return;
        const k = eintrag(b);
        if (!k && (/^(INPUT|TEXTAREA)$/.test(b.tagName) || (b.tagName === 'LABEL' && b.htmlFor))) return;
        halt(e);
        if (k) zeigKnopf(k, b);
        else if (fenster()) zeigFenster();
        else zeigSeite();
        return;
      }
      if (b && imZeichen(b, e)) {
        halt(e);
        zeigKnopf(eintrag(b), b);
      }
    },
    true
  );
  // Drücken auf das Zeichen soll auch keine Halte-Funktion auslösen
  addEventListener(
    'pointerdown',
    e => {
      const b = !dlg.open && e.target.closest && e.target.closest('[data-inf],.iconbtn');
      if (b && (modus || imZeichen(b, { detail: 1, clientX: e.clientX, clientY: e.clientY }))) e.stopImmediatePropagation();
    },
    true
  );
  // Im Info-Modus bekommt ein erklärtes Feld auch keinen Schreibzeiger
  addEventListener(
    'mousedown',
    e => {
      const b = modus && !dlg.open && e.target.closest && e.target.closest('#full input,#full textarea,#full select');
      if (b) e.preventDefault();
    },
    true
  );
  addEventListener('keydown', e => {
    if (e.key === 'F1' && !dlg.open) {
      e.preventDefault();
      const b = e.shiftKey && document.activeElement && document.activeElement.closest(ZIEL),
        k = b && eintrag(b);
      if (k) zeigKnopf(k, b);
      else if (fenster()) zeigFenster();
      else zeigSeite();
    } else if (e.key === 'Escape' && modus && !dlg.open) aus_();
  });
  $('bInf').onclick = () => (modus ? aus_() : zeigSeite());
  $('lockI').onclick = zeigSeite;
  $('fuI').onclick = zeigFenster;
  // Beim Sperren bleibt nichts offen
  let war = document.body.classList.contains('locked');
  new MutationObserver(() => {
    const ist = document.body.classList.contains('locked'),
      neu = ist && !war;
    war = ist;
    if (neu) {
      zu();
      aus_();
    }
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  malen();
  // Für die Suche: jedes Thema einmal, Seiten der Leiste stehen dort schon
  const themen = () => K.filter(k => !k[0].startsWith('nav-')).map(k => [X(k)[0], () => zeigKnopf(k)]);
  return { themen, eintrag, seite, zeigSeite, zeigKnopf, an: an_, aus: aus_, malen, begriff: (t, h, b) => auf(t, h, b), zu, ist: () => modus };
})();
