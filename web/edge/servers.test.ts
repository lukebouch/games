// The real game server with the Worker and the coordinator in front of it, both in this process. local.test.ts has them
// as Cloudflare runs them.
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import WebSocket from 'ws';
import { PROTOCOL } from '../shared/protocol.ts';
import { Coordinator } from '../shared/server/coordinator.ts';
import { quiet } from '../shared/server/log.ts';
import { RoomManager } from '../shared/server/rooms.ts';
import { fake } from '../shared/test/rooms.ts';
import { namespace } from './storage.ts';
import worker from './worker.ts';

const ended: (() => unknown)[] = [];
after(async () => {
  for (const end of ended.reverse()) await end();
});
async function until(is: () => unknown) {
  for (const end = Date.now() + 15_000; !(await is());) {
    if (Date.now() > end) throw new Error('it never happened: ' + is);
    await new Promise(r => setTimeout(r, 10));
  }
}
const portOf = (s: Server) => (s.address() as AddressInfo).port;

/** The coordinator, as a server reaches it. `how` can take it away, or keep what it answers from getting back. */
async function cloudflare() {
  const COORDINATOR = namespace();
  const env = {
    ...{ ASSETS: { fetch: async () => new Response() }, ORIGIN: 'http://127.0.0.1:9', EDGE_SECRET: 'edge' },
    ...{ COORDINATOR, COORDINATOR_KEY: 'key' },
  };
  const how: { away?: boolean; lose?: RegExp; asked: string[] } = { asked: [] };
  const http = createServer(async (req, res) => {
    const body = Buffer.concat(await req.toArray());
    how.asked.push(req.url!);
    if (how.away) return void res.writeHead(404).end('Not found');
    const headers = req.headers as Record<string, string>;
    const server = JSON.parse(String(body)).server;
    const request = new Request('http://edge' + req.url, { method: 'POST', headers, body });
    const answer = await worker.fetch(request, { ...env, SERVER_ID: server });
    const said = Buffer.from(await answer.arrayBuffer());
    if (how.lose?.test(req.url!)) return void res.destroy();
    res.writeHead(answer.status).end(said);
  }).listen(0, '127.0.0.1');
  await once(http, 'listening');
  ended.push(() => http.close());
  return {
    ...{ how, url: `http://127.0.0.1:${portOf(http)}/coordinator` },
    route: async (code = '') =>
      (await COORDINATOR.getByName('global').fetch('https://x/route?code=' + code)).json() as Promise<{
        server: string;
        epoch: number;
      } | null>,
    /** How many codes a server has. */
    codes: async (id = 'main') => {
      const { servers } = await (await COORDINATOR.getByName('global').fetch('https://x/status')).json();
      return servers.find((s: { id: string }) => s.id === id)?.codes;
    },
  };
}

/** What a server keeps, without the rest of it. */
async function rooms(url: string, id: string, draining = () => false) {
  const now = () => ({ draining: draining(), load: { rooms: 0, capacity: 200, players: 0 } });
  const coordinator = new Coordinator({ url, key: 'key', id, log: quiet, now });
  const options = { playable: () => [fake('one', [1, 8])], log: quiet, keep: () => 'journal' };
  const manager = new RoomManager({ ...options, draining, directory: coordinator });
  ended.push(() => coordinator.stop([]));
  await coordinator.start();
  return { manager, coordinator };
}
const outcome = (r: { created: boolean } | string) => (typeof r === 'string' ? r : r.created);

