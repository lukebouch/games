import test from 'node:test';
import assert from 'node:assert/strict';
import { TICK } from '../../shared/protocol.ts';
import { isRobot } from '../../kit/robots.ts';
import * as G from './fight/numbers.ts';
import * as K from './fight/messages.ts';
import * as P from './fight/guns.ts';
import { groundAt } from '../../engine/world.ts';
import { kindsOf, manyOf, pocket, settle } from './arms/pocket.ts';
import { bare } from './bare.ts';
import { type Jumper } from './drop.ts';
import { GUN_OF, POCKET, ROBOT, gunWith, type Kind, type Pocketed } from './gear.ts';
import { Splashdown } from './match.ts';
import * as R from './rules.ts';
import { ORDER, itemOf, kindIn } from './slots.ts';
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
    assert.equal(K.itemOf(K.tidy({ ...K.IDLE, b: K.holding(i) | K.USE })), i);
  }
});
test('the same things are always in the same slots, however they came: guns, then water balloons, smoke pots and the rest', () => {
  assert.equal(new Set(ORDER).size, ORDER.length);
  for (const k of Object.keys(POCKET) as Pocketed[]) assert.ok(ORDER.includes(itemOf(k)));
  for (const g of Object.values(GUN_OF)) assert.ok(ORDER.includes(g));
  const kinds: Kind[] = ['smoke', 'rifle', 'grenades', 'tent', 'sniper'];
  const r = seeded(5);
  for (let n = 0; n < 12; n++) {
    const { b, go, lay } = alone();
    const shuffled = kinds.map(k => [r(), k] as const).sort((a, b) => a[0] - b[0]);
    for (const [, k] of shuffled) {
      lay(k);
      go(0.2);
    }
    assert.deepEqual(b.slots, [G.RIFLE, G.SNIPER, G.PISTOL, G.GRENADE, SMOKE, TENT]);
  }
});
test('what is used up leaves no gap, a second of a kind goes on top of the first, and nothing that is worn takes a slot', () => {
  const { b, go, lay, take } = alone();
  assert.deepEqual(b.slots, [G.PISTOL, null, null, null, null, null]);
  lay('tent', 'duck', 'smock', 'boots', 'paint');
  go(1);
  lay('duck');
  go(0.2);
  assert.deepEqual(b.slots, [G.PISTOL, DUCK, TENT, null, null, null]);
  assert.equal(b.things!.duck, POCKET.duck.most);
  take(DUCK);
  for (let i = 0; i < 9 && b.things?.duck; i++) {
    go(TICK, K.USE);
    go(1);
  }
  assert.deepEqual(b.slots, [G.PISTOL, TENT, null, null, null, null]);
});

