import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Splashdown } from '../match.ts';
import * as R from '../rules.ts';
import * as K from '../fight/messages.ts';
import * as G from '../fight/numbers.ts';
import * as P from '../fight/guns.ts';
import { TICK } from '../../../shared/protocol.ts';
import { island } from '../island.ts';
import type { Jumper } from '../jumper.ts';
import type { Player } from '../fight/players.ts';
import type { World } from '../../../engine/world.ts';
import type { Host } from '../parts.ts';
import { parklife } from './server.ts';
import { CATCHES, bite } from './fish.ts';
import { NONE } from '../twists/days.ts';
import { watching, type Water } from './ground.ts';
import * as S from './stand.ts';
import type { Kind } from './stand.ts';

/** The day in skies/days.ts DAYS on which everything can be seen from afar. */
const NOON = 3;
const seeded = (seed: number) => {
  let r = seed * 7919 + 1;
  return () => {
    r = (r + 0x6d2b79f5) | 0;
    let n = r;
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
};
/** A match under way with everyone on the ground, `people` of them, and nobody near one another. */
function setup(people = 1, settings: Partial<R.Settings> = {}, seed = 3) {
  const all = Array.from({ length: people }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, color: i, connected: true }));
  const m = new Splashdown(
    {
      settings: { ...R.defaults(), fill: 0, party: R.SOLO, twist: NONE, sky: NOON, ...settings },
      players: () => all,
      music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
    } as never,
    seeded(seed),
  );
  const seq = new Map<number, number>();
  const looks = new Map<number, [number, number]>();
  const go = (seconds: number, k: Partial<K.Control> = {}, id = 1) => {
    for (let i = 0; i < Math.max(1, Math.round(seconds / TICK)); i++) {
      for (const p of all) {
        const n = (seq.get(p.id) ?? 0) + 1;
        const [yaw, pitch] = looks.get(p.id) ?? [0, 0];
        seq.set(p.id, n);
        m.input(p.id, {
          a: 'run',
          k: [
            K.pack(
              n,
              K.tidy({ ...K.IDLE, yaw, pitch, b: K.holding(m.find(p.id)!.weapon.gun), ...(p.id === id ? k : {}) }),
            ),
          ],
        } as never);
      }
      m.tick();
    }
  };
  go(G.COUNTDOWN + 0.2);
  const put = (id: number, x: number, y: number, z: number) => {
    const b = m.find(id)!.body as Jumper;
    delete b.aboard;
    delete b.air;
    Object.assign(b, { x, y, z, vx: 0, vy: 0, vz: 0, ground: true });
  };
  for (const p of all) put(p.id, 8 + p.id * 3, 3.55, 0);
  const stands = S.standsOf(m.world);
  const all1 = (kind: Kind) => m.view().park.filter(n => stands[n]!.kind === kind);
  const at = (kind: Kind, id = 1, which = 0) => {
    const n = all1(kind)[which];
    const s = stands[n]!;
    put(id, s.x + 0.4, s.y, s.z);
    go(0.1);
    return { n, s };
  };
  /** What someone is doing, if anything. */
  const doing = (id = 1) => {
    const { using } = m.view();
    for (let i = 0; i < using.length; i += S.USE) {
      if (using[i] === id) return { n: using[i + 1], what: using[i + 2], fish: using[i + 4] };
    }
    return null;
  };
  const press = (id = 1) => go(TICK, { b: K.holding(m.find(id)!.weapon.gun) | K.DROP }, id);
  const until = (what: number, id = 1, most = 30) => {
    for (let t = 0; t < most; t += TICK) {
      if (doing(id)?.what === what) return true;
      go(TICK);
    }
    return false;
  };
  return { m, go, put, at, doing, press, until, stands, looks, me: m.find(1)!, body: m.find(1)!.body as Jumper };
}

