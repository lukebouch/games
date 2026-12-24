import { randomInt, randomUUID } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import { WebSocketServer, type WebSocket } from 'ws';
import { QUICK, CODE, MAX_SIGNAL, MAX_SPECTATORS, TICK, TV_CODE, type ServerMsg } from '../protocol.ts';
import { games } from '../../games/server.ts';
import { OFF } from '../../games/shelf.ts';
import { clock } from './music.ts';
import { Room, type Keep, type Player, type Spectator } from './room.ts';
import { fullest } from './quick.ts';
import { LIMITS, Window, visitor } from './limits.ts';
import { read } from './messages.ts';
import { buildOf, web } from './web.ts';
import { errorOf, logger, who } from './log.ts';
import { Journals } from './journals.ts';
import { signedInAs } from './admin.ts';
import { DeployFeed } from './deploy.ts';
import { join } from 'node:path';
import { keepRooms, takeRooms } from './restart.ts';
import { Relays } from './relay.ts';
import { Traffic } from './traffic.ts';
import { Monitor } from './monitor.ts';

// Written down before the process goes. Docker starts it again.
for (const on of ['uncaughtException', 'unhandledRejection'] as const) process.on(on, e => { log('error', 'crash', { on, ...errorOf(e) }); process.exit(1); });

const port = Number(process.env.PORT ?? 3000);
const rooms = new Map<string, Room>();
const traffic = process.env.ADMIN_PASSWORD ? new Traffic() : undefined;
const build = buildOf();
const monitor = traffic && new Monitor(rooms, traffic, build);
if (monitor) setInterval(() => monitor.sample(), 1000);
const log = logger({ dir: process.env.LOG_DIR || undefined, pretty: !!process.stdout.isTTY, notice: monitor?.notice });
/** Matches' journals go beside the logs, or with none only stay in memory for a while. */
const journals = new Journals(process.env.LOG_DIR ? join(process.env.LOG_DIR, 'journals') : undefined, e => log('error', 'journal.failed', errorOf(e)));
const keep: Keep = (game, text, room, reason) => journals.keep(game, text, monitor?.archive(room, reason));
/** Where the rooms open when the server stops are kept for the next one, which opens them again. */
const kept = process.env.LOG_DIR ? join(process.env.LOG_DIR, 'rooms.json') : undefined;
const playable = () => games.filter(g => !OFF.includes(g.info.id));
function register(room: Room) {
  rooms.set(room.code, room);
  monitor?.follow(room);
}
if (kept) for (const saved of takeRooms(kept)) {
  try { register(Room.restore(saved, playable(), undefined, log, keep)); }
  catch (e) { log('error', 'room.restore.failed', { room: saved.code, ...errorOf(e) }); }
}
// Without a key, voice calls only work between browsers that can reach each other.
const { TURN_KEY_ID, TURN_KEY_API_TOKEN } = process.env;
if (TURN_KEY_ID && TURN_KEY_API_TOKEN) {
  const relays = new Relays(TURN_KEY_ID, TURN_KEY_API_TOKEN, {
    ready: () => { log('info', 'relay.ready'); for (const r of rooms.values()) r.relayed(); },
    failed: e => log('error', 'relay.failed', errorOf(e)),
  });
  Room.relay = () => relays.current;
  void relays.renew();
}
const deploys = new DeployFeed(process.env.LOG_DIR ? join(process.env.LOG_DIR, 'deploy.json') : undefined, build);
const paused = 'New rooms are paused for an update. Join an existing room or try again shortly.';
const http = await web(undefined, () => ({ rooms: rooms.size, players: sockets.size, forceId: deploys.forceId, draining: deploys.draining || undefined }), e => log('error', 'http.failed', errorOf(e)), id => journals.read(id),
  // The admin page is there only with a password to sign in with.
  monitor && process.env.ADMIN_PASSWORD ? {
    apply: id => deploys.apply(id), password: process.env.ADMIN_PASSWORD, games: games.map(g => ({ id: g.info.id, name: g.info.name })),
    monitor, rooms: () => monitor.summaries(), visitor,
    list: () => journals.list(), version: () => journals.version,
    read: id => journals.read(id, true), details: id => journals.details(id),
    makeHost: (code, id, instance) => {
      const r = rooms.get(code), done = !!r && (!instance || instance === monitor.instance(r)) && r.makeHost(id);
      if (done) log('info', 'room.host', { ...r.facts(), by: 'admin' });
      return done;
    },
  } : undefined, (req, res) => deploys.listen(req, res),
  () => [...rooms.values()].reduce((n, r) => n + (r.playlist ? r.population : 0), 0),
  (id, cancel) => deploys.drain(id, cancel));

