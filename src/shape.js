// Ground put right by hand before anything stands on it: the harbour at Punta Penna and the dunes past Lido Fernando.
// Both follow the 1994 aerial photo; the elevation tiles are too coarse for either.
import { noise2, smooth } from './noise.js';

export const within = (Q, x, z) => { let r = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) if (Q[i][1] > z !== Q[j][1] > z && x < ((Q[j][0] - Q[i][0]) * (z - Q[i][1])) / (Q[j][1] - Q[i][1]) + Q[i][0]) r = !r; return r; };
export const nearest = (L, x, z) => { let d = 1e9, at = 0, u = 0; for (let i = 0; i < L.length - 1; i++) { const [a, b] = L[i], [c, e] = L[i + 1], q = Math.hypot(c - a, e - b), t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (e - b)) / (q * q))), D = Math.hypot(x - a - (c - a) * t, z - b - (e - b) * t); if (D < d) { d = D; at = u + q * t; } u += q; } return [d, at, u]; };

// ---- the harbour
export const QUAY = 2.1;
export const WEST = [[557, -5002], [545, -5115], [551, -5193], [568, -5279], [594, -5340], [616, -5409], [648, -5470], [750, -5555], [868, -5643]], EAST = [[1028, -4985], [880, -5266], [828, -5354]];
const SPURE = [[878, -5266], [765, -5200]], SPURW = [[548, -5094], [646, -5127]];
export const YARD = [[729, -4777], [1019, -4941], [1012, -4980], [1044, -5000], [1060, -4970], [1034, -4922], [985, -4820], [985, -4742], [930, -4700], [800, -4686], [740, -4700], [700, -4742], [640, -4870], [600, -4930], [575, -4945], [552, -5004], [590, -5004], [633, -4954]];
export const PIERS = [[WEST, 8], [EAST, 26], [SPURE, 20], [SPURW, 12], [[[566, -5090], [574, -4975]], 14], [[[574, -5045], [626, -5053]], 2.4], [[[578, -5005], [634, -5001]], 2.4], [[[590, -4968], [630, -4974]], 2.4]]; // [line, width]
const WATER = [[551, -5110], [568, -5279], [648, -5470], [868, -5643], [980, -5640], [828, -5354], [880, -5266], [1028, -4985], [1012, -4960], [1019, -4941], [729, -4777], [633, -4954], [610, -4997], [566, -5003]];
export const ROAD = [[607, -4912], [633, -4880], [650, -4803], [672, -4733], [720, -4681], [772, -4664], [800, -4650]];
export const quayAt = (x, z) => (x > 530 && x < 1070 && z < -4680 && z > -5665 && (PIERS.some(([l, w]) => nearest(l, x, z)[0] < w / 2) || within(YARD, x, z)) ? QUAY : null);

// ---- Lido Fernando: a runs from the promenade to the sea, b along the shore to the south-east
const O = [2052, 3806], E = [0.78, -0.626], F = [0.626, 0.78];
export const LIDO = { O, yaw: Math.atan2(0.626, 0.78), W: (a, b) => [O[0] + E[0] * a + F[0] * b, O[1] + E[1] * a + F[1] * b], L: (x, z) => [(x - O[0]) * E[0] + (z - O[1]) * E[1], (x - O[0]) * F[0] + (z - O[1]) * F[1]] };
export const footpath = (a, b) => Math.min(Math.abs(b - 62 - Math.sin(a * 0.07) * 5), Math.abs(b - 96 + Math.sin(a * 0.06) * 6), Math.abs(a - 30 - Math.sin(b * 0.08) * 5));

// ---- the Loggia Amblingh: the ground drops away in front of its arched wall
export const WALL = [[647, 2133], [664, 2130], [679, 2126.5], [695, 2121.5], [705, 2109.5], [710, 2098]];

export function shape(h, N, SIZE) {
  const C = SIZE / (N - 1), each = (x0, x1, z0, z1, f) => { for (let j = Math.floor((z0 + SIZE / 2) / C); j <= (z1 + SIZE / 2) / C; j++) for (let i = Math.floor((x0 + SIZE / 2) / C); i <= (x1 + SIZE / 2) / C; i++) { const k = j * N + i; h[k] = f(i * C - SIZE / 2, j * C - SIZE / 2, h[k]); } };
  const end = h[Math.round((ROAD.at(-1)[1] + SIZE / 2) / C) * N + Math.round((ROAD.at(-1)[0] + SIZE / 2) / C)], edge = [...YARD, YARD[0]];
  each(520, 1080, -5670, -4630, (x, z, y) => {
    if (within(YARD, x, z) || nearest(edge, x, z)[0] < 4) return QUAY; for (const [l, w] of PIERS) if (nearest(l, x, z)[0] < Math.max(w / 2, 4)) return 0.6;
    const [d, u, all] = nearest(ROAD, x, z); if (d < 16) { const r = QUAY + (end - QUAY) * smooth(0, 1, u / all); return r + (y - r) * smooth(6, 16, d); } return within(WATER, x, z) ? -4.5 : z < -5105 && Math.min(nearest(WEST, x, z)[0], nearest(EAST, x, z)[0]) < 70 ? Math.min(y, -3) : y;
  });
  each(2040, 2260, 3770, 3970, (x, z, y) => { const [a, b] = LIDO.L(x, z), m = smooth(42, 54, b) * smooth(160, 140, b) * smooth(4, 16, a) * smooth(88, 72, a); return m > 0 ? y + m * (Math.max(0, noise2(a / 15, b / 12) * 1.5 + 0.5) * 1.7) : y; });
  each(640, 745, 2085, 2165, (x, z, y) => { const [d, u, all] = nearest(WALL, x, z), m = smooth(0, 7, u) * smooth(all, all - 7, u), a = WALL[0], e = WALL.at(-1); let out = 1e9; for (let i = 0; i < WALL.length - 1; i++) { const [p, q] = WALL[i], [r, t] = WALL[i + 1], L = Math.hypot(r - p, t - q), k = ((x - p) * (r - p) + (z - q) * (t - q)) / (L * L); if (k >= -0.01 && k <= 1.01) { const o = ((z - q) * (r - p) - (x - p) * (t - q)) / L; if (Math.abs(o) < Math.abs(out)) out = o; } } if (out === 1e9) out = (x - e[0]) * 0.9 + (z - a[1]) * 0.3 > -20 ? d : -d; return out > -0.5 && d < 26 ? Math.min(y, y - m * 8.5 * smooth(26, 10, d)) : y; });
}
