import * as THREE from 'three';
import { petalMesh, petalUniforms, SWAY } from './petal.js';
import { facing } from './species.js';
import { lerp } from './flowers.js';

const rgb = (c) => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };

/** One stem with two leaves, a unit tall; the graphics card stretches and bends it for every tulip. */
function stalk() {
  const pos = [], nor = [], col = [], idx = [], S = 7, R = 5, green = new THREE.Color('#4c8250'), leaf = new THREE.Color('#2f6a3f'), edge = new THREE.Color('#7fae6c');
  for (let j = 0; j <= S; j++) for (let i = 0; i < R; i++) { const a = i / R * 6.2832, r = lerp(.0042, .0034, j / S); pos.push(Math.cos(a) * r, j / S, Math.sin(a) * r); nor.push(Math.cos(a), 0, Math.sin(a)); col.push(green.r, green.g, green.b, 0); }
  for (let j = 0; j < S; j++) for (let i = 0; i < R; i++) { const a = j * R + i, b = j * R + (i + 1) % R; idx.push(a, a + R, b, b, a + R, b + R); }
  for (const [az, L, w, out] of [[.4, .82, .021, .085], [2.9, .66, .018, .10], [5.0, .5, .015, .08]]) { const at = pos.length / 3, c = Math.cos(az), s = Math.sin(az);
    for (let j = 0; j <= 7; j++) for (const u of [-1, 0, 1]) { const v = j / 7, r = .004 + out * Math.pow(v, 1.7), hw = w * Math.pow(Math.sin(Math.PI * Math.min(.985, .16 + v * .84)), .8), up = L * v * (1 - .16 * v * v); pos.push(c * (r - (u ? 0 : .006)) - s * u * hw, up, s * (r - (u ? 0 : .006)) + c * u * hw); const n = new THREE.Vector3(c * .85 - s * u * .45, .35, s * .85 + c * u * .45).normalize(); nor.push(n.x, n.y, n.z); const k = u ? edge : leaf, m = .55 + .45 * v; col.push(k.r * m, k.g * m, k.b * m, 1); }
    for (let j = 0; j < 7; j++) for (let i = 0; i < 2; i++) { const a = at + j * 3 + i; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } }
  return { pos, nor, col, idx };
}
const STALK = /* glsl */`attribute vec4 aBase; attribute vec4 aTop; attribute vec4 aLife; attribute vec4 aHue; varying vec4 vHue; uniform float uTime; ${SWAY}
  vec3 stalkAt(vec3 p){ float gk=grown(aLife.xy), up=risen(gk), h=aBase.w*up, y=p.y; float c=cos(aLife.w), s=sin(aLife.w); vec2 q=mat2(c,s,-s,c)*p.xz*aTop.z*mix(.4,1.,up);
    vec2 b=(aTop.xy+swayAt(aBase.xz+aTop.xy,aBase.w*up,uTime))*y*y; return gk<=0.?aBase.xyz:aBase.xyz+vec3(q.x+b.x,y*h,q.y+b.y); }`;

/**
 * Many tulips in two draw calls. list: { x, y, z, h, s, col, birth, dur, tilt, az, rise }
 * rise false: the head appears where it will stay (it arrived by air) and only the stem fills in below it.
 */
export function tulipCrowd(list, rnd, { nu = 7, nv = 10, steps = 9, shadow = true } = {}) {
  const petals = [], n = list.length, base = new Float32Array(n * 4), top = new Float32Array(n * 4), life = new Float32Array(n * 4), hue = new Float32Array(n * 4);
  list.forEach((t, i) => {
    const az = t.az ?? rnd() * 6.283, tilt = t.tilt ?? rnd() * .28, dx = Math.cos(az) * tilt * t.h * .55, dz = Math.sin(az) * tilt * t.h * .55, quat = facing(Math.cos(az) * tilt, 1, Math.sin(az) * tilt, rnd() * 6.283), tint = [...rgb(t.col), 1], wide = .86 + rnd() * .3, seed = rnd();
    for (let k = 0; k < 6; k++) { const inner = k < 3, j = (m) => (rnd() - .5) * m; petals.push({ closed: [1.34, inner ? -.06 : -.02, inner ? -.66 : -.60, .02], open: [1.44 + j(.05), ((inner ? .06 : .12) + j(.08)) * wide, (inner ? -.30 : -.20) + j(.12), (inner ? .16 : .30) + j(.22)], shape: [(inner ? 1.10 : 1.06) + j(.06), (inner ? .43 : .47) + j(.03), .5, seed + k * .13], place: [(k % 3) * 2.0944 + (inner ? 1.0472 : 0) + j(.12), inner ? .045 : .06, inner ? .012 : 0, inner ? .12 : 0], extra: [.02, .16, .05, .085], quat, off: [t.x + dx, t.y + t.h, t.z + dz, t.s], life: [t.birth, t.dur, t.rise === false ? .0001 : t.h, 0], tint }); }
    base.set([t.x, t.y, t.z, t.h], i * 4); top.set([dx, dz, t.s / .06, 0], i * 4); life.set([t.birth, t.dur, 0, rnd() * 6.283], i * 4); hue.set([...tint.slice(0, 3), rnd()], i * 4);
  });
  const u = petalUniforms({ c0: '#fbf3cf', c1: '#c4bcc0', c2: '#ffffff', c3: '#86707c', profile: [.50, .56, .36, 0], crease: .045, glow: 1.05, ao: .18 });
  const heads = petalMesh('tulip', petals, u, { roughness: .45, sheen: .4, sheenRoughness: .4 }, nu, nv, steps);
  const g = new THREE.InstancedBufferGeometry(), k = stalk(); g.setAttribute('position', new THREE.Float32BufferAttribute(k.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(k.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(k.col, 4)); g.setIndex(k.idx); g.instanceCount = n;
  for (const [name, arr] of [['aBase', base], ['aTop', top], ['aLife', life], ['aHue', hue]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(arr, 4));
  const patch = (m) => { m.onBeforeCompile = (s) => { for (const key of ['uTime', 'uWave', 'uPull']) s.uniforms[key] = u[key]; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${STALK}`).replace('#include <begin_vertex>', 'vHue=aHue; vec3 transformed=stalkAt(position);'); if (m.isMeshStandardMaterial) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.a=1.;'); }; m.customProgramCacheKey = () => 'stalk'; return m; };
  const stems = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: THREE.DoubleSide }))); stems.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide })); stems.frustumCulled = false;
  const group = new THREE.Group(); group.add(heads, stems); heads.castShadow = stems.castShadow = shadow; heads.receiveShadow = stems.receiveShadow = true;
  // a slower machine draws fewer of them
  return { group, u, count: n, thin(k) { heads.geometry.instanceCount = Math.ceil(n * k) * 6; g.instanceCount = Math.ceil(n * k); } };
}
