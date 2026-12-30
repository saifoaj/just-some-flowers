import * as THREE from 'three';
import { petalMesh, petalUniforms, dewMesh } from './petal.js';
import { rng, lerp, stem, makeRose, makeTulip } from './flowers.js';

const Y = new THREE.Vector3(0, 1, 0), q0 = new THREE.Quaternion();
export const facing = (x, y, z, spin = 0) => { q0.setFromUnitVectors(Y, new THREE.Vector3(x, y, z).normalize()); if (spin) q0.multiply(new THREE.Quaternion().setFromAxisAngle(Y, spin)); return q0.toArray(); };
const phys = (color, roughness = .6, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, ...o });
const hex = (c) => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };
const GREEN = { c0: '#a9c48a', c1: '#24502f', c2: '#477a42', c3: '#7fa765' };
/** The colours in the first bouquet. */
export const BOUQUET = ['#f2a5bd', '#e86fa6', '#d93f97', '#f6c3cf', '#b58bd6', '#8f7fd8', '#7f93e0', '#a9b8ea', '#f7ead2', '#f4c7a4', '#ee8fb0', '#c86fc0'];

function leafSpray(group, list, rnd, kind = 'roseLeaf', cols = GREEN, prof = [.42, .72, .25, .06]) {
  const lu = petalUniforms({ ...cols, profile: prof, crease: .14, glow: .75, ao: .8 });
  const lv = list.map(([x, y, z, az, L, lean]) => ({ closed: [.3, .5, .7, 0], open: [lean * .7, lean, lean + .5, .3], shape: [L, L * .30, .5, rnd()], place: [az, .02, 0, 0], extra: [.7, .7, 0, .06], off: [x, y, z, 1] }));
  const m = petalMesh(kind, lv, lu, { roughness: .45, clearcoat: .3, clearcoatRoughness: .4 }, 16, 40); group.add(m); return lu;
}

export function makePeony({ seed = 5, detail = 1, dew = 60, bare = false } = {}) {
  const rnd = rng(seed * 331), group = new THREE.Group(), head = new THREE.Group(), N = 72, petals = [];
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), j = (n) => (rnd() - .5) * n, guard = f > .84;
    petals.push({
      closed: [lerp(.6, 1.35, f), .0, lerp(-.4, -.7, f), 0],
      open: guard ? [1.5 + j(.05), .72 + j(.15), .42 + j(.2), .2 + j(.3)] : [lerp(.55, 1.36, f) + j(.3), lerp(.05, .52, f) + j(.35), lerp(-.1, .10, f) + j(.5), .1 + j(.5)],
      shape: [guard ? 1.02 : lerp(.62, .92, Math.pow(f, .6)) + j(.14), guard ? .60 : lerp(.20, .40, f) + j(.08), .55, rnd()],
      place: [i * 2.39996 + j(.4), lerp(.01, .12, f), lerp(.12, 0, f), (1 - f) * .35], extra: [0, .25, guard ? .02 : .06, guard ? .07 : .19],
    });
  }
  const u = petalUniforms({ c0: '#efe0c0', c1: '#e58fa9', c2: '#f9dde2', c3: '#b9476c', profile: [.62, .52, .40, 0], crease: .02, spiral: .03, glow: 1.0, ao: .06, aoReach: .92 });
  head.add(petalMesh('rose', petals, u, { roughness: .6, sheen: .7, sheenRoughness: .4, sheenColor: new THREE.Color('#ffd5de') }, Math.round(20 * detail), Math.round(28 * detail)));
  if (dew) head.add(dewMesh(petals.slice(50), u, dew, rnd, new THREE.Color('#f0b3c3'), .011));
  const sm = stem([[-.2, -3.6, 0], [-.1, -1.8, .05], [0, -.05, 0]], .06, .05, '#5a7d45'); group.add(head, sm); if (bare) return { group, head, uniforms: [u], seed };
  const lu = leafSpray(group, [[-.05, -.75, .02, .4, 1.2, 1.0], [-.06, -.9, .02, 2.6, 1.3, 1.1], [-.09, -1.5, .04, 4.4, 1.5, 1.0], [-.1, -1.8, .04, 1.2, 1.5, 1.1]], rnd, 'leaf', GREEN, [.42, .85, .2, 0]);
  return { group, head, uniforms: [u, lu], seed };
}

