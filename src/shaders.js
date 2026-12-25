// 地球儀(k=1)と平面地図(k→0)を連続的に行き来する投影。視点の経度からの相対経度で計算する。
export const COMMON = `
uniform float uK,uLon,uEx,uSea,uDist; uniform sampler2D tH;
const float PI=3.14159265;
vec3 P(float rl,float la,float a){ float A=uK*rl,B=uK*la,s=sin(A*.5),q=sin(B*.5); s*=s;q*=q;
  vec3 n=vec3(sin(A)*cos(B),sin(B),cos(A)*cos(B));
  return vec3(n.xy,-2.*(s+q-2.*s*q))/uK+n*a; }
vec2 uvOf(float lo,float la){ return vec2(lo/(2.*PI)+.5,.5-la/PI); }
float ground(float lo,float la){ return uEx*max(texture2D(tH,uvOf(lo,la)).r-uSea,0.)/6371000.; }
float groundB(float lo,float la){ return uEx*max(texture2D(tH,uvOf(lo,la)).g-uSea,0.)/6371000.; }
`;
export const GLOBE_V = COMMON + `
uniform float uSnap; varying float vRel,vLa,vD;
void main(){ float rl=position.x+uSnap-uLon, la=position.y, lo=position.x+uSnap; vRel=rl;vLa=la;
  vec4 m=viewMatrix*vec4(P(rl,la,ground(lo,la)),1.); vD=-m.z; gl_Position=projectionMatrix*m; }`;
