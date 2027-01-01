import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../client/session.ts';
import type { Socket } from '../client/connection.ts';
import { blocked, canHandOver, heirs, moved, range, runs, sitting } from '../client/facts.ts';
import { PROTOCOL, SPECTATOR, type ClientMsg, type RoomView, type ServerMsg } from '../protocol.ts';

type Fake = Socket & {
  said: ClientMsg[];
  closed: boolean;
  /** Whether it was to be compressed. */
  small: boolean;
  opens(extensions?: string): void;
  hears(m: ServerMsg): void;
  dies(code?: number): void;
};
function fake(small: boolean): Fake {
  const f: Fake = {
    readyState: 0,
    extensions: '',
    said: [],
    closed: false,
    small,
    onopen: null,
    onmessage: null,
    onclose: null,
    send: s => {
      f.said.push(JSON.parse(s));
    },
    close: () => {
      f.closed = true;
      (f as any).readyState = 2;
    },
    opens: (extensions = '') => {
      (f as any).extensions = extensions;
      (f as any).readyState = 1;
      f.onopen?.({});
    },
    hears: m => f.onmessage?.({ data: JSON.stringify(m) }),
    dies: (code = 1006) => {
      (f as any).readyState = 3;
      f.onclose?.({ code });
    },
  };
  return f;
}
const person = (id: number, connected = true) => ({ id, name: `P${id}`, color: id, connected });
const room = (o: Partial<RoomView> = {}): RoomView => ({
  phase: 'pick',
  game: '',
  settings: {},
  roomSettings: { proximity: 1, carry: 30, radio: 1, leveling: 1 },
  host: 1,
  players: [person(1), person(2)],
  spectators: 0,
  matches: 0,
  result: null,
  music: [],
  clock: 0,
  ...o,
});
function page() {
  const socks: Fake[] = [];
  const log: string[] = [];
  const kept = new Map<string, string>();
  let due: [() => void, number][] = [];
  let clock = 5;
  const s = new Session(
    {
      open: small => {
        const f = fake(small);
        socks.push(f);
        return f;
      },
      now: () => clock,
      later: (run, ms) => {
        due.push([run, ms]);
      },
      tokens: {
        get: c => kept.get(c) ?? '',
        set: (c, t) => {
          kept.set(c, t);
        },
      },
      tv: {
        key: () => 'k',
        get: () => kept.get('tv') ?? '',
        set: c => {
          kept.set('tv', c);
        },
      },
      roomSettings: () => JSON.parse(kept.get('room') ?? '{}'),
      lasting: () => true,
      clock: { reset: () => log.push('reset'), sample: (a, b) => log.push(`sample ${a} ${b}`) },
    },
    {
      changed: () => log.push('changed'),
      entered: (again, restarted) => log.push((again ? 'entered again' : 'entered') + (restarted ? ' restarted' : '')),
      room: (now, was) => log.push(`room ${was?.phase ?? 'none'} ${now.phase}`),
      view: (v, own) => log.push(`view ${v} ${own}`),
      news: t => log.push(`news ${t}`),
      call: c => log.push(`call ${c}`),
      nocall: (r, w) => log.push(`nocall ${r} ${w}`),
      signal: (f, c, d) => log.push(`signal ${f} ${c} ${d}`),
      help: h => log.push(`help ${JSON.stringify(h)}`),
      tune: (m, o) => log.push(`tune ${m} ${JSON.stringify(o)}`),
      unlocked: (c, r) => log.push(`unlocked ${c} ${r}`),
      adrift: () => log.push('adrift'),
      left: () => log.push('left'),
    },
  );
  const sock = () => socks.at(-1)!;
  /** Runs what is due. `ms` runs only what was due that soon. */
  const wait = (ms = Infinity) => {
    const d = due.filter(([, t]) => t <= ms);
    due = due.filter(([, t]) => t > ms);
    for (const [run] of d) run();
  };
  return {
    s,
    socks,
    sock,
    log,
    kept,
    take: () => log.splice(0),
    wait,
    at: (t: number) => {
      clock = t;
    },
  };
}
function inRoom(code = 'ABC') {
  const p = page();
  p.s.enter({ code, spectating: false, name: 'Ann' });
  p.sock().opens();
  p.sock().hears({ t: 'joined', protocol: PROTOCOL, id: 1, code: 'ABC', token: 'key', created: false });
  p.sock().hears({ t: 'room', room: room() });
  p.take();
  return p;
}

