import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TICK } from '../../../shared/protocol.ts';
import { lieAt } from '../../../engine/world.ts';
import type { Jumper } from '../jumper.ts';
import { Splashdown } from '../match.ts';
import { PLACES } from '../places.ts';
import * as R from '../rules.ts';
import { NONE } from '../twists/days.ts';
import { newTrip, note, where, words, type End } from './trip.ts';

const seeded = (seed: number) => () => {
  seed = (seed * 16807 + 11) % 2147483647;
  return seed / 2147483647;
};
const END: End = { won: false, fate: null, by: null, splats: 0, finds: 0, gold: 0, day: null };

test('a trip is kept from landing on: how far on foot, what was seen, and how else they got about', () => {
  const t = newTrip();
  const p = PLACES[0];
  const b = { x: p.x + 200, y: 90, z: p.z, ground: false };
  note(t, { ...b, aboard: {} }, 1);
  assert.equal(t.route.length, 0);
  note(t, { ...b, air: {} }, 5);
  assert.equal(t.landed, null);
  for (let i = 0; i <= 200; i++) note(t, { x: p.x + 200 - i, y: 10, z: p.z, ground: true }, 10 + i);
  assert.equal(t.landed!.at, 10);
  assert.ok(Math.abs(t.walked - 200) < 12, `${t.walked}`);
  assert.ok(t.seen.includes(p.name));
  // Being thrown right across the island isn't walking it.
  const was = t.walked;
  note(t, { x: -100, y: 40, z: 200, ground: true, glide: true }, 300);
  assert.equal(t.walked, was);
  assert.deepEqual(t.ways, ['glide']);
  assert.equal(t.high, 40);
});

test('where a spot is, is told by the nearest place', () => {
  for (const p of PLACES) assert.match(where(p.x, p.z), /^at /);
  assert.match(where(2000, 2000), /^near /);
});

test('a postcard says something fit to read, however the match went', () => {
  const full = newTrip();
  for (let i = 0; i < 400; i++) note(full, { x: i - 200, y: i / 10, z: i / 2, ground: true, swim: i > 300 }, i);
  for (let s = 1; s < 60; s++) {
    for (const t of [newTrip(), full]) {
      for (const e of [
        END,
        { ...END, won: true, splats: 3, finds: 9, gold: 1, day: 'Hook Day', sky: 'a snowy winter evening' },
        { ...END, fate: 'splat', by: 'Crumpet' },
        { ...END, fate: 'ring' },
        { ...END, fate: 'sea' },
        { ...END, fate: 'splat', gull: [s % 4, s % 3] as const },
        { ...END, fate: 'away' },
      ]) {
        const l = words(t, e, seeded(s));
        assert.ok(l.length >= 3 && l.length <= 10);
        for (const w of l) assert.ok(w.length < 90 && !/undefined|null|NaN|\s\.|\.\./.test(w), w);
      }
    }
  }
});

test('what people did best is told once the match is over, and not before', () => {
  const all = [1, 2, 3].map(id => ({ id, name: `P${id}`, color: id, connected: true }));
  const ctx = {
    settings: { ...R.defaults(), fill: 0, party: R.SOLO, twist: NONE },
    players: () => all,
    music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
  } as never;
  const m = new Splashdown(ctx, seeded(5));
  const go = (seconds: number) => {
    for (let i = 0; i < seconds / TICK; i++) m.tick();
  };
  const put = (id: number, x: number, z: number) => {
    const b = m.find(id)!.body as Jumper;
    delete b.aboard;
    delete b.air;
    Object.assign(b, { x, y: lieAt(m.world, x, z), z, vx: 0, vy: 0, vz: 0, ground: true, crouch: false });
    return b;
  };
  go(5);
  put(2, 60, 0);
  go(1);
  put(1, 0, 0);
  put(3, 8, -21);
  // One of them wanders off a long way, and another hardly stirs.
  for (let i = 0; i < 400; i++) {
    put(1, 45 + Math.abs((i % 100) - 50), 0);
    go(0.1);
  }
  assert.equal(m.view().awards, undefined);
  const out = m as unknown as { eliminate(p: unknown, fate: string): void };
  put(1, 60, 0);
  put(3, 8, 0);
  m.find(3)!.by = 1;
  out.eliminate(m.find(3), 'splat');
  out.eliminate(m.find(2), 'ring');
  go(1);
  assert.ok(m.phase.is('over'));
  const told = new Map(m.view().awards!.map(([what, ...rest]) => [what, rest]));
  assert.deepEqual(told.get('first')![0], 2);
  assert.equal(told.get('miles')![0], 1);
  assert.equal(told.get('longest')![0], 1);
  assert.ok(Math.abs(told.get('longest')![1] - 52) < 8, `${told.get('longest')![1]}`);
});
