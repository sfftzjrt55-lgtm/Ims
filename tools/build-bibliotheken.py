"""Schreibt sicherheit/BIBLIOTHEKEN.md: jede fremde Datei mit Version, Herkunft und SHA-256. Nach jedem Austausch einer Bibliothek ausführen."""
import glob, hashlib, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B = [('pdf.js', '6.5.438', 'npm pdfjs-dist, legacy/build und wasm', 'Apache-2.0', ['pdfjs/*.mjs', 'pdfjs/*.wasm'], 'PDF ansehen und lesen'),
     ('pdf-lib', '1.17.1', 'npm pdf-lib', 'MIT', ['pdf-lib.min.js'], 'PDF erzeugen und ausfüllen. Wird nicht mehr weiterentwickelt, keine bekannten Lücken'),
     ('JSZip', '3.10.2', 'npm jszip', 'MIT', ['jszip.min.js'], 'Word, Excel, ZIP'),
     ('Tesseract.js', '7.0.0', 'npm tesseract.js, eine Zeile geändert (Sprachdaten aus dem Speicher)', 'Apache-2.0', ['ocr/*.js', 'ocr/*.gz'], 'Texterkennung'),
     ('transformers.js', '4.3.2', 'npm @huggingface/transformers', 'Apache-2.0', ['whisper/engine/transformers.min.js'], 'Diktat'),
     ('onnxruntime-web', '1.31', 'npm onnxruntime-web', 'MIT', ['whisper/engine/ort-*'], 'Diktat'),
     ('Barlow', '1.4', 'Google Fonts', 'OFL-1.1', ['schrift/*.woff2'], 'Schrift')]
o = ['# Bibliotheken', '', 'Alle liegen im Repo und werden nie von fremden Servern geladen. `tests/regeln.test.js` vergleicht die Prüfsummen. Neue Pakete nur nach Freigabe.', '', '| Name | Version | Lizenz | Wofür | Herkunft |', '|---|---|---|---|---|']
o += [f'| {n} | {v} | {l} | {w} | {h} |' for n, v, h, l, _, w in B] + ['', '## Prüfsummen (SHA-256)', '', '```']
for n, v, h, l, M, w in B:
    for f in sorted(x for m in M for x in glob.glob(os.path.join(R, m))):
        o.append(hashlib.sha256(open(f, 'rb').read()).hexdigest() + '  ' + os.path.relpath(f, R))
open(os.path.join(R, 'sicherheit/BIBLIOTHEKEN.md'), 'w', encoding='utf-8').write('\n'.join(o + ['```', '', 'Die Sprachmodelle (`whisper/base`, `whisper/small`) prüft `whisper.js` Teil für Teil gegen eigene SHA-256-Werte.', '']))
