{
const $=s=>document.querySelector(s),mundo=$('#mundo'),AR=2752/1536;
const calma=matchMedia('(prefers-reduced-motion:reduce)').matches;
const E={heroe:null,comp:null,vistos:new Set(['nova','max']),hecho:new Set(['ciudadela','techdomo']),donde:'techdomo',abierto:new Set(['ciudadela','techdomo','torre']),son:true,pts:{syl:0,zei:0,syn:0}};
let W=0,H=0,cam={x:50,y:50,z:1},meta={x:50,y:50,z:1},sc=null,actores=[],gen=0,ocupado=false;
const espera=ms=>{const g=gen;return new Promise(r=>setTimeout(()=>g===gen&&r(),calma?Math.min(ms,250):ms))};
const lim=(v,a,b)=>Math.max(a,Math.min(b,v));

/* ---------- sonido ---------- */
let ac;const nota=(f,t=0,d=.5,tipo='triangle',v=.14)=>{if(!E.son)return;try{ac??=new AudioContext();ac.resume();const o=ac.createOscillator(),g=ac.createGain(),s=ac.currentTime+t;o.type=tipo;o.frequency.value=f;g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(v,s+.02);g.gain.exponentialRampToValueAtTime(.0008,s+d);o.connect(g).connect(ac.destination);o.start(s);o.stop(s+d)}catch{}};
const TONO=[0,523,587,659,784,880,1047],suena=n=>nota(TONO[n]||440);
const zumba=()=>[0,.07,.15].forEach((t,i)=>nota(92+i*31,t,.16,'sawtooth',.05));

/* ---------- voz: archivos grabados, uno por frase ---------- */
const audio=new Audio();let cola=null,pend=null,cargadas=false;const faltan=new Set(),VOZ={};
Promise.all(['nova','max','otros'].map(q=>fetch(`voz/${q}.json`).then(r=>r.json()).then(l=>{for(const v of l)VOZ[v.quien+'|'+v.frase]=URL.createObjectURL(new Blob([Uint8Array.from(atob(v.mp3),c=>c.charCodeAt(0))],{type:'audio/mpeg'}));if(pend&&VOZ[pend.join('|')]){const p=pend;pend=null;dice(...p)}}).catch(()=>{}))).then(()=>cargadas=true);
// iPad solo deja sonar un audio que haya arrancado con un toque: se despierta con el primero
document.addEventListener('pointerup',()=>{if(audio.src)return;audio.src='data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';audio.play().catch(()=>{})},{once:true,capture:true});
function dice(q,t,espera){if(!E.son||!t)return;const f=VOZ[q+'|'+t];if(!f){if(cargadas)faltan.add(q+'|'+t);else pend=[q,t];return}
  if(espera&&!audio.paused&&!audio.ended){cola=[q,t];return}cola=pend=null;audio.src=f;audio.play().catch(()=>{})}
audio.onended=()=>{if(cola)dice(...cola)};
const chiton=()=>{cola=pend=null;audio.pause()};

/* ---------- personajes ---------- */
function crea(id,cl=CLIPS[id]){
  const el=document.createElement('div');el.className='actor';
  el.innerHTML='<div class="sombra"></div>'+Object.entries(cl).map(([k,c])=>`<div class="cl" data-k="${k}" style="background-image:url(img/${c.img}.webp);display:none"></div>`).join('');
  return{id,el,cl,clip:'quieto',t:Math.random()*3,cara:1,ult:null};
}
function pinta(a,alto){ // alto en px
  const c=a.cl[a.clip]||a.cl.quieto,s=alto/c.alto,k=a.cl[a.clip]?a.clip:'quieto',cols=c.c,rows=Math.ceil(c.n/cols),m=c.vaiven?2*c.n-2:c.n,g0=Math.floor(a.t*c.fps)%m,f=g0<c.n?g0:m-g0;
  if(a.ult!==k){for(const d of a.el.querySelectorAll('.cl'))d.style.display=d.dataset.k===k?'':'none';a.ult=k;a.nodo=a.el.querySelector(`[data-k="${k}"]`)}
  const n=a.nodo.style,flip=a.cara!==c.mira;
  n.width=c.w*s+'px';n.height=c.h*s+'px';n.left=-c.ax*s+'px';n.top=-c.ay*s+'px';n.backgroundSize=`${c.w*s*cols}px ${c.h*s*rows}px`;
  n.backgroundPosition=`${-(f%cols)*c.w*s}px ${-Math.floor(f/cols)*c.h*s}px`;n.transformOrigin=`${c.ax*s}px 0`;n.transform=flip?'scaleX(-1)':'';
  const o=a.el.querySelector('.sombra').style;if(a.tu){a.tu.style.bottom=alto*1.03+'px';const n=a.anillo.style;n.width=alto*.92+'px';n.height=alto*.3+'px';n.left=-alto*.46+'px';n.top=-alto*.15+'px'}o.width=alto*.78+'px';o.height=alto*.16+'px';o.left=-alto*.39+'px';o.top=-alto*.09+'px';
}
const act=id=>actores.find(a=>a.id===id);
function pon(id,x,y,cara=1){const a=crea(id);Object.assign(a,{x,y,cara});actores.push(a);mundo.append(a.el);
  if(sc.suelo||sc.mapa){if(actores.length===1){const t=document.createElement('div');t.className='tu';t.textContent='Tú';a.el.append(t);a.tu=t;const o=document.createElement('div');o.className='anillo';a.el.prepend(o);a.anillo=o}else a.el.classList.add('otro')}return a}

/* ---------- caminar: rejilla + línea de visión ---------- */
const dentro=(p,x,y)=>{let r=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[c,d]=p[j];if(b>y!==d>y&&x<(c-a)*(y-b)/(d-b)+a)r=!r}return r};
const pisa=(x,y)=>sc.suelo.some(p=>dentro(p,x,y));
const recta=(a,b)=>{const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.6);for(let i=1;i<n;i++)if(!pisa(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n))return false;return true};
function cerca(x,y){if(pisa(x,y))return[x,y];let m=null,d=1e9;for(let i=0;i<=100;i++)for(let j=30;j<=100;j++)if(pisa(i,j)){const e=(i-x)**2+((j-y)*1.3)**2;if(e<d){d=e;m=[i,j]}}return m}
function ruta(a,b){
  if(recta(a,b))return[b];
  const k=(x,y)=>x+y*101,ini=cerca(Math.round(a[0]),Math.round(a[1])).map(Math.round),fin=cerca(Math.round(b[0]),Math.round(b[1])).map(Math.round),pr=new Map([[k(...ini),-1]]),q=[ini];
  while(q.length){const[x,y]=q.shift();if(x===fin[0]&&y===fin[1])break;for(const[i,j]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){const u=x+i,v=y+j;if(!pr.has(k(u,v))&&pisa(u,v)){pr.set(k(u,v),k(x,y));q.push([u,v])}}}
  if(!pr.has(k(...fin)))return[b];
  const c=[b];let n=k(...fin);while(n!==-1){c.unshift([n%101,Math.floor(n/101)]);n=pr.get(n)}
  const r=[];let o=a,i=0;while(i<c.length){let j=c.length-1;while(j>i&&!recta(o,c[j]))j--;r.push(c[j]);o=c[j];i=j+1}return r;
}
function anda(a,x,y,vel=15){a.fin?.(false);a.via=sc.suelo?ruta([a.x,a.y],cerca(x,y)):[[x,y]];a.vel=vel;return new Promise(r=>a.fin=r)}
function mueve(a,dt){
  if(!a.via?.length){if(a.clip==='anda')a.clip='quieto';return}
  const[x,y]=a.via[0],dx=x-a.x,dy=(y-a.y)/AR,d=Math.hypot(dx,dy),esc=sc.alto?lim(sc.alto(a.y)/sc.alto(88),.45,1.2):1,p=a.vel*esc*dt;
  if(Math.abs(dx)>.4)a.cara=dx>0?1:-1;a.clip='anda';
  if(d<=p){a.x=x;a.y=y;a.via.shift();if(!a.via.length){a.clip='quieto';const f=a.fin;a.fin=null;f?.(true)}}
  else{a.x+=dx/d*p;a.y+=dy/d*p*AR}
}

/* ---------- cámara y bucle ---------- */
function mide(){const v=innerWidth,h=innerHeight;W=Math.max(v,h*AR)*1.04;H=W/AR;mundo.style.width=W+'px';mundo.style.height=H+'px';mundo.style.setProperty('--w',W+'px');if(sc?.marco)encuadra(sc.marco,true)}
function encuadra([a,b,c,d],ya){ // muestra la zona a-c × b-d entera
  const v=innerWidth,h=innerHeight,arr=sc.arr||70,aba=h>v?210:128,z=Math.min(v/((c-a)/100*W),(h-arr-aba)/((d-b)/100*H));
  meta={x:(a+c)/2,y:(b+d)/2,z,dy:h>v?-(aba-arr)/4:-(aba-arr)/2,fijo:true};if(ya)cam={...meta}}
