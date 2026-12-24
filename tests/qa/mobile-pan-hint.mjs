// The first-visit hint and the ‹ › marks used to lie on the photograph. The approved design removed them:
// nothing may cover the picture, but dragging, both edges and the double tap must work without any hint.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const output = process.env.QA_SCREENSHOT_DIR || 'tests/qa-out/mobile-pan-hint';
fs.mkdirSync(output, { recursive: true });
const base = `http://127.0.0.1:${process.argv[2] || process.env.QA_PORT || 8080}/?qa=1&still=1&reduce=1&date=2026-04-22&h=12&w=clear`;
const sizes = [[360, 640], [390, 844], [412, 915], [360, 500], [390, 700], [844, 390]];
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const failures = [];

async function ready(page) { await page.waitForFunction(() => window.__app && window.__app.clock.frame > 3); await page.waitForTimeout(350); }
async function shot(page, name) { await page.screenshot({ path: path.join(output, `${name}.jpg`), type: 'jpeg', quality: 44 }); }
async function touch(cdp, type, x, y) { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] }); }
async function drag(cdp, from, to, y) {
  await touch(cdp, 'touchStart', from, y);
  for (let i = 1; i <= 12; i++) { await touch(cdp, 'touchMove', from + (to - from) * i / 12, y); await new Promise(resolve => setTimeout(resolve, 12)); }
  await touch(cdp, 'touchEnd');
  await new Promise(resolve => setTimeout(resolve, 50));
}
async function tap(cdp, x, y) { await touch(cdp, 'touchStart', x, y); await new Promise(resolve => setTimeout(resolve, 60)); await touch(cdp, 'touchEnd'); }
const pan = page => page.evaluate(() => window.__app.comp.panX);
/** What the finger meets above the menu: only the canvas. Decorations with pointer-events:none are looked for separately. */
async function clean(page, name) {
  const found = await page.evaluate(() => {
    const top = document.querySelector('#menu').getBoundingClientRect().top;
    const over = [...document.querySelectorAll('#app *')].filter(node => {
      if (node.closest('#menu') || ['stage', 'gl', 'fade', 'mirror'].includes(node.id) || !node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
      const r = node.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.top < top;
    });
    return over.map(node => node.id || node.className || node.tagName);
  });
  assert.deepEqual(found, [], `${name}: nothing lies on the photograph`);
}

try {
  for (const [width, height] of sizes) {
    const chrome = width === 390 && height === 700, name = `${width}x${height}${chrome ? '-chrome' : ''}`;
    const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', locale: 'bg-BG' });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    page.on('pageerror', error => failures.push(`${name}: ${error.message}`));
    page.on('console', message => { if (message.type() === 'error') failures.push(`${name}: ${message.text()}`); });
    await page.goto(base);
    await ready(page);
    if (chrome) await page.evaluate(() => {
      Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => innerHeight - 64 });
      const bar = document.createElement('div');
      bar.style.cssText = 'position:fixed;inset:auto 0 0;height:64px;background:#202733;z-index:20';
      document.body.append(bar);
      visualViewport.dispatchEvent(new Event('resize'));
    });
    await page.locator('.loading').waitFor({ state: 'detached' });
    await clean(page, `${name} first visit`);
    const first = await pan(page), available = await page.evaluate(() => window.__app.comp.coverWidth < .999);
    const y = Math.round(height * .2), start = Math.round(width * .15), end = Math.round(width * .85);
    await drag(cdp, end, start, y);
    if (!available) {
      assert.equal(await page.evaluate(() => window.__app.comp.coverWidth >= .999), true);
      await clean(page, name);
      await shot(page, `${name}-center`);
      await context.close();
      console.log(`PASS ${name}: whole width visible, nothing to pan`);
      continue;
    }
    assert(await pan(page) > first + .05, `${name}: touch drag pans`);
    for (let i = 0; i < 3; i++) await drag(cdp, end, start, y);
    assert(await pan(page) > .999, `${name}: right image edge`);
    await clean(page, `${name} right edge`);
    await shot(page, `${name}-right`);
    for (let i = 0; i < 6; i++) await drag(cdp, start, end, y);
    assert(await pan(page) < .001, `${name}: left image edge`);
    await clean(page, `${name} left edge`);
    await tap(cdp, Math.round(width / 2), y);
    await tap(cdp, Math.round(width / 2), y);
    await page.waitForTimeout(120);
    assert(Math.abs(await pan(page) - first) < .002, `${name}: double tap recentres`);
    await shot(page, `${name}-center`);
    for (const id of ['#more', '#worlds']) {
      await page.locator(id).tap();
      await clean(page, `${name} ${id} open`);
      await page.locator(id).tap();
    }
    await page.reload();
    await ready(page);
    await page.locator('.loading').waitFor({ state: 'detached' });
    await clean(page, `${name} second visit`);
    await context.close();
    console.log(`PASS ${name}: nothing over the photograph, drag, both edges and double tap`);
  }

  // Blocked storage (in-app browsers, private mode) must not matter.
  const blocked = await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true });
  await blocked.addInitScript(() => Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('Blocked', 'SecurityError'); } }));
  const blockedPage = await blocked.newPage();
  blockedPage.on('pageerror', error => failures.push(`storage blocked: ${error.message}`));
  await blockedPage.goto(base);
  await ready(blockedPage);
  assert(await blockedPage.locator('#menu').isVisible());
  await blocked.close();
  console.log('PASS blocked sessionStorage');
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
}
