import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TICK } from '../../../shared/protocol.ts';
import { lieAt } from '../../paintball/world.ts';
import { isGold } from '../gear.ts';
import type { Jumper } from '../jumper.ts';
import { Splashdown } from '../match.ts';
import { PLACES } from '../places.ts';
import * as R from '../rules.ts';
import { NONE } from '../twists/days.ts';
import { LAND, TASKS, dealTasks, isDone, progress, rewards, words, type Task } from './tasks.ts';

const seeded = (seed: number) => { let r = seed * 7919 + 1; return () => { r = (r + 0x6d2b79f5) | 0; let n = r; n = Math.imul(n ^ n >>> 15, n | 1); n ^= n + Math.imul(n ^ n >>> 7, n | 61); return ((n ^ n >>> 14) >>> 0) / 4294967296; }; };
function setup(seed = 5) {
  const all = [1, 2].map(id => ({ id, name: `P${id}`, color: id, connected: true }));
  const ctx = { settings: { ...R.defaults(), fill: 1, party: R.SOLO, twist: NONE }, players: () => all, music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 } } as never;
  const m = new Splashdown(ctx, seeded(seed)), go = (seconds: number) => { for (let i = 0; i < seconds / TICK; i++) m.tick(); };
  const put = (id: number, x: number, z: number) => { const b = m.find(id)!.body as Jumper; delete b.aboard; delete b.air; Object.assign(b, { x, y: lieAt(m.world, x, z), z, vx: 0, vy: 0, vz: 0, ground: true, crouch: false }); return b; };
  m.loot.fill(0); go(4);
  for (const p of m.players) p.shield = 1e9;
  return { m, go, put, mine: (id = 1) => m.viewFor(id).badges! };
}

test('everyone is dealt three different things to do, each of them put into words', () => {
  const seen = new Set<number>();
  for (let s = 1; s < 400; s++) {
    const l = dealTasks(seeded(s)); assert.equal(l.length, 3); assert.equal(new Set(l.map(t => t[0])).size, 3);
    for (const t of l) { seen.add(t[0]); assert.ok(!isDone(t)); assert.ok(words(t).length < 60 && !/undefined| $|at $/.test(words(t)), words(t)); if (TASKS[t[0]].places === 2) assert.ok(t[1] !== t[2]); }
  }
  assert.equal(seen.size, TASKS.length);
});

test('robots have none, and people are told only of their own', () => {
  const { m, mine } = setup(), robot = m.players.find(p => p.bot)!;
  assert.equal(mine().length, 3); assert.equal(m.viewFor(robot.id).badges, undefined); assert.equal((m.view() as { badges?: Task[] }).badges, undefined);
});

test('seeing both places earns a badge, which leaves something at their feet, and it is only given once', () => {
  let it = setup(); for (let s = 6; it.mine()[0][0] !== 0; s++) it = setup(s);
  const { m, go, put, mine } = it, [, a, b] = mine()[0];
  put(1, 60, 0); go(0.2);
  const at = (n: number) => { for (let i = 0; i < 3; i++) { put(1, PLACES[n].x, PLACES[n].z); go(0.1); } };
  at(a); assert.equal(progress(mine()[0]), '1/2'); m.loot.fill(0); const had = m.view().dropped.length;
  at(b); assert.ok(isDone(mine()[0]));
  // Lying there, unless they have picked it up already.
  assert.ok(m.view().dropped.length > had || m.smocks.has(1));
  const now = m.view().dropped.length; at(a); at(b); assert.ok(m.view().dropped.length <= now);
});

test('landing somewhere counts only as they come down', () => {
  let it = setup(); for (let s = 6; it.mine()[1][0] !== LAND; s++) it = setup(s);
  const { go, put, mine } = it, [, a] = mine()[1], p = PLACES[a], far = PLACES.find(q => Math.hypot(q.x - p.x, q.z - p.z) > 150)!;
  put(1, far.x, far.z); go(0.2); put(1, p.x, p.z); go(0.3); assert.ok(!isDone(mine()[1]));
});

test('the better they do, the better what they are given', () => {
  for (let s = 1; s < 30; s++) { assert.ok(rewards(1, seeded(s)).includes('smock')); assert.ok(!rewards(2, seeded(s)).some(isGold)); assert.ok(rewards(3, seeded(s)).some(isGold)); }
});
