import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Splashdown, splashdown } from './match.ts';
import * as R from './rules.ts';
import * as K from './fight/messages.ts';
import * as G from './fight/numbers.ts';
import { step, type Jumper } from './drop.ts';
import { CLEARINGS, LOOT, PLACES } from './places.ts';
import { NONE } from './twists/days.ts';
import { KNOWN, stock } from './stock.ts';
import { CRATES, HIGH, SINK, dueAt, overGround } from './drops/supply.ts';
import { HOLD_L, HOLD_W, LIP, headingOf } from './flight.ts';
import { ABOARD } from './protocol.ts';
import { placeFor } from './fight/thrown.ts';
import { GUN_OF, KINDS, deal, most, type Kind } from './gear.ts';
import { pocket } from './arms/pocket.ts';
import * as P from './fight/guns.ts';
import { isRobot } from '../../kit/robots.ts';
import { TICK, seatsFor } from '../../shared/protocol.ts';
import { Walker, guideOf, nodeAt } from '../../engine/nav.ts';
import { groundAt, type World } from '../../engine/world.ts';
import { bare } from './bare.ts';
import { testMatch } from '../../kit/testing/match.ts';

const seeded = (n: number) => () => {
  n = Math.imul(n ^ (n >>> 15), n | 1);
  n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
};
function setup(
  settings: Partial<R.Settings> = {},
  people = 1,
  seed = 5,
  /** With everything the dice put there. */
  whole = false,
) {
  const all = Array.from({ length: people }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, color: i, connected: true }));
  const ctx = {
    settings: { ...R.defaults(), twist: NONE, ...settings },
    players: () => all,
    music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
  } as never;
  let r = seed * 7919 + 1;
  const match = new Splashdown(ctx, () => {
    r = (r + 0x6d2b79f5) | 0;
    return seeded(r)();
  });
  const m = whole ? match : bare(match);
  const seq = new Map<number, number>();
  const press = (id: number, k: Partial<K.Control> = {}) => {
    const n = (seq.get(id) ?? 0) + 1;
    seq.set(id, n);
    m.input(id, { a: 'run', k: [K.pack(n, K.tidy({ ...K.IDLE, ...k }))] } as never);
  };
  const go = (seconds: number, k: Partial<K.Control> = {}, id = 1) => {
    for (let i = 0; i < seconds / TICK; i++) {
      press(id, k);
      m.tick();
    }
  };
  return { m, go, press, me: m.find(1)!, body: m.find(1)!.body as Jumper };
}

/** How many places in the plane have someone in them. */
const stands = (v: { aboard: number[] }) =>
  new Set(
    Array.from({ length: v.aboard.length / ABOARD }, (_, i) => v.aboard.slice(i * ABOARD + 1, (i + 1) * ABOARD).join()),
  ).size;
/** Until they are down, or a few minutes at the most. */
const down = (it: ReturnType<typeof setup>, k: Partial<K.Control> = {}) => {
  for (let i = 0; i < 400 && (it.body.aboard || it.body.air); i++) it.go(0.5, k);
};
const back = (it: ReturnType<typeof setup>) => ({
  fwd: 1,
  yaw: K.tidy({ ...K.IDLE, yaw: headingOf(it.m.flight) + Math.PI }).yaw,
});

