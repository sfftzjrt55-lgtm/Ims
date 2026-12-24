"""Browser-Test: Rundgang durch alle Seiten am Handy und Laptop. Keine Konsolenfehler, keine CSP-Verstöße, keine fremde Anfrage. Aufruf: python3 tests/browser/rundgang.py"""
import asyncio,sys,os,http.server,threading
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import sicherheit as T
from playwright.async_api import async_playwright
F=[]
def ok(b,t,z=''):
    if not b:F.append(t);print('FALSCH',t,z)
    ok.n+=1
ok.n=0
async def main():
    sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),T.S);threading.Thread(target=sv.serve_forever,daemon=True).start();U='http://localhost:%d/'%sv.server_address[1]
    async with async_playwright() as p:
        b=await p.chromium.launch()
        for vp,mob in(((393,852),True),((1440,900),False)):
            c=await b.new_context(viewport={'width':vp[0],'height':vp[1]},is_mobile=mob,has_touch=mob,locale='de-DE',timezone_id='Europe/Berlin')
            await c.add_init_script("localStorage.getItem('ims-sprache')||localStorage.setItem('ims-sprache','de');window.CSPV=[];document.addEventListener('securitypolicyviolation',e=>CSPV.push(e.violatedDirective+' '+e.blockedURI+' '+e.sourceFile))")
            R,L=[],[];c.on('request',lambda r:R.append(r.url));g=await c.new_page();g.on('console',lambda m:L.append(m.type+': '+m.text[:200]) if m.type in('error','warning') else 0);g.on('pageerror',lambda e:L.append('js: '+str(e)[:200]))
            J=g.evaluate;await g.goto(U);await g.wait_for_timeout(1500);await g.fill('#pw1',T.PW);await g.fill('#pw2',T.PW);await g.click('#lockBtn');await g.wait_for_selector('body:not(.locked)',state='attached');await g.wait_for_timeout(1500)
            await J("async([D,W,Z])=>{await putJ('doc:d1',D);await putJ('meta',{...D,set:S.set});await putJ('wsp',W);await putJ('zeit',Z)}",[T.DOC,T.WSP,T.ZEIT]);await g.reload();await g.wait_for_timeout(1500);await g.fill('#pw1',T.PW);await g.click('#lockBtn');await g.wait_for_timeout(2500)
            V=await J("[...new Set([...document.querySelectorAll('[data-view]')].map(x=>x.dataset.view))]")
            for v in V:
                try:await J("v=>view(v)",v)
                except Exception as e:L.append('view '+v+str(e)[:80])
                await g.wait_for_timeout(500)
            await J("view('set');document.querySelectorAll('details').forEach(d=>d.open=true)");await g.wait_for_timeout(500)
            for s in('#bDs','#bDsP','#bDsA','#bVerl','#bFehl'):
                await J("s=>document.querySelector(s).click()",s);await g.wait_for_timeout(400);await J("closeFull()")
            v=await J('CSPV');fr=[u for u in R if not u.startswith((U,'blob:','data:'))]
            ok(len(V)>=12,'Seiten',V);ok(len(R)>50,'Anfragen gezählt',len(R));ok(not fr,'fremde Anfrage',fr);ok(not v,'CSP-Verstoß',v);ok(not L,'Konsole',L[:6])
            # Gegenprobe: Ein Verstoß muss auffallen
            await J("fetch('https://example.com/x').catch(()=>0);{const s=document.createElement('script');s.textContent='window.PWN=9';document.body.append(s)}");await g.wait_for_timeout(500)
            ok(len(await J('CSPV'))>=2 and not await J('window.PWN'),'Gegenprobe',await J('CSPV'));await c.close()
    print(ok.n,'Prüfungen,',len(F),'falsch')
if __name__=='__main__':asyncio.run(main());sys.exit(1 if F else 0)
