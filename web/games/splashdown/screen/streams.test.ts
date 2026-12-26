import assert from 'node:assert/strict';
import test from 'node:test';
import * as G from '../fight/numbers.ts';
import * as P from '../fight/guns.ts';
import { Rig } from '../../../kit/three/rig.ts';
import { Streams, type Shot } from './streams.ts';

const EYE = { x: 0, y: 1.6, z: 0 };
const MUZZLE = { x: 0.25, y: 1.35, z: -0.8 };
function shot(mine: boolean, more: Partial<Shot> = {}): Shot {
  const ball = P.ballOf(G.RIFLE, EYE.x, EYE.y, EYE.z, 0, 0, -60);
  return {
    by: 1,
    mine,
    seed: 3,
    gun: G.RIFLE,
    ball,
    px: ball.x,
    py: ball.y,
    pz: ball.z,
    dx: 0,
    dy: 0,
    dz: 0,
    age: 0,
    spent: false,
    ...more,
  };
}
/**
 * How big the fattest box drawn looks from the eye, over a few frames of `late` coming straight after another: its
 * width over how near any of it comes.
 */
function fattest(late: Shot, landed = false) {
  const streams = new Streams(1, () => true);
  const first = shot(true);
  let most = 0;
  let drawn = 0;
  const r = new Rig((m, w, h, d) => {
    drawn++;
    for (let i = -10; i <= 10; i++) {
      const q = (d * i) / 20;
      most = Math.max(
        most,
        Math.max(w, h) / Math.hypot(m[9] + m[6] * q - EYE.x, m[10] + m[7] * q - EYE.y, m[11] + m[8] * q - EYE.z),
      );
    }
  });
  const fly = (s: Shot) => {
    s.px = s.ball.x;
    s.py = s.ball.y;
    s.pz = s.ball.z;
    s.ball.z -= 1;
  };
  const frame = (shots: Shot[], n: number) => {
    for (const s of shots) s.age += 1 / 60;
    streams.draw(shots, r, EYE, 1 / 60, 0, n / 60, () => MUZZLE);
  };
  streams.add(first);
  for (let n = 1; n <= 6; n++) {
    fly(first);
    frame([first], n);
  }
  streams.add(late);
  for (let n = 7; n <= 14; n++) {
    fly(first);
    if (n > 7 && !landed) fly(late);
    frame(landed ? [first] : [first, late], n);
  }
  assert.ok(drawn > 0, 'it is drawn at all');
  return most;
}

test('your own water never fills the screen, whether or not it was put to the muzzle in time', () => {
  // The server's word came before its first frame, so nothing had moved it from the eye.
  assert.ok(fattest(shot(true)) < 0.3);
  // As when it is put just under the eye, for a body that isn't drawn.
  assert.ok(fattest(shot(true, { dy: -0.2 })) < 0.3);
  // It landed against a wall before it was ever drawn.
  const near = shot(true, { spent: true });
  near.ball.z = near.pz = -3;
  near.ball.t -= 3;
  assert.ok(fattest(near, true) < 0.3);
});

test('water that is swept from far off to something near leaves none of it hanging in the air', () => {
  const streams = new Streams(1, () => true);
  const r = new Rig(() => {});
  const shots: (Shot & { over: number })[] = [];
  let n = 0;
  const run = (seconds: number, fires: (n: number) => number | null) => {
    for (const end = n + seconds * 60; n < end; n++) {
      const flies = fires(n);
      if (flies !== null) {
        const s = { ...shot(true), over: flies };
        shots.push(s);
        streams.add(s);
      }
      for (const s of shots) {
        if (!s.spent) {
          s.px = s.ball.x;
          s.py = s.ball.y;
          s.pz = s.ball.z;
          s.ball.z -= 1;
          if (--s.over < 0) s.spent = true;
          else s.age += 1 / 60;
        }
      }
      streams.draw(shots, r, EYE, 1 / 60, 1, n / 60, () => MUZZLE);
    }
  };
  // Held down for two seconds, over what is far off and then a post close by and then far off again.
  run(2, n => (n % 6 ? null : n % 24 < 12 ? 40 : 2));
  assert.ok(streams.count > 0, 'there is water while it is held down');
  run(1.5, () => null);
  assert.equal(streams.count, 0, 'and none once it is let go and all of it has landed');
});
