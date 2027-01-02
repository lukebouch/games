import type { AddressInfo } from 'node:net';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { getHeapStatistics } from 'node:v8';
import { PROTOCOL, gameCodeOf } from '../protocol.ts';
import type { Admin } from './admin.ts';
import { Connections } from './connections.ts';
import { Coordinator } from './coordinator.ts';
import { DeployFeed } from './deploy.ts';
import { Directory, capacity } from './directory.ts';
import type { Shelf } from './host.ts';
import { Journals } from './journals.ts';
import { compressedIn, visitor } from './limits.ts';
import type { FromRooms, Link } from './link.ts';
import { errorOf, logger, type Log } from './log.ts';
import { Overview } from './overview.ts';
import { MOST_WORKERS, Pool, heapFor, workersIn } from './pool.ts';
import { Relays } from './relay.ts';
import { keepRooms, takeRooms } from './restart.ts';
import { Site } from './site.ts';
import { DIST, web } from './web.ts';

// Written down before the process goes. Docker starts it again.
for (const on of ['uncaughtException', 'unhandledRejection'] as const)
  process.on(on, e => {
    log('error', 'crash', { on, ...errorOf(e) });
    process.exit(1);
  });

/** `DIST_DIR` is only for tests. Without `ADMIN_PASSWORD` there is no admin page, and nothing is measured for one. */
const {
  ADMIN_PASSWORD,
  DIST_DIR,
  GAME_CODES,
  LOG_DIR,
  MOST_COMPRESSED,
  RELEASES_DIR,
  ROOM_WORKERS,
  TURN_KEY_API_TOKEN,
  TURN_KEY_ID,
} = process.env;
/** Both, or this server keeps its own room codes (docs/cloudflare.md). */
const { COORDINATOR_KEY, COORDINATOR_URL } = process.env;
/** Without any, or if that makes no sense, every room runs on this thread, beside the connections. */
const workers = workersIn(ROOM_WORKERS);
const requestedPort = Number(process.env.PORT ?? 3000);
const besideLogs = (name: string) => (LOG_DIR ? join(LOG_DIR, name) : undefined);

/** What the admin page makes of a line of the log. */
let notice: Log | undefined;
const log = logger({
  dir: LOG_DIR || undefined,
  pretty: !!process.stdout.isTTY,
  notice: (...args) => notice?.(...args),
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
  for (const l of links()) l.post({ t: 'build', build: site.build });
  void deploys.look();
}, 1000);

let stopping = false;
/** The threads that rooms run on now: other ones, or this one. */
let links: () => readonly Link[] = () => [];
let shelf: Shelf = { games: [] };
const draining = () => stopping || deploys.draining;
const coordinator =
  COORDINATOR_URL && COORDINATOR_KEY
    ? new Coordinator({
        url: COORDINATOR_URL,
        key: COORDINATOR_KEY,
        id: process.env.SERVER_ID || 'main',
        log,
        now: () => ({
          draining: draining(),
          load: { rooms: rooms.size, capacity, players: connections.players },
        }),
      })
    : undefined;
const rooms: Directory = new Directory({
  codes: coordinator,
  draining,
  links: () => links(),
  quick: () => shelf.quick,
  log,
});
const connections: Connections = new Connections({
  rooms,
  site,
  log,
  gameCodes: (GAME_CODES ?? '').split(',').map(gameCodeOf).filter(Boolean),
  adminPassword: ADMIN_PASSWORD,
  compressed: compressedIn(MOST_COMPRESSED, workers ?? 0),
  coordinator,
});
const version = () => ({ build: site.build, serverBuild: site.server });

let overview: Overview | undefined;
/** Whatever a thread with rooms says. */
function told(link: Link, m: Exclude<FromRooms, [number, string]>) {
  if (m.t === 'journal') journals.keep(m.game, m.text, m.details, m.id);
  else if (m.t === 'issue') overview?.issue(m.issue);
  else if (m.t === 'sampled') overview?.sampled(link, m.point);
  else if (m.t === 'log') {
    // The thread's own monitor made of it what there is to make, knowing the room.
    const own = notice;
    notice = undefined;
    log(...m.line);
    notice = own;
  } else connections.told(link, m);
}

let relays: Relays | undefined;
/** Tells a thread the login for the relay, if there is one. */
function introduce(link: Link) {
  const relay = relays?.current;
  if (relay) link.post({ t: 'relay', relay, until: relays!.until });
}

if (workers === null)
  log('error', 'workers.ignored', {
    why: `ROOM_WORKERS is a whole number from 0 to ${MOST_WORKERS}`,
    was: ROOM_WORKERS,
  });
