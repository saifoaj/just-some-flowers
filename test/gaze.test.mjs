import test from 'node:test';
import assert from 'node:assert/strict';
import { fitGaze, OneEuro, Attention, Drift, WANDER, guessWords } from '../src/eyes/gaze.js';
import { features } from '../src/eyes/tracker.js';
import { Person, HABITS, random } from './person.mjs';

const rnd = (() => { let a = 7; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
const feat = (x, y, n = 0) => { const j = () => (rnd() - .5) * n; return [x * .11 + j(), y * .05 + j(), x * .10 - y * .01 + j(), y * .06 + j(), x * .02 + j(), y * .03 + j()]; };
const POINTS = [[0, 0], [-.8, -.7], [.8, -.7], [.8, .7], [-.8, .7], [0, -.7], [.8, 0], [0, .7], [-.8, 0]];

test('calibration recovers where she is looking, through noise', () => {
  const samples = POINTS.flatMap(([x, y]) => Array.from({ length: 20 }, () => ({ f: feat(x, y, .006), x, y })));
  const g = fitGaze(samples);
  for (const [x, y] of [[.4, .3], [-.5, .5], [.6, -.6]]) {
    const [px, py] = g.predict(feat(x, y));
    assert.ok(Math.hypot(px - x, py - y) < .15, `${px},${py} vs ${x},${y}`);
  }
  assert.ok(g.error < .2);
});
test('blinks and glances away during calibration do not wreck it', () => {
  const samples = POINTS.flatMap(([x, y]) => Array.from({ length: 20 }, (_, i) => i % 6 === 0 ? { f: feat(3, 4), x, y } : { f: feat(x, y, .004), x, y }));
  const [px, py] = fitGaze(samples).predict(feat(.4, .3));
  assert.ok(Math.hypot(px - .4, py - .3) < .25, `${px},${py}`);
});
test('too little data gives no gaze rather than a wild one', () => {
  assert.equal(fitGaze([]), null);
  assert.equal(fitGaze(Array.from({ length: 200 }, () => ({ f: [0, 0, 0, 0, 0, 0], x: 0, y: 0 }))), null);
});
test('smoothing follows a jump but calms jitter', () => {
  const s = new OneEuro(); let v = 0; for (let i = 0; i < 60; i++) v = s.next(.5 + (i % 2 ? .05 : -.05), 1 / 30);
  assert.ok(Math.abs(v - .5) < .03); for (let i = 0; i < 20; i++) v = s.next(-.5, 1 / 30); assert.ok(v < -.4);
});
test('attention needs a moment, sticks, and counts real seconds', () => {
  const a = new Attention([{ name: 'rose', x: -.5, y: 0 }, { name: 'lily', x: .5, y: 0 }], { radius: .5, dwell: .2 });
  a.update(-.5, 0, .1); assert.equal(a.current, null);
  for (let i = 0; i < 20; i++) a.update(-.45, .05, .1); assert.equal(a.current.name, 'rose');
  a.update(.5, 0, .1); assert.equal(a.current.name, 'rose', 'one stray frame does not switch');
  for (let i = 0; i < 5; i++) a.update(.5, 0, .1); assert.equal(a.current.name, 'lily');
  assert.ok(a.seconds('rose') > 1.7 && a.seconds('rose') < 2.2); assert.equal(a.leader().name, 'rose');
});
test('looking at nothing counts for nothing', () => {
  const a = new Attention([{ name: 'rose', x: -.5, y: 0 }], { radius: .3, dwell: .2 });
  for (let i = 0; i < 20; i++) a.update(.9, .9, .1); assert.equal(a.current, null); assert.equal(a.leader(), null); a.update(NaN, 0, .1); assert.equal(a.current, null);
});
test('the wrong guess names what she really looked at most, never tulips', () => {
  assert.equal(guessWords('peony'), 'peonies'); assert.equal(guessWords('lily'), 'lilies');
  assert.equal(guessWords("baby's breath"), 'you remember those'); assert.equal(guessWords(null), 'roses');
});

const FLOWERS = [['sunflower', -.62, -.45], ['orchid', 0, -.48], ['lily', .62, -.45], ['peony', -.52, .42], ['rose', 0, .46], ['hydrangea', .52, .42]].map(([name, x, y]) => ({ name, x, y })), CORNERS = [[0, 0], [-.82, -.72], [.82, -.72], [.82, .74], [-.82, .74]];
/** Someone follows the firefly alert, settles into a habit, then looks around. Returns how far off the gaze is on average, and how often it's on the right flower. */
function sit(seed, habit, only = FLOWERS) {
  const q = new Person(seed), r = random(seed + 99), set = k => { for (const [n, v] of Object.entries(habit)) q.now[n] = n === 'squint' ? 1 + (v - 1) * k : v * k; }, take = (x, y, late) => Array.from({ length: 20 }, () => ({ f: features(q.look(x, y)).f, x, y, late }));
  const S = CORNERS.flatMap(([x, y]) => take(x, y, false)); FLOWERS.forEach((t, i) => { set(.3 + .05 * i); S.push(...take(t.x, t.y, true)); }); const g = fitGaze(S, { wander: WANDER }), sx = new OneEuro(), sy = new OneEuro(), d = new Drift(FLOWERS), a = new Attention(FLOWERS, { radius: .44, dwell: .2 }); let target = only[0], until = 0, hit = 0, n = 0, low = 0;
  for (let t = 0; t < 20; t += 1 / 30) { if (t >= until) { target = only[Math.floor(r() * only.length)]; until = t + 1 + r() * 1.5; } set(Math.min(1, .6 + t / 10)); const [px, py] = g.predict(features(q.look(target.x, target.y)).f), [x, y] = d.fix(sx.next(px, 1 / 30), sy.next(py, 1 / 30), 1 / 30), c = a.update(x, y, 1 / 30); if (until - t < .5) { n++; hit += c === target; low += y - target.y; } }
  return { right: hit / n, low: low / n };
}
for (const habit of ['chin drops 3 deg', 'chin lifts 3 deg', 'eyes relax 12%', 'relaxes (all of it)']) test(`the gaze stays put when someone ${habit}`, () => {
  for (let seed = 1; seed <= 6; seed++) { const { right, low } = sit(seed, HABITS[habit]); assert.ok(Math.abs(low) < .12, `person ${seed} reads ${low.toFixed(2)} off`); assert.ok(right > .9, `person ${seed} right ${right}`); }
});
test('it still works for someone who only looks at the top row', () => { for (let seed = 1; seed <= 6; seed++) { const { right, low } = sit(seed, HABITS['relaxes (all of it)'], FLOWERS.slice(0, 3)); assert.ok(right > .9 && Math.abs(low) < .15, `person ${seed}: ${right} ${low}`); } });
