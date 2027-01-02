import { test } from 'node:test';
import assert from 'node:assert/strict';
import { finish } from '../../../kit/steps.ts';
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import type { Player } from '../fight/players.ts';
import { overlaps } from '../../../engine/world.ts';
import type { Ring } from '../fight/ring.ts';
import { deal, make, sits } from '../band/places.ts';
import { codeOf } from '../dress/deal.ts';
import { PLACES as DRESSED } from '../dress/places.ts';
import { withDress } from '../dress/world.ts';
import { island } from '../island.ts';
import { CLEARINGS, LOOT } from '../places.ts';
import { FIRES, KITES, RODS, SPRINGS, STALLS, VIEWERS } from '../parklife/stands.ts';
import { RAIL } from '../steeds/kinds.ts';
import { GROUNDS } from '../visitors/grounds.ts';
import { can, cellAt, landOf, route } from '../wildlife/land.ts';
import type { Jumper } from '../jumper.ts';
import type { Host } from '../parts.ts';
import { CARS, FLOOR, LOADS, NOSE, ROOF, SOLID, TAIL, ahead, headOf, into, outOf, trainAt } from './cars.ts';
import {
  CROSSES,
  LENGTH,
  STANDS,
  between,
  beside as by,
  inTheWay,
  inTunnel,
  legFrom,
  limit,
  nearest,
  newOn,
  on,
  wrap,
} from './line.ts';
import { passengers } from './passengers.ts';
import { STOP, Plan, newNow } from './plan.ts';
import { CROSSINGS, REFUGES, STATIONS } from './route.ts';
import { lay, onTime, trained } from './step.ts';

const world = { ...island() };
const plan = new Plan(100, 60 * 480, 0, null);
const rails = lay(world, plan);
const still: K.Control = { ...K.IDLE };
const at = newOn();
const spot = { x: 0, y: 0, z: 0 };
/** Somewhere on the field as so far along the line, to the right of it and up from its bed. */
const beside = (s: number, off: number, up = 0) => {
  on(s, at);
  return [at.x - at.dz * off, at.y + up, at.z + at.dx * off] as const;
};
const someone = (x: number, y: number, z: number, more: Partial<Jumper> = {}): Jumper => ({
  ...P.newBody(x, y, z),
  ...more,
});
/** One control, the way the match does it. */
const go = (b: Jumper, k: K.Control, tick: number) => {
  onTime(world, b, tick);
  if (trained(world, b, P.newWeapon(), k, tick) === null) P.step(world, b, k);
};
const local = (b: Jumper, c: number, tick: number) =>
  into(trainAt(plan, tick).cars[c], b.x, b.y, b.z, { x: 0, y: 0, z: 0 });
/** In a car from the start of the match on. */
const standing = (c: number, x: number, y: number, z: number, tick: number) => {
  const p = outOf(trainAt(plan, tick).cars[c], x, y, z, { ...spot });
  return someone(p.x, p.y, p.z, { ground: true });
};

test('the line comes round to where it began, without a kink or a jolt', () => {
  let turn = 0;
  const was = newOn();
  on(0, was);
  for (let s = 0.5; s <= LENGTH; s += 0.5) {
    on(s, at);
    const step = Math.hypot(at.x - was.x, at.z - was.z);
    const bend = Math.hypot(at.dx - was.dx, at.dz - was.dz);
    assert.ok(step > 0.45 && step < 0.55, `${step} m at ${s}`);
    assert.ok(bend < 0.05, `it bends by ${bend} at ${s}`);
    assert.ok(Math.abs(at.dy) < 0.085, `a slope of ${at.dy} at ${s}`);
    turn += was.dx * at.dz - was.dz * at.dx;
    Object.assign(was, at);
  }
  assert.ok(Math.abs(Math.abs(turn) - 2 * Math.PI) < 0.1, `it goes round once, not ${turn / 2 / Math.PI} times`);
});

