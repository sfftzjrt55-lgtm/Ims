# Läuft die App in WebKit, der Browser-Technik von Safari und iPhone? Handygröße und Laptopgröße, erfundene Daten.
# Braucht: apt install webkit2gtk-driver xvfb. Aufruf: python3 tests/browser/safari.py [Ordner für Bilder]
import base64, http.server, json, os, shutil, subprocess, sys, threading, time, urllib.error, urllib.request, glob
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import sicherheit as T
MB = (glob.glob('/usr/lib/*/webkit2gtk-4.*/MiniBrowser') + [''])[0]
if not (shutil.which('WebKitWebDriver') and shutil.which('Xvfb') and MB): print('FALSCH WebKit fehlt: apt install webkit2gtk-driver xvfb'); sys.exit(2)
sv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), T.S); threading.Thread(target=sv.serve_forever, daemon=True).start()
U = 'http://localhost:%d/' % sv.server_address[1]; B = sys.argv[1] if len(sys.argv) > 1 else ''
N = X = 0
def ok(b, t, z=''):
    global N, X; N += 1
    if not b: X += 1; print('FALSCH', t, str(z)[:400])
xv = subprocess.Popen(['Xvfb', ':78', '-screen', '0', '1500x1000x24'], stderr=subprocess.DEVNULL); time.sleep(1.5)
wd = subprocess.Popen(['WebKitWebDriver', '--port=4556'], env={**os.environ, 'DISPLAY': ':78', 'WEBKIT_DISABLE_COMPOSITING_MODE': '1', 'WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS': '1'}, stderr=subprocess.DEVNULL); time.sleep(1.5)
op = urllib.request.build_opener(urllib.request.ProxyHandler({}))
def r(m, p, b=None):
    q = urllib.request.Request('http://127.0.0.1:4556' + p, method=m, data=json.dumps(b if b is not None else {}).encode() if m == 'POST' else None, headers={'Content-Type': 'application/json'})
    try: return json.loads(op.open(q, timeout=90).read())['value']
    except urllib.error.HTTPError as e: raise RuntimeError(e.read().decode()[:500])
S = ''
def J(c, *a): return r('POST', S + '/execute/sync', {'script': c, 'args': list(a)})
def A(c, *a): return r('POST', S + '/execute/async', {'script': 'const cb=arguments[arguments.length-1],a=arguments;(async()=>{' + c + '})().then(x=>cb(x===undefined?1:x),e=>cb("FEHLER "+e))', 'args': list(a)})
def warte(c, s=20):
    for _ in range(int(s * 5)):
        if J('return !!(' + c + ')'): return True
        time.sleep(.2)
    return False
def tipp(x, y):
    r('POST', S + '/actions', {'actions': [{'type': 'pointer', 'id': 'm', 'parameters': {'pointerType': 'mouse'}, 'actions': [{'type': 'pointerMove', 'x': int(x), 'y': int(y)}, {'type': 'pointerDown', 'button': 0}, {'type': 'pointerUp', 'button': 0}]}]}); time.sleep(.4)
def bild(n):
    if B: open(B + '/' + n + '.png', 'wb').write(base64.b64decode(r('GET', S + '/screenshot')))