const creator = new Map<Room, string>();
const online = new Map<string, number>();
const connects = new Window(LIMITS.connectsPerMin, 60_000);
const creates = new Window(LIMITS.createsPer10Min, 600_000);
const badCodes = new Window(LIMITS.badCodesPerMin, 60_000);
setInterval(() => { connects.sweep(); creates.sweep(); badCodes.sweep(); }, 60_000);
const sockets = new Map<Player, WebSocket>();
const transfers = new WeakMap<Player, (target: Room) => void>();
/** Would-be spectators of rooms nobody has created yet, by code. Each is called once its room is. */
const waiting = new Map<string, Set<(r: Room) => void>>();
const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I mix-ups
function newCode(): string {
  for (;;) {
    const c = Array.from({ length: 3 }, () => letters[randomInt(letters.length)]).join('');
    if (!rooms.has(c)) return c;
  }
}
/** TVs that are connected, by their code. Whoever has the `key` a code was given with can have it back. `show` puts a room on it. */
const screens = new Map<string, { key: string; ws: WebSocket; show: (r: Room) => string | null }>();
function newTv(): string {
  for (;;) {
    const c = Array.from({ length: 4 }, () => letters[randomInt(24)]).join(''); // letters only
    if (!screens.has(c)) return c;
  }
}

/** Closes a room whose game broke, so the others carry on. */
function shut(r: Room, why: unknown) {
  log('error', 'room.crash', { ...r.facts(), ...errorOf(why) });
  if (monitor) r.abandoned('Room crashed');
  if (rooms.get(r.code) === r) rooms.delete(r.code);
  creator.delete(r);
  traffic?.close(r);
  for (const s of r.spectators) s.close();
  for (const p of r.players) {
    const ws = sockets.get(p);
    sockets.delete(p); // first, so closing doesn't call back into the broken room
    ws?.close(1011);
  }
}

