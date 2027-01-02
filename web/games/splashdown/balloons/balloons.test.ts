import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Splashdown } from '../match.ts';
import * as R from '../rules.ts';
import { step, type Jumper } from '../drop.ts';
import { island } from '../island.ts';
import { bare } from '../bare.ts';
import { NONE } from '../twists/days.ts';
import { ASHORE } from '../places.ts';
import * as K from '../fight/messages.ts';
import * as G from '../fight/numbers.ts';
import * as P from '../fight/guns.ts';
import type { Player } from '../fight/players.ts';
import type { Part } from '../parts.ts';
import { groundAt, indexWorld, overlaps, type World } from '../../../engine/world.ts';
import { isRobot } from '../../../kit/robots.ts';
import { TICK } from '../../../shared/protocol.ts';
import { UP, balloonsOf, type One } from './balloons.ts';
import { CEILING, fly, resting, type Balloon } from './fly.ts';
import { fenceOf } from './fence.ts';
import { closingRing } from '../closing.ts';
import { circleOf } from '../fight/ring.ts';
import { courseTo, steer } from './helm.ts';
import { berths, survey } from './place.ts';
import { TOUCHES, newFoot, twisterOf } from '../tempest/wind.ts';
import { BASKET, MIDDLE, SEATS } from './shape.ts';
import { besideOf, type Aboard } from './step.ts';
import { EACH, WHO, met, type Fat, type Stands } from './told.ts';
import { EACH as OF, LAYERS, blowAt, blown, dealWinds } from './wind.ts';

const dice = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
/** A field levelled and cleared, so that these go on working as the island changes. */
const FARM = [8, -21] as const;
const ROOM = 30;
const cleared = (() => {
  const w = island();
  const h = w.terrain.h.slice();
  const on = (x: number, z: number, r: number) => Math.abs(x - FARM[0]) < r && Math.abs(z - FARM[1]) < r;
  for (let i = 0; i < h.length; i++) {
    if (on((i % w.w) - w.w / 2 + 0.5, Math.floor(i / w.w) - w.d / 2 + 0.5, ROOM)) h[i] = 4;
  }
  return indexWorld({
    ...w,
    terrain: { ...w.terrain, h },
    water: w.water.filter(q => q.deep),
    boxes: w.boxes.filter(b => !on((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, ROOM + 6)),
  });
})();
/**
 * Works out every control again as the browser of whoever is in a balloon would, from the same body as it was told it,
 * and checks that it comes to the same.
 */
class Watched extends Splashdown {
  checked = 0;
  protected override move(p: Player, k: K.Control) {
    const b =
      p.alive && (p.body as Jumper).rail?.on === 'balloon' ? (JSON.parse(JSON.stringify(p.body)) as Jumper) : null;
    const m = structuredClone(p.weapon);
    const ball = super.move(p, k);
    const now = p.body as Jumper;
    // How near the train is only the server says.
    if (b && now.rail?.on === 'balloon') {
      step(this.world, b, m, k, false);
      assert.deepEqual(
        { ...JSON.parse(JSON.stringify(b)), pack: 0, train: 0 },
        { ...JSON.parse(JSON.stringify(now)), pack: 0, train: 0 },
      );
      this.checked++;
    }
    return ball;
  }
}
/** A match with one balloon, tied down in the middle of the field, in a light wind. */
function setup(people = 1, settings: Partial<R.Settings> = {}, world: World = cleared) {
  const all = Array.from({ length: people }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, color: i, connected: true }));
  const m = bare(
    new Watched(
      {
        settings: {
          ...R.defaults(),
          fill: 0,
          twist: NONE,
          party: people > 1 ? R.SOLO : R.defaults().party,
          ...settings,
        },
        players: () => all,
        music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
      } as never,
      dice(77),
      world,
    ),
    'balloons',
  );
  const seq = new Map<number, number>();
  const up = m.parts.find(p => 'balloons' in p) as unknown as { balloons: One[] };
  up.balloons.length = 1;
  const c = up.balloons[0];
  const calm = c.at.winds;
  Object.assign(c, { at: resting(0, FARM[0], 4, FARM[1], calm), course: null, guest: 0, design: 0 });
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
  const tap = (id: number, b: number = K.DROP) => {
    go(TICK, { [id]: { b } });
    go(4 * TICK);
  };
  go(G.COUNTDOWN + 0.2);
  /** Someone beside it gets in. */
  const board = (id = 1) => {
    put(id, FARM[0] + 1.9, FARM[1]);
    go(0.1);
    tap(id);
  };
  return {
    m,
    c,
    go,
    body,
    put,
    tap,
    board,
    told: () => m.view().balloons,
    on: (id = 1) => {
      const r = body(id).rail;
      return r?.on === 'balloon' ? r : null;
    },
  };
}

