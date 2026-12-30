import * as THREE from 'three';
import { NOISE } from '../render/noise.glsl.js';
import { nightEnvironment, lensPoints } from '../render/pipeline.js';
import { petalMesh, petalUniforms } from '../flowers/petal.js';
import { rng, lerp } from '../flowers/flowers.js';
import { puffs, facing, BOUQUET } from '../flowers/species.js';
import { tulipCrowd } from '../flowers/crowd.js';
import { makeBouquet, flight } from './bouquet.js';
import { V, std, add, box, tube, rod, merge, surface, room, shopWindow, canvas } from './supernova.js';
import { wetFloor } from './floor.js';

const tiles = (a, b, w, h, key) => surface(std('#fff', .24), /* glsl */`{ vec2 q=vec2(vW.x+vW.z,vW.y)/vec2(${w.toFixed(3)},${h.toFixed(3)}); q.x+=.5*mod(floor(q.y),2.); vec2 id=floor(q),f=fract(q); float g=smoothstep(.0,.035,min(f.x,1.-f.x))*smoothstep(.0,.06,min(f.y,1.-f.y));
  vec3 c=mix(vec3(${new THREE.Color(a).toArray().map(v => v.toFixed(4))}),vec3(${new THREE.Color(b).toArray().map(v => v.toFixed(4))}),h21(id)); c*=.90+.14*fbm(vW.xy*3.); diffuseColor.rgb=mix(vec3(.16,.155,.14),c,g); }`, 'tile' + key);

const TARMAC = /* glsl */`
  vec3 ground(vec3 w){ vec2 p=w.xz; gN=vec3(0.,1.,0.); float gran=vnoise(p*150.)*.55+vnoise(p*52.)*.45, big=fbm(p*.8+4.), pud=smoothstep(.50,.63,fbm(p*vec2(.62,.95)+7.3));
    vec3 c=vec3(.017,.019,.023)*(.45+1.0*gran)*(.7+.6*big); c+=vec3(.030,.032,.036)*smoothstep(.74,.92,vnoise(p*88.)); c*=.8;
    gN=normalize(vec3((vnoise(p*95.)-.5)*.20,1.,(vnoise(p*95.+30.)-.5)*.20)); gRough=.78; gWet=mix(.34,1.,pud); gN=normalize(mix(gN,vec3(0.,1.,0.),pud*.9)); c*=mix(1.,.6,pud);
    if(p.y<.62){ vec2 q=vec2(p.x/.9+.3,p.y/.62); vec2 f=fract(q); c=vec3(.16,.155,.145)*(.6+.6*fbm(p*7.))*(.7+.3*h21(floor(q)))*smoothstep(0.,.02,min(f.x,1.-f.x)); gRough=.45; gWet=.55; gN=vec3(0.,1.,0.); }
    float ly=min(abs(p.y-5.55),abs(p.y-5.75)); float paint=(1.-smoothstep(.045,.055,ly))*smoothstep(.2,.42,fbm(p*vec2(9.,26.))+.12); c=mix(c,vec3(.62,.40,.05)*(.6+.5*gran),paint*.9);
    if(p.y>5.05&&p.y<5.20){ c=vec3(.26,.26,.265)*(.6+.6*fbm(p*20.)); gRough=.55; gWet=.4; }
    return c; }`;

/** The scrolling iron vines in the arch, with the roundel in the middle. */
function ironwork(w, y0, h, mono = true) {
  const parts = [], leaf = (x, y, a, s) => { const g = new THREE.SphereGeometry(1, 7, 5); g.scale(.052 * s, .020 * s, .007); g.translate(.045 * s, 0, 0); g.rotateZ(a); g.translate(x, y, 0); parts.push(g); };
  const vine = (pts, r, leaves, seed) => { const c = new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], 0))); parts.push(new THREE.TubeGeometry(c, 46, r, 5)); const R = rng(seed); for (let i = 0; i < leaves; i++) { const t = .22 + i / leaves * .76, p = c.getPoint(t), d = c.getTangent(t); leaf(p.x, p.y, Math.atan2(d.y, d.x) + (i % 2 ? 1 : -1) * (.6 + R() * .4), .9 + R() * .5); } };
  const curl = (x, y, r, dir) => { const p = []; for (let i = 0; i <= 40; i++) { const t = i / 40 * 3.6 * Math.PI, k = r * (1 - i / 46); p.push([x + dir * Math.cos(t) * k, y + Math.sin(t) * k]); } parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => V(q[0], q[1], 0))), 70, .0055, 5)); const s = new THREE.SphereGeometry(r * .34, 10, 8); s.scale(1, 1, .4); s.translate(x, y, .004); parts.push(s); };
  for (const s of [-1, 1]) { const X = (k) => s * w * k; for (let i = 0; i < 6; i++) { const f = i / 5; vine([[X(.015), y0 + .01], [X(.10 + f * .10), y0 + h * (.10 + .55 * (1 - f))], [X(.34 + f * .22), y0 + h * (.62 - .42 * f)], [X(.60 + f * .32), y0 + h * (.80 - .72 * f)]], .0075, i < 3 ? 8 : 0, i * 7 + s); }
    for (const [k, q, r] of [[.36, .13, .058], [.54, .12, .062], [.72, .13, .062], [.885, .14, .058]]) curl(X(k), y0 + h * q, r, s); vine([[X(.18), y0 + h * .98], [X(.40), y0 + h * .82], [X(.62), y0 + h * .90], [X(.80), y0 + h * .60], [X(.93), y0 + h * .34]], .008, 13, 91 + s); }
  for (let i = -8; i <= 8; i++) parts.push(new THREE.BoxGeometry(.007, h, .007).translate(i * w / 8.6, y0 + h / 2, -.012));
  for (const y of [y0, y0 + h * .93]) parts.push(new THREE.BoxGeometry(w * 2, .018, .02).translate(0, y, 0));
  if (mono) { const cy = y0 + h * .55, R = h * .36; parts.push(new THREE.TorusGeometry(R, .014, 8, 60).translate(0, cy, .01), new THREE.TorusGeometry(R * 1.12, .006, 6, 60).translate(0, cy, .01)); const m = (a, b) => parts.push(new THREE.TubeGeometry(new THREE.LineCurve3(V(a[0] * R, cy + a[1] * R, .012), V(b[0] * R, cy + b[1] * R, .012)), 1, .019, 7)); m([-.58, -.62], [-.46, .62]); m([-.46, .62], [0, -.35]); m([0, -.35], [.46, .62]); m([.46, .62], [.58, -.62]); m([0, .86], [0, -.86]); }
  return merge(parts);
}

