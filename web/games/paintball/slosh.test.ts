// The bucket of paint that everyone can throw over whoever is close.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fanned } from '../../engine/ball.ts';
import { Kit } from '../../engine/kit.ts';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import { Predictor } from './predict.ts';
import { field, setup } from './testing/match.ts';

const E = -Math.PI / 2;
const SLOSH = { b: K.SLOSH, yaw: E };
const FFA = { mode: 1 };
/** Long enough for a slosh begun now to have landed or come to nothing. */
const LANDED = G.SLOSH.wind + G.SLOSH_BALL.life + 4;

test('a slosh splats everyone close ahead, and nobody further off or behind', () => {
  const { m, go, put } = setup(5, FFA);
  const p = put(1, 0, 10);
  put(2, 2.5, 9);
  put(3, 2.5, 11);
  put(4, 6.5, 10);
  put(5, -1.5, 10);
  go({ 1: SLOSH });
  go({}, G.SLOSH.wind - 2);
  assert.ok(m.find(2)!.alive, 'not before it has left the bucket');
  go({}, LANDED);
  assert.deepEqual(
    [1, 2, 3, 4, 5].map(id => m.find(id)!.alive),
    [true, false, false, true, true],
  );
  assert.equal(p.splats, 2);
  assert.equal(p.weapon.ammo, G.HOPPER, 'it costs no paintballs');
});

test('there is no gap to stand in, at any distance it reaches', () => {
  for (let seq = 1; seq < 60; seq++) {
    for (const far of [0.7, 1.5, 2.5, 3.2]) {
      const w = field();
      const b = { ...P.newBody(0, 0, 10), ground: true };
      const m = { ...P.newWeapon(), slosh: G.SLOSH.refill - G.SLOSH.wind };
      const balls = fanned(P.fire(b, m, { ...K.IDLE, yaw: E }, 1, seq), seq);
      const target = P.targetOf(2, { x: far, y: 0, z: 10, crouch: false });
      const hits = balls.some(ball => {
        for (let t = 0; t < G.SLOSH_BALL.life; t++) {
          const met = P.stepBall(w, ball, [target]);
          if (met) return met !== 'gone' && met.on === 2;
        }
        return false;
      });
      assert.ok(hits, `${far} m, control ${seq}`);
    }
  }
});

test('walls, shields and teammates are safe from it', () => {
  const wall = field((k: Kit) => k.box(0.3, 3, 4, '#fff', 1.2, 0, 10));
  const behind = setup(2, FFA, wall);
  behind.put(1, 0, 10);
  behind.put(2, 2.4, 10);
  behind.go({ 1: SLOSH }, LANDED);
  assert.ok(behind.m.find(2)!.alive, 'behind a wall');

  const shielded = setup(2, FFA);
  shielded.put(1, 0, 10);
  shielded.put(2, 2, 10).shield = 600;
  shielded.go({ 1: SLOSH }, LANDED);
  assert.ok(shielded.m.find(2)!.alive, 'shielded');

  const teams = setup(4, { mode: 0 });
  const [a, b] = teams.m.players.filter(p => p.team === 0);
  teams.put(a.id, 0, 10);
  teams.put(b.id, 2, 10);
  teams.go({ [a.id]: SLOSH }, LANDED);
  assert.ok(b.alive, 'on the same team');
});

test('nothing is fired while the bucket is swung, and it takes a while to fill', () => {
  const { m, go, put } = setup(2, FFA);
  const p = put(1, 0, 10);
  put(2, 0, -20);
  go({ 1: { b: K.SLOSH | K.FIRE, yaw: E } }, G.SLOSH.busy);
  assert.equal(p.weapon.ammo, G.HOPPER);
  assert.ok(m.view().players.find(q => q.id === 1)!.f & K.SLOSHING);
  go({ 1: { b: K.FIRE, yaw: E } }, 2);
  assert.equal(p.weapon.ammo, G.HOPPER - 1, 'the gun is back');
  assert.ok(!(m.view().players.find(q => q.id === 1)!.f & K.SLOSHING));
  const sloshes = () => m.view().events.filter(e => e.e === 'shot' && e.gun === G.BUCKET).length;
  sloshes();
  go({ 1: SLOSH }, G.SLOSH.refill - G.SLOSH.busy - 4);
  assert.equal(sloshes(), 0);
  go({ 1: SLOSH }, G.SLOSH.wind + 6);
  assert.equal(sloshes(), 1);
});

test('it works on an empty hopper, and stops a reload that then starts over', () => {
  const { go, put } = setup(2, FFA);
  const p = put(1, 0, 10);
  const foe = put(2, 2, 10);
  p.weapon.ammo = 0;
  go({}, 30);
  assert.ok(p.weapon.reload > 0);
  go({ 1: SLOSH });
  assert.equal(p.weapon.reload, 0);
  go({}, LANDED);
  assert.ok(!foe.alive);
  go({}, G.SLOSH.busy);
  assert.ok(p.weapon.reload > G.RELOAD_TICKS - G.SLOSH.busy);
});

test('it can be thrown with the gun put down, and another gun doesn’t fill it', () => {
  const m = { ...P.newWeapon(), down: [0, 0, 0] as [number, number, number] };
  const b = { ...P.newBody(0, 0, 0), ground: true };
  let balls = 0;
  for (let i = 0; i < 30; i++) balls += +P.trigger(m, { ...K.IDLE, b: K.SLOSH | K.FIRE }, b);
  assert.equal(balls, 1);

  const { go, put } = setup(2, FFA);
  const p = put(1, 0, 10);
  put(2, 0, -20);
  p.shield = 600;
  go({ 1: SLOSH }, 3);
  go({ 1: { b: K.holding(G.PISTOL) } });
  assert.equal(p.weapon.gun, G.PISTOL);
  assert.ok(p.weapon.slosh > 0);
});

test('a sentry takes a hit from every ball that meets it', () => {
  const { m, go, put } = setup(2, FFA);
  put(1, 0, 10);
  put(2, 0, -20);
  m.barrage.sentries.put(900, 2, { x: 2, y: 0, z: 10 }, Math.PI);
  const [s] = m.sentries;
  go({ 1: SLOSH }, LANDED);
  assert.ok(s.hp < G.SENTRY_HP - 2 && s.hp > 0, String(s.hp));
});

test('your own browser throws the same slosh as the match', () => {
  const { m, go, put } = setup(2, FFA);
  const p = put(1, 0, 10);
  put(2, 0, -20);
  const ahead = new Predictor();
  ahead.snap(m.world, { ack: 0, me: { ...p.body, ...p.weapon }, life: 1 }, true);
  let mine: P.Ball | null = null;
  for (let i = 0; i < LANDED; i++) mine ??= ahead.tick(m.world, K.tidy({ ...K.IDLE, ...SLOSH }), true, 1);
  m.view();
  go({ 1: SLOSH }, LANDED);
  const shot = m.view().events.find(e => e.e === 'shot');
  assert.ok(mine && shot?.e === 'shot');
  assert.equal(shot.gun, G.BUCKET);
  const [x, y, z] = shot.v;
  assert.ok(Math.hypot(mine.vx - x, mine.vy - y, mine.vz - z) < 0.01);
  assert.equal(fanned(mine, 1).length, G.SLOSH_FAN.n);
});
