# Bibliotheken

Alle liegen im Repo und werden nie von fremden Servern geladen. `tests/regeln.test.js` vergleicht die Prüfsummen. Neue Pakete nur nach Freigabe.

Maschinenlesbar: `stueckliste.cdx.json` (CycloneDX). Bekannte Lücken prüft `tools/pruefe-bibliotheken.sh`, bei GitHub jede Woche. Lizenztexte: `LIZENZEN.txt`.

| Name | Version | Lizenz | Wofür | Herkunft |
|---|---|---|---|---|
| pdf.js | 6.5.438 | Apache-2.0 | PDF ansehen und lesen | npm pdfjs-dist, legacy/build und wasm |
| pdf-lib | 1.17.1 | MIT | PDF erzeugen und ausfüllen. Wird nicht mehr weiterentwickelt, keine bekannten Lücken | npm pdf-lib |
| JSZip | 3.10.2 | MIT | Word, Excel, ZIP | npm jszip |
| Tesseract.js | 7.0.0 | Apache-2.0 | Texterkennung | npm tesseract.js, eine Zeile geändert (Sprachdaten aus dem Speicher) |
| transformers.js | 4.3.2 | Apache-2.0 | Diktat | npm @huggingface/transformers |
| onnxruntime-web | 1.31.0-dev.20260914-8d85527a0 | MIT | Diktat | npm onnxruntime-web |
| Barlow | 1.4 | OFL-1.1 | Schrift | Google Fonts |
| Whisper base und small | 1 | MIT | Sprachmodell für das Diktat | Hugging Face onnx-community, Modell von OpenAI |
| Wortlisten Deutsch und Englisch | 1 | siehe korrektur/LIZENZ-de.txt und LIZENZ-en.txt | Autokorrektur | igerman98, SCOWL/Hunspell, wordfreq |
| Ortsverzeichnis und Weltkarte | 1 | siehe karte/LIZENZ.txt | Weltkarte | GeoNames und Natural Earth |

## Prüfsummen (SHA-256)

```
466f45c2a61a698152fb5400c27e56ff2ceb73dcb71fde3fc366a502308eaab0  pdfjs/jbig2.wasm
7ea4b2b04613370ad4e9c1162da750cc88b4b176eac0d0c164b3caff23fc0a46  pdfjs/openjpeg.wasm
522ad2c83bc8a0010e7f0cc60d0892b77c8d2bf2c9702dc12288311d94270f42  pdfjs/pdf.min.mjs
b4c8353ded0d88d2e2009574a29eb4e0c3ff7e942ecdf51ef5f71566a9667f31  pdfjs/pdf.worker.min.mjs
0f9a5cad07941f0826586c94e089d89b918c46e5c17cf2d5a3c6f666e3bc694f  pdf-lib.min.js
7f839b2d4688b845c105ebf5d2f9803075f91ea0fe72bdaac176c3a04dd3d2c1  jszip.min.js
306c4280d0cbed46fbff727486bd43b92730181bae80f56941a091f363bdf28b  ocr/deu.traineddata.gz
c58b46a4c796c0b8afccf77591d5b875b6896b45d402bbce8caa6f5362447b38  ocr/tesseract-core-simd-lstm.wasm.js
6795ee3bde03681e64fa4ddd747c4d9acb388bb9f5e35870fe71dd22feaa1ea1  ocr/tesseract.min.js
7c7f228bcbe29804432155cf4093367c12ef632703872e1394508a0c0200544d  ocr/worker.min.js
8b5a3171f8876bab2b1820a7d65eb87628e3d30bb5ea85b9dd398e76eb34decb  whisper/engine/transformers.min.js
c57ca56328877353a575e51bbca6f18450027d6c9bf2307a2cb2c41363b4de9f  whisper/engine/ort-wasm-simd-threaded.mjs
06ba057753da3847e4c24f02d91ab133455b0817c69a44993a9a53a2146df9e3  whisper/engine/ort-wasm-simd-threaded.wasm
b0a8ad37ac45f5fb22ced461576db72e44e295107aad7a9c8a7a4bad728fd03b  schrift/barlow-400.woff2
cd759df8ef9efc98fee14307b4eb5ba27f08b1f8f2f3ad2872432e25c89907a8  schrift/barlow-500.woff2
4b52ddd4836b592df0e4832b8286956883cdc651b015126bdd18f184b7f90cc3  schrift/barlow-600.woff2
2d797dd8b35dcb3413e1af9d7052b3f4f8c341a147cdcb01f4f06af80db53289  schrift/barlow-700.woff2
122b24bc2a90b0abe189f5229768bf2e9ba641324fe2459b48850079625934f1  schrift/barlow-ext-400.woff2
3facdf66b60778c7e64693013be7799e6686b2488dad65525b4036e211ab03e0  schrift/barlow-ext-500.woff2
b7f099c421968b583734bc631e6706bff8fc23908112a219f5f0e37f59b03b32  schrift/barlow-ext-600.woff2
88c786d5fa8700a201615bc7b8ede09d209ec5d08cc3dd0a30ea1c4baff3476f  schrift/barlow-ext-700.woff2
```

Die Sprachmodelle (`whisper/base`, `whisper/small`) prüft `whisper.js` Teil für Teil gegen eigene SHA-256-Werte.
