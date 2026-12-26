import { PROTOCOL } from '../protocol.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer, type AddressInfo } from 'node:net';
import WebSocket from 'ws';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as path } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Diagnostics, MatchSummary, Update } from '../monitor.ts';
import { DIST } from '../server/web.ts';
import { releaseOf } from '../server/site.ts';
import { Views } from '../client/views.ts';

/** The real server, with rooms that can be made to break: BAD on every tick, BYE when someone leaves. */
async function serve(logs = mkdtempSync(path(tmpdir(), 'logs-')), password = '') {
  const s = createServer().listen(0, '127.0.0.1');
  await once(s, 'listening');
  const { port } = s.address() as AddressInfo;
  s.close();
  await once(s, 'close');
  const room = new URL('../server/room.ts', import.meta.url).href;
  const rig = `import { Room } from ${JSON.stringify(room)};
    for (const [on, code] of [['tick', 'BAD'], ['leave', 'BYE']]) {
      const real = Room.prototype[on];
      Room.prototype[on] = function (...a) { if (this.code === code) throw new Error('rigged'); return real.apply(this, a); };
    }`;
  const child = spawn(
    process.execPath,
    [
      '--import',
      'data:text/javascript,' + encodeURIComponent(rig),
      new URL('../server/main.ts', import.meta.url).pathname,
    ],
    {
      env: { ...process.env, PORT: String(port), LOG_DIR: logs, ADMIN_PASSWORD: password },
      stdio: ['ignore', 'pipe', 'ignore'],
    },
  );
  await Promise.race([
    once(child.stdout!, 'data'),
    once(child, 'exit').then(() => {
      throw new Error('server did not start');
    }),
  ]);
  child.stdout!.resume();
  /** Everything it has written down so far. */
  const logged = () =>
    readdirSync(logs)
      .filter(f => f.endsWith('.jsonl'))
      .flatMap(f => readFileSync(path(logs, f), 'utf8').trimEnd().split('\n'))
      .map(l => JSON.parse(l));
  return { child, port, logged, logs };
}
/** Sends one message and returns the first thing that comes back and how to watch the socket. */
async function say(port: number, msg: object, endpoint = '/ws') {
  const ws = new WebSocket(`ws://127.0.0.1:${port}${endpoint}`);
  const closed = once(ws, 'close').then(([code]) => code as number);
  const reply = new Promise<any>(done => {
    ws.once('message', d => done(JSON.parse(String(d))));
    closed.then(code => done({ t: 'closed', code }));
  });
  await once(ws, 'open');
  ws.send(JSON.stringify(msg));
  return { ws, closed, reply: await reply };
}
const join = (name: unknown, code: unknown) => ({ t: 'join', protocol: PROTOCOL, name, code, token: '' });

test('gameplay uses /ws and older pages can still reconnect at /', { timeout: 10_000 }, async () => {
  const { child, port } = await serve();
  try {
    const first = await say(port, join('Ada', 'AAA'));
    assert.equal(first.reply.t, 'joined');
    first.ws.close();
    await first.closed;
    const back = await say(port, { ...join('Ada', 'AAA'), back: true, token: first.reply.token }, '/');
    assert.equal(back.reply.t, 'joined');
    assert.equal(back.reply.id, first.reply.id);
    back.ws.close();
    await back.closed;
    const other = new WebSocket(`ws://127.0.0.1:${port}/ws-extra`);
    await assert.rejects(once(other, 'open'), /Unexpected server response: 400/);
  } finally {
    child.kill();
  }
});

