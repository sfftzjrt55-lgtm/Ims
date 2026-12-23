"""Baut pruef.js (Bereich „Genauigkeit“) aus tools/pruef-quelle.html. Die Quelle ist die eigenständige Seite; hier wird sie in ein Shadow-DOM gesetzt und an den verschlüsselten Speicher der App angeschlossen. Danach tools/build-sri.py ausführen."""
import json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
q = open(os.path.join(ROOT, 'tools/pruef-quelle.html'), encoding='utf-8').read()
def ein(s, a, b, n=1):
    assert s.count(a) == n, (a[:80], s.count(a)); return s.replace(a, b)
kopf, rest = q.split('</head><body>', 1)
css = re.search(r'<style>(.*?)</style>', kopf, re.S).group(1)
i = rest.index('<script src='); html = rest[:i]; code = re.search(r'<script>\n.use strict.;\n\{\n(.*)\n\}\n</script>', rest, re.S).group(1)
# Farben der App übernehmen; Blau und Gelb der Messtabelle bleiben
css = re.sub(r':root\{[^}]*\}\n:root\[data-theme=light\][^\n]*\n', '', css)
css = (':host{--bg:var(--card,#fff);--act:var(--acc);--soft:var(--line0);--line0:light-dark(#d5e0e4,#214250);--dim:var(--mut);--line:light-dark(#101418,#55636f);--blue:light-dark(#9bccff,#1f4e7d);--blue2:var(--card2);--yel:light-dark(#ffee32,#ffe21f);--red:var(--bad);--onact:light-dark(#fff,#0c1a28);display:block;background:var(--bg);color:var(--ink);border-radius:14px;overflow:clip}\n'
       + ein(css, 'body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 Barlow,system-ui,sans-serif;overflow-x:clip}', '.pk{font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}'))
