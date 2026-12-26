import test from 'node:test';
import assert from 'node:assert/strict';
import { TICK } from '../../shared/protocol.ts';
import { isRobot } from '../../kit/robots.ts';
import * as G from './fight/numbers.ts';
import * as K from './fight/messages.ts';
import * as P from './fight/guns.ts';
import { Predictor } from './screen/predict.ts';
import { groundAt } from '../../engine/world.ts';
import { kindsOf, manyOf, pocket, settle } from './arms/pocket.ts';
import { bare } from './bare.ts';
import { type Jumper } from './drop.ts';
import { POCKET, ROBOT, SLOTS, gunWith, type Kind, type Pocketed } from './gear.ts';
import { Splashdown } from './match.ts';
import { likesIn, liking } from './order.ts';
import * as R from './rules.ts';
import { itemOf, kindIn, swapped, type Row } from './slots.ts';
import { NONE } from './twists/days.ts';

const seeded = (n: number) => () => {
  n = Math.imul(n ^ (n >>> 15), n | 1);
  n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
};
/** Somebody standing alone on level ground with only what they landed with, and nothing lying about. */
function alone(settings: Partial<R.Settings> = {}, whole = false) {
  let r = 7920;
  const ctx = {
    settings: { ...R.defaults(), twist: NONE, fill: 0, ...settings },
    players: () => [{ id: 1, name: 'A', color: 0, connected: true }],
    music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
  } as never;
  const match = new Splashdown(ctx, () => {
    r = (r + 0x6d2b79f5) | 0;
    return seeded(r)();
  });
  const m = whole ? match : bare(match);
  const me = m.find(1)!;
  let seq = 0;
  const send = (k: Partial<K.Control>) =>
    m.input(1, { a: 'run', k: [K.pack(++seq, K.tidy({ ...K.IDLE, ...k }))] } as never);
  let hand: G.Item = G.PISTOL;
  /** With `b` pressed, whatever is in hand held out. */
  const go = (seconds: number, b = 0) => {
    for (let i = 0; i < Math.round(seconds / TICK); i++) {
      send({ b: K.holding(hand) | b });
      m.tick();
    }
  };
  go(G.COUNTDOWN + 0.2);
  if (!whole) m.finds.loot.fill(0);
  const b = me.body as Jumper;
  const x = 120;
  const z = 100;
  delete b.aboard;
  delete b.air;
  Object.assign(b, { x, z, y: groundAt(m.world, x, z) + 0.02, vx: 0, vy: 0, vz: 0, ground: true, wade: false });
  const lay = (...kinds: Kind[]) => {
    m.finds.dropped = kinds.map((kind, i) => ({ id: 900 + i, kind, p: [b.x, b.y, b.z] as [number, number, number] }));
  };
  const give = (...kinds: Pocketed[]) => {
    for (const k of kinds) {
      pocket(me, k, 1);
      settle(me);
    }
  };
  const guns = (...g: G.Gun[]) => {
    for (const gun of g) {
      me.weapon.bag = [...P.bagOf(me.weapon), gunWith(gun)];
      settle(me);
    }
  };
  go(0.3);
  return {
    m,
    me,
    b,
    go,
    send,
    lay,
    give,
    guns,
    hold: (i: G.Item) => {
      hand = i;
    },
    take: (i: G.Item) => {
      hand = i;
      go(0.6);
    },
    lies: () => m.finds.dropped.map(d => d.kind).sort(),
    bag: () => P.bagOf(me.weapon).map(h => h.gun),
  };
}
const DUCK = itemOf('duck');
const SMOKE = itemOf('smoke');
const TENT = itemOf('tent');
const PAD = itemOf('pad');
const RAIN = itemOf('sprinkler');

