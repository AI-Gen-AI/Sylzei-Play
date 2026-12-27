import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import M from './medidas.json';
import CL from './clips.json';
import GLB from './maquina.glb';
import VZ from './voces.json';
const $=s=>document.querySelector(s),Q=new URLSearchParams(location.search),RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const VEL=+Q.get('v')||1,esp=ms=>{const g=GEN;return new Promise(r=>setTimeout(()=>g===GEN&&r(),ms/VEL))};let GEN=0,tabla=null;
const b3=(x,y,z)=>new T.Vector3(x,z,-y);            // Blender → three
const lerp=(a,b,t)=>a+(b-a)*t,sua=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2;

/* ───────── escena ───────── */
const gl=$('#gl'),R=new T.WebGLRenderer({canvas:gl,alpha:true,antialias:true,powerPreference:'high-performance'});
R.outputColorSpace=T.SRGBColorSpace;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
const E=new T.Scene(),cam=new T.PerspectiveCamera(45,1,1,60);
E.add(new T.HemisphereLight(0xdcecf2,0x6d7a70,1.55));
const sol=new T.DirectionalLight(0xfff4e6,2.1);sol.position.set(-3.5,11,5.5);sol.target.position.set(0,0,2);E.add(sol,sol.target);
sol.castShadow=true;sol.shadow.mapSize.set(2048,2048);Object.assign(sol.shadow.camera,{left:-6.5,right:6.5,top:6.5,bottom:-6.5,near:1,far:26});sol.shadow.radius=5;sol.shadow.bias=-.0006;sol.shadow.normalBias=.02;
const calida=new T.PointLight(0xffa050,26,14);calida.position.set(-6,3.5,2);E.add(calida);
const fria=new T.PointLight(0x60e8ff,18,13);fria.position.set(6.5,3,-1);E.add(fria);
const inc=M.T*Math.PI/180,incC=M.TD*Math.PI/180;
function marco(p,a){const o=new T.Group();o.position.copy(b3(...p));o.rotation.x=a;E.add(o);return o}   // y local = normal de la bandeja
const bR=marco(M.red,inc),bC=marco(M.cua,inc),caj=marco(M.caj,incC);
const sombra=(g,geo,y)=>{const m=new T.Mesh(geo,new T.ShadowMaterial({opacity:.34,color:0x0d2a2c}));m.rotation.x=-Math.PI/2;m.position.y=y;m.receiveShadow=true;g.add(m);return m};
const somR=sombra(bR,new T.CircleGeometry(M.R-.17,64),.126),somQ=sombra(bR,new T.PlaneGeometry(M.S[0]-.36,M.S[1]-.36),.126);sombra(bC,new T.PlaneGeometry(M.S[0]-.36,M.S[1]-.36),.126);sombra(caj,new T.PlaneGeometry(M.D[0]-.3,M.D[1]-.3),.086);
const Y={r:.13,c:.13,k:.09};
let meta='shape';const van=d=>d[meta]?'c':'r';let rojo=true;const malla={};
/* hueco dibujado en el suelo de cada bandeja: dice siempre qué va ahí */
const suelo={};for(const k of'rc'){const c=document.createElement('canvas');c.width=512;c.height=300;const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;const m=new T.Mesh(new T.PlaneGeometry(2.56,1.5),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-60}));m.rotation.x=-Math.PI/2;m.position.y=.136;m.renderOrder=-1;(k==='r'?bR:bC).add(m);suelo[k]={c,t,m}}
function hueco(X,x,y,r,cua,hole){const f=(q,k)=>{X.beginPath();if(cua)X.roundRect(x-q*.93,y-q*.93,q*1.86,q*1.86,q*.2);else X.arc(x,y,q,0,Math.PI*2);if(k){X.moveTo(x+r*.42,y);X.arc(x,y,r*.42,0,Math.PI*2,true)}};
 X.save();f(r,hole);X.fillStyle='rgba(10,62,64,.42)';X.fill('evenodd');X.clip('evenodd');X.shadowColor='rgba(4,34,38,.9)';X.shadowBlur=16;X.shadowOffsetY=9;X.lineWidth=12;X.strokeStyle='rgba(6,44,48,.8)';f(r+6,hole);X.stroke();X.restore();X.lineWidth=6;X.strokeStyle='rgba(233,255,250,.85)';f(r,hole);X.stroke()}
function letrero(){for(const k of'rc'){const v=k==='c'?1:0,{c,t}=suelo[k],X=c.getContext('2d');X.clearRect(0,0,512,300);
 if(neutra){t.needsUpdate=true;continue}
 if(meta==='color'){X.globalAlpha=.5;X.fillStyle=v?'#e89422':'#2f66d6';X.beginPath();X.roundRect(6,6,500,288,40);X.fill();X.globalAlpha=1}
 if(meta==='mark')for(const q of[0,1]){const x=q?362:150;hueco(X,x,150,86,q,0);X.save();X.beginPath();q?X.roundRect(x-80,70,160,160,18):X.arc(x,150,86,0,7);X.clip();if(v){X.strokeStyle='rgba(233,255,250,.85)';X.lineWidth=15;for(let i=-300;i<600;i+=36){X.beginPath();X.moveTo(i,300);X.lineTo(i+230,0);X.stroke()}}X.restore()}
 if(meta==='shape')hueco(X,256,150,112,v,0);
 if(meta==='hole'){hueco(X,150,150,86,0,v);hueco(X,362,150,86,1,v)}
 if(meta==='size'){const q=v?50:98;hueco(X,v?176:140,150,q,0,0);hueco(X,v?336:372,150,q,1,0)}t.needsUpdate=true}}
let neutra=false;function bandejas(m,ne=false){meta=m;neutra=ne;rojo=m==='shape'&&!ne;malla.r&&(malla.r.visible=rojo,malla.q.visible=!rojo);somR.visible=rojo;somQ.visible=!rojo;letrero()}
/* contorno de puntos: aquí va una pieza */
function contorno(red){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.lineWidth=17;x.strokeStyle='#fff';x.lineCap='round';x.setLineDash([24,26]);x.beginPath();red?x.arc(128,128,108,0,7):x.roundRect(20,20,216,216,22);x.stroke();
 const m=new T.Mesh(new T.PlaneGeometry(1.35,1.35),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,opacity:0}));m.rotation.x=-Math.PI/2;m.position.y=.14;(red?bR:bC).add(m);return m}
const con={r:contorno(true),c:contorno(false)};con.r.scale.setScalar(.98);
/* halo de luz */
const haloT=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),g=x.createRadialGradient(128,128,30,128,128,126);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.55,'rgba(255,255,255,.42)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,256,256);return new T.CanvasTexture(c)})();
const halo=(w,h,col)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:haloT,color:col,transparent:true,depthWrite:false,opacity:0,blending:T.AdditiveBlending}));m.rotation.x=-Math.PI/2;return m};
const luz={r:halo(3.5,3.5,0xaef4ff),c:halo(3.3,2.8,0xaef4ff)};luz.r.position.y=.135;luz.c.position.y=.135;bR.add(luz.r);bC.add(luz.c);

/* ───────── cara de la máquina ───────── */
const cv=document.createElement('canvas');cv.width=512;cv.height=400;const cx=cv.getContext('2d'),cT=new T.CanvasTexture(cv);cT.colorSpace=T.SRGBColorSpace;
{const v=M.ventana.map(p=>b3(...p)),n=new T.Vector3().subVectors(v[1],v[0]).cross(new T.Vector3().subVectors(v[3],v[0])).normalize().multiplyScalar(.32);v.forEach(p=>p.add(n));
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([v[0],v[1],v[2],v[0],v[2],v[3]].flatMap(p=>[p.x,p.y,p.z]),3));g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,0,1,1,0,1],2));
 E.add(new T.Mesh(g,new T.MeshBasicMaterial({map:cT})));var centroCara=v.reduce((a,p)=>a.add(p),new T.Vector3()).multiplyScalar(.25)}
const cara={modo:'duerme',x:0,y:0,tx:0,ty:0,par:0,sig:2,t:0};
function pintaCara(dt){const f=cara;f.t+=dt;f.x=lerp(f.x,f.tx,1-Math.exp(-dt*9));f.y=lerp(f.y,f.ty,1-Math.exp(-dt*9));f.sig-=dt;if(f.sig<0){f.par=.16;f.sig=2+Math.random()*3}f.par=Math.max(0,f.par-dt);
 const X=cx,W=512,H=400;let g=X.createRadialGradient(W/2,H/2,30,W/2,H/2,330);g.addColorStop(0,f.modo==='duerme'?'#26343b':f.modo==='uy'?'#4a2f3a':'#1d4650');g.addColorStop(1,'#131f27');X.fillStyle=g;X.fillRect(0,0,W,H);
 const c=f.modo==='uy'?'#ffb27a':f.modo==='duerme'?'#6f97a0':f.modo==='bien'?'#a6ffd0':'#9df3ff';X.strokeStyle=X.fillStyle=c;X.shadowColor=c;X.shadowBlur=30;X.lineCap='round';X.lineJoin='round';X.lineWidth=20;
 const ox=f.x*52,oy=f.y*34,b=f.par>0?.12:1;
 for(const s of[-1,1]){const x=W/2+s*92+ox,y=H/2-22+oy;X.beginPath();
  if(f.modo==='duerme'){X.moveTo(x-34,y+8);X.quadraticCurveTo(x,y+30,x+34,y+8);X.stroke()}
  else if(f.modo==='bien'){X.moveTo(x-38,y+20);X.quadraticCurveTo(x,y-46,x+38,y+20);X.stroke()}
  else if(f.modo==='uy'){const j=RM?0:Math.sin(f.t*30)*3;X.ellipse(x+j,y,30,38,0,0,7);X.stroke()}
  else if(f.modo==='piensa'){const h=s<0?16:46;X.roundRect(x-26,y-h*b,52,2*h*b,24);X.fill()}
  else if(f.modo==='duda'){const h=(s<0)===(Math.sin(f.t*3)>0)?14:44;X.roundRect(x-26,y-h,52,2*h,24);X.fill()}
  else if(f.modo==='aja'){X.roundRect(x-32,y-58*b,64,116*b,32);X.fill()}
  else{X.roundRect(x-27,y-46*b,54,92*b,27);X.fill()}}
 X.lineWidth=14;X.beginPath();const mx=W/2+ox*.8,my=H/2+88+oy*.7;
 if(f.modo==='bien'){X.moveTo(mx-52,my-10);X.quadraticCurveTo(mx,my+52,mx+52,my-10)}
 else if(f.modo==='uy'){X.moveTo(mx-40,my+8);X.quadraticCurveTo(mx-20,my-16,mx,my+6);X.quadraticCurveTo(mx+20,my+26,mx+40,my+2)}
 else if(f.modo==='aja')X.ellipse(mx,my+4,17,21,0,0,7);
 else if(f.modo==='piensa'){for(let i=0;i<3;i++){X.globalAlpha=.3+.7*Math.max(0,Math.sin(f.t*5-i*.9));X.moveTo(mx-34+i*34,my);X.lineTo(mx-33+i*34,my)}}
 else if(f.modo!=='duerme'){X.moveTo(mx-22,my);X.quadraticCurveTo(mx,my+14,mx+22,my)}
 X.stroke();X.globalAlpha=1;X.shadowBlur=0;X.fillStyle='rgba(0,0,0,.10)';for(let y=0;y<H;y+=7)X.fillRect(0,y,W,2);
 X.fillStyle='rgba(255,255,255,.05)';X.beginPath();X.moveTo(0,0);X.lineTo(210,0);X.lineTo(40,H);X.lineTo(0,H);X.fill();cT.needsUpdate=true}
function mira(o){if(!o){cara.tx=cara.ty=0;return}const p=o.isVector3?o:o.getWorldPosition(new T.Vector3());cara.tx=T.MathUtils.clamp((p.x-centroCara.x)/4.2,-1,1);cara.ty=T.MathUtils.clamp((centroCara.y-p.y)/2.6+(p.z>3?.35:0),-1,1)}

