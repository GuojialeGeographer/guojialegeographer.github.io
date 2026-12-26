// 首页地球。着色器：真实高程（NASA Blue Marble 地形）+ 太阳方向，算出山影、昼夜和晨昏线。只画海岸线，不画国界。
const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;
const FRAG_SRC = `
precision highp float;
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform vec2 u_rot;
uniform vec2 u_sun;
uniform vec2 u_texel;
uniform float u_px;
uniform float u_hasTerrain;

const float PI = 3.141592653589793;
const float TWO_PI = 6.283185307179586;

vec3 sampleMap(float lon, float lat) {
  float u = fract(lon / TWO_PI + 0.5);
  float v = clamp(0.5 - lat / PI, 0.001, 0.999);
  return texture2D(u_tex, vec2(u, v)).rgb;
}

void main() {
  float x = v_uv.x;
  float y = v_uv.y;
  float r2 = x * x + y * y;
  float r = sqrt(r2);

  float edgeAA = 1.0 - smoothstep(1.0 - u_px * 1.5, 1.0 + u_px * 0.6, r);
  if (edgeAA <= 0.001) discard;

  float z = sqrt(max(0.0, 1.0 - r2));
  float cLat = cos(u_rot.y);
  float sLat = sin(u_rot.y);
  float x1 = x;
  float y1 = y * cLat + z * sLat;
  float z1 = -y * sLat + z * cLat;

  float lat = asin(clamp(y1, -1.0, 1.0));
  float lon = atan(x1, z1) + u_rot.x;

  vec3 m = sampleMap(lon, lat);
  float elev = m.r * u_hasTerrain;
  float land = smoothstep(0.32, 0.68, m.g);
  float srDetail = m.b;

  float cl = cos(lat);
  float sl = sin(lat);
  float clo = cos(lon);
  float slo = sin(lon);
  vec3 Ns = vec3(cl * slo, sl, cl * clo);
  vec3 Te = vec3(clo, 0.0, -slo);
  vec3 Tn = vec3(-sl * slo, cl, -sl * clo);
  vec3 L = vec3(cos(u_sun.y) * sin(u_sun.x), sin(u_sun.y), cos(u_sun.y) * cos(u_sun.x));
  float ndotlS = dot(Ns, L);

  float dLon = u_texel.x * TWO_PI * 1.15;
  float dLat = u_texel.y * PI * 1.15;
  vec3 mR = sampleMap(lon + dLon, lat);
  vec3 mL = sampleMap(lon - dLon, lat);
  vec3 mU = sampleMap(lon, min(PI * 0.498, lat + dLat));
  vec3 mD = sampleMap(lon, max(-PI * 0.498, lat - dLat));

  float coastGrad = length(vec2(mR.g - mL.g, mU.g - mD.g));
  float coastLine = smoothstep(0.14, 0.72, coastGrad);
  float coastBlur = (mR.g + mL.g + mU.g + mD.g) * 0.25;
  float shelf = (1.0 - land) * smoothstep(0.02, 0.65, coastBlur);

  float cosScale = max(0.30, cl);
  float gx = ((mR.r - mL.r) / cosScale) * 7.4 * u_hasTerrain * land;
  float gy = (mU.r - mD.r) * 7.4 * u_hasTerrain * land;
  vec3 Nt = normalize(Ns - gx * Te - gy * Tn);
  float ndotlT = dot(Nt, L);
  float slopeMag = clamp(length(vec2(gx, gy)) * 0.72, 0.0, 1.0);

  float castShadow = 0.0;
  if (u_hasTerrain > 0.5 && land > 0.3 && ndotlS > -0.06 && ndotlS < 0.55) {
    float sunE = dot(L, Te);
    float sunN = dot(L, Tn);
    vec2 sunDir = normalize(vec2(sunE, sunN) + vec2(1e-5));
    float raySlope = max(0.03, ndotlS) * 0.62;
    for (int i = 1; i <= 5; i++) {
      float fi = float(i);
      float sLon = lon + (sunDir.x / cosScale) * dLon * fi * 2.2;
      float sLat = clamp(lat + sunDir.y * dLat * fi * 2.2, -PI * 0.498, PI * 0.498);
      float hAhead = sampleMap(sLon, sLat).r;
      float deltaH = (hAhead - elev) - raySlope * fi * 0.095;
      if (deltaH > 0.012) {
        castShadow = max(castShadow, clamp(deltaH * 4.2, 0.0, 0.72));
      }
    }
  }

  float degLat = lat * 57.2957795;
  float degLon = lon * 57.2957795;
  float gridLat = abs(fract(degLat / 15.0 + 0.5) - 0.5) * 15.0;
  float gridLon = abs(fract(degLon / 15.0 + 0.5) - 0.5) * 15.0 * max(0.15, cl);
  float gW = 0.19 + (1.0 - z) * 0.14;
  float graticule = max(
    1.0 - smoothstep(0.0, gW, gridLat),
    (1.0 - smoothstep(0.0, gW, gridLon)) * smoothstep(0.08, 0.30, cl)
  );

  vec3 daySeaOpen  = vec3(0.848, 0.880, 0.892);
  vec3 daySeaShelf = vec3(0.894, 0.916, 0.922);
  vec3 daySea = mix(daySeaOpen, daySeaShelf, shelf * 0.8);
  daySea += vec3(0.036, 0.030, 0.018) * pow(max(0.0, ndotlS), 2.0);

  vec3 paperBase = vec3(0.946, 0.946, 0.936);
  vec3 inkMid    = vec3(0.515, 0.556, 0.584);
  vec3 inkDeep   = vec3(0.155, 0.194, 0.228);

  float hillDelta = ndotlT - ndotlS;
  float hillShade = clamp(0.54 + hillDelta * 1.65, 0.0, 1.20);
  float microTex = mix(0.89, 1.05, srDetail);
  float inkWash = clamp(elev * 0.68 + slopeMag * 0.42, 0.0, 1.0);

  vec3 dayLand = mix(paperBase, inkMid, inkWash * 0.64);
  float shadowAmt = clamp((0.62 - hillShade) * 1.38 + castShadow * 0.85, 0.0, 0.92);
  dayLand = mix(dayLand, inkDeep, shadowAmt * (0.34 + inkWash * 0.62));
  float litAmt = clamp((hillShade - 0.52) * 1.45, 0.0, 1.0) * (1.0 - castShadow);
  dayLand += vec3(0.068, 0.050, 0.020) * litAmt * smoothstep(-0.02, 0.55, ndotlS);
  dayLand *= mix(1.0, microTex, u_hasTerrain * 0.55);

  vec3 dayCol = mix(daySea, dayLand, land);
  dayCol = mix(dayCol, vec3(0.64, 0.70, 0.74), graticule * (1.0 - land * 0.55) * 0.22);
  dayCol = mix(dayCol, vec3(0.32, 0.38, 0.44), coastLine * 0.62);

  vec3 nightSea   = vec3(0.142, 0.194, 0.242);
  vec3 nightPlain = vec3(0.215, 0.272, 0.324);
  vec3 nightRidge = vec3(0.355, 0.425, 0.486);
  vec3 nightVal   = vec3(0.135, 0.180, 0.224);

  vec3 nightLand = mix(nightPlain, nightRidge, clamp(elev * 0.88 + slopeMag * 0.35, 0.0, 1.0));
  nightLand = mix(nightLand, nightVal, clamp((0.52 - hillShade) * 0.8, 0.0, 0.55) * u_hasTerrain);
  nightLand *= mix(1.0, microTex, u_hasTerrain * 0.38);

  vec3 nightCol = mix(nightSea, nightLand, land);
  nightCol = mix(nightCol, vec3(0.30, 0.38, 0.46), graticule * 0.20);
  nightCol = mix(nightCol, vec3(0.54, 0.64, 0.73), coastLine * 0.68);

  float dayMix = smoothstep(-0.14, 0.11, ndotlS);
  vec3 col = mix(nightCol, dayCol, dayMix);

  float twiBand = exp(-pow((ndotlS + 0.005) / 0.088, 2.0));
  float ridgeGold = twiBand * land * clamp(elev * 1.15 + max(0.0, hillDelta) * 1.8, 0.0, 1.2) * (1.0 - castShadow * 0.85);
  col = mix(col, vec3(0.878, 0.642, 0.365), twiBand * (0.20 + land * 0.10) + ridgeGold * 0.36);

  float termHair = 1.0 - smoothstep(0.0, 0.0075, abs(ndotlS));
  col = mix(col, vec3(0.78, 0.48, 0.17), termHair * 0.30);

  float limb = pow(1.0 - z, 2.8);
  vec3 limbTone = mix(vec3(0.10, 0.14, 0.19), vec3(0.76, 0.81, 0.84), dayMix);
  col = mix(col, limbTone, limb * 0.26);

  float rim = smoothstep(1.0 - u_px * 2.2, 1.0 - u_px * 0.6, r);
  col = mix(col, vec3(0.22, 0.28, 0.33), rim * 0.38);

  gl_FragColor = vec4(col, edgeAA);
}
`;

