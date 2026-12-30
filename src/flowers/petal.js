import * as THREE from 'three';
import { NOISE } from '../render/noise.glsl.js';

// One petal is a sheet grown along a bending spine and wrapped around the flower's axis.
// Every petal of a flower is an instance; its shape is worked out on the graphics card,
// so a single "openness" number can run the flower from bud to full bloom.
/** Wind, and a gentle pull towards wherever she points. Shared by petals and stems so they move as one. */
export const SWAY = /* glsl */`
uniform float uWave; uniform vec4 uPull; // x, z, strength, reach
vec2 swayAt(vec2 b, float h, float t){ vec2 s=vec2(sin(t*.9+b.x*2.1+b.y*1.3)+.5*sin(t*2.1+b.x*7.),cos(t*.75+b.y*2.3+b.x)+.5*cos(t*1.8+b.y*6.))*.028*h;
  vec2 d=uPull.xy-b; float l=length(d)+1e-4; return s+d/l*uPull.z*h*exp(-l*l/(uPull.w*uPull.w))*smoothstep(0.,.25,l); }
float grown(vec2 life){ return life.y>0.?clamp((uWave-life.x)/life.y,0.,1.):1.; }
float risen(float k){ return 1.-pow(1.-min(k*1.6,1.),3.); }
`;
const SHAPE = /* glsl */`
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
${NOISE}${SWAY}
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
`;

function grid(nu, nv) {
  const uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const s = (i / nu) * 2 - 1;
    uv.push(Math.sign(s) * Math.pow(Math.abs(s), .85), Math.pow(j / nv, .92));
  }
  const w = nu + 1;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  return { uv: new Float32Array(uv), idx };
}

/** petals: [{closed:[4], open:[4], shape:[4], place:[4], extra:[4]}] */
export function petalGeometry(petals, nu = 28, nv = 40) {
  for (const p of petals) { p.quat ??= [0, 0, 0, 1]; p.off ??= [0, 0, 0, 1]; p.tint ??= [1, 1, 1, 0]; p.life ??= [0, 0, 0, 0]; }
  const { uv, idx } = grid(nu, nv);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(uv.length / 2 * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(uv.length / 2 * 3).fill(.577), 3));
  g.setAttribute('aUV', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  addPetalAttributes(g, petals);
  g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(petals.flatMap(p => p.tint)), 4));
  g.instanceCount = petals.length;
  return g;
}
function addPetalAttributes(g, petals) {
  const names = { aClosed: 'closed', aOpen: 'open', aShape: 'shape', aPlace: 'place', aExtra: 'extra', aQuat: 'quat', aOff: 'off', aLife: 'life' };
  if (petals[0].goal) names.aGoal = 'goal';
  for (const [attr, key] of Object.entries(names))
    g.setAttribute(attr, new THREE.InstancedBufferAttribute(new Float32Array(petals.flatMap(p => p[key])), 4));
}

export function petalUniforms(o = {}) {
  return {
    uOpen: { value: 1 }, uTime: { value: 0 }, uGrow: { value: 1 }, uWave: { value: 0 }, uPull: { value: new THREE.Vector4(0, 0, 0, 1) },
    uSpiral: { value: o.spiral ?? 0 }, uCrease: { value: o.crease ?? 0 }, uFlutter: { value: o.flutter ?? 1 },
    uProfile: { value: new THREE.Vector4(...(o.profile ?? [.5, .7, .2, 0])) },
    uC0: { value: new THREE.Color(o.c0) }, uC1: { value: new THREE.Color(o.c1) },
    uC2: { value: new THREE.Color(o.c2) }, uC3: { value: new THREE.Color(o.c3) },
    uGlow: { value: o.glow ?? 1 }, uVein: { value: o.vein ?? 1 }, uLit: { value: 1 }, uAO: { value: o.ao ?? .2 }, uAOr: { value: o.aoReach ?? .62 },
  };
}