/* ───────── piezas ───────── */
const COL=[0x2f66d6,0xe89422,0xf49ac4],geo={};
const RAY=[0,1,2].map(i=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle='#'+COL[i].toString(16).padStart(6,'0');x.fillRect(0,0,128,128);x.fillStyle=i===2?'#7d2f58':'#fff8e8';x.fillRect(0,0,128,50);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;t.center.set(0,0);t.rotation=.6;t.repeat.set(3.6,3.6);return t});
function geom(s,h,z){const k=''+s+h+z;if(geo[k])return geo[k];const e=z?.66:1,r=.47*e,l=.43*e,g=.2,sh=new T.Shape(),q=.09*e;
 if(s===2){const V=[[0,.56],[.52,-.36],[-.52,-.36]].map(v=>v.map(n=>n*e)),c=.2;V.forEach((v,i)=>{const a=V[(i+2)%3],b=V[(i+1)%3],P1=[lerp(v[0],a[0],c),lerp(v[1],a[1],c)],P2=[lerp(v[0],b[0],c),lerp(v[1],b[1],c)];i?sh.lineTo(...P1):sh.moveTo(...P1);sh.quadraticCurveTo(...v,...P2)});sh.closePath()}else if(s){sh.moveTo(-l+q,-l);sh.lineTo(l-q,-l);sh.quadraticCurveTo(l,-l,l,-l+q);sh.lineTo(l,l-q);sh.quadraticCurveTo(l,l,l-q,l);sh.lineTo(-l+q,l);sh.quadraticCurveTo(-l,l,-l,l-q);sh.lineTo(-l,-l+q);sh.quadraticCurveTo(-l,-l,-l+q,-l)}else sh.absarc(0,0,r-.03,0,Math.PI*2);
 if(h){const p=new T.Path();p.absarc(0,0,.19*e,0,Math.PI*2,true);sh.holes.push(p)}
 const G=new T.ExtrudeGeometry(sh,{depth:g-.08,bevelEnabled:true,bevelThickness:.04,bevelSize:.035,bevelSegments:4,curveSegments:48});G.translate(0,0,.04);G.rotateX(-Math.PI/2);return geo[k]=G}
const P=[];
/* señal de «esta la puedes devolver a la caja» */
const TAG=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle='#fffdf6';x.strokeStyle='#1f7a70';x.lineWidth=8;x.beginPath();x.arc(64,64,56,0,7);x.fill();x.stroke();x.lineWidth=12;x.lineCap=x.lineJoin='round';x.beginPath();x.moveTo(42,88);x.lineTo(72,88);x.arc(72,68,20,Math.PI/2,-Math.PI/2,true);x.lineTo(36,48);x.moveTo(52,31);x.lineTo(35,48);x.lineTo(52,65);x.stroke();const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return new T.SpriteMaterial({map:t,transparent:true,depthTest:false})})();
const TAGM=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle='#173b44';x.strokeStyle='#fffdf6';x.lineWidth=8;x.beginPath();x.roundRect(8,18,112,92,26);x.fill();x.stroke();x.fillStyle=x.strokeStyle='#9df3ff';x.beginPath();x.roundRect(36,38,16,30,8);x.roundRect(76,38,16,30,8);x.fill();x.lineWidth=7;x.lineCap='round';x.beginPath();x.moveTo(50,84);x.quadraticCurveTo(64,94,78,84);x.stroke();const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return new T.SpriteMaterial({map:t,transparent:true,depthTest:false})})();
function pieza(d){const m=new T.Mesh(geom(d.shape,d.hole,d.size),new T.MeshStandardMaterial({color:d.mark?0xffffff:COL[d.color],map:d.mark?RAY[d.color]:null,roughness:.42,metalness:.02}));m.castShadow=m.receiveShadow=true;
 const ao=new T.Mesh(new T.PlaneGeometry(1.5,1.5),new T.MeshBasicMaterial({map:haloT,color:0x06181c,transparent:true,opacity:.5,depthWrite:false}));ao.rotation.x=-Math.PI/2;
 const h=halo(2.1,2.1,0xfff0a8);h.position.y=.02;const o=new T.Group();const tag=new T.Sprite(TAG);tag.scale.setScalar(.5);tag.position.set(.42,.34,-.22);tag.renderOrder=8;tag.visible=false;o.tag=tag;o.add(m,ao,h,tag);o.d=d;o.m=m;o.ao=ao;o.h=h;o.toca=false;o.giro=(Math.random()-.5)*.5;m.rotation.y=o.giro;P.push(o);return o}

