// Via San Sisto 2, from the photographs: four bays stepped along the lane, each a white box under a
// shallow red vault, with its south wall carried up past the roof as a tall white blade.
// Yard measure: u runs away from the lane, w runs south.
import { K } from './solid.js';
import { railing, opening } from './houses.js';

const WHITE = '#d3d0c8', BASE = '#66707f', RED = '#a5452f', SASH = '#7b3524', CONC = '#c9c6be', RUST = '#a4573f';
export const BAYS = [[-7.3, -13, 5.3, -6.1], [-1.3, -6.1, 10.7, 0.5], [-1.3, 0.5, 10.7, 6.8], [-7.4, 6.8, 4.7, 13.7]];
export const STAIRS = [[-7.9, -7.3], [-4.6, -7.4], [2.2, -7.4]], VERANDA = [5.3, 8.7, -12.8, -9.6, -6.35]; // steps up to the other three doors: [w, where the floor begins]
export const TERRACE = [4.7, 6.8, 10.7, 13.7], COURT = [-7.4, -6.1, -1.3, 6.8];
const LOGGIA = [2.5, 11.2, 4.1]; // from here to the south-east corner, and its floor
const FLOOR = 1.1, EAVE = 7, FIN = 10;
const rect = ([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]];
export const outline = [...BAYS, TERRACE, COURT].map(rect);

// Four villas side by side, each under its own roof; the colours and the skylights [u, w] come from the aerial view.
const ROOFS = [['#4b4749', [[-4.4, -8.5], [3.1, -11.1], [3.2, -7.6]]], ['#575152', [[1.2, -4.4], [1.3, -1], [9, -1.5]]], ['#5f463f', [[1.3, 2.2], [1.2, 5.6], [8.9, 2.8]]], ['#8e4236', [[-4.5, 9.4], [3.2, 8.7]]]];
function vault(s, [u0, w0, u1, w1], [color, lights]) { // the arch crosses the bay from lane side to garden side
  const n = 20, a = u0 - 0.45, b = u1 + 0.45, rise = 2.2, at = (i) => { const f = i / n; return [a + (b - a) * f, EAVE + 0.3 + rise * (1 - Math.abs(2 * f - 1) ** 2.7)]; };
  for (let i = 0; i < n; i++) { const [x0, y0] = at(i), [x1, y1] = at(i + 1), L = 0.9; s.quad([x0, y0, w1], [x1, y1, w1], [x1, y1, w0 - 0.15], [x0, y0, w0 - 0.15], color, K.sheet, [i * L, 0, (i + 1) * L, 0, (i + 1) * L, w1 - w0, i * L, w1 - w0]); s.quad([x1, EAVE, w0 - 0.02], [x0, EAVE, w0 - 0.02], [x0, y0, w0 - 0.02], [x1, y1, w0 - 0.02], WHITE, K.render); }
  for (const [u, w] of lights) { const y = EAVE + 0.3 + rise * (1 - Math.abs((2 * (u - a)) / (b - a) - 1) ** 2.7); s.box(u - 0.55, y - 0.35, w - 0.45, u + 0.55, y + 0.14, w + 0.45, '#e6e4dc', K.paint); s.quad([u - 0.42, y + 0.15, w + 0.33], [u + 0.42, y + 0.15, w + 0.33], [u + 0.42, y + 0.15, w - 0.33], [u - 0.42, y + 0.15, w - 0.33], '#3a4650', K.glass); }
  s.box(a, EAVE - 0.02, w0 - 0.1, u0 + 0.02, EAVE + 0.32, w1, CONC, K.stone); s.box(u1 - 0.02, EAVE - 0.02, w0 - 0.1, b, EAVE + 0.32, w1, CONC, K.stone);
}

