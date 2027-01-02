// Everything that grows: olives, figs, stone pines, cypresses, oaks, and the kitchen garden.
import * as THREE from 'three';
import { mat } from './glsl.js';
import { rng, noise2, clamp } from './noise.js';

const nrm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const rgb = (h) => new THREE.Color(h).toArray();
export const CELL = { olive: 0, broad: 1, fig: 2, pine: 3, cypress: 4, vine: 5, bean: 6, reed: 7 };

// Collects triangles. aData = kind (0 bark, 1 leaf, 2 plain), shade from neighbours, how much it stirs in wind.
export class Build {
  p = []; n = []; u = []; a = []; c = []; i = [];
  v(p, n, u, v, type, ao, sway, col) { this.p.push(...p); this.n.push(...n); this.u.push(u, v); this.a.push(type, ao, sway); this.c.push(...col); return this.p.length / 3 - 1; }
  quad(c, r, up, n, cell, ao, sway, col, nf) {
    const cx = cell % 4, cy = 1 - (cell >> 2);
    const k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => { const p = [0, 1, 2].map((q) => c[q] + r[q] * s + up[q] * t); return this.v(p, nf ? nf(p) : n, (cx + s * 0.49 + 0.5) / 4, (cy + t * 0.49 + 0.5) / 2, 1, typeof ao === 'function' ? ao(p) : ao, sway, col); });
    this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]);
  }
  // A limb through a list of points [x, y, z, radius], knotted if asked.
  limb(pts, col, sides = 7, knot = 0, type = 0, sway = 0.3) {
    const s = this.p.length / 3, n = sides, R = pts.length; let len = 0;
    for (let j = 0; j < R; j++) {
      const q = pts[j], a = pts[Math.max(0, j - 1)], b = pts[Math.min(R - 1, j + 1)], d = nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); if (j) len += Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]);
      const e = nrm(Math.abs(d[1]) > 0.9 ? [1 - d[0] * d[0], -d[0] * d[1], -d[0] * d[2]] : [d[2], 0, -d[0]]), f = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]];
      for (let i = 0; i <= n; i++) { const t = ((i % n) / n) * 6.2832, r = q[3] * (1 + knot * (0.5 * Math.sin(t * 3 + len * 2.6) + 0.7 * noise2(t * 0.9 + 3, len * 1.6 + 5) * Math.sin(t / 2))), o = [0, 1, 2].map((k) => e[k] * Math.cos(t) + f[k] * Math.sin(t)); this.v([q[0] + o[0] * r, q[1] + o[1] * r, q[2] + o[2] * r], o, i / n, len, type, 0.55 + 0.4 * Math.min(1, len / 1.5), sway * (j / (R - 1)), col); }
    }
    for (let j = 0; j < R - 1; j++) for (let i = 0; i < n; i++) { const k = s + j * (n + 1) + i, l = k + n + 1; this.i.push(k, k + 1, l, k + 1, l + 1, l); }
  }
  ball(c, r, col, ao = 1, sway = 0.5, seg = 6) {
    const s = this.p.length / 3, m = Math.max(3, seg - 2), R = Array.isArray(r) ? r : [r, r, r];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= seg; i++) { const a = (j / m) * Math.PI, b = (i / seg) * 6.2832, d = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]; this.v(d.map((x, k) => c[k] + x * R[k]), nrm(d.map((x, k) => x / R[k])), 0, 0, 2, ao, sway, col); }
    for (let j = 0; j < m; j++) for (let i = 0; i < seg; i++) { const k = s + j * (seg + 1) + i, l = k + seg + 1; this.i.push(k, k + 1, l, k + 1, l + 1, l); }
  }
  // Leaf cards spread over soft balls [x, y, z, radius, squash]; normals follow the crown, so it shades as one mass.
  blobs(r, list, cards, size, cell, col, col2, fill = 0.78) {
    const cy = list.reduce((s, c) => s + c[1], 0) / list.length, top = Math.max(...list.map((c) => c[1] + c[3])), bot = Math.min(...list.map((c) => c[1] - c[3]));
    for (const [x, y, z, R, sq = 0.8] of list) for (let i = 0; i < cards; i++) {
      const h = 1 - (2 * (i + 0.5)) / cards, a = i * 2.39996 + r(), q = Math.sqrt(1 - h * h), d = [q * Math.cos(a), h, q * Math.sin(a)], f = fill * (0.8 + 0.4 * r());
      const c = [x + d[0] * R * f, y + d[1] * R * f * sq, z + d[2] * R * f], t = nrm([d[2] + r() - 0.5, r() - 0.5, -d[0] + r() - 0.5]), o = nrm([d[0] + r() * 0.8 - 0.4, d[1] + r() * 0.8 - 0.4, d[2] + r() * 0.8 - 0.4]);
      const w = nrm([o[1] * t[2] - o[2] * t[1], o[2] * t[0] - o[0] * t[2], o[0] * t[1] - o[1] * t[0]]), S = size * R * (0.8 + r() * 0.4), m = r();
      this.quad(c, t.map((k) => k * S), w.map((k) => k * S), null, cell, (p) => 0.42 + 0.58 * clamp((p[1] - bot) / (top - bot)), 1, col.map((v, k) => v + (col2[k] - v) * m), (p) => nrm([(p[0] - x) / R + p[0] * 0.12, ((p[1] - y) / R) * 0.9 + (p[1] - cy) * 0.12 + 0.25, (p[2] - z) / R + p[2] * 0.12]));
    }
  }
  done() {
    const g = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute; g.setAttribute('position', new F(this.p, 3)); g.setAttribute('normal', new F(this.n, 3)); g.setAttribute('uv', new F(this.u, 2)); g.setAttribute('aData', new F(this.a, 3)); g.setAttribute('aCol', new F(this.c, 3)); g.setIndex(this.i); return g;
  }
}

