import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root = path.resolve(import.meta.dirname, '..');
await fs.mkdir(path.join(root, 'test-results/site'), { recursive: true });
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  const name = new URL(req.url, 'http://localhost').pathname;
  const file = path.resolve(root, '.' + (name === '/' ? '/index.html' : name));
  if (req.method !== 'GET' || !file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  try { const body = await fs.readFile(file); res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' }).end(body); }
  catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const results = [];
try {
  for (const [width, scale] of [[1440, 1], [1920, 2], [3840, 1], [1201, 1], [1101, 1], [1024, 2], [951, 1], [761, 1], [390, 3], [320, 1]]) {
    // Measure final layout, independent of the opening rotation.
    const context = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: scale, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const assets = [];
    page.on('response', response => { if (response.url().endsWith('.webp')) assets.push(response.url().split('/').pop()); });
    await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'load' });
    const expected = 'bytestorm-vortex.webp';
    assert.deepEqual(assets, [expected], 'Only the new hero image should load');
    const geometry = await page.locator('.hero').evaluate(hero => {
      const image = hero.querySelector('.modern-hero-art img');
      const box = image.getBoundingClientRect();
      const content = hero.querySelector('.hero-content').getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(hero.querySelector('h1'));
      return { width: box.width, height: box.height, pixels: image.naturalWidth, top: box.top, left: box.left, titleRight: range.getBoundingClientRect().right, contentBottom: content.bottom };
    });
    assert.equal(geometry.pixels, 1024);
    assert.ok(geometry.width > 0 && geometry.width === geometry.height, 'Hero image must be visible and square');
    if (width > 760) assert.ok(geometry.left >= geometry.titleRight, 'Image must not cover the desktop title');
    else assert.ok(geometry.top >= geometry.contentBottom, 'Image must stay below mobile copy');
    await page.screenshot({ path: path.join(root, 'test-results/site', `hero-${width}-${scale}x.png`) });
    results.push({ width, scale, asset: expected, renderedImageWidth: geometry.width });
    await context.close();
  }
  console.log(JSON.stringify(results));
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