describe('codes across servers', { concurrency: true }, () => {
  test('many who start the same room at once end up in one, and it is on one server', async () => {
    const c = await cloudflare();
    const [a, b] = [await rooms(c.url, 'a'), await rooms(c.url, 'b')];
    const ask = (of: typeof a, i: number) => of.manager.joinOrCreate('ABC', `ip${i}`);
    const all = await Promise.all([0, 1, 2, 3, 4, 5].map(i => ask(i % 2 ? b : a, i)));
    const [on, off] = a.manager.get('ABC') ? [a, b] : [b, a];
    const which = on === a ? 0 : 1;
    assert.deepEqual(all.filter((_, i) => i % 2 === which).map(outcome), [true, false, false]);
    for (const r of all.filter((_, i) => i % 2 !== which)) assert.match(String(r), /already in use/);
    assert.equal(off.manager.size, 0);
    assert.match(String(await off.manager.createForAdmin({ code: 'ABC', text: '', hours: 0 }, 'ip')), /already in use/);
    // Closed on the one, it can be used on the other.
    on.manager.crash(on.manager.get('ABC')!, 'closed');
    await until(async () => outcome(await off.manager.joinOrCreate('ABC', 'ip')) === true);
  });

  test('an admin’s room is ready before anyone else gets into it', async () => {
    const c = await cloudflare();
    const { manager } = await rooms(c.url, 'main');
    let seen = '';
    manager.wait('ABC', r => (seen = r.lobbyMessage));
    const made = manager.createForAdmin({ code: 'ABC', text: 'At seven', hours: 'manual' }, 'admin');
    const joined = manager.joinOrCreate('ABC', 'ip');
    assert.match(String(manager.createForAdmin({ code: 'ABC', text: 'Mine', hours: 0 }, 'admin')), /already in use/);
    const room = await made;
    if (typeof room === 'string') assert.fail(room);
    assert.deepEqual([seen, room.lobbyMessage, room.keepOpenUntil], ['At seven', 'At seven', 'manual']);
    assert.deepEqual(await joined, { room, created: false });
    assert.equal(await c.codes(), 1);
    manager.release(room);
    await until(async () => (await c.codes()) === 0);
  });

  test('random codes are drawn again when they are taken', async t => {
    const c = await cloudflare();
    const [a, b] = [await rooms(c.url, 'a'), await rooms(c.url, 'b')];
    const drawn = ['AAA', 'AAA', 'BBB'];
    for (const m of [a.manager, b.manager]) t.mock.method(m as any, 'newCode', () => drawn.shift());
    await a.manager.joinOrCreate('', 'ip');
    await b.manager.joinOrCreate('', 'ip');
    assert.deepEqual([!!a.manager.get('AAA'), !!b.manager.get('BBB')], [true, true]);
  });

  test('whoever left, or came as a drain began, leaves no room and no code behind', async () => {
    const c = await cloudflare();
    let draining = false;
    const { manager } = await rooms(c.url, 'main', () => draining);
    let here = true;
    const left = manager.joinOrCreate('ABC', 'ip', false, () => here);
    // Someone right behind them gets the room instead.
    const next = manager.joinOrCreate('ABC', 'other');
    here = false;
    assert.equal(outcome(await left), 'You left.');
    assert.equal(outcome(await next), true);
    const late = manager.joinOrCreate('XYZ', 'ip');
    draining = true;
    assert.match(String(await late), /paused for an update/);
    assert.equal(manager.size, 1);
    await until(async () => (await c.codes()) === 1);
  });

  test('rooms being claimed count towards the limits', async () => {
    const c = await cloudflare();
    const { manager } = await rooms(c.url, 'main');
    const all = await Promise.all(Array.from({ length: 30 }, () => manager.joinOrCreate('', 'ip')));
    assert.ok(all.some(r => /too many open rooms/.test(String(r))));
    assert.equal(all.filter(r => typeof r !== 'string').length, manager.size);
  });

  test('without an answer it opens rooms by itself, and tells of them later', async () => {
    const c = await cloudflare();
    const { manager, coordinator } = await rooms(c.url, 'main');
    c.how.away = true;
    assert.equal(outcome(await manager.joinOrCreate('ABC', 'ip')), true);
    assert.equal(coordinator.state, 'away');
    const { length } = c.how.asked;
    assert.equal(outcome(await manager.joinOrCreate('XYZ', 'ip')), true);
    assert.equal(c.how.asked.length, length, 'it doesn’t keep people waiting for it again');
    c.how.away = false;
    await (coordinator as any).report();
    assert.deepEqual([coordinator.state, await c.codes()], ['up', 2]);
    // It was given the code, but never heard.
    c.how.lose = /claim/;
    assert.equal(outcome(await manager.joinOrCreate('LST', 'ip')), true);
    c.how.lose = undefined;
    manager.crash(manager.get('LST')!, 'closed');
    await (coordinator as any).report();
    assert.equal(await c.codes(), 2);
  });

  test('a run that a newer one has replaced opens nothing, and takes no connection meant for that', async () => {
    const c = await cloudflare();
    const old = await rooms(c.url, 'main');
    await old.manager.joinOrCreate('OLD', 'ip');
    await new Promise(r => setTimeout(r, 5));
    const next = await rooms(c.url, 'main');
    await next.manager.joinOrCreate('ABC', 'ip');
    assert.match(String(await old.manager.joinOrCreate('XYZ', 'ip')), /being replaced/);
    assert.equal(old.coordinator.state, 'replaced');
    old.manager.crash(old.manager.get('OLD')!, 'closed');
    assert.deepEqual([await c.route('ABC'), await c.codes()], [{ server: 'main', epoch: 2 }, 1]);
    const refuses = (of: typeof old, server?: string, epoch = '', secret = 'edge') =>
      of.coordinator.refuses(
        { headers: { 'x-bonus-room-edge': secret, 'x-bonus-room-server': server, 'x-bonus-room-epoch': epoch } },
        { EDGE_SECRET: 'edge' },
      );
    assert.deepEqual([refuses(old, 'main', '2'), refuses(next, 'main', '2'), refuses(next, 'main', '1')], [true, false, false]); // prettier-ignore
    assert.deepEqual([refuses(next, 'other', '1'), refuses(next), refuses(next, 'other', '1', 'guess')], [true, false, false]); // prettier-ignore
  });
});

