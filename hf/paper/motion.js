// Movement tools: everything is worked out from the film time alone, so any frame can be drawn on its own.
import { TAU, clamp, hash, ss } from './lib.js';

// A joint doesn't jump to its next pose: it follows like a weight on a spring, a little late, passing it slightly and settling.
// The answer of the spring at time t is a weighted average of where the pose was just before.
const N = 18, DT = .036;
const spring = (w, z) => { const wd = w * Math.sqrt(1 - z * z), k = Array.from({ length: N }, (_, i) => Math.exp(-z * w * (i + .5) * DT) * Math.sin(wd * (i + .5) * DT)), s = k.reduce((a, b) => a + b, 0); return k.map(v => v / s); };
const BODY = spring(15, .8), ARM = spring(12, .68), FORE = spring(10.5, .6), HAND = spring(9, .55), HEAD = spring(11, .72), FACE = spring(20, .85);
const HOW = { bend: BODY, twist: BODY, px: BODY, py: BODY, step: BODY, a1: ARM, b1: ARM, a2: FORE, b2: FORE, a3: HAND, b3: HAND, head: HEAD, yaw: HEAD, tilt: HEAD, lid: FACE, brow: FACE, mood: FACE, gx: FACE, gy: FACE };
export const REST = { bend: 0, twist: 0, px: 0, py: 0, step: 0, a1: .1, a2: .24, a3: .05, b1: -.06, b2: .22, b3: .05, head: 0, yaw: 0, tilt: 0, lid: 0, brow: 0, mood: .55, gx: .15, gy: 0 };
const LEAD = .1;   // look slightly ahead so that the lag doesn't make the action late
export function settle(pose, t) { const o = {}; for (const k in REST) o[k] = 0; for (let i = 0; i < N; i++) { const p = pose(t + LEAD - (i + .5) * DT); for (const k in REST) o[k] += (p[k] ?? REST[k]) * HOW[k][i]; } return o; }

// Two bones reaching for a point: angles of the upper bone and of the bend. dir 1 bends like a knee, -1 like an elbow.
export function reach(dx, dy, l1, l2, dir = 1) {
  const D = clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4), at = Math.atan2(dx, -dy), a = Math.acos(clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)), b = Math.PI - Math.acos(clamp((l1 * l1 + l2 * l2 - D * D) / (2 * l1 * l2), -1, 1)); return [at + dir * a, -dir * b];
}

// One foot during a walk or run, by how far the body has come (in steps): where the ankle is and how the foot is turned.
export const TOE = .068;
export function footfall(phase, L, run) {
  const p = phase - Math.floor(phase), st = run ? .36 : .6, S = st * L, off = run ? -.95 : -.72, strike = run ? .12 : .34; let x, y = 0, a = 0;
  if (p < st) { const u = p / st; x = S * (.5 - u); a = u < .16 ? strike * (1 - ss(u / .16)) : 0; const k = ss((u - .62) / .38); if (k > 0) { a = off * k; y = -TOE * Math.sin(a); x += TOE * (1 - Math.cos(a)); } }
  else { const q = (p - st) / (1 - st), e = q * q * (3 - 2 * q), h = (1 - q) * (1 - q); x = -S / 2 + S * e + TOE * (1 - Math.cos(off)) * h; y = -TOE * Math.sin(off) * h + (run ? .17 : .05) * Math.sin(Math.PI * Math.pow(q, run ? .75 : .85)); a = off * (1 - ss(q / .7)) + strike * ss((q - .5) / .5); }
  return [x, y, a];
}

// Bends a sculpted model: fn moves each point. Sizes are in units of the figure's height.
export function flex(m, H, cx, cy, fn) {
  const g = m.geometry = m.geometry.clone(), p = g.attributes.position, was = Float32Array.from(p.array), o = [0, 0, 0]; m.userData.flex = 1; m.frustumCulled = false;
  return a => { const q = p.array; for (let i = 0; i < q.length; i += 3) { o[0] = was[i] / H + cx; o[1] = was[i + 1] / H + cy; o[2] = was[i + 2] / H; fn(o, a); q[i] = (o[0] - cx) * H; q[i + 1] = (o[1] - cy) * H; q[i + 2] = o[2] * H; } p.needsUpdate = true; };
}
export const turn = (o, x, y, a) => { const c = Math.cos(a), s = Math.sin(a), dx = o[0] - x, dy = o[1] - y; o[0] = x + dx * c - dy * s; o[1] = y + dx * s + dy * c; };

// Eyes close for a moment every few seconds, never in step with a neighbour's
export function blink(t, seed) { const P = 2.9, n = Math.floor(t / P); let k = 0; for (const i of [n - 1, n]) { const at = (i + .15 + .7 * hash(i * 3.7 + seed * 11.3)) * P; for (const d of hash(i + seed * 5) > .8 ? [0, .27] : [0]) { const u = t - at - d; if (u > 0 && u < .24) k = Math.max(k, u < .08 ? ss(u / .08) : 1 - ss((u - .1) / .14)); } } return k; }
// a value that is held, then moves on to another one
export const held = (t, P, seed) => { const n = Math.floor(t / P + hash(seed) * 3); return hash(n * 1.7 + seed * 7.1) * 2 - 1; };
export const wavy = (t, f, s) => (Math.sin(t * f * TAU + s) + .5 * Math.sin(t * f * 1.7 * TAU + s * 2.3)) / 1.5;

// What is being said at time t: the phrase, the beat of the words, and how far the mouth is open
export function speech(say, t) {
  const u = t - say.start, w = say.words; let i = -1; while (i + 1 < w.length && w[i + 1].t <= u) i++;
  if (i < 0) return { group: 0, beat: 0, open: 0, wide: 0, on: false }; const q = w[i], end = Math.min(w[i + 1]?.t ?? say.voice, q.t + .75), k = (u - q.t) / Math.max(.08, end - q.t), n = clamp(Math.round(q.w.length / 2.2), 1, 5), on = u < say.voice && k < 1;
  return { group: q.g, beat: on && u - q.t < .13 ? 1 : 0, on, open: on ? Math.pow(Math.abs(Math.sin(Math.PI * k * n)), .7) * (.5 + .5 * hash(i * 2.3 + Math.floor(k * n))) : 0, wide: hash(i * 5.1 + Math.floor(k * n)) };
}
