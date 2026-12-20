import { launchGraphics } from './graphics.mjs';
import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { deck } from '../src/powers.js';

const bundle = await build({
  entryPoints: ['src/audio.js'],
  globalName: 'Speech',
  bundle: true,
  write: false,
  loader: { '.mp3': 'binary' },
});
const browser = await launchGraphics();
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const result = await page.evaluate(async (cards) => {
    const audio = new Speech.AudioFX();
    audio.ctx = new OfflineAudioContext(1, 44100, 44100);
    audio.out = audio.ctx.destination;
    audio.decodeCalls();
    const clips = new Map();
    for (const [key, value] of audio.calls) {
      const clip = await value;
      if (!clip?.duration) throw Error('Decode failed ' + key);
      clips.set(clip, key);
    }
    const played = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      played.push(clips.get(this.buffer));
      return start.apply(this, args);
    };
    for (const q of Speech.QUIPS) {
      audio.nextSpeech=0; // The offline context has a fixed clock.
      await audio.shout(q);
      if (q !== Speech.QUIPS.at(-1)) audio.voices.get(q).onended();
    }
    const remark = audio.voices.get(Speech.QUIPS.at(-1));
    await audio.shout('slideCry');
    await audio.shout('spin');
    await audio.shout('kill');
    const uninterrupted = audio.voices.size===1 && audio.voices.get('quipE')===remark;
    audio.leaveScene();
    if (audio.voices.size !== 1 || !audio.speaking('quipE'))
      throw Error('Active line cut on transition');
    remark.onended();
    await audio.shout('spin');
    if(audio.voices.size) throw Error('No rest after line');
    audio.nextSpeech=0;
    await audio.shout('slideCry');
    const slide=audio.voices.get('slideCry');
    if(slide.offset!==.14 || slide.begins!==0 || Math.abs(slide.ends-1.94)>.001) throw Error('Haydee offset');
    audio.stopShouts();
    await audio.shout('kill');
    audio.stopShouts();
    await audio.shout('kill');
    const order = played.slice();
    audio.stopShouts();
    for (const id of cards) {
      const name = 'card_' + id;
      audio.nextSpeech = 0;
      await audio.shout('spin');
      const attack = audio.voices.get('spin');
      await audio.shout(name);
      if (audio.voices.size !== 1 || !audio.speaking('spin')) throw Error('Card interrupted spin');
      attack.onended();
      await Promise.resolve();
      if (!audio.speaking(name) || played.at(-1) !== name) throw Error('Missing ' + name);
      await audio.shout('card_armor');
      audio.leaveScene();
      audio.voices.get(name).onended();
      await Promise.resolve();
      if (!audio.quiet()) throw Error('Card carried into next scene');
    }
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const music = { volume: 1, paused: false };
    audio.track = music;
    audio.mode = 'play';
    audio.prepareLines();
    const opening = audio.opening(() => audio.mixSpeech());
    await Promise.all([opening, audio.shout('spin'), audio.shout('kill'), audio.shout('record')]);
    if(audio.voices.size) throw Error('Opening queued reactions');
    const gaps = [audio.lines[1].begins - audio.lines[0].ends];
    await wait(180);
    const levels = [music.volume];
    audio.lines.at(-1).onended();
    audio.nextSpeech=0;
    await audio.shout('record');
    await wait(180);
    levels.push(music.volume);
    audio.voices.get('record').onended();
    await wait(540);
    levels.push(music.volume);
    audio.nextSpeech=0;
    audio.mode = 'menu';
    audio.lobby = { volume: 0.75, paused: false };
    await audio.shout('menu');
    await wait(180);
    levels.push(audio.lobby.volume);
    audio.stopShouts();
    await wait(540);
    levels.push(audio.lobby.volume);
    return { played: order, uninterrupted, gaps, levels };
  }, deck);
  assert.deepEqual(result.played, [
    'quipA',
    'quipB',
    'quipC',
    'quipD',
    'quipE',
    'slideCry',
    'kill',
    'killAlt',
  ]);
  assert(result.uninterrupted);
  assert(result.gaps.every((gap) => Math.abs(gap) < 1e-6));
  assert.deepEqual(result.levels, [0.23, 0.45, 1, 0.75 * 0.45, 0.75]);
  console.log(result);
} finally {
  await browser.close();
}