export async function makePetals(renderer) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(.0034, .0048, .0088); scene.fog = new THREE.FogExp2(new THREE.Color(.006, .007, .010), .02);
  scene.environment = nightEnvironment(renderer, [[-7, 4, 7, 2.5, 2.5, '#ffc88a', 7], [8, 5, 6, 2, 2, '#ffd6a0', 6], [0, 2.5, -8, 6, 3, '#ffc27a', 3], [2, 8, 9, 9, 3, '#31426e', .9]], '#0a1122', '#050506'); scene.environmentIntensity = .42;
  // shelves of flowers further in, out of focus
  const deep = canvas(1024, 768, (g, W, H) => { const q = rng(31), bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#5a4022'); bg.addColorStop(.5, '#3a2814'); bg.addColorStop(1, '#1a120a'); g.fillStyle = bg; g.fillRect(0, 0, W, H); const blob = (x, y, r, c, a) => { const k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, c); k.addColorStop(1, c + '00'); g.globalAlpha = a; g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; };
    for (let row = 0; row < 4; row++) for (const s of [0, 1]) { const y = 250 + row * 130; g.fillStyle = '#120b06'; g.fillRect(s ? 640 : 0, y + 40, 384, 9); for (let i = 0; i < 90; i++) { const x = (s ? 650 : 5) + q() * 370, c = ['#6f8a48', '#48643a', '#8a9f5e', '#c97a8c', '#d9c4a8', '#a04a80', '#c98a48', '#e4d8cc'][Math.floor(q() * 8)]; blob(x, y + 26 - q() * 74, 9 + q() * 20, c, .75); } }
    for (let i = 0; i < 9; i++) blob(110 + i * 100, 90 + (i % 3) * 34, 50, '#ffd48a', .9); for (let i = 0; i < 9; i++) blob(110 + i * 100, 90 + (i % 3) * 34, 14, '#fff3d8', 1); });
  const S = new THREE.Group(); scene.add(S); const rnd = rng(61);
  const white = tiles('#d9d6cc', '#cfccc4', .36, .165, 'w'), sea = tiles('#5fa39a', '#86bfb4', .30, .21, 's'), dgreen = tiles('#2b5a45', '#3c6e57', .20, .20, 'g'), iron = std('#cfcfba', .45, .15), glaze = std('#4d7566', .18), teal = std('#12302f', .35), black = std('#0b0b0c', .45, .4), brass = std('#a5803a', .3, .9);

  // --- the arch, the pillars, the walls either side
  const HW = 2.18, wall = new THREE.Shape([[-HW - .95, 3.55], [HW + .95, 3.55], [HW + .95, 4.62], [-HW - .95, 4.62]].map(p => new THREE.Vector2(...p)));
  const hood = new THREE.Shape(); hood.moveTo(-HW - .02, 3.36); hood.quadraticCurveTo(-HW + .40, 3.42, -HW + .46, 3.82); hood.lineTo(HW - .46, 3.82); hood.quadraticCurveTo(HW - .40, 3.42, HW + .02, 3.36); hood.lineTo(HW + .02, 4.62); hood.lineTo(-HW - .02, 4.62); hood.closePath();
  add(S, new THREE.ExtrudeGeometry(hood, { depth: .30, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 2, curveSegments: 24 }), sea, 0, 0, -.20);
  box(S, white, 13, .30, .42, 0, 4.78, -.06); box(S, white, 13, 3.2, .3, 0, 6.5, -.12); box(S, sea, 13, .26, .32, 0, 5.35, -.10); for (let i = -6; i <= 6; i++) box(S, white, .24, .22, .30, i * .72, 4.56, .16);
  for (const s of [-1, 1]) {
    const x = s * (HW + .48); box(S, white, .92, 1.42, .55, x, 4.30, -.10); for (const d of [-.17, .17]) box(S, glaze, .055, 1.0, .02, x + d, 4.12, .185, false);
    for (const [y, h, w, d, m] of [[.27, .54, 1.02, .70, white], [.66, .24, .94, .60, sea], [1.46, 1.32, 1.04, .72, white], [2.20, .18, .94, .60, sea], [2.52, .44, 1.04, .72, white], [2.80, .12, .92, .58, white], [3.24, .82, .86, .50, white]]) box(S, m, w, h, d, x, y, -.12);
    // bundled garland with its ribbon
    for (const k of [-1, 1]) { const g = new THREE.SphereGeometry(1, 40, 24), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getY(i)), q = p.getX(i), b = 1 + .10 * Math.sin(a * 9 + q * 9) * Math.sin(q * 15); p.setXYZ(i, q, p.getY(i) * b, p.getZ(i) * b); } g.scale(.30, .118, .15); g.computeVertexNormals(); add(S, g, glaze, x + k * .27, 3.03, .16); }
    for (const [a, dx] of [[.75, -.05], [-.75, .05], [1.45, -.50], [1.70, .50]]) { const t = new THREE.TorusGeometry(.128, .017, 8, 30); t.scale(1, 1, 1); const m = add(S, t, iron, x + dx, 3.03, .16); m.rotation.set(0, Math.PI / 2, 0); m.rotation.z = 0; m.rotateX(a - Math.PI / 2 * Math.sign(a) * (Math.abs(a) > 1 ? 1 : 0)); }
    // eighty one
    const n = new THREE.Group(); n.position.set(x, 1.52, .265); S.add(n); const t1 = new THREE.TorusGeometry(.098, .026, 12, 40); add(n, t1.clone().scale(1, .98, 1), glaze, -.115, .115, 0); add(n, t1.clone().scale(1.10, 1.08, 1), glaze, -.115, -.098, 0); add(n, new THREE.CapsuleGeometry(.026, .39, 8, 14), glaze, .115, 0, 0);
    // side windows
    const wx = s * 5.0; box(S, white, 3.6, .55, .4, wx, .27, -.14); add(S, new THREE.PlaneGeometry(3.4, 2.4), new THREE.MeshBasicMaterial({ map: deep, color: new THREE.Color(.50, .41, .31) }), wx, 1.72, -.18, false); for (const d of [-1.72, 1.72]) box(S, white, .16, 3.0, .3, wx + d, 1.9, -.1); const iw = new THREE.Mesh(ironwork(1.62, 2.94, .44, false), iron); iw.position.set(wx, 0, -.02); iw.castShadow = true; S.add(iw); box(S, sea, 3.6, .62, .30, wx, 3.72, -.08); box(S, white, 3.7, .66, .30, wx, 4.34, -.10); const rd = new THREE.Mesh(new THREE.TorusGeometry(.27, .012, 6, 60), iron); rd.position.set(wx - s * .5, 1.72, -.10); S.add(rd); for (const d of [-.86, 0, .86]) box(S, teal, .035, 2.4, .05, wx + d, 1.72, -.13);
  }
  const vines = new THREE.Mesh(ironwork(HW - .02, 2.90, .92), iron); vines.position.z = -.04; vines.castShadow = vines.receiveShadow = true; S.add(vines);

  // --- the porch, the doors, the light inside
  const R = new THREE.Group(); scene.add(R); box(S, dgreen, .12, 3.9, 2.0, -HW - .04, 1.95, -1.2); box(S, dgreen, .12, 3.9, 2.0, HW + .04, 1.95, -1.2); box(S, white, .10, 1.2, 1.9, -HW, .6, -1.2); box(S, white, .10, 1.2, 1.9, HW, .6, -1.2); box(S, std('#8f8a78', .8), 4.6, .1, 2.0, 0, 3.86, -1.2);
  const D = 1.42, back = new THREE.Shape([[-HW - .1, 0], [HW + .1, 0], [HW + .1, 3.9], [-HW - .1, 3.9]].map(p => new THREE.Vector2(...p))), hole = new THREE.Path(); hole.moveTo(-D, 0); hole.lineTo(-D, 2.34); hole.quadraticCurveTo(-D * .72, 2.86, 0, 2.90); hole.quadraticCurveTo(D * .72, 2.86, D, 2.34); hole.lineTo(D, 0); hole.closePath(); back.holes.push(hole);
  add(S, new THREE.ExtrudeGeometry(back, { depth: .14, bevelEnabled: false, curveSegments: 20 }), dgreen, 0, 0, -2.2);
  const trim = new THREE.CatmullRomCurve3([[-D, 0], [-D, 1.2], [-D, 2.34], [-D * .62, 2.75], [0, 2.90], [D * .62, 2.75], [D, 2.34], [D, 1.2], [D, 0]].map(p => V(p[0], p[1], 0)), false, 'centripetal'); add(S, new THREE.TubeGeometry(trim, 90, .045, 10), std('#b9ab85', .35), 0, 0, -2.04);
  for (const x of [-D + .05, -.62, 0, .62, D - .05]) box(S, teal, x === 0 ? .10 : .07, x === 0 ? 2.05 : 2.6, .07, x, x === 0 ? 1.02 : 1.3, -2.12); box(S, teal, D * 2, .13, .09, 0, 2.08, -2.11); for (const x of [-1.02, 1.02]) { add(S, new THREE.TorusGeometry(.15, .018, 8, 40), brass, x, 2.40, -2.10); } for (const x of [-.10, .10]) box(S, brass, .025, .5, .04, x, 1.1, -2.05);
  const pl = (w, h, m, x, y, z, rx = 0, ry = 0) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.position.set(x, y, z); q.rotation.set(rx, ry, 0); R.add(q); return q; };
  pl(6, 3.6, room('#d9c8a2', .3, .18), 0, 1.75, -6.4); pl(6, 4.2, room('#8d7f66', .3), 0, .01, -4.3, -Math.PI / 2); pl(6, 4.2, room('#efe2c4', .45), 0, 3.4, -4.3, Math.PI / 2); pl(4.2, 3.6, room('#a99873', .3), -2.6, 1.75, -4.3, 0, Math.PI / 2); pl(4.2, 3.6, room('#a99873', .3), 2.6, 1.75, -4.3, 0, -Math.PI / 2);
  pl(5.2, 3.5, new THREE.MeshBasicMaterial({ map: deep, color: new THREE.Color(1.15, 1.0, .82) }), 0, 1.75, -4.6);
  const doorGlass = new THREE.MeshPhysicalMaterial({ color: '#0b0d10', roughness: .03, transparent: true, opacity: .16, envMapIntensity: 1.6, depthWrite: false }); const dg = new THREE.Mesh(new THREE.PlaneGeometry(D * 2, 2.8), doorGlass); dg.position.set(0, 1.4, -2.09); scene.add(dg);
  // chandelier
  const globe = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .72, .38).multiplyScalar(6.5) }), CH = new THREE.Group(); CH.position.set(0, 2.52, -1.05); scene.add(CH); add(CH, new THREE.TorusGeometry(.30, .011, 8, 48).rotateX(Math.PI / 2), brass); add(CH, new THREE.TorusGeometry(.17, .010, 8, 48).rotateX(Math.PI / 2), brass, 0, -.16, 0); add(CH, new THREE.CylinderGeometry(.012, .012, 1.1, 8), brass, 0, .5, 0);
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, c = Math.cos(a), s = Math.sin(a); add(CH, tube([V(0, .14, 0), V(c * .16, .17, s * .16), V(c * .30, .02, s * .30), V(c * .33, -.04, s * .33)], .006, 18), brass); const b = new THREE.Mesh(new THREE.SphereGeometry(.046, 18, 14), globe); b.scale.y = 1.25; b.position.set(c * .33, -.095, s * .33); CH.add(b); } for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + .4, b = new THREE.Mesh(new THREE.SphereGeometry(.036, 16, 12), globe); b.scale.y = 1.25; b.position.set(Math.cos(a) * .17, -.235, Math.sin(a) * .17); CH.add(b); }

  // --- umbrellas
  const umbrella = (color, x, z, y, r, tilt) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.z = tilt; scene.add(g); const n = 8, pos = [], idx = [], M = 9; for (let i = 0; i < n; i++) for (let a = 0; a <= M; a++) for (let b = 0; b <= M; b++) { const t = a / M, u = b / M, a0 = i / n * 6.2832, a1 = (i + 1) / n * 6.2832, rr = r * t, sag = -.05 * Math.sin(u * Math.PI) * t; pos.push((Math.cos(a0) * (1 - u) + Math.cos(a1) * u) * rr, y + .40 * (1 - Math.pow(t, 1.15)) + sag, (Math.sin(a0) * (1 - u) + Math.sin(a1) * u) * rr); }
    for (let i = 0; i < n; i++) for (let a = 0; a < M; a++) for (let b = 0; b < M; b++) { const k = i * (M + 1) * (M + 1) + a * (M + 1) + b; idx.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); add(g, q, std(color, .8, 0, { side: THREE.DoubleSide })); add(g, new THREE.CylinderGeometry(.021, .021, y + .42, 14), std('#8b8d92', .35, .8), 0, (y + .42) / 2, 0); add(g, new THREE.SphereGeometry(.03, 12, 10), black, 0, y + .45, 0);
    const rib = []; for (let i = 0; i < n; i++) { const a = i / n * 6.2832; rib.push(rod(V(0, y + .38, 0), V(Math.cos(a) * r, y - .005, Math.sin(a) * r), .006, 5), rod(V(0, y - .05, 0), V(Math.cos(a) * r * .55, y + .17, Math.sin(a) * r * .55), .005, 5)); } add(g, merge(rib), black); };
  umbrella('#2b3c93', -1.62, 1.05, 2.02, 1.12, -.02); umbrella('#5d5b70', 1.55, 1.15, 2.22, 1.42, .03);

  // --- buckets, stands and everything that isn't a tulip
  const lathe = (p) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), 30), tubs = { black: [[], lathe([[0, .012], [.080, 0], [.108, .205], [.116, .207], [.116, .222], [.108, .222], [.100, .19], [.078, .03], [0, .03]]), std('#111214', .42)], zinc: [[], lathe([[0, .012], [.082, 0], [.092, .09], [.097, .093], [.094, .10], [.110, .245], [.118, .25], [.118, .262], [.108, .262], [.090, .1], [0, .06]]), std('#9aa0a6', .34, .85)], tall: [[], lathe([[0, .012], [.092, 0], [.108, .20], [.113, .205], [.110, .212], [.128, .42], [.137, .426], [.137, .44], [.126, .44], [.10, .2], [0, .1]]), std('#a3a9ae', .32, .85)] };
  const tub = (kind, x, y, z, s = 1) => tubs[kind][0].push([x, y, z, s]); const spots = [], leaves = [], pinks = ['#f3b6c6', '#ee8fb0', '#f7d3d6'], whites = ['#f4f0e2', '#e9efd2', '#fbf6ec'], reds = ['#c4153a', '#a50f2e', '#d8405a'], peaches = ['#f2b48c', '#f0997c', '#f7d2b0'], purples = ['#7a5cc0', '#a27ad6', '#5f49a8'], greens = ['#8fae5c', '#a9c47a', '#6f9150'];
  const bunch = (x, y, z, { n = 13, r = .13, up = .16, s = .036, cols = pinks, style = 'rose', green = 10, gr = 1 }) => { n = Math.round(n * 1.5); r *= 1.28; s *= 1.28; for (let i = 0; i < n; i++) { const k = Math.sqrt((i + .5) / n), a = i * 2.4 + rnd(), px = Math.cos(a) * k * r, pz = Math.sin(a) * k * r; spots.push([x + px, y + up + .07 * (1 - k * k) + (rnd() - .5) * .035, z + pz, s * (.85 + rnd() * .3), cols[Math.floor(rnd() * cols.length)], [px * 5, 1, pz * 5 + .35], style]); }
    for (let i = 0; i < green; i++) { const a = rnd() * 6.283, k = r * (.35 + rnd() * .8); leaves.push({ closed: [.3, .5, .7, 0], open: [.5, .8 + rnd() * .5, 1.1 + rnd() * .6, .3], shape: [(.14 + rnd() * .10) * gr, .026 * gr, .5, rnd()], place: [a, .01, 0, 0], extra: [.7, .7, 0, .08], off: [x + Math.cos(a) * k * .5, y + up * .35 + rnd() * up * .6, z + Math.sin(a) * k * .5, 1] }); } };
  const EMPTY = []; for (let i = 0; i < 7; i++) { const x = -2.92 + i * .335, z = 1.62 + (i % 2) * .05; tub(i % 3 === 1 ? 'zinc' : 'black', x, 0, z); EMPTY.push([x, z]); }
  for (let i = 0; i < 7; i++) { const x = -2.80 + i * .325; tub('black', x, .20, 1.18); bunch(x, .40, 1.18, { cols: [pinks, whites, pinks, purples, whites, pinks, whites][i], s: .030, n: 17, r: .12, up: .11, style: i % 2 ? 'rose' : 'puff', green: 7 }); }
  for (let i = 0; i < 6; i++) { const x = -2.72 + i * .36; tub(i % 2 ? 'zinc' : 'black', x, .46, .74); bunch(x, .66, .74, { cols: [peaches, reds, whites, pinks, purples, peaches][i], n: 14, up: .17, s: .042, style: i === 2 || i === 5 ? 'daisy' : 'rose', green: 12 }); }
  for (let i = 0; i < 5; i++) { const x = -2.6 + i * .42; tub('black', x, .84, .34); bunch(x, 1.0, .34, { cols: [['#c23a93', '#d764ae'], reds, greens, ['#c23a93', '#8d2f86'], pinks][i], n: 16, r: .19, up: .28, s: .05, style: i === 2 ? 'puff' : 'rose', green: 18, gr: 1.5 }); }
  const stand = std('#14231a', .7); for (const [y, z, d] of [[.10, 1.18, .30], [.23, .74, .34], [.42, .34, .40]]) box(scene, stand, 2.42, y * 2, d, -1.80, y, z);
  // greenery and small flowers spilling over the edges of the stands
  for (const [y, z, x0, x1] of [[.44, .92, -3.0, -.6], [.82, .55, -3.0, -.6], [.40, 1.25, .8, 1.9], [.80, .72, .8, 1.9]]) for (let i = 0; i < 90; i++) { const x = lerp(x0, x1, rnd()); leaves.push({ closed: [.3, .5, .7, 0], open: [1.0 + rnd() * .5, 1.7 + rnd() * .5, 2.2 + rnd() * .5, .2], shape: [.12 + rnd() * .12, .022 + rnd() * .012, .5, rnd()], place: [1.57 + (rnd() - .5) * 2.2, .01, 0, 0], extra: [.7, .7, 0, .06], off: [x, y + rnd() * .05, z, 1] }); }
  // right: crates, white hydrangeas, zinc tubs of baby's breath, reds behind
  const wood = surface(std('#b98a56', .8), '{ float b=fract(vW.y*9.); diffuseColor.rgb*=(.55+.6*fbm(vec2((vW.x+vW.z)*3.,vW.y*60.)))*smoothstep(0.,.08,min(b,1.-b)); }', 'crate'); for (const [x, z, w] of [[1.02, 1.62, .42], [1.50, 1.66, .46]]) { box(scene, wood, w, .34, .34, x, .17, z); }
  for (let i = 0; i < 5; i++) { const x = .90 + i * .19, z = 1.60 + (i % 2) * .08; box(scene, std('#e9e4d2', .7), .15, .15, .15, x, .415, z); bunch(x, .47, z, { cols: whites.concat(greens.slice(0, 2)), n: 26, r: .10, up: .09, s: .028, style: 'puff', green: 9 }); }
  for (let i = 0; i < 6; i++) { const x = 1.0 + (i % 3) * .34, z = 1.05 - Math.floor(i / 3) * .5, y = .42 + Math.floor(i / 3) * .42; tub('zinc', x, y - .22, z); bunch(x, y + .05, z, { cols: [whites, pinks, reds, peaches, reds, whites][i], n: 15, r: .15, up: .20, s: .045, green: 14 }); } box(scene, black, 1.1, .42, .5, 1.34, .12, 1.0); box(scene, black, 1.1, .84, .4, 1.34, .32, .52);
  for (const [x, z, k] of [[2.02, 1.42, 1], [2.40, 1.62, 1.15], [2.78, 1.40, 1.1], [2.38, 1.12, 1.2], [2.80, 1.02, 1]]) { tub('tall', x, 0, z); for (let i = 0; i < 260; i++) { const a = rnd() * 6.283, q = Math.pow(rnd(), .45), up = rnd(), r = q * .27 * k * Math.sin(Math.acos(up * .96)); spots.push([x + Math.cos(a) * r, .52 + .34 * k * q * up + (rnd() - .5) * .03, z + Math.sin(a) * r, .017 + rnd() * .012, BOUQUET[[0, 3, 7, 8, 9, 4, 3, 7][Math.floor(rnd() * 8)]], undefined, 'puff']); } }
  for (const [x, z, k] of [[3.35, 1.25, 1], [3.75, 1.05, 1.2], [4.15, 1.30, 1], [-3.55, .95, 1.3], [-3.95, 1.25, 1.1], [-4.35, .9, 1.4]]) { tub('tall', x, 0, z); for (let i = 0; i < 74; i++) { const a = rnd() * 6.283, r = .06 + rnd() * .22 * k; leaves.push({ closed: [.3, .5, .7, 0], open: [.25, .6 + rnd() * .6, 1.0 + rnd() * .7, .2], shape: [.11 + rnd() * .10, .022 + rnd() * .012, .5, rnd()], place: [rnd() * 6.283, .01, 0, 0], extra: [.7, .7, 0, .05], off: [x + Math.cos(a) * r, .42 + rnd() * .72 * k, z + Math.sin(a) * r, 1] }); } if (k < 1.15) for (let i = 0; i < 26; i++) { const a = rnd() * 6.283, r = rnd() * .28; spots.push([x + Math.cos(a) * r, .8 + rnd() * .4, z + Math.sin(a) * r, .012, '#f3f0e4', undefined, 'puff']); } }
  const O = new THREE.Object3D(); for (const [list, g, m] of Object.values(tubs)) { const im = new THREE.InstancedMesh(g, m, list.length); list.forEach(([x, y, z, s], i) => { O.position.set(x, y, z); O.rotation.y = i; O.scale.setScalar(s); O.updateMatrix(); im.setMatrixAt(i, O.matrix); }); im.castShadow = im.receiveShadow = true; scene.add(im); }
  const tiny = spots.filter(q => q[3] < .031 && q[6] === 'puff'), shop = puffs(spots.filter(q => !tiny.includes(q)), rnd, 8), mist = puffs(tiny, rnd, 6, 2); mist.mesh.castShadow = false; scene.add(shop.mesh, mist.mesh); const lu = petalUniforms({ c0: '#a9c48a', c1: '#27512f', c2: '#4f7f49', c3: '#86a96a', profile: [.45, .75, .25, 0], crease: .12, glow: .8, ao: .8 }), lm = petalMesh('leaf', leaves, lu, { roughness: .5 }, 3, 6, 6); scene.add(lm);

  // --- her bouquet, and where every blossom goes
  const AT = V(.46, 0, 3.02), turn = -.16, slots = [], r2 = rng(303); EMPTY.forEach(([x, z], b) => { for (let i = 0; i < 13; i++) { const k = Math.sqrt((i + .4) / 13), a = i * 2.4 + b; slots.push({ x: x + Math.cos(a) * k * .072, z: z + Math.sin(a) * k * .072, y: .06, h: .28 + .075 * (1 - k * k) + r2() * .045, az: a, tilt: k * .34, b }); } });
  const heroSlot = slots.findIndex(s => s.b === 4), seq = [heroSlot]; { const rest = slots.map((_, i) => i).filter(i => i !== heroSlot).sort((a, b) => Math.abs(slots[a].b - 4) + r2() * 2.4 - Math.abs(slots[b].b - 4) - r2() * 2.4); seq.push(...rest); }
  const tulips = [], inv = new THREE.Matrix4().makeRotationY(turn).setPosition(AT).invert(), blocked = (x, z) => Math.hypot(x - AT.x, z - AT.z) < .27 || (z < 1.84 && x > -3.1 && x < -.72) || (z < 1.95 && x > .72) || z < .75 || Math.hypot(x + 1.62, z - 1.05) < .1;
  const START = [0, 5.2, 7.0, 8.0, 8.8]; // the first one alone, then a few, then everyone
  const bouquet = makeBouquet((n, o) => {
    let s; if (n < slots.length) s = slots[seq[n]]; else { let x, z, t = 0; do { const a = r2() * 6.283, r = .35 + Math.sqrt(r2()) * 3.1; x = AT.x - .5 + Math.cos(a) * r * 1.25; z = AT.z - .1 + Math.sin(a) * r * .75; } while (blocked(x, z) && t++ < 60); s = { x, z, y: 0, h: .20 + r2() * .12, az: r2() * 6.283, tilt: r2() * .3 }; }
    const start = n < 5 ? START[n] : 9.4 + Math.pow((n - 5) / 894, .62) * 8.5, dur = n === 0 ? 4.6 : 2.6 + r2() * 1.2, dx = Math.cos(s.az) * s.tilt * s.h * .55, dz = Math.sin(s.az) * s.tilt * s.h * .55, to = V(s.x + dx, s.y + s.h, s.z + dz);
    tulips.push({ ...s, s: .056 + r2() * .012, col: o.c, birth: start + dur * .93, dur: n === 0 ? 4.4 : 3.2 + r2(), rise: false }); const q = to.clone().applyMatrix4(inv); return { at: [q.x, q.y, q.z], start, dur, world: to };
  });
  bouquet.group.position.copy(AT); bouquet.group.rotation.y = turn; scene.add(bouquet.group);
  // then the ground itself: they spread out from the buckets and into the road
  const more = []; { let t = 0; while (more.length < 2300 && t++ < 20000) { const x = -6.5 + r2() * 13.5, z = .7 + Math.pow(r2(), .8) * 9.5; if (blocked(x, z) || Math.abs(x) > 3.3 && z < 1.7) continue; const d = Math.hypot(x + 1.6, z - 1.7); more.push({ x, y: 0, z, h: .16 + r2() * .16, s: .050 + r2() * .016, col: BOUQUET[Math.floor(r2() * BOUQUET.length)], birth: 17.2 + d * .62 + r2() * 1.4, dur: 2.4 + r2() }); } }
  const T = [tulipCrowd(tulips.slice(0, 1), r2, { nu: 14, nv: 22, steps: 14 }), tulipCrowd(tulips.slice(1, slots.length), r2, { nu: 8, nv: 11, steps: 9 }), tulipCrowd(tulips.slice(slots.length), r2, { nu: 5, nv: 7, steps: 7 }), tulipCrowd(more, r2, { nu: 4, nv: 5, steps: 6, shadow: false })]; T.forEach(c => { c.group.visible = false; scene.add(c.group); });
  const hero = tulips[0], h0 = bouquet.order[0], heroFrom = V(h0.x, h0.y, h0.z).applyMatrix4(inv.clone().invert()), heroSeed = bouquet.group.children[0].geometry.attributes.aGoal.getW(h0.i * 17);

  const floor = wetFloor({ glsl: TARMAC, size: [60, 40], at: [0, 0, 16] }); floor.U.uMax.value = 1.5; scene.add(floor.mesh); box(scene, std('#a99a7c', .8), 1.5, .012, 1.2, 0, .006, -.9);

  // --- the houses either side
  { const side = canvas(1024, 1024, (g, W, H) => { const q = rng(12); g.fillStyle = '#1b1310'; g.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 7) for (let x = (y / 7 % 2) * 9; x < W; x += 18) { const v = 18 + q() * 16; g.fillStyle = `rgb(${v * 1.3},${v * .86},${v * .68})`; g.fillRect(x, y, 17, 6); } for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const x = 70 + c * 250, y = 90 + r * 300, on = q() < .42; g.fillStyle = '#4a443b'; g.fillRect(x - 14, y - 14, 138, 218); g.fillStyle = on ? ['#c98a46', '#a86c34', '#d9a765'][Math.floor(q() * 3)] : '#0a0d14'; g.fillRect(x, y, 110, 190); g.fillStyle = '#4a443b'; g.fillRect(x + 51, y, 8, 190); g.fillRect(x, y + 91, 110, 8); } });
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 13), new THREE.MeshBasicMaterial({ map: side, color: '#6a5f58' })); m.position.set(s * 14.6, 6.5, -.62); scene.add(m); } }

  // --- light
  const spot = (c, k, p, t, a, pen = .8, cast = true) => { const l = new THREE.SpotLight(c, k, 26, a, pen, 1.8); l.position.set(...p); l.target.position.set(...t); if (cast) { l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -.0005; l.shadow.normalBias = .012; l.shadow.radius = 4; l.shadow.camera.near = .5; l.shadow.camera.far = 16; l.shadow.autoUpdate = false; } scene.add(l, l.target); return l; };
  const key = spot('#ffc78c', 72, [4.6, 5.0, 6.6], [-.3, .6, 1.2], .62), porch = spot('#ffbe78', 40, [0, 2.9, -1.3], [0, 0, 3.0], .95, .9); spot('#ffd0a0', 30, [-5.6, 4.8, 6.0], [-1.4, 1.2, .4], .6, .9, false);
  for (const [x, y, z, k, c] of [[0, 2.3, -.7, 5.5, '#ffb765'], [-1.7, 1.86, 1.25, 2.6, '#ffc78a'], [1.6, 2.0, 1.35, 2.8, '#ffcf98'], [1.5, 1.05, 4.6, 1.15, '#ffd9b8']]) { const p = new THREE.PointLight(c, k, 6, 1.7); p.position.set(x, y, z); scene.add(p); }
  scene.add(new THREE.HemisphereLight('#2f4683', '#0b0906', .85));
  const glow = new THREE.PointLight('#ff7ab8', 0, 1.6, 1.6); scene.add(glow);
  const lampHead = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .78, .48).multiplyScalar(6) }); for (const [x, y, z] of [[-1.62, 1.90, 1.05], [1.55, 2.06, 1.15]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(.028, 14, 10), lampHead); m.position.set(x + .06, y, z + .05); scene.add(m); }
  const list = [], r3 = rng(5); for (let i = 0; i < 30; i++) list.push({ pos: [-14 + r3() * 28, .5 + r3() * 5, 14 + r3() * 16], size: .05, power: .8, color: ['#ffb768', '#ffd9a8', '#ff4a2e', '#ffe6c4', '#74e0a0'][Math.floor(r3() * 5)], seed: i }); for (let i = 0; i < 90; i++) list.push({ pos: [-4 + r3() * 8, r3() * 3, .4 + r3() * 5], size: .0013, power: .35, wander: .5, color: '#ffd9a0', seed: 200 + i });
  const overlay = new THREE.Scene(), pts = lensPoints(list); pts.material.uniforms.leak.value = 0; overlay.add(pts);

  const cam = new THREE.PerspectiveCamera(38, 1, .08, 90), SHOT = { wide: [[.35, 1.55, 9.4], [.05, 1.78, 0], 38], empty: [[-1.05, 1.02, 3.75], [-1.86, .30, 1.45], 36], bouquet: [[.90, .66, 4.06], [.45, .215, 2.99], 27] };
  const state = { p: V(...SHOT.wide[0]), q: V(...SHOT.wide[1]), fov: 38, wave: -1, focus: null, near: 1, bouquet: true, glow: null }; let lastShade = -1;
  return {
    scene, cam, overlay, state, SHOT, hero: { from: heroFrom, to: V(hero.x + Math.cos(hero.az) * hero.tilt * hero.h * .55, hero.y + hero.h, hero.z + Math.sin(hero.az) * hero.tilt * hero.h * .55), dur: 4.6, at(k) { const f = h0, g = h0.goal.at; return V(...flight([f.x, f.y, f.z], g, k, heroSeed)).applyMatrix4(inv.clone().invert()); } },
    look: { focus: 8, aperture: 2.2, maxBlur: 10, bloom: .14, exposure: 1.3, vignette: .9, grain: .032 },
    warm(on) { T.forEach(c => { c.group.visible = on; }); },
    tick(t, dt, mx, my) {
      const s = state, grow = s.wave >= 0; T.forEach((c, i) => { c.group.visible = s.wave > [3, 6, 9, 16.5][i]; c.u.uTime.value = t; c.u.uWave.value = Math.max(0, s.wave); }); bouquet.u.uWave.value = Math.max(0, s.wave); if (bouquet.group.visible !== s.bouquet) { bouquet.group.visible = s.bouquet; lastShade = -1; key.shadow.needsUpdate = porch.shadow.needsUpdate = true; } if (s.glow) { glow.position.copy(s.glow); glow.intensity += (.16 - glow.intensity) * Math.min(1, dt * 3); } else glow.intensity *= Math.max(0, 1 - dt * 1.5); bouquet.mesh.visible = s.wave < 24; shop.u.uTime.value = mist.u.uTime.value = lu.uTime.value = bouquet.u.uTime.value = t;
      const due = grow ? Math.floor(s.wave * 6) : 0; if (due !== lastShade) { key.shadow.needsUpdate = porch.shadow.needsUpdate = true; lastShade = due; }
      pts.material.uniforms.t.value = t; CH.rotation.z = Math.sin(t * .7) * .006;
      cam.fov = s.fov; const k = s.near * .05 * s.p.distanceTo(s.q); cam.position.set(s.p.x + mx * k + Math.sin(t * .21) * k * .12, s.p.y - my * k * .5 + Math.sin(t * .27) * k * .08, s.p.z); cam.lookAt(s.q); cam.updateProjectionMatrix(); this.look.focus = s.focus ?? cam.position.distanceTo(s.q);
    },
    before(r) { const v = T.map(c => c.group.visible); T[2].group.visible = T[3].group.visible = false; floor.reflect(r, scene, cam); T.forEach((c, i) => { c.group.visible = v[i]; }); },
    thin(k) { T[3].thin(k); },
  };
}
