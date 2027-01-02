// Lays out the lane: houses, the first house's yard and kitchen garden, the grancia, poles and verges.
import * as THREE from 'three';
import { Solid, K } from './solid.js';
import { house, villa, VILLA, grancia, ruin } from './houses.js';
import { BAYS, STAIRS, VERANDA, no2, outline, ironFence, ironGate } from './no2.js';
import { ape, chair, table, pot, pole, lamp, wire, laundry, fiesta } from './props.js';
import { crop, cropGeo, place, TREES } from './plants.js';
import { pave } from './heightmap.js';
import { handTrees, handSpots } from './places.js';
import { block, round } from './collide.js';
import { rng, clamp } from './noise.js';
import { FENCE, ORTO, correct, nursery, open } from './around.js';

export const TH = 0.3246, CO = Math.cos(TH), SI = Math.sin(TH); // the first house stands turned a little from north
export const W = (u, w) => [u * CO - w * SI, u * SI + w * CO]; // yard measure to world
export const L = (x, z) => [x * CO + z * SI, -x * SI + z * CO];
export const GATE = [12.85, 14, 17.8], WALL = -15.4, RUIN = [108.5, -968];

// The paving lies a hand above the grass.
const PAVED = [[-15.3, 13.2, -9.3, 18.4], [-9.3, 9.6, -7.4, 15], [-7.4, 13.7, 11.5, 15], [-15.3, 0.4, -7.4, 5.6, '#9c968c', K.paving], [-15.3, -4.6, -10.1, -3.2, '#a9a294', K.paving], [-15.3, -7.9, -10, -6.5, '#a9a294', K.paving], [8.7, -12.6, 11, -6.6, '#b0603e', K.paving], [10.7, 0.7, 15.4, 6.7]];
// The other three villas: their gates on the lane, the walls between their front gardens, and the fence round the back of all four.
const GATES = [[-7.9, -6.5], [-4.6, -3.2], [1.5, 4.7]], LINE = [-20, ...GATES.flat(), GATE[0]], FENCES = LINE.flatMap((w, i) => (i % 2 ? [] : [[w, LINE[i + 1]]])), HEDGES = [[-19.8, -8.2], [-6.2, -4.9], [-2.9, 1.2], [5, 12.5]], BACK = [[2.8, -16.8], [10.9, -13.2], [15.6, -5.3], [19.5, 2.6], [18.6, 9.5], FENCE[2]];
export const paving = (x, z) => { const [u, w] = L(x, z); return PAVED.some(([a, b, c, d]) => u > a && u < c && w > b && w < d) ? 0.05 : 0; };

