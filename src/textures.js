import * as THREE from 'three';
import { fbm, noise2, rng, clamp } from './noise.js';

// RGBA tiling noise: two soft fbm fields, one fine field, one height field for ripples.
export function noiseTexture() {
  const S = 256, d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, k = (y * S + x) * 4;
    d[k] = 255 * clamp(0.5 + 0.8 * fbm(u * 4, v * 4, 5, 0.5, 4));
    d[k + 1] = 255 * clamp(0.5 + 0.8 * fbm(u * 8 + 8, v * 8, 4, 0.55, 8));
    d[k + 2] = 255 * clamp(0.5 + 0.8 * fbm(u * 4, v * 4 + 4, 3, 0.4, 4));
    d[k + 3] = 255 * clamp(0.5 + 0.6 * noise2(u * 16, v * 16, 16) + 0.3 * noise2(u * 32, v * 32, 32));
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// Tiling 3D billow noise for the clouds. R = big puffs, G = fine erosion.
export function cloudTexture() {
  const S = 64, d = new Uint8Array(S * S * S * 2);
  const layer = (cells, seed) => {
    const r = rng(seed), pts = new Float32Array(cells ** 3 * 3).map(() => r());
    return (x, y, z) => {
      x *= cells; y *= cells; z *= cells;
      const ix = x | 0, iy = y | 0, iz = z | 0;
      let m = 9;
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
        const X = ix + a, Y = iy + b, Z = iz + c;
        const k = (((Z + cells) % cells) * cells * cells + ((Y + cells) % cells) * cells + ((X + cells) % cells)) * 3;
        const p = X + pts[k] - x, q = Y + pts[k + 1] - y, s = Z + pts[k + 2] - z;
        m = Math.min(m, p * p + q * q + s * s);
      }
      return 1 - Math.min(1, Math.sqrt(m));
    };
  };
  const w = [layer(4, 1), layer(8, 2), layer(14, 3)];
  for (let z = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const k = (z * S * S + y * S + x) * 2, a = x / S, b = y / S, c = z / S;
    const m = w[1](a, b, c), f = w[2](a, b, c);
    d[k] = 255 * clamp(w[0](a, b, c) * 0.62 + m * 0.28 + f * 0.1);
    d[k + 1] = 255 * clamp(m * 0.5 + f * 0.5);
  }
  const t = new THREE.Data3DTexture(d, S, S, S);
  t.format = THREE.RGFormat;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

// Eight foliage cells, four across: olive sprig, broad leaves, fig leaves, pine needles,
// cypress scales, vine and tomato leaves, bean leaflets, reed blades. Grey only; colour comes from the plant.
export function foliageTexture() {
  const W = 1024, H = 512, C = 256, c = new OffscreenCanvas(W, H), g = c.getContext('2d', { willReadFrequently: true }), r = rng(12);
  const tone = () => { const s = (130 + r() * 125) | 0; g.fillStyle = `rgb(${s},${s},${s})`; return s; };
  const at = (x, y, a, f) => { g.save(); g.translate(x, y); g.rotate(a); f(); g.restore(); };
  const leaf = (x, y, a, l, w) => at(x, y, a, () => { tone(); g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -w, l, 0); g.quadraticCurveTo(0, w, -l, 0); g.fill(); });
  const cell = (k, f) => { g.save(); g.beginPath(); g.rect((k % 4) * C + 3, (k >> 2) * C + 3, C - 6, C - 6); g.clip(); g.translate((k % 4) * C, (k >> 2) * C); f(); g.restore(); };
  const lobed = (x, y, a, R, lobes, cut, jag) => at(x, y, a, () => {
    const s = tone(); g.beginPath(); g.moveTo(0, R * 0.25);
    for (let i = 0; i <= 80; i++) { const t = (i / 80) * 2 - 1, th = t * 2.5, q = 0.5 + 0.5 * Math.cos(t * Math.PI * (lobes - 1)), e = R * (1 - cut * (1 - Math.pow(q, 0.55))) * (1 - 0.28 * Math.abs(t)) * (1 + jag * Math.sin(i * 2.4)); g.lineTo(Math.sin(th) * e, -Math.cos(th) * e); }
    g.fill(); g.strokeStyle = `rgb(${Math.min(255, s + 45)},${Math.min(255, s + 45)},${Math.min(255, s + 45)})`; g.lineWidth = 2;
    for (let i = 0; i < lobes; i++) { const t = (i / (lobes - 1)) * 2 - 1, th = t * 2.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(th) * R * 0.75, -Math.cos(th) * R * 0.75); g.stroke(); }
  });
  cell(0, () => { for (let i = 0; i < 15; i++) { const a = r() * 6.28, L = 60 + r() * 55, x = 128 + (r() - 0.5) * 70, y = 128 + (r() - 0.5) * 70; for (let t = 0; t < 1; t += 0.13) for (const s of [-1, 1]) { const b = a + s * (0.75 - t * 0.35) + (r() - 0.5) * 0.3, l = 15 + r() * 5; leaf(x + Math.cos(a) * L * t + Math.cos(b) * l, y + Math.sin(a) * L * t + Math.sin(b) * l, b, l, 6.5); } } });
  cell(1, () => { for (let i = 0; i < 95; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * 98; leaf(128 + Math.cos(a) * q, 128 + Math.sin(a) * q, r() * 6.28, 15 + r() * 9, 11 + r() * 6); } });
  cell(2, () => { for (let i = 0; i < 9; i++) { const a = (i / 8) * 6.28, q = i === 8 ? 0 : 58 + r() * 14; lobed(128 + Math.cos(a) * q, 128 + Math.sin(a) * q, a + 1.57 + (r() - 0.5), 46 + r() * 10, 5, 0.55, 0.03); } });
  cell(3, () => { g.lineCap = 'round'; for (let i = 0; i < 26; i++) { const x = 128 + (r() - 0.5) * 130, y = 128 + (r() - 0.5) * 130; for (let j = 0; j < 26; j++) { const a = r() * 6.28, s = tone(); g.strokeStyle = `rgb(${s},${s},${s})`; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 42, y + Math.sin(a) * 42); g.stroke(); } } });
  cell(4, () => { for (let i = 0; i < 260; i++) { const x = 128 + (r() - 0.5) * 170, y = 20 + r() * 216; leaf(x, y, -1.57 + (x - 128) * 0.006 + (r() - 0.5) * 0.6, 14 + r() * 10, 7); } });
  cell(5, () => { for (let i = 0; i < 12; i++) { const a = r() * 6.28, q = Math.sqrt(r()) * 72; lobed(128 + Math.cos(a) * q, 128 + Math.sin(a) * q, r() * 6.28, 34 + r() * 12, 5, 0.3, 0.09); } });
  cell(6, () => { for (const [x, y, a] of [[92, 178, -2.5], [164, 178, -0.64], [90, 100, -2.4], [166, 100, -0.74], [128, 60, -1.57]]) leaf(x, y, a, 50, 40); g.strokeStyle = 'rgb(170,170,170)'; g.lineWidth = 6; g.beginPath(); g.moveTo(128, 252); g.lineTo(128, 80); g.stroke(); });
  cell(7, () => { for (const [a, l, b] of [[-0.3, 215, -34], [0.02, 238, 14], [0.34, 200, 40]]) at(128, 254, a, () => { tone(); g.beginPath(); g.moveTo(-5, 0); g.quadraticCurveTo(-22, -l * 0.5, b, -l); g.quadraticCurveTo(20, -l * 0.5, 5, 0); g.fill(); }); });
  const D = g.getImageData(0, 0, W, H).data, out = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 4, o = ((H - 1 - y) * W + x) * 4, a = D[k + 3]; out[o] = out[o + 1] = out[o + 2] = a > 8 ? D[k] : 180; out[o + 3] = a; }
  const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
