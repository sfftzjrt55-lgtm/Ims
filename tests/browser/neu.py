"""Browser-Test der neuen Funktionen: einstellbare Sperr-Zeiten (Leerlauf, Deckel, Zeitsprung) und der Ordner-Assistent.
Aufruf: python3 tests/browser/neu.py. Alle Daten sind erfunden, es wird nur die eigene App geprüft."""
import asyncio, sys, os, http.server, threading
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sicherheit as T
from playwright.async_api import async_playwright
F = []
def ok(b, t, z=''):
    if not b:
        F.append(t); print('FALSCH', t, z)
    ok.n += 1
ok.n = 0

async def boot(c, g):
    J = g.evaluate
    await g.goto(boot.U); await g.wait_for_timeout(1200)
    await g.fill('#pw1', T.PW); await g.fill('#pw2', T.PW); await g.click('#lockBtn')
    await g.wait_for_selector('body:not(.locked)', state='attached'); await g.wait_for_timeout(1200)
    await J("async([D,W,Z])=>{await putJ('doc:d1',D);await putJ('meta',{...D,set:S.set});await putJ('wsp',W);await putJ('zeit',Z)}", [T.DOC, T.WSP, T.ZEIT])
    await g.reload(); await g.wait_for_timeout(1200)
    await g.fill('#pw1', T.PW); await g.click('#lockBtn'); await g.wait_for_timeout(2000)

