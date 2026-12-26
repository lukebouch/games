import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Splashdown } from '../match.ts';
import * as R from '../rules.ts';
import { step, type Jumper } from '../drop.ts';
import { island } from '../island.ts';
import { Walker, guideOf } from '../../../engine/nav.ts';
import * as K from '../fight/messages.ts';
import * as G from '../fight/numbers.ts';
import * as P from '../fight/guns.ts';
import type { Player } from '../fight/players.ts';
import { groundAt, indexWorld, type World } from '../../../engine/world.ts';
import { isRobot } from '../../../kit/robots.ts';
import { TICK } from '../../../shared/protocol.ts';
import { SPEC, isBoat, most } from './craft.ts';
import { BOOST, CRAFT, HORN, coast, moveOn, parked, type Craft, type Drive } from './drive.ts';
import { EACH, lies } from './told.ts';
import { clear, meet, room, waterAt } from './solid.ts';
import { bare } from '../bare.ts';
import type { coming } from '../wave/coming.ts';

type Spot = [is: Craft, x: number, z: number, yaw?: number];
/**
 * A field and a deep bay on the island, levelled and cleared here so that these go on working as the island changes.
 */
const FARM = [8, -21] as const;
const BAY = [175, 10] as const;
const ROOM = 24;
const DEEP = 40;
const cleared = (() => {
  const w = island();
  const h = w.terrain.h.slice();
  const on = (x: number, z: number, [cx, cz]: readonly [number, number], r: number) =>
    Math.abs(x - cx) < r && Math.abs(z - cz) < r;
  for (let i = 0; i < h.length; i++) {
    const x = (i % w.w) - w.w / 2 + 0.5;
    const z = Math.floor(i / w.w) - w.d / 2 + 0.5;
    if (on(x, z, FARM, ROOM)) h[i] = 4;
    else if (on(x, z, BAY, DEEP)) h[i] = -13;
  }
  return indexWorld({
    ...w,
    terrain: { ...w.terrain, h },
    water: w.water.filter(q => q.deep),
    boxes: w.boxes.filter(
      b =>
        !on((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, FARM, ROOM + 4) &&
        !on((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, BAY, DEEP + 4),
    ),
  });
})();
/** With something to drive at each spot: on the ground there, or on the water. */
const withCraft = (...spots: Spot[]): World => ({
  ...cleared,
  marks: spots.map(([is, x, z, yaw = 0]) => ({
    kind: 'craft',
    is,
    x,
    y: waterAt(cleared, x, z)?.y ?? groundAt(cleared, x, z),
    z,
    yaw,
  })),
});
/**
 * Works out every control again as its driver's browser would, from the same body, and checks that it comes to the
 * same.
 */
class Watched extends Splashdown {
  checked = 0;
  protected override move(p: Player, k: K.Control) {
    const b = structuredClone(p.body) as Jumper;
    const m = structuredClone(p.weapon);
    const ball = super.move(p, k);
    const now = p.body as Jumper;
    if (b.drive && now.drive) {
      step(this.world, b, m, k, false);
      assert.deepEqual({ ...b, pack: 0 }, { ...now, pack: 0 });
      this.checked++;
    }
    return ball;
  }
}
function setup(world: World, people = 1, settings: Partial<R.Settings> = {}, keep?: 'send') {
  const all = Array.from({ length: people }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, color: i, connected: true }));
  let r = 77;
  const m = bare(
    new Watched(
      {
        settings: { ...R.defaults(), fill: 0, party: people > 1 ? R.SOLO : R.defaults().party, ...settings },
        players: () => all,
        music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
      } as never,
      () => (r = (r * 16807) % 2147483647) / 2147483647,
      world,
    ),
    keep,
  );
  const seq = new Map<number, number>();
  const press = (id: number, k: Partial<K.Control> = {}) => {
    const n = (seq.get(id) ?? 0) + 1;
    seq.set(id, n);
    m.input(id, { a: 'run', k: [K.pack(n, K.tidy({ ...K.IDLE, ...k }))] } as never);
  };
  const go = (seconds: number, ks: Record<number, Partial<K.Control>> = {}) => {
    for (let i = 0; i < seconds / TICK; i++) {
      for (const p of all) press(p.id, ks[p.id]);
      m.tick();
    }
  };
  const body = (id = 1) => m.find(id)!.body as Jumper;
  const put = (id: number, x: number, z: number, y = groundAt(world, x, z)) => {
    const b = body(id);
    delete b.aboard;
    delete b.air;
    Object.assign(b, { x, y, z, vx: 0, vy: 0, vz: 0, ground: true });
  };
  go(G.COUNTDOWN + 0.2);
  return {
    m,
    go,
    body,
    put,
    tap: (id: number, b: number) => {
      go(TICK, { [id]: { b } });
      go(4 * TICK);
    },
    fleet: (i = 0) => m.view().fleet.slice(i * EACH, (i + 1) * EACH),
  };
}
const speed = (b: { vx: number; vz: number }) => Math.hypot(b.vx, b.vz);

