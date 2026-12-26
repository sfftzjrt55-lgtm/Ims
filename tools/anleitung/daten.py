"""Erfundene Beispieldateien für die Bilder der Anleitung. Braucht: python-docx, reportlab, pillow"""
import docx, json, os, random, sys, zipfile
from docx.oxml import parse_xml
from docx.oxml.ns import nsdecls
from reportlab.pdfgen import canvas
Z = sys.argv[1]; os.makedirs(Z, exist_ok=True); W = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
P = lambda n: os.path.join(Z, n)
F = {'SESERVICEEINSATZ': 'SE-10234', 'ANLFIRMA': 'Musterstahl GmbH', 'ANLSTRASSE': 'Werkstr. 1', 'ANLPLZORT': '47053 Duisburg', 'ANLLAND': 'Deutschland', 'AUFTRAG': 'A-556677', 'AUFTRAGLIEFERAUFTRAGSNUMMER': '70001 (12345)', 'AUFTRAGSART': 'Service', 'AUFTRAGANLAGENTYP_TXT': 'Dickenmesser', 'PVNAME': 'Alex Beispiel', 'ANP_BEMERKUNG': 'SNO-98765 Kalibrierung prüfen', 'ANLKONTAKT': 'Max Muster'}
def nachweis(n, f):
    open(P(n + '.xfdf'), 'w', encoding='utf-8').write('<?xml version="1.0" encoding="utf-8"?><xfdf xmlns="http://ns.adobe.com/xfdf/"><fields>' + ''.join(f'<field name="{a}"><value>{b}</value></field>' for a, b in f.items()) + f'</fields><f href="{n}.pdf"/></xfdf>')
    c = canvas.Canvas(P(n + '.pdf'), pagesize=(595, 842)); T = lambda x, y, t, s=9: (c.setFont('Helvetica', s), c.drawString(x, y, t))
    c.setFont('Helvetica-Bold', 14); c.drawString(40, 800, 'Arbeitsnachweis (Muster)')
    for i, (a, t) in enumerate((('ANLFIRMA', 'Kunde'), ('ANLPLZORT', 'Ort'), ('SESERVICEEINSATZ', 'Einsatz'), ('AUFTRAG', 'Auftrag'), ('PVNAME', 'Techniker'))):
        T(40, 772 - i * 17, t); c.acroForm.textfield(name=a, x=110, y=768 - i * 17, width=180, height=14, fontSize=9, borderWidth=0)
    K = (('Datum', 'Datum'), ('Start', 'Start'), ('StartKunde', 'Ankunft'), ('EndeKunde', 'Fertig'), ('Ende', 'Ende'), ('Pause', 'Pause'), ('AZ', 'Arbeit'), ('RZ', 'Reise'))
    for j, (_, t) in enumerate(K): T(42 + j * 65, 668, t)
    for i in range(1, 31):
        for j, (q, _) in enumerate(K): c.acroForm.textfield(name=q + str(i), x=40 + j * 65, y=664 - i * 14, width=63, height=12, fontSize=8, borderWidth=0.3)
    for i, (a, t) in enumerate((('NameAuftraggeber', 'Auftraggeber'), ('DatumAuftraggeber', 'Datum'), ('NameAusfuehrender', 'Ausführender'), ('DatumAusfuehrender', 'Datum'))):
        T(40 + (i // 2) * 260, 200 - (i % 2) * 20, t); c.acroForm.textfield(name='AN_' + a, x=110 + (i // 2) * 260, y=196 - (i % 2) * 20, width=170, height=15, fontSize=9, borderWidth=0.3)
    c.save()
nachweis('Arbeitsnachweis SE-10234', F)
nachweis('Arbeitsnachweis SE-10235', {**F, 'SESERVICEEINSATZ': 'SE-10235', 'AUFTRAG': 'A-556678', 'AUFTRAGLIEFERAUFTRAGSNUMMER': '70001 (12346)', 'AUFTRAGSART': 'Wartung'})
T = {'de': (('Inbetriebnahme- und Servicebericht (Muster)', ('Kunde', 'Projektnummer', 'Anlage', 'Auftragsnummer', 'Ticket-Nr.', 'Ansprechpartner'), ('Servicegrund', 'Durchgeführte Arbeiten', 'Offene Punkte', 'Bilder', 'Messwerte'), 'Arbeiten abgeschlossen: ', ('Ja', 'Nein', 'Teilweise')), ('Wartungscheckliste (Muster)', ('Messbügel', 'Druckluft', 'Kühlgeräte'), ('Fenster reinigen', 'Verschraubungen prüfen', 'Abdeckungen prüfen', 'Kabel prüfen'), 'Bemerkungen:', 'Offene Punkte')),
     'en': (('Commissioning and service report (sample)', ('Customer', 'Project number', 'System', 'Order number', 'Ticket no.', 'Contact'), ('Reason for service', 'Work performed', 'Open points', 'Pictures', 'Measurements'), 'Work completed: ', ('Yes', 'No', 'Partly')), ('Maintenance checklist (sample)', ('Measuring frame', 'Compressed air', 'Cooling units'), ('Clean windows', 'Check bolted joints', 'Check covers', 'Check cables'), 'Remarks:', 'Open points'))}
for l, (B, C) in T.items():
    D = docx.Document(); D.add_heading(B[0], 0); t = D.add_table(0, 2); t.style = 'Table Grid'
    for x in B[1]: r = t.add_row().cells; r[0].text = x + ':'
    for x in B[2]: D.add_heading(x, 1); D.add_paragraph(''); D.add_paragraph('')
    p = D.add_paragraph(B[3])
    for o in B[4]: p.add_run('☐'); p.add_run(' ' + o + '  ')
    D.save(P(f'bericht_{l}.docx'))
    D = docx.Document(); D.add_heading(C[0], 0)
    for s in C[1]:
        D.add_heading(s, 1)
        for x in C[2]:
            p = D.add_paragraph(x + ' ')
            for _ in range(5): p._p.append(parse_xml(f'<w:sdt {nsdecls("w")} xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"><w:sdtPr><w14:checkbox><w14:checked w14:val="0"/></w14:checkbox></w:sdtPr><w:sdtContent><w:r><w:t>☐</w:t></w:r></w:sdtContent></w:sdt>'))
        D.add_paragraph(C[3]); D.add_paragraph('')
    D.add_heading(C[4], 1); D.add_paragraph(''); D.save(P(f'wartung_{l}.docx'))
with zipfile.ZipFile(P('IMS Vorlagen.zip'), 'w') as z:
    N = {'bericht_de': 'Bericht Muster.docx', 'bericht_en': 'Report sample.docx', 'wartung_de': 'Checkliste Muster.docx', 'wartung_en': 'Checklist sample.docx'}
    K = [f'{a}_{l}' for a in ('bericht', 'wartung') for l in ('de', 'en')]
    z.writestr('manifest.json', json.dumps({'type': 'ims-vorlagen', 'files': {k: N[k] for k in K}}))
    for k in K: z.write(P(k + '.docx'), 'files/' + k)
from PIL import Image
Image.open(os.path.join(W, 'bilder', 'walzen-m.jpg')).convert('RGB').save(P('foto.jpg'))
random.seed(7); S = (.5, .85, 1.25, 1.7, 2.25, 3, 3.5, 4.5, 6)
K = 'Nom. Thick. [mm];MN;MM [mV];LW [µm];LS [µm];LK [µm];Abs. Dev. [µm];Rel. Dev. [%];Std. Dev. [µm];Max-Min. Dev. [%];Date;Time;C-Frame;Meas. Head;Meas. Channel;Int.Time [ms];Cycles;Meas. Range;Meas. Ranges;Corr. Factor;Scaling Factor;BS Total;BS Customer;CZ1;CS'
z = lambda x, d: f'{x:.{d}f}'.replace('.', ',')
def mess(n, off, ch, h):
    L, i = [K], 0
    for r in range(3):
        for s in S:
            v = s * 1000 * (1 + random.gauss(0, .00012) + off); t = h * 60 + i * 2; i += 1
            L.append(';'.join([z(s, 4), '10', '500', z(v, 2), z(v, 3), z(v, 2), z(v - s * 1000, 2), z((v / s / 1000 - 1) * 100, 3), '0,1', '0,01', '12.01.2027', f'{t // 60:02d}:{t % 60:02d}:00', '1', '1', str(ch), '1000', '10', '1', '1', '1,0', '1', '1', '1,0123', '0', '0']))
    open(P(n), 'w', encoding='utf-8').write('\r\n'.join(L))
for k in range(3):
    mess(f'Messung_K{k + 1}.csv', (0, .0001, .0002)[k], k, 9)
    mess(f'Vorher_K{k + 1}.csv', .0014 + k * .00005, k, 8)
    mess(f'Kanal3_K{k + 1}.csv', (0, .0001, .0014)[k], k, 9)
D = [50.2, 99.8, 149.7, 200.3, 249.9, 300.1, 500.4, 502.1, 749.8, 750.6, 999.7, 1000.9, 1499.6, 2000.8]
open(P('Blechsatz DS-Al 5.csv'), 'w', encoding='utf-8').write('Blech;Dicke [µm]\r\n' + '\r\n'.join(f'B{i + 1:02d};{z(d, 2)}' for i, d in enumerate(D)))
