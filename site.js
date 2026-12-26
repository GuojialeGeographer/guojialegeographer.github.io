// 内页的小交互。没有脚本时，图片链接直接打开大图，摘要用原生折叠，照片对比停在中间。
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
// 复制 BibTeX
$$('[data-copy]').forEach(b=>b.onclick=async()=>{const t=b.textContent;try{await navigator.clipboard.writeText(b.parentNode.querySelector('pre').textContent);b.textContent=b.dataset.copy;setTimeout(()=>b.textContent=t,1600)}catch{const r=document.createRange();r.selectNodeContents(b.parentNode.querySelector('pre'));const s=getSelection();s.removeAllRanges();s.addRange(r)}});
const EN=document.documentElement.lang==='en',CALM=matchMedia('(prefers-reduced-motion: reduce)').matches;
// 看大图：滚轮、双指、点击或按钮放大，拖动查看；data-g 相同的是一组，可以左右翻
const big=$$('a[data-big]');if(big.length&&window.HTMLDialogElement){
 const W=EN?{o:'Zoom out',i:'Zoom in',p:'Previous',n:'Next',x:'Close'}:{o:'缩小',i:'放大',p:'上一幅',n:'下一幅',x:'关闭'},d=document.createElement('dialog');d.className='zm';
 d.innerHTML='<div class="st"><img alt="" draggable="false"></div><p><span></span></p>';document.body.append(d);const st=$('.st',d),im=$('img',d),bar=$('p',d),pct=document.createElement('output'),B={};
 for(const k of ['p','n','o','i','x']){const b=B[k]=document.createElement('button');b.type='button';b.textContent=W[k];bar.append(b);if(k==='o')bar.append(pct)}
 let set=[],k=0,w=1,h=1,s=1,x=0,y=0,nat=0,far=false;const P=new Map();
 const max=()=>Math.max(4,nat/w*1.5),put=()=>{const X=Math.max(0,(w*s-st.clientWidth)/2),Y=Math.max(0,(h*s-st.clientHeight)/2);x=Math.max(-X,Math.min(X,x));y=Math.max(-Y,Math.min(Y,y));im.style.transform=`translate(${x}px,${y}px) scale(${s})`;st.classList.toggle('z',s>1.001);pct.textContent=Math.round(s*100)+'%';B.o.disabled=s<=1.001;B.i.disabled=s>=max()-.001};
 const zoom=(t,cx=0,cy=0)=>{t=Math.max(1,Math.min(max(),t));x=cx-(cx-x)*t/s;y=cy-(cy-y)*t/s;s=t;put()},at=e=>{const q=st.getBoundingClientRect();return [e.clientX-q.left-q.width/2,e.clientY-q.top-q.height/2]};
 const fit=()=>{const t=$('img',set[k]),r=im.complete&&im.naturalWidth?im.naturalWidth/im.naturalHeight:(t.naturalWidth||3)/(t.naturalHeight||2);nat=im.complete&&im.naturalWidth||0;w=Math.min(st.clientWidth,st.clientHeight*r,nat||1e9);h=w/r;im.style.cssText+=`;width:${w}px;height:${h}px;left:calc(50% - ${w/2}px);top:calc(50% - ${h/2}px)`;put()};
 const show=j=>{k=(j+set.length)%set.length;const a=set[k],t=$('img',a);s=1;x=y=0;im.style.background=`#fff url("${t.currentSrc||t.src}") center/contain no-repeat`;im.src=a.href;im.alt=t.alt;$('span',d).replaceChildren(...((set.length>1?`${k+1} / ${set.length}　`:'')+a.dataset.big).split('₂').flatMap((v,i)=>{if(!i)return [v];const e=document.createElement('sub');e.textContent='2';return [e,v]}));fit()};
 im.onload=()=>{im.style.background='#fff';fit()};
 big.forEach(a=>a.onclick=e=>{if(e.metaKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();set=a.dataset.g?big.filter(b=>b.dataset.g===a.dataset.g):[a];B.p.hidden=B.n.hidden=set.length<2;d.showModal();show(set.indexOf(a));B.x.focus({preventScroll:true})});
 B.p.onclick=()=>show(k-1);B.n.onclick=()=>show(k+1);B.i.onclick=()=>zoom(s*1.5);B.o.onclick=()=>zoom(s/1.5);B.x.onclick=()=>d.close();
 st.addEventListener('wheel',e=>{e.preventDefault();zoom(s*Math.exp(-e.deltaY*(e.ctrlKey?.01:.0022)*(e.deltaMode?16:1)),...at(e))},{passive:false});
 st.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button)return;st.setPointerCapture(e.pointerId);P.set(e.pointerId,{x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,on:e.target===im});if(P.size===1)far=false;else far=true;st.classList.add('d')});
 st.addEventListener('pointermove',e=>{const a=P.get(e.pointerId);if(!a)return;const o=[...P.entries()].find(([i])=>i!==e.pointerId)?.[1];
  if(o){const r0=Math.hypot(a.x-o.x,a.y-o.y),r1=Math.hypot(e.clientX-o.x,e.clientY-o.y),m=at({clientX:(e.clientX+o.x)/2,clientY:(e.clientY+o.y)/2});x+=(e.clientX-a.x)/2;y+=(e.clientY-a.y)/2;if(r0>8)zoom(s*r1/r0,...m)}
  else{if(!far&&Math.hypot(e.clientX-a.x0,e.clientY-a.y0)<6)return;far=true;x+=e.clientX-a.x;y+=e.clientY-a.y;put()}a.x=e.clientX;a.y=e.clientY});
 const up=(e,ok)=>{const a=P.get(e.pointerId);P.delete(e.pointerId);if(!P.size)st.classList.remove('d');if(!a||P.size||!ok)return;const dx=e.clientX-a.x0,dy=e.clientY-a.y0;
  if(!far)return a.on?(s>1.001?zoom(1):zoom(Math.min(2.5,max()),...at(e))):d.close();if(s<=1.001&&set.length>1&&e.pointerType!=='mouse'&&Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)show(k+(dx<0?1:-1))};
 st.addEventListener('pointerup',e=>up(e,true));st.addEventListener('pointercancel',e=>up(e,false));
 d.addEventListener('keydown',e=>{const m={'+':()=>zoom(s*1.5),'=':()=>zoom(s*1.5),'-':()=>zoom(s/1.5),'0':()=>zoom(1)}[e.key],v={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];if(m){e.preventDefault();m()}else if(v){e.preventDefault();if(s>1.001){x+=v[0]*90;y+=v[1]*90;put()}else if(v[0]&&set.length>1)show(k-v[0])}});
 addEventListener('resize',()=>{if(d.open)fit()});d.addEventListener('close',()=>{P.clear();im.removeAttribute('src')})}