// Everything in the yard you can bump into, step on or climb. Heights are above the yard, or above the ground where it slopes.
function yardBlocks(h, gy) {
  const out = [], at = (u0, w0, u1, w1) => [[u0, w0], [u1, w0], [u1, w1], [u0, w1]].map((p) => W(...p)), box = (u0, w0, u1, w1, top) => out.push(block(at(u0, w0, u1, w1), top === undefined ? Infinity : gy + top)), yAt = (u, w) => h(...W(u, w)) - gy;
  const run = (a, b, half, up) => { const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / 2.4)), nu = (-(b[1] - a[1]) / len) * half, nw = ((b[0] - a[0]) / len) * half; for (let i = 0; i < n; i++) { const p = [0, 1].map((k) => a.map((v, j) => v + ((b[j] - v) * (i + k)) / n)), [[c, d], [e, f]] = p; out.push(block([[c - nu, d - nw], [e - nu, f - nw], [e + nu, f + nw], [c + nu, d + nw]].map((q) => W(...q)), h(...W((c + e) / 2, (d + f) / 2)) + up)); } };
  const turned = (u, w, a, b, yaw, top) => { const c = Math.cos(yaw), s = Math.sin(yaw); out.push(block([[-a, -b], [a, -b], [a, b], [-a, b]].map(([p, q]) => W(u + p * c + q * s, w - p * s + q * c)), gy + top)); };
  for (const [a, b] of FENCES) run([WALL, a], [WALL, b], 0.15, 1.62); box(WALL - 0.15, GATE[0], WALL + 0.15, GATE[1], 1.62); BACK.slice(1).forEach((p, i) => run(BACK[i], p, 0.12, 1.4)); run([WALL, GATE[2]], FENCE[0], 0.15, 1.62); FENCE.slice(1).forEach((p, i) => run(FENCE[i], p, 0.15, 1.62)); run([WALL, 5.9], [-7.4, 5.9], 0.15, 1.62); for (const w of [0.1, -6.2]) run([WALL, w], [-7.4, w], 0.12, 1.3); // fences
  for (const [a, b] of HEDGES) run([WALL + 0.55, a], [WALL + 0.55, b], 0.42, 1.68); // clipped hedges
  for (const [a, b] of GATES) for (const w of b - a > 2 ? [a, b] : [a]) box(WALL, w - 0.08, WALL + (b - a > 2 ? 1.5 : 1.2), w + 0.08, 1.8);
  for (const [w, t] of STAIRS) { box(t - 0.9, w, -7.3, w + 1.4, 1.1); for (let i = 0; i < 5; i++) box(t - 0.9 - 0.31 * (i + 1), w, t - 0.9 - 0.31 * i, w + 1.4, (1.1 * (5 - i)) / 6); }
  box(-7.4, 0.05, -1.3, 0.35, 2.8); { const [a, b, c, , d] = VERANDA; box(a, c, b, d, 3); } out.push(round(...W(12.6, 1.7), 0.06));
  box(WALL + 0.1, GATE[1], WALL + 1.95, GATE[1] + 0.3, 1.5); box(WALL + 0.1, GATE[2] - 0.3, WALL + 1.95, GATE[2], 1.5); for (const w of GATE) box(WALL - 0.12, w - 0.12, WALL + 0.12, w + 0.12); // the open gate
  for (let i = 0; i < 6; i++) { box(-8.75, 10.9 - 0.31 * (i + 1), -7.4, 10.9 - 0.31 * i, (1.1 * (i + 1)) / 6); const f = (i + 0.5) / 6; box(-8.9, 11.02 - 0.33 * (i + 1), -8.72, 11.02 - 0.33 * i, 0.88 + 1.14 * f); } // the steps and their parapet
  box(-8.75, 6.75, -7.4, 9.04, 1.1); box(-8.78, 6.75, -8.66, 9.04, 2.05); for (const [a, b] of [[-6, -4.6], [-3.2, 2.2], [3.6, 6.7]]) box(-7.42, a, -7.28, b, 2); // landing and its railing, the raised court's railing
  box(...[4.7, 13.6, 10.7, 13.72], 4.65); box(...[10.62, 6.85, 10.74, 13.72], 4.65); // railing round the terrace over the garage
  box(-11.9, 8.6, -9.4, 12.85); box(-11.9, 12.85, -9.4, 13.25, 0.35); // the rose bed and its ledge
  box(-17.6, -11.15, -15.9, -8.4, 1.42); box(-17.6, -12.1, -15.9, -11.15, 0.86); // Fiesta
  turned(-10.8, 16.9, 0.95, 0.45, 0.1, 0.82); for (const [u, w, yaw] of [[-11.5, 17.85, 2.9], [-10.3, 17.9, 3.4], [-11.4, 15.9, 0.2], [-10.1, 15.85, -0.2]]) turned(u, w, 0.25, 0.25, yaw, 0.5); // table and chairs
  const [U, V] = ORTO; for (const w of [-4.4, 11.6]) run([14.2 + U, w + V], [29.2 + U, w + V], 0.05, 1.05); out.push(round(...W(13.4 + U, 9 + V), 0.3, gy + yAt(13.4 + U, 9 + V) + 0.88)); // the orto's posts and wires, the barrel
  out.push(round(...W(3.6, 14.15), 0.31, gy + 0.67)); box(5.4, 13.7, 6.6, 14.3, 1.5); for (const p of [[12.4, 12.6], [17.4, 8.6]]) out.push(round(...W(...p), 0.05)); // tub, planks, washing line
  out.push(round(...W(-2.9, 16.7), 0.12, gy + yAt(-2.9, 16.7) + 0.95)); out.push(round(...W(6.4, 16.9), 0.12, gy + yAt(6.4, 16.9) + 1.1)); out.push(round(...W(12, 16.6), 0.45)); // mandarin, lemon, oleander
  return out;
}