export function makeLily({ seed = 2, detail = 1, dew = 50, bare = false } = {}) {
  const rnd = rng(seed * 71), group = new THREE.Group(), head = new THREE.Group(), petals = [];
  for (let i = 0; i < 6; i++) { const inner = i < 3, j = (n) => (rnd() - .5) * n;
    petals.push({ closed: [.42, .10, -.16, 0], open: [.55 + j(.05), .80 + j(.1), 1.75 + j(.15), .75 + j(.25)], shape: [1.42 + j(.06), inner ? .33 : .235, .6, rnd()], place: [(i % 3) * 2.0944 + (inner ? 1.0472 : 0) + j(.08), inner ? .035 : .05, 0, inner ? .06 : 0], extra: [.15, .55, .05, inner ? .10 : .05] }); }
  const u = petalUniforms({ c0: '#a9c25e', c1: '#d6447e', c2: '#fbf0f0', c3: '#7a0f33', profile: [.46, .80, .30, 0], crease: .10, glow: 1.05, ao: .22 });
  head.add(petalMesh('lily', petals, u, { roughness: .45, sheen: .4, sheenRoughness: .4, sheenColor: new THREE.Color('#ffe6ee'), clearcoat: .1 }, Math.round(28 * detail), Math.round(64 * detail)));
  if (dew) head.add(dewMesh(petals, u, dew, rnd, new THREE.Color('#e9a3bd'), .011));
  const fil = phys('#cfe0a0', .5), an = phys('#8a3210', .9, { sheen: 1, sheenColor: '#d07a3a' }), st = new THREE.Group(); head.add(st);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + .5, c = new THREE.CatmullRomCurve3([new THREE.Vector3(0, .05, 0), new THREE.Vector3(Math.cos(a) * .10, .55, Math.sin(a) * .10), new THREE.Vector3(Math.cos(a) * .30, .98, Math.sin(a) * .30)]); st.add(new THREE.Mesh(new THREE.TubeGeometry(c, 20, .012, 8), fil)); const m = new THREE.Mesh(new THREE.CapsuleGeometry(.03, .16, 6, 12), an); m.position.set(Math.cos(a) * .31, 1.0, Math.sin(a) * .31); m.rotation.set(0, -a, 1.35, 'YXZ'); st.add(m); }
  st.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(.02, .6, 0), new THREE.Vector3(.06, 1.12, .02)]), 20, .018, 8), fil)); const tip = new THREE.Mesh(new THREE.SphereGeometry(.045, 14, 10), phys('#7b4a68', .4)); tip.position.set(.06, 1.13, .02); st.add(tip); st.traverse(o => { o.castShadow = true; });
  const extra = (u2) => { const o = u2; st.scale.setScalar(.35 + .65 * THREE.MathUtils.smoothstep(o, .25, .8)); st.visible = o > .2; };
  group.add(head, stem([[.1, -3.6, -.4], [.05, -1.6, -.35], [0, -.35, -.22], [0, 0, 0]], .055, .04, '#5f8a4a')); if (bare) return { group, head, uniforms: [u], seed, extra };
  const L = []; for (let i = 0; i < 16; i++) L.push([.05, -.9 - i * .16, -.34, i * 2.4, .95 + rnd() * .3, .9]);
  return { group, head, uniforms: [u, leafSpray(group, L, rnd, 'leaf', GREEN, [.36, .9, .3, 0])], seed, extra };
}

