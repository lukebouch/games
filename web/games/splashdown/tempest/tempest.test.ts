import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seeded } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import * as messages from '../fight/messages.ts';
import * as guns from '../fight/guns.ts';
import * as numbers from '../fight/numbers.ts';
import { groundAt, lieAt, wadeDepth, type World } from '../../../engine/world.ts';
import { bare } from '../bare.ts';
import { step, type Jumper } from '../drop.ts';
import { island } from '../island.ts';
import { Splashdown } from '../match.ts';
import * as rules from '../rules.ts';
import { DAYS } from '../skies/days.ts';
import { NONE } from '../twists/days.ts';
import { Ahead } from './ahead.ts';
import type { avalanche } from './avalanche.ts';
import { claim, isFirst, release, taken } from './great.ts';
import { hillOf } from './hill.ts';
import { LASTS as RUNS, STEPS } from './slide.ts';
import { buried, sliding } from './snowed.ts';
import type { twister } from './twister.ts';
import { whirling } from './whirled.ts';
import { ALOFT } from './windblown.ts';
import { FAILS, TOUCHES, newFoot, twisterOf } from './wind.ts';

const named = (name: string) => {
  const n = DAYS.findIndex(d => d.name === name);
  assert.ok(n >= 0, name);
  return n;
};
const NOON = named('Clear noon');
const STORM = named('Thunder at dusk');
const SNOW = named('Fresh powder');
function setup(settings: Partial<rules.Settings> = {}, seed = 5, keep: 'strike' | 'crack' | null = null) {
  const all = [{ id: 1, name: 'P', color: 0, connected: true }];
  const m = new Splashdown(
    {
      settings: { ...rules.defaults(), fill: 0, party: rules.SOLO, twist: NONE, sky: NOON, ...settings },
      players: () => all,
      music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
    } as never,
    seeded(seed),
  );
  if (keep) bare(m, keep);
  let seq = 0;
  const go = (seconds: number, k: Partial<messages.Control> = {}) => {
    for (let i = 0; i < Math.round(seconds / TICK); i++) {
      m.input(1, {
        a: 'run',
        k: [messages.pack(++seq, messages.tidy({ ...messages.IDLE, b: messages.holding(me.weapon.gun), ...k }))],
      } as never);
      m.tick();
    }
  };
  const me = m.find(1)!;
  const body = me.body as Jumper;
  return {
    m,
    go,
    me,
    body,
    wind: m.parts.find(p => 'strike' in p) as ReturnType<typeof twister>,
    snow: m.parts.find(p => 'crack' in p) as ReturnType<typeof avalanche>,
  };
}
type Match = ReturnType<typeof setup>;
/** Down on the ground at a spot. */
function stand({ m, body, go }: Match, x: number, z: number) {
  while (!m.phase.is('play')) go(TICK);
  delete body.aboard;
  delete body.air;
  Object.assign(body, { x, z, y: lieAt(m.world, x, z), vx: 0, vy: 0, vz: 0, ground: true });
  go(0.5);
}
/** Whether there is dry ground there to stand on. */
const dry = (w: World, x: number, z: number) => {
  const y = lieAt(w, x, z);
  return y > 1 && guns.fits(w, x, y + 0.05, z) && !wadeDepth(w, x, y, z);
};
/** A twister whose foot is over dry ground out in the open some way in, when, and where that is. */
function overLand(w: World) {
  for (let id = 1; id < 60; id++) {
    for (let s = TOUCHES + 14; s < FAILS - 30; s += 4) {
      const f = twisterOf(w, id).at(s / TICK, newFoot());
      if (
        !f.wet &&
        Math.abs(f.x) < 150 &&
        Math.abs(f.z) < 150 &&
        dry(w, f.x, f.z) &&
        guns.fits(w, f.x, groundAt(w, f.x, f.z) + 9, f.z)
      )
        return { id, s, ...f };
    }
  }
  throw new Error('none');
}

