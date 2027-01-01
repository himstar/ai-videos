// The drawn looks: one sheet with a panel per scene, drawn as the voice speaks. looks.js says what each look is made of.
// Everything is drawn from the timeline, so any frame can be rendered on its own. Used by template.html.
const Drawn = (() => {
const PH = 1150;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eo = t => 1 - Math.pow(1 - t, 3);
const rnd = seed => { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const images = new Map(), papers = new Map();
let current = null;

function image(url, holder) {
  if (!url) return null;
  if (!images.has(url)) { const im = new Image(); im.onload = () => current?.(); im.src = url; images.set(url, im); }
  const im = images.get(url);
  if (holder) { const tag = im.cloneNode(); tag.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0'; holder.append(tag); }   // the page waits for it before the first frame
  return im;
}

mount.ready = () => Promise.all([...images.values()].map(im => im.decode().catch(() => {})));   // every picture is ready to draw
return mount;
function mount(D, root, W, H) {
  const S = D.scenes, n = S.length, wide = W > H, PW = wide ? 1840 : 1000;
  const T = DRAWN[D.style] || DRAWN.blueprint;
  const spans = s => wide && !!(s && (s.type === 'photo' ? s.photo : s.pic));   // this scene's picture takes the whole width
  // a reel stacks heading over drawing; widescreen puts them side by side, and a screenshot goes across the whole width
  const FULL = {x: 0, y: 0, k: 1}, HEAD_AT = wide ? {x: 40, y: 260, k: .88} : FULL, ART_AT = wide ? {x: 870, y: -195 + (T.wideDy || 0), k: 1} : FULL, END_AT = wide ? {x: 420, y: -200, k: 1} : FULL;
  const FRAME = wide ? [26, 90, 1788, 860] : [26, 24, 948, 1106];
  let ZONE = FULL;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.style.cssText = 'position:absolute;left:0;top:0'; root.append(cv);
  for (const w of [400, 700]) { const s = document.createElement('span'); s.style.cssText = `position:absolute;opacity:0;font:${w} 20px Kalam`; s.textContent = 'क a'; root.append(s); document.fonts.load(`${w} 40px Kalam`, 'क a').then(() => current?.()).catch(() => {}); }
  const g = cv.getContext('2d');
  const INK = T.ink, SOFT = T.soft, NAVY = T.inv, TABLE = T.table, FONT = T.font, HEAD = T.head || T.font, ACCENT = T.accent;
  for (const w of [400, 700]) { const s = document.createElement('span'); s.style.cssText = `position:absolute;opacity:0;font:${w} 20px Parkinsans`; s.textContent = 'a'; root.append(s); document.fonts.load(`${w} 40px Parkinsans`).then(() => current?.()).catch(() => {}); }
  const FX = T !== DRAWN.blueprint ? 'none' : ['tools', 'unroll', 'wear', 'none'].includes(D.effect) ? D.effect : 'lamp';
  const lastEnd = S[n - 1].start + S[n - 1].voice, OUT = lastEnd + .3;
  const Z = wide ? 1 : .97, AX = W / 2, AY = wide ? 540 : 830;

  /* ----- the sheet: panels in a snake, one spare slot for the title block ----- */
  const slots = n + 1, cols = wide ? Math.ceil(Math.sqrt(slots)) : slots <= 6 ? 2 : slots <= 12 ? 3 : slots <= 24 ? 4 : 5, rows = Math.ceil(slots / cols);
  const SW = 200 + cols * PW, SH = 200 + rows * PH;
  const slot = i => { const r = Math.floor(i / cols), c = i % cols; return [100 + (r % 2 ? cols - 1 - c : c) * PW, 100 + r * PH]; };

  /* ----- elements ----- */
  const els = []; let OX = 0, OY = 0, PANEL = 0;
  const panel = i => { PANEL = i; [OX, OY] = slot(i); };
  let CONTENT = false;
  const add = e => { e.ox = OX; e.oy = OY; e.panel = PANEL; e.content = CONTENT; e.zone = ZONE; els.push(e); return e; };
  const shape = (pts, t0, b, o) => { if (CONTENT && T.solid && !o?.dash && !o?.bare && !o?.t1) T.solid(api, pts, t0, b, PANEL); return CONTENT && (T.edge === false || T.framed && pts.length === 5 && pts[0][1] === pts[1][1] && pts[0][0] === pts[3][0] && b[2] > 240 && b[3] > 115) && !o?.dash && !o?.bare; };   // a filled shape; true when it needs no outline
  const around = pts => { const x = pts.map(p => p[0]), y = pts.map(p => p[1]), a = Math.min(...x), b = Math.min(...y); return [a, b, Math.max(...x) - a, Math.max(...y) - b]; };
  const line = (pts, t0, dur, o = {}) => { if (pts.length > 4 && !o.dash && !o.closed && Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < 3 && shape(pts, t0, around(pts), o)) return; const seg = []; let len = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); len += l; }
    return add({k: 'line', pts, seg, len, t0, dur, w: o.w || 5, dash: o.dash, t1: o.t1, a: o.a ?? 1, col: o.col}); };
  const box = (x, y, w, h, t0, dur = .4, o) => (CONTENT && !o?.dash && !o?.bare && T.under?.(api, x, y, w, h, t0, o), shape([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], t0, [x, y, w, h], o) || line([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y - 1]], t0, dur, {...o, closed: 1}));
  const ellipse = (x, y, rx, ry, t0, dur = .35, o, from = 0, to = Math.PI * 2) => { const pts = Array.from({length: 49}, (_, i) => { const a = from + (to - from) * i / 48; return [x + rx * Math.cos(a), y + ry * Math.sin(a)]; }); return Math.min(rx, ry) >= 60 && to - from > 6.2 && shape(pts, t0, [x - rx, y - ry, rx * 2, ry * 2], o) ? undefined : line(pts, t0, dur, {...o, closed: 1}); };
  const circle = (x, y, r, t0, dur, o, from, to) => ellipse(x, y, r, r, t0, dur, o, from, to);
  const arrow = (x1, y1, x2, y2, t0, dur = .4, o = {}) => { const a = Math.atan2(y2 - y1, x2 - x1), h = o.head || 28; line([[x1, y1], [x2, y2]], t0, dur, o); line([[x2 - h * Math.cos(a - .45), y2 - h * Math.sin(a - .45)], [x2, y2], [x2 - h * Math.cos(a + .45), y2 - h * Math.sin(a + .45)]], t0 + dur * .85, .12, {...o, dash: null}); };
  // words shrink to fit maxW, and wrap onto maxLines before shrinking further
  const text = (str, x, y, size, t0, o = {}) => str && add({k: 'text', str: String(str), x, y, size, t0, dur: o.dur ?? Math.min(.8, .14 + String(str).length * .028), bold: o.bold ?? true, t1: o.t1, rot: o.rot || 0, a: o.a ?? 1, align: o.align || 'center', maxW: o.maxW || 860, lines: o.lines || 1, col: o.col, font: o.font, tail: o.tail, spacing: o.spacing});
  const fill = (x, y, w, h, t0, o = {}) => add({k: 'fill', x, y, w, h, t0, dur: .25, col: o.col || SOFT, t1: o.t1, a: o.a ?? 1, r: o.r || 0});
  const custom = (t0, draw, o = {}) => add({k: 'custom', t0, draw, dur: o.dur ?? .3, t1: o.t1});
  const tick = (x, y, s, t0) => line([[x - s, y], [x - s * .3, y + s * .7], [x + s, y - s * .7]], t0, .25, {w: 12});
  const cross = (x, y, s, t0) => { line([[x - s, y - s], [x + s, y + s]], t0, .14, {w: 12}); line([[x + s, y - s], [x - s, y + s]], t0 + .12, .14, {w: 12}); };
  const stamp = (str, x, y, t0) => add({k: 'stamp', str, x, y, t0, dur: .14});
  const mover = (x1, y1, x2, y2, label, t0, dur) => add({k: 'mover', x1, y1, x2, y2, label, t0, dur});
  const file = (x, y, w, t) => { const h = w * 1.25, f = w * .28; line([[x, y], [x + w - f, y], [x + w, y + f], [x + w, y + h], [x, y + h], [x, y - 1]], t, .35); line([[x + w - f, y], [x + w - f, y + f], [x + w, y + f]], t + .3, .12, {w: 3}); [.45, .6, .75].forEach((k, i) => line([[x + w * .18, y + h * k], [x + w * .82, y + h * k]], t + .35 + i * .07, .1, {w: 3})); };
  const server = (x, y, w, h, t) => { const u = h / 3; for (let i = 0; i < 3; i++) { box(x, y + i * u, w, u - 14, t + i * .12, .3); circle(x + 36, y + i * u + u / 2 - 7, 10, t + .3 + i * .1, .12); line([[x + 75, y + i * u + u / 2 - 7], [x + w - 28, y + i * u + u / 2 - 7]], t + .35 + i * .1, .2, {w: 3, dash: [20, 12]}); } };
  const person = (x, y, t) => { circle(x, y + 34, 34, t, .25); line([[x, y + 68], [x, y + 170]], t + .2, .15); line([[x - 55, y + 130], [x, y + 90], [x + 55, y + 130]], t + .3, .2); line([[x - 45, y + 250], [x, y + 170], [x + 45, y + 250]], t + .45, .2); };
  const window_ = (x, y, w, h, t, title) => { box(x, y, w, h, t, .5, {w: 6}); line([[x, y + 95], [x + w, y + 95]], t + .3, .25, {w: 3}); [38, 74, 110].forEach((dx, i) => circle(x + dx, y + 48, 12, t + .35 + i * .05, .15, {w: 3})); if (title) text(title, x + 145, y + 50, 46, t + .5, {align: 'left', maxW: w - 180}); };

  // the moment a word is spoken in this scene; otherwise a share of the way through it
  const cue = (s, word, share = .35) => { const w = word && s.words.find(w => w.w.includes(word) || String(word).includes(w.w) && w.w.length > 2); return s.start + (w ? Math.max(.2, w.t - .2) : .3 + share * s.voice); };
  const spread = (s, i, count) => s.start + .45 + i * Math.max(.3, (s.voice - 1.1) / Math.max(1, count));

  const api = {g, D, W, H, wide, n, T, FRAME, frame: fn => { const z = ZONE, c = CONTENT; ZONE = FULL; CONTENT = false; fn(); ZONE = z; CONTENT = c; }, line, box, circle, ellipse, arrow, text, fill, custom, tick, cross, cue: (...a) => cue(...a), spread: (...a) => spread(...a), image, root};
  const moved = (x, y) => T.content ? [500 + (x - 500) * T.content.k, T.content.cy + (y - 660) * T.content.k] : [x, y];

  /* ----- hand-drawn pictures for hook and point scenes ----- */
  const pieces = {
    browser(s, t, L) { window_(90, 300, 820, 620, t + .2); box(235, 320, 650, 56, t + .6, .2, {w: 2.5}); text(L[0], 255, 350, 40, t + .8, {align: 'left', maxW: 610});
      text(L[1], 500, 620, 140, cue(s, s.art.cue, .3), {maxW: 720, lines: 2}); text(L[2], 500, 820, 56, cue(s, s.art.cue, .5), {maxW: 740}); },
    server(s, t, L) { const go = cue(s, s.art.cue, .25); person(150, 470, t + .2); text(L[0], 160, 780, 48, t + .8, {maxW: 260}); server(690, 460, 230, 270, t + .4); text(L[1], 805, 780, 48, t + .9, {maxW: 260});
      line([[250, 590], [670, 590]], t + .8, .4, {w: 3, dash: [20, 14]}); if (L[2]) mover(280, 590, 640, 590, L[2], go, 2.2); },
    lock(s, t, L) { const shut = cue(s, s.art.cue, .35);
      custom(t + .2, (tt) => { const u = clamp((tt - t - .2) / .5), c = eio(clamp((tt - shut) / .3)), lift = (1 - c) * 60; g.strokeStyle = INK; g.lineWidth = 16; g.globalAlpha *= u; g.fillStyle = SOFT;
        g.beginPath(); g.rect(380, 500, 240, 190); g.fill(); g.stroke(); g.beginPath(); g.moveTo(425, 500 - lift); g.lineTo(425, 435 - lift); g.arc(500, 435 - lift, 75, Math.PI, 0); g.lineTo(575, 485 - lift); g.stroke();
        g.fillStyle = INK; g.beginPath(); g.arc(500, 575, 24, 0, 7); g.fill(); g.fillRect(490, 575, 20, 55); });
      if (L[0]) { box(130, 780, 740, 110, shut - .2, .4); text(L[0], 500, 838, 58, shut, {maxW: 690}); } text(L[1], 500, 980, 58, shut + .4, {lines: 2}); },
    flow(s, t, L) { const list = L.slice(0, 4), h = 130, gap = list.length > 3 ? 70 : 100, top = 660 - (list.length * h + (list.length - 1) * gap) / 2;
      list.forEach((label, i) => { const y = top + i * (h + gap), at = i ? spread(s, i, list.length) : t + .3; if (i) arrow(500, y - gap + 6, 500, y - 8, at - .2, .25, {w: 6}); box(180, y, 640, h, at, .35); text(label, 500, y + h / 2 + 6, 62, at + .15, {maxW: 590}); }); },
    numbers(s, t, L) { const list = L.slice(0, 3), top = 660 - list.length * 120;
      list.forEach((entry, i) => { const [big, small] = entry.split('|'), y = top + i * 260 + 100, at = spread(s, i, list.length); text(big, 240, y, small ? 170 : 110, at, {maxW: small ? 300 : 700}); if (small) { line([[430, y - 80], [430, y + 80]], at + .15, .2, {w: 3}); text(small, 690, y, 66, at + .25, {maxW: 440, lines: 2}); } }); },
    calendar(s, t, L) { const two = !!L[1], xs = two ? [90, 550] : [300];
      xs.forEach((x, j) => { const w = two ? 360 : 400, h = w * .9, y = 420, at = t + .25 + j * .25; box(x, y, w, h, at, .4); line([[x, y + h * .22], [x + w, y + h * .22]], at + .3, .2, {w: 4}); [.28, .72].forEach(k => line([[x + w * k, y - 25], [x + w * k, y + 30]], at + .35, .12, {w: 10}));
        for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) box(x + w * (.09 + c * .22), y + h * (.31 + r * .21), w * .15, h * .13, at + .45 + (r * 4 + c) * .02, .08, {w: 2});
        circle(x + w * (.165 + (j ? 1 : 2) * .22), y + h * (.375 + (j ? 2 : 0) * .21), w * .135, cue(s, s.art.cue, .45) + j * .35, .3, {w: 9}); text(L[j], x + w / 2, y + h + 70, 58, at + .5, {maxW: w}); }); },
    shop(s, t, L) { box(130, 480, 740, 530, t + .2, .5, {w: 7}); line([[105, 480], [190, 380], [810, 380], [895, 480], [105, 480]], t + .55, .4, {w: 7}); for (let i = 1; i < 6; i++) line([[130 + 740 * i / 6, 382], [130 + 740 * i / 6, 477]], t + .8 + i * .04, .1, {w: 3});
      const list = L.slice(0, 3), w = 680 / Math.max(1, list.length); line([[160, 800], [840, 800]], t + 1, .25);
      list.forEach((label, i) => { const x = 160 + w * i + w / 2, at = Math.max(t + 1.1, spread(s, i, list.length)); box(x - 85, 620, 170, 150, at, .3); line([[x - 85, 660], [x + 85, 660]], at + .2, .15, {w: 3}); text(label, x, 860, 52, at + .15, {maxW: w - 20, lines: 2}); }); },
    signpost(s, t, L) { const at = cue(s, s.art.cue, .2); box(190, 450, 620, 170, at, .45, {w: 7}); text(L[0], 500, 540, 72, at + .3, {maxW: 570}); line([[500, 620], [500, 900]], at + .45, .25, {w: 16}); line([[420, 900], [580, 900]], at + .65, .15, {w: 8});
      circle(500, 340, 44, t + .2, .3, {w: 9}); line([[470, 372], [500, 430], [530, 372]], t + .45, .2, {w: 9}); text(L[1], 500, 1000, 60, at + .8, {lines: 2}); },
    road(s, t, L) { const P = [[170, 520], [330, 800], [640, 620], [830, 900]], at = cue(s, s.art.cue, .25); circle(170, 440, 70, t + .2, .35, {w: 8}); text(L[0], 210, 320, 58, t + .4, {maxW: 340, lines: 2});
      line(P, at, 1, {w: 34, a: .3}); line(P, at + .3, 1, {w: 5, dash: [26, 18]}); box(750, 900, 160, 120, t + .5, .35, {w: 7}); line([[735, 900], [830, 830], [925, 900]], t + .8, .3, {w: 7}); text(L[2], 780, 1080, 58, t + 1, {maxW: 340}); text(L[1], 430, 690, 74, at + .9, {maxW: 340});
      custom(at + 1.1, tt => { const u = clamp((tt - at - 1.1) / 2) * 3, i = Math.min(2, Math.floor(u)), f = u - i; g.fillStyle = INK; g.beginPath(); g.arc(P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f, 26, 0, 7); g.fill(); }); },
    stopwatch(s, t, L) { circle(500, 630, 260, t + .2, .6, {w: 10}); box(462, 310, 76, 50, t + .6, .2, {w: 6}); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; line([[500 + 212 * Math.cos(a), 630 + 212 * Math.sin(a)], [500 + 240 * Math.cos(a), 630 + 240 * Math.sin(a)]], t + .7 + i * .03, .08, {w: 6}); }
      custom(t + 1, tt => { const a = -Math.PI / 2 + (tt - t - 1) * 2.2; g.strokeStyle = INK; g.lineWidth = 14; g.lineCap = 'round'; g.beginPath(); g.moveTo(500, 630); g.lineTo(500 + 190 * Math.cos(a), 630 + 190 * Math.sin(a)); g.stroke(); }); text(L[0], 500, 990, 66, cue(s, s.art.cue, .5), {lines: 2}); },
    clutter(s, t, L) { const out = [1, 3, 8], go = cue(s, s.art.cue, .45);
      for (let i = 0; i < 9; i++) { const x = 190 + (i % 3) * 220, y = 330 + Math.floor(i / 3) * 200, gone = out.includes(i); box(x, y, 180, 160, t + .2 + i * .07, .25, {t1: gone ? go + .8 : undefined}); text(L[0], x + 90, y + 84, 42, t + .4 + i * .07, {maxW: 160, t1: gone ? go + .8 : undefined});
        if (gone) { const k = out.indexOf(i) * .12; line([[x + 30, y + 20], [x + 150, y + 140]], go + k, .14, {w: 12, t1: go + .8}); line([[x + 150, y + 20], [x + 30, y + 140]], go + k + .1, .14, {w: 12, t1: go + .8}); box(x, y, 180, 160, go + .9, .3, {w: 2, dash: [14, 12], a: .5}); } }
      text(L[1], 500, 1000, 62, go + .9, {lines: 2}); },
    icon(s, t, L) { circle(500, 620, 250, t + .2, .7, {w: 8}); circle(500, 620, 280, t + .5, .7, {w: 2, dash: [18, 14]});
      const markup = typeof I !== 'undefined' && I[s.icon] ? I[s.icon](INK, SOFT, 0) : ''; const im = markup && image('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200" width="600" height="600">${markup}</svg>`));
      if (im) custom(t + .6, tt => { const u = clamp((tt - t - .6) / .6); if (!im.complete) return; g.beginPath(); g.rect(350, 470, 300 * u, 300); g.clip(); g.drawImage(im, 350, 470, 300, 300); });
      text(L[0], 500, 990, 68, cue(s, s.art.cue, .4), {lines: 2}); },
  };

  /* ----- the script's own drawing (floor plans and the like), on a 100 x 100 sheet ----- */
  function shapes(s, t, seen) {
    const X = v => 100 + v * 8, Y = v => 280 + v * 8, now = [];
    for (const a of s.shapes) {
      const key = [a.kind, a.x, a.y, a.w, a.h, a.label].join(), old = seen.has(key); now.push(key);
      const at = old ? s.start - 10 : a.cue ? cue(s, a.cue) : t + .25 + now.length * .12, d = old ? .01 : .45, hot = a.tone === 'accent', w = hot ? 9 : 5;
      const x = X(a.x), y = Y(a.y), bw = a.w * 8, bh = a.h * 8;
      let cx = x + bw / 2, cy = y + bh / 2, room = bw - 16;
      if (a.kind === 'box' || a.kind === 'stairs') { box(x, y, bw, bh, at, d, {w, bare: s.shapes.slice(0, now.length - 1).some(q => q.x + q.w / 2 > a.x && q.x + q.w / 2 < a.x + a.w && q.y + q.h / 2 > a.y && q.y + q.h / 2 < a.y + a.h)}); if (hot) box(x + 12, y + 12, bw - 24, bh - 24, at + d, d, {w: 2, dash: [14, 10]});
        if (a.kind === 'stairs') for (let k = 1; k < 8; k++) line([[x, y + bh * k / 8], [x + bw, y + bh * k / 8]], at + d + k * .05, old ? .01 : .1, {w: 2}); }
      else if (a.kind === 'circle') ellipse(cx, cy, bw / 2, bh / 2, at, d, {w});
      else if (a.kind === 'line' || a.kind === 'arrow') { const x2 = X(a.w), y2 = Y(a.h); (a.kind === 'arrow' ? arrow : (p, q, r, u, v, dd, o) => line([[p, q], [r, u]], v, dd, o))(x, y, x2, y2, at, d, {w}); cx = (x + x2) / 2; cy = (y + y2) / 2 - 34; room = 300; }
      else if (a.kind === 'door') { const r0 = a.h * Math.PI / 180, len = bw; line([[x, y], [x + len * Math.cos(r0), y + len * Math.sin(r0)]], at, d, {w: 8}); circle(x, y, len, at + d * .6, d, {w: 2.5, dash: [12, 9]}, r0, r0 + Math.PI / 2); cx = x + len / 2; cy = y - 24; room = 200; }
      else room = bw;
      const [mx, my] = a.kind === 'line' || a.kind === 'arrow' ? [cx, cy + 74] : [x + bw - 34, y + 34];   // a line's w and h are its other end, so its mark goes underneath
      if (a.kind !== 'text' && a.tone === 'good') tick(mx, my, 18, at + d);
      if (a.kind !== 'text' && a.tone === 'bad') cross(mx, my, 17, at + d);
      const size = clamp(bh * .3, 34, 56);
      if (a.label) { if (!old) fill(cx - Math.min(room, 260) / 2, cy - size * .7 - (a.note ? size * .35 : 0), Math.min(room, 260), size * (a.note ? 2 : 1.4), at + d * .5, {col: T.sheet + 'e0'}); text(a.label, cx, cy - (a.note ? size * .35 : 0) + 4, size, at + d * .6, {maxW: Math.max(90, room), dur: old ? .01 : undefined}); }
      if (a.note) text(a.note, cx, cy + size * .75, size * .82, at + d * .8, {maxW: Math.max(90, room), dur: old ? .01 : undefined, bold: false});
    }
    return new Set(now);
  }

  /* ----- a screenshot or photo, framed, with the spot the voice is talking about ----- */
  const focusOf = [];
  function picture(s, t, url, across) {
    const im = image(url, root), box_ = across ? [150, 305, 1540, 575] : [60, 270, 880, 800];
    const fit = () => { const k = Math.min(box_[2] / (im.naturalWidth || 4), box_[3] / (im.naturalHeight || 3)), w = (im.naturalWidth || 4) * k, h = (im.naturalHeight || 3) * k; return [box_[0] + (box_[2] - w) / 2, box_[1] + (box_[3] - h) / 2, w, h]; };
    custom(t + .25, tt => { if (!im.complete || !im.naturalWidth) return; const [x, y, w, h] = fit(), u = eo(clamp((tt - t - .25) / .6));
      g.save(); g.beginPath(); g.rect(x, y, w * u, h); g.clip(); if (!s.bare) { g.fillStyle = '#fff'; g.fillRect(x, y, w, h); } g.drawImage(im, x, y, w, h); g.restore();
      if (!s.bare) { g.strokeStyle = INK; g.lineWidth = 6; g.strokeRect(x - 10, y - 10, (w + 20) * u, h + 20); } });
    if (s.type !== 'photo' || !s.focus) return;
    const at = s.start + Math.min(1.4, s.voice * .35), [fx, fy, fw, fh] = s.focus;
    const spot = () => { const [x, y, w, h] = fit(); return [x + (fx - fw / 2) / 100 * w, y + (fy - fh / 2) / 100 * h, fw / 100 * w, fh / 100 * h]; };
    const art = ART_AT, map = (x, y) => { if (across) return [x, y]; const [a, b] = moved(x, y); return [art.x + art.k * a, art.y + art.k * b]; };
    focusOf[PANEL] = {at, spot, map, zoom: () => { const [, , w, h] = spot(); return s.zoom > 0 ? s.zoom : across ? clamp(Math.min(560 / w, 320 / h), 1, 1.6) : clamp(Math.min(430 / w, 300 / h), 1, 2.2); }};
    custom(at, tt => { if (!im.complete || !im.naturalWidth) return; const [x, y, w, h] = spot(), [px, py, pw, ph] = fit(), u = eo(clamp((tt - at) / .5));
      g.save(); g.beginPath(); g.rect(px, py, pw, ph); if (s.mark === 'oval') g.ellipse(x + w / 2, y + h / 2, w * .66, h * .75, 0, 0, 7); else g.rect(x, y, w, h); g.fillStyle = `rgba(6,16,44,${.5 * u})`; g.fill('evenodd'); g.restore();
      g.strokeStyle = ACCENT; g.lineWidth = 7; g.setLineDash([]); g.beginPath(); if (s.mark === 'oval') g.ellipse(x + w / 2, y + h / 2, w * .66, h * .75, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * u); else { const P = 2 * (w + h); g.setLineDash([P * u, P]); g.rect(x, y, w, h); } g.stroke(); });
  }

  /* ----- one panel per scene ----- */
  let seen = new Set();
  S.forEach((s, i) => {
    panel(i); const t = s.start;
    const art = s.art && pieces[s.art.piece] ? s.art : null, items = (s.items || []).slice(0, 5), url = s.type === 'photo' ? s.photo : s.pic, across = spans(s);
    ZONE = across ? {x: T.leftHead ? 80 : 420, y: 25, k: 1} : HEAD_AT; CONTENT = false;
    if (String(s.title || '').trim()) T.title(api, s, i);   // no headline, no banner
    ZONE = across ? FULL : ART_AT; CONTENT = !across;
    if (url) picture(s, t, url, across);
    else if (s.type === 'hook' || s.type === 'point') {
      if (s.shapes?.length) seen = shapes(s, t, seen);
      else if (art) pieces[art.piece](s, t, art.labels || []);
      else pieces.icon({...s, art: {cue: ''}}, t, []);
      if (art?.stamp) stamp(art.stamp, 730, 310, cue(s, art.cue, .55));
    } else if (s.type === 'list') {
      const h = Math.min(170, 760 / Math.max(1, items.length));
      items.forEach((item, k) => { const y = 300 + k * h, at = spread(s, k, items.length); box(90, y + h / 2 - 34, 68, 68, at, .25); tick(124, y + h / 2, 24, at + .3); text(item, 200, y + h / 2 + 6, 62, at + .1, {align: 'left', maxW: 730, lines: 2}); });
    } else if (s.type === 'compare') {
      [0, 1].forEach(k => { const y = 300 + k * 390, at = k ? cue(s, '', .5) : t + .35; box(90, y, 820, 330, at, .45, {w: k ? 8 : 4, dash: k ? undefined : [20, 14]}); (k ? tick : cross)(190, y + 165, 46, at + .5); text(items[k], 590, y + 172, 66, at + .25, {maxW: 560, lines: 3}); });
    } else if (s.type === 'stat') {
      const at = cue(s, '', .2); circle(500, 610, 300, at, .8, {w: 6}); text(s.big, 500, 610, 210, at + .2, {maxW: 540}); text(items[0], 500, 1000, 68, at + .7, {lines: 2});
    } else if (s.type === 'steps') {
      window_(90, 280, 820, 790, t + .2, s.big); const h = Math.min(130, 620 / Math.max(1, items.length));
      items.forEach((item, k) => { const y = 410 + k * h; box(130, y, 740, h - 22, t + .6 + k * .12, .25, {w: 3}); text(item, 180, y + (h - 22) / 2 + 5, 52, t + .75 + k * .12, {align: 'left', maxW: 660}); });
      const k = clamp(s.tap || 0, 0, Math.max(0, items.length - 1)), y = 410 + k * h; box(118, y - 10, 764, h - 2, cue(s, String(items[k] || '').split(' ')[0], .5), .45, {w: 10, bare: true});
    } else if (s.type === 'message') {
      const at = t + .35; circle(200, 370, 62, at, .3); text(String(s.big || '?').slice(0, 1), 200, 376, 66, at + .2); text(s.big, 300, 372, 56, at + .3, {align: 'left', maxW: 560});
      line([[140, 480], [880, 480], [880, 830], [300, 830], [170, 940], [200, 830], [140, 830], [140, 479]], at + .5, .8, {w: 7}); text(items[0], 510, 660, 62, at + 1, {maxW: 670, lines: 4});
    } else if (s.type === 'cta') {
      const at = t + .35; line([[430, 300], [430, 540], [500, 475], [570, 540], [570, 300], [429, 300]], at, .6, {w: 10});
      fill(150, 640, 700, 170, at + .6, {col: INK, r: 85}); text(s.big, 500, 730, 68, at + .8, {maxW: 620, lines: 2, col: NAVY});
      if (D.brand.site) { box(250, 900, 500, 110, at + 1.1, .35, {w: 4}); text(D.brand.site, 500, 958, 62, at + 1.3, {maxW: 460}); }
    }
    CONTENT = false; ZONE = ART_AT;
    if (!across) T.deco?.(api, s, i);   // nothing may sit on top of a full-width screenshot
  });
  // the title block, seen when the camera pulls back at the end
  const sign = D.endlogo !== false;   // the business name or logo on this last card
  const logo = sign && D.brand.logo ? image(D.brand.logo, root) : null;
  panel(n); ZONE = END_AT; T.window?.(api, OUT); if (T.edge !== false) box(80, 250, 840, 650, OUT + .15, .5, {w: 8}); if (sign) line([[80, 650], [920, 650]], OUT + .4, .3); T.solid?.(api, [[80, 250], [920, 250], [920, 900], [80, 900], [80, 250]], OUT + .1, [80, 250, 840, 650], n); text(D.name, 500, sign ? 420 : 570, 96, OUT + .25, {maxW: 760, lines: 3});
  if (sign) text(D.brand.name, 500, logo ? 0 : 780, logo ? 1 : 96, OUT + .4, {maxW: 760, a: logo ? 0 : 1});
  if (logo) custom(OUT + .4, () => { if (!logo.complete || !logo.naturalWidth) return; const k = Math.min(560 / logo.naturalWidth, 180 / logo.naturalHeight), w = logo.naturalWidth * k, h = logo.naturalHeight * k;
    const dark = [1, 3, 5].reduce((a, i, k) => a + parseInt(T.sheet.slice(i, i + 2), 16) * [.3, .59, .11][k], 0) < 128;
    if (D.logo === 'white' && dark) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(logo, 0, 0, w, h); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); g.drawImage(c, 500 - w / 2, 775 - h / 2); }
    else { if (D.logo !== 'clear' && D.logo !== 'white') { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(500 - w / 2 - 34, 775 - h / 2 - 24, w + 68, h + 48, 24); g.fill(); } g.drawImage(logo, 500 - w / 2, 775 - h / 2, w, h); } });
  text(D.brand.site, 500, 980, 90, OUT + .5, {maxW: 800});

  /* ----- paper ----- */
  function makePaper() {
    const key = [D.style, SW, SH, FX === 'wear'].join(); if (papers.has(key)) return papers.get(key);
    const k = Math.min(.6, 4000 / Math.max(SW, SH)), c = document.createElement('canvas'); c.width = SW * k; c.height = SH * k;
    const p = c.getContext('2d'), r = rnd(SW + SH);
    if (T.paper) { T.paper(p, {w: c.width, h: c.height, k, r, n, slot, PW, PH, SW, SH, cx: ART_AT.x + 500, dy: ART_AT.y, across: i => spans(S[i])}); papers.set(key, c); if (papers.size > 3) papers.delete(papers.keys().next().value); return c; }
    const gr = p.createLinearGradient(0, 0, c.width, c.height);
    gr.addColorStop(0, '#2a58a6'); gr.addColorStop(.45, '#1f4489'); gr.addColorStop(1, '#19356e'); p.fillStyle = gr; p.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < 260; i++) { const x = r() * c.width, y = r() * c.height, R = 40 + r() * 190, b = p.createRadialGradient(x, y, 0, x, y, R); b.addColorStop(0, r() > .5 ? 'rgba(90,140,215,.10)' : 'rgba(8,22,60,.13)'); b.addColorStop(1, 'rgba(0,0,0,0)'); p.fillStyle = b; p.fillRect(x - R, y - R, 2 * R, 2 * R); }
    for (let i = 0; i < 9000; i++) { const x = r() * c.width, y = r() * c.height, a = r() * 7, l = 2 + r() * 9; p.strokeStyle = r() > .5 ? 'rgba(200,220,255,.07)' : 'rgba(5,15,45,.12)'; p.lineWidth = .7; p.beginPath(); p.moveTo(x, y); p.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); p.stroke(); }
    p.strokeStyle = 'rgba(190,215,255,.06)'; p.lineWidth = 1; for (let x = 0; x < c.width; x += 44 * k) { p.beginPath(); p.moveTo(x, 0); p.lineTo(x, c.height); p.stroke(); } for (let y = 0; y < c.height; y += 44 * k) { p.beginPath(); p.moveTo(0, y); p.lineTo(c.width, y); p.stroke(); }
    p.strokeStyle = 'rgba(231,240,249,.55)'; p.lineWidth = 2.4; p.strokeRect(30 * k, 30 * k, c.width - 60 * k, c.height - 60 * k);
    if (FX === 'wear') {
      const fold = (x1, y1, x2, y2) => { for (const [o, col, lw] of [[-9, 'rgba(5,14,44,.34)', 14], [0, 'rgba(215,232,255,.22)', 3], [9, 'rgba(150,190,250,.13)', 16]]) { p.strokeStyle = col; p.lineWidth = lw; p.beginPath(); const v = x1 === x2; p.moveTo(x1 + (v ? o : 0), y1 + (v ? 0 : o)); p.lineTo(x2 + (v ? o : 5), y2 + (v ? 0 : o + 5)); p.stroke(); } };
      for (let y = 660; y < SH; y += 720) fold(0, y * k, c.width, y * k); for (let x = 560; x < SW; x += 1080) fold(x * k, 0, x * k, c.height);
      const ring = (x, y, R, a) => { for (let i = 0; i < 5; i++) { p.strokeStyle = `rgba(120,82,48,${a * (1 - i * .15)})`; p.lineWidth = (13 - i * 2.4) * k; p.beginPath(); p.arc(x * k + (r() - .5) * 5, y * k + (r() - .5) * 5, (R - i * 5) * k, r() * 2, r() * 2 + 5.3); p.stroke(); } };
      for (let i = 0; i < n + 1; i++) { const [x, y] = slot(i); if (i % 3 === 0) ring(x + 860, y + 1010, 145, .65); else if (i % 3 === 2) ring(x + 940, y + 330, 120, .45);
        for (const [dx, rot] of [[80, -.7], [PW - 80, .7]]) { p.save(); p.translate((x + dx) * k, (y + 45) * k); p.rotate(rot); p.fillStyle = 'rgba(222,208,168,.55)'; p.fillRect(-95 * k, -30 * k, 190 * k, 60 * k); p.restore(); } }
    }
    papers.set(key, c); if (papers.size > 3) papers.delete(papers.keys().next().value); return c;
  }

  /* ----- camera ----- */
  const centre = i => { const [x, y] = slot(i); return [x + PW / 2, y + PH / 2]; };
  const push = (i, t) => Z * (1 + .025 * clamp((t - S[i].start) / 6));
  function view(i, t) {   // where the camera rests during scene i
    let [x, y] = centre(i), z = push(i, t); const f = focusOf[i];
    if (f) { const u = eio(clamp((t - f.at - .35) / .8)); if (u > 0) { const [fx, fy, fw, fh] = f.spot(), [ox, oy] = slot(i), k = 1 + (f.zoom() - 1) * u, [mx, my] = f.map(fx + fw / 2, fy + fh / 2); x += (ox + mx - x) * u * (1 - 1 / Math.max(1.0001, f.zoom())); y += (oy + my - y) * u * (1 - 1 / Math.max(1.0001, f.zoom())); z *= k; } }
    return [x, y, z];
  }
  function camera(t) {
    let i = 0; while (i < n - 1 && t >= S[i + 1].start - .3) i++;
    let [x, y, z] = view(i, t);
    if (i && t < S[i].start + .45) { const e = eio(clamp((t - S[i].start + .3) / .75)), [px, py, pz] = view(i - 1, S[i].start - .3); x = px + (x - px) * e; y = py + (y - py) * e; z = (pz + (z - pz) * e) - .1 * Z * Math.sin(Math.PI * e); }
    if (T.back) { const o = eio(clamp((t - OUT + .1) / .75)), [ex, ey] = centre(n); return {x: x + (ex - x) * o, y: y + (ey - y) * o, z: z + (Z - z) * o - .1 * Z * Math.sin(Math.PI * o), ay: AY, out: o}; }   // these looks end on the title card itself
    const o = eio(clamp((t - OUT) / 1.2)), all = Math.min(W * .94 / SW, H * (wide ? .94 : .82) / SH);
    return {x: x + (SW / 2 - x) * o, y: y + (SH / 2 - y) * o, z: z + (all - z) * o, ay: AY + (H / 2 - AY) * o, out: o};
  }

  /* ----- drawing ----- */
  const font = (size, bold, fam = FONT) => `${bold ? 700 : 400} ${size}px ${fam}`;
  let pen = null;   // where the drawing is happening, for looks that show a cursor
  const nib = (x, y, z, at = 0) => { const m = g.getTransform(); if (!pen || at >= pen.at) pen = {at, x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f}; if (T.nib === false) return; const R = 22 / Math.sqrt(z), gr = g.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(160,200,255,0)'); g.save(); g.setLineDash([]); g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.restore(); };
  function fitted(e) {
    const loaded = document.fonts.check('700 40px Kalam') && document.fonts.check('700 40px Parkinsans'); if (e.fit && e.fit.loaded === loaded) return e.fit;
    let size = e.size, rows;
    for (;;) { g.font = font(size, e.bold, e.font); const words = e.str.split(/\s+/); rows = [words[0]]; for (const w of words.slice(1)) { if (g.measureText(rows.at(-1) + ' ' + w).width <= e.maxW) rows[rows.length - 1] += ' ' + w; else rows.push(w); }
      const widest = Math.max(...rows.map(r => g.measureText(r).width)); if (rows.length <= e.lines && widest <= e.maxW || size <= 22) break; size *= .92; }
    return e.fit = {size, rows, loaded};
  }
  function draw(e, t, z) {
    if (t < e.t0) return;
    let alpha = e.a ?? 1; if (e.t1 !== undefined) alpha *= 1 - clamp((t - e.t1) / .25); if (alpha <= 0) return;
    const u = clamp((t - e.t0) / (e.dur || .3)), lw = w => w * Math.pow(z, -.35);
    g.save(); g.translate(e.ox, e.oy); g.globalAlpha = alpha;
    if (e.zone !== FULL) { g.translate(e.zone.x, e.zone.y); g.scale(e.zone.k, e.zone.k); }
    if (e.content && T.content) { g.translate(500, T.content.cy); g.scale(T.content.k, T.content.k); g.translate(-500, -660); }
    if (e.k === 'line') {
      let left = e.len * u, tip = e.pts[0]; const path = [e.pts[0]];
      for (let i = 1; i < e.pts.length && left > 0; i++) { const f = Math.min(1, left / (e.seg[i - 1] || 1)), p = e.pts[i - 1], q = e.pts[i]; tip = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; path.push(tip); left -= e.seg[i - 1]; }
      (T.stroke || Strokes.plain)(g, path, {col: e.col || INK, w: lw(e.w), dash: e.dash, t, alpha});
      if (u < 1 && e.dur > .12) nib(tip[0], tip[1], z, e.t0);
    } else if (e.k === 'text') {
      const {size, rows} = fitted(e), lh = size * 1.22; g.translate(e.x, e.y); g.rotate(e.rot); g.font = font(size, e.bold, e.font); g.textBaseline = 'middle'; g.textAlign = 'left'; if (e.spacing) g.letterSpacing = e.spacing;
      rows.forEach((row, i) => { const w = g.measureText(row).width, x0 = e.align === 'center' ? -w / 2 : 0, y = (i - (rows.length - 1) / 2) * lh, v = clamp(u * rows.length - i); if (!v) return;
        g.save(); g.beginPath(); g.rect(x0 - 14, y - size, (w + 28) * v, size * 2); g.clip(); if (!e.col && T.outline) { g.strokeStyle = T.outline; g.lineWidth = size * .2; g.lineJoin = 'round'; g.strokeText(row, x0, y); } if (T.glow) { g.shadowColor = T.glow; g.shadowBlur = size * .35; } g.fillStyle = e.col || INK;
        const words = row.split(' '); if (e.tail && i === rows.length - 1 && words.length > 1) {   // the second half of the last line in the accent colour
          const head = words.slice(0, Math.ceil(words.length / 2)).join(' '), from = x0 + g.measureText(head + ' ').width; g.fillText(head, x0, y); g.fillStyle = ACCENT; g.fillText(row.slice(head.length + 1), from, y); }
        else g.fillText(row, x0, y);
        g.restore();
        if (v < 1) nib(x0 + w * v, y, z, e.t0); });
    } else if (e.k === 'fill') { g.globalAlpha = alpha * u; g.fillStyle = e.col; g.beginPath(); g.roundRect(e.x, e.y, e.w, e.h, e.r); g.fill(); }
    else if (e.k === 'mover') { const p = eio(u), x = e.x1 + (e.x2 - e.x1) * p, y = e.y1 + (e.y2 - e.y1) * p; g.font = font(42, true); const w = Math.min(330, g.measureText(e.label).width + 40); g.fillStyle = INK; g.beginPath(); g.roundRect(x - w / 2, y - 34, w, 68, 12); g.fill(); g.fillStyle = NAVY; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e.label, x, y + 3, w - 24); }
    else if (e.k === 'custom') e.draw(t, z);
    else if (e.k === 'stamp') { const p = eo(u), k = 1.7 - .7 * p; g.translate(e.x, e.y); g.rotate(-.18); g.scale(k, k); g.globalAlpha = alpha * p; g.font = font(88, true); g.textAlign = 'center'; g.textBaseline = 'middle'; const w = Math.min(720, g.measureText(e.str).width + 90);
      g.fillStyle = T.stampBg || 'rgba(232,241,252,.95)'; g.fillRect(-w / 2, -88, w, 176); g.strokeStyle = g.fillStyle = T.stamp || ACCENT; g.lineWidth = 14; g.strokeRect(-w / 2 + 14, -74, w - 28, 148); g.fillText(e.str, 0, 6, w - 70); }
    g.restore();
  }

  /* ----- subtitles, lettered as the words are spoken ----- */
  function note(t) {
    if (D.captions === false) return;
    let i = n - 1; while (i > 0 && t < S[i].start) i--;
    const s = S[i], local = t - s.start, fade = 1 - clamp((t - OUT) / .35); if (fade <= 0 || !s.words?.length) return;
    const C = T.cap, left = C.align === 'left';
    g.save(); let size = wide ? 48 : 52; const inset = wide ? 0 : C.inset || 0, most = wide ? 1560 : 880 - inset * 2; let rows;
    for (;;) { g.font = font(size, true, C.font); rows = [[]]; let w = 0; for (const word of s.words) { const ww = g.measureText(word.w + ' ').width; if (w + ww > most && rows.at(-1).length) { rows.push([]); w = 0; } rows.at(-1).push([word.w, word.t, ww]); w += ww; } if (rows.length <= (wide ? 2 : 4) || size <= 30) break; size -= 4; }
    const lh = size * 1.46, bh = rows.length * lh + 46, inner = Math.max(...rows.map(r => r.reduce((a, q) => a + q[2], 0))), bw = wide ? inner + 90 : W - 120 - inset * 2, x = (W - bw) / 2, y = (wide ? 1046 : 1668) - bh, a = clamp(local / .18) * fade;
    g.globalAlpha = a;
    if (C.bg) { g.fillStyle = C.bg; g.beginPath(); g.roundRect(x, y, bw, bh, C.radius || 0); g.fill(); }
    if (C.line) { g.strokeStyle = C.line; g.lineWidth = 3; g.beginPath(); g.roundRect(x, y, bw, bh, C.radius || 0); g.stroke(); }
    if (C.bar) { g.fillStyle = C.bar; g.fillRect(x, y + 14, 7, bh - 28); }
    if (C.label) { g.strokeStyle = C.line || C.text; g.lineWidth = 1; g.strokeRect(x + 8, y + 8, bw - 16, bh - 16); g.font = font(28, true, C.font); g.fillStyle = C.bg; g.fillRect(x + 26, y - 22, 180, 44); g.lineWidth = 2; g.strokeRect(x + 26, y - 22, 180, 44); g.fillStyle = C.text; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`${C.label} / ${i + 1}`, x + 116, y + 1); }
    g.font = font(size, true, C.font); g.textAlign = 'left'; g.textBaseline = 'middle'; if (C.glow) { g.shadowColor = C.glow; g.shadowBlur = 14; }
    rows.forEach((row, r) => { let cx = left ? x + 36 : W / 2 - row.reduce((a, q) => a + q[2], 0) / 2; const cy = y + 23 + lh * (r + .5); for (const [word, wt, ww] of row) { const u = clamp((local - wt + .08) / .18); g.globalAlpha = a * (.3 + .7 * u); g.fillStyle = u > 0 && u < 1 && C.hot ? C.hot : C.text; g.fillText(word, cx, cy); if (u > 0 && u < 1) g.fillRect(cx, cy + size * .6, (ww - 14) * u, 4); cx += ww; } });
    g.restore();
  }

  /* ----- background effects ----- */
  function lamp(t) {
    const x = W / 2 + W * .3 * Math.sin(t * .33 - .8), y = H * .37 + H * .2 * Math.sin(t * .23), R = Math.max(W, H) * .7;
    g.save(); g.globalCompositeOperation = 'multiply'; let gr = g.createRadialGradient(x, y, 180, x, y, R); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#515d80'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'screen'; gr = g.createRadialGradient(x, y, 0, x, y, 620); gr.addColorStop(0, 'rgba(255,205,135,.3)'); gr.addColorStop(.55, 'rgba(255,190,120,.1)'); gr.addColorStop(1, 'rgba(255,190,120,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.restore();
  }
  const shade = (fn, blur = 26, dy = 16) => { g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = blur; g.shadowOffsetX = dy * .6; g.shadowOffsetY = dy; fn(); g.restore(); };
  function tools() {
    shade(() => { g.translate(-34, -60); g.rotate(-.012); const gr = g.createLinearGradient(0, 0, 92, 0); gr.addColorStop(0, '#8d949d'); gr.addColorStop(.5, '#d7dbe0'); gr.addColorStop(1, '#9ea5ad'); g.fillStyle = gr; g.fillRect(0, 0, 92, H + 160); });
    g.save(); g.translate(-34, -60); g.rotate(-.012); g.strokeStyle = g.fillStyle = '#333a44'; g.lineWidth = 2; g.font = font(24, true); for (let i = 0; i < (H + 140) / 20; i++) { const y = 20 + i * 20; g.beginPath(); g.moveTo(92, y); g.lineTo(92 - (i % 5 ? 16 : 30), y); g.stroke(); if (i % 5 === 0 && i) g.fillText(String(i / 5), 40, y + 8); } g.restore();
    shade(() => { g.translate(wide ? W - 640 : 330, wide ? 90 : H - 85); g.rotate(wide ? .09 : -.13); g.fillStyle = '#d9a426'; g.fillRect(0, -27, 460, 54); g.fillStyle = '#f0c04a'; g.fillRect(0, -27, 460, 18); g.fillStyle = '#a97c14'; g.fillRect(0, 9, 460, 18); g.fillStyle = '#c9ced6'; g.fillRect(-62, -28, 62, 56); g.fillStyle = '#c4706b'; g.fillRect(-108, -27, 46, 54); g.fillStyle = '#e3bd8a'; g.beginPath(); g.moveTo(460, -27); g.lineTo(570, 0); g.lineTo(460, 27); g.fill(); g.fillStyle = '#262a31'; g.beginPath(); g.moveTo(538, -8); g.lineTo(572, 0); g.lineTo(538, 8); g.fill(); });
    shade(() => { g.translate(W - 70, wide ? H - 320 : 80); g.rotate(.5); g.strokeStyle = '#c3c9d2'; g.lineCap = 'round'; g.lineWidth = 20; g.beginPath(); g.moveTo(0, 0); g.lineTo(-62, 250); g.moveTo(0, 0); g.lineTo(62, 250); g.stroke(); g.lineWidth = 6; g.beginPath(); g.moveTo(-62, 250); g.lineTo(-72, 296); g.moveTo(62, 250); g.lineTo(72, 296); g.stroke(); g.fillStyle = '#8d949d'; g.beginPath(); g.arc(0, 0, 34, 0, 7); g.fill(); g.fillRect(-9, -90, 18, 70); });
  }
  function roll(yr) {
    g.save(); g.fillStyle = TABLE; g.fillRect(0, yr, W, H - yr + 200);
    const gr = g.createLinearGradient(0, yr - 20, 0, yr + 130); gr.addColorStop(0, '#24477f'); gr.addColorStop(.28, '#c4d3ee'); gr.addColorStop(.55, '#6d8cc4'); gr.addColorStop(1, '#142a55'); g.fillStyle = gr; g.beginPath(); g.roundRect(-12, yr - 20, W + 24, 150, 40); g.fill();
    g.strokeStyle = 'rgba(10,25,60,.5)'; g.lineWidth = 3; for (const x of [6, W - 6]) { g.beginPath(); g.ellipse(x, yr + 55, 26, 62, 0, 0, 7); g.stroke(); g.beginPath(); g.ellipse(x, yr + 55, 12, 30, 0, 0, 7); g.stroke(); }
    g.restore();
  }

  // over a fixed backdrop only one panel shows; at a scene change the old picture, as a whole, fades over the new one
  const began = p => p < n ? S[p].start - .3 : OUT - .1, now = t => { let p = n; while (p > 0 && t < began(p)) p--; return p; };
  let before = null;
  let paper = T.back ? null : makePaper(), last = 0;
  function render(t) {
    if (T.back) { const p = now(t), u = p ? clamp((t - began(p)) / .4) : 1; if (u < 1) { scene(t, p - 1); before ||= Object.assign(document.createElement('canvas'), {width: W, height: H}); const b = before.getContext('2d'); b.drawImage(cv, 0, 0); scene(t, p); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1 - u; g.drawImage(before, 0, 0); g.globalAlpha = 1; } else scene(t, p); } else scene(t);
    finish(t);
  }
  let shot;
  function scene(t, only) {
    last = t; pen = null; const c = camera(t);
    const at_ = T.step ? Math.floor(t * T.step + .001) / T.step : t;   // paper and puppets move in small steps, like stop motion
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = TABLE; g.fillRect(0, 0, W, H); if (T.back) { g.save(); T.back(api, at_, W, H, wide); g.restore(); }
    g.setTransform(c.z, 0, 0, c.z, AX - c.x * c.z, c.ay - c.y * c.z);
    if (!T.back) { g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 50; g.fillStyle = T.sheet; g.fillRect(0, 0, SW, SH); g.shadowBlur = 0; g.shadowColor = 'transparent'; g.drawImage(paper, 0, 0, SW, SH); }
    const x0 = c.x - AX / c.z, x1 = c.x + (W - AX) / c.z, y0 = c.y - c.ay / c.z, y1 = c.y + (H - c.ay) / c.z;
    for (const e of els) if (e.ox < x1 && e.ox + PW > x0 && e.oy < y1 && e.oy + PH > y0) if (only === undefined || e.panel === only) draw(e, at_, c.z);
    shot = c;
  }
  function finish(t) {
    const c = shot, at_ = T.step ? Math.floor(t * T.step + .001) / T.step : t, at = pen && [pen.x, pen.y];
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (T.over) { let i = 0; while (i < n - 1 && t >= S[i + 1].start - .3) i++; g.save(); T.over(api, T.back ? at_ : t, {i, pen: at, out: c.out, S}); g.restore(); }
    if (FX === 'lamp') lamp(t); if (FX === 'tools') tools(); note(t);
    if (FX === 'unroll') { if (t < 1) roll(-60 + eio(clamp(t)) * (H + 180)); const u = clamp((t - (D.duration - .9)) / .85); if (u > 0) roll(H + 120 - eio(u) * (H - 20)); }
  }
  current = () => render(last);
  return render;
};
})();
