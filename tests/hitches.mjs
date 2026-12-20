// Plays three runs in real time on the GPU and fails if any frame during the
// opening or the run takes longer than 50 ms. First-use stalls (model
// building, shader compiles, texture uploads, overlay painting) belong in the
// loading screen. Run with `node tests/hitches.mjs`.
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});
let failed = false;
try {
  const p = await browser.newPage({ viewport: { width: 1040, height: 650 } });
  await p.addInitScript(() => {
    // The checks read Turkish text.
    localStorage.setItem('ottoman:lang', 'tr');
    // Every district open, so the runs can start anywhere.
    localStorage.setItem('ottoman:open', '6');
    localStorage.setItem('ottoman:place', '0');
    const raf = window.requestAnimationFrame.bind(window);
    window.stamps = [];
    window.modes = [];
    window.requestAnimationFrame = (fn) =>
      raf((t) => {
        window.stamps.push(t);
        window.modes.push(document.body.dataset.mode);
        fn(t);
      });
  });
  p.on('pageerror', (e) => console.log(e));
  const begin = Date.now();
  await p.goto(pathToFileURL('index.html').href);
  await p.waitForFunction(() => window.stamps.length > 30, null, { timeout: 120000 });
  console.log('Loaded in', Date.now() - begin, 'ms');
  await p.waitForTimeout(1500);
  const mode = () => p.locator('body').getAttribute('data-mode');
  const rows = [];
  for (let run = 0; run < 3; run++) {
    await p.evaluate(() => {
      window.stamps = [];
      window.modes = [];
    });
    await p.keyboard.press('Space');
    await p.waitForTimeout(3500);
    for (let i = 0; i < 30 && (await mode()) === 'play'; i++) {
      await p.keyboard.down('f');
      await p.waitForTimeout(150);
      await p.keyboard.up('f');
      await p.keyboard.press(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'][i % 4]);
      await p.waitForTimeout(150);
    }
    await p.waitForTimeout(1500);
    const { stamps, modes } = await p.evaluate(() => ({ stamps: window.stamps, modes: window.modes }));
    // Only frames that animate the opening, the run or the fall count.
    const gaps = stamps
      .slice(1)
      .map((t, i) => ({ at: (stamps[i] - stamps[0]) / 1000, ms: t - stamps[i], mode: modes[i + 1] }))
      .filter((g) => ['menu', 'intro', 'play', 'fall'].includes(g.mode));
    const slow = gaps.filter((g) => g.ms > 50);
    if (slow.length) failed = true;
    rows.push({
      run,
      frames: gaps.length,
      worst: Math.round(Math.max(...gaps.map((g) => g.ms))),
      'over 50 ms': slow.map((g) => g.at.toFixed(2) + 's ' + Math.round(g.ms) + 'ms ' + g.mode).join(', '),
    });
    if ((await mode()) === 'play') await p.keyboard.press('Escape');
    await p.locator('#back').click();
    await p.waitForTimeout(300);
    await p.keyboard.press('ArrowRight');
    await p.waitForTimeout(300);
  }
  console.table(rows);
} finally {
  await browser.close();
}
if (failed) {
  console.error('A frame took longer than 50 ms.');
  process.exit(1);
}
