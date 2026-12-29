import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read } from '../server/messages.ts';

const say = (m: unknown) => read(JSON.stringify(m));
test('names, codes and tokens are tidied, and anything else in their place counts as none', () => {
  assert.deepEqual(say({ t: 'join', name: ' A\u0007nn​  ', code: 'ab1', token: 'x'.repeat(99), back: true, more: 1 }), {
    t: 'join',
    name: 'Ann',
    code: 'AB1',
    token: 'x'.repeat(64),
    back: true,
  });
  for (const v of [undefined, null, 1, true, [], {}, { toString: 1 }])
    assert.deepEqual(say({ t: 'join', name: v, code: v, token: v, back: v }), {
      t: 'join',
      name: '',
      code: '',
      token: '',
      back: v === true,
    });
  assert.deepEqual(say({ t: 'watch', code: ['ABC'] }), { t: 'watch', code: '' });
});
test('what only the room or a game can judge arrives as it was', () => {
  for (const v of [null, 1, 'x', [1], { a: { b: 1 } }]) {
    assert.deepEqual(say({ t: 'input', match: 1, data: v }), { t: 'input', match: 1, data: v });
    assert.deepEqual(say({ t: 'pick', game: v, settings: v }), { t: 'pick', game: v, settings: v });
    assert.deepEqual(say({ t: 'set', key: v, value: v }), { t: 'set', key: v, value: v });
    assert.deepEqual(say({ t: 'host', id: v }), { t: 'host', id: v });
  }
  for (const t of ['start', 'reset', 'setup', 'leave', 'resync', 'pick', 'set', 'host']) assert.equal(say({ t })?.t, t);
  assert.deepEqual(say({ t: 'resync', n: 3 }), { t: 'resync' });
  for (const match of [undefined, null, '1', 0.5]) assert.equal(say({ t: 'input', match, data: 1 }), null); // such as from an older page
});
test('calls are read, and what sets them up is not too long', () => {
  assert.deepEqual(say({ t: 'call', on: 1, muted: true }), { t: 'call', on: false, muted: true });
  const s = { t: 'signal', to: 2, call: 1, mine: 3, data: 'x' };
  assert.deepEqual(say(s), s);
  for (const bad of [{ to: '2' }, { call: null }, { mine: 0.5 }, { data: {} }, { data: 'x'.repeat(12_001) }])
    assert.equal(say({ ...s, ...bad }), null);
});
test('anything that is not a message is nothing', () => {
  for (const m of [
    null,
    1,
    'x',
    true,
    [],
    {},
    [{ t: 'start' }],
    { t: 1 },
    { t: ['start'] },
    { t: 'nope' },
    { t: '__proto__' },
    { t: 'constructor' },
    { t: 'sync' },
    { t: 'sync', at: '1' },
    { t: 'sync', at: null },
  ])
    assert.equal(say(m), null, JSON.stringify(m));
  for (const s of ['', '{', 'undefined', '{"t":"sync","at":1e999}', '[[[[']) assert.equal(read(s), null, s);
  assert.deepEqual(say({ t: 'sync', at: -1.5 }), { t: 'sync', at: -1.5 });
});

test('reports from browsers are read, and kept short', () => {
  const r = {
    t: 'report',
    what: 'voice',
    where: 'peer',
    text: 'failed',
    build: 'abc',
    detail: { outcome: 'failed', after: 10.2, retried: true },
  };
  assert.deepEqual(say(r), r);
  const { detail: _, ...plain } = r;
  assert.deepEqual(say({ ...plain, stack: 'at x' }), { ...plain, stack: 'at x' });
  for (const bad of [
    { what: 'other' },
    { text: 'x'.repeat(401) },
    { stack: 1 },
    { build: undefined },
    { detail: { a: {} } },
    { detail: Object.fromEntries('abcdefghi'.split('').map(k => [k, 1])) },
  ])
    assert.equal(say({ ...r, ...bad }), null, JSON.stringify(bad));
});

test('FPS reports require bounded whole frame rates', () => {
  const report = { t: 'fps', match: 1, min: 15, avg: 45, max: 60 };
  assert.deepEqual(say({ ...report, id: 123 }), report);
  for (const avg of [undefined, '60', -1, 12.5, 2001]) assert.equal(say({ ...report, avg }), null);
});

test('FPS reports may say how a 3D game was drawing', () => {
  const report = { t: 'fps', match: 1, min: 15, avg: 45, max: 60, level: 'High', ratio: 1.5 };
  assert.deepEqual(say(report), report);
  assert.deepEqual(say({ ...report, level: 'Ultra' }), { ...report, level: 'Ultra' });
  for (const bad of [{ level: 'Auto' }, { ratio: 0 }, { ratio: '1' }])
    assert.equal(say({ ...report, ...bad }), null, JSON.stringify(bad));
});

