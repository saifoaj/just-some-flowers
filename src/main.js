import * as THREE from 'three';
import '@fontsource-variable/newsreader/wght.css';
import '@fontsource/nanum-pen-script/latin-400.css';
import { Pipeline } from './render/pipeline.js';
import { Rip } from './decoy/rip.js';
import { Fireflies } from './eyes/fireflies.js';
import { Tracker, eyeDrawing } from './eyes/tracker.js';
import { Attention, Drift, guessWords } from './eyes/gaze.js';
import { Words } from './story/words.js';
import { Rings } from './story/hud.js';
import { Clock, smooth, linear, soft, out, into } from './story/clock.js';
import { MIX, BEAT, BAR } from './story/groove.js';

const lerp = (a, b, k) => a + (b - a) * k, DEV = import.meta.env.DEV;

export async function prepare(sound) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: DEV, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.domElement.style.visibility = 'hidden'; document.body.prepend(renderer.domElement);
  const pipe = new Pipeline(renderer), clock = new Clock(), words = new Words(document.getElementById('words')), flies = new Fireflies(), tracker = new Tracker(), rip = new Rip();
  const place = {}, mouse = { x: 0, y: 0, sx: 0, sy: 0 }; let view = null, light = 1, each = null, dpr = Math.min(devicePixelRatio, 1.5), manual = false, thinned = false, hold = false;
  addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; });

  function size() { renderer.setPixelRatio(1); renderer.setSize(Math.round(innerWidth * dpr), Math.round(innerHeight * dpr), false); pipe.setSize(innerWidth, innerHeight, dpr); flies.size(innerWidth, innerHeight, dpr); rip.resize(innerWidth / innerHeight); if (view) { view.cam.aspect = innerWidth / innerHeight; view.cam.updateProjectionMatrix(); } }
  addEventListener('resize', size);
  function show(v) { view = v; Object.assign(pipe.settings, { tint: new THREE.Color(1, 1, 1), motion: null }, v.look); v.cam.aspect = innerWidth / innerHeight; v.cam.updateProjectionMatrix(); }

  function step(dt) {
    clock.tick(dt); const k = 1 - Math.exp(-dt * 2.6); mouse.sx += (mouse.x - mouse.sx) * k; mouse.sy += (mouse.y - mouse.sy) * k;
    if (jolt) { jolt = jolt < .004 ? 0 : jolt * Math.exp(-dt * 8.5); const r = () => (Math.random() - .5) * jolt; renderer.domElement.style.transform = jolt ? `translate(${r() * 90}px, ${r() * 70}px) rotate(${r() * 2.4}deg) scale(${1 + jolt * .07})` : ''; }
    each?.(dt); view?.tick(clock.t, dt, mouse.sx, mouse.sy); flies.update(clock.t, dt);
  }
  function draw() {
    if (!view) return; Object.assign(pipe.settings, view.look); view.before?.(renderer); pipe.front = flies.level > .002 ? flies : null;
    pipe.render(view.scene, view.cam, clock.t, light, view.overlay); rip.render(renderer);
  }
  // steady speed matters more than sharpness, so sharpness gives way first, then blur quality, then the number of flowers
  function ease() { if (dpr > .85) { dpr = Math.max(.85, dpr - .25); size(); } else if (pipe.taps > 60) pipe.taps = 60; else if (!thinned) { thinned = true; for (const v of Object.values(place)) v.thin?.(.55); } else if (dpr > .7) { dpr = .7; size(); } else return false; return true; }
  /** Behind the joke, and again while the screen is black, times the heaviest pictures on her machine and settles on what it can keep up with. */
  async function tune(names, busy) {
    const gl = renderer.getContext(), px = new Uint8Array(4), rest = (ms) => new Promise(r => setTimeout(r, ms)), heavy = { garden: [{ grow: 1.1, power: 1 }, { grow: 0, power: 1 }], supernova: [{ open: 1 }, { open: 0 }], petals: [{ wave: 23 }, { wave: -1 }] };
    const once = v => { const t = performance.now(); v.tick(9, .016, 0, 0); v.before?.(renderer); Object.assign(pipe.settings, { tint: new THREE.Color(1, 1, 1), motion: null }, v.look); pipe.render(v.scene, v.cam, 9, 0, v.overlay); renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
    // work left over from loading makes everything look slow until the page has had a moment to itself, so pause, time, and believe it only once it stops improving
    const time = async (v) => { let best = 1e9; for (let round = 0; round < 6; round++) { await rest(round ? 260 : 90); let now = 1e9; for (let i = 0; i < 6 && !busy(); i++) { now = Math.min(now, once(v)); if (i % 2) await rest(0); } const settled = now > best * .85; best = Math.min(best, now); if (busy() || best < 13 || settled) break; } return best; };
    for (const name of names) { const v = place[name], was = { ...v.state }; Object.assign(v.state, heavy[name][0]);
      while (!busy()) { const ms = await time(v); if (DEV) (story.tuned ??= []).push([name, +ms.toFixed(1), dpr, pipe.taps, thinned]); if (busy() || ms < 13 || !ease()) break; }
      Object.assign(v.state, was, name === 'garden' && !view ? heavy.garden[1] : {}); v.tick(0, .016, 0, 0); }
  }
  /** One slow moment earlier shouldn't leave the ending plain: start again from the best picture while there's nothing to see. */
  async function again(until) { hold = true; const over = () => clock.t > until; dpr = Math.min(devicePixelRatio, 1.5); pipe.taps = 110; thinned = false; for (const v of Object.values(place)) v.thin?.(1); size(); await tune(['supernova', 'petals'], over); hold = false; slow = probe = n = 0; since = performance.now(); if (view) show(view); }
  let last = performance.now(), slow = 0, n = 0, since = last, probe = 0, cost = 0, fps = 60; const one = new Uint8Array(4);
  function frame(now) {
    requestAnimationFrame(frame); if (manual) { last = now; return; } const dt = Math.min(.05, Math.max(.001, (now - last) / 1000)); last = now; tracker.pump(now); step(dt); if (hold) { n = 0; since = now; return; }
    // browsers hold every page to 30 a second on a low battery, and a plainer picture can't help that, so check the drawing itself is what's slow
    if (probe && view && pipe.keep === 0) { const gl = renderer.getContext(), t = performance.now(); draw(); renderer.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); cost = Math.min(cost, performance.now() - t); if (!--probe && cost > .75 * 1000 / fps) ease(); n = 0; since = now; return; }
    draw();
    n++; if (now - since > 1200) { fps = n * 1000 / (now - since); n = 0; since = now; if (document.visibilityState === 'visible' && view) { slow = fps < 47 && fps > 6 && pipe.keep === 0 ? slow + 1 : 0; if (slow >= 2) { slow = 0; probe = 5; cost = 1e9; } } }
  }

  /** Builds a place and shows it to the graphics card before anyone sees it. */
  async function load(name, make) {
    const v = place[name] = await make(); v.cam.aspect = innerWidth / innerHeight; v.cam.updateProjectionMatrix(); v.warm?.(true); v.tick(0, .016, 0, 0); await renderer.compileAsync(v.scene, v.cam); if (v.overlay) await renderer.compileAsync(v.overlay, v.cam);
    if (!view) { Object.assign(pipe.settings, v.look); v.before?.(renderer); pipe.render(v.scene, v.cam, 0, 1, v.overlay); } v.warm?.(false); ready.add(name); return v;
  }

  const say = (t, o) => words.say(t, o), wait = (s) => clock.wait(s), tween = (d, f, e) => clock.tween(d, f, e), quiet = () => words.clear();
  const ready = new Set(), need = name => clock.until(() => ready.has(name));
  let air = [], jolt = 0;
  /** changes how the band is playing; `beat` waits for the next downbeat, or one that leaves `lead` seconds to get somewhere */
  const groove = (name, sec = .6, tone = 18000) => { const b = sound.band; if (b.t0 === null) b.start(); b.mix(MIX[name], sec).tone(tone, sec); return b; }, beat = (n = 4, lead = 0) => wait(sound.band.till(n, lead));
  const still = (on) => document.body.classList.toggle('still', on);

  function button(text) {
    const b = document.createElement('button'); b.className = 'ok'; b.textContent = text; document.getElementById('words').append(b); still(false); setTimeout(() => b.classList.add('in'), 60);
    return new Promise(done => { b.onclick = () => { b.classList.remove('in'); b.style.pointerEvents = 'none'; setTimeout(() => b.remove(), 900); sound.start(); done(); }; });
  }

  // ---------------------------------------------------------------- the acts
  const G = () => place.garden, act = {};

  act.garden = async () => {
    show(G()); G().state.power = 1; G().state.grow = 0; still(true); if (!DEV || !manual) tracker.load(); flies.mode = 'wander';
    if (sound.band.t0 === null) groove('garden', .05); tween(5, k => { flies.level = k; });
    // one flower a beat
    await tween(8.5 * BEAT, k => { G().state.grow = k * 1.1; }, linear); await wait(BAR * 2); await beat(4);
  };

  /** Asks for the camera until she gives it. If the browser itself won't ask again, points at the setting, then quietly gives up. */
  async function camera() {
    groove('look', 1.2, 2600); say('u wouldnt tell me your favorite, fine\njust look'); await wait(2); await button('ok');
    let arrow = null; const perm = await navigator.permissions?.query({ name: 'camera' }).catch(() => null); let cam = await tracker.camera();
    const give = (sec) => new Promise(done => { const t = setTimeout(() => done('none'), sec * 1000), retry = async () => { if (perm.state === 'denied') return; const c = await tracker.camera(); if (c !== 'blocked') { clearTimeout(t); perm.onchange = null; done(c); } }; if (perm) perm.onchange = retry; });
    while (cam === 'blocked') {
      quiet(); await wait(.5); const line = say("relax, saif won't see this"); await wait(1.3);
      if (perm?.state === 'denied') {
        arrow = document.createElement('div'); arrow.className = 'arrow'; arrow.style.left = /Chrome|Edg/.test(navigator.userAgent) ? '104px' : '34vw'; arrow.innerHTML = '<svg viewBox="0 0 46 92" width="46" height="92" fill="none" stroke="#ffe3a6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M23 88C27 60 20 34 23 5M7 23 23 4l15 20"/></svg>'; document.body.append(arrow);
        cam = await give(20); arrow.remove();
      } else { await button('ok'); const asked = performance.now(); cam = await tracker.camera(); if (cam === 'blocked' && performance.now() - asked < 250 && (camera.fast = (camera.fast ?? 0) + 1) > 1) cam = 'none'; }
      words.clear(line);
    }
    quiet(); still(true); return cam;
  }

  const STOPS = [[0, 0], [-.82, -.72], [.82, -.72], [.82, .74], [-.82, .74]];
  async function follow(stops) {
    for (const [x, y] of stops) { const [a, b] = flies.at; await tween(.62, k => { flies.at = [lerp(a, x, k), lerp(b, y, k) - Math.sin(k * Math.PI) * .06]; }); sound.chime(Math.round((x + 1) * 2)); await wait(.34); tracker.aim = [x, y]; await wait(.72); tracker.aim = null; }
  }

  /** The firefly flies to each flower and wakes it. By now she's settled and the lights are on, so this is also where the page learns her eyes best. */
  async function wake() {
    const g = G(), list = ['peony', 'sunflower', 'orchid', 'lily', 'hydrangea', 'rose'].map(n => g.flowers.find(f => f.name === n)); for (const f of g.flowers) f.dim = .035;
    tween(1.4, k => { g.state.power = lerp(.03, .5, k); }).then(() => tween(7, k => { g.state.power = lerp(.5, .92, k); })); tracker.late = true;
    for (const f of list) { const p = g.onScreen(f), [a, b] = flies.at; await tween(.58, k => { flies.at = [lerp(a, p.x, k), lerp(b, p.y, k) - Math.sin(k * Math.PI) * .06]; }); f.dim = 1.12; sound.chime(g.flowers.indexOf(f)); await wait(.36); tracker.aim = [p.x, p.y]; await wait(.64); tracker.aim = null; tween(.8, k => { f.dim = lerp(1.12, .85, k); }); }
    for (const f of g.flowers) if (!list.includes(f)) f.dim = .85;
  }

  act.look = async () => {
    show(G()); G().state.grow = 1.1; flies.level = Math.max(flies.level, .6); tween(2.2, k => { G().state.power = lerp(1, .16, k); });
    const cam = DEV && location.search.includes('fakecam') ? 'on' : await camera(); let eyes = cam === 'on';
    if (eyes) {
      tween(1.6, k => { G().state.power = lerp(.16, .03, k); }); flies.level = 1;
      const giveUp = clock.t + 14; await clock.until(t => tracker.face || t > giveUp); eyes = !!tracker.face;
      if (eyes) {
        sound.swell?.(); each = () => { if (tracker.face) flies.eyes(eyeDrawing(tracker.face)); }; each(); flies.mode = 'eyes'; await wait(1.8);
        say('these are your eyes', { at: 'low' }); await wait(3); quiet(); await wait(.5); say("they're going to tell me which flowers u like the most", { at: 'low' }); await wait(3.9); quiet(); each = null;
        flies.at = [0, 0]; flies.mode = 'lead'; await wait(1.1); const l = say('follow it', { at: 'low' }); await wait(1.7); words.clear(l);
        await follow(STOPS); groove('watch', 6, 9000); await wake(); if (!tracker.calibrate() || tracker.gaze.error > .55) { await follow([[-.5, -.4], [.5, -.4], [.5, .4], [-.5, .4], [0, 0]]); tracker.calibrate(); }
        eyes = !!tracker.gaze;
      }
    }
    // from here the garden knows where she's looking
    flies.mode = 'gaze'; flies.level = 1; groove('watch', 1, 9000); if (!eyes) { const dark = G().state.power; tween(2, k => { G().state.power = lerp(dark, .92, k); }); }
    const att = act.attention = new Attention(G().flowers.map(f => { const p = G().onScreen(f); f.x2 = p.x; return Object.assign(f, { sx: p.x, sy: p.y }); }).map(f => ({ name: f.name, x: f.sx, y: f.sy, f })), { radius: .44, dwell: .2 }); if (eyes) tracker.drift = new Drift(att.targets); if (DEV && eyes) tracker.log = [];
    const rings = act.rings = new Rings(document.getElementById('hud'), { flowers: G().flowers, onScreen: f => G().onScreen(f) }); const seen = new Set(); let was = null, lead = null, notes = 0, quietUntil = 5, total = 0; const t0 = clock.t;
    const note = (f, text) => { const p = G().onScreen(f), n = say(text, { cls: 'note', at: '', speed: .03 }); const x = (p.x * .5 + .5) * innerWidth, right = p.x < .5; n.style.transform = `translate(${x + (right ? 1 : -1) * p.r * innerHeight * .47}px, ${(p.y * .5 + .5) * innerHeight - p.r * innerHeight * .42}px)` + (right ? '' : ' translateX(-100%)') + ' rotate(-5deg)'; wait(2.2).then(() => words.clear(n)); notes++; quietUntil = clock.t - t0 + 4.5; };
    each = (dt) => {
      const away = eyes && performance.now() - tracker.seen > 700, [gx, gy] = eyes ? tracker.at : [mouse.x, mouse.y]; const c = att.update(away ? NaN : gx, gy, dt), now = c?.f ?? null, k = 1 - Math.exp(-dt * 7); flies.at = [lerp(flies.at[0], gx, k), lerp(flies.at[1], gy, k)];
      if (now) total += dt; for (const f of G().flowers) { f.look = f === now ? 1 : 0; f.dim = now ? (f === now ? 1.12 : .62) : .85; } const L = att.leader()?.f ?? null; rings.update({ current: now, leader: () => L, seconds: n => att.seconds(n) });
      const t = clock.t - t0; if (now !== was) { if (now) sound.chime(G().flowers.indexOf(now)); if (now && t > quietUntil && notes < 4) { if (seen.has(now) && att.seconds(now.name) > 1.6) note(now, 'back again'); else if (L && lead && L !== lead) note(L, 'interesting'); } if (was) seen.add(was); was = now; } lead = L ?? lead;
    };
    await clock.until(t => { const L = att.leader(); return t - t0 > 40 || (t - t0 > 19 && total > 13 && L && att.seconds(L.name) > 4.2); });
    // while building only: the numbers from a real try, kept in the private notes folder on this machine, so misses can be studied
    if (DEV && eyes && !location.search.includes('fakecam')) fetch('/__eyes', { method: 'POST', body: JSON.stringify({ screen: [innerWidth, innerHeight], error: tracker.gaze?.error, drift: tracker.drift?.at, targets: att.targets.map(t => [t.name, t.x, t.y, att.seconds(t.name)]), samples: tracker.samples, looks: tracker.log }) }).catch(() => {});
  };

  act.guess = async () => {
    show(G()); G().state.grow = 1.1; const best = act.attention?.leader()?.f ?? G().flowers.find(f => f.name === 'rose');
    each = () => { for (const f of G().flowers) { f.look = f === best ? 1 : 0; f.dim = f === best ? 1.15 : .16; } act.rings?.update({ current: best, leader: () => best, seconds: n => act.attention.seconds(n) }); const p = G().onScreen(best); flies.at = [lerp(flies.at[0], p.x, .04), lerp(flies.at[1], p.y, .04)]; };
    groove('hush', .5, 1500); say('got it'); await wait(1.7); quiet(); await beat(4); act.rings?.hide(); sound.band.hit(undefined, { loud: .7 }); say(guessWords(best.name)); await wait(2.4); quiet(); await wait(.6); sound.band.scratch(); say('no'); await wait(1.4); quiet(); await wait(.4);
    each = () => { for (const f of G().flowers) { f.look = 0; f.dim = .3; } }; flies.mode = 'wander'; say("you kept looking for one that isn't here"); groove('hush', 1, 3400); await wait(3.8); quiet(); await wait(.4);
  };

  const flicker = async (set, marks) => { for (const [v, s] of marks) { set(v); if (v > .4) sound.click(); await wait(s); } };
  act.supernova = async () => {
    // her camera light and every light in the garden go out together
    tracker.stop(); sound.band.cut(); sound.thud(); flies.mode = 'gone'; each = null; air.forEach(a => a.stop(.4)); const from = light; await tween(.14, k => { light = from * (1 - k); G().state.power = 1 - k; }); flies.level = 0; words.clear();
    await wait(1); say('sike, never needed your camera'); const checked = manual ? null : again(clock.t + 4.2); await wait(3.5); quiet(); await wait(1); await checked;
    await need('supernova'); const s = place.supernova.state; Object.assign(s, { open: 0, lampA: 0, lampB: 0, shop: 0, sky: .5, x: .9, y: -.05, z: 1.5 }); show(place.supernova); light = 1; air = [sound.air({ freq: 260, gain: .05, fade: 3 })];
    tween(24, k => { s.x = lerp(.9, 0, k); s.z = lerp(1.5, 0, k); s.y = lerp(-.05, 0, k); }, soft);
    await flicker(v => { s.lampA = v; }, [[.7, .06], [0, .22], [.9, .05], [.15, .5], [1, .09], [.35, .07], [1, 1.1]]); await flicker(v => { s.lampB = v; }, [[.8, .05], [0, .34], [1, .06], [.3, .08], [1, .9]]);
    // the place comes on, and you can hear it's playing something inside
    sound.click(); groove('door', .8, 300); tween(1.1, k => { s.shop = k; s.sky = .5 + .5 * k; }, out); await wait(3.4); await beat(4);
    const lk = place.supernova.look, ex = lk.exposure; say('you said one word', { at: 'low' }); await wait(2.4); quiet(); await beat(4, .5); tween(.5, k => { lk.exposure = ex * lerp(1, .22, k); }); await wait(.5);
    sound.band.mix(MIX.off, .05); sound.band.hit(); jolt = .35; say('tulips', { cls: 'word', speed: 0 }); await wait(BAR); sound.band.rise(sound.band.now + BAR * .5 + .02, 2); await wait(BAR * .5 - .1); quiet(); tween(.6, k => { lk.exposure = ex * lerp(.22, 1, k); }); await beat(4);
  };

  /** Lets the next place come up through the one before it. */
  function into2(v, dur) { pipe.freeze(); show(v); return tween(dur, k => { pipe.keep = 1 - k; }, soft); }
  const glide = (st, p, q, fov, dur, e = smooth) => { const p0 = st.p.clone(), q0 = st.q.clone(), f0 = st.fov, p1 = new THREE.Vector3(...p), q1 = new THREE.Vector3(...q); return tween(dur, k => { st.p.lerpVectors(p0, p1, k); st.q.lerpVectors(q0, q1, k); st.fov = lerp(f0, fov, k); }, e); };

  act.walk = async () => {
    await need('petals'); await need('city'); const s = place.city.state, D = BAR * 8; Object.assign(s, { s: 0, dir: 1, air: 0, wave: -99, h: 1.75, tilt: .5, fov: 52, bank: 1, roll: 0 }); groove('full', .04); sound.band.hit(undefined, { loud: .6 }); still(true); light = 1;
    const rush = sound.rush(); into2(place.city, .9); wait(1).then(() => { const where = say('South Kensington, London', { at: '', cls: 'place', speed: .022 }); return wait(6.5).then(() => words.clear(where)); }); const a = .24, b = .10, m = 1 / (1 - (a + b) / 2), go = k => k < a ? m * k * k / (2 * a) : k > 1 - b ? 1 - m * (1 - k) * (1 - k) / (2 * b) : m * (k - a / 2);
    const flight = tween(D, k => { s.s = go(k); const fast = Math.sin(Math.PI * Math.min(1, Math.max(0, k))) ** .6; s.h = lerp(1.75, 1.05, fast); s.fov = lerp(52, 74, fast); s.tilt = lerp(.5, .32, fast); rush.set(fast); }, linear);
    await wait(D - .9); rush.set(.25); groove('look', 1.4, 1700); const p = place.petals.state, W = place.petals.SHOT.wide; p.wave = -1; p.bouquet = false; p.p.set(W[0][0] + .6, 1.25, 16.5); p.q.set(...W[1]); p.fov = 46; glide(p, W[0], W[1], W[2], 5.2, out); into2(place.petals, 1.1); rush.stop(2.5); air.forEach(a => a.stop(2)); air = [sound.air({ freq: 300, gain: .045, fade: 3 })]; await flight;
  };

  act.petals = async () => {
    const v = place.petals, s = v.state, S = v.SHOT; if (view !== v) { show(v); s.wave = -1; s.p.set(...S.wide[0]); s.q.set(...S.wide[1]); s.fov = S.wide[2]; }
    groove('look', 1.4, 1700); await wait(4.2); s.bouquet = false; await glide(s, ...S.empty, 3.6); s.bouquet = true; say("petals didn't have any", { at: 'low' }); await wait(3.1); quiet(); await wait(.4);
    await glide(s, ...S.bouquet, 3.4); say('you got these instead', { at: 'high' }); await wait(3.1); quiet(); await wait(.6);
  };

  act.tulips = async () => {
    const v = place.petals, s = v.state, S = v.SHOT, H = v.hero, z = new THREE.Vector3(); if (view !== v) { show(v); s.p.set(...S.bouquet[0]); s.q.set(...S.bouquet[1]); s.fov = S.bouquet[2]; }
    say('so i made you some', { at: 'high' }); await wait(2.4); await beat(4, H.dur + .5); quiet(); await wait(.5);
    // the band winds up while it flies, and drops as it opens
    groove('hush', .8, 900); sound.band.rise(sound.band.now + Math.max(0, H.dur - BAR * 2), 8);
    // the first one: up out of the bouquet, across, down into the empty bucket, and open
    s.wave = 0; const stream = tween(27, k => { s.wave = k * 27; }, linear), q0 = s.q.clone(), o0 = s.p.clone().sub(H.from), o1 = new THREE.Vector3(.40, .16, .98), look = v.look, ex = look.exposure; sound.chime(4);
    await tween(H.dur, k => { const e = smooth(k); const at = H.at(Math.min(1, k)); s.q.lerpVectors(q0, at, smooth(Math.min(1, k * 3))); z.lerpVectors(o0, o1, e).multiplyScalar(1 - .46 * Math.sin(Math.PI * e)); s.p.lerpVectors(H.from, H.to, e).add(z); s.p.y += Math.sin(e * Math.PI) * .20; s.fov = lerp(27, 23, e); s.glow = at; look.exposure = ex * (1 - .30 * smooth(Math.min(1, k * 2.5))); }, linear); s.glow = null; tween(3.5, k => { look.exposure = ex * lerp(.70, 1, k); });
    groove('full', .03); sound.band.hit(); jolt = .12; sound.bloom(74); await glide(s, [H.to.x + .34, H.to.y + .15, H.to.z + .86], [H.to.x, H.to.y - .035, H.to.z], 22, 3.0);
    for (let i = 0; i < 16; i++) wait(2.2 + i * .42).then(() => sound.chime(i * 5 % 6));
    await glide(s, [-.55, .95, 4.35], [-1.55, .38, 1.7], 38, 4.6); await wait(.8); await glide(s, [.2, 1.35, 8.0], [-.1, .95, .6], 42, 5.4); await wait(1); await beat(4);
    // out of the shop and back along the walk
    const c = place.city.state, LEN = place.city.LEN, rush = sound.rush(); Object.assign(c, { s: .985, dir: -1, air: 0, wave: 1.1, h: 1.35, tilt: .55, fov: 60, bank: .8, roll: 0 }); c.p.set(318, 150, 335); c.q.set(128, 12, 48); into2(place.city, 1.2);
    const T = 38; tween(T, k => { const t = k * T; c.wave = 1.1 + t; const d = 8 + 34 * (t < 1.6 ? t * t / 3.2 : t - .8); c.s = Math.max(.02, 1 - d / LEN); }, linear); rush.set(.4);
    await wait(4.6); wait(2).then(() => groove('air', 2.4, 9000)); tween(9, k => { c.air = k; c.fov = lerp(60, 46, k); c.h = 1.35 + k * 3; rush.set(.5 * (1 - k)); }, smooth).then(() => rush.stop(2)); await wait(9);
    const a0 = c.p.clone(); await tween(9.5, k => { c.p.set(a0.x - 74 * k, a0.y - 16 * k, a0.z - 34 * k); }, soft);
    // down to two tables outside, at night
    const h = place.supernova.state; Object.assign(h, { open: 0, lampA: 1, lampB: 1, shop: 1, sky: 1, x: .6, y: .12, z: 1.1 }); await beat(4, 5.9); sound.band.rise(sound.band.now + 5.9 - BAR * 2, 8); const down = glide(c, [17, 3.0, 11], [0, 1.6, -2], 50, 7.2); await wait(5.9); groove('full', .03); sound.band.hit(undefined, { loud: .7 });
    into2(place.supernova, 2.0); tween(7, k => { h.x = lerp(.6, 0, k); h.y = lerp(.12, 0, k); h.z = lerp(1.1, 0, k); h.ty = .10 * k; }, out); tween(8.5, k => { h.open = lerp(.42, 1, k); }, out); await down; c.wave = -99; s.wave = -1;
  };

  act.home = async () => {
    if (view !== place.supernova) { show(place.supernova); Object.assign(place.supernova.state, { open: 1, x: 0, y: 0, z: 0 }); }
    // nothing left to say. it breathes in towards the table and out again for as long as she stays
    still(false); const h = place.supernova.state, t0 = clock.t; each = () => { const k = .5 - .5 * Math.cos((clock.t - t0) * .115); h.x = -1.05 * k; h.y = -.34 * k; h.z = -.95 * k; h.tx = -.42 * k; h.ty = .10 - .42 * k; h.tz = .35 * k; };
    await wait(9); wait(BAR * 6).then(() => groove('home', 5, 11000)); const m = document.createElement('a'); m.id = 'credit'; m.href = 'https://www.openstreetmap.org/copyright'; m.target = '_blank'; m.rel = 'noopener noreferrer'; m.textContent = 'map © OpenStreetMap contributors'; document.body.append(m); setTimeout(() => m.classList.add('in'), 100); await wait(1e9);
  };

  const order = ['garden', 'look', 'guess', 'supernova', 'walk', 'petals', 'tulips', 'home'];
  async function play(from = 'garden') { renderer.domElement.style.visibility = ''; for (const a of order.slice(Math.max(0, order.indexOf(from)))) { story.act = a; await act[a](); } story.act = 'end'; }

  const story = {
    loaded: false, play,
    async rip(canvas, x, y) {
      size(); show(G()); G().state.grow = 0; G().state.power = 1; renderer.domElement.style.visibility = ''; rip.start(canvas, x, y, innerWidth / innerHeight); document.body.classList.add('night'); draw(); canvas.remove();
      // the tune is grabbed mid-note. a beat of nothing. slash, slash, and the whole page goes, on the first beat of the music
      const u = rip.u, hush = .5; sound.die(); sound.band.mix(MIX.garden, .01).tone(18000, 0).start(sound.band.now + hush + BEAT); sound.slash(hush, .8, .15); sound.slash(hush + BEAT / 2, 1, .17); sound.burst(hush + BEAT);
      await wait(hush); jolt = .55; tween(.07, k => { u.crack.value = k * .62; u.gape.value = 1 + k * 1.2; }, out); await wait(BEAT / 2);
      jolt = .85; tween(.08, k => { u.crack.value = .62 + k * 2.4; u.gape.value = 2.2 + k * 2.6; }, out); await wait(BEAT / 2);
      jolt = 1.5; sound.band.hit(); tween(.45, k => { light = 1 + 1.9 * (1 - k); }, out); tween(.5, k => { u.fling.value = k; }, k => k ** 1.35); tween(1.7, (e, k) => { u.age.value = k * 1.7; }).then(() => rip.done()); play('garden');
    },
  };
  if (DEV) Object.assign(window, { story, stage: { get view() { return view; }, place, pipe, clock, flies, tracker, sound, rip, draw, act, get dpr() { return dpr; },
    /** plays the story forward without waiting for the screen, then draws once */
    async run(sec, dt = 1 / 30) { manual = true; const ch = new MessageChannel(), beat = () => new Promise(r => { ch.port1.onmessage = r; ch.port2.postMessage(0); }); for (let t = 0; t < sec; t += dt) { step(dt); await beat(); } draw(); return story.act; }, free() { manual = false; } } });

  size(); requestAnimationFrame(frame);
  await load('garden', async () => (await import('./places/garden.js')).makeGarden(renderer));
  (async () => { await load('supernova', async () => (await import('./places/supernova.js')).makeSupernova(renderer)); await load('petals', async () => (await import('./places/petals.js')).makePetals(renderer)); await load('city', async () => (await import('./places/city.js')).makeCity(renderer)); if (!view) await tune(['garden', 'supernova', 'petals'], () => !!view); story.loaded = true; })().catch(e => { console.error(e); });
  return story;
}
