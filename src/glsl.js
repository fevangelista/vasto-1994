import * as THREE from 'three';
import { SIZE, N } from './heightmap.js';

const v = (value) => ({ value });
const col = (h) => v(new THREE.Color(h));

// One shared uniform block. Every material references these same objects.
export const G = {
  uTime: v(0), uCore: v(new THREE.Vector2(0, -330)), uCam: v(new THREE.Vector3()), uWater: v(0),
  tHeight: v(null), tSurf: v(null), tNoise: v(null), tCloud: v(null), tDome: v(null), tTerrSh: v(null), tShadow: v(null), tLeaf: v(null), tGround: v(null),
  uShadowM: v(new THREE.Matrix4()), uShadowR: v(120), uShadowC: v(new THREE.Vector3()),
  uSunDir: v(new THREE.Vector3(0, 1, 0)), uSunCol: col('#fff'), uZen: col('#48f'), uHor: col('#acf'), uGlow: col('#fc8'),
  uAmbSky: col('#8af'), uAmbGnd: col('#553'), uNight: v(0),
  uFog: v(0.00016), uMist: v(0.0006), uMistH: v(45), uCover: v(0.5), uWind: v(1), uWindDir: v(new THREE.Vector2(0.8, 0.6)),
  uToon: v(0), uRim: v(0.2), uBrush: v(0.5), uClipY: v(-1e4), uMacro: v(0), tCore: v(null), tWide: v(null), tShade: v(null), tCasa: v(null),
  uGrassA: col('#6a8a3a'), uGrassB: col('#8fa04a'), uDry: col('#b5a35a'), uRock: col('#77706a'), uDirt: col('#6b5640'),
  uLeafA: col('#4a6a32'), uLeafB: col('#7d8c3c'), uFir: col('#2f4a35'), uShallow: col('#5fa8a0'), uDeep: col('#12384a'),
};

