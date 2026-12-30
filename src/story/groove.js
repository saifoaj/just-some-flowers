/** The music: an original psychedelic disco groove, written out below and played live by code. No recordings, no samples. */
export const BPM = 118, BEAT = 60 / BPM, BAR = BEAT * 4, STEP = BEAT / 4;
const hz = (n) => 440 * 2 ** ((n - 69) / 12);

/** Eight bars that turn back on themselves: bass root, how far up its seventh sits, chord. */
export const SONG = [
  [38, 10, [60, 64, 65, 69]], [38, 10, [60, 64, 65, 72]], [43, 10, [58, 62, 65, 69]], [36, 10, [58, 62, 64, 69]],
  [41, 9, [57, 60, 64, 67]], [34, 9, [57, 60, 62, 65]], [43, 10, [58, 62, 65, 69]], [33, 10, [55, 61, 65, 69]],
];
// step, note, length in steps
const TUNE = [
  [[4, 69, 2], [7, 72, 2], [10, 74, 6]], [[2, 77, 3], [6, 76, 2], [9, 72, 2], [12, 69, 3]], [[4, 70, 2], [7, 74, 2], [10, 77, 5]], [[1, 76, 3], [6, 74, 2], [10, 72, 5]],
  [[0, 79, 3], [4, 76, 2], [7, 72, 2], [11, 69, 4]], [[4, 69, 2], [7, 70, 2], [10, 74, 6]], [[2, 77, 3], [6, 74, 2], [10, 70, 4]], [[0, 73, 3], [4, 76, 3], [8, 79, 3], [12, 81, 4]],
], REPLY = [
  [[0, 81, 3], [6, 77, 2], [10, 76, 5]], [[3, 74, 2], [6, 72, 2], [8, 74, 7]], [[0, 82, 3], [6, 79, 2], [10, 77, 5]], [[3, 76, 2], [6, 74, 2], [8, 76, 7]],
  [[2, 72, 2], [5, 76, 2], [8, 79, 6]], [[2, 74, 2], [5, 77, 2], [8, 81, 6]], [[0, 79, 2], [3, 77, 2], [6, 74, 2], [10, 70, 5]], [[2, 69, 2], [5, 73, 2], [8, 76, 2], [11, 79, 4]],
];
const seeded = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/** Everything played in one bar. `s` is the sixteenth it falls on (0 to 15), `d` its length in sixteenths. */
export function bar(n) {
  const [root, seven, chord] = SONG[n % 8], [next] = SONG[(n + 1) % 8], out = [], add = (v, s, x = {}) => out.push({ v, s, d: 1, g: 1, ...x }), fill = n % 8 === 7;
  for (const s of [0, 4, 8, 12]) add('kick', s); if (n % 4 === 3) add('kick', 15, { g: .5 });
  add('snare', 4); if (!fill) add('snare', 12); else [[10, .5], [11, .6], [12, .9], [13, .6], [14, .8], [15, 1]].forEach(([s, g]) => add('snare', s, { g }));
  for (const s of [7, 9]) if (seeded(n * 16 + s) > .45) add('snare', s, { g: .16 });
  for (let s = 0; s < 16; s++) if (s % 4 !== 2) add('hat', s, { g: [.55, .28, 0, .42][s % 4] * (.85 + .3 * seeded(n * 31 + s)) }); for (const s of [2, 6, 10, 14]) add('open', s, { g: .62 });
  for (const [s, hi, g] of [[3, 1, .7], [6, 0, .8], [10, 1, .5], [11, 1, .8], [14, 0, .7]]) add('conga', s, { n: hi ? 330 : 214, g });
  const walk = next > root ? -1 : 1; for (const [s, k, d, slide] of n % 2 ? [[0, 0, 2.4], [3, 0, .8], [4, 12, 1.2], [7, seven, 1], [8, 7, 1.7], [11, 0, .8]] : [[0, 0, 2.2], [3, 12, 1], [6, 0, 1.5], [7, 12, .9, 1], [10, 7, 1.7], [12, seven, 1.2], [14, 12, 1.7, 1]]) add('bass', s, { n: root + k, d, slide });
  if (n % 2) { add('bass', 13, { n: next + walk * 2, d: 1.4, by: 1 }); add('bass', 15, { n: next + walk, d: .9, slide: 1, by: 1 }); }
  for (const [s, d, g] of [[0, 1.6, .7], [3, 1, 1], [6, 1.3, .9], [11, 1, .8], ...(n % 4 === 1 ? [[14, 1, .6]] : [])]) add('keys', s, { chord, d, g });
  add('pad', 0, { chord, d: 16 });
  const up = [...chord, ...chord.map(k => k + 12)]; for (let s = 0; s < 16; s++) add('arp', s, { n: up[[0, 2, 4, 6, 7, 5, 3, 1][s % 8]] + (s > 11 ? 12 : 0), g: s % 4 ? .6 : 1 });
  for (const [s, k, d] of (Math.floor(n / 8) % 2 ? REPLY : TUNE)[n % 8]) add('lead', s, { n: k, d });
  return out;
}

