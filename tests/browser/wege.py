"""Ganze Wege nur über echte Knöpfe und echte Dateien, ohne innere Werte vorzugeben. Aufruf: python3 tests/browser/wege.py. Alle Daten sind erfunden."""
import asyncio, sys, os, http.server, threading, random, io, zipfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sicherheit as T
from playwright.async_api import async_playwright
N = X = 0
def ok(b, t, z=''):
    global N, X
    N += 1
    if not b: X += 1; print('FALSCH', t, str(z)[:400])
KOPF = 'Nom. Thick. [mm];MN;MM [mV];LW [µm];LS [µm];LK [µm];Abs. Dev. [µm];Rel. Dev. [%];Std. Dev. [µm];Max-Min. Dev. [%];Date;Time;C-Frame;Meas. Head;Meas. Channel;Int.Time [ms];Cycles;Meas. Range;Meas. Ranges;Corr. Factor;Scaling Factor;BS Total;BS Customer;CZ1;CS'
de = lambda x, n: f'{x:.{n}f}'.replace('.', ',')
def ims(kanal, S=(500, 1000, 1500, 2250, 3000), w=2, fehler=0.0, seed=1, std=.1, weg=None, start=0, tag='12.01.2027'):
    """Datei im Aufbau des Messsystems. fehler in %, weg: Funktion (Nummer, Anzahl, Soll) -> zusätzliche Abweichung in %"""
    random.seed(seed * 100 + kanal); L = [KOPF]; R = [s for _ in range(w) for s in S]
    for i, s in enumerate(R):
        v = s * (1 + (fehler + random.gauss(0, .008) + (weg(i, len(R), s) if weg else 0)) / 100); m = start + i * 2
        L.append(';'.join([de(s / 1000, 4), '10', '500', de(v, 2), de(v, 3), de(v, 2), de(v - s, 2), de((v - s) / s * 100, 3), de(std, 2), '0,01', tag, '%02d:%02d:00' % (9 + m // 60, m % 60), '1', '1', str(kanal - 1), '1000', '10', '1', '1', '1', '1', '1', '1,0123', '0', '0']))
    return '\r\n'.join(L) + '\r\n'
F = lambda n, t: {'name': n, 'mimeType': 'text/csv', 'buffer': t if isinstance(t, bytes) else t.encode('utf-8')}
ORDNER = """async L=>{const r=await navigator.storage.getDirectory(),q=await r.getDirectoryHandle('Q'+Date.now(),{create:true});
for(const [p,t] of L){const s=p.split('/');let d=q;for(const n of s.slice(0,-1))d=await d.getDirectoryHandle(n,{create:true});const w=await (await d.getFileHandle(s.at(-1),{create:true})).createWritable();await w.write(t);await w.close()}
FileSystemDirectoryHandle.prototype.queryPermission=async()=>'granted';FileSystemDirectoryHandle.prototype.requestPermission=async()=>'granted';window.showDirectoryPicker=async()=>q}"""
async def main():
    sv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), T.S); threading.Thread(target=sv.serve_forever, daemon=True).start(); U = 'http://localhost:%d/' % sv.server_address[1]
    async with async_playwright() as p:
        b = await p.chromium.launch()
        async def neu(handy):
            c = await b.new_context(viewport={'width': 393, 'height': 852} if handy else {'width': 1440, 'height': 900}, is_mobile=handy, has_touch=handy, locale='de-DE', timezone_id='Europe/Berlin')
            await c.add_init_script("localStorage.getItem('ims-sprache')||localStorage.setItem('ims-sprache','de')")
            g = await c.new_page(); g.L = []; g.on('pageerror', lambda e: g.L.append(str(e)[:300]))
            await g.goto(U); await g.wait_for_timeout(900); await g.fill('#pw1', T.PW); await g.fill('#pw2', T.PW); await g.click('#lockBtn'); await g.wait_for_selector('body:not(.locked)', state='attached'); await g.wait_for_timeout(900)
            await g.evaluate("async([D,W,Z])=>{await putJ('doc:d1',D);await putJ('meta',{...D,set:S.set});await putJ('wsp',{...W,neuV:'99'});await putJ('zeit',Z)}", [T.DOC, T.WSP, T.ZEIT]); await g.reload(); await g.wait_for_timeout(900)
            await g.fill('#pw1', T.PW); await g.click('#lockBtn'); await g.wait_for_timeout(1600); return g
        for handy in (True, False):
            g = await neu(handy); J = g.evaluate; W = g.wait_for_timeout; wo = 'Handy: ' if handy else 'Laptop: '
            async def tab(t): await J("view('mw')"); await g.wait_for_selector('[data-mt=' + t + ']'); await W(300); await J("t=>document.querySelector('[data-mt='+t+']').click()", t); await W(500)
            async def leer(): await J("()=>{for(const p of S.points)if(A(p.id).files)A(p.id).files=A(p.id).files.filter(f=>f.kind!=='data');delete S.mw;altD=null;saveMeta();renderAll()}"); await J("putJ('al:'+S.did,null)"); await tab('dat')
            async def lade(*fs): await g.set_input_files('#mwU', list(fs)); await W(1500)
            text = lambda s: J("s=>document.querySelector(s)?.innerText||''", s)
            # ---------- Einheit fehlt ----------
            for name, f, soll in (('µm ohne Einheit', 1, '500'), ('mm ohne Einheit', 1000, '500')):
                await leer(); await lade(F('t.csv', 'Soll;K1;K2\r\n' + ''.join(';'.join(de(x / f, 4) for x in (s, s * 1.0002, s * .9998)) + '\r\n' for s in (500, 1000, 3000) for _ in (1, 2)))); await tab('erg')
                t = await text('#mwE'); ok('von 500 bis 3000 µm' in t, wo + name, t[:200]); ok('Einheit steht nicht in der Datei' in t, wo + name + ': Hinweis', t[:300])
            # ---------- Letztes Mal und heute: alle Kanäle auf einmal, gleiche Rechnung wie „Messwerte“ ----------
            await leer(); await lade(*[F('Heute_K%d.csv' % k, ims(k, fehler=.16 if k == 3 else 0, seed=2)) for k in (1, 2, 3)]); await tab('erg'); e = await text('#mwE'); ok('außerhalb der Toleranz' in e, wo + 'Kanal 3 außerhalb', e[:100])
            await J("()=>{view('fill');setFocus(false)}"); await W(300); await J("document.querySelector('[data-alt]').click()"); await W(700)
            await g.set_input_files('#full input[data-f=alt]', [F('Alt_K%d.csv' % k, ims(k, seed=3)) for k in (1, 2, 3)]); await W(1500); t = await text('#alV')
            ok('Kanal 3' in t.split('Beim letzten Mal')[0] and '+0,1' in t, wo + 'Vergleich nennt Kanal 3', t[:500]); ok('Neu außerhalb der Toleranz: Kanal 3' in t, wo + 'neu außerhalb', t[:900]); ok('Alle neuen Messungen liegen innerhalb' not in t, wo + 'kein falsches „innerhalb“', t[-400:])
            await g.locator('[data-hand="1"]').click(); await W(400); ok(await g.locator('#alV select').count() >= 4, wo + 'Spalten von Hand wählbar'); await g.locator('[data-hand="0"]').click(); await W(400); ok(await g.locator('#alV select').count() == 0, wo + 'zurück zu automatisch')
            await J("closeFull()"); await W(300)
            # ---------- Sicherheit der Aussage: nur mit Wiederholung ----------
            for w, soll in ((1, False), (3, True)):
                await leer(); await J("()=>{S.mw=S.mw||{};S.mw.bl=.01;saveMeta()}"); await lade(F('M_K1.csv', ims(1, w=w, std=0))); await tab('erg'); t = await text('#mwE'); a = await J("MW.kurz?1:1")
                ok(('sicher in der Toleranz' in t) == soll, wo + 'Aussage zur Sicherheit bei %d Messung(en)' % w, t[:900])
            # ---------- Bogen bei nur einem Durchgang: nicht als Kennlinie behaupten ----------
            await leer(); await lade(F('M_K1.csv', ims(1, S=(500, 850, 1250, 1700, 2250, 3000, 3750, 4500), w=1, weg=lambda i, n, s: .3 * i / (n - 1)))); await tab('erg'); t = await text('#mwE') + await text('#mwA')
            ok('Kennlinie ist gekrümmt' not in t, wo + 'Drift nicht als Kennlinie', t[:600])
            ok('Drift-Test starten' in t, wo + 'Drift-Test wird angeboten', t[:500])
            await g.locator('#mwE [data-df]').first.click(); await W(500)
            await g.set_input_files('#dfF', [F('R_K1.csv', ims(1, S=(4500, 3750, 3000, 2250, 1700, 1250, 850, 500), w=1, start=16, weg=lambda i, n, s: .3 * (n + i) / (n - 1)))]); await W(1500); t = await text('#dfE')
            ok('Es ist Drift' in t and '+0,6' in t, wo + 'Drift-Test nennt Drift', t[:300]); await J("closeFull()"); await W(400)
            ok('von 500 bis 4500' in await text('#mwE'), wo + 'Rückweg zählt nicht zum Ergebnis'); ok('Drift-Test ansehen' in await text('#mwE'), wo + 'Ergebnis bleibt abrufbar')
            await J("document.querySelector('[data-m=txt]').click()"); await W(900); ok('Soll das mit in den Bericht' in await text('#dlg'), wo + 'Frage vor dem Bericht'); await J("()=>[...document.querySelectorAll('#dlgIn button')].find(b=>/Ja, mit/.test(b.innerText))?.click()"); await W(700)
            ok(await J("S.points.some(p=>(A(p.id).text||'').includes('Drift-Test: die Anzeige wandert'))"), wo + 'Drift-Test im Bericht')
            # Gesunde Messung: kein Zusatztest
            await leer(); await lade(F('M_K1.csv', ims(1, w=1, seed=4))); await tab('erg'); ok('Drift-Test' not in await text('#mwE'), wo + 'Drift-Test nur bei Anlass')
            # ---------- ZIP mit allen Kanälen und UTF-16 ----------
            z = io.BytesIO(); q = zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED); [q.writestr('Ordner/M_K%d.csv' % k, ims(k)) for k in (1, 2, 3)]; q.writestr('Ordner/Lies mich.pdf', 'x'); q.close()
            await leer(); await lade(F('alles.zip', z.getvalue())); await tab('erg'); t = await text('#mwE'); ok('3 Kanäle, 5 Dicken' in t, wo + 'ZIP', t[:200])
            await leer(); await lade(F('Unicode_K1.csv', ims(1, seed=6).encode('utf-16'))); await tab('erg'); t = await text('#mwE'); ok('5 Dicken von 500 bis 3000' in t, wo + 'UTF-16', t[:200])
            await leer(); await lade(F('nichts.zip', zipfile_leer())); ok('keine passende Datei' in await text('#mwUm') + await text('#mwQ'), wo + 'ZIP ohne Messdateien', (await text('#mwQ'))[:300])
            # ---------- Drei Dicken, unklare Ursache: zwei weitere vorschlagen ----------
            await leer(); await lade(F('M_K1.csv', ims(1, S=(500, 1500, 3000), w=3, weg=lambda i, n, s: .25 if s == 1500 else 0))); await tab('erg'); ok('weiteren Dicken wird die Ursache klarer' in await text('#mwE'), wo + 'zwei weitere Dicken', (await text('#mwE'))[:600])
            # ---------- Notiz mit Uhrzeit, Entwurf, Checkliste nach Baugruppen, Ansprechpartner ----------
            await leer(); await J("()=>{if(!S.points.some(istAr))S.points.push({id:'wa',label:'Durchgeführte Arbeiten',hint:'',lay:'s',chap:'Arbeiten',ctx:'',type:'text'});for(const [i,l,r] of [['x1','Kühlung',['Filter','Pumpe','Schlauch']],['x2','Bügel',['Räder','Kette']]])S.points.push({id:i,label:l,rows:r,lay:'m',type:'check',opts:['i.O.','nicht i.O.','behoben','nicht bearbeitet','nicht vorhanden'],heads:[],cols:['i.O.','nicht i.O.','behoben','nicht bearbeitet','nicht vorhanden'],chap:'Prüfen',ctx:'',hint:''});view('fill');setFocus(false);renderAll()}"); await W(500)
            await g.click('#noK'); await W(300); await g.fill('#noT', 'filter getauscht'); await g.click('#noS'); await g.fill('#noT', 'Kanal 3 abgeglichen'); await g.click('#noS'); await W(200); ok(await g.locator('#noL .noz').count() == 2, wo + 'zwei Notizen')
            await g.locator('[data-nox]').first.click(); await W(200); ok(await g.locator('#noL .noz').count() == 1, wo + 'Notiz entfernt'); await g.locator('#wegP button').last.click(); await W(300); ok(await J("ntL().length") == 2, wo + 'Notiz zurück'); await J("closeFull()"); await W(200)
            ok('2 Notizen heute' in await text('#noK'), wo + 'Zähler', await text('#noK'))
            await J("()=>{setFocus(true);go(S.points.findIndex(p=>p.id==='x1'))}"); await W(500); await g.locator('#mxBox [data-abw]').first.click(); await W(400); ok(await g.locator('.abw').count() == 2, wo + 'zwei Baugruppen')
            await g.locator('[data-abp=x1][data-abr="1"]').click(); await W(100); await g.locator('[data-abp=x2][data-abr="1"]').click(); await W(100); await g.locator('[data-abp=x2][data-abr="1"]').click(); await W(100); ok('1 auffällig, 2 i.O.' in await text('[data-abf=x1]'), wo + 'Zahl der Abweichungen', await text('[data-abf=x1]'))
            ok(await J("vals(S.points.find(p=>p.id==='x1')).every(x=>x==null)"), wo + 'vor dem Bestätigen ist nichts gesetzt')
            await g.locator('[data-abf=x1]').click(); await W(200); await g.locator('[data-abf=x2]').click(); await W(300); ok(await J("JSON.stringify([vals(S.points.find(p=>p.id==='x1')),vals(S.points.find(p=>p.id==='x2'))])") == '[[0,1,0],[0,4]]', wo + 'Werte gesetzt', await J("JSON.stringify([A('x1').vals,A('x2').vals])"))
            await g.click('#abwB'); await W(500); ok(await J("cur().id") == 'x1' and await g.locator('#nioT').count() == 1, wo + 'springt zum Mangel'); await g.fill('#nioT', 'Pumpe undicht, Dichtung ersetzt'); await g.locator('#mxBox [data-r="1"] [data-k="2"]').click(); await W(300)
            await J("go(S.points.findIndex(istAr))"); await W(400); await g.locator('#noB button').click(); await W(600); t = '\n'.join([await x.input_value() for x in await g.locator('.noe textarea').all()])
            ok('Filter getauscht.' in t and 'Kühlung, Pumpe: Pumpe undicht, Dichtung ersetzt. Behoben.' in t, wo + 'Entwurf', t); await g.locator('[data-ni="1"]').click(); await g.locator('#fuB .pri').click(); await W(400); t = await J("getAns(cur())"); ok('Filter getauscht.' in t and 'Kanal 3 abgeglichen' not in t, wo + 'nur Bestätigtes im Bericht', t)
            ok(await J("()=>{const a=akCur();if(!a)return true;S.points.push({id:'kt',label:'Ansprechpartner',hint:'',lay:'s',chap:'Kopf',ctx:'',type:'text'});a.kp={kontakt:'Frau Muster',tel:'',mobil:'',email:''};go(S.points.length-1);return document.querySelector('#noB').innerText.includes('Frau Muster')&&!getAns(cur())}"), wo + 'Ansprechpartner nur als Vorschlag')
            await J("()=>{S.points=S.points.filter(p=>!['x1','x2','wa','kt'].includes(p.id));for(const i of['x1','x2','wa','kt'])delete S.ans[i];trip().nt=[];S.idx=0;saveMeta();renderAll()}"); await W(300)
            # ---------- Planung: Termine aus Dokument, von Hand, Kalenderdatei ----------
            pl = "PL.liste().filter(p=>/^(Musterwerk|Demo)/.test(p.n)).map(p=>[p.v,p.b,p.n,p.o,p.anl,p.art].join('|')).join(' / ')"
            await J("()=>{W_.planAlt=W_.plan||[];W_.plan=[];view('plan')}"); await W(500)
            await g.set_input_files('#plDok', [F('Plan.csv', 'Kunde;Ort;Von;Bis;Anlage;Art\r\nMusterwerk GmbH;Duisburg;18.01.2099;22.01.2099;4711;Wartung\r\nDemo AG;Ulm;02.02.2020;03.02.2020;;Service\r\n')]); await W(900)
            ok(await g.locator('#teL li').count() == 2 and '1 Termin übernehmen' in await text('#fuB'), wo + 'Termine aus CSV, Vergangenes nicht angehakt', await text('#full')); await g.locator('#fuB .pri').click(); await W(500)
            ok(await J(pl) == '2099-01-18|2099-01-22|Musterwerk GmbH|Duisburg|4711|Wartung', wo + 'Termin im Plan', await J(pl))
            ics = 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20990125\r\nDTEND;VALUE=DATE:20990130\r\nSUMMARY:Wartung Musterwerk GmbH\r\nEND:VEVENT\r\nEND:VCALENDAR'
            await g.set_input_files('#plDok', [F('Verschoben.ics', ics)]); await W(900); ok('Ersetzt 18.01.2099' in await text('#teL'), wo + 'Verschiebung erkannt', await text('#teL')); await g.locator('#fuB .pri').click(); await W(500); ok(await J(pl) == '2099-01-25|2099-01-29|Musterwerk GmbH|Duisburg|4711|Wartung', wo + 'verschoben statt doppelt', await J(pl))
            await g.locator('#wegP button').last.click(); await W(300); ok('2099-01-18' in await J(pl), wo + 'rückgängig'); await g.set_input_files('#plDok', [F('Leer.txt', 'Rechnung vom 10.12.2026')]); await W(700); ok('kein Termin' in await text('#plH'), wo + 'Meldung ohne Termin', await text('#plH'))
            async with g.expect_download() as dl: await g.click('#plCal')
            d = open(await (await dl.value).path(), encoding='utf-8').read(); ok('DTSTART;VALUE=DATE:20990118' in d and 'DTEND;VALUE=DATE:20990123' in d and 'Musterwerk' in d, wo + 'Kalenderdatei', d)
            await g.click('#plAdd'); await W(400); await g.fill('#pfN', 'Demo AG'); await g.locator('#fuB .pri').click(); await W(400); ok('Demo AG' in await J(pl) and await g.locator('#plB:not([hidden])').count() == 1, wo + 'von Hand eintragen, Karte erscheint', await J(pl))
            await J("()=>{W_.plan=W_.planAlt;delete W_.planAlt;saveW();view('fill');setFocus(false);renderAll()}"); await W(300)
            # ---------- Ein Ladefeld für alles ----------
            await leer(); await J("()=>{view('fill');setFocus(false)}"); await W(400); q0 = await J("ZT.roh().list.length")
            await g.set_input_files('#allF', [F('M_K%d.csv' % k, ims(k)) for k in (1, 2, 3)]); await W(2000); ok(await J("$('dlg').hidden") and '3 Kanäle' in await text('#mwE'), wo + 'Messdateien gehen ohne Rückfrage zur Auswertung', (await text('#mwE'))[:200])
            await leer(); await J("()=>{view('fill');setFocus(false)}"); await W(400)
            z = io.BytesIO(); q = zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED); [q.writestr('M_K%d.csv' % k, ims(k)) for k in (1, 2)]; q.writestr('Bleche.csv', 'Nummer;Dicke [µm]\r\n' + ''.join('DS-%d;%d,5\r\n' % (100 + i, 100 * i) for i in range(1, 9))); q.writestr('Lies mich.xyz', 'x'); q.close()
            await g.set_input_files('#allF', [F('alles.zip', z.getvalue())]); await W(1500); t = await text('#dlgIn'); ok('Das habe ich erkannt' in t and 'und 1 Datei mehr' in t and '8 Bleche' in t and 'Lies mich.xyz' in t, wo + 'Liste nennt alles', t)
            await g.locator('#dlgIn .pri').click(); await W(2500); ok('2 Kanäle' in await text('#mwE') and await J("W_.bleche.some(b=>b.p.length===8)"), wo + 'ZIP verteilt', (await text('#mwE'))[:200])
            await J("()=>{view('fill');setFocus(false)}"); await W(300); await g.set_input_files('#allF', [F('x.xyz', 'x')]); await W(900); ok('Damit kann die App nichts anfangen' in await J("$('zMsg').textContent"), wo + 'Unbekanntes wird genannt')
            # ---------- Ordner-Assistent, nur am Laptop ----------
            if not handy:
                await J("()=>{view('fill');setFocus(false)}"); D = 'Kunden/Anlage 4711/'
                await J(ORDNER, [[D + '2026/Bericht.docx', 'x'], ['Kunden/Anlage 4711 alt/falsch.pdf', 'x'], ['Kunden/Anlage 88/falsch.pdf', 'x']] + [[D + '2026/Messung_K%d.csv' % k, ims(k)] for k in (1, 2, 3)])
                await J("()=>{view('set');document.querySelectorAll('details').forEach(d=>d.open=true)}"); await W(400)
                await ASSI(g, ok)
            ok(not g.L, wo + 'Fehler in der Konsole', g.L); await g.close()
        await b.close()
    print(N, 'Prüfungen,', X, 'falsch'); sys.exit(1 if X else 0)
