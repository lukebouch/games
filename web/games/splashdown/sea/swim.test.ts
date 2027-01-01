import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CROUCH, FIRE, GADGET, IDLE, JUMP, holding, tidy, type Control } from '../fight/messages.ts';
import { eyeOf, fits, heightOf, newBody, newWeapon } from '../fight/guns.ts';
import { LOOSE } from '../fight/numbers.ts';
import { Kit } from '../../../engine/kit.ts';
import { indexWorld, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { step } from '../drop.ts';
import type { Jumper } from '../jumper.ts';
import { BREATH, FINS, LAST, PACE, VENT } from './swim.ts';

const SEA = -0.6;
const E = -Math.PI / 2;
const W = Math.PI / 2;
/**
 * Land in the west down to a bed at -13 in half-metre terraces from x -20, then deep water, and a quay 3 m over it from
 * x 24.
 */
const sea = (f: (k: Kit) => void = () => {}): World => {
  const k = new Kit({ name: 't', w: 60, d: 40 });
  k.zone(-25, 0, 0, 2, 2);
  k.dig(-20, -20, 24, 20, x => Math.max(-13, -0.5 * (x + 21)));
  k.dig(24, -20, 30, 20, 2.4);
  k.water(-21, -20, 24, 20, SEA);
  f(k);
  const w = k.done();
  return indexWorld({ ...w, water: w.water.map(q => ({ ...q, deep: true as const })) });
};
const put = (x: number, y: number, z = 0, more: Partial<Jumper> = {}): Jumper => ({ ...newBody(x, y, z), ...more });
/** Runs them for that many seconds on the same keys, and `each` after every tick. */
function go(w: World, b: Jumper, seconds: number, k: Partial<Control> = {}, each?: () => void, m = newWeapon()) {
  const c = tidy({ ...IDLE, ...k });
  for (let i = 0; i < Math.round(seconds / TICK); i++) {
    step(w, b, m, c, false);
    each?.();
    assert.ok(fits(w, b.x, b.y, b.z, heightOf(b)), `inside something at ${b.x}, ${b.y}, ${b.z}`);
  }
  return b;
}
const eye = (b: Jumper) => eyeOf(b);
const near = (a: number, b: number, e: number, what = '') => assert.ok(Math.abs(a - b) < e, `${what} ${a} is not ${b}`);

test('in deep water they float with their heads out, bobbing, and swim about at the surface', () => {
  const w = sea();
  const b = put(12, -1.5);
  go(w, b, 3);
  let lo = Infinity;
  let hi = -Infinity;
  go(w, b, 4, {}, () => {
    lo = Math.min(lo, eye(b));
    hi = Math.max(hi, eye(b));
  });
  assert.ok(b.swim && !b.swim.under && !b.crouch);
  assert.ok(lo > SEA + 0.2 && hi < SEA + 0.5 && hi - lo > 0.04 && hi - lo < 0.2, `${lo} to ${hi}`);
  go(w, b, 2, { fwd: 1, yaw: 0 });
  near(-b.vz, PACE * 0.95, 0.1, 'at the surface');
  assert.ok(!b.swim!.under);
  go(w, b, 2, { fwd: 1, yaw: 0, pitch: -0.3 });
  assert.ok(!b.swim!.under, 'looking down a little to aim');
});
test('they go under by looking down and swimming, or with C, and come up by looking up, or with Space', () => {
  const w = sea();
  for (const [down, up] of [
    [
      { fwd: 1, pitch: -1 },
      { fwd: 1, pitch: 1 },
    ],
    [{ b: CROUCH }, { b: JUMP }],
  ] as const) {
    const b = put(12, SEA - 1.3);
    go(w, b, 1);
    go(w, b, 2, down);
    assert.ok(b.swim?.under && eye(b) < SEA - 2.5, `${eye(b)}`);
    assert.ok(b.crouch, 'a smaller body');
    const y = b.y;
    go(w, b, 3);
    near(b.y, y, 1.8, 'they glide on a little and stay down');
    go(w, b, 4, up);
    go(w, b, 1);
    assert.ok(b.swim && !b.swim.under && eye(b) > SEA + 0.2, `${eye(b)}`);
  }
});
test('under water they go where they look at 3.2 m/s, or 5.5 with fins, and glide a little once they stop', () => {
  const w = sea();
  for (const fins of [undefined, true] as const) {
    const b = put(8, -8, 0, { ...(fins ? { fins } : {}), swim: { under: true, t: 0 }, crouch: true });
    go(w, b, 1.5, { fwd: 1, yaw: 0, pitch: -0.2 });
    near(Math.hypot(b.vx, b.vy, b.vz), fins ? FINS : PACE, 0.1, 'speed');
    assert.ok(b.vy < -0.5);
    const z = b.z;
    go(w, b, 2);
    assert.ok(z - b.z > 1 && z - b.z < 5, `glides ${z - b.z}`);
    assert.ok(Math.hypot(b.vx, b.vy, b.vz) < 0.6);
  }
});
test('from a height they are slowed, come to no harm and float back up by themselves', () => {
  const w = sea();
  const b = put(12, 14);
  let low = 0;
  let worst = 0;
  let was = 0;
  go(w, b, 6, {}, () => {
    low = Math.min(low, b.y);
    worst = Math.max(worst, Math.abs(b.vy - was));
    was = b.vy;
  });
  assert.ok(low < SEA - 2 && low > SEA - 7, `down to ${low}`);
  assert.ok(worst < 4, `a jolt of ${worst} m/s in a tick`);
  assert.ok(b.swim && !b.swim.under && eye(b) > SEA + 0.2);
});
test('a beach takes them off their feet and gives them back with no jolt', () => {
  const w = sea();
  const b = put(-20, 0, 0, { ground: true });
  let was = b.y;
  let worst = 0;
  let still = 0;
  const each = () => {
    worst = Math.max(worst, b.ground ? 0 : Math.abs(b.y - was));
    was = b.y;
    if (b.vx && Math.abs(b.vx) < 1.5) still++;
  };
  go(w, b, 4, { fwd: 1, yaw: E }, each);
  assert.ok(b.swim && b.x > -8, `${b.x}`);
  assert.ok(eye(b) > SEA);
  still = 0;
  go(w, b, 0.6, { fwd: 1, yaw: W });
  go(w, b, 5.4, { fwd: 1, yaw: W }, each);
  assert.ok(!b.swim && b.ground && b.x < -21, `${b.x}, ${b.y}`);
  assert.ok(worst < 0.1, `${worst} m in a tick`);
  assert.ok(still < 3, `held up for ${still} ticks`);
});
test('they climb out onto a dock, a rock or the side of a boat up to a metre over the water, and no higher', () => {
  for (const top of [0.1, 0.4, 0.95, 1.1]) {
    const w = sea(k => k.box(12, 1, 4, '#a86', 18, SEA + top - 1, 0));
    const b = put(8, SEA - 1.3);
    go(w, b, 4, { fwd: 1, yaw: E });
    near(b.y, SEA + top, 0.01, `onto ${top}`);
    assert.ok(b.ground && !b.swim);
  }
  const thin = sea(k => k.box(12, 0.2, 4, '#a86', 18, SEA + 0.8, 0));
  const under = put(8, SEA - 1.3);
  let up = false;
  go(thin, under, 4, { fwd: 1, yaw: E, b: JUMP }, () => {
    up ||= under.ground && Math.abs(under.y - SEA - 1) < 0.01;
  });
  assert.ok(up, 'onto a thin one, with Jump');
  const w = sea();
  const b = put(20, SEA - 1.3);
  for (const jump of [0, JUMP]) {
    go(w, b, 4, { fwd: 1, yaw: E, b: jump });
    assert.ok(b.swim && !b.swim.under && b.x < 24, 'a quay needs a ladder');
  }
});
test('a bank by the shallows is no harder to get up once they stand', () => {
  const w = sea(k => k.dig(-19, -20, -17, 20, 0.5));
  const b = put(-14, SEA - 1.3);
  go(w, b, 5, { fwd: 1, yaw: W });
  assert.ok(b.x < -17 && b.y > -0.7, `${b.x}, ${b.y}`);
});
test('a ladder takes them up out of the water', () => {
  const w = sea(k => k.ladder(23.8, 0, -3, 2.4, 'w'));
  const b = put(20, SEA - 1.3);
  go(w, b, 4, { fwd: 1, yaw: E });
  assert.ok(b.x > 24 && b.y > 2.3, `${b.x}, ${b.y}`);
});
test('the edge of a ladder caught at an angle takes them up out of the water and onto the quay', () => {
  const w = sea(k => k.ladder(23.8, 0, -3, 2.4, 'w'));
  const b = put(22.5, SEA - 1.3, 0.7);
  go(w, b, 4, { fwd: 1, side: 0.05, yaw: E });
  assert.ok(b.ground && b.x > 24, `${b.x}, ${b.y}, ${b.z}`);
  near(b.y, 2.4, 0.01);
});
test('holes and hatches of 1.6 m are easy to get through, even a little off the middle', () => {
  const wall = sea(k => {
    k.box(0.4, 13, 19.2, '#777', 12, -13, -10.4);
    k.box(0.4, 13, 19.2, '#777', 12, -13, 10.4);
    k.box(0.4, 5, 1.6, '#777', 12, -13, 0);
    k.box(0.4, 7, 1.6, '#777', 12, -6.4, 0);
  });
  for (const [dy, dz] of [
    [0.2, 0],
    [0.5, 0.6],
    [-0.2, -0.7],
    [0.1, 0.8],
  ]) {
    const b = put(8, -8 + dy, dz, { swim: { under: true, t: 0 }, crouch: true });
    go(wall, b, 4, { fwd: 1, yaw: E });
    assert.ok(b.x > 13, `${dy}, ${dz}: ${b.x}, ${b.y}, ${b.z}`);
  }
  const floor = sea(k => {
    k.box(3.2, 0.4, 8, '#777', 9.6, -7, 0);
    k.box(3.2, 0.4, 8, '#777', 14.4, -7, 0);
    k.box(1.6, 0.4, 3.2, '#777', 12, -7, -2.4);
    k.box(1.6, 0.4, 3.2, '#777', 12, -7, 2.4);
  });
  for (const [dx, dz] of [
    [0, 0],
    [0.6, 0.5],
    [-0.8, 0.1],
  ]) {
    const b = put(12 + dx, -4, dz, { swim: { under: true, t: 0 }, crouch: true });
    go(floor, b, 3, { b: CROUCH });
    assert.ok(b.y < -8.2, `down ${b.y}`);
    go(floor, b, 4, { b: JUMP });
    assert.ok(b.y > -4, `up ${b.y}`);
  }
});
test('breath lasts 30 s, comes back quickly at the surface, and the last of it draws them up', () => {
  const w = sea();
  const b = put(12, -9, 0, { swim: { under: true, t: 0 }, crouch: true });
  go(w, b, 10);
  assert.equal(b.breath, BREATH - 600);
  go(w, b, 19.8);
  assert.ok(b.breath! < 20 && b.y < -8, `${b.y}`);
  go(w, b, 2.5, { b: CROUCH });
  assert.equal(b.breath, 0);
  assert.ok(b.y > -6, 'up they go, whatever they press');
  go(w, b, 5);
  assert.equal(b.breath, undefined);
  assert.ok(!b.swim!.under);
});
test('only under a roof does it run out for good', () => {
  const roofed = sea(k => k.box(12, 0.5, 12, '#777', 12, -5, 0));
  const b = put(12, -9, 0, { swim: { under: true, t: 0 }, crouch: true, breath: 30 });
  go(roofed, b, 5);
  assert.ok(b.breath! < 0 && b.breath! > -LAST);
  go(roofed, b, 5);
  assert.equal(b.breath, -LAST);
  const c = put(12, -9, 0, { swim: { under: true, t: 0 }, crouch: true, breath: 30 });
  go(roofed, c, 4, { fwd: 1, yaw: E });
  go(roofed, c, 3);
  assert.ok(c.breath! > 0 || c.breath === undefined, 'they can still swim out from under it');
});
test('a tank and bubbles from the bed let them stay down', () => {
  const w = sea(k => k.mark('vent', 12, -13, 0));
  const tank = put(4, -9, 0, { scuba: true, swim: { under: true, t: 0 }, crouch: true });
  go(w, tank, 60);
  assert.equal(tank.breath, undefined);
  const b = put(12, -13, VENT - 0.5, { swim: { under: true, t: 0 }, crouch: true, breath: 300 });
  go(w, b, 4);
  assert.equal(b.breath, undefined);
  b.z += 3;
  go(w, b, 1);
  assert.equal(b.breath, BREATH - 60);
});
test('a room of air has a dry floor to come out onto and walk about on, and breath in it', () => {
  // Its floor at -9 with a pool in the middle, walls and a roof.
  const w = sea(k => {
    for (const s of [-1, 1]) {
      k.box(4.2, 0.5, 12, '#777', 12 + s * 3.1, -9.5, 0);
      k.box(2, 0.5, 4.8, '#777', 12, -9.5, s * 3.6);
      k.box(0.4, 4, 12, '#777', 12 + s * 5.2, -9, 0);
      k.box(10, 4, 0.4, '#777', 12, -9, s * 6);
    }
    k.box(11, 0.5, 12.4, '#777', 12, -5, 0);
    k.air(6.8, -9, -6, 17.2, -5, 6);
  });
  const b = put(12, -12, 0, { swim: { under: true, t: 0 }, crouch: true, breath: 400 });
  go(w, b, 3, { b: JUMP });
  go(w, b, 1);
  assert.ok(b.swim && !b.swim.under, 'afloat in the pool');
  near(eye(b), -9 + 0.35, 0.15, 'eyes over it');
  assert.ok(b.breath === undefined || b.breath > 400);
  go(w, b, 1.5, { fwd: 1, yaw: E });
  assert.ok(!b.swim && b.ground);
  near(b.y, -9, 0.01, 'the floor');
  assert.ok(b.x > 13);
  go(w, b, 1);
  assert.ok(!b.crouch && !b.wade);
  go(w, b, 2, { fwd: 1, yaw: W });
  assert.ok(b.y < -9 || b.x < 11, 'and back over or into the pool');
});
test('they stop swimming wherever there is no sea over them', () => {
  const w = sea();
  const dry = put(-25, 0, 0, { swim: { t: 5 }, breath: 100 });
  go(w, dry, 0.1);
  assert.ok(!dry.swim && dry.breath! > 100);
});
test('they shoot as steadily as on foot from the surface', () => {
  const w = sea();
  const b = put(12, SEA - 1.3);
  const m = newWeapon();
  go(w, b, 2, {}, undefined, m);
  near(m.loose, LOOSE.still, 0.002, 'loose');
  let shots = 0;
  const c = tidy({ ...IDLE, b: FIRE | holding(m.gun) });
  for (let i = 0; i < 60; i++) {
    if (step(w, b, m, c, false)) shots++;
  }
  assert.ok(shots > 3);
});
test('the same controls come out the same from any view of it, as a browser carries on from one', () => {
  const w = sea(k => {
    k.box(4, 0.4, 4, '#a86', 14, SEA, 4);
    k.box(8, 0.5, 8, '#777', 10, -5, -8);
  });
  const m = newWeapon();
  let r = 7;
  const rnd = () => ((r = (Math.imul(r ^ (r >>> 13), 0x5bd1e995) + 12345) | 0) >>> 0) / 2 ** 32;
  for (const extra of [{}, { fins: true }, { scuba: true }] as Partial<Jumper>[]) {
    let b = put(8, 3, 0, extra);
    let a = structuredClone(b);
    let n = structuredClone(m);
    let k = tidy(IDLE);
    for (let i = 0; i < 3000; i++) {
      if (i % 20 === 0)
        k = tidy({
          ...IDLE,
          fwd: rnd() < 0.7 ? 1 : 0,
          side: rnd() < 0.3 ? 1 : 0,
          yaw: rnd() * 6 - 3,
          pitch: rnd() * 2.4 - 1.2,
          b: (rnd() < 0.3 ? JUMP : 0) | (rnd() < 0.2 ? CROUCH : 0) | (rnd() < 0.2 ? GADGET : 0),
        });
      if (i % 2 === 0) {
        a = JSON.parse(JSON.stringify(b));
        n = JSON.parse(JSON.stringify(m));
      }
      const was = JSON.stringify(b);
      const old = b.swim;
      step(w, b, m, k, false);
      step(w, a, n, k, false);
      assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), was);
      if (old) assert.ok(b.swim !== old, 'replaced, not changed');
    }
  }
});
