import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CALM,
  CAP,
  FALL,
  NEAR,
  RISE,
  dangerWeight,
  gameWeight,
  intensity,
  nearness,
  streakWeight,
} from '../../../engine/screen/tension.ts';
import { Tension } from './tension.ts';
import { SOLO } from '../fight/numbers.ts';
import type { Own, View } from '../fight/messages.ts';

const TOTAL = 720;
const clock = (left: number) => gameWeight(left, TOTAL);
test('the match weighs little until its last minutes, and the last is intense', () => {
  assert.equal(clock(TOTAL), 0);
  assert.ok(clock(130) < 0.13);
  assert.ok(intensity(clock(30), 0, 0) > 0.8);
  assert.equal(intensity(clock(5), 1, 1), 1);
  for (const total of [300, 480, 720]) {
    for (let t = 1; t <= total; t++) {
      const n = gameWeight(total - t, total) - gameWeight(total - t + 1, total);
      assert.ok(n >= 0 && n < 0.03, `${total} at ${t}`);
    }
  }
});
test('a streak and enemies each raise it, but not to the finale before its time', () => {
  assert.equal(intensity(0, 0, 0), CALM);
  assert.ok(streakWeight(9) > streakWeight(3));
  assert.ok(nearness([5, 8, 10]) > nearness([8]) && nearness([8]) > nearness([20]) && nearness([NEAR + 1]) === 0);
  assert.ok(dangerWeight(0.8, 0.8) > dangerWeight(0.8, 0));
  assert.equal(intensity(clock(200), 1, 1), CAP);
});
const own = { ack: 0, me: { x: 0, y: 0, z: 0 }, kit: { streak: 0, grenades: 0, sentries: 0 } } as unknown as Own;
const view = (team: number, ...far: number[]) =>
  ({
    phase: 'play',
    left: TOTAL - 10,
    players: [{ id: 1, team: team < 0 ? SOLO : 0 }, ...far.map((d, i) => ({ id: i + 2, team, p: [d, 0, 0, 0, 0] }))],
  }) as unknown as View;
test('each player has their own, by who is near them and for how long, and it never jumps', () => {
  const t = new Tension(TOTAL, 1);
  let now = 1;
  let most = 0;
  let level = 0;
  const run = (seconds: number, v: View, o = own) => {
    for (let i = 0; i < seconds * 30; i++) {
      const n = t.view(v, o, (now += 1 / 30));
      most = Math.max(most, Math.abs(n - level));
      level = n;
    }
    return level;
  };
  const alone = run(40, view(SOLO, 60));
  const met = run(15, view(SOLO, 8, 10));
  const stayed = run(40, view(SOLO, 8, 10));
  assert.ok(met > alone + 0.05 && stayed > met + 0.05, `${alone} ${met} ${stayed}`);
  assert.ok(Math.abs(run(60, view(SOLO, 4, 4, 4), { ack: 0 } as Own) - alone) < 0.02, 'nothing is felt while out');
  assert.ok(most < 1 / 30 / Math.min(RISE, FALL));
});
test('friends are no danger', () => {
  const level = (team: number) => {
    const t = new Tension(TOTAL, 1);
    let n = 0;
    for (let i = 1; i < 900; i++) n = t.view(view(team, 6), own, i / 30);
    return n;
  };
  assert.ok(level(1) > level(0) + 0.1);
});
