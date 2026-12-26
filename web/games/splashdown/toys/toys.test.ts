import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dice } from '../../../kit/testing/match.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Placed } from '../../../engine/level.ts';
import type { Player } from '../fight/players.ts';
import { IDLE, tidy } from '../fight/messages.ts';
import { fits, newBody, newWeapon, type Weapon } from '../fight/guns.ts';
import { PISTOL } from '../fight/numbers.ts';
import { groundAt, indexWorld, overlaps, waterAt, type World } from '../../../engine/world.ts';
import { step } from '../drop.ts';
import type { Kind as Find } from '../gear.ts';
import { island } from '../island.ts';
import level from '../levels/island.json' with { type: 'json' };
import type { Jumper } from '../jumper.ts';
import type { Host } from '../parts.ts';
import { deal, withTown } from '../visitors/town.ts';
import { GOOD } from './kinds/big/loot.ts';
import { placeAll } from './place.ts';
import { KINDS } from './table.ts';
import { Field, furnish, holdsOf, newToy, out, settle, type Kind, type Toy } from './toy.ts';
import { scoutToys, toys } from './toys.ts';

const flat = () =>
  indexWorld({
    name: '',
    w: 64,
    d: 64,
    terrain: { h: new Float64Array(64 * 64), cap: Array(64 * 64).fill('#8fcb57'), w: 64, d: 64 },
    boxes: [],
    ladders: [],
    water: [],
    lamps: [],
    flags: [],
    palette: { azimuth: 0, elevation: 45 },
  } as never);
const kind = (name: string) => KINDS.find(k => k.name === name)!;
const someone = (id: number, x = 0, z = 20) =>
  ({
    id,
    team: -1,
    alive: true,
    away: false,
    yaw: 0,
    body: { ...newBody(x, 0, z), ground: true },
  }) as unknown as Player;
/**
 * A match with nothing in it but these toys and people. `luck` is what every roll comes to, or a seed's worth of them.
 */
function yard(
  stand: { k: Kind; x?: number; z?: number; is?: number }[],
  {
    people = [someone(1)],
    luck = dice(3),
    world = flat(),
  }: { people?: Player[]; luck?: () => number; world?: World } = {},
) {
  const laid: { kind: Find; at: readonly [number, number, number] }[] = [];
  const disarmed: number[] = [];
  const h = {
    world,
    teams: false,
    players: people,
    rnd: luck,
    ticks: 100,
    played: 0,
    left: 300,
    lying: [],
    inside: () => true,
    find: (id: number) => people.find(p => p.id === id),
    wants: () => false,
    did() {},
    disarm: (p: Player): { kind: Find; n: number } | null => {
      disarmed.push(p.id);
      return { kind: 'rifle', n: 9 };
    },
    drown() {},
    lay(k: Find, at: readonly [number, number, number]) {
      laid.push({ kind: k, at });
      return laid.length;
    },
  };
  const part = toys(
    h as unknown as Host,
    KINDS,
    stand.map(({ k, x = 0, z = 0, is = 0 }, i) => newToy(i, k, { x, y: 0, z }, 0, is)),
  );
  return {
    h,
    laid,
    disarmed,
    part,
    all: part.toys,
    by: people[0],
    wait(seconds: number) {
      for (let i = 0; i < seconds / TICK; i++) {
        h.ticks++;
        part.tick!();
      }
    },
    /**
     * A ball at the middle of one of its holds, from in front of it. Null if it met nothing, or there is nothing left
     * to meet.
     */
    splat(t: Toy, on = 0, by = people[0]) {
      const q = holdsOf(t, h.ticks * TICK)[on];
      if (!q || !q[3]) return null;
      const p = out(t, q[0], q[1], q[2] + q[5] / 2 + 0.5);
      const to = out(t, q[0], q[1], q[2]);
      const way = [p.x, p.y, p.z, to.x - p.x, to.y - p.y, to.z - p.z] as const;
      const f = part.blocks!(...way);
      if (f !== null) part.hit!(by, [p.x, p.y, p.z]);
      return f;
    },
  };
}

