import assert from 'node:assert/strict';
import test from 'node:test';
import { BALL, HOLES, W, H, type Hole } from './course.ts';
import { aimAt, ballAt, move, putt, resting, inside, type Ball } from './roll.ts';
import { trail } from './preview.ts';
import { COURSES } from './courses.ts';

const greens = COURSES.flatMap(c => c.holes);

test('the guide shows a direction, the first bank or the whole putt without moving the ball', () => {
  for (const h of [HOLES[1], HOLES[3]]) {
    const b = ballAt(h.tee);
    const shot = aimAt(b, h.pipes?.[0] ?? h.cup);
    const way = trail(h, b, shot, 0),
      bank = trail(h, b, shot, 1),
      full = trail(h, b, shot, 2);
    assert.equal(way.path.length, 3);
    assert.ok(bank.path.length > way.path.length && bank.path.length < full.path.length);
    assert.equal(bank.end, undefined);
    assert.deepEqual(b, ballAt(h.tee));
    putt(b, shot);
    finish(h, b);
    assert.deepEqual(full.end, b);
  }
});

function finish(h: Hole, b: Ball) {
  let n = 0;
  while (!resting(b) && !b.in && n++ < 360) move(h, b);
  assert.ok(n < 360);
}

test('all tees, cups and tunnel mouths are on the green with room for the ball', () => {
  assert.equal(HOLES.length, 9);
  for (const h of greens) {
    for (const p of h.route) {
      assert.ok(p.x >= h.width / 2 && p.x <= W - h.width / 2, h.name);
      assert.ok(p.y >= h.width / 2 && p.y <= H - h.width / 2, h.name);
    }
    for (const p of [h.cup, h.tee, ...(h.pipes ?? [])]) assert.ok(inside(h, p));
  }
});

test('a tap on level grass stops at its point, a tap on the first flag holes out', () => {
  const h = HOLES[0];
  for (const t of [0.1, 0.36, 0.6, 0.9, 1]) {
    const p = { x: h.tee.x + (h.cup.x - h.tee.x) * t, y: h.tee.y + (h.cup.y - h.tee.y) * t };
    const b = ballAt(h.tee);
    putt(b, aimAt(b, p));
    finish(h, b);
    assert.ok(Math.hypot(b.x - p.x, b.y - p.y) < 1);
    assert.equal(b.in, t === 1);
  }
});

test('the cup lets an overhit ball roll over the lip', () => {
  const h = HOLES[0];
  const b = ballAt({ x: h.cup.x - 40, y: h.cup.y });
  putt(b, { angle: 0, power: 1 });
  for (let n = 0; n < 6; n++) move(h, b);
  assert.ok(b.x > h.cup.x);
  assert.ok(!b.in);
});

test('a ball can pass around every buoy with a full simulation step to spare', () => {
  for (const h of greens) {
    for (const buoy of h.buoys) {
      // A full putt moves just under 3.4 units in a quarter tick.
      const r = BALL + buoy.r + 4;
      for (let i = 0; i < 96; i++) {
        const a = (i * Math.PI) / 48;
        assert.ok(inside(h, { x: buoy.x + r * Math.cos(a), y: buoy.y + r * Math.sin(a) }), h.name);
      }
    }
  }
});

test('every direction at full power stays inside the bank and eventually stops', () => {
  for (const h of greens)
    for (let i = 0; i < 48; i++) {
      const b = ballAt(h.tee);
      putt(b, { angle: (i * Math.PI) / 24, power: 1 });
      for (let n = 0; n < 360 && !resting(b); n++) {
        move(h, b);
        assert.ok(inside(h, b), h.name + ' at ' + i + ' on ' + n + ' ' + JSON.stringify(b));
      }
      assert.ok(resting(b));
    }
});

test('sand shortens a roll and a buoy sends a head-on putt back', () => {
  const h = HOLES[1];
  const roll = (sand: boolean, buoy: boolean) => {
    const b = ballAt(h.tee);
    putt(b, aimAt(b, { x: 534, y: 270 }));
    finish({ ...h, sand: sand ? [{ x: 300, y: 270, r: 85 }] : [], buoys: buoy ? h.buoys : [] }, b);
    return b;
  };
  assert.ok(roll(true, false).x < roll(false, false).x - 100);
  assert.ok(roll(false, true).x < h.buoys[0].x - h.buoys[0].r - BALL - 40);
});

test('a tunnel carries a slow ball through once, even when it stops at the other mouth', () => {
  const h = HOLES[3];
  const [a, z] = h.pipes!;
  const b = ballAt(h.tee);
  putt(b, aimAt(b, { x: a.x - 17, y: a.y }));
  finish(h, b);
  assert.equal(b.trips, 1);
  assert.ok(Math.hypot(b.x - z.x, b.y - z.y) < 25);
  putt(b, aimAt(b, h.cup));
  finish(h, b);
  assert.equal(b.trips, 1);
  assert.ok(b.in);
});