export const COMMON = /* glsl */ `
uniform float uTime,uWater,uFog,uMist,uMistH,uCover,uWind,uToon,uRim,uBrush,uClipY,uShadowR,uNight,uMacro;
uniform vec3 uCam,uSunDir,uSunCol,uZen,uHor,uGlow,uAmbSky,uAmbGnd,uShadowC;
uniform vec3 uGrassA,uGrassB,uDry,uRock,uDirt,uLeafA,uLeafB,uFir,uShallow,uDeep;
uniform vec2 uWindDir,uCore; // uCore is the middle of the detailed square you are in
uniform mat4 uShadowM;
uniform sampler2D tHeight,tSurf,tNoise,tDome,tTerrSh,tShadow,tLeaf,tGround,tCore,tWide,tShade,tCasa; // tCore and tWide are the 1994 aerial photo: brightness, roads, yards (or woods)
uniform highp sampler3D tCloud;
#define SIZE ${SIZE}.
#define HN ${N}
#define sat(x) clamp(x,0.,1.)
float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float hAt(vec2 p){
  vec2 g=clamp((p/SIZE+.5)*float(HN-1),0.,float(HN)-1.01); ivec2 i=ivec2(g); vec2 f=g-vec2(i);
  float a=texelFetch(tHeight,i,0).r,b=texelFetch(tHeight,i+ivec2(1,0),0).r,c=texelFetch(tHeight,i+ivec2(0,1),0).r,d=texelFetch(tHeight,i+ivec2(1,1),0).r;
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
}
vec2 coreUv(vec2 p){ return (p-uCore)/1536.+.5; }
float inCore(vec2 p){ vec2 q=abs(coreUv(p)-.5); return 1.-smoothstep(.47,.495,max(q.x,q.y)); }
vec2 hUv(vec2 p){ return ((p/SIZE+.5)*float(HN-1)+.5)/float(HN); }
vec3 surfN(vec2 s){ return vec3(s.x,sqrt(max(.01,1.-dot(s,s))),s.y); }
vec3 skyBase(vec3 d){
  float t=pow(1.-sat(d.y),3.2);
  vec3 c=mix(uZen,uHor,t);
  float m=sat(dot(d,uSunDir));
  return c+uGlow*(pow(m,5.)*.35*(.3+.7*t)+pow(m,48.)*.45);
}
vec3 fogged(vec3 c,vec3 p){
  vec3 r=p-cameraPosition; float L=length(r); vec3 d=r/L;
  float air=1.-exp(-pow(L*uFog,1.25));
  float k=d.y/uMistH; k=abs(k)<1e-5?1e-5:k;
  float mist=uMist*exp(-max(cameraPosition.y-uWater,0.)/uMistH)*(1.-exp(-clamp(L*k,-30.,30.)))/k;
  float f=1.-(1.-air)*exp(-mist);
  vec3 far=skyBase(normalize(vec3(d.x,max(d.y,0.)+.015,d.z)));
  vec3 near=mix(far,uAmbSky*1.15+uSunCol*.05,.55); f=sat(f);
  return mix(c,mix(near,far,f*f),f);
}
float cloudShadow(vec3 p){
  vec2 q=p.xz+uSunDir.xz/max(uSunDir.y,.2)*700.+uWindDir*uTime*9.;
  float n=textureLod(tCloud,vec3(q/2600.,.35),0.).r;
  return 1.-.6*smoothstep(1.02-uCover,1.22-uCover,n*1.25);
}
float terrShadow(vec3 p){ return smoothstep(-4.,5.,p.y-textureLod(tTerrSh,hUv(p.xz),0.).r); }
float mapShadow1(vec3 p,float bias){ bias*=uShadowR/120.; float e=length(p-uShadowC)/uShadowR; if(e>1.) return 1.; vec4 q=uShadowM*vec4(p,1.); return mix(step(textureLod(tShadow,q.xy*.5+.5,0.).r,q.z+bias),1.,smoothstep(.8,1.,e)); }
#ifdef FRAG
// Tilts a normal by the screen-space slope of a height field given in metres.
vec3 bump(vec3 n,vec3 p,float h,float k){
  vec3 a=dFdx(p),b=dFdy(p),r1=cross(b,n),r2=cross(n,a); float d=dot(a,r1);
  vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);
  vec3 t=abs(d)*n-g*k; return dot(t,t)>1e-12?normalize(t):n;
}
// Cliff relief: x = height in metres, y = crevice darkness.
vec2 cliff(vec3 p,vec3 n){
  vec2 w=n.xz*n.xz; float wx=w.x/max(w.x+w.y,1e-4);
  vec4 q=texture2D(tNoise,p.xz*.012);
  float y=p.y+(q.r-.5)*14.;
  vec4 A=mix(texture2D(tNoise,vec2(p.x*.035,y*.006)),texture2D(tNoise,vec2(p.z*.035+.3,y*.006)),wx);   // buttresses and cracks
  vec4 B=mix(texture2D(tNoise,vec2(p.x*.02,y*.075)),texture2D(tNoise,vec2(p.z*.02+.6,y*.075)),wx);      // bedding ledges
  vec4 C=mix(texture2D(tNoise,p.xy*.085),texture2D(tNoise,p.zy*.085+.5),wx);                                // chips
  float crack=1.-smoothstep(0.,.07,abs(A.g-.5)), ledge=smoothstep(.42,.56,B.g);
  return vec2(A.r*3.4+ledge*.8+C.g*.5-crack*.6,sat(crack*.45+(1.-ledge)*.32+(.5-C.r)*.6));
}
float mapShadow(vec3 p,float bias){ bias*=uShadowR/120.; // biases are written for the eagle's 120 m map
 
  float e=length(p-uShadowC)/uShadowR; if(e>1.) return 1.;
  vec4 q=uShadowM*vec4(p,1.); vec2 uv=q.xy*.5+.5; float z=q.z+bias, s=0.;
  float a=hash(gl_FragCoord.xy)*6.28; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));
  for(int i=0;i<8;i++){ float r=sqrt((float(i)+.5)/8.),t=float(i)*2.4; s+=step(textureLod(tShadow,uv+R*vec2(cos(t),sin(t))*r*mix(2.4,1.,uToon)/2048.,0.).r,z); }
  return mix(s/8.,1.,smoothstep(.8,1.,e));
}
#endif
float band(float x){ float w=.025; return smoothstep(.22-w,.22+w,x)*.62+smoothstep(.62-w,.62+w,x)*.38; }
vec3 shade(vec3 alb,vec3 n,vec3 V,float sh,float ao,float trans){
  float nl=dot(n,uSunDir);
  float lit=sat(nl*.8+.2)*sh; lit=mix(lit,band(lit),uToon);
  vec3 amb=mix(uAmbGnd,uAmbSky,n.y*.5+.5)*ao;
  float back=pow(sat(dot(-V,uSunDir)),4.)*trans*sh;
  float rim=pow(1.-sat(dot(n,V)),3.5)*uRim;
  return alb*(amb+uSunCol*(lit+back))+ (uAmbSky*.35+uSunCol*.45*sh)*rim*alb*2.;
}
vec3 groundAlbedo(vec2 p,float h,vec3 n,out float grass){
  vec4 a=texture2D(tNoise,p*.0043),b=texture2D(tNoise,p*.031),e=texture2D(tNoise,p*.23);
  float k=inCore(p); vec3 w=textureLod(tWide,p/SIZE+.5,0.).rgb; float L=w.r,road=w.g,hard=0.;
  if(k>0.){ vec3 q=textureLod(tCore,coreUv(p),0.).rgb; L=mix(L,q.r,k); road=mix(road,q.g,k); hard=q.b*k; }
  // The photo's brightness says what covered each field: dark is green, middling is dry grass, bright is turned earth.
  float x=L+(b.r-.5)*.16+(a.g-.5)*.1;
  vec3 g=mix(uGrassA,uGrassB,smoothstep(.28,.5,x)); g=mix(g,uDry,smoothstep(.54,.88,x));
  float soil=smoothstep(.63,.82,x+(e.g-.5)*.1); vec3 earth=mix(uDirt,uDirt*1.35,e.r)*mix(.92,1.12,b.b);
  g=mix(g,earth,soil*.85);
  g=mix(g,mix(vec3(.40,.33,.235),vec3(.53,.47,.37),e.g*.6+b.r*.4),smoothstep(.35,.75,hard+(e.g-.5)*.4)*.9); // yards and gravel
  float r=smoothstep(.35,.65,road+(e.r-.5)*.28); vec3 tar=mix(vec3(.17,.165,.16),vec3(.27,.26,.245),e.g*.6+b.g*.4);
  tar=mix(tar,uDirt*1.1,smoothstep(-815.,-835.,p.y)*step(abs(p.x-100.),45.)*step(-1100.,p.y)); // past the last house the lane was a cobbled track
  tar=mix(tar,mix(vec3(.34,.305,.235),vec3(.47,.43,.345),e.r*.6+b.g*.4),step(p.y,-4850.)*step(p.x,-672.)); // the white road at Punta Aderci
  if(abs(p.x-650.)<240.&&abs(p.y-1935.)<260.){ vec2 q=p*mat2(.94,.34,-.34,.94)/vec2(.62,.34); q.x+=.5*mod(floor(q.y),2.); vec2 f=fract(q); float dd=distance(cameraPosition.xz,p),m=smoothstep(0.,.09,min(min(f.x,1.-f.x),min(f.y,1.-f.y)*1.6)); m=mix(m,.8,smoothstep(12.,45.,dd)); tar=vec3(.36,.335,.31)*mix(.55,mix(mix(.8,1.18,hash(floor(q))),1.,smoothstep(14.,50.,dd)),m)*mix(.85,1.12,b.r); } // stone paving of the old town
  g=mix(g,tar,r);
  float sand=smoothstep(3.6,2.4,h+b.g*.6)*mix(1.,smoothstep(.55,.72,L),k*step(1.7,h))*(1.-r); vec3 sc=mix(vec3(.40,.325,.215),vec3(.40,.365,.32)*mix(.7,1.15,e.g),step(p.y,-4300.)); g=mix(g,sc*smoothstep(-.6,.7,h+b.g*.3)*.5+sc*.5,sand); // sand at the marina, pebbles to the north
  float crag=smoothstep(.83,.66,n.y)*(1.-r); g=mix(g,mix(vec3(.29,.215,.125),vec3(.48,.38,.235),b.g*.5+e.r*.5)*mix(.8,1.1,sin(h*2.6+b.r*9.)*.5+.5),crag);
  grass=(1.-r)*(1.-smoothstep(.2,.6,hard))*(1.-sand)*(1.-soil*.72)*(1.-smoothstep(.02,.25,road))*(1.-crag);
  return g;
}
float gust(vec2 p){ return textureLod(tNoise,p*.0045-uWindDir*uTime*.028*uWind,0.).r; }
vec2 dome(vec3 d){ vec2 p=d.xz/(abs(d.x)+abs(d.y)+abs(d.z)); return vec2(p.x+p.y,p.x-p.y)*.5+.5; }
vec3 skyFull(vec3 d){
  vec3 u=normalize(vec3(d.x,max(d.y,.0),d.z)),c=skyBase(u);
  float m=dot(u,uSunDir);
  c+=uSunCol*smoothstep(.99962,.99978,m)*4.;
  vec2 st=dome(u)*520.; float s=hash(floor(st));
  c+=uNight*step(.9965,s)*smoothstep(.45,.1,length(fract(st)-.5))*.9*smoothstep(.02,.3,u.y);
  vec4 k=textureLod(tDome,dome(u),0.);
  float a=k.a*smoothstep(.015,.13,u.y), l=k.r/max(k.a,.01);
  l=mix(l,smoothstep(.16,.24,l)*.45+smoothstep(.42,.5,l)*.45+.08,uToon*.85);
  a=mix(a,smoothstep(.25,.6,a),uToon*.8);
  vec3 cc=uAmbSky*.75+uHor*.28+uSunCol*(l*.62+pow(sat(m),10.)*.35*(1.-a*.7));
  cc=mix(cc,skyBase(u),.75*exp(-u.y*9.));
  return mix(c,cc,a);
}
`;

export const mat = (o) => new THREE.ShaderMaterial({ ...o, uniforms: { ...G, ...o.uniforms }, vertexShader: COMMON + o.vertexShader, fragmentShader: '#define FRAG\n' + COMMON + o.fragmentShader });