test('the island has plenty to splat, of many kinds, and never all in the same places', () => {
  const world = { ...island() };
  const before = new Set<string>();
  for (const seed of [1, 2, 3]) {
    const { all } = yard([], { world, luck: dice(seed) });
    const l = all.length ? all : toys({ world, players: [], rnd: dice(seed), ticks: 0 } as unknown as Host).toys;
    const loose = l.filter(t => !t.k.where[0].on);
    assert.ok(loose.length >= 90, `only ${loose.length}`);
    assert.ok(new Set(l.map(t => t.k)).size >= 30);
    // They are chosen from what one survey found, so a few turn up where one was before.
    const spots = loose.map(t => `${t.k.name} ${t.x} ${t.z}`);
    const again = spots.filter(s => before.has(s)).length;
    assert.ok(again < loose.length * 0.4, `${again} of ${loose.length} are where one was in an earlier match`);
    for (const s of spots) before.add(s);
  }
});
test('each stands on open, level ground or floats in the sea, clear of walls, water and roads, with room to stand before it', () => {
  const world = { ...island() };
  const l = toys({ world, players: [], rnd: dice(8), ticks: 0 } as unknown as Host).toys.filter(t => !t.k.where[0].on);
  for (const t of l) {
    const what = `${t.k.name} at ${t.x}, ${t.y}, ${t.z}`;
    const q = t.k.where[0];
    if (q.by === 'sea') {
      assert.notEqual(waterAt(world, t.x, t.y - 0.1, t.z), undefined, what);
      continue;
    }
    const y = t.y - (q.hung ?? 0);
    assert.ok(Math.abs(groundAt(world, t.x, t.z) - y) < 1e-6, what);
    assert.equal(waterAt(world, t.x, y + 0.05, t.z), undefined, what);
    assert.ok(
      !['#666b76', '#f0c94a'].includes(
        world.terrain.cap[Math.floor(t.z + world.d / 2) * world.w + Math.floor(t.x + world.w / 2)],
      ),
      what,
    );
    for (const [x, z, r, tall] of t.rounds)
      assert.ok(!overlaps(world, x - r * 0.7, y + 0.05, z - r * 0.7, x + r * 0.7, y + tall, z + r * 0.7), what);
    if (!q.hung)
      assert.ok(
        [0.1, 0.8, 1.4].some(more =>
          fits(
            world,
            t.x + Math.sin(t.yaw) * (q.room + 0.5 + more),
            y + 0.05,
            t.z + Math.cos(t.yaw) * (q.room + 0.5 + more),
          ),
        ),
        what,
      );
    for (const o of l) assert.ok(o === t || Math.hypot(o.x - t.x, o.z - t.z) > 5, what);
  }
});
test('they keep clear of whoever is visiting the island, and choosing where they go holds no match up', () => {
  const plain = island();
  const slow: number[] = [];
  while (!scoutToys(plain, 50));
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const world = withTown(plain, deal(dice(seed)));
    const from = performance.now();
    const l = placeAll(KINDS, world, [], dice(seed));
    slow.push(performance.now() - from);
    for (const t of l) {
      for (const [x, z, r, tall] of t.rounds)
        assert.ok(
          !overlaps(world, x - r * 0.7, t.y + 0.05, z - r * 0.7, x + r * 0.7, t.y + tall, z + r * 0.7),
          `${t.k.name} at ${t.x}, ${t.z}`,
        );
    }
  }
  // Far more than it takes, as other tests run at the same time, and far less than looking for the places does.
  assert.ok(slow.sort((a, b) => a - b)[2] < 10, `${slow[2]} ms`);
});
test('every one stops a ball, and says when it was splatted, by whom and where', () => {
  for (const k of KINDS) {
    const it = yard([{ k, is: k.where[0].hung ? 16 : 0 }]);
    const [t] = it.all;
    const at = it.h.ticks;
    assert.notEqual(it.splat(t), null, k.name);
    const [, when, by, on] = it.part.view().toyed!;
    assert.equal(when, at, k.name);
    assert.equal(by, 1, k.name);
    assert.equal(typeof on, 'number');
  }
});
test('nothing comes of splatting one again before it is ready, and it is ready again soon', () => {
  const it = yard([{ k: kind('bell') }]);
  const [t] = it.all;
  it.splat(t);
  it.splat(t);
  assert.equal(t.n, 1);
  it.wait(1);
  it.splat(t);
  assert.equal(t.n, 2);
});
test('what one gives it gives once, where someone can walk up and take it', () => {
  for (const k of KINDS.filter(k => k.gives)) {
    const it = yard([{ k, is: k.where[0].hung ? 16 : 0 }], { luck: () => 0 });
    const [t] = it.all;
    for (let i = 0; i < 12; i++) {
      it.splat(t);
      it.wait(11);
    }
    const of = it.laid.length;
    assert.ok(of >= 1, k.name);
    if (!k.does) assert.equal(of, 1, k.name);
    for (const {
      at: [x, y, z],
    } of it.laid) {
      assert.ok(fits(it.h.world, x, y + 0.02, z), k.name);
      assert.ok(
        t.rounds.every(([a, b, r]) => Math.hypot(x - a, z - b) > r),
        k.name,
      );
    }
    for (let i = 0; i < 12; i++) {
      it.splat(t);
      it.wait(11);
    }
    assert.equal(it.laid.length, of, k.name);
  }
});
test('a grenade sets off everything it reaches', () => {
  const it = yard([{ k: kind('bell') }, { k: kind('gumball machine'), x: 3 }, { k: kind('bell'), x: 25 }]);
  it.part.boom!(it.by, [1.5, 0.3, 1.5], 5);
  assert.deepEqual(
    it.all.map(t => t.n),
    [1, 1, 0],
  );
});
test('a gnome gets up and goes, but only while nobody has their eye on it', () => {
  const k = kind('gnome');
  const here = (t: Toy) => [t.x, t.z];
  const seen = yard([{ k }], { people: [someone(1, 0, 12)] });
  seen.splat(seen.all[0]);
  seen.wait(60);
  assert.deepEqual(here(seen.all[0]), [0, 0]);
  // Looking the other way.
  const p = someone(1, 0, 12);
  p.yaw = Math.PI;
  const it = yard([{ k }], { people: [p] });
  const was = it.part.view().toys;
  it.splat(it.all[0]);
  it.wait(60);
  assert.notDeepEqual(here(it.all[0]), [0, 0]);
  assert.notDeepEqual(it.part.view().toys, was);
  const [t] = it.all;
  assert.ok(Math.hypot(t.x, t.z) < 60);
  assert.notEqual(it.splat(t), null, 'and it can be splatted where it has got to');
});
test('a splatted phone makes another ring, and whoever answers that gets something', () => {
  const k = kind('phone box');
  const it = yard([
    { k, x: -10 },
    { k, x: 10 },
  ]);
  const [a, b] = it.all;
  it.splat(a);
  it.wait(2);
  assert.equal(b.n, 1);
  assert.equal(it.laid.length, 0);
  it.splat(b);
  assert.equal(it.laid.length, 1);
  assert.ok(it.laid[0].at[0] > 5);
  it.wait(20);
  it.splat(b);
  it.wait(20);
  it.splat(a);
  assert.equal(it.laid.length, 1, 'too late to answer');
});
test('bees go for whoever is nearest, not whoever woke them', () => {
  const it = yard([{ k: kind('beehive') }], { people: [someone(1, 0, 22), someone(2, 3, 4)] });
  it.splat(it.all[0]);
  assert.equal(it.all[0].on, 2);
});

