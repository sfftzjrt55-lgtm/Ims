# Einführung, „Was ist neu“ und Erklärungen in allen Fenstern. Handy und Laptop, Deutsch und Englisch.
# Aufruf: python3 tests/browser/einfuehrung.py
import asyncio, http.server, sys, threading
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import sicherheit as T
from playwright.async_api import async_playwright
sv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), T.S); threading.Thread(target=sv.serve_forever, daemon=True).start()
U = 'http://localhost:%d/' % sv.server_address[1]
N = X = 0
def ok(b, t, z=''):
    global N, X; N += 1
    if not b: X += 1; print('FALSCH', t, str(z)[:500])
FEHLT = """()=>[...document.querySelectorAll('#full button,#full summary,#full label:not([for]),#full select,#full input:not([type=file],[type=checkbox]),#full textarea')].filter(e=>e.getBoundingClientRect().width&&e.checkVisibility({visibilityProperty:true})&&!e.closest('#fuI,#fuX')&&(e.tagName!=='LABEL'||e.querySelector('input'))&&!IN.eintrag(e)).map(e=>e.id||e.outerHTML.slice(0,110))"""
LAGE = """()=>[...document.querySelectorAll('#full [data-inf]:not([data-eng])')].filter(e=>e.offsetWidth&&e.scrollWidth>e.clientWidth+1).map(e=>e.dataset.inf)"""
# Karte ganz im Bild und nie auf dem Ziel
KARTE = """()=>{const c=$('toC').getBoundingClientRect(),z=$('toK').hidden?null:$('toK').getBoundingClientRect();return [c.left>=0&&c.top>=0&&c.right<=innerWidth+.5&&c.bottom<=innerHeight+.5,!z||z.height>innerHeight*.5||c.left>=z.right||c.right<=z.left||c.top>=z.bottom||c.bottom<=z.top]}"""
FENSTER = {'Einsatz': 'PL.form()', 'Prüfmittel': "view('pm');document.querySelector('[data-pmn]').click()", 'Ersatzteil': "view('out');document.querySelector('[data-et=neu]').click()", 'Letztes Mal': 'openAlt()', 'Dropbox': 'synAn()', 'Abgleich-Passwort': 'synPw({})', 'Fehlerbericht': "$('bFehl').click()",
           'Archiv': "view('abl');$('arN').click()", 'Datenschutz': 'dsZeig()', 'Person': 'dsPerson()', 'Aufräumen': 'dsAuf()', 'Schritte': 'schrittListe()', 'Verloren': 'verloren()', 'Einrichtung': 'einricht(0)', 'Kopfdaten': 'kopfSeite()', 'Wörter': 'wortDb()', 'Früher': "view('akte');$('akNeu').click()", 'Neues': 'EF.fenster()',
           'Urlaub': "view('plan');document.querySelector('button[data-ku]').click()", 'Konto': "view('plan');document.querySelector('[data-ks]').click()", 'Widerspruch': 'widerListe()', 'Vergleich': 'mVergl()'}
