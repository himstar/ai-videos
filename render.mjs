// node render.mjs <base_url> <timeline.json> <audio.wav> <out.mp4>
import {spawn} from 'node:child_process';
import {readFileSync, existsSync, readdirSync, mkdtempSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {homedir, tmpdir} from 'node:os';
import {once} from 'node:events';
const [base, dataFile, wav, out] = process.argv.slice(2), FPS = 30;
const data = JSON.parse(readFileSync(dataFile));
const cache = join(homedir(), 'Library/Caches/ms-playwright');
const shells = existsSync(cache) ? readdirSync(cache).filter(d => d.startsWith('chromium_headless_shell')).sort().reverse().map(d => join(cache, d, 'chrome-headless-shell-mac-arm64/chrome-headless-shell')) : [];
const windows = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean)
  .flatMap(d => [join(d, 'Google/Chrome/Application/chrome.exe'), join(d, 'Microsoft/Edge/Application/msedge.exe')]);
const exe = [process.env.CHROME_PATH, ...shells, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ...windows,
  '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && existsSync(p));
if (!exe) throw new Error('No Chrome or Edge browser was found. Install one, or set CHROME_PATH.');
const profile = mkdtempSync(join(tmpdir(), 'reel-'));
const chrome = spawn(exe, ['--headless=new', '--remote-debugging-port=0', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${profile}`, 'about:blank'], {stdio: ['ignore', 'ignore', 'pipe']});
try {
  const port = await new Promise((r, j) => {let b = ''; chrome.stderr.on('data', d => {b += d; const m = b.match(/127\.0\.0\.1:(\d+)/); if (m) r(m[1])}); chrome.on('exit', () => j(new Error('Browser closed: ' + b.slice(-300)))); setTimeout(() => j(new Error('Browser did not start')), 20000).unref()});
  const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(p => p.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl); await once(ws, 'open');
  let id = 0, loaded; const wait = new Map(), ready = new Promise(r => loaded = r);
  ws.onmessage = e => {const m = JSON.parse(e.data); if (m.id) {wait.get(m.id)(m); wait.delete(m.id)} else if (m.method === 'Page.loadEventFired') loaded()};
  const send = (method, params = {}) => new Promise((r, j) => {wait.set(++id, m => m.error ? j(new Error(m.error.message)) : r(m.result)); ws.send(JSON.stringify({id, method, params}))});
  const js = async expression => {const r = await send('Runtime.evaluate', {expression, awaitPromise: true}); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description)};
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', {width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false});
  await send('Page.navigate', {url: base + '/scene.html'}); await ready;
  await js(`setup(${JSON.stringify(data)})`);
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', FPS, '-i', '-', '-i', wav, '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v', 'libx264', '-crf', '19', '-preset', 'medium', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', out], {stdio: ['pipe', 'inherit', 'inherit']});
  const closed = once(ff, 'close'), n = Math.ceil(data.duration * FPS);
  for (let i = 0; i < n; i++) {
    await js(`render(${i / FPS})`);
    const f = Buffer.from((await send('Page.captureScreenshot', {format: 'jpeg', quality: 93, optimizeForSpeed: true})).data, 'base64');
    if (!ff.stdin.write(f)) await once(ff.stdin, 'drain');
    if (i % 15 === 0) console.log(Math.floor(i / n * 100));
  }
  ff.stdin.end(); if ((await closed)[0]) throw new Error('ffmpeg failed'); ws.close();
} finally {const gone = once(chrome, 'exit'); chrome.removeAllListeners('exit'); chrome.kill(); await Promise.race([gone, new Promise(r => setTimeout(r, 1500))]); try {rmSync(profile, {recursive: true, force: true})} catch {}}
process.exit(0);
