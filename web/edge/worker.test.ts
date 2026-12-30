import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { prepare } from './publish.ts';
import { namespace } from './storage.ts';
import worker from './worker.ts';

const env = {
  ASSETS: { fetch: async (r: Request) => new Response(`file ${new URL(r.url).pathname}`) },
  ORIGIN: 'https://origin.example',
  EDGE_SECRET: 's3cret',
};
const ask = (path: string, init?: RequestInit, e: Parameters<typeof worker.fetch>[1] = env) =>
  worker.fetch(new Request('https://games.example' + path, init), e);
/** What the game server would have been asked. */
function origin(t: TestContext, answer = () => new Response('origin')) {
  const asked: Request[] = [];
  t.mock.method(globalThis, 'fetch', async (r: Request) => {
    asked.push(r);
    return answer();
  });
  return asked;
}

test('pages come from Cloudflare, and only what the game server is for goes to it', async t => {
  const asked = origin(t);
  for (const [path, file] of [
    ['/', '/index.html'],
    ['/?watch', '/index.html'],
    ['/tv', '/index.html'],
    ['/privacy', '/privacy.html'],
    ['/steam-deck.sh', '/steam-deck.sh'],
  ]) {
    const r = await ask(path);
    assert.deepEqual(
      [await r.text(), r.headers.get('cache-control'), r.headers.get('x-bonus-room-served')],
      [`file ${file}`, 'no-cache', 'edge'],
    );
  }
  const slash = await ask('/tv/');
  assert.deepEqual([slash.status, slash.headers.get('location')], [302, '/tv']);
  for (const path of [
    '/status',
    '/status/',
    '/STATUS',
    '/%73tatus',
    '/drain',
    '/admin/../status',
    '/admin/%2e%2e/drain',
    '//status',
    '/admin.html',
    '/release.json',
    '/_headers',
    '/quick/x',
    '/wsx',
    '/constructor',
  ]) {
    for (const method of ['GET', 'POST']) {
      const r = await ask(path, { method });
      assert.deepEqual([r.status, r.headers.get('cache-control')], [404, 'no-store'], `${method} ${path}`);
    }
  }
  assert.equal((await ask('/', { method: 'POST' })).status, 404);
  assert.equal(asked.length, 0);
  const paths = [
    '/quick',
    '/deploy',
    '/ws?check',
    '/admin',
    '/admin/rooms/ABC?x=1',
    '/journals/a.jsonl',
    '/assets/old.js',
  ];
  for (const path of paths) assert.equal(await (await ask(path)).text(), 'origin');
  await ask('/', { headers: { upgrade: 'WebSocket' } });
  assert.deepEqual(
    asked.map(r => r.url),
    [...paths, '/'].map(p => 'https://origin.example' + p),
  );
});

test('the game server hears who is visiting from the Worker alone, and its answer is passed on as it is', async t => {
  const answer = new Response(null, { status: 303, headers: { location: '/admin', 'set-cookie': 'admin=x; Secure' } });
  const asked = origin(t, () => answer);
  const r = await ask('/admin/login', {
    method: 'POST',
    body: 'password=p',
    headers: {
      cookie: 'admin=old',
      'cf-connecting-ip': '1.2.3.4',
      'x-bonus-room-visitor': '6.6.6.6',
      'x-bonus-room-edge': 'guess',
      'x-forwarded-proto': 'http',
    },
  });
  assert.equal(r, answer);
  const [got] = asked;
  const { headers } = got;
  assert.deepEqual([got.method, got.redirect, await got.text()], ['POST', 'manual', 'password=p']);
  assert.deepEqual(
    ['x-bonus-room-visitor', 'x-bonus-room-edge', 'cookie', 'x-forwarded-proto'].map(h => headers.get(h)),
    ['1.2.3.4', 's3cret', 'admin=old', 'https'],
  );
});

test('it never asks itself, and says so when the game server is away', async t => {
  const asked = origin(t, () => {
    throw new Error('refused');
  });
  assert.equal((await ask('/quick', {}, { ...env, EDGE_SECRET: undefined })).status, 503);
  assert.equal((await ask('/quick', {}, { ...env, ORIGIN: 'https://games.example' })).status, 503);
  assert.equal((await ask('/quick', { headers: { 'x-bonus-room-edge': 's3cret' } })).status, 508);
  assert.equal(asked.length, 0);
  const r = await ask('/quick');
  assert.deepEqual([r.status, r.headers.get('cache-control')], [502, 'no-store']);
});