function pon(o,g,x,z,y){g.attach(o);o.lug={g,x,z,y};}
const sitR=()=>rojo?sitios.r:sitios.c,sitios={r:[...[200,20,110,310,250,65].map(g=>[Math.cos(g*Math.PI/180)*1.03,-Math.sin(g*Math.PI/180)*1.0]),[0,0]],c:[[-.97,-.55],[.97,.55],[0,-.55],[0,.55],[.97,-.55],[-.97,.55]]};
let en={r:[],c:[],u:[]};let zon=false;
const ZU=(()=>{const c=document.createElement('canvas');c.width=640;c.height=256;const x=c.getContext('2d');x.fillStyle='rgba(18,58,66,.62)';x.strokeStyle='rgba(157,243,255,.9)';x.lineWidth=7;x.setLineDash([22,16]);x.beginPath();x.roundRect(8,8,624,240,40);x.fill();x.stroke();x.fillStyle='rgba(157,243,255,.95)';x.font='700 190px Andika,sans-serif';x.textAlign='center';x.fillText('?',572,196);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;const m=new T.Mesh(new T.PlaneGeometry(3.4,1.2),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(2.27,.088,0);m.visible=false;caj.add(m);const h=halo(4.2,1.9,0x8ff0ff);h.position.set(2.27,.1,0);caj.add(h);m.h=h;return m})();
function zona(v){zon=v;ZU.visible=v}
const libreEn=k=>{const us=en[k].map(q=>q.sl);let i=0;while(us.includes(i))i++;return i};
const aSitio=(o,k,ms=300)=>{const i=libreEn(k);o.sl=i;o.k=k;en[k].push(o);if(k==='u')return vuela(o,caj,1.02+Math.min(i,3)*.8,0,Y.k,.5,ms);const[x,z]=sitios.c[Math.min(i,5)];return vuela(o,k==='r'?bR:bC,x,z,Y[k],.6,ms)};
const cajX=(i,n)=>{if(zon)return-3.45+i*1.04;const w=Math.min(1.27,7.4/n);return(i-(n-1)/2)*w};
/* vuelo con arco, giro y rebote */
const anim=new Set();
function anima(ms,f){return new Promise(r=>{const a={t:0,ms:ms/VEL,f,r};anim.add(a)})}
async function vuela(o,g,x,z,y,alto=1.5,ms=620,vuelta=0){const a=o.getWorldPosition(new T.Vector3()),qa=o.getWorldQuaternion(new T.Quaternion());g.attach(o);const b=g.localToWorld(new T.Vector3(x,y,z)),qb=g.getWorldQuaternion(new T.Quaternion()),g0=o.m.rotation.y;
 const up=new T.Vector3(0,1,.25);await anima(ms,t=>{const s=sua(t),p=new T.Vector3().lerpVectors(a,b,s).addScaledVector(up,Math.sin(Math.PI*t)*alto);o.position.copy(g.worldToLocal(p));o.quaternion.copy(g.getWorldQuaternion(new T.Quaternion()).invert().multiply(new T.Quaternion().slerpQuaternions(qa,qb,s)));o.m.rotation.x=Math.sin(Math.PI*t)*.5*(vuelta||.6);o.m.rotation.y=g0+vuelta*Math.PI*2*s;o.ao.material.opacity=.5*Math.max(0,1-3*Math.sin(Math.PI*t))});
 o.lug={g,x,z,y};suena('cae');await anima(200,t=>{o.position.y=y+Math.abs(Math.sin(t*Math.PI))*.12*(1-t);o.scale.set(1+.05*(1-t),1-.1*Math.sin(t*Math.PI),1+.05*(1-t))});o.scale.set(1,1,1);o.position.y=y}
const aBandeja=(o,k,opt={})=>{let i=en[k].length;if(modo?.libre){const us=en[k].map(q=>q.sl);i=0;while(us.includes(i))i++}o.sl=i;en[k].push(o);const S=k==='r'?sitR():sitios.c,[x,z]=opt.centro===2?[o.hueco=en[k].find(q=>q!==o&&q.hueco)?.hueco===-.62?.62:-.62,0]:opt.centro?[0,0]:S[Math.min(i,S.length-1)];return vuela(o,k==='r'?bR:bC,x,z,Y[k],opt.alto||1.5,opt.ms||620,opt.vuelta||0)};
const quita=o=>{o.puesta=false;o.k=null;for(const k of'rcu')en[k]=en[k].filter(p=>p!==o)};
async function reparte(ds){const L=ds.map(pieza);L.forEach((o,i)=>{caj.add(o);const x=cajX(i,ds.length);o.position.set(x,Y.k,.0);o.casa=x;o.visible=false});await Promise.all(L.map(async(o,i)=>{await esp(i*90);o.visible=true;const x=o.casa;o.position.set(x+3,2.8,1.5);await vuela(o,caj,x,0,Y.k,.6,480,0)}));return L}
async function vacia(){const L=[...P];await Promise.all(L.map(async(o,i)=>{await esp(i*45);const p=o.position.clone();await anima(380,t=>{o.position.y=p.y+t*t*3;o.scale.setScalar(1-t)});o.removeFromParent()}));P.length=0;en={r:[],c:[],u:[]}}

/* ───────── pizarra: lo que cree la máquina ───────── */
const pz=$('#pizarra'),px=pz.getContext('2d');pz.width=1000;pz.height=560;
const FE={color:['azul','naranja'],shape:['redonda','cuadrada'],hole:['sin agujero','con agujero'],size:['grande','pequeña']};
let trazo=[],idea=null;
const PAL={color:'el color',shape:'la forma',hole:'el agujero',size:'el tamaño',mark:'el dibujo'};let bueno=0;
function icono(X,f,v,x,y,s){X.save();X.translate(x,y);X.lineWidth=10;X.strokeStyle='#39444c';X.lineCap=X.lineJoin='round';const fig=(cx,r,q,h)=>{X.beginPath();if(q===2){X.moveTo(cx,-r*1.02);X.lineTo(cx+r*1.05,r*.8);X.lineTo(cx-r*1.05,r*.8);X.closePath()}else if(q)X.roundRect(cx-r*.92,-r*.92,r*1.84,r*1.84,r*.16);else X.arc(cx,0,r,0,Math.PI*2);if(h){X.moveTo(cx+r*.4,0);X.arc(cx,0,r*.4,0,Math.PI*2,true)}X.fillStyle='#9aa5ab';X.fill('evenodd');X.stroke()};
 if(f==='color'){X.strokeStyle=['#2f6be6','#f08a17','#ec6aa6'][v];X.lineWidth=34;X.beginPath();X.moveTo(-s*1.25,-s*.42);X.lineTo(s*1.05,-s*.62);X.lineTo(-s*1.05,s*.02);X.lineTo(s*1.2,-s*.08);X.lineTo(-s*.95,s*.58);X.lineTo(s*.9,s*.5);X.stroke()}
 if(f==='shape'){X.lineWidth=14;fig(0,s*.86,v,0)}
 if(f==='mark')for(const q of[0,1]){const c=(q?1:-1)*s*.78,r=s*.66;fig(c,r,q,0);if(v){X.save();X.beginPath();q?X.rect(c-r*.92,-r*.92,r*1.84,r*1.84):X.arc(c,0,r,0,7);X.clip();X.lineWidth=s*.16;X.strokeStyle='#39444c';for(let i=-4;i<5;i++){X.beginPath();X.moveTo(c+i*s*.36-s*.5,s);X.lineTo(c+i*s*.36+s*.5,-s);X.stroke()}X.restore()}}
 if(f==='hole'){fig(-s*.78,s*.66,0,v);fig(s*.78,s*.66,1,v)}
 if(f==='size'){const r=v?s*.36:s*.76;fig(-s*(v?.55:.85),r,0,0);fig(s*(v?.55:.85),r,1,0)}X.restore()}
const flecha=(X,x0,x1,y,q)=>{const xe=x0+(x1-x0)*q;X.lineWidth=9;X.strokeStyle='#39444c';X.lineCap=X.lineJoin='round';X.beginPath();X.moveTo(x0,y);X.quadraticCurveTo((x0+xe)/2,y-10,xe,y);X.stroke();X.beginPath();X.moveTo(xe-19,y-18);X.lineTo(xe,y);X.lineTo(xe-20,y+17);X.stroke()};
const caja2=(X,x,y,v)=>{X.save();X.translate(x,y);X.lineWidth=8;X.strokeStyle=v||!rojo?'#a8713a':'#5b8f8a';X.fillStyle='#bfe3dd';X.beginPath();v||!rojo?X.roundRect(-70,-50,140,100,9):X.ellipse(0,0,78,52,0,0,7);X.fill();X.stroke();icono(X,meta,v,0,0,meta==='shape'?37:33);X.restore()};
/* la pizarra compara dos cosas: nuestra regla (no cambia) y lo que la máquina ha entendido */
function pintaPizarra(k=1,ta=0){const X=px;X.clearRect(0,0,1000,560);X.textAlign='center';if(idea===null)return;const T1='#33414a';if(tabla){pintaTabla(X,k,ta);pie(X);return}
 const col=(x,t1,t2,f,vals,q0)=>{X.globalAlpha=Math.min(1,q0*3);X.fillStyle='#55636b';X.font='700 46px Andika';X.fillText(t1,x,62);X.fillStyle=T1;X.font='700 54px Andika';X.fillText(t2,x,124);for(const v of[0,1]){const q=T.MathUtils.clamp(q0*2.4-v*.7,0,1);if(!q)continue;X.globalAlpha=q;const y=228+v*150;{const V=[].concat(vals[v]),z=f==='shape'?52:f==='color'?52:58;V.length>1?V.forEach((w,i)=>icono(X,f,w,x-142,y+(i-.5)*66,z*.56)):icono(X,f,V[0],x-142,y,z)}flecha(X,x-48,x+36,y,q);caja2(X,x+132,y,v)}X.globalAlpha=1};
 col(236,'Nuestra regla',PAL[meta],meta,[0,1],1);
 X.strokeStyle='rgba(70,84,92,.45)';X.lineWidth=5;X.setLineDash([3,17]);X.lineCap='round';X.beginPath();X.moveTo(477,36);X.lineTo(477,456);X.stroke();X.setLineDash([]);
 if(ta||bueno){X.fillStyle=bueno?'rgba(64,178,116,.20)':'rgba(232,140,44,.24)';X.beginPath();X.roundRect(492,8,452,452,26);X.fill()}
 if(idea==='nada'){X.globalAlpha=k;X.fillStyle='#55636b';X.font='700 46px Andika';X.fillText('La máquina cree',752,62);X.fillStyle=T1;X.font='700 170px Andika';X.fillText('?',718,330);X.globalAlpha=1}
 else col(718,'La máquina cree',PAL[idea],idea,val,k);
 if(bueno||ta){const q=bueno?1:Math.min(1,ta*1.6);X.save();X.translate(477,112);X.scale(q,q);X.fillStyle=bueno?'#2f9e63':'#e0822a';X.beginPath();X.arc(0,0,42,0,7);X.fill();X.strokeStyle='#fff';X.lineWidth=11;X.lineCap='round';X.beginPath();for(const y of[-13,13]){X.moveTo(-21,y);X.lineTo(21,y)}if(!bueno){X.moveTo(13,-29);X.lineTo(-13,29)}X.stroke();X.restore()}
 pie(X)}
function pie(X){const f=listo?'¿Cambias alguna? Tócala':quienJ==='tu'?tabla?'Ahora adivinas tú':modo?.busca?'Busca la que está mal':'Ahora enseñas tú':quienJ==='maq'?'Ahora prueba la máquina':'';if(f){X.fillStyle=quienJ==='tu'?'#1f7a70':'#4a5a63';X.font='700 46px Andika';X.fillText(f,477,528)}}
/* ¿en qué se fija? Una tarjeta por idea: las que no encajan se tachan */
function pintaTabla(X,k,ta){const F=tabla.fs,n=F.length,w=Math.min(230,900/n),x0=477-(n-1)*w/2,una=F.length-tabla.fuera.length===1;X.globalAlpha=k;X.fillStyle='#33414a';X.font='700 58px Andika';X.fillText('¿En qué se fija la máquina?',477,74);
 F.forEach((f,i)=>{const x=x0+i*w,y=262,no=tabla.fuera.includes(f),q=no?(tabla.fin||quienJ==='tu'||!ta?1:ta):0,si=tabla.fin&&!no;X.globalAlpha=k*(1-.62*q);X.fillStyle=si?'rgba(64,178,116,.22)':'rgba(255,255,255,.55)';X.strokeStyle=si?'#2f9e63':'#8b979d';X.lineWidth=si?10:6;X.beginPath();X.roundRect(x-w/2+10,y-128,w-20,256,26);X.fill();X.stroke();
  const z=Math.min(44,w*.2);if(f==='size'){icono(X,'size',0,x,y-66,z*.8);icono(X,'size',1,x,y+4,z*.8)}else{icono(X,f,0,x,y-68,z);icono(X,f,1,x,y+18,z)}X.fillStyle='#33414a';X.font='700 38px Andika';X.fillText({color:'color',shape:'forma',hole:'agujero',size:'tamaño',mark:'dibujo'}[f],x,y+112);
  if(q){X.globalAlpha=k;X.strokeStyle='#d5602b';X.lineWidth=13;X.lineCap='round';X.beginPath();X.moveTo(x-w/2+28,y-106);X.lineTo(lerp(x-w/2+28,x+w/2-28,q),lerp(y-106,y+106,q));X.stroke()}});X.globalAlpha=1;
 if(tabla.fin&&!una){X.fillStyle='#1f7a70';X.font='700 44px Andika';X.fillText('Puede ser cualquiera de estas',477,450)}}
let mira2=0;const tacha=async()=>{mira2=1;suena('no');await anima(420,t=>pintaPizarra(1,t));pintaPizarra(1,1)},visto=()=>{bueno=1;suena('tiza');pintaPizarra()};
let val=[0,1];
async function piensa(f,lec){bueno=0;mira2=0;if(lec)val=[0,1].map(v=>f===meta?v:[...new Set(lec.filter(d=>!!d[meta]===!!v).map(d=>d[f]))]);if(f===idea)return;if(idea&&idea!=='nada'){}idea=f;suena('tiza');await anima(750,t=>pintaPizarra(t));pintaPizarra()}

/* ───────── personajes: de pie sobre las tarimas, con la luz del taller ───────── */
const act={},LADO=512,ALTO=320,PIE=[256,470];
const VSH='varying vec2 u;varying vec3 w;void main(){u=uv;vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}';
function actor(id,pos,alt,tar,m){const c=document.createElement('canvas');c.width=c.height=LADO;const t=new T.CanvasTexture(c);t.colorSpace=T.NoColorSpace;t.premultiplyAlpha=true;t.anisotropy=4;const L=LADO/ALTO*alt;
 /* figura */
 const U={map:{value:t},pie:{value:1-PIE[1]/LADO},al:{value:ALTO/LADO},m:{value:m},dim:{value:1},pan:{value:new T.Color(0,0,0)}};
 const mat=new T.ShaderMaterial({uniforms:U,vertexShader:VSH,transparent:true,depthWrite:false,premultipliedAlpha:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,fragmentShader:`
uniform sampler2D map;uniform float pie,al,m,dim;uniform vec3 pan;varying vec2 u;float A(vec2 p,float l){return textureLod(map,p,l).a;}
void main(){vec4 t=textureLod(map,u,0.),t1=textureLod(map,u,1.7);float a=smoothstep(.42,.90,t1.a);if(a<.01)discard;vec4 t2=textureLod(map,u,2.4);vec3 c=mix(t2.rgb/max(t2.a,.01),t.rgb/max(t.a,.01),smoothstep(.80,.99,t1.a)*step(.5,t.a));
 float d=.03;vec2 g=vec2(A(u+vec2(d,0.),4.)-A(u-vec2(d,0.),4.),A(u+vec2(0.,d),4.)-A(u-vec2(0.,d),4.));vec2 n=-g*1.25;            // relieve sacado de la silueta
 float d2=.011;vec2 f=-vec2(A(u+vec2(d2,0.),2.6)-A(u-vec2(d2,0.),2.6),A(u+vec2(0.,d2),2.6)-A(u-vec2(0.,d2),2.6));
 float h=clamp((u.y-pie)/al,0.,1.);float luz=dot(c,vec3(.3,.59,.11));
 c=mix(vec3(luz),c,.93);c=c*.86+vec3(.030,.040,.042);                       // mismo contraste que el taller
 float cielo=.5+.5*clamp(n.y,-1.,1.);c*=mix(vec3(.46,.53,.60),vec3(1.09,1.07,1.02),cielo);   // luz fría de la cúpula, por arriba
 c*=mix(vec3(.42,.46,.40),vec3(1.),smoothstep(0.,.46,h));                    // la tarima les quita luz por abajo
 c+=vec3(.07,.11,.035)*(1.-smoothstep(0.,.34,h))*clamp(-n.y,0.,1.);           // rebote verde de las hojas
 float br=clamp(f.x*m,0.,1.);c+=vec3(.62,.34,.12)*br*br*(.62-.30*luz)*smoothstep(.1,.5,h);    // farol
 float fr=clamp(-f.x*m,0.,1.);c=mix(c,vec3(.34,.44,.47),fr*.42);              // aire del taller en el otro borde
 c=mix(c,vec3(.42,.49,.49),clamp(f.y,0.,1.)*.30);
 float lp=clamp(n.x*m*.55-n.y*.75+.16,0.,1.);c+=pan*lp*(.30+.70*luz)*(1.-.45*smoothstep(.35,1.,h));   // la luz de la máquina les da desde abajo
 gl_FragColor=vec4(c*dim*a,a);}`});
 const fig=new T.Mesh(new T.PlaneGeometry(L,L),mat);fig.geometry.translate((.5-PIE[0]/LADO)*L,(PIE[1]/LADO-.5)*L,0);fig.renderOrder=3;fig.frustumCulled=false;const P0=b3(...pos);fig.position.copy(P0);E.add(fig);
 /* sombra: contacto bajo cada pata y silueta tendida sobre los tablones */
 const[x0,x1,y0,y1,z]=tar,w=x1-x0,h=y1-y0;
 const S={map:{value:t},o:{value:new T.Vector2(P0.x,P0.z)},L:{value:L},pie:{value:1-PIE[1]/LADO},px:{value:PIE[0]/LADO},alto:{value:0},s:{value:m*.42}};
 const som=new T.Mesh(new T.PlaneGeometry(w,h),new T.ShaderMaterial({uniforms:S,vertexShader:VSH,transparent:true,depthWrite:false,fragmentShader:`
uniform sampler2D map;uniform vec2 o;uniform float L,pie,px,alto,s;varying vec2 u;varying vec3 w;float A(vec2 p,float l){p=clamp(p,0.,1.);return textureLod(map,p,l).a;}
void main(){float x=w.x-o.x,d=o.y-w.z;float v=pie+(d*.30)/L;
 float con=A(vec2(px+x/L,v+.014),2.2)*.55+A(vec2(px+x/L,v+.02),3.8)*.75;con*=smoothstep(-.42,-.05,d)*(1.-smoothstep(.25,1.25,d));
 float H=max(d,0.)/.50;float lar=A(vec2(px+(x-s*H)/L,pie+.02+H/L),3.2+H*.45)*step(0.,d);
 float k=1.-clamp(alto*1.6,0.,.75);float a=1.-(1.-clamp(con,0.,1.)*.74*k)*(1.-lar*.50*k);
 vec2 e=min(u,1.-u)*vec2(${w.toFixed(2)},${h.toFixed(2)});a*=smoothstep(0.,.05,min(e.x,e.y));gl_FragColor=vec4(.055,.035,.03,a);}`}));
 som.rotation.x=-Math.PI/2;som.position.copy(b3((x0+x1)/2,(y0+y1)/2,z+.006));som.renderOrder=2;E.add(som);
 act[id]={id,c:c.getContext('2d'),t,fig,S,U,P0,alt,L,clip:null,f:0,t0:0,h:0}}
actor('heroe',[-3.42,1.42,M.tar.l[4]],3.05,M.tar.l,1);actor('pixel',[4.02,1.36,M.tar.r[4]],3.0,M.tar.r,-1);
/* hiedra: una franja por detrás y otra por delante de las patas, para que estén metidos entre las hojas */
const HOJ=[];{const D=new T.Vector3(0,-4.85,-17.5).normalize();for(const[k,id]of[['l','heroe'],['r','pixel']]){const[x0,x1,y0,y1,z]=M.tar[k],W=x1-x0+.9,t=new T.TextureLoader().load(`img/hojas_${k}.webp`);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
 for(const de of[1,0]){const g=new T.PlaneGeometry(W,2);const m=new T.Mesh(g,new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,depthTest:!de?true:false}));m.position.copy(de?b3((x0+x1)/2,y0-.12,z-.28):b3((x0+x1)/2,y0+1.35,z-.20));m.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),D.clone().negate());m.scale.set(de?1:-.93,1,1);if(!de)m.material.side=T.DoubleSide;m.renderOrder=de?4:1;m.base=de?new T.Color(.80,.84,.80):new T.Color(.40,.47,.44);m.material.color.copy(m.base);m.de=de;m.id2=id;m.x0=m.position.x;E.add(m);HOJ.push(m)}}}
