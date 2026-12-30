import { fitGaze, OneEuro, WANDER } from './gaze.js';

const R = { ring: [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246], out: 33, inn: 133, top: 159, bot: 145, iris: 468, brow: [70, 63, 105, 66, 107] };
const L = { ring: [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398], out: 263, inn: 362, top: 386, bot: 374, iris: 473, brow: [336, 296, 334, 293, 300] };

function eye(p, e) {
  const a = p[e.out], b = p[e.inn], w = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / w, uy = (b[1] - a[1]) / w, cx = p[e.iris][0] - (a[0] + b[0]) / 2, cy = p[e.iris][1] - (a[1] + b[1]) / 2, s = Math.sign(ux) || 1;
  return { h: (cx * ux + cy * uy) / w * s, v: (-cx * uy + cy * ux) / w * s, open: Math.hypot(p[e.top][0] - p[e.bot][0], p[e.top][1] - p[e.bot][1]) / w };
}
/** Eleven numbers that together say where someone is looking. */
export function features({ p, m, b }) {
  const r = eye(p, R), l = eye(p, L), B = (k) => b[k] ?? 0;
  const yaw = m.length ? Math.atan2(m[8], m[10]) : 0, pitch = m.length ? Math.asin(Math.max(-1, Math.min(1, -m[9]))) : 0;
  return { open: Math.min(r.open, l.open), f: [r.h, l.h, r.v, l.v, (r.open + l.open) / 2, B('eyeLookOutLeft') - B('eyeLookInLeft') + B('eyeLookInRight') - B('eyeLookOutRight'), B('eyeLookUpLeft') + B('eyeLookUpRight') - B('eyeLookDownLeft') - B('eyeLookDownRight'), yaw, pitch, (m[12] ?? 0) / 20, (m[13] ?? 0) / 20] };
}
/** Her eyes as a line drawing, mirrored, centred, in units of half the screen height. */
export function eyeDrawing({ p }) {
  const a = p[R.out], b = p[L.out], w = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, k = 2.25 / w, map = ([x, y]) => [-(x - cx) * k, -(y - cy) * k];
  return [R, L].map(e => ({ ring: e.ring.map(i => map(p[i])), brow: e.brow.map(i => map(p[i])), iris: map(p[e.iris]), r: Math.hypot(p[e.iris + 1][0] - p[e.iris + 3][0], p[e.iris + 1][1] - p[e.iris + 3][1]) / 2 * k, open: eye(p, e).open }));
}

export class Tracker {
  constructor() { this.face = null; this.seen = 0; this.samples = []; this.gaze = null; this.at = [0, 0]; this.late = false; this.drift = null; this.log = null; this.sx = new OneEuro(); this.sy = new OneEuro(); this.ready = false; this.on = false; }
  load() {
    this.worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data }) => { if (data.ready) this.ready = true; else if (data.error) { this.failed = data.error; this.busy = false; } else { this.busy = false; if (this.on) this.take(data.face); } };
    this.worker.onerror = (e) => { this.failed = e.message || 'worker'; };
    this.worker.postMessage({ load: new URL('eyes', document.baseURI).href });
  }
  /** 'on', 'blocked' (she or the browser said no) or 'none' (no usable camera) */
  async camera() {
    if (!navigator.mediaDevices?.getUserMedia) return 'none';
    try { this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 960 }, height: { ideal: 540 }, facingMode: 'user' } }); }
    catch (e) { return e.name === 'NotAllowedError' ? 'blocked' : 'none'; }
    const v = this.video = document.createElement('video'); v.muted = v.playsInline = true; v.srcObject = this.stream; await v.play().catch(() => {}); this.on = true; return 'on';
  }
  /** Turns the camera off for real: the green light goes out. */
  stop() { this.on = false; this.stream?.getTracks().forEach(t => t.stop()); if (this.video) this.video.srcObject = null; this.stream = this.video = null; this.worker?.terminate(); this.worker = null; this.face = null; this.samples = []; }
  pump(now) {
    if (!this.on || !this.ready || this.busy || !this.video?.videoWidth) return; this.busy = true; const w = this.video.videoWidth, h = this.video.videoHeight;
    createImageBitmap(this.video).then(frame => { if (this.worker) this.worker.postMessage({ frame, t: now, w, h }, [frame]); else frame.close(); }).catch(() => { this.busy = false; });
  }
  take(face) {
    const now = performance.now(), dt = Math.min(.2, (now - (this.last ?? now - 33)) / 1000) || .033; this.last = now; this.face = face; if (!face) return; this.seen = now;
    const { f, open } = features(face); if (open < .12) return; this.f = f;
    if (this.aim) this.samples.push({ f, x: this.aim[0], y: this.aim[1], late: this.late });
    if (this.gaze) { const [x, y] = this.gaze.predict(f); if (Number.isFinite(x + y)) { const at = [this.sx.next(Math.max(-1.15, Math.min(1.15, x)), dt), this.sy.next(Math.max(-1.15, Math.min(1.15, y)), dt)]; this.at = this.drift ? this.drift.fix(...at, dt) : at; this.log?.push([now, x, y, ...at, ...this.at, open, ...f]); } }
  }
  calibrate() { this.aim = null; this.gaze = fitGaze(this.samples, { wander: WANDER }); return this.gaze; }
}
