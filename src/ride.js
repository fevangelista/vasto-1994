// The red Vespa: parked outside the fence of No. 2, and yours to take anywhere in Vasto.
import * as THREE from 'three';
import { Solid } from './solid.js';
import { vespa } from './props.js';
import { block } from './collide.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), TOP = 16.5; // metres a second, about 60 km/h
export class Vespa {
  constructor(x, z, yaw, floor) {
    this.group = new THREE.Group(); this.group.rotation.order = 'YXZ'; const body = new Solid(), glass = new Solid(); vespa(body, glass); this.group.add(body.mesh(), (this.glass = glass.mesh())); this.floor = floor;
    Object.assign(this, { x, z, yaw, v: 0, steer: 0, lean: 0, pitch: 0, look: 0, on: false, y: floor(x, z, 1e3) }); this.pose();
  }
  pose() { const g = this.group; g.position.set(this.x, this.y, this.z); g.rotation.set(-this.pitch, this.yaw, (this.on ? -0.13 : 0) - this.lean); } // the model leans on its stand; upright when ridden
  shape() { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), P = (a, b) => [this.x + a * c + b * s, this.z - a * s + b * c]; return block([P(-0.3, -0.95), P(0.3, -0.95), P(0.3, 0.85), P(-0.3, 0.85)], this.y + 0.92); }
  // gas and turn are -1, 0 or 1. `bar` says whether the way is too steep, `hit` pushes out of walls.
  drive(dt, gas, turn, { bar, hit, near }) {
    const v0 = this.v, a = gas > 0 ? (v0 < 0 ? 7 : 3.6 * (1 - v0 / TOP)) : gas < 0 ? (v0 > 0.1 ? -8 : v0 > -1.6 ? -1.6 : 0) : -Math.sign(v0) * Math.min(Math.abs(v0) / dt, 0.9 + Math.abs(v0) * 0.08); this.v = clamp(v0 + a * dt, -1.6, TOP);
    this.steer += (turn - this.steer) * Math.min(1, dt * 5); const s = Math.abs(this.v), rate = (this.steer * 1.55 * Math.min(1, s / 2.4)) / (1 + s * 0.09); this.yaw -= rate * dt * Math.sign(this.v || 1); this.lean += (clamp(rate * s * 0.07, -0.5, 0.5) - this.lean) * Math.min(1, dt * 6);
    const dist = this.v * dt, n = Math.max(1, Math.ceil(Math.abs(dist) / 0.15)); let bump = 0;
    for (let i = 0; i < n; i++) {
      const x = this.x + (Math.sin(this.yaw) * dist) / n, z = this.z + (Math.cos(this.yaw) * dist) / n, f = Math.sign(dist) || 1, nose = [x + Math.sin(this.yaw) * 0.55 * f, z + Math.cos(this.yaw) * 0.55 * f];
      if (bar(this.x, this.z, x, z, this.y) || near(x, z)) { bump = Math.abs(this.v); this.v = 0; break; }
      const w = hit(x, z, 0.36, this.y + 0.3), q = w ? null : hit(...nose, 0.3, this.y + 0.3); if (w || q) { const mx = w ? w[0] - x : q[0] - nose[0], mz = w ? w[1] - z : q[1] - nose[1], head = Math.abs(mx * Math.sin(this.yaw) + mz * Math.cos(this.yaw)) / (Math.hypot(mx, mz) || 1); bump = Math.abs(this.v) * head; this.v *= 1 - head * 0.9; if (!bar(this.x, this.z, x + mx, z + mz, this.y)) { this.x = x + mx; this.z = z + mz; } break; } // glance off, or stop dead
      this.x = x; this.z = z;
    }
    const mid = this.floor(this.x, this.z, this.y + 0.3), at = (o) => { const f = this.floor(this.x + Math.sin(this.yaw) * o, this.z + Math.cos(this.yaw) * o, this.y + 0.3); return Math.abs(f - mid) > 0.7 ? mid : f; }, a1 = at(0.62), a0 = at(-0.58), y = (a0 + a1) / 2, k = Math.min(1, dt * 14); this.y += (y - this.y) * k; if (this.y < y - 0.2) this.y = y - 0.2; this.pitch += (clamp(Math.atan2(a1 - a0, 1.2), -0.6, 0.6) - this.pitch) * Math.min(1, dt * 9); this.pose(); return bump;
  }
}
