import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { strand, clasp } from '../src/strand.js';

test('wrist grip holds on both sides, tassel swings, settles and stays above the ground', () => {
  const root = new T.Group(),
    hand = new T.Group();
  root.add(hand);
  hand.position.set(0.94, 1.32, 0);
  const chain = strand(root, hand);
  let excursion = 0,
    rest,
    p;
  for (let i = 0; i < 420; i++) {
    const t = i / 60;
    root.rotation.y = 2 * Math.PI * Math.min(2, t * 2);
    hand.rotation.x = 0.42 * Math.sin(15 * t) * Math.max(0, 1 - t);
    if (i === 240) hand.position.y = 0.61;
    p = chain.solve(t);
    const grip = new T.Vector3(-0.042, -0.216, 0.071).applyMatrix4(hand.matrixWorld).sub(chain.center);
    assert(grip.distanceTo(p[0]) < 1e-5);
    assert(p[6].x * p[0].x <= 1e-8);
    assert(p.every((v) => Number.isFinite(v.length()) && v.length() < 1));
    assert(p.slice(7).every((v) => v.y + chain.center.y > 0));
    if (i < 60) excursion = Math.max(excursion, Math.hypot(p[clasp].x, p[clasp].z));
    if (i === 220) rest = p[34].y;
  }
  assert(excursion > 0.19);
  assert(rest < -0.52);
});
