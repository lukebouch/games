// What one server has to keep whole for everyone in it, however its rooms are spread over threads.
import assert from 'node:assert/strict';
import { MOST } from '../server/guest.ts';
import { admin, join, play, quick, test, using, watch } from './serving.ts';

test('room codes stay unique however many rooms open at once', { timeout: 20_000 }, async () => {
  await using({ env: { TRUST_PROXY: '' } }, async ({ go }) => {
    const all = await Promise.all(Array.from({ length: 5 }, (_, i) => go(join('P' + i, ''))));
    const codes = await Promise.all(all.map(async c => (await c.next('joined', 0)).code));
    assert.equal(new Set(codes).size, 5);
    const same = await Promise.all(['A', 'B', 'C'].map(name => go(join(name, codes[0]))));
    for (const c of same) assert.equal((await c.next('joined', 0)).created, false);
    // The limit on rooms for one address counts them all, wherever they are.
    const more = await go(join('More', ''));
    assert.match((await more.next('error', 0)).text, /too many open rooms/);
  });
});

test('a game code opens the locked games for whoever runs the room', { timeout: 20_000 }, async () => {
  await using({ env: { GAME_CODES: 'kazoo' } }, async ({ go }) => {
    const host = await go(join('Host', 'AAA'));
    await host.next('joined', 0);
    const guest = await go(join('Guest', 'AAA'));
    await guest.next('joined', 0);
    guest.send({ t: 'unlock', code: 'KAZOO' }, { t: 'sync', at: 1 });
    await guest.next('sync', 0);
    assert.ok(!guest.all.some(m => m.t === 'unlocked'));
    host.send({ t: 'unlock', code: 'wrong' });
    assert.equal((await host.next('unlocked', 0)).result, 'wrong');
    host.send({ t: 'unlock', code: 'Kazoo' });
    assert.equal((await host.next(m => m.result === 'open', 0)).code, 'KAZOO');
    host.send({ t: 'pick', game: 'tanks-rebirth' });
    await host.next(m => m.t === 'room' && m.room.game === 'tanks-rebirth', 0);
  });
});

test('a Quick Play group moves together to a match that has room', { timeout: 30_000 }, async () => {
  // First matches take nobody in and are over soon, so that two people start apart. Any match will do as the next.
  const rig = `const { tick } = Room.prototype;
    const upNext = Object.getOwnPropertyDescriptor(Room.prototype, 'upNext').get;
    Object.defineProperty(Room.prototype, 'upNext', { get() { return upNext.call(this) && {}; } });
    Object.defineProperty(Room.prototype, 'accepting', { get() { return this.matches !== 1; } });
    Room.prototype.tick = function () {
      if (this.matches === 1 && this.phase === 'match' && this.seconds > 1) this.match.result = 'Done';
      this.countdown = Math.min(this.countdown, 60);
      return tick.call(this);
    };`;
  await using({ rig }, async ({ go, port }) => {
    const first = await go(quick);
    await first.next('joined', 0);
    await new Promise(r => setTimeout(r, 500));
    const second = await go(quick);
    const { token } = await second.next('joined', 0);
    const status = async () => (await (await fetch(`http://127.0.0.1:${port}/status`)).json()).rooms;
    assert.equal(await status(), 2);
    const moved = await second.next('joined', second.all.findIndex(m => m.t === 'joined') + 1);
    assert.notEqual(moved.token, token);
    assert.equal(moved.code, 'quick');
    const both = (m: any) => m.t === 'room' && m.room.players.length === 2;
    await Promise.all([first.next(both, 0), second.next(both, 0)]);
    await second.next('v');
    assert.equal(await status(), 1);
    assert.deepEqual(await (await fetch(`http://127.0.0.1:${port}/quick`)).json(), { players: 2 });
  });
});

test('a room knows at once when it is the one to end a connection', { timeout: 20_000 }, async () => {
  await using({}, async ({ go }) => {
    const host = await go(join('Host', 'AAA'));
    await host.next('joined', 0);
    const fan = await go(watch('AAA'));
    await host.next(m => m.t === 'room' && m.room.spectators === 1, 0);
    let from = host.all.length;
    fan.send({ t: 'leave' });
    await fan.closed;
    await host.next(m => m.t === 'room' && m.room.spectators === 0, from);

    const loud = await go(join('Loud', 'AAA'));
    const { id } = await loud.next('joined', 0);
    const connected = (is: boolean) => (m: any) =>
      m.t === 'room' && m.room.players.some((p: any) => p.id === id && p.connected === is);
    await host.next(connected(true), from);
    from = host.all.length;
    loud.ws.send('x'.repeat(MOST + 1));
    assert.equal(await loud.closed, 1009);
    await host.next(connected(false), from);
  });
});

