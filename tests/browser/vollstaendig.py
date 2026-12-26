# Grün heißt: wirklich nichts offen. Viele zufällige Lagen eines Auftrags, jede Anzeige gegen die Liste missing(). Dazu Freigabe, „Bleibt leer“ und Planung.
# Aufruf: python3 tests/browser/vollstaendig.py [Zahl der Lagen]
import asyncio, http.server, random, sys, threading
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import sicherheit as T
from playwright.async_api import async_playwright
sv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), T.S); threading.Thread(target=sv.serve_forever, daemon=True).start()
U = 'http://localhost:%d/' % sv.server_address[1]
Z = int(sys.argv[1]) if len(sys.argv) > 1 else 150
N = X = 0
def ok(b, t, z=''):
    global N, X; N += 1
    if not b: X += 1; print('FALSCH', t, str(z)[:600])
# Eine zufällige Änderung am Auftrag
AEND = ["const p=P[r()%P.length];A(p.id).text=r()%2?'x':''", "const p=P[r()%P.length];r()%2?A(p.id).files=[{id:'f'+r(),kind:'img',name:'a.jpg'}]:A(p.id).files=[]", "const p=P[r()%P.length];r()%2?A(p.id).lz=1:delete A(p.id).lz",
        "const p=P[r()%P.length];r()%3?delete A(p.id).bad:A(p.id).bad='32.13.2026'", "for(const p of P){if(p.lay==='m')A(p.id).vals=p.rows.map(()=>r()%4?0:null);else if(p.type==='check'||p.type==='pick')A(p.id).check=r()%4?0:null}", "for(const p of P){if(p.type==='img')A(p.id).files=[{id:'f'+r(),kind:'img',name:'a.jpg'}];else A(p.id).text='x'}",
        "e.days={}", "e.days={'2026-12-22':{s:'07:30',k:'08:00',x:'17:00',e:'17:30',p:45,n:''}}", "e.days={'2026-12-22':{s:'07:30',k:'08:00',x:'',e:'',p:0,n:''}}", "r()%2?e.fin={name:'T',d:'01.01.2027',t:'18:00'}:delete e.fin", "r()%2?delete e.sc:e.sc={q:Array(20).fill(!!(r()%2)),kind:[],d:'22.12.2026',t:'08:00',name:'T'}",
        "S.del=r()%3?[]:[P.find(p=>p.chap)?.chap].filter(Boolean)", "syncDoc();t.saved=1;for(const d of t.docs)d.sv=d.h;t.sz=aussen(t)", "t.saved=0", "S.job.kind=['ibn','service','wartung'][r()%3]", "r()%2?t.box=[{id:'b1',art:'img',name:'b.jpg'}]:t.box=[]"]