const heap = workers ? heapFor(workers, Math.floor(getHeapStatistics().heap_size_limit / 2 ** 20)) : undefined;
let pool: Pool | undefined;
let monitor: (Admin['monitor'] & { summaries: () => ReturnType<Admin['rooms']> }) | undefined;
if (workers) {
  const threads = (pool = new Pool(heap!, {
    hear: (id, text) => connections.hear(id, text),
    queued: id => connections.queued(id),
    told,
    lost: link => connections.lost(link),
    greet: link => {
      link.post({ t: 'build', build: site.build });
      introduce(link);
    },
    data: () => ({ monitoring: !!ADMIN_PASSWORD, version: version() }),
    log,
  }));
  if (ADMIN_PASSWORD) {
    const all = (overview = new Overview(rooms, () => threads.links, version));
    notice = all.notice;
    setInterval(() => all.sample(), 1000);
    monitor = all;
  }
  links = () => threads.links;
  shelf = await threads.start(workers);
} else {
  // Only here, as every thread that has the games takes about 75 MB for them.
  const { RoomHost, shelfOf } = await import('./host.ts');
  const host = new RoomHost({
    tell: m => {
      if (Array.isArray(m)) connections.hear(m[0], m[1]);
      else told(link, m);
    },
    queued: id => connections.queued(id),
    monitoring: !!ADMIN_PASSWORD,
    log,
    version: version(),
  });
  const link: Link = {
    n: 0,
    busy: 0,
    post: m => host.receive(m),
    async ask(what, ...args) {
      try {
        const operation = host.operations[what] as (...args: unknown[]) => unknown;
        return (await operation.apply(host.operations, args)) as never;
      } catch (e) {
        log('error', 'message.failed', { msg: what, ...errorOf(e) });
      }
    },
  };
  monitor = host.monitor;
  notice = host.monitor?.notice;
  links = () => [link];
  shelf = shelfOf();
  host.start();
}

/** Where the rooms open when the server stops are kept for the next one, which opens them again. */
const roomsFile = besideLogs('rooms.json');
if (roomsFile) rooms.restore(takeRooms(roomsFile));

// Without a key, voice calls only work between browsers that can reach each other.
if (TURN_KEY_ID && TURN_KEY_API_TOKEN) {
  relays = new Relays(TURN_KEY_ID, TURN_KEY_API_TOKEN, {
    ready: () => {
      log('info', 'relay.ready');
      for (const l of links()) introduce(l);
    },
    failed: failed('relay.failed'),
  });
  void relays.renew();
}

const http = await web({
  site,
  status: () => ({
    rooms: rooms.size,
    players: connections.players,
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
setInterval(() => connections.sweep(), 60_000);

/** All the admin page can see and do. */
function adminOver(
  monitor: Admin['monitor'] & { summaries: () => ReturnType<Admin['rooms']> },
  password: string,
): Admin {
  return {
    password,
    monitor,
    visitor,
    games: shelf.games,
    apply: id => deploys.apply(id),
    rooms: () => monitor.summaries(),
    list: () => journals.list(),
    version: () => journals.version,
    read: id => journals.read(id, true),
    details: id => journals.details(id),
    createRoom: async (input, ip) => {
      const room = await rooms.createForAdmin(input, ip);
      if (typeof room === 'string') return room;
      const instance = await room.link.ask('instance', room.code);
      return instance ? { code: room.code, instance } : 'The room didn’t open. Try again.';
    },
    releaseRoom: async (code, instance) => !!(await rooms.get(code)?.link.ask('release', code, instance)),
    setLobbyMessage: async (code, instance, text) =>
      !!(await rooms.get(code)?.link.ask('setLobbyMessage', code, instance, text)),
    makeHost: async (code, id, instance) => !!(await rooms.get(code)?.link.ask('makeHost', code, id, instance)),
    help: async (code, id, instance, h) => !!(await rooms.get(code)?.link.ask('help', code, id, instance, h)),
  };
}

/**
 * Stops every room, and keeps them for the next server. Gives the codes of those kept. A thread that is stuck keeps
 * nobody else's from being kept.
 */
async function keepOpenRooms(file?: string): Promise<string[]> {
  try {
    const saved = await Promise.all(links().map(l => l.ask('save')));
    if (!file) return [];
    const open = saved.flatMap(s => s ?? []);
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
process.on('SIGTERM', async () => {
  if (stopping) return;
  stopping = true;
  pool?.stop();
  const kept = await keepOpenRooms(roomsFile);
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

http.listen(requestedPort, () => {
  void coordinator?.start();
  const { port } = http.address() as AddressInfo;
  log('info', 'server.start', {
    port,
    build: site.build,
    server: site.server,
    logs: LOG_DIR ?? null,
    workers: workers ?? 0,
    ...(heap && { workerHeapMb: heap }),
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
