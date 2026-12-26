import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TICK } from '../../../shared/protocol.ts';
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import { RIFLE } from '../fight/numbers.ts';
import { indexWorld, type Box, type Water } from '../../../engine/world.ts';
import { step } from '../drop.ts';
import type { Jumper } from '../jumper.ts';
import { DOWNWIND } from '../skies/today.ts';
import {
  EFFECTS,
  FROG,
  FROST,
  GLOW,
  HEAD,
  HICCUP,
  HONK,
  HOP,
  HOT,
  ITCH,
  LIGHT,
  LUNGS,
  RAINBOW,
  REEK,
  SLIP,
  STUCK,
  lasting,
  type Effect,
} from './plants.ts';
import { eat } from './step.ts';

/**
 * Level ground 64 metres across with whatever stands on it, where nobody climbs walls, and a pool to the east of x = 10
 * that is 4 metres deep.
 */
const yard = (boxes: Box[] = [], water: Water[] = []) => {
  const h = new Float64Array(64 * 64);
  for (const q of water) {
    for (let z = 0; z < 64; z++) {
      for (let x = 0; x < 64; x++) {
        if (x - 32 >= q.x0 && x - 32 < q.x1 && z - 32 >= q.z0 && z - 32 < q.z1) h[z * 64 + x] = -4;
      }
    }
  }
  return indexWorld({
    name: '',
    w: 64,
    d: 64,
    terrain: { h, cap: Array(64 * 64).fill('#8fcb57'), w: 64, d: 64 },
    boxes,
    ladders: [],
    water,
    lamps: [],
    flags: [],
    palette: { azimuth: 0, elevation: 45 },
    bases: [],
    sheer: true,
    deeps: water.filter(q => q.deep),
  } as unknown as Parameters<typeof indexWorld>[0]);
};
const wall = (x0: number, x1: number, y1: number): Box => ({ x0, x1, y0: 0, y1, z0: -32, z1: 32, c: '#fff' });
const POOL: Water = { x0: 10, x1: 32, z0: -32, z1: 32, y: -0.3, deep: true } as Water;
/**
 * Someone at x, z who has eaten that, and `go`, which has them do something for so many seconds and looks at them after
 * every tick.
 */
function eater(
  k: Effect | null,
  {
    x = 0,
    z = 0,
    w = yard(),
    more = {},
  }: { x?: number; z?: number; w?: ReturnType<typeof yard>; more?: Partial<Jumper> } = {},
) {
  const b = { ...P.newBody(x, 0, z), ground: true, ...more } as Jumper;
  const m = P.newWeapon(RIFLE);
  if (k !== null) eat(b, k, 0);
  return {
    b,
    w,
    go(seconds: number, c: Partial<K.Control> = {}, look?: (b: Jumper) => void) {
      for (let i = 0; i < Math.round(seconds / TICK); i++) {
        step(w, b, m, { ...K.IDLE, ...c }, false);
        look?.(b);
      }
      return b;
    },
  };
}
/** East, as they face. */
const EAST = { yaw: -Math.PI / 2, fwd: 1 };
const ALL = Object.keys(EFFECTS).map(Number) as Effect[];

