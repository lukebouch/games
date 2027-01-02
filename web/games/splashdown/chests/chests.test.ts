import { test } from 'node:test';
import assert from 'node:assert/strict';
import level from '../levels/island.json' with { type: 'json' };
import { Kit } from '../../../engine/kit.ts';
import { buildLevel } from '../level.ts';
import { type Level } from '../../../engine/level.ts';
import { pieceOf } from '../pieces/index.ts';
import { fits } from '../../../engine/body.ts';
import { cast, groundAt, wadeDepth, type World } from '../../../engine/world.ts';
import * as K from '../fight/messages.ts';
import { isRobot } from '../../../kit/robots.ts';
import { TICK } from '../../../shared/protocol.ts';
import { GUN_OF, KINDS, isGold, type Kind } from '../gear.ts';
import { Splashdown } from '../match.ts';
import { KNOWN } from '../stock.ts';
import { DAYS, NONE } from '../twists/days.ts';
import * as R from '../rules.ts';
import type { Jumper } from '../jumper.ts';
import { EMPTIED } from './chests.ts';
import { HOP, hoard, isAt, marksOf, sink, spotsFor } from './hoard.ts';

const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let n = Math.imul(seed ^ (seed >>> 15), seed | 1);
  n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
};
/** A field with a pond 6 m deep at the east end, and whatever `f` puts on it. */
function yard(f: (k: Kit) => void): World {
  const k = new Kit({ name: 'yard', w: 80, d: 40 });
  k.dig(16, -14, 38, 14, -6);
  k.water(16, -14, 38, 14, -0.6);
  k.waters[0].deep = true;
  k.zone(-30, 0, -14, 3, 3);
  f(k);
  return k.done();
}
const put = (k: Kit, id: string, x: number, z: number, set = {}, turn = 0) =>
  k.placed(x, k.surface(x, z), z, turn, () => pieceOf(id).build(k, set));

