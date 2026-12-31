// One two-sided A5 card per person: page 1 = front graphic, page 2 = content. Usage: node build-single.cjs <tempDir>
const fs=require('fs'),path=require('path'),{execFile}=require('child_process'),{pathToFileURL}=require('url');
const tmp=process.argv[2],chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
const L=(...a)=>'<ul>'+a.map(x=>`<li>${x}</li>`).join('')+'</ul>';
const H=(n,t)=>`<div class="h"><span class="n">${n}</span><b>${t}</b></div>`;
const K=t=>`<div class="key">${t}</div>`, C=t=>`<div class="cue">${t}</div>`;
const J='“અમીરસભાઈ, આનો જવાબ હું તમને આપું...”';
const R=(n,q,w,c='')=>`<div class="row"><span class="n">${n}</span><div class="rq">${q}${c?`<small>${c}</small>`:''}</div><b class="w">${w}</b></div>`;
const end=C('<b>છેલ્લો પ્રશ્ન:</b> બધા એકબીજાને જોઈશું... જાણે ખબર નથી. તેજસભાઈ આશિષભાઈનું નામ આપશે. એક જણ બીજી ચેર લઈ આવશે.');
const P={
Amirasbhai:['અમીરસભાઈ',
 C('<b>શરૂઆત</b> તમે કરશો → પછી દિગેશભાઈને પ્રશ્ન ૧<br><b>દરેક જવાબ પછી:</b> “ઓહ, અચ્છા...” + ટેકઅવે નોંધ → આગળનો પ્રશ્ન')+
 R('૧','સમૈયામાં તો આવવું છે, પણ દૂર બહુ છે. તકલીફ પડે. બીજે દિવસે જોબ જવાનું હોય. અમે તો દર વખતે આવીએ જ છીએ.','દિગેશભાઈ')+
 R('૨','બસમાં નથી આવવું. બહુ વાર લાગે. કારમાં આવીશું. બસમાં કેમ આવવું જોઈએ? શું ફાયદો?','દિગેશભાઈ')+
 R('૩','બસમાં તો આવીશ, પણ હું તો આમની સાથે જ બેસીશ.','ઉમેશભાઈ','દિગેશભાઈ સામે જોઈને પૂછો, ઉમેશભાઈ જોડાશે')+
 R('૪','સમૈયામાં કઈ ભાવના સાથે જવું?','ઉમેશભાઈ')+
 R('૫','સમૈયામાં જઈએ તો છીએ દર વખતે, પણ રૂટિન થઈ ગયું છે. એવો કોઈ ઉમંગ નથી.','તેજસભાઈ','ઉમેશભાઈ સામે જોઈને પૂછો, તેજસભાઈ જોડાશે')+
 R('૬','દર્શન કેવી રીતે કરવાં?','તેજસભાઈ')+
 R('૭','સમૈયાને માણવો કેવી રીતે? પોતાનો કેવી રીતે બનાવવો?','આશિષભાઈ','બધા એકબીજાને જોશે, તેજસભાઈ નામ આપશે')+
 K('“આશિષભાઈને પ્રાર્થના... આ પ્રશ્નનો જવાબ આપવા માટે આગળ પધારે.”')],
Digeshbhai:['દિગેશભાઈ',
 H('૧','સમૈયામાં આવવું છે, પણ દૂર બહુ છે')+
 L('લૌકિક રીતે કંઈ ખોટું નથી. સાચી વાત છે. <b>પણ...</b>','યો. મહારાજ: ૨૫,૦૦૦/- નો નફો છોડીને એક સભા ભરવી.','વીકલી સભા વર્ષમાં <b>૫૨</b>, સમૈયો <b>એક જ વાર</b>. બધા ભક્તોનાં એકસાથે દર્શન.','<b>પ્રસંગ:</b> ગઢડીના શેઠ, ૬૦ ગામના હરિભક્તોનું લિસ્ટ.','<b>લૌકિક:</b> મેડિકલ ઇમરજન્સીમાં તકલીફ સહન કરીએ જ છીએ.')+
 H('૨','બસમાં કેમ આવવું જોઈએ? શું ફાયદો?')+
 L('<b>લૌકિક:</b> કારમાં વધારે સાનુકૂળતા. <b>પણ...</b>','ભક્તો ભેગા મળીને આનંદ કરે એ સ્વામીજીને બહુ ગમે.','<b>પ્રસંગ:</b> પ્રબોધસ્વામીજી + ૪ સંતો, ખેતરે, કૂવા પર પારલે-જી બિસ્કિટ. રિપોર્ટથી સ્વામીજી ખૂબ રાજી.')+
 K('“મૂર્તિના સુખ કરતાં ભેગા મળીને જીવવાનો આનંદ કોટિ ગણો છે.”')+
 L('તકલીફ પડે તો દેહભાવ ઘસાય. એકબીજાના સ્વભાવ ગમાડવા પડે.','ભગવાનનું બળ, આત્મીયતાથી ઉઠાવ, ભક્તોને પોતાના માનીએ → સ્વામીજી રાજી.')+end],
Umeshbhai:['ઉમેશભાઈ',
 H('૩','બસમાં તો આવીશ, પણ હું તો આમની સાથે જ બેસીશ')+
 C('પ્રશ્ન દિગેશભાઈને પુછાશે, તમે જોડાઓ: <b>'+J+'</b>')+
 L('બેસવા મળે તો સારું. પણ ગાંઠ મારીએ તો મહારાજ પ્રસંગ મૂકે.','“આગળ/પાછળ બેસો તો ચાલે?” “બીજી બસમાં જાવ તો ચાલે?”','સમૈયામાં ભક્તોનાં દર્શન થાય, ગુણો જોઈ શકીએ, ગાઈ શકીએ.','પહેલાં જ અભાવ લઈએ તો આનંદ રહે? સ્વામીજીને ગમે?','મિત્ર સાથે બેસવા ના મળે તો પણ <b>કોઈનો અભાવ નથી લેવો</b>.')+
 K('૧૦ ભક્તોના ૧૦ ગુણો લઈને આવવું છે.')+
 H('૪','સમૈયામાં કઈ ભાવના સાથે જવું?')+K('બસ, એક તું રાજી થા.')+
 L('આ આખો સમૈયો સ્વામીજી કેવળ મારા માટે કરે છે.','<b>લૌકિક:</b> લાખો રૂપિયાનો ખર્ચો, ૩-૪ કલાક. એક મિનિટ પણ બગાડવી નથી.','<b>આધ્યાત્મિક:</b> લેસન પકડીને મંડી પડીએ તો સ્વામીજી એ ગુણ બક્ષિસમાં આપી દે.','સમૈયો એક તક છે. દર્શન, સ્પર્શ, સેવા, સમાગમનો લ્હાવો લઈ લેવો છે.')+end],
Tejasbhai:['તેજસભાઈ',
 H('૫','સમૈયો રૂટિન થઈ ગયો છે, કોઈ ઉમંગ નથી')+
 C('પ્રશ્ન ઉમેશભાઈને પુછાશે, તમે જોડાઓ: <b>'+J+'</b>')+
 L('જાગ્રત સાધક કહેવાય. આવો વિચાર આવવો એ જ મોટી વાત. <b>પણ...</b>','ઇમ્પોર્ટન્સ જાણ્યું નથી, સમજ્યા નથી, અથવા વિશ્વાસ નથી.','ભગવદી પાસે જઈને સમજવું. <b>સ્વામીની વાત:</b> મહિમા સમજવાનું કારણ એવા ભગવદીનો પ્રસંગ.')+
 K('મહિમા હોય તો ઉમંગ પ્રગટે.')+
 H('૬','દર્શન કેવી રીતે કરવાં? <span class="o">મહિમાથી...</span>')+
 L('ભગવાન અને ભક્તો, બંનેનાં. મધ્ય ૧૩: અક્ષરધામની સભા.','<b>સ્વામીની વાતો:</b> મેરુ જેટલાં પાપ પણ આ સાધુના દર્શને બળી જાય.','<b>૧ સેકન્ડનાં દર્શન:</b> અનંત જન્મના પાપ ખતમ, હૈયાનું જગત નીકળી જાય.','<b>ગોપીઓ:</b> ચરણારવિંદનો સ્પર્શ કર્યો ત્યારથી જગત ખારું ઝેર થઈ ગયું.','<b>સારંગપુર ૧:</b> એક નિમેષમાત્રના દર્શન ઉપર અનંત કોટિ બ્રહ્માંડનાં વિષયસુખ વારીફેરીને નાંખી દેઈએ.')+
 H('૭','છેલ્લો પ્રશ્ન: તમારી લાઇન')+
 K('“૨ દિવસ પહેલાં આશિષભાઈએ મને ‘સમૈયો પોતાનો કેવી રીતે બનાવવો’ એના ઉપર વાત કરી હતી. તો આપણે એમને બોલાવીએ.”')]};
