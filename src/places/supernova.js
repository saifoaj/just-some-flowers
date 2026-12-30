import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NOISE } from '../render/noise.glsl.js';
import { nightEnvironment, lensPoints } from '../render/pipeline.js';
import { makeTulip, rng } from '../flowers/flowers.js';
import { BOUQUET } from '../flowers/species.js';
import { tulipCrowd } from '../flowers/crowd.js';
import { makeFloor } from './floor.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const std = (color, roughness = .6, metalness = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
export const add = (parent, geo, mat, x = 0, y = 0, z = 0, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = shadow; parent.add(m); return m; };
export const box = (parent, mat, w, h, d, x, y, z, shadow) => add(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z, shadow);
export const tube = (pts, r, seg = 40, closed = false, rs = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'centripetal'), seg, r, rs, closed);
export function rod(a, b, r, seg = 6) { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); return g; }
export const merge = (list) => mergeGeometries(list.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); return n; }));
export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t; }

/** Painted plaster and brick with a little life in them. */
export function surface(mat, code, key) {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; ${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>\n${code}`);
  };
  mat.customProgramCacheKey = () => key; return mat;
}
export const plaster = (c, r = .62) => surface(std(c, r), 'diffuseColor.rgb*=.86+.22*fbm(vW.xy*2.3+vW.z)+.06*vnoise(vW.xy*60.); diffuseColor.rgb*=mix(.72,1.,smoothstep(.0,.55,vW.y));', 'plaster');
const brick = () => surface(std('#ffffff', .9), /* glsl */`{ vec2 b=vec2(vW.x+vW.z,vW.y)/vec2(.225,.075); b.x+=.5*mod(floor(b.y),2.); vec2 id=floor(b),f=fract(b);
  float m=smoothstep(.0,.05,min(f.x,1.-f.x))*smoothstep(.0,.14,min(f.y,1.-f.y)); vec3 c=mix(vec3(.085,.062,.050),vec3(.17,.125,.095),h21(id))*(.6+.7*fbm(vW.xy*1.4)); diffuseColor.rgb=mix(vec3(.13,.12,.105),c,m); }`, 'brick');

/** Rooms behind glass are drawn already lit, so they glow the way they do from the street. */
export function room(color, k = 1, tile = 0) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(color) }, k: { value: k }, tile: { value: tile } },
    vertexShader: 'varying vec3 w,n; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; n=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec3 w,n; uniform vec3 c; uniform float k,tile; ${NOISE} void main(){ vec3 a=c;
      float top=exp(-.34*max(3.3-w.y,0.)), up=.72+.28*abs(n.y)+.16*abs(n.z); float ao=smoothstep(-.1,.75,w.y)*.45+.55;
      if(tile>0.){ vec2 q=(abs(n.z)>.5?w.xy:w.zy)/tile; vec2 f=fract(q); float g=smoothstep(0.,.05,min(min(f.x,1.-f.x),min(f.y,1.-f.y))); a*=mix(.62,1.,g)*(.92+.12*h21(floor(q))); }
      float bulb=.75+.5*exp(-2.2*pow(abs(fract((w.x+2.6)/2.)-.5)-.5,2.)*4.); vec3 l=vec3(1.,.69,.33)*(1.5*top*bulb+.20)*up*ao; gl_FragColor=vec4(a*l*k*1.42,1.); }` });
}

