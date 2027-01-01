import assert from 'node:assert/strict';
import { finish } from '../../../kit/steps.ts';
import { test } from 'node:test';
import { afoot, footing, missed, shores, snags, Swum } from '../../../scripts/splashdown-island/reach.ts';
import { buildNav, flood, nodeAt } from '../../../engine/nav.ts';
import { fits } from '../../../engine/body.ts';
import { groundAt, overlaps, waterAt, type Mark, type World } from '../../../engine/world.ts';
import { island } from '../island.ts';
import type { Jumper } from '../jumper.ts';
import { Splashdown } from '../match.ts';
import type { Host } from '../parts.ts';
import { SOLO, defaults } from '../rules.ts';
import { NONE } from '../twists/days.ts';
import { LOOT, PLACES as NAMES } from '../places.ts';
import { ridesOf } from '../rides/lines.ts';
import { DAYS as SKIES } from '../skies/days.ts';
import { FOLK } from '../folk/people.ts';
import { settle } from '../folk/homes.ts';
import { standsOf } from '../parklife/stand.ts';
import { deal as leave, sits } from '../band/places.ts';
import { LIVES, RAIL } from '../steeds/kinds.ts';
import { cellAt, depthAt, landOf } from '../wildlife/land.ts';
import { GROUNDS, WIDE } from '../visitors/grounds.ts';
import { FEW, MANY, codeOf, deal, named, statesOf } from './deal.ts';
import { PLACES } from './places.ts';
import { answerOf, dress } from './server.ts';
import { partsOf, withDress } from './world.ts';

