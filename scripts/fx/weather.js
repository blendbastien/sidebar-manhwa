/* Interface — 1.39 : la météo, en particules dessinées sur une toile posée entre la scène et l'interface.
 * z : 0 loin … 1 près ; quelques-unes, plus grosses et plus pâles, passent tout devant (z > 1). */
const R = (a, b) => a + Math.random() * (b - a), TAU = 6.2832; const blobs = new Map();
/** pastille floue dessinée une fois puis recopiée : bien plus rapide qu'un flou à chaque image */
function blob(col, hard = .25) { const k = col + hard; if (!blobs.has(k)) { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, col); g.addColorStop(hard, col); g.addColorStop(1, `${col}00`); x.fillStyle = g; x.fillRect(0, 0, 64, 64); blobs.set(k, c); } return blobs.get(k); }
const dot = (c, col, x, y, r, a, hard) => { c.globalAlpha = a; c.drawImage(blob(col, hard), x - r, y - r, r * 2, r * 2); };
const wind = t => Math.sin(t * .23) * .6 + Math.sin(t * .57 + 1) * .4;
/* z : 0 loin … 1 près ; sur la toile de devant, z dépasse 1 */
const flake = (C, spin) => ({ n: 60, near: 7, make: (w, h) => ({ x: R(0, w), y: R(-h, h), s: R(0, 7), q: R(.6, 2), c: C[Math.random() * C.length | 0] }), step: (p, t, w, h, T) => { p.s += t * p.q; p.y += (24 + 60 * p.z) * t; p.x += (wind(T) * 46 + 22 + Math.sin(p.s) * 34) * t * (.5 + p.z); if (p.y > h + 20 || p.x > w + 30 || p.x < -60) { p.y = -14; p.x = R(-w * .15, w); } }, draw: (c, p) => { const r = 3 + p.z * 5.5; c.globalAlpha = Math.min(1, .45 + p.z * .5); c.fillStyle = p.c; c.save(); c.translate(p.x, p.y); c.rotate(p.s * spin); c.scale(1, .25 + .7 * Math.abs(Math.cos(p.s * 1.3))); c.beginPath(); c.moveTo(-r, 0); c.quadraticCurveTo(0, -r * .95, r, 0); c.quadraticCurveTo(0, r * .95, -r, 0); c.fill(); c.restore(); } });
const K = {
  rain: { n: 340, near: 26, make: (w, h) => ({ x: R(-80, w), y: R(-h, h) }), step: (p, t, w, h, T) => { p.y += (760 + 900 * p.z) * t; p.x += (90 + wind(T) * 90) * (.5 + p.z) * t; if (p.y > h) { p.y = R(-90, -10); p.x = R(-120, w); } }, draw: (c, p, T) => { const l = 9 + p.z * 34, k = (.1 + wind(T) * .1); c.globalAlpha = p.z > 1 ? .2 : .1 + p.z * .22; c.strokeStyle = "#d3e4f0"; c.lineWidth = p.z > 1 ? 1.7 : .6 + p.z * .8; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - l * k, p.y - l); c.stroke(); } },
  snow: { n: 260, near: 16, make: (w, h) => ({ x: R(0, w), y: R(-h, h), s: R(0, 7) }), step: (p, t, w, h, T) => { p.s += t; p.y += (16 + 58 * p.z) * t; p.x += (Math.sin(p.s) * 16 + wind(T) * 40 * p.z) * t; if (p.y > h + 20) { p.y = -20; p.x = R(-40, w + 40); } }, draw: (c, p) => dot(c, "#ffffff", p.x, p.y, 1.2 + p.z * 3.4, Math.min(.95, .35 + p.z * .5), p.z > 1 ? .05 : .3) },
  mist: { n: 12, near: 4, make: (w, h) => ({ x: R(-w * .3, w), y: R(h * .5, h * 1.05), r: R(h * .35, h * .7) }), step: (p, t, w) => { p.x += (10 + 22 * p.z) * t; if (p.x - p.r * 1.6 > w) p.x = -p.r * 1.6; }, draw: (c, p) => { c.globalAlpha = .1 + p.z * .05; c.drawImage(blob("#e3e8ec", .02), p.x - p.r * 1.6, p.y - p.r * .5, p.r * 3.2, p.r); } },
  embers: { n: 120, near: 9, add: 1, make: (w, h) => ({ x: R(0, w), y: R(0, h), s: R(0, 7), l: R(0, 1) }), step: (p, t, w, h, T) => { p.s += t * 2.2; p.l += t * .2; p.y -= (28 + 90 * p.z) * t; p.x += (Math.sin(p.s) * 26 + wind(T) * 40) * t; if (p.l > 1 || p.y < -9) { p.l = 0; p.y = h + R(0, 40); p.x = R(0, w); } }, draw: (c, p, T) => { const a = Math.sin(Math.min(1, p.l) * 3.14) * (.65 + .35 * Math.sin(T * 9 + p.s)), r = .9 + p.z * 1.9; dot(c, "#ff7a2f", p.x, p.y, r * 4.2, a * .4, .02); dot(c, "#ffd08a", p.x, p.y, r, a, .4); } },
  ash: { n: 130, near: 10, make: (w, h) => ({ x: R(0, w), y: R(-h, h), s: R(0, 7) }), step: (p, t, w, h, T) => { p.s += t * .8; p.y += (10 + 30 * p.z) * t; p.x += (Math.sin(p.s) * 14 + wind(T) * 30) * t; if (p.y > h + 9) { p.y = -9; p.x = R(-20, w + 20); } }, draw: (c, p) => dot(c, p.s % 1 > .5 ? "#cfc8c0" : "#7f7a76", p.x, p.y, 1 + p.z * 2.3, .28 + p.z * .35, .4) },
  dust: { n: 110, near: 12, add: 1, make: (w, h) => ({ x: R(0, w), y: R(0, h), vx: R(-9, 9), vy: R(-9, 4), s: R(0, 7) }), step: (p, t, w, h, T) => { p.s += t * .7; p.x = (p.x + (p.vx + wind(T) * 6) * t + w) % w; p.y = (p.y + p.vy * t + h) % h; }, draw: (c, p) => dot(c, "#ffe7b0", p.x, p.y, 1 + p.z * 2.4, (.14 + .4 * (1 + Math.sin(p.s)) / 2) * (p.z > 1 ? .5 : 1), .15) },
  fireflies: { n: 42, near: 5, add: 1, make: (w, h) => ({ x: R(0, w), y: R(h * .35, h), s: R(0, 50), a: R(0, TAU) }), step: (p, t, w, h) => { p.s += t; p.a += R(-2.4, 2.4) * t; p.x = (p.x + Math.cos(p.a) * 24 * t + w) % w; p.y += Math.sin(p.a) * 18 * t; if (p.y < h * .25 || p.y > h) p.a = -p.a; }, draw: (c, p) => { const a = Math.max(0, Math.sin(p.s * 1.15)) ** 2, r = 1.2 + p.z * 1.6; dot(c, "#c9e85e", p.x, p.y, r * 8, a * .35, .01); dot(c, "#f6ffc4", p.x, p.y, r, a, .4); } },
  petals: flake(["#f6c3cf", "#f0a9ba", "#fbdde2", "#c9b4e8"], .8), leaves: flake(["#d98a35", "#b9592a", "#e0b04a", "#8f4a26"], 1.2)
}; K.storm = { ...K.rain, n: 460, near: 40 };