def zipfile_leer():
    z = io.BytesIO(); q = zipfile.ZipFile(z, 'w'); q.writestr('a.pdf', 'x'); q.close(); return z.getvalue()
async def ASSI(g, ok):
    J = g.evaluate; W = g.wait_for_timeout; text = lambda: J("document.getElementById('holBox').innerText")
    await g.locator('#holBox [data-q]').first.click(); await W(500); ok(await J("$('holAnl').value") != '', 'Nummer aus dem Auftrag vorbelegt')
    await g.fill('#holPrj', ''); await g.fill('#holAnl', '4711'); await g.click('#holGo'); await W(1200); t = await text(); ok('Bericht.docx' in t and 'Vorschlag' in t, 'Assistent findet über die Knöpfe', t[-500:]); ok('Anlage 4711' in t.split('Neu suchen')[1].split('2026')[0] and 'falsch' not in t, 'genauer Ordner zuerst', t[-500:])
    ok('4 Dateien auswerten' in t, 'Vorschlag: Bericht und alle Kanäle', t[-200:])
    await g.locator('#holBox li', has_text='Bericht.docx').locator('input').uncheck(); ok('3 Dateien auswerten' in await text(), 'Auswahl änderbar')
    await g.click('#holTake'); await W(1800); n = await J("altD.mess.map(m=>m.name)"); ok(n == ['Alte Messwerte Kanal %d' % k for k in (1, 2, 3)], 'Assistent übernimmt alle Kanäle', [n, await text()]); ok('3 Kanäle' in await J("document.querySelector('#alV').innerText"), 'Vergleich mit allen Kanälen'); await J("closeFull()"); await W(300)
    await g.fill('#holAnl', '99999'); await g.click('#holGo'); await W(900); ok('Kein Ordner mit der Nummer 99999' in await text(), 'nichts gefunden wird gesagt', await text())
if __name__ == '__main__': asyncio.run(main())