const camino=(x,y)=>[(x/100*W-cam.x/100*W)*cam.z+innerWidth/2,(y/100*H-cam.y/100*H)*cam.z+innerHeight/2+(cam.dy||0)];
let ant=0;
function bucle(t){
  const dt=Math.min(.05,(t-ant)/1000||0);ant=t;
  const h=actores[0];
  if(h&&!meta.fijo&&!sc.libre){meta.x=h.x;meta.y=h.y-14;meta.z=1}
  const k=calma?1:1-Math.exp(-dt*(meta.fijo?4:3));
  for(const p of['x','y','z'])cam[p]+=(meta[p]-cam[p])*k;cam.dy=(cam.dy||0)+((meta.dy||0)-(cam.dy||0))*k;
  let vx=innerWidth/2/cam.z/W*100,vy=innerHeight/2/cam.z/H*100,cx=vx*2>100?50:lim(cam.x,vx,100-vx),cy=vy*2>100?cam.y:lim(cam.y,vy,100-vy);
  if(meta.fijo&&vy*2<=100)cy=lim(cam.y-(cam.dy||0)/cam.z/H*100,vy,100-vy);
  const dy=meta.fijo&&vy*2<=100?0:(cam.dy||0);bucle.v={cx,cy,dy};
  // Lo lejano acompaña a la cámara y lo cercano se aparta: así se nota la profundidad.
  if(planos.length){const a=calma?0:1;for(const p of planos){if(p.nube){p.f.style.transform=`translate(${((p.x-cx)*p.nube*a/100*W).toFixed(1)}px,${((p.y-cy)*p.nube*a/100*H).toFixed(1)}px)`;continue}const d=(p.lejos?(cx-50)*.05:p.izq?-(cx-Math.min(vx,50))*.10:(Math.max(100-vx,50)-cx)*.10)*a,e=p.lejos?(cy-50)*.03*a:0;p.f.style.transform=`translate(${(d/100*W).toFixed(1)}px,${(e/100*H).toFixed(1)}px)`}}
  mundo.style.setProperty('--iz',1/cam.z);
  mundo.style.transform=`translate(${innerWidth/2-cx/100*W*cam.z}px,${innerHeight/2+dy-cy/100*H*cam.z}px) scale(${cam.z})`;
  for(const a of actores){a.t+=calma&&a.clip!=='anda'?0:dt;mueve(a,dt);a.el.style.left=a.x+'%';a.el.style.top=a.y+'%';a.el.style.zIndex=Math.round(a.y*10);pinta(a,(sc.alto?sc.alto(a.y):14)/100*H*(a.id==='pixel'?.96:1))}
  for(const m of minis)if(m.el.isConnected&&m.el.offsetParent){m.t+=calma?0:dt;pinta(m,Math.min(m.caja.clientHeight*.8,m.caja.clientWidth*.74))}
  coloca();motas(dt);guia(dt);requestAnimationFrame(bucle);
}
const pos=(x,y)=>{const{cx,cy,dy}=bucle.v;return[innerWidth/2+(x-cx)/100*W*cam.z,innerHeight/2+dy+(y-cy)/100*H*cam.z]};

/* ---------- motas de luz ---------- */
const cv=$('#motas'),g2=cv.getContext('2d'),mo=[...Array(34)].map(()=>({x:Math.random(),y:Math.random(),r:1+Math.random()*2.4,v:.006+Math.random()*.016,f:Math.random()*7}));
function motas(dt){if(cv.width!==innerWidth||cv.height!==innerHeight){cv.width=innerWidth;cv.height=innerHeight}g2.clearRect(0,0,cv.width,cv.height);if(!sc?.motas)return;g2.fillStyle=sc.motas;for(const m of mo){m.y-=m.v*dt*(calma?0:1);m.f+=dt;if(m.y<0)m.y=1;g2.globalAlpha=.25+.45*Math.sin(m.f)**2;g2.beginPath();g2.arc((m.x+Math.sin(m.f*.4)*.012)*cv.width,m.y*cv.height,m.r,0,7);g2.fill()}g2.globalAlpha=1}

/* ---------- hablar, elegir, puntos ---------- */
const globo=$('#globo'),ops=$('#opciones');let quien=null,sigue=null;
const flechas=['izq','der'].map(k=>{const b=document.createElement('button');b.className='flecha '+k;b.hidden=true;b.onclick=()=>b.va?.click();$('#juego').append(b);return b});
function coloca(){
  mundo.classList.toggle('ocupado',ocupado);
  const lejos=[null,null];if(!ocupado&&sc?.suelo)for(const p of mundo.querySelectorAll('.punto:not(.listo):not(.extra)')){const x=pos(parseFloat(p.style.left),0)[0];if(x<20)lejos[0]??=p;else if(x>innerWidth-20)lejos[1]??=p}
  flechas.forEach((b,i)=>{const p=lejos[i];b.hidden=!p;if(p&&b.va!==p){b.va=p;b.textContent=p.textContent}});
  const mt=$('#meta');if(!mt.hidden)mt.style.bottom=(ops.hidden?18:ops.offsetHeight+30)+'px';
  if(globo.hidden)return;const w=globo.offsetWidth,h=globo.offsetHeight;let x=innerWidth/2,y=innerHeight*.3;
  const a=act(quien);if(a){[x,y]=pos(a.x,a.y-(sc.alto?sc.alto(a.y):14)-1.5);y-=h}
  else if(quien==='losa'&&sc.losa){[x,y]=pos(79,60);y+=6}
  else if(sc.marco){[x,y]=pos((sc.marco[0]+sc.marco[2])/2,sc.marco[3]);y=Math.min(y+10,innerHeight-h-(ops.hidden?14:ops.offsetHeight+24));x=innerWidth/2}
  globo.style.transform=`translate(${lim(x-w/2,12,innerWidth-w-12)}px,${lim(y,72,innerHeight-h-12)}px)`;
}
function di(q,txt,quedar){ // el globo espera un toque
  quien=q;const g=gen,a=act(q);globo.className=q==='losa'||q==='null'?'interf':'';
  globo.querySelector('b').textContent=q==='losa'||q==='null'?'···':NOMBRE[q]||'';globo.querySelector('span').textContent=txt;globo.querySelector('.sigue').hidden=!!quedar;globo.hidden=false;coloca();dice(q,txt);globo.oye=()=>dice(q,txt);
  if(q==='losa'||q==='null')zumba();if(a&&a.cl.habla){a.clip=a.cl.piensa&&/…|¿Y si/.test(txt)?'piensa':'habla';a.t=0}
  if(quedar)return Promise.resolve();
  return new Promise(r=>sigue=()=>{sigue=null;globo.hidden=true;if(a&&/habla|piensa/.test(a.clip))a.clip='quieto';if(g===gen)r()});
}
globo.onclick=()=>sigue?.();globo.querySelector('.oye').onclick=e=>{e.stopPropagation();globo.oye?.()};
const calla=()=>{globo.hidden=true;sigue=null;for(const a of actores)if(/habla|piensa/.test(a.clip))a.clip='quieto'};
function elige(l){ops.replaceChildren();ops.hidden=false;const g=gen;return new Promise(r=>l.forEach((o,i)=>{const b=document.createElement('button');b.innerHTML=o.html||'';if(!o.html)b.textContent=o.t||o;if(o.c)b.className=o.c;b.onclick=()=>{ops.hidden=true;if(g===gen)r(i)};ops.append(b)}))}
let planos=[];let obj='',avisos=0,inactivo=0;
const objetivo=(t,mudo)=>{const m=$('#meta');m.hidden=!t;m.querySelector('span').textContent=obj=t||'';avisos=0;inactivo=0;if(t&&!mudo)dice(E.heroe,t,true)};
$('#meta').onclick=()=>{inactivo=0;dice(E.heroe,obj);ensena1()};
function gana(o){let i=0;for(const[k,v]of Object.entries(o)){if(!v)continue;const d=$('#p-'+k),r=d.getBoundingClientRect(),e=document.createElement('div');e.className='vuela '+k;e.textContent=`+${v} ${k[0].toUpperCase()+k.slice(1)}`;$('#juego').append(e);const x=innerWidth/2-50+(i++-1)*110,y=innerHeight*.2;e.style.transform=`translate(${x}px,${y}px)`;setTimeout(()=>{e.style.transform=`translate(${r.left-20}px,${r.top}px) scale(.5)`;e.style.opacity=.2},900);setTimeout(()=>{e.remove();E.pts[k]+=v;d.textContent=E.pts[k];d.parentNode.classList.remove('sube');void d.offsetWidth;d.parentNode.classList.add('sube');nota(k==='zei'?988:784,0,.3)},1750)}}

/* ---------- luces talladas ---------- */
function ramas(n,cl=''){ // n ramas que salen de un tallo
  let p='M50 176V'+(150-n*18),b='';for(let i=0;i<n;i++){const y=150-i*20,s=i%2?1:-1,x=50+s*31;p+=`M50 ${y}Q${50+s*8} ${y-20} ${x} ${y-25}`;b+=`<circle class="brote" cx="${x}" cy="${y-25}" r="7"/>`}
  return`<svg class="luz ${cl}" viewBox="0 0 100 186" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path class="halo" d="${p}"/><path class="rama" d="${p}"/>${b}</svg>`}
const caja=(el,x,y,w,h)=>{Object.assign(el.style,{left:x+'%',top:y+'%',width:w+'%',height:h+'%'});return el};

