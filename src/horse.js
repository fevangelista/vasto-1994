// The chestnut horse on its long rope beside the white road at Punta Aderci.
import * as THREE from 'three';
import { mat } from './glsl.js';
import { skin, FV, FF, FS, WET, c3 } from './animals.js';

export class Horse {
  constructor(x, z, yaw) {
    Object.assign(this, { x, z, yaw, t: 3, graze: 1 }); const root = (this.group = new THREE.Group());
    const u = { uShells: { value: 2 }, uFur: { value: 0.006 }, uDense: { value: 420 }, uStripe: { value: 0 }, uSpot: { value: 0 }, uMark: { value: new THREE.Color('#000') } }, fur = mat({ uniforms: u, side: THREE.DoubleSide, vertexShader: FV, fragmentShader: FF }), sh = mat({ uniforms: u, side: THREE.DoubleSide, vertexShader: FV, fragmentShader: FS }), wet = mat({ ...WET });
    const coat = c3('#7a3a1f'), dark = c3('#1c1310'), hair = (g, p) => { const m = new THREE.InstancedMesh(g, fur, 2); m.frustumCulled = false; m.shadowMat = sh; p.add(m); return m; }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, k)));
    const down = (g) => g.rotateX(Math.PI / 2), H = 1.12;
    this.body = new THREE.Group(); this.body.position.y = H; root.add(this.body);
    hair(skin([[-0.86, 0.12, 0.02, 0.02], [-0.8, 0.14, 0.2, 0.22], [-0.6, 0.14, 0.29, 0.32], [-0.3, 0.05, 0.28, 0.32], [0, 0, 0.3, 0.35], [0.35, 0.02, 0.28, 0.36], [0.6, 0.06, 0.22, 0.33], [0.74, 0.06, 0.12, 0.2], [0.78, 0.06, 0.02, 0.02]], (z, a) => mix(coat, c3('#94502c'), Math.cos(a) * 0.5), 20), this.body);
    this.neck = new THREE.Group(); this.neck.position.set(0, 0.2, 0.56); this.body.add(this.neck);
    hair(skin([[-0.18, -0.06, 0.15, 0.27], [0.1, 0, 0.13, 0.21], [0.4, 0.02, 0.1, 0.155], [0.68, 0.02, 0.08, 0.12]], () => coat), this.neck);
    hair(skin([[-0.12, 0.2, 0.012, 0.05], [0.1, 0.21, 0.028, 0.09], [0.4, 0.17, 0.028, 0.085], [0.74, 0.12, 0.02, 0.06]], () => dark, 8), this.neck); // mane
    this.head = new THREE.Group(); this.head.position.set(0, 0.03, 0.68); this.neck.add(this.head);
    hair(skin([[-0.1, 0, 0.03, 0.04], [-0.05, 0, 0.09, 0.13], [0.08, -0.01, 0.1, 0.14], [0.26, -0.02, 0.075, 0.1], [0.42, -0.02, 0.06, 0.075], [0.52, -0.025, 0.055, 0.065], [0.56, -0.03, 0.02, 0.03]], (z) => mix(coat, dark, (z - 0.4) * 5)), this.head);
    const bead = (r, c, x, y, z, sc) => { const g = new THREE.SphereGeometry(r, 10, 8); g.setAttribute('aCol', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => c3(c)).flat(), 3)); const m = new THREE.Mesh(g, wet); m.position.set(x, y, z); m.scale.set(...sc); m.frustumCulled = false; this.head.add(m); }; for (const q of [-1, 1]) { bead(0.024, '#120b07', q * 0.088, 0.045, 0.1, [0.6, 1, 1.2]); bead(0.013, '#0c0705', q * 0.045, -0.005, 0.525, [0.6, 1, 1]); }
    this.ears = [-1, 1].map((q) => { const e = new THREE.Group(); e.position.set(q * 0.05, 0.12, -0.03); e.rotation.set(-0.5, 0, q * -0.18); this.head.add(e); hair(down(skin([[-0.15, 0, 0.003, 0.003], [-0.08, 0, 0.028, 0.02], [0, 0, 0.024, 0.02]], () => coat, 8)), e); return e; });
    for (const z of [0.17, 0.4]) { const g = new THREE.TorusGeometry(z > 0.3 ? 0.075 : 0.125, 0.009, 6, 20); g.setAttribute('aCol', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => c3('#2b2320')).flat(), 3)); const m = new THREE.Mesh(g, wet); m.position.set(0, -0.015, z); m.frustumCulled = false; this.head.add(m); } // halter
    for (const [s, f] of [[1, 1], [-1, 1], [1, 0], [-1, 0]]) { const g = new THREE.Group(); g.position.set(s * 0.15, f ? -0.12 : 0.02, f ? 0.5 : -0.62); g.rotation.x = f ? 0.02 : -0.03; this.body.add(g); const L = f ? 1 : 1.14, paint = (z) => mix(coat, dark, (z / L - 0.5) * 6);
      hair(down(skin(f ? [[-0.12, 0, 0.09, 0.14], [0.12, 0, 0.085, 0.115], [0.34, 0, 0.058, 0.07], [0.47, 0, 0.055, 0.06], [0.55, 0, 0.034, 0.042], [0.78, 0, 0.032, 0.038], [0.84, 0, 0.042, 0.046], [0.9, 0, 0.034, 0.038], [0.93, 0.012, 0.05, 0.058], [1, 0.02, 0.06, 0.072]] : [[-0.1, 0, 0.12, 0.2], [0.16, 0.02, 0.105, 0.17], [0.4, -0.02, 0.062, 0.085], [0.56, -0.07, 0.05, 0.07], [0.68, -0.055, 0.036, 0.046], [0.92, -0.02, 0.034, 0.04], [0.98, -0.01, 0.043, 0.048], [1.04, 0, 0.035, 0.038], [1.07, 0.012, 0.05, 0.058], [1.14, 0.02, 0.06, 0.072]], paint, 12)), g); }
    this.tail = new THREE.Group(); this.tail.position.set(0, 0.26, -0.83); this.body.add(this.tail); hair(down(skin([[-0.02, 0, 0.03, 0.03], [0.15, 0.05, 0.045, 0.05], [0.5, 0.1, 0.075, 0.07], [0.8, 0.09, 0.04, 0.04], [0.92, 0.08, 0.005, 0.005]], () => dark, 10)), this.tail);
  }
  update(dt, height, me) {
    this.t += dt; const t = this.t, d = Math.hypot(me.x - this.x, me.z - this.z), want = d < 9 || Math.sin(t * 0.11) > 0.8 ? 0 : 1; this.graze += (want - this.graze) * Math.min(1, dt * 0.9); const g = this.graze * this.graze * (3 - 2 * this.graze), sn = Math.sin;
    const y = height(this.x, this.z), fy = height(this.x + sn(this.yaw) * 0.6, this.z + Math.cos(this.yaw) * 0.6); this.group.position.set(this.x, y, this.z); this.group.rotation.set(-(fy - y) * 1.2, this.yaw, 0, 'YXZ');
    let look = d < 14 ? Math.atan2(me.x - this.x, me.z - this.z) - this.yaw : 0; look = Math.atan2(sn(look), Math.cos(look)); look = Math.abs(look) < 1.9 ? Math.max(-0.9, Math.min(0.9, look)) * (1 - g) : 0; this.look = (this.look || 0) + (look - (this.look || 0)) * Math.min(1, dt * 2);
    this.neck.rotation.set(-0.85 + g * 2, this.look * 0.7 + g * 0.12 * sn(t * 0.6), 0, 'YXZ'); this.head.rotation.set(1.3 - g * 0.85 + g * 0.05 * sn(t * 5), 0, 0); this.body.position.y = 1.12 + sn(t * 1.3) * 0.003;
    this.tail.rotation.set(0.1, 0, sn(t * 1.9) * 0.18 + Math.max(0, sn(t * 0.7) - 0.8) * sn(t * 9) * 2); this.ears.forEach((e, i) => { e.rotation.y = 0.5 * Math.max(0, sn(t * 0.8 + i * 2)) ** 6; });
  }
}
