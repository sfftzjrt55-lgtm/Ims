/* IMS IBN & Bericht 2.19 – Hilfen ohne eigenen Zustand: Elemente holen, Text entschärfen, Datum, Rollen */
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const xe = s =>
  String(s ?? '')
    .replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
const te = new TextEncoder(),
  td = new TextDecoder();
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const NS = {
  w: W,
  wp: 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing',
  a: 'http://schemas.openxmlformats.org/drawingml/2006/main',
  pic: 'http://schemas.openxmlformats.org/drawingml/2006/picture',
  r: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  w14: 'http://schemas.microsoft.com/office/word/2010/wordml'
};
const PH = /\{\{([^{}]{1,300})\}\}|«([^«»]{1,300})»|\[\[([^\[\]]{1,300})\]\]/g;
const pad = n => String(n).padStart(2, '0');
const today = () => {
  const d = new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
};

// ---------- Rollen: am Handy rollt jede Seite für sich, sonst das ganze Fenster ----------
const PGM = matchMedia('(max-width:899px),(max-height:559px)'),
  PGT = ['fill', 'time', 'rk', 'out', 'set'];
function rollEl() {
  return (PGM.matches && document.querySelector('.app>.view[data-view="' + document.body.dataset.view + '"]')) || document.scrollingElement;
}
function rollY() {
  return rollEl().scrollTop;
}
function rollZu(y) {
  rollEl().scrollTo({ top: y, behavior: 'instant' });
}