test('everyone starts in the plane with a pistol, and nobody shares a stand', () => {
  const { m } = setup({ fill: 3 }, 3);
  const v = m.view();
  assert.equal(m.players.length, 24);
  assert.equal(stands(v), 24);
  assert.ok(m.players.every(p => p.weapon.gun === G.PISTOL && p.grenades === 0));
  assert.equal(new Set(m.players.filter(p => !isRobot(p.id)).map(p => p.team)).size, 1);
  const { facts, players } = m.monitor();
  assert.deepEqual([facts.Map, facts.Sides, facts['Still in'], facts.Robots], [R.NAME, 'Friends on one side', 24, 21]);
  assert.ok(players!.every(p => p.stats.Status === 'Aboard' && !('Rank' in p.stats)));
  assert.equal(players!.find(p => p.id < 0)!.name, m.seats.robots[0].bot);
});
test('every man standing seats 24, each alone in a colour of their own, robots giving up places to people', () => {
  assert.equal(seatsFor(splashdown.info, { ...R.defaults(), party: R.SOLO }), 24);
  for (const people of [1, 12, 24]) {
    const { m } = setup({ party: R.SOLO, fill: 3 }, people);
    const v = m.view();
    assert.equal(m.players.length, 24);
    assert.equal(m.players.filter(p => isRobot(p.id)).length, 24 - people);
    assert.ok(m.players.every(p => p.team === G.SOLO));
    assert.equal(new Set(m.players.map(p => p.color)).size, 24);
    assert.equal(stands(v), 24);
  }
  const { m } = setup({ party: R.SOLO, fill: 3 }, 1);
  const { facts, players } = m.monitor();
  assert.equal(facts.Sides, 'Every man standing');
  assert.ok(!('Red' in facts) && players!.every(p => !('Team' in p.stats)));
  m.join(2, 20);
  assert.equal(m.players.length, 24);
  assert.equal(m.find(2)!.color, 20);
  assert.equal(new Set(m.players.map(p => p.color)).size, 24);
});
test('every man standing ends with one winner when one person remains', () => {
  const { m, go } = setup({ party: R.SOLO, fill: 0 }, 2);
  go(G.COUNTDOWN + 1);
  m.leave(2);
  go(G.GRACE * TICK + 1);
  assert.deepEqual(m.view().won, ['P1']);
});
test('they walk about in the plane, which carries them along, and its walls and shut ramp keep them in', () => {
  const it = setup({ fill: 0 });
  const { go, body } = it;
  const h = headingOf(it.m.flight);
  go(G.COUNTDOWN + 0.1);
  const from = { ...body.aboard!.at };
  go(0.5, { fwd: 1, yaw: h });
  const at = body.aboard!.at;
  assert.ok(at.z < from.z - 1.5 && Math.abs(at.x - from.x) < 0.1, 'forward, up the hold');
  go(0.2, { b: K.JUMP });
  assert.ok(body.aboard!.at.y > 0.3, 'and a jump is only a hop');
  go(0.6);
  go(1, { side: 1, yaw: h });
  assert.ok(body.aboard!.at.x > 1.8 && body.aboard!.at.x < HOLD_W / 2);
  const shut = setup({ fill: 0 });
  shut.go(G.COUNTDOWN + 2.5, back(shut));
  assert.ok(shut.body.aboard && shut.body.aboard.at.z < HOLD_L / 2);
});
test('running off the ramp opens their parachute at once, and landing ends it and leaves it there, with no shot fired on the way', () => {
  const it = setup({ fill: 0 });
  const { m, go, body, me } = it;
  go(G.COUNTDOWN + 6);
  assert.ok(body.aboard);
  for (let i = 0; i < 300 && body.aboard; i++) go(TICK, back(it));
  assert.ok(!body.aboard && body.air && body.air.open > 0 && body.y > 225);
  go(2);
  assert.equal(body.air!.open, 1);
  go(8);
  const y = body.y;
  const x = body.x;
  const z = body.z;
  go(4, { b: K.FIRE | K.holding(G.PISTOL) });
  assert.equal(me.weapon.ammo, me.weapon.hopper);
  assert.ok(Math.hypot(body.x - x, body.z - z) > 35 && y - body.y < 30, 'it glides');
  assert.equal(m.chutes.length, 0);
  down(it);
  assert.ok(!body.air && me.alive);
  assert.equal(m.chutes.length, 1);
  assert.equal(m.chutes[0].by, 1);
  const { p } = m.chutes[0];
  assert.ok(Math.hypot(p[0] - body.x, p[2] - body.z) < 8);
  go(20, { fwd: 1 });
  assert.deepEqual(m.view().chutes, [{ ...m.chutes[0], p }], 'it stays where it came down');
});
test('whoever stays in is hurried out of the back over the island, from anywhere in the hold', () => {
  for (let seed = 1; seed < 7; seed++) {
    const { m, go, body } = setup({ fill: 0 }, 1, seed);
    const k = { fwd: 1, yaw: K.tidy({ ...K.IDLE, yaw: headingOf(m.flight) }).yaw };
    let z = 0;
    for (let i = 0; i < 6000 && body.aboard; i++) {
      z = body.aboard.at.z;
      go(TICK, k);
    }
    assert.ok(!body.aboard && z > LIP - 0.5, 'off the ramp');
    assert.ok(Math.abs(body.x) < m.world.w / 2 - 2 && Math.abs(body.z) < m.world.d / 2 - 2);
  }
});
test('prediction replays the ride and the way down exactly', () => {
  const { m, go, body, me } = setup({ fill: 0 });
  go(G.COUNTDOWN + 1);
  const copy = structuredClone(body);
  const gun = structuredClone(me.weapon);
  for (let i = 0; i < 1500; i++) {
    // About the hold for a while, and then out.
    const k = K.tidy({
      ...K.IDLE,
      b: i % 90 === 5 ? K.JUMP : i % 200 > 170 ? K.CROUCH : 0,
      ...(i > 400 && i < 800
        ? { fwd: 1, yaw: headingOf(m.flight) + Math.PI }
        : { side: Math.sin(i / 90), fwd: Math.cos(i / 130), yaw: i / 900 }),
      pitch: -0.3,
    });
    step(m.world, copy, gun, k, false);
    go(TICK, k);
  }
  assert.equal(body.air?.open, 1);
  assert.deepEqual(copy, body);
});
/** Someone down on the island by themselves, with a way to put finds at their feet. */
function landed() {
  const it = setup({ fill: 0 });
  const { m, body } = it;
  const at = LOOT[0];
  down(it, { pitch: -1 });
  const put = (...kinds: Kind[]) => {
    m.finds.loot.fill(0);
    m.finds.dropped = kinds.map((kind, i) => ({ id: 1000 + i, kind, p: [...at] as [number, number, number] }));
    Object.assign(body, { x: at[0], y: at[1], z: at[2], vx: 0, vy: 0, vz: 0 });
  };
  const bag = () => P.bagOf(it.me.weapon).map(h => [h.gun, h.ammo, h.spare]);
  const hold = (g: G.Gun) => ({ b: K.holding(g) });
  return { ...it, put, bag, hold, lies: () => m.finds.dropped.map(d => d.kind) };
}
test('several guns are carried, each with its own paint, and with no room for another G swaps the one in hand', () => {
  const { go, me, put, bag, hold, lies } = landed();
  assert.deepEqual(bag(), [[G.PISTOL, 15, 15]]);
  pocket(me, 'grenades', 1);
  pocket(me, 'sentry', 1);
  pocket(me, 'tent', 1);
  put('rifle', 'machine', 'sniper');
  go(1, hold(G.PISTOL));
  assert.deepEqual(bag(), [
    [G.PISTOL, 15, 15],
    [G.RIFLE, 30, 30],
    [G.MACHINE, 85, 45],
  ]);
  assert.equal(me.weapon.gun, G.PISTOL, 'nothing changes hands by itself');
  assert.deepEqual(lies(), ['sniper']);
  go(0.5, hold(G.RIFLE));
  go(TICK, { b: K.holding(G.RIFLE) | K.FIRE });
  assert.equal(me.weapon.gun, G.RIFLE);
  assert.equal(me.weapon.ammo, 29);
  go(0.5, hold(G.MACHINE));
  assert.equal(me.weapon.ammo, 85);
  go(0.5, hold(G.RIFLE));
  assert.equal(me.weapon.ammo, 29, 'as it was left');
  go(TICK, { b: K.holding(G.RIFLE) | K.DROP });
  assert.deepEqual(bag(), [
    [G.PISTOL, 15, 15],
    [G.SNIPER, 5, 5],
    [G.MACHINE, 85, 45],
  ]);
  assert.equal(me.weapon.gun, G.SNIPER);
  assert.deepEqual(lies(), ['rifle']);
  go(TICK, { b: K.holding(G.SNIPER) | K.DROP });
  assert.deepEqual(bag()[1], [G.RIFLE, 30, 29], 'with the paint it was left with');
});
test('paint runs out, and a tin or another of the same gun brings more, up to a limit', () => {
  const { go, me, put, bag, hold, lies } = landed();
  const fire = { b: K.holding(G.PISTOL) | K.FIRE };
  put();
  go(12, fire);
  assert.deepEqual(bag(), [[G.PISTOL, 0, 0]]);
  assert.equal(me.weapon.reload, 0);
  put('paint');
  go(1.5, hold(G.PISTOL));
  assert.deepEqual(bag(), [[G.PISTOL, 15, 0]]);
  put('rifle', 'rifle', 'rifle', 'rifle', 'paint', 'paint', 'paint', 'paint', 'paint');
  go(2, hold(G.PISTOL));
  const [pistol, rifle] = bag();
  assert.equal(rifle[2], most(G.RIFLE));
  assert.equal(pistol[2], most(G.PISTOL));
  assert.ok(lies().includes('paint'), 'none is wasted');
});
test('a golden gun takes over from a plain one, holding twice as much', () => {
  const { go, me, put, hold } = landed();
  put('rifle');
  go(0.5, hold(G.RIFLE));
  put('goldRifle');
  go(0.5, hold(G.RIFLE));
  assert.ok(me.weapon.gold);
  assert.equal(me.weapon.ammo, 60);
  assert.equal(me.weapon.spare, 90);
  assert.equal(me.weapon.refill * 2, G.specOf(G.RIFLE).reload);
  go(0.5, hold(G.PISTOL));
  assert.ok(!me.weapon.gold);
  go(0.5, hold(G.RIFLE));
  assert.ok(me.weapon.gold);
});
test('boots jump high, and wings open once, high up', () => {
  const { m, go, me, body, put } = landed();
  put('smock', 'boots', 'wings', 'radar');
  go(1);
  assert.ok(me.alive);
  assert.ok(m.finds.smocks.has(1) && body.boots && body.wings && body.radar);
  // Out in the open, on the flat by Boardwalk Park.
  Object.assign(body, { x: 120, z: 100, y: 60, vx: 0, vy: 0, vz: 0 });
  go(4);
  const y = body.y;
  let top = 0;
  go(TICK, { b: K.JUMP });
  for (let i = 0; i < 60; i++) {
    go(TICK, { b: i > 5 && i < 8 ? K.JUMP : 0 });
    top = Math.max(top, body.y - y);
  }
  assert.ok(top > 2.3 && top < 3.2, `${top}`);
  assert.ok(body.wings, 'a hop does not use them up');
  Object.assign(body, { y: y + 40, ground: false });
  go(0.2);
  go(TICK, { b: K.JUMP, pitch: -0.4 });
  assert.ok(body.glide);
  assert.ok(m.view().gliding.includes(1));
  go(15, { pitch: -0.4 });
  assert.ok((body.ground || body.swim) && !body.glide && !body.wings);
});
test('prediction replays changing guns, reloading from what is left, and wings exactly, without touching what the server sent', () => {
  const { m, go, me, body, put } = landed();
  put('rifle', 'boots', 'wings');
  go(1, { b: K.holding(G.PISTOL) });
  Object.assign(body, { x: 120, z: 100, y: 60, ground: false });
  const sent = structuredClone({ ...body, ...me.weapon });
  const copy = { ...sent };
  const kept = structuredClone(sent);
  for (let i = 0; i < 900; i++) {
    const k = K.tidy({
      ...K.IDLE,
      b: K.holding(i % 300 < 150 ? G.RIFLE : G.PISTOL) | (i % 7 ? K.FIRE : 0) | (i % 90 === 20 ? K.JUMP : 0),
      fwd: 1,
      yaw: i / 200,
      pitch: -0.3,
    });
    step(m.world, copy, copy, k, false, undefined);
    go(TICK, k);
  }
  // A great wave may have set off meanwhile, which a browser is told of.
  const { tide: _, ...now } = body;
  assert.deepEqual(copy, { ...now, ...me.weapon });
  assert.deepEqual(sent, kept);
});
test('no gun is quicker to run with than another, and each thing carried slows them a little', () => {
  const { go, me, body, put, hold } = landed();
  const run = (g: G.Gun) => {
    Object.assign(body, { x: 120, z: 100, y: 60, vx: 0, vz: 0, ground: false });
    go(1.2, { ...hold(g), fwd: 1 });
    return Math.hypot(body.vx, body.vz);
  };
  put();
  const bare = run(G.PISTOL);
  assert.ok(bare > G.RUN);
  put('machine', 'rpg');
  go(1);
  const two = run(G.PISTOL);
  assert.equal(me.weapon.gun, G.PISTOL);
  assert.ok(Math.abs(run(G.MACHINE) - two) < 1e-9);
  assert.equal(me.weapon.gun, G.MACHINE);
  assert.ok(Math.abs(run(G.RPG) - two) < 1e-9);
  put('grenades', 'grenades', 'grenades', 'smock', 'sentry', 'boots', 'wings', 'radar');
  go(2);
  const all = run(G.PISTOL);
  assert.ok(all < two && two < bare && all > bare * 0.85, `${bare} ${two} ${all}`);
});
test('whoever goes out leaves all they had, with the paint that was in it', () => {
  const { m, go, me, put, hold } = landed();
  put('rifle', 'goldPistol', 'boots', 'grenades');
  go(1, hold(G.PISTOL));
  put();
  go(0.2);
  (m as unknown as { eliminate(p: unknown, fate: string): void }).eliminate(me, 'splat');
  assert.deepEqual(m.finds.dropped.map(d => d.kind).sort(), ['boots', 'goldPistol', 'grenades', 'rifle']);
  assert.equal(m.finds.dropped.find(d => d.kind === 'rifle')!.n, 60);
});
test('most finds are something other than a gun, and every kind turns up', () => {
  const dealt = deal(20_000, seeded(3))
    .filter(Boolean)
    .map(n => KINDS[n - 1]);
  const guns = dealt.filter(k => GUN_OF[k] !== undefined).length / dealt.length;
  assert.ok(guns > 0.3 && guns < 0.5, `${guns}`);
  assert.deepEqual(
    KINDS.filter(k => !dealt.includes(k)),
    ['pistol', 'key'],
    'pistols only lie where they were left, and keys are hidden one by one',
  );
});
test(
  "robots find their way round the cable cars' pylons and every toy with something solid to it",
  { timeout: 120_000 },
  () => {
    const { m } = setup({ fill: 3 }, 1, 5, true);
    const w = m.world;
    const land = (m as unknown as { land: World }).land;
    const posts = w.posts!;
    while (!guideOf(w, 50));
    const { nav, good } = guideOf(w, 0)!;
    const stuck: unknown[] = [];
    assert.ok(posts.length > 20);
    let tried = 0;
    for (const q of posts) {
      for (const a of [0, Math.PI / 2]) {
        const y = groundAt(w, q.x, q.z);
        const ends = [a, a + Math.PI].map(t => nodeAt(nav, q.x + Math.sin(t) * 3, y, q.z + Math.cos(t) * 3, 0.6, good));
        if (ends.some(n => n < 0 || Math.abs(nav.y[n] - y) > 1.2)) continue;
        const [from, to] = ends;
        const b = P.newBody(nav.x[from], nav.y[from] + 0.01, nav.z[from]) as Jumper;
        const feet = new Walker(nav);
        const gun = P.newWeapon(G.PISTOL);
        // Only those with a short way round: over a wall or a cliff is another matter.
        if (
          !feet.goTo(b, to) ||
          feet.ways.reduce(
            (l, t, i) => l + Math.hypot(t.x - (feet.ways[i - 1] ?? b).x, t.z - (feet.ways[i - 1] ?? b).z),
            0,
          ) > 12
        )
          continue;
        tried++;
        for (let i = 0; i < 6 / TICK && !feet.arrived; i++) step(land, b, gun, feet.control(b), false, i);
        if (!feet.arrived) stuck.push([q, a, b.x, b.y, b.z]);
      }
    }
    assert.ok(tried > 20, `${tried} to walk round`);
    assert.deepEqual(stuck, []);
  },
);
test('browsers know how long it is since the plane set off all match long, for all that goes on out at sea', () => {
  const { m, go } = setup({ fill: 0 });
  let was = -1;
  go(G.COUNTDOWN + 0.5);
  for (let i = 0; i < 12; i++) {
    const v = m.view();
    const t = (v.tick - v.since) * TICK;
    assert.ok(t > 0 && (was < 0 || Math.abs(t - was - 10) < 0.05), `${t} s, 10 s after ${was}`);
    assert.equal(v.aloft < 60 * 42 ? v.aloft : v.tick - v.since, v.tick - v.since);
    was = t;
    go(10);
  }
  assert.ok(was > 100);
});
test('robots stay set on one find, however the way there goes, and give it up for a while if they never get to it', () => {
  const { m, go, body } = setup({ fill: 0, party: R.SOLO }, 2);
  go(G.COUNTDOWN + 0.5);
  const { x, y, z } = { x: 8, y: groundAt(m.world, 8, -21), z: -21 };
  const to = () => (m.finds as unknown as { quest(p: unknown): { x: number; z: number } | null }).quest(m.find(1)!)?.x;
  const stand = (at: number) => {
    delete body.aboard;
    delete body.air;
    Object.assign(body, { x: at, y, z, vx: 0, vy: 0, vz: 0 });
  };
  m.finds.loot.fill(0);
  m.finds.dropped = [];
  const lay = (at: number) =>
    (m.finds as unknown as { lay(kind: string, at: readonly number[]): number }).lay('paint', [at, y, z]);
  lay(x - 10);
  lay(x + 10);
  stand(x - 2);
  assert.equal(to(), x - 10);
  stand(x + 3);
  assert.equal(to(), x - 10, 'nearer the other one now');
  for (let i = 0; i < 20; i++) {
    go(1);
    stand(x + 3);
    to();
  }
  assert.equal(to(), x + 10);
  stand(x - 6);
  assert.equal(to(), x + 10, 'and not back to the first');
});
test('robots wedged between the ore train and the rail beside it jump out', { timeout: 120_000 }, () => {
  const { m, go } = setup({ fill: 3 });
  while (!guideOf(m.world, 50));
  go(G.COUNTDOWN + 0.1);
  const bots = m.players.filter(p => isRobot(p.id)).slice(0, 6);
  const at = { x: -10.4, y: 17.51, z: 137 };
  const out = new Set<number>();
  for (const [i, p] of bots.entries()) {
    const b = p.body as Jumper;
    delete b.aboard;
    delete b.air;
    Object.assign(b, at, { z: at.z + i / 2, vx: 0, vy: 0, vz: 0 });
    assert.ok(P.fits(m.world, b.x, b.y, b.z));
  }
  for (let s = 0; s < 60 && out.size < bots.length; s++) {
    go(1);
    for (const p of bots) {
      if (!p.alive || Math.abs(p.body.x - at.x) > 1.5) out.add(p.id);
    }
  }
  assert.deepEqual(
    bots.filter(p => !out.has(p.id)).map(({ body: { x, y, z } }) => [x, y, z]),
    [],
  );
});
test('robots land all over, find better guns and play it out to a result', { timeout: 120_000 }, () => {
  const { m, go } = setup({ minutes: 8 }, 1, 9);
  go(75, { pitch: -0.4 });
  const bots = m.players.filter(p => isRobot(p.id));
  assert.ok(bots.every(p => !(p.body as Jumper).aboard && !(p.body as Jumper).air));
  const xs = bots.map(p => p.body.x);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 150);
  go(60);
  const armed = bots.filter(p => p.weapon.gun !== G.PISTOL).length;
  assert.ok(armed > bots.length / 2, `${armed} of ${bots.length} found a gun`);
  go(6 * 60);
  assert.ok(m.result, m.phase.name);
});
test('it is on the shelf with its own settings', () =>
  assert.deepEqual(Object.keys(splashdown.info.settings).slice(0, 4), ['party', 'minutes', 'fill', 'skill']));

