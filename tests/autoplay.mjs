import { launchGraphics } from './graphics.mjs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

for (const policy of ['no-user-gesture-required', 'document-user-activation-required']) {
  const browser = await launchGraphics(['--autoplay-policy=' + policy]);
  try {
    const page = await browser.newPage();
    await page.addInitScript(() => {
      window.menuLines = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.lineName?.startsWith('menu')) window.menuLines.push(this.buffer.duration);
        return start.apply(this, args);
      };
    });
    await page.goto(pathToFileURL('index.html').href);
    await page.waitForSelector('#loader', { state: 'detached', timeout: 120000 });
    const active = () => {
      const song = document.getElementById('lobby');
      return !song.paused && !song.muted && song.volume === 0.75 && song.currentTime > 0.1;
    };
    if (policy === 'document-user-activation-required') {
      assert.equal(await page.evaluate(active), false);
      assert.equal(await page.evaluate(() => window.menuLines.length), 0);
      await page.keyboard.press('k');
    }
    await page.waitForFunction(active);
    await page.waitForFunction(() => window.menuLines.length === 1);
    const duration = await page.evaluate(() => window.menuLines[0]);
    await page.waitForTimeout(duration * 1000 + 1500);
    await page.mouse.move(920, 360);
    await page.mouse.down();
    await page.mouse.move(1120, 360, { steps: 5 });
    await page.mouse.up();
    assert.equal(await page.evaluate(() => window.menuLines.length), 1);
    await page.click('#music');
    await page.waitForTimeout(1150);
    assert(await page.locator('#lobby').evaluate((el) => el.paused));
    console.log(policy, 'passed');
  } finally {
    await browser.close();
  }
}
