"""Prüfsummen (SRI) in index.html und Versionskennung in sw.js neu eintragen – nach jeder Änderung an den Skripten ausführen."""
import base64, hashlib, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda f: open(os.path.join(ROOT, f), 'rb').read()
ix = os.path.join(ROOT, 'index.html')
h = open(ix, encoding='utf-8').read()
for f in ('jszip.min.js', 'pdf-lib.min.js', 'whisper.js', 'zeit.js', 'reise.js', 'app.js'):
    sri = 'sha384-' + base64.b64encode(hashlib.sha384(rd(f)).digest()).decode()
    h, n = re.subn(r'<script src="%s" integrity="[^"]*"></script>' % re.escape(f), f'<script src="{f}" integrity="{sri}"></script>', h)
    assert n == 1, f
open(ix, 'w', encoding='utf-8').write(h)
ver = hashlib.sha256(b''.join(rd(f) for f in ('index.html', 'app.js', 'zeit.js', 'reise.js', 'whisper.js'))).hexdigest()[:10]
sw = os.path.join(ROOT, 'sw.js')
w = open(sw, encoding='utf-8').read()
open(sw, 'w', encoding='utf-8').write(re.sub(r"const CACHE = '[^']*';", f"const CACHE = 'ims-ibn-2.0.0-{ver}';", w))
print(ver)
