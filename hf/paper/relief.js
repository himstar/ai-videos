// Turns a drawing into a rounded, sculpted model: every shape in it is inflated, laid over the ones before it, and given its own surface.
import * as THREE from 'three';
import { DETAIL, cv, tex, paint } from './sheet.js';
import { mat, KIND } from './mats.js';

const INF = 1e12;
function edt(f, w, h) {   // squared distance to the nearest empty pixel (Felzenszwalb & Huttenlocher)
  const n = Math.max(w, h), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float64Array(n);
  const line = (at, step, len) => { for (let i = 0; i < len; i++) g[i] = f[at + i * step]; let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < len; q++) { let s = ((g[q] + q * q) - (g[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); while (s <= z[k]) { k--; s = ((g[q] + q * q) - (g[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); } k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; f[at + q * step] = (q - v[k]) * (q - v[k]) + g[v[k]]; } };
  for (let x = 0; x < w; x++) line(x, w, h); for (let y = 0; y < h; y++) line(y * w, 1, w); return f;
}
const solidColour = c => typeof c === 'string' && !/rgba\([^)]*,\s*0?\.\d+\)/.test(c);

// The pen: draws in colour on one canvas while building the height and the surface of each point beside it
class Pen {
  constructor(w, h, ppm, k, kindOf, deep) {
    this.c = cv(w * ppm, h * ppm); this.x = this.c.getContext('2d'); this.m = cv(this.c.width * k, this.c.height * k); this.y = this.m.getContext('2d', { willReadFrequently: true });
    this.W = this.m.width; this.H = this.m.height; this.q = ppm * k; this.z = new Float32Array(this.W * this.H); this.on = new Uint8Array(this.W * this.H); this.kinds = new Uint8Array(this.W * this.H); this.tone = new Uint16Array(this.W * this.H); this.tones = [];
    this.x.setTransform(ppm, 0, 0, -ppm, this.c.width / 2, this.c.height / 2); this.y.setTransform(this.q, 0, 0, -this.q, this.W / 2, this.H / 2); this.kindOf = kindOf; this.deep = deep; this.lines = true; this.one = null; this.parts = 0; this.fillStyle = this.strokeStyle = '#000';
  }
  set lineWidth(v) { this.x.lineWidth = this.y.lineWidth = v; } get lineWidth() { return this.x.lineWidth; }
  set lineCap(v) { this.x.lineCap = this.y.lineCap = v; } set lineJoin(v) { this.x.lineJoin = this.y.lineJoin = v; }
  each(f, a) { this.x[f](...a); this.y[f](...a); }
  beginPath() { this.lines = true; this.one = null; this.parts = 0; this.each('beginPath', []); }
  fill() { this.x.fillStyle = this.fillStyle; this.x.fill(); this.layer(this.fillStyle, y => y.fill()); }
  stroke() { this.x.strokeStyle = this.strokeStyle; this.x.stroke(); this.layer(this.strokeStyle, y => y.stroke(), true); }
  fillRect(...a) { this.x.fillStyle = this.fillStyle; this.x.fillRect(...a); this.lines = true; this.one = null; this.layer(this.fillStyle, y => y.fillRect(...a)); }
  strokeRect(...a) { this.x.strokeStyle = this.strokeStyle; this.x.strokeRect(...a); this.layer(this.strokeStyle, y => y.strokeRect(...a), true); }
  layer(col, draw, stroke) {
    if (!solidColour(col)) return; const { y, W, H, q } = this; y.save(); y.setTransform(1, 0, 0, 1, 0, 0); y.clearRect(0, 0, W, H); y.restore(); y.fillStyle = y.strokeStyle = '#000'; draw(y);
    const a = y.getImageData(0, 0, W, H).data; let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let j = 0, p = 3; j < H; j++) for (let i = 0; i < W; i++, p += 4) if (a[p] > 110) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
    if (x1 < x0) return; x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(W - 1, x1 + 1); y1 = Math.min(H - 1, y1 + 1); const w = x1 - x0 + 1, h = y1 - y0 + 1, f = new Float64Array(w * h); let R = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) f[j * w + i] = a[((j + y0) * W + i + x0) * 4 + 3] > 110 ? INF : 0;
    const e = !stroke && this.one && this.parts === 1 ? this.one : null; if (!e) { let any = false; for (const v of f) if (!v) { any = true; break; } if (!any) f[0] = 0; edt(f, w, h); for (const v of f) if (v > R) R = v; R = Math.sqrt(R); } else R = Math.min(e.a, e.b);
    let t = this.tones.indexOf(col); if (t < 0) { this.tones.push(col); t = this.tones.length - 1; } t++; const board = this.lines && !stroke, r = board ? Math.min(R, Math.max(1.5, R * .28)) : R, top = board ? .55 : this.deep, kind = KIND[this.kindOf(col)], lip = Math.min(R * .28, .0016 * q), raw = new Float32Array(w * h);
    if (!e) { for (let s = 0; s < raw.length; s++) if (f[s]) { const u = Math.min(1, Math.sqrt(f[s]) / r); raw[s] = Math.sqrt(1 - (1 - u) * (1 - u)) * (board ? r + R * .25 : R) * top; }
      if (!board && !stroke && R > 5) { const b = Math.round(R * .3), on = Float32Array.from(f, v => +!!v), s1 = blur(blur(raw, w, h, b), w, h, b), s2 = blur(blur(on, w, h, b), w, h, b); for (let s = 0; s < raw.length; s++) if (f[s]) { const k = Math.min(1, Math.sqrt(f[s]) / (R * .55)); raw[s] += (s1[s] / Math.max(s2[s], .05) - raw[s]) * k * k * (3 - 2 * k); } } }   // no hard ridge along the middle
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const n = (j + y0) * W + i + x0; if (a[n * 4 + 3] <= 110) continue; let p, edge;
      if (e) { const dx = i + x0 + .5 - e.x, dy = j + y0 + .5 - e.y, u = (dx * e.c + dy * e.s) / e.a, v = (-dx * e.s + dy * e.c) / e.b, d = Math.max(0, 1 - u * u - v * v); p = R * Math.sqrt(d) * top; edge = Math.min(1, d * 3); }
      else { const d = Math.sqrt(f[j * w + i]); p = raw[j * w + i]; edge = Math.min(1, d / (R * .4 + 1)); }
      const was = this.on[n] ? this.z[n] : 0; this.z[n] = this.on[n] && this.tone[n] !== t ? Math.max(was + lip * Math.sqrt(edge), p) : Math.max(was, p); this.on[n] = 1; this.kinds[n] = kind; this.tone[n] = t; }
  }
}
for (const f of ['moveTo', 'closePath', 'save', 'restore', 'translate', 'scale', 'rotate', 'clip']) Pen.prototype[f] = function (...a) { this.each(f, a); };
Pen.prototype.lineTo = function (...a) { this.parts++; this.each('lineTo', a); };
for (const f of ['quadraticCurveTo', 'bezierCurveTo', 'roundRect']) Pen.prototype[f] = function (...a) { this.parts++; this.lines = false; this.each(f, a); };
Pen.prototype.arc = function (x, y, r, a, b, c) { this.ellipse(x, y, r, r, 0, a, b, c); };
Pen.prototype.ellipse = function (x, y, rx, ry, rot, a, b, c = false) { this.parts++; this.lines = false; if (Math.abs(b - a) > 6.28) { const m = this.y.getTransform(), sx = Math.hypot(m.a, m.b), k = Math.sign(m.a * m.d) || 1; this.one = { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f, a: Math.abs(rx) * sx, b: Math.abs(ry) * Math.hypot(m.c, m.d), c: Math.cos(k * rot), s: Math.sin(k * rot) }; } this.each('ellipse', [x, y, rx, ry, rot, a, b, c]); };

