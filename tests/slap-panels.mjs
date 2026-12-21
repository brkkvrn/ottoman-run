import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { launchGraphics } from './graphics.mjs';
import { SLAP } from '../src/powers.js';

mkdirSync('.checks', { recursive: true });
const browser = await launchGraphics();
try {
  for (const [width, height] of [
    [1200, 675],
    [390, 844],
  ]) {
    const phone = width < height;
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: phone ? 3 : 1,
      isMobile: phone,
      hasTouch: phone,
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(-600));
    });
    await page.addInitScript(() => {
      Date.now = () => 2;
      let draw, now;
      window.requestAnimationFrame = (cb) => (draw = cb);
      const views = [];
      const gl = WebGL2RenderingContext.prototype;
      // Check actual frame submission. The mobile compositor can resample
      // the same frozen canvas differently between two JPEG screenshots.
      const submit = gl.drawElements;
      let rendered = false;
      gl.drawElements = function (...args) {
        rendered = true;
        return submit.apply(this, args);
      };
      const viewport = gl.viewport;
      gl.viewport = function (x, y, w, h) {
        // Three rounds viewport coordinates but floors the drawing buffer at fractional DPR.
        if (
          Math.abs(3 * h - this.drawingBufferHeight) <= 3 &&
          Math.abs(w - this.drawingBufferWidth) <= 1
        )
          views.push(y);
        return viewport.call(this, x, y, w, h);
      };
      window.advance = (ms) => {
        now ??= performance.now();
        const ctx = document.querySelector('#stage').getContext('webgl2');
        const before = ctx.getParameter(ctx.VIEWPORT);
        views.length = 0;
        rendered = false;
        draw((now += ms));
        const after = ctx.getParameter(ctx.VIEWPORT);
        return {
          bands: new Set(views).size,
          rendered,
          charging: document.body.classList.contains('charging-palm'),
          restored: !ctx.isEnabled(ctx.SCISSOR_TEST) && before.every((v, i) => v === after[i]),
        };
      };
    });
    const advance = (ms) => page.evaluate((dt) => window.advance(dt), ms);
    await page.goto(pathToFileURL('index.html').href);
    await page.waitForSelector('#loader', { state: 'detached', timeout: 90000 });
    await advance(20);
    await page.keyboard.press('Enter');
    await advance(3400);
    await advance(20);
    await page.keyboard.press('h');
    assert(await page.locator('#slap').isEnabled());
    await page.keyboard.press('t');
    let last = 0;
    for (const [ms, bands] of [
      [450, 1],
      [900, 2],
      [1350, 3],
      [1950, 3],
      [2480, 3],
      [2800, 2],
      [2920, 1],
      [3100, 0],
      [3450, 0],
      [3601, 0],
      [3680, 0],
      [3740, 0],
      [3790, 0],
      [3880, 0],
      [3980, 0],
      [4080, 0],
      [4180, 0],
      [4280, 0],
      [4360, 0],
    ]) {
      const state = await advance(ms - last);
      last = ms;
      assert.deepEqual(
        state,
        { bands, rendered: ms !== 3680, charging: ms < SLAP.windup * 1000, restored: true },
        width + 'px at ' + ms,
      );
      await page.screenshot({
        path: '.checks/slap-' + width + '-' + ms + '.jpg',
        quality: 95,
        scale: 'css',
      });
      if (ms === 1350) {
        await page.keyboard.press('p');
        assert.equal((await advance(900)).bands, 3);
        assert.equal(await page.locator('body').getAttribute('data-mode'), 'pause');
        await page.keyboard.press('p');
      }
    }
    // Normal pace would already read 5 m here. After the throw the runner
    // should cover another four metres in the next half second.
    const metres = async () => parseInt(await page.innerText('#metres'), 10);
    assert.equal(await metres(), 4);
    for (let i = 0; i < 5; i++) await advance(100);
    assert.equal(await metres(), 8);
    assert.deepEqual(errors, []);
    console.log('Slap panels, pause, release and viewport OK', width, height);
    await page.close();
  }
} finally {
  await browser.close();
}
