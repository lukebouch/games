import assert from 'node:assert/strict';
import { finish } from '../../../kit/steps.ts';
import { test } from 'node:test';
import { TICK } from '../../../shared/protocol.ts';
import { type Control, DROP, GADGET, IDLE, TOSS, holding, pack, tidy } from '../fight/messages.ts';
import { pocket } from '../arms/pocket.ts';
import { bagOf, draw } from '../fight/guns.ts';
import { COUNTDOWN, MACHINE, PISTOL, RIFLE, SNIPER } from '../fight/numbers.ts';
import { seeded } from '../../../kit/math.ts';
import { bare } from '../bare.ts';
import type { Jumper } from '../jumper.ts';
import { Splashdown } from '../match.ts';
import { lieAt, type World } from '../../../engine/world.ts';
import type { Host, Part } from '../parts.ts';
import { SOLO, defaults } from '../rules.ts';
import { DAYS } from '../skies/days.ts';
import { dread } from '../tempest/great.ts';
import { fieldOf, strewn } from '../toys/toy.ts';
import { KINDS as TOYS } from '../toys/table.ts';
import { NONE } from '../twists/days.ts';
import { CROSS, DANCE, DOWN, DUCK, GONE, HOVER, NAP, RISE, SAIL, SULK, WATCH } from './act.ts';
import { CARRY, FAVOURS, FETCH, POINT, POSE, SPLAT } from './favours.ts';
import { stand } from './ground.ts';
import { way } from './way.ts';
import { overgrown } from './homes.ts';
import { linesOf } from './lines.ts';
import { APART, DOLLY, FOLK, GUS, HETTY, MANY, NELL, NORMAN, OTTERS, OTTOLINE, PLUM, WICK } from './people.ts';
import { folk, type Residents } from './server.ts';
import { BEATEN, DONE, OVER, SWAPS, TODO, WARE } from './told.ts';

const NOON = 3;
const NIGHT = DAYS.findIndex(d => d.hour === 'night');
/** A match for whoever is in the room, with nothing in it left to chance but what `seed` says. */
const match = (seed: number, players: readonly object[] = [], settings: object = {}) =>
  new Splashdown(
    {
      settings: { ...defaults(), fill: 0, party: SOLO, twist: NONE, ...settings },
      players: () => players,
      music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
    } as never,
    seeded(seed),
    undefined,
    undefined,
    0,
  );
/** A match with only these people living in it, and `people` in play, well away from any of them. */
function setup(
  who: readonly number[],
  {
    people = 1,
    sky = NOON,
    seed = 3,
    keep,
    host: change,
  }: { people?: number; sky?: number; seed?: number; keep?: 'toys'; host?: (h: Host) => Host } = {},
) {
  const all = Array.from({ length: people }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, color: i, connected: true }));
  const m = bare(match(seed, all, { sky }), keep);
  const h = (m as unknown as { host(): Host }).host();
  const part = finish(folk(change ? change(h) : h, [sky, 0], [{ x: seed, z: 0, r: 0 }], who));
  const seq = new Map<number, number>();
  (m.parts as unknown[]).push(part);
  const go = (seconds: number, k: Partial<Control> = {}, id = 1) => {
    for (let i = 0; i < Math.max(1, Math.round(seconds / TICK)); i++) {
      for (const p of all) {
        const n = (seq.get(p.id) ?? 0) + 1;
        seq.set(p.id, n);
        m.input(p.id, {
          a: 'run',
          k: [pack(n, tidy({ ...IDLE, b: holding(m.find(p.id)!.weapon.gun), ...(p.id === id ? k : {}) }))],
        });
      }
      m.tick();
    }
  };
  const put = (id: number, x: number, y: number, z: number) => {
    const b = m.find(id)!.body as Jumper;
    delete b.aboard;
    delete b.air;
    delete b.swim;
    Object.assign(b, { x, y, z, vx: 0, vy: 0, vz: 0, ground: true });
  };
  go(COUNTDOWN + 0.2);
  for (const p of all) put(p.id, 60 + p.id * 2, 7.6, -148);
  const f = part.folk[0];
  const w = m.world;
  /** Beside one of them, a step off. */
  const meet = (id = 1, q = f, far = 1.6) => {
    const c = [0, 1, 2, 3, 4, 5, 6, 7]
      .map(i => ({ x: q.at.x + Math.sin(i * 0.785) * far, z: q.at.z + Math.cos(i * 0.785) * far }))
      .map(p => ({ ...p, y: stand(w, p.x, p.z, q.at.y) }))
      .find(p => p.y !== null)!;
    put(id, c.x, c.y!, c.z);
  };
  const press = (id = 1, k: Partial<Control> = {}) => {
    go(TICK, { ...k, b: holding(m.find(id)!.weapon.gun) | DROP }, id);
    go(TICK, k, id);
  };
  const errand = (id = 1) => m.viewFor(id).errand;
  /** Has them ask for that, whatever they were dealt. */
  const ask = (n: number, at: { x: number; y: number; z: number }, on = -1, q = f) => {
    q.offer = { favour: n, kind: 'smock', at, on, has: 0 };
  };
  return { m, h, part, f, w, go, put, meet, press, errand, ask, me: m.find(1)!, body: m.find(1)!.body as Jumper };
}
/** Whether they are on a floor with room for them, give or take what rounding does. */
const firm = (w: Parameters<typeof stand>[0], { x, y, z }: { x: number; y: number; z: number }) =>
  [
    [0, 0],
    [0.2, 0.2],
    [-0.2, 0.2],
    [0.2, -0.2],
    [-0.2, -0.2],
  ].some(([i, k]) => stand(w, x + i, z + k, y) !== null);
