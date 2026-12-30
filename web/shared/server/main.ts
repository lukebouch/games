import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { games } from '../../games/server.ts';
import { LOCKED, OFF } from '../../games/shelf.ts';
import { PROTOCOL, REMOVED, gameCodeOf } from '../protocol.ts';
import type { Admin } from './admin.ts';
import { Connections } from './connections.ts';
import { Coordinator } from './coordinator.ts';
import { DeployFeed } from './deploy.ts';
import { Journals } from './journals.ts';
import { visitor } from './limits.ts';
import { errorOf, logger } from './log.ts';
import { Monitor } from './monitor.ts';
import { Relays } from './relay.ts';
import { keepRooms, takeRooms } from './restart.ts';
import { Room } from './room.ts';
import { RoomManager, capacity } from './rooms.ts';
import { simulate } from './simulation.ts';
import { Site } from './site.ts';
import { Traffic } from './traffic.ts';
import { DIST, web } from './web.ts';

// Written down before the process goes. Docker starts it again.
for (const on of ['uncaughtException', 'unhandledRejection'] as const)
  process.on(on, e => {
    log('error', 'crash', { on, ...errorOf(e) });
    process.exit(1);
  });

/** `DIST_DIR` is only for tests. Without `ADMIN_PASSWORD` there is no admin page, and nothing is measured for one. */
const { ADMIN_PASSWORD, DIST_DIR, GAME_CODES, LOG_DIR, RELEASES_DIR, TURN_KEY_API_TOKEN, TURN_KEY_ID } = process.env;
/** Both, or this server keeps its own room codes (docs/cloudflare.md). */
const { COORDINATOR_KEY, COORDINATOR_URL } = process.env;
const port = Number(process.env.PORT ?? 3000);
const besideLogs = (name: string) => (LOG_DIR ? join(LOG_DIR, name) : undefined);

let monitor: Monitor | undefined;
const log = logger({
  dir: LOG_DIR || undefined,
  pretty: !!process.stdout.isTTY,
  notice: (...args) => monitor?.notice(...args),
});
const failed = (event: string) => (e: unknown) => log('error', event, errorOf(e));

const site = new Site(DIST_DIR ? pathToFileURL(DIST_DIR + '/') : DIST, RELEASES_DIR, failed('release.failed'));
/** Matches' journals go beside the logs, or with none only stay in memory for a while. */
const journals = new Journals(besideLogs('journals'), failed('journal.failed'));
const deploys = new DeployFeed(besideLogs('deploy.json'), () => site.build);
// A new page goes live here, with every connection and match left as it is.
setInterval(async () => {
  const from = site.build;
  if (!(await site.look())) return;
  log('info', 'release.live', { build: site.build, from });
  void deploys.look();
}, 1000);

const traffic = ADMIN_PASSWORD ? new Traffic() : undefined;
const playable = games.filter(g => !OFF.includes(g.info.id));
const coordinator =
  COORDINATOR_URL && COORDINATOR_KEY
    ? new Coordinator({
        url: COORDINATOR_URL,
        key: COORDINATOR_KEY,
        id: process.env.SERVER_ID || 'main',
        log,
        now: () => ({
          draining: deploys.draining,
          load: { rooms: rooms.size, capacity, players: connections.sockets.size },
        }),
      })
    : undefined;
const rooms: RoomManager = new RoomManager({
  directory: coordinator,
  playable: () => playable.filter(g => !LOCKED.includes(g.info.id)),
  locked: {
    codes: (GAME_CODES ?? '').split(',').map(gameCodeOf).filter(Boolean),
    games: playable.filter(g => LOCKED.includes(g.info.id)),
  },
  log,
  keep: (game, text, room, reason) => journals.keep(game, text, monitor?.archive(room, reason)),
  draining: () => deploys.draining,
  monitoring: traffic && { follow: room => monitor?.follow(room), close: room => traffic.close(room) },
});
monitor = traffic && new Monitor(rooms, traffic, () => ({ build: site.build, serverBuild: site.server }));
if (monitor) setInterval(() => monitor.sample(), 1000);
/** Where the rooms open when the server stops are kept for the next one, which opens them again. */
const roomsFile = besideLogs('rooms.json');
if (roomsFile) rooms.restore(takeRooms(roomsFile));

// Without a key, voice calls only work between browsers that can reach each other.
if (TURN_KEY_ID && TURN_KEY_API_TOKEN) {
  const relays = new Relays(TURN_KEY_ID, TURN_KEY_API_TOKEN, {
    ready: () => {
      log('info', 'relay.ready');
      for (const r of rooms.values()) r.relayed();
    },
    failed: failed('relay.failed'),
  });
  Room.relay = () => relays.current;
  void relays.renew();
}

