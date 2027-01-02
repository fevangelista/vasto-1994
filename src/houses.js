// Turns footprints into the houses of a 1990s Abruzzo lane, and the grancia of San Sisto into itself.
import { ShapeUtils, Vector2 } from 'three';
import { Solid, K } from './solid.js';
import { rng } from './noise.js';

const WALLS = ['#eadfc6', '#e6cfa0', '#efe8da', '#e3bf96', '#dcb98a', '#f0e6cc', '#e8c9b0', '#d9c7a2', '#f2efe6'], ROOF = '#b5653c', TRIM = '#e9e4d6', SHUT = ['#2f5138', '#5a3a22', '#3d4a2c', '#6b4a2e', '#30463f'];

// The footprint seen square-on: its own axes and the biggest rectangles that fill it.
export function plan(P) {
  let best = 0, th = 0; const n = P.length, votes = []; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = Math.atan2(b[1] - a[1], b[0] - a[0]) % (Math.PI / 2); if (t < 0) t += Math.PI / 2; votes.push([t, L]); }
  for (const [t] of votes) { let s = 0; for (const [q, L] of votes) { let d = Math.abs(q - t); d = Math.min(d, Math.PI / 2 - d); s += L * Math.exp(-d * d * 300); } if (s > best) { best = s; th = t; } }
  const c = Math.cos(th), s = Math.sin(th), Q = P.map(([x, z]) => [x * c + z * s, -x * s + z * c]), uniq = (k) => { const v = Q.map((q) => q[k]).sort((a, b) => a - b), o = [v[0]]; for (const x of v) if (x - o[o.length - 1] > 0.6) o.push(x); return o; };
  const U = uniq(0), W = uniq(1), inside = (x, y) => { let r = false; for (let i = 0, j = n - 1; i < n; j = i++) if (Q[i][1] > y !== Q[j][1] > y && x < ((Q[j][0] - Q[i][0]) * (y - Q[i][1])) / (Q[j][1] - Q[i][1]) + Q[i][0]) r = !r; return r; };
  const full = (a, b, e, f) => { for (let i = a; i < b; i++) for (let j = e; j < f; j++) if (!inside((U[i] + U[i + 1]) / 2, (W[j] + W[j + 1]) / 2)) return false; return true; }, R = [];
  if (U.length < 12 && W.length < 12) for (let a = 0; a < U.length - 1; a++) for (let b = a + 1; b < U.length; b++) for (let e = 0; e < W.length - 1; e++) for (let f = e + 1; f < W.length; f++) if (full(a, b, e, f)) R.push([a, b, e, f]);
  const rects = R.filter((r) => !R.some((q) => q !== r && q[0] <= r[0] && q[1] >= r[1] && q[2] <= r[2] && q[3] >= r[3])).map(([a, b, e, f]) => [U[a], W[e], U[b], W[f]]).filter((r) => Math.min(r[2] - r[0], r[3] - r[1]) > 1.6);
  let odd = !rects.length; if (odd) rects.push([Math.min(...Q.map((q) => q[0])), Math.min(...Q.map((q) => q[1])), Math.max(...Q.map((q) => q[0])), Math.max(...Q.map((q) => q[1]))]);
  if (odd) { const [r] = rects, a = Math.abs(P.reduce((q, p, i) => q + p[0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * p[1], 0)) / 2; odd = a < 0.86 * (r[2] - r[0]) * (r[3] - r[1]); } // curved or crooked: no rectangle fits it
  let A = 0; for (let i = 0; i < n; i++) A += Q[i][0] * Q[(i + 1) % n][1] - Q[(i + 1) % n][0] * Q[i][1]; if (A > 0) Q.reverse(); // so that each wall faces out on its right
  return { th, Q, rects, inside, odd };
}
const yawOf = (th) => -th;

