// node render.mjs <base_url> <timeline.json> <audio.wav> <out.mp4>
// Builds a HyperFrames composition from the timeline and renders it to MP4.
import {spawn, execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync, copyFileSync, existsSync, readdirSync, mkdtempSync, mkdirSync, rmSync} from 'node:fs';
import {join, dirname, resolve, extname} from 'node:path';
import {homedir, tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const [base, dataFile, wav, out] = process.argv.slice(2);
const data = JSON.parse(readFileSync(dataFile, 'utf8'));
const dir = mkdtempSync(join(tmpdir(), 'reel-hf-'));

const cache = join(homedir(), 'Library/Caches/ms-playwright');
const shells = existsSync(cache) ? readdirSync(cache).filter(d => d.startsWith('chromium_headless_shell')).sort().reverse().map(d => join(cache, d, 'chrome-headless-shell-mac-arm64/chrome-headless-shell')) : [];
const windows = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean)
  .flatMap(d => [join(d, 'Google/Chrome/Application/chrome.exe'), join(d, 'Microsoft/Edge/Application/msedge.exe')]);
const browser = [process.env.CHROME_PATH, ...shells, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ...windows,
  '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && existsSync(p));
if (!browser) throw new Error('No Chrome or Edge browser was found. Install one, or set CHROME_PATH.');

try {
  // pictures are served by the app: copy them next to the page
  let n = 0;
  const local = async url => {
    if (!url) return '';
    const r = await fetch(base + url, {headers: {'x-reel-key': process.env.REEL_KEY || ''}});
    if (!r.ok) throw new Error('Could not read picture ' + url);
    const name = `picture-${++n}${extname(url) || '.png'}`;
    writeFileSync(join(dir, name), Buffer.from(await r.arrayBuffer()));
    return name;
  };
  data.brand.logo = await local(data.brand.logo);
  data.brand.backdrop = await local(data.background === 'photo' ? data.brand.backdrop : '');
  for (const s of data.scenes) { s.photo = await local(s.photo); s.pic = await local(s.pic); }

  // a soft whoosh under each scene change
  // the hand-drawn looks have pencil scratches as each panel is drawn instead
  const pencil = ['blueprint', 'sketchnote', 'ipad-sketch', 'stick-explainer'].includes(data.style);
  const cuts = pencil ? data.scenes.map(s => Math.round((s.start + .15) * 1000)) : data.transition === 'fade' ? [] : data.scenes.slice(1).map(s => Math.max(0, Math.round((s.start - .2) * 1000)));
  const inputs = ['-i', wav], chains = [];
  cuts.forEach((ms, i) => {
    inputs.push('-f', 'lavfi', '-i', `anoisesrc=d=${pencil ? 1.2 : 0.45}:c=pink:a=0.6:r=48000:seed=${i + 7}`);
    chains.push(pencil ? `[${i + 1}]highpass=f=2200,lowpass=f=6500,tremolo=f=9:d=0.7,afade=t=in:d=0.05,afade=t=out:st=0.9:d=0.3,volume=0.12,adelay=${ms}:all=1[w${i}]`
      : `[${i + 1}]highpass=f=500,lowpass=f=3500,afade=t=in:d=0.24:curve=qua,afade=t=out:st=0.24:d=0.21,volume=0.22,adelay=${ms}:all=1[w${i}]`);
  });
  const mixdown = cuts.length
    ? `${chains.join(';')};[0]${cuts.map((_, i) => `[w${i}]`).join('')}amix=inputs=${cuts.length + 1}:normalize=0:duration=first,alimiter=limit=0.9:level=0[o]`
    : '[0]anull[o]';
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', mixdown, '-map', '[o]', '-ar', '48000', join(dir, 'audio.wav')]);

  const audio = `<audio id="voice" data-start="0" data-duration="${data.duration}" data-track-index="2" src="audio.wav"></audio>`;
  const [width, height] = data.shape === 'wide' ? [1920, 1080] : [1080, 1920];
  const values = {'__W__': String(width), '__H__': String(height), '__LANG__': data.lang === 'hi' ? 'hi' : 'en', '__DURATION__': String(data.duration), '<!--__AUDIO__-->': audio,
    '/*__DATA__*/null': JSON.stringify(data).replace(/</g, '\\u003c')};
  const html = readFileSync(join(here, 'template.html'), 'utf8').replace(/__W__|__H__|__LANG__|__DURATION__|<!--__AUDIO__-->|\/\*__DATA__\*\/null/g, k => values[k]);
  writeFileSync(join(dir, 'index.html'), html);
  for (const f of ['icons.js', 'wide.js', 'sketch.js', 'looks.js', 'drawn.js']) copyFileSync(join(here, f), join(dir, f));
  copyFileSync(join(here, 'node_modules/gsap/dist/gsap.min.js'), join(dir, 'gsap.min.js'));
  mkdirSync(join(dir, 'fonts'));
  for (const f of ['Parkinsans.ttf', 'Kalam-Regular.ttf', 'Kalam-Bold.ttf']) copyFileSync(join(here, 'fonts', f), join(dir, 'fonts', f));

  // no usage tracking, no self-updates, no add-on downloads
  const env = {...process.env, HYPERFRAMES_BROWSER_PATH: browser, HYPERFRAMES_NO_TELEMETRY: '1', DO_NOT_TRACK: '1', HYPERFRAMES_SKIP_SKILLS: '1',
    HYPERFRAMES_NO_UPDATE_CHECK: '1', HYPERFRAMES_NO_AUTO_INSTALL: '1', HYPERFRAMES_NO_OPTIONAL_INSTALL: '1'};
  const cli = join(here, 'node_modules/hyperframes/dist/cli.js');
  const p = spawn(process.execPath, [cli, 'render', dir, '--output', resolve(out), '--fps', '30'], {env, stdio: ['ignore', 'pipe', 'pipe']});
  let log = '', last = -1;
  const read = chunk => {
    log = (log + chunk).slice(-6000);
    for (const m of String(chunk).matchAll(/(\d{1,3})%/g)) { const v = Math.min(99, +m[1]); if (v > last) console.log(last = v); }
  };
  p.stdout.on('data', read); p.stderr.on('data', read);
  const code = await new Promise((ok, no) => { p.on('close', ok); p.on('error', no); });
  if (process.env.HF_LOG) writeFileSync(process.env.HF_LOG, log);
  if (code || !existsSync(out)) throw new Error('HyperFrames failed: ' + log.slice(-900));
} finally { if (!process.env.HF_KEEP) rmSync(dir, {recursive: true, force: true}); else console.error(dir); }
