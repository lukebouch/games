// The Worker as Cloudflare would run it, in front of the real server, with the real page. Needs `npm run build` in web/
// and `npm ci` here. It is no part of web's own `npm test`, which has no Wrangler.
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import { PROTOCOL } from '../shared/protocol.ts';
import { LIMITS } from '../shared/server/limits.ts';
import { prepare } from './publish.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const dist = join(here, '../dist');
const { build, server } = JSON.parse(readFileSync(join(dist, 'release.json'), 'utf8'));
const top = mkdtempSync(join(tmpdir(), 'edge-local-'));
const running: ChildProcess[] = [];
let edge = '';
let node = '';
let serve: () => ChildProcess;
let child: ChildProcess;
/** What the coordinator says of the server. */
const coordinator = async () =>
  (
    await fetch(`${edge}/coordinator/status`, {
      method: 'POST',
      headers: { authorization: 'Bearer key' },
      body: '{"server":"main"}',
    })
  )
    .json()
    .then((s: any) => s.servers[0]);
const registered = async () => (await coordinator())?.state === 'live';

async function freePort() {
  const s = createServer().listen(0, '127.0.0.1');
  await once(s, 'listening');
  const { port } = s.address() as AddressInfo;
  s.close();
  await once(s, 'close');
  return port;
}
async function until(is: () => unknown) {
  for (const end = Date.now() + 40_000; !(await is());) {
    if (Date.now() > end) throw new Error('it never happened: ' + is);
    await new Promise(r => setTimeout(r, 50));
  }
}
const up = (url: string) =>
  until(() =>
    fetch(url).then(
      r => r.ok,
      () => false,
    ),
  );

before(async () => {
  prepare(dist, join(here, 'public'));
  // The files of a page from before, which only the game server still has.
  mkdirSync(join(top, `${'b'.repeat(12)}-${server}/assets`), { recursive: true });
  writeFileSync(join(top, `${'b'.repeat(12)}-${server}/assets/before-1.js`), 'before');
  const [a, b] = [await freePort(), await freePort()];
  node = `http://127.0.0.1:${a}`;
  edge = `http://127.0.0.1:${b}`;
  const env = { ...process.env, PORT: String(a), EDGE_SECRET: 'test', ADMIN_PASSWORD: 'test', RELEASES_DIR: top };
  const coordinated = { COORDINATOR_URL: `${edge}/coordinator`, COORDINATOR_KEY: 'key', SERVER_ID: 'main' };
  // No proxy is trusted, so that whoever the visitor is can only have come from the Worker.
  serve = () => {
    const child = spawn(process.execPath, [join(here, '../shared/server/main.ts')], {
      env: { ...env, ...coordinated, TRUST_PROXY: '0', ORIGIN_HOST: 'localhost', LOG_DIR: join(top, 'logs') },
      stdio: 'ignore',
    });
    running.push(child);
    return child;
  };
  const vars = ['--var', `ORIGIN:http://localhost:${a}`, '--var', 'EDGE_SECRET:test', '--var', 'COORDINATOR_KEY:key'];
  running.push(
    spawn(
      process.execPath,
      [
        'node_modules/wrangler/bin/wrangler.js',
        'dev',
        '--env=',
        '--ip',
        '127.0.0.1',
        '--port',
        String(b),
        '--persist-to',
        join(top, 'state'),
        ...vars,
      ],
      { cwd: here, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }, stdio: 'ignore' },
    ),
  );
  // The Worker first, so that the server finds the coordinator as it starts.
  await up(edge);
  child = serve();
  await up(node);
  await until(registered);
});
after(async () => {
  for (const p of running) {
    p.kill('SIGTERM');
    if (p.exitCode === null && p.signalCode === null) await once(p, 'exit');
  }
  rmSync(top, { recursive: true, force: true });
});

const get = async (path: string, init: RequestInit = {}) => {
  const r = await fetch(edge + path, { redirect: 'manual', ...init });
  return { code: r.status, headers: r.headers, body: await r.text() };
};

/** Someone who connects, and what they hear. */
async function connect(path: string, headers: Record<string, string> = {}) {
  const ws = new WebSocket(edge.replace('http', 'ws') + path, { headers });
  const p = { ws, said: [] as any[], views: 0, closed: 0 };
  ws.on('message', d => {
    const m = JSON.parse(String(d));
    if (m.t === 'view' || m.t === 'v') p.views++;
    else p.said.push(m);
  });
  ws.on('close', c => {
    p.closed = c;
  });
  await once(ws, 'open');
  return p;
}