const MOST = 1024; // only what sets up a call may be longer
/** Bytes waiting to go out to a browser beyond which it is sent no views, and beyond which it is let go. */
const SLOW = 16_384, MOST_BUFFERED = 1 << 20;
/** How long a connection may stay slow before it is let go. The browser comes back in on a new one. */
const STUCK_MS = 15_000;
const wss = new WebSocketServer({ server: http, maxPayload: MAX_SIGNAL + MOST });
wss.shouldHandle = req => {
  const path = req.url?.split('?')[0];
  return path === '/ws' || path === '/'; // Pages loaded before the switch reconnect at /.
};
wss.on('connection', (ws, req) => {
  const ip = visitor(req), open = online.get(ip) ?? 0, admin = signedInAs(process.env.ADMIN_PASSWORD, req), ua = String(req.headers['user-agent'] ?? '').slice(0, 200);
  const refuse = (text: string) => {
    log('warn', 'refused', { why: text, who: who(ip) });
    ws.on('error', () => ws.terminate());
    ws.send(JSON.stringify({ t: 'error', text })); ws.close(1013);
    setTimeout(() => ws.terminate(), 2000);
  };
  if (wss.clients.size > LIMITS.connections) return refuse('The server is full. Try again soon.');
  if (open >= LIMITS.perIp || !connects.take(ip)) return refuse('Too many connections from your network. Try again in a minute.');
  online.set(ip, open + 1);
  // Sockets that never join a room don't get to hold a slot.
  const joinBy = setTimeout(() => { if (!me && !spectator && !unwait && !tv) ws.terminate(); }, 10_000);
  let room: Room | undefined, me: Player | undefined, spectator: Spectator | undefined, unwait: (() => void) | undefined, budget = 200, signals = 100_000, alive = true;
  /** What was being read, for when it goes wrong. Reports are only taken so often. */
  const reported = new Set<number>();
  let doing = '', reports = 40;
  /** This socket's code, if it is a TV. A TV never waits for a room: it shows its code until it is given one. */
  let tv = '';
  const refill = setInterval(() => { budget = 200; signals = Math.min(100_000, signals + 20_000); }, 1000);
  const beat = setInterval(() => { if (!alive) ws.terminate(); alive = false; traffic?.ping(ws); ws.ping(); }, 10000);
  const send = (s: string, queued = traffic ? ws.bufferedAmount : 0) => { ws.send(s); traffic?.sent(ws, s, queued > SLOW); };
  const fail = (text: string) => send(JSON.stringify({ t: 'error', text }));
  ws.on('pong', () => { alive = true; traffic?.pong(ws); });
  ws.on('error', () => ws.terminate());
  ws.on('close', () => {
    clearTimeout(joinBy);
    traffic?.leave(ws, true);
    const left = online.get(ip)! - 1;
    if (left) online.set(ip, left); else online.delete(ip);
    clearInterval(refill); clearInterval(beat);
    unwait?.();
    if (spectator) room!.unwatch(spectator);
    if (screens.get(tv)?.ws === ws) screens.delete(tv);
    if (me && sockets.get(me) === ws) {
      sockets.delete(me);
      try { room!.leave(me); } catch (e) { shut(room!, e); }
    }
  });
  ws.on('message', data => {
    // One visitor's bad message must never take the server down for everyone.
    try {
      // Count a join with the room it entered and a leave with the room it left.
      const joined = me || spectator;
      if (joined) traffic?.received(ws, data);
      receive(String(data));
      if (!joined) traffic?.received(ws, data);
    } catch (e) { log('error', 'message.failed', { msg: doing, ...(me && { player: me.id }), ...(room ? room.facts() : {}), ...errorOf(e) }); ws.terminate(); }
  });
  // A connection that stalls for a moment is sent no views until it drains (see Room), rather than dropped: the rest is
  // small. Only one that has been stuck for long, or holds more than anyone should, goes, as no browser is reading it.
  let stuck = 0;
  const slow = () => {
    if (ws.bufferedAmount <= SLOW) return false;
    traffic?.blocked(ws);
    return true;
  };
  const deliver = (s: string) => {
    const queued = ws.bufferedAmount;
    if (queued < SLOW) stuck = 0;
    else if (!stuck) stuck = Date.now();
    if (queued > MOST_BUFFERED || (stuck && Date.now() - stuck > STUCK_MS)) return ws.terminate();
    send(s, queued);
  };
  const wait = (code: string) => {
    const queue = waiting.get(code) ?? new Set();
    if (queue.size >= MAX_SPECTATORS) return fail('That room has too many spectators.');
    const ready = (r: Room) => { unwait = undefined; const no = watch(r); if (no) fail(no); };
    unwait = () => { queue.delete(ready); if (!queue.size && waiting.get(code) === queue) waiting.delete(code); };
    waiting.set(code, queue.add(ready));
    deliver(JSON.stringify({ t: 'waiting', code, build } satisfies ServerMsg));
  };
  const idle = () => deliver(JSON.stringify({ t: 'tv', tv, build } satisfies ServerMsg));
  /** Why they can't watch it, if they can't. */
  const watch = (found: Room): string | null => {
    // When the room closes, they wait on the same socket for the next one with its code. A TV goes back to showing its code.
    const close = () => { room = spectator = undefined; if (ws.readyState === ws.OPEN) { if (tv) idle(); else wait(found.code); } };
    const s: Spectator = { send: deliver, close, slow }, no = found.watch(s);
    if (no) return no;
    room = found; spectator = s;
    traffic?.join(ws, room);
    deliver(JSON.stringify({ t: 'watching', code: found.code, build } satisfies ServerMsg));
    return null;
  };
  /** Moves a TV to another room, leaving the one it showed only once it is in. */
  const show = (r: Room) => {
    if (r === room) return null;
    const was = room, seen = spectator, no = watch(r);
    if (!no && seen) was!.unwatch(seen);
    return no;
  };
  function quick(target: Room, token: string = randomUUID()) {
    const p = target.join('', token, deliver, slow);
    if (typeof p === 'string') return fail(p);
    const old = sockets.get(p);
    room = target; me = p;
    sockets.set(p, ws);
    traffic?.join(ws, room, p);
    old?.close(4001, 'opened in another tab');
    transfers.set(p, next => {
      sockets.delete(p);
      traffic?.leave(ws);
      target.leave(p, true);
      reported.clear();
      quick(next);
    });
    deliver(JSON.stringify({ t: 'joined', id: p.id, code: QUICK, token, created: false, build } satisfies ServerMsg));
  }
  const receive = (data: string) => {
    if (--budget < 0) { ws.close(4002, 'too many messages'); return; }
    const m = read(data);
    if (data.length > MOST && m?.t !== 'signal') { ws.close(1009); return; }
    if (!m) return;
    doing = m.t;
    if (m.t === 'leave') traffic?.leave(ws);
    if (m.t === 'report') {
      if (--reports < 0) return;
      const { what, where, text, stack, build: page, detail } = m;
      return log(what === 'voice' ? (detail?.outcome === 'connected' ? 'info' : 'warn') : 'error', what === 'voice' ? 'voice' : 'client.error',
        { where, text, ...(me && { player: me.id }), ...(stack && { stack }), ...(detail && { detail }), page, ...(page !== build && { stale: true }), ...(room ? room.facts() : {}), who: who(ip), ua });
    }
    // Also how a browser knows it is still connected, so whoever is waiting for a room is answered too.
    if (m.t === 'sync' && (spectator || tv || unwait || (me && sockets.get(me) === ws))) send(JSON.stringify({ t: 'sync', at: m.at, clock: clock() } satisfies ServerMsg));
    else if (m.t === 'resync') { traffic?.resync(ws); if (spectator) room!.resync(spectator); else if (me && room && sockets.get(me) === ws) room.resync(me); }
    else if (tv) { if (m.t === 'leave') { if (spectator) room!.unwatch(spectator); room = spectator = undefined; idle(); } } // only players say what a TV shows
    else if (spectator || unwait) { if (m.t === 'leave') ws.close(); } // anything else is for players
    else if (m.t === 'tv' && !me) {
      const had = screens.get(m.tv);
      // Its code back, unless another TV has it now. Another tab with the same one gives it up.
      tv = m.key && TV_CODE.test(m.tv) && (!had || had.key === m.key) ? m.tv : newTv();
      screens.set(tv, { key: m.key, ws, show });
      idle();
      // Back after reconnecting, to the room it was showing, if that is still open.
      if (!m.code || !CODE.test(m.code) || badCodes.full(ip)) return;
      const found = rooms.get(m.code);
      if (!found) { badCodes.take(ip); return; }
      const no = watch(found);
      if (no) fail(no);
    } else if (m.t === 'watch' && !me) {
      const { code } = m;
      if (!CODE.test(code)) return fail('Room codes are 3 letters or numbers.');
      if (badCodes.full(ip)) return fail('Too many tries. Try again in a minute.');
      const found = rooms.get(code);
      if (found) { const no = watch(found); if (no) fail(no); return; }
      badCodes.take(ip); // waiting also tells them nobody is using it
      wait(code);
    } else if (m.t === 'quick' && !me) {
      const game = playable().find(g => g.info.id === 'paintball' && g.playlist);
      if (!game) return fail('Quick Play is unavailable right now.');
      const back = m.token && [...rooms.values()].find(r => r.playlist && r.players.some(p => p.token === m.token && p.gone !== Infinity));
      if (back) return quick(back, m.token);
      let target = fullest(rooms.values(), game.info.id);
      if (!target) {
        if (deploys.draining) return fail(paused);
        if (rooms.size >= 200) return fail('The server is full. Try again soon.');
        if (!creates.take(ip)) return fail('Too many new matches. Try again in a few minutes.');
        // Outside the code alphabet, so no invitation, spectator or TV can address it.
        target = Room.quick('quick-' + randomUUID(), game, log, monitor ? keep : undefined);
        register(target);
      }
      quick(target);
    } else if (m.t === 'join' && !me) {
      const { name } = m;
      let { code } = m, created = false;
      if (!name) return fail('Enter a name first.');
      if (code && !CODE.test(code)) return fail('Room codes are 3 letters or numbers.');
      if (badCodes.full(ip)) return fail('Too many tries. Try again in a minute.');
      // An unused code starts a new room, so refused ones count as guesses at other people's codes.
      if (!rooms.has(code)) {
        const no = (text: string) => { if (code) badCodes.take(ip); fail(text); log('warn', 'refused', { why: text, who: who(ip) }); };
        if (m.back) return no('That room has closed.');
        if (deploys.draining) return no(paused);
        if (rooms.size >= 200) return no('The server is full. Try again soon.');
        if ([...creator.values()].filter(v => v === ip).length >= LIMITS.openRoomsPerIp) return no('Your network has too many open rooms. Close one, or wait a minute.');
        if (!creates.take(ip)) return no('Too many new rooms. Try again in a few minutes.');
        code ||= newCode();
        const made = new Room(code, playable(), undefined, log, keep);
        register(made); creator.set(made, ip);
        created = true;
        log('info', 'room.open', { room: code, who: who(ip), rooms: rooms.size });
      }
      room = rooms.get(code)!;
      const token = m.token || randomUUID();
      const r = room.join(name, token, deliver, slow, m.back === true);
      if (typeof r === 'string') return fail(r);
      const old = sockets.get(r);
      me = r; sockets.set(me, ws); me.admin = admin; me.ua = ua;
      traffic?.join(ws, room, me);
      old?.close(4001, 'opened in another tab');
      send(JSON.stringify({ t: 'joined', id: me.id, code, token, created, build, ...(admin && { admin: true as const }) } satisfies ServerMsg));
      if (created) {
        const queue = waiting.get(code);
        waiting.delete(code);
        for (const ready of queue ?? []) ready(room);
      }
    } else if (me && room && sockets.get(me) === ws) {
      if (room.playlist && m.t === 'flag') {
        if (m.match !== room.matches || me.id === m.id || reported.has(m.id) || reported.size >= 10) return;
        const player = room.players.find(p => p.id === m.id);
        if (!player) return;
        reported.add(player.id);
        log('warn', 'quick.report', { ...room.facts(), by: me.id, player: player.id, reason: m.reason, who: who(ip) });
        return;
      }
      if (room.playlist && m.t !== 'input' && m.t !== 'leave' && !(monitor && (m.t === 'fps' || m.t === 'device'))) return;
      if (m.t === 'start') room.start(me);
      else if (m.t === 'pick') room.pick(me, m.game, m.settings);
      else if (m.t === 'set') room.configure(me, m.key, m.value);
      else if (m.t === 'reset') room.reset(me);
      else if (m.t === 'setup') room.toSetup(me);
      else if (m.t === 'host') room.handOver(me, m.id);
      else if (m.t === 'call') room.call(me, m.on, m.muted);
      else if (m.t === 'answer') room.answer(me, m.id, m.yes);
      // So that nobody can flood someone else off the server.
      else if (m.t === 'signal') { if ((signals -= m.data.length) >= 0) room.signal(me, m.to, m.call, m.mine, m.data); else signals = 0; }
      else if (m.t === 'fps') room.fps(me, m.match, m);
      else if (m.t === 'device') room.device(me, m.match, m);
      else if (m.t === 'input') { traffic?.input(ws); room.input(me, m.match, m.data); }
      else if (m.t === 'cast') {
        const say = (text: string) => send(JSON.stringify({ t: 'cast', text } satisfies ServerMsg));
        if (!TV_CODE.test(m.tv)) return say('A TV’s code is 4 letters.');
        if (badCodes.full(ip)) return say('Too many tries. Try again in a minute.');
        const screen = screens.get(m.tv);
        if (!screen) { badCodes.take(ip); return say(`No TV has the code ${m.tv}. Open /tv on the TV to see its code.`); }
        say(screen.show(room) ?? `The TV ${m.tv} is showing this room.`);
      }
      else if (m.t === 'leave') { sockets.delete(me); room.leave(me, true); me = undefined; ws.close(); }
    }
  };
});