export const GLOBE_F = COMMON + `
varying float vRel,vLa,vD;
uniform sampler2D tC,tF,tM; uniform vec3 uSun,uBg,uCam; uniform vec2 uTex;
uniform float uHuman,uHumanA,uFarm,uFarmA,uDis,uDisA,uIce,uCloud,uTime,uBand,uBandLat,uBandW,uTilt; uniform vec3 uMask;
vec4 cub(float v){ vec4 n=vec4(1.,2.,3.,4.)-v; vec4 s=n*n*n; float x=s.x,y=s.y-4.*s.x,z=s.z-4.*s.y+6.*s.x; return vec4(x,y,z,6.-x-y-z)/6.; }
vec2 bic(vec2 uv){ vec2 c=uv*uTex-.5,f=fract(c); c-=f; vec4 a=cub(f.x),b=cub(f.y);
  vec4 q=c.xxyy+vec2(-.5,1.5).xyxy; vec4 s=vec4(a.xz+a.yw,b.xz+b.yw); vec4 o=(q+vec4(a.yw,b.yw)/s)/uTex.xxyy;
  float sx=s.x/(s.x+s.y),sy=s.z/(s.z+s.w);
  return mix(mix(texture2D(tH,o.yw).rg,texture2D(tH,o.xw).rg,sx),mix(texture2D(tH,o.yz).rg,texture2D(tH,o.xz).rg,sx),sy); }
float h1(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
vec4 nd(vec3 x){ vec3 p=floor(x),w=fract(x); vec3 u=w*w*w*(w*(w*6.-15.)+10.),du=30.*w*w*(w*(w-2.)+1.);
  float a=h1(p),b=h1(p+vec3(1,0,0)),c=h1(p+vec3(0,1,0)),d=h1(p+vec3(1,1,0)),e=h1(p+vec3(0,0,1)),f=h1(p+vec3(1,0,1)),g=h1(p+vec3(0,1,1)),h=h1(p+vec3(1,1,1));
  float k0=a,k1=b-a,k2=c-a,k3=e-a,k4=a-b-c+d,k5=a-c-e+g,k6=a-b-e+f,k7=-a+b+c-d+e-f-g+h;
  return vec4(k0+k1*u.x+k2*u.y+k3*u.z+k4*u.x*u.y+k5*u.y*u.z+k6*u.z*u.x+k7*u.x*u.y*u.z-.5,
   du*vec3(k1+k4*u.y+k6*u.z+k7*u.y*u.z,k2+k5*u.z+k4*u.x+k7*u.z*u.x,k3+k6*u.x+k5*u.y+k7*u.x*u.y)); }
void main(){
  float lo=vRel+uLon, la=vLa, cl=max(cos(la),.05); vec2 uv=uvOf(lo,la);
  vec3 S=vec3(sin(lo)*cos(la),sin(la),cos(lo)*cos(la)), E=vec3(cos(lo),0.,-sin(lo)), N=cross(S,E);
  float px=max(length(dFdx(S)),length(dFdy(S)));
  vec2 HB=bic(uv); float H=HB.x; vec2 e=.75/uTex;
  float hx=(bic(uv+vec2(e.x,0.)).x-bic(uv-vec2(e.x,0.)).x)/(2.*e.x*2.*PI*cl);
  float hy=(bic(uv-vec2(0.,e.y)).x-bic(uv+vec2(0.,e.y)).x)/(2.*e.y*PI);
  float slope=length(vec2(hx,hy))/6371000.;
  // 元データより細かい起伏は手続き的に補う（険しい所ほど強く）
  float amp=70.+min(slope*34000.,1100.)+max(H,0.)*.09, fq=90., n0=0.; vec3 g3=vec3(0.);
  if(H>uSea-250.) for(int i=0;i<5;i++){ float w=1.-smoothstep(.18,.55,fq*px); if(w<=0.) break;
    vec4 n=nd(S*fq+float(i)*7.3); n0+=n.x*amp*w; g3+=n.yzw*fq*amp*w; amp*=.48; fq*=2.13; }
  float land0=smoothstep(-40.,120.,H-uSea);
  float h=H+n0*mix(.12,.55,land0); hx+=dot(g3,E)*.5*land0; hy+=dot(g3,N)*.5*land0;
  float z=h-uSea, fw=clamp(fwidth(z)*.7,.5,60.), land=smoothstep(-fw,fw,z);
  float ex=max(uEx,12.)*1.25/6371000.;
  vec3 nl=normalize(vec3(-hx*ex,-hy*ex,1.));
  float lit=max(dot(nl,normalize(vec3(-.55,.5,.62))),0.);
  float cav=clamp((H-HB.y)/900.,-.6,.6);
  vec4 C=texture2D(tC,uv); float al=abs(la)*57.2958; float vn=n0/500.;
  float ar=smoothstep(.22,.68,C.r+vn*.25), fo=clamp(C.g+vn*.3,0.,1.);
  vec3 c=mix(vec3(.47,.47,.25),vec3(.17,.29,.15),fo);
  c=mix(c,vec3(.80,.63,.41)+vec3(.07,-.02,-.06)*vn*1.3,ar);
  c=mix(c,vec3(.47,.47,.40),smoothstep(60.,70.,al+vn*3.));
  float zz=max(h,0.);
  c=mix(c,mix(vec3(.50,.42,.33),vec3(.62,.50,.38),ar),smoothstep(1300.,3600.,zz)*.8);
  float snow=5300.-smoothstep(12.,72.,al)*5000.; 
  c=mix(c,vec3(.93,.95,.97),smoothstep(-250.,350.,zz-snow+vn*500.));
  c=mix(c,vec3(.93,.95,.98),smoothstep(.45,.6,C.a));
  float shelf=land*(1.-smoothstep(-fw-4.,fw,h)); c=mix(c,vec3(.66,.60,.42),shelf*.85);
  c+=vec3(.9,.95,.8)*shelf*exp(-abs(h)/9.)*.12;
  float ice=smoothstep(.36,.5,C.b+vn*.12)*uIce*smoothstep(-160.,-90.,H); c=mix(c,vec3(.70,.80,.88)*(.92+vn*.5),ice);
  c*=.34+1.0*lit; c*=1.+cav*.75;
  c+=vec3(.08,.055,.02)*pow(lit,6.); c=min(c,vec3(.60)+(c-.60)*.42);
  // 海
  float dp=max(-z,0.); 
  vec3 sea=mix(vec3(.13,.37,.41),vec3(.035,.135,.205),smoothstep(0.,1.,sqrt(dp/3600.)));
  sea=mix(sea,vec3(.012,.055,.105),smoothstep(3200.,6500.,dp)); sea*=.72+.5*lit+cav*.25;
  sea+=vec3(.55,.75,.72)*(exp(-dp/22.)*.16);
  sea=mix(sea,vec3(.80,.88,.93),ice*.92);
  c=mix(sea,c,max(land,0.));
  // 地図に塗る情報
  vec4 F=texture2D(tF,uv); vec3 M=texture2D(tM,uv).rgb; float jn=0.; if(uHumanA+uFarmA+uDisA>.001&&land>0.) jn=nd(S*24.).x+nd(S*70.).x*.5;
  if(uHumanA>.001){ float d=uHuman-F.r+jn*1.6; float on=smoothstep(0.,1.6,d)*land*(1.-ice);
    vec3 cp=S*150.; float sp=step(.86,h1(floor(cp)))*smoothstep(.5,.08,length(fract(cp)-.5))*(1.-smoothstep(.15,.6,150.*px));
    c=mix(c,c*.72+vec3(.30,.22,.12),on*uHumanA*.62); c+=vec3(1.5,1.0,.5)*sp*on*uHumanA*(.75+.25*sin(uTime*2.+h1(floor(cp))*40.));
    c+=vec3(1.,.82,.5)*exp(-d*d*.9)*land*uHumanA*.42; }
  if(uFarmA>.001){ float d=uFarm-F.g+jn*.35; float on=smoothstep(0.,.22,d)*land*step(F.g,8.);
    float fur=.5+.5*sin((lo*cos(la)*.8+la)*900.); fur=mix(.5,fur,1.-smoothstep(.2,1.2,900.*px));
    c=mix(c,(vec3(.93,.70,.22)*(.40+.72*lit))*(1.+cav*.6)*(.9+.2*fur),on*uFarmA*.68);
    c+=vec3(1.3,.85,.25)*exp(-d*d*26.)*land*uFarmA*step(F.g,8.)*.34; }
  if(uDisA>.001){ float yr=1500.+uDis; float d=(uDis-F.b*10.)+jn*3.; float on=smoothstep(0.,3.,d)*land;
    float gr=dot(c,vec3(.3,.5,.2)); c=mix(c,vec3(.62,.10,.07)*(.35+gr*1.7),on*uDisA*.74);
    c+=vec3(1.2,.22,.12)*exp(-d*d/(2.5+max(uDis-30.,0.)*1.2))*land*uDisA*.34; }
  float pul=.82+.18*sin(uTime*1.7);
  c=mix(c,vec3(1.,.76,.28)*(.45+.75*lit),M.r*uMask.r*land*.72*pul); 
  c=mix(c,vec3(1.,.76,.28)*(.45+.75*lit),M.g*uMask.g*land*.66*pul);
  float hat=smoothstep(.35,.65,.5+.5*sin((lo*cos(la)+la)*170.)); c=mix(c,vec3(.86,.34,.22)*(.5+.6*lit),M.b*uMask.b*land*(.28+.34*hat));
  float bd=abs(la*57.2958-uBandLat)/uBandW; c=mix(c,c*1.02+vec3(.10,.07,.015),uBand*smoothstep(1.,.9,bd)); c+=vec3(1.,.78,.35)*uBand*exp(-pow((bd-1.)*34.,2.))*.6;
  c*=1.-uBand*.45*smoothstep(1.,1.25,bd);
  // 雲
  if(uCloud>.01&&uDist>.7){ vec3 q=S*3.2+vec3(uTime*.006,0.,uTime*.004); vec4 a=nd(q); float f=a.x+nd(q*2.1+a.yzw*.35).x*.55+nd(q*4.7+a.yzw*.5).x*.32+nd(q*10.3).x*.17+nd(q*23.).x*.09;
    float cd=smoothstep(.12,.62,f)*uCloud*smoothstep(.7,1.9,uDist); c=mix(c,vec3(.86,.90,.94),cd*.75); }
  // 地球全体の陰影・大気
  vec3 nn=vec3(sin(uK*vRel)*cos(uK*la),sin(uK*la),cos(uK*vRel)*cos(uK*la));
  vec3 wp=P(vRel,la,0.); vec3 V=normalize(uCam-wp); float ndv=max(dot(nn,V),0.);
  float day=mix(1.,smoothstep(-.25,.75,dot(nn,uSun)),smoothstep(.4,1.,uK)*smoothstep(.9,2.4,uDist)); c*=.22+.88*day;
  float rim=pow(max(1.-ndv,0.),3.2)*smoothstep(.3,1.,uK); c=mix(c,vec3(.36,.60,.78)*(.25+.85*day),rim*.62);
  float fog=smoothstep(1.25,4.2,vD/uDist)*uTilt; c=mix(c,vec3(.33,.45,.52),fog*.62);
  float ed=(1.-smoothstep(.3,.8,uK))*smoothstep(2.75,3.12,abs(vRel)); ed=max(ed,(1.-smoothstep(.86,.999,uK))*smoothstep(1.22,1.5,abs(la))); c=mix(c,uBg,ed);
  gl_FragColor=vec4(c,1.);
}`;
export const ARROW_V = COMMON + `
attribute vec4 aP; attribute vec2 aT; attribute float aS; uniform float uW,uOff,uLift; varying float vS,vU;
void main(){ float la=aP.y,cl=max(cos(la),.15); vec2 d=normalize(vec2(aT.x*cl,aT.y)+1e-7); vec2 p=vec2(-d.y,d.x)*aP.w*uW;
  float lo=aP.x+p.x/cl; la+=p.y; vS=aS; vU=aP.w;
  gl_Position=projectionMatrix*viewMatrix*vec4(P(lo+uOff,la,groundB(lo,la)*1.12+.0035+aP.z*uLift),1.); }`;
