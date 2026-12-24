"""Browser-Test: Angriff auf jedes feste Feld und jede Zahl einzeln (Art, Status, Kennungen). Ergänzt sicherheit.py. Aufruf: python3 tests/browser/felder.py"""
import asyncio,sys,os,http.server,threading,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import sicherheit as T
from playwright.async_api import async_playwright
G='"\'><x-y></x-y><img src=x onerror="window.PWN=1">'
def pfade(o,p=()):
    if isinstance(o,dict):
        for k,v in o.items():yield from pfade(v,p+(k,))
    elif isinstance(o,list):
        for i,v in enumerate(o):yield from pfade(v,p+(i,))
    elif not isinstance(o,bool) and o is not None:yield p
async def main():
    sv=http.server.ThreadingHTTPServer(('127.0.0.1',0),T.S);threading.Thread(target=sv.serve_forever,daemon=True).start();U='http://localhost:%d/'%sv.server_address[1]
    P=[(n,p) for n,o in(('D',T.DOC),('W',T.WSP),('Z',T.ZEIT)) for p in pfade(o)];P=[(n,p) for n,p in P if p[-1] in T.FEST or not isinstance(__import__('functools').reduce(lambda a,k:a[k],p,{'D':T.DOC,'W':T.WSP,'Z':T.ZEIT}[n]),str)]
    print(len(P),'feste Felder und Zahlen')
    async with async_playwright() as p:
        b=await p.chromium.launch();c=await b.new_context(viewport={'width':393,'height':852},is_mobile=True,has_touch=True,locale='de-DE',timezone_id='Europe/Berlin',service_workers='block')
        await c.add_init_script("localStorage.setItem('ims-sprache','de')");g=await c.new_page();J=g.evaluate
        await g.goto(U);await g.wait_for_timeout(1200);await g.fill('#pw1',T.PW);await g.fill('#pw2',T.PW);await g.click('#lockBtn');await g.wait_for_selector('body:not(.locked)',state='attached');await g.wait_for_timeout(1500)
        r=await J("""async([D,W,Z,P,G])=>{
          const V=[...new Set([...document.querySelectorAll('.view[data-view]')].map(x=>x.dataset.view))],hit=[],abw=[];let n=0;const kl=o=>JSON.parse(JSON.stringify(o));
          for(const[w,p]of P){const X={D:kl(D),W:kl(W),Z:kl(Z)};let o=X[w];for(const k of p.slice(0,-1))o=o[k];o[p.at(-1)]=(typeof o[p.at(-1)]==='string'?o[p.at(-1)]:'')+G;n++;
            const a0=IMSWache.abwehr();
            try{await putJ('zeit',X.Z);await putJ('wsp',X.W);await putJ('doc:d1',X.D);S={...fresh(),...X.D,set:S.set};W_=X.W;try{await ZT.unlock()}catch(e){}}catch(e){}
            for(const v of V){try{document.body.dataset.view='';view(v)}catch(e){}try{renderAll()}catch(e){}for(const f of['renderArchiv','renderAbl','renderVor','renderNx','renderSend','renderFr'])try{globalThis[f]?.();eval(f+'()')}catch(e){}
              if(document.querySelector('x-y')){hit.push(w+'.'+p.join('.')+' @'+v+' <'+document.querySelector('x-y').parentElement.outerHTML.slice(0,90));document.querySelectorAll('x-y').forEach(x=>x.remove());break}}
            if(IMSWache.abwehr()!==a0)abw.push(w+'.'+p.join('.'))}
          return{n,hit,abw,pwn:window.PWN||0}}""".replace("eval(f+'()')","0"),[T.DOC,T.WSP,T.ZEIT,[[n,list(p)] for n,p in P],G])
        print(r['n'],'geprüft, erste Schicht durchbrochen:',len(r['hit']),'zweite Schicht griff ein:',len(r['abw']),'Code gelaufen:',r['pwn'])
        for h in r['hit']:print('FALSCH',h)
        F=len(r['hit'])+len(r['abw'])+bool(r['pwn'])+(r['n']<100);print(r['n'],'Prüfungen,',F,'falsch');return F
if __name__=='__main__':sys.exit(1 if asyncio.run(main()) else 0)
