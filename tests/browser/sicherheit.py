"""Browser-Tests mit erfundenen Daten: Angriffe, Wischen, Face ID. Braucht: pip install playwright, playwright install chromium
Aufruf: python3 tests/browser/sicherheit.py"""
import asyncio, base64, http.server, json, math, os, sys, threading, time
from playwright.async_api import async_playwright
W = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PW = 'drei kurze Testworte'
FE, FEHLER = [], []


def ok(b, t, z=''):
    if not b:
        FE.append(t); print('FALSCH', t, str(z)[:600])
    ok.n += 1
ok.n = 0


class S(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=W, **k)
    def log_message(self, *a): pass
    def do_GET(self):
        if self.path == '/fremd':
            b = b'<!DOCTYPE html><iframe src="/index.html" style="width:390px;height:800px"></iframe>'
            self.send_response(200); self.send_header('Content-Type', 'text/html'); self.end_headers(); self.wfile.write(b)
        else: super().do_GET()


TAGE = {'2027-01-%02d' % i: {'s': '07:00', 'k': '08:00', 'x': '16:00', 'e': '17:00', 'p': 30, 'n': 'Notiz'} for i in range(4, 10)}
P = [{'id': 'p%d' % i, 'label': 'Punkt %d' % i, 'hint': 'Hinweis', 'lay': 'c', 'chap': '' if i < 5 else 'Arbeiten', 'ctx': 'Umfeld', 'type': 'text'} for i in range(9)] + [
    {'id': 'g', 'label': 'Tabelle', 'nrows': 3, 'hint': 'Spalten', 'lay': 'g', 'cols': ['Datum', 'Tätigkeit'], 'chap': 'Bericht', 'ctx': 'x', 'type': 'text'},
    {'id': 'b', 'label': 'Bilder', 'hint': 'h', 'lay': 's', 'chap': 'Bilder', 'ctx': '', 'type': 'img'}, {'id': 'm', 'label': 'Messwerte', 'hint': 'h', 'lay': 's', 'chap': 'Messwerte', 'ctx': '', 'type': 'mess'},
    {'id': 'j', 'label': 'Fertig', 'hint': 'Ja / Nein', 'opts': [{'i': 1, 'label': 'Ja'}, {'i': 2, 'label': 'Nein'}], 'chap': 'Ende', 'ctx': 'c', 'type': 'pick'}]
ANS = {p['id']: {'text': 'Antwort', 'check': None, 'files': []} for p in P[:10]}
ANS['b'] = {'text': '', 'check': None, 'files': [{'id': 'bild1', 'name': 'foto.jpg', 'kind': 'img', 'cap': 'Bildtext'}]}
ANS['m'] = {'text': '', 'check': None, 'files': [{'id': 'mess1', 'name': 'messung.csv', 'kind': 'mess'}]}
DOC = {'tplName': None, 'points': P, 'ans': ANS, 'idx': 0, 'lang': 'de', 'chaps': ['Arbeiten', 'Bericht', 'Bilder', 'Messwerte', 'Ende'], 'del': [], 'job': {'kind': 'service', 'name': 'Einsatz Beispiel'}, 'extra': {'fa': [], 'ec': []}, 'eid': 'e1', 'did': 'd1'}
WSP = {'v': 1, 'act': 't1', 'list': [{'id': 't1', 'name': 'Auftrag', 'docs': [{'id': 'd1', 'kind': 'service', 'eid': 'e1', 'lang': 'de', 'bad': 0, 'pics': 0, 'mess': 0, 'tpl': False, 'n': 13, 'd': 9, 'name': 'Bericht Beispiel', 'zr': '', 'h': 'x', 'sg': ''}], 'rk': {}, 'n': 1}], 'anl': {}, 'konto': {'u': {}, 'b': {}}, 'bau': ['Baustein eins'], 'own': ['fachwort'],
       'plan': [{'id': 'pl1', 'v': '2027-01-18', 'b': '2027-01-20', 'n': 'Kunde Plan', 'art': 'service', 'o': 'Musterstadt', 'anl': '777', 'prj': '888', 'auf': '999'}],
       'ak': {'Musterwerk|55|12': {'b': [{'e': 'e1', 'nr': 'SE-1', 'von': '2027-01-04', 'bis': '2027-01-09', 'art': 'Service'}], 'kunde': 'Musterwerk', 'projekt': '55', 'anlage': '12', 'typ': 'Dickenmesser', 'ort': 'Musterstadt', 'land': 'Deutschland', 'cc': 'DE', 'notiz': 'Notiz', 'gps': {'lat': 51.5, 'lon': 7.2, 'name': 'Halle', 'by': 'hand', 'd': '2027-01-04'}}}, 'rkm': {}}
