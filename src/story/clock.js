/** Story time. Waits belong to the animation, so nothing drifts when a frame is slow or the tab sleeps. */
export class Clock {
  constructor() { this.t = 0; this.jobs = []; this.tweens = []; }
  tick(dt) { this.t += dt; for (const w of [...this.tweens]) { const k = Math.min(1, (this.t - w.t0) / w.d); w.f(w.ease(k), k); if (k >= 1) { this.tweens.splice(this.tweens.indexOf(w), 1); w.done(); } } for (const j of [...this.jobs]) if (j.when(this.t)) { this.jobs.splice(this.jobs.indexOf(j), 1); j.done(); } }
  until(test) { return new Promise(done => this.jobs.push({ when: test, done })); }
  wait(s) { const end = this.t + s; return this.until(t => t >= end); }
  tween(d, f, ease = smooth) { return new Promise(done => this.tweens.push({ t0: this.t, d, f, ease, done })); }
}
export const smooth = (k) => k * k * (3 - 2 * k), linear = (k) => k, soft = (k) => k * k * k * (k * (k * 6 - 15) + 10), out = (k) => 1 - Math.pow(1 - k, 3), into = (k) => k * k * k;
