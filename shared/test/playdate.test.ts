import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer, type AddressInfo } from 'node:net';
import WebSocket from 'ws';
import { LET_GO, PlaydateLink, readPlaydate } from '../server/playdate.ts';
import { games } from '../../games/server.ts';

async function serve() {
  const s = createServer().listen(0, '127.0.0.1');
  await once(s, 'listening');
  const { port } = s.address() as AddressInfo;
  s.close(); await once(s, 'close');
  const child = spawn(process.execPath, [new URL('../server/main.ts', import.meta.url).pathname], { env: { ...process.env, PORT: String(port), LOG_DIR: '' }, stdio: ['ignore', 'pipe', 'ignore'] });
  await once(child.stdout!, 'data');
  child.stdout!.resume();
  return { child, port };
}
/** A connection that keeps everything it is sent, and waits for what it wants. */
async function connect(url: string) {
  const ws = new WebSocket(url), got: any[] = [], waits: (() => void)[] = [];
  ws.on('message', d => { got.push(JSON.parse(String(d))); for (const w of waits.splice(0)) w(); });
  await once(ws, 'open');
  const next = (ok: (m: any) => boolean, ms = 8000) => new Promise<any>((done, fail) => {
    const timer = setTimeout(() => fail(new Error('nothing came')), ms);
    const look = () => { const m = got.findLast(ok); if (m) { clearTimeout(timer); done(m); } else waits.push(look); };
    look();
  });
  return { ws, got, next, say: (m: object) => ws.send(JSON.stringify(m)) };
}

test('a Playdate and a browser play Boom Party in one room', { timeout: 30_000 }, async () => {
  const { child, port } = await serve();
  try {
    const browser = await connect(`ws://127.0.0.1:${port}`);
    browser.say({ t: 'join', name: 'Ann', code: 'PDX', token: '' });
    await browser.next(m => m.t === 'joined');
    const pd = await connect(`ws://127.0.0.1:${port}/playdate`);
    pd.say({ t: 'join', name: 'Pip', code: 'pdx', token: 'pip-token' });
    const joined = await pd.next(m => m.t === 'joined');
    assert.equal(joined.code, 'PDX');
    let room = await pd.next(m => m.t === 'room' && m.players.length === 2);
    assert.deepEqual(room.players.map((p: any) => p[1]), ['Ann', 'Pip']);
    assert.equal(room.host, false);

    // A game it can't play is named, so it can say so.
    browser.say({ t: 'pick', game: 'paintball' });
    room = await pd.next(m => m.t === 'room' && m.game === 'paintball');
    assert.equal(room.ok, false);
    // Only the host can start, and the Playdate isn't it.
    pd.say({ t: 'start' });
    browser.say({ t: 'pick', game: '' });
    await pd.next(m => m.t === 'room' && m.phase === 'pick');
    browser.say({ t: 'host', id: joined.id });
    room = await pd.next(m => m.t === 'room' && m.host);

    // Its Start chooses Boom Party and starts it, with no robots, so its tank is one of two.
    pd.say({ t: 'start' });
    room = await pd.next(m => m.t === 'room' && m.phase === 'match');
    assert.equal(room.game, 'boom-party'); assert.equal(room.ok, true); assert.equal(room.seated, true);
    const first = await pd.next(m => m.t === 'f' && m.m);
    assert.equal(first.m.length, first.mw * first.mh);
    assert.equal(first.p.length, 2);

    // Once it is on, holding right on the D-pad turns its tank to face right.
    await pd.next(m => m.t === 'f' && m.ph === 1, 6000);
    const mine = (f: any) => f.p.find((p: any) => p[0] === joined.id);
    // Said once, and held by the server until it says otherwise.
    pd.say({ t: 'i', dx: 1, dy: 0, a: false, b: false, c: null });
    await pd.next(m => m.t === 'f' && mine(m)[4] === 0, 1000);

    // The browser plays the same match.
    const views = browser.got.filter(m => m.t === 'view' || m.t === 'v');
    assert.ok(views.length > 10);

    // A stalled socket may still be open. Rejoin over a new one without losing the seat or map.
    const back = await connect(`ws://127.0.0.1:${port}/playdate`);
    back.say({ t: 'join', name: 'Pip', code: joined.code, token: joined.token, back: true });
    assert.equal((await back.next(m => m.t === 'joined')).id, joined.id);
    assert.equal((await back.next(m => m.t === 'room')).players.length, 2);
    assert.ok(mine(await back.next(m => m.t === 'f' && m.m && m.ph === 1)));

    const missing = await connect(`ws://127.0.0.1:${port}/playdate`);
    missing.say({ t: 'join', name: 'Pip', code: 'OLD', token: joined.token, back: true });
    assert.equal((await missing.next(() => true)).t, 'error');
  } finally { child.kill(); }
});

