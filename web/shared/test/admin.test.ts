import type { IncomingMessage } from 'node:http';
import { signedInAs, type OpenRoom } from '../server/admin.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { web } from '../server/web.ts';

const ID = '2026-12-05T10-20-30-paintball-0123456789abcdef0123';
async function serve(apply: (id: string) => boolean = () => false, hosts: [string, number][] = []) {
  const room: OpenRoom = { code: 'AB3', game: 'paintball', phase: 'setup', host: 1, spectators: 0, players: [{ id: 1, name: 'Ann', connected: true }, { id: 2, name: 'Bo<b>', connected: true }, { id: 3, name: 'Cy', connected: false }] };
  const http = await web(new URL('file:///nowhere/'), undefined, () => {}, undefined, {
    rooms: () => [room],
    makeHost: (code, id) => { hosts.push([code, id]); const ok = code === room.code && room.players.some(p => p.id === id && p.connected); if (ok) room.host = id; return ok; },
    apply, password: 'hunter2', games: [{ id: 'paintball', name: 'Paintball' }, { id: 'chess-club', name: 'Chess Club' }],
    list: async () => [{ id: ID, game: 'paintball', at: new Date('2026-12-05T10:20:30Z'), bytes: 2048 }],
    read: async id => id === ID ? '{"k":"about"}\n' : null,
    visitor: () => 'someone',
  });
  http.listen(0); await once(http, 'listening');
  const base = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
  const go = (path: string, init: RequestInit = {}) => fetch(base + path, { redirect: 'manual', ...init });
  const signIn = (password: string) => go('/admin/login', { method: 'POST', body: new URLSearchParams({ password }) });
  return { http, go, signIn };
}

test('nothing on the admin page is shown without the password', async () => {
  const { http, go, signIn } = await serve();
  try {
    assert.match(await (await go('/admin')).text(), /type="password"/);
    for (const path of ['/admin/games/paintball', `/admin/journals/${ID}`]) assert.equal((await go(path)).headers.get('location'), '/admin');
    assert.equal((await go('/admin', { headers: { cookie: 'admin=wrong' } })).status, 200);
    const wrong = await signIn('nope');
    assert.equal(wrong.status, 401); assert.equal(wrong.headers.get('set-cookie'), null);
  } finally { http.close(); http.closeAllConnections(); }
});

test('signing in keeps you signed in, and lists and downloads each game\'s matches', async () => {
  const { http, go, signIn } = await serve();
  try {
    const r = await signIn('hunter2'), set = r.headers.get('set-cookie')!;
    assert.equal(r.status, 303);
    assert.match(set, /Max-Age=34560000/); assert.match(set, /HttpOnly/);
    // It goes with the game's connection too, which is how a game knows an admin is playing.
    assert.match(set, /Path=\/;/);
    const cookie = set.split(';')[0], headers = { cookie };
    assert.ok(signedInAs('hunter2', { headers: { cookie } } as IncomingMessage));
    assert.ok(!signedInAs('hunter2', { headers: { cookie: 'admin=wrong' } } as IncomingMessage));
    assert.ok(!signedInAs(undefined, { headers: { cookie } } as IncomingMessage));
    const home = await (await go('/admin', { headers })).text();
    assert.match(home, /Paintball/); assert.match(home, /Chess Club/);
    const list = await (await go('/admin/games/paintball', { headers })).text();
    assert.match(list, new RegExp(`/admin/journals/${ID}`)); assert.match(list, /2 KB/);
    const file = await go(`/admin/journals/${ID}`, { headers });
    assert.equal(await file.text(), '{"k":"about"}\n');
    assert.match(file.headers.get('content-disposition')!, /attachment/);
    assert.equal((await go('/admin/journals/../../etc', { headers })).status, 404);
    assert.match((await go('/admin/logout', { method: 'POST', headers })).headers.get('set-cookie')!, /Max-Age=0/);
  } finally { http.close(); http.closeAllConnections(); }
});

test('wrong passwords can only be tried so often', async () => {
  const { http, signIn } = await serve();
  try {
    for (let i = 0; i < 10; i++) assert.equal((await signIn('nope')).status, 401);
    assert.equal((await signIn('hunter2')).status, 429);
  } finally { http.close(); http.closeAllConnections(); }
});

test('only a signed-in admin can request the waiting deploy', async () => {
  const calls: string[] = [];
  const { http, go, signIn } = await serve(id => { calls.push(id); return id === 'abc1234-123'; });
  try {
    const post = (cookie: string, id: string) => go('/admin/deploy', { method: 'POST', headers: { cookie, 'x-apply-deploy': id } });
    assert.deepEqual(await (await go('/admin/deploy')).json(), { allowed: false });
    assert.equal((await post('', 'abc1234-123')).status, 403);
    assert.deepEqual(calls, []);
    const cookie = (await signIn('hunter2')).headers.get('set-cookie')!.split(';')[0];
    assert.deepEqual(await (await go('/admin/deploy', { headers: { cookie } })).json(), { allowed: true });
    assert.equal((await post(cookie, 'old')).status, 409);
    assert.equal((await post(cookie, 'abc1234-123')).status, 202);
    assert.deepEqual(calls, ['old', 'abc1234-123']);
  } finally { http.close(); http.closeAllConnections(); }
});

test('a signed-in admin sees the open rooms and can make someone in one host', async () => {
  const hosts: [string, number][] = [];
  const { http, go, signIn } = await serve(undefined, hosts);
  try {
    const make = (cookie: string, code: string, id: string) => go(`/admin/rooms/${code}/host`, { method: 'POST', headers: { cookie }, body: new URLSearchParams({ id }) });
    assert.equal((await go('/admin/rooms/AB3')).headers.get('location'), '/admin');
    assert.equal((await make('', 'AB3', '2')).status, 403);
    assert.deepEqual(hosts, []);
    const cookie = (await signIn('hunter2')).headers.get('set-cookie')!.split(';')[0], headers = { cookie };
    assert.match(await (await go('/admin', { headers })).text(), /href="\/admin\/rooms\/AB3"/);
    const page = await (await go('/admin/rooms/AB3', { headers })).text();
    assert.match(page, /Bo&#60;b&#62;/);
    // Only those here, and not the host already, can be made host.
    assert.equal(page.match(/Make host/g)?.length, 1);
    assert.equal((await go('/admin/rooms/ZZZ', { headers })).status, 404);
    const done = await make(cookie, 'AB3', '2');
    assert.equal(done.status, 303); assert.equal(done.headers.get('location'), '/admin/rooms/AB3');
    assert.equal((await make(cookie, 'AB3', '3')).headers.get('location'), '/admin/rooms/AB3?failed');
    assert.equal((await make(cookie, 'AB3', 'x')).headers.get('location'), '/admin/rooms/AB3?failed');
    assert.deepEqual(hosts, [['AB3', 2], ['AB3', 3]]);
  } finally { http.close(); http.closeAllConnections(); }
});
