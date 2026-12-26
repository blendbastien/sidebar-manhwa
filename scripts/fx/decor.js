/* Interface — 1.39 : l'ambiance d'une scène, dessinée juste au-dessus de son image de fond, dans la toile de Foundry.
 * Même place, même taille que l'image, aucune déformation : pions, épingles, murs et brouillard de guerre ne bougent pas.
 *   1. une petite image (480 points) garde les lumières du lieu, étalées en halo et en rayons ; refaite quelques fois par seconde ;
 *   2. l'image elle-même, à la finesse de l'écran : heure du jour, sol mouillé, brume, halo, rayons. */
const VS = `#version 300 es
precision highp float; in vec2 aVertexPosition; in vec2 aTextureCoord; uniform mat3 translationMatrix, projectionMatrix; out vec2 v;
void main(){ v=aTextureCoord; gl_Position=vec4((projectionMatrix*translationMatrix*vec3(aVertexPosition,1.)).xy,0.,1.); }`;
const BASE = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform float t;
float h1(vec2 q){ q=fract(q*vec2(123.34,456.21)); q+=dot(q,q+45.32); return fract(q.x*q.y); }
float ns(vec2 q){ vec2 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 q){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*ns(q); q=q*2.03+vec2(17.1,9.2); a*=.5; } return s; }
float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
vec3 grade(vec3 c,int g,float k){ if(g==0||k<=0.) return c; vec3 q=c; float l=lum(c),warm=smoothstep(.03,.3,c.r-c.b);
  if(g==1) q=mix(c,vec3(l),.12)*vec3(1.1,.97,.9)+vec3(.05,.02,.03);
  else if(g==2) q=pow(c,vec3(.92,1.,1.16))*vec3(1.16,1.02,.8);
  else if(g==3) q=mix(c,vec3(l),.1)*vec3(.98,.68,.7)+vec3(.045,.008,.05)*(1.-l);
  else if(g==4){ float lamp=smoothstep(.5,.92,l)*warm; q=mix(vec3(l),c,.45); q=pow(q,vec3(1.35))*vec3(.27,.4,.68)+vec3(.01,.016,.034); q=mix(q,c*vec3(1.1,.8,.45),lamp*.8); }
  else if(g==5) q=pow(c,vec3(1.1,1.25,1.5))*vec3(1.22,.76,.5)+vec3(.04,.006,0.)*(.5+.5*sin(t*7.)*ns(vec2(t*3.,1.)));
  else if(g==6) q=mix(c,vec3(l),.4)*vec3(.82,.98,1.18);
  else if(g==7) q=mix(vec3(l),c,.35)*vec3(1.05,.3,.32);
  else if(g==8) q=mix(vec3(l),c,.45)*vec3(.62,.98,.72);
  else if(g==9) q=pow(c,vec3(.82))*vec3(1.03,.98,1.08)+vec3(.05,.035,.07);
  else q=vec3(pow(l,1.15))*vec3(1.,.99,.96);
  return mix(c,q,k); }
