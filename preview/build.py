import re,json,base64,glob,sys
S='/tmp/claude-0/-home-claude/6115bed8-eaf4-5aa2-bd85-d26d0375feed/scratchpad'
old=open(S+'/pub/inline.html').read()
i=old.find('window.__D='); j=old.find('</script>',i); Dscript=old[i:j]
import base64 as _b
Dscript=re.sub(r'"kannan-logo": "data:[^"]*",?\s*','',Dscript)
Dscript=Dscript.rstrip().rstrip(';').rstrip('}')+',"kannan-logo": "data:image/png;base64,'+_b.b64encode(open('/tmp/claude-0/-home-claude/6115bed8-eaf4-5aa2-bd85-d26d0375feed/scratchpad/logo640.png','rb').read()).decode()+'","splash-design": "data:image/jpeg;base64,'+_b.b64encode(open('/home/claude/kannan-catering/mobile/assets/img/splash-design.jpg','rb').read()).decode()+'"};'
import os as _os
for _f in glob.glob('/home/claude/kannan-catering/mobile/assets/img/*.jpg'):
    _n=_os.path.basename(_f)[:-4]
    if '"%s": "data:'%_n not in Dscript: Dscript=Dscript.rstrip().rstrip(';').rstrip('}')+',"%s": "data:image/jpeg;base64,%s"};'%(_n,_b.b64encode(open(_f,'rb').read()).decode())
for _f in glob.glob('/home/claude/kannan-catering/mobile/assets/img/smoke*.png')+glob.glob('/home/claude/kannan-catering/mobile/assets/img/flowers/*.png')+glob.glob('/home/claude/kannan-catering/mobile/assets/img/food/*.png'):
    _n=_os.path.basename(_f)[:-4]
    if '"%s": "data:'%_n not in Dscript: Dscript=Dscript.rstrip().rstrip(';').rstrip('}')+',"%s": "data:image/png;base64,%s"};'%(_n,_b.b64encode(open(_f,'rb').read()).decode())
for _f in sorted(glob.glob('/home/claude/kannan-catering/mobile/assets/img/models/*.webp')):
    _n=_os.path.basename(_f)[:-5]
    if '"%s": "data:'%_n not in Dscript: Dscript=Dscript.rstrip().rstrip(';').rstrip('}')+',"%s": "data:image/webp;base64,%s"};'%(_n,_b.b64encode(open(_f,'rb').read()).decode())
# de-duplicate identical big assets: later copies point at one JS variable
_vals={};_pre=''
def _dd(m):
    global _pre
    k,v=m.group(1),m.group(2)
    if len(v)<100000: return m.group(0)
    if v in _vals: return '"%s": %s'%(k,_vals[v])
    _vals[v]='__dd%d'%len(_vals); return m.group(0)
_cnt={}
for _m in re.finditer(r'"([^"]+)": "(data:[^"]*)"',Dscript): _cnt[_m.group(2)]=_cnt.get(_m.group(2),0)+1
_rep=[v for v,c in _cnt.items() if c>1 and len(v)>100000]
for _i,_v in enumerate(_rep):
    _pre+='var __dd%d="%s";'%(_i,_v)
    Dscript=Dscript.replace('"%s"'%_v,'__dd%d'%_i)
Dscript=_pre+Dscript
Dkeys=set(re.findall(r'"([^"]+)": (?:"data:|__dd)',Dscript))
# expo bundle
ej=open(glob.glob('/home/claude/kannan-catering/mobile/dist/_expo/static/js/web/entry-*.js')[0]).read()
def rep(m):
    name=m.group(1).rsplit('/',1)[-1].rsplit('.',2)[0]
    return 'window.__D["%s"]'%name if name in Dkeys else '""'
