import { test } from 'node:test';
import assert from 'node:assert/strict';
import { finish } from '../../../kit/steps.ts';
import { isRobot } from '../../../kit/robots.ts';
import { POSE, fighter } from '../screen/models.ts';
import * as P from '../fight/guns.ts';
import { cast, overlaps } from '../../../engine/world.ts';
import { bareGround } from '../../../scripts/splashdown-island/bare.ts';
import { MAPS } from '../maps.ts';
import { chartOf } from '../chart.ts';
import { level } from '../parklife/ground.ts';
import { canopy } from '../chute.ts';
import { island } from '../island.ts';
import type { Jumper } from '../jumper.ts';
import { Splashdown } from '../match.ts';
import { LOOT } from '../places.ts';
import * as R from '../rules.ts';
import { NONE } from '../twists/days.ts';
import { CLOTHS } from './canopies.ts';
import { dressed } from './clothes.ts';
import type { State } from './look.ts';
import { LAID, REACH, lookOf } from './deal.ts';
import { RARE, setOut } from './homes.ts';
import { COMMON, HATS, hatNamed, hatOf } from './hats.ts';
import { MARK, WAYS, seenFrom } from './seen.ts';
import { showWardrobe } from './show.ts';
import { read } from './wish.ts';

const dice = (seed: number) => {
  let s = seed * 7919 + 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let n = Math.imul(s ^ (s >>> 15), s | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
};
const AS_IS: State = { t: 0, bare: false, laden: false, covered: false };
const FLAT = { open: 1, head: 0, nose: 0, bank: 0, left: 0, right: 0 };
/** Two people and some robots, all put down on the ground at the first of the stands and out of each other's way. */
function match(seed = 3) {
  const people = [1, 2].map((id, i) => ({ id, name: `P${id}`, color: i, connected: true }));
  const m = new Splashdown(
    {
      settings: { ...R.defaults(), fill: 1, twist: NONE },
      players: () => people,
      music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
    } as never,
    dice(seed),
  );
  const put = (id: number, x: number, y: number, z: number) => {
    const b = m.find(id)!.body as Jumper;
    for (const k of ['aboard', 'air', 'laid'] as const) delete b[k];
    Object.assign(b, { x, y: y + 0.02, z, vx: 0, vy: 0, vz: 0, ground: true });
  };
  const wait = (seconds: number) => {
    for (let i = 0; i < seconds * 30; i++) m.tick();
  };
  while (!m.phase.is('play')) m.tick();
  const { stands } = m.view();
  const at = (i: number) => stands.slice(i * 3, i * 3 + 3) as [number, number, number];
  const on = (id: number) => {
    const { hats, outfits } = m.view();
    const i = hats.findIndex((n, k) => !(k & 1) && n === id);
    return i < 0 ? lookOf(outfits, id).hat : hats[i + 1];
  };
  /** Somewhere to stand with no hat near. */
  const off = LOOT.find(
    l => !stands.some((_, i) => i % 3 === 0 && Math.hypot(stands[i] - l[0], stands[i + 2] - l[2]) < 6),
  )!;
  return { m, put, wait, at, on, off };
}

test('of 24 people no two start in the same hat, none of them a rare one, and another match deals others', () => {
  const ids = [1, 2, 3, ...Array.from({ length: 21 }, (_, i) => -1 - i)];
  const hats = (seed: number) => ids.map(id => lookOf(seed, id).hat);
  for (const seed of [1, 99, 123456789]) {
    assert.equal(new Set(hats(seed)).size, 24);
    assert.ok(hats(seed).every(h => !hatOf(h).rare));
  }
  assert.notDeepEqual(hats(1), hats(2));
  assert.deepEqual(hats(1), hats(1));
});
test('from every side as much of anyone is in their own colour as before they had clothes, and they look no bigger or smaller', () => {
  const ways = Object.entries(WAYS);
  const of = (wear: ReturnType<typeof dressed> | null) =>
    ways.map(([, way]) => seenFrom(r => fighter(r, { ...POSE, c: MARK, team: -1, wear }), way));
  const plain = of(null);
  const all = ways.map(() => 0);
  const looks = [1, 2, 3].flatMap(seed => Array.from({ length: 24 }, (_, i) => lookOf(seed * 7919, i + 1)));
  // And in each of the hats that can only be found.
  const found = HATS.flatMap((h, hat) => ('rare' in h ? [{ ...looks[hat], hat }] : []));
  for (const l of [...looks, ...found])
    of(dressed(l, AS_IS)).forEach((seen, i) => {
      const who = `${hatOf(l.hat).name}, ${JSON.stringify(l)}, from ${ways[i][0]}`;
      const size = seen.area / plain[i].area;
      assert.ok(size > 0.9 && size < 1.45, `${size.toFixed(2)} times the size: ${who}`);
      assert.ok(seen.share * seen.area > 0.6 * plain[i].share * plain[i].area, `too little of their colour: ${who}`);
      all[i] += (seen.share * seen.area) / (looks.length + found.length);
    });
  all.forEach((mine, i) =>
    assert.ok(mine > 0.95 * plain[i].share * plain[i].area, `less of their colour than before from ${ways[i][0]}`),
  );
});
test('every canopy shows whose it is as well as the plain one does, from above, below and in front', () => {
  for (const way of [
    [0, Math.PI / 2],
    [0, -Math.PI / 2],
    [0, 0.3],
  ] as const) {
    const [plain, ...rest] = CLOTHS.map(cloth => seenFrom(r => canopy(r, FLAT, MARK, 1, cloth), way, 0.1, 8));
    rest.forEach((c, i) => {
      assert.ok(c.share > plain.share * 0.95, `${CLOTHS[i + 1].name}: ${c.share}`);
      assert.ok(Math.abs(c.area / plain.area - 1) < 0.12, `${CLOTHS[i + 1].name} is another size`);
    });
  }
});
for (const [map, { name }] of MAPS.entries()) {
  test(`${name} puts hats on clear floors beside finds and out of doorways, with a different selection each match`, () => {
    const w = island(map);
    const { loot } = chartOf(w);
    const bare = bareGround(w);
    const lintels = w.boxes.filter(b => b.panel && b.y0 - b.panel.y0 >= 1.65);
    const sets = [1, 2, 3].map(seed => finish(setOut(w, dice(seed))));
    for (const set of sets) {
      assert.equal(set.length, 26);
      assert.equal(new Set(set.map(s => s.hat)).size, set.length);
      assert.equal(set.filter(s => hatOf(s.hat).rare).length, RARE);
      for (const {
        p: [x, y, z],
        hat,
      } of set) {
        const at = `${hatOf(hat).name} at ${x}, ${y}, ${z}`;
        assert.ok(P.fits(w, x, y + 0.05, z), at);
        assert.ok(level(w, { x, y, z }, 0.35) && bare({ x, y, z }, 0.4), at);
        assert.ok(!overlaps(w, x - 0.5, y + 0.08, z - 0.5, x + 0.5, y + 1.88, z + 0.5), at);
        for (const b of lintels) {
          if (Math.abs(b.panel!.y0 - y) > 0.5) continue;
          // A player approaching from either side can see and walk through the middle of the opening.
          assert.ok(x < b.x0 - 1 || x > b.x1 + 1 || z < b.z0 || z > b.z1, at);
          assert.ok(z < b.z0 - 1 || z > b.z1 + 1 || x < b.x0 || x > b.x1, at);
        }
        assert.ok(Math.abs(cast(w, x, y + 1, z, 0, -1, 0, 2)!.y - y) < 0.01);
        assert.ok(
          loot.some(l => Math.hypot(l[0] - x, l[2] - z) < 4 && Math.abs(l[1] - y) < 1),
          hatOf(hat).name,
        );
      }
    }
    assert.notDeepEqual(sets[0].map(s => s.hat).sort(), sets[1].map(s => s.hat).sort());
  });
}
test('whoever walks up to a hat wears it and leaves their own there, and can have it back once they have been away', () => {
  const { m, put, wait, at, on, off } = match();
  const [x, y, z] = at(0);
  const was = on(1);
  const there = m.view().racks[0];
  put(1, x, y, z);
  wait(1);
  assert.equal(on(1), there);
  assert.equal(m.view().racks[0], was);
  assert.equal(on(2), lookOf(m.view().outfits, 2).hat);
  wait(2);
  assert.equal(on(1), there, 'they keep it on while they stand there');
  put(1, ...off);
  wait(0.4);
  put(1, x, y, z);
  wait(0.4);
  assert.equal(on(1), was);
  assert.equal(m.view().racks[0], there);
});
test('robots leave the hats for people', () => {
  const { m, put, wait, at } = match();
  const [x, y, z] = at(0);
  const bot = m.players.find(p => isRobot(p.id))!;
  const racks = m.view().racks;
  put(bot.id, x, y, z);
  wait(0.3);
  assert.deepEqual(m.view().racks, racks);
});
test('the hat of whoever is splatted falls off, and anyone else can put it on', () => {
  const { m, put, wait, on, off } = match();
  const hat = on(2);
  put(2, ...off);
  m.tick();
  (m as unknown as { lose(p: unknown, fate: string): void }).lose(m.find(2), 'ring');
  const { strewn } = m.view();
  assert.equal(strewn.length, LAID);
  assert.deepEqual(strewn.slice(0, 2), [2, hat]);
  put(1, strewn[2], strewn[3], strewn[4]);
  wait(0.3);
  assert.equal(on(1), hat);
});
test('people come in the hat and canopy they asked for, but nobody can ask for a rare hat', () => {
  const { m, on } = match();
  const chef = hatNamed('Chef’s hat');
  const crown = hatNamed('Golden crown');
  assert.deepEqual(read({ a: 'wear', hat: chef, canopy: 1 }), { a: 'wear', hat: chef, canopy: 1 });
  assert.equal(read({ a: 'wear', hat: crown }), null);
  assert.equal(read({ a: 'wear', hat: 1.5 }), null);
  assert.equal(read({ a: 'wear', canopy: CLOTHS.length }), null);
  m.input(1, { a: 'wear', hat: chef, canopy: 3 });
  assert.equal(on(1), chef);
  assert.deepEqual(m.view().cloths, [1, 3]);
  m.input(1, { a: 'wear' });
  assert.equal(on(1), lookOf(m.view().outfits, 1).hat);
  assert.deepEqual(m.view().cloths, []);
  assert.ok(COMMON.length >= 24);
});
test('a hat somebody found stays on when they change their canopy or come back, until they ask for another', () => {
  const { m, put, wait, at, on } = match();
  const chef = hatNamed('Chef’s hat');
  const cap = hatNamed('Cap');
  m.input(1, { a: 'wear', hat: chef });
  put(1, ...at(m.view().racks.findIndex(h => h !== chef)));
  wait(0.5);
  const found = on(1);
  assert.notEqual(found, chef);
  m.input(1, { a: 'wear', hat: chef, canopy: 2 });
  assert.equal(on(1), found);
  assert.deepEqual(m.view().cloths, [1, 2]);
  m.input(1, { a: 'wear', hat: cap === found ? chef + 1 : cap, canopy: 2 });
  assert.notEqual(on(1), found);
});

test('the hat left on a stand is not in the eyes of whoever has just put on the one that was there', () => {
  let boxes = 0;
  const rig: object = new Proxy(
    {},
    {
      get: (_, k) => () => {
        if (k === 'box' || k === 'up') boxes++;
        return rig;
      },
    },
  );
  const eye = { x: 0, y: 1.6, z: 0 };
  const show = showWardrobe({
    field: { things: { rig }, cam: { position: eye }, inView: () => true },
    myId: 1,
    me: () => null,
    now: () => 0,
  } as never);
  show.view!(
    {
      outfits: 1,
      hats: [],
      cloths: [],
      strewn: [],
      stands: [5, 0, 5],
      racks: [hatNamed('Top hat')],
      players: [],
      phase: 'play',
      smocks: [],
    } as never,
    null as never,
  );
  const seen = (far: number) => {
    boxes = 0;
    Object.assign(eye, { x: 5 + far * 0.6, z: 5 + far * 0.8 });
    show.draw!(0, null as never, () => undefined);
    return boxes > 0;
  };
  assert.ok(seen(1.4) && seen(4));
  assert.ok(!seen(REACH) && !seen(0.9) && !seen(0));
});