// ---- The wind
test('every match has a wind at some height for each way, or near enough, that both sides work out alike', () => {
  for (let s = 1; s < 300; s++) {
    const w = dealWinds(dice(s * 77));
    const all = Array.from({ length: LAYERS }, (_, i) => Math.atan2(w[i * OF + 2], w[i * OF + 1])).sort(
      (a, b) => a - b,
    );
    const gap = Math.max(...all.map((a, i) => (i ? a - all[i - 1] : a - all[all.length - 1] + Math.PI * 2)));
    assert.ok(gap < Math.PI * 1.05, `nothing blows over ${gap} of the way round`);
    const o = { x: 0, z: 0 };
    let was = { ...blowAt(w, 0, o) };
    for (let y = 0; y < 100; y += 0.25) {
      const now = { ...blowAt(w, y, o) };
      assert.ok(Math.hypot(now.x - was.x, now.z - was.z) < 1.1, 'it eases from one into the next');
      was = now;
    }
  }
});

// ---- The flight
test('it goes on rising after the burner stops, comes down again by itself, and lands without a bump', () => {
  let q: Balloon = { ...resting(0, FARM[0], 4, FARM[1], blown(dealWinds(dice(9)), 0.4)), load: 1 };
  const run = (s: number, burn = false, vent = false) => {
    for (let i = 0; i < s / TICK; i++) q = fly(cleared, q, burn, vent);
  };
  run(4, true);
  const off = q.y;
  run(5);
  assert.ok(q.y > off + 4, `${off} to ${q.y}`);
  let hard = 0;
  let top = q.y;
  for (let i = 0; i < 3600 && !q.down; i++) {
    const v = q.vy;
    q = fly(cleared, q, false, false);
    top = Math.max(top, q.y);
    if (q.down) hard = v;
  }
  assert.ok(q.down && top < 40 && hard > -3, `down at ${hard} from ${top}`);
});
test('its vent brings it down sooner, and nothing takes it up out of sight', () => {
  let q: Balloon = { ...resting(0, FARM[0], 4, FARM[1], dealWinds(dice(9))), load: 1 };
  for (let i = 0; i < 3000; i++) {
    q = fly(cleared, q, true, false);
    assert.ok(q.y < CEILING + 9 && q.vy < 5);
  }
  const top = q.y;
  let a = q;
  let b = q;
  for (let i = 0; i < 600; i++) {
    a = fly(cleared, a, false, false);
    b = fly(cleared, b, false, true);
  }
  assert.ok(top > 60 && b.y < a.y - 10, `${top}, ${a.y}, ${b.y}`);
});
test('hundreds of minutes of anybody at the burner over the real island leave none stuck, under the ground or off the map', () => {
  const w = island();
  const rnd = dice(41);
  let held = 0;
  for (let run = 0; run < 40; run++) {
    let q: Balloon | null = null;
    while (!q) {
      const x = (rnd() - 0.5) * 500;
      const z = (rnd() - 0.5) * 460;
      const y = groundAt(w, x, z);
      if (
        y > 0 &&
        !overlaps(w, x - 5, y + 1.05, z - 5, x + 5, y + 30, z + 5) &&
        !overlaps(w, x - 1.2, y + 0.05, z - 1.2, x + 1.2, y + 3, z + 1.2)
      )
        q = { ...resting(run % 3, x, y, z, blown(dealWinds(rnd), [0.4, 1, 1.7, 3.2][run % 4])), load: 1 + (run % 4) };
    }
    let burn = true;
    let vent = false;
    let still = 0;
    for (let t = 0; t < 60 * 150; t++) {
      if (t % 45 === 0) {
        const r = rnd();
        burn = t < 150 || r < 0.4;
        vent = !burn && r > 0.93;
      }
      const was: Balloon = q!;
      const told: string = t % 101 ? '' : JSON.stringify(was);
      q = fly(w, was, burn, vent);
      if (told) {
        assert.equal(JSON.stringify(was), told, 'what it was is not changed');
        assert.deepEqual(
          JSON.parse(JSON.stringify(fly(w, JSON.parse(told) as Balloon, burn, vent))),
          JSON.parse(JSON.stringify(q)),
          'the same from what a browser is told',
        );
      }
      for (const n of Object.values(q)) assert.ok(typeof n !== 'number' || Number.isFinite(n));
      assert.ok(
        q.y >= groundAt(w, q.x, q.z) - 1e-3 && Math.abs(q.x) < w.w / 2 && Math.abs(q.z) < w.d / 2,
        `${q.x}, ${q.y}, ${q.z}`,
      );
      still = !q.down && Math.abs(q.vx) + Math.abs(q.vy) + Math.abs(q.vz) < 0.1 ? still + 1 : 0;
      assert.ok(still < 900, `hangs at ${q.x}, ${q.y}, ${q.z}`);
    }
    if (q.jam > 300) held++;
  }
  assert.ok(held < 3, `${held} of 40 are held by something in the end`);
});
test('the more holes the sooner it is down, never fast, and one without gas comes down too', () => {
  const lands = (holes: number, gas = 1) => {
    let q: Balloon = {
      ...resting(0, FARM[0], 60, FARM[1], [30, 0, 0, 50, 0, 0, 70, 0, 0, 90, 0, 0, 0]),
      tied: false,
      down: false,
      load: 1,
      heat: 0.64,
      holes,
      gas,
    };
    let t = 0;
    while (!q.down && t < 60 * 400) {
      const v = q.vy;
      q = fly(cleared, q, q.vy < 0.3, false);
      t++;
      if (q.down) assert.ok(v > -4, `${holes} holes: ${v}`);
    }
    return t * TICK;
  };
  const whole = lands(0);
  const some = lands(8);
  const many = lands(20);
  assert.ok(whole > 130 && some < whole * 0.75 && many < 45 && many > 10, `${whole}, ${some}, ${many}`);
  assert.ok(lands(0, 0) < 60);
});
test('the ring takes one in the air along as it closes, over whatever is in the way', () => {
  const w = island();
  const rnd = dice(23);
  for (let run = 0; run < 24; run++) {
    const s = 60 * [3, 6, 10][run % 3];
    const ring = closingRing(w, s, rnd);
    const from = { x: (rnd() - 0.5) * 300, z: (rnd() - 0.5) * 300 };
    const high = 8 + rnd() * 60;
    let q: Balloon = {
      ...resting(0, from.x, Math.max(0, groundAt(w, from.x, from.z)) + high, from.z, blown(dealWinds(rnd), 3.2)),
      tied: false,
      down: false,
      load: 1,
      heat: 0.56,
    };
    let was = true;
    for (let left = s; left > 0; left -= TICK) {
      q = { ...q, gas: 1, fence: fenceOf(ring, left) };
      const { x, z } = q;
      const told = Math.round(left / TICK) % 97 ? '' : JSON.stringify(q);
      const burn = q.vy < (high - q.y) * 0.1;
      q = fly(w, q, burn, false);
      if (told) {
        const again = fly(w, JSON.parse(told) as Balloon, burn, false);
        assert.deepEqual(JSON.parse(JSON.stringify(again)), JSON.parse(JSON.stringify(q)));
      }
      const c = circleOf(ring, left - TICK);
      const isIn = Math.hypot(q.x - c.x, q.z - c.z) < c.r;
      // One that came down may be left behind there.
      if (was && !q.down) assert.ok(isIn, `run ${run}: outside with ${left} s left, at ${q.x}, ${q.y}, ${q.z}`);
      was = isIn;
      assert.ok(Math.hypot(q.x - x, q.z - z) < 0.6, 'it is never thrown about');
      assert.ok(q.y >= groundAt(w, q.x, q.z) - 1e-3);
    }
  }
});
test('one that goes up outside the ring is blown back in', () => {
  const fence = { x: FARM[0] - 200, z: FARM[1], r: 100, vx: 0, vz: 0, vr: 0 };
  let q: Balloon = {
    ...resting(0, FARM[0], 50, FARM[1], dealWinds(dice(9))),
    tied: false,
    down: false,
    load: 1,
    heat: 0.6,
    fence,
  };
  for (let t = 0; t < 40 / TICK; t++) q = fly(cleared, q, q.vy < (60 - q.y) * 0.1, false);
  assert.ok(!q.down && Math.hypot(q.x - fence.x, q.z - fence.z) < fence.r, `${q.x}, ${q.z}`);
});
test('a twister takes one round with it, well out from the middle, and throws it off', () => {
  const w = island();
  const calm = blown(dealWinds(dice(5)), 1);
  const f = newFoot();
  let thrown = 0;
  for (let id = 1; id < 9; id++) {
    const t = twisterOf(w, id * 101);
    const from = (TOUCHES + 8) / TICK;
    t.at(from, f);
    // One is still tied down.
    let q: Balloon = {
      ...resting(0, f.x + 34, Math.max(0, groundAt(w, f.x + 34, f.z)) + (id % 4 ? 30 : 0), f.z, calm),
      ...(id % 4 && { tied: false, down: false, heat: 0.56 }),
    };
    let fast = 0;
    let near = Infinity;
    for (let i = from; i < from + 30 / TICK; i++) {
      const was = q.reel;
      const gale = { id: id * 101, t: i };
      const told = i % 97 ? '' : JSON.stringify(q);
      q = fly(w, q, false, false, { gale });
      if (told)
        assert.deepEqual(
          JSON.parse(JSON.stringify(fly(w, JSON.parse(told) as Balloon, false, false, { gale }))),
          JSON.parse(JSON.stringify(q)),
        );
      t.at(i, f);
      near = Math.min(near, Math.hypot(q.x - f.x, q.z - f.z));
      fast = Math.max(fast, Math.hypot(q.vx, q.vz));
      if (was >= 0 && q.reel < 0) thrown++;
    }
    assert.ok(fast > 9 && fast < 32, `${id} goes ${fast}`);
    assert.ok(near > 8, `${id} gets within ${near} of it`);
    assert.ok(!q.tied);
  }
  assert.ok(thrown > 1, `${thrown} are thrown off`);
});
test('snow that comes down round one lifts it, and never sets over it', () => {
  const w = { ...cleared, high: cleared.terrain.h.map(h => h + 2) as Float64Array };
  const calm = blown(dealWinds(dice(5)), 1);
  let q = resting(0, FARM[0], 4, FARM[1], calm);
  for (let i = 0; i < 60; i++) q = fly(w, q, false, false);
  assert.equal(q.y, 6);
});
test('there is always somewhere to tie them down, in the open and not near each other', () => {
  const w = island();
  const all = survey(w);
  assert.ok(all.length > 30);
  for (let s = 1; s < 60; s++) {
    const some = berths(w, 3, dice(s * 991), () => true);
    assert.equal(some.length, 3);
    for (const b of some) {
      assert.equal(groundAt(w, b.x, b.z), b.y);
      assert.ok(!overlaps(w, b.x - 4, b.y + 4, b.z - 4, b.x + 4, b.y + 40, b.z + 4));
    }
  }
});
test('one is tied down as near to the balloon meet as there is room', () => {
  const w = island();
  const meet = { x: 66, z: 114 };
  for (let s = 1; s < 12; s++)
    assert.ok(berths(w, 1, dice(s * 13), () => true, meet).some(b => Math.hypot(b.x - meet.x, b.z - meet.z) < 80));
});
test('left to itself it finds the height that takes it near to where it is bound', () => {
  const w = island();
  const rnd = dice(5);
  const miss: number[] = [];
  for (let run = 0; run < 14; run++) {
    const b = berths(w, 1, rnd, () => true)[0];
    const far = ASHORE.filter(p => Math.hypot(p.x - b.x, p.z - b.z) > 90 && Math.hypot(p.x - b.x, p.z - b.z) < 330);
    const to = far[Math.floor(rnd() * far.length)];
    let q: Balloon = { ...resting(0, b.x, b.y, b.z, blown(dealWinds(rnd), 1)), load: 1 };
    let down = 0;
    const c = courseTo(to.x, to.z);
    for (let t = 0; t < 60 * 220 && down < 60; t++) {
      const d = steer(w, q, c, t);
      q = fly(w, q, !!(d & 1), !!(d & 2));
      down = q.down && t > 600 ? down + 1 : 0;
    }
    assert.ok(down >= 60, 'it comes down');
    miss.push(Math.hypot(q.x - to.x, q.z - to.z));
  }
  miss.sort((a, b) => a - b);
  assert.ok(miss[7] < 75, `${miss.map(Math.round)}`);
});

