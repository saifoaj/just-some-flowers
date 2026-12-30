// A stand-in person for the tests: two eyeballs with lids in a head, in front of a laptop camera, seen with a real camera's wobble. Centimetres, y down, camera at 0.
const D = Math.PI / 180;
export const random = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export class Person {
  constructor(seed = 7) {
    const r = this.r = random(seed * 7919 + 13); for (let i = 0; i < 5; i++) r(); const u = (a, b) => a + (b - a) * r();
    Object.assign(this, { far: u(48, 64), up: u(-3, 4), side: u(-2, 2), nod: u(-6, 8), turn: u(-4, 4), follow: u(.05, .3), lid: u(.85, 1.1), noise: u(.25, .5), wander: 0 });
    this.now = { drop: 0, near: 0, nod: 0, shift: 0, turn: 0, squint: 1 };
  }
  g() { return Math.sqrt(-2 * Math.log(this.r() + 1e-9)) * Math.cos(6.2832 * this.r()); }
  /** What the tracker reports while this person looks at (x, y) on the screen. */
  look(x, y) {
    const n = this.now, T = [x * 15.2, 3.2 + (y + 1) / 2 * 16.6, 0], H = [this.side + n.shift + this.g() * .04, this.up + n.drop + this.g() * .04, this.far + n.near + this.g() * .06];
    const goalPitch = Math.atan2(T[1] - H[1], H[2]), goalYaw = Math.atan2(T[0] - H[0], H[2]); const pitch = (this.nod + n.nod) * D + goalPitch * this.follow + this.g() * .15 * D, yaw = (this.turn + n.turn) * D + goalYaw * this.follow + this.g() * .15 * D;
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw); // head axes: right, down, forward (toward the screen is -z)
    const F = [sy * cp, sp, -cy * cp], X = [cy, 0, sy], Y = [-sy * sp, cp, cy * sp], at = (o, a, b, c) => o.map((v, i) => v + X[i] * a + Y[i] * b + F[i] * c), shot = (q, e) => [480 - q[0] / q[2] * 900 + this.g() * e, 200 + q[1] / q[2] * 900 + this.g() * e];
    const p = Array.from({ length: 478 }, () => [480, 200]), b = {}; let eyePitch = 0, eyeYaw = 0;
    for (const [s, k] of [[-1, { out: 33, inn: 133, top: 159, bot: 145, iris: 468 }], [1, { out: 263, inn: 362, top: 386, bot: 374, iris: 473 }]]) {
      const C = at(H, s * 3.15, 0, 0), d = T.map((v, i) => v - C[i]), l = Math.hypot(...d), g = d.map(v => v / l); p[k.iris] = shot(C.map((v, i) => v + g[i] * 1.02), this.noise);
      const a = Math.asin(g[0] * Y[0] + g[1] * Y[1] + g[2] * Y[2]), w = Math.asin(g[0] * X[0] + g[2] * X[2]); eyePitch += a / 2; eyeYaw += w / 2;
      const half = this.lid * n.squint, top = -(21 * D * half) + a * .78, bot = 15 * D * half + Math.max(0, a) * .35;
      p[k.out] = shot(at(C, s * 1.45, -.05, .45), this.noise * .8); p[k.inn] = shot(at(C, -s * 1.45, .08, .62), this.noise * .8); p[k.top] = shot(at(C, 0, Math.sin(top) * 1.22, Math.cos(top) * 1.22), this.noise); p[k.bot] = shot(at(C, 0, Math.sin(bot) * 1.22, Math.cos(bot) * 1.22), this.noise);
    }
    const c01 = v => Math.max(0, Math.min(1, v)), sag = (1 - n.squint) * .5; for (const S of ['Left', 'Right']) { const o = S === 'Left' ? -1 : 1; b['eyeLookDown' + S] = c01(eyePitch / (32 * D) + sag + .05 + this.g() * .015); b['eyeLookUp' + S] = c01(-eyePitch / (28 * D) - sag * .5 + this.g() * .015); b['eyeLookOut' + S] = c01(o * eyeYaw / (35 * D) + this.g() * .015); b['eyeLookIn' + S] = c01(-o * eyeYaw / (35 * D) + this.g() * .015); }
    return { p, m: [X[0], 0, 0, 0, 0, 1, 0, 0, sy * cp, -sp, cy * cp, 0, H[0], -H[1], -H[2], 1], b };
  }
}
export const STOPS = [[0, 0], [-.82, -.72], [.82, -.72], [.82, .74], [-.82, .74], [0, -.74], [.84, 0], [0, .74], [-.84, 0]];
/** Things people do after the first minute, none of which means they're looking somewhere else. */
export const HABITS = { 'sits still': {}, 'sinks 1.5 cm': { drop: 1.5 }, 'leans back 3 cm': { near: 3 }, 'chin drops 3 deg': { nod: 3 }, 'chin lifts 3 deg': { nod: -3 }, 'eyes relax 12%': { squint: .88 }, 'shifts 1.5 cm sideways': { shift: 1.5 }, 'turns 3 deg': { turn: 3 }, 'relaxes (all of it)': { drop: 1.2, near: 2, nod: 2, squint: .9 } };
