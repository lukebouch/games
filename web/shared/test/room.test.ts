import { test } from 'node:test';
import assert from 'node:assert/strict';
import { games } from '../../games/server.ts';
import {
  MAX_PLAYERS,
  MAX_SPECTATORS,
  ROOM_SETTINGS,
  SEATS,
  SPECTATOR,
  allowed,
  applies,
  seatsFor,
  type FrameDetail,
  type RoomView,
  type ServerMsg,
  type Setting,
} from '../protocol.ts';
import { IDLE, pack } from '../../engine/control.ts';
import type { Match, MatchContext, ServerGame } from '../server/match.ts';
import { Room, type Player } from '../server/room.ts';
import { Views, type Seen } from '../client/views.ts';

/** The views a browser would have made of these messages. */
function views(got: ServerMsg[]): Seen[] {
  const v = new Views(() => {
    throw new Error('out of step');
  });
  const all: Seen[] = [];
  for (const m of got) {
    if (m.t === 'view' || m.t === 'v') {
      const s = v.take(m);
      if (s) all.push(s);
    }
  }
  return all;
}

class Fake implements Match {
  result: string | null = null;
  calls: unknown[] = [];
  ctx: MatchContext;
  constructor(ctx: MatchContext) {
    this.ctx = ctx;
  }
  tick() {}
  input(id: number, data: unknown) {
    this.calls.push(['input', id, data]);
  }
  join(id: number) {
    this.calls.push(['join', id]);
  }
  leave(id: number) {
    this.calls.push(['leave', id]);
  }
  remove(id: number) {
    this.calls.push(['remove', id]);
  }
  view() {
    return { v: 1 };
  }
  viewFor?: (id: number) => unknown;
  journal() {
    return `journal of ${this.ctx.settings.size}\n`;
  }
  configure(s: unknown) {
    this.calls.push(['configure', s]);
  }
}
const fake = (id: string, players: [number, number]): ServerGame => ({
  info: {
    id,
    name: id,
    tagline: '',
    about: '',
    players,
    settings: {
      size: {
        label: 'Size',
        value: 1,
        options: [
          [0, 'S', 3],
          [1, 'M'],
          [2, 'L'],
        ],
      },
      loud: {
        label: 'Loud',
        value: 1,
        options: [
          [0, 'Off'],
          [1, 'On'],
        ],
        live: true,
      },
    },
  },
  start: ctx => new Fake(ctx),
});
function setup(n: number) {
  const room = new Room('TST', [fake('one', [1, 8]), fake('duo', [2, 2]), fake('big', [1, 24])]);
  const got: ServerMsg[][] = [];
  const ps = Array.from({ length: n }, (_, i) => {
    got.push([]);
    return room.join('p' + i, 't' + i, s => got[i].push(JSON.parse(s))) as Player;
  });
  const run = (s: number) => {
    for (let i = 0; i < s * 60; i++) room.tick();
  };
  return {
    room,
    ps,
    got,
    run,
    match: () => room.match as Fake,
    seen: (i: number) => (got[i].findLast(m => m.t === 'room') as { room: RoomView }).room,
  };
}

test('every game has its own id and valid defaults', () => {
  assert.equal(new Set(games.map(g => g.info.id)).size, games.length);
  for (const { info } of games) {
    for (const s of Object.values(info.settings))
      assert.ok(
        s.options.some(o => o[0] === s.value),
        info.id + ' ' + s.label,
      );
  }
});

test('while the room waits to start, the game chosen may get ready for a match of its settings, and not during one', () => {
  const seen: unknown[] = [];
  const game = { ...fake('one', [1, 8]), prepare: (s: unknown) => seen.push({ ...(s as object) }) };
  const room = new Room('TST', [game]);
  const a = room.join('p0', 't0', () => {}) as Player;
  room.tick();
  assert.equal(seen.length, 0);
  room.pick(a, 'one');
  room.configure(a, 'size', 2);
  room.tick();
  assert.deepEqual(seen, [{ size: 2, loud: 1 }]);
  room.start(a);
  room.tick();
  assert.equal(seen.length, 1);
});