const RAD=Math.PI/180, zh=document.documentElement.lang.startsWith('zh'), NS='http://www.w3.org/2000/svg';
// 地球上只放去过的地方（content/places/），指到五个栏目时圆点不变，只换光。白天：从上到下，太阳从清晨走到傍晚；夜晚：从黄昏走到黎明
const ROT=[90,32], DAY={base:[126,16],about:[150,18],papers:[126,19],projects:[96,20],writing:[62,19],activities:[22,16]}, NIGHT={base:[-38,10],about:[-12,13],papers:[-38,10],projects:[-66,8],writing:[-142,8],activities:[168,14]};
const dark=()=>document.documentElement.dataset.theme==='dark', SKY=()=>dark()?NIGHT:DAY;
const wrap=a=>((a+540)%360)-180, el=(n,a)=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);return e};
export function mount(box,tex,pts,pick){
 const cv=box.querySelector('canvas'),svg=box.querySelector('svg.mk'),calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let key='base',sel=-1,hov=-1,rot=[...ROT],sun=[...SKY().base],trot=[...rot],tsun=[...sun],size=0,gl,U={},tw=2048,ready=0,drag=null,free=false,seen=true,idle=!calm,t0=0,last=0,slow=0,intro=0;
 // 圆点：求学与工作连成一条线；名字常显的只有求学与工作，其余指到或选中时显示
 const track=el('path',{class:'trk'}),live=pts.filter(p=>p.t==='live');svg.append(track);
 const nodes=pts.map((p,i)=>{const g=el('g',{class:'pt '+p.t,tabindex:0,role:'button','aria-label':[p.n,p.w].filter(Boolean).join(zh?'，':', ')}),tie=el('path',{class:'tie'}),big=p.t==='live';
  g.append(el('circle',{r:big?9:7,class:'h'}),el('circle',{r:big?5:4,class:'r'}),el('circle',{r:big?2:1.6,class:'d'}));const t=el('text',{x:p.lb[0],y:p.lb[1],'text-anchor':p.lb[2]});t.textContent=p.n;g.append(t);svg.append(tie,g);
  g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(i,true)}});return {p,g,tie,x:0,y:0,on:false}});
 gl=cv.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false,powerPreference:'low-power'});
 const still=()=>{const i=new Image;i.src=box.dataset.tex+'globe-still.webp';i.alt='';box.prepend(i)};if(!gl){still();return {light(){},go(){},home(){},focus(){},still:true}}
 const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o};
 const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VERT_SRC));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FRAG_SRC));gl.linkProgram(pr);gl.useProgram(pr);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const ap=gl.getAttribLocation(pr,'a_pos');gl.enableVertexAttribArray(ap);gl.vertexAttribPointer(ap,2,gl.FLOAT,false,0,0);
 for(const k of ['u_tex','u_rot','u_sun','u_texel','u_px','u_hasTerrain'])U[k]=gl.getUniformLocation(pr,k);
 const T=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,T);for(const [k,v] of [[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 const load=u=>new Promise((r,j)=>{const i=new Image;i.onload=()=>{gl.bindTexture(gl.TEXTURE_2D,T);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,i);tw=i.naturalWidth;ready=1;draw();r()};i.onerror=j;i.src=u});
 const proj=(a,b)=>{const l=(a-rot[0])*RAD,p=b*RAD,q=rot[1]*RAD,c=Math.sin(q)*Math.sin(p)+Math.cos(q)*Math.cos(p)*Math.cos(l),r=size/2;return [r+r*Math.cos(p)*Math.sin(l),r-r*(Math.cos(q)*Math.sin(p)-Math.sin(q)*Math.cos(p)*Math.cos(l)),c]};
 const lit=(a,b)=>Math.sin(b*RAD)*Math.sin(sun[1]*RAD)+Math.cos(b*RAD)*Math.cos(sun[1]*RAD)*Math.cos((a-sun[0])*RAD);
 function place(){let d='',on=false;for(let i=0;i<live.length-1;i++){const A=live[i],B=live[i+1];for(let s=0;s<=20;s++){const p=proj(A.lon+(B.lon-A.lon)*s/20,A.lat+(B.lat-A.lat)*s/20);if(p[2]>.05){d+=(on?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1);on=true}else on=false}}track.setAttribute('d',d);
  const v=[];for(const n of nodes){const p=proj(n.p.lon,n.p.lat);n.on=p[2]>.06;n.tx=n.x=p[0];n.ty=n.y=p[1];n.g.style.display=n.on?'':'none';if(n.on)v.push(n)}
  // 离得太近的圆点互相推开一点，用细线连回真实位置；求学与工作的点不动
  for(let k=0;k<14;k++)for(let i=0;i<v.length;i++)for(let j=i+1;j<v.length;j++){const a=v[i],b=v[j],m=a.p.t==='live'&&b.p.t==='live'?0:15;let x=b.x-a.x,y=b.y-a.y,r=Math.hypot(x,y);if(r>=m)continue;if(r<.5){x=Math.cos(j*2.4);y=Math.sin(j*2.4);r=1}const f=(m-r)/r,wa=a.p.t==='live'?0:b.p.t==='live'?1:.5;a.x-=x*f*wa;a.y-=y*f*wa;b.x+=x*f*(1-wa);b.y+=y*f*(1-wa)}
  nodes.forEach((n,i)=>{const far=n.on&&Math.hypot(n.x-n.tx,n.y-n.ty)>3;n.tie.setAttribute('d',far?`M${n.tx.toFixed(1)} ${n.ty.toFixed(1)}L${n.x.toFixed(1)} ${n.y.toFixed(1)}`:'');if(!n.on)return;n.g.setAttribute('transform','translate('+n.x.toFixed(1)+' '+n.y.toFixed(1)+')');n.g.classList.toggle('night',lit(n.p.lon,n.p.lat)<-.04);n.g.classList.toggle('on',i===hov);n.g.classList.toggle('sel',i===sel)});svg.classList.toggle('has',sel>=0)}
 function draw(){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform1i(U.u_tex,0);gl.uniform2f(U.u_rot,rot[0]*RAD,rot[1]*RAD);gl.uniform2f(U.u_sun,sun[0]*RAD,sun[1]*RAD);gl.uniform2f(U.u_texel,1/tw,2/tw);gl.uniform1f(U.u_px,2/cv.width);gl.uniform1f(U.u_hasTerrain,ready);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);place()}
 function fit(){const s=Math.round(box.clientWidth);if(!s||s===size)return;size=s;const d=Math.min(devicePixelRatio||1,2);cv.width=cv.height=Math.round(s*d);svg.setAttribute('viewBox','0 0 '+s+' '+s);gl.viewport(0,0,cv.width,cv.height);draw()}
 function tick(t){requestAnimationFrame(tick);if(!seen||document.hidden){last=0;return}if(t-last<30)return;const dt=last?t-last:33;last=t;
  if(idle&&!intro){slow=slow*.94+(dt>70?1:0)*.06;if(slow>.6){idle=false;box.dataset.idle='off'}}
  let sx=tsun[0];if(key==='base'&&sel<0&&idle&&!drag&&!intro&&t0<88000){t0+=dt;sx+=13*Math.sin(Math.min(t0,88000)/1000*2*Math.PI/44)}
  const a=wrap(trot[0]-rot[0]),b=trot[1]-rot[1],c=wrap(sx-sun[0]),e=tsun[1]-sun[1];if(!drag&&!free&&Math.abs(a)+Math.abs(b)+Math.abs(c)+Math.abs(e)<.03){intro=0;return}
  if(drag&&!drag.moved&&Math.abs(c)<.03)return;const k=calm?1:1-Math.exp(-dt/(intro?620:260));if(!drag&&!free){rot[0]=wrap(rot[0]+a*k);rot[1]+=b*k}sun[0]=wrap(sun[0]+c*k);sun[1]+=e*k;if(drag)drag.moved=false;draw()}
 const near=(e,m)=>{const q=cv.getBoundingClientRect(),x=(e.clientX-q.left)*size/q.width,y=(e.clientY-q.top)*size/q.height;let k=-1;nodes.forEach((n,i)=>{const r=n.on?Math.hypot(n.x-x,n.y-y):1e9;if(r<m){m=r;k=i}});return k};
 const hover=i=>{if(i===hov)return;hov=i;cv.style.cursor=i<0?'':'pointer';place()};
 cv.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button)return;drag={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,moved:false,far:false};cv.setPointerCapture(e.pointerId);box.classList.add('grab')});
 cv.addEventListener('pointermove',e=>{if(!drag){if(e.pointerType==='mouse')hover(near(e,16));return}if(!drag.far&&Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<5)return;drag.far=free=true;const s=57.3/(size/2);rot[0]=wrap(rot[0]-(e.clientX-drag.x)*s);rot[1]=Math.max(-70,Math.min(70,rot[1]+(e.clientY-drag.y)*s));drag.x=e.clientX;drag.y=e.clientY;drag.moved=true});
 cv.addEventListener('pointerleave',()=>hover(-1));
 const up=(e,click)=>{const d=drag;drag=null;box.classList.remove('grab');if(d&&!d.far&&click)pick(near(e,e.pointerType==='mouse'?16:26),false)};cv.addEventListener('pointerup',e=>up(e,true));cv.addEventListener('pointercancel',e=>up(e,false));
 new ResizeObserver(fit).observe(box);new IntersectionObserver(e=>{seen=e[0].isIntersecting}).observe(box);
 const D=box.clientWidth*Math.min(devicePixelRatio||1,2);
 if(!calm&&!sessionStorage.getItem('seen')){sun=dark()?[40,16]:[-160,6];intro=1;try{sessionStorage.setItem('seen','1')}catch{}}
 fit();requestAnimationFrame(tick);
 load(tex+'terrain-2048.webp').then(()=>{box.classList.add('on');if(D>900)(window.requestIdleCallback||setTimeout)(()=>load(tex+'terrain-4096.webp').then(()=>box.dataset.tex='4096'))}).catch(still);
 const snap=()=>{if(calm){rot=[...trot];sun=[...tsun]}draw()};
 addEventListener('theme',()=>{if(sel<0)tsun=[...(SKY()[key]||SKY().base)];snap()});
 return {light(k){key=k||'base';if(sel>=0)return;tsun=[...(SKY()[key]||SKY().base)];snap()},
  // 选中一处：转过去，放在卡片上方 rise 像素处，不被卡片盖住；太阳放在它的东边，像上午
  go(i,rise){sel=i;free=false;const p=pts[i],up=Math.asin(Math.min(.8,rise/(size/2)))/RAD;trot=[p.lon+(rise?16:0),Math.max(-50,Math.min(60,p.lat-up))];tsun=[p.lon+42,18];snap()},
  home(){sel=-1;free=false;trot=[...ROT];tsun=[...(SKY()[key]||SKY().base)];snap()},focus(i){nodes[i]?.g.focus({preventScroll:true})},get state(){return {key,sel,rot,sun,tw,idle}},get spots(){const q=cv.getBoundingClientRect();return nodes.map(n=>({n:n.p.n,on:n.on,x:q.left+n.x,y:q.top+n.y}))}}}

