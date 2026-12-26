#!/bin/sh
# Version live schalten. Geht nur, wenn alle Tests bestehen: erst hier, dann bei GitHub auf dem Zweig, erst danach kommt sie auf main (= GitHub Pages).
# Aufruf: tools/live.sh <zweig>
set -e
cd "$(dirname "$0")/.."
Z="$1"; [ -n "$Z" ] || { echo "Aufruf: tools/live.sh <zweig>"; exit 1; }
R="$(git remote get-url origin | sed -E 's#.*github.com[:/]##; s#\.git$##')"
[ -z "$(git status --porcelain)" ] || { echo "STOPP: Es gibt noch nicht gesicherte Änderungen."; exit 1; }
git fetch -q origin; git checkout -q "$Z"
V="$(grep -o 'ims-ibn-[^-]*-[0-9a-f]*' sw.js)"; python3 tools/build-sri.py >/dev/null
[ -z "$(git status --porcelain)" ] || { echo "STOPP: Prüfsummen waren veraltet. Bitte tools/build-sri.py ausführen und sichern."; git checkout -q -- .; exit 1; }
git merge-base --is-ancestor origin/main "$Z" || { echo "STOPP: main enthält etwas, das in $Z fehlt."; exit 1; }
[ "$(git show origin/main:sw.js | grep -o 'ims-ibn-[^-]*-[0-9a-f]*')" != "$V" ] || { echo "STOPP: Versionskennung ist gleich geblieben, die Geräte würden nichts laden."; exit 1; }
for t in tests/*.test.js; do echo "== $t"; node "$t" || { echo "STOPP: $t ist fehlgeschlagen. Nichts wurde hochgeladen."; exit 1; }; done
if python3 -c 'import playwright' 2>/dev/null; then echo "== Browser"; { python3 tests/browser/sicherheit.py && python3 tests/browser/datenschutz.py && python3 tests/browser/datenschutz.py en && python3 tests/browser/felder.py && python3 tests/browser/rundgang.py && python3 tests/browser/abschluss.py && python3 tests/browser/teile.py && python3 tests/browser/vollstaendig.py && python3 tests/browser/wege.py && python3 tests/browser/info.py && python3 tests/browser/einfuehrung.py && { ! command -v WebKitWebDriver >/dev/null || python3 tests/browser/safari.py; } && python3 tests/browser/mikro.py && python3 tests/browser/angriff.py && python3 tests/browser/neu.py && python3 tests/browser/assistent_angriff.py; } || { echo "STOPP: Browser-Tests fehlgeschlagen. Nichts wurde hochgeladen."; exit 1; }; else echo "Browser-Tests laufen nur bei GitHub (playwright fehlt hier)."; fi
echo "== Bibliotheken"; sh tools/pruefe-bibliotheken.sh || { echo "STOPP: Bekannte Lücke in einer Bibliothek oder keine Antwort. Nichts wurde hochgeladen."; exit 1; }
[ "$2" = "nur-pruefen" ] && { echo "Alle Prüfungen bestanden. Nichts hochgeladen."; exit 0; }
git push -q origin "$Z"; H="$(git rev-parse HEAD)"; echo "Warte auf die Tests bei GitHub …"; i=0
while :; do C="$(gh run list -R "$R" --commit "$H" --workflow tests.yml --limit 1 --json conclusion -q '.[0].conclusion' 2>/dev/null || true)"
  [ "$C" = "success" ] && break
  [ -n "$C" ] && { echo "STOPP: Tests bei GitHub: $C. main bleibt, wie es ist."; exit 1; }
  i=$((i+1)); [ $i -gt 90 ] && { echo "STOPP: keine Antwort von GitHub. main bleibt, wie es ist."; exit 1; }; sleep 10; done
git checkout -q main; git merge -q --ff-only origin/main; git merge --ff-only "$Z"; git push origin main; echo "Live: $V"