let last = performance.now(), owed = 0;
const simulation = setInterval(() => {
  const now = performance.now();
  owed = Math.min(0.1, owed + (now - last) / 1000);
  last = now;
  for (; owed >= TICK; owed -= TICK, traffic?.nextTick()) {
    const started = monitor ? performance.now() : 0;
    for (const r of rooms.values()) {
      const before = monitor ? performance.now() : 0;
      try {
        if (r.playlist) {
          for (const p of r.players) if (p.connected && r.idle(p)) {
            const ws = sockets.get(p);
            sockets.delete(p);
            if (ws) traffic?.leave(ws);
            r.leave(p, true);
            ws?.close(4003, 'inactive');
          }
          // Only move a whole group between matches. Never split one up or interrupt play.
          if (r.rotating && r.population && r.population === r.players.length) {
            const target = fullest(rooms.values(), r.game!.info.id, r);
            if (target) for (const p of r.players) transfers.get(p)?.(target);
          }
        }
        r.tick();
      } catch (e) { shut(r, e); continue; }
      monitor?.roomStep(r, performance.now() - before);
      if (r.playlist ? !r.players.length : r.empty > 60) {
        if (monitor) r.abandoned('Everyone left');
        rooms.delete(r.code); creator.delete(r); traffic?.close(r);
        for (const s of r.spectators) s.close();
        log('info', 'room.close', { ...r.facts(), rooms: rooms.size });
      }
    }
    monitor?.step(performance.now() - started);
  }
}, 4);

