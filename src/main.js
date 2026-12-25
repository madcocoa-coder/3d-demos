import * as T from '../vendor/three.module.js';
import * as G from './shaders.js';
import {CHAPTERS,CHAIN,HUMAN,FARM,DISEASE,CRESCENT,ORIGINS,BARRIERS} from './story.js';
import {Music,Voice} from './audio.js';
const $=s=>document.querySelector(s), D=Math.PI/180, clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t;
const ss=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);}, sm=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10);};
const wrap=x=>x-2*Math.PI*Math.round(x/(2*Math.PI));
const COL={grain:'#F0BC45',steel:'#9FCBE4',germ:'#EA5440',bone:'#F4E6C8',ghost:'#B9C6CE'};
const BG=new T.Color(.018,.034,.052);

// ───────── 時間軸 ─────────
const DEF={sea:0,ex:19,cloud:.15,human:-66,humanA:0,farm:-9,farmA:0,dis:1510,disA:0,maskR:0,maskG:0,maskB:0,band:0,bandLat:35,bandW:9,ice:0,surge:0};
const tracks={}, cams=[], cues=[], chs=[], els=[], years=[];
for(const k in DEF) tracks[k]=[{t0:-1,t1:0,a:DEF[k],b:DEF[k]}];
const val=(k,t)=>{const a=tracks[k];let s=a[0];for(const q of a){if(q.t0<=t)s=q;else break;}return lerp(s.a,s.b,ss(s.t0,s.t1,t));};
const TITLE=3.4; let clock=0, yLast=null;
cams.push({t0:-9,t1:-8,lon:-10*D,lat:16*D,d:3.5,tilt:0,az:0,k:1});
CHAPTERS.forEach((c,ci)=>{
  const ct0=clock, init={...DEF,...c.init};
  for(const k in DEF){ if(['human','farm','dis','bandLat','bandW'].includes(k)) continue; const a=val(k,ct0); if(a!==init[k]) tracks[k].push({t0:ct0,t1:ct0+2.6,a,b:init[k]}); }
  yLast=null; clock+=TITLE; const mine=[];
  c.cues.forEach((q,i)=>{
    const len=q.t.length, dur=Math.max(5.6,len/6+1.4), t0=clock, t1=t0+dur, cs=i?t0:ct0;
    const p=cams[cams.length-1], [lo,la,d,tl,az,k=1]=q.cam; const lon=p.lon+wrap(lo*D-p.lon);
    cams.push({t0:cs,t1:cs+Math.max(4.5,(t1-cs)*.86),lon,lat:la*D,d,tilt:tl*D,az:az*D,k});
    for(const k2 in q.s||{}){ const v=q.s[k2]; const a=Array.isArray(v)?v[0]:val(k2,t0), b=Array.isArray(v)?v[1]:v; const slow=['human','farm','dis'].includes(k2); tracks[k2].push({t0,t1:t0+(slow?dur*.92:Math.min(3.2,dur*.6)),a,b}); }
    if(q.y!==undefined) yLast=q.y; else if(yLast) yLast=[yLast[1],yLast[1],yLast[2]];
    years.push({t0,t1,y:yLast}); const o={ch:ci,i,t0,t1,dur,text:q.t}; cues.push(o); mine.push(o); clock=t1; });
  chs.push({ci,t0:ct0,t1:clock,cues:mine,title:c.title,sub:c.sub,chain:c.chain,mood:c.mood});
  c.cues.forEach((q,i)=>(q.add||[]).forEach(e=>{ const end=e.n?mine[Math.min(i+e.n-1,mine.length-1)].t1:(e.type==='panel'?mine[i].t1:mine[mine.length-1].t1);
    const keep=e.n||e.type==='panel'?end:mine[i].t1-.2; els.push({...e,t0:mine[i].t0+e.d,t1:keep}); }));
});
const TOTAL=clock+3;

function rawCam(t){ let i=1; while(i<cams.length-1&&cams[i+1].t0<=t) i++; const a=cams[i-1],b=cams[i],e=sm((t-b.t0)/(b.t1-b.t0));
  const dl=Math.hypot((b.lon-a.lon)*Math.cos((a.lat+b.lat)/2),b.lat-a.lat), hop=Math.max(0,Math.log(dl*.95/Math.max(a.d,b.d)))*4*e*(1-e);
  return [lerp(a.lon,b.lon,e),lerp(a.lat,b.lat,e),lerp(Math.log(a.d),Math.log(b.d),e)+hop,lerp(a.tilt,b.tilt,e),lerp(a.az,b.az,e),lerp(a.k,b.k,e)]; }
function camAt(t){ const o=[0,0,0,0,0,0]; let W=0; for(let i=-4;i<=4;i++){ const w=Math.exp(-i*i/7); W+=w; const r=rawCam(Math.max(0,t+i*.33)); for(let j=0;j<6;j++) o[j]+=r[j]*w; } for(let j=0;j<6;j++) o[j]/=W;
  return {lon:o[0]+Math.sin(t*.11)*.018*Math.exp(o[2]),lat:o[1],ld:o[2]+Math.sin(t*.16)*.018,tilt:o[3],az:o[4]+Math.sin(t*.13)*.045*clamp(o[3]*2),k:clamp(o[5],.004,1)}; }

