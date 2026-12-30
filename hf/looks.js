// What each drawn look is made of: its colours, pen, paper, headings, captions and little extras. drawn.js does the rest.
const HAND = "Kalam, 'Kohinoor Devanagari', 'Nirmala UI', sans-serif", SANS = "Parkinsans, 'Kohinoor Devanagari', 'Nirmala UI', sans-serif";

/* ----- pens. Jitter comes from the position alone, so a finished stroke never moves ----- */
const noise = (x, y, seed) => { const v = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.7) * 43758.5453; return v - Math.floor(v) - .5; };
function shaky(path, amp, seed, step = 24) {
  const out = [], put = (x, y) => out.push([x + noise(x, y, seed) * amp, y + noise(y, x, seed + 3) * amp]);
  put(...path[0]);
  for (let i = 1; i < path.length; i++) { const [ax, ay] = path[i - 1], [bx, by] = path[i], len = Math.hypot(bx - ax, by - ay); for (let d = step; d < len; d += step) put(ax + (bx - ax) * d / len, ay + (by - ay) * d / len); put(bx, by); }
  return out;
}
function trace(g, path, col, w, dash) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = dash ? 'butt' : 'round'; g.lineJoin = 'round'; g.setLineDash(dash || []); g.beginPath(); g.moveTo(...path[0]); for (let i = 1; i < path.length; i++) g.lineTo(...path[i]); g.stroke(); }
const sprites = new Map();
function sprite(col) {
  if (!sprites.has(col)) { const c = document.createElement('canvas'); c.width = c.height = 64; const p = c.getContext('2d'), gr = p.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(.18, col); gr.addColorStop(.45, col + '55'); gr.addColorStop(1, col + '00'); p.fillStyle = gr; p.fillRect(0, 0, 64, 64); sprites.set(col, c); }
  return sprites.get(col);
}
const Strokes = {
  plain: (g, path, o) => trace(g, path, o.col, o.w, o.dash),
  thin: (g, path, o) => trace(g, path, o.col, o.w * .68, o.dash),
  marker: (g, path, o) => { trace(g, shaky(path, 3.4, 1), o.col, o.w * 1.1, o.dash); g.globalAlpha = o.alpha * .5; trace(g, shaky(path, 6, 8), o.col, o.w * .45, o.dash); },
  brush: (g, path, o) => { g.globalAlpha = o.alpha * .86; trace(g, shaky(path, 3, 2, 30), o.col, o.w * 1.35, o.dash); g.globalAlpha = o.alpha * .4; trace(g, shaky(path, 7, 5, 30), o.col, o.w * .7, o.dash); },
  glow: (g, path, o) => { g.globalCompositeOperation = 'lighter'; for (const [k, a] of [[4.6, .08], [2.3, .2], [.8, 1]]) { g.globalAlpha = o.alpha * a; trace(g, path, o.col, o.w * k, o.dash); } g.globalCompositeOperation = 'source-over'; },
  dots: (g, path, o) => {
    g.globalAlpha = o.alpha * .16; trace(g, path, o.col, o.w * .7, o.dash);
    const img = sprite(o.col.startsWith('#') ? o.col : '#ffd98a'), R = 3.5 + o.w * 1.9; let carry = 0, k = 0;
    for (let i = 1; i < path.length; i++) { const [ax, ay] = path[i - 1], [bx, by] = path[i], len = Math.hypot(bx - ax, by - ay); let d = carry;
      for (; d < len; d += 15, k++) { const x = ax + (bx - ax) * d / len + noise(k, ax, 4) * 6, y = ay + (by - ay) * d / len + noise(ay, k, 9) * 6, r = R * (.8 + .5 * (noise(k, ay, 2) + .5)); g.globalAlpha = o.alpha * (.72 + .28 * Math.sin(o.t * 2.6 + k * 2.3)); g.drawImage(img, x - r, y - r, r * 2, r * 2); }
      carry = d - len; }
  },
};

