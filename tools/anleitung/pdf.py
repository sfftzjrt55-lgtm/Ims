"""Anleitung.pdf aus anleitung.html bauen, eine Seite je Abschnitt: python3 tools/anleitung/pdf.py de|en  (danach tools/build-sri.py)"""
import asyncio, http.server, io, os, re, sys, threading
from PIL import Image
from playwright.async_api import async_playwright
W = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); L = sys.argv[1]; EN = L == 'en'; D = os.path.join(W, 'anleitung', 'en' if EN else '')
V = re.search(r"VERSION = '([\d.]+)'", open(os.path.join(W, 'tools', 'build-sri.py')).read())[1]
t = re.sub(r'<nav class="an".*?</nav>', '', open(os.path.join(D, 'anleitung.html'), encoding='utf-8').read(), flags=re.S).replace(' loading="lazy"', '')
B = ['strang', 'giessen', 'walzen']; n = [0]
def kap(m):
    n[0] += 1; rest = t[m.end():]; ende = rest.find('<header'); T = re.findall(r'class="ah">(.*?)</h3>', rest[:ende] if ende > 0 else rest)[:7]
    return f'<section class="s kap"><div class="l"><i></i><small>{m[1]}</small><h1>{m[2]}</h1><p>{m[3]}</p><ul>{"".join(f"<li>{x}</li>" for x in T)}</ul></div><div class="r" style="background-image:url(bilder/{B[n[0] % 3]}.jpg)"></div></section>'