const favour = (sort: number, who?: number) =>
  FAVOURS.findIndex(v => v.sort === sort && (who === undefined || v.who === who));
const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

test('a few different people live on the island each match, well apart, on ground they can stand on', () => {
  const met = new Set<number>();
  for (let seed = 1; seed <= 8; seed++) {
    const m = match(seed);
    const { folk: all } = m.parts.find(p => 'folk' in p) as Residents;
    assert.ok(all.length >= MANY[0] && all.length <= MANY[1], `${all.length} of them`);
    for (const f of all) {
      met.add(f.who);
      for (const p of [f.home.work, f.home.crate, f.home.bed, f.home.quay])
        assert.ok(
          Math.abs((stand(m.world, p.x, p.z, p.y) ?? 99) - p.y) < 0.01,
          `${f.person.name} at ${p.x}, ${p.y}, ${p.z}`,
        );
      for (const p of [f.home.work, f.home.crate, f.home.bed])
        assert.ok(!overgrown(m.world, p, 0.4), `${f.person.name} is lost in the corn at ${p.x}, ${p.z}`);
      for (const o of all) {
        if (o !== f) assert.ok(near(o.home.work, f.home.work) > APART - 25, `${f.person.name} and ${o.person.name}`);
      }
    }
  }
  assert.ok(met.size >= 9, `only ${met.size} of them in eight matches`);
});

for (const [who, seed] of [
  [[PLUM, WICK, DOLLY], 3],
  [[NELL, GUS, NORMAN], 4],
  [[OTTERS, HETTY, OTTOLINE], 5],
] as const) {
  test(`${who.map(p => FOLK[p].name).join(', ')} are never in a wall or in the sea, whatever goes on round them`, () => {
    const { part, w, go, me } = setup(who, { seed });
    const rnd = seeded(seed);
    for (let s = 0; s < 120; s++) {
      if (s % 6 === 3) {
        const f = part.folk[Math.floor(rnd() * 3)];
        const a = rnd() * 6.28;
        part.painted!(me.id, [f.at.x + Math.sin(a) * 2, f.at.y, f.at.z + Math.cos(a) * 2], [0, 1, 0]);
      }
      for (let i = 0; i < 6; i++) {
        go(TICK * 10);
        for (const f of part.folk)
          assert.ok(
            firm(w, f.at),
            `${f.person.name}, doing ${f.act[0]}, at ${f.at.x.toFixed(2)}, ${f.at.y.toFixed(2)}, ${f.at.z.toFixed(2)}`,
          );
      }
    }
    for (const f of part.folk) assert.ok(f.act[1] > 600, `${f.person.name} has not stirred`);
  });
}