const PANT={apagada:new T.Color(0,0,0),bien:new T.Color(.10,.46,.42),mira:new T.Color(.05,.26,.28),uy:new T.Color(.62,.30,.10),ven:new T.Color(.16,.58,.62)},pan=new T.Color(0,0,0);let ventanaLuz=0,tL=0;
function luces2(dt){tL+=dt;const o=ventanaLuz?PANT.ven:cara.modo==='duerme'?PANT.apagada:cara.modo==='uy'?PANT.uy:cara.modo==='bien'||cara.modo==='aja'||cara.modo==='piensa'||cara.modo==='duda'?PANT.bien:PANT.mira;pan.lerp(o,1-Math.exp(-dt*5));const f=RM?1:1+.05*Math.sin(tL*2.3)+.03*Math.sin(tL*7.1);for(const id in act)act[id].U.pan.value.copy(pan).multiplyScalar(f*(id==='heroe'&&heroe==='nova'?.8:1));act.heroe.U.dim.value=heroe==='nova'?.90:1;for(const m of HOJ){const c=m.material.color.copy(m.base);const q=m.de?.55:.2;c.r+=pan.r*q;c.g+=pan.g*q;c.b+=pan.b*q;if(!RM&&m.de)m.position.x=m.x0+Math.sin(tL*.9+(m.id2==='pixel'?2:0))*.008}}
const IM={};const imagen=u=>IM[u]||(IM[u]=new Promise((r,j)=>{const i=new Image;i.onload=()=>r(i);i.onerror=j;i.src=u}));
let heroe='nova';try{heroe=localStorage.getItem('tec.h')||heroe}catch{}if(Q.has('h'))heroe=Q.get('h');if(heroe!=='max')heroe='nova';
async function pon_clip(a,n,una){const q=a.id==='heroe'?heroe:'pixel',C=CL[q][n]||CL[q].quieto;const im=await imagen('img/'+C.img+'.webp');a.clip=C;a.im=im;a.f=0;a.r=0;a.una=una&&n!=='quieto';a.dir=1;a.n=n;a.visto=-1}
const gesto=(id,n)=>{const a=act[id],q=id==='heroe'?heroe:'pixel';a.mueve={n,t:0};if(CL[q][n])pon_clip(a,n,true)};
function pintaActor(a,dt){const C=a.clip;if(!C)return;a.r+=dt*C.fps;while(a.r>=1){a.r--;a.f+=a.dir;if(a.f>=C.n||a.f<0){if(a.una){a.una=false;pon_clip(a,'quieto');return}if(C.vaiven){a.dir*=-1;a.f+=2*a.dir}else a.f=0}}
 let h=0,g=0,sq=1;if(!RM){const m=a.mueve;a.t0+=dt;sq=1+.006*Math.sin(a.t0*2.1);if(m){m.t+=dt;const t=m.t;
  if(m.n==='sorpresa'){h=t<.42?Math.sin(t/.42*Math.PI)*.26:0;g=t<.9?Math.sin(t*26)*.012*(1-t/.9):0;if(t>.42&&t<.6)sq=1-.05*Math.sin((t-.42)/.18*Math.PI);if(t>.9)a.mueve=null}
  else if(m.n==='celebra'&&a.id==='pixel'){const k=Math.max(0,1-t/1.9),s=Math.abs(Math.sin(t*7.5));h=s*.34*k;sq=1-.06*(1-s)*k;if(t>1.9)a.mueve=null}
  else if(m.n==='habla'){sq=1+.012*Math.sin(t*9.5);g=Math.sin(t*4.7)*.012;if(t>m.d)a.mueve=null}else a.mueve=null}}
 a.h=h;a.S.alto.value=h;a.fig.quaternion.copy(cam.quaternion);if(g)a.fig.rotateZ(g);a.fig.position.set(a.P0.x,a.P0.y+h,a.P0.z);a.fig.scale.set((2-sq)*(a.k||1),sq*(a.k||1),1);
 if(a.visto!==a.f){a.visto=a.f;const e=ALTO/C.alto,X=a.c;X.clearRect(0,0,LADO,LADO);X.imageSmoothingQuality='high';X.drawImage(a.im,(a.f%C.c)*C.w,(a.f/C.c|0)*C.h,C.w,C.h,PIE[0]-C.ax*e,PIE[1]-C.ay*e,C.w*e,C.h*e);a.t.needsUpdate=true}}
/* en vertical, más grandes y más al centro para que quepan enteros */
function talla(alto){for(const[id,x,k]of[['heroe',alto&&innerWidth/innerHeight<.6?-2.75:-3.42,alto?1.22:1],['pixel',alto&&innerWidth/innerHeight<.6?3.28:4.02,alto?1.22:1]]){const a=act[id];a.k=k;a.P0.x=x;a.S.o.value.x=x;a.S.L.value=a.L*k}}
/* dónde cae en pantalla, para el globo */
function enc(a){const p=aPant(a.P0),t=aPant(a.P0.clone().add(new T.Vector3(0,a.alt*(a.k||1),0)));return{bx:p[0],top:t[1],pie:p[1]}}

/* ───────── sonido ───────── */
let AC=null,mudo=false;
function suena(q){if(mudo||!AC||AC.state!=='running')return;const t=AC.currentTime,n=(f,d,v=.12,ty='sine',r=0,f2=f)=>{const o=AC.createOscillator(),g=AC.createGain();o.type=ty;o.frequency.setValueAtTime(f,t+r);o.frequency.exponentialRampToValueAtTime(f2,t+r+d);g.gain.setValueAtTime(0,t+r);g.gain.linearRampToValueAtTime(v,t+r+.008);g.gain.exponentialRampToValueAtTime(.0001,t+r+d);o.connect(g).connect(AC.destination);o.start(t+r);o.stop(t+r+d+.02)};
 const ru=(d,v,f)=>{const b=AC.createBuffer(1,AC.sampleRate*d,AC.sampleRate),c=b.getChannelData(0);for(let i=0;i<c.length;i++)c[i]=(Math.random()*2-1)*(1-i/c.length);const s=AC.createBufferSource(),g=AC.createGain(),l=AC.createBiquadFilter();l.type='bandpass';l.frequency.value=f;g.gain.value=v;s.buffer=b;s.connect(l).connect(g).connect(AC.destination);s.start(t)};
 ({coge:()=>n(520,.09,.07,'triangle',0,760),cae:()=>{n(210,.13,.2,'triangle',0,120);ru(.06,.16,900)},bien:()=>[659,784,988].forEach((f,i)=>n(f,.32,.1,'sine',i*.09)),uy:()=>{n(330,.22,.12,'triangle',0,240);n(250,.36,.12,'triangle',.2,170)},no:()=>n(300,.16,.09,'triangle',0,210),tiza:()=>{ru(.5,.05,3600)},tacha:()=>ru(.35,.09,2400),mira:()=>n(880,.12,.05,'sine',0,1240),fin:()=>[523,659,784,1047,1319].forEach((f,i)=>n(f,.55,.11,'sine',i*.11))}[q]||(()=>0))()}
addEventListener('pointerdown',()=>{AC??=new(window.AudioContext||webkitAudioContext)();AC.resume()},{capture:true});

/* ───────── globo ───────── */
let quien='pixel';
function di(q,t){quien=q;const g=$('#globo');g.hidden=false;g.dataset.q=q;$('#globo b').textContent=q==='pixel'?'Pixel':heroe==='nova'?'Nova':'Max';$('#globo span').textContent=t;$('#voz').textContent=t;g.style.animation='none';void g.offsetWidth;g.style.animation='';colocaGlobo();const c=q==='pixel'?'pixel':heroe,a=act[q==='pixel'?'pixel':'heroe'];const s=habla(VZ[c][t]);if(!CL[c].habla)a.mueve={n:'habla',t:0,d:s||.4+t.length*.045};if(CL[c].habla){pon_clip(a,'habla');clearTimeout(a.cal);a.cal=setTimeout(()=>{if(a.n==='habla')a.una=true},s?s*1000-500:700)}return esp(s?s*1000+250:900+t.length*48)}
let son=null;const BU={};
function habla(id){try{son?.stop()}catch{}son=null;if(!id||mudo||!AC||!BU[id])return 0;son=AC.createBufferSource();son.buffer=BU[id];son.connect(AC.destination);son.start();return BU[id].duration}
async function cargaVoces(){const L=[...Object.values(VZ.pixel),...Object.values(VZ.nova),...Object.values(VZ.max)];await Promise.all(L.map(async id=>{try{BU[id]=await AC.decodeAudioData(await(await fetch(`voz/${id}.mp3`)).arrayBuffer())}catch{}}))}
const calla=()=>{$('#globo').hidden=true};

/* ───────── tocar: un solo gesto ───────── */
let pista=null,modo=null,sel=null,arr=null,quietud=0;const ray=new T.Raycaster(),plano=new T.Plane();
const aPant=v=>{const p=v.clone().project(cam);return[(p.x+1)/2*innerWidth,(1-p.y)/2*innerHeight]};
const enPant=o=>aPant(o.getWorldPosition(new T.Vector3()));
const rayo=e=>ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam);
function bajo(e){let m=null,d=Math.max(40,escala()*.62);for(const o of P)if(o.toca){const[x,y]=enPant(o),q=Math.min(Math.hypot(x-e.clientX,y-e.clientY),o.tag.visible&&!o.maq?(([a,b])=>Math.hypot(a-e.clientX,b-e.clientY)*.9)(enPant(o.tag)):1e9);if(q<d){d=q;m=o}}return m}
const bordeCaja=()=>aPant(b3(0,M.caj[1]+M.D[1]/2+.12,M.caj[2]+.35))[1];
const dst=o=>modo?.pre?o.k:van(o.d);
function band(x,y){if(y>bordeCaja())return modo?.pre&&zon&&x>aPant(caj.localToWorld(new T.Vector3(.5,.1,0)))[0]?'u':null;let m=null,d=1e9;for(const k of'rc'){const[a,b]=enPant(k==='r'?bR:bC),q=Math.hypot((x-a),(y-b)*1.5);if(q<d){d=q;m=k}}return d<escala()*2.7?m:null}
const escala=()=>{const a=aPant(new T.Vector3(0,0,1.5)),b=aPant(new T.Vector3(1,0,1.5));return b[0]-a[0]};
gl.addEventListener('pointerdown',e=>{if(!modo)return;quietud=0;if(manoA?.L)guia(null);const o=bajo(e);if(o&&o.puesta&&sel&&!sel.puesta&&(modo.pre||van(sel.d)===van(o.d))){const q=sel;sel=null;suelta(q,dst(o));return}
 /* bandejas llenas: con la mal puesta elegida, tocar cualquier sitio de la otra bandeja la lleva allí */if(o&&modo.busca&&sel===modo.busca&&o.parent!==sel.parent){const q=sel;sel=null;suelta(q,van(q.d));return}
 if(o){suena('coge');gl.setPointerCapture(e.pointerId);const era=sel===o;sel=o;arr={o,era,x:e.clientX,y:e.clientY,mov:false,id:e.pointerId};o.padre=o.parent;o.pos=o.position.clone();E.attach(o);
  const w=o.getWorldPosition(new T.Vector3());plano.setFromNormalAndCoplanarPoint(new T.Vector3(0,1,.55).normalize(),w.clone().add(new T.Vector3(0,.75,.1)));arr.w=w;arr.v=new T.Vector3()}
 else if(sel){const k=band(e.clientX,e.clientY);if(k){const o=sel;sel=null;suelta(o,k)}}});
