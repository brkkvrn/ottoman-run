import { chromium } from 'playwright-core';

export async function launchGraphics(extra = []) {
  const software = process.env.OTTOMAN_RENDERER === 'software';
  const args = software
    ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
    : ['--enable-gpu', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])];
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
    args: [...args, ...extra],
  });
  try {
    const probe = await browser.newPage();
    const renderer = await probe.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' });
      const info = gl?.getExtension('WEBGL_debug_renderer_info');
      return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : null;
    });
    await probe.close();
    if (!renderer || (!software && /swiftshader|llvmpipe|softpipe|basic render|\bwarp\b/i.test(renderer)))
      throw Error('Hardware WebGL2 unavailable (' + renderer + '). Check Chrome GPU acceleration.');
    console.log('WebGL2', renderer);
    return browser;
  } catch (error) {
    await browser.close();
    throw error;
  }
}
