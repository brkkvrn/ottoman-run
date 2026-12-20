import test from 'node:test';
import assert from 'node:assert/strict';
import { collisionSound } from '../src/collision-sound.js';
import { Runner, STEP } from '../src/runner.js';
import { expedition } from '../src/expedition.js';
import { districts } from '../src/journey.js';

test('impacts have a fast attack, audible body and a decaying tail for each material', () => {
  const ctx = {
    sampleRate: 48000,
    createBuffer: (_, n) => {
      const samples = new Float32Array(n);
      return { getChannelData: () => samples };
    },
  };
  for (const kind of ['crate', 'chain', 'column', 'raider']) {
    const samples = collisionSound(ctx, kind).getChannelData(0);
    const peak = (a) => a.reduce((n, v) => Math.max(n, Math.abs(v)), 0);
    assert(peak(samples.subarray(0, 480)) > 0.2);
    assert(peak(samples) < 1);
    assert(peak(samples.subarray(-480)) < 0.01);
  }
});
test('each district offers four reachable palms and stops spawning them at full charge', () => {
  for (let id = 0; id < districts.length; id++) {
    const s = new Runner(() => {}, expedition);
    s.reset(2, id);
    s.powers.hasSlap = true;
    s.grace = 1000;
    const seen = new Set();
    while (s.distance < 250 && !s.dead) {
      s.step(STEP);
      const palms = s.objects
        .filter((o) => o.kind === 'palm' && !o.taken && o.at >= s.distance)
        .sort((a, b) => a.at - b.at);
      for (const o of palms) seen.add(o.at);
      if (palms.length) s.moveTo(palms[0].lane);
    }
    assert.equal(s.powers.palms, 4);
    assert.equal(seen.size, 4);
  }
});