test('a browser that takes nothing in is sent no views, and then a whole one', { timeout: 20_000 }, async () => {
  // Saying a sync from before 0 plugs the way out to it, or lets it go again.
  const ws = JSON.stringify(import.meta.resolve('ws'));
  const rig = `const { WebSocket } = await import(${ws});
    const { emit } = WebSocket.prototype;
    const real = Object.getOwnPropertyDescriptor(WebSocket.prototype, 'bufferedAmount').get;
    WebSocket.prototype.emit = function (on, data, ...more) {
      if (on === 'message' && String(data).includes('"at":-')) this.plugged = String(data).includes('"at":-1');
      return emit.call(this, on, data, ...more);
    };
    Object.defineProperty(WebSocket.prototype, 'bufferedAmount', { get() { return this.plugged ? 50_000 : real.call(this); } });`;
  await using({ rig, password: 'test' }, async ({ go, port }) => {
    const slow = await go(join('Slow', 'AAA'));
    await play(slow);
    const other = await go(join('Other', 'AAA'));
    await other.next('v');
    slow.send({ t: 'sync', at: -1 });
    await new Promise(r => setTimeout(r, 300));
    const [before, others] = [slow.all.length, other.all.length];
    await new Promise(r => setTimeout(r, 500));
    const views = (all: any[]) => all.filter(m => m.t === 'v' || m.t === 'view');
    assert.equal(views(slow.all.slice(before)).length, 0);
    assert.ok(views(other.all.slice(others)).length > 5);
    const { detail } = await (await admin(port)).look('AAA');
    assert.ok(detail!.players[0].net.blockedViews > 5 && detail!.players[0].net.queuedBytes === 50_000);
    slow.send({ t: 'sync', at: -2 });
    await slow.next('v');
    assert.equal(views(slow.all.slice(before))[0].t, 'view');
  });
});

test('an admin sees and runs every room, whichever thread it is on', { timeout: 20_000 }, async () => {
  await using({ password: 'test' }, async ({ go, port }) => {
    const { get, look, post } = await admin(port);
    const fan = await go(watch('NEW'));
    await fan.next('waiting', 0);
    const made = await post('/admin/api/rooms', 'create', { code: 'NEW', text: 'Soon', hours: 1 });
    assert.equal(made.status, 201);
    const { instance } = await made.json();
    assert.equal((await fan.next('room', 0)).room.lobbyMessage, 'Soon');
    assert.equal((await post('/admin/api/rooms', 'create', { code: 'NEW' })).status, 409);

    const ann = await go(join('Ann', 'ONE'));
    const bob = await go(join('Bob', 'ONE'));
    const { id } = await bob.next('joined', 0);
    await play(ann);
    await play(await go(join('Cat', 'TWO')));
    // Each thread samples once a second. The server can take another interval to collect the first room samples.
    let sample = await look('ONE');
    for (let i = 0; i < 5 && (!sample.server.outgoing || sample.detail?.sample.match !== 1); i++) {
      await new Promise(r => setTimeout(r, 1000));
      sample = await look('ONE');
    }
    const { rooms, detail, server, previous } = sample;
    assert.deepEqual(
      rooms.map(r => r.code),
      ['TWO', 'ONE', 'NEW'],
    );
    assert.equal(detail!.code, 'ONE');
    assert.ok(server.ticks > 30 && server.outgoing > 0 && server.memory > 0);
    assert.equal(detail!.sample.match, 1);
    assert.ok(previous?.room.every(p => p.at < detail!.sample.at));

    const one = { instance: detail!.instance };
    const help = (help: object, on = one.instance) =>
      post(`/admin/api/rooms/ONE/players/${id}/help`, 'help', { instance: on, help });
    assert.equal((await help({ do: 'say', text: 'Hi' }, instance)).status, 409);
    assert.equal((await help({ do: 'say', text: 'Hi' })).status, 200);
    assert.equal((await bob.next('help', 0)).help.text, 'Hi');
    const mark = { ...one, match: 1, seconds: 0, line: 1, note: 'Look here' };
    const marked = await (await post('/admin/api/rooms/ONE/mark', 'mark', mark)).json();
    const seen = await look();
    assert.equal(seen.issues!.filter(i => i.id === marked.id).length, 1);
    assert.equal((await (await get('/admin/api/issues/' + marked.id)).json()).issue.message, 'Look here');

    const log = `/admin/api/rooms/ONE/log?instance=${one.instance}&match=1`;
    const page = await (await get(log + '&from=0')).json();
    const whole = (await (await get(log + '&snapshot=1')).text()).trimEnd().split('\n');
    assert.ok(whole.length >= page.lines.length && page.lines.length > 0);
    for (const line of whole) JSON.parse(line);

    assert.equal((await help({ do: 'remove' })).status, 200);
    assert.equal(await bob.closed, 4005);
    assert.equal((await post('/admin/api/rooms/NEW/release', 'release', { instance })).status, 200);
    await fan.next(
      m => m.t === 'waiting',
      fan.all.findIndex(m => m.t === 'watching'),
    );
    assert.deepEqual(
      (await look()).rooms.map(r => r.code),
      ['TWO', 'ONE'],
    );
  });
});

test('everyone in a call has the login for the relay, wherever their room is', { timeout: 20_000 }, async () => {
  const rig = `globalThis.fetch = async () => Response.json({
    iceServers: [{ urls: ['turn:x.test:3478?transport=udp'], username: 'u', credential: 'c' }],
  });`;
  await using({ rig, env: { TURN_KEY_ID: 'id', TURN_KEY_API_TOKEN: 'token' } }, async ({ go }) => {
    for (const code of ['AAA', 'BBB']) {
      const host = await go(join('Host', code));
      await host.next('joined', 0);
      host.send({ t: 'call', on: true, muted: false });
      const { relay } = await host.next(m => m.t === 'call' && m.relay, 0);
      assert.deepEqual(relay, { urls: ['turn:x.test:3478?transport=udp'], username: 'u', credential: 'c' });
    }
  });
});
