// Built things: one mesh format and one shader with plaster, brick, roof tile, shutter, iron and so on.
import * as THREE from 'three';
import { mat } from './glsl.js';

export const K = { plain: 0, plaster: 1, brick: 2, tile: 3, slats: 4, wood: 5, paint: 6, stone: 7, glass: 8, old: 9, facade: 10, cloth: 11, paving: 12, rubber: 13, track: 14, render: 15, sheet: 16, fan: 17, front: 18, rubble: 19, pebble: 20 };
const col = (c) => (Array.isArray(c) ? c : new THREE.Color(c).toArray()), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3();

export class Solid {
  p = []; n = []; u = []; c = []; k = []; i = []; m = new THREE.Matrix4(); stack = [];
  push(x = 0, y = 0, z = 0, yaw = 0, pitch = 0, roll = 0) { this.stack.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')).setPosition(x, y, z)); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  quad(a, b, c, d, color, k = 0, uv = null, fade = 0) {
    A.fromArray(a).applyMatrix4(this.m); B.fromArray(b).applyMatrix4(this.m); C.fromArray(c).applyMatrix4(this.m); D.fromArray(d).applyMatrix4(this.m);
    const n = C.clone().sub(A).cross(D.clone().sub(B)).normalize(), s = this.p.length / 3, w = A.distanceTo(B), h = A.distanceTo(D), q = uv || [0, 0, w, 0, w, h, 0, h], cc = col(color);
    for (const v of [A, B, C, D]) { this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.c.push(...cc); this.k.push(k, fade); } this.u.push(...q); this.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  tri(a, b, c, color, k = 0, uv) { this.quad(a, b, c, c, color, k, uv ? [...uv, uv[4], uv[5]] : null); const n = new THREE.Vector3().crossVectors(B.clone().sub(A), C.clone().sub(A)).normalize(), e = this.n.length; for (let j = 0; j < 4; j++) this.n.splice(e - 12 + j * 3, 3, n.x, n.y, n.z); }
  box(x0, y0, z0, x1, y1, z1, color, k = 0) {
    const q = (a, b, c, d) => this.quad(a, b, c, d, color, k);
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]); q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]); q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  }
  // Rings [y, radius] turned around the upright axis, or along any segment with rod().
  lathe(rings, color, k = 0, n = 14) {
    const s = this.p.length / 3, cc = col(color), N = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(this.m);
    rings.forEach(([y, r], j) => { const a = rings[Math.max(0, j - 1)], b = rings[Math.min(rings.length - 1, j + 1)], sl = Math.atan2(a[1] - b[1], b[0] - a[0] || 1e-5); for (let i = 0; i <= n; i++) { const t = (i / n) * 6.2832; A.set(Math.cos(t) * r, y, Math.sin(t) * r).applyMatrix4(this.m); N.set(Math.cos(t) * Math.cos(sl), Math.sin(sl), Math.sin(t) * Math.cos(sl)).applyMatrix3(nm).normalize(); this.p.push(A.x, A.y, A.z); this.n.push(N.x, N.y, N.z); this.c.push(...cc); this.k.push(k, 0); this.u.push(t * r, y); } });
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const a = s + j * (n + 1) + i, b = a + n + 1; this.i.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  rod(a, b, r, color, k = K.paint, n = 6) {
    const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = v.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); this.stack.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().makeRotationFromQuaternion(q).setPosition(...a)); this.lathe([[0, r], [L, r]], color, k, n); this.m = this.stack.pop();
  }
  sphere(x, y, z, r, color, k = 0, n = 10) { this.push(x, y, z); const R = []; for (let j = 0; j <= n; j++) { const a = (j / n) * Math.PI; R.push([-Math.cos(a) * r, Math.max(1e-4, Math.sin(a) * r)]); } this.lathe(R, color, k, n + 2); this.pop(); }
  geo() { const g = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute; g.setAttribute('position', new F(this.p, 3)); g.setAttribute('normal', new F(this.n, 3)); g.setAttribute('uv', new F(this.u, 2)); g.setAttribute('aCol', new F(this.c, 3)); g.setAttribute('aK', new F(this.k, 2)); g.setIndex(this.i); return g; }
  mesh(shadow = true) { const m = new THREE.Mesh(this.geo(), look.m); m.frustumCulled = false; if (shadow) m.shadowMat = look.s; return m; }
}