test('whoever is under it is carried round and up, let go high over the ground, and comes down alive by canopy', () => {
  const it = setup({}, 5, 'strike');
  const { m, go, me, body, wind } = it;
  const f = overLand(m.world);
  stand(it, f.x, f.z);
  const { y } = body;
  wind.strike(f.id, Math.round((f.s - 1) / TICK));
  let up = 0;
  let round = 0;
  let opened = 0;
  for (let i = 0; i < 40 / TICK; i++) {
    go(TICK);
    if (whirling(body)) {
      round++;
      up = Math.max(up, body.y - y);
      assert.ok(m.view().whirled.includes(1));
    } else if (round && body.air) opened++;
    if (opened && body.ground) break;
  }
  assert.ok(round > 2 / TICK, `they are in it for ${round} ticks`);
  assert.ok(up > 25, `they go up ${up} m`);
  assert.ok(opened > 60);
  assert.ok(me.alive);
  assert.ok(guns.fits(m.world, body.x, body.y, body.z));
});
test('nobody can be splatted while it has them, nor shoot', () => {
  const it = setup({}, 5, 'strike');
  const { m, go, me, body, wind } = it;
  const f = overLand(m.world);
  stand(it, f.x, f.z);
  wind.strike(f.id, Math.round((f.s - 1) / TICK));
  while (!whirling(body)) go(TICK);
  go(0.5);
  const { ammo } = me.weapon;
  for (let i = 0; i < 60; i++) {
    go(TICK, { b: messages.FIRE | messages.holding(me.weapon.gun) });
    if (whirling(body)) assert.ok(me.weapon.ammo >= ammo);
  }
  assert.ok(whirling(body));
});
test('some way off it only leans on them, and far off nothing happens at all', () => {
  for (const [off, most, least] of [
    [34, 40, 0.3],
    [120, 0.01, 0],
  ] as const) {
    const it = setup({}, 5, 'strike');
    const { m, go, body, wind } = it;
    const f = overLand(m.world);
    const spots = Array.from({ length: 24 }, (_, i) => ({
      x: f.x + Math.sin((i / 24) * 6.283) * off,
      z: f.z + Math.cos((i / 24) * 6.283) * off,
    })).filter(p => dry(m.world, p.x, p.z));
    stand(it, spots[0].x, spots[0].z);
    const { x, z } = body;
    wind.strike(f.id, Math.round(f.s / TICK));
    go(1);
    const d = Math.hypot(body.x - x, body.z - z);
    assert.ok(!whirling(body) && d <= most && d >= least, `${off} m off they move ${d} m`);
  }
});
for (const which of ['strike', 'crack'] as const)
  test(`a browser that runs the same controls has them in the very same place, with ${which === 'strike' ? 'the twister' : 'an avalanche'}`, () => {
    const it = setup({ sky: which === 'crack' ? SNOW : NOON }, 5, which);
    const { m, go, me, body, wind, snow } = it;
    const w = m.world;
    if (which === 'strike') {
      const f = overLand(w);
      stand(it, f.x + 6, f.z);
      wind.strike(f.id, Math.round((f.s - 2) / TICK));
    } else {
      const [s] = inTheWay(w);
      stand(it, s.x, s.z);
      snow.crack(0);
      go(s.t - 1.5);
    }
    go(TICK);
    const { land } = m as unknown as { land: World };
    const copy = structuredClone(body);
    const gun = structuredClone(me.weapon);
    let had = false;
    for (let i = 0; i < 14 / TICK; i++) {
      const k = messages.tidy({
        ...messages.IDLE,
        b: messages.holding(me.weapon.gun) | (i % 70 < 3 ? messages.JUMP : 0),
        side: Math.sin(i / 50),
        fwd: Math.cos(i / 80),
        yaw: i / 300,
      });
      step(land, copy, gun, k, false);
      go(TICK, k);
      if (gun.gun !== me.weapon.gun || guns.bagOf(gun).length !== guns.bagOf(me.weapon).length) {
        Object.assign(gun, structuredClone(me.weapon));
        copy.slots = body.slots;
      }
      // What only the match can tell them, such as that the train has come near.
      for (const n of ['pace', 'pack', 'near', 'train'] as const) {
        if (body[n] === undefined) delete copy[n];
        else copy[n] = body[n] as never;
      }
      had ||= whirling(copy) || sliding(copy);
      assert.deepEqual(copy, body, `tick ${i}`);
    }
    assert.ok(had);
  });