export const ARROW_F = `
varying float vS,vU; uniform vec3 uCol; uniform float uProg,uLen,uW,uA,uTime,uBoth,uShadow,uGhost;
void main(){ float hd=uW*3.1, x=vS*uLen, lo=0., hi=uProg*uLen; if(uBoth>.5){ lo=(.5-uProg*.5)*uLen; hi=(.5+uProg*.5)*uLen; }
  float d=hi-x; if(uBoth>.5) d=min(d,x-lo); if(d<0.||uProg<=0.) discard;
  float au=abs(vU), lim=d<hd? d/hd : .40; float w=fwidth(vU)*1.2+uShadow*.35;
  float m=1.-smoothstep(lim-w,lim+w*.2,au); if(uBoth<.5) m*=mix(.0,1.,smoothstep(0.,min(uLen*.28,hd*3.),x));
  if(uGhost>.5) m*=mix(.25,1.,smoothstep(.4,.5,abs(fract(x/uW*.35-uTime*.4)-.5)*2.));
  if(uShadow>.5){ gl_FragColor=vec4(0.,0.02,0.04,m*uA*.42); return; }
  float fl=smoothstep(.55,1.,fract(x/uW*.16-uTime*.55+au*.35))*(1.-step(d,hd)*.6);
  float edge=smoothstep(.55,1.,au/max(lim,.02)); vec3 c=uCol*(.86+vU*.22)+uCol*fl*.35-edge*uCol*.28;
  gl_FragColor=vec4(c,m*uA*(uGhost>.5?.6:.96)); }`;
