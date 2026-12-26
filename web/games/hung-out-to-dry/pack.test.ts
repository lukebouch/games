// Views travel with every plane's place in one list: what a browser unpacks is exactly what the match made.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as rules from './rules.ts';
import { hungOutToDry } from './match.ts';
import { wire, type WireView } from './wire.ts';
import { testMatch } from '../../kit/testing/match.ts';

function freeze<T>(v: T): T {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) {
    Object.freeze(v);
    for (const k of Object.keys(v)) freeze((v as Record<string, unknown>)[k]);
  }
  return v;
}
const json = (v: unknown) => JSON.stringify(v);

/** Checks one view, and says what it was packed as. */
function roundTrip(v: rules.View): WireView {
  const was = json(v);
  freeze(v);
  const w = wire.pack(v) as WireView;
  assert.notEqual(w, v, 'packed, not sent as it is');
  assert.equal(json(v), was, 'pack changed the view');
  assert.ok(w.players.every(p => !('p' in p)));
  assert.equal(w.p.length, v.players.length * 7);
  // Every number in the list can move by steps.
  assert.ok(w.p.every(x => Math.round(x * 1000) / 1000 === x));
  const sent = freeze(JSON.parse(json(w)));
  assert.equal(json(wire.unpack(sent)), was);
  return w;
}

test(
  'every view of a robot match unpacks to what the match made, from the start to the end, through ' +
    'crashes, late joins and a spectator',
  () => {
    const t = testMatch(hungOutToDry, 3, { mode: 1, robots: 0, minutes: 2 }, { seed: 2 });
    const seen = {
      views: 0,
      ready: 0,
      over: 0,
      out: 0,
      safe: 0,
      boosting: 0,
      crashes: 0,
      loose: 0,
      noLoose: 0,
      trails: 0,
      steady: 0,
      joined: 0,
    };
    let last: WireView | null = null;
    const check = (v: rules.View) => {
      const w = roundTrip(v);
      seen.views++;
      if (v.phase === 'ready') seen.ready++;
      if (v.phase === 'over') seen.over++;
      if (v.players.some(p => p.f & rules.IS_OUT)) seen.out++;
      if (v.players.some(p => p.f & rules.SAFE)) seen.safe++;
      if (v.players.some(p => p.f & rules.BOOSTING)) seen.boosting++;
      if (v.loose) seen.loose++;
      else seen.noLoose++;
      if (v.trails) seen.trails++;
      for (const e of v.events) {
        if (e.e === 'crash') seen.crashes++;
      }
      if (last && last.p.length === w.p.length) seen.steady++;
      last = w;
    };
    const step = () => {
      t.tick(2);
      check(t.view());
    };
    check(t.view());
    // Their connections drop, so robots fly their planes.
    for (const id of [1, 2, 3]) t.leave(id);
    for (let i = 0; i < 30 * 40; i++) step();
    // Someone arrives late and gets a seat of their own, and a robot to keep the teams even; someone else takes that
    // robot over; and a spectator: each makes the next view carry everything.
    const n = t.m.seats.list.length;
    t.join();
    step();
    t.join();
    step();
    if (t.m.seats.list.length > n) seen.joined++;
    const fan = t.watch();
    check(fan.view);
    // One of them goes for good.
    t.remove(t.people.at(-1)!.id);
    step();
    t.join(1);
    step();
    // Back at the controls, and never turning, which sooner or later ends at a mountain.
    for (let i = 0; i < 30 * 120 && !t.over; i++) {
      t.input(1, { seq: i + 1, x: 0, y: 0, boost: false, fire: false, roll: false, at: 0 });
      step();
    }
    for (let i = 0; i < 10; i++) check(t.view());
    for (const [k, n] of Object.entries(seen)) assert.ok(n > 0, `${k}: ${n}`);
    assert.ok(seen.steady > seen.views * 0.9, `the list kept its length in ${seen.steady} of ${seen.views}`);
  },
);

test('a view in which some plane has no place, or one that is not seven whole centimetres and the rest, travels as it is', () => {
  const t = testMatch(hungOutToDry, 2, { robots: 0 });
  const v = t.view() as rules.View;
  const a = v.players[0];
  const [x, ...rest] = a.p;
  const { p: _, ...bare } = a;
  for (const odd of [
    bare,
    { ...a, p: a.p.slice(0, 6) },
    { p: a.p, ...bare },
    { ...a, p: [x + 0.001, ...rest] },
    { ...a, p: [NaN, ...rest] },
    { ...a, p: null },
  ] as rules.Plane[]) {
    const w = freeze({ ...v, players: [v.players[1], odd] });
    assert.equal(wire.pack(w), w);
    assert.equal(json(wire.unpack(JSON.parse(json(w)))), json(w));
  }
  // And one that is packs as ever, with nobody in it too.
  for (const w of [
    { ...v, players: [] },
    { ...v, players: [{ ...a, p: [-0, -1e6, 1234567.89, -3.141, 0.001, -0.01, 0.07] }] },
  ] as rules.View[])
    roundTrip(w);
});