async def lauf(p, mob, en):
    b = await p.chromium.launch(); w = ('Handy' if mob else 'Laptop') + (' EN' if en else ' DE')
    c = await b.new_context(**(dict(viewport={'width': 360, 'height': 740}, is_mobile=True, has_touch=True) if mob else dict(viewport={'width': 1366, 'height': 768})), locale='de-DE', timezone_id='Europe/Berlin')
    await c.add_init_script("localStorage.getItem('ims-sprache')||localStorage.setItem('ims-sprache','%s')" % ('en' if en else 'de'))
    g = await c.new_page(); F = []; W = g.wait_for_timeout; J = g.evaluate
    g.on('pageerror', lambda e: F.append(str(e)[:200])); g.on('console', lambda m: F.append(m.text[:200]) if m.type == 'error' else 0)
    await g.goto(U); await W(900); ok(await J("$('neuKa').hidden"), w + ' vor der Anmeldung kein Hinweis')
    await g.fill('#pw1', T.PW); await g.fill('#pw2', T.PW); await g.click('#lockBtn'); await g.wait_for_selector('body:not(.locked)', state='attached'); await W(900)
    ok(await J("!$('neuKa').hidden&&$('neuA').textContent") == ('Start introduction' if en else 'Einführung starten'), w + ' neuer Nutzer: Einführung'); ok(not await J("$('tour').open"), w + ' nichts geht von selbst auf')
    await g.click('#neuA'); await W(700); n = int((await J("$('toN').textContent")).split()[-1]); ok(n == 7, w + ' sieben Schritte', n)
    for i in range(n):
        await W(260); k = await J(KARTE); ok(k == [True, True], w + ' Karte %d' % (i + 1), k)
        ok(await J("document.activeElement===$('toT')"), w + ' Fokus auf der Überschrift')
        if i == 2: await g.click('#toZ'); await W(60); ok((await J("$('toN').textContent")).startswith('2'), w + ' Zurück'); await g.keyboard.press('ArrowRight')
        await g.click('#toW')
    ok(await J("!$('tour').open&&$('neuKa').hidden&&W_.neuV===EF.jetzt"), w + ' zu Ende und gemerkt')
    await J("EF.los()"); await W(600); await g.keyboard.press('Escape'); ok(await J("!$('tour').open"), w + ' Esc')
    await J("EF.los()"); await W(600); await J("$('bLock').click()"); await W(300); ok(await J("!$('tour').open&&$('neuKa').hidden"), w + ' Sperren schließt die Einführung')
    await g.fill('#pw1', T.PW); await g.click('#lockBtn'); await W(1500); ok(await J("$('neuKa').hidden"), w + ' kommt nicht wieder')
    await J("async([D,W,Z])=>{await putJ('doc:d1',D);await putJ('meta',{...D,set:S.set});await putJ('wsp',W);await putJ('zeit',Z)}", [T.DOC, T.WSP, T.ZEIT]); await g.reload(); await W(900)
    await g.fill('#pw1', T.PW); await g.click('#lockBtn'); await W(1600)
    ok('2.' in await J("$('neuKa').hidden?'':$('neuKa').innerText"), w + ' vorhandene Daten: Neu in Version'); await g.click('#neuA'); await W(300)
    ok(await J("!$('full').hidden&&document.querySelectorAll('.neuV').length>=4&&$('neuKa').hidden"), w + ' Fenster Was ist neu'); await J('closeFull()')
    ok(await J("EF.neuer('2.9','2.32')<0&&EF.neuer('2.32','2.32')===0&&EF.neuer('2.32.1','2.32')>0"), w + ' Versionen vergleichen')
    for t, q in FENSTER.items():
        await J('()=>{' + q + '}'); await W(330)
        if await J("$('full').hidden"): ok(False, w + ' Fenster geht nicht auf: ' + t); await J("$('dlg').hidden=true"); continue
        ok(not await J(FEHLT), w + ' ' + t + ': ohne Erklärung', await J(FEHLT)); ok(not await J(LAGE), w + ' ' + t + ': Text zu breit', await J(LAGE))
        ok(await J("!$('fuI').hidden"), w + ' ' + t + ': kein i im Kopf')
        await g.click('#fuI'); ok(await J("$('inf').open&&$('inI').textContent.length>60"), w + ' ' + t + ': Info'); await J("IN.zu()"); ok(await J("!$('full').hidden"), w + ' ' + t + ': bleibt offen')
        await J('closeFull()')
    # Info-Modus im Fenster: Feld und Knopf erklären sich, Schließen geht
    await J('PL.form();IN.an()'); await W(400); r = await g.locator('#pfO').bounding_box(); vor = await J("$('pfO').value")
    await J("$('pfO').scrollIntoView({block:'center'})"); r = await g.locator('#pfO').bounding_box(); await g.mouse.click(r['x'] + 20, r['y'] + 10); ok(await J("$('inf').open&&$('inT').textContent") == ('Location' if en else 'Ort') or await J("$('inf').open"), w + ' Feld erklärt sich', await J("$('inT').textContent")); await J('IN.zu()')
    await g.locator('#fuB .pri').click(); ok(await J("$('inf').open&&!$('full').hidden"), w + ' Speichern erklärt nur'); await J('IN.zu()'); await g.click('#fuX'); ok(await J("$('full').hidden"), w + ' Schließen geht'); await J('IN.aus()')
    ok(not F, w + ' Fehler in der Konsole', F); await b.close()
async def main():
    async with async_playwright() as p:
        for mob in (True, False):
            for en in (False, True): await lauf(p, mob, en)
    print(N, 'Prüfungen,', X, 'falsch'); sys.exit(1 if X else 0)
asyncio.run(main())
