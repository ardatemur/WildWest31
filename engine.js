'use strict';
/* ALTIPATLAR - grafik motoru: matematik, mesh kurucu, PBR WebGL2 cizim */

const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
function seeded(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---- 4x4 matrisler (sutun oncelikli) ---- */
const M4 = {
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  },
  chain(...m) { let o = m[0]; for (let i = 1; i < m.length; i++) o = M4.mul(o, m[i]); return o; },
  T(x, y, z) { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]); },
  S(x, y = x, z = x) { return new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]); },
  RX(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); },
  RY(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); },
  RZ(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
  persp(fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2), d = 1 / (n - f); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * d, -1, 0, 0, 2 * f * n * d, 0]); },
  ortho(w, h, n, f) { return new Float32Array([1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]); },
  pt(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; }
};

/* sRGB hex -> dogrusal renk */
const colorCache = {};
function rgb(h) {
  return colorCache[h] || (colorCache[h] = [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)));
}

/* Malzemeler: doku dizisi katmanlari (acilista GPU'da uretilir) */
const MAT = { PLANK: 0, PAINT: 1, SAND: 2, ROCK: 3, SHINGLE: 4, BRICK: 5, CLOTH: 6, LEATHER: 7, SKIN: 8, METAL: 9, GWOOD: 10, HAY: 11, HAIR: 12, EYE: 13, FLAT: 14, GLOW: 15, SIGN: 16, VPLANK: 17, VPAINT: 18, PLANT: 19 };

/* ---- Mesh kurucu: 12 float/kose -> konum3 normal3 renk3 uv2 malzeme1 ---- */
class MB {
  constructor() { this.v = []; this.m = null; }
  at(m, fn) { const o = this.m; this.m = o ? M4.mul(o, m) : m; fn(this); this.m = o; return this; }
  quad(a, b, c, d, col, mat, u0, v0, u1, v1) {
    if (this.m) { a = M4.pt(this.m, ...a); b = M4.pt(this.m, ...b); c = M4.pt(this.m, ...c); d = M4.pt(this.m, ...d); }
    const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], wx = d[0] - b[0], wy = d[1] - b[1], wz = d[2] - b[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const P = (p, u, v) => this.v.push(p[0], p[1], p[2], nx, ny, nz, col[0], col[1], col[2], u, v, mat);
    P(a, u0, v0); P(b, u1, v0); P(c, u1, v1); P(a, u0, v0); P(c, u1, v1); P(d, u0, v1);
  }
  /* min/max koselerden kutu; o.t ust yuzu daraltir, o.skip gizli yuzleri atlar */
  box(x0, y0, z0, x1, y1, z1, col, mat = 0, o = {}) {
    if (typeof col === 'string') col = rgb(col);
    const t = o.t === undefined ? 1 : o.t, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const X0 = cx + (x0 - cx) * t, X1 = cx + (x1 - cx) * t, Z0 = cz + (z0 - cz) * t, Z1 = cz + (z1 - cz) * t, s = o.skip || '';
    const q = (a, b, c, d, u0, v0, u1, v1) => this.quad(a, b, c, d, col, mat, u0, v0, u1, v1);
    if (!s.includes('f')) q([x0, y0, z1], [x1, y0, z1], [X1, y1, Z1], [X0, y1, Z1], x0, y0, x1, y1);
    if (!s.includes('b')) q([x1, y0, z0], [x0, y0, z0], [X0, y1, Z0], [X1, y1, Z0], -x1, y0, -x0, y1);
    if (!s.includes('r')) q([x1, y0, z1], [x1, y0, z0], [X1, y1, Z0], [X1, y1, Z1], -z1, y0, -z0, y1);
    if (!s.includes('l')) q([x0, y0, z0], [x0, y0, z1], [X0, y1, Z1], [X0, y1, Z0], z0, y0, z1, y1);
    if (!s.includes('t')) q([X0, y1, Z1], [X1, y1, Z1], [X1, y1, Z0], [X0, y1, Z0], x0, -z1, x1, -z0);
    if (!s.includes('d')) q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], x0, z0, x1, z1);
    return this;
  }
  cb(cx, cy, cz, sx, sy, sz, col, mat, o) { return this.box(cx - sx / 2, cy - sy / 2, cz - sz / 2, cx + sx / 2, cy + sy / 2, cz + sz / 2, col, mat, o); }
  /* eksen boyunca (x|y|z) silindir/koni, merkezden */
  cyl(x, y, z, r0, r1, len, ax, seg, col, mat = 0, rot = 0) {
    if (typeof col === 'string') col = rgb(col);
    const p = (r, a, h) => { const c = Math.cos(a) * r, s = Math.sin(a) * r; return ax === 'y' ? [x + c, y + h, z - s] : ax === 'z' ? [x + c, y + s, z + h] : [x + h, y + c, z + s]; };
    const h = len / 2;
    for (let i = 0; i < seg; i++) {
      const a = rot + i / seg * TAU, b = rot + (i + 1) / seg * TAU, u0 = i / seg * TAU * r0, u1 = (i + 1) / seg * TAU * r0;
      this.quad(p(r0, a, -h), p(r0, b, -h), p(r1, b, h), p(r1, a, h), col, mat, u0, y - h, u1, y + h);
      if (r1 > 0) this.quad(p(r1, a, h), p(r1, b, h), p(0, b, h), p(0, a, h), col, mat, 0, 0, .1, .1);
      if (r0 > 0) this.quad(p(r0, b, -h), p(r0, a, -h), p(0, a, -h), p(0, b, -h), col, mat, 0, 0, .1, .1);
    }
    return this;
  }
}