gl.addEventListener('pointermove',e=>{if(!arr||e.pointerId!==arr.id){gl.style.cursor=modo&&bajo(e)?'grab':'';return}{const q=Math.hypot(e.clientX-arr.x,e.clientY-arr.y);arr.mx=Math.max(arr.mx||0,q);if(q>9)arr.mov=true}if(arr.mov){rayo(e);const p=ray.ray.intersectPlane(plano,new T.Vector3());if(p)arr.w=p}arr.b=arr.mov?band(e.clientX,e.clientY):null});
const suelto=e=>{if(!arr||e.pointerId!==arr.id)return;const{o,b,era,mx}=arr,mov=arr.mov&&mx>26;arr=null;/* un dedo siempre tiembla un poco: hasta 26 px es un toque */if(o.puesta&&(!mov||!b||b===dst(o)&&mx<escala()*.8)){sel=null;devuelve(o)}else if(mov){sel=null;b?suelta(o,b):vuelve(o)}else{if(era)sel=null;vuelve(o,true)}};
gl.addEventListener('pointerup',suelto);gl.addEventListener('pointercancel',suelto);
async function vuelve(o,elegida){if(!elegida)presen++;const l=o.lug;if(!elegida)suena('no');await vuela(o,l.g,l.x,l.z,l.y,elegida?0:.7,elegida?120:380)}
const OTRA={shape:['Es redonda. ¡A la bandeja redonda!','Es cuadrada. ¡A la bandeja cuadrada!'],hole:['Esa no lleva agujero. ¡A la otra bandeja!','Esa lleva agujero. ¡A la otra bandeja!'],size:['Esa es grande. ¡A la otra bandeja!','Esa es pequeña. ¡A la otra bandeja!'],color:['Esa es azul. ¡A la otra bandeja!','Esa es naranja. ¡A la otra bandeja!'],mark:['Esa es lisa. ¡A la otra bandeja!','Esa lleva rayas. ¡A la otra bandeja!']};
async function suelta(o,k){if(modo?.pre){const m=modo;quita(o);o.toca=false;vuelos++;await aSitio(o,k);vuelos--;if(modo!==m)return;o.puesta=o.toca=true;m.hecho(o,k);revisa();return}if(k==='u')return vuelve(o);const bien=k===van(o.d);if(!modo||(modo.busca&&bien&&o!==modo.busca)||(o.puesta&&bien))return vuelve(o,o.puesta);if(!bien){suena('no');const g=k==='r'?bR:bC;anima(300,t=>g.position.x=b3(...(k==='r'?M.red:M.cua)).x+Math.sin(t*20)*.05*(1-t));di('pixel',OTRA[meta][o.d[meta]]);modo.mal?.(o);return vuelve(o)}
 const m=modo;if(m.libre){/* si ya no cabe, la nueva ocupa el sitio de la anterior */if(en[k].length>=m.N-1||en.r.length+en.c.length>=m.N)devuelve(en[k][0],true);vuelos++}
 o.toca=false;quita(o);const p=aBandeja(o,k,{alto:.35,ms:260,centro:m.centro});await p;if(m.libre){vuelos--;if(modo!==m)return;o.puesta=true;o.toca=true}m.hecho(o,k);if(m.libre)revisa()}
addEventListener('keydown',e=>{if(!modo||$('#hoja').open||$('#niveles').open)return;const L=P.filter(o=>o.toca);if(!L.length)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();sel=L[(L.indexOf(sel)+(e.key==='ArrowRight'?1:-1)+L.length)%L.length];$('#voz').textContent='Pieza '+desc(sel.d)+(sel.puesta?', ya elegida. Intro para devolverla a la caja':'')}else if((e.key==='Enter'||e.key===' ')&&sel&&document.activeElement===document.body){e.preventDefault();const o=sel;sel=null;o.puesta?devuelve(o):suelta(o,modo.pre?'r':van(o.d))}else if(modo.pre&&sel&&'123'.includes(e.key)){const k='rcu'[e.key-1];if(k==='u'&&!zon)return;const o=sel;sel=null;suelta(o,k)}});
const desc=d=>`${['redonda','cuadrada','triangular'][d.shape]} ${['azul','naranja','rosa'][d.color]}${d.hole?' con agujero':''}${d.mark?' de rayas':''}${d.size?' pequeña':''}`;
/* mano que enseña el gesto */
const mano=$('#mano');let manoA=null;
function guia(o,L){if(!o&&!L){manoA=null;mano.hidden=true;return}manoA={o,L,t:0}}
function pintaMano(dt){if(!manoA||arr){mano.hidden=true;return}const m=manoA,o=m.o;m.t+=dt;if(m.L){const V=m.L.filter(x=>x.toca);if(!V.length||m.t>5.2){guia(null);return}const k=Math.min(V.length-1,(m.t/5.2*V.length)|0),f=m.t/5.2*V.length-k,q=V[k]===BOT?enBot():enPant(V[k]);mano.hidden=false;mano.style.opacity=m.t<.25?m.t*4:m.t>4.9?0:1;const [px0]=k?enPant(V[k-1]):q,x=lerp(px0,q[0],sua(Math.min(1,f*2.2)));mano.style.transform=`translate(${x}px,${q[1]+4-Math.abs(Math.sin(f*Math.PI))*escala()*.16}px)`;return}const c=2.3,t=m.t%c/c,a=enPant(o),b=enPant(van(o.d)==='c'?bC:bR),s=t<.2?0:t<.72?sua((t-.2)/.52):1;mano.hidden=false;mano.style.opacity=t<.1?t*10:t>.86?Math.max(0,(1-t)/.14):1;mano.style.transform=`translate(${lerp(a[0],b[0],s)}px,${lerp(a[1],b[1],s)-Math.sin(s*Math.PI)*escala()*.5}px) scale(${t<.2||t>.74?1.08:.94})`}

/* ───────── el botón: nada empieza hasta que lo pulsan ───────── */
const BOT=new T.Group(),bot=$('#boton');let listo=false,vuelos=0,dicho=false,hund=0;{const X=((M.red[0]+M.R)+(M.cua[0]-M.S[0]/2))/2;BOT.position.copy(b3(X,M.red[1]-1.02,1.0));BOT.rotation.x=.22;
 const cil=(a,b,h,y,m)=>{const o=new T.Mesh(new T.CylinderGeometry(a,b,h,48),m);o.position.y=y;o.castShadow=true;o.receiveShadow=true;return o};
 BOT.add(cil(.60,.66,.16,.0,new T.MeshStandardMaterial({color:0x8a5a30,roughness:.75})),cil(.52,.55,.10,.11,new T.MeshStandardMaterial({color:0xd9d4c6,roughness:.55})));
 const mat=new T.MeshStandardMaterial({color:0x4d6b60,roughness:.38,emissive:0x2fd07a,emissiveIntensity:0}),t=new T.Group();t.add(cil(.41,.44,.2,0,mat));
 const g=new T.Shape();g.moveTo(-.13,-.2);g.lineTo(.22,0);g.lineTo(-.13,.2);g.closePath();const tri=new T.Mesh(new T.ShapeGeometry(g),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.35}));tri.rotation.x=-Math.PI/2;tri.position.y=.106;t.add(tri);t.position.y=.2;BOT.add(t);
 const h=halo(2.3,2.3,0x7dffb0);h.position.y=.09;h.material.opacity=0;BOT.add(h);Object.assign(BOT,{t,mat,tri,h,toca:true});E.add(BOT)}
const enBot=()=>aPant(BOT.localToWorld(new T.Vector3(0,.3,0)));
function colocaBoton(){const[x,y]=enBot(),d=Math.max(56,escala()*1.15);Object.assign(bot.style,{width:d+'px',height:d+'px',transform:`translate(${x-d/2}px,${y-d/2}px)`})}
function pintaBoton(dt,pul){const v=listo?1:0,k=1-Math.exp(-dt*9);BOT.v=lerp(BOT.v||0,v,k);hund=lerp(hund,0,1-Math.exp(-dt*7));BOT.t.position.y=.13+.09*BOT.v-.09*hund;BOT.mat.color.setHex(0x4d6b60).lerp(new T.Color(0x35b873),BOT.v);BOT.mat.emissiveIntensity=BOT.v*(.18+.22*pul);BOT.tri.material.opacity=.3+.7*BOT.v;BOT.h.material.opacity=BOT.v*(.35+.35*pul)}
/* en libre: ¿ya están todas las que hacen falta? */
function revisa(){const q=!!modo?.libre&&!vuelos&&(modo.pre?modo.pre.filter(o=>o.puesta).length:en.r.length+en.c.length)>=modo.N;if(q===listo)return;listo=q;bot.disabled=!q;pintaPizarra(1,mira2);
 if(q){suena('tiza');guia(null,[BOT]);if(!dicho){dicho=true;setTimeout(async()=>{if(!listo)return;await presenta([['pixel','Pulsa el botón verde y que pruebe la máquina.'],['pixel','¿Quieres cambiar una? Tócala y vuelve a la caja.']])},260)}}else if(manoA?.L?.[0]===BOT)guia(null)}
bot.onclick=()=>{if(!listo||arr||!modo)return;listo=false;bot.disabled=true;hund=1;suena('coge');const f=modo.fin;sel=null;guia(null);callada();f()};
/* devolver una pieza a la caja */
async function devuelve(o,prisa){const m=modo;quita(o);o.puesta=false;o.toca=false;o.hueco=0;vuelos++;revisa();if(!prisa){callada();suena('coge')}m?.quitada?.(o);await vuela(o,caj,o.casa,0,Y.k,.8,360);vuelos--;if(modo===m&&m)o.toca=true;revisa()}

/* ───────── brazo de la máquina ───────── */
const pinza=new T.Group();{const mt=new T.MeshStandardMaterial({color:0x9aa6ad,roughness:.35,metalness:.55}),tt=new T.MeshStandardMaterial({color:0x3f938b,roughness:.5});
 const pz1=(g,m,y)=>{const o=new T.Mesh(g,m);o.position.y=y;o.castShadow=true;pinza.add(o)};pz1(new T.CylinderGeometry(.1,.1,.34,20),mt,.98);pz1(new T.CylinderGeometry(.17,.17,.5,24),tt,.62);pz1(new T.CylinderGeometry(.12,.3,.26,28),mt,.27);pz1(new T.CylinderGeometry(.31,.33,.09,28),new T.MeshStandardMaterial({color:0x27363c,roughness:.7}),.1)}
const HOM=b3(.52,2.25,2.12),REP=b3(.52,.55,.95);pinza.position.copy(REP);E.add(pinza);let lleva=null,ordenP=0;
const manga=new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial({color:0x8b979e,roughness:.45,metalness:.35,bumpScale:1}));manga.castShadow=true;manga.frustumCulled=false;E.add(manga);
{const c=document.createElement('canvas');c.width=64;c.height=4;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,64,0);g.addColorStop(0,'#59666d');g.addColorStop(.35,'#ffffff');g.addColorStop(.7,'#c3ced3');g.addColorStop(1,'#59666d');x.fillStyle=g;x.fillRect(0,0,64,4);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(34,1);manga.material.map=t;
 const pie=new T.Mesh(new T.CylinderGeometry(.24,.34,.34,28),new T.MeshStandardMaterial({color:0x3f938b,roughness:.5}));pie.position.copy(HOM);pie.castShadow=true;E.add(pie)}
const antesP=new T.Vector3(1e9,0,0);
function estira(){if(antesP.distanceToSquared(pinza.position)<1e-6)return;antesP.copy(pinza.position);const w=pinza.position.clone();w.y+=1.1;const d=w.distanceTo(HOM),u=.55+d*.17;manga.geometry.dispose();manga.geometry=new T.TubeGeometry(new T.CubicBezierCurve3(HOM.clone(),HOM.clone().add(new T.Vector3(0,u,.1)),w.clone().add(new T.Vector3(0,.35+d*.13,-.1)),w),44,.085,12)}
const topeP=o=>{const v=o.getWorldPosition(new T.Vector3());v.y+=.2+o.m.position.y;return v};
async function coge(o,ms){const y=++ordenP,b=topeP(o),a=pinza.position.clone();await anima(ms,t=>{if(y!==ordenP)return;const k=sua(t);pinza.position.lerpVectors(a,b,k);pinza.position.y+=Math.sin(Math.PI*k)*.8});suena('coge');lleva=o}
async function deja(ms){lleva=null;const y=++ordenP,a=pinza.position.clone();await anima(ms,t=>{if(y!==ordenP)return;const k=sua(t);pinza.position.lerpVectors(a,REP,k);pinza.position.y+=Math.sin(Math.PI*k)*.7})}
/* ───────── de quién es el turno ───────── */
let quienJ='';const velo=new T.Mesh(new T.PlaneGeometry(M.D[0],M.D[1]+.1),new T.MeshBasicMaterial({color:0x0b1c22,transparent:true,opacity:0,depthWrite:false}));velo.rotation.x=-Math.PI/2;velo.position.y=.42;velo.renderOrder=5;caj.add(velo);
const foco=new T.Mesh(new T.PlaneGeometry(M.D[0]-.3,M.D[1]-.3),new T.MeshBasicMaterial({color:0xffe9a0,transparent:true,opacity:0,depthWrite:false}));foco.rotation.x=-Math.PI/2;foco.position.y=.087;caj.add(foco);
const aur=new T.Mesh(new T.PlaneGeometry(4.6,4.4),new T.MeshBasicMaterial({map:haloT,color:0x7fe9ff,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}));aur.position.copy(centroCara).add(new T.Vector3(0,.1,.75));E.add(aur);
function turno(q){quienJ=q;if(idea!==null)pintaPizarra(1,bueno?0:mira2)}
/* las dos piezas enseñadas, juntas y de frente: ¿en qué cambian? */
async function compara(...L){ventanaLuz=1;const n=L.length,de=L.map(o=>({l:o.lug}));L.forEach(o=>aro(o,0x8ff0ff));await Promise.all(L.map(async(o,i)=>{const a=o.getWorldPosition(new T.Vector3()),b=b3((i-(n-1)/2)*(n>2?1.6:1.9),-1.2,2.05),qa=o.getWorldQuaternion(new T.Quaternion()),qb=new T.Quaternion().setFromEuler(new T.Euler(1.12,0,0)),g=o.m.rotation.y;E.attach(o);de[i].g=g;o.ao.visible=false;await anima(520,t=>{const k=sua(t);o.position.lerpVectors(a,b,k);o.quaternion.slerpQuaternions(qa,qb,k);o.scale.setScalar(1+.45*k);o.m.rotation.y=g*(1-k)})}));L.forEach(o=>o.mal=1);
 return async()=>{await Promise.all(L.map(async(o,i)=>{o.mal=0;const l=de[i].l;anima(300,t=>o.scale.setScalar(1.45-.45*t));await vuela(o,l.g,l.x,l.z,l.y,.3,420);o.ao.visible=true;aro(o,0xfff0a8)}))}}