test('pages and their files come from the edge', async () => {
  for (const path of ['/', '/tv', '/index.html']) {
    const r = await get(path);
    assert.deepEqual(
      [r.code, r.headers.get('cache-control'), r.headers.get('x-bonus-room-served')],
      [200, 'no-cache', 'edge'],
    );
    assert.match(r.headers.get('content-type')!, /^text\/html/);
    assert.ok(r.body.includes(`content="${build}"`), path);
  }
  assert.equal((await get('/', { method: 'HEAD' })).code, 200);
  const etag = (await get('/')).headers.get('etag')!;
  assert.equal((await get('/', { headers: { 'if-none-match': etag } })).code, 304);
  assert.match((await get('/privacy')).body, /<title>.*[Pp]rivacy/);
  assert.match((await get('/steam-deck.sh')).body, /^#!/);
  const js = readdirSync(join(dist, 'assets')).find(f => f.endsWith('.js'))!;
  const asset = await get('/assets/' + js);
  assert.deepEqual([asset.code, asset.headers.get('cache-control')], [200, 'public, max-age=31536000, immutable']);
  assert.match(asset.headers.get('content-type')!, /javascript/);
});

test('files of older pages come from the game server, and a miss is not remembered', async () => {
  const old = await get('/assets/before-1.js');
  assert.deepEqual(
    [old.code, old.body, old.headers.get('cache-control')],
    [200, 'before', 'public, max-age=31536000, immutable'],
  );
  const gone = await get('/assets/gone-1.js');
  assert.deepEqual([gone.code, gone.headers.get('cache-control')], [404, 'no-store']);
});

test('private paths stay private, and the origin turns away everyone but the Worker', async () => {
  for (const path of ['/status', '/admin.html', '/release.json', '/_headers', '/wrangler.jsonc'])
    assert.equal((await get(path)).code, 404, path);
  assert.equal((await get('/drain', { method: 'POST', body: 'renew aaaaaaa-1111111111111' })).code, 404);
  const origin = node.replace('127.0.0.1', 'localhost');
  for (const path of ['/', '/quick', '/deploy', '/admin']) assert.equal((await fetch(origin + path)).status, 404, path);
  const ws = new WebSocket(origin.replace('http', 'ws') + '/ws');
  const [e] = await once(ws, 'error');
  assert.match(e.message, /400/);
  // The server by itself still serves everything.
  assert.ok((await (await fetch(node)).text()).includes(`content="${build}"`));
});

test('a match is played through it', async () => {
  const ann = await connect('/ws');
  ann.ws.send(JSON.stringify({ t: 'join', protocol: PROTOCOL, name: 'Ann', code: 'EDG', token: '' }));
  const room = () => ann.said.findLast(m => m.t === 'room')?.room;
  await until(room);
  assert.equal((await get('/quick')).body, '{"players":0}');
  ann.ws.send(JSON.stringify({ t: 'pick', game: 'boom-party' }));
  await until(() => room().phase === 'setup');
  ann.ws.send(JSON.stringify({ t: 'start' }));
  await until(() => ann.views > 60);
  ann.ws.close();
  await until(() => ann.closed);
});

test('pages from before reconnect at /, and a wrong protocol is still refused', async () => {
  const old = await connect('/');
  old.ws.send(JSON.stringify({ t: 'join', protocol: PROTOCOL + 1, name: 'Old', code: 'OLD', token: '' }));
  await until(() => old.said.length);
  assert.ok(!old.said.some(m => m.t === 'room'), JSON.stringify(old.said));
  old.ws.close();
});

test('signing in to the admin page works, with its cookie and its live readings', async () => {
  const form = (password: string) => ({ method: 'POST', body: new URLSearchParams({ password }) });
  assert.notEqual((await get('/admin/login', form('wrong'))).code, 303);
  const r = await get('/admin/login', form('test'));
  assert.deepEqual([r.code, r.headers.get('location')], [303, '/admin']);
  assert.match(r.headers.get('set-cookie')!, /^admin=[^;]+; Path=\/; Max-Age=\d+; HttpOnly; SameSite=Lax$/);
  const cookie = r.headers.get('set-cookie')!.split(';')[0];
  assert.equal((await get('/admin/deploy', { headers: { cookie } })).body, '{"allowed":true}');
  assert.equal((await get('/admin/deploy')).body, '{"allowed":false}');
  const page = await get('/admin', { headers: { cookie, accept: 'text/html' } });
  assert.match(page.body, /id="games"/);
  assert.equal((await get('/journals/nothing.jsonl')).code, 404);
});

test('the deploy feed streams at once, and lets go of those who leave', async () => {
  // As many as one visitor may hold open at a time.
  for (let i = 0; i < LIMITS.perIp; i++) {
    const stop = new AbortController();
    const r = await fetch(edge + '/deploy', { signal: stop.signal });
    assert.equal(r.status, 200, `the ${i}th`);
    const { value } = await r.body!.getReader().read();
    assert.ok(new TextDecoder().decode(value).includes(`"build":"${build}"`));
    stop.abort();
  }
  // Noticed at the next beat or the one after.
  const stop = new AbortController();
  const left = Date.now();
  await until(async () => (await fetch(edge + '/deploy', { signal: stop.signal })).ok);
  stop.abort();
  assert.ok(Date.now() - left < 12_000);
});

test('limits count each visitor, whatever they claim', async () => {
  const all: WebSocket[] = [];
  let refused = '';
  for (let i = 0; i < 26 && !refused; i++) {
    const p = await connect('/ws', { 'x-bonus-room-visitor': `10.0.0.${i}`, 'x-bonus-room-edge': 'guess' });
    all.push(p.ws);
    await new Promise(done => setTimeout(done, 20));
    refused = p.said.find(m => m.t === 'error')?.text ?? '';
  }
  assert.match(refused, /Too many connections/);
  // Someone else at the same origin is counted apart.
  const other = new WebSocket(node.replace('http', 'ws') + '/ws', {
    headers: { 'x-bonus-room-edge': 'test', 'x-bonus-room-visitor': '203.0.113.7' },
  });
  await once(other, 'open');
  const first = await Promise.race([once(other, 'message'), new Promise(done => setTimeout(done, 300))]);
  assert.ok(!String(first).includes('Too many'));
  // Gone without a word, as when a phone loses its connection, their places are free again.
  for (const ws of [...all, other]) ws.terminate();
  await new Promise(done => setTimeout(done, 1000));
  const again = await connect('/ws');
  again.ws.send(JSON.stringify({ t: 'join', protocol: PROTOCOL, name: 'Again', code: 'AGN', token: '' }));
  await until(() => again.said.length);
  assert.ok(!again.said.some(m => m.t === 'error'), JSON.stringify(again.said));
  again.ws.terminate();
});

test('the coordinator knows each room, through a restart that people wait out', async () => {
  const { epoch, codes } = await coordinator();
  assert.equal((await get('/coordinator/status', { method: 'POST', body: '{"server":"main"}' })).code, 404);
  assert.equal((await get('/coordinator/status')).code, 404);
  const watcher = await connect('/ws?room=DUR');
  watcher.ws.send(JSON.stringify({ t: 'watch', protocol: PROTOCOL, code: 'DUR' }));
  await until(() => watcher.said.some(m => m.t === 'waiting'));
  const join = { t: 'join', protocol: PROTOCOL, name: 'Ann', code: 'DUR', token: '' };
  const ann = await connect('/ws?room=DUR');
  ann.ws.send(JSON.stringify(join));
  await until(() => watcher.said.some(m => m.t === 'watching'));
  const { id, token, created } = ann.said.find(m => m.t === 'joined');
  assert.ok(created);
  assert.equal((await coordinator()).codes, codes + 1);

  child.kill('SIGTERM');
  await until(() => ann.closed);
  assert.equal(ann.closed, 1012, 'told that it restarts, through the Worker too');
  await until(async () => (await coordinator()).state === 'stopping');
  child = serve();
  await up(node);
  await until(registered);
  const now = await coordinator();
  assert.equal(now.epoch, epoch + 1);
  const back = await connect('/ws?room=DUR');
  back.ws.send(JSON.stringify({ ...join, token, back: true }));
  await until(() => back.said.some(m => m.t === 'joined'));
  assert.equal(back.said.find(m => m.t === 'joined').id, id);
  back.ws.terminate();
});