h = re.sub(r'<header class="ak"[^>]*><small>(.*?)</small><h2>(.*?)</h2><p>(.*?)</p></header>', kap, t, flags=re.S)
h = re.sub(r'<article class="card as([^"]*)" id="([^"]+)">(.*?)</article>', lambda m: f'<section class="s{m[1]}" id="{m[2]}"><div class="i">{m[3]}</div><footer>Service Tool {V}<b></b></footer></section>', h, flags=re.S).replace('<button', '<span').replace('</button>', '</span>')
C = """@font-face{font-family:B;font-weight:400;src:url(schrift/barlow-400.woff2)}@font-face{font-family:B;font-weight:600;src:url(schrift/barlow-600.woff2)}@font-face{font-family:B;font-weight:700;src:url(schrift/barlow-700.woff2)}
@page{size:1440px 810px;margin:0}*{box-sizing:border-box;margin:0;padding:0}body{font:400 20px/1.4 B;color:#0c2233;font-variant-numeric:tabular-nums}body{counter-reset:s}
.s{counter-increment:s;width:1440px;height:810px;overflow:hidden;position:relative;break-after:page;background:#f2f6fa;padding:64px 96px 60px}footer{position:absolute;left:96px;right:96px;bottom:26px;font-size:15px;color:#536a7d}footer b{float:right;font-weight:400}footer b::after{content:counter(s)}
.i{height:100%;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:56px;align-items:start}.af{height:100%}.at{font-size:var(--z,20px)}.at>small{color:#00599a;font-weight:600;font-size:17px}.ah{font-size:36px;line-height:1.15;margin:4px 0 24px}.at h3:not(.ah){font-size:1.05em;margin:.5em 0 .15em}.at p{margin:0 0 .5em}
.st{display:flex;gap:16px;margin:0 0 .7em}.st p{margin:0}.st .n{flex:none;width:36px;height:36px;border-radius:50%;background:#b8142a;color:#fff;font:700 18px/36px B;text-align:center}.st .t{padding-top:3px}
.dann{background:#dde8f2;border-left:5px solid #f39200;padding:.7em 1em;margin:.8em 0 0}.dann h3{margin:0 0 .15em!important}.dann p{margin:0!important}
.af{display:flex;gap:20px;align-items:center}.ab{display:block}.ab img{display:block}.ab.h{border:9px solid #0a1a26;border-radius:36px;overflow:hidden}.ab.h img{height:610px;width:305px}.ab.q img{width:320px;height:320px;border:24px solid #fff}
.af:has(.l){flex-direction:column;justify-content:center}.ab.l{border:8px solid #0a1a26;border-radius:14px;overflow:hidden}.ab.l img{width:510px;height:auto}
.ohne .i,.dia .i{display:block}.karten{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-bottom:18px}.karte{background:#fff;border-top:5px solid #00599a;padding:16px 20px}.karte .z{font-size:30px;font-weight:700;color:#00599a}.karte h3{margin:0 0 4px!important}.karte .k{color:#3d5467;margin:0}
table{width:100%;border-collapse:collapse;margin-bottom:.8em}th,td{text-align:left;vertical-align:top;padding:.5em .8em .5em 0;border-bottom:1px solid #c6d3de}th{color:#536a7d;font-size:.85em}
.ap3{display:grid;grid-template-columns:repeat(3,1fr);gap:28px}.ap .ab{border-radius:12px;overflow:hidden;height:270px;width:100%;border:1px solid #c6d3de;margin-bottom:14px}.ap .ab img{width:100%;height:100%;object-fit:cover;object-position:top}
.dia .i{display:grid;grid-template-columns:1.55fr 1fr;gap:0 44px;grid-template-rows:auto auto 1fr}.dia .at{display:contents}.dia .at>small,.dia .ah{grid-column:1/-1}.dia .ah{margin-bottom:18px}.dia .af{grid-area:3/1;flex-direction:column;align-items:stretch;justify-content:flex-start;order:0}.dia .ab.d{background:#fff;padding:10px;border-radius:12px}.dia .ab.d img{width:100%;height:auto}.dia .lese{grid-area:3/1;align-self:end;background:#dde8f2;border-left:5px solid #f39200;padding:12px 18px;font-size:18px}.dia .worte{grid-area:3/2;font-size:18px}.wk{color:#536a7d}.wort{border-top:1px solid #c6d3de;padding:10px 0}.wort h3{margin:0!important}
#a-spick .at>div:not(.dann){display:grid;grid-template-columns:1fr 1fr;gap:0 48px}
.kap{padding:0;display:grid;grid-template-columns:56% 44%;background:#03233d;color:#fff}.kap .l{padding:0 96px;align-self:center}.kap i{display:block;width:120px;height:6px;background:#f39200;margin-bottom:26px}.kap small{color:#8fd0ff;font-size:20px;font-weight:600}.kap h1{font-size:64px;line-height:1.1;margin:8px 0 16px}.kap p{color:#c9dcea;font-size:22px;margin-bottom:28px}.kap li{list-style:none;border-top:1px solid #2a5679;padding:9px 0;font-size:19px}.kap .r{background-size:cover;background-position:50%}"""
T = ('The app step by step: set up, clock, measure, complete', 'App version ') if EN else ('Die App Schritt für Schritt: einrichten, stempeln, messen, abschließen', 'App-Version ')
H = f'<!doctype html><html lang="{L}"><base href="/"><title>Service Tool, {"Guide" if EN else "Anleitung"}</title><style>{C}</style><body><section class="s kap"><div class="l"><i></i><h1>Service Tool</h1><p>{T[0]}</p><small>{T[1]}{V}</small></div><div class="r" style="background-image:url(bilder/giessen.jpg)"></div></section>{h}</body></html>'
class S(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=W, **k)
    def log_message(s, *a): pass
    def do_GET(s):
        if s.path.endswith('.webp'):
            # JPEG übernimmt der PDF-Druck unverändert, WebP würde er riesig auspacken
            o = io.BytesIO(); Image.open(os.path.join(W, s.path.lstrip('/'))).convert('RGB').save(o, 'JPEG', quality=80, optimize=True); b, k = o.getvalue(), 'image/jpeg'
        elif s.path == '/pdf': b, k = H.encode(), 'text/html; charset=utf-8'
        else: return super().do_GET()
        s.send_response(200); s.send_header('Content-Type', k); s.send_header('Content-Length', str(len(b))); s.end_headers(); s.wfile.write(b)
async def main():
    sv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), S); threading.Thread(target=sv.serve_forever, daemon=True).start()
    async with async_playwright() as p:
        b = await p.chromium.launch(); g = await b.new_page(viewport={'width': 1440, 'height': 810}); await g.goto('http://localhost:%d/pdf' % sv.server_address[1]); await g.wait_for_load_state('networkidle')
        # Passt ein Text nicht, wird er in kleinen Stufen kleiner, nie unter 15
        print(await g.evaluate("""()=>{const o=[];for(const s of document.querySelectorAll('.s:not(.kap)')){const a=s.querySelector('.at'),i=s.querySelector('.i');if(s.classList.contains('dia')){if(i.scrollHeight>i.clientHeight+2)o.push([s.id,i.scrollHeight-i.clientHeight]);continue}let z=20;while(z>15&&(a.scrollHeight>i.clientHeight||a.getBoundingClientRect().height>i.clientHeight)){z-=.5;a.style.setProperty('--z',z+'px')}if(a.getBoundingClientRect().height>i.clientHeight+2)o.push([s.id,'zu lang'])}return JSON.stringify(o)}"""))
        await g.pdf(path=os.path.join(D, 'Anleitung.pdf'), width='1440px', height='810px', print_background=True, prefer_css_page_size=True, tagged=True, outline=False); await b.close()
asyncio.run(main())