/* ---------- escenas ---------- */
function monta(s){
  gen++;calla();chiton();fuera();obj='';ops.hidden=true;objetivo('');actores.forEach(a=>a.fin=null);actores=[];sc=s;ocupado=false;mundo.replaceChildren();
  $('#vista').style.background=`linear-gradient(#1c1512b8,#1c1512b8),url(img/${s.img}.webp) center/cover`;
  const C=CAPAS[s.img];planos=[];
  for(const c of C||[{f:0,x:0,y:0,w:100,h:100}]){const f=new Image();f.src=c.f?`capas/${s.img}/${c.f}`:`img/${s.img}.webp`;f.className='plano';f.alt='';f.draggable=false;f.dataset.capa=c.f||s.img;
    f.style.cssText=`left:${c.x}%;top:${c.y}%;width:${c.w}%;height:${c.h}%;z-index:${c.p==='cerca'?2000:c.b?Math.round(c.b*10):0}`;mundo.append(f);
    if(c.p==='lejos'||c.p==='cerca')planos.push({f,lejos:c.p==='lejos',izq:c.x+c.w/2<50})}
  if(!C)for(const p of s.frente||[]){const d=document.createElement('div');d.className='frente';d.style.cssText=`background-image:url(img/${s.img}.webp);z-index:2000;clip-path:polygon(${p.map(q=>q.join('% ')+'%').join(',')})`;mundo.append(d)}
  meta={x:50,y:50,z:1};mide();
}
async function funde(f){$('#velo').classList.add('on');await new Promise(r=>setTimeout(r,calma?30:460));f();setTimeout(()=>$('#velo').classList.remove('on'),90)}
function punto(id,x,y,txt,pie,f,extra){
  const b=document.createElement('button');b.className='punto'+(extra?' extra':'');b.pie=pie;b.style.cssText=`left:${x}%;top:${y}%;z-index:1500`;b.innerHTML=`<span>${txt}</span>`;b.dataset.id=id;
  b.onclick=async e=>{e.stopPropagation();if(ocupado)return;movido=true;inactivo=0;mundo.querySelectorAll('.punto .mano').forEach(m=>m.remove());const g=gen;if(await anda(actores[0],...pie)&&g===gen&&!ocupado){ocupado=true;await f(b);ocupado=false}};mundo.append(b);return b}
const quita=id=>mundo.querySelector(`[data-id="${id}"]`)?.remove();
$('#vista').onclick=e=>{
  inactivo=0;if(sigue)return sigue();if(ocupado||!sc?.suelo)return;
  const{cx,cy,dy}=bucle.v,x=(e.clientX-innerWidth/2)/cam.z/W*100+cx,y=(e.clientY-innerHeight/2-dy)/cam.z/H*100+cy,p=cerca(x,y);
  const o=actores.slice(1).find(a=>a.el.style.opacity!=='0'&&Math.abs(a.x-x)<sc.alto(a.y)*.22&&y<a.y&&y>a.y-sc.alto(a.y));
  if(o){ocupado=true;di(o.id,`Yo te espero aquí. Toca el suelo y ${NOMBRE[E.heroe]} irá hasta allí.`).then(()=>ocupado=false);return}
  movido=true;const d=document.createElement('div');
  d.className='destino';d.style.cssText=`left:${p[0]}%;top:${p[1]}%`;mundo.append(d);setTimeout(()=>d.remove(),700);anda(actores[0],...p);
};

/* Torre: aquí se camina */
const TORRE={img:'camino',motas:'#fff3c4',alto:y=>21+(y-74)*.62,
 suelo:[[[14,85],[22,81.5],[31,82],[50,85],[55,80.5],[62,80.5],[64.500,86],[63,96],[17,96]],[[53,84],[53,81.500],[60,73.500],[71,73],[70,81],[64,88]],[[59,73.500],[72,73],[84,74],[100,74],[100,78],[82,78],[66,80]],[[46,62.500],[50,60.800],[58,61],[64,66],[65,74],[58,75],[56,68]]],
 frente:[[[66,100],[66,92],[68,86],[70,81],[74,78.600],[79,77],[84,79],[89,82],[92,87],[95,90],[100,93],[100,100]],[[0,100],[0,74],[4,72.500],[9,73.500],[12,79],[14,88],[15.500,100]],[[15,100],[16,91],[20,91],[23,97],[25,100]],[[24,100],[27,95],[32,93],[37,92],[38,96],[36,100]]]};
const LOSAS=[[19.800,67],[24.600,68],[29.700,69],[35.500,70.300],[42,72],[49.300,74]];
function luces(sec,cl=''){mundo.querySelectorAll('.enlosa').forEach(e=>e.remove());sec.forEach((n,i)=>{if(!n)return;const d=document.createElement('div');d.className='enlosa';const e=.75+i*.07;caja(d,LOSAS[i][0]-4*e,LOSAS[i][1]-8*e,8*e,16*e);d.style.transform='scaleY(.62) skewX(-38deg)';d.innerHTML=ramas(n,cl);d.firstChild.style.cssText='width:100%;height:100%';mundo.append(d)})}
function pantalla(html){mundo.querySelector('.losa')?.remove();const d=document.createElement('div');d.className='losa';caja(d,68.500,21,22,37.500);d.style.cssText+=';clip-path:polygon(22.700% 25.300%,100% 0,75% 100%,0 89.300%);background:linear-gradient(160deg,#0d1822f2,#241a38f2);display:grid;place-items:center;z-index:751';d.innerHTML=`<svg viewBox="0 0 220 210" style="width:100%;height:100%"><g transform="rotate(-7 110 105)">${html}</g></svg>`;mundo.append(d);sc.losa=true}
const LISTO='<path d="M52 100h28v-22h30v-20h42" fill="none" stroke="#5ff2e2" stroke-width="5"/><circle cx="152" cy="58" r="6" fill="#fff"/><rect x="70" y="118" width="84" height="34" rx="6" fill="none" stroke="#5ff2e2" stroke-width="3"/><text x="112" y="143" text-anchor="middle" fill="#dffcf8" font-size="22" font-weight="700" font-family="Andika,sans-serif">LISTO</text><path d="M40 170q18-12 36 0t36 0 36 0 30 0" fill="none" stroke="#8d6bff" stroke-width="3"/>';

function torreBase(x,y,sinPixel){monta(TORRE);TORRE.losa=false;pon(E.heroe,x,y,-1);pon(E.comp,...(sinPixel?[69,79]:[61,86]),-1);if(!sinPixel)pon('pixel',69,79,-1);luces(E.hecho.has('torre1')?[1,2,3,1,2,3]:[1,2,3])}
async function torre(){
  torreBase(100,76,true);cam={x:88,y:60,z:1};ocupado=true;const h=E.heroe,yo=actores[0];
  await anda(yo,78,75.5,17);await di(h,h==='nova'?'¡La Torre Logizei! Mira, las baldosas brillan… pero solo tres.':'La Torre Logizei. Seis baldosas, y solo tres encendidas.');
  ocupado=false;objetivo('Toca el mensaje que brilla para ir hasta él.');
  punto('carta',50.500,60,'Un mensaje',[53,83],async b=>{b.classList.add('listo');await di(h,'«Desde los Jardines Naturzei: la conexión está cortada. ¿Alguien nos oye?»');await di(h,'Hay que volver a encenderla.');objetivo('Ahora, ve a las baldosas.');if(!E.carta){E.carta=1;gana({syl:5})}});
  punto('losas',36,70,'Las baldosas',[51,94],baldosas);
  punto('mesa',17,52,'Una mesa con huecos',[31,86],async()=>{await di(h,'Una mesa con huecos vacíos. Todavía no sé para qué sirve.');objetivo(obj,true)},true);
}
async function baldosas(){
  objetivo('');E.vistos.add('pixel');act(E.heroe).cara=-1;const co=act(E.comp);if(co.x>65)anda(co,61,86,13).then(()=>co.cara=-1);encuadra([11,46,75,99]);await espera(700);
  await di('max','Una, dos, tres ramas. ¡Ahora vienen cuatro!');
  luces([1,2,3,4,5,6],'');[4,5,6].forEach((n,i)=>nota(TONO[n],i*.2));mundo.querySelectorAll('.enlosa').forEach((e,i)=>i>2&&e.firstChild.classList.add('idea'));await espera(1100);
  luces([1,2,3]);{const p=pon('pixel',69,79,-1);p.el.style.opacity=0;requestAnimationFrame(()=>p.el.style.opacity=1)}await espera(500);
  await di('pixel','¡Esperad! O vuelve a empezar, como una canción: un, dos, tres.');
  luces([1,2,3,1,2,3],'');[1,2,3].forEach((n,i)=>nota(TONO[n],i*.2));mundo.querySelectorAll('.enlosa').forEach((e,i)=>i>2&&e.firstChild.classList.add('idea'));await espera(1100);
  luces([1,2,3]);await di(E.heroe,'Las dos ideas encajan con lo que vemos. ¿Me ayudas a mirar de cerca?');
  funde(ejemplo);
}

