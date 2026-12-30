// Turning eye measurements into a place on the screen. Screen runs -1..1 both ways, y down.
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

/** Drops blinks and glances away: at each firefly stop, anything far from that stop's usual reading. */
function clean(samples) {
  const stops = new Map();
  for (const s of samples) { if (!s.f.every(Number.isFinite)) continue; const k = s.x + ',' + s.y; if (!stops.has(k)) stops.set(k, []); stops.get(k).push(s); }
  const kept = [];
  for (const group of stops.values()) {
    const d = group[0].f.length, mid = Array.from({ length: d }, (_, i) => median(group.map(s => s.f[i])));
    const dist = group.map(s => Math.hypot(...s.f.map((v, i) => v - mid[i]))), lim = median(dist) * 3 + 1e-6;
    group.forEach((s, i) => { if (dist[i] <= lim) kept.push(s); });
  }
  return kept;
}
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]]; if (Math.abs(M[i][i]) < 1e-12) return null;
    for (let r = 0; r < n; r++) if (r !== i) { const k = M[r][i] / M[i][i]; for (let c = i; c <= n; c++) M[r][c] -= k * M[i][c]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
/** How far each reading wanders in a minute without the eyes looking anywhere new: chins drop, lids relax. Same order as features(). */
export const WANDER = [.006, .006, .006, .006, .04, .05, .12, .05, .05, .08, .08];
/**
 * Ridge regression from eye features to screen position. Null when there isn't enough to go on.
 * A reading that wanders a lot for how much it says is trusted less. Samples marked `late` are the most recent ones, taken
 * once the person has settled in: everything teaches how the eyes move, but only the late ones say where the middle is.
 */
export function fitGaze(samples, { ridge = .004, wander = [] } = {}) {
  const S = clean(samples); if (S.length < 40) return null; const late = S.some(s => s.late), early = (s) => late && !s.late ? 1 : 0;
  const d = S[0].f.length, n = S.length, mean = [], sd = [];
  for (let i = 0; i < d; i++) { const v = S.map(s => s.f[i]), m = v.reduce((a, b) => a + b, 0) / n; mean.push(m); sd.push(Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / n)); }
  if (Math.max(...sd) < 1e-5) return null;
  const row = (f) => [1, ...f.map((v, i) => sd[i] < 1e-6 ? 0 : (v - mean[i]) / sd[i])], X = S.map(s => [...row(s.f), early(s)]), m = d + 2;
  const A = Array.from({ length: m }, (_, i) => Array.from({ length: m }, (_, j) => X.reduce((a, r) => a + r[i] * r[j], 0) + (i === j ? (i === 0 || i > d ? 1e-6 : ridge + ((wander[i - 1] ?? 0) / Math.max(sd[i - 1], 1e-6)) ** 2) * n + 1e-9 : 0)));
  const w = ['x', 'y'].map(k => solve(A, Array.from({ length: m }, (_, i) => X.reduce((a, r, q) => a + r[i] * S[q][k], 0)))); if (!w[0] || !w[1]) return null;
  const predict = (f) => { const r = row(f); return w.map(c => r.reduce((a, v, i) => a + v * c[i], 0)); };
  const judge = late ? S.filter(s => s.late) : S, error = Math.sqrt(judge.reduce((a, s) => { const [x, y] = predict(s.f); return a + (x - s.x) ** 2 + (y - s.y) ** 2; }, 0) / judge.length);
  return { predict, error };
}
/**
 * Keeps the gaze honest while it's being used. There are only flowers to look at, so if steady looks keep landing the same
 * distance from flowers, that distance is the error. It tries small shifts of the last few seconds and leans to the one that fits best.
 */
export class Drift {
  constructor(targets, { keep = 90, every = .12, width = .17 } = {}) { Object.assign(this, { targets, keep, every, width, looks: [], at: [0, 0], goal: [0, 0], due: 0, last: null }); }
  fix(x, y, dt) {
    if (!Number.isFinite(x + y)) return [x, y]; this.due -= dt;
    if (this.due <= 0) { this.due = this.every; if (this.last && Math.hypot(x - this.last[0], y - this.last[1]) < .12) { this.looks.push([x, y]); if (this.looks.length > this.keep) this.looks.shift(); } this.last = [x, y]; if (this.looks.length >= 12) this.goal = this.search(); }
    const k = 1 - Math.exp(-dt / 1.1); this.at = this.at.map((v, i) => v + (this.goal[i] - v) * k); return [x + this.at[0], y + this.at[1]];
  }
  search() {
    let best = [0, 0], top = -1e9; const w = 2 * this.width ** 2;
    for (let ox = -.24; ox <= .2401; ox += .08) for (let oy = -.72; oy <= .7201; oy += .06) {
      let s = 0; for (const [x, y] of this.looks) { let near = 1e9; for (const t of this.targets) near = Math.min(near, (x + ox - t.x) ** 2 + (y + oy - t.y) ** 2); s += Math.exp(-near / w); }
      s = s / this.looks.length - ox * ox * 1.6 - oy * oy * .45; if (s > top) { top = s; best = [ox, oy]; }
    }
    return best;
  }
}
/** Steady when she's steady, quick when she looks somewhere new. */
export class OneEuro {
  constructor(min = .9, beta = 1.6) { this.min = min; this.beta = beta; this.x = null; this.dx = 0; }
  next(v, dt) {
    const a = (fc) => { const r = 2 * Math.PI * fc * dt; return r / (r + 1); };
    if (this.x === null) return (this.x = v);
    this.dx += a(1) * ((v - this.x) / dt - this.dx); this.x += a(this.min + this.beta * Math.abs(this.dx)) * (v - this.x); return this.x;
  }
}
/** Keeps score of how long each flower has been looked at. */
export class Attention {
  constructor(targets, { radius = .42, dwell = .22 } = {}) { Object.assign(this, { targets, radius, dwell, current: null, pending: null, held: 0 }); this.time = new Map(targets.map(t => [t.name, 0])); }
  update(x, y, dt) {
    let best = null, bd = this.radius; for (const t of this.targets) { const d = Math.hypot(x - t.x, (y - t.y) * .8) - (t === this.current ? .06 : 0); if (d < bd) { bd = d; best = t; } }
    if (best !== this.pending) { this.pending = best; this.held = 0; } else this.held += dt;
    if (this.held >= this.dwell && this.current !== this.pending) this.current = this.pending;
    if (this.current) this.time.set(this.current.name, this.time.get(this.current.name) + dt);
    return this.current;
  }
  seconds(name) { return this.time.get(name) ?? 0; }
  leader() { let b = null; for (const t of this.targets) if (this.seconds(t.name) > (b ? this.seconds(b.name) : .3)) b = t; return b; }
}
const PLURAL = { rose: 'roses', peony: 'peonies', lily: 'lilies', orchid: 'orchids', hydrangea: 'hydrangeas', sunflower: 'sunflowers', "baby's breath": 'you remember those' };
export const guessWords = (name) => PLURAL[name] ?? 'roses';
