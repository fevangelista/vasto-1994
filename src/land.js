// The ground, the Adriatic, the summer sky and the mountains behind. Shaders come from the highlands study.
import * as THREE from 'three';
import { SIZE } from './heightmap.js';
import { G, mat } from './glsl.js';
import { rng } from './noise.js';

const LAND = /* glsl */ `
varying vec3 vP;
void main(){
  vec4 s=texture2D(tSurf,hUv(vP.xz)); vec3 n=surfN(s.xy); float g; vec3 V=normalize(cameraPosition-vP); float dist=distance(cameraPosition,vP);
  vec4 d1=texture2D(tNoise,vP.xz*.045),d2=texture2D(tNoise,vP.xz*.9),d3=texture2D(tNoise,vP.xz*5.3);
  n=normalize(n+(vec3(d1.r,.5,d1.g)-.5)*.18);
  vec3 c=groundAlbedo(vP.xz,vP.y,n,g); float near=1.-smoothstep(12.,45.,dist);
  n=normalize(mix(n,bump(n,vP,d2.r*.05+d3.g*.012,1.),near)); // clods and pebbles underfoot
  c*=mix(1.,mix(.72,1.22,d3.r*.5+d2.g*.5),near);
  c*=mix(1.,mix(.62,1.,smoothstep(20.,260.,dist)),g);
  c*=1.+uBrush*(d1.r-.5)*.4; c*=1.+g*.3*(gust(vP.xz)-.5)*smoothstep(60.,200.,dist);
  float k=inCore(vP.xz),wood=0.; if(k<1.) wood=texture2D(tWide,vP.xz/SIZE+.5).b*(1.-k); c=mix(c,uFir*.8,smoothstep(.3,.7,wood)*.75);
  float under=0.,thrown=0.; if(k>0.){ under=texture2D(tShade,coreUv(vP.xz)).r*k;
    vec2 o=uSunDir.xz/max(uSunDir.y,.22)*2.6; thrown=texture2D(tShade,coreUv(vP.xz+o)).r*k; }
  float e=length(vP-uShadowC)/uShadowR, sh=terrShadow(vP)*cloudShadow(vP)*mapShadow(vP,.35)*(1.-thrown*.8*smoothstep(.75,1.,e));
  gl_FragColor=vec4(fogged(shade(c,n,V,sh,1.-under*.45,0.),vP),1.-g*.75);
}`;