/* ───────── aprender ───────── */
const lado=(d,f,lec)=>f===meta?van(d):lec.some(p=>!p[meta]&&p[f]===d[f])?'r':lec.some(p=>p[meta]&&p[f]===d[f])?'c':van(d)==='r'?'c':'r';
const p=(s,c,h=0,z=0)=>({shape:s,color:c,hole:h,size:z,mark:0});
async function coloca(L,op={}){turno('tu');L.forEach(o=>o.toca=true);const N=op.n||L.length;let n=0;let puestas=[];await new Promise(fin=>{modo={N,libre:op.libre,pre:op.pre,fin,quitada:op.quitada,busca:op.busca,mal:op.mal,centro:op.centro,hecho:async(o,k)=>{if(op.libre){await op.cada?.(o,k,en.r.length+en.c.length);return}puestas.push(o);n++;await op.cada?.(o,k,n);if(n>=N)fin()}};if(op.mano)guia(op.mano);else if(op.busca&&!pista)guia(null);else guia(null,pista||L)});modo=null;listo=false;bot.disabled=true;guia(null);if(op.libre)puestas=op.pre?op.pre:[...en.r,...en.c];L.forEach(o=>{o.toca=false;o.puesta=false});sel=null;return puestas}
async function maquina(o,f,lec,ms=1){turno('maq');cara.modo='mira';mira(o);suena('mira');await coge(o,460*ms);const y0=o.position.y;await anima(260*ms,t=>{o.position.y=y0+.6*sua(t)});cara.modo='piensa';await esp(420*ms);const k=lado(o.d,f,lec);cara.modo='mira';const v=aBandeja(o,k,{ms:680*ms,alto:1.1});mira(k==='r'?bR:bC);await v;deja(420*ms);return k===van(o.d)}
let pulsaIdea=0;
const aro=(o,c)=>{o.h.material.color.set(c)};
const acierto=o=>{aro(o,0x7dffb0);o.mal=1;setTimeout(()=>{if(o.mal){o.mal=0;setTimeout(()=>aro(o,0xfff0a8),300)}},700/VEL)};
async function bravo(q='bien'){cara.modo='bien';suena(q);chispas();gesto('pixel','celebra');gesto('heroe','celebra')}
function chispas(){if(RM)return;const c=$('#chispas');for(let i=0;i<34;i++){const s=document.createElement('i'),a=Math.random()*6.28,d=90+Math.random()*innerWidth*.28;s.style.cssText=`left:${innerWidth/2+(Math.random()-.5)*innerWidth*.5}px;top:${innerHeight*.52}px;--x:${Math.cos(a)*d}px;--y:${-Math.abs(Math.sin(a))*d*1.1}px;background:${['#ffd86b','#8ff0ff','#ff9ad5','#a9f5b4'][i%4]};animation-delay:${Math.random()*.25}s`;c.append(s);setTimeout(()=>s.remove(),1700)}}
const luces=$('#luces');import {teachFamily as TF} from '../../../../../../packages/core/src/challenges/teach/teach-family.ts';
import {ideasLeft,predict,learned,teachSolutions} from '../../../../../../packages/core/src/challenges/teach/teach-machine.ts';
/* ───────── niveles: el motor de verdad prepara y comprueba cada caso ───────── */
const NM=30,TRAMO=['Enséñale qué importa','Que no te despisten','Adivina qué hará'];
let hechos={},nivel=1;try{hechos=JSON.parse(localStorage.getItem('tec7'))||{}}catch{}
const guardada=()=>{for(let i=1;i<=NM;i++)if(!hechos[i])return i;return 1};
function ronda(n){nivel=n;const t=(n-1)/10|0;$('#luces b').textContent='Nivel '+n;[...$('#luces').querySelectorAll('i')].forEach((e,i)=>{const k=t*10+i+1;e.className=k===n?'ya':hechos[k]||''});$('#luces').setAttribute('aria-label',`Nivel ${n}. Ver todos los niveles`)}
function guarda(n,bien){hechos[n]=bien||hechos[n]==='or'?'or':'si';try{localStorage.setItem('tec7',JSON.stringify(hechos))}catch{}ronda(n)}
function lista(){const c=$('#lista');c.textContent='';for(let t=0;t<3;t++){const h=document.createElement('h3'),g=document.createElement('div');h.textContent=`${t*10+1} a ${t*10+10}: ${TRAMO[t]}`;g.className='nv';for(let i=t*10+1;i<=t*10+10;i++){const b=document.createElement('button');b.type='button';b.textContent=i;b.className=(hechos[i]||'')+(i===nivel&&enJuego?' ya':'');b.setAttribute('aria-label',`Nivel ${i}${hechos[i]?', hecho':''}`);b.onclick=()=>{$('#niveles').close();empieza(i)};g.append(b)}c.append(h,g)}}
let enJuego=false;
/* cambiar de nivel: lo que estuviera a medias se queda parado para siempre y se limpia la mesa */
function limpia(){GEN++;anim.clear();for(const o of[...P])o.removeFromParent();P.length=0;en={r:[],c:[],u:[]};arr=null;sel=null;modo=null;lleva=null;pista=null;listo=false;vuelos=0;bot.disabled=true;ventanaLuz=0;mira2=0;bueno=0;tabla=null;zona(false);idea=null;quienJ='';con.r.ver=con.c.ver=0;guia(null);callada();habla();ordenP++;pinza.position.copy(REP);mira();cara.modo='mira';pintaPizarra()}
function empieza(n){limpia();$('#final').hidden=true;$('#empezar').hidden=$('#cero').hidden=true;enJuego=true;juega(n)}
let brilla=null,presen=0;
async function presenta(L){const y=++presen;for(const[q,t,k]of L){if(y!==presen)return;brilla=k||null;if(Array.isArray(k)){brilla=null;k.forEach(o=>{o.mal=1;aro(o,0x8ff0ff)})}await di(q,t);if(Array.isArray(k))k.forEach(o=>{o.mal=0});if(y!==presen)return}brilla=null}
const callada=()=>{presen++;brilla=null;for(const o of P)if(o.ej)o.mal=0;calla()};
/* ── ejemplo guiado: clasificas tú, y la máquina te copia mal ── */
async function primera(){bandejas('shape');cara.modo='duerme';idea=null;pintaPizarra();const L=await reparte([p(0,0),p(1,1),p(0,0),p(1,1)]);idea='nada';anima(350,t=>pintaPizarra(t));
 presenta([['pixel','Esta máquina aprende de ti. ¡Enséñale!'],['pixel','Las redondas van aquí.','r'],['pixel','Y las cuadradas, aquí.','c'],['pixel','El color da igual.']]);
 let dic=0;await coloca(L,{libre:true,mano:L[0],cada:async(o,k,n)=>{if(n<=dic){callada();suena('bien');return}dic=n;if(n===1){guia(null);callada();cara.modo='aja';di('heroe','¡Anda! La máquina se ha despertado.')}if(n===2){cara.modo='mira';di('pixel','Te está copiando. ¡Sigue!')}suena('bien')}});
 const lec=[p(0,0),p(1,1)];cara.modo='aja';await esp(450);turno('maq');await di('pixel','Ahora prueba la máquina. ¡Mira!');
 await vacia();cara.modo='mira';mira();const N=await reparte([p(0,0),p(1,1),p(1,0),p(0,1)]);calla();
 for(const o of N.slice(0,2)){await maquina(o,'color',lec);cara.modo='bien';suena('bien');acierto(o);await esp(300)}
 const m=N[2];await maquina(m,'color',lec);cara.modo='uy';suena('uy');gesto('pixel','sorpresa');gesto('heroe','sorpresa');aro(m,0xff9a5c);m.mal=1;await di('heroe','¡Uy! Esa es cuadrada. No va ahí.');
 turno('');await piensa('color',lec);await tacha();await di('heroe','Las redondas eran azules. ¡Y se ha fijado en el color!');await di('pixel','No está rota. Todavía está aprendiendo.');
 quita(m);m.mal=0;di('pixel','Llévala tú a su sitio.');await coloca([m],{mano:m,cada:()=>{aro(m,0xfff0a8);suena('bien');cara.modo='aja'}});
 callada();await piensa('shape',lec);visto();await di('heroe','Ahora la máquina cree lo mismo que nosotros.');await maquina(N[3],'shape',lec);acierto(N[3]);await esp(200);await bravo();await di('pixel','¡Y esta ya la pone bien!');bueno=0;await esp(300)}
