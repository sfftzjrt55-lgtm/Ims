# Ersatzteile aus Dokumenten: PDF, eingescanntes PDF, Foto, Word, Excel, CSV. Alle Dokumente sind erfunden und entstehen hier.
# Aufruf: python3 tests/browser/teile.py [Ordner für Bilder]
import asyncio, base64, http.server, io, sys, threading, zipfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import sicherheit as T
from playwright.async_api import async_playwright
sv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), T.S); threading.Thread(target=sv.serve_forever, daemon=True).start()
U = 'http://localhost:%d/' % sv.server_address[1]
B = sys.argv[1] if len(sys.argv) > 1 else ''
N = X = 0
def ok(b, t, z=''):
    global N, X; N += 1
    if not b: X += 1; print('FALSCH', t, str(z)[:500])
SCHEIN = '''<meta charset=utf-8><style>body{font:13px Arial;margin:40px;background:#fff;width:680px}table{width:100%;border-collapse:collapse;margin-top:24px}td,th{text-align:left;padding:5px 6px;border-bottom:1px solid #999;vertical-align:top}.r{text-align:right}</style>
<b>Beispiel Ersatzteile GmbH</b><br>Musterweg 1, 12345 Musterstadt<h2>Lieferschein LS-2027-0815</h2>Datum: 12.01.2027<br>Ihre Bestellung: 4500012345
<table><tr><th>Pos.<th>Artikel-Nr.<th>Bezeichnung<th class=r>Menge<th>Einheit<tr><td>1<td>70.123-4<td>Detektormodul 8 Kanal<br>Serien-Nr.: DM81001, DM81002<td class=r>2<td>Stk<tr><td>2<td>88-00154<td>Dichtring 40 mm<td class=r>12<td>Stk<tr><td>3<td>HV-60-200<td>Hochspannungskabel 60 kV<td class=r>1<td>Stk<tr><td>4<td>F-7731<td>Filterfolie Fenster<td class=r>5<td>Stk</table><p>Ware erhalten: ______________<p>Bankverbindung: Musterbank'''
SOLL = '2|Detektormodul 8 Kanal|70.123-4|DM81001, DM81002 / 12|Dichtring 40 mm|88-00154| / 1|Hochspannungskabel 60 kV|HV-60-200| / 5|Filterfolie Fenster|F-7731|'
def docx():
    W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
    c = lambda t: '<w:tc><w:p><w:r><w:t>%s</w:t></w:r></w:p></w:tc>' % t
    R = [['Menge', 'Teilenummer', 'Beschreibung'], ['3', 'LF-120', 'Lüfter Schaltschrank'], ['1', '&lt;img src=x onerror=alert(1)&gt;-9', 'Netzteil 24 V']]
    b = io.BytesIO(); z = zipfile.ZipFile(b, 'w')
    z.writestr('word/document.xml', '<?xml version="1.0"?><w:document xmlns:w="%s"><w:body><w:p><w:r><w:t>Angebot 77</w:t></w:r></w:p><w:tbl>%s</w:tbl></w:body></w:document>' % (W, ''.join('<w:tr>' + ''.join(map(c, r)) + '</w:tr>' for r in R))); z.close(); return b.getvalue()
def xlsx():
    R = [['Part No.', 'Description', 'Qty', 'Price'], ['XR-200', 'X-ray tube', 1, 900], ['88-00154', 'Dichtring 40 mm', 20, 1]]
    c = lambda v: '<c><v>%s</v></c>' % v if isinstance(v, int) else '<c t="inlineStr"><is><t>%s</t></is></c>' % v
    b = io.BytesIO(); z = zipfile.ZipFile(b, 'w')
    z.writestr('xl/workbook.xml', '<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Teile" r:id="rId1"/></sheets></workbook>')
    z.writestr('xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>')
    z.writestr('xl/worksheets/sheet1.xml', '<worksheet><sheetData>%s</sheetData></worksheet>' % ''.join('<row>' + ''.join(map(c, r)) + '</row>' for r in R)); z.close(); return b.getvalue()
