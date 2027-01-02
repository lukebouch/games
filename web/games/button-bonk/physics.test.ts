import assert from 'node:assert/strict';
import test from 'node:test';
import { turn } from '../../kit/math.ts';
import { HALF, RADIUS, SPOOL, button, flick, points, spools, step, trace, type Button, type Spot } from './physics.ts';

test('the center of a button decides what it scores, with each seam counting for the inner ring', () => {
  for (const [x, y, score] of [
    [0, 0, 5],
    [4.8, 6.4, 5],
    [0, 8.001, 3],
    [15, -8, 3],
    [17.1, 0, 1],
    [0, -27, 1],
    [27, 0.1, 0],
  ])
    assert.equal(points({ x, y }), score);
});

function rest(buttons: Button[], spools: Spot[] = []) {
  for (let i = 0; i < 60 * 5; i++) {
    step(buttons, spools);
    if (buttons.every(b => !b.vx && !b.vy)) return;
  }
  assert.fail('still moving after five seconds');
}

test('the same flick works from every seat, a light touch stops short and extra power overshoots', () => {
  for (let i = 0; i < 8; i++) {
    for (const [power, expected] of [
      [0.15, 0],
      [0.58, 5],
      [0.76, 0],
    ]) {
      const b = button(i);
      flick(b, { angle: Math.atan2(-b.y, -b.x), power });
      rest([b]);
      assert.equal(points(b), expected, 'seat ' + i + ', power ' + power);
    }
  }
});

test('a direct hit sends the other button off in front and both lose energy', () => {
  const a = { ...button(0), x: -15, y: 0 };
  const b = { ...button(1), x: 0, y: 0 };
  flick(a, { angle: 0, power: 0.45 });
  const speed = a.vx;
  rest([a, b]);
  assert.ok(b.x > 10 && a.x < -7);
  assert.equal(b.y, 0);
  assert.ok(a.turn + b.turn < speed ** 2 / 98 / 10);
});

test('a hard bank comes back off the rail, a cotton reel deflects it sooner', () => {
  const a = { ...button(0), x: 0, y: 0 };
  const b = { ...a };
  for (const q of [a, b]) flick(q, { angle: 0, power: 0.7 });
  rest([a]);
  rest([b], [{ x: 30, y: 0 }]);
  assert.ok(a.x < 45 && a.x > 30, String(a.x));
  assert.ok(b.x < 0, String(b.x));
});

test('each table has eight clear starts and shows exactly where an unopposed bank stops', () => {
  for (const table of [0, 1, 2]) {
    for (let round = 1; round <= 7; round++) {
      const reels = spools(table, round, 7);
      assert.equal(reels.length, [0, 4, 6][table]);
      for (let seat = 0; seat < 8; seat++) {
        const b = button(seat + round - 1);
        for (const s of reels) assert.ok(Math.hypot(b.x - s.x, b.y - s.y) > RADIUS + SPOOL);
        const start = { ...b };
        const shot = { angle: Math.atan2(-b.y, -b.x) + 0.14, power: 1 };
        const guide = trace(b, shot, reels);
        assert.deepEqual(b, start);
        flick(b, shot);
        rest([b], reels);
        assert.deepEqual(guide.at(-1), { x: b.x, y: b.y });
        assert.ok(guide.every(p => Math.max(Math.abs(p.x), Math.abs(p.y)) <= HALF - RADIUS));
      }
    }
  }
});

test('opposite starts get equal clearance around the slalom, and the pinwheel visits the whole pattern', () => {
  const clearance = (place: number) => {
    const b = button(place);
    return Math.min(...spools(1, 1, 5).map(s => Math.hypot(b.x - s.x, b.y - s.y)));
  };
  for (let place = 1; place < 8; place++) assert.ok(Math.abs(clearance(place) - clearance(0)) < 1e-6);
  for (const rounds of [3, 5, 7]) {
    const direction = (r: number) => {
      const s = spools(2, r, rounds)[0];
      return Math.atan2(s.y, s.x) - ((r - 1) * Math.PI) / 4;
    };
    const increment = (2 * Math.PI) / 3 / rounds;
    for (let r = 2; r <= rounds; r++) assert.ok(Math.abs(turn(direction(r - 1) - direction(r)) - increment) < 1e-6);
  }
});
