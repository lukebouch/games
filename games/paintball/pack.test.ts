// Views travel with everyone's places in one list: what a browser unpacks is exactly what the match made.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import { paintball, type PaintballMatch } from './match.ts';
import { testMatch } from '../../kit/testing/match.ts';

mock.method(performance, 'now', () => 0);

function freeze<T>(v: T): T {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) { Object.freeze(v); for (const k of Object.keys(v)) freeze((v as Record<string, unknown>)[k]); }
  return v;
}
const json = (v: unknown) => JSON.stringify(v);

/** Checks one view, and says what it was packed as. */
function roundTrip(v: K.View): K.WireView {
  const was = json(v);
  freeze(v);
  const w = K.wire.pack(v) as K.WireView;
  assert.notEqual(w, v, 'packed, not sent as it is');
  assert.equal(json(v), was, 'pack changed the view');
  assert.ok(w.players.every(p => !('p' in p)));
  assert.equal(w.p.length, v.players.filter(p => p.p).length * 5);
  const sent = freeze(JSON.parse(json(w)));
  assert.equal(json(K.wire.unpack(sent)), was);
  return w;
}

test('every view of a robot match unpacks to what the match made, through deaths, a late join, a spectator and the helicopter', () => {
  const t = testMatch<PaintballMatch>(paintball, 1, { map: G.LARGE[0], fill: 3, mode: G.TEAM_BATTLE, copter: 1 }, { seed: 3 }), { m } = t;
  const seen = { views: 0, full: 0, deaths: 0, backs: 0, copter: 0, flying: 0, steady: 0 };
  let last: K.WireView | null = null;
  const check = (v: K.View) => {
    const w = roundTrip(v);
    seen.views++;
    if (v.full) seen.full++;
    if (v.copter) seen.copter++;
    if (v.players.some(p => p.f & K.FLYING)) seen.flying++;
    for (const e of v.events) { if (e.e === 'out') seen.deaths++; if (e.e === 'back') seen.backs++; }
    if (last && last.p.length === w.p.length) seen.steady++;
    last = w;
  };
  const me = t.people[0].id;
  let seq = 0;
  const step = (k: Partial<K.Control> = {}) => {
    t.input(me, { a: 'run', k: [K.pack(++seq, K.tidy({ ...K.IDLE, ...k }))] });
    t.tick(2);
    check(t.view());
  };
  for (let i = 0; i < 30 * 40 && !t.over; i++) step();
  // Someone arrives late, and a spectator: both make the next view carry everything.
  t.join();
  step();
  const fan = t.watch();
  check(fan.view);
  assert.deepEqual(fan.own, { ack: 0 });
  // Into the helicopter, once it is on its pad.
  const c = m.copter!;
  assert.ok(t.until(() => c.state === 'ready', 60));
  const p = m.find(me)!;
  // Again if they were splatted on the way in.
  for (let tries = 0; tries < 5 && !(p.alive && p.body.fly); tries++) {
    assert.ok(t.until(() => p.alive && c.state === 'ready', 60));
    p.body = P.newBody(c.body.x + 2, c.body.y, c.body.z, p.team); p.body.ground = true;
    for (let i = 0; i < G.COPTER_BOARD && !(p.alive && p.body.fly); i++) step({ b: K.ACT });
  }
  for (let i = 0; i < 30 * 20 && !t.over; i++) step({ fwd: 1, b: i < 30 ? K.JUMP : 0 });
  for (const [k, n] of Object.entries(seen)) assert.ok(n > 0, `${k}: ${n}`);
  assert.ok(seen.steady > seen.views / 2, `the list kept its length in ${seen.steady} of ${seen.views}`);
});

test('a view in which ALIVE does not say who has a place travels as it is', () => {
  const t = testMatch<PaintballMatch>(paintball, 2, { map: 0 }), v = t.view() as K.View;
  for (const odd of [{ ...v.players[0], f: v.players[0].f & ~K.ALIVE }, { ...v.players[0], p: undefined, f: K.ALIVE }]) {
    const w = freeze({ ...v, players: [odd, ...v.players.slice(1)] });
    assert.equal(K.wire.pack(w), w);
    assert.equal(json(K.wire.unpack(JSON.parse(json(w)))), json(w));
  }
});
