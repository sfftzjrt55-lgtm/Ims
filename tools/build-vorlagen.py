#!/usr/bin/env python3
"""Baut das Vorlagenpaket „IMS Vorlagen.zip“ für die App.

Das Paket enthält Firmenvorlagen und persönliche Angaben. Es gehört NICHT in dieses öffentliche Repo,
sondern wird dem Nutzer direkt gegeben und einmal in der App geladen (dort AES-verschlüsselt gespeichert).

Aufruf:  python3 tools/build-vorlagen.py QUELLE profil.json ZIEL.zip
QUELLE enthält Wartungscheckliste.dotx, Maintenance_Checklist.dotx, Bereitschaft.dotx, Reisekostenabrechnung.xltx, Ersatzbeleg.pdf,
„IMS Inbetriebnahme und Servicebericht.dotx“ und „IMS Commissioning and service report.dotx“
Benötigt LibreOffice, lxml, pypdf, pillow und reportlab für die leeren PDF-Seiten von Reisekosten und Bereitschaft.
"""
import io, json, os, subprocess, sys, tempfile, zipfile
from lxml import etree
import pypdf
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader

SRC, PROFIL, OUT = sys.argv[1:4]
p = lambda n: os.path.join(SRC, n)
tmp = tempfile.mkdtemp()
M = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'


def to_pdf(path):
    subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', tmp, path], check=True, stdout=subprocess.DEVNULL)
    return os.path.splitext(os.path.join(tmp, os.path.basename(path)))[0] + '.pdf'


def one_page(pdf, logo=None):
    page = pypdf.PdfReader(pdf).pages[0]
    if logo:
        b = io.BytesIO(); c = canvas.Canvas(b, pagesize=(595.3, 841.89)); x, y, w, h = logo[1]
        c.setFillGray(1); c.rect(x - 1, y - 1, w + 2, h + 2, stroke=0, fill=1); c.drawImage(ImageReader(io.BytesIO(logo[0])), x, y, w, h, preserveAspectRatio=True, anchor='e', mask='auto'); c.save()
        page.merge_page(pypdf.PdfReader(io.BytesIO(b.getvalue())).pages[0])
    w = pypdf.PdfWriter(); w.add_page(page); w.compress_identical_objects(); w.pages[0].compress_content_streams()
    o = io.BytesIO(); w.write(o); return o.getvalue()


# Reisekosten: leere Seite ohne Auswahlfelder und Vorgabewerte
z = zipfile.ZipFile(p('Reisekostenabrechnung.xltx'))
x = etree.fromstring(z.read('xl/worksheets/sheet1.xml'))
clr = set('R31 F56 F60 L60 R60 X60 V105 Y22 Y87'.split()) | {c + str(r) for c in 'RUY' for r in range(75, 87)}
for c in x.iter(M + 'c'):
    if c.get('r') in clr:
        for k in list(c): c.remove(k)
        c.attrib.pop('t', None)
for t in ('legacyDrawing', 'controls', 'conditionalFormatting'):
    for e in x.findall(M + t): x.remove(e)
for e in list(x):
    if 'AlternateContent' in str(e.tag): x.remove(e)
d = etree.fromstring(z.read('xl/drawings/drawing1.xml'))
for e in list(d):
    if b'ComboBox' in etree.tostring(e): d.remove(e)
base = os.path.join(tmp, 'rk.xlsx')
with zipfile.ZipFile(base, 'w', zipfile.ZIP_DEFLATED) as o:
    for n in z.namelist():
        b = z.read(n)
        if n == 'xl/worksheets/sheet1.xml': b = etree.tostring(x)
        elif n == 'xl/drawings/drawing1.xml': b = etree.tostring(d)
        elif n == '[Content_Types].xml': b = b.replace(b'spreadsheetml.template.main', b'spreadsheetml.sheet.main')
        o.writestr(n, b)
files = {
    'wartung_de': ('Wartungscheckliste.dotx', open(p('Wartungscheckliste.dotx'), 'rb').read()),
    'wartung_en': ('Maintenance Checklist.dotx', open(p('Maintenance_Checklist.dotx'), 'rb').read()),
    'bereit': ('Bereitschaft.dotx', open(p('Bereitschaft.dotx'), 'rb').read()),
    'bericht_de': ('IMS Inbetriebnahme und Servicebericht.dotx', open(p('IMS Inbetriebnahme und Servicebericht.dotx'), 'rb').read()),
    'bericht_en': ('IMS Commissioning and service report.dotx', open(p('IMS Commissioning and service report.dotx'), 'rb').read()),
    'rk': ('Reisekostenabrechnung.xltx', open(p('Reisekostenabrechnung.xltx'), 'rb').read()),
    'beleg': ('Ersatzbeleg.pdf', open(p('Ersatzbeleg.pdf'), 'rb').read()),
    'rk_pdf': ('rk.pdf', one_page(to_pdf(base))),
    'bereit_pdf': ('bereit.pdf', one_page(to_pdf(p('Bereitschaft.dotx')), (z.read('xl/media/image9.png'), (484, 841.89 - 47.5, 41, 13)))),
}
with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED) as o:
    o.writestr('manifest.json', json.dumps({'type': 'ims-vorlagen', 'v': 1, 'profil': json.load(open(PROFIL, encoding='utf-8')), 'files': {k: n for k, (n, _) in files.items()}}, ensure_ascii=False))
    for k, (_, b) in files.items(): o.writestr('files/' + k, b)
print(OUT, os.path.getsize(OUT))
