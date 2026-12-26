"""Alle Bilder der Anleitung neu aufnehmen, mit erfundenen Daten: python3 tools/anleitung/bilder.py <Datenordner> <Zielordner> de|en
Die Nummern gehören zu den Schritten in anleitung.html. Vorher: python3 tools/anleitung/daten.py <Datenordner>"""
import asyncio, http.server, os, sys, threading
from PIL import Image
from playwright.async_api import async_playwright
I, O, EN = sys.argv[1], sys.argv[2], sys.argv[3] == 'en'; L = 'en' if EN else 'de'; NUR = sys.argv[4:]
W_ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); os.makedirs(O, exist_ok=True); PW = 'drei kurze Testworte'
class S(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=W_, **k)
    def log_message(s, *a): pass
LV = '[data-pl=live]'
MARK = """L=>{for(const x of document.querySelectorAll('.mzz'))x.remove();for(const [n,q] of L){const e=typeof q==='string'?[...document.querySelectorAll(q)].find(x=>{const r=x.getBoundingClientRect();return r.width&&r.bottom>0&&r.top<innerHeight&&r.left<innerWidth&&r.right>0}):null;if(!e){console.log('MARKE '+n+' '+q);continue}const r=e.getBoundingClientRect(),b=document.createElement('div');b.className='mzz';b.textContent=n;b.style.cssText=`position:fixed;z-index:99999;left:${Math.min(innerWidth-29,Math.max(4,r.right-14))}px;top:${Math.max(3,r.top-13)}px;width:26px;height:26px;border-radius:50%;background:#b8142a;color:#fff;font:700 14px/26px Barlow;text-align:center;box-shadow:0 0 0 2px #fff,0 2px 6px rgba(0,0,0,.4)`;document.body.append(b)}}"""
class G:
    def __init__(s, g, lap): s.g, s.lap = g, lap
    async def J(s, q, a=None): return await s.g.evaluate(q, a)
    async def w(s, ms=500): await s.g.wait_for_timeout(ms)
    async def uhr(s, t): await s.g.clock.set_system_time(t + '+01:00'); await s.J('ZT&&ZT.render&&W_&&renderAll()')
    async def zu(s, q, o=90): await s.J("([q,o])=>{const e=document.querySelector(q),v=PGM.matches&&!e.closest('#full,#dlg,#zSafe.open')?rollEl():e.closest('#fuIn')||document.scrollingElement;v.scrollTop+=e.getBoundingClientRect().top-o}", [q, o]); await s.w(250)
    async def click(s, q): await s.J("q=>{const e=[...document.querySelectorAll(q)].find(x=>x.offsetParent&&!x.disabled&&!x.closest('.pgK'))||document.querySelector(q);if(!e)console.log('FEHLT '+q);else e.click()}", q); await s.w(600)
    async def foto(s, n, *m):
        if NUR and n not in NUR: return
        await s.J("()=>{const o=document.getElementById('okP');o&&o.classList.remove('an')}"); await s.w(350); await s.J(MARK, list(m)); await s.g.screenshot(path=O + '/' + n + '.png'); await s.J("()=>document.querySelectorAll('.mzz').forEach(x=>x.remove())")
        i = Image.open(O + '/' + n + '.png').convert('RGB'); i = i.resize((1300, round(1300 * i.height / i.width)) if s.lap else (600, 1200), Image.LANCZOS); i.save(O + '/' + n + '.webp', quality=82, method=6); os.remove(O + '/' + n + '.png')
async def start(p, lap, u):
    b = await p.chromium.launch(); c = await b.new_context(viewport={'width': 1440, 'height': 860} if lap else {'width': 390, 'height': 780}, is_mobile=not lap, has_touch=not lap, device_scale_factor=1.5 if lap else 2, locale='en-GB' if EN else 'de-DE', timezone_id='Europe/Berlin', accept_downloads=True)
    g = await c.new_page(); g.on('console', lambda m: print('  ', m.text[:160]) if m.type == 'error' or m.text[:5] in ('MARKE', 'FEHLT') else 0); g.on('pageerror', lambda e: print('  JS', str(e)[:200]))
    await g.clock.set_system_time('2027-01-11T06:40:00+01:00'); await g.goto(u); await g.wait_for_timeout(900); return b, G(g, lap)
