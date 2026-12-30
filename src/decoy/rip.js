import * as THREE from 'three';
import { NOISE } from '../render/noise.glsl.js';

/** The page is slashed open from her cursor, then torn in two and thrown off the screen, scraps flying. */
export class Rip {
  constructor() {
    this.u = { tex: { value: null }, side: { value: 1 }, crack: { value: 0 }, peel: { value: 0 }, gape: { value: 1 }, fling: { value: 0 }, o: { value: new THREE.Vector2() }, asp: { value: 1.6 }, seed: { value: Math.random() * 50 } };
    const lib = NOISE + `uniform float side,crack,peel,asp,seed,gape,fling; uniform vec2 o; float tear(float y){ return o.x+(y-o.y)*-.16+(vnoise(vec2(y*2.3+seed,1.))-.5)*.46*smoothstep(0.,.35,abs(y-o.y))+(vnoise(vec2(y*9.+seed,4.))-.5)*.13+(vnoise(vec2(y*31.+seed,9.))-.5)*.035; } float foldAt(float y){ return peel*(2.*asp+1.6)*(1.+.10*side)-.02+(y-o.y)*.22*side*smoothstep(0.,.25,peel); } float curl(){ return .20+.10*peel; }`;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1.6, .1, 30); this.cam.position.z = 1 / Math.tan(Math.PI / 12);
    this.meshes = [1, -1].map(side => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 260, 100), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, uniforms: { ...this.u, side: { value: side } },
      vertexShader: lib + `varying vec2 vp; void main(){ vec3 p=position; p.x*=asp; vp=p.xy; float T=tear(p.y), d=side*(p.x-T); float g=max(0.,crack-abs(p.y-o.y)); float nd=d+min(.06*g,.09)*gape*exp(-max(d,0.)*2.), z=min(.10*g,.2)*gape*exp(-max(d,0.)*3.5);
        float F=foldAt(p.y), R=curl(), s=F-d; if(peel>0.&&s>0.){ float va=s/R; if(va<3.14159){ nd=F-R*sin(va); z=R*(1.-cos(va)); } else { nd=F+(s-3.14159*R); z=2.*R; } }
        vec3 q=vec3(T+side*nd,p.y,z); if(fling>0.){ float a=-side*fling*.75, c=cos(a), s2=sin(a); vec2 pv=vec2(side*asp*.75,-.9), r=q.xy-pv; q.xy=pv+vec2(r.x*c-r.y*s2,r.x*s2+r.y*c); q.x+=side*fling*fling*asp*2.1; q.y+=fling*.35-fling*fling*.55; q.z+=fling*1.25+fling*.22*sin(p.y*7.+p.x*5.+fling*16.); }
        gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
      fragmentShader: lib + `uniform sampler2D tex; varying vec2 vp; void main(){ float d=side*(vp.x-tear(vp.y)), g=crack-abs(vp.y-o.y), on=step(0.,g); float e=on*(.010*(vnoise(vec2(vp.y*46.,side))-.35)+.004*(vnoise(vec2(vp.y*210.,side*3.))-.5)); if(d<e) discard; float vf=foldAt(vp.y), va=peel>0.?max(vf-d,0.)/curl():0.;
        vec2 uv=vec2(vp.x/asp,vp.y)*.5+.5; vec3 c=texture2D(tex,uv).rgb; float fib=on*(1.-smoothstep(0.,.012+.022*vnoise(vec2(vp.y*30.,side*7.)),d-e)); vec3 raw=vec3(.93,.92,.90)*(.86+.18*vnoise(vp*vec2(260.,190.))); c=mix(c,raw,fib);
        bool back=va>1.5708; if(back) c=mix(vec3(.90,.89,.87)*(.95+.07*vnoise(vp*140.)),c,.06); float sh=back?.62+.38*clamp((va-1.5708)*.8,0.,1.):1.-.42*sin(min(va,1.5708)); if(peel>0.&&va<=0.) sh*=1.-.45*smoothstep(0.,.10,peel)*exp(-max(d-vf,0.)*7.); if(on>.5&&peel==0.) sh*=1.-.22*exp(-d*16.)*min(g*3.,1.);
        gl_FragColor=vec4(c*sh,1.); }` })); m.frustumCulled = false; this.scene.add(m); return m; });
    // scraps: torn bits of the same page, blown out from the tear
    const N = 420, g = new THREE.InstancedBufferGeometry(), at = new Float32Array(N * 4), v = new Float32Array(N * 4), R = Math.random; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < N; i++) { const near = R() < .7 ? .25 : 1.5, y = R() * 2 - 1, x = (R() - .5) * near, a = R() * 6.283, p = .8 + R() * 3.4; at.set([x, y, .012 + .05 * R() ** 2.4, R() * 99], i * 4); v.set([Math.cos(a) * p + Math.sign(x) * 1.6, Math.sin(a) * p + .7, R() * 3.2, (R() - .5) * 22], i * 4); }
    g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute('vel', new THREE.InstancedBufferAttribute(v, 4)); g.instanceCount = N; this.u.age = { value: 0 };
    const bits = this.bits = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...this.u, side: { value: 1 } },
      vertexShader: lib + `attribute vec4 at,vel; uniform float age; varying vec2 vq,uvp; varying float vs; void main(){ float t=age, k=(1.-exp(-2.6*t))/2.6; vec2 c=vec2(tear(at.y)+at.x,at.y); vq=position.xy; vs=at.w; vec2 l=position.xy*at.z*vec2(1.,.55+.6*fract(at.w*.37)); uvp=vec2((c.x+l.x)/asp,c.y+l.y)*.5+.5;
        float a=vel.w*t, b=vel.w*.7*t+at.w; vec3 q=vec3(l,0.); q.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*q.yz; q.xy=mat2(cos(b),sin(b),-sin(b),cos(b))*q.xy; vec3 p=vec3(c,.02)+vel.xyz*k+vec3(sin(t*5.+at.w)*.10*t,-1.9*t*t*(.5+.5*fract(at.w)),0.)+q*step(.001,t); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: lib + `uniform sampler2D tex; varying vec2 vq,uvp; varying float vs; void main(){ float e=max(abs(vq.x),abs(vq.y))+(vnoise(vq*3.+vs)-.5)*.9; if(e>.86) discard; vec3 c=gl_FrontFacing?texture2D(tex,clamp(uvp,0.,1.)).rgb:vec3(.90,.89,.87); c=mix(c,vec3(.95,.94,.92),smoothstep(.62,.80,e)); gl_FragColor=vec4(c*(gl_FrontFacing?1.:.82),1.); }` })); bits.frustumCulled = false; this.scene.add(bits);
  }
  start(canvas, x, y, aspect) { const t = new THREE.CanvasTexture(canvas); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; this.u.tex.value = t; this.u.o.value.set(x * aspect, -y); this.resize(aspect); Object.assign(this.u.crack, { value: 0 }); this.u.peel.value = this.u.fling.value = this.u.age.value = 0; this.u.gape.value = 1; this.on = true; }
  resize(a) { this.u.asp.value = a; this.cam.aspect = a; this.cam.updateProjectionMatrix(); }
  render(r) { if (!this.on) return; const ac = r.autoClear; r.autoClear = false; r.setRenderTarget(null); r.clearDepth(); r.render(this.scene, this.cam); r.autoClear = ac; }
  done() { this.on = false; this.u.tex.value?.dispose(); }
}
