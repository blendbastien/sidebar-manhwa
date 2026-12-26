/* Interface — 1.39 : le passage d'une scène à l'autre. Une photo de l'ancienne scène reste posée sur la toile pendant que Foundry
 * charge la nouvelle, puis se défait et la découvre. Chaque joueur la voit sur son propre écran, à son rythme de chargement. */
const VS = `#version 300 es
in vec2 p; out vec2 v; void main(){ v=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
const FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D O; uniform float p,h,t,asp; uniform int m; uniform vec3 tint;
float h1(vec2 q){ q=fract(q*vec2(123.34,456.21)); q+=dot(q,q+45.32); return fract(q.x*q.y); } vec2 h2(vec2 q){ float n=h1(q); return vec2(n,h1(q+n*17.3+3.1)); }
float ns(vec2 q){ vec2 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 q){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*ns(q); q=q*2.03+vec2(17.1,9.2); a*=.5; } return s; }
vec3 old(vec2 u){ return texture(O,clamp(u,.001,.999)).rgb; }
vec3 vor(vec2 q){ vec2 i=floor(q),id=vec2(0.); float a=9.,b=9.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=i+vec2(x,y); float d=length(q-g-h2(g)); if(d<a){ b=a; a=d; id=g; } else if(d<b) b=d; } return vec3(id,b-a); }
void main(){ vec2 q=vec2((v.x-.5)*asp,v.y-.5); float d=length(q), md=length(vec2(asp,1.))*.5; vec3 c=old(v)*(1.-.12*h); float a=1.; vec3 r=c; float e=p*p*(3.-2.*p);
  if(m==1){ a=1.-e; r=c*a; }
  else if(m==2){ float n=fbm(q*2.4+vec2(t*.06,0.)),n2=fbm(q*3.6-vec2(t*.09,t*.03)),th=p*1.5-.2; a=smoothstep(th-.24,th+.1,n*1.15); float f=max(sin(p*3.14159),h*.3*(1.-p))*(.45+.75*n2); f=clamp(f,0.,.96); r=mix(c*a,vec3(.8,.84,.89)*(.85+.3*n),f); a=a+(1.-a)*f; }
  else if(m==3){ float L=p<.5?clamp(p/.5*2.3-d/md*1.25,0.,1.):1.-clamp((p-.5)/.5*2.5-(1.-d/md)*.95,0.,1.); a=p<.5?1.:0.; L=L*L*(3.-2.*L); vec3 w=mix(tint,vec3(1.,.985,.94),.72); r=mix(c*(1.+p*.9)*a,w,L); a=max(a,L); }
  else if(m==4){ float f=9.; for(int i=0;i<8;i++){ vec2 s=(h2(vec2(float(i)*3.7,1.9))-.5)*vec2(asp,1.)*1.05; f=min(f,length(q-s)*1.15+h1(vec2(float(i),8.))*.45); } f+=(fbm(q*4.5+3.)-.5)*.42+(fbm(q*15.)-.5)*.07; float R=p*2.15-.12, ink=smoothstep(R+.012,R-.02,f), op=smoothstep(R-.5,R-.56,f), wet=smoothstep(R+.1,R,f)*(1.-ink); r=mix(c*(1.-wet*.45),vec3(.018,.02,.032)+.03*fbm(q*9.),ink); a=1.-op; r*=a; }
  else if(m==5){ vec2 g=vec2(asp,1.)*7.; vec2 u=v*g; vec3 z=vor(u); vec2 cen=(z.xy+h2(z.xy))/g; float dl=h1(z.xy+5.)*.35+length((cen-.5)*vec2(asp,1.))*.35, k=clamp((p-.12-dl)/.42,0.,1.); float sc=1.-k*k; vec2 l=(v-cen)/max(sc,.02); float an=k*(h1(z.xy+9.)-.5)*3.; l=vec2(l.x*asp,l.y); l=mat2(cos(an),-sin(an),sin(an),cos(an))*l; l.x/=asp; vec2 w=cen+l; vec3 zz=vor(w*g); float in_=all(lessThan(abs(zz.xy-z.xy),vec2(.5)))?1.:0.; float cr=smoothstep(.05,.0,zz.z)*clamp(h*.7+p*6.,0.,1.)*(1.-smoothstep(0.,.18,k)); vec3 s=old(w+(h2(z.xy)-.5)*.012*clamp(p*8.,0.,1.))*(1.-.1*h); s+=cr*vec3(.75,.9,1.)*.8+k*.35*vec3(.8,.95,1.)*pow(h1(z.xy+2.),2.); a=in_*(1.-k*k*k); if(k>=1.) a=0.; r=s*a; }
  else if(m==6){ float w=(ns(q/max(d,.001)*2.6+vec2(9.,9.+t*.9))-.5)*.09, R=e*(md+.25)-.06, x=d+w-R; float sw=exp(-max(x,0.)*5.)*1.1*sin(clamp(p*1.15,0.,1.)*3.14159); vec2 u=mat2(cos(sw),-sin(sw),sin(sw),cos(sw))*q; a=smoothstep(-.004,.008,x); float g=exp(-abs(x)*26.)+exp(-abs(x)*7.)*.45; g*=smoothstep(0.,.06,p)*(1.-smoothstep(.9,1.,p)); r=old(vec2(u.x/asp+.5,u.y+.5))*(1.-.35*sw)*a+mix(tint,vec3(1.),exp(-abs(x)*40.))*g; a=clamp(a+g*.55,0.,1.); }
  else if(m==7){ if(p<=0.){ r=old(v)*(1.-smoothstep(0.,1.,h)); } else { r=vec3(0.); a=1.-smoothstep(0.,1.,p*1.25-(1.-d/md)*.25); } }
  else if(m==8){ float k=p<.5?4.*p*p*p:1.-pow(-2.*p+2.,3.)/2., x=v.x+k*1.06, sp=sin(p*3.14159)*.035; vec3 s=vec3(0.); for(int i=0;i<6;i++) s+=old(vec2(min(x,1.)+sp*(float(i)-2.5)/6.,v.y)); s/=6.; float over=x-1.; a=over>0.?.55*exp(-over*16.)*step(p,.995):1.; r=over>0.?vec3(0.):s*(1.-.12*h)*(1.-.25*k); }
  if(p>=1.) { a=0.; r=vec3(0.); } o=vec4(r,a); }`;
