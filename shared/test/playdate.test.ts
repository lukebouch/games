import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer, type AddressInfo } from 'node:net';
import WebSocket from 'ws';
import { MOST_TICKS, PlaydateLink, readPlaydate } from '../server/playdate.ts';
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
    const hold = setInterval(() => pd.say({ t: 'i', n: 2, dx: 1, dy: 0, a: false, b: false, c: null }), 33);
    try { await pd.next(m => m.t === 'f' && mine(m)[4] === 0, 3000); } finally { clearInterval(hold); }

    // The browser plays the same match.
    const views = browser.got.filter(m => m.t === 'view' || m.t === 'v');
    assert.ok(views.length > 10);
  } finally { child.kill(); }
});

test('what a Playdate says is read with suspicion', () => {
  assert.equal(readPlaydate('nope'), null);
  assert.equal(readPlaydate(JSON.stringify({ t: 'pick', game: 'x' })), null); // only what a Playdate may say
  assert.deepEqual(readPlaydate(JSON.stringify({ t: 'i', n: 99, dx: 5, dy: -1, a: 1, b: true, c: -90, extra: 1 })),
    { t: 'i', n: MOST_TICKS, dx: 0, dy: -1, a: false, b: true, c: 270 });
  assert.deepEqual(readPlaydate(JSON.stringify({ t: 'i', n: 0.5, c: 'up' })), { t: 'i', n: 1, dx: 0, dy: 0, a: false, b: false, c: null });
  assert.deepEqual(readPlaydate(JSON.stringify({ t: 'join', name: 7, code: 'abc' })), { t: 'join', name: '', code: 'abc', token: '' });
});

test('a Playdate control stands for as many ticks as it says, as the room takes one a tick', () => {
  const said: any[] = [];
  const link = new PlaydateLink(games, 'boom-party', s => said.push(JSON.parse(s)), () => {});
  link.toPlaydate(JSON.stringify({ t: 'joined', id: 4, code: 'ABC', token: 't', created: true }));
  const room = { phase: 'match', game: 'boom-party', settings: {}, host: 4, players: [], spectators: 0, matches: 2, result: null, music: [], clock: 0 };
  link.toPlaydate(JSON.stringify({ t: 'room', room: { ...room, seated: [4] } }));
  link.fromPlaydate(JSON.stringify({ t: 'i', n: 3, dx: 1, dy: 0, a: true, b: false, c: 90 }));
  assert.deepEqual(said, [1, 2, 3].map(seq => ({ t: 'input', match: 2, data: { seq, dx: 1, dy: 0, a: true, f: false, aim: 0 } })));
  // Without a seat, it only watches.
  link.toPlaydate(JSON.stringify({ t: 'room', room: { ...room, seated: [5] } }));
  link.fromPlaydate(JSON.stringify({ t: 'i', n: 1, dx: 1, dy: 0, a: true, b: false, c: null }));
  assert.equal(said.length, 3);
});
