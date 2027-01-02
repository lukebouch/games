import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';

/**
 * How many connections may be compressed at once, from MOST_COMPRESSED. What makes no sense is none, as is 0. Left out,
 * it is none without worker threads either: unpacking then waits for the rooms, which in a crowd slows controls.
 */
export function compressedIn(text = '', workers = 0) {
  if (!text.trim()) return workers ? 16 : 0;
  const n = Number(text);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

export const LIMITS = {
  connections: 500,
  perIp: 24, // a full household or classroom behind one address, with spare tabs
  connectsPerMin: 60,
  createsPer10Min: 10,
  openRoomsPerIp: 5,
  badCodesPerMin: 15,
};

/**
 * Seconds before someone the host said no to may ask to join the call again, doubled each time after, up to the most.
 */
export const REFUSED = 60;
export const MOST_REFUSED = 15 * 60;
/** Seconds before someone who stopped asking may ask again, so asking can't flash up again and again for the host. */
export const CANCELLED = 5;

/** At most `max` uses per key in any `windowMs`. */
export class Window {
  private uses = new Map<string, number[]>();
  private max: number;
  private windowMs: number;
  private now: () => number;
  constructor(max: number, windowMs: number, now: () => number = Date.now) {
    this.max = max;
    this.windowMs = windowMs;
    this.now = now;
  }
  private recent(key: string) {
    return (this.uses.get(key) ?? []).filter(t => t > this.now() - this.windowMs);
  }
  full(key: string) {
    return this.recent(key).length >= this.max;
  }
  take(key: string): boolean {
    const r = this.recent(key);
    if (r.length >= this.max) return false;
    this.uses.set(key, [...r, this.now()]);
    return true;
  }
  sweep() {
    for (const k of this.uses.keys()) {
      if (!this.recent(k).length) this.uses.delete(k);
    }
  }
}

type Env = Record<string, string | undefined>;
const digest = (s: string) => createHash('sha256').update(s).digest();
/** Whether it comes from the Worker in edge/, which alone knows EDGE_SECRET. */
export function fromEdge({ headers }: Pick<IncomingMessage, 'headers'>, env: Env = process.env) {
  const said = headers['x-bonus-room-edge'];
  return !!env.EDGE_SECRET && typeof said === 'string' && timingSafeEqual(digest(said), digest(env.EDGE_SECRET));
}
/**
 * Whether it came to the hostname that is only for the Worker, ORIGIN_HOST, from anyone else. They would get around the
 * one public address, so they are told there is nothing there.
 */
export function trespassing(req: Pick<IncomingMessage, 'headers'>, env: Env = process.env) {
  const host = (req.headers.host ?? '').toLowerCase().replace(/\.?(:\d+)?$/, '');
  return !!env.ORIGIN_HOST && host === env.ORIGIN_HOST.toLowerCase() && !fromEdge(req, env);
}

/**
 * The visitor's address. The Worker says it, along with its secret. For everyone else, headers count when
 * TRUST_PROXY=1, or when it is unset and compose publishes the port on loopback only, where just a local proxy can
 * reach it. The tunnel's header is believed only for the tunnel's hostname, which Caddy doesn't route, so LAN visitors
 * can't forge it.
 */
export function visitor(req: Pick<IncomingMessage, 'headers' | 'socket'>, env: Env = process.env): string {
  const h = req.headers;
  let ip = req.socket.remoteAddress ?? 'unknown';
  if (fromEdge(req, env)) ip = String(h['x-bonus-room-visitor'] || ip);
  else if (
    env.TRUST_PROXY ? env.TRUST_PROXY === '1' : /^(127\.\d+\.\d+\.\d+|\[?::1\]?|localhost)$/.test(env.HOST_BIND ?? '')
  ) {
    const tunnel = env.TUNNEL_HOST && (h.host ?? '').toLowerCase() === env.TUNNEL_HOST;
    const v = tunnel ? h['cf-connecting-ip'] : h['x-forwarded-for'];
    const last = String(v ?? '')
      .split(',')
      .at(-1)!
      .trim();
    if (last) ip = last;
  }
  ip = ip.replace(/^::ffff:/i, '');
  if (!ip.includes(':')) return ip;
  // One home usually owns a whole IPv6 /64, so count it as one visitor.
  const [a, b] = ip.toLowerCase().split('%')[0].split('::');
  const left = a ? a.split(':') : [];
  const right = b ? b.split(':') : [];
  const all =
    b === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return (
    all
      .slice(0, 4)
      .map(p => p.replace(/^0+(?=.)/, ''))
      .join(':') + '::/64'
  );
}
