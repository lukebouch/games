// The same promises, kept by every game. What they are is in kit/testing/contract.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { games } from '../../games/server.ts';
import { acornRush } from '../../kit/template/match.ts';
import * as K from '../../kit/testing/contract.ts';

const players = (v: any) => v.players;
const ack = (own: any) => own?.ack ?? 0;
/** Wanders, changing direction now and then. */
const way = (seq: number, id: number) => [1, 0, -1, 1, 0, 1, -1][(Math.floor(seq / 20) + id) % 7];
const PROFILES: Record<string, Omit<K.Profile, 'game'>> = {
  'boom-party': {
    play: 'play',
    roster: players,
    ack,
    robots: { robots: 7 },
    colors: true,
    inputs: (_v, _o, id, seq) => [
      { seq, dx: way(seq, id), dy: way(seq, id + 2), a: seq % 90 === 9, f: seq % 50 === 9, aim: seq / 10 },
    ],
  },
  'moon-market': {
    play: 'bid',
    roster: players,
    robots: { shoppers: 8 },
    colors: true,
    inputs: (v, _o, _id, seq) => [{ round: v?.round ?? 1, fruit: seq % 3, coins: 1 }],
    watching: own => assert.equal(own, null),
  },
  'night-shift': {
    play: 'play',
    roster: v => [v.guard, ...(v.thieves ?? [])].filter(Boolean),
    ack,
    colors: true,
    inputs: (_v, _o, id, seq) => [
      {
        seq,
        dx: way(seq, id),
        dy: way(seq, id + 3),
        a: seq % 70 > 50,
        b: seq % 110 === 5,
        c: seq % 300 === 5,
        aim: seq / 20,
      },
    ],
    watching: own => {
      assert.equal(own.role, 'spectator');
      assert.ok(!('me' in own));
    },
  },
  'putter-cove': {
    play: 'play',
    roster: players,
    colors: true,
    robots: { robots: 7 },
    watching: own => assert.equal(own, null),
    inputs: (v, _o, id, seq) => {
      const p = v?.players.find((s: { id: number }) => s.id === id);
      return !p || p.strokes >= 6 ? [] : [{ hole: v.hole, stroke: p.strokes, angle: seq / 7, power: 0.54 }];
    },
  },
  paintball: {
    play: 'play',
    roster: players,
    ack,
    robots: { robots: 7 },
    colors: true,
    inputs: (_v, _o, id, seq) => [{ a: 'run', k: [[seq, seq % 30 ? 0 : 1, way(seq, id) * 100, 100, seq * 100, 0]] }],
    watching: own => assert.deepEqual(own, { ack: 0 }),
  },
  'rapid-rescue': {
    play: 'play',
    roster: players,
    ack,
    robots: { robots: 7 },
    colors: true,
    inputs: (_v, _o, id, seq) => [{ seq, dx: way(seq, id), dy: way(seq, id + 2), cast: seq % 60 === 3 }],
  },
  splashdown: {
    play: 'play',
    roster: players,
    ack,
    robots: { robots: 7 },
    colors: true,
    inputs: (_v, _o, id, seq) => [{ a: 'run', k: [[seq, seq % 30 ? 0 : 1, way(seq, id) * 100, 100, seq * 100, 0]] }],
    watching: own => assert.deepEqual(own, { ack: 0 }),
  },
  'last-wizard-standing': {
    play: 'play',
    roster: players,
    ack,
    robots: {},
    inputs: (_v, _o, id, seq) => [
      {
        a: 'run',
        seq,
        keys: 15 + way(seq, id) * 15 + ((15 + way(seq, id + 2) * 15) << 5),
        yaw: seq / 20,
        pitch: 0,
        seen: seq,
      },
      { a: 'ready' },
      ...(seq % 200 === 7 ? [{ a: 'role', role: 'hunter' }] : []),
    ],
    watching: own => assert.deepEqual(own, { ack: 0, seat: -1, queued: 0, self: null }),
  },
  // npm run new copies this one.
  'acorn-rush': {
    play: 'play',
    roster: players,
    ack,
    robots: { robots: 7 },
    colors: true,
    inputs: (_v, _o, id, seq) => [{ seq, dx: way(seq, id), dy: way(seq, id + 2), dash: seq % 60 === 3 }],
  },
  'hung-out-to-dry': {
    play: 'play',
    roster: players,
    ack,
    robots: { robots: 7 },
    colors: true,
    inputs: (_v, _o, id, seq) => [
      {
        seq,
        x: way(seq, id),
        y: way(seq, id + 2) / 2,
        boost: seq % 80 > 50,
        fire: seq % 60 === 3,
        roll: seq % 200 === 9,
      },
    ],
    watching: own => assert.deepEqual(own, { ack: 0, me: null, pins: 0, pinIn: 0, out: 0, life: 0 }),
  },
  jailbreak: {
    play: 'play',
    roster: players,
    ack,
    robots: { robots: 3 },
    colors: true,
    inputs: (_v, _o, id, seq) => [{ seq, dx: way(seq, id), dy: way(seq, id + 2), hit: seq % 60 === 3 }],
  },
  'signal-cabin': {
    play: 'play',
    roster: players,
    colors: true,
    robots: { robots: 7 },
    watching: own => assert.equal(own, null),
    inputs: (v, _o, id) => {
      if (!v) return [];
      const point = v.players.findIndex((s: { id: number }) => s.id === id);
      if (point < 0) return [];
      const first = Math.ceil((point * 8) / v.players.length);
      return [{ point: first, serial: v.points[first].serial }];
    },
  },
  'moving-day': {
    play: 'play',
    roster: v => v.world.movers,
    ack,
    robots: { robots: 7 },
    colors: true,
    inputs: (_v, _o, id, seq) => [
      {
        seq,
        dx: way(seq, id),
        dy: way(seq, id + 2),
        grab: seq % 60 === 3,
        heave: seq % 90 > 70,
        turn: way(seq, id),
      },
    ],
  },
  'doodle-dash': {
    play: 'play',
    roster: players,
    robots: { robots: 5 },
    colors: true,
    inputs: (v, _o, id, seq) => [
      { a: 'pick', i: seq % 3 },
      { a: 'draw', id: seq, c: seq % 22, w: seq % 4, p: [100, 100, 140, 150] },
      { a: 'fill', c: seq % 22, x: 200, y: 200 },
      { a: 'guess', text: v?.drawer === id ? 'hi' : 'apple' },
      { a: 'react', up: seq % 2 === 0 },
      ...(seq % 40 === 0 ? [{ a: 'undo' }] : []),
    ],
    watching: own => assert.deepEqual(own, { ack: 0, word: null, choices: null, close: 0, closeWord: '' }),
  },
  'tanks-rebirth': {
    play: 'play',
    roster: players,
    ack,
    robots: { robots: 3 },
    colors: true,
    inputs: (_v, _o, id, seq) => [
      {
        seq,
        dx: way(seq, id),
        dy: way(seq, id + 2),
        aim: (seq % 12) * 0.5,
        fire: seq % 45 === 5,
        mine: seq % 120 === 10,
      },
    ],
    watching: own => assert.deepEqual(own, { ack: 0 }),
  },
  'button-bonk': {
    play: 'aim',
    roster: players,
    robots: { robots: 7 },
    colors: true,
    inputs: (v, _o, id, seq) => [{ round: v?.round ?? 1, angle: way(seq, id) * 1.5, power: 0.62 }],
    watching: own => assert.equal(own, null),
  },
};
/** Known to be broken. Un-todo each when it is mended. */
const TODO: Record<string, string[]> = {};
/** Garbage that gets through today. */
const KNOWN: Record<string, RegExp> = {};

