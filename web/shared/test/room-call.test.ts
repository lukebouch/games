// The voice call of a room: who may be in it, who lets them in, and what each is sent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOST } from '../server/connection.ts';
import { read } from '../server/messages.ts';
import { Room, type Player } from '../server/room.ts';
import { setup } from './rooms.ts';

test('everyone let into the call is given the relay, and each new login for it', () => {
  const {
    room,
    ps: [a, b],
    got,
  } = setup(3);
  const told = (i: number) => got[i].filter(m => m.t === 'call');
  let relay = { urls: ['turn:x'], username: 'one', credential: 'c' };
  Room.relay = () => relay;
  try {
    room.call(a, true, false);
    room.call(b, true, false);
    assert.deepEqual([told(0), told(1)], [[{ t: 'call', call: 1, relay }], []]); // not to someone still asking
    room.answer(a, b.id, true);
    const old = relay;
    relay = { ...relay, username: 'two' };
    room.relayed();
    assert.deepEqual(told(1), [
      { t: 'call', call: 2, relay: old },
      { t: 'call', call: 2, relay },
    ]);
    assert.deepEqual(told(2), []);
  } finally {
    Room.relay = () => undefined;
  }
});

test('the voice call outlasts matches, and only those in it can signal each other', () => {
  const {
    room,
    ps: [a, b, c],
    got,
    run,
    seen,
  } = setup(3);
  const signals = (i: number) => got[i].filter(m => m.t === 'signal');
  room.call(a, true, false);
  room.call(b, true, true);
  room.answer(a, b.id, true);
  run(0.1);
  assert.deepEqual(
    got[0].find(m => m.t === 'call'),
    { t: 'call', call: 1 },
  );
  assert.deepEqual(
    seen(2).players.map(p => [p.voice, p.muted]),
    [
      [1, false],
      [2, true],
      [undefined, undefined],
    ],
  );
  room.signal(b, a.id, 1, 2, 'hi');
  assert.deepEqual(signals(0), [{ t: 'signal', from: b.id, call: 2, data: 'hi' }]);
  room.signal(c, a.id, 1, 0, 'x');
  room.signal(b, c.id, 0, 2, 'x');
  room.signal(b, a.id, 9, 2, 'x');
  room.signal(b, a.id, 1, 1, 'x');
  room.signal(b, b.id, 2, 2, 'x');
  assert.deepEqual([signals(0).length, signals(1).length, signals(2).length], [1, 0, 0]);
  room.call(a, true, true); // muting is the same call
  room.pick(a, 'one');
  room.start(a);
  run(0.1);
  room.toSetup(a);
  run(0.1);
  assert.deepEqual([seen(1).players[0].voice, seen(1).players[0].muted], [1, true]);
  room.call(a, false, false);
  room.call(a, true, false);
  assert.equal(a.voice, 3);
  room.join('p0', 't0', () => {}, undefined, true);
  assert.equal(a.voice, 3); // the same page, back on a new connection
  room.join('p0', 't0', () => {});
  assert.equal(a.voice, 0); // another page
  // Only disconnected, they may come back to it, and those talking to them may still hear them meanwhile.
  room.leave(b);
  run(0.1);
  assert.equal(seen(2).players[1].voice, 2);
  room.join('p1', 't1', () => {}, undefined, true);
  room.leave(b, true);
  run(0.1);
  assert.equal(seen(2).players[1].voice, undefined);
});