const V = /* glsl */ `
attribute vec3 aData,aCol; varying vec3 vP,vN,vA,vC; varying vec2 vU; varying float vR,vY;
void main(){
  vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vec2 o=instanceMatrix[3].xz; vR=hash(o); vY=position.y;
  float g=gust(o), y=max(position.y,0.);
  w.xz+=uWindDir*uWind*(min(y*y*.0035,.5)*(g*1.6-.2+.25*sin(uTime*1.5+vR*20.)));
  if(aData.x>.5) w.xyz+=.045*aData.z*uWind*(.4+g)*vec3(sin(uTime*3.1+w.x*2.+w.y),sin(uTime*2.6+w.z*2.3),cos(uTime*2.9+w.y*2.1));
  vP=w.xyz; vN=normalize(mat3(instanceMatrix)*normal); vA=aData; vU=uv; vC=aCol;
  #ifdef USE_INSTANCING_COLOR
  vC*=instanceColor;
  #endif
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const F = /* glsl */ `
varying vec3 vP,vN,vA,vC; varying vec2 vU; varying float vR,vY;
void main(){
  vec3 c=vC,V=normalize(cameraPosition-vP),n=normalize(vN); float tr=0.,d=distance(cameraPosition,vP);
  if(vA.x>1.5){ c*=.9+.2*texture2D(tNoise,vP.xz*1.7).r; tr=.25; }
  else if(vA.x>.5){
    vec4 t=texture2D(tLeaf,vU); if(t.a<mix(.45,.16,smoothstep(25.,200.,d))) discard;
    c*=mix(.86,1.16,vR); c*=mix(1.,.5+t.r*.7,mix(.9,.35,uToon)); tr=.6; n=normalize(n+(t.r-.65)*.4);
    // The wind turns olive leaves over and shows their silver side.
    c=mix(c,vec3(dot(c,vec3(.33)))*1.5,uOlive*.5*smoothstep(.45,.8,gust(vP.xz*2.+vP.y)));
  } else {
    vec4 a=texture2D(tNoise,vec2(vU.x*2.,vU.y*.13+vR)),b=texture2D(tNoise,vec2(vU.x*4.+a.r*.25,vU.y*.5+vR)); float plate=smoothstep(.36,.58,a.g*.55+b.g*.45),near=1.-smoothstep(15.,70.,d);
    n=normalize(mix(n,bump(n,vP,plate*.03+b.r*.02,1.),near)); c*=mix(vec3(.5,.47,.5),mix(vec3(1.),vec3(1.35,1.3,1.2),b.r),plate);
  }
  float under=1.; float sh=terrShadow(vP)*cloudShadow(vP)*mapShadow(vP,.5);
  gl_FragColor=vec4(fogged(shade(c,n,V,sh,vA.y,tr*vA.y),vP),1.);
}`;
const S = /* glsl */ `varying vec3 vP,vN,vA,vC; varying vec2 vU; varying float vR,vY;
void main(){ if(vA.x>.5&&vA.x<1.5&&texture2D(tLeaf,vU).a<.4) discard; gl_FragColor=vec4((uShadowM*vec4(vP,1.)).z,0.,0.,1.); }`;
export function leafy(olive = 0) {
  const o = { side: THREE.DoubleSide, vertexShader: V, uniforms: { uOlive: { value: olive } } };
  return { m: mat({ ...o, fragmentShader: 'uniform float uOlive;\n' + F }), s: mat({ ...o, fragmentShader: S }) };
}

const C = { olA: rgb('#76875a'), olB: rgb('#a3ad80'), olBark: rgb('#8d8371'), oakA: rgb('#4f6b2c'), oakB: rgb('#84903f'), bark: rgb('#6b5b4a'), pineA: rgb('#3c5f2a'), pineB: rgb('#6b8638'), pineBark: rgb('#8a5a40'), cyA: rgb('#24402a'), cyB: rgb('#3f5a34'), firBark: rgb('#a0968a'), firA: rgb('#2f4a30'), firB: rgb('#62794a'), figA: rgb('#4c7a2e'), figB: rgb('#86a044'), figBark: rgb('#a39c8e') };
export const TREES = ['olive', 'oak', 'pine', 'cypress', 'fig', 'fir', 'palm'];
// A feather of a palm: narrow sprays along a bending rib.
function frond(b, x, y, z, a, len, rise, col, n = 5, w = 0.34) { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < n; i++) { const f = (i + 0.6) / n, q = f * len, h = y + rise * Math.sin(f * 2.3) - f * f * len * 0.55, sl = rise * 2.3 * Math.cos(f * 2.3) / len - f * 1.1, L = len / n * 0.78; b.quad([x + c * q, h, z + s * q], [c * L, sl * L, s * L], [-s * w * (1.15 - f * 0.7), 0.05, c * w * (1.15 - f * 0.7)], nrm([c * -sl * 0.4, 1, s * -sl * 0.4]), CELL.olive, 0.6 + 0.4 * f, 1.2, col); } }
// lod 0 is for standing under, 1 for the middle distance, 2 for the far fields.
export function treeGeo(kind, lod, seed = 0) {
  const b = new Build(), r = rng(kind.length * 37 + kind.charCodeAt(0) + seed * 101), sd = [9, 6, 3][lod], n = (a, m, l) => [a, m, l][lod], sz = (a, m, l) => [a, m, l][lod];
  if (kind === 'olive') { // old, hollow-hearted, pruned open like a bowl
    if (lod < 2) {
      b.limb([[0, -0.4, 0, 0.5], [0.03, 0.12, 0, 0.36], [0.1, 0.6, 0.04, 0.25], [0.02, 1.1, 0.1, 0.24]], C.olBark, sd, lod ? 0 : 0.42);
      for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.5 + r() * 0.7, c = Math.cos(a), s = Math.sin(a), k = 0.75 + r() * 0.4; b.limb([[c * 0.05 + 0.02, 0.85, s * 0.05 + 0.08, 0.17], [c * 0.42 * k, 1.5, s * 0.42 * k + 0.08, 0.12], [c * 0.72 * k, 2.1 + r() * 0.2, s * 0.9 * k, 0.08], [c * 1.15 * k, 2.9 + r() * 0.4, s * 1.15 * k, 0.03]], C.olBark, lod ? 4 : 6, lod ? 0 : 0.25); if (!lod) b.limb([[c * 0.42 * k, 1.5, s * 0.42 * k + 0.08, 0.07], [c * 0.9 * k - s * 0.4, 2, s * 0.9 * k + c * 0.4, 0.045], [c * 1.4 * k - s * 0.5, 2.5, s * 1.4 * k + c * 0.5, 0.015]], C.olBark, 5, 0.1); }
    }
    const L = lod === 2 ? [[0, 2.7, 0, 1.75, 0.78]] : []; if (lod < 2) for (let i = 0; i < 9; i++) { const a = i * 2.4 + r() * 0.5, q = i < 6 ? 1.1 + r() * 0.35 : 0.35 + r() * 0.4; L.push([Math.cos(a) * q, i < 6 ? 2.25 + r() * 0.75 : 3.25 + r() * 0.4, Math.sin(a) * q, 0.72 + r() * 0.3, 0.82]); }
    b.blobs(r, L, n(34, 8, 7), sz(0.42, 0.85, 0.95), CELL.olive, C.olA, C.olB, lod === 2 ? 0.6 : 0.85);
    if (!lod) for (let i = 0; i < 40; i++) { const q = L[(r() * L.length) | 0], a = r() * 6.28; b.ball([q[0] + Math.cos(a) * q[3] * 0.9, q[1] - r() * 0.4, q[2] + Math.sin(a) * q[3] * 0.9], [0.013, 0.018, 0.013], rgb('#7f9440'), 0.8, 1, 4); }
  } else if (kind === 'oak') {
    if (lod < 2) { b.limb([[0, -0.5, 0, 0.42], [0, 0.2, 0, 0.28], [0.1, 1.4, 0, 0.22], [0.15, 3, 0.1, 0.16]], C.bark, sd, 0.1); for (let i = 0; i < 4; i++) { const a = i * 1.6 + r(); b.limb([[0.1, 1.7 + i * 0.25, 0, 0.12], [Math.cos(a) * 0.9, 2.7 + r() * 0.4, Math.sin(a) * 0.9, 0.07], [Math.cos(a) * 1.7, 3.6 + r(), Math.sin(a) * 1.7, 0.02]], C.bark, 5, 0); } }
    const L = lod === 2 ? [[0, 3.9, 0, 2.5, 0.9]] : [[0, 5.3, 0, 1.6]]; if (lod < 2) for (let i = 0; i < 7; i++) { const a = i * 0.9 + r() * 0.3; L.push([Math.cos(a) * (1.3 + r() * 0.3), 3.1 + (i % 3) * 0.75, Math.sin(a) * (1.3 + r() * 0.3), 1.25 + r() * 0.25]); }
    b.blobs(r, L, n(34, 9, 8), sz(0.42, 0.8, 0.9), CELL.broad, C.oakA, C.oakB, lod === 2 ? 0.62 : 0.8);
  } else if (kind === 'pine') { // Pinus pinea: a bare mast and a parasol
    b.limb([[0, -0.5, 0, 0.42], [0.05, 0.4, 0, 0.32], [0.25, 3.2, 0.1, 0.26], [0.1, 6.2, 0.2, 0.2], [0.1, 7, 0.2, 0.13]], C.pineBark, sd, lod ? 0 : 0.08);
    if (lod < 2) for (let i = 0; i < 7; i++) { const a = i * 0.9; b.limb([[0.12, 5.4 + (i % 3) * 0.35, 0.2, 0.12], [Math.cos(a) * 1.3, 6.5, Math.sin(a) * 1.3, 0.08], [Math.cos(a) * 2.5, 7.6, Math.sin(a) * 2.5, 0.03]], C.pineBark, 5, 0); }
    const L = lod === 2 ? [[0, 8, 0, 3.4, 0.36]] : [[0, 8.5, 0, 1.8, 0.45]]; if (lod < 2) for (let i = 0; i < 9; i++) { const a = i * 0.698; L.push([Math.cos(a) * 2.25, 7.95 + r() * 0.3, Math.sin(a) * 2.25, 1.4 + r() * 0.3, 0.5]); }
    b.blobs(r, L, n(30, 8, 9), sz(0.45, 0.8, 0.8), CELL.pine, C.pineA, C.pineB, lod === 2 ? 0.7 : 0.8);
  } else if (kind === 'cypress') {
    b.limb([[0, -0.4, 0, 0.16], [0, 1.2, 0, 0.12]], C.bark, sd > 5 ? 6 : 3);
    const L = [], T = [11, 7, 3][lod]; for (let i = 0; i < T; i++) { const f = i / (T - 1); L.push([(r() - 0.5) * 0.1, 0.9 + f * 7.6, (r() - 0.5) * 0.1, 0.35 + 0.62 * Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.22 + f * 0.75)), 0.8), lod === 2 ? 2.4 : 1.5]); }
    b.blobs(r, L, n(20, 9, 5), sz(0.62, 0.9, 1.5), CELL.cypress, C.cyA, C.cyB, 0.6);
  } else if (kind === 'fir') { // the two big firs by the gate: drooping tiers on a bare pale trunk
    b.limb([[0, -0.4, 0, 0.25], [0.02, 0.5, 0, 0.2], [0, 2.4, 0.02, 0.17], [0, 5.5, 0, 0.09], [0, 9.3, 0, 0.02]], C.firBark, sd > 5 ? 9 : 3, 0.06); const T = [22, 11, 4][lod];
    for (let i = 0; i < T; i++) { const f = i / (T - 1), y = 2.55 + f * 6.6, R = (2.1 * Math.pow(1 - f, 0.8) * Math.min(1, 0.72 + f * 2.5) + 0.12) * (0.84 + r() * 0.3), m = Math.max(3, Math.round(R * n(7.5, 4.5, 3))); for (let k = 0; k < m; k++) { const a = (k / m) * 6.283 + i * 1.9 + r() * 0.3, c = Math.cos(a), s = Math.sin(a), q = R * (0.85 + r() * 0.3); if (lod < 1) b.limb([[0, y, 0, 0.03], [c * q * 0.8, y - q * 0.16, s * q * 0.8, 0.008]], C.bark, 3); for (let e = 0; e < n(4, 2, 1); e++) { const g = n(0.3 + e * 0.24, 0.4 + e * 0.42, 0.6) * q, w = n(0.3, 0.5, 0.9) * (0.55 + 0.45 * q); b.quad([c * g, y - g * 0.2 + r() * 0.08, s * g], [-s * w, (r() - 0.5) * 0.1, c * w], [c * w * 0.85, -0.2 * w, s * w * 0.85], null, CELL.pine, 0.35 + 0.65 * clamp(g / R) * (0.6 + 0.4 * f), 0.8, C.firA.map((v, j) => v + (C.firB[j] - v) * r()), () => nrm([c * 0.75, 0.75, s * 0.75])); } } }
  } else if (kind === 'palm') { // the date palms of the promenade and the Piazza
    const K0 = []; for (let i = 0; i < n(13, 6, 3); i++) { const f = i / (n(13, 6, 3) - 1); K0.push([Math.sin(f * 2) * 0.12, -0.3 + f * 4.9, 0, 0.27 - f * 0.05 + (i % 2) * n(0.025, 0.01, 0)]); } b.limb(K0, rgb('#8d7a60'), sd, 0); const N = n(46, 26, 13); for (let i = 0; i < N; i++) { const f = i / N; frond(b, 0.11, 4.55, 0, i * 2.4, 2.5 - f * 0.4, 1.9 - f * 2.2, rgb(f > 0.86 ? '#a08a52' : r() < 0.5 ? '#54743a' : '#748f4a'), n(6, 4, 2), n(0.3, 0.36, 0.5)); }
  } else if (kind === 'fig') { // wide and low, grey limbs from the base, big hand-shaped leaves
    if (lod < 2) for (let i = 0; i < 6; i++) { const a = i * 1.05 + r() * 0.4, c = Math.cos(a), s = Math.sin(a); b.limb([[c * 0.06, -0.3, s * 0.06, 0.17], [c * 0.35, 0.6, s * 0.35, 0.12], [c * 0.95, 1.4 + r() * 0.3, s * 0.95, 0.085], [c * 1.5, 2.2 + r() * 0.5, s * 1.5, 0.03]], C.figBark, lod ? 4 : 7, 0.05); if (!lod) b.limb([[c * 0.6, 1, s * 0.6, 0.07], [c * 0.8 - s * 0.6, 1.9, s * 0.8 + c * 0.6, 0.045], [c - s * 0.8, 2.8, s + c * 0.8, 0.02]], C.figBark, 5, 0.05); }
    const L = lod === 2 ? [[0, 1.9, 0, 1.9, 0.75]] : [[0, 2.7, 0, 1.05]]; if (lod < 2) for (let i = 0; i < 8; i++) { const a = i * 0.785 + r() * 0.3; L.push([Math.cos(a) * 1.35, 1.55 + (i % 2) * 0.65, Math.sin(a) * 1.35, 0.85 + r() * 0.25]); }
    b.blobs(r, L, n(26, 8, 8), sz(0.42, 0.75, 0.9), CELL.fig, C.figA, C.figB, 0.9);
    if (!lod) for (let i = 0; i < 46; i++) { const a = r() * 6.28, q = 1.1 + r() * 1.1, y = 1 + r() * 1.6; b.ball([Math.cos(a) * q, y, Math.sin(a) * q], [0.026, 0.034, 0.026], rgb(r() < 0.3 ? '#5b3a55' : '#86984a'), 0.85, 1, 6); }
  }
  return b.done();
}

// ---- The orto -------------------------------------------------------------------------
export function cropGeo(kind, seed = 0) {
  const b = new Build(), r = rng(seed * 17 + kind.length * 5 + kind.charCodeAt(0)), up = (a, t) => nrm([Math.cos(a) * t, 1, Math.sin(a) * t]);
  const stalk = (x, z, a, lean, h, rad, col, k = 4) => { const p = []; for (let i = 0; i <= k; i++) { const f = i / k; p.push([x + Math.cos(a) * lean * f * f, h * f - (i ? 0 : 0.05), z + Math.sin(a) * lean * f * f, rad * (1 - f * 0.6)]); } b.limb(p, col, 4, 0, 2, 0.6); return (f) => [x + Math.cos(a) * lean * f * f, h * f, z + Math.sin(a) * lean * f * f]; };
  const leaf = (c, a, s, cell, col, tilt = 0.7) => { const d = [Math.cos(a), 0, Math.sin(a)], u = nrm([d[0], tilt, d[2]]); b.quad([c[0] + u[0] * s, c[1] + u[1] * s, c[2] + u[2] * s], [-d[2] * s, 0, d[0] * s], u.map((v) => v * s), nrm([-d[0] * tilt, 1, -d[2] * tilt]), cell, 0.55 + 0.45 * clamp(c[1] / 0.7), 1, col); };
  if (kind === 'fava') { // Vicia faba: square upright stems, blue-green leaflets in pairs, pods held up against the stem
    for (let s = 0; s < 5; s++) {
      const a = s * 1.26 + r(), h = 0.72 + r() * 0.3, at = stalk(Math.cos(a) * 0.05, Math.sin(a) * 0.05, a, 0.16 + r() * 0.1, h, 0.011, rgb('#8c9a5e'));
      for (let i = 0; i < 11; i++) {
        const f = 0.1 + i * 0.085, p = at(f), q = i * 2.6 + a, old = f < 0.3;
        leaf(p, q, 0.085 + 0.03 * Math.sin(f * 3), CELL.bean, rgb(old ? '#a39a52' : r() < 0.5 ? '#6f8f60' : '#86a26c'), 0.55 + f * 0.5);
        if (i > 1 && i < 8) for (let k = 0; k < 2; k++) { const e = q + 1.2 + k * 0.9, l = 0.06 + r() * 0.05, x = p[0] + Math.cos(e) * 0.018, z = p[2] + Math.sin(e) * 0.018; b.limb([[x, p[1], z, 0.004], [x + Math.cos(e) * 0.02, p[1] + l * 0.35, z + Math.sin(e) * 0.02, 0.0105], [x + Math.cos(e) * 0.03, p[1] + l, z + Math.sin(e) * 0.03, 0.0105], [x + Math.cos(e) * 0.028, p[1] + l * 1.5, z + Math.sin(e) * 0.028, 0.002]], rgb(i < 4 && r() < 0.6 ? '#3f3a26' : '#8fae55'), 5, 0, 2); }
        if (i > 7) for (let k = 0; k < 3; k++) { const e = q + k; b.ball([p[0] + Math.cos(e) * 0.025, p[1] + 0.015, p[2] + Math.sin(e) * 0.025], [0.011, 0.015, 0.011], rgb('#efe9e2'), 1, 1, 4); b.ball([p[0] + Math.cos(e) * 0.034, p[1] + 0.013, p[2] + Math.sin(e) * 0.034], 0.005, rgb('#1d1420'), 1, 1, 4); }
      }
    }
  } else if (kind === 'tomato') { // tied up canes
    b.limb([[0, -0.1, 0, 0.012], [0.02, 1.75, 0, 0.009]], rgb('#c2a566'), 5, 0, 2, 0); const at = stalk(0.02, 0.02, 1, 0.04, 1.45, 0.012, rgb('#6c8a45'));
    for (let i = 0; i < 17; i++) { const f = 0.1 + i * 0.053; leaf(at(f), i * 2.4, 0.15 - f * 0.05, CELL.vine, rgb(r() < 0.5 ? '#4f7a33' : '#6b9142'), 0.25); }
    for (let i = 0; i < 13; i++) { const f = 0.12 + r() * 0.65, a = r() * 6.28, p = at(f); b.ball([p[0] + Math.cos(a) * 0.08, p[1], p[2] + Math.sin(a) * 0.08], [0.027, 0.036, 0.027], rgb(f < 0.4 ? '#c8331c' : r() < 0.4 ? '#d9772c' : '#93a548'), 0.9, 0.6); }
  } else if (kind === 'zucchini') {
    for (let i = 0; i < 11; i++) { const a = i * 2.4, l = 0.22 + r() * 0.22, p = [Math.cos(a) * l, 0.2 + r() * 0.2, Math.sin(a) * l]; b.limb([[0, 0, 0, 0.013], [p[0] * 0.6, p[1] * 0.8, p[2] * 0.6, 0.01], [...p, 0.007]], rgb('#8fae5c'), 4, 0, 2); leaf(p, a, 0.18, CELL.vine, rgb('#557a38'), 0.12); }
    for (let i = 0; i < 4; i++) { const a = i * 1.7; b.ball([Math.cos(a) * 0.16, 0.13, Math.sin(a) * 0.16], [0.035, 0.05, 0.035], rgb('#efa722'), 1, 0.4); b.limb([[Math.cos(a) * 0.1, 0.05, Math.sin(a) * 0.1, 0.02], [Math.cos(a) * 0.32, 0.04, Math.sin(a) * 0.32, 0.028]], rgb('#3f6328'), 6, 0, 2, 0); }
  } else if (kind === 'lettuce') { for (let i = 0; i < 14; i++) leaf([0, 0.01, 0], i * 2.4, 0.05 + i * 0.004, CELL.broad, rgb(i % 3 ? '#86ad48' : '#a3bf5e'), 1.6 - i * 0.09);
  } else if (kind === 'basil') { for (let i = 0; i < 26; i++) { const a = i * 2.4, f = Math.sqrt(i / 26); leaf([Math.cos(a) * 0.09 * f, 0.1 + 0.16 * (1 - f * f), Math.sin(a) * 0.09 * f], a, 0.045, CELL.broad, rgb('#4f8a35'), 0.5); }
  } else if (kind === 'poppy') { for (let s = 0; s < 3; s++) { const a = s * 2.1 + r(), h = 0.34 + r() * 0.2, at = stalk(Math.cos(a) * 0.07, Math.sin(a) * 0.07, a, 0.06, h, 0.004, rgb('#7d8a50'), 3), p = at(1); for (let k = 0; k < 4; k++) { const e = k * 1.57 + r() * 0.3; b.ball([p[0] + Math.cos(e) * 0.015, p[1] + 0.012, p[2] + Math.sin(e) * 0.015], [0.021, 0.018, 0.021], rgb(k % 2 ? '#dc2410' : '#c51c0c'), 1, 1, 7); } b.ball([p[0], p[1] + 0.027, p[2]], 0.009, rgb('#1b1512'), 1, 1, 4); }
  } else if (kind === 'fennel') { // the tall wild fennel of Abruzzo roadsides
    for (let s = 0; s < 3; s++) { const a = s * 2.1 + r(), h = 1.1 + r() * 0.6, at = stalk(0, 0, a, 0.3, h, 0.011, rgb('#93a35c'), 4); for (let i = 1; i < 7; i++) leaf(at(i * 0.11), i * 2.4, 0.13, CELL.pine, rgb('#7f9a4c'), 0.8); for (let k = 0; k < 9; k++) { const e = k * 0.7, p = at(1), q = k ? 0.075 : 0; b.ball([p[0] + Math.cos(e) * q, p[1] + 0.03 - q * 0.2, p[2] + Math.sin(e) * q], [0.024, 0.008, 0.024], rgb('#d9bf3a'), 1, 1, 5); } }
  } else if (kind === 'reed') { // Arundo donax, thick along ditches and beside the old grancia
    for (let s = 0; s < 8; s++) { const a = s * 2.4, q = 0.12 * Math.sqrt(s), h = 2.6 + r() * 1.4, at = stalk(Math.cos(a) * q, Math.sin(a) * q, a, 0.4, h, 0.014, rgb('#a7a765'), 4); for (let i = 1; i < 9; i++) leaf(at(i * 0.115), i * 2.7 + s, 0.27, CELL.reed, rgb(r() < 0.3 ? '#b3a864' : '#86984d'), 0.9); if (s % 2) b.ball([at(1)[0], h + 0.15, at(1)[2]], [0.032, 0.25, 0.032], rgb('#b7a27c'), 1, 1.2, 6); }
  } else if (kind === 'pear') { // fico d'India
    const pad = (x, y, z, a, t, s, d) => { const c = [x + Math.sin(t) * Math.cos(a) * s, y + Math.cos(t) * s, z + Math.sin(t) * Math.sin(a) * s]; b.ball(c, [s * 0.62, s, s * 0.62].map((v, k) => (k === 1 ? v : v * (k ? 0.45 : 1))), rgb(r() < 0.5 ? '#6f8f52' : '#7f9a58'), 0.6 + 0.4 * clamp(y / 1.2), 0, 9); if (d > 0) for (let k = 0; k < 2; k++) pad(x + (c[0] - x) * 1.8, y + (c[1] - y) * 1.8, z + (c[2] - z) * 1.8, a + (r() - 0.5) * 2.4 + k * 2.6, 0.25 + r() * 0.55, s * 0.9, d - 1); else for (let k = 0; k < 3; k++) b.ball([x + (c[0] - x) * 2 + (k - 1) * 0.05, y + (c[1] - y) * 2, z + (c[2] - z) * 2], [0.02, 0.035, 0.02], rgb('#d96a34'), 1, 0, 5); };
    for (let i = 0; i < 4; i++) pad(Math.cos(i * 1.6) * 0.25, 0, Math.sin(i * 1.6) * 0.25, i * 1.6, 0.25, 0.2, 3);
  } else if (kind === 'bush') { // the thicket of elm suckers, bramble and laurel that closes in on the old track
    for (let i = 0; i < 6; i++) { const a = i * 1.05; b.limb([[0, -0.1, 0, 0.04], [Math.cos(a) * 0.5, 1.2, Math.sin(a) * 0.5, 0.025], [Math.cos(a) * 0.8, 2.3, Math.sin(a) * 0.8, 0.01]], C.bark, 4); }
    b.blobs(r, [[0, 2.1, 0, 0.95], [0.75, 1.5, 0.2, 0.85], [-0.7, 1.5, 0.3, 0.85], [0.1, 1.4, -0.8, 0.85], [0.6, 0.6, 0.6, 0.8], [-0.6, 0.6, -0.5, 0.8], [-0.1, 0.55, 0.7, 0.75]], 26, 0.42, CELL.broad, rgb('#4a6a2c'), rgb('#8b9a48'), 0.88);
  } else if (kind === 'hedge' || kind === 'cyhedge' || kind === 'jasmine') { // clipped blocks: pittosporum, cypress, and winter jasmine left to tumble
    const cy = kind === 'cyhedge', j = kind === 'jasmine', Lx = 0.62, T = cy ? 0.42 : 0.4, H = cy ? 2.5 : j ? 2.05 : 1.75, A = rgb(cy ? '#3f5f2b' : j ? '#4d7029' : '#30552a'), B2 = rgb(cy ? (seed === 2 ? '#8a5a38' : '#6b8638') : j ? '#7c9c42' : '#648a3a'); b.limb([[0, 0, 0, T * 0.8], [0, H * 0.93, 0, T * 0.75]], A.map((v) => v * 0.6), 6, 0, 2, 0);
    for (const e of [-1, 1]) for (let i = 0; i < 70; i++) { const y = 0.1 + r() * (H - 0.1), a = r() * 6.28, S = 0.17; b.quad([e * Lx * 0.97, y, (r() * 2 - 1) * T * 0.85], [0.03, Math.cos(a) * S, Math.sin(a) * S], [0.03, -Math.sin(a) * S, Math.cos(a) * S], [e, 0.2, 0], cy ? CELL.cypress : CELL.broad, 0.5 + 0.5 * (y / H), 0.3, A.map((q, k) => q + (B2[k] - q) * r())); }
    for (let i = 0; i < (j ? 300 : 290); i++) { const top = r() < 0.2, s = r() < 0.5 ? -1 : 1, x = (r() * 2 - 1) * Lx, y = top ? H : 0.1 + r() * (H - 0.1), z = top ? (r() * 2 - 1) * T : s * T * (j ? 0.8 + 0.7 * r() * Math.sin((y / H) * 3) : 0.94 + r() * 0.1), o = top ? [0, 1, 0] : [0, 0.15, s], S = (cy ? 0.2 : 0.15) * (0.8 + r() * 0.5), a = r() * 6.28, u = top ? [Math.cos(a), 0, Math.sin(a)] : [Math.cos(a), Math.sin(a), (r() - 0.5) * 0.7], v = top ? [-Math.sin(a), 0, Math.cos(a)] : [-Math.sin(a), Math.cos(a), (r() - 0.5) * 0.7], m = r(); b.quad([x, y, z], u.map((q) => q * S), v.map((q) => q * S), nrm([o[0] + (r() - 0.5) * 0.5, o[1] + 0.2, o[2] + (r() - 0.5) * 0.3]), cy ? CELL.cypress : CELL.broad, 0.5 + 0.5 * (y / H), 0.35, A.map((q, k) => q + (B2[k] - q) * m)); if (j && i % 4 === 0) b.ball([x, y, z * 1.12], [0.026, 0.026, 0.026], rgb('#f2cf1f'), 1, 0.4, 5); }
  } else if (kind === 'rose') { // the great red climbing rose by the steps
    const L = [[0, 1.15, 0, 0.62], [0.55, 0.95, 0.1, 0.55], [-0.55, 1, 0, 0.58], [1, 0.7, 0.1, 0.42], [-1, 0.75, 0.1, 0.45], [0.2, 0.55, 0.2, 0.55], [-0.35, 1.5, -0.1, 0.4]]; for (let i = 0; i < 6; i++) b.limb([[(i - 2.5) * 0.08, 0, 0, 0.018], [(i - 2.5) * 0.25, 0.7, 0.05, 0.013], [(i - 2.5) * 0.36, 1.3, 0, 0.006]], rgb('#6d7a45'), 4);
    b.blobs(r, L, 42, 0.36, CELL.broad, rgb('#35602b'), rgb('#6f8f42'), 0.86); for (let i = 0; i < 95; i++) { const q = L[(r() * L.length) | 0], a = r() * 6.28, e = r() * 1.35 - 0.15, R = q[3] * 1.04, c = [q[0] + Math.cos(a) * Math.cos(e) * R, q[1] + Math.sin(e) * R * 0.85, q[2] + Math.sin(a) * Math.cos(e) * R], z = 0.034 + r() * 0.022; b.ball(c, [z, z * 0.75, z], rgb(r() < 0.6 ? '#c9122a' : '#e23a48'), 1, 0.7, 7); b.ball([c[0], c[1] + z * 0.45, c[2]], z * 0.55, rgb('#9d0c22'), 1, 0.7, 5); }
  } else if (kind === 'daisy') { // pink-lilac Cape daisies spilling over the ledge
    const L = [[0, 0.3, 0, 0.34], [0.35, 0.22, 0.08, 0.28], [-0.35, 0.22, 0.05, 0.28], [0.05, 0.05, 0.3, 0.28]]; b.blobs(r, L, 26, 0.36, CELL.olive, rgb('#567a35'), rgb('#8aa253'), 0.85); for (let i = 0; i < 80; i++) { const q = L[(r() * L.length) | 0], a = r() * 6.28, e = r() * 1.3, R = q[3] * 1.12, c = [q[0] + Math.cos(a) * Math.cos(e) * R, q[1] + Math.sin(e) * R * 0.85, q[2] + Math.sin(a) * Math.cos(e) * R]; for (let k = 0; k < 6; k++) { const t = k * 1.047; b.ball([c[0] + Math.cos(t) * 0.02, c[1], c[2] + Math.sin(t) * 0.02], [0.014, 0.006, 0.014], rgb(r() < 0.5 ? '#d58ad0' : '#e8b9e4'), 1, 0.8, 4); } b.ball([c[0], c[1] + 0.005, c[2]], 0.009, rgb('#4a2a5a'), 1, 0.8, 4); }
  } else if (kind === 'oleander' || kind === 'whiteoleander' || kind === 'geranium' || kind === 'rosemary') {
    const o = kind !== 'geranium' && kind !== 'rosemary', wh = kind === 'whiteoleander', g = kind === 'geranium', L = o ? [[0, 1.2, 0, 0.7], [0.45, 0.9, 0.1, 0.6], [-0.4, 0.95, 0.2, 0.6], [0, 0.9, -0.45, 0.6], [0.1, 0.45, 0, 0.6]] : g ? [[0, 0.17, 0, 0.17]] : [[0, 0.3, 0, 0.35], [0.25, 0.25, 0, 0.3], [-0.2, 0.25, 0.15, 0.3]];
    b.blobs(r, L, o ? 34 : 24, o ? 0.42 : 0.5, o ? CELL.olive : g ? CELL.vine : CELL.pine, rgb(o ? '#4c7036' : g ? '#5c8a3c' : '#5d7652'), rgb(o ? '#749048' : g ? '#86a84c' : '#8a9c78'), 0.85);
    for (let i = 0; i < (o ? 90 : g ? 16 : 24); i++) { const q = L[(r() * L.length) | 0], a = r() * 6.28, e = r() * 1.3, R = q[3] * 1.02; b.ball([q[0] + Math.cos(a) * Math.cos(e) * R, q[1] + Math.sin(e) * R * 0.85, q[2] + Math.sin(a) * Math.cos(e) * R], o ? [0.045, 0.03, 0.045] : g ? 0.028 : 0.011, rgb(wh ? (r() < 0.5 ? '#f7f3ec' : '#f3dfe2') : o ? (r() < 0.5 ? '#e87a9c' : '#f3a6bb') : g ? '#d8281f' : '#8f8fd0'), 1, 1, 5); }
  } else if (kind === 'mandarin' || kind === 'lemontree') { // the citrus in the side yard: in summer most mandarins are still green, lemons hang all year
    const le = kind === 'lemontree', up2 = le ? 1.12 : 0.92; b.limb([[0, -0.2, 0, 0.1], [0.02, 0.55, 0, 0.08], [0.05, 0.95, 0.02, 0.075]], rgb('#6d5f50'), 9, 0.15); for (let i = 0; i < 5; i++) { const a = i * 1.26 + r() * 0.4, c = Math.cos(a), s = Math.sin(a); b.limb([[0.04, 0.8, 0.02, 0.055], [c * 0.5, 1.5 * up2, s * 0.5, 0.036], [c * 1.05, (2.2 + r() * 0.3) * up2, s * 1.05, 0.012]], rgb('#6d5f50'), 6, 0.1); }
    const L = [[0, 2.75 * up2, 0, le ? 0.75 : 0.9]]; for (let i = 0; i < 8; i++) { const a = i * 0.785; L.push([Math.cos(a) * 1.02, (1.85 + (i % 2) * (le ? 0.75 : 0.45)) * up2, Math.sin(a) * 1.02, le ? 0.64 : 0.74]); } b.blobs(r, L, le ? 50 : 66, le ? 0.34 : 0.25, CELL.broad, rgb(le ? '#3f6b2a' : '#2a5222'), rgb(le ? '#8aa648' : '#5f8c36'), 0.88);
    for (let i = 0; i < (le ? 54 : 84); i++) { const q = L[(r() * L.length) | 0], a = r() * 6.28, e = r() * 1.7 - 0.9, ripe = r() < (le ? 0.8 : 0.34); b.ball([q[0] + Math.cos(a) * Math.cos(e) * q[3] * 0.99, q[1] + Math.sin(e) * q[3] * 0.84 - 0.05, q[2] + Math.sin(a) * Math.cos(e) * q[3] * 0.99], le ? [0.042, 0.06, 0.042] : [0.042, 0.034, 0.042], rgb(ripe ? (le ? '#f0cf2e' : '#ee8420') : '#55803a'), 1, 0.7, 7); }
  } else if (kind === 'oats') { // wild oats, dry, every spikelet hanging
    for (let s = 0; s < 5; s++) { const a = s * 1.3 + r(), h = 0.62 + r() * 0.35, at = stalk(Math.cos(a) * 0.05, Math.sin(a) * 0.05, a, 0.22 + r() * 0.14, h, 0.0032, rgb('#c3a765'), 4); for (let i = 0; i < 9; i++) { const f = 0.62 + i * 0.045, p = at(f), e = i * 2.2 + a, q = 0.05 * (1.35 - f); b.ball([p[0] + Math.cos(e) * q, p[1] - 0.012, p[2] + Math.sin(e) * q], [0.0065, 0.018, 0.0065], rgb(i % 3 ? '#ead9a6' : '#d9bf7f'), 1, 1.2, 4); } }
  } else if (kind === 'scabious' || kind === 'carrot') { // lilac pincushions gone half to seed; wild carrot, white and flat
    const w = kind === 'carrot'; for (let s = 0; s < 5; s++) { const a = s * 1.3 + r(), h = (w ? 0.55 : 0.38) + r() * 0.28, at = stalk(Math.cos(a) * 0.05, Math.sin(a) * 0.05, a, 0.16, h, 0.003, rgb('#8b9655'), 3), p = at(1); leaf(at(0.12), a, 0.07, CELL.pine, rgb('#7f9550'), 0.6); if (w) for (let k = 0; k < 8; k++) { const e = k * 0.9, q = k ? 0.034 : 0; b.ball([p[0] + Math.cos(e) * q, p[1] + q * 0.25, p[2] + Math.sin(e) * q], [0.016, 0.006, 0.016], rgb('#f0eee2'), 1, 1, 5); } else { const seed2 = s % 3 === 2; b.ball(p, seed2 ? 0.017 : [0.022, 0.013, 0.022], rgb(seed2 ? '#9a7a50' : '#b489cc'), 1, 1, 7); if (!seed2) b.ball([p[0], p[1] + 0.009, p[2]], [0.013, 0.007, 0.013], rgb('#d9bfe6'), 1, 1, 5); } }
  } else if (kind === 'scolymus') { // golden thistle: all spines and yellow suns
    for (let s = 0; s < 5; s++) { const a = s * 1.26 + r(), h = 0.4 + r() * 0.3, at = stalk(0, 0, a, 0.34, h, 0.007, rgb('#a9b46a'), 4); for (let i = 1; i < 10; i++) { const p = at(i * 0.1), e = i * 2.4; b.limb([[p[0], p[1], p[2], 0.012], [p[0] + Math.cos(e) * 0.045, p[1] + 0.02, p[2] + Math.sin(e) * 0.045, 0.009], [p[0] + Math.cos(e) * 0.1, p[1] + 0.045, p[2] + Math.sin(e) * 0.1, 0.0006]], rgb(i % 2 ? '#8fa64e' : '#b3bd74'), 3, 0, 2); } for (const f of [0.55, 0.78, 1]) { const p = at(f); for (let k = 0; k < 9; k++) { const e = k * 0.7; b.limb([[p[0], p[1] + 0.012, p[2], 0.006], [p[0] + Math.cos(e) * 0.032, p[1] + 0.034, p[2] + Math.sin(e) * 0.032, 0.0055]], rgb('#f3bd14'), 3, 0, 2); } b.ball([p[0], p[1] + 0.02, p[2]], 0.012, rgb('#e09a10'), 1, 1, 5); } }
  } else if (kind === 'cardoon') { // last summer's thistle heads, straw and silver
    for (let s = 0; s < 4; s++) { const a = s * 1.6 + r(), h = 0.62 + r() * 0.4, at = stalk(Math.cos(a) * 0.05, Math.sin(a) * 0.05, a, 0.14, h, 0.007, rgb('#8d6d49'), 4), p = at(1); b.ball([p[0], p[1] + 0.01, p[2]], [0.03, 0.024, 0.03], rgb('#a8804f'), 0.9, 1, 7); b.ball([p[0], p[1] + 0.03, p[2]], [0.022, 0.014, 0.022], rgb('#f0e2c4'), 1, 1, 6); for (let k = 0; k < 14; k++) { const e = k * 0.449, u = k % 2 ? 0.035 : 0.012; b.limb([[p[0] + Math.cos(e) * 0.022, p[1] + 0.008, p[2] + Math.sin(e) * 0.022, 0.006], [p[0] + Math.cos(e) * 0.062, p[1] + u, p[2] + Math.sin(e) * 0.062, 0.0006]], rgb(k % 3 ? '#c59f68' : '#8a6238'), 3, 0, 2); } }
  } else if (kind === 'vinerow') { // vines on wires, a two-metre length of row
    for (const x of [-0.6, 0.6]) b.limb([[x, -0.1, 0, 0.035], [x + 0.05, 0.6, 0.02, 0.028], [x, 1, 0, 0.02]], rgb('#6b5644'), 5, 0.2); for (let i = 0; i < 74; i++) { const x = (r() - 0.5) * 2.2, y = 0.75 + r() * 1.05, z = (r() - 0.5) * 0.5, a = r() * 6.28, S = 0.17 + r() * 0.06; b.quad([x, y, z], [Math.cos(a) * S, Math.sin(a) * S, 0.05], [-Math.sin(a) * S, Math.cos(a) * S, 0.08], nrm([0, 0.6, z > 0 ? 1 : -1]), CELL.vine, 0.45 + 0.5 * clamp((y - 0.7) / 1), 0.7, rgb(r() < 0.5 ? '#4b7430' : '#7d9c45')); }
  } else if (kind === 'cycad') { for (let i = 0; i < 22; i++) frond(b, 0, 0.3, 0, i * 2.4, 1.05 - (i / 22) * 0.2, 0.95 - i * 0.03, rgb(i % 2 ? '#456a30' : '#6b8a42'), 5, 0.13);
  } else if (kind === 'lemon') { b.limb([[0, 0, 0, 0.03], [0, 0.7, 0, 0.022]], C.bark, 5); b.blobs(r, [[0, 1.05, 0, 0.42], [0.18, 0.95, 0.12, 0.32], [-0.18, 0.92, -0.1, 0.32]], 30, 0.45, CELL.broad, rgb('#3f6b2a'), rgb('#6b8f3a'), 0.85); for (let i = 0; i < 14; i++) { const a = i * 2.4; b.ball([Math.cos(a) * 0.4, 0.8 + r() * 0.45, Math.sin(a) * 0.4], [0.032, 0.043, 0.032], rgb('#f0cf2e'), 0.95, 0.6); }
  } else if (kind === 'sunflower') { const a = r() * 0.4, at = stalk(0, 0, 1.5, 0.15, 1.6, 0.017, rgb('#7f9a48')); for (let i = 1; i < 8; i++) leaf(at(i * 0.115), i * 2.4, 0.16, CELL.broad, rgb('#5f8a38'), 0.3); const p = at(1); for (let k = 0; k < 16; k++) { const e = k * 0.3927; b.ball([p[0] + Math.cos(e) * 0.115, p[1] + Math.sin(e) * 0.115, p[2] + 0.02 + a * 0], [0.035 + 0.015 * Math.abs(Math.cos(e)), 0.035 + 0.015 * Math.abs(Math.sin(e)), 0.01], rgb('#f2b41c'), 1, 1, 5); } b.ball([p[0], p[1], p[2] + 0.02], [0.08, 0.08, 0.022], rgb('#4a2f1a'), 1, 1, 8); }
  return b.done();
}
// A vine trained flat over a pergola, with bunches hanging through.
export function vineRoof(w, d, h, seed = 3) {
  const b = new Build(), r = rng(seed); for (const s of [-1, 1]) b.limb([[s * w * 0.46, -0.1, -d * 0.46, 0.06], [s * w * 0.45, h * 0.5, -d * 0.45, 0.045], [s * w * 0.4, h, -d * 0.4, 0.035], [s * w * 0.1, h + 0.1, d * 0.1, 0.025], [-s * w * 0.1, h + 0.1, d * 0.45, 0.012]], rgb('#7a6650'), 6, 0.2);
  for (let i = 0; i < w * d * 21; i++) { const x = (r() - 0.5) * (w + 0.7), z = (r() - 0.5) * (d + 0.7), a = r() * 6.28, s = 0.17 + r() * 0.08, e = Math.max(Math.abs(x) - w / 2, Math.abs(z) - d / 2), y = h + 0.12 + r() * 0.22 - Math.max(0, e) * 1.6; b.quad([x, y, z], [Math.cos(a) * s, (r() - 0.5) * 0.12, Math.sin(a) * s], [-Math.sin(a) * s, (r() - 0.5) * 0.16, Math.cos(a) * s], [0, 1, 0], CELL.vine, 0.7 + 0.3 * r(), 0.7, rgb(r() < 0.5 ? '#4f7a2e' : '#7a9a3e')); }
  for (let i = 0; i < w * d * 1.3; i++) { const x = (r() - 0.5) * w * 0.9, z = (r() - 0.5) * d * 0.9; for (let k = 0; k < 11; k++) { const f = k / 11, q = 0.035 * (1 - f) + 0.006; b.ball([x + Math.cos(k * 2.4) * q, h - 0.02 - f * 0.15, z + Math.sin(k * 2.4) * q], 0.013, rgb('#9fb556'), 0.8, 0.2, 5); } }
  return b.done();
}

const Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), K = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export const place = (x, y, z, s = 1, yaw = 0, tilt = 0, sy = s) => new THREE.Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set(tilt, yaw, tilt * 0.5)), K.set(s, sy, s));
export function crop(geo, list, look) { const m = new THREE.InstancedMesh(geo, look.m, list.length); list.forEach((t, i) => m.setMatrixAt(i, t)); m.frustumCulled = false; m.shadowMat = look.s; return m; }

// The countryside: trees near you are full models, the rest are drawn from fixed squares of simple ones.
export function countryside(land, trees) {
  const root = new THREE.Group(), r = rng(5), looks = TREES.map((k) => leafy(k === 'olive' ? 1 : 0)), CELLS = 128, WIDE = 768, cells = new Map(), broad = new Map(), plain = leafy(0);
  for (const t of trees) {
    t.m = place(t.x, t.y, t.z, t.s, r() * 6.283, (r() - 0.5) * 0.08, t.s * (0.9 + r() * 0.22) * (t.sq || 1)); const W = t.far ? 512 : CELLS, key = (t.far ? 'f' : '') + Math.floor(t.x / W) + ',' + Math.floor(t.z / W);
    if (!cells.has(key)) cells.set(key, { list: [], far0: !!t.far, x: (Math.floor(t.x / W) + 0.5) * W, z: (Math.floor(t.z / W) + 0.5) * W }); cells.get(key).list.push(t);
    if (!t.far) { const a = Math.floor(t.x / WIDE), b = Math.floor(t.z / WIDE), q = a + ',' + b; if (!broad.has(q)) broad.set(q, { list: [], x: (a + 0.5) * WIDE, z: (b + 0.5) * WIDE }); broad.get(q).list.push(t); cells.get(key).broad = broad.get(q); }
  }
  const variants = 3, sets = TREES.map((k, i) => ({ near: Array.from({ length: variants }, (_, v) => inst(treeGeo(k, 0, v), looks[i], 420)), mid: inst(treeGeo(k, 1), looks[i], 4000) }));
  function inst(g, look, max) { const m = new THREE.InstancedMesh(g, look.m, max); m.count = 0; m.frustumCulled = false; m.shadowMat = look.s; root.add(m); return m; }
  const farGeo = TREES.map((k) => treeGeo(k, 2)); let drawn = 0;
  for (const c of [...cells.values(), ...broad.values()]) { c.far = new THREE.Group(); root.add(c.far); TREES.forEach((_, k) => { const l = c.list.filter((t) => t.k === k); if (!l.length) return; const m = new THREE.InstancedMesh(farGeo[k], looks[k].m, l.length); l.forEach((t, i) => m.setMatrixAt(i, t.m)); m.computeBoundingSphere(); c.far.add(m); drawn += l.length; }); }
  const last = new THREE.Vector3(1e9, 0, 0);
  root.update = (cam) => {
    if (cam.distanceToSquared(last) < 9) return; last.copy(cam);
    const lift = Math.max(0, cam.y - land.height(cam.x, cam.z)), n = TREES.map(() => [0, 0, 0]), md = TREES.map(() => 0);
    for (const b of broad.values()) b.far.visible = b.on = Math.max(Math.abs(b.x - cam.x), Math.abs(b.z - cam.z)) > 1000; // whole districts at once when they are far off
    for (const c of cells.values()) {
      const near = !c.far0 && Math.abs(c.x - cam.x) < 64 + 150 && Math.abs(c.z - cam.z) < 64 + 150 && lift < 160; c.far.visible = !near && !c.broad?.on; if (!near) continue;
      for (const t of c.list) { const d = Math.hypot(t.x - cam.x, t.z - cam.z, lift * 0.7), s = sets[t.k], v = t.v; if (d < 42 && n[t.k][v] < 420) s.near[v].setMatrixAt(n[t.k][v]++, t.m); else if (md[t.k] < 4000) s.mid.setMatrixAt(md[t.k]++, t.m); }
    }
    sets.forEach((s, k) => { s.near.forEach((m, v) => { m.count = n[k][v]; m.instanceMatrix.needsUpdate = true; }); s.mid.count = md[k]; s.mid.instanceMatrix.needsUpdate = true; });
  };
  root.redraw = () => last.set(1e9, 0, 0); root.plain = plain;
  return root;
}
