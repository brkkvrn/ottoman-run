import { effectSamples, powerLevels } from '../src/effects.js';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

for (const cue of Object.keys(powerLevels)) {
  const samples = effectSamples(cue, 48000);
  for (const wave of samples) {
    const energy = wave.reduce((s, v) => s + v * v, 0) / wave.length;
    assert(
      wave.every((v) => Number.isFinite(v) && Math.abs(v) < 0.9),
      cue,
    );
    assert(energy > 0.0001 && energy < 0.2, cue);
  }
}
// Audition the runner's cues and a volley landing.
const rate = 44100;
const length = rate * 6;
const channels = [new Float32Array(length), new Float32Array(length)];
for (const [kind, offset] of [
  ['spin', 0],
  ['strike', 0.94],
  ['smash', 1.6],
  ['spin', 2.6],
  ['strike', 2.88],
  ['spin', 3.7],
  ['smash', 3.97],
  ['arrowFlight', 5.1],
  ['arrowLand', 5.44],
]) {
  const samples = effectSamples(kind, rate);
  samples.forEach((wave, i) => {
    assert(wave.every((v) => Number.isFinite(v) && Math.abs(v) < 0.9));
    const rms = Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length);
    assert(rms > 0.025 && rms < 0.42);
    if (!i) console.log(kind, rms.toFixed(3));
    wave.forEach((v, n) => (channels[i][n + Math.round(offset * rate)] += v));
  });
}
const wav = Buffer.alloc(44 + length * 4);
wav.write('RIFF');
wav.writeUInt32LE(wav.length - 8, 4);
wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(2, 22);
wav.writeUInt32LE(rate, 24);
wav.writeUInt32LE(rate * 4, 28);
wav.writeUInt16LE(4, 32);
wav.writeUInt16LE(16, 34);
wav.write('data', 36);
wav.writeUInt32LE(wav.length - 44, 40);
channels.forEach((wave, i) =>
  wave.forEach((v, n) => wav.writeInt16LE(Math.round(v * 19000), 44 + n * 4 + i * 2)),
);
mkdirSync('.checks', { recursive: true });
writeFileSync('.checks/sefer-sesleri.wav', wav);