/* ---- shader ortak parcalari ---- */
const LIGHT = `
precision highp float; precision highp int; precision highp sampler2DShadow; precision highp sampler2DArray; precision highp sampler3D;
uniform vec3 uCam,uSun,uSC,uSkT; uniform sampler2DShadow uSh,uShN; uniform float uShOn; uniform sampler3D uVol; uniform sampler2DArray uA,uN;
#define SUNC uSC
float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return vn(p)*.5+vn(p*2.03+7.)*.25+vn(p*4.1+3.)*.14+vn(p*8.3+1.)*.08; }
float pcf(sampler2DShadow m,vec3 s,float b,float r){ float t=r/float(textureSize(m,0).x),a=h1(gl_FragCoord.xy)*6.283,c=cos(a),d=sin(a); mat2 R=mat2(c,d,-d,c); float q=0.;
  const vec2 P[8]=vec2[8](vec2(-.33,-.94),vec2(.95,-.14),vec2(.34,.29),vec2(-.92,.39),vec2(-.24,.08),vec2(.45,.89),vec2(-.41,.78),vec2(.55,-.62)); for(int i=0;i<8;i++) q+=texture(m,vec3(s.xy+R*P[i]*t,s.z-b)); return q/8.; }
float shadow(vec4 far,vec4 near){ if(uShOn<.5) return 1.; vec3 n=near.xyz*.5+.5; vec2 e=abs(near.xy); float k=smoothstep(.97,.86,max(e.x,e.y)); float a=1.,b=1.; if(k<1.){ vec3 s=far.xyz*.5+.5; if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.) a=pcf(uSh,s,.0010,1.5); } if(k>0.) b=pcf(uShN,n,.0007,2.0); return mix(a,b,k); }
vec3 skyc(vec3 d){ float y=d.y; float s=max(dot(d,uSun),0.); vec3 c=mix(vec3(.92,.70,.50),vec3(.42,.58,.72),smoothstep(-.02,.30,y)); c=mix(c,vec3(.13,.29,.50),smoothstep(.2,.9,y)); c+=vec3(1.,.6,.28)*pow(s,6.)*.55; return c*uSkT; }
vec3 envc(vec3 d,float r){ vec3 g=vec3(.34,.23,.15); vec3 k=skyc(vec3(d.x,max(d.y,0.),d.z)); k=mix(vec3(dot(k,vec3(.35,.5,.15))),k,.38)*vec3(1.03,1.,.96); return mix(g,k,smoothstep(-.12-r*.5,.10+r*.5,d.y)); }
float volAO(vec3 p,vec3 n){ vec3 q=(p+n*.42-vec3(-45.,-.25,-33.))/vec3(90.,15.,66.); if(q.y>1.) return 1.; return texture(uVol,q).r; }
vec3 fogc(vec3 c,vec3 p){ vec3 d=p-uCam; float l=length(d); d/=l; float f=1.-exp(-l*.0052-l*l*.000028); float s=pow(max(dot(d,uSun),0.),5.); return mix(c,mix(vec3(.70,.57,.46),vec3(1.30,.95,.64),s),f*.86); }
vec3 tone(vec3 x){ x*=.80; x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return pow(clamp(x,0.,1.),vec3(1./2.2)); }
vec3 shade(vec3 alb,vec3 N,vec3 G,float ro,float me,float ao,float sh,vec3 p,float skin){
  vec3 V=normalize(uCam-p),H=normalize(V+uSun); float nl=dot(N,uSun),nv=max(dot(N,V),.02),nh=max(dot(N,H),0.),vh=max(dot(V,H),0.); float vis=volAO(p,G); vec3 F0=mix(vec3(.04),alb,me); vec3 dif=alb*(1.-me);
  float a=ro*ro,a2=a*a,d=nh*nh*(a2-1.)+1.; float D=a2/(3.14159*d*d),k=(ro+1.)*(ro+1.)/8.,L=max(nl,0.); float Gm=L*nv/((L*(1.-k)+k)*(nv*(1.-k)+k)); vec3 F=F0+(1.-F0)*pow(1.-vh,5.);
  vec3 dl=vec3(L); if(skin>.5) dl=mix(vec3(L),clamp((vec3(nl)+vec3(.42,.16,.08))/(1.+vec3(.42,.16,.08)),0.,1.),.85); dl*=smoothstep(-.10,.16,dot(G,uSun)+skin*.1);
  vec3 c=(dif/3.14159*dl*3.0+D*Gm*F/max(4.*L*nv,.02)*L)*SUNC*sh/1.75;
  vec3 up=mix(vec3(.44,.31,.21),vec3(.47,.53,.62),N.y*.5+.5)+vec3(.30,.20,.11)*max(dot(N,vec3(uSun.x,.1,uSun.z)*-.6),0.); float av=mix(.10,1.,vis)*ao; c+=dif*(up*av*1.05+vec3(.050,.036,.026)*ao);
  vec3 r=reflect(-V,N); vec3 Fe=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.); c+=envc(r,ro)*Fe*av*(1.-ro*.55)*mix(.7,1.15,me); return c; }
`;
const VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec2 aU; layout(location=4) in float aM;
uniform mat4 uVP,uM,uL,uLN; out vec3 vW,vN,vC; out vec2 vU; flat out int vM; out vec4 vS,vT;
void main(){ vec4 w=uM*vec4(aP,1.); vW=w.xyz; vN=mat3(uM)*aN; vC=aC; vU=aU; vM=int(aM+.5); vec3 o=normalize(vN); vS=uL*vec4(w.xyz+o*.05,1.); vT=uLN*vec4(w.xyz+o*.022,1.); gl_Position=uVP*w; }`;
const FS = `#version 300 es
${LIGHT}
in vec3 vW,vN,vC; in vec2 vU; flat in int vM; in vec4 vS,vT; out vec4 o; uniform vec4 uAdd; uniform sampler2D uSg;
const float TS[12]=float[12](2.4,2.4,4.,5.,2.4,2.4,.12,.3,.1,.4,.3,1.3); const float RO[12]=float[12](.86,.74,.97,.95,.9,.93,.95,.6,.5,.38,.45,.97);
void main(){
  vec3 G=normalize(vN),N=G,c=vC; float ro=.85,me=0.,ao=1.,al=1.; int m=vM; vec2 u=vU; if(m==17){m=0;u=u.yx;} if(m==18){m=1;u=u.yx;}
  if(vM==15){ o=vec4(tone(fogc(c*3.2,vW)),1.); return; }
  if(m==16){ vec4 t=texture(uSg,vU); c=t.rgb*t.rgb; ro=.8; }
  else if(m==19){ c*=.75+.5*vn(vU*22.); ro=.75; c*=mix(.6,1.,smoothstep(.0,.5,vW.y)); }
  else if(m<12){
    float s=TS[m]; vec2 q=u/s; vec4 A,Q; vec3 dp1=dFdx(vW),dp2=dFdy(vW); vec2 du1=dFdx(u),du2=dFdy(u);
    if(m==3){ vec3 w=pow(abs(G),vec3(4.)); w/=w.x+w.y+w.z; A=texture(uA,vec3(vW.zy/s,3.))*w.x+texture(uA,vec3(vW.xz/s,3.))*w.y+texture(uA,vec3(vW.xy/s,3.))*w.z; vec2 a=texture(uN,vec3(vW.zy/s,3.)).xy*2.-1.,b=texture(uN,vec3(vW.xz/s,3.)).xy*2.-1.,d=texture(uN,vec3(vW.xy/s,3.)).xy*2.-1.; Q.z=1.; N=normalize(G+(vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(d.x,d.y,0.)*w.z)*1.25);
      float y=vW.y+fbm(vW.xz*.12)*3.2+vn(vW.xz*.9)*.25; float b1=vn(vec2(y*1.05,2.)),b2=vn(vec2(y*4.6,8.)); c*=(.55+.75*b1)*(.86+.28*b2); c=mix(c,c*vec3(1.25,1.12,.95),smoothstep(.6,.75,b1)); c*=A.rgb*2.; c=mix(c,vec3(.50,.30,.17)*A.g*2.,smoothstep(.72,.95,G.y)*.75); }
    else { A=texture(uA,vec3(q,float(m))); Q=texture(uN,vec3(q,float(m)));
      vec3 p2=cross(dp2,G),p1=cross(G,dp1); vec3 Tn=p2*du1.x+p1*du2.x,Bn=p2*du1.y+p1*du2.y; float iv=1./sqrt(max(max(dot(Tn,Tn),dot(Bn,Bn)),1e-12)); vec2 nn=Q.xy*2.-1.; N=normalize(G+(Tn*nn.x+Bn*nn.y)*iv*1.15); ao=mix(.55,1.,Q.z);
      if(m==1){ float g=fbm(u*.7+3.); float k=clamp(Q.a+(g-.5)*.8,0.,1.); k=smoothstep(.22,.42,k); k*=mix(.55,1.,smoothstep(.0,.9,vW.y+g*.5)); c=mix(A.rgb*.62,c*(.72+.4*Q.z)*(.86+.28*g),k); ro=mix(.92,.62,k); }
      else if(m==2){ float a=fbm(vW.xz*.16),b=fbm(vW.xz*.55+9.); vec4 A2=texture(uA,vec3(vW.zx/7.3+.37,2.)); c*=mix(A.rgb,A2.rgb,.45)*2.05*(.74+.46*a); c=mix(c,c*vec3(.86,.78,.70),smoothstep(.45,.7,b)*.6); float tr=smoothstep(.34,.0,abs(abs(vW.z+sin(vW.x*.11)*.7)-.85))*(.5+.5*vn(vW.xz*vec2(.5,3.)))*step(abs(vW.x),43.); c*=1.-.20*tr; }
      else c*=A.rgb*2.; }
    ro=(m==1)?ro:clamp(RO[m]+(A.a-.5)*.5,.12,1.); if(m==9) me=.9;
    float wet=smoothstep(.55,.0,vW.y); if(m!=2&&m!=3) c=mix(c,vec3(.36,.22,.125),wet*.42*fbm(vW.xz*1.3+vW.y)*2.*step(abs(G.y),.6)); }
  float sh=shadow(vS,vT); vec3 r=shade(c,N,G,ro,me,ao,sh,vW,0.); r+=uAdd.rgb*uAdd.a; o=vec4(tone(fogc(r,vW)),1.); }`;
/* karakter / silah: iskeletli, paletli, uc eksenli doku */
const MVS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in uvec4 aI; layout(location=3) in vec2 aW;
uniform mat4 uVP,uM,uL,uLN,uB[14]; uniform vec4 uO; uniform float uSk; out vec3 vW,vG,vB,vQ; flat out int vM,vC; out float vA; out vec4 vS,vT; out mat3 vR;
void main(){ vec3 p=aP*uO.w+uO.xyz; mat4 m=uM; if(uSk>.5) m=uM*(uB[aI.z]*aW.x+uB[aI.w]*(1.-aW.x)); vec4 w=m*vec4(p,1.); vR=mat3(m); vW=w.xyz; vB=aN.xyz; vG=vR*aN.xyz; vQ=p; vA=aN.w; vM=int(aI.x); vC=int(aI.y); vec3 o=normalize(vG); vS=uL*vec4(vW+o*.05,1.); vT=uLN*vec4(vW+o*.012,1.); gl_Position=uVP*w; }`;
const MFS = `#version 300 es
${LIGHT}
in vec3 vW,vG,vB,vQ; flat in int vM,vC; in float vA; in vec4 vS,vT; in mat3 vR; out vec4 o; uniform vec4 uAdd; uniform vec3 uPal[16]; uniform float uAoK,uHat;
vec3 tri(vec3 p,vec3 w,float l,float s,float k,out vec3 d,out float rr){ vec4 a=texture(uA,vec3(p.zy/s,l)),b=texture(uA,vec3(p.zx/s,l)),c=texture(uA,vec3(p.yx/s,l)); vec2 na=texture(uN,vec3(p.zy/s,l)).xy*2.-1.,nb=texture(uN,vec3(p.zx/s,l)).xy*2.-1.,nc=texture(uN,vec3(p.yx/s,l)).xy*2.-1.; d=(vec3(0.,na.y,na.x)*w.x+vec3(nb.y,0.,nb.x)*w.y+vec3(nc.y,nc.x,0.)*w.z)*k; vec4 t=a*w.x+b*w.y+c*w.z; rr=t.a; return t.rgb*2.; }
void main(){ if(uHat>.5&&(vC==6||vC==7)) discard; float va=uHat>.5&&vQ.y>1.63?mix(vA,.82,smoothstep(1.63,1.70,vQ.y)):vA; vec3 b=normalize(vB); if(!gl_FrontFacing) b=-b; vec3 w=pow(abs(b),vec3(5.)); w/=w.x+w.y+w.z; vec3 c=uPal[vC],d=vec3(0.),t=vec3(1.); float ro=.8,me=0.,rr=.5,sk=0.;
  if(vM==6){ t=tri(vQ,w,6.,.11,.55,d,rr); ro=.93; float g=vn(vQ.xy*23.+vQ.z*17.); c*=.84+.32*g; { float q=vn(vQ.xy*7.+vQ.z*5.); c=mix(c,vec3(.34,.25,.17),smoothstep(.75,.15,vQ.y)*(.25+.35*q)*step(.2,vQ.y)); } }
  else if(vM==7){ t=tri(vQ,w,7.,.22,.75,d,rr); ro=.50+rr*.32; c*=.78+.40*fbm(vQ.xy*6.+vQ.z*5.); c=mix(c,vec3(.34,.25,.17),smoothstep(.20,.0,vQ.y)*.5*step(-.05,vQ.y)*step(vQ.y,.5)); }
  else if(vM==8){ t=tri(vQ,w,8.,.055,.42,d,rr); t=mix(vec3(1.),t,.8); ro=.50+.14*rr; c*=.80+.34*vec3(fbm(vQ.xy*26.+vQ.z*19.),fbm(vQ.xy*26.+vQ.z*19.),fbm(vQ.xy*24.+vQ.z*17.)); c=mix(c,vec3(dot(c,vec3(.4,.4,.2))),.12); sk=1.; float n=vn(vQ.xy*60.+vQ.z*40.); c*=mix(vec3(.93,.86,.83),vec3(1.04),n); if(vQ.y>1.55){ float ch=exp(-dot((vec3(abs(vQ.x),vQ.yz)-vec3(.047,1.652,-.075))*vec3(1.,1.2,1.),(vec3(abs(vQ.x),vQ.yz)-vec3(.047,1.652,-.075)))*1500.); c=mix(c,c*vec3(1.05,.72,.66),ch*.6); float ns=exp(-dot(vQ-vec3(0.,1.655,-.115),vQ-vec3(0.,1.655,-.115))*4200.); c=mix(c,c*vec3(1.04,.72,.66),ns*.55); float st=smoothstep(1.665,1.60,vQ.y)*smoothstep(.0,-.05,vQ.z); c=mix(c,c*vec3(.74,.70,.70),st*.55); } }
  else if(vM==9){ t=tri(vQ,w,9.,.16,.22,d,rr); me=1.; ro=.24+rr*.30; c*=.8+.3*t.r; float e=smoothstep(.62,.35,va); c=mix(c,c*.45,e*.6); ro+=e*.25; }
  else if(vM==10){ t=tri(vQ,w,10.,.24,.35,d,rr); ro=.34+rr*.28; }
  else if(vM==12){ t=tri(vQ,w,11.,.055,1.1,d,rr); ro=.55; c*=.55+.75*t.r; t=vec3(1.); }
  else if(vM==13){ ro=.08; } else ro=.7;
  c*=t; vec3 G=normalize(vR*b),N=normalize(vR*normalize(b+d)); float sh=shadow(vS,vT); vec3 r=shade(c,N,G,ro,me,mix(1.,sk>.5?va*va*1.05:va,uAoK),sh*mix(1.,smoothstep(.05,.55,va),.55),vW,sk); r+=uAdd.rgb*uAdd.a; o=vec4(tone(fogc(r,vW)),1.); }`;