test('thousands of random turns over the real island leave every craft on it, in the open, whole and no faster than it goes', () => {
  const w = island();
  let s = 11;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const kind of CRAFT) {
    for (let run = 0; run < 14; run++) {
      let q: Drive | null = null;
      while (!q) {
        const x = (rnd() - 0.5) * (w.w - 20);
        const z = (rnd() - 0.5) * (w.d - 20);
        const yaw = rnd() * 6.2;
        const sea = waterAt(w, x, z);
        const y = sea?.y ?? groundAt(w, x, z);
        const wants = isBoat(kind) || kind === 'sub';
        if (
          wants === !!sea &&
          (!wants || y - groundAt(w, x, z) > (kind === 'sub' ? 3 : 0.8)) &&
          (kind === 'sub' ? clear : room)(w, kind, x, y, z, yaw)
        )
          q = parked(0, kind, x, y, z, yaw);
      }
      let k = K.IDLE;
      for (let t = 0; t < 1200; t++) {
        if (t % 40 === 0)
          k = K.tidy({
            b: (rnd() < 0.3 ? K.JUMP : 0) | (rnd() < 0.2 ? K.CROUCH : 0),
            fwd: rnd() < 0.7 ? 1 : -1,
            side: rnd() < 0.4 ? 0 : rnd() * 2 - 1,
            yaw: rnd() * 6,
            pitch: 0,
          });
        const was: Drive = q;
        const told = JSON.stringify(was);
        q = moveOn(w, was, k);
        assert.equal(JSON.stringify(was), told, 'what it was is not changed');
        const at = `${kind} at ${q.x.toFixed(1)}, ${q.y.toFixed(1)}, ${q.z.toFixed(1)}`;
        for (const n of Object.values(q)) assert.ok(typeof n !== 'number' || Number.isFinite(n), at);
        assert.ok(speed(q) <= most(kind) + 0.01, `${at} goes ${speed(q)}`);
        assert.ok(Math.abs(q.x) < w.w / 2 && Math.abs(q.z) < w.d / 2, at);
        assert.ok(q.y + (kind === 'sub' ? 1 : 0.9) > groundAt(w, q.x, q.z), `${at} is in the ground`);
        // The same from what its driver's browser is sent.
        if (t % 97 === 0)
          assert.deepEqual(
            JSON.parse(JSON.stringify(moveOn(w, JSON.parse(told) as Drive, k))),
            JSON.parse(JSON.stringify(q)),
          );
      }
    }
  }
});
test('each goes about as fast as it should on its own ground, and a boost makes the quick ones quicker', () => {
  const w = cleared;
  for (const kind of ['speedboat', 'jetski', 'pedalo'] as const) {
    let q = parked(0, kind, BAY[0] - 34, -0.6, BAY[1], -Math.PI / 2);
    for (let i = 0; i < 210; i++) q = moveOn(w, q, { ...K.IDLE, fwd: 1 });
    assert.ok(speed(q) > SPEC[kind].top * 0.85 && speed(q) < SPEC[kind].top * 1.05, `${kind} ${speed(q)}`);
    const on = moveOn(w, q, { ...K.IDLE, fwd: 1, b: K.JUMP });
    assert.equal(!!(on.on & BOOST), SPEC[kind].boost > 1, kind);
  }
});
test('a submarine dives and comes up again, and nobody in it can sink it out of the water', () => {
  const w = cleared;
  let q = parked(0, 'sub', BAY[0], -0.6, BAY[1], 0);
  for (let i = 0; i < 180; i++) q = moveOn(w, q, { ...K.IDLE, b: K.CROUCH });
  assert.ok(q.y < -6 && q.y > groundAt(w, q.x, q.z) + 0.9, `down to ${q.y}`);
  for (let i = 0; i < 420; i++) q = moveOn(w, q, { ...K.IDLE, b: K.JUMP });
  // Up means its back is out of the water and its belly isn't, with the sea at -0.6.
  assert.ok(q.y > -0.6 && q.y < -0.2, `up to ${q.y}`);
});
test('a craft with nobody at the wheel goes where a great wave takes it, and stops once it has gone', () => {
  const w = cleared;
  for (const kind of ['speedboat', 'cart'] as const) {
    let q = parked(0, kind, ...([BAY[0], -0.6, BAY[1]] as const), 0);
    const from = q.x;
    // Any water that runs will do, so give the bay a current by hand.
    for (let i = 0; i < 120; i++) q = coast(w, { ...q, vx: q.vx + 0.2 });
    assert.ok(q.x > from + 3, kind);
    for (let i = 0; i < 900; i++) q = coast(w, q);
    assert.ok(speed(q) < 0.1, `${kind} stops`);
  }
});

