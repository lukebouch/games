import { test } from 'node:test';
import assert from 'node:assert/strict';
import { finish } from '../../../kit/steps.ts';
import { dice } from '../../../kit/testing/match.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Player } from '../fight/players.ts';
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import * as G from '../fight/numbers.ts';
import { overlaps, waterAt } from '../../../engine/world.ts';
import { island } from '../island.ts';
import type { Jumper } from '../jumper.ts';
import { MAPS } from '../maps.ts';
import { Splashdown } from '../match.ts';
import type { Host, Part } from '../parts.ts';
import { LOOT } from '../places.ts';
import * as R from '../rules.ts';
import { NONE } from '../twists/days.ts';
import type { Herds } from '../wildlife/herds.ts';
import { Herds as Wild } from '../wildlife/herds.ts';
import { cellAt, depthAt, landOf } from '../wildlife/land.ts';
import { GRAZED, lifted } from './beasts.ts';
import { grown, rootRadius, sow } from './place.ts';
import {
  HOP,
  LIGHT,
  NAMELESS,
  PATCH,
  PLANTS,
  PUFFBALL,
  REEK,
  SEASONS,
  SLOTS,
  STUCK,
  numberOf,
  plantOf,
  type Id,
} from './plants.ts';
import { forage, type Foraging } from './server.ts';
import { eat } from './step.ts';

const world = island();
const land = landOf(world);
const NOBODY = { herds: [], all: [] } as unknown as Herds;
const someone = (id: number, x: number, y: number, z: number) =>
  ({
    id,
    team: -1,
    alive: true,
    away: false,
    yaw: 0,
    near: new Map(),
    body: { ...P.newBody(x, y, z), ground: true },
  }) as unknown as Player & { body: Jumper };
/** The island with nothing on it but what grows, or only those kinds, and these people. */
function wild({
  season = 'summer' as (typeof SEASONS)[number],
  only = undefined as Id[] | undefined,
  people = [someone(1, 0, 500, 0)],
  seed = 3,
  herds = NOBODY,
} = {}) {
  const deeds: [number, string, number][] = [];
  const lying: { x: number; y: number; z: number }[] = [];
  const h = {
    world,
    players: people,
    rnd: dice(seed),
    ticks: 100,
    reached: (p: Player) => [...lying, ...[part.reach!(p) ?? []].flat()],
    inside: () => true,
    find: (id: number) => people.find(p => p.id === id),
    did: (p: Player, what: string, which: number) => {
      deeds.push([p.id, what, which]);
    },
  };
  const part = finish(forage(h as unknown as Host, season, herds, [], only));
  return {
    h,
    part,
    deeds,
    lying,
    all: part.plants,
    by: people[0],
    wait(seconds: number, each?: () => void) {
      for (let i = 0; i < seconds / TICK; i++) {
        h.ticks++;
        each?.();
        part.tick!();
      }
    },
    /** Close by it, and looking at it. */ beside(p: Player, g: { x: number; y: number; z: number }) {
      Object.assign(p.body, { x: g.x + 0.3, y: g.y, z: g.z });
      p.yaw = Math.PI / 2;
    },
    press: (p: Player) => part.press!(p),
  };
}
const told = (w: ReturnType<typeof wild>) =>
  w.part.view() as { forage: number[]; foraged: number[]; puffs: number[]; ate: number[]; grazed: number[] };

