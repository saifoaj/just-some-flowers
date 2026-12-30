/** Lines of text that surface letter by letter and sink away again. */
export class Words {
  constructor(root) { this.root = root; this.live = []; }
  say(text, { at = 'middle', cls = '', speed = .032 } = {}) {
    const p = document.createElement('p'); p.className = `line ${at} ${cls}`; p.setAttribute('aria-label', text.replace('\n', ' ')); let i = 0;
    for (const word of text.replace('\n', ' \n ').split(' ')) { if (word === '\n') { p.append(document.createElement('br')); continue; } const w = document.createElement('span'); w.className = 'w'; w.ariaHidden = 'true'; for (const ch of word) { const s = document.createElement('i'); s.textContent = ch; s.style.transitionDelay = `${i++ * speed}s`; w.append(s); } p.append(w, ' '); i++; }
    this.root.append(p); this.live.push(p); requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add('in'))); setTimeout(() => p.classList.add('in'), 60); return p;
  }
  clear(p) { for (const q of p ? [p] : [...this.live]) { q.querySelectorAll('i').forEach(s => { s.style.transitionDelay = `${Math.random() * .25}s`; }); q.classList.remove('in'); q.classList.add('out'); this.live = this.live.filter(x => x !== q); setTimeout(() => q.remove(), 1500); } }
}