// ---- The bigger things
const finds = (it: ReturnType<typeof yard>) => it.laid.map(l => l.kind);
test('the gallery pays for all nine ducks in one go, and puts them up again for whoever is too slow', () => {
  const it = yard([{ k: kind('shooting gallery') }]);
  const [t] = it.all;
  for (let i = 0; i < 8; i++) {
    it.splat(t, i);
    it.wait(0.2);
  }
  it.wait(17);
  assert.equal(t.n, 0);
  assert.deepEqual(finds(it), []);
  for (let i = 0; i < 9; i++) {
    it.splat(t, i);
    it.wait(0.2);
  }
  const first = it.laid.length;
  assert.ok(first >= 2);
  assert.ok(it.laid.some(l => GOOD.includes(l.kind)));
  it.wait(10);
  for (let i = 0; i < 9; i++) {
    it.splat(t, i);
    it.wait(0.2);
  }
  assert.equal(it.laid.length, first + 1, 'less for doing it again');
});
test('the striker rings only for whoever times it', () => {
  const it = yard([{ k: kind('high striker') }]);
  const [t] = it.all;
  const got = new Set<number>();
  for (let i = 0; i < 24; i++) {
    it.splat(t);
    got.add(t.on);
    const good = it.laid.some(l => GOOD.includes(l.kind));
    it.wait(0.7);
    if (t.on < 10)
      assert.equal(
        it.laid.some(l => GOOD.includes(l.kind)),
        good,
      );
    it.wait(1.63);
  }
  assert.ok(got.has(10) && got.size > 4, [...got].join());
  assert.equal(it.laid.filter(l => GOOD.includes(l.kind)).length, 1);
});
test('the dish shows whoever set it going where everyone is, for a while', () => {
  const it = yard([{ k: kind('dish') }], { people: [someone(1), someone(2)] });
  it.splat(it.all[0]);
  assert.ok(it.part.own!(1).sweep! > it.h.ticks);
  assert.equal(it.part.own!(2).sweep, undefined);
  it.wait(9);
  assert.equal(it.part.own!(1).sweep, undefined);
});
test('the lighthouse shows whom its beam goes over, and nobody else', () => {
  const it = yard([{ k: kind('lighthouse lens') }], {
    people: [someone(1, 0, 30), someone(2, 20, 20), someone(3, 900, 900)],
  });
  const seen = new Set<number>();
  it.splat(it.all[0]);
  for (let i = 0; i < 40; i++) {
    it.wait(0.25);
    for (const id of it.part.own!(1).spied ?? []) seen.add(id);
    assert.equal(it.part.own!(2).spied, undefined);
  }
  assert.deepEqual([...seen], [2]);
  it.wait(20);
  assert.equal(it.part.own!(1).spied, undefined);
});
test('the water tower knocks the gun from the hands of whoever is under it', () => {
  const it = yard([{ k: kind('water tower') }], { people: [someone(1, 0, 20), someone(2, 1, 1), someone(3, 0, 9)] });
  const [t] = it.all;
  for (let i = 0; i < 3; i++) {
    it.splat(t);
    it.wait(0.5);
  }
  assert.deepEqual(it.disarmed, []);
  it.splat(t);
  assert.equal(it.splat(t), null, 'there is nothing left in it');
  it.wait(1);
  assert.deepEqual(it.disarmed, [2]);
  it.wait(80);
  assert.equal(t.n, 0, 'and it fills up again');
});
test('it is splatted on its tank, however long the legs of the tower are, and soaks whoever is on the ground beneath', () => {
  const world = { ...island() };
  const all = placeAll(KINDS, world, level.pieces as Placed[], dice(4));
  const t = all.find(t => t.k.name === 'water tower')!;
  const [q] = holdsOf(t, 0);
  const near = [0.4, -0.4].flatMap(d =>
    [q[1] - q[4] / 2 + 0.3, q[1] + q[4] / 2 - 0.3].map(y =>
      overlaps(world, t.x + d, t.y + y, t.z - 1.5, t.x + d + 0.1, t.y + y + 0.1, t.z + 1.5),
    ),
  );
  assert.equal(t.y, groundAt(world, t.x, t.z));
  assert.ok(near.every(Boolean));
  assert.ok(
    !overlaps(world, t.x - 1, t.y + 0.3, t.z - 1, t.x + 1, t.y + q[1] - q[4] / 2 - 0.4, t.z + 1),
    'nothing but legs under it',
  );
});
test('a rockfall comes down once, on whoever is under it, and something with it', () => {
  const it = yard([{ k: kind('rockfall') }], { people: [someone(1, 0, 20), someone(2, 0, 1.5)] });
  const [t] = it.all;
  it.splat(t, 1);
  it.wait(3);
  assert.deepEqual(it.disarmed, [2]);
  assert.ok(it.laid.length >= 2);
  assert.ok(t.rounds.length > 0);
  assert.equal(it.splat({ ...t, n: 0 } as Toy, 1), null);
});
test('a grenade among the skittles is a strike, and one ball is one skittle', () => {
  const it = yard([{ k: kind('skittles') }]);
  const [t] = it.all;
  it.splat(t, 2);
  assert.equal(t.n, 4);
  it.wait(9);
  assert.equal(t.n, 0);
  it.part.boom!(it.by, [0, 0.3, 0], 5);
  assert.equal(t.on, 20);
  assert.ok(it.laid.length >= 2);
});