test('what hops out of a chest lands in the clear, by it and apart, wherever it stands', () => {
  const w = yard(k => {
    put(k, 'pirate-chest', -20, 0);
    put(k, 'pirate-chest', -10, 0, {}, 1);
    put(k, 'pirate-chest', 30, 0);
    put(k, 'pirate-chest', 15, 0, {}, 3);
    // One in a corner, one in a passage a metre and a half wide, and one on a ledge.
    put(k, 'pirate-chest', 0, 10, {}, 0);
    k.box(6, 3, 0.4, '#888', 0, 0, 9.3);
    k.box(0.4, 3, 6, '#888', 1.1, 0, 12);
    put(k, 'pirate-chest', -30, 0);
    k.box(0.4, 3, 12, '#888', -31, 0, 4);
    k.box(0.4, 3, 12, '#888', -29, 0, 4);
    k.box(4, 3, 4, '#888', 25, -6, 8);
    k.placed(25, -3, 8, 0, () => pieceOf('pirate-chest').build(k));
    for (const [i, look] of ['jungle', 'ice', 'desert'].entries()) put(k, 'hidden-shrine', -30 + i * 12, -12, { look });
    put(k, 'castaway-camp', 6, -10);
  });
  const all = marksOf(w, 'chest');
  assert.equal(all.length, 11);
  for (const c of all) {
    const nowhere = { x: 1e3, y: 0, z: 0 };
    const l = spotsFor(w, c, 3, nowhere);
    const under = wadeDepth(w, c.x, c.y + 0.5, c.z) > 0;
    assert.ok(!l.some(p => p.x === 1e3), `nowhere to land by the chest at ${c.x}, ${c.z}`);
    for (const [i, p] of l.entries()) {
      assert.ok(fits(w, p.x, p.y + 0.02, p.z), 'there is room to stand');
      assert.ok(cast(w, p.x, p.y + 0.1, p.z, 0, -1, 0, 0.2), 'on a floor');
      assert.ok(Math.hypot(p.x - c.x, p.z - c.z) < 4.6 && Math.abs(p.y - c.y) < 2.6, 'near it');
      if (!under) assert.ok(wadeDepth(w, p.x, p.y, p.z) < 1.15, 'not in deep water');
      for (const q of l.slice(i + 1)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 1.2, 'apart');
    }
  }
});
test('a chest is not reached through a wall', () => {
  const w = yard(k => {
    put(k, 'pirate-chest', 0, 0);
    k.box(6, 3, 0.2, '#888', 0, 0, -0.55);
  });
  const [c] = marksOf(w, 'chest');
  const at = (z: number) => isAt(w, c, { x: 0, y: 0, z, ground: true } as never, 0.35);
  assert.ok(at(0.75));
  assert.ok(!at(1.4));
  assert.ok(!at(-0.98));
});
test('a wooden chest has a gun or gear and paint, a gilded one the best there is, and a drowned one what a diver needs', () => {
  const many = (gilded: boolean, under: boolean) => {
    const rnd = seeded(4);
    return Array.from({ length: 3000 }, () => hoard(gilded, under, rnd));
  };
  const has = (l: Kind[][], k: Kind) => l.filter(q => q.includes(k)).length / l.length;
  for (const l of many(false, false)) {
    assert.ok(l.length > 1 && l.length < 4);
    assert.ok(l.includes('paint') && l[0] !== 'paint');
  }
  for (const l of many(true, false)) {
    assert.equal(l.length, 3);
    assert.ok(isGold(l[0]));
    assert.ok(l.slice(1).every(k => ['climbers', 'jets', 'scuba', 'hook', 'rpg', 'smock'].includes(k)));
    assert.notEqual(l[1], l[2]);
  }
  assert.ok(has(many(false, true), 'scuba') > has(many(false, false), 'scuba') * 3);
});
test('what lies under water is richer and helps a diver, and there is always something', () => {
  const w = yard(k => {
    for (let i = 0; i < 400; i++) k.mark('loot', 18 + (i % 18), -6, -12 + Math.floor(i / 20));
    for (let i = 0; i < 400; i++) k.mark('loot', -30 + (i % 30), 9, -12 + Math.floor(i / 30));
  });
  const l = sink(w, seeded(2)).map(n => KINDS[n - 1]);
  const wet = l.slice(0, 400);
  const high = l.slice(400);
  const share = (q: Kind[], ...ks: Kind[]) => q.filter(k => ks.includes(k)).length / q.length;
  assert.equal(l.length, 800);
  assert.ok(!l.includes(undefined as never));
  assert.ok(share(wet, 'scuba', 'fins') > 0.15);
  assert.equal(share(high, 'scuba', 'fins'), 0);
  assert.ok(share(wet, 'paint') < 0.15);
  const guns = l.filter(k => GUN_OF[k] !== undefined).length / l.length;
  assert.ok(guns > 0.3 && guns < 0.5, `${guns}`);
});

