import { randomInt, randomUUID } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import { WebSocketServer, type WebSocket } from 'ws';
import { INACTIVE, PROTOCOL, compatible, QUICK, CODE, MAX_SIGNAL, TICK, TV_CODE, type ServerMsg } from '../protocol.ts';
import { games } from '../../games/server.ts';
import { OFF } from '../../games/shelf.ts';
import { clock } from './music.ts';
import { Room, type Keep, type Player, type Spectator } from './room.ts';
import { RoomManager } from './rooms.ts';
import { fullest } from './quick.ts';
import { LIMITS, Window, visitor } from './limits.ts';
import { read } from './messages.ts';
import { DIST, web } from './web.ts';
import { Site } from './site.ts';
import { errorOf, logger, who } from './log.ts';
import { Journals } from './journals.ts';
import { signedInAs } from './admin.ts';
import { DeployFeed } from './deploy.ts';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { keepRooms, takeRooms } from './restart.ts';
import { Relays } from './relay.ts';
import { Traffic } from './traffic.ts';
import { Monitor } from './monitor.ts';

// Written down before the process goes. Docker starts it again.
for (const on of ['uncaughtException', 'unhandledRejection'] as const)
  process.on(on, e => {
    log('error', 'crash', { on, ...errorOf(e) });
    process.exit(1);
  });

const port = Number(process.env.PORT ?? 3000);
const traffic = process.env.ADMIN_PASSWORD ? new Traffic() : undefined;
let monitor: Monitor | undefined;
const log = logger({
  dir: process.env.LOG_DIR || undefined,
  pretty: !!process.stdout.isTTY,
  notice: (...args) => monitor?.notice(...args),
});
/** DIST_DIR is only for tests. */
const site = new Site(
  process.env.DIST_DIR ? pathToFileURL(process.env.DIST_DIR + '/') : DIST,
  process.env.RELEASES_DIR,
  e => log('error', 'release.failed', errorOf(e)),
);
/** Matches' journals go beside the logs, or with none only stay in memory for a while. */
const journals = new Journals(process.env.LOG_DIR ? join(process.env.LOG_DIR, 'journals') : undefined, e =>
  log('error', 'journal.failed', errorOf(e)),
);
const keep: Keep = (game, text, room, reason) => journals.keep(game, text, monitor?.archive(room, reason));
/** Where the rooms open when the server stops are kept for the next one, which opens them again. */
const kept = process.env.LOG_DIR ? join(process.env.LOG_DIR, 'rooms.json') : undefined;
const playable = () => games.filter(g => !OFF.includes(g.info.id));
const deploys = new DeployFeed(
  process.env.LOG_DIR ? join(process.env.LOG_DIR, 'deploy.json') : undefined,
  () => site.build,
);
// A new page goes live here, with every connection and match left as it is.
setInterval(async () => {
  const from = site.build;
  if (!(await site.look())) return;
  log('info', 'release.live', { build: site.build, from });
  void deploys.look();
}, 1000);
const rooms = new RoomManager({
  playable,
  log,
  keep,
  draining: () => deploys.draining,
  monitoring: traffic && { follow: room => monitor?.follow(room), close: room => traffic.close(room) },
});
monitor = traffic && new Monitor(rooms, traffic, () => ({ build: site.build, serverBuild: site.server }));
if (monitor) setInterval(() => monitor.sample(), 1000);
if (kept) rooms.restore(takeRooms(kept));
// Without a key, voice calls only work between browsers that can reach each other.
const { TURN_KEY_ID, TURN_KEY_API_TOKEN } = process.env;
if (TURN_KEY_ID && TURN_KEY_API_TOKEN) {
  const relays = new Relays(TURN_KEY_ID, TURN_KEY_API_TOKEN, {
    ready: () => {
      log('info', 'relay.ready');
      for (const r of rooms.values()) r.relayed();
    },
    failed: e => log('error', 'relay.failed', errorOf(e)),
  });
  Room.relay = () => relays.current;
  void relays.renew();
}
const http = await web(
  site,
  () => ({
    rooms: rooms.size,
    players: sockets.size,
    build: site.build,
    server: site.server,
    protocol: PROTOCOL,
    forceId: deploys.forceId,
    draining: deploys.draining || undefined,
  }),
  e => log('error', 'http.failed', errorOf(e)),
  id => journals.read(id),
  // The admin page is there only with a password to sign in with.
  monitor && process.env.ADMIN_PASSWORD
    ? {
        apply: id => deploys.apply(id),
        password: process.env.ADMIN_PASSWORD,
        games: games.map(g => ({ id: g.info.id, name: g.info.name })),
        monitor,
        rooms: () => monitor.summaries(),
        visitor,
        list: () => journals.list(),
        version: () => journals.version,
        read: id => journals.read(id, true),
        details: id => journals.details(id),
        makeHost: (code, id, instance) => {
          const r = rooms.get(code);
          const done = !!r && (!instance || instance === monitor.instance(r)) && r.makeHost(id);
          if (done) log('info', 'room.host', { ...r.facts(), by: 'admin' });
          return done;
        },
      }
    : undefined,
  (req, res) => deploys.listen(req, res),
  () => rooms.quickPlayers,
  (id, cancel) => deploys.drain(id, cancel),
);