export class Weather {
  constructor(canvas) { this.c = canvas; this.x = canvas.getContext('2d'); this.P = null; this.kind = ''; this.amount = 0; }
  set(kind, amount) { if (kind === this.kind && Math.abs(amount - this.amount) < .01) return; this.kind = kind; this.amount = amount; this.P = null; this.x.clearRect(0, 0, this.c.width, this.c.height); }
  size(w, h) { if (this.c.width === w && this.c.height === h) return; this.c.width = w; this.c.height = h; this.P = null; }
  get on() { return !!K[this.kind] && this.amount > 0; }
  draw(dt, T) {
    const k = K[this.kind], x = this.x, w = this.c.width, h = this.c.height; if (!k || !this.amount || !w) return;
    if (!this.P) { const q = this.amount * Math.min(1.3, w * h / 1.1e6), mk = (n, a, b) => Array.from({ length: Math.round(n) }, () => ({ ...k.make(w, h), z: R(a, b) })); this.P = [...mk(Math.max(4, k.n * q), 0, 1), ...mk(this.amount > .6 ? k.near * q : 0, 1.7, 3.2)]; }
    x.clearRect(0, 0, w, h); x.globalCompositeOperation = k.add ? 'lighter' : 'source-over'; for (const p of this.P) { k.step(p, dt, w, h, T); k.draw(x, p, T); } x.globalAlpha = 1;
  }
}