test('they are gone before the ring gets there, whichever way they leave', () => {
  let closes = Infinity;
  const { part, go, m } = setup([WICK, NELL, NORMAN, GUS], {
    seed: 6,
    host: h =>
      Object.create(h, { inside: { value: (_x: number, _z: number, s: number) => h.played + s < closes } }) as Host,
  });
  go(5);
  closes = 5 + 48 + 5;
  const ways = new Set<number>();
  for (let s = 0; s < 47; s++) {
    go(1);
    for (const f of part.folk) ways.add(f.act[0]);
  }
  assert.ok(ways.has(RISE) && ways.has(DOWN) && ways.has(SAIL));
  for (const f of part.folk)
    assert.ok(f.act[0] === GONE || f.at.up > 20 || f.act[0] === SAIL, `${f.person.name} is still doing ${f.act[0]}`);
  go(30);
  for (const f of part.folk) assert.equal(f.act[0], GONE);
  assert.equal(
    m
      .view()
      .folk!.wares.filter((_, i) => i % WARE === 0)
      .every(n => n < SWAPS),
    true,
  );
});

test('those on low ground are well above the great wave while it lasts, and home again after', () => {
  const { part, go, h } = setup([DOLLY, HETTY, NELL], { seed: 2 });
  h.surge(() => -0.6);
  const low = part.folk.filter(f => f.home.work.y < 9);
  assert.ok(low.length);
  go(45);
  for (const f of low) assert.ok(f.at.y >= 8.9, `${f.person.name} is at ${f.at.y}`);
  h.surge(undefined);
  go(60);
  for (const f of low)
    assert.ok(
      f.at.up === 0 && near(f.at, f.home.work) < 40 && f.act[0] !== HOVER,
      `${f.person.name} is doing ${f.act[0]}`,
    );
});

test('they begin on finding ways up from the great wave before they run, and run just as they would have without', () => {
  const run = (forget: boolean) => {
    const { part, go, h } = setup([DOLLY, HETTY, NELL], { seed: 2 });
    let ahead = 0;
    h.surge(() => -0.6);
    for (let i = 0; i < 12 / TICK; i++) {
      go(TICK);
      for (const f of part.folk) {
        if (f.ways) ahead++;
        if (forget) f.ways = undefined;
      }
    }
    assert.ok(ahead > 0);
    return part.folk.map(f => f.act);
  };
  assert.deepEqual(run(false), run(true));
});

test('from a twister they get under a roof or down a hatch, and are up and about again once it has gone over', () => {
  for (const who of [PLUM, GUS, DOLLY, NELL]) {
    const { part, f, go, h } = setup([who, HETTY]);
    const w = h.world;
    const hid = (q = f) => (q.act[0] === DOWN && q.at.rest > 2.6) || q.act[0] === DUCK;
    const does = () => `${f.person.name} does ${f.act[0]} for ${f.at.rest} s`;
    go(2);
    dread(w, { x: f.at.x + 40, z: f.at.z, r: 75 });
    go(5);
    assert.ok(hid(), does());
    if (part.folk[1] && near(part.folk[1].at, f.at) > 120) assert.ok(!hid(part.folk[1]), 'nobody else minds');
    go(12);
    assert.ok(hid(), does());
    dread(w, null);
    go(8);
    assert.ok(![DOWN, DUCK, GONE].includes(f.act[0]) && f.at.up === 0, does());
    // The ring doesn't bring anybody up into it: they are out of its way already.
    dread(w, { x: f.at.x + 40, z: f.at.z, r: 75 });
    go(5);
    if (f.act[0] !== DOWN) continue;
    Object.assign(h, { inside: () => false });
    go(1);
    assert.equal(f.act[0], GONE);
  }
});
test('from an avalanche they get off to one side of it if there is time, or else down there too, and come up on top of it', () => {
  let ran = 0;
  let dug = 0;
  for (const who of [PLUM, GUS, DOLLY, NELL]) {
    for (const wide of [4, 400]) {
      const { f, go, h } = setup([who]);
      const w = h.world;
      go(2);
      // All of what is to the west of here is under snow in seven seconds.
      const { x, y } = f.at;
      let left = 7;
      const until = (a: number) => (a < x + wide ? left : Infinity);
      for (let i = 0; i < 14; i++) {
        dread(w, { x, z: f.at.z, r: 52, until });
        left -= 0.5;
        go(0.5);
      }
      if (f.act[0] === WATCH) {
        ran++;
        assert.ok(f.at.x >= x + wide - 0.1);
      } else {
        dug++;
        assert.ok(f.act[0] === DOWN && f.at.rest > 2.6, `${f.person.name} does ${f.act[0]}`);
      }
      h.nature({ high: w.terrain.h.map(g => g + 1) });
      go(2);
      dread(w, null);
      go(8);
      const now = f.act.at(0);
      assert.ok(now !== DOWN && now !== GONE);
      if (wide === 400 && Math.abs(y - lieAt({ ...w, high: undefined }, x, f.at.z)) < 0.1)
        assert.ok(f.at.y > y + 0.4, `${f.person.name} is up at ${f.at.y}, from ${y}`);
    }
  }
  assert.ok(ran > 0 && dug > 3, `${ran} ran and ${dug} went down`);
});