// 念名字：有录音放录音，没有就用电脑里自带的中文语音，不联网。两样都没有时不显示喇叭
$$('.hear').forEach(b=>{const src=b.dataset.src;if(src){const a=new Audio;a.preload='none';b.hidden=false;a.onplay=()=>b.classList.add('on');a.onpause=a.onended=()=>b.classList.remove('on');b.onclick=()=>{a.src||=src;a.currentTime=0;a.play().catch(()=>b.hidden=true)};return}
 const S=window.speechSynthesis;if(!S)return;const pick=()=>{const v=S.getVoices().filter(v=>/^zh[-_](CN|Hans)/i.test(v.lang)&&v.localService);return v.find(v=>/tingting|婷婷|xiaoxiao|yaoyao|huihui/i.test(v.name))||v[0]},see=()=>{if(pick())b.hidden=false};see();S.addEventListener?.('voiceschanged',see);
 b.onclick=()=>{const u=new SpeechSynthesisUtterance('郭家乐');u.voice=pick();u.lang='zh-CN';u.rate=.8;u.onstart=()=>b.classList.add('on');u.onend=u.onerror=()=>b.classList.remove('on');S.cancel();S.speak(u)}});
// 地图和列表对着看：指到一处，另一边也亮起来
$$('[data-link]').forEach(r=>{const A=$$('[data-n]',r);let on='';const set=n=>{if(n===on)return;on=n;A.forEach(e=>e.classList.toggle('hl',e.dataset.n===n))};r.addEventListener('pointerover',e=>{if(e.pointerType==='mouse')set(e.target.closest('[data-n]')?.dataset.n||'')});r.addEventListener('pointerleave',()=>set(''));r.addEventListener('click',e=>{const n=e.target.closest('[data-n]')?.dataset.n;if(n)set(n)})});
// 学术历程：第一次看到时，把路线一段段画出来
const jm=$('.jm svg');if(jm&&!CALM){jm.classList.add('wait');new IntersectionObserver((e,o)=>{if(!e[0].isIntersecting)return;o.disconnect();jm.classList.replace('wait','go')},{threshold:.45}).observe(jm)}
// 同一位置换图：希腊的三种污染物
$$('.sw').forEach(f=>{const a=$('a',f),i=$('img',f),V=JSON.parse(f.dataset.views),B=$$('.ctl button',f),C=$$('.caps>span',f);B.forEach((b,n)=>b.onclick=()=>{[i.src,a.href,i.alt,a.dataset.big]=V[n];B.forEach((x,m)=>x.setAttribute('aria-pressed',m===n));C.forEach((x,m)=>x.classList.toggle('on',m===n))})});
// 左右对比：PyRestore 的照片与识别结果，水墨图的山形与成稿
const c=$('.cmp');if(c){const r=$('input',c),set=()=>c.style.setProperty('--x',r.value+'%');r.oninput=set;const [a,b]=$$('img',c),S=JSON.parse(c.dataset.shots),v=$$('.val b',c.parentElement),K=$$('.ctl button',c.parentElement);
 K.forEach((k,i)=>k.onclick=()=>{K.forEach(x=>x.setAttribute('aria-pressed',x===k));const s=S[i];a.src=s.a;b.src=s.b;a.alt=s.alt;v.forEach((e,j)=>e.textContent=s.v[j].toFixed(3))});
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)new IntersectionObserver((e,o)=>{if(!e[0].isIntersecting)return;o.disconnect();let t0;const run=t=>{t0??=t;const p=Math.min(1,(t-t0)/1500);if(c.dataset.touched)return;r.value=52-26*Math.sin(p*Math.PI*2)*(1-p);set();if(p<1)requestAnimationFrame(run)};requestAnimationFrame(run)},{threshold:.6}).observe(c);r.onpointerdown=()=>c.dataset.touched=1;
 // 触屏：先看手指往哪边走。横着走才拖分界线，竖着走照常翻页
 let g=null;const mv=e=>{const q=c.getBoundingClientRect();r.value=Math.max(0,Math.min(100,(e.clientX-q.left)/q.width*100));set()};
 c.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;c.dataset.touched=1;g={x:e.clientX,y:e.clientY,on:false}});
 c.addEventListener('pointermove',e=>{if(!g)return;const dx=Math.abs(e.clientX-g.x),dy=Math.abs(e.clientY-g.y);if(!g.on&&dx>6&&dx>dy){g.on=true;c.setPointerCapture(e.pointerId)}if(g.on)mv(e)});
 for(const k of ['pointerup','pointercancel'])c.addEventListener(k,()=>g=null)}