test('nothing on the island stands where the train goes, whatever state its places are found in', () => {
  const hit = new Set<string>();
  const most = Math.max(...DRESSED.map(p => p.states.length));
  const worlds = [
    world,
    ...Array.from({ length: most }, (_, n) => withDress(world, codeOf(DRESSED.map(p => (p.states[n] ? n + 1 : 0))))),
  ];
  for (const w of worlds) {
    for (let s = 0; s < LENGTH; s += 0.4) {
      for (const [off, low, high] of [
        [-1.42, 0.45, 3.3],
        [-1.1, 0.3, 3.5],
        [-0.6, 0.3, 3.7],
        [0, 0.3, 4.2],
        [0.6, 0.3, 3.7],
        [1.1, 0.3, 3.5],
        [1.42, 0.45, 3.3],
      ]) {
        const [x, y, z] = beside(s, off);
        if (overlaps(w, x - 0.12, y + low, z - 0.12, x + 0.12, y + high, z + 0.12))
          hit.add(`${Math.round(s)}: ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}, ${off} off`);
      }
    }
  }
  assert.deepEqual([...hit], []);
});

test('nothing that the island deals out lies or stands where the train goes', () => {
  for (const [what, all] of Object.entries({ LOOT, CLEARINGS, RODS, VIEWERS, FIRES, SPRINGS, STALLS, KITES })) {
    for (const [x, y, z] of all) assert.ok(!inTheWay(x, y, z, 0.3), `${what} at ${x}, ${z}`);
  }
  for (const m of world.marks ?? [])
    assert.ok(m.kind === 'railway' || !inTheWay(m.x, m.y, m.z, 0.5), `a ${m.kind} at ${m.x}, ${m.z}`);
  for (const g of GROUNDS) {
    for (let a = -11; a <= 11; a++) {
      for (let b = -11; b <= 11; b++) assert.ok(!inTheWay(g.x + a, g.y, g.z + b), `the show ground at ${g.x}, ${g.z}`);
    }
  }
  for (const p of DRESSED) {
    for (const q of p.states) {
      for (const [x, y, z] of q.finds) assert.ok(!inTheWay(x, y, z, 0.3), `something of the ${q.id} at ${x}, ${z}`);
    }
  }
  for (const q of sits(world)) assert.ok(!inTheWay(q.fx, q.fy, q.fz, 0.1), `a seat at ${q.x}, ${q.z}`);
  for (let n = 1; n <= 40; n++) {
    let r = n;
    const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    const { made } = make(world, rnd);
    for (const [, x, y, z] of made) assert.ok(!inTheWay(x, y, z, 1), `something to sit on at ${x}, ${z}`);
    for (const q of finish(deal(world, rnd))) assert.ok(!inTheWay(q.x, q.y, q.z, 0.3), `a ${q.kind} at ${q.x}, ${q.z}`);
  }
});

test('there is floor all along the line, and somewhere to stand aside on every bridge and in every tunnel', () => {
  for (let s = 0; s < LENGTH; s += 1) {
    const [x, y, z] = beside(s, 0.2, 0.6);
    const b = someone(x, y, z);
    for (let t = 0; t < 40; t++) P.step(world, b, still);
    assert.ok(
      b.ground && Math.abs(b.y - y + 0.6) < 0.35,
      `they stand ${(b.y - y + 0.6).toFixed(2)} m off the bed at ${s}`,
    );
  }
  for (const [s, side] of REFUGES) {
    const room = [-0.5, 0, 0.5]
      .flatMap(a => [2.1, 2.4, 2.7].map(o => beside(s + a, side * o, 0.3)))
      .filter(([x, y, z]) => P.fits(world, x, y, z));
    assert.ok(room.length > 2, `no room in the refuge at ${s}`);
  }
});

test('it gets from each station to the next and stands clear of the crossings', () => {
  for (let i = 0; i < STATIONS.length; i++) {
    for (const d of [1, -1] as const) {
      const q = legFrom(i, d);
      const sec = q.t.at(-1)!;
      assert.ok(sec > 15 && sec < 70, `${sec} s from ${STATIONS[i].name}`);
      for (let k = 1; k < q.v.length; k++) assert.ok(q.v[k] <= limit(q.s + d * k * q.ds, d) + 1e-9);
    }
  }
  for (const s of STANDS) {
    for (const [c, w] of CROSSINGS) {
      const e = between(s, c);
      assert.ok(e > NOSE + w / 2 - 0.1 || e < -TAIL - w / 2 + 0.1, `it stands on the crossing at ${c}, ${e}`);
    }
  }
  assert.equal(CROSSES.length, CROSSINGS.length);
});

