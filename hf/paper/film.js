// The director: turns the script's scenes into shots. window.render(t) draws the whole film at any moment.
import * as THREE from 'three';
import { Pipe } from './post.js';
import { daylight, aim, dispose } from './stage.js';
import { bake, surroundings } from './mats.js';
import { sheet, text, DETAIL } from './sheet.js';
import { lerp, clamp, seg, ss, back, eo } from './lib.js';
import { build, weather, palette, PLACES } from './places.js';
import { actor, act, heightOf, PEOPLE, CREAM, RED, shade } from './cast.js';
import { Kit, tube } from './models.js';
import { speech } from './motion.js';
import { THINGS, thing, halo, fitText, widthOf, FONT } from './props.js';

const TAN = Math.tan(13 * Math.PI / 180), ZA = -.031, X = .55, WATERY = ['fish', 'crocodile', 'swan'], INKY = '#2b2147';
const plain = s => String(s || '').toLowerCase().replace(/[\s,.;:!?।'"“”‘’-]+/g, '');

// scenes written for another style have no staging: give them something sensible to stand in
export function staging(D, i) {
  const s = D.scenes[i], last = s.type === 'cta', before = i ? staging(D, i - 1) : null;
  const g = s.stage || { place: last && before ? (before.place === 'room' ? 'village' : before.place) : PLACES[i % 5], time: last ? 'night' : ['dusk', 'day', 'night', 'dawn'][i % 4], weather: last ? 'lanterns' : 'clear', landmark: 'none', shot: 'wide', people: [], things: [], cue: '' };
  return g;
}

function letters(U, s, size, o = {}) { const w = widthOf(s, size) + size * .8, h = size * 1.9; const m = sheet({ U, w, h, z: o.z || 0, ppm: clamp(170 / size, 2500, 9000), trans: .5, glow: .55, glowDraw: x => { x.fillStyle = '#000'; x.fillRect(-w, -h, 2 * w, 2 * h); text(x, s, 0, 0, size, FONT, { weight: 700, fill: '#ffe9c4' }); }, ay: -size * .5, draw: x => { x.save(); x.scale(.001, -.001); x.font = `700 ${size * 1000}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = size * 190; x.strokeStyle = '#1d1b30'; x.strokeText(s, 0, 0); x.restore(); text(x, s, 0, 0, size, FONT, { weight: 700, fill: '#fff3d8' }); } }); m.userData.size = size; return m; }
let dim = 0;   // how much words on slips must shine to be read in the dark
function slip(U, w, h, draw, o = {}) { const all = x => { x.fillStyle = o.col || CREAM; x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, o.r ?? h * .12); x.fill(); draw?.(x); }; return sheet({ U, ...(dim ? { glow: dim, glowDraw: x => { x.fillStyle = '#000'; x.fillRect(-w, -h, 2 * w, 2 * h); all(x); } } : {}), w: w + .004, h: h + .004, ppm: o.ppm || clamp(900 / w, 2500, 7000), trans: .22, z: o.z || 0, ay: o.ay ?? -h / 2, draw: all }); }
const rise = (m, t, t0, d = .55) => { const k = seg(t, t0, t0 + d); m.visible = k > 0; m.scale.y = Math.max(.001, back(k, 1.2)); };

let blob = null;
function patch(w) {
  if (!blob) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 63); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.45, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); blob = new THREE.CanvasTexture(c); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 1.15), new THREE.MeshBasicMaterial({ color: '#0a0a14', alphaMap: null, map: blob, transparent: true, opacity: .72, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; m.material.userData.keep = 1; return m;
}

class Shot {
  constructor(D, i, wide, pics, shadowMap, r) { Object.assign(this, { D, i, s: D.scenes[i], g: staging(D, i), wide, pics, shadowMap, r }); }
  cueTime() { const { s, g } = this, w = g.cue && s.words.find(w => plain(w.w).includes(plain(g.cue)) || (plain(w.w).length > 2 && plain(g.cue).includes(plain(w.w)))); return s.start + (w ? w.t : s.type === 'hook' ? .7 : .5); }
  build() {
    const { D, i, s, g, wide } = this, damp = ['rain', 'storm'].includes(g.weather), P = palette(g.time, g.place, damp), seed = 3 + g.place.length * 5 + (['hut', 'temple', 'mosque', 'church', 'palace', 'school'].indexOf(g.landmark) + 1);
    const st = this.st = daylight({ aspect: wide ? 16 / 9 : 9 / 16, L: P, env: surroundings(this.r, P.sky, P.earth, [g.time, g.place === 'room', damp].join()), shadowMap: this.shadowMap });
    const words = ['hook', 'point', 'cta'].includes(s.type) ? s.title : '', texty = !['hook', 'point', 'cta'].includes(s.type) || s.photo || s.pic;
    const close = g.shot === 'close' && g.things.length > 0 && !texty && s.type !== 'cta', cta = s.type === 'cta';
    const watery = g.place === 'river' || g.place === 'sea', folk = texty || cta ? [] : g.people.slice(0, 3), wet = watery ? folk.filter(a => WATERY.includes(a.who)) : [], dry = folk.filter(a => !wet.includes(a));
    const all = texty || cta || close ? [] : g.things.slice(0, 3).filter(n => watery || !THINGS[n][3]?.water), inWater = watery ? all.filter(n => THINGS[n][3]?.water) : [], inSky = all.filter(n => THINGS[n][3]?.sky), behind = all.filter(n => THINGS[n][3]?.back), row = all.filter(n => !inWater.includes(n) && !inSky.includes(n) && !behind.includes(n));
    dim = g.time === 'night' || damp ? .5 : g.time === 'dusk' ? .15 : 0; this.actors = []; this.live = []; this.words = []; this.hold = [];
    // how far back the camera must stand for everyone to fit
    const middle = g.shot === 'middle' && !texty && !cta, dist0 = close ? (wide ? .4 : .5) : middle ? (wide ? .375 : .455) : (wide ? .49 : .61), aspect = wide ? 16 / 9 : 9 / 16;
    const items = []; for (let k = 0; k < Math.max(dry.length, row.length); k++) { if (dry[k]) items.push({ a: dry[k] }); if (row[k]) items.push({ n: row[k] }); }
    const moves = q => +!!(q.a && ['walk', 'run'].includes(q.a.doing)), fly = a => a.doing === 'fly', stands = items.filter(q => !(q.a && fly(q.a)));
    stands.forEach(q => { q.w = q.a ? (PEOPLE[q.a.who] ? heightOf(q.a.who) * (q.a.doing === 'sleep' ? 1.1 : ['wave', 'point', 'give', 'talk', 'sit'].includes(q.a.doing) || q.a.holds !== 'nothing' ? .85 : .6) : actorWidth(q.a.who)) : THINGS[q.n][0] * THINGS[q.n][1] * grow(q.n); });
    if (stands.some(moves) && !stands.every(moves)) stands.sort((a, b) => moves(b) - moves(a));   // whoever arrives comes in from the left
    const total = stands.reduce((a, q) => a + q.w, 0) + .008 * Math.max(0, stands.length - 1), room = d => 2 * (d - ZA) * TAN * aspect * (watery ? .62 : .88), dist = Math.min(wide ? .74 : .88, Math.max(dist0, total / (2 * TAN * aspect * (watery ? .62 : .88)) + ZA));
    this.dist = dist; const Hh = (dist - ZA) * TAN, Hw = this.hw = Hh * aspect; this.cy = close ? 0 : wide ? (middle ? -.03 : -.018) : middle ? -.026 : -.01;
    const fitK = this.fitK = Math.min(1, room(dist) / total); if (fitK < 1) stands.forEach(q => { q.w *= fitK; });
    const left = watery ? -Hw * .94 : -room(dist) / 2, right = watery ? Math.min(left + Math.max(total * fitK, Hw * .5), Hw * .34) : room(dist) / 2, edge = right + .02;
    const v = this.v = build(st, { place: g.place, time: g.time, landmark: g.landmark, seed, wide, edge, titled: !!words || texty, wet: damp, close, P, dist, ...(close ? this.stand(g.things[0], words, Hh, Hw) : {}) }); this.fall = g.place !== 'room' ? weather(st, g.weather, wide, seed + i) : weather(st, ['rain', 'storm', 'snow', 'leaves'].includes(g.weather) ? g.weather : 'clear', wide, seed + i, [-.32, -.15]);   // seen through the window
    // the row of people and things
    const wide_ = total * fitK, spare = right - left - wide_, gap = Math.min(wide ? .06 : .022, .008 + Math.max(0, spare) / (stands.length + 1)); let x = (left + right) / 2 - (wide_ + (gap - .008) * Math.max(0, stands.length - 1)) / 2; const len = s.len;
    const movers = stands.filter(q => q.a && ['walk', 'run'].includes(q.a.doing)), together = !watery && movers.length === stands.length; this.follow = 0; let order = 0;
    stands.forEach((q, k) => { const cx = x + q.w / 2; x += q.w + gap; if (q.a) this.put(q.a, cx, k, stands, together, len, order++); else this.set(q.n, cx, k); });
    if (movers.length && together) this.follow = this.actors.find(a => a.travel).travel * .8;
    folk.filter(fly).forEach((a, k) => { const m = actor(st.U, a.who, a.color, 1.1); st.scene.add(m); this.actors.push({ m, a, c: this.role(a, k), x: 0, y: this.cy + Hh * (.32 - k * .16), z: ZA + .01 + k * .004, fly: 1, k, span: Hw * .9 }); });
    wet.forEach((a, k) => { const m = actor(st.U, a.who, a.color, 1.15); st.scene.add(m); const w = m.userData.w; this.actors.push({ m, a, c: this.role(a, k), x: Math.min(v.water.x + w * .5 + .004, Hw * .96 - w * .5), wet: 1, z: v.water.z(k), k }); });
    behind.forEach((n, k) => { const side = (k + i) % 2 ? 1 : -1, big = grow(n); let xx = side * Hw * (wide ? .72 : .66); if (watery) xx = left + .012 + k * .03; const m = thing(st.U, n, big); const zz = watery ? -.05 - Math.max(0, h0(n) * big - .05) * .75 : -.1 - k * .02; m.position.set(xx, v.ground(xx, zz) - .001, zz); st.scene.add(m); this.live.push(m); });
    inSky.forEach((n, k) => { const m = thing(st.U, n, wide ? 1 : 1.05); st.scene.add(m); this.live.push(m); const x0 = Hw * (.42 - k * .7), y0 = this.cy + Hh * (words ? .16 : .42); this.words.push(t => { m.position.set(x0 + Math.sin(t * .9 + k) * .006, y0 + Math.sin(t * 1.3 + k) * .005, -.05); m.rotation.z = Math.sin(t * 1.1 + k) * .16; }); });
    inWater.forEach((n, k) => { const m = thing(st.U, n, wide ? 1.05 : 1), x0 = Math.min(v.water.x + m.userData.w * .5 + k * .05, Hw - m.userData.w * .44), h = m.userData.H; m.position.z = v.water.z(k); st.scene.add(m); this.live.push(m); this.words.push(t => { const d = (t - s.start) * .0045; m.position.set(x0 - .006 + d, v.water.y(-h * .08, k) + Math.sin(t * 1.5 + k) * .0016, m.position.z); m.rotation.z = Math.sin(t * 1.15 + k * 1.7) * .045; }); });
    if (close) this.closeUp(g.things[0], words, Hh, Hw, P); else if (words) this.title(words, Hh, Hw, cta);
    if (cta) this.farewell(Hh, Hw); if (texty) this.cards(Hh, Hw);
    if (['night', 'dusk'].includes(g.time) && (all.some(n => THINGS[n][3]?.light) || folk.some(a => THINGS[a.holds]?.[3]?.light))) { this.warm = new THREE.PointLight('#ff9d4a', .02, .24, 1.6); const q = this.actors.find(a => THINGS[a.a.holds]?.[3]?.light); this.warm.position.set(q ? q.x : 0, -.035, .02); st.scene.add(this.warm); }
  }
  put(a, x, k, stands, together, len, order) {
    const { st, v } = this, n = stands.length, m = actor(st.U, a.who, a.color, this.fitK, a.doing), go = ['walk', 'run'].includes(a.doing), dir = go || n === 1 || k === 0 || (k < n - 1 && order === 0) ? 1 : -1; if (dir < 0) m.scale.x = -1; st.scene.add(m);
    const travel = go ? Math.min(a.doing === 'run' ? .08 : .045, (together ? .26 : Math.max(.035, Math.min(.11, (this.first ??= x) + this.hw * 1.05))) / len) * len : 0, foot = patch(m.userData.human ? m.userData.H * (a.doing === 'sit' || a.doing === 'pray' ? .8 : .5) : (m.userData.w || .03) * 1.05), q = { m, a, foot, c: this.role(a, order), x, z: ZA + k * .005, k, dir, travel, together, len }; this.actors.push(q); st.scene.add(foot);
    if (PEOPLE[a.who] && a.holds && a.holds !== 'nothing') { const held = a.holds === 'stick' ? stick(st.U, m.userData.H) : thing(st.U, a.holds, a.holds === 'umbrella' ? 1.4 : a.holds === 'letter' ? .5 : .8), h = held.userData.H || 0; const g = new THREE.Group(); held.position.y = a.holds === 'stick' ? 0 : a.holds === 'lantern' ? -h * .92 : ['lamp', 'bowl', 'pot', 'basket', 'umbrella', 'coins', 'gift'].includes(a.holds) ? 0 : -h * .45; held.position.x = a.holds === 'stick' ? 0 : .002; held.position.z = h * .12; g.add(held); m.userData.A.hand.add(g); q.held = g; if (held.userData.live) this.live.push(held); }
  }
  role(a, n) {   // what the figure needs to know to act its part
    const { s, g } = this, talkers = g.people.filter(p => p.doing === 'talk'), me = talkers.indexOf(a), item = PEOPLE[a.who] && a.holds && a.holds !== 'nothing' ? a.holds : '', say = { start: s.start, voice: s.voice, words: s.words };
    return { doing: a.doing, at: s.start + .1 + n * .32, ph: n * 1.9, seed: n * 5 + this.i * 3 + a.who.length, dist: 0, end: 0, go: 0, item, tool: a.doing === 'work' && ['axe', 'stick', 'key'].includes(item), say, hears: talkers.length > 0 && me < 0, turn: t => talkers.length < 2 || speech(say, t).group % talkers.length === me };
  }
  set(n, x, k) { const { st, v } = this, m = thing(st.U, n, grow(n) * this.fitK); m.position.set(x, v.ground(x, ZA - h0(n) * .3) - .0006, ZA - h0(n) * .3); st.scene.add(m); this.live.push(m); }
  title(words, Hh, Hw, cta) {   // cut-out letters hung in the sky
    const { st, dist, wide } = this, z = -.055, sc = (dist - z) / (dist - ZA) * .95, [lines, size] = this.neat(words, Hw * 2 * sc * (wide ? .62 : .82), Hh * sc * (this.s.type === 'hook' || cta ? .2 : .16)), T = this.cueTime(), end = this.cy + Hh * sc * (wide ? .84 : .78);
    lines.forEach((l, i) => { const m = this.g.place === 'room' ? slip(st.U, widthOf(l, size) + size * 1.3, size * 1.5, x => text(x, l, 0, -size * .06, size, FONT, { weight: 700, fill: INKY })) : letters(st.U, l, size, this.ink()); m.position.set(0, end - (i + 1) * size * (this.g.place === 'room' ? 1.62 : 1.18), z + i * .001); st.scene.add(m); this.words.push(t => rise(m, t, T + i * .26)); });
  }
  stand(name, words, Hh, Hw) {   // how high the ground must lie for a close-up
    const { wide, dist } = this, o = THINGS[name], z = -.006, f = (dist - z) / (dist - ZA), [h, w] = o, on = !!o[3]?.write && words, k = Math.min(Hw * 2 * f * (on ? .84 : .58) / (h * w), Hh * f * (wide ? .95 : .72) / h), base = -Hh * f * (wide ? .42 : .26), water = !!o[3]?.water; this.near = { k, base, z };
    return o[3]?.sky ? {} : { level: base + (water ? .011 : 0), ...(water ? { edge: -3 } : {}) };
  }
  closeUp(name, words, Hh, Hw, P) {   // one object fills the frame, with the words written on it when it can carry them
    const { st, s } = this, { k, base, z } = this.near, o = THINGS[name], [h] = o, on = !!o[3]?.write && words, m = thing(st.U, name, k, on ? words : ''), float = o[3]?.water, sky = o[3]?.sky; st.scene.add(m); this.live.push(m); this.closeZ = z;
    const at = s.start, T = this.cueTime(); this.words.push(t => { m.position.set(0, (sky ? -h * k * .4 : base) + (float || sky ? Math.sin(t * 1.4) * .0022 : 0), z); m.rotation.z = float || sky ? Math.sin(t * 1.1) * .03 : 0; const p = ss(seg(t, at - .4, at + .4)); m.scale.setScalar(lerp(.94, 1, p)); });
    if (on) m.userData.ink.forEach((q, i) => { const c = q.material.userData.u.uClip.value, e = new THREE.Vector3(); this.words.push(t => { const n = ss(seg(t, T + i * .55, T + i * .55 + .3 + q.userData.w * 9)); q.visible = n > .002; e.set(-q.userData.w / 2 - .02, 0, 0); q.updateWorldMatrix(true, false); q.localToWorld(e); c.set(e.x, e.y, .02 + (q.userData.w + .004) * n, 0); }); }); else if (words) this.title(words, Hh, Hw);
  }
  neat(s, w, size) { const one = Math.min(size, w / widthOf(s, 1)); return one > size * .6 ? [[s], one] : fitText(s, w, size, 2); }   // one line unless it would get small
  ink() { return ['day', 'dawn'].includes(this.g.time) && this.g.place !== 'room' && !['rain', 'storm'].includes(this.g.weather) ? { col: '#2b2553', glow: 0 } : {}; }
  farewell(Hh, Hw) {   // the closing: a red paper tag and the channel's ID
    const { st, s, D, wide, dist } = this, z = -.02, f = (dist - z) / (dist - ZA), w0 = Hw * 2 * f, add = (m, y, t0) => { m.position.set(0, y, z); st.scene.add(m); this.words.push(t => rise(m, t, t0)); };
    if (s.big) { const [[l], size] = fitText(s.big, w0 * (wide ? .3 : .56), Hh * f * .13, 1), w = widthOf(l, size) + size * 1.5, h = size * 1.75; add(slip(st.U, w, h, x => text(x, l, 0, -size * .06, size, FONT, { weight: 700, fill: '#fff6e2' }), { col: RED, r: h * .3 }), this.cy + Hh * f * (wide ? .16 : .04) - h, s.start + .8); }
    if (D.brand.site) { const [[l], size] = fitText(D.brand.site, w0 * .7, Hh * f * .085, 1); add(letters(st.U, l, size), this.cy - Hh * f * (wide ? .16 : .33), s.start + 1.2); }
  }
  cards(Hh, Hw) {   // any other layout: its words on slips of paper, or its picture as a print
    const { st, s, wide, dist } = this, z = -.01, f = (dist - z) / (dist - ZA), W = Hw * 2 * f * (wide ? .5 : .84), top = this.cy + Hh * f * (wide ? .84 : .62), photo = this.pics[s.photo || s.pic]; let y = top, n = 0;
    const add = (m, h, gap = .006) => { m.position.set(0, y - h, z + n * .001); st.scene.add(m); const t0 = s.start + .15 + Math.min(n * .55, Math.max(.3, s.voice - 1.2) * n / Math.max(1, this.count || 3)); this.words.push(t => rise(m, t, t0)); y -= h + gap; n++; }; this.count = 1 + (s.items || []).length;
    if (s.title) { const [lines, size] = fitText(s.title, W, Hh * f * .14, 2); lines.forEach(l => add(letters(st.U, l, size, this.ink()), size * 1.25, 0)); y -= .004; }
    if (photo) { const a = photo.width / photo.height, room = y - (this.cy - Hh * f * (wide ? .56 : .42)); let w = W, h = w / a; if (h > room - .006) { h = room - .006; w = h * a; } add(slip(st.U, w + .006, h + .006, x => { x.save(); x.scale(1, -1); x.drawImage(photo, -w / 2, -h / 2, w, h); x.restore(); }, { r: .002, ppm: clamp(photo.width / w, 2500, 9000) }), h + .006); return; }
    const line = (words, o = {}) => { const size0 = Hh * f * (o.big ? .26 : .092), [lines, size] = o.big ? fitText(words, W * .8, size0, 1) : this.neat(words, W * .88, size0), h = size * (lines.length * 1.15 + .55); add(slip(st.U, o.big ? Math.min(W, widthOf(lines[0], size) + size) : W, h, x => lines.forEach((l, i) => text(x, l, 0, ((lines.length - 1) / 2 - i) * size * 1.12 - size * .05, size, FONT, { weight: 700, fill: o.ink || INKY })), { col: o.col, r: size * .3 }), h); };
    if (s.big && s.type !== 'compare') line(s.big, s.type === 'stat' ? { big: 1, col: '#efb93a' } : { col: shade(CREAM, -.12) });
    (s.items || []).forEach((q, k) => line((s.type === 'list' ? '✓ ' : s.type === 'compare' ? (k ? '✓ ' : '✗ ') : '') + q, s.type === 'compare' ? { col: k ? '#cfe3b8' : '#f0b9a8' } : s.type === 'steps' && k === s.tap ? { col: RED, ink: '#fff6e2' } : {}));
    if (!s.title && !s.big && !(s.items || []).length) line(s.say);
  }
  draw(t) {
    const { s, st, v, wide, dist, cy } = this, len = s.len, p = clamp((t - s.start) / len, -.15, 1.15), local = t - s.start; v.live(t); this.fall(t);
    for (const q of this.actors) { const { m, a, c } = q, d = m.userData; let x = q.x, y;
      if (q.travel) { const k = clamp((t - s.start) / len, -.1, 1.1); if (q.together) { x = q.x + q.travel * (k - .5); c.go = 1; c.dist = q.travel * k / d.H; } else { const u = k / .8, f = u < .75 ? u * 1.143 : 1 - 2.286 * (1 - Math.min(1, u)) ** 2; x = q.x - q.travel * (1 - f); c.go = u < .75 ? 1 : clamp((1 - u) / .25); c.dist = f * q.travel / d.H; c.end = q.travel / d.H; c.rest = Math.max(0, (k - .8) * len); } }
      else if (q.fly) x = lerp(-q.span, q.span, clamp((local + q.k * .5) / (len + .6)));
      y = act(m, c, t); if (q.fly) y += q.y + Math.sin(t * 1.1 + q.k) * .006;
      if (q.wet) { x = q.x + Math.sin(t * .4 + q.k) * .008; y = v.water.y(-d.H * (a.who === 'fish' ? .25 : .28), q.k) + Math.sin(t * 1.5 + q.k) * .0016 + (a.who === 'fish' ? Math.max(0, Math.sin(t * 1.9 + q.k)) * .022 : 0); if (a.who === 'fish') m.rotation.z = Math.cos(t * 1.9 + q.k) * .7; }
      else if (!q.fly) y += v.ground(x) - .0006;
      if (a.doing === 'sleep' && d.human) x += dir1(q) * d.H * .5; if (q.dir < 0) m.rotation.z *= -1; m.position.set(x, y, q.z); if (q.held) q.held.rotation.z = d.grip;
      if (q.foot) { const up = Math.max(0, d.air || 0); q.foot.visible = a.doing !== 'sleep'; q.foot.position.set(x + (d.over || 0) * q.dir, v.ground(x) + .0012, q.z + .001); q.foot.material.opacity = .72 * (1 - .65 * clamp(up * 9)); q.foot.scale.setScalar(1 + up * 2.5); } }
    this.live.forEach((m, n) => m.userData.live(t, n)); this.words.forEach(f => f(t)); if (this.warm) this.warm.intensity = .022 * (1 + .1 * Math.sin(7.3 * t) * Math.sin(3.1 * t));
    const move = this.g.camera || 'dolly_in', e = lerp(p, ss(p), .4), wider = ss(seg(dist, .62, .74)), far = this.closeZ ? .1 : lerp(.13, .045, wider), near = lerp(-.035, -.085, wider), track = (this.i % 2 ? 1 : -1) * lerp(-1, 1, e);   // never quite stops, so it carries through the cut
    const push = move === 'dolly_in' ? lerp(far, near, e) : move === 'dolly_out' ? lerp(near, far, e) : move === 'pan' ? .02 : 0, side = track * (move === 'pan' ? dist * (wide ? .05 : .032) : move === 'still' ? 0 : .004), drop = move === 'dolly_in' ? lerp(.012, 0, e) : move === 'dolly_out' ? lerp(0, .012, e) : 0;
    const fx = this.follow ? this.follow * (clamp(p) - .5) : 0, z = dist + push * dist, deep = this.g.lens === 'deep';
    aim(st.cam, [fx + side, cy + .004 + drop, z, fx + side * (move === 'pan' ? .75 : .3), cy, -.04], t);
    return { cam: st.cam, focus: z - (this.closeZ ?? ZA), aper: deep ? 1.7 : this.closeZ ? 8 : wide ? 6 : 6.5, blur: deep ? 8 : 11, bloom: { strength: this.g.time === 'day' ? .1 : .3, radius: .6, threshold: 1.15 } };
  }
}
const dir1 = q => q.dir || 1;
const BIG = { tree: 1, pine: 1, hut: 1, stall: 1, door: 1, book: .85, letter: 1, clock: .75, phone: .85, computer: .9, mirror: 1, key: 1, bowl: 1.1 }, grow = n => BIG[n] || (THINGS[n][0] < .03 ? 1.35 : 1.1);
const h0 = n => THINGS[n][0] * THINGS[n][1];
const actorWidth = who => heightOf(who) * ({ crocodile: 4.6, elephant: 1.6, turtle: 1.9, snake: 1.8, peacock: 1.6, swan: 1.3 }[who] || 1.45);
function stick(U, H) { const h = .74, g = new THREE.Group(), k = new Kit(); k.add('bark', '#8a6340', tube([[0, -h * H * .77, 0], [.0006, -h * H * .3, 0], [-.0004, h * H * .17, 0]], .0009, .0013, 8)); g.add(k.done()); return g; }

// —— the film ——
export function film(canvas, { quality = 1, still = false } = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping;
  let shots = [], live = new Set(), pipe, D, caps = [], pics = {}, size = ''; DETAIL.k = quality < 1 ? .42 : 1; bake(r);
  const sub = document.getElementById('sub'), span = sub.firstElementChild;
  const clear = () => { live.forEach(s => dispose(s.st.scene)); live.clear(); };
  async function load(data) {
    D = data; clear(); const wide = D.shape === 'wide', W = wide ? 1920 : 1080, H = wide ? 1080 : 1920;
    document.documentElement.style.setProperty('--w', W + 'px'); document.documentElement.style.setProperty('--h', H + 'px'); document.body.className = (wide ? 'wide ' : '') + (D.lang === 'hi' ? 'hi' : '');
    await Promise.all([700, 400].map(w => document.fonts.load(`${w} 80px Kalam`, 'काग़ज़ Paper')));
    for (const u of new Set(D.scenes.flatMap(s => [s.photo, s.pic]).filter(Boolean))) if (!pics[u]) pics[u] = await new Promise(ok => { const m = new Image(); m.onload = () => ok(m); m.onerror = () => ok(null); m.src = u; });
    const w = Math.round(W * quality), h = Math.round(H * quality); if (size !== w + 'x' + h) { size = w + 'x' + h; r.setSize(w, h, false); pipe = new Pipe(r, w, h, quality < 1 ? 1 : 1.5); pipe.fin.material.uniforms.aspect.value = W / H; }
    const S = D.scenes; S.forEach((s, i) => { s.len = (S[i + 1]?.start ?? D.duration) - s.start; }); shots = S.map((_, i) => { const q = new Shot(D, i, wide, pics, quality < 1 ? 1024 : 4096, r); q.t0 = i ? S[i].start - .25 : 0; return q; });
    caps = []; if (D.captions !== false) S.forEach(s => { const groups = []; s.words.forEach(q => { (groups[q.g] ||= []).push(q); }); const L = groups.filter(Boolean); L.forEach((a, k) => { const line = a.map(q => q.w).join(' ').replace(/[,।.]$/, ''); if (s.title && ['hook', 'point', 'cta'].includes(s.type) && plain(s.title) === plain(line)) return; caps.push({ t0: s.start + a[0].t - .08, t1: L[k + 1] ? s.start + L[k + 1][0].t - .08 : s.start + s.voice + .3, s: line }); }); });
  }
  const put = (s, t, target) => { if (!live.has(s)) { s.build(); live.add(s); } const o = s.draw(t); pipe.shot(s.st.scene, o.cam, { focus: o.focus, aper: o.aper * quality, maxCoc: o.blur * quality, bloom: o.bloom }, target); };
  function render(t) {
    const i = Math.max(0, shots.findLastIndex(s => t >= s.t0)), a = shots[i], b = shots[i + 1], m = b && t > b.t0 - X ? ss(seg(t, b.t0 - X, b.t0)) : 0;
    for (const s of live) if (s !== a && s !== b) { dispose(s.st.scene); live.delete(s); }
    put(a, t, pipe.rtA); if (m > 0) put(b, t, pipe.rtB);
    pipe.final({ mixB: m, expo: 1.1, vig: .36, contrast: .14, sat: 1.08, fade: still ? 1 : Math.min(ss(seg(t, 0, .35) + .3), 1 - ss(seg(t, D.duration - .7, D.duration - .05))) });
    const c = caps.find(c => t >= c.t0 && t < c.t1); sub.style.opacity = c ? Math.min(seg(t, c.t0, c.t0 + .12), 1 - seg(t, c.t1 - .1, c.t1)) : 0; if (c && span.textContent !== c.s) span.textContent = c.s;
  }
  return { load, render, get duration() { return D.duration; } };
}
