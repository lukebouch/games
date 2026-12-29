import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from './physics.ts';
import { makeGrid } from './levels.ts';

test('shells ricochet off wood walls and fly over holes', () => {
  const grid = makeGrid([
    { c: 5, r: 5, t: 'wood', h: 1 },
    { c: 3, r: 5, t: 'hole', h: 0 },
  ]);

  // Shell flies cleanly over the hole at (3, 5)
  const overHole: P.ShellBody = {
    id: 1, x: 2.5, y: 5.5, vx: 6, vy: 0, kind: 'player', bounces: 1, owner: 1, age: 0, alive: true,
  };
  for (let i = 0; i < 15; i++) P.stepShell(overHole, grid, 1 / 60);
  assert.ok(overHole.alive, 'shell should fly over hole');
  assert.ok(overHole.x > 3.5, 'shell should cross hole cell');

  // Continuing into wood block at (5, 5) bounces it back
  let bounced = false;
  for (let i = 0; i < 30; i++) {
    if (P.stepShell(overHole, grid, 1 / 60) === 'bounce') bounced = true;
  }
  assert.ok(bounced, 'shell should ricochet off wooden block');
  assert.ok(overHole.vx < 0, 'velocity X should invert after bounce');
  assert.equal(overHole.bounces, 0);
});

test('tanks cannot cross holes or wood blocks and warp on teleporters', () => {
  const grid = makeGrid([
    { c: 5, r: 5, t: 'hole', h: 0 },
    { c: 2, r: 2, t: 'tp', h: 0, tp: 1 },
    { c: 18, r: 12, t: 'tp', h: 0, tp: 1 },
  ]);
  const tank: P.TankBody = { x: 4.5, y: 5.5, vx: 0, vy: 0, body: 0, turret: 0, stun: 0, tpCd: 0 };
  for (let i = 0; i < 30; i++) P.moveTank(tank, 1, 0, P.PLAYER_SPEED, grid, 1 / 60);
  assert.ok(tank.x <= 5 - P.TANK_R + 0.02, 'tank should be blocked by hole');

  // Step onto teleporter (2, 2) -> warps to (18, 12)
  tank.x = 2.5;
  tank.y = 2.5;
  const dest = P.checkTeleporter(tank, grid);
  assert.deepEqual(dest, [18.5, 12.5]);
  assert.ok(tank.tpCd > 0, 'teleporter cooldown should engage');
  assert.equal(P.checkTeleporter(tank, grid), null, 'should not immediately warp back');
});

test('corksInBlast finds destructible cork blocks within mine radius', () => {
  const grid = makeGrid([
    { c: 10, r: 8, t: 'cork', h: 1 },
    { c: 11, r: 8, t: 'wood', h: 1 },
    { c: 18, r: 8, t: 'cork', h: 1 },
  ]);
  const hit = P.corksInBlast(10.2, 8.5, P.MINE_BLAST_R, grid);
  assert.equal(hit.length, 1);
  assert.equal(hit[0].c, 10);
});

test('homing shells steer toward target tank', () => {
  const sh: P.ShellBody = {
    id: 1, x: 5, y: 5, vx: 6, vy: 0, kind: 'standard', bounces: 1, homing: true, owner: 99, age: 0.5, alive: true,
  };
  const targets = [{ id: 1, x: 8, y: 8, alive: true }];
  for (let i = 0; i < 10; i++) P.steerHomingShell(sh, targets, 1 / 60);
  assert.ok(sh.vy > 0.2, 'homing shell should curve downward toward target');
});
