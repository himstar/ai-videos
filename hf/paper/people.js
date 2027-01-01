// The people of the stories: jointed, sculpted figures that all face right, and how they act.
import * as THREE from 'three';
import { TAU, lerp, clamp, ss, seg, hash } from './lib.js';
import { INK, CREAM, RED, COLORS, GREY, SKIN, SKIN2, poly, disc, oval, limb, taper, curve, shade, part, joint } from './pen.js';
import { settle, reach, footfall, flex, turn, blink, held, wavy, speech, REST, TOE } from './motion.js';

export const PEOPLE = {
  girl: { h: .054, child: 1, hair: 'braid', wear: 'frock', color: 'red' }, boy: { h: .053, child: 1, hair: 'short', wear: 'shorts', color: 'blue' },
  woman: { h: .068, hair: 'bun', wear: 'sari', color: 'green' }, man: { h: .072, hair: 'short', wear: 'kurta', color: 'blue' },
  old_woman: { h: .063, hair: 'greybun', wear: 'sari', color: 'white', stoop: .2 }, old_man: { h: .067, hair: 'bald', beard: 1, wear: 'kurta', color: 'brown', stoop: .18 },
  farmer: { h: .071, hair: 'turban', wear: 'dhoti', color: 'yellow', moustache: 1 }, postman: { h: .07, hair: 'cap', wear: 'coat', color: 'brown', bag: 1 },
  king: { h: .076, hair: 'crown', wear: 'robe', color: 'purple', beard: 2 }, queen: { h: .072, hair: 'crownbun', wear: 'sari', color: 'pink' },
  sage: { h: .068, hair: 'topknot', wear: 'robe', color: 'orange', beard: 3 }, merchant: { h: .07, hair: 'turban', wear: 'kurta', color: 'green', moustache: 1, belly: 1 },
};
const THIGH = .222, SHIN = .222, ANKLE = .036, HIP = .486, WAIST = .5;
const HEM = { frock: [-.27, .175], sari: [-.455, .14], robe: [-.445, .145], kurta: [-.215, .125], coat: [-.18, .125], dhoti: [-.24, .125], shorts: [-.13, .1] };
const HANDS = { talk: 'open', wave: 'open', give: 'open', joy: 'open', look_up: 'open', pray: 'flat', point: 'point', run: 'fist', work: 'fist' };