async def main():
    sv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), T.S); threading.Thread(target=sv.serve_forever, daemon=True).start()
    boot.U = 'http://localhost:%d/' % sv.server_address[1]
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c = await b.new_context(viewport={'width': 1440, 'height': 900}, locale='de-DE', timezone_id='Europe/Berlin')
        await c.add_init_script("localStorage.getItem('ims-sprache')||localStorage.setItem('ims-sprache','de')")
        L = []
        g = await c.new_page()
        g.on('console', lambda m: L.append(m.type + ': ' + m.text[:200]) if m.type in ('error', 'warning') else 0)
        g.on('pageerror', lambda e: L.append('js: ' + str(e)[:200]))
        J = g.evaluate
        await boot(c, g)

        # --- Sperr-Zeiten: Voreinstellung ---
        ok(await J("S.set.leer"), 'Leerlauf voreingestellt')
        ok(await J("S.set.deckel"), 'Deckel voreingestellt')

        # Regler ändert den Wert und zeigt ihn an
        await J("view('set');document.querySelectorAll('details').forEach(d=>d.open=true)"); await g.wait_for_timeout(300)
        await J("()=>{const s=document.getElementById('sLeer');s.value=25;s.dispatchEvent(new Event('input'));s.dispatchEvent(new Event('change'))}")
        ok(await J("S.set.leer") == 25, 'Leerlauf-Regler setzt Wert', await J("S.set.leer"))
        ok('25' in (await J("document.getElementById('sLeerV').textContent")), 'Leerlauf-Anzeige stimmt', await J("document.getElementById('sLeerV').textContent"))
        await J("()=>{const s=document.getElementById('sDeckel');s.value=120;s.dispatchEvent(new Event('input'));s.dispatchEvent(new Event('change'))}")
        ok(await J("S.set.deckel") == 120, 'Deckel-Regler setzt Wert')
        ok('2 Stunden' in (await J("document.getElementById('sDeckelV').textContent")), 'Deckel-Anzeige in Stunden', await J("document.getElementById('sDeckelV').textContent"))

        # Leerlauf sperrt: Herzschlag mit zu langer Untätigkeit
        async def entsperrt():
            if await J("document.body.classList.contains('locked')"):
                await g.fill('#pw1', T.PW); await g.click('#lockBtn'); await g.wait_for_timeout(1500)
        await entsperrt()
        lk = await J("async()=>{S.set.leer=15;herzStart();lastAct=Date.now()-16*60000;herzSchlag();await new Promise(r=>setTimeout(r,300));return document.body.classList.contains('locked')}")
        ok(lk, 'Leerlauf sperrt nach Überschreitung')
        await entsperrt()
        # Deckel sperrt: lange nach der Anmeldung, aber gerade aktiv
        lk = await J("async()=>{S.set.deckel=60;herzStart();unlockAt=Date.now()-61*60000;lastAct=Date.now();lastTick=Date.now();herzSchlag();await new Promise(r=>setTimeout(r,300));return document.body.classList.contains('locked')}")
        ok(lk, 'Deckel sperrt nach eingestellter Zeit')
        await entsperrt()
        # Zeitsprung (Ruhezustand) sperrt
        lk = await J("async()=>{herzStart();lastTick=Date.now()-100000;herzSchlag();await new Promise(r=>setTimeout(r,300));return document.body.classList.contains('locked')}")
        ok(lk, 'Zeitsprung sperrt')
        await entsperrt()
        # Nicht sperren, wenn alles frisch ist
        nolk = await J("async()=>{S.set.leer=15;S.set.deckel=60;herzStart();herzSchlag();await new Promise(r=>setTimeout(r,300));return document.body.classList.contains('locked')}")
        ok(not nolk, 'frisch: sperrt nicht')

        # --- Ordner-Assistent: Oberfläche am Laptop ---
        await J("view('set');document.querySelectorAll('details').forEach(d=>d.open=true);renderHol()"); await g.wait_for_timeout(300)
        box = await J("document.getElementById('holBox').innerHTML")
        ok('Dateien suchen' in box, 'Assistent zeigt Such-Knopf')
        ok('Berichte' in box and 'Messwerte' in box, 'Assistent zeigt Dateiarten')

        # Regel bearbeiten -> wird GETRENNT und VERSCHLÜSSELT gespeichert (Schlüssel hol), nicht in den App-Daten (W_)
        await J("async()=>{const m={schritte:[{art:'name',wert:'GEHEIMORDNER'},{art:'nummer'},{art:'nummer'},{art:'name',wert:'Unterordner'}],arten:['pdf','docx','dotx'],eine:true};HL.regel=m;await putJ('hol',m);renderHol()}")
        ok((await J("()=>document.querySelectorAll('#holBox input[id^=holN]').length")) == 2, 'zwei Nummernfelder', await J("()=>document.querySelectorAll('#holBox input[id^=holN]').length"))
        back = await J("async()=>{const r=await getJ('hol');return r&&r.schritte.length}")
        ok(back == 4, 'Regel aus eigenem verschlüsseltem Datensatz gelesen', back)
        ok(await J("W_.holM===undefined"), 'Regel NICHT in den App-Daten (W_)')
        hat_hol = await J("async()=>{const ks=await kkeys();return ks.includes('hol')}")
        ok(hat_hol, 'Schlüssel hol existiert')
        # Abgleich erfasst nur feste Prefixe -> hol ist nicht dabei
        ok(await J("!/^(wsp|zeit|lib|doc:|al:|hi:)/.test('hol')"), 'hol wird nicht abgeglichen')
        # Sicherung schließt hol aus (gleiche Bedingung wie in bakBlob)
        in_bak = await J("async()=>{const ks=await kkeys();return ks.filter(k=>k!=='salt'&&k!=='fid'&&k!=='hol'&&!/^syb?(:|$)/.test(k)).includes('hol')}")
        ok(not in_bak, 'hol ist nicht in der Sicherung')

        # Kern über die echte Baum-Brücke (holNode) mit einem nachgebauten Ordner
        res = await J("""async()=>{
          const datei=(name)=>({name,kind:'file',getFile:async()=>({name,type:'',arrayBuffer:async()=>new Uint8Array([37,80,68,70]).buffer})});
          const ordner=(name,kids)=>({name,kind:'directory',values:async function*(){for(const k of kids)yield k}});
          const baum=ordner('Haupt',[ordner('GEHEIMORDNER',[ordner('4711',[ordner('88',[ordner('Unterordner',[datei('Bericht v1.pdf'),datei('Bericht v2.pdf'),ordner('Dok',[datei('Mess 3.csv'),datei('Mess 5.csv')])])])])])]);
          const schritte=[{art:'name',wert:'GEHEIMORDNER'},{art:'nummer',pos:0},{art:'nummer',pos:1},{art:'name',wert:'Unterordner'}];
          const r=await IMSHolen.suche(holNode(baum),schritte,['4711','88'],{arten:['pdf'],jeGruppe:true,tiefe:8});
          return {fehler:r.fehler,namen:r.dateien.map(f=>f.name)};
        }""")
        ok(not res['fehler'], 'Baum-Brücke ohne Fehler: ' + str(res.get('fehler')))
        ok(res['namen'] == ['Bericht v2.pdf'], 'findet nur neueste PDF: ' + str(res['namen']))

        # Übernehmen: Messwerttabelle landet in der AUSWERTUNG (anonym, ohne Herkunft), nicht als Datei; Rohdaten werden verworfen
        out = await J("""async()=>{
          const csv=['A,B','1,50','2,51'].join(String.fromCharCode(10));
          HL.res=[{name:'AlteMessung.csv',pfad:['GEHEIMORDNER','4711','88','Unterordner'],datei:async()=>new File([csv],'AlteMessung.csv')}];
          HL.sel={0:true};
          const xvor=(await kkeys()).filter(k=>k.startsWith('x:')).length;
          await altLoad(); const mvor=altD.mess.length;
          await holUeber();
          const xnach=(await kkeys()).filter(k=>k.startsWith('x:')).length;
          return {mess:altD.mess.length-mvor, name:(altD.mess.slice(-1)[0]||{}).name, box:(trip().box||[]).length, rohneu:xnach-xvor, numleer:[...document.querySelectorAll('#holBox input[id^=holN]')].every(e=>!e.value), res:HL.res};
        }""")
        ok(out['mess'] == 1, 'Messwerte in die Auswertung übernommen: ' + str(out['mess']))
        ok(out['name'] and 'Messung.csv' not in out['name'] and 'AlteMessung' not in out['name'], 'kein Herkunftsname im Ergebnis: ' + str(out['name']))
        ok(out['box'] == 0, 'nichts in der Sammelmappe abgelegt: ' + str(out['box']))
        ok(out['rohneu'] == 0, 'keine Rohdatei gespeichert: ' + str(out['rohneu']))
        ok(out['numleer'] and out['res'] is None, 'Herkunft getrennt: Nummern geleert, Fundliste weg')
        await J("closeFull()")

        ok(not L, 'keine Konsolenfehler', L[:6])
        await b.close()
    print(ok.n, 'Prüfungen,', len(F), 'falsch')
    sys.exit(1 if F else 0)

asyncio.run(main())
