// Run from frontend after npm run build. Keep all progress and API traffic local.
import { join } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';

const server = await preview({ preview: { host: '127.0.0.1', port: 4261, open: false } });
const origin = server.resolvedUrls.local[0];
let browser;
try {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' });
  const page = await browser.newPage();
  page.setDefaultTimeout(4500);
  const errors = [], audio = [];
  page.on('pageerror', error => { console.log(error); errors.push(error.message); });
  page.on('request', req => { if (req.url().endsWith('.mp3')) audio.push(req.url()); });
  await page.route(url => !url.href.startsWith(origin) || url.pathname.startsWith('/api/'),
    route => route.fulfill({ json: { success: true, data: [] } }));
  await page.addInitScript(() => {
    const key = 'trackasap_roadmap_progress';
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ state: { isAudioMuted: true }, version: 0 }));
  });
  await page.goto(origin + 'roadmap');
  const arrays = page.locator('#node-world-arrays');
  const bridge = page.locator('#node-world-two-pointers');
  const capture = name => process.env.ROADMAP_PREVIEW
    ? page.screenshot({ path: join(process.env.ROADMAP_PREVIEW, 'roadmap-' + name + '.png') })
    : null;
  await arrays.waitFor();
  for (const [width, height] of [[1366, 768], [768, 1024], [320, 640], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(550);
    await capture(width);
    const stats = await page.evaluate(() => {
      const ui = document.querySelector('.map-hud');
      const scroll = document.querySelector('.world-scroll');
      return {
        animations: document.querySelector('.journey').getAnimations({subtree:true}).length,
        loaded: [...document.querySelectorAll('.world-art img')].filter(img=>img.complete).length,
        header: ui.offsetHeight,
        overflow: Math.max(ui.scrollWidth-ui.clientWidth,scroll.scrollWidth-scroll.clientWidth),
      };
    });
    console.log(width, stats);
    assert.equal(stats.overflow, 0);
  }
  const text = value => page.getByText(value, {exact:true});
  const frames = await page.locator('.world-scroll').evaluate(async el => {
    const duration = 2000;
    const distance = el.scrollHeight - el.clientHeight;
    const gaps = [];
    let start, last;
    await new Promise(resolve => {
      function frame(time) {
        start ??= time;
        if (last) gaps.push(time - last);
        last = time;
        const t = Math.min((time - start) / duration, 1);
        el.scrollTop = distance * (1 - Math.abs(t * 2 - 1));
        if (t < 1) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
    gaps.sort((a,b) => a - b);
    return {
      fps: Math.round(1000 * gaps.length / (last - start)),
      p95ms: Math.round(gaps[Math.floor(gaps.length * .95)]),
      over50ms: gaps.filter(dt => dt > 50).length,
    };
  });
  console.log('Scroll sample',frames);
  await bridge.click();
  const modal = page.getByRole('dialog');
  await modal.waitFor();
  assert.equal(await modal.locator('.quest-complete').count(), 0);
  await page.keyboard.press('Escape');
  await modal.waitFor({ state: 'hidden' });
  assert.ok(await bridge.evaluate(el => el === document.activeElement));
  await page.locator('.map-title').click();
  await page.locator('.map-index button').last().click();
  await page.locator('.world-rail button:last-child[aria-current]').waitFor({ state: 'attached' });
  if (process.env.ROADMAP_PREVIEW) await page.waitForTimeout(300);
  await capture('last');
  await page.locator('.world-return').click();
  await page.locator('.world-rail button:first-child[aria-current]').waitFor({ state: 'attached' });
  await page.locator('.mode-button').click();
  await page.locator('.map-menu button').nth(1).click();
  assert.match(await arrays.innerText(), /0\/15/);
  await page.locator('.mode-button').click();
  await page.locator('.map-menu button').first().click();
  await arrays.focus();
  await page.keyboard.press('Enter');
  await text('Contains Duplicate').waitFor();
  if (process.env.ROADMAP_PREVIEW) await page.waitForTimeout(350);
  await capture('quest');
  await text('Notes').click();
  await page.locator('textarea').fill('hash map');
  await text('Save Notes').click();
  await page.locator('.quest-complete').click();
  await text('Valid Anagram').waitFor();
  await page.locator('.quest-tile').first().click();
  await text('Contains Duplicate').waitFor();
  assert.equal(await modal.locator('.quest-complete').count(),0);
  await page.locator('.quest-tile').nth(1).click();
  for (let i = 1; i < 9; i++) await page.locator('.quest-complete').click();
  await text('Mark Solved').waitFor();
  if (process.env.ROADMAP_PREVIEW) await page.waitForTimeout(500);
  await capture('boss');
  await text('Mark Solved').click();
  await page.getByText(/Claim Victory/).click();
  await text('+150 Coins').waitFor();
  await text('Continue Journey').click();
  await page.locator('.world-rail button:nth-child(2)[aria-current]').waitFor({ state: 'attached' });
  if (process.env.ROADMAP_PREVIEW) await page.waitForTimeout(500);
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await capture('cleared');
  assert.match(await bridge.innerText(),/Start quest/i);
  await page.reload();
  await page.locator('.world-rail button:nth-child(2)[aria-current]').waitFor({ state: 'attached' });
  assert.match(await bridge.innerText(),/Start quest/i);
  const progress = await page.evaluate(() => JSON.parse(localStorage.getItem('trackasap_roadmap_progress')).state);
  assert.equal(progress.problemNotes['arr-1'], 'hash map');
  assert.equal(progress.completedWorlds[0], 'arrays');
  await page.getByTitle('Map settings').click();
  await page.getByText('Reduce motion').click();
  assert.equal(await page.locator('.journey').evaluate(el=>el.getAnimations({subtree:true}).length),0);
  assert.deepEqual(errors,[]);
  assert.deepEqual(audio,[]);
  console.log('Roadmap checks passed');
} finally {
  await browser?.close();
  server.httpServer.close();
}