const SKY_VS = `#version 300 es
out vec2 v; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.; v=p; gl_Position=vec4(p,1.,1.); }`;
const SKY_FS = `#version 300 es
${LIGHT}
in vec2 v; out vec4 o; uniform vec3 uF,uR,uU; uniform vec2 uT; uniform float uTime;
float fb5(vec2 p){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
float mz(float a,float s,float k){ float x=a*s; float n=fb5(vec2(x,k)); float t=smoothstep(.44,.50,n)*.55+smoothstep(.54,.58,n)*.45; return t*.8+n*.22+.03*vn(vec2(x*14.,k)); }
void main(){ vec3 d=normalize(uF+uR*v.x*uT.x+uU*v.y*uT.y); float y=d.y,s=max(dot(d,uSun),0.); vec3 c=skyc(d)*1.25;
  if(y>.015){ vec2 q=d.xz/(y+.10)*.55+vec2(uTime*.0016,0.); float n=fb5(q*vec2(1.,1.7)),n2=fb5(q*vec2(1.,1.7)+uSun.xz*.09); float m=smoothstep(.52,.78,n)*smoothstep(.015,.16,y); float li=clamp((n-n2)*3.2+.62,0.,1.3); vec3 cc=mix(vec3(.60,.52,.52),vec3(1.65,1.32,1.02),li); cc+=vec3(1.4,.8,.35)*pow(s,10.)*.8; c=mix(c,cc,m*.86); float ci=smoothstep(.45,.85,fb5(q*vec2(.35,2.6)+11.))*smoothstep(.08,.4,y); c=mix(c,vec3(1.25,1.08,.95),ci*.28); }
  c+=vec3(9.,6.6,4.)*smoothstep(.99955,.99975,s)+vec3(1.6,1.,.5)*pow(s,260.)*1.6; float a=atan(d.z,d.x);
  float m2=mz(a+4.,3.,5.)*.115-.005; if(y<m2) c=mix(vec3(.74,.55,.46),vec3(.66,.44,.36),vn(vec2(y*140.,a*3.)))*mix(.95,1.1,smoothstep(0.,m2,y))+vec3(.3,.16,.05)*pow(s,4.);
  float m1=mz(a+9.,4.2,13.)*.078-.008; if(y<m1) c=mix(vec3(.60,.36,.26),vec3(.48,.26,.19),vn(vec2(y*190.,a*4.)))+vec3(.25,.12,.03)*pow(s,4.); if(y<0.) c=mix(c,vec3(.72,.52,.38),.6);
  o=vec4(tone(c),1.); }`;
