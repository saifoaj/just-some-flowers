import * as THREE from 'three';
import { petalMesh, petalUniforms, dewMesh } from './petal.js';

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const lerp = (a, b, t) => a + (b - a) * t;

export const TULIP_COLOURS = {
  pink:   { c0: '#efe7bd', c1: '#d9527f', c2: '#f3bccb', c3: '#b02a5c' },
  lilac:  { c0: '#eee9d2', c1: '#9a74b8', c2: '#d6c3e2', c3: '#6a4590' },
  cream:  { c0: '#e6e6a4', c1: '#f3e3c8', c2: '#fff6e6', c3: '#e8bfa0' },
  blue:   { c0: '#ece9d8', c1: '#7f83b8', c2: '#c0c6e2', c3: '#555a96' },
  magenta:{ c0: '#f4e2a8', c1: '#c81e8a', c2: '#f08cc6', c3: '#7d0b5a' },
};

export function stem(points, r0, r1, color) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, 60, 1, 16, false);
  const pos = g.attributes.position, nor = g.attributes.normal, v = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.floor(i / 17) / 60, r = lerp(r0, r1, t);
    v.fromBufferAttribute(pos, i); n.fromBufferAttribute(nor, i);
    v.addScaledVector(n, r - 1 + Math.sin(t * 50 + n.x * 3) * .0015); pos.setXYZ(i, v.x, v.y, v.z);
  }
  const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color, roughness: .48, sheen: .4, sheenColor: '#b8d890', sheenRoughness: .4, clearcoat: .15, clearcoatRoughness: .5 }));
  m.castShadow = m.receiveShadow = true;
  return m;
}

export function makeTulip({ seed = 1, colour = 'pink', detail = 1, dew = 70, leaves = true, stemLength = 3.4 } = {}) {
  const rnd = rng(seed * 977), group = new THREE.Group(), head = new THREE.Group();
  const petals = [];
  for (let i = 0; i < 6; i++) {
    const inner = i < 3, j = (n) => (rnd() - .5) * n;
    petals.push({
      closed: [1.34, inner ? -.06 : -.02, inner ? -.66 : -.60, .02 + j(.05)],
      open:   [1.44 + j(.05), (inner ? .10 : .17) + j(.08), (inner ? -.24 : -.12) + j(.12), (inner ? .16 : .34) + j(.22)],
      shape:  [(inner ? 1.10 : 1.06) + j(.06), (inner ? .43 : .47) + j(.03), .5, rnd()],
      place:  [(i % 3) * Math.PI * 2 / 3 + (inner ? Math.PI / 3 : 0) + j(.12), inner ? .045 : .06, inner ? .012 : 0, inner ? .12 : 0],
      extra:  [.02, .16, .05, .085],
    });
  }
  const u = petalUniforms({ ...TULIP_COLOURS[colour], profile: [.50, .56, .36, 0], crease: .045, glow: 1.0, ao: .16 });
  const mesh = petalMesh('tulip', petals, u, { roughness: .42, sheen: .55, sheenRoughness: .35, sheenColor: new THREE.Color(TULIP_COLOURS[colour].c2), clearcoat: .12, clearcoatRoughness: .45 }, Math.round(40 * detail), Math.round(60 * detail));
  head.add(mesh);
  if (dew) head.add(dewMesh(petals, u, dew * 2, rnd, new THREE.Color(TULIP_COLOURS[colour].c1).lerp(new THREE.Color('#fff'), .18), .0105));

  if (detail > .5) {
    const anther = new THREE.MeshPhysicalMaterial({ color: '#1c0f24', roughness: .85, sheen: 1, sheenColor: '#7a5a8c' });
    const fil = new THREE.MeshPhysicalMaterial({ color: '#e9e2a8', roughness: .6 });
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + .3, g = new THREE.Group();
      const f = new THREE.Mesh(new THREE.CylinderGeometry(.009, .016, .24, 8), fil); f.position.y = .12;
      const an = new THREE.Mesh(new THREE.CapsuleGeometry(.021, .13, 6, 12), anther); an.position.y = .30; an.scale.z = .6;
      g.add(f, an); g.position.set(Math.cos(a) * .07, .02, Math.sin(a) * .07); g.rotation.set(Math.sin(a) * .28, -a, -Math.cos(a) * .28);
      g.traverse(o => { o.castShadow = true; }); head.add(g);
    }
    const pis = new THREE.Mesh(new THREE.CapsuleGeometry(.045, .26, 8, 16), new THREE.MeshPhysicalMaterial({ color: '#b9cf7a', roughness: .5 }));
    pis.position.y = .18; head.add(pis);
    for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(.036, 14, 10), new THREE.MeshPhysicalMaterial({ color: '#efe9a6', roughness: .7 })); const a = i * 2.094; l.position.set(Math.cos(a) * .034, .355, Math.sin(a) * .034); l.scale.y = .6; head.add(l); }
  }
  const bend = (rnd() < .5 ? -1 : 1) * (.25 + rnd() * .3);
  group.add(head, stem([[bend, -stemLength, .1], [bend * .55, -stemLength * .62, .05], [bend * .12, -stemLength * .28, 0], [0, .03, 0]], .052, .044, '#4c8250'));

  const uniforms = [u];
  if (leaves) {
    const lv = [], n = 3;
    for (let i = 0; i < n; i++) {
      const L = lerp(2.9, 2.0, i / n) + rnd() * .3;
      lv.push({ closed: [.5, .1, .1, 0], open: [.42, .12 + rnd() * .12, .5 + rnd() * .5, .35], shape: [L, .30 - i * .03, .45, rnd()],
        place: [i * 2.3 + seed + .4, .05, -stemLength + .1 + i * .35, 0], extra: [.6, .6, .02, .07] });
    }
    const lu = petalUniforms({ c0: '#9fc27c', c1: '#2f5f3a', c2: '#5d8f58', c3: '#a8c98c', profile: [.36, .8, .5, 0], crease: .12, glow: .7, ao: .5 });
    const lm = petalMesh('leaf', lv, lu, { roughness: .5, clearcoat: .2, clearcoatRoughness: .4 }, Math.round(20 * detail) + 4, Math.round(70 * detail) + 8);
    lm.position.x = bend * .8; group.add(lm); uniforms.push(lu);
  }
  return { group, head, uniforms, seed };
}

