import test from 'node:test';
import assert from 'node:assert/strict';
import { places, Route } from './directions.ts';
import { blocks, SPAWN } from './level.ts';
import { point } from './pointer.ts';
import { push, RADIUS, SPEED } from './physics.ts';

test('the pointer turns with the player and tells a locked door from arrival', () => {
  const route = new Route();
  const p = { ...SPAWN, level: 0 };
  const mine = places.find(v => v.name === 'Mine')!;
  const trip = route.find(p, mine)!;
  const north = point(p, Math.PI, mine, trip);
  const east = point(p, Math.PI / 2, mine, trip);
  assert.ok(Math.abs(north.turn! - Math.PI / 2) < 0.2);
  assert.ok(Math.abs(east.turn!) < 0.2);
  assert.match(north.words, /Mine/);
  const door = { ...p, x: 21.35, y: 25.25 };
  const car = places.find(v => v.name === 'Getaway car')!;
  const locked = point(door, Math.PI, car, route.find(door, car)!);
  assert.equal(locked.turn, null);
  assert.match(locked.words, /Keycard 1/);
  assert.doesNotMatch(locked.words, /Getaway car/);
  const here = point(mine, 0, mine, route.find({ ...mine, level: 0 }, mine)!);
  assert.equal(here.turn, null);
  assert.match(here.words, /Mine/);
});

test('following the pointer on foot reaches shops, the way out and the car', () => {
  const route = new Route();
  const walls = blocks(4);
  for (const goal of places) {
    const p = { ...SPAWN, level: 4 };
    for (let i = 0; i < 900; i++) {
      const trip = route.find(p, goal)!;
      const { turn } = point(p, 0, goal, trip);
      if (turn === null) break;
      p.x += (Math.sin(-turn) * SPEED) / 12;
      p.y += (Math.cos(-turn) * SPEED) / 12;
      push(p, RADIUS, walls);
    }
    assert.ok(Math.hypot(p.x - goal.x, p.y - goal.y) < 2, JSON.stringify({ goal, p }));
  }
});
