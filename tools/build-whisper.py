#!/usr/bin/env python3
"""Baut die Whisper-Dateien für IMS IBN & Bericht.

Aufruf:  python3 tools/build-whisper.py QUELLE
QUELLE enthält:
  engine/transformers.min.js, engine/ort-wasm-simd-threaded.mjs, engine/ort-wasm-simd-threaded.wasm
  base/…, small/…   (config.json, generation_config.json, preprocessor_config.json,
                     tokenizer.json, tokenizer_config.json, onnx/encoder_model_quantized.onnx,
                     onnx/decoder_model_merged_quantized.onnx – aus onnx-community/whisper-base bzw. -small)
Das Skript teilt große Dateien in Stücke unter 25 MB, trägt alle SHA-256-Prüfsummen in whisper.js ein,
aktualisiert die SRI-Prüfsummen in index.html und die Cache-Version in sw.js.
"""
import hashlib, json, os, re, shutil, subprocess, sys

PART = 20 * 1024 * 1024          # 20 MiB = 20,97 MB, sicher unter der 25-MB-Grenze von GitHub
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.abspath(sys.argv[1])
MODEL_FILES = ['config.json', 'generation_config.json', 'preprocessor_config.json', 'tokenizer.json',
               'tokenizer_config.json', 'onnx/encoder_model_quantized.onnx', 'onnx/decoder_model_merged_quantized.onnx']
ENGINE = ['transformers.min.js', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']

sha = lambda b: hashlib.sha256(b).hexdigest()

def put(rel, data):
    """Datei ins Repo schreiben (ggf. in Teilen) und Manifest-Eintrag liefern."""
    dst = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    parts = [data[i:i + PART] for i in range(0, len(data), PART)] or [b'']
    if len(parts) == 1:
        if not os.path.exists(dst) or open(dst, 'rb').read() != data:
            open(dst, 'wb').write(data)
    else:
        for i, p in enumerate(parts):
            open(f'{dst}.p{i:02d}', 'wb').write(p)
    return {'n': rel, 'size': len(data), 'sha': sha(data), 'parts': [{'size': len(p), 'sha': sha(p)} for p in parts]}

shutil.rmtree(os.path.join(ROOT, 'whisper'), ignore_errors=True)
WK = 'app/dienste/whisper-worker.js'
man = {'engine': [put(WK, open(os.path.join(ROOT, WK), 'rb').read())]}
man['engine'] += [put('whisper/engine/' + f, open(os.path.join(SRC, 'engine', f), 'rb').read()) for f in ENGINE]
for m in ('base', 'small'):
    man[m] = [put(f'whisper/{m}/{f}', open(os.path.join(SRC, m, f), 'rb').read()) for f in MODEL_FILES]

wj = os.path.join(ROOT, 'app/dienste/whisper.js')
s = open(wj, encoding='utf-8').read()
s = re.sub(r'/\*MANIFEST\*/.*?/\*END\*/', lambda _: '/*MANIFEST*/' + json.dumps(man, separators=(',', ':')) + '/*END*/', s, flags=re.S)
open(wj, 'w', encoding='utf-8').write(s)

subprocess.check_call([sys.executable, os.path.join(ROOT, 'tools/build-sri.py')])

for k, v in man.items():
    print(k, sum(f['size'] for f in v) / 1048576, 'MiB', sum(len(f['parts']) for f in v), 'Teile')