test('only the host picks, configures, starts, rematches, and ends a match', () => {
  const {
    room,
    ps: [a, b],
    match,
  } = setup(2);
  room.pick(b, 'one');
  assert.equal(room.phase, 'pick');
  room.start(a);
  assert.equal(room.phase, 'pick'); // nothing picked yet
  room.pick(a, 'nope');
  assert.equal(room.phase, 'pick');
  room.pick(a, 'one');
  assert.equal(room.phase, 'setup');
  room.configure(b, 'size', 2);
  assert.equal(room.settings.size, 1);
  room.start(b);
  assert.equal(room.phase, 'setup');
  room.start(a);
  assert.equal(room.phase, 'match');
  room.toSetup(b);
  room.pick(a, '');
  room.configure(a, 'size', 2);
  assert.equal(room.phase, 'match');
  assert.equal(room.settings.size, 1);
  match().result = 'done';
  room.tick();
  assert.equal(room.phase, 'ended');
  room.start(b);
  room.toSetup(b);
  assert.equal(room.phase, 'ended');
  const old = room.match;
  room.start(a);
  assert.equal(room.phase, 'match');
  assert.notEqual(room.match, old);
  room.toSetup(a);
  assert.equal(room.phase, 'setup');
  assert.equal(room.match, null);
  assert.equal(room.music.cues.at(-1)!.mode, 'lobby');
  room.pick(a, '');
  assert.equal(room.phase, 'pick');
});

test('only live settings change partway through a match, and the match is told', () => {
  const {
    room,
    ps: [a, b],
    match,
  } = setup(2);
  room.pick(a, 'one');
  room.start(a);
  room.configure(a, 'size', 2);
  room.configure(b, 'loud', 0);
  room.configure(a, 'loud', 1);
  assert.deepEqual(room.settings, { size: 1, loud: 1 });
  assert.deepEqual(match().calls, []);
  room.configure(a, 'loud', 0);
  assert.deepEqual(room.settings, { size: 1, loud: 0 });
  assert.deepEqual(match().calls, [['configure', { size: 1, loud: 0 }]]);
  match().result = 'done';
  room.tick();
  room.configure(a, 'loud', 1);
  room.configure(a, 'size', 0);
  assert.deepEqual(room.settings, { size: 1, loud: 1 });
});

test('the room’s own settings hold from game to game, a match included, and only take listed values from the host', () => {
  const {
    room,
    ps: [a, b],
    match,
  } = setup(2);
  room.configureRoom(b, 'radio', 0);
  room.configureRoom(a, 'proximity', 0);
  assert.deepEqual(room.roomSettings, { proximity: 0, carry: 30, radio: 1 });
  for (const [k, v] of [
    ['carry', 9],
    ['carry', '15'],
    ['__proto__', 1],
    ['size', 2],
    [null, 0],
  ])
    room.configureRoom(a, k, v);
  room.pick(a, 'one');
  room.reset(a);
  room.start(a);
  room.configureRoom(a, 'carry', 50);
  assert.deepEqual(match().calls, [], 'no game is told');
  room.toSetup(a);
  room.pick(a, 'duo');
  assert.deepEqual(room.roomSettings, { proximity: 0, carry: 50, radio: 1 });
});

test('a setting applies by what those it goes by are set to, and one that doesn’t apply never limits how many fit', () => {
  const all: Record<string, Setting> = {
    mode: {
      label: 'Mode',
      value: 0,
      options: [
        [0, 'Either'],
        [1, 'Teams'],
        [2, 'Roam'],
      ],
    },
    teams: {
      label: 'Teams',
      value: 1,
      options: [
        [1, 'On'],
        [0, 'Off', 2],
      ],
      when: { mode: [0] },
    },
    split: {
      label: 'Split',
      value: 0,
      options: [
        [0, 'Yes'],
        [1, 'No'],
      ],
      when: { mode: [0, 1], teams: [1] },
    },
  };
  const info = { id: 'x', name: 'X', tagline: '', about: '', players: [1, 8] as [number, number], settings: all };
  const shown = (mode: number, teams: number) =>
    Object.keys(all).filter(k => applies(all, { mode, teams, split: 0 }, k));
  assert.deepEqual(shown(0, 1), ['mode', 'teams', 'split']);
  assert.deepEqual(shown(0, 0), ['mode', 'teams']);
  assert.deepEqual(shown(1, 0), ['mode', 'split'], 'teams off no longer matters');
  assert.deepEqual(shown(2, 1), ['mode']);
  assert.deepEqual(
    [seatsFor(info, { mode: 0, teams: 0, split: 0 }), seatsFor(info, { mode: 1, teams: 0, split: 0 })],
    [2, 8],
  );
});