test('only the host is in the call at once: anyone else asks, and is in only once the host says yes', () => {
  const {
    room,
    ps: [a, b, c],
    got,
    run,
    seen,
  } = setup(3);
  const told = (i: number) => got[i].filter(m => m.t === 'call' || m.t === 'nocall' || m.t === 'signal');
  room.call(a, true, false);
  room.call(b, true, false);
  run(0.1);
  assert.deepEqual(
    seen(2).players.map(p => [p.voice, p.asking]),
    [
      [1, undefined],
      [undefined, true],
      [undefined, undefined],
    ],
  );
  assert.deepEqual(told(1), []);
  // Nothing of theirs is passed on, whatever they send, and nobody else can answer for the host.
  room.signal(b, a.id, 1, 1, 'x');
  room.signal(b, a.id, 1, 2, 'x');
  room.signal(a, b.id, 2, 1, 'x');
  room.answer(b, b.id, true);
  room.answer(c, b.id, true);
  room.answer(a, c.id, true);
  assert.deepEqual([told(0), told(1), told(2)], [[{ t: 'call', call: 1 }], [], []]);
  assert.ok(!b.voice);
  room.call(b, true, true);
  run(0.1); // asking again, or muting, changes nothing
  assert.deepEqual([b.voice || 0, seen(0).players[1].asking, b.muted], [0, true, true]);
  room.answer(a, b.id, true);
  run(0.1);
  assert.deepEqual(told(1), [{ t: 'call', call: 2 }]);
  assert.deepEqual(
    seen(2).players.map(p => [p.voice, p.asking]),
    [
      [1, undefined],
      [2, undefined],
      [undefined, undefined],
    ],
  );
  room.signal(b, a.id, 1, 2, 'hi');
  assert.deepEqual(told(0).at(-1), { t: 'signal', from: b.id, call: 2, data: 'hi' });
  // Let in once, they are let in again without asking: after hanging up, a reload, a match, and a new host.
  room.call(b, false, false);
  room.call(b, true, false);
  assert.equal(b.voice, 3);
  room.join('p1', 't1', s => got[1].push(JSON.parse(s)));
  assert.equal(b.voice, 0);
  room.call(b, true, false);
  assert.equal(b.voice, 4);
  room.pick(a, 'one');
  room.start(a);
  run(0.1);
  room.toSetup(a);
  run(0.1);
  room.handOver(a, c.id);
  room.call(b, false, false);
  room.call(b, true, false);
  assert.equal(b.voice, 5);
});

test('someone the host says no to is told, and can ask again only after a while, longer each time', () => {
  const {
    room,
    ps: [a, b],
    got,
    run,
    seen,
  } = setup(2);
  const no = () => got[1].filter(m => m.t === 'nocall');
  room.call(b, true, false);
  room.answer(a, b.id, false);
  run(0.1);
  assert.deepEqual(no(), [{ t: 'nocall', refused: true, wait: 60 }]);
  assert.deepEqual([b.voice || 0, seen(0).players[1].asking], [0, undefined]);
  room.answer(a, b.id, true);
  assert.ok(!b.voice); // nobody is let in who isn't asking
  run(30);
  room.call(b, true, false);
  run(0.1);
  assert.deepEqual(no().at(-1), { t: 'nocall', refused: true, wait: 30 });
  assert.equal(seen(0).players[1].asking, undefined);
  run(30);
  room.call(b, true, false);
  run(0.1);
  assert.equal(seen(0).players[1].asking, true);
  room.answer(a, b.id, false);
  assert.deepEqual(no().at(-1), { t: 'nocall', refused: true, wait: 120 });
  // Stopping asking and asking again at once only flashes up for the host so often.
  run(120);
  room.call(b, true, false);
  room.call(b, false, false);
  room.call(b, true, false);
  assert.deepEqual(no().at(-1), { t: 'nocall', refused: true, wait: 5 });
  run(5);
  room.call(b, true, false);
  assert.equal(b.asking, true);
});