const VS = /* glsl */ `attribute vec3 aCol; attribute vec2 aK; varying vec3 vP,vN,vC; varying vec2 vU,vK; varying float vR;
void main(){
  mat4 M=modelMatrix;
  #ifdef USE_INSTANCING
  M=modelMatrix*instanceMatrix;
  #endif
  vec4 w=M*vec4(position,1.); vN=normalize(mat3(M)*normal); vR=hash(M[3].xz); vC=aCol; vU=uv; vK=aK;
  if(abs(aK.x-11.)<.1){ float s=1.-smoothstep(-.1,1.2,uv.y); w.xz+=uWindDir*uWind*s*(.10+.12*sin(uTime*2.1+w.x*1.7+w.z*1.3)+.2*(gust(w.xz)-.3)); }
  vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const FS = /* glsl */ `varying vec3 vP,vN,vC; varying vec2 vU,vK; varying float vR;
vec3 bricks(vec2 u,vec3 c,float d,out float h){ vec2 q=u/vec2(.27,.068); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q),id=floor(q); float m=smoothstep(.0,.05,min(f.x,1.-f.x))*smoothstep(0.,.16,min(f.y,1.-f.y)); m=mix(m,.85,smoothstep(12.,45.,d)); h=m*.012; float r=hash(id+3.); return mix(vec3(.45,.39,.29),c*mix(.72,1.25,mix(r,.5,smoothstep(20.,80.,d))),m); }
void main(){
  vec3 c=vC,n=normalize(vN),V=normalize(cameraPosition-vP); if(dot(n,V)<0.) n=-n; float d=distance(cameraPosition,vP),k=floor(vK.x+.5),ao=1.,spec=0.,h=0.,tr=0.; vec2 u=vU;
  vec4 a=texture2D(tNoise,vP.xz*.11+vP.y*.13),b=texture2D(tNoise,vec2(vP.x+vP.z,vP.y)*.37),e=texture2D(tNoise,vec2(vP.x-vP.z,vP.y)*2.3); float near=1.-smoothstep(10.,40.,d);
  if(k==1.){ // sun-worn plaster: streaks under the eaves, damp at the foot
    float st=texture2D(tNoise,vec2((vP.x+vP.z)*.9,vP.y*.05)).g; c*=mix(.86,1.1,a.r)*mix(.94,1.05,b.r); c=mix(c,c*vec3(.72,.7,.66),smoothstep(.55,.8,st)*.35); c=mix(c,vec3(.45,.4,.32),smoothstep(1.,.0,u.y+(b.g-.5)*.8)*.4); h=e.r*.006; }
  else if(k==2.) c=bricks(u,c,d,h);
  else if(k==3.){ // coppi: rows of curved clay tiles, each its own shade, with lichen
    vec2 q=u/vec2(.21,.36); q.x+=0.; vec2 id=floor(q),f=fract(q); float r=hash(id+vR*9.); float fd=smoothstep(35.,120.,d); float arch=sin(f.x*3.1416); h=(arch*.05+(1.-f.y)*.025)*(1.-fd);
    c*=mix(mix(.62,1.32,r),1.,fd*.6); c=mix(c,vec3(.66,.55,.38),.35*step(.8,hash(id+7.))*(1.-fd)); c=mix(c,vec3(.42,.42,.27),smoothstep(.56,.76,a.g*.6+b.r*.4)*.5); ao=mix(mix(.45,1.,smoothstep(0.,.55,arch))*mix(.6,1.,smoothstep(0.,.16,f.y)),.82,fd); }
  else if(k==4.){ float f=fract(u.y/.055); c*=mix(mix(.45,1.15,f),.85,smoothstep(12.,40.,d)); h=f*.012; }
  else if(k==5.){ float p=hash(vec2(floor(u.x/.14),3.)); vec4 g=texture2D(tNoise,vec2(u.x*3.,u.y*.25)+p); c*=mix(.7,1.2,g.g)*mix(.85,1.1,p); c*=mix(.5,1.,smoothstep(0.,.08,fract(u.x/.14))); }
  else if(k==6.){ spec=.35; c*=mix(.9,1.06,b.r); c=mix(c,vec3(.3,.15,.07),smoothstep(.72,.8,b.g*.6+e.r*.4)*.5*vK.y); }
  else if(k==7.){ c*=mix(.72,1.2,b.r)*mix(.85,1.1,e.g); h=(b.g*.03+e.r*.01); }
  else if(k==8.){ vec3 r=reflect(-V,n); r.y=abs(r.y); float F=.12+.8*pow(1.-sat(dot(n,V)),3.); vec3 g=mix(c*(uAmbSky*.3),skyFull(normalize(r)),F); g=mix(g,vec3(1.,.62,.26)*1.2,smoothstep(.1,.6,uNight)*vK.y*.9); gl_FragColor=vec4(fogged(g,vP),1.); return; }
  else if(k==9.){ // the grancia: old brick showing through what is left of its pink plaster
    float hh; vec3 bk=bricks(u,vec3(.70,.51,.28),d,hh); float left=a.r*.45+b.r*.35+e.g*.2-vK.y*.13; bk=mix(bk,vec3(.60,.48,.33)*mix(.75,1.2,e.r),smoothstep(.42,.6,b.g*.6+a.g*.4)*.6*vK.y); float pl=smoothstep(.47,.52,left+.02); vec3 ps=mix(vec3(.74,.36,.25),vec3(.66,.41,.18),smoothstep(.4,.62,b.g+(a.b-.5)*.5)); c=mix(bk,ps*mix(.85,1.1,e.r),pl*.9); h=hh*(1.-pl)+pl*.02+e.r*.006; c=mix(c,vec3(.33,.3,.2),smoothstep(1.4,0.,u.y+(b.g-.5))*.45); }
  else if(k==10.){ // houses too far off to need real windows
    vec2 q=u/vec2(3.1,3.05); vec2 f=fract(q),id=floor(q); float w=step(.33,f.x)*step(f.x,.67)*step(.3,f.y)*step(f.y,.78)*step(.25,hash(id+vC.rg*40.)); float s=step(.2,f.x)*step(f.x,.8)*step(.3,f.y)*step(f.y,.78)*(1.-w); c*=mix(.9,1.06,a.r);
    c=mix(c,vec3(.10,.12,.13),w*.85); c=mix(c,vec3(.16,.24,.16),s*step(.5,hash(id+vC.gb*31.))*.8*step(.25,hash(id+vC.rg*40.))); }
  else if(k==11.){ tr=.5; c*=mix(.9,1.05,e.r); }
  else if(k==12.){ vec2 q=u/.3; vec2 f=fract(q); float m=smoothstep(0.,.06,min(min(f.x,1.-f.x),min(f.y,1.-f.y))); m=mix(m,.9,smoothstep(8.,30.,d)); c*=mix(.62,mix(.86,1.12,hash(floor(q))),m); c*=mix(.86,1.06,a.r); h=m*.006; }
  else if(k==15.){ // white scratched render, streaked by rain below the edges
    float st=texture2D(tNoise,vec2((vP.x+vP.z)*.9,vP.y*.05)).g, gr=texture2D(tNoise,vec2((vP.x+vP.z)*5.,vP.y*1.1)).g; c*=mix(.93,1.04,a.r)*mix(.94,1.04,mix(.5,gr,near)); c=mix(c,c*vec3(.80,.80,.78),smoothstep(.56,.82,st)*.4); if(vK.y>.5){ float s2=texture2D(tNoise,vec2((vP.x+vP.z)*.37,vP.y*.016+.3)).r*.6+st*.4; c=mix(c,vec3(.36,.37,.29)*mix(.8,1.1,b.r),smoothstep(.42,.68,s2)*.62); } h=gr*.009; }
  else if(k==16.){ float f=fract(u.x/.45); c*=mix(.82,1.12,a.r)*mix(.92,1.06,b.r); c=mix(c,vec3(.36,.30,.24),smoothstep(.55,.8,b.g*.5+a.g*.5)*.4); c*=mix(.8,1.,smoothstep(0.,.07,f)); }
  else if(k==17.){ // pink concrete stamped with fans of little setts
    vec2 q=vP.xz*mat2(.948,.319,-.319,.948); float R=.62,m=1.,id=0.; vec2 pn=fract(q/2.48); for(int i=0;i<3;i++){ float j=floor(q.y/R)-float(i)+1.; vec2 o=vec2((floor(q.x/(2.*R)-.5*mod(j,2.)+.5)+.5*mod(j,2.))*2.*R,j*R); vec2 v=q-o; float l=length(v); if(l<R&&v.y<=0.){ float g=l/.103,rg=floor(g),n=max(3.,floor(3.14159*(rg+.5)*1.05)),an=atan(-v.y,v.x)/3.14159*n; m=smoothstep(0.,.13,min(fract(g),1.-fract(g)))*smoothstep(0.,.13,min(fract(an),1.-fract(an))); id=rg*7.+floor(an)+j; break; } }
    m=mix(m,.86,smoothstep(7.,24.,d)); c*=mix(.70,mix(.92,1.08,hash(vec2(id,3.))),m)*mix(.84,1.08,a.r)*mix(.94,1.05,e.r); float jn=min(min(pn.x,1.-pn.x),min(pn.y,1.-pn.y)); c*=mix(.72,1.,smoothstep(.0,.008,jn)); h=m*.005; }
  else if(k==18.){ vec3 t=texture2D(tCasa,vec2(u.x/8.8,1.-u.y/13.6)).rgb; c=pow(t,vec3(2.2)); c=max(mix(vec3(dot(c,vec3(.3,.5,.2))),c,1.25),0.)*1.15; h=dot(t,vec3(.33))*.03; }
  else if(k==19.){ vec2 q=u/vec2(.34,.2); q.x+=.5*mod(floor(q.y),2.)+(b.r-.5)*.8; q.y+=(e.g-.5)*.35; vec2 f=fract(q); float m=smoothstep(0.,.2,min(min(f.x,1.-f.x),min(f.y,1.-f.y))); m=mix(m,.85,smoothstep(14.,50.,d)); c*=mix(.62,mix(.75,1.25,hash(floor(q)))*mix(.85,1.12,e.r),m); c=mix(c,vec3(.36,.36,.22),smoothstep(.55,.75,a.g*.5+b.r*.5)*.4); h=m*.035; }
  else if(k==20.){ // conglomerate: river pebbles set in ochre sand
    vec3 w3=abs(n); vec2 q=(w3.y>.6?vP.xz:w3.x>w3.z?vP.zy:vP.xy)*7.; float F1=9.,id=0.; vec2 g=floor(q); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++){ vec2 o=g+vec2(i,j); float hh=hash(o); vec2 p2=o+.5+(vec2(hh,hash(o+31.))-.5)*.8; float l=length((q-p2)*vec2(1.,1.25))/(.32+.4*hash(o+5.)); if(l<F1){ F1=l; id=hh; } } float m=smoothstep(1.05,.7,F1); m=mix(m,.6,smoothstep(10.,40.,d)); vec3 st=mix(vec3(.45,.37,.28),mix(vec3(.74,.62,.45),vec3(.60,.57,.53),step(.6,id)),fract(id*7.)); c=mix(vec3(.50,.38,.22)*mix(.7,1.1,b.r),st,m)*mix(.42,.64,a.r); c=mix(c,vec3(.15,.12,.075),smoothstep(1.5,.5,vP.y+b.g*.5)*.85); h=(1.-min(F1,1.)*min(F1,1.))*.035; }
  else if(k==14.){ // two wheel ruts of gravel and cobbles, grass between them
    float x=abs(u.x)+(b.g-.5)*.35, rut=smoothstep(.95,.55,abs(x-.78)*1.7); vec4 g=texture2D(tNoise,u*.9),q=texture2D(tNoise,u*3.7); vec3 st=mix(vec3(.42,.38,.32),vec3(.74,.7,.62),q.r*.6+g.g*.4); float edge=smoothstep(1.75,1.25,x+(g.r-.5)*.9);
    c=mix(mix(uGrassB,uDry,g.r)*.8,mix(uDirt*.9,st,smoothstep(.38,.55,q.g)),rut*edge); h=q.r*.03*rut+g.g*.03; if(x+(g.r-.5)*.9>1.7) discard; }
  if(h!=0.) n=normalize(mix(n,bump(n,vP,h,1.),near));
  float g=vP.y-hAt(vP.xz); if(k!=12.&&k!=14.&&k!=17.) ao*=mix(.62,1.,smoothstep(-.1,.7,g));
  float sh=terrShadow(vP)*cloudShadow(vP)*mapShadow(vP+normalize(vN)*sign(dot(vN,V))*uShadowR*.0011,.2);
  vec3 o=shade(c,n,V,sh,ao,tr); vec3 H=normalize(V+uSunDir); o+=uSunCol*spec*pow(sat(dot(n,H)),60.)*sh+spec*.18*skyBase(reflect(-V,n)*vec3(1.,sign(reflect(-V,n).y),1.))*pow(1.-sat(dot(n,V)),2.);
  gl_FragColor=vec4(fogged(o,vP),1.);
}`;
const SS = `varying vec3 vP,vN,vC; varying vec2 vU,vK; varying float vR; void main(){ gl_FragColor=vec4((uShadowM*vec4(vP,1.)).z,0.,0.,1.); }`;
export const look = { m: mat({ side: THREE.DoubleSide, vertexShader: VS, fragmentShader: FS }), s: mat({ side: THREE.DoubleSide, vertexShader: VS, fragmentShader: SS }) };