export function makeOrchid({ seed = 3, detail = 1 } = {}) {
  const rnd = rng(seed * 191), group = new THREE.Group(), head = new THREE.Group(), petals = [], lips = [];
  const arch = new THREE.CatmullRomCurve3([[1.5, -3.8, -.3], [1.25, -1.6, -.3], [.75, .35, -.2], [-.05, .78, -.05], [-.85, .42, .05], [-1.25, -.10, .1]].map(p => new THREE.Vector3(...p)));
  const col = phys('#f4e6ee', .4), cols = new THREE.Group(); head.add(cols);
  for (let k = 0; k < 7; k++) {
    const t = .50 + k * .078, p = arch.getPoint(t), s = lerp(.86, .52, k / 6), side = k % 2 ? 1 : -1, quat = facing((rnd() - .5) * .35 + side * .12, .10 + (rnd() - .5) * .15, 1), off = [p.x + side * .20, p.y - .22 * s, p.z + .26, s], d = k / 6 * .35;
    // spin so that the wide petals sit left and right
    const qq = new THREE.Quaternion().fromArray(quat), up = new THREE.Vector3(1, 0, 0).applyQuaternion(qq), want = Math.atan2(up.y, up.x); const Q = qq.multiply(new THREE.Quaternion().setFromAxisAngle(Y, want)).toArray();
    const add = (az, L, w, z, o) => petals.push({ closed: [1.1, -.1, -.9, 0], open: [1.42, 1.5, 1.62, o ?? .1], shape: [L, w, .8, rnd()], place: [az, .03, z, d], extra: [.1, .92, .02, .05], quat: Q, off });
    add(Math.PI / 2, .60, .23, -.02); add(-Math.PI / 2 + .62, .58, .21, -.02); add(-Math.PI / 2 - .62, .58, .21, -.02); add(.12, .62, .44, .02); add(Math.PI - .12, .62, .44, .02);
    const lip = (az, L, w, a, b, c) => lips.push({ closed: [.5, -.2, -.6, 0], open: [a, b, c, .3], shape: [L, w, .2, rnd()], place: [az, .02, .03, d], extra: [.2, .3, .1, .1], quat: Q, off }); lip(-Math.PI / 2, .34, .15, 1.0, .55, 1.2); lip(-Math.PI / 2 + 1.1, .20, .10, .9, .2, -.2); lip(-Math.PI / 2 - 1.1, .20, .10, .9, .2, -.2);
    const c = new THREE.Mesh(new THREE.SphereGeometry(.055 * s, 14, 10), col); c.position.set(off[0], off[1], off[2]).add(new THREE.Vector3(0, .10 * s, .06 * s).applyQuaternion(new THREE.Quaternion().fromArray(Q))); cols.add(c);
  }
  const u = petalUniforms({ c0: '#f3d06a', c1: '#d873b4', c2: '#fbeef6', c3: '#a82a7e', profile: [.60, .52, .30, 0], crease: .03, glow: 1.0, ao: .55 }), ul = petalUniforms({ c0: '#f6c93c', c1: '#b01268', c2: '#e0409a', c3: '#5e0538', profile: [.55, .6, .5, 0], glow: 1, ao: .6 });
  head.add(petalMesh('orchid', petals, u, { roughness: .42, sheen: .6, sheenRoughness: .35, sheenColor: new THREE.Color('#ffe4f4') }, Math.round(22 * detail), Math.round(28 * detail)), petalMesh('orchid', lips, ul, { roughness: .4, clearcoat: .3 }, 14, 18));
  const pts = arch.getPoints(24).map(p => [p.x, p.y, p.z]); group.add(head, stem(pts, .042, .018, '#55683a'));
  return { group, head, uniforms: [u, ul], both: true, seed, still: true };
}