`;
const SMALL = BASE + `uniform sampler2D S; uniform vec2 d; void main(){ vec3 c=vec3(0.); for(int y=0;y<4;y++) for(int x=0;x<4;x++) c+=texture(S,v+(vec2(x,y)-1.5)*d*.25).rgb; o=vec4(c/16.,1.); }`;
const LIT = BASE + `uniform sampler2D S; uniform int g0,g1; uniform float i0,i1; void main(){ vec3 c=grade(grade(texture(S,v).rgb,g0,i0),g1,i1); o=vec4(c*smoothstep(.5,.98,lum(c)),1.); }`;
const BLUR = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D S; uniform vec2 d; void main(){ vec3 c=texture(S,v).rgb*.1964; c+=(texture(S,v+d*1.411).rgb+texture(S,v-d*1.411).rgb)*.2969; c+=(texture(S,v+d*3.294).rgb+texture(S,v-d*3.294).rgb)*.0945; c+=(texture(S,v+d*5.176).rgb+texture(S,v-d*5.176).rgb)*.0104; o=vec4(c,1.); }`;
const RAY = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D S; uniform vec2 sun; uniform float k; void main(){ vec3 c=vec3(0.); float w=0.; vec2 e=(sun-v)*k; for(int i=0;i<8;i++){ float a=1.-float(i)*.085; c+=texture(S,clamp(v+e*float(i),.002,.998)).rgb*a; w+=a; } o=vec4(c/w,1.); }`;
const MIX = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D H1,H2,Y; uniform vec2 k; uniform float t; uniform vec2 sun; float n1(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(fract(sin(i*91.7)*437.5),fract(sin((i+1.)*91.7)*437.5),f); }
void main(){ vec3 h=texture(H1,v).rgb*.55+texture(H2,v).rgb*.75; vec2 z=v-sun; float a=atan(z.y,z.x+1e-4); float m=.55+.45*n1(a*7.+t*.05)*1.4*n1(a*3.-t*.03+9.); o=vec4(h*k.y+texture(Y,v).rgb*k.x*m*(1.-smoothstep(0.,1.15,length(z))*.75),1.); }`;
const MAIN = BASE + `uniform sampler2D T,G,S; uniform vec2 sun; uniform vec4 l0; uniform vec3 fogc; uniform float hz,i0,i1,grain,flash; uniform int g0,g1,q;
vec3 gr(vec3 c){ return grade(grade(c,g0,i0),g1,i1); }
void main(){ vec4 s=texture(T,v); vec3 c=s.a>0.?s.rgb/s.a:vec3(0.); float fl=smoothstep(hz+.02,1.,v.y);
  if(l0.w>.001&&fl>0.){ vec2 rip=vec2(ns(vec2(v.x*26.,v.y*90.-t*.8)),ns(vec2(v.x*21.+7.,v.y*70.+t*.6)))-.5; vec2 m=vec2(v.x+rip.x*.03*l0.w,2.*hz-v.y+rip.y*.05); vec3 r=texture(S,clamp(m,.002,.998)).rgb; c=mix(c*(1.-.22*l0.w*fl),r,fl*l0.w*(.35+.45*ns(v*vec2(9.,26.)))*.75); }
  c=gr(c); if(q>0) c+=texture(G,v).rgb*(1.-c*.55);
  if(l0.z>.001){ float f=q>1?fbm(vec2(v.x*2.6+t*.022,v.y*4.+t*.006)+fbm(v*3.+t*.015)):(ns(vec2(v.x*2.6+t*.03,v.y*4.))+ns(vec2(v.x*5.7-t*.02,v.y*7.))*.5)*.62; float z=exp(-abs(v.y-hz)*3.2)*.75+fl*.7; c=mix(c,gr(fogc)*1.15+.06,clamp(f*1.7*z*l0.z,0.,.94)); }
  c+=flash*(c*1.5+vec3(.1,.12,.18)); c=c/(1.+max(c-.82,0.)*.75); if(grain>0.) c+=(h1(gl_FragCoord.xy+fract(t*3.7)*91.)-.5)*grain; o=vec4(clamp(c,0.,1.)*s.a,s.a); }`;
const LIGHTS = ['', 'dawn', 'gold', 'dusk', 'night', 'fire', 'cold', 'blood', 'eerie', 'dream', 'noir'];

