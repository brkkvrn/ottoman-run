import test from 'node:test';
import assert from 'node:assert/strict';
import { calendar, daybook, itinerary } from '../src/itinerary.js';
import { nextHazard, contactAt } from '../src/journey.js';
import { Runner, STEP } from '../src/runner.js';
import { expedition } from '../src/expedition.js';
import { pilot } from './pilot.mjs';

test('today keeps best mark per profile, speed and zone and ignores old runs', () => {
  const map = new Map(),
    store = { setItem: (k, v) => map.set(k, v), getItem: (k) => map.get(k) };
  const d = calendar();
  assert.equal(calendar(new Date(2027, 0, 5)), 20270105);
  const a = itinerary(0, false, d),
    b = itinerary(1, false, d),
    c = itinerary(0, true, d);
  const marks = daybook(true, store);
  marks.save(a, 7100);
  marks.save(a, 12);
  assert.equal(daybook(false, store).best(a), 0);
  assert.equal(marks.best(b), 0);
  assert.equal(marks.best(c), 0);
  assert.equal(daybook(true, store).best(a), 7100);
  const yesterday = itinerary(0, false, d - 1);
  marks.save(yesterday, 12000);
  assert.equal(marks.best(yesterday), 0);
  assert.equal(marks.best(a), 7100);
  assert.notEqual(a.seed, yesterday.seed);
  assert.equal(itinerary(0, false, d).seed, a.seed);
  const denied = daybook(false, {
    getItem() {
      throw Error();
    },
    setItem() {
      throw Error();
    },
  });
  denied.save(c, 210);
  assert.equal(denied.best(c), 0);
});
test('the guide follows the nearest real contact in the intended lane', () => {
  const cargo = { kind: 'cargo', lane: 0, at: 10 },
    drum = { kind: 'drum', lane: 0, at: 9.95 };
  const s = {
    time: 0,
    speed: 10,
    lane: 0,
    distance: 0,
    objects: [
      { kind: 'insignia', at: 1, lane: 0 },
      { kind: 'cart', lane: 1, at: 2 },
      { kind: 'raider', lane: 0, at: 3, launched: 0 },
      drum,
      cargo,
    ],
  };
  assert(contactAt(cargo, 0) < 9.95);
  assert.equal(nextHazard(s), cargo);
  s.time = 1;
  assert.equal(nextHazard(s), drum);
  s.lane = 1;
  assert.equal(nextHazard(s).kind, 'cart');
  s.distance = 4;
  assert.equal(nextHazard(s), null);
});
test('a fixed itinerary generates the same interactive route twice', () => {
  const s = new Runner(undefined, expedition);
  function run(zone, limited, seed) {
    const step = pilot();
    s.reset(seed, zone, limited);
    const result = [];
    while (!s.completed && !s.dead && s.time < 180) {
      const cards = s.powers.choices;
      if (cards)
        s.powers.choose(
          s,
          Math.max(
            0,
            cards.findIndex((item) => item.perk !== 'duration' && item.id !== 'armor'),
          ),
        );
      step(s);
      s.step(STEP);
      if (result.length * 80 < s.distance)
        result.push([s.metres, s.coins, s.score, s.turnsMade, s.row, s.defeated, s.lane]);
    }
    assert(s.completed, JSON.stringify({ zone, limited, seed, end: s.metres }));
    return result;
  }
  for (const zone of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    for (const limited of [false, true]) {
      const seed = itinerary(zone, limited, 20261221).seed;
      assert.deepEqual(run(zone, limited, seed), run(zone, limited, seed));
    }
  }
});
