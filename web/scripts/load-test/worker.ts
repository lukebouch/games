// A thread of the load test, which plays some of its rooms: every client in them, at the rate a browser would.
import { performance } from 'node:perf_hooks';
import { parentPort, workerData } from 'node:worker_threads';
import { games } from '../../games/server.ts';
import { LOCKED } from '../../games/shelf.ts';
import { dice } from '../../kit/testing/match.ts';
import { TICK } from '../../shared/protocol.ts';
import type { Buckets } from './histogram.ts';
import { AWAY, type Run } from './options.ts';
import { Player, Tally, type Usage } from './player.ts';
import { settingsFor } from './plans.ts';
import { GAME_CODE } from './server.ts';

export type Job = { run: Run; port: number; rooms: number[] };
export type ToWorker = { t: 'measure'; seconds: number } | { t: 'stop' };
export type Result = {
  usage: Usage[];
  times: Record<'sync' | 'ack' | 'gap' | 'join', Buckets>;
  errors: Record<string, number>;
  drops: number;
  returns: number;
  leavers: number;
  matches: number;
  /**
   * How busy this thread was while measured, from 0 to 1, and the share of its players' ticks it was too late to play.
   */
  busy: number;
  skipped: number;
};
export type FromWorker =
  | { t: 'ready'; room: number; code: string }
  | { t: 'failed'; room: number; why: string }
  | { t: 'result'; result: Result }
  | { t: 'stopped' };

const { run, port, rooms: numbers } = workerData as Job;
const game = games.find(g => g.info.id === run.game)!;
const tell = (m: FromWorker) => parentPort!.postMessage(m);
const tally = new Tally();
const url = `ws://127.0.0.1:${port}/ws`;
/** Seconds a room has to fill and start, and that a result stays up before the host starts again. */
const START = 30;
const RESULT = 3;
const sleep = (seconds: number) => new Promise<void>(done => setTimeout(done, seconds * 1000));
async function until(so: () => boolean, what: string) {
  for (const by = performance.now() + START * 1000; !so(); await sleep(0.02)) {
    if (performance.now() > by) throw new Error(`${what} took more than ${START} seconds`);
  }
}

class LoadRoom {
  readonly players: Player[] = [];
  private code = '';
  private made = 0;
  private ended = 0;
  readonly n: number;
  private random: () => number;
  constructor(n: number) {
    this.n = n;
    this.random = dice(run.seed * 100_003 + n);
  }

  private player() {
    const i = this.made++;
    const { n } = this;
    const p = new Player({
      url,
      name: `Load ${n + 1}-${i + 1}`,
      address: `10.${n}.${(i >> 8) & 255}.${i & 255}`,
      room: n,
      game,
      tally,
      random: dice(run.seed * 7_368_787 + n * 65_537 + i),
    });
    this.players.push(p);
    return p;
  }
  async start() {
    const host = this.player();
    host.enter('');
    await until(() => host.here, 'Opening a room');
    this.code = host.session.code;
    for (let i = 1; i < run.players; i++) this.player().enter(this.code);
    await until(() => this.players.every(p => p.here && p.room?.players.length === run.players), 'Joining');
    if (LOCKED.includes(run.game)) host.session.send({ t: 'unlock', code: GAME_CODE });
    host.session.send({ t: 'pick', game: run.game, settings: settingsFor(game.info, this.n, run.players, run.set) });
    await until(() => host.room?.phase === 'setup', 'Picking the game');
    host.session.send({ t: 'start' });
    await until(() => this.players.every(p => p.view), 'Starting the match');
    return this.code;
  }
  /** Whoever is host by now starts the next match, once the result has been up a while. */
  watch() {
    const host = this.players.find(p => p.here && p.room?.host === p.session.id);
    if (host?.room?.phase !== 'ended') {
      this.ended = 0;
      return;
    }
    if (!this.ended) {
      this.ended = performance.now();
      if (tally.measuring) tally.matches++;
    } else if (performance.now() - this.ended > RESULT * 1000) {
      this.ended = 0;
      host.session.send({ t: 'start' });
    }
  }
  private someone() {
    const here = this.players.filter(p => p.here);
    return here[Math.floor(this.random() * here.length)];
  }
  drop() {
    for (const p of run.together ? [...this.players] : [this.someone()]) {
      if (p?.drop(AWAY)) tally.drops++;
    }
  }
  async replace() {
    // Somebody has to stay, or the code would be a new room.
    if (this.players.filter(p => p.here).length < 2) return;
    const p = this.someone();
    this.players.splice(this.players.indexOf(p), 1);
    p.leave();
    tally.leavers++;
    await sleep(AWAY);
    if (stopped) return;
    const next = this.player();
    if (tally.measuring) next.measure();
    next.enter(this.code);
  }
  /** Its leavers and drops while it is measured, at times of its own unless everyone goes together. */
  unsettle(seconds: number) {
    const plan = (every: number, go: () => void) => {
      if (!every) return;
      for (let at = run.together ? every / 2 : this.random() * every; at < seconds; at += every)
        setTimeout(() => {
          if (!stopped) go();
        }, at * 1000);
    };
    plan(run.reconnect, () => this.drop());
    plan(run.leave, () => void this.replace());
  }
}

const rooms = numbers.map(i => new LoadRoom(i));
const all = () => rooms.flatMap(r => r.players);
let stopped = false;

// As the page's own loop, which also gives up on what it is more than a tenth of a second behind with.
let last = performance.now();
let due = 0;
let late = 0;
setInterval(() => {
  const at = performance.now();
  const dt = (at - last) / 1000;
  last = at;
  for (const p of all()) {
    p.owed += dt;
    if (tally.measuring) {
      due += dt;
      late += Math.max(0, p.owed - 0.1);
    }
    p.owed = Math.min(0.1, p.owed);
    for (; p.owed >= TICK; p.owed -= TICK) p.tick();
  }
}, 4);
setInterval(() => {
  for (const r of rooms) r.watch();
}, 250);

async function measure(seconds: number) {
  const before = performance.eventLoopUtilization();
  tally.measuring = true;
  for (const p of all()) p.measure();
  for (const r of rooms) r.unsettle(seconds);
  await sleep(seconds);
  tally.measuring = false;
  const { utilization: busy } = performance.eventLoopUtilization(before);
  for (const p of all()) p.settle();
  const { usage, times, errors, drops, returns, leavers, matches } = tally;
  tell({
    t: 'result',
    result: { usage, times, errors, drops, returns, leavers, matches, busy, skipped: due ? late / due : 0 },
  });
}
parentPort!.on('message', (m: ToWorker) => {
  if (m.t === 'measure') return void measure(m.seconds);
  stopped = true;
  for (const p of all()) p.leave();
  // A moment for the goodbyes to go out.
  setTimeout(() => tell({ t: 'stopped' }), 100);
});
for (const r of rooms)
  setTimeout(
    () => {
      if (stopped) return;
      r.start().then(
        code => tell({ t: 'ready', room: r.n, code }),
        e => {
          if (!stopped) tell({ t: 'failed', room: r.n, why: (e as Error).message });
        },
      );
    },
    (r.n / run.rooms) * run.ramp * 1000,
  );