// ───────── データの展開 ─────────
async function loadHeight(){ const b=Uint8Array.from(atob($('#hgt').textContent.trim()),c=>c.charCodeAt(0));
  const u=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  const W=2048,H=1024,n=W*H,q=new Int16Array(n),h=new Float32Array(n);
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){ const k=j*W+i,z=u[k]|u[n+k]<<8,v=(z>>>1)^-(z&1); q[k]=v+(i?q[k-1]:0)+(j?q[k-W]:0)-(i&&j?q[k-W-1]:0); h[k]=q[k]>=0?(q[k]/16)**2:-((q[k]/8)**2); }
  // 周囲の平均標高（谷と尾根の陰影、矢印の高さに使う）
  let a=h; for(let p=0;p<2;p++){ const r=6,x=new Float32Array(n),y=new Float32Array(n);
    for(let j=0;j<H;j++){ let s=0; for(let i=-r;i<=r;i++) s+=a[j*W+((i+W)%W)]; for(let i=0;i<W;i++){ x[j*W+i]=s/(2*r+1); s+=a[j*W+((i+r+1)%W)]-a[j*W+((i-r+W)%W)]; } }
    for(let i=0;i<W;i++){ let s=0; for(let j=-r;j<=r;j++) s+=x[clamp(j,0,H-1)*W+i]; for(let j=0;j<H;j++){ y[j*W+i]=s/(2*r+1); s+=x[Math.min(H-1,j+r+1)*W+i]-x[Math.max(0,j-r)*W+i]; } } a=y; }
  return {h,b:a,W,H}; }
const half=T.DataUtils.toHalfFloat;
function tex(data,w,h,fmt,type){ const t=new T.DataTexture(data,w,h,fmt,type); t.wrapS=T.RepeatWrapping; t.magFilter=t.minFilter=T.LinearFilter; t.needsUpdate=true; return t; }
function fieldTex(){ const W=512,H=256,o=new Uint16Array(W*H*4); const prep=(a,p)=>a.map(([lo,la,v])=>[Math.cos(la*D)*Math.cos(lo*D),Math.cos(la*D)*Math.sin(lo*D),Math.sin(la*D),v,p]);
  const S=[prep(HUMAN,3),prep(FARM,3.2),prep(DISEASE,3)];
  for(let j=0;j<H;j++){ const la=(90-(j+.5)*180/H)*D,cl=Math.cos(la),sl=Math.sin(la); for(let i=0;i<W;i++){ const lo=((i+.5)*360/W-180)*D,x=cl*Math.cos(lo),y=cl*Math.sin(lo),k=(j*W+i)*4;
    for(let f=0;f<3;f++){ let s=0,w=0; for(const p of S[f]){ const d=1.0002-(x*p[0]+y*p[1]+sl*p[2]), q=1/(d*d*Math.sqrt(d)); s+=q*p[3]; w+=q; } let v=s/w; if(f===2) v=(v-1500)/10; o[k+f]=half(v); } o[k+3]=half(1); } }
  return tex(o,W,H,T.RGBAFormat,T.HalfFloatType); }
function climateTex(){ const W=512,H=256,o=new Uint8Array(W*H*4);
  const g=(L,lo,la)=>{let m=0;for(const [x,y,rx,ry,v=1] of L){let dx=lo-x;dx-=360*Math.round(dx/360);const r=(dx/rx)**2+((la-y)/ry)**2;m=Math.max(m,v*Math.exp(-r*r*.7));}return m;};
  const dry=[[8,23,27,8.5],[-10,23,9,8],[27,25,11,7.5],[46,23,13,9],[41,30,8,4,.85],[57,32,9,6],[63,28,7,5],[72,27,4,4],[62,42,12,5,.9],[84,39,10,3.6],[104,42,12,4],[92,35,10,3,.7],[16,-23,5,9],[22,-24,7,6,.8],[46,8,6,7,.8],[132,-25,16,8.5],[122,-24,9,7],[-113,34,6,6],[-105,29,5,6,.9],[-116,40,5,4,.8],[-70.5,-23,2.6,9],[-77,-10,1.8,7,.8],[-68,-44,4,8,.8],[-65,-32,4,6,.6],[-3,38.5,3,2,.45],[36,31,5,4,.8]];
  const wet=[[-62,-4,16,11],[-50,-14,10,8,.6],[-45,-23,6,6,.7],[21,0,13,6],[-8,7,8,3.5,.8],[108,2,18,12],[103,18,9,8,.8],[141,-5,9,5],[120,12,6,8],[112,27,9,6,.7],[137,37,6,7,.9],[-84,38,11,11,.8],[-89,16,6,4,.8],[-123,48,5,9,.9],[-95,53,32,6,.75],[60,60,45,7,.8],[120,60,30,8,.8],[14,50,14,7,.55],[20,62,14,5,.8],[76,14,3,7,.6],[94,26,5,4,.9],[48,-17,3,7,.5],[172,-42,5,6,.8],[-73,-44,2.5,8,.9],[149,-33,4,10,.7],[80,8,3,3,.7]];
  const lgm=[[-90,58,48,16],[-75,50,20,9],[-115,60,24,12],[-125,54,10,8],[20,64,22,9],[14,59,14,5],[-4,56,7,4.5],[45,70,22,7],[70,75,22,5,.8],[-42,72,20,14],[10.5,46.5,4,1.3,.7],[-73,-47,3,8,.8],[-98,78,50,9]];
  const now=[[-42,73,15,11],[-30,78,16,5]];
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){ const lo=(i+.5)*360/W-180,la=90-(j+.5)*180/H,k=(j*W+i)*4; o[k]=g(dry,lo,la)*255;o[k+1]=g(wet,lo,la)*255;o[k+2]=g(lgm,lo,la)*255;o[k+3]=la<-64?255:g(now,lo,la)*255; }
  return tex(o,W,H,T.RGBAFormat,T.UnsignedByteType); }
