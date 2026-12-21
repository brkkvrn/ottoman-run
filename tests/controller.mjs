import assert from 'node:assert/strict';
import { launchGraphics } from './graphics.mjs';
import { pathToFileURL } from 'node:url';
import { gamepad } from '../src/gamepad.js';
const pressed = [],
  host = new EventTarget();
const pad = { axes: [0, 0], buttons: [], mapping: 'standard', index: 1, connected: true };
const poll = gamepad(
  (action) => pressed.push(action),
  () => pressed.push('offline'),
  host,
  { getGamepads: () => [null, pad] },
);
host.dispatchEvent(Object.assign(new Event('gamepadconnected'), { gamepad: pad }));
for (const value of [0.4, 0.63, 0.53, 0.62, 0.7, 0.29, 0.61, 0.84, -1, 0]) {
  pad.axes[0] = value;
  poll();
}
pad.buttons[2] = { pressed: true };
poll();
poll();
pad.connected = false;
poll();
assert.deepEqual(pressed, ['right', 'right', 'left', 'x', 'release', 'offline']);
const browser = await launchGraphics();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 760 } });
  const errors = [];
  page.on('pageerror', (err) => {
    errors.push(err.message);
    console.log(err.message);
  });
  await page.addInitScript(() => {
    const pad = (window.pad = {
      mapping: 'standard',
      index: 0,
      connected: true,
      axes: [0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    });
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
  });
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForSelector('#loader', { state: 'detached', timeout: 100000 });
  await page.evaluate(() =>
    window.dispatchEvent(Object.assign(new Event('gamepadconnected'), { gamepad: window.pad })),
  );
  const press = async (n, held = false) => {
    await page.evaluate(
      async ([index, hold]) => {
        const tick = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        window.pad.buttons[index].pressed = true;
        await tick();
        if (!hold) {
          window.pad.buttons[index].pressed = false;
          await tick();
        }
      },
      [n, held],
    );
  };
  const mode = (value) => page.waitForSelector('body[data-mode=' + value + ']', { timeout: 9000 });
  await press(3);
  await page.waitForSelector('#atlas', { timeout: 3000 });
  await press(15);
  assert.match(await page.innerText('#atlas h3'), /Haliç|Horn/i);
  await press(0);
  await page.waitForTimeout(650);
  await press(14);
  await page.waitForTimeout(650);
  assert.match(await page.innerText('#placeName'), /Kapalıçarşı|Bazaar/i);
  await page.screenshot({ path: '.checks/controller.jpg', quality: 82 });
  await press(9);
  await mode('play');
  await page.keyboard.press('g');
  await page.waitForSelector('#cards button', { timeout: 3000 });
  await press(15);
  assert.equal(
    await page.evaluate(() => document.activeElement === document.querySelector('#cards').children[1]),
    true,
  );
  await press(0);
  await page.waitForSelector('#draft', { state: 'hidden', timeout: 3000 });
  await press(2, true);
  assert(await page.locator('#spin.active').count());
  await page.evaluate(() => (window.pad.connected = false));
  await mode('pause');
  await page.click('#again');
  await mode('play');
  assert.equal(await page.locator('#spin.active').count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    'Emulated standard controller: dead zone, hold, atlas, district, run, cards, unplug and resume passed',
  );
} finally {
  await browser.close();
}
