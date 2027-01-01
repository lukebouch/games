import { test } from 'node:test';
import assert from 'node:assert/strict';
import { constants, createDeflateRaw } from 'node:zlib';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { firstLoad, fromHtml, importMap, staticImports } from './bytes/load.ts';
import { deflater, fieldBytes, patchBytes, percentile, sum, utf8 } from './bytes/wire.ts';
import { Tracker, apply } from '../shared/delta.ts';

test('the parts of a view add up to the whole of it', () => {
  const view = {
    tick: 3,
    players: [
      { id: 1, p: [1, 2, 3] },
      { id: -1, bot: 'Chalk' },
    ],
    events: [],
    name: 'Lé',
  };
  const own = { ack: 9 };
  const s = JSON.stringify({ t: 'view', view, own });
  const parts = fieldBytes(view, new Map(), 'view.');
  fieldBytes(own, parts, 'own.');
  assert.deepEqual([...parts.keys()].sort(), [
    'own.ack',
    'own.{}',
    'view.events',
    'view.name',
    'view.players.[]',
    'view.players.bot',
    'view.players.id',
    'view.players.p',
    'view.tick',
    'view.{}',
  ]);
  assert.equal(parts.get('view.players.p'), 7);
  assert.equal(sum([...parts.values()]) + utf8('{"t":"view","view":,"own":}'), utf8(s));
});

test('the parts of a change add up to the whole of it, each where it changed', () => {
  const t = new Tracker();
  const view = {
    tick: 3,
    players: [
      { id: 1, p: [1, 2, 3] },
      { id: -1, p: [0, 0, 0], bot: 'Chalk' },
    ],
    events: [] as unknown[],
  };
  const was = apply(null, JSON.parse(t.update(view)!));
  view.tick = 4;
  view.players[1].p = [5, 5, 5];
  view.players.push({ id: 2, p: [1, 1, 1] });
  view.events = [{ e: 'pop' }];
  const d = JSON.parse(t.update(view)!);
  const now = apply(was, d);
  const parts = patchBytes(d, now, new Map(), 'view.');
  assert.equal(sum([...parts.values()]), utf8(JSON.stringify(d)));
  assert.deepEqual([...parts.keys()].sort(), [
    'view.events.[]',
    'view.events.e',
    'view.players.[]',
    'view.players.id',
    'view.players.p',
    'view.tick',
    'view.{}',
  ]);
  assert.equal(parts.get('view.players.p'), utf8('[[5,5,5]]') + utf8('[1,1,1]')); // one changed whole, one new
});

test("a position that moved by thousandths is the position's bytes", () => {
  const t = new Tracker();
  const view = { tick: 3, players: [{ id: 1, p: [10.5, 0, -3.25] }] };
  const was = apply(null, JSON.parse(t.update(view)!));
  view.tick = 4;
  view.players[0].p = [10.502, 0, -3.249];
  const d = JSON.parse(t.update(view)!);
  const now = apply(was, d);
  const parts = patchBytes(d, now, new Map(), 'view.');
  assert.deepEqual(d.players[0].p, [0, 2, 0, 1]);
  assert.equal(parts.get('view.players.p'), utf8('[0,2,0,1]'));
  assert.equal(sum([...parts.values()]), utf8(JSON.stringify(d)));
});

test("a body whose numbers moved by steps gives each step to its number's field, and the rest as usual", () => {
  const t = new Tracker();
  const view = { clock: 3.5, trucks: [{ id: 1, x: 10.5, y: -3.25, vx: 0.5, name: 'Rusty', hit: false }] };
  const was = apply(null, JSON.parse(t.update(view)!));
  view.clock = 3.501;
  view.trucks[0] = { ...view.trucks[0], x: 10.75, y: -3.5, vx: 0.625, hit: true };
  const d = JSON.parse(t.update(view)!);
  const now = apply(was, d);
  const parts = patchBytes(d, now, new Map(), 'view.', was);
  assert.deepEqual(d, [0, 1, { trucks: { 0: [0, 0, 250, -250, 125, { hit: true }] } }]);
  assert.equal(sum([...parts.values()]), utf8(JSON.stringify(d)));
  assert.deepEqual(Object.fromEntries(parts), {
    'view.clock': 1,
    'view.{}': utf8('[0,,{"trucks":}]'),
    'view.trucks.id': 1,
    'view.trucks.x': 3,
    'view.trucks.y': 4,
    'view.trucks.vx': 3,
    'view.trucks.hit': 4,
    'view.trucks.[]': utf8('{"0":[0,,,,,{"hit":}]}'),
  });
});