test('paint near them has them down with their hands over their heads, and more of it has them run', () => {
  const { part, f, go, me } = setup([PLUM]);
  go(3);
  const at = { ...f.at };
  part.painted!(me.id, [f.at.x + 1.5, f.at.y, f.at.z], [0, 1, 0]);
  go(0.6);
  assert.equal(f.act[0], DUCK);
  assert.ok(near(f.at, at) < 0.6);
  part.painted!(me.id, [f.at.x + 1.5, f.at.y, f.at.z], [0, 1, 0]);
  go(3);
  assert.ok(near(f.at, at) > 2.5);
});

test('a ball stops at them and leaves its paint, they stay in, and will not talk to whoever it was for a while', () => {
  const { part, f, m, go, meet, press, errand, ask, me } = setup([DOLLY], { people: 2 });
  ask(favour(FETCH, DOLLY), { x: 0, y: 0, z: 0 });
  go(2);
  meet();
  meet(2, f, 2.2);
  go(0.2);
  const way = [f.at.x, f.at.y + 1, f.at.z + 0.9, 0, 0, -1] as const;
  const over = part.blocks!(f.at.x, f.at.y + 2.7, f.at.z + 2, 0, 0, -4);
  const along = part.blocks!(...way);
  assert.equal(over, null, 'or goes over their head');
  assert.ok(along !== null && along < 1);
  part.hit!(me, [f.at.x, f.at.y + 1, f.at.z + 0.3]);
  go(0.3);
  assert.equal(m.view().folk!.coats[0].length, 1);
  assert.equal(f.act[0], CROSS);
  go(4);
  press();
  assert.equal(errand(), undefined);
  go(0.4);
  assert.equal(f.act[0], SULK);
  // Nobody else gets the blame, and it is soon forgotten.
  press(2);
  assert.deepEqual(errand(2), [0, TODO]);
  go(22);
  press();
  assert.deepEqual(errand(), [0, TODO]);
  go(20);
  assert.equal(m.view().folk!.coats[0].length, 0);
});

for (const on of ['drive', 'mount'] as const)
  test(`they get out of the way of a ${on === 'drive' ? 'cart' : 'horse'}`, () => {
    let now = 700;
    const p = {
      id: 1,
      alive: true,
      body: { x: 0, y: 0, z: 0, [on]: { vx: 0, vz: 0 } } as {
        x: number;
        y: number;
        z: number;
        drive?: object;
        mount?: object;
      },
    };
    const { f, part } = setup([HETTY], {
      host: h =>
        Object.create(h, { ticks: { get: () => now }, players: { get: () => [p] }, find: { value: () => p } }) as Host,
    });
    for (let i = 0; i < 5; i++) {
      p.body.x = 999;
      for (const till = now + 360; now < till; now++) part.tick!();
      const a = i * 1.3;
      const vx = -Math.sin(a) * 11;
      const vz = -Math.cos(a) * 11;
      const at = { ...f.at };
      // Straight at where they are, from 14 m off.
      p.body.y = at.y;
      p.body[on] = { vx, vz };
      let least = 99;
      for (let t = -1.3; t < 0.6; t += TICK) {
        p.body.x = at.x + vx * t;
        p.body.z = at.z + vz * t;
        now++;
        part.tick!();
        least = Math.min(least, near(f.at, p.body));
      }
      assert.ok(least > 1.6, `${least.toFixed(1)} m`);
    }
  });

