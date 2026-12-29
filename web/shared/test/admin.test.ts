import type { IncomingMessage } from 'node:http';
import { signedInAs, type Admin, type OpenRoom } from '../server/admin.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { boomParty } from '../../games/boom-party/match.ts';
import { Monitor } from '../server/monitor.ts';
import { Traffic } from '../server/traffic.ts';
import { Room, type Player } from '../server/room.ts';
import type { Update } from '../monitor.ts';
import { Site } from '../server/site.ts';
import { web } from '../server/web.ts';

const ID = '2026-12-05T10-20-30-paintball-0123456789abcdef0123';
async function serve(
  apply: (id: string) => boolean = () => false,
  hosts: [string, number][] = [],
  extras: Partial<Admin> = {},
) {
  const room: OpenRoom = {
    code: 'AB3',
    game: 'paintball',
    phase: 'setup',
    host: 1,
    spectators: 0,
    players: [
      { id: 1, name: 'Ann', connected: true },
      { id: 2, name: 'Bo<b>', connected: true },
      { id: 3, name: 'Cy', connected: false },
    ],
  };
  const http = await web({
    site: new Site(new URL('file:///nowhere/')),
    failed: () => {},
    panel: {
      rooms: () => [room],
      createRoom: () => 'Unavailable',
      releaseRoom: () => false,
      makeHost: (code, id) => {
        hosts.push([code, id]);
        const ok = code === room.code && room.players.some(p => p.id === id && p.connected);
        if (ok) room.host = id;
        return ok;
      },
      setLobbyMessage: () => false,
      help: () => false,
      apply,
      password: 'hunter2',
      games: [
        { id: 'paintball', name: 'Paintball' },
        { id: 'chess-club', name: 'Chess Club' },
      ],
      list: async () => [{ id: ID, game: 'paintball', at: new Date('2026-12-05T10:20:30Z'), bytes: 2048 }],
      read: async id => (id === ID ? '{"k":"about"}\n' : null),
      visitor: () => 'someone',
      ...extras,
    },
  });
  http.listen(0);
  await once(http, 'listening');
  const base = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
  const go = (path: string, init: RequestInit = {}) => fetch(base + path, { redirect: 'manual', ...init });
  const signIn = (password: string) => go('/admin/login', { method: 'POST', body: new URLSearchParams({ password }) });
  return { http, go, signIn };
}

test('nothing on the admin page is shown without the password', async () => {
  const { http, go, signIn } = await serve();
  try {
    assert.match(await (await go('/admin')).text(), /type="password"/);
    for (const path of ['/admin/games/paintball', `/admin/journals/${ID}`])
      assert.equal((await go(path)).headers.get('location'), '/admin');
    assert.equal((await go('/admin', { headers: { cookie: 'admin=wrong' } })).status, 200);
    const wrong = await signIn('nope');
    assert.equal(wrong.status, 401);
    assert.equal(wrong.headers.get('set-cookie'), null);
  } finally {
    http.close();
    http.closeAllConnections();
  }
});

test("signing in keeps you signed in, and lists and downloads each game's matches", async () => {
  const { http, go, signIn } = await serve();
  try {
    const r = await signIn('hunter2');
    const set = r.headers.get('set-cookie')!;
    assert.equal(r.status, 303);
    assert.match(set, /Max-Age=34560000/);
    assert.match(set, /HttpOnly/);
    // It goes with the game's connection too, which is how a game knows an admin is playing.
    assert.match(set, /Path=\/;/);
    const cookie = set.split(';')[0];
    const headers = { cookie };
    assert.ok(signedInAs('hunter2', { headers: { cookie } } as IncomingMessage));
    assert.ok(!signedInAs('hunter2', { headers: { cookie: 'admin=wrong' } } as IncomingMessage));
    assert.ok(!signedInAs(undefined, { headers: { cookie } } as IncomingMessage));
    const home = await (await go('/admin', { headers })).text();
    assert.match(home, /Paintball/);
    assert.match(home, /Chess Club/);
    const list = await (await go('/admin/games/paintball', { headers })).text();
    assert.match(list, new RegExp(`/admin/journals/${ID}`));
    assert.match(list, /2 KB/);
    const file = await go(`/admin/journals/${ID}`, { headers });
    assert.equal(await file.text(), '{"k":"about"}\n');
    assert.match(file.headers.get('content-disposition')!, /attachment/);
    assert.equal((await go('/admin/journals/../../etc', { headers })).status, 404);
    assert.match((await go('/admin/logout', { method: 'POST', headers })).headers.get('set-cookie')!, /Max-Age=0/);
  } finally {
    http.close();
    http.closeAllConnections();
  }
});

