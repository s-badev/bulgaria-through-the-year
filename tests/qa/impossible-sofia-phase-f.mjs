import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] || 8080;
const output = 'tests/qa-out/impossible-sofia/phase-f';
fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-unsafe-swiftshader'] });
const errors = [];

try {
  const sizes = [[320, 568], [360, 640], [360, 500], [390, 700], [412, 915], [844, 390], [1440, 900]];
  for (const [width, height] of sizes) {
    const mobile = width < 1440;
    const chrome = width === 390;
    const name = `${width}x${height}${chrome ? '-chrome' : ''}`;
    const page = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' });
    page.on('pageerror', error => errors.push(`${name}: ${error.message}`));
    await page.goto(`http://127.0.0.1:${port}/?qa=1&special=abandoned&date=2026-07-15&h=12`);
    await page.waitForFunction(() => window.__app?.special.id === 'abandoned');
    await page.locator('.loading').waitFor({ state: 'hidden' });
    if (chrome) await page.evaluate(() => {
      Object.defineProperty(visualViewport, 'height', { get: () => innerHeight - 64 });
      Object.defineProperty(visualViewport, 'offsetTop', { get: () => 18 });
      const chromeBars = document.createElement('div');
      chromeBars.setAttribute('aria-hidden', 'true');
      chromeBars.style.cssText = 'position:fixed;inset:0;z-index:20;pointer-events:none;border-block:solid #202733;border-width:18px 0 46px';
      document.body.append(chromeBars);
      visualViewport.dispatchEvent(new Event('resize'));
    });

    const menu = page.locator('#menu'), top = page.locator('#top'), play = page.locator('#play');
    assert.equal(await page.locator('#menu input[type=date], #specialDate').count(), 0, `${name}: no special calendar`);
    assert.equal(await page.locator('#back').count(), 1, `${name}: only one return action`);
    assert.equal(await page.locator('#specialIntensity').count(), 0, `${name}: no intensity slider`);
    assert(!await page.locator('#seasons').isVisible() && !await page.locator('#weather').isVisible(), `${name}: Sofia's own controls are away inside a world`);
    if (mobile) await page.waitForTimeout(400);
    await page.screenshot({ path: `${output}/${name}.jpg`, type: 'jpeg', quality: 77 });
    const visible = await page.evaluate(() => ({
      top: visualViewport.offsetTop, bottom: visualViewport.offsetTop + visualViewport.height,
      pageWidth: document.documentElement.scrollWidth, stage: document.querySelector('#stage').getBoundingClientRect().toJSON(),
    }));
    const bounds = await menu.boundingBox();
    assert(bounds.y >= visible.top && Math.abs(bounds.y + bounds.height - visible.bottom) <= 1, `${name}: menu ends at the bottom of the visible viewport ${JSON.stringify({ bounds, visible })}`);
    assert(bounds.y - visible.top > height * .27, `${name}: the photograph keeps its place above the menu`);
    assert(visible.pageWidth <= width && bounds.x >= 0 && bounds.x + bounds.width <= width + 1, `${name}: no overflow`);
    assert.equal(await page.locator('#worldList [data-special]').count(), 6, `${name}: six worlds`);
    const minimum = mobile ? 44 : 36;
    for (const selector of ['#hour', '#play', '#back', '#conds button', '#worldList button']) for (const target of await page.locator(selector).all()) {
      await target.scrollIntoViewIfNeeded();
      const rect = await target.boundingBox();
      assert(rect.y >= bounds.y - 1 && rect.y + rect.height <= bounds.y + bounds.height + 1, `${name}: ${selector} fully reachable ${JSON.stringify({ rect, bounds })}`);
      assert(rect.x >= bounds.x && rect.x + rect.width <= bounds.x + bounds.width + 1, `${name}: ${selector} fits the menu`);
      const slim = !mobile && selector === '#hour'; // with a mouse the slider is 30px high, as in the approved design
      assert(rect.width >= minimum && rect.height >= (slim ? 28 : minimum), `${name}: ${selector} target size ${rect.width}x${rect.height}`);
    }
    await menu.evaluate(node => { node.scrollTop = 0; });
    assert(await top.isVisible());
    await play.press('Enter');
    await page.waitForFunction(() => window.__app.state.S.playing && window.__app.state.S.hour > 12.03);
    assert.equal(await play.getAttribute('aria-label'), 'Спри деня');
    await play.press('Space');
    assert.equal(await play.getAttribute('aria-label'), 'Пусни деня');
    // Escape must not throw the visitor out of a world; H hides the menu and gives it back.
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => window.__app.special.id), 'abandoned', `${name}: Escape keeps the world`);
    assert(await page.locator('#rowWorlds').isVisible(), `${name}: the way back stays`);
    await page.locator('#hide').click();
    assert(!await menu.isVisible());
    assert.equal(await page.evaluate(() => document.activeElement.id), 'show');
    await page.locator('#show').click();
    assert(await menu.isVisible());
    assert.equal(await page.evaluate(() => document.activeElement.id), 'hide');
    await page.close();
    console.log(`PASS ${name}: reachable controls, nothing over the photo and shared playback`);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