const wave=[9,16,26,38,24,44,30,18,34,22,12];
const bars=(x,d)=>wave.slice(0,5).map((h,i)=>`<rect x="${x+d*i*4.8-1.3}" y="${84-h*(1-i*.085)/2}" width="2.6" height="${h*(1-i*.085)}" rx="1.3" fill="${i%2?'#c2570c':'#1f3a8a'}"/>`).join('');
const rays=[...Array(24)].map((_,i)=>{const a=i*Math.PI/12,r=i%2?43:45;return i%12===0?"":`<line x1="${74+39.5*Math.cos(a)}" y1="${84+39.5*Math.sin(a)}" x2="${74+r*Math.cos(a)}" y2="${84+r*Math.sin(a)}"/>`}).join('');
const front=n=>`<section class="p front"><svg viewBox="0 0 148 210">
<circle cx="74" cy="84" r="36" fill="#f9b04a"/><g stroke="#c2570c" stroke-width="1.1" stroke-linecap="round" opacity=".55">${rays}</g>
${bars(119,1)}${bars(29,-1)}
<g><rect x="62" y="58" width="24" height="40" rx="12" fill="#1f3a8a"/><g stroke="#fffdf8" stroke-width="1.5" stroke-linecap="round"><path d="M67 70H81M67 76H81M67 82H81"/></g>
<path d="M56 84v3a18 18 0 0 0 36 0v-3" fill="none" stroke="#1f3a8a" stroke-width="3" stroke-linecap="round"/><path d="M74 105v9M64 115h20" stroke="#1f3a8a" stroke-width="3" stroke-linecap="round"/></g>
<path d="M0 181Q38 167 74 178T148 174V210H0Z" fill="#1f3a8a"/><path d="M0 191Q40 178 80 188T148 184V210H0Z" fill="#c2570c"/><path d="M0 200Q40 189 80 198T148 194V210H0Z" fill="#f59e2e"/></svg>
<h1>RE:<span>INCARNATE</span></h1><div class="s">Same Life. New Consciousness.</div><div class="nm">${n}</div><div class="b">A Hariprabodham Yuva Podcast</div></section>`;
const css=`@page{size:148mm 210mm;margin:0}*{box-sizing:border-box;margin:0;padding:0}body{font-family:"Nirmala UI","Shruti",sans-serif;color:#1c2340;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.p{width:148mm;height:210mm;position:relative;overflow:hidden;background:#fffdf8;break-after:page}.p:last-child{break-after:auto}
.front{background:#fff8ea;text-align:center}.front svg{position:absolute;inset:0;width:100%;height:100%}.front>:not(svg){position:absolute;left:0;right:0}
h1{top:12mm;font-size:36pt;color:#1f3a8a;line-height:1.1}h1 span{color:#c2570c}.s{top:29mm;font-size:14.5pt;font-weight:700}
.nm{top:138mm;font-size:30pt;font-weight:700;color:#1f3a8a;line-height:1.3}.b{top:155mm;font-size:12pt;font-weight:700;color:#a84608}
.back{padding:8mm 9mm;border-top:3mm solid #1f3a8a}.top{display:flex;justify-content:space-between;align-items:baseline;color:#1f3a8a;font-size:15pt;font-weight:700;margin-bottom:2mm}.top span{font-size:9.5pt;color:#5b6178}
.x{font-size:10pt;line-height:1.45}.h{display:flex;align-items:center;gap:.5em;background:#eaf0ff;border-radius:.5em;padding:.3em .5em;margin:.55em 0 .4em;font-size:1.08em;color:#1f3a8a}.o{color:#a84608}
.n{flex:none;width:1.65em;height:1.65em;border-radius:50%;background:#1f3a8a;color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center;line-height:1}
ul{list-style:none;margin:.2em 0}li{position:relative;padding-left:1.05em;margin-bottom:.22em}li:before{content:"";position:absolute;left:.1em;top:.52em;width:.45em;height:.45em;border-radius:50%;background:#c2570c}
.key{border:.5mm solid #c2570c;background:#fff1de;color:#a84608;border-radius:.5em;padding:.3em .7em;font-weight:700;text-align:center;margin:.4em 0}
.cue{border:.35mm dashed #1f3a8a;border-radius:.5em;padding:.3em .7em;margin:.4em 0}
.row{display:flex;gap:.6em;align-items:center;border-bottom:.25mm solid #dcd6c8;padding:.38em 0}.rq{flex:1;font-weight:700}.rq small{display:block;font-weight:400;font-size:.88em;color:#a84608}.w{flex:none;color:#1f3a8a;border:.3mm solid #1f3a8a;border-radius:2em;padding:.05em .7em;font-size:.88em}`;
const fit=`{const x=document.querySelector('.x'),b=document.querySelector('.back'),lim=()=>b.getBoundingClientRect().bottom-26;let f=10;while(f<17){x.style.fontSize=(f+.1)+'pt';if(x.getBoundingClientRect().bottom>lim())break;f+=.1}x.style.fontSize=f+'pt';x.dataset.fit=f.toFixed(1)+'pt/'+Math.round(lim()-x.getBoundingClientRect().bottom)}`;
const run=a=>new Promise((ok,no)=>execFile(chrome,a,{maxBuffer:1e8,timeout:60000},(e,o)=>e?no(e):ok(o)));
Promise.all(Object.entries(P).map(async([k,[n,b]])=>{
 const h=path.join(tmp,'single-'+k+'.html');
 fs.writeFileSync(h,`<!DOCTYPE html><html lang="gu"><head><meta charset="utf-8"><title>RE:INCARNATE – ${n}</title><style>${css}</style></head><body>${front(n)}<section class="p back"><div class="top">${n}<span>RE:INCARNATE</span></div><div class="x">${b}</div></section><script>${fit}</script></body></html>`);
 const u=pathToFileURL(h).href,a=['--headless=new','--disable-gpu','--user-data-dir='+path.join(tmp,'sp-'+k)];
 console.log(k,(await run([...a,'--dump-dom',u])).match(/data-fit="([^"]+)"/)?.[1]);
 await run([...a,'--no-pdf-header-footer','--print-to-pdf='+path.join(__dirname,`RE-INCARNATE-QCard-${k}.pdf`),u]);
 await run([...a,'--hide-scrollbars','--force-device-scale-factor=1.5','--window-size=560,1588','--screenshot='+path.join(tmp,'single-'+k+'.png'),u]);
})).catch(e=>{console.error(e.message);process.exit(1)});