test('every setting goes by others there are, with values they take', () => {
  for (const all of [ROOM_SETTINGS as Record<string, Setting>, ...games.map(g => g.info.settings)]) {
    for (const [k, s] of Object.entries(all)) {
      for (const [other, values] of Object.entries(s.when ?? {})) {
        assert.ok(other !== k && values.length && values.every(v => allowed(all, other, v)), `${k} by ${other}`);
      }
    }
  }
});

test('no live setting can seat fewer', () => {
  for (const { info } of games) {
    for (const [k, s] of Object.entries(info.settings)) {
      if (s.live)
        assert.ok(
          s.options.every(o => o[2] === undefined),
          `${info.id} ${k}`,
        );
    }
  }
});

test('settings take only listed values, and each game keeps its own', () => {
  const {
    room,
    ps: [a],
  } = setup(1);
  room.pick(a, 'one', { size: 2, evil: 1, __proto__: { x: 1 } });
  assert.deepEqual(room.settings, { size: 2, loud: 1 });
  for (const [k, v] of [
    ['size', 9],
    ['size', '0'],
    ['__proto__', 1],
    ['toString', 0],
    [null, 0],
  ])
    room.configure(a, k, v);
  assert.deepEqual(room.settings, { size: 2, loud: 1 });
  room.configure(a, 'size', 0);
  room.pick(a, 'duo', 'junk');
  assert.deepEqual(room.settings, { size: 1, loud: 1 });
  room.pick(a, 'one', { size: 2 });
  assert.deepEqual(room.settings, { size: 0, loud: 1 });
  room.reset(a);
  assert.deepEqual(room.settings, { size: 1, loud: 1 });
});

test('a match starts only with a number of players it allows', () => {
  const {
    room,
    ps: [a],
    run,
  } = setup(3);
  room.pick(a, 'duo');
  room.start(a);
  assert.equal(room.phase, 'setup');
  room.leave(room.players[2], true);
  run(0.1);
  room.start(a);
  assert.equal(room.phase, 'match');
});

test('a disconnected player returns with their token; the host passes on only once they are gone', () => {
  const {
    room,
    ps: [a, b],
    run,
    match,
  } = setup(2);
  room.pick(a, 'one');
  room.start(a);
  room.leave(a);
  run(1);
  assert.equal(room.host, a.id);
  assert.equal(
    room.join('p0', 't0', () => {}),
    a,
  );
  room.leave(a);
  run(15.1);
  assert.deepEqual(room.players, [b]);
  assert.equal(room.host, b.id);
  assert.deepEqual(match().calls, [
    ['leave', 1],
    ['join', 1],
    ['leave', 1],
    ['remove', 1],
  ]);
});

test('an input reaches only the match it was meant for', () => {
  const {
    room,
    ps: [a, b],
    match,
  } = setup(2);
  room.input(a, 0, 'early');
  room.pick(a, 'one');
  room.start(a);
  room.input(b, 1, 'one');
  room.leave(b);
  room.join('p1', 't1', () => {});
  room.input(b, 1, 'back'); // before they have been told anything of the room
  for (const n of [0, 2, undefined as any]) room.input(b, n, 'stray');
  assert.deepEqual(match().calls, [
    ['input', 2, 'one'],
    ['leave', 2],
    ['join', 2],
    ['input', 2, 'back'],
  ]);
  match().result = 'done';
  room.tick();
  room.start(a);
  room.input(b, 1, 'late');
  room.input(b, 2, 'two');
  assert.deepEqual(match().calls, [['input', 2, 'two']]);
});

test('paintball: a control left over from the match before does not freeze anyone in the next', () => {
  const room = new Room('TST', games);
  const a = room.join('p', 't', () => {}) as Player;
  const send = (match: number, seq: number) => room.input(a, match, { a: 'run', k: [pack(seq, { ...IDLE, fwd: 1 })] });
  room.pick(a, 'paintball');
  room.start(a);
  room.toSetup(a);
  room.start(a);
  send(1, 2000);
  for (let seq = 1; seq <= 600; seq++) {
    send(2, seq);
    room.tick();
  }
  assert.equal((room.match!.viewFor!(a.id) as { ack: number }).ack, 600);
});