export function makeRose({ seed = 3, detail = 1, dew = 110, bare = false } = {}) {
  const rnd = rng(seed * 613), group = new THREE.Group(), head = new THREE.Group(), petals = [], N = 44;
  const cols = { c0: '#b98a5a', c1: '#9c0d2c', c2: '#cf2f52', c3: '#3d0212' };
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), j = (n) => (rnd() - .5) * n;
    const f1 = Math.pow(f, 1.25), f2 = Math.pow(f, 1.7);
    petals.push({
      closed: [lerp(.55, 1.25, f), lerp(.0, .02, f), lerp(-.34, -.66, f), .0],
      open:   [lerp(.5, 1.50, f) + j(.06), lerp(-.03, .84, f1) + j(.12), lerp(-.20, .92, f2) + j(.18), lerp(.42, 1.35, f) + j(.25)],
      shape:  [lerp(.56, .98, Math.pow(f, .7)) + j(.07), lerp(.30, .60, Math.pow(f, .7)) + j(.05), lerp(.3, .70, f), rnd()],
      place:  [i * 2.39996 + j(.25), lerp(.012, .11, f), lerp(.16, 0, f), (1 - f) * .42],
      extra:  [0, lerp(.0, .50, f), lerp(.03, .26, f), lerp(.008, .062, f)],
    });
  }
  const u = petalUniforms({ ...cols, profile: [.60, .56, .46, 0], crease: .012, spiral: .062, glow: .8, ao: .035, aoReach: .96, vein: 1.0 });
  head.add(petalMesh('rose', petals, u, { roughness: .66, sheen: .8, sheenRoughness: .42, sheenColor: new THREE.Color('#e0506e') }, Math.round(30 * detail), Math.round(40 * detail)));
  if (dew) head.add(dewMesh(petals.slice(14), u, dew * 2, rnd, new THREE.Color('#d4385a'), .0105));

  const green = { c0: '#a9c48a', c1: '#21472a', c2: '#3f6d3c', c3: '#6b3b35' };
  const sep = [];
  for (let i = 0; i < 5; i++) sep.push({ closed: [1.2, .0, -.3, 0], open: [1.6, 2.0, 2.5, .5], shape: [.62, .1, .2, rnd()], place: [i * 1.2566, .07, -.02, 0], extra: [.3, .7, 0, .08] });
  const su = petalUniforms({ ...green, profile: [.25, .9, .6, 0], crease: .1, glow: .5, ao: .6 });
  head.add(petalMesh('leaf', sep, su, { roughness: .6 }, 10, 24));
  const hip = new THREE.Mesh(new THREE.SphereGeometry(.12, 24, 16), new THREE.MeshPhysicalMaterial({ color: '#4d7a3c', roughness: .5 }));
  hip.position.y = -.07; hip.scale.y = 1.15; head.add(hip);

  const pts = [[.25, -3.6, .1], [.12, -2.2, .06], [-.05, -1.0, 0], [0, -.1, 0]];
  group.add(head, stem(pts, .06, .05, '#47703a'));
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  const thorn = new THREE.ConeGeometry(.035, .13, 10); thorn.translate(0, .06, 0);
  const tm = new THREE.MeshPhysicalMaterial({ color: '#7d3b34', roughness: .45 });
  for (let i = 0; i < 9; i++) { const t = .15 + i * .085, a = i * 2.4, p = curve.getPoint(t), m = new THREE.Mesh(thorn, tm); m.position.set(p.x + Math.cos(a) * .04, p.y, p.z + Math.sin(a) * .04); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a), -.25, Math.sin(a)).normalize()); m.scale.z = .55; m.castShadow = true; group.add(m); }

  const uniforms = [u, su]; if (bare) return { group, head, uniforms, seed };
  const lu = petalUniforms({ ...green, c0: '#8fb274', profile: [.42, .72, .25, .10], crease: .16, glow: .8, ao: .8 }); uniforms.push(lu);
  for (const [t, a, s] of [[.80, .5, 1], [.66, 2.9, 1.1], [.5, 5.0, 1.2], [.36, 1.6, 1.2]]) {
    const p = curve.getPoint(t), g = new THREE.Group(), lf = [];
    const add = (az, y, L) => lf.push({ closed: [.2, .5, .7, 0], open: [az ? 1.35 : .1, az ? 1.35 : .25, az ? 1.7 : .55, .3], shape: [L, L * .36, .5, rnd()], place: [az || .0, .01, y, 0], extra: [.75, .75, 0, .07] });
    add(0, .62, .66); add(Math.PI / 2, .56, .52); add(-Math.PI / 2, .56, .52); add(Math.PI / 2, .28, .44); add(-Math.PI / 2, .28, .44);
    g.add(petalMesh('roseLeaf', lf, lu, { roughness: .42, clearcoat: .35, clearcoatRoughness: .35 }, 20, 52));
    g.add(stem([[0, 0, 0], [0, .3, 0], [0, .64, 0]], .018, .012, '#5c7d42'));
    g.position.copy(p); g.rotation.set(0, -a, -1.05, 'YXZ'); g.scale.setScalar(s); group.add(g);
  }
  return { group, head, uniforms, seed };
}
