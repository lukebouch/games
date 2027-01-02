import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Splashdown } from '../match.ts';
import * as R from '../rules.ts';
import { bare } from '../bare.ts';
import { island } from '../island.ts';
import type { Jumper } from '../jumper.ts';
import * as K from '../fight/messages.ts';
import * as G from '../fight/numbers.ts';
import * as P from '../fight/guns.ts';
import { groundAt, overlaps, type World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { SPEC } from './craft.ts';
import { CRAFT, coast, moveOn, parked, resting, type Drive } from './drive.ts';
import { HIGHEST } from './soar.ts';
import { waterAt } from './solid.ts';
import { EACH } from './told.ts';

const CARPET = CRAFT.indexOf('carpet');
const w = island();
/** Open water off the south beach. */
const SEA = [-60, 262] as const;
const level = waterAt(w, ...SEA)!.y;
const over = (q: Drive) => q.y - Math.max(groundAt(w, q.x, q.z), waterAt(w, q.x, q.z)?.y ?? -Infinity);
const after = (q: Drive, seconds: number, k: Partial<K.Control> | null) => {
  for (let i = 0; i < seconds / TICK; i++) q = k ? moveOn(w, q, { ...K.IDLE, ...k }) : coast(w, q);
  return q;
};

function match(world: World, people: number, seed = 77, plain = true) {
  const all = Array.from({ length: people }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, color: i, connected: true }));
  let r = seed;
  const made = new Splashdown(
    {
      settings: { ...R.defaults(), fill: 0, party: people > 1 ? R.SOLO : R.defaults().party },
      players: () => all,
      music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
    } as never,
    () => (r = (r * 16807) % 2147483647) / 2147483647,
    world,
  );
  const m = plain ? bare(made) : made;
  let seq = 0;
  const go = (seconds: number, ks: Record<number, Partial<K.Control>> = {}) => {
    for (let i = 0; i < seconds / TICK; i++) {
      seq++;
      for (const p of all) m.input(p.id, { a: 'run', k: [K.pack(seq, K.tidy({ ...K.IDLE, ...ks[p.id] }))] } as never);
      m.tick();
    }
  };
  return { m, go, body: (id = 1) => m.find(id)!.body as Jumper };
}

test('a carpet hangs where it is left in the air, goes no higher than it may, and comes down by itself', () => {
  let q = after(parked(0, 'carpet', SEA[0], level, SEA[1], 0), 1.5, { b: K.JUMP });
  const up = over(q);
  assert.ok(up > 5 && up < 10, `up to ${up}`);
  q = after(q, 1, {});
  const hangs = q.y;
  q = after(q, 5, {});
  assert.ok(Math.abs(q.y - hangs) < 0.05, `from ${hangs} to ${q.y}`);
  q = after(q, 10, { b: K.JUMP });
  assert.ok(Math.abs(over(q) - HIGHEST) < 0.5, `as high as ${over(q)}`);
  q = after(q, 20, null);
  assert.ok(over(q) < 0.1, `down to ${over(q)}`);
  assert.ok(resting(q, coast(w, q)), 'and rests there');
});
test('flying low it rises over the land ahead and is never in it', () => {
  for (let yaw = 0; yaw < 6.2; yaw += 0.7) {
    let q = after(parked(0, 'carpet', 8, groundAt(w, 8, -21), -21, yaw), 2, { b: K.JUMP });
    for (let i = 0; i < 900; i++) {
      q = moveOn(w, q, { ...K.IDLE, fwd: 1, b: K.CROUCH });
      assert.ok(q.y > groundAt(w, q.x, q.z) - 0.1, `in the ground at ${q.x}, ${q.y}, ${q.z}`);
    }
  }
});
test('whoever gets off one high up falls clear of it, and it comes down with its passenger, who may fly it', () => {
  const field: World = { ...w, marks: [{ kind: 'craft', is: 'carpet', x: SEA[0], y: level, z: SEA[1], yaw: 0 }] };
  const { m, go, body } = match(field, 2);
  go(G.COUNTDOWN + 0.2);
  for (const id of [1, 2]) {
    const b = body(id);
    delete b.aboard;
    delete b.air;
    Object.assign(b, { x: SEA[0] + (id === 1 ? -1.6 : 1.6), y: level - 1.3, z: SEA[1], vx: 0, vy: 0, vz: 0 });
  }
  go(0.3);
  for (const id of [1, 2]) {
    go(TICK, { [id]: { b: K.DROP } });
    go(0.1);
  }
  assert.ok(body(1).drive && body(2).seat, 'both are on it');
  go(3, { 1: { b: K.JUMP } });
  const high = body(1).y;
  assert.ok(high > level + 10, `up at ${high}`);
  go(TICK, { 1: { b: K.DROP } });
  go(0.1);
  assert.ok(!body(1).drive && body(1).y > high - 2, 'off it, in the air');
  assert.equal(body(1).rail?.on, 'flung', 'and may open a parachute');
  assert.ok(P.fits(field, body(1).x, body(1).y, body(1).z));
  go(3);
  const sunk = body(2).y;
  assert.ok(sunk < high - 2 && sunk > level, `it comes down, to ${sunk}`);
  go(TICK, { 2: { b: K.DROP } });
  go(0.1);
  assert.equal(body(2).drive?.kind, 'carpet');
  assert.equal(m.view().fleet[10], 2);
  go(1, { 2: { b: K.JUMP } });
  assert.ok(body(2).y > sunk + 2, 'and up again');
});
test('every match has exactly one, out in the open and somewhere else each time', { timeout: 120_000 }, () => {
  const spots = new Set<string>();
  const SEEDS = [3, 99, 12345, 777777];
  for (const seed of SEEDS) {
    const { m } = match(w, 1, seed, false);
    const { fleet } = m.view();
    const found = [];
    for (let o = 0; o < fleet.length; o += EACH) if (fleet[o] === CARPET) found.push(fleet.slice(o, o + EACH));
    assert.equal(found.length, 1);
    const [, x, y, z] = found[0];
    const { wide, long, high } = SPEC.carpet;
    const r = Math.max(wide, long);
    assert.ok(Math.abs(y - groundAt(m.land, x, z)) < 0.01, 'on the ground');
    assert.ok(!overlaps(m.land, x - r, y + 0.1, z - r, x + r, y + high, z + r), `it is in something at ${x}, ${z}`);
    spots.add(`${x},${z}`);
  }
  assert.equal(spots.size, SEEDS.length);
});