test('only the host hands over the role, and only to someone else who is here', () => {
  const {
    room,
    ps: [a, b, c],
    run,
    seen,
  } = setup(3);
  room.handOver(b, b.id);
  room.leave(c);
  for (const id of [c.id, 99, String(b.id), null, undefined, {}]) room.handOver(a, id);
  assert.equal(room.host, a.id);
  room.handOver(a, b.id);
  run(0.1);
  assert.equal(seen(0).host, b.id);
  room.pick(a, 'one');
  assert.equal(room.phase, 'pick');
  room.pick(b, 'one');
  assert.equal(room.phase, 'setup');
  room.handOver(b, a.id);
  assert.equal(room.host, a.id);
});

test('the host cannot hand over during a match or on its result', () => {
  const {
    room,
    ps: [a, b],
    run,
    match,
  } = setup(2);
  room.pick(a, 'one');
  room.start(a);
  room.handOver(a, b.id);
  assert.equal(room.host, a.id);
  match().result = 'done';
  run(0.1);
  assert.equal(room.phase, 'ended');
  room.handOver(a, b.id);
  assert.equal(room.host, a.id);
  room.toSetup(a);
  room.handOver(a, b.id);
  assert.equal(room.host, b.id);
});

test('the admin page can make anyone here host, even during a match', () => {
  const {
    room,
    ps: [a, b, c],
    run,
    seen,
  } = setup(3);
  room.pick(a, 'one');
  room.start(a);
  room.leave(c);
  for (const id of [c.id, 99, String(b.id), null]) assert.equal(room.makeHost(id), false);
  assert.equal(room.host, a.id);
  assert.equal(room.makeHost(b.id), true);
  run(0.1);
  assert.equal(seen(0).host, b.id);
});

test('an admin can do all the host can, without being the host', () => {
  const {
    room,
    ps: [a, b, c],
    run,
    match,
    seen,
  } = setup(3);
  b.admin = true;
  room.pick(b, 'one');
  assert.equal(room.phase, 'setup');
  room.configure(b, 'size', 2);
  assert.equal(room.settings.size, 2);
  room.reset(b);
  assert.equal(room.settings.size, 1);
  room.start(b);
  assert.equal(room.phase, 'match');
  room.configure(b, 'loud', 0);
  run(0.1);
  assert.deepEqual(match().calls, [['configure', { size: 1, loud: 0 }]]);
  assert.deepEqual([seen(0).setBy, seen(0).host], [b.id, a.id]);
  match().result = 'done';
  run(0.1);
  room.start(b);
  assert.equal(room.phase, 'match');
  room.toSetup(b);
  assert.equal(room.phase, 'setup');
  room.call(b, true, false);
  assert.ok(b.voice);
  room.call(c, true, false);
  assert.ok(!c.voice);
  room.answer(b, c.id, true);
  assert.ok(c.voice);
  // The host still is it, and still can too, until an admin says otherwise: even to be it themselves.
  assert.equal(room.host, a.id);
  room.configure(a, 'size', 0);
  assert.equal(room.settings.size, 0);
  room.handOver(b, c.id);
  assert.equal(room.host, c.id);
  room.handOver(b, b.id);
  assert.equal(room.host, b.id);
});

test('a room holds 24 players, each with their own color', () => {
  const { room, ps } = setup(MAX_PLAYERS);
  assert.equal(new Set(ps.map(p => p.color)).size, MAX_PLAYERS);
  assert.equal(
    room.join('x', 'x', () => {}),
    'That room is full.',
  );
});

test('a match starts only when everyone here fits it, settings included', () => {
  const {
    room,
    ps: [a],
    ps,
  } = setup(9);
  room.pick(a, 'one');
  room.start(a);
  assert.equal(room.phase, 'setup'); // 'one' seats 8
  room.pick(a, 'big');
  room.configure(a, 'size', 0);
  room.start(a);
  assert.equal(room.phase, 'setup'); // S seats 3
  room.configure(a, 'size', 2);
  room.start(a);
  assert.equal(room.phase, 'match');
  assert.equal((room.match as Fake).ctx.players().length, ps.length);
});