async def anmelden(x, bild):
    g = x.g
    if bild: await x.foto('s_wahl', (1, '[data-spr=en]'))
    await g.click('[data-spr=' + L + ']'); await x.w(1500)
    if bild: await x.foto('p_lock', (1, '#pw1'), (2, '#lockBtn'))
    await g.fill('#pw1', PW); await g.fill('#pw2', PW); await g.click('#lockBtn'); await g.wait_for_selector('body:not(.locked)', state='attached'); await x.w(900); await x.J("window.appSperre=window.zuMit=()=>{};W_.bakX=Date.now();W_.neuV=EF.jetzt;saveW();renderAll();EF.zeig()")
async def auf(x, i): await x.J("i=>{view('set');for(const d of document.querySelectorAll('.view[data-view=set] details'))d.open=false;$(i).open=true}", i); await x.zu('#' + i, 70)
async def laden(x): await x.g.set_input_files('#zFile', [I + '/Arbeitsnachweis SE-10234.xfdf', I + '/Arbeitsnachweis SE-10234.pdf']); await x.w(2000)
P7 = "S.points.findIndex((p,i)=>i>5&&p.type==='text'&&!p.cols&&!A(p.id).text)"
TX = {'text': ('Anlage kalibriert und mit dem Blechsatz geprüft. Fenster gereinigt.', 'System calibrated and checked with the plate set. Windows cleaned.'), 'offen': ('Ersatzfenster bestellen', 'Order spare window'), 'satz': ('ich habe den detektor 3 ausgetauscht weil er kaputt war.', 'i changed detector 3 because it was broken.'), 'nio': ('Zwei Schrauben waren locker', 'Two bolts were loose')}
D = lambda k: TX[k][EN]
# Freigeben, auch wenn die App wegen offener Punkte nachfragt
FREI = """async()=>{const w=n=>new Promise(r=>setTimeout(r,n));if(!$('okChk').checked){$('okChk').click();await w(400);if(!$('dlg').hidden)[...$('dlgIn').querySelectorAll('button')].find(b=>/Trotzdem|anyway/.test(b.textContent))?.click();await w(200)}}"""
async def handy(p, u):
    b, x = await start(p, False, u); J, g = x.J, x.g
    await anmelden(x, True); await auf(x, 'secLib'); await x.foto('p_lib0', (1, 'label:has(#libFile)'))
    await J("setMe({vorname:'Alex',name:'Beispiel',nr:'1234',start:'Heiligenhaus'});renderAll()"); await auf(x, 'secMe'); await x.foto('p_me', (3, '#meV'))
    await g.set_input_files('#libFile', I + '/IMS Vorlagen.zip'); await x.w(2500); await auf(x, 'secLib'); await x.foto('p_lib', (2, '#libList li'))
    await auf(x, 'secBak'); await x.foto('p_bak', (1, '#bakS'))
    await J("window.SA=[SY.stand,SY.verbunden];try{SY.stand=()=>({s:'ok',last:Date.now(),mail:'alex@beispiel.de'});SY.verbunden=()=>true;synZeig()}catch(e){console.log('FEHLT Abgleich '+e)}"); await auf(x, 'secSy'); await x.foto('p_sy4'); await J("[SY.stand,SY.verbunden]=SA;synZeig();$('secSy').open=false")
    await J("view('fill')"); await x.w(500); await x.foto('p_heute0', (1, '#addBox label, #docs label, .view[data-view=fill] label.drop'))
    await laden(x); await x.foto('p_lang', (2, '[data-schn]'), (3, '[data-kind=service]')); await x.click('[data-schn]'); await x.w(1800); await J("view('fill');setFocus(false)"); await x.foto('p_auftrag', (1, '#nxCard .pri'), (2, '#heuteCard .hb button'))
    await J("view('out')"); await x.w(700); await x.zu('#datCard', 90); await x.foto('n_inf1', (1, '[data-dp]'), (2, '#bInf')); await J("IN.zeigKnopf(IN.eintrag(document.querySelector('[data-dp]')))"); await x.foto('n_inf2'); await J('IN.zu()'); await J("IN.zu();rollZu(0);view('fill')"); await x.w(500)
    # Zeiten
    await J("view('time')"); await x.w(); await x.foto('t_an0', (1, '#zKind button'), (2, '#zBtns .pri')); await x.click('#zBtns .pri'); await x.foto('t_an1', (3, '#zBtns .pri'))
    await x.uhr('2027-01-11T09:10:00'); await x.w(500); await x.click('#zBtns .pri'); await x.uhr('2027-01-12T07:55:00'); await J("view('fill');view('time')"); await x.w(500); await x.foto('t_w0', (1, '#zFz'), (2, '#zBtns .pri'))
    await J("$('zFz').value=20;$('zFz').dispatchEvent(new Event('change',{bubbles:true}))"); await x.uhr('2027-01-12T08:00:00'); await x.click('#zBtns .pri'); await J("closeFull()")
    await J("ZT.scOpen()"); await x.w(500); await J("$('zSafe').scrollTop=9999"); await x.w(300); await J("for(const q of $('zSafe').querySelectorAll('[data-q]'))q.checked||q.click()"); await J("$('zSafe').scrollTop=9999"); await x.w(300); await x.foto('t_safe2', (1, '[data-c=all]'), (2, '[data-c=ok]'))
    await x.click('[data-c=all]'); await x.click('[data-c=ok]'); await J("rollZu(0)"); await x.foto('t_lauf', (3, '#zPause'), (4, '#zBtns .pri')); await x.zu('#zSafe', 180); await x.foto('t_safe3')
    await x.uhr('2027-01-12T16:31:00'); await J("rollZu(0);document.dispatchEvent(new Event('visibilitychange'))"); await x.w(1200)
    for _ in range(80):
        if not await J("$('dlg').hidden"): break
        await x.w(1000)
    await x.foto('t_frage', (2, '#dlgIn button:last-of-type')); await J("$('dlg').hidden||[...$('dlgIn').querySelectorAll('button')].find(b=>/pri/.test(b.className)).click()"); await x.w(500)
    await x.uhr('2027-01-12T16:30:00'); await x.click('#zBtns .pri'); await J("closeFull();rollZu(0)"); await x.foto('t_pause', (1, '[data-p="30"]')); await x.click('[data-p="30"]')
    # Bericht
    await J("setMe({});view('fill');setFocus(true);go(" + P7 + ")"); await x.w(); await g.fill('#ans', D('satz')); await x.w(1600); await x.foto('s_satz', (1, '#ans'), (2, '#saBox .pri')); await x.click('#saBox .pri'); await x.w(300); await x.foto('s_satz2')
    await J("$('wegP').hidden=true"); await g.fill('#ans', D('text')); await x.w(1500); await J("$('saBox').hidden=$('korrBox').hidden=true"); await x.foto('b_text', (1, '#ans'), (3, '#bNext'), (4, '#bOpen')); await J("$('korrBox').hidden=false")
    await x.click('#bNext'); await J("mnu(true)"); await x.foto('n_leer'); await J("mnu(false)"); await x.click('#bZur'); await x.foto('n_zur', (1, '#bZur'), (2, '#wegP button')); await J("$('wegP').hidden=true")
    await J("go(" + P7 + ")"); await g.fill('#ans', D('offen')); await x.w(900); await J("go(S.points.findIndex(p=>p.type==='img'))"); await x.w(); await g.set_input_files('#fIn', I + '/foto.jpg'); await x.w(1600); await x.foto('b_bild', (2, 'label:has(#fCam)'))
    await J("view('list')"); await x.w(); await x.foto('b_liste', (1, '#plist button'), (2, '#kapD summary')); await J("view('doc')"); await x.w(1800); await x.foto('b_doc')
    await J("view('fill');kopfSeite()"); await x.w(); await x.foto('n_kopf', (1, '#fuB .pri')); await J("closeFull()")
    # Messwerte
    await J("view('mw')"); await x.w(); await x.click('[data-mt=plan]'); await x.click('[data-zw=ibn]'); await g.set_input_files('#mwBl', I + '/Blechsatz DS-Al 5.csv'); await x.w(1500); await J("for(const b of document.querySelectorAll('#dlgIn .pri'))b.click()"); await x.w(500)
    await J("for(const [i,v] of [['mwVo','500'],['mwBi','6000']]){$(i).value=v;$(i).dispatchEvent(new Event('change',{bubbles:true}))}"); await x.w(900); await J("rollZu(0)"); await x.foto('m_plan1', (1, '[data-zw=ibn]'), (2, '#mwVo'), (3, 'label:has(#mwBl)'), (4, '#mwP button.pri')); await x.click('#mwP button.pri'); await x.w(1200); await x.zu(LV, 560); await x.foto('m_plan2', (5, LV))
    await x.click(LV); await x.w(700); await x.click('#fuB .pri'); await x.foto('m_live2', (1, '#fuIn .lb, #fuIn .now'), (2, '#fuB .pri')); await J("closeFull()"); await x.click('[data-mt=dat]'); await x.foto('m_dat0', (1, 'label:has(#mwU)'))
    await J("const b=$('mwH').querySelector('[data-hn]');b&&b.click()"); await x.w(700); await x.click('[data-hk="1"]'); await x.click('[data-hk="1"]')
    await J("(()=>{const F=[...$('mwH').querySelectorAll('.hnr')].slice(0,2);let i=0;for(const r of F){const s=parseFloat(r.querySelector('.hns input').value.replace(',','.'))||[500,850][i];for(const [k,f] of [...r.querySelectorAll('.hng input')].entries()){f.value=(s*(1+[.0002,-.0003,.0004][k%3])).toFixed(2).replace('.',',');f.dispatchEvent(new Event('input',{bubbles:true}));f.dispatchEvent(new Event('change',{bubbles:true}))}i++}})()"); await x.w(900); await x.zu('#mwH', 130); await x.foto('n_hand', (1, '[data-hk="1"]'), (2, '.hng input')); await J("MW.zeig()"); await x.w(500); await J("const b=$('mwH').querySelector('[data-hw]');b&&b.click()"); await x.w(500); await J("for(const b of document.querySelectorAll('#dlgIn button'))/lösch|delet/i.test(b.textContent)&&b.click();$('wegP').hidden=true"); await x.w(700)
    await g.set_input_files('#mwU', [I + f'/Messung_K{k}.csv' for k in (1, 2, 3)]); await x.w(2500); await J("rollZu(0);$('wegP').hidden=true"); await x.foto('m_erg')
    await x.zu('.mwz', 330); await J("document.querySelector('[data-o=mehr]').open=true"); await x.w(300); await x.foto('m_aus', (1, '[data-m=txt]'), (2, '[data-m=pdf]'), (3, '[data-m=xl]'), (4, '[data-m=int]')); await J("document.querySelector('[data-o=prf]').open=true"); await x.zu('[data-o=prf]', 180); await x.foto('n_prf', (1, '[data-o=prf] summary')); await x.click('[data-m=txt]'); await x.w(700)
    await x.click('[data-mt=dat]'); await J("document.querySelector('[data-o=ein]').open=true"); await x.zu('[data-o=ein]', 130); await x.foto('m_tol', (1, '[data-ta=b]'), (2, '#mwTo'), (3, '#mwO input[id^=mwN], #mwO input[data-n]')); await J("document.querySelector('[data-o=ein]').open=false;rollZu(0)")
    await x.click('#mwVn'); await x.w(700); await J("rollZu(0)"); await x.foto('m_vn0', (1, 'label:has(#mwVn)'), (2, 'label:has([data-mu=v])'), (3, 'label:has([data-mu=n])')); await g.set_input_files('[data-mu=v]', [I + f'/Vorher_K{k}.csv' for k in (1, 2, 3)]); await x.w(2500); await x.click('[data-mt=erg]'); await x.zu('#mwB', 130); await x.foto('m_vn')
    # Neu: Ursache, Drehtest, Prüfmittel, Zustand, Verlauf
    await x.click('[data-mt=dat]'); await J("(async()=>{for(const p of S.points)if(p.type==='mess'){A(p.id).files=[];A(p.id).text=''}delete S.mw.sy[0].vn;delete S.mw.sy[0].ab;S.mw.f={};await MW.zeig()})()"); await x.w(900); await g.set_input_files('#mwU', [I + f'/Kanal3_K{k}.csv' for k in (1, 2, 3)]); await x.w(2500); await J("W_.bleche[0].zert='DK-2026-118';W_.bleche[0].kal='2026-05-10';W_.bleche[0].um=0.15;MW.zeig()"); await x.w(800); await J("rollZu(0);$('wegP').hidden=true"); await x.foto('n_urs', (1, '.urs'), (2, '[data-dt]')); await J("document.querySelector('[data-o=gq]').open=true;document.querySelector('[data-o=gu]').open=true"); await x.zu('#mwG', 130); await J("rollEl().scrollTop+=60"); await x.foto('n_guete')
    await J("W_.pm=[{id:'p1',n:'Multimeter',typ:'Muster 87',nr:'4711',kal:'2026-02-01',mon:12},{id:'p2',n:'" + ('Calliper' if EN else 'Messschieber') + "',kal:'2026-11-01',mon:24}];view('pm')"); await x.w(); await x.foto('n_pm', (1, '[data-pm]'), (2, '[data-pmn]')); await J("W_.bak=Date.now()-864e5;view('zu')"); await x.w(900); await x.foto('n_zust', (1, '[data-z=bak]'))
    await J("(async()=>{for(const p of S.points)if(p.type==='mess')A(p.id).files=[];S.mw.f={};await MW.zeig()})()"); await x.w(500); await J("view('mw')"); await x.click('[data-mt=dat]'); await g.set_input_files('#mwU', [I + f'/Messung_K{k}.csv' for k in (1, 2, 3)]); await x.w(2500); await x.click('[data-mt=erg]'); await x.click('[data-m=txt]'); await J("W_.pm=[];saveW()")
    # Kunde, Abreise
    await J("view('fill');setFocus(true);go(6);A(S.points[5].id).text='Max Muster';for(const p of S.points)if(p.type!=='img'&&p.type!=='mess'&&isOpen(p)){if(p.type==='pick'||p.opts)A(p.id).check=0;else if(p.type==='check')A(p.id).check=true;else A(p.id).text='Max Muster'};saveMeta();renderAll()"); await x.uhr('2027-01-12T17:00:00'); await J("view('time')"); await x.w(400); await x.click('#zFin [data-f]'); await J("ZT.kunde(S.eid)"); await x.w(700); await g.fill('#kdN', 'Max Muster'); q = await g.locator('#kdC').bounding_box()
    await g.mouse.move(q['x'] + 40, q['y'] + 70); await g.mouse.down()
    for i in range(24): await g.mouse.move(q['x'] + 40 + i * 9, q['y'] + 60 + (28 if i % 4 < 2 else -18) * (1 - i / 30))
    await g.mouse.up(); await x.foto('t_unter', (1, '#kdN'), (2, '#kdC'), (3, '#fuB .pri')); await x.click('#fuB .pri'); await x.w(1500); await x.foto('n_beide', (1, '#dlgIn .pri')); await J("$('dlg').hidden||[...$('dlgIn').querySelectorAll('button')].pop().click()"); await x.w(3000); await x.foto('t_pdf', (4, '#fuB .pri')); await J("closeFull()")
    await J("view('time');rollZu(0)"); await x.click('#zKind button:nth-child(3)'); await x.foto('t_ab0', (1, '#zKind button:nth-child(3)'), (2, '#zBtns .pri')); await x.click('#zBtns .pri'); await x.uhr('2027-01-12T19:30:00'); await J("view('fill');view('time')"); await x.w(1500); await x.click('#zBtns .pri'); await x.click('[data-s=m]'); await x.zu('#zSeg', 80); await x.foto('k_monat', (3, '#zmC')); await x.click('[data-s=e]')
    # Reisekosten, Abschluss
    await J("view('rk')"); await x.w(700); 
    for f, v in (('nacht', 1), ('verpf', 1), ('vors', 0), ('fahrt', 0), ('rech', 1)): await x.click(f'[data-yn={f}][data-v="{v}"]')
    await x.w(700); await J("rollZu(0)"); await x.zu('[data-yn=nacht]', 150); await x.foto('r_2', (1, '[data-yn=nacht]')); await x.zu('.rq, #rkBox [data-add=q]', 120); await x.foto('r_3', (2, '#rkBox input[inputmode=decimal]'), (3, '#rkBox label:has(input[type=file])'))
    await J("trip().rk={}"); await J("saveW();view('out')"); await x.w(1200); await J("rollZu(0)"); await x.foto('o_1', (1, '#noch button')); await J(FREI); await x.w(500); await x.zu('#okChk', 330); await x.foto('o_2', (2, '#okChk'), (3, '#bMake'))
    await x.g.set_input_files('#etF0', {'name': ('Delivery note' if EN else 'Lieferschein') + ' 2027-014.csv', 'mimeType': 'text/csv', 'buffer': ('Delivery note 2027-014\nQty;Part No.;Description;Serial No.\n2;70.123-4;Detector module 8 channel;DM81001, DM81002\n12;88-00154;Sealing ring 40 mm;\n1;HV-60-200;High-voltage cable 60 kV;' if EN else 'Lieferschein 2027-014\nMenge;Teilenummer;Bezeichnung;Seriennummer\n2;70.123-4;Detektormodul 8 Kanal;DM81001, DM81002\n12;88-00154;Dichtring 40 mm;\n1;HV-60-200;Hochspannungskabel 60 kV;').encode()}); await x.w(1200)
    if await J("!!document.getElementById('tlB')"): await J("$('tlB').checked=false")
    await x.foto('n_et2', (2, '#tlSt'), (3, '#tlL input[data-k=nr]'), (4, '#fuB .pri')); await x.click('#fuB .pri'); await x.w(9000); await x.zu('#etCard', 90); await x.foto('n_et1', (1, '.etd'), (5, '[data-et=txt]')); await J("trip().et=[];trip().etd=[];saveW();IMSTeile.zeig()")
    await x.click('[data-dp]'); await x.w(6000); await x.zu('#datCard', 110); await x.foto('n_dat', (1, '[data-dp]')); await J(FREI); await x.click('#bMake'); await x.w(1200); await x.foto('o_3')
    if not await J("$('dlg').hidden"):
        await J("[...$('dlgIn').querySelectorAll('button')].pop().click()")
    await x.w(9000); await J("$('saveBar').hidden=true"); await x.zu('#outSend', 330); await x.foto('o_4', (4, '#doneBox button')); await J("view('ve')"); await x.w(); await x.foto('n_verl')
    await J("view('akte');akShow&&akShow();document.querySelector('[data-ak=map]').click()"); await x.w(2500); await x.foto('k_1'); await J("openAk(Object.keys(W_.ak)[0])"); await x.w(700); await x.foto('n_akte'); await J("closeFull()")
    # Löschen, Kalender, Wörter
    await J("(()=>{const e=ZT.ein(S.eid);delete e.kd;delete e.fin;trip().docs.forEach(d=>delete d.zu);saveW();renderAll();view('time')})()"); await x.click('#zBea'); await x.zu('#zSeg', 120); await x.foto('n_tage', (1, '#zDays .x'), (1, '#zAlle')); await x.click('#zBea'); await J("view('fill');setFocus(false);$('tripMenu').click()"); await x.w(500); await J("document.querySelector('#tripList [data-del]').click()"); await x.w(700); await x.foto('n_loe', (2, '#dlgIn input'), (3, '#dlgIn button:last-of-type')); await J("$('dlg').hidden||[...$('dlgIn').querySelectorAll('button')][1].click()")
    await J("PL.form()"); await x.w(500); await J("(document.querySelector('#fuIn [aria-label*=Zeitraum],#fuIn [aria-label*=period],#fuIn [aria-label*=range]')||{click(){console.log('FEHLT Kalender')}}).click()"); await x.w(500); await J("(()=>{const t=n=>[...document.querySelectorAll('.vbg button')].find(b=>b.textContent.trim()===n);t('18').click();[...document.querySelectorAll('.vbg button')].find(b=>b.textContent.trim()==='22').click()})()"); await x.w(400); await x.foto('n_kal', (2, '.vbg .v'), (2, '.vbg .b'), (3, '#vbK .pri')); await J("$('vbK').hidden=true;closeFull()")
    await J("wortDb()"); await x.w(500); await J("$('wdA').value='Blechsatz';$('wdB').value='plate set';$('wdV').value='Lecksatz'"); await x.foto('n_wort', (1, '#wdA'), (2, '#wdV'), (3, '#wdOk')); await J("$('wdOk')&&$('wdOk').click();closeFull()")
    await J("view('fill');setFocus(true);go(7)"); await x.w(); await g.fill('#ans', ''); await J("document.querySelector('.view:not(.pgK) #ans').focus()"); await g.keyboard.type('Der Straler am Messbübel war lose. ' if not EN else 'The detecter at the measuring frame was lose. ', delay=15); await x.w(1800); await J("$('saBox').hidden=true"); await x.foto('n_korr', (4, '#korrBox button'))
    # Mehrere Anlagen und Wartung
    await J("newTrip()"); await x.w(900); await x.click('[data-anl="2"]'); await J("$('fill')"); await x.click('[data-sadd]'); await J("rollZu(0)"); await x.zu('.slot', 130); await x.foto('w_mehrere', (1, '.slot label.drop'), (2, '.slot [data-sk*=service]')); await J("newTrip()"); await x.w(700); await g.set_input_files('#zFile', [I + '/Arbeitsnachweis SE-10235.xfdf', I + '/Arbeitsnachweis SE-10235.pdf']); await x.w(2000)
    if not await J("$('dlg').hidden"): await x.click('#dlgIn .pri'); await x.w(1500)
    await x.click('[data-schn]'); await x.w(2200)
    await J("view('fill');setFocus(true);go(0)"); await x.w(); await x.foto('w_anlage'); await J("go(S.points.findIndex(p=>p.lay==='m'&&!p.virt))"); await x.w(); await x.foto('w_check', (1, '.mb button')); await J("document.querySelectorAll('#mxBox .mb')[1].querySelectorAll('button')[1].click()"); await x.w(500); await J("(()=>{const t=document.querySelector('.nio textarea');t.value='" + D('nio') + "';t.dispatchEvent(new Event('input',{bubbles:true}))})()"); await x.zu('.nio', 190); await x.foto('s_nio', (1, '.nio textarea')); await b.close()
