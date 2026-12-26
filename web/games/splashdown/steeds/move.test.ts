import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../fight/messages.ts';
import { groundAt, indexWorld, type Box, type World } from '../../../engine/world.ts';
import { island } from '../island.ts';
import { waterAt } from '../fleet/solid.ts';
import { strew } from '../toys/toy.ts';
import { TALL, clear, room } from './ground.ts';
import { KINDS, SPEC, type Name } from './kinds.ts';
import { AFLOAT, ALOFT, BALKS, TUCKED, UNDER, moveOn, standing, type Steed } from './move.ts';

/**
 * A wide level field and a bay, cut into the island so that these go on working as it changes. `cut` may shape the
 * field further, and `boxes` stand on it.
 */
const FIELD = [8, -21] as const;
const BAY = [175, 10] as const;
function field(cut?: (x: number, z: number) => number | undefined, boxes: Partial<Box>[] = []): World {
  const w = island();
  const h = w.terrain.h.slice();
  const on = (x: number, z: number, [cx, cz]: readonly [number, number], r: number) =>
    Math.abs(x - cx) < r && Math.abs(z - cz) < r;
  for (let i = 0; i < h.length; i++) {
    const x = (i % w.w) - w.w / 2 + 0.5;
    const z = Math.floor(i / w.w) - w.d / 2 + 0.5;
    if (on(x, z, FIELD, 60)) h[i] = cut?.(x - FIELD[0], z - FIELD[1]) ?? 4;
    else if (on(x, z, BAY, 50)) h[i] = -13;
  }
  return indexWorld({
    ...w,
    terrain: { ...w.terrain, h },
    water: w.water.filter(q => q.deep),
    boxes: [
      ...w.boxes.filter(
        b => !on((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, FIELD, 64) && !on((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, BAY, 54),
      ),
      ...boxes.map(b => ({ c: '#fff', ...b }) as Box),
    ],
  });
}
const flat = field();
const LEGS = KINDS.filter(k => k !== 'dolphin');
const fast = (q: { vx: number; vz: number }) => Math.hypot(q.vx, q.vz);
const at = (kind: Name, x = 0, z = 0, yaw = 0) => standing(0, kind, FIELD[0] + x, 4, FIELD[1] + z, yaw);
const out = () => standing(0, 'dolphin', BAY[0], -0.7, BAY[1] + 30, 0);
function run(w: World, q: Steed, seconds: number, k: Partial<K.Control>, each?: (q: Steed, was: Steed) => void) {
  for (let i = 0; i < seconds * 60; i++) {
    const was = q;
    q = moveOn(w, q, K.tidy({ ...K.IDLE, ...k }));
    each?.(q, was);
  }
  return q;
}

test('thousands of random turns over the real island leave every steed on it, in the open, whole and no faster than it goes', () => {
  const w = island();
  let s = 5;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const kind of KINDS) {
    for (let go = 0; go < 14; go++) {
      const spec = SPEC[kind];
      const sea = kind === 'dolphin';
      let q: Steed | null = null;
      while (!q) {
        const x = (rnd() - 0.5) * (w.w - 20);
        const z = (rnd() - 0.5) * (w.d - 20);
        const yaw = rnd() * 6.2;
        const top = waterAt(w, x, z);
        const y = sea ? (top?.y ?? 0) - 0.2 : groundAt(w, x, z);
        if (
          sea === !!top &&
          (!sea || y - groundAt(w, x, z) > 2) &&
          (sea ? clear(w, kind, x, y, z, yaw, TALL) : room(w, kind, x, y, z, yaw, 0, 0.6, TALL))
        )
          q = standing(0, kind, x, y, z, yaw);
      }
      let k = K.IDLE;
      for (let t = 0; t < 1200; t++) {
        if (t % 40 === 0)
          k = K.tidy({
            b: (rnd() < 0.3 ? K.JUMP : 0) | (rnd() < 0.2 ? K.CROUCH : 0),
            fwd: rnd() < 0.8 ? 1 : -1,
            side: rnd() < 0.4 ? 0 : rnd() * 2 - 1,
            yaw: rnd() * 6,
            pitch: 0,
          });
        if (rnd() < 0.002) q = { ...q, wild: 100, flee: rnd() * 6 };
        const was: Steed = q;
        const told = JSON.stringify(was);
        q = moveOn(w, was, k);
        assert.equal(JSON.stringify(was), told, 'what it was is not changed');
        const where = `${kind} at ${q.x.toFixed(1)}, ${q.y.toFixed(1)}, ${q.z.toFixed(1)}`;
        for (const n of Object.values(q)) assert.ok(typeof n !== 'number' || Number.isFinite(n), where);
        assert.ok(fast(q) <= spec.top * 1.13, `${where} goes ${fast(q)}`);
        assert.ok(q.y + 0.75 > groundAt(w, q.x, q.z), `${where} is in the ground`);
        assert.ok(
          sea
            ? clear(w, kind, q.x, q.y, q.z, q.yaw, 0)
            : [0.6, 1.2, 1.9, 2.2].some(climb => room(w, kind, q!.x, q!.y, q!.z, q!.yaw, Math.sin(q!.pitch), climb, 0)),
          `${where} is in a wall`,
        );
        // The same from what its rider's browser is sent.
        if (t % 97 === 0)
          assert.deepEqual(
            JSON.parse(JSON.stringify(moveOn(w, JSON.parse(told) as Steed, k))),
            JSON.parse(JSON.stringify(q)),
          );
      }
    }
  }
});
test('each gets to its own speed on level ground and stays level, and the ostrich is the fastest and the tortoise the slowest', () => {
  const got = LEGS.map(kind => {
    const q = run(flat, at(kind, 0, 50), kind === 'bison' ? 6 : 3.5, { fwd: 1 }, q =>
      assert.ok(Math.abs(q.y - 4) < 0.02 && !(q.on & ALOFT), `${kind} ${q.y}`),
    );
    assert.ok(fast(q) > SPEC[kind].top * 0.93 && fast(q) <= SPEC[kind].top + 0.01, `${kind} ${fast(q)}`);
    return [fast(q), kind] as const;
  }).sort((a, b) => a[0] - b[0]);
  assert.equal(got[0][1], 'tortoise');
  assert.equal(got[got.length - 1][1], 'ostrich');
});
test('a bison is slow to get going and goes on a long way once it is let go, and a horse is neither', () => {
  const after = (kind: Name) => {
    const a = run(flat, at(kind, 0, 55), 1, { fwd: 1 });
    const b = run(flat, a, 5, { fwd: 1 });
    const c = run(flat, b, 5, {});
    return { start: fast(a) / SPEC[kind].top, stops: Math.hypot(c.x - b.x, c.z - b.z) };
  };
  const bison = after('bison');
  const horse = after('horse');
  assert.ok(bison.start < horse.start * 0.6, `${bison.start} ${horse.start}`);
  assert.ok(bison.stops > horse.stops * 1.8, `${bison.stops} ${horse.stops}`);
});
test('it comes round to wherever its rider means to go, whichever way they look, and wider the faster it goes', () => {
  for (const kind of LEGS) {
    // Looking to the left and going to the right of that is straight on.
    const on = run(flat, at(kind, 0, 40), 2, { side: 1, yaw: Math.PI / 2 });
    assert.ok(Math.abs(on.yaw) < 0.02 && on.z < FIELD[1] + 40 && Math.abs(on.x - FIELD[0]) < 0.1, kind);
    const about = run(flat, at(kind), 5, { fwd: 1, yaw: Math.PI });
    assert.ok(Math.abs(Math.abs(about.yaw) - Math.PI) < 0.05 && about.z > FIELD[1], `${kind} turns round`);
  }
  const wide = (q: Steed) => {
    let far = 0;
    const x = q.x;
    run(flat, q, 4, { fwd: 1, yaw: Math.PI }, o => {
      far = Math.max(far, Math.abs(o.x - x));
    });
    return far;
  };
  assert.ok(wide(run(flat, at('horse', 0, 50), 3, { fwd: 1 })) > wide(at('horse')) * 2);
  assert.ok(wide(run(flat, at('horse', 0, 50), 3, { fwd: 1 })) > wide(run(flat, at('ostrich', 0, 50), 3, { fwd: 1 })));
});
test('pulling back slows it, and then it steps back without turning about', () => {
  for (const kind of LEGS) {
    const q = run(flat, run(flat, at(kind), 2, { fwd: 1 }), 6, { fwd: -1 });
    assert.ok(Math.abs(q.yaw) < 0.01 && q.vz > 0.4 && fast(q) <= SPEC[kind].back + 0.01, `${kind} ${q.vz}`);
  }
});
test('uneven ground is as smooth as a slope to it, up and down again, with its feet never far off it', () => {
  // Up in the island's steps of half a metre, across a flat top, and down.
  const hill = field((_x, z) => 4 + Math.max(0, Math.min(5, Math.floor((30 - Math.abs(z)) / 2) * 0.5)));
  for (const kind of LEGS) {
    let top = 0;
    let jolt = 0;
    let rise = 0;
    const q = run(hill, at(kind, 0, 45), kind === 'tortoise' ? 46 : 9, { fwd: 1 }, (q, was) => {
      top = Math.max(top, q.y);
      jolt = Math.max(jolt, Math.abs(q.y - was.y - rise));
      rise = q.y - was.y;
      assert.ok(q.y > groundAt(hill, q.x, q.z) - 0.55, `${kind} is under it by ${groundAt(hill, q.x, q.z) - q.y}`);
      if (!(q.on & ALOFT))
        assert.ok(q.y < groundAt(hill, q.x, q.z) + 0.7, `${kind} floats ${q.y - groundAt(hill, q.x, q.z)}`);
    });
    assert.ok(top > 8.6 && q.z < FIELD[1] - 30, `${kind} got to ${top} and ${q.z - FIELD[1]}`);
    assert.ok(jolt < 0.09, `${kind} jolts ${jolt}`);
  }
});
test('a horse at a gallop takes a fence by itself, one at a walk stops at it, and a wall is a wall', () => {
  const rail = (y1: number) =>
    field(undefined, [{ x0: FIELD[0] - 30, x1: FIELD[0] + 30, y0: 4, y1, z0: FIELD[1], z1: FIELD[1] + 0.2 }]);
  let up = 0;
  const over = run(rail(5.2), at('horse', 0, 25), 4, { fwd: 1 }, q => {
    up = Math.max(up, q.y - 4);
  });
  assert.ok(over.z < FIELD[1] - 5 && up > 0.9, `${over.z - FIELD[1]}, ${up} m up`);
  // Nor is it caught there for good, however long they push.
  const walks = run(rail(5.2), at('horse', 0, 3), 0.8, { fwd: 0.2 });
  assert.ok(walks.z > FIELD[1], 'it stops');
  const wall = run(rail(8), at('horse', 0, 25), 3, { fwd: 1 });
  assert.ok(wall.z > FIELD[1] + 0.5 && Math.abs(wall.x - FIELD[0]) < 3, `${wall.z - FIELD[1]}`);
});
test('it goes round a tent that somebody has pitched for the match, and never through it', () => {
  const w = field();
  const tent = { x: FIELD[0] + 0.4, z: FIELD[1] - 20, r: 0.8, y0: 4, y1: 6 };
  strew(w, [tent]);
  for (const kind of LEGS) {
    let near = 9;
    const end = run(w, at(kind), kind === 'tortoise' ? 40 : 12, { fwd: 1 }, q => {
      for (const a of SPEC[kind].posts)
        near = Math.min(near, Math.hypot(q.x - Math.sin(q.yaw) * a - tent.x, q.z - Math.cos(q.yaw) * a - tent.z));
    });
    assert.ok(near > tent.r + SPEC[kind].post - 0.15, `${kind} ${near}`);
    assert.ok(near < 3 && end.z < tent.z - 3, `${kind} ${near} ${end.z - tent.z}`);
  }
});
test('a jump goes up and lands, and holding Jump is one jump', () => {
  for (const kind of LEGS) {
    let up = 0;
    let jumps = 0;
    const q = run(flat, run(flat, at(kind, 0, 40), 2, { fwd: 1 }), 3, { fwd: 1, b: K.JUMP }, (q, was) => {
      up = Math.max(up, q.y - 4);
      if (q.on & ALOFT && !(was.on & ALOFT)) jumps++;
    });
    assert.equal(jumps, SPEC[kind].jump ? 1 : 0, kind);
    assert.ok(!(q.on & ALOFT) && Math.abs(q.y - 4) < 0.02, `${kind} is down again`);
    if (SPEC[kind].jump) assert.ok(up > 0.35 && up < 2, `${kind} ${up}`);
  }
});
test('it won’t go under what is too low for whoever is on it, though it would by itself', () => {
  const lintel = field(undefined, [
    { x0: FIELD[0] - 30, x1: FIELD[0] + 30, y0: 6.45, y1: 9, z0: FIELD[1] - 2, z1: FIELD[1] },
  ]);
  const k = K.tidy({ ...K.IDLE, fwd: 0.4 });
  const ridden = run(lintel, at('horse', 0, 6), 1.2, { fwd: 1 });
  assert.ok(ridden.z > FIELD[1], `${ridden.z - FIELD[1]}`);
  let alone = at('horse', 0, 6);
  for (let i = 0; i < 180; i++) alone = moveOn(lintel, alone, k, undefined, undefined, undefined, false);
  assert.ok(alone.z < FIELD[1] - 2, `${alone.z - FIELD[1]}`);
  const low = run(lintel, at('horse', 0, 6), 2, { fwd: 1, b: K.CROUCH });
  assert.ok(low.z < FIELD[1] - 2, 'bent low they get through');
});
test('a horse pulls up at the edge of a long drop, and goes over if they jump it', () => {
  const cliff = field((_x, z) => (z < 0 ? -6 : 4));
  let balked = false;
  const q = run(cliff, at('horse', 0, 30), 3.4, { fwd: 1 }, q => {
    balked ||= !!(q.on & BALKS);
  });
  assert.ok(q.y > 3.9 && balked, `${q.y}`);
  const over = run(cliff, at('horse', 0, 12), 3, { fwd: 1, b: K.JUMP });
  assert.ok(over.y < 0 || run(cliff, q, 2, { fwd: 1, b: K.JUMP }).y < 0, 'over it goes');
  const bison = run(cliff, at('bison', 0, 40), 8, { fwd: 1 });
  assert.ok(bison.y > -7, 'a bison is no worse for it');
});
test('a moose goes on through deep water as fast as over land, a horse swims it slowly, and an ostrich won’t have it', () => {
  const lake = field((_x, z) => (Math.abs(z) < 14 ? -5 : 1));
  const cross = (kind: Name, s: number) =>
    run(lake, { ...at(kind, 0, 30), y: 1 }, s, { fwd: 1 }, (q, was) => {
      if (q.on & AFLOAT) assert.ok(Math.abs(q.y - was.y) < 0.2);
    });
  const w = {
    ...lake,
    water: [
      ...lake.water,
      { x0: FIELD[0] - 60, x1: FIELD[0] + 60, z0: FIELD[1] - 14, z1: FIELD[1] + 14, y: 0, deep: true as const },
    ],
  };
  assert.ok(waterAt(w, FIELD[0], FIELD[1]));
  Object.assign(lake, w);
  const moose = cross('moose', 8);
  assert.ok(moose.z < FIELD[1] - 15, `across, ${moose.z - FIELD[1]} ${moose.y} ${moose.on} ${moose.jam}`);
  const horse = cross('horse', 5);
  assert.ok(horse.z < FIELD[1] + 12 && horse.z > FIELD[1] - 10 && horse.on & AFLOAT, `${horse.z - FIELD[1]}`);
  assert.ok(cross('horse', 14).z < FIELD[1] - 15, 'and out again');
  assert.ok(cross('ostrich', 1.8).z > FIELD[1] + 12);
});
test('frightened, a horse runs where it likes and only half listens, a moose sits down, and a tortoise is a wall until it is over', () => {
  const bolted = run(flat, { ...at('horse'), wild: 90, flee: Math.PI / 2 }, 1.4, { fwd: 1, yaw: 0 });
  assert.ok(fast(bolted) > 8 && bolted.x < FIELD[0] - 4, 'off to the left');
  for (const kind of ['moose', 'tortoise'] as const) {
    const q = run(flat, { ...at(kind), wild: 90 }, 1, { fwd: 1 });
    assert.ok(q.on & TUCKED && fast(q) < 0.05, kind);
    assert.ok(fast(run(flat, q, 3, { fwd: 1 })) > 1, 'and then goes on');
  }
});
test('a dolphin keeps its rider up, leaps clear of the water at speed, dives while they ask, and never swims ashore', () => {
  let high = -9;
  const going = run(flat, out(), 3, { fwd: 1 }, q => {
    high = Math.max(high, q.y);
  });
  assert.ok(fast(going) > 12 && Math.abs(going.y + 0.72) < 0.25 && high < -0.3, `${going.y} ${high}`);
  let up = -9;
  let aloft = 0;
  const leapt = run(flat, going, 2.4, { fwd: 1, b: K.JUMP }, q => {
    up = Math.max(up, q.y);
    if (q.on & ALOFT) aloft++;
  });
  assert.ok(up > 0.9 && aloft > 40, `${up} ${aloft}`);
  assert.ok(leapt.y < 0);
  const deep = run(flat, out(), 1.5, { fwd: 1, b: K.CROUCH });
  assert.ok(deep.on & UNDER && deep.y < -4, `${deep.y}`);
  assert.ok(run(flat, deep, 3, { fwd: 1 }).y > -1.2, 'and up again');
  const beach = field((_x, z) => (z < 0 ? 1 : -9));
  const w = Object.assign(beach, {
    water: [
      ...beach.water,
      { x0: FIELD[0] - 60, x1: FIELD[0] + 60, z0: FIELD[1], z1: FIELD[1] + 60, y: 0, deep: true },
    ],
  });
  const q = run(w, { ...at('dolphin', 0, 40), y: -0.2 }, 6, { fwd: 1 }, q => assert.ok(q.z > FIELD[1]));
  assert.ok(q.z < FIELD[1] + 4);
});
test('down an alley too narrow to turn round in, one asked to come back backs out and then turns', () => {
  const wall = (x0: number, z0: number, x1: number, z1: number) => ({
    x0: FIELD[0] + x0,
    x1: FIELD[0] + x1,
    y0: 4,
    y1: 8,
    z0: FIELD[1] + z0,
    z1: FIELD[1] + z1,
  });
  const w = field(undefined, [wall(-1.6, -3, -1.1, 2), wall(1.1, -3, 1.6, 2), wall(-1.6, -3.5, 1.6, -3)]);
  for (const kind of LEGS) {
    const q = run(w, run(w, at(kind, 0, 6), kind === 'tortoise' ? 6 : 3, { fwd: 1 }), kind === 'tortoise' ? 20 : 10, {
      fwd: 1,
      yaw: 3.1,
    });
    assert.ok(q.z > FIELD[1] + 5 && Math.cos(q.yaw) < -0.9, `${kind} at ${q.z - FIELD[1]}, facing ${q.yaw}`);
  }
});
test('a dolphin flops back off a pier it came down on, and ducks under one that is in its way', () => {
  const pier = (y0: number, y1: number) =>
    field(undefined, [{ x0: BAY[0] - 20, x1: BAY[0] + 20, y0, y1, z0: BAY[1] - 2, z1: BAY[1] + 2 }]);
  const on = pier(-2, 0);
  const lies = run(on, { ...out(), y: 1.2, z: BAY[1] }, 0.6, {});
  assert.ok(lies.y > 0 && !(lies.on & AFLOAT));
  const back = run(on, lies, 5, { fwd: 1 });
  assert.ok(back.on & AFLOAT && back.z < BAY[1] - 2, `${back.y} ${back.z}`);
  const past = run(pier(-0.3, 0.2), out(), 9, { fwd: 1 });
  assert.ok(past.z < BAY[1] - 3 && !(past.on & UNDER), `${past.y} ${past.z}`);
});
test('shut in where it can’t turn, one is let out in a while, onto open ground, and pushing at a wall never puts it through that', () => {
  const wall = (x0: number, z0: number, x1: number, z1: number) => ({
    x0: FIELD[0] + x0,
    x1: FIELD[0] + x1,
    y0: 4,
    y1: 9,
    z0: FIELD[1] + z0,
    z1: FIELD[1] + z1,
  });
  const pen = field(undefined, [
    wall(-2, -2.6, -1.5, 2.6),
    wall(1.5, -2.6, 2, 2.6),
    wall(-2, -2.6, 2, -2.1),
    wall(-2, 2.1, 2, 2.6),
  ]);
  const long = field(undefined, [wall(-30, -4, 30, -3)]);
  for (const kind of LEGS) {
    let q = at(kind);
    for (let i = 0; i < 12; i++) q = run(pen, q, 1, { fwd: 1, yaw: i * 2.4 });
    assert.ok(
      Math.max(Math.abs(q.x - FIELD[0]), Math.abs(q.z - FIELD[1])) > 2.6 &&
        room(pen, kind, q.x, q.y, q.z, q.yaw, 0, 0.6, TALL) &&
        Math.abs(q.y - 4) < 0.1,
      `${kind} at ${q.x - FIELD[0]}, ${q.z - FIELD[1]}`,
    );
    q = at(kind);
    for (let i = 0; i < 24; i++)
      q = run(long, q, 0.5, { fwd: 1, yaw: i % 2 ? 0.7 : -0.7 }, q =>
        assert.ok(q.z > FIELD[1] - 3, `${kind} through the wall`),
      );
  }
});