function hip(s, r, y, over, slope, color, gable = false) {
  const x0 = r[0] - over, z0 = r[1] - over, x1 = r[2] + over, z1 = r[3] + over, w = x1 - x0, d = z1 - z0, h = (Math.min(w, d) / 2) * slope, t = y - 0.02, len = Math.hypot(Math.min(w, d) / 2, h); let a, b;
  if (w >= d) { const e = gable ? 0 : d / 2; a = [x0 + e, t + h, (z0 + z1) / 2]; b = [x1 - e, t + h, (z0 + z1) / 2]; } else { const e = gable ? 0 : w / 2; a = [(x0 + x1) / 2, t + h, z0 + e]; b = [(x0 + x1) / 2, t + h, z1 - e]; }
  const A = [x0, t, z0], B = [x1, t, z0], C = [x1, t, z1], D = [x0, t, z1], q = (p1, p2, p3, p4, axis) => { const u = (p) => (axis ? p[2] : p[0]); s.quad(p1, p2, p3, p4, color, K.tile, [u(p1), 0, u(p2), 0, u(p3), len, u(p4), len]); };
  if (w >= d) { q(D, C, b, a, 0); q(B, A, a, b, 0); if (!gable) { s.tri(A, D, a, color, K.tile, [z0, 0, z1, 0, (z0 + z1) / 2, len]); s.tri(C, B, b, color, K.tile, [z1, 0, z0, 0, (z0 + z1) / 2, len]); } } else { q(A, D, b, a, 1); q(C, B, a, b, 1); if (!gable) { s.tri(B, A, a, color, K.tile, [x1, 0, x0, 0, (x0 + x1) / 2, len]); s.tri(D, C, b, color, K.tile, [x0, 0, x1, 0, (x0 + x1) / 2, len]); } }
  s.box(x0, t - 0.16, z0, x1, t - 0.01, z1, TRIM, K.plaster); if (Math.hypot(b[0] - a[0], b[2] - a[2]) > 0.3) s.rod([a[0], a[1] + 0.02, a[2]], [b[0], b[1] + 0.02, b[2]], 0.1, '#a85a36', K.stone, 6);
  return { top: t + h, a, b };
}

// One opening on a wall whose frame is x along the wall, y up, z out.
export function opening(s, x, y, w, h, o) {
  const f = 0.07, z = 0.03; s.box(x - w / 2 - f, y - (o.door ? 0 : f), -0.02, x + w / 2 + f, y + h + f, z, o.frame || TRIM, K.stone);
  if (o.garage) { s.quad([x - w / 2, y, z + 0.01], [x + w / 2, y, z + 0.01], [x + w / 2, y + h, z + 0.01], [x - w / 2, y + h, z + 0.01], o.shut, K.slats); return; }
  if (o.wood) { s.quad([x - w / 2, y, z + 0.01], [x + w / 2, y, z + 0.01], [x + w / 2, y + h, z + 0.01], [x - w / 2, y + h, z + 0.01], o.wood, K.wood); s.sphere(x + w * 0.32, y + 1.02, z + 0.05, 0.035, '#c9a24a', K.paint, 6); return; }
  const drop = o.roll ? o.roll * h : 0; s.quad([x - w / 2, y, z + 0.01], [x + w / 2, y, z + 0.01], [x + w / 2, y + h - drop, z + 0.01], [x - w / 2, y + h - drop, z + 0.01], '#3a4448', K.glass, null, o.lit ? 1 : 0);
  if (drop) s.box(x - w / 2, y + h - drop, z, x + w / 2, y + h, z + 0.035, o.shut, K.slats);
  if (!o.slit) s.box(x - 0.025, y, z + 0.01, x + 0.025, y + h - drop, z + 0.04, o.sash || '#6b4a2e', K.paint); for (const q of [y + 0.02, y + h - drop - 0.03]) s.box(x - w / 2, q - 0.02, z + 0.01, x + w / 2, q + 0.03, z + 0.035, o.sash || '#6b4a2e', K.paint);
  if (!o.door) s.box(x - w / 2 - 0.14, y - 0.1, 0, x + w / 2 + 0.14, y - 0.03, 0.17, '#efebe0', K.stone);
  if (o.pers) for (const q of [-1, 1]) { s.push(x + q * (w / 2 + 0.03), 0, z + 0.02, q * -(o.ajar ?? 0.12)); s.box(q > 0 ? 0 : -w / 2, y - 0.02, 0, q > 0 ? w / 2 : 0, y + h + 0.02, 0.04, o.shut, K.slats); s.pop(); }
}
export function railing(s, a, b, y, h = 0.95, color = '#2c2f2c') { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(L / 0.13)); s.rod([a[0], y + h, a[1]], [b[0], y + h, b[1]], 0.022, color); s.rod([a[0], y + 0.1, a[1]], [b[0], y + 0.1, b[1]], 0.012, color, K.paint, 4); for (let i = 0; i <= n; i++) { const f = i / n, x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f; s.rod([x, y + 0.02, z], [x, y + h, z], i % 8 ? 0.007 : 0.014, color, K.paint, 4); } }
function antenna(s, x, y, z) { s.rod([x, y - 0.4, z], [x, y + 2.2, z], 0.018, '#8d9092'); for (const [q, n, L] of [[1.95, 9, 0.5], [1.45, 6, 0.36]]) { s.rod([x - 0.8, y + q, z], [x + 0.7, y + q, z], 0.01, '#a4a8aa', K.paint, 4); for (let i = 0; i < n; i++) { const X = x - 0.75 + (i / (n - 1)) * 1.4; s.rod([X, y + q, z - L * (1 - i * 0.05)], [X, y + q, z + L * (1 - i * 0.05)], 0.006, '#a4a8aa', K.paint, 3); } } }
function chimney(s, x, y, z, wall) { s.box(x - 0.28, y - 1.2, z - 0.28, x + 0.28, y + 0.75, z + 0.28, wall, K.plaster); s.box(x - 0.38, y + 0.75, z - 0.38, x + 0.38, y + 0.83, z + 0.38, TRIM, K.stone); for (const q of [-1, 1]) s.box(x - 0.28, y + 0.83, z + q * 0.2 - 0.06, x + 0.28, y + 1.02, z + q * 0.2 + 0.06, '#b5653c', K.brick); s.push(x, y + 1.02, z); hip(s, [-0.3, -0.3, 0.3, 0.3], 0.05, 0.08, 0.5, ROOF); s.pop(); }

