// The relay for voice calls: Cloudflare's TURN service, for browsers that can't reach each other directly, as when two
// people share a network that keeps them apart. The key stays here. Browsers in a call get a login made with it that
// runs out.
import type { Relay } from '../protocol.ts';

/**
 * How long a login lasts, and how long before the next one replaces it, which leaves half a day for calls and for
 * Cloudflare to be back.
 */
const LASTS = 24 * 3600;
const RENEW = 12 * 3600; // seconds
/** Seconds before trying again after a failure, doubled each time, up to the most. */
const AGAIN = 30;
const MOST_AGAIN = 3600;
/**
 * Two ways in are enough: the quick one, and one that looks like any web page to a strict network. Browsers get slow
 * with many more.
 */
const WAYS = /^(turn:[^?]+:3478\?transport=udp|turns:[^?]+:443\?transport=tcp)$/;

/** The part of Cloudflare's answer that browsers need. */
function relayIn(answer: unknown): Relay {
  const servers = (answer as { iceServers?: unknown } | null)?.iceServers;
  for (const s of Array.isArray(servers) ? servers : []) {
    if (typeof s?.username !== 'string' || typeof s.credential !== 'string' || !Array.isArray(s.urls)) continue;
    const urls = s.urls.filter((u: unknown) => typeof u === 'string' && WAYS.test(u));
    if (urls.length) return { urls, username: s.username, credential: s.credential };
  }
  throw new Error('No relay in Cloudflare’s answer');
}

type Ports = {
  ready: () => void;
  failed: (e: unknown) => void;
  get?: typeof fetch;
  now?: () => number;
  later?: (run: () => void, ms: number) => void;
};

/** Keeps a login at hand, so nobody waits for one to join a call. `ready` hears of each new one. */
export class Relays {
  private relay?: Relay;
  /** When it runs out. */
  until = 0;
  private failures = 0;
  private id: string;
  private token: string;
  private ports: Ports;
  constructor(id: string, token: string, ports: Ports) {
    this.id = id;
    this.token = token;
    this.ports = ports;
  }
  private now() {
    return (this.ports.now ?? Date.now)();
  }
  /** The login to use now, if there is one that still works. */
  get current() {
    return this.now() < this.until ? this.relay : undefined;
  }
  async renew(): Promise<void> {
    const {
      get = fetch,
      later = (run, ms) => {
        setTimeout(run, ms).unref();
      },
    } = this.ports;
    let wait = RENEW;
    try {
      const asked = this.now();
      const res = await get(
        `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(this.id)}/credentials/generate-ice-servers`,
        {
          method: 'POST',
          headers: { authorization: `Bearer ${this.token}`, 'content-type': 'application/json' },
          body: JSON.stringify({ ttl: LASTS }),
          signal: AbortSignal.timeout(10_000),
        },
      );
      if (!res.ok) throw new Error(`Cloudflare answered ${res.status}`);
      this.relay = relayIn(await res.json());
      this.until = asked + LASTS * 1000;
      this.failures = 0;
      this.ports.ready();
    } catch (e) {
      wait = Math.min(MOST_AGAIN, AGAIN * 2 ** this.failures++);
      this.ports.failed(e);
    }
    later(() => void this.renew(), wait * 1000);
  }
}
