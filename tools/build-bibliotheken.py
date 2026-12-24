"""Schreibt die Liste der fremden Bestandteile: sicherheit/BIBLIOTHEKEN.md zum Lesen, sicherheit/stueckliste.cdx.json für Prüfwerkzeuge (CycloneDX 1.6).

Nach jedem Austausch einer Bibliothek ausführen."""
import glob, hashlib, json, os, urllib.parse

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Name, Version, npm-Paket oder None, Herkunft, Lizenz, Dateien, Wofür
B = [
    ('pdf.js', '6.5.438', 'pdfjs-dist', 'npm pdfjs-dist, legacy/build und wasm', 'Apache-2.0', ['pdfjs/*.mjs', 'pdfjs/*.wasm'], 'PDF ansehen und lesen'),
    ('pdf-lib', '1.17.1', 'pdf-lib', 'npm pdf-lib', 'MIT', ['pdf-lib.min.js'], 'PDF erzeugen und ausfüllen. Wird nicht mehr weiterentwickelt, keine bekannten Lücken'),
    ('JSZip', '3.10.2', 'jszip', 'npm jszip', 'MIT', ['jszip.min.js'], 'Word, Excel, ZIP'),
    ('Tesseract.js', '7.0.0', 'tesseract.js', 'npm tesseract.js, eine Zeile geändert (Sprachdaten aus dem Speicher)', 'Apache-2.0', ['ocr/*.js', 'ocr/*.gz'], 'Texterkennung'),
    ('transformers.js', '4.3.2', '@huggingface/transformers', 'npm @huggingface/transformers', 'Apache-2.0', ['whisper/engine/transformers.min.js'], 'Diktat'),
    ('onnxruntime-web', '1.31.0-dev.20260914-8d85527a0', 'onnxruntime-web', 'npm onnxruntime-web', 'MIT', ['whisper/engine/ort-*'], 'Diktat'),
    ('Barlow', '1.4', None, 'Google Fonts', 'OFL-1.1', ['schrift/*.woff2'], 'Schrift'),
    ('Whisper base und small', '1', None, 'Hugging Face onnx-community, Modell von OpenAI', 'MIT', ['whisper/base/**/*', 'whisper/small/**/*'], 'Sprachmodell für das Diktat'),
    ('Wortlisten Deutsch und Englisch', '1', None, 'igerman98, SCOWL/Hunspell, wordfreq', 'siehe korrektur/LIZENZ-de.txt und LIZENZ-en.txt', ['korrektur/*.txt'], 'Autokorrektur'),
    ('Ortsverzeichnis und Weltkarte', '1', None, 'GeoNames und Natural Earth', 'siehe karte/LIZENZ.txt', ['karte/*.txt', 'karte/*.json'], 'Weltkarte'),
]
SPDX = {'Apache-2.0', 'MIT', 'OFL-1.1'}


def dateien(M):
    return sorted(x for m in M for x in glob.glob(os.path.join(R, m), recursive=True) if os.path.isfile(x) and 'LIZENZ' not in x)


def sha(x):
    with open(x, 'rb') as h:
        return hashlib.sha256(h.read()).hexdigest()


o = ['# Bibliotheken', '', 'Alle liegen im Repo und werden nie von fremden Servern geladen. `tests/regeln.test.js` vergleicht die Prüfsummen. Neue Pakete nur nach Freigabe.',
     '', 'Maschinenlesbar: `stueckliste.cdx.json` (CycloneDX). Bekannte Lücken prüft `tools/pruefe-bibliotheken.sh`, bei GitHub jede Woche. Lizenztexte: `LIZENZEN.txt`.',
     '', '| Name | Version | Lizenz | Wofür | Herkunft |', '|---|---|---|---|---|']
o += [f'| {n} | {v} | {l} | {w} | {h} |' for n, v, _, h, l, _, w in B] + ['', '## Prüfsummen (SHA-256)', '', '```']
K = []
for n, v, pk, h, l, M, w in B:
    D = dateien(M)
    if pk or n == 'Barlow':
        o += [sha(x) + '  ' + os.path.relpath(x, R) for x in D]
    k = {'type': 'library' if pk else 'data', 'bom-ref': n, 'name': n, 'version': v, 'description': w,
         'licenses': [{'license': {'id': l} if l in SPDX else {'name': l}}]}
    if pk:
        k['purl'] = f"pkg:npm/{urllib.parse.quote(pk, safe='/')}@{v}"
    k['properties'] = [{'name': 'ims:datei:' + os.path.relpath(x, R), 'value': 'sha256:' + sha(x)} for x in D]
    K.append(k)
o += ['```', '', 'Die Sprachmodelle (`whisper/base`, `whisper/small`) prüft `whisper.js` Teil für Teil gegen eigene SHA-256-Werte.', '']
open(os.path.join(R, 'sicherheit/BIBLIOTHEKEN.md'), 'w', encoding='utf-8').write('\n'.join(o))
V = open(os.path.join(R, 'tools/build-sri.py'), encoding='utf-8').read().split("VERSION = '")[1].split("'")[0]
json.dump({'bomFormat': 'CycloneDX', 'specVersion': '1.6', 'version': 1,
           'metadata': {'component': {'type': 'application', 'bom-ref': 'app', 'name': 'IMS IBN & Bericht', 'version': V}}, 'components': K},
          open(os.path.join(R, 'sicherheit/stueckliste.cdx.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(K), 'Bestandteile')
