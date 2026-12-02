// Views travel with each car as only its often-moving numbers, and the rest of it apart: what a browser unpacks is exactly what the match made.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import { drive } from './bot.ts';
import { handMeDowns } from './match.ts';
import type { Ran } from './predict.ts';
import type { Track } from './track.ts';
import { wire, type WireView } from './wire.ts';
import { testMatch } from '../../kit/testing/match.ts';

function freeze<T>(v: T): T {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) { Object.freeze(v); for (const k of Object.keys(v)) freeze((v as Record<string, unknown>)[k]); }
  return v;
}
const json = (v: unknown) => JSON.stringify(v);

/** Checks one view, a copy of it frozen: the match goes on using some of what is in it, like `turns`. */
function roundTrip(view: G.View): WireView {
  const was = json(view), v = freeze(structuredClone(view));
  const w = wire.pack(v) as WireView;
  assert.notEqual(w, v, 'packed, not sent as it is');
  assert.equal(json(v), was, 'pack changed the view');
  assert.equal(w.cold.length, v.cars.length);
  assert.ok(w.cold.every(c => !('x' in c) && !('prog' in c) && 'k' in c));
  // Every number left in a car can move by steps.
  assert.ok(w.cars.every(c => Object.keys(c).length === 11 && Object.values(c).every(x => Math.round(x * 1000) / 1000 === x)));
  const sent = freeze(JSON.parse(json(w)));
  assert.equal(json(wire.unpack(sent)), was);
  return w;
}

for (const [name, settings, seed] of [['default settings', {}, 2], ['a new track each lap, more robots', { track: G.TOUR, laps: 3, fill: 6, skill: 2 }, 5]] as const) {
  test(`every view of a match with ${name} unpacks to what the match made, from the grid to the end, through a robot driving for someone away, a latecomer, a drop and return and a spectator`, () => {
    const t = testMatch(handMeDowns, 2, settings, { seed }), m = t.m as unknown as { track: Track; racers: { list: { id: number }[] } };
    const seen = { views: 0, grid: 0, race: 0, card: 0, pick: 0, over: 0, away: 0, waiting: 0, joined: 0, removed: 0, laps: 0, steady: 0, fan: 0 };
    let last: WireView | null = null, seq = 0, gone = false, lap = 0;
    const check = (v: G.View) => {
      const w = roundTrip(v);
      seen.views++;
      seen[v.phase]++;
      if (gone && v.phase === 'race') seen.away++;
      if (v.lap !== lap) { seen.laps++; lap = v.lap; }
      if (last && last.cars.length === w.cars.length) seen.steady++;
      last = w;
    };
    // Person 2 drives, as a robot would; person 1's connection drops, so a robot drives for them.
    const step = () => {
      const v = t.view() as G.View, me = v.cars.find(c => c.id === 2);
      for (let i = 0; i < 2; i++) {
        const k = me && v.phase === 'race' ? t.lucky(() => drive(m.track, me, v.cars, v.t, 0.8)) : { x: 0, y: 0, d: false };
        t.input(2, { a: 'run', seq: ++seq, ...k });
        t.tick();
      }
      check(t.view());
    };
    check(t.view());
    t.leave(1); gone = true;
    for (let i = 0; i < 30 * 30; i++) step();
    // Someone arrives mid-race and waits for a seat; a spectator comes; person 1 is back.
    const late = t.join();
    for (let i = 0; i < 30 * 5; i++) { step(); if (!m.racers.list.some(r => r.id === late.id)) seen.waiting++; }
    const fan = t.watch(); check(fan.view); seen.fan++;
    t.join(1); gone = false;
    // Once they have raced a while, they go for good, car and all.
    for (let i = 0; i < 30 * 600 && !t.over; i++) {
      step();
      if (!m.racers.list.some(r => r.id === late.id)) continue;
      if (++seen.joined === 30 * 100) { t.remove(late.id); seen.removed++; }
    }
    for (let i = 0; i < 10; i++) check(t.view());
    for (const [k, c] of Object.entries(seen)) assert.ok(c > 0, `${k}: ${c}`);
    assert.ok(seen.laps > 2, `laps: ${seen.laps}`);
    assert.ok(seen.steady > seen.views * 0.98, `the cars stayed the same in ${seen.steady} of ${seen.views}`);
  });
}

test('a view in which some car lacks a member, has one more, has them in another order, or a number that moves by steps that does not, travels as it is', () => {
  const t = testMatch(handMeDowns, 2, { fill: 4 }), v = t.view() as G.View, a = v.cars[0];
  const { x: _, ...noX } = a, { k, ...noK } = a, { id, ...rest } = a;
  const odd = [noX, noK, { ...a, extra: 1 }, { ...rest, id }, { k, ...noK }, { ...a, x: null }, { ...a, x: '1' }, { ...a, s: 0.0001 }, { ...a, prog: 1 / 3 },
    { ...a, best: NaN }, { ...a, stuck: undefined }, { ...a, s: 999_999_999.999, prog: -0.5 }] as unknown as Ran[];
  for (const car of odd) {
    const w = freeze({ ...v, cars: [v.cars[1], car] });
    assert.equal(wire.pack(w), w);
    assert.equal(json(wire.unpack(JSON.parse(json(w)))), json(w));
  }
  // And one that is packs as ever: with no cars, with members that JSON leaves out or writes otherwise, and with numbers far apart.
  for (const cars of [[], [{ ...a, ride: undefined, cond: 1 / 3, z: NaN, x: -0, s: 999_999_999.999, prog: 0, best: 0.001, h: -3.141, steer: 1e12 }], [{ ...a, s: 0.001, prog: 0.3 }, ...v.cars]]) roundTrip(freeze({ ...v, cars } as G.View));
});
