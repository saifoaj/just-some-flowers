import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';

/** Scene → lens blur → glow → film grade. */
export class Pipeline {
  constructor(renderer) {
    this.r = renderer;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.qs = new THREE.Scene(); this.qs.add(this.quad);
    const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
    this.main = rt({ depthBuffer: true, samples: 4 });
    this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.FloatType);
    this.dof = rt(); this.kept = rt(); this.down = Array.from({ length: 6 }, () => rt()); this.up = Array.from({ length: 5 }, () => rt());
    const mat = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
    this.settings = { focus: 5, aperture: 1, maxBlur: 18, bloom: .12, exposure: 1, vignette: .9, tint: new THREE.Color(1, 1, 1), grain: .028 };

    // how blurred each patch of the picture (and its neighbours) can get, so sharp areas cost next to nothing
    this.tile = rt({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.wide = rt({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.mTile = mat(/* glsl */`uniform sampler2D tD; uniform vec2 px; uniform float near,far,focus,aperture,maxBlur;
      void main(){ float m=0.; vec2 o=(gl_FragCoord.xy-.5)*16.; for(int y=0;y<6;y++)for(int x=0;x<6;x++){ float d=texture2D(tD,(o+vec2(float(x),float(y))*3.+.5)*px).r, z=near*far/(far-d*(far-near)); m=max(m,min(abs(1./focus-1./z)*aperture,1.)*maxBlur); } gl_FragColor=vec4(m); }`,
      { tD: { value: null }, px: { value: new THREE.Vector2() }, near: { value: .1 }, far: { value: 100 }, focus: { value: 5 }, aperture: { value: 1 }, maxBlur: { value: 18 } });
    this.mWide = mat('uniform sampler2D tC; void main(){ float m=0.; ivec2 p=ivec2(gl_FragCoord.xy), s=textureSize(tC,0)-1; for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++) m=max(m,texelFetch(tC,clamp(p+ivec2(x,y),ivec2(0),s),0).r); gl_FragColor=vec4(m); }', { tC: { value: null } });
    this.taps = 110;
    this.mDof = mat(/* glsl */`
      varying vec2 vUv; uniform sampler2D tC,tD,tM; uniform vec2 px; uniform float near,far,focus,aperture,maxBlur,taps;
      float lin(float d){ return near*far/(far-d*(far-near)); }
      vec3 pic(vec2 p){ vec3 c=texture2D(tC,p).rgb; return (c.r+c.g+c.b)<1e4?max(c,vec3(0.)):vec3(0.); }
      float coc(float z){ return min(abs(1./focus-1./z)*aperture,1.)*maxBlur; }
      void main(){
        float cz=lin(texture2D(tD,vUv).r), cs=coc(cz); vec3 col=pic(vUv); float tot=1.;
        float jitter=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853;
        float rad=.7, most=min(maxBlur,texelFetch(tM,ivec2(gl_FragCoord.xy)/16,0).r+.6);
        for(int i=0;i<90;i++){ if(rad>most) break;
          float ang=float(i)*2.39996323+jitter*.15; vec2 tc=vUv+vec2(cos(ang),sin(ang))*px*rad;
          vec3 sc=min(pic(tc),vec3(40.)); float sz=lin(texture2D(tD,tc).r), ss=coc(sz);
          if(sz>cz) ss=clamp(ss,0.,cs*2.);
          float m=smoothstep(rad-.6,rad+.6,ss); col+=mix(col/tot,sc,m); tot+=1.; rad+=maxBlur*maxBlur/taps/rad; }
        gl_FragColor=vec4(col/tot,1.); }`,
      { tC: { value: null }, tD: { value: null }, px: { value: new THREE.Vector2() }, near: { value: .1 }, far: { value: 100 }, focus: { value: 5 }, aperture: { value: 1 }, maxBlur: { value: 18 }, tM: { value: null }, taps: { value: 110 } });
    // speed: every pixel is smeared along the way it moved since the last instant
    this.mMotion = mat(/* glsl */`
      varying vec2 vUv; uniform sampler2D tC,tD; uniform mat4 inv,prev; uniform float amount;
      vec3 pic(vec2 p){ vec3 c=texture2D(tC,p).rgb; return (c.r+c.g+c.b)<1e4?min(max(c,vec3(0.)),vec3(60.)):vec3(0.); }
      void main(){ float d=texture2D(tD,vUv).r; vec4 w=inv*vec4(vec3(vUv,d)*2.-1.,1.); vec4 q=prev*vec4(w.xyz/w.w,1.); vec2 v=(vUv-(q.xy/q.w*.5+.5))*amount; if(q.w<=0.) v=vec2(0.); float l=length(v); v*=min(1.,.07/max(l,1e-5));
        float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec3 c=vec3(0.); for(int i=0;i<14;i++) c+=pic(vUv+v*((float(i)+j)/14.-.5)); gl_FragColor=vec4(c/14.,1.); }`,
      { tC: { value: null }, tD: { value: null }, inv: { value: new THREE.Matrix4() }, prev: { value: new THREE.Matrix4() }, amount: { value: 1 } });
    this.mDown = mat(/* glsl */`
      varying vec2 vUv; uniform sampler2D tC; uniform vec2 px; uniform float first;
      vec3 s(vec2 o){ vec3 c=texture2D(tC,vUv+o*px).rgb; if(first>.5){ float l=max(max(c.r,c.g),c.b); c*=smoothstep(.55,1.6,l); c=min(c,vec3(14.)); } return c; }
      void main(){ vec3 c=s(vec2(0.))*.125;
        c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;
        c+=(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125;
        c+=(s(vec2(0,-2))+s(vec2(0,2))+s(vec2(-2,0))+s(vec2(2,0)))*.0625; gl_FragColor=vec4(c,1.); }`,
      { tC: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.mUp = mat(/* glsl */`
      varying vec2 vUv; uniform sampler2D tC,tB; uniform vec2 px;
      void main(){ vec3 c=vec3(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ float w=(x==0?2.:1.)*(y==0?2.:1.); c+=texture2D(tC,vUv+vec2(float(x),float(y))*px).rgb*w; }
        gl_FragColor=vec4(c/16.*.95+texture2D(tB,vUv).rgb,1.); }`,
      { tC: { value: null }, tB: { value: null }, px: { value: new THREE.Vector2() } });
    this.mGrade = mat(/* glsl */`
      varying vec2 vUv; uniform sampler2D tC,tB; uniform sampler2D tK; uniform float bloom,exposure,vig,time,aspect,grain,fade,keep; uniform vec3 tint;
      vec3 agx(vec3 v){
        const mat3 m=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
        v=m*v; v=clamp((log2(max(v,1e-10))+12.47393)/(4.026069+12.47393),0.,1.);
        vec3 x2=v*v,x4=x2*x2; return 15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232; }
      vec3 agxEnd(vec3 v){
        const mat3 m=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
        return m*v; }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        vec2 q=vUv-.5; float r2=dot(q*vec2(aspect,1.),q*vec2(aspect,1.));
        vec2 ca=q*r2*.0035; vec3 c=vec3(texture2D(tC,vUv+ca).r,texture2D(tC,vUv).g,texture2D(tC,vUv-ca).b);
        c+=texture2D(tB,vUv).rgb*bloom; c*=exposure*tint; if(keep>0.) c=mix(c,texture2D(tK,vUv).rgb,keep); c*=mix(1.,smoothstep(1.15,.12,r2),vig*.75);
        c=agx(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=l+(pow(c,vec3(1.22))*1.10-l)*1.14; c=agxEnd(c);
        c+=(h(vUv*917.+fract(time))-.5)*grain*(1.-.6*l); c*=fade;
        gl_FragColor=vec4(clamp(c,0.,1.),1.); }`,
      { tC: { value: null }, tB: { value: null }, bloom: { value: .1 }, exposure: { value: 1 }, vig: { value: 1 }, time: { value: 0 }, aspect: { value: 1 }, grain: { value: .03 }, fade: { value: 1 }, tK: { value: null }, keep: { value: 0 }, tint: { value: new THREE.Color(1, 1, 1) } });
    this.keep = 0; this.mKeep = mat('varying vec2 vUv; uniform sampler2D tC,tB; uniform float bloom,exposure; uniform vec3 tint; void main(){ gl_FragColor=vec4((texture2D(tC,vUv).rgb+texture2D(tB,vUv).rgb*bloom)*exposure*tint,1.); }', { tC: { value: null }, tB: { value: null }, bloom: { value: 0 }, exposure: { value: 1 }, tint: { value: new THREE.Color(1, 1, 1) } });
  }
  setSize(w, h, dpr) {
    this.w = Math.round(w * dpr); this.h = Math.round(h * dpr); this.dpr = dpr;
    this.main.setSize(this.w, this.h); this.dof.setSize(this.w, this.h); this.kept.setSize(this.w, this.h); this.keep = 0; const tw = Math.ceil(this.w / 16), th = Math.ceil(this.h / 16); this.tile.setSize(tw, th); this.wide.setSize(tw, th);
    let a = this.w, b = this.h;
    this.down.forEach((t, i) => { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); t.setSize(a, b); if (this.up[i]) this.up[i].setSize(a, b); });
  }
  /** Holds on to the picture on screen so the next place can fade in over it (set keep from 1 to 0). */
  freeze() { const u = this.mKeep.uniforms, s = this.settings; u.tC.value = this.dof.texture; u.tB.value = this.up[0].texture; u.bloom.value = s.bloom; u.exposure.value = s.exposure; u.tint.value.copy(s.tint); this.draw(this.mKeep, this.kept); this.keep = 1; }
  draw(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.qs, this.cam); }
  render(scene, camera, time, fade = 1, overlay = null) {
    const s = this.settings, r = this.r;
    r.setRenderTarget(this.main); r.render(scene, camera);
    let u = this.mDof.uniforms;
    u.tC.value = this.main.texture; u.tD.value = this.main.depthTexture; u.px.value.set(1 / this.w, 1 / this.h);
    u.near.value = camera.near; u.far.value = camera.far; u.focus.value = s.focus; u.aperture.value = s.aperture; u.maxBlur.value = s.maxBlur * this.dpr; u.taps.value = this.taps;
    if (!s.motion) { const q = this.mTile.uniforms; for (const k of ['tD', 'near', 'far', 'focus', 'aperture', 'maxBlur']) q[k].value = u[k].value; q.px.value.copy(u.px.value); this.draw(this.mTile, this.tile); this.mWide.uniforms.tC.value = this.tile.texture; this.draw(this.mWide, this.wide); u.tM.value = this.wide.texture; }
    if (s.motion) { const m = this.mMotion.uniforms; m.tC.value = this.main.texture; m.tD.value = this.main.depthTexture; m.inv.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert(); m.prev.value.copy(s.motion.prev); m.amount.value = s.motion.amount; this.draw(this.mMotion, this.dof); } else this.draw(this.mDof, this.dof);
    if (overlay) {
      overlay.traverse(o => { const v = o.material?.uniforms; if (v?.tD) { v.tD.value = this.main.depthTexture; v.res.value.set(this.w, this.h); v.nf.value.set(camera.near, camera.far); v.lens.value.set(s.focus, s.aperture, s.maxBlur * this.dpr); } });
      const ac = r.autoClear; r.autoClear = false; r.setRenderTarget(this.dof); r.render(overlay, camera); r.autoClear = ac;
    }
    if (this.front) { const ac = r.autoClear; r.autoClear = false; r.setRenderTarget(this.dof); r.render(this.front.scene, this.front.cam); r.autoClear = ac; }
    let src = this.dof; u = this.mDown.uniforms;
    this.down.forEach((t, i) => { u.tC.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = i === 0 ? 1 : 0; this.draw(this.mDown, t); src = t; });
    u = this.mUp.uniforms; src = this.down[5];
    for (let i = 4; i >= 0; i--) { u.tC.value = src.texture; u.tB.value = this.down[i].texture; u.px.value.set(1 / src.width, 1 / src.height); this.draw(this.mUp, this.up[i]); src = this.up[i]; }
    u = this.mGrade.uniforms; u.tC.value = this.dof.texture; u.tB.value = this.up[0].texture; u.bloom.value = s.bloom; u.exposure.value = s.exposure; u.vig.value = s.vignette; u.time.value = time; u.aspect.value = this.w / this.h; u.grain.value = s.grain; u.fade.value = fade; u.tK.value = this.kept.texture; u.keep.value = this.keep; u.tint.value.copy(s.tint);
    this.draw(this.mGrade, null);
  }
}

/** Soft studio-at-night surroundings used for reflections and fill light. */
export function nightEnvironment(renderer, panels, sky = '#0a1024', ground = '#05070a') {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    uniforms: { a: { value: new THREE.Color(sky) }, b: { value: new THREE.Color(ground) } },
    vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 p; uniform vec3 a,b; void main(){ gl_FragColor=vec4(mix(b,a,smoothstep(-.25,.5,p.y)),1.); }' })));
  for (const [x, y, z, w, h, col, k] of panels) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  }
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .02).texture; g.dispose();
  return t;
}

/** Fireflies and distant lights, drawn as true lens discs: sharp when in focus, wide and soft when not. */
export function lensPoints(list) {
  const n = list.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), d = new Float32Array(n * 4), c = new THREE.Color();
  list.forEach((p, i) => { pos.set(p.pos, i * 3); c.set(p.color ?? '#ffc861'); col.set([c.r, c.g, c.b], i * 3); d.set([p.seed ?? i, p.size ?? .02, p.power ?? 1, p.wander ?? 0], i * 4); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('col', new THREE.BufferAttribute(col, 3)); g.setAttribute('d', new THREE.BufferAttribute(d, 4));
  const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { gain: { value: 1 }, leak: { value: .45 }, t: { value: 0 }, tD: { value: null }, res: { value: new THREE.Vector2(1, 1) }, nf: { value: new THREE.Vector2(.1, 100) }, lens: { value: new THREE.Vector3(5, 1, 18) } },
    vertexShader: `attribute vec3 col; attribute vec4 d; uniform float t; uniform vec2 res; uniform vec3 lens; varying vec3 vc; varying float vz,vr;
      void main(){ vec3 p=position; float s=d.x*7.31; p+=d.w*vec3(sin(t*.21+s*3.)*.35+sin(t*.53+s)*.12,sin(t*.27+s*2.)*.28,cos(t*.19+s*5.)*.3);
        float pulse=d.w>0.?.08+pow(.5+.5*sin(t*(.6+fract(s)*.7)+s*9.),3.):1.;
        vec4 mv=modelViewMatrix*vec4(p,1.); vz=-mv.z; gl_Position=projectionMatrix*mv;
        float own=d.y*projectionMatrix[1][1]*res.y*.5/vz, blur=min(abs(1./lens.x-1./vz)*lens.y,1.)*lens.z;
        float r=sqrt(own*own+blur*blur)+1.2; vr=blur/r; gl_PointSize=2.*r; float e=max(own*own,.6)/(r*r);
        vc=col*d.z*pulse*pow(e,.62)*5.5; if(vz<.1) gl_PointSize=0.; }`,
    fragmentShader: `varying vec3 vc; varying float vz,vr; uniform sampler2D tD; uniform vec2 res,nf; uniform vec3 lens; uniform float leak,gain;
      void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; float z=texture2D(tD,gl_FragCoord.xy/res).r; z=nf.x*nf.y/(nf.y-z*(nf.y-nf.x)); float hide=z<vz?(abs(z-lens.x)<1.1?0.:leak):1.; if(hide<=0.) discard;
        float soft=exp(-r*r*4.5), disc=smoothstep(1.,.90,r)*(.72+.45*smoothstep(.55,.95,r)); gl_FragColor=vec4(vc*gain*hide*mix(soft*1.6,disc,smoothstep(.35,.85,vr)),1.); }` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
}