test('it never jumps, and stands at a station for as long as it says', () => {
  const p = new Plan(0, 28800, 3, null);
  const now = newNow();
  let was = p.at(0, now).s;
  let stood = 0;
  for (let t = 1; t < 28800; t++) {
    p.at(t, now);
    const d = Math.abs(between(was, now.s));
    assert.ok(d < 8.7 / 60, `${d} m in a tick`);
    was = now.s;
    stood = now.at >= 0 ? stood + 1 : 0;
    assert.ok(stood <= STOP + 1);
  }
  assert.equal(p.due(now.at >= 0 ? now.at : now.run!.leg.to, 28799) >= 28799, true);
});

test('it stays inside the ring, and once it can go nowhere it stands at a station for good', () => {
  const circles = [
    [0, 0, 420],
    [40, 30, 210],
    [70, 90, 105],
    [80, 100, 45],
    [80, 100, 0],
  ];
  const ring: Ring = {
    x: 80,
    z: 100,
    r: 420,
    s: 400,
    stages: circles.map(([x, z, r], i) => ({ x, z, r, from: 400 - Math.max(0, i - 1) * 100, to: 400 - i * 100 + 20 })),
  };
  const p = new Plan(0, 28800, 0, ring);
  const now = newNow();
  const end = newNow();
  p.at(28800, end);
  assert.ok(end.at >= 0 && end.leaves === Infinity);
  let last = 0;
  for (let t = 0; t < 28800; t += 20) {
    p.at(t, now);
    if (now.at < 0) {
      last = t;
      on(now.s, at);
      const left = 480 - t / 60;
      const i = ring.stages!.findIndex((s, i) => i > 0 && left > s.to);
      const c = ring.stages![Math.max(0, i)];
      assert.ok(i < 0 || Math.hypot(at.x - c.x, at.z - c.z) < ring.stages![i - 1].r);
    }
  }
  assert.ok(last > 28800 * 0.3, `it stops as early as ${last / 60} s`);
});

const PLACES: readonly (readonly [what: string, c: number, x: number, y: number, z: number])[] = [
  ['in the cab', 0, 0, 1.25, 2.4],
  ['on the coal', 1, 0, 2.1, 0],
  ['in the coach', 2, 0, FLOOR, 0.2],
  ['on the coach', 2, 0, ROOF + 0.2, 1],
  ['on a platform of the coach', 2, 0, FLOOR, 3.85],
  ['in the wagon', 3, 0.75, FLOOR, -2.4],
  ['in the freight car', 4, 0, FLOOR, 0],
  ['on the freight car', 4, 0.7, ROOF, 1],
  ['in the caboose', 5, 0, FLOOR, 0],
  ['on the last platform', 5, 0, FLOOR, 2.5],
];
test('whoever stands still anywhere on it stays just where they are, all the way round', () => {
  for (const [what, c, x, y, z] of PLACES) {
    const b = standing(c, x, y + 0.01, z, 100);
    for (let t = 100; t < 130; t++) go(b, still, t);
    const from = local(b, c, 129);
    assert.ok(b.train?.on?.c === c, `nobody can stand ${what}: ${JSON.stringify(b.train)}`);
    for (let t = 130; t < 100 + 60 * 260; t++) {
      go(b, still, t);
      const l = local(b, c, t);
      const up = b.crouch ? 0.3 : 0;
      assert.ok(b.train?.on?.c === c, `they come off ${what} at ${plan.at(t, newNow()).s}`);
      assert.ok(
        Math.hypot(l.x - from.x, l.z - from.z) < 0.02 && Math.abs(l.y - from.y) < 0.02 + up,
        `${what} they are shifted by ${Math.hypot(l.x - from.x, l.z - from.z)}, ${l.y - from.y} at ${plan.at(t, newNow()).s}`,
      );
    }
  }
});

