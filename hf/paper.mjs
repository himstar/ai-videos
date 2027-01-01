// Draws a 3D story or a drawn style: a page, photographed frame by frame on the graphics chip. Called by render.mjs, or on its own for stills of a 3D story:
//   node paper.mjs <timeline.json> <folder for stills> <second> [<second> ...]
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {createReadStream, existsSync, readFileSync, mkdirSync, writeFileSync, rmSync} from 'node:fs';
import {join, dirname, extname, resolve, sep} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {cpus, freemem} from 'node:os';
import puppeteer from 'puppeteer-core';
import {findBrowser} from './browser.mjs';

const here = dirname(fileURLToPath(import.meta.url)), FPS = 30;
const TYPES = {'.js': 'text/javascript', '.ttf': 'font/ttf', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp'};

// the page and its files, on this computer only
function serve(data, dir, page = 'paper/page.html') {
  const html = readFileSync(join(here, page), 'utf8').replace('/*__DATA__*/null', () => JSON.stringify(data).replace(/</g, '\\u003c'));
  const server = createServer((q, a) => {
    const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (p === '/') { a.writeHead(200, {'content-type': 'text/html; charset=utf-8'}); return a.end(html); }
    const [root, rest] = p.startsWith('/paper/') ? [join(here, 'paper'), p.slice(7)] : p.startsWith('/fonts/') ? [join(here, 'fonts'), p.slice(7)] : [dir, p.slice(1)];
    const f = resolve(root, rest);
    if (!f.startsWith(resolve(root) + sep) || !existsSync(f)) { a.writeHead(404); return a.end(); }
    a.writeHead(200, {'content-type': TYPES[extname(f)] || 'application/octet-stream'}); createReadStream(f).pipe(a);
  });
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok(server)));
}

async function open(port, data) {
  const path = findBrowser(), wide = data.shape === 'wide';
  const browser = await puppeteer.launch({executablePath: path, headless: path.includes('headless-shell') ? 'shell' : true, protocolTimeout: 240000,
    args: [...(process.platform === 'darwin' ? ['--use-angle=metal'] : []), '--enable-gpu', '--ignore-gpu-blocklist', '--force-color-profile=srgb', '--hide-scrollbars']});
  try {
    const page = await browser.newPage(); let wrong = '';
    page.on('pageerror', e => { wrong ||= e.message; });
    await page.setViewport(wide ? {width: 1920, height: 1080} : {width: 1080, height: 1920});
    await page.goto(`http://127.0.0.1:${port}/`, {waitUntil: 'load'});
    await page.waitForFunction('window.READY === true', {timeout: 120000}).catch(e => { throw new Error(wrong || e.message); });
    return {browser, page, trouble: () => wrong};
  } catch (e) { await browser.close(); throw e; }
}
const shoot = async (p, t, type = 'jpeg') => { await p.page.evaluate(t => window.render(t), t); if (p.trouble()) throw new Error(p.trouble()); return p.page.screenshot(type === 'jpeg' ? {type, quality: 94} : {type}); };

export async function stills(data, dir, out, times) {
  const server = await serve(data, dir); mkdirSync(out, {recursive: true}); let p;
  try { p = await open(server.address().port, data); for (const t of times) writeFileSync(join(out, `t_${t}.jpg`), await shoot(p, +t)); }
  finally { await p?.browser.close(); server.close(); }
}