/* ----- shared pieces of furniture ----- */
const grain = (p, w, h, r, light, dark, count = 14000) => { for (let i = 0; i < count; i++) { p.fillStyle = r() > .5 ? light : dark; p.fillRect(r() * w, r() * h, 1 + r() * 1.6, 1 + r() * 1.6); } };
const flat = (p, w, h, colour) => { p.fillStyle = colour; p.fillRect(0, 0, w, h); };
const eachSlot = (info, fn) => { for (let i = 0; i <= info.n; i++) { const [x, y] = info.slot(i); fn(x * info.k, y * info.k, i); } };
const centred = (api, s, size = 70) => api.text(s.title, 500, 150, size, s.start + .1, {maxW: 860, lines: 2});
const leftTitle = (api, s, o = {}) => api.text(s.title, 70, 165, o.size || 68, s.start + .1, {align: 'left', maxW: 860, lines: 2, tail: true, ...o});
// a flat shape that appears with a box, under its outline
const under = (api, t0, paint) => api.custom(t0, t => { const u = Math.min(1, (t - t0) / .35); api.g.globalAlpha *= u; paint(api.g, u); });
// a block with depth: two side faces and a top
const block = (api, x, y, w, h, t0, d, top, right, bottom) => under(api, t0, g => {
  g.fillStyle = right; g.beginPath(); g.moveTo(x + w, y); g.lineTo(x + w + d, y + d); g.lineTo(x + w + d, y + h + d); g.lineTo(x + w, y + h); g.fill();
  g.fillStyle = bottom; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + w, y + h); g.lineTo(x + w + d, y + h + d); g.lineTo(x + d, y + h + d); g.fill();
  g.fillStyle = top; g.fillRect(x, y, w, h); });

/* ----- characters ----- */
// a stick figure standing on (x, y); arms are given as hand positions, and can move
function stick(api, x, y, t0, colour, pose, seed = 0) {
  api.custom(t0, t => { const g = api.g, u = Math.min(1, (t - t0) / .4), w = Math.sin(t * 5 + seed), b = Math.sin(t * 2.4 + seed) * 3;
    const [l, r] = {wave: [[-48, -70], [58 + w * 14, -190 + w * 6]], point: [[-44, -68], [86, -168 + w * 3]], think: [[-44, -68], [20, -162 + w * 2]], cheer: [[-66, -188 + w * 8], [66, -188 - w * 8]], shrug: [[-72, -118 + w * 4], [72, -118 + w * 4]], stand: [[-46, -66], [46, -66]], down: [[-22, -58], [22, -58]]}[pose];
    g.globalAlpha *= u; g.strokeStyle = g.fillStyle = colour; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round'; g.setLineDash([]);
    g.beginPath(); g.moveTo(x - 34, y); g.lineTo(x, y - 62); g.lineTo(x + 34, y); g.moveTo(x, y - 62); g.lineTo(x, y - 134 + b); g.moveTo(x + l[0], y + l[1]); g.lineTo(x, y - 120 + b); g.lineTo(x + r[0], y + r[1]); g.stroke();
    g.beginPath(); g.arc(x, y - 164 + b, 30, 0, 7); g.stroke();
    g.beginPath(); g.arc(x - 10, y - 168 + b, 3.5, 0, 7); g.arc(x + 10, y - 168 + b, 3.5, 0, 7); g.fill();
    g.lineWidth = 4; g.beginPath(); if (pose === 'down' || pose === 'think') { g.arc(x, y - 146 + b, 8, Math.PI * 1.15, Math.PI * 1.85); } else g.arc(x, y - 158 + b, 9, Math.PI * .15, Math.PI * .85); g.stroke(); });
}
// a little person seen from the side and slightly above, for the isometric scene
function figure(g, x, y, coat, step) {
  g.fillStyle = 'rgba(40,50,45,.18)'; g.beginPath(); g.ellipse(x + 6, y + 2, 17, 7, 0, 0, 7); g.fill();
  g.strokeStyle = '#33443c'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 4, y - 18); g.lineTo(x - 5 - step * 7, y); g.moveTo(x + 4, y - 18); g.lineTo(x + 5 + step * 7, y); g.stroke();
  g.fillStyle = coat; g.beginPath(); g.roundRect(x - 10, y - 48, 20, 32, 8); g.fill(); g.fillStyle = '#e7b992'; g.beginPath(); g.arc(x, y - 57, 9, 0, 7); g.fill(); g.fillStyle = '#3a2f2a'; g.beginPath(); g.arc(x, y - 59, 9, Math.PI, 0); g.fill();
}
// Reel Maker's own pixel helper for the screencast look
function buddy(api, x, y, t0) {
  const map = ['....a....', '....a....', '.bbbbbbb.', 'bbbbbbbbb', 'bbwwbwwbb', 'bbwkbwkbb', 'bbbbbbbbb', '.bbmmmbb.', '.bbbbbbb.', '..l...l..'];
  api.custom(t0, t => { const g = api.g, u = Math.min(1, (t - t0) / .35), hop = Math.max(0, Math.sin((t - t0) * 7)) * 34 * Math.max(0, 1 - (t - t0) / 1.4), blink = (t % 3.1) < .12, s = 10; g.globalAlpha *= u;
    map.forEach((row, r) => [...row].forEach((c, i) => { if (c === '.') return; g.fillStyle = c === 'a' ? '#e4572e' : c === 'w' ? (blink ? '#3f6fe0' : '#fff') : c === 'k' ? (blink ? '#3f6fe0' : '#1b2a52') : c === 'm' ? '#1b2a52' : '#3f6fe0'; g.fillRect(x + i * s, y + r * s - hop, s + .6, s + .6); })); });
}