test('there are no ranks: splats earn nothing, and nobody is told of a rank', () => {
  const { m, go } = setup({}, 1);
  go(6 * 60);
  assert.ok(m.players.some(p => p.splats > 0));
  assert.ok(m.players.every(p => !('rank' in p)));
  assert.ok(!('rank' in m.viewFor(1)));
});

test('a sentry is rare, one is carried at a time, and it stands where it is set down', () => {
  const it = setup({ fill: 0 }, 1);
  const { m, go, me, body } = it;
  const dealt = deal(20_000, seeded(3));
  const share = dealt.filter(n => KINDS[n - 1] === 'sentry').length / dealt.length;
  assert.ok(share > 0.01 && share < 0.05, `${share}`);
  down(it, { pitch: -1 });
  assert.ok(!body.aboard && !body.air);
  const at = LOOT.find(([x, y, z]) => placeFor(m.world, { ...body, x, y, z, ground: true }, 0))!;
  m.finds.loot.fill(0);
  Object.assign(body, { x: at[0], y: at[1], z: at[2], vx: 0, vy: 0, vz: 0, wade: false });
  m.finds.dropped = [1, 2].map(id => ({ id, kind: 'sentry' as const, p: [...at] as [number, number, number] }));
  go(0.5);
  assert.equal(me.sentries, 1);
  assert.equal(m.finds.dropped.length, 1);
  m.finds.dropped = [];
  go(0.2, { b: K.holding(G.SENTRY), pitch: -0.4 });
  go(0.2, { b: K.holding(G.SENTRY) | K.USE, pitch: -0.4 });
  assert.equal(me.sentries, 0);
  assert.equal(m.sentries.length, 1);
});

