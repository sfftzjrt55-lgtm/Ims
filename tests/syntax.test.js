// Jede Skriptdatei muss lesbar sein, alle Prüfsummen müssen stimmen: node tests/syntax.test.js
const fs=require('fs'),path=require('path'),vm=require('vm'),cr=require('crypto'),W=path.join(__dirname,'..'),h=fs.readFileSync(path.join(W,'index.html'),'utf8'),sw=fs.readFileSync(path.join(W,'sw.js'),'utf8');let x=0,n=0;const ok=(b,t)=>{n++;if(!b){x++;console.log('FALSCH',t)}};
for(const[,f,s]of h.matchAll(/<script src="([^"]+)" integrity="([^"]*)"/g)){const b=fs.readFileSync(path.join(W,f));ok(s==='sha384-'+cr.createHash('sha384').update(b).digest('base64'),f+': Prüfsumme veraltet, bitte tools/build-sri.py ausführen');ok(sw.includes(`'${f}'`),f+' fehlt in sw.js');try{new vm.Script(b.toString(),{filename:f});n++}catch(e){x++;console.log('FALSCH',f,e.message)}
  if(!/\.min\.js$/.test(f)){const F=[...b.toString().matchAll(/^(?:async )?function ([\w$]+)\(/gm)].map(m=>m[1]),d=F.filter((q,i)=>F.indexOf(q)!==i);ok(!d.length,f+': Funktion doppelt '+d)}}
const ids=[...h.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);ok(new Set(ids).size===ids.length,'Kennung doppelt: '+ids.filter((q,i)=>ids.indexOf(q)!==i));
console.log(n+' Prüfungen, '+x+' falsch');process.exit(x?1:0);