// ---- Getting in and out, and what goes on in it
test('G gets in, jump burns, crouch vents, and the browser of whoever is in it comes to the same every tick', () => {
  const { m, c, go, body, board, on, tap } = setup();
  board();
  assert.ok(on()?.pilot, 'at the burner');
  assert.ok(c.at.tied);
  go(8, { 1: { b: K.JUMP, yaw: 0.4 } });
  assert.ok(!c.at.tied && c.at.y > 8 && c.at.gas < 1, `${c.at.y}`);
  const { heat } = c.at;
  go(1.5, { 1: { b: K.CROUCH, side: 1 } });
  assert.ok(c.at.heat < heat - 0.1);
  assert.ok(m.checked > 400);
  const b = body();
  assert.ok(Math.abs(b.y - c.at.y - BASKET.floor) < 1);
  assert.ok(Math.hypot(b.x - c.at.x, b.z - c.at.z) < 1.2);
  go(3, { 1: { b: K.JUMP } });
  const { y } = body();
  assert.ok(y > 9);
  tap(1);
  assert.equal(on(), null);
  assert.equal(c.in.length, 0);
  go(8);
  assert.ok(body().ground && body().y < 6 && m.find(1)!.alive, 'down on their feet');
});
test('on the ground they step out beside it, and it stands there for the next', () => {
  const { c, go, body, board, on, tap } = setup(2);
  board();
  tap(1);
  assert.equal(on(), null);
  assert.ok(body().ground && besideOf(c.at, body().x, body().z) > 0.25);
  go(20);
  board(2);
  assert.ok(on(2)?.pilot);
});
test('four fit in it, a fifth does not, whoever is left takes the burner, and a person takes the place of a robot', () => {
  const { m, c, go, board, on, tap, told } = setup(5);
  for (let i = 1; i <= 5; i++) board(i);
  assert.deepEqual(c.in, [1, 2, 3, 4]);
  assert.equal(on(5), null);
  assert.equal(c.at.load, SEATS);
  assert.deepEqual(
    [0, 1, 2, 3].map(i => told()[WHO + i * 3]),
    [1, 2, 3, 4],
  );
  assert.equal(told().length, EACH);
  assert.deepEqual(
    [1, 2].map(i => on(i)!.pilot),
    [true, false],
  );
  go(8, { 1: { b: K.JUMP } });
  assert.ok(c.at.y > 6, `${c.at.y}`);
  const { y } = c.at;
  go(2, { 1: { b: 0 }, 2: { b: K.CROUCH } });
  assert.ok(c.at.y > y, 'only whoever has the burner works it');
  for (const i of [1, 2, 3, 4]) assert.ok(Math.abs(m.find(i)!.body.y - c.at.y) < 1.2, 'all go up with it');
  tap(1);
  go(0.1);
  assert.deepEqual(c.in, [2, 3, 4]);
  assert.ok(on(2)!.pilot);
  assert.ok(m.checked > 300);
});
test('they walk about in it a little and never out of it, lie of the floor and all', () => {
  const { c, go, body, board, on } = setup();
  board();
  const from = on()!.r;
  go(1, { 1: { side: 1, yaw: 0 } });
  assert.ok(Math.abs(on()!.r - from) > 0.3 || Math.abs(on()!.r) > 0.6);
  for (let i = 0; i < 40; i++) {
    go(0.3, { 1: { fwd: 1, yaw: i * 1.3, b: i % 3 ? K.JUMP : 0 } });
    assert.ok(Math.max(Math.abs(on()!.r), Math.abs(on()!.d)) <= BASKET.room + 1e-6);
    assert.ok(Math.abs(body().y - c.at.y) < 1);
  }
});