test('a robot-only island keeps playing until one side remains', () => {
  const t = testMatch(splashdown, 0, { party: R.SOLO, fill: 1, twist: NONE });
  const m = t.m as Splashdown;
  t.run(G.COUNTDOWN + 1);
  assert.equal(m.phase.name, 'play');
  assert.equal(m.players.length, 8);
  for (const p of m.players.slice(1)) {
    p.fate = 'splat';
    p.alive = false;
  }
  t.tick();
  assert.equal(m.phase.name, 'over');
});

test('play ends as soon as the last person is out with robots still fighting', () => {
  const { m, go, me } = setup({ party: R.SOLO, fill: 3 }, 2);
  go(G.COUNTDOWN + 1);
  m.leave(1);
  me.grace = 0;
  m.tick();
  assert.equal(m.phase.name, 'play');
  m.leave(2);
  m.find(2)!.grace = 0;
  m.tick();
  assert.ok(m.players.filter(p => isRobot(p.id) && p.alive).length > 1);
  assert.equal(m.phase.name, 'over');
});

test('the final circle stays open in overtime until one player wins', () => {
  const { m, go } = setup({ party: R.SOLO, fill: 0 }, 2);
  go(G.COUNTDOWN + 1);
  for (const p of m.players) {
    delete (p.body as Jumper).aboard;
    Object.assign(p.body, { x: m.ring.x, z: m.ring.z });
  }
  m.phase.left = 1;
  m.tick();
  go(1);
  assert.equal(m.phase.name, 'play');
  assert.equal(m.phase.left, 0);
  assert.ok(m.players.every(p => !p.fate && !p.outside));
  m.leave(2);
  m.find(2)!.grace = 0;
  m.tick();
  assert.equal(m.phase.name, 'over');
  assert.deepEqual(m.view().won, ['P1']);
});