/* Tableros: la cámara baja a la piedra */
const TAB={
 1:{img:'tablero',marco:[18,27,83,72],sec:[1,2,3,1,2,3],ideas:[{q:'max',s:[1,2,3,4,5,6]},{q:'pixel',s:[1,2,3,1,2,3]}],x:[20.200,30.400,40.600,51,61.200,71.500],w:9,ref:[31.500,37],mia:[31.500,37],motas:'#fff3c4'},
 2:{img:'mesa',marco:[10,18,92,81],sec:[1,2,3,3,2,1],ideas:[{q:'losa',s:[1,2,3,1,2,3]},{q:'max',s:[1,2,3,3,2,1]}],x:[13.700,26.700,39.900,52.900,66,79],w:8.600,ref:[25.300,17.500],mia:[56.200,17],motas:'#fff3c4'}
};
async function tablero(n,robada){
  const T=TAB[n],h=E.heroe,vis=[1,1,1,0,0,0],mia=[...T.sec.slice(0,3),0,0,0];let ayuda=false,fallos=0,gastadas=0,toca=null;
  monta(T);encuadra(T.marco,true);
  const fila=([y,al],cl)=>T.x.map((x,i)=>{const b=caja(document.createElement('button'),x,y,T.w,al);b.className='casilla '+cl;b.style.position='absolute';b.onclick=e=>{e.stopPropagation();sigue?sigue():toca?.(i,cl)};mundo.append(b);return b});
  const ref=fila(T.ref,'ref'),con=n===1?ref:fila(T.mia,'con');
  const pr=(b,k,cl='')=>{b.innerHTML=k?ramas(k,cl):''},dib=()=>ref.forEach((b,i)=>{b.classList.toggle('tapada',!vis[i]);pr(b,vis[i]?T.sec[i]:0);b.setAttribute('aria-label',`Piedra ${i+1}: ${vis[i]?T.sec[i]+' ramas':'tapada'}`)});
  const idea=k=>{const o=T.ideas[k];ref.forEach((b,i)=>{if(!vis[i]){b.classList.remove('tapada');pr(b,o.s[i],o.q==='losa'?'robada':'idea');nota(TONO[o.s[i]],(i-3)*.18,.35)}})};
  dib();if(n===2)con.forEach((b,i)=>pr(b,i<3?mia[i]:0,'mia'));await espera(500);
  if(robada){ // la respuesta de Static, puesta tal cual
    con.forEach((b,i)=>pr(b,T.ideas[0].s[i],'robada'));await di(h,'La pantalla ya ha puesto las luces. ¡Qué rápido!');
    // Se quedan encendidas hasta que se destapa la piedra que las desmiente.
  }
  if(n===1){for(const k of[0,1]){await di(T.ideas[k].q,k?'La mía: un, dos, tres… un, dos, tres.':'La mía: cuatro, cinco, seis.',true);idea(k);await espera(2700);dib()}calla()}
  else{await di('losa','Un, dos, tres. Un, dos, tres. No hace falta mirar.',true);idea(0);await espera(3000);dib();await di('max','¿Y si es un espejo? Tres, dos, uno.',true);idea(1);await espera(3000);dib();calla()}
  objetivo('¿Qué piedra nos dirá qué idea es buena? ¡Destápala!');
  const mandos=()=>{elige(T.ideas.map((o,k)=>({t:o.q==='losa'?'Ver la idea de la pantalla':'Ver la idea de '+NOMBRE[o.q],c:o.q==='losa'?'static':''}))).then(k=>{idea(k);setTimeout(()=>{if(toca&&fase===1){dib();mandos()}},1500)})};
  let fase=1;mandos();
  // 1. Elegir la losa que separa las dos ideas
  await new Promise(fin=>{toca=async i=>{
    if(!ops.hidden||globo.hidden){const[a,b]=T.ideas.map(o=>o.s[i]);
      if(vis[i]){objetivo('');ops.hidden=true;await di(h,i<3?'Aquí las dos ideas dicen lo mismo. No nos ayuda.':'Esa ya la hemos visto.');objetivo('¿Qué piedra nos dirá qué idea es buena? ¡Destápala!');mandos();return}
      const t0=toca;toca=null;objetivo('');gastadas++;
      if(a===b){dib();vis[i]=1;dib();suena(T.sec[i]);await espera(500);await di(h,`Hay ${T.sec[i]}. Pero las dos ideas decían ${a}. ¡Seguimos sin saberlo!`);toca=t0;objetivo('Busca una donde digan cosas distintas.');mandos();return}
      dib();ref[i].classList.add('viva');await di(h,'Antes de mirar: ¿qué crees que saldrá?',true);
      const s=await elige(T.ideas.map((o,k)=>({t:`${o.s[i]} ${o.s[i]>1?'ramas':'rama'}, como dice ${o.q==='losa'?'la pantalla':NOMBRE[o.q]}`,c:o.q==='losa'?'static':''})));
      calla();await espera(250);vis[i]=1;dib();mia[i]=T.sec[i];
      if(robada){con[i].classList.add('mal');zumba();await espera(700);con.forEach((c,j)=>{c.classList.remove('mal');pr(c,mia[j],'mia')});robada=false}
      if(n===2)pr(con[i],mia[i],'mia');suena(T.sec[i]);await espera(800);ref[i].classList.remove('viva');
      if(n===1){await di('max','¡Una! Entonces tu idea era mejor que la mía.');await di('pixel','Para estas baldosas.')}
      else{await di(h,`¡${T.sec[i]===1?'Una':'Tres'}! Es un espejo.`);await di('max','La pantalla estaba muy segura. Pero no había mirado.')}
      gana({syl:gastadas>1?6:10});fin()}
  }});
  // 2. Construir lo que falta
  fase=2;let act2=0;const libres=()=>[3,4,5].filter(i=>!(vis[i]&&mia[i]&&n===1)&&!(vis[i]&&mia[i]));
  vis.forEach((v,i)=>{if(v&&i>2&&!mia[i]){mia[i]=T.sec[i];if(n===2)pr(con[i],mia[i],'mia')}});
  const huecos=libres();con.forEach((b,i)=>huecos.includes(i)&&b.classList.remove('tapada'));if(n===2)huecos.forEach(i=>ref[i].classList.add('tapada'));act2=huecos[0];
  const marca=()=>con.forEach((b,i)=>b.classList.toggle('viva',i===act2));
  toca=(i,cl)=>{if(huecos.includes(i)&&(n===1||cl==='con')){act2=i;marca()}};
  for(;;){
    objetivo('Elige la luz que falta en cada hueco.');marca();
    while(huecos.some(i=>!mia[i])||act2!==null){
      const k=await elige([1,2,3,4].map(v=>({html:`<svg viewBox="0 0 100 186" class="luz mia" width="34" height="58" aria-label="${v} ${v>1?'ramas':'rama'}">${ramas(v,'mia').replace(/<\/?svg[^>]*>/g,'')}</svg>`,c:'pieza'})));
      const i=act2??huecos[0];mia[i]=k+1;pr(con[i],k+1,'mia');suena(k+1);act2=huecos.find(j=>!mia[j])??null;marca();if(act2===null)break}
    objetivo('');const r=await elige([{t:'Encender la fila'},{t:'Cambiar una luz'}]);
    if(r===1){act2=huecos[0];huecos.forEach(i=>{mia[i]=0;pr(con[i],0)});continue}
    let mal=-1;for(let i=0;i<6;i++){if(mia[i]!==T.sec[i]){mal=i;con[i].classList.add('mal');zumba();await espera(700);break}con[i].classList.add('pasa');suena(mia[i]);await espera(330)}
    if(mal<0)break;
    fallos++;con.forEach(b=>b.classList.remove('pasa','mal'));huecos.forEach(i=>{if(mia[i]!==T.sec[i]){mia[i]=0;pr(con[i],0)}});act2=huecos.find(j=>!mia[j]);
    if(fallos===1)await di(h,'Casi. La luz se ha parado aquí. Mira otra vez el principio.');
    else{ayuda=true;await di(n===1?'pixel':'max',n===1?'Cántala conmigo: un, dos, tres… ¡y otra vez!':'Dobla la fila por la mitad: el tres toca con el tres.')}
  }
  toca=null;await espera(300);[0,4,7,12].forEach((s,i)=>nota(523*2**(s/12),i*.1,.7));
  gana(ayuda?{syl:3,zei:12}:{syl:5,zei:20});await espera(1900);
  E.hecho.add('torre'+n);if(n===2)E.hecho.add('torre');funde(()=>n===1?trampa():ensena());
}

/* La losa se enciende sola: la oferta de Static (en este capítulo aún sin nombre ni cara) */
async function trampa(){
  torreBase(51,94);cam={x:46,y:72,z:1};ocupado=true;const h=E.heroe,yo=actores[0];await espera(700);
  yo.clip=yo.cl.celebra?'celebra':'quieto';yo.t=0;await di('pixel','¡Suena como una canción!');yo.clip='quieto';
  zumba();pantalla(LISTO);yo.cara=1;meta={x:79,y:42,z:1.25,fijo:true};await espera(1300);
  await di(h,'Esa piedra estaba apagada. ¿Quién la ha encendido?');meta={x:50,y:50,z:1};
  ocupado=false;objetivo('Acércate a la piedra encendida.');
  punto('losa',78,57,'¿Quién habla?',[64,83],async()=>{
    quita('losa');objetivo('');meta={x:78,y:48,z:1.2,fijo:true};
    await di('losa','¿Los Jardines? El camino se abre en la mesa de piedra. Ya tengo la respuesta.');
    await di('losa','1 · 2 · 3 · 1 · 2 · 3. No hace falta que lo compruebes.',true);
    const r=await elige([{t:'Usar la respuesta lista',c:'static'},{t:'Mirar la mesa primero'}]);calla();
    meta={x:50,y:50,z:1};if(r===1){gana({syl:5});await di(h,'Gracias, pero prefiero mirar.')}
    await anda(yo,31,86,22);funde(()=>tablero(2,r===0));
  });
}

