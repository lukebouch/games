// A worker thread with some of the rooms (pool.ts starts them). It has the games, the rooms' clock and everyone's place
// in them. The connections stay on the main thread.
import { performance } from 'node:perf_hooks';
import { parentPort, workerData } from 'node:worker_threads';
import type { FromRooms, ToRooms } from './link.ts';
import { RoomHost, shelfOf, type Shelf } from './host.ts';
import { Flood, errorOf, type Log } from './log.ts';
import { setClock } from './music.ts';
import type { Operations } from './operations.ts';
import { SLOW } from './outbox.ts';

export type ThreadData = { clock: number; monitoring: boolean; version: { build: string; serverBuild?: string } };
export type ToThread = {
  messages: (ToRooms | { t: 'ask'; n: number; what: keyof Operations; args: unknown[] })[];
  /** How many of the thread's own have been taken in. */
  taken: number;
  /** What is still waiting to go out to each browser, where that changed. */
  queued?: [id: number, bytes: number][];
};
export type FromThread =
  | { t: 'ready'; shelf: Shelf }
  /** Once a second, so that a thread that is stuck shows. */
  | { t: 'alive'; busy: number }
  | { t: 'said'; messages: (FromRooms | { t: 'answer'; n: number; value?: unknown })[] };

const { clock, monitoring, version } = workerData as ThreadData;
const port = parentPort!;
const post = (m: FromThread) => port.postMessage(m);
setClock(clock);

// Everything said in one go, such as a tick's views for everyone, travels together.
let messages: Extract<FromThread, { t: 'said' }>['messages'] = [];
/** When each batch went that the main thread hasn't taken in yet. */
const underWay: number[] = [];
let sent = 0;
function flush() {
  const all = messages;
  messages = [];
  sent++;
  underWay.push(performance.now());
  post({ t: 'said', messages: all });
}
function tell(m: (typeof messages)[number]) {
  if (!messages.length) queueMicrotask(flush);
  messages.push(m);
}

/** Milliseconds the main thread may be behind before views are left out rather than pile up in front of it. */
const BEHIND_MS = 100;
const queued = new Map<number, number>();
function queuedFor(id: number) {
  const bytes = queued.get(id) ?? 0;
  const behind = underWay.length > 0 && performance.now() - underWay[0] > BEHIND_MS;
  return behind ? Math.max(bytes, SLOW + 1) : bytes;
}

const flood = new Flood();
const log: Log = (level, event, fields = {}) => {
  const dropped = flood.take(event, Date.now());
  if (dropped === null) return;
  // What the admin page makes of it needs the room, which is here.
  host.monitor?.notice(level, event, fields);
  const line = { ...fields, ...(dropped && { dropped }) };
  tell({ t: 'log', line: [level, event, plain(line)] });
};
/** Only what can go to another thread. */
const plain = (fields: object) => JSON.parse(JSON.stringify(fields));

const host = new RoomHost({ tell, queued: queuedFor, monitoring, log, version });
if (host.monitor) {
  host.monitor.onIssue = issue => tell({ t: 'issue', issue });
  host.monitor.onSample = point => tell({ t: 'sampled', point });
}

async function answer(n: number, what: keyof Operations, args: unknown[]) {
  try {
    const operation = host.operations[what] as (...args: unknown[]) => unknown;
    tell({ t: 'answer', n, value: await operation.apply(host.operations, args) });
  } catch (e) {
    log('error', 'message.failed', { msg: what, ...errorOf(e) });
    tell({ t: 'answer', n });
  }
}

port.on('message', ({ messages, taken, queued: changed }: ToThread) => {
  underWay.splice(0, underWay.length - (sent - taken));
  for (const [id, bytes] of changed ?? []) {
    if (bytes) queued.set(id, bytes);
    else queued.delete(id);
  }
  for (const m of messages) {
    if (m.t === 'ask') void answer(m.n, m.what, m.args);
    else host.receive(m);
  }
});

let before = performance.eventLoopUtilization();
setInterval(() => {
  const { utilization: busy } = performance.eventLoopUtilization(before);
  before = performance.eventLoopUtilization();
  post({ t: 'alive', busy });
}, 1000);
host.start();
post({ t: 'ready', shelf: shelfOf() });