function maskTex(){ const W=1024,H=512,cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,W,H);x.globalCompositeOperation='lighter';const X=l=>(l+180)/360*W,Y=l=>(90-l)/180*H;
  x.filter='blur(1.6px)'; x.strokeStyle='#f00';x.lineWidth=9;x.lineCap=x.lineJoin='round';x.beginPath();CRESCENT.forEach(([a,b],i)=>i?x.lineTo(X(a),Y(b)):x.moveTo(X(a),Y(b)));x.stroke();
  const el=(L,c,b)=>{x.filter=`blur(${b}px)`;x.fillStyle=c;for(const [a,la,rx,ry] of L){x.beginPath();x.ellipse(X(a),Y(la),rx/360*W,ry/180*H,0,0,7);x.fill();}}; el(ORIGINS,'#0f0',4);el(BARRIERS,'#00f',4);
  const t=new T.CanvasTexture(cv);t.flipY=false;t.wrapS=T.RepeatWrapping;t.generateMipmaps=false;t.minFilter=T.LinearFilter;return t; }

// ───────── 画面 ─────────
const canvas=$('#gl'); let R3;
try{ R3=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:false}); }catch(e){ $('#boot').textContent='この端末では3D表示（WebGL2）を利用できません。ChromeかEdgeの最新版でお試しください。'; throw e; }
R3.autoClear=false; R3.outputColorSpace=T.LinearSRGBColorSpace;
const cam=new T.PerspectiveCamera(36,1,.01,20), scene=new T.Scene(), sky=new T.Scene();
const U={uK:{value:1},uLon:{value:0},uEx:{value:18},uSea:{value:0},uDist:{value:3},uTime:{value:0},tH:{value:null},uCam:{value:new T.Vector3()},uSun:{value:new T.Vector3()},uBg:{value:BG}};
const mat=(vs,fs,u,o={})=>new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:{...U,...u},transparent:true,depthWrite:false,...o});
let hd, globe, GU, lite=true;
function gh(lo,la,b=true){ const x=((lo/(2*Math.PI)+.5)%1+1)%1*hd.W-.5,y=clamp((.5-la/Math.PI)*hd.H-.5,0,hd.H-1.01),i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,A=b?hd.b:hd.h,q=(a,c)=>A[c*hd.W+((a+hd.W)%hd.W)]; return lerp(lerp(q(i,j),q(i+1,j),fx),lerp(q(i,j+1),q(i+1,j+1),fx),fy); }
function pos(rl,la,a,out=new T.Vector3()){ const k=U.uK.value,A=k*rl,B=k*la,s=Math.sin(A/2)**2,q=Math.sin(B/2)**2,nx=Math.sin(A)*Math.cos(B),ny=Math.sin(B),nz=Math.cos(A)*Math.cos(B); return out.set(nx/k+nx*a,ny/k+ny*a,-2*(s+q-2*s*q)/k+nz*a); }
const nrm=(rl,la,o)=>{const A=U.uK.value*rl,B=U.uK.value*la;return o.set(Math.sin(A)*Math.cos(B),Math.sin(B),Math.cos(A)*Math.cos(B));};
let GN=1024;
function makeGlobe(nx){ const ny=nx/2,p=new Float32Array((nx+1)*(ny+1)*3),ix=new Uint32Array(nx*ny*6);let k=0;for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){p[k++]=(i/nx-.5)*2*Math.PI;p[k++]=(.5-j/ny)*Math.PI;k++;}k=0;for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+nx+1;ix[k++]=a;ix[k++]=b;ix[k++]=a+1;ix[k++]=a+1;ix[k++]=b;ix[k++]=b+1;}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setIndex(new T.BufferAttribute(ix,1));GN=nx;return g; }
function arrowGeo(pts){ const N=200,v=pts.map(([lo,la])=>new T.Vector3(Math.cos(la*D)*Math.cos(lo*D),Math.cos(la*D)*Math.sin(lo*D),Math.sin(la*D))); 
  // 長い区間は大円に沿って補う
  const w=[v[0]];for(let i=1;i<v.length;i++){const a=v[i-1],b=v[i],n=Math.ceil(a.angleTo(b)/.35);for(let j=1;j<=n;j++)w.push(a.clone().lerp(b,j/n).normalize());}
  const sp=new T.CatmullRomCurve3(w,false,'centripetal').getSpacedPoints(N); let pl=null,len=0; const ll=sp.map((q,i)=>{q.normalize();let lo=Math.atan2(q.y,q.x);if(pl!==null)lo=pl+wrap(lo-pl);pl=lo;if(i)len+=q.angleTo(sp[i-1]);return[lo,Math.asin(clamp(q.z,-1,1))];});
  const P=[],TT=[],S=[],I=[];ll.forEach(([lo,la],i)=>{const a=ll[Math.max(0,i-2)],b=ll[Math.min(N,i+2)],s=i/N;for(const u of[-1,-.33,.33,1]){P.push(lo,la,Math.pow(Math.sin(Math.PI*s),.75),u);TT.push(b[0]-a[0],b[1]-a[1]);S.push(s);}if(i<N)for(let c=0;c<3;c++){const o=i*4+c;I.push(o,o+1,o+4,o+1,o+5,o+4);}});
  const g=new T.BufferGeometry();g.setAttribute('aP',new T.Float32BufferAttribute(P,4));g.setAttribute('aT',new T.Float32BufferAttribute(TT,2));g.setAttribute('aS',new T.Float32BufferAttribute(S,1));g.setIndex(I);return{g,len,mid:ll[N>>1][0]}; }
