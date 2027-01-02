// The front door on Cloudflare: sends what the build made from Cloudflare's own copy, and passes everything that needs
// the game server on to it, through the tunnel. It keeps nothing and decides nothing about rooms.
//
// Files under /assets/ never get here unless Cloudflare has no such file (run_worker_first in wrangler.jsonc). Then the
// game server is asked, which keeps the files of older pages for tabs that are still open.

/** Said to the game server, which believes who the visitor is only along with the secret (shared/server/limits.ts). */
const SECRET = 'x-bonus-room-edge';
const VISITOR = 'x-bonus-room-visitor';
/** On every page sent from here, so that scripts/deploy.sh can tell whether visitors come this way. */
const SERVED = 'x-bonus-room-served';

type Env = {
  ASSETS: { fetch(request: Request): Promise<Response> };
  /** Where the game server is, at a hostname of its own that no Worker is on. */
  ORIGIN: string;
  /** The same as the game server's EDGE_SECRET. */
  EDGE_SECRET?: string;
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

async function origin(request: Request, env: Env, url: URL) {
  const to = new URL(env.ORIGIN);
  // Misconfigured, it must not ask itself, or say who is visiting without the game server being able to believe it.
  if (!env.EDGE_SECRET || to.host === url.host) return say(503, 'Bonus Room isn’t set up here yet');
  if (request.headers.get(SECRET) === env.EDGE_SECRET) return say(508, 'Loop detected');
  const headers = new Headers(request.headers);
  headers.set(SECRET, env.EDGE_SECRET);
  headers.set(VISITOR, request.headers.get('cf-connecting-ip') ?? '');
  headers.set('x-forwarded-proto', url.protocol.slice(0, -1));
  to.pathname = url.pathname;
  to.search = url.search;
  try {
    // As it is, whatever it is: a WebSocket, a stream, a redirect or a cookie.
    return await fetch(new Request(to, new Request(request, { headers, redirect: 'manual' })));
  } catch {
    return say(502, 'The game server isn’t answering');
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    // Pages loaded before the switch to /ws reconnect at /.
    if (path === '/' && request.headers.get('upgrade')?.toLowerCase() === 'websocket') return origin(request, env, url);
    if (DYNAMIC.test(path)) return origin(request, env, url);
    if (request.method !== 'GET' && request.method !== 'HEAD') return say(404, 'Not found');
    if (path === '/tv/') return new Response(null, { status: 302, headers: { location: '/tv' } });
    return Object.hasOwn(PAGES, path) ? page(request, env, PAGES[path]) : say(404, 'Not found');
  },
};