test('a new host takes over answering, nobody gets in while there is none, and the role goes to someone in the call first', () => {
  const {
    room,
    ps: [a, b, c, d],
    run,
    seen,
  } = setup(4);
  room.call(a, true, false);
  room.call(b, true, false);
  room.answer(a, b.id, true);
  room.call(c, true, false);
  room.call(d, true, false);
  // The host away, those asking wait.
  room.leave(a);
  run(10);
  assert.deepEqual([c.voice || 0, c.asking, room.host], [0, true, a.id]);
  // Gone, the role goes to someone in the call rather than to whoever joined earlier, and they answer.
  run(6);
  assert.equal(seen(2).host, b.id);
  assert.deepEqual([c.asking, d.asking], [true, true]);
  room.answer(b, c.id, true);
  assert.ok(c.voice);
  // The host is always let in: handed the role while asking, they are in.
  room.handOver(b, d.id);
  assert.ok(d.voice);
  run(0.1);
  assert.deepEqual(
    seen(2).players.map(p => p.asking),
    [undefined, undefined, undefined],
  );
});

test('how the call goes for someone is only kept for the call they are in', () => {
  const {
    room,
    ps: [a],
  } = setup(1);
  room.call(a, true, false);
  a.line = { call: a.voice!, mic: true, silent: false, held: false, relay: false, links: [] };
  assert.equal(room.reading(a).line, a.line);
  room.call(a, false, false);
  assert.equal(room.reading(a).line, undefined);
  room.call(a, true, false);
  assert.equal(room.reading(a).line, undefined);
});

test('only an admin turns someone up or down for everyone, and it holds if they leave and come back', () => {
  const {
    room,
    ps: [a, b, c],
    seen,
    run,
  } = setup(3);
  const trim = () => (run(0.1), seen(2).players.find(p => p.name === b.name)?.trim);
  b.voice = 1;
  room.trim(a, b.id, -6);
  assert.equal(trim(), undefined, 'the host isn’t enough');
  c.admin = true;
  room.trim(c, a.id, -6);
  assert.equal(room.reading(a).trim, 0, 'not in the call');
  room.trim(c, b.id, -6);
  assert.equal(trim(), -6);
  assert.ok(room.help(b.id, { do: 'trim', db: -9 }), 'as from the admin page');
  assert.equal(trim(), -9);
  assert.equal(Room.restore(room.save(), []).players[1].trim, -9);
  Object.assign(b, { connected: false });
  run(16);
  assert.equal(room.players.length, 2);
  const back = room.join(b.name, b.token, () => {}) as Player;
  assert.notEqual(back.id, b.id);
  room.call(back, true, false);
  room.help(back.id, { do: 'letin' });
  assert.equal(trim(), -9);
  for (const db of [-99, 99, 1.5, '3']) assert.equal(read(JSON.stringify({ t: 'trim', id: 1, db })), null);
});

test('everyone is told how much to even someone out by, but only for the call they are in', () => {
  const {
    room,
    ps: [a],
    seen,
    run,
  } = setup(2);
  const auto = () => (run(0.1), seen(1).players[0].auto);
  const says = (call: number, by?: number) =>
    room.sounds(a, {
      call,
      mic: true,
      silent: false,
      held: false,
      relay: false,
      links: [],
      speech: { noise: -60, auto: by },
    });
  room.call(a, true, false);
  says(a.voice! + 1, -5);
  assert.equal(auto(), undefined);
  says(a.voice!, -5);
  assert.equal(auto(), -5);
  says(a.voice!);
  assert.equal(auto(), -5, 'after a reload, until they have talked enough again');
  says(a.voice!, 0);
  assert.equal(auto(), undefined);
});

test('what a page says of a full call is short enough to be taken', () => {
  const links = Array.from({ length: 23 }, (_, i) => [1000 + i, 1, 'rr', 12_345, 12.3, 1, 100]);
  const speech = { noise: -80, now: -26, loud: -26, auto: -12 };
  const text = JSON.stringify({
    t: 'voice',
    call: 1234,
    mic: true,
    silent: false,
    held: false,
    relay: true,
    speech,
    links,
  });
  assert.ok(text.length <= MOST, `${text.length} characters`);
  assert.ok(read(text));
  assert.equal(read(text.replace('"rr"', '"<b>"')), null);
});