export const DISC_V = COMMON + `
uniform vec2 uC; uniform float uR,uOff; varying vec2 vQ;
void main(){ vQ=position.xy*2.; float la=uC.y+vQ.y*uR, lo=uC.x+vQ.x*uR/max(cos(uC.y),.2);
  gl_Position=projectionMatrix*viewMatrix*vec4(P(lo+uOff,la,groundB(lo,la)+.003),1.); }`;
export const DISC_F = `
varying vec2 vQ; uniform vec3 uCol; uniform float uA,uTime,uAge;
void main(){ float r=length(vQ); if(r>1.) discard; float a=0.; for(int i=0;i<3;i++){ float p=fract(uTime*.28+float(i)/3.); a+=exp(-pow((r-p)*22.,2.))*(1.-p)*.75; }
  float w=fwidth(r); a+=(1.-smoothstep(.09,.09+w*1.5,r)); a+=exp(-r*r*14.)*.30; a+=exp(-pow((r-clamp(uAge*.9,0.,1.5))*16.,2.))*.8*step(uAge,1.2);
  gl_FragColor=vec4(uCol*1.15,clamp(a,0.,1.)*uA); }`;
export const BAR_V = COMMON + `
uniform vec2 uC; uniform float uHt,uR,uOff; varying vec3 vN; varying float vY;
void main(){ float rl=uC.x+uOff,la=uC.y,A=uK*rl,B=uK*la; vec3 n=vec3(sin(A)*cos(B),sin(B),cos(A)*cos(B)),e=vec3(cos(A),0.,-sin(A)),t=cross(n,e);
  vY=position.y; vN=normal; vec3 w=P(rl,la,groundB(uC.x,la)+(position.y)*uHt)+e*position.x*uR+t*position.z*uR; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
export const BAR_F = `
varying vec3 vN; varying float vY; uniform vec3 uCol; uniform float uA;
void main(){ float l=.55+.45*dot(normalize(vN),normalize(vec3(-.6,.6,.45))); vec3 c=uCol*(.35+l*.75)*mix(.72,1.12,vY); gl_FragColor=vec4(c,uA*.96); }`;
export const ARMY_V = COMMON + `
attribute vec4 aO; uniform float uOff,uProg,uSurge,uPx; varying float vK,vA;
void main(){ vK=aO.w; float r=aO.z; vec2 o=aO.xy; 
  if(vK<.5){ vec2 a=o-vec2(.008,.0); float d=length(a); o+=normalize(a)*uSurge*.022*exp(-d*38.)*(.4+r); }
  else o=mix(o,(o+vec2(.012,0.))*.75+vec2(.010,0.),uSurge);
  float la=-.12497+o.y, lo=-1.37009+o.x; 
  vA=vK>.5?1.:smoothstep(0.,.25,uProg*1.25-r);
  vec4 m=viewMatrix*vec4(P(lo+uOff,la,ground(lo,la)+.0008),1.); gl_Position=projectionMatrix*m; gl_PointSize=uPx*(vK>.5?.00125:.00046)/-m.z; }`;
export const ARMY_F = `
varying float vK,vA; uniform float uA; void main(){ float r=length(gl_PointCoord-.5); if(r>.5) discard; gl_FragColor=vec4(vK>.5?vec3(.80,.95,1.15):vec3(.96,.50,.20),vA*uA*(vK>.5?1.:.30)); }`;
export const QUAD_V = `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`;
export const BRIGHT_F = `varying vec2 v; uniform sampler2D t; void main(){ vec3 c=min(texture2D(t,v).rgb,vec3(3.)); float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.78,1.25,l),1.); }`;
export const BLUR_F = `varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,v).rgb*.227; c+=(texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316; c+=(texture2D(t,v+d*3.23).rgb+texture2D(t,v-d*3.23).rgb)*.0703; gl_FragColor=vec4(c,1.); }`;
export const COMP_F = `varying vec2 v; uniform sampler2D t,b; uniform float uTime,uDim,uFx; uniform vec2 uPx;
float lu(vec3 c){ return dot(min(c,vec3(1.)),vec3(.3,.59,.11)); }
vec3 fxaa(){ vec3 m=texture2D(t,v).rgb; if(uFx<.5) return m; float a=lu(texture2D(t,v+vec2(-1.,-1.)*uPx).rgb),b1=lu(texture2D(t,v+vec2(1.,-1.)*uPx).rgb),c=lu(texture2D(t,v+vec2(-1.,1.)*uPx).rgb),d=lu(texture2D(t,v+uPx).rgb),e=lu(m);
  float lo=min(e,min(min(a,b1),min(c,d))),hi=max(e,max(max(a,b1),max(c,d))); if(hi-lo<max(.04,hi*.12)) return m;
  vec2 r=vec2(-((a+b1)-(c+d)),(a+c)-(b1+d)); float q=1./(min(abs(r.x),abs(r.y))+max((a+b1+c+d)*.03125,.0078)); r=clamp(r*q,-8.,8.)*uPx;
  vec3 A=.5*(texture2D(t,v-r/6.).rgb+texture2D(t,v+r/6.).rgb),B=A*.5+.25*(texture2D(t,v-r*.5).rgb+texture2D(t,v+r*.5).rgb); float l=lu(B); return l<lo||l>hi?A:B; }
