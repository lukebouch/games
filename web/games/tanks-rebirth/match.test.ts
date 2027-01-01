import { test } from 'node:test';
import assert from 'node:assert/strict';
import { testMatch } from '../../kit/testing/match.ts';
import { tanksRebirth, TanksRebirthMatch } from './match.ts';
import * as G from './rules.ts';

test('campaign starts on mission 1, lets player move, shoot, and clear mission', () => {
  const t = testMatch(tanksRebirth, 1, { ...G.defaults(), mode: 0, robots: 0 }, { seed: 42 });
  const m = t.m as TanksRebirthMatch;
  t.run(0.2);
  assert.equal(t.view().phase, 'intro');
  assert.equal(t.music.playing()!.mode, 'tanks', 'no shared countdown');
  assert.equal(t.view().mission, 1);
  assert.ok(t.view().enemies.length >= 1);

  t.until(() => t.view().phase === 'play', 5);
  assert.equal(t.view().phase, 'play');
  assert.equal(t.music.playing()!.mode, 'tanks', 'no shared song over the recordings');

  const p0 = t.view().players[0];
  t.input(p0.id, { seq: 1, dx: 1, dy: 0, aim: 0, fire: true, mine: true });
  t.run(0.2);

  const v = t.view();
  assert.ok(v.shells.length >= 1, 'player should have fired a shell');
  assert.ok(v.mines.length >= 1, 'player should have placed a mine');
  assert.ok(v.players[0].x > p0.x, 'player should have moved right');

  // Destroying all enemies clears the mission and advances to mission 2
  for (const e of m.enemies) e.alive = false;
  t.tick();
  assert.equal(t.view().phase, 'clear');
  t.until(() => t.view().mission === 2, 5);
  assert.equal(t.view().mission, 2);
});

test('versus mode spawns at least 2 tanks and awards round win to survivor', () => {
  const t = testMatch(tanksRebirth, 1, { ...G.defaults(), mode: 1, rounds: 3, robots: 0 }, { seed: 7 });
  const m = t.m as TanksRebirthMatch;
  assert.ok(t.view().players.length >= 2, 'versus with 1 human adds a robot opponent');
  t.until(() => t.view().phase === 'play', 5);

  // Eliminate all but the first player
  for (let i = 1; i < m.seats.list.length; i++) m.seats.list[i].alive = false;
  t.tick();
  assert.equal(t.view().phase, 'clear');
  assert.equal(m.seats.list[0].wins, 1);
});

test('master mode upgrades enemy tiers and armored modifier grants 3 armor HP', () => {
  const t = testMatch(tanksRebirth, 1, { ...G.defaults(), mode: 0, master: 1, modifier: 1 }, { seed: 9 });
  const v = t.view();
  assert.equal(v.enemies[0].tier, 'bronze', 'Brown tank should upgrade to Bronze in Master Mode');
  assert.equal(v.enemies[0].armor, 3, 'Armored modifier should grant 3 armor points');
});