const connections = new Connections({ rooms, site, log, traffic, adminPassword: ADMIN_PASSWORD, coordinator });
const http = await web({
  site,
  status: () => ({
    rooms: rooms.size,
    players: connections.sockets.size,
    build: site.build,
    server: site.server,
    protocol: PROTOCOL,
    forceId: deploys.forceId,
    draining: deploys.draining || undefined,
    coordinator: coordinator?.state,
  }),
  failed: failed('http.failed'),
  journal: id => journals.read(id),
  panel: monitor && ADMIN_PASSWORD ? adminOver(monitor, ADMIN_PASSWORD) : undefined,
  deploy: (req, res) => deploys.listen(req, res),
  population: () => rooms.quickPlayers,
  drain: (id, cancel) => deploys.drain(id, cancel),
});
connections.listen(http);
setInterval(() => {
  connections.sweep();
  rooms.sweep();
}, 60_000);
const stopSimulation = simulate(connections, monitor);

/** All the admin page can see and do. */
function adminOver(monitor: Monitor, password: string): Admin {
  return {
    password,
    monitor,
    visitor,
    games: games.map(g => ({ id: g.info.id, name: g.info.name })),
    apply: id => deploys.apply(id),
    rooms: () => monitor.summaries(),
    list: () => journals.list(),
    version: () => journals.version,
    read: id => journals.read(id, true),
    details: id => journals.details(id),
    createRoom: async (input, ip) => {
      const room = await rooms.createForAdmin(input, ip);
      return typeof room === 'string' ? room : { code: room.code, instance: monitor.instance(room) };
    },
    releaseRoom: (code, instance) => {
      const room = rooms.get(code);
      return !!room && monitor.instance(room) === instance && rooms.release(room);
    },
    setLobbyMessage: (code, instance, text) => {
      const room = rooms.get(code);
      return !!room && instance === monitor.instance(room) && room.setLobbyMessage('admin', text);
    },
    makeHost: (code, id, instance) => {
      const room = rooms.get(code);
      const done = !!room && (!instance || instance === monitor.instance(room)) && room.makeHost(id);
      if (done) log('info', 'room.host', { ...room.facts(), by: 'admin' });
      return done;
    },
    help: (code, id, instance, h) => {
      const room = rooms.get(code);
      const player = room?.players.find(p => p.id === id);
      if (!room || !player || instance !== monitor.instance(room)) return false;
      if (h.do === 'remove') connections.dismiss(room, player, REMOVED, 'removed');
      else if (!room.help(id, h)) return false;
      // Pressed many times over, and shown beside them anyway.
      if (h.do !== 'trim') monitor.helped(room, player, h);
      log('info', 'room.help', { ...room.facts(), id, do: h.do });
      return true;
    },
  };
}

function keepOpenRooms(file: string) {
  try {
    const open = rooms.save();
    keepRooms(file, open);
    log('info', 'rooms.kept', { rooms: open.length });
    return open.map(r => r.code);
  } catch (e) {
    log('error', 'rooms.keep.failed', errorOf(e));
    return [];
  }
}

// Docker stops it this way, as when an update is applied. Its rooms are kept for the server that comes next, and every
// browser is told the server is restarting (1012), so it waits for it to be back and then comes back into its room.
let stopping = false;
process.on('SIGTERM', () => {
  if (stopping) return;
  stopping = true;
  stopSimulation();
  const kept = roomsFile ? keepOpenRooms(roomsFile) : [];
  connections.closeAll(1012, 'restarting');
  deploys.stop();
  // Give sockets a moment to close, and finish any journal written during the restart.
  const closed = new Promise<void>(resolve => {
    http.close(() => resolve());
    setTimeout(resolve, 500);
  });
  setTimeout(() => process.exit(1), 5000).unref();
  void Promise.all([closed, journals.flush(), coordinator?.stop(kept)]).then(() => process.exit(0));
});

http.listen(port, () => {
  void coordinator?.start();
  log('info', 'server.start', {
    port,
    build: site.build,
    server: site.server,
    logs: LOG_DIR ?? null,
    admin: !!ADMIN_PASSWORD,
    relay: !!(TURN_KEY_ID && TURN_KEY_API_TOKEN),
    coordinator: !!coordinator,
    ...(rooms.size && { restored: rooms.size }),
  });
  if (!process.stdout.isTTY) return;
  console.log(`Games: http://localhost:${port}`);
  for (const address of Object.values(networkInterfaces()).flat()) {
    if (address?.family === 'IPv4' && !address.internal) console.log(`  on network: http://${address.address}:${port}`);
  }
});
