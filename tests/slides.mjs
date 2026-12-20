import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { launchGraphics } from './graphics.mjs';
import { districts } from '../src/journey.js';

const browser = await launchGraphics();
try {
  const page = await browser.newPage({ viewport: { width: 820, height: 530 }, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const touch = await page.context().newCDPSession(page);
  await page.addInitScript((count) => {
    Date.now = () => 2;
    localStorage.setItem('ottoman:lang', 'tr');
    localStorage.setItem('ottoman:open', String(count));
    localStorage.setItem('ottoman:place', '0');
    let frame, clock;
    window.requestAnimationFrame = (fn) => (frame = fn);
    window.tick = (dt = 20) => {
      clock ??= performance.now();
      const callback = frame;
      frame = undefined;
      callback((clock += dt));
    };
  }, districts.length);
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForSelector('#loader', { state: 'detached', timeout: 120000 });
  await page.evaluate(() => window.tick());
  for (const [i, zone] of districts.entries()) {
    if (i)
      await page.evaluate(() => {
        document.querySelector('#next').click();
        window.tick();
      });
    assert.equal(
      await page.textContent('#placeName').then((s) => s.toLocaleLowerCase('tr')),
      zone.name.toLocaleLowerCase('tr'),
    );
    await page.evaluate(() => {
      document.querySelector('#start').click();
      window.tick(4500);
    });
    for (const key of ['ArrowDown', 's', 'swipe']) {
      if (key === 'swipe') {
        for (const [type, y] of [
          ['touchStart', 170],
          ['touchMove', 240],
          ['touchEnd', 0],
        ]) {
          await touch.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: 340, y }] : [] });
        }
      } else await page.keyboard.press(key);
      const mode = await page.evaluate(() => {
        for (let n = 0; n < 8; n++) window.tick(50);
        return document.body.dataset.mode;
      });
      assert.equal(mode, 'play', zone.name + ' ' + key);
    }
    await page.keyboard.press('Escape');
    assert.equal(await page.getAttribute('body', 'data-mode'), 'pause');
    await page.evaluate(() => {
      document.querySelector('#again').click();
      window.tick();
      if (document.body.dataset.mode !== 'play') throw Error('resume');
      document.querySelector('#pauseBtn').click();
      document.querySelector('#back').click();
      window.tick();
    });
    console.log(zone.name, 'slide and resume OK');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