test('deflating by hand matches a stream flushed after each message', async () => {
  const messages = [
    '{"t":"view","view":{"x":1}}',
    '{"t":"view","view":{"x":1}}',
    '{"t":"room","room":{"phase":"match"}}',
  ];
  const d = deflater();
  const mine = messages.map(d);
  const z = createDeflateRaw();
  const theirs: number[] = [];
  let got = 0;
  z.on('data', (c: Buffer) => {
    got += c.length;
  });
  for (const m of messages)
    await new Promise<void>(done => {
      z.write(m);
      z.flush(constants.Z_SYNC_FLUSH, () => {
        theirs.push(got - 4);
        got = 0;
        done();
      });
    });
  assert.deepEqual(mine, theirs);
  assert.ok(mine[1] < mine[0]); // the second is mostly a back-reference
});

test('percentiles are nearest-rank', () => {
  assert.equal(percentile([5, 1, 4, 2, 3], 95), 5);
  assert.equal(
    percentile(
      Array.from({ length: 100 }, (_, i) => i + 1),
      95,
    ),
    95,
  );
  assert.equal(percentile([], 95), 0);
});

test('first load follows the page head and static imports, never import()', () => {
  const html =
    '<script type="module" crossorigin src="./assets/index-a.js"></script><link rel="stylesheet" href="./assets/index-b.css"><link rel="icon" href="data:,"><link rel="apple-touch-icon" href="./assets/home.png"><link rel="preload" as="font" href="./assets/f.woff2">';
  assert.deepEqual(fromHtml(html), ['assets/index-a.js', 'assets/index-b.css', 'assets/f.woff2']);
  assert.deepEqual(
    staticImports('import{a as b}from"./x-1.js";import"./y-2.js";const c=()=>import("./z-3.js")', 'assets/index-a.js'),
    ['assets/x-1.js', 'assets/y-2.js'],
  );
  const map = importMap('<script type="importmap">{"imports":{"./assets/x.js":"./assets/x-1.js"}}</script>');
  assert.deepEqual(staticImports('import{a as b}from"./x.js";import"./y-2.js"', 'assets/index-a.js', map), [
    'assets/x-1.js',
    'assets/y-2.js',
  ]);
});

test('of files a game fetches only one of, first load counts the one and lists each', () => {
  const dist = mkdtempSync(join(tmpdir(), 'bytes-'));
  mkdirSync(join(dist, 'assets'));
  const chunks = {
    'games/g/client.ts': ['assets/g.js'],
    'games/g/field.ts': ['assets/field.js', 'assets/g.js'],
    'games/h/client.ts': ['assets/h.js'],
  };
  writeFileSync(
    join(dist, 'index.html'),
    `<script type="application/json" id="chunks">${JSON.stringify(chunks)}</script>`,
  );
  for (const [f, n] of [
    ['assets/g.js', 100],
    ['assets/field.js', 1000],
    ['assets/a.json', 10],
    ['assets/b.json', 30],
    ['assets/h.js', 7],
  ] as const)
    writeFileSync(join(dist, f), 'x'.repeat(n));
  const { games } = firstLoad(dist, ['g', 'h'], {
    g: { files: ['assets/a.json', 'assets/b.json'], counted: 'assets/a.json' },
  });
  assert.deepEqual(games.g, {
    parts: ['games/g/client.ts', 'games/g/field.ts'],
    files: { 'assets/a.json': 10, 'assets/field.js': 1000, 'assets/g.js': 100 },
    total: 1110,
    oneOf: { 'assets/a.json': 10, 'assets/b.json': 30 },
  });
  assert.deepEqual(games.h, { parts: ['games/h/client.ts'], files: { 'assets/h.js': 7 }, total: 7 });
});
