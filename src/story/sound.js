import { Groove } from './groove.js';
// stands in for the band where there's no sound at all
const SILENT = { t0: 0, now: 0, start() { return this; }, mix() { return this; }, tone() { return this; }, till: () => 0, cut() {}, hit() {}, rise() {}, scratch() {} };
/** Every sound is made here, from scratch. */
export class Sound {
  start() {
    if (this.c) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = new C(); c.resume?.();
    this.out = c.createGain(); this.out.gain.value = import.meta.env.DEV && location.search.includes('mute') ? 0 : .8; const lim = c.createDynamicsCompressor(); lim.threshold.value = -7; lim.ratio.value = 14; lim.knee.value = 5; lim.attack.value = .003; lim.release.value = .14; this.out.connect(lim).connect(c.destination);
    const n = this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, c.sampleRate * 4.2, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); } this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = .32; this.rev.connect(rg).connect(this.out);
  }
  get band() { return this.c ? (this.group ??= new Groove(this.c, this.out)) : SILENT; }
  get t() { return this.c.currentTime; }
  tone(f, { at = 0, dur = 1, gain = .1, type = 'sine', attack = .005, wet = 1, dest } = {}) { if (!this.c) return; const t = this.t + at, o = this.c.createOscillator(), g = this.c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(dest ?? this.out); if (wet && !dest) g.connect(this.rev); o.start(t); o.stop(t + dur + .05); return o; }
  air({ freq = 500, q = .7, type = 'lowpass', gain = .05, fade = 2 }) { if (!this.c) return { stop() {}, set() {} }; const s = this.c.createBufferSource(), f = this.c.createBiquadFilter(), g = this.c.createGain(); s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; g.gain.linearRampToValueAtTime(gain, this.t + fade); s.connect(f).connect(g).connect(this.out); s.start(); return { set: (v, k = 1) => g.gain.setTargetAtTime(v, this.t, k), stop: (k = 1) => { g.gain.setTargetAtTime(0, this.t, k / 3); s.stop(this.t + k * 2); } }; }
  /** wind and wet tyres; set(0..1) is how fast she's moving */
  rush() { const lo = this.air({ freq: 240, gain: 0, fade: .1 }), hi = this.air({ freq: 2600, q: .5, type: 'bandpass', gain: 0, fade: .1 }); return { set: v => { lo.set(.20 * v, .25); hi.set(.045 * v * v, .25); }, stop: k => { lo.stop(k); hi.stop(k); } }; }
  /** a breath of light, for when the fireflies find her */
  swell() { [57, 64, 69, 76].forEach((n, i) => this.tone(440 * Math.pow(2, (n - 69) / 12), { at: i * .12, dur: 5, gain: .03, attack: 1.6 })); }
  /** plinky music-box tune */
  toy() { if (!this.c) return; const bus = this.toyBus = this.c.createGain(); bus.gain.value = .5; bus.connect(this.out); this.toyOsc = []; const m = [0, 4, 7, 4, 9, 7, 4, 2, 0, 4, 7, 12, 11, 7, 9, 7]; for (let r = 0; r < 5; r++) m.forEach((n, i) => { const at = .1 + (r * 16 + i) * .24, f = 523.25 * Math.pow(2, n / 12); this.toyOsc.push(this.tone(f, { at, dur: .3, gain: .10, type: 'square', dest: bus })); if (i % 4 === 0) this.toyOsc.push(this.tone(f / 4, { at, dur: .22, gain: .16, type: 'triangle', dest: bus })); }); }
  /** the tune stops dead, mid-note */
  die() { if (!this.c) return; const t = this.t; this.toyOsc?.forEach(o => { try { o.detune.setValueAtTime(0, t); o.detune.linearRampToValueAtTime(-3600, t + .13); } catch {} }); this.toyBus?.gain.setTargetAtTime(0, t + .09, .015); this.band.scratch(t); setTimeout(() => this.toyOsc?.forEach(o => { try { o.stop(); } catch {} }), 400); }
  grit() { if (!this.dirt) { const n = this.dirt = this.c.createWaveShaper(), v = new Float32Array(513); for (let i = 0; i < 513; i++) v[i] = Math.tanh((i / 256 - 1) * 5); n.curve = v; n.connect(this.out); } return this.dirt; }
  /** one violent pull of paper */
  slash(at = 0, power = 1, dur = .19) {
    if (!this.c) return; const c = this.c, t = this.t + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), b = c.createGain(); s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = .55; f.frequency.setValueAtTime(1100, t); f.frequency.exponentialRampToValueAtTime(6200, t + dur * .8);
    g.gain.setValueAtTime(0, t); for (let i = 1; i <= 26; i++) g.gain.linearRampToValueAtTime(power * (.35 + .75 * Math.random()) * Math.min(1, (27 - i) / 8), t + i / 26 * dur); g.gain.linearRampToValueAtTime(0, t + dur + .03); s.connect(f).connect(g).connect(this.grit()); s.start(t, Math.random()); s.stop(t + dur + .06);
    o.frequency.setValueAtTime(135, t); o.frequency.exponentialRampToValueAtTime(38, t + .16); b.gain.setValueAtTime(0, t); b.gain.linearRampToValueAtTime(.85 * power, t + .003); b.gain.exponentialRampToValueAtTime(.001, t + .3); o.connect(b).connect(this.out); o.start(t); o.stop(t + .32);
  }
  /** the page goes to pieces */
  burst(at = 0) { if (!this.c) return; const c = this.c, t = this.t + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); this.slash(at, 1.25, .42); s.buffer = this.noise; f.type = 'lowpass'; f.frequency.setValueAtTime(12000, t); f.frequency.exponentialRampToValueAtTime(420, t + 1); g.gain.setValueAtTime(.75, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.2); s.connect(f).connect(g).connect(this.out); g.connect(this.rev); s.start(t, .4); s.stop(t + 1.3); for (let i = 0; i < 16; i++) this.slash(at + .10 + i * .045 + Math.random() * .03, .16 * (1 - i / 18), .035); }
  chime(i = 0) { this.tone([1174.7, 1318.5, 1568, 1760, 2093, 2349][i % 6], { dur: 2.6, gain: .028 }); }
  /** a flower opening: a small rising run */
  bloom(n = 74) { [0, 3, 7, 10, 14].forEach((k, i) => this.tone(440 * Math.pow(2, (n + k - 69) / 12), { at: i * .13, dur: 3.2, gain: .035, attack: .02 })); }
  click() { this.tone(1900, { dur: .04, gain: .10, type: 'square', wet: 1 }); this.tone(100, { at: .02, dur: .7, gain: .05, type: 'sawtooth', wet: 0 }); }
  thud() { this.tone(52, { dur: 1.7, gain: .5, attack: .01 }); }
}