/** Other people's shops: a warm blur of shelves and lamps. */
export function shopWindow(color, k, seed) {
  return new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(color) }, k: { value: k }, s: { value: seed } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; uniform vec3 c; uniform float k,s; ${NOISE} void main(){ vec2 q=u*vec2(4.4,2.1); float l=.12+1.05*smoothstep(.05,1.,u.y); l*=.35+1.1*fbm(q*vec2(1.6,1.1)+s*9.); float crowd=smoothstep(.46,.62,fbm(vec2(q.x*2.6+s*5.,q.y*.9+s))-.42*(u.y-.35)); l*=1.-.72*crowd;
      vec2 p=vec2(fract(q.x*.9+s*.3)-.5,(u.y-.84)*2.1); l+=exp(-dot(p,p)*140.)*7.; float e=smoothstep(0.,.03,min(min(u.x,1.-u.x)*4.4,min(u.y,1.-u.y)*2.1)); gl_FragColor=vec4(c*l*k*e,1.); }` });
}

/** x, z, and the point each chair faces */
const CHAIRS = [[-3.20, .74, -2.62, .74], [-2.80, 1.42, -2.18, 1.14], [-1.55, 1.24, -2.18, 1.12], [-1.86, .66, -2.62, .74]];

function furniture() {
  const g = new THREE.Group(), iron = std('#0b0b0c', .38, .75);
  const chair = () => {
    const W = .255, D = .40, seat = .44, parts = [], path = (th, s, y) => V(Math.sign(Math.cos(th)) * Math.pow(Math.abs(Math.cos(th)), .62) * W * s, y, .20 - Math.pow(Math.sin(th), .72) * D * s);
    const railY = (th) => .62 + .20 * Math.pow(Math.sin(th), .8), loop = [], rail = [];
    for (let i = 0; i <= 30; i++) { const th = i / 30 * Math.PI; loop.push(path(th, 1, seat)); rail.push(path(th, 1.10, railY(th))); }
    parts.push(tube([...loop], .011, 80), rod(loop[0], loop[30], .011, 8), tube([V(W * 1.02, seat, .235), V(W * 1.12, .56, .23), ...rail, V(-W * 1.12, .56, .23), V(-W * 1.02, seat, .235)], .013, 110));
    for (let i = 1; i < 27; i++) { const th = i / 27 * Math.PI, a = path(th, 1, seat), b = path(th, 1.10, railY(th)), m = a.clone().lerp(b, .5); m.y -= .01; parts.push(rod(a, b, .0038, 5)); }
    for (let i = 1; i < 17; i++) { const x = -W + i / 17 * 2 * W, t = Math.pow(1 - Math.pow(Math.abs(x) / W, 1 / .62), .5), z1 = .20 - Math.pow(Math.max(t, 0), .72) * D; parts.push(rod(V(x, seat, .20), V(x, seat, z1), .0038, 5)); }
    for (const [x, z] of [[1, .18], [-1, .18], [.72, -.18], [-.72, -.18]]) parts.push(rod(V(x * W * .97, seat, z), V(x * W * 1.08, .0, z * 1.22), .012, 8));
    const m = new THREE.Mesh(merge(parts), iron); m.castShadow = m.receiveShadow = true; return m;
  };
  const table = () => {
    const parts = [new THREE.CylinderGeometry(.335, .335, .014, 64), new THREE.TorusGeometry(.335, .011, 8, 64).rotateX(Math.PI / 2)]; parts.forEach(p => p.translate(0, .735, 0));
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .5, c = Math.cos(a), s = Math.sin(a); parts.push(tube([V(c * .25, .73, s * .25), V(c * .15, .60, s * .15), V(c * .13, .36, s * .13), V(c * .30, .0, s * .30)], .0105, 24)); }
    parts.push(new THREE.TorusGeometry(.135, .007, 6, 40).rotateX(Math.PI / 2).translate(0, .42, 0));
    const m = new THREE.Mesh(merge(parts), iron); m.castShadow = m.receiveShadow = true; return m;
  };
  // four identical single chairs, two to a table
  for (const [x, z, tx, tz] of CHAIRS) { const c = chair(); c.position.set(x, 0, z); c.rotation.y = Math.atan2(tx - x, tz - z); g.add(c); }
  const t1 = table(); t1.position.set(-2.18, 0, 1.12); const t2 = table(); t2.position.set(-2.62, 0, .72); g.add(t1, t2);
  const bottle = (c, x, z) => { const p = [[0, 0], [.029, 0], [.031, .01], [.031, .118], [.026, .135], [.022, .14], [.022, .152], [.012, .158], [.005, .20], [0, .20]].map(q => new THREE.Vector2(...q)); add(g, new THREE.LatheGeometry(p, 28), new THREE.MeshPhysicalMaterial({ color: c, roughness: .32, clearcoat: .5 }), x, .743, z); };
  bottle('#f2b705', -2.28, 1.10); bottle('#c4120e', -2.06, 1.17); box(g, std('#d9d6cf', .5), .10, .13, .075, -2.17, .81, 1.02); box(g, std('#ffffff', .9), .07, .03, .004, -2.17, .885, 1.02);
  return g;
}

export async function makeSupernova(renderer) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(.0035, .0052, .0098); scene.fog = new THREE.FogExp2(new THREE.Color(.006, .0075, .011), .022);
  scene.environment = nightEnvironment(renderer, [[-9, 4, 6, 2.5, 2.5, '#ffc88a', 7], [8, 5, 7, 2, 2, '#ffd6a0', 6], [0, 2, -8, 7, 3, '#ffbf70', 2.2], [3, 8, 9, 9, 3, '#31426e', .8]], '#0a1122', '#050506'); scene.environmentIntensity = .34;
  const cream = plaster('#cfc3a6'), white = plaster('#c9c4b8', .5), black = std('#0a0a0b', .42, .6), brass = std('#b98a3e', .28, .95), S = new THREE.Group(); scene.add(S);

  // shop front with two arched openings
  const wall = new THREE.Shape([[-3.75, 0], [2.95, 0], [2.95, 3.92], [-3.75, 3.92]].map(p => new THREE.Vector2(...p)));
  const arch = (cx, hw, y0, ys) => { const p = new THREE.Path(); p.moveTo(cx - hw, y0); p.lineTo(cx - hw, ys); p.absarc(cx, ys, hw, Math.PI, 0, true); p.lineTo(cx + hw, y0); p.closePath(); return p; };
  const win = { x: -1.95, hw: .82, y0: 1.04, ys: 2.36 }, door = { x: .78, hw: .74, y0: .16, ys: 2.52 };
  wall.holes.push(arch(win.x, win.hw, win.y0, win.ys), arch(door.x, door.hw, door.y0, door.ys));
  add(S, new THREE.ExtrudeGeometry(wall, { depth: .40, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2, curveSegments: 48 }), cream, 0, 0, -.40);
  for (const o of [win, door]) {
    for (let i = 0; i < 8; i++) add(S, new THREE.TorusGeometry(o.hw + .075 + i * .021, .0062, 6, 64, Math.PI), std('#2a2118', .4, .7), o.x, o.ys, .022);
    const back = new THREE.Mesh(new THREE.RingGeometry(o.hw + .06, o.hw + .235, 64, 1, 0, Math.PI), std('#0c0a08', .9)); back.position.set(o.x, o.ys, .014); S.add(back);
    add(S, new THREE.TorusGeometry(o.hw - .02, .032, 10, 64, Math.PI), white, o.x, o.ys, -.20); box(S, white, o.hw * 2, .085, .10, o.x, o.ys, -.20);
  }
  for (const x of [-.52, -3.32]) { add(S, new THREE.CylinderGeometry(.155, .165, 2.30, 40), cream, x, 1.33, .06); add(S, new THREE.CylinderGeometry(.215, .215, .12, 40), cream, x, .06, .06); add(S, new THREE.TorusGeometry(.17, .035, 12, 40).rotateX(Math.PI / 2), cream, x, .15, .06); add(S, new THREE.CylinderGeometry(.215, .165, .10, 40), cream, x, 2.52, .06); box(S, cream, .46, .07, .36, x, 2.60, .06); }
  // sash window
  const wy = (win.y0 + win.ys) / 2, wh = win.ys - win.y0;
  for (const dx of [-win.hw + .04, 0, win.hw - .04]) box(S, white, .075, wh, .08, win.x + dx, wy, -.20);
  box(S, white, win.hw * 2, .07, .08, win.x, win.y0 + .035, -.20); box(S, white, win.hw * 2 + .22, .07, .22, win.x, win.y0 - .02, .05);
  for (const dx of [-win.hw / 2, win.hw / 2]) box(S, white, win.hw - .07, .035, .05, win.x + dx, wy + .05, -.19);
  // door, brass bars, black step
  const dh = door.ys - door.y0;
  for (const [dx, w] of [[-door.hw + .035, .07], [door.hw - .035, .07], [-door.hw + .15, .13], [.36, .13], [.50, .07]]) box(S, white, w, dh, .07, door.x + dx, door.y0 + dh / 2, -.20);
  box(S, white, 1.0, .20, .06, door.x - .14, door.y0 + .10, -.19); box(S, white, 1.0, .11, .06, door.x - .14, door.ys - .09, -.19);
  for (let i = 0; i < 4; i++) { add(S, new THREE.CylinderGeometry(.0115, .0115, .92, 14).rotateZ(Math.PI / 2), brass, door.x - .14, 1.10 + i * .052, -.09); }
  for (const dx of [-.56, .28]) box(S, brass, .035, .24, .05, door.x + dx, 1.18, -.12);
  const stone = std('#101013', .3); box(S, stone, 1.86, .16, .55, door.x, .08, .10); for (let i = 0; i < 3; i++) box(S, std('#6d6a62', .5), 1.8, .004, .006, door.x, .161, .20 + i * .04, false);

  // inside
  const R = new THREE.Group(); scene.add(R);
  const plane = (w, h, mat, x, y, z, rx = 0, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); R.add(m); return m; };
  plane(6.6, 3.6, room('#e9dfc6', 1, .15), -.4, 1.75, -4.6); plane(6.6, 4.3, room('#b9a988', .9), -.4, .16, -2.5, -Math.PI / 2); plane(6.6, 4.3, room('#fff4dc', 1.5), -.4, 3.42, -2.5, Math.PI / 2);
  plane(4.3, 3.6, room('#d9c8a2'), -3.7, 1.75, -2.5, 0, Math.PI / 2); plane(4.3, 3.6, room('#d9c8a2'), 2.9, 1.75, -2.5, 0, -Math.PI / 2);
  const rb = (c, k, w, h, d, x, y, z, t) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), room(c, k, t)); m.position.set(x, y, z); R.add(m); };
  rb('#f0b400', 1.1, 2.9, .92, .55, 1.35, .62, -2.35); rb('#d8d5cc', 1.2, 3.0, .05, .65, 1.35, 1.10, -2.35); rb('#8f9090', 1.0, 3.6, .75, .8, .9, 2.65, -4.1); rb('#aeb0b0', .9, 4.6, .9, .7, .4, .6, -4.2); rb('#7a5a38', .8, 1.5, .06, .42, -1.95, 1.03, -.72);
  for (let i = 0; i < 4; i++) { const h = [.30, .22, .34, .16][i], m = new THREE.Mesh(new THREE.CylinderGeometry(.045, .034, h, 20), room('#f7f2e6', 1.25)); m.position.set(-2.52 + i * .115, 1.06 + h / 2, -.62); R.add(m); }
  // what you can make out through the window: shelves, pendants, stools at the counter
  rb('#6b4c2e', .7, .28, .045, 2.6, -3.52, 1.62, -2.6); rb('#6b4c2e', .7, .28, .045, 2.6, -3.52, 2.12, -2.6);
  { const r = rng(9); for (let i = 0; i < 26; i++) { const h = .12 + r() * .2, m = new THREE.Mesh(new THREE.CylinderGeometry(.035 + r() * .02, .035, h, 14), room(['#f2ead8', '#d9b13a', '#b03a24', '#e6dcc8', '#7a8f6a'][Math.floor(r() * 5)], .8)); m.position.set(-3.50, (i % 2 ? 2.145 : 1.645) + h / 2, -1.45 - (i / 26) * 2.3); R.add(m); } }
  for (const [x, z] of [[-2.9, -1.5], [-2.3, -2.4], [-1.5, -1.6]]) { const sh = new THREE.Mesh(new THREE.SphereGeometry(.15, 28, 14, 0, Math.PI * 2, 0, Math.PI * .5), room('#e9b23a', 1.1)); sh.position.set(x, 2.46, z); R.add(sh); const b = new THREE.Mesh(new THREE.SphereGeometry(.055, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .80, .48).multiplyScalar(9) })); b.position.set(x, 2.45, z); R.add(b); add(R, rod(V(x, 2.6, z), V(x, 3.4, z), .004), black, 0, 0, 0, false); }
  for (const x of [-2.95, -2.35, -1.75, -1.15]) { const p = [new THREE.CylinderGeometry(.16, .16, .05, 24).translate(0, .82, 0), new THREE.CylinderGeometry(.018, .018, .66, 10).translate(0, .48, 0), new THREE.CylinderGeometry(.15, .17, .02, 24).translate(0, .18, 0)]; const m = new THREE.Mesh(merge(p), room('#4a4640', .9)); m.position.set(x, 0, -1.15); R.add(m); }
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .80, .48).multiplyScalar(4) }); for (const x of [-2.6, -.6, 1.4]) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.3, .03, .14), glow); m.position.set(x, 3.38, -2.1); R.add(m); }
  const word = (txt, w, h, style) => canvas(1024, Math.round(1024 * h / w), (g, W, H) => { g.clearRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle'; style(g, W, H, txt); });
  const sign = word('SUPERNOVA', 1.5, .3, (g, W, H, t) => { g.font = `900 italic ${H * .74}px "Arial Black",Impact,sans-serif`; g.fillStyle = '#1a1512'; g.fillText(t, W / 2, H / 2, W * .95); });
  plane(1.5, .3, new THREE.MeshBasicMaterial({ map: sign, transparent: true }), 1.0, 1.72, -4.55);
  const open = canvas(256, 160, (g, W, H) => { g.fillStyle = '#b01218'; g.fillRect(0, 0, W, H); g.strokeStyle = '#f3e4d0'; g.lineWidth = 8; g.strokeRect(12, 12, W - 24, H - 24); g.fillStyle = '#f7ead8'; g.font = '900 78px "Arial Black",Impact,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('OPEN', W / 2, H / 2 + 5); });
  plane(.27, .17, new THREE.MeshBasicMaterial({ map: open, color: '#d8c4a8', side: THREE.DoubleSide }), door.x - .16, 1.86, -.26); add(R, rod(V(door.x - .26, 1.94, -.26), V(door.x - .16, 2.10, -.26), .002), black, 0, 0, 0, false); add(R, rod(V(door.x - .06, 1.94, -.26), V(door.x - .16, 2.10, -.26), .002), black, 0, 0, 0, false);
  const menu = canvas(512, 256, (g) => { g.fillStyle = '#4a3b2c'; g.font = '500 26px Helvetica,Arial,sans-serif'; ['CLASSIC CHEESEBURGER', 'HOUSE CHEESEBURGER', 'FRIES', 'CHEESE SAUCE'].forEach((t, i) => g.fillText(t, 40, 60 + i * 48)); });
  plane(.95, .475, new THREE.MeshBasicMaterial({ map: menu, transparent: true }), door.x + .02, door.ys + .30, -.215);
  // glass
  const glass = new THREE.MeshPhysicalMaterial({ color: '#0b0d10', roughness: .02, metalness: 0, transparent: true, opacity: .10, envMapIntensity: 2.4, specularIntensity: 1, depthWrite: false });
  for (const o of [win, door]) { const sh = new THREE.Shape(); sh.moveTo(o.x - o.hw, o.y0); sh.lineTo(o.x - o.hw, o.ys); sh.absarc(o.x, o.ys, o.hw, Math.PI, 0, true); sh.lineTo(o.x + o.hw, o.y0); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh, 40), glass); m.position.z = -.205; scene.add(m); }
  const fan = new THREE.Mesh(new THREE.CircleGeometry(door.hw - .02, 48, 0, Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .74, .40).multiplyScalar(1.25) })); fan.position.set(door.x, door.ys, -.235); R.add(fan);

  // awning
  const sag = (u) => -.045 * Math.sin(u * Math.PI), aw = new THREE.PlaneGeometry(1, 1, 60, 20), ap = aw.attributes.position; const ax0 = -3.62, ax1 = 2.82;
  for (let i = 0; i < ap.count; i++) { const u = ap.getX(i) + .5, v = ap.getY(i) + .5; ap.setXYZ(i, ax0 + (ax1 - ax0) * u, 3.66 - .78 * v + sag(v) + .006 * Math.sin(u * 60) * v, .02 + 1.68 * v); } aw.computeVertexNormals();
  const cloth = surface(std('#d8cda9', .85, 0, { side: THREE.DoubleSide }), 'diffuseColor.rgb*=.92+.1*vnoise(vW.xz*220.)+.10*(fbm(vW.xz*1.6)-.5);', 'cloth'); add(S, aw, cloth);
  const val = canvas(2048, 88, (g, W, H) => { g.fillStyle = '#d8cda9'; g.fillRect(0, 0, W, H); g.font = `italic 900 ${H * .74}px "Arial Black",Impact,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = '#6f6bb0'; const x = W * .5; g.strokeText('SUPERNOVA', x, H * .54, 470); g.fillStyle = '#d8cda9'; g.fillText('SUPERNOVA', x, H * .54, 470); });
  const vg = new THREE.PlaneGeometry(ax1 - ax0, .277, 80, 1); { const p = vg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, .008 * Math.sin(p.getX(i) * 9) * (p.getY(i) < 0 ? 1 : 0)); vg.computeVertexNormals(); }
  const vm = add(S, vg, std('#ffffff', .85, 0, { map: val, emissiveMap: val, emissive: '#ffcf96', emissiveIntensity: .10, side: THREE.DoubleSide }), (ax0 + ax1) / 2, 2.742, 1.70); vm.castShadow = true;
  add(S, rod(V(ax0, 2.878, 1.69), V(ax1, 2.878, 1.69), .022, 12), black); box(S, black, ax1 - ax0, .16, .16, (ax0 + ax1) / 2, 3.72, .08);
  for (const x of [-3.05, -.52, 2.3]) { add(S, rod(V(x, 2.72, .03), V(x + .02, 2.86, 1.66), .017, 10), black); box(S, black, .09, .16, .05, x, 2.72, .02); }

  // cornice, brick and sash windows above
  for (const [y, h, d] of [[3.98, .16, .30], [4.10, .08, .40], [4.17, .06, .46]]) box(S, white, 6.9, h, d, -.40, y, d / 2 - .1);
  const upper = new THREE.Shape([[-3.75, 4.2], [2.95, 4.2], [2.95, 12], [-3.75, 12]].map(p => new THREE.Vector2(...p)));
  const uw = []; for (const y of [5.0, 8.4]) for (const x of [-2.75, -.42, 1.9]) { const h = y < 6 ? 2.2 : 1.8, p = new THREE.Path(); p.moveTo(x - .55, y); p.lineTo(x - .55, y + h); p.lineTo(x + .55, y + h); p.lineTo(x + .55, y); p.closePath(); upper.holes.push(p); uw.push([x, y, h]); }
  add(S, new THREE.ExtrudeGeometry(upper, { depth: .24, bevelEnabled: false }), brick(), 0, 0, -.24);
  const dark = std('#07090d', .08, .3), lit = shopWindow('#ff9a48', .20, 5);
  uw.forEach(([x, y, h], i) => { add(S, new THREE.PlaneGeometry(1.1, h), i === 1 ? lit : dark, x, y + h / 2, -.20, false); for (const dx of [-.52, 0, .52]) box(S, white, dx ? .06 : .03, h, .06, x + dx, y + h / 2, -.16); for (const k of [0, .5, 1]) box(S, white, 1.1, .055, .07, x, y + .03 + k * (h - .06), -.16); box(S, white, 1.36, .09, .24, x, y - .05, .02); });

  // railings under the window
  { const parts = [], z = .46, a = -3.05, b = -.80; for (const y of [.12, .86]) parts.push(new THREE.BoxGeometry(b - a, .022, .03).translate((a + b) / 2, y, z));
    for (let i = 0; i <= 20; i++) { const x = a + (b - a) * i / 20, post = i % 20 === 0, r = post ? .021 : .0085, h = post ? 1.06 : .98; parts.push(new THREE.CylinderGeometry(r, r, h, 8).translate(x, h / 2, z), new THREE.SphereGeometry(r * 1.9, 10, 8).translate(x, h, z), new THREE.ConeGeometry(r * 1.7, r * 8, 8).translate(x, h + r * 5, z)); }
    for (let k = 0; k < 4; k++) { const x = a + (b - a) * (k + .5) / 4; for (const [dy, s] of [[.60, 1], [.40, -1]]) for (const m of [-1, 1]) { const p = []; for (let i = 0; i <= 26; i++) { const t = i / 26 * 3.4 * Math.PI, r = .060 * (1 - i / 30); p.push(V(x + m * (.045 - Math.cos(t) * r * .8 + .01), dy + s * Math.sin(t) * r, z)); } parts.push(tube(p, .0055, 60, false, 6)); } }
    const m = new THREE.Mesh(merge(parts), black); m.castShadow = m.receiveShadow = true; S.add(m); }
  scene.add(furniture());

  // next door and the terrace running off down the street
  const N = new THREE.Group(); scene.add(N); box(N, white, .55, 4.1, .5, -4.05, 2.05, -.12); box(N, std('#0c0d10', .35), .95, 2.7, .08, -4.85, 1.35, -.28); box(N, white, .95, 1.4, .3, -4.85, 3.4, -.2);
  const navy = std('#0a0f1f', .8, 0, { side: THREE.DoubleSide }), na = new THREE.PlaneGeometry(4.0, 1.95); na.rotateX(-Math.PI / 2 + .47); add(N, na, navy, -7.4, 3.05, .82); box(N, navy, 4.0, .34, .02, -7.4, 2.45, 1.70); box(N, navy, 4.6, 4.1, .3, -7.5, 2.05, -.40);
  const inside = shopWindow('#ff9c48', .30, 3); add(N, new THREE.PlaneGeometry(3.6, 2.2), inside, -7.4, 1.35, -.2, false); for (let i = 0; i < 5; i++) box(N, black, .05, 2.3, .05, -9.2 + i * .9, 1.2, -.12);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.17, .014, 8, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .85, .12).multiplyScalar(5) })); ring.scale.y = .62; ring.position.set(-7.1, 1.95, -.05); N.add(ring);
  const rnd = rng(12), bm = brick(), wm = plaster('#a9a499');
  for (let i = 0; i < 9; i++) { const x = -6.9 - i * 6.3, off = (rnd() - .5) * .3; if (i) box(N, wm, 6.2, 4.1, .6, x, 2.05, -.35 + off); box(N, bm, 6.2, 8.5, .6, x, 8.4, -.35 + off); box(N, white, 6.25, .22, .9, x, 4.2, -.15 + off);
    for (const wx of [-2, 0, 2]) for (const y of [6, 9.4]) { const on = rnd() < .22; add(N, new THREE.PlaneGeometry(1.05, 2), on ? shopWindow('#ffa050', .10 + rnd() * .16, i + wx) : dark, x + wx, y, -.03 + off, false); box(N, white, 1.2, .08, .16, x + wx, y - 1.04, .02 + off, false); }
    if (i) add(N, new THREE.PlaneGeometry(4.4, 2.1), shopWindow(rnd() < .7 ? '#ffb768' : '#ffc583', .16 + rnd() * .42, i), x, 1.5, -.02 + off, false); }

  const floor = makeFloor(); scene.add(floor.mesh);

  // light: the room spilling out through the arches, the awning's own glow, and the street lamps
  const spill = (o, k) => { const l = new THREE.SpotLight('#ffbe72', k, 9, .72, .55, 1.6); l.position.set(o.x + .05, 3.15, -1.9); l.target.position.set(o.x - .05, -.3, 2.3); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.camera.near = .6; l.shadow.camera.far = 9; l.shadow.bias = -.0008; l.shadow.normalBias = .03; l.shadow.radius = 5; scene.add(l, l.target); return l; };
  const lights = [spill(win, 88), spill(door, 104)];
  for (const [x, y, z, k] of [[-1.95, 2.50, .95, 1.9], [.8, 2.55, .95, 2.2]]) { const p = new THREE.PointLight('#ffb765', k, 5.5, 1.7); p.position.set(x, y, z); scene.add(p); }
  const nb = new THREE.PointLight('#ff9d52', 1.1, 6, 1.8); nb.position.set(-7.3, 1.8, 1.0); scene.add(nb);
  const lampPost = (x, z, cast) => { const g = new THREE.Group(), parts = [new THREE.CylinderGeometry(.045, .07, 4.7, 16).translate(0, 2.35, 0), new THREE.CylinderGeometry(.11, .13, .7, 16).translate(0, .35, 0), new THREE.CylinderGeometry(.24, .13, .06, 6).translate(0, 5.32, 0), new THREE.ConeGeometry(.22, .2, 6).translate(0, 5.45, 0), new THREE.BoxGeometry(.7, .025, .025).translate(0, 4.45, 0)];
    const lampId = x < 0 ? 'lampA' : 'lampB', m = new THREE.Mesh(merge(parts), black); m.castShadow = false; const h = new THREE.Mesh(new THREE.CylinderGeometry(.19, .10, .52, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .74, .42).multiplyScalar(9) })); h.position.y = 5.0; h.userData.on = lampId; g.add(m, h); g.position.set(x, 0, z); scene.add(g);
    if (cast) { const l = new THREE.SpotLight('#ffc78c', cast, 26, 1.05, .8, 1.7); l.position.set(x, 4.9, z); l.target.position.set(x + (x > 0 ? -3.4 : 1.2), 0, z - 1.9); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -.0006; l.shadow.normalBias = .02; l.shadow.radius = 4; l.shadow.camera.near = 1; l.shadow.camera.far = 20; l.userData.on = lampId; scene.add(l, l.target); lights.push(l); } };
  lampPost(-7.6, 4.15, 26); lampPost(-21, 4.15, 0); lampPost(-36, 4.15, 0); lampPost(6.4, 4.15, 17);
  const moon = new THREE.HemisphereLight('#2a3f78', '#0a0806', .75); scene.add(moon);

  const list = [], r2 = rng(77);
  for (let i = 0; i < 46; i++) { const x = -16 - r2() * 46; list.push({ pos: [x, .5 + r2() * r2() * 6, 3 + r2() * 8], size: .05, power: .5 + r2() * .9, color: ['#ffb768', '#ffd9a8', '#ff4a2e', '#ffe6c4', '#ff9440', '#74e0a0'][Math.floor(r2() * 6)], seed: i }); }
  for (const x of [-7.6, -21, -36]) list.push({ pos: [x, 5, 4.15], size: .16, power: .9, color: '#ffc27a', seed: x });
  for (let i = 0; i < 70; i++) list.push({ pos: [-4 + r2() * 7, r2() * 3, .6 + r2() * 3.2], size: .0013, power: .35, wander: .5, color: '#ffd9a0', seed: 200 + i });
  const overlay = new THREE.Scene(), pts = lensPoints(list); pts.material.uniforms.leak.value = 0; overlay.add(pts);

  // the ending: tulips round the two tables, over the pavement and away down the street
  const garden = new THREE.Group(), tulips = [], r3 = rng(5); scene.add(garden);
  const seats = [...CHAIRS, [-2.18, 1.12], [-2.62, .72]];
  const beds = [[], [], []], hue = () => BOUQUET[Math.floor(r3() * 12)], clash = (x, z, d) => beds.some(b => b.some(t => Math.abs(t.x - x) < d && Math.hypot(t.x - x, t.z - z) < d)), step = (x, z) => x > -.45 && x < 1.75 && z < .62;
  const plant = (bed, n, spot, h0, h1, d) => { let tries = 0; while (bed.length < n && tries++ < n * 14) { const [x, z] = spot(); if (z < .24 || step(x, z) || clash(x, z, d)) continue; const far = Math.hypot(x + 2.2, z - 1.1); bed.push({ x, y: 0, z, h: h0 + r3() * (h1 - h0), s: .056 + r3() * .024, col: hue(), birth: .3 + Math.min(6.4, far * .62) + r3() * .9, dur: 2.6 + r3() * 1.2, tilt: r3() * .24 }); } };
  plant(beds[0], 210, () => { const [a, b] = seats[Math.floor(r3() * seats.length)], w = r3() * 6.283, q = .16 + Math.pow(r3(), .7) * .95; return [a + Math.cos(w) * q, b + Math.sin(w) * q]; }, .24, .36, .080);
  plant(beds[1], 980, () => [-6 + r3() * 10.4, .3 + Math.pow(r3(), .85) * 5.0], .20, .34, .068); plant(beds[2], 2100, () => [-6 - Math.pow(r3(), 1.25) * 26, .35 + r3() * 7.2], .20, .34, .06);
  const crowds = [tulipCrowd(beds[0], r3, { nu: 8, nv: 11, steps: 9 }), tulipCrowd(beds[1], r3, { nu: 6, nv: 8, steps: 7, shadow: false }), tulipCrowd(beds[2], r3, { nu: 4, nv: 5, steps: 6, shadow: false })]; for (const c of crowds) garden.add(c.group); const ray = new THREE.Vector3();
  const one = makeTulip({ seed: 41, colour: 'pink', detail: .8, dew: 60, stemLength: 2.3 }); garden.add(one.group); tulips.push({ ...one, x: -2.36, z: 1.24, s: .078, y: .745, delay: 0, stem: 2.3 });
  add(garden, new THREE.CylinderGeometry(.031, .026, .115, 28, 1, true), new THREE.MeshPhysicalMaterial({ color: '#dfeaf0', roughness: .03, transparent: true, opacity: .22, side: THREE.DoubleSide, envMapIntensity: 3 }), -2.36, .80, 1.24, false);

  // everything that gives light, sorted by which switch turns it on
  const state = { open: 0, lampA: 1, lampB: 1, shop: 1, sky: 1, x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 0 }, power = [], env = scene.environmentIntensity, bg = scene.background.clone();
  scene.traverse(o => { const on = o.userData.on ?? 'shop', m = o.material; if (o.isHemisphereLight) power.push(['sky', k => { o.intensity = .75 * k; }]); else if (o.isLight) { const v = o.intensity; power.push([on, k => { o.intensity = v * k; }]); } else if (m?.uniforms?.k) { const v = m.uniforms.k.value; power.push([on, k => { m.uniforms.k.value = v * k; }]); } else if (m?.isMeshBasicMaterial) { const c = m.color.clone(); power.push([on, k => { m.color.copy(c).multiplyScalar(k); }]); } });
  vm.material.emissiveIntensity = .1; power.push(['shop', k => { vm.material.emissiveIntensity = .1 * k; }]);
  const cam = new THREE.PerspectiveCamera(40, 1, .1, 130), pull = new THREE.Vector4(0, 0, 0, 1); let last = -1;
  return {
    scene, cam, overlay, state, label: 'tulips', startsClosed: true, warm(on) { state.open = on ? 1 : 0; }, look: { focus: 4.4, aperture: 2.6, maxBlur: 9, bloom: .15, exposure: 1.36, vignette: .9, grain: .035 },
    update(t, open, mx, my) {
      garden.visible = open > .004;
      if (garden.visible) for (const f of tulips) { const o = THREE.MathUtils.clamp((open - f.delay * .72) / .38, 0, 1), g = 1 - Math.pow(1 - Math.min(1, o * 1.5), 3), k = f.s * Math.max(g, .0001); f.group.visible = o > 0; f.group.scale.setScalar(k); f.group.position.set(f.x, (f.y ?? 0) + (f.stem ?? 3.38) * k, f.z); f.uniforms.forEach((u, i) => { u.uTime.value = t + f.seed; u.uOpen.value = i ? 1 : THREE.MathUtils.smoothstep(o, .45, 1) * .85; }); const w = Math.sin(t * .8 + f.x * 2) * .05; f.group.rotation.z = w; f.group.rotation.x = w * .6; }
      for (const c of crowds) { c.u.uTime.value = t; c.u.uWave.value = open * 11; c.u.uPull.value.copy(pull); }
      const upd = Math.abs(open - last) > .001 || last < 0; for (const l of lights) { l.shadow.autoUpdate = false; if (upd) l.shadow.needsUpdate = true; } last = open;
      const s = state; for (const [on, set] of power) set(s[on]); const all = (s.lampA + s.lampB + 2 * s.shop) / 4; scene.environmentIntensity = env * (.12 * s.sky + .88 * all); scene.background.copy(bg).multiplyScalar(s.sky);
      pts.material.uniforms.t.value = t; pts.material.uniforms.gain.value = all;
      cam.position.set(2.62 + s.x + mx * .5 + Math.sin(t * .13) * .04, 1.42 + s.y - my * .18 + Math.sin(t * .17) * .015, 4.72 + s.z + mx * .2); cam.lookAt(-1.72 + s.tx + mx * .2, 1.52 + s.ty - my * .12, .35 + s.tz);
      this.look.focus = cam.position.distanceTo(V(-2.1, .8, 1.1)); cam.updateMatrixWorld();
      // the tulips lean towards wherever she points
      ray.set(mx, -my, .5).unproject(cam).sub(cam.position).normalize(); const reach = ray.y < -.02 ? Math.min(14, (.3 - cam.position.y) / ray.y) : 14; pull.set(cam.position.x + ray.x * reach, cam.position.z + ray.z * reach, .42, .55 + reach * .13);
    },
    tick(t, dt, mx, my) { this.update(t, state.open, mx, my); }, thin(k) { crowds[1].thin(k); crowds[2].thin(k); },
    before(r) { const a = crowds[1].group, b = crowds[2].group; a.visible = b.visible = false; floor.reflect(r, scene, cam); a.visible = b.visible = true; },
  };
}