// ---- On the island
const extra = [
  { piece: 'pirate-chest', x: 8, z: -8 },
  { piece: 'pirate-chest', x: 12, z: -8, set: { look: 'gilded' } },
  { piece: 'mark', x: 4, z: -8, set: { kind: 'loot' } },
  { piece: 'pirate-chest', x: 200, z: 67 },
  { piece: 'mark', x: 190, z: 67, set: { kind: 'loot' } },
];
const world = buildLevel({ ...level, pieces: [...level.pieces, ...extra] } as unknown as Level);
const [wooden, gilded] = [
  [8, -8],
  [12, -8],
].map(([x, z]) => marksOf(world, 'chest').findIndex(c => c.x === x && c.z === z));
/** People down on the island by themselves. */
function landed(people = 2, seed = 3, twist = NONE) {
  const all = Array.from({ length: people }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, color: i, connected: true }));
  const ctx = {
    settings: { ...R.defaults(), fill: 0, twist, ...(people > 1 ? { party: R.SOLO } : {}) },
    players: () => all,
    music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
  } as never;
  const m = new Splashdown(ctx, seeded(seed), world);
  const seq = new Map<number, number>();
  const go = (seconds: number, k: Partial<K.Control> = {}) => {
    for (let i = 0; i < seconds / TICK; i++) {
      for (const p of all) {
        const n = (seq.get(p.id) ?? 0) + 1;
        seq.set(p.id, n);
        m.input(p.id, { a: 'run', k: [K.pack(n, K.tidy({ ...K.IDLE, ...(p.id === 1 ? k : {}) }))] } as never);
      }
      m.tick();
    }
  };
  const body = (id: number) => m.find(id)!.body as Jumper;
  for (let i = 0; i < 400 && all.some(p => body(p.id).aboard || body(p.id).air); i++) go(0.5, { pitch: -1 });
  const stand = (id: number, x: number, z: number) =>
    Object.assign(body(id), { x, z, y: groundAt(world, x, z), vx: 0, vy: 0, vz: 0 });
  stand(1, 0, -8);
  if (people > 1) stand(2, 2, -4);
  m.finds.loot.fill(0);
  m.finds.dropped = [];
  return { m, go, body, stand };
}
test('walking up to a chest opens it, once and for everyone, and what was in it can be picked up when it has landed', () => {
  // What the shows leave lying elsewhere on the island is no part of this.
  const { m, go, body, stand } = landed();
  const by = () => m.finds.dropped.filter(d => Math.hypot(d.p[0] - 8, d.p[2] + 8) < 12).length;
  stand(1, 8, -4.5);
  go(0.2);
  assert.equal(m.view().chests[wooden], 0);
  go(1, { fwd: 1, yaw: 0 });
  assert.ok(body(1).z > -7.4, 'it is solid');
  assert.equal(m.view().chests[wooden], 1);
  stand(1, 0, -4);
  const v = m.view();
  const out = v.hops.length / HOP;
  assert.ok(out >= 2 && v.hops.every(Number.isFinite));
  assert.equal(by(), 0, 'not while it is in the air');
  go(EMPTIED);
  assert.equal(m.view().hops.length, 0);
  assert.equal(by(), out);
  m.finds.dropped = [];
  stand(2, 8, -7.2);
  go(1);
  assert.equal(by() + m.view().hops.length, 0, 'it is empty for the next');
});
// Visiting shows can leave things lying on other parts of the island while the chest empties.
const byGilded = (m: Splashdown) => m.finds.dropped.filter(d => Math.hypot(d.p[0] - 12, d.p[2] + 8) < 12);

