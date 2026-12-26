import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as I from './items.ts';
import * as L from './level.ts';
import * as P from './physics.ts';
import { jailbreak, type JailbreakMatch } from './match.ts';
import { testMatch } from '../../kit/testing/match.ts';

const lines = (m: JailbreakMatch) =>
  m
    .journal()!
    .trim()
    .split('\n')
    .map(l => JSON.parse(l) as { t: number; k: string } & Record<string, any>);

test('a match’s journal says what each line means, who played, where everyone was, what robots were about and how it ended', () => {
  const t = testMatch(jailbreak, 2, { ...G.defaults(), robots: 3 });
  const m = t.m as JailbreakMatch;
  assert.equal(m.journal(), null);
  t.run(G.READY + 20);
  t.leave(2);
  const early = lines(m);
  assert.equal(early.at(-1)!.k, 'stopped');
  t.run(40);
  t.join(2);
  // Someone gets to the car with the keys and the gas, and drives off.
  const me = m.seats.find(1)!;
  const car = { x: (L.CAR.x0 + L.CAR.x1) / 2, y: (L.CAR.y0 + L.CAR.y1) / 2 };
  const from = { x: car.x, y: L.CAR.y1 + 1.8 };
  m.cops = [];
  I.add(me.inv, 'car_keys', 1);
  I.add(me.inv, 'gas', 1);
  Object.assign(me, from);
  const k = {
    look: Math.atan2(car.x - from.x, car.y - from.y),
    pitch: Math.atan2(1.62 - 0.8, Math.abs(car.y - from.y)),
    slot: 0,
  };
  t.input(1, { seq: 1, ...P.IDLE, ...k, hit: true });
  t.tick();
  t.input(1, { seq: 2, ...P.IDLE, ...k });
  t.until(() => false, G.OVER + 2);
  assert.equal(m.result, 'p1 escaped!');
  const all = lines(m);
  const first = all[0];
  const kinds = new Set(all.map(l => l.k));
  assert.equal(first.k, 'match');
  assert.equal(first.players.length, 5);
  for (const k of kinds) assert.ok(k in first.legend, k);
  for (const k of ['at', 'has', 'mind', 'harvest', 'leave', 'join', 'won', 'end']) assert.ok(kinds.has(k), k);
  assert.equal(all.at(-1)!.k, 'end');
  assert.equal(all.at(-1)!.result, m.result);
  assert.equal(all.at(-1)!.escaped, 1);
  // The robots' harvests are counted in their totals.
  const harvests = all.filter(l => l.k === 'harvest').length;
  assert.equal(
    all.at(-1)!.players.reduce((n: number, p: { harvests: number }) => n + p.harvests, 0),
    harvests,
  );
  assert.ok(all.every((l, i) => i === 0 || l.t >= all[i - 1].t));
});