// ---- The secrets
const totems = (n: number) => Array.from({ length: n }, (_, i) => ({ k: kind('totem'), x: 10 + i * 4 }));
test('the vault opens once all five totems are awake, in any order and whoever wakes them', () => {
  const it = yard([{ k: kind('vault') }, ...totems(5)], { people: [someone(1), someone(2), someone(3)] });
  const [v, ...l] = it.all;
  assert.deepEqual(
    l.map(t => t.is),
    [0, 1, 2, 3, 4],
  );
  for (const i of [3, 0, 4, 1]) {
    it.splat(l[i], 0, it.h.players[i % 2]);
    it.wait(1);
  }
  it.wait(8);
  assert.equal(it.laid.length, 0);
  assert.equal(it.part.own!(1).learnt, undefined);
  it.splat(l[2]);
  it.wait(8);
  assert.ok(finds(it).some(k => k.startsWith('gold')));
  assert.deepEqual(
    [1, 2, 3].map(id => it.part.own!(id).learnt),
    [['vault'], ['vault'], undefined],
  );
  const of = it.laid.length;
  it.splat(l[2]);
  it.splat(v);
  it.wait(8);
  assert.equal(it.laid.length, of);
});
test('a bottle puts a cross on the map of whoever walks into it, where something is buried, until it is dug up', () => {
  const people = [someone(1), someone(2, 30, 30)];
  const it = yard([{ k: kind('bottle') }, { k: kind('buried treasure'), x: 20, z: -12 }], { people });
  const [b, t] = it.all;
  it.wait(1);
  assert.equal(it.part.own!(1).cross, undefined);
  Object.assign(people[0].body, { x: 0.5, z: 0.5 });
  it.wait(1);
  assert.deepEqual(it.part.own!(1).cross, [20, -12]);
  assert.equal(it.part.own!(2).cross, undefined);
  assert.equal(it.splat(b), null, 'it is gone');
  // Whoever gets there first may have it.
  for (let i = 0; i < 4; i++) {
    it.splat(t, 0, people[1]);
    it.wait(1);
  }
  it.wait(2);
  assert.ok(it.laid.length >= 3);
  assert.equal(it.part.own!(1).cross, undefined);
  assert.deepEqual(it.part.own!(2).learnt, ['treasure']);
  assert.equal(it.splat(t), null);
});
test('the bird’s tune, played back on the chimes, is worth having, and any other is only a tune', () => {
  const it = yard([{ k: kind('chimes') }, { k: kind('chimes'), x: 12 }]);
  const [t, other] = it.all;
  const tune = [0, 1, 2, 3].map(i => Math.floor((t.is - 1) / 5 ** i) % 5);
  assert.ok(t.is > 0);
  assert.equal(other.is, 0, 'one bird is enough');
  const play = (o: Toy, l: number[]) => {
    for (const n of l) {
      it.splat(o, n);
      it.wait(0.3);
    }
    it.wait(2);
  };
  play(
    t,
    tune.map(n => (n + 1) % 5),
  );
  play(other, tune);
  assert.equal(it.laid.length, 0);
  play(t, tune);
  assert.ok(it.laid.length >= 2);
  assert.deepEqual(it.part.own!(1).learnt, ['tune']);
  const of = it.laid.length;
  play(t, tune);
  assert.equal(it.laid.length, of);
});
test('the odd door opens only while its lamp is the colour of what is painted on it', () => {
  for (const is of [0, 1, 2, 3, 4, 5]) {
    const it = yard([{ k: kind('odd door'), is }]);
    const [t] = it.all;
    assert.notEqual(t.n, is, 'never open to begin with');
    for (let i = 0; i < 6 && t.n !== is; i++) {
      it.splat(t, 1);
      it.wait(1.5);
      assert.equal(it.laid.length, 0);
      it.splat(t, 0);
      it.wait(0.5);
    }
    it.splat(t, 1);
    it.wait(1.5);
    assert.ok(it.laid.length >= 2);
    assert.deepEqual(it.part.own!(1).learnt, ['door']);
    assert.equal(it.splat(t, 1), null, 'and there is a way through');
  }
});
test('the stone heads give up what is on their table once all three can see it', () => {
  const it = yard([{ k: kind('stone heads') }]);
  const [t] = it.all;
  let turns = 0;
  for (const i of [0, 1, 2]) {
    assert.ok((t.n >> (i * 2)) & 3, 'each is looking away at first');
    while (t.n < 64 && (t.n >> (i * 2)) & 3) {
      assert.equal(it.laid.length, 0);
      it.splat(t, i);
      it.wait(0.7);
      turns++;
    }
  }
  it.wait(3);
  assert.ok(turns <= 9 && it.laid.length >= 2);
  assert.deepEqual(it.part.own!(1).learnt, ['heads']);
});
test('the wishing well keeps what is thrown in, unless it goes off', () => {
  const it = yard([{ k: kind('wishing well') }]);
  const [t] = it.all;
  it.splat(t);
  it.wait(2);
  assert.equal(it.laid.length, 0);
  it.part.boom!(it.by, [6, 0.3, 0], 5);
  it.wait(2);
  assert.equal(it.laid.length, 0, 'not from beside it');
  it.part.boom!(it.by, [0.4, 0.3, 0.2], 5);
  it.wait(2);
  assert.ok(it.laid.length >= 2);
  assert.deepEqual(it.part.own!(1).learnt, ['well']);
});
test('matches have answers of their own', () => {
  const world = { ...island() };
  const answers = Array.from({ length: 12 }, (_, i) => i + 1).map(seed => {
    const l = toys({ world, players: [], rnd: dice(seed), ticks: 0 } as unknown as Host).toys;
    const of = (name: string) => l.filter(t => t.k.name === name);
    return {
      tune: of('chimes')
        .map(t => t.is)
        .join(),
      heads: of('stone heads')[0].n,
      totems: of('totem')
        .map(t => t.x)
        .join(),
      buried: of('buried treasure')
        .map(t => t.x)
        .join(),
    };
  });
  // There are 625 tunes, so now and then two matches do have the same one.
  for (const what of ['tune', 'totems', 'buried'] as const)
    assert.ok(new Set(answers.map(a => a[what])).size >= 10, what);
});