test('G gets them in at the wheel, W drives it off, and G gets them out beside it with room to stand', () => {
  const w = withCraft(['cart', ...FARM]);
  const { go, body, put, tap, fleet } = setup(w);
  put(1, FARM[0] - 1.6, FARM[1]);
  go(0.2);
  tap(1, K.DROP);
  assert.ok(body().drive);
  assert.equal(fleet()[10], 1);
  go(2, { 1: { fwd: 1 } });
  assert.ok(speed(body()) > 6 && body().z < FARM[1] - 7, 'off to the north');
  assert.ok(Math.hypot(fleet()[1] - body().x, fleet()[3] - body().z) < 0.6, 'and they are in it');
  tap(1, K.DROP);
  const b = body();
  assert.ok(!b.drive && !b.seat && P.fits(w, b.x, b.y, b.z));
  assert.equal(fleet()[10], 0);
  go(3);
  const left = fleet();
  go(1);
  assert.deepEqual(fleet(), left, 'it rolls to a stop, and a still one sends nothing new');
  assert.ok(Math.hypot(b.x - left[1], b.z - left[3]) > 0.6);
});
test('what a browser works out for its driver is what the server did', () => {
  const w = withCraft(['buggy', ...FARM], ['speedboat', ...BAY]);
  const it = setup(w, 2);
  it.put(1, FARM[0] - 1.8, FARM[1]);
  it.put(2, BAY[0] - 1.9, BAY[1], -1.7);
  it.go(0.1);
  for (const id of [1, 2]) it.tap(id, K.DROP);
  for (let i = 0; i < 90; i++) {
    const k = K.tidy({ ...K.IDLE, fwd: 1, side: Math.sin(i / 9), b: i % 40 < 12 ? K.JUMP : 0 });
    it.go(TICK, { 1: k, 2: k });
  }
  assert.ok(it.m.checked > 170 && speed(it.body(1)) > 3 && speed(it.body(2)) > 3);
});
test('a passenger goes along in their own seat, can shoot and be splatted, and takes the wheel once it is free', () => {
  const w = withCraft(['cart', ...FARM]);
  const { m, go, body, put, tap, fleet } = setup(w, 2);
  put(1, FARM[0] - 1.6, FARM[1]);
  put(2, FARM[0] + 1.6, FARM[1]);
  go(0.1);
  tap(1, K.DROP);
  tap(2, K.DROP);
  assert.deepEqual(body(2).seat, { id: 0, n: 1 });
  go(1.5, { 1: { fwd: 1 } });
  assert.ok(Math.hypot(body(1).x - body(2).x, body(1).z - body(2).z) < 0.9 && speed(body(2)) > 5);
  const before = m.find(2)!.weapon.ammo;
  go(0.2, { 1: { fwd: 1, b: K.FIRE }, 2: { b: K.FIRE | K.holding(G.PISTOL) } });
  assert.ok(m.find(2)!.weapon.ammo < before, 'they can shoot');
  assert.equal(m.find(1)!.weapon.ammo, m.find(1)!.weapon.hopper, 'but whoever drives can not');
  tap(1, K.DROP);
  tap(2, K.DROP);
  assert.ok(body(2).drive);
  assert.equal(fleet()[10], 2);
});
test('getting out in deep water leaves them afloat beside the boat', () => {
  const w = withCraft(['speedboat', ...BAY]);
  const { go, body, put, tap } = setup(w);
  put(1, BAY[0] - 1.9, BAY[1], -1.7);
  go(0.1);
  tap(1, K.DROP);
  assert.ok(body(1).drive);
  go(7);
  tap(1, K.DROP);
  assert.ok(body(1).y < -1.6 && body(1).y > -3 && Math.abs(body(1).x - BAY[0]) < 3);
});
test('its body stops paint, whoever is at the wheel can be splatted over it, and then it coasts to a stop with the seat free', () => {
  const w = withCraft(['cart', ...FARM]);
  const { m, go, body, put, tap, fleet } = setup(w, 2);
  put(1, FARM[0] - 1.6, FARM[1]);
  put(2, FARM[0] - 9, FARM[1]);
  go(0.1);
  tap(1, K.DROP);
  go(2.5);
  const way = [FARM[0] - 9, 0, FARM[1], 18, 0, 0] as const;
  const y = fleet()[2];
  const over = (h: number) => m.parts[1].blocks!(way[0], y + h, way[2], way[3], 0, 0);
  assert.ok(over(0.4)! > 0.4 && over(0.4)! < 0.5, 'low down it is in the way');
  assert.equal(over(1.5), null, 'and over its side it is open');
  const at = body(1);
  const dx = at.x - body(2).x;
  const dy = at.y + 1.4 - P.eyeOf(body(2));
  const aim = { yaw: -Math.PI / 2, pitch: Math.atan2(dy, dx), b: K.FIRE | K.holding(G.PISTOL) };
  for (let i = 0; i < 40 && m.find(1)!.alive; i++) {
    go(0.05, { 1: {}, 2: aim });
    go(0.3, { 2: { ...aim, b: K.holding(G.PISTOL) } });
  }
  assert.equal(m.find(1)!.alive, false);
  go(0.1);
  assert.equal(fleet()[10], 0);
});
test('two never end up inside each other, and one that is hit is knocked on', () => {
  const w = withCraft(['buggy', FARM[0], FARM[1] + 14], ['cart', FARM[0], FARM[1]]);
  const { go, body, put, tap, fleet } = setup(w);
  put(1, FARM[0] - 1.7, FARM[1] + 14);
  go(0.1);
  tap(1, K.DROP);
  const from = fleet(1)[3];
  for (let i = 0; i < 240; i++) {
    go(TICK, { 1: { fwd: 1 } });
    const [a, b] = [fleet(0), fleet(1)];
    assert.ok(
      meet(a[1], a[3], a[4], SPEC.buggy.wide, SPEC.buggy.long, b[1], b[3], b[4], SPEC.cart.wide, SPEC.cart.long) < 0.15,
    );
  }
  assert.ok(fleet(1)[3] < from - 1.5, 'on it goes');
  assert.ok(body().drive);
});
test('nobody walks through one, and one going fast shoves them aside without splatting them', () => {
  const w = withCraft(['buggy', FARM[0], FARM[1] + 12], ['cart', FARM[0] + 12, FARM[1]]);
  const { m, go, body, put, tap, fleet } = setup(w, 2);
  put(2, FARM[0] + 9, FARM[1]);
  go(0.1);
  go(1.2, { 2: { fwd: 1, yaw: -Math.PI / 2 } });
  const c = fleet(1);
  assert.equal(meet(body(2).x, body(2).z, 0, 0.2, 0.2, c[1], c[3], c[4], SPEC.cart.wide, SPEC.cart.long), 0);
  put(1, FARM[0] - 1.7, FARM[1] + 12);
  put(2, FARM[0] + 0.2, FARM[1]);
  go(0.1);
  tap(1, K.DROP);
  let shoved = 0;
  for (let i = 0; i < 150; i++) {
    go(TICK, { 1: { fwd: 1 } });
    shoved = Math.max(shoved, speed(body(2)));
  }
  assert.ok(shoved > 5 && m.find(2)!.alive);
});
test('whoever runs into one that stands there is not thrown back, but gets round it by going on', () => {
  for (const off of [0, 0.4, -0.7]) {
    for (const kind of ['cart', 'buggy'] as const) {
      const { go, body, put } = setup(withCraft([kind, FARM[0], FARM[1], 0.3]), 1);
      const b = body();
      put(1, FARM[0] - 6, FARM[1] + off);
      go(0.1);
      for (let i = 0; i < 240; i++) {
        const x = b.x;
        go(TICK, { 1: { fwd: 1, yaw: -Math.PI / 2 } });
        assert.ok(b.ground && b.x > x - 0.12, `${kind}: from ${x} to ${b.x}`);
      }
      assert.ok(b.x > FARM[0] + 3, `${kind} ${off}: only as far as ${b.x - FARM[0]}`);
    }
  }
});
test(
  'robots walk round one that has come to stand in their way, and straight on again once it has gone',
  { timeout: 120_000 },
  () => {
    const [X, Z] = FARM;
    const w = withCraft(['buggy', X, Z, 0.4]);
    const { m, go, put, tap } = setup(w, 1, { fill: 3 });
    while (!guideOf(m.world, 50));
    go(0.5);
    const { nav } = guideOf(m.world, 0)!;
    const walk = () => {
      const b = P.newBody(X - 6, groundAt(w, X - 6, Z), Z) as Jumper;
      const feet = new Walker(nav);
      assert.ok(feet.go(b, X + 6, groundAt(w, X + 6, Z), Z));
      return feet.ways.map((q, i) => [feet.ways[i - 1] ?? b, q] as const);
    };
    const through = () =>
      walk().some(([a, b]) =>
        Array.from({ length: 21 }, (_, i) => i / 20).some(
          t =>
            meet(
              a.x + (b.x - a.x) * t,
              a.z + (b.z - a.z) * t,
              0,
              0.3,
              0.3,
              X,
              Z,
              0.4,
              SPEC.buggy.wide,
              SPEC.buggy.long,
            ) > 0,
        ),
      );
    assert.ok(!through());
    put(1, X - 1.8, Z);
    go(0.1);
    tap(1, K.DROP);
    go(2, { 1: { fwd: 1 } });
    assert.ok(through());
  },
);
test('the horn is heard while it is held, and a boat full of robots makes room for a person', () => {
  const w = withCraft(['cart', ...FARM]);
  const { m, go, body, put, tap, fleet } = setup(w, 1, { fill: 3 });
  put(1, FARM[0] - 1.6, FARM[1]);
  go(0.1);
  tap(1, K.DROP);
  go(0.1, { 1: { b: K.GADGET } });
  assert.ok(fleet()[9] & HORN);
  go(0.3);
  assert.ok(!(fleet()[9] & HORN));
  const mates = m.players.filter(p => isRobot(p.id) && p.team === m.find(1)!.team);
  assert.ok(mates.length);
  mates.forEach((p, i) => {
    const b = p.body as Jumper;
    delete b.aboard;
    delete b.air;
    Object.assign(b, { x: FARM[0] + 1.5 + i, y: groundAt(w, FARM[0], FARM[1]), z: FARM[1], vx: 0, vy: 0, vz: 0 });
  });
  go(3);
  const riders = fleet().slice(11).filter(Boolean);
  assert.ok(riders.length && riders.every(isRobot), 'they get in with whoever waits');
  go(3, { 1: { fwd: 1 } });
  const r = m.find(riders[0])!;
  assert.ok(Math.hypot(r.body.x - body().x, r.body.z - body().z) < 1.6, 'and ride along');
  tap(1, K.DROP);
  go(8);
  assert.ok(
    fleet()
      .slice(10)
      .every(id => id !== riders[0]),
    'and get out again',
  );
});

