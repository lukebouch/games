import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TICK } from '../../../shared/protocol.ts';
import { isRobot } from '../../../kit/robots.ts';
import { guideOf } from '../../../engine/nav.ts';
import { lieAt } from '../../../engine/world.ts';
import { CROUCH, FIRE, GADGET, JUMP } from '../fight/messages.ts';
import * as G from '../fight/numbers.ts';
import type { Player } from '../fight/players.ts';
import { gunWith } from '../gear.ts';
import { jumper } from '../parts.ts';
import * as R from '../rules.ts';
import { setup } from '../testing.ts';
import { DAMP, TOWEL, lastsFor } from './rules.ts';

const DRYING = TOWEL * TICK;
/** A match with sides under way, everyone standing in the open, `me` with a friend beside them and foes well off. */
function sides(settings: Partial<R.Settings> = {}, people = 4) {
  const it = setup({ party: R.SIDES, fill: 0, ...settings }, people);
  const { m, go, me } = it;
  go(G.COUNTDOWN + 0.1);
  const put = (p: Player, dx: number, dz = 0) => {
    const b = jumper(p);
    delete b.aboard;
    delete b.air;
    const [x, z] = [m.ring.x + dx, m.ring.z + dz];
    Object.assign(b, { x, z, y: lieAt(m.world, x, z), vx: 0, vy: 0, vz: 0 });
  };
  const mates = m.players.filter(p => p !== me && p.team === me.team);
  const foes = m.players.filter(p => p.team !== me.team);
  put(me, 0);
  mates.forEach((p, i) => put(p, 1 + i * 6));
  foes.forEach((p, i) => put(p, 30 + i * 3));
  go(0.1);
  const hit = (by: Player, on: Player, gun: G.Gun = G.RIFLE) => {
    on.shield = 0;
    m.strike({ b: 1, by: by.id, team: by.team, gun, from: by.body }, on, [0, 0, 0], [0, 1, 0]);
  };
  /** Soaks them until they are down, or out. */
  const soak = (by: Player, on: Player) => {
    const was = jumper(on).floored;
    for (let i = 0; i < 200 && on.alive && !jumper(on).floored === !was; i++) hit(by, on);
  };
  const isDown = (p: Player) => p.alive && !p.fate && !!jumper(p).floored;
  return { ...it, put, hit, soak, isDown, friend: mates[0], foe: foes[0], foes, mates };
}

test('with a friend up, whoever is soaked through goes down rather than out, keeping what they have', () => {
  const { m, me, foe, soak, isDown } = sides();
  me.weapon.bag = [gunWith(G.MACHINE)];
  const lay = m.finds.dropped.length;
  soak(foe, me);
  assert.ok(isDown(me));
  assert.equal(foe.splats, 1);
  assert.equal(m.wetness(me), DAMP);
  assert.equal(me.weapon.bag.length, 1);
  assert.equal(m.finds.dropped.length, lay);
  assert.equal(m.left[me.team], 2, 'they are still in');
  const { felled, by, out, me: own } = m.viewFor(1);
  assert.ok(felled && by === foe.id && !out && own);
  assert.deepEqual(m.view().floored, [1, lastsFor(1) * TICK, 0]);
});

test('down, they crawl and can’t shoot or jump', () => {
  const { go, me, foe, soak, body } = sides();
  const { ammo } = me.weapon;
  soak(foe, me);
  const { x, z } = body;
  go(1, { b: FIRE | JUMP, fwd: 1 });
  assert.equal(me.weapon.ammo, ammo);
  assert.ok(body.crouch && body.ground);
  const went = Math.hypot(body.x - x, body.z - z);
  assert.ok(went > 0.4 && went < 2.5, `${went} m`);
});

test('a friend who holds the button beside them has them up again, half soaked', () => {
  const { m, go, me, foe, friend, soak, isDown } = sides();
  soak(foe, me);
  go(DRYING / 2, { b: GADGET }, friend.id);
  const left = jumper(me).floored;
  assert.ok(isDown(me));
  const [, , dry] = m.view().floored;
  assert.ok(Math.abs(dry - 50) < 5, `${dry}% dry`);
  go(DRYING / 2 + 0.1, { b: GADGET }, friend.id);
  assert.ok(me.alive && !isDown(me));
  assert.ok(left! > lastsFor(1) - 20, 'their time stands still for it');
  assert.ok(me.shield > 0);
  assert.ok(Math.abs(m.wetness(me) - DAMP) < 0.05);
  assert.deepEqual(m.view().floored, []);
});