/* ── frases ── */
const FALLO={color:'Tus ejemplos también cambiaban de color. ¡Y se ha fijado en eso!',size:'Tus ejemplos también cambiaban de tamaño. ¡Y se ha fijado en eso!',shape:'Tus ejemplos también cambiaban de forma. ¡Y se ha fijado en eso!',hole:'Uno llevaba agujero y el otro no. ¡Y se ha fijado en eso!',mark:'Uno llevaba rayas y el otro no. ¡Y se ha fijado en eso!'};
const con1=(a,b)=>Object.fromEntries(['shape','hole','size','color','mark'].map(f=>[f,a+{shape:'la forma',hole:'el agujero',size:'el tamaño',color:'el color',mark:'el dibujo'}[f]+b]));
const PISTA=con1('Enséñale otras dos. Que solo cambie ','.'),ESTAS=con1('Prueba con estas dos: solo cambia ','.'),LOGRO=con1('¡Eso es! Solo cambiaba ','.'),MIRA=con1('La máquina mira ','.');
const FALLO3=f=>f==='hole'||f==='mark'?`La máquina solo miraba ${PAL[f]}. ¡Por eso ha fallado!`:FALLO[f];
const REGLA={shape:[['pixel','Las redondas van aquí.','r'],['pixel','Y las cuadradas, aquí.','c']],color:[['pixel','Y ahora, una que separa por el color.'],['pixel','Las azules van aquí.','r'],['pixel','Y las naranjas, aquí.','c']],hole:[['pixel','Esta máquina separa por el agujero.'],['pixel','Sin agujero, aquí.','r'],['pixel','Y con agujero, aquí.','c']],size:[['pixel','Y esta máquina separa por el tamaño.'],['pixel','Las grandes van aquí.','r'],['pixel','Y las pequeñas, aquí.','c']],mark:[['pixel','Esta máquina separa por el dibujo.'],['pixel','Las lisas van aquí.','r'],['pixel','Y las de rayas, aquí.','c']]};
const TRES=['pixel','Esta máquina necesita tres ejemplos.'],ESP=['pixel','Este nivel es especial. ¡Y difícil!'],ENG=['pixel','Algunas parejas engañan. ¡Míralas dos veces!'];
const NUEVO={1:[['pixel','Otra máquina. Esta no sabe nada.'],['heroe','Solo puedes enseñarle dos. ¡Elige bien!']],2:[['pixel','Estas llevan agujero. ¡Cuidado!']],3:[['pixel','Ahora también cambia el tamaño.']],4:[ENG],8:[TRES,['heroe','Aquí no hay dos casi iguales. ¡Elige tres!']],9:[TRES],10:[ESP,TRES],11:[['pixel','¡Mira! Hay un color nuevo.']],12:[['pixel','Ahora algunas llevan rayas.']],14:[['heroe','Solo puedes enseñarle dos. ¡Elige bien!']],15:[ENG],16:[['pixel','¡Mira! Hay una forma nueva.']],17:[TRES],18:[TRES],19:[TRES],20:[ESP,TRES]};
let antes='shape',visto2=0;
function caso(i,v){const s=Q.has('s')&&!v?+Q.get('s'):(Math.random()*4294967296)>>>0;return TF.generate(s,i)}
/* ── enseñar con pocos ejemplos ── */
async function reto(i){const c=caso(i,0),m=c.target,N=c.slots;resp=()=>[];const intro=[...(m!==antes||i%10===0||i===1?REGLA[m]:[]),...(NUEVO[i]||[])];antes=m;if(i%10===0)intro.unshift(intro.splice(intro.indexOf(ESP),1)[0]);
 callada();await vacia();bandejas(m);idea='nada';bueno=0;cara.modo='mira';mira();await anima(350,t=>pintaPizarra(t));let vez=0;const L=await reparte(c.pieces);resp=()=>teachSolutions(c)[0].map(j=>({o:L[j],k:van(L[j].d)}));
 for(;;){vez++;L.forEach(o=>quita(o));if(N<3&&m==='shape')con.r.ver=con.c.ver=1;else if(vez>1)brilla=null;
  if(vez===1)presenta(intro);else if(vez===2)presenta([['heroe',N>2?'Aquí no hay dos casi iguales. ¡Elige tres!':PISTA[m]]]);
  else{pista=resp().map(x=>x.o);pista.forEach(o=>aro(o,0x8ff0ff));presenta([['heroe',N>2?'Prueba con estas tres.':ESTAS[m]]])}
  const T2=await coloca(L,{n:N,centro:N>2?2:true,libre:true,quitada:o=>{if(N<3&&m==='shape')con[van(o.d)].ver=1},cada:(o,k,n)=>{if(pista&&!pista.includes(o))pista=null;guia(null);callada();if(N<3)con[k].ver=0;suena('bien');cara.modo='aja';setTimeout(()=>cara.modo='mira',500)}});
  pista=null;callada();L.forEach(o=>aro(o,0xfff0a8));con.r.ver=con.c.ver=0;const lec=T2.map(o=>o.d),f=learned(c,T2.map(o=>({piece:o.d,tray:van(o.d)==='r'?'LEFT':'RIGHT'})));turno('maq');await piensa(f,lec);const ms=i<4?1:i<11?.8:.62;
  en={r:[],c:[],u:[]};await Promise.all(T2.map(o=>{const k=van(o.d),j=en[k].length,[x,z]=(k==='r'?sitR():sitios.c)[j];o.sl=j;en[k].push(o);return vuela(o,k==='r'?bR:bC,x,z,Y[k],.15,220)}));
  const mal=[];const prueba=async o=>{const ok=await maquina(o,f,lec,mal.length?.6*ms:ms);if(ok){cara.modo='bien';suena('bien');acierto(o)}else{mal.push(o);cara.modo='uy';suena('uy');aro(o,0xff9a5c);o.mal=1}await esp(ok?160*ms:600)};
  for(const o of L)if(!T2.includes(o))await prueba(o);let extra=null;
  /* si ha tenido suerte con todas, llega una pieza más que descubre en qué se fija de verdad */
  if(f!==m&&!mal.length){const a=lec.find(d=>!d[m]),b=lec.find(d=>d[m]);const d={...a,[m]:1};if(!['shape','color','hole','size','mark'].every(q=>d[q]===b[q])){[extra]=await reparte([d]);await prueba(extra)}}
  turno('');
  if(f===m){visto();await esp(150);const vu=await compara(...T2);await bravo(i%10===0?'fin':'bien');await di('heroe',N>2?'¡Lo has conseguido con tres ejemplos!':vez===1&&m==='shape'?'¡A la primera! Solo cambiaba la forma.':LOGRO[m]);await vu();ventanaLuz=0;guarda(i,vez===1);await esp(400);return}
  cara.modo='uy';gesto('pixel','sorpresa');gesto('heroe','sorpresa');if(!visto2){visto2=1;await di('pixel','Mira la pizarra. ¡La máquina cree otra cosa!')}await tacha();const vu=await compara(...T2);await di('heroe',N>2?FALLO3(f):FALLO[f]);await esp(250);await vu();ventanaLuz=0;mira2=0;
  if(extra){extra.removeFromParent();P.splice(P.indexOf(extra),1)}mal.forEach(o=>{o.mal=0;aro(o,0xfff0a8)});calla();idea='nada';pintaPizarra();cara.modo='mira';mira();en={r:[],c:[],u:[]};await Promise.all(L.map((o,j)=>esp(j*50).then(()=>vuela(o,caj,o.casa,0,Y.k,1.2,520))))}}
/* ── alguien la enseñó mal: hay un ejemplo en la bandeja equivocada ── */
async function malPuesta(i){const c=caso(i,0),m=c.target;callada();await vacia();bandejas(m);antes=m;idea=null;pintaPizarra();cara.modo='duerme';mira();const L=[];
 for(const[j,d]of c.pieces.entries()){const k=c.trays[j]==='LEFT'?'r':'c',o=pieza(d);L.push(o);const g=k==='r'?bR:bC;g.add(o);o.position.set(0,4,0);o.visible=false;await esp(90);o.visible=true;const q=en[k].length;o.sl=q;en[k].push(o);vuela(o,g,...(k==='r'?sitR():sitios.c)[q],Y[k],.2,420)}
 const M1=L[c.pieces.findIndex((d,j)=>(c.trays[j]==='LEFT')!==!d[m])];resp=()=>[{o:M1,k:van(M1.d)}];await esp(500);cara.modo='uy';idea='nada';await anima(350,t=>pintaPizarra(t));await presenta([['pixel','A esta máquina ya le habían enseñado.'],...REGLA[m]]);presenta([['heroe','Hay una pieza mal puesta. ¿Cuál es?']]);let fallos=0;const g0=GEN,pierde=setTimeout(()=>{if(g0===GEN){pista=[M1];guia(M1)}},16000);
 await coloca(L,{n:1,busca:M1,mal:()=>{if(++fallos===2){pista=[M1];aro(M1,0x8ff0ff);guia(M1)}}});clearTimeout(pierde);pista=null;aro(M1,0x7dffb0);callada();suena('bien');cara.modo='aja';const lec=L.map(o=>o.d);await piensa(m,lec);visto();await di('heroe','¡Encontrada! Con un ejemplo malo, aprendía mal.');aro(M1,0xfff0a8);
 const ya=new Set(lec.map(d=>JSON.stringify(d))),n1=[];for(let q=0;n1.length<4&&q<400;q++){const d={shape:0,color:0,hole:0,size:0,mark:0};for(const f of c.features)d[f]=Math.random()<.5?0:1;d[m]=n1.length%2;const s=JSON.stringify(d);if(!ya.has(s)){ya.add(s);n1.push(d)}}
 for(const o of await reparte(n1)){await maquina(o,m,lec,.7);cara.modo='bien';suena('bien');acierto(o);await esp(120)}turno('');await bravo();guarda(i,fallos===0);await esp(1200)}
/* ── adivinar lo que hará ── */
const KU={LEFT:'r',RIGHT:'c',UNSURE:'u'};
async function adivina(i){let vez=0;for(;;){vez++;resp=()=>[];const c=caso(i,vez-1),vistas=[...c.examples,...c.shown],vivas=ideasLeft(c.features,vistas),R0=c.pieces.map(d=>KU[predict(c.features,vistas,d)]);
 callada();await vacia();bandejas(c.target,true);zona(c.unsure);idea='nada';bueno=0;cara.modo='mira';mira();tabla={fs:['color','shape','hole','size','mark'].filter(f=>c.features.includes(f)),fuera:vez>2?c.features.filter(f=>!vivas.includes(f)):[],fin:false};await anima(350,t=>pintaPizarra(t));
 const E0=[];for(const[j,s]of vistas.entries()){const o=pieza(s.piece),k=KU[s.tray];o.ej=true;o.maq=j>=c.examples.length;const[x,z]=sitios.c[en[k].length];o.sl=en[k].length;en[k].push(o);E0.push(o);(k==='r'?bR:bC).add(o);o.position.set(x,4,z);if(o.maq){await esp(250);cara.modo='piensa';await esp(350)}await vuela(o,k==='r'?bR:bC,x,z,Y[k],.2,o.maq?620:420);cara.modo='mira'}
 const L=await reparte(c.pieces);resp=()=>L.map((o,j)=>({o,k:R0[j]}));const ella=E0.filter(o=>o.maq),nueva=c.features.includes('color')&&c.pieces.some(d=>!vistas.some(s=>s.piece.color===d.color));
 presenta(vez===1?[...(i===30?[ESP]:[]),['pixel','A esta máquina ya le han enseñado estas dos.',E0.filter(o=>!o.maq)],...(ella.length?[['pixel','Esta la ha puesto ella sola.',[ella[0]]]]:[]),['heroe','¿Dónde pondrá la máquina las demás?'],...(c.unsure?[['pixel','Si no se puede saber, déjala en la interrogación.','u']]:[]),...(i===27&&nueva?[['pixel','Hay un color que la máquina no ha visto nunca.']]:[])]
  :[ella.length&&vez%2===0?['heroe','Mira bien la que ha puesto ella sola.',ella]:['heroe','Compara los ejemplos. ¿Qué cambia entre ellos?',E0.filter(o=>!o.maq)]]);
 await coloca(L,{n:L.length,libre:true,pre:L,cada:()=>{guia(null);callada();suena('bien');cara.modo='aja';setTimeout(()=>cara.modo='mira',500)}});callada();turno('maq');let peor=null,mal=0;
 for(const[j,o]of L.entries()){const g=o.k,k=R0[j];cara.modo='mira';mira(o);suena('mira');await coge(o,360);const y0=o.position.y;await anima(220,t=>{o.position.y=y0+.6*sua(t)});cara.modo=k==='u'?'duda':'piensa';await esp(k==='u'?900:380);cara.modo='mira';
  if(k===g){const l=o.lug;await vuela(o,l.g,l.x,l.z,l.y,.2,320);deja(300);cara.modo=k==='u'?'aja':'bien';suena('bien');acierto(o);await esp(200)}
  else{mal++;peor??=[g,k,o];quita(o);await aSitio(o,k,620);deja(300);cara.modo='uy';suena('uy');aro(o,0xff9a5c);o.mal=1;await esp(550)}}
 turno('');tabla.fuera=c.features.filter(f=>!vivas.includes(f));suena('tacha');await anima(500,t=>pintaPizarra(1,t));tabla.fin=true;suena('tiza');pintaPizarra();
 if(!mal){await bravo(i%10===0?'fin':'bien');await di('heroe','¡Has pensado igual que la máquina!');await di('heroe',R0.includes('u')?'Saber que no se puede saber también es pensar.':MIRA[vivas[0]]);guarda(i,vez===1);await esp(500);tabla=null;zona(false);return}
 gesto('pixel','sorpresa');gesto('heroe','sorpresa');peor[2].mal=1;await di('heroe',peor[1]==='u'?'De esa no se podía saber todavía.':peor[0]==='u'?'De esa sí se podía saber. Mira los ejemplos.':'¡Anda! Esa la ha puesto en otro sitio.');if(vivas.length===1)await di('heroe',MIRA[vivas[0]]);await esp(700)}}
async function fin(){cara.modo='bien';await di('heroe','No estaba rota. Solo había aprendido otra cosa.');await di('pixel','¡El taller vuelve a funcionar!');chispas();const n=Object.values(hechos).filter(x=>x==='or').length;$('#final p').textContent=`Treinta niveles. A la primera: ${n}. Las máquinas aprenden de lo que tú les enseñas.`;$('#final').hidden=false}
let resp=()=>[];
async function juega(d=1){for(let i=d;i<=NM;i++){ronda(i);if(i===1&&!Q.has('sin'))await primera();if(i===7)await malPuesta(i);else if(i>20)await adivina(i);else await reto(i);if(i===10||i===20){chispas();await di('heroe','¡Diez niveles! Ahora toca pensar de otra manera.')}}await fin()}