ZEIT = {'act': 'e1', 'list': [{'id': 'e1', 'nr': 'SE-1', 'days': TAGE, 'fields': {'SESERVICEEINSATZ': 'SE-1', 'ANLFIRMA': 'Musterwerk', 'ANLSTRASSE': 'Straße 1', 'ANLPLZORT': '12345 Musterstadt', 'ANLLAND': 'Deutschland', 'AUFTRAG': '99', 'AUFTRAGLIEFERAUFTRAGSNUMMER': '55 (12)', 'AUFTRAGSART': 'Service', 'AUFTRAGANLAGENTYP_TXT': 'Dickenmesser', 'PVNAME': 'Test', 'ANP_BEMERKUNG': 'SNO-1 Text'}, 'href': 'a.pdf', 'file': 'einsatz.xfdf', 'name': 'SE-1 Musterwerk'}]}
GIFT = ['"\'><x-y></x-y><img src=x onerror="window.PWN=1">', '</script><svg onload="window.PWN=2"><x-y></x-y></svg>', '<a href="javascript:window.PWN=3"><x-y>k</x-y></a>', '<iframe srcdoc="<script>parent.PWN=4</script>"></iframe><x-y></x-y>', '<math><mtext></form><form><mglyph><style></math><img src onerror=window.PWN=5><x-y></x-y>', '${window.PWN=6}{{constructor.constructor("window.PWN=6")()}}<x-y></x-y>']
FEST = {'id', 'did', 'eid', 'kind', 'type', 'lay', 'act', 'art', 'lang', 'v', 'b', 'von', 'bis', 'd', 'h', 's', 'k', 'x', 'e', 'by', 'cc', 'tplName'}


def vergifte(o, g, k=''):
    """Hängt den Angriff an jedes Textfeld, ohne eine Liste von Feldern zu brauchen."""
    if isinstance(o, dict): return {a: vergifte(b, g, a) for a, b in o.items()}
    if isinstance(o, list): return [vergifte(b, g, k) for b in o]
    if isinstance(o, str) and k not in FEST: vergifte.n += 1; return o + g
    return o
vergifte.n = 0


