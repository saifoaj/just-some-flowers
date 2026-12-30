import * as THREE from 'three';
import { rng } from '../flowers/flowers.js';
import { makeRose, makePeony, makeLily, makeOrchid, makeHydrangea, makeSunflower, makeBreath } from '../flowers/species.js';
import { nightEnvironment, lensPoints } from '../render/pipeline.js';
import { NOISE } from '../render/noise.glsl.js';

const smooth = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp;

/** The night garden: six flowers she can choose between, and one patch of baby's breath nobody mentions. */
export function makeGarden(renderer) {
  const scene = new THREE.Scene(), low = new THREE.Color(.0021, .0044, .0082); scene.background = low; scene.fog = new THREE.FogExp2(low, .046);
  scene.environment = nightEnvironment(renderer, [[-6, 6, -7, 6, 7, '#9fc0ff', 5], [7, 3, 6, 4, 5, '#ffb878', 3], [0, 9, 2, 9, 4, '#6d86c8', 1.8], [-7, 0, 6, 4, 3, '#3a5b9a', 1.2]]); const env = .42;
  const rnd = rng(17), F = [];
  const put = (name, f, x, y, z, s, tilt, delay) => { scene.add(f.group); F.push({ ...f, name, x, y, z, s, tilt, delay, open: 0, lit: 1, lean: 0, look: 0, headPos: new THREE.Vector3(x, y, z) }); };
  put('sunflower', makeSunflower({}), -3.05, 1.18, -.7, .92, 1.18, .02);
  put('orchid', makeOrchid({}), .05, 1.25, -.8, .98, 0, .12);
  put('lily', makeLily({}), 3.05, 1.18, -.5, .74, 1.02, .07);
  put('peony', makePeony({}), -2.55, -1.12, .5, .84, .62, .16);
  put('rose', makeRose({ seed: 3, dew: 70 }), .05, -1.18, .6, .84, .62, .10);
  put('hydrangea', makeHydrangea({}), 2.62, -1.08, .4, .98, .55, .20);
  const breath = makeBreath({}); scene.add(breath.group); F.push({ ...breath, name: "baby's breath", x: -4.55, y: -1.50, z: -.3, s: .92, tilt: .1, delay: .26, open: 0, lit: 1, lean: 0, look: 0, headPos: new THREE.Vector3(-4.55, -1.1, -.3) });
  // they come up one after another, a beat apart
  ['sunflower', 'hydrangea', 'orchid', 'rose', 'lily', 'peony', "baby's breath"].forEach((n, i) => { const f = F.find(q => q.name === n); f.delay = i * .1294; f.span = .318; });
  for (let i = 0; i < 9; i++) { const kind = i % 3, f = kind === 0 ? makeHydrangea({ seed: 30 + i, detail: .4, n: 70, hue: 1, bare: true }) : kind === 1 ? makePeony({ seed: 30 + i, detail: .4, dew: 0, bare: true }) : makeLily({ seed: 30 + i, detail: .35, dew: 0, bare: true }); f.group.traverse(o => { o.castShadow = false; }); scene.add(f.group); const x = (i - 4) * 2.1 + (rnd() - .5), z = -5 - rnd() * 4; F.push({ ...f, extraBg: true, name: null, x, y: -.6 + rnd() * 2.6, z, s: .9, tilt: .6, delay: .15 + rnd() * .3, open: 0, lit: 1, lean: 0, look: 0, headPos: new THREE.Vector3() }); }

  const blade = new THREE.ConeGeometry(.045, 2.6, 5, 6); blade.translate(0, 1.3, 0); { const p = blade.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + y * y * .10); p.setZ(i, p.getZ(i) * .3); } blade.computeVertexNormals(); }
  const grass = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ color: '#234a2c', roughness: .7 }), 1500), o = new THREE.Object3D();
  for (let i = 0; i < 1500; i++) { const z = -.9 - rnd() * 11; o.position.set((rnd() - .5) * (13 - z * 1.2), -4.3 + rnd() * .5, z); o.rotation.set((rnd() - .5) * .5, rnd() * 6.3, (rnd() - .5) * .5); o.scale.setScalar(.55 + rnd() * .8); o.updateMatrix(); grass.setMatrixAt(i, o.matrix); } scene.add(grass);
  const soil = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: '#0b0f0c', roughness: 1 })); soil.rotation.x = -Math.PI / 2; soil.position.y = -4.3; scene.add(soil);
  const hz = { k: { value: 1 } }; scene.add(new THREE.Mesh(new THREE.SphereGeometry(45, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: hz,
    vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: NOISE + `varying vec3 p; uniform float k; void main(){ vec3 m=normalize(vec3(-.36,.30,-.88)); float d=max(dot(p,m),0.); vec3 c=mix(vec3(.004,.008,.014),vec3(.016,.030,.055),smoothstep(-.35,.45,p.y))+vec3(.12,.19,.32)*pow(d,22.)+vec3(.07,.10,.17)*pow(d,4.);
      float leaf=fbm(p.xy*9.+p.z*3.)*.7+fbm(p.xy*23.)*.4; c*=mix(.45,.85,smoothstep(.30,.85,leaf)); c=mix(vec3(.0021,.0044,.0082),c*.42,smoothstep(-.03,.34,p.y+.12*pow(d,4.))); gl_FragColor=vec4(c*k,1.); }` })));

  const moon = new THREE.DirectionalLight('#b4caff', 6); moon.position.set(-5, 7, -7); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -6, right: 6, top: 4.5, bottom: -4.5, near: 1, far: 24 }); moon.shadow.bias = -.0008; moon.shadow.normalBias = .015; moon.shadow.radius = 4; moon.shadow.intensity = .8;
  const lamp = new THREE.SpotLight('#ffc490', 250, 30, .55, .9, 2); lamp.position.set(5.5, 4.6, 7.5); lamp.target.position.set(0, 0, 0); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -.0005; lamp.shadow.normalBias = .015; lamp.shadow.radius = 5; lamp.shadow.camera.near = 3; lamp.shadow.camera.far = 18; lamp.shadow.intensity = .8;
  const rim = new THREE.DirectionalLight('#7fa0ff', 1.2); rim.position.set(6, 1, -6), scene.add(moon, lamp, lamp.target, rim);
  const base = new Map([[moon, 6], [lamp, 250], [rim, 1.2]]);

  const list = []; for (let i = 0; i < 34; i++) list.push({ pos: [(rnd() - .5) * 26, (rnd() - .3) * 11, -12 - rnd() * 9], size: .03, power: .14 + rnd() * .2, color: rnd() < .8 ? '#8fb4ff' : '#bfe0ff', seed: rnd() * 100 }); for (let i = 0; i < 160; i++) list.push({ pos: [(rnd() - .5) * 11, (rnd() - .5) * 7, (rnd() - .5) * 6], size: .0028, power: .5, wander: .8, color: '#cfdcff', seed: rnd() * 100 });
  const overlay = new THREE.Scene(), dust = lensPoints(list); overlay.add(dust);
  // where each ring sits around its flower: size, and how far its middle is from the stem
  const RING = { sunflower: [1.16, 0, 0], orchid: [1.22, -.28, .22], lily: [.96, 0, .05], peony: [.98, 0, .06], rose: [.98, 0, .02], hydrangea: [1.10, 0, 0], "baby's breath": [.86, .12, .12] };
  for (const f of F) if (f.name) [f.r, f.cx, f.cy] = RING[f.name];
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 90), v = new THREE.Vector3();
  const state = { grow: 0, power: 1, fall: 0 };
  return {
    scene, cam, overlay, state, flowers: F.filter(f => f.name), look: { focus: 9.6, aperture: 12, maxBlur: 13, bloom: .12, exposure: 1.22, vignette: .95, grain: .03 },
    /** where a flower sits on screen, -1..1, y down */
    onScreen(f) { v.copy(f.headPos); v.x += f.cx; v.y += f.cy; const d = v.distanceTo(cam.position); v.project(cam); return { x: v.x, y: -v.y, r: f.r * (1 + .10 * f.lean) / (d * Math.tan(cam.fov * Math.PI / 360)) }; },
    tick(t, dt, mx, my) { this.update(t, dt, mx, my); },
    update(t, dt, mx, my) {
      const sway = Math.sin(t * .6) * .03 + Math.sin(t * 1.31) * .012, wide = clamp(cam.aspect / 1.6, .62, 1), d = 9.9 / wide;
      for (const f of F) {
        const g = clamp((state.grow - f.delay) / (f.span ?? .62), 0, 1), up = (1 - Math.pow(1 - smooth(g, 0, .62), 2.6)) * (1 + .10 * Math.sin(Math.PI * smooth(g, .30, 1))), bloom = smooth(g, .42, 1), k = 1 - Math.exp(-dt * 3.2);
        f.open += (bloom * (.78 + .22 * f.look) - f.open) * (g < 1 ? 1 : k); f.lean += (f.look - f.lean) * k; f.lit += ((f.dim ?? 1) - f.lit) * k;
        const s = f.s * (.25 + .75 * up) * (1 + .07 * f.lean); f.group.visible = g > 0; f.group.scale.setScalar(s); f.group.position.set(f.x * (1 - .04 * f.lean), f.y - (1 - up) * 5.2, f.z + f.lean * .55);
        f.head.rotation.set((f.still ? 0 : f.tilt) * (.35 + .65 * bloom) + sway + f.lean * (f.still ? .02 : .10), sway * .6 - f.x * .035 * (1 - f.lean), sway * (f.extraBg ? 2 : 1));
        f.uniforms.forEach((u, i) => { u.uTime.value = t + f.seed; u.uOpen.value = i === 0 || f.both ? f.open : Math.min(1, .3 + up); u.uGrow.value = i === 0 || f.both ? .55 + .45 * bloom : .3 + .7 * up; u.uLit.value = f.lit * (1 + .28 * f.lean); }); f.extra?.(f.open);
        f.headPos.set(f.group.position.x, f.group.position.y + (f.name === "baby's breath" ? .4 : 0), f.group.position.z);
      }
      for (const [l, k] of base) l.intensity = k * state.power; scene.environmentIntensity = env * state.power; hz.k.value = state.power; dust.material.uniforms.t.value = t; dust.material.uniforms.gain.value = state.power;
      const a = mx * .045 + Math.sin(t * .1) * .015; cam.position.set(Math.sin(a) * d, .25 - my * .16 + state.fall * 5.5, Math.cos(a) * d + state.fall * 5); cam.lookAt(0, .02 + state.fall * 2.2, 0); this.look.focus = d - .25 + state.fall * 3;
    },
  };
}