export function house(s, b, land, opt = {}) {
  const r = rng(b.id), { th, Q, rects, odd } = plan(b.p), near = opt.near, hs = b.p.map(([x, z]) => land.height(x, z)), y0 = opt.y ?? hs.reduce((a, v) => a + v, 0) / hs.length + 0.15, big = b.a > 420, works = b.a > 900 && !b.court;
  const fl = b.l || (works ? 2 : big ? (b.z > -60 ? 5 : 3) : b.a < 75 ? 1 : r() < 0.25 ? 1 : 2), fh = works ? 3.6 : 3.05, H = fl * fh + 0.25, wall = opt.wall || WALLS[(r() * WALLS.length) | 0], shut = opt.shut || SHUT[(r() * SHUT.length) | 0], pers = opt.pers ?? r() < 0.55, flat = opt.flat ?? (works || (big && !b.court && r() < 0.5));
  const c = Math.cos(th), sn = Math.sin(th); s.push(0, y0, 0, yawOf(th));
  const N = Q.length, far = !near; let longest = 0, li = 0; for (let i = 0; i < N; i++) { const L = Math.hypot(Q[(i + 1) % N][0] - Q[i][0], Q[(i + 1) % N][1] - Q[i][1]); if (L > longest) { longest = L; li = i; } }
  for (let i = 0; i < N; i++) {
    const a = Q[i], e = Q[(i + 1) % N], L = Math.hypot(e[0] - a[0], e[1] - a[1]); if (L < 0.05) continue; const yaw = Math.atan2(-(e[1] - a[1]), e[0] - a[0]); s.push(a[0], 0, a[1], yaw);
    if (far) s.quad([0, -2.5, 0], [L, -2.5, 0], [L, H, 0], [0, H, 0], wall, K.facade, [0, -2.5, L, -2.5, L, H, 0, H]);
    else {
      s.quad([0, 0, 0], [L, 0, 0], [L, H, 0], [0, H, 0], wall, K.plaster, [0, 0, L, 0, L, H, 0, H]); s.quad([0, -2.5, 0.04], [L, -2.5, 0.04], [L, 0.45, 0.04], [0, 0.45, 0.04], '#b7a68c', K.stone); s.quad([0, 0.45, 0.04], [L, 0.45, 0.04], [L, 0.45, 0], [0, 0.45, 0], '#b7a68c', K.stone);
      if (fl > 1) s.box(0, fh - 0.1, 0, L, fh + 0.06, 0.05, TRIM, K.stone);
      const n = Math.floor((L - 0.6) / (works ? 4 : 3)), door = opt.door ? opt.door(i) : i === li;
      for (let f = 0; f < fl; f++) {
        const balc = f > 0 && L > 5.5 && (opt.balcony ? opt.balcony(i, f) : i === li || (big && i % 2 === 0));
        for (let k = 0; k < n; k++) {
          const x = (L / n) * (k + 0.5), base = f * fh, o = { shut, pers, ajar: r() < 0.2 ? 0.7 : 0.1, roll: pers ? 0 : [0.15, 0.5, 0.75, 0][(r() * 4) | 0], lit: r() < 0.5 };
          if (f === 0 && door && k === (n >> 1)) opening(s, x, base + 0.02, 1.05, 2.25, { ...o, door: true, wood: '#5f3b20' });
          else if (f === 0 && opt.garage ? opt.garage?.(i, k) : f === 0 && !big && i === (li + 2) % N && k === 0 && L > 5) opening(s, x, base + 0.02, 2.3, 2.2, { ...o, garage: true, door: true, shut: '#6d5a42' });
          else if (balc && Math.abs(k - (n - 1) / 2) <= 1) opening(s, x, base + 0.08, 1.1, 2.25, { ...o, door: true });
          else opening(s, x, base + (f ? 0.95 : 1), r() < 0.12 ? 0.65 : 1, 1.35, o);
        }
        if (balc) { const w = Math.min(L * 0.78, n > 2 ? (L / n) * 2.9 : L * 0.8), x0 = L / 2 - w / 2, x1 = L / 2 + w / 2, y = f * fh; s.box(x0, y - 0.12, 0, x1, y + 0.04, 1.25, '#ddd6c6', K.stone); railing(s, [x0 + 0.04, 1.2], [x1 - 0.04, 1.2], y); railing(s, [x0 + 0.04, 0.05], [x0 + 0.04, 1.2], y); railing(s, [x1 - 0.04, 0.05], [x1 - 0.04, 1.2], y); opt.pots?.(s, x0, x1, y); }
      }
    }
    s.pop();
  }
  let top = H, peak = null; const roof = opt.roof || ROOF;
  if (odd) { // the roof follows the walls, a low tiled cap
    const y = H + 0.12, c2 = b.c === 3 && b.p[0][1] > 1690 ? roof : flat ? '#cfc9bb' : roof, k = c2 === roof ? K.tile : K.plaster; for (const f of ShapeUtils.triangulateShape(Q.map((q) => new Vector2(q[0], q[1])), [])) { let [p, q, e] = f.map((i) => [Q[i][0], y, Q[i][1]]); if ((q[2] - p[2]) * (e[0] - p[0]) - (q[0] - p[0]) * (e[2] - p[2]) < 0) [q, e] = [e, q]; s.tri(p, q, e, c2, k, [p[0], p[2], q[0], q[2], e[0], e[2]]); }
    for (let i = 0; i < N; i++) { const a = Q[i], e = Q[(i + 1) % N], L = Math.hypot(e[0] - a[0], e[1] - a[1]); if (L < 0.3) continue; s.push(a[0], 0, a[1], Math.atan2(-(e[1] - a[1]), e[0] - a[0])); s.box(-0.05, H - 0.08, -0.1, L + 0.05, H + 0.16, 0.35, TRIM, K.plaster); s.pop(); }
  } else if (flat) for (const q of rects) { s.box(q[0] - 0.25, H, q[1] - 0.25, q[2] + 0.25, H + 0.35, q[3] + 0.25, works ? '#cfc9bb' : TRIM, K.plaster); }
  else for (const q of rects) { const g = hip(s, q, H + 0.16, 0.65, 0.36, roof); if (g.top > top) { top = g.top; peak = g; } }
  if (near && peak) { const m = peak.a; chimney(s, m[0] + (peak.b[0] - m[0]) * 0.25 + 0.5, top - 0.15, m[2] + (peak.b[2] - m[2]) * 0.25 + 0.4, wall); antenna(s, peak.b[0], top, peak.b[2]); }
  s.pop(); return { th, y: y0, H, Q, c, sn, rects };
}

