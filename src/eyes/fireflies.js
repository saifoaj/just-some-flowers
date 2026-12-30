import * as THREE from 'three';

const N = 640;
/** One swarm of fireflies that can wander, draw a pair of eyes, lead as a single light, or gather where she looks. */
export class Fireflies {
  constructor() {
    this.x = new Float32Array(N); this.y = new Float32Array(N); this.vx = new Float32Array(N); this.vy = new Float32Array(N); this.b = new Float32Array(N); this.s = new Float32Array(N); this.aspect = 1.6; this.mode = 'wander'; this.count = 0; this.level = 0; this.at = [0, 0];
    for (let i = 0; i < N; i++) { this.s[i] = Math.random(); this.x[i] = (Math.random() * 2 - 1) * 1.8; this.y[i] = (Math.random() * 2 - 1); }
    const g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(N * 3), 3); this.dat = new THREE.BufferAttribute(new Float32Array(N * 2), 2); g.setAttribute('position', this.pos); g.setAttribute('d', this.dat);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: { value: 800 } },
      vertexShader: 'attribute vec2 d; uniform float px; varying float b; void main(){ b=d.x; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); gl_PointSize=max(2.,d.y*px); }',
      fragmentShader: 'varying float b; void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; float core=exp(-r*r*26.), halo=exp(-r*r*4.5)*(1.-r); gl_FragColor=vec4((vec3(1.,.92,.62)*core*7.+vec3(1.,.56,.20)*halo*.8)*b,1.); }' });
    this.scene = new THREE.Scene(); const p = new THREE.Points(g, this.mat); p.frustumCulled = false; this.scene.add(p); this.cam = new THREE.OrthographicCamera(-1.6, 1.6, 1, -1, -1, 1);
  }
  size(w, h, dpr) { this.aspect = w / h; Object.assign(this.cam, { left: -this.aspect, right: this.aspect }); this.cam.updateProjectionMatrix(); this.mat.uniforms.px.value = h * dpr; }
  /** draw: result of eyeDrawing() */
  eyes(draw) {
    const T = this.targets = []; const along = (pts, n, closed) => { const m = closed ? pts.length : pts.length - 1; for (let i = 0; i < n; i++) { const f = i / n * m, k = Math.floor(f), a = pts[k], b = pts[(k + 1) % pts.length], u = f - k; T.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 1]); } };
    for (const e of draw) { along(e.ring, 118, true); along(e.brow, 44, false); const shut = e.open < .14 ? 0 : 1; for (let i = 0; i < 54; i++) { const a = i / 54 * 6.283; T.push([e.iris[0] + Math.cos(a) * e.r, e.iris[1] + Math.sin(a) * e.r, shut * .9]); } for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26) * e.r * .42; T.push([e.iris[0] + Math.cos(a) * r, e.iris[1] + Math.sin(a) * r, shut * 1.25]); }
      // lashes fan out from the upper lid
      const lid = e.ring.slice(9), cx = (e.ring[0][0] + e.ring[8][0]) / 2, cy = Math.min(...e.ring.map(q => q[1])) - .10; for (let i = 0; i < 13; i++) { const f = i / 12 * (lid.length - 1), k = Math.min(lid.length - 2, Math.floor(f)), u = f - k, x = lid[k][0] + (lid[k + 1][0] - lid[k][0]) * u, y = lid[k][1] + (lid[k + 1][1] - lid[k][1]) * u, d = Math.hypot(x - cx, y - cy) || 1; for (let j = 1; j <= 6; j++) T.push([x + (x - cx) / d * j * .0125, y + (y - cy) / d * j * .0125, .85 - j * .10]); } }
  }
  update(t, dt) {
    const eyes = this.mode === 'eyes' && this.targets, ax = this.at[0] * this.aspect, ay = -this.at[1];
    for (let i = 0; i < N; i++) {
      const s = this.s[i], p1 = t * (.35 + s * .5) + s * 60; let tx, ty, k, c, b, size = .030 + s * .018;
      const twinkle = .18 + .82 * Math.pow(.5 + .5 * Math.sin(t * (1.1 + s * 1.7) + s * 90), 2);
      if (eyes && i < this.targets.length) { const q = this.targets[i]; tx = q[0] + Math.sin(p1 * 5) * .004; ty = q[1] + Math.cos(p1 * 6) * .004; k = 30 + s * 34; c = 8.5; b = q[2] * (.62 + .3 * twinkle); size = .021; }
      else if (this.mode === 'lead' && i === 0) { tx = ax; ty = ay; k = 60; c = 14; b = 2.4; size = .085; }
      else if (this.mode === 'gaze' && i < 210) { const a = s * 40 + t * (.5 + s * 1.3) * (i % 2 ? 1 : -1), r = .11 + .27 * Math.pow((i * .618) % 1, .8); tx = ax + Math.cos(a) * r; ty = ay + Math.sin(a * 1.13) * r * .85; k = 7 + s * 9; c = 4.6; b = (.10 + .62 * twinkle) * (i < 120 ? 1 : .35); size *= .8; }
      else { tx = this.x[i] + Math.sin(p1 * 1.7 + s * 9) * .5; ty = this.y[i] + Math.cos(p1 * 1.3 + s * 5) * .4; k = .55; c = 1.6; b = i < 90 ? twinkle * .75 : 0; if (this.mode === 'lead') b *= .10; if (Math.abs(this.x[i]) > this.aspect * 1.05) tx = 0; if (Math.abs(this.y[i]) > 1.05) ty = 0; }
      if (this.mode === 'gone') b = 0;
      this.vx[i] += ((tx - this.x[i]) * k - this.vx[i] * c) * dt; this.vy[i] += ((ty - this.y[i]) * k - this.vy[i] * c) * dt; this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt; this.b[i] += (b * this.level - this.b[i]) * (1 - Math.exp(-dt * (this.mode === 'gone' ? 9 : 4)));
      this.pos.setXYZ(i, this.x[i], this.y[i], 0); this.dat.setXY(i, this.b[i], size);
    }
    this.pos.needsUpdate = this.dat.needsUpdate = true;
  }
}
