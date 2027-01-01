// Who may do what in a room, and who plays, watches or waits.
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { spend } from '../../kit/spare.ts';
import { games } from '../../games/server.ts';
import { IDLE, pack } from '../../engine/control.ts';
import {
  MAX_PLAYERS,
  MAX_SPECTATORS,
  ROOM_SETTINGS,
  SEATS,
  SPECTATOR,
  allowed,
  applies,
  seatsFor,
  type ServerMsg,
  type Setting,
} from '../protocol.ts';
import type { Match } from '../server/match.ts';
import { Room, type Player } from '../server/room.ts';
import { Fake, fake, setup, views } from './rooms.ts';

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
  assert.deepEqual(room.roomSettings, { proximity: 0, carry: 30, radio: 1, leveling: 1 });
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
  assert.deepEqual(room.roomSettings, { proximity: 0, carry: 50, radio: 1, leveling: 1 });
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

test('a match starts only with as many players as it needs', () => {
  const {
    room,
    ps: [a],
  } = setup(1);
  room.pick(a, 'duo');
  room.start(a);
  assert.equal(room.phase, 'setup');
  room.join('p1', 't1', () => {});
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

test('someone gone too long is a newcomer, but the match is told who they were in it', () => {
  const {
    room,
    ps: [a, b],
    run,
    match,
  } = setup(2);
  room.pick(a, 'one');
  room.start(a);
  room.leave(b);
  run(15.1);
  const back = room.join('p1', 't1', () => {}) as Player;
  assert.notEqual(back.id, b.id);
  assert.deepEqual(match().calls.at(-1), ['join', back.id, b.id]);
  // Once told, coming and going is as for anyone, and another match knows nothing of it.
  room.leave(back);
  room.join('p1', 't1', () => {});
  assert.deepEqual(match().calls.at(-1), ['join', back.id]);
  room.leave(back);
  run(15.1);
  room.toSetup(a);
  room.start(a);
  const last = room.join('p1', 't1', () => {}) as Player;
  assert.deepEqual(match().calls.at(-1), ['join', last.id]);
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

test('with more people than seats a match starts anyway, and whoever sat out goes first in the next', () => {
  const {
    room,
    ps: [a],
    ps,
    match,
  } = setup(12);
  const seated = () =>
    new Set(
      match()
        .ctx.players()
        .map(p => p.id),
    );
  const out = () => ps.filter(p => !seated().has(p.id)).map(p => p.id);
  room.pick(a, 'one'); // seats 8
  const sat: number[] = [];
  for (let i = 0; i < 6; i++) {
    room.start(a);
    assert.equal(room.phase, 'match');
    assert.equal(seated().size, 8);
    assert.ok(
      out().every(id => sat.slice(-4).every(before => before !== id)),
      'nobody sits out twice in a row',
    );
    sat.push(...out());
    room.toSetup(a);
  }
  // Four of twelve each time, so in six matches everyone sat out twice.
  assert.ok(ps.every(p => sat.filter(id => id === p.id).length === 2));
  // Someone who arrives while every seat is taken goes first too, and a setting can seat fewer.
  room.start(a);
  const late = room.join('late', 'late', () => {}) as Player;
  assert.ok(!seated().has(late.id));
  room.toSetup(a);
  room.start(a);
  assert.ok(seated().has(late.id));
  room.toSetup(a);
  room.pick(a, 'big');
  room.configure(a, 'size', 0);
  room.start(a);
  assert.equal(seated().size, 3);
});

test('an admin can help someone here, but only with what makes sense for them as they are', () => {
  const {
    room,
    ps: [a, b],
    got,
    seen,
    run,
  } = setup(2);
  const helps = () => got[1].flatMap(m => (m.t === 'help' ? [m.help] : []));
  assert.equal(room.help(99, { do: 'reload' }), false);
  for (const what of ['mute', 'unmute', 'redial', 'letin'] as const) assert.equal(room.help(b.id, { do: what }), false);
  room.call(b, true, false);
  assert.ok(b.asking);
  assert.ok(room.help(b.id, { do: 'letin' }));
  assert.ok(b.voice && !b.asking);
  assert.equal(room.help(b.id, { do: 'unmute' }), false);
  assert.ok(room.help(b.id, { do: 'mute' }));
  assert.ok(!b.muted, 'muting is for their page to do');
  room.call(b, true, true);
  assert.equal(room.help(b.id, { do: 'mute' }), false);
  assert.ok(room.help(b.id, { do: 'unmute' }));
  assert.ok(b.muted, 'and unmuting for them');
  assert.ok(room.help(b.id, { do: 'rename', name: 'Zed' }));
  run(0.1);
  assert.equal(seen(0).players[1].name, 'Zed');
  assert.ok(room.help(b.id, { do: 'ease', on: true }));
  assert.deepEqual(
    helps().map(h => h.do),
    ['mute', 'unmute', 'rename', 'ease'],
  );
  // Lowered graphics hold through a reload, until they are put back.
  room.leave(b);
  assert.equal(room.help(b.id, { do: 'reload' }), false);
  const again = () => room.join('Zed', b.token, s => got[1].push(JSON.parse(s)));
  again();
  assert.deepEqual(helps().at(-1), { do: 'ease', on: true });
  room.help(b.id, { do: 'ease', on: false });
  const n = helps().length;
  room.leave(b);
  again();
  assert.equal(helps().length, n);
  assert.ok(!JSON.stringify(got[0]).includes('"help"'), 'nobody else is told');
  assert.ok(room.players.includes(a));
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

test('the host and admins share one lobby message across games and room restores', () => {
  const {
    room,
    ps: [host, guest, admin],
    run,
    seen,
  } = setup(3);
  admin.admin = true;
  room.setLobbyMessage(host, ' Back at 7! ');
  room.setLobbyMessage(guest, '');
  run(0.1);
  assert.equal(seen(1).lobbyMessage, 'Back at 7!');
  room.pick(host, 'one');
  room.setLobbyMessage(admin, 'Back at 8!');
  room.start(host);
  run(0.1);
  assert.equal(seen(0).lobbyMessage, 'Back at 8!');
  const restored = Room.restore(room.save(), [fake('one', [1, 8])]);
  assert.equal(restored.lobbyMessage, 'Back at 8!');
  assert.equal(restored.setLobbyMessage('admin', 'x'.repeat(241)), false);
  assert.equal(restored.lobbyMessage, 'Back at 8!');
  room.setLobbyMessage(host, '');
  run(0.1);
  assert.equal(seen(2).lobbyMessage, undefined);
  assert.equal(room.save().lobbyMessage, undefined);
});

test('an abandoned match in a persistent room goes back to its lobby and message', () => {
  const {
    room,
    ps: [host],
    run,
  } = setup(1);
  room.keepOpenUntil = 'manual';
  room.setLobbyMessage('admin', 'Back later');
  room.pick(host, 'one');
  room.start(host);
  room.leave(host, true);
  run(61);
  assert.deepEqual([room.host, room.phase, room.match, room.lobbyMessage], [0, 'setup', null, 'Back later']);
});

test('a room is not said to be busy with slow work that the whole thread shares', t => {
  const { room, ps, match } = setup(2);
  room.pick(ps[0], 'one');
  room.start(ps[0]);
  let now = 0;
  mock.method(performance, 'now', () => now);
  t.after(() => mock.restoreAll());
  match().tick = () => {
    now += 14;
    spend(10);
  };
  const took: number[] = [];
  room.onSimulation = ms => took.push(ms);
  room.tick();
  assert.deepEqual(took.map(Math.round), [4]);
});
