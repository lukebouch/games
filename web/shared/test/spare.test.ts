// Another connection opened beside one that has gone quiet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROTOCOL } from '../protocol.ts';
import { inRoom, page, room, type Fake } from './sessions.ts';

/** Lets time go by until `to`, with everything that is due on the way. */
function until(p: ReturnType<typeof page>, from: number, to: number) {
  for (let t = from + 0.5; t <= to; t += 0.5) {
    p.at(t);
    p.wait(500);
  }
}
/** In a room, and asked something at 6 that goes unanswered. */
function quiet() {
  const p = inRoom();
  p.wait();
  p.sock().hears({ t: 'sync', at: 5, clock: 0 });
  p.at(6);
  p.wait();
  p.take();
  return p;
}
test('a connection gone quiet has another opened beside it, and moves to it only once the server lets them in there', () => {
  const p = quiet();
  const first = p.sock();
  until(p, 6, 8.5);
  assert.equal(p.socks.length, 1, 'a second or two is only slow');
  until(p, 8.5, 9);
  assert.equal(p.socks.length, 2);
  const second = p.sock();
  assert.deepEqual([second.said, first.closed, p.s.connected], [[], false, true]);
  second.opens();
  assert.deepEqual(second.said, [
    { t: 'join', protocol: PROTOCOL, name: 'Ann', code: 'ABC', token: 'key', back: true },
  ]);
  p.take();
  first.hears({ t: 'view', n: 0, view: 'v', own: 'o' });
  assert.deepEqual(p.take(), ['view v o'], 'the first is heard meanwhile');
  first.dies(4001); // the server has moved them over, which is no other tab
  second.hears({ t: 'joined', protocol: PROTOCOL, id: 1, code: 'ABC', token: 'key', created: false });
  assert.deepEqual([p.s.joined, p.s.error, p.take()], [true, '', ['changed', 'reset', 'entered again', 'changed']]);
  first.hears({ t: 'view', n: 0, view: 'late', own: null });
  assert.deepEqual(p.take(), []);
  second.dies();
  p.wait(0);
  assert.equal(p.socks.length, 3, 'from then on it is the connection');
});
test('a slow or stuck connection that speaks first is kept, and no more are opened for a while', () => {
  const p = quiet();
  const first = p.sock();
  until(p, 6, 9);
  const second = p.sock();
  first.hears({ t: 'sync', at: 6, clock: 0 });
  second.opens();
  assert.deepEqual([first.closed, second.closed, second.said, p.s.connected], [false, true, [], true]);
  second.dies();
  assert.deepEqual([p.s.joined, p.s.notice], [true, '']);
  until(p, 9, 13);
  assert.equal(p.socks.length, 2, 'quiet again, but too soon');
  first.hears({ t: 'sync', at: 9, clock: 0 });
  until(p, 13, 18.5);
  assert.equal(p.socks.length, 2);
  until(p, 18.5, 19);
  assert.equal(p.socks.length, 3);
});
test('turned away on the other connection, or cut off there, they stay on the one they have', () => {
  for (const no of [
    (f: Fake) => f.hears({ t: 'error', text: 'Too many connections from your network. Try again in a minute.' }),
    (f: Fake) => f.dies(),
  ]) {
    const p = quiet();
    const first = p.sock();
    until(p, 6, 9);
    const second = p.sock();
    second.opens();
    p.take();
    no(second);
    second.dies(1013);
    assert.deepEqual([p.s.joined, p.s.error, p.s.connected, first.closed], [true, '', true, false]);
    first.hears({ t: 'view', n: 0, view: 'v', own: 'o' });
    assert.equal(p.take().at(-1), 'view v o');
    until(p, 9, 15);
    assert.equal(first.closed, false);
    until(p, 15, 16.5);
    assert.deepEqual([first.closed, p.s.notice], [true, 'Reconnecting…'], 'it is still given up on if it stays quiet');
  }
});
test('awake again, or back on the network, a quiet connection is doubted sooner', () => {
  const p = inRoom();
  p.wait();
  p.sock().hears({ t: 'sync', at: 5, clock: 0 });
  p.at(6);
  p.s.nudge();
  until(p, 6, 7);
  assert.equal(p.socks.length, 2);
});
test('while it opens another, taken out or restarting still ends it or waits', () => {
  for (const code of [4005, 1012]) {
    const p = quiet();
    until(p, 6, 9);
    const [first, second] = p.socks;
    first.dies(code);
    second.opens();
    assert.deepEqual(
      [p.s.joined, p.s.restarting, second.closed, second.said],
      [code === 1012, code === 1012, true, []],
    );
  }
});
test('a page that was held up reads what has come before it doubts the connection', () => {
  const p = quiet();
  p.at(10);
  p.wait();
  assert.equal(p.socks.length, 1);
  p.sock().hears({ t: 'sync', at: 6, clock: 0 });
  until(p, 10, 11);
  assert.equal(p.socks.length, 1);
});
test('a page that had just asked for a compressed connection, which then goes quiet, leaves none of the three open', () => {
  const p = inRoom();
  p.sock().hears({ t: 'room', room: room({ phase: 'match', matches: 1 }) });
  for (const [at, took] of [
    [10, 0.2],
    [11, 0.7],
    [12, 1.2],
  ]) {
    p.at(at + took);
    p.sock().hears({ t: 'sync', at, clock: 0 });
  }
  const [first, second] = p.socks;
  p.wait();
  second.opens('permessage-deflate');
  until(p, 13.2, 16.7);
  const third = p.sock();
  assert.deepEqual([p.socks.length, third.small], [3, true]);
  third.opens('permessage-deflate');
  third.hears({ t: 'joined', protocol: PROTOCOL, id: 1, code: 'ABC', token: 'key', created: false });
  assert.deepEqual([first.closed, second.closed, third.closed, p.s.joined], [true, true, false, true]);
});
