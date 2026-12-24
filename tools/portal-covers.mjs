// Makes the three CrazyGames cover images from real gameplay.
//
//   npm run build:crazygames
//   node tools/portal-covers.mjs                  capture gameplay, then compose the covers
//   node tools/portal-covers.mjs --compose-only   reuse the saved captures (after a rename, for example)
//
// What it does: serves dist-crazygames/ (with the SDK request blocked, so no network is needed), plays into
// a real cleaning in headless Chrome, hides the HUD and saves a still per cover shape into
// portal/crazygames/captures/. Then it lays the game's own logo (the same element and CSS the title screen
// uses, text from brand.json) over each still and writes:
//   portal/crazygames/cover-landscape-1920x1080.png
//   portal/crazygames/cover-portrait-800x1200.png
//   portal/crazygames/cover-square-800x800.png
// The only text on a cover is the game's name, as CrazyGames requires.
//
// Needs Chrome or Chromium: set CHROME_PATH if it is not in a usual place. Software rendering is slow
// (a minute or so per capture); add --gpu on a machine with a real GPU.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist-crazygames');
const OUT = path.join(ROOT, 'portal', 'crazygames');
const CAPTURES = path.join(OUT, 'captures');
const args = process.argv.slice(2);
const has = (n) => args.includes('--' + n);

// Each cover: its size, where the tool hovers in the capture, and where the logo goes (centre x/y as a
// fraction of the cover, letter size in px).
const COVERS = [
  { name: 'landscape', w: 1920, h: 1080, hover: [0.705, 0.3], logo: { x: 0.5, y: 0.5, size: 190 } },
  { name: 'portrait', w: 800, h: 1200, hover: [0.72, 0.4], logo: { x: 0.5, y: 0.17, size: 150 } },
  { name: 'square', w: 800, h: 800, hover: [0.75, 0.36], logo: { x: 0.5, y: 0.5, size: 104 } },
];

const BROWSERS = [
  process.env.CHROME_PATH,
  '/opt/pw-browsers/chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  (process.env.LOCALAPPDATA || '') + '/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);
const executablePath = BROWSERS.find((p) => { try { return fs.existsSync(p); } catch { return false; } });
if (!executablePath) { console.error('No Chrome or Chromium found. Set CHROME_PATH.'); process.exit(2); }
if (!fs.existsSync(path.join(DIST, 'index.html'))) { console.error('dist-crazygames/ not found. Run: npm run build:crazygames'); process.exit(2); }
fs.mkdirSync(CAPTURES, { recursive: true });

// ---------------------------------------------------------------- static server for the build
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.json': 'application/json', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(DIST, p);
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await puppeteer.launch({
  executablePath, headless: true,
  args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio', '--ignore-gpu-blocklist', '--no-sandbox',
    ...(has('gpu') ? ['--enable-gpu'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])],
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function openGame(w, h, scale) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: scale });
  // the covers need no SDK: without it the build starts the same way, with no ads and local saves
  await page.setRequestInterception(true);
  page.on('request', (r) => { if (/^https?:\/\/(?!127\.0\.0\.1)/.test(r.url())) r.abort(); else r.continue(); });
  page.on('pageerror', (e) => console.log(`[pageerror] ${e.message}`));
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__fb && window.__fb.store.loaded, { timeout: 60000 });
  return page;
}

// ---------------------------------------------------------------- 1. capture real gameplay
async function capture(c) {
  const file = path.join(CAPTURES, `clean-${c.name}.jpg`);
  console.log(`capturing ${c.name} (${c.w}x${c.h} at 2x) ...`);
  const page = await openGame(c.w, c.h, 2);
  // a working hygienist with a "Sugar Bug Attack" patient in the chair
  await page.evaluate(() => { window.__fb.debug.skipSchool(); });
  await sleep(2500);
  await page.evaluate(() => { window.__fb.debug.fastForward(40); });
  await sleep(1500);
  let id = null;
  for (let i = 0; i < 25 && !id; i++) {
    await page.evaluate(() => window.__fb.debug.patient('candy', [], null));
    id = await page.evaluate(() => window.__fb.debug.clean());
    if (!id) { await page.evaluate(() => window.__fb.debug.fastForward(20)); await sleep(1500); }
  }
  if (!id) throw new Error('no patient reached the chair');
  await page.waitForFunction(() => !!window.__fbClean && window.__fbClean.summary().ready, { timeout: 180000 });
  await sleep(2000);
  await page.evaluate(() => { window.__fbClean.skipIntro?.(); });
  await sleep(3000);
  await page.addStyleTag({ content: '.fbc-hud, .layer-toast, .layer-modal { visibility: hidden !important; }' });
  await page.evaluate(() => window.__fbClean.setTool('scaler'));
  await sleep(1200);
  // bring the scaler onto a tooth so the tool is in the picture
  const [fx, fy] = c.hover;
  await page.mouse.move(c.w * (fx - 0.01), c.h * (fy - 0.01));
  await sleep(500);
  await page.mouse.move(c.w * fx, c.h * fy);
  await sleep(3500);
  await page.screenshot({ path: file, type: 'jpeg', quality: 92 });
  await page.close();
  console.log(`  saved ${path.relative(ROOT, file)}`);
}

// ---------------------------------------------------------------- 2. compose: the still plus the game's own logo
async function compose(c) {
  const still = path.join(CAPTURES, `clean-${c.name}.jpg`);
  if (!fs.existsSync(still)) throw new Error(`${path.relative(ROOT, still)} is missing: run without --compose-only`);
  const out = path.join(OUT, `cover-${c.name}-${c.w}x${c.h}.png`);
  const page = await openGame(c.w, c.h, 1);
  await page.evaluate(() => window.__fb.debug.goto('title'));
  await page.waitForSelector('.title-logo .logo', { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  const data = 'data:image/jpeg;base64,' + fs.readFileSync(still).toString('base64');
  await page.evaluate(({ data, logo }) => {
    const src = document.querySelector('.title-logo .logo');
    const mark = src.cloneNode(true);
    mark.style.setProperty('--lz', `${logo.size}px`);
    mark.style.fontSize = `${logo.size}px`;
    mark.style.position = 'absolute';
    mark.style.left = `${logo.x * 100}%`;
    mark.style.top = `${logo.y * 100}%`;
    mark.style.transform = 'translate(-50%, -50%)';
    mark.style.filter = 'drop-shadow(0 0.09em 0.1em rgba(60, 8, 24, .45))';
    mark.querySelectorAll('*').forEach((n) => { n.style.animation = 'none'; });
    const cover = document.createElement('div');
    cover.style.cssText = `position:fixed;inset:0;z-index:2147483647;background:#f7b6c2 url(${data}) center / cover no-repeat;overflow:hidden;`;
    cover.appendChild(mark);
    document.body.appendChild(cover);
  }, { data, logo: c.logo });
  await sleep(800);
  await page.screenshot({ path: out, type: 'png' });
  await page.close();
  console.log(`  wrote ${path.relative(ROOT, out)} (${Math.round(fs.statSync(out).size / 1024)} KB)`);
}

try {
  const only = args.find((a) => COVERS.some((c) => c.name === a));
  const list = only ? COVERS.filter((c) => c.name === only) : COVERS;
  if (!has('compose-only')) for (const c of list) await capture(c);
  console.log('composing covers ...');
  for (const c of list) await compose(c);
} finally {
  await browser.close();
  server.close();
}