export function terrain() {
  const T = 384, tiles = new THREE.Group(), geos = [2, 4, 8, 16].map((cell) => {
    const n = T / cell, W = n + 3, pos = [], ix = [];
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const e = i === 0 || j === 0 || i === W - 1 || j === W - 1;
      pos.push(Math.min(Math.max(i - 1, 0), n) * cell, e ? -cell * 2 : 0, Math.min(Math.max(j - 1, 0), n) * cell);
    }
    for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) {
      const a = j * W + i; ix.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(T / 2, 90, T / 2), 340);
    return g;
  });
  const m = mat({
    side: THREE.DoubleSide,
    vertexShader: `varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); w.y=position.y+hAt(w.xz); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: LAND,
  });
  for (let z = -SIZE / 2; z < SIZE / 2; z += T) for (let x = -SIZE / 2; x < SIZE / 2; x += T) {
    const t = new THREE.Mesh(geos[3], m); t.position.set(x, 0, z); tiles.add(t);
  }
  tiles.update = (cam) => {
    for (const t of tiles.children) {
      const d = Math.hypot(t.position.x + T / 2 - cam.x, t.position.z + T / 2 - cam.z);
      t.geometry = geos[d < 440 ? 0 : d < 900 ? 1 : d < 1900 ? 2 : 3];
    }
  };
  return tiles;
}

export function sky() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(11000, 48, 32), mat({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }`,
    fragmentShader: `varying vec3 vD; void main(){ gl_FragColor=vec4(skyFull(normalize(vD)),1.); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 5;
  return m;
}

export function water() {
  const m = new THREE.Mesh(new THREE.CircleGeometry(10800, 64).rotateX(-Math.PI / 2), mat({
    transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `varying vec3 vP; void main(){ vP=vec3(position.x+cameraPosition.x,uWater,position.z+cameraPosition.z); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: /* glsl */ `
varying vec3 vP;
void main(){
  vec2 p=vP.xz; float dist=distance(cameraPosition,vP); vec3 V=normalize(cameraPosition-vP);
  float depth=uWater-hAt(p); if(max(abs(p.x),abs(p.y))>SIZE*.5) depth=depth>0.?18.:-9.;
  if(depth<-.6) discard;
  vec2 w=uWindDir*uTime*uWind;
  vec4 a=texture2D(tNoise,p*.013+w*.006),b=texture2D(tNoise,p*.047-w.yx*.013),c=texture2D(tNoise,p*.0031+w*.002);
  vec2 r=(vec2(a.a,b.a)+vec2(b.r,a.r)*.6-.8)*(.05+.13*smoothstep(.4,.65,c.r))*exp(-dist*.0006);
  vec3 n=normalize(vec3(r.x,1.,r.y));
  vec3 rd=reflect(-V,n); rd.y=abs(rd.y)+.02; vec3 refl=skyFull(normalize(rd));
  float F=.05+.92*pow(1.-sat(dot(n,V)),3.7); F=mix(F,smoothstep(.12,.55,F)*.85+.08,uToon*.6);
  float sh=terrShadow(vP+vec3(0,1,0))*cloudShadow(vP);
  vec3 body=mix(mix(vec3(.17,.50,.41),uShallow,smoothstep(.3,3.,depth+c.g*1.5)),uDeep,1.-exp(-max(depth-1.,0.)*.12))*(uAmbSky*1.05+uSunCol*.34*sh);
  body*=1.+uBrush*(c.g-.5)*.7;
  refl=mix(refl,refl*mix(vec3(1.),uShallow*1.9+.12,.45),1.-F);          // steep glances keep the water's own colour
  vec3 o=mix(body,refl,F);
  o+=uShallow*uSunCol*.10*sh*smoothstep(.5,.75,b.a*.5+a.a*.5)*exp(-dist*.003); // light caught in ripple faces
  vec3 H=normalize(V+uSunDir); float g=pow(sat(dot(n,H)),420.); g=mix(g,smoothstep(.25,.35,g),uToon);
  o+=uSunCol*g*2.2*sh;
  float e=depth+(b.g-.5)*1.1, f=sin(e*5.5-uTime*1.1)*.5+.5;
  float foam=smoothstep(.55,.15,e)+smoothstep(.75,.9,f)*smoothstep(1.5,.4,e)*.6;
  foam=mix(foam*.55*smoothstep(.35,.6,a.g),smoothstep(.4,.5,foam)*.85,uToon);
  o=mix(o,(uAmbSky+uSunCol*.35*sh)*.95,sat(foam));
  float al=max(max(smoothstep(-.1,1.1,depth)*.9+.05,F),foam);
  gl_FragColor=vec4(fogged(o,vP),sat(al)*smoothstep(-.35,.1,depth));
}`,
  }));
  m.frustumCulled = false; m.renderOrder = 6;
  return m;
}