test('a room they start begins with the room settings they picked before, and one they join keeps its own', () => {
  for (const created of [true, false]) {
    const p = page();
    p.kept.set('room', '{"proximity":0}');
    p.s.enter({ code: 'ABC', spectating: false, name: 'Ann' });
    p.sock().opens();
    p.sock().hears({ t: 'joined', protocol: PROTOCOL, id: 1, code: 'ABC', token: 'key', created });
    assert.deepEqual(
      p.sock().said.filter(m => m.t === 'setroom'),
      created ? [{ t: 'setroom', key: 'proximity', value: 0 }] : [],
    );
  }
});

test('getting in: who is asking, where, and with the key from last time', () => {
  const p = page();
  p.kept.set('ABC', 'old');
  p.s.enter({ code: 'ABC', spectating: false, name: 'Ann' });
  p.sock().opens();
  assert.deepEqual(p.sock().said, [
    { t: 'join', protocol: PROTOCOL, name: 'Ann', code: 'ABC', token: 'old', back: false },
  ]);
  p.sock().hears({ t: 'joined', protocol: PROTOCOL, id: 7, code: 'ABC', token: 'key', created: true });
  assert.deepEqual(
    [p.s.id, p.s.joined, p.kept.get('ABC'), p.s.notice],
    [7, true, 'key', 'No one was using ABC, so you started a new room with it.'],
  );
  assert.deepEqual(p.take(), ['changed', 'reset', 'entered', 'changed']);
  p.sock().hears({ t: 'room', room: room() });
  assert.deepEqual(p.take(), ['room none pick', 'changed']);
  p.wait();
  assert.equal(p.sock().said.filter(m => m.t === 'sync' && m.at === 5).length, 8);
});
test('the build the server is on is kept, whichever way in', () => {
  const p = page();
  const as = (m: object) => {
    p.sock().hears(m as ServerMsg);
    return p.s.build;
  };
  p.s.enter({ code: 'ABC', spectating: false, name: 'Ann' });
  p.sock().opens();
  assert.equal(
    as({ t: 'joined', protocol: PROTOCOL, id: 1, code: 'ABC', token: 'k', created: false, build: 'a1' }),
    'a1',
  );
  assert.equal(as({ t: 'waiting', protocol: PROTOCOL, code: 'ABC', build: 'b2' }), 'b2');
  assert.equal(as({ t: 'watching', protocol: PROTOCOL, code: 'ABC', build: 'c3' }), 'c3');
  assert.equal(as({ t: 'watching', protocol: PROTOCOL, code: 'ABC' }), '', 'an older server does not say');
});
test('a room whose code was made up is not news', () => {
  const p = page();
  p.s.enter({ code: '', spectating: false, name: 'Ann' });
  p.sock().opens();
  p.sock().hears({ t: 'joined', protocol: PROTOCOL, id: 1, code: 'QQQ', token: 'key', created: true });
  assert.deepEqual([p.s.code, p.s.notice], ['QQQ', '']);
});
test('a spectator waits, gets in, and waits again when it closes', () => {
  const p = page();
  p.s.enter({ code: 'ABC', spectating: true });
  p.sock().opens();
  assert.deepEqual(p.sock().said, [{ t: 'watch', protocol: PROTOCOL, code: 'ABC' }]);
  p.sock().hears({ t: 'waiting', protocol: PROTOCOL, code: 'ABC' });
  assert.deepEqual([p.s.waiting, p.s.id, p.s.status.slice(0, 6)], [true, SPECTATOR, 'Nobody']);
  p.sock().hears({ t: 'watching', protocol: PROTOCOL, code: 'ABC' });
  p.sock().hears({ t: 'room', room: room() });
  assert.deepEqual([p.s.waiting, p.s.room?.phase, p.s.status], [false, 'pick', '']);
  p.sock().hears({ t: 'waiting', protocol: PROTOCOL, code: 'ABC' });
  assert.deepEqual([p.s.waiting, p.s.room], [true, null]);
});
test('a lost connection is tried again, and comes back as the same player', () => {
  const p = inRoom();
  const first = p.sock();
  first.dies();
  assert.deepEqual(
    [p.take(), p.s.notice, p.s.room?.phase, p.s.connected],
    [['adrift', 'changed'], 'Reconnecting…', 'pick', false],
  );
  p.wait();
  assert.equal(p.socks.length, 2);
  p.sock().opens();
  assert.deepEqual(p.sock().said, [
    { t: 'join', protocol: PROTOCOL, name: 'Ann', code: 'ABC', token: 'key', back: true },
  ]);
  p.sock().hears({ t: 'joined', protocol: PROTOCOL, id: 1, code: 'ABC', token: 'key', created: false });
  assert.deepEqual([p.s.notice, p.s.room, p.take()], ['', null, ['reset', 'entered again', 'changed']]);
  first.hears({ t: 'view', n: 0, view: 'late', own: null });
  first.dies();
  assert.deepEqual(p.take(), []);
});
test("the first try is at once, as most drops are a moment's; the rest a second apart", () => {
  const p = inRoom();
  p.sock().dies();
  p.wait(0);
  assert.equal(p.socks.length, 2);
  p.sock().dies();
  p.wait(0);
  assert.equal(p.socks.length, 2);
  p.wait(1000);
  assert.equal(p.socks.length, 3);
});
test('back in the same room as the same player is again; anywhere else, or as someone else, is not', () => {
  const p = inRoom();
  const back = (m: Partial<Extract<ServerMsg, { t: 'joined' }>> = {}) => {
    p.sock().dies();
    p.wait();
    p.sock().opens();
    p.take();
    p.sock().hears({ t: 'joined', protocol: PROTOCOL, id: 1, code: 'ABC', token: 'key', created: false, ...m });
    return p.take().filter(l => l.startsWith('entered'));
  };
  assert.deepEqual(back(), ['entered again']);
  assert.deepEqual(back({ id: 2 }), ['entered']); // forgotten meanwhile
  assert.deepEqual(back({ code: 'XYZ' }), ['entered']);
  const q = page();
  q.s.enter({ code: 'ABC', spectating: true });
  q.sock().opens();
  q.sock().hears({ t: 'watching', protocol: PROTOCOL, code: 'ABC' });
  q.sock().dies();
  q.wait();
  q.sock().opens();
  q.take();
  q.sock().hears({ t: 'watching', protocol: PROTOCOL, code: 'ABC' });
  assert.ok(q.take().includes('entered again'));
});
test('a connection the server has gone quiet on is shown as weak, and then given up for another', () => {
  const p = inRoom();
  const first = p.sock();
  p.wait();
  p.at(6);
  p.wait();
  assert.equal(first.said.filter(m => m.t === 'sync' && m.at === 6).length, 1, 'asked once a second');
  p.take();
  p.at(6.6);
  p.wait();
  assert.deepEqual([p.s.weak, p.take()], [true, ['changed']]);
  first.hears({ t: 'sync', at: 6, clock: 0 });
  assert.deepEqual([p.s.weak, Math.round(p.s.ping * 1000), p.s.sluggish], [false, 600, true]);
  p.at(7);
  p.wait();
  p.at(13);
  p.wait();
  assert.deepEqual([p.socks.length, first.closed, p.s.weak, p.s.notice], [1, false, true, '']);
  p.at(13.1);
  p.wait();
  assert.deepEqual([first.closed, p.s.weak, p.s.notice, p.s.joined], [true, false, 'Reconnecting…', true]);
  p.wait(0);
  assert.equal(p.socks.length, 2);
});
/** In a match, where each answer took that many seconds. Between them it only asks. */
function answered(...took: number[]) {
  return late(inRoom(), ...took);
}
function late(p: ReturnType<typeof page>, ...took: number[]) {
  p.sock().hears({ t: 'room', room: room({ phase: 'match', matches: 1 }) });
  let at = 10;
  for (const s of took) {
    p.at(at + s);
    p.sock().hears({ t: 'sync', at, clock: 0 });
    at++;
  }
  return p;
}
test('a page whose answers take ever longer moves to a compressed connection, and asks for one from then on', () => {
  const p = answered(0.2, 0.7, 1.2);
  const [first, second] = p.socks;
  assert.deepEqual([p.socks.length, first.small, second.small], [2, false, true]);
  // Until it is open the first one goes on.
  first.hears({ t: 'v', n: 1 });
  p.s.send({ t: 'resync' });
  assert.deepEqual([first.said.at(-1), first.closed, second.said], [{ t: 'resync' }, false, []]);
  p.take();
  second.opens('permessage-deflate');
  const { t, token, back } = second.said[0] as any;
  assert.deepEqual([t, token, back, first.closed], ['join', 'key', true, false]);
  assert.ok(!p.take().includes('adrift'));
  // What was still on its way is shown.
  first.hears({ t: 'view', n: 2, view: 'late', own: null });
  assert.equal(p.take().length, 1);
  second.hears({ t: 'joined', protocol: PROTOCOL, id: 1, code: 'ABC', token: 'key', created: false });
  assert.ok(first.closed && p.take().includes('entered again'));
  first.hears({ t: 'view', n: 3, view: 'too late', own: null });
  first.dies(4001); // the server lets go of it too, which is nothing to do with this page any more
  assert.deepEqual([p.s.joined, p.take()], [true, []]);
  second.dies();
  p.wait(0);
  assert.deepEqual([p.socks.length, p.sock().small], [3, true]);
});
test('a page stays where it is if the server or what is in between does not compress, and asks only once', () => {
  const p = answered(0.2, 0.7, 1.2);
  const [first, second] = p.socks;
  second.opens('');
  assert.deepEqual([second.closed, second.said, first.closed, p.s.connected], [true, [], false, true]);
  second.dies();
  p.at(20);
  first.hears({ t: 'sync', at: 18, clock: 0 });
  p.at(21);
  first.hears({ t: 'sync', at: 18.5, clock: 0 });
  assert.deepEqual([p.socks.length, p.s.joined], [2, true]);
  first.dies();
  p.wait(0);
  assert.equal(p.sock().small, false);
});
test('a stall, a long way to the server, and a lone slow answer are no reason to be compressed', () => {
  for (const took of [
    [0.05, 2, 1, 0.05],
    [0.6, 0.6, 0.65, 0.6],
    [0.05, 0.8, 0.05, 0.8, 0.05],
  ])
    assert.equal(answered(...took).socks.length, 1, String(took));
});
test('a viewer, whose place in a full room is not kept, stays on the connection they have', () => {
  const p = page();
  p.s.enter({ code: 'ABC', spectating: true });
  p.sock().opens();
  p.sock().hears({ t: 'watching', protocol: PROTOCOL, code: 'ABC' });
  assert.equal(late(p, 0.2, 0.7, 1.2, 1.7).socks.length, 1);
});
test('a page that is let go of while it waits for a compressed connection does not come back on it', () => {
  const p = answered(0.2, 0.7, 1.2);
  p.s.leave();
  p.sock().opens('permessage-deflate');
  assert.deepEqual([p.sock().closed, p.sock().said, p.s.joined], [true, [], false]);
  // Nor stays on either, if it had just moved.
  const q = answered(0.2, 0.7, 1.2);
  q.sock().opens('permessage-deflate');
  q.s.leave();
  assert.deepEqual(
    q.socks.map(s => s.closed),
    [true, true],
  );
});
test('a connection that never opens is given up too, and the first one says so', () => {
  const p = page();
  p.s.enter({ code: 'ABC', spectating: false, name: 'Ann' });
  p.at(11.1);
  p.wait();
  assert.deepEqual([p.sock().closed, p.s.error], [true, "Can't reach the server. Try again."]);
});
test('a nudge tries a lost connection at once, and asks an open one if it is still there', () => {
  const p = inRoom();
  p.s.nudge();
  assert.deepEqual(p.sock().said.at(-1), { t: 'sync', at: 5 });
  p.sock().dies();
  p.s.nudge();
  assert.equal(p.socks.length, 2);
  p.wait(0);
  assert.equal(p.socks.length, 2, 'the try that was due is not made as well');
  const q = page();
  q.s.nudge();
  assert.equal(q.socks.length, 0);
});
test('inputs say which match their screen was opened for, and go nowhere but over its connection', () => {
  const p = inRoom();
  const sent = () => p.sock().said.filter(m => m.t === 'input');
  const back = (matches: number) => {
    p.sock().hears({ t: 'joined', protocol: PROTOCOL, id: 1, code: 'ABC', token: 'key', created: false });
    p.sock().hears({ t: 'room', room: room({ phase: 'match', matches }) });
  };
  back(3);
  const first = p.s.sender();
  first('a');
  p.sock().hears({ t: 'room', room: room({ phase: 'match', matches: 4 }) });
  const second = p.s.sender();
  first('late');
  second('b');
  assert.deepEqual(sent(), [
    { t: 'input', match: 3, data: 'a' },
    { t: 'input', match: 3, data: 'late' },
    { t: 'input', match: 4, data: 'b' },
  ]);
  // Back in, perhaps in a new room that has got to the same number. What the old screen says, before or after, is not
  // for it.
  p.sock().dies();
  p.wait();
  p.sock().opens();
  second('before');
  back(4);
  second('after');
  p.s.sender()('c');
  assert.deepEqual(sent(), [{ t: 'input', match: 4, data: 'c' }]);
});
test('it gives up after twelve tries, counted afresh once one works', () => {
  const p = inRoom();
  const fail = (n: number) => {
    for (let i = 0; i < n; i++) {
      p.sock().dies();
      p.wait();
    }
  };
  fail(12);
  assert.ok(p.s.joined);
  p.sock().opens();
  p.sock().hears({ t: 'joined', protocol: PROTOCOL, id: 1, code: 'ABC', token: 'key', created: false });
  fail(12);
  assert.ok(p.s.joined);
  p.sock().dies();
  assert.deepEqual([p.s.joined, p.s.error, p.s.room], [false, 'Lost the connection.', null]);
  const n = p.socks.length;
  p.wait();
  assert.equal(p.socks.length, n);
});
test('the server restarting is waited out, every 2 seconds, for longer than a lost connection, and coming back says so', () => {
  const p = inRoom();
  p.sock().dies(1012);
  assert.ok(p.s.restarting);
  const n = p.socks.length;
  p.wait(1000);
  assert.equal(p.socks.length, n, 'not at once: it has only just gone');
  for (let i = 0; i < 40; i++) {
    p.wait();
    p.sock().dies();
  } // still down, and nothing says why
  assert.deepEqual([p.s.joined, p.s.restarting], [true, true]);
  p.wait();
  p.take();
  p.sock().opens();
  p.sock().hears({ t: 'joined', protocol: PROTOCOL, id: 1, code: 'ABC', token: 'key', created: false, build: 'new' });
  assert.deepEqual([p.s.restarting, p.take().includes('entered again restarted')], [false, true]);
});
test('a server that never comes back from restarting is given up on in the end', () => {
  const p = inRoom();
  p.sock().dies(1012);
  for (let i = 0; i < 85; i++) {
    p.wait();
    p.sock().dies();
  }
  assert.deepEqual(
    [p.s.joined, p.s.restarting, p.s.error],
    [false, false, 'Bonus Room took too long to come back. Join your room again.'],
  );
});
test('another tab, and leaving, both end it for good', () => {
  const p = inRoom();
  p.sock().dies(4001);
  assert.deepEqual(
    [p.s.joined, p.s.error, p.take()],
    [false, 'You opened this room in another tab.', ['left', 'changed']],
  );
  const q = inRoom();
  const sock = q.sock();
  q.s.leave();
  assert.deepEqual([sock.said.at(-1), sock.closed, q.s.joined, q.s.error], [{ t: 'leave' }, true, false, '']);
  sock.dies();
  q.wait();
  assert.equal(q.socks.length, 1);
});
test('leaving while it is being tried again stops that', () => {
  const p = inRoom();
  p.sock().dies();
  p.s.leave();
  p.wait();
  assert.deepEqual([p.socks.length, p.s.joined], [1, false]);
});
test('the server saying no: before getting in, and after', () => {
  const p = page();
  p.s.enter({ code: 'ABC', spectating: false, name: 'Ann' });
  p.sock().opens();
  p.sock().hears({ t: 'error', text: 'Full.' });
  p.sock().dies(1013);
  assert.equal(p.s.error, 'Full.'); // rather than that it can't be reached
  p.s.enter({ code: 'ABC', spectating: false });
  assert.deepEqual([p.s.error, p.s.name], ['', 'Ann']);
  p.sock().dies();
  assert.equal(p.s.error, "Can't reach the server. Try again.");
  const q = inRoom();
  const sock = q.sock();
  sock.hears({ t: 'error', text: 'That room has closed.' });
  assert.deepEqual([q.s.joined, q.s.error, sock.closed], [false, 'That room has closed.', true]);
});
test('views, the clock, and words from a newer server', () => {
  const p = inRoom();
  p.sock().hears({ t: 'view', n: 0, view: 'v', own: 'o' });
  p.sock().hears({ t: 'sync', at: 1, clock: 2 });
  for (const t of ['hats', 'constructor', undefined]) p.sock().hears({ t } as any);
  assert.deepEqual(p.take(), ['view v o', 'sample 1 2', 'changed']); // four seconds to answer is slow, and shown
});
test('changes are made whole; out of step, nothing is shown and everything is asked for, once', () => {
  const p = inRoom();
  const sock = p.sock();
  const resyncs = () => sock.said.filter(m => m.t === 'resync').length;
  sock.hears({ t: 'v', n: 1, d: 2 });
  assert.deepEqual([p.take(), resyncs()], [[], 1]); // nothing to change yet
  sock.hears({ t: 'view', n: 8, view: 1, own: 'a' });
  sock.hears({ t: 'v', n: 9, d: 2 });
  sock.hears({ t: 'v', n: 0, o: 'b' });
  sock.hears({ t: 'v', n: 1 });
  assert.deepEqual(p.take(), ['view 1 a', 'view 2 a', 'view 2 b', 'view 2 b']);
  sock.hears({ t: 'v', n: 3, d: 4 });
  sock.hears({ t: 'v', n: 4, d: 5 });
  assert.deepEqual([p.take(), resyncs()], [[], 2]); // one went missing
  sock.hears({ t: 'view', n: 4, view: 5, own: 'b' });
  sock.hears({ t: 'v', n: 5, d: 6 });
  assert.deepEqual([p.take(), resyncs()], [['view 5 b', 'view 6 b'], 2]);
  // In again: what came before is no base.
  sock.hears({ t: 'joined', protocol: PROTOCOL, id: 1, code: 'ABC', token: 'key', created: false });
  p.take();
  sock.hears({ t: 'v', n: 6, d: 7 });
  assert.deepEqual([p.take(), resyncs()], [[], 3]);
});
test('a new host is news, and a notice goes once the room moves on', () => {
  const p = inRoom();
  p.sock().hears({ t: 'room', room: room({ host: 2 }) });
  assert.deepEqual(
    [p.s.notice, p.take()],
    ['P2 is the host now.', ['room pick pick', 'news P2 is the host now.', 'changed']],
  );
  p.sock().hears({ t: 'room', room: room({ host: 2, spectators: 1 }) });
  assert.equal(p.s.notice, 'P2 is the host now.');
  p.sock().hears({ t: 'room', room: room({ host: 2, phase: 'setup', game: 'x' }) });
  assert.equal(p.s.notice, '');
  p.sock().hears({ t: 'room', room: room({ host: 1, phase: 'setup', game: 'x' }) });
  assert.equal(p.s.notice, 'You are the host now.');
  p.sock().hears({ t: 'room', room: room({ host: 0 }) });
  assert.equal(p.s.notice, 'Waiting for the host to join.');
});
test('what follows from a room', () => {
  const info = (min: number, max: number) => ({ players: [min, max] }) as any;
  const r = room({ players: [person(1), person(2), person(3, false)] });
  assert.deepEqual(
    [blocked(r, info(3, 8)), blocked(r, info(1, 1)), blocked(r, info(2, 2)), blocked(r, undefined)],
    ['Needs 3 players', '', '', ''],
  );
  assert.deepEqual(
    [sitting(r, info(1, 1)), sitting(r, info(1, 2))],
    ['Seats 1, so 1 will watch. Whoever watched goes first next match.', ''],
  );
  assert.deepEqual([range([1, 1]), range([2, 2]), range([1, 8])], ['1 player', '2 players', '1–8 players']);
  assert.ok(
    canHandOver({ room: r, id: 1, admin: false }) &&
      !canHandOver({ room: r, id: 2, admin: false }) &&
      !canHandOver({ room: { ...r, phase: 'match' }, id: 1, admin: false }),
  );
  assert.ok(!canHandOver({ room: room({ players: [person(1), person(2, false)] }), id: 1, admin: false }));
  // An admin may do what the host can, and take the role themselves. Quick Play has no host, so nobody runs it.
  assert.ok(
    runs({ room: r, id: 2, admin: true }) &&
      !runs({ room: r, id: 2, admin: false }) &&
      !runs({ room: { ...r, host: 0 }, id: 2, admin: true }),
  );
  assert.ok(canHandOver({ room: r, id: 2, admin: true }));
  assert.deepEqual(
    heirs(r).map(p => p.id),
    [2, 3],
  );
  assert.ok(
    moved(null, r) &&
      !moved(r, { ...r, spectators: 3 }) &&
      moved(r, { ...r, matches: 1 }) &&
      moved(r, { ...r, phase: 'setup' }) &&
      moved(r, { ...r, game: 'x' }),
  );
});
test('a TV asks for its old code, shows rooms it is sent, and never gives up on the server', () => {
  const p = page();
  p.kept.set('tv', 'WXYZ');
  p.s.showTv();
  p.sock().opens();
  assert.deepEqual(p.sock().said, [{ t: 'tv', protocol: PROTOCOL, key: 'k', tv: 'WXYZ', code: '' }]);
  p.sock().hears({ t: 'tv', protocol: PROTOCOL, tv: 'ABCD' });
  assert.deepEqual(
    [p.s.tv, p.kept.get('tv'), p.s.code, p.s.joined, p.s.spectating, p.s.id],
    ['ABCD', 'ABCD', '', true, true, SPECTATOR],
  );
  p.sock().hears({ t: 'watching', protocol: PROTOCOL, code: 'ROO' });
  assert.equal(p.s.code, 'ROO');
  // Whatever goes wrong, it stays a TV.
  p.sock().hears({ t: 'error', text: 'That room has too many spectators.' });
  assert.deepEqual([p.s.joined, p.s.notice], [true, 'That room has too many spectators.']);
  p.s.leave();
  assert.deepEqual([p.sock().said.at(-1), p.s.joined], [{ t: 'leave' }, true]);
  for (let i = 0; i < 20; i++) {
    p.sock().dies();
    p.wait();
    p.sock().opens();
  }
  assert.deepEqual(p.sock().said, [{ t: 'tv', protocol: PROTOCOL, key: 'k', tv: 'ABCD', code: 'ROO' }]);
  assert.equal(p.log.includes('left'), false);
});

