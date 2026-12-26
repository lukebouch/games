import test from 'node:test';
import assert from 'node:assert/strict';
import { OVER, READY, defaults } from './rules.ts';
import { add } from './items.ts';
import { CAR } from './level.ts';
import { IDLE } from './physics.ts';
import { EYES } from './aim.ts';
import { jailbreak, type JailbreakMatch } from './match.ts';
import { testMatch } from '../../kit/testing/match.ts';

const lines = (m: JailbreakMatch) =>
  m
    .journal()!
    .trim()
    .split('\n')
    .map(l => JSON.parse(l) as { t: number; k: string } & Record<string, any>);

test('a match’s journal says what each line means, who played, where everyone was, what robots were about and how it ended', () => {
  const t = testMatch(jailbreak, 2, { ...defaults(), robots: 3 });
  const m = t.m as JailbreakMatch;
  assert.equal(m.journal(), null);
  t.run(READY + 20);
  t.leave(2);
  const early = lines(m);
  assert.equal(early.at(-1)!.k, 'stopped');
  t.run(40);
  t.join(2);
  // Someone gets to the car with the keys and the gas, and drives off.
  const me = m.seats.find(1)!;
  const car = { x: (CAR.x0 + CAR.x1) / 2, y: (CAR.y0 + CAR.y1) / 2 };
  const from = { x: car.x, y: CAR.y1 + 1.8 };
  m.police.list = [];
  add(me.inv, 'car_keys', 1);
  add(me.inv, 'gas', 1);
  Object.assign(me, from);
  const k = {
    look: Math.atan2(car.x - from.x, car.y - from.y),
    pitch: Math.atan2(EYES - 0.8, Math.abs(car.y - from.y)),
    slot: 0,
  };
  t.input(1, { seq: 1, ...IDLE, ...k, hit: true });
  t.tick();
  t.input(1, { seq: 2, ...IDLE, ...k });
  t.until(() => false, OVER + 2);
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
