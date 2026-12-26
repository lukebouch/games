// The sunken pieces, swum into as the game really swims: pieces/sunken.test.ts has the rest about them, but knows
// nothing of swimming.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Kit } from '../../../engine/kit.ts';
import { eyeOf } from '../../../engine/body.ts';
import { newBody, newWeapon, step } from '../fight/guns.ts';
import { pieceOf } from '../pieces/index.ts';
import { CROUCH, IDLE, tidy } from '../../../engine/control.ts';
import { airy, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Jumper } from '../jumper.ts';
import { swim } from './swim.ts';

/** Where to put their feet, or `up` where they are to come to the surface, which is all that `y` is then. */
type At = readonly [x: number, y: number, z: number, up?: 'up'];
/**
 * A piece under as much sea as there is off the island, on a level bed or on one that comes up a metre and a half at
 * its northwest, as it does towards the shore.
 */
function sunk(id: string, steep = false): World {
  const k = new Kit({ name: id, w: 80, d: 80 });
  if (steep) k.dig(-40, -40, 40, 40, (x, z) => Math.max(0, Math.min(3, Math.round((-x - z) / 6))) / 2);
  pieceOf(id).build(k);
  k.zone(38, 0, 38, 2, 2);
  return {
    ...k.done(),
    water: [{ x0: -40, z0: -40, x1: 40, z1: 40, y: 12, deep: true }],
    deeps: [{ x0: -40, z0: -40, x1: 40, z1: 40, y: 12, deep: true }],
  };
}
/**
 * Swims and walks from the first place to each of the others by looking at it and pressing forwards, as someone new to
 * it would. Returns how long it took, in seconds.
 */
function goes(w: World, way: readonly At[], dry: boolean, fins = false) {
  const b: Jumper = newBody(way[0][0], way[0][1], way[0][2]);
  const gun = newWeapon();
  let ticks = 0;
  if (fins) b.fins = true;
  if (!airy(w, b.x, b.y + 0.5, b.z)) {
    b.swim = { under: true, t: 0 };
    b.crouch = true;
  }
  for (const [i, [x, y, z, up]] of way.slice(1).entries()) {
    let t = 0;
    const off = () => Math.hypot(x - b.x, z - b.z);
    for (; off() > 0.45 || (up ? !b.swim || b.swim.under : Math.abs(b.y - y) > 0.45); t++, ticks++) {
      assert.ok(
        t < 14 / TICK,
        `stuck at ${[b.x, b.y, b.z].map(v => v.toFixed(2)).join(', ')} on the way to place ${i + 1}, ${[x, y, z].join(', ')}`,
      );
      const k = tidy({
        ...IDLE,
        fwd: 1,
        yaw: Math.atan2(b.x - x, b.z - z),
        pitch: Math.atan2(y - b.y, Math.max(0.3, off())),
        // Jumping in brings them up again unless they swim down.
        b: b.swim?.rise && !up ? CROUCH : 0,
      });
      if (swim(w, b, gun, k) === null) step(w, b, k);
    }
  }
  assert.equal(
    airy(w, b.x, eyeOf(b), b.z),
    dry,
    `${dry ? 'under water' : 'dry'} at the end, at ${[b.x, b.y, b.z].map(v => v.toFixed(2)).join(', ')}`,
  );
  if (dry) assert.ok(b.ground && !b.swim, 'not on their feet');
  return ticks * TICK;
}
/** Each way in to where there is air, from open water. The way out is the same backwards. */
const WAYS: [id: string, name: string, way: readonly At[]][] = [
  [
    'drowned-temple',
    'by the side doors and the pool before the altar',
    [
      [15, 0.5, 0],
      [0, 0.2, 0],
      [0, 0.1, -4.4],
      [0, 2.3, -4.4, 'up'],
      [0, 2.6, -7.2],
    ],
  ],
  [
    'drowned-temple',
    'by the way in at the back',
    [
      [-5.9, 0.4, -19],
      [-5.9, 0.4, -5.4],
      [-5.9, 2.3, -5.4, 'up'],
      [-5.9, 2.6, -2.6],
    ],
  ],
  [
    'sunken-galleon',
    'by the stern window',
    [
      [-20, 3.7, 0],
      [-15.1, 3.9, 0.9],
      [-15.1, 6, 0.9, 'up'],
      [-12.6, 6, 0.6],
    ],
  ],
  [
    'sunken-submarine',
    'by the gash',
    [
      [-6.45, 0.6, 9],
      [-6.45, 0.6, 0.2],
      [-2.5, 0.6, 0.9],
      [-4.8, 2.9, 0.9],
    ],
  ],
  [
    'sea-lab',
    'by the pool in the middle',
    [
      [0, 0.5, -19],
      [0, 0.5, 0],
      [0, 2.7, 0, 'up'],
      [-3.4, 3, 0],
    ],
  ],
  [
    'sea-lab',
    'by the dock',
    [
      [20, 0.5, 0],
      [9.6, 0.5, 0],
      [9.6, 2.7, 0, 'up'],
      [7.4, 3, 0],
    ],
  ],
];
for (const [id, name, way] of WAYS)
  test(`${id}: someone gets in ${name}, onto dry floor, and out again`, () => {
    const back = [...way].reverse();
    // The laboratory stands on legs, and is swum under all round, so it has no way in for sand to lie in.
    for (const steep of id === 'sea-lab' ? [false] : [false, true]) {
      for (const fins of [false, true]) {
        const w = sunk(id, steep);
        assert.ok(goes(w, way, true, fins) < 16);
        assert.ok(goes(w, back, false, fins) < 16);
      }
    }
  });
