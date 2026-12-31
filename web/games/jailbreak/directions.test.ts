import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blocks, OUT, SPAWN, type Spot } from './level.ts';
import { Nav } from './nav.ts';
import { Route, places } from './directions.ts';
import { RADIUS } from './physics.ts';

test('a route ends at the first locked door and lengthens as the same player finds keys', () => {
  const route = new Route();
  const goal = places.find(p => p.name === 'Getaway car')!;
  for (let level = 0; level < 4; level++) {
    const trip = route.find({ ...SPAWN, level }, goal)!;
    assert.equal(trip.door?.level, level + 1);
    assert.ok(trip.path.at(-1)!.y >= 0);
  }
  const trip = route.find({ ...SPAWN, level: 4 }, goal)!;
  assert.equal(trip.door, undefined);
  assert.ok(trip.path.some(p => p.y < 0 && Math.abs(p.x - OUT.x) < 2));
  assert.ok(trip.path.at(-1)!.y < -50);
  assert.ok(trip.metres > 150);
  assert.equal(route.find({ ...SPAWN, level: 4 }, goal), trip);
});

test('directions wind around furniture, walls and closed doors in either direction', () => {
  const route = new Route();
  for (const here of [SPAWN, ...places]) {
    for (const goal of places) {
      for (const level of [0, 4]) {
        const trip = route.find({ ...here, level }, goal)!;
        const path = trip.path;
        assert.ok(path.length > 0);
        assert.ok(near(path[0], here));
        if (!trip.door) assert.ok(near(path.at(-1)!, goal));
        const walls = blocks(level);
        for (let i = 1; i < path.length; i++) {
          const a = path[i - 1];
          const b = path[i];
          const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 10);
          for (let s = 0; s <= steps; s++) {
            const x = a.x + ((b.x - a.x) * s) / steps;
            const y = a.y + ((b.y - a.y) * s) / steps;
            assert.ok(
              !walls.some(w => x > w.x0 - RADIUS && x < w.x1 + RADIUS && y > w.y0 - RADIUS && y < w.y1 + RADIUS),
              JSON.stringify({ here, goal, level, x, y }),
            );
          }
        }
      }
    }
  }
});

function near(a: Spot, b: Spot) {
  return Math.hypot(b.x - a.x, b.y - a.y) < 1;
}

test('a map with no way through does not draw a straight line through a wall', () => {
  const nav = new Nav(blocks(0), RADIUS);
  assert.equal(nav.route(SPAWN, OUT), null);
});