test('devices are read, and kept short', () => {
  const d = {
    t: 'device',
    match: 1,
    w: 1920,
    h: 1080,
    dpr: 1.25,
    saver: false,
    cap: 60,
    gpu: 'ANGLE (NVIDIA GeForce RTX 3060)',
  };
  assert.deepEqual(say(d), d);
  const { gpu: _, cap: __, ...plain } = d;
  assert.deepEqual(say({ ...plain, saver: 'yes', ua: 'x' }), plain);
  for (const bad of [
    { w: 1.5 },
    { h: -1 },
    { dpr: 0 },
    { dpr: 99 },
    { gpu: 'x'.repeat(121) },
    { cap: 0 },
    { cap: 60.5 },
    { match: undefined },
  ])
    assert.equal(say({ ...d, ...bad }), null, JSON.stringify(bad));
});

test('FPS reports may carry frame timing, renderer counts, place and switches, within bounds and to a tenth of a millisecond', () => {
  const report = {
    t: 'fps',
    match: 1,
    min: 15,
    avg: 45,
    max: 60,
    p: [16.66, 33.3, 71.04],
    slow: 3,
    cpu: [4.25, 6],
    gpu: 9.81,
    lt: [2, 180],
    r: [412, 1_250_000, 31, 220, 18],
    level: 'Medium',
    ratio: 1.25,
    at: [12.34, 4, -30.26, 1.5708, -0.2],
    o: { noShadows: true, ratio: 1, far: 200 },
  };
  assert.deepEqual(say(report), {
    ...report,
    p: [16.7, 33.3, 71],
    cpu: [4.3, 6],
    gpu: 9.8,
    at: [12.3, 4, -30.3, 1.57, -0.2],
  });
  assert.ok(JSON.stringify(report).length < 400);
  for (const bad of [
    { p: [1, 2] },
    { p: [1, 2, -3] },
    { slow: 1.5 },
    { cpu: [1, 70_000] },
    { gpu: '1' },
    { lt: [-1, 0] },
    { r: [1, 2, 3, 4] },
    { at: [0, 0, 1e6, 0, 0] },
    { at: [0, 0, 0, NaN, 0] },
    { o: { noShadows: false } },
    { o: { ratio: 9 } },
    { o: { far: 5 } },
    { o: { other: true } },
  ])
    assert.equal(say({ ...report, ...bad }), null, JSON.stringify(bad));
});

test('device reports may say what a 3D game draws on, within bounds', () => {
  const d = {
    t: 'device',
    match: 2,
    w: 1920,
    h: 1080,
    dpr: 1,
    saver: false,
    gpu: 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1050 Direct3D11 vs_5_0 ps_5_0, D3D11)',
    gl: 2,
    tex: 16384,
    timer: true,
    cores: 8,
    memory: 8,
    charging: false,
    buffer: [1920, 1080],
    screen: [1920, 1080],
    hz: 60,
    lighting: 'Auto',
  };
  assert.deepEqual(say(d), d);
  assert.deepEqual(say({ ...d, lighting: ' x\u0007y ' }), { ...d, lighting: 'xy' });
  for (const bad of [
    { gl: 3 },
    { tex: -1 },
    { memory: 'lots' },
    { buffer: [1] },
    { hz: 1.5 },
    { lighting: 'x'.repeat(13) },
  ])
    assert.equal(say({ ...d, ...bad }), null, JSON.stringify(bad));
});

test('render switches and benchmarks are read, with only known switches and a few stretches', () => {
  assert.deepEqual(say({ t: 'tune', id: 3, o: { noWater: true, noRobots: true } }), {
    t: 'tune',
    id: 3,
    o: { noWater: true, noRobots: true },
  });
  assert.deepEqual(say({ t: 'tune', id: 3, o: {} }), { t: 'tune', id: 3, o: {} });
  for (const bad of [{ id: '3', o: {} }, { id: 3 }, { id: 3, o: { hack: 1 } }])
    assert.equal(say({ t: 'tune', ...bad }), null);
  const part = [45, 30.5, 2, 5.1, 6.2, -1, 400, 900_000, 12.3, -4];
  assert.deepEqual(say({ t: 'bench', match: 1, map: 'Castle Creek', parts: [part] }), {
    t: 'bench',
    match: 1,
    map: 'Castle Creek',
    parts: [part],
  });
  for (const parts of [[], Array(11).fill(part), [part.slice(1)], [[...part.slice(0, 5), -2, ...part.slice(6)]]])
    assert.equal(say({ t: 'bench', match: 1, map: 'x', parts }), null);
  assert.ok(
    JSON.stringify({
      t: 'bench',
      match: 1,
      map: 'x'.repeat(40),
      parts: Array(10).fill([2000, 999.9, 9999, 99.9, 99.9, 99.9, 99999, 9_999_999, -999.9, -999.9]),
    }).length < 1024,
  );
});

test('lobby messages accept a clear and reject malformed or oversized edits', () => {
  const clear = { t: 'lobbyMessage', text: '' };
  assert.deepEqual(say(clear), clear);
  for (const text of [undefined, null, 42, 'x'.repeat(241)]) assert.equal(say({ ...clear, text }), null);
});
