// Seeded noise used on the CPU for terrain, scattering and texture baking.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const P = new Uint8Array(512);
{
  const r = rng(90210);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
}
const GX = new Float32Array(256), GY = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  GX[i] = Math.cos((i / 256) * Math.PI * 2);
  GY[i] = Math.sin((i / 256) * Math.PI * 2);
}

// Gradient noise, roughly -1..1. `per` makes it tile with that integer period.
export function noise2(x, y, per = 256) {
  const fx = Math.floor(x), fy = Math.floor(y);
  const u = x - fx, v = y - fy;
  const X = ((fx % per) + per) % per, Y = ((fy % per) + per) % per;
  const X1 = (X + 1) % per, Y1 = (Y + 1) % per;
  const a = P[P[X & 255] + (Y & 255)], b = P[P[X1 & 255] + (Y & 255)];
  const c = P[P[X & 255] + (Y1 & 255)], d = P[P[X1 & 255] + (Y1 & 255)];
  const su = u * u * u * (u * (u * 6 - 15) + 10), sv = v * v * v * (v * (v * 6 - 15) + 10);
  const n0 = GX[a] * u + GY[a] * v, n1 = GX[b] * (u - 1) + GY[b] * v;
  const n2 = GX[c] * u + GY[c] * (v - 1), n3 = GX[d] * (u - 1) + GY[d] * (v - 1);
  const m = n0 + (n1 - n0) * su, n = n2 + (n3 - n2) * su;
  return (m + (n - m) * sv) * 1.5;
}

export function fbm(x, y, oct = 5, gain = 0.5, per = 256) {
  let s = 0, a = 0.5;
  for (let i = 0; i < oct; i++) {
    s += a * noise2(x, y, per);
    x = x * 2 + (per === 256 ? 17.3 : 0);
    y = y * 2 + (per === 256 ? 9.7 : 0);
    if (per !== 256) per *= 2;
    a *= gain;
  }
  return s;
}

export function ridged(x, y, oct = 6) {
  let s = 0, a = 0.5, w = 1;
  for (let i = 0; i < oct; i++) {
    let n = 1 - Math.abs(noise2(x, y));
    n *= n * w;
    w = Math.min(1, Math.max(0, n * 1.8));
    s += n * a;
    x = x * 2.03 + 31.1;
    y = y * 2.03 + 11.9;
    a *= 0.5;
  }
  return s;
}

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
