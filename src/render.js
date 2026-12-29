import * as THREE from 'three';
import { G, COMMON, mat } from './glsl.js';

const HF = THREE.HalfFloatType;
const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: HF, depthBuffer: false, ...o });

// The brush filter's sample points: eight wedges of eight, worked out once here instead of in every pixel.
const WEDGE = [[0.28, 0], [0.52, -0.24], [0.52, 0.24], [0.77, -0.13], [0.77, 0.2], [1, -0.3], [1, 0.02], [1, 0.31]];
const wedges = Array.from({ length: 8 }, (_, s) => `{ vec3 m=c,q=c*c,t; ${WEDGE.map(([r, a]) => `t=textureLod(tA,vUv+M*vec2(${(Math.cos(s * 0.7854 + a) * r).toFixed(5)},${(Math.sin(s * 0.7854 + a) * r).toFixed(5)}),0.).rgb; m+=t; q+=t*t;`).join(' ')}
      m/=9.; q=abs(q/9.-m*m); float v=(q.r+q.g+q.b)*900.,k=1./(1.+v*v*v); o+=m*k; W+=k; }`).join('\n    ');

export class Pipeline {
  constructor(renderer, scene, camera) {
    Object.assign(this, { renderer, scene, camera });
    this.tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)));
    this.tri.frustumCulled = false;
    this.fs = new THREE.Scene().add(this.tri); this.fcam = new THREE.OrthographicCamera();
    this.main = rt(4, 4, { samples: 4, depthBuffer: true, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) });
    this.a = rt(4, 4); this.b = rt(4, 4); this.a2 = rt(4, 4); this.b2 = rt(4, 4); this.ray = rt(4, 4); this.soft = rt(4, 4); this.dof = 0; this.ldr = rt(4, 4, { type: THREE.UnsignedByteType });
    this.dome = rt(1280, 1280); this.terr = rt(1536, 1536); this.ground = rt(2048, 2048);
    this.shadow = rt(2048, 2048, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.FloatType, format: THREE.RedFormat });
    this.scam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1200);
    this.post = { kuwahara: 0, outline: 0, saturation: 1, contrast: 1, bloom: 0.4, rays: 0.4, canvas: 0, exposure: 1, warmth: 0 };
    this.strip = 0; this.sunKey = '';
    const u = (this.u = { tA: { value: null }, tB: { value: null }, tC: { value: null }, tDepth: { value: this.main.depthTexture }, uPx: { value: new THREE.Vector2() }, uDir: { value: new THREE.Vector2() }, uSunUv: { value: new THREE.Vector3() }, uP: { value: new THREE.Vector3() },
      uKuw: { value: 0 }, uDof: { value: new THREE.Vector3() }, uOut: { value: 0 }, uSat: { value: 1 }, uCon: { value: 1 }, uBloom: { value: 0 }, uRays: { value: 0 }, uCanvas: { value: 0 }, uExp: { value: 1 }, uWarm: { value: 0 } });
    const head = `uniform sampler2D tA,tB,tC,tDepth; uniform vec2 uPx,uDir; uniform vec3 uDof; uniform vec3 uSunUv,uP; uniform float uKuw,uOut,uSat,uCon,uBloom,uRays,uCanvas,uExp,uWarm; varying vec2 vUv;
    float dist(vec2 uv){ float d=textureLod(tDepth,uv,0.).r; return min(uP.y/((uP.z>.5?d:d*2.-1.)+uP.x),12000.); }\n`;
    const pass = (f) => mat({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: `varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`, fragmentShader: head + f });
    this.m = {
      // Clouds are marched into a sky dome that both the sky and the reflections sample.
      dome: pass(`
float den(vec3 p,bool fine){ float h=(p.y-700.)/520.; vec3 q=vec3(p.xz+uWindDir*uTime*9.,p.y*1.25); vec3 s=q.xzy/2600.; s=vec3(q.x,q.y,q.z)/2600.;
  float n=texture(tCloud,s).r*.8+texture(tCloud,s*.31+.3).r*.45; float g=smoothstep(0.,.12,h)*smoothstep(1.,.35,h);
  float d=n*mix(.75,1.,g)-(1.02-uCover*.72)-(1.-g)*.32; if(fine) d-=(1.-texture(tCloud,s*4.7).g)*.13; return sat(d*5.); }
void main(){ vec2 q=vUv*2.-1.; vec2 p=vec2(q.x+q.y,q.x-q.y)*.5; vec3 d=normalize(vec3(p.x,1.-abs(p.x)-abs(p.y),p.y));
  if(d.y<.012){ gl_FragColor=vec4(0.); return; }
  float t0=700./d.y,t1=1220./d.y,st=(t1-t0)/44.,T=1.,L=0.; st=min(st,160.); float t=t0+st*hash(gl_FragCoord.xy);
  for(int i=0;i<44;i++){ vec3 x=d*t; float k=den(x,true);
    if(k>.01){ float s=0.; for(int j=1;j<5;j++) s+=den(x+uSunDir*float(j*j)*14.,false)*float(j)*14.; float e=exp(-s*.012)*.8+exp(-s*.003)*.2; float a=1.-exp(-k*st*.02); L+=T*a*e*(1.-.5*exp(-k*4.)); T*=1.-a; if(T<.02) break; }
    t+=st; }
  gl_FragColor=vec4(L,0.,0.,1.-T); }`),
      // For every texel: the height below which the ground is hidden from the sun.
      terr: pass(`void main(){ vec2 p=(vUv-.5)*SIZE; vec2 d=normalize(uSunDir.xz); float s=uSunDir.y/length(uSunDir.xz),m=-100.,t=6.;
  for(int i=0;i<90;i++){ m=max(m,hAt(p+d*t)-s*t); t+=6.+t*.05; } gl_FragColor=vec4(m,0.,0.,1.); }`),
      // Ground colour and grass density for the whole map, so blades can look them up.
      ground: pass(`void main(){ vec2 p=(vUv-.5)*1536.+uCore; float g; vec3 c=groundAlbedo(p,hAt(p),surfN(texture2D(tSurf,hUv(p)).xy),g); gl_FragColor=vec4(c,g); }`),
      // Macro lens: things much nearer or further than the focus distance melt into discs.
      dof: pass(`float coc(float z){ return z<uDof.z?0.:min(uDof.y*abs(1.-uDof.x/z),uDof.y*2.4); }
void main(){ vec4 s=textureLod(tA,vUv,0.); float z=dist(vUv),c0=coc(z),R=uDof.y*2.4,W=1.,al=s.a; vec3 o=min(s.rgb,vec3(8.)); float a=hash(gl_FragCoord.xy)*.7;
  for(int i=0;i<12;i++){ float r=sqrt((float(i)+.5)/12.)*R; a+=2.39996; vec2 u=vUv+vec2(cos(a),sin(a))*r*uPx; float zi=dist(u),c=coc(zi); if(zi>z) c=min(c,c0*1.5);
    float w=smoothstep(r-1.,r+1.,c)/(1.+c*c*.05); o+=min(textureLod(tA,u,0.).rgb,vec3(8.))*w; W+=w; }
  gl_FragColor=vec4(o/W,mix(al,0.,smoothstep(1.,3.,c0))); }`),
      bright: pass(`void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++) c+=min(textureLod(tA,vUv+uPx*vec2(i&1,i>>1)*2.-uPx,0.).rgb,vec3(6.)); c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.9,2.,l),1.); }`),
      blur: pass(`void main(){ vec3 c=vec3(0.); float w=0.; for(int i=-7;i<=7;i++){ float k=exp(-float(i*i)/18.); c+=k*textureLod(tA,vUv+uDir*uPx*float(i)*1.4,0.).rgb; w+=k; } gl_FragColor=vec4(c/w,1.); }`),
      ray: pass(`void main(){ vec2 d=(uSunUv.xy-vUv)/36.; vec2 p=vUv+d*hash(gl_FragCoord.xy); float s=0.; for(int i=0;i<36;i++){ if(all(lessThan(abs(p-.5),vec2(.5)))) s+=step(9000.,dist(p))*exp(-float(i)*.03)*smoothstep(.75,.0,distance(p,uSunUv.xy)); p+=d; } gl_FragColor=vec4(vec3(s/22.*uSunUv.z),1.); }`),
      grade: pass(`
void main(){ vec4 s=textureLod(tA,vUv,0.); vec3 c=s.rgb;
  if(uOut>0.){ float z=dist(vUv),e=0.; vec2 q=uPx*mix(1.6,.8,smoothstep(50.,900.,z));
    e=max(abs(dist(vUv+vec2(q.x,0.))+dist(vUv-vec2(q.x,0.))-2.*z),abs(dist(vUv+vec2(0.,q.y))+dist(vUv-vec2(0.,q.y))-2.*z));
    float k=smoothstep(.035,.11,e/z)*smoothstep(.45,.95,s.a)*(1.-smoothstep(700.,2600.,z)); c=mix(c,c*vec3(.2,.2,.3),k*uOut); }
  c+=(textureLod(tB,vUv,0.).rgb)*uBloom; c+=uSunCol*textureLod(tC,vUv,0.).r*uRays*.22;
  c*=uExp*1.5; c*=vec3(1.+uWarm,1.,1.-uWarm);
  c=c*(1.+c/6.5)/(1.+c*.82);
  c=pow(max(c,0.),vec3(1./2.2)); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,uSat); c=(c-.5)*uCon+.5;
  gl_FragColor=vec4(c,1.); }`),
      // Kuwahara filter: each pixel takes the calmest of eight neighbouring wedges, which reads as brush dabs.
      paint: pass(`
void main(){ vec3 c=textureLod(tA,vUv,0.).rgb;
  if(uKuw>.3){
    vec2 e=uPx*1.5; vec3 lx=textureLod(tA,vUv+vec2(e.x,0.),0.).rgb-textureLod(tA,vUv-vec2(e.x,0.),0.).rgb,ly=textureLod(tA,vUv+vec2(0.,e.y),0.).rgb-textureLod(tA,vUv-vec2(0.,e.y),0.).rgb;
    float E=dot(lx,lx),F=dot(lx,ly),K=dot(ly,ly),an=.5*atan(2.*F,E-K+1e-6)+1.5708; mat2 R=mat2(cos(an),sin(an),-sin(an),cos(an));
    float stretch=1.+.9*sat(sqrt((E-K)*(E-K)+4.*F*F)/(E+K+.002));
    vec3 o=vec3(0.); float W=0.;
    mat2 M=mat2(R[0]*stretch*uKuw*uPx,R[1]/stretch*uKuw*uPx);
    ${wedges}
    c=W>1e-6?o/W:c; }
  vec2 f=gl_FragCoord.xy; float cv=texture2D(tNoise,f/vec2(130.,58.)).a*.5+texture2D(tNoise,f.yx/vec2(130.,58.)).a*.5; cv=cv*.55+texture2D(tNoise,f/310.).r*.45;
  c*=1.+(cv-.5)*uCanvas*.32; vec2 g=vUv-.5; c*=1.-dot(g,g)*.32;
  gl_FragColor=vec4(c+(hash(f)-.5)/255.,1.); }`),
    };
    G.tDome.value = this.dome.texture; G.tGround.value = this.ground.texture; G.tTerrSh.value = this.terr.texture; G.tShadow.value = this.shadow.texture;
  }
  size(w, h) {
    this.w = w; this.h = h;
    const aa = this.renderer.getPixelRatio() > 1.1 ? 2 : 4; // small pixels need less edge smoothing
    if (this.main.samples !== aa) { this.main.samples = aa; this.main.dispose(); }
    this.main.setSize(w, h); this.soft.setSize(w, h); this.ldr.setSize(w, h);
    for (const t of [this.a, this.b, this.ray]) t.setSize(w >> 2, h >> 2);
    for (const t of [this.a2, this.b2]) t.setSize(w >> 4, h >> 4);
  }
  full(m, target, src) {
    if (src) { this.u.tA.value = src.texture; this.u.uPx.value.set(1 / src.width, 1 / src.height); }
    this.tri.material = m; this.renderer.setRenderTarget(target); this.renderer.render(this.fs, this.fcam);
  }
  clouds(all) {
    const S = this.dome.height, K = 10;
    this.dome.scissorTest = !all;
    if (!all) { this.dome.scissor.set(0, (this.strip * S) / K, S, S / K); this.strip = (this.strip + 1) % K; }
    this.full(this.m.dome, this.dome);
  }
  render(world, focus, refresh) {
    const { renderer: R, scene, camera: cam } = this, L = G.uSunDir.value;
    R.autoClear = true;
    const key = L.toArray().map((x) => x.toFixed(4)).join();
    if (key !== this.sunKey) { this.sunKey = key; this.full(this.m.terr, this.terr); }
    if (refresh) this.full(this.m.ground, this.ground);
    this.clouds(refresh);

    // Sun shadow map around the focus point.
    const r = G.uShadowR.value, s = this.scam, tx = (2 * r) / 2048;
    s.left = s.bottom = -r; s.right = s.top = r; s.position.copy(focus).addScaledVector(L, 600); s.lookAt(focus); s.updateMatrixWorld();
    const c = focus.clone().applyMatrix4(s.matrixWorldInverse);
    s.position.add(new THREE.Vector3(c.x - Math.round(c.x / tx) * tx, c.y - Math.round(c.y / tx) * tx, 0).applyQuaternion(s.quaternion)); s.updateMatrixWorld(); s.updateProjectionMatrix();
    // x,y in clip space; z stays in metres, offset so the cleared value 0 means "nothing here".
    const v = s.matrixWorldInverse.elements;
    G.uShadowM.value.set(v[0] / r, v[4] / r, v[8] / r, v[12] / r, v[1] / r, v[5] / r, v[9] / r, v[13] / r, v[2], v[6], v[10], v[14] + 1200, 0, 0, 0, 1);
    G.uShadowC.value.copy(focus);
    // Everything that casts is flagged with a shadowMat; nothing else is drawn from the sun.
    const cast = [], hidden = [];
    scene.traverse((o) => { if (!o.isMesh && !o.isPoints && !o.isLine) return; if (o.shadowMat) cast.push(o); else if (o.visible) hidden.push(o); });
    hidden.forEach((o) => { o.visible = false; }); const mats = cast.map((o) => o.material); cast.forEach((o) => { o.material = o.shadowMat; });
    R.setRenderTarget(this.shadow); R.render(scene, s);
    cast.forEach((o, i) => { o.material = mats[i]; }); hidden.forEach((o) => { o.visible = true; });

    R.setRenderTarget(this.main); R.render(scene, cam);
    const e = cam.projectionMatrix.elements, p = L.clone().multiplyScalar(5000).add(cam.position).project(cam), fr = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).dot(L);
    this.u.uP.value.set(e[10], e[14], R.capabilities.reversedDepthBuffer ? 1 : 0);
    this.u.uSunUv.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, THREE.MathUtils.smoothstep(fr, 0.35, 0.8));
    const q = this.post, u = this.u;
    const k = this.h / 900;
    u.uKuw.value = q.kuwahara * k; u.uOut.value = q.outline; u.uSat.value = q.saturation; u.uCon.value = q.contrast; u.uBloom.value = q.bloom; u.uRays.value = q.rays; u.uCanvas.value = q.canvas; u.uExp.value = q.exposure; u.uWarm.value = q.warmth;
    const lens = this.dof > 0; if (lens) { u.uDof.value.set(this.dof, 4.2 * k, this.feel ?? 0.016); this.full(this.m.dof, this.soft, this.main); }
    const shot = lens ? this.soft : this.main;
    this.full(this.m.bright, this.a, shot);
    u.uDir.value.set(1, 0); this.full(this.m.blur, this.b, this.a); u.uDir.value.set(0, 1); this.full(this.m.blur, this.a, this.b);
    u.uDir.value.set(1, 0); this.full(this.m.blur, this.b2, this.a); u.uDir.value.set(0, 1); this.full(this.m.blur, this.a2, this.b2);
    this.full(this.m.ray, this.ray);
    u.tB.value = this.a2.texture; u.tC.value = this.ray.texture;
    this.full(this.m.grade, this.ldr, shot); u.tB.value = u.tC.value = null;
    this.full(this.m.paint, null, this.ldr);
  }
}