test('those without a seat watch, and take one when it comes free, in a color the game knows', () => {
  const { room, ps, run, got, match } = setup(10);
  const [a] = ps;
  const away = ps.slice(1, 4);
  for (const p of away) room.leave(p);
  room.pick(a, 'one');
  room.start(a);
  assert.equal(room.phase, 'match');
  // The seven here, and one of those away.
  const seated = () => match().ctx.players();
  assert.equal(seated().length, SEATS);
  assert.ok(seated().every(p => p.color < SEATS) && new Set(seated().map(p => p.color)).size === SEATS);
  const out = ps.filter(p => !seated().includes(p));
  assert.equal(out.length, 2);
  assert.ok(out.every(p => !p.connected));
  // Coming back without a seat is watching.
  room.join(out[0].name, out[0].token, s => got[ps.indexOf(out[0])].push(JSON.parse(s)));
  assert.ok(!match().calls.some(c => (c as unknown[])[1] === out[0].id));
  room.input(out[0], room.matches, 'x');
  assert.ok(!match().calls.some(c => (c as unknown[])[0] === 'input'));
  match().viewFor = id => id;
  run(0.1);
  assert.equal(views(got[ps.indexOf(out[0])]).at(-1)!.own, SPECTATOR);
  // Someone seated leaves for good, and the one watching takes their seat.
  const goer = ps.find(p => p !== a && p.connected && seated().includes(p))!;
  room.leave(goer, true);
  run(0.1);
  assert.ok(match().calls.some(c => (c as unknown[])[0] === 'remove' && (c as unknown[])[1] === goer.id));
  assert.ok(match().calls.some(c => (c as unknown[])[0] === 'join' && (c as unknown[])[1] === out[0].id));
  assert.ok(out[0].color < SEATS);
  assert.equal(new Set(room.players.map(p => p.color)).size, room.players.length);
});

test('everyone hears about the room only when it changes, always before the game it opens', () => {
  const {
    room,
    ps: [a],
    got,
    run,
    seen,
  } = setup(2);
  run(1);
  assert.equal(got[1].length, 1);
  assert.deepEqual([seen(1).phase, seen(1).game, seen(1).host], ['pick', '', a.id]);
  assert.ok(!JSON.stringify(got[1]).includes('"t0"')); // tokens stay private
  room.pick(a, 'one');
  run(0.1);
  assert.deepEqual([seen(1).phase, seen(1).game], ['setup', 'one']);
  room.start(a);
  run(0.1);
  const types = got[1].map(m => m.t);
  assert.deepEqual(types.slice(0, 4), ['room', 'room', 'room', 'view']);
});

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

test('a slow connection is sent no views until it drains, and then one that carries everything', () => {
  const {
    room,
    ps: [a, b],
    got,
    run,
  } = setup(2);
  let slow = false;
  let watched = 0;
  room.join(
    'p1',
    't1',
    s => got[1].push(JSON.parse(s)),
    () => slow,
    true,
  );
  room.pick(a, 'one');
  room.start(a);
  const m = room.match as Fake;
  let n = 0;
  m.view = () => ({ v: ++n });
  (m as Match).watch = () => {
    watched++;
  };
  run(0.1);
  const views1 = () => got[1].filter(m => m.t === 'view' || m.t === 'v');
  const before = views1().length;
  const them = got[0].length;
  slow = true;
  run(0.5);
  assert.equal(views1().length, before, 'nothing more to wait behind');
  assert.ok(got[0].length > them, 'everyone else carries on');
  assert.equal(watched, 0);
  room.input(b, room.matches, 'still heard');
  assert.deepEqual(m.calls.at(-1), ['input', b.id, 'still heard']);
  slow = false;
  run(1 / 30);
  assert.equal(watched, 1, 'the match is asked for everything, as the views left out had events in them');
  const next = views1().slice(before);
  assert.deepEqual(
    next.map(v => v.t),
    ['view'],
  );
  assert.deepEqual(views(views1()).at(-1)!.view, { v: n });
  run(0.1);
  assert.equal(watched, 1);
  assert.ok(
    views1()
      .slice(before + 1)
      .every(v => v.t === 'v'),
    'and then only changes again',
  );
  views(views1()); // never out of step
});

test('spectators see the room and the match but take no part in it', () => {
  const {
    room,
    ps: [a],
    run,
    seen,
  } = setup(8);
  const got: ServerMsg[] = [];
  const s = {
    send: (m: string) => {
      got.push(JSON.parse(m));
    },
    close() {},
  };
  assert.equal(room.watch(s), null); // even when every seat is taken
  run(0.1);
  assert.equal(room.players.length, 8);
  assert.equal(seen(0).spectators, 1);
  room.pick(a, 'one');
  room.start(a);
  run(0.1);
  assert.deepEqual(views(got).at(-1), { view: { v: 1 }, own: null });
  assert.deepEqual(got.at(-1), { t: 'v', n: 3 }); // nothing changed, but it still comes
  assert.deepEqual((room.match as Fake).calls, []);
  room.unwatch(s);
  run(0.1);
  const n = got.length;
  run(0.1);
  assert.equal(got.length, n);
  assert.equal(seen(0).spectators, 0);
});