const DEP_VS = `#version 300 es
layout(location=0) in vec3 aP; uniform mat4 uL,uM; void main(){ gl_Position=uL*uM*vec4(aP,1.); }`;
const MDEP_VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=2) in uvec4 aI; layout(location=3) in vec2 aW; uniform mat4 uL,uM,uB[14]; uniform vec4 uO; uniform float uSk;
void main(){ vec3 p=aP*uO.w+uO.xyz; mat4 m=uM; if(uSk>.5) m=uM*(uB[aI.z]*aW.x+uB[aI.w]*(1.-aW.x)); gl_Position=uL*m*vec4(p,1.); }`;
const DEP_FS = `#version 300 es
precision mediump float; void main(){}`;
const FX_VS = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec4 aC; layout(location=2) in float aS; uniform mat4 uVP; uniform float uH; out vec4 vC; flat out float vS;
void main(){ gl_Position=uVP*vec4(aP,1.); vC=aC; vS=aS; gl_PointSize=min(abs(aS)*uH/max(gl_Position.w,.05),700.); }`;
const FX_FS = `#version 300 es
precision mediump float; in vec4 vC; flat in float vS; uniform float uPt; out vec4 o;
void main(){ float a=abs(vC.a); if(uPt>.5){ float r=length(gl_PointCoord-.5)*2.; a*=vS<0.?pow(max(1.-r*r,0.),1.6):smoothstep(1.,.7,r); } vec3 c=pow(vC.rgb,vec3(1./1.9)); o=vec4(c*a,vC.a<0.?0.:a); }`;
/* doku uretici: 12 katman, gecis 0 = renk+puruz, 1 = normal+yukseklik+maske */
const GEN_FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform int uL_,uPs;
float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float n(vec2 p,vec2 P){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); vec2 a=mod(i,P),b=mod(i+1.,P); return mix(mix(h(a),h(vec2(b.x,a.y)),f.x),mix(h(vec2(a.x,b.y)),h(b),f.x),f.y); }
float F(vec2 u,vec2 P,int k){ float s=0.,a=.5,t=0.; for(int i=0;i<k;i++){ s+=a*n(u*P+float(i)*17.,P); t+=a; P*=2.; a*=.52; } return s/t; }
vec3 W(vec2 u,float P){ vec2 p=u*P,i=floor(p),f=fract(p); float d1=9.,d2=9.,id=0.; for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ vec2 g=vec2(x,y),c=mod(i+g,P),r=g+vec2(h(c),h(c+91.7))-f; float d=dot(r,r); if(d<d1){d2=d1;d1=d;id=h(c+13.);} else if(d<d2)d2=d; } return vec3(sqrt(d1),sqrt(d2),id); }
vec4 wood(vec2 u,float B,out float hh,out float mk){ float y=u.y*B,r=floor(y),f=fract(y); float rh=h(vec2(r,3.)); float jx=fract(u.x+rh); float e=min(f,1.-f); vec2 g=vec2(u.x+rh*3.,u.y); float wv=F(g,vec2(3.,B*2.),3); float gr=F(vec2(g.x,g.y+wv*.012),vec2(5.,B*34.),4); float fi=F(g,vec2(14.,B*70.),2); vec3 kn=W(vec2(u.x+rh,u.y)*vec2(1.,1.),7.); float kk=step(.80,kn.z)*smoothstep(.20,.05,kn.x); float rn=sin((kn.x*60.))*.5+.5;
  float cr=smoothstep(.62,.72,F(vec2(g.x+.3,g.y),vec2(3.,B*22.),3)); float gap=smoothstep(.0,.055,e),jn=smoothstep(.0,.0035,min(jx,1.-jx)); hh=gap*jn*(.62+.12*rh)+gr*.16+fi*.07-cr*.16-kk*.06; float nl=length(vec2((min(abs(jx-.018),abs(jx-.982)))*2.4,(abs(f-.5)-.26)/B*2.4)); float na=smoothstep(.0085,.006,nl); hh+=na*.05;
  float t=.74+.42*(rh-.5)+.44*(gr-.5)+.2*(fi-.5)-cr*.24; vec3 c=mix(vec3(.44,.40,.37),vec3(.58,.50,.43),gr)*t*1.12; c=mix(c,vec3(.24,.15,.10)*(.8+.4*rn),kk*.8); c*=mix(.22,1.,gap*jn); c=mix(c,vec3(.13,.09,.07),na*.85); mk=clamp(F(u+.5,vec2(8.),4)*.7+gr*.45+gap*.28-.30-cr*.35-na*.4,0.,1.)*gap*jn; return vec4(c,.5+.3*(gr-.5)); }