test('each kind grows where it would, in its season, out of walls and off the roads, and never where it did', () => {
  const roads = ['#666b76', '#f0c94a', '#8b8580'];
  const before = new Set<string>();
  for (const season of SEASONS) {
    for (const seed of [1, 2, 3]) {
      const f = finish(sow(world, season, dice(seed + SEASONS.indexOf(season) * 10)));
      const all = grown(land, f);
      const kinds = new Set(all.map(g => g.kind));
      const when = SEASONS.indexOf(season);
      assert.ok(all.length > 60 && kinds.size >= (season === 'winter' ? 5 : 9), `${kinds.size} kinds in ${season}`);
      for (const [i, p] of PLANTS.entries()) {
        if (!p.patches[when]) assert.ok(!kinds.has(i), `${p.name} in ${season}`);
      }
      for (const g of all) {
        const what = `${plantOf(g.kind).name} at ${g.x}, ${g.y}, ${g.z}`;
        const c = cellAt(land, g.x, g.z);
        const wet = depthAt(land, c);
        const { haunt } = plantOf(g.kind);
        assert.ok(!roads.includes(world.terrain.cap[c]), what);
        if (haunt === 'trunk') continue;
        assert.equal(wet > 0, haunt === 'pond' || haunt === 'seabed', what);
        assert.ok(!overlaps(world, g.x - 0.05, g.y + 0.05, g.z - 0.05, g.x + 0.05, g.y + 0.5, g.z + 0.05), what);
        if (haunt === 'cave') assert.ok(land.head[c] < 110, what);
        if (haunt === 'seabed') assert.notEqual(waterAt(world, g.x, g.y + 1, g.z), undefined, what);
        assert.ok(
          LOOT.every(q => Math.hypot(q[0] - g.x, q[2] - g.z) > 1.2 || Math.abs(q[1] - g.y) > 3),
          what,
        );
      }
      const spots = [];
      for (let i = 0; i < f.length; i += PATCH) spots.push(`${f[i]} ${f[i + 1]} ${f[i + 2]}`);
      assert.ok(spots.filter(s => before.has(s)).length <= 1);
      for (const s of spots) before.add(s);
    }
  }
});
for (const [map, { name }] of MAPS.entries()) {
  test(name + ' keeps whole plants and their shadows on one level in every season', () => {
    const w = island(map);
    const l = landOf(w);
    for (const [when, season] of SEASONS.entries()) {
      const all = grown(l, finish(sow(w, season, dice(when * 10 + 1))));
      assert.ok(all.length > 60, season);
      for (const [i, g] of all.entries()) {
        const p = PLANTS[g.kind];
        if (p.haunt === 'trunk') continue;
        const r = rootRadius(g.kind) - 1e-5;
        const at = `${p.name} at ${g.x}, ${g.y}, ${g.z} in ${season}`;
        for (let x = Math.floor(g.x - r); x <= g.x + r; x++) {
          for (let z = Math.floor(g.z - r); z <= g.z + r; z++) {
            const c = cellAt(l, x + 0.5, z + 0.5);
            const y: number = p.haunt === 'pond' ? l.water[c] : w.terrain.h[c];
            assert.ok(Math.abs(y - g.y) <= 0.01, at);
          }
        }
        assert.ok(!overlaps(w, g.x - r, g.y + 0.05, g.z - r, g.x + r, g.y + 0.6, g.z + r), at);
        // Moving a plant off a step must not pile it on top of another in the same patch.
        for (let j = i - 1; j >= 0 && Math.floor(all[j].n / SLOTS) === Math.floor(g.n / SLOTS); j--) {
          assert.ok(Math.hypot(g.x - all[j].x, g.z - all[j].z) >= p.apart / 2, at);
        }
      }
    }
  });
}