test('every kind of thing has a number of its own, which a control can carry', () => {
  const kinds = Object.keys(POCKET) as Pocketed[];
  const items = kinds.map(itemOf);
  assert.equal(new Set(items).size, kinds.length);
  assert.deepEqual(items.map(kindIn), kinds);
  assert.equal(kindIn(G.RPG), null);
  for (const i of items) {
    assert.ok(!P.isGun(i));
    assert.equal(K.itemOf(K.tidy({ ...K.IDLE, b: K.holding(i) | K.USE | K.moving(5, 0) })), i);
  }
});
test('what is found goes in the first empty slot, a second of a kind on top of the first, and what is used up leaves a gap', () => {
  const { b, me, go, lay, hold, take } = alone();
  assert.deepEqual(b.slots, [G.PISTOL, null, null, null, null, null]);
  lay('duck');
  go(0.2);
  lay('rifle');
  go(0.2);
  lay('tent', 'duck', 'smock', 'boots', 'paint');
  go(1);
  assert.deepEqual(b.slots, [G.PISTOL, DUCK, G.RIFLE, TENT, null, null], 'nothing that is worn takes one');
  assert.equal(b.things!.duck, POCKET.duck.most);
  take(DUCK);
  for (let i = 0; i < 9 && b.things?.duck; i++) {
    go(TICK, K.USE);
    go(1);
  }
  assert.deepEqual(b.slots, [G.PISTOL, null, G.RIFLE, TENT, null, null]);
  hold(G.PISTOL);
  lay('grenades');
  go(0.2);
  assert.deepEqual(b.slots, [G.PISTOL, G.GRENADE, G.RIFLE, TENT, null, null]);
  assert.equal(me.grenades, POCKET.grenades.n);
});
test('a control has what is in any two slots change places, empty ones too, and nothing else moves them', () => {
  const { b, go, give, guns } = alone();
  guns(G.RIFLE);
  give('duck', 'tent');
  go(TICK);
  const seen: Row[] = [];
  for (const [from, to] of [
    [0, 3],
    [1, 5],
    [4, 2],
    [4, 4],
    [7, 0],
    [6, 7],
  ] as const) {
    go(TICK, K.moving(from, to));
    go(0.2);
    seen.push(b.slots!);
  }
  assert.deepEqual(seen, [
    [TENT, G.RIFLE, DUCK, G.PISTOL, null, null],
    [TENT, null, DUCK, G.PISTOL, null, G.RIFLE],
    ...Array(4).fill([TENT, null, null, G.PISTOL, DUCK, G.RIFLE]),
  ]);
  assert.equal(swapped(b.slots!, 3, 9), b.slots);
});
test('one press moves it once, however long nobody is heard from after', () => {
  const { m, b, go, give, send } = alone();
  give('duck');
  go(0.2);
  send({ b: K.holding(G.PISTOL) | K.moving(0, 1) });
  m.tick();
  for (let i = 0; i < 40; i++) m.tick();
  assert.deepEqual(b.slots!.slice(0, 2), [DUCK, G.PISTOL]);
  // Nor is one lost that came with too many others to run.
  const l = Array.from({ length: 40 }, (_, i) =>
    K.pack(3000 + i, K.tidy({ ...K.IDLE, b: K.holding(G.PISTOL) | (i === 1 ? K.moving(1, 4) : 0) })),
  );
  while (l.length) m.input(1, { a: 'run', k: l.splice(0, K.MAX_BATCH) } as never);
  for (let i = 0; i < 40; i++) m.tick();
  assert.deepEqual(b.slots, [DUCK, null, null, null, G.PISTOL, null]);
});

