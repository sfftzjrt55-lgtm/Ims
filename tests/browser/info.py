# Info-Funktion: Hat jeder sichtbare Knopf eine Erklärung? Löst ein Tipp auf das „i“ nie die Funktion aus? Handy und Laptop, Deutsch und Englisch.
# Aufruf: python3 tests/browser/info.py [Ordner für Bilder]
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
# Ohne eigene Erklärung dürfen nur die Info-Knöpfe selbst sein. Die kleinen i an Messwerten (.hq) haben ihre eigene.
FEHLT = """()=>[...document.querySelectorAll('button,summary,label:has(input[type=file]),label.chk,label.okbox,select')].filter(e=>e.getBoundingClientRect().width&&e.checkVisibility({visibilityProperty:true})&&!e.closest('#inf,#imB,#bInf,#lockI,#fuI,.hq')&&!IN.eintrag(e)).map(e=>IN.seite()+': '+(e.id||e.outerHTML.slice(0,120)))"""
# Zeichen ragen nicht heraus, liegen nicht auf dem Text, Zone mindestens 44 breit und 36 hoch
LAGE = """()=>[...document.querySelectorAll('[data-inf]:not([data-eng])')].filter(e=>e.checkVisibility({visibilityProperty:true})&&e.offsetWidth).flatMap(e=>{const r=e.getBoundingClientRect(),o=[];if(r.height<32)o.push('flach '+r.height);if(e.scrollWidth>e.clientWidth+1)o.push('Text zu breit');const w=document.createTreeWalker(e,4);let n;while(n=w.nextNode()){if(!n.data.trim()||n.parentElement.closest('textarea,option'))continue;const q=document.createRange();q.selectNodeContents(n);for(const b of q.getClientRects())if(b.width&&b.right>r.right-32&&b.bottom>r.top+r.height/2-9&&b.top<r.top+r.height/2+9)o.push('Text unter dem Zeichen')}return o.map(x=>e.dataset.inf+' '+x)})"""
SEITEN = ['fill', 'time', 'mw', 'out', 'rk', 'plan', 'akte', 'abl', 'pm', 'zu', 've', 'set', 'list', 'doc', 'anl']
async def lauf(p, mob, en):
    b = await p.chromium.launch(); w = ('Handy' if mob else 'Laptop') + (' EN' if en else ' DE')
    c = await b.new_context(**(dict(viewport={'width': 360, 'height': 740}, is_mobile=True, has_touch=True) if mob else dict(viewport={'width': 1366, 'height': 768})), locale='de-DE', timezone_id='Europe/Berlin')
    await c.add_init_script("localStorage.getItem('ims-sprache')||localStorage.setItem('ims-sprache','%s')" % ('en' if en else 'de'))
    g = await c.new_page(); F = []; W = g.wait_for_timeout; J = g.evaluate
    g.on('pageerror', lambda e: F.append(str(e)[:200])); g.on('console', lambda m: F.append(m.text[:200]) if m.type == 'error' else 0)
    await g.goto(U); await W(900)
    ok(not await J(FEHLT), w + ' Anmeldung ohne Erklärung', await J(FEHLT))
    await g.click('#lockI'); ok(await J("$('inf').open&&$('inT').textContent") == ('Sign-in' if en else 'Anmeldung'), w + ' Hilfe zur Anmeldung'); await g.keyboard.press('Escape')
    await g.fill('#pw1', T.PW); await g.fill('#pw2', T.PW); await g.click('#lockBtn'); await g.wait_for_selector('body:not(.locked)', state='attached'); await W(900)
    ok(not await J(FEHLT), w + ' leere App', await J(FEHLT))
    await J("async([D,W,Z])=>{await putJ('doc:d1',D);await putJ('meta',{...D,set:S.set});await putJ('wsp',W);await putJ('zeit',Z)}", [T.DOC, T.WSP, T.ZEIT]); await g.reload(); await W(900)
    await g.fill('#pw1', T.PW); await g.click('#lockBtn'); await W(1600)
    for v in SEITEN:
        await J("v=>{view(v);v==='fill'&&setFocus(false);for(const d of document.querySelectorAll('.view details'))d.open=true}", v); await W(450)
        ok(not await J(FEHLT), w + ' ' + v + ' ohne Erklärung', await J(FEHLT))
        ok(not await J(LAGE), w + ' ' + v + ' Lage', await J(LAGE))
        ok(await J("document.documentElement.scrollWidth<=innerWidth"), w + ' ' + v + ' zu breit')
        await g.click('#bInf'); t = await J("[$('inf').open,$('inT').textContent,$('inI').textContent.length,IN.seite()]")
        ok(t[0] and t[2] > 60, w + ' Seiten-Info ' + v, t); await g.keyboard.press('Escape'); ok(await J("!$('inf').open&&document.activeElement===$('bInf')"), w + ' Esc und Fokus ' + v)
    await J("view('time');document.querySelector('#zSeg button:last-child').click()"); await W(400); ok(not await J(FEHLT), w + ' Monat ohne Erklärung', await J(FEHLT))
    await J("document.querySelector('#zSeg button').click();view('fill');setFocus(true);go(0)"); await W(400)
    ok(not await J(FEHLT), w + ' Bericht ohne Erklärung', await J(FEHLT)); ok(await J("IN.seite()") == 'bericht', w + ' Seite Bericht')
    # Jedes sichtbare Zeichen antippen: nur das Fenster geht auf, sonst ändert sich nichts
    zahl = 0
    for v in ['fill', 'time', 'mw', 'out', 'rk', 'plan', 'akte', 'set']:
        await J("v=>{view(v);v==='fill'&&setFocus(false)}", v); await W(400)
        n = await J("()=>{window.ZL=[...document.querySelectorAll('[data-inf]:not([data-eng])')].filter(e=>e.offsetWidth&&(!e.closest('.view')||e.closest('.view').dataset.view===document.body.dataset.view)&&e.checkVisibility({visibilityProperty:true}));window.KL=0;for(const e of ZL)e.addEventListener('click',()=>KL++);return ZL.length}")
        for i in range(n):
            r = await J("i=>{const e=ZL[i];if(!e.isConnected)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect(),x=r.right-21,y=r.top+r.height/2,o=document.elementFromPoint(x,y);return o&&(e.contains(o)||o.contains(e))?[x,y]:null}", i)
            if not r: continue
            vor = await J("[document.body.dataset.view,$('full').hidden,$('dlg').hidden]")
            await (g.touchscreen.tap(*r) if mob else g.mouse.click(*r)); await W(30)
            s = await J("i=>[$('inf').open,$('inT').textContent,KL,ZL[i].dataset.inf]", i)
            ok(s[0] and s[2] == 0, w + ' Zeichen in ' + v, s); zahl += 1
            await J("IN.zu()"); ok(vor == await J("[document.body.dataset.view,$('full').hidden,$('dlg').hidden]"), w + ' Zeichen ändert etwas', s)
    ok(zahl > 15, w + ' Anzahl Zeichen', zahl)
    # Der Knopf selbst arbeitet weiter, auch über die Tastatur
    await J("view('plan')"); await W(400); r = await g.locator('#plAdd').bounding_box(); await g.mouse.click(r['x'] + 20, r['y'] + r['height'] / 2); await W(300)
    ok(await J("!$('full').hidden&&!$('inf').open"), w + ' Knopf arbeitet'); ok(await J("!$('fuI').hidden"), w + ' i im Fenster')
    await g.click('#fuI'); ok(await J("$('inf').open"), w + ' Fenster-Info'); await g.keyboard.press('Escape'); ok(await J("!$('full').hidden"), w + ' Fenster bleibt offen'); await J("closeFull()")
    await J("$('plAdd').focus()"); await g.keyboard.press('Enter'); await W(300); ok(await J("!$('full').hidden&&!$('inf').open"), w + ' Eingabetaste arbeitet'); await J("closeFull()")
    await J("$('plAdd').focus()"); await g.keyboard.press('Shift+F1'); ok(await J("$('inT').textContent") == ('Add entry' if en else 'Eintragen'), w + ' Umschalt F1'); await g.keyboard.press('Escape')
    await g.keyboard.press('F1'); ok(await J("$('inf').open"), w + ' F1'); await J("IN.zu()")
    # Ausgegrauter Knopf erklärt sich
    await J("view('out')"); await W(500)
    if await J("$('bMake').disabled&&!!$('bMake').offsetWidth"):
        await J("$('bMake').scrollIntoView({block:'center'})"); r = await g.locator('#bMake').bounding_box(); await g.mouse.click(r['x'] + r['width'] - 20, r['y'] + r['height'] / 2)
        ok(await J("$('inf').open&&!!document.querySelector('.inA')"), w + ' ausgegrauter Knopf'); await J("IN.zu()")
    # Info-Modus: nichts wird ausgeführt
    await J("view('fill')"); await W(400); await g.click('#bInf'); await g.click('#inMo'); ok(await J("IN.ist()&&!$('imB').hidden"), w + ' Modus an')
    await g.locator('.tabbar [data-v=out]').click(); ok(await J("$('inf').open&&document.body.dataset.view==='fill'"), w + ' Leiste erklärt nur')
    await g.locator('#inB button').first.click(); await W(400); ok(await J("!IN.ist()&&document.body.dataset.view==='out'"), w + ' Jetzt öffnen')
    await J("view('set');IN.an()"); await W(300); await J("$('secSec').open=true;$('bWipe').scrollIntoView({block:'center'})"); r = await g.locator('#bWipe').bounding_box(); await g.mouse.click(r['x'] + 15, r['y'] + 15)
    ok(await J("$('inf').open&&$('dlg').hidden&&$('full').hidden"), w + ' Alles löschen erklärt nur'); await J("IN.zu()")
    await J("$('bLock').scrollIntoView();IN.aus()")
    # Abschalten und Sperren
    await J("$('secAnz').open=true;$('sInfo').click()"); ok(await J("document.body.classList.contains('ohnei')&&getComputedStyle($('bPw'),'::before').content==='none'"), w + ' Zeichen aus')
    await J("$('sInfo').click()"); await g.click('#bInf'); await J("$('bLock').click()"); await W(300); ok(await J("!$('inf').open"), w + ' Sperren schließt')
    ok(not F, w + ' Fehler in der Konsole', F); await b.close()
async def main():
    async with async_playwright() as p:
        for mob in (True, False):
            for en in (False, True): await lauf(p, mob, en)
    print(N, 'Prüfungen,', X, 'falsch'); sys.exit(1 if X else 0)
asyncio.run(main())
