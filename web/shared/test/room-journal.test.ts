// What a room writes down of its matches, and of how they ran for each player.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { games } from '../../games/server.ts';
import { type FrameDetail, type RoomView, type ServerMsg } from '../protocol.ts';
import { Room, type Player } from '../server/room.ts';
import { Fake, fake } from './rooms.ts';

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
