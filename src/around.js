// What the modern map gets wrong close to No. 2, put right from the 1994 aerial photo and from memory of the yard.
// Points in U are in the yard's own measure (u away from the lane, w south); the rest are world metres.
import { K } from './solid.js';
import { W } from './place.js';
import { block } from './collide.js';

export const FENCE = [[-15.4, 19.6], [8.5, 19.4], [13.4, 16.6]]; // the south side, along the clearing
export const ORTO = [4.5, -20]; // how far the kitchen garden lies from where it was first drawn
const CLEARING = [[-19, 19.9], [8.5, 19.7], [10.5, 21], [6, 25.2], [0, 26.2], [-7.5, 25.6], [-18, 26.2], [-20.5, 24.6]];
// Behind the four villas there was no road yet, only open ground up to their fence. The pale strip in the aerial photo is left out, from memory.
const BEHIND = [[10.7, 14.5], [8.8, 7], [10.8, -4], [11, -14], [16, -16], [25, -7], [50, -19], [50, 2], [26, 15], [14, 25], [10.5, 21]], DRIVE = [[-3.5, -30], [1.5, -25], [5.5, -18.5], [6.8, -15.5]];
const TILLED = [[140, -945], [228, -946], [226, -872], [150, -866]], PATH = [[111, -1017], [70, -1010], [34, -1003], [31, -1020], [26, -1032]];
const FIELDS = [[[34, -51], [66, -61], [80, -41], [97, -1], [63, 8], [46, -20]], [[2, -86], [14, -84], [17, -52], [-2, -43]]]; // open ground, one crop, not a tree
const BED = [[-46, 84], [-75, 97], [-98, 117], [-110, 140], [-115, 165], [-115, 250], [-114, 310], [-122, 360], [-134, 445]]; // the new road, in 1994 still a strip of bare earth
const D = [0.882, -0.471], P = [0.471, 0.882], on = ([x, z], a, b) => [x + D[0] * a + P[0] * b, z + D[1] * a + P[1] * b], rect = (o, a, b) => [o, on(o, a, 0), on(o, a, b), on(o, 0, b)];
const SHED = [[1, 91], 40, 15], ROWS = [...[42, 42, 40, 31].map((l, i) => [on([13.5, 107], 0, i * 2.9), D, l]), ...[0, 1, 2, 3].map((i) => [on([-19, 93], i * 3.1, 0), P, 11]), ...[0, 1, 2, 3].map((i) => [on([2.5, 114], i * 2.8, 0), P, 8.5])];
const NURSERY = [[-22, 88], [0, 86], [37, 68], [57, 88], [24, 122], [3, 126], [-24, 104]];

const within = (Q, x, z) => { let r = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) if (Q[i][1] > z !== Q[j][1] > z && x < ((Q[j][0] - Q[i][0]) * (z - Q[i][1])) / (Q[j][1] - Q[i][1]) + Q[i][0]) r = !r; return r; };
const off = (L, x, z) => { let d = 1e9; for (let i = 0; i < L.length - 1; i++) { const [a, b] = L[i], [c, e] = L[i + 1], t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (e - b)) / ((c - a) ** 2 + (e - b) ** 2))); d = Math.min(d, Math.hypot(x - a - (c - a) * t, z - b - (e - b) * t)); } return d; };
const yard = (l) => l.map((p) => W(...p));
// Ground that was open in 1994, whatever stands there now.
export function open(x, z) { return within(yard([[15, -28], [38, -28], [38, -5], [15, -5]]), x, z) || FIELDS.some((f) => within(f, x, z)) || within(NURSERY, x, z) || within(yard(CLEARING), x, z) || off(BED, x, z) < 8.5; }

