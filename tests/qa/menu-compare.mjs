// Screenshots of the real menu at every supported size, next to the approved mock when it is on this machine.
//   node tests/qa/menu-compare.mjs [port] [name=query ...]
// Open-Meteo is answered locally, so the picture does not depend on the day.
import { chromium } from 'playwright';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const port = process.argv[2] || 8080, out = process.env.QA_OUT || 'tests/screenshots/menu-polish/compare';
const only = process.env.QA_SIZES?.split(',');
const sizes = [[1920, 1080], [1440, 900], [1280, 720], [1024, 768], [820, 1180], [390, 844], [360, 740], [844, 390]].filter(s => !only || only.includes(s.join('x')));
const shots = process.argv.slice(3).map(item => { const i = item.indexOf('='); return [item.slice(0, i), item.slice(i + 1)]; });
if (!shots.length) shots.push(['live', ''], ['summer', 'date=2026-07-15&h=13&w=clear'], ['world', 'special=planet&date=2026-07-15&h=12']);
const mock = path.resolve('mockup/redesign-preview.html');
const current = { weather_code: 61, cloud_cover: 100, temperature_2m: 6, wind_speed_10m: 6, visibility: 900, precipitation: 1, rain: 1, showers: 0, snowfall: 0 };
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const problems = [];
for (const [width, height] of sizes) for (const [name, query] of shots) {
  const touch = width <= 820 || height <= 500, files = [];
  for (const kind of fs.existsSync(mock) && !process.env.QA_NO_MOCK ? ['mock', 'site'] : ['site']) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
    page.on('pageerror', e => problems.push(`${kind} ${width}x${height} ${name}: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') problems.push(`${kind} ${width}x${height} ${name}: ${m.text()}`); });
    await page.route('**/api.open-meteo.com/**', route => route.fulfill({ json: { current } }));
    await page.goto(kind === 'mock' ? `${pathToFileURL(mock)}?${query}` : `http://127.0.0.1:${port}/?${query}`);
    if (kind === 'mock') await page.addStyleTag({ content: '.mockbar{display:none!important}#v-site{padding:0!important}' });
    await page.waitForFunction(() => (window.__app || window.__mock)?.clock.frame > 10, null, { timeout: 60000 }).catch(() => problems.push(`${kind} ${width}x${height} ${name}: did not start`));
    await page.waitForTimeout(4500);
    const file = path.join(out, `${name}-${width}x${height}-${kind}.png`);
    await page.screenshot({ path: file }); files.push(file);
    await page.close();
  }
  if (files.length === 2) {
    const wide = width > height, gap = 8;
    await sharp({ create: { width: wide ? width : width * 2 + gap, height: wide ? height * 2 + gap : height, channels: 3, background: '#f0f' } })
      .composite(files.map((input, i) => ({ input, left: wide ? 0 : i * (width + gap), top: wide ? i * (height + gap) : 0 }))).png().toFile(path.join(out, `${name}-${width}x${height}-pair.png`));
  }
}
await browser.close();
console.log(problems.length ? 'PROBLEMS:\n' + [...new Set(problems)].join('\n') : `no errors, screenshots in ${out}`);
process.exit(problems.length ? 1 : 0);