// quiet sounds of the place: water, rain, wind, and a page turning between scenes
export function sounds(data) {
  const out = [], len = i => (data.scenes[i + 1]?.start ?? data.duration) - data.scenes[i].start;
  data.scenes.forEach((s, i) => {
    const g = s.stage || {}, d = +(len(i) + .5).toFixed(2), at = Math.max(0, Math.round((s.start - .3) * 1000)), bed = (color, filter, volume) => out.push([`anoisesrc=d=${d}:c=${color}:a=0.6:r=48000:seed=${i + 31}`, `${filter},afade=t=in:d=0.5,afade=t=out:st=${Math.max(.1, d - .6)}:d=0.6,volume=${volume},adelay=${at}:all=1`]);
    if (['river', 'sea'].includes(g.place)) bed('pink', `highpass=f=250,lowpass=f=1400,tremolo=f=${g.place === 'sea' ? .2 : .5}:d=0.5`, .1);
    if (['rain', 'storm'].includes(g.weather)) bed('white', 'highpass=f=2200,lowpass=f=9000', .05);
    if (['mountains', 'desert', 'sky'].includes(g.place) || g.weather === 'snow') bed('pink', 'highpass=f=260,lowpass=f=700,tremolo=f=0.25:d=0.5', .12);
    if (i) out.push([`anoisesrc=d=0.7:c=pink:a=0.6:r=48000:seed=${i + 7}`, `highpass=f=800,lowpass=f=5000,afade=t=in:d=0.25,afade=t=out:st=0.3:d=0.4,volume=0.13,adelay=${Math.max(0, Math.round((s.start - .65) * 1000))}:all=1`]);
  });
  return out;
}

export async function paper(data, dir, wav, out, say, page) {
  const total = Math.max(1, Math.round(data.duration * FPS)), server = await serve(data, dir, page);
  // each worker is a browser with its own share of the film; small computers get fewer
  const workers = Math.max(1, Math.min(3, Math.floor(cpus().length / 3), Math.floor(total / 60) || 1, process.platform === 'darwin' ? 3 : Math.floor(freemem() / 1.5e9)));
  const share = Math.ceil(total / workers), open_ = new Set(), encoders = new Set(); let done = 0;
  try {
    const parts = await Promise.all(Array.from({length: workers}, async (_, w) => {
      const a = w * share, b = Math.min(total, a + share), file = join(dir, `part-${w}.mp4`); let p = await open(server.address().port, data), again = 0; open_.add(p.browser);
      // if the computer runs short of memory it may close a browser: open a new one and carry on from the same frame
      const frame = async f => { for (;;) try { return await shoot(p, f / FPS); } catch (e) { if (p.trouble() || ++again > 4) throw e; open_.delete(p.browser); await p.browser.close().catch(() => {}); await new Promise(r => setTimeout(r, 1500)); p = await open(server.address().port, data); open_.add(p.browser); } };
      const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-threads', '3', '-crf', '17', '-pix_fmt', 'yuv420p', file], {stdio: ['pipe', 'ignore', 'pipe']}); encoders.add(ff);
      let trouble = ''; ff.stderr.on('data', c => { trouble += c; }); ff.stdin.on('error', () => {});
      const closed = new Promise((ok, no) => { ff.on('error', no); ff.on('close', code => code ? no(new Error('ffmpeg: ' + trouble.slice(-400))) : ok()); }); closed.catch(() => {});
      for (let f = a; f < b; f++) { if (!ff.stdin.write(await frame(f))) await Promise.race([new Promise(r => ff.stdin.once('drain', r)), closed]); done++; if (done % 15 === 0) say(Math.min(97, Math.round(done / total * 97))); }
      ff.stdin.end(); await closed; encoders.delete(ff); await p.browser.close(); open_.delete(p.browser); return file;
    }));
    writeFileSync(join(dir, 'parts.txt'), parts.map((_, w) => `file 'part-${w}.mp4'`).join('\n'));
    const join_ = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'parts.txt', '-i', resolve(wav), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', resolve(out)], {cwd: dir, stdio: ['ignore', 'ignore', 'pipe']});
    let trouble = ''; join_.stderr.on('data', c => { trouble += c; });
    await new Promise((ok, no) => { join_.on('error', no); join_.on('close', c => c ? no(new Error('ffmpeg: ' + trouble.slice(-400))) : ok()); });
  } finally { encoders.forEach(f => f.kill()); await Promise.all([...open_].map(b => b.close().catch(() => {}))); server.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [file, out, ...times] = process.argv.slice(2);
  await stills(JSON.parse(readFileSync(file, 'utf8')), dirname(resolve(file)), out, times);
}