test('bad messages and broken rooms never take the server down', { timeout: 20_000 }, async () => {
  const { child, port, logged } = await serve();
  const opened: WebSocket[] = [];
  const go = async (m: object) => {
    const r = await say(port, m);
    opened.push(r.ws);
    return r;
  };
  try {
    const safe = await go(join('Safe', 'AAA'));
    const build = releaseOf(fileURLToPath(DIST)).build ?? ''; // whatever is in dist, if anything
    assert.equal(safe.reply.t, 'joined');
    assert.equal(safe.reply.build, build);
    const hostile = { toString: 1, valueOf: 1 };
    assert.equal((await go(join(hostile, 'AAA'))).reply.text, 'Enter a name first.');
    assert.equal((await go(join('Eve', hostile))).reply.t, 'joined');

    const bad = await go(join('Bad', 'BAD'));
    assert.equal(await bad.closed, 1011);
    assert.equal((await go({ ...join('Bad', 'BAD'), back: true })).reply.text, 'That room has closed.');

    const bye = await go(join('Bye', 'BYE'));
    assert.equal(bye.reply.t, 'joined');
    bye.ws.close();
    await bye.closed;
    assert.equal((await go({ ...join('Bye', 'BYE'), back: true })).reply.text, 'That room has closed.');

    assert.equal(safe.ws.readyState, WebSocket.OPEN);
    assert.equal(child.exitCode, null);
    assert.equal((await go(join('Friend', 'AAA'))).reply.created, false);

    const watch = (code: unknown) => go({ t: 'watch', protocol: PROTOCOL, code });
    assert.equal((await watch(hostile)).reply.text, 'Room codes are 3 letters or numbers.');
    assert.equal((await watch('??')).reply.text, 'Room codes are 3 letters or numbers.');
    const gone = await watch('new');
    const early = await watch('new');
    assert.deepEqual(gone.reply, { t: 'waiting', code: 'NEW', protocol: PROTOCOL, build });
    assert.deepEqual(early.reply, { t: 'waiting', code: 'NEW', protocol: PROTOCOL, build });
    for (const m of [join('Sneak', 'NEW'), { t: 'watch', protocol: PROTOCOL, code: 'AAA' }])
      early.ws.send(JSON.stringify(m)); // ignored while waiting
    gone.ws.send(JSON.stringify({ t: 'leave' }));
    await gone.closed;
    const heard = new Promise<any[]>(done => {
      const all: any[] = [];
      early.ws.on('message', d => {
        all.push(JSON.parse(String(d)));
        if (all.length === 2) done(all);
      });
    });
    assert.equal((await go(join('Maker', 'new'))).reply.created, true);
    const [first, second] = await heard;
    assert.deepEqual(first, { t: 'watching', code: 'NEW', protocol: PROTOCOL, build });
    assert.deepEqual([second.t, second.room.spectators, second.room.players.length], ['room', 1, 1]);
    // Spectators of a room that closes wait for the next one, without reconnecting.
    const again = await go(join('Bye', 'BYE'));
    const fan = await watch('BYE');
    assert.equal(fan.reply.t, 'watching');
    const told = (t: string) =>
      new Promise<void>(done =>
        fan.ws.on('message', d => {
          if (JSON.parse(String(d)).t === t) done();
        }),
      );
    const closedOn = told('waiting');
    again.ws.close();
    await closedOn;
    const reopened = told('watching');
    assert.equal((await go(join('Bye', 'BYE'))).reply.created, true);
    await reopened;
    const eye = await watch('aaa');
    assert.deepEqual(eye.reply, { t: 'watching', code: 'AAA', protocol: PROTOCOL, build });
    for (const m of [
      { t: 'pick', game: 'boom-party' },
      join('Sneak', 'AAA'),
      { t: 'start' },
      { t: 'host', id: 1 },
      { t: 'input', match: 0, data: 1 },
    ])
      eye.ws.send(JSON.stringify(m));
    const back = new Promise<any[]>(done => {
      const all: any[] = [];
      eye.ws.on('message', d => {
        const r = JSON.parse(String(d));
        all.push(r);
        if (r.t === 'sync') done(all);
      });
    });
    eye.ws.send(JSON.stringify({ t: 'sync', at: 1 }));
    assert.ok((await back).every(r => r.t === 'sync' || (r.t === 'room' && r.room.phase === 'pick')));
    eye.ws.send(JSON.stringify({ t: 'leave' }));
    await eye.closed;
    assert.equal(safe.ws.readyState, WebSocket.OPEN);

    // What went wrong is written down, with the room it was in, and a browser can say what went wrong for it.
    const report = { t: 'report', what: 'error', where: 'promise', text: 'TypeError: x is undefined', build: 'old' };
    safe.ws.send(JSON.stringify(report));
    safe.ws.send(JSON.stringify({ t: 'sync', at: 1 }));
    await new Promise<void>(done =>
      safe.ws.on('message', d => {
        if (JSON.parse(String(d)).t === 'sync') done();
      }),
    );
    const lines = logged();
    const of = (event: string) => lines.filter(l => l.event === event);
    assert.equal(of('server.start').length, 1);
    assert.deepEqual(
      of('room.crash').map(l => [l.room, l.error]),
      [
        ['BAD', 'Error: rigged'],
        ['BYE', 'Error: rigged'],
        ['BYE', 'Error: rigged'],
      ],
    ); // BYE is opened twice
    const [said] = of('client.error');
    assert.deepEqual(
      [said.room, said.text, said.page, said.stale, said.level],
      ['AAA', report.text, 'old', true, 'error'],
    );
    assert.ok(
      lines.every(l => !JSON.stringify(l).includes('Safe')),
      'nobody’s name is written down',
    );
  } finally {
    for (const ws of opened) ws.terminate();
    child.kill();
  }
});