test('everything eaten wears off, leaving them on their feet and as they were', () => {
  for (const k of ALL) {
    const { b, go } = eater(k);
    go(lasting(k) * TICK + 3, { fwd: 1, yaw: 0.4, b: K.JUMP });
    go(1.5);
    assert.equal(b.ate, undefined);
    assert.ok(b.ground && b.y === 0, `${EFFECTS[k].label} leaves them at ${b.y}`);
    assert.ok(Math.abs(b.vx) + Math.abs(b.vz) < 0.01);
  }
});
test('a browser that goes on from any tick of it comes out where the server does', () => {
  for (const k of ALL) {
    const one = eater(k, { w: yard([wall(6, 7, 3)], [POOL]) });
    const how = (i: number): Partial<K.Control> => ({
      yaw: -1.5 + Math.sin(i / 40),
      fwd: i % 200 < 150 ? 1 : 0,
      side: i % 90 < 30 ? 0.5 : 0,
      b: i % 70 < 9 ? K.JUMP : 0,
    });
    for (let i = 0; i < 300; i++) one.go(TICK, how(i));
    const two = { ...eater(null, { w: one.w }), b: JSON.parse(JSON.stringify(one.b)) as Jumper };
    const m = P.newWeapon(RIFLE);
    for (let i = 300; i < 500; i++) {
      one.go(TICK, how(i));
      step(two.w, two.b, m, { ...K.IDLE, ...how(i) }, false);
    }
    assert.deepEqual({ ...two.b, tap: 0 }, { ...JSON.parse(JSON.stringify(one.b)), tap: 0 }, EFFECTS[k].label);
  }
});
test('nothing eaten gets anyone up a wall that a pair of spring boots would not', () => {
  const top = (k: Effect | null, h: number, more: Partial<Jumper> = {}, press = 1) => {
    let high = 0;
    for (const x of [2.4, 3.2, 4]) {
      const { go } = eater(k, { x, w: yard([wall(5, 9, h)]), more });
      for (let i = 0; i < 9 / TICK; i++)
        go(TICK, { ...EAST, b: i % (press * 2) < press ? K.JUMP : 0 }, b => {
          if (b.ground) high = Math.max(high, b.y);
        });
    }
    return high;
  };
  const boots = Math.max(...[2, 2.4, 2.7].map(h => top(null, h, { boots: true })));
  for (const k of ALL) {
    for (const press of [1, 7, 30]) assert.equal(top(k, 3, {}, press), 0, `${EFFECTS[k].label} gets them up 3 metres`);
  }
  assert.ok(boots >= 2);
});
test('nobody who can jump again in the air is carried higher and higher by it', () => {
  for (const k of ALL) {
    let high = 0;
    const { go } = eater(k);
    for (let i = 0; i < 9 / TICK; i++)
      go(TICK, { fwd: 1, yaw: i / 60, b: i % 4 < 2 ? K.JUMP : 0 }, b => {
        high = Math.max(high, b.y);
      });
    assert.ok(high < 2.7, `${EFFECTS[k].label} takes them to ${high}`);
  }
});
test('a pepper has them run whether they mean to or not, faster than anyone else, until they get to water', () => {
  const still = eater(HOT).go(2);
  const run = eater(null).go(2, { fwd: 1 });
  const hot = eater(HOT).go(2, { fwd: 1, b: K.CROUCH });
  assert.ok(-still.z > 10 && Math.abs(still.z - hot.z) < 0.01 && -hot.z > -run.z * 1.15);
  const wet = eater(HOT, { x: 4, w: yard([], [POOL]) });
  wet.go(3, EAST);
  assert.equal(wet.b.ate, undefined, 'the water puts it out');
});
test('a dandelion clock brings them down like a seed, along with the wind', () => {
  const heavy = eater(null, { more: { y: 12, ground: false } });
  const b = eater(LIGHT, { more: { y: 12, ground: false } });
  let fast = 0;
  heavy.go(2);
  b.go(4, {}, q => {
    fast = Math.min(fast, q.vy);
  });
  assert.ok(heavy.b.ground && !b.b.ground && fast > -2.6);
  assert.ok(b.b.x * DOWNWIND[0] + b.b.z * DOWNWIND[1] > 6);
  // Running, they go along in bounds, and can still jump out of one.
  let up = 0;
  const run = eater(LIGHT);
  run.go(3, { fwd: 1 }, q => {
    up += q.ground ? 0 : 1;
  });
  assert.ok(up > 90 && -run.b.z > 14);
});
test('honey holds them where they are on a wall, and lets them slide down it but never climb', () => {
  const { b, go } = eater(STUCK, { x: 4.4, w: yard([wall(5, 6, 9)]) });
  go(0.4, { ...EAST, b: K.JUMP });
  const from = b.y;
  assert.ok(from > 0.3);
  let last = from;
  go(1.2, EAST, q => {
    assert.ok(q.y <= last + 0.35);
    last = q.y;
  });
  assert.ok(!b.ground && b.climb && b.y > 0.1 && b.y < from + 0.3);
  go(0.8);
  assert.ok(b.ground, 'they drop off once they stop pushing');
});
test('ice bears them on the water, through a jump, and lets them in when it melts', () => {
  const { b, go } = eater(FROST, { x: 6, w: yard([], [POOL]) });
  let low = 0;
  go(3, { ...EAST, b: 0 }, q => {
    low = Math.min(low, q.y);
  });
  assert.ok(b.x > 18 && low > -0.35 && b.ground && !b.swim, `at ${b.x}, ${low}`);
  go(1, { ...EAST, fwd: 0.4, b: K.JUMP });
  assert.ok(!b.swim);
  go(lasting(FROST) * TICK, {});
  assert.ok(b.swim && b.y < -1, 'and then they swim');
  // From the water, a jump gets them up onto it.
  const wet = eater(null, { x: 20, w: yard([], [POOL]), more: { y: -1.5, ground: false } });
  wet.go(2);
  assert.ok(wet.b.swim);
  eat(wet.b, FROST, 0);
  wet.go(TICK, { b: K.JUMP });
  wet.go(1);
  assert.ok(!wet.b.swim && wet.b.ground);
});
test('sea grapes last them longer than any breath, and leave them with one', () => {
  const under = (k: Effect | null) => eater(k, { x: 20, w: yard([], [POOL]), more: { y: -4 } }).go(28, { b: K.CROUCH });
  assert.ok((under(null).breath ?? Infinity) < 200);
  assert.equal(under(LUNGS).breath, undefined);
});
test('a slippery one has them slide on after they let go, and a frog’s leap is longer than a jump and lower', () => {
  const slide = eater(SLIP);
  const run = eater(null);
  for (const e of [slide, run]) {
    e.go(2, { fwd: 1 });
    e.go(1);
  }
  assert.ok(-slide.b.vz > 3 && run.b.vz === 0);
  const leap = (k: Effect | null) => {
    const e = eater(k);
    let high = 0;
    e.go(TICK, { fwd: 1, b: K.JUMP });
    for (let i = 0; i < 200 && !e.b.ground; i++)
      e.go(TICK, { fwd: 1 }, b => {
        high = Math.max(high, b.y);
      });
    return [-e.b.z, high];
  };
  const [far, high] = leap(FROG);
  const [usual, tall] = leap(null);
  assert.ok(far > usual * 1.3 && high < tall * 0.8, `${far} m and ${high} m up`);
});
test('a jumping bean never lets them rest, unless they crouch, and an itch only once they stand about', () => {
  let ground = 0;
  let high = 0;
  eater(HOP).go(4, {}, b => {
    ground += b.ground ? 1 : 0;
    high = Math.max(high, b.y);
  });
  assert.ok(ground < 12 && high > 0.9 && high < 1.25);
  const low = eater(HOP);
  low.go(0.3, { b: K.CROUCH });
  low.go(2, { b: K.CROUCH }, b => assert.ok(b.ground));
  let moved = 0;
  const itch = eater(ITCH);
  itch.go(3, {}, b => {
    moved = Math.max(moved, Math.abs(b.vx));
  });
  assert.ok(moved > 1 && Math.hypot(itch.b.x, itch.b.z) < 1.2);
});
test('the rest only look and sound odd', () => {
  for (const k of [GLOW, REEK, HONK, HEAD, RAINBOW] as const) {
    const a = eater(k).go(3, { fwd: 1, b: K.JUMP });
    const b = eater(null).go(3, { fwd: 1, b: K.JUMP });
    assert.deepEqual([a.x, a.y, a.z], [b.x, b.y, b.z]);
  }
  let ups = 0;
  let was = true;
  eater(HICCUP).go(6, {}, b => {
    if (was && !b.ground) ups++;
    was = b.ground;
  });
  assert.ok(ups >= 3);
});
