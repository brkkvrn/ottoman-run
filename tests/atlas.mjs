import { launchGraphics } from './graphics.mjs';
import { pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
mkdirSync('.checks', { recursive: true });
const b = await launchGraphics();
try {
  const page = await b.newPage({ viewport: { width: 1366, height: 768 }, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  await page.addInitScript(() => {
    localStorage.setItem('ottoman:lang', 'tr');
    localStorage.setItem(
      'ottoman:atlas:test',
      JSON.stringify([
        { mask: 7, score: 13456, distance: 2000 },
        { mask: 1, distance: 789, score: 2900 },
      ]),
    );
    localStorage.setItem('ottoman:stars:test', '{"0":13456}');
  });
  const load = async (suffix) => {
    await page.goto(pathToFileURL('index.html').href + suffix);
    await page.waitForSelector('#loader', { state: 'detached', timeout: 100000 });
    assert.deepEqual(errors, []);
    assert.equal(await page.locator('#guideLabel').count(), 1);
  };
  const shot = (name) => page.screenshot({ path: '.checks/atlas-' + name + '.jpg', quality: 92 });
  await load('');
  await shot('menu');
  await page.click('#openAtlas');
  assert.equal(await page.locator('.atlas-grid button').count(), 10);
  assert.equal(await page.locator('#atlas li.found').count(), 3);
  assert.match(await page.innerText('.atlas-top span'), /4 \/ 30/);
  await shot('desktop');
  await page.keyboard.press('ArrowRight');
  assert.match(await page.innerText('#atlas h3'), /Haliç/);
  assert.equal(await page.locator('#atlas li.found').count(), 1);
  for (const [width, height] of [
    [430, 932],
    [375, 667],
    [320, 568],
    [844, 390],
    [768, 1024],
    [640, 360],
    [568, 320],
  ]) {
    await page.setViewportSize({ width, height });
    await page.locator('.atlas-grid button').nth(4).tap();
    assert(await page.locator('#atlas').evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
    await shot(String(width));
    const clipped = await page.locator('#atlas').evaluate((el) => el.scrollHeight - el.clientHeight);
    assert(clipped <= 1, 'atlas clipped by ' + clipped + ' px for ' + width + 'x' + height);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('#atlasChoose');
  await page.waitForTimeout(760);
  assert.match(await page.innerText('#placeName'), /Yerebatan/);
  await shot('portrait');
  await page.click('#optionsBtn');
  await page.check('#op-limited');
  await page.check('#op-leftHand');
  await page.selectOption('#op-swipe', 'short');
  await page.selectOption('#op-language', 'en');
  await shot('options');
  await page.click('#op-done');
  await page.keyboard.press('m');
  assert.equal(await page.innerText('#atlasHeading'), 'District Atlas');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#atlas', { state: 'hidden' });
  await page.click('#start');
  await page.waitForSelector('body[data-mode=play]');
  await page.keyboard.press('h');
  assert((await page.locator('#spin').boundingBox()).x < 100);
  assert((await page.locator('#slap').boundingBox()).x < 100);
  await shot('hand');
  await page.waitForSelector('body[data-mode=end]');
  await shot('fail');
  await page.keyboard.press('r');
  await page.waitForSelector('body[data-mode=play]');
  await page.keyboard.press('Escape');
  assert(await page.isHidden('#replay'));
  await page.click('#back');
  await page.keyboard.press('m');
  await page.locator('.atlas-grid button').nth(0).click();
  await page.tap('#atlasDaily');
  await page.waitForSelector('body[data-mode=play]');
  assert.match(await page.innerText('#region'), /✦/);
  await page.waitForSelector('body[data-mode=end]');
  assert.match(await page.innerText('#runSummary'), /Daily course/);
  const distance = await page.innerText('#distance');
  assert(
    await page.evaluate(() => JSON.parse(localStorage.getItem('ottoman:daybook:test')).marks[10] > 0),
  );
  for (const [width, height] of [
    [320, 568],
    [640, 320],
    [1366, 768],
  ]) {
    await page.setViewportSize({ width, height });
    await shot('retry-' + width);
    assert(await page.locator('#result .panel').evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
  }
  await page.tap('#replay');
  await page.waitForSelector('body[data-mode=play]');
  await page.waitForSelector('body[data-mode=end]');
  assert.equal(await page.innerText('#distance'), distance);
  await page.click('#back');
  await page.click('#openAtlas');
  assert.match(await page.innerText('#atlasDaily'), /Best/);
  await load('?test=0');
  assert.equal(
    await page.evaluate(() => JSON.parse(localStorage.getItem('ottoman:options')).swipe),
    'short',
  );
  await page.click('#openAtlas');
  assert.equal(await page.locator('#atlas li.found').count(), 0);
  await page.locator('.atlas-grid button').nth(1).click();
  assert(await page.isDisabled('#atlasChoose'));
  assert.equal(await page.locator('#atlasDaily').count(), 0);
  assert.match(await page.innerText('#atlasChoose'), /800/);
  await shot('locked');
  assert.deepEqual(errors, []);
  console.log(
    'District atlas, pointing, keyboard, layouts, records, locks and left-handed controls passed',
  );
} finally {
  await b.close();
}