/** Somebody with every slot full. */
const full = (it: ReturnType<typeof alone>, guns: G.Gun[], things: Pocketed[]) => {
  it.guns(...guns);
  it.give(...things);
  it.go(TICK);
  assert.ok(!it.b.slots!.includes(null));
};
test('with every slot full, G swaps what is in hand for what lies there, whichever either is, into the same slot', () => {
  const it = alone();
  const { b, me, go, lay, take, lies, bag, hold } = it;
  full(it, [G.RIFLE], ['duck', 'tent', 'grenades', 'smoke']);
  lay('sniper', 'pad');
  go(1);
  assert.deepEqual(lies(), ['pad', 'sniper'], 'nothing is swapped by walking over it');
  // A gun for a gun, a thing for a gun, which is in hand at once, a gun for a thing, and a thing for a thing.
  lay('sniper');
  take(G.RIFLE);
  go(TICK, K.DROP);
  assert.deepEqual(b.slots, [G.PISTOL, G.SNIPER, DUCK, TENT, G.GRENADE, SMOKE]);
  assert.deepEqual(lies(), ['rifle']);
  assert.equal(me.weapon.gun, G.SNIPER);
  lay('machine');
  take(TENT);
  go(TICK, K.DROP);
  assert.deepEqual(b.slots, [G.PISTOL, G.SNIPER, DUCK, G.MACHINE, G.GRENADE, SMOKE]);
  assert.deepEqual(lies(), ['tent']);
  assert.equal(me.weapon.gun, G.MACHINE);
  hold(G.MACHINE);
  go(0.3);
  lay('pad');
  go(TICK, K.DROP);
  assert.deepEqual(b.slots, [G.PISTOL, G.SNIPER, DUCK, PAD, G.GRENADE, SMOKE]);
  assert.deepEqual(lies(), ['machine']);
  assert.ok(bag().includes(me.weapon.gun));
  assert.equal(bag().length, 2);
  lay('sprinkler');
  take(G.GRENADE);
  go(TICK, K.DROP);
  assert.deepEqual(b.slots, [G.PISTOL, G.SNIPER, DUCK, PAD, RAIN, SMOKE]);
  assert.deepEqual(
    it.m.finds.dropped.map(d => [d.kind, d.n]),
    [['grenades', 1]],
  );
  assert.equal(me.grenades, 0);
});
test('nobody is ever left without a gun', () => {
  const it = alone();
  const { b, go, lay, take, lies, bag } = it;
  full(it, [], ['duck', 'tent', 'grenades', 'smoke', 'pad']);
  const had = b.slots;
  lay('sprinkler');
  take(G.PISTOL);
  go(TICK, K.DROP);
  assert.deepEqual(lies(), ['sprinkler'], 'their only gun stays');
  assert.deepEqual(b.slots, had);
  lay('rifle');
  go(TICK, K.DROP);
  assert.deepEqual(bag(), [G.RIFLE], 'though it goes for another');
  assert.equal(b.slots![0], G.RIFLE);
  lay('sprinkler');
  take(DUCK);
  go(TICK, K.DROP);
  assert.deepEqual(b.slots, [G.RIFLE, RAIN, ...had!.slice(2)]);
});
test('with room, G takes what they lack and leaves what they have alone', () => {
  const { b, go, lay, give, lies } = alone();
  give('tent');
  lay('tent', 'tent');
  go(1);
  assert.equal(b.things!.tent, POCKET.tent.most);
  assert.deepEqual(lies(), ['tent']);
  go(TICK, K.DROP);
  assert.deepEqual(lies(), ['tent']);
  assert.deepEqual(b.slots, [G.PISTOL, TENT, null, null, null, null]);
});
test('whoever goes out leaves everything that was in all six round them', () => {
  const it = alone();
  full(it, [G.RIFLE], ['duck', 'tent', 'grenades', 'sentry']);
  it.lay();
  (it.m as unknown as { eliminate(p: unknown, fate: string): void }).eliminate(it.me, 'splat');
  assert.deepEqual(it.lies(), ['duck', 'grenades', 'rifle', 'sentry', 'tent'], 'all but the gun everyone lands with');
  assert.ok(!JSON.stringify(it.m.view()).includes('"slots"'), 'and nobody else is told what is in them');
});
test('however much they carry nobody crawls, and it never makes them quicker', () => {
  const it = alone();
  const { b, me, go } = it;
  const pace = () => {
    go(0.1);
    return b.pace!;
  };
  const bareFeet = pace();
  full(it, [G.RPG, G.MACHINE], ['pad', 'sprinkler', 'tent']);
  for (const k of ['pad', 'sprinkler', 'tent'] as const) pocket(me, k, POCKET[k].most);
  const laden = pace();
  for (const k of ['wings', 'boots', 'radar', 'scuba', 'fins', 'jets', 'hook', 'bush'] as const) b[k] = true;
  const most = pace();
  assert.ok(most < laden && laden < bareFeet);
  assert.ok(most >= bareFeet * 0.8 - 1e-9, `${most} ${bareFeet}`);
});

