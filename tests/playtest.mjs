import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { launchGraphics } from './graphics.mjs';
import { districts } from '../src/journey.js';

const url = pathToFileURL('index.html').href;
const browser = await launchGraphics();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.addInitScript(() => {
    localStorage.setItem('ottoman:lang', 'tr');
    localStorage.setItem('ottoman:open', '2');
    localStorage.setItem('ottoman:place', '0');
    Date.now = () => 2;
    // Keep input timing independent of software rendering.
    let frame, t;
    window.requestAnimationFrame = (cb) => (frame = cb);
    window.advance = (ms) => {
      t ??= performance.now();
      frame((t += ms));
    };
  });
  const advance = (ms = 20) => page.evaluate((dt) => window.advance(dt), ms);
  const open = async (suffix) => {
    await page.goto(url + suffix);
    await page.waitForSelector('#loader', { state: 'detached', timeout: 120000 });
    await advance();
  };
  const run = async () => {
    await page.keyboard.press('Enter');
    await advance(3400);
    await advance();
    assert.equal(await page.locator('body').getAttribute('data-mode'), 'play');
  };
  const spin = () => page.locator('#spin').getAttribute('class');
  const tap = () => page.touchscreen.tap(193, 534);
  await open('');
  const names = new Set();
  for (const district of districts) {
    const name = await page.locator('#placeName').textContent();
    assert.equal(name, district.name);
    assert(await page.locator('#start').isEnabled());
    names.add(name);
    await page.keyboard.press('ArrowRight');
  }
  assert.equal(names.size, districts.length);
  await page.keyboard.press('ArrowLeft');
  await page.mouse.move(194, 380);
  await page.mouse.down();
  await page.mouse.move(252, 380);
  assert(await page.locator('#stage.grabbing').count());
  await page.mouse.up();
  await run();
  assert.equal(await page.evaluate(() => localStorage.getItem('ottoman:place')), '0');
  assert.equal(await page.evaluate(() => localStorage.getItem('ottoman:open')), '2');

  const cdp = await page.context().newCDPSession(page);
  await tap();
  for (const [type, touchPoints] of [
    ['touchStart', [{ x: 193, y: 534 }]],
    ['touchMove', [{ x: 93, y: 534 }]],
    ['touchEnd', []],
  ])
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await tap();
  await advance();
  assert(!(await spin()), 'A swipe must break a pair of taps');
  await page.waitForTimeout(380);
  await tap();
  await tap();
  await advance();
  assert.equal(await spin(), 'charging');
  for (let i = 0; i < 10; i++) await advance(100);
  await page.mouse.click(180, 495, { button: 'right' });
  await advance();
  assert(!(await spin()));
  await page.mouse.down();
  for (let i = 0; i < 8; i++) await advance(100);
  assert.equal(await spin(), 'active');
  await page.keyboard.down('f');
  await page.mouse.up();
  await advance();
  assert.equal(await spin(), 'active');
  await page.keyboard.up('f');
  await advance();
  assert.equal(await spin(), 'charging');
  assert.equal(await page.locator('body').getAttribute('data-mode'), 'play');
  await page.keyboard.press('g');
  assert.equal(await page.locator('#cards button').count(), 3);
  assert.match(await page.locator('#rage span').textContent(), /5\/5/);
  // This test immediately taps the bar again. Pick a non-cinematic card.
  const instant = await page.locator('#cards button').evaluateAll((buttons) =>
    buttons.findIndex(b => !['arrows', 'cannon'].includes(b.dataset.id)));
  assert(instant >= 0);
  await page.keyboard.press('Digit' + (instant + 1));
  await advance();
  assert(await page.locator('#draft').isHidden());
  const bar = await page.locator('#rage').boundingBox();
  await page.touchscreen.tap(bar.x + 24, bar.y + 20);
  assert(await page.locator('#draft').isVisible());
  assert.match(await page.locator('#rank').textContent(), /2$/);
  await page.keyboard.press('b');
  assert(await page.locator('#bossBanner').isHidden());
  await page.keyboard.press('Digit1');
  await advance();
  assert.equal(await page.locator('#callBoss, #bossBanner').count(), 0);
  await page.keyboard.press('b');
  assert.equal(await page.locator('body').getAttribute('data-mode'), 'play');
  console.log('Test mode, district selection, drag, touch, mouse, F and rage passed');

  await open('?test=0');
  await page.keyboard.press('ArrowRight');
  assert(await page.locator('#start').isEnabled());
  await page.keyboard.press('ArrowRight');
  assert(await page.locator('#start').isDisabled());
  await page.keyboard.press('ArrowLeft');
  await run();
  assert.equal(await page.evaluate(() => localStorage.getItem('ottoman:place')), '1');
  await page.keyboard.press('g');
  await advance();
  assert(await page.locator('#rage').isDisabled());
  await page.keyboard.press('h');
  await page.keyboard.press('t');
  await advance();
  assert(await page.locator('#fillPalms').isHidden());
  assert(await page.locator('#slap').isHidden());
  assert.equal(await page.locator('body.charging-palm').count(), 0);
  await page.keyboard.press('b');
  await advance();
  assert(await page.locator('#callBoss').isHidden());
  assert(await page.locator('#bossBanner').isHidden());
  assert(await page.locator('#draft').isHidden());
  assert.deepEqual(errors, []);
  console.log('Normal progression and disabled shortcuts passed');
} finally {
  await browser.close();
}