test('only what visitors may have is uploaded', () => {
  const top = mkdtempSync(join(tmpdir(), 'edge-'));
  const [from, to] = [join(top, 'page'), join(top, 'public')];
  try {
    mkdirSync(join(from, 'assets'), { recursive: true });
    const all = ['index.html', 'admin.html', 'privacy.html', 'steam-deck.sh', 'commit', '.env', 'index.html.br'];
    for (const f of [...all, 'assets/a-1.js', 'assets/a-1.js.br', 'assets/a-1.js.gz', 'assets/.env'])
      writeFileSync(join(from, f), 'x');
    writeFileSync(join(from, 'release.json'), JSON.stringify({ build: 'a'.repeat(12) }));
    assert.equal(prepare(from, to), 'a'.repeat(12));
    assert.deepEqual(readdirSync(to, { recursive: true }).map(String).sort(), [
      '_headers',
      'assets',
      'assets/a-1.js',
      'index.html',
      'privacy.html',
      'steam-deck.sh',
    ]);
  } finally {
    rmSync(top, { recursive: true });
  }
});

test('a connection says which server the coordinator chose, and goes through whatever becomes of that', async t => {
  const asked = origin(t);
  const COORDINATOR = namespace();
  const on = { ...env, COORDINATOR, COORDINATOR_KEY: 'k3y', SERVER_ID: 'main' };
  const headers = { upgrade: 'websocket', 'x-bonus-room-server': 'forged', 'x-bonus-room-epoch': '99' };
  const assigned = async (path: string, e: Parameters<typeof worker.fetch>[1]) => {
    await ask(path, { headers }, e);
    const got = asked.pop()!.headers;
    return [got.get('x-bonus-room-server'), got.get('x-bonus-room-epoch')];
  };
  const none = [null, null];
  assert.deepEqual(await assigned('/ws?room=ABC', on), none, 'nobody has registered');
  const load = { rooms: 0, capacity: 9, players: 0 };
  const report = { server: 'main', boot: 'b', seq: 1, started: 1, draining: false, stopping: false, rooms: [], load };
  const say = (body: object, key = 'k3y', what = 'report', e: Parameters<typeof worker.fetch>[1] = on) =>
    ask(
      `/coordinator/${what}`,
      {
        method: 'POST',
        body: JSON.stringify(body),
        headers: { authorization: `Bearer ${key}` },
      },
      e,
    );
  // Only with the key, which is for that one server.
  assert.equal((await say(report, 'guess')).status, 404);
  assert.equal((await ask('/coordinator/report', {}, on)).status, 404);
  assert.equal((await say(report, 'k3y', 'route')).status, 404);
  assert.equal((await say(report, '', 'report', env)).status, 404);
  assert.equal((await say(report, 'undefined', 'report', { ...on, COORDINATOR_KEY: undefined })).status, 404);
  assert.equal((await say({ ...report, server: 'other' })).status, 403);
  assert.deepEqual(await assigned('/ws', on), none);
  assert.deepEqual(await (await say(report)).json(), { ok: true, epoch: 1, conflicts: [] });
  for (const path of ['/ws?room=ABC', '/ws', '/', '/ws?room=%22%3B'])
    assert.deepEqual(await assigned(path, on), ['main', '1'], path);
  assert.deepEqual(await assigned('/ws', { ...on, COORDINATOR_KEY: '' }), none, 'turned off');
  assert.deepEqual(await assigned('/ws', { ...on, SERVER_ID: 'other' }), none, 'one it doesn’t know');
  const broken = (fetch: () => Promise<Response>) => ({ ...on, COORDINATOR: { getByName: () => ({ fetch }) } });
  assert.deepEqual(
    await assigned(
      '/ws',
      broken(() => Promise.reject(new Error('overloaded'))),
    ),
    none,
  );
  assert.deepEqual(
    await assigned(
      '/ws',
      broken(async () => new Response('no', { status: 500 })),
    ),
    none,
  );
  assert.deepEqual(
    await assigned(
      '/ws',
      broken(() => new Promise(() => {})),
    ),
    none,
    'it doesn’t wait for long',
  );
});
