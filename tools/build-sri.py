"""Trägt Prüfsummen, Offline-Liste und Versionskennung ein. Nach jeder Änderung an der App ausführen.

Quellen: Reihenfolge der Skripte und Stile steht nur in index.html, die Versionsnummer nur in VERSION."""
import base64, hashlib, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERSION = '2.32'
# Dateien, die nicht in index.html stehen, aber ohne Internet da sein müssen
OFFLINE = ['bilder/start.jpg', 'bilder/giessen-m.jpg', 'bilder/walzen-m.jpg', 'bilder/strang-m.jpg',
           'schrift/barlow-400.woff2', 'schrift/barlow-500.woff2', 'schrift/barlow-600.woff2', 'schrift/barlow-700.woff2',
           'karte/welt.json', 'karte/orte.txt', 'pdfjs/pdf.min.mjs', 'pdfjs/pdf.worker.min.mjs', 'pdfjs/openjpeg.wasm', 'pdfjs/jbig2.wasm',
           'pdf-lib.min.js', 'korrektur/de.txt', 'korrektur/en.txt', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png']
# Skript -> (Name der Konstante, {Kürzel: Datei})
SUMMEN = {
    'app/sprache/korrektur.js': ('SUM', {'de': 'korrektur/de.txt', 'en': 'korrektur/en.txt'}),
    'app/fach/analyse.js': ('SUM', {'lib': 'pdfjs/pdf.min.mjs', 'worker': 'pdfjs/pdf.worker.min.mjs', 'jpx': 'pdfjs/openjpeg.wasm', 'jbig2': 'pdfjs/jbig2.wasm'}),
    'app/dienste/karte.js': ('SUM', {'welt': 'karte/welt.json', 'orte': 'karte/orte.txt'}),
    'app/dienste/lesen.js': ('SUM', {'lib': 'ocr/tesseract.min.js', 'worker': 'ocr/worker.min.js', 'core': 'ocr/tesseract-core-simd-lstm.wasm.js', 'deu': 'ocr/deu.traineddata.gz'}),
    'app/oberflaeche/app.js': ('AN_SUM', {'de': 'anleitung/anleitung.html', 'en': 'anleitung/en/anleitung.html'}),
}


def roh(f):
    with open(os.path.join(ROOT, f), 'rb') as h:
        return h.read()


def text(f):
    return roh(f).decode('utf-8')


def schreib(f, t):
    with open(os.path.join(ROOT, f), 'w', encoding='utf-8') as h:
        h.write(t)


def sri(f):
    return 'sha384-' + base64.b64encode(hashlib.sha384(roh(f)).digest()).decode()


def ersetz(muster, neu, t, wo):
    t, n = re.subn(muster, lambda _: neu, t)
    assert n == 1, f'{wo}: {n} Treffer für {muster}'
    return t


def liste(L):
    return '[\n' + ',\n'.join(f"  '{x}'" for x in L) + '\n]'


for f, (name, D) in SUMMEN.items():
    inhalt = ',\n'.join(f"    {k}: '{sri(v)}'" for k, v in D.items())
    schreib(f, ersetz(r'const %s\s*=\s*\{[^}]*\}' % name, 'const %s = {\n%s\n  }' % (name, inhalt), text(f), f))
schreib('app/kern/wache.js', ersetz(r"const PDFLIB_SUM\s*=\s*'[^']*'", "const PDFLIB_SUM = '%s'" % sri('pdf-lib.min.js'), text('app/kern/wache.js'), 'wache.js'))

schreib('app/oberflaeche/app.js', ersetz(r"'Service Tool [\d.]+'", f"'Service Tool {VERSION}'", text('app/oberflaeche/app.js'), 'app.js'))

h = text('index.html')
CSS = re.findall(r'<link rel="stylesheet" href="([^"]+)"', h)
JS = re.findall(r'<script src="([^"]+)" integrity="', h)
for f in JS:
    h = ersetz(r'<script src="%s" integrity="[^"]*"></script>' % re.escape(f), f'<script src="{f}" integrity="{sri(f)}"></script>', h, f)
schreib('index.html', h)

A = os.path.join(ROOT, 'anleitung')
de = sorted(f for f in os.listdir(A) if os.path.isfile(os.path.join(A, f)))
en = sorted(os.listdir(os.path.join(A, 'en')))
anl = hashlib.sha256(b''.join(f.encode() + roh('anleitung/' + f) for f in de + ['en/' + f for f in en])).hexdigest()[:10]
ver = hashlib.sha256(b''.join(roh(f) for f in ['index.html'] + CSS + JS)).hexdigest()[:10]
w = text('sw.js')
w = ersetz(r"const CACHE = '[^']*';", f"const CACHE = 'ims-ibn-{VERSION}-{ver}';", w, 'sw.js')
w = ersetz(r"const ANL = '[^']*',\s*ANLF = \[[^\]]*\];", f"const ANL = 'ims-anleitung-{anl}',\n  ANLF = {liste(de)};", w, 'sw.js')
w = ersetz(r'const ASSETS = \[[^\]]*\];', f"const ASSETS = {liste(['./', 'index.html'] + CSS + JS + OFFLINE)};", w, 'sw.js')
schreib('sw.js', w)
print(ver)
