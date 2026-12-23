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
css = (':host{--bg:var(--card,#fff);--act:var(--acc);--soft:var(--line0);--line0:light-dark(#d5e0e4,#214250);--dim:var(--mut);--line:light-dark(#101418,#55636f);--blue:color-mix(in srgb,var(--acc) 32%,var(--card));--blue2:var(--card2);--yel:light-dark(#ffee32,#ffe21f);--red:var(--bad);--onact:light-dark(#fff,#0c1a28);display:block;background:var(--bg);color:var(--ink);border-radius:14px;overflow:clip}\n'
       + ein(css, 'body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 Barlow,system-ui,sans-serif;overflow-x:clip}', '.pk{font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}'))
css = css.replace('Barlow,system-ui', 'system-ui').replace('"Barlow Semi Condensed",Barlow,', '"Arial Narrow",system-ui,').replace('"Barlow Semi Condensed",', '"Arial Narrow",system-ui,')
html = html.replace('"Barlow Semi Condensed",', '"Arial Narrow",system-ui,').replace("'Barlow Semi Condensed',", '')
html = ein(html, '<h1>Prüfkörper und Messwerte</h1><button id="neu">Neue Messung</button>', '')
html = ein(html, '<button id="newset">Von Hand anlegen</button>', '<button id="newset">Von Hand anlegen</button><button id="neu">Neue Messung</button>')
html = html.replace('class="file drop"', 'class="file drop main"')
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
c = ein(c, "const v=[...SCHR,'stapel'].includes(location.hash.slice(1))?location.hash.slice(1):S.sel.length?'plan':'saetze';", "const v=ort;")
c = ein(c, "$('fhin').textContent=ok[wo]?'':hin[wo];", "$('fhin').textContent=ok[wo]?'':hin[wo];$('weiter').classList.toggle('go',ok[wo]&&$('v-stapel').hidden);root.querySelector('main').classList.toggle('ok',ok[wo]);")
c = ein(c, "const root0=()=>document;", "const root0=()=>root;")
i = c.index("async function pdfLib(){"); j = c.index("async function machPdf(", i); c = c[:i] + "const pdfLib=async()=>window.PDFLib;\n" + c[j:]
c = ein(c, "a.hash==='#'+(", "a.getAttribute('href')==='#'+(")
c = ein(c, "const nav=v=>{location.hash=v;go();scrollTo(0,0)};", "let ort=S.sel.length?'plan':'saetze';const nav=v=>{ort=v;go();host.parentNode.scrollTop=0};root.querySelector('nav').onclick=e=>{const a=e.target.closest('a');if(a){e.preventDefault();nav(a.getAttribute('href').slice(1))}};")
c = ein(c, "drawLpc();scrollTo(0,0)}", "drawLpc();host.parentNode.scrollTop=0}")
c = ein(c, "addEventListener('hashchange',go);\n", "")
i = c.index("const use=n=>window.claude"); c = c[:i]
c = ein(c, "if(e.target.id==='altx')", "if(e.target.id==='altx')")
# Nach jeder Auswertung die App benachrichtigen
c = ein(c, "let hook=null;", "let hook=()=>{const A=alleStat();api.fertig({de:bericht('de'),en:bericht('en'),A:A.map(a=>({n:sysName(a.i)||'',m:a.s.multi,mok:a.s.mok,out:a.s.C.filter(q=>q.st.startsWith('F')).length,k:a.s.K.length})),sig:JSON.stringify([A.map(a=>[a.n,a.str,a.satz,a.datum,a.s.R.map(q=>[q.n,q.mean,q.lo,q.hi,q.out]),a.s.a,a.s.b,a.s.lim]),S.head])})};")
c += "\nif(alleStat().length)nav('auswertung');\nreturn{paket};"
# Aussehen der App: gleiche Flächen, Knöpfe, Schriftgrößen und Farben (alles aus den Variablen der App, also auch dunkel und am Laptop)
html += '''<style>
:host{background:none;border-radius:0;overflow:visible}
.pk,.pk button,.pk .file,.pk input,.pk select,.pk textarea{font-family:inherit}.pk{font-size:15px;line-height:1.45}
.pk h1,.pk h2,.pk h3{font-weight:700;line-height:1.15}.pk h2{font-size:17px;margin:20px 0 8px}.pk .lead h2{font-size:19px;margin:0 0 6px}.pk .card h3,.pk .set h3,.pk .tst h3,.pk .two h2{font-size:15px}.pk p{margin:6px 0}.pk .lead p,.pk .dim{font-size:13px}.pk .lead p{margin-bottom:12px}.pk #ask{font-size:16px;font-weight:700}
.pk button,.pk .file{font-size:15px;font-weight:600;min-height:40px;padding:6px 14px;line-height:1.25;border:1px solid var(--line0);background:var(--card2);color:var(--ink);border-radius:12px;gap:6px;-webkit-tap-highlight-color:transparent}
.pk button:active{transform:scale(.97)}.pk button.go,.pk .file.go{background:var(--go);border-color:var(--go);color:var(--go-ink)}.pk button:disabled{opacity:.4}
.pk .chips button[aria-pressed=true],.pk #einh button[aria-pressed=true],.pk #sysb button[aria-pressed=true],.pk .mg button.f{background:var(--ink);border-color:var(--ink);color:var(--card)}
.pk #sysd button[aria-pressed=true],.pk #sysdp button[aria-pressed=true],.pk .sy.on{background:var(--acc-s);border:1px solid var(--acc)}
.pk input,.pk select,.pk textarea{font-size:16px;min-height:44px;padding:9px 12px;border:1px solid var(--line0);border-radius:12px;background:var(--card2)}.pk .card input,.pk .card select,.pk .card textarea,.pk .card button:not(.go,[aria-pressed=true]),.pk .card .file{background:var(--card)}.pk .chips button[aria-pressed=true]{background:var(--ink)}
.pk input:focus,.pk textarea:focus{border-color:var(--acc);outline:none;box-shadow:0 0 0 3px var(--acc-s)}.pk :focus-visible,.pk .file:focus-within{outline:2px solid var(--acc);outline-offset:2px}.pk input[type=checkbox]{padding:0;min-height:22px}.pk #detr{padding:0;border:0;background:none}
.pk label{font-size:13px;font-weight:500}.pk label input,.pk label select{margin-top:4px}.pk .ck{font-size:15px;color:var(--ink);padding:10px 0;border-bottom:1px solid var(--line0)}.pk .ck input{margin-top:0}.pk .ck small{font-size:13px}
.pk .drop.main{border:1px solid var(--go);background:var(--go);color:var(--go-ink);padding:12px 14px;border-radius:12px;font-size:16px;gap:2px}.pk .drop.main small{color:inherit;font-size:13px;opacity:.85}
.pk .msg{font-size:14px;font-weight:600;background:var(--acc-s);border-radius:12px;padding:10px 12px;margin:10px 0}.pk .card{background:var(--card2);border-radius:12px;padding:12px;margin:12px 0}.pk #conf{border:1px solid var(--acc);border-radius:12px;padding:12px}
.pk header{background:var(--bgapp);top:0;padding:14px 0 8px}.pk header .wrap{display:block;padding:8px 4px 2px;max-width:none;background:var(--card);border-radius:var(--r)}
.pk nav a{font-size:12px;color:var(--mut);padding:4px 2px 8px;gap:4px;font-weight:600}.pk nav i{width:26px;height:26px;font-size:13px;border:2px solid var(--line0);background:var(--card);color:var(--mut)}.pk nav a+a::before{top:16px;right:calc(50% + 15px);background:var(--line0)}
.pk nav a.ok i{background:var(--ok);border-color:var(--ok);color:var(--card)}.pk nav a.ok+a::before{background:var(--ok)}.pk nav a[aria-current]{color:var(--ink)}.pk nav a[aria-current] i{background:var(--go);border-color:var(--go);color:var(--go-ink);box-shadow:none}.pk nav a[aria-current] span{text-decoration:none}
.pk main{min-height:0}.pk main>section>.wrap,.pk #v-auswertung>.wrap{max-width:none;background:var(--card);border-radius:var(--r);padding:14px 12px}
.pk #fuss{background:var(--bgapp);border:0;bottom:0;padding:10px 0 calc(14px + env(safe-area-inset-bottom))}.pk #fuss .wrap{max-width:none;padding:0;gap:8px}.pk #fuss p{font-size:13px}.pk #weiter{min-height:46px;font-size:15px}.pk #zurueck{min-height:46px;background:var(--card)}
.pk table{font-family:inherit;font-size:14px;font-weight:500}.pk th,.pk td{border:1px solid var(--line0);padding:6px 8px}.pk th{color:var(--mut);font-size:13px;background:var(--card2)}.pk td.out{background:var(--bad);color:var(--card)}.pk th.y,.pk td.y{background:var(--acc-s);color:var(--ink);font-weight:700}.pk .b{background:none}.pk #mx td.c button{background:none;border:0;border-radius:0;color:var(--acc);font-weight:700;padding:0}.pk #mx td.c button[aria-pressed=true]{background:var(--acc-s)}.pk #mx .l{background:var(--card)}.pk #targets button{min-height:32px;font-size:13px;padding:0 10px;border-radius:10px}
.pk #stacks{height:250px;border-bottom:1px solid var(--line0)}.pk #stacks b,.pk svg text{font-family:inherit}.pk #bber{padding:12px;border-radius:12px;border:1px solid var(--line0)}.pk #bber b{font-size:20px}
.pk .two{gap:8px;margin:12px 0 8px}.pk .two>div{background:var(--card2);border-radius:12px;padding:12px}.pk .two b,.pk .key b{font-size:22px;font-weight:700}.pk .two p{font-size:13px;color:var(--mut)}.pk .key{border:0;gap:8px;margin:12px 0}.pk .key div{background:var(--card2);border-radius:12px;padding:10px 12px}.pk .key span{font-size:13px}
.pk .two h2{margin:0 0 4px}.pk #sysb:empty{display:none}.pk #sysb{padding:0 0 10px}.pk #neu{min-height:40px;padding:6px 14px;border:1px solid var(--line0);color:var(--ink)}.pk .card details{margin-top:12px}.pk #tcopy,.pk #pdfk{background:var(--card2);border-color:var(--line0);color:var(--ink)}.pk .card #pdfk{background:var(--card)}
.pk main.ok .drop.main{background:var(--card2);border-color:var(--line0);color:var(--ink)}.pk main.ok .drop.main small{color:var(--mut);opacity:1}
.pk .set,.pk .tst{border-top:1px solid var(--line0)}.pk details{margin:0;border-top:1px solid var(--line0)}.pk summary{list-style:none;justify-content:space-between;gap:10px;font-size:15px}.pk summary::-webkit-details-marker{display:none}.pk summary::after{content:"";flex:none;width:8px;height:8px;border:solid var(--mut);border-width:0 2px 2px 0;transform:rotate(45deg);margin:0 5px 4px 0}.pk details[open]>summary::after{transform:rotate(225deg);margin-bottom:-4px}
.pk .mg button{min-height:40px;border-radius:8px;font-family:inherit;font-size:14px;padding:0}.pk .mg button.m{background:var(--acc-s);border-color:var(--acc)}.pk .mg button.f{background:var(--ink)}
@media(min-width:900px){.pk main>section>.wrap,.pk #v-auswertung>.wrap{padding:20px 22px}.pk{font-size:16px}.pk nav a{font-size:14px}.pk .lead h2{font-size:22px}}
</style>'''
# Die App duzt
DU = [('Laden Sie', 'Lade'), ('oder laden Sie', 'oder lade'), ('Schritt laden Sie', 'Schritt lädst du'), ('Tippen Sie', 'Tippe'), ('oder tragen Sie', 'oder trage'), ('tragen Sie', 'trägst du'), ('Messen Sie', 'Miss'), ('messen Sie', 'misst du'), ('wollen Sie', 'willst du'), ('haben Sie', 'hast du'), ('brauchen Sie', 'brauchst du'), ('Meinten Sie', 'Meintest du'), ('prüfen Sie es', 'prüfst du es'), ('wie Sie die Ursache finden', 'wie du die Ursache findest'), ('die Sie eingeben', 'die du eingibst'), ('. Ihre ', '. Deine '), (' Ihre Vorlage', ' Deine Vorlage'), ('an Ihrer Eingabe', 'an deiner Eingabe'), ('wie Ihre Liste', 'wie deine Liste'), ('haken Sie ab', 'hakst du ab'), ('starten Sie', 'startest du'), ('Ihre Stapeltabelle', 'deine Stapeltabelle'), ('Ihre Auswahl', 'deine Auswahl')]
for a, z in DU:
    html = html.replace(a, z); c = c.replace(a, z)
for w in re.findall(r'.{30}\b(?:Sie|Ihre?[nmrs]?|Ihnen)\b.{20}', html + c):
    assert 'Sie bleibt' in w, w
for w in ('localStorage', 'location.', 'window.claude', 'document.getElementById', 'fonts.googleapis'):
    assert w not in c + css + html, w
out = '/* IMS IBN & Bericht – Genauigkeitskontrolle mit Prüfkörpern. Automatisch gebaut aus tools/pruef-quelle.html, nicht von Hand ändern. */\n(()=>{\n\'use strict\';\nconst HTML=' + json.dumps('<style>' + css + '</style><div class="pk">' + html + '</div>', ensure_ascii=False).replace('</', '<\\/') + ';\n// start: {S, sets, verl}; api: save, tplSave, tplLoad, download, fertig, kopf, lang\nfunction mount(host,start,api){const root=host.attachShadow({mode:\'open\'});root.innerHTML=HTML;\n' + c + '\n}\nwindow.IMSPruef={mount};\n})();\n'
open(os.path.join(ROOT, 'pruef.js'), 'w', encoding='utf-8').write(out)
print('pruef.js', len(out))
