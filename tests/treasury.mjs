import { test } from 'node:test';
import assert from 'node:assert/strict';
import { treasury } from '../src/treasury.js';

test('offline purse never sells or grants paid currency', async () => {
  let balance = 90;
  const purse = treasury({ balance: () => balance, spend: (n) => ((balance -= n), true) });
  assert.equal(purse.topUp('coins'), false);
  for (const amount of [-1, NaN, 1.5, 0, 91]) assert.equal(await purse.redeem(['hat2'], amount), false);
  assert.equal(await purse.redeem(['beads1'], 90), true);
  assert.equal(purse.balance(), 0);
  assert.equal(purse.snapshot().paid, 0);
});

test('remote purse uses confirmed balance, only one checkout, checks ownership after redeem', async () => {
  const state = { earned: 100, paid: 0, owned: [], revision: 23, packs: [{ id: 'coins', coins: 300 }] };
  let checkouts = 0;
  const remote = {
    snapshot: () => state,
    checkout: async (id) => {
      assert.equal(id, 'coins');
      checkouts++;
      state.paid = 300;
      state.revision++;
      return true;
    },
    redeem: async (items, rev) => {
      assert.equal(rev, 24);
      if (!items.includes('hat2')) return true;
      state.paid -= 80;
      state.earned = 0;
      state.owned.push('hat2');
      return true;
    },
  };
  const purse = treasury({ balance: () => 9999999 }, remote);
  assert.equal(purse.balance(), 100);
  assert.equal(await purse.topUp('bogus'), false);
  const order = purse.topUp('coins');
  assert.equal(await purse.topUp('coins'), false);
  assert.equal(await order, true);
  assert.equal(checkouts, 1);
  assert.equal(purse.balance(), 400);
  assert.equal(await purse.redeem(['unknown'], 20), false);
  assert.equal(await purse.redeem(['hat2'], 180), true);
  assert.equal(purse.balance(), 220);
  remote.checkout = async () => {
    throw Error('cancel');
  };
  assert.equal(await purse.topUp('coins'), false);
  assert.equal(purse.balance(), 220);
  assert.equal(purse.pending, false);
});