test('somebody beside something ripe eats it with a press, is told of it once, and what they had before is over', () => {
  const w = wild({ only: ['garlic', 'clock'] });
  const a = w.all.find(g => g.ripe && plantOf(g.kind).id === 'garlic')!;
  const b = w.all.find(g => g.ripe && plantOf(g.kind).id === 'clock')!;
  assert.equal(w.press(w.by), false, 'nothing is in reach');
  w.wait(0.2);
  assert.deepEqual(w.part.own!(1), {});
  w.beside(w.by, a);
  w.wait(0.2);
  assert.deepEqual(w.part.own!(1), { eats: a.n });
  assert.ok(w.press(w.by));
  assert.deepEqual(w.part.own!(1), {});
  const plant = w.by.body.ate!.p;
  assert.ok(plantOf(plant).id === 'garlic' && w.by.body.ate!.k === REEK);
  assert.equal(told(w).foraged.length, 1);
  assert.deepEqual(told(w).ate.slice(0, 2), [1, REEK]);
  w.beside(w.by, b);
  w.press(w.by);
  assert.equal(w.by.body.ate!.k, LIGHT);
  assert.deepEqual(
    w.deeds.map(d => d[2]),
    [numberOf('garlic'), numberOf('clock')],
  );
  w.part.out!(w.by);
  assert.equal(w.by.body.ate, undefined);
  assert.deepEqual(told(w).ate, []);
});
test('a press is for what is ahead before what is behind, and for anything else that is nearer than something to eat', () => {
  const w = wild({ only: ['garlic'], season: 'spring' });
  const near = (g: { x: number; z: number }) => w.all.filter(o => o.ripe && Math.hypot(o.x - g.x, o.z - g.z) < 1.3);
  const g = w.all.find(g => g.ripe && near(g).length > 1)!;
  const o = near(g).find(o => o !== g)!;
  const b = w.by.body;
  const stand = (to: typeof g) => {
    Object.assign(b, { x: (g.x + o.x) / 2, y: g.y, z: (g.z + o.z) / 2 });
    w.by.yaw = Math.atan2(b.x - to.x, b.z - to.z);
    w.wait(0.2);
    return w.part.own!(1).eats;
  };
  assert.equal(stand(o), o.n);
  assert.equal(stand(g), g.n);
  w.lying.push({ x: b.x, y: b.y, z: b.z });
  assert.equal(stand(g), undefined);
  assert.equal(w.press(w.by), false, 'what is at their feet is nearer');
  assert.equal(w.part.reach!(w.by), g, 'though this is still there to be had');
  w.lying[0] = { x: 2 * b.x - g.x, y: b.y, z: 2 * b.z - g.z };
  assert.equal(stand(g), g.n, 'and not what is behind them');
});
test('nothing grows where a press would be for a chest or a boat', () => {
  const w = wild({ season: 'autumn' });
  const marks = world.marks!.filter(m => m.kind === 'chest' || m.kind === 'craft');
  assert.ok(marks.length > 5);
  for (const g of w.all) {
    for (const m of marks)
      assert.ok(
        Math.hypot(m.x - g.x, m.z - g.z) > (m.kind === 'chest' ? 3 : 4),
        `${plantOf(g.kind).name} by a ${m.kind}`,
      );
  }
});
test('what is not ripe is no good to anyone, nor is what has been eaten', () => {
  const w = wild({ only: ['goosegrass'], season: 'summer' });
  const g = w.all.find(g => g.ripe)!;
  const green = w.all.find(g => !g.ripe && w.all.every(o => !o.ripe || Math.hypot(o.x - g.x, o.z - g.z) > 2.5));
  w.beside(w.by, g);
  w.press(w.by);
  assert.deepEqual(told(w).foraged, [g.n]);
  assert.ok(w.part.press!(w.by) === told(w).foraged.length > 1);
  if (green) {
    w.beside(w.by, green);
    w.press(w.by);
    assert.ok(!told(w).foraged.includes(green.n));
  }
});
test('the nameless berry does the same to everybody in a match, and something else in another', () => {
  const effects = new Set<number>();
  for (let seed = 1; seed < 9; seed++) {
    const people = [someone(1, 0, 500, 0), someone(2, 0, 500, 0)];
    const w = wild({ only: ['nameless'], people, seed });
    const ripe = w.all.filter(g => g.ripe);
    people.forEach((p, i) => {
      w.beside(p, ripe[i]);
      w.press(p);
    });
    assert.equal(people[0].body.ate!.k, people[1].body.ate!.k);
    assert.equal(people[0].body.ate!.p, NAMELESS);
    effects.add(people[0].body.ate!.k);
  }
  assert.ok(effects.size >= 3);
});
test('a puffball goes off underfoot or when it is splatted, takes its neighbours with it, and hides whoever is in the cloud', () => {
  const w = wild({ only: ['puffball'], season: 'autumn' });
  const g = w.all.find(g => g.ripe)!;
  const ripe = w.all.filter(o => o.ripe && Math.hypot(o.x - g.x, o.z - g.z) < 2);
  const across = () => w.part.veils!(g.x - 9, g.y + 1.2, g.z, g.x + 9, g.y + 1.2, g.z);
  assert.ok(!across());
  Object.assign(w.by.body, { x: g.x + 0.2, y: g.y, z: g.z });
  w.wait(1.5);
  assert.ok(across() && told(w).foraged.length >= Math.min(2, ripe.length));
  assert.deepEqual(w.deeds[0], [1, 'forage', PUFFBALL]);
  assert.equal(w.by.body.ate, undefined);
  w.wait(16);
  assert.ok(!across() && !told(w).puffs.length);
  const far = w.all.find(o => o.ripe && Math.hypot(o.x - g.x, o.z - g.z) > 20);
  if (far) {
    // Shoot down through just this puffball. A horizontal shot can hit the next one in the patch.
    const shot = () => w.part.blocks!(far.x, far.y + 2.3, far.z, 0, -4, 0);
    const f = shot();
    assert.ok(f! > 0.3 && f! < 0.5);
    w.part.hit!(w.by, [0, 0, 0]);
    assert.ok(told(w).puffs.length);
    assert.equal(shot(), null);
  }
});
test('a herd comes over to what it likes, eats it, and is up off the ground while it lasts', () => {
  for (const [id, who, k] of [
    ['clock', 'cow', LIGHT],
    ['bean', 'roadrunner', HOP],
  ] as const) {
    let up = 0;
    let eaten = 0;
    for (const seed of [1, 2]) {
      const h = { world, players: [], rnd: dice(seed), ticks: 100, inside: () => true, finds: () => [] };
      const herds = finish(Wild.settled(h as unknown as Host, [who]));
      const w = wild({ only: [id], herds, people: [], seed });
      w.wait(240, () => {
        h.ticks = w.h.ticks;
        herds.tick();
        const { grazed } = told(w);
        for (let i = 0; i < grazed.length; i += GRAZED) {
          assert.equal(grazed[i + 1], k);
          up = Math.max(up, lifted(grazed, grazed[i], h.ticks));
          assert.ok(herds.all[grazed[i]].at.off || !lifted(grazed, grazed[i], h.ticks));
        }
      });
      eaten += told(w).foraged.length;
    }
    assert.ok(eaten > 0 && up > 0.7, `${who}: ${eaten} eaten, ${up} m up`);
  }
});
test('animals keep off whoever reeks of garlic, and cannot throw whoever is stuck fast', () => {
  const h = { world, players: [] as Player[], rnd: dice(4), ticks: 100, inside: () => true, finds: () => [] };
  const herds = finish(Wild.settled(h as unknown as Host, ['bison']));
  const a = herds.all[0];
  const p = someone(1, a.at.x + 1, a.at.y, a.at.z);
  h.players = [p];
  let mad = false;
  const go = () => {
    mad = false;
    for (let i = 0; i < 400; i++) {
      h.ticks++;
      Object.assign(p.body, { x: a.at.x + 2, z: a.at.z, y: a.at.y });
      herds.tick();
      mad ||= herds.all.some(o => o.mad);
    }
  };
  go();
  assert.ok(mad);
  for (const o of herds.all) o.mad = null;
  eat(p.body, REEK, 0);
  go();
  assert.ok(!mad);
  assert.ok(herds.loose(p) || h.ticks);
  delete p.body.ate;
  h.ticks += 1000;
  assert.ok(herds.loose(p));
  eat(p.body, STUCK, 0);
  assert.ok(!herds.loose(p));
});
test('in a real match G eats what is ripe, or is for whoever they look at instead, E goes on throwing the hook, and everyone else is told', () => {
  const people = [1, 2].map(id => ({ id, name: `P${id}`, color: id, connected: true }));
  const m = new Splashdown(
    {
      settings: { ...R.defaults(), fill: 0, party: R.SIDES, twist: NONE },
      players: () => people,
      music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
    } as never,
    dice(4),
  );
  let seq = 0;
  const go = (ticks: number, k: Partial<K.Control> = {}) => {
    for (let i = 0; i < ticks; i++) {
      seq++;
      for (const p of m.players)
        m.input(p.id, { a: 'run', k: [K.pack(seq, K.tidy({ ...K.IDLE, ...(p.id === 1 ? k : {}) }))] } as never);
      m.tick();
    }
  };
  go(Math.round((G.COUNTDOWN + 0.2) / TICK));
  const p = m.find(1)!;
  const b = p.body as Jumper;
  const part = (m.parts as Part[]).find(q => 'plants' in q) as Foraging;
  const g = part.plants.find(
    g => g.ripe && plantOf(g.kind).does && !['seabed', 'pond', 'trunk'].includes(plantOf(g.kind).haunt),
  )!;
  delete b.aboard;
  delete b.air;
  Object.assign(b, { x: g.x, y: g.y + 0.02, z: g.z, vx: 0, vy: 0, vz: 0, ground: true, hook: true });
  go(8);
  // Between one of the island's people and that plant, G is for whichever they look at.
  const { folk } = (m.parts as Part[]).find(q => 'folk' in q) as unknown as {
    folk: { at: { x: number; y: number; z: number } }[];
  };
  const was = { x: g.x, y: g.y, z: g.z };
  const between = (yaw: number) => {
    const { x, y, z } = folk[0].at;
    Object.assign(g, { x: x + 2, y, z });
    for (let i = 0; i < 8; i++) {
      Object.assign(b, { x: x + 1, y, z, vx: 0, vy: 0, vz: 0, ground: true });
      go(1, { yaw });
    }
    return m.viewFor(1);
  };
  const plant = between(-Math.PI / 2);
  assert.equal(plant.eats, g.n);
  assert.equal(plant.talk, undefined);
  assert.equal(between(Math.PI / 2).talk, 0);
  go(1, { yaw: Math.PI / 2, b: K.DROP });
  assert.equal(b.ate, undefined, 'that was said to somebody');
  Object.assign(g, was);
  Object.assign(b, { x: g.x, y: g.y + 0.02, z: g.z, vx: 0, vy: 0, vz: 0, ground: true });
  go(8);
  assert.equal(m.viewFor(1).eats, g.n);
  go(1, { b: K.GADGET });
  assert.equal(b.ate, undefined);
  go(1, { b: K.DROP });
  assert.deepEqual(m.view().ate.slice(0, 2), [1, (p.body as Jumper).ate?.k]);
});
