// Builds one A5-landscape cue-card PDF per person. Usage: node build-cards.cjs <tempDir>
const fs=require('fs'),path=require('path'),{execFile}=require('child_process'),{pathToFileURL}=require('url');
const tmp=process.argv[2],chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
const gu=n=>String(n).replace(/\d/g,d=>'૦૧૨૩૪૫૬૭૮૯'[d]);
const L=(...a)=>'<ul>'+a.map(x=>`<li>${x}</li>`).join('')+'</ul>';
const P=t=>`<div class="pr"><b class="tag">પ્રસંગ</b>${t}</div>`;
const T=(t,x)=>`<div class="pr"><b class="tag">${t}</b>${x}</div>`;
const K=t=>`<div class="key">${t}</div>`;
const C=t=>`<div class="cue">${t}</div>`;
const S=t=>`<div class="say">${t}</div>`;
const N=(t,n)=>`<div class="note">${t}${'<i></i>'.repeat(n)}</div>`;
const J='“અમીરસભાઈ, આનો જવાબ હું તમને આપું...”';
const Q=['',
'સમૈયામાં તો આવવું છે, પણ દૂર બહુ છે. તકલીફ પડે. બીજે દિવસે જોબ જવાનું હોય. અમે તો દર વખતે આવીએ જ છીએ સમૈયામાં, અને પ્રબોધસ્વામીજી સુરત પધારે ત્યારે દર્શન કરવા માટે.',
'બસમાં નથી આવવું. બહુ વાર લાગે. વેઇટ કરવી પડે. સીટ બરાબર મળે ના મળે. કારમાં આવીશું. બસમાં કેમ આવવું જોઈએ? શું ફાયદો?',
'બસમાં તો આવીશ, પણ હું તો આમની સાથે જ બેસીશ.',
'સમૈયામાં કઈ ભાવના સાથે જવું?',
'સમૈયામાં જઈએ તો છીએ દર વખતે, પણ રૂટિન થઈ ગયું છે. એવો કોઈ ઉમંગ નથી સમૈયામાં જવાનો.',
'દર્શન કેવી રીતે કરવાં?',
'સમૈયાને માણવો કેવી રીતે? પોતાનો કેવી રીતે બનાવવો?'];
const q=n=>`<div class="q">${Q[n]}</div>`;
const ask=(n,look,who,cue)=>({n,t:'પ્રશ્ન પૂછો',r:'જવાબ: '+who,b:C(`<b>સામે જુઓ:</b> ${look}${cue?` &nbsp;·&nbsp; <b>${who}</b> વચ્ચે જોડાશે`:''}`)+S(Q[n])+N('જવાબ પછી: “ઓહ, અચ્છા...” + ટેકઅવે નોંધ',2)});
const last={n:7,t:'છેલ્લો પ્રશ્ન',r:'જવાબ: આશિષભાઈ',b:q(7)+L('બધા એકબીજાને જોઈશું... જાણે આપણને ખબર નથી.','તેજસભાઈ આશિષભાઈનું નામ આપશે.','આશિષભાઈને આગળ પધારવા પ્રાર્થના કરીશું.','એક જણ ચેર પરથી ઊભા થઈને બીજી ચેર લઈ આવશે.')};
const sets={
Amirasbhai:{name:'અમીરસભાઈ',cards:[
 {n:'★',t:'શરૂઆત',r:'કુલ ૪૦ મિનિટ',b:C('શરૂઆતમાં તમે બોલશો, પછી દિગેશભાઈને પહેલો પ્રશ્ન પૂછશો.')+N('શરૂઆતમાં બોલવાનું',4)+C('<b>માઇક:</b> કદાચ ૧-૨ જ હશે. બધાને એકીસાથે નહીં મળે.')},
 ask(1,'દિગેશભાઈ','દિગેશભાઈ'),ask(2,'દિગેશભાઈ','દિગેશભાઈ'),ask(3,'દિગેશભાઈ','ઉમેશભાઈ',1),ask(4,'ઉમેશભાઈ','ઉમેશભાઈ'),ask(5,'ઉમેશભાઈ','તેજસભાઈ',1),ask(6,'તેજસભાઈ','તેજસભાઈ'),
 {n:7,t:'છેલ્લો પ્રશ્ન પૂછો',r:'જવાબ: આશિષભાઈ',b:S(Q[7])+L('બધા એકબીજાને જોઈશું... જાણે આપણને ખબર નથી.','“તમારો પ્રશ્ન ખૂબ હાઇટવાળો છે. આના માટે તો કોઈ વડીલ જવાબ આપે તો વધારે સારું. તો આપણે કોને બોલાવીએ?”','તેજસભાઈ આશિષભાઈનું નામ આપશે.')},
 {n:7,t:'આશિષભાઈને આમંત્રણ',r:'૧૦ મિનિટ',b:S('“આશિષભાઈને પ્રાર્થના... આ પ્રશ્નનો જવાબ આપવા માટે આગળ પધારે.”')+C('એક જણ ચેર પરથી ઊભા થઈને બીજી ચેર લઈ આવશે.')+N('જવાબ પછી: ટેકઅવે નોંધ',3)}]},
Digeshbhai:{name:'દિગેશભાઈ',cards:[
 {n:1,t:'તમારો પ્રશ્ન',r:'૫ મિનિટ',b:q(1)+L('લૌકિક રીતે જોઈએ તો કંઈ ખોટું નથી. સાચી વાત છે. <b>પણ...</b>','યો. મહારાજ: ૨૫,૦૦૦/- નો નફો છોડીને એક સભા ભરવી.','વીકલી સભા વર્ષમાં <b>૫૨</b> આવે. સમૈયો વર્ષમાં <b>એક જ વાર</b>.')},
 {n:1,t:'જવાબ આગળ',r:'૫ મિનિટ',b:L('આટલા બધા ભક્તોનાં એકસાથે દર્શન થાય.')+P('ગઢડીના શેઠ સમૈયામાં ના આવ્યા તો મહારાજે ૬૦ ગામના હરિભક્તોનું લિસ્ટ બનાવી આપ્યું.')+L('આ તો થઈ આધ્યાત્મિક વાત. <b>પણ</b> લૌકિક રીતે...')+K('મેડિકલ ઇમરજન્સી હોય તો આપણે તકલીફ સહન કરીએ જ છીએ.')},
 {n:2,t:'તમારો પ્રશ્ન',r:'૫ મિનિટ',b:q(2)+L('<b>લૌકિક:</b> કારમાં વધારે સાનુકૂળતા પડે. પણ...','<b>આધ્યાત્મિક:</b> બધા ભક્તો ભેગા મળીને આનંદ કરે એ સ્વામીજીને બહુ ગમે.')},
 {n:2,t:'પ્રસંગ',r:'૫ મિનિટ',b:P('પ્રબોધસ્વામીજી અને બીજા ૪ સંતો, જૂના મંદિરે → ચાલતાં ચાલતાં ખેતરે → કૂવા પર બેસીને પારલે-જી બિસ્કિટ જમ્યા → સ્વામીજીને રિપોર્ટ આપ્યો.')+L('સ્વામીજી એટલા રાજી થયા કે જાણે આત્મીયતા સિદ્ધ કરી લીધી હોય.','ધારત તો પોતપોતાની રીતે એક્ટિવિટી કરી શક્યા હોત, પણ ભેગા થઈને આનંદ કર્યો.')+K('“મૂર્તિના સુખ કરતાં ભેગા મળીને જીવવાનો આનંદ કોટિ ગણો છે.”')},
 {n:2,t:'બીજો શું ફાયદો?',r:'૫ મિનિટ',b:L('થોડી તકલીફ પડે તો <b>દેહભાવ ઘસાય</b>.','ભેગા થઈએ એટલે <b>એકબીજાના સ્વભાવ ગમાડવા પડે</b>.','કોઈ મોડું આવે. કોઈ ના આવે. કોઈ ના પાડીને લાસ્ટ મોમેન્ટ પર કહે કે આવવું છે.','ભગવાનનું બળ લઈએ અને આત્મીયતાથી ઉઠાવ લઈએ.')+K('ભક્તોને પોતાના માનીએ અને આનંદમાં રહીએ તો સ્વામીજી રાજી થાય.')},last]},
Umeshbhai:{name:'ઉમેશભાઈ',cards:[
 {n:3,t:'તમારો પ્રશ્ન',r:'૫ મિનિટ',b:C('પ્રશ્ન દિગેશભાઈ સામે જોઈને પુછાશે. તમે વચ્ચે જોડાઓ:<br><b>'+J+'</b>')+q(3)+L('બેસવા મળે તો સારું. પણ ગાંઠ મારી દઈએ તો મહારાજ પ્રસંગ મૂકે.','“આગળ/પાછળ બેસો તો ચાલે?” “બીજી બસમાં જાવ તો ચાલે?”')},
 {n:3,t:'જવાબ આગળ',r:'૫ મિનિટ',b:L('સમૈયામાં જવાનું એક રીઝન: ભક્તોનાં દર્શન થાય, ગુણો જોઈ શકીએ, ગાઈ શકીએ.','જતાં પહેલાં જ કોઈ ભગતનો અભાવ લઈ લઈએ તો આનંદ રહે? સમૈયો માણી શકીએ? સ્વામીજીને ગમે?','એવું નથી કે મિત્ર સાથે નહીં બેસવું. પણ ના મળે તો પણ <b>કોઈનો અભાવ નથી લેવો</b>.')+K('સમૈયામાંથી આવીએ ત્યારે એટલીસ્ટ ૧૦ ભક્તોના ૧૦ ગુણો લઈને આવવું છે.')},
 {n:4,t:'તમારો પ્રશ્ન',r:'૫ મિનિટ',b:q(4)+K('બસ, એક તું રાજી થા.')+L('આ આખો સમૈયો સ્વામીજી કેવળ મારા માટે કરે છે.','<b>લૌકિક:</b> લાખો રૂપિયાનો ખર્ચો, ૩-૪ કલાકનો સમૈયો. એક મિનિટ પણ બગાડવી નથી. ફુલ ફોકસથી માણવો છે.')},
 {n:4,t:'જવાબ આગળ',r:'૫ મિનિટ',b:L('<b>આધ્યાત્મિક:</b> દરેક સમૈયાના આશીર્વાદ અલગ હોય.','સ્વામીજીનું લેસન પકડીને મંડી પડીએ તો એ ગુણ બક્ષિસમાં આપી દે.','સમૈયો એક તક છે, સ્વામીજીને રાજી કરવા માટેની.','આખા સમાજના ભક્તો આવે. દર્શન, સ્પર્શ, સેવા, સમાગમનો લાભ મળે.')+K('એક સેકન્ડ પણ બગાડવી નથી. આ લ્હાવો લઈ લેવો છે.')},last]},
Tejasbhai:{name:'તેજસભાઈ',cards:[
 {n:5,t:'તમારો પ્રશ્ન',r:'૫ મિનિટ',b:C('પ્રશ્ન ઉમેશભાઈ સામે જોઈને પુછાશે. તમે વચ્ચે જોડાઓ:<br><b>'+J+'</b>')+q(5)+L('જાગ્રત સાધક કહેવાય. આવો વિચાર આવવો એ જ મોટી વાત છે. <b>પણ...</b>')},
 {n:5,t:'જવાબ આગળ',r:'૫ મિનિટ',b:L('ઉમંગ નથી એટલે ઇમ્પોર્ટન્સ <b>જાણ્યું નથી</b>, <b>સમજ્યા નથી</b>, અથવા <b>વિશ્વાસ નથી</b>.','જાતે ના સમજ પડે તો ભગવદી પાસે જઈને સમજવું.')+T('સ્વામીની વાત','એવો મહિમા સમજવાનું કારણ તો એવા ભગવદીનો પ્રસંગ છે.')+K('મહિમા હોય તો ઉમંગ પ્રગટે.')},
 {n:6,t:'તમારો પ્રશ્ન',r:'૫ મિનિટ',b:q(6)+K('મહિમાથી...')+L('<b>કોનાં દર્શન?</b> ભગવાન અને ભક્તો. બંનેનાં.','મધ્ય ૧૩ પ્રમાણે અક્ષરધામની સભા છે.')+T('સ્વામીની વાતો','મેરુ જેટલાં પાપ કર્યાં હોય તો પણ આ સાધુના દર્શને બળી જાય છે.')},
 {n:6,t:'૧ સેકન્ડ પૂરતા દર્શન',r:'૫ મિનિટ',b:L('અનંત જન્મના પાપના ઓઘ ખતમ થઈ જાય.','હૈયાના જગતને કાઢી નાંખે.','ગોપીઓ: “તમારા ચરણારવિંદનો સ્પર્શ કર્યો ત્યારથી જગત ખારું ઝેર થઈ ગયું.”','અનંત બ્રહ્માંડોની સમૃદ્ધિ નહિવત્, વિષયો નરક જેવા લાગે.')+K('જગતની વિસ્મૃતિ થઈ જાય. એ સિવાય બીજું કાંઈ ન રહે.')},
 {n:6,t:'વચનામૃત સારંગપુર ૧',r:'વાંચવા માટે',b:'<div class="read">અને તે ભગવાનનું જે એક નિમેષમાત્રનું દર્શન તે ઉપર અનંત કોટિ બ્રહ્માંડનાં જે વિષયસુખ છે તે સર્વેને વારીફેરીને નાંખી દેઈએ અને ભગવાનના એક રોમમાં જેટલું સુખ રહ્યું છે તેટલું સુખ જો અનંત કોટિ બ્રહ્માંડનાં વિષયસુખ ભેળાં કરીએ તો પણ તેના કોટિમા ભાગની બરોબર પણ થાય નહીં.</div>'},
 {n:6,t:'વચનામૃત સારંગપુર ૧',r:'આગળ ચાલુ',b:'<div class="read s">અને જે ભગવાનનું અક્ષરધામ છે તેની આગળ બીજા જે દેવતાના લોક છે, તેને મોક્ષધર્મને વિષે નરક તુલ્ય કહ્યા છે. એવા જે ભગવાન તે મને પ્રકટ મળ્યા છે. તેને મૂકીને નરકના કુંડ જેવાં જે વિષયનાં સુખ તેને હું શું ઇચ્છું? અને વિષયસુખ તો કેવળ દુઃખરૂપ જ છે. એવી રીતે ભગવાનનું માહાત્મ્ય જાણવે કરીને વિષયની નિવૃત્તિ થાય છે. અને એવી રીતે જે આત્મજ્ઞાન અને પરમાત્માનું જ્ઞાન તેમાંથી જે વૈરાગ્ય પ્રકટે તે વૈરાગ્યે કરીને સર્વ વિષયસુખની વાસનાની નિવૃત્તિ થઈ જાય છે.</div>'},
 {n:7,t:'છેલ્લો પ્રશ્ન: તમારી લાઇન',r:'જવાબ: આશિષભાઈ',b:q(7)+C('બધા એકબીજાને જોઈશું... “તો આપણે કોને બોલાવીએ?” પછી તમે બોલશો:')+S('“૨ દિવસ પહેલાં આશિષભાઈએ મને ‘સમૈયો પોતાનો કેવી રીતે બનાવવો’ એના ઉપર વાત કરી હતી. તો આપણે એમને બોલાવીએ.”')}]}};