test('a TV keeps its code, and shows whichever room a player sends it', { timeout: 20_000 }, async () => {
  const { child, port } = await serve();
  const opened: WebSocket[] = [];
  /** Opens a socket that keeps everything it hears, and says one thing. */
  const go = async (m: object) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const all: any[] = [];
    opened.push(ws);
    ws.on('message', d => all.push(JSON.parse(String(d))));
    await once(ws, 'open');
    ws.send(JSON.stringify(m));
    const seen = (t: string, from: number) => async () => {
      for (;;) {
        const i = all.findIndex((x, j) => j >= from && x.t === t);
        if (i >= 0) return all[i];
        await new Promise(r => setTimeout(r, 10));
      }
    };
    /** The next message of that kind from now on, unless `since` says from where. */
    const next = (t: string, since = all.length) => seen(t, since)();
    return { ws, all, next };
  };
  const first = async (m: object, t: string) => {
    const r = await go(m);
    return { ...r, reply: await r.next(t, 0) };
  };
  try {
    const build = releaseOf(fileURLToPath(DIST)).build ?? '';
    const tv = await first({ t: 'tv', protocol: PROTOCOL, key: 'k1', tv: '', code: '' }, 'tv');
    assert.match(tv.reply.tv, /^[A-HJ-NP-Z]{4}$/);
    assert.equal(tv.reply.build, build);
    const code = tv.reply.tv;
    const none = code === 'ZZZZ' ? 'YYYY' : 'ZZZZ';
    // Someone else can't take its code.
    assert.notEqual((await first({ t: 'tv', protocol: PROTOCOL, key: 'k2', tv: code, code: '' }, 'tv')).reply.tv, code);
    assert.notEqual((await first({ t: 'tv', protocol: PROTOCOL, key: '', tv: code, code: '' }, 'tv')).reply.tv, code);

    const host = await first(join('Host', 'TVA'), 'joined');
    const cast = (p: typeof host, tv: unknown) => {
      const r = p.next('cast');
      p.ws.send(JSON.stringify({ t: 'cast', tv }));
      return r.then(m => m.text);
    };
    assert.equal(await cast(host, 'ab'), 'A TV’s code is 4 letters.');
    assert.equal(await cast(host, none), `No TV has the code ${none}. Open /tv on the TV to see its code.`);
    let watching = tv.next('watching');
    assert.equal(await cast(host, code.toLowerCase()), `The TV ${code} is showing this room.`);
    assert.deepEqual(await watching, { t: 'watching', code: 'TVA', protocol: PROTOCOL, build });

    // To another room, leaving the first.
    const other = await first(join('Other', 'TVB'), 'joined');
    watching = tv.next('watching');
    assert.equal(await cast(other, code), `The TV ${code} is showing this room.`);
    assert.equal((await watching).code, 'TVB');
    await new Promise(r => setTimeout(r, 200));
    assert.equal(host.all.filter(m => m.t === 'room').at(-1).room.spectators, 0);

    // A TV only listens. Told to stop, it shows its code again, on the same socket.
    for (const m of [
      join('Sneak', 'TVB'),
      { t: 'start' },
      { t: 'cast', tv: code },
      { t: 'watch', protocol: PROTOCOL, code: 'TVA' },
    ])
      tv.ws.send(JSON.stringify(m));
    const idle = tv.next('tv');
    tv.ws.send(JSON.stringify({ t: 'leave' }));
    assert.equal((await idle).tv, code);
    assert.equal(tv.ws.readyState, WebSocket.OPEN);

    // Reconnecting, it has its code back and the room it showed.
    tv.ws.terminate();
    await new Promise(r => setTimeout(r, 100));
    const again = await first({ t: 'tv', protocol: PROTOCOL, key: 'k1', tv: code, code: 'TVB' }, 'tv');
    assert.equal(again.reply.tv, code);
    assert.equal((await again.next('watching', 0)).code, 'TVB');
    // When the room closes, it goes back to its code. BYE breaks when someone leaves.
    const bye = await first(join('Bye', 'BYE'), 'joined');
    watching = again.next('watching');
    await cast(bye, code);
    await watching;
    const closed = again.next('tv');
    bye.ws.close();
    assert.equal((await closed).tv, code);
    assert.equal(child.exitCode, null);
  } finally {
    for (const ws of opened) ws.terminate();
    child.kill();
  }
});

