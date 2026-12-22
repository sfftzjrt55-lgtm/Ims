#!/usr/bin/env python3
"""Baut korrektur/de.txt und en.txt: gültige Wortformen (igerman98, SCOWL/Hunspell en_US und en_GB) mit Häufigkeit 0–7 (wordfreq).
Aufruf in einem Ordner mit d/de.*, d/us.*, d/gb.* (Hunspell .aff/.dic aus den npm-Paketen dictionary-de, -en, -en-gb).
Lizenzen: korrektur/LIZENZ-de.txt (GPL 2/3), korrektur/LIZENZ-en.txt; Häufigkeiten aus wordfreq (CC BY-SA 4.0)."""
import wordfreq,re,sys,math
from spylls.hunspell import Dictionary
def expand(p):
    D=Dictionary.from_files(p); a=D.aff; out=set(); bad={f for f in (a.ONLYINCOMPOUND,a.NEEDAFFIX,a.FORBIDDENWORD,a.NOSUGGEST) if f}
    skip={a.ONLYINCOMPOUND,a.FORBIDDENWORD}-{None}
    def suf(stem,flags,lvl=0):
        for f in flags:
            for s in a.SFX.get(f,()):
                if s.cond_regexp.search(stem) and (not s.strip or stem.endswith(s.strip)):
                    w=(stem[:-len(s.strip)] if s.strip else stem)+s.add; fl=s.flags or set()
                    if not (fl&skip): yield w,s.crossproduct,fl
                    if lvl<1 and fl:
                        for q in suf(w,fl,lvl+1): yield q
    for w in D.dic.words:
        fl=w.flags or set()
        if fl&skip: continue
        st=w.stem; forms=[(st,True)] if a.NEEDAFFIX not in fl or not a.NEEDAFFIX else []
        forms+=[(x,c) for x,c,_ in suf(st,fl)]
        for x,c in forms: out.add(x)
        for f in fl:
            for pr in a.PFX.get(f,()):
                if pr.crossproduct:
                    for x,c in forms:
                        if c and pr.cond_regexp.search(x) and (not pr.strip or x.startswith(pr.strip)): out.add(pr.add+x[len(pr.strip or ''):])
    return out
OK=re.compile(r"^[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['’-][A-Za-zÀ-ÖØ-öø-ÿ]+)*$")
def write(lang,words,o):
    L=[]
    for w in words:
        if len(w)<2 and w.lower() not in('a','i') or not OK.match(w) or len(w)>32: continue
        z=wordfreq.zipf_frequency(w,lang); L.append((w.lower(),w,max(0,min(7,round(z)))))
    L.sort(); s='\n'.join(w+str(c) for _,w,c in L); open(o,'w',encoding='utf-8').write(s); print(o,len(L),len(s))
if __name__=='__main__':
    de=expand('d/de'); en=expand('d/us')|expand('d/gb'); write('de',de,'de.txt'); write('en',en,'en.txt')
    for w in ('Messung','Messungen','geprüft','kalibriert','Kalibrierung','Detektor','Shutter','Röntgenröhre','ausgetauscht','gewechselt','Inbetriebnahme','essen','Essen','dass','Straße','Server','eingestellt','Verstärker','durchgeführt'): print(w,w in de,end='; ')
    for w in ('measurement','calibrated','calibration','colour','color','replaced','I',"don't",'gauge','customer'): print(w,w in en,end='; ')