// ---- Paint
const FAT: Fat = [5, 5.5, 5];
const at: Stands = { x: 0, y: 20, z: 0, yaw: 0, ax: 0, az: 0 };
test('the basket stops paint from below, heads and shoulders show over its rim, and those in it shoot out', () => {
  const hit = (x: number, y: number, z: number, dx: number, dy: number, dz: number) =>
    met([[at, FAT]], x, y, z, dx, dy, dz);
  assert.notEqual(hit(0, 18, 0, 0, 4, 0), null, 'from under it');
  assert.notEqual(hit(-6, 20.6, 0, 10, 0, 0), null, 'at the knees');
  assert.equal(hit(-6, 21.6, 0, 10, 0, 0), null, 'at the shoulders');
  assert.equal(hit(0.3, 21.6, 0, 10, -3, 0), null, 'from inside');
  assert.notEqual(hit(-20, 20 + MIDDLE, 0, 40, 0, 0), null, 'the cloth');
});
test('paint on the cloth makes a hole where it lands, and enough of them bring it down gently with everyone in it', () => {
  const { m, c, go, body, put, board, told, on } = setup(2);
  board();
  go(9, { 1: { b: K.JUMP } });
  assert.ok(c.at.y > 7);
  m.find(2)!.weapon.spare = 400;
  const shoot = () => {
    const x = c.at.x + 20;
    const z = c.at.z;
    put(2, x, z);
    const dx = c.at.x + c.at.ax * MIDDLE - x;
    const dz = c.at.z + c.at.az * MIDDLE - z;
    const aim = {
      yaw: Math.atan2(-dx, -dz),
      pitch: Math.atan2(c.at.y + MIDDLE - P.eyeOf(body(2)) + 1, 20),
      b: K.holding(G.PISTOL),
    };
    go(0.05, { 2: { ...aim, b: aim.b | K.FIRE } });
    go(0.3, { 2: aim });
  };
  for (let i = 0; i < 40 && c.at.holes < 3; i++) shoot();
  assert.ok(c.at.holes >= 1, 'it is hit');
  assert.equal(told()[10], c.at.holes);
  assert.equal(m.view().torn[0].length, c.at.holes * 2);
  balloonsOf.get((m as unknown as { land: World }).land)!.tear(0, 24);
  let v = 0;
  for (let i = 0; i < 90 && !c.at.down; i++) {
    go(1, { 1: { b: K.JUMP } });
    v = Math.min(v, c.at.vy);
  }
  assert.ok(c.at.down && v > -4.2, `down at ${v}`);
  assert.ok(m.find(1)!.alive);
  assert.ok(on());
});
test('a twister leaves holes in one, and everyone who was in it alive', () => {
  const { m, c, go, board, on, body } = setup();
  const f = newFoot();
  const t = (TOUCHES + 8) / TICK;
  let holes = 0;
  for (const id of [1, 2, 6, 8, 11, 13]) {
    twisterOf(cleared, id).at(t, f);
    board();
    const r = on()!;
    const q = (c.at = {
      ...r.q,
      x: f.x + 32,
      y: Math.max(0, groundAt(cleared, f.x + 32, f.z)) + 34,
      z: f.z,
      tied: false,
      down: false,
      heat: 0.56,
      holes: 0,
      reel: 0,
    });
    body().rail = { ...r, q };
    body().gale = { id, t };
    go(26);
    assert.ok(m.find(1)!.alive);
    assert.ok(P.fits(cleared, body().x, body().y, body().z));
    holes += c.at.holes;
    delete body().gale;
    delete body().whirl;
    delete body().air;
    delete body().rail;
    go(0.1);
    Object.assign(c, { at: resting(0, FARM[0], 4, FARM[1], c.at.winds), torn: [], flat: 0, spent: 0 });
  }
  assert.ok(holes > 0);
});
test('with no gas left it comes down, and the air goes out of it', () => {
  const { c, go, board, told, on, tap } = setup();
  board();
  c.at = { ...c.at, gas: 0.1 };
  (on() as Aboard).q = c.at;
  go(12, { 1: { b: K.JUMP } });
  assert.equal(c.at.gas, 0);
  go(60);
  assert.ok(c.at.down);
  go(14);
  assert.equal(told()[11], 1);
  assert.ok(on(), 'nobody is thrown out');
  tap(1);
  assert.equal(on(), null);
  tap(1);
  assert.equal(on(), null, 'nobody gets in again');
});
test('one that drifts about with nobody in it comes down once its time is up, wherever the wind has it', () => {
  for (const [x, z] of [
    [-190, 0],
    [60, -120],
    [120, 120],
  ]) {
    const { c, go } = setup();
    c.course = { ...courseTo(-x, -z, 45), up: 45 };
    c.till = 0;
    c.at = { ...resting(0, x, 60, z, c.at.winds), tied: false, down: false, heat: 0.58, gas: 0.5 };
    go(200);
    assert.ok(c.at.down, `from ${x}, ${z} it is still at ${c.at.x}, ${c.at.y}, ${c.at.z}`);
    assert.equal(c.at.gas, 0.5);
  }
});
test('somebody a good way up in one is told of, once', () => {
  const { m, c, go, board } = setup();
  const did: string[] = [];
  (m.parts as unknown as { did?: unknown }[]).push({
    did: (p: Player, what: string) => did.push(`${p.id} ${what}`),
    view: () => ({}),
  } as never);
  board();
  go(28, { 1: { b: K.JUMP } });
  assert.ok(c.at.y > UP + 4);
  go(20);
  assert.deepEqual(did, ['1 balloon']);
});