// Docker stops it this way, as when an update is applied. Its rooms are kept for the server that comes next, and every
// browser is told the server is restarting (1012), so it waits for it to be back and then comes back into its room.
let stopping = false;
process.on('SIGTERM', () => {
  if (stopping) return;
  stopping = true;
  clearInterval(simulation);
  if (kept && monitor) for (const r of rooms.values()) r.abandoned('Server restart');
  if (kept) try {
    const open = [...rooms.values()].filter(r => !r.playlist).map(r => r.save()).filter(r => r.players.length);
    keepRooms(kept, open);
    log('info', 'rooms.kept', { rooms: open.length });
  } catch (e) { log('error', 'rooms.keep.failed', errorOf(e)); }
  for (const ws of wss.clients) ws.close(1012, 'restarting');
  deploys.stop();
  // Give sockets a moment to close, and finish any journal written during the restart.
  const closed = new Promise<void>(resolve => { http.close(() => resolve()); setTimeout(resolve, 500); });
  setTimeout(() => process.exit(1), 5000).unref();
  void Promise.all([closed, journals.flush()]).then(() => process.exit(0));
});

http.listen(port, () => {
  log('info', 'server.start', { port, build, logs: process.env.LOG_DIR ?? null, admin: !!process.env.ADMIN_PASSWORD, relay: !!(TURN_KEY_ID && TURN_KEY_API_TOKEN), ...(rooms.size && { restored: rooms.size }) });
  if (!process.stdout.isTTY) return;
  console.log(`Games: http://localhost:${port}`);
  for (const a of Object.values(networkInterfaces()).flat()) if (a?.family === 'IPv4' && !a.internal) console.log(`  on network: http://${a.address}:${port}`);
});
