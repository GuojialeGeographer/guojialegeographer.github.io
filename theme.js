// 白天和夜晚。点过按钮就记住（localStorage.theme），没点过就跟着系统走。第一次定色在每页开头，见 build.mjs
(()=>{const r=document.documentElement,b=document.querySelector('.dn'),sys=matchMedia('(prefers-color-scheme:dark)'),calm=matchMedia('(prefers-reduced-motion:reduce)'),zh=r.lang.startsWith('zh'),bar=document.querySelector('meta[name=theme-color]');
 const saved=()=>{try{const t=localStorage.theme;return t==='dark'||t==='light'?t:''}catch{return ''}},want=()=>saved()||(sys.matches?'dark':'light');
 const label=()=>{const d=r.dataset.theme==='dark',s=zh?(d?'换成白天':'换成夜晚'):(d?'Switch to day':'Switch to night');b.setAttribute('aria-label',s);b.title=s;bar.content=d?'#0F1822':'#FAFBFD'};
 const apply=t=>{r.dataset.theme=t;label();dispatchEvent(new CustomEvent('theme',{detail:t}))};
 const turn=(t,sweep)=>{if(r.dataset.theme===t)return;if(!sweep||calm.matches||!document.startViewTransition)return apply(t);
  r.classList.add('sweep');document.startViewTransition(()=>apply(t)).finished.finally(()=>r.classList.remove('sweep'))};
 document.querySelector('.lang')?.addEventListener('click',()=>{try{localStorage.lang=zh?'en':'zh'}catch{}}); // 记住选过的语言，见 build.mjs 的 WANT
 if(!b)return;b.hidden=false;label();
 b.addEventListener('click',()=>{const t=r.dataset.theme==='dark'?'light':'dark';try{localStorage.theme=t}catch{}turn(t,true)});
 sys.addEventListener('change',()=>turn(want()));addEventListener('storage',e=>{if(e.key==='theme'||e.key===null)turn(want())});addEventListener('pageshow',e=>{if(e.persisted)turn(want())})})();