async def laptop(p, u):
    b, x = await start(p, True, u); J, g = x.J, x.g
    await anmelden(x, False); await J("setMe({vorname:'Alex',name:'Beispiel',nr:'1234',start:'Heiligenhaus'});renderAll()"); await g.set_input_files('#libFile', I + '/IMS Vorlagen.zip'); await x.w(2500); await J("view('fill')"); await laden(x); await x.click('[data-schn]'); await x.w(2000); await g.clock.set_system_time('2027-01-14T09:00:00+01:00')
    await J("""(()=>{const e=ZT.ein(S.eid);e.days={'2027-01-11':{s:'06:40',k:'',x:'',e:'09:10',p:0,n:'',t:'an',r:true},'2027-01-12':{s:'07:40',k:'08:00',x:'16:30',e:'16:50',p:30,n:''},'2027-01-13':{s:'07:40',k:'08:00',x:'17:15',e:'17:35',p:45,n:''}};
      W_.plan=[{id:'q1',v:'2027-01-18',b:'2027-01-22',n:'Beispielwerk AG',o:'Bremen',art:'Wartung'},{id:'q2',v:'2027-02-01',b:'2027-02-05',n:'Muster Alu GmbH',o:'Neuss',art:'IBN'},{id:'q3',k:'u',v:'2027-02-15',b:'2027-02-19',n:'""" + ('Holiday' if EN else 'Urlaub') + """'}];saveW();ZT.setAct(e.id);renderAll()})()"""); await x.w(900)
    await J("setFocus(false);view('fill')"); await x.w(700); await x.foto('l_fill'); await J("setFocus(true);go(" + P7 + ")"); await g.fill('#ans', D('text')); await x.w(2500); await x.foto('l_schreib'); await J("view('plan')"); await x.w(900); await x.foto('l_plan'); await J("view('abl')"); await x.w(900); await x.foto('l_abl')
    await J("view('mw')"); await x.w(); await x.click('[data-mt=dat]'); await g.set_input_files('#mwU', [I + f'/Kanal3_K{k}.csv' for k in (1, 2, 3)]); await x.w(2500); await x.foto('l_mess'); await b.close()
async def main():
    sv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), S); threading.Thread(target=sv.serve_forever, daemon=True).start(); u = 'http://localhost:%d/' % sv.server_address[1]
    async with async_playwright() as p: await handy(p, u); await laptop(p, u)
asyncio.run(main())
