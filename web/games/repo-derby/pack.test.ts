// Views travel with what moves in one list: what a browser unpacks is exactly what the match made.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import { repoDerby } from './match.ts';
import { wire, type WireView } from './wire.ts';
import { testMatch } from '../../kit/testing/match.ts';

function freeze<T>(v: T): T {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) { Object.freeze(v); for (const k of Object.keys(v)) freeze((v as Record<string, unknown>)[k]); }
  return v;
}
const json = (v: unknown) => JSON.stringify(v);

/** Checks one view, and says what it was packed as. */
function roundTrip(v: G.View): WireView {
  const was = json(v);
  freeze(v);
  const w = wire.pack(v) as WireView;
  assert.notEqual(w, v, 'packed, not sent as it is');
  assert.equal(json(v), was, 'pack changed the view');
  assert.ok(w.players.every(p => !('tow' in p) && !('laps' in p)));
  assert.equal(w.h.length, v.trucks.filter(t => t.on === true).length * 13 + 11);
  // Every number in the list can move by steps.
  assert.ok(w.h.every(x => Math.round(x * 1000) / 1000 === x));
  const sent = freeze(JSON.parse(json(w)));
  assert.equal(json(wire.unpack(sent)), was);
  return w;
}

/** Plays a robot race to its end, someone dropping, coming back, arriving late and watching on the way. */
function race(n: number, settings: Partial<G.Settings>, seed: number) {
  const t = testMatch(repoDerby, n, settings, { seed });
  const seen = { views: 0, grid: 0, race: 0, over: 0, towing: 0, loose: 0, parked: 0, steady: 0 };
  let last: WireView | null = null;
  const check = (v: G.View) => {
    const w = roundTrip(v);
    seen.views++;
    seen[v.phase]++;
    if (v.wreck.by) seen.towing++; else seen.loose++;
    if (v.trucks.some(b => !b.on)) seen.parked++;
    if (last && last.h.length === w.h.length) seen.steady++;
    last = w;
  };
  const step = () => { t.tick(2); check(t.view()); };
  check(t.view());
  for (let i = 0; i < 30 * 3; i++) step();
  // Their connections drop, so their trucks are parked, and robots race.
  for (let id = 1; id <= n; id++) t.leave(id);
  for (let i = 0; i < 30 * 40; i++) step();
  // One comes back; someone arrives late, and a robot gives up their seat; a spectator; and one goes for good.
  t.join(1); step();
  const late = t.join(); step();
  check(t.watch().view);
  for (let i = 0; i < 30 * 5; i++) step();
  t.leave(late.id); step();
  t.remove(late.id); step();
  for (let i = 0; i < 30 * 600 && !t.over; i++) step();
  for (let i = 0; i < 10; i++) check(t.view());
  for (const [k, c] of Object.entries(seen)) assert.ok(c > 0, `${k}: ${c}`);
  assert.ok(seen.steady > seen.views * 0.97, `the list kept its length in ${seen.steady} of ${seen.views}`);
}

test('every view of a robot race unpacks to what the match made, from the grid to the end, through tows, drops, a late joiner and a spectator', () => {
  race(1, {}, 1);
});

test('and so with eight trucks, one lap, an enormous wreck and other luck', () => {
  race(2, { bots: 8, laps: 1, weight: 2, time: 3 }, 7);
});

test('a view in which a truck, the wreck or a player is not as the match makes it, or a moving number is not to the thousandth, travels as it is', () => {
  const t = testMatch(repoDerby, 2, { bots: 3 });
  t.run(8);
  const v = t.view() as G.View, [a, ...rest] = v.trucks, { x: _, ...noX } = a;
  const p = v.players.find(q => q.id === a.id)!, others = v.players.filter(q => q !== p);
  const { laps, ...pNoLaps } = p;
  const odd: Partial<G.View>[] = [
    // Trucks.
    { trucks: [noX as G.View['trucks'][0], ...rest] }, { trucks: [{ ...noX, x: a.x }, ...rest] }, { trucks: [{ ...a, extra: 1 } as G.View['trucks'][0], ...rest] },
    ...[0.0001, NaN, null, 1e9, '1', undefined, -1e9].map(x => ({ trucks: [{ ...a, x } as unknown as G.View['trucks'][0], ...rest] })),
    { trucks: [{ ...a, tow: 1 / 3 }, ...rest] }, { trucks: [{ ...a, dx: 0.0005 }, ...rest] },
    // The wreck.
    { wreck: { ...v.wreck, grip: Math.PI } }, { wreck: { ...v.wreck, loose: null as unknown as number } }, { wreck: (({ by, ...o }) => ({ ...o, by }))(v.wreck) },
    { wreck: null as unknown as G.View['wreck'] }, { wreck: [] as unknown as G.View['wreck'] },
    // Players.
    { players: [...others, { ...p, tow: p.tow + 1 }] }, { players: [...others, { ...p, laps: laps + 1 }] }, { players: [...others, { ...pNoLaps, laps }] },
    { players: [...others, { ...p, id: 99 }] }, { players: [...others, { ...p, id: a.id + 0.5 }] }, { players: [...others, { ...p, more: 1 } as G.PlayerView] },
  ];
  for (const change of odd) {
    const w = freeze({ ...v, ...change } as G.View);
    assert.equal(wire.pack(w), w, json(change));
    assert.equal(json(wire.unpack(JSON.parse(json(w)))), json(w));
  }
  // A parked truck goes as it is, whatever is in it.
  roundTrip({ ...v, trucks: [{ ...a, on: false, x: NaN, vx: 1 / 3 }, ...rest] });
  roundTrip({ ...v, trucks: [{ ...a, on: 1 as unknown as boolean, x: 1 / 3 }, ...rest] });
  // And what is to the thousandth packs as ever, with no trucks or players too, -0 and the largest numbers there are.
  roundTrip({ ...v, trucks: [], players: [] });
  roundTrip({ ...v, trucks: [{ ...a, x: -0, y: 999999999.999, z: -999999999.999, off: 0.001 }, ...rest], wreck: { ...v.wreck, a: -0.007 } });
});
