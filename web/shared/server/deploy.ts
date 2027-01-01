// What a deploy is doing, sent on as it happens to every page that asks at GET /deploy.
// scripts/deploy.sh runs outside the container, and writes it to deploy.json beside the logs, which are shared with it.
import { readFile, stat } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Deploy, DeployNews } from '../protocol.ts';
import { LIMITS, visitor } from './limits.ts';

const PHASES: readonly Deploy['phase'][] = ['building', 'waiting', 'swapping', 'live', 'failed'];
/**
 * A deploy that has said nothing for this long has gone without saying how it ended. Waiting, it speaks every few
 * seconds.
 */
const SILENT_MS = 15 * 60_000;
/** How long the end of one stays up. */
const LIVE_MS = 2 * 60_000;
const FAILED_MS = 15 * 60_000;
/**
 * Proxies and the tunnel let go of a connection that has been quiet for a while. And through the Worker (edge/), it only
 * shows that someone has left when something is next sent to them: until then they count towards their limit.
 */
const BEAT_MS = 5000;

/** Without control characters, which nothing it says needs. */
const text = (v: unknown, most: number) =>
  typeof v === 'string'
    ? [...v]
        .map(c => (c < ' ' || c === '\x7f' ? ' ' : c))
        .join('')
        .slice(0, most)
    : undefined;
const count = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 1e15 ? v : undefined);

/** What the file says, if it makes sense. */
export function readDeploy(raw: string): Deploy | null {
  let j: Record<string, unknown>;
  try {
    j = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!j || typeof j !== 'object' || !PHASES.includes(j.phase as Deploy['phase'])) return null;
  const started = count(j.started);
  const at = count(j.at);
  if (started === undefined || at === undefined) return null;
  const d: Deploy = {
    phase: j.phase as Deploy['phase'],
    commit: text(j.commit, 12) ?? '',
    subject: text(j.subject, 200) ?? '',
    started,
    at,
  };
  const step = text(j.step, 120);
  const done = count(j.done);
  const of = count(j.of);
  const rooms = count(j.rooms);
  const error = text(j.error, 300);
  if (step) d.step = step;
  if (done !== undefined && of) {
    d.done = Math.min(done, of);
    d.of = of;
  }
  if (rooms !== undefined) d.rooms = rooms;
  if (error) d.error = error;
  return d;
}

/**
 * What to show of it at `now`: nothing once it is old news. This server is the one swapped in once it is up after
 * the swap began, so to anyone it can tell, the new version is live.
 */
export function shown(d: Deploy | null, now: number, up: number): Deploy | null {
  if (!d) return null;
  if (d.phase === 'live') return now - d.at < LIVE_MS ? d : null;
  if (d.phase === 'failed') return now - d.at < FAILED_MS ? d : null;
  if (d.phase === 'swapping' && up > d.at) return now - up < LIVE_MS ? { ...d, phase: 'live' } : null;
  return now - d.at < SILENT_MS ? d : null;
}

/** Everyone listening at GET /deploy. With no `file`, there is never a deploy to show, as in development. */
export class DeployFeed {
  private file?: string;
  private build: () => string;
  private now: () => number;
  private up: number;
  private listening = new Map<ServerResponse, string>();
  private per = new Map<string, number>();
  private read: Deploy | null = null;
  private mtime = 0;
  private sent = '';
  private timers: NodeJS.Timeout[] = [];
  constructor(file: string | undefined, build: () => string, now: () => number = Date.now) {
    this.file = file;
    this.build = build;
    this.now = now;
    this.up = now();
    this.sent = this.news();
    this.timers.push(
      setInterval(() => void this.look(), 1000),
      setInterval(() => this.all(': beat\n\n'), BEAT_MS),
    );
  }
  // The deploy renews every five seconds. Allow time for Compose to swap, but reopen automatically if the host dies
  // without cancelling. A replacement starts open.
  private until = 0;
  private owner = '';
  get draining() {
    return this.now() < this.until;
  }
  drain(id: string, cancel: boolean) {
    if (cancel) {
      if (this.owner === id) this.until = 0;
    } else {
      this.owner = id;
      this.until = this.now() + 120_000;
    }
  }
  // The host polls /status. A later deploy must never inherit an earlier override.
  forceId?: string;
  apply(id: string) {
    const d = shown(this.read, this.now(), this.up);
    if (d?.phase !== 'waiting' || id !== `${d.commit}-${d.started}`) return false;
    this.forceId = id;
    return true;
  }
  /** What a page is told. */
  news() {
    return JSON.stringify({ deploy: shown(this.read, this.now(), this.up), build: this.build() } satisfies DeployNews);
  }
  /** Reads the file again if it changed, and tells everyone if what is shown did. */
  async look() {
    if (this.file) {
      try {
        const { mtimeMs } = await stat(this.file);
        if (mtimeMs !== this.mtime) {
          this.mtime = mtimeMs;
          this.read = readDeploy(await readFile(this.file, 'utf8'));
        }
      } catch {
        this.read = null;
        this.mtime = 0;
      }
    }
    const news = this.news();
    if (news !== this.sent) {
      this.sent = news;
      this.all(`data: ${news}\n\n`);
    }
  }
  listen(req: IncomingMessage, res: ServerResponse) {
    const ip = visitor(req);
    const mine = this.per.get(ip) ?? 0;
    if (this.listening.size >= LIMITS.connections || mine >= LIMITS.perIp) {
      res.writeHead(503, { 'cache-control': 'no-store', 'content-type': 'text/plain; charset=utf-8' }).end('Too many');
      return;
    }
    this.per.set(ip, mine + 1);
    this.listening.set(res, ip);
    res.socket?.setNoDelay(true);
    // Nobody may keep or bundle it up, and nginx-like proxies are asked not to hold it back.
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store',
      'x-accel-buffering': 'no',
    });
    res.write(`retry: 2000\ndata: ${this.sent}\n\n`);
    res.on('close', () => {
      this.listening.delete(res);
      const left = (this.per.get(ip) ?? 1) - 1;
      if (left) this.per.set(ip, left);
      else this.per.delete(ip);
    });
  }
  get size() {
    return this.listening.size;
  }
  stop() {
    for (const t of this.timers) clearInterval(t);
    for (const res of this.listening.keys()) res.end();
  }
  private all(s: string) {
    for (const res of this.listening.keys()) res.write(s);
  }
}
