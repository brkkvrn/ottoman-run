import assert from 'node:assert/strict';
import test from 'node:test';
import { Runner, STEP } from '../src/runner.js';
import { districts, unlockMetres, FINISH } from '../src/journey.js';
import { expedition } from '../src/expedition.js';
import { SLAP } from '../src/powers.js';

test('All districts finish once at 2000m, each unlock is later, with no boss leg', () => {
  assert.equal(FINISH, 2000);
  assert.equal(unlockMetres(districts.length - 2), FINISH);
  let count = 0;
  const sim = new Runner((type) => {
    if (type === 'finish') count++;
  }, expedition);
  for (let id = 0; id < districts.length; id++) {
    if (id < districts.length - 1) assert.equal(unlockMetres(id), 800 + 150 * id);
    sim.reset(7, id);
    sim.grace = 500;
    for (let i = 0; i < 35000 && !sim.completed; i++) sim.step(STEP);
    sim.step(STEP);
    assert.equal(sim.completed, true);
    assert.equal(sim.dead, false);
    assert.equal(sim.metres, FINISH);
    assert.equal(sim.boss, undefined);
    assert.equal(count, id + 1);
  }
});
test('slap requires purchase, four pickups, paused windup, no card on impact and no reactivation on pause', () => {
  const s = new Runner();
  s.objects = [
    { kind: 'raider', lane: -1, at: 12 },
    { kind: 'cart', lane: 1, at: 17 },
  ];
  s.input('slap');
  assert.equal(s.powers.effects.length, 0);
  s.powers.hasSlap = true;
  for (let i = 0; i < 4; i++) {
    s.input('slap');
    assert.equal(s.powers.charge, null);
    s.add('palm', 0, s.distance + 0.3, 1.25);
    s.step(STEP);
    assert.equal(s.powers.palms, i + 1);
  }
  s.powers.rage = 4;
  const at = s.distance,
    before = s.time;
  s.input('slap');
  s.step(3.5);
  assert.equal(s.distance, at);
  assert.equal(s.time, before);
  assert.equal(s.powers.palms, 0);
  assert.equal(s.powers.effects.length, 0);
  s.input('slap');
  s.step(SLAP.windup - 3.5);
  assert.equal(s.powers.effects.length, 1);
  assert.equal(s.powers.choices, null);
  assert.equal(s.powers.charge, null);
  assert.equal(s.defeated, 1);
  assert.equal(s.smashed, 1);
  s.powers.step({ ...s, time: 1 }, 1);
  assert(s.powers.choices);
  s.powers.step(s, 30);
  s.input('slap');
  assert.equal(s.powers.effects.length, 0);
  s.powers.rage = 0;
  s.input('slap');
  assert.equal(s.powers.charge, null);
});
