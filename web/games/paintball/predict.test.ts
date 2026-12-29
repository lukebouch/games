import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import { touches } from './flags.ts';
import { RUN } from './rules.ts';
import { Predictor } from './predict.ts';
import { AHEAD } from '../../kit/net/predictor.ts';
import { field } from './testing/match.ts';
import { testYard } from './maps/test-yard.ts';

const w = testYard();
/** A server that gets controls `lag` ticks late and answers as late, exactly as the match runs them. */
function play(
  lag: number,
  n: number,
  control: (t: number) => Partial<K.Control>,
  drop: (seq: number) => boolean = () => false,
) {
  const server = { ...P.newBody(0, 0, -24), ...P.newWeapon(), ground: true };
  const ahead = new Predictor();
  const up: { at: number; k: K.Packed[] }[] = [];
  const down: { at: number; own: K.Own }[] = [];
  let ack = 0;
  let worst = 0;
  const mine: P.Ball[] = [];
  const theirs: P.Ball[] = [];
  down.push({ at: 0, own: { ack: 0, me: { ...server }, life: 1 } });
  for (let t = 0; t < n; t++) {
    while (down[0]?.at <= t) ahead.snap(w, down.shift()!.own, true);
    const ball = ahead.tick(w, K.tidy({ ...K.IDLE, ...control(t) }), true, 7);
    if (ball) mine.push(ball);
    worst = Math.max(worst, Math.hypot(ahead.off.x, ahead.off.y, ahead.off.z));
    const m = ahead.take()!;
    if (!drop(m.k[0][0])) up.push({ at: t + lag, k: m.k });
    while (up[0]?.at <= t) {
      for (const p of up.shift()!.k) {
        const { seq, k } = K.unpack(p)!;
        P.step(w, server, k);
        if (P.trigger(server, k, server)) theirs.push(P.fire(server, server, k, 7, seq));
        ack = seq;
      }
    }
    if (t % 2) down.push({ at: t + lag, own: { ack, me: JSON.parse(JSON.stringify(server)), life: 1 } });
  }
  return { ahead, server, worst, mine, theirs };
}
const roam = (t: number) => ({
  fwd: 1,
  side: Math.sin(t / 40),
  yaw: t / 50,
  b: (t % 90 < 5 ? K.JUMP : 0) | (t % 130 > 100 ? K.CROUCH : 0) | (t % 70 > 30 ? K.ZOOM : 0) | K.FIRE,
  pitch: 0.1,
});

test('with a steady connection the guess is never corrected, whatever the lag', () => {
  for (const lag of [0, 3, 10]) assert.ok(play(lag, 600, roam).worst < 1e-9, `lag ${lag}`);
});
test('your shots are the server’s, ball for ball', () => {
  const { mine, theirs } = play(6, 600, roam);
  assert.ok(theirs.length > 20);
  assert.deepEqual(mine.slice(0, theirs.length), theirs);
});
test('a lost control is corrected smoothly, and settles', () => {
  const r = play(
    5,
    300,
    t => ({ fwd: t < 200 ? 1 : 0, yaw: 0.4 }),
    seq => seq % 20 === 0,
  );
  assert.ok(r.worst > 0.01 && r.worst < 1.5);
  assert.ok(Math.hypot(r.ahead.me!.x - r.server.x, r.ahead.me!.z - r.server.z) < 1e-9);
  r.ahead.fade(1);
  const at = { x: 0, y: 0, z: 0 };
  assert.ok(r.ahead.at(1, at) && Math.hypot(at.x - r.server.x, at.z - r.server.z) < 1e-3);
});
test('a new life is taken as it is, and being out leaves nothing to draw', () => {
  const p = new Predictor();
  const at = { x: 0, y: 0, z: 0 };
  assert.equal(p.snap(w, { ack: 0, me: { ...P.newBody(0, 0, -24), ...P.newWeapon() }, life: 1 }, true), true);
  p.tick(w, K.tidy({ ...K.IDLE, fwd: 1 }), true, 1);
  p.snap(w, { ack: 1, back: 60, by: 2 }, true);
  assert.equal(p.at(1, at), false);
  assert.equal(p.tick(w, K.tidy({ ...K.IDLE, b: K.FIRE }), true, 1), null);
  assert.equal(p.seq, 2);
  assert.equal(p.snap(w, { ack: 2, me: { ...P.newBody(10, 0, 10), ...P.newWeapon() }, life: 2 }, true), true);
  assert.ok(p.at(0.5, at));
  assert.deepEqual([at.x, at.z], [10, 10]);
});
test('nothing moves in the countdown, but controls still go out', () => {
  const p = new Predictor();
  const me = { ...P.newBody(0, 0, -24), ...P.newWeapon() };
  p.snap(w, { ack: 0, me, life: 1 }, false);
  assert.equal(p.tick(w, K.tidy({ ...K.IDLE, fwd: 1, b: K.FIRE }), false, 1), null);
  assert.deepEqual([p.me!.x, p.me!.z], [0, -24]);
  assert.equal(p.take()!.k.length, 1);
});
test('guessing stops while the server is silent', () => {
  const p = new Predictor();
  p.snap(w, { ack: 0, me: { ...P.newBody(0, 0, -24), ...P.newWeapon() }, life: 1 }, true);
  for (let i = 0; i < 200; i++) p.tick(w, K.tidy({ ...K.IDLE, fwd: 0.2, yaw: Math.PI / 2 }), true, 1);
  assert.ok(Math.abs(p.me!.x) < (0.2 * 6 * (AHEAD + 1)) / 60);
});