test(
  'a player or spectator who lost track of the views asks, and is sent the next one whole',
  { timeout: 20_000 },
  async () => {
    const { child, port } = await serve();
    const opened: WebSocket[] = [];
    const go = async (m: object) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
      const all: any[] = [];
      opened.push(ws);
      ws.on('message', d => all.push(JSON.parse(String(d))));
      await once(ws, 'open');
      ws.send(JSON.stringify(m));
      /** The next message of that kind from now on, unless `from` says from where. */
      const next = async (t: string, from = all.length) => {
        for (;;) {
          const i = all.findIndex((x, j) => j >= from && x.t === t);
          if (i >= 0) return all[i];
          await new Promise(r => setTimeout(r, 10));
        }
      };
      return { ws, all, next };
    };
    try {
      const host = await go(join('Host', 'RSY'));
      await host.next('room');
      for (const m of [{ t: 'pick', game: 'boom-party' }, { t: 'start' }]) host.ws.send(JSON.stringify(m));
      const fan = await go({ t: 'watch', protocol: PROTOCOL, code: 'RSY' });
      for (const p of [host, fan]) {
        await p.next('view', 0); // the first is whole
        await p.next('v'); // and then come changes
        const whole = p.next('view');
        p.ws.send(JSON.stringify({ t: 'resync' }));
        assert.equal((await whole).t, 'view');
      }
      assert.equal(child.exitCode, null);
    } finally {
      for (const ws of opened) ws.terminate();
      child.kill();
    }
  },
);

test(
  'a TV sent from one room to another and back on one socket is sent each room whole first, and never loses step',
  { timeout: 20_000 },
  async () => {
    const { child, port } = await serve();
    const opened: WebSocket[] = [];
    const go = async (m: object) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
      const all: any[] = [];
      opened.push(ws);
      ws.on('message', d => all.push(JSON.parse(String(d))));
      await once(ws, 'open');
      ws.send(JSON.stringify(m));
      const next = async (t: string, from = all.length) => {
        for (;;) {
          const i = all.findIndex((x, j) => j >= from && x.t === t);
          if (i >= 0) return all[i];
          await new Promise(r => setTimeout(r, 10));
        }
      };
      return { ws, all, next };
    };
    try {
      const tv = await go({ t: 'tv', protocol: PROTOCOL, key: 'k1', tv: '', code: '' });
      const code = (await tv.next('tv', 0)).tv;
      const rooms = await Promise.all(
        [
          ['A', 'TVX', 'boom-party'],
          ['B', 'TVY', 'hung-out-to-dry'],
        ].map(async ([name, room, game]) => {
          const p = await go(join(name, room));
          await p.next('joined', 0);
          for (const m of [{ t: 'pick', game }, { t: 'start' }]) p.ws.send(JSON.stringify(m));
          await p.next('view', 0);
          return p;
        }),
      );
      for (const p of [rooms[0], rooms[1], rooms[0], rooms[1]]) {
        const from = tv.all.length;
        p.ws.send(JSON.stringify({ t: 'cast', tv: code }));
        await tv.next('watching', from);
        const at = tv.all.findIndex((m, j) => j >= from && m.t === 'watching');
        // A few changes after it, so that it has settled in.
        for (let i = 0; i < 3; i++) await tv.next('v');
        const views = tv.all.slice(at).filter(m => m.t === 'view' || m.t === 'v');
        assert.equal(views[0].t, 'view');
        // As the page has them: forgotten on 'watching', then each made whole on the one before. It never has to ask.
        const decode = new Views(() => assert.fail('asked to resync'));
        for (const m of views) assert.ok(decode.take(m));
      }
      assert.equal(child.exitCode, null);
    } finally {
      for (const ws of opened) ws.terminate();
      child.kill();
    }
  },
);

