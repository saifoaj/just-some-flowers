// Test only: a synthetic face whose irises follow a point, fed through the real calibration. Never part of the site.
const R = { ring: [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246], brow: [70, 63, 105, 66, 107], iris: 468, cx: 380 }, L = { ring: [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466], brow: [300, 293, 334, 296, 336], iris: 473, cx: 580 };
export function face(x, y, open = 1) {
  const p = Array.from({ length: 478 }, () => [480, 300]), n = () => (Math.random() - .5) * .5;
  for (const [e, s] of [[R, 1], [L, -1]]) {
    e.ring.forEach((k, i) => { const a = Math.PI + i / 16 * Math.PI * 2; p[k] = [e.cx + s * Math.cos(a) * 34 + n() * .4, 270 - Math.sin(a) * (Math.sin(a) > 0 ? -11 : -13) * open * -1 * -1 + n() * .4]; });
    e.brow.forEach((k, i) => { p[k] = [e.cx + s * (-42 + i * 19), 236 - Math.sin((i + .6) / 5 * Math.PI) * 9]; });
    const ix = e.cx - x * 8 + n(), iy = 270 + y * 4 + n(); p[e.iris] = [ix, iy]; [[9, 0], [0, -9], [-9, 0], [0, 9]].forEach(([a, b], i) => { p[e.iris + 1 + i] = [ix + a, iy + b]; });
  }
  return { p, m: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -40, 1], b: {} };
}
export function drive(stage, where) { const tick = stage.clock.tick.bind(stage.clock); stage.clock.tick = (dt) => { tick(dt); const [x, y] = where(stage), blink = (stage.clock.t % 4.1) < .13 ? .05 : 1; stage.tracker.take(face(x, y, blink)); stage.tracker.last = performance.now() - 33; }; }