LISTE = "()=>[...document.querySelectorAll('#tlL li')].map(l=>['m','n','nr','sn'].map(k=>l.querySelector('[data-k='+k+']').value).join('|')).join(' / ')"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c = await b.new_context(viewport={'width': 393, 'height': 852}, is_mobile=True, has_touch=True, locale='de-DE', timezone_id='Europe/Berlin', device_scale_factor=2)
        await c.add_init_script("localStorage.getItem('ims-sprache')||localStorage.setItem('ims-sprache','de')")
        q = await b.new_page(); await q.set_viewport_size({'width': 794, 'height': 640})
        await q.set_content(SCHEIN); pdf = await q.pdf(format='A4', print_background=True)
        d3 = await b.new_context(viewport={'width': 794, 'height': 640}, device_scale_factor=3); q3 = await d3.new_page(); await q3.set_content(SCHEIN)
        png = await q3.screenshot(type='jpeg', quality=85)
        await q.set_content('<body style="margin:0"><img style="width:100%%" src="data:image/jpeg;base64,%s">' % base64.b64encode(png).decode()); await q.wait_for_timeout(300); scan = await q.pdf(format='A4', print_background=True)
        g = await c.new_page(); F = []
        g.on('pageerror', lambda e: F.append(str(e)[:200])); g.on('console', lambda m: F.append(m.text[:200]) if m.type == 'error' and 'Estimating resolution' not in m.text else 0); g.on('dialog', lambda d: F.append('Dialog'))
        await g.goto(U); await g.wait_for_timeout(1000)
        await g.fill('#pw1', T.PW); await g.fill('#pw2', T.PW); await g.click('#lockBtn'); await g.wait_for_selector('body:not(.locked)', state='attached'); await g.wait_for_timeout(1000)
        await g.evaluate("async([D,W,Z])=>{await putJ('doc:d1',D);await putJ('meta',{...D,set:S.set});await putJ('wsp',W);await putJ('zeit',Z)}", [T.DOC, T.WSP, T.ZEIT]); await g.reload(); await g.wait_for_timeout(900)
        await g.fill('#pw1', T.PW); await g.click('#lockBtn'); await g.wait_for_timeout(1800)
        await g.evaluate("view('out')"); await g.wait_for_timeout(500)
        # Der Bericht bekommt eine Tabelle für Ersatzteile, wie sie in Word-Vorlagen steht
        gitter = "()=>{S.points.push({id:'et9',type:'text',lay:'g',label:'Ersatzteile',cols:['Pos','Artikel','Artikelnummer','Menge','Status'],nrows:1});A('et9').rows=[['1','Eigene Zeile','','1','']];renderAll()}"
        await g.evaluate(gitter)
        bild = lambda n: g.screenshot(path=B + '/' + n + '.png') if B else asyncio.sleep(0)
        async def lade(n, y, mime):
            await g.evaluate("view('out')")
            await g.set_input_files('#etF0', {'name': n, 'mimeType': mime, 'buffer': y})
            for _ in range(400):
                await g.wait_for_timeout(150)
                if await g.evaluate("()=>!!document.querySelector('#tlL li')"): break
                a = g.get_by_role('button', name='Laden', exact=True)
                if await a.count() and await a.first.is_visible(): await a.first.click()
            return await g.evaluate(LISTE)
        async def uebernehmen():
            await g.locator('#fuB button').last.click(); await g.wait_for_timeout(500)
        teile = "()=>trip().et.map(x=>[x.m,x.n,x.nr,x.sn,x.s].join('|')).join(' / ')"
        # 1 PDF
        v = await lade('Lieferschein.pdf', pdf, 'application/pdf'); ok(v == SOLL, 'PDF', v)
        ok(await g.evaluate("()=>document.querySelector('#tlSt [aria-pressed=true]').dataset.s") == 'o', 'Lieferschein heißt bestellt')
        await bild('1-pruefen')
        await uebernehmen()
        ok(await g.evaluate(teile) == SOLL.replace(' / ', '|o / ') + '|o', 'übernommen', await g.evaluate(teile))
        R = await g.evaluate("()=>A('et9').rows.map(r=>r.join('|')).join(' / ')")
        ok(R.startswith('1|Eigene Zeile||1| / 2|Detektormodul 8 Kanal, Seriennummer DM81001, DM81002|70.123-4|2|bestellt / 3|Dichtring 40 mm|88-00154|12|bestellt'), 'Tabelle im Bericht', R)
        await g.evaluate("()=>document.getElementById('etCard').scrollIntoView()"); await g.wait_for_timeout(300); await bild('2-liste')
        # Noch einmal in den Bericht: keine doppelten Zeilen
        await g.click('[data-et=txt]'); ok(await g.evaluate("()=>A('et9').rows.length") == 5, 'Bericht nicht doppelt', await g.evaluate("()=>A('et9').rows.length"))
        # 2 Dasselbe Dokument noch einmal: nichts doppelt
        await lade('Lieferschein.pdf', pdf, 'application/pdf'); await uebernehmen()
        ok(await g.evaluate("()=>[trip().et.length,trip().etd.length].join()") == '4,1', 'zweites Laden verdoppelt nicht')
        # 3 Excel: ein neues Teil, ein bekanntes mit anderer Menge
        v = await lade('Teile.xlsx', xlsx(), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); ok(v == '1|X-ray tube|XR-200| / 20|Dichtring 40 mm|88-00154|', 'Excel', v)
        ok('In der Liste steht Menge 12' in await g.inner_text('#tlL'), 'andere Menge wird gesagt')
        await uebernehmen(); ok(await g.evaluate("()=>trip().et.length+','+trip().et[1].m") == '5,12', 'Menge bleibt')
        # 4 Zurücknehmen
        await g.evaluate("view('out')"); v = await lade('a.csv', 'Menge;Bezeichnung;Teilenummer;Seriennummer\n2;Schalter;S-1;\n1;Relais;R-2;SN99'.encode(), 'text/csv'); ok(v == '2|Schalter|S-1| / 1|Relais|R-2|SN99', 'CSV', v)
        await g.locator('#tlL [data-k=an]').first.uncheck(); await uebernehmen(); ok(await g.evaluate("()=>trip().et.length") == 6, 'nur mit Haken')
        z = g.get_by_role('button', name='Rückgängig'); ok(await z.count() > 0, 'Rückgängig da')
        if await z.count(): await z.first.click(); await g.wait_for_timeout(400); ok(await g.evaluate("()=>trip().et.length+','+trip().etd.length+','+A('et9').rows.length") == '5,2,6', 'alles zurück', await g.evaluate("()=>trip().et.length+','+trip().etd.length+','+A('et9').rows.length"))
        # 5 Word mit eingeschleustem Befehl
        v = await lade('Angebot.docx', docx(), 'application/octet-stream'); ok(v.startswith('3|Lüfter Schaltschrank|LF-120| / 1|Netzteil 24 V|<img'), 'Word', v)
        ok(await g.evaluate("()=>document.querySelectorAll('#tlL img').length") == 0, 'nichts eingeschleust'); await g.locator('#fuB button').first.click(); await g.wait_for_timeout(300)
        # 6 Foto und eingescanntes PDF: Texterkennung auf dem Gerät
        for n, y, m in (('Foto.jpg', png, 'image/jpeg'), ('Scan.pdf', scan, 'application/pdf')):
            v = await lade(n, y, m); ok(v == SOLL, n, v)
            ok('Der Text stammt aus einem Bild' in await g.inner_text('#fuIn'), n + ': Hinweis')
            if n[0] == 'F': await bild('3-foto')
            await g.locator('#fuB button').first.click(); await g.wait_for_timeout(300)
        # 7 Kein Teil erkennbar, kaputte Datei, altes Format
        v = await lade('leer.txt', b'Guten Tag\nviele Gruesse', 'text/plain'); ok(v == '1|||', 'leere Zeile zum Selbsteintragen', v)
        await uebernehmen(); ok('fehlt die Bezeichnung' in await g.inner_text('#tlF'), 'leer geht nicht durch'); await g.locator('#fuB button').first.click(); await g.wait_for_timeout(300)
        for n, y in (('x.pdf', b'%PDF kaputt'), ('x.doc', b'abc'), ('x.xlsx', b'PK kaputt')):
            await g.set_input_files('#etF0', {'name': n, 'mimeType': 'application/octet-stream', 'buffer': y}); await g.wait_for_timeout(1500)
            t = await g.inner_text('#fuIn'); ok(n in t and 'undefined' not in t, n, t); await g.locator('#fuB button').last.click(); await g.wait_for_timeout(300)
        # 8 Echte Word-Vorlage: Die Teile stehen am Ende in den richtigen Spalten der fertigen Datei
        W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
        ze = lambda r, f: '<w:tr>' + ''.join('<w:tc><w:tcPr><w:tcW w:w="2000" w:type="dxa"/></w:tcPr><w:p><w:r>%s<w:t>%s</w:t></w:r></w:p></w:tc>' % ('<w:rPr><w:b/></w:rPr>' if f else '', x) for x in r) + '</w:tr>'
        o = io.BytesIO(); k = zipfile.ZipFile(o, 'w')
        k.writestr('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
        k.writestr('_rels/.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
        k.writestr('word/_rels/document.xml.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>')
        k.writestr('word/document.xml', '<?xml version="1.0"?><w:document xmlns:w="%s"><w:body><w:p><w:r><w:t>Servicebericht</w:t></w:r></w:p><w:tbl><w:tblPr/><w:tblGrid/>%s</w:tbl><w:p/></w:body></w:document>' % (W, ze(['Artikelnummer', 'Ersatzteil', 'Menge'], True) + ze(['', '', ''], False) + ze(['', '', ''], False))); k.close()
        vorher = await g.evaluate("()=>[S.did,trip().docs.length]")
        await g.evaluate("async a=>{await newDoc({kind:'service',eid:S.eid,name:'Vorlage.docx',bytes:new Uint8Array(a)});await saveQ;view('out')}", list(o.getvalue())); await g.wait_for_timeout(800)
        ok(await g.evaluate("()=>S.points.some(p=>p.lay==='g')"), 'Tabelle der Vorlage erkannt', await g.evaluate("()=>S.points.map(p=>p.label+p.lay).join()"))
        await g.click('[data-et=txt]'); await g.wait_for_timeout(400)
        t = await g.evaluate("async()=>{const q=await buildDocx();return [...q.xml.getElementsByTagNameNS('%s','tr')].map(r=>[...r.getElementsByTagNameNS('%s','tc')].map(c=>c.textContent).join('|')).join(' / ')}" % (W, W))
        ok(t.startswith('Artikelnummer|Ersatzteil|Menge / 70.123-4|Detektormodul 8 Kanal, Seriennummer DM81001, DM81002|2 / 88-00154|Dichtring 40 mm|12 / HV-60-200|Hochspannungskabel 60 kV|1 / F-7731|Filterfolie Fenster|5 / XR-200|X-ray tube|1'), 'fertige Word-Datei', t)
        # 9 Dokument ansehen, Projektordner, Löschen
        await g.click('[data-dok="0"]'); await g.wait_for_selector('#etV canvas', timeout=9000); await g.evaluate('closeFull()')
        ok(await g.evaluate("async()=>(await IMSTeile.dateien(trip())).map(f=>f.name+f.data.length).join()") == 'Lieferschein.pdf%d,Teile.xlsx%d' % (len(pdf), len(xlsx())) , 'Dateien für das Projekt', await g.evaluate("async()=>(await IMSTeile.dateien(trip())).map(f=>f.name+f.data.length).join()"))
        ok('Ersatzteile/  (2)' in await g.evaluate("()=>{renderTree();return document.getElementById('tree').textContent}") or not await g.evaluate("()=>S.job.kind"), 'Baum')
        ids = await g.evaluate("()=>trip().etd.map(d=>d.id)")
        await g.evaluate("async()=>{await delTrip();await saveQ}"); await g.wait_for_timeout(400)
        ok(await g.evaluate("async I=>(await Promise.all(I.map(i=>getB('x:'+i).catch(()=>null)))).every(x=>!x)", ids), 'mit dem Auftrag gelöscht')
        ok(not F, 'Fehler in der Konsole', F)
        await b.close()
    print(N, 'Prüfungen,', X, 'falsch'); sys.exit(1 if X else 0)
asyncio.run(main())
