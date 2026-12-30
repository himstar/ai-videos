// Drawings that sketch themselves: hand-drawn strokes and a pencil that follows them.
// Everything is a plain tween with seeded wobble, so every frame comes out the same however the video is rendered.
// Loaded by template.html, which supplies the timeline (tl), the theme (T), el and esc.
let sketched = new Set();   // shapes an earlier scene already drew; a plan that builds up shows them at once

const NS = 'http://www.w3.org/2000/svg';
const node = (parent, tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.append(e); return e; };
function wobble(text) {
  let a = 2166136261;
  for (const c of text) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return (amount = 1) => { a = Math.imul(a ^ (a >>> 15), 2246822507) ^ 1234567; return (((a >>> 0) % 2001) / 1000 - 1) * amount; };
}
const stroke = (j, x1, y1, x2, y2) => `M${x1 + j(4)} ${y1 + j(4)} Q${(x1 + x2) / 2 + j(8)} ${(y1 + y2) / 2 + j(8)} ${x2 + j(4)} ${y2 + j(4)}`;
const rect = (j, x, y, w, h) => [stroke(j, x - 4, y, x + w + 4, y), stroke(j, x + w, y - 4, x + w, y + h + 4), stroke(j, x + w + 4, y + h, x - 4, y + h), stroke(j, x, y + h + 4, x, y - 4)];
function oval(j, cx, cy, rx, ry) {
  const from = j(3), points = [];
  for (let i = 0; i <= 30; i++) { const a = from + i / 27 * Math.PI * 2; points.push(`${cx + (rx + j(rx * .025)) * Math.cos(a)} ${cy + (ry + j(ry * .025)) * Math.sin(a)}`); }
  return ['M' + points.join(' L')];
}

// the outline of one shape, as the strokes a hand would make. Numbers are on a 1000 x 1000 sheet.
function strokes(j, kind, x, y, w, h) {
  if (kind === 'circle') return oval(j, x + w / 2, y + h / 2, w / 2, h / 2);
  if (kind === 'line' || kind === 'arrow') {
    const out = [stroke(j, x, y, w, h)];   // here w, h are where the line ends
    if (kind === 'arrow') { const a = Math.atan2(h - y, w - x); for (const t of [2.6, -2.6]) out.push(stroke(j, w, h, w + 38 * Math.cos(a + t), h + 38 * Math.sin(a + t))); }
    return out;
  }
  if (kind === 'door') {
    const a = h / 10 * Math.PI / 180, b = a + Math.PI / 2, ex = x + w * Math.cos(a), ey = y + w * Math.sin(a), lx = x + w * Math.cos(b), ly = y + w * Math.sin(b);
    return [stroke(j, x, y, lx, ly), `M${lx} ${ly} A${w} ${w} 0 0 0 ${ex} ${ey}`];
  }
  if (kind === 'stairs') {
    const out = rect(j, x, y, w, h), tall = h >= w, n = Math.max(3, Math.min(9, Math.round((tall ? h : w) / 45)));
    for (let i = 1; i < n; i++) out.push(tall ? stroke(j, x, y + h * i / n, x + w, y + h * i / n) : stroke(j, x + w * i / n, y, x + w * i / n, y + h));
    return out;
  }
  if (kind === 'text') return [];
  return rect(j, x, y, w, h);
}

// draw the strokes one after another between two moments, with the pencil at the tip
function pen(svg, paths, pencil, from, secs) {
  const lengths = paths.map(p => p.getTotalLength() || 1), all = lengths.reduce((a, b) => a + b, 0);
  let at = from;
  paths.forEach((p, i) => {
    const L = lengths[i], d = Math.max(.02, secs * L / all);
    p.style.strokeDasharray = `${L} ${L + 20}`;
    tl.fromTo(p, {strokeDashoffset: L + 6}, {strokeDashoffset: 0, duration: d, ease: 'none'}, at);
    if (pencil) for (let k = 0; k < 3; k++) {
      const a = p.getPointAtLength(L * k / 3), b = p.getPointAtLength(L * (k + 1) / 3);
      tl.fromTo(pencil, {attr: {transform: `translate(${a.x} ${a.y})`}}, {attr: {transform: `translate(${b.x} ${b.y})`}, duration: d / 3, ease: 'none', immediateRender: false}, at + k * d / 3);
    }
    at += d;
  });
}
const pencilShape = svg => {
  const g = node(svg, 'g', {opacity: 0}), tip = node(g, 'g', {transform: 'rotate(40)'});
  node(tip, 'path', {d: 'M0 0 L-14 -36 L14 -36 Z', fill: '#f2cf9b'}); node(tip, 'path', {d: 'M0 0 L-5 -13 L5 -13 Z', fill: '#1f2933'});
  node(tip, 'rect', {x: -14, y: -150, width: 28, height: 114, fill: '#FFC043'}); node(tip, 'rect', {x: -14, y: -172, width: 28, height: 22, rx: 6, fill: '#ff8fa3'});
  return g;
};

// a hand-drawn ring around something, such as an icon
function scribble(parent, size, at, colour) {
  const svg = node(parent, 'svg', {viewBox: '0 0 1000 1000', width: size, height: size, style: 'position:absolute;left:0;top:0;overflow:visible'});
  const paths = [0, 1].map(n => node(svg, 'path', {d: oval(wobble('ring' + n + at), 500, 500, 455 - n * 14, 440 - n * 6)[0], fill: 'none', stroke: colour, 'stroke-width': n ? 6 : 11, 'stroke-linecap': 'round', opacity: n ? .5 : 1}));
  pen(svg, paths, null, at + .15, .9);
}

