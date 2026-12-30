// This server's side of the coordinator on Cloudflare (web/edge/coordinator.ts): says that it is here and what it holds,
// and asks for each room code before a room opens with it.
//
// Rooms never depend on it. While it doesn't answer, this server opens them by itself, as it does without one, and
// tells it once it is back. That is only right while there is a single server: see docs/cloudflare.md.
import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Claimed, Held, Released, Report, Reported } from '../coordination.ts';
import { fromEdge } from './limits.ts';
import { errorOf, type Log } from './log.ts';

const BEAT_MS = 10_000;
const REPORT_WITHIN_MS = 5000;
/** Someone is waiting for their room. */
const CLAIM_WITHIN_MS = 2000;
/** The server is about to stop, and may take a second or so. */
const GOODBYE_WITHIN_MS = 1000;

/** Who keeps the room codes. `replaced` is that a newer run of this server has taken its place. */
export type Directory = {
  claim(code: string): Promise<'ok' | 'taken' | 'replaced'>;
  /** For a room that is open already. */
  adopt(code: string): void;
  release(code: string): void;
};

type Options = {
  url: string;
  key: string;
  /** This server's name, which the Worker knows it by. It stays the same from one run to the next. */
  id: string;
  log: Log;
  now: () => Pick<Report, 'draining' | 'load'>;
};
type State = 'starting' | 'up' | 'away' | 'replaced' | 'stopped';

export class Coordinator implements Directory {
  state: State = 'starting';
  private options: Options;
  private boot = randomUUID();
  private started = Date.now();
  private seq = 0;
  /** Which run of this server it is, once the coordinator has said so. */
  private epoch?: number;
  /** Also those still being asked for, so that a report sent meanwhile doesn't give them up. */
  private held = new Map<string, string>();
  private conflicts = new Set<string>();
  private reporting?: Promise<void>;
  private timer?: NodeJS.Timeout;

  constructor(options: Options) {
    this.options = options;
  }

  /** Reports now, and then for as long as it runs. */
  async start() {
    await this.report();
    if (this.state !== 'stopped') this.timer = setTimeout(() => void this.start(), BEAT_MS);
  }

  /** The last report, with the rooms that the next run will open again. */
  async stop(keeping: string[]) {
    this.become('stopped');
    clearTimeout(this.timer);
    const rooms = [...this.held].filter(([code]) => keeping.includes(code));
    await this.tell(rooms, true, GOODBYE_WITHIN_MS).catch(() => {});
  }

  async claim(code: string) {
    const claim = randomUUID();
    this.held.set(code, claim);
    let answer = await this.request(code, claim);
    if (answer === 'unknown') {
      // It has forgotten this run, or a newer one has reported.
      await this.report();
      answer = await this.request(code, claim);
    }
    if (answer === 'taken' || answer === 'replaced') {
      this.held.delete(code);
      return answer;
    }
    return 'ok';
  }

  adopt(code: string) {
    this.held.set(code, randomUUID());
  }

  release(code: string) {
    const claim = this.held.get(code);
    if (!claim) return;
    this.held.delete(code);
    this.conflicts.delete(code);
    // If it doesn't get there, the next report leaves the code out.
    if (this.state === 'up')
      this.ask<Released>('release', { ...this.from(), code, claim }, REPORT_WITHIN_MS).catch(() => {});
  }

  /** Whether the Worker meant this connection for another server, or for a newer run of this one. */
  refuses(req: Pick<IncomingMessage, 'headers'>, env?: Record<string, string | undefined>) {
    const server = req.headers['x-bonus-room-server'];
    if (!server || !fromEdge(req, env)) return false;
    return server !== this.options.id || Number(req.headers['x-bonus-room-epoch']) > (this.epoch ?? Infinity);
  }

  /** Only one at a time. */
  private report() {
    return (this.reporting ??= this.reportNow().finally(() => {
      this.reporting = undefined;
    }));
  }

  private async reportNow() {
    try {
      const answer = await this.tell([...this.held], false, REPORT_WITHIN_MS);
      if (this.state === 'stopped') return;
      if (!answer.ok) return this.become('replaced');
      this.epoch = answer.epoch;
      this.become('up');
      for (const code of answer.conflicts) {
        if (this.held.has(code) && !this.conflicts.has(code))
          this.options.log('error', 'coordinator.conflict', { code });
        this.conflicts.add(code);
      }
    } catch (e) {
      this.become('away', e);
    }
  }

  private tell(rooms: Held[], stopping: boolean, within: number) {
    const report: Report = { ...this.from(), started: this.started, ...this.options.now(), stopping, rooms };
    return this.ask<Reported>('report', report, within);
  }

  private async request(code: string, claim: string) {
    if (this.state === 'replaced') return 'replaced';
    if (this.state !== 'up') return 'ok';
    try {
      const answer = await this.ask<Claimed>('claim', { ...this.from(), code, claim }, CLAIM_WITHIN_MS);
      return answer.ok ? 'ok' : answer.why;
    } catch (e) {
      this.become('away', e);
      return 'ok';
    }
  }

  private from() {
    return { server: this.options.id, boot: this.boot, seq: ++this.seq };
  }

  private become(state: State, e?: unknown) {
    if (this.state === state || this.state === 'stopped') return;
    this.state = state;
    const level = state === 'replaced' ? 'error' : state === 'away' ? 'warn' : 'info';
    this.options.log(level, `coordinator.${state}`, { epoch: this.epoch, ...(e !== undefined && errorOf(e)) });
  }

  private async ask<T extends { ok: boolean }>(what: string, body: object, within: number): Promise<T> {
    const response = await fetch(`${this.options.url}/${what}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${this.options.key}`, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      // The key is for that address alone.
      redirect: 'error',
      signal: AbortSignal.timeout(within),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`the coordinator answered ${response.status}`);
    }
    const answer = (await response.json()) as T | null;
    if (typeof answer?.ok !== 'boolean') throw new Error('the coordinator answered something else');
    return answer;
  }
}