test('the use button near somebody gets what they would like done, and what they ask for is thanked for with what they had out', () => {
  const { f, m, go, put, meet, press, errand, ask } = setup([NELL]);
  const n = favour(FETCH, NELL);
  const told: unknown[] = [];
  (m.parts as Part[]).push({
    did: (p, what, which) => {
      if (what === 'favour') told.push([p.id, which]);
    },
    view: () => ({}),
  });
  ask(n, { x: f.at.x + 200, y: 0, z: f.at.z });
  go(1);
  press();
  assert.equal(errand(), undefined, 'from far off');
  meet();
  press();
  assert.deepEqual(errand(), [0, TODO]);
  assert.equal(f.line[0] >> 6, 1);
  // The thing itself is somewhere about, for whoever walks into it.
  put(1, 62, 7.6, -148);
  f.offer!.at = { x: 62, y: 7.6, z: -148 };
  go(0.2);
  assert.deepEqual(errand(), [0, DONE]);
  assert.equal(m.view().folk!.wares[6], 1);
  const had = m.view().dropped.length;
  meet();
  go(0.3);
  assert.deepEqual(errand(), [0, OVER]);
  assert.deepEqual(told, [[1, NELL]]);
  go(1.2);
  assert.ok(m.view().smocks.includes(1) || m.view().dropped.length > had);
  assert.equal(m.view().folk!.wares[0], -2);
  go(3);
  assert.equal(errand(), undefined);
  // In a while there is something else.
  go(62);
  assert.notEqual(m.view().folk!.wares[0], -2);
});

test('only one of them at a time, and whoever was slower hears of it', () => {
  const { part, go, put, meet, press, errand, ask } = setup([NELL, GUS], { people: 2 });
  const [a, b] = part.folk;
  ask(favour(FETCH, NELL), { x: 62, y: 7.6, z: -140 }, -1, a);
  ask(favour(FETCH, GUS), { x: 70, y: 7.6, z: -140 }, -1, b);
  go(1);
  meet(1, a);
  press();
  meet(2, a, 2);
  press(2);
  assert.deepEqual(
    [errand(1), errand(2)],
    [
      [0, TODO],
      [0, TODO],
    ],
  );
  meet(1, b);
  press();
  assert.deepEqual(errand(1), [1, TODO]);
  meet(1, a);
  press();
  a.offer!.at = { x: 64, y: 7.6, z: -148 };
  put(2, 64, 7.6, -148);
  go(0.1);
  assert.deepEqual(errand(2), [0, DONE]);
  meet(2, a, 2);
  go(0.2);
  assert.deepEqual(
    [errand(1), errand(2)],
    [
      [0, BEATEN],
      [0, OVER],
    ],
  );
});

test('whoever goes out leaves what they were bringing back where they were', () => {
  const { f, m, go, put, meet, press, errand, ask, me } = setup([HETTY], { people: 2 });
  ask(favour(FETCH, HETTY), { x: 62, y: 7.6, z: -140 });
  go(1);
  meet();
  press();
  f.offer!.at = { x: 62, y: 7.6, z: -148 };
  put(1, 62, 7.6, -148);
  go(0.1);
  assert.deepEqual(errand(), [0, DONE]);
  put(1, 66, 7.6, -148);
  me.alive = false;
  m['eliminate'](me, 'splat');
  go(0.1);
  assert.equal(errand(), undefined);
  assert.equal(f.offer!.has, 0);
});

test('splatting the right one of the odd things does it, and nothing else does', () => {
  const { m, go, meet, press, errand, ask, me } = setup([OTTERS], { keep: 'toys' });
  const toy = fieldOf((m as unknown as { land: World }).land)!.toys[4];
  ask(favour(SPLAT, OTTERS), toy, toy.i);
  go(1);
  meet();
  press();
  assert.deepEqual(errand(), [0, TODO]);
  const did = (i: number) => {
    for (const p of m.parts) p.did?.(me, 'toy', i);
  };
  did(toy.i + 1);
  assert.deepEqual(errand(), [0, TODO]);
  did(toy.i);
  go(0.2);
  assert.ok((errand()?.[1] ?? 0) >= DONE);
});

test('somebody with something to take gives it over, and whoever it is for says thank you', () => {
  const { part, go, meet, press, errand, ask, m } = setup([DOLLY, WICK]);
  const [a, b] = part.folk;
  ask(
    FAVOURS.findIndex(v => v.sort === CARRY && v.who === DOLLY),
    b.home.work,
    1,
    a,
  );
  go(1);
  meet(1, a);
  press();
  assert.deepEqual(errand(), [0, DONE]);
  assert.equal(m.view().folk!.wares[6], 1);
  go(1);
  assert.deepEqual(errand(), [0, DONE], 'the one who gave it does not want it back');
  meet(1, b);
  go(0.2);
  assert.deepEqual(errand(), [0, OVER]);
});