css = css.replace('Barlow,system-ui', 'system-ui').replace('"Barlow Semi Condensed",Barlow,', '"Arial Narrow",system-ui,').replace('"Barlow Semi Condensed",', '"Arial Narrow",system-ui,')
html = html.replace('"Barlow Semi Condensed",', '"Arial Narrow",system-ui,').replace("'Barlow Semi Condensed',", '')
html = ein(html, '<h1>Prüfkörper und Messwerte</h1>', '<h1>Fünf Schritte</h1>')
html = ein(html, 'min-height:calc(100dvh - 124px)', 'min-height:calc(100dvh - 260px)')
c = code
c = ein(c, "const $=i=>document.getElementById(i),", "const $=i=>root.getElementById(i),")
c = c.replace('document.activeElement', 'root.activeElement').replace('document.querySelectorAll', 'root.querySelectorAll').replace('document.addEventListener', 'root.addEventListener')
c = ein(c, "try{const o=JSON.parse(localStorage.getItem(KEY)||'{}');if(o.S)S=mrg(o.S);sets=o.sets||{};verl=o.verl||{}}catch(e){}", "if(start.S)S=mrg(start.S);sets=start.sets||{};verl=start.verl||{};for(const[k,v]of Object.entries(api.kopf||{}))if(v&&(!S.head[k]||k==='auftrag'||k==='kunde'||k==='anlage'||k==='projekt'))S.head[k]=v;if(!start.S&&api.lang)S.tlang=api.lang;")
c = ein(c, "const local=()=>{try{localStorage.setItem(KEY,JSON.stringify({S,sets,verl}))}catch(e){}};", "const local=()=>api.save(S,sets,verl);")
c = ein(c, "if(db)try{await db.doc('saetze/'+s.id).set({json:JSON.stringify(s)})}catch(e){$('smsg').textContent='Nur auf diesem Gerät gespeichert. Der Abgleich mit dem anderen Gerät hat nicht geklappt.'}", "")
i = c.index("async function out(name,data,msg){"); j = c.index("const lat=s=>", i)
c = c[:i] + "async function out(name,data,msg){try{api.download(name,data instanceof Blob?data:new Blob([data]));msg('Datei erstellt: '+name)}catch(e){msg('Speichern hat hier nicht geklappt.')}}\n" + c[j:]
i = c.index("const idb=(mode,fn)=>"); j = c.index("const tplInfo=", i); c = c[:i] + c[j:]
c = ein(c, "try{await idb('readwrite',s=>s.put(tpl,'tpl'))}catch(x){}", "await api.tplSave(tpl.name,buf);")
c = ein(c, "idb('readonly',s=>s.get('tpl')).then(t=>{if(t){tpl=t;tplInfo()}}).catch(()=>{});", "api.tplLoad().then(t=>{if(t){tpl=t;tplInfo()}}).catch(()=>{});")
c = ein(c, "Bilder kann ich nur lesen, wenn die Seite in Claude geöffnet ist. CSV- und Excel-Dateien gehen immer", "Bilder kann diese App noch nicht lesen. Bitte die Blechliste als Excel- oder CSV-Datei laden oder von Hand anlegen")
c = ein(c, "const v=SCHR.includes(location.hash.slice(1))?location.hash.slice(1):Object.keys(sets).length?'plan':'saetze';", "const v=ort;")
c = ein(c, "const root0=()=>document;", "const root0=()=>root;")
i = c.index("async function pdfLib(){"); j = c.index("async function machPdf(", i); c = c[:i] + "const pdfLib=async()=>window.PDFLib;\n" + c[j:]
c = ein(c, "a.hash==='#'+v", "a.getAttribute('href')==='#'+v")
c = ein(c, "const nav=v=>{location.hash=v;go();scrollTo(0,0)};", "let ort=Object.keys(sets).length?'plan':'saetze';const nav=v=>{ort=v;go();host.parentNode.scrollTop=0};root.querySelector('nav').onclick=e=>{const a=e.target.closest('a');if(a){e.preventDefault();nav(a.getAttribute('href').slice(1))}};")
c = ein(c, "addEventListener('hashchange',go);\n", "")
i = c.index("const use=n=>window.claude"); c = c[:i]
c = ein(c, "if(e.target.id==='altx')", "if(e.target.id==='altx')")
# Nach jeder Auswertung die App benachrichtigen
c = ein(c, "let hook=null;", "let hook=()=>{const A=alleStat();api.fertig({de:bericht('de'),en:bericht('en'),A:A.map(a=>({n:sysName(a.i)||'',m:a.s.multi,mok:a.s.mok,out:a.s.C.filter(q=>q.st.startsWith('F')).length,k:a.s.K.length})),sig:JSON.stringify([A.map(a=>[a.n,a.str,a.satz,a.datum,a.s.R.map(q=>[q.n,q.mean,q.lo,q.hi,q.out]),a.s.a,a.s.b,a.s.lim]),S.head])})};")
c += "\nif(alleStat().length)nav('auswertung');\nreturn{paket};"
html += '<style>@media(max-width:600px){#fuss{bottom:-14px}nav a{font-size:13px}.wrap{padding-left:12px;padding-right:12px}}</style>'
for w in ('localStorage', 'location.', 'window.claude', 'document.getElementById', 'fonts.googleapis'):
    assert w not in c + css + html, w
out = '/* IMS IBN & Bericht – Genauigkeitskontrolle mit Prüfkörpern. Automatisch gebaut aus tools/pruef-quelle.html, nicht von Hand ändern. */\n(()=>{\n\'use strict\';\nconst HTML=' + json.dumps('<style>' + css + '</style><div class="pk">' + html + '</div>', ensure_ascii=False).replace('</', '<\\/') + ';\n// start: {S, sets, verl}; api: save, tplSave, tplLoad, download, fertig, kopf, lang\nfunction mount(host,start,api){const root=host.attachShadow({mode:\'open\'});root.innerHTML=HTML;\n' + c + '\n}\nwindow.IMSPruef={mount};\n})();\n'
open(os.path.join(ROOT, 'pruef.js'), 'w', encoding='utf-8').write(out)
print('pruef.js', len(out))