test('the island still has room for nearly everything there is to do on it', () => {
  // If this fails, the land has moved: run scripts/splashdown-island/park.ts again.
  const all = S.standsOf(island());
  assert.ok(
    all.filter(s => s).length >= all.length * 0.9,
    `${all.filter(s => !s).length} of ${all.length} have been built over`,
  );
  for (const kind of ['rod', 'viewer', 'fire', 'spring', 'stall', 'kite'] as const)
    assert.ok(all.filter(s => s?.kind === kind).length >= 5, kind);
});
test('the float can be seen from behind whoever fishes, at every rod there is', () => {
  const w = island();
  const rods = S.standsOf(w).filter(s => s?.kind === 'rod');
  const blind = rods.filter(s => !watching(w, s!, { up: 0.35, back: 4.6 }));
  assert.deepEqual(
    blind.map(s => [s!.x, s!.y, s!.z]),
    [],
  );
});
test('nothing is set out where something else has been put for the match', () => {
  const { host, stands } = alone(4);
  const all = stands.flatMap(s => s ?? []);
  const toy = { x: all[40].x + 1, z: all[40].z, room: 1 };
  for (let i = 0; i < 12; i++) {
    for (const n of parklife(host as unknown as Host, [toy]).view().park!)
      assert.ok(Math.hypot(stands[n]!.x - toy.x, stands[n]!.z - toy.z) > 2, `${stands[n]!.kind} ${n}`);
  }
});
test('something different bites in each water, and every catch can be had somewhere', () => {
  const waters: Water[] = ['sea', 'deep', 'marsh', 'lake', 'river', 'pond', 'hot'];
  const had = new Set<number>();
  for (const w of waters) {
    const rnd = seeded(5);
    const got = new Set(Array.from({ length: 4000 }, () => bite(w, rnd)));
    assert.ok(got.size >= 6, w);
    for (const i of got) {
      assert.ok(CATCHES[i].n[w], `${CATCHES[i].id} in ${w}`);
      had.add(i);
    }
  }
  assert.equal(had.size, CATCHES.length);
});
test('a float thrown in dips, and pressed in time it brings up a catch, which leaves something at their feet', () => {
  const it = setup();
  const { n } = it.at('rod');
  it.press();
  assert.deepEqual([it.doing()?.n, it.doing()?.what], [n, S.WAIT]);
  assert.ok(it.until(S.BITE));
  it.go(0.2);
  it.press();
  assert.equal(it.doing()?.what, S.REEL);
  assert.ok(CATCHES[it.doing()!.fish]);
  it.go(S.REELING * TICK + 0.1);
  assert.equal(it.doing()?.what, S.HOLD);
  const before = it.m.viewFor(1).got?.n ?? 0;
  const lying = it.m.finds.dropped.length;
  it.go(S.HOLDING * TICK);
  assert.ok(
    (it.m.viewFor(1).got?.n ?? 0) > before || it.m.finds.dropped.length > lying || it.m.viewFor(1).charts,
    'a find, or a map',
  );
  assert.equal(it.doing()?.what, S.WAIT, 'and the line is out again');
});
test('left too long it gets away, and pressed too early there is nothing on it', () => {
  const it = setup();
  it.at('rod');
  it.press();
  const lay = it.m.finds.dropped.length;
  assert.ok(it.until(S.BITE));
  it.go(S.DIP * TICK + 0.1);
  assert.equal(it.doing()?.what, S.WAIT);
  it.press();
  assert.equal(it.doing(), null);
  assert.equal(it.m.finds.dropped.length, lay);
});
test('nobody fishes where a wave has drawn the sea off, until it is back', () => {
  const { part, bot, host, stands } = alone(4);
  const n = part.view().park!.find(n => stands[n]!.float?.water === 'sea')!;
  const s = stands[n]!;
  const w = host.world as World;
  Object.assign(bot.body, { x: s.x, y: s.y, z: s.z });
  const wait = () => {
    for (let i = 0; i < 20; i++) {
      host.ticks++;
      part.tick!();
    }
    return part.view().using!.length > 0;
  };
  assert.ok(part.press!(bot));
  assert.ok(wait());
  try {
    w.surge = () => null;
    assert.ok(!wait());
    assert.ok(!part.press!(bot));
  } finally {
    w.surge = undefined;
  }
  assert.ok(part.press!(bot));
  assert.ok(wait());
});
test('walking off, firing or being splatted ends whatever they were at, and only one fishes at a rod', () => {
  const it = setup(2);
  it.at('rod');
  it.press();
  assert.ok(it.doing());
  const s = it.stands[it.doing()!.n]!;
  it.put(2, s.x + 0.5, s.y, s.z + 0.5);
  it.go(0.05);
  it.press(2);
  assert.equal(it.doing(2), null);
  it.go(0.1, { b: K.holding(it.me.weapon.gun) | K.FIRE });
  assert.equal(it.doing(), null);
  it.press();
  assert.ok(it.doing());
  it.go(1.2, { fwd: 1, yaw: s.yaw + Math.PI });
  assert.equal(it.doing(), null);
});
test('whoever is in the middle of a viewfinder shows to its side alone, for a while', () => {
  const it = setup(3, { party: R.SIDES });
  const [a, ...rest] = [1, 2, 3].map(id => it.m.find(id)!);
  const foe = rest.find(p => p.team !== a.team) ?? rest[0];
  const w = it.m.world;
  a.team = 0;
  foe.team = 1;
  const mate = rest.find(p => p !== foe)!;
  mate.team = 0;
  // From any of them that looks down on somewhere to stand in the open.
  const { s } = it.at('viewer');
  let found = false;
  for (let d = 30; d < 160 && !found; d += 3) {
    for (let i = -8; i <= 8 && !found; i++) {
      const yaw = s.yaw + i * 0.14;
      const x = s.x - Math.sin(yaw) * d;
      const z = s.z - Math.cos(yaw) * d;
      const y = [...Array(80)]
        .map((_, k) => s.y + 8 - k * 0.5)
        .find(y => P.fits(w, x, y, z) && !P.fits(w, x, y - 0.6, z));
      if (y === undefined) continue;
      it.put(foe.id, x, y, z);
      it.looks.set(1, [yaw, Math.atan2(y + 1.1 - s.y - G.EYE, d)]);
      it.press();
      it.go(1);
      found = !!it.m.viewFor(1).spotted?.includes(foe.id);
      if (it.doing()) it.press();
    }
  }
  assert.ok(found);
  assert.deepEqual(it.m.viewFor(mate.id).spotted, [foe.id]);
  assert.equal(it.m.viewFor(foe.id).spotted, undefined);
  it.go(S.MARKED + 1);
  assert.equal(it.m.viewFor(1).spotted, undefined);
});
test('a fire is lit, a marshmallow toasted, and their aim is steadier for a while', () => {
  const it = setup();
  const { n } = it.at('fire');
  it.press();
  assert.equal(it.doing()?.what, S.LIGHT);
  assert.deepEqual(it.m.view().lit, []);
  assert.ok(it.until(S.TOAST));
  assert.equal(it.m.view().lit[0], n);
  const loose = () => P.looseOf({ ...it.body, vx: 6 }, G.RIFLE, false);
  const was = loose();
  it.go(S.TOASTING * TICK + 0.2);
  assert.equal(it.doing(), null);
  assert.ok(it.m.viewFor(1).steady);
  assert.ok(loose() < was * 0.7);
  it.go(S.STEADY + 1);
  assert.equal(it.m.viewFor(1).steady, undefined);
  assert.equal(loose(), was);
});
test('after a soak the next paint to hit them slides off, and only that', () => {
  const it = setup(2);
  it.at('spring');
  it.press();
  assert.equal(it.doing()?.what, S.SOAK);
  it.go(S.SOAKING * TICK + 0.2);
  assert.deepEqual(it.m.view().clean, [1]);
  const hit = () =>
    (it.m as unknown as { strike(...a: unknown[]): void }).strike(
      { b: 1, by: 2, team: -1, from: { x: 0, y: 0, z: 0 } },
      it.me,
      [0, 0, 0],
      [0, 1, 0],
    );
  // Whatever they came by on the way there is no part of this.
  it.m.finds.smocks.clear();
  it.me.shield = 0;
  hit();
  assert.ok(it.me.alive);
  assert.deepEqual(it.m.view().clean, []);
  it.me.shield = 0;
  hit();
  assert.equal(it.m.view().soaks[0], 1, 'and the one after that wets them');
});
test('lemonade makes them quicker for a while, and a jug runs out', () => {
  const it = setup();
  const { n, s } = it.at('stall');
  const pace = () => {
    it.go(0.1);
    return it.body.pace!;
  };
  const was = pace();
  it.press();
  it.go(S.DRINKING * TICK + 0.2);
  assert.ok(pace() > was * 1.08);
  assert.deepEqual(it.m.view().jugs, [n, S.CUPS - 1]);
  it.go(S.ZIP + 0.5);
  assert.ok(Math.abs(pace() - was) < 1e-9);
  for (let i = 0; i < S.CUPS + 2; i++) {
    it.put(1, s.x, s.y, s.z);
    it.go(0.05);
    it.press();
    it.go(S.DRINKING * TICK + S.ZIP + 0.5);
  }
  assert.deepEqual(it.m.view().jugs, [n, 0]);
  it.press();
  assert.equal(it.doing(), null);
});
test('a kite shows whoever is about out in the open near by', () => {
  const it = setup(2);
  const { s } = it.at('kite');
  it.put(2, s.x + 3, s.y, s.z + 3);
  it.press();
  assert.equal(it.doing()?.what, S.FLY);
  it.go(S.KITE.rise + 1);
  assert.deepEqual(it.m.viewFor(1).spotted, [2]);
});
/**
 * The part by itself with one robot and one of the other side, as robots in a whole match go by how fast the machine
 * finds them a way.
 */