test('somebody lost only needs looking the right way for', () => {
  const { f, go, meet, press, errand, ask } = setup([NORMAN]);
  ask(favour(POINT, NORMAN), { x: f.at.x + 150, y: 0, z: f.at.z }, 0);
  go(1);
  meet();
  press();
  press(1, { yaw: Math.PI / 2 });
  assert.deepEqual(errand(), [0, TODO]);
  press(1, { yaw: -Math.PI / 2 });
  go(0.1);
  assert.deepEqual(errand(), [0, OVER]);
});

test('the painter wants them to keep still, in front', () => {
  const { f, w, go, put, meet, press, errand, ask } = setup([OTTOLINE]);
  const { work } = f.home;
  const front = (d: number) => {
    const x = work.x - Math.sin(work.yaw) * d;
    const z = work.z - Math.cos(work.yaw) * d;
    put(1, x, stand(w, x, z, work.y) ?? work.y, z);
  };
  ask(favour(POSE), work);
  go(1);
  meet();
  press();
  assert.deepEqual(errand(), [0, TODO]);
  front(-3);
  go(6);
  assert.deepEqual(errand(), [0, TODO], 'behind it');
  front(2.6);
  go(6);
  assert.ok((errand()?.[1] ?? OVER) >= DONE);
});

test('a swap is one gun for what is on the crate, which is that gun from then on, and nobody is left with none', () => {
  const { f, m, go, meet, press, me } = setup([GUS]);
  f.offer = { favour: SWAPS, kind: 'boots', at: f.home.work, on: -1, has: 0 };
  go(1);
  meet();
  press();
  assert.equal(bagOf(me.weapon).length, 1);
  assert.equal(f.offer.kind, 'boots');
  draw(
    me.weapon,
    [...bagOf(me.weapon), { gun: SNIPER, ammo: 1, spare: 4, cool: 0, hopper: 1, refill: 60 } as never],
    SNIPER,
  );
  press();
  go(0.2);
  assert.deepEqual(
    bagOf(me.weapon).map(h => h.gun),
    [PISTOL],
  );
  assert.equal(m.view().folk!.wares[0], SWAPS);
  assert.equal((me.body as Jumper).boots, true);
  assert.equal((f.offer as { kind: string }).kind, 'sniper');
});

test('E is only for the hook, whoever is there', () => {
  const { go, meet, body, me, errand } = setup([PLUM]);
  body.hook = true;
  go(1);
  meet();
  go(0.1);
  go(TICK, { b: holding(me.weapon.gun) | GADGET, pitch: 0.5 });
  assert.ok(body.line);
  assert.equal(errand(), undefined);
});

test('a press goes to whoever is there or whatever else is, whichever is nearest or looked at, and they are told which', () => {
  const beside: { x: number; y: number; z: number }[] = [];
  const { f, m, go, put, press, errand, ask, w } = setup([PLUM], {
    host: h => Object.create(h, { reached: { value: () => beside } }) as Host,
  });
  const at = (yaw: number, far: number) => ({ x: me.x - Math.sin(yaw) * far, y: me.y, z: me.z - Math.cos(yaw) * far });
  const n = favour(FETCH, PLUM);
  const me = m.find(1)!.body;
  go(1);
  ask(n, { x: 62, y: 7.6, z: -140 });
  // Two metres off, looking at them, with something else right behind, then nearer in front, and then behind them.
  const spot = [0, 1, 2, 3, 4, 5, 6, 7]
    .map(i => ({ i, x: f.at.x + Math.sin(i * 0.785) * 2, z: f.at.z + Math.cos(i * 0.785) * 2 }))
    .find(p => stand(w, p.x, p.z, f.at.y) !== null)!;
  const yaw = spot.i * 0.785;
  put(1, spot.x, stand(w, spot.x, spot.z, f.at.y)!, spot.z);
  const talks = (look: number) => {
    go(0.1, { yaw: look });
    return m.viewFor(1).talk;
  };
  assert.equal(talks(yaw), 0);
  beside[0] = at(yaw + Math.PI, 0.8);
  assert.equal(talks(yaw), 0, 'what is behind them is not meant');
  assert.equal(talks(yaw + Math.PI), undefined, 'until they turn to it');
  press(1, { yaw: yaw + Math.PI });
  assert.equal(errand(), undefined);
  beside[0] = at(yaw, 0.7);
  assert.equal(talks(yaw), undefined, 'nor is somebody past what is in front');
  beside[0] = { ...me };
  assert.equal(talks(yaw), undefined, 'nor while they are at something');
  beside.length = 0;
  assert.equal(talks(yaw), 0);
  press(1, { yaw });
  assert.deepEqual(errand(), [0, TODO]);
});

