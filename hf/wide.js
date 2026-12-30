// Widescreen (16:9) layouts for YouTube: text beside the visual, screenshots in a browser window, calm movement.
// Loaded by template.html, which supplies el, esc, icon, enter, zoomTo, squeeze and the timeline (and passes in title and mark).
function wideLayouts(title, mark) {
  const lift = (e, at, from = {}) => enter(e, {autoAlpha:0, y:50, ...from}, {autoAlpha:1, x:0, y:0, duration:.6, ease:'power3.out'}, at);
  const size = (s, short, long) => [...String(s.title)].length <= 28 ? short : long;
  const head = (parent, s, at, px) => title(parent, s.title, at, null, px || size(s, 84, 68), 'wt');
  // headline on one side, something to look at on the other
  function split(box, s, at, cls = '', px) {
    const w = el(box, 'wrap ' + cls), text = el(w, 'col');
    head(text, s, at, px);
    enter(el(text, 'kicker'), {scaleX:0}, {scaleX:1, duration:.6, ease:'expo.out'}, at + .4);
    return el(w, 'vis');
  }
  const badge = (vis, name, at) => mark(vis, name, at, 'position:relative');
  const picture = (vis, src, at, bare) => lift(el(vis, bare ? 'wpic bare' : 'wpic', `<img src="${esc(src)}" alt="">`), at + .25);
  const browser = (parent, inner, style) => el(parent, 'bw', `<div class="bwbar"><u></u><u></u><u></u><em></em></div>${inner}`, style);
  // a scene with text of its own can carry a picture too
  const own = (parent, s, at, cls) => { if (s.pic) lift(el(parent, `wpic ${cls}${s.bare ? ' bare' : ''}`, `<img src="${esc(s.pic)}" alt="">`), at + .35); };
  const arrow = '<svg viewBox="0 0 20 26"><path d="M1 1v19l5-4 4 9 5-2-4-9h7z" fill="#fff" stroke="#101828" stroke-width="1.6" stroke-linejoin="round"/></svg>';

  // a screenshot in a window that takes its shape
  function screenshot(box, s, at, len) {
    squeeze(title(box, s.title, at, null, 56, 'wt top'));
    const win = browser(box, `<div class="view"><img src="${esc(s.photo)}" alt=""></div>`), img = win.querySelector('img'), view = img.parentNode;
    const shape = () => {
      const ratio = img.naturalWidth / img.naturalHeight || 16/9, h = Math.min(640, Math.round(1500 / ratio)), w = Math.round(h * ratio);
      const wide = Math.max(w, 640);
      win.style.width = wide + 'px'; win.style.left = (1920 - wide) / 2 + 'px'; win.style.top = Math.round(540 - (h + 58) / 2) + 'px'; view.style.height = h + 'px';
    };
    win.style.cssText = 'left:240px;top:200px;width:1440px'; view.style.height = '600px';
    if (img.complete && img.naturalWidth) shape(); else img.addEventListener('load', shape, {once:true});
    lift(win, at + .2);
    zoomTo(img, view, s, at, len);
  }

  return {
    hook(box, s, at) { const v = split(box, s, at, '', size(s, 108, 82)); s.pic ? picture(v, s.pic, at, s.bare) : s.shapes?.length ? sketch(v, s, at, 'position:relative;width:740px') : badge(v, s.icon, at); },
    point(box, s, at) { const v = split(box, s, at, points++ % 2 ? 'flip' : ''); s.pic ? picture(v, s.pic, at, s.bare) : s.shapes?.length ? sketch(v, s, at, 'position:relative;width:740px') : badge(v, s.icon, at); },
    list(box, s, at) {
      const v = split(box, s, at); own(v.parentNode.firstChild, s, at, 'side');
      const list = el(v, 'wlist'), rows = s.items.slice(0,4), step = Math.min(1, Math.max(.3, (s.voice - 1.2) / rows.length));
      rows.forEach((x,i) => { const r = el(list, 'wrow glass', `<div class="badge"><svg viewBox="-30 -30 60 60"><path d="M-17 1L-5 13L18 -13" fill="none" style="stroke:var(--tick)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="60"/></svg></div><div>${esc(x)}</div>`);
        lift(r, at+.5+i*step, {x:80, y:0}); tl.fromTo(r.querySelector('path'), {strokeDashoffset:60}, {strokeDashoffset:0, duration:.4}, at+.75+i*step); });
    },
    compare(box, s, at) {
      const w = el(box, 'wrap stack'); head(w, s, at); own(w, s, at, 'mid');
      const row = el(w, 'wcards');
      lift(el(row, 'wcard glass bad', `<i>✕</i><div>${esc(s.items[0])}</div>`), at+.45, {x:-80, y:0});
      lift(el(row, 'wcard glass good', `<i>✓</i><div>${esc(s.items[1])}</div>`), at+Math.max(1.2, s.voice*.45), {x:80, y:0});
    },
    stat(box, s, at) {
      const w = el(box, 'wrap'), n = [...String(s.big)].length, vis = el(w, 'vis');
      if (s.pic) { vis.style.flexDirection = 'column'; own(vis, s, at, 'side'); }
      const e = el(vis, 'wstat', esc(s.big), `font-size:${s.pic ? (n<=4?220:170) : (n<=4?300:220)}px`), text = el(w, 'col');
      head(text, s, at);
      if (s.items[0]) lift(el(text, 'wlabel', esc(s.items[0])), at+.9);
      e.style.maxWidth = '100%'; e.style.overflow = 'hidden'; squeeze(e, 80);
      enter(e, {scale:1.4, autoAlpha:0}, {scale:1, autoAlpha:1, duration:.55, ease:'power3.out'}, at+.3);
    },
    steps(box, s, at) {
      const v = split(box, s, at, 'sidebar'); own(v.parentNode.firstChild, s, at, 'side');
      const win = browser(v, `<div class="menu"><h4>${esc(s.big)}</h4></div>`), menu = win.querySelector('.menu'), tap = Math.min(Math.max(s.tap|0,0), s.items.length-1);
      lift(win, at+.2);
      const rows = s.items.slice(0,5).map((x,i) => { const o = el(menu, 'opt', `<u></u><span>${esc(x)}</span>`); lift(o, at+.5+i*.12, {x:40, y:0}); return o; });
      const row = rows[tap];
      if (!row) return;
      const hit = at + Math.max(1.6, s.voice*.55), cur = el(menu, 'wcursor', arrow, `left:62%;top:${row.offsetTop + row.offsetHeight/2}px`);
      tl.fromTo(cur, {x:220, y:200, autoAlpha:0}, {x:0, y:0, autoAlpha:1, duration:.8, ease:'power3.inOut'}, hit-.85);
      tl.to(cur, {scale:.85, duration:.1, yoyo:true, repeat:1}, hit);
      tl.to(row, {backgroundColor:'#1fb866', color:'#ffffff', duration:.3}, hit); tl.to(row.querySelector('u'), {backgroundColor:'#ffffff', duration:.2}, hit);
    },
    message(box, s, at) {
      const v = split(box, s, at); own(v.parentNode.firstChild, s, at, 'side');
      const chat = el(v, 'wchat', `<h4>${esc(s.big)}</h4>`);
      lift(chat, at+.25);
      enter(el(chat, 'bubble', esc(s.items[0])), {scale:0}, {scale:1, duration:.6, ease:'back.out(1.4)'}, at+.9);
    },
    photo(box, s, at, len) {
      // a JPEG with no spot to zoom to is taken to be a real photograph, so it fills the screen
      if (s.card && !s.bare && !s.focus && /\.jpe?g($|\?)/i.test(s.photo)) {
        box.parentNode.classList.add('onphoto');
        const img = document.createElement('img'); img.className = 'photo'; img.src = s.photo; box.append(img); el(box, 'shade');
        if (STYLE !== 'calm') tl.fromTo(img, {scale:1.02}, {scale:1.12, duration:len, ease:'none'}, at);
        head(box, s, at, 72).classList.add('lower');
      } else if (s.card && !(s.bare && !s.focus)) screenshot(box, s, at, len);
      else { const v = split(box, s, at); lift(el(v, s.bare ? 'wtall bare' : 'wtall', `<img src="${esc(s.photo)}" alt="">`), at+.25); }
    },
    cta(box, s, at, len) {
      const w = el(box, 'wrap stack');
      const named = D.endlogo !== false && (D.brand.logo || (D.brand.name && D.brand.name !== 'Your brand'));
      if (s.pic) lift(el(w, s.bare ? 'wpic low bare' : 'wpic low', `<img src="${esc(s.pic)}" alt="">`), at+.2);   // replaces the logo
      else if (named) lift(el(w, 'logo wlogo', D.brand.logo ? `<img src="${esc(D.brand.logo)}" alt="">` : esc(D.brand.name)), at+.2);
      head(w, s, at, size(s, 96, 74));
      if (s.big) {
        const c = el(w, 'wcta', `<b>${esc(s.big)}</b>`), b = c.firstChild, press = at + Math.min(len-.9, 2.1);
        lift(c, at+.7);
        if (STYLE === 'calm') { if (D.brand.site) lift(el(w, 'wsite', esc(D.brand.site)), at+1.1); return; }   // a still button
        const cur = el(c, 'wcursor', arrow, 'left:58%;top:55%');
        tl.fromTo(cur, {x:240, y:120, autoAlpha:0}, {x:0, y:0, autoAlpha:1, duration:.8, ease:'power3.inOut'}, press-.8);
        tl.to(b, {scale:.95, duration:.1, yoyo:true, repeat:1}, press); tl.to(cur, {scale:.85, duration:.1, yoyo:true, repeat:1}, press);
      }
      if (D.brand.site) lift(el(w, 'wsite', esc(D.brand.site)), at+1.1);
    }
  };
}
