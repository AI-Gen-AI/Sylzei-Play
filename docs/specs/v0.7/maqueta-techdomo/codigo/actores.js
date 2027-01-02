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
function luces2(dt){tL+=dt;const o=ventanaLuz?PANT.ven:cara.modo==='duerme'?PANT.apagada:cara.modo==='uy'?PANT.uy:cara.modo==='bien'||cara.modo==='aja'||cara.modo==='piensa'?PANT.bien:PANT.mira;pan.lerp(o,1-Math.exp(-dt*5));const f=RM?1:1+.05*Math.sin(tL*2.3)+.03*Math.sin(tL*7.1);for(const id in act)act[id].U.pan.value.copy(pan).multiplyScalar(f*(id==='heroe'&&heroe==='nova'?.8:1));act.heroe.U.dim.value=heroe==='nova'?.90:1;for(const m of HOJ){const c=m.material.color.copy(m.base);const q=m.de?.55:.2;c.r+=pan.r*q;c.g+=pan.g*q;c.b+=pan.b*q;if(!RM&&m.de)m.position.x=m.x0+Math.sin(tL*.9+(m.id2==='pixel'?2:0))*.008}}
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

