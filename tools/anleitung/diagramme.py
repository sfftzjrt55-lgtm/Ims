"""Diagramme in Kapitel 5 der Anleitung aus der laufenden App, mit erfundenen Daten: python3 tools/anleitung/diagramme.py <Zielordner> de|en
Braucht für die beiden Excel-Bilder LibreOffice (soffice) und pdftoppm. Gibt am Ende die Zahlen aus, die im Text von anleitung.html stehen."""
import asyncio, http.server, os, subprocess, sys, tempfile, threading
from PIL import Image
from playwright.async_api import async_playwright
O, EN = sys.argv[1], sys.argv[2] == 'en'; W = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); os.makedirs(O, exist_ok=True)
class S(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=W, **k)
    def log_message(s, *a): pass
# 24 Kanäle, 7 Dicken, 3 Durchgänge: Mitte leicht zu dünn, Kanal 19 zu dick, langsame Drift, Kennlinie leicht krumm
DAT = """en=>{let s=20270112;const r=()=>(s=(s*16807)%2147483647)/2147483647,g=()=>{let t=0;for(let i=0;i<12;i++)t+=r();return t-6},M=IMSMess,
 S=[500,1000,2000,3000,4000,5000,6000],bog={500:0,1000:.006,2000:.008,3000:-.002,4000:-.011,5000:-.004,6000:.011},ei=[...Array(24)].map((_,c)=>.014*Math.cos(c/3.6)+.004*g()+(c===18?.079:0)),
 mach=(off,dr,sd,n=24)=>{const R=[['Date','Time','Soll [µm]',...Array.from({length:n},(_,c)=>'Kanal '+(c+1)+' [µm]')]];let i=0;for(let w=0;w<3;w++)for(const q of S){const o=i/20,z=9*60+i*3;R.push(['12.01.2027',String(Math.floor(z/60)).padStart(2,'0')+':'+String(z%60).padStart(2,'0')+':00',String(q),...Array.from({length:n},(_,c)=>(q*(1+(ei[c]+bog[q]+off+dr*(o-.5)+sd*g())/100)).toFixed(3).replace('.',','))]);i++}return R},
 E=(R,o={})=>{const T=M.lese(R),c=M.rate(T);return M.rechne([{id:1,name:'Messung.csv',rows:R,T,c}],{tol:.1,zw:'ibn',von:500,bis:6000,typ:'multi',mv:9,mb:16,...o})},A=E(mach(0,.05,.004)),V=E(mach(-.022,.01,.003)),C=E(mach(.038,.02,.003)),
 L=[{n:'RM01',E:A},{n:'RM02',E:C}],w=600,T=en?['Tolerance','before']:['Toleranz','vorher'],v=M.vergl(A,V),
 P=[['d_dicke',250,M.bild('dicke',A,w,250,en,v),[...M.legende('dicke',A,en),['ok',T[0]],['alt',T[1]]]],['d_kanal',250,M.bild('kanal',A,w,250,en),M.legende('kanal',A,en)],['d_farbe',250,M.bild('farbe',A,w,250,en),M.legende('farbe',A,en)],['d_folge',250,M.bild('folge',A,w,250,en),M.legende('folge',A,en)],['d_linear',250,M.bild('linear',A,w,250,en),M.legende('linear',A,en)],['d_sys',250,M.bildSys(L,w,250,en),L.map((x,i)=>['s'+i,x.n])]];
 window.A_=A;const esc=t=>String(t).replace(/</g,'&lt;');document.documentElement.dataset.theme='light';document.body.className='';
 document.body.innerHTML='<style>body{background:#fff!important;padding:0;margin:0;display:block}.dd{width:700px;background:#fff;padding:14px 0 10px}.dd svg{display:block;width:700px;height:auto}.dd p{margin:6px 10px 0;font-size:16px;color:#3d5467}.dd span{display:inline-block;margin-right:16px}.dd i{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:7px}</style>'+P.map(([n,h,o,l])=>`<div class="dd" id="${n}"><div class="mwp" style="margin:0">${M.svg(o,w,h,n)}</div><p>${l.map(([c,t])=>`<span><i style="background:${c==='au'?'#b9301a':`var(--mw-${c})`}"></i>${esc(t)}</span>`).join('')}</p></div>`).join('');
 return{lin:A.lw.l.nl,nlp:A.lw.l.nlp,k:A.lw.k,aus:A.M.filter(m=>m.aus).map(m=>m.k+' '+m.s),w:A.w.k,mitte:[A.mv,A.mb]}}"""
async def main():
    sv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), S); threading.Thread(target=sv.serve_forever, daemon=True).start(); u = 'http://localhost:%d/' % sv.server_address[1]
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(viewport={'width': 760, 'height': 900}, device_scale_factor=2, locale='en-GB' if EN else 'de-DE'); await c.add_init_script("localStorage.setItem('ims-sprache','%s')" % ('en' if EN else 'de'))
        g = await c.new_page(); await g.goto(u); await g.wait_for_timeout(1500); d = await g.evaluate(DAT, EN); await g.wait_for_timeout(700)
        # Excel: dieselbe Tabelle, die die App ausgibt
        x = await g.evaluate("""async()=>{const B=IMSMess.xl(A_,{kopf:[],sys:'RM01',plan:[],roh:[]}),b=await IMSPlan.mappe(B),y=new Uint8Array(b instanceof Blob?await b.arrayBuffer():b);return[...y]}""")
        for n in ('d_dicke', 'd_kanal', 'd_farbe', 'd_folge', 'd_linear', 'd_sys'):
            f = O + '/' + n + '.png'; await g.locator('#' + n).screenshot(path=f); Image.open(f).convert('RGB').save(f[:-3] + 'webp', quality=86, method=6); os.remove(f)
        await b.close()
    t = tempfile.mkdtemp(); open(t + '/m.xlsx', 'wb').write(bytes(x)); subprocess.run(['soffice', '-env:UserInstallation=file://' + t + '/lo', '--headless', '--convert-to', 'pdf', '--outdir', t, t + '/m.xlsx'], capture_output=True, timeout=120); n = int([l for l in subprocess.run(['pdfinfo', t + '/m.pdf'], capture_output=True, text=True).stdout.splitlines() if l.startswith('Pages')][0].split()[1])
    # Übersicht: Diagramm rechts oben. Letztes Blatt: Diagramm rechts neben der Tabelle
    for q, s, x0 in (('d_ex1', 1, .74), ('d_ex2', n, .5)):
        subprocess.run(['pdftoppm', '-r', '500', '-f', str(s), '-l', str(s), '-singlefile', '-png', t + '/m.pdf', t + '/' + q]); m = Image.open(t + '/' + q + '.png').convert('RGB'); m = m.crop((int(m.width * x0), 0, m.width, m.height)); k = m.convert('L').point(lambda v: 255 if v < 250 else 0).getbbox(); m = m.crop(k); m = m.crop([round(v) for v in ((m.width * .16, 2, m.width - 2, m.height * .797) if q == 'd_ex1' else (m.width * .2, m.height * .045, m.width - 2, m.height * .92))])
        if m.width > 1400: m = m.resize((1400, round(1400 * m.height / m.width)), Image.LANCZOS)
        m.save(O + '/' + q + '.webp', quality=86, method=6); print(q, m.size)
    print(d)
asyncio.run(main())
