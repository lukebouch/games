import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Splashdown } from '../match.ts';
import * as R from '../rules.ts';
import * as K from '../fight/messages.ts';
import * as G from '../fight/numbers.ts';
import { bagOf } from '../fight/guns.ts';
import { groundAt, waterAt } from '../../../engine/world.ts';
import { bare } from '../bare.ts';
import type { Jumper } from '../drop.ts';
import { LOAD, gunWith } from '../gear.ts';
import { NONE } from '../twists/days.ts';
import { COAT, DRIES, DRIPS, FILLS, TOPS, hitOf } from './rules.ts';

const dice =
  (r = 5 * 7919 + 1) =>
  () => {
    r = (r + 0x6d2b79f5) | 0;
    let n = r;
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
/** Two people down on the island, on sides of their own, with a way to hit the second. */
function pair() {
  const all = [1, 2].map(id => ({ id, name: `P${id}`, color: id, connected: true }));
  const seq = new Map<number, number>();
  const m = bare(
    new Splashdown(
      {
        settings: { ...R.defaults(), twist: NONE, fill: 0, party: R.SOLO },
        players: () => all,
        music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
      } as never,
      dice(),
    ),
  );
  const go = (ticks: number, k: Partial<K.Control> = {}) => {
    for (let i = 0; i < ticks; i++) {
      for (const { id } of all) {
        const n = (seq.get(id) ?? 0) + 1;
        seq.set(id, n);
        m.input(id, {
          a: 'run',
          k: [K.pack(n, K.tidy({ ...K.IDLE, b: K.holding(m.find(id)!.weapon.gun), ...(id === 1 ? k : {}) }))],
        } as never);
      }
      m.tick();
    }
  };
  go(G.ticks(G.COUNTDOWN) + 2);
  m.finds.loot.fill(0);
  const put = (id: number, x: number, z: number, y = groundAt(m.world, x, z)) => {
    const b = m.find(id)!.body as Jumper;
    for (const k of ['aboard', 'air', 'laid', 'swim'] as const) delete b[k];
    Object.assign(b, { x, y, z, vx: 0, vy: 0, vz: 0 });
  };
  put(1, 200, 130);
  put(2, 204, 130);
  go(2);
  const [me, foe] = [m.find(1)!, m.find(2)!];
  const hit = (gun?: G.Gun) => {
    foe.shield = 0;
    (m as unknown as { strike(...a: unknown[]): void }).strike(
      { b: 1, by: 1, team: -1, gun, from: { x: 0, y: 0, z: 0 } },
      foe,
      [0, 0, 0],
      [0, 1, 0],
    );
  };
  /** Every hit told of so far. A view only has what is new since the last. */
  const told: K.GameEvent[] = [];
  const wet = () => {
    const v = m.view();
    const s = v.soaks;
    told.push(...v.events.filter(e => e.e === 'hit'));
    const i = s.indexOf(2);
    return i < 0 ? 0 : s[i + 1];
  };
  return { m, go, put, me, foe, hit, wet, told };
}

test('hits add up until they are soaked through, and only the last puts them out', () => {
  const { me, foe, hit, wet, told } = pair();
  const n = Math.round(1 / hitOf(G.RIFLE));
  for (let i = 1; i < n; i++) {
    hit(G.RIFLE);
    assert.ok(foe.alive);
    assert.equal(wet(), Math.round(i * hitOf(G.RIFLE) * 100));
  }
  assert.equal(me.splats, 0);
  hit(G.RIFLE);
  assert.ok(!foe.alive);
  assert.equal(foe.fate, 'splat');
  assert.equal(me.splats, 1);
  assert.equal(wet(), 0);
  assert.deepEqual(
    told.map(e => +!!(e as { wet?: 1 }).wet),
    [...Array(n - 1).fill(1), 0],
  );
});
test('there are no ranks: splats earn nothing, and nobody is told of a rank', () => {
  const { m, me, hit } = pair();
  for (let i = 0; i < Math.round(1 / hitOf(G.RIFLE)); i++) hit(G.RIFLE);
  assert.equal(me.splats, 1);
  for (const p of m.players) {
    assert.ok(!('rank' in p));
    assert.ok(!('rank' in m.viewFor(p.id)));
  }
});
test('nothing takes anyone from dry to out in one hit, and everything there is to fire wets them', () => {
  for (const g of [G.RIFLE, G.SNIPER, G.PISTOL, G.MACHINE, G.RPG, 8, 9, 10, 11, 12] as G.Gun[])
    assert.ok(hitOf(g) > 0 && hitOf(g) < 1, `${g}`);
  assert.ok(hitOf(undefined) > 0 && hitOf(undefined) < 1);
});
test('they stay as wet as they are for a moment, then dry off, and another hit holds that up', () => {
  const { go, hit, wet } = pair();
  hit(G.SNIPER);
  const was = wet();
  go(DRIPS - 2);
  assert.equal(wet(), was);
  hit(G.MACHINE);
  const more = wet();
  assert.ok(more > was);
  go(DRIPS - 2);
  assert.equal(wet(), more);
  go(30);
  assert.ok(wet() < more);
  go(Math.ceil(1 / DRIES));
  assert.equal(wet(), 0);
});
test('a raincoat takes the first of it, and comes off once it has had all it can', () => {
  const { m, foe, hit, wet } = pair();
  m.finds.smocks.add(2);
  hit(G.RIFLE);
  assert.ok(m.finds.smocks.has(2));
  assert.equal(wet(), 0);
  hit(G.SNIPER);
  assert.ok(!m.finds.smocks.has(2));
  assert.ok(foe.alive);
  assert.equal(wet(), Math.round((hitOf(G.RIFLE) + hitOf(G.SNIPER) - COAT) * 100));
  m.finds.smocks.add(2);
  hit(G.RIFLE);
  assert.ok(m.finds.smocks.has(2), 'the next is a whole one');
});
test('standing in water fills their tank, and a jug’s worth to spare, but not while they fire', () => {
  const { m, go, put, me } = pair();
  // Mirror Lake, by its edge.
  put(1, -73, -26);
  go(1);
  const b = me.body as Jumper;
  assert.ok(waterAt(m.world, b.x, b.y + 0.1, b.z) !== undefined || b.swim);
  const empty = () => {
    me.weapon.reload = 0;
    me.weapon.ammo = 0;
    me.weapon.spare = 0;
    me.weapon.bag = [
      { ...gunWith(G.PISTOL), ammo: 0, spare: 0 },
      { ...gunWith(G.RIFLE), ammo: 3, spare: 0 },
    ];
  };
  empty();
  go(FILLS + 12);
  assert.equal(me.weapon.ammo, me.weapon.hopper);
  go(TOPS);
  assert.deepEqual(
    bagOf(me.weapon).map(h => [h.gun, h.spare]),
    [
      [G.PISTOL, LOAD[G.PISTOL]],
      [G.RIFLE, LOAD[G.RIFLE]],
    ],
  );
  go(TOPS);
  assert.equal(me.weapon.spare, LOAD[G.PISTOL], 'and no more');
  empty();
  me.weapon.ammo = 5;
  go(150, { b: K.holding(G.PISTOL) | K.FIRE });
  assert.ok(me.weapon.ammo <= 1, `${me.weapon.ammo}`);
  put(1, 200, 130);
  go(20);
  empty();
  go(FILLS + 12);
  assert.equal(me.weapon.ammo, 0, 'dry land has none');
});