const add=(g,m,o)=>{const x=new T.Mesh(g,m);x.frustumCulled=false;x.renderOrder=o;x.visible=false;scene.add(x);return x;};
const labels=$('#labels'), V1=new T.Vector3(), V2=new T.Vector3();
function mkLabel(e){ const n=document.createElement('div');n.className=`lb d-${e.dir||'n'} c-${e.c||'x'}`;n.innerHTML=`<i></i><div><b></b><span></span></div>`;n.querySelector('b').textContent=e.title;n.querySelector('span').textContent=e.sub||'';labels.appendChild(n);n.style.display='none';return n; }
function buildEls(){ const disc=new T.PlaneGeometry(1,1,20,20), cyl=new T.CylinderGeometry(1,1,1,6,1);cyl.translate(0,.5,0);
  for(const e of els){ const col=new T.Color().setStyle(COL[e.c]||'#fff',T.LinearSRGBColorSpace);
    if(e.type==='arrow'){ const a=arrowGeo(e.pts);e.mid=a.mid;e.len=a.len;e.u={uCol:{value:col},uProg:{value:0},uLen:{value:a.len},uW:{value:.02},uA:{value:0},uOff:{value:0},uLift:{value:e.alt},uBoth:{value:e.both?1:0},uShadow:{value:0},uGhost:{value:e.c==='ghost'?1:0}};
      e.m=add(a.g,mat(G.ARROW_V,G.ARROW_F,e.u,{side:T.DoubleSide}),5);e.sh=add(a.g,mat(G.ARROW_V,G.ARROW_F,{...e.u,uLift:{value:0},uShadow:{value:1}},{side:T.DoubleSide,depthTest:false}),3); }
    if(e.type==='pulse'){ e.mid=e.lon*D;e.u={uCol:{value:col},uA:{value:0},uC:{value:new T.Vector2(e.lon*D,e.lat*D)},uR:{value:e.r},uOff:{value:0},uAge:{value:0}};e.m=add(disc,mat(G.DISC_V,G.DISC_F,e.u,{depthTest:false,side:T.DoubleSide}),4); }
    if(e.type==='bar'){ e.mid=e.lon*D;e.u={uCol:{value:col},uA:{value:0},uC:{value:new T.Vector2(e.lon*D,e.lat*D)},uR:{value:.03},uHt:{value:0},uOff:{value:0}};e.m=add(cyl,mat(G.BAR_V,G.BAR_F,e.u,{depthWrite:true}),4);e.sub='';e.el=mkLabel({...e,dir:'n'}); }
    if(e.type==='label'){ e.mid=e.lon*D;e.el=mkLabel(e); }
    if(e.type==='army'){ let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647, gs=()=>Math.sqrt(-2*Math.log(rnd()+1e-9))*Math.cos(6.2832*rnd()),n=80000,o=new Float32Array((n+168)*4);
      const blobs=[...Array(26)].map((_,i)=>[.013+.040*rnd(),(rnd()-.5)*.072,.0016+.0036*rnd()]);
      for(let i=0;i<n;i++){const b=blobs[i%26];o.set([b[0]+gs()*b[2],b[1]+gs()*b[2],rnd(),0],i*4);} for(let i=0;i<168;i++)o.set([((i%14)-6.5)*.00095-.012,(Math.floor(i/14)-5.5)*.00095,rnd(),1],(n+i)*4);
      const g=new T.BufferGeometry();g.setAttribute('aO',new T.BufferAttribute(o,4));g.setAttribute('position',new T.BufferAttribute(new Float32Array((n+168)*3),3));e.mid=-78.5*D;e.u={uA:{value:0},uOff:{value:0},uProg:{value:0},uSurge:{value:0},uPx:{value:900}};
      const p=new T.Points(g,mat(G.ARMY_V,G.ARMY_F,e.u,{depthTest:false}));p.frustumCulled=false;p.renderOrder=6;p.visible=false;scene.add(p);e.m=p; const last=chs[7].cues[3].t1; e.t1=last; }
    if(e.type==='panel'){ e.el=$('#p-'+e.key); }
  } }

// ───────── 描画パイプライン ─────────
const quad=new T.PlaneGeometry(2,2), qs=new T.Scene(), qc=new T.Camera(), qm=new T.Mesh(quad); qm.frustumCulled=false; qs.add(qm);
const qmat=(f,u)=>new T.ShaderMaterial({vertexShader:G.QUAD_V,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false});
const M1=qmat(G.BRIGHT_F,{t:{value:null}}),M2=qmat(G.BLUR_F,{t:{value:null},d:{value:new T.Vector2()}}),M3=qmat(G.COMP_F,{t:{value:null},b:{value:null},uTime:U.uTime,uDim:{value:1},uFx:{value:1},uPx:{value:new T.Vector2()}});
let rt,ra,rb,W=1,H=1,pr=1,scale=1;
const skyU={uShift:{value:new T.Vector2()},uInv:{value:new T.Vector2()},uRot:{value:new T.Matrix4()}};
{const m=new T.Mesh(quad,new T.ShaderMaterial({vertexShader:G.SKY_V,fragmentShader:G.SKY_F,uniforms:{...U,...skyU},depthTest:false,depthWrite:false}));m.frustumCulled=false;sky.add(m);}
function resize(){ W=innerWidth;H=innerHeight;pr=Math.min(devicePixelRatio||1,1.75)*scale;R3.setPixelRatio(pr);R3.setSize(W,H,false);const w=Math.round(W*pr),h=Math.round(H*pr);[rt,ra,rb].forEach(x=>x?.dispose());
  const o={type:T.HalfFloatType,depthBuffer:false};rt=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:lite?0:4});ra=new T.WebGLRenderTarget(w>>2,h>>2,o);rb=new T.WebGLRenderTarget(w>>2,h>>2,o);cam.aspect=W/H;M3.uniforms.uFx.value=lite?1:0;M3.uniforms.uPx.value.set(1/w,1/h); }
