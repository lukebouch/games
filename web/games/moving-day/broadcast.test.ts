import { test } from 'node:test';
import assert from 'node:assert/strict';
import { testMatch } from '../../kit/testing/match.ts';
import { movingDay } from './match.ts';
import { coverage } from './broadcast.ts';
import { COST, type View } from './rules.ts';

test('TV keeps the last repair on screen through the countdown and finishes with the invoice', () => {
  const report = coverage(() => 'Mack');
  const v: View = testMatch(movingDay, 1, { house: 0, robots: 0, notes: 0 }).view();
  assert.equal(report(v).rows[0].name, 'Mack');
  v.phase = 'play';
  v.world.items[0].aboard = true;
  v.total = v.worth * .5;
  v.damage = COST.rail;
  v.events = [
    { e: 'break', panel: 1, x: 2, y: 3, id: 1, item: 0 },
    { e: 'price', x: 2, y: 3, amount: -COST.rail, label: 'rail' },
  ];
  const live = report(v);
  assert.match(live.title, /★★☆☆☆/);
  assert.equal(live.rows[0].name, '1/' + v.world.items.length + ' packed');
  assert.equal(live.rows[1].name, 'House −$80');
  v.events = [];
  v.driver = 1;
  v.countdown = 2.2;
  const cab = report(v).rows[2];
  assert.equal(cab.name, 'Mack drives in 3s');
  assert.equal(cab.stat, 'Mack took out the banister −$80');
  v.phase = 'over';
  v.invoice = { lines: [], total: 900, worth: 1000, stars: 5, review: 'Perfect.', record: true, crew: [], awards: [], leftBehind: [] };
  const final = report(v);
  assert.equal(final.title, '$900 · ★★★★★');
  assert.equal(final.rows[2].stat, '“Perfect.”');
});
