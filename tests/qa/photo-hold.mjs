// A chosen moment whose photographs are still loading: the old picture stays (at most 8 s), then fades into the finished new one.
// The first frame waits too: a winter night never starts as a green summer park.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';
import sharp from 'sharp';

const base = `http://127.0.0.1:${process.argv[2] || 8080}/`, out = 'tests/qa-out/photo-hold';
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const errors = [];
// average colour of the park under the NDK: green in summer, white in winter
async function park(page, name) {
  const shot = await page.screenshot({ path: `${out}/${name}.png` });
  const { channels } = await sharp(await sharp(shot).extract({ left: 30, top: 560, width: 380, height: 130 }).toBuffer()).stats();
  return { r: channels[0].mean, g: channels[1].mean, b: channels[2].mean, green: channels[1].mean - channels[2].mean };
}
async function open(query, route) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/photos/**', route);
  await page.goto(base + '?' + query);
  await page.waitForFunction(() => window.__app?.clock.frame > 5, null, { timeout: 60000 });
  return page;
}
const winter = /winter-(snow|night)\./;
try {
  let release; const gate = new Promise(resolve => { release = resolve; });
  const slow = await open('date=2026-07-15&h=13&w=clear&still=1', async route => { if (winter.test(route.request().url())) await gate; await route.continue().catch(() => {}); });
  await slow.waitForTimeout(1200);
  const before = await park(slow, '1-summer');
  await slow.locator('[data-s=winter]').click();
  await slow.waitForTimeout(1800);
  const held = await park(slow, '2-held');
  assert(Math.abs(held.green - before.green) < 3 && Math.abs(held.r - before.r) < 6, `old picture stays ${JSON.stringify({ before, held })}`);
  assert.equal(await slow.locator('#status').textContent(), 'Симулация: зима, ясно', 'the menu answers at once');
  release();
  await slow.waitForFunction(() => window.__app.comp.missing(window.__app.state).length === 0);
  await slow.waitForFunction(() => +document.querySelector('#fade').style.opacity === 0 && document.querySelector('#fade').width > 300);
  await slow.waitForTimeout(150);
  await park(slow, '3-fading');
  await slow.waitForTimeout(1500);
  const after = await park(slow, '4-winter');
  assert(after.green < before.green - 20, `new picture is winter ${JSON.stringify({ before, after })}`);
  await slow.close();
  console.log('PASS old frame held, menu immediate, crossfade to the finished picture');

  const dead = await open('date=2026-07-15&h=13&w=clear&still=1', route => winter.test(route.request().url()) ? undefined : route.continue());
  const start = Date.now();
  await dead.locator('[data-s=winter]').click();
  await dead.waitForFunction(() => window.__app.state.season.winter > .99, null, { timeout: 12000 });
  const waited = Date.now() - start;
  assert(waited > 7000 && waited < 10500, `a dead connection holds the picture about 8 s, not ${waited} ms`);
  await dead.close();
  console.log(`PASS dead connection released after ${waited} ms`);

  const night = await open('date=2026-01-18&h=22&w=clear&still=1', async route => { await new Promise(resolve => setTimeout(resolve, 1500)); await route.continue().catch(() => {}); });
  const first = await night.evaluate(() => ({ missing: window.__app.comp.missing(window.__app.state), winter: window.__app.comp.blend.wWinterNight }));
  assert(first.missing.length === 0 && first.winter > .9, `first frame is already the winter night ${JSON.stringify(first)}`);
  await night.waitForTimeout(900);
  await park(night, '5-first-winter-night');
  await night.close();
  console.log('PASS first frame of a winter night is a winter night');
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
