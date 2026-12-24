// The clock, its slider and Play/Pause: always in the menu, one shared time, real or simulated.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { formatClock } from '../../src/engine/sun.js';

const base = `http://127.0.0.1:${process.argv[2] || process.env.QA_PORT || 8080}/`;
const output = 'tests/qa-out/mobile-clock-control';
fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const sizes = [[320, 568], [320, 500], [360, 640], [360, 500], [390, 844], [390, 700], [412, 915], [844, 390]];
// 4px: the empty line space around the big digits may touch the date under them
const overlaps = (a, b) => a.left < b.right - .5 && a.right > b.left + .5 && a.top < b.bottom - 4 && a.bottom > b.top + 4;

async function layout(page, name) {
  const boxes = await page.evaluate(() => {
    const rect = selector => {
      const el = document.querySelector(selector), r = el.getBoundingClientRect();
      return { selector, left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height, scroll: el.scrollWidth, client: el.clientWidth };
    };
    return { menu: rect('#menu'), all: ['h1', '#status', '#play', '#clock', '#date', '#rise', '#set', '#sound', '#shot', '#more', '#hide'].map(rect),
      viewportBottom: (visualViewport?.offsetTop || 0) + (visualViewport?.height || innerHeight), pageWidth: document.documentElement.scrollWidth };
  });
  assert(Math.abs(boxes.menu.bottom - boxes.viewportBottom) < 1, `${name}: the menu ends at the visible bottom`);
  for (const box of boxes.all) {
    assert(box.left >= boxes.menu.left && box.right <= boxes.menu.right + .5 && box.top >= boxes.menu.top && box.bottom <= boxes.menu.bottom, `${name}: ${box.selector} inside the menu ${JSON.stringify(box)}`);
    if (!['#play', '#sound', '#shot', '#more', '#hide'].includes(box.selector) && box.client) assert(box.scroll <= box.client + 1, `${name}: ${box.selector} text not clipped`);
    for (const other of boxes.all) if (other !== box) assert(!overlaps(box, other), `${name}: ${box.selector} and ${other.selector} do not overlap ${JSON.stringify([box, other])}`);
  }
  const play = boxes.all.find(box => box.selector === '#play');
  assert(play.width >= 44 && play.height >= 44, `${name}: Play/Pause touch target`);
  assert(boxes.pageWidth <= page.viewportSize().width, `${name}: no horizontal page overflow`);
  const hit = await page.evaluate(() => {
    const r = document.querySelector('#play').getBoundingClientRect();
    return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('button')?.id;
  });
  assert.equal(hit, 'play', `${name}: button receives touch`);
}