test('on a new connection it counts afresh, as the server does, and forgets what was never used', () => {
  const ahead = new Predictor();
  const me = { ...P.newBody(0, 0, -24), ...P.newWeapon(), ground: true };
  ahead.snap(w, { ack: 0, me, life: 1 }, true);
  for (let i = 0; i < 60; i++) ahead.tick(w, K.tidy({ ...K.IDLE, fwd: 1 }), true, 7);
  assert.equal(ahead.seq, 60);
  ahead.restart();
  assert.deepEqual([ahead.seq, ahead.take()], [0, null]);
  ahead.tick(w, K.tidy({ ...K.IDLE, fwd: 1 }), true, 7);
  assert.deepEqual(
    ahead.take()!.k.map(p => K.unpack(p)!.seq),
    [1],
  );
  // The server's whole view, as of before any of the new ones, is not run on top of the old ones.
  ahead.snap(w, { ack: 0, me, life: 1 }, true);
  assert.ok(Math.abs(ahead.me!.z - me.z) < 0.5);
});

test('taking a flag and scoring without a gun is guessed as the match runs it, so nobody is pulled back', () => {
  const lag = 9;
  const w = field();
  const stands = [P.newBody(0, 0, -14), P.newBody(0, 0, -20)];
  const flagsOf = (by: number): K.View['flags'] => [
    { state: 'home', p: [stands[0].x, 0, stands[0].z] },
    by ? { state: 'carried', p: [0, 0, 0], by } : { state: 'home', p: [stands[1].x, 0, stands[1].z] },
  ];
  const run = (sees: boolean) => {
    const server: P.Body & P.Weapon = { ...P.newBody(0, 0, -26), ...P.newWeapon(), ground: true, down: [0, 0, -26] };
    const ahead = new Predictor(false, true);
    const up: K.Packed[][] = [];
    const down: { own: K.Own; flags: K.View['flags'] }[] = [];
    let scored = 0;
    let worst = 0;
    let slowest = Infinity;
    for (let t = 0; t < 240; t++) {
      const told = t < lag ? { own: { ack: 0, me: { ...server }, life: 1 }, flags: flagsOf(0) } : down[t - lag];
      if (sees) ahead.see(told.flags, 0);
      ahead.snap(w, told.own, true);
      ahead.tick(w, K.tidy({ ...K.IDLE, fwd: 1, yaw: Math.PI }), true, 7);
      worst = Math.max(worst, Math.hypot(ahead.off.x, ahead.off.z));
      up.push(ahead.take()!.k);
      let ack = 0;
      if (t >= lag) {
        const { seq, k } = K.unpack(up[t - lag][0])!;
        P.stepAndTrigger(w, server, server, k, false, undefined, true);
        ack = seq;
        if (!server.laden && !scored && touches(server, stands[1])) server.laden = true;
        else if (server.laden && touches(server, stands[0])) {
          delete server.laden;
          scored = t;
        }
        if (server.laden) slowest = Math.min(slowest, Math.abs(server.vz));
      }
      down.push({ own: { ack, me: structuredClone(server), life: 1 }, flags: flagsOf(server.laden ? 7 : 0) });
      if (scored && t > scored + lag) break;
    }
    assert.ok(scored, 'never scored');
    assert.ok(Math.abs(slowest - RUN) < 0.01, `${slowest}`);
    return worst;
  };
  assert.ok(run(false) > 0.3, 'nothing to guess here');
  assert.ok(run(true) < 1e-9, `off by ${run(true)}`);
});
