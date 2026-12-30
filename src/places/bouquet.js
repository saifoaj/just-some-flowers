import * as THREE from 'three';
import { rng, lerp } from '../flowers/flowers.js';
import { puffs, BOUQUET } from '../flowers/species.js';
import { canvas } from './supernova.js';

const N = 900, V = (...a) => new THREE.Vector3(...a);

/** Sheets of tissue folded round the flowers, each with its own pointed corners and creases. */
function wrap(rnd, turn, reach, flare) {
  const A = 180, H = 22, pos = [], idx = [], peaks = 5, ph = Array.from({ length: peaks }, () => [rnd() * .5 - .25, .75 + rnd() * .5]);
  const corner = (a) => { let m = 0; for (let i = 0; i < peaks; i++) { let d = Math.abs(((a - turn - (i + ph[i][0]) / peaks * 6.2832 + 9.4248) % 6.2832) - 3.1416); m = Math.max(m, ph[i][1] * Math.max(0, 1 - d / .62)); } return m; };
  for (let j = 0; j <= H; j++) for (let i = 0; i <= A; i++) {
    const a = i / A * 6.2832, v = j / H, c = corner(a), pleat = Math.sin(a * 17 + turn * 5) * .0035 * (1 - v) + Math.sin(a * 7 + turn * 3 + v * 2) * .005 * v, fold = Math.abs(((a * 3.1 + v * 1.7 + turn) % 1) - .5) * .008 * v;
    const r = lerp(.082, .176 + flare, Math.pow(v, .72)) + pleat + fold + c * .062 * v * v * v, y = .115 + v * (.115 + reach) + c * .078 * v * v - .012 * Math.sin(a * 2 + turn) * v; pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i; idx.push(a, a + A + 1, a + 1, a + 1, a + A + 1, a + A + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** A flat satin strip along a curve. */
function ribbon(points, width, up = V(0, 1, 0), twist = 0) {
  const c = new THREE.CatmullRomCurve3(points), n = 70, pos = [], idx = [], p = V(), t = V(), s = V();
  for (let i = 0; i <= n; i++) { const k = i / n; c.getPoint(k, p); c.getTangent(k, t); s.crossVectors(t, up).normalize().applyAxisAngle(t, twist * k); for (const m of [-1, 0, 1]) pos.push(p.x + s.x * m * width / 2, p.y + s.y * m * width / 2, p.z + s.z * m * width / 2); }
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/**
 * Her first bouquet: hundreds of dyed baby's breath blossoms, pink paper, a ribbon and a dark box.
 * goals(i, colour) says where blossom i flies to and when: { at: [x, y, z], start, dur } in the bouquet's own space.
 */
export function makeBouquet(goals) {
  const rnd = rng(81), group = new THREE.Group(), spots = [], order = [];
  // colours sit in drifts, the way they were dyed: pinks to one side, blues through the middle, cream near the top
  const drift = (x, z) => { const a = Math.sin(x * 21 + 1.2) + Math.cos(z * 17 - x * 9), r = rnd() * 1.1 - .55 + a * .5; return r < -.55 ? [4, 5, 6][Math.floor(rnd() * 3)] : r < -.15 ? [7, 8, 4][Math.floor(rnd() * 3)] : r < .25 ? [0, 3, 10, 9][Math.floor(rnd() * 4)] : r < .7 ? [1, 10, 0][Math.floor(rnd() * 3)] : [2, 11, 1][Math.floor(rnd() * 3)]; };
  for (let i = 0; i < N; i++) {
    const k = (i + .5) / N, rr = Math.sqrt(k), a = i * 2.39996 + rnd() * .3, R = .172, x = Math.cos(a) * rr * R, z = Math.sin(a) * rr * R, dome = .108 * Math.sqrt(Math.max(0, 1 - k * .94)), y = .222 + dome + (rnd() - .5) * .024, c = BOUQUET[drift(x, z)];
    spots.push([x, y, z, .0092 + rnd() * .0052, c, [x * 5 + (rnd() - .5) * .5, .9, z * 5 + (rnd() - .5) * .5], 'puff']); order.push({ i, k, x, y, z, c });
  }
  // the first to go is one near the middle, then its neighbours, then everyone
  const first = order.filter(o => o.k < .25 && o.z > .02).sort((a, b) => b.y - a.y)[0]; order.sort((a, b) => (a === first ? -1 : b === first ? 1 : (a.k + rnd() * .55) - (b.k + rnd() * .55)));
  order.forEach((o, n) => { const g = goals(n, o); o.goal = g; spots[o.i].push({ goal: [...g.at, rnd()], life: [g.start, g.dur, 0, 0] }); });
  const { mesh, u } = puffs(spots, rnd, 15, 3); group.add(mesh);

  const dark = new THREE.Mesh(new THREE.SphereGeometry(.158, 32, 16, 0, 6.3, 0, 1.6), new THREE.MeshStandardMaterial({ map: canvas(1024, 512, (g, W, H) => { const q = rng(9); g.fillStyle = '#4a2433'; g.fillRect(0, 0, W, H); for (let i = 0; i < 5200; i++) { const x = q() * W, y = q() * H, r = 7 + q() * 9; g.globalAlpha = .75; g.fillStyle = BOUQUET[Math.floor(q() * 12)]; for (let j = 0; j < 6; j++) { const a = j * 1.047 + i; g.beginPath(); g.arc(x + Math.cos(a) * r * .55, y + Math.sin(a) * r * .55, r * .42, 0, 7); g.fill(); } g.globalAlpha = .35; g.fillStyle = '#2a0f1c'; g.beginPath(); g.arc(x, y, r * .3, 0, 7); g.fill(); } }), color: '#9a8288', roughness: 1 })); dark.position.y = .206; dark.scale.set(1.06, .56, 1.06); group.add(dark);
  const tw = [], pr = rng(4); for (let i = 0; i < 420; i++) { const s = spots[Math.floor(pr() * N)]; tw.push(s[0], s[1], s[2], s[0] * .55, .20, s[2] * .55); } const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tw, 3)); group.add(new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ color: '#3b4a34' })));

  const paper = (c, o = {}) => { const m = new THREE.MeshPhysicalMaterial({ color: c, roughness: .55, side: THREE.DoubleSide, sheen: .5, sheenColor: '#ffd9df', sheenRoughness: .5, ...o });
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vL; float cr(vec2 p){ vec2 i=floor(p),f=fract(p); float m=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 q=i+g; vec2 o=fract(sin(vec2(dot(q,vec2(127.1,311.7)),dot(q,vec2(269.5,183.3))))*43758.5); m=min(m,length(g+o-f)); } return m; }`)
      .replace('#include <normal_fragment_maps>', '{ vec2 p=vec2(atan(vL.z,vL.x)*2.1+vL.y*9.,vL.y*8.-atan(vL.z,vL.x)*.7); float e=.05,h=cr(p); vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition); vec2 g=vec2(cr(p+vec2(e,0.))-h,cr(p+vec2(0.,e))-h)/e; vec3 n1=normalize(cross(normal,vec3(0.,1.,0.))+1e-4), n2=cross(n1,normal); normal=normalize(normal+(n1*g.x+n2*g.y)*.085); }')
      .replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*vec3(1.,.66,.62)*(.045+.11*smoothstep(.12,.34,vL.y));\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'tissue'; return m; };
  const sheets = [wrap(rnd, .3, .02, .018), wrap(rnd, 1.05, .004, .034), wrap(rnd, 2.3, -.012, .046)]; sheets.forEach((g, i) => { const m = new THREE.Mesh(g, paper(['#f0b6c2', '#eaa9b8', '#f3c1ca'][i])); m.castShadow = m.receiveShadow = true; group.add(m); });
  // the fold at the front, and the shop's sticker
  const seal = new THREE.Mesh(new THREE.CircleGeometry(.021, 40), new THREE.MeshPhysicalMaterial({ color: '#b4626f', roughness: .45, clearcoat: .4, side: THREE.DoubleSide })); seal.scale.x = .72; seal.position.set(-.185, .232, .085); seal.lookAt(-.6, .5, .42); group.add(seal);

  const box = new THREE.MeshPhysicalMaterial({ color: '#25262b', roughness: .5, clearcoat: .15 }), B = new THREE.Group(); group.add(B);
  const part = (w, h, d, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), box); m.position.y = y; m.castShadow = true; B.add(m); }; part(.232, .078, .206, .039); part(.240, .034, .214, .096);
  const satin = new THREE.MeshPhysicalMaterial({ color: '#e79aa8', roughness: .32, sheen: 1, sheenRoughness: .3, sheenColor: '#ffd5dc', side: THREE.DoubleSide }), rib = (p, w, up, tw2) => { const m = new THREE.Mesh(ribbon(p.map(q => V(...q)), w, up, tw2), satin); m.castShadow = m.receiveShadow = true; B.add(m); };
  const band = new THREE.Mesh(new THREE.BoxGeometry(.243, .017, .217), satin); band.position.y = .064; B.add(band);
  const z = .112; for (const s of [-1, 1]) {
    rib([[0, .066, z], [s * .022, .083, z + .016], [s * .056, .084, z + .022], [s * .064, .064, z + .018], [s * .036, .055, z + .010], [0, .064, z + .003]], .021, V(0, 0, 1));
    rib([[s * .004, .064, z + .006], [s * .030, .050, z + .016], [s * .058, .030, z + .020], [s * .083, .006, z + .034]], .019, V(0, 0, 1), s * .5);
  }
  rib([[.004, .062, z + .007], [.012, .034, z + .016], [.004, .010, z + .026], [.016, .002, z + .070]], .019, V(1, 0, 0), .5);
  const knot = new THREE.Mesh(new THREE.SphereGeometry(.011, 16, 12), satin); knot.scale.set(1, 1.1, .7); knot.position.set(0, .064, z + .009); B.add(knot);
  return { group, u, order, mesh };
}

/** The same path the graphics card gives a blossom, so the camera can follow one. */
export function flight(from, to, k, seed) { const s = k * k * (3 - 2 * k), p = [0, 1, 2].map(i => lerp(from[i], to[i], s)); p[1] += Math.sin(3.14159 * Math.pow(k, .8)) * (.16 + .22 * ((seed * 7) % 1)); const o = Math.sin(3.14159 * k) * .09; p[0] += o * Math.sin(k * 7 + seed * 40); p[2] += o * Math.cos(k * 6 + seed * 23); return p; }
