// Loads what tools/prep.py made from the 1994 aerial photo, the elevation tiles and OpenStreetMap.
import * as THREE from 'three';
import { clamp, smooth, lerp } from './noise.js';
import { shape } from './shape.js';

export const SIZE = 12288, N = 2049; // metres, samples per side (6 m)
export const CORE = 1536; // the side of a detailed square; there is one round each place
const CELL = SIZE / (N - 1);

const image = async (url) => { const b = await (await fetch(url)).blob(), m = await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = new OffscreenCanvas(m.width, m.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(m, 0, 0); return { c, g, n: m.width }; };
const tex = (c, aniso = 4) => { const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.anisotropy = aniso; return t; };
const bin = async (u) => (await fetch(u)).arrayBuffer();

export const PLACES = ['home', 'aderci', 'citta', 'marina'];
export async function loadLand(base = 'data/') {
  const others = Promise.all(PLACES.slice(1).map(async (n) => ({ n, core: await image(`${base}core_${n}.png`), trees: new Float32Array(await bin(`${base}trees_${n}.bin`)) })));
  const [scene, raw, trees, far, core, wide, centro] = await Promise.all([fetch(base + 'scene.json').then((r) => r.json()), bin(base + 'height.bin'), bin(base + 'trees.bin'), bin(base + 'far.bin'), image(base + 'core.png'), image(base + 'wide.png'), fetch(base + 'centro.json').then((r) => r.json())]);
  scene.centro = centro;
  const h = Float32Array.from(new Uint16Array(raw), (v) => v / 100 - 50);
  const at = (x, z) => { const u = clamp((x / SIZE + 0.5) * (N - 1), 0, N - 1.001), v = clamp((z / SIZE + 0.5) * (N - 1), 0, N - 1.001), i = u | 0, j = v | 0, s = u - i, t = v - j, k = j * N + i; return (h[k] * (1 - s) + h[k + 1] * s) * (1 - t) + (h[k + N] * (1 - s) + h[k + N + 1] * s) * t; };
  // A level yard for the first house, easing back into the slope.
  const y0 = at(2, 2);
  for (let j = 1012; j < 1037; j++) for (let i = 1012; i < 1037; i++) { const x = i * CELL - SIZE / 2, z = j * CELL - SIZE / 2, d = Math.hypot(x - 4, z - 2), k = j * N + i; h[k] = lerp(h[k], y0 + (h[k] - y0) * 0.12, smooth(42, 20, d)); }

  shape(h, N, SIZE);

  const surf = new Uint16Array(N * N * 4), hf = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, gx = (h[j * N + Math.min(i + 1, N - 1)] - h[j * N + Math.max(i - 1, 0)]) / (2 * CELL), gz = (h[Math.min(j + 1, N - 1) * N + i] - h[Math.max(j - 1, 0) * N + i]) / (2 * CELL), l = 1 / Math.hypot(gx, 1, gz);
    surf[k * 4] = hf(-gx * l); surf[k * 4 + 1] = hf(-gz * l); surf[k * 4 + 3] = hf(1);
  }
  const tHeight = new THREE.DataTexture(h, N, N, THREE.RedFormat, THREE.FloatType); tHeight.internalFormat = 'R32F'; tHeight.minFilter = tHeight.magFilter = THREE.NearestFilter; tHeight.needsUpdate = true;
  const tSurf = new THREE.DataTexture(surf, N, N, THREE.RGBAFormat, THREE.HalfFloatType); tSurf.minFilter = tSurf.magFilter = THREE.LinearFilter; tSurf.needsUpdate = true;
  const places = [{ n: 'home', core, trees: new Float32Array(trees) }, ...(await others)]; { // the harbour has no detailed square of its own: its picture is cut from the wide one, where blue means woods and not bare ground
    const c = [820, -4980], n = 1024, cv = new OffscreenCanvas(n, n), g = cv.getContext('2d', { willReadFrequently: true }), k = wide.n / SIZE; g.imageSmoothingQuality = 'high'; g.drawImage(wide.c, (c[0] - CORE / 2 + SIZE / 2) * k, (c[1] - CORE / 2 + SIZE / 2) * k, CORE * k, CORE * k, 0, 0, n, n); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#ff0'; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'source-over';
    scene.places.porto = { c }; places.push({ n: 'porto', core: { c: cv, g, n }, trees: new Float32Array(0) }); for (const b of scene.bld) if (!b.c && Math.abs(b.p[0][0] - c[0]) < 750 && Math.abs(b.p[0][1] - c[1]) < 750) b.c = 5;
  }
  places.forEach((p, i) => { p.i = i; p.c = scene.places[p.n].c; });
  return { data: h, scene, places, height: at, tHeight, tSurf, trees: new Float32Array(trees), far: new Float32Array(far), core, wide, finish() { places.forEach((p) => { p.tCore = tex(p.core.c); }); return { tCore: places[0].tCore, tWide: tex(wide.c) }; } };
}

// Marks yards and beds on the photo so that nothing wild grows there.
export function pave(land, poly, v = 255, at = 0) { const { core: { g, n }, c: [CX, CZ] } = land.places[at]; g.globalCompositeOperation = 'lighten'; g.fillStyle = `rgb(0,0,${v})`; g.beginPath(); poly.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](((x - CX) / CORE + 0.5) * n, ((z - CZ) / CORE + 0.5) * n)); g.fill(); g.globalCompositeOperation = 'source-over'; }

// Soft dark pools under every tree and wall, for ground too far away for the shadow map.
export function shadeTexture(trees, bld, [CX, CZ]) {
  const n = 2048, c = new OffscreenCanvas(n, n), g = c.getContext('2d'), k = n / CORE; g.fillStyle = '#000'; g.fillRect(0, 0, n, n);
  for (const t of trees) { const x = ((t.x - CX) / CORE + 0.5) * n, y = ((t.z - CZ) / CORE + 0.5) * n, r = t.r * k * 1.25; if (x < -9 || y < -9 || x > n + 9 || y > n + 9) continue; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(0.55, 'rgba(255,255,255,.7)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  g.filter = 'blur(1.5px)'; g.fillStyle = 'rgba(255,255,255,.8)';
  for (const b of bld) if (b.c) { g.beginPath(); b.p.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](((x - CX) / CORE + 0.5) * n, ((z - CZ) / CORE + 0.5) * n)); g.fill(); }
  return tex(c);
}
export const tick = () => new Promise((r) => setTimeout(r, 20));
