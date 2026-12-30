// The front door on Cloudflare: sends what the build made from Cloudflare's own copy, and passes everything that needs
// the game server on to it, through the tunnel. It keeps nothing and decides nothing about rooms. As someone connects, it
// asks the coordinator (coordinator.ts) which server has their room.
//
// Files under /assets/ never get here unless Cloudflare has no such file (run_worker_first in wrangler.jsonc). Then the
// game server is asked, which keeps the files of older pages for tabs that are still open.

import type { Routed } from '../shared/coordination.ts';

export { Coordinator } from './coordinator.ts';

/** Said to the game server, which believes who the visitor is only along with the secret (shared/server/limits.ts). */
const SECRET = 'x-bonus-room-edge';
const VISITOR = 'x-bonus-room-visitor';
/** Which server the visitor is meant for, and which run of it (shared/server/coordinator.ts). */
const SERVER = 'x-bonus-room-server';
const EPOCH = 'x-bonus-room-epoch';
/** On every page sent from here, so that scripts/deploy.sh can tell whether visitors come this way. */
const SERVED = 'x-bonus-room-served';

type Env = {
  ASSETS: { fetch(request: Request): Promise<Response> };
  /** Where the game server is, at a hostname of its own that no Worker is on. */
  ORIGIN: string;
  /** The same as the game server's EDGE_SECRET. */
  EDGE_SECRET?: string;
  /** The name of the one server there is, which is the one at ORIGIN. The same as its SERVER_ID. */
  SERVER_ID?: string;
  /** The same as the game server's COORDINATOR_KEY. Without one, nothing is coordinated. */
  COORDINATOR_KEY?: string;
  COORDINATOR?: {
    getByName(name: string): { fetch(url: string, init?: RequestInit): Promise<Response> };
  };
};

/** The pages, as the game server has them too (shared/server/web.ts). */
const PAGES: Record<string, string> = {
  '/': '/index.html',
  '/index.html': '/index.html',
  '/tv': '/index.html',
  '/privacy': '/privacy.html',
  '/privacy.html': '/privacy.html',
  '/steam-deck.sh': '/steam-deck.sh',
};
/** All the game server is asked for. Not /status or /drain, which are only for whoever deploys. */
const DYNAMIC = /^\/(ws|quick|deploy|admin|admin\/.*|journals\/[^/]+|assets\/[^/]+)$/;

/** There is one coordinator for everyone. */
const GLOBAL = 'global';
/** What a server may ask of it, and the most it may say. */
const COORDINATION = /^\/coordinator(\/(?:report|claim|release|status))$/;
const MOST_SAID = 100_000;
/** A visitor waits for it no longer than this. */
const ROUTE_WITHIN_MS = 1000;

const say = (status: number, text: string) =>
  new Response(text, {
    status,
    headers: { 'cache-control': 'no-store', 'content-type': 'text/plain; charset=utf-8' },
  });

async function page(request: Request, env: Env, file: string) {
  const found = await env.ASSETS.fetch(new Request(new URL(file, request.url), request));
  const response = new Response(found.body, found);
  response.headers.set('cache-control', 'no-cache');
  response.headers.set(SERVED, 'edge');
  return response;
}

const digest = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
/** Without giving away by how long it takes how much of it was right. */
async function same(a: string, b: string) {
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  return x.reduce((wrong, v, i) => wrong | (v ^ y[i]), 0) === 0;
}

/** A game server asks the coordinator. To anyone else there is nothing here. */
async function coordinate(request: Request, env: Env, path: string) {
  const { COORDINATOR, COORDINATOR_KEY, SERVER_ID } = env;
  if (!COORDINATOR || !COORDINATOR_KEY || !SERVER_ID || request.method !== 'POST') return say(404, 'Not found');
  if (!(await same(request.headers.get('authorization') ?? '', `Bearer ${COORDINATOR_KEY}`)))
    return say(404, 'Not found');
  const body = await request.text();
  if (body.length > MOST_SAID) return say(413, 'Too long');
  let server: unknown;
  try {
    server = JSON.parse(body)?.server;
  } catch {
    return say(400, 'Invalid request');
  }
  // The key is this server's alone.
  if (server !== SERVER_ID) return say(403, 'Unknown server');
  try {
    const answer = await COORDINATOR.getByName(GLOBAL).fetch(`https://coordinator${path}`, { method: 'POST', body });
    return new Response(answer.body, {
      status: answer.status,
      headers: { 'cache-control': 'no-store', 'content-type': 'application/json' },
    });
  } catch {
    return say(503, 'The coordinator isn’t answering');
  }
}

/**
 * Which server the coordinator says has the room in `?room=`, or takes new ones. Null if it can't say, or not in time.
 * There is one server in any case, which then decides by itself.
 */
async function route(env: Env, url: URL): Promise<Routed> {
  if (!env.COORDINATOR || !env.COORDINATOR_KEY) return null;
  const code = encodeURIComponent(url.searchParams.get('room') ?? '');
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>(done => {
    timer = setTimeout(done, ROUTE_WITHIN_MS, null);
  });
  try {
    const answer = env.COORDINATOR.getByName(GLOBAL)
      .fetch(`https://coordinator/route?code=${code}`)
      .then(async r => (r.ok ? ((await r.json()) as Routed) : null));
    const to = await Promise.race([answer, late]);
    return to?.server === env.SERVER_ID ? to : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function origin(request: Request, env: Env, url: URL, to?: Routed) {
  const there = new URL(env.ORIGIN);
  // Misconfigured, it must not ask itself, or say who is visiting without the game server being able to believe it.
  if (!env.EDGE_SECRET || there.host === url.host) return say(503, 'Bonus Room isn’t set up here yet');
  if (request.headers.get(SECRET) === env.EDGE_SECRET) return say(508, 'Loop detected');
  const headers = new Headers(request.headers);
  headers.set(SECRET, env.EDGE_SECRET);
  headers.set(VISITOR, request.headers.get('cf-connecting-ip') ?? '');
  headers.set('x-forwarded-proto', url.protocol.slice(0, -1));
  headers.delete(SERVER);
  headers.delete(EPOCH);
  if (to) {
    headers.set(SERVER, to.server);
    headers.set(EPOCH, String(to.epoch));
  }
  there.pathname = url.pathname;
  there.search = url.search;
  try {
    // As it is, whatever it is: a WebSocket, a stream, a redirect or a cookie.
    return await fetch(new Request(there, new Request(request, { headers, redirect: 'manual' })));
  } catch {
    return say(502, 'The game server isn’t answering');
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const coordination = COORDINATION.exec(path);
    if (coordination) return coordinate(request, env, coordination[1]);
    // Pages loaded before the switch to /ws reconnect at /.
    const upgrade = request.headers.get('upgrade')?.toLowerCase() === 'websocket';
    if (upgrade && (path === '/' || path === '/ws')) return origin(request, env, url, await route(env, url));
    if (DYNAMIC.test(path)) return origin(request, env, url);
    if (request.method !== 'GET' && request.method !== 'HEAD') return say(404, 'Not found');
    if (path === '/tv/') return new Response(null, { status: 302, headers: { location: '/tv' } });
    return Object.hasOwn(PAGES, path) ? page(request, env, PAGES[path]) : say(404, 'Not found');
  },
};