/* ----- the looks ----- */
const DRAWN = {
  blueprint: {
    ink: '#e7f0f9', soft: '#21468c', inv: '#16326b', accent: '#c8382e', table: '#0d1116', sheet: '#1f4489', font: HAND, outline: 'rgba(25,55,115,.9)',
    cap: {bg: 'rgba(9,22,56,.93)', line: '#e7f0f9', text: '#e7f0f9', label: 'NOTE'},
    title(api, s, i) { api.text('FIG. ' + (i + 1), 500, 40, 34, s.start + .05, {bold: false, a: .75}); api.text(s.title, 500, 166, 70, s.start + .1, {maxW: 860, lines: 2}); api.line([[190, 254], [810, 254]], s.start + .4, .35, {w: 2.5}); },
  },
  sketchnote: {
    ink: '#202024', soft: '#ffe58a', inv: '#fffdf6', accent: '#e5484d', table: '#dcd5c4', sheet: '#fbf8f0', font: HAND, stroke: Strokes.marker,
    cap: {bg: '#ffffff', line: '#202024', text: '#202024', hot: '#e5484d', radius: 20},
    paper(p, info) { const {w, h, k, r} = info; flat(p, w, h, '#fbf8f0'); p.fillStyle = 'rgba(60,60,70,.16)'; for (let y = 20 * k; y < h; y += 40 * k) for (let x = 20 * k; x < w; x += 40 * k) p.fillRect(x, y, 2.4 * k * 1.4, 2.4 * k * 1.4); grain(p, w, h, r, 'rgba(255,255,255,.5)', 'rgba(90,80,60,.06)', 6000); },
    under(api, x, y, w, h, t0) { under(api, t0, g => { g.fillStyle = 'rgba(32,32,36,.14)'; g.fillRect(x + 12, y + 14, w, h); g.fillStyle = '#fffdf8'; g.fillRect(x, y, w, h); }); },
    title(api, s, i) { const t = s.start;
      under(api, t + .05, (g, u) => { g.fillStyle = '#ffd84d'; g.beginPath(); g.moveTo(105, 112); g.lineTo(105 + 790 * u, 100); g.lineTo(105 + 790 * u, 200); g.lineTo(110, 208); g.fill(); });
      api.line([[105, 100], [45, 96], [80, 150], [40, 204], [105, 208]], t + .2, .4, {w: 5}); api.line([[895, 100], [955, 96], [920, 150], [960, 204], [895, 208]], t + .25, .4, {w: 5}); api.line([[105, 100], [895, 100], [895, 208], [105, 208], [105, 99]], t + .1, .45, {w: 4});
      api.text(s.title, 500, 154, 62, t + .3, {maxW: 740, lines: 2}); api.circle(95, 50, 36, t + .2, .25, {w: 5}); api.text(String(i + 1), 95, 54, 46, t + .35); },
    deco(api, s, i) { const t = s.start + .9, x = i % 2 ? 90 : 910, y = 262; for (const [dx, dy] of [[0, -34], [30, -18], [-30, -18]]) api.line([[x + dx * .45, y + dy * .45], [x + dx, y + dy]], t, .15, {w: 5, col: '#e5484d'});
      api.line([[380, 1108], [440, 1094], [500, 1110], [560, 1094], [620, 1106]], t + .2, .4, {w: 5, col: '#f0b400'}); },
  },
  'ipad-sketch': {
    leftHead: true, ink: '#4a3527', soft: '#ecd9ae', inv: '#fbf3e2', accent: '#b4443a', table: '#ddd0b6', sheet: '#f5ecd9', font: HAND, stroke: Strokes.brush,
    cap: {bg: 'rgba(253,247,233,.94)', text: '#4a3527', hot: '#b4443a', radius: 16, line: 'rgba(74,53,39,.3)'},
    paper(p, info) { const {w, h, r} = info; flat(p, w, h, '#f5ecd9'); for (let i = 0; i < 140; i++) { const x = r() * w, y = r() * h, R = 60 + r() * 220, gr = p.createRadialGradient(x, y, 0, x, y, R); const tone = r() > .5 ? '255,252,240' : '190,160,110'; gr.addColorStop(0, `rgba(${tone},${tone[0] === '2' ? .3 : .08})`); gr.addColorStop(1, `rgba(${tone},0)`); p.fillStyle = gr; p.fillRect(x - R, y - R, R * 2, R * 2); } grain(p, w, h, r, 'rgba(255,255,255,.55)', 'rgba(120,90,50,.1)'); },
    under(api, x, y, w, h, t0) { const col = ['217,164,65', '126,152,96', '199,108,84', '112,146,172'][Math.abs(Math.round((x + y) / 50)) % 4];
      under(api, t0 + .15, g => { for (const [o, a, seed] of [[10, .2, 1], [-4, .14, 6]]) { g.fillStyle = `rgba(${col},${a})`; const path = shaky([[x + o, y + o], [x + w + o, y + o * .4], [x + w + o * .6, y + h + o], [x + o * .3, y + h + o * .8], [x + o, y + o]], 26, seed, 40); g.beginPath(); g.moveTo(...path[0]); path.forEach(q => g.lineTo(...q)); g.fill(); } }); },
    title(api, s, i) { const t = s.start; ['#a9bb7d', '#dcb75c', '#c6864d', '#8a5a3b'].forEach((c, k) => api.fill(690 + k * 62, 30, 44, 44, t + .2 + k * .08, {col: c, r: 6}));
      api.text(s.title, 70, 165, 70, t + .1, {align: 'left', maxW: 860, lines: 2}); api.line([[72, 240], [260, 232], [480, 242], [640, 234]], t + .5, .4, {w: 6, col: '#b4443a'}); api.text(String(i + 1) + '.', 90, 52, 44, t + .1, {bold: false}); },
  },
  'stick-explainer': {
    leftHead: true, ink: '#1d1d1f', soft: '#ffe0d8', inv: '#ffffff', accent: '#e8492b', table: '#d8d4ca', sheet: '#f5f2eb', font: SANS, content: {k: .76, cy: 565},
    cap: {bg: '#ffffff', text: '#1d1d1f', hot: '#e8492b', radius: 14, line: 'rgba(29,29,31,.16)'},
    paper(p, info) { const {w, h, r} = info; flat(p, w, h, '#f5f2eb'); grain(p, w, h, r, 'rgba(255,255,255,.6)', 'rgba(80,70,50,.05)', 7000); },
    title(api, s, i) { api.text(`STEP ${i + 1} / ${api.n}`, 72, 52, 28, s.start + .05, {align: 'left', col: '#8d8980', spacing: '5px'}); leftTitle(api, s, {size: 64}); },
    deco(api, s, i) { const t = s.start + .35, red = '#e8492b', ink = '#1d1d1f', Y = 1085;
      api.line([[60, Y + 4], [940, Y + 4]], t - .2, .4, {w: 3, col: '#c9c4b8'});
      for (let k = 0; k < api.n; k++) api.fill(500 - api.n * 22 + k * 44, 1122, 18, 18, t, {col: k <= i ? red : '#cfcabf', r: 9});
      if (s.type === 'compare') { stick(api, 200, Y, t, ink, 'down', 1); stick(api, 800, Y, t + .5, red, 'cheer', 2); }
      else if (s.type === 'cta') { stick(api, 210, Y, t, red, 'wave', 1); stick(api, 790, Y, t + .2, ink, 'cheer', 2); }
      else if (s.type === 'message') { stick(api, 200, Y, t, red, 'shrug', 1); stick(api, 800, Y, t + .3, ink, 'think', 2); }
      else { const pose = s.type === 'hook' ? 'shrug' : s.type === 'stat' ? 'cheer' : s.type === 'list' ? 'stand' : ['point', 'think', 'point', 'shrug'][i % 4];
        stick(api, i % 2 ? 790 : 210, Y, t, red, pose, i); stick(api, i % 2 ? 250 : 750, Y, t + .4, ink, s.type === 'hook' ? 'think' : 'stand', i + 3); }
      if (s.type === 'hook') api.text('?', i % 2 ? 870 : 290, 900, 90, t + .5, {col: red}); },
  },
  'halftone-dossier': {
    leftHead: true, ink: '#1f2547', soft: '#ffd34d', inv: '#fff6df', accent: '#e4466b', table: '#bfb293', sheet: '#efe4c8', font: SANS,
    cap: {bg: '#1f2547', text: '#fff6df', hot: '#ffd34d', radius: 6},
    paper(p, info) { const {w, h, k, r, PW, PH} = info; flat(p, w, h, '#efe4c8');
      p.strokeStyle = 'rgba(31,37,71,.13)'; p.lineWidth = 1; for (let y = 90 * k; y < h; y += 92 * k) { p.beginPath(); p.moveTo(0, y); p.lineTo(w, y); p.stroke(); }
      eachSlot(info, (x, y, i) => { if (info.across(i)) return; const cx = x + info.cx * k, cy = y + (660 + info.dy) * k; p.fillStyle = i % 2 ? 'rgba(228,70,107,.5)' : 'rgba(53,86,168,.55)';
        for (let dy = -520; dy <= 520; dy += 22) for (let dx = -500; dx <= 500; dx += 22) { const ox = dx + (Math.round(dy / 22) % 2 ? 11 : 0), d = Math.hypot(ox, dy * .95), size = Math.max(0, 1 - Math.abs(d - 420) / 120) * 8.6; if (size < 1.2) continue; p.beginPath(); p.arc(cx + ox * k, cy + dy * k, size * k, 0, 7); p.fill(); } });
      grain(p, w, h, r, 'rgba(255,255,255,.45)', 'rgba(70,55,30,.13)'); },
    under(api, x, y, w, h, t0) { under(api, t0, g => { g.fillStyle = 'rgba(31,37,71,.85)'; g.fillRect(x + 12, y + 12, w, h); g.fillStyle = '#fff6df'; g.fillRect(x, y, w, h); }); },
    title(api, s, i) { const t = s.start; api.fill(70, 28, 290, 58, t, {col: '#1f2547', r: 4}); api.text(`CASE No. ${String(i + 1).padStart(3, '0')}`, 215, 58, 32, t + .1, {col: '#ffd34d', maxW: 260});
      api.box(790, 30, 140, 54, t + .2, .3, {w: 5, col: '#e4466b', dash: [200, 0]}); api.text('FILE', 860, 59, 34, t + .35, {col: '#e4466b', spacing: '6px'}); leftTitle(api, s, {size: 64}); },
    deco(api, s) { api.line([[70, 1112], [930, 1112]], s.start + .4, .4, {w: 3}); for (let k = 0; k <= 20; k++) api.line([[70 + k * 43, 1112], [70 + k * 43, k % 5 ? 1124 : 1138]], s.start + .5 + k * .01, .08, {w: 2.5}); },
  },
  'hardcore-info': {
    leftHead: true, ink: '#3a3f47', soft: '#ffe1d4', inv: '#ffffff', accent: '#f0501e', table: '#dededb', sheet: '#fbfbf9', font: SANS, stroke: Strokes.thin, content: {k: .86, cy: 650},
    cap: {bg: 'rgba(255,255,255,.96)', text: '#23262b', hot: '#f0501e', bar: '#3a3f47', align: 'left'},
    paper(p, info) { const {w, h, k} = info; flat(p, w, h, '#fbfbf9'); p.strokeStyle = 'rgba(58,63,71,.06)'; p.lineWidth = 1; for (let x = -h; x < w; x += 120 * k) { p.beginPath(); p.moveTo(x, 0); p.lineTo(x + h * 1.73, h); p.stroke(); p.beginPath(); p.moveTo(x + h * 1.73, 0); p.lineTo(x, h); p.stroke(); } },
    under(api, x, y, w, h, t0) { block(api, x, y, w, h, t0, 20, '#ffffff', '#d9dade', '#c6c8cd'); },
    title(api, s, i) { const t = s.start; leftTitle(api, s, {size: 70}); api.circle(80, 268, 9, t + .5, .15, {w: 5, col: '#f0501e'}); api.line([[92, 268], [330, 268]], t + .6, .35, {w: 3, col: '#f0501e'}); api.text(`Fig. ${i + 1}`, 930, 50, 30, t + .1, {col: '#9a9ea6', maxW: 140}); },
    deco(api, s) { const t = s.start + .5, [l, , w] = api.FRAME, top = api.wide ? 110 : 330, foot = api.wide ? 900 : 1060; api.frame(() => { for (const x of [l + 4, l + w - 4]) { api.line([[x, top], [x, foot]], t, .5, {w: 2, col: '#b9bcc2'}); for (const y of [top, (top + foot) / 2, foot]) api.line([[x - 12, y], [x + 12, y]], t + .4, .1, {w: 2, col: '#b9bcc2'}); } }); },
  },
  'living-screencast': {
    ink: '#2b2926', soft: '#f6e3d8', inv: '#ffffff', accent: '#e4572e', table: '#e6d5c8', sheet: '#ecdcd0', font: SANS, content: {k: .84, cy: 610}, wideDy: 70, nib: false, cursor: true,
    cap: {bg: 'rgba(32,30,28,.9)', text: '#ffffff', hot: '#ffb08f', radius: 26},
    paper(p, info) { const {w, h} = info, bg = p.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#f1e0d2'); bg.addColorStop(1, '#d9cde4'); p.fillStyle = bg; p.fillRect(0, 0, w, h); },
    window(api, t0) { const [x, y, w, h] = api.FRAME, cx = x + w / 2, cy = y + h / 2; api.frame(() => under(api, t0, (g, u) => { g.translate(cx, cy); g.scale(.94 + .06 * u, .94 + .06 * u); g.translate(-cx, -cy); g.shadowColor = 'rgba(60,40,30,.26)'; g.shadowBlur = 24; g.shadowOffsetY = 10; g.fillStyle = '#fdfcfb'; g.beginPath(); g.roundRect(x, y, w, h, 26); g.fill(); g.shadowColor = 'transparent';
      g.fillStyle = '#f1eeea'; g.beginPath(); g.roundRect(x, y, w, 72, [26, 26, 0, 0]); g.fill(); ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(x + 40 + i * 36, y + 36, 11, 0, 7); g.fill(); }); })); },
    title(api, s, i) { this.window(api, Math.max(0, s.start - .25)); const [fx, fy, fw] = api.FRAME; api.frame(() => api.text([api.D.brand.name, `${i + 1} of ${api.n}`].filter(Boolean).join('  ·  '), fx + fw / 2 + 40, fy + 37, 28, s.start, {col: '#8b857e', maxW: 600, bold: false})); api.text(s.title, 500, 180, 60, s.start + .15, {maxW: 840, lines: 2}); },
    deco(api, s, i) { if (api.wide) api.frame(() => buddy(api, i % 2 ? 80 : 760, 800, s.start + .3)); else buddy(api, i % 2 ? 66 : 840, 1010, s.start + .3); },
    over(api, t, {pen}) { const {g, W, D, wide} = api;
      g.fillStyle = 'rgba(255,255,255,.82)'; g.fillRect(0, 0, W, wide ? 46 : 62); g.fillStyle = '#2b2926'; g.textBaseline = 'middle'; g.font = `700 ${wide ? 22 : 28}px ${SANS}`; const y = wide ? 24 : 32; g.textAlign = 'left'; g.fillText(D.brand.name || 'Desktop', 34, y); g.font = `400 ${wide ? 22 : 28}px ${SANS}`; g.fillText('File    Edit    View    Help', 34 + g.measureText(D.brand.name || 'Desktop').width + 60, y); g.textAlign = 'right'; g.fillText('9:41', W - 34, y);
      if (!pen) return; const [x, py] = pen; g.save(); g.translate(x, py); g.scale(wide ? 1.2 : 1.6, wide ? 1.2 : 1.6); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 10; g.fillStyle = '#fff'; g.strokeStyle = '#1b1b1b'; g.lineWidth = 2.6; g.lineJoin = 'round'; g.beginPath(); [[0, 0], [0, 34], [9, 26], [15, 40], [22, 37], [16, 23], [28, 23]].forEach((q, k) => k ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.fill(); g.stroke(); g.restore(); },
  },
  'hologram-hud': {
    leftHead: true, ink: '#8ff3ff', soft: '#0b3442', inv: '#03131b', accent: '#ffc857', table: '#020a10', sheet: '#041119', font: SANS, stroke: Strokes.glow, glow: '#22d3ee', stampBg: 'rgba(3,19,27,.92)',
    cap: {bg: 'rgba(3,22,32,.86)', line: '#2aa9c2', text: '#d9fbff', hot: '#ffc857', radius: 4},
    paper(p, info) { const {w, h, k, PW, PH} = info; flat(p, w, h, '#041119'); p.strokeStyle = 'rgba(80,220,240,.07)'; p.lineWidth = 1; for (let x = 0; x < w; x += 50 * k) { p.beginPath(); p.moveTo(x, 0); p.lineTo(x, h); p.stroke(); } for (let y = 0; y < h; y += 50 * k) { p.beginPath(); p.moveTo(0, y); p.lineTo(w, y); p.stroke(); }
      eachSlot(info, (x, y, i) => { if (info.across(i)) return; const cx = x + info.cx * k, cy = y + (650 + info.dy) * k, gr = p.createRadialGradient(cx, cy, 0, cx, cy, 560 * k); gr.addColorStop(0, 'rgba(34,190,225,.2)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); p.fillStyle = gr; p.fillRect(x, y, PW * k, PH * k);
        p.strokeStyle = 'rgba(90,230,255,.24)'; for (const R of [200, 300, 410]) { p.beginPath(); p.ellipse(cx, y + (1040 + info.dy) * k, R * k, R * .2 * k, 0, 0, 7); p.stroke(); } }); },
    under(api, x, y, w, h, t0) { under(api, t0, g => { g.fillStyle = 'rgba(40,190,225,.11)'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(143,243,255,.9)'; for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) g.fillRect(cx - 6, cy - 6, 12, 12); }); },
    title(api, s, i) { const t = s.start; api.text(`SCAN ${String(i + 1).padStart(2, '0')} // ${String(api.n).padStart(2, '0')}`, 70, 50, 28, t, {align: 'left', col: '#ffc857', spacing: '6px'}); leftTitle(api, s, {size: 60}); api.line([[70, 250], [420, 250], [450, 270], [930, 270]], t + .45, .5, {w: 2.5}); },
    deco(api, s) { const t = s.start + .2, [l, , w] = api.FRAME, top = api.wide ? 50 : 14, foot = api.wide ? 940 : 1130; api.frame(() => { for (const [x, y, dx, dy] of [[l, top, 1, 1], [l + w, top, -1, 1], [l, foot, 1, -1], [l + w, foot, -1, -1]]) api.line([[x + dx * 70, y], [x, y], [x, y + dy * 70]], t, .3, {w: 4}); }); },
    over(api, t) { const {g, W, H} = api; g.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < H; y += 6) g.fillRect(0, y, W, 2); const y = (t * 320) % (H + 500) - 250, gr = g.createLinearGradient(0, y - 120, 0, y); gr.addColorStop(0, 'rgba(90,230,255,0)'); gr.addColorStop(1, 'rgba(90,230,255,.11)'); g.fillStyle = gr; g.fillRect(0, y - 120, W, 120); },
  },
  'firefly-pointillism': {
    ink: '#ffe6a3', soft: '#1d2a1c', inv: '#10160f', accent: '#ff9d5c', table: '#03070a', sheet: '#060d0f', font: HAND, stroke: Strokes.dots, glow: '#ffb347', stampBg: 'rgba(10,16,12,.92)',
    cap: {bg: 'rgba(3,8,8,.72)', text: '#fff0c4', hot: '#ffc15e', radius: 26, glow: '#ff9d2e'},
    paper(p, info) { const {w, h, k, r} = info; const bg = p.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#060c12'); bg.addColorStop(1, '#0a130f'); p.fillStyle = bg; p.fillRect(0, 0, w, h); for (let i = 0; i < w * h / 700; i++) { const a = r(); p.fillStyle = `rgba(${a > .8 ? '255,214,140' : '150,180,170'},${.08 + r() * .32})`; p.beginPath(); p.arc(r() * w, r() * h, (.6 + r() * 1.8) * k, 0, 7); p.fill(); } },
    title(api, s) { centred(api, s, 70); },
    over(api, t) { const {g, W, H, wide} = api, base = H - (wide ? 70 : 150), img = sprite('#ffd27a');
      g.fillStyle = '#050c08'; g.beginPath(); g.moveTo(0, H); g.lineTo(0, base + 40); g.bezierCurveTo(W * .25, base - 60, W * .55, base + 70, W, base - 20); g.lineTo(W, H); g.fill();
      for (let i = 0; i < 260; i++) { const x = (noise(i, 1, 2) + .5) * W, hill = base + 40 - 60 * Math.sin(x / W * Math.PI * 1.6), y = hill + (noise(i, 7, 5) + .5) * 90; g.strokeStyle = 'rgba(150,200,120,.34)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(t + i) * 3, y - 12 - (noise(i, 3, 1) + .5) * 16); g.stroke(); }
      g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 46; i++) { const x = ((noise(i, 2, 7) + .5) * W + Math.sin(t * .5 + i * 1.7) * 60), y = ((noise(i, 5, 3) + .5) * H + Math.cos(t * .37 + i) * 48), r = 9 + (noise(i, i, 1) + .5) * 16; g.globalAlpha = Math.max(0, Math.sin(t * 1.4 + i * 2.1)) * .8; g.drawImage(img, x - r, y - r, r * 2, r * 2); } },
  },
  'isometric-picture-book': {
    ink: '#2f423a', soft: '#cfe3d6', inv: '#fffaf0', accent: '#c8553d', table: '#cfc5ae', sheet: '#efe8d8', font: SANS, content: {k: .78, cy: 560},
    cap: {bg: 'rgba(255,251,242,.96)', text: '#27362f', hot: '#c8553d', radius: 18, line: 'rgba(47,66,58,.18)'},
    paper(p, info) { const {w, h, k, r, PW} = info; flat(p, w, h, '#efe8d8'); grain(p, w, h, r, 'rgba(255,255,255,.55)', 'rgba(90,75,45,.07)', 9000);
      eachSlot(info, (x, y, i) => { if (info.across(i)) return; p.save(); p.translate(x, y); p.scale(k, k); const face = (colour, pts) => { p.fillStyle = colour; p.beginPath(); pts.forEach((q, i) => i ? p.lineTo(...q) : p.moveTo(...q)); p.fill(); }, cx = info.cx, cy = 960 + info.dy;
        face('rgba(70,60,40,.16)', [[cx - 470, cy + 46], [cx + 6, cy + 214], [cx + 480, cy + 52], [cx, cy - 90]]); face('#2f7d63', [[cx - 470, cy], [cx, cy + 165], [cx, cy + 195], [cx - 470, cy + 30]]); face('#215a47', [[cx, cy + 165], [cx + 470, cy], [cx + 470, cy + 30], [cx, cy + 195]]); face('#dfd2b4', [[cx - 470, cy], [cx, cy - 165], [cx + 470, cy], [cx, cy + 165]]);
        p.strokeStyle = 'rgba(47,66,58,.16)'; p.lineWidth = 2; for (let i = 1; i < 6; i++) { p.beginPath(); p.moveTo(cx - 470 + i * 78, cy - i * 27.5); p.lineTo(cx + i * 78, cy + 165 - i * 27.5); p.moveTo(cx - 470 + i * 78, cy + i * 27.5); p.lineTo(cx + i * 78, cy - 165 + i * 27.5); p.stroke(); } p.restore(); }); },
    under(api, x, y, w, h, t0) { block(api, x, y, w, h, t0, 24, '#fffdf6', '#2f7d63', '#215a47'); },
    title(api, s) { centred(api, s, 62); api.fill(440, 244, 120, 10, s.start + .4, {col: '#c8553d', r: 5}); },
    deco(api, s, i) { const coats = ['#c8553d', '#3f6f8f', '#d9a441', '#6b5b95', '#2f7d63'];
      api.custom(s.start + .2, t => { const g = api.g, people = [];
        for (let k = 0; k < 9; k++) { const lane = k % 2, p = ((noise(k, i, 3) + .5) + (t - s.start) * (.035 + .02 * lane)) % 1, x = lane ? 110 + p * 390 : 500 + p * 390, y = lane ? 966 + p * 137 : 1103 - p * 137; people.push([x, y - (lane ? 8 : 30), coats[(k + i) % 5], Math.sin(t * 8 + k)]); }
        people.sort((a, b) => a[1] - b[1]).forEach(q => figure(g, ...q)); }); },
  },
};