test('solo practice ends on time without an opponent', () => {
  const { m, go } = setup({ fill: 0 });
  go(G.COUNTDOWN + 1);
  m.phase.left = 1;
  m.tick();
  assert.equal(m.phase.name, 'over');
});

test('the ring always leaves time to land and look around', () => {
  for (const minutes of [8, 12, 16]) {
    for (let seed = 1; seed < 5; seed++) {
      const { s, r } = setup({ minutes, fill: 0 }, 1, seed).m.ring!;
      assert.ok(minutes * 60 - s >= minutes * 60 * R.QUIET - 0.01);
      assert.ok(r / s < 1.5, `${r / s} m/s can be outrun`);
    }
  }
});

test('the Comet takes whoever crouches at its gate round the park, and the ring still catches a rider', () => {
  const it = setup({ fill: 0 }, 1);
  const { m, go, me, body } = it;
  down(it, { pitch: -1 });
  assert.ok(!body.aboard && !body.air);
  const gate = m.world.coaster![0];
  Object.assign(body, { x: gate.x + 1, y: gate.y - 10, z: gate.z + 4, vx: 0, vy: 0, vz: 0, wade: false });
  for (let i = 0; i < 60 && !body.ride; i++) go(1, { b: K.CROUCH });
  assert.ok(body.ride);
  const { x, z } = body;
  let far = 0;
  for (let i = 0; i < 18; i++) {
    go(1);
    far = Math.max(far, Math.hypot(body.x - x, body.z - z));
  }
  assert.ok(body.ride && far > 40, `${far}`);
  Object.assign(m.ring!, {
    x: -280,
    z: -240,
    r: 50,
    s: 1,
    stages: [50, 0].map(r => ({ x: -280, z: -240, r, from: 1, to: 0 })),
  });
  go(6);
  assert.ok(!me.alive);
  assert.equal(me.fate, 'ring');
});