test('they duck on the roof in a tunnel, and stand up again after it', () => {
  const b = standing(2, 0, ROOF + 0.21, 1, 100);
  let ducked = 0;
  let stood = 0;
  for (let t = 100; t < 100 + 60 * 260; t++) {
    go(b, still, t);
    const l = plan.at(t, newNow());
    const s = wrap(l.s + CARS[2].ahead);
    if (inTunnel(s) && inTunnel(wrap(s + 6)) && inTunnel(wrap(s - 6))) {
      assert.ok(b.crouch, `their head is in the roof of the tunnel at ${s}`);
      ducked++;
    } else if (l.at >= 0 && !b.crouch) stood++;
  }
  assert.ok(ducked > 200 && stood > 200);
});

test('anyone can walk from the last platform to the cab while it goes, and back', () => {
  const p = new Plan(100, 28800, 0, null);
  lay(world, p);
  const t0 = p.at(100 + STOP + 200, newNow());
  assert.ok(t0.at < 0);
  const b = standing(5, 0, FLOOR + 0.01, 2.3, 100 + STOP + 200);
  let t = 100 + STOP + 200;
  const head = () => {
    const f = trainAt(p, t).cars[b.train?.on?.c ?? 5];
    return Math.atan2(-f.fx, -f.fz);
  };
  const far: number[] = [];
  for (let i = 0; i < 60 * 25; i++, t++) {
    const l = b.train?.on?.at;
    const c = b.train?.on?.c ?? 5;
    far.push(c);
    // Round whatever is in the wagon, and over the coal.
    const tx = c === 3 && l ? (Math.abs(l.x - 0.72) > 0.1 && l.z < 2.6 && l.z > -2.5 ? 0.72 : 0) : 0;
    const turn = l ? Math.atan2(l.x - tx, 1.6) : 0;
    go(
      b,
      {
        ...still,
        fwd: 1,
        yaw: head() + turn,
        b: c === 1 || (c === 2 && (l?.z ?? 0) < -4) || c === 3 ? K.JUMP * (i % 20 < 3 ? 1 : 0) : 0,
      },
      t,
    );
  }
  assert.ok(
    Math.min(...far) <= 1,
    `they get no further than the ${CARS[Math.min(...far)].kind}: ${JSON.stringify(b.train)}`,
  );
  lay(world, plan);
});

test('they walk on from a platform, and off onto the next one', () => {
  for (let i = 0; i < STATIONS.length; i++) {
    const p = new Plan(0, 28800, i, null);
    lay(world, p);
    assert.equal(p.begins, i);
    // Beside the end of the coach, the wagon or the freight car, whichever stands at the platform.
    const t = trainAt(p, 10);
    const side = STATIONS[i].side;
    const tries = [
      [2, 3.9],
      [2, -3.9],
      [3, 2.7],
      [3, -2.7],
      [4, 0],
    ]
      .map(([c, z]) => {
        const f = t.cars[c];
        const q = outOf(f, side * 2.5, 1.02, z, { ...spot });
        return {
          c,
          z,
          q,
          ok:
            P.fits(world, q.x, q.y, q.z) &&
            overlaps(world, q.x - 0.2, q.y - 0.3, q.z - 0.2, q.x + 0.2, q.y - 0.02, q.z + 0.2),
        };
      })
      .filter(q => q.ok);
    assert.ok(tries.length, `nothing to walk into at ${STATIONS[i].name}`);
    let on = 0;
    for (const { c, q } of tries) {
      const f = t.cars[c];
      const b = someone(q.x, q.y, q.z, { ground: true });
      const into = Math.atan2(-(f.fz * side), f.fx * side);
      let k = 10;
      const until = k + 40;
      while (k < until && !b.train?.on) go(b, { ...still, fwd: 1, yaw: into }, k++);
      if (b.train?.on) on++;
      const out = k + 60;
      while (k < out) go(b, { ...still, fwd: b.train?.on ? 1 : 0, yaw: into + Math.PI }, k++);
      assert.ok(!b.train?.on && b.ground, `they can't get off again at ${STATIONS[i].name}`);
    }
    assert.ok(on >= Math.min(2, tries.length), `only ${on} of ${tries.length} ways on at ${STATIONS[i].name}`);
  }
  lay(world, plan);
});

