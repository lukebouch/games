import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TICK } from '../../shared/protocol.ts';
import { fits } from '../../engine/body.ts';
import { cast, groundAt, waterAt } from '../../engine/world.ts';
import { step, type Jumper } from './drop.ts';
import * as K from './fight/messages.ts';
import { down, setup } from './testing.ts';

/** Somewhere on dry ground that a wall of between 4 and 15 metres is straight ahead of, looking north. */
function atWalls(world: Parameters<typeof cast>[0], most: number) {
  const found: { x: number; y: number; z: number; top: number }[] = [];
  for (let x = -200; x < 200 && found.length < most; x += 9) {
    for (let z = -180; z < 180 && found.length < most; z += 9) {
      const y = groundAt(world, x, z);
      if (waterAt(world, x, y + 0.2, z) !== undefined || !fits(world, x, y + 0.02, z)) continue;
      const hit = cast(world, x, y + 1, z, 0, 0, -1, 4);
      if (!hit || hit.nz < 0.9 || hit.dist < 0.6) continue;
      const top = groundAt(world, x, hit.z - 0.5);
      const clear = cast(world, x, y + 1, hit.z + 0.4, 0, 1, 0, 20);
      const solid = [0.3, 1.7, 2.5, 3.5].every(h => cast(world, x, y + h, z, 0, 0, -1, 5));
      if (top - y > 4 && top - y < 15 && !clear && solid) found.push({ x, y, z, top });
    }
  }
  return found;
}
const UP = K.tidy({ ...K.IDLE, b: K.JUMP, fwd: 1 });

test('climbing boots go up walls and over the top, which nobody can without them', () => {
  const it = setup({ fill: 0 });
  down(it);
  const { m, me, body } = it;
  const walls = atWalls(m.world, 20);
  assert.ok(walls.length >= 10, `${walls.length} walls`);
  const highest = (wall: (typeof walls)[number], climbers: boolean) => {
    const b = { ...structuredClone(body), ...wall, y: wall.y + 0.02, vx: 0, vy: 0, vz: 0, ground: true } as Jumper;
    if (climbers) b.climbers = true;
    else delete b.climbers;
    let most = b.y;
    for (let i = 0; i < 6 / TICK; i++) {
      step(m.world, b, structuredClone(me.weapon), UP, false, undefined);
      most = Math.max(most, b.y);
    }
    return most - wall.y;
  };
  let over = 0;
  for (const wall of walls) {
    assert.ok(highest(wall, false) < 3, 'not without them');
    if (highest(wall, true) >= wall.top - wall.y - 0.1) over++;
  }
  assert.ok(over >= walls.length * 0.8, `${over} of ${walls.length}`);
});