export class Wipe {
  constructor(canvas) {
    this.c = canvas; const g = this.g = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!g) throw new Error('pas de WebGL2');
    const sh = (k, s) => { const x = g.createShader(k); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x) || 'programme refusé'); return x; };
    const P = this.P = g.createProgram(); g.attachShader(P, sh(g.VERTEX_SHADER, VS)); g.attachShader(P, sh(g.FRAGMENT_SHADER, FS)); g.bindAttribLocation(P, 0, 'p'); g.linkProgram(P); if (!g.getProgramParameter(P, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(P) || 'programme refusé'); g.useProgram(P);
    this.u = Object.fromEntries(['O', 'p', 'h', 't', 'asp', 'm', 'tint'].map(n => [n, g.getUniformLocation(P, n)])); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    g.bindTexture(g.TEXTURE_2D, g.createTexture()); for (const [k, x] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, x); g.uniform1i(this.u.O, 0); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
  }
  /** photo de départ ; reste affichée jusqu'à open() */
  start(src, mode, tint = [.85, .72, .45]) { const g = this.g; if (g.isContextLost()) return false; this.c.width = src.width; this.c.height = src.height; g.viewport(0, 0, src.width, src.height); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src); g.uniform1i(this.u.m, mode); g.uniform1f(this.u.asp, src.width / src.height); g.uniform3fv(this.u.tint, tint); this.t0 = performance.now(); this.p = 0; this.opening = false; this.live = true; this.draw(0); this.loop(); return true; }
  open(dur, wait = 0) { return new Promise(r => { this.dur = dur; this.wait = wait; this.opening = true; this.end = r; }); }
  loop() { cancelAnimationFrame(this.raf); let last = performance.now(); const f = now => { if (!this.live) return; this.raf = requestAnimationFrame(f); const dt = Math.min(.05, (now - last) / 1000); last = now; const el = (now - this.t0) / 1000; if (this.opening && el >= this.wait) this.p = Math.min(1, this.p + dt / this.dur); this.draw(el); if (this.p >= 1) this.stop(); }; this.raf = requestAnimationFrame(f); }
  draw(el) { const g = this.g; g.uniform1f(this.u.p, this.p); g.uniform1f(this.u.h, Math.min(1, el / .6)); g.uniform1f(this.u.t, el); g.drawArrays(g.TRIANGLES, 0, 3); }
  stop() { this.live = false; cancelAnimationFrame(this.raf); const g = this.g; g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, null); this.end?.(); this.end = null; }
}