export function correct(land) {
  const S = land.scene; S.bld = S.bld.filter((b) => b.id !== 415301761); // a house built later, a bare patch in 1994
  const villa = S.bld.find((b) => b.id === 415300146); if (villa) { villa.p = [[-82, 27.4], [-92.5, 32.6], [-88.5, 40.6], [-83.7, 50.6], [-75.2, 46.5], [-80, 36.5], [-78, 35.5]]; villa.a = 196; }
  S.bld.push({ id: 7001, k: 'shed', p: rect(...SHED), a: 600, c: 1, l: 1 });
  S.north.push([109, -1036], [105, -1055], [101, -1075]); // the track goes on past the casa
  // The ground picture: red is the photo's brightness, green is tarmac, blue is bare or paved.
  const { core: { g, n }, c: [CX, CZ] } = land.places[0], k = n / 1536, trace = (l) => { g.beginPath(); l.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](((x - CX) / 1536 + 0.5) * n, ((z - CZ) / 1536 + 0.5) * n)); };
  const fill = (l, c, op = 'lighten') => { g.globalCompositeOperation = op; g.fillStyle = c; trace(l); g.closePath(); g.fill(); }, line = (l, w, c, op = 'lighten') => { g.globalCompositeOperation = op; g.strokeStyle = c; g.lineWidth = w * k; g.lineCap = g.lineJoin = 'round'; trace(l); g.stroke(); };
  g.save(); fill([[-62, 52], [-51, 52], [-22, 100], [-32, 106], [-60, 100], [-92, 117], [-103, 109], [-90, 92], [-62, 76]], '#f0f', 'multiply'); line(BED, 17, '#f0f', 'multiply'); // no roundabout yet
  line([[-62, 36.9], [-56.3, 47.5], [-33.75, 95], [-28.5, 103]], 7.2, '#0f0'); g.filter = 'blur(1.2px)'; line(BED, 12.5, 'rgb(205,0,225)'); g.filter = 'none';
  line([[-101, 111.5], [-112, 113]], 3.5, 'rgb(190,0,200)');
  for (const f of FIELDS) fill(f, 'rgb(84,0,0)', 'source-over');
  fill(NURSERY, 'rgb(140,0,0)'); fill([[-30, 71], [-8, 61], [1, 76], [-22, 90]], 'rgb(0,0,190)'); fill([[-98, 38], [-84, 24], [-72, 33], [-71, 46], [-84, 56], [-92, 50]], 'rgb(0,0,190)');
  g.filter = 'blur(1px)'; line([[-4, -35], [10, -33.5], [20, -30]], 3, 'rgb(0,0,190)'); fill([[19, -36], [30, -37], [34, -28], [29, -20], [20, -23], [16, -30]], 'rgb(0,0,165)'); g.filter = 'none';
  g.filter = 'blur(1.2px)'; fill(yard(BEHIND), 'rgb(104,0,0)', 'source-over'); fill(TILLED, 'rgb(150,0,190)'); g.filter = 'none'; line(PATH, 1.5, 'rgb(0,0,150)'); fill(yard(CLEARING), 'rgb(0,0,235)'); line(DRIVE, 2.8, 'rgb(0,0,215)'); g.restore(); g.globalCompositeOperation = 'source-over';
}

// The nursery down by the main road: a long low shed and rows of plastic tunnels.
export function nursery(s, land, solids) {
  const h = land.height, [o, L, B] = SHED, q = rect(...SHED), y = Math.max(...q.map((p) => h(...p))) + 0.1, wall = '#cfc5b0', roof = '#a7a59d'; s.push(o[0], y, o[1], Math.atan2(-D[1], D[0]));
  s.box(0, -3, 0, L, 3.5, B, wall, K.plaster); for (const e of [0, L]) s.tri([e, 3.5, 0], [e, 3.5, B], [e, 5, B / 2], wall, K.plaster);
  for (const [z0, z1] of [[-0.5, B / 2], [B + 0.5, B / 2]]) s.quad([-0.5, 3.45, z0], [L + 0.5, 3.45, z0], [L + 0.5, 5.05, z1], [-0.5, 5.05, z1], roof, K.sheet, [0, 0, L + 1, 0, L + 1, 8, 0, 8]);
  for (const z of [-0.03, B + 0.03]) { for (let x = 4; x < L - 2; x += 4) s.quad([x - 1.3, 2, z], [x + 1.3, 2, z], [x + 1.3, 3, z], [x - 1.3, 3, z], '#3a4448', K.glass); } s.quad([-0.03, -0.3, B / 2 - 2], [-0.03, -0.3, B / 2 + 2], [-0.03, 3.1, B / 2 + 2], [-0.03, 3.1, B / 2 - 2], '#4f6b5a', K.slats); s.pop();
  const R = 1.2, N = 8, side = ([dx, dz]) => [-dz, dx];
  for (const [[x, z], d, len] of ROWS) {
    const e = side(d), cut = Math.ceil(len / 4), ring = (i) => { const t = (i / cut) * len, X = x + d[0] * t, Z = z + d[1] * t, g = h(X, Z); return Array.from({ length: N + 1 }, (_, j) => { const a = (j / N) * Math.PI, c = Math.cos(a) * R; return [X + e[0] * c, g - 0.15 + Math.sin(a) * 1.75, Z + e[1] * c]; }); };
    for (let i = 0, a = ring(0); i < cut; i++) { const b = ring(i + 1); for (let j = 0; j < N; j++) s.quad(a[j], b[j], b[j + 1], a[j + 1], i % 2 ? '#e6e9e2' : '#dde2da', K.plaster, [0, 3, 1, 3, 1, 3, 0, 3]); a = b; }
    for (const i of [0, cut]) { const a = ring(i); for (let j = 1; j < N - 1; j++) s.tri(a[0], a[j], a[j + 1], '#c9d0c6', K.plaster, [0, 3, 0, 3, 0, 3]); }
    solids.push(block([[x + e[0] * R, z + e[1] * R], [x + d[0] * len + e[0] * R, z + d[1] * len + e[1] * R], [x + d[0] * len - e[0] * R, z + d[1] * len - e[1] * R], [x - e[0] * R, z - e[1] * R]], h(x + (d[0] * len) / 2, z + (d[1] * len) / 2) + 1.6));
  }
}