// The old villa among the olives, straight across the lane from No. 2: cream walls with brick-and-stone corners, a cornice of
// roof tiles with a low attic above it, an old hipped roof and its little roofed chimneys. Its two far sides are guesses.
export const VILLA = 415301738;
export function villa(s, b, land) {
  const [A, , C, D] = b.p, L = Math.hypot(A[0] - D[0], A[1] - D[1]), B = Math.hypot(D[0] - C[0], D[1] - C[1]), y = Math.max(...b.p.map((p) => land.height(...p))) + 0.1; // D to A is the south front, A runs north along the lane side
  const cream = '#eadcb4', pale = '#f1e8cd', stone = '#cbb58c', brick = '#b98a62', green = '#8fa392', tiles = '#b58c68', co = 6.95, eave = 8.35;
  s.push(D[0], y, D[1], Math.atan2(-(A[1] - D[1]), A[0] - D[0])); s.box(0, -2.5, -B, L, eave, 0, cream, K.plaster);
  const face = (x, z, yaw, len, f) => { s.push(x, 0, z, yaw);
    s.box(-0.04, -2.5, -0.1, len + 0.04, 0.7, 0.05, stone, K.stone); s.box(-0.03, 3.5, -0.1, len + 0.03, 3.68, 0.07, pale, K.stone);
    for (let i = 0; i * 0.34 < co - 1.05; i++) { const w = i % 2 ? 0.5 : 0.78, y0 = 0.7 + i * 0.34, c = i % 3 ? stone : brick; for (const q of [0, 1]) s.box(q ? len - w : -0.05, y0 + 0.02, -0.1, q ? len + 0.05 : w, y0 + 0.32, 0.05, c, i % 3 ? K.stone : K.brick); } // the corners
    s.box(-0.1, co - 0.42, -0.1, len + 0.1, co - 0.2, 0.1, pale, K.plaster); s.box(-0.24, co - 0.2, -0.1, len + 0.24, co - 0.08, 0.24, pale, K.plaster);
    for (let q = -0.3; q < len + 0.3; q += 0.24) s.rod([q, co + 0.11, -0.02], [q, co - 0.01, 0.42], 0.085, (q * 50) & 1 ? '#a8744f' : '#c08a62', K.stone, 5); // the tile cornice
    for (const q of [0.85, len - 0.85]) s.box(q - 0.03, co + 0.12, -0.02, q + 0.03, eave - 0.1, 0.03, stone, K.stone); s.box(-0.08, eave - 0.16, -0.05, len + 0.08, eave, 0.12, pale, K.plaster); f(len); s.pop(); };
  const win = (x, y0, h = 1.75, ajar = 0.05, pers = true) => { opening(s, x, y0, 1, h, { shut: green, pers, ajar, frame: pale }); s.box(x - 0.85, y0 + h + 0.42, 0, x + 0.85, y0 + h + 0.54, 0.24, pale, K.stone); s.box(x - 0.72, y0 + h + 0.3, 0, x + 0.72, y0 + h + 0.42, 0.12, stone, K.stone); }; // each under its own little shelf
  const shutUp = (x) => { win(x, 4.15, 1.75, 0, false); s.box(x - 0.5, 4.15, 0, x - 0.01, 5.9, 0.09, green, K.slats); s.box(x + 0.01, 4.15, 0, x + 0.5, 5.9, 0.09, green, K.slats); };
  const dark = (x, y0, w = 1.15, h = 1.5) => opening(s, x, y0, w, h, { frame: pale, sash: '#5c4a38', lit: true });
  face(0, 0, 0, L, (l) => { shutUp(l * 0.3); shutUp(l * 0.7); win(l * 0.3, 1.1, 1.75, 0.5); win(l * 0.7, 1.1); });
  face(L, 0, Math.PI / 2, B, (l) => {
    for (const f of [0.34, 0.6, 0.85]) dark(l * f, 4.2); s.box(l * 0.2, 3.5, 0, l * 0.95, 3.68, 1.25, pale, K.stone); railing(s, [l * 0.2, 1.2], [l * 0.95, 1.2], 3.68, 1, '#c9c8c0'); for (const f of [0.2, 0.95]) railing(s, [l * f, 0.05], [l * f, 1.2], 3.68, 1, '#c9c8c0');
    win(l * 0.2, 1.1); opening(s, l * 0.48, 0.05, 1.2, 2.5, { door: true, wood: '#5b4430', frame: stone }); win(l * 0.78, 1.1);
  });
  face(L, -B, Math.PI, L, (l) => { for (const f of [0.3, 0.7]) { win(l * f, 4.15); win(l * f, 1.1); } }); face(0, -B, -Math.PI / 2, B, (l) => { for (const f of [0.2, 0.5, 0.8]) { win(l * f, 4.15); win(l * f, 1.1); } });
  hip(s, [0, -B, L, 0], eave + 0.14, 0.42, 0.42, tiles); for (const q of [[-0.42, 0.42, L + 0.42, 0.42], [L + 0.42, 0.42, L + 0.42, -B - 0.42]]) { const n = Math.round(Math.hypot(q[2] - q[0], q[3] - q[1]) / 0.24); for (let i = 0; i <= n; i++) s.sphere(q[0] + ((q[2] - q[0]) * i) / n, eave + 0.16, q[1] + ((q[3] - q[1]) * i) / n, 0.09, i % 3 ? '#a8744f' : '#c49a74', K.stone, 5); } // the tile ends along the eaves
  const stack = (x, z, h) => { const t = eave + 0.3, w = 0.36; s.box(x - w, t - 0.5, z - w, x + w, t + h, z + w, cream, K.plaster); for (const a of [-1, 1]) for (const c of [-1, 1]) s.box(x + a * 0.27 - 0.08, t + h, z + c * 0.27 - 0.08, x + a * 0.27 + 0.08, t + h + 0.34, z + c * 0.27 + 0.08, brick, K.brick); s.box(x - 0.2, t + h, z - 0.2, x + 0.2, t + h + 0.3, z + 0.2, '#3a2f28', K.plain); hip(s, [x - w, z - w, x + w, z + w], t + h + 0.42, 0.22, 0.45, '#8d6a50'); };
  stack(1.1, -1.5, 1.5); stack(3.6, -1.2, 1.7); stack(L - 1, -B * 0.62, 1.5); antenna(s, L - 1, eave + 2.4, -B * 0.62 - 0.5); s.pop();
}

