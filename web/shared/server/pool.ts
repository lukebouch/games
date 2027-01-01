// The threads that rooms run on. Each has whole rooms, for as long as they are open, and shares nothing with the others,
// so one that breaks takes only its own rooms with it.
import { setFlagsFromString } from 'node:v8';
import { Worker } from 'node:worker_threads';
import type { Shelf } from './host.ts';
import type { Answer, Asked, FromRooms, Link, ToRooms } from './link.ts';
import { errorOf, type Log } from './log.ts';
import { sharedClock } from './music.ts';
import type { FromThread, ThreadData, ToThread } from './thread.ts';

const THREAD = new URL('./thread.ts', import.meta.url);
/** The most threads there can be, whatever is asked for. */
export const MOST_WORKERS = 16;
/** MB of JavaScript heap below which a thread hasn't room for its games and a few matches. */
const LEAST_HEAP = 256;
/** Seconds in which a thread that works says something. Past them it is taken to be stuck, and is replaced. */
const STUCK = 30;
/** Milliseconds between looks at what is still on its way out to browsers that are slow to take it. */
const LOOK_MS = 15;
/** How long an answer may take. Matches that are on are written down before their rooms are saved. */
const ANSWER_MS = 3000;
const SAVED_MS = 6000;
/** Milliseconds before a thread that broke is replaced: longer each time, unless it had been well for a while. */
const AGAIN_MS = 1000;
const MOST_AGAIN_MS = 60_000;
const WELL_MS = 60_000;

/** How many threads to run rooms on, from ROOM_WORKERS. 0 runs them beside the connections. Null if it makes no sense. */
export function workersIn(text = ''): number | null {
  if (!text.trim()) return 0;
  const n = Number(text);
  return Number.isInteger(n) && n >= 0 && n <= MOST_WORKERS ? n : null;
}
/**
 * The JavaScript heap each thread may have, in MB, so that all of them together stay within what this process was given
 * (--max-old-space-size).
 */
export const heapFor = (workers: number, all: number) => Math.max(LEAST_HEAP, Math.floor(all / workers));

type Ports = {
  /** Something for a browser. Gives the bytes still waiting to go out to it. */
  hear: (id: number, text: string) => number;
  queued: (id: number) => number;
  told: (link: Link, message: Exclude<FromRooms, [number, string]>) => void;
  /** The thread broke. Gives the codes of the rooms that were on it. */
  lost: (link: Link) => string[];
  /** What a thread is told before anything else. */
  greet: (link: Link) => void;
  /** As the page served now can change. */
  data: () => Omit<ThreadData, 'clock'>;
  log: Log;
};

class Thread implements Link {
  readonly n: number;
  busy = 0;
  /** Seconds since it last said anything. */
  quiet = 0;
  readonly ready: Promise<Shelf>;
  private worker: Worker;
  private ports: Ports;
  private broke = false;
  private messages: ToThread['messages'] = [];
  private flushing = false;
  private taken = 0;
  private asked = new Map<number, (value: unknown) => void>();
  private questions = 0;
  /** What it was last told is on its way to each browser that hadn't taken it all in. */
  private slow = new Map<number, number>();
  private look: NodeJS.Timeout;
  private started!: { resolve: (shelf: Shelf) => void; reject: (why: unknown) => void };
  private onBreak: (thread: Thread, why: unknown) => void;

  constructor(n: number, heap: number, ports: Ports, onBreak: (thread: Thread, why: unknown) => void) {
    this.n = n;
    this.ports = ports;
    this.onBreak = onBreak;
    this.worker = new Worker(THREAD, {
      name: `rooms ${n}`,
      workerData: { ...ports.data(), clock: sharedClock() } satisfies ThreadData,
      resourceLimits: { maxOldGenerationSizeMb: heap },
    });
    this.ready = new Promise((resolve, reject) => {
      this.started = { resolve, reject };
    });
    this.ready.catch(() => {}); // whoever waits for it hears of it too
    this.worker.on('message', (m: FromThread) => {
      if (this.broke) return;
      this.quiet = 0;
      if (m.t === 'ready') this.started.resolve(m.shelf);
      else if (m.t === 'alive') this.busy = m.busy;
      else this.take(m.messages);
    });
    this.worker.on('error', e => this.over(e));
    this.worker.on('exit', code => this.over(new Error(`The thread stopped by itself (${code}).`)));
    this.look = setInterval(() => this.lookAtSlow(), LOOK_MS);
  }
  /** Gives up on it. */
  stop(why: unknown) {
    this.over(why);
  }
  private over(why: unknown) {
    if (this.broke) return;
    this.broke = true;
    clearInterval(this.look);
    void this.worker.terminate();
    for (const done of this.asked.values()) done(undefined);
    this.started.reject(why);
    this.onBreak(this, why);
  }