// 书架：说明跟着书走
const said=$('.said b');if(said){const t=said.textContent;$$('.shelf a').forEach(a=>{const on=()=>said.textContent=a.dataset.say,off=()=>said.textContent=t;a.onpointerenter=on;a.onfocus=on;a.onpointerleave=off;a.onblur=off})}
// 小屏默认收起目录，选完一章也收起；翻过目录后右下角出现回目录的按钮
const toc=$('.toc');if(toc){const small=()=>innerWidth<=1060,back=$('.totoc');if(small())toc.open=false;$$('a',toc).forEach(a=>a.addEventListener('click',()=>{if(small())toc.open=false}));
 back.onclick=e=>{e.preventDefault();toc.open=true;toc.scrollIntoView();$('summary',toc).focus({preventScroll:true})};
 new IntersectionObserver(e=>back.classList.toggle('on',!e[0].isIntersecting&&e[0].boundingClientRect.top<0)).observe(toc)}
// 手册的清单：勾选记在读者自己的浏览器里，同一条在各处同步
const tk=$$('.tk input');if(tk.length){const K='manual-ticks',get=()=>{try{return new Set(JSON.parse(localStorage[K]||'[]'))}catch{return new Set()}},put=s=>{try{localStorage[K]=JSON.stringify([...s])}catch{}};
 const show=()=>{const s=get();tk.forEach(i=>i.checked=s.has(i.dataset.k));const c=$('.tkn');if(c)c.textContent=`已勾 ${tk.filter(i=>i.checked).length} / ${tk.length} 条。`};
 tk.forEach(i=>i.onchange=()=>{const s=get();s[i.checked?'add':'delete'](i.dataset.k);put(s);const c=$('.tkn');if(c)show();else tk.forEach(j=>{if(j.dataset.k===i.dataset.k)j.checked=i.checked})});
 const x=$('.clr');if(x)x.onclick=()=>{if(confirm('把手册里打过的勾全部清空？')){put(new Set());show()}};addEventListener('pageshow',show);show()}