test('spectators are limited, and do not keep an empty room open', () => {
  const {
    room,
    ps: [a],
    run,
  } = setup(1);
  const one = () => ({ send() {}, close() {} });
  for (let i = 0; i < MAX_SPECTATORS; i++) assert.equal(room.watch(one()), null);
  assert.equal(room.watch(one()), 'That room has too many spectators.');
  room.leave(a, true);
  run(61);
  assert.ok(room.empty > 60);
});

for (const game of games)
  test(`${game.info.name}: a spectator arriving mid-match gets a whole view and no one's secrets`, () => {
    const room = new Room('TST', [game]);
    const got: ServerMsg[] = [];
    const n = Math.max(2, game.info.players[0]);
    const ps = Array.from({ length: n }, (_, i) => room.join('p' + i, 't' + i, () => {}) as Player);
    room.pick(ps[0], game.info.id);
    room.start(ps[0]);
    for (let i = 0; i < 60; i++) room.tick();
    room.watch({
      send: s => {
        got.push(JSON.parse(s));
      },
      close() {},
    });
    room.tick();
    room.tick();
    const { view, own } = got.find(m => m.t === 'view') as { view: any; own: any };
    if (game.info.id === 'boom-party') assert.ok(view.map);
    if (game.info.id === 'night-shift') {
      assert.equal(own.role, 'spectator');
      assert.deepEqual([own.posed, own.decoys, own.me], [undefined, undefined, undefined]);
    }
  });

test('a match’s journal is kept when it ends or is ended, and offered until the next starts', () => {
  const kept: [string, string][] = [];
  const room = new Room('JRN', [fake('one', [1, 8])], undefined, undefined, (game, text) => {
    kept.push([game, text]);
    return `id${kept.length}`;
  });
  const got: ServerMsg[] = [];
  const a = room.join('Ann', 'ta', s => got.push(JSON.parse(s))) as Player;
  const last = () => (got.findLast(m => m.t === 'room') as { room: RoomView }).room;
  room.pick(a, 'one');
  room.start(a);
  room.tick();
  room.tick();
  assert.equal(last().journal, undefined);
  (room.match as Fake).result = 'Ann wins';
  room.tick();
  room.tick();
  assert.deepEqual([kept, last().journal], [[['one', 'journal of 1\n']], 'id1']);
  room.start(a);
  room.tick();
  room.tick();
  assert.equal(last().journal, undefined);
  room.toSetup(a);
  room.tick();
  room.tick();
  assert.equal(last().journal, 'id2');
});

test('matches are written down as they start and end, without names', () => {
  const lines: [string, string, Record<string, unknown>][] = [];
  const room = new Room('LOG', [fake('one', [1, 8])], undefined, (level, event, fields = {}) =>
    lines.push([level, event, fields]),
  );
  const a = room.join('Ann', 'ta', () => {}) as Player;
  room.pick(a, 'one');
  room.start(a);
  for (let i = 0; i < 120; i++) room.tick();
  (room.match as Fake).result = 'Ann wins';
  room.tick();
  room.toSetup(a);
  room.start(a);
  room.toSetup(a);
  assert.deepEqual(
    lines.map(([, e, f]) => [e, f.matchSeconds, f.early]),
    [
      ['match.start', 0, undefined],
      ['match.end', 2, undefined],
      ['match.start', 0, undefined],
      ['match.end', 0, true],
    ],
  );
  assert.deepEqual(lines[0][2], {
    room: 'LOG',
    game: 'one',
    phase: 'match',
    players: 1,
    spectators: 0,
    matches: 1,
    matchSeconds: 0,
    seats: 8,
    seated: 1,
    settings: { size: 1, loud: 1 },
  });
  assert.ok(!JSON.stringify(lines).includes('Ann'));
});