/** Somebody with every slot full. */
const full = (it: ReturnType<typeof alone>, guns: G.Gun[], things: Pocketed[]) => {
  it.guns(...guns);
  it.give(...things);
  it.go(TICK);
  assert.ok(!it.b.slots!.includes(null));
};
test('with every slot full, Q swaps what is in hand for what lies there, whichever either is', () => {
  const it = alone();
  const { b, me, go, lay, take, lies, bag, hold } = it;
  full(it, [G.RIFLE], ['duck', 'tent', 'grenades', 'smoke']);
  lay('sniper', 'pad');
  go(1);
  assert.deepEqual(lies(), ['pad', 'sniper'], 'nothing is swapped by walking over it');
  lay('sniper');
  take(G.RIFLE);
  go(TICK, K.DROP);
  assert.deepEqual(lies(), ['sniper'], 'nor by G');
  // A gun for a gun, a gun for a thing, which is in hand at once, a thing for a gun, and a thing for a thing.
  go(TICK, K.TOSS);
  assert.deepEqual(b.slots, [G.SNIPER, G.PISTOL, G.GRENADE, SMOKE, DUCK, TENT]);
  assert.deepEqual(lies(), ['rifle']);
  assert.equal(me.weapon.gun, G.SNIPER);
  lay('machine');
  take(TENT);
  go(TICK, K.TOSS);
  assert.deepEqual(b.slots, [G.MACHINE, G.SNIPER, G.PISTOL, G.GRENADE, SMOKE, DUCK]);
  assert.deepEqual(lies(), ['tent']);
  assert.equal(me.weapon.gun, G.MACHINE);
  hold(G.MACHINE);
  go(0.3);
  lay('pad');
  go(TICK, K.TOSS);
  assert.deepEqual(b.slots, [G.SNIPER, G.PISTOL, G.GRENADE, SMOKE, DUCK, PAD]);
  assert.deepEqual(lies(), ['machine']);
  assert.ok(bag().includes(me.weapon.gun));
  assert.equal(bag().length, 2);
  lay('sprinkler');
  take(G.GRENADE);
  go(TICK, K.TOSS);
  assert.deepEqual(b.slots, [G.SNIPER, G.PISTOL, SMOKE, DUCK, PAD, RAIN]);
  assert.deepEqual(
    it.m.finds.dropped.map(d => [d.kind, d.n]),
    [['grenades', 1]],
  );
  assert.equal(me.grenades, 0);
});
test('nobody is ever left without a gun', () => {
  const it = alone();
  const { b, go, lay, take, lies, bag } = it;
  lay();
  go(TICK, K.TOSS);
  assert.deepEqual(lies(), []);
  assert.deepEqual(bag(), [G.PISTOL]);
  full(it, [], ['duck', 'tent', 'grenades', 'smoke', 'pad']);
  const had = b.slots;
  lay('sprinkler');
  take(G.PISTOL);
  go(TICK, K.TOSS);
  assert.deepEqual(lies(), ['sprinkler'], 'their only gun stays');
  assert.deepEqual(b.slots, had);
  lay('rifle');
  go(TICK, K.TOSS);
  assert.deepEqual(bag(), [G.RIFLE], 'though it goes for another');
  assert.equal(b.slots![0], G.RIFLE);
  lay('sprinkler');
  take(DUCK);
  go(TICK, K.TOSS);
  assert.deepEqual(b.slots, [G.RIFLE, G.GRENADE, SMOKE, PAD, TENT, RAIN]);
});
test('with nothing there Q puts down all there is of what is in hand, which is theirs again only once they have walked away and back', () => {
  const { m, me, b, go, give, guns, lay, take, lies, bag } = alone();
  lay();
  guns(G.RIFLE);
  give('duck');
  pocket(me, 'duck', 3);
  take(DUCK);
  go(TICK, K.TOSS);
  assert.deepEqual(
    m.finds.dropped.map(d => [d.kind, d.n]),
    [['duck', 3]],
  );
  assert.deepEqual(b.slots, [G.RIFLE, G.PISTOL, null, null, null, null]);
  go(TICK, K.TOSS);
  assert.deepEqual(lies(), ['duck'], 'a press from before they heard of it puts nothing else down');
  take(G.RIFLE);
  go(TICK, K.TOSS);
  assert.deepEqual(lies(), ['duck', 'rifle']);
  assert.deepEqual(bag(), [G.PISTOL]);
  go(1);
  assert.deepEqual(lies(), ['duck', 'rifle'], 'and it stays there');
  const { x, z } = b;
  const stand = (x: number) => {
    Object.assign(b, { x, z, y: groundAt(m.world, x, z) + 0.02, vx: 0, vy: 0, vz: 0 });
    go(0.5);
  };
  stand(x + 5);
  stand(x);
  assert.deepEqual(lies(), []);
  assert.equal(b.things!.duck, 3);
  assert.deepEqual(b.slots, [G.RIFLE, G.PISTOL, DUCK, null, null, null]);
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
  for (const k of ['climbers', 'boots', 'radar', 'scuba', 'fins', 'jets', 'hook', 'bush'] as const) b[k] = true;
  const most = pace();
  assert.ok(most < laden && laden < bareFeet);
  assert.ok(most >= bareFeet * 0.8 - 1e-9, `${most} ${bareFeet}`);
});

test(
  'robots carry about as many guns as they ever did, and a kind of thing or two, which they use',
  { timeout: 120_000 },
  t => {
    // The fights in this seeded match depend on which paths finish each tick. Give the robots
    // the same search budget on a busy machine as on an idle one.
    t.mock.method(performance, 'now', () => 0);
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