const CHECKS: [keyof typeof K, string][] = [
  ['joinsMidMatch', 'takes people who turn up at any point'],
  ['leavesAndRejoins', 'takes back people who drop out, reload or open another tab'],
  ['removes', 'carries on without people who leave for good'],
  ['allLeave', 'survives an empty room'],
  ['everyoneReplaced', 'survives everyone being replaced'],
  ['viewsAreSound', 'sends only sound views, whatever the settings'],
  ['spectatorsSee', 'shows spectators everything but secrets'],
  ['robotIds', 'never numbers a robot like a person'],
  ['unpacks', 'gets back each view it packs for the wire'],
  ['colorsDiffer', 'dresses nobody the same'],
  ['hearsThroughLag', 'hears every input through lag'],
];
/** What new games start from keeps them too, though it isn't one. */
const all = [...games, acornRush];
test('every game has a profile', () => assert.deepEqual(Object.keys(PROFILES).sort(), all.map(g => g.info.id).sort()));
for (const game of all) {
  const id = game.info.id;
  const p: K.Profile = { game, ...PROFILES[id] };
  for (const [name, what] of CHECKS) {
    if (name === 'colorsDiffer' && !p.colors) continue;
    test(`${id} ${what}`, { todo: TODO[name]?.includes(id) }, () => {
      (K[name] as (p: K.Profile) => unknown)(p);
    });
  }
  for (const part of ['raw', 'fields'] as const)
    test(`${id} survives garbage (${part})`, async t => {
      const { tries, wrong } = K.survivesGarbage(p, part);
      const known = (w: string) => !!KNOWN[id]?.test(w);
      assert.ok(tries > 100);
      if (KNOWN[id])
        await t.test('even what is known to be mishandled', { todo: true }, () =>
          assert.deepEqual(wrong.filter(known), []),
        );
      assert.deepEqual(
        wrong.filter(w => !known(w)),
        [],
      );
    });
}