// The casa abbandonata, once the grancia of San Sisto: a square brick tower. Its front is the 2004 photographs, straightened.
export function grancia(s, b, land) {
  const cx = b.p.reduce((a, p) => a + p[0], 0) / 4, cz = b.p.reduce((a, p) => a + p[1], 0) / 4, y = land.height(cx, cz) - 0.1, w = 4.4, h1 = 5.2, h2 = 9.5, h3 = 11.75, ap = 13.45, pk = '#cdae72'; s.push(cx, y, cz, 0);
  const wall = (yaw, front, gable) => {
    s.push(yaw === 0 ? -w : yaw === Math.PI ? w : yaw > 0 ? w : -w, 0, yaw === 0 ? w : yaw === Math.PI ? -w : yaw > 0 ? w : -w, yaw); const L = 2 * w, k = front ? K.front : K.old, k2 = front ? K.front : K.brick;
    s.quad([0, -2, 0], [L, -2, 0], [L, 0, 0], [0, 0, 0], pk, K.brick); s.quad([0, 0, 0], [L, 0, 0], [L, h2, 0], [0, h2, 0], pk, k, null, 1); s.quad([0, h2, -0.12], [L, h2, -0.12], [L, h3, -0.12], [0, h3, -0.12], pk, k2, [0, h2, L, h2, L, h3, 0, h3]); if (gable) s.tri([0, h3, -0.12], [L, h3, -0.12], [L / 2 - 0.06, ap, -0.12], pk, k2, [0, h3, L, h3, L / 2 - 0.06, ap]);
    s.box(-0.07, h1 - 0.08, -0.1, L + 0.07, h1 + 0.06, 0.07, '#a98a60', K.brick); s.box(-0.14, h2 - 0.16, -0.12, L + 0.14, h2 - 0.04, 0.14, '#9a7650', K.brick); s.box(-0.26, h2 - 0.04, -0.12, L + 0.26, h2 + 0.05, 0.27, '#8f7048', K.tile);
    const hole = (x, Y, W, H, z = 0.012) => { s.box(x - W / 2 - 0.12, Y + H, z - 0.05, x + W / 2 + 0.12, Y + H + 0.14, z + 0.03, '#5b4a38', K.wood); s.quad([x - W / 2, Y, z], [x + W / 2, Y, z], [x + W / 2, Y + H, z], [x - W / 2, Y + H, z], '#14110d', K.plain); };
    if (!front) { hole(yaw < 0 ? 1.4 : 6.6, h1 + 0.75, 0.85, 1.75); hole(yaw < 0 ? 1.6 : 6.4, h2 + 0.35, 0.8, 1.35, -0.1); if (yaw < 0) s.quad([2.2, 0.1, 0.012], [3.1, 0.1, 0.012], [3.1, 2.1, 0.012], [2.2, 2.1, 0.012], '#8d8d88', K.wood); for (const [X, Y] of [[3, 8.6], [5.6, 8.6]]) s.box(X - 0.14, Y, -0.02, X + 0.14, Y + 0.28, 0.014, '#2a2118', K.plain); }
    s.pop();
  };
  wall(0, true, true); wall(Math.PI, false, true); wall(Math.PI / 2, false); wall(-Math.PI / 2, false);
  const o = 0.2, yb = h3 - 0.05, e = Math.hypot(w + o, ap - h3); for (const q of [-1, 1]) s.quad([q * (w + o), yb, w - 0.05], [q * (w + o), yb, -w + 0.05], [0, ap + 0.02, -w + 0.05], [0, ap + 0.02, w - 0.05], '#8f7048', K.tile, [0, 0, 2 * w, 0, 2 * w, e, 0, e]);
  s.box(-w + 0.45, h3 - 0.1, w - 0.75, -w + 1.35, h3 + 1.15, w - 0.13, '#b89c6c', K.brick); s.pop(); return { x: cx, z: cz, y };
}
// What was left of a stone farmhouse across the track: one gable end and the wall beside it, with a slit window.
export function ruin(s, x, y, z, yaw) {
  s.push(x, y, z, yaw); const st = '#c2a064', slab = (a, d, tops) => { const n = tops.length - 1, L = Math.hypot(d[0] - a[0], d[1] - a[1]), c = Math.atan2(-(d[1] - a[1]), d[0] - a[0]); s.push(a[0], 0, a[1], c); for (let i = 0; i < n; i++) { const p = (L * i) / n, q = (L * (i + 1)) / n, t = tops[i], v = tops[i + 1]; for (const f of [0.28, -0.28]) s.quad(f > 0 ? [p, -1, f] : [q, -1, f], f > 0 ? [q, -1, f] : [p, -1, f], f > 0 ? [q, v, f] : [p, t, f], f > 0 ? [p, t, f] : [q, v, f], st, K.rubble, f > 0 ? [p, -1, q, -1, q, v, p, t] : [q, -1, p, -1, p, t, q, v]); s.quad([p, t, 0.28], [q, v, 0.28], [q, v, -0.28], [p, t, -0.28], st, K.rubble); } for (const [p, t] of [[0, tops[0]], [L, tops[n]]]) s.quad([p, -1, 0.28], [p, -1, -0.28], [p, t, -0.28], [p, t, 0.28], st, K.rubble); s.pop(); };
  slab([-6.5, 0.6], [1.2, -1.2], [1.9, 2.2, 2.9, 3.4, 4, 4.5, 4.75, 4.3, 3.9]); slab([1.2, -1.2], [5.4, 0.8], [3.9, 3.85, 3.95, 4.1, 3.9, 4.15, 3.2]); s.push(3.7, 0, 0.27, -0.444); s.quad([-0.13, 2.2, 0.05], [0.13, 2.2, 0.05], [0.13, 2.95, 0.05], [-0.13, 2.95, 0.05], '#2a2118', K.plain); s.pop(); slab([1.2, -1.2], [2.4, -5.6], [3.9, 3, 2.6, 1.4]); s.pop();
}
