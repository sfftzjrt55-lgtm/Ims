"""Prüfsummen (SRI) in index.html und Versionskennung in sw.js neu eintragen – nach jeder Änderung an den Skripten ausführen."""
import base64, hashlib, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda f: open(os.path.join(ROOT, f), 'rb').read()
ix = os.path.join(ROOT, 'index.html')
# Prüfsummen der Wortlisten in korrektur.js
kf = os.path.join(ROOT, 'korrektur.js'); k = open(kf, encoding='utf-8').read()
sm = {l: 'sha384-' + base64.b64encode(hashlib.sha384(rd(f'korrektur/{l}.txt')).digest()).decode() for l in ('de', 'en')}
open(kf, 'w', encoding='utf-8').write(re.sub(r"const SUM=\{[^}]*\};", "const SUM={de:'%s',en:'%s'};" % (sm['de'], sm['en']), k))
# Prüfsummen der PDF-Anzeige in analyse.js
af = os.path.join(ROOT, 'analyse.js'); a = open(af, encoding='utf-8').read()
pj = ['sha384-' + base64.b64encode(hashlib.sha384(rd('pdfjs/' + f)).digest()).decode() for f in ('pdf.min.js', 'pdf.worker.min.js')]
open(af, 'w', encoding='utf-8').write(re.sub(r"const SUM=\{[^}]*\};", "const SUM={lib:'%s',worker:'%s'};" % tuple(pj), a))
# Prüfsummen der Kartendaten in karte.js
gf = os.path.join(ROOT, 'karte.js'); g = open(gf, encoding='utf-8').read()
gj = ['sha384-' + base64.b64encode(hashlib.sha384(rd('karte/' + f)).digest()).decode() for f in ('welt.json', 'orte.txt')]
open(gf, 'w', encoding='utf-8').write(re.sub(r"const SUM=\{[^}]*\};", "const SUM={welt:'%s',orte:'%s'};" % tuple(gj), g))
# Prüfsummen der Texterkennung in lesen.js
lf = os.path.join(ROOT, 'lesen.js'); l = open(lf, encoding='utf-8').read()
lj = ['sha384-' + base64.b64encode(hashlib.sha384(rd('ocr/' + f)).digest()).decode() for f in ('tesseract.min.js', 'worker.min.js', 'tesseract-core-simd-lstm.wasm.js', 'deu.traineddata.gz')]
open(lf, 'w', encoding='utf-8').write(re.sub(r"const SUM=\{[^}]*\};", "const SUM={lib:'%s',worker:'%s',core:'%s',deu:'%s'};" % tuple(lj), l))
h = open(ix, encoding='utf-8').read()
for f in ('jszip.min.js', 'pdf-lib.min.js', 'whisper.js', 'zeit.js', 'reise.js', 'korrektur.js', 'karte.js', 'plan.js', 'analyse.js', 'mess.js', 'blech.js', 'begriffe.js', 'lesen.js', 'accuracy.js', 'messwerte.js', 'teile.js', 'sync.js', 'kern.js', 'word.js', 'eingabe.js', 'ausgabe.js', 'auftrag.js', 'mangel.js', 'schutz.js', 'app.js'):
    sri = 'sha384-' + base64.b64encode(hashlib.sha384(rd(f)).digest()).decode()
    h, n = re.subn(r'<script src="%s" integrity="[^"]*"></script>' % re.escape(f), f'<script src="{f}" integrity="{sri}"></script>', h)
    assert n == 1, f
open(ix, 'w', encoding='utf-8').write(h)
ver = hashlib.sha256(b''.join(rd(f) for f in ('index.html', 'laptop.css', 'plan.css', 'stil.css', 'plan.js', 'kern.js', 'word.js', 'eingabe.js', 'ausgabe.js', 'auftrag.js', 'mangel.js', 'schutz.js', 'app.js', 'zeit.js', 'reise.js', 'korrektur.js', 'analyse.js', 'karte.js', 'sync.js', 'mess.js', 'blech.js', 'begriffe.js', 'lesen.js', 'accuracy.js', 'messwerte.js', 'teile.js', 'whisper.js'))).hexdigest()[:10]
sw = os.path.join(ROOT, 'sw.js')
w = open(sw, encoding='utf-8').read()
open(sw, 'w', encoding='utf-8').write(re.sub(r"const CACHE = '[^']*';", f"const CACHE = 'ims-ibn-2.12.0-{ver}';", w))
print(ver)