HOER = "window.FF=[];addEventListener('error',e=>FF.push(e.message));addEventListener('unhandledrejection',e=>FF.push(String(e.reason)))"
def auf(): J(HOER); J("$('pw1').value=arguments[0];$('pw2').value=arguments[0];$('lockBtn').click()", T.PW); return warte("!document.body.classList.contains('locked')")
CSV = lambda k: 'Soll [µm];Ist [µm]\n' + '\n'.join('%d;%s' % (s, str(s + d * k).replace('.', ',')) for s in (500, 1000, 2000, 4000) for d in (.1, .2, .15))
try:
    s = r('POST', '/session', {'capabilities': {'alwaysMatch': {'webkitgtk:browserOptions': {'binary': MB, 'args': ['--automation']}}}}); S = '/session/' + s['sessionId']; print('WebKit', s['capabilities'].get('browserVersion'))
    r('POST', S + '/timeouts', {'script': 60000})
    r('POST', S + '/window/rect', {'x': 0, 'y': 0, 'width': 420, 'height': 900}); r('POST', S + '/url', {'url': U}); time.sleep(2)
    ok(auf(), 'Passwort festlegen und öffnen', J("return $('lockErr').textContent"))
    # Einführung
    J("$('neuA').click()"); ok(warte("$('tour').open"), 'Einführung geht auf')
    for i in range(7):
        time.sleep(.35); k = J("const c=$('toC').getBoundingClientRect();return c.height>120&&c.left>=0&&c.top>=0&&c.right<=innerWidth+1&&c.bottom<=innerHeight+1"); ok(k, 'Einführung Karte %d' % (i + 1)); bild('tour%d' % i); J("$('toW').click()")
    ok(J("return !$('tour').open"), 'Einführung zu')
    ok(A("const [D,W,Z]=a;await putJ('doc:d1',D);await putJ('meta',{...D,set:S.set});await putJ('wsp',W);await putJ('zeit',Z)", T.DOC, T.WSP, T.ZEIT) == 1, 'verschlüsselt speichern')
    for n, w, h in (('Handy', 420, 900), ('Laptop', 1400, 900)):
        r('POST', S + '/window/rect', {'x': 0, 'y': 0, 'width': w, 'height': h}); r('POST', S + '/refresh'); time.sleep(2); ok(auf(), n + ' öffnen nach Neuladen'); time.sleep(1.5)
        ok(J("return S.points.length>3&&trip().docs.length>0"), n + ' gespeicherte Daten sind da')
        for v in ('fill', 'time', 'mw', 'out', 'rk', 'plan', 'akte', 'abl', 'pm', 'zu', 've', 'set', 'list', 'doc', 'anl'):
            J("view(arguments[0]);arguments[0]==='fill'&&setFocus(false)", v); time.sleep(.6)
            ok(J("return document.documentElement.scrollWidth-innerWidth") <= 0, n + ' ' + v + ' zu breit'); ok(J("const e=document.querySelector('.app .view[data-view=\"'+document.body.dataset.view+'\"]');return e.getBoundingClientRect().height>60"), n + ' ' + v + ' leer'); bild(n + '_' + v)
        # i im Knopf: Fenster geht auf, Text ist ganz zu sehen, der Knopf löst nicht aus
        J("view('plan')"); time.sleep(.6); q = J("const e=$('plAdd');e.scrollIntoView({block:'center'});const b=e.getBoundingClientRect();return [b.right-21,b.top+b.height/2]"); tipp(*q)
        ok(J("return $('inf').open&&$('full').hidden&&$('inI').clientHeight>=Math.min($('inI').scrollHeight,300)"), n + ' i im Knopf', J("return [$('inf').open,$('inI').clientHeight,$('inI').scrollHeight]")); bild(n + '_i'); J("IN.zu()")
        for t, c in (('Einsatz', 'PL.form()'), ('Kopfdaten', 'kopfSeite()'), ('Wörter', 'wortDb()'), ('Neues', 'EF.fenster()')):
            J(c); time.sleep(.4); ok(J("return !$('full').hidden&&$('fuIn').clientHeight>200&&$('fuB').getBoundingClientRect().bottom<=innerHeight+1"), n + ' Fenster ' + t); bild(n + '_f_' + t); J('closeFull()')
        ok(J("return FF.length") == 0, n + ' Fehler', J("return FF"))
    # Messdateien laden, rechnen, Dateien erstellen
    J("view('mw')"); time.sleep(.5)
    ok(A("const d=new DataTransfer();a[0].forEach((t,i)=>d.items.add(new File([t],'Kanal_K'+(i+1)+'.csv',{type:'text/csv'})));const f=$('mwU');f.files=d.files;f.dispatchEvent(new Event('change',{bubbles:true}));for(let i=0;i<60;i++){await new Promise(r=>setTimeout(r,150));if(document.querySelector('[data-m=xl]'))return 1}return 0", [CSV(1), CSV(2), CSV(1.5)]) == 1, 'Messdateien laden und auswerten')
    J("document.querySelector('[data-mt=erg]').click()"); time.sleep(.5); bild('Messwerte'); ok('36' in J("return $('mwE').innerText"), 'Zahl der Messungen', J("return $('mwE').innerText.slice(0,200)"))
    z = A("window.DL=[];const o=URL.createObjectURL;URL.createObjectURL=b=>{DL.push([b.type,b.size]);return o.call(URL,b)};document.querySelector('[data-m=xl]').click();for(let i=0;i<120;i++){await new Promise(r=>setTimeout(r,150));if(DL.length)break}URL.createObjectURL=o;return DL"); ok(isinstance(z, list) and z and z[0][1] > 5000, 'Excel erstellen', z)
    ok(J("return FF.length") == 0, 'Fehler zum Schluss', J("return FF"))
except Exception as e: ok(False, 'Abbruch', e)
finally:
    try: r('DELETE', S)
    except Exception: pass
    wd.kill(); xv.kill()
print(N, 'Prüfungen,', X, 'falsch'); sys.exit(1 if X else 0)