test('a paused lobby gives a pending reply time to arrive before reconnecting', () => {
  const p = inRoom();
  const first = p.sock();
  p.wait();
  p.at(65);
  p.wait();
  assert.equal(first.closed, false);
  assert.deepEqual(first.said.at(-1), { t: 'sync', at: 65 });
  first.hears({ t: 'sync', at: 65, clock: 60 });
  p.at(66);
  p.wait();
  assert.deepEqual([p.s.weak, p.s.notice, p.socks.length], [false, '', 1]);
  // A second pause with a genuinely dead connection still leads to a retry.
  p.at(126);
  p.wait();
  assert.equal(first.closed, false);
  p.at(186);
  p.wait();
  assert.equal(first.closed, true);
});

test('a protocol mismatch on reconnect stops before replacing the seat or consuming gameplay', () => {
  const p = inRoom();
  p.s.reconnect();
  p.sock().opens();
  p.sock().hears({
    t: 'joined',
    protocol: PROTOCOL + 1,
    build: 'same',
    id: 2,
    token: 'other',
    code: 'ABC',
    created: false,
  });
  p.sock().hears({ t: 'room', room: room({ phase: 'match' }) });
  p.sock().hears({ t: 'view', n: 0, view: 1, own: 2 });
  p.sock().dies();
  p.wait();
  p.s.nudge();
  assert.deepEqual(
    [p.s.incompatible, p.s.joined, p.sock().closed, p.s.room, p.kept.get('ABC')],
    [true, false, true, null, 'key'],
  );
  assert.deepEqual(p.take(), ['left', 'changed']);
  assert.equal(p.socks.length, 2);
});

