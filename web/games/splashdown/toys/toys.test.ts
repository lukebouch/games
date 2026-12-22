import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dice } from '../../../kit/testing/match.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Player } from '../../paintball/match.ts';
import * as K from '../../paintball/protocol.ts';
import * as P from '../../paintball/physics.ts';
import * as G from '../../paintball/rules.ts';
import { groundAt, indexWorld, overlaps, waterAt, type World } from '../../paintball/world.ts';
import { step } from '../drop.ts';
import type { Kind as Find } from '../gear.ts';
import { island } from '../island.ts';
import type { Jumper } from '../jumper.ts';
import type { Host } from '../parts.ts';
import { KINDS } from './table.ts';
import { Field, furnish, holdsOf, newToy, out, settle, type Kind, type Toy } from './toy.ts';
import { toys } from './toys.ts';

const flat = () => indexWorld({ name: '', w: 64, d: 64, terrain: { h: new Float64Array(64 * 64), cap: Array(64 * 64).fill('#8fcb57'), w: 64, d: 64 }, boxes: [], ladders: [], water: [], lamps: [], flags: [], palette: { azimuth: 0, elevation: 45 } } as never);
const kind = (name: string) => KINDS.find(k => k.name === name)!;
const someone = (id: number, x = 0, z = 20) => ({ id, team: -1, alive: true, away: false, yaw: 0, body: { ...P.newBody(x, 0, z), ground: true } }) as unknown as Player;
/** A match with nothing in it but these toys and people. `luck` is what every roll comes to, or a seed's worth of them. */
function yard(stand: { k: Kind; x?: number; z?: number; is?: number }[], { people = [someone(1)], luck = dice(3), world = flat() }: { people?: Player[]; luck?: () => number; world?: World } = {}) {
  const laid: { kind: Find; at: readonly [number, number, number] }[] = [], h = {
    world, teams: false, players: people, rnd: luck, ticks: 100, played: 0, left: 300, lying: [], inside: () => true, find: (id: number) => people.find(p => p.id === id), wants: () => false, disarm: () => null, drown() {},
    lay(k: Find, at: readonly [number, number, number]) { laid.push({ kind: k, at }); return laid.length; },
  };
  const part = toys(h as unknown as Host, KINDS, stand.map(({ k, x = 0, z = 0, is = 0 }, i) => newToy(i, k, { x, y: 0, z }, 0, is)));
  return {
    h, laid, part, all: part.toys, by: people[0],
    wait(seconds: number) { for (let i = 0; i < seconds / TICK; i++) { h.ticks++; part.tick!(); } },
    /** A ball at the middle of one of its holds, from in front of it. */
    splat(t: Toy, on = 0, by = people[0]) {
      const q = holdsOf(t, h.ticks * TICK)[on], p = out(t, q[0], q[1], q[2] + q[5] / 2 + 0.5), to = out(t, q[0], q[1], q[2]), way = [p.x, p.y, p.z, to.x - p.x, to.y - p.y, to.z - p.z] as const, f = part.blocks!(...way);
      if (f !== null) part.hit!(by, [p.x, p.y, p.z]);
      return f;
    },
  };
}

