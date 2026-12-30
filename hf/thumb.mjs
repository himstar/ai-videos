// node thumb.mjs <base_url> <thumbnail.json> <wide.png> <reel.png>
import {readFileSync, writeFileSync, copyFileSync, mkdtempSync, mkdirSync, rmSync} from 'node:fs';
import {join, dirname, resolve, extname} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath, pathToFileURL} from 'node:url';
import puppeteer from 'puppeteer-core';
import {findBrowser} from './browser.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const [base, dataFile, wide, reel] = process.argv.slice(2);
const data = JSON.parse(readFileSync(dataFile, 'utf8'));
const dir = mkdtempSync(join(tmpdir(), 'reel-thumb-'));
let browser;
try {
  let n = 0;
  const local = async url => {
    if (!url) return '';
    const r = await fetch(base + url, {headers: {'x-reel-key': process.env.REEL_KEY || ''}});
    if (!r.ok) throw new Error('Could not read picture ' + url);
    const name = `picture-${++n}${extname(url) || '.png'}`;
    writeFileSync(join(dir, name), Buffer.from(await r.arrayBuffer()));
    return name;
  };
  data.logo = await local(data.logo);
  data.picture = await local(data.picture);
  const html = readFileSync(join(here, 'thumb.html'), 'utf8').replace('/*__DATA__*/null', () => JSON.stringify(data).replace(/</g, '\\u003c'));
  writeFileSync(join(dir, 'index.html'), html);
  copyFileSync(join(here, 'icons.js'), join(dir, 'icons.js'));
  mkdirSync(join(dir, 'fonts'));
  copyFileSync(join(here, 'fonts', 'Parkinsans.ttf'), join(dir, 'fonts', 'Parkinsans.ttf'));

  const path = findBrowser();
  browser = await puppeteer.launch({executablePath: path, headless: path.includes('headless-shell') ? 'shell' : true, args: ['--allow-file-access-from-files']});
  const page = await browser.newPage();
  for (const [shape, width, height, out] of [['wide', 1280, 720, wide], ['reel', 1080, 1920, reel]]) {
    await page.setViewport({width, height});
    await page.goto(pathToFileURL(join(dir, 'index.html')).href + '?' + shape, {waitUntil: 'load'});
    await page.waitForFunction('window.ready === true', {timeout: 15000});
    await page.screenshot({path: resolve(out)});
  }
} finally { await browser?.close(); rmSync(dir, {recursive: true, force: true}); }
