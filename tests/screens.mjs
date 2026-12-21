// Exercise the real embedded fonts, long district names and saved daily scores.
// Local sample data lives in the disposable test browser only.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { launchGraphics } from './graphics.mjs';
const browser = await launchGraphics();
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem('ottoman:lang', 'tr');
    const now = new Date(),
      day = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
    localStorage.setItem('ottoman:daybook:test', JSON.stringify({ day, marks: Array(20).fill(18960) }));
    localStorage.setItem(
      'ottoman:atlas:test',
      JSON.stringify(Array(10).fill({ distance: 2000, score: 18960, mask: 7 })),
    );
  });
  await page.goto(pathToFileURL('index.html').href);
  await page.waitForSelector('#loader', { state: 'detached', timeout: 90000 });
  await page.evaluate(() => document.fonts.ready);
  const warnings = [];
  const views = [
    [320, 568],
    [360, 640],
    [375, 667],
    [390, 844],
    [428, 926],
    [568, 320],
    [640, 360],
    [667, 375],
    [844, 390],
    [896, 414],
    [932, 430],
    [768, 1024],
    [1024, 768],
    [800, 600],
    [1280, 720],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
  ];
  for (const language of ['tr', 'en']) {
    if (language === 'en') await page.click('#lang');
    await page.keyboard.press('m');
    await page.waitForSelector('#atlas');
    for (const [width, height] of views) {
      await page.setViewportSize({ width, height });
      const problems = await page.evaluate(() => {
        const result = [];
        const root = document.querySelector('#atlas');
        for (const [index, tile] of Array.from(root.querySelectorAll('.atlas-grid button')).entries()) {
          tile.click();
          const delta = root.scrollHeight - root.clientHeight;
          const over = root.scrollWidth - root.clientWidth;
          const outside = Array.from(root.querySelectorAll('button, h3, .atlas-record, li')).some(
            (e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 2,
          );
          if (delta > 2 || over > 2 || outside) result.push([index, delta, over, outside]);
        }
        return result;
      });
      if (problems.length) {
        warnings.push({ language, width, height, first: problems[0], count: problems.length });
        await page.locator('.atlas-grid button').nth(problems[0][0]).click();
        await page.screenshot({ path: '.checks/check-' + language + '-' + width + '.jpg' });
      }
    }
    await page.keyboard.press('Escape');
    await page.waitForSelector('#atlas', { state: 'hidden' });
  }
  for (const w of warnings) console.log(JSON.stringify(w));
  assert.deepEqual(errors, []);
  assert.equal(warnings.length, 0, 'Layouts clipped');
  console.log(views.length * 2 * 10, 'atlas layouts passed');
} finally {
  await browser.close();
}
