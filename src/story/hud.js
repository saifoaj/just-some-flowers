const NS = 'http://www.w3.org/2000/svg', el = (n, a = {}) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };

/** A thin ring of light around each flower that fills up the longer she looks at it. */
export class Rings {
  constructor(root, garden, full = 9) {
    this.garden = garden; this.full = full; this.root = root; this.svg = root.appendChild(el('svg'));
    this.items = garden.flowers.map(f => { const g = this.svg.appendChild(el('g')), track = g.appendChild(el('circle', { class: 'track' })), fill = g.appendChild(el('circle', { class: 'fill', pathLength: 1, 'stroke-dasharray': '0 1' })), text = g.appendChild(el('text')); return { f, g, track, fill, text, shown: '' }; });
  }
  update(attention) {
    const lead = attention.leader(), W = innerWidth, H = innerHeight;
    for (const i of this.items) {
      const p = this.garden.onScreen(i.f), x = (p.x * .5 + .5) * W, y = (p.y * .5 + .5) * H, r = p.r * H * .5, s = attention.seconds(i.f.name);
      for (const c of [i.track, i.fill]) { c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', r); } i.fill.setAttribute('transform', `rotate(-90 ${x} ${y})`); i.fill.setAttribute('stroke-dasharray', `${Math.min(1, s / this.full)} 1`);
      i.g.setAttribute('class', `on ${attention.current === i.f ? 'now' : ''} ${lead === i.f ? 'lead' : ''}`); i.fill.style.visibility = s > .02 ? 'visible' : 'hidden';
      // the patch off to the side is counted, but never named
      const words = s > .05 ? `${i.f.name === "baby's breath" ? '' : i.f.name + ' '}${s.toFixed(1)}s` : ''; if (words !== i.shown) i.text.textContent = i.shown = words;
      i.text.setAttribute('x', Math.max(40, x)); i.text.setAttribute('y', Math.min(H - 14, y + r + 26));
    }
  }
  hide() { this.root.style.opacity = 0; }
}
