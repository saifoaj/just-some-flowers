import * as THREE from 'three';
import { Pipeline } from '../render/pipeline.js';
import { makeCloseup } from '../places/closeup.js';

const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
document.body.prepend(renderer.domElement);
const pipe = new Pipeline(renderer), views = {}, makers = { tulip: () => makeCloseup('tulip', renderer), rose: () => makeCloseup('rose', renderer) };
makers.garden = async () => { const g = (await import('../places/garden.js')).makeGarden(renderer), u = g.update.bind(g); g.update = (t, o, x, y) => { g.state.grow = o * 1.3; if (window.lookAt) for (const f of g.flowers) { f.look = f.name === window.lookAt ? 1 : 0; f.dim = f.look ? 1 : .6; } u(t, still ? 9 : .016, x, y); }; return g; };
makers.supernova = async () => (await import('../places/supernova.js')).makeSupernova(renderer);

let view, name, t0 = 0, open = 0, held = null, fade = 0, mx = 0, my = 0, tx = 0, ty = 0, dpr = Math.min(devicePixelRatio, 1.5);
const slider = document.querySelector('input'), buttons = [...document.querySelectorAll('button')];
function size() { renderer.setPixelRatio(1); renderer.setSize(Math.round(innerWidth * dpr), Math.round(innerHeight * dpr), false); pipe.setSize(innerWidth, innerHeight, dpr); if (view) { view.cam.aspect = innerWidth / innerHeight; view.cam.updateProjectionMatrix(); } }
async function go(n) {
  if (!makers[n]) return; name = n; location.hash = n; buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.view === n));
  views[n] ??= await makers[n](); view = views[n]; Object.assign(pipe.settings, view.look); t0 = performance.now(); held = null; fade = 0; size();
  document.querySelector('label span').textContent = view.label ?? 'bloom'; if (view.startsClosed) held = 0; slider.value = (held ?? 0) * 100;
}
buttons.forEach(b => b.onclick = () => go(b.dataset.view));
slider.oninput = () => { held = slider.value / 100; };
addEventListener('resize', size);
addEventListener('pointermove', e => { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; });
const q = new URLSearchParams(location.search), ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10);
let slow = 0, still = false, frames = 0, last = performance.now(); window.look = { fps: 0, pipe, get view() { return view; }, set(o) { held = o; },
  async still(n, { t = 12, open: o = 1, x = 0, y = 0, look: l } = {}) { still = true; await go(n); if (l) Object.assign(view.look, l); for (let i = 0; i < 2; i++) { view.update(t, o, x, y, innerHeight * dpr); Object.assign(pipe.settings, view.look); view.before?.(renderer); pipe.render(view.scene, view.cam, t, 1, view.overlay); } return renderer.info.render.triangles; },
  time(k = 12) { const gl = renderer.getContext(), px = new Uint8Array(4), a = performance.now(); for (let i = 0; i < k; i++) { view.update(12 + i * .016, open, 0, 0, innerHeight * dpr); view.before?.(renderer); pipe.render(view.scene, view.cam, 12, 1, view.overlay); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - a) / k; },
  play() { still = false; }, setMouse(x, y) { tx = mx = x; ty = my = y; } };
function frame(now) {
  requestAnimationFrame(frame); if (!view || still) return;
  const t = (now - t0) / 1000; mx += (tx - mx) * .04; my += (ty - my) * .04; fade += (1 - fade) * .035;
  open = held ?? ease((t - .8) / 9); if (held === null) slider.value = open * 100;
  view.update(now / 1000, open, mx, my, innerHeight * dpr); Object.assign(pipe.settings, view.look); view.before?.(renderer); pipe.render(view.scene, view.cam, now / 1000, fade, view.overlay);
  frames++; if (now - last > 1000) { look.fps = Math.round(frames * 1000 / (now - last)); frames = 0; last = now;
    if (now - t0 > 2500 && document.visibilityState === 'visible') { slow = look.fps < 48 && look.fps > 6 ? slow + 1 : 0; /* under 6 means the tab is asleep, not slow */ if (slow >= 2 && dpr > 1) { dpr = Math.max(1, dpr - .25); slow = 0; size(); } look.dpr = dpr; } }
}
if (q.get('open')) held = +q.get('open');
go((location.hash || '#tulip').slice(1)).then(() => { if (q.get('open')) held = +q.get('open'); });
requestAnimationFrame(frame);