PRUEF = """()=>{syncDoc();datMerk({files:[{dir:'',name:'a.pdf',data:new Blob(['x'])},{dir:dirs().mess,name:'m.csv',data:new Blob(['x'])},{dir:'Stundennachweis',name:'n.pdf',data:new Blob(['x'])},{dir:'Reisekosten',name:'r.pdf',data:new Blob(['x'])}],fehl:[]});renderOut();renderNx();
const t=trip(),M=missing(),R=schritte(t),o=[],n=i=>M.filter(x=>x[5]===i).length,voll=!M.length;
if(M.some(x=>!(x[5]>=0&&x[5]<5)))o.push('Eintrag ohne Schritt: '+M.find(x=>!(x[5]>=0&&x[5]<5))[0]);
R.slice(0,5).forEach((x,i)=>{if(x[1]==='ok'&&n(i))o.push(x[0]+' grün trotz: '+M.find(m=>m[5]===i)[0]);if(x[1]==='gelb'&&M.some(m=>m[5]===i&&m[3]==='r'))o.push(x[0]+' nur gelb trotz Rot')});
if(R[2][1]==='ok'&&S.points.some(p=>!isDel(p)&&!p.opt&&(!isDone(p)||isBad(p))))o.push('Bericht grün, Punkt offen: '+S.points.find(p=>!isDel(p)&&!p.opt&&(!isDone(p)||isBad(p))).label);
if(R[1][1]==='ok'&&!Object.keys(ZT.ein(S.eid).days).length)o.push('Zeiten grün ohne Zeiten');
if(R[3][1]==='ok'&&!(ZT.ein(S.eid).fin&&ZT.kdOk(ZT.ein(S.eid))))o.push('Unterschriften grün ohne Unterschrift');
if(R[5][1]==='ok'&&(!t.saved||t.docs.some(d=>d.sv!==d.h)))o.push('Speichern grün, aber geändert');
const c=$('datCard');if(/Inhalt vollständig/.test(c.textContent)!==voll)o.push('Dateien: vollständig passt nicht');if(c.querySelector('.dtI').classList.contains('ok')!==voll)o.push('Dateien: Farbe passt nicht');
[...c.querySelectorAll('.ve .mkr.ok')].forEach(m=>{const k=m.closest('li').querySelector('b').textContent;if(k==='Hauptordner'&&R[2][1]!=='ok')o.push('Ordner Bericht grün');if(k==='Stundennachweis'&&(R[1][1]!=='ok'||R[3][1]!=='ok'))o.push('Ordner Nachweis grün');if(k==='Reisekosten'&&R[4][1]!=='ok')o.push('Ordner Reisekosten grün')});
if($('noch').classList.contains('da')!==voll)o.push('Fehlt noch: grün passt nicht');
const L=[...document.querySelectorAll('#nxCard .weg li')];if(L.length&&L.some((l,i)=>l.classList.contains('ok')!==(R[i][1]==='ok')))o.push('Kreise passen nicht');
if($('okChk').checked&&!freiEins(t))o.push('Freigabe-Haken ohne gültige Freigabe');return o}"""
async def main():
    random.seed(33)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c = await b.new_context(viewport={'width': 393, 'height': 852}, is_mobile=True, has_touch=True, locale='de-DE', timezone_id='Europe/Berlin')
        await c.add_init_script("localStorage.getItem('ims-sprache')||localStorage.setItem('ims-sprache','de')")
        g = await c.new_page(); F = []; J = g.evaluate; W = g.wait_for_timeout; g.on('pageerror', lambda e: F.append(str(e)[:300]))
        await g.goto(U); await W(900); await g.fill('#pw1', T.PW); await g.fill('#pw2', T.PW); await g.click('#lockBtn'); await g.wait_for_selector('body:not(.locked)', state='attached'); await W(900)
        await J("async([D,W,Z])=>{await putJ('doc:d1',D);await putJ('meta',{...D,set:S.set});await putJ('wsp',W);await putJ('zeit',Z)}", [T.DOC, T.WSP, T.ZEIT]); await g.reload(); await W(900)
        await g.fill('#pw1', T.PW); await g.click('#lockBtn'); await W(1600); await J("S.tplName='Test.docx';view('out')"); await W(400)
        weg = []
        for i in range(Z):
            q = random.choice(AEND); s = random.randrange(1 << 20); weg.append(q[:50])
            await J("()=>{let s=%d;const r=()=>(s=(s*1103515245+12345)&0x7fffffff)>>8,P=S.points,t=trip(),e=ZT.ein(S.eid);%s}" % (s, q))
            o = await J(PRUEF); ok(not o, 'Lage %d' % i, [o, weg[-4:]])
        # Freigabe mit offenen Punkten fragt nach, eine Änderung hebt sie auf
        await J("()=>{const t=trip();delete t.fz;for(const p of S.points){const a=A(p.id);a.text='';a.files=[];delete a.lz;delete a.bad}S.del=[];ZT.ein(S.eid).days={};syncDoc();t.docs[0].fr='';renderOut()}")
        await J("$('okChk').click()"); await W(400); ok(await J("!$('dlg').hidden&&!$('okChk').checked&&/noch nicht alles/.test($('dlgIn').textContent)"), 'Freigabe fragt nach')
        await J("[...$('dlgIn').querySelectorAll('button')].find(b=>/pri/.test(b.className)).click()"); await W(300); ok(await J("!$('okChk').checked&&$('bMake').disabled"), 'Zurück gibt nicht frei')
        await J("$('okChk').click()"); await W(400); await J("[...$('dlgIn').querySelectorAll('button')].find(b=>/Trotzdem/.test(b.textContent)).click()"); await W(300)
        ok(await J("$('okChk').checked&&!$('bMake').disabled&&/offen/.test(W_.log[W_.log.length-1].n+W_.log[0].n)"), 'Trotzdem freigeben, steht im Verlauf'); await J("async()=>{view('out');ZT.ein(S.eid).days['2027-01-13']={a:'06:00',e:'15:00',p:30};await speichern(null)}"); await W(300); ok(await J("/neu frei/.test($('outMsg').textContent)&&!$('okChk').checked"), 'Änderung kurz vor dem Speichern stoppt', await J("$('outMsg').textContent")); await J("()=>{ZT.ein(S.eid).days={};syncDoc();renderOut();$('outMsg').textContent=''}"); await J("()=>{A(S.points[0].id).text='neu';syncDoc();renderOut()}"); ok(await J("!$('okChk').checked&&$('bMake').disabled"), 'Änderung hebt die Freigabe auf')
        ok(await J("()=>{const p={id:'bildtest',type:'img',label:'B'};S.ans.bildtest={text:'nur Text',check:null,files:[]};const a=isDone(p);S.ans.bildtest.files=[{id:'x'}];const b=isDone(p);delete S.ans.bildtest;return !a&&b}"), 'Text ersetzt kein Bild')
        # „Bleibt leer“ über die Oberfläche
        i = await J("S.points.findIndex(p=>p.type==='text'&&!p.lay?.match(/[gmn]/)&&!isDone(p))")
        if i >= 0:
            await J("i=>{view('fill');setFocus(true);go(i);$('bMnu').click()}", i); await W(300); ok(await J("!$('bLz').hidden"), 'Knopf „Bleibt leer“ da'); await J("$('bLz').click()"); await W(300)
            ok(await J("i=>isDone(S.points[i])&&!$('lzH').hidden", i), 'zählt als erledigt'); await J("$('lzW').click()"); await W(200); ok(await J("i=>!isDone(S.points[i])&&$('lzH').hidden", i), 'Doch ausfüllen')
            await J("i=>{A(S.points[i].id).lz=1;putAns(S.points[i],'Text')}", i); ok(await J("i=>!A(S.points[i].id).lz", i), 'Text hebt „Bleibt leer“ auf')
        # Nach „Dateien prüfen“ bleibt keine Meldung stehen
        await J("async()=>{view('out');renderOut();await datPruef()}"); await W(300); ok(await J("!$('outMsg').textContent"), 'Meldung bleibt stehen', await J("$('outMsg').textContent"))
        # Planung: Ein Termin aus der Liste öffnet genau diesen Termin
        await J("()=>{W_.plan=[{id:'q1',v:'2027-01-18',b:'2027-01-22',n:'Beispielwerk',o:'Bremen',art:'Wartung'}];saveW();view('plan')}"); await W(600)
        await J("document.querySelector('#plL [data-pi]').click()"); await W(300); ok(await J("$('pfN').value") == 'Beispielwerk', 'Termin öffnet mit seinen Daten')
        await J("()=>{$('pfN').value='Neuer Name';[...document.querySelectorAll('#fuB button')].find(b=>/pri/.test(b.className)).click()}"); await W(300); ok(await J("W_.plan[0].n") == 'Neuer Name', 'Termin gespeichert', await J("W_.plan"))
        # Im Leerlauf arbeitet die App nicht
        await J("()=>{view('set')}"); await W(1500); z = await J("async()=>{let n=0;const m=new MutationObserver(L=>{for(const x of L){const q=x.target.nodeType===1?x.target:x.target.parentElement;if(!q||!q.closest('#heuteCard,.panel,#hStat,#sideU'))n++}});m.observe(document.body,{subtree:true,attributes:true,childList:true});await new Promise(r=>setTimeout(r,2500));m.disconnect();return n}"); ok(z < 8, 'Leerlauf ruhig', z)
        ok(not F, 'Fehler in der Konsole', F); await b.close()
    print(N, 'Prüfungen,', X, 'falsch'); sys.exit(1 if X else 0)
asyncio.run(main())