const COLOR = {
  tulip: /* glsl */`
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
    float petalHeight(vec2 p,float seed){ return .0048*vnoise(vec2(p.x*46.+seed*30.,p.y*3.))+.0022*vnoise(vec2(p.x*130.,p.y*6.))+.030*fbm(p*vec2(3.,2.4)+seed*20.); }`,
  rose: /* glsl */`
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
    float petalHeight(vec2 p,float seed){ float a=abs(p.x); float v=1.-abs(2.*vnoise(vec2(p.x*(16.-6.*p.y)+seed*13.,p.y*2.6+a*2.))-1.); return -.0022*pow(v,4.)+.035*fbm(p*vec2(2.6,2.2)+seed*20.)+.0011*vnoise(p*vec2(150.,170.)); }`,
  leaf: /* glsl */`
    vec3 petalColor(vec2 p, float seed, float outer, out float thin){
      float a=abs(p.x);
      float par=vnoise(vec2(p.x*44.+seed*9.,p.y*1.5));
      float mott=fbm(p*vec2(3.,9.)+seed*30.);
      vec3 c=mix(uC1,uC2,clamp(par*.45+mott*.7-.25,0.,1.));
      c=mix(c,uC0,exp(-p.x*p.x*500.)*.5);
      c=mix(c,uC3,smoothstep(.9,1.,a)*.35);
      thin=.55+.35*par; return c;
    }
    float petalHeight(vec2 p,float seed){ return .012*vnoise(vec2(p.x*44.+seed*9.,p.y*2.))+.03*exp(-p.x*p.x*260.); }`,
  lily: /* glsl */`
    vec3 petalColor(vec2 p, float seed, float outer, out float thin){
      float a=abs(p.x), fine=vnoise(vec2(p.x*40.+seed*20.,p.y*3.));
      float band=smoothstep(.95,.05,a+.25*(fine-.5))*smoothstep(1.,.45,p.y)*smoothstep(-.05,.25,p.y);
      vec3 c=mix(uC2,uC1,band*.95); c=mix(c,uC0,smoothstep(.20,.0,p.y+a*.05));
      vec2 q=vec2(p.x*7.+seed*13.,p.y*19.); vec2 id=floor(q),f=fract(q)-.5; vec2 o=vec2(h21(id)-.5,h21(id+5.)-.5)*.5; float dot1=smoothstep(.24,.14,length((f-o)*vec2(1.,1.25)));
      c=mix(c,uC3,dot1*step(.42,h21(id+9.))*smoothstep(.70,.42,p.y)*smoothstep(.08,.2,p.y)*smoothstep(.85,.5,a)*(1.-outer));
      c=mix(c,vec3(.55,.68,.30),outer*exp(-p.x*p.x*90.)*.35); thin=.5+.4*a; return c; }
    float petalHeight(vec2 p,float seed){ return .010*vnoise(vec2(p.x*40.+seed*20.,p.y*3.))-.05*exp(-p.x*p.x*120.)+.02*fbm(p*vec2(4.,5.)+seed*9.); }`,
  orchid: /* glsl */`
    vec3 petalColor(vec2 p, float seed, float outer, out float thin){
      float a=abs(p.x); float v=1.-abs(2.*vnoise(vec2(p.x*(9.-3.*p.y)+seed*13.,p.y*1.6))-1.); v=pow(v,5.);
      vec3 c=mix(uC1,uC2,smoothstep(.0,.75,p.y+a*.2)); c=mix(c,uC3,v*.42*smoothstep(1.05,.3,p.y)); c=mix(c,uC0,smoothstep(.12,.0,p.y)); thin=.55+.35*p.y; return c; }
    float petalHeight(vec2 p,float seed){ float v=1.-abs(2.*vnoise(vec2(p.x*(9.-3.*p.y)+seed*13.,p.y*1.6))-1.); return -.006*pow(v,4.)+.02*fbm(p*3.+seed*7.); }`,
  small: /* glsl */`
    vec3 petalColor(vec2 p, float seed, float outer, out float thin){ vec3 c=mix(uC1,uC2,smoothstep(.1,.9,p.y)); c*=.86+.26*vnoise(vec2(p.x*7.+seed*30.,p.y*3.)); c=mix(c,uC0,smoothstep(.22,.0,p.y)*.7); thin=.75; return c; }
    float petalHeight(vec2 p,float seed){ return .02*vnoise(vec2(p.x*8.+seed*30.,p.y*3.))-.03*exp(-p.x*p.x*60.); }`,
  ray: /* glsl */`
    vec3 petalColor(vec2 p, float seed, float outer, out float thin){ float s=vnoise(vec2(p.x*13.+seed*20.,p.y*1.4)); vec3 c=mix(uC1,uC2,clamp(p.y*.9+(s-.5)*.5,0.,1.)); c=mix(c,uC3,smoothstep(.34,.0,p.y+(s-.5)*.2)*.75); c*=.9+.16*vnoise(vec2(p.x*50.,p.y*4.)); thin=.55+.4*s; return c; }
    float petalHeight(vec2 p,float seed){ return .03*vnoise(vec2(p.x*13.+seed*20.,p.y*2.))+.006*vnoise(vec2(p.x*60.,p.y*5.)); }`,
  roseLeaf: /* glsl */`
    float sideVein(vec2 p){ float k=fract((p.y-abs(p.x)*.24)*9.); return exp(-pow((k-.5)*9.,2.)); }
    vec3 petalColor(vec2 p, float seed, float outer, out float thin){
      float mott=fbm(p*vec2(9.,14.)+seed*30.); float sv=sideVein(p);
      vec3 c=mix(uC1,uC2,mott); c=mix(c,uC0,max(sv*.35,exp(-p.x*p.x*600.)*.7));
      c=mix(c,uC3,smoothstep(.8,1.,abs(p.x))*.4); thin=.6+.3*mott-.3*sv; return c;
    }
    float petalHeight(vec2 p,float seed){ return -.03*sideVein(p)-.03*exp(-p.x*p.x*300.)+.012*fbm(p*vec2(20.,30.)); }`,
};