export function layTrees(land) {
  const r = rng(41), out = [], T = land.trees, lane = [...land.scene.lane, ...land.scene.north], homes = land.scene.bld.filter((b) => b.c === 1).map((b) => b.p[0]);
  const k = (n) => TREES.indexOf(n), add = (x, z, kind, s, rad, far) => out.push({ x, z, y: land.height(x, z) - 0.05, k: k(kind), s, r: rad, v: (r() * 3) | 0, far });
  const size = { olive: [2.1, 0.62, 1.45], oak: [2.9, 0.7, 1.7], pine: [3.6, 0.8, 1.45], cypress: [1.3, 0.75, 1.35], fig: [2.3, 0.7, 1.25], fir: [2.1, 0.7, 1.4], palm: [2.4, 0.8, 1.6] }, put = (x, z, rad, kind, far) => { const [a, lo, hi] = size[kind]; add(x, z, kind, clamp(rad / a, lo, hi), rad, far); };
  const onLane = (x, z) => { for (let i = 0; i < lane.length - 1; i++) { const [a, b] = lane[i], [c, d] = lane[i + 1], t = clamp(((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2)); if (Math.hypot(x - a - (c - a) * t, z - b - (d - b) * t) < 3.6) return true; } return false; };
  for (let i = 0; i < T.length; i += 4) {
    const x = T[i], z = T[i + 1], rad = T[i + 2], q = r(), [u, w] = L(x, z); if (u > -17 && u < 33 && w > -21 && w < 20) continue; if (onLane(x, z)) continue; if (open(x, z)) { r(); continue; }
    if (Math.hypot(x - 127, z + 980) < 15 || (x > 100 && x < 141 && z > -977 && z < -944)) continue; // the clearing before the grancia
    if (T[i + 3]) put(x, z, rad, q < 0.72 ? 'oak' : q < 0.84 ? 'pine' : q < 0.9 ? 'cypress' : 'olive');
    else if (homes.some(([a, b]) => Math.hypot(a - x, b - z) < 22)) put(x, z, rad, q < 0.45 ? 'olive' : q < 0.65 ? 'fig' : q < 0.77 ? 'pine' : q < 0.88 ? 'cypress' : 'oak');
    else put(x, z, rad, rad > 3.6 && q < 0.4 ? (q < 0.2 ? 'oak' : 'pine') : q > 0.985 ? 'fig' : 'olive');
  }
  // The other places: pines, oaks and gardens by the sea and in the town, scrub and a few olives on the headland.
  for (const pl of land.places.slice(1)) { const P = pl.trees; for (let i = 0; i < P.length; i += 4) { const x = P[i], z = P[i + 1], rad = P[i + 2], wild = P[i + 3], q = r(); if (handSpots.some(([a, b, d]) => Math.hypot(a - x, b - z) < d)) continue;
    if (pl.n === 'aderci') { if (x < -1335 && x > -1420 && z < -5410) continue; put(x, z, rad * 0.9, wild ? (q < 0.8 ? 'oak' : 'pine') : q < 0.75 ? 'olive' : 'fig'); }
    else if (pl.n === 'citta') put(x, z, rad, x > 430 && x < 850 && z > 1690 && z < 2190 ? (q < 0.45 ? 'pine' : q < 0.7 ? 'oak' : q < 0.85 ? 'cypress' : 'fir') : wild ? (q < 0.7 ? 'oak' : q < 0.88 ? 'pine' : 'cypress') : q < 0.55 ? 'olive' : q < 0.72 ? 'fig' : q < 0.86 ? 'pine' : 'cypress');
    else put(x, z, rad, wild ? (q < 0.6 ? 'oak' : 'pine') : q < 0.4 ? 'pine' : q < 0.62 ? 'olive' : q < 0.75 ? 'palm' : q < 0.85 ? 'cypress' : 'oak'); } }
  handTrees((x, z, rad, kind) => put(x, z, rad, kind));
  for (let i = 0; i < land.far.length; i += 4) { const q = r(); put(land.far[i], land.far[i + 1], land.far[i + 2] * 0.8, land.far[i + 3] ? (q < 0.8 ? 'oak' : 'pine') : q < 0.8 ? 'olive' : q < 0.9 ? 'oak' : 'pine', true); }
  // By hand around the first house, following the dark crowns in the photo.
  // South side, from the lane back: conifer, mandarin, fig, lemon, then open space. The two citrus are planted with the yard.
  for (const [u, w, kind, rad] of [[-12.9, 7.6, 'fir', 2.3], [-7.7, 16.4, 'fir', 2.5], [1.5, 16.9, 'fig', 2.6], [-83, 18.2, 'cypress', 1.5], [-12.2, -1.5, 'olive', 1.9], [-11.5, -10.5, 'olive', 2.6], [-11.1, -17.4, 'fir', 3.1], [21.5, 6, 'olive', 2.3], [17, 21, 'olive', 2.4], [30, 3, 'olive', 2.3], [14.9, -3.2, 'fig', 2.1], [22.4, -2.4, 'olive', 2.2], [20.4, 15.6, 'olive', 2.5], [27, 9, 'olive', 2.5], [28.5, 14.5, 'olive', 2.6], [23, 19.5, 'olive', 2.4], [36, 1.5, 'olive', 2.5], [2, -17, 'olive', 2.6], [12, -17.5, 'oak', 3.2]]) { const [x, z] = W(u, w); put(x, z, rad, kind); }
  // Round the casa abbandonata, from the aerial view: the big tree at its shoulder, old olives to the south-east, oaks closing over the track, a double row along the ploughed field.
  for (const [x, z, kind, rad] of [[137, -985, 'oak', 2.8], [139, -964, 'olive', 2.9], [143, -959, 'olive', 2.8], [138, -957, 'olive', 2.5], [101, -899, 'oak', 3.6], [106, -906, 'oak', 3.4], [108, -896, 'oak', 3.8], [113, -903, 'oak', 3.2], [86, -900, 'oak', 3.4], [84, -890, 'oak', 3], [118, -940, 'olive', 1.4], [123, -938, 'olive', 1.3], [128, -935, 'olive', 1.4], [121, -933, 'olive', 1.3], [134, -937, 'olive', 1.5], [112, -986, 'olive', 2.4], [109, -993, 'oak', 2.6], [113, -1000, 'olive', 2.2]]) put(x, z, rad, kind);
  add(128.5, -988.5, 'oak', 2.5, 6.5); // bigger than any other about
  for (let i = 0; i < 11; i++) for (const q of [0, 1]) put(146 + i * 7.6 + q * 3 + r(), -951 - i * 0.7 + q * 6 + r(), 1.5 + r() * 0.9, r() < 0.8 ? 'olive' : 'oak');
  for (let i = 0; i < 26; i++) { const x = 62 + r() * 48, z = -1018 + r() * 88; if (Math.hypot(x - RUIN[0], z - RUIN[1]) > 11) put(x, z, 1.8 + r() * 1.3, r() < 0.7 ? 'oak' : 'olive'); }
  // Between the corner of the yard and the old villa the olives are pruned low, so its upper floor shows above them as in the photo.
  for (const t of out) { const [u, w] = L(t.x, t.z), f = (-3 - u) / 79; if (f < 0.18 || f > 0.97) continue; const a = (23.8 - w) / f; if (a > 2 && a < 27) { if (t.k !== k('olive')) t.k = k('olive'); t.s = Math.min(t.s, (2.3 + f * 2.2) / 4.3); } }
  return out;
}

export function paveYard(land) {
  correct(land);
  pave(land, [[-14, -15], [12, -15], [12, 13.4], [-7.4, 13.4], [-9.4, 9], [-14, 9]].map((p) => W(...p)), 105); pave(land, [[-17, 13.2], [-9.4, 13.2], [-9.4, 10], [-7, 10], [-7, 13.4], [12, 13.4], [12, 14.9], [-9.6, 14.9], [-9.6, 18.4], [-17, 18.4]].map((p) => W(...p)), 255);
  pave(land, [[114, -957], [121, -955], [133, -962], [134, -969], [123, -969.5], [115, -963]], 255); // the gravelled space before the casa
  const { g, n } = land.core; g.fillStyle = 'rgb(215,0,40)'; g.beginPath(); [[14, -4.2], [29.5, -4.2], [29.5, 11.5], [14, 11.5]].forEach((p, i) => { const [x, z] = W(p[0] + ORTO[0], p[1] + ORTO[1]); g[i ? 'lineTo' : 'moveTo']((x / 1536 + 0.5) * n, ((z + 330) / 1536 + 0.5) * n); }); g.fill();
  for (const b of land.scene.bld) if (b.c === 1 && b.a < 420 && b.k === 'house') { const c = b.p.reduce((a, p) => [a[0] + p[0] / b.p.length, a[1] + p[1] / b.p.length], [0, 0]); pave(land, b.p.map(([x, z]) => [c[0] + (x - c[0]) * 1.35, c[1] + (z - c[1]) * 1.35]), 210); }
}

export function buildPlace(land, looks) {
  const root = new THREE.Group(), near = new Solid(), far = new Solid(), stand = new Solid(), h = land.height, r = rng(1990), solids = []; let gr; const green = (kind, list, seed = 0) => { if (list.length) root.add(crop(cropGeo(kind, seed), list, looks)); };
  const gy = h(...W(2, 0)); // yard level
  const pots = []; const potPlant = (s, x, y, z, a, b) => { pot(s, x, y, z, a, b); { const p = new THREE.Vector3(x, y + (b || 0.24), z).applyMatrix4(s.m); solids.push(round(p.x, p.z, a || 0.16, p.y)); } pots.push([new THREE.Vector3(x, y + (b || 0.24) * 0.86, z).applyMatrix4(s.m), (a || 0.16) / 0.16]); };
  for (const b of land.scene.bld) {
    if (b.c > 1) continue; b.z = b.p[0][1]; if (b.k === 'greenhouse') continue; if (b.c) solids.push(b.p);
    if (b.k === 'grancia') { gr = grancia(near, b, land); continue; }
    if (b.k === 'hero') { solids.pop(); continue; } if (b.k === 'shed') { nursery(near, land, solids); nursery(stand, land, []); continue; }
    if (b.id === VILLA) { villa(near, b, land); house(stand, b, land, { near: false }); continue; }
    const c = b.p[0], d = Math.hypot(c[0], c[1]), lane = Math.min(...land.scene.lane.map(([x, z]) => Math.hypot(x - c[0], z - c[1])));
    const close = b.c && (d < 330 || lane < 75); house(close ? near : far, b, land, { near: close }); if (close) house(stand, b, land, { near: false });
  }

  // ---- No. 2 and its yard, in their own measure
  const s = new Solid(), yAt = (u, w) => h(...W(u, w)) - gy; s.push(0, gy, 0, -TH); no2(s, potPlant); outline.forEach((p, i) => solids.push(block(p.map((q) => W(...q)), i === 4 ? gy + 3.7 : i === 5 ? gy + 1.12 : Infinity))); solids.push(block([[-5.45, 0.3], [-1.3, 0.3], [-1.3, 6.8], [-5.45, 6.8]].map((q) => W(...q)), gy + 3.86), ...yardBlocks(h, gy));
  const paved = (u0, w0, u1, w1, color = '#ab7b6e', k = K.fan) => { for (let u = u0; u < u1 - 0.01; u += 1) for (let w = w0; w < w1 - 0.01; w += 1) { const a = Math.min(u1, u + 1), b = Math.min(w1, w + 1), q = (x, z) => [x, yAt(x, z) + 0.05, z]; s.quad(q(u, b), q(a, b), q(a, w), q(u, w), color, k); } };
  PAVED.forEach((p) => paved(...p)); // the grass begins where the front paving ends
  for (const [a, b, c, d] of [[-9.34, 15, -9.18, 18.5], [-15.3, 18.4, -9.18, 18.56], [-9.3, 14.94, 11.5, 15.08]]) for (let u = a; u < c - 0.01; u += 2) { const e = Math.min(c, u + 2), y = yAt((u + e) / 2, (b + d) / 2); s.box(u, y - 0.3, b, e, y + 0.085, d, '#bcb7ab', K.stone); }
  for (const [a, b] of FENCES) ironFence(s, [WALL, a], [WALL, b], yAt); ironFence(s, [WALL, GATE[2]], FENCE[0], yAt); FENCE.slice(1).forEach((p, i) => ironFence(s, FENCE[i], p, yAt)); ironGate(s, WALL, ...GATE, yAt);
  ironFence(s, [WALL + 1.1, 5.9], [-7.45, 5.9], yAt); for (let i = 0; i < 6; i++) { const a = WALL + 1.1 + i * 1.14, b = a + 1.14, y0 = yAt(a, 6) + 0.2, y1 = yAt(b, 6) + 0.2; s.quad([a, y0, 5.94], [b, y1, 5.94], [b, y1 + 1.42, 5.94], [a, y0 + 1.42, 5.94], '#2c7a68', K.cloth, [i, 0, i + 1, 0, i + 1, 1, i, 1]); } // green netting on the fence towards next door
  for (const w of [0.1, -6.2]) for (let u = WALL; u < -7.5; u += 1.6) { const e = Math.min(-7.4, u + 1.6), y = yAt((u + e) / 2, w); s.box(u, y - 0.5, w - 0.1, e, y + 1.2, w + 0.1, '#d6d2c8', K.render); s.box(u, y + 1.2, w - 0.14, e, y + 1.27, w + 0.14, '#bcb7ab', K.stone); }
  for (const [a, b] of GATES) { const y = yAt(WALL, (a + b) / 2), g = '#7d868c', wide = b - a > 2; for (const w of [a, b]) s.box(WALL - 0.09, y - 0.4, w - 0.09, WALL + 0.09, y + 1.95, w + 0.09, g, K.paint); for (const w of wide ? [a, b] : [a]) s.box(WALL + 0.1, y + 0.12, w - 0.02, WALL + (wide ? 1.5 : 1.2), y + 1.8, w + 0.02, g, K.paint); } // their grey gates, standing open
  BACK.slice(1).forEach((p, i) => { const q = BACK[i], n = Math.max(1, Math.round(Math.hypot(p[0] - q[0], p[1] - q[1]) / 2.2)), at = (f) => { const u = q[0] + (p[0] - q[0]) * f, w = q[1] + (p[1] - q[1]) * f; return [u, yAt(u, w), w]; }; for (let j = 0; j <= n; j++) { const c = at(j / n); s.rod([c[0], c[1] - 0.3, c[2]], [c[0], c[1] + 1.4, c[2]], 0.045, '#8a7350', K.wood, 6); if (j) { const d = at((j - 1) / n); for (const e of [0.25, 0.6, 0.95, 1.3]) s.rod([d[0], d[1] + e, d[2]], [c[0], c[1] + e, c[2]], 0.007, '#8d9092', K.paint, 3); } } }); // posts and wire round the back: fields beyond it, no road yet
  { const u = 12.6, w = 1.7, y = yAt(u, w), n = 8; s.rod([u, y, w], [u, y + 2.5, w], 0.025, '#e8e4da'); for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832; s.tri([u + Math.cos(b) * 1.3, y + 2.1, w + Math.sin(b) * 1.3], [u + Math.cos(a) * 1.3, y + 2.1, w + Math.sin(a) * 1.3], [u, y + 2.5, w], '#c4302c', K.cloth, [0, 2, 1, 2, 0.5, 3]); } chair(s, 13.6, 2.4, -2.2, y); chair(s, 12.1, 3, 2.8, y); } // the red parasol behind the third villa
  table(s, -10.8, 16.9, 0.1, 0.05); chair(s, -11.5, 17.85, 2.9, 0.05); chair(s, -10.3, 17.9, 3.4, 0.05); chair(s, -11.4, 15.9, 0.2, 0.05); chair(s, -10.1, 15.85, -0.2, 0.05);
  { const u = -16.75, w = -10.2; s.push(u, yAt(u, w), w, Math.PI); fiesta(s); s.pop(); }
  laundry(s, [12.4, 12.6], [17.4, 8.6], 1.95, [[1.5, 1.35, '#f2f0e8'], [0.55, 0.75, '#5f87b5'], [0.5, 0.95, '#3f5276', 'legs'], [0.6, 0.7, '#d9694a'], [1.2, 1.2, '#e9d9a8'], [0.5, 0.6, '#f0eee6']]);
  // canes, posts and a tap for the orto
  for (let i = 0; i < 9; i++) { const u = 14.2 + ORTO[0] + i * 1.88; for (const w of [-4.4 + ORTO[1], 11.6 + ORTO[1]]) { const y = h(...W(u, w)) - gy; s.rod([u, y - 0.2, w], [u, y + 1.05, w], 0.03, '#8a7350', K.wood, 5); if (i) for (const q of [0.35, 0.7, 1]) { const v = u - 1.88, y1 = h(...W(v, w)) - gy; s.rod([v, y1 + q, w], [u, y + q, w], 0.005, '#8d9092', K.paint, 3); } } }
  { const u = 13.4 + ORTO[0], w = 9 + ORTO[1], y = h(...W(u, w)) - gy; s.push(u, y, w); s.lathe([[0, 0.29], [0.86, 0.29], [0.87, 0.3], [0.88, 0.27]], '#3f6f9a', K.paint, 16); s.lathe([[0.8, 0.27], [0.8, 0.001]], '#2f3f3a', K.glass, 14); s.pop(); }
  s.pop();

  // ---- the kitchen garden
  const beds = (kind, w, step, sc, seeds = 3) => { for (let v = 0; v < seeds; v++) { const l = []; for (let u = 15, i = 0; u < 28.6; u += step, i++) if (i % seeds === v) { const [x, z] = W(u + ORTO[0] + (r() - 0.5) * step * 0.2, w + ORTO[1] + (r() - 0.5) * 0.08); l.push(place(x, h(x, z), z, sc * (0.85 + r() * 0.3), r() * 6.28)); } green(kind, l, v); } };
  for (const w of [-3.4, -2.55, -1.7, -0.85]) beds('fava', w, 0.27, 1); for (const w of [0.3, 1.25, 2.2]) beds('tomato', w, 0.5, 1); beds('zucchini', 3.9, 1.1, 1.1); beds('lettuce', 5.3, 0.33, 1.2, 2); beds('lettuce', 5.75, 0.33, 1.1, 2); beds('basil', 6.6, 0.36, 1.15, 2); for (const w of [7.8, 8.5]) beds('fava', w, 0.27, 0.95); beds('sunflower', 10.4, 0.62, 1.05);
  const rnd = (n, f) => Array.from({ length: n }, () => f()).filter(Boolean);
  pots.forEach(([p, k], i) => { p.y += 0; }); green('lemon', pots.filter((p) => p[1] > 1.4).map(([p]) => place(p.x, p.y, p.z, 1.15, p.x))); for (let v = 0; v < 2; v++) green('geranium', pots.filter((p, i) => p[1] <= 1.4 && i % 2 === v).map(([p, k]) => place(p.x, p.y, p.z, k, p.x)), v);
  const along2 = (kind, a, b, step, seeds, sc = 1, off = 0) => { const L2 = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L2 / step)), yaw = -Math.atan2(b[1] - a[1], b[0] - a[0]); for (let v = 0; v < seeds; v++) green(kind, Array.from({ length: n }, (_, i) => i).filter((i) => (i * 7 + (i >> 2)) % seeds === v).map((i) => { const f = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f; return place(x, h(x, z) - 0.05, z, sc * (0.97 + r() * 0.06), yaw + (r() < 0.5 ? Math.PI : 0)); }), v + off); };
  for (const [a, b] of HEDGES) along2('hedge', W(WALL + 0.55, a), W(WALL + 0.55, b), 1.1, 2); along2('jasmine', W(WALL + 0.5, 18.1), W(WALL + 0.5, 19.4), 1, 2); along2('jasmine', W(-14.6, 19.2), W(-12.2, 19.2), 1, 2); along2('jasmine', W(4.6, 19.2), W(8.6, 19.1), 0.95, 2);
  { const at = (l) => l.map(([u, w, y, k, a]) => { const [x, z] = W(u, w); return place(x, gy + y, z, k, a - TH); }); green('rose', at([[-10.4, 12, 0.2, 1.12, 0]])); green('daisy', at([[-11.4, 12.85, 0.3, 1, 0], [-10.7, 12.9, 0.3, 0.8, 2.6]])); green('geranium', at([[-11.2, 9.6, 0.2, 1.2, 0], [-10.4, 9.3, 0.2, 1.1, 2]]), 1); }
  green('mandarin', [W(-2.9, 16.7)].map(([x, z]) => place(x, h(x, z), z, 1.05, 0.6))); green('lemontree', [W(6.4, 16.9)].map(([x, z]) => place(x, h(x, z), z, 1.1, 2.1)));
  green('oleander', [[12, 16.6]].map(([u, w]) => { const [x, z] = W(u, w); return place(x, h(x, z), z, 0.95 + r() * 0.3, r() * 6); })); green('rosemary', [[-13.9, 8.6], [-13.2, 18.95], [10.6, 15.7]].map(([u, w]) => { const [x, z] = W(u, w); return place(x, h(x, z), z, 1.1, r() * 6); }));
  { const l = [[33, 14], [20, -4.6]].map(([u, w]) => { const [x, z] = W(u, w); return place(x, h(x, z), z, 1.15, r() * 6); }); green('pear', l); }
  // the tall clipped cypress hedges on the right-hand side as you walk down
  { const N0 = land.scene.north, L0 = [...land.scene.lane].reverse(), side = (P, off, z0, z1) => { for (let i = 0; i < P.length - 1; i++) { let [a, b] = P[i], [c, d] = P[i + 1]; if (b < z1 || d > z0) continue; const q = Math.hypot(c - a, d - b), nx = -(d - b) / q, nz = (c - a) / q, cl = (t) => clamp((t - b) / (d - b)), f0 = cl(z0), f1 = cl(z1), p = (f) => [a + (c - a) * f + nx * off, b + (d - b) * f + nz * off]; along2('cyhedge', p(f0), p(f1), 1.15, 3); const A = p(f0), B = p(f1), o = [nx * 0.42, nz * 0.42]; if (f0 !== f1) solids.push([[A[0] - o[0], A[1] - o[1]], [B[0] - o[0], B[1] - o[1]], [B[0] + o[0], B[1] + o[1]], [A[0] + o[0], A[1] + o[1]]]); } }; side(L0, 4.3, -50, -112); side(N0, 3.5, -838, -874); }

  // ---- hens and tools by the shed, an Ape in the shade
  { const [x, z] = [16.5, -25]; near.push(x, h(x, z), z, 2.6); ape(near); near.pop(); const c = Math.cos(2.6), q = Math.sin(2.6), part = (a, b, top) => solids.push(block([[-0.62, a], [0.62, a], [0.62, b], [-0.62, b]].map(([m, n]) => [x + m * c + n * q, z - m * q + n * c]), h(x, z) + top)); part(-1.37, 0.08, 0.9); part(0.08, 1.26, 1.54); }

  // ---- the lane: poles and wires on its east side, wild verges
  const line = [...land.scene.lane].reverse().slice(5).concat(land.scene.north), pts = []; { let acc = 20; for (let i = 0; i < line.length - 1; i++) { const [a, b] = line[i], [c, d] = line[i + 1], len = Math.hypot(c - a, d - b); while (acc < len) { const f = acc / len; pts.push([a + (c - a) * f, b + (d - b) * f, (c - a) / len, (d - b) / len]); acc += 38; } acc -= len; } }
  let prev = null; pts.filter(([, z]) => z > -815).forEach(([x, z, dx, dz], i) => { const X = x + dz * -3.1, Z = z + dx * 3.1, y = h(X, Z), yaw = Math.atan2(-dz * -1, dx * -1); lamp(near, X, y, Z, Math.atan2(dz, -dx), i % 2 === 0); solids.push(round(X, Z, 0.09)); const e = [X, y + 6.7, Z]; if (prev) wire(near, prev, e, 0.7); prev = e; });
  { const [x, z] = W(WALL - 0.5, 20.3), y = h(x, z); lamp(near, x, y, z, 0, false); solids.push(round(x, z, 0.09)); const [a, b] = W(-7, 8); wire(near, [x, y + 6.7, z], [a, gy + 7, b], 0.4); }
  const verge = (n, spread, from = 0, to = 1) => rnd(n, () => { const i = Math.floor((from + r() * (to - from)) * (line.length - 1)), [a, b] = line[i], [c, d] = line[i + 1], f = r(), len = Math.hypot(c - a, d - b), q = (r() < 0.5 ? -1 : 1) * (2.7 + r() * spread), x = a + (c - a) * f - ((d - b) / len) * q, z = b + (d - b) * f + ((c - a) / len) * q, [u, w] = L(x, z); if (u > WALL - 0.4 && u < 31 && w > -20 && w < 26.5) return null; if (x > 103 && x < 141 && z > -976 && z < -950) return null; return [x, z]; });
  const N1 = land.scene.north, offTrack = ([x, z]) => { if (z > -815) return true; for (let i = 0; i < N1.length - 1; i++) { const [a, b] = N1[i], [c, d] = N1[i + 1]; if (z > b + 3 || z < d - 3) continue; const q = Math.hypot(c - a, d - b), side = (-(d - b) * (x - a) + (c - a) * (z - b)) / q; if (Math.abs(side) < 2.3 || (side > 0 && side < 7 && z > -882 && z < -826)) return false; } return true; };
  const sow = (kind, list, lo, hi, seeds) => { list = list.filter(offTrack); for (let v = 0; v < seeds; v++) green(kind, list.filter((_, i) => i % seeds === v).map(([x, z]) => place(x, h(x, z), z, lo + r() * (hi - lo), r() * 6.28)), v); };
  sow('poppy', verge(1500, 2.6), 0.8, 1.35, 3); sow('fennel', verge(420, 2.2), 0.7, 1.15, 3); sow('reed', [...verge(170, 1.8, 0.72, 1), ...rnd(30, () => [121.4 + r() * 4, -956 + r() * 6]), ...rnd(50, () => [111 + r() * 5, -1000 + r() * 24])], 0.8, 1.2, 3); sow('pear', verge(16, 1.5), 0.8, 1.3, 2);
  // the last stretch, down to the abandoned house: thicket and cane either side, open underfoot
  const N0 = land.scene.north, along = (n, near0, spread, pick, stop = 1) => rnd(n, () => { const t = r() * (N0.length - 3) * stop, i = Math.floor(t), f = t - i, [a, b] = N0[i], [c, d] = N0[i + 1], len = Math.hypot(c - a, d - b), side = pick(), q = near0 + r() * spread, x = a + (c - a) * f - ((d - b) / len) * q * side, z = b + (d - b) * f + ((c - a) / len) * q * side; return (z < -925 && x > 104 + (-925 - z) * 0.45) || (x > 121 && z < -966) || (z < -952 && z > -975 && x > 103) ? null : [x, z]; });
  sow('bush', along(130, 3.4, 2.6, () => (r() < 0.5 ? -1 : 1)), 0.75, 1.35, 3); sow('reed', along(110, 2.7, 1.6, () => (r() < 0.8 ? -1 : 1)), 0.55, 0.95, 3);
  { const P = land.scene.north, C2 = new THREE.CatmullRomCurve3(P.map(([x, z]) => new THREE.Vector3(x, 0, z))), n = 260; let u = 0, prev2 = null; for (let i = 0; i <= n; i++) { const p = C2.getPointAt(i / n), t = C2.getTangentAt(i / n), row = [-1.9, -0.95, 0, 0.95, 1.9].map((q) => { const x = p.x - t.z * q, z = p.z + t.x * q; return [x, h(x, z) + 0.05, z, q]; }); if (prev2) { const v = u + C2.getLength() / n; for (let k = 0; k < 4; k++) { const a = prev2[k], b = prev2[k + 1], c = row[k + 1], d = row[k]; near.quad(a.slice(0, 3), d.slice(0, 3), c.slice(0, 3), b.slice(0, 3), '#fff', K.track, [a[3], u, d[3], v, c[3], v, b[3], u]); } u = v; } prev2 = row; } }
  { const [x, z] = RUIN; ruin(near, x, h(x, z) - 0.1, z, 0.5); solids.push([[x - 6.5, z - 1.5], [x + 5, z - 4], [x + 5.5, z - 1.8], [x - 5, z + 4]]); sow('bush', rnd(46, () => { const a = r() * 13 - 7, b = 2 + r() * 4.5; return [x + a * 0.88 + b * 0.48, z - a * 0.48 + b * 0.88]; }).filter(([X, Z]) => X < 115.6), 0.5, 0.8, 3); }
  { const P = [[187, -1072], [200, -1045], [212, -1018], [222, -995], [233, -955], [237, -922]], near0 = (x, z) => N1.some(([a, b], i) => { const e = N1[i + 1]; if (!e) return false; const t = clamp(((x - a) * (e[0] - a) + (z - b) * (e[1] - b)) / ((e[0] - a) ** 2 + (e[1] - b) ** 2)); return Math.hypot(x - a - (e[0] - a) * t, z - b - (e[1] - b) * t) < 4; }); // the cane belt down in the ditch, a thicket by the track, scrub over the fields to the west
    sow('reed', [...rnd(420, () => { const t = r() * (P.length - 1), i = Math.floor(t), f = t - i; return [P[i][0] + (P[i + 1][0] - P[i][0]) * f + (r() - 0.5) * 9, P[i][1] + (P[i + 1][1] - P[i][1]) * f + (r() - 0.5) * 9]; }), ...rnd(60, () => { const a = r() * 6.28, q = Math.sqrt(r()) * 4.6; return [131 + Math.cos(a) * q, -949.5 + Math.sin(a) * q * 0.8]; })], 0.9, 1.3, 3);
    sow('bush', [...rnd(330, () => { const x = 58 + r() * 58, z = -1024 + r() * 100; return near0(x, z) || Math.hypot(x - RUIN[0], z - RUIN[1]) < 9 || (x > 103 && z < -950 && z > -978) ? null : [x, z]; }), ...rnd(60, () => [137 + r() * 88, -952 - r() * 8 + r() * 2])], 0.7, 1.45, 3); }
  { const { x, z } = gr; sow('bush', rnd(15, () => [x + (r() < 0.62 ? -4 + r() * 3 : 1.4 + r() * 3.2), z + 5 + r() * 0.8]), 0.22, 0.4, 2); }
  sow('poppy', rnd(900, () => { const x = -75 + r() * 60, z = -120 + r() * 130, [u] = L(x, z); return u < -21 ? [x, z] : null; }), 0.8, 1.4, 3); // the grove across the lane
  sow('poppy', rnd(260, () => [96 + r() * 26, -975 + r() * 30]), 0.8, 1.3, 2);
  // Seen from the other places, San Sisto is only its plain walls and roofs.
  { const c = new Solid(); c.push(0, gy, 0, -TH); for (const b of BAYS) c.box(b[0], -1.6, b[1], b[2], 9, b[3], '#d3d0c8', K.render); c.pop(); stand.p.push(); root.standIn = new THREE.Group(); root.standIn.add(stand.mesh(false), c.mesh(false)); }
  for (const q of [near, s]) root.add(q.mesh()); root.always = far.mesh(false); root.solids = solids; root.gy = gy; root.grancia = gr; return root;
}