test('it takes up what lies about and lets every bit of it fall somewhere else, strips paint, and breaks what is set down', () => {
  const it = setup({}, 5, 'strike');
  const { m, go, wind } = it;
  const f = overLand(m.world);
  const y = groundAt(m.world, f.x, f.z);
  const far = { x: 0, z: 0 };
  const near = () => m.finds.dropped.filter(d => Math.hypot(d.p[0] - f.x, d.p[2] - f.z) < 5).length;
  for (let d = 60; !dry(m.world, far.x, far.z) || d === 60; d++)
    Object.assign(far, { x: f.x + (f.x > 0 ? -d : d), z: f.z });
  stand(it, 200, 200);
  m.finds.loot.fill(0);
  m.finds.dropped = ['rifle', 'smock', 'climbers'].map((kind, i) => ({
    id: 900 + i,
    kind,
    p: [f.x + i, y, f.z],
  })) as typeof m.finds.dropped;
  const mark = (b: number, x: number, z: number) =>
    (m as unknown as { mark(p: messages.Paint): void }).mark({
      b,
      by: 1,
      c: 0,
      at: [x, lieAt(m.world, x, z), z],
      n: [0, 1, 0],
    });
  mark(9001, f.x + 2, f.z);
  mark(9002, far.x, far.z);
  m.sentries.push({
    id: 77,
    by: 1,
    x: f.x,
    y,
    z: f.z,
    yaw: 0,
    aim: 0,
    pitch: 0,
    cool: 0,
    hp: numbers.SENTRY_HP,
  } as never);
  wind.strike(f.id, Math.round((f.s - 0.5) / TICK));
  go(1.5);
  assert.equal(near(), 0);
  assert.equal(m.view().windblown.length, 3 * ALOFT);
  assert.deepEqual(
    (m as unknown as { marks: { all: messages.Paint[] } }).marks.all.map(p => p.b),
    [9002],
  );
  assert.equal(m.sentries.length, 0);
  // It may well take something up again that it has only just let fall.
  for (let i = 0; i < 12; i++) {
    go(1);
    assert.equal(m.finds.dropped.length + m.view().windblown.length / ALOFT, 3, `${i} s`);
  }
  assert.ok(m.finds.dropped.length > 0);
  for (const d of m.finds.dropped) assert.ok(guns.fits(m.world, d.p[0], d.p[1] + 0.02, d.p[2]) && d.p[1] > 0);
});

/**
 * Where the first face's snow goes through soon after it cracks, and how many seconds after, the nearest to it first.
 */
function inTheWay(w: World) {
  const a = new Ahead(w, 0);
  const { x, z, dx, dz } = a.s.face;
  const all: { x: number; z: number; t: number }[] = [];
  a.look(STEPS);
  for (let d = 26; d < 60; d += 4) {
    for (const o of [0, -5, 5, -10, 10]) {
      const px = x + dx * d - dz * o;
      const pz = z + dz * d + dx * o;
      const t = a.reaches(px, pz, 0);
      if (t < 9 && dry(w, px, pz)) all.push({ x: px, z: pz, t });
    }
  }
  assert.ok(all.length > 5);
  return all;
}
test(
  'whoever is in its way is swept down the mountain, and where it sets round them they are stuck until they dig out by jumping, alive',
  { timeout: 60_000 },
  () => {
    const it = setup({ sky: SNOW }, 5, 'crack');
    const { m, go, me, body, snow } = it;
    let taken = 0;
    let stuck = 0;
    for (const s of inTheWay(m.world).slice(0, 8)) {
      delete body.snow;
      stand(it, s.x, s.z);
      snow.crack(0);
      go(s.t - 1);
      assert.ok(!body.snow, 'it is a while before it gets there');
      let swept = 0;
      for (let i = 0; i < 24 / TICK && !buried(body); i++) {
        go(TICK);
        if (sliding(body)) {
          swept++;
          assert.ok(m.view().snowed.includes(1));
        }
      }
      if (swept > 1 / TICK && Math.hypot(body.x - s.x, body.z - s.z) > 8) taken++;
      assert.ok(me.alive && !sliding(body));
      if (!buried(body)) {
        assert.ok(guns.fits(m.world, body.x, body.y, body.z));
        continue;
      }
      stuck++;
      // Nothing but their own kicks gets them out.
      go(2, { fwd: 1 });
      assert.ok(buried(body));
      const { x, z } = body;
      let kicks = 0;
      while (buried(body) && kicks < 30) {
        go(0.15, { b: messages.JUMP | messages.holding(me.weapon.gun) });
        go(0.1);
        kicks++;
      }
      assert.ok(kicks > 1 && kicks < 14, `${kicks} kicks`);
      go(1);
      assert.ok(me.alive && guns.fits(m.world, body.x, body.y, body.z) && Math.hypot(body.x - x, body.z - z) < 4);
    }
    assert.ok(taken > 4, `${taken} of 8 were taken along`);
    assert.ok(stuck > 1, `${stuck} of 8 were stuck`);
    go(RUNS * TICK);
    assert.ok(!body.slip && me.alive);
  },
);
test('it leaves whoever stands off to one side of it alone', () => {
  const it = setup({ sky: SNOW }, 5, 'crack');
  const { m, go, body, snow } = it;
  const a = new Ahead(m.world, 0);
  const { x, z, dx, dz } = a.s.face;
  a.look(STEPS);
  let at: { x: number; z: number } | null = null;
  for (let o = 20; o < 90 && !at; o += 2) {
    const px = x + dx * 40 - dz * o;
    const pz = z + dz * 40 + dx * o;
    if (a.reaches(px, pz, 2) === Infinity && guns.fits(m.world, px, lieAt(m.world, px, pz) + 0.02, pz))
      at = { x: px, z: pz };
  }
  stand(it, at!.x, at!.z);
  go(0.5);
  const was = [body.x, body.y, body.z];
  snow.crack(0);
  go(28);
  assert.ok(Math.hypot(body.x - was[0], body.y - was[1], body.z - was[2]) < 0.05);
});
test('a grenade up there brings it down, and one a long way off does not; the next match has a whole mountain again', () => {
  const it = setup({ sky: SNOW, minutes: 7 }, 5, 'crack');
  const { m, go, snow, me } = it;
  const f = hillOf(m.world).faces[snow.face];
  stand(it, 150, 150);
  go(8 * 60 * 0.11);
  assert.equal(m.view().slide[2], 0);
  snow.boom!(me, [f.x + 160, 20, f.z + 160], 6);
  go(1);
  assert.equal(m.view().slide[2], 0);
  snow.boom!(me, [f.x + 6, f.y, f.z], 6);
  go(1);
  assert.ok(m.view().slide[2] > 0);
  go(RUNS * TICK);
  assert.ok(m.world.high!.some((h, c) => h !== m.world.terrain.h[c]));
  const next = setup({ sky: NOON });
  assert.equal(next.m.world.high, undefined);
  assert.deepEqual(next.m.world.terrain.h, island().terrain.h);
  assert.deepEqual(next.m.view().slide, []);
});
test('nobody can be buried where nothing lies, and a day without snow has no avalanche whatever goes off', () => {
  const { m, go, me } = setup({ sky: NOON });
  go(60);
  for (const p of m.parts) p.boom?.(me, [-200, 30, -100], 60);
  go(2);
  assert.deepEqual(m.view().slide, []);
});
test(
  'robots in its way get off to one side, most of them, and none ends up inside anything',
  { timeout: 90_000 },
  () => {
    const it = setup({ sky: SNOW, fill: 2, party: rules.SOLO }, 9);
    const { m, go, snow } = it;
    const [s] = inTheWay(m.world);
    const robots = () => m.players.filter(p => p.alive && p.id !== 1);
    go(75);
    const own = robots().slice(0, 10);
    own.forEach((p, i) => {
      const b = p.body as Jumper;
      const a = (i / 10) * 6.283;
      delete b.air;
      delete b.aboard;
      delete b.drive;
      delete b.rail;
      const x = s.x + Math.sin(a) * (3 + i);
      const z = s.z + Math.cos(a) * (3 + i);
      Object.assign(b, { x, z, y: lieAt(m.world, x, z), vx: 0, vy: 0, vz: 0, ground: true });
    });
    snow.crack(0);
    const had = new Set<number>();
    for (let i = 0; i < 300; i++) {
      go(0.1);
      for (const p of own) {
        if ((p.body as Jumper).snow) had.add(p.id);
      }
    }
    assert.ok(own.length > 6);
    for (const p of own) {
      if (p.alive) {
        const b = p.body as Jumper;
        assert.ok(guns.fits(m.world, b.x, b.y, b.z), `${p.id} is in something`);
        assert.ok(!buried(b), `${p.id} is still stuck`);
      }
    }
    // Right under it there isn't time for everyone.
    assert.ok(had.size < own.length, `${had.size} of ${own.length} were caught`);
  },
);

