import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DeployNews } from '../protocol.ts';
import { DeployFeed, readDeploy, shown } from '../server/deploy.ts';
import { web } from '../server/web.ts';

const at = 1_000_000_000_000;
const MIN = 60_000;
const d = (o: object) =>
  readDeploy(JSON.stringify({ phase: 'building', commit: 'abc1234', subject: 'A change', started: at, at, ...o }));

test('reads only what makes sense of what deploy.sh wrote', () => {
  assert.deepEqual(d({ step: 'RUN npm ci', done: 3, of: 9 }), {
    phase: 'building',
    commit: 'abc1234',
    subject: 'A change',
    started: at,
    at,
    step: 'RUN npm ci',
    done: 3,
    of: 9,
  });
  for (const bad of [
    '',
    '{',
    'null',
    '[]',
    '{"phase":"building"}',
    JSON.stringify({ phase: 'gone', started: at, at }),
    JSON.stringify({ phase: 'live', started: 'x', at }),
  ])
    assert.equal(readDeploy(bad), null, bad);
  assert.deepEqual(d({ done: 12, of: 9 }), { ...d({}), done: 9, of: 9 });
  assert.equal(d({ done: 2 })!.done, undefined); // without how many there are, how many are done means nothing
  assert.equal(d({ rooms: -1, step: 5 })!.rooms, undefined);
  assert.equal(d({ subject: 'a\nb\u0007c' + 'x'.repeat(500) })!.subject, 'a b c' + 'x'.repeat(195));
});

test('shows a deploy until it is old news', () => {
  const up = at - MIN;
  assert.equal(shown(null, at, up), null);
  assert.ok(shown(d({}), at + 14 * MIN, up));
  assert.equal(shown(d({}), at + 16 * MIN, up), null); // it went without saying how it ended
  assert.ok(shown(d({ phase: 'live' }), at + MIN, up));
  assert.equal(shown(d({ phase: 'live' }), at + 3 * MIN, up), null);
  assert.ok(shown(d({ phase: 'failed' }), at + 10 * MIN, up));
  assert.equal(shown(d({ phase: 'failed' }), at + 16 * MIN, up), null);
  assert.equal(shown(d({ phase: 'swapping' }), at, up)!.phase, 'swapping');
  // Up since the swap began: this is the new version.
  assert.equal(shown(d({ phase: 'swapping' }), at + 2000, at + 1000)!.phase, 'live');
  assert.equal(shown(d({ phase: 'swapping' }), at + 4 * MIN, at + 1000), null);
});

test('streams what a deploy is doing to everyone listening', async () => {
  const top = mkdtempSync(join(tmpdir(), 'deploy-'));
  const file = join(top, 'deploy.json');
  let build = 'b1';
  const feed = new DeployFeed(file, () => build);
  const http = await web({ deploy: (req, res) => feed.listen(req, res) });
  http.listen(0);
  await once(http, 'listening');
  const { port } = http.address() as AddressInfo;
  const heard: unknown[] = [];
  const res = await new Promise<import('node:http').IncomingMessage>(done =>
    request({ port, path: '/deploy' }, done).end(),
  );
  try {
    assert.equal(res.statusCode, 200);
    assert.match(res.headers['content-type']!, /^text\/event-stream/);
    assert.equal(res.headers['cache-control'], 'no-store');
    let buf = '';
    res.setEncoding('utf8').on('data', (s: string) => {
      buf += s;
      for (let i; (i = buf.indexOf('\n\n')) >= 0; buf = buf.slice(i + 2)) {
        const m = /^data: (.*)$/m.exec(buf.slice(0, i));
        if (m) heard.push(JSON.parse(m[1]));
      }
    });
    const until = async (n: number) => {
      for (let t = 0; heard.length < n && t < 100; t++) await new Promise(r => setTimeout(r, 20));
    };
    await until(1);
    assert.deepEqual(heard[0], { deploy: null, build: 'b1' });
    writeFileSync(
      file,
      JSON.stringify({
        phase: 'building',
        commit: 'abc1234',
        subject: 'A change',
        started: Date.now(),
        at: Date.now(),
        step: 'RUN npm ci',
      }),
    );
    await feed.look();
    await until(2);
    assert.equal((heard[1] as DeployNews).deploy?.step, 'RUN npm ci');
    await feed.look(); // nothing changed, so nothing is said
    rmSync(file);
    await feed.look();
    await until(3);
    assert.deepEqual(heard.slice(2), [{ deploy: null, build: 'b1' }]);
    // A new page while the server and this connection carry on.
    build = 'b2';
    await feed.look();
    await until(4);
    assert.deepEqual(heard[3], { deploy: null, build: 'b2' });
    assert.equal(feed.size, 1);
  } finally {
    res.destroy();
    feed.stop();
    http.close();
    http.closeAllConnections();
    rmSync(top, { recursive: true, force: true });
  }
});

test('an override is specific to the waiting build and expires with the banner', async () => {
  const top = mkdtempSync(join(tmpdir(), 'deploy-'));
  const file = join(top, 'deploy.json');
  let now = at;
  const feed = new DeployFeed(
    file,
    () => 'b1',
    () => now,
  );
  const id = `abc1234-${at}`;
  try {
    writeFileSync(file, JSON.stringify(d({ phase: 'waiting', rooms: 2 })));
    await feed.look();
    assert.equal(feed.apply(`abc1234-${at - 1}`), false);
    assert.equal(feed.forceId, undefined);
    assert.equal(feed.apply(id), true);
    assert.equal(feed.forceId, id);
    now += 16 * MIN;
    assert.equal(feed.apply(id), false);
  } finally {
    feed.stop();
    rmSync(top, { recursive: true, force: true });
  }
});

test('only the current deploy can cancel a drain, and abandoned drains expire', () => {
  let now = at;
  const feed = new DeployFeed(
    undefined,
    () => '',
    () => now,
  );
  try {
    assert.equal(feed.draining, false);
    feed.drain('first', false);
    now += MIN;
    feed.drain('second', false);
    feed.drain('first', true);
    now += MIN;
    assert.equal(feed.draining, true);
    now += MIN;
    assert.equal(feed.draining, false);
  } finally {
    feed.stop();
  }
});