function alone(seed: number) {
  const w = island();
  const rnd = seeded(seed);
  const body = (x: number, y: number, z: number) => ({ ...P.newBody(x, y, z), ground: true });
  const made = (id: number, x: number, z: number) =>
    ({
      id,
      team: -1,
      alive: true,
      yaw: 0,
      pitch: 0,
      near: new Map<number, number>(),
      weapon: P.newWeapon(G.PISTOL),
      body: body(x, 100, z),
    }) as unknown as Player;
  const bot = made(-1, 0, 0);
  const foe = made(1, 300, 260);
  const players = [bot, foe];
  const host = {
    world: w,
    players,
    teams: false,
    ticks: 1000,
    played: 0,
    left: 400,
    sight: 1,
    hid: () => false,
    rnd,
    lying: [],
    find: (id: number) => players.find(p => p.id === id),
    inside: () => true,
    lay: () => 1,
    wants: () => true,
    did() {},
    disarm: () => null,
    drown() {},
  };
  return { host, bot, foe, part: parklife(host as unknown as Host), stands: S.standsOf(w) };
}
test('a robot with time on its hands goes to something near, does it for a while and moves on', () => {
  for (const kind of ['rod', 'viewer', 'fire', 'spring', 'stall', 'kite'] as const) {
    const it = alone(4);
    const n = it.part.view().park!.find(n => it.stands[n]!.kind === kind)!;
    const s = it.stands[n]!;
    const using = () => it.part.view().using!;
    Object.assign(it.bot.body, { x: s.x + 1, y: s.y, z: s.z });
    let to: { x: number; z: number } | null = null;
    let began = 0;
    let ended = 0;
    for (let t = 0; t < 200 / TICK && !ended; t++) {
      it.host.ticks++;
      to ??= it.part.quest!(it.bot);
      it.part.steps!(it.bot);
      it.part.tick!();
      if (using().length && !began) began = it.host.ticks;
      if (began && !using().length) ended = it.host.ticks;
    }
    assert.ok(to && Math.hypot(to.x - s.x, to.z - s.z) < 65, kind);
    assert.ok(began, `${kind} was begun`);
    assert.ok(ended, `${kind} was left again`);
  }
});
test('a robot leaves off as soon as someone comes near enough to see, or paint goes by it', () => {
  for (const scare of [
    (it: ReturnType<typeof alone>) => {
      Object.assign(it.foe.body, { ...it.bot.body, x: it.bot.body.x + 1.5 });
    },
    (it: ReturnType<typeof alone>) => {
      it.bot.near.set(1, it.host.ticks);
    },
  ]) {
    const it = alone(4);
    const s = it.stands[it.part.view().park!.find(n => it.stands[n]!.kind === 'rod')!]!;
    Object.assign(it.bot.body, { x: s.x + 0.5, y: s.y, z: s.z });
    for (let t = 0; t < 150 / TICK && !it.part.view().using!.length; t++) {
      it.host.ticks++;
      it.part.quest!(it.bot);
      it.part.steps!(it.bot);
      it.part.tick!();
    }
    assert.ok(it.part.view().using!.length);
    scare(it);
    for (let t = 0; t < 14; t++) {
      it.host.ticks++;
      it.part.steps!(it.bot);
      it.part.tick!();
    }
    assert.deepEqual(it.part.view().using, []);
  }
});