const css=`@page{size:210mm 148mm;margin:0}*{box-sizing:border-box;margin:0;padding:0}
body{font-family:"Nirmala UI","Shruti",sans-serif;color:#1c2340;font-size:16pt;line-height:1.5;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.c{width:210mm;height:148mm;padding:7mm 11mm;background:#fffdf8;position:relative;overflow:hidden;break-after:page;border-top:3mm solid #1f3a8a}.c:last-child{break-after:auto}
.h{display:flex;align-items:center;gap:4mm;margin-bottom:3.5mm}.n{width:13mm;height:13mm;border-radius:50%;background:#1f3a8a;color:#fff;font-weight:700;font-size:20pt;line-height:1;display:flex;align-items:center;justify-content:center}
.t{font-size:18pt;font-weight:700;color:#1f3a8a}.r{margin-left:auto;border:.5mm solid #c2570c;color:#c2570c;border-radius:20mm;padding:.5mm 4mm;font-weight:700;font-size:12pt}
.q{background:#eaf0ff;border-left:2mm solid #1f3a8a;padding:2.5mm 4.5mm;font-weight:700;font-size:13.5pt;margin-bottom:3mm;border-radius:0 3mm 3mm 0}
.say{background:#eaf0ff;border-left:2mm solid #1f3a8a;padding:4mm 5mm;font-weight:700;font-size:17pt;margin-bottom:3mm;border-radius:0 3mm 3mm 0}
ul{list-style:none;margin-bottom:2.5mm}li{position:relative;padding-left:7mm;margin-bottom:1.8mm}li:before{content:"";position:absolute;left:0;top:3mm;width:3mm;height:3mm;background:#c2570c;border-radius:50%}
.pr{background:#fff1de;border-left:1.6mm solid #c2570c;padding:2.5mm 4.5mm;margin-bottom:3mm;border-radius:0 3mm 3mm 0}.tag{background:#c2570c;color:#fff;font-size:11pt;border-radius:1.5mm;padding:.3mm 3mm;margin-right:3mm}
.key{border:.7mm solid #c2570c;color:#a84608;border-radius:3mm;padding:2.5mm 5mm;font-weight:700;font-size:17pt;text-align:center;margin-bottom:3mm}
.cue{border:.4mm dashed #1f3a8a;border-radius:3mm;padding:2mm 4.5mm;font-size:13pt;margin-bottom:3mm}
.note{font-size:12pt;font-weight:700;color:#1f3a8a;margin:3mm 0}.note i{display:block;height:9mm;border-bottom:.3mm solid #aab3cc}
.read{font-size:19pt;line-height:1.7}.read.s{font-size:16pt;line-height:1.62}
.w{zoom:1.17}
.f{position:absolute;left:11mm;right:11mm;bottom:3.5mm;display:flex;justify-content:space-between;font-size:9pt;color:#5b6178}`;
const run=a=>new Promise((ok,no)=>execFile(chrome,a,{maxBuffer:1e8,timeout:60000},(e,out)=>e?no(e):ok(out)));
Promise.all(Object.entries(sets).map(async([k,s])=>{
 const html=`<!DOCTYPE html><html lang="gu"><head><meta charset="utf-8"><title>RE:INCARNATE – ${s.name}</title><style>${css}</style></head><body>`+
 s.cards.map((c,i)=>`<div class="c"><div class="h"><div class="n">${gu(c.n)}</div><div class="t">${c.t}</div><div class="r">${c.r}</div></div><div class="w">${c.b}</div><div class="f"><span><b>${s.name}</b> · RE:INCARNATE</span><span>કાર્ડ ${gu(i+1)}/${gu(s.cards.length)}</span></div></div>`).join('')+
 `<script>document.querySelectorAll('.c').forEach(p=>{const f=p.querySelector('.f');let m=0;[...p.children].forEach(c=>{if(c!==f)m=Math.max(m,c.getBoundingClientRect().bottom)});p.dataset.room=Math.round(f.getBoundingClientRect().top-m)})</script></body></html>`;
 const h=path.join(tmp,k+'.html');fs.writeFileSync(h,html);
 const u=pathToFileURL(h).href,b=['--headless=new','--disable-gpu','--user-data-dir='+path.join(tmp,"prof-"+k)];
 const dom=await run([...b,'--dump-dom',u]);
 console.log(k,[...dom.matchAll(/data-room="(-?\d+)"/g)].map(m=>m[1]).join(' '));
 await run([...b,'--no-pdf-header-footer','--print-to-pdf='+path.join(__dirname,`RE-INCARNATE-Cards-${k}.pdf`),u]);
 await run([...b,'--hide-scrollbars',`--window-size=794,${Math.ceil(s.cards.length*559.37)}`,'--screenshot='+path.join(tmp,k+'.png'),u]);
})).catch(e=>{console.error(e.message);process.exit(1)});