async def main():
    sv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), S); port = sv.server_address[1]; threading.Thread(target=sv.serve_forever, daemon=True).start()
    U = 'http://localhost:%d/' % port
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, locale='de-DE', timezone_id='Europe/Berlin', service_workers='block')
        await c.add_init_script("try{localStorage.setItem('ims-sprache','de')}catch(e){}")
        NETZ, LOG = [], []
        g = await c.new_page(); g.on('pageerror', lambda e: FEHLER.append(e.message[:200])); g.on('request', lambda r: NETZ.append(r.url)); g.on('console', lambda m: LOG.append(m.text)); g.on('dialog', lambda d: (FE.append('Dialog'), asyncio.ensure_future(d.dismiss())))
        warte, J = g.wait_for_timeout, g.evaluate
        zu = lambda: J("document.body.classList.contains('locked')")

        async def rein(neu=False):
            await g.wait_for_selector('#pw1'); await warte(400); await g.fill('#pw1', PW)
            if neu: await g.fill('#pw2', PW)
            await g.click('#lockBtn'); await g.wait_for_selector('body:not(.locked)', state='attached'); await warte(1200)

        async def lege(gift=''):
            D, WS, Z = (vergifte(x, gift) if gift else x for x in (DOC, WSP, ZEIT))
            await J("async([d,w,z])=>{clearTimeout(mt);SY_ZU=false;await saveQ;await putJ('doc:d1',d);await putJ('wsp',w);await putJ('zeit',z);await putJ('meta',{...d,set:S.set});await putJ('hi:Musterwerk|55|12|b',{d:'01.01.2027',did:'dx',grp:[],mess:[]});w.hist={'Musterwerk|55|12|b':'01.01.2027'};await putJ('wsp',w);await putB('f:mess1',te.encode(JSON.stringify([['Zeit','Kanal'],['1','2.5']])));KEY=null}", [D, WS, Z])
            await g.reload(); await rein()

        # ---- Anmelden: zu kurzes Passwort, falsches Passwort
        await g.goto(U); await warte(800); await g.fill('#pw1', 'elf Zeichen'); await g.fill('#pw2', 'elf Zeichen'); await g.click('#lockBtn'); await warte(300)
        ok(await zu() and '12' in await J("$('lockErr').textContent"), 'Passwort zu kurz')
        await rein(True); await lege()
        ok(await J("S.points.length") == 13 and await J("ZT.aktiv().length") == 1, 'Testdaten geladen', await J("[S.points.length,ZT.aktiv().length]"))
        await J("$('bLock').click()"); await warte(600); await g.fill('#pw1', 'falsches Passwort'); await g.click('#lockBtn'); await warte(1500); ok(await zu() and await J("$('lockErr').textContent") == 'Falsches Passwort.', 'falsches Passwort'); await rein()

        # ---- Im Speicher und in localStorage steht nichts im Klartext
        roh = await J("(async()=>{let t='';const d=new TextDecoder('latin1');for(const k of await kkeys()){const o=await kget(k);t+=k+' ';t+=o&&o.ct?(o.v===2?'':'ALT!'+k)+d.decode(o.ct):k==='salt'?'':'OFFEN!'+k}return [t,JSON.stringify({...localStorage}),location.href]})()")
        ok(not any(w in ''.join(roh) for w in ('Musterwerk', 'Antwort', 'Kunde Plan', 'ALT!', 'OFFEN!', PW)), 'nichts im Klartext gespeichert')

        ok(await J("altHist?Promise.resolve(getJ(hiSchl('Musterwerk|55|12|b'))).then(h=>!!h&&h.d==='01.01.2027'):0"), 'Messverlauf nach dem Umbenennen noch da')
        # ---- Eingeschleuster Code in jedem Textfeld, gespeichert und neu geladen
        for n, gift in enumerate(GIFT):
            vergifte.n = 0; await lege(gift); alt = await J("IMSWache.abwehr()"); gesehen = 0
            if not n: print('Textfelder je Angriff:', vergifte.n); ok(vergifte.n > 80, 'genug Felder', vergifte.n)
            for v in ('fill', 'time', 'rk', 'out', 'set', 'plan', 'abl', 'mw', 'akte', 'list', 'doc'):
                await J("v=>{view(v);if(v==='fill')setFocus(false);renderAll()}", v); await warte(220)
                x = await J("[document.querySelectorAll('x-y').length,(document.body.innerText.match(/x-y/g)||[]).length,window.PWN||0,document.querySelectorAll('iframe,object,embed,[onload],[onerror],a[href^=javascript]').length]")
                gesehen += x[1]; ok(x[0] == 0 and x[2] == 0 and x[3] == 0, 'eingeschleust, Angriff %d auf Seite %s' % (n, v), x)
            for i in range(13):
                await J("i=>{view('fill');go(i)}", i); await warte(40)
            for f in ("openAk(Object.keys(W_.ak)[0])", "synFrage([{k:'doc:d1',p:['ans','p1','text'],l:S.ans.p1.text,r:'x',g:'Handy',L:S,R:S}])", "suAuf&&suAuf()", "wdbAuf()", "(()=>{const b=document.querySelector('#outDocs [data-p]');b&&b.click()})()"):
                try: await J(f)
                except Exception as e: pass
                await warte(250); x = await J("[document.querySelectorAll('x-y').length,window.PWN||0]"); ok(x == [0, 0], 'eingeschleust in Fenster %s, Angriff %d' % (f[:18], n), x); await J("(()=>{closeFull();closeDlg(null);suZu()})()")
            ok(gesehen > 15, 'Angriff war sichtbar als Text', gesehen); ok(not await zu(), 'App läuft weiter')
        # zweite Linie: selbst eine vergessene Entschärfung führt nichts aus
        for h in ('<img src=x onerror=window.PWN=9>', '<svg/onload=window.PWN=9>', '<a href="java&#115;cript:window.PWN=9">x</a>', '<a href=" javascript&colon;window.PWN=9">x</a>', '<iframe src=javascript:parent.PWN=9></iframe>', '<object data=x></object>', '<base href=//evil.invalid>', '<div onclick=window.PWN=9>x</div>', '<SCRIPT>window.PWN=9</SCRIPT>', '<svg><set onbegin=window.PWN=9></svg>', '<form action=javascript:window.PWN=9><button>x</button></form>'):
            x = await J("h=>{const d=document.createElement('div');document.body.append(d);d.innerHTML=h;d.insertAdjacentHTML('beforeend',h);const r=[...d.querySelectorAll('*')].some(e=>/^(script|iframe|object|base|form|set)$/i.test(e.localName)||[...e.attributes].some(a=>/^on/i.test(a.name)||/script\\s*:/i.test(a.value)));const a=d.querySelector('a,div,button');if(a)a.click();d.remove();return r}", h); ok(not x, 'zweite Linie: ' + h)
        await warte(200); ok(await J("window.PWN||0") == 0, 'nichts ausgeführt'); ok(await J("(()=>{const d=document.createElement('div'),h='<p class=\"x\">Druck on = 5 &amp; <b>fett</b></p><img src=\"data:image/png;base64,AA\">';d.innerHTML=h;return d.innerHTML===h})()"), 'Harmloses bleibt unverändert')
        await lege()

        # ---- Präparierte Dateien: abgelehnt, nichts verändert
        bild = "(async()=>{await saveQ;const o=[];for(const k of (await kkeys()).sort())if(k!=='meta')o.push(k+KR.hex((await kget(k)).iv||[]));return o.join()})()"
        await warte(1500); vor = await J(bild)
        for sel, name, inhalt in (('#libFile', 'paket.imsv', b'kein zip'), ('#libFile', 'vorlage.docx', b'PK\x03\x04kaputt'), ('#bakF', 'sicherung.imsb', b'IMS' * 50), ('#zFile', 'einsatz.xfdf', b'<!DOCTYPE x [<!ENTITY a "b">]><xfdf>&a;</xfdf>')):
            if not await g.locator(sel).count(): continue
            await g.set_input_files(sel, {'name': name, 'mimeType': 'application/octet-stream', 'buffer': inhalt}); await warte(900); t = await J("document.body.innerText"); ok('undefined' not in t[-3000:] and '[object' not in t, 'Meldung bei ' + name); await J("(()=>{closeFull();closeDlg(null)})()"); ok(await J(bild) == vor, name + ': Speicher verändert')
        x = await J("(()=>{let kam=false;const f=document.createElement('input');f.type='file';document.body.append(f);f.addEventListener('change',()=>kam=true);const d=new DataTransfer(),q=new File(['x'],'riesig.xlsx');Object.defineProperty(q,'size',{value:3e9});Object.defineProperty(f,'files',{value:[q]});f.dispatchEvent(new Event('change',{bubbles:true}));f.remove();return [kam,$('dlg').hidden]})()"); ok(x == [False, False], 'übergroße Datei', x); await J("closeDlg(null)")

        # ---- Vorschau verdecken, App bleibt offen
        await J("(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.__h});window.__h=true;document.dispatchEvent(new Event('visibilitychange'))})()"); ok(await J("getComputedStyle($('deck')).display==='flex'&&document.elementFromPoint(200,400).closest('#deck')!==null"), 'Vorschau verdeckt'); ok(not await zu(), 'App bleibt offen')
        await J("(()=>{window.__h=false;document.dispatchEvent(new Event('visibilitychange'))})()"); ok(await J("getComputedStyle($('deck')).display==='none'") and not await zu(), 'sofort wieder da')

        # ---- Wischen (vom Browser gerollt)
        cdp = await c.new_cdp_session(g); T = ['fill', 'time', 'rk', 'out', 'set']
        async def wisch(r, ver=140, win=4, y=560, ms=12, n=7, ruhe=750):
            x, L, t0 = (300 if r < 0 else 80), [], time.time()
            ab = lambda t, q, k: L.append(asyncio.ensure_future(cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': q, 'timestamp': t0 + k * ms / 1000})))
            ab('touchStart', [{'x': x, 'y': y}], 0)
            for i in range(1, n + 1):
                await asyncio.sleep(max(0, t0 + i * ms / 1000 - time.time())); ab('touchMove', [{'x': x + r * ver * i / n, 'y': y + ver * i / n * math.tan(math.radians(win))}], i)
            ab('touchEnd', [], n + .3); await asyncio.gather(*L); await warte(ruhe)
        async def zwei(fn, soll):  # ein langsamer Prüfrechner darf einmal danebenliegen
            for _ in range(3):
                await fn()
                if await J("document.body.dataset.view") == soll: return True
            return False
        for a in range(5):
            for r in (-1, 1):
                if 0 <= a - r < 5:
                    async def f():
                        await J("v=>{view(v);if(v==='fill')setFocus(false)}", T[a]); await warte(150); await wisch(r)
                    ok(await zwei(f, T[a - r]), 'Wischen %s nach %s' % (T[a], T[a - r]))
        async def f():
            await J("view('rk')"); await warte(200); await J("window.IV=setInterval(()=>{renderAll();neuZeig()},90)"); await wisch(-1, 180, ruhe=1100); await J("clearInterval(IV)")
        ok(await zwei(f, 'out'), 'Wischen, während neu gezeichnet wird')
        await J("(()=>{view('fill');go(2)})()"); await warte(400); await wisch(-1, 180, y=300); ok(await J("S.idx") in (2, 3), 'Wischen im Bericht')

        # ---- Face ID
        await cdp.send('WebAuthn.enable'); await cdp.send('WebAuthn.addVirtualAuthenticator', {'options': {'protocol': 'ctap2', 'ctap2Version': 'ctap2_1', 'transport': 'internal', 'hasResidentKey': True, 'hasUserVerification': True, 'hasPrf': True, 'isUserVerified': True, 'automaticPresenceSimulation': True}})
        await J("fidShow()"); await J("(()=>{view('set');$('secSec').open=true;$('sFid').click()})()"); await g.fill('#fdP', PW); await g.click('#fuB .pri'); await warte(2500); ok(await J("(async()=>{const o=await kget('fid');return !!o&&o.v===2&&!JSON.stringify([...new Uint8Array(o.ct)]).includes('drei')})()"), 'Face ID eingerichtet')
        for i in range(2):
            await J("(()=>{appSperre('a');appSperre('b')})()"); await warte(700); ok(await zu(), 'doppelt gesperrt'); await g.tap('#fidBtn'); await warte(2500); ok(not await zu(), 'Face ID öffnet', await J("$('lockErr').textContent"))
        await g.click('#bLock'); await warte(700); await J("(()=>{const c=navigator.credentials,o=CredentialsContainer.prototype.get.bind(c);let n=0;c.get=x=>n++<1?new Promise((r,j)=>x.signal.addEventListener('abort',()=>j(new DOMException('x','AbortError')))):o(x)})()"); await g.tap('#fidBtn'); await warte(900); ok(not await J("$('fidBtn').disabled"), 'Knopf bleibt frei'); await g.tap('#fidBtn'); await warte(2500); ok(not await zu(), 'hängende Abfrage: zweiter Tipp öffnet')

        # ---- In eine fremde Seite eingebettet
        q = await c.new_page(); await q.goto(U + 'fremd'); await q.wait_for_timeout(1200); fr = q.frames[1]; ok(await fr.evaluate("document.body.classList.contains('locked')&&!document.getElementById('pw1')&&IMSWache.fremd"), 'eingebettet: gesperrt'); await q.close()

        # ---- Netz und Protokoll
        ok(all(u.startswith((U, 'blob:', 'data:')) for u in NETZ), 'fremde Adresse', [u for u in NETZ if not u.startswith((U, 'blob:', 'data:'))][:5]); ok(not any(w in t for t in LOG for w in ('Musterwerk', 'Antwort', PW)), 'Protokoll', LOG[:3]); ok(not FEHLER, 'Skriptfehler', FEHLER[:5])
        await b.close()
    sv.shutdown(); print('%d Prüfungen, %d falsch' % (ok.n, len(FE))); sys.exit(1 if FE else 0)

if __name__ == '__main__':
    asyncio.run(main())