// 长目录：让当前这一章露出来
const on=$('.toc .on');if(on&&innerWidth>1060){const b=on.closest('.toc');b.scrollTop=Math.max(0,on.offsetTop-b.offsetTop-60)}
// 侧栏标出正在读的那一节
if(toc){const L=$$('a[href^="#"]',toc).map(a=>[a,document.getElementById(decodeURIComponent(a.hash.slice(1)))]).filter(x=>x[1]);let cur=null,wait=0;
 const mark=()=>{wait=0;if(innerWidth<=1060)return;let k=null;for(const x of L){if(x[1].getBoundingClientRect().top<=130)k=x[0];else break}if(k===cur)return;cur?.removeAttribute('aria-current');cur=k;if(!k)return;k.setAttribute('aria-current','location');const t=k.offsetTop;if(t<toc.scrollTop+70||t>toc.scrollTop+toc.clientHeight-70)toc.scrollTop=t-toc.clientHeight/2};
 if(L.length>1){addEventListener('scroll',()=>{wait||=requestAnimationFrame(mark)},{passive:true});mark()}}
// 搜手册：词用空格隔开，都要出现；标题里有的排前面
$$('.sr').forEach(f=>{f.hidden=false;const q=$('input',f),ul=$('.srl',f),st=$('.srs',f),H=s=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt()+';'),n=(s,x)=>s.split(x).length-1;let D;
 const run=async()=>{const v=q.value.trim().toLowerCase();f.classList.toggle('on',!!v);if(!v){ul.innerHTML=st.textContent='';return}
  try{D||=await(await fetch(f.dataset.base+'search.json')).json()}catch{st.textContent='没能载入搜索，可以打开“整本放在一页”再查找';return}
  if(q.value.trim().toLowerCase()!==v)return;
  const w=[...new Set(v.split(/\s+/))],re=new RegExp('('+w.map(x=>H(x).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')','gi'),m=s=>H(s).replace(re,'<mark>$1</mark>');
  const R=D.map(([u,c,h,t])=>{const a=(c+' '+h).toLowerCase(),b=t.toLowerCase();if(!w.every(x=>a.includes(x)||b.includes(x)))return;
   const p=w.map(x=>b.indexOf(x)).filter(i=>i>=0),i=Math.max(0,(p.length?Math.min(...p):0)-12);
   return {u,c,h,t:(i?'…':'')+t.slice(i,i+60)+(t.length>i+60?'…':''),s:w.reduce((s,x)=>s+n(h.toLowerCase(),x)*30+n(c.toLowerCase(),x)*12+Math.min(6,n(b,x)),0)}}).filter(Boolean).sort((a,b)=>b.s-a.s);
  st.textContent=R.length?`找到 ${R.length} 处${R.length>12?'，先列 12 处':''}`:'没有找到，换个词试试';
  ul.innerHTML=R.slice(0,12).map(r=>`<li><a href="${f.dataset.base+r.u}"><b>${m(r.h||r.c)}</b>${r.h?`<small>${m(r.c)}</small>`:''}<span>${m(r.t)}</span></a></li>`).join('')};
 q.addEventListener('input',e=>{if(!e.isComposing)run()});q.addEventListener('compositionend',run);q.addEventListener('search',run);
 f.onsubmit=e=>{e.preventDefault();$('a',ul)?.click()};if(q.value)run()});
// 切换语言时留在同一节；笔记两种语言的章节不同，不带
const la=$('.lang');if(la&&!document.body.classList.contains('reading'))la.addEventListener('click',()=>{if(location.hash)la.hash=location.hash});
// 从英文站点进来的人，提示这篇只有中文
const only=$('.only');if(only&&/\/en\//.test(document.referrer))only.hidden=false;
