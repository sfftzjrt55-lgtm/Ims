"""Ablauf von der Unterschrift bis zum Ordner, mit erfundenen Daten. Aufruf: python3 tests/browser/abschluss.py"""
import asyncio, http.server, os, sys, threading
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sicherheit as T
from playwright.async_api import async_playwright
n, F = [0], []
def ok(b, t, x=''):
    n[0] += 1
    if not b: F.append(t); print('FALSCH', t, x)
async def main():
    sv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), T.S); threading.Thread(target=sv.serve_forever, daemon=True).start()
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(viewport={'width': 393, 'height': 852}, is_mobile=True, has_touch=True, locale='de-DE', timezone_id='Europe/Berlin')
        await c.add_init_script("localStorage.getItem('ims-sprache')||localStorage.setItem('ims-sprache','de')")
        g = await c.new_page(); L = []; g.on('pageerror', lambda e: L.append(str(e)[:200])); J = g.evaluate; W = g.wait_for_timeout
        await g.goto('http://localhost:%d/' % sv.server_address[1]); await W(1000)
        await g.fill('#pw1', T.PW); await g.fill('#pw2', T.PW); await g.click('#lockBtn'); await g.wait_for_selector('body:not(.locked)', state='attached'); await W(1000)
        await J("async([D,W,Z])=>{await putJ('doc:d1',D);await putJ('meta',{...D,set:S.set});await putJ('wsp',W);await putJ('zeit',Z)}", [T.DOC, T.WSP, T.ZEIT]); await g.reload(); await W(1000)
        await g.click('.auge'); ok(await J("$('pw1').type") == 'text', 'Auge zeigt das Passwort'); await g.click('.auge')
        await g.fill('#pw1', T.PW); await g.click('#lockBtn'); await W(1800)
        tage = lambda s: J("d=>{const e=ZT.ein(S.eid);e.days=d;delete e.kd;e.fin={name:'Test Techniker',d:'01.01.2027',t:'18:00'};renderAll()}", s)
        voll = {'2026-12-22': {'s': '07:30', 'k': '08:00', 'x': '17:00', 'e': '17:30', 'p': 45, 'n': ''}}

        await J("S.tplName='Test.docx';syncDoc();renderAll()")
        # ---- Unvollständige Tage: keine Kundenunterschrift, rot im Abschluss
        await tage({'2026-12-22': {'s': '07:30', 'k': '08:00', 'x': '', 'e': '', 'p': 0, 'n': ''}})
        ok(await J("ZT.luecken(ZT.ein(S.eid)).length") == 1, 'Lücke erkannt')
        await J("view('time');ZT.kunde(S.eid)"); await W(500); ok(not await J("!!document.querySelector('#kdC')"), 'Kunde kann einen offenen Tag nicht unterschreiben'); await J("closeFull();$('dlg').hidden=true")
        await tage({**voll, '2026-12-22~2': {'s': '16:00', 'k': '16:30', 'x': '18:00', 'e': '18:30', 'p': 0, 'n': ''}})
        ok(await J("missing().some(x=>x[3]==='r'&&/Doppelte Zeit|überschneiden/.test(x[0]))"), 'Doppelte Zeit steht rot im Abschluss')

        # ---- Eine Liste für „Fehlt noch“ und die Rückfrage
        await tage(voll); await J("view('out')"); await W(500)
        ok(await J("nochL.length===missing().length&&document.querySelectorAll('#noch [data-i]').length===nochL.length"), 'Fehlt noch = Rückfrage')
        ok(await J("(()=>{const r=nochL.map(x=>x[3]==='r');return r.lastIndexOf(true)<(r.indexOf(false)<0?99:r.indexOf(false))})()"), 'Rot steht oben')

        await J("(()=>{delete ZT.ein(S.eid).days['2026-12-22'].e;delete ZT.ein(S.eid).days['2026-12-22'].x;view('time');view('out')})()"); await W(300); ok(await J("nochL.length===missing().length&&nochL.some(x=>/22.12/.test(x[0]))"), 'Liste ist beim Öffnen frisch'); await tage(voll)

        # ---- Unterschrift gilt nur für diese Zeiten und diesen Kunden
        await J("view('time');ZT.kunde(S.eid)"); await W(600)
        if await J("!!$('kdC')"):
            await g.fill('#kdN', 'Max Beispiel'); q = await g.locator('#kdC').bounding_box(); await g.mouse.move(q['x'] + 20, q['y'] + 40); await g.mouse.down()
            for i in range(20): await g.mouse.move(q['x'] + 20 + i * 10, q['y'] + 40 + (i % 3) * 14)
            await g.mouse.up(); await g.locator('#fuB .pri').click(); await W(900); await J("closeFull();$('dlg').hidden=true")
        ok(await J("ZT.kdOk(ZT.ein(S.eid))"), 'Unterschrift gültig')
        ok(await J("(()=>{const e=ZT.ein(S.eid),k=Object.keys(e.fields).find(k=>/firma|kunde/i.test(k)),a=e.fields[k];if(!k)return true;e.fields[k]='Andere AG';const r=ZT.kdOk(e);e.fields[k]=a;return !r&&ZT.kdOk(e)})()"), 'Anderer Kunde macht die Unterschrift ungültig')
        ok(await J("W_.log.some(x=>x.a==='kd')"), 'Unterschrift steht im Verlauf')

        # ---- Dateikontrolle: Fehlendes wird gemeldet, Inhaltsliste stimmt
        r = await J("""(async()=>{const alt=planTrip;const f=[{dir:'Bilder',name:'a.jpg',data:new Blob(['abc'])},{dir:'',name:'b.pdf',data:new Blob(['abcd'])}];const i=await inhalt('Test',f,2);return new TextDecoder().decode(i.data)})()""")
        ok('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad' in r and 'Bilder/a.jpg | 3 |' in r and 'Messwerte: keine' in r and 'Fassung: 2' in r, 'Inhaltsliste', r)
        ok(await J("fassNr({h:'a'})===1&&fassNr({h:'a',fs:[{h:'a',v:3}]})===3&&fassNr({h:'b',fs:[{h:'a',v:3}]})===4"), 'Fassung')
        await J("datMerk({files:[{dir:'Bilder',name:'a.jpg',data:new Blob(['abc'])}],fehl:[{n:'weg.jpg',w:'Bilder'}]})"); ok('weg.jpg' in await J("$('datCard').textContent"), 'Fehlende Datei wird genannt')

        # ---- Bestätigung unten: eine Zeile, kein Balken über die ganze Seite
        await J("haken('Gespeichert')"); await W(300); h = await J("$('okP').getBoundingClientRect().height"); ok(20 < h < 80, 'Höhe der Bestätigung', h)

        # ---- Prüfmittel
        ok(await J("pmStand({kal:'2020-01-01',mon:12}).st==='aus'&&pmStand({kal:today(),mon:12}).st==='ok'&&pmStand({kal:today(),mon:0}).t>300&&pmStand({}).st==='leer'"), 'Gültigkeit der Zertifikate')
        await J("view('pm');pmForm()"); await g.fill('#pfN', '<img src=x onerror=window.boese=1>'); await g.locator('#fuB .pri').click(); await W(400)
        ok(await J("W_.pm.length===1&&!window.boese&&!$('pmB').querySelector('img')"), 'Prüfmittel gespeichert, Text bleibt Text')

        await J("(()=>{W_.pm=[{id:'p9',n:'Alt',kal:'2020-01-01',mon:12}];delete W_.pmX;renderPm()})()"); ok(await J("!$('pmNote').hidden&&/Abgelaufen am 01.01.2021/.test($('pmNote').textContent)"), 'Abgelaufenes Zertifikat steht auf Heute')
        await J("$('pmNote').querySelector('[data-pn=\"0\"]').click()"); ok(await J("$('pmNote').hidden"), 'Erinnerung verschoben')
        ok(await J("fassFuss()") == 'Fassung 1', 'Fassung in der Fußzeile')

        # ---- Sicherheitscheck erst nach dem Lesen
        await J("(()=>{const e=ZT.ein(S.eid);delete e.sc;ZT.setAct(e.id);view('time');ZT.scOpen()})()"); await W(500)
        if await J("$('zSafe').classList.contains('open')&&$('zSafe').scrollHeight>$('zSafe').clientHeight+30"):
            ok(await J("$('zSafe').querySelector('[data-c=all]').disabled"), 'Knopf wartet auf das Ende der Liste')
            await J("$('zSafe').scrollTop=9999"); await W(300)
        ok(await J("!$('zSafe').querySelector('[data-c=all]').disabled"), 'Knopf geht nach dem Lesen')
        await J("$('zSafe').querySelector('[data-c=later]').click()")

        # ---- Speicherfehler bleibt sichtbar, bis es wieder geht
        await J("(async()=>{await queue(()=>{throw new Error('Test')})})()"); await W(300); ok(await J("!$('nichtS').hidden"), 'Speicherfehler sichtbar')
        await J("$('dlg').hidden=true"); await J("queue(async()=>1)"); await W(300); ok(await J("$('nichtS').hidden"), 'Hinweis verschwindet nach dem Speichern')

        # ---- Verlauf verschwindet mit dem Auftrag
        await J("(async()=>{merkLog('sp','x',trip().id);window.TI1=trip().id;await delTrip()})()"); await W(900); ok(await J("!W_.log.some(x=>x.i===TI1)"), 'Verlauf mit dem Auftrag gelöscht')
        ok(not L, 'keine Fehler auf der Seite', L)
        await b.close()
    print(n[0], 'Prüfungen,', len(F), 'falsch'); sys.exit(1 if F else 0)
if __name__ == '__main__': asyncio.run(main())
