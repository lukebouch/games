import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Kit } from '../../../engine/kit.ts';
import { pieceOf } from '../pieces/index.ts';
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { step, type Jumper } from '../drop.ts';
import type { Host } from '../parts.ts';
import type { Player } from '../fight/players.ts';
import { robotId } from '../../../kit/robots.ts';
import { hitCar } from './hull.ts';
import { CAR, carAt, newCar } from './cable.ts';
import { BANG, cableAt, gushAt, ridesOf } from './lines.ts';
import { rides } from './rides.ts';
import type { Rail } from './step.ts';

/** A flat field with pieces on it: name, x, height, z, quarter turns, and what they are set to. */
type Put = [name: string, x: number, y: number, z: number, turn?: number, set?: Record<string, unknown>];
function field(pieces: Put[], shape?: (k: Kit) => void, w = 700, d = 700): World {
  const k = new Kit({ name: 'Rides', w, d });
  shape?.(k);
  k.zone(w / 2 - 6, 0, d / 2 - 6, 3, 3);
  for (const [name, x, y, z, turn = 0, set = {}] of pieces) k.placed(x, y, z, turn, () => pieceOf(name).build(k, set));
  return k.done();
}
const mark = (kind: string, x: number, y: number, z: number, to?: [number, number, number], n = 0): Put => [
  'mark',
  x,
  y,
  z,
  0,
  { kind, n, ...(to ? { leads: 'yes', x: to[0] - x, y: to[1] - y, z: to[2] - z } : {}) },
];
const stand = (x: number, y: number, z: number): Jumper => ({ ...P.newBody(x, y, z), ground: true });
const press = (k: Partial<K.Control> = {}) =>
  K.tidy({
    ...K.IDLE,
    b: K.holding(P.newWeapon().gun),
    ...k,
    ...(k.b ? { b: k.b | K.holding(P.newWeapon().gun) } : {}),
  });
