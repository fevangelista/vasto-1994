// What gets in the way: upright shapes seen from above, each with the height of its top, so they can be walked round, stood on or climbed.
import { clamp } from './noise.js';

const CELL = 8, key = (i, j) => i * 100003 + j;
// A shape from above with a top in world height; without one it is too tall to get over.
export const block = (p, top = Infinity) => Object.assign(p, { top });
export const round = (x, z, r, top) => block(Array.from({ length: 8 }, (_, i) => [x + Math.cos(i * 0.7854) * r, z + Math.sin(i * 0.7854) * r]), top);

// Trunks: how thick, and how high up you can stand in the fork. No fork means it can't be climbed.
const TRUNK = { olive: [0.3, 1.25], oak: [0.25, 2.5], pine: [0.32], cypress: [0.42], fig: [0.34, 0.95], fir: [0.21, 2.4], palm: [0.26] };
export const trunk = (t, kind) => { const [r, h] = TRUNK[kind]; return round(t.x, t.z, r * t.s, h ? t.y + h * t.s : Infinity); };

export class Blocks {
  cells = new Map();
  constructor(list = []) { list.forEach((p) => this.add(p)); }
  add(p) {
    const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]), w = { p, top: p.top ?? Infinity, x0: Math.min(...xs) - 1, x1: Math.max(...xs) + 1, z0: Math.min(...zs) - 1, z1: Math.max(...zs) + 1 };
    for (let i = Math.floor(w.x0 / CELL); i <= Math.floor(w.x1 / CELL); i++) for (let j = Math.floor(w.z0 / CELL); j <= Math.floor(w.z1 / CELL); j++) { const k = key(i, j); if (!this.cells.has(k)) this.cells.set(k, []); this.cells.get(k).push(w); }
  }
  remove(p) { for (const [k, l] of this.cells) { const q = l.filter((w) => w.p !== p); if (q.length !== l.length) this.cells.set(k, q); } }
  at(x, z) { return this.cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || []; }
  // Nearest point of a shape's edge, and whether (x, z) is inside it.
  static edge(w, x, z) {
    let inside = false, d = 1e9, bx = 0, bz = 0; const P = w.p;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [c, e] = P[j]; if (b > z !== e > z && x < ((c - a) * (z - b)) / (e - b) + a) inside = !inside; const t = clamp(((x - a) * (c - a) + (z - b) * (e - b)) / ((c - a) ** 2 + (e - b) ** 2 || 1)), q = a + (c - a) * t, s = b + (e - b) * t, D = Math.hypot(x - q, z - s); if (D < d) { d = D; bx = q; bz = s; } }
    return { inside, d, x: bx, z: bz };
  }
  // Pushes a round body out of the first thing it is in, or returns null. Whatever ends below `over` is stepped on, not bumped into.
  hit(x, z, r, over = -Infinity) {
    for (const w of this.at(x, z)) { if (w.top <= over || x < w.x0 || x > w.x1 || z < w.z0 || z > w.z1) continue; const e = Blocks.edge(w, x, z); if (e.inside || e.d < r) { const k = ((e.inside ? -1 : 1) / (e.d || 1e-3)) * (r + 1e-3); return [e.x + (x - e.x) * k, e.z + (z - e.z) * k]; } } return null;
  }
  // The highest top under (x, z) that feet able to reach `upTo` can stand on, or -Infinity.
  top(x, z, upTo, give = 0.1) {
    let y = -Infinity; for (const w of this.at(x, z)) { if (w.top > upTo || w.top <= y || x < w.x0 || x > w.x1 || z < w.z0 || z > w.z1) continue; const e = Blocks.edge(w, x, z); if (e.inside || e.d < give) y = w.top; } return y;
  }
  // Something in front (fx, fz) to climb: where you end up, how high, and the highest thing to get over on the way.
  ledge(x, z, fx, fz, feet, reach) {
    let best = null;
    for (const w of this.at(x, z)) {
      const up = w.top - feet; if (up < 0.3 || up > reach) continue; const e = Blocks.edge(w, x, z); if (e.inside || e.d > 0.95) continue; const dx = (e.x - x) / (e.d || 1), dz = (e.z - z) / (e.d || 1); if (dx * fx + dz * fz < 0.55) continue;
      let X = e.x, Z = e.z, deep = 0; for (let q = 0.06; q < 0.62; q += 0.07) { const u = e.x + dx * q, v = e.z + dz * q, f = Blocks.edge(w, u, v); if (f.inside && f.d >= deep - 1e-3) { deep = f.d; X = u; Z = v; } } if (!deep) continue;
      let peak = w.top; for (let q = 0; q <= 1; q += 0.1) peak = Math.max(peak, this.top(x + (X - x) * q, z + (Z - z) * q, w.top + 1.3, 0.15));
      if (peak - feet > reach + 1 || this.hit(X, Z, Math.min(0.25, deep + 0.15), w.top + 0.42)) continue;
      if (!best || e.d < best.d - 0.05 || (e.d < best.d + 0.05 && w.top > best.top)) best = { d: e.d, x: X, z: Z, top: w.top, peak };
    }
    return best;
  }
}