test(
  'someone the host has not let into the call is introduced to nobody, and nothing they send for it is passed on',
  { timeout: 20_000 },
  async () => {
    const { child, port } = await serve();
    const opened: WebSocket[] = [];
    const go = async (m: object) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
      const all: any[] = [];
      opened.push(ws);
      ws.on('message', d => all.push(JSON.parse(String(d))));
      await once(ws, 'open');
      ws.send(JSON.stringify(m));
      const next = async (t: string, from = all.length) => {
        for (const end = Date.now() + 5000; Date.now() < end;) {
          const i = all.findIndex((x, j) => j >= from && x.t === t);
          if (i >= 0) return all[i];
          await new Promise(r => setTimeout(r, 10));
        }
        throw new Error(`no ${t}`);
      };
      const send = (...ms: object[]) => {
        for (const x of ms) ws.send(JSON.stringify(x));
      };
      /** The room as they were last told of it, once it says what `is` looks for. */
      const room = async (is: (r: any) => boolean) => {
        for (const end = Date.now() + 5000; Date.now() < end;) {
          const r = all.findLast(x => x.t === 'room')?.room;
          if (r && is(r)) return r;
          await new Promise(r => setTimeout(r, 10));
        }
        throw new Error('the room never came to be so');
      };
      return { ws, all, next, send, room, id: (await next('joined', 0)).id as number };
    };
    const settle = () => new Promise(r => setTimeout(r, 300));
    try {
      const host = await go(join('Host', 'VOX'));
      const friend = await go(join('Friend', 'VOX'));
      const sneak = await go(join('Sneak', 'VOX'));
      host.send({ t: 'call', on: true, muted: false });
      friend.send({ t: 'call', on: true, muted: false });
      const mine = (await host.next('call', 0)).call;
      await host.room(r => r.players.find((p: any) => p.id === friend.id)?.asking);
      friend.send({ t: 'answer', id: friend.id, yes: true }); // only the host answers
      host.send({ t: 'answer', id: friend.id, yes: true });
      const theirs = (await friend.next('call', 0)).call;

      // Asking, then sending call messages anyway, as a page changed by hand might.
      sneak.send({ t: 'call', on: true, muted: false });
      await host.room(r => r.players.find((p: any) => p.id === sneak.id)?.asking);
      for (let n = 0; n <= theirs + 2; n++) {
        for (const to of [host.id, friend.id])
          sneak.send({ t: 'signal', to, call: to === host.id ? mine : theirs, mine: n, data: '{"sdp":"x"}' });
      }
      sneak.send({ t: 'answer', id: sneak.id, yes: true }, { t: 'host', id: sneak.id });
      await settle();
      for (const p of [host, friend]) {
        assert.deepEqual(
          p.all.filter(m => m.t === 'signal' && m.from === sneak.id),
          [],
        );
        const them = p.all.findLast(m => m.t === 'room').room.players.find((q: any) => q.id === sneak.id);
        assert.deepEqual([them.voice, them.asking], [undefined, true]);
      }
      assert.deepEqual(
        sneak.all.filter(m => m.t === 'call' || m.t === 'signal'),
        [],
      );

      // Told no, they hear so, and are still out.
      host.send({ t: 'answer', id: sneak.id, yes: false });
      assert.deepEqual(await sneak.next('nocall', 0), { t: 'nocall', refused: true, wait: 60 });
      sneak.send({ t: 'call', on: true, muted: false });
      assert.equal((await sneak.next('nocall')).refused, true);
      sneak.send({ t: 'signal', to: host.id, call: mine, mine: 1, data: '{}' });
      await settle();
      assert.deepEqual(
        host.all.filter(m => m.t === 'signal' && m.from === sneak.id),
        [],
      );
      assert.equal(
        host.all.findLast(m => m.t === 'room').room.players.find((q: any) => q.id === sneak.id).asking,
        undefined,
      );

      // Those let in talk as before.
      friend.send({ t: 'signal', to: host.id, call: mine, mine: theirs, data: '{}' });
      assert.deepEqual(await host.next('signal', 0), { t: 'signal', from: friend.id, call: theirs, data: '{}' });
      assert.equal(child.exitCode, null);
    } finally {
      for (const ws of opened) ws.terminate();
      child.kill();
    }
  },
);