const seeded = (n: number) => () => {
  n = (n + 0x6d2b79f5) | 0;
  let t = Math.imul(n ^ (n >>> 15), 1 | n);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const usual = island();
const ALL = PLACES.flatMap(p => p.states);
const most = Math.max(...PLACES.map(p => p.states.length));
/** The island as it is in every state there is, in as few goes as that takes. */
const CODES = Array.from({ length: most }, (_, n) => codeOf(PLACES.map(p => (p.states[n] ? n + 1 : 0))));
const at = (x: number, y: number, z: number) => `${+x.toFixed(1)}, ${+y.toFixed(1)}, ${+z.toFixed(1)}`;
const marksOf = (w: World, kind: string) => w.marks!.filter(m => m.kind === kind);

/** Where there is to get to on an island on foot, by swimming and off its rides, and where there is a way on from. */
function reached(w: World) {
  const nav = buildNav(w);
  const swum = new Swum(w);
  const farm = NAMES.find(p => p.name === 'Harvest Farm')!;
  const start = afoot(w, nav, farm);
  const brinks = shores(w, nav);
  const lands = w
    .marks!.filter(m => m.to)
    .map(m => footing(nav, { x: m.to![0], y: m.to![1], z: m.to![2] }))
    .filter(i => i >= 0);
  // What throws people up may land them on anything lower than that close by.
  for (const b of ridesOf(w).bounces) {
    for (let i = 0; i < nav.count; i++) {
      if (Math.hypot(nav.x(i) - b.x, nav.z(i) - b.z) < 5 && nav.y(i) < b.y + b.up - 0.8 && nav.y(i) > b.y)
        lands.push(i);
    }
  }
  const there = flood(nav, [start, ...brinks, ...lands]);
  const back = flood(nav, [start, ...brinks], { back: true });
  const to = (x: number, y: number, z: number, r = 0.8, up = 0.8) => {
    const q = footing(nav, { x, y, z }, r, up);
    return (q >= 0 && !!there[q] && !!back[q]) || swum.near(x, y + 1, z, Math.max(r, 1.5));
  };
  return { w, nav, swum, there, back, to };
}
const was = reached(usual);
const now = CODES.map(c => ({ ...reached(withDress(usual, c)), states: statesOf(c) }));

test('six to eight places are different in any match, whatever the day, and each in a state that goes with it', () => {
  const seen = new Set<string>();
  for (const day of SKIES) {
    for (let seed = 1; seed <= 60; seed++) {
      const code = deal(seeded(seed), day);
      const all = statesOf(code);
      assert.ok(all.length >= FEW && all.length <= MANY, `${all.length} on ${day.name}`);
      for (const s of all) {
        seen.add(s.id);
        assert.ok((s.on?.(day) ?? 1) > 0, `${s.id} on ${day.name}`);
      }
      assert.equal(named(all.map(s => s.id)), code);
    }
  }
  assert.deepEqual([...seen].sort(), ALL.map(s => s.id).sort());
});

test('the number that says which is dealt the same from the same seed and is exact', () => {
  assert.equal(deal(seeded(9), SKIES[3]), deal(seeded(9), SKIES[3]));
  const full = PLACES.map(p => p.states.length);
  assert.deepEqual(
    statesOf(codeOf(full)).map(s => s.id),
    PLACES.map(p => p.states.at(-1)!.id),
  );
  assert.ok(Number.isSafeInteger(codeOf(PLACES.map(() => 3))));
  assert.equal(withDress(usual, 0), usual);
});

test('each is built the same every time, inside its own place, of walls that stop water where they look to be', () => {
  const wide: string[] = [];
  for (const s of ALL) {
    const { boxes, ladders } = partsOf(s, usual);
    let far = 0;
    assert.ok(boxes.length > 40, `${s.id} is hardly there`);
    for (const b of boxes) {
      if (!b.deco)
        assert.ok(
          !('ry' in b && b.ry) && !('rx' in b && b.rx) && !('rz' in b && b.rz),
          `${s.id} has a wall turned at ${at(b.x0, b.y0, b.z0)}`,
        );
      far = Math.max(
        far,
        Math.abs(b.x0 - s.at[0]),
        Math.abs(b.x1 - s.at[0]),
        Math.abs(b.z0 - s.at[2]),
        Math.abs(b.z1 - s.at[2]),
      );
    }
    for (const l of ladders) assert.ok(l.y1 > l.y0, s.id);
    if (far > s.r) wide.push(`${s.id} reaches ${far.toFixed(1)}, not ${s.r}`);
  }
  assert.deepEqual(wide, []);
});

test('Mirror Lake freezes to the banks with open water in every fishing hole', () => {
  const { w, states } = now.find(q => q.states.some(s => s.id === 'frozen'))!;
  const ice = states.find(s => s.id === 'frozen')!;
  const [, top] = ice.at;
  // No original sheet of water should shine through the ice or cover the lower water in a hole.
  assert.deepEqual(
    w.water.filter(q => !q.flow && Math.abs(q.y - top) < 0.001),
    [],
  );
  for (const q of ice.wets!) {
    for (let x = q.x0 + 0.5; x < q.x1; x++) {
      for (let z = q.z0 + 0.5; z < q.z1; z++) {
        assert.equal(waterAt(w, x, q.y - 0.05, z), q.y, at(x, q.y, z));
        assert.ok(!overlaps(w, x - 0.25, q.y - 0.05, z - 0.25, x + 0.25, top, z + 0.25), at(x, q.y, z));
      }
    }
  }
});

test('the walls of the island all stay, and keep their numbers', () => {
  for (const { w } of now) {
    for (const [i, b] of usual.boxes.entries()) {
      if (!b.deco) assert.equal(w.boxes[i], b);
    }
  }
});

test('everything there is to pick up, open and find can still be got to', () => {
  const bad: string[] = [];
  for (const { w, to } of now) {
    const things = [
      ...LOOT.map(([x, y, z]) => ({ kind: 'loot', x, y, z })),
      ...['chest', 'loot', 'secret'].flatMap(k => marksOf(usual, k)),
    ];
    for (const m of things) {
      if (was.to(m.x, m.y, m.z) && !to(m.x, m.y, m.z)) bad.push(`no way to the ${m.kind} at ${at(m.x, m.y, m.z)}`);
      if (
        !overlaps(usual, m.x - 0.25, m.y + 0.25, m.z - 0.25, m.x + 0.25, m.y + 1.2, m.z + 0.25) &&
        overlaps(w, m.x - 0.25, m.y + 0.25, m.z - 0.25, m.x + 0.25, m.y + 1.2, m.z + 0.25)
      )
        bad.push(`the ${m.kind} at ${at(m.x, m.y, m.z)} is inside something`);
    }
  }
  assert.deepEqual(bad, []);
});

test('nobody is shut in, or cut off from anywhere', () => {
  const lost: string[] = [];
  const stuck: string[] = [];
  for (const { w, nav, swum, there, back, states } of now) {
    /** Whose it is, and where to the nearest few metres, so that a whole ledge is one line. */
    const say = (x: number, y: number, z: number) => {
      const whose = states.find(s => Math.abs(x - s.at[0]) < s.r + 2 && Math.abs(z - s.at[2]) < s.r + 2);
      return `${whose?.id} ${at(Math.round(x / 3) * 3, y, Math.round(z / 3) * 3)}`;
    };
    for (let i = 0; i < was.nav.count; i++) {
      if (!was.there[i] || !was.back[i]) continue;
      const x = was.nav.x(i);
      const y = was.nav.y(i);
      const z = was.nav.z(i);
      if (!fits(w, x, y + 0.02, z)) continue;
      const q = nodeAt(nav, x, y, z, 0.9);
      if (q >= 0 && !(there[q] && back[q]) && waterAt(w, x, y + 0.3, z) === undefined) lost.push(say(x, y, z));
    }
    for (const s of states) {
      for (let i = 0; i < nav.count; i++) {
        if (
          there[i] &&
          !back[i] &&
          Math.hypot(nav.x(i) - s.at[0], nav.z(i) - s.at[2]) < s.r &&
          !swum.near(nav.x(i), nav.y(i) - 1.5, nav.z(i), 3)
        ) {
          const q = nodeAt(was.nav, nav.x(i), nav.y(i), nav.z(i), 0.3);
          if (q < 0 || was.back[q]) stuck.push(say(nav.x(i), nav.y(i), nav.z(i)));
        }
      }
    }
  }
  assert.deepEqual([...new Set(lost)], [], 'cut off');
  assert.deepEqual([...new Set(stuck)], [], 'shut in');
});

test('what there is to find at each lies on something with room to stand, and people can get to it and away', () => {
  const bad: string[] = [];
  for (const { w, to, states } of now) {
    for (const s of states) {
      if (s.finds.length < 2) bad.push(`${s.id} has ${s.finds.length} finds`);
      for (const [x, y, z] of s.finds) {
        if (!fits(w, x, y + 0.02, z)) bad.push(`${s.id}: no room at ${at(x, y, z)}`);
        if (
          groundAt(w, x, z) < y - 0.15 &&
          !overlaps(w, x - 0.3, y - 0.15, z - 0.3, x + 0.3, y, z + 0.3) &&
          waterAt(w, x, y + 0.1, z) === undefined
        )
          bad.push(`${s.id}: no floor at ${at(x, y, z)}`);
        if (!to(x, y, z)) bad.push(`${s.id}: no way to ${at(x, y, z)}`);
      }
    }
  }
  assert.deepEqual(bad, []);
});

test('every ride still runs clear, and any new ones do as well', () => {
  const bad: string[] = [];
  for (const { w, to } of now) {
    const name = (m: Mark) => `${m.kind} at ${at(m.x, m.y, m.z)}`;
    const spot = (m: Mark) => ({ x: m.to![0], y: m.to![1], z: m.to![2] });
    /** Something new in a space that was clear. */
    const filled = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
      overlaps(w, x0, y0, z0, x1, y1, z1) && !overlaps(usual, x0, y0, z0, x1, y1, z1);
    for (const m of w.marks!.slice(usual.marks!.length)) {
      if (!to(m.x, m.y, m.z, 2) || (m.to && !to(m.to[0], m.to[1], m.to[2], 2)))
        bad.push(`no way to the ${name(m)}, or on from it`);
    }
    for (const m of marksOf(w, 'zip')) {
      for (const p of snags(w, m, spot(m)).slice(0, 3))
        bad.push(`the ${name(m)} runs into something at ${at(p.x, p.y, p.z)}`);
    }
    for (const m of marksOf(w, 'cannon')) {
      const e = spot(m);
      if (missed(w, m, e).length || filled(e.x - 1.5, e.y + 0.6, e.z - 1.5, e.x + 1.5, e.y + 20, e.z + 1.5))
        bad.push(`the ${name(m)} shoots people into something`);
    }
    // What waits to be driven has room to set off, and a balloon the sky over it.
    for (const m of marksOf(w, 'craft')) {
      if (filled(m.x - 3, m.y + 0.1, m.z - 3, m.x + 3, m.y + (m.is === 'balloon' ? 46 : 3), m.z + 3))
        bad.push(`the ${m.is} at ${at(m.x, m.y, m.z)} is hemmed in`);
    }
    const { cables, bounces, geysers } = ridesOf(w);
    for (const c of cables) {
      for (const t of c.tracks) {
        for (let i = 0; i < t.x.length; i++) {
          if (filled(t.x[i] - 0.9, t.y[i] + 0.05, t.z[i] - 0.9, t.x[i] + 0.9, t.y[i] + 3.5, t.z[i] + 0.9))
            bad.push(`a cable car runs into something at ${at(t.x[i], t.y[i], t.z[i])}`);
        }
      }
    }
    for (const g of [...bounces, ...geysers]) {
      if (filled(g.x - 0.5, g.y + 3, g.z - 0.5, g.x + 0.5, g.y + 12, g.z + 0.5))
        bad.push(`something is over ${at(g.x, g.y, g.z)}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('ladders can be climbed from foot to top', () => {
  const bad: string[] = [];
  for (const { w } of now) {
    for (const l of w.ladders) {
      const free = (v: World) => {
        const x = (l.x0 + l.x1) / 2;
        const z = (l.z0 + l.z1) / 2;
        const foot = Math.max(
          l.y0,
          ...(v.floors ?? []).filter(f => x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1).map(f => f.y1),
        );
        return [
          [0.55, 0],
          [-0.55, 0],
          [0, 0.55],
          [0, -0.55],
        ].some(([a, b]) => {
          for (let y = Math.max(foot, groundAt(v, x + a, z + b)) + 0.3; y < l.y1 - 0.2; y += 0.5) {
            if (overlaps(v, x + a - 0.25, y, z + b - 0.25, x + a + 0.25, y + 1.2, z + b + 0.25)) return false;
          }
          return true;
        });
      };
      if (!free(w) && (!usual.ladders.includes(l) || free(usual))) bad.push(at(l.x0, l.y0, l.z0));
    }
  }
  assert.deepEqual(bad, []);
});

test('none is on ground kept for visitors, or by the rail where horses are hitched', () => {
  for (const s of ALL) {
    for (const b of partsOf(s, usual).boxes) {
      if (b.deco) continue;
      for (const g of GROUNDS)
        assert.ok(
          b.x0 > g.x + WIDE / 2 ||
            b.x1 < g.x - WIDE / 2 ||
            b.z0 > g.z + WIDE / 2 ||
            b.z1 < g.z - WIDE / 2 ||
            b.y0 > g.y + 10,
          `${s.id} is on ${g.name} at ${at(b.x0, b.y0, b.z0)}`,
        );
      const r = RAIL.long + RAIL.room;
      assert.ok(
        b.x0 > RAIL.x + r || b.x1 < RAIL.x - r || b.z0 > RAIL.z + r || b.z1 < RAIL.z - r,
        `${s.id} is by the rail`,
      );
    }
  }
});

test('all there is to do in the park is still to be done, and nobody who lives here has lost their place', () => {
  const stands = standsOf(usual);
  const bad: string[] = [];
  const able = (w: World) =>
    FOLK.flatMap(k => k.homes.map(h => [1, 2, 3].filter(n => finish(settle(w, k, h, [], seeded(n)))).length));
  const had = able(usual);
  for (const { w } of now) {
    for (const [i, s] of standsOf(w).entries()) {
      if (stands[i] && !s)
        bad.push(`the ${stands[i]!.kind} at ${at(stands[i]!.x, stands[i]!.y, stands[i]!.z)} is built over`);
    }
    for (const [i, n] of able(w).entries()) {
      if (n < had[i]) bad.push(`home ${i} of the folk has something on it`);
    }
    // An animal wants most of the open ground it had.
    const [a, b] = [landOf(usual), landOf(w)];
    for (const [kind, { homes }] of Object.entries(LIVES)) {
      for (const [x, z, r] of homes) {
        let was = 0;
        let is = 0;
        for (let i = -r; i <= r; i++) {
          for (let j = -r; j <= r; j++) {
            const c = cellAt(a, x + i, z + j);
            if (
              c >= 0 &&
              Math.hypot(i, j) < r &&
              a.head[c] > 40 &&
              !a.thick[c] &&
              (kind === 'dolphin' || depthAt(a, c) <= 0)
            ) {
              was++;
              if (b.head[c] > 40 && !b.thick[c]) is++;
            }
          }
        }
        if (is < was * 0.6) bad.push(`the ${kind} at ${x}, ${z} has ${is} of ${was} metres left`);
      }
    }
  }
  assert.deepEqual(bad, []);
});

test('people can sit wherever nothing has been put up, whichever island was asked about first, and instruments are left where they can be played', () => {
  const bad: string[] = [];
  const seats = now.map(({ w }) => sits(w));
  const all = sits(usual);
  for (const [i, { w, states }] of now.entries()) {
    // Most of them are nowhere near any of it.
    if (seats[i].length > all.length || seats[i].length < all.length * 0.9)
      bad.push(`${seats[i].length} of ${all.length} seats are left`);
    for (const s of seats[i]) {
      if (!all.includes(s) || !fits(w, s.fx, s.fy + 0.03, s.fz)) bad.push(`no sitting at ${at(s.x, s.y, s.z)}`);
    }
    const finds = states.flatMap(s => s.finds.map(([x, , z]) => ({ x, z, r: 1 })));
    for (const n of [1, 2, 3, 4]) {
      const left = finish(leave(w, seeded(n), finds));
      if (left.length < 8) bad.push(`only ${left.length} instruments`);
      for (const q of left) {
        if (!fits(w, q.x, q.y + 0.03, q.z) || (q.look >= 0 && finds.some(f => Math.hypot(f.x - q.x, f.z - q.z) < f.r)))
          bad.push(`the ${q.kind} at ${at(q.x, q.y, q.z)} is in the way of something`);
      }
    }
  }
  assert.deepEqual(bad, []);
});

test('what is soaked answers, once in a while at the most, and everything to find is put out once', () => {
  const code = named(['duel', 'octopus']);
  const laid: number[][] = [];
  const host = {
    ticks: 100,
    rnd: seeded(3),
    world: withDress(usual, code),
    lay: (_: string, at: number[]) => laid.push(at),
  };
  const part = dress(host as unknown as Host, code);
  const all = statesOf(code);
  const i = all.findIndex(s => s.id === 'duel');
  const man = all[i].answers![1];
  const id = answerOf(i, 1);
  part.tick!();
  part.tick!();
  assert.deepEqual(
    laid,
    all.flatMap(s => s.finds.map(([x, y, z]) => [x, y, z])),
  );
  const hit = (tick: number) => {
    host.ticks = tick;
    part.painted!(1, [...man.at], [0, 1, 0]);
    return part.view().stirred;
  };
  part.painted!(1, [0, 40, 0], [0, 1, 0]);
  assert.deepEqual(part.view(), { dress: code, stirred: [] });
  assert.deepEqual(hit(100), [id, 100]);
  assert.deepEqual(hit(100 + man.lasts! * 60 - 5), [id, 100]);
  assert.deepEqual(hit(100 + man.lasts! * 60 + 5), [id, 100 + man.lasts! * 60 + 5]);
});

test('robots that come down on or in any of it find their way off and get on with the match', () => {
  const ctx = {
    settings: { ...defaults(), fill: 3, party: SOLO, twist: NONE, sky: 3 },
    players: () => [{ id: 1, name: 'P', color: 0, connected: true }],
    music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
  } as never;
  const bad: string[] = [];
  for (const [n, code] of CODES.entries()) {
    const m = new Splashdown(ctx, seeded(9), undefined, [], code);
    while (!m.phase.is('play')) m.tick();
    // At every find, high or low, and down each hole in the ice.
    const all = statesOf(code).flatMap(s => [
      ...s.finds.map(([x, y, z]) => ({ id: s.id, x, y, z })),
      ...(s.wets ?? []).map(q => ({
        id: s.id,
        x: (q.x0 + q.x1) / 2,
        y: groundAt(m.world, (q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2),
        z: (q.z0 + q.z1) / 2,
      })),
    ]);
    const robots = m.players.filter(q => q.id !== 1);
    while (all.length) {
      const spots = all.splice(0, robots.length);
      const out = new Set<number>();
      spots.forEach(({ x, y, z }, i) => {
        const b = robots[i].body as Jumper;
        for (const k of ['aboard', 'air', 'mount', 'ride', 'swim'] as const)
          delete (b as unknown as Record<string, unknown>)[k];
        Object.assign(b, { x, y: y + 0.05, z, vx: 0, vy: 0, vz: 0, ground: true });
      });
      for (let t = 0; t < 45 * 60 && out.size < spots.length; t++) {
        m.phase.left = Math.max(m.phase.left, 9000);
        for (const q of robots) q.shield = 600;
        m.tick();
        spots.forEach((s, i) => {
          if (Math.hypot(robots[i].body.x - s.x, robots[i].body.z - s.z) > 14) out.add(i);
        });
      }
      spots.forEach((s, i) => {
        if (!out.has(i))
          bad.push(
            `${n} ${s.id} from ${at(s.x, s.y, s.z)} is still at ${at(robots[i].body.x, robots[i].body.y, robots[i].body.z)}`,
          );
      });
    }
  }
  assert.deepEqual(bad, []);
});