void main(){ vec3 c=fxaa()+texture2D(b,v).rgb*.7; c=mix(c,c*c*(3.-2.*min(c,vec3(1.))),.32);
  vec2 q=v-.5; c*=1.-dot(q,q)*.62; c*=1.-smoothstep(.34,.0,v.y)*.42; c*=uDim; c+=(fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.022; gl_FragColor=vec4(c,1.); }`;
export const SKY_V = `uniform vec2 uInv,uShift; uniform mat4 uRot; varying vec3 vR; void main(){ vR=(uRot*vec4((position.xy+uShift)*uInv,-1.,0.)).xyz; gl_Position=vec4(position.xy,.9999,1.); }`;
export const SKY_F = `varying vec3 vR; uniform vec3 uCam,uBg,uSun; uniform float uK,uLon; 
float h(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
void main(){ vec3 r=normalize(vR); vec3 c=uBg; float g=smoothstep(.5,1.,uK);
  float cs=cos(uLon),sn=sin(uLon); vec3 q=vec3(cs*r.x+sn*r.z,r.y,-sn*r.x+cs*r.z)*95.; vec3 id=floor(q); float s=h(id); float st=smoothstep(.45,.0,length(fract(q)-.5))*step(.985,s); c+=vec3(.8,.88,1.)*st*fract(s*977.)*.8*g;
  vec3 o=uCam-vec3(0.,0.,-1.); float b=dot(o,r); float dd=length(o-b*r); vec3 near=normalize(o-b*r); float day=smoothstep(-.7,.8,dot(near,uSun));
  c+=vec3(.25,.52,.75)*exp(-max(dd-1.,0.)*17.)*g*step(b,0.)*(.12+.8*day)*.9; gl_FragColor=vec4(c,1.); }`;