test(
  'stopped for an update, it tells everyone it is restarting, and the next server has their rooms',
  { timeout: 20_000 },
  async () => {
    const first = await serve();
    const ann = await say(first.port, { ...join('Ann', 'UPD'), token: 'ann-key' });
    assert.equal(ann.reply.t, 'joined');
    const exited = once(first.child, 'exit');
    first.child.kill('SIGTERM');
    assert.equal(await ann.closed, 1012);
    assert.deepEqual(await exited, [0, null]);
    const next = await serve(first.logs);
    try {
      // Coming back as before, on a new connection, is to the same seat in the same room.
      const back = await say(next.port, { ...join('Ann', 'UPD'), token: 'ann-key', back: true });
      assert.deepEqual([back.reply.t, back.reply.id, back.reply.created], ['joined', ann.reply.id, false]);
      back.ws.close();
      assert.ok(next.logged().some(l => l.restored === 1));
    } finally {
      next.child.kill();
    }
  },
);

test(
  'Quick Play accepts only the public playlist and counts people separately from code rooms',
  { timeout: 20_000 },
  async () => {
    const { child, port, logged } = await serve();
    const opened: WebSocket[] = [];
    const go = async (msg: object) => {
      const result = await say(port, msg);
      opened.push(result.ws);
      return result;
    };
    try {
      const friends = await go(join('Private', 'AAA'));
      const a = await go({
        t: 'quick',
        protocol: PROTOCOL,
        name: 'Private',
        game: 'boom-party',
        code: 'AAA',
        token: friends.reply.token,
      });
      assert.notEqual(a.reply.token, friends.reply.token);
      assert.equal(a.reply.code, 'quick');
      assert.equal((await go({ t: 'watch', protocol: PROTOCOL, code: a.reply.code })).reply.t, 'error');
      const state = new Promise<any>(done =>
        a.ws.on('message', data => {
          const m = JSON.parse(String(data));
          if (m.t === 'room' && m.room.players.length === 2) done(m.room);
        }),
      );
      for (const msg of [
        { t: 'setup' },
        { t: 'pick', game: 'boom-party' },
        { t: 'call', on: true },
        { t: 'host', id: 1 },
        { t: 'set', key: 'minutes', value: 12 },
      ])
        a.ws.send(JSON.stringify(msg));
      const b = await go({ t: 'quick', protocol: PROTOCOL, token: '' });
      const room = await state;
      assert.equal(room.host, 0);
      assert.equal(room.phase, 'match');
      assert.equal(room.game, 'paintball');
      assert.equal(room.settings.minutes, 5);
      assert.ok(room.players.every((p: any) => !p.asking && !p.voice && p.name !== 'Private'));
      for (const id of [a.reply.id, b.reply.id, b.reply.id])
        a.ws.send(JSON.stringify({ t: 'flag', match: 1, id, reason: 'cheating' }));
      const sync = new Promise<void>(done =>
        a.ws.on('message', data => {
          if (JSON.parse(String(data)).t === 'sync') done();
        }),
      );
      a.ws.send(JSON.stringify({ t: 'sync', at: 1 }));
      await sync;
      assert.equal(logged().filter(l => l.event === 'quick.report').length, 1);
      const count = async () => (await fetch(`http://127.0.0.1:${port}/quick`)).json();
      assert.deepEqual(await count(), { players: 2 });
      b.ws.send(JSON.stringify({ t: 'leave' }));
      await b.closed;
      assert.deepEqual(await count(), { players: 1 });
    } finally {
      for (const ws of opened) ws.terminate();
      child.kill();
    }
  },
);