test(
  'a boat, its driver and its passenger ride the great wave together, whether it lies still or makes for it',
  { timeout: 60_000 },
  () => {
    // Off the beach in the south, where the wave comes in from the open sea.
    const w: World = {
      ...island(),
      marks: [
        { kind: 'craft', is: 'speedboat', x: -60, y: -0.6, z: 262, yaw: Math.PI },
        { kind: 'craft', is: 'jetski', x: -20, y: -0.6, z: 262, yaw: Math.PI },
      ],
    };
    for (const [i, k] of [
      [0, {}],
      [1, { fwd: 1, b: K.JUMP }],
    ] as [number, Partial<K.Control>][]) {
      const { m, go, body, put, tap, fleet } = setup(w, 2, {}, 'send');
      const at = w.marks![i];
      for (const id of [1, 2]) {
        put(id, at.x - 1.9, at.z, -1.7);
        go(0.1);
        tap(id, K.DROP);
      }
      assert.ok(body().drive && body(2).seat, 'both get in from the water');
      const wave = m.parts.find(p => 'send' in p) as ReturnType<typeof coming>;
      wave.send(8, 1);
      let high = -9;
      let fast = 0;
      for (let t = 0; t < 95 / TICK; t++) {
        const was = { ...body() };
        go(TICK, { 1: t > 34 / TICK ? k : {} });
        const b = body();
        const p = body(2);
        const q = b.drive;
        assert.ok(q && p.seat && m.find(1)!.alive && m.find(2)!.alive, `both are still in it after ${t} ticks`);
        assert.ok(Math.hypot(b.x - p.x, b.y - p.y, b.z - p.z) < 2.6, 'and together');
        assert.ok(
          Math.hypot(b.x - was.x, b.y - was.y, b.z - was.z) < 0.9,
          `nobody is flung, at ${b.x}, ${b.y}, ${b.z}`,
        );
        assert.ok(q.y > groundAt(w, q.x, q.z) - 0.6, `it is not driven under, at ${q.x}, ${q.y}, ${q.z}`);
        high = Math.max(high, q.y);
        fast = Math.max(fast, speed(q));
      }
      assert.ok(high > 0.8, `the wave lifts it, to ${high}`);
      assert.ok(fast < 30, `it goes ${fast}`);
      tap(1, K.DROP);
      const b = body();
      assert.ok(!b.drive && P.fits(w, b.x, b.y, b.z), 'and they can get out');
      assert.equal(fleet(i)[11], 2, 'the passenger stays');
      tap(2, K.DROP);
      assert.ok(body(2).drive, 'and takes the wheel');
    }
  },
);
test('a robot bound for somewhere far off takes a cart that stands by its way, drives there and gets out', () => {
  const w: World = { ...island(), marks: island().marks!.filter(m => m.kind === 'craft' && m.is === 'cart') };
  const { m, go, put } = setup(w, 1, { fill: 1 });
  const at = w.marks![0];
  const far = { x: -111, z: -78 };
  const r = m.players.find(p => isRobot(p.id))!;
  const part = m.parts.find(p => p.heed && p.blocks)!;
  const b = () => r.body as Jumper;
  const left = () => Math.hypot(b().x - far.x, b().z - far.z);
  // However busy the machine is, it knows its way about from the start.
  while (!guideOf(w, 50));
  // It takes a fancy to one only now and then, so it is asked about somewhere a little different each time.
  Object.assign((m as unknown as { crew: object }).crew, {
    quest: (p: Player) => (p === r ? part.heed!(p, { x: far.x, y: 19, z: far.z - (m.ticks % 7) * 2 }) : null),
  });
  put(1, 283, 40);
  put(r.id, at.x - 6, at.z - 6);
  const from = left();
  let drove = 0;
  for (let t = 0; t < 45 && (!drove || b().drive); t++) {
    go(1);
    if (b().drive) drove++;
  }
  assert.ok(drove > 5, `it drove for ${drove} s`);
  assert.ok(from - left() > 60, `it got ${from - left()} m nearer`);
  assert.ok(!b().drive && r.alive && P.fits(w, b().x, b().y, b().z), 'and is on its feet again');
});
test('a jet ski leaps off the ramp out at sea and comes down on the water', () => {
  const w = island();
  const ramp = [266, -231];
  let q = parked(0, 'jetski', ramp[0] - 40, -0.6, ramp[1], -Math.PI / 2);
  let high = -9;
  let air = 0;
  for (let i = 0; i < 300; i++) {
    q = moveOn(w, q, { ...K.IDLE, fwd: 1 });
    high = Math.max(high, q.y);
    if (q.y > 1 && q.x > ramp[0] + 4) air++;
  }
  assert.ok(high > 2.5 && air > 20, `up to ${high}, for ${air} ticks`);
  assert.ok(q.x > ramp[0] + 20 && Math.abs(q.y + 0.6) < 0.6, `it goes on, at ${q.x}, ${q.y}`);
});
test('a submarine waits at its berth deep under the sea until somebody takes it, and none climbs out onto a dock', () => {
  const w = island();
  const marks = w.marks!.filter(m => m.kind === 'craft' && m.is === 'sub' && m.y < -8);
  assert.ok(marks.length, 'the lab has one');
  const { m, go, body, put, tap, fleet } = setup({ ...w, marks }, 1, {}, 'send');
  const at = marks[0];
  (m.parts.find(p => 'send' in p) as ReturnType<typeof coming>).send(8, 1);
  go(50);
  assert.ok(
    Math.hypot(fleet()[1] - at.x, fleet()[2] - at.y, fleet()[3] - at.z) < 0.1,
    `it is at ${fleet().slice(1, 4)}, wave or no wave`,
  );
  put(1, at.x + Math.cos(at.yaw) * 2.1, at.z - Math.sin(at.yaw) * 2.1, at.y + 0.3);
  go(0.1);
  tap(1, K.DROP);
  assert.ok(body().drive, 'a diver gets in');
  let s = 5;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const dock = [107, 44];
  for (let run = 0; run < 60; run++) {
    const a = rnd() * 6.28;
    const x = dock[0] + Math.cos(a) * 14;
    const z = dock[1] + Math.sin(a) * 14;
    const yaw = Math.atan2(x - dock[0], z - dock[1]) + rnd() - 0.5;
    if (!waterAt(w, x, z) || !clear(w, 'sub', x, -0.35, z, yaw)) continue;
    let q = parked(0, 'sub', x, -0.35, z, yaw);
    for (let i = 0; i < 300; i++) {
      q = moveOn(w, q, { ...K.IDLE, fwd: 1, b: K.JUMP });
      assert.ok(q.y < -0.1, `it is up at ${q.x}, ${q.y}, ${q.z}`);
    }
  }
});

test('water lies on the side of a boat or cart that it hit, and what stops on something beside one leaves none in the air there', () => {
  const p = { x: 100, y: 5, z: -40, yaw: Math.PI / 2, pitch: 0, roll: 0 };
  const { long, wide } = SPEC.cart;
  // It looks along -x, so its nose is at a smaller x and its right side at a smaller z.
  const side = lies(p, 'cart', [100, 5.4, -40 - wide], [0, 0, -1])!;
  assert.ok(
    Math.abs(side.x - 0.62) < 0.01 && Math.abs(side.y - 0.4) < 0.01 && Math.abs(side.z) < 0.01,
    JSON.stringify(side),
  );
  // As it is drawn a little to one side of where it was hit, the water still lies against it.
  assert.ok(Math.abs(lies(p, 'cart', [100, 5.4, -40 - wide - 0.4], [0, 0, -1])!.x - 0.62) < 0.01);
  // On a sprinkler or a duck half a metre before its nose, fired at from the side.
  assert.equal(lies(p, 'cart', [100 - long - 0.5, 5.4, -40.4], [0, 0, -1]), null);
  // Over its bonnet, on whatever is flying past.
  assert.equal(lies(p, 'cart', [99.2, 6.4, -40], [0, 0, -1]), null);
});