const box=document.querySelector('.globe');
if(box){const pts=JSON.parse(box.dataset.pts),dial=document.querySelector('.dial'),card=document.querySelector('.card'),cap=document.querySelector('.cap'),W=zh?{x:'关闭',p:'上一张',n:'下一张',big:'看大图',next:'下一处：'}:{x:'Close',p:'Previous photo',n:'Next photo',big:'Enlarge',next:'Next: '};
 const H=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e},B=(c,x,l,f)=>{const b=H('button',c,x);if(l)b.setAttribute('aria-label',l);b.onclick=f;return b},wide=()=>innerWidth>1060;
 let cur=-1,byKey=false;
 // 看大图：同一处的照片左右翻
 let dlg;const view=(ph,k)=>{if(!dlg){dlg=H('dialog','pv');document.body.append(dlg);dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()})}
  const show=j=>{k=(j+ph.length)%ph.length;const f=ph[k],i=new Image;i.src=f[1];i.width=f[2];i.height=f[3];i.alt=f[4]||'';const p=H('p');p.append(H('span',null,[f[4],ph.length>1?`${k+1} / ${ph.length}`:''].filter(Boolean).join('　')));if(ph.length>1)p.append(B(null,W.p,null,()=>show(k-1)),B(null,W.n,null,()=>show(k+1)));p.append(B(null,W.x,null,()=>dlg.close()));dlg.replaceChildren(i,p)};
  dlg.onkeydown=e=>{if(ph.length>1&&e.key==='ArrowLeft')show(k-1);if(ph.length>1&&e.key==='ArrowRight')show(k+1)};show(k);dlg.showModal()};
 const close=()=>{if(cur<0)return;const i=cur;cur=-1;card.hidden=true;g.home();if(byKey)g.focus(i)};
 const open=(i,key)=>{if(i<0)return close();const p=pts[i];cur=i;byKey=!!key;card.replaceChildren();card.className='card '+p.t;
  const fig=H('figure');if(p.ph.length){let k=0;const im=new Image,b=B('im',null,W.big,()=>view(p.ph,k)),cp=H('figcaption'),set=j=>{k=(j+p.ph.length)%p.ph.length;const f=p.ph[k];im.src=f[0];im.width=f[2];im.height=f[3];im.alt=f[4]||p.n;im.classList.toggle('tall',f[3]>f[2]);cp.textContent=[f[4],p.ph.length>1?`${k+1} / ${p.ph.length}`:''].filter(Boolean).join('　')};
    b.append(im);fig.append(b);if(p.ph.length>1)fig.append(B('pr','‹',W.p,()=>set(k-1)),B('ne','›',W.n,()=>set(k+1)));fig.append(cp);set(0)}
  else if(p.r){const r=H('div','rl'),im=new Image,m=H('i');im.src=p.r[0];im.alt='';im.width=720;im.height=500;m.style.left=p.r[1]*100+'%';m.style.top=p.r[2]*100+'%';r.append(im,m);fig.append(r)}
  const h=H('h2',null,p.n);if(p.w)h.append(H('span',null,p.w));const tx=H('div','tx');tx.append(h);
  if(p.x){const s=H('p');if(p.l){const a=H('a',null,p.x);a.href=p.l;s.append(a)}else s.textContent=p.x;tx.append(s)}
  const j=(i+1)%pts.length;tx.append(B('nx',W.next+pts[j].n,null,()=>open(j,byKey)));
  if(fig.childNodes.length)card.append(fig);const x=B('x','×',W.x,close);card.append(tx,x);card.hidden=false;const b=box.getBoundingClientRect();g.go(i,wide()?Math.max(60,b.top+b.height/2-card.getBoundingClientRect().top+36):0);if(key)x.focus({preventScroll:true});if(!wide())card.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})};
 const g=mount(box,box.dataset.tex,pts,open);window.__globe=g;
 addEventListener('keydown',e=>{if(e.key==='Escape'&&cur>=0&&!dlg?.open)close()});
 // 图例：指到哪一类，就显示哪一类的名字
 cap.querySelectorAll('.kd').forEach(k=>{k.onpointerenter=()=>box.dataset.show=k.dataset.k;k.onpointerleave=()=>delete box.dataset.show});
 let tm;dial.querySelectorAll('a').forEach(a=>{const on=()=>{clearTimeout(tm);g.light(a.dataset.layer);box.style.setProperty('--hand',a.dataset.hand+'deg');box.classList.add('pick')},off=()=>{tm=setTimeout(()=>{g.light();box.classList.remove('pick')},420)};
  a.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')on()});a.addEventListener('pointerleave',off);a.addEventListener('focus',()=>{if(a.matches(':focus-visible'))on()});a.addEventListener('blur',off)})}