test('it takes a friend, beside them, holding it', () => {
  const { go, me, foe, friend, soak, put, isDown } = sides();
  soak(foe, me);
  put(foe, -1);
  go(DRYING + 0.2, { b: GADGET }, foe.id);
  assert.ok(isDown(me), 'not the other side');
  go(DRYING + 0.2, {}, friend.id);
  assert.ok(isDown(me), 'not by standing there');
  put(friend, 4);
  go(DRYING + 0.2, { b: GADGET }, friend.id);
  assert.ok(isDown(me), 'not from over there');
});

test('left half dry they soon have it all to do again', () => {
  const { m, go, me, foe, friend, soak } = sides();
  soak(foe, me);
  go(DRYING / 2, { b: GADGET }, friend.id);
  go(DRYING / 4 + 0.1, {}, friend.id);
  assert.equal(m.view().floored[2], 0);
});

test('out of time they are out, sooner every time', () => {
  const { m, go, me, foe, friend, soak, isDown } = sides();
  assert.ok(lastsFor(1) > lastsFor(2) && lastsFor(2) > lastsFor(3));
  assert.equal(lastsFor(9), lastsFor(3));
  soak(foe, me);
  go(DRYING + 0.1, { b: GADGET }, friend.id);
  soak(foe, me);
  assert.equal(jumper(me).floored, lastsFor(2));
  go(lastsFor(2) * TICK - 0.2, {}, friend.id);
  assert.ok(isDown(me));
  go(0.3, {}, friend.id);
  assert.equal(me.fate, 'splat');
  assert.equal(foe.splats, 2, 'nothing more for that');
  assert.equal(m.view().players.find(p => p.id === 1)!.out, 2);
});

test('soaked again while down they are out, and what they had is there for anyone', () => {
  const { m, me, foes, soak, isDown } = sides();
  const [a, b] = foes;
  soak(a, me);
  assert.ok(isDown(me));
  me.weapon.bag = [gunWith(G.PISTOL), gunWith(G.MACHINE)];
  const lay = m.finds.dropped.length;
  soak(b, me);
  assert.equal(me.fate, 'splat');
  assert.deepEqual([a.splats, b.splats], [1, 0]);
  assert.equal(m.viewFor(1).by, b.id);
  assert.ok(m.finds.dropped.length > lay);
});

test('a whole side down is out, which ends it', () => {
  const { m, me, foe, friend, soak, isDown } = sides();
  soak(foe, me);
  assert.ok(isDown(me));
  soak(foe, friend);
  assert.equal(friend.fate, 'splat', 'there is nobody to come');
  m.tick();
  assert.equal(me.fate, 'splat');
  assert.ok(m.phase.is('over'));
  assert.deepEqual(m.won, [G.TEAM_NAMES[foe.team]]);
});

test('the ring still puts out whoever is down', () => {
  const { m, go, me, foe, soak, put } = sides();
  m.phase.left = G.ticks(40);
  soak(foe, me);
  put(me, 100);
  go(G.RING_OUT * TICK + 0.1);
  assert.equal(me.fate, 'ring');
  assert.deepEqual(m.view().floored, []);
});

test('there is none of it alone or in an infestation', () => {
  for (const settings of [{ party: R.SOLO }, { mode: R.INFEST }]) {
    const { m, me, soak } = sides(settings);
    const [other] = m.players.filter(p => p !== me && (!m.teams || p.team !== me.team));
    soak(other, me);
    assert.ok(!me.alive && !jumper(me).floored);
  }
});

test('whatever carries them lets go of them', () => {
  const { go, me, foe, soak, body } = sides();
  body.glide = { v: 5 } as never;
  soak(foe, me);
  go(0.2, { b: CROUCH });
  assert.ok(!body.glide && !body.drive && !body.mount);
});

test('drying a friend off throws no hook', () => {
  const { go, me, foe, friend, soak } = sides();
  const b = jumper(friend);
  b.hook = true;
  soak(foe, me);
  go(0.05, {}, friend.id);
  go(DRYING + 0.5, { b: GADGET }, friend.id);
  assert.ok(!jumper(me).floored);
  assert.ok(!b.line, 'nor once they are up, with the button still down');
});

test('robots dry each other off', () => {
  const { m, go, me, foes, mates, soak, isDown, put } = sides({ party: R.SIDES, fill: 1 }, 1);
  const [hurt, helper] = foes;
  assert.ok(isRobot(hurt.id) && isRobot(helper.id));
  // However long the robots take to learn the island.
  while (!guideOf(m.world, 50));
  // With nobody about to fight: down, and then out.
  for (const p of mates) for (let i = 0; i < 2; i++) soak(helper, p);
  assert.ok(mates.every(p => !p.alive));
  put(hurt, 30);
  put(helper, 38);
  put(me, -80);
  soak(me, hurt);
  assert.ok(isDown(hurt));
  for (let t = 0; t < 25 && isDown(hurt); t++) go(1);
  assert.ok(hurt.alive && !isDown(hurt));
});