const timeAt=(t,n)=>{const g=R3.getContext(),p=new Uint8Array(4);let a;for(let i=-3;i<n;i++){if(i===0)a=performance.now();render(t+i*.02,.016);R3.setRenderTarget(null);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,p);}return (performance.now()-a)/n;};
// 起動時に描画の速さを測り、毎秒60枚を保てる画質を選ぶ
function calibrate(){ const t=cues[27].t0+5; let ms=timeAt(t,5); if(ms<4.5){lite=false;globe.geometry.dispose();globe.geometry=makeGlobe(1024);resize();ms=timeAt(t,5);if(ms>9){lite=true;resize();}} else if(ms>11){scale=clamp(Math.sqrt(11/ms),.5,1);resize();} }
function pass(m,to){ qm.material=m;R3.setRenderTarget(to);R3.render(qs,qc); }

// ───────── 状態 ─────────
const S={t:0,playing:false,started:false,rate:1,cue:-1,ch:-1}, usr={lon:0,lat:0,ld:0,az:0,tilt:0};
const music=new Music(), voice=new Voice();
let shiftX=0, shiftTarget=0, amb=0;
function setView(t,dt){
  const c=camAt(t); const lon=c.lon+usr.lon, lat=clamp(c.lat+usr.lat,-1.35,1.35), k=c.k, tilt=clamp(c.tilt+usr.tilt,0,1.25), az=c.az+usr.az;
  const fit=Math.max(1,1.45/cam.aspect); let d=Math.exp(clamp(c.ld+usr.ld,Math.log(.16),Math.log(6.5)))*(1+(fit-1)*.75);
  U.uK.value=k;U.uLon.value=lon;U.uDist.value=d;U.uSea.value=val('sea',t);U.uEx.value=val('ex',t);
  GU.uSnap.value=Math.round(lon/(2*Math.PI/GN))*(2*Math.PI/GN);GU.uTilt.value=ss(.3,.9,tilt);
  for(const [u,q] of [['uHuman','human'],['uHumanA','humanA'],['uFarm','farm'],['uFarmA','farmA'],['uDisA','disA'],['uIce','ice'],['uCloud','cloud'],['uBand','band'],['uBandLat','bandLat'],['uBandW','bandW']]) GU[u].value=val(q,t);
  GU.uDis.value=val('dis',t)-1500;GU.uMask.value.set(val('maskR',t),val('maskG',t),val('maskB',t));
  const B=k*lat, up=nrm(0,lat,new T.Vector3()), no=new T.Vector3(0,Math.cos(B),-Math.sin(B)), ea=new T.Vector3(1,0,0), f=no.multiplyScalar(Math.cos(az)).addScaledVector(ea,Math.sin(az));
  const g=U.uEx.value*Math.max(gh(lon,lat)-U.uSea.value,0)/6371000, tg=pos(0,lat,g);
  cam.position.copy(tg).addScaledVector(up,d*Math.cos(tilt)).addScaledVector(f,-d*Math.sin(tilt));cam.up.copy(f).multiplyScalar(Math.cos(tilt)).addScaledVector(up,Math.sin(tilt));cam.lookAt(tg);
  cam.near=d*.04;cam.far=d+9;cam.updateProjectionMatrix();
  shiftX+=(shiftTarget-shiftX)*(dt>0?1-Math.exp(-dt*1.6):1); cam.projectionMatrix.elements[8]+=shiftX; cam.projectionMatrix.elements[9]-=W<700?.1:.07; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
  U.uCam.value.copy(cam.position); const m=cam.matrixWorld.elements;U.uSun.value.set(-m[0]*.62+m[4]*.42+m[8]*.66,-m[1]*.62+m[5]*.42+m[9]*.66,-m[2]*.62+m[6]*.42+m[10]*.66).normalize();
  const th=Math.tan(cam.fov*D/2);skyU.uInv.value.set(th*cam.aspect,th);skyU.uShift.value.set(shiftX,W<700?-.1:-.07);skyU.uRot.value.copy(cam.matrixWorld).setPosition(0,0,0);
  drawEls(t,d,lon);
}
function facing(rl,la){ pos(rl,la,0,V1);nrm(rl,la,V2);const x=cam.position.clone().sub(V1).normalize().dot(V2);return U.uK.value>.35?ss(.05,.3,x):(1-ss(2.7,3.0,Math.abs(rl))); }
function put(n,lo,la,a,op,shiftL){ const rl=lo-U.uLon.value;const r=wrap(rl);op*=facing(r,la);if(op<.02){n.style.display='none';return;}
  pos(r,la,a,V1).project(cam);if(V1.z>1){n.style.display='none';return;} const x=(V1.x*.5+.5)*W,y=(.5-V1.y*.5)*H; if(x<-60||x>W+60||y<-20||y>H+40){n.style.display='none';return;}
  n.style.display='';n.style.opacity=op.toFixed(3);n.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
function drawEls(t,d,lon){ let panel=null; const ex=U.uEx.value,sea=U.uSea.value,ga=(lo,la)=>ex*Math.max(gh(lo,la)-sea,0)/6371000;
  for(const e of els){ const on=t>=e.t0-.05&&t<=e.t1+.9; if(!on){ if(e.vis){e.vis=false;if(e.m)e.m.visible=false;if(e.sh)e.sh.visible=false;if(e.type==='panel')e.el.classList.remove('on');else if(e.el)e.el.style.display='none';} continue; } e.vis=true;
    const a=ss(e.t0,e.t0+.7,t)*(1-ss(e.t1,e.t1+.85,t)), off=e.mid!==undefined?wrap(e.mid-lon)-e.mid:0;
    if(e.type==='arrow'){ const w=e.w*.0135*Math.pow(clamp(d,.25,4),.82)*(U.uK.value<.5?1.15:1);e.u.uW.value=Math.min(w,e.len*.16);e.u.uA.value=1-ss(e.t1,e.t1+.85,t);e.u.uProg.value=sm((t-e.t0)/e.g)*.999;e.u.uOff.value=off;e.m.visible=e.sh.visible=true; }
    else if(e.type==='pulse'){ e.u.uA.value=a*facing(wrap(e.mid-lon),e.lat*D);e.u.uOff.value=off;e.u.uAge.value=(t-e.t0)*.5;e.m.visible=true; }
    else if(e.type==='bar'){ const gr=sm((t-e.t0)/2.6),h=(.02+e.v/33*.46)*gr;e.u.uHt.value=h;e.u.uA.value=a*facing(wrap(e.mid-lon),e.lat*D);e.u.uOff.value=off;e.m.visible=e.u.uA.value>.02;const s=Math.round(e.v*gr)+'種';if(e.txt!==s){e.txt=s;e.el.querySelector('span').textContent=s;}put(e.el,e.mid,e.lat*D,ga(e.mid,e.lat*D)+h,a); }
    else if(e.type==='label') put(e.el,e.mid,e.lat*D,ga(e.mid,e.lat*D)+.004,a);
    else if(e.type==='army'){ e.u.uA.value=a;e.u.uOff.value=off;e.u.uProg.value=clamp((t-e.t0)/5);e.u.uSurge.value=val('surge',t);e.u.uPx.value=H*pr/(2*Math.tan(cam.fov*D/2));e.m.visible=true; }
    else if(e.type==='panel'){ const s=t<=e.t1&&t>=e.t0;e.el.classList.toggle('on',s);if(s)panel=e; }
  }
  shiftTarget=W<=900?0:!S.started||t-chs[S.ch<0?0:S.ch].t0<TITLE-.4&&t>=chs[S.ch<0?0:S.ch].t0?-.46:panel&&panel.key!=='chain'?.24:0; }

// ───────── 字幕・年代・因果の鎖 ─────────
const man=n=>{n=Math.round(n);const m=Math.floor(n/10000),r=n%10000;return m?`${m}万${r?r:''}`:`${r}`;};
function yearHTML(y,t,q){ if(!y) return ''; const [a,b,m]=y; if(m==='line') return '<small>紀元前</small><b>1万1000</b><small>年ごろ</small>'; const v=lerp(a,b,ss(q.t0+.6,q.t1-.8,t));
  if(m==='ka') return `<small>約</small><b>${man(Math.round(-v)*1000)}</b><small>年前</small>`;
  const st=Math.abs(b-a)>2500?100:Math.abs(b-a)>250?10:1, x=v===a?a:v===b?b:Math.round(v/st)*st; return x<0||(x===0&&a<0)?`<small>紀元前</small><b>${man(Math.max(1,-x))}</b><small>年</small>`:`<small>西暦</small><b>${Math.max(1,Math.round(x))}</b><small>年</small>`; }
const cap=$('#cap'),yr=$('#year'),tc=$('#title');let yS='';
function ui(t){ let c=chs.length-1;while(c>0&&chs[c].t0>t)c--;const C=chs[c]; let q=null;for(const x of C.cues)if(x.t0<=t&&t<x.t1+(x===C.cues.at(-1)?3:0))q=x;
  if(c!==S.ch){S.ch=c;$('#chn').textContent=`第${c+1}章`;$('#cht').textContent=C.title;tc.querySelector('.n').textContent=c+1;tc.querySelector('h2').textContent=C.title;tc.querySelector('p').textContent=C.sub;music.mood=C.mood;if(S.playing)music.sting();
    document.querySelectorAll('#chain li').forEach((l,i)=>{l.classList.toggle('on',i===C.chain);l.classList.toggle('past',i<C.chain);});document.querySelectorAll('.seg').forEach((s,i)=>s.setAttribute('aria-current',i===c));}
  const inT=S.started&&t-C.t0<TITLE-.2;tc.classList.toggle('on',inT);document.body.classList.toggle('titling',inT);
  const qi=q?cues.indexOf(q):-1;if(qi!==S.cue){S.cue=qi;cap.classList.remove('in');if(q){cap.textContent=q.text;void cap.offsetWidth;cap.classList.add('in');if(S.playing)voice.say(q.text,S.rate);}else cap.textContent='';}
  const yo=years.find(x=>t>=x.t0&&t<x.t1),ys=yo?yearHTML(yo.y,t,yo):'';if(ys!==yS){yS=ys;yr.innerHTML=ys;yr.classList.toggle('on',!!ys);}
  document.querySelectorAll('.seg i').forEach((s,i)=>{s.style.transform=`scaleX(${clamp((t-chs[i].t0)/(chs[i].t1-chs[i].t0))})`;});
  const f=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;$('#time').textContent=`${f(Math.min(t,TOTAL))} / ${f(TOTAL)}`; }
function step(dt){ if(!S.playing) return; const c=cues[S.cue]; let nt=S.t+dt*S.rate; const next=c&&(cues[S.cue+1]);
  // 読み上げが終わるまで、次の字幕へ進まない
  if(c&&voice.talking&&nt>c.t1-.06) nt=Math.max(S.t,c.t1-.06);
  S.t=nt; if(S.t>=TOTAL){S.t=TOTAL-.01;pause();} }
function render(t,dt){ setView(t,dt); M3.uniforms.uDim.value=S.started?1:.72; R3.setRenderTarget(rt);R3.clear();R3.render(sky,cam);R3.render(scene,cam);
  M1.uniforms.t.value=rt.texture;pass(M1,ra);for(let i=0;i<2;i++){const s=1+i*1.6;M2.uniforms.t.value=ra.texture;M2.uniforms.d.value.set(s/ra.width,0);pass(M2,rb);M2.uniforms.t.value=rb.texture;M2.uniforms.d.value.set(0,s/ra.height);pass(M2,ra);}
  M3.uniforms.t.value=rt.texture;M3.uniforms.b.value=ra.texture;pass(M3,null); }
let last=0,slow=0,fr=0;
function loop(n){ requestAnimationFrame(loop);const raw=(n-last)/1000;last=n;const dt=Math.min(raw,.1);amb+=dt;U.uTime.value=amb;step(dt);
  if(S.playing||!S.started){const k=Math.exp(-dt*2.4);for(const q in usr){usr[q]*=k;}} 
  if(!S.started) usr.lon=amb*.035;
  music.level(voice.talking,S.playing||!S.started);render(S.t,dt);ui(S.t);
  // 重い端末では自動で解像度を下げる
  if(raw<.5){slow=slow*.95+raw*.05;if(++fr>90&&slow>.034&&scale>.5){scale=Math.max(.5,scale*.85);lite=true;resize();fr=0;slow=.016;}} }

// ───────── 操作 ─────────
const pb=$('#play');
function play(){ if(S.t>=TOTAL-.1)S.t=0;if(!S.started){S.started=true;S.ch=-1;usr.lon=wrap(usr.lon);document.body.classList.add('started');}S.playing=true;music.start();document.body.classList.add('playing');pb.setAttribute('aria-label','一時停止');usr.lon=wrap(usr.lon);const q=cues[S.cue];if(q&&S.t<q.t1-1)voice.say(q.text,S.rate);wake(); }
function pause(){ S.playing=false;voice.stop();document.body.classList.remove('playing');pb.setAttribute('aria-label','再生');wake(); }
function seek(t){ S.t=clamp(t,0,TOTAL-.1);voice.stop();S.cue=-2;for(const k in usr)usr[k]=0;wake(); }
const nextCue=d=>{let i=cues.findIndex(c=>c.t1>S.t);if(i<0)i=cues.length-1;if(d<0&&S.t-cues[i].t0<1.5)i--;else if(d>0)i=S.t<cues[i].t0?i:i+1;i=clamp(i,0,cues.length-1);seek(cues[i].t0+.01);};
let idle;function wake(){document.body.classList.remove('idle');clearTimeout(idle);if(S.playing)idle=setTimeout(()=>{if(!document.querySelector('#bar:focus-within :focus-visible')&&!$('#notes').open)document.body.classList.add('idle');},3200);}
$('#start').onclick=play;pb.onclick=()=>S.playing?pause():play();$('#prev').onclick=()=>nextCue(-1);$('#next').onclick=()=>nextCue(1);
const tog=(id,get,set)=>{const b=$(id);const r=()=>b.setAttribute('aria-pressed',get());b.onclick=()=>{set(!get());r();wake();};r();};
tog('#voice',()=>voice.on,v=>{voice.on=v&&!!voice.s;if(!voice.on)voice.stop();else{const q=cues[S.cue];if(S.playing&&q)voice.say(q.text,S.rate);}});tog('#music',()=>music.on,v=>{music.on=v;});
$('#rate').onclick=e=>{const L=[1,1.25,1.5,.8];S.rate=L[(L.indexOf(S.rate)+1)%4];e.currentTarget.textContent=S.rate+'倍';wake();};
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
$('#info').onclick=()=>{if(S.playing)pause();$('#notes').showModal();};$('#close').onclick=()=>$('#notes').close();$('#reset').onclick=()=>{ease=1;};
let ease=0;setInterval(()=>{if(ease){let m=0;for(const k in usr){usr[k]*=.8;m+=Math.abs(usr[k]);}if(m<.001)ease=0;}},16);
chs.forEach((c,i)=>{const b=document.createElement('button');b.className='seg';b.style.flexGrow=c.t1-c.t0;b.setAttribute('aria-label',`第${i+1}章 ${c.title}`);b.innerHTML=`<u><i></i></u><span>${i+1}　${c.title}</span>`;b.onclick=e=>{if(!S.started)play();const r=b.getBoundingClientRect(),f=e.detail?(e.clientX-r.left)/r.width:0;seek(f<.12?c.t0:lerp(c.t0,c.t1,f));};$('#segs').appendChild(b);});
addEventListener('keydown',e=>{if($('#notes').open)return;const k=e.key;if(k===' '){if(e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return;e.preventDefault();S.playing?pause():play();}else if(!S.started)return;else if(k==='ArrowRight')nextCue(1);else if(k==='ArrowLeft')nextCue(-1);else if(/^\d$/.test(k))seek(chs[(+k+9)%10].t0);else if(k==='f')$('#full').click();else if(k==='m')$('#music').click();else if(k==='v')$('#voice').click();});
addEventListener('pointermove',wake);
const ptr=new Map();let pin=null;
canvas.addEventListener('pointerdown',e=>{if(!S.started)return;canvas.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY,0]);pin=null;});
canvas.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];p[2]+=Math.abs(dx)+Math.abs(dy);if(p[2]<5&&ptr.size<2)return;if(S.playing)pause();ease=0;p[0]=e.clientX;p[1]=e.clientY;
  if(ptr.size===2){const [a,b]=[...ptr.values()],L=Math.hypot(a[0]-b[0],a[1]-b[1]),an=Math.atan2(b[1]-a[1],b[0]-a[0]);if(pin){usr.ld-=Math.log(L/pin[0]);usr.az+=wrap(an-pin[1]);}pin=[L,an];return;}
  if(e.buttons&2||e.shiftKey){usr.az-=dx*.005;usr.tilt-=dy*.004;return;}
  const s=U.uDist.value*.65/H,a=camAt(S.t).az+usr.az,c=Math.cos(a),n=Math.sin(a),la=camAt(S.t).lat+usr.lat;usr.lon-=(dx*c-dy*n)*s/Math.max(.3,Math.cos(la));usr.lat+=(dy*c+dx*n)*s;});
