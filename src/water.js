import gsap from 'gsap';

// A row of springs. Touching one sends a ripple along the rest, and boats ride on the result.
// It sleeps once the surface is calm, so nothing on the page moves forever.
const pool = new Set();
gsap.ticker.add(() => pool.forEach((w) => w.tick()));

const MID = 40; // the surface sits in the middle of an 80px tall svg

// How heavy the water feels
const PULL = 0.05; // how fast a ripple travels
const LEVEL = 0.003; // how strongly the surface returns to flat
const THICK = 0.2; // smooths out short, jittery ripples
const DRAG = 0.955; // lower settles sooner
const PUSH = 0.35; // how much of a knock the water takes
const HULL = 0.1; // how quickly a boat follows the water under it

// Moves the surface on by h, measured in sixtieths of a second, so every screen runs at the same speed.
export function step(y, v, h) {
  const n = y.length, drag = DRAG ** h;
  let before = v[0], peak = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), now = v[i];
    v[i] = (now + ((y[a] + y[b] - 2 * y[i]) * PULL + (before + v[b] - 2 * now) * THICK - y[i] * LEVEL) * h) * drag;
    before = now;
  }
  for (let i = 0; i < n; i++) {
    y[i] = Math.max(-30, Math.min(30, y[i] + v[i] * h));
    peak = Math.max(peak, Math.abs(y[i]), Math.abs(v[i]));
  }
  return peak;
}

export class Water {
  constructor(svg, { period = 180, height = 5, floats = [] } = {}) {
    this.svg = svg;
    this.path = svg.querySelector('path');
    this.period = period;
    this.height = height;
    this.floats = floats;
    this.phase = 0;
    this.seen = false;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    new ResizeObserver(() => this.measure()).observe(svg);
    new IntersectionObserver(([e]) => (this.seen = e.isIntersecting)).observe(svg);
    this.measure();
    pool.add(this);
  }
  measure() {
    this.w = this.svg.clientWidth || 1;
    this.n = Math.max(20, Math.round(this.w / 16));
    this.y = new Float32Array(this.n);
    this.v = new Float32Array(this.n);
    this.awake = false;
    for (const f of this.floats) {
      f.from = f.el.offsetLeft / this.w;
      f.to = f.from + f.el.offsetWidth / this.w;
    }
    this.draw();
  }
  // x is 0 to 1 across the surface
  splash(x, force) {
    if (this.calm.matches) return;
    const c = x * (this.n - 1);
    for (let i = 0; i < this.n; i++) this.v[i] += PUSH * force * Math.exp(-((i - c) ** 2) / 30);
    this.awake = true;
  }
  stir(force) {
    if (this.calm.matches) return;
    for (let i = 0; i < this.n; i++) this.v[i] += PUSH * force * Math.sin((i / this.n) * Math.PI * 3 + this.phase * 2);
    this.awake = true;
  }
  tick() {
    if (!this.awake || !this.seen) return;
    const { y, v } = this;
    const time = Math.min(3, gsap.ticker.deltaRatio(60)), steps = Math.ceil(time) || 1, h = time / steps;
    let energy = 0;
    for (let s = 0; s < steps; s++) energy = step(y, v, h);
    this.phase += Math.min(energy, 10) * 0.0015 * time;
    for (const f of this.floats) energy = Math.max(energy, Math.abs(f.y ?? 0), Math.abs(f.tilt ?? 0));
    if (energy < 0.06) {
      y.fill(0);
      v.fill(0);
      this.awake = false;
    }
    this.draw(this.awake ? 1 - (1 - HULL) ** time : 1);
  }
  at(x) {
    const p = Math.max(0, Math.min(1, x)) * (this.n - 1), i = Math.floor(p), f = p - i;
    return this.y[i] * (1 - f) + this.y[Math.min(this.n - 1, i + 1)] * f;
  }
  // follow is how far a boat moves towards the water in this frame, where 1 is all the way
  draw(follow = 1) {
    const { n, w, y } = this, dx = w / (n - 1);
    const h = (i) => MID + y[i] + this.height * Math.sin(((i * dx) / this.period) * Math.PI * 2 + this.phase);
    let d = `M0,81 L0,${h(0).toFixed(1)}`;
    for (let i = 0; i < n - 1; i++) d += ` Q${(i * dx).toFixed(1)},${h(i).toFixed(1)} ${((i + 0.5) * dx).toFixed(1)},${((h(i) + h(i + 1)) / 2).toFixed(1)}`;
    this.path.setAttribute('d', `${d} L${w},${h(n - 1).toFixed(1)} L${w},81 Z`);
    for (const f of this.floats) {
      if (f.to <= f.from) continue; // not laid out yet
      const a = this.at(f.from), m = this.at((f.from + f.to) / 2), b = this.at(f.to);
      const tilt = (Math.atan2(b - a, (f.to - f.from) * w) * 180) / Math.PI;
      f.y = (f.y ?? 0) + ((a + m + b) / 3 - (f.y ?? 0)) * follow;
      f.tilt = (f.tilt ?? 0) + (tilt * 0.8 - (f.tilt ?? 0)) * follow;
      f.el.style.transform = `translateY(${f.y.toFixed(2)}px) rotate(${f.tilt.toFixed(3)}deg)`;
    }
  }
}
