// Drawing helpers shared by the people, animals and objects
import * as THREE from 'three';
import { relief } from './relief.js';
import { TAU, lerp, clamp } from './lib.js';

export const INK = '#15111f', CREAM = '#f4e7cb', RED = '#d8432f';
export const COLORS = { red: '#c23b2e', blue: '#2f62b3', green: '#2f8455', yellow: '#e2a52b', purple: '#74489c', orange: '#e0762a', white: '#ece4d4', brown: '#7a5230', pink: '#d0608a' };
export const GREY = '#c9c4d2', SKIN = '#a8704c', SKIN2 = '#875a3c';

export const poly = (x, pts, col) => { if (col) x.fillStyle = col; x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); x.fill(); };
export const disc = (x, a, b, r, col) => { if (col) x.fillStyle = col; x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); };
export const oval = (x, a, b, rx, ry, col, rot = 0) => { if (col) x.fillStyle = col; x.beginPath(); x.ellipse(a, b, rx, ry, rot, 0, TAU); x.fill(); };
export const limb = (x, pts, w0, w1, col) => { x.strokeStyle = col; x.lineCap = 'round'; x.lineJoin = 'round'; for (let i = 1; i < pts.length; i++) { x.lineWidth = lerp(w0, w1, (i - 1) / Math.max(1, pts.length - 2)); x.beginPath(); x.moveTo(...pts[i - 1]); x.lineTo(...pts[i]); x.stroke(); } };
// one smooth sleeve or trouser leg, from width w0 at the top to w1 at the bottom
export const taper = (x, y0, w0, y1, w1, col, cuff) => { x.fillStyle = col; x.beginPath(); x.arc(0, y0, w0 / 2, Math.PI, 0, true); x.bezierCurveTo(w0 / 2, lerp(y0, y1, .4), w1 / 2, lerp(y0, y1, .6), w1 / 2, y1); if (cuff) x.lineTo(-w1 / 2, y1); else x.arc(0, y1, w1 / 2, 0, Math.PI, true); x.bezierCurveTo(-w1 / 2, lerp(y0, y1, .6), -w0 / 2, lerp(y0, y1, .4), -w0 / 2, y0); x.closePath(); x.fill(); };
export const curve = (x, pts, w, col) => { x.strokeStyle = col; x.lineCap = 'round'; x.lineWidth = w; x.beginPath(); x.moveTo(pts[0], pts[1]); x.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]); x.stroke(); };
export const shade = (c, k) => '#' + new THREE.Color(c).lerp(new THREE.Color(k < 0 ? '#000' : '#fff'), Math.abs(k)).getHexString();

// What each colour is made of, unless the piece says otherwise
export const surfaceOf = (c, usual) => ({ [SKIN]: 'skin', [SKIN2]: 'skin', [shade(SKIN, -.09)]: 'skin', [shade(SKIN, -.06)]: 'skin', '#b5684a': 'skin', '#fbf6ec': 'gloss', '#4a2a18': 'gloss', '#140c0a': 'gloss', '#2a1712': 'skin', '#33242a': 'hair', '#8d8894': 'hair', '#7c3228': 'skin', '#8f3d30': 'skin', '#3a1012': 'skin', '#c9574c': 'gloss', [INK]: usual === 'cloth' ? 'hair' : usual, [GREY]: 'hair', '#e8eef2': usual === 'thatch' ? 'gloss' : usual, '#efb93a': 'metal', '#e8b23c': 'metal', '#8a5a34': 'wood', '#5b3820': 'wood', '#b0522c': 'clay' }[c] || usual);
// One piece, drawn in units of the figure's height H and then sculpted. (cx, cy) is where the middle of the piece sits from its joint.
export function part(U, H, w, h, cx, cy, draw, o = {}) {
  return relief({ w: w * H, h: h * H, x: cx * H, y: cy * H, ppm: o.ppm || clamp(720 / H, 2600, 14000), ...o, kindOf: c => surfaceOf(c, o.kind || 'cloth'),
    draw: x => { x.scale(H, H); x.translate(-cx, -cy); draw(x); }, glowDraw: o.glowDraw ? x => { x.fillStyle = '#000'; x.fillRect(-w * H, -h * H, 2 * w * H, 2 * h * H); x.scale(H, H); x.translate(-cx, -cy); o.glowDraw(x); } : null });
}
export const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
