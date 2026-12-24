#!/bin/sh
# Fragt die öffentliche Lückendatenbank von npm nach den Bibliotheken der App. Lädt keinen fremden Code und ändert nichts im Repo.
# Rückgabe 0: nichts bekannt, 1: Lücke gefunden oder keine Antwort.
set -e
R="$(cd "$(dirname "$0")/.." && pwd)"; T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
python3 - "$R/sicherheit/stueckliste.cdx.json" "$T/package.json" <<'P'
import json, sys, urllib.parse
D = {}
for c in json.load(open(sys.argv[1], encoding='utf-8'))['components']:
    if c.get('purl', '').startswith('pkg:npm/'):
        n, v = c['purl'][8:].rsplit('@', 1); D[urllib.parse.unquote(n)] = v
json.dump({'name': 'pruefung', 'version': '1.0.0', 'private': True, 'dependencies': D}, open(sys.argv[2], 'w'))
print('Geprüft:', ', '.join(f'{n} {v}' for n, v in D.items()))
P
cd "$T"
npm install --package-lock-only --ignore-scripts --no-fund --no-audit --silent
npm audit --omit=dev --json > audit.json || true
# Nur Pakete, die wirklich in der App stecken: Zusatzpakete für Server liefert die App nicht mit
python3 - package.json audit.json <<'P'
import json, sys
D, A = json.load(open(sys.argv[1]))['dependencies'], json.load(open(sys.argv[2]))
if 'vulnerabilities' not in A: sys.exit('Keine Antwort von der Lückendatenbank.')
F = [(n, v['severity'], x.get('title', ''), x.get('url', '')) for n, v in A['vulnerabilities'].items() if n in D for x in v['via'] if isinstance(x, dict)]
for f in F: print('LÜCKE', *f)
print(len(F), 'bekannte Lücken in den ausgelieferten Bibliotheken')
sys.exit(1 if F else 0)
P
