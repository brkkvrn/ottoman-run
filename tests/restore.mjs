import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { launchGraphics } from './graphics.mjs';
const browser = await launchGraphics();
try {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForSelector('#loader', { state: 'detached', timeout: 90000 });
  async function interrupt(mode) {
    await page.evaluate(() => {
      const gl = document.querySelector('#stage').getContext('webgl2');
      window.forceLoss = gl.getExtension('WEBGL_lose_context');
      if (!forceLoss) throw Error('Missing test extension');
      forceLoss.loseContext();
    });
    await page.waitForSelector('#displayLost', { timeout: 5000 });
    const current = await page.textContent('#metres');
    assert.equal(await page.getAttribute('body', 'data-mode'), mode);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(350);
    assert.equal(await page.textContent('#metres'), current);
    await page.evaluate(() => window.forceLoss.restoreContext());
    await page.waitForSelector('#displayLost', { state: 'hidden', timeout: 12000 });
    await page.waitForTimeout(600);
    assert.equal(await page.getAttribute('body', 'data-mode'), mode);
    assert.equal(await page.textContent('#metres'), current);
    assert.deepEqual(errors, []);
  }
  await interrupt('menu');
  await page.click('#start');
  await page.waitForSelector('body[data-mode=play]');
  await page.waitForFunction(() => parseInt(document.querySelector('#metres').textContent) > 1);
  await interrupt('pause');
  const before = parseInt(await page.textContent('#metres'));
  await page.click('#again');
  await page.waitForFunction(
    (m) => parseInt(document.querySelector('#metres').textContent) > m + 1,
    before,
    { timeout: 9000 },
  );
  await page.click('#pauseBtn');
  await page.screenshot({ path: '.checks/restored.jpg', quality: 85 });
  assert.deepEqual(errors, []);
  console.log('WebGL restored twice, paused until resume and continued same run');
} finally {
  await browser.close();
}