function beam(s, p, q, hw, hh, color, k) { const c = [p, q].map(([u, y, w]) => [[u - hw, y - hh, w], [u + hw, y - hh, w], [u + hw, y + hh, w], [u - hw, y + hh, w]]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; s.quad(c[0][i], c[0][j], c[1][j], c[1][i], color, k); } s.quad(...c[0], color, k); s.quad(c[1][1], c[1][0], c[1][3], c[1][2], color, k); }
// Panelled front door, one leaf open behind a strip curtain, with a dark pane above.
function door(s, x) {
  const y = FLOOR, w = 0.56, H = 2.12, T = '#b9a684', C = ['#c4b793', '#9b8e6c', '#b1a37e', '#8a8468']; s.box(x - w - 0.16, y, 0, x - w, y + H + 0.42, 0.12, T, K.wood); s.box(x + w, y, 0, x + w + 0.16, y + H + 0.42, 0.12, T, K.wood); s.box(x - w - 0.16, y + H + 0.42, 0, x + w + 0.16, y + H + 0.56, 0.12, T, K.wood);
  s.quad([x - w, y + H, 0.02], [x + w, y + H, 0.02], [x + w, y + H + 0.42, 0.02], [x - w, y + H + 0.42, 0.02], '#3a4448', K.glass, null, 1); s.quad([x - w, y, 0.015], [x + w, y, 0.015], [x + w, y + H, 0.015], [x - w, y + H, 0.015], '#1d1712', K.plain); s.box(x - w, y, 0.02, x - 0.02, y + H, 0.05, '#7d4322', K.wood);
  for (let i = 0; i < 4; i++) for (const q of [0, 1]) { const a = x - w + 0.05 + q * 0.235, b = y + 0.1 + i * 0.5; s.box(a, b, 0.05, a + 0.2, b + 0.42, 0.062, '#5f3018', K.wood); s.box(a + 0.035, b + 0.045, 0.062, a + 0.165, b + 0.375, 0.075, '#9a5a2e', K.wood); }
  s.sphere(x - 0.08, y + 1.02, 0.09, 0.03, '#c9a24a', K.paint, 6); s.box(x - 0.04, y + H - 0.04, 0.06, x + w, y + H, 0.09, '#d9d6cc', K.paint); for (let i = 0; i < 22; i++) { const a = x - 0.02 + i * 0.0262; s.box(a, y + 0.03, 0.07 + (i % 3) * 0.004, a + 0.021, y + H - 0.03, 0.074 + (i % 3) * 0.004, C[(i * 7) % 4], K.cloth); }
}