test('there is never more than one great event at once', () => {
  const w = {} as World;
  const a = {};
  const b = {};
  assert.ok(claim(w, a));
  assert.ok(!claim(w, b));
  assert.ok(taken(w, b) && !taken(w, a));
  release(w, b);
  assert.ok(!claim(w, b));
  release(w, a);
  assert.ok(claim(w, b));
});
test(
  'on a day of thunder most matches have a twister, before any great wave, and on a clear one none do',
  { timeout: 120_000 },
  () => {
    let storms = 0;
    let both = 0;
    for (let seed = 1; seed < 5; seed++) {
      const { m, go } = setup({ sky: STORM, minutes: 7 }, seed);
      let first = '';
      for (let i = 0; i < 165; i++) {
        go(1);
        const v = m.view();
        const wind = v.twister.length > 0;
        const wave = v.wave.length > 0;
        if (wind && wave) both++;
        first ||= wind ? 'twister' : wave ? 'wave' : '';
      }
      // Which of them do is up to the dice.
      const dealt = isFirst((m as unknown as { land: World }).land);
      assert.equal(first === 'twister', dealt);
      if (dealt) storms++;
    }
    assert.ok(storms >= 2, `${storms} of 4`);
    assert.equal(both, 0);
    const { m, go } = setup({ sky: NOON, minutes: 7 }, 3);
    for (let i = 0; i < 165; i++) {
      go(1);
      assert.equal(m.view().twister.length, 0);
    }
  },
);