test('wrong passwords can only be tried so often', async () => {
  const { http, signIn } = await serve();
  try {
    for (let i = 0; i < 10; i++) assert.equal((await signIn('nope')).status, 401);
    assert.equal((await signIn('hunter2')).status, 429);
  } finally {
    http.close();
    http.closeAllConnections();
  }
});

test('only a signed-in admin can request the waiting deploy', async () => {
  const calls: string[] = [];
  const { http, go, signIn } = await serve(id => {
    calls.push(id);
    return id === 'abc1234-123';
  });
  try {
    const post = (cookie: string, id: string) =>
      go('/admin/deploy', { method: 'POST', headers: { cookie, 'x-apply-deploy': id } });
    assert.deepEqual(await (await go('/admin/deploy')).json(), { allowed: false });
    assert.equal((await post('', 'abc1234-123')).status, 403);
    assert.deepEqual(calls, []);
    const cookie = (await signIn('hunter2')).headers.get('set-cookie')!.split(';')[0];
    assert.deepEqual(await (await go('/admin/deploy', { headers: { cookie } })).json(), { allowed: true });
    assert.equal((await post(cookie, 'old')).status, 409);
    assert.equal((await post(cookie, 'abc1234-123')).status, 202);
    assert.deepEqual(calls, ['old', 'abc1234-123']);
  } finally {
    http.close();
    http.closeAllConnections();
  }
});