const upp=e=>{const p=ptr.get(e.pointerId);ptr.delete(e.pointerId);pin=null;if(p&&p[2]<5&&e.type==='pointerup'&&!(e.button===2))S.playing?pause():play();};canvas.addEventListener('pointerup',upp);canvas.addEventListener('pointercancel',upp);
canvas.addEventListener('contextmenu',e=>e.preventDefault());canvas.addEventListener('wheel',e=>{if(!S.started)return;e.preventDefault();if(S.playing)pause();ease=0;usr.ld=clamp(usr.ld+e.deltaY*.0011,-3,3);},{passive:false});
addEventListener('resize',resize);document.addEventListener('visibilitychange',()=>{if(document.hidden&&S.playing)pause();});
CHAIN.forEach(s=>{const l=document.createElement('li');l.textContent=s;$('#chain').appendChild(l);const m=document.createElement('li');m.textContent=s;$('#p-chain ol').appendChild(m);});
{const box=$('#p-species .grid');[['ユーラシア',72,13],['サハラ以南のアフリカ',51,0],['南北アメリカ',24,1],['オーストラリア',1,0]].forEach(([n,a,b])=>{const d=document.createElement('div');d.innerHTML=`<p>${n}<em>${a}種中 <b>${b}</b></em></p><div class="dots">${'<i class="y"></i>'.repeat(b)}${'<i></i>'.repeat(a-b)}</div>`;box.appendChild(d);});}