// ---- Everyone else
test('nobody walks through a basket', () => {
  const { c, go, body, put } = setup();
  put(1, FARM[0] + 4, FARM[1]);
  go(2, { 1: { fwd: 1, yaw: Math.PI / 2 } });
  assert.ok(besideOf(c.at, body().x, body().z) > 0.2, `${body().x}`);
});
test('a robot bound for somewhere far off takes one there, gets out where it can walk on, and leaves it be', () => {
  let flown = 0;
  // Some think of somewhere nearer before they get in, and then walk, so as many matches as it takes for two to have
  // gone up.
  for (let seed = 1; seed <= 12 && flown < 2; seed++) {
    const w = island();
    const m = new Splashdown(
      {
        settings: { ...R.defaults(), twist: NONE, party: R.TOGETHER, fill: 1 },
        players: () => [{ id: 1, name: 'P1', color: 0, connected: true }],
        music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
      } as never,
      dice(seed),
    );
    const part = m.parts.find(p => 'balloons' in p) as Part & { balloons: One[] };
    const c = part.balloons.find(c => c.at.tied)!;
    const p = m.players.find(p => isRobot(p.id))!;
    const b = p.body as Jumper;
    // Keep a spectator alive. The match ends when only robots remain.
    const spectator = m.find(1)!;
    spectator.shield = Infinity;
    while (!m.phase.is('play') || m.ticks < 60 * 40) {
      assert.ok(!m.phase.is('over'), `match ${seed} ended early`);
      m.tick();
    }
    const x = c.at.x + 2;
    const { z } = c.at;
    delete b.aboard;
    delete b.air;
    Object.assign(b, { x, y: c.at.y, z, vx: 0, vy: 0, vz: 0, ground: true });
    for (
      let i = 0;
      i < 400 && part.heed!(p, { x: x + Math.sin(i) * 160, y: 0, z: z + Math.cos(i) * 160 }) !== c.at;
      i++
    );
    let on = 0;
    let up = 0;
    let far = 0;
    for (let i = 0; i < 60 * (on ? 300 : 10) && (b.rail?.on === 'balloon' || !on); i++) {
      m.players.forEach(o => {
        o.shield = Infinity;
      });
      // The shield stops shots, but the shrinking ring can still put the spectator out mid-flight.
      spectator.outside = 0;
      assert.ok(!m.phase.is('over'), `match ${seed} ended before the robot landed`);
      if (!on) Object.assign(b, { x, z });
      m.tick();
      if (b.rail?.on === 'balloon') {
        on++;
        if (!c.at.down) up++;
        far = Math.max(far, Math.hypot(b.x - x, b.z - z));
      }
    }
    if (!on) continue;
    flown++;
    assert.ok(
      isRobot(p.id) && on < 60 * 280 && up > on / 2,
      `match ${seed}: in it for ${on} ticks, and off the ground for ${up}`,
    );
    assert.ok(far > 25, `match ${seed}: it got ${far.toFixed(0)} m`);
    if (p.alive) {
      for (let i = 0; i < 120; i++) m.tick();
      assert.equal(b.rail, undefined);
      assert.ok(P.fits(w, b.x, b.y + 0.05, b.z));
    }
  }
  assert.equal(flown, 2);
});