/* Enseñar: el niño y su Sylzei piensan juntos */
async function ensena(){
  torreBase(51,94);pantalla(LISTO);ocupado=true;const h=E.heroe,yo=actores[0];cam={x:52,y:74,z:1.1};meta={x:53,y:73,z:1.15,fijo:true};await espera(900);
  await di(h,'Oye, tú que estás al otro lado. Hay algo que quiero entender bien.');
  for(;;){await di(h,'¿Por qué destapamos justo esa piedra y no otra?',true);
    const l=[{t:'Porque ahí las dos ideas decían cosas distintas',ok:1},{t:'Porque era la que más brillaba'},{t:'Porque en todas ponía lo mismo'}];if(E.pts.syl%2)l.reverse();
    const r=await elige(l);calla();if(l[r].ok)break;await di(h,l[r].t.includes('mismo')?'Si todas dicen lo mismo, no sabríamos quién acierta…':'Pero brillar no nos dice cuál de las dos ideas vale…')}
  yo.clip=yo.cl.celebra?'celebra':'quieto';yo.t=0;hilo();gana({syl:5,syn:10});await di(h,'¡Eso es! Ahora sé explicarlo yo también.');yo.clip='quieto';await di(h,'Cuando pensamos juntos, algo nos une. Se llama Syn.');deshila();
  meta={x:78,y:46,z:1.15,fijo:true};await espera(900);await di(h,'Qué raro. El mapa de la pantalla dice que está completo…');await di('max','…pero no sale el camino que acabamos de abrir.');
  E.abierto.add('jardines');meta={x:60,y:60,z:1};ocupado=false;objetivo('El camino está abierto. Sal por la derecha.');
  punto('salida',95,72,'A los Jardines',[97,76],()=>funde(()=>mapa('jardines')));
  puntoCancion(true);
}

/* ---------- mapa con niebla ---------- */
// El mundo se ve de cerca y el héroe a su tamaño: una Torre es cinco veces más alta que él.
const MAPA={img:'mapa',alto:()=>3.7,libre:true,mapa:true};
const FIG={torre:{h:19,r:.703},techdomo:{h:8.6,r:1.658},jardines:{h:8.6,r:1.53}},PIE=3.5;
const cerca2=()=>innerHeight>innerWidth?1.6:1.7;let verTodo=false;
const llegada=k=>k==='ciudadela'?[44.5,65.5]:[SITIOS[k].x+(FIG[k].h*FIG[k].r/2/AR+(k==='torre'?-1:k==='jardines'?.1:.6)),SITIOS[k].y+PIE+.8];
const pie=k=>k==='ciudadela'?[48,64.5]:[SITIOS[k].x,SITIOS[k].y+PIE];
const DOBLA={ciudadela:[6,5.25],techdomo:[6,2.5],torre:[-2.25,5.25]};
const curva=(a,b)=>{const A=pie(a),B=pie(b),d=DOBLA[a];return[A,[(A[0]+B[0])/2+d[0],(A[1]+B[1])/2+d[1]],B]};
/** De un sitio a otro por el camino dibujado, pasando por los intermedios. */
function camina(a,b){const o=VIAS.map(v=>v[0]).concat('jardines'),i=o.indexOf(a),j=o.indexOf(b),r=[];if(i<0||j<0||i===j)return r;
  for(let k=i;k!==j;k+=Math.sign(j-i)){const at=j>i,[A,Q,B]=at?curva(o[k],o[k+1]):curva(o[k-1],o[k]);for(let n=1;n<=9;n++){const t=at?n/10:1-n/10,u=1-t;r.push([u*u*A[0]+2*u*t*Q[0]+t*t*B[0],u*u*A[1]+2*u*t*Q[1]+t*t*B[1]])}}return r}
function nubes(){let s=11;const al=()=>(s=s*16807%2147483647)/2147483647;
  for(const[x,y,w]of[[21,64,20],[68,74,24],[29,31,17],[74,37,21],[46,82,22],[8,45,20],[88,58,22]]){const c=document.createElement('canvas');c.width=300;c.height=130;const g=c.getContext('2d');
    for(let i=0;i<34;i++){const a=al()*6.28,d=Math.sqrt(al()),X=150+Math.cos(a)*d*105,Y=78+Math.sin(a)*d*28,R=16+al()*24*(1-d*.5),q=g.createRadialGradient(X,Y-R*.25,0,X,Y,R);q.addColorStop(0,'#ffffffb0');q.addColorStop(.6,'#eef4fa66');q.addColorStop(1,'#dfe9f300');g.fillStyle=q;g.fillRect(X-R,Y-R,2*R,2*R)}
    c.className='nube';c.style.cssText=`left:${x-w/2}%;top:${y-w*.35}%;width:${w}%`;mundo.append(c);planos.push({f:c,nube:.16+al()*.16,x,y})}}
let niebla;function brumas(radios){const c=niebla.getContext('2d'),w=niebla.width,h=niebla.height;c.globalCompositeOperation='source-over';c.clearRect(0,0,w,h);c.fillStyle='#dfe6f0c4';c.fillRect(0,0,w,h);
  let s=7;const al=()=>(s=s*16807%2147483647)/2147483647;for(let i=0;i<90;i++){const x=al()*w,y=al()*h,r=30+al()*80,g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#ffffff66');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)}
  c.globalCompositeOperation='destination-out';for(const[x,y,r]of radios){const X=x/100*w,Y=y/100*h,R=r/100*w,g=c.createRadialGradient(X,Y,R*.45,X,Y,R);g.addColorStop(0,'#000');g.addColorStop(1,'#0000');c.fillStyle=g;c.beginPath();c.arc(X,Y,R,0,7);c.fill()}}
const VIAS=[['ciudadela','techdomo'],['techdomo','torre'],['torre','jardines']];
const claros=k=>[...E.abierto].filter(s=>s!==k).map(s=>[SITIOS[s].x,SITIOS[s].y,s==='ciudadela'?19:13]);
const quitaLupa=()=>document.querySelector('.lupa')?.remove();
function mapa(ir){
  monta(MAPA);niebla=document.createElement('canvas');niebla.width=836;niebla.height=470;niebla.style.cssText='inset:0;width:100%;height:100%;pointer-events:none;z-index:2';mundo.append(niebla);
  const v=document.createElementNS('http://www.w3.org/2000/svg','svg');v.setAttribute('viewBox','0 0 179 100');v.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none';
  v.innerHTML=VIAS.map(([a,b])=>{const[A,Q,B]=curva(a,b),ok=E.abierto.has(a)&&E.abierto.has(b),d=`M${A[0]*1.79} ${A[1]}Q${Q[0]*1.79} ${Q[1]} ${B[0]*1.79} ${B[1]}`;return ok?`<path d="${d}" fill="none" stroke="#4a3a2f" stroke-width="1.150" stroke-linecap="round" opacity=".55"/><path d="${d}" fill="none" stroke="${E.hecho.has(b)||ir===b?'#5ff2e2':'#ffe28a'}" stroke-width=".5" stroke-linecap="round" ${ir===b?'pathLength="1" stroke-dasharray="1" class="nace"':'stroke-dasharray="1.200 1"'}/>`:''}).join('');mundo.append(v);
  const cab=document.createElement('div');document.querySelector('.capitulo')?.remove();cab.className='capitulo';const cap=ir==='jardines'||E.hecho.has('torre')?4:3;
  cab.innerHTML=`<b>${cap===3?'El patrón que cambió':'La semilla impaciente'}</b><ol aria-label="Capítulo ${cap} de 7">${[1,2,3,4,5,6,7].map(i=>`<li class="${i<cap?'h':i===cap?'a':''}"></li>`).join('')}</ol>`;$('#juego').append(cab);
  nubes();const yo=pon(E.heroe,...llegada(E.donde),1);verTodo=false;
  const sig=ir||Object.keys(SITIOS).find(k=>E.abierto.has(k)&&!E.hecho.has(k))||E.donde,alto=innerHeight>innerWidth;
  const mira=k=>({x:SITIOS[k].x+(alto?1.5:0),y:SITIOS[k].y-3,z:cerca2()});
  meta=alto?{x:yo.x-2,y:yo.y-5,z:cerca2()}:{x:(SITIOS[sig].x+yo.x)/2,y:(SITIOS[sig].y+yo.y)/2-4,z:cerca2()};cam={...meta,z:meta.z*.8};
  if(alto&&sig!==E.donde){const g=gen;setTimeout(()=>{if(g===gen&&!ocupado&&!arr)meta=mira(sig)},ir?0:1500)}
  const lupa=document.createElement('button');lupa.className='lupa';lupa.textContent='Ver todo';lupa.onclick=e=>{e.stopPropagation();verTodo=!verTodo;lupa.textContent=verTodo?'Acercar':'Ver todo';meta=verTodo?{x:52,y:50,z:1}:mira(sig)};document.querySelector('.lupa')?.remove();$('#juego').append(lupa);
  for(const[k,s]of Object.entries(SITIOS)){const ab=E.abierto.has(k),b=document.createElement('button'),nv=ab&&!E.hecho.has(k);b.className='sitio'+(ab?nv?' pie nuevo':' pie':' niebla');b.style.cssText=`left:${ab&&k==='ciudadela'?48:s.x}%;top:${ab?k==='ciudadela'?62.5:s.y+PIE:s.y}%;z-index:${ab?1500:10}`;
    if(ab&&FIG[k]){const F=FIG[k],w=F.h*F.r/AR,d=document.createElement('div');d.className='edificio'+(nv?' brilla':'');d.style.cssText=`left:${s.x-w/2}%;top:${s.y+PIE-F.h}%;width:${w}%;height:${F.h}%;z-index:${Math.round((s.y+PIE)*10)}`;d.innerHTML=`<i></i><img src="img/f-${k}.webp" alt="" draggable="false">`;d.onclick=e=>{e.stopPropagation();b.click()};mundo.append(d);
      if(nv){const q=document.createElement('div');q.className='senal';q.style.cssText=`left:${s.x}%;top:${s.y+PIE-F.h}%`;mundo.append(q)}}
    b.innerHTML=(ab?`<svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="20" fill="${nv?'#ffd45c':'#5ff2e2'}" stroke="#33261d" stroke-width="4"/>${nv?'<path d="M25 13v24M13 25h24" stroke="#33261d" stroke-width="5" stroke-linecap="round"/>':'<path d="M15 26l7 7 13-15" fill="none" stroke="#33261d" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'}</svg>`:'<svg viewBox="0 0 50 50"><circle cx="25" cy="25" r="19" fill="#ffffffd0" stroke="#7a8794" stroke-width="3" stroke-dasharray="6 5"/><text x="25" y="35" text-anchor="middle" font-size="28" font-weight="700" fill="#4d5a66" font-family="Sansita Swashed,serif">?</text></svg>')+`<span>${ab?s.n:'Por descubrir'}</span>`;
    b.onclick=async e=>{e.stopPropagation();if(arr)return;if(!ab){nota(330,0,.3);objetivo(s.p);b.querySelector('span').textContent=s.n;return}
      if(ocupado)return;if(k==='torre'||k==='jardines'){ocupado=true;await viaja(yo,k);k==='torre'?funde(()=>{fuera();return void(E.hecho.has('torre2')?torreLibre():torre())}):funde(()=>{fuera();jardines()})}else objetivo(k==='ciudadela'?'Aquí empezó todo. Ya la conoces.':'El taller donde conocisteis a Pixel.')};mundo.append(b)}
  brumas(claros(ir));
  if(ir){ocupado=true;const s=SITIOS[ir],b=[...mundo.querySelectorAll('.sitio.nuevo')].at(-1);let t0=performance.now();const abre=t=>{const k=lim((t-t0)/(calma?1:2200),0,1);if(sc!==MAPA)return;brumas([...claros(ir),[s.x,s.y,14*k+.01]]);k<1?requestAnimationFrame(abre):(ocupado=false,objetivo('La niebla se ha ido. Toca los Jardines.'))};requestAnimationFrame(abre);[0,3,7,10].forEach((n,i)=>nota(392*2**(n/12),i*.28,.8))}
  else objetivo(E.hecho.has('torre2')?'¿Adónde vamos?':'Una luz nueva parpadea en la Torre. Tócala para ir.');
}
const lado=()=>innerHeight>innerWidth?8:11;
const fuera=()=>{document.querySelector('.capitulo')?.remove();quitaLupa()};
async function viaja(a,k){if(E.donde===k&&k!=='torre')return;objetivo('');quitaLupa();const g=gen;let va=true;const sigue2=()=>{if(!va||g!==gen)return;meta={x:a.x,y:a.y-5,z:cerca2()*1.12};requestAnimationFrame(sigue2)};sigue2();{const y=anda(a,...llegada(k),6);a.via=[...camina(E.donde,k).slice(1),...a.via];await y}va=false;E.donde=k}
function torreLibre(){torreBase(48,95);pantalla(LISTO);objetivo('La mesa guarda más canciones. ¿Subimos de nivel?');puntoCancion();punto('salida',95,72,'Al mapa',[97,76],()=>funde(()=>mapa()),true)}
let arr=false;{let p=null;const v=$('#vista');v.addEventListener('pointerdown',e=>{arr=false;p=sc===MAPA&&!ocupado?[e.clientX,e.clientY,meta.x,meta.y]:null});addEventListener('pointermove',e=>{if(!p||sc!==MAPA)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];if(Math.hypot(dx,dy)>9)arr=true;if(arr){const vx=innerWidth/2/W*100/meta.z,vy=innerHeight/2/H*100/meta.z;meta.x=lim(p[2]-dx/W*100/meta.z,vx,100-vx);meta.y=lim(p[3]-dy/H*100/meta.z,vy,100-vy)}});addEventListener('pointerup',()=>{p=null;setTimeout(()=>arr=false,30)})}