test('a Playdate gets fewer updates without losing controls, map changes or blasts', () => {
  const frames: any[] = [], inputs: any[] = [];
  const link = new PlaydateLink(games, 'boom-party', s => inputs.push(JSON.parse(s)), s => frames.push(JSON.parse(s)));
  link.toPlaydate(JSON.stringify({ t: 'joined', id: 4, code: 'ABC', token: 't' }));
  link.toPlaydate(JSON.stringify({ t: 'room', room: {
    phase: 'match', game: 'boom-party', matches: 1, settings: {}, players: [], seated: [4],
  } }));
  frames.length = 0;
  const view = (left: number, extra = {}) => link.toPlaydate(JSON.stringify({ t: 'view', n: 0, view: {
    phase: 'play', left, players: [], bombs: [], shots: [], lobs: [], events: [], ...extra,
  } }));
  for (let i = 0; i < 30; i++) view(180 - i / 30);
  assert.equal(frames.length, 10);
  assert.equal(inputs.length, 60);
  view(179);
  view(179, { map: { w: 2, h: 1, cells: [0, 1] } });
  view(179, { events: [{ e: 'boom', cells: [0, 1] }] });
  assert.equal(frames.at(-2).m, '01');
  assert.deepEqual(frames.at(-1).e, [[0, 0, 1]]);
});

test('what a Playdate says is read with suspicion', () => {
  assert.equal(readPlaydate('nope'), null);
  assert.equal(readPlaydate(JSON.stringify({ t: 'pick', game: 'x' })), null); // only what a Playdate may say
  assert.deepEqual(readPlaydate(JSON.stringify({ t: 'i', dx: 5, dy: -1, a: 1, b: true, c: -90, extra: 1 })),
    { t: 'i', dx: 0, dy: -1, a: false, b: true, c: 270 });
  assert.deepEqual(readPlaydate(JSON.stringify({ t: 'i', c: 'up' })), { t: 'i', dx: 0, dy: 0, a: false, b: false, c: null });
  assert.deepEqual(readPlaydate(JSON.stringify({ t: 'join', name: 7, code: 'abc' })), { t: 'join', name: '', code: 'abc', token: '', back: false });
});

test('the server holds a Playdate\'s controls down tick by tick, keeps a quick tap, and lets go when it goes quiet', () => {
  const said: any[] = [];
  let now = 0;
  const link = new PlaydateLink(games, 'boom-party', s => said.push(JSON.parse(s)), () => {}, () => now);
  const room = { phase: 'match', game: 'boom-party', settings: {}, host: 4, players: [], spectators: 0, matches: 2, result: null, music: [], clock: 0 };
  const view = () => link.toPlaydate(JSON.stringify({ t: 'v', n: 0 })); // out of step, so it is asked for again, but it is still a broadcast: 2 ticks
  link.toPlaydate(JSON.stringify({ t: 'joined', id: 4, code: 'ABC', token: 't', created: true }));
  link.toPlaydate(JSON.stringify({ t: 'room', room: { ...room, seated: [4] } }));
  const take = () => { const got = said.filter(m => m.t === 'input').map(m => m.data); said.length = 0; return got; };

  link.fromPlaydate(JSON.stringify({ t: 'i', dx: 1, dy: 0, a: false, b: false, c: 90 }));
  view(); view();
  assert.deepEqual(take(), [1, 2, 3, 4].map(seq => ({ seq, dx: 1, dy: 0, a: false, f: false, aim: 0 })));
  // A tap of A that is over before the next tick still drops a bomb, for one tick.
  link.fromPlaydate(JSON.stringify({ t: 'i', dx: 1, dy: 0, a: true, b: false, c: 90 }));
  link.fromPlaydate(JSON.stringify({ t: 'i', dx: 1, dy: 0, a: false, b: false, c: 90 }));
  view();
  assert.deepEqual(take().map(d => d.a), [true, false]);
  // Quiet for too long: it lets go, but keeps aiming where it did.
  now = LET_GO + 0.1;
  view();
  assert.deepEqual(take()[0], { seq: 7, dx: 0, dy: 0, a: false, f: false, aim: 0 });
  // Without a seat, it only watches.
  link.toPlaydate(JSON.stringify({ t: 'room', room: { ...room, seated: [5] } }));
  link.fromPlaydate(JSON.stringify({ t: 'i', dx: 1, dy: 0, a: true, b: false, c: null }));
  view();
  assert.equal(take().length, 0);
});