test('the journal keeps FPS by player and match, ignoring duplicates and stale reports', () => {
  const kept: string[] = [];
  const room = new Room('FPS', games, undefined, undefined, (_, text) => {
    kept.push(text);
    return 'saved';
  });
  const a = room.join('Ann', 'ta', () => {}) as Player;
  const b = room.join('Bob', 'tb', () => {}) as Player;
  room.pick(a, 'paintball');
  room.start(a);
  const rates = { min: 20, max: 60, avg: 45 };
  for (let i = 0; i < 300; i++) room.tick();
  room.fps(a, 1, { ...rates, avg: 99 });
  room.fps(a, 1, rates);
  room.fps(a, 1, rates);
  room.fps(b, 1, rates);
  room.toSetup(a);
  const lines = kept[0].trim().split('\n');
  assert.deepEqual(
    JSON.parse(lines[0]).fps,
    [a, b].map(p => ({ t: 5, id: p.id, ...rates })),
  );
  assert.equal(JSON.parse(lines.at(-1)!).k, 'stopped');
  room.start(a);
  room.fps(a, 1, rates);
  room.toSetup(a);
  assert.equal(JSON.parse(kept[1].split('\n')[0]).fps, undefined);
});

test('the journal says what each player with FPS plays on, and how they were drawing', () => {
  const kept: string[] = [];
  const room = new Room('DEV', games, undefined, undefined, (_, text) => {
    kept.push(text);
    return 'saved';
  });
  const a = room.join('Ann', 'ta', () => {}) as Player;
  const b = room.join('Bob', 'tb', () => {}) as Player;
  const c = room.join('Cal', 'tc', () => {}) as Player;
  a.ua = 'Windows Chrome';
  b.ua = 'Mac Chrome';
  room.pick(a, 'paintball');
  room.start(a);
  const screen = { w: 1920, h: 1080, dpr: 1.254, saver: false };
  room.device(a, 0, { ...screen, gpu: 'stale' }); // from the match before
  room.device(a, 1, { ...screen, cap: 60, gpu: 'RTX' });
  room.tick();
  room.fps(a, 1, { min: 100, max: 120, avg: 118, level: 'High', ratio: 1.749 });
  room.fps(b, 1, { min: 20, max: 60, avg: 40 });
  room.toSetup(a);
  const header = JSON.parse(kept[0].split('\n')[0]);
  assert.deepEqual(
    header.fps.map(({ id, level, ratio }: { id: number; level?: string; ratio?: number }) => [id, level, ratio]),
    [
      [a.id, 'High', 1.75],
      [b.id, undefined, undefined],
    ],
  );
  assert.deepEqual(header.devices, [
    { id: a.id, ua: 'Windows Chrome', w: 1920, h: 1080, dpr: 1.25, saver: false, cap: 60, gpu: 'RTX' },
    { id: b.id, ua: 'Mac Chrome' },
  ]);
  assert.ok(header.legend.devices && header.legend.fps.includes('ratio'));
  assert.ok(!header.devices.some((d: { id: number }) => d.id === c.id));
  room.start(a);
  room.toSetup(a);
  assert.equal(JSON.parse(kept[1].split('\n')[0]).devices, undefined);
});

test('the journal keeps each FPS report’s timing and what each player’s game draws on, described in its legend', () => {
  const kept: string[] = [];
  const logged: string[] = [];
  const room = new Room(
    'DEV',
    games,
    undefined,
    (_, e, f) => logged.push(e + JSON.stringify(f)),
    (_, text) => {
      kept.push(text);
      return 'saved';
    },
  );
  const a = room.join('Ann', 'ta', () => {}) as Player;
  a.ua = 'Windows Chrome';
  room.pick(a, 'paintball');
  room.start(a);
  for (let i = 0; i < 300; i++) room.tick();
  const detail: FrameDetail = {
    p: [16.7, 40, 80],
    slow: 2,
    cpu: [5, 7],
    gpu: 11,
    lt: [1, 70],
    r: [300, 9e5, 20, 100, 10],
    at: [1, 2, 3, 0.5, -0.1],
  };
  room.fps(a, 1, { min: 20, max: 60, avg: 45, ...detail, o: {} });
  const window = { w: 1280, h: 720, dpr: 1, saver: false, gpu: 'Intel(R) UHD Graphics 620' };
  const canvas = {
    gl: 2,
    tex: 16384,
    timer: false,
    cores: 4,
    buffer: [1280, 720] as [number, number],
    screen: [1280, 720] as [number, number],
    hz: 60,
    lighting: 'Auto',
  };
  room.device(a, 1, { ...window, ...canvas });
  room.device(a, 1, { ...window, w: 900 }); // back from being hidden, before the game has said
  room.toSetup(a);
  const header = JSON.parse(kept[0].split('\n')[0]);
  assert.deepEqual(header.fps, [{ t: 5, id: a.id, min: 20, max: 60, avg: 45, ...detail }]);
  assert.deepEqual(header.devices, [{ id: a.id, ua: 'Windows Chrome', ...window, w: 900, ...canvas }]);
  for (const k of [...Object.keys(detail), 'o']) assert.match(header.legend.fps, new RegExp(`\\b${k}:`), k);
  for (const k of [...Object.keys(canvas), 'memory', 'charging'])
    assert.match(header.legend.devices, new RegExp(`\\b${k}\\b`), k);
  assert.ok(
    !logged.some(l => l.includes('UHD') || l.includes('Windows')),
    'the GPU and browser stay out of the server log',
  );
});