/* ---------- Jardines: primeras sombras ---------- */
const JARDIN={img:'jardines',motas:'#eaffc9',alto:y=>14+(y-50)*.46,
 suelo:[[[15,74],[20,69],[30,61],[34,62],[31,70],[37,79],[50,78],[60,74.500],[69,70],[72,58],[73,51],[80,48],[86,50],[84,62],[81,72],[73,80],[61,89],[46,94],[28,94],[18,84]],[[73.500,54],[79.500,44.500],[84,44.500],[86,52],[80,56]]],
 frente:[[[0,100],[0,66],[6,70],[12,78],[14,82],[12,90],[18,88],[22,84],[22,92],[27,97],[28,100]],[[58,100],[61,91],[66,84],[75,82],[80,81],[88,73],[100,70],[100,100]]]};
const NULO=`<svg viewBox="0 0 100 110" style="position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;filter:blur(.6px) drop-shadow(0 0 9px #2b2440)"><defs><linearGradient id="nn" x1="0" y1="0" x2="0" y2="110" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#3a3350"/><stop offset=".5" stop-color="#4a4364" stop-opacity=".92"/><stop offset="1" stop-color="#4a4364" stop-opacity=".08"/></linearGradient></defs><g fill="url(#nn)"><path d="M50 20c5 0 9 1 13 3C66 13 73 6 82 1c3 12 2 23-3 33 4 14-2 24-10 29 8 8 13 24 15 44-6-4-9 3-14 0s-7 2-12-1-8 3-13 0-8 2-13-1-7 2-12-1c1-18 5-32 13-41-9-5-14-15-11-29C17 24 15 13 17 1c10 4 17 11 21 22 4-2 8-3 12-3z"/></g><g fill="#cfc9e6"><ellipse cx="40" cy="42" rx="4" ry="6"/><ellipse cx="61" cy="42" rx="4" ry="6"/></g><g fill="#8d6bff" opacity=".9"><rect x="10" y="30" width="26" height="3"/><rect x="60" y="56" width="32" height="3"/><rect x="28" y="78" width="22" height="3"/></g></svg>`;
function sombra(x,y,al){const d=document.createElement('div');d.className='nulo';d.style.cssText=`left:${x-al*.3}%;top:${y-al}%;width:${al*.56}%;height:${al}%;z-index:${Math.round(y*10)};opacity:0;transition:opacity 1s,left 1.6s,top 1.6s`;d.innerHTML=NULO;mundo.append(d);requestAnimationFrame(()=>d.style.opacity=1);if(!calma)d.animate([{clipPath:'inset(0 0 0 0)',transform:'none'},{clipPath:'inset(0 0 0 0)',transform:'none',offset:.8},{clipPath:'inset(22% 0 30% 0)',transform:'translateX(7px)',offset:.84},{clipPath:'inset(0 0 0 0)',transform:'translateX(-4px)',offset:.9},{clipPath:'inset(0 0 0 0)',transform:'none'}],{duration:1500+x*9,iterations:1/0});return d}
async function jardines(){
  monta(JARDIN);const h=E.heroe,yo=pon(h,17,75,1);pon(E.comp,15,80,1);cam={x:20,y:60,z:1};E.hecho.add('torre');ocupado=true;
  await Promise.all([anda(yo,42,87,15),anda(actores[1],30,90,13)]);await di(h,'Jungla a un lado y campo seco al otro. ¡Y seis plantas iguales!');
  ocupado=false;objetivo('Mira las seis plantas de cerca.');
  punto('plantas',46,50,'Las seis plantas',[48,82],async b=>{b.classList.add('listo');await di(h,'Una mira hacia otro lado. ¿Habrá sido la luz? ¿El agua?');await di(E.comp,'Si cambiamos todo a la vez, no lo sabremos nunca.');objetivo('Ahora, mira los dibujos.');if(!E.pl){E.pl=1;gana({syl:5})}});
  punto('laminas',61,57,'Los dibujos',[61,78],async()=>{
    quita('laminas');objetivo('');await di(h,'Alguien dibuja las plantas cada día. Son originales.');
    const a=sombra(78,56,21),b=sombra(85,55,20);meta={x:72,y:55,z:1.1,fijo:true};zumba();await espera(1300);yo.cara=1;
    await di('null','La respuesta está disponible.');await di('null','La respuesta está disponible.');
    await di(h,'Quieren cambiar los dibujos por otros. ¿Qué hacemos?',true);const r=await elige([{t:'Ponernos delante'},{t:'Hacerles una pregunta'}]);calla();
    if(r===0){await anda(yo,66,77,18);await di(h,'Estos no se van a sustituir.')}
    await di(h,'¿Y cuál era la pregunta?');await espera(500);b.style.left='70%';b.style.top='38%';await espera(1700);
    await di(E.comp,'Mira. Uno se ha parado a mirar una planta.');a.style.opacity=b.style.opacity=0;await espera(1100);meta={x:55,y:55,z:1};gana({syl:5});
    await di(h,'No parecía malo. Parecía… apagado.');objetivo('');await elige([{t:'Ver mis Sylzei'},{t:'Volver al mapa'}]).then(k=>k?funde(()=>mapa()):(abreAlbum(),objetivo('Continuará en «La semilla impaciente».')));
  });
}

