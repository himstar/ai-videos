// The Chrome or Edge that draws videos and thumbnails.
import {existsSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {homedir} from 'node:os';

export function findBrowser() {
  const cache = join(homedir(), 'Library/Caches/ms-playwright');
  const shells = existsSync(cache) ? readdirSync(cache).filter(d => d.startsWith('chromium_headless_shell')).sort().reverse().map(d => join(cache, d, 'chrome-headless-shell-mac-arm64/chrome-headless-shell')) : [];
  const windows = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean)
    .flatMap(d => [join(d, 'Google/Chrome/Application/chrome.exe'), join(d, 'Microsoft/Edge/Application/msedge.exe')]);
  const browser = [process.env.CHROME_PATH, ...shells, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ...windows,
    '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && existsSync(p));
  if (!browser) throw new Error('No Chrome or Edge browser was found. Install one, or set CHROME_PATH.');
  return browser;
}
