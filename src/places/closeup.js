import * as THREE from 'three';
import { makeTulip, makeRose, rng } from '../flowers/flowers.js';
import { nightEnvironment, lensPoints } from '../render/pipeline.js';
import { NOISE } from '../render/noise.glsl.js';

/** A single flower in a dark garden, lit by moonlight from behind and one warm lamp. */
export function makeCloseup(kind, renderer) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#04070d'); scene.fog = new THREE.FogExp2(new THREE.Color(.0021, .0044, .0082), .075);
  scene.environment = nightEnvironment(renderer, [[-6, 5, -7, 5, 7, '#9fc0ff', 5], [7, 2, 3, 3, 5, '#ffb066', 3.2], [0, 9, 1, 8, 3, '#6d86c8', 1.6], [-7, -1, 5, 3, 3, '#3a5b9a', 1]]);
  scene.environmentIntensity = kind === 'rose' ? .30 : .42;
  const rnd = rng(kind === 'rose' ? 8 : 5), flowers = [];
  const hero = kind === 'rose' ? makeRose({ seed: 3 }) : makeTulip({ seed: 4, colour: 'pink' });
  scene.add(hero.group); flowers.push({ ...hero, delay: 0, hero: true });
  const cols = ['lilac', 'cream', 'blue', 'magenta', 'pink'];
  for (let i = 0; i < 13; i++) {
    const f = kind === 'rose' && i % 3 !== 0 ? makeRose({ seed: 20 + i, detail: .3, dew: 0 }) : makeTulip({ seed: 20 + i, colour: cols[i % 5], detail: .42, dew: 0 });
    if (kind === 'rose' && i % 3 === 0) { continue; }
    const side = i % 2 ? 1 : -1, z = -2.2 - rnd() * 8;
    f.group.position.set(side * (.9 + rnd() * 4.2) * (1 + -z * .10), -.5 - rnd() * 1.0, z); f.group.rotation.y = rnd() * 6; f.group.rotation.z = (rnd() - .5) * .2;
    f.group.traverse(o => { o.castShadow = false; }); scene.add(f.group); flowers.push({ ...f, delay: .1 + rnd() * .25 });
  }
  // undergrowth, only ever seen out of focus
  const blade = new THREE.ConeGeometry(.045, 2.6, 5, 6); blade.translate(0, 1.3, 0);
  { const p = blade.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + y * y * .10); p.setZ(i, p.getZ(i) * .3); } blade.computeVertexNormals(); }
  const grass = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ color: '#24492c', roughness: .7 }), 900), o = new THREE.Object3D();
  for (let i = 0; i < 900; i++) { const z = -1.2 - rnd() * 11; o.position.set((rnd() - .5) * 17, -4.4 + rnd() * .5, z); o.rotation.set((rnd() - .5) * .5, rnd() * 6.3, (rnd() - .5) * .5); o.scale.setScalar(.6 + rnd() * .9); o.updateMatrix(); grass.setMatrixAt(i, o.matrix); }
  scene.add(grass);
  const soil = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: '#0b0f0c', roughness: 1 })); soil.rotation.x = -Math.PI / 2; soil.position.y = -4.4; scene.add(soil);

  const moon = new THREE.DirectionalLight('#b4caff', 6.4); moon.position.set(-3.4, 4.6, -4.8); moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: .5, far: 16 }); moon.shadow.bias = -.0006; moon.shadow.normalBias = .012; moon.shadow.radius = 5; moon.shadow.intensity = .82;
  const lamp = new THREE.SpotLight('#ffc08a', 46, 18, .42, .8, 2); lamp.position.set(3.6, 2.6, 3.6); lamp.target.position.set(0, .3, 0); lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -.0004; lamp.shadow.normalBias = .014; lamp.shadow.radius = 6; lamp.shadow.camera.near = 2; lamp.shadow.camera.far = 9; lamp.shadow.intensity = .85;
  const rim = new THREE.DirectionalLight('#7fa0ff', 1.1); rim.position.set(4, 1, -5);
  scene.add(moon, lamp, lamp.target, rim);

  // moonlit haze behind everything
  const haze = new THREE.Mesh(new THREE.SphereGeometry(40, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: NOISE + `varying vec3 p; void main(){ vec3 m=normalize(vec3(-.42,.34,-.84)); float d=max(dot(p,m),0.);
      vec3 c=mix(vec3(.004,.008,.014),vec3(.016,.030,.055),smoothstep(-.35,.45,p.y)); c+=vec3(.10,.16,.27)*pow(d,14.)+vec3(.06,.09,.15)*pow(d,3.5);
      float leaf=fbm(p.xy*9.+p.z*3.)*.7+fbm(p.xy*23.)*.4; c*=mix(.22,1.15,smoothstep(.40,.74,leaf)); c=mix(vec3(.0021,.0044,.0082),c*.62,smoothstep(-.03,.42,p.y+.10*pow(d,4.))); gl_FragColor=vec4(c,1.); }` }));
  scene.add(haze);
  const overlay = new THREE.Scene(), list = [];
  for (let i = 0; i < 14; i++) list.push({ pos: [(rnd() - .5) * 4.4, (rnd() - .5) * 3, (rnd() - .5) * 2.6], size: .009, power: 1.1, wander: 1, seed: rnd() * 100 });
  for (let i = 0; i < 18; i++) list.push({ pos: [(rnd() - .5) * 13, (rnd() - .55) * 5.5, -2 - rnd() * 9], size: .016, power: .8, wander: 1, seed: rnd() * 100 });
  for (let i = 0; i < 24; i++) list.push({ pos: [(rnd() - .5) * 26, (rnd() - .35) * 11, -13 - rnd() * 7], size: .03, power: .12 + rnd() * .2, color: rnd() < .8 ? '#8fb4ff' : '#bfe0ff', seed: rnd() * 100 });
  for (let i = 0; i < 90; i++) list.push({ pos: [(rnd() - .5) * 5, (rnd() - .5) * 3.4, (rnd() - .5) * 4], size: .0022, power: .5, wander: .6, color: '#cfdcff', seed: rnd() * 100 });
  const flies = lensPoints(list); overlay.add(flies);

  const cam = new THREE.PerspectiveCamera(26, 1, .1, 60);
  const target = kind === 'rose' ? new THREE.Vector3(0, .12, 0) : new THREE.Vector3(0, .34, 0);
  return {
    scene, cam, overlay, look: { focus: 4.6, aperture: 7.5, maxBlur: 17, bloom: .10, exposure: 1.18, vignette: 1, grain: .03 },
    update(t, open, mx, my, h) {
      const sway = Math.sin(t * .6) * .035 + Math.sin(t * 1.31) * .015;
      for (const f of flowers) {
        const op = THREE.MathUtils.clamp((open - f.delay) / (1 - f.delay), 0, 1);
        f.uniforms.forEach((u, i) => { u.uTime.value = t + f.seed; u.uOpen.value = i === 0 || f.hero ? (i === 0 ? op : .35 + .65 * Math.min(1, op * 1.6)) : 1; u.uGrow.value = i === 0 ? .72 + .28 * op : 1; });
        f.head.rotation.set(sway * 1.2 + (f.hero ? (kind === 'rose' ? .42 : .16) : 0), 0, sway * (f.hero ? 1 : 2.2));
      }
      flies.material.uniforms.t.value = t;
      const a = mx * .55 + Math.sin(t * .11) * .08, e = (kind === 'rose' ? .34 : .20) + my * .28, d = kind === 'rose' ? 4.7 : 5.0;
      cam.position.set(target.x + Math.sin(a) * Math.cos(e) * d, target.y + Math.sin(e) * d, target.z + Math.cos(a) * Math.cos(e) * d); cam.lookAt(target);
      this.look.focus = d - (kind === 'rose' ? .42 : .36);
    },
  };
}
