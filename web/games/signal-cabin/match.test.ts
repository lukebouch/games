import { test } from 'node:test';
import assert from 'node:assert/strict';
import { testMatch } from '../../kit/testing/match.ts';
import { signalCabin } from './match.ts';
import { district, post } from './rail.ts';

const start = (n = 1, extra = {}) => testMatch(signalCabin, n, { trains: 8, robots: 0, ...extra });
function open(n = 1) {
  const t = start(n);
  assert.ok(t.until(m => m.view().trains.length > 0, 8));
  return t;
}

test('only the assigned operator can change a switch, once per tap', () => {
  const t = open(2);
  const set = { point: 0, serial: 0 };
  t.input(2, set);
  t.input(17, set);
  assert.equal(t.m.view().points[0].thrown, false);
  assert.equal(t.own(2).ack, 0);
  const before = t.m.view();
  t.input(1, set);
  t.input(1, set);
  assert.deepEqual(t.m.view().points[0], { thrown: true, serial: 1 });
  assert.equal(t.own(1).ack, 1);
  assert.equal(before.points[0].thrown, false, 'an earlier view stays as it was');
  t.input(1, { point: 0, serial: 1 });
  assert.equal(t.m.view().points[0].thrown, false);
  assert.equal(t.own(1).ack, 2);
  assert.equal(t.watch().own, null);
  assert.equal(signalCabin.parse!({ point: 8, serial: 0 }), null);
  assert.equal(signalCabin.parse!({ point: -1, serial: 0 }), null);
  assert.equal(signalCabin.parse!({ point: 1.5, serial: 9 }), null);
});

test('a late tap for a train that just passed leaves the next one alone', () => {
  const t = open();
  assert.ok(t.until(m => m.view().trains[0]?.from === 0, 5));
  t.input(1, { point: 0, serial: 0 });
  assert.equal(t.m.view().points[0].thrown, false);
  assert.equal(t.own(1).ack, 0);
});

test('points are shut during the countdown and when the last train pulls in', () => {
  const t = start();
  t.input(1, { point: 0, serial: 0 });
  assert.equal(t.own(1).ack, 0);
  assert.ok(t.until(m => m.view().phase === 'over', 120));
  const v = t.m.view();
  assert.equal(v.trains.length, 0);
  assert.equal(v.missed, 8);
  assert.equal(v.wrong, 0);
  assert.equal(v.delivered, 0);
  t.input(1, { point: 0, serial: v.points[0].serial });
  assert.equal(t.own(1).ack, 0);
  t.run(6);
  assert.match(t.m.result!, /0 of 8/);
  assert.equal(t.m.accepting(), false);
});

test('a human crew can deliver every train by following only what appears on screen', () => {
  for (const crew of [1, 3, 8]) {
    const t = start(crew, { trains: 16, interval: 150 });
    for (let i = 0; i < 800 && !t.over; i++) {
      const v = t.m.view();
      for (const f of v.trains) {
        if (f.to >= 8 || f.due - v.time > 60) continue;
        const need = f.to % 2 ? f.destination % 2 === 1 : district(f.destination) === f.to;
        if (v.points[f.to].thrown !== need)
          t.input(1 + post(f.to, crew), { point: f.to, serial: v.points[f.to].serial });
      }
      t.tick(9);
    }
    assert.equal(t.m.view().delivered, 16);
    assert.equal(t.m.view().best, 16);
    assert.equal(t.m.view().streak, 16);
    assert.match(t.m.result!, /16 of 16/);
    assert.match(t.m.journal(), /arrival/);
    assert.equal(t.m.monitor().facts.Delivered, 16);
  }
});

test('an operator is covered while offline and takes the same post back', () => {
  const t = open(2);
  t.leave(1);
  assert.equal(t.m.view().players[0].automatic, true);
  t.input(1, { point: 0, serial: 0 });
  assert.equal(t.own(1).ack, 0);
  assert.ok(t.until(m => m.view().delivered > 0, 10));
  t.join(1);
  assert.equal(t.m.view().players[0].automatic, false);
  t.remove(1);
  const substitute = t.m.view().players[0];
  assert.equal(substitute.automatic, true);
  const visitor = t.join();
  const { players } = t.m.view();
  assert.equal(players.length, 2);
  assert.equal(players[0].id, visitor.id);
  assert.equal(players[0].automatic, false);
  assert.equal(t.own(visitor.id).ack, 0);
});

test('on every timetable a crew of signal robots can bring in every train', () => {
  for (const interval of [150, 240, 330]) {
    const t = start(1, { robots: 7, interval, trains: 24 });
    t.remove(1);
    t.run(180);
    assert.equal(t.m.view().delivered, 24);
    assert.equal(t.m.view().best, 24);
    assert.ok(t.m.result);
  }
});
