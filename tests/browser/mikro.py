# Messwerte in µm: alte mm-Eingaben umrechnen, Kanalzahl eingeben, Bereich, Plan, Ausgaben. Excel wird mit LibreOffice nachgerechnet, falls vorhanden.
# Aufruf: python3 tests/browser/mikro.py [Ordner für Bilder]
import asyncio, http.server, os, re, shutil, subprocess, sys, tempfile, threading, zipfile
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
    if not b: X += 1; print('FALSCH', t, str(z)[:600])
ALT = "async()=>{const T=new Date().toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'});await putJ('f:hand1',[['Soll [mm]','Kanal 1','Kanal 2','Datum','Uhrzeit'],['0,5','0,5002','0,49985',T,'08:00:00'],['1,0056','1,0061','',T,'08:02:00'],['2','2,0021','1,9995',T,'08:04:00']]);A('m').files=[{id:'hand1',kind:'data',name:'Von Hand eingetragen',hand:1,v:1,nrows:4}];S.mw={sy:[{id:'s1',n:'',von:0.5,bis:6}],ak:0,f:{hand1:{sy:'s1',hand:1,s:0,k:[1,2],eS:'mm',eI:'mm'}},opt:{},tol:0.1};view('mw');await MW.zeig()}"
FELD = "()=>[...document.querySelectorAll('#mwH .hnr')].map(r=>[...r.querySelectorAll('input')].map(i=>i.value).join('|')).join(' / ')"
KLEIN = "()=>[...document.querySelectorAll('#mwH .hng small')].map(i=>i.textContent).join('|')"
MM = "()=>{const o=[];for(const e of document.querySelectorAll('.view[data-view=mw] *'))for(const n of e.childNodes)if(n.nodeType===3&&/\\bmm\\b/.test(n.data))o.push(n.data.trim());return o.join(' # ')}"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c = await b.new_context(viewport={'width': 393, 'height': 852}, is_mobile=True, has_touch=True, locale='de-DE', timezone_id='Europe/Berlin', device_scale_factor=2, accept_downloads=True)
        await c.add_init_script("localStorage.getItem('ims-sprache')||localStorage.setItem('ims-sprache','de')")
        g = await c.new_page(); F = []
        g.on('pageerror', lambda e: F.append(str(e)[:200])); g.on('console', lambda m: F.append(m.text[:200]) if m.type == 'error' else 0)
        await g.goto(U); await g.wait_for_timeout(1000)
        await g.fill('#pw1', T.PW); await g.fill('#pw2', T.PW); await g.click('#lockBtn'); await g.wait_for_selector('body:not(.locked)', state='attached'); await g.wait_for_timeout(1000)
        await g.evaluate("async([D,W,Z])=>{await putJ('doc:d1',D);await putJ('meta',{...D,set:S.set});await putJ('wsp',W);await putJ('zeit',Z)}", [T.DOC, T.WSP, T.ZEIT]); await g.reload(); await g.wait_for_timeout(900)
        await g.fill('#pw1', T.PW); await g.click('#lockBtn'); await g.wait_for_timeout(1800)
        bild = lambda n: g.screenshot(path=B + '/' + n + '.png') if B else asyncio.sleep(0)
        w = lambda t=500: g.wait_for_timeout(t)
        tipp = lambda q, v: g.evaluate("([q,v])=>{const i=document.querySelector(q);i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))}", [q, v])
        # 1 Alte Eingaben in mm erscheinen genau umgerechnet
        await g.evaluate(ALT); await w(700)
        ok(await g.evaluate(FELD) == '500|500,2|499,85 / 1005,6|1006,1| / 2000|2002,1|1999,5', 'alte mm-Eingabe', await g.evaluate(FELD))
        ok(await g.evaluate(KLEIN) == '+0,040 %|−0,030 %|+0,050 %||+0,105 %|−0,025 %', 'Abweichung unverändert', await g.evaluate(KLEIN))
        ok(await g.evaluate("()=>document.getElementById('mwVo').value+'-'+document.getElementById('mwBi').value") == '500-6000', 'alter Messbereich umgerechnet')
        ok('von 500 bis 2000 µm' in await g.inner_text('#mwE'), 'Kopfzeile', await g.inner_text('#mwE'))
        # Nach einer Änderung liegt die Datei in µm vor, das Ergebnis bleibt
        await tipp('#mwH .hnr:nth-child(2) input[data-c="2"]', '1005,6'); await w(1300)
        r = await g.evaluate("async()=>[S.mw.f.hand1.eS,S.mw.f.hand1.eI,(await getJ('f:hand1')).map(r=>r.slice(0,3).join('|')).join(' / ')]")
        ok(r == ['µm', 'µm', 'Soll [µm]|Kanal 1|Kanal 2 / 500|500,2|499,85 / 1005,6|1006,1|1005,6 / 2000|2002,1|1999,5'], 'gespeichert in µm', r)
        # 2 Zahl der Kanäle: eintippen, plus, minus, Grenzen, zurückholen
        await g.evaluate("()=>document.querySelector('[data-mt=dat]').click()"); await w(300)
        await g.fill('#mwHk', '39'); await g.press('#mwHk', 'Enter'); await w(900)
        ok(await g.evaluate("()=>document.querySelectorAll('#mwH .hnr:first-child .hng input').length") == 39, '39 Kanäle eingetippt')
        await g.evaluate("()=>document.getElementById('mwH').scrollIntoView()"); await w(300); await bild('1-kanaele')
        await g.click('[data-hk="1"]'); await w(700); ok(await g.input_value('#mwHk') == '40', 'plus')
        await g.click('[data-hk="-1"]'); await w(700); ok(await g.input_value('#mwHk') == '39', 'minus')
        for v in ('0', '500', 'abc', ''):
            await g.fill('#mwHk', v); await g.press('#mwHk', 'Enter'); await w(400); ok(await g.input_value('#mwHk') == '39', 'unsinnige Zahl ' + v, await g.input_value('#mwHk'))
        await g.fill('#mwHk', '1'); await g.press('#mwHk', 'Enter'); await w(900); ok('499,85' not in await g.evaluate(FELD), 'ein Kanal')
        await g.get_by_role('button', name='Rückgängig').first.click(); await w(900); ok('499,85' in await g.evaluate(FELD) and await g.input_value('#mwHk') == '39', 'Werte zurückgeholt', await g.evaluate(FELD))
        await g.fill('#mwHk', '3'); await g.press('#mwHk', 'Enter'); await w(900)
        # Mehrere Werte einfügen
        await g.evaluate("()=>{const i=document.querySelector('#mwH .hnr:nth-child(3) input[data-c=\"1\"]'),d=new DataTransfer();d.setData('text','2000,5\\t2001\\t1999,25');i.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))}"); await w(900)
        ok((await g.evaluate(FELD)).endswith('2000|2000,5|2001|1999,25'), 'eingefügt', await g.evaluate(FELD))
        # 3 Missverständliches wird nicht geraten
        await g.click('[data-hz=neu]'); await w(300); q = '#mwH .hnr:last-child '
        await tipp(q + 'input[data-c="0"]', '1.000'); ok('ohne Punkt: 1000' in await g.inner_text(q + '.hnh'), 'Tausenderpunkt', await g.inner_text(q + '.hnh'))
        await tipp(q + 'input[data-c="0"]', '1'); ok('1 mm sind 1000 µm' in await g.inner_text(q + '.hnh'), 'mm statt µm', await g.inner_text(q + '.hnh')); await bild('2-hinweis')
        await tipp(q + 'input[data-c="0"]', '1000'); ok(await g.inner_text(q + '.hnh') == '', 'Hinweis weg'); await tipp(q + 'input[data-c="1"]', '1000,3'); await w(1200)
        # 4 Messbereich und Messplan
        await g.evaluate("()=>document.querySelector('[data-mt=plan]').click()"); await w(300)
        await g.set_input_files('#mwBl', {'name': 'Blechsatz Muster.csv', 'mimeType': 'text/csv', 'buffer': ('\n'.join('M-%d;%s' % (i, t) for i, t in enumerate(['50,12', '100,35', '200,41', '500,6', '501,1', '1000,7', '1001,2', '2003,4', '3001,9'], 1))).encode()}); await w(1200)
        ok('50,12 bis 3001,9 µm, alle zusammen 8359,78 µm' in await g.inner_text('#mwP'), 'Blechsatz', await g.inner_text('#mwP'))
        await tipp('#mwBi', '6'); ok('µm' in await g.inner_text('#mwPm') and '1 mm' in await g.inner_text('#mwPm') or 'kleiner' in await g.inner_text('#mwPm'), 'Bereich in mm erkannt', await g.inner_text('#mwPm'))
        await tipp('#mwBi', '6.000'); ok('ohne Punkt' in await g.inner_text('#mwPm'), 'Bereich mit Punkt', await g.inner_text('#mwPm'))
        await tipp('#mwVo', '100'); await tipp('#mwBi', '6000,5'); await w(700)
        ok(await g.evaluate("()=>JSON.stringify([S.mw.sy[0].vu,S.mw.sy[0].bu,S.mw.sy[0].von,S.mw.sy[0].bis])") == '[100,6000.5,null,null]', 'Bereich in µm gespeichert', await g.evaluate("()=>JSON.stringify(S.mw.sy[0])"))
        await g.evaluate("()=>document.querySelector('[data-pl=b]').click()"); await w(700); ok(await g.locator('.mpl li').count() >= 4, 'Messplan', await g.inner_text('#mwP'))
        await g.evaluate("()=>document.querySelector('[data-mo=d]').click()"); await w(500); await g.fill('#mwWu', '50, 1000, 1500'); await g.evaluate("()=>document.querySelector('[data-pl=d]').click()"); await w(700)
        ok(await g.locator('.mpl li').count() == 3 and '1000,7 µm' in await g.inner_text('.mpl') and 'Wunsch 1500 µm' in await g.inner_text('.mpl'), 'eigene Dicken', await g.inner_text('.mpl')); await bild('3-plan')
        await g.evaluate("()=>document.querySelector('[data-pl=live]').click()"); await w(400); ok('50,12 µm' in await g.inner_text('#fuIn') and ' mm' not in await g.inner_text('#fuIn'), 'Stapelplan', await g.inner_text('#fuIn')); await g.evaluate('closeFull()'); await w(300)
        # 5 Nirgends mehr mm, auch nicht in Bericht, Word und Diagramm
        for t in ('erg', 'dia', 'plan', 'dat'):
            await g.evaluate("t=>document.querySelector('[data-mt='+t+']').click()", t); await w(300); ok(re.sub(r'1 mm sind 1000 µm\.?', '', await g.evaluate(MM)).strip(' #') == '', 'mm auf der Seite ' + t, await g.evaluate(MM)); s = await g.inner_text('.view[data-view=mw]'); ok(not re.search(r'\d\.\d{3}(,\d+)? µm', s), 'kein Tausenderpunkt ' + t); await bild('4-' + t)
        await g.evaluate("()=>document.querySelector('[data-m=txt]').click()"); await w(800)
        if not await g.evaluate("()=>document.getElementById('dlg').hidden"): await g.locator('#dlgIn button').last.click(); await w(800)
        t = await g.evaluate("()=>A('m').text"); ok('µm' in t and ' mm' not in t, 'Text im Bericht', t)
        # 6 Excel: Formeln rechnen mit vollen µm-Werten dasselbe aus wie die App
        async with g.expect_download() as d: await g.evaluate("()=>document.querySelector('[data-m=xl]').click()")
        o = tempfile.mkdtemp(); x = o + '/m.xlsx'; await (await d.value).save_as(x)
        z = zipfile.ZipFile(x); a = ''.join(z.read(n).decode() for n in z.namelist() if n.endswith('.xml')); ok(not re.search(r'\d mm|\(mm\)|in mm|\*1000', a), 'Excel ohne mm', re.findall(r'.{30}(?:\d mm|\(mm\)|in mm|\*1000).{10}', a)[:3])
        if shutil.which('soffice'):
            # Formeln einmal wirklich rechnen lassen und mit den Zahlen der App vergleichen
            # Die mitgelieferten Ergebnisse vorher entfernen, damit nichts nur abgelesen wird
            y = o + '/n.xlsx'; q = zipfile.ZipFile(y, 'w')
            for n in z.namelist(): v = z.read(n); q.writestr(n, re.sub(rb'(</f>)<v>[^<]*</v>', rb'\1', v) if 'worksheets/' in n else v)
            q.close(); x = y
            subprocess.run(['soffice', '-env:UserInstallation=file://' + o + '/lo', '--headless', '--convert-to', 'csv:Text - txt - csv (StarCalc):59,34,76,1,,0,false,false,false,false,false,-1', '--outdir', o, x], capture_output=True, timeout=120)
            f = [n for n in os.listdir(o) if 'Einzelmessungen' in n]; ok(f, 'Excel geöffnet', os.listdir(o))
            if f:
                L = [l.split(';') for l in open(o + '/' + f[0], encoding='utf-8').read().splitlines()]; K = L[0]; E = await g.evaluate("async()=>{const R=await getJ('f:hand1');return R.length}")
                num = lambda s: float(s.strip('"').replace(',', '.')); iS, iI, iD, iP = [i for k in ('Soll (µm)', 'Ist (µm)', 'Abweichung (µm)', 'Abweichung (%)') for i, n in enumerate(K) if n.strip('"') == k]
                ok(len(L) > 6 and all(abs(num(l[iD]) - (num(l[iI]) - num(l[iS]))) < 1e-6 and abs(num(l[iP]) - (num(l[iI]) - num(l[iS])) / num(l[iS]) * 100) < 1e-6 for l in L[1:]), 'Excel rechnet richtig', L[:3])
        ok(not F, 'Fehler in der Konsole', F); await b.close()
    print(N, 'Prüfungen,', X, 'falsch'); sys.exit(1 if X else 0)
asyncio.run(main())