function blur(a, w, h, r) { const t = new Float32Array(a.length), o = new Float32Array(a.length), n = 2 * r + 1; for (let y = 0; y < h; y++) { let s = 0; for (let i = -r; i <= r; i++) s += a[y * w + Math.min(w - 1, Math.max(0, i))]; for (let x = 0; x < w; x++) { t[y * w + x] = s / n; s += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)]; } } for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += t[Math.min(h - 1, Math.max(0, i)) * w + x]; for (let y = 0; y < h; y++) { o[y * w + x] = s / n; s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } } return o; }

const kept = new Map();   // the same piece is sculpted once and reused
function sculpt(o) {
  const ppm = o.ppm * DETAIL.k, k = Math.min(1, 260 / (Math.max(o.w, o.h) * ppm)), p = new Pen(o.w, o.h, ppm, k, o.kindOf, o.deep ?? .85); o.draw(p);
  const { W, H, q, on } = p, z = blur(p.z, W, H, 1), n = new Uint8Array(W * H * 4), kinds = new Uint8Array(W * H), rad = Math.max(2, Math.round(Math.max(W, H) * .03)), soft = blur(z, W, H, rad), at = (i, j) => z[Math.min(H - 1, Math.max(0, j)) * W + Math.min(W - 1, Math.max(0, i))];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const s = j * W + i, d = (H - 1 - j) * W + i, dx = (at(i - 1, j) - at(i + 1, j)) * .5, dy = (at(i, j + 1) - at(i, j - 1)) * .5, l = Math.hypot(dx, dy, 1); n[d * 4] = 127.5 + 127.5 * dx / l; n[d * 4 + 1] = 127.5 + 127.5 * dy / l; n[d * 4 + 2] = 127.5 + 127.5 / l; n[d * 4 + 3] = 255 * Math.max(0, Math.min(1, 1 - (soft[s] - z[s]) / (rad * .9)));
    let kd = p.kinds[s]; if (!on[s]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const m = Math.min(H - 1, Math.max(0, j + b)) * W + Math.min(W - 1, Math.max(0, i + a)); if (on[m]) { kd = p.kinds[m]; break; } } kinds[d] = kd; }
  const normal = new THREE.DataTexture(n, W, H); normal.magFilter = normal.minFilter = THREE.LinearFilter; normal.needsUpdate = true;
  const kt = new THREE.DataTexture(kinds, W, H, THREE.RedFormat); kt.unpackAlignment = 1; kt.needsUpdate = true;
  // the model itself: a fine net pushed out to the sculpted height, open only where there is nothing
  const step = Math.max(1, Math.max(W, H) / (DETAIL.k < 1 ? 44 : 96)), nx = Math.ceil(W / step), ny = Math.ceil(H / step), pos = [], uv = [], nor = [], idx = [], id = new Int32Array((nx + 1) * (ny + 1)).fill(-1);
  const vert = (i, j) => { const s = j * (nx + 1) + i; if (id[s] < 0) { const u = i / nx, v = j / ny, h = at(Math.round(u * W), Math.round(v * H)) / q; id[s] = pos.length / 3; pos.push((u - .5) * o.w, (.5 - v) * o.h, h); uv.push(u, 1 - v); nor.push(0, 0, 1); } return id[s]; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let any = 0; const x0 = Math.max(0, Math.floor(i * step) - 1), x1 = Math.min(W - 1, Math.ceil((i + 1) * step) + 1), y0 = Math.max(0, Math.floor(j * step) - 1), y1 = Math.min(H - 1, Math.ceil((j + 1) * step) + 1); for (let b = y0; b <= y1 && !any; b++) for (let a = x0; a <= x1; a++) if (on[b * W + a]) { any = 1; break; } if (!any) continue; const a = vert(i, j), b = vert(i + 1, j), c = vert(i + 1, j + 1), d = vert(i, j + 1); idx.push(a, d, b, b, d, c); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const map = tex(p.c), glowMap = o.glowDraw ? tex(paint(o.w, o.h, o.glowDraw, o.ppm * .5)) : null;
  const top = (x, y) => at(Math.round((x / o.w + .5) * W), Math.round((.5 - y / o.h) * H)) / q;
  return { geo, map, normal, kinds: kt, glowMap, top, depth: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .5, side: THREE.DoubleSide }) };
}
// o: { w, h, draw, kindOf, deep, ppm, x, y, z, glowDraw, glow, key }
export function relief(o) {
  const key = o.key && `${o.key}|${o.w.toFixed(5)}|${DETAIL.k}`; let s = key && kept.get(key); if (!s) { s = sculpt(o); if (key) { kept.set(key, s); if (kept.size > 400) kept.delete(kept.keys().next().value); } }
  const m = new THREE.Mesh(s.geo, mat('plaster', { relief: s, glow: o.glow })); m.castShadow = o.shadow ?? true; m.receiveShadow = true; m.customDepthMaterial = s.depth; m.userData.kept = !!key; m.userData.top = s.top; m.position.set(o.x || 0, o.y || 0, o.z || 0); return m;
}
