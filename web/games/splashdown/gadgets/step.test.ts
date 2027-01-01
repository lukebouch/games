import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import { Kit } from '../../../engine/kit.ts';
import { indexWorld, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { step } from '../drop.ts';
import { island } from '../island.ts';
import type { Jumper } from '../jumper.ts';
import { FUEL, REACH, pulled } from './step.ts';

const SEA = -0.6;
const E = -Math.PI / 2;
const W = Math.PI / 2;
/**
 * Level ground in the west, and from x 10 deep water. A tower 12 m high at x -20, and a quay over the far side of the
 * water.
 */
const field = (f: (k: Kit) => void = () => {}): World => {
  const k = new Kit({ name: 't', w: 90, d: 60 });
  k.zone(-40, 0, 0, 2, 2);
  k.dig(10, -30, 34, 30, -13);
  k.dig(34, -30, 45, 30, 2.4);
  k.water(10, -30, 34, 30, SEA);
  k.box(6, 12, 6, '#777', -20, 0, 0);
  f(k);
  const w = k.done();
  return indexWorld({ ...w, water: w.water.map(q => ({ ...q, deep: true as const })) });
};
const put = (x: number, y: number, z = 0, more: Partial<Jumper> = {}): Jumper => ({ ...P.newBody(x, y, z), ...more });
function go(w: World, b: Jumper, seconds: number, k: Partial<K.Control> = {}, each?: () => void, m = P.newWeapon()) {
  const c = K.tidy({ ...K.IDLE, ...k });
  for (let i = 0; i < Math.round(seconds / TICK); i++) {
    step(w, b, m, c, false);
    each?.();
    assert.ok(P.fits(w, b.x, b.y, b.z, P.heightOf(b)), `inside something at ${b.x}, ${b.y}, ${b.z}`);
  }
  return b;
}
/** Looking from their eye at a spot. */
const at = (b: Jumper, x: number, y: number, z = 0): Partial<K.Control> => {
  const dx = x - b.x;
  const dy = y - P.eyeOf(b);
  const dz = z - b.z;
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
};
/** Presses E once, looking there, and holds on until the hook lets go. Seconds that took. */
function swing(w: World, b: Jumper, look: Partial<K.Control>, most = 6) {
  let t = 0;
  go(w, b, TICK, { ...look, b: K.GADGET });
  while (b.line && t < most) {
    go(w, b, TICK, look);
    t += TICK;
  }
  return t;
}

test('a jetpack pushes whoever holds Jump in the air up and along for two and a half seconds, and fills again on the ground', () => {
  const w = field();
  const b = put(0, 0, 0, { jets: true });
  go(w, b, 0.2);
  assert.ok(b.ground);
  let high = 0;
  let lit = 0;
  let fast = 0;
  go(w, b, 5, { b: K.JUMP, fwd: 1, yaw: 0 }, () => {
    high = Math.max(high, b.y);
    fast = Math.max(fast, -b.vz);
    if (b.jet) lit += TICK;
  });
  assert.ok(Math.abs(lit - 2.5) < 0.05, `burned for ${lit} s`);
  assert.ok(high > 11 && high < 24, `got ${high} m up`);
  assert.ok(fast > 8 && fast < 15, `and ${fast} m/s along`);
  assert.equal(b.fuel, 0);
  go(w, b, 4);
  assert.ok(b.ground && b.fuel === undefined);
  const one = put(0, 0);
  go(w, one, 0.2);
  let top = 0;
  go(w, one, 2, { b: K.JUMP }, () => {
    top = Math.max(top, one.y);
  });
  assert.ok(top < 2, 'and nobody without one goes anywhere');
});
test('it burns only while Jump is held, and breaks a fall', () => {
  const w = field();
  const b = put(0, 20, 0, { jets: true });
  go(w, b, 1);
  assert.ok(!b.jet && b.vy < -10);
  go(w, b, 0.5, { b: K.JUMP });
  assert.ok(b.jet && b.vy > 0);
  const left = b.fuel!;
  go(w, b, 0.2);
  assert.ok(!b.jet);
  assert.equal(b.fuel, left);
  assert.ok(left < FUEL);
});
test('out of the water it makes a dolphin of them', () => {
  const w = field();
  const b = put(20, -6, 0, { jets: true, swim: { under: true, t: 0 }, crouch: true });
  let high = -9;
  let wet = 0;
  go(w, b, 2.4, { b: K.JUMP, fwd: 1, yaw: 0, pitch: 0.7 }, () => {
    high = Math.max(high, b.y);
    if (!b.swim) wet++;
  });
  assert.ok(high > 4, `leaped ${high} m`);
  assert.ok(wet > 20);
});
test('a hook thrown at a wall pulls them there and up onto the edge of it', () => {
  const w = field();
  for (const [x, y] of [
    [0, 11],
    [8, 11.5],
    [-8, 10.6],
  ] as const) {
    const b = put(x, 0, 0, { hook: true });
    go(w, b, 0.2);
    const t = swing(w, b, at(b, -17, y));
    assert.ok(t > 0.6 && t < 4, `took ${t} s`);
    go(w, b, 0.8, { yaw: W });
    assert.ok(b.ground && Math.abs(b.y - 12) < 0.05, `stands at ${b.x}, ${b.y}`);
  }
  // Low on the wall, there is no edge to get to: they are let go there.
  const b = put(0, 0, 0, { hook: true });
  go(w, b, 0.2);
  swing(w, b, at(b, -17, 5));
  assert.ok(b.x < -14 && b.y > 2);
});
test('under eaves it swings them out round the lip and up onto the roof', () => {
  // A barn 8 m high under a roof that reaches a metre further, in two steps.
  const w = field(k => {
    k.box(8, 8, 12, '#a33', -20, 0, 20);
    k.box(10, 1, 14, '#445', -20, 8, 20);
    k.box(9, 1, 13, '#445', -20, 9, 20);
  });
  for (const y of [7.2, 7.8, 8.5, 9.5]) {
    const b = put(-4, 0, 20, { hook: true });
    go(w, b, 0.2);
    const t = swing(w, b, at(b, y < 8 ? -16 : y < 9 ? -15 : -15.5, y, 20));
    go(w, b, 1);
    assert.ok(b.ground && b.y >= 9 - 0.01 && t < 3, `${y}: ${b.x}, ${b.y} after ${t}`);
  }
});
test('it goes 38 m and no further, and comes back from there, from the water and through leaves', () => {
  const w = field(k => {
    k.box(3, 3, 3, '#4a4', -8, 0, 20);
  });
  const far = put(4.5 + REACH - 17, 0, 0, { hook: true });
  const leaves = w.boxes.findIndex(
    q => Math.abs((q.x0 + q.x1) / 2 + 8) < 0.1 && Math.abs((q.z0 + q.z1) / 2 - 20) < 0.1,
  );
  go(w, far, 0.2);
  let caught = false;
  go(w, far, TICK, { ...at(far, -17, 1.6), b: K.GADGET });
  go(w, far, 1.5, at(far, -17, 1.6), () => {
    caught ||= pulled(far);
  });
  assert.ok(!caught && !far.line);
  const wet = put(6, 0, 0, { hook: true });
  go(w, wet, 0.2);
  go(w, wet, TICK, { ...at(wet, 20, -3), b: K.GADGET });
  go(w, wet, 1, {}, () => {
    caught ||= pulled(wet);
  });
  assert.ok(!caught && !wet.line);
  assert.ok(leaves >= 0);
  const leafy: World = {
    ...w,
    boxes: w.boxes.map((q, i) => (i === leaves ? ({ ...q, off: true, breeze: 1 } as never) : q)),
  };
  for (const [v, holds] of [
    [w, true],
    [leafy, false],
  ] as const) {
    const b = put(-8, 0, 28, { hook: true });
    go(v, b, 0.2);
    go(v, b, TICK, { yaw: 0, pitch: 0, b: K.GADGET });
    caught = false;
    go(v, b, 0.3, { yaw: 0 }, () => {
      caught ||= pulled(b);
    });
    assert.equal(caught, holds);
  }
});
test('E and Jump both let go, and holding E is only one press', () => {
  const w = field();
  for (const off of [K.GADGET, K.JUMP]) {
    const b = put(8, 0, 0, { hook: true });
    const look = at(b, -17, 11);
    go(w, b, 0.2);
    go(w, b, 0.9, { ...look, b: K.GADGET });
    assert.ok(pulled(b), 'still on it');
    go(w, b, TICK, look);
    go(w, b, TICK, { ...look, b: off });
    assert.ok(!b.line);
    if (off === K.JUMP) assert.ok(b.vy > 5);
  }
});
test('it pulls swimmers out of the water, from the top and from under it', () => {
  const w = field(k => {
    k.box(4, 3, 4, '#a86', 22, 2, 10);
  });
  for (const y of [SEA - 1.3, -5]) {
    const b = put(20, y, 0, { hook: true, ...(y < -3 ? { swim: { under: true, t: 0 }, crouch: true } : {}) });
    go(w, b, 0.2);
    swing(w, b, at(b, 34, 2));
    go(w, b, 0.8, { yaw: E });
    assert.ok(b.ground && b.y > 2.3 && !b.swim, `at ${b.x}, ${b.y}`);
    // And to the underside of what hangs over it.
    const c = put(22, y, 4, { hook: true, ...(y < -3 ? { swim: { under: true, t: 0 }, crouch: true } : {}) });
    go(w, c, 0.2);
    let high = -9;
    go(w, c, TICK, { ...at(c, 22, 2, 9.5), b: K.GADGET });
    go(w, c, 1.5, {}, () => {
      high = Math.max(high, c.y);
    });
    assert.ok(high > 0 && high < 0.3, `${high}`);
  }
});
test('the same controls come out the same from any view of it, as a browser carries on from one', () => {
  const w = field(k => {
    k.box(4, 0.4, 4, '#a86', 24, SEA, 4);
    k.box(3, 5, 3, '#777', -6, 0, -10);
  });
  const m = P.newWeapon();
  let r = 7;
  const rnd = () => ((r = (Math.imul(r ^ (r >>> 13), 0x5bd1e995) + 12345) | 0) >>> 0) / 2 ** 32;
  for (const extra of [
    { hook: true },
    { jets: true },
    { jets: true, hook: true, fins: true },
    { jets: true, climbers: true },
  ] as Partial<Jumper>[]) {
    let b = put(4, 3, 0, extra);
    let a = structuredClone(b);
    let n = structuredClone(m);
    let k = K.tidy(K.IDLE);
    let used = 0;
    for (let i = 0; i < 3000; i++) {
      if (i % 20 === 0)
        k = K.tidy({
          ...K.IDLE,
          fwd: rnd() < 0.7 ? 1 : 0,
          side: rnd() < 0.3 ? 1 : 0,
          yaw: rnd() * 6 - 3,
          pitch: rnd() * 2.4 - 1.2,
          b: (rnd() < 0.4 ? K.JUMP : 0) | (rnd() < 0.1 ? K.CROUCH : 0) | (rnd() < 0.3 ? K.GADGET : 0),
        });
      if (i % 2 === 0) {
        a = JSON.parse(JSON.stringify(b));
        n = JSON.parse(JSON.stringify(m));
      }
      const was = JSON.stringify(b);
      const old = b.line;
      const told = JSON.stringify(old);
      step(w, b, m, k, false);
      step(w, a, n, k, false);
      assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), was);
      assert.equal(JSON.stringify(old), told, 'replaced, not changed');
      if (b.jet || b.line) used++;
    }
    assert.ok(used > 100, `${used}`);
  }
});
test('anywhere on the island a hook lets go in the end, and leaves nobody inside anything', () => {
  const w = island();
  let s = 5;
  let caught = 0;
  let up = 0;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 400; i++) {
    const x = (rnd() - 0.5) * (w.w - 40);
    const z = (rnd() - 0.5) * (w.d - 40);
    const b = put(x, 40, z, { hook: true });
    P.unstick(w, b);
    for (let n = 0; n < 400 && !b.ground && !b.swim; n++) step(w, b, P.newWeapon(), K.IDLE, false);
    const from = b.y;
    const look = { yaw: rnd() * 6, pitch: rnd() * 0.9 - 0.1 };
    let held = false;
    let t = 0;
    step(w, b, P.newWeapon(), K.tidy({ ...K.IDLE, ...look, b: K.GADGET }), false);
    while (b.line) {
      held ||= pulled(b);
      step(w, b, P.newWeapon(), K.tidy({ ...K.IDLE, ...look }), false);
      assert.ok(P.fits(w, b.x, b.y, b.z, P.heightOf(b)), `in something at ${b.x}, ${b.y}, ${b.z}`);
      assert.ok(++t < 6 / TICK, `held for ever from ${x}, ${z} to ${JSON.stringify(b.line)}`);
    }
    if (held) {
      caught++;
      if (b.y > from + 1) up++;
    }
  }
  assert.ok(caught > 60 && up > 30, `${caught} caught, ${up} went up`);
});