test('a gilded chest stays shut without a key, keeps the key that opens it, and gives a golden gun', () => {
  const { m, go, body, stand } = landed();
  stand(1, 12, -7.2);
  go(1, { b: K.DROP });
  assert.equal(m.view().chests[gilded], 0);
  body(1).key = true;
  stand(1, 12, -7.2);
  go(0.2);
  assert.equal(m.view().chests[gilded], 1);
  assert.ok(!body(1).key);
  stand(1, 0, -4);
  go(EMPTIED + 0.1);
  const by = byGilded(m);
  assert.equal(by.length, 3);
  assert.ok(by.some(d => isGold(d.kind)));
});
test('G opens a chest from a step away, and does not swap a gun lying behind them', () => {
  const { m, go, body, stand } = landed();
  const p = m.find(1)!;
  stand(1, 8, -6.2);
  go(0.2);
  assert.equal(m.view().chests[wooden], 0);
  p.weapon.bag = undefined;
  m.finds.dropped = [{ id: 1, kind: 'rpg', p: [body(1).x, body(1).y, body(1).z + 1] }];
  const gun = p.weapon.gun;
  stand(1, 8, -6.2);
  go(TICK, { b: K.DROP });
  assert.equal(m.view().chests[wooden], 1);
  assert.equal(p.weapon.gun, gun);
});
test('a find of the sea bed is taken like any other, but no robot goes after one', () => {
  const { m, go, body, stand } = landed(1);
  const i = marksOf(world, 'loot').findIndex(c => c.x === 4 && c.z === -8);
  const lie = () => m.parts.flatMap(q => (q.lies ? [...q.lies()] : [])).find(f => f.p[0] === 4 && f.p[2] === -8)!;
  assert.ok(m.view().sunk[i] > 0);
  assert.ok(lie().far);
  const wants = m.finds as unknown as { wants(p: unknown, f: unknown): boolean };
  const bot = { ...m.find(1)!, id: -5 };
  assert.ok(isRobot(bot.id));
  assert.equal(wants.wants(bot, { kind: 'smock', n: 0, far: true }), false);
  assert.equal(wants.wants(bot, { kind: 'smock', n: 0 }), true);
  stand(1, 4, -8);
  go(0.3);
  assert.equal(m.view().sunk[i], 0);
  assert.ok(body(1).ground);
});
test('there is a key for each gilded chest, and none in the place of what somewhere is known for', () => {
  const keys = (l: number[]) => l.filter(n => KINDS[n - 1] === 'key').length;
  const want = marksOf(world, 'chest').filter(c => c.is === 'gilded').length;
  for (const [seed, twist] of [[1, NONE], [2, NONE], [3, NONE], ...DAYS.map((_, i) => [4, i])]) {
    const ctx = {
      settings: { ...R.defaults(), fill: 0, twist },
      players: () => [{ id: 1, name: 'P', color: 0, connected: true }],
      music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
    } as never;
    const m = new Splashdown(ctx, seeded(seed), world);
    assert.equal(keys(m.finds.loot), want);
    if (twist === NONE) {
      for (const { n, kinds } of Object.values(KNOWN))
        assert.ok(m.finds.loot.filter(k => k && kinds.includes(KINDS[k - 1])).length >= n);
    }
  }
});
test('on a day when every gun is a sniper or a pistol, so are those in chests and on the sea bed', () => {
  const { m, go, body, stand } = landed(
    1,
    3,
    DAYS.findIndex(d => d.name === 'Sharpshooters’ Day'),
  );
  const seen: Kind[] = m.parts.flatMap(q => (q.lies ? [...q.lies()] : [])).map(f => f.kind);
  body(1).key = true;
  stand(1, 12, -7.2);
  go(0.2);
  stand(1, 0, -4);
  go(EMPTIED + 0.1);
  seen.push(...m.finds.dropped.map(d => d.kind));
  assert.equal(m.view().chests[gilded], 1);
  assert.equal(byGilded(m).length, 3);
  assert.ok(
    seen.every(k => GUN_OF[k] === undefined || /sniper|pistol/i.test(k)),
    seen.join(),
  );
});
test('a diver opens a chest on the sea bed, swimming at it or along the bottom, and takes what was in it and what lies there', () => {
  const sunken = marksOf(world, 'chest').findIndex(c => c.x === 200 && c.z === 67);
  const c = marksOf(world, 'chest')[sunken];
  const lying = marksOf(world, 'loot').findIndex(q => q.x === 190 && q.z === 67);
  assert.ok(c.y < -8, `${c.y}`);
  const dive = (x: number, y: number, z: number) => {
    const it = landed(1);
    const b = it.body(1);
    delete b.air;
    Object.assign(b, { x, y, z, vx: 0, vy: 0, vz: 0, ground: false, crouch: true, swim: { under: true, t: 0 } });
    return it;
  };
  for (const [name, y, z, k] of [
    ['down at it', c.y + 7, 75, { fwd: 1, yaw: 0, pitch: -0.72 }],
    ['along the bottom', c.y + 0.3, 72, { fwd: 1, yaw: 0, pitch: -0.1 }],
    ['down on top of it', c.y + 5, 67, { b: K.CROUCH }],
  ] as const) {
    const { m, go } = dive(200, y, z);
    go(5, k);
    assert.equal(m.view().chests[sunken], 1, name);
  }
  const { m, go, body } = dive(200, c.y + 0.3, 72);
  go(4, { fwd: 1, yaw: 0, pitch: -0.1 });
  assert.ok(body(1).swim);
  const passing = m.viewFor(1).got;
  go(4, { fwd: -1, yaw: 0, pitch: -0.1 });
  assert.ok(passing ?? m.viewFor(1).got, 'and took something of it, going over it or on the way back');
  const other = dive(190, c.y + 6, 67);
  go(0);
  other.go(4, { b: K.CROUCH });
  assert.equal(other.m.view().sunk[lying], 0, 'and what lies on the bed');
});