export function no2(s, potPlant) {
  const H = EAVE, face = { W: ([u0, w0]) => [u0, w0, -Math.PI / 2], S: ([u0, , , w1]) => [u0, w1, 0], E: ([, , u1, w1]) => [u1, w1, Math.PI / 2], N: ([, w0, u1]) => [u1, w0, Math.PI] };
  const on = (side, b, f) => { const [u, w, yaw] = face[side](b); s.push(u, 0, w, yaw); f(side === 'W' || side === 'E' ? b[3] - b[1] : b[2] - b[0]); s.pop(); };
  const roll = (x, y, w, h, r = 0.35) => opening(s, x, y, w, h, { shut: RED, roll: r, sash: SASH, frame: '#e4e0d6', lit: x > 2 });
  const slit = (x, y, h) => { opening(s, x, y, 0.55, h, { shut: RED, sash: SASH, frame: '#cfcac0', lit: true, slit: true }); };
  for (const b of BAYS) {
    if (b === BAYS[3]) { const [a, c, d, e] = b; s.box(a, -1.6, c, d, LOGGIA[2], e, WHITE, K.render); s.box(a, LOGGIA[2], c, LOGGIA[0], H, e, WHITE, K.render); s.box(LOGGIA[0], LOGGIA[2], c, d, H, LOGGIA[1], WHITE, K.render); s.box(LOGGIA[0], H - 0.15, LOGGIA[1], d, H, e, WHITE, K.render); railing(s, [d - 0.06, LOGGIA[1]], [d - 0.06, e - 0.3], LOGGIA[2], 0.95, RUST); } // an open loggia in the top corner
    else s.box(b[0], -1.6, b[1], b[2], H, b[3], WHITE, K.render);
    s.box(b[0] - 0.03, -1.6, b[1] - 0.03, b[2] + 0.03, 1.3, b[3] + 0.03, BASE, K.render); vault(s, b, ROOFS[BAYS.indexOf(b)]); if (b === BAYS[0]) s.box(b[0], H - 0.1, b[1], b[2], FIN, b[1] + 0.28, WHITE, K.render);
    if (b !== BAYS[3]) s.box(b[0], H - 0.1, b[3] - 0.28, b[2], FIN, b[3], WHITE, K.render);
  }
  // the south wall, carried up past the roof, ends with the house; near its far corner a square opening into the loggia shows the sky
  const [bu0, , bu1, bw1] = BAYS[3], T = TERRACE, z0 = bw1 - 0.28, hx0 = 2.95, hx1 = 4.3, hy0 = 4.95, hy1 = 6.25, L0 = LOGGIA[0];
  s.box(bu0, H - 0.1, z0, bu1, FIN, bw1, WHITE, K.render); s.box(bu0 - 0.04, FIN, z0 - 0.04, bu1 + 0.04, FIN + 0.07, bw1 + 0.04, CONC, K.stone); s.box(L0, LOGGIA[2], z0, bu1, hy0, bw1, WHITE, K.render); s.box(L0, hy0, z0, hx0, H, bw1, WHITE, K.render); s.box(hx1, hy0, z0, bu1, H, bw1, WHITE, K.render); s.box(hx0, hy1, z0, hx1, H, bw1, WHITE, K.render);
  s.rod([-2.4, FIN - 0.5, bw1 - 0.5], [-2.4, FIN + 1.5, bw1 - 0.5], 0.02, '#a4a8aa'); for (let k = 0; k < 7; k++) s.rod([-2.9, FIN + 0.85 + k * 0.09, bw1 - 0.5], [-1.9, FIN + 0.85 + k * 0.09, bw1 - 0.5], 0.008, '#a4a8aa', K.paint, 3); // aerial
  s.box(T[0], -1.6, T[1], T[2], 3.55, T[3], WHITE, K.render); s.box(T[0], 3.55, T[1], T[2] + 0.12, 3.7, T[3] + 0.1, CONC, K.stone); railing(s, [T[2], T[1] + 0.05], [T[2], T[3] - 0.05], 3.7, 0.95, RUST); railing(s, [T[0], T[3] - 0.05], [T[2], T[3] - 0.05], 3.7, 0.95, RUST);
  s.push(2.3, FIN, bw1 - 0.8); s.box(-0.3, -1.6, -0.3, 0.3, 0.45, 0.3, WHITE, K.render); s.box(-0.4, 0.45, -0.4, 0.4, 0.53, 0.4, CONC, K.stone); s.pop();

  // the front, towards the gate: door at the head of the steps, a shuttered window, two slits one above the other
  on('W', BAYS[3], (L) => {
    slit(L - 1.75, 2.15, 1.5); slit(L - 1.75, 4.95, 1.55); s.box(L - 2.2, 0, 0, L - 2.14, H, 0.025, '#d4d0c6', K.render);
    opening(s, 3.45, 2.4, 1.5, 1.1, { shut: RED, roll: 0.4, sash: SASH, frame: '#c9bd9c', lit: true }); roll(3.3, 4.95, 1.25, 1.35, 0.5); roll(1.2, 4.95, 1.1, 1.35, 0.8);
    door(s, 1.2); s.box(-0.1, 3.72, 0, 2.25, 3.88, 1.4, '#dcd9d1', K.render); s.box(-0.08, FLOOR, 1.28, 0.04, 3.72, 1.38, '#e9e9e4', K.paint); // the terrace slab runs on over the door
    s.box(2.12, FLOOR + 1.42, 0, 2.24, FLOOR + 1.5, 0.015, '#c9b27a', K.paint); s.push(2.0, FLOOR + 2.42, 0.1); s.sphere(0, 0, 0, 0.13, '#f1ead6', K.glass, 10); s.box(-0.07, -0.07, -0.1, 0.07, 0.07, -0.05, '#b9b4a6', K.paint); s.pop();
  });
  on('S', BAYS[3], () => { for (const i of [0, 1, 2]) opening(s, 4.68 + i * 1.46, 7.72, 1.36, 0.6, { shut: '#b8432f', roll: 1, sash: '#e9e4d8', frame: '#e4e0d6' }); opening(s, 4.7, 4.85, 1.45, 1.45, { shut: '#b8432f', roll: 1, sash: SASH, frame: '#e4e0d6' }); }); s.push(-7.4, 0, 13.7); s.box(0.9, 0.75, 0, 0.96, 0.8, 0.12, '#8d7a4a', K.paint); s.pop();
  s.push(-7.4, 0, 13.7); s.quad([0, 6.9, 0.004], [12.1, 6.9, 0.004], [12.1, 9.98, 0.004], [0, 9.98, 0.004], WHITE, K.render, [0, 0, 1, 0, 1, 1, 0, 1], 1); s.pop(); s.push(3.6, 0.05, 14.15); s.lathe([[0, 0.24], [0.6, 0.29], [0.62, 0.31], [0.6, 0.27], [0.5, 0.26]], '#2f7d5c', K.paint, 16); s.pop(); for (let i = 0; i < 4; i++) s.quad([5.4 + i * 0.32, 0.05, 14.3], [5.6 + i * 0.32, 0.05, 14.3], [5.6 + i * 0.32, 1.5 + (i % 2) * 0.35, 13.74], [5.4 + i * 0.32, 1.5 + (i % 2) * 0.35, 13.74], '#9a8a70', K.wood);
  for (const b of [BAYS[1], BAYS[2]]) { on('W', b, (L) => { door(s, b === BAYS[1] ? 4.4 : 2.2); roll(L * 0.3, 4.6, 1.2, 1.4, 0.4); roll(L * 0.72, 4.6, 1.2, 1.4, 0.7); }); on('E', b, (L) => { roll(L * 0.28, 4.6, 1.3, 1.4, 0.5); opening(s, L * 0.7, 3.95, 1.3, 2.25, { shut: RED, roll: 0.35, sash: SASH, door: true }); s.box(L * 0.42, 3.75, 0, L * 0.96, 3.9, 1.2, CONC, K.stone); railing(s, [L * 0.42, 1.15], [L * 0.96, 1.15], 3.9, 0.95, RUST); roll(L * 0.28, 1.95, 1.3, 1.3, 0.3); roll(L * 0.7, 1.95, 1.3, 1.3, 0.6); }); }
  on('W', BAYS[0], (L) => { slit(1.6, 4.95, 1.55); slit(1.6, 2.15, 1.5); roll(4.4, 4.95, 1.25, 1.35, 0.6); roll(3.6, 2.35, 1.25, 1.2, 0.4); door(s, 5.75); }); on('N', BAYS[0], (L) => { roll(3, 4.95, 1.2, 1.35, 0.5); roll(9, 4.95, 1.2, 1.35, 0.9); roll(9, 2.2, 1.2, 1.35, 0.5); }); on('E', BAYS[0], (L) => roll(L / 2, 4.6, 1.3, 1.4, 0.6));
  on('E', TERRACE, (L) => { opening(s, L / 2, 0.05, 1.3, 2.15, { shut: RED, sash: SASH, door: true }); });

  // the raised court between the arms: a glazed veranda with a terrace on top
  const [c0, d0, c1, d1] = COURT; s.box(c0, -1.6, d0, c1, FLOOR, d1, BASE, K.render); s.box(c0 - 0.06, FLOOR - 0.12, d0, c1, FLOOR + 0.02, d1, '#d8d2c6', K.stone);
  const vu = -5.2, v0 = 0.55, top = 3.7; s.box(vu - 0.25, top, v0 - 0.25, c1, top + 0.16, d1, CONC, K.stone); railing(s, [vu, v0], [vu, d1 - 0.1], top + 0.16, 0.9, RUST); railing(s, [vu, v0], [c1, v0], top + 0.16, 0.9, RUST);
  const glaze = (p, q, n) => { for (let i = 0; i <= n; i++) { const x = p[0] + ((q[0] - p[0]) * i) / n, z = p[1] + ((q[1] - p[1]) * i) / n; s.box(x - 0.04, FLOOR, z - 0.04, x + 0.04, top, z + 0.04, '#e9e9e4', K.paint); } for (const y of [FLOOR + 0.75, top - 0.5]) s.rod([p[0], y, p[1]], [q[0], y, q[1]], 0.03, '#e9e9e4'); const f = (y0, y1, c, k) => s.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], c, k, null, 1); f(FLOOR, FLOOR + 0.75, '#dcdad2', K.paint); f(FLOOR + 0.75, top, '#4a5a58', K.glass); };
  glaze([vu, v0], [vu, d1 - 1.7], 5); glaze([vu, v0], [c1, v0], 4);
  for (const [a, b] of [[d0 + 0.05, -4.6], [-3.2, 2.2], [3.6, d1 - 0.05]]) railing(s, [c0 + 0.05, a], [c0 + 0.05, b], FLOOR, 0.9, RUST);
  s.box(c0, -0.5, 0.1, c1, FLOOR + 1.7, 0.3, WHITE, K.render); // the wall between the second and the third villa
  for (const [w, top] of STAIRS) { s.box(top - 0.9, -0.6, w, -7.3, FLOOR, w + 1.4, '#d2ccc0', K.stone); for (let i = 0; i < 6; i++) s.box(top - 0.9 - 0.31 * (i + 1), -0.6, w, top - 0.9 - 0.31 * i, (FLOOR * (5 - i)) / 6, w + 1.4, '#d2ccc0', K.stone); for (const e of [w + 0.05, w + 1.35]) s.rod([top - 2.7, 0.95, e], [top - 0.9, FLOOR + 0.9, e], 0.03, RUST); }
  // behind the first villa a low veranda, half under glass and half under tiles
  { const [x0, x1, z0, zm, z1] = VERANDA; s.box(x0, -1.2, z0, x1, 2.6, z1, '#dcd8ce', K.render); for (const [a, b, c, k] of [[z0 - 0.15, zm, '#9db0ad', K.glass], [zm, z1 + 0.15, '#9a5a40', K.tile]]) s.quad([x0, 3.5, b], [x1 + 0.35, 2.62, b], [x1 + 0.35, 2.62, a], [x0, 3.5, a], c, k, [0, 0, 0, 3.6, b - a, 3.6, b - a, 0]); for (let i = 0; i < 4; i++) { const w = z0 + 0.9 + i * 1.6; s.quad([x1 + 0.02, 0.9, w + 0.6], [x1 + 0.02, 0.9, w - 0.6], [x1 + 0.02, 2.2, w - 0.6], [x1 + 0.02, 2.2, w + 0.6], '#3a4448', K.glass); } }

  // steps up along the front wall to the door, with the red handrail, and the low ledge the roses grow behind
  const N = 6, st0 = 10.9, run = 0.31, uo = -8.75; for (let i = 0; i < N; i++) s.box(uo, -0.6, st0 - run * (i + 1), -7.42, (FLOOR * (i + 1)) / N, st0 - run * i, '#d2ccc0', K.stone); s.box(uo, -0.6, d1 - 0.05, -7.42, FLOOR, st0 - run * N, '#d2ccc0', K.stone);
  { const w0 = st0 + 0.12, w1 = st0 - run * N, a = uo - 0.13, b = uo + 0.03, y0 = 0.2, y1 = FLOOR + 0.24, P = (u, y, w) => [u, y, w]; // concrete parapet, its worn terrazzo coping, and the thick red handrail
    s.quad(P(a, -0.6, w1), P(a, -0.6, w0), P(a, y0, w0), P(a, y1, w1), CONC, K.render, null, 1); s.quad(P(b, -0.6, w0), P(b, -0.6, w1), P(b, y1, w1), P(b, y0, w0), CONC, K.render, null, 1); s.quad(P(a, -0.6, w0), P(b, -0.6, w0), P(b, y0, w0), P(a, y0, w0), CONC, K.render, null, 1); beam(s, [(a + b) / 2, y0 + 0.02, w0 + 0.03], [(a + b) / 2, y1 + 0.02, w1], 0.13, 0.03, '#a29b8d', K.stone);
    beam(s, [(a + b) / 2, y0 + 0.62, w0 - 0.05], [(a + b) / 2, y1 + 0.62, w1 - 0.1], 0.045, 0.06, '#9c3a35', K.paint); for (const f of [0.1, 0.9]) { const w = w0 + (w1 - w0) * f, y = y0 + (y1 - y0) * f; s.box((a + b) / 2 - 0.035, y, w - 0.035, (a + b) / 2 + 0.035, y + 0.58, w + 0.035, '#9c3a35', K.paint); } }
  railing(s, [uo + 0.05, st0 - run * N], [uo + 0.05, d1], FLOOR, 0.95, RUST);
  const l0 = 12.85; s.box(-11.9, -0.5, l0, -9.4, 0.35, l0 + 0.4, '#cfcac0', K.stone); s.box(-15.3, -0.7, l0, -11.9, 0.14, l0 + 0.35, '#cfcac0', K.stone); s.box(-11.9, -0.5, 8.6, -11.6, 0.3, l0, '#cfcac0', K.stone); s.box(-9.6, -0.5, 8.6, -9.4, 0.3, l0, '#cfcac0', K.stone); s.box(-11.6, -0.5, 8.6, -9.6, 0.2, l0, '#6a5038', K.stone);
  for (const [u, w, a, b, y] of [[-9.75, 13.05, 0.17, 0.27, 0.35], [-10.2, 13.07, 0.13, 0.2, 0.35], [-6.9, 14.3, 0.17, 0.26, 0.05], [-6.1, 14.25, 0.2, 0.3, 0.05], [-5.2, 14.3, 0.15, 0.24, 0.05], [-7.75, 13.2, 0.16, 0.22, 0.05], [-6.9, -5.4, 0.2, 0.3, FLOOR], [-6.9, 5.9, 0.2, 0.3, FLOOR]]) potPlant(s, u, y, w, a, b);
  s.push(-6.5, 0.05, 14.75); s.lathe([[0, 0.13], [0.26, 0.12], [0.3, 0.06]], '#3f6a50', K.paint, 12); s.rod([0.1, 0.08, 0], [0.36, 0.3, 0], 0.014, '#3f6a50'); s.rod([-0.12, 0.05, 0], [-0.2, 0.24, 0], 0.01, '#3f6a50'); s.rod([-0.2, 0.24, 0], [-0.05, 0.32, 0], 0.01, '#3f6a50'); s.pop();
}