const online = new Map<string, number>();
const connects = new Window(LIMITS.connectsPerMin, 60_000);
const badCodes = new Window(LIMITS.badCodesPerMin, 60_000);
setInterval(() => {
  connects.sweep();
  rooms.sweep();
  badCodes.sweep();
}, 60_000);
const sockets = new Map<Player, WebSocket>();
const transfers = new WeakMap<Player, (target: Room) => void>();
/**
 * TVs that are connected, by their code. Whoever has the `key` a code was given with can have it back. `show` puts a
 * room on it.
 */
const screens = new Map<string, { key: string; ws: WebSocket; show: (r: Room) => string | null }>();
function newTv(): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  for (;;) {
    const c = Array.from({ length: 4 }, () => letters[randomInt(letters.length)]).join(''); // letters only
    if (!screens.has(c)) return c;
  }
}

/** Closes a room whose game broke, so the others carry on. */
function shut(r: Room, why: unknown) {
  rooms.crash(r, why);
  for (const p of r.players) {
    const ws = sockets.get(p);
    sockets.delete(p); // first, so closing doesn't call back into the broken room
    ws?.close(1011);
  }
}

const MOST = 1024; // only what sets up a call may be longer
/** Bytes waiting to go out to a browser beyond which it is sent no views, and beyond which it is let go. */
const SLOW = 16_384;
const MOST_BUFFERED = 1 << 20;
/** How long a connection may stay slow before it is let go. The browser comes back in on a new one. */
const STUCK_MS = 15_000;
const wss = new WebSocketServer({ server: http, maxPayload: MAX_SIGNAL + MOST });
wss.shouldHandle = req => {
  const path = req.url?.split('?')[0];
  return path === '/ws' || path === '/'; // Pages loaded before the switch reconnect at /.
};
wss.on('connection', (ws, req) => {
  const ip = visitor(req);
  const open = online.get(ip) ?? 0;
  const admin = signedInAs(process.env.ADMIN_PASSWORD, req);
  const ua = String(req.headers['user-agent'] ?? '').slice(0, 200);
  const refuse = (text: string) => {
    log('warn', 'refused', { why: text, who: who(ip) });
    ws.on('error', () => ws.terminate());
    ws.send(JSON.stringify({ t: 'error', text }));
    ws.close(1013);
    setTimeout(() => ws.terminate(), 2000);
  };
  if (wss.clients.size > LIMITS.connections) return refuse('The server is full. Try again soon.');
  if (open >= LIMITS.perIp || !connects.take(ip))
    return refuse('Too many connections from your network. Try again in a minute.');
  online.set(ip, open + 1);
  // Sockets that never join a room don't get to hold a slot.
  const joinBy = setTimeout(() => {
    if (!me && !spectator && !unwait && !tv) ws.terminate();
  }, 10_000);
  let room: Room | undefined;
  let me: Player | undefined;
  let spectator: Spectator | undefined;
  let unwait: (() => void) | undefined;
  let budget = 200;
  let signals = 100_000;
  let alive = true;
  /** What was being read, for when it goes wrong. Reports are only taken so often. */
  const reported = new Set<number>();
  let doing = '';
  let reports = 40;
  /** This socket's code, if it is a TV. A TV never waits for a room: it shows its code until it is given one. */
  let tv = '';
  const refill = setInterval(() => {
    budget = 200;
    signals = Math.min(100_000, signals + 20_000);
  }, 1000);
  const beat = setInterval(() => {
    if (!alive) ws.terminate();
    alive = false;
    traffic?.ping(ws);
    ws.ping();
  }, 10000);
  const send = (s: string, queued = traffic ? ws.bufferedAmount : 0) => {
    ws.send(s);
    traffic?.sent(ws, s, queued > SLOW);
  };
  const fail = (text: string) => send(JSON.stringify({ t: 'error', text }));
  ws.on('pong', () => {
    alive = true;
    traffic?.pong(ws);
  });
  ws.on('error', () => ws.terminate());
  ws.on('close', () => {
    clearTimeout(joinBy);
    traffic?.leave(ws, true);
    const left = online.get(ip)! - 1;
    if (left) online.set(ip, left);
    else online.delete(ip);
    clearInterval(refill);
    clearInterval(beat);
    unwait?.();
    if (spectator) room!.unwatch(spectator);
    if (screens.get(tv)?.ws === ws) screens.delete(tv);
    if (me && sockets.get(me) === ws) {
      sockets.delete(me);
      try {
        room!.leave(me);
      } catch (e) {
        shut(room!, e);
      }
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
    } catch (e) {
      log('error', 'message.failed', {
        msg: doing,
        ...(me && { player: me.id }),
        ...(room ? room.facts() : {}),
        ...errorOf(e),
      });
      ws.terminate();
    }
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
    const cancel = rooms.wait(code, r => {
      unwait = undefined;
      const no = watch(r);
      if (no) fail(no);
    });
    if (typeof cancel === 'string') return fail(cancel);
    unwait = cancel;
    deliver(JSON.stringify({ t: 'waiting', code, protocol: PROTOCOL, build: site.build } satisfies ServerMsg));
  };
  const idle = () =>
    deliver(JSON.stringify({ t: 'tv', tv, protocol: PROTOCOL, build: site.build } satisfies ServerMsg));
  /** Why they can't watch it, if they can't. */
  const watch = (found: Room): string | null => {
    // When the room closes, they wait on the same socket for the next one with its code. A TV goes back to showing its
    // code.
    const close = () => {
      room = spectator = undefined;
      if (ws.readyState === ws.OPEN) {
        if (tv) idle();
        else wait(found.code);
      }
    };
    const s: Spectator = { send: deliver, close, slow };
    const no = found.watch(s);
    if (no) return no;
    room = found;
    spectator = s;
    traffic?.join(ws, room);
    deliver(
      JSON.stringify({ t: 'watching', code: found.code, protocol: PROTOCOL, build: site.build } satisfies ServerMsg),
    );
    return null;
  };
  /** Moves a TV to another room, leaving the one it showed only once it is in. */
  const show = (r: Room) => {
    if (r === room) return null;
    const was = room;
    const seen = spectator;
    const no = watch(r);
    if (!no && seen) was!.unwatch(seen);
    return no;
  };
  function quick(target: Room, token: string = randomUUID()) {
    const p = target.join('', token, deliver, slow);
    if (typeof p === 'string') return fail(p);
    const old = sockets.get(p);
    room = target;
    me = p;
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
    deliver(
      JSON.stringify({
        t: 'joined',
        id: p.id,
        code: QUICK,
        token,
        created: false,
        protocol: PROTOCOL,
        build: site.build,
      } satisfies ServerMsg),
    );
  }
  const receive = (data: string) => {
    if (--budget < 0) {
      ws.close(4002, 'too many messages');
      return;
    }
    const m = read(data);
    if (data.length > MOST && m?.t !== 'signal') {
      ws.close(1009);
      return;
    }
    if (!m) return;
    if (ws.readyState !== ws.OPEN) return;
    if ((m.t === 'join' || m.t === 'quick' || m.t === 'watch' || m.t === 'tv') && !compatible(m.protocol)) {
      send(
        JSON.stringify({
          t: 'error',
          text: 'Bonus Room needs an update. Reload the page to reconnect.',
          protocol: PROTOCOL,
          build: site.build,
        } satisfies ServerMsg),
      );
      ws.close(4004, 'incompatible protocol');
      return;
    }
    doing = m.t;
    if (m.t === 'leave') traffic?.leave(ws);
    if (m.t === 'report') {
      if (--reports < 0) return;
      const { what, where, text, stack, build: page, detail } = m;
      return log(
        what === 'voice' ? (detail?.outcome === 'connected' ? 'info' : 'warn') : 'error',
        what === 'voice' ? 'voice' : 'client.error',
        {
          where,
          text,
          ...(me && { player: me.id }),
          ...(stack && { stack }),
          ...(detail && { detail }),
          page,
          ...(page !== site.build && { stale: true }),
          ...(room ? room.facts() : {}),
          who: who(ip),
          ua,
        },
      );
    }
    // Also how a browser knows it is still connected, so whoever is waiting for a room is answered too.
    if (m.t === 'sync' && (spectator || tv || unwait || (me && sockets.get(me) === ws)))
      send(JSON.stringify({ t: 'sync', at: m.at, clock: clock() } satisfies ServerMsg));
    else if (m.t === 'resync') {
      traffic?.resync(ws);
      if (spectator) room!.resync(spectator);
      else if (me && room && sockets.get(me) === ws) room.resync(me);
    } else if (tv) {
      if (m.t === 'leave') {
        if (spectator) room!.unwatch(spectator);
        room = spectator = undefined;
        idle();
      }
    } // only players say what a TV shows
    else if (spectator || unwait) {
      if (m.t === 'leave') ws.close();
    } // anything else is for players
    else if (m.t === 'tv' && !me) {
      const had = screens.get(m.tv);
      // Its code back, unless another TV has it now. Another tab with the same one gives it up.
      tv = m.key && TV_CODE.test(m.tv) && (!had || had.key === m.key) ? m.tv : newTv();
      screens.set(tv, { key: m.key, ws, show });
      idle();
      // Back after reconnecting, to the room it was showing, if that is still open.
      if (!m.code || !CODE.test(m.code) || badCodes.full(ip)) return;
      const found = rooms.get(m.code);
      if (!found) {
        badCodes.take(ip);
        return;
      }
      const no = watch(found);
      if (no) fail(no);
    } else if (m.t === 'watch' && !me) {
      const { code } = m;
      if (!CODE.test(code)) return fail('Room codes are 3 letters or numbers.');
      if (badCodes.full(ip)) return fail('Too many tries. Try again in a minute.');
      const found = rooms.get(code);
      if (found) {
        const no = watch(found);
        if (no) fail(no);
        return;
      }
      badCodes.take(ip); // waiting also tells them nobody is using it
      wait(code);
    } else if (m.t === 'quick' && !me) {
      const target = rooms.quick(ip, m.token);
      if (typeof target === 'string') return fail(target);
      quick(target.room, target.token);
    } else if (m.t === 'join' && !me) {
      const { name } = m;
      if (!name) return fail('Enter a name first.');
      if (m.code && !CODE.test(m.code)) return fail('Room codes are 3 letters or numbers.');
      if (badCodes.full(ip)) return fail('Too many tries. Try again in a minute.');
      // An unused code starts a new room, so refused ones count as guesses at other people's codes.
      const result = rooms.joinOrCreate(m.code, ip, m.back);
      if (typeof result === 'string') {
        if (m.code) badCodes.take(ip);
        fail(result);
        log('warn', 'refused', { why: result, who: who(ip) });
        return;
      }
      room = result.room;
      const { created } = result;
      const { code } = room;
      const token = m.token || randomUUID();
      const r = room.join(name, token, deliver, slow, m.back === true);
      if (typeof r === 'string') return fail(r);
      const old = sockets.get(r);
      me = r;
      sockets.set(me, ws);
      me.admin = admin;
      me.ua = ua;
      traffic?.join(ws, room, me);
      old?.close(4001, 'opened in another tab');
      send(
        JSON.stringify({
          t: 'joined',
          id: me.id,
          code,
          token,
          created,
          protocol: PROTOCOL,
          build: site.build,
          ...(admin && { admin: true as const }),
        } satisfies ServerMsg),
      );
      if (created) rooms.ready(room);
    } else if (me && room && sockets.get(me) === ws) {
      if (room.playlist && m.t === 'flag') {
        if (m.match !== room.matches || me.id === m.id || reported.has(m.id) || reported.size >= 10) return;
        const player = room.players.find(p => p.id === m.id);
        if (!player) return;
        reported.add(player.id);
        log('warn', 'quick.report', { ...room.facts(), by: me.id, player: player.id, reason: m.reason, who: who(ip) });
        return;
      }
      if (
        room.playlist &&
        m.t !== 'input' &&
        m.t !== 'leave' &&
        !(monitor && (m.t === 'fps' || m.t === 'device' || m.t === 'bench'))
      )
        return;
      if (m.t === 'start') room.start(me);
      else if (m.t === 'pick') room.pick(me, m.game, m.settings);
      else if (m.t === 'set') room.configure(me, m.key, m.value);
      else if (m.t === 'setroom') room.configureRoom(me, m.key, m.value);
      else if (m.t === 'reset') room.reset(me);
      else if (m.t === 'setup') room.toSetup(me);
      else if (m.t === 'host') room.handOver(me, m.id);
      else if (m.t === 'call') room.call(me, m.on, m.muted);
      else if (m.t === 'answer') room.answer(me, m.id, m.yes);
      // So that nobody can flood someone else off the server.
      else if (m.t === 'signal') {
        if ((signals -= m.data.length) >= 0) room.signal(me, m.to, m.call, m.mine, m.data);
        else signals = 0;
      } else if (m.t === 'idle') room.idled(me, m.seconds);
      else if (m.t === 'fps') room.fps(me, m.match, m);
      else if (m.t === 'device') room.device(me, m.match, m);
      else if (m.t === 'tune') room.tune(me, m.id, m.o);
      else if (m.t === 'bench') room.bench(me, m.match, m.map, m.parts);
      else if (m.t === 'input') {
        traffic?.input(ws);
        room.input(me, m.match, m.data);
      } else if (m.t === 'cast') {
        const say = (text: string) => send(JSON.stringify({ t: 'cast', text } satisfies ServerMsg));
        if (!TV_CODE.test(m.tv)) return say('A TV’s code is 4 letters.');
        if (badCodes.full(ip)) return say('Too many tries. Try again in a minute.');
        const screen = screens.get(m.tv);
        if (!screen) {
          badCodes.take(ip);
          return say(`No TV has the code ${m.tv}. Open /tv on the TV to see its code.`);
        }
        say(screen.show(room) ?? `The TV ${m.tv} is showing this room.`);
      } else if (m.t === 'leave') {
        sockets.delete(me);
        room.leave(me, true);
        me = undefined;
        ws.close();
      }
    }
  };
});

let last = performance.now();
let owed = 0;
const simulation = setInterval(() => {
  const now = performance.now();
  owed = Math.min(0.1, owed + (now - last) / 1000);
  last = now;
  for (; owed >= TICK; owed -= TICK, traffic?.nextTick()) {
    const started = monitor ? performance.now() : 0;
    for (const r of rooms.values()) {
      const before = monitor ? performance.now() : 0;
      try {
        for (const p of r.players) {
          if (p.connected && r.idle(p)) {
            const ws = sockets.get(p);
            sockets.delete(p);
            if (ws) traffic?.leave(ws);
            r.leave(p, true);
            ws?.close(INACTIVE, 'inactive');
          }
        }
        if (r.playlist) {
          // Only move a whole group between matches. Never split one up or interrupt play.
          if (r.rotating && r.population && r.population === r.players.length) {
            const target = fullest(rooms.values(), r.game!.info.id, r);
            if (target) {
              for (const p of r.players) transfers.get(p)?.(target);
            }
          }
        }
        r.tick();
      } catch (e) {
        shut(r, e);
        continue;
      }
      monitor?.roomStep(r, performance.now() - before);
      rooms.closeIfEmpty(r);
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
  if (kept) {
    try {
      const open = rooms.save();
      keepRooms(kept, open);
      log('info', 'rooms.kept', { rooms: open.length });
    } catch (e) {
      log('error', 'rooms.keep.failed', errorOf(e));
    }
  }
  for (const ws of wss.clients) ws.close(1012, 'restarting');
  deploys.stop();
  // Give sockets a moment to close, and finish any journal written during the restart.
  const closed = new Promise<void>(resolve => {
    http.close(() => resolve());
    setTimeout(resolve, 500);
  });
  setTimeout(() => process.exit(1), 5000).unref();
  void Promise.all([closed, journals.flush()]).then(() => process.exit(0));
});

http.listen(port, () => {
  log('info', 'server.start', {
    port,
    build: site.build,
    server: site.server,
    logs: process.env.LOG_DIR ?? null,
    admin: !!process.env.ADMIN_PASSWORD,
    relay: !!(TURN_KEY_ID && TURN_KEY_API_TOKEN),
    ...(rooms.size && { restored: rooms.size }),
  });
  if (!process.stdout.isTTY) return;
  console.log(`Games: http://localhost:${port}`);
  for (const a of Object.values(networkInterfaces()).flat()) {
    if (a?.family === 'IPv4' && !a.internal) console.log(`  on network: http://${a.address}:${port}`);
  }
});