ej,n=re.subn(r'"/assets/[^"]*?\.(?:jpg|png|ttf|webp)"',lambda m:rep(re.match(r'"(.*)"',m.group(0))),ej)
print('assets replaced',n)
ej=ej.replace('</script','<\\/script')
shim=open(S+'/shim.bundle.js').read().replace('</script','<\\/script')
# admin
A='/home/claude/kannan-catering/admin/dist/'
js=open(glob.glob(A+'assets/*.js')[0]).read(); css=open(glob.glob(A+'assets/*.css')[0]).read()
logo='data:image/png;base64,'+base64.b64encode(open(A+'logo.png','rb').read()).decode()
js='var __LG="'+logo+'";'+js.replace('"./logo.png"','__LG').replace('./logo.png',logo).replace('</script','<\\/script')
ADMINBTN="(function(){function b(){if(document.getElementById('pv-demo'))return;var d=document.createElement('button');d.id='pv-demo';d.textContent='\\uD83D\\uDD11 Admin demo';d.style.cssText='position:fixed;right:10px;top:10px;z-index:2147483647;background:linear-gradient(135deg,#0A84FF,#5E5CE6);color:#fff;border:0;font:700 12px/1 -apple-system,system-ui,sans-serif;padding:9px 14px;border-radius:99px;box-shadow:0 4px 14px rgba(10,132,255,.4);cursor:pointer';d.onclick=function(){d.textContent='Signing in\\u2026';fetch('http://localhost:4000/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({phone:'admin',password:'ChangeMe#2026'})}).then(function(r){return r.json()}).then(function(j){localStorage.setItem('kannan.tokens',JSON.stringify({access:j.accessToken,refresh:j.refreshToken}));window.__openAdmin()}).catch(function(){d.textContent='Admin demo'})};document.body.appendChild(d)}if(document.body)b();else document.addEventListener('DOMContentLoaded',b)})();"
BANNER="(function(){function b(){if(document.getElementById('pv-note'))return;var d=document.createElement('div');d.id='pv-note';var f='\\u24D8 Preview';var t='Preview runs on in-page sample data. Admin sign-in: admin / ChangeMe#2026';d.textContent=f;d.style.cssText='position:fixed;right:10px;bottom:92px;z-index:2147483647;background:rgba(29,27,38,.82);color:#fff;font:600 11px/1.3 -apple-system,system-ui,sans-serif;padding:5px 10px;border-radius:99px;max-width:230px;backdrop-filter:blur(8px);cursor:pointer';var o=0;d.onclick=function(){o=!o;d.textContent=o?t:f;d.style.borderRadius=o?'14px':'99px'};document.body.appendChild(d)}if(document.body)b();else document.addEventListener('DOMContentLoaded',b)})();"
TESTBTN=r"""(function(){
var NARROW=!!window.__narrow, on=false, fr=null;
function poke(w){try{var E=w.Event;w.dispatchEvent(new E('visibilitychange'));w.document.dispatchEvent(new E('visibilitychange'));w.dispatchEvent(new E('focus'));}catch(e){}}
var f0=window.fetch;window.fetch=function(u,o){var p=f0.apply(this,arguments);if(o&&o.method&&o.method!=='GET'){p.then(function(){setTimeout(function(){poke(window);if(fr&&fr.contentWindow)poke(fr.contentWindow);},60)},function(){});}return p;};
var PRE='<script>(function(){var n="pv-admin:",K="kannan-demo-v4",P=Storage.prototype,g=P.getItem,s=P.setItem,r=P.removeItem;P.getItem=function(k){return g.call(this,k===K?k:n+k)};P.setItem=function(k,v){return s.call(this,k===K?k:n+k,v)};P.removeItem=function(k){return r.call(this,k===K?k:n+k)};window.fetch=function(){return parent.fetch.apply(parent,arguments)};window.open=function(){return parent.open.apply(parent,arguments)};var _c=URL.createObjectURL;URL.createObjectURL=function(b){var u=_c.call(URL,b);parent.__pvBlobs[u]=b;return u};document.addEventListener("click",function(e){parent.__pvLinkClick(e)},true);window.__portalHome=function(){location.reload()};})();<\/script>';
var st=document.createElement('style');st.textContent='#pv-admin{border:0;background:#fff;display:none}body.pv-both #pv-admin{display:block;flex:0 0 auto;width:390px;max-width:92vw;height:min(100vh - 36px,844px);margin-left:36px;margin-right:18px;border-radius:38px;border:9px solid #17120c!important;box-sizing:border-box;box-shadow:0 20px 50px rgba(11,59,33,.35)}body.pv-both.pv-wide #pv-admin{flex:1 1 0;width:auto;min-width:360px;max-width:1180px;height:min(100vh - 36px,920px);border-radius:18px;border:0!important}#pv-wide{display:none;margin-top:6px;border:0;background:#E8C26B;color:#0B3B21;font:700 11px system-ui;padding:5px 10px;border-radius:99px;cursor:pointer}body.pv-both #pv-wide{display:inline-block}body.pv-both{justify-content:center!important}body.pv-full #pv-admin{display:block;position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:2147483000;margin:0;border-radius:0}#pv-cap{position:fixed;left:12px;bottom:12px;z-index:2147483001;background:rgba(11,59,33,.92);color:#E8C26B;font:600 11px/1.4 system-ui,sans-serif;padding:8px 12px;border-radius:12px;max-width:290px;display:none}body.pv-both #pv-cap{display:block}body.pv-split{overflow:hidden}body.pv-split #root{height:50vh!important;flex:none!important;max-height:50vh;overflow:hidden}body.pv-split #pv-admin{display:block;position:fixed;left:0;bottom:0;width:100vw;height:50vh;z-index:2147483000;margin:0;border-top:3px solid #E8C26B}#pv-toggle.nar{display:none!important}body.pv-both #pv-demo,body.pv-full #pv-demo{display:none!important}';
document.head.appendChild(st);
var cap=document.createElement('div');cap.id='pv-cap';cap.innerHTML='Customer: <b>9841011001</b> / <b>demo12345</b><br>Admin: <b>admin</b> / <b>ChangeMe#2026</b><br>Do something on one side, watch the other update.<br>';var wb=document.createElement('button');wb.id='pv-wide';wb.textContent='Admin: wide view';wb.onclick=function(){var w=document.body.classList.toggle('pv-wide');wb.textContent=w?'Admin: phone view':'Admin: wide view'};cap.appendChild(wb);document.body.appendChild(cap);
var d=document.createElement('button');d.id='pv-toggle';d.style.cssText='position:fixed;right:10px;top:48px;z-index:2147483647;background:#0B3B21;color:#E8C26B;border:0;font:700 12px/1 -apple-system,system-ui,sans-serif;padding:9px 14px;border-radius:99px;box-shadow:0 4px 14px rgba(11,59,33,.4);cursor:pointer';
function E(c){return String.fromCodePoint(c)+' '}function lab(){d.textContent=NARROW?(on?E(0x1F4F1)+'Back to customer app':E(0x1F5A5)+'Open admin portal'):(on?'\u2715 Close admin portal':E(0x1F517)+'Customer + admin together');}
d.onclick=function(){on=!on;if(on&&!fr){fr=document.createElement('iframe');fr.id='pv-admin';fr.title='Admin portal';fr.srcdoc=window.__ADMIN.replace('<head>','<head>'+PRE);document.body.appendChild(fr);}
document.body.classList.toggle(NARROW?'pv-full':'pv-both',on);lab();if(window.__phoneRefit)window.__phoneRefit();};
lab();document.body.appendChild(d);
if(!NARROW){setTimeout(function(){if(!on)d.onclick()},400);}
if(NARROW){d.className='nar';var seg=document.createElement('div');seg.id='pv-seg';seg.style.cssText='position:fixed;left:50%;transform:translateX(-50%);top:5px;z-index:2147483647;display:flex;background:rgba(11,59,33,.9);border-radius:99px;padding:2px;box-shadow:0 2px 8px rgba(0,0,0,.35);font:700 10px/1 -apple-system,system-ui,sans-serif';var bs={};
function setMode(m){if(m!=='c'&&!fr){fr=document.createElement('iframe');fr.id='pv-admin';fr.title='Admin portal';fr.srcdoc=window.__ADMIN.replace('<head>','<head>'+PRE);document.body.appendChild(fr);}
document.body.classList.toggle('pv-full',m==='a');document.body.classList.toggle('pv-split',m==='s');seg.style.top=m==='s'?'calc(50vh - 11px)':'5px';for(var k in bs){bs[k].style.background=k===m?'#E8C26B':'transparent';bs[k].style.color=k===m?'#0B3B21':'#E8C26B'}try{window.dispatchEvent(new Event('resize'))}catch(e){}}
[['c','Customer'],['a','Admin'],['s','Both']].forEach(function(x){var b=document.createElement('button');b.textContent=x[1];b.style.cssText='border:0;border-radius:99px;padding:5px 10px;font:inherit;cursor:pointer;background:transparent;color:#E8C26B';b.onclick=function(){setMode(x[0])};bs[x[0]]=b;seg.appendChild(b)});document.body.appendChild(seg);setMode('s');}
})();"""
admin='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kannan A to Z Catering — Admin</title><link rel="icon" href="%s"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Noto+Sans+Tamil:wght@500;700&display=swap" rel="stylesheet"><style>%s</style></head><body><div id="root"></div><script>%s</script><script type="module">%s</script></body></html>'%(logo,css.replace('</style','<\\/style'),BANNER,js)
adminjs=json.dumps(admin).replace('</','<\\/')
head='''<title>Kannan A to Z Catering</title>
<style>:root{--bg:#FFF8E1;--fg:#2B1B12}html,body{height:100%}body{overflow:hidden;background:var(--bg);color:var(--fg);margin:0;font-family:system-ui,sans-serif}#root{display:flex;height:100%;flex:1}#boot{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;background:var(--bg);z-index:0}</style>
<div id="boot">Loading Kannan A to Z Catering…</div><div id="root"></div>
<script>(function(){var m=/[?&]pane=(cust|admin)/.exec(location.search);if(!m)return;window.name='pv-'+m[1];var K='kannan-demo-v4',n='pv-'+m[1]+':',P=Storage.prototype,g=P.getItem,s=P.setItem,r=P.removeItem;P.getItem=function(k){return g.call(this,k===K?k:n+k)};P.setItem=function(k,v){return s.call(this,k===K?k:n+k,v)};P.removeItem=function(k){return r.call(this,k===K?k:n+k)};})();
window.__pvSync=function(e){if(e.key==='kannan-demo-v4'){try{window.dispatchEvent(new Event('visibilitychange'));document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('focus'));}catch(x){}}};window.addEventListener('storage',window.__pvSync);</script>
<script>(function(){
var __NR=innerWidth<=760&&!!(window.matchMedia&&matchMedia('(pointer:coarse)').matches);if(__NR){window.__narrow=true;var _s=document.createElement('style');_s.textContent='#pv-note{display:none!important}body:not(.pv-auth):not(.pv-full) #pv-demo,body:not(.pv-auth):not(.pv-full) #pv-toggle{display:none!important}body.pv-auth:not(.pv-full) #pv-demo,body.pv-auth:not(.pv-full) #pv-toggle{top:auto!important;bottom:12px!important;font-size:11px!important;padding:8px 12px!important}body.pv-auth:not(.pv-full) #pv-demo{left:12px!important;right:auto!important}body.pv-auth:not(.pv-full) #pv-toggle{right:12px!important}';document.head.appendChild(_s);setInterval(function(){if(document.body)document.body.classList.toggle('pv-auth',/^\/(login|register)/.test(location.pathname))},250);}if(/[?&]pane=/.test(location.search)||__NR)return;
var PW=390,PH=844,oW=Object.getOwnPropertyDescriptor(window,'innerWidth'),oH=Object.getOwnPropertyDescriptor(window,'innerHeight'),oV=Object.getOwnPropertyDescriptor(window,'visualViewport');
window.__phoneOff=function(){try{if(oW)Object.defineProperty(window,'innerWidth',oW);if(oH)Object.defineProperty(window,'innerHeight',oH);if(oV)Object.defineProperty(window,'visualViewport',oV);}catch(e){}};
Object.defineProperty(window,'innerWidth',{configurable:true,get:function(){return PW}});
Object.defineProperty(window,'innerHeight',{configurable:true,get:function(){return PH}});
Object.defineProperty(window,'visualViewport',{configurable:true,get:function(){return {width:PW,height:PH,scale:1,offsetLeft:0,offsetTop:0,pageLeft:0,pageTop:0,addEventListener:function(){},removeEventListener:function(){}}}});
var st=document.createElement('style');st.id='pv-phone';
function fit(){var both=document.body&&document.body.classList.contains('pv-both'),h=(oH?oH.get.call(window):768),w=(oW?oW.get.call(window):1200),sc=Math.min(1,(h-64)/(PH+28),(w-40)/(both?2*(PW+28)+30:(PW+28))),mg=Math.round((1-sc)*(PW+28)/2);
st.textContent='html,body{height:100%;overflow:hidden;background:#EDE6D3!important}body{display:flex;align-items:center;justify-content:center}#root{flex:none!important;width:'+PW+'px;height:'+PH+'px!important;position:relative;overflow:hidden;border-radius:46px;transform:scale('+sc+');transform-origin:center;box-shadow:0 0 0 14px #14181a,0 0 0 16px #2c3338,0 30px 70px rgba(11,59,33,.35);background:#fff}#boot{z-index:1}'+(both?'body.pv-both #root,body.pv-both #pv-admin{margin-left:-'+mg+'px!important;margin-right:-'+mg+'px!important}body.pv-both #pv-admin{height:'+PH+'px!important;max-height:none!important;margin-left:'+(30-mg)+'px!important;transform:scale('+sc+')!important;transform-origin:center}':'');}
fit();document.head.appendChild(st);addEventListener('resize',fit);window.__phoneRefit=fit;
})();</script>
<script>window.__ORIG=location.href;try{history.replaceState(null,'','/')}catch(e){}window.addEventListener('error',function(e){var b=document.getElementById('boot');if(b){b.style.zIndex=99;b.textContent='Could not start: '+(e.message||'script error');}},true);window.__ready=function(){var b=document.getElementById('boot');if(b)b.remove();};</script>
'''
glue='''<script>
window.__ADMIN=%s;
window.__openAdmin=function(){if(window.__phoneOff)window.__phoneOff();document.open();document.write(window.__ADMIN);document.close();window.addEventListener('storage',window.__pvSync);window.addEventListener('click',window.__pvLinkClick,true);};
window.__portalHome=function(){try{history.replaceState(null,'',window.__ORIG)}catch(e){}location.reload();};
(function(){var u=window.__previewUser&&window.__previewUser();if((u&&u.role!=='customer')||window.name==='pv-admin'){window.__openAdmin();}})();
</script>
'''%adminjs
PDFB=open('/tmp/pdfb/pdfb.js',encoding='utf8').read().replace('</script','<\\/script')
OPENFX=r'''
(function(){
var W=window;
function el(t,css,txt){var e=document.createElement(t);if(css)e.style.cssText=css;if(txt!=null)e.textContent=txt;return e}
function close(){var o=document.getElementById('pv-ov');if(o)o.remove()}
function shell(title){close();var o=el('div','position:fixed;inset:0;z-index:2147483646;background:rgba(15,25,20,.55);display:flex;align-items:center;justify-content:center;padding:12px;font-family:-apple-system,system-ui,sans-serif');o.id='pv-ov';
 var b=el('div','background:#FFFDF5;border-radius:18px;width:min(100%,820px);max-height:100%;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.4)');
 var h=el('div','display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid #E8DDBF;background:#0B3B21;color:#FFF8E1');
 h.appendChild(el('b','flex:1;font-size:14px',title));var x=el('button','border:0;background:rgba(255,255,255,.18);color:#fff;border-radius:99px;padding:6px 12px;font:600 12px system-ui;cursor:pointer','Close');x.onclick=close;h.appendChild(x);b.appendChild(h);o.appendChild(b);o.addEventListener('click',function(e){if(e.target===o)close()});document.body.appendChild(o);return b}
W.__pvBlobs=W.__pvBlobs||{};var _cou=URL.createObjectURL;URL.createObjectURL=function(b){var u=_cou.call(URL,b);W.__pvBlobs[u]=b;return u};
function dlPdf(url,btn){var blob=W.__pvBlobs[url];if(!blob){toast('Open the document again first');return}
 var old=btn.textContent;btn.textContent='Preparing…';btn.disabled=true;
 blob.text().then(function(t){var m=/KAN-[A-Z]+-\d{4}-\d+/.exec(t.replace(/<[^>]+>/g,' '));var name=(m?m[0]:'Kannan-document')+'.pdf';
  if(!W.__pvMakePdf)throw new Error('pdf');
  return W.__pvMakePdf(t).then(function(pdf){return (W.claude&&W.claude.use?W.claude.use('downloads'):Promise.resolve(null)).then(function(d){if(!d){toast('Saving files is not available in this view');return}return d.save({filename:name,data:pdf}).then(function(){toast('PDF saved: '+name)},function(e){if(!e||e.code!=='declined')toast('Could not save the PDF')})})})})
 .catch(function(){toast('Could not create the PDF')}).then(function(){btn.textContent=old;btn.disabled=false})}
function viewer(url){var b=shell('Document');b.style.height='min(100%,92vh)';var hd=b.firstChild,cl=hd.lastChild;var dl=el('button','border:0;background:#E8C26B;color:#0B3B21;border-radius:99px;padding:6px 12px;font:700 12px system-ui;cursor:pointer','Download PDF');dl.onclick=function(){dlPdf(url,dl)};hd.insertBefore(dl,cl);var host=el('div','flex:1;overflow:auto;background:#fff;-webkit-overflow-scrolling:touch');b.appendChild(host);
 var blob=W.__pvBlobs[url];if(!blob){host.textContent='This document is no longer available — close and open it again.';return}
 blob.text().then(function(t){if(/^\s*(<|<!doctype)/i.test(t)){var sh=host.attachShadow({mode:'open'});var h=t.replace(/<\/?(html|head|body)[^>]*>/gi,'').replace(/<title[\s\S]*?<\/title>/i,'').replace(/(^|[}\s,>])body(?=\s*[{,])/g,'$1.pvb');sh.innerHTML='<style>.pvb{margin:0;background:#fff}</style><div class="pvb">'+h+'</div>'}else{var f=el('iframe','border:0;width:100%;height:100%');f.src=url;host.appendChild(f)}},function(){host.textContent='Could not open the document.'})}
function toast(m){var t=el('div','position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:2147483647;background:#0B3B21;color:#FFE9A8;padding:10px 16px;border-radius:99px;font:600 13px system-ui;box-shadow:0 8px 24px rgba(0,0,0,.3)',m);document.body.appendChild(t);setTimeout(function(){t.remove()},2600)}
function param(u,k){var m=new RegExp('[?&]'+k+'=([^&]*)').exec(u);try{return m?decodeURIComponent(m[1].replace(/\+/g,'%20')):''}catch(e){return m?m[1]:''}}
function share(kind,url){
 var names={wa:'WhatsApp',sms:'SMS',mail:'E-mail'},msg='',to='',subj='';
 if(kind==='wa'){msg=param(url,'text');var m=/wa\.me\/(\d+)/.exec(url);to=m?'+'+m[1]:''}
 else if(kind==='sms'){msg=param(url,'body');to=(/^sms:\/*([^?&;]*)/.exec(url)||[])[1]||''}
 else{msg=param(url,'body');subj=param(url,'subject');to=(/^mailto:([^?]*)/.exec(url)||[])[1]||''}
 var du=(/blob:\S+/.exec(msg)||[])[0];var clean=msg.replace(/View \/ download the PDF[^:]*:\s*blob:\S+/i,'The PDF is attached.').replace(/blob:\S+/g,'(PDF attached)');var msgShown=clean;var b=shell('Send via '+names[kind]);var c=el('div','padding:16px;overflow:auto;color:#2B2112;font-size:14px;line-height:1.5');
 c.appendChild(el('div','font-size:12px;color:#7a5a14;margin-bottom:10px','Preview mode: this page cannot open WhatsApp, SMS or your mail app. This is exactly what would be sent.'));
 if(to)c.appendChild(el('div','margin-bottom:6px','To: '+to));if(subj)c.appendChild(el('div','margin-bottom:6px','Subject: '+subj));
 var box=el('div','white-space:pre-wrap;word-break:break-word;background:#fff;border:1px solid #E8DDBF;border-radius:12px;padding:12px;margin-bottom:12px;max-height:40vh;overflow:auto',msgShown||'(empty message)');c.appendChild(box);
 var row=el('div','display:flex;gap:8px;flex-wrap:wrap');
 var cp=el('button','border:1px solid #CDBB85;background:#fff;border-radius:99px;padding:9px 16px;font:600 13px system-ui;cursor:pointer','Copy message');cp.onclick=function(){try{navigator.clipboard.writeText(clean).then(function(){toast('Message copied')},function(){sel()})}catch(e){sel()}function sel(){var r=document.createRange();r.selectNodeContents(box);var g=getSelection();g.removeAllRanges();g.addRange(r);toast('Selected — press copy')}};
 var ok=el(kind==='wa'?'a':'button','text-decoration:none;display:inline-block;border:0;background:'+(kind==='wa'?'#25D366':'#0B3B21')+';color:'+(kind==='wa'?'#073':'#FFE9A8')+';border-radius:99px;padding:9px 18px;font:700 13px system-ui;cursor:pointer','Send ('+names[kind]+')');if(kind==='wa'){var base=(/^https?:\/\/[^?]+/.exec(url)||['https://wa.me/'])[0];ok.href=base+'?text='+encodeURIComponent(clean);ok.target='_blank';ok.rel='noopener noreferrer';ok.setAttribute('data-pv','1');ok.textContent='Open WhatsApp';var wl=ok.href;var cl=el('button','border:1px solid #25D366;background:#fff;border-radius:99px;padding:9px 16px;font:600 13px system-ui;cursor:pointer','Copy WhatsApp link');cl.onclick=function(){try{navigator.clipboard.writeText(wl).then(function(){toast('Link copied - paste it in your browser or WhatsApp')},function(){selL()})}catch(e){selL()}function selL(){lb.style.display='block';var r=document.createRange();r.selectNodeContents(lb);var g=getSelection();g.removeAllRanges();g.addRange(r);toast('Link selected - press copy')}};var lb=el('div','display:none;margin-top:10px;font-size:11px;word-break:break-all;background:#fff;border:1px dashed #25D366;border-radius:10px;padding:8px',wl);window.__wl=[cl,lb];ok.onclick=function(){setTimeout(function(){toast('Paste the downloaded PDF into the chat to attach it')},400)}}else ok.onclick=function(){close();toast(names[kind]+' message sent (preview)')};
 row.appendChild(ok);row.appendChild(cp);if(window.__wl&&kind==='wa'){row.appendChild(window.__wl[0])}if(du){var vp=el('button','border:1px solid #CDBB85;background:#fff;border-radius:99px;padding:9px 16px;font:600 13px system-ui;cursor:pointer','View PDF');vp.onclick=function(){viewer(du)};row.appendChild(vp);var dp=el('button','border:1px solid #CDBB85;background:#fff;border-radius:99px;padding:9px 16px;font:600 13px system-ui;cursor:pointer','Download PDF');dp.onclick=function(){dlPdf(du,dp)};row.appendChild(dp)}c.appendChild(row);if(window.__wl&&kind==='wa'){c.appendChild(window.__wl[1]);window.__wl=null}b.appendChild(c)}
function classify(u){u=String(u||'');if(/^(https?:\/\/(wa\.me|api\.whatsapp\.com)|whatsapp:)/i.test(u))return'wa';if(/^sms:/i.test(u))return'sms';if(/^mailto:/i.test(u))return'mail';if(/^(blob:|data:text\/html)/i.test(u)||/^https?:\/\/localhost/i.test(u))return'doc';return''}
W.__pvOpenUrl=function(u){var k=classify(u);if(k==='doc')viewer(u);else if(k)share(k,u);else return false;return true};
var _open=W.open;
W.open=function(u){if(!u){var fake={closed:false,close:function(){fake.closed=true},focus:function(){},document:{write:function(){},close:function(){}}};var loc={};Object.defineProperty(loc,'href',{set:function(v){if(!fake.closed&&!W.__pvOpenUrl(v)){try{_open.call(W,v,'_blank')}catch(e){}}},get:function(){return''}});fake.location=loc;return fake}
 if(W.__pvOpenUrl(u))return null;return _open.apply(W,arguments)};
W.__pvLinkClick=function(e){var a=e.target&&e.target.closest&&e.target.closest('a[href]');if(!a||a.getAttribute('data-pv'))return;var h=a.getAttribute('href');var k=classify(h);if(k){e.preventDefault();e.stopPropagation();W.__pvOpenUrl(h)}};
W.addEventListener('click',W.__pvLinkClick,true);
})();
'''
tail='''<script>setInterval(function(){var r=document.getElementById('root');if(r&&r.children.length)window.__ready();},400);'''+'if(window.name.indexOf("pv-")!==0){'+BANNER+ADMINBTN+TESTBTN+'}'+OPENFX+';'+PDFB+'''</script>'''
out=head+'<script>'+Dscript+'</script>\n<script>'+shim+'</script>\n'+glue+'<script>'+ej+'</script>\n'+tail
open(S+'/preview.html','w').write(out); print(len(out)/1e6,'MB')
open(S+'/app.html','w').write('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+out+'</html>')