// The rust-red iron fence: square posts, thin pointed bars, long crossed braces, on a low concrete kerb.
export function ironFence(s, a, b, yAt, h = 1.45) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 2.4)), P = (f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  for (let i = 0; i < n; i++) { const p = P(i / n), q = P((i + 1) / n), y0 = yAt(...p) + 0.16, y1 = yAt(...q) + 0.16, c = Math.atan2(-(q[1] - p[1]), q[0] - p[0]), d = Math.hypot(q[0] - p[0], q[1] - p[1]); s.push(p[0], 0, p[1], c); s.quad([0, y0 - 1, 0.13], [d, y1 - 1, 0.13], [d, y1, 0.13], [0, y0, 0.13], '#bcb7ab', K.stone); s.quad([d, y1 - 1, -0.13], [0, y0 - 1, -0.13], [0, y0, -0.13], [d, y1, -0.13], '#bcb7ab', K.stone); s.quad([0, y0, 0.13], [d, y1, 0.13], [d, y1, -0.13], [0, y0, -0.13], '#bcb7ab', K.stone); panel(s, d, h, y0, y1); s.box(-0.04, y0, -0.04, 0.04, y0 + h + 0.06, 0.04, RUST, K.paint); s.pop(); }
}
function panel(s, d, h, y0 = 0, y1 = y0) { const m = Math.max(3, Math.round(d / 0.15)); for (const q of [0.12, h * 0.52, h - 0.12]) s.rod([0, y0 + q, 0], [d, y1 + q, 0], 0.016, RUST, K.paint, 4); for (let i = 1; i < m; i++) { const f = i / m; s.rod([d * f, y0 + (y1 - y0) * f + 0.03, 0], [d * f, y0 + (y1 - y0) * f + h + (i % 2 ? 0.1 : 0), 0], 0.008, RUST, K.paint, 4); } s.rod([0, y0 + 0.12, 0.012], [d, y1 + h - 0.12, 0.012], 0.007, RUST, K.paint, 4); s.rod([0, y0 + h - 0.12, 0.012], [d, y1 + 0.12, 0.012], 0.007, RUST, K.paint, 4); }
// Small gate shut, big gate folded back into the yard; the letterbox and the enamel 2 hang on the post between.
export function ironGate(s, u, w0, w1, w2, yAt) {
  const post = (w) => { const y = yAt(u, w); s.box(u - 0.09, y - 0.4, w - 0.09, u + 0.09, y + 1.72, w + 0.09, RUST, K.paint); s.box(u - 0.12, y + 1.72, w - 0.12, u + 0.12, y + 1.78, w + 0.12, RUST, K.paint); }; post(w0); post(w1); post(w2);
  s.push(u, yAt(u, w0), w0 + 0.09, -Math.PI / 2); panel(s, w1 - w0 - 0.18, 1.5); s.pop();
  const y = yAt(u, w1), L = (w2 - w1) / 2 - 0.1; s.push(u + 0.1, y, w1 + 0.05, 0.12); panel(s, L, 1.5); s.pop(); s.push(u + 0.1, yAt(u, w2), w2 - 0.05, -0.12); panel(s, L, 1.5); s.pop();
  s.push(u - 0.1, y, w1, -Math.PI / 2); s.box(-0.08, 1.45, 0, 0.08, 1.65, 0.012, '#f1f0ea', K.paint); for (const b of [[-0.035, 1.6, 0.035, 1.615], [0.02, 1.555, 0.035, 1.61], [-0.035, 1.545, 0.035, 1.56], [-0.035, 1.5, -0.02, 1.555], [-0.035, 1.49, 0.035, 1.505]]) s.box(b[0], b[1], 0.012, b[2], b[3], 0.018, '#262a33', K.paint);
  s.box(0.12, 0.95, -0.02, 0.5, 1.4, 0.14, '#6f7f86', K.paint); s.box(0.1, 1.4, -0.03, 0.52, 1.45, 0.17, RUST, K.paint); s.box(0.2, 1.1, 0.14, 0.42, 1.14, 0.146, '#20262a', K.paint); s.pop();
}