(async()=>{ await new Promise(r=>setTimeout(r,30)); hd=await loadHeight();
  const hh=new Uint16Array(hd.W*hd.H*2);for(let i=0;i<hd.W*hd.H;i++){hh[i*2]=half(hd.h[i]);hh[i*2+1]=half(hd.b[i]);}U.tH.value=tex(hh,hd.W,hd.H,T.RGFormat,T.HalfFloatType);
  GU={tC:{value:climateTex()},tF:{value:fieldTex()},tM:{value:maskTex()},uTex:{value:new T.Vector2(hd.W,hd.H)},uSnap:{value:0},uTilt:{value:0},uMask:{value:new T.Vector3()}};for(const k of['uHuman','uHumanA','uFarm','uFarmA','uDis','uDisA','uIce','uCloud','uBand','uBandLat','uBandW'])GU[k]={value:0};
  globe=add(makeGlobe(640),mat(G.GLOBE_V,G.GLOBE_F,GU,{transparent:false,depthWrite:true}),0);globe.visible=true;
  buildEls();resize();calibrate();shiftX=-.46;render(0,0);document.body.classList.add('ready');requestAnimationFrame(n=>{last=n;loop(n);});
  window.__demo={tune(nx,sc,msaa){if(nx!==GN){globe.geometry.dispose();globe.geometry=makeGlobe(nx);}scale=sc;lite=!msaa;resize();},camAt,usr,voice,els,S,cues,chs,TOTAL,seek,play,pause,errors:[],perf:()=>({ms:slow*1000,scale,gpu:(()=>{const g=R3.getContext(),x=g.getExtension('WEBGL_debug_renderer_info');return x?g.getParameter(x.UNMASKED_RENDERER_WEBGL):''})()}),bench(t,n=40){S.t=t;const g=R3.getContext(),p=new Uint8Array(4),a=performance.now();for(let i=0;i<n;i++){render(t+i*.02,.016);R3.setRenderTarget(null);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,p);}return +((performance.now()-a)/n).toFixed(1);},frame(t){S.started=true;document.body.classList.add('started','ready');S.playing=false;seek(t);shiftX=shiftTarget;for(let i=0;i<2;i++){render(t,0);}ui(t);}};
})().catch(e=>{$('#boot').textContent='読み込みに失敗しました：'+e.message;console.error(e);});