/* ───────── encuadre ───────── */
const F={w:1376,h:768,bx0:562,bx1:888,by0:207,by1:388};
function encuadra(){const W=innerWidth,H=innerHeight,a=W/H;R.setPixelRatio(Math.min(devicePixelRatio,2));R.setSize(W,H,false);cam.aspect=a;
 const alto=a<1;let pos,obj,f;if(alto){pos=new T.Vector3(0,10.5,17.5);obj=new T.Vector3(0,1.0,1.2);const d=pos.distanceTo(obj);f=2*Math.atan(Math.max(9.3/a,16.8)/2/d)*180/Math.PI}else{pos=new T.Vector3(0,6.6,17.5);obj=new T.Vector3(0,1.5,.8);const d=pos.distanceTo(obj);f=2*Math.atan(Math.max(9.3,12.2/a)/2/d)*180/Math.PI}
 cam.fov=f;cam.position.copy(pos);cam.lookAt(obj);cam.clearViewOffset();cam.updateProjectionMatrix();cam.updateMatrixWorld();
 {/* el borde del cajón queda siempre cerca del borde de abajo */const bj=aPant(b3(0,-4.6,-.95))[1],q=alto?.93:.985;cam.setViewOffset(W,H,0,Math.round(bj-H*q),W,H);cam.updateProjectionMatrix()}
 talla(alto);base.p=cam.position.clone();base.o=obj;coloca2d()}
const base={};
function coloca2d(){const W=innerWidth,H=innerHeight;const c=(M.comp[0]+M.comp[1])/2,l=aPant(b3(M.comp[0],2.3,2.2)),r=aPant(b3(M.comp[1],2.3,2.2)),top=aPant(b3(c,2.4,2.3))[1];
 const alto=W<H,u=escala();const bajoP=alto?aPant(b3(0,2.2,2.0))[1]-u*3.95:top-6;
 let s=(r[0]-l[0])/(F.bx1-F.bx0)*1.02;const bx=(F.bx0+F.bx1)/2,mx=alto?W/2:(l[0]+r[0])/2;s=Math.max(s,mx/bx,(W-mx)/(F.w-bx),(H-bajoP)/(F.h-F.by1));if(alto)s=Math.min(s,(W-22)/(F.bx1-F.bx0),(bajoP-154)/(F.by1-F.by0)),s=Math.max(s,mx/bx,(W-mx)/(F.w-bx));const x=mx-bx*s;let dy=bajoP-F.by1*s;
 const fo=$('#fondo');fo.style.width=F.w*s+'px';fo.style.height=F.h*s+'px';fo.style.transform=`translate(${x}px,${dy}px)`;$('#esc').style.background=`linear-gradient(#7d949b ${Math.max(0,dy)}px,#4b5552 ${dy+F.h*s-2}px)`;
 Object.assign(pz.style,{width:(F.bx1-F.bx0-14)*s+'px',height:(F.by1-F.by0-12)*s+'px',transform:`translate(${x+(F.bx0+7)*s}px,${dy+(F.by0+6)*s}px)`});
 colocaGlobo();colocaBoton()}
function colocaGlobo(){const g=$('#globo');if(g.hidden)return;const pix=quien==='pixel',e=enc(act[pix?'pixel':'heroe']),W=innerWidth,H=innerHeight,al=W<H,u=escala(),hd=$('header').offsetHeight+6;g.classList.toggle('sin',al);g.style.maxWidth='';
 if(al){const w=g.offsetWidth;g.style.transform=`translate(${pix?W-w-10:10}px,${Math.max(hd,62)}px)`;return}
 const borde=pix?e.bx+u*.5:e.bx-u*.86,hueco=pix?W-borde-22:borde-22;g.style.maxWidth=Math.max(170,Math.min(320,hueco))+'px';const w=g.offsetWidth,h=g.offsetHeight,cy=e.top+u*(pix?.95:1.15),y=Math.max(hd,cy-h*.6),x=pix?Math.min(borde+12,W-w-10):Math.max(10,borde-w-12);g.style.transform=`translate(${x}px,${y}px)`;g.style.setProperty('--y',Math.max(18,Math.min(h-26,cy-y))+'px')}
addEventListener('resize',encuadra);

/* ───────── bucle ───────── */
let ult=0,rod=null;const barre={a:0,t:0};const cT0=performance.now();
function cuadro(ms){requestAnimationFrame(cuadro);const dt=Math.min(.05,(ms-ult)/1000||0);ult=ms;const t=(ms-cT0)/1000;
 for(const a of[...anim]){a.t+=dt*1000;const k=Math.min(1,a.t/a.ms);a.f(k);if(k===1){anim.delete(a);a.r()}}
 if(arr){const o=arr.o,a=o.position.clone();o.position.lerp(arr.w.clone().add(new T.Vector3(0,arr.mov?0:.35,0)),1-Math.exp(-dt*22));const v=o.position.clone().sub(a);o.m.rotation.z=lerp(o.m.rotation.z,T.MathUtils.clamp(-v.x*4,-.6,.6),.25);o.m.rotation.x=lerp(o.m.rotation.x,.42+T.MathUtils.clamp(v.z*4,-.5,.5),.25);o.ao.material.opacity=lerp(o.ao.material.opacity,0,.3);if(cara.modo==='mira'||cara.modo==='aja')mira(o)}
 if(lleva){pinza.position.copy(topeP(lleva))}estira();
 const pul=.5+.5*Math.sin(t*4.2);velo.material.opacity=lerp(velo.material.opacity,quienJ==='maq'?.42:0,.08);foco.material.opacity=lerp(foco.material.opacity,quienJ==='tu'?.2+.1*pul:0,.08);aur.material.opacity=lerp(aur.material.opacity,quienJ==='maq'?.34+.12*pul:0,.08);
 for(const o of P){if(o.maq&&o.tag.material!==TAGM)o.tag.material=TAGM;o.tag.visible=!!(o.maq||o.puesta&&modo&&arr?.o!==o);if(!arr||arr.o!==o){if(!anim.size)o.m.rotation.x=lerp(o.m.rotation.x,0,.3);o.m.rotation.z=lerp(o.m.rotation.z,0,.3)}const v=o.mal?.95:!o.toca||pista&&!pista.includes(o)?0:arr?(arr.o===o?0:.12):o.puesta?.2:sel===o?1:.42+.34*pul;o.h.material.opacity=lerp(o.h.material.opacity,v,.16);const en2=pista?.includes(o)&&o.toca&&!o.puesta&&arr?.o!==o;o.br=lerp(o.br??1,pista&&o.toca&&!o.puesta&&!en2?.42:1,.12);o.m.material.color.setHex(o.d.mark?0xffffff:COL[o.d.color]).multiplyScalar(o.br);if(en2)o.m.position.y=RM?.12:.1+.13*Math.abs(Math.sin(t*3.4));else if(o.m.position.y)o.m.position.y=o.m.position.y<.004?0:o.m.position.y*.8}
 for(const k of'rc'){const act_=arr?.b===k||(sel&&!arr),v=brilla===k?.8+.2*pul:arr?.b===k?.75:(arr||sel)?.22+.2*pul:0;luz[k].material.opacity=lerp(luz[k].material.opacity,v,.2);ZU.h.material.opacity=lerp(ZU.h.material.opacity,!zon?0:brilla==='u'?.8+.2*pul:arr?.b==='u'?.7:(arr||sel)&&modo?.pre?.2+.15*pul:0,.1);con[k].material.opacity=lerp(con[k].material.opacity,con[k].ver?.8+.2*pul:0,.14)}
 if(modo&&!arr&&!manoA){quietud+=dt;if(quietud>7){const o=P.find(o=>o.toca);if(o){quietud=0;modo.libre?guia(null,listo?[BOT]:(pista||P).filter(o=>!o.puesta)):guia(o)}}}
 if(!RM){cam.position.set(base.p.x+Math.sin(t*.23)*.16,base.p.y+Math.sin(t*.31)*.05,base.p.z);cam.lookAt(base.o)}
 {const v=cara.modo==='piensa'?1:0;barre.a=lerp(barre.a,v,.08);barre.t+=dt*5*barre.a;const d=Math.sin(barre.t)*M.comp[2]*1.9*barre.a;rod?.forEach(o=>o.position.x=o.x0+d)}
 pintaCara(dt);pintaMano(dt);pintaActor(act.heroe,dt);pintaActor(act.pixel,dt);luces2(dt);pintaBoton(dt,.5+.5*Math.sin(t*4.2));R.render(E,cam)}

/* ───────── arranque ───────── */
const tl=new T.TextureLoader();
async function carga(){const G=await new GLTFLoader().parseAsync(GLB.buffer.slice(GLB.byteOffset,GLB.byteOffset+GLB.byteLength),'');const tx={};for(const k of['a','b','r','q','mov']){const t=tx[k]=await tl.loadAsync(`img/${k}.webp`);t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.anisotropy=8}
 G.scene.traverse(o=>{if(o.isMesh){const n=o.name.toLowerCase(),k=/^g_[abrq]/.test(n)?n[2]:'mov';if('rq'.includes(k))malla[k]=o;o.material=new T.MeshBasicMaterial({map:tx[k]});if(k==='mov'){o.x0=o.position.x;(rod??=[]).push(o)}}});E.add(G.scene);
 await document.fonts.load('700 50px Andika');await pon_clip(act.heroe,'quieto');await pon_clip(act.pixel,'quieto');bandejas('shape');encuadra();$('#carga').hidden=true;requestAnimationFrame(cuadro)}
window.JUEGO={P,resp:()=>resp().map(({o,k})=>({xy:enPant(o),k,ya:!!o.puesta,en:o.k||null,toca:o.toca,d:o.d})),nivel:()=>nivel,empieza,estado:()=>({modo:!!modo,libre:!!modo?.libre,listo,vuelos,bot:enBot(),puestas:P.filter(o=>o.puesta).map(o=>({tag:enPant(o.tag),d:o.d,xy:enPant(o)})),meta,pre:!!modo?.pre,u:enPant(ZU),busca:!!modo?.busca,N:modo?.N,toca:P.filter(o=>o.toca&&!o.puesta).map(o=>({d:o.d,mala:modo?.busca===o,xy:enPant(o)})),r:enPant(bR),c:enPant(bC),cara:cara.modo,idea,n:P.length,fin:!$('#final').hidden}),escala,cam,E};
const rot=()=>$('#otro').textContent=heroe==='nova'?'Con Max':'Con Nova';rot();
$('#otro').onclick=async()=>{heroe=heroe==='nova'?'max':'nova';rot();if(quien!=='pixel'){habla();calla()}const a=act.heroe;a.mueve=null;await pon_clip(a,'quieto');colocaGlobo();try{localStorage.setItem('tec.h',heroe)}catch{}};
$('#son').onclick=e=>{mudo=!mudo;if(mudo)try{son?.stop()}catch{}e.currentTarget.setAttribute('aria-pressed',!mudo);e.currentTarget.textContent=mudo?'Sin sonido':'Sonido'};
const abre=()=>{lista();$('#niveles').showModal()};$('#denuevo').onclick=abre;$('#luces').onclick=abre;$('#opinar3').onclick=()=>{$('#niveles').close();$('#hoja').showModal()};
$('#opinar').onclick=$('#opinar2').onclick=()=>$('#hoja').showModal();
$('#copiar').onclick=async()=>{const f=new FormData($('#fo')),t='El Techdomo, séptima versión\n'+`Niveles jugados: ${Object.keys(hechos).join(', ')||'ninguno'}\n`+[...f].filter(([,v])=>v).map(([k,v])=>`${k}: ${v}`).join('\n');try{await navigator.clipboard.writeText(t);$('#copiar').textContent='Copiado'}catch{$('#sal').hidden=false;$('#sal').value=t;$('#sal').select()}};
carga().then(()=>{if(Q.has('mira'))return;const b=$('#empezar'),c0=$('#cero'),va=guardada();b.hidden=false;c0.hidden=false;ronda(va);b.focus({preventScroll:true});const ya=async n=>{b.hidden=true;c0.hidden=true;AC??=new(window.AudioContext||webkitAudioContext)();AC.resume();await Promise.race([cargaVoces(),esp(4000)]);empieza(n)};b.onclick=()=>ya(+Q.get('r')||va);c0.onclick=async()=>{AC??=new(window.AudioContext||webkitAudioContext)();AC.resume();cargaVoces();abre()}}).catch(e=>{$('#carga').textContent='No se ha podido abrir el taller. Recarga la página.';console.error(e)});
