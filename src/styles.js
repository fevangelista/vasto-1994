import * as THREE from 'three';
import { G } from './glsl.js';

export const STYLES = {
  painterly: {
    label: 'Painterly',
    toon: 0, rim: 0.12, brush: 1, kuwahara: 7, outline: 0, saturation: 0.95, contrast: 0.97, bloom: 0.5, rays: 0.55, canvas: 0.55, fog: 1.15, mist: 1.15, exposure: 1.02, warmth: 0.04,
    pal: { uGrassA: '#5f6b36', uGrassB: '#92894a', uDry: '#b89a5c', uDirt: '#9a7650', uRock: '#a09380', uLeafA: '#4c6433', uLeafB: '#8a8a45', uFir: '#33492f', uShallow: '#5fa39a', uDeep: '#1f5570' },
  },
  cel: {
    label: 'Cel',
    toon: 1, rim: 0.75, brush: 0.15, kuwahara: 0, outline: 0.75, saturation: 1.1, contrast: 1.05, bloom: 0.35, rays: 0.35, canvas: 0, fog: 0.75, mist: 0.4, exposure: 1.08, warmth: 0,
    pal: { uGrassA: '#6a8a38', uGrassB: '#a9a64c', uDry: '#dcc06a', uDirt: '#b98a58', uRock: '#b3a48c', uLeafA: '#4c8a34', uLeafB: '#93b53e', uFir: '#2f6038', uShallow: '#4fc4bc', uDeep: '#1874a0' },
  },
  hybrid: {
    label: 'Hybrid',
    toon: 0.35, rim: 0.35, brush: 0.95, kuwahara: 6.5, outline: 0.06, saturation: 1.03, contrast: 1.02, bloom: 0.5, rays: 0.55, canvas: 0.32, fog: 1.1, mist: 1.45, exposure: 0.97, warmth: 0.02,
    pal: { uGrassA: '#66783a', uGrassB: '#8c9146', uDry: '#b5a062', uDirt: '#a67e54', uRock: '#a89a84', uLeafA: '#4c7834', uLeafB: '#94a43f', uFir: '#30522f', uShallow: '#55b5ac', uDeep: '#1b6286' },
  },
};

// Sky keyed by sun elevation (sin of the angle).
const KEYS = [
  { e: -0.3, zen: '#0a1230', hor: '#1c2a4c', glow: '#22304f', sun: '#8fb0ff', si: 0.35, sky: '#1d2c55', gnd: '#10131f', night: 1 },
  { e: -0.06, zen: '#2a3a72', hor: '#c9876f', glow: '#ff8a4a', sun: '#ff9a62', si: 0.0, sky: '#4b558c', gnd: '#2c2632', night: 0.35 },
  { e: 0.07, zen: '#4a6da8', hor: '#efb98c', glow: '#ff9c4c', sun: '#ff9d52', si: 2.3, sky: '#6f82b4', gnd: '#4a3d3c', night: 0 },
  { e: 0.26, zen: '#4583c8', hor: '#dcd6c4', glow: '#ffc27a', sun: '#ffd29a', si: 2.8, sky: '#7fa0cc', gnd: '#5a5140', night: 0 },
  { e: 0.7, zen: '#2f74cc', hor: '#b9d8ea', glow: '#ffeccc', sun: '#fff0d6', si: 3.0, sky: '#8db4e0', gnd: '#5c5a44', night: 0 },
].map((k) => ({ ...k, ...Object.fromEntries(['zen', 'hor', 'glow', 'sun', 'sky', 'gnd'].map((n) => [n, new THREE.Color(k[n])])) }));

export function setTime(hour) {
  // The real sun over Vasto in mid June, on summer time. x is east, z is south.
  const H = ((hour - 1.02 - 12) * 15 * Math.PI) / 180, la = 0.7353, de = 0.4066;
  const d = new THREE.Vector3(-Math.cos(de) * Math.sin(H), Math.sin(la) * Math.sin(de) + Math.cos(la) * Math.cos(de) * Math.cos(H), Math.sin(la) * Math.cos(de) * Math.cos(H) - Math.cos(la) * Math.sin(de)).normalize();
  const e = d.y;
  let i = 0;
  while (i < KEYS.length - 2 && e > KEYS[i + 1].e) i++;
  const A = KEYS[i], B = KEYS[i + 1], t = THREE.MathUtils.clamp((e - A.e) / (B.e - A.e), 0, 1);
  const mix = (u, k) => u.value.lerpColors(A[k], B[k], t);
  mix(G.uZen, 'zen'); mix(G.uHor, 'hor'); mix(G.uGlow, 'glow'); mix(G.uAmbSky, 'sky'); mix(G.uAmbGnd, 'gnd'); mix(G.uSunCol, 'sun');
  G.uSunCol.value.multiplyScalar(A.si + (B.si - A.si) * t);
  G.uAmbSky.value.multiplyScalar(0.95);
  G.uNight.value = A.night + (B.night - A.night) * t;
  if (e < -0.06) d.set(-d.x, Math.max(0.12, -d.y), 0.42).normalize(); // moonlight
  G.uSunDir.value.copy(d);
}

export function applyLook(p) {
  G.uToon.value = p.toon; G.uRim.value = p.rim; G.uBrush.value = p.brush;
  G.uFog.value = 0.000062 * p.fog; G.uMist.value = 0.0001 * p.mist;
  for (const k in p.pal) G[k].value.set(p.pal[k]);
}