test('only an admin sets render switches, for someone seated in the match; they are told again on coming back and forgotten next match', () => {
  const got: ServerMsg[][] = [[], []];
  const room = new Room('TUN', games, undefined, undefined, () => 'saved');
  const a = room.join('Ann', 'ta', s => got[0].push(JSON.parse(s))) as Player;
  const b = room.join('Bob', 'tb', s => got[1].push(JSON.parse(s))) as Player;
  a.admin = true;
  const tunes = (i: number) => got[i].filter(m => m.t === 'tune');
  room.pick(a, 'paintball');
  room.tune(a, b.id, { noWater: true });
  assert.equal(tunes(1).length, 0, 'not outside a match');
  room.start(a);
  room.tune(b, a.id, { noShadows: true });
  room.tune(a, 999, { noShadows: true });
  assert.equal(tunes(0).length, 0);
  room.tune(a, b.id, { noWater: true, far: 200 });
  assert.deepEqual(tunes(1), [{ t: 'tune', match: 1, o: { noWater: true, far: 200 } }]);
  room.leave(b);
  room.join('Bob', 'tb', s => got[1].push(JSON.parse(s)));
  assert.deepEqual(tunes(1).at(-1), { t: 'tune', match: 1, o: { noWater: true, far: 200 } });
  room.tune(a, b.id, {});
  room.leave(b);
  room.join('Bob', 'tb', s => got[1].push(JSON.parse(s)));
  assert.deepEqual(tunes(1).at(-1), { t: 'tune', match: 1, o: {} }, 'cleared, so nothing is sent again');
  room.tune(a, b.id, { noRobots: true });
  room.toSetup(a);
  room.start(a);
  const n = tunes(1).length;
  room.leave(b);
  room.join('Bob', 'tb', s => got[1].push(JSON.parse(s)));
  assert.equal(tunes(1).length, n);
});

test('benchmark results go into the journal readably, a few per player', () => {
  const kept: string[] = [];
  const room = new Room('BEN', games, undefined, undefined, (_, text) => {
    kept.push(text);
    return 'saved';
  });
  const a = room.join('Ann', 'ta', () => {}) as Player;
  room.pick(a, 'paintball');
  room.start(a);
  for (let i = 0; i < 8; i++)
    room.bench(a, 1, 'Castle Creek', [
      [40, 30, 1, 5, 6, -1, 400, 9e5, 10, -20],
      [55, 20, 0, 4, 5, 7.5, 300, 8e5, 30, 5],
    ]);
  room.bench(a, 0, 'stale', [[40, 30, 1, 5, 6, -1, 400, 9e5, 10, -20]]);
  room.toSetup(a);
  const header = JSON.parse(kept[0].split('\n')[0]);
  assert.equal(header.bench.length, 5);
  assert.deepEqual(header.bench[0].parts, [
    { fps: 40, p95: 30, slow: 1, sim: 5, render: 6, calls: 400, triangles: 9e5, x: 10, z: -20 },
    { fps: 55, p95: 20, slow: 0, sim: 4, render: 5, gpu: 7.5, calls: 300, triangles: 8e5, x: 30, z: 5 },
  ]);
  assert.equal(header.bench[0].map, 'Castle Creek');
  assert.ok(header.legend.bench);
});

test('someone is idle 20 minutes after they last did anything, and never if their page does not say', () => {
  const {
    room,
    ps: [a, b],
    run,
  } = setup(2);
  room.idled(a, 19 * 60);
  run(59);
  assert.equal(room.idle(a), false);
  run(2);
  assert.deepEqual([room.idle(a), room.idle(b)], [true, false]);
  room.idled(a, 0);
  assert.equal(room.idle(a), false);
});
