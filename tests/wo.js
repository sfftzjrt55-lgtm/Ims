// Findet App-Dateien nach Namen: app/<Schicht>/<Name>. Sonst nichts, ohne Nebenwirkung
const fs = require('fs'),
  path = require('path'),
  W = path.join(__dirname, '..');
const SCHICHTEN = ['kern', 'sprache', 'fach', 'dienste', 'bausteine', 'oberflaeche'];
const wo = f => {
  if (f.includes('/') || fs.existsSync(path.join(W, f))) return f;
  for (const d of SCHICHTEN) if (fs.existsSync(path.join(W, 'app', d, f))) return `app/${d}/${f}`;
  throw new Error('gibt es nicht: ' + f);
};
const lies = f => fs.readFileSync(path.join(W, wo(f)), 'utf8');
module.exports = { W, SCHICHTEN, wo, lies };
