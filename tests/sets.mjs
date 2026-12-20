import { launchGraphics } from './graphics.mjs';
import { pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
mkdirSync('.checks', { recursive: true });
const browser = await launchGraphics();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(-320));
  });
  await page.addInitScript(() => {
    localStorage.setItem('ottoman:lang', 'tr');
    window.oscs = 0;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      window.oscs++;
      return start.apply(this, args);
    };
  });
  const url = pathToFileURL('index.html').href;
  const click = (s) => page.locator(s).click({ timeout: 6000 });
  const cost = () => page.locator('.bd-purse b').innerText();
  const oscs = () => page.evaluate(() => window.oscs);
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('ottoman:bedesten')).test);
  const shot = async (name) => {
    await page.waitForTimeout(310);
    await page.screenshot({ path: '.checks/' + name + '.jpg', quality: 94 });
  };
  const open = async () => {
    await page.goto(url);
    await page.waitForSelector('#loader', { state: 'detached', timeout: 90000 });
    await click('#open-shop');
  };
  await open();
  const select = (k) => click('#bedesten [data-key="' + k + '"]');
  const dye = (i) => click('#bedesten [data-dye="' + i + '"]');
  const buy = () => click('#bedesten .bd-buy');
  await select('beads');
  const before = await oscs();
  for (let i = 0; i < 6; i++) await dye(i);
  await dye(1);
  await shot('tespih');
  assert.equal(await oscs(), before);
  await buy();
  assert.equal(await oscs(), before + 11);
  assert.equal(await cost(), '1.410');
  await click('.bd-match');
  await shot('safir-preview');
  assert.match(await page.innerText('.bd-detail'), /9 parçalık takım/);
  assert.match(await page.innerText('.bd-buy'), /660/);
  await buy();
  assert.equal(await oscs(), before + 22);
  assert.equal(await cost(), '750');
  assert.equal((await read()).owned.length, 9);
  assert.equal((await read()).equipped.shirt, 2);
  assert.equal((await read()).equipped.pants, 2);
  await select('sash');
  await shot('safir-set');
  await select('pants');
  for (let i = 0; i < 6; i++) await dye(i);
  await shot('oltu-pants');
  await select('shirt');
  for (let i = 0; i < 6; i++) await dye(i);
  await dye(3);
  await shot('honey-shirt');
  await select('sash');
  await click('[data-id="0"]');
  await buy();
  await dye(1);
  await buy();
  assert.equal(await oscs(), before + 22);
  await select('hat');
  await dye(4);
  await click('.bd-match');
  await shot('ametist-preview');
  await click('.bd-back');
  assert.equal((await read()).equipped.hat, 4);
  await page.setViewportSize({ width: 390, height: 844 });
  await open();
  await shot('safir-mobile');
  for (const key of ['shirt', 'pants']) {
    await select(key);
    assert.equal(await page.locator('[data-dye="1"]').getAttribute('aria-pressed'), 'true');
    await shot('safir-' + key + '-mobile');
  }
  await select('beads');
  assert.equal(await page.locator('[data-dye="1"]').getAttribute('aria-pressed'), 'true');
  await dye(2);
  await click('.bd-match');
  await shot('mercan-mobile');
  await buy();
  assert.equal(await cost(), '0');
  await dye(5);
  await click('.bd-match');
  assert(await page.locator('.bd-buy').isDisabled());
  await click('.bd-back');

  // A save from before shirts and trousers had categories of their own.
  await page.evaluate(() => {
    const equipped = { hat: 4, vest: 4, sash: 2, shoe: 4, beads: 2, whisker: 4, trail: 4 };
    const owned = Object.entries(equipped).map(([key, id]) => key + id);
    localStorage.setItem('ottoman:bedesten', JSON.stringify({ test: { equipped, owned } }));
    localStorage.removeItem('ottoman:career:test');
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await open();
  for (const key of ['pants', 'shirt']) {
    await select(key);
    assert.equal(await page.locator('.bd-list [data-id="0"]').getAttribute('aria-pressed'), 'true');
  }
  await dye(1);
  await click('.bd-match');
  assert.match(await page.innerText('.bd-buy'), /115/);
  await click('.bd-match');
  await buy();
  assert.equal(await cost(), '1.445');
  await select('pants');
  await dye(4);
  await buy();
  assert.equal(await cost(), '1.385');
  const mixed = await read();
  assert.equal(mixed.equipped.shirt, 2);
  assert.equal(mixed.equipped.pants, 5);
  assert.equal(mixed.equipped.vest, 4);
  assert.equal(mixed.owned.length, 9);
  await shot('mixed-outfit');
  for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowRight');
  await shot('mixed-back');
  await open();
  await select('pants');
  assert.equal(await page.locator('[data-dye="4"]').getAttribute('aria-pressed'), 'true');
  await select('shirt');
  assert.equal(await page.locator('[data-dye="1"]').getAttribute('aria-pressed'), 'true');
  await click('.bd-match');
  assert.match(await page.innerText('.bd-buy'), /60/);
  assert.deepEqual(errors, []);
  console.log(
    'Set matching, preview, single chime, mobile, legacy saves, mixed outfits passed',
  );
} finally {
  await browser.close();
}