/** How the band plays in each part of the story. */
export const MIX = {
  off: { beat: 0, bass: 0, keys: 0, pad: 0, arp: 0, lead: 0 }, garden: { beat: 1, bass: 1, keys: 1, pad: .5, arp: 0, lead: .85 }, look: { beat: 0, bass: .5, keys: 0, pad: .9, arp: .22, lead: 0 },
  door: { beat: .42, bass: .5, keys: .4, pad: .2, arp: 0, lead: .4 }, watch: { beat: .62, bass: .9, keys: .6, pad: .5, arp: .3, lead: 0 }, hush: { beat: 0, bass: .4, keys: 0, pad: .8, arp: 0, lead: 0 }, full: { beat: 1, bass: 1, keys: .9, pad: .4, arp: .25, lead: 1 },
  air: { beat: 0, bass: .35, keys: 0, pad: 1, arp: .9, lead: .45 }, home: { beat: .72, bass: .9, keys: .6, pad: .6, arp: .2, lead: .55 },
};

export class Groove {
  constructor(c, out) {
    this.c = c; this.out = out; this.t0 = null; this.stem = {}; const g = (v, to) => { const n = c.createGain(); n.gain.value = v; if (to) n.connect(to); return n; }, filter = (type, f, q, to) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
    const warm = (k, to) => { const n = c.createWaveShaper(), v = new Float32Array(1025); for (let i = 0; i < 1025; i++) v[i] = Math.tanh((i / 512 - 1) * k) / Math.tanh(k); n.curve = v; n.oversample = '2x'; n.connect(to); return n; };
    const swirl = (to, { base, depth, rate, mix, stages = 6 }) => { const i = g(1), dry = g(1 - mix * .5, to), wet = g(mix, to), l = c.createOscillator(), a = g(depth); l.frequency.value = rate; l.connect(a); l.start(); i.connect(dry); let p = i; for (let k = 0; k < stages; k++) { const f = c.createBiquadFilter(); f.type = 'allpass'; f.frequency.value = base * (1 + k * .55); f.Q.value = .6; a.connect(f.frequency); p.connect(f); p = f; } p.connect(wet); return i; };
    this.all = g(.8, out); this.lp = filter('lowpass', 18000, .8, warm(1.25, this.all));
    const drums = c.createDynamicsCompressor(); Object.entries({ threshold: -17, ratio: 4, attack: .006, release: .11, knee: 8 }).forEach(([k, v]) => { drums[k].value = v; }); drums.connect(warm(1.6, g(.62, this.lp)));
    const drumIn = swirl(drums, { base: 900, depth: 620, rate: .11, mix: .34, stages: 4 }); this.pump = g(1, this.lp);
    // echo a dotted eighth behind, and a small room
    const echo = c.createDelay(1), again = g(.36), thin = filter('highpass', 420, .5, again); echo.delayTime.value = BEAT * .75; again.connect(echo); echo.connect(thin); echo.connect(g(.5, this.pump));
    const room = c.createConvolver(), ir = c.createBuffer(2, c.sampleRate * 1.5 | 0, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (seeded(i * 2.3 + ch * 77) * 2 - 1) * (1 - i / d.length) ** 3.4; } room.buffer = ir; room.connect(g(.20, this.lp));
    const phase = swirl(this.pump, { base: 520, depth: 430, rate: .19, mix: .85 }), slow = swirl(this.pump, { base: 380, depth: 300, rate: .07, mix: .8 });
    for (const [k, to, v] of [['kick', this.lp, .40], ['drums', drumIn, .95], ['bass', this.lp, .17], ['keys', phase, .62], ['pad', slow, .55], ['arp', phase, .42], ['lead', this.pump, .42]]) { const trim = g(v, to); this.stem[k] = g(0, trim); if (k === 'keys' || k === 'arp') trim.connect(g(.4, echo)); if (k === 'lead') { trim.connect(g(.62, echo)); trim.connect(g(.7, room)); } if (k === 'drums' || k === 'keys') trim.connect(g(.32, room)); }
    this.room = room; const n = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = seeded(i * 1.37) * 2 - 1;
  }
  get now() { return this.c.currentTime; }
  /** Starts on beat one at `at`. */
  start(at = this.now + .06) { this.t0 = at; this.done = 0; this.pump.gain.cancelScheduledValues(0); this.pump.gain.setValueAtTime(1, this.now); this.all.gain.cancelScheduledValues(0); this.all.gain.setValueAtTime(.8, this.now); this.fill(); clearInterval(this.timer); if (typeof window !== 'undefined' && !this.offline) this.timer = setInterval(() => this.fill(), 60); return this; }
  /** Keeps the next moment of music written; further ahead when the tab is hidden, where timers run slow. */
  fill(ahead = typeof document !== 'undefined' && document.hidden ? 2.6 : .45) { while (this.t0 !== null && this.t0 + this.done * BAR / 16 < this.now + ahead) { const n = Math.floor(this.done / 16), s = this.done % 16; if (s === 0 || !this.page) this.page = bar(n); const at = this.t0 + this.done * STEP + (s % 2 ? STEP * .11 : 0); if (at > this.now - .02) for (const e of this.page) if (e.s === s) this[e.v](Math.max(at, this.now), e); this.done++; } }
  /** Fades each part to a level. Parts left out stay as they are. */
  mix(levels, sec = .4, at = this.now) { for (const [k, v] of Object.entries(levels)) for (const p of k === 'beat' ? ['kick', 'drums'] : [k]) { const g = this.stem[p].gain; if (sec < .02) g.setValueAtTime(v, at); else g.setTargetAtTime(v, at, sec / 3); } return this; }
  /** How bright it is: 200 is the bar next door, 18000 is standing in the room. */
  tone(f, sec = .4, at = this.now) { if (sec < .02) this.lp.frequency.setValueAtTime(f, at); else this.lp.frequency.setTargetAtTime(f, at, sec / 3); return this; }
  /** Seconds until something that takes `lead` seconds would finish on the next multiple of `beats`. */
  till(beats = 4, lead = 0) { if (this.t0 === null) return 0; const n = beats * BEAT, r = n - ((((this.now + lead - this.t0) % n) + n) % n); return r > n - .035 ? 0 : r; }
  /** Dead stop, like a hand on the record. */
  cut(sec = .16) { if (this.t0 === null) return; const t = this.now; clearInterval(this.timer); this.lp.frequency.cancelScheduledValues(t); this.lp.frequency.setTargetAtTime(90, t, sec / 3); this.all.gain.setTargetAtTime(0, t + sec * .5, sec / 4); this.t0 = null; this.scratch(t); setTimeout(() => { if (this.t0 === null) { this.mix({ beat: 0, bass: 0, keys: 0, pad: 0, arp: 0, lead: 0 }, 0); this.tone(18000, 0); } }, sec * 1000 + 700); }