test('people play through a restart, and a code is free once its room is gone', { timeout: 40_000 }, async () => {
  const c = await cloudflare();
  const logs = mkdtempSync(join(tmpdir(), 'servers-'));
  ended.push(() => rmSync(logs, { recursive: true, force: true }));
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const port = portOf(probe);
  probe.close();
  await once(probe, 'close');
  const serve = async () => {
    const env = { ...process.env, PORT: String(port), LOG_DIR: logs, ADMIN_PASSWORD: '', EDGE_SECRET: 'edge' };
    const coordinated = { COORDINATOR_URL: c.url, COORDINATOR_KEY: 'key', SERVER_ID: 'main' };
    const main = new URL('../shared/server/main.ts', import.meta.url).pathname;
    const child: ChildProcess = spawn(process.execPath, [main], { env: { ...env, ...coordinated }, stdio: 'ignore' });
    ended.push(() => child.kill('SIGKILL'));
    await until(async () => (await status())?.coordinator === 'up');
    return child;
  };
  const status = () =>
    fetch(`http://127.0.0.1:${port}/status`).then(
      r => r.json() as Promise<{ coordinator: string; rooms: number }>,
      () => null,
    );
  const enter = async (message: object, headers = {}) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?room=ABC`, { headers });
    const said: any[] = [];
    ws.on('message', d => said.push(JSON.parse(String(d))));
    const closed = new Promise<number>(done => ws.on('close', done));
    await once(ws, 'open');
    ws.send(JSON.stringify({ protocol: PROTOCOL, ...message }));
    await until(() => said.length);
    return { ws, said, closed, heard: (t: string) => said.some(m => m.t === t) };
  };
  const joining = { t: 'join', name: 'Ann', code: 'ABC', token: '' };

  const first = await serve();
  // Waiting before there is a room.
  const watcher = await enter({ t: 'watch', code: 'ABC' });
  assert.equal(watcher.said[0].t, 'waiting');
  const [ann, bob] = await Promise.all([enter(joining), enter({ ...joining, name: 'Bob' })]);
  assert.deepEqual([ann, bob].map(p => p.said[0].created).sort(), [false, true]);
  await until(() => watcher.heard('watching'));
  const { epoch } = (await c.route('ABC'))!;
  first.kill('SIGTERM');
  assert.equal(await ann.closed, 1012);
  await once(first, 'exit');
  assert.deepEqual([await c.route('ABC'), await c.codes()], [null, 1], 'kept for the next run');

  const second = await serve();
  assert.deepEqual(await c.route('ABC'), { server: 'main', epoch: epoch + 1 });
  const { id, token } = ann.said[0];
  const back = await enter({ ...joining, token, back: true });
  assert.deepEqual([back.said[0].t, back.said[0].id, back.said[0].created], ['joined', id, false]);
  const meant = (to: object) => ({ 'x-bonus-room-edge': 'edge', 'x-bonus-room-server': 'main', ...to });
  await assert.rejects(enter(joining, meant({ 'x-bonus-room-server': 'other' })), /400/);
  await assert.rejects(enter(joining, meant({ 'x-bonus-room-epoch': String(epoch + 2) })), /400/);
  // Killed, it can't say goodbye and keeps no rooms, so the next run frees its codes.
  second.kill('SIGKILL');
  await once(second, 'exit');
  assert.equal(await c.codes(), 1);
  await serve();
  assert.equal(await c.codes(), 0);
  assert.equal((await enter({ ...joining, token, back: true })).said[0].text, 'That room has closed.');
  assert.equal((await enter(joining)).said[0].created, true, 'and can be used again');
});