// The far skyline, worked out from elevation data: the Maiella to the west, the Apennines, the Gargano across the gulf.
export function skyline(hz0, h0) {
  const hz = [...hz0], m0 = hz.length / 2; // close the small gaps between headlands
  for (let i = 0; i < m0; i++) { if (hz0[i * 2] > -0.9) continue; let a = 1, b = 1; while (a < 14 && hz0[((i - a + m0) % m0) * 2] <= -0.9) a++; while (b < 14 && hz0[((i + b) % m0) * 2] <= -0.9) b++; if (a + b > 14) continue; const p = ((i - a + m0) % m0) * 2, q = ((i + b) % m0) * 2, f = a / (a + b); hz[i * 2] = hz0[p] * (1 - f) + hz0[q] * f; hz[i * 2 + 1] = hz0[p + 1] * (1 - f) + hz0[q + 1] * f; }
  const n = hz.length / 2, pos = [], dat = [], ix = [], R = 10400;
  for (let i = 0; i <= n; i++) { const a = ((i % n) / n) * Math.PI * 2, e = hz[(i % n) * 2], r = hz[(i % n) * 2 + 1], x = Math.sin(a) * R, z = -Math.cos(a) * R, no = e <= -0.9; for (const top of [0, 1]) { pos.push(x, no ? -4000 : top ? h0 + e * Math.max(r, 5) * 1000 : -3000, z); dat.push(r, top); } if (i < n) { const k = i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(dat, 2)); g.setIndex(ix);
  const m = new THREE.Mesh(g, mat({ side: THREE.DoubleSide, vertexShader: `attribute vec2 aD; varying vec2 vD; varying vec3 vP; void main(){ vD=aD; vP=position+vec3(cameraPosition.x,0.,cameraPosition.z); vP.y=position.y<-2000.?-400.:cameraPosition.y+(position.y-cameraPosition.y)*10400./(max(aD.x,5.)*1000.); /* true height, seen from wherever you stand */ gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: `varying vec2 vD; varying vec3 vP; void main(){ if(vD.x<12.&&length(cameraPosition.xz)>2500.) discard; /* the near rim is only right from San Sisto */ vec3 d=normalize(vP-cameraPosition); vec3 far=skyBase(normalize(vec3(d.x,max(d.y,0.)+.015,d.z))); float a=atan(d.x,d.z); vec4 q=texture2D(tNoise,vec2(a*9.,vP.y*.0016)); vec3 c=mix(uFir*.8,uRock*.75,smoothstep(20.,50.,vD.x))*(uAmbSky*.7+uSunCol*(.12+.3*q.r)); gl_FragColor=vec4(mix(far,mix(c,uZen*.42+uAmbSky*.2,smoothstep(8.,45.,vD.x)*.75),.2+.6*exp(-vD.x/55.)),1.); }` }));
  m.frustumCulled = false; m.renderOrder = 4; return m;
}

// Grass: instanced blades in tiles around the camera, three distance rings.
const GRASS_V = /* glsl */ `
attribute vec4 aOff; uniform float uTile; uniform vec4 uRing; uniform vec2 uBlade; uniform float uThin;
varying vec3 vP,vN,vC; varying float vT,vS;
void main(){
  vec2 o=modelMatrix[3].xz+aOff.xy*uTile; float d=distance(o,uCam.xz);
  float ring=smoothstep(uRing.x,uRing.y,d)*(1.-smoothstep(uRing.z,uRing.w,d));
  if(ring<=aOff.z){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec4 gc=textureLod(tGround,coreUv(o),0.); vec3 c=gc.rgb; float g=gc.a*inCore(o);
  if(g*1.3<=aOff.w+.12){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec4 s=textureLod(tSurf,hUv(o),0.); vec3 gn=surfN(s.xy);
  float patchy=textureLod(tNoise,o*.021,0.).g;
  float shd=textureLod(tShade,coreUv(o),0.).r; g*=1.-shd*.35;
  if(g*1.3<=aOff.w+.12){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float h=hAt(o);
  float t=position.y, rnd=hash(o*7.13), H=uBlade.y*mix(.3,1.2,patchy)*mix(.6,1.25,rnd)*mix(1.,.6,shd);
  float an=rnd*41.; vec2 dir=vec2(cos(an),sin(an));
  vec2 side=normalize(mix(vec2(-dir.y,dir.x),normalize(vec2(-(uCam.z-o.y),uCam.x-o.x)),.55));
  float w=gust(o); vec2 lean=dir*.28+uWindDir*((w-.32)*1.5+.12*sin(uTime*3.4+rnd*9.+o.x*.6))*uWind;
  float L=length(lean); lean*=min(1.,.95/max(L,.01));
  vec3 p=vec3(o.x,h-.03,o.y); p.xz+=lean*H*t*t; p.y+=H*(t-.35*dot(lean,lean)*t*t);
  p.xz+=side*position.x*uBlade.x*uThin*(1.-t*t*.94)*mix(.8,1.3,rnd);
  vec3 bn=normalize(vec3(dir.x,1.4,dir.y)); vN=normalize(mix(gn,bn,.32*(1.-smoothstep(30.,140.,d))));
  float fl=textureLod(tNoise,o*.009+.4,0.).b, k=hash(o*3.7);
  vec3 tip=c*mix(1.,1.45,sat(w*2.2-.6));
  if(k>.952&&fl>.47){ vec3 fc=k>.984?vec3(.86,.07,.03):k>.97?vec3(.9,.7,.12):vec3(.9,.88,.8); tip=mix(tip,fc,step(.6,t)); }
  vC=mix(c*.34,tip*.84,t); vC*=1.+uBrush*(rnd-.5)*.28; vC=mix(vC,uGrassA*mix(.4,.9,t),shd*.35); vT=t; vP=p; vS=terrShadow(p)*cloudShadow(p);
  #ifdef FAR
  vC=fogged(shade(vC,vN,normalize(cameraPosition-p),vS*mapShadow1(p,.4),.5+.5*t,t*.4),p);
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const GRASS_F = /* glsl */ `
varying vec3 vP,vN,vC; varying float vT,vS;
void main(){
  #ifdef FAR
  gl_FragColor=vec4(vC,.05); return;
  #endif
  float sh=vS*mapShadow(vP,.25);
  gl_FragColor=vec4(fogged(shade(vC,normalize(vN),normalize(cameraPosition-vP),sh,.5+.5*vT,vT*.4),vP),.05);
}`;
export function grass() {
  const root = new THREE.Group(), r = rng(5), rings = [
    { tile: 8, count: 5500, seg: 4, ring: [-2, -1, 13, 18], blade: [0.028, 0.62] },
    { tile: 16, count: 22000, seg: 2, ring: [13, 18, 30, 44], blade: [0.028, 0.62] },
    { tile: 32, count: 20000, seg: 2, ring: [28, 44, 105, 135], blade: [0.06, 0.68] },
    { tile: 48, count: 9000, seg: 1, ring: [100, 135, 190, 240], blade: [0.2, 0.85], far: true },
    { tile: 96, count: 13000, seg: 1, ring: [185, 240, 380, 480], blade: [0.34, 0.95], far: true },
  ];
  for (const R of rings) {
    // One plain mesh per tile rather than instancing: GPUs handle thousands of 3-vertex instances badly.
    // Blades are sorted by thinning rank, so a tile that is 30% faded draws only its first 70%.
    const nv = R.seg * 2 + 1, nt = R.seg * 2 - 1, q = R.tile;
    const pos = new Float32Array(R.count * nv * 3), off = new Float32Array(R.count * nv * 4), ix = new Uint32Array(R.count * nt * 3);
    const rank = Array.from({ length: R.count }, () => r()).sort((a, b) => a - b);
    for (let i = 0, k = 0; i < R.count; i++) {
      const o = [r(), r(), rank[i], r()], v0 = i * nv;
      for (let j = 0; j < nv; j++) {
        pos[(v0 + j) * 3] = j === nv - 1 ? 0 : j & 1 ? 1 : -1; pos[(v0 + j) * 3 + 1] = (j >> 1) / R.seg;
        off.set(o, (v0 + j) * 4);
      }
      for (let j = 0; j < R.seg - 1; j++) { const a = v0 + j * 2; for (const e of [a, a + 1, a + 2, a + 2, a + 1, a + 3]) ix[k++] = e; }
      ix[k++] = v0 + nv - 3; ix[k++] = v0 + nv - 2; ix[k++] = v0 + nv - 1;
    }
    const g = new THREE.BufferGeometry(); R.nt = nt;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aOff', new THREE.BufferAttribute(off, 4)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    const m = mat({ side: THREE.DoubleSide, vertexShader: GRASS_V, fragmentShader: GRASS_F, defines: R.far ? { FAR: 1 } : {},
      uniforms: { uTile: { value: q }, uRing: { value: new THREE.Vector4(...R.ring) }, uBlade: { value: new THREE.Vector2(...R.blade) }, uThin: { value: R.tile === 8 ? 0.26 : R.tile === 16 ? 0.5 : 1 } } });
    R.uRing = m.uniforms.uRing.value;
    const n = Math.ceil(R.ring[3] / q);
    R.meshes = [];
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const own = new THREE.BufferGeometry(); for (const k in g.attributes) own.setAttribute(k, g.attributes[k]); own.setIndex(g.index); // shared buffers, own draw range
      const t = new THREE.Mesh(own, m); t.frustumCulled = false; t.cell = [i, j]; root.add(t); R.meshes.push(t);
    }
  }
  const S = new THREE.Sphere();
  root.update = (cam, frustum, height) => {
    for (const R of rings) {
      const q = R.tile, cx = Math.floor(cam.x / q), cz = Math.floor(cam.z / q);
      for (const t of R.meshes) {
        const x = (cx + t.cell[0]) * q, z = (cz + t.cell[1]) * q;
        t.position.set(x, 0, z);
        S.center.set(x + q / 2, height(x + q / 2, z + q / 2), z + q / 2); S.radius = q * 1.05 + 2;
        const d = Math.hypot(S.center.x - cam.x, S.center.z - cam.z);
        t.visible = d - q * 0.71 < R.ring[3] && d + q * 0.71 > R.ring[0] && S.center.y > G.uWater.value - q * 0.6 && frustum.intersectsSphere(S);
        if (!t.visible) continue;
        const lo = Math.max(0, d - q * 0.71), hi = d + q * 0.71, a = R.ring, ss = THREE.MathUtils.smoothstep;
        t.geometry.setDrawRange(0, R.nt * 3 * Math.ceil(R.count * Math.min(1, ss(hi, a[0], a[1]), 1 - ss(lo, a[2], a[3]))));
      }
    }
  };
  return root;
}

