// Every control of the menu on phones: visible or reachable by scrolling the menu, at least 44px, and working by touch.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';

const base = `http://127.0.0.1:${process.argv[2] || process.env.QA_PORT || 8080}/`;
const output = process.env.QA_SCREENSHOT_DIR || 'tests/qa-out/mobile-controls';
fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const sizes = [[360, 640], [390, 844], [412, 915], [360, 500], [844, 390], [390, 700]];
const mainSelectors = ['#play', '#hour', '#sound', '#shot', '#more', '#hide', '#demo', '#now', '#worlds', ...['spring', 'summer', 'autumn', 'winter'].map(value => `[data-s="${value}"]`), ...['clear', 'cloudy', 'fog', 'rain', 'storm', 'snow'].map(value => `[data-w="${value}"]`)];
const failures = [];

async function ready(page) {
  await page.waitForFunction(() => window.__app && window.__app.clock.frame > 3);
  await page.waitForTimeout(700);
}
async function shot(page, name) {
  await page.evaluate(() => document.activeElement?.blur());
  await page.screenshot({ path: path.join(output, `${name}.jpg`), type: 'jpeg', quality: 48 });
}
async function visibleTarget(page, selector) {
  const element = page.locator(selector);
  await element.evaluate(node => node.scrollIntoView({ block: 'center' }));
  const rect = await element.boundingBox();
  assert(rect && rect.width >= 44 && rect.height >= 44, `${selector} touch target ${JSON.stringify(rect)}`);
  const state = await element.evaluate(node => {
    const box = node.getBoundingClientRect(), parent = document.querySelector('#menu').getBoundingClientRect();
    const bottom = (visualViewport?.offsetTop || 0) + (visualViewport?.height || innerHeight);
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return { ok: box.left >= 0 && box.right <= innerWidth && box.top >= parent.top - 1 && box.bottom <= Math.min(parent.bottom, bottom) + 1 && (hit === node || node.contains(hit)), box, parent, hit: hit?.id || hit?.className };
  });
  assert(state.ok, `${selector} visible and usable ${JSON.stringify(state)}`);
}