const VERT_DECL = /* glsl */`
attribute vec2 aUV; attribute vec4 aTint; varying vec4 vTint; varying vec2 vPUV; varying float vSeed; varying vec3 vPT, vPB; varying float vDeep;
${SHAPE}`;

/** A living-tissue material: light passes through it, veins catch it, edges glow. */
export function petalMaterial(kind, uniforms, phys = {}, steps = 18, fly = false) {
  const m = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: .55, ...phys });
  m.defines = { ...m.defines, STEPS: steps, ...(fly ? { FLY: 1 } : {}) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_DECL}`)
      .replace('#include <beginnormal_vertex>', /* glsl */`
        vec3 pP,pT,pB,pN; petalFrame(aUV.x,aUV.y,pP,pT,pB,pN);
        vPUV=aUV; vTint=aTint; vSeed=aShape.w; vPT=normalMatrix*pT; vPB=normalMatrix*pB; vDeep=aPlace.w;
        vec3 objectNormal=pN;`)
      .replace('#include <begin_vertex>', 'vec3 transformed=pP;');
    const lights = THREE.ShaderChunk.lights_physical_pars_fragment
      .replace(/#define RE_Direct\s+RE_Direct_Physical/, /* glsl */`
        void RE_Direct_Petal(const in IncidentLight dl,const in vec3 gp,const in vec3 gn,const in vec3 gv,const in vec3 gc,const in PhysicalMaterial mat,inout ReflectedLight rl){
          RE_Direct_Physical(dl,gp,gn,gv,gc,mat,rl);
          float back=saturate(dot(-gn,dl.direction)*.85+.15);
          float through=pow(saturate(dot(gv,-dl.direction)),4.);
          rl.directDiffuse+=dl.color*gTrans*(back*1.05+through*back*1.5)*RECIPROCAL_PI;
        }
        #define RE_Direct RE_Direct_Petal`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */`#include <common>
        varying vec2 vPUV; varying vec4 vTint; varying float vSeed; varying vec3 vPT, vPB; varying float vDeep; uniform float uLit;
        uniform vec3 uC0,uC1,uC2,uC3; uniform float uGlow,uVein,uAO,uAOr;
        vec3 gTrans=vec3(0.); float gThin=1.;
        ${NOISE}${COLOR[kind]}`)
      .replace('#include <lights_physical_pars_fragment>', lights)
      .replace('#include <color_fragment>', /* glsl */`
        float outerFace=gl_FrontFacing?1.:0.;
        diffuseColor.rgb=petalColor(vPUV,vSeed,outerFace,gThin); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vTint.rgb,vTint.a)*uLit;
        { vec3 c=diffuseColor.rgb; float l=max(max(c.r,c.g),c.b)+1e-4; gTrans=c*pow(c/l,vec3(1.15))*1.7*gThin*uGlow; }`)
      .replace('#include <normal_fragment_maps>', /* glsl */`
        { float e=.0035; float h0=petalHeight(vPUV,vSeed);
          float hu=(petalHeight(vPUV+vec2(e,0.),vSeed)-h0)/e, hv=(petalHeight(vPUV+vec2(0.,e),vSeed)-h0)/e;
          vec3 g=hu*vPB/max(dot(vPB,vPB),1e-4)+hv*vPT/max(dot(vPT,vPT),1e-4);
          g*=min(1.,1.1/max(length(g),1e-4)); vec3 nn=normal-faceDirection*g*uVein; float nl=length(nn);
          normal=nl>1e-3?nn/nl:vec3(0.,0.,1.); }`)
      .replace('#include <opaque_fragment>', 'outgoingLight=min(max(outgoingLight,vec3(0.)),vec3(24.));\n#include <opaque_fragment>')
      .replace('#include <aomap_fragment>', /* glsl */`
        { float ao=mix(uAO,1.,smoothstep(uAOr-.62,uAOr,vPUV.y-.10*vPUV.x*vPUV.x)); ao=mix(ao,1.,outerFace*.3);
          reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao*ao; reflectedLight.directDiffuse*=mix(ao,1.,.30); reflectedLight.directSpecular*=ao; }`);
  };
  m.customProgramCacheKey = () => 'petal-' + kind;
  return m;
}

function depthMaterial(uniforms, steps, fly) {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  m.defines = { ...m.defines, STEPS: steps, ...(fly ? { FLY: 1 } : {}) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec2 aUV;\n${SHAPE}`)
      .replace('#include <begin_vertex>', 'vec3 transformed=petalAt(aUV.x,aUV.y);');
  };
  m.customProgramCacheKey = () => 'petal-depth';
  return m;
}