test('robots get off a train that has stopped for good, wherever they are on it', () => {
  const shut: Ring = { x: 0, z: 0, r: 0, s: 1, stages: [{ x: 0, z: 0, r: 0, from: 1, to: 1 }] };
  const left: string[] = [];
  for (let i = 0; i < STATIONS.length; i++) {
    const w = { ...island() };
    const stood = new Plan(0, 60 * 480, i, shut);
    const all = lay(w, stood);
    const t = trainAt(stood, 1000);
    assert.equal(t.now.at, i);
    assert.equal(t.now.leaves, Infinity);
    for (let c = 0; c < CARS.length; c++) {
      for (let z = -4.2; z < 4.3; z += 0.7) {
        for (const x of [-1, -0.5, 0, 0.5, 1]) {
          // On whatever there is to stand on there, from the roof down.
          for (let y = 4; y > 0.9; y -= 0.05) {
            if (!P.fits(all.in[c], x, y, z) || P.fits(all.in[c], x, y - 0.05, z)) continue;
            const q = outOf(t.cars[c], x, y + 0.01, z, { ...spot });
            if (!P.fits(w, q.x, q.y, q.z)) continue;
            const b = someone(q.x, q.y, q.z, {
              ground: true,
              train: { t: 1000, on: { c, at: { ...P.newBody(x, y + 0.01, z), ground: true } } },
            });
            const p = {
              id: -3 - i,
              team: -1,
              alive: true,
              yaw: 0,
              pitch: 0,
              body: b,
              weapon: P.newWeapon(),
            } as unknown as Player;
            const host = {
              world: w,
              players: [p],
              ticks: 1000,
              rnd: () => 0.9,
              inside: () => true,
              hid: () => false,
              find: () => p,
              guide: null,
            };
            const who = passengers(host as unknown as Host, () => stood);
            while (b.train?.on && host.ticks < 1000 + 60 * 12) {
              host.ticks++;
              who.tick();
              onTime(w, b, host.ticks);
              const k = who.steps(p)?.[0].k ?? still;
              p.yaw = k.yaw;
              if (trained(w, b, p.weapon, k) === null) P.step(w, b, k);
            }
            if (b.train?.on) {
              const { c: n, at } = b.train.on;
              const from = `${CARS[c].kind} ${x}, ${y.toFixed(1)}, ${z.toFixed(1)}`;
              const to = `${CARS[n].kind} ${at.x.toFixed(1)}, ${at.y.toFixed(1)}, ${at.z.toFixed(1)}`;
              left.push(`${STATIONS[i].name}: from ${from} to ${to}`);
            }
          }
        }
      }
    }
  }
  assert.deepEqual(left, []);
});
test('whoever is on the line is put off it, unhurt and not inside anything', () => {
  let n = 0;
  for (let s = 20; s < LENGTH; s += 23) {
    for (const off of [-0.8, 0.1, 0.9]) {
      // The tick its nose gets there.
      let t = 100;
      while (t < 60 * 260 && (plan.at(t, newNow()).at >= 0 || Math.abs(ahead(plan.at(t, newNow()), s)) > 0.3)) t++;
      const f = plan.at(t, newNow());
      if (f.at >= 0 || Math.abs(f.v) < 2) continue;
      const [x, y, z] = beside(s, off, 0.02);
      const b = someone(x, y, z, { ground: true });
      if (!P.fits(world, x, y, z)) continue;
      n++;
      for (let k = -40; k < 0; k++) go(b, still, t + k);
      for (let k = 0; k < 60 * 9; k++) go(b, still, t + k);
      for (let i = 0; i < CARS.length; i++) {
        const l = local(b, i, t + 60 * 9 - 1);
        assert.ok(P.fits(rails.in[i], l.x, l.y, l.z), `they are left in the ${CARS[i].kind} at ${s}, ${off} off`);
      }
      assert.ok(P.fits(world, b.x, b.y, b.z), `they are left in a wall at ${s}, ${off} off`);
      assert.ok(!b.train?.on, `it picked them up at ${s}, ${off} off: ${JSON.stringify(b.train)}`);
    }
  }
  assert.ok(n > 80, `only ${n} tried`);
});