test('Quick Play and TVs check the protocol even with no build, and a rejected TV stops retrying', () => {
  const p = page();
  p.s.enter({ code: 'quick', spectating: false });
  p.sock().opens();
  assert.deepEqual(p.sock().said, [{ t: 'quick', protocol: PROTOCOL, token: '' }]);
  p.sock().hears({ t: 'error', text: 'Reload', protocol: PROTOCOL + 1 });
  assert.equal(p.s.incompatible, true);
  const tv = page();
  tv.s.showTv('ABC');
  tv.sock().opens();
  tv.sock().hears({ t: 'tv', tv: 'WXYZ', protocol: PROTOCOL + 1 });
  tv.sock().dies();
  tv.wait();
  tv.s.nudge();
  assert.deepEqual([tv.s.incompatible, tv.s.code, tv.kept.size, tv.socks.length], [true, 'ABC', 0, 1]);
});

test('the server is told how long they have been idle: on joining, again as they do things, and no fresher after a reconnect', () => {
  const p = page();
  const idle = () =>
    p
      .sock()
      .said.filter(m => m.t === 'idle')
      .map(m => m.seconds);
  const joins = () => {
    p.sock().opens();
    p.sock().hears({ t: 'joined', protocol: PROTOCOL, id: 1, code: 'ABC', token: 'key', created: false });
  };
  p.s.enter({ code: 'ABC', spectating: false, name: 'Ann' });
  joins();
  p.at(10);
  p.s.touched();
  p.s.sync();
  assert.deepEqual(idle(), [0], 'not again so soon');
  p.at(40);
  p.s.sync();
  assert.deepEqual(idle(), [0, 30]);
  p.at(400);
  p.s.sync();
  assert.deepEqual(idle(), [0, 30], 'nothing done since');
  p.sock().dies();
  p.wait(0);
  joins();
  assert.deepEqual(idle(), [390]);
  p.sock().dies(4003);
  assert.deepEqual([p.s.joined, p.s.error], [false, 'You left the room after 20 minutes of inactivity.']);
});

test('an admin’s help reaches the page, a new name is the one it comes back with, and someone taken out isn’t sent back in', () => {
  const p = inRoom();
  p.sock().hears({ t: 'help', help: { do: 'rename', name: 'Zed' } });
  assert.deepEqual([p.s.name, p.take()], ['Zed', ['help {"do":"rename","name":"Zed"}']]);
  p.sock().dies(4005);
  assert.equal(p.s.joined, false);
  assert.match(p.s.error, /took you out/);
});