/* ce que l'image apprend : d'où vient la lumière, sa couleur moyenne, une couleur vive pour le titre */
function learn(px, w, h) {
  const L = new Float32Array(w * h), out = { sun: [.5, .2], avg: [.4, .4, .45], tone: '#e8cf9a' }; let r = 0, g = 0, b = 0, best = -1; const H = Array.from({ length: 24 }, () => [0, 0, 0]);
  for (let i = 0; i < w * h; i++) { const R = px[i * 4] / 255, V = px[i * 4 + 1] / 255, B = px[i * 4 + 2] / 255; r += R; g += V; b += B; L[i] = .2126 * R + .7152 * V + .0722 * B; const M = Math.max(R, V, B), m = Math.min(R, V, B), c = M - m, l = (M + m) / 2; if (c > .08) { const s = c / (1 - Math.abs(2 * l - 1) + .001), hu = (M === R ? ((V - B) / c + 6) % 6 : M === V ? (B - R) / c + 2 : (R - V) / c + 4) / 6, k = s * (1 - Math.abs(l - .55) * 1.6); if (k > 0) { const z = H[Math.min(23, hu * 24 | 0)]; z[0] += k; z[1] += hu * k; z[2] += s * k; } } }
  out.avg = [r, g, b].map(x => x / (w * h));
  for (let y = 1; y < h * .62; y++) for (let x = 2; x < w - 2; x++) { let s = 0; for (let j = -1; j < 2; j++) for (let i = -2; i < 3; i++) s += L[(y + j) * w + x + i]; s = s / 15 - Math.abs(x / w - .5) * .12; if (s > best) { best = s; out.sun = [x / w, y / h]; } }
  const z = H.reduce((a, q) => q[0] > a[0] ? q : a); if (z[0] > 8) out.tone = `hsl(${Math.round(z[1] / z[0] * 360)} ${Math.round(Math.min(.62, Math.max(.32, z[2] / z[0])) * 100)}% 76%)`; return out;
}