try {
  for (const [width, height] of sizes) {
    const chrome = width === 390 && height === 700;
    const name = `${width}x${height}${chrome ? '-chrome' : ''}`;
    const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', locale: 'bg-BG' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base + '?qa=1&still=1&reduce=1&date=2026-04-22&h=5');
    await page.waitForFunction(() => window.__app?.clock.frame > 3);
    if (chrome) await page.evaluate(() => {
      Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => innerHeight - 64 });
      const bar = document.createElement('div');
      bar.style.cssText = 'position:fixed;inset:auto 0 0;height:64px;background:#202733;z-index:20';
      document.body.append(bar);
      visualViewport.dispatchEvent(new Event('resize'));
    });
    await layout(page, name);
    const start = await page.evaluate(() => ({ hour: window.__app.state.S.hour, times: window.__app.state.times }));
    const clock = page.locator('#clock'), play = page.locator('#play');
    assert.equal(await clock.textContent(), formatClock(start.hour), `${name}: shared simulation time`);
    assert.match(await page.locator('#date').textContent(), /^22 април/);
    assert.equal(await play.getAttribute('aria-label'), 'Пусни деня');
    assert.equal(await page.locator('#rise').textContent(), `изгрев ${formatClock(start.times.rise)}`);
    assert.equal(await page.locator('#set').textContent(), `залез ${formatClock(start.times.set)}`);
    await play.tap();
    assert.equal(await page.evaluate(() => window.__app.state.S.playing), true, `${name}: playback starts`);
    assert.equal(await play.getAttribute('aria-label'), 'Спри деня');
    await page.waitForFunction(previous => document.querySelector('#clock').textContent !== previous, formatClock(start.hour));
    await play.tap();
    assert.equal(await page.evaluate(() => window.__app.state.S.playing), false, `${name}: playback pauses`);
    assert.equal(await play.getAttribute('aria-label'), 'Пусни деня');
    const paused = await page.evaluate(() => window.__app.state.S.hour);
    await page.waitForTimeout(250);
    assert.equal(await page.evaluate(() => window.__app.state.S.hour), paused, `${name}: paused simulation stays paused`);
    assert.equal(await page.locator('#hour').getAttribute('aria-valuetext'), await clock.textContent(), `${name}: the slider says the same time`);
    // The marks of sunrise and sunset follow the date.
    await page.locator('[data-s="winter"]').tap();
    const winter = await page.evaluate(() => window.__app.state.times);
    assert.equal(await page.locator('#set').textContent(), `залез ${formatClock(winter.set)}`);
    assert.notEqual(formatClock(winter.set), formatClock(start.times.set));
    await page.locator('#hide').tap();
    assert(!(await clock.isVisible()) && await page.locator('#show').isVisible(), `${name}: the menu hides as a whole`);
    await page.locator('#show').tap();
    assert(await clock.isVisible(), `${name}: and comes back as a whole`);
    let focused = '';
    for (let i = 0; i < 30 && focused !== 'play'; i++) {
      await page.keyboard.press('Tab');
      focused = await page.evaluate(() => document.activeElement?.id);
    }
    assert.equal(focused, 'play', `${name}: Play in keyboard order`);
    const outline = await play.evaluate(el => getComputedStyle(el).outlineWidth);
    assert(parseFloat(outline) >= 2, `${name}: visible keyboard focus`);
    await page.screenshot({ path: path.join(output, `${name}.jpg`), type: 'jpeg', quality: 45 });
    assert.deepEqual(errors, [], `${name}: no script errors`);
    await context.close();
    console.log(`PASS ${name}: layout, playback, sunrise and sunset, focus and overflow`);
  }

  const liveContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const livePage = await liveContext.newPage();
  await livePage.route('**/api.open-meteo.com/**', route => route.fulfill({ json: { current: { weather_code: 3, cloud_cover: 91, temperature_2m: 11, wind_speed_10m: 9, visibility: 18000, precipitation: 0, rain: 0, showers: 0, snowfall: 0 } } }));
  await livePage.goto(base);
  await livePage.waitForFunction(() => /^В момента/.test(document.querySelector('#status')?.textContent));
  await livePage.waitForFunction(() => window.__app.clock.frame > 3);
  const liveHour = await livePage.evaluate(() => window.__app.state.S.hour);
  await livePage.locator('#play').tap();
  assert.equal(await livePage.evaluate(() => window.__app.state.S.playing), true);
  assert.match(await livePage.locator('#status').textContent(), /^Симулация: /);
  assert(!(await livePage.locator('#credit').isVisible()), 'no credit for simulated weather');
  assert.equal(await livePage.locator('#now').getAttribute('aria-pressed'), 'false');
  await livePage.waitForFunction(hour => Math.abs(window.__app.state.S.hour - hour) > 0.05, liveHour);
  await livePage.locator('#play').tap();
  assert.equal(await livePage.evaluate(() => window.__app.state.S.playing), false);
  await livePage.locator('#now').tap();
  await livePage.waitForFunction(() => /^В момента/.test(document.querySelector('#status').textContent));
  assert.equal(await livePage.locator('#now').getAttribute('aria-pressed'), 'true');
  assert.equal(await livePage.evaluate(() => window.__app.state.S.playing), false);
  await liveContext.close();
  console.log('PASS live Sofia → simulation → live again');

  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await desktop.goto(base + '?qa=1');
  await desktop.waitForFunction(() => window.__app?.clock.frame > 3);
  await desktop.locator('#play').click();
  assert.equal(await desktop.evaluate(() => window.__app.state.S.playing), true);
  await desktop.locator('#play').click();
  assert.equal(await desktop.evaluate(() => window.__app.state.S.playing), false);
  await desktop.close();
  console.log('PASS desktop playback');
} finally {
  await browser.close();
}
