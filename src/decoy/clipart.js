const pop = (x) => x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.6 * Math.pow(x - 1, 3) + 1.6 * Math.pow(x - 1, 2);
const LINE = 'sorry, this is the best i could do';

/** The bait. Proudly awful clip art on a white page. */
export function drawDecoy(g, W, H, t) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); const u = H / 860; g.lineJoin = g.lineCap = 'round'; const ol = (w = 5) => { g.lineWidth = w * u; g.strokeStyle = '#000'; g.stroke(); };
  const gr = pop(t / .6); g.beginPath(); g.moveTo(0, H); for (let i = 0; i <= 40; i++) g.lineTo(W * i / 40, H - gr * (120 + (i % 2) * 26) * u); g.lineTo(W, H); g.fillStyle = '#39d02c'; g.fill(); ol();
  const s = pop((t - .5) / .6); if (s > 0) { const x = W - 150 * u, y = 140 * u; g.save(); g.translate(x, y); g.scale(s, s); g.rotate(Math.sin(t * 2) * .12); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; g.beginPath(); g.moveTo(Math.cos(a) * 84 * u, Math.sin(a) * 84 * u); g.lineTo(Math.cos(a) * 118 * u, Math.sin(a) * 118 * u); g.strokeStyle = '#ffb400'; g.lineWidth = 10 * u; g.stroke(); } g.beginPath(); g.arc(0, 0, 70 * u, 0, 6.283); g.fillStyle = '#ffe600'; g.fill(); ol(); g.fillStyle = '#000'; for (const e of [-24, 24]) { g.beginPath(); g.ellipse(e * u, -14 * u, 7 * u, 12 * u, 0, 0, 6.283); g.fill(); } g.beginPath(); g.arc(0, 6 * u, 34 * u, .25, 2.9); ol(5); g.restore(); }
  const col = ['#ff2d2d', '#ff7ad9', '#7a4dff', '#ff9a1f', '#29a3ff'];
  for (let i = 0; i < 5; i++) { const k = pop((t - 1 - i * .42) / .7); if (k <= 0) continue; const x = W * (.14 + i * .165), h = (250 + (i % 2) * 70) * u * k, y = H - 90 * u, sw = Math.sin(t * 3 + i) * 9 * u; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + sw, y - h * .5, x + sw, y - h); g.lineWidth = 17 * u; g.strokeStyle = '#000'; g.stroke(); g.lineWidth = 9 * u; g.strokeStyle = '#1fae2a'; g.stroke();
    g.beginPath(); g.ellipse(x + 34 * u * k, y - h * .4, 36 * u * k, 14 * u * k, -.5, 0, 6.283); g.fillStyle = '#1fae2a'; g.fill(); ol();
    g.save(); g.translate(x + sw, y - h); g.scale(k, k); g.rotate(Math.sin(t * 3 + i) * .16); for (let p = 0; p < 6; p++) { g.save(); g.rotate(p * 1.0472); g.beginPath(); g.ellipse(0, -46 * u, 27 * u, 36 * u, 0, 0, 6.283); g.fillStyle = col[i]; g.fill(); ol(); g.restore(); } g.beginPath(); g.arc(0, 0, 27 * u, 0, 6.283); g.fillStyle = '#ffe600'; g.fill(); ol(); g.fillStyle = '#000'; for (const e of [-9, 9]) { g.beginPath(); g.arc(e * u, -5 * u, 3.6 * u, 0, 6.283); g.fill(); } g.beginPath(); g.arc(0, 2 * u, 11 * u, .3, 2.84); ol(3); g.restore(); }
  const n = Math.floor(Math.max(0, t - 4.4) * 15); if (n > 0) { g.font = `700 ${Math.min(54 * u, W / 23)}px "Comic Sans MS","Comic Sans",cursive`; g.textAlign = 'left'; g.textBaseline = 'middle'; const w = g.measureText(LINE).width; g.fillStyle = '#111'; g.fillText(LINE.slice(0, n), (W - w) / 2, H * .27); }
}
/** seconds until the apology has finished typing */
export const DECOY_TYPED = 4.4 + LINE.length / 15;