test(
  'an interrupted game keeps its reports and Quick Play stays private across a real server restart',
  { timeout: 20_000 },
  async () => {
    const first = await serve(undefined, 'test');
    const base = (port: number) => 'http://127.0.0.1:' + port;
    let next: typeof first | undefined;
    try {
      const session = await fetch(base(first.port) + '/admin/login', {
        method: 'POST',
        redirect: 'manual',
        body: new URLSearchParams({ password: 'test' }),
      });
      const headers = { cookie: session.headers.get('set-cookie')!.split(';')[0] };
      const ann = await say(first.port, join('Ann', 'ABC'));
      const quick = await say(first.port, { t: 'quick', protocol: PROTOCOL, token: '', name: 'Do not share' });
      const synced = new Promise<void>(resolve =>
        ann.ws.on('message', data => {
          if (JSON.parse(String(data)).t === 'sync') resolve();
        }),
      );
      for (const m of [
        { t: 'pick', game: 'boom-party' },
        { t: 'start' },
        { t: 'fps', match: 1, min: 55, avg: 58, max: 60 },
        { t: 'report', what: 'error', where: 'draw', text: 'Bad render', stack: 'render.ts:123', build: 'old' },
        { t: 'sync', at: 1 },
      ])
        ann.ws.send(JSON.stringify(m));
      await synced;
      const snapshot = async (port: number) =>
        (await (await fetch(base(port) + '/admin/api/snapshot?room=ABC', { headers })).json()) as Update;
      const before = await snapshot(first.port);
      assert.equal(before.detail?.players[0].fps?.avg, 58);
      assert.ok(before.detail!.net.bytesIn > 0);
      const summary = before.issues?.find(i => i.message === 'Bad render');
      assert.ok(summary);
      assert.equal(summary.player, ann.reply.id);
      assert.equal(summary.hasStack, true);
      assert.doesNotMatch(JSON.stringify(before), /render.ts:123/);
      const reportPath = '/admin/api/issues/' + summary.id;
      const report = await fetch(base(first.port) + reportPath, { headers });
      assert.equal(report.headers.get('cache-control'), 'no-store');
      assert.match(await report.text(), /render.ts:123/);
      assert.doesNotMatch(JSON.stringify(before), /Do not share/);
      assert.ok(!JSON.stringify(before).includes(ann.reply.token));
      const exited = once(first.child, 'exit');
      first.child.kill('SIGTERM');
      assert.equal(await ann.closed, 1012);
      assert.equal(await quick.closed, 1012);
      assert.deepEqual(await exited, [0, null]);
      next = await serve(first.logs, 'test');
      const url = base(next.port);
      const after = await snapshot(next.port);
      assert.notEqual(before.detail?.instance, after.detail?.instance);
      assert.notEqual(before.boot, after.boot);
      const files = (await (await fetch(url + '/admin/api/matches', { headers })).json()) as MatchSummary[];
      const personal = files.find(f => f.place?.room === 'ABC')!;
      const open = files.find(f => f.place?.room.startsWith('quick-'))!;
      assert.equal(personal.result, 'Server restart');
      assert.equal(personal.place!.instance, before.detail!.instance);
      assert.ok(open);
      assert.equal((await fetch(url + '/journals/' + open.id)).status, 404);
      assert.equal((await fetch(url + '/admin/journals/' + open.id, { headers })).status, 200);
      const { details } = (await (await fetch(url + '/admin/api/matches/' + personal.id, { headers })).json()) as {
        details: Diagnostics;
      };
      const issue = details.issues.find(i => i.message === 'Bad render')!;
      assert.ok(issue.line);
      assert.equal(issue.stale, true);
      assert.equal(issue.stack, 'render.ts:123');
      assert.equal(issue.playerName, 'Ann');
      assert.deepEqual(await (await fetch(url + reportPath, { headers })).json(), { issue: null });
      assert.deepEqual(await (await fetch(url + reportPath + '?match=' + personal.id, { headers })).json(), { issue });
      const raw = await (await fetch(url + '/journals/' + personal.id)).text();
      assert.match(raw, /"stopped"/);
      assert.doesNotMatch(raw, /Bad render/);
      assert.ok(!raw.includes(ann.reply.token));
      assert.ok(next.logged().some(l => l.restored === 1));
    } finally {
      if (first.child.exitCode === null) first.child.kill();
      next?.child.kill();
    }
  },
);

