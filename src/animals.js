// The Dalmatian and two cats, each a jointed body in a real coat, with somewhere to be.
import * as THREE from 'three';
import { mat } from './glsl.js';
import { rng, clamp, lerp } from './noise.js';

const FV = /* glsl */ `attribute vec3 aCol; attribute float aLen; uniform float uShells,uFur; varying vec3 vP,vN,vC; varying vec2 vU; varying float vS;
void main(){ float s=float(gl_InstanceID)/uShells; vS=s; vec4 w=modelMatrix*vec4(position,1.); vec3 n=normalize(mat3(modelMatrix)*normal);
  float L=uFur*aLen; vec3 lie=normalize(mat3(modelMatrix)*vec3(0.,0.,-1.)); w.xyz+=n*L*s*.8+(lie*.55+vec3(0.,-.45,0.))*L*s*s+vec3(uWindDir.x,0.,uWindDir.y)*L*s*s*.35*(gust(w.xz)-.2)*uWind;
  vP=w.xyz; vN=n; vC=aCol; vU=uv; gl_Position=projectionMatrix*viewMatrix*w; }`;
const FF = /* glsl */ `uniform float uDense,uStripe,uSpot; uniform vec3 uMark; varying vec3 vP,vN,vC; varying vec2 vU; varying float vS;
void main(){ vec2 q=vU*uDense; float r=hash(floor(q)); vec2 f=fract(q)-.5; if(vS>.01&&(r<vS*.9||length(f)>.62*(1.15-vS))) discard;
  vec3 c=vC; float t=vU.y*uStripe+(texture2D(tNoise,vU*1.7).r-.5)*3.2; c=mix(c,uMark,step(.01,uStripe)*smoothstep(.15,.5,sin(t))*smoothstep(.02,.2,dot(vC,vec3(.4))-.02)*step(vC.b,.42));
  float blank=step(.97,vC.r); c*=1.-.14*blank*step(.01,uSpot); if(uSpot>.01&&vC.b>.3&&blank<.5){ vec2 g=vU*uSpot+(texture2D(tNoise,vU*3.1).rg-.5)*.9,id=floor(g); float k=0.; for(int a=-1;a<2;a++) for(int b=-1;b<2;b++){ vec2 e=id+vec2(a,b); float z=hash(e+7.); vec2 o=e+.5+(vec2(hash(e),hash(e+19.))-.5)*.75; k=max(k,1.-smoothstep(-.05,.05,length((g-o)*vec2(1.,.8))-(z<.22?0.:.16+.24*z))); } c=mix(c,vec3(.012,.012,.014),k*step(.25,uSpot)*smoothstep(.30,.42,vC.b)); }
  c*=mix(.52,1.12,mix(.75,vS,smoothstep(0.,.05,uDense)))*mix(.86,1.1,r); vec3 V=normalize(cameraPosition-vP),n=normalize(vN+(vec3(r,hash(floor(q)+9.),hash(floor(q)+4.))-.5)*.45);
  float sh=terrShadow(vP)*cloudShadow(vP)*mapShadow(vP,.2); gl_FragColor=vec4(fogged(shade(c,n,V,sh,mix(.7,1.,n.y*.5+.5),.12),vP),1.); }`;