vec4 S(int L,vec2 u,out float hh,out float mk){ mk=1.; u=fract(u);
  if(L==0) return wood(u,9.,hh,mk);
  if(L==1){ vec4 c=wood(u,12.,hh,mk); hh=mix(hh,hh*.6+.3,mk*.6); return vec4(c.rgb*1.15,c.a); }
  if(L==2){ float a=F(u,vec2(5.),6),b=F(u,vec2(40.),4); vec3 w=W(u,46.),w2=W(u+.37,17.); float p=step(.72,w.z)*smoothstep(.34,.12,w.x),p2=step(.84,w2.z)*smoothstep(.26,.10,w2.x); float rp=sin((u.y*24.+F(u,vec2(4.),3)*2.4)*6.2831853)*.5+.5; hh=a*.6+b*.16+p*.12+p2*.26+rp*.05; vec3 c=vec3(.50,.485,.46)*(.70+.34*a+.34*b); c=mix(c,vec3(.44,.40,.37)*(.6+.7*w.z),p*.75); c=mix(c,vec3(.46,.40,.36)*(.5+.8*w2.z),p2*.85); return vec4(c,.5); }
  if(L==3){ float a=F(u,vec2(4.),6),r=1.-abs(F(u+.2,vec2(6.),5)*2.-1.),r2=1.-abs(F(u+.6,vec2(3.,9.),6)*2.-1.); float ck=smoothstep(.90,.985,r2); hh=a*.9+r*.25-ck*.35+F(u,vec2(48.),3)*.10; return vec4(vec3(.50,.49,.48)*(.52+.62*a+.26*F(u,vec2(48.),3))*(1.-ck*.45),.55); }
  if(L==4){ float y=u.y*11.,r=floor(y),f=fract(y); float x=u.x*9.+mod(r,2.)*.5+h(vec2(r,1.))*.0,s=floor(x),g=fract(x); s=mod(s,9.); float q=h(vec2(s,r)); float gx=min(g,1.-g); float gr=F(u,vec2(70.,8.),3); float ed=smoothstep(.0,.05,f+(q-.5)*.10); float gp=smoothstep(.01,.05,gx); hh=(1.-f)*.55*gp+q*.16+gr*.14; vec3 c=vec3(.50,.47,.44)*(.55+.5*q+.35*(gr-.5))*mix(.35,1.,gp)*mix(.42,1.,ed); return vec4(c,.55); }
  if(L==5){ float y=u.y*8.,r=floor(y),f=fract(y); float x=u.x*4.+h(vec2(r,7.))*.9,s=mod(floor(x),4.),g=fract(x); float q=h(vec2(s,r+20.)); float wb=(F(u,vec2(16.),3)-.5)*.12; float e=min(min(g,1.-g)*1.9,min(f,1.-f))+wb; float m=smoothstep(.05,.14,e); float a=F(u+q,vec2(12.),5); hh=m*(.55+.2*q)+a*.28; vec3 c=mix(vec3(.46,.43,.40)*.9,vec3(.50,.48,.45)*(.62+.40*q+.42*a),m); return vec4(c,.55); }
  if(L==6){ vec2 t=u*96.; float a=sin(t.x*6.2831853),b=sin(t.y*6.2831853); float ck=mod(floor(t.x)+floor(t.y),2.); float w=mix(abs(sin(t.x*3.14159)),abs(sin(t.y*3.14159)),ck); float z=F(u,vec2(9.),4),fz=F(u,vec2(96.),2); hh=w*.5+z*.6+fz*.2; return vec4(vec3(.5)*(.72+.26*w+.24*z+.12*fz),.5+.2*(z-.5)); }
  if(L==7){ vec3 w=W(u,44.),w2=W(u+.4,88.); float z=F(u,vec2(7.),5),cr=1.-abs(F(u,vec2(5.,8.),5)*2.-1.); float k=smoothstep(.93,.99,cr); hh=smoothstep(.02,.32,w.y-w.x)*.45+smoothstep(.0,.3,w2.y-w2.x)*.2+z*.7-k*.35; return vec4(vec3(.5)*(.66+.5*z-.2*k+.10*w.z),clamp(.35+z*.5+k*.2,0.,1.)); }
  if(L==8){ vec3 w=W(u,40.),w2=W(u+.3,24.); float z=F(u,vec2(8.),4); hh=smoothstep(0.,.35,w.y-w.x)*.5+smoothstep(.0,.3,w2.y-w2.x)*.35+z*.3; return vec4(vec3(.5)*(.86+.22*z+.06*w.z),.5+.4*(z-.5)); }
  if(L==9){ float sc=F(u,vec2(3.,210.),3),z=F(u,vec2(5.),5),sp=F(u,vec2(60.),3); float s2=1.-smoothstep(.0,.035,abs(F(u+.1,vec2(3.,16.),3)-.5)); hh=sc*.35+z*.25+sp*.2-s2*.05; float ru=smoothstep(.60,.80,z*.7+sp*.4); return vec4(mix(vec3(.5),vec3(.34,.25,.19),ru*.55)*(.82+.26*sc),clamp(.12+.55*z+.3*(sc-.5)+ru*.4,0.,1.)); }
  if(L==10){ float w=F(u,vec2(2.,9.),4); float g=F(vec2(u.x,u.y+w*.10),vec2(3.,46.),5),p=F(u,vec2(18.,190.),2); float b=sin((u.y*14.+w*5.+g*1.4)*6.2831853)*.5+.5; hh=g*.35-smoothstep(.62,.8,p)*.3+.3; return vec4(vec3(.50,.46,.43)*(.50+.52*g+.30*b)*(1.-.35*smoothstep(.60,.8,p)),clamp(.3+g*.5,0.,1.)); }
  float s=0.,hm=0.,cc=.5; for(int i=0;i<4;i++){ float fi=float(i); vec2 q=u; q.y+=(F(u+fi*.21,vec2(2.,2.),2)-.5)*.14*(1.+fi); float B=46.+fi*22.; float y=q.y*B; float id=h(vec2(mod(floor(y),B),fi)); float a=sin(fract(y)*3.14159)*(.35+.65*step(.2,fract(q.x*2.+id*3.)))*(.5+.5*id); if(a>hm){hm=a;cc=id;} } hh=hm; return vec4(vec3(.52,.50,.46)*(.34+.74*hm)*(.66+.6*cc),.6); }
