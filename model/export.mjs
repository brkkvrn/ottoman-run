import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
const js = await build({
  entryPoints: ['model/sculpt.js'],
  format: 'iife',
  bundle: true,
  write: false,
  globalName: 'Pala',
});
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
try {
  const page = await browser.newPage();
  page.on('console', (m) => console.log(m.text().slice(0, 150)));
  await page.addScriptTag({ content: js.outputFiles[0].text });
  const file = readFileSync('konseptler/hf_20261219_203727_1aed6c62-c8bc-4d8b-8dea-ef82436f5014.png');
  const { data, bones, triangles } = await page.evaluate(
    (url) => Pala.sculpt(url),
    'data:image/png;base64,' + file.toString('base64'),
  );
  writeFileSync('model/PalaRiza.glb', Buffer.from(data, 'base64'));
  console.log({ bones, triangles });
} finally {
  await browser.close();
}