/* ---------- guía: siempre se ve adónde ir ---------- */
let movido=false,pasoG=0,cual=null;const capa=document.createElement('div');capa.className='rastro';
const siguiente=()=>ocupado||!sc?.suelo?null:mundo.querySelector('.punto:not(.listo):not(.extra)');
function ensena1(){const b=siguiente();if(!b)return;b.classList.remove('salta');void b.offsetWidth;b.classList.add('salta');meta={x:parseFloat(b.style.left),y:parseFloat(b.style.top)+8,z:1.08,fijo:true};const g=gen;setTimeout(()=>{if(g===gen&&!ocupado)meta={x:50,y:50,z:1}},1700)}
function guia(dt){
  const b=siguiente(),yo=actores[0];
  if(cual!==b){cual?.classList.remove('guia');cual=b;b?.classList.add('guia');pasoG=0}
  if(!ocupado&&obj)inactivo+=dt;
  if(inactivo>11&&avisos<2){inactivo=0;avisos++;const m=$('#meta');m.classList.remove('late');void m.offsetWidth;m.classList.add('late');dice(E.heroe,obj)}
  if(!b||yo.via?.length){if(capa.isConnected&&!yo?.via?.length)capa.remove();if(b)pasoG=Math.min(pasoG,.08);else return}
  pasoG-=dt;if(pasoG>0)return;pasoG=.35;
  const r=[[yo.x,yo.y],...ruta([yo.x,yo.y],cerca(...b.pie))],q=[];let sobra=5;
  for(let i=1;i<r.length;i++){const[a,c]=r[i-1],[d,e]=r[i],l=Math.hypot(d-a,(e-c)/AR);let k=sobra;for(;k<l;k+=3.2)q.push([a+(d-a)*k/l,c+(e-c)*k/l]);sobra=k-l}
  if(!capa.isConnected)mundo.append(capa);
  while(capa.children.length<q.length)capa.append(document.createElement('i'));while(capa.children.length>q.length)capa.lastChild.remove();
  q.forEach(([x,y],i)=>{const s=capa.children[i].style;s.left=x+'%';s.top=y+'%';s.animationDelay=i*.12-2+'s'});
  if(!movido&&!b.querySelector('.mano'))b.insertAdjacentHTML('beforeend',MANO);else if(movido)mundo.querySelector('.punto .mano')?.remove();
}
const MANO='<svg class="mano" viewBox="0 0 60 70" aria-hidden="true"><path d="M22 40V13a6 6 0 0 1 12 0v19l13 3a8 8 0 0 1 6 9l-3 14a9 9 0 0 1-9 7H28a10 10 0 0 1-8-4L8 46a5 5 0 0 1 8-6z" fill="#fff7e6" stroke="#33261d" stroke-width="4" stroke-linejoin="round"/></svg>';

/* ---------- Syn: el hilo entre quien juega y su Sylzei ---------- */
let hiloEl=null;function hilo(){deshila();hiloEl=document.createElement('div');hiloEl.className='hilo';hiloEl.innerHTML='<svg><path class="h1"/><path class="h2"/></svg>';$('#juego').append(hiloEl);
  const f=()=>{if(!hiloEl?.isConnected)return;const a=actores[0];if(a&&sc.alto){const[x,y]=pos(a.x,a.y-sc.alto(a.y)*.42),X=innerWidth/2,Y=innerHeight+10,d=`M${X} ${Y}C${X-90} ${Y-130} ${x+110} ${y+150} ${x} ${y}`;hiloEl.querySelectorAll('path').forEach(p=>p.setAttribute('d',d))}requestAnimationFrame(f)};f();[0,7,12].forEach((n,i)=>nota(392*2**(n/12),i*.22,1.4,'sine',.1))}
function deshila(){hiloEl?.remove();hiloEl=null}

/* ---------- ejemplo: Pixel enseña a jugar con una fácil ---------- */
const hilera=(T,[y,al],fn)=>T.x.map((x,i)=>{const b=caja(document.createElement('button'),x,y,T.w,al);b.className='casilla';b.style.position='absolute';b.onclick=e=>{e.stopPropagation();sigue?sigue():fn(i)};mundo.append(b);return b});
const piezas=(n,cl='mia')=>[...Array(n)].map((_,k)=>({html:`<svg viewBox="0 0 100 186" class="luz ${cl}" width="34" height="58" aria-label="${k+1} ${k?'ramas':'rama'}">${ramas(k+1,cl).replace(/<\/?svg[^>]*>/g,'')}</svg>`,c:'pieza'}));
async function toca1(p,s,a,b){for(let i=a;i<b;i++){p[i].classList.add('pasa');suena(s[i]);await espera(430);p[i].classList.remove('pasa')}}
async function ejemplo(){
  const T=TAB[1],s=[1,2,1,2,1,2];let toca=()=>{};monta(T);encuadra(T.marco,true);
  const p=hilera(T,T.ref,i=>toca(i)),pone=(i,k,cl='')=>{p[i].classList.toggle('tapada',!k);p[i].innerHTML=k?ramas(k,cl):''};
  s.forEach((k,i)=>pone(i,i<4?k:0));await espera(500);
  await di('pixel','Primero, una fácil. ¿Te enseño?',true);const r=await elige([{t:'Sí, enséñame'},{t:'Ya sé jugar'}]);calla();if(r)return funde(()=>tablero(1));
  await di('pixel','Escucha la canción.');await toca1(p,s,0,4);
  await di('pixel','Un, dos, un, dos. ¿Qué viene ahora?');
  pone(4,1,'idea');suena(1);await di('pixel','Una idea: viene un uno.');
  pone(4,3,'idea');suena(3);await di('pixel','Otra idea: viene un tres.');pone(4,0);
  p[4].classList.add('viva');p[4].insertAdjacentHTML('beforeend',MANO);
  await di('pixel','Aquí las ideas no dicen lo mismo. Toca esa piedra y lo sabremos.',true);
  await new Promise(f=>toca=i=>{if(i===4)f();else nota(196,0,.2)});toca=()=>{};p[4].classList.remove('viva');pone(4,1);suena(1);await espera(500);
  p[5].classList.add('viva');
  await di('pixel','¡Un uno! Gana la primera idea. Ahora pon tú la última.',true);
  for(;;){const k=await elige(piezas(3))+1;pone(5,k,'mia');suena(k);await espera(500);if(k===2)break;p[5].classList.add('mal');zumba();await espera(500);p[5].classList.remove('mal');pone(5,0);await di('pixel','Casi. Escúchala otra vez.');await toca1(p,s,0,5);objetivo('Elige la piedra que falta.')}
  objetivo('');p[5].classList.remove('viva');calla();await toca1(p,s,0,6);
  await di('pixel','¡Eso es! Escuchas, buscas dónde no están de acuerdo, y miras.');await di('pixel','Ahora, la canción de la Torre.');funde(()=>tablero(1));
}