function sketch(box, s, at, style) {
  const holder = el(box, 'sketch', '', style), size = parseFloat(holder.style.width);
  const svg = node(holder, 'svg', {viewBox: '0 0 1000 1000', width: size, height: size});
  const colour = {plain: T.ink, accent: T.hl, good: T.bright ? '#16803f' : '#22c55e', bad: T.bright ? '#c62b3b' : '#ff5a6a'};
  const halo = T.halo ? T.halo : T.bright ? '#eef6ff' : D.background === 'navy' ? '#00265c' : D.background === 'photo' ? '#0a1020' : base;   // keeps words clear of strokes under them
  const fills = node(svg, 'g', {}), lines = node(svg, 'g', {}), labels = node(svg, 'g', {});

  // when each shape is drawn: at the word that names it, never before the one ahead of it has finished
  const plain = w => String(w).replace(/[.,!?।;:'"“”]/g, '').toLowerCase();
  const shapes = s.shapes, spoken = s.words || [], even = (s.voice || 4) * .8 / shapes.length;
  let free = at + .35;
  const plan = shapes.map((a, i) => {
    const key = [a.kind, a.x, a.y, a.w, a.h, a.label].join('|'), old = sketched.has(key);
    const word = a.cue && spoken.find(w => plain(w.w).includes(plain(a.cue)) || (plain(w.w).length > 3 && plain(a.cue).includes(plain(w.w))));
    const when = word ? at + Math.max(.1, word.t - .25) : a.cue === '' ? free : at + .35 + i * even;
    if (old) return {a, key, old, when: Math.max(at + .2, when), secs: 0};
    const start = Math.max(free, when), secs = Math.min(.9, Math.max(.35, even));
    free = start + secs;
    return {a, key, old, when: start, secs};
  });
  // a long list of shapes must still finish while its scene is on screen
  const last = Math.max(...plan.map(p => p.when + p.secs)), end = at + (s.voice || 4) + .1;
  if (last > end) for (const p of plan) { p.when = at + .2 + (p.when - at - .2) * (end - at - .2) / (last - at - .2); p.secs *= (end - at - .2) / (last - at - .2); }

  const pencil = pencilShape(svg);
  plan.forEach(({a, key, old, when, secs}, i) => {
    sketched.add(key);
    const k = a.kind, x = a.x * 10, y = a.y * 10, w = a.w * 10, h = k === 'door' ? a.h * 10 : a.h * 10, tone = colour[a.tone] || T.ink, j = wobble(key);
    const boxed = k === 'box' || k === 'circle' || k === 'stairs';
    if (boxed && a.tone !== 'plain') {
      const fill = node(fills, k === 'circle' ? 'ellipse' : 'rect', k === 'circle' ? {cx: x + w / 2, cy: y + h / 2, rx: w / 2, ry: h / 2, fill: tone} : {x, y, width: w, height: h, rx: 6, fill: tone});
      tl.fromTo(fill, {attr: {opacity: 0}}, {attr: {opacity: .24}, duration: .4, ease: 'power1.out'}, when + secs * .7);
    }
    const paths = strokes(j, k, x, y, w, h).map(d => node(lines, 'path', {d, fill: 'none', stroke: tone, 'stroke-width': a.tone === 'plain' ? 6 : 9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'}));
    if (paths.length && !old) {
      tl.set(pencil, {attr: {opacity: 1}}, when);
      pen(svg, paths, pencil, when, secs);
      tl.set(pencil, {attr: {opacity: 0}}, when + secs + .02);
    }
    if (!a.label && !a.note) return;
    // words sit in the middle of a shape, or just beside the middle of a line
    const along = k === 'line' || k === 'arrow', upright = along && Math.abs(w - x) < Math.abs(h - y);
    const cx = along ? (x + w) / 2 + (upright ? 26 : 0) : x + (k === 'door' ? 0 : w / 2), cy = along ? (y + h) / 2 - (upright ? 0 : 34) : y + (k === 'door' ? -26 : h / 2);
    const room = along || k === 'door' ? 320 : Math.max(90, w - 26), g = node(labels, 'g', {});
    const rows = [a.label, a.note].filter(Boolean).map((words, n, all) => {
      const t = node(g, 'text', {x: cx, y: cy + (all.length > 1 ? (n ? 30 : -20) : 0), 'text-anchor': upright ? 'start' : 'middle', 'dominant-baseline': 'middle',
        fill: n || a.tone === 'plain' ? T.ink : tone, 'font-size': n ? 38 : 48, 'font-weight': n ? 600 : 800,
        stroke: halo, 'stroke-width': 14, 'stroke-linejoin': 'round', 'paint-order': 'stroke'});
      t.textContent = words; return t;
    });
    const narrow = () => rows.forEach((t, n) => { let z = n ? 38 : 48; t.setAttribute('font-size', z); while (z > 22 && t.getComputedTextLength() > room) t.setAttribute('font-size', z -= 2); });
    narrow(); document.fonts.ready.then(narrow);
    if (!old) tl.fromTo(g, {autoAlpha: 0}, {autoAlpha: 1, duration: .3}, when + secs * .75);
    // the thing being talked about gives one small pulse when its word is said
    if (a.tone === 'accent' && STYLE !== 'calm') tl.fromTo(g, {scale: 1}, {scale: 1.14, svgOrigin: `${cx} ${cy}`, duration: .28, yoyo: true, repeat: 1, ease: 'sine.inOut', immediateRender: false}, when + secs + .1);
  });
}