try {
  for (const [width, height] of sizes) {
    const chrome = width === 390 && height === 700;
    const name = `${width}x${height}${chrome ? '-chrome' : ''}`;
    const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', locale: 'bg-BG' });
    const page = await context.newPage();
    page.on('pageerror', error => failures.push(`${name}: ${error.message}`));
    await page.goto(base + '?qa=1&still=1&reduce=1&date=2026-04-22&h=12');
    await ready(page);
    if (chrome) await page.evaluate(() => {
      Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => innerHeight - 64 });
      const bar = document.createElement('div');
      bar.style.cssText = 'position:fixed;inset:auto 0 0;height:64px;background:#202733;z-index:20';
      document.body.append(bar);
      visualViewport.dispatchEvent(new Event('resize'));
    });
    assert(!(await page.locator('#intro').isVisible()));
    const menu = page.locator('#menu');
    const geometry = await page.evaluate(() => {
      const m = document.querySelector('#menu').getBoundingClientRect(), style = getComputedStyle(document.querySelector('#menu'));
      return { top: m.top, bottom: m.bottom, viewportBottom: (visualViewport?.offsetTop || 0) + (visualViewport?.height || innerHeight), overflow: document.documentElement.scrollWidth > innerWidth || document.querySelector('#menu').scrollWidth > document.querySelector('#menu').clientWidth, blur: style.backdropFilter };
    });
    assert(!geometry.overflow && Math.abs(geometry.bottom - geometry.viewportBottom) < 1 && geometry.top > geometry.viewportBottom * .27, JSON.stringify(geometry));
    assert.equal(geometry.blur, 'none', 'no glass effect');
    assert.equal(await page.locator('#menu input[type=date]').count(), 0, 'no calendar');
    assert.equal(await page.locator('h1').textContent(), 'София, НДК и Витоша');
    for (const selector of mainSelectors) await visibleTarget(page, selector);
    await menu.evaluate(node => { node.scrollTop = 0; });
    await shot(page, name);

    // Wind, fog and sound sit behind „Още“ on narrow screens.
    const more = page.locator('#more');
    await more.tap();
    assert.equal(await more.getAttribute('aria-expanded'), 'true');
    for (const selector of ['#wind2', '#fog2', '#vol2']) await visibleTarget(page, selector);
    assert(!(await page.locator('#info').isVisible()), '„Информация и права“ stays hidden');
    await shot(page, `${name}-more`);
    for (const selector of ['#hour', '#wind2', '#fog2', '#vol2']) {
      const slider = page.locator(selector), before = await slider.inputValue();
      await slider.focus();
      await page.keyboard.press('ArrowLeft');
      if ((await slider.inputValue()) === before) await page.keyboard.press('ArrowRight');
      assert.notEqual(await slider.inputValue(), before, `${selector} changes`);
      assert(await page.locator('#rowMore').isVisible(), `${selector} keeps „Още“ open`);
    }
    assert.deepEqual(await page.evaluate(() => [window.__app.state.S.wind, window.__app.state.S.vol]), await page.evaluate(() => [+document.querySelector('#wind2').value, +document.querySelector('#vol2').value]));
    await page.keyboard.press('Escape');
    assert(!(await page.locator('#rowMore').isVisible()), 'Escape closes „Още“');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'more', 'focus returns');

    for (const season of ['spring', 'summer', 'autumn', 'winter']) {
      await page.locator(`[data-s="${season}"]`).tap();
      assert.equal(await page.evaluate(() => window.__app.state.seasonName), season);
      assert.equal(await page.locator('#seasons [aria-pressed=true]').getAttribute('data-s'), season);
    }
    for (const weather of ['clear', 'cloudy', 'fog', 'storm', 'snow', 'rain']) {
      await page.locator(`[data-w="${weather}"]`).tap();
      assert.equal(await page.evaluate(() => window.__app.state.S.weather), weather);
      assert.equal(await page.locator('#weather [aria-pressed=true]').getAttribute('data-w'), weather);
    }
    assert.equal(await page.locator('#status').textContent(), 'Симулация: зима, дъжд');
    await page.route('**/api.open-meteo.com/**', route => route.fulfill({ json: { current: { weather_code: 3, cloud_cover: 90, temperature_2m: 12, wind_speed_10m: 9 } } }));
    await page.locator('#now').tap();
    await page.waitForFunction(() => /^В момента: облачно, 12°/.test(document.querySelector('#status').textContent));
    await visibleTarget(page, '#now');

    await page.locator('#sound').tap();
    assert(await page.evaluate(() => window.__app.state.S.sound));
    await page.locator('#sound').tap();
    const download = page.waitForEvent('download');
    await page.locator('#shot').tap();
    assert.match((await download).suggestedFilename(), /^sofia-ndk-.*\.png$/);
    await page.locator('#demo').tap();
    assert(!(await page.evaluate(() => window.__app.demo.on)), 'reduced motion: no demo');
    assert.match(await page.locator('#status').textContent(), /намалено движение/, 'and it says why');
    await page.evaluate(() => { window.__app.state.S.reducedMotion = false; });
    await page.locator('#demo').tap();
    assert(await page.evaluate(() => window.__app.demo.on));
    assert.equal(await page.locator('#demo').getAttribute('aria-pressed'), 'true');
    await page.locator('#demo').tap();
    assert(!(await page.evaluate(() => window.__app.demo.on)));
    await page.locator('#hide').tap();
    assert(!(await menu.isVisible()));
    const show = await page.locator('#show').boundingBox();
    assert(show.width >= 44 && show.height >= 44);
    await shot(page, `${name}-hidden`);
    await page.locator('#show').tap();
    assert(await menu.isVisible());
    await page.goto(base + '?intro=1&reduce=1');
    await ready(page);
    assert(!(await page.locator('#intro').isVisible()), 'first visit intro does not cover mobile scene');
    if (width === 390 && height === 844) {
      await page.setViewportSize({ width: 844, height: 390 });
      await page.waitForTimeout(200);
      assert(await menu.isVisible() && !(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)));
      await page.setViewportSize({ width: 390, height: 844 });
      assert(await menu.isVisible());
    }
    await context.close();
    console.log(`PASS ${name}`);
  }
  // Old in-app browsers: blocked storage and no visualViewport.
  const blocked = await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true });
  await blocked.addInitScript(() => {
    Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('Blocked', 'SecurityError'); } });
    Object.defineProperty(window, 'visualViewport', { value: undefined });
  });
  const blockedPage = await blocked.newPage();
  blockedPage.on('pageerror', error => failures.push(`blocked APIs: ${error.message}`));
  await blockedPage.goto(base + '?qa=1&reduce=1');
  await ready(blockedPage);
  await blockedPage.locator('#hide').tap();
  await blockedPage.locator('#show').tap();
  assert(await blockedPage.locator('#menu').isVisible());
  await blocked.close();
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await desktop.goto(base + '?qa=1&still=1&reduce=1&date=2026-04-22&h=12&w=clear');
  await desktop.waitForFunction(() => window.__app && Object.values(window.__app.scene.photos).every(photo => photo.state !== 'loading'));
  await desktop.waitForTimeout(2000);
  await desktop.evaluate(() => { window.__app.clock.stop(); document.querySelector('.loading')?.remove(); });
  // --fixture records the picture of the approved desktop design; without it the picture must stay the same.
  if (process.argv.includes('--fixture')) await sharp(await desktop.screenshot()).webp({ lossless: true, effort: 6 }).toFile('tests/qa/fixtures/desktop-base.webp');
  const before = await sharp('tests/qa/fixtures/desktop-base.webp').removeAlpha().raw().toBuffer();
  const after = await sharp(await desktop.screenshot()).removeAlpha().raw().toBuffer();
  let changed = 0;
  for (let i = 0; i < before.length; i += 3) if ([0, 1, 2].some(channel => Math.abs(before[i + channel] - after[i + channel]) > 8)) changed++;
  const difference = changed / (1440 * 900);
  assert(difference < 0.005, `desktop screenshot difference ${difference * 100}%`);
  console.log(`PASS desktop difference ${(difference * 100).toFixed(3)}%`);
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
}