/** Runs one person in a world as the server would, from tick `t`. */
function runner(w: World, b: Jumper, t = 0) {
  const m = P.newWeapon();
  const it = {
    b,
    m,
    t,
    tick(k: Partial<K.Control> = {}) {
      it.t++;
      return step(w, b, m, press(k), false, it.t);
    },
    until(done: () => boolean, most = 6000, k: Partial<K.Control> = {}) {
      for (let i = 0; i < most; i++) {
        it.tick(k);
        if (done()) return i + 1;
      }
      return Infinity;
    },
  };
  return it;
}
const on = (b: Jumper) => (b.rail as Rail | undefined)?.on;
const seeded = (n: number) => () => {
  n = (n + 0x6d2b79f5) | 0;
  let t = Math.imul(n ^ (n >>> 15), 1 | n);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

test('a zip line takes whoever walks into its handle to its other end, whatever its length, and leaves them running', () => {
  const rnd = seeded(4);
  for (const l of [30, 45, 60, 90, 120, 160, 200, 250]) {
    for (const drop of [0.06, 0.15, 0.35, 0.8]) {
      const a = rnd() * 7;
      const h = 2 + l * drop;
      const x = (-Math.sin(a) * l) / 2;
      const z = (-Math.cos(a) * l) / 2;
      const to: [number, number, number] = [-x, 0, -z];
      const w = field([mark('zip', x, h, z, to)]);
      const b = stand(x, h, z);
      const r = runner(w, b);
      let top = 0;
      const n = r.until(() => {
        if (on(b) === 'zip') top = Math.max(top, Math.hypot(b.vx, b.vy, b.vz));
        return r.t > 2 && !b.rail;
      });
      assert.ok(
        Math.hypot(b.x - to[0], b.y - to[1], b.z - to[2]) < 0.6,
        `${l} m, ${drop}: ended ${b.x}, ${b.y}, ${b.z}, not ${to}`,
      );
      assert.ok(Math.hypot(b.vx, b.vz) > 4 && Math.hypot(b.vx, b.vz) < 7, 'on the run');
      assert.ok(top <= 18.01 && top > 8, `${l} m, ${drop}: ${top} m/s at most`);
      assert.ok(n * TICK < 5 + l / 7, `${l} m took ${n * TICK} s`);
      assert.ok(P.fits(w, b.x, b.y, b.z));
    }
  }
});
test('it only ever runs downhill, and nobody is taken up it from its foot', () => {
  const w = field([mark('zip', 0, 0, 0, [0, 20, 90])]);
  const b = stand(0, 0, 0);
  const r = runner(w, b);
  for (let i = 0; i < 60; i++) r.tick();
  assert.equal(b.rail, undefined);
  Object.assign(b, stand(0, 20, 90));
  r.tick();
  assert.equal(on(b), 'zip');
  r.until(() => !b.rail);
  assert.ok(Math.hypot(b.x, b.z) < 0.6);
  const [q] = ridesOf(w).zips;
  for (let u = 0; u < 1; u += 0.05) assert.ok(cableAt(q, u) > cableAt(q, u + 0.05));
});
test('jump lets go of a zip line with the speed it had, and from high up opens a parachute after that', () => {
  const w = field([mark('zip', -100, 60, 0, [100, 0, 0])]);
  const b = stand(-100, 60, 0);
  const r = runner(w, b);
  for (let i = 0; i < 150; i++) r.tick();
  const v = b.vx;
  assert.ok(v > 12);
  r.tick({ b: K.JUMP });
  assert.equal(on(b), 'flung');
  assert.ok(Math.abs(b.vx - v) < 1);
  for (let i = 0; i < 12; i++) r.tick({ b: K.JUMP });
  assert.equal(b.air, undefined, 'holding it is not pressing it again');
  r.tick();
  r.tick({ b: K.JUMP });
  assert.ok((b as Jumper).air?.open);
  r.until(() => !b.air, 9000);
  assert.ok(b.y < 1);
});
test('someone on a zip line can shoot', () => {
  const w = field([mark('zip', -60, 20, 0, [60, 0, 0])]);
  const b = stand(-60, 20, 0);
  const r = runner(w, b);
  let balls = 0;
  for (let i = 0; i < 120; i++) {
    if (r.tick({ b: K.FIRE })) balls++;
  }
  assert.equal(on(b), 'zip');
  assert.ok(balls >= 10, `${balls}`);
});

const LINE: Put[] = [
  mark('cable', -120, 3, 0, [120, 12, 40]),
  mark('cable', 120, 12, 40, [120, 20, 200]),
  mark('cable', 120, 20, 200, [900, 0, 900]),
];
test('cable cars keep to a timetable, never jump, stand level at every stop, and are at opposite ends together', () => {
  const [line] = ridesOf(field(LINE)).cables;
  const a = newCar();
  const was = newCar();
  assert.equal(line.stops.length, 3);
  for (const c of [0, 1] as const) {
    const seen = new Set<number>();
    carAt(line, c, 0, was);
    for (let t = 1; t <= 2 * line.half + 5; t++) {
      carAt(line, c, t, a);
      assert.ok(Math.hypot(a.x - was.x, a.y - was.y, a.z - was.z) < 0.2, `a leap at ${t}`);
      assert.ok(Math.abs(Math.hypot(a.dx, a.dz) - 1) < 1e-9);
      if (a.at >= 0) {
        seen.add(a.at);
        assert.ok(Math.abs(a.y - line.stops[a.at].y - 0.25) < 0.01);
        assert.ok(Math.abs(Math.hypot(a.x - line.stops[a.at].x, a.z - line.stops[a.at].z) - 2.1) < 0.01);
      }
      Object.assign(was, a);
    }
    assert.equal(seen.size, 3);
  }
  carAt(line, 0, 60, a);
  carAt(line, 1, 60, was);
  assert.equal(a.at, 0);
  assert.equal(was.at, 2);
  assert.deepEqual(carAt(line, 0, 77, newCar()), carAt(line, 0, 77 + 2 * line.half, newCar()));
});
test('cable cars go over hills and whatever stands on them, on pylons', () => {
  const w = field([mark('cable', -100, 3, 0, [100, 3, 0]), mark('cable', 100, 3, 0)], k =>
    k.form(0, (x, z) => Math.max(0, 30 - Math.hypot(x, z) * 0.5)),
  );
  const [line] = ridesOf(w).cables;
  const a = newCar();
  assert.ok(line.pylons.length > 0);
  for (const c of [0, 1] as const) {
    for (let t = 0; t < line.half; t += 7) {
      carAt(line, c, t, a);
      assert.ok(a.y - groundAt(w, a.x, a.z) > 1.2, `${a.y - groundAt(w, a.x, a.z)} m over the ground at ${a.x}`);
    }
  }
});
test('whoever walks into a cable car is carried in it to the next stop, can walk about on the way, and walks out there', () => {
  const w = field(LINE);
  const [line] = ridesOf(w).cables;
  const a = carAt(line, 0, 100, newCar());
  const b = stand(a.x - a.dx * 0.2, 3, a.z);
  const r = runner(w, b, 100);
  r.tick();
  assert.equal(on(b), 'car');
  r.until(() => carAt(line, 0, r.t, a).at < 0);
  const yaw = Math.atan2(-a.dx, -a.dz);
  for (let i = 0; i < 200; i++) r.tick({ fwd: 1, yaw });
  carAt(line, 0, r.t, a);
  assert.ok(Math.abs((b.x - a.x) * a.dx + (b.z - a.z) * a.dz - CAR.l) < 0.01, 'up against its front');
  assert.equal(b.y, a.y);
  assert.ok(b.ground);
  r.until(() => carAt(line, 0, r.t, a).open);
  // The platform is between the two cars, to the left of this one.
  const out = { fwd: 1, yaw: Math.atan2(-a.dz, a.dx) };
  for (let i = 0; i < 20; i++) r.tick(out);
  assert.equal(on(b), 'car', 'not through its side, only by its gates');
  r.until(() => (b.x - a.x) * a.dx + (b.z - a.z) * a.dz < 0.2, 200, { fwd: -1, yaw });
  r.until(() => !b.rail, 200, out);
  assert.equal(b.rail, undefined);
  assert.ok(Math.hypot(b.x - line.stops[1].x, b.z - line.stops[1].z) < 1.9);
});
test('a real station takes people from its deck and sets them down on the next one, and leaves nobody in anything solid', () => {
  for (const h of [0, 3, 9]) {
    const w = field([
      ['cable-station', 0, 0, 0, 0, { h, x: 40, y: 0, z: 120 }],
      ['cable-station', 40, 0, 120, 2, { h, x: 0, y: 0, z: 0 }],
    ]);
    const [line] = ridesOf(w).cables;
    const a = newCar();
    for (const side of [0, 1] as const) {
      const from = side ? 1 : 0;
      const s = line.stops[from];
      const t0 = side ? 60 : 60;
      const r = runner(w, stand(s.x, s.y, s.z), t0);
      const b = r.b;
      if (!P.fits(w, b.x, b.y, b.z)) P.unstick(w, b);
      carAt(line, side, r.t, a);
      assert.ok(a.open && a.at === from, 'it stands there with its gates open');
      assert.ok(
        r.until(() => on(b) === 'car', 400, { fwd: 1, yaw: Math.atan2(b.x - a.x, b.z - a.z) }) < 200,
        `walked in off the deck at ${h} m`,
      );
      r.until(() => {
        carAt(line, side, r.t, a);
        return a.at >= 0 && a.at !== from && a.open;
      });
      const deck = line.stops[a.at];
      const back = { fwd: 1, yaw: Math.atan2(b.x - deck.x, b.z - deck.z) };
      assert.ok(r.until(() => !b.rail, 200, back) < 200, 'walked out');
      for (let i = 0; i < 30; i++) r.tick();
      assert.ok(b.ground && P.fits(w, b.x, b.y, b.z), 'stands clear');
      assert.ok(Math.abs(b.y - deck.y) < 0.05, `on the deck, not at ${b.y}`);
      // And nothing on the far side of it traps anyone who gets out that way.
      const q = runner(w, stand(a.x, a.y, a.z), r.t);
      q.tick();
      q.until(() => !q.b.rail, 200, { fwd: 1, yaw: Math.atan2(deck.x - a.x, deck.z - a.z) });
      for (let i = 0; i < 200; i++) q.tick();
      assert.ok(q.b.ground && P.fits(w, q.b.x, q.b.y, q.b.z), 'clear on the far side too');
    }
  }
});
test('jump goes over the side of a cable car anywhere, and it does not take them back', () => {
  const w = field(LINE);
  const [line] = ridesOf(w).cables;
  const a = carAt(line, 0, 100, newCar());
  const b = stand(a.x, 3, a.z);
  const r = runner(w, b, 100);
  r.until(() => carAt(line, 0, r.t, a).v > 8.9);
  r.tick({ b: K.JUMP, yaw: 0 });
  assert.equal(on(b), 'flung');
  r.until(() => b.ground, 600);
  assert.ok(b.y < 0.1);
});
test('a cable car stops paint with its floor and sides, though not over them', () => {
  const w = field(LINE);
  const all = ridesOf(w);
  const [line] = all.cables;
  const t = line.runs[0] / 2 + 540;
  const a = carAt(line, 0, t, newCar());
  const shot = (x: number, y: number, z: number, dx: number, dy: number, dz: number) =>
    hitCar(all.cables, t, { x, y, z, dx, dy, dz });
  const across = (y: number) => shot(a.x - a.dz * -6, a.y + y, a.z + a.dx * -6, -a.dz * 12, 0, a.dx * 12);
  assert.ok(a.at < 0);
  assert.ok(across(0.5) !== null);
  assert.equal(across(1.6), null);
  assert.equal(across(4), null);
  assert.ok(shot(a.x, a.y - 3, a.z, 0, 6, 0) !== null, 'from below');
});

/** Just what the server's side of the rides needs of a match, with these people in it. */
function host(w: World, bodies: Jumper[], ids = bodies.map((_, i) => i + 1)) {
  const players = bodies.map((body, i) => ({
    id: ids[i],
    alive: true,
    body,
    weapon: P.newWeapon(),
    yaw: 0,
    pitch: 0,
  })) as unknown as Player[];
  const h = { world: w, players, ticks: 0 };
  const part = rides(h as unknown as Host);
  return {
    h,
    part,
    go(n: number, k: (i: number) => Partial<K.Control> = () => ({})) {
      for (let i = 0; i < n; i++) {
        h.ticks++;
        players.forEach((p, j) => {
          if (p.alive) step(w, p.body, p.weapon, press(k(j)), false, h.ticks);
        });
        part.tick!();
      }
    },
  };
}
test('a cannon lands whoever climbs into it within two metres of where it is aimed, and they come to no harm on the way in', () => {
  const rnd = seeded(8);
  // Turned with the piece it belongs to. In a row, each aimed ahead of the rest of them.
  for (let turn = 0; turn < 4; turn++) {
    const aims = Array.from({ length: 15 }, (_, i) => {
      const a = (rnd() - 0.5) * 1.6;
      const l = 70 + rnd() * 330;
      return { l, x: Math.sin(a) * l, z: Math.cos(a) * l, y: i % 3 ? 0 : rnd() * 30 };
    });
    const w = field(
      aims.map(({ x, y, z }, i) => [
        'circus-cannon',
        turn % 2 ? 0 : (i - 7) * 14,
        0,
        turn % 2 ? (i - 7) * 14 : 0,
        turn,
        { x, y, z },
      ]),
      undefined,
      1040,
      1040,
    );
    for (const [i, { l, y }] of aims.entries()) {
      const c = ridesOf(w).cannons[i];
      const b = stand(c.at.x, c.at.y, c.at.z);
      const { part, h, go } = host(w, [b]);
      go(1);
      assert.equal(on(b), 'barrel');
      assert.ok(part.safe!(h.players[0]));
      go(BANG);
      assert.equal(on(b), 'shot');
      assert.ok(!part.safe!(h.players[0]));
      let far = Infinity;
      // Onto a ledge in the air there is nothing to land on, so it is how near they pass that counts.
      for (let n = 0; n < 1500 && b.rail; n++) {
        go(1);
        far = Math.min(far, Math.hypot(b.x - c.to.x, b.y - c.to.y, b.z - c.to.z));
      }
      assert.ok(far < 2, `${far} m off, ${l} m away and ${y} m up`);
      if (!y)
        assert.ok(Math.hypot(b.x - c.to.x, b.z - c.to.z) < 2 && Math.hypot(b.vx, b.vz) < 5, 'and there they stay');
      assert.ok(P.fits(w, b.x, b.y, b.z));
    }
  }
});
test('a cannon takes one at a time, no robots, and jump climbs back out of it', () => {
  const w = field([['circus-cannon', 0, 0, 0, 0, { x: 0, y: 0, z: 120 }]]);
  const c = ridesOf(w).cannons[0];
  const one = stand(c.at.x, c.at.y, c.at.z);
  const two = stand(c.at.x, c.at.y, c.at.z);
  const bot = stand(c.at.x, c.at.y, c.at.z);
  const { go } = host(w, [bot, one, two], [robotId(0), 1, 2]);
  go(30);
  assert.equal(on(one), 'barrel');
  assert.equal(two.rail, undefined);
  assert.equal(bot.rail, undefined);
  go(1, i => (i === 1 ? { b: K.JUMP } : {}));
  go(60);
  assert.equal(one.rail, undefined);
  assert.ok(one.ground && one.z < c.at.z && P.fits(w, one.x, one.y, one.z));
  go(60);
  assert.equal(on(two), 'barrel');
});
test('a parachute opens on the way from a cannon', () => {
  const w = field([['circus-cannon', 0, 0, 0, 0, { x: 0, y: 0, z: 300 }]]);
  const c = ridesOf(w).cannons[0];
  const b = stand(c.at.x, c.at.y, c.at.z);
  const { go } = host(w, [b]);
  go(BANG + 120);
  assert.equal(on(b), 'shot');
  go(1, () => ({ b: K.JUMP }));
  assert.ok(b.air?.open && !b.rail);
  go(2400);
  assert.ok(!b.air && b.ground);
});
test('a line has room between one and the next', () => {
  const w = field([mark('zip', 0, 20, 0, [0, 0, 150])]);
  const one = stand(0, 20, 0);
  const two = stand(1, 20, 0);
  const { go } = host(w, [one, two]);
  // The second is on their heels.
  go(3);
  assert.equal(on(one), 'zip');
  Object.assign(two, { x: 0 });
  go(2);
  assert.equal(two.rail, undefined);
  let gap = 0;
  for (let i = 0; i < 400 && !gap; i++) {
    Object.assign(two, on(two) ? {} : { x: 0, y: 20, z: 0, vy: 0, ground: true });
    go(1);
    if (on(two)) gap = Math.hypot(one.x - two.x, one.z - two.z);
  }
  assert.ok(gap > 5 && gap < 12, `${gap}`);
});

test('a mushroom throws them as high as it says, whether they walk onto it or fall, and higher with jump held', () => {
  const w = field([['bounce-mushroom', 0, 0, 0, 0, { up: 9 }]]);
  const [q] = ridesOf(w).bounces;
  const top = (b: Jumper, k: Partial<K.Control>) => {
    const r = runner(w, b);
    r.until(() => on(b) === 'flung', 300, k);
    let y = 0;
    for (let i = 0; i < 120; i++) {
      r.tick({ ...k, fwd: 0 });
      y = Math.max(y, b.y);
    }
    return y - q.y;
  };
  for (const [name, b, k] of [
    ['walking', stand(0, 0, 6), { fwd: 1 }],
    ['falling', { ...stand(0.3, 12, 0), ground: false }, {}],
  ] as const) {
    const y = top({ ...b }, k);
    assert.ok(y > 8 && y < 9.6, `${name}: ${y}`);
  }
  assert.ok(top({ ...stand(0, 12, 0), ground: false }, { b: K.JUMP }) > 12.5);
});
test('a geyser goes off now and then after a warning, and throws whoever stands on it high enough to fly', () => {
  for (const up of [20, 50, 90]) {
    const w = field([['launch-geyser', 0, 0, 0, 0, { up }]]);
    const [g] = ridesOf(w).geysers;
    const s = { warn: 0, up: 0, since: 0 };
    const b = stand(0, g.y, 0);
    const r = runner(w, b);
    let warned = 0;
    let wet = 0;
    for (let t = 0; t < g.every; t++) {
      gushAt(g, t, s);
      if (s.warn) warned++;
      if (s.up) wet++;
    }
    assert.ok(warned > 180 && wet > 200 && warned + wet < g.every / 2);
    b.y = groundAt(w, 0, 0) + 2;
    b.ground = false;
    r.tick();
    const wait = r.until(() => on(b) === 'flung', g.every + 5);
    assert.ok(wait <= g.every);
    let y = 0;
    r.until(() => {
      y = Math.max(y, b.y);
      return r.b.ground;
    }, 1200);
    assert.ok(y > up * 0.85 && y < up * 1.15 + 2, `${up}: ${y}`);
    r.until(() => on(b) === 'flung' && b.y > 16 && b.vy > 0, g.every * 2);
    r.tick({ b: K.JUMP });
    assert.ok(b.air?.open, 'and their parachute opens');
  }
});

test('a browser that is never told the tick works out just what the server does, on every ride', () => {
  const w = field([
    ...LINE,
    mark('zip', -100, 40, -100, [60, 0, -120]),
    ['circus-cannon', -200, 0, 100, 1, { x: 0, y: 0, z: 110 }],
    ['bounce-mushroom', 0, 0, -200, 0, { up: 12 }],
    ['launch-geyser', 200, 0, -200, 0, { up: 40 }],
  ]);
  const all = ridesOf(w);
  const a = carAt(all.cables[0], 0, 300, newCar());
  const c = all.cannons[0];
  const barrel: Rail = { on: 'barrel', n: c.n, t: 0, x: c.at.x, y: c.at.y, z: c.at.z };
  const starts: [string, Jumper, number][] = [
    ['zip', stand(-100, 40, -100), 5],
    ['car', stand(a.x, 3, a.z), 300],
    ['cannon', { ...stand(c.at.x, c.at.y, c.at.z), rail: barrel }, 9],
    ['bounce', stand(0, 4, -200), 3],
    ['geyser', stand(200, 1.2, -200), all.geysers[0].every - (all.geysers[0].late % all.geysers[0].every) - 300],
  ];
  for (const [name, b, t] of starts) {
    const r = runner(w, b, t);
    for (let i = 0; i < 4; i++) r.tick();
    const copy = structuredClone(b);
    const m = structuredClone(r.m);
    const sent = JSON.parse(JSON.stringify(copy)) as Jumper;
    const kept = structuredClone(sent);
    const replay = { ...sent };
    for (let i = 0; i < 1500; i++) {
      const k = {
        yaw: i / 300,
        side: Math.sin(i / 70),
        fwd: Math.cos(i / 50),
        b: (i % 7 ? K.FIRE : 0) | (i % 400 === 399 ? K.JUMP : 0),
      };
      r.tick(k);
      step(w, copy, m, press(k), false);
      step(w, replay, { ...m }, press(k), false);
      if (i % 100 === 0 || i > 1490) {
        const { by: _, ...x } = copy;
        const { by: _2, ...y } = b;
        assert.deepEqual(x, y, `${name}, ${i}`);
      }
    }
    assert.deepEqual(sent, kept, `${name} changed what the server sent`);
  }
});