test('a signed-in admin sees the open rooms and can make someone in one host', async () => {
  const hosts: [string, number][] = [];
  const { http, go, signIn } = await serve(undefined, hosts);
  try {
    const make = (cookie: string, code: string, id: string) =>
      go(`/admin/rooms/${code}/host`, { method: 'POST', headers: { cookie }, body: new URLSearchParams({ id }) });
    assert.equal((await go('/admin/rooms/AB3')).headers.get('location'), '/admin');
    assert.equal((await make('', 'AB3', '2')).status, 403);
    assert.deepEqual(hosts, []);
    const cookie = (await signIn('hunter2')).headers.get('set-cookie')!.split(';')[0];
    const headers = { cookie };
    assert.match(await (await go('/admin', { headers })).text(), /href="\/admin\/rooms\/AB3"/);
    const page = await (await go('/admin/rooms/AB3', { headers })).text();
    assert.match(page, /Bo&#60;b&#62;/);
    // Only those here, and not the host already, can be made host.
    assert.equal(page.match(/Make host/g)?.length, 1);
    assert.equal((await go('/admin/rooms/ZZZ', { headers })).status, 404);
    const done = await make(cookie, 'AB3', '2');
    assert.equal(done.status, 303);
    assert.equal(done.headers.get('location'), '/admin/rooms/AB3');
    assert.equal((await make(cookie, 'AB3', '3')).headers.get('location'), '/admin/rooms/AB3?failed');
    assert.equal((await make(cookie, 'AB3', 'x')).headers.get('location'), '/admin/rooms/AB3?failed');
    assert.deepEqual(hosts, [
      ['AB3', 2],
      ['AB3', 3],
    ]);
  } finally {
    http.close();
    http.closeAllConnections();
  }
});

test('all monitoring data and posts require authentication, with no cached responses or renewals by late reads', async () => {
  const { http, go, signIn } = await serve();
  try {
    for (const path of [
      '/admin/api/live',
      '/admin/api/snapshot',
      '/admin/api/matches',
      '/admin/api/matches/' + ID,
      '/admin/api/issues/0123456789abcdef',
      '/admin/api/rooms/AB3/log',
      '/admin/api/rooms/AB3/mark',
    ]) {
      const res = await go(path, { method: path.endsWith('/mark') ? 'POST' : 'GET' });
      assert.equal(res.status, 401);
      assert.equal(res.headers.get('cache-control'), 'no-store');
      assert.doesNotMatch(await res.text(), /Bo|Ann|paintball/);
    }
    const login = await go('/admin/rooms/AB3?instance=acf', { headers: { accept: 'text/html' } });
    assert.match(await login.text(), /value="\/admin\/rooms\/AB3\?instance=acf"/);
    assert.equal(login.headers.get('referrer-policy'), 'no-referrer');
    const cookie = (await signIn('hunter2')).headers.get('set-cookie')!.split(';')[0];
    const headers = { cookie };
    const list = await go('/admin/api/matches', { headers });
    assert.equal(list.headers.get('cache-control'), 'no-store');
    assert.equal(list.headers.get('set-cookie'), null);
    assert.deepEqual(await list.json(), [
      { id: ID, game: 'paintball', at: Date.parse('2026-12-05T10:20:30Z'), bytes: 2048 },
    ]);
    for (const path of [
      '/admin/api/live?room=bad',
      '/admin/api/snapshot?room=A&room=AB3',
      '/admin/api/rooms/AB3/log?from=-1',
      '/admin/api/issues/bad',
      '/admin/api/issues/0123456789abcdef?match=bad',
    ]) {
      assert.equal((await go(path, { headers })).status, 400);
    }
    for (const next of [
      'https://elsewhere.test',
      '//elsewhere.test',
      '/admin/..//elsewhere.test',
      '/admin/\\elsewhere.test',
      '/admin/../tv',
    ]) {
      const res = await go('/admin/login', {
        method: 'POST',
        body: new URLSearchParams({ password: 'hunter2', next }),
      });
      assert.equal(res.headers.get('location'), '/admin');
    }
    const next = '/admin/matches/' + ID + '?player=2#line-28';
    const res = await go('/admin/login', { method: 'POST', body: new URLSearchParams({ password: 'hunter2', next }) });
    assert.equal(res.headers.get('location'), next);
    assert.equal((await go('/admin/rooms/ZZZ?instance=0000012345abcdef', { headers })).status, 200);
  } finally {
    http.close();
    http.closeAllConnections();
  }
});

test(
  'the live connection sees new rooms, journal pages, authenticated marks and logout',
  { timeout: 10_000 },
  async () => {
    const rooms = new Map<string, Room>();
    const monitor = new Monitor(rooms, new Traffic(), () => ({ build: 'build' }));
    const { http, go, signIn } = await serve(undefined, [], { monitor, version: () => 3 });
    try {
      const cookie = (await signIn('hunter2')).headers.get('set-cookie')!.split(';')[0];
      const headers = { cookie };
      const res = await go('/admin/api/live?room=AB3', { headers });
      assert.equal(res.status, 200);
      assert.match(res.headers.get('content-type')!, /text\/event-stream/);
      assert.match(res.headers.get('cache-control')!, /no-store/);
      const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = '';
      const read = async (): Promise<Update> => {
        while (!buffer.includes('\n\n')) {
          const part = await reader.read();
          assert.equal(part.done, false);
          buffer += part.value;
        }
        const at = buffer.indexOf('\n\n');
        const data = buffer.slice(0, at);
        buffer = buffer.slice(at + 2);
        assert.match(data, /^data: /);
        return JSON.parse(data.slice(6));
      };
      const first = await read();
      assert.deepEqual(first.rooms, []);
      assert.equal(first.saved, 3);
      assert.ok(first.previous);
      const room = new Room('AB3', [boomParty]);
      rooms.set(room.code, room);
      const p = room.join('Zed', 'unshared', () => {}) as Player;
      room.pick(p, 'boom-party');
      room.start(p);
      const next = await read();
      assert.equal(next.previous, undefined);
      assert.equal(next.rooms[0].players[0].name, 'Zed');
      assert.doesNotMatch(JSON.stringify(next), /unshared/);
      const snapshot = (await (await go('/admin/api/snapshot?room=AB3', { headers })).json()) as Update;
      const { instance, lines } = snapshot.detail!;
      assert.equal(next.detail?.instance, instance);
      assert.ok(lines);
      const path = '/admin/api/rooms/AB3/log?instance=' + instance;
      assert.equal((await go(path + '&match=2', { headers })).status, 404);
      const page = await go(path + '&match=1&from=0', { headers });
      assert.equal(page.status, 200);
      assert.match(await page.text(), /legend/);
      const full = await go(path + '&match=1&snapshot=1', { headers });
      assert.equal(full.status, 200);
      assert.match(full.headers.get('content-type')!, /x-ndjson/);
      const contents = await full.text();
      assert.match(contents, /legend/);
      assert.doesNotMatch(contents, /"k":"stopped"/);
      assert.equal((await go(path + '&match=1&snapshot=1')).status, 401);
      const mark = { instance, match: 1, seconds: 0, line: lines, note: 'Screen froze', player: p.id };
      const send = (data: object, action = 'mark') =>
        go('/admin/api/rooms/AB3/mark', {
          method: 'POST',
          headers: { cookie, 'x-admin-action': action, 'content-type': 'application/json' },
          body: JSON.stringify(data),
        });
      assert.equal((await send(mark, '')).status, 403);
      assert.equal((await send({ ...mark, note: 'x'.repeat(181) })).status, 400);
      assert.equal((await send({ ...mark, player: -1 })).status, 400);
      assert.equal((await send({ ...mark, match: 2 })).status, 409);
      assert.equal((await send(mark)).status, 200);
      assert.equal((await read()).issues?.[0].message, 'Screen froze');
      await go('/admin/logout', { method: 'POST', headers });
      assert.equal((await reader.read()).done, true);
    } finally {
      http.close();
      http.closeAllConnections();
    }
  },
);

test('a slow page completing after sign-out cannot restore the login cookie', async () => {
  let started!: () => void, finish!: () => void;
  const loading = new Promise<void>(resolve => {
    started = resolve;
  });
  const release = new Promise<void>(resolve => {
    finish = resolve;
  });
  const { http, go, signIn } = await serve(undefined, [], {
    list: async () => {
      started();
      await release;
      return [];
    },
  });
  try {
    const cookie = (await signIn('hunter2')).headers.get('set-cookie')!.split(';')[0];
    const headers = { cookie };
    const page = go('/admin/games/paintball', { headers });
    await loading;
    const out = await go('/admin/logout', { method: 'POST', headers });
    assert.match(out.headers.get('set-cookie')!, /Max-Age=0/);
    finish();
    assert.equal((await page).headers.get('set-cookie'), null);
  } finally {
    finish();
    http.close();
    http.closeAllConnections();
  }
});

test('only a signed-in admin can help a player, and only with what is on the list', async () => {
  const asked: unknown[] = [];
  const { http, go, signIn } = await serve(undefined, [], {
    help: (...a) => {
      asked.push(a);
      return a[1] === 2;
    },
  });
  try {
    const instance = '0123456789abcdef';
    const headers = { 'content-type': 'application/json', 'x-admin-action': 'help' };
    const help = async (cookie: string, id: string, help: unknown, more: object = {}) =>
      (
        await go(`/admin/api/rooms/AB3/players/${id}/help`, {
          method: 'POST',
          headers: { ...headers, cookie, ...more },
          body: JSON.stringify({ instance, help }),
        })
      ).status;
    assert.equal(await help('', '2', { do: 'reload' }), 401);
    const cookie = (await signIn('hunter2')).headers.get('set-cookie')!.split(';')[0];
    assert.equal(await help(cookie, '2', { do: 'reload' }, { 'x-admin-action': 'mark' }), 403);
    for (const bad of [
      null,
      { do: 'explode' },
      { do: 'ease' },
      { do: 'rename', name: ' ' },
      { do: 'say', text: '' },
      { do: 'say', text: 'x'.repeat(701) },
    ])
      assert.equal(await help(cookie, '2', bad), 400, JSON.stringify(bad));
    assert.equal(await help(cookie, 'x', { do: 'reload' }), 400);
    assert.deepEqual(asked, []);
    assert.equal(await help(cookie, '2', { do: 'rename', name: '  A name that is far too long ' }), 200);
    assert.deepEqual(asked, [['AB3', 2, instance, { do: 'rename', name: 'A name that is' }]]);
    assert.equal(await help(cookie, '3', { do: 'remove' }), 409);
  } finally {
    http.close();
    http.closeAllConnections();
  }
});

test('changing a lobby message requires an authenticated admin action', async () => {
  const { http, go, signIn } = await serve(undefined, [], {
    setLobbyMessage: (code, instance, text) => code === 'AB3' && instance === '0123456789abcdef' && text === 'Hello',
  });
  try {
    const post = async (cookie: string, action = 'message', instance = '0123456789abcdef') =>
      (
        await go('/admin/api/rooms/AB3/message', {
          method: 'POST',
          headers: { cookie, 'content-type': 'application/json', 'x-admin-action': action },
          body: JSON.stringify({ instance, text: 'Hello' }),
        })
      ).status;
    assert.equal(await post(''), 401);
    const cookie = (await signIn('hunter2')).headers.get('set-cookie')!.split(';')[0];
    assert.equal(await post(cookie, 'help'), 403);
    assert.equal(await post(cookie, 'message', '123456789abcdef0'), 409);
    assert.equal(await post(cookie), 200);
  } finally {
    await http.close();
  }
});

test('creating and releasing rooms require signed-in actions, valid input and the right room instance', async () => {
  const instance = '0123456789abcdef';
  const created: unknown[] = [];
  const { http, go, signIn } = await serve(undefined, [], {
    createRoom: (input, ip) => {
      created.push({ input, ip });
      return input.code === 'ABC' ? { code: input.code, instance } : 'Already taken';
    },
    releaseRoom: (code, key) => code === 'ABC' && key === instance,
  });
  try {
    const post = (cookie: string, action: string, body: object, path = '') =>
      go('/admin/api/rooms' + path, {
        method: 'POST',
        headers: { cookie, 'content-type': 'application/json', 'x-admin-action': action },
        body: JSON.stringify(body),
      });
    const release = '/ABC/release';
    assert.equal((await post('', 'create', {})).status, 401);
    assert.equal((await post('', 'release', { instance }, release)).status, 401);
    const cookie = (await signIn('hunter2')).headers.get('set-cookie')!.split(';')[0];
    assert.equal((await post(cookie, 'message', {})).status, 403);
    for (const body of [{ code: 'abcd' }, { code: '??!' }, { text: 'a'.repeat(241) }, { hours: -1 }, { hours: true }])
      assert.equal((await post(cookie, 'create', body)).status, 400);
    assert.deepEqual(created, []);
    const response = await post(cookie, 'create', { code: 'abc', text: 'Hey' });
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), { code: 'ABC', instance });
    assert.deepEqual(created, [{ input: { code: 'ABC', text: 'Hey', hours: 2 }, ip: 'someone' }]);
    assert.equal((await post(cookie, 'create', { code: 'XYZ' })).status, 409);
    assert.equal((await post(cookie, 'create', { instance }, release)).status, 403);
    assert.equal((await post(cookie, 'release', {}, release)).status, 400);
    assert.equal((await post(cookie, 'release', { instance: '0000000000000000' }, release)).status, 409);
    assert.equal((await post(cookie, 'release', { instance }, release)).status, 200);
  } finally {
    http.close();
    http.closeAllConnections();
  }
});