export function makeHydrangea({ seed = 4, detail = 1, n = 170, hue = 0, bare = false } = {}) {
  const rnd = rng(seed * 57), group = new THREE.Group(), head = new THREE.Group(), petals = [], tones = [['#7d8fe0', '#9db1f0', '#a58fe0', '#c3a5ea'], ['#e79ac0', '#f3bfd4', '#d58fd0', '#f7d5dc'], ['#e9efe0', '#f7f4e6', '#dfe8c4', '#f3ead2']][hue];
  for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * 1.42, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, R = .74 + (rnd() - .5) * .10, nx = Math.cos(a) * r, nz = Math.sin(a) * r, quat = facing(nx + (rnd() - .5) * .5, y + (rnd() - .5) * .5, nz + (rnd() - .5) * .5, rnd() * 6), tint = [...hex(tones[Math.floor((.5 + .5 * Math.sin(nx * 2.4 + y * 2) * .8 + (rnd() - .5) * .5) * 3.99) & 3]), 1], d = rnd() * .3;
    for (let k = 0; k < 4; k++) petals.push({ closed: [.9, -.1, -.8, 0], open: [1.35, 1.36, 1.55, 0], shape: [.205, .125, .3, rnd()], place: [k * 1.5708, .008, 0, d], extra: [.2, .85, 0, .06], quat, off: [nx * R, y * R * .86, nz * R, .85 + rnd() * .3], tint }); }
  const u = petalUniforms({ c0: '#dfe6b0', c1: '#dcdcdc', c2: '#ffffff', c3: '#8888aa', profile: [.62, .5, .35, 0], crease: .05, glow: .95, ao: .5 });
  head.add(petalMesh('small', petals, u, { roughness: .6, sheen: .4, sheenRoughness: .5 }, detail > .6 ? 8 : 4, detail > .6 ? 10 : 5, 8)); const core = new THREE.Mesh(new THREE.SphereGeometry(.60, 28, 18), phys(['#3c5a3e', '#55613c', '#6d7a4a'][hue], .9)); core.scale.y = .8; head.add(core);
  const extra = (o) => { head.scale.setScalar(.34 + .66 * THREE.MathUtils.smoothstep(o, 0, .62)); };
  group.add(head, stem([[.15, -3.6, 0], [.1, -1.6, 0], [0, -.5, 0]], .06, .05, '#55793f')); if (bare) return { group, head, uniforms: [u], seed, extra };
  const lu = leafSpray(group, [[0, -.62, 0, .5, 1.25, 1.15], [0, -.66, 0, 2.6, 1.3, 1.2], [.02, -.72, 0, 4.6, 1.25, 1.1], [.08, -1.5, 0, 1.6, 1.4, 1.1], [.08, -1.6, 0, 3.7, 1.4, 1.1]], rnd, 'roseLeaf', GREEN, [.5, .62, .3, .08]);
  return { group, head, uniforms: [u, lu], seed, extra };
}

export function makeSunflower({ seed = 6, detail = 1, bare = false } = {}) {
  const rnd = rng(seed * 43), group = new THREE.Group(), head = new THREE.Group(), petals = [];
  for (let i = 0; i < 44; i++) { const back = i % 2, j = (n) => (rnd() - .5) * n; petals.push({ closed: [1.0, -.6, -1.5, 0], open: [1.25 + j(.1), 1.42 + j(.25) + back * .12, 1.60 + j(.5) + back * .2, .1 + j(.5)], shape: [.74 + j(.14), .125 + j(.02), .16, rnd()], place: [i / 44 * 6.283 + j(.10), .50, back ? -.03 : 0, rnd() * .25], extra: [.1, .45, 0, .10] }); }
  const u = petalUniforms({ c0: '#e07f10', c1: '#f0a008', c2: '#ffd02e', c3: '#c65a06', profile: [.45, .78, .45, 0], crease: .10, glow: 1.05, ao: .4 });
  head.add(petalMesh('ray', petals, u, { roughness: .55, sheen: .4, sheenColor: new THREE.Color('#ffe48a') }, Math.round(10 * detail) + 2, Math.round(26 * detail) + 4));
  const D = Math.round(620 * detail), g = new THREE.ConeGeometry(.0165, .06, 6); g.translate(0, .03, 0); const disc = new THREE.InstancedMesh(g, phys('#ffffff', .8, { sheen: .5, sheenColor: '#c9862c' }), D), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < D; i++) { const f = Math.sqrt((i + .5) / D), a = i * 2.39996, r = .54 * f; o.position.set(Math.cos(a) * r, .13 * (1 - f * f * .8) - .05 * Math.exp(-f * f * 14), Math.sin(a) * r); o.rotation.set(Math.sin(a) * f * .5, 0, -Math.cos(a) * f * .5); o.scale.setScalar(.7 + f * .7 + rnd() * .2); o.scale.y *= f > .78 ? 1.5 : 1; o.updateMatrix(); disc.setMatrixAt(i, o.matrix); c.set(f < .34 ? '#56602a' : f < .74 ? '#2a1408' : (rnd() < .5 ? '#a8620f' : '#5a2c0a')).multiplyScalar(.8 + rnd() * .5); disc.setColorAt(i, c); }
  disc.castShadow = disc.receiveShadow = true; const base = new THREE.Mesh(new THREE.SphereGeometry(.56, 32, 12, 0, 6.3, 0, 1.6), phys('#1d0f06', .9)); base.scale.y = .2; head.add(disc, base); const back = new THREE.Mesh(new THREE.SphereGeometry(.50, 24, 12, 0, 6.3, 1.55, 1.6), phys('#4f7238', .7)); back.scale.y = .42; head.add(back);
  group.add(head, stem([[-.1, -4.6, -.5], [-.05, -1.8, -.5], [0, -.5, -.42], [0, -.05, -.08]], .085, .07, '#5d8040')); if (bare) return { group, head, uniforms: [u], seed };
  const lu = leafSpray(group, [[-.03, -1.1, -.5, .5, 1.3, 1.1], [-.04, -1.5, -.5, 2.7, 1.5, 1.2], [-.05, -2.1, -.5, 4.6, 1.5, 1.1]], rnd, 'roseLeaf', GREEN, [.40, .60, .3, .05]);
  return { group, head, uniforms: [u, lu], seed };
}

