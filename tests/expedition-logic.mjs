import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Runner, STEP } from '../src/runner.js';
import { expedition } from '../src/expedition.js';
import { districts } from '../src/journey.js';

test('combined route leaves room for all three stunts, a fork and a clear finish', () => {
  const sim = new Runner(undefined, expedition);
  for (let zone = 0; zone < districts.length; zone++) {
    for (const seed of [1, 2, 1234, 2257]) {
      sim.reset(seed, zone);
      // Keep collisions from cutting the route preview short.
      sim.grace = 300;
      const first = {};
      while (!sim.dead && sim.time < 150 && sim.distance < 1400) {
        sim.step(STEP);
        for (const stage of sim.moves.stages) first[stage.kind] ??= stage.at;
        if (sim.branches.length) first.fork ??= sim.branches[0].gate;
        assert.equal(sim.boss, undefined);
      }
      const label = JSON.stringify({ zone, seed, first });
      assert(sim.distance >= 1400, label);
      assert(first.fork < first.wall && first.wall < first.rope && first.rope < first.awning, label);
      assert(first.awning < 1000, label);
    }
  }
});
