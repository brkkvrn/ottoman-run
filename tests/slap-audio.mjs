import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { launchGraphics } from './graphics.mjs';
import { SLAP } from '../src/powers.js';

const bundle = await build({
  entryPoints: ['src/audio.js'],
  bundle: true,
  globalName: 'Speech',
  loader: { '.mp3': 'binary' },
  write: false,
});
const browser = await launchGraphics();
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const result = await page.evaluate(async (windup) => {
    const audio = new Speech.AudioFX();
    const rate = 48000;
    const ctx = audio.ctx = new OfflineAudioContext(2, 5 * rate, rate);
    // Isolate speech on the left and effects on the right to measure the handoff.
    const split = ctx.createChannelMerger(2);
    split.connect(ctx.destination);
    audio.channels = { voice: ctx.createGain(), effects: ctx.createGain() };
    audio.channels.voice.connect(split, 0, 0);
    audio.channels.effects.connect(split, 0, 1);
    audio.decodeCalls();
    await Promise.all([...audio.calls.values(), audio.slapHit]);
    const starts = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      starts.push(this.buffer === audio.slapBuffer ? 'hit' : this.lineName);
      return start.apply(this, args);
    };
    audio.levels.voice = 0;
    await audio.shout('slapCharge');
    audio.levels.effects = 0;
    audio.play('slapImpact');
    audio.levels.voice = audio.levels.effects = 100;
    await audio.shout('spin');
    audio.nextSpeech = 2;
    audio.voiceRate = 0.87;
    await audio.shout('slapCharge');
    await audio.shout('slapCharge');
    await audio.shout('kill');
    const active = [...audio.voices.keys()];
    const strike = ctx.suspend(windup);
    const rendering = ctx.startRendering();
    await strike;
    const release = ctx.currentTime;
    audio.play('slapImpact');
    await ctx.resume();
    const buffer = await rendering;
    const voice = buffer.getChannelData(0);
    const hit = buffer.getChannelData(1);
    return {
      starts, active, release,
      end: voice.findLastIndex((v) => Math.abs(v) > 0.02) / rate,
      impact: hit.findIndex((v) => Math.abs(v) > 0.02) / rate,
    };
  }, SLAP.windup);
  assert.deepEqual(result.starts, ['spin', 'slapCharge', 'hit']);
  assert.deepEqual(result.active, ['slapCharge']);
  assert(result.end > 3.5 && result.end < result.release);
  assert(result.impact >= result.release && result.impact < result.release + 0.01);
  console.log(result);
} finally {
  await browser.close();
}