test('a gun that lies by somebody is there to be taken, and they are still there to be talked to', () => {
  const { f, h, m, go, meet, press, errand, ask, me } = setup([GUS]);
  const b = me.body;
  go(1);
  ask(favour(FETCH, GUS), { x: 62, y: 7.6, z: -140 });
  meet(1, f, 2);
  // Hands full, so that it would only be taken for another.
  draw(
    me.weapon,
    [PISTOL, RIFLE, MACHINE].map(gun => ({ gun, ammo: 1, spare: 4, cool: 0, hopper: 1, refill: 60 }) as never),
    RIFLE,
  );
  for (const k of ['duck', 'tent', 'smoke'] as const) pocket(me, k, 1);
  const yaw = Math.atan2(b.x - f.at.x, b.z - f.at.z);
  h.lay('sniper', [b.x + Math.sin(yaw) * 0.6, b.y, b.z + Math.cos(yaw) * 0.6]);
  const lying = () => m.view().dropped.length;
  const was = lying();
  assert.equal(h.reached(me).length, 2, 'the gun, and them');
  press(1, { yaw });
  assert.deepEqual(errand(), [0, TODO]);
  assert.equal(lying(), was);
  go(TICK, { yaw: yaw + Math.PI, b: holding(RIFLE) | TOSS });
  assert.ok(bagOf(me.weapon).some(q => q.gun === SNIPER));
});

test('they sleep at night, those who have brought a bed, and get up if they are woken', () => {
  const { f, go, meet, press } = setup([DOLLY], { sky: NIGHT });
  go(60);
  assert.equal(f.act[0], NAP);
  assert.ok(near(f.at, f.home.bed) < 0.2);
  meet(1, f, 1.9);
  press();
  go(0.3);
  assert.notEqual(f.act[0], NAP);
});

test('a good tune has them dancing', () => {
  const { f, m, go, me } = setup([PLUM], { keep: 'toys' });
  const t = fieldOf((m as unknown as { land: World }).land)!.toys.find(o =>
    ['bell', 'gong', 'piano'].includes(o.k.name),
  )!;
  go(1);
  const was = { x: t.x, z: t.z };
  t.x = f.at.x + 6;
  t.z = f.at.z;
  for (const p of m.parts) p.did?.(me, 'toy', t.i);
  go(0.3);
  t.x = was.x;
  t.z = was.z;
  assert.equal(f.act[0], DANCE);
});

test('somebody who plays has whoever is about come over and dance for as long as it goes on, and no longer', () => {
  const { f, w, m, go, put, me, body } = setup([PLUM]);
  go(1);
  // Some way off over the same floor.
  const at = Array.from({ length: 32 }, (_, i) => ({
    x: f.at.x + Math.sin(i * 0.785) * (24 - (i >> 3) * 3),
    z: f.at.z + Math.cos(i * 0.785) * (24 - (i >> 3) * 3),
  }))
    .map(p => ({ ...p, y: stand(w, p.x, p.z, f.at.y) }))
    .find(p => p.y !== null && way(w, f.at, { ...p, y: p.y }))!;
  put(1, at.x, at.y!, at.z);
  assert.ok(near(f.at, body) > 11);
  let danced = 0;
  for (let i = 0; i < 6; i++) {
    for (const p of m.parts) p.did?.(me, 'tune', 0);
    for (let k = 0; k < 9; k++) {
      go(1);
      assert.ok(firm(w, f.at));
      if (i > 3 && f.act[0] === DANCE && f.at.rest >= 0 && near(f.at, body) < 9) danced++;
    }
  }
  assert.ok(danced > 16, `${danced} of 18 seconds`);
  go(15);
  assert.notEqual(f.act[0], DANCE);
});