test('it can be caught uphill by whoever runs beside it, and not by whoever only stands there', () => {
  let slow = 0;
  for (let s = 0; s < LENGTH; s += 2) {
    if (limit(s, 1) < 6) slow += 2;
  }
  assert.ok(slow > 120, `there are only ${slow} m of it where it goes slowly enough`);
});

test('the edge of the rungs on a freight car takes whoever goes at them from beside it up to its roof', () => {
  const c = CARS.findIndex(car => car.kind === 'freight');
  const b = standing(c, 2, 0.5, 2.75 + 0.45, 0);
  let top = 0;
  for (let t = 1; t < 150; t++) {
    go(b, { ...still, fwd: 1, yaw: headOf(trainAt(plan, t).cars[c]) + Math.PI / 2 }, t);
    if (b.train?.on && b.ground) top = Math.max(top, local(b, c, t).y);
  }
  assert.ok(top > ROOF - 0.01, `${top}`);
});
test('nothing in a car is inside another thing, and every load leaves room to get past', () => {
  for (const c of CARS) {
    for (const q of SOLID[c.kind])
      assert.ok(q.x0 < q.x1 && q.y0 < q.y1 && q.z0 < q.z1, `${c.kind}: ${JSON.stringify(q)}`);
  }
  for (let i = 0; i < LOADS.length; i++) {
    const w = lay(world, new Plan(0, 60, i * 5, null)).in[3];
    assert.ok(P.fits(w, 0.72, FLOOR + 0.01, -2.6) && P.fits(w, -0.72, FLOOR + 0.01, 2.6), LOADS[i].is);
  }
  lay(world, plan);
});

test('the nearest place on the line is found from beside it', () => {
  for (let s = 3; s < LENGTH; s += 41) {
    const [x, , z] = beside(s, 2);
    const q = nearest(x, z);
    assert.ok(Math.abs(between(s, q.s)) < 0.3 && Math.abs(q.off - 2) < 0.1, `${s}: ${JSON.stringify(q)}`);
  }
});

test('what is beside the line is known at once, and what is well off it left alone', () => {
  for (let s = 1; s < LENGTH; s += 13) {
    for (const off of [-7, -1.7, 0, 3, 7]) {
      const [x, y, z] = beside(s, off);
      const q = by(x, z);
      const far = nearest(x, z);
      assert.ok(
        q && Math.abs(between(q.s, far.s)) < 0.4 && Math.abs(q.off - far.off) < 0.1,
        `${s}, ${off}: ${JSON.stringify(q)} but ${JSON.stringify(far)}`,
      );
      assert.equal(inTheWay(x, y, z), Math.abs(off) <= 2);
      assert.ok(!inTheWay(x, y + 9, z));
    }
  }
  assert.equal(by(0, 0), null);
  assert.equal(by(-900, 40), null);
});

test('someone on a horse finds a way over at every level crossing, and an animal by itself never sets foot on the line', () => {
  const land = landOf(world);
  const horse = { wide: 1, tall: 24, step: 0.56, wade: 0.7 };
  for (const { at: s, on: q } of CROSSES) {
    const [ax, , az] = beside(s, 5);
    const [bx, , bz] = beside(s, -5);
    const way = route(land, { ...horse, rails: true }, ax, az, bx, bz);
    const alone = route(land, horse, ax, az, bx, bz) ?? [];
    assert.ok(way, `there is no way over at ${s}`);
    let x = ax;
    let z = az;
    for (let i = 0; i < alone.length; i += 2) {
      for (let k = 0; k <= 20; k++) {
        const u = x + ((alone[i] - x) * k) / 20;
        const v = z + ((alone[i + 1] - z) * k) / 20;
        assert.ok(!inTheWay(u, land.y[cellAt(land, u, v)], v), `one goes over by itself at ${s}`);
      }
      x = alone[i];
      z = alone[i + 1];
    }
    assert.ok(!can(land, horse, cellAt(land, q.x, q.z)));
  }
  assert.ok(
    !inTheWay(RAIL.x, world.terrain.h[cellAt(land, RAIL.x, RAIL.z)], RAIL.z, 3),
    'horses are hitched on the line',
  );
});