void main(){ vec2 u=v*.5+.5; float a,m; vec4 c=S(uL_,u,a,m); if(uPs==0){ o=vec4(sqrt(clamp(c.rgb,0.,1.)),c.a); return; } float e=1./1024.,b,d,q; S(uL_,u+vec2(e,0.),b,q); S(uL_,u+vec2(0.,e),d,q);
  float K[12]=float[12](.022,.018,.05,.22,.045,.05,.0016,.0040,.0009,.0018,.0016,.030); float T[12]=float[12](2.4,2.4,4.,5.,2.4,2.4,.11,.22,.055,.16,.24,1.3); vec2 g=-vec2(b-a,d-a)*K[uL_]/(e*T[uL_]); g/=1.+length(g)*.35; o=vec4(clamp(g*.5+.5,0.,1.),clamp(a,0.,1.),m); }`;

class Renderer {
  constructor(canvas) {
    this.cv = canvas; const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('webgl2');
    this.sun = (() => { const q = [.56, .50, .50], l = Math.hypot(...q); return q.map(x => x / l); })();
    this.sc = [5, 3.78, 2.78]; this.sk = [1, 1, 1]; this.main = this.prog(VS, FS); this.mod = this.prog(MVS, MFS); this.sky = this.prog(SKY_VS, SKY_FS); this.dep = this.prog(DEP_VS, DEP_FS); this.mdep = this.prog(MDEP_VS, DEP_FS); this.fx = this.prog(FX_VS, FX_FS);
    this.empty = gl.createVertexArray(); this.I = M4.T(0, 0, 0); this.queue = []; this.view = []; this.statics = []; this.tri = this.dyn(); this.pts = this.dyn(); this.scale = 1; this.setShadow(2048);
    gl.enable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); this.setVol(new Uint8Array([255]), 1, 1, 1); this.sg = this.tex2D(null);
  }
  prog(v, f) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
    gl.useProgram(p); for (const [k, i] of [['uSh', 0], ['uShN', 1], ['uVol', 2], ['uA', 3], ['uN', 4], ['uSg', 5]]) if (u[k]) gl.uniform1i(u[k], i); return { p, u };
  }
  /* yuzey dokulari ekran kartinda bir kez uretilir */
  textures(size) {
    const gl = this.gl, g = this.prog(SKY_VS, GEN_FS), fb = gl.createFramebuffer(); if (this.tA) { gl.deleteTexture(this.tA); gl.deleteTexture(this.tN); } gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, size, size); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(this.empty); const an = gl.getExtension('EXT_texture_filter_anisotropic');
    [this.tA, this.tN] = [0, 1].map(ps => {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE3 + ps); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(size) + 1 | 0, ps ? gl.RGBA8 : gl.SRGB8_ALPHA8, size, size, 12);
      gl.useProgram(g.p); gl.uniform1i(g.u.uPs, ps); for (let i = 0; i < 12; i++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, i); gl.uniform1i(g.u.uL_, i); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY); for (const [k, q] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, q); if (an) gl.texParameteri(gl.TEXTURE_2D_ARRAY, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t;
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.enable(gl.DEPTH_TEST);
  }
  tex2D(cv) { const gl = this.gl; if (this.sg) { gl.deleteTexture(this.sg); this.sg = null; } const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, t); if (cv) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t; }
  /* gokyuzu gorunurlugu hacmi: ic mekan ve sacak alti yumusak karanlik */
  setVol(d, x, y, z) { const gl = this.gl; if (this.vol) gl.deleteTexture(this.vol); this.vol = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, this.vol); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, x, y, z, 0, gl.RED, gl.UNSIGNED_BYTE, d); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, k, v); }
  /* harita degisince: isik tonu, eski aglarin birakilmasi */
  mood(l) { const n = Math.hypot(...l.sun); this.sun = l.sun.map(x => x / n); this.sc = l.sc; this.sk = l.sk; if (this.shSize) this.setShadow(this.shSize); }
  drop(m) { const gl = this.gl; gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.b); }
  mesh(mb) {
    const gl = this.gl, vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mb.v), gl.STATIC_DRAW); let o = 0;
    [3, 3, 3, 2, 1].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 48, o); o += n * 4; }); return { vao, b, n: mb.v.length / 12 };
  }
  /* models.js icindeki sikistirilmis model */
  model(m) {
    if (m.gpu) return m.gpu; const gl = this.gl, s = atob(m.d), d = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) d[i] = s.charCodeAt(i); const vao = gl.createVertexArray(), b = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, m.nv * 16), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d.subarray(m.nv * 16), gl.STATIC_DRAW);
    for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i); gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, true, 16, 0); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 16, 6); gl.vertexAttribIPointer(2, 4, gl.UNSIGNED_BYTE, 16, 10); gl.vertexAttribPointer(3, 2, gl.UNSIGNED_BYTE, true, 16, 14); m.raw = d; return m.gpu = { vao, n: m.nt * 3, o: m.o, md: true };
  }
  dyn() { const gl = this.gl, vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); let o = 0; [3, 4, 1].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o); o += n * 4; }); return { vao, b, v: [] }; }
  setShadow(size) {
    const gl = this.gl; this.shSize = size; for (const s of this.shs || []) { gl.deleteTexture(s.t); gl.deleteFramebuffer(s.f); } const n = Math.max(size, 1);
    this.shs = [0, 1].map(i => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); return { t, f }; }); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.farOK = 0;
    const yaw = Math.atan2(this.sun[0], this.sun[2]), pitch = -Math.asin(this.sun[1]); this.LV = M4.mul(M4.RX(-pitch), M4.RY(-yaw)); this.L = M4.mul(M4.ortho(60, 44, -90, 90), this.LV); this.LN = this.L;
  }
  nearL(c) { const n = Math.max(this.shSize, 1), H = 17, p = M4.pt(this.LV, c.x - Math.sin(c.yaw) * 9, c.y, c.z - Math.cos(c.yaw) * 9), t = 2 * H / n, x = Math.round(p[0] / t) * t, y = Math.round(p[1] / t) * t; this.LN = M4.chain(M4.ortho(H, H, -70, 70), M4.T(-x, -y, -p[2]), this.LV); }
  resize() { const dpr = Math.min(window.devicePixelRatio || 1, 1.6) * this.scale, w = Math.max(2, Math.round(innerWidth * dpr)), h = Math.max(2, Math.round(innerHeight * dpr)); if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; } }
  /* o: {add, pal, bones, flip, ao} */
  draw(mesh, M, o) { this.queue.push({ mesh, M, o: o || {} }); }
  drawView(mesh, M, o) { this.view.push({ mesh, M, o: o || {} }); }
  line(a, b, w, c, alpha, cam) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], ex = a[0] - cam[0], ey = a[1] - cam[1], ez = a[2] - cam[2]; let nx = dy * ez - dz * ey, ny = dz * ex - dx * ez, nz = dx * ey - dy * ex; const l = Math.hypot(nx, ny, nz) || 1; nx *= w / l; ny *= w / l; nz *= w / l;
    const P = (p, s, k) => this.tri.v.push(p[0] + nx * s, p[1] + ny * s, p[2] + nz * s, c[0], c[1], c[2], alpha * k, 0); P(a, -1, .02); P(a, 1, .02); P(b, 1, 1); P(a, -1, .02); P(b, 1, 1); P(b, -1, 1);
  }
  quadAt(p, u, v, c, a) { const P = (s, t) => this.tri.v.push(p[0] + u[0] * s + v[0] * t, p[1] + u[1] * s + v[1] * t, p[2] + u[2] * s + v[2] * t, c[0], c[1], c[2], a, 0); P(-1, -1); P(1, -1); P(1, 1); P(-1, -1); P(1, 1); P(-1, 1); }
  point(x, y, z, s, c, a) { this.pts.v.push(x, y, z, c[0], c[1], c[2], a, s); }
  flush(d, mode, H, pt) { const gl = this.gl; if (!d.v.length) return; gl.bindVertexArray(d.vao); gl.bindBuffer(gl.ARRAY_BUFFER, d.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d.v), gl.DYNAMIC_DRAW); gl.uniform1f(this.fx.u.uPt, pt); gl.uniform1f(this.fx.u.uH, H); gl.drawArrays(mode, 0, d.v.length / 8); d.v.length = 0; }
  items(list, u, md, full) {
    const gl = this.gl; for (const q of list) { if (!!q.mesh.md !== md) continue; const o = q.o; gl.uniformMatrix4fv(u.uM, false, q.M); if (full) gl.uniform4fv(u.uAdd, o.add || [0, 0, 0, 0]);
      if (md) { gl.uniform4fv(u.uO, q.mesh.o); gl.uniform1f(u.uSk, o.bones ? 1 : 0); if (o.bones) gl.uniformMatrix4fv(u.uB, false, o.bones); if (full) { gl.uniform3fv(u.uPal, o.pal); gl.uniform1f(u.uAoK, o.ao === undefined ? 1 : o.ao); gl.uniform1f(u.uHat, o.noHat ? 1 : 0); } if (o.flip) gl.frontFace(gl.CW); gl.bindVertexArray(q.mesh.vao); gl.drawElements(gl.TRIANGLES, q.mesh.n, gl.UNSIGNED_SHORT, 0); if (o.flip) gl.frontFace(gl.CCW); }
      else { gl.bindVertexArray(q.mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, q.mesh.n); } }
  }
  shadowPass(i, L, dyn) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.shs[i].f); gl.viewport(0, 0, this.shSize, this.shSize); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.4, 2.5); gl.useProgram(this.dep.p); gl.uniformMatrix4fv(this.dep.u.uL, false, L); gl.uniformMatrix4fv(this.dep.u.uM, false, this.I);
    for (const m of this.statics) if (!m.noSh) { gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n); } if (dyn) { this.items(this.queue, this.dep.u, false); gl.useProgram(this.mdep.p); gl.uniformMatrix4fv(this.mdep.u.uL, false, L); this.items(this.queue, this.mdep.u, true); } gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  bind(p, cam, VP) { const gl = this.gl, u = p.u; gl.useProgram(p.p); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uL, false, this.L); gl.uniformMatrix4fv(u.uLN, false, this.LN); gl.uniform3f(u.uCam, cam.x, cam.y, cam.z); gl.uniform3fv(u.uSun, this.sun); gl.uniform3fv(u.uSC, this.sc); gl.uniform3fv(u.uSkT, this.sk); gl.uniform1f(u.uShOn, this.shSize > 1 ? 1 : 0); return u; }
  render(cam, time) {
    const gl = this.gl, { cv } = this; this.resize(); const asp = cv.width / cv.height, camM = M4.chain(M4.T(cam.x, cam.y, cam.z), M4.RY(cam.yaw), M4.RX(cam.pitch), M4.RZ(cam.roll || 0)), V = M4.chain(M4.RZ(-(cam.roll || 0)), M4.RX(-cam.pitch), M4.RY(-cam.yaw), M4.T(-cam.x, -cam.y, -cam.z)), VP = this.VP = M4.mul(M4.persp(cam.fov, asp, .06, 280), V); this.camM = camM;
    gl.disable(gl.BLEND); gl.depthMask(true); if (this.shSize > 1) { if (this.farOK < 2) { this.farOK++; this.shadowPass(0, this.L, false); } this.nearL(cam); this.shadowPass(1, this.LN, true); }
    gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.DEPTH_BUFFER_BIT); let u = this.bind(this.main, cam, VP); gl.uniformMatrix4fv(u.uM, false, this.I); gl.uniform4f(u.uAdd, 0, 0, 0, 0); for (const m of this.statics) { if (m.two) gl.disable(gl.CULL_FACE); gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n); if (m.two) gl.enable(gl.CULL_FACE); } this.items(this.queue, u, false, true); u = this.bind(this.mod, cam, VP); this.items(this.queue, u, true, true);
    gl.depthFunc(gl.LEQUAL); gl.depthMask(false); u = this.bind(this.sky, cam, VP); gl.bindVertexArray(this.empty); const th = Math.tan(cam.fov / 2); gl.uniform3f(u.uF, -camM[8], -camM[9], -camM[10]); gl.uniform3f(u.uR, camM[0], camM[1], camM[2]); gl.uniform3f(u.uU, camM[4], camM[5], camM[6]); gl.uniform2f(u.uT, th * asp, th); gl.uniform1f(u.uTime, time); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthFunc(gl.LESS);
    gl.useProgram(this.fx.p); gl.uniformMatrix4fv(this.fx.u.uVP, false, VP); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); const H = cv.height / (2 * th); this.flush(this.tri, gl.TRIANGLES, H, 0); this.flush(this.pts, gl.POINTS, H, 1); gl.enable(gl.CULL_FACE); gl.depthMask(true); gl.disable(gl.BLEND);
    if (this.view.length) { gl.clear(gl.DEPTH_BUFFER_BIT); const vp = M4.mul(M4.persp(.84, asp, .02, 12), V); u = this.bind(this.main, cam, vp); this.items(this.view, u, false, true); u = this.bind(this.mod, cam, vp); this.items(this.view, u, true, true); }
    this.queue.length = 0; this.view.length = 0;
  }
  project(x, y, z) { const m = this.VP; if (!m) return null; const w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w < .1) return null; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5, .5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5, w]; }
}