const FS = `varying vec3 vP,vN,vC; varying vec2 vU; varying float vS; void main(){ if(vS>.4) discard; gl_FragColor=vec4((uShadowM*vec4(vP,1.)).z,0.,0.,1.); }`;
const WET = { vertexShader: 'attribute vec3 aCol; varying vec3 vP,vN,vC; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vC=aCol; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'varying vec3 vP,vN,vC; void main(){ vec3 n=normalize(vN),V=normalize(cameraPosition-vP); float sh=terrShadow(vP)*mapShadow(vP,.2); vec3 o=shade(vC,n,V,sh,1.,0.)+pow(sat(dot(n,normalize(V+normalize(uSunDir+vec3(0.,.6,0.))))),220.)*(uAmbSky+uSunCol*.3); gl_FragColor=vec4(fogged(o,vP),1.); }' };
const c3 = (h) => new THREE.Color(h).toArray();

// Skin over rings [z, y, half width, half height, fur]; colour(z, angle) paints it.
function skin(rings, paint, seg = 16) {
  const p = [], u = [], c = [], l = [], ix = [], n = rings.length; let len = 0;
  const add = (z, y, rx, ry, fur, v) => { for (let i = 0; i <= seg; i++) { const a = (i / seg) * 6.2832; p.push(Math.sin(a) * rx, y + Math.cos(a) * ry, z); u.push((i / seg) * 6.2832 * Math.max(0.03, (rx + ry) / 2), v); c.push(...paint(z, a, y)); l.push(fur ?? 1); } };
  const R = []; for (let j = 0; j < n - 1; j++) for (let k = 0; k < 3; k++) { const t = k / 3, a = rings[Math.max(0, j - 1)], b = rings[j], d = rings[j + 1], e = rings[Math.min(n - 1, j + 2)], cr = (i) => { const [A, B, C, D] = [a[i] ?? 1, b[i] ?? 1, d[i] ?? 1, e[i] ?? 1]; return B + 0.5 * t * (C - A + t * (2 * A - 5 * B + 4 * C - D + t * (3 * (B - C) + D - A))); }; R.push([cr(0), cr(1), Math.max(0.001, cr(2)), Math.max(0.001, cr(3)), Math.max(0, cr(4))]); } R.push(rings[n - 1]);
  R.forEach((r, j) => { if (j) len += Math.hypot(r[0] - R[j - 1][0], r[1] - R[j - 1][1]); add(r[0], r[1], r[2], r[3], r[4], len); });
  for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute; g.setAttribute('position', new F(p, 3)); g.setAttribute('uv', new F(u, 2)); g.setAttribute('aCol', new F(c, 3)); g.setAttribute('aLen', new F(l, 1)); g.setIndex(ix); g.computeVertexNormals();
  const N = g.attributes.normal; for (let j = 0; j < R.length; j++) { const a = j * (seg + 1), b = a + seg, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), q = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / q, y / q, z / q); N.setXYZ(b, x / q, y / q, z / q); }
  let s = 0; for (let i = 0; i < N.count; i++) s += N.getX(i) * p[i * 3] + N.getY(i) * (p[i * 3 + 1] - rings[n >> 1][1]); if (s < 0) for (let i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); return g;
}
export { skin, FV, FF, FS, WET, c3 };
const flat = (h) => () => c3(h);

const SPECIES = {
  dog: { H: 0.60, stride: 0.3, lift: 0.09, leg: [0.3, 0.32], foot: 0.035, fz: 0.27, hz: -0.32, wide: 0.105, fur: 0.068, shells: 18, dense: 230, walk: 1.15, run: 3.6, neck: [0, 0.10, 0.36], tail: [7, 0.075, 0.028], tailUp: 0.5, sitH: 0.36, lieH: 0.17 },
  dalmatian: { H: 0.555, stride: 0.31, lift: 0.09, leg: [0.285, 0.3], foot: 0.03, fz: 0.25, hz: -0.32, wide: 0.075, fur: 0.007, shells: 5, dense: 700, walk: 1.2, run: 4.1, neck: [0, 0.09, 0.31], tail: [8, 0.06, 0.0165], tailUp: 0.4, sitH: 0.335, lieH: 0.13 },
  cat: { H: 0.2, stride: 0.12, lift: 0.032, leg: [0.1, 0.107], foot: 0.014, fz: 0.115, hz: -0.135, wide: 0.036, fur: 0.012, shells: 11, dense: 620, walk: 0.55, run: 2.6, neck: [0, 0.03, 0.142], tail: [9, 0.036, 0.0095], tailUp: 0.2, sitH: 0.128, lieH: 0.066 },
};

// The body from above, nose to tail: [along, half width]. Used to keep every part of it out of things and of each other.
const SHAPE = { dog: [[0.7, 0.12], [0.35, 0.16], [0, 0.16], [-0.4, 0.15], [-0.72, 0.05]], cat: [[0.22, 0.05], [0.06, 0.07], [-0.14, 0.07], [-0.34, 0.03]] };