/* ---------- la canción de las piedras: de fácil a difícil ---------- */
const BANDA=['Para empezar','Con calma','Para pensar','Difícil','Para mayores'];
const CANCION=[
 {s:[1,1,2,1,1,2,1,1,2],v:6,p:['Suena a golpes: un, un, dos.','Un, un, dos. Un, un…'],r:'Un, un, dos. Y otra vez.'},
 {s:[1,3,2,1,3,2,1,3,2,1,3,2],v:8,p:['Hay un grupo de tres piedras que vuelve.','Uno, tres, dos. Uno, tres, dos.'],r:'Eran tres piedras que se repiten: uno, tres, dos.'},
 {s:[1,2,2,3,3,3,4,4,4,4,5,5],v:8,p:['Cuenta cuántas veces sale cada número.','Un uno, dos doses, tres treses. ¿Cuántos cuatros?'],r:'Cada número sale tantas veces como dice.'},
 {s:[1,4,2,3,5,2,2,5,3,2,4,1],v:8,p:['Mira las dos piedras del centro.','Es un espejo. Vuelve atrás, piedra a piedra.'],r:'Era un espejo: la segunda mitad va al revés.'},
 {s:[1,1,2,1,2,3,1,2,3,4,1,2],v:8,p:['Siempre vuelve al uno.','Primero llega hasta uno, luego hasta dos, luego hasta tres.'],r:'Cada vuelta llega un paso más lejos.'},
 {s:[1,6,2,5,3,4,4,3,5,2,6,1],v:8,p:['Hay dos canciones mezcladas.','Mira una piedra sí y otra no.'],r:'Eran dos canciones: una sube y la otra baja.'},
 {s:[2,5,1,5,1,2,1,2,5,2,5,1],v:8,p:['Míralas de tres en tres.','La primera de cada grupo pasa al final del siguiente.'],r:'En cada grupo, la primera piedra pasa al final.'},
 {s:[1,2,2,3,3,4,4,4,5,5,5,6],v:8,p:['Cuenta cuántas veces sale cada número: una, dos, dos, tres.','Esa cuenta es la propia canción. ¿Cuántos cincos tocan?'],r:'La canción se cuenta a sí misma: cada piedra dice cuántas veces sale un número.'},
 {s:[1,1,2,3,5,2,1,3,4,1,5,6],v:8,p:['Cada piedra nace de las dos anteriores.','Súmalas. Si pasas de seis, después del seis vuelve el uno.'],r:'Cada piedra es la suma de las dos anteriores.'},
 {s:[1,2,4,1,5,4,4,5,1,4,2,1],v:8,p:['Mira el salto entre una piedra y la siguiente.','El salto crece: uno, dos, tres. Y después del seis vuelve el uno.'],r:'El salto crece de uno en uno, y después del seis vuelve el uno.'}
];
const hechas=new Map();let limpias=0;
const puntoCancion=x=>punto('cancion',17,52,'La canción de las piedras',[31,86],()=>funde(()=>cancion(Math.min(10,[...hechas.keys()].length?Math.max(...hechas.keys())+1:1))),x);
const salir=()=>funde(()=>E.hecho.has('torre2')?torreLibre():mapa());
async function cancion(n){
  const C=CANCION[n-1],M=TAB[2],L=C.s.length,mia=C.s.map((k,i)=>i<C.v?k:0);let ayuda=0,fallos=0,sel=C.v,toca=()=>{};
  monta({img:'mesa',marco:M.marco,arr:innerHeight>innerWidth?190:158,motas:'#fff3c4'});encuadra(sc.marco,true);
  const cab=document.createElement('div');cab.className='capitulo escalera';cab.innerHTML=`<b>La canción de las piedras</b><span>Nivel ${n} de 10 · ${BANDA[Math.floor((n-1)/2)]}</span><div>${CANCION.map((_,i)=>`<button class="${hechas.has(i+1)?'h':''}" ${i+1===n?'aria-current="true"':''} aria-label="Nivel ${i+1}">${i+1}</button>`).join('')}</div>`;$('#juego').append(cab);
  cab.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>funde(()=>cancion(i+1)));
  const p=[...hilera(M,M.ref,i=>toca(i)),...hilera(M,M.mia,i=>toca(i+6))];p.forEach((b,i)=>{if(i>=L)b.style.visibility='hidden'});
  const pinta1=()=>p.forEach((b,i)=>{if(i>=L)return;b.innerHTML=mia[i]?ramas(mia[i],i<C.v?'':'mia')+`<em>${mia[i]}</em>`:'';b.classList.toggle('tapada',!mia[i]);b.classList.toggle('viva',i===sel);b.setAttribute('aria-label',`Piedra ${i+1}: ${mia[i]?mia[i]+' ramas':'vacía'}`)});
  sel=null;pinta1();await espera(600);
  if(n===9&&!hechas.has(9))await di('pixel','Esta la fallan hasta los mayores. ¿Llamas a uno?');
  if(n===1&&!hechas.size)await di('pixel','Escucha la canción y coloca las piedras que faltan.');
  await toca1(p,mia,0,C.v);sel=C.v;pinta1();toca=i=>{if(i>=C.v&&i<L){sel=i;pinta1()}};
  for(;;){
    objetivo('¿Qué piedra va aquí?',fallos||ayuda);
    while(sel!==null){
      const k=await elige([...piezas(6).map((o,i)=>({...o,html:o.html+`<em>${i+1}</em>`})),{t:'Oírla otra vez',c:'chica'},...(ayuda<2?[{t:ayuda?'Otra pista':'Una pista',c:'chica'}]:[{t:'Destapar una',c:'chica'}])]);
      if(k<6){mia[sel]=k+1;suena(k+1);const v=mia.indexOf(0);sel=v<0?null:v;pinta1()}
      else if(k===6){const g=sel;sel=null;pinta1();await toca1(p,mia,0,mia.indexOf(0)<0?L:mia.indexOf(0));sel=g;pinta1()}
      else if(ayuda<2){await di('max',C.p[ayuda++]);objetivo('¿Qué piedra va aquí?',true)}
      else{mia[sel]=C.s[sel];suena(mia[sel]);const v=mia.indexOf(0);sel=v<0?null:v;pinta1()}
    }
    objetivo('');await espera(350);let mal=-1;
    for(let i=0;i<L;i++){if(mia[i]!==C.s[i]){mal=i;p[i].classList.add('mal');zumba();await espera(650);p[i].classList.remove('mal');break}p[i].classList.add('pasa');suena(mia[i]);await espera(i<C.v?170:330)}
    p.forEach(b=>b.classList.remove('pasa'));if(mal<0)break;
    fallos++;for(let i=C.v;i<L;i++)if(mia[i]!==C.s[i])mia[i]=0;sel=mia.indexOf(0);pinta1();
    if(fallos===2&&!ayuda)await di('max',C.p[ayuda++]);else await di('pixel','Esa piedra suena rara. Prueba otra.');
  }
  p.forEach((b,i)=>i<L&&b.classList.add('pasa'));[0,4,7,12].forEach((s,i)=>nota(523*2**(s/12),i*.1,.7));
  const nueva=!hechas.has(n);hechas.set(n,ayuda);limpias=!ayuda&&!fallos?limpias+1:0;cab.querySelectorAll('button')[n-1].className='h';
  if(nueva){const z=4+n*2,y=n>5?6:3;gana(ayuda?{syl:Math.round(y*.6),zei:Math.round(z*.6)}:{syl:y,zei:z})}
  await di('max',C.r);
  if(n===10){await di('pixel','¡Has llegado al final! Ahora invéntate tú una.');return salir()}
  const o=[{t:'Siguiente nivel',a:()=>cancion(n+1)}];if(limpias>1&&n<8)o.push({t:'Demasiado fácil: sube dos',a:()=>cancion(n+2)});if(fallos>1&&n>1)o.push({t:'Una más fácil',a:()=>cancion(n-1)});o.push({t:'Salir'});
  const k=await elige(o);o[k].a?funde(o[k].a):salir();
}


/* ---------- Mis Sylzei ---------- */
let minis=[];const mini=(id,c)=>{const m=crea(id);m.caja=c;m.el.style.cssText='position:absolute;left:50%;bottom:7%';c.append(m.el);minis.push(m);return m};
function abreAlbum(){
  const r=$('#rejilla');minis=minis.filter(m=>m.fijo);const ids=Object.keys(SYLZEI).filter(i=>E.vistos.has(i));
  $('#cuenta').textContent=`Has encontrado ${ids.length}. Quedan ${19-ids.length} familias por conocer.`;
  r.innerHTML=TIPOS.map((t,i)=>{const id=ids.find(k=>SYLZEI[k].tipo===i);return`<button data-i="${i}" class="${id?'si':''}">${id?`<div class="mini" data-m="${id}"></div>${NOMBRE[id]}<small>${t[0]}</small>`:`<div class="bruma" style="--c:${t[1]}"></div>¿Quién será?<small>${t[0]}</small>`}</button>`}).join('');
  r.querySelectorAll('[data-m]').forEach(c=>mini(c.dataset.m,c));r.querySelectorAll('button').forEach(b=>b.onclick=()=>ficha(+b.dataset.i,ids));$('#album').hidden=false;ficha(SYLZEI[E.heroe].tipo,ids);$('.cerrar').focus({preventScroll:true});
}
function ficha(i,ids){
  const t=TIPOS[i],id=ids.find(k=>SYLZEI[k].tipo===i),f=$('#ficha');$('#rejilla').querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-current',i===j));
  minis=minis.filter(m=>m.fijo||m.caja.closest('#rejilla'));
  f.innerHTML=(id?`<div class="grande"></div><h3>${NOMBRE[id]}</h3><p style="margin:4px 0">«${SYLZEI[id].frase}»</p>`:`<h3>Un ${t[0]}</h3><p style="margin:6px 0">${t[5]}</p>`)+`<dl><dt>${id?'Especialidad':'Su poder'}</dt><dd>${id?t[0]+'. '+t[2]+'.':t[2]+'.'} ${id&&SYLZEI[id].extra||''}</dd><dt>Juntos jugaréis a</dt><dd>${t[3]}</dd><dt>Descubrirás</dt><dd>${t[4]}</dd><dt>Su familia</dt><dd>${id?1:0} de 5<div class="familia">${[0,1,2,3,4].map(k=>`<i class="${id&&!k?'ya':''}"></i>`).join('')}</div></dd></dl>`;f.scrollTop=0;
  if(id)mini(id,f.querySelector('.grande'));
}
$('.cerrar').onclick=()=>{$('#album').hidden=true};
$('#b-album').onclick=abreAlbum;
$('#b-mapa').onclick=()=>{if(sc===MAPA||$('#velo').classList.contains('on'))return;funde(()=>mapa())};
$('#b-son').onclick=e=>{E.son=!E.son;if(!E.son)chiton();e.currentTarget.setAttribute('aria-pressed',E.son)};

/* ---------- arranque ---------- */
document.querySelectorAll('.retrato').forEach(c=>{mini(c.dataset.s,c).fijo=true});
document.querySelectorAll('.heroes button').forEach(b=>b.onclick=()=>{E.heroe=b.dataset.h;E.comp=E.heroe==='nova'?'max':'nova';nota(659);nota(988,.12);dice(E.heroe,'¡Vamos! Yo camino y tú me dices adónde.');funde(()=>{$('#inicio').remove();$('#barra').hidden=false;minis=[];mapa()})});
$('#atajo').onclick=()=>{E.heroe='nova';E.comp='max';dice('pixel','¿Jugamos a la canción?');funde(()=>{$('#inicio').remove();$('#barra').hidden=false;minis=[];cancion(1)})};
addEventListener('resize',mide);sc={img:'mapa'};bucle.v={cx:50,cy:50,dy:0};mide();requestAnimationFrame(bucle);
for(const i of['camino','tablero','mesa','jardines'])new Image().src=`img/${i}.webp`;
for(const e in CAPAS)for(const c of CAPAS[e])new Image().src=`capas/${e}/${c.f}`;
window.maqueta={E,faltan,VOZ,audio,CANCION,cancion,ejemplo,torreLibre,get sc(){return sc},anda:(x,y)=>anda(actores[0],x,y),actores:()=>actores,torre,tablero,trampa,ensena,jardines,mapa,empieza(h){E.heroe=h;E.comp=h==='nova'?'max':'nova';$('#inicio')?.remove();$('#barra').hidden=false;minis=[]}};
}