export function person(U, who, color, H, doing = 'stand') {
  const K = PEOPLE[who], g = new THREE.Group(), cloth = COLORS[color] || COLORS[K.color], dark = shade(cloth, -.26), trim = K.wear === 'robe' || who === 'queen' ? '#e8b23c' : shade(cloth, .42), u = v => v * H, id = `${who}${cloth}`;
  const kid = K.child, sh = kid ? .19 : .235, headY = kid ? .235 : .282, r = kid ? .122 : .096, bare = ['shorts', 'frock'].includes(K.wear), pale = '#efe6d2', legCol = K.wear === 'dhoti' ? '#e6dcc6' : K.wear === 'kurta' ? '#d9cfba' : bare ? SKIN : '#3a3040', [hem, hw] = HEM[K.wear];
  const root = joint(g, 0, 0, 0);   // moves with the hips
  // legs with a knee and an ankle
  const leg = (z, far) => {
    const c = far ? shade(legCol, -.12) : legCol, w = kid ? .062 : .07, p = joint(root, 0, 0, z), knee = joint(p, 0, u(-THIGH), u(.002)), foot = joint(knee, 0, u(-SHIN), u(.004));
    p.add(part(U, H, .16, .36, 0, -THIGH / 2, x => taper(x, 0, w * 1.16, -THIGH, w * .92, c), { key: id + 'thigh' + far }));
    knee.add(part(U, H, .16, .34, 0, -SHIN / 2, x => { limb(x, [[0, -SHIN * .6], [0, -SHIN]], .044, .04, far ? SKIN2 : SKIN); taper(x, 0, w * .92, -SHIN * (bare ? .95 : .86), bare ? .042 : .062, c, !bare); }, { key: id + 'shin' + far }));
    foot.add(part(U, H, .22, .14, .03, -.008, x => { const s = far ? '#2b1a11' : '#3f281b'; x.fillStyle = s; x.beginPath(); x.moveTo(-.03, .012); x.quadraticCurveTo(-.045, -.03, -.03, -.034); x.lineTo(.085, -.034); x.quadraticCurveTo(.108, -.026, .09, -.008); x.quadraticCurveTo(.05, .01, .026, .02); x.closePath(); x.fill(); }, { key: 'foot' + far })); return { p, knee, foot };
  };
  const legB = leg(u(-.036), 1), legA = leg(u(.014), 0);
  // one garment from the neck to the hem, so that it bends at the waist without a seam
  const body = joint(root, 0, 0, u(.022)), a = K.belly ? .115 : kid ? .078 : .082, s = kid ? .076 : .096, main = K.wear === 'dhoti' ? pale : cloth;
  const wearing = part(U, H, .56, sh - hem + .22, 0, (sh + hem) / 2 + .03, x => {
    limb(x, [[0, sh - .01], [.008, headY + .03]], .054, .054, SKIN2);
    if (K.wear === 'shorts') { x.fillStyle = shade(cloth, -.5); x.beginPath(); x.moveTo(-a, .03); x.lineTo(-hw, hem); x.quadraticCurveTo(0, hem + .02, hw, hem); x.lineTo(a, .03); x.closePath(); x.fill(); }
    const b = K.wear === 'shorts' ? -.035 : hem, w = K.wear === 'shorts' ? a + .008 : hw; x.fillStyle = main; x.beginPath(); x.moveTo(-w, b); x.bezierCurveTo(-w * .86, b * .55, -a * 1.02, -.07, -a, 0); x.bezierCurveTo(-a, sh * .45, -s - .008, sh * .6, -s, sh - .028); x.quadraticCurveTo(-s + .004, sh + .014, -.034, sh + .03); x.quadraticCurveTo(.004, sh + .008, .04, sh + .03); x.quadraticCurveTo(s - .004, sh + .012, s * .97, sh - .03); x.bezierCurveTo(s + (K.belly ? .05 : .006), sh * .55, a + (K.belly ? .05 : .006), sh * .4, a + (K.belly ? .022 : 0), 0); x.bezierCurveTo(a * 1.04, -.07, w * .86, b * .55, w, b); x.quadraticCurveTo(0, b - .028, -w, b); x.closePath(); x.fill();
    if (K.wear !== 'shorts') { x.strokeStyle = trim; x.lineWidth = .017; x.lineCap = 'round'; x.beginPath(); x.moveTo(-hw * .955, hem + .026); x.quadraticCurveTo(0, hem - .003, hw * .955, hem + .026); x.stroke(); }
    if (['sari', 'robe', 'dhoti', 'frock'].includes(K.wear)) { x.strokeStyle = shade(main, -.16); x.lineWidth = .006; for (const k of [-.5, -.12, .28, .6]) { x.beginPath(); x.moveTo(k * a, -.045); x.quadraticCurveTo(k * hw * .8, hem * .5, k * hw * 1.2, hem + .045); x.stroke(); } }
    if (K.wear === 'frock' || K.wear === 'robe' || K.wear === 'dhoti') limb(x, [[-a * .93, .004], [a * .95, .004]], .026, .026, K.wear === 'dhoti' ? '#c8742c' : trim);
    if (K.wear === 'kurta') { curve(x, [.03, sh + .008, .036, sh * .75, .034, sh * .42], .014, trim); for (const y of [.52, .7]) disc(x, .036, sh * y, .006, shade(trim, -.35)); }
    if (K.wear === 'frock') { x.fillStyle = CREAM; for (const q of [-1, 1]) { x.beginPath(); x.moveTo(.008, sh + .012); x.quadraticCurveTo(.05 * q, sh + .03, .07 * q, sh - .006); x.quadraticCurveTo(.03 * q, sh - .03, .008, sh + .012); x.closePath(); x.fill(); } }
    if (K.wear === 'shorts') { for (const y of [.045, .1]) curve(x, [-a * .95, y, 0, y - .012, a, y], .016, trim); }
    if (K.wear === 'sari') { x.fillStyle = dark; x.beginPath(); x.moveTo(.088, -.02); x.quadraticCurveTo(.03, sh * .55, -.05, sh + .022); x.quadraticCurveTo(-.09, sh + .01, -.099, sh - .03); x.quadraticCurveTo(-.05, .05, .02, -.05); x.closePath(); x.fill(); curve(x, [.084, -.024, .034, sh * .5, -.047, sh + .016], .012, trim); }
    if (K.wear === 'robe') curve(x, [-.085, sh - .01, .03, sh * .5, .07, .02], .03, trim); if (K.wear === 'coat') { x.fillStyle = trim; for (const y of [.04, .1, .16]) disc(x, .045, y, .009); limb(x, [[-.05, sh + .012], [.05, sh + .012]], .022, .022, shade(cloth, -.4)); }
    if (K.bag) curve(x, [.05, sh + .005, -.02, .1, -.1, -.03], .02, RED);
  }, { key: id + 'wear', deep: .62 }); body.add(wearing);
  const bend = flex(wearing, H, 0, (sh + hem) / 2 + .03, (o, c) => {
    const x0 = o[0], y0 = o[1], up = ss((y0 + .06) / .13), k = clamp(-y0 / -hem);
    if (y0 < 0) { const f = k * k * (3 - 2 * k), l = lerp(-hw, c.lo, f), h = lerp(hw, c.hi, f), n = clamp((x0 + hw) / (2 * hw), -.2, 1.2); if (!c.lap) o[0] = lerp(x0, lerp(l, h, n), f) + c.sway * Math.pow(k, 1.6) + Math.sin(y0 * 22 + c.t * 2.1) * .004 * k; o[1] = y0 * c.fall; if (c.lap) { o[0] = x0 * (1 + .1 * k) + k * .02; o[1] = Math.max(y0 * .62, -.17); turn(o, .015, -.02, c.lap * ss(k * 1.7)); } o[2] *= 1 + k * .12; }
    else o[2] *= 1 + c.breath * ss(y0 / .1);
    if (up > 0) turn(o, 0, 0, c.bend * up); });
  const top = joint(body, 0, 0, 0), chest = joint(top, 0, 0, 0), armB = joint(chest, u(-.012), u(sh - .012), u(-.05));
  const tail = K.wear === 'sari' ? joint(chest, u(-.078), u(sh - .012), u(.004)) : null; let drape = null;
  if (tail) { const m = part(U, H, .24, .44, -.03, -.17, x => { x.fillStyle = dark; x.beginPath(); x.moveTo(.022, .012); x.quadraticCurveTo(-.012, .022, -.026, -.01); x.quadraticCurveTo(-.05, -.18, -.095, -.33); x.quadraticCurveTo(-.05, -.35, .012, -.325); x.quadraticCurveTo(.004, -.16, .022, .012); x.closePath(); x.fill(); curve(x, [-.092, -.318, -.045, -.338, .01, -.312], .016, trim); }, { key: id + 'tail', deep: .4 }); tail.add(m); drape = flex(m, H, -.03, -.17, (o, q) => turn(o, 0, 0, q * clamp(-o[1] / .3))); }
  const bag = K.bag ? joint(chest, u(-.09), u(.02), u(.05)) : null; if (bag) bag.add(part(U, H, .28, .26, 0, -.06, x => { x.fillStyle = RED; x.beginPath(); x.roundRect(-.1, -.14, .2, .15, .025); x.fill(); poly(x, [[-.1, .005], [.1, .005], [0, -.075]], shade(RED, -.25)); disc(x, 0, -.066, .012, '#e8b23c'); }, { key: id + 'bag' }));
  // arms with an elbow, a wrist and a hand shaped for what it does
  const L = kid ? .142 : .166, arm = (p, far, shape) => {
    const skin = far ? SKIN2 : SKIN, sl = K.wear === 'dhoti' ? (far ? shade(pale, -.14) : pale) : far ? dark : cloth, long = !kid && K.wear !== 'sari' && K.wear !== 'dhoti';
    p.add(part(U, H, .16, .3, 0, -.075, x => { limb(x, [[0, 0], [0, -L]], .05, .046, skin); limb(x, [[0, -.004], [0, -L * (long ? 1 : .52)]], .07, long ? .058 : .068, sl); }, { key: id + 'arm' + far }));
    const e = joint(p, 0, u(-L), u(.005)); e.add(part(U, H, .14, .26, 0, -L * .45, x => { limb(x, [[0, 0], [0, -L * .88]], .046, .036, skin); if (long) { limb(x, [[0, 0], [0, -L * .62]], .058, .054, sl); limb(x, [[-.022, -L * .64], [.022, -L * .64]], .016, .016, trim); } else if (K.wear === 'sari') limb(x, [[-.016, -L * .74], [.016, -L * .74]], .012, .012, '#efb93a'); }, { key: id + 'fore' + far }));
    const wr = joint(e, 0, u(-L * .9), u(.005)); wr.add(part(U, H, .2, .2, .01, -.035, x => {
      const f = (pts, w = .015) => limb(x, pts, w, w * .86, skin);
      if (shape === 'open') { f([[.014, -.018], [.04, -.03], [.046, -.044]], .017); for (const [q, l] of [[-.36, .036], [-.12, .044], [.12, .044], [.36, .036]]) f([[Math.sin(q) * .02, -.03], [Math.sin(q) * (.03 + l), -.026 - Math.cos(q) * l]]); oval(x, 0, -.024, .024, .027, skin); }
      else if (shape === 'flat') { f([[-.008, -.02], [-.004, -.082]]); f([[.008, -.02], [.008, -.084]]); f([[.016, -.014], [.026, -.044]]); oval(x, 0, -.026, .02, .03, skin); }
      else if (shape === 'point') { f([[.002, -.03], [.004, -.092]], .015); f([[.014, -.02], [.032, -.034]], .016); oval(x, 0, -.028, .024, .025, skin); for (const y of [-.03, -.042]) oval(x, .015, y, .012, .008, skin); }
      else { f([[.012, -.016], [.03, -.03], [.026, -.046]], .017); for (const q of [-.012, .002, .016]) f([[q, -.032], [q * 1.1 + .005, -.054], [q + .013, -.064]], .0155); oval(x, 0, -.026, .024, shape === 'fist' ? .028 : .027, skin); }
    }, { key: 'hand' + far + (shape || 'rest') })); const hand = joint(wr, u(.006), u(-.036), u(.022)); return { p, e, wr, hand };
  };
  const shape = HANDS[doing], B = arm(armB, 1, shape), F = arm(joint(chest, u(.014), u(sh - .016), u(kid ? .066 : .062)), 0, shape);
  // the head, turned a little to us
  const neck = joint(chest, u(.006), u(headY), u(.006)), head = joint(neck, 0, 0, 0), y = r * 1.06, hair = K.hair === 'greybun' ? GREY : INK;
  const skull = part(U, H, r * 5.6, r * 5.8, 0, r * .9, x => {
    if (/bun/.test(K.hair)) disc(x, -r * 1.12, y - r * .05, r * .46, hair); if (['short', 'braid', 'bun', 'greybun', 'crownbun', 'cap'].includes(K.hair)) oval(x, -r * .2, y + r * .1, r * 1.02, r * 1.02, hair);
    x.fillStyle = SKIN; x.beginPath(); x.moveTo(-r * .72, y + r * .3); x.bezierCurveTo(-r * .72, y + r * 1.25, r * 1.0, y + r * 1.25, r * 1.0, y + r * .15); x.bezierCurveTo(r * 1.02, y - r * .5, r * .85, y - r * .92, r * .4, y - r * .98); x.bezierCurveTo(-r * .2, y - r * 1.0, -r * .74, y - r * .6, -r * .72, y + r * .3); x.closePath(); x.fill();
    oval(x, -r * .04, y - r * .36, r * .19, r * .13, '#b5684a'); oval(x, r * .9, y - r * .34, r * .09, r * .12, '#b5684a'); oval(x, r * .57, y - r * .2, r * .14, r * .115, shade(SKIN, -.09));
    if (K.beard === 3) { x.fillStyle = CREAM; x.beginPath(); x.moveTo(-r * .62, y - r * .1); x.quadraticCurveTo(-r * .3, y - r * 1.5, r * .3, y - r * 2.3); x.quadraticCurveTo(r * .55, y - r * 2.45, r * .72, y - r * 2.2); x.quadraticCurveTo(r * 1.15, y - r * 1.2, r * 1.0, y - r * .3); x.quadraticCurveTo(r * .55, y - r * .42, r * .16, y - r * .36); x.quadraticCurveTo(-r * .3, y - r * .4, -r * .62, y - r * .1); x.closePath(); x.fill(); }
    if (K.beard === 1 || K.beard === 2) { x.fillStyle = K.beard === 1 ? CREAM : '#33242a'; x.beginPath(); x.moveTo(-r * .68, y - r * .02); x.quadraticCurveTo(-r * .55, y - r * 1.15, r * .4, y - r * 1.36); x.quadraticCurveTo(r * 1.0, y - r * 1.2, r * 1.02, y - r * .26); x.quadraticCurveTo(r * .55, y - r * .44, r * .14, y - r * .36); x.quadraticCurveTo(-r * .36, y - r * .5, -r * .68, y - r * .02); x.closePath(); x.fill(); }
    if (['short', 'braid', 'bun', 'greybun', 'crownbun'].includes(K.hair)) { x.fillStyle = hair; x.beginPath(); x.moveTo(r * 1.02, y + r * .3); x.bezierCurveTo(r * 1.1, y + r * .95, r * .55, y + r * 1.34, -r * .15, y + r * 1.28); x.bezierCurveTo(-r * 1.0, y + r * 1.24, -r * 1.38, y + r * .4, -r * 1.16, y - r * .3); x.quadraticCurveTo(-r * 1.0, y - r * .72, -r * .62, y - r * (K.hair === 'short' ? .5 : .78)); x.quadraticCurveTo(-r * .72, y - r * .1, -r * .5, y + r * .22); x.quadraticCurveTo(-r * .3, y + r * .5, r * (K.hair === 'short' ? -.1 : .2), y + r * .74); x.quadraticCurveTo(r * .75, y + r * .62, r * 1.02, y + r * .3); x.closePath(); x.fill(); if (/bun|braid/.test(K.hair)) { x.strokeStyle = shade(hair, .16); x.lineWidth = r * .035; x.beginPath(); x.moveTo(r * .2, y + r * .76); x.quadraticCurveTo(-r * .1, y + r * 1.05, -r * .5, y + r * 1.12); x.stroke(); } }
    if (K.hair === 'bald') { x.fillStyle = GREY; x.beginPath(); x.moveTo(-r * .55, y + r * .25); x.quadraticCurveTo(-r * .56, y - r * .3, -r * .62, y - r * .55); x.quadraticCurveTo(-r * 1.2, y - r * .3, -r * 1.04, y + r * .35); x.quadraticCurveTo(-r * .8, y + r * .6, -r * .55, y + r * .25); x.closePath(); x.fill(); }
    if (K.hair === 'turban') { oval(x, -r * .02, y + r * .72, r * 1.2, r * .66, cloth, .1); for (const k of [.2, .55, .9]) curve(x, [-r * 1.05, y + r * (.35 + k * .4), 0, y + r * (.5 + k), r * 1.12, y + r * (.6 + k * .3)], r * .07, shade(cloth, -.25)); disc(x, r * .55, y + r * .86, r * .17, '#e8b23c'); }
    if (K.hair === 'cap') { x.fillStyle = cloth; x.beginPath(); x.ellipse(-r * .06, y + r * .46, r * 1.14, r * .86, 0, 0, Math.PI); x.fill(); x.beginPath(); x.roundRect(-r * 1.2, y + r * .36, r * 2.5, r * .26, r * .12); x.fillStyle = shade(cloth, -.35); x.fill(); disc(x, r * .35, y + r * .86, r * .13, '#e8b23c'); }
    if (/crown/.test(K.hair)) { poly(x, [[-r * .95, y + r * .62], [-r * 1.02, y + r * 1.5], [-r * .5, y + r * 1.12], [0, y + r * 1.8], [r * .5, y + r * 1.12], [r * 1.0, y + r * 1.5], [r * .98, y + r * .62]], '#efb93a'); disc(x, 0, y + r * .92, r * .13, RED); for (const q of [-.55, .55]) disc(x, r * q, y + r * .88, r * .08, '#2f8455'); if (K.hair === 'crown') { x.fillStyle = '#33242a'; x.beginPath(); x.moveTo(-r * .56, y + r * .62); x.quadraticCurveTo(-r * .54, y, -r * .66, y - r * .3); x.quadraticCurveTo(-r * 1.14, y - r * .2, -r * .98, y + r * .62); x.closePath(); x.fill(); } }
    if (K.hair === 'topknot') { x.fillStyle = GREY; x.beginPath(); x.moveTo(r * .98, y + r * .4); x.bezierCurveTo(r * .9, y + r * 1.3, -r * 1.2, y + r * 1.5, -r * 1.1, y - r * .1); x.quadraticCurveTo(-r * .9, y - r * .4, -r * .62, y - r * .2); x.quadraticCurveTo(-r * .5, y + r * .7, r * .98, y + r * .4); x.closePath(); x.fill(); disc(x, -r * .1, y + r * 1.35, r * .36, GREY); }
    oval(x, -r * .6, y - r * .12, r * .15, r * .24, SKIN); oval(x, -r * .59, y - r * .12, r * .07, r * .13, SKIN2); if (/bun|braid/.test(K.hair)) disc(x, -r * .6, y - r * .42, r * .085, '#efb93a');
  }, { key: id + 'head', deep: .8 }); head.add(skull);
  // parts of the face sit on the surface of the head and lean with it
  const on = (fx, fy, lift = .002) => { const cy0 = r * .9, z = (a, b) => skull.userData.top(a * H, (b - cy0) * H) / H, e = r * .1, X = fx * r, Y = y + fy * r, h = z(X, Y), q = joint(head, u(X), u(Y), u(h + lift)); q.rotation.set(clamp(Math.atan((z(X, Y + e) - z(X, Y - e)) / (2 * e)), -.6, .6) * -1, -clamp(Math.atan((z(X + e, Y) - z(X - e, Y)) / (2 * e)), -.8, .8), 0); return q; };
  const eye = (fx, fy, w, h, n) => { const q = on(fx, fy), W = r * w, h_ = r * h, ball = part(U, H, W * 2.6, h_ * 2.6, 0, 0, x => oval(x, 0, 0, W, h_, '#fbf6ec'), { key: `eye${n}${kid}`, deep: .3, shadow: false }), iris = joint(q, 0, 0, u(.0055)), lid = joint(q, 0, u(h_ * 1.05), u(.009)); q.add(ball);
    iris.add(part(U, H, W * 2.4, h_ * 2.4, 0, 0, x => { oval(x, 0, 0, W * .66, h_ * .66, '#4a2a18'); oval(x, 0, 0, W * .4, h_ * .42, '#140c0a'); disc(x, W * .2, h_ * .26, W * .2, '#ffffff'); }, { key: `iris${n}${kid}`, deep: .2, shadow: false }));
    lid.add(part(U, H, W * 2.8, h_ * 2.8, 0, -h_ * 1.05, x => { oval(x, 0, -h_ * 1.08, W * 1.13, h_ * 1.1, '#2a1712'); oval(x, 0, -h_ * .95, W * 1.13, h_ * 1.06, shade(SKIN, -.06)); }, { key: `lid${n}${kid}`, deep: .35, shadow: false })); return { iris, lid, W, h: h_ }; };
  const eyes = [eye(.2, .04, .185, .235, 0), eye(.75, .05, .135, .225, 1)], brows = [[.19, .42, .22], [.76, .42, .15]].map(([fx, fy, w], n) => { const q = on(fx, fy, .004); q.add(part(U, H, r * .7, r * .4, 0, 0, x => curve(x, [-r * w, -r * .03, 0, r * .08, r * w, -r * .03], r * .085, K.hair === 'bald' || K.hair === 'greybun' || K.hair === 'topknot' ? '#8d8894' : INK), { key: `brow${n}${kid}${K.hair}`, deep: .5, shadow: false })); return { q, y: q.position.y, a: q.rotation.z }; });
  if (K.moustache) on(.55, -.38, .004).add(part(U, H, r * 1.3, r * .6, 0, 0, x => { for (const q of [-1, 1]) { x.fillStyle = '#33242a'; x.beginPath(); x.moveTo(0, r * .05); x.quadraticCurveTo(q * r * .2, r * .1, q * r * .4, r * .06); x.quadraticCurveTo(q * r * .24, -r * .12, 0, -r * .05); x.closePath(); x.fill(); } }, { key: 'tache', deep: .5, shadow: false }));
  const lips = on(.5, K.moustache || K.beard ? -.58 : -.54, .005), line = joint(lips, 0, 0, 0), gape = joint(lips, 0, 0, u(.001));
  line.add(part(U, H, r * 1.0, r * .6, 0, 0, x => curve(x, [-r * .21, r * .06, 0, -r * .1, r * .2, r * .06], r * .07, '#7c3228'), { key: 'line' + kid, deep: .4, shadow: false }));
  gape.add(part(U, H, r * .9, r * .9, 0, 0, x => { x.fillStyle = '#8f3d30'; x.beginPath(); x.ellipse(0, 0, r * .21, r * .235, 0, 0, TAU); x.fill(); oval(x, 0, 0, r * .165, r * .19, '#3a1012'); oval(x, 0, -r * .1, r * .11, r * .075, '#c9574c'); }, { key: 'gape' + kid, deep: .16, shadow: false }));
  const braid = K.hair === 'braid' ? joint(head, u(-r * .98), u(y - r * .3), u(.012)) : null; let plait = null;
  if (braid) { const m = part(U, H, .22, .4, -.02, -.12, x => { for (let i = 0; i < 6; i++) oval(x, -.012 - i * .002 + (i % 2 ? .006 : -.004), -i * .032, .028 - i * .001, .024, INK, i % 2 ? .5 : -.5); poly(x, [[-.02, -.185], [-.066, -.158], [-.066, -.212]], RED); poly(x, [[-.02, -.185], [.026, -.158], [.026, -.212]], RED); disc(x, -.02, -.185, .013, shade(RED, -.2)); limb(x, [[-.02, -.198], [-.024, -.24]], .034, .012, INK); }, { key: id + 'braid' }); braid.add(m); plait = flex(m, H, -.02, -.12, (o, q) => turn(o, 0, 0, q * clamp(-o[1] / .2))); }
  g.userData = { human: 1, H, K, stoop: K.stoop || 0, root, body, top, chest, head, neck, legA, legB, A: F, B, L, bend, drape, tail, bag, braid, plait, eyes, brows, line, gape, hem, hw, seed: Object.keys(PEOPLE).indexOf(who) + 1, w: .5 * H }; return g;
}