const run = (w: World, b: Jumper, m: Weapon, yaw: number, ticks: number) => {
  for (let i = 0; i < ticks; i++) step(w, b, m, tidy({ ...IDLE, fwd: 1, yaw }), false, i);
};
test('nobody walks through the solid ones, gets inside one or is stuck on it, and a browser has them where the server does', () => {
  for (const k of KINDS.filter(k => k.solid)) {
    const world = flat();
    const twin = { ...world };
    const { all, part } = yard([{ k }], { world });
    const theirs = new Field();
    const { toys: l } = part.view();
    theirs.set([settle(newToy(0, KINDS[l![0]], { x: l![1], y: l![2], z: l![3] }, l![4], l![5]))]);
    furnish(twin, theirs);
    let past = 0;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6 + 0.05;
      const x = Math.sin(a) * 4;
      const z = Math.cos(a) * 4;
      const bodies = [world, twin].map(w => {
        const b = newBody(x, 0, z) as Jumper;
        b.ground = true;
        run(w, b, newWeapon(PISTOL), a, 110);
        return b;
      });
      const [b, c] = bodies;
      assert.deepEqual([b.x, b.y, b.z], [c.x, c.y, c.z], k.name);
      for (const [q, w, r, tall] of all[0].rounds)
        assert.ok(b.y >= tall - 0.01 || Math.hypot(b.x - q, b.z - w) > r, `${k.name} from ${i}`);
      if (b.x * Math.sin(a) + b.z * Math.cos(a) < -1) past++;
    }
    assert.ok(past >= 10, `${k.name}: only ${past} of 12 got past`);
  }
});
test('what is sent is numbers alone, and nothing new while nothing happens', () => {
  const it = yard([{ k: kind('bell') }, { k: kind('stone face'), x: 8 }], { people: [someone(1, 60, 60)] });
  const a = it.part.view();
  it.wait(3);
  const b = it.part.view();
  assert.equal(a.toys, b.toys);
  assert.equal(a.toyed, b.toyed);
  it.splat(it.all[0]);
  assert.notEqual(it.part.view().toyed, b.toyed);
  assert.equal(b.toyed![0], 0, 'and what was sent before is as it was');
});