export class Beast {
  constructor(kind, coat, opt) {
    Object.assign(this, { kind, S: SPECIES[coat.species || kind], ...opt }); const S = this.S; this.group = new THREE.Group(); this.body = new THREE.Group(); this.group.add(this.body);
    const u = { uShells: { value: S.shells }, uFur: { value: S.fur }, uDense: { value: S.dense }, uStripe: { value: coat.stripe || 0 }, uSpot: { value: coat.spot || 0 }, uMark: { value: new THREE.Color(coat.mark || '#000') } };
    const fur = mat({ uniforms: u, vertexShader: FV, fragmentShader: FF }), sh = mat({ uniforms: u, side: THREE.DoubleSide, vertexShader: FV, fragmentShader: FS }), wet = mat({ ...WET });
    fur.side = THREE.DoubleSide;
    const hair = (g, parent, shells = S.shells) => { const m = new THREE.InstancedMesh(g, fur, shells); m.frustumCulled = false; m.shadowMat = sh; parent.add(m); return m; };
    const bead = (r, color, x, y, z, parent, sc = [1, 1, 1]) => { const g = new THREE.SphereGeometry(r, 12, 9); g.setAttribute('aCol', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => c3(color)).flat(), 3)); const m = new THREE.Mesh(g, wet); m.position.set(x, y, z); m.scale.set(...sc); m.frustumCulled = false; parent.add(m); return m; };
    const P = coat.paint, dog = kind === 'dog', lean = coat.species === 'dalmatian';
    // torso, front is +z
    hair(skin(lean ? [[-0.42, 0.03, 0.01, 0.01], [-0.4, 0.025, 0.07, 0.08], [-0.31, 0.012, 0.112, 0.128], [-0.16, 0.02, 0.1, 0.108], [0, -0.005, 0.112, 0.142], [0.14, -0.035, 0.125, 0.185], [0.25, -0.025, 0.117, 0.18], [0.33, 0.015, 0.09, 0.135], [0.375, 0.04, 0.01, 0.01]] : dog ? [[-0.46, 0.02, 0.01, 0.01], [-0.44, 0.01, 0.1, 0.11], [-0.32, 0, 0.145, 0.165], [-0.1, -0.005, 0.135, 0.155], [0.12, -0.035, 0.15, 0.2], [0.28, -0.02, 0.145, 0.195], [0.38, 0.03, 0.11, 0.15], [0.43, 0.05, 0.01, 0.01]] : [[-0.19, 0, 0.004, 0.004], [-0.18, 0, 0.036, 0.042], [-0.13, -0.002, 0.06, 0.066], [-0.03, -0.01, 0.06, 0.068], [0.06, -0.008, 0.055, 0.067], [0.12, 0, 0.047, 0.058], [0.16, 0.008, 0.032, 0.042], [0.175, 0.01, 0.004, 0.004]], P.body, 22), this.body);
    // neck and head
    this.neck = new THREE.Group(); this.neck.position.set(...S.neck); this.body.add(this.neck); const nl = dog ? 0.24 : 0.066;
    hair(skin(lean ? [[-0.11, -0.05, 0.085, 0.115], [0, -0.012, 0.073, 0.09], [0.11, 0, 0.064, 0.075], [0.22, 0, 0.06, 0.068]] : dog ? [[-0.12, -0.05, 0.1, 0.12, 1.2], [0, -0.01, 0.115, 0.135, 1.5], [0.12, 0, 0.1, 0.115, 1.5], [0.22, 0, 0.085, 0.095, 1.1]] : [[-0.045, -0.012, 0.034, 0.042], [0, 0, 0.036, 0.042], [0.04, 0, 0.034, 0.038], [0.075, 0, 0.03, 0.032]], P.neck || P.body), this.neck);
    this.head = new THREE.Group(); this.head.position.set(0, 0, nl); this.neck.add(this.head);
    if (dog) {
      hair(skin(lean ? [[-0.09, 0.02, 0.01, 0.01, 0.6], [-0.07, 0.025, 0.062, 0.062, 0.7], [0, 0.034, 0.077, 0.074, 0.55], [0.06, 0.026, 0.066, 0.064, 0.35], [0.1, 0.002, 0.046, 0.05, 0.2], [0.18, -0.012, 0.039, 0.041, 0.15], [0.235, -0.015, 0.033, 0.034, 0.12], [0.25, -0.016, 0.005, 0.005, 0.1]] : [[-0.1, 0.02, 0.01, 0.01, 0.6], [-0.08, 0.025, 0.075, 0.075, 0.7], [0, 0.035, 0.097, 0.092, 0.55], [0.075, 0.02, 0.08, 0.078, 0.35], [0.12, -0.005, 0.055, 0.058, 0.2], [0.19, -0.018, 0.045, 0.045, 0.15], [0.235, -0.02, 0.036, 0.036, 0.12], [0.25, -0.02, 0.005, 0.005, 0.1]], P.head), this.head);
      bead(0.02, '#15110f', 0, 0.002, 0.248, this.head, [1.15, 0.85, 0.8]); for (const q of [-1, 1]) { bead(lean ? 0.0125 : 0.0135, '#2a1609', q * (lean ? 0.043 : 0.05), lean ? 0.047 : 0.052, lean ? 0.082 : 0.088, this.head); const e = new THREE.Group(); e.position.set(q * (lean ? 0.066 : 0.088), lean ? 0.074 : 0.075, -0.012); e.rotation.set(0.15, 0, q * 0.42); this.head.add(e); hair(skin([[-0.045, -0.055, 0.004, 0.012, 0.25], [-0.03, -0.055, 0.013, 0.055, 0.3], [0.005, -0.055, 0.015, 0.075, 0.3], [0.035, -0.045, 0.012, 0.05, 0.3], [0.05, -0.04, 0.004, 0.012, 0.25]], P.ear, 10), e, 8); (this.ears ||= []).push(e); }
      this.jaw = new THREE.Group(); this.jaw.position.set(0, -0.045, 0.07); this.head.add(this.jaw); hair(skin([[-0.02, 0, 0.03, 0.02, 0.2], [0.05, -0.008, 0.034, 0.018, 0.2], [0.12, -0.004, 0.026, 0.014, 0.15], [0.145, 0, 0.004, 0.004, 0.1]], P.head, 10), this.jaw, 6); this.tongue = bead(0.02, '#c9596a', 0, 0.007, 0.105, this.jaw, [1, 0.35, 2.3]);
    } else {
      hair(skin([[-0.042, 0.004, 0.004, 0.004, 0.8], [-0.034, 0.006, 0.027, 0.027, 0.9], [0, 0.01, 0.041, 0.036, 0.8], [0.022, 0.006, 0.037, 0.032, 0.6], [0.038, -0.003, 0.023, 0.021, 0.35], [0.05, -0.007, 0.015, 0.013, 0.2], [0.054, -0.007, 0.002, 0.002, 0.2]], P.head), this.head);
      bead(0.0042, coat.nose || '#c77f77', 0, -0.0005, 0.0535, this.head, [1.2, 0.8, 0.8]);
      for (const q of [-1, 1]) { bead(0.0085, coat.eyes || '#a9b84a', q * 0.0195, 0.013, 0.0305, this.head, [1, 1, 0.75]); bead(0.0062, '#0b0a08', q * 0.0205, 0.0132, 0.0335, this.head, [0.42, 1.05, 0.75]); const e = new THREE.Group(); e.position.set(q * 0.0235, 0.034, -0.002); e.rotation.set(-0.1, q * 0.35, q * -0.24); this.head.add(e); const g = new THREE.ConeGeometry(0.0165, 0.036, 12, 4).translate(0, 0.012, 0).scale(1, 1, 0.42), n = g.attributes.position.count; g.setAttribute('aCol', new THREE.Float32BufferAttribute(Array.from({ length: n }, (_, i) => (g.attributes.position.getZ(i) > 0.003 && g.attributes.position.getY(i) < 0.02 ? c3('#d39a8c') : P.ear())).flat(), 3)); g.setAttribute('aLen', new THREE.Float32BufferAttribute(new Float32Array(n).fill(0.3), 1)); hair(g, e, 5); (this.ears ||= []).push(e); }
      const w = []; for (const q of [-1, 1]) for (let i = 0; i < 5; i++) w.push(q * 0.011, -0.008 + i * 0.0015, 0.048, q * (0.056 + i * 0.002), -0.02 + i * 0.009, 0.046 - i * 0.002); const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(w, 3)); const wl = new THREE.LineSegments(wg, mat({ vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(uAmbSky+uSunCol*.25,1.); }' })); wl.frustumCulled = false; this.head.add(wl);
    }
    // legs: two bones and a paw each, bent by where the foot must be
    this.legs = [[1, 1], [-1, 1], [1, 0], [-1, 0]].map(([side, front], i) => {
      const hip = new THREE.Group(), knee = new THREE.Group(), paw = new THREE.Group(), [a, b] = S.leg; hip.position.set(side * S.wide, front ? (dog ? -0.06 : -0.02) : dog ? -0.02 : -0.008, front ? S.fz : S.hz); this.body.add(hip); hip.add(knee); knee.position.y = -a; knee.add(paw); paw.position.y = -b;
      const t = dog ? (lean ? (front ? 0.05 : 0.076) : front ? 0.066 : 0.092) : front ? 0.024 : 0.036, m = dog ? (lean ? 0.029 : 0.041) : 0.0155, f = dog ? (lean ? 0.0215 : 0.034) : 0.012, down = (g) => g.rotateX(Math.PI / 2), col = P.leg;
      hair(down(skin([[-0.35 * a, 0, t * 0.5, t * 0.7, 0.9], [0, 0, t * 0.85, t * 1.25, 1], [a * 0.5, 0, t * 0.75, t * 0.95, 0.9], [a, 0, m, m * 1.15, 0.6], [a + m * 0.8, 0, m * 0.3, m * 0.3, 0.4]], (z, q) => col(z / (a + b), q), 12)), hip, dog ? 12 : 8); hair(down(skin([[-m * 0.7, 0, m * 0.4, m * 0.5, 0.5], [0, 0, m * 0.98, m * 1.1, 0.6], [b * 0.45, 0, f * 1.02, f * 1.1, 0.5], [b, 0, f, f, 0.35]], (z, q) => col((a + z) / (a + b), q), 12)), knee, dog ? 10 : 7);
      hair(skin(dog ? [[-0.035, 0, 0.012, 0.012, 0.3], [-0.02, 0, 0.034, 0.026, 0.35], [0.025, -0.006, 0.04, 0.026, 0.35], [0.055, -0.012, 0.03, 0.018, 0.3], [0.066, -0.014, 0.004, 0.004, 0.2]] : [[-0.012, 0, 0.004, 0.004, 0.3], [-0.006, 0, 0.0115, 0.01, 0.35], [0.01, -0.002, 0.0145, 0.01, 0.35], [0.022, -0.004, 0.011, 0.0075, 0.3], [0.026, -0.005, 0.0015, 0.0015, 0.2]], () => col(1, 0), 12), paw, 6);
      return { hip, knee, paw, side, front, phase: [0, 0.5, 0.5, 0][i] + (dog ? 0 : front ? 0.12 : 0) };
    });
    // tail
    this.tail = []; let par = this.body; const [tn, tl, tr] = S.tail; for (let i = 0; i < tn; i++) { const g = new THREE.Group(); g.position.set(0, i ? 0 : dog ? 0.06 : 0.015, i ? -tl : lean ? -0.385 : dog ? -0.42 : -0.172); par.add(g); const f = i / tn, bush = lean ? 0.5 : dog ? 1.6 * Math.sin(Math.PI * Math.min(1, f + 0.25)) : 0.7, tp = lean ? 0.68 : 0.45, r0 = tr * (1 - f * tp), r1 = tr * (1 - (i + 1) / tn * tp) * (i === tn - 1 ? 0.35 : 1); hair(skin([[-tl * 1.12, 0, r1 * 0.8, r1 * 0.8, bush], [-tl * 0.5, 0, (r0 + r1) / 2, (r0 + r1) / 2, bush], [tl * 0.12, 0, r0 * 0.8, r0 * 0.8, bush]], (z, a) => P.tail(f, a), 10), g, dog ? 12 : 7); this.tail.push(g); par = g; }
    if (coat.collar) { const g = new THREE.TorusGeometry(0.128, 0.011, 8, 28).scale(0.92, 1.05, 1); g.setAttribute('aCol', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => c3(coat.collar)).flat(), 3)); const m = new THREE.Mesh(g, wet); m.position.z = 0.1; m.scale.setScalar(lean ? 0.6 : 1.22); this.neck.add(m); }
    this.r = rng(opt.seed); this.yaw = this.r() * 6; this.speed = 0; this.cyc = 0; this.t = this.r() * 50; this.sit = this.lie = this.curl = 0; this.mood = 'idle'; this.wait = 2 + this.r() * 3; this.look = 0; this.lookY = 0; this.y = null; this.goal = null; this.called = 0;
  }
  call() { this.called = this.kind === 'dog' ? 22 : 14; this.wait = 0; this.mood = 'come'; }
  // Slides the whole body clear of walls, furniture, trunks, the others and your legs; if there is no room, it stays as it was.
  settle(w, x0, z0, yaw0) {
    const body = SHAPE[this.kind]; let bad = false;
    for (let n = 0; n < 6; n++) {
      bad = false; const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), away = (x, z, r, X, Z, R) => { const dx = x - X, dz = z - Z, d = Math.hypot(dx, dz) || 1e-3, k = r + R - d; if (k > 0) { this.x += (dx / d) * k * 0.5; this.z += (dz / d) * k * 0.5; } };
      if (n < 3) for (const [a, r] of body) { const x = this.x + sn * a, z = this.z + cs * a; if (w.legs) away(x, z, r, w.me.x, w.me.z, 0.25); for (const b of w.beasts) if (b !== this) for (const [c, R] of SHAPE[b.kind]) away(x, z, r, b.x + Math.sin(b.yaw) * c, b.z + Math.cos(b.yaw) * c, R); }
      for (const [a, r] of body) { const x = this.x + sn * a, z = this.z + cs * a, o = w.push(x, z, r); if (o) { this.x += o[0] - x; this.z += o[1] - z; bad = true; } }
      if (!bad && n > 2) break;
    }
    if (bad && !this.trapped) { this.x = x0; this.z = z0; this.yaw = yaw0; } this.trapped = body.some(([a, r]) => w.push(this.x + Math.sin(this.yaw) * a, this.z + Math.cos(this.yaw) * a, r - 0.02));
  }
  // world: height(x,z), push(x,z,r), clear(a,b), the other animals, player position
  decide(w) {
    const r = this.r(), dp = Math.hypot(w.me.x - this.x, w.me.z - this.z);
    if (this.kind === 'dog' && dp > 9 && dp < 220 && w.walking) { this.mood = 'come'; this.called = 9; return; }
    if (r < 0.52) { for (let i = 0; i < 24; i++) { const a = this.r() * 6.28, d = 2 + this.r() * (this.kind === 'dog' ? 9 : 6), x = this.x + Math.cos(a) * d, z = this.z + Math.sin(a) * d; if (Math.hypot(x - this.home[0], z - this.home[1]) < this.range && w.clear(this.x, this.z, x, z)) { this.goal = [x, z]; this.pace = this.S.walk * (this.r() < 0.15 ? 1.9 : 1); this.mood = 'go'; return; } } }
    if (r < 0.8) { this.mood = 'sit'; this.wait = 5 + this.r() * 10; } else if (r < 0.94) { this.mood = 'lie'; this.wait = 12 + this.r() * 18; } else { this.mood = 'idle'; this.wait = 2 + this.r() * 4; }
  }
  update(dt, w) {
    const S = this.S, dog = this.kind === 'dog', me = w.me, dx0 = me.x - this.x, dz0 = me.z - this.z, dp = Math.hypot(dx0, dz0); this.t += dt; this.called = Math.max(0, this.called - dt); let want = 0, turn = 0;
    if (this.mood === 'come') { const stop = dog ? 1.9 : 1.5; if (!this.called && dp < 6) { this.mood = 'sit'; this.wait = 6; } else if (dp > stop + (this.near ? 1.4 : 0)) { this.near = false; const v = dog ? (dp > 6 ? S.run * clamp(dp / 14, 1, 1.9) : S.walk * 1.4) : dp > 5 ? S.run * 0.7 : S.walk * 1.2; want = v; turn = Math.atan2(dx0, dz0); if (!w.clear(this.x, this.z, this.x + (dx0 / dp) * 2.2, this.z + (dz0 / dp) * 2.2)) { for (const q of [0.6, -0.6, 1.1, -1.1, 1.7, -1.7, 2.4]) if (w.clear(this.x, this.z, this.x + Math.sin(turn + q) * 2.4, this.z + Math.cos(turn + q) * 2.4)) { turn += q; break; } } if (!this.called) this.called = 1; } else { this.near = true; if (!this.called) this.mood = 'sit'; this.wait = 7; } }
    else if (this.mood === 'go') { const gx = this.goal[0] - this.x, gz = this.goal[1] - this.z, d = Math.hypot(gx, gz); if (d < 0.25 || this.stuck > 0.6) { this.mood = 'idle'; this.wait = 1 + this.r() * 3; } else { want = this.pace; turn = Math.atan2(gx, gz); } }
    else { this.wait -= dt; if (this.wait <= 0 || (dog && w.walking && dp > 12 && dp < 220)) this.decide(w); }
    const up = 1 - Math.max(this.sit, this.lie); want *= up > 0.85 ? 1 : 0; this.speed += (want - this.speed) * Math.min(1, dt * 5);
    const yaw0 = this.yaw; if (want) { if (this.mood === 'come' && this.veerT) turn += this.veer; let d = turn - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += clamp(d, -1, 1) * Math.min(1, dt * (dog ? 4 : 5)); }
    const step = this.speed * dt, x0 = this.x, z0 = this.z; this.x += Math.sin(this.yaw) * step; this.z += Math.cos(this.yaw) * step; this.settle(w, x0, z0, yaw0);
    const went = Math.hypot(this.x - x0, this.z - z0); this.stuck = want > 0.1 && went < step * 0.35 ? (this.stuck || 0) + dt : 0; if (this.stuck > 0.6 && this.mood === 'come') { this.veer = this.r() < 0.5 ? -1.5 : 1.5; this.veerT = 1.1; } this.veerT = Math.max(0, (this.veerT || 0) - dt);
    const e = Math.min(1, dt * 2.4), idle = this.speed < 0.05; this.sit += ((this.mood === 'sit' || (this.mood === 'come' && this.near && idle) ? 1 : 0) - this.sit) * e; this.lie += ((this.mood === 'lie' ? 1 : 0) - this.lie) * e;
    this.pose(dt, w, dp, dx0, dz0);
  }
  pose(dt, w, dp, dx0, dz0) {
    const S = this.S, dog = this.kind === 'dog', sit = this.sit * (1 - this.lie), lie = this.lie, v = this.speed, gy = w.height(this.x, this.z), t = this.t, sn = Math.sin, cs = Math.cos;
    this.y = this.y === null ? gy : lerp(this.y, gy, Math.min(1, dt * 12)); const reach = S.stride * clamp(0.55 + v / S.run, 0.55, 1.7), hz = v / (reach * 2.05); this.cyc += dt * hz; const go = clamp(v / 0.25);
    const fwdH = w.height(this.x + sn(this.yaw) * 0.4, this.z + cs(this.yaw) * 0.4), slope = Math.atan2(fwdH - gy, 0.4);
    this.group.position.set(this.x, this.y, this.z); this.group.rotation.set(0, this.yaw, 0);
    const br = sn(t * (dog ? 2.6 : 1.9)) * 0.004 * (dog ? 1 : 0.35), bob = Math.abs(sn(this.cyc * 6.283)) * S.lift * 0.22 * go, H = lerp(lerp(S.H, S.sitH, sit), S.lieH, lie) + br + bob, pitch = lerp(-slope * 0.8, dog ? -0.72 : -0.8, sit) * (1 - lie);
    this.body.position.set(0, H, 0); this.body.rotation.set(pitch, sn(this.cyc * 6.283) * 0.04 * go, lie * 0.1); const cp = cs(pitch), sp = sn(pitch), [a, b] = S.leg;
    for (const L of this.legs) {
      // where the paw belongs, measured from the animal's middle on the ground
      const ph = (this.cyc + L.phase) % 1, st = ph < 0.6 ? 1 - (ph / 0.6) * 2 : -1 + ((ph - 0.6) / 0.4) * 2, air = ph < 0.6 ? 0 : sn(((ph - 0.6) / 0.4) * Math.PI), bz = L.front ? S.fz : S.hz;
      let fz = bz + st * reach * 0.5 * go, fy = S.foot + air * S.lift * go * (1 + v / S.run); if (L.front) { fz = lerp(fz, S.fz + (dog ? 0.03 : 0.0), sit); fz = lerp(fz, S.fz + (dog ? 0.36 : 0.12), lie); } else { fz = lerp(fz, S.hz + (dog ? 0.3 : 0.13), sit); fz = lerp(fz, S.hz + (dog ? 0.26 : 0.1), lie); }
      fy += (w.height(this.x + sn(this.yaw) * fz, this.z + cs(this.yaw) * fz) - this.y) * 0.9;
      const hy = L.hip.position.y, hzz = L.hip.position.z, Y0 = fy - H, by = Y0 * cp + fz * sp, bzz = -Y0 * sp + fz * cp, dy = by - hy, dz = bzz - hzz, D = clamp(Math.hypot(dy, dz), 0.12 * (a + b), (a + b) * 0.998), base = Math.atan2(-dz, -dy), al = Math.acos(clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1)), be = Math.acos(clamp((b * b + D * D - a * a) / (2 * b * D), -1, 1)), q = L.front ? 1 : -1;
      L.hip.rotation.x = base + q * al; L.knee.rotation.x = -q * (al + be); L.paw.rotation.x = -(base - q * be) - pitch + air * 0.7 * go; L.hip.rotation.z = L.side * (L.front ? 0 : 0.24 * sit + 0.2 * lie);
    }
    // eyes on you when you are close, otherwise on whatever moves
    const turned = Math.atan2(dx0, dz0) - this.yaw, ang = Math.atan2(sn(turned), cs(turned)), watch = dp < (dog ? 9 : 5) && Math.abs(ang) < 1.7, sleepy = lie * (0.5 + 0.5 * sn(t * 0.13 + this.seed)) > 0.55; this.look += ((sleepy ? 0 : watch ? clamp(ang, -1.15, 1.15) : 0.6 * sn(t * 0.37 + this.seed) * sn(t * 0.23)) - this.look) * Math.min(1, dt * 3);
    const eye = watch && !sleepy ? Math.atan2(w.me.y - (this.y + H + S.H * 0.3), dp) : 0; this.lookY += (eye - this.lookY) * Math.min(1, dt * 3); const down = sleepy ? 1 : 0; this.nod = lerp(this.nod ?? 0, down, Math.min(1, dt * 1.5));
    const nk = lerp(dog ? -0.62 : -0.55, dog ? -0.35 : -0.35, go) + this.nod * (dog ? 0.75 : 0.7); this.neck.rotation.set(nk - pitch * 0.45, this.look * 0.5, 0); this.head.rotation.set(-nk - pitch * 0.55 - this.lookY * 0.8 + this.nod * 0.15 + sn(this.cyc * 12.566) * 0.03 * go, this.look * 0.5, watch && dog ? 0.12 * sn(t * 0.5) : 0);
    if (dog) { const pant = clamp(v / 2 + (watch ? 0.5 : 0.25) - this.nod); this.jaw.rotation.x = pant * (0.2 + 0.06 * sn(t * 17)); this.tongue.scale.z = 1.4 + pant * 1.3; for (const e of this.ears) e.rotation.x = 0.15 + sn(this.cyc * 12.566) * 0.12 * go; } else this.ears.forEach((e, i) => { const tw = Math.max(0, sn(t * 0.7 + i * 2.1 + this.seed) - 0.94) * 12; e.rotation.z = (i ? -1 : 1) * 0.24 + tw * 0.25; });
    const glad = dog ? clamp((8 - dp) / 6) * (1 - this.nod) : 0, lift = lerp(dog ? -0.55 : -0.75, dog ? 0.25 : go * 0.9, dog ? Math.max(go * 0.7, glad) : go); this.tail.forEach((g, i) => { const f = i / this.tail.length; if (dog) g.rotation.set((i ? 0.13 : lift + 0.2) * (1 - lie * 0.6) - pitch * (i ? 0 : 0.8), sn(t * lerp(1.5, 11, glad) - i * 0.4) * lerp(0.05, 0.17, glad), 0); else { const up = go * (1 - sit); g.rotation.set(i ? lerp(-0.02 + sit * 0.0, 0.1 * (i < 3 ? 1.6 : -0.4), up) : lerp(-0.7, 0.75, up) - pitch * 1.05 + lie * 0.62 + sit * 0.55, (sit + lie) * (i ? 0.3 : 0.3) + sn(t * 1.6 - i * 0.55 + this.seed) * (0.05 + 0.13 * f), 0); } });
  }
}
const W1 = c3('#dfd8c8'), W2 = c3('#cdbb98'), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * clamp(t));
export const COATS = {
  rosso: { stripe: 150, mark: '#a4501a', eyes: '#c79a34', nose: '#d08a7c', paint: { body: (z, a) => mix(c3('#dd8f45'), c3('#f6e6cd'), (-Math.cos(a) - 0.45) * 3), head: (z, a) => mix(c3('#dd8f45'), c3('#f8ecd8'), z > 0.026 && Math.cos(a) < 0.35 ? 1 : (-Math.cos(a) - 0.3) * 2), ear: () => c3('#cf7d36'), leg: (f) => mix(c3('#dd8f45'), c3('#f8ecd8'), (f - 0.66) * 9), tail: () => c3('#d98a42') } },
  dalmata: { species: 'dalmatian', spot: 11.5, collar: '#8e1f24', paint: { body: (z, a) => mix(c3('#efeae0'), c3('#d8c8ae'), Math.max(0, -Math.cos(a)) * 0.35), neck: () => c3('#ece7dd'), head: (z) => (z > 0.015 ? [1, 0.965, 0.89] : c3('#efebe2')), ear: () => c3('#1a1a1c'), leg: (f) => (f > 0.85 ? [1, 0.95, 0.86] : mix(c3('#efeae0'), c3('#d9ccb8'), f * 0.4)), tail: () => c3('#e8dfcf') } },
  grigio: { eyes: '#b9983a', nose: '#3c3b42', paint: { body: (z, a) => mix(c3('#66656f'), c3('#7d7c86'), Math.max(0, Math.cos(a)) * 0.5), head: (z) => mix(c3('#66656f'), c3('#7b7a84'), z > 0.02 ? 0.5 : 0), ear: () => c3('#55545d'), leg: () => c3('#62616b'), tail: () => c3('#5d5c66') } },
};