export function petalMesh(kind, petals, uniforms, phys, nu, nv, steps = 18) {
  const fly = !!petals[0].goal, mesh = new THREE.Mesh(petalGeometry(petals, nu, nv), petalMaterial(kind, uniforms, phys, steps, fly));
  mesh.customDepthMaterial = depthMaterial(uniforms, steps, fly);
  mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Beads of water that sit on the petals and ride along as they open. */
export function dewMesh(petals, uniforms, count, rnd, tint, size = .016) {
  const g = new THREE.InstancedBufferGeometry();
  const s = new THREE.SphereGeometry(1, 18, 12);
  g.index = s.index; g.setAttribute('position', s.attributes.position); g.setAttribute('normal', s.attributes.normal);
  const picks = [], spot = [];
  for (let i = 0; i < count; i++) {
    picks.push(petals[Math.floor(rnd() * petals.length)]);
    spot.push((rnd() * 2 - 1) * .82, .32 + rnd() * .6, size * (.35 + Math.pow(rnd(), 3) * 1.5), rnd() < .72 ? 1 : -1);
  }
  addPetalAttributes(g, picks);
  g.setAttribute('aSpot', new THREE.InstancedBufferAttribute(new Float32Array(spot), 4));
  g.instanceCount = count;
  // a drop is a tiny lens: bright on the side away from the light, with two hard sparkles
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: { tint: { value: tint }, lampW: { value: new THREE.Vector3(.63, .4, .63).normalize() }, moonW: { value: new THREE.Vector3(-.45, .62, -.64).normalize() } },
    vertexShader: `attribute vec4 aSpot; varying vec3 vN,vV; varying float vR; ${SHAPE}
      void main(){ vec3 P,T,B,N; petalFrame(aSpot.x,aSpot.y,P,T,B,N); N*=aSpot.w; T=normalize(T); B=normalize(cross(N,T));
        vec3 q=vec3(position.x,position.y*.6,position.z*1.15); vec3 wp=P+(B*q.x+N*(q.y+.18)+T*q.z)*aSpot.z;
        vN=normalize(normalMatrix*(B*normal.x+N*normal.y*1.5+T*normal.z)); vec4 mv=modelViewMatrix*vec4(wp,1.); vV=-mv.xyz; vR=aSpot.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 tint,lampW,moonW; varying vec3 vN,vV; varying float vR;
      void main(){ vec3 n=normalize(vN), v=normalize(vV); float nv=max(dot(n,v),0.);
        vec3 L=normalize((viewMatrix*vec4(lampW,0.)).xyz), M=normalize((viewMatrix*vec4(moonW,0.)).xyz);
        float side=dot(n.xy,normalize(L.xy+M.xy*.6)); float focusL=smoothstep(-.05,.9,-side);
        vec3 c=tint*mix(.34,1.25,focusL); float rim=pow(1.-nv,2.2);
        float s1=pow(max(dot(n,normalize(L+v)),0.),900.), s2=pow(max(dot(n,normalize(M+v)),0.),160.);
        c+=vec3(1.,.86,.68)*s1*16.+vec3(.62,.76,1.)*(s2*3.+rim*.10);
        float a=clamp(.30+.42*smoothstep(.2,.95,abs(side))+rim*.25+s1+s2,0.,1.); gl_FragColor=vec4(c,a); }` });
  Object.assign(m.uniforms, uniforms);
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false;
  return mesh;
}