const STYLE = {
  puff: { len: .92, wide: .42, lift: .25, flat: .5, ruffle: .22, open: f => [lerp(.25, 1.55, f), lerp(.2, 1.45, f), lerp(.35, 1.75, f), .3] },
  rose: { n: 15, len: .95, wide: .62, lift: .12, flat: .15, ruffle: .06, roll: .05, open: (f, r) => [lerp(.5, 1.45, f), lerp(.05, .75, f) + (r() - .5) * .15, lerp(-.35, .75, f), .5 * f] },
  daisy: { n: 16, len: 1.05, wide: .17, lift: .02, flat: .8, ruffle: .04, r0: .2, open: (f, r) => [1.3, 1.45 + (r() - .5) * .3, 1.6 + (r() - .5) * .4, 0] },
};
/** Puffs of baby's breath. spots: [x,y,z,size,hex]; each is a ball of tiny crumpled petals. */
export function puffs(spots, rnd, per = 11, grid = 4) {
  const petals = [];
  for (const [x, y, z, s, col, dir, style, more] of spots) { const quat = facing(...(dir ?? [(rnd() - .5) * .7, 1, (rnd() - .5) * .7]), rnd() * 6), tint = [...hex(col), 1];
    const S = STYLE[style] ?? STYLE.puff, n = S.n ?? per;
    for (let k = 0; k < n; k++) { const f = k / n; petals.push({ closed: [.5, -.2, -.6, 0], open: S.open(f, rnd), shape: [S.len, S.wide, .4, rnd()], place: [k * 2.4, S.r0 ?? .02, lerp(S.lift, 0, f), 0], extra: [.1, S.flat, S.roll ?? 0, S.ruffle], quat, off: [x, y, z, s], tint, ...more }); } }
  const u = petalUniforms({ c0: '#d8d2c0', c1: '#f2f2f2', c2: '#ffffff', c3: '#999999', profile: [.68, .45, .4, 0], glow: 1.1, ao: .45 });
  return { mesh: petalMesh('small', petals, u, { roughness: .75 }, grid, grid, 6), u, petals };
}
export function makeBreath({ seed = 9, n = 260 } = {}) {
  const rnd = rng(seed * 29), group = new THREE.Group(), head = new THREE.Group(), spots = [], twigs = [];
  for (let i = 0; i < n; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 1.15, y = .75 * (1 - r * r * .55) + (rnd() - .5) * .45; spots.push([Math.cos(a) * r, y, Math.sin(a) * r * .7, .050 + rnd() * .035, BOUQUET[Math.floor(rnd() * BOUQUET.length)]]); if (i % 3 === 0) twigs.push(spots.at(-1)); }
  const { mesh, u } = puffs(spots, rnd); head.add(mesh); const pos = []; for (const [x, y, z] of twigs) { pos.push(x, y, z, x * .35, y - .75, z * .35, x * .35, y - .75, z * .35, x * .08, -1.6, z * .08); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); head.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#16301c' }))); group.add(head);
  return { group, head, uniforms: [u], seed };
}
export { makeRose, makeTulip };