// —— acting ——
const GESTURES = [{ a1: .78, a2: 1.3, a3: .5, b1: .05, b2: .35, bend: .05 }, { a1: .55, a2: 1.45, a3: .6, b1: .7, b2: 1.35, b3: .6, bend: .02 }, { a1: .42, a2: 2.15, a3: .35, b1: 0, b2: .3, bend: -.03 }, { a1: 1.15, a2: 1.05, a3: -.1, b1: -.05, b2: .3, bend: .08 }, { a1: 1.2, a2: .4, a3: .5, b1: .35, b2: .9, bend: .04 }];
const swap = p => { const q = { ...p }; for (const k of ['1', '2', '3']) { q['a' + k] = p['b' + k]; q['b' + k] = p['a' + k]; } return q; };

// Where the body wants to be at time t. The springs in motion.js turn these poses into movement.
function wish(d, c, t) {
  const { doing, ph } = c, s = c.seed, P = { ...REST }, u = t - c.at, shift = ss((Math.sin((t + ph * 3) * 1.05) + .35) / .7) * 2 - 1, on = u > 0, talk = c.say && speech(c.say, t);
  Object.assign(P, { px: .014 + .018 * shift, bend: -.02 * shift, tilt: .028 * shift, a1: .1 - .045 * shift, b1: -.05 - .045 * shift, yaw: .1 * held(t, 1.9, s), head: .035 * held(t, 1.6, s + 3), gx: .18 + .3 * held(t, 1.35, s + 5), gy: .12 * held(t, 1.35, s + 8) });
  const still = ['sit', 'pray', 'sleep'].includes(doing); if (!on && !still) return P;
  if (doing === 'wave') { const f = u % 3.4; if (f < .16) Object.assign(P, { a1: -.12, a2: .7, bend: .05 }); else if (f < 2.35) Object.assign(P, { a1: 2.42, a2: .62, a3: 0, bend: -.05, head: .07, yaw: -.12, mood: 1, brow: .5, px: .018 }); else Object.assign(P, { a1: .35, a2: 1.0, mood: .9, yaw: -.05 }); }
  else if (doing === 'point') { const f = u % 4.4, look = { yaw: .22, gx: .7, brow: .35, mood: .45, bend: .07, px: .022, b1: -.18, b2: .5 }; Object.assign(P, look, u < .2 ? { a1: .25, a2: 2.0, a3: .2, bend: -.04 } : f > 1.7 && f < 1.95 ? { a1: 1.2, a2: .75, a3: .1 } : { a1: 1.5, a2: .06, a3: .02 }); if (f > 2.7 && f < 3.6) Object.assign(P, { yaw: -.2, gx: -.2 }); }
  else if (doing === 'work') { if (c.tool) { const f = (u % 1.55) / 1.55; Object.assign(P, f < .46 ? { a1: 2.3, a2: .75, b1: 2.0, b2: .95, bend: -.04, py: .004 } : f < .72 ? { a1: .85, a2: .25, b1: .75, b2: .4, bend: .52, py: -.03 } : { a1: 1.0, a2: .5, b1: .9, b2: .6, bend: .42, py: -.02 }, { mood: .1, brow: -.35, gy: -.5, yaw: .1, head: .1, step: .07 }); }
    else { const f = (u % 6.2), k = Math.sin(u * 5.2); Object.assign(P, f > 4.7 ? { bend: .02, a1: 1.05, a2: 2.25, a3: -.3, head: -.08, lid: .5, b1: .35, b2: 1.5, mood: .3 } : { bend: .6 + .05 * k, a1: 1.02 + .24 * k, a2: .42 - .16 * k, a3: -.2, b1: .98 - .24 * k, b2: .5 + .16 * k, b3: -.2, py: -.035 + .006 * k, head: .06, gy: -.7, gx: .4, mood: .35, step: .05, yaw: .1 }); } }
  else if (doing === 'sad') { const f = u % 5.2; Object.assign(P, { bend: .17, head: -.4, yaw: .05, a1: .1, a2: .1, b1: .04, b2: .1, py: -.012, lid: .5, brow: -1, mood: -1, gy: -.7, gx: .15, px: .014 }); if (f < .7) Object.assign(P, { bend: .06, head: -.26, py: 0 }); else if (f > 2.3 && f < 3.9) Object.assign(P, { b1: 1.05 + .08 * Math.sin(u * 9), b2: 2.35, b3: .3, head: -.46, lid: .95 }); }
  else if (doing === 'joy') { const f = u % 1.9, arms = { a1: 2.75, a2: .35, b1: 2.5, b2: .5 }; Object.assign(P, { mood: 1, brow: 1, head: .12, yaw: -.12 }, f < .24 ? { py: -.085, bend: .2, a1: -.55, a2: .7, b1: -.7, b2: .6, head: 0 } : f < .7 ? { ...arms, bend: -.08 } : f < .86 ? { ...arms, a1: 2.2, b1: 2.0, a2: .9, b2: 1.0, py: -.06, bend: .1 } : f < 1.4 ? { ...arms, a1: 2.5, a2: .8 + .4 * Math.sin(u * 13), b2: .9 - .4 * Math.sin(u * 13), bend: -.03 } : { a1: 1.0, a2: 1.6, b1: .9, b2: 1.6 }); }
  else if (doing === 'talk') { if (c.turn(t)) { const g = GESTURES[(talk.group * 2 + s) % GESTURES.length]; if (talk.on || t < c.say.start + c.say.voice) Object.assign(P, g, { a2: g.a2 + .3 * talk.beat, a3: (g.a3 || 0) - .3 * talk.beat, head: .03 - .09 * talk.beat, brow: .25 + .6 * talk.beat, mood: .7, yaw: talk.group % 3 === 1 ? -.24 : .06, gx: talk.group % 3 === 1 ? -.1 : .35 }); else Object.assign(P, { a1: .32, a2: 1.05, b1: .2, b2: .95, mood: .8 }); } else listen(P, t, s); }
  else if (doing === 'pray') { const f = u % 5; Object.assign(P, { a1: .5, a2: 1.98, a3: .42, b1: .55, b2: 1.92, b3: .42, bend: f > 1.4 && f < 3.4 ? .42 : .07, head: f > 1.4 && f < 3.4 ? -.2 : -.08, lid: 1, brow: .2, mood: .5, px: 0, yaw: 0 }); }
  else if (doing === 'sit') { Object.assign(P, { px: 0, bend: .05 + .03 * shift, a1: .62, a2: .75, a3: .1, b1: .5, b2: .85, head: .05 * held(t, 1.9, s + 2), mood: .7 }); const f = (u + ph) % 5.4; if (f > 2 && f < 3.6) Object.assign(P, { a1: .72, a2: 1.45, a3: .4, brow: .5 }); }
  else if (doing === 'look_up') { Object.assign(P, { head: .36, bend: -.09, yaw: .1, gy: .75, gx: .5, brow: .9, mood: .7, a1: .05, a2: .2, px: .002 }); if (u % 5 > .35 && u % 5 < 2.7) Object.assign(P, { b1: 2.05, b2: 1.35, b3: .75 }); if (u % 5 > 3.3) P.yaw = -.12; }
  else if (doing === 'give') { const f = u % 3.8; Object.assign(P, u < .22 ? { a1: .45, a2: 1.9, b1: .4, b2: 1.9, bend: -.02 } : { a1: 1.12, a2: .5, a3: .75, b1: .95, b2: .75, b3: .7, bend: .15, px: .03, head: f > 1.6 && f < 1.95 ? -.14 : .02 }, { mood: .95, brow: .35, step: .09, gx: .5, yaw: .05 }); }
  else if (doing === 'sleep') Object.assign(P, { bend: 0, head: -.08, a1: .16, a2: .5, b1: .06, b2: .16, lid: 1, brow: 0, mood: .55, px: 0, yaw: 0 });
  else if (doing === 'walk' || doing === 'run') Object.assign(P, { px: 0, mood: .75, gx: .4 }); else if (c.hears) listen(P, t, s);
  if (c.item && !['walk', 'run', 'pray', 'sleep'].includes(doing) && !(doing === 'work' && c.tool)) { const q = ['wave', 'point', 'talk', 'work'].includes(doing) ? swap(P) : P; Object.assign(P, q, doing === 'give' ? {} : c.item === 'stick' ? {} : c.item === 'lantern' ? { a1: .8, a2: .62, a3: 0 } : { a1: .42 + .04 * shift, a2: 1.25, a3: .1 }); }
  return P;
}
function listen(P, t, s) { const k = (t + s * .7) % 2.6; Object.assign(P, { head: k < .22 ? -.13 : k < .42 ? .03 : k < .6 ? -.08 : .02, brow: .3, mood: .75, gx: .45, yaw: .05, a1: .28, a2: .95, b1: .2, b2: .9 }); }

