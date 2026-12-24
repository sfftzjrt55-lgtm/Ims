"""Browser-Test: Datenschutz, Passwortregeln, Bremse, Aufräumen. Alle Daten erfunden. Aufruf: python3 tests/browser/datenschutz.py [en]"""
import asyncio,subprocess,sys,json
from playwright.async_api import async_playwright
EN='en' in sys.argv;import os;W=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..'));sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import sicherheit as T
E,F=[],[]
def ok(b,t,z=''):
    ok.n+=1
    if not b:print('FALSCH',t,str(z)[:300]);F.append(t)
ok.n=0
async def main():
    s=subprocess.Popen(['python3','-m','http.server','8471','-d',W],stdout=-3,stderr=-3)
    try:
        async with async_playwright() as p:
            await asyncio.sleep(.6);b=await p.chromium.launch();c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=2,has_touch=True,is_mobile=True,service_workers='block',locale='de-DE',timezone_id='Europe/Berlin',accept_downloads=True)
            await c.add_init_script("localStorage.getItem('ims-sprache')||localStorage.setItem('ims-sprache','%s')"%('en' if EN else 'de'))
            g=await c.new_page();g.on('pageerror',lambda e:E.append(str(e)));g.on('console',lambda m:E.append(m.text) if m.type=='error' else 0);J=g.evaluate;w=g.wait_for_timeout
            tx=lambda s:J("s=>document.querySelector(s).innerText",s)
            await g.goto('http://localhost:8471/');await w(1200)
            await g.click('#lockDs');await w(300);ok(await g.is_visible('.dsT'),'Datenschutz ohne Anmeldung');await g.click('#fuB .pri')
            for pw,gut in(('kurz1234',0),('passwort1234',0),('123456789012',0)):
                await g.fill('#pw1',pw);await g.fill('#pw2',pw);await g.click('#lockBtn');await w(400);ok(await J("document.body.classList.contains('locked')"),'abgelehnt '+pw)
            
            await g.click('[data-pwz="pw1 pw2"]');ok(await J("pw1.type")=='text','Passwort sichtbar')
            await g.fill('#pw1',T.PW);await g.fill('#pw2',T.PW);await g.click('#lockBtn');await g.wait_for_selector('body:not(.locked)',state='attached');await w(1500);ok(await J("pw1.type")!='','drin')
            # alte Auftraege
            await J("""async([D,WS,Z])=>{D.set={...S.set};const W0=JSON.parse(JSON.stringify(WS)),Z0=JSON.parse(JSON.stringify(Z));
              await putJ('doc:d1',D);await putJ('meta',D);W0.list.push({id:'t2',name:'Alt',fertig:1,saved:1,docs:[{id:'d2',kind:'service',eid:'e2',lang:'de',name:'Alter Bericht',tpl:true,zr:''}],rk:{}});
              const D2=JSON.parse(JSON.stringify(D));D2.did='d2';D2.eid='e2';D2.ans.p1.text='Gespräch mit Frau Beispielmann über den Detektor';await putJ('doc:d2',D2);await putB('f:bild2',new Uint8Array(50));D2.ans.b.files[0].id='bild2';await putJ('doc:d2',D2);
              Z0.list.push({id:'e2',nr:'SE-2',days:{'2023-03-06':{s:'07:00',k:'08:00',x:'16:00',e:'17:00',p:30}},fields:{...Z0.list[0].fields,ANLFIRMA:'Altwerk',SESERVICEEINSATZ:'SE-2'}});W0.act='t1';await putJ('wsp',W0);await putJ('zeit',Z0)}""",[T.DOC,T.WSP,T.ZEIT])
            async def rein(pw):
                await g.wait_for_selector('#pw1');await w(500);await g.fill('#pw1',pw);await g.click('#lockBtn');await w(1700)
            await g.reload();await rein(T.PW);ok(not await J("document.body.classList.contains('locked')"),'wieder offen',await tx('#lockErr'))
            ok(await g.is_visible('#altNote'),'Hinweis auf alte Aufträge',await J("JSON.stringify(dsAlt().map(a=>[a.n,a.bis]))"))
            await J("view('set')");await J("secDs.open=true");await w(400);await J("secDs.scrollIntoView({block:'center'})");await w(300)
            await g.click('#bDsP');await g.fill('#dsN','Beispielmann');await g.click('#dsG');await w(1200);t=await tx('#dsL');ok('Beispielmann' in t,'Person gefunden',t);ok(not await J("document.querySelector('#dsL img,#dsL script')"),'kein HTML')
            async with g.expect_download() as d:await g.click('#dsT')
            f=await(await d.value).path()
            if await g.is_visible('#fuB button'):await J("closeFull()")
            await J("document.querySelectorAll('.fuB,#saveBar').forEach(x=>x.id==='saveBar'&&(x.hidden=true))")
            await g.click('#bDsA');await w(300);await g.click('#fuB .pri');ok(await tx('#dsM')!='','ohne Auswahl Hinweis')
            await g.check('[data-al="0"]');await g.click('#fuB .pri');await w(300);await J("[...document.querySelectorAll('button')].find(b=>/^(Endgültig löschen|Delete permanently)$/.test(b.textContent.trim())&&b.offsetParent).click()");await w(1500)
            k=await J("kkeys()");ok('doc:d2' not in k and 'f:bild2' not in k,'Bericht und Foto weg',k);ok(await J("!JSON.stringify(W_.list).includes('d2')&&!ZT.ein('e2')"),'Liste und Arbeitsnachweis weg');ok('doc:d1' in k,'aktueller bleibt');await J("closeFull()")
            # Passwort aendern
            await J("secSec.open=true");await g.click('#bPw');await g.fill('#np0','falsch falsch');await g.fill('#np1','neue drei Tannen');await g.fill('#np2','neue drei Tannen');await g.click('#npOk');await w(900);ok(await J("!!document.querySelector('#npOk')"),'falsches altes Passwort: nichts geändert')
            await g.fill('#np0',T.PW);await g.click('#npOk');await w(2500)
            await g.reload()
            for i in range(5):await rein('falsches Wort')
            m=await tx('#lockErr');ok('30' in m,'Bremse nach 5',m);await rein('neue drei Tannen');ok(await J("document.body.classList.contains('locked')"),'auch richtiges wartet',await tx('#lockErr'))
            await J("localStorage.setItem('ims-fehl','5|'+(Date.now()-31000))");await rein('neue drei Tannen');ok(await J("!document.body.classList.contains('locked')&&!localStorage.getItem('ims-fehl')"),'nach Wartezeit offen',await tx('#lockErr'))
            # Dropbox-Erlaubnis
            await J("view('set');secSy.open=true");await w(400);await g.click('[data-sy=an]');await w(300);u=g.url;await g.click('#fuB .pri');await w(300);ok(g.url==u and await tx('#syM')!='','ohne Haken keine Anmeldung',await tx('#syM'))
            if EN:
                import re
                await J("closeFull()");
                for bn in('#bDs','#bDsP','#bDsA'):
                    await J("secDs.open=true");await g.click(bn);await w(300);t=await tx('#full');r=re.findall(r'.{0,30}[äöüß„].{0,30}',t);ok(not r,'englisch '+bn,r);await J("closeFull()")
        print(ok.n,'Prüfungen',len(F)+len(E),'falsch',E[:5])
    finally:s.kill()
asyncio.run(main());sys.exit(1 if F or E else 0)