test('supply drops come down inside the next circle, a golden gun in each, and are done once it is taken', () => {
  const { m, go, body, me } = setup({ fill: 0, minutes: 8 }, 1, 3);
  const { stages } = m.ring!;
  const until = (left: number) => {
    while (m.phase.left * TICK > left) go(0.5, { pitch: -1 });
  };
  go(G.COUNTDOWN + 1);
  until(dueAt(stages!, 0) + 1);
  assert.equal(m.view().crates.length, 0);
  until(dueAt(stages!, 0) - 1);
  assert.equal(m.view().crates.length, 1);
  const [c] = m.view().crates;
  const s = stages![1];
  assert.ok(Math.hypot(c.p[0] - s.x, c.p[2] - s.z) < s.r);
  assert.ok(overGround(c, m.ticks) > 100);
  const lay = m.finds.dropped.length;
  go(HIGH / SINK);
  assert.equal(overGround(c, m.ticks), 0);
  // They may have walked up to a chest meanwhile, wherever they came down.
  const fell = m.finds.dropped.slice(lay).filter(f => Math.hypot(f.p[0] - c.p[0], f.p[2] - c.p[2]) < 1.6);
  assert.equal(fell.length, 4);
  assert.ok(fell[0].kind.startsWith('gold'));
  assert.ok(!m.view().crates[0].done);
  Object.assign(body, { x: fell[0].p[0], y: fell[0].p[1], z: fell[0].p[2], vx: 0, vy: 0, vz: 0 });
  go(0.5);
  assert.ok(P.bagOf(me.weapon).some(h => h.gold));
  assert.equal(m.view().crates[0].done, 1);
});
test(
  'all the supply drops of a match come, apart from each other, before the last of the ring',
  { timeout: 120_000 },
  () => {
    for (const seed of [2, 5, 8]) {
      const { m, me, go } = setup({ fill: 0, minutes: 8 }, 1, seed);
      for (let i = 0; i < 8 * 60 - 45; i++) {
        Object.assign(me.body, { x: m.ring!.x, z: m.ring!.z });
        me.outside = 0;
        go(1);
      }
      assert.equal(m.view().crates.length, CRATES);
      for (const c of m.view().crates) assert.ok(CLEARINGS.some(p => p.every((n, i) => n === c.p[i])));
      assert.ok(
        m.view().crates.every((c, i) =>
          m
            .view()
            .crates.slice(i + 1)
            .every(o => Math.hypot(c.p[0] - o.p[0], c.p[2] - o.p[2]) > 30),
        ),
      );
    }
  },
);
test('each place has what it is known for, every match', () => {
  for (let seed = 1; seed < 20; seed++) {
    const loot = stock(deal(LOOT.length, seeded(seed)), seeded(seed + 50));
    assert.equal(loot.length, LOOT.length);
    for (const [name, { n, kinds }] of Object.entries(KNOWN)) {
      const p = PLACES.find(p => p.name === name);
      assert.ok(p, `there is no ${name}`);
      const has = LOOT.filter(
        ([x, , z], i) => Math.hypot(x - p.x, z - p.z) <= p.r && kinds.includes(KINDS[loot[i] - 1]),
      ).length;
      assert.ok(has >= n, `${name} has ${has}`);
    }
  }
});
/** How many people and robots each side has, the side with more people first. */
const sidesOf = (m: Splashdown) =>
  [G.RED, G.BLUE]
    .map(t => [m.seats.people.filter(p => p.team === t).length, m.seats.robots.filter(p => p.team === t).length])
    .sort((a, b) => b[0] - a[0]);