test('a deploy pauses creation while existing rooms remain available', { timeout: 20_000 }, async () => {
  const { child, port } = await serve();
  const url = `http://127.0.0.1:${port}/drain`;
  const control = (action: string) => fetch(url, { method: 'POST', body: action + ' abc1234-1234567890123' });
  const counts = async () => {
    const { draining, rooms, players } = await (await control('renew')).json();
    return { draining, rooms, players };
  };
  const opened: WebSocket[] = [];
  const go = async (msg: object) => {
    const result = await say(port, msg);
    opened.push(result.ws);
    return result;
  };
  const quick = { t: 'quick', protocol: PROTOCOL, token: '' };
  try {
    const first = await go(join('A', 'ABC'));
    assert.equal((await fetch(url)).status, 404);
    assert.equal((await control('bogus')).status, 400);
    const browser = await fetch(url, {
      method: 'POST',
      headers: { Origin: 'https://example.org' },
      body: 'renew abc1234-1234567890123',
    });
    assert.equal(browser.status, 404);
    assert.deepEqual(await counts(), { draining: true, rooms: 1, players: 1 });
    for (const msg of [join('B', ''), join('B', 'DEF'), quick]) {
      assert.match((await go(msg)).reply.text, /paused for an update/);
    }
    first.ws.close();
    await first.closed;
    assert.deepEqual(await counts(), { draining: true, rooms: 1, players: 0 });
    const back = await go({ ...join('A', 'ABC'), back: true, token: first.reply.token });
    assert.equal(back.reply.id, first.reply.id);
    assert.equal((await go(join('B', 'ABC'))).reply.created, false);
    assert.equal((await go({ t: 'watch', protocol: PROTOCOL, code: 'ABC' })).reply.t, 'watching');
    await control('cancel');
    const match = await go(quick);
    assert.equal(match.reply.code, 'quick');
    assert.equal((await (await control('renew')).json()).rooms, 2);
    assert.equal((await go(quick)).reply.code, 'quick');
    match.ws.close();
    await match.closed;
    assert.equal((await go({ ...quick, token: match.reply.token })).reply.id, match.reply.id);
    await control('cancel');
    assert.equal((await go(join('C', 'DEF'))).reply.created, true);
  } finally {
    for (const ws of opened) ws.terminate();
    child.kill();
  }
});

test('all entry paths reject incompatible versions before admission, and peers that name none speak v1', async () => {
  const { child, port } = await serve();
  try {
    for (const msg of [
      join('Ann', 'ABC'),
      { t: 'quick', protocol: PROTOCOL },
      { t: 'watch', protocol: PROTOCOL, code: 'ABC' },
      { t: 'tv', protocol: PROTOCOL },
    ]) {
      const { reply, closed } = await say(port, { ...msg, protocol: PROTOCOL + 1 });
      assert.equal(reply.t, 'error');
      assert.match(reply.text, /Reload/);
      assert.equal(reply.protocol, PROTOCOL);
      assert.equal(await closed, 4004);
    }
    for (const protocol of [null, '1', false, 0]) {
      const { reply } = await say(port, { ...join('Ann', 'ABC'), protocol });
      assert.equal(reply.t, 'error');
    }
    // A page from before versions, which means v1.
    const legacy = await say(port, { t: 'watch', code: 'ABC' });
    assert.equal(legacy.reply.t, 'error');
    const current = await say(port, { ...join('Ann', 'ABC'), protocol: PROTOCOL });
    assert.deepEqual([current.reply.t, current.reply.created, current.reply.protocol], ['joined', true, PROTOCOL]);
    current.ws.close();
  } finally {
    child.kill();
  }
});

test('someone idle too long is taken out of their room, which closes only for them', { timeout: 20_000 }, async () => {
  const { child, port } = await serve();
  try {
    const ann = await say(port, join('Ann', 'AAA'));
    const bob = await say(port, join('Bob', 'AAA'));
    const eye = await say(port, { t: 'watch', protocol: PROTOCOL, code: 'AAA' });
    const alone = new Promise<any>(done =>
      bob.ws.on('message', d => {
        const m = JSON.parse(String(d));
        if (m.t === 'room' && m.room.players.length === 1) done(m.room);
      }),
    );
    bob.ws.send(JSON.stringify({ t: 'idle', seconds: 60 }));
    eye.ws.send(JSON.stringify({ t: 'idle', seconds: 20 * 60 }));
    ann.ws.send(JSON.stringify({ t: 'idle', seconds: 20 * 60 }));
    assert.equal(await ann.closed, 4003);
    const room = await alone;
    assert.deepEqual([room.players[0].name, room.host, room.spectators], ['Bob', bob.reply.id, 1]);
    assert.deepEqual([bob.ws.readyState, eye.ws.readyState], [WebSocket.OPEN, WebSocket.OPEN]);
    for (const { ws } of [bob, eye]) ws.terminate();
  } finally {
    child.kill();
  }
});