  private take(messages: Extract<FromThread, { t: 'said' }>['messages']) {
    const { hear, told, log } = this.ports;
    for (const m of messages) {
      // Nothing that goes wrong for one may keep the rest from being heard.
      try {
        if (Array.isArray(m)) {
          if (hear(m[0], m[1]) && !this.slow.has(m[0])) this.slow.set(m[0], 0);
        } else if (m.t === 'answer') {
          this.asked.get(m.n)?.(m.value);
          this.asked.delete(m.n);
        } else told(this, m);
      } catch (e) {
        log('error', 'message.failed', { msg: Array.isArray(m) ? 'view' : m.t, ...errorOf(e) });
      }
    }
    this.taken++;
    this.soon();
  }

  /** At the end of this turn of the event loop, everything that came up in it goes together. */
  private soon() {
    if (this.flushing) return;
    this.flushing = true;
    setImmediate(() => {
      this.flushing = false;
      this.send();
    });
  }
  private send(queued?: ToThread['queued']) {
    if (this.broke) return;
    const { messages, taken } = this;
    this.messages = [];
    this.worker.postMessage({ messages, taken, ...(queued && { queued }) } satisfies ToThread);
  }
  /** Only a browser that still hasn't taken everything a moment later is slow. */
  private lookAtSlow() {
    const changed: [number, number][] = [];
    for (const [id, before] of this.slow) {
      const now = this.ports.queued(id);
      if (now !== before) changed.push([id, now]);
      if (now) this.slow.set(id, now);
      else this.slow.delete(id);
    }
    if (changed.length) this.send(changed);
  }

  post(message: ToRooms) {
    if (this.broke) return;
    this.messages.push(message);
    this.soon();
  }

  ask<K extends Asked>(what: K, ...args: unknown[]): Promise<Answer<K> | undefined> {
    if (this.broke) return Promise.resolve(undefined);
    const n = ++this.questions;
    return new Promise(done => {
      const late = setTimeout(
        () => {
          this.asked.delete(n);
          done(undefined);
        },
        what === 'save' ? SAVED_MS : ANSWER_MS,
      );
      this.asked.set(n, value => {
        clearTimeout(late);
        done(value as Answer<K> | undefined);
      });
      this.messages.push({ t: 'ask', n, what, args });
      this.soon();
    });
  }
}

/** As many threads as asked for, each replaced if it breaks. */
export class Pool {
  /** Those that can take rooms. */
  links: readonly Thread[] = [];
  /** Everything that runs or is starting. */
  private threads = new Set<Thread>();
  private heap: number;
  private ports: Ports;
  private stopped = false;
  private watching: NodeJS.Timeout;

  constructor(heap: number, ports: Ports) {
    this.heap = heap;
    this.ports = ports;
    // Given to this process, as in compose.yaml, it goes for each thread too, whatever its resourceLimits say. This
    // thread's own limit is set already, and stays.
    setFlagsFromString(`--max-old-space-size=${heap}`);
    // Counted rather than timed, so that a computer waking from sleep isn't taken for a stuck thread.
    this.watching = setInterval(() => {
      for (const t of this.threads)
        if (++t.quiet > STUCK) t.stop(new Error(`The thread said nothing for ${STUCK} seconds.`));
    }, 1000);
  }

  /** Once every thread is ready. If one can't start the first time, neither can the server. */
  async start(count: number): Promise<Shelf> {
    const [shelf] = await Promise.all(Array.from({ length: count }, (_, i) => this.open(i + 1)));
    return shelf;
  }

  private open(n: number, wait = AGAIN_MS): Promise<Shelf> {
    let since = Infinity;
    const thread = new Thread(n, this.heap, this.ports, (t, why) => {
      this.threads.delete(t);
      this.links = this.links.filter(l => l !== t);
      if (this.stopped) return;
      const rooms = this.ports.lost(t);
      this.ports.log('error', 'worker.crash', { worker: n, rooms, ...errorOf(why) });
      const next = performance.now() - since > WELL_MS ? AGAIN_MS : Math.min(MOST_AGAIN_MS, wait * 2);
      setTimeout(() => {
        if (!this.stopped) this.open(n, next).catch(() => {}); // it has been written down, and is tried again
      }, next / 2);
    });
    this.threads.add(thread);
    return thread.ready.then(shelf => {
      since = performance.now();
      this.links = [...this.links, thread].sort((a, b) => a.n - b.n);
      this.ports.greet(thread);
      return shelf;
    });
  }

  /** From here on a thread that stops isn't missed. */
  stop() {
    this.stopped = true;
    clearInterval(this.watching);
  }
}
