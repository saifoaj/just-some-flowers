// The white page. Small on purpose, so the button works at once while everything else loads behind the joke.
import { drawDecoy, DECOY_TYPED } from './decoy/clipart.js';
import { Sound } from './story/sound.js';

const sound = new Sound(), go = document.getElementById('go'), at = [.1, .3];
let story = null; import('./main.js').then(m => m.prepare(sound)).then(s => { story = s; }, e => console.error(e));
addEventListener('pointermove', e => { at[0] = e.clientX / innerWidth * 2 - 1; at[1] = e.clientY / innerHeight * 2 - 1; });

function decoy(jump) {
  sound.start(); if (!jump) sound.toy(); go.remove();
  const c = document.createElement('canvas'), g = c.getContext('2d'), dpr = Math.min(devicePixelRatio, 2); c.style.zIndex = 2; document.body.append(c); const t0 = performance.now(); let done = false;
  const draw = () => { const t = jump ? 99 : (performance.now() - t0) / 1000, W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } drawDecoy(g, W, H, t); return t; };
  // it stays up a few seconds too long, and longer still if the garden isn't ready
  const step = () => { const t = draw(); if (!done && story && (t > DECOY_TYPED + 14 || (t > DECOY_TYPED + 2.6 && story.loaded))) { done = true; story.rip(c, ...at); return; } requestAnimationFrame(step); };
  step();
}
go.onclick = () => decoy(false);

if (import.meta.env.DEV) { // ?at=garden jumps straight to an act while building
  const act = new URLSearchParams(location.search).get('at');
  if (act) { go.remove(); document.body.classList.add('night'); const wait = setInterval(() => { if (story?.loaded) { clearInterval(wait); story.play(act); } }, 50); }
  if (new URLSearchParams(location.search).has('ripnow')) { const wait = setInterval(() => { if (story) { clearInterval(wait); decoy(true); } }, 50); }
}