export class Decor {
  /** rect : { x, y, width, height } où poser l'image ; q : 2 complète, 1 moyenne, 0 légère */
  constructor(renderer, texture, rect, q = 2) {
    this.r = renderer; this.tex = texture; this.q = q; this.n = 0; const W = 480, H = Math.max(96, Math.min(960, Math.round(W * rect.height / rect.width)));
    const rt = (w, h) => { const x = PIXI.RenderTexture.create({ width: Math.round(w), height: Math.round(h), resolution: 1 }); x.baseTexture.wrapMode = PIXI.WRAP_MODES.CLAMP; return x; };
    this.b = { sm: rt(W, H), lit: rt(W, H), a: rt(W, H), h1: rt(W, H), h2: rt(W / 2, H / 2), c: rt(W / 2, H / 2), y: rt(W, H), g: rt(W, H) }; this.black = PIXI.Texture.EMPTY;
    const quad = () => new PIXI.Geometry().addAttribute('aVertexPosition', [0, 0, 1, 0, 1, 1, 0, 1], 2).addAttribute('aTextureCoord', [0, 0, 1, 0, 1, 1, 0, 1], 2).addIndex([0, 1, 2, 0, 2, 3]);
    const pass = (fs, u) => { const m = new PIXI.Mesh(quad(), PIXI.Shader.from(VS, fs, u)); m.state.blend = false; return m; }; const two = () => new Float32Array(2);
    this.p = { small: pass(SMALL, { S: texture, d: two(), t: 0 }), lit: pass(LIT, { S: this.b.sm, g0: 0, g1: 0, i0: 0, i1: 0, t: 0 }), blur: pass(BLUR, { S: this.b.lit, d: two() }), ray: pass(RAY, { S: this.b.lit, sun: two(), k: 0 }), mix: pass(MIX, { H1: this.b.h1, H2: this.b.h2, Y: this.b.y, k: two(), t: 0, sun: two() }) };
    this.u = { T: texture, G: this.b.g, S: this.b.sm, sun: two(), l0: new Float32Array(4), fogc: new Float32Array(3), hz: .58, i0: 0, i1: 0, grain: 0, flash: 0, g0: 0, g1: 0, q, t: 0 };
    const m = this.mesh = new PIXI.Mesh(quad(), PIXI.Shader.from(VS, MAIN, this.u)); m.name = 'sbfxDecor'; m.position.set(rect.x, rect.y); m.scale.set(rect.width, rect.height); m.eventMode = 'none'; m.elevation = 0; m.sortLayer = 0; m.sort = .5; m.zIndex = 0;
    this.look = { rays: 0, bloom: 0, fog: 0, wet: 0, grain: 0 }; this.to = { ...this.look }; this.i = [0, 0]; this.want = 0; this.small(); const tiny = rt(48, 27); this.go('small', tiny, { d: [1 / 48, 1 / 27], S: this.b.sm }); try { this.info = learn(this.r.extract.pixels(tiny), 48, 27); } catch (e) { this.info = { sun: [.5, .2], avg: [.4, .4, .45], tone: '#e8cf9a' }; } tiny.destroy(true); this.u.sun.set(this.info.sun); this.u.fogc.set(this.info.avg);
  }
  go(n, to, set = {}) { const m = this.p[n], u = m.shader.uniforms; for (const [k, v] of Object.entries(set)) if (Array.isArray(v)) u[k].set(v); else u[k] = v; m.scale.set(to.width, to.height); this.r.render(m, { renderTexture: to, clear: true }); }
  small() { this.go('small', this.b.sm, { S: this.tex, d: [1 / this.b.sm.width, 1 / this.b.sm.height] }); }
  /** nouvelle ambiance ({ light, look } ou null) ; elle arrive en douceur, sauf si « now » */
  set(m, now = false) {
    const g = Math.max(0, LIGHTS.indexOf(m?.light || '')), k = m?.look || {}; this.to = { rays: (k.rays || 0) / 100, bloom: (k.bloom || 0) / 100, fog: (k.fog || 0) / 100, wet: (k.wet || 0) / 100, grain: (k.grain || 0) / 100 * .05 }; const li = g ? (k.light ?? 100) / 100 : 0;
    if (g !== this.u.g1) { this.u.g0 = this.u.g1; this.i[0] = this.i[1]; this.u.g1 = g; this.i[1] = 0; } this.want = li; if (now) { this.look = { ...this.to }; this.i = [0, li]; } this.n = 0;
  }
  /** plus rien à montrer : on peut enlever le calque */
  get idle() { return !this.want && this.i[0] < .01 && this.i[1] < .01 && Object.values(this.to).every(x => !x) && Object.values(this.look).every(x => x < .01); }
  tick(dt, t, flash = 0) {
    const k = 1 - Math.exp(-dt * 2.4), L = this.look, u = this.u; for (const n of Object.keys(L)) L[n] += (this.to[n] - L[n]) * k; this.i[0] += (0 - this.i[0]) * k; this.i[1] += (this.want - this.i[1]) * k;
    u.i0 = this.i[0]; u.i1 = this.i[1]; u.l0.set([L.rays, L.bloom, L.fog, L.wet]); u.grain = L.grain; u.flash = flash; u.t = t % 3600; u.q = this.q;
    if (this.q > 0 && this.n++ % (this.q > 1 ? 4 : 8) === 0) this.glow(u.t);
  }
  glow(t) {
    const b = this.b, L = this.look, u = this.u, vid = !!this.tex.baseTexture.resource?.source?.play; if (vid) this.small(); if (L.rays < .003 && L.bloom < .003) { if (!this.dark) { this.go('mix', b.g, { k: [0, 0], t, H1: b.h1, H2: b.h2, Y: b.y, sun: [...u.sun] }); this.dark = true; } return; } this.dark = false;
    const blur = (s, tmp, d, r) => { this.go('blur', tmp, { S: s, d: [r / tmp.width, 0] }); this.go('blur', d, { S: tmp, d: [0, r / d.height] }); }; this.go('lit', b.lit, { g0: u.g0, g1: u.g1, i0: u.i0, i1: u.i1, t }); blur(b.lit, b.a, b.h1, 1.4); blur(b.h1, b.c, b.h2, 2.6); this.go('blur', b.c, { S: b.h2, d: [3.4 / b.c.width, 0] }); this.go('blur', b.h2, { S: b.c, d: [0, 3.4 / b.h2.height] });
    let ray = b.h2; const on = L.rays > .003; if (on) { let s = b.lit, d = b.y; for (const k of this.q > 1 ? [.0135, .034, .085] : [.034, .085]) { this.go('ray', d, { S: s, sun: [...u.sun], k }); [s, d] = [d, d === b.y ? b.a : b.y]; } ray = s; }
    this.go('mix', b.g, { H1: b.h1, H2: b.h2, Y: ray, k: [on ? L.rays * 1.5 : 0, L.bloom * .85], t, sun: [...u.sun] });
  }
  destroy() { for (const m of [...Object.values(this.p), this.mesh]) try { m.parent?.removeChild(m); m.destroy({ children: true }); } catch (e) { /* déjà détruit avec la scène */ } for (const t of Object.values(this.b)) try { t.destroy(true); } catch (e) { /* idem */ } }
}