test('the island has plenty to splat, of many kinds, and never all in the same places', () => {
  const world = { ...island() }, laid: string[] = [];
  for (const seed of [1, 2, 3]) {
    const { all } = yard([], { world, luck: dice(seed) }), l = all.length ? all : toys({ world, players: [], rnd: dice(seed), ticks: 0 } as unknown as Host).toys;
    const loose = l.filter(t => !t.k.where[0].on);
    assert.ok(loose.length >= 90, `only ${loose.length}`); assert.ok(new Set(l.map(t => t.k)).size >= 30);
    for (const t of loose) assert.ok(!laid.includes(`${t.k.name} ${t.x} ${t.z}`));
    laid.push(...loose.map(t => `${t.k.name} ${t.x} ${t.z}`));
  }
});
test('each stands on open, level ground or floats in the sea, clear of walls, water and roads, with room to stand before it', () => {
  const world = { ...island() }, l = toys({ world, players: [], rnd: dice(8), ticks: 0 } as unknown as Host).toys.filter(t => !t.k.where[0].on);
  for (const t of l) {
    const what = `${t.k.name} at ${t.x}, ${t.y}, ${t.z}`, q = t.k.where[0];
    if (q.by === 'sea') { assert.notEqual(waterAt(world, t.x, t.y - 0.1, t.z), undefined, what); continue; }
    const y = t.y - (q.hung ?? 0);
    assert.ok(Math.abs(groundAt(world, t.x, t.z) - y) < 1e-6, what); assert.equal(waterAt(world, t.x, y + 0.05, t.z), undefined, what);
    assert.ok(!['#666b76', '#f0c94a'].includes(world.terrain.cap[Math.floor(t.z + world.d / 2) * world.w + Math.floor(t.x + world.w / 2)]), what);
    for (const [x, z, r, tall] of t.rounds) assert.ok(!overlaps(world, x - r * 0.7, y + 0.05, z - r * 0.7, x + r * 0.7, y + tall, z + r * 0.7), what);
    if (!q.hung) assert.ok([0.1, 0.8, 1.4].some(more => P.fits(world, t.x + Math.sin(t.yaw) * (q.room + 0.5 + more), y + 0.05, t.z + Math.cos(t.yaw) * (q.room + 0.5 + more))), what);
    for (const o of l) assert.ok(o === t || Math.hypot(o.x - t.x, o.z - t.z) > 5, what);
  }
});
test('every one stops a ball, and says when it was splatted, by whom and where', () => {
  for (const k of KINDS) {
    const it = yard([{ k, is: k.where[0].hung ? 16 : 0 }]), [t] = it.all, at = it.h.ticks;
    assert.notEqual(it.splat(t), null, k.name);
    const [, when, by, on] = it.part.view().toyed!;
    assert.equal(when, at, k.name); assert.equal(by, 1, k.name); assert.equal(typeof on, 'number');
  }
});
test('nothing comes of splatting one again before it is ready, and it is ready again soon', () => {
  const it = yard([{ k: kind('bell') }]), [t] = it.all;
  it.splat(t); it.splat(t); assert.equal(t.n, 1);
  it.wait(1); it.splat(t); assert.equal(t.n, 2);
});
test('what one gives it gives once, where someone can walk up and take it', () => {
  for (const k of KINDS.filter(k => k.gives)) {
    const it = yard([{ k, is: k.where[0].hung ? 16 : 0 }], { luck: () => 0 }), [t] = it.all;
    for (let i = 0; i < 12; i++) { it.splat(t); it.wait(11); }
    const of = it.laid.length; assert.ok(of >= 1, k.name);
    if (!k.does) assert.equal(of, 1, k.name);
    for (const { at: [x, y, z] } of it.laid) { assert.ok(P.fits(it.h.world, x, y + 0.02, z), k.name); assert.ok(t.rounds.every(([a, b, r]) => Math.hypot(x - a, z - b) > r), k.name); }
    for (let i = 0; i < 12; i++) { it.splat(t); it.wait(11); }
    assert.equal(it.laid.length, of, k.name);
  }
});
test('a grenade sets off everything it reaches', () => {
  const it = yard([{ k: kind('bell') }, { k: kind('gumball machine'), x: 3 }, { k: kind('bell'), x: 25 }]);
  it.part.boom!(it.by, [1.5, 0.3, 1.5], 5);
  assert.deepEqual(it.all.map(t => t.n), [1, 1, 0]);
});
test('a gnome gets up and goes, but only while nobody has their eye on it', () => {
  const k = kind('gnome'), here = (t: Toy) => [t.x, t.z];
  const seen = yard([{ k }], { people: [someone(1, 0, 12)] }); seen.splat(seen.all[0]); seen.wait(60);
  assert.deepEqual(here(seen.all[0]), [0, 0]);
  // Looking the other way.
  const p = someone(1, 0, 12); p.yaw = Math.PI;
  const it = yard([{ k }], { people: [p] }), was = it.part.view().toys; it.splat(it.all[0]); it.wait(60);
  assert.notDeepEqual(here(it.all[0]), [0, 0]); assert.notDeepEqual(it.part.view().toys, was);
  const [t] = it.all; assert.ok(Math.hypot(t.x, t.z) < 60); assert.notEqual(it.splat(t), null, 'and it can be splatted where it has got to');
});
test('a splatted phone makes another ring, and whoever answers that gets something', () => {
  const k = kind('phone box'), it = yard([{ k, x: -10 }, { k, x: 10 }]), [a, b] = it.all;
  it.splat(a); it.wait(2); assert.equal(b.n, 1); assert.equal(it.laid.length, 0);
  it.splat(b); assert.equal(it.laid.length, 1); assert.ok(it.laid[0].at[0] > 5);
  it.wait(20); it.splat(b); it.wait(20); it.splat(a); assert.equal(it.laid.length, 1, 'too late to answer');
});
test('bees go for whoever is nearest, not whoever woke them', () => {
  const it = yard([{ k: kind('beehive') }], { people: [someone(1, 0, 22), someone(2, 3, 4)] });
  it.splat(it.all[0]); assert.equal(it.all[0].on, 2);
});

const run = (w: World, b: Jumper, m: P.Weapon, yaw: number, ticks: number) => { for (let i = 0; i < ticks; i++) step(w, b, m, K.tidy({ ...K.IDLE, fwd: 1, yaw }), false, i, false); };
test('nobody walks through the solid ones, gets inside one or is stuck on it, and a browser has them where the server does', () => {
  for (const k of KINDS.filter(k => k.solid)) {
    const world = flat(), twin = { ...world }, { all, part } = yard([{ k }], { world }), theirs = new Field(), { toys: l } = part.view();
    theirs.set([settle(newToy(0, KINDS[l![0]], { x: l![1], y: l![2], z: l![3] }, l![4], l![5]))]); furnish(twin, theirs);
    let past = 0;
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6 + 0.05, x = Math.sin(a) * 4, z = Math.cos(a) * 4, bodies = [world, twin].map(w => { const b = P.newBody(x, 0, z) as Jumper; b.ground = true; run(w, b, P.newWeapon(G.PISTOL), a, 110); return b; });
      const [b, c] = bodies;
      assert.deepEqual([b.x, b.y, b.z], [c.x, c.y, c.z], k.name);
      for (const [q, w, r, tall] of all[0].rounds) assert.ok(b.y >= tall - 0.01 || Math.hypot(b.x - q, b.z - w) > r, `${k.name} from ${i}`);
      if (b.x * Math.sin(a) + b.z * Math.cos(a) < -1) past++;
    }
    assert.ok(past >= 10, `${k.name}: only ${past} of 12 got past`);
  }
});
test('what is sent is numbers alone, and nothing new while nothing happens', () => {
  const it = yard([{ k: kind('bell') }, { k: kind('stone face'), x: 8 }], { people: [someone(1, 60, 60)] }), a = it.part.view(); it.wait(3); const b = it.part.view();
  assert.equal(a.toys, b.toys); assert.equal(a.toyed, b.toyed);
  it.splat(it.all[0]); assert.notEqual(it.part.view().toyed, b.toyed); assert.equal(b.toyed![0], 0, 'and what was sent before is as it was');
});