test('hardly anything is sent about them, and there are words for all of it', () => {
  const { m, go } = setup([PLUM, NELL, OTTERS, NORMAN, HETTY], { seed: 9 });
  let sent = JSON.stringify(m.view().folk).length;
  let was = m.view().folk!;
  assert.ok(sent < 2600, `${sent} to begin with`);
  sent = 0;
  for (let s = 0; s < 60; s++) {
    go(1);
    const v = m.view().folk!;
    v.acts.forEach((a, i) => {
      if (a !== was.acts[i]) sent += JSON.stringify(a).length;
    });
    was = v;
  }
  assert.ok(sent < 3500, `${sent} in a minute`);
  FOLK.forEach((k, p) => {
    for (let cue = 0; cue < 18; cue++) {
      if (cue !== 1 && cue !== 2) {
        for (const l of linesOf(p, cue)) assert.ok(l.length < 74, `${k.name}: ${l}`);
      }
    }
    for (const sort of [3, 4, 7, 9, 10, 11, 12, 13, 14])
      assert.ok(linesOf(p, sort).length || sort === 9, `${k.name} says nothing for ${sort}`);
    assert.ok(
      FAVOURS.some(v => v.who === p),
      k.name,
    );
  });
  for (const v of FAVOURS) {
    for (const name of v.toys ?? [])
      assert.ok(
        TOYS.some(t => t.name === name),
        name,
      );
  }
});

test('nobody walks through what they have pitched, and paint stops at it', () => {
  const {
    h: { world: w },
    part,
    f,
    go,
    put,
    body,
  } = setup([PLUM]);
  const hut = strewn(w).reduce((a, l) => (l.y1 - l.y0 > a.y1 - a.y0 ? l : a));
  let tried = 0;
  for (let i = 0; i < 8; i++) {
    const s = Math.sin(i * 0.785);
    const c = Math.cos(i * 0.785);
    const at = { x: hut.x + s * 3, z: hut.z + c * 3 };
    const y = stand(w, at.x, at.z, hut.y0);
    if (y === null || [0.5, 1, 1.5, 2].some(d => stand(w, hut.x + s * d, hut.z + c * d, y) === null)) continue;
    tried++;
    put(1, at.x, y, at.z);
    for (let n = 0; n < 40; n++) {
      go(TICK * 3, { fwd: 1, yaw: i * 0.785 });
      assert.ok(near(body, hut) > hut.r, 'they are never in it');
    }
    const met = part.blocks!(at.x, y + 1.2, at.z, -s * 3, 0, -c * 3);
    assert.ok(met !== null && met * 3 < 3 - hut.r + 0.1, `paint got ${met}`);
  }
  assert.ok(tried > 1);
  assert.ok(f.home.yard.every(p => near(p, hut) > hut.r));
});

test('they go round what stands about, their own things and the toys', () => {
  const {
    h: { world: w },
    part,
    go,
  } = setup([DOLLY, HETTY, GUS], { seed: 5 });
  let walked = 0;
  for (let i = 0; i < 90; i++) {
    go(1);
    for (const f of part.folk) {
      if (f.at.v < 0.1 || f.act[1] < 0) continue;
      const goal = { x: f.act[f.act.length - 3] / 10, z: f.act[f.act.length - 1] / 10 };
      walked++;
      for (const l of strewn(w))
        assert.ok(
          near(l, f.at) > l.r ||
            near(l, goal) < l.r + 0.3 ||
            near(l, { x: f.act[4] / 10, z: f.act[6] / 10 }) < l.r + 0.3,
          `${f.person.name} walked through something at ${l.x}, ${l.z}`,
        );
    }
  }
  assert.ok(walked > 10, `${walked}`);
});

test('what they ask for is dealt before play begins, when the ring has yet to be anywhere, and somebody always asks', () => {
  let asked = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const { part } = setup([PLUM, DOLLY, NORMAN, GUS, HETTY], { seed });
    const n = part.folk.filter(f => f.offer && f.offer.favour !== SWAPS).length;
    assert.ok(n > 0, `nobody wants anything done with seed ${seed}`);
    asked += n;
  }
  assert.ok(asked >= 12, `${asked} of 30 want something done`);
});
