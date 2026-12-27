import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { Site } from '../server/site.ts';
import { web } from '../server/web.ts';

/** Where nothing was built. */
const nothing = new Site(new URL('file:///nowhere/at/all/'));

/** fetch() would tidy the path first. */
const get = (port: number, path: string, headers: Record<string, string> = {}, method = 'GET') =>
  new Promise<{ code: number; headers: IncomingHttpHeaders; body: Buffer }>((done, no) => {
    const r = request({ port, path, headers, method }, res => {
      const all: Buffer[] = [];
      res
        .on('data', d => all.push(d))
        .on('end', () => done({ code: res.statusCode!, headers: res.headers, body: Buffer.concat(all) }));
    });
    r.on('error', no).end();
  });

test('serves what was built and nothing else', async () => {
  const top = mkdtempSync(join(tmpdir(), 'web-'));
  const dist = join(top, 'dist');
  const page = '<p>page</p>';
  const js = 'let x = 1;';
  mkdirSync(join(dist, 'assets'), { recursive: true });
  for (const [f, s] of [
    ['index.html', page],
    ['privacy.html', '<p>privacy</p>'],
    ['steam-deck.sh', 'echo hi'],
    ['assets/a-1B_2.js', js],
    ['assets/a-1B_2.js.gz', gzipSync(js)],
    ['assets/.env', 'secret'],
    ['.env', 'secret'],
    ['notes.txt', 'secret'],
    ['../secret.js', 'secret'],
  ] as const)
    writeFileSync(join(dist, f), s);
  const http = await web({ site: new Site(pathToFileURL(dist + '/')) });
  http.listen(0);
  await once(http, 'listening');
  const { port } = http.address() as AddressInfo;
  try {
    for (const path of ['/', '/?watch', '/?a=../x', '/tv', '/tv?x']) {
      const r = await get(port, path);
      assert.deepEqual([r.code, r.headers['cache-control'], String(r.body)], [200, 'no-cache', page]);
      assert.match(r.headers['content-type']!, /^text\/html/);
    }
    const plain = await get(port, '/assets/a-1B_2.js');
    const small = await get(port, '/assets/a-1B_2.js', { 'accept-encoding': 'gzip, deflate, br' });
    for (const r of [plain, small]) {
      assert.deepEqual([r.code, r.headers['cache-control']], [200, 'public, max-age=31536000, immutable']);
      assert.match(r.headers['content-type']!, /javascript/);
      assert.match(r.headers.vary!, /accept-encoding/i);
    }
    assert.equal(String(plain.body), js);
    assert.equal(small.headers['content-encoding'], 'gzip');
    assert.equal(String(gunzipSync(small.body)), js);
    assert.equal((await get(port, '/', {}, 'HEAD')).code, 200);
    const privacy = await get(port, '/privacy');
    assert.deepEqual(
      [privacy.code, privacy.headers['cache-control'], String(privacy.body)],
      [200, 'no-cache', '<p>privacy</p>'],
    );
    assert.match(privacy.headers['content-type']!, /^text\/html/);
    const deck = await get(port, '/steam-deck.sh');
    assert.deepEqual([deck.code, deck.headers['cache-control'], String(deck.body)], [200, 'no-cache', 'echo hi']);
    const slash = await get(port, '/tv/');
    assert.deepEqual([slash.code, slash.headers.location], [302, '/tv']);
    for (const path of [
      '/assets/b.js',
      '/assets',
      '/assets/',
      '/assets/.env',
      '/.env',
      '/%2eenv',
      '/notes.txt',
      '/../secret.js',
      '/assets/../../secret.js',
      '/assets/%2e%2e/%2e%2e/secret.js',
      '/assets/..%2f..%2fsecret.js',
      '/assets/..\\..\\secret.js',
      '//etc/passwd',
      '/%00',
      '/%',
      '/assets/a-1B_2.js%00',
      '/index.html/',
    ]) {
      const r = await get(port, path);
      assert.ok(r.code >= 400 && r.code < 500, `${path} ${r.code}`);
      assert.ok(!/immutable/.test(r.headers['cache-control'] ?? '') && !/secret/.test(String(r.body)), path);
    }
    const gone = await get(port, '/assets/b.js');
    assert.deepEqual([gone.code, gone.headers['cache-control']], [404, 'no-store']); // or an old page's miss would outlive the next version
    assert.equal((await get(port, '/', {}, 'POST')).code, 404);
    // Fastify turns these away before any handler, and would repeat the path back.
    for (const path of ['/%', '/%zz<b>', '/assets/%E0%A4%A', '/assets/%c0%ae.js', '/%?x=1', '/' + '%'.repeat(300)]) {
      for (const method of ['GET', 'HEAD', 'POST']) {
        const r = await get(port, path, {}, method);
        assert.deepEqual(
          [r.code, r.headers['cache-control'], r.headers['content-type'], String(r.body)],
          [404, 'no-store', 'text/plain; charset=utf-8', method === 'HEAD' ? '' : 'Not found'],
          `${method} ${path}`,
        );
      }
    }
  } finally {
    http.close();
    http.closeAllConnections();
    rmSync(top, { recursive: true });
  }
});

test('says so when nothing was built', async () => {
  const http = await web({ site: nothing });
  http.listen(0);
  await once(http, 'listening');
  try {
    const r = await get((http.address() as AddressInfo).port, '/');
    assert.deepEqual([r.code, String(r.body)], [500, 'Run npm run build first']);
  } finally {
    http.close();
    http.closeAllConnections();
  }
});

test('a match journal downloads as a file, and nothing else does', async () => {
  const http = await web({
    site: nothing,
    journal: async id => (id === 'here' ? '{"k":"match"}\n' : null),
  });
  http.listen(0);
  await once(http, 'listening');
  try {
    const port = (http.address() as AddressInfo).port;
    const r = await get(port, '/journals/here.jsonl');
    assert.deepEqual(
      [r.code, r.headers['content-disposition'], r.headers['cache-control'], String(r.body)],
      [200, 'attachment; filename="here.jsonl"', 'no-store', '{"k":"match"}\n'],
    );
    assert.equal((await get(port, '/journals/gone')).code, 404);
  } finally {
    http.close();
    http.closeAllConnections();
  }
});

test('tells the deploy, and only someone inside, how many are playing', async () => {
  const none = await web({ site: nothing });
  const some = await web({ site: nothing, status: () => ({ rooms: 2, players: 5 }) });
  for (const h of [none, some]) {
    h.listen(0, '127.0.0.1');
    await once(h, 'listening');
  }
  try {
    const port = (h: typeof none) => (h.address() as AddressInfo).port;
    assert.equal((await get(port(none), '/status')).code, 404);
    const r = await get(port(some), '/status');
    assert.deepEqual(
      [r.code, r.headers['cache-control'], JSON.parse(String(r.body))],
      [200, 'no-store', { rooms: 2, players: 5 }],
    );
  } finally {
    for (const h of [none, some]) {
      h.close();
      h.closeAllConnections();
    }
  }
});