test('a browser two hundred milliseconds behind has what it chose and moved at once, and it never flickers back', () => {
  const { m: match, me, b, give, guns, go } = alone();
  guns(G.RIFLE, G.SNIPER);
  give('duck', 'tent');
  go(0.3);
  const ahead = new Predictor();
  const LAG = 6;
  const up: { at: number; run: K.Run }[] = [];
  const down: { at: number; own: K.Own }[] = [];
  // Its controls count from one, as on a new connection.
  me.inbox.reset();
  const shown = () => (ahead.me as Jumper).slots!.join();
  let row: Row = b.slots!;
  let wrong = 0;
  let guess = 0;
  let swaps = 0;
  ahead.snap(match.world, structuredClone(match.viewFor(1)) as K.Own, true);
  const r = seeded(12);
  for (let t = 0; t < 900; t++) {
    // Every so often two change places or another is chosen, quicker than an answer comes back.
    let move = 0;
    if (t % 5 === 0 && t < 800) {
      const from = Math.floor(r() * SLOTS);
      const to = Math.floor(r() * SLOTS);
      move = K.moving(from, to);
      row = swapped(row, from, to);
      swaps++;
    }
    ahead.tick(
      match.world,
      K.tidy({ ...K.IDLE, b: K.holding(t % 40 < 20 ? G.RIFLE : G.SNIPER) | move, fwd: 1, yaw: t / 300 }),
      true,
      1,
    );
    if (shown() !== row.join()) wrong++;
    const run = ahead.take();
    if (run) up.push({ at: t + LAG, run });
    while (up[0]?.at <= t) match.input(1, structuredClone(up.shift()!.run) as never);
    match.tick();
    if (t % 2 === 0) down.push({ at: t + LAG, own: structuredClone(match.viewFor(1)) as K.Own });
    while (down[0]?.at <= t) {
      ahead.snap(match.world, down.shift()!.own, true);
      if (shown() !== row.join()) wrong++;
      if (ahead.me!.gun !== (t % 40 < 20 ? G.RIFLE : G.SNIPER)) guess++;
    }
  }
  assert.ok(swaps > 100);
  assert.equal(wrong, 0);
  assert.equal(guess, 0);
  assert.deepEqual(b.slots, row);
});
test(
  'robots carry about as many guns as they ever did, and a kind of thing or two, which they use',
  { timeout: 120_000 },
  () => {
    const { m: match, go } = alone({ fill: 2 }, true);
    const most = { guns: 0, kinds: 0 };
    let two = 0;
    let out = 0;
    for (let s = 0; s < 150; s++) {
      go(1);
      out = Math.max(out, match.view().props.length);
      for (const p of match.players) {
        if (isRobot(p.id) && p.alive) {
          const n = p.weapon.bag!.length;
          const k = kindsOf(p);
          most.guns = Math.max(most.guns, n);
          most.kinds = Math.max(most.kinds, k.length);
          two += +(k.length > 1);
          assert.deepEqual(
            (p.body as Jumper).slots!.filter(i => i !== null).sort(),
            [...p.weapon.bag!.map(h => h.gun), ...k.map(itemOf)].sort(),
          );
          assert.ok(!manyOf(p, 'pad'));
        }
      }
    }
    assert.deepEqual(most, ROBOT);
    assert.ok(two > 0);
    assert.ok(out > 0, 'none of them used any');
  },
);
test('where they like each to go is remembered, one to a slot', () => {
  let l = liking({}, G.RIFLE, 2);
  l = liking(l, G.SNIPER, 2);
  assert.deepEqual(l, { [G.SNIPER]: 2 });
  l = liking(l, TENT, 5);
  assert.deepEqual(likesIn(JSON.parse(JSON.stringify(l))), l);
  for (const bad of [null, 'x', [], { a: 1 }, { 3: 9 }, { 3: -1 }, { 3: 1.5 }]) assert.deepEqual(likesIn(bad), {});
  assert.deepEqual(likesIn({ 0: 1, 2: 1 }), { 0: 1 });
});