  // ------------------------------------------------------------ the players
  env(at, peak, dur, to, attack = .002) { const g = this.c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + attack); g.gain.setTargetAtTime(0, at + attack, dur / 4); g.connect(to); return g; }
  osc(type, f, at, end, to, detune = 0) { const o = this.c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, at); o.detune.value = detune; o.connect(to); o.start(at); o.stop(end); return o; }
  hiss(at, dur, type, f, q, peak, to, attack) { const s = this.c.createBufferSource(), k = this.c.createBiquadFilter(); s.buffer = this.noise; k.type = type; k.frequency.setValueAtTime(f, at); k.Q.value = q; s.connect(k).connect(this.env(at, peak, dur, to, attack)); s.start(at, seeded(at * 91) * 1.2); s.stop(at + dur * 1.6 + .05); return k; }
  kick(at, { g }) { const o = this.osc('sine', 165, at, at + .5, this.env(at, g, .34, this.stem.kick, .001)); o.frequency.exponentialRampToValueAtTime(52, at + .075); o.frequency.exponentialRampToValueAtTime(44, at + .3); this.hiss(at, .012, 'highpass', 2200, .5, .30 * g, this.stem.kick, .0005); if (g > .9) { const p = this.pump.gain; p.setValueAtTime(.42, at); p.linearRampToValueAtTime(1, at + BEAT * .62); } }
  snare(at, { g }) { const to = this.stem.drums; this.hiss(at, .17, 'bandpass', 2100, .55, .95 * g, to, .001); this.hiss(at, .09, 'highpass', 5200, .5, .30 * g, to, .001); const o = this.osc('triangle', 238, at, at + .2, this.env(at, .50 * g, .11, to, .001)); o.frequency.exponentialRampToValueAtTime(172, at + .06); if (g > .85) for (const d of [.0, .011, .023]) this.hiss(at + d, d === .023 ? .13 : .012, 'bandpass', 1250, 1.3, .55 * g, to, .0008); }
  hat(at, { g }) { this.hiss(at, .04, 'highpass', 7800, .7, .42 * g, this.stem.drums, .0008); }
  open(at, { g }) { this.hiss(at, .17, 'highpass', 6800, .8, .42 * g, this.stem.drums, .001); }
  conga(at, { n, g }) { const o = this.osc('sine', n * 1.22, at, at + .3, this.env(at, .30 * g, .16, this.stem.drums, .001)); o.frequency.exponentialRampToValueAtTime(n, at + .03); }
  bass(at, { n, d, slide }) { const end = at + d * STEP, f = this.c.createBiquadFilter(), v = this.c.createGain(), F = hz(n); v.gain.setValueAtTime(0, at); v.gain.linearRampToValueAtTime(.52, at + .004); v.gain.setTargetAtTime(.36, at + .02, .06); v.gain.setTargetAtTime(0, end, .018); f.type = 'lowpass'; f.Q.value = 5.5; f.frequency.setValueAtTime(2600, at); f.frequency.setTargetAtTime(620, at, .07); f.connect(v).connect(this.stem.bass); const saw = this.osc('sawtooth', F, at, end + .15, f, 5), sq = this.osc('square', F, at, end + .15, f, -6), low = this.c.createGain(), sub = this.osc('sine', F, at, end + .15, low); low.gain.value = .55; low.connect(v); if (slide && this.last) for (const o of [saw, sq, sub]) { o.frequency.setValueAtTime(hz(this.last), at); o.frequency.exponentialRampToValueAtTime(F, at + .05); } this.last = n; }
  keys(at, { chord, d, g }) { const end = d * STEP, f = this.c.createBiquadFilter(), v = this.env(at, .17 * g, end * 1.7, this.stem.keys, .003); f.type = 'lowpass'; f.Q.value = 2.4; f.frequency.setValueAtTime(4200, at); f.frequency.setTargetAtTime(850, at, .07); f.connect(v); chord.forEach((n, i) => { this.osc('sawtooth', hz(n), at, at + end + .35, f, i % 2 ? 9 : -9); this.osc('square', hz(n + 12), at, at + end + .35, f, i % 2 ? -7 : 7); }); }
  pad(at, { chord, d }) { const end = at + d * STEP, f = this.c.createBiquadFilter(), v = this.c.createGain(); v.gain.setValueAtTime(0, at); v.gain.linearRampToValueAtTime(.075, at + .28); v.gain.setValueAtTime(.075, end - .1); v.gain.linearRampToValueAtTime(0, end + .22); f.type = 'lowpass'; f.frequency.value = 1500; f.Q.value = .8; f.connect(v).connect(this.stem.pad); for (const n of chord) for (const u of [-11, 0, 12]) this.osc('sawtooth', hz(n), at, end + .25, f, u); }
  arp(at, { n, g }) { const f = this.c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 3; f.frequency.setValueAtTime(5200, at); f.frequency.setTargetAtTime(900, at, .05); f.connect(this.env(at, .19 * g, .15, this.stem.arp, .002)); this.osc('square', hz(n), at, at + .3, f, 4); this.osc('sawtooth', hz(n), at, at + .3, f, -5); }
  lead(at, { n, d }) { const end = at + d * STEP * .94, f = this.c.createBiquadFilter(), v = this.c.createGain(), w = this.c.createOscillator(), a = this.c.createGain(), F = hz(n), from = this.sung && at - this.sungAt < .5 ? hz(this.sung) : F * .94; v.gain.setValueAtTime(0, at); v.gain.linearRampToValueAtTime(.26, at + .016); v.gain.setTargetAtTime(.19, at + .05, .12); v.gain.setTargetAtTime(0, end, .035); f.type = 'lowpass'; f.Q.value = 3.2; f.frequency.setValueAtTime(1300, at); f.frequency.linearRampToValueAtTime(3100, at + .07); f.frequency.setTargetAtTime(1900, at + .07, .2); f.connect(v).connect(this.stem.lead); w.frequency.value = 5.4; a.gain.setValueAtTime(0, at); a.gain.linearRampToValueAtTime(13, at + .3); w.connect(a); w.start(at); w.stop(end + .25); for (const [t, u] of [['sawtooth', -6], ['sawtooth', 7], ['square', 0]]) { const o = this.osc(t, from, at, end + .25, f, u); o.frequency.exponentialRampToValueAtTime(F, at + .045); a.connect(o.detune); } this.sung = n; this.sungAt = end; }

  // ------------------------------------------------------------ one-off moments
  /** Everything lands at once. */
  hit(at = this.now, { chord = SONG[0][2], loud = 1 } = {}) { const o = this.osc('sine', 120, at, at + 1.6, this.env(at, .85 * loud, 1.1, this.all, .001)); o.frequency.exponentialRampToValueAtTime(36, at + .5); this.hiss(at, 1.5, 'highpass', 3600, .4, .22 * loud, this.all, .001); this.hiss(at, .16, 'bandpass', 1500, .6, .55 * loud, this.all, .001); const f = this.c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 1.5; f.frequency.setValueAtTime(5200, at); f.frequency.setTargetAtTime(500, at, .28); const v = this.env(at, .15 * loud, 1.5, this.all, .002); f.connect(v); v.connect(this.room); for (const n of [38, 50, ...chord]) for (const u of [-9, 8]) this.osc('sawtooth', hz(n), at, at + 1.9, f, u); }
  /** Winds up for `beats`, landing on the beat after. */
  rise(at, beats = 8) { const dur = beats * BEAT, s = this.c.createBufferSource(), f = this.c.createBiquadFilter(), v = this.c.createGain(); s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(380, at); f.frequency.exponentialRampToValueAtTime(7600, at + dur); v.gain.setValueAtTime(.0001, at); v.gain.exponentialRampToValueAtTime(.20, at + dur - .02); v.gain.linearRampToValueAtTime(0, at + dur); s.connect(f).connect(v).connect(this.all); s.start(at); s.stop(at + dur + .02); for (let b = 0; b < beats * 4; b++) { const k = b / (beats * 4); if (k < .5 ? b % 4 : k < .75 ? b % 2 : 0) continue; this.hiss(at + b * STEP, .08, 'bandpass', 1700 + 900 * k, .7, .05 + .38 * k * k, this.all, .001); } }
  scratch(at = this.now) { const s = this.c.createBufferSource(), f = this.c.createBiquadFilter(), v = this.c.createGain(); s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = 3.2; f.frequency.setValueAtTime(3400, at); f.frequency.exponentialRampToValueAtTime(900, at + .07); f.frequency.exponentialRampToValueAtTime(4200, at + .13); f.frequency.exponentialRampToValueAtTime(300, at + .24); v.gain.setValueAtTime(0, at); v.gain.linearRampToValueAtTime(.7, at + .012); v.gain.setValueAtTime(.7, at + .13); v.gain.linearRampToValueAtTime(0, at + .25); s.connect(f).connect(v).connect(this.out); s.start(at, .3); s.stop(at + .27); }
}