test('a full room on the default settings is split into two sides, and plays on', { timeout: 120_000 }, () => {
  const { m, go } = setup({}, 24);
  assert.deepEqual(sidesOf(m), [
    [12, 0],
    [12, 0],
  ]);
  assert.equal(m.monitor().facts.Sides, 'Friends split in two');
  go(G.COUNTDOWN + 10);
  assert.equal(m.phase.name, 'play');
  assert.equal(m.result, null);
});
test('up to half the seats are friends on one side against as many robots, and one more splits them, with robots as asked for', () => {
  const half = setup({}, 12).m;
  assert.deepEqual(sidesOf(half), [
    [12, 0],
    [0, 12],
  ]);
  assert.equal(half.monitor().facts.Sides, 'Friends on one side');
  for (const [fill, each] of [
    [
      1,
      [
        [7, 0],
        [6, 0],
      ],
    ],
    [
      2,
      [
        [7, 2],
        [6, 3],
      ],
    ],
    [
      3,
      [
        [7, 5],
        [6, 6],
      ],
    ],
  ] as const) {
    const { m } = setup({ fill }, 13);
    assert.deepEqual(sidesOf(m), each);
    assert.equal(m.monitor().facts.Sides, 'Friends split in two');
  }
});
test('with no robots friends stay on one side however many they are', () => {
  for (const people of [2, 13, 24])
    assert.deepEqual(sidesOf(setup({ fill: 0 }, people).m), [
      [people, 0],
      [0, 0],
    ]);
});
test('whoever joins or comes back to a split match keeps the sides even, and it stays split when people go', () => {
  const settings = { ...R.defaults(), twist: NONE };
  const t = testMatch(splashdown, 13, settings, { seed: 5 });
  const { m } = t;
  const sizes = () => [G.RED, G.BLUE].map(s => m.players.filter(p => p.team === s).length);
  const team = m.find(3)!.team;
  t.leave(3);
  t.join(3);
  assert.equal(m.find(3)!.team, team, 'back on their own side');
  for (let i = 0; i < 11; i++) t.join();
  assert.equal(m.seats.people.length, 24);
  assert.deepEqual(sizes(), [12, 12]);
  // Fewer than would be split at the start, and a newcomer still goes to the smaller side.
  for (const p of m.seats.people.filter(p => p.team === team).slice(0, 11)) t.remove(p.id);
  for (const p of m.seats.people.filter(p => p.team !== team).slice(0, 3)) t.remove(p.id);
  assert.equal(m.seats.people.length, 10);
  assert.equal(m.find(t.join().id)!.team, team);
  assert.equal(m.monitor().facts.Sides, 'Friends split in two');
  t.run(G.COUNTDOWN + 1);
  const late = t.join();
  assert.equal(m.find(late.id)!.team, team, 'once it is under way, too');
  assert.equal(m.phase.name, 'play');
  assert.equal(settings.party, R.TOGETHER, 'and the host’s setting is as it was');
});