// c: { doing, at, ph, seed, dist (steps walked, in heights), go (0-1 how fast), item, tool, say, turn, hears }
export function perform(g, c, t) {
  const d = g.userData, { H, K } = d, u = v => v * H, S = settle(q => wish(d, c, q), t), { doing } = c, walk = doing === 'walk' || doing === 'run', run = doing === 'run', long = ['sari', 'robe'].includes(K.wear), L = run ? 1.05 : long ? .5 : d.stoop ? .54 : .66;
  let hip = HIP - .012 + S.py, hx = S.px, lift = 0, fa = [-.03, 0, 0], fb = [.055 + S.step, 0, 0], sway = 0, bob = 0, laid = 0, lap = 0, twist = 0, fold = null; g.rotation.z = 0;
  const still = !walk && !['sit', 'pray', 'sleep', 'joy'].includes(doing); d.air = d.over = 0;
  if (still) { const m = clamp((S.px - .014) / .015, -1, 1), q = Math.abs(m) * .34, F = m > 0 ? fa : fb; F[0] += TOE * (1 - Math.cos(q)); F[1] = TOE * Math.sin(q); F[2] = -q; hip -= .005 + .004 * Math.abs(m); d.over = u(hx); }   // the free heel lifts and that knee softens
  const go = walk ? c.go : 0, f = (c.dist - c.end) / L + .3, w = TAU * f;
  if (walk) { const A = footfall(f, L, run), B = footfall(f + .5, L, run), k = ss(go * 2.2); fa = fa.map((v, i) => lerp(i ? v : 0, A[i], k)); fb = fb.map((v, i) => lerp(i ? v : .05, B[i], k)); const th = w - TAU * .3, up = Math.cos(2 * th - (run ? 0 : .38)); hip = HIP - .012 + k * (run ? -.046 - .03 * up : -.025 + .021 * up); hx -= k * (run ? .008 : .013) * Math.sin(2 * th); bob = -Math.sin(2 * (w - TAU * .3)) * k; if (run) lift = k * .035 * Math.max(0, -up); fa[1] += lift; fb[1] += lift; hip += lift * .6;
    // each arm hangs from the shoulder like a pendulum: opposite its leg, further forward than back, the elbow and then the hand trailing
    const sw = (run ? .85 : K.child ? .56 : .5) * (d.stoop ? .62 : 1) * (1 + .07 * Math.sin(w * .37 + c.seed)), swing = (side, near) => { const q = lag => side * Math.cos(w - lag), v = q(.3), o = sw * near; return run ? [.06 + o * v, 1.45 + .3 * q(.75), .08 + .2 * q(1.2)] : [-.02 + o * (v + .22 * (v * v - .5)), .16 + .5 * (near * .5 + .5) * ss((q(.7) + .55) / 1.55), .04 - .2 * Math.sin(w - .9) * side]; };
    const [a1, a2, a3] = swing(-1, 1), [b1, b2, b3] = swing(1, .9); S.a1 = lerp(S.a1, a1, go); S.a2 = lerp(S.a2, a2, go); S.a3 = lerp(S.a3, a3, go); S.b1 = lerp(S.b1, b1, go); S.b2 = lerp(S.b2, b2, go); S.b3 = lerp(S.b3, b3, go);
    if (c.rest > 0) { const q = Math.exp(-2.6 * c.rest), o = q * Math.sin(5.6 * c.rest); S.a1 += .2 * o; S.b1 += .16 * o; S.a2 += .14 * q * Math.sin(5.6 * c.rest - .7); hx += .016 * o; S.bend += .04 * o; }   // on stopping, the weight rocks forward and the arms swing out
    S.bend += go * ((run ? .2 : .05) + (run ? .018 : .026) * Math.sin(2 * w + .6)); S.head += go * ((run ? .1 : .02) - .03 * Math.sin(2 * w + .1)); twist = go * (run ? .2 : .17) * Math.cos(w - .2); d.air = lift; d.over = u(hx); sway = -go * (run ? .06 : .03) + .012 * go * Math.sin(2 * w - .8); }
  if (doing === 'joy' && t > c.at) { const q = (t - c.at) % 1.9, v = seg(q, .24, .72), j = 4 * v * (1 - v) * .13; lift = d.air = j; hip += j; const air = ss(j / .05); fa = [fa[0] - .02 * air, j * .86, -.6 * air]; fb = [fb[0], j * .93 + .02 * air, -.45 * air]; sway = -.02 * air; if (!v || v === 1) hip -= .0; }
  if (doing === 'wave' && t > c.at) { const q = (t - c.at) % 3.4, e = ss((q - .42) / .3) * (1 - ss((q - 2.0) / .4)), k = c.item ? 'b' : 'a', o = Math.sin(q * 10.5); S[k + '2'] += .36 * e * o; S[k + '3'] += .42 * e * Math.sin(q * 10.5 - .9); S.bend += .012 * e * o; }
  if (doing === 'sit') { hip = .075; hx = 0; lap = 1.28; fold = [[1.2, -2.2, .7], [1.5, -2.1, .4]]; } if (doing === 'pray') { hip = THIGH + .03; hx = 0; fold = [[.1, -1.66, -.35], [-.02, -1.56, -.4]]; }
  if (doing === 'sleep') { laid = 1; hip = HIP; hx = 0; g.rotation.z = Math.PI / 2; S.bend = -d.stoop; fold = [[.22, -.4, -.3], [.1, -.2, -.3]]; }
  // hips, legs and feet: feet stay where they stand
  const by = WAIST - HIP; d.root.position.set(u(hx), u(hip), 0); d.body.position.set(0, u(by), d.body.position.z);
  for (const [leg, F, q] of [[d.legA, fa, 0], [d.legB, fb, 1]]) { const [th, kn, ft] = fold ? fold[q] : (([a, b]) => [a, b, F[2] - a - b])(reach(F[0] - hx, ANKLE + F[1] - hip, THIGH, SHIN)); leg.p.rotation.z = th; leg.knee.rotation.z = kn; leg.foot.rotation.z = ft; }
  const lean = -S.bend - d.stoop * (laid ? 0 : 1), breath = .035 * Math.sin(t * 1.9 + c.ph) + (doing === 'sleep' ? .05 * Math.sin(t * 1.5) : 0);
  d.top.rotation.z = lean; d.chest.rotation.y = twist; d.chest.position.y = u(.0025 * Math.sin(t * 1.9 + c.ph));
  // cloth: the hem goes with the knees and feet and swings behind
  const at = (F, leg) => { const th = leg.p.rotation.z, k = th + leg.knee.rotation.z, y = -d.hem - by; return y <= THIGH ? Math.sin(th) * y : Math.sin(th) * THIGH + Math.sin(k) * (y - THIGH); }, xs = laid ? [0, 0] : [at(fa, d.legA), at(fb, d.legB)], air = wavy(t, .23, c.seed) * .005;
  d.bend({ t, bend: lean, lo: Math.min(-d.hw, Math.min(...xs) - .058), hi: Math.max(d.hw, Math.max(...xs) + .058), sway: sway + air, lap, fall: laid ? 1 : Math.min(1, (hip + by - .022) / -d.hem), breath });
  const hang = -(lean + g.rotation.z); if (d.drape) d.drape(laid ? 0 : hang * .8 + sway * 4 + air * 7 + .05 * bob); if (d.bag) d.bag.rotation.z = hang * .8 + sway * 2 + .1 * Math.sin(2 * w - .6) * go;
  // head, hair and face
  const look = S.head + d.stoop * .75 - lean * .15; d.neck.rotation.z = look; d.head.rotation.z = S.tilt; d.head.rotation.y = clamp(S.yaw, -.3, .3) - twist * .5; if (d.plait) { d.braid.rotation.z = laid ? 0 : -(lean + look + S.tilt) * .8; d.plait(laid ? -.3 : sway * 5 + air * 8 + .16 * go * Math.sin(2 * w - 1.2) - S.yaw * .5 - lift * 3); }
  const lidded = Math.max(clamp(S.lid), S.lid > .85 ? 0 : blink(t, c.seed)), smile = S.mood > .85 ? .14 : 0; d.eyes.forEach((e, n) => { e.lid.scale.y = lerp(.16 + smile + Math.max(0, -S.brow) * .08, 1, lidded); e.iris.position.x = u(e.W * .3 * clamp(S.gx, -1, 1)); e.iris.position.y = u(e.h * .26 * clamp(S.gy, -1, 1) - e.h * .06); d.brows[n].q.position.y = d.brows[n].y + u(.013 * S.brow * (S.brow < 0 ? .3 : 1) - .005 * lidded); d.brows[n].q.rotation.z = (n ? -1 : 1) * (S.brow < -.6 ? .42 : S.brow < 0 ? -.3 * S.brow * -1 : 0); });
  let open = 0, wide = .5; if (doing === 'talk' && c.say && c.turn(t)) { for (const q of [-.03, 0, .03]) open += speech(c.say, t + q).open / 3; wide = speech(c.say, t).wide; } else if (doing === 'joy') open = .75; else if (S.mood > .93 && doing === 'wave') open = .42; if (doing === 'sleep') open = .12 + .1 * Math.sin(t * 1.5);
  d.gape.visible = open > .1; d.line.visible = !d.gape.visible; d.gape.scale.set(.75 + .4 * wide - .15 * open, .2 + .8 * open, 1); d.line.scale.y = Math.abs(S.mood) < .3 ? .3 * (Math.sign(S.mood) || 1) : S.mood; d.line.scale.x = .85 + .25 * Math.max(0, S.mood);
  // arms
  const arm = (A, a, b, h) => { A.p.rotation.z = a; A.e.rotation.z = b; A.wr.rotation.z = h; }; if (c.item === 'stick' && !['pray', 'sleep', 'run'].includes(doing) && !(doing === 'work')) { const q = footfall(f + .5, L * .55, false), k = ss(go * 2.2), X = .15 + k * q[0] - hx, Y = .57 + k * q[1] * .7 - (hip + by), c0 = Math.cos(-lean), s0 = Math.sin(-lean), rx = X * c0 - Y * s0 - .014, ry = X * s0 + Y * c0 - ((K.child ? .19 : .235) - .016), [m, n] = reach(rx, ry + .02, d.L, d.L * .9 + .036, -1); S.a1 = m; S.a2 = n; S.a3 = 0; }
  else if (c.item && walk) { if (c.item === 'lantern') { S.a1 = .62 + .05 * go * Math.sin(w); S.a2 = .7; } else { S.a1 = .42 + .03 * go * Math.sin(2 * w); S.a2 = 1.25; } S.a3 = 0; }
  arm(d.A, S.a1 - lean * .55, S.a2, S.a3); arm(d.B, S.b1 - lean * .55, S.b2, S.b3); if (c.item === 'stick' && !['pray', 'sleep', 'run', 'work'].includes(doing)) d.A.p.rotation.z = S.a1;
  // what is held stays upright; a tool swings with the arm
  const sum = d.A.p.rotation.z + d.A.e.rotation.z + d.A.wr.rotation.z + lean + g.rotation.z; d.grip = c.tool ? -1.35 : -sum + (c.item === 'lantern' ? .1 * Math.sin(t * 2.2) + .12 * go * Math.sin(2 * w - 1) : c.item === 'stick' ? .12 * go * Math.sin(w + 2.6) : 0);
  return laid ? H * .09 : 0;
}
