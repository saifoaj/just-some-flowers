import{$,D,E,H,I as i,J as a,P as o,R as s,T as c,ct as l,f as u,i as d,j as f,k as p,l as g,lt as h,m,o as _,ot as w,p as y,rt as b,s as T,t as S,u as C,v,x,z}from"./main-Df0aK62R.js";var e=`
uniform float uWave; uniform vec4 uPull; // x, z, strength, reach
vec2 swayAt(vec2 b, float h, float t){ vec2 s=vec2(sin(t*.9+b.x*2.1+b.y*1.3)+.5*sin(t*2.1+b.x*7.),cos(t*.75+b.y*2.3+b.x)+.5*cos(t*1.8+b.y*6.))*.028*h;
  vec2 d=uPull.xy-b; float l=length(d)+1e-4; return s+d/l*uPull.z*h*exp(-l*l/(uPull.w*uPull.w))*smoothstep(0.,.25,l); }
float grown(vec2 life){ return life.y>0.?clamp((uWave-life.x)/life.y,0.,1.):1.; }
float risen(float k){ return 1.-pow(1.-min(k*1.6,1.),3.); }
`,O=`
attribute vec4 aClosed;  // spine lean at base, middle, tip (radians from vertical), tip curl
attribute vec4 aOpen;
attribute vec4 aShape;   // length, half width, cup radius, seed
attribute vec4 aPlace;   // azimuth, start radius, start height, opening delay
attribute vec4 aExtra;   // flatness closed, flatness open, edge roll, ruffle
attribute vec4 aQuat;    // which way this blossom faces
attribute vec4 aOff;     // where it sits on the plant, and its size
attribute vec4 aLife;    // when it grows, how long that takes (0 = already there), stem length
#ifdef FLY
attribute vec4 aGoal;    // where this blossom flies to, and its own wobble
#endif
#ifndef STEPS
#define STEPS 18
#endif
uniform float uOpen, uTime, uGrow, uSpiral, uCrease, uFlutter;
uniform vec4 uProfile;   // widest point, roundness, base width, serration
${S}${e}
float petalOpen(){ float d=aPlace.w, k=uOpen;
#ifdef FLY
  k*=1.-smoothstep(.62,.95,grown(aLife.xy));
#else
  if(aLife.y>0.) k*=smoothstep(.36,1.,grown(aLife.xy));
#endif
  return smoothstep(0.,1.,clamp((k-d)/(1.-d*.6),0.,1.2)); }
float gO, gLen; vec4 gK; // what every point of one petal shares, worked out once per vertex
float profile(float v){
  float a=log(.5)/log(uProfile.x);
  float w=pow(max(sin(3.14159265*pow(clamp(v,0.,1.),a)),0.),uProfile.y*mix(1.55,1.,gO));
  w=max(w, uProfile.z*(1.-smoothstep(0.,.35,v)));
  if(uProfile.w>0.) w*=1.-uProfile.w*(1.-fract(v*13.))*smoothstep(.05,.2,v);
  return w;
}
float leanAt(float t, vec4 k){ float s=1.-t; return s*s*k.x+2.*t*s*k.y+t*t*k.z+k.w*pow(smoothstep(.62,1.,t),1.6); }
void petalBegin(){ gO=petalOpen(); gK=mix(aClosed,aOpen,gO); gK.z+=sin(uTime*1.3+aShape.w*40.)*.018*uFlutter; gLen=aShape.x*uGrow; }
vec2 stepAlong(vec2 p, float from, float d){ float f=leanAt(from+d*.5,gK); return p+vec2(sin(f),cos(f))*d*gLen; }
vec2 spine(float v){ vec2 p=vec2(aPlace.y,aPlace.z); float dt=v/float(STEPS); for(int i=0;i<STEPS;i++) p=stepAlong(p,float(i)*dt,dt); return p; }
// a point across the petal at height v, given where the spine is there
vec3 across(float u, float v, vec2 p){
  float o=gO, seed=aShape.w, ph=leanAt(v,gK);
  vec2 n=vec2(cos(ph),-sin(ph));
  float w=aShape.y*uGrow*profile(v);
  float wob=(vnoise(vec2(v*3.+seed*31.,sign(u)*3.+seed*7.))-.5)*.16*smoothstep(.15,.6,v);
  float uu=u*(1.+wob);
  float hug=max(p.x,.015)/max(cos(ph),.22);
  float curv=mix(1./hug,1./aShape.z,mix(aExtra.x,aExtra.y,o));
  float th=clamp(uu*w*curv,-2.75,2.75);
  float lat=sin(th)/curv, off=-(1.-cos(th))/curv;
  float e=abs(u);
  off+=aExtra.z*o*pow(e,3.2)*smoothstep(.22,.95,v)*w;
  off+=aExtra.w*(.35+.65*o)*pow(e,1.7)*smoothstep(.2,1.,v)*sin(u*6.5+seed*37.+v*7.)*w;
  off+=aExtra.w*.55*smoothstep(.7,1.,v)*sin(u*4.+seed*61.)*w*(1.-e*e);
  off-=uCrease*exp(-u*u*46.)*w*smoothstep(0.,.25,v)*(1.-.5*v);
  off+=uSpiral*u*(1.-.6*o);
  float rad=p.x+n.x*off, y=p.y+n.y*off;
  float a=aPlace.x; return vec3(cos(a),0.,sin(a))*rad+vec3(-sin(a),0.,cos(a))*lat+vec3(0.,y,0.);
}
vec3 facingOut(vec3 q){ return q+2.*cross(aQuat.xyz,cross(aQuat.xyz,q)+aQuat.w*q); }
vec4 petalSpot(){
  vec3 at=aOff.xyz; float size=aOff.w;
#ifdef FLY
  float fk=grown(aLife.xy);
  if(fk>0.){ float s=fk*fk*(3.-2.*fk); vec3 path=mix(at,aGoal.xyz,s); path.y+=sin(3.14159*pow(fk,.8))*(.16+.22*fract(aGoal.w*7.)); float off=sin(3.14159*fk)*.09; path.x+=off*sin(fk*7.+aGoal.w*40.); path.z+=off*cos(fk*6.+aGoal.w*23.); at=path; size*=1.+.35*sin(3.14159*fk); if(fk>=1.) size=0.; }
#else
  if(aLife.y>0.){ float gk=grown(aLife.xy), up=risen(gk); at.y-=aLife.z*(1.-up); size*=mix(.30,1.,smoothstep(0.,.7,gk))*step(.0005,gk); at.xz+=swayAt(aOff.xz,aLife.z*up,uTime); }
#endif
  return vec4(at,size);
}
vec3 petalAt(float u, float v){ petalBegin(); vec4 spot=petalSpot(); return spot.xyz+facingOut(across(u,v,spine(v)))*spot.w; }
void petalFrame(float u,float v,out vec3 P,out vec3 T,out vec3 B,out vec3 N){
  petalBegin(); vec4 spot=petalSpot(); vec2 p=spine(v); vec3 here=across(u,v,p);
  P=spot.xyz+facingOut(here)*spot.w;
  // the surface's slope both ways, from two neighbours a hair away
  float e=.012, v0=clamp(v,e,.975), u0=min(u,1.-e); bool same=v0==v&&u0==u;
  vec2 p0=v0==v?p:stepAlong(p,v,v0-v); vec3 a=same?here:across(u0,v0,p0);
  T=facingOut(across(u0,v0+e,stepAlong(p0,v0,e))-a)*spot.w/e;
  B=facingOut(across(u0+e,v0,p0)-a)*spot.w/e;
  N=cross(T,B); float nl=length(N); N=nl>1e-12?N/nl:vec3(0.,1.,0.);
}
`;function k(e,t=28,n=40){for(let t of e)t.quat??=[0,0,0,1],t.off??=[0,0,0,1],t.tint??=[1,1,1,0],t.life??=[0,0,0,0];let{uv:r,idx:i}=function(e,t){let n=[],r=[];for(let r=0;r<=t;r++)for(let i=0;i<=e;i++){let a=i/e*2-1;n.push(Math.sign(a)*Math.abs(a)**.85,(r/t)**.92)}let i=e+1;for(let n=0;n<t;n++)for(let t=0;t<e;t++){let e=n*i+t,a=e+1,o=e+i,s=o+1;r.push(e,o,a,a,o,s)}return{uv:new Float32Array(n),idx:r}}(t,n),a=new E;return a.setAttribute(`position`,new _(new Float32Array(r.length/2*3),3)),a.setAttribute(`normal`,new _(new Float32Array(r.length/2*3).fill(.577),3)),a.setAttribute(`aUV`,new _(r,2)),a.setIndex(i),A(a,e),a.setAttribute(`aTint`,new c(new Float32Array(e.flatMap(e=>e.tint)),4)),a.instanceCount=e.length,a}function A(e,t){let n={aClosed:`closed`,aOpen:`open`,aShape:`shape`,aPlace:`place`,aExtra:`extra`,aQuat:`quat`,aOff:`off`,aLife:`life`};t[0].goal&&(n.aGoal=`goal`);for(let[r,i]of Object.entries(n))e.setAttribute(r,new c(new Float32Array(t.flatMap(e=>e[i])),4))}function j(e={}){return{uOpen:{value:1},uTime:{value:0},uGrow:{value:1},uWave:{value:0},uPull:{value:new h(0,0,0,1)},uSpiral:{value:e.spiral??0},uCrease:{value:e.crease??0},uFlutter:{value:e.flutter??1},uProfile:{value:new h(...e.profile??[.5,.7,.2,0])},uC0:{value:new u(e.c0)},uC1:{value:new u(e.c1)},uC2:{value:new u(e.c2)},uC3:{value:new u(e.c3)},uGlow:{value:e.glow??1},uVein:{value:e.vein??1},uLit:{value:1},uAO:{value:e.ao??.2},uAOr:{value:e.aoReach??.62}}}var M={tulip:`
    vec3 petalColor(vec2 p, float seed, float outer, out float thin){
      float a=abs(p.x);
      float long1=fbm(vec2(p.x*9.+seed*50., p.y*1.3+seed*9.));
      float long2=vnoise(vec2(p.x*34.+seed*20., p.y*2.2));
      float fine=vnoise(vec2(p.x*120., p.y*5.+seed*11.));
      float flame=smoothstep(.95,.1,a+(long1-.5)*.9+p.y*.18)*smoothstep(.02,.3,p.y);
      vec3 c=mix(uC2,uC1,clamp(.30+.62*flame+.16*(long2-.5),0.,1.));
      c=mix(c,uC3,flame*smoothstep(.8,.1,a+.2*(long2-.5))*.34*(.5+.5*outer));
      float base=smoothstep(.34,.02,p.y+(long1-.5)*.16+a*.05);
      c=mix(c,uC0,base);
      c*=.95+.09*fine;
      c=mix(c,uC2*1.08,smoothstep(.86,1.,a)*smoothstep(.2,.6,p.y)*.55);
      thin=mix(.35,1.,smoothstep(0.,.5,p.y))*(.75+.25*a)*(.85+.3*long2);
      return c;
    }
    float petalHeight(vec2 p,float seed){ return .0048*vnoise(vec2(p.x*46.+seed*30.,p.y*3.))+.0022*vnoise(vec2(p.x*130.,p.y*6.))+.030*fbm(p*vec2(3.,2.4)+seed*20.); }`,rose:`
    vec3 petalColor(vec2 p, float seed, float outer, out float thin){
      float a=abs(p.x);
      float mott=fbm(p*vec2(5.,4.)+seed*40.);
      float vein=1.-abs(2.*vnoise(vec2(p.x*(16.-6.*p.y)+seed*13.,p.y*2.6+a*2.))-1.);
      vein=pow(vein,6.);
      vec3 c=mix(uC1,uC2,clamp(smoothstep(.45,1.,p.y)*.55+smoothstep(.6,1.,a)*.25+(mott-.5)*.6,0.,1.));
      c=mix(c,uC3,smoothstep(.55,.0,p.y)*.7);
      c=mix(c,uC0,smoothstep(.13,.0,p.y));
      c=mix(c,c*1.25+.02,outer*.45);
      c*=1.-.07*vein;
      c=mix(c,uC2*1.15,smoothstep(.90,1.,max(a*.97,p.y))*.45); c*=.90+.18*vnoise(p*vec2(190.,210.));
      thin=mix(.15,1.,smoothstep(.15,.95,p.y))*(1.-.18*vein);
      return c;
    }
    float petalHeight(vec2 p,float seed){ float a=abs(p.x); float v=1.-abs(2.*vnoise(vec2(p.x*(16.-6.*p.y)+seed*13.,p.y*2.6+a*2.))-1.); return -.0022*pow(v,4.)+.035*fbm(p*vec2(2.6,2.2)+seed*20.)+.0011*vnoise(p*vec2(150.,170.)); }`,leaf:`
    vec3 petalColor(vec2 p, float seed, float outer, out float thin){
      float a=abs(p.x);
      float par=vnoise(vec2(p.x*44.+seed*9.,p.y*1.5));
      float mott=fbm(p*vec2(3.,9.)+seed*30.);
      vec3 c=mix(uC1,uC2,clamp(par*.45+mott*.7-.25,0.,1.));
      c=mix(c,uC0,exp(-p.x*p.x*500.)*.5);
      c=mix(c,uC3,smoothstep(.9,1.,a)*.35);
      thin=.55+.35*par; return c;
    }
    float petalHeight(vec2 p,float seed){ return .012*vnoise(vec2(p.x*44.+seed*9.,p.y*2.))+.03*exp(-p.x*p.x*260.); }`,lily:`
    vec3 petalColor(vec2 p, float seed, float outer, out float thin){
      float a=abs(p.x), fine=vnoise(vec2(p.x*40.+seed*20.,p.y*3.));
      float band=smoothstep(.95,.05,a+.25*(fine-.5))*smoothstep(1.,.45,p.y)*smoothstep(-.05,.25,p.y);
      vec3 c=mix(uC2,uC1,band*.95); c=mix(c,uC0,smoothstep(.20,.0,p.y+a*.05));
      vec2 q=vec2(p.x*7.+seed*13.,p.y*19.); vec2 id=floor(q),f=fract(q)-.5; vec2 o=vec2(h21(id)-.5,h21(id+5.)-.5)*.5; float dot1=smoothstep(.24,.14,length((f-o)*vec2(1.,1.25)));
      c=mix(c,uC3,dot1*step(.42,h21(id+9.))*smoothstep(.70,.42,p.y)*smoothstep(.08,.2,p.y)*smoothstep(.85,.5,a)*(1.-outer));
      c=mix(c,vec3(.55,.68,.30),outer*exp(-p.x*p.x*90.)*.35); thin=.5+.4*a; return c; }
    float petalHeight(vec2 p,float seed){ return .010*vnoise(vec2(p.x*40.+seed*20.,p.y*3.))-.05*exp(-p.x*p.x*120.)+.02*fbm(p*vec2(4.,5.)+seed*9.); }`,orchid:`
    vec3 petalColor(vec2 p, float seed, float outer, out float thin){
      float a=abs(p.x); float v=1.-abs(2.*vnoise(vec2(p.x*(9.-3.*p.y)+seed*13.,p.y*1.6))-1.); v=pow(v,5.);
      vec3 c=mix(uC1,uC2,smoothstep(.0,.75,p.y+a*.2)); c=mix(c,uC3,v*.42*smoothstep(1.05,.3,p.y)); c=mix(c,uC0,smoothstep(.12,.0,p.y)); thin=.55+.35*p.y; return c; }
    float petalHeight(vec2 p,float seed){ float v=1.-abs(2.*vnoise(vec2(p.x*(9.-3.*p.y)+seed*13.,p.y*1.6))-1.); return -.006*pow(v,4.)+.02*fbm(p*3.+seed*7.); }`,small:`
    vec3 petalColor(vec2 p, float seed, float outer, out float thin){ vec3 c=mix(uC1,uC2,smoothstep(.1,.9,p.y)); c*=.86+.26*vnoise(vec2(p.x*7.+seed*30.,p.y*3.)); c=mix(c,uC0,smoothstep(.22,.0,p.y)*.7); thin=.75; return c; }
    float petalHeight(vec2 p,float seed){ return .02*vnoise(vec2(p.x*8.+seed*30.,p.y*3.))-.03*exp(-p.x*p.x*60.); }`,ray:`
    vec3 petalColor(vec2 p, float seed, float outer, out float thin){ float s=vnoise(vec2(p.x*13.+seed*20.,p.y*1.4)); vec3 c=mix(uC1,uC2,clamp(p.y*.9+(s-.5)*.5,0.,1.)); c=mix(c,uC3,smoothstep(.34,.0,p.y+(s-.5)*.2)*.75); c*=.9+.16*vnoise(vec2(p.x*50.,p.y*4.)); thin=.55+.4*s; return c; }
    float petalHeight(vec2 p,float seed){ return .03*vnoise(vec2(p.x*13.+seed*20.,p.y*2.))+.006*vnoise(vec2(p.x*60.,p.y*5.)); }`,roseLeaf:`
    float sideVein(vec2 p){ float k=fract((p.y-abs(p.x)*.24)*9.); return exp(-pow((k-.5)*9.,2.)); }
    vec3 petalColor(vec2 p, float seed, float outer, out float thin){
      float mott=fbm(p*vec2(9.,14.)+seed*30.); float sv=sideVein(p);
      vec3 c=mix(uC1,uC2,mott); c=mix(c,uC0,max(sv*.35,exp(-p.x*p.x*600.)*.7));
      c=mix(c,uC3,smoothstep(.8,1.,abs(p.x))*.4); thin=.6+.3*mott-.3*sv; return c;
    }
    float petalHeight(vec2 p,float seed){ return -.03*sideVein(p)-.03*exp(-p.x*p.x*300.)+.012*fbm(p*vec2(20.,30.)); }`},N=`
attribute vec2 aUV; attribute vec4 aTint; varying vec4 vTint; varying vec2 vPUV; varying float vSeed; varying vec3 vPT, vPB; varying float vDeep;
${O}`;function P(e,t,n={},r=18,i=!1){let a=new z({side:2,roughness:.55,...n});return a.defines={...a.defines,STEPS:r,...i?{FLY:1}:{}},a.onBeforeCompile=n=>{Object.assign(n.uniforms,t),n.vertexShader=n.vertexShader.replace(`#include <common>`,`#include <common>
${N}`).replace(`#include <beginnormal_vertex>`,`
        vec3 pP,pT,pB,pN; petalFrame(aUV.x,aUV.y,pP,pT,pB,pN);
        vPUV=aUV; vTint=aTint; vSeed=aShape.w; vPT=normalMatrix*pT; vPB=normalMatrix*pB; vDeep=aPlace.w;
        vec3 objectNormal=pN;`).replace(`#include <begin_vertex>`,`vec3 transformed=pP;`);let r=d.lights_physical_pars_fragment.replace(/#define RE_Direct\s+RE_Direct_Physical/,`
        void RE_Direct_Petal(const in IncidentLight dl,const in vec3 gp,const in vec3 gn,const in vec3 gv,const in vec3 gc,const in PhysicalMaterial mat,inout ReflectedLight rl){
          RE_Direct_Physical(dl,gp,gn,gv,gc,mat,rl);
          float back=saturate(dot(-gn,dl.direction)*.85+.15);
          float through=pow(saturate(dot(gv,-dl.direction)),4.);
          rl.directDiffuse+=dl.color*gTrans*(back*1.05+through*back*1.5)*RECIPROCAL_PI;
        }
        #define RE_Direct RE_Direct_Petal`);n.fragmentShader=n.fragmentShader.replace(`#include <common>`,`#include <common>
        varying vec2 vPUV; varying vec4 vTint; varying float vSeed; varying vec3 vPT, vPB; varying float vDeep; uniform float uLit;
        uniform vec3 uC0,uC1,uC2,uC3; uniform float uGlow,uVein,uAO,uAOr;
        vec3 gTrans=vec3(0.); float gThin=1.;
        ${S}${M[e]}`).replace(`#include <lights_physical_pars_fragment>`,r).replace(`#include <color_fragment>`,`
        float outerFace=gl_FrontFacing?1.:0.;
        diffuseColor.rgb=petalColor(vPUV,vSeed,outerFace,gThin); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vTint.rgb,vTint.a)*uLit;
        { vec3 c=diffuseColor.rgb; float l=max(max(c.r,c.g),c.b)+1e-4; gTrans=c*pow(c/l,vec3(1.15))*1.7*gThin*uGlow; }`).replace(`#include <normal_fragment_maps>`,`
        { float e=.0035; float h0=petalHeight(vPUV,vSeed);
          float hu=(petalHeight(vPUV+vec2(e,0.),vSeed)-h0)/e, hv=(petalHeight(vPUV+vec2(0.,e),vSeed)-h0)/e;
          vec3 g=hu*vPB/max(dot(vPB,vPB),1e-4)+hv*vPT/max(dot(vPT,vPT),1e-4);
          g*=min(1.,1.1/max(length(g),1e-4)); vec3 nn=normal-faceDirection*g*uVein; float nl=length(nn);
          normal=nl>1e-3?nn/nl:vec3(0.,0.,1.); }`).replace(`#include <opaque_fragment>`,`outgoingLight=min(max(outgoingLight,vec3(0.)),vec3(24.));
#include <opaque_fragment>`).replace(`#include <aomap_fragment>`,`
        { float ao=mix(uAO,1.,smoothstep(uAOr-.62,uAOr,vPUV.y-.10*vPUV.x*vPUV.x)); ao=mix(ao,1.,outerFace*.3);
          reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao*ao; reflectedLight.directDiffuse*=mix(ao,1.,.30); reflectedLight.directSpecular*=ao; }`)},a.customProgramCacheKey=()=>`petal-`+e,a}function F(e,t,n,r,a,o,c=18){let l=!!t[0].goal,u=new i(k(t,a,o),P(e,n,r,c,l));return u.customDepthMaterial=function(e,t,n){let r=new s({side:2});return r.defines={...r.defines,STEPS:t,...n?{FLY:1}:{}},r.onBeforeCompile=t=>{Object.assign(t.uniforms,e),t.vertexShader=t.vertexShader.replace(`#include <common>`,`#include <common>
attribute vec2 aUV;
${O}`).replace(`#include <begin_vertex>`,`vec3 transformed=petalAt(aUV.x,aUV.y);`)},r.customProgramCacheKey=()=>`petal-depth`,r}(n,c,l),u.frustumCulled=!1,u.castShadow=u.receiveShadow=!0,u}function I(e,t,n,r,a,o=.016){let s=new E,u=new b(1,18,12);s.index=u.index,s.setAttribute(`position`,u.attributes.position),s.setAttribute(`normal`,u.attributes.normal);let d=[],f=[];for(let t=0;t<n;t++)d.push(e[Math.floor(r()*e.length)]),f.push((r()*2-1)*.82,.32+r()*.6,o*(.35+r()**3*1.5),r()<.72?1:-1);A(s,d),s.setAttribute(`aSpot`,new c(new Float32Array(f),4)),s.instanceCount=n;let p=new $({transparent:!0,depthWrite:!1,uniforms:{tint:{value:a},lampW:{value:new l(.63,.4,.63).normalize()},moonW:{value:new l(-.45,.62,-.64).normalize()}},vertexShader:`attribute vec4 aSpot; varying vec3 vN,vV; varying float vR; ${O}
      void main(){ vec3 P,T,B,N; petalFrame(aSpot.x,aSpot.y,P,T,B,N); N*=aSpot.w; T=normalize(T); B=normalize(cross(N,T));
        vec3 q=vec3(position.x,position.y*.6,position.z*1.15); vec3 wp=P+(B*q.x+N*(q.y+.18)+T*q.z)*aSpot.z;
        vN=normalize(normalMatrix*(B*normal.x+N*normal.y*1.5+T*normal.z)); vec4 mv=modelViewMatrix*vec4(wp,1.); vV=-mv.xyz; vR=aSpot.z; gl_Position=projectionMatrix*mv; }`,fragmentShader:`uniform vec3 tint,lampW,moonW; varying vec3 vN,vV; varying float vR;
      void main(){ vec3 n=normalize(vN), v=normalize(vV); float nv=max(dot(n,v),0.);
        vec3 L=normalize((viewMatrix*vec4(lampW,0.)).xyz), M=normalize((viewMatrix*vec4(moonW,0.)).xyz);
        float side=dot(n.xy,normalize(L.xy+M.xy*.6)); float focusL=smoothstep(-.05,.9,-side);
        vec3 c=tint*mix(.34,1.25,focusL); float rim=pow(1.-nv,2.2);
        float s1=pow(max(dot(n,normalize(L+v)),0.),900.), s2=pow(max(dot(n,normalize(M+v)),0.),160.);
        c+=vec3(1.,.86,.68)*s1*16.+vec3(.62,.76,1.)*(s2*3.+rim*.10);
        float a=clamp(.30+.42*smoothstep(.2,.95,abs(side))+rim*.25+s1+s2,0.,1.); gl_FragColor=vec4(c,a); }`});Object.assign(p.uniforms,t);let g=new i(s,p);return g.frustumCulled=!1,g}function L(e){let t=e>>>0;return()=>{t=t+0x6d2b79f5|0;let e=Math.imul(t^t>>>15,1|t);return(((e=e+Math.imul(e^e>>>7,61|e)^e)^e>>>14)>>>0)/4294967296}}var R=(e,t,n)=>e+(t-e)*n,Z={pink:{c0:`#efe7bd`,c1:`#d9527f`,c2:`#f3bccb`,c3:`#b02a5c`},lilac:{c0:`#eee9d2`,c1:`#9a74b8`,c2:`#d6c3e2`,c3:`#6a4590`},cream:{c0:`#e6e6a4`,c1:`#f3e3c8`,c2:`#fff6e6`,c3:`#e8bfa0`},blue:{c0:`#ece9d8`,c1:`#7f83b8`,c2:`#c0c6e2`,c3:`#555a96`},magenta:{c0:`#f4e2a8`,c1:`#c81e8a`,c2:`#f08cc6`,c3:`#7d0b5a`}};function B(e,t,n,r){let a=new C(e.map(e=>new l(...e))),o=new w(a,60,1,16,!1),s=o.attributes.position,c=o.attributes.normal,u=new l,d=new l;for(let e=0;e<s.count;e++){let r=Math.floor(e/17)/60,i=R(t,n,r);u.fromBufferAttribute(s,e),d.fromBufferAttribute(c,e),u.addScaledVector(d,i-1+Math.sin(r*50+d.x*3)*.0015),s.setXYZ(e,u.x,u.y,u.z)}let f=new i(o,new z({color:r,roughness:.48,sheen:.4,sheenColor:`#b8d890`,sheenRoughness:.4,clearcoat:.15,clearcoatRoughness:.5}));return f.castShadow=f.receiveShadow=!0,f}function t({seed:e=1,colour:t=`pink`,detail:n=1,dew:r=70,leaves:a=!0,stemLength:o=3.4}={}){let s=L(e*977),c=new x,l=new x,d=[];for(let e=0;e<6;e++){let t=e<3,n=e=>(s()-.5)*e;d.push({closed:[1.34,t?-.06:-.02,t?-.66:-.6,.02+n(.05)],open:[1.44+n(.05),(t?.1:.17)+n(.08),(t?-.24:-.12)+n(.12),(t?.16:.34)+n(.22)],shape:[(t?1.1:1.06)+n(.06),(t?.43:.47)+n(.03),.5,s()],place:[e%3*Math.PI*2/3+(t?Math.PI/3:0)+n(.12),t?.045:.06,t?.012:0,t?.12:0],extra:[.02,.16,.05,.085]})}let f=j({...Z[t],profile:[.5,.56,.36,0],crease:.045,glow:1,ao:.16}),p=F(`tulip`,d,f,{roughness:.42,sheen:.55,sheenRoughness:.35,sheenColor:new u(Z[t].c2),clearcoat:.12,clearcoatRoughness:.45},Math.round(40*n),Math.round(60*n));if(l.add(p),r&&l.add(I(d,f,r*2,s,new u(Z[t].c1).lerp(new u(`#fff`),.18),.0105)),n>.5){let e=new z({color:`#1c0f24`,roughness:.85,sheen:1,sheenColor:`#7a5a8c`}),t=new z({color:`#e9e2a8`,roughness:.6});for(let n=0;n<6;n++){let r=n/6*Math.PI*2+.3,a=new x,o=new i(new m(.009,.016,.24,8),t);o.position.y=.12;let s=new i(new g(.021,.13,6,12),e);s.position.y=.3,s.scale.z=.6,a.add(o,s),a.position.set(Math.cos(r)*.07,.02,Math.sin(r)*.07),a.rotation.set(Math.sin(r)*.28,-r,-Math.cos(r)*.28),a.traverse(e=>{e.castShadow=!0}),l.add(a)}let n=new i(new g(.045,.26,8,16),new z({color:`#b9cf7a`,roughness:.5}));n.position.y=.18,l.add(n);for(let e=0;e<3;e++){let t=new i(new b(.036,14,10),new z({color:`#efe9a6`,roughness:.7})),n=e*2.094;t.position.set(Math.cos(n)*.034,.355,Math.sin(n)*.034),t.scale.y=.6,l.add(t)}}let h=(s()<.5?-1:1)*(.25+s()*.3);c.add(l,B([[h,-o,.1],[h*.55,-o*.62,.05],[h*.12,-o*.28,0],[0,.03,0]],.052,.044,`#4c8250`));let _=[f];if(a){let t=[];for(let n=0;n<3;n++){let r=R(2.9,2,n/3)+s()*.3;t.push({closed:[.5,.1,.1,0],open:[.42,.12+s()*.12,.5+s()*.5,.35],shape:[r,.3-n*.03,.45,s()],place:[n*2.3+e+.4,.05,-o+.1+n*.35,0],extra:[.6,.6,.02,.07]})}let r=j({c0:`#9fc27c`,c1:`#2f5f3a`,c2:`#5d8f58`,c3:`#a8c98c`,profile:[.36,.8,.5,0],crease:.12,glow:.7,ao:.5}),i=F(`leaf`,t,r,{roughness:.5,clearcoat:.2,clearcoatRoughness:.4},Math.round(20*n)+4,Math.round(70*n)+8);i.position.x=h*.8,c.add(i),_.push(r)}return{group:c,head:l,uniforms:_,seed:e}}function n({seed:e=3,detail:t=1,dew:n=110,bare:r=!1}={}){let a=L(e*613),o=new x,s=new x,c=[],d={c0:`#b98a5a`,c1:`#9c0d2c`,c2:`#cf2f52`,c3:`#3d0212`};for(let e=0;e<44;e++){let t=e/43,n=e=>(a()-.5)*e,r=t**1.25,i=t**1.7;c.push({closed:[R(.55,1.25,t),R(0,.02,t),R(-.34,-.66,t),0],open:[R(.5,1.5,t)+n(.06),R(-.03,.84,r)+n(.12),R(-.2,.92,i)+n(.18),R(.42,1.35,t)+n(.25)],shape:[R(.56,.98,t**.7)+n(.07),R(.3,.6,t**.7)+n(.05),R(.3,.7,t),a()],place:[e*2.39996+n(.25),R(.012,.11,t),R(.16,0,t),(1-t)*.42],extra:[0,R(0,.5,t),R(.03,.26,t),R(.008,.062,t)]})}let f=j({...d,profile:[.6,.56,.46,0],crease:.012,spiral:.062,glow:.8,ao:.035,aoReach:.96,vein:1});s.add(F(`rose`,c,f,{roughness:.66,sheen:.8,sheenRoughness:.42,sheenColor:new u(`#e0506e`)},Math.round(30*t),Math.round(40*t))),n&&s.add(I(c.slice(14),f,n*2,a,new u(`#d4385a`),.0105));let p={c0:`#a9c48a`,c1:`#21472a`,c2:`#3f6d3c`,c3:`#6b3b35`},g=[];for(let e=0;e<5;e++)g.push({closed:[1.2,0,-.3,0],open:[1.6,2,2.5,.5],shape:[.62,.1,.2,a()],place:[e*1.2566,.07,-.02,0],extra:[.3,.7,0,.08]});let h=j({...p,profile:[.25,.9,.6,0],crease:.1,glow:.5,ao:.6});s.add(F(`leaf`,g,h,{roughness:.6},10,24));let m=new i(new b(.12,24,16),new z({color:`#4d7a3c`,roughness:.5}));m.position.y=-.07,m.scale.y=1.15,s.add(m);let _=[[.25,-3.6,.1],[.12,-2.2,.06],[-.05,-1,0],[0,-.1,0]];o.add(s,B(_,.06,.05,`#47703a`));let w=new C(_.map(e=>new l(...e))),T=new y(.035,.13,10);T.translate(0,.06,0);let S=new z({color:`#7d3b34`,roughness:.45});for(let e=0;e<9;e++){let t=.15+e*.085,n=e*2.4,r=w.getPoint(t),a=new i(T,S);a.position.set(r.x+Math.cos(n)*.04,r.y,r.z+Math.sin(n)*.04),a.quaternion.setFromUnitVectors(new l(0,1,0),new l(Math.cos(n),-.25,Math.sin(n)).normalize()),a.scale.z=.55,a.castShadow=!0,o.add(a)}let v=[f,h];if(r)return{group:o,head:s,uniforms:v,seed:e};let $=j({...p,c0:`#8fb274`,profile:[.42,.72,.25,.1],crease:.16,glow:.8,ao:.8});v.push($);for(let[e,t,n]of[[.8,.5,1],[.66,2.9,1.1],[.5,5,1.2],[.36,1.6,1.2]]){let r=w.getPoint(e),i=new x,s=[],c=(e,t,n)=>s.push({closed:[.2,.5,.7,0],open:[e?1.35:.1,e?1.35:.25,e?1.7:.55,.3],shape:[n,n*.36,.5,a()],place:[e||0,.01,t,0],extra:[.75,.75,0,.07]});c(0,.62,.66),c(Math.PI/2,.56,.52),c(-Math.PI/2,.56,.52),c(Math.PI/2,.28,.44),c(-Math.PI/2,.28,.44),i.add(F(`roseLeaf`,s,$,{roughness:.42,clearcoat:.35,clearcoatRoughness:.35},20,52)),i.add(B([[0,0,0],[0,.3,0],[0,.64,0]],.018,.012,`#5c7d42`)),i.position.copy(r),i.rotation.set(0,-t,-1.05,`YXZ`),i.scale.setScalar(n),o.add(i)}return{group:o,head:s,uniforms:v,seed:e}}var U=new l(0,1,0),W=new a,G=(e,t,n,r=0)=>(W.setFromUnitVectors(U,new l(e,t,n).normalize()),r&&W.multiply(new a().setFromAxisAngle(U,r)),W.toArray()),K=(e,t=.6,n={})=>new z({color:e,roughness:t,...n}),q=e=>{let t=new u(e);return[t.r,t.g,t.b]},J={c0:`#a9c48a`,c1:`#24502f`,c2:`#477a42`,c3:`#7fa765`},Y=[`#f2a5bd`,`#e86fa6`,`#d93f97`,`#f6c3cf`,`#b58bd6`,`#8f7fd8`,`#7f93e0`,`#a9b8ea`,`#f7ead2`,`#f4c7a4`,`#ee8fb0`,`#c86fc0`];function X(e,t,n,r=`roseLeaf`,i=J,a=[.42,.72,.25,.06]){let o=j({...i,profile:a,crease:.14,glow:.75,ao:.8}),s=F(r,t.map(([e,t,r,i,a,o])=>({closed:[.3,.5,.7,0],open:[o*.7,o,o+.5,.3],shape:[a,a*.3,.5,n()],place:[i,.02,0,0],extra:[.7,.7,0,.06],off:[e,t,r,1]})),o,{roughness:.45,clearcoat:.3,clearcoatRoughness:.4},16,40);return e.add(s),o}function r({seed:e=5,detail:t=1,dew:n=60,bare:r=!1}={}){let i=L(e*331),a=new x,o=new x,s=[];for(let e=0;e<72;e++){let t=e/71,n=e=>(i()-.5)*e,r=t>.84;s.push({closed:[R(.6,1.35,t),0,R(-.4,-.7,t),0],open:r?[1.5+n(.05),.72+n(.15),.42+n(.2),.2+n(.3)]:[R(.55,1.36,t)+n(.3),R(.05,.52,t)+n(.35),R(-.1,.1,t)+n(.5),.1+n(.5)],shape:[r?1.02:R(.62,.92,t**.6)+n(.14),r?.6:R(.2,.4,t)+n(.08),.55,i()],place:[e*2.39996+n(.4),R(.01,.12,t),R(.12,0,t),(1-t)*.35],extra:[0,.25,r?.02:.06,r?.07:.19]})}let c=j({c0:`#efe0c0`,c1:`#e58fa9`,c2:`#f9dde2`,c3:`#b9476c`,profile:[.62,.52,.4,0],crease:.02,spiral:.03,glow:1,ao:.06,aoReach:.92});o.add(F(`rose`,s,c,{roughness:.6,sheen:.7,sheenRoughness:.4,sheenColor:new u(`#ffd5de`)},Math.round(20*t),Math.round(28*t))),n&&o.add(I(s.slice(50),c,n,i,new u(`#f0b3c3`),.011));let l=B([[-.2,-3.6,0],[-.1,-1.8,.05],[0,-.05,0]],.06,.05,`#5a7d45`);return a.add(o,l),r?{group:a,head:o,uniforms:[c],seed:e}:{group:a,head:o,uniforms:[c,X(a,[[-.05,-.75,.02,.4,1.2,1],[-.06,-.9,.02,2.6,1.3,1.1],[-.09,-1.5,.04,4.4,1.5,1],[-.1,-1.8,.04,1.2,1.5,1.1]],i,`leaf`,J,[.42,.85,.2,0])],seed:e}}function ee({seed:e=2,detail:t=1,dew:n=50,bare:r=!1}={}){let a=L(e*71),s=new x,c=new x,d=[];for(let e=0;e<6;e++){let t=e<3,n=e=>(a()-.5)*e;d.push({closed:[.42,.1,-.16,0],open:[.55+n(.05),.8+n(.1),1.75+n(.15),.75+n(.25)],shape:[1.42+n(.06),t?.33:.235,.6,a()],place:[e%3*2.0944+(t?1.0472:0)+n(.08),t?.035:.05,0,t?.06:0],extra:[.15,.55,.05,t?.1:.05]})}let f=j({c0:`#a9c25e`,c1:`#d6447e`,c2:`#fbf0f0`,c3:`#7a0f33`,profile:[.46,.8,.3,0],crease:.1,glow:1.05,ao:.22});c.add(F(`lily`,d,f,{roughness:.45,sheen:.4,sheenRoughness:.4,sheenColor:new u(`#ffe6ee`),clearcoat:.1},Math.round(28*t),Math.round(64*t))),n&&c.add(I(d,f,n,a,new u(`#e9a3bd`),.011));let p=K(`#cfe0a0`,.5),h=K(`#8a3210`,.9,{sheen:1,sheenColor:`#d07a3a`}),m=new x;c.add(m);for(let e=0;e<6;e++){let t=e/6*6.283+.5,n=new C([new l(0,.05,0),new l(Math.cos(t)*.1,.55,Math.sin(t)*.1),new l(Math.cos(t)*.3,.98,Math.sin(t)*.3)]);m.add(new i(new w(n,20,.012,8),p));let r=new i(new g(.03,.16,6,12),h);r.position.set(Math.cos(t)*.31,1,Math.sin(t)*.31),r.rotation.set(0,-t,1.35,`YXZ`),m.add(r)}m.add(new i(new w(new C([new l(0,0,0),new l(.02,.6,0),new l(.06,1.12,.02)]),20,.018,8),p));let _=new i(new b(.045,14,10),K(`#7b4a68`,.4));_.position.set(.06,1.13,.02),m.add(_),m.traverse(e=>{e.castShadow=!0});let y=e=>{m.scale.setScalar(.35+.65*o.smoothstep(e,.25,.8)),m.visible=e>.2};if(s.add(c,B([[.1,-3.6,-.4],[.05,-1.6,-.35],[0,-.35,-.22],[0,0,0]],.055,.04,`#5f8a4a`)),r)return{group:s,head:c,uniforms:[f],seed:e,extra:y};let T=[];for(let e=0;e<16;e++)T.push([.05,-.9-e*.16,-.34,e*2.4,.95+a()*.3,.9]);return{group:s,head:c,uniforms:[f,X(s,T,a,`leaf`,J,[.36,.9,.3,0])],seed:e,extra:y}}function te({seed:e=3,detail:t=1}={}){let n=L(e*191),r=new x,o=new x,s=[],c=[],d=new C([[1.5,-3.8,-.3],[1.25,-1.6,-.3],[.75,.35,-.2],[-.05,.78,-.05],[-.85,.42,.05],[-1.25,-.1,.1]].map(e=>new l(...e))),f=K(`#f4e6ee`,.4),p=new x;o.add(p);for(let e=0;e<7;e++){let t=.5+e*.078,r=d.getPoint(t),o=R(.86,.52,e/6),u=e%2?1:-1,g=G((n()-.5)*.35+u*.12,.1+(n()-.5)*.15,1),h=[r.x+u*.2,r.y-.22*o,r.z+.26,o],m=e/6*.35,_=new a().fromArray(g),w=new l(1,0,0).applyQuaternion(_),y=Math.atan2(w.y,w.x),T=_.multiply(new a().setFromAxisAngle(U,y)).toArray(),S=(e,t,r,i,a)=>s.push({closed:[1.1,-.1,-.9,0],open:[1.42,1.5,1.62,a??.1],shape:[t,r,.8,n()],place:[e,.03,i,m],extra:[.1,.92,.02,.05],quat:T,off:h});S(Math.PI/2,.6,.23,-.02),S(-Math.PI/2+.62,.58,.21,-.02),S(-Math.PI/2-.62,.58,.21,-.02),S(.12,.62,.44,.02),S(Math.PI-.12,.62,.44,.02);let C=(e,t,r,i,a,o)=>c.push({closed:[.5,-.2,-.6,0],open:[i,a,o,.3],shape:[t,r,.2,n()],place:[e,.02,.03,m],extra:[.2,.3,.1,.1],quat:T,off:h});C(-Math.PI/2,.34,.15,1,.55,1.2),C(-Math.PI/2+1.1,.2,.1,.9,.2,-.2),C(-Math.PI/2-1.1,.2,.1,.9,.2,-.2);let v=new i(new b(.055*o,14,10),f);v.position.set(h[0],h[1],h[2]).add(new l(0,.1*o,.06*o).applyQuaternion(new a().fromArray(T))),p.add(v)}let g=j({c0:`#f3d06a`,c1:`#d873b4`,c2:`#fbeef6`,c3:`#a82a7e`,profile:[.6,.52,.3,0],crease:.03,glow:1,ao:.55}),h=j({c0:`#f6c93c`,c1:`#b01268`,c2:`#e0409a`,c3:`#5e0538`,profile:[.55,.6,.5,0],glow:1,ao:.6});o.add(F(`orchid`,s,g,{roughness:.42,sheen:.6,sheenRoughness:.35,sheenColor:new u(`#ffe4f4`)},Math.round(22*t),Math.round(28*t)),F(`orchid`,c,h,{roughness:.4,clearcoat:.3},14,18));let m=d.getPoints(24).map(e=>[e.x,e.y,e.z]);return r.add(o,B(m,.042,.018,`#55683a`)),{group:r,head:o,uniforms:[g,h],both:!0,seed:e,still:!0}}function ne({seed:e=4,detail:t=1,n=170,hue:r=0,bare:a=!1}={}){let s=L(e*57),c=new x,l=new x,u=[],d=[[`#7d8fe0`,`#9db1f0`,`#a58fe0`,`#c3a5ea`],[`#e79ac0`,`#f3bfd4`,`#d58fd0`,`#f7d5dc`],[`#e9efe0`,`#f7f4e6`,`#dfe8c4`,`#f3ead2`]][r];for(let e=0;e<n;e++){let t=1-(e+.5)/n*1.42,r=Math.sqrt(Math.max(0,1-t*t)),i=e*2.39996,a=.74+(s()-.5)*.1,o=Math.cos(i)*r,c=Math.sin(i)*r,l=G(o+(s()-.5)*.5,t+(s()-.5)*.5,c+(s()-.5)*.5,s()*6),f=[...q(d[Math.floor((.5+.5*Math.sin(o*2.4+t*2)*.8+(s()-.5)*.5)*3.99)&3]),1],p=s()*.3;for(let e=0;e<4;e++)u.push({closed:[.9,-.1,-.8,0],open:[1.35,1.36,1.55,0],shape:[.205,.125,.3,s()],place:[e*1.5708,.008,0,p],extra:[.2,.85,0,.06],quat:l,off:[o*a,t*a*.86,c*a,.85+s()*.3],tint:f})}let f=j({c0:`#dfe6b0`,c1:`#dcdcdc`,c2:`#ffffff`,c3:`#8888aa`,profile:[.62,.5,.35,0],crease:.05,glow:.95,ao:.5});l.add(F(`small`,u,f,{roughness:.6,sheen:.4,sheenRoughness:.5},t>.6?8:4,t>.6?10:5,8));let p=new i(new b(.6,28,18),K([`#3c5a3e`,`#55613c`,`#6d7a4a`][r],.9));p.scale.y=.8,l.add(p);let g=e=>{l.scale.setScalar(.34+.66*o.smoothstep(e,0,.62))};return c.add(l,B([[.15,-3.6,0],[.1,-1.6,0],[0,-.5,0]],.06,.05,`#55793f`)),a?{group:c,head:l,uniforms:[f],seed:e,extra:g}:{group:c,head:l,uniforms:[f,X(c,[[0,-.62,0,.5,1.25,1.15],[0,-.66,0,2.6,1.3,1.2],[.02,-.72,0,4.6,1.25,1.1],[.08,-1.5,0,1.6,1.4,1.1],[.08,-1.6,0,3.7,1.4,1.1]],s,`roseLeaf`,J,[.5,.62,.3,.08])],seed:e,extra:g}}function re({seed:e=6,detail:t=1,bare:n=!1}={}){let r=L(e*43),a=new x,o=new x,s=[];for(let e=0;e<44;e++){let t=e%2,n=e=>(r()-.5)*e;s.push({closed:[1,-.6,-1.5,0],open:[1.25+n(.1),1.42+n(.25)+t*.12,1.6+n(.5)+t*.2,.1+n(.5)],shape:[.74+n(.14),.125+n(.02),.16,r()],place:[e/44*6.283+n(.1),.5,t?-.03:0,r()*.25],extra:[.1,.45,0,.1]})}let c=j({c0:`#e07f10`,c1:`#f0a008`,c2:`#ffd02e`,c3:`#c65a06`,profile:[.45,.78,.45,0],crease:.1,glow:1.05,ao:.4});o.add(F(`ray`,s,c,{roughness:.55,sheen:.4,sheenColor:new u(`#ffe48a`)},Math.round(10*t)+2,Math.round(26*t)+4));let l=Math.round(620*t),d=new y(.0165,.06,6);d.translate(0,.03,0);let f=new D(d,K(`#ffffff`,.8,{sheen:.5,sheenColor:`#c9862c`}),l),p=new H,g=new u;for(let e=0;e<l;e++){let t=Math.sqrt((e+.5)/l),n=e*2.39996,i=.54*t;p.position.set(Math.cos(n)*i,.13*(1-t*t*.8)-.05*Math.exp(-t*t*14),Math.sin(n)*i),p.rotation.set(Math.sin(n)*t*.5,0,-Math.cos(n)*t*.5),p.scale.setScalar(.7+t*.7+r()*.2),p.scale.y*=t>.78?1.5:1,p.updateMatrix(),f.setMatrixAt(e,p.matrix),g.set(t<.34?`#56602a`:t<.74?`#2a1408`:r()<.5?`#a8620f`:`#5a2c0a`).multiplyScalar(.8+r()*.5),f.setColorAt(e,g)}f.castShadow=f.receiveShadow=!0;let h=new i(new b(.56,32,12,0,6.3,0,1.6),K(`#1d0f06`,.9));h.scale.y=.2,o.add(f,h);let m=new i(new b(.5,24,12,0,6.3,1.55,1.6),K(`#4f7238`,.7));return m.scale.y=.42,o.add(m),a.add(o,B([[-.1,-4.6,-.5],[-.05,-1.8,-.5],[0,-.5,-.42],[0,-.05,-.08]],.085,.07,`#5d8040`)),n?{group:a,head:o,uniforms:[c],seed:e}:{group:a,head:o,uniforms:[c,X(a,[[-.03,-1.1,-.5,.5,1.3,1.1],[-.04,-1.5,-.5,2.7,1.5,1.2],[-.05,-2.1,-.5,4.6,1.5,1.1]],r,`roseLeaf`,J,[.4,.6,.3,.05])],seed:e}}var Q={puff:{len:.92,wide:.42,lift:.25,flat:.5,ruffle:.22,open:e=>[R(.25,1.55,e),R(.2,1.45,e),R(.35,1.75,e),.3]},rose:{n:15,len:.95,wide:.62,lift:.12,flat:.15,ruffle:.06,roll:.05,open:(e,t)=>[R(.5,1.45,e),R(.05,.75,e)+(t()-.5)*.15,R(-.35,.75,e),.5*e]},daisy:{n:16,len:1.05,wide:.17,lift:.02,flat:.8,ruffle:.04,r0:.2,open:(e,t)=>[1.3,1.45+(t()-.5)*.3,1.6+(t()-.5)*.4,0]}};function V(e,t,n=11,r=4){let i=[];for(let[r,a,o,s,c,l,u,d]of e){let e=G(...l??[(t()-.5)*.7,1,(t()-.5)*.7],t()*6),f=[...q(c),1],p=Q[u]??Q.puff,g=p.n??n;for(let n=0;n<g;n++){let c=n/g;i.push({closed:[.5,-.2,-.6,0],open:p.open(c,t),shape:[p.len,p.wide,.4,t()],place:[n*2.4,p.r0??.02,R(p.lift,0,c),0],extra:[.1,p.flat,p.roll??0,p.ruffle],quat:e,off:[r,a,o,s],tint:f,...d})}}let a=j({c0:`#d8d2c0`,c1:`#f2f2f2`,c2:`#ffffff`,c3:`#999999`,profile:[.68,.45,.4,0],glow:1.1,ao:.45});return{mesh:F(`small`,i,a,{roughness:.75},r,r,6),u:a,petals:i}}function ie({seed:e=9,n:t=260}={}){let n=L(e*29),r=new x,i=new x,a=[],o=[];for(let e=0;e<t;e++){let t=n()*6.283,r=Math.sqrt(n())*1.15,i=.75*(1-r*r*.55)+(n()-.5)*.45;a.push([Math.cos(t)*r,i,Math.sin(t)*r*.7,.05+n()*.035,Y[Math.floor(n()*Y.length)]]),e%3==0&&o.push(a.at(-1))}let{mesh:s,u:c}=V(a,n);i.add(s);let l=[];for(let[e,t,n]of o)l.push(e,t,n,e*.35,t-.75,n*.35,e*.35,t-.75,n*.35,e*.08,-1.6,n*.08);let u=new T;return u.setAttribute(`position`,new v(l,3)),i.add(new f(u,new p({color:`#16301c`}))),r.add(i),{group:r,head:i,uniforms:[c],seed:e}}export{ee as a,re as c,n as d,t as f,j as g,F as h,ne as i,V as l,e as m,G as n,te as o,L as p,ie as r,r as s,Y as t,R as u};