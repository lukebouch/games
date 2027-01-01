// Serves the page: whatever the build put in dist/, and nothing else.
import type { IncomingMessage, ServerResponse } from 'node:http';
import serve from '@fastify/static';
import fastify, { type FastifyInstance, type FastifyReply } from 'fastify';
import { admin, type Admin } from './admin.ts';
import { trespassing } from './limits.ts';
import { say, sendJournal } from './replies.ts';
import { Site } from './site.ts';

/**
 * The names of built files change with their contents, so a browser (and Cloudflare, which overrides no-cache on
 * scripts) may keep them for good. Only the page itself is asked for anew.
 */
const PAGE = /^\/((index|privacy)\.html|steam-deck\.sh)?$/;
const BUILT = /^\/assets\/[\w-]+(\.[\w-]+)*$/;

/** The page this server was built with. */
export const DIST = new URL('../../dist/', import.meta.url);

/**
 * Only from inside the container: visitors, the tunnel and Caddy all arrive through Docker's port, from another
 * address.
 */
const INSIDE = /^(127\.\d+\.\d+\.\d+|::1|::ffff:127\.\d+\.\d+\.\d+)$/;

type Options = {
  site?: Site;
  /** Answers GET /status, which the deploy asks to find out whether anyone is still playing. */
  status?: () => object;
  /** Hears of anything that broke. */
  failed?: (e: unknown) => void;
  /** Finds a match's journal (journals.ts) for GET /journals/<id>, as a file to download. */
  journal?: (id: string) => Promise<string | null>;
  /** With one, there is an admin page at /admin (admin.ts). */
  panel?: Admin;
  /** Streams what a deploy is doing at GET /deploy (deploy.ts). */
  deploy?: (req: IncomingMessage, res: ServerResponse) => void;
  /** How many are in Quick Play, for GET /quick. */
  population?: () => number;
  /** Pauses new rooms for the deploy with that id, or lets them open again. */
  drain?: (id: string, cancel: boolean) => void;
};

/** Anyone's address is worked out from the request itself, in limits.ts: Fastify isn't told to trust a proxy. */
export async function web(options: Options = {}) {
  const { site = new Site(DIST), failed = console.error, journal, panel, deploy, population } = options;
  // A request has no body, and has to arrive in good time. An idle connection is let go as quickly as Node would.
  const app = fastify({
    bodyLimit: 1024,
    requestTimeout: 30_000,
    keepAliveTimeout: 5000,
    exposeHeadRoutes: true,
    // A path it can't even read, which it would otherwise answer by itself and repeat back.
    frameworkErrors: (_e, _req, res) => {
      say(res as unknown as FastifyReply, 404, 'Not found');
    },
  });
  app.addHook('onRequest', async (req, res) => {
    if (trespassing(req.raw)) return say(res, 404, 'Not found');
  });
  await servePages(app, site);
  if (journal) serveJournals(app, journal);
  if (panel) admin(app, panel, site);
  // Held open, and written to as it changes.
  if (deploy)
    app.get('/deploy', { exposeHeadRoute: false }, (req, res) => {
      res.hijack();
      deploy(req.raw, res.raw);
    });
  if (population)
    app.get('/quick', (_req, res) => res.header('cache-control', 'no-store').send({ players: population() }));
  if (options.status) serveStatus(app, options.status, options.drain);
  app.setNotFoundHandler((req, res) => {
    const unbuilt = req.method === 'GET' && PAGE.test(req.url.split('?')[0]);
    return unbuilt ? say(res, 500, 'Run npm run build first') : say(res, 404, 'Not found');
  });
  app.setErrorHandler((e: { statusCode?: number }, _req, res) => {
    const code = e.statusCode ?? 500;
    if (code >= 500) failed(e);
    return say(res, code, code >= 500 ? 'Something went wrong' : 'Not found');
  });
  await app.ready();
  return app.server;
}

async function servePages(app: FastifyInstance, site: Site) {
  await app.register(serve, {
    serve: false,
    suppressWarning: true,
    dotfiles: 'ignore',
    cacheControl: false,
    preCompressed: true, // the build leaves .br and .gz beside each file
    allowedPath: path => PAGE.test(path) || BUILT.test(path),
    setHeaders: (res, path) => {
      res.header('cache-control', /[\\/]assets[\\/]/.test(path) ? 'public, max-age=31536000, immutable' : 'no-cache');
    },
  });
  const sendPage = (res: FastifyReply, file: string) =>
    res.header('cache-control', 'no-cache').sendFile(file, site.dir);
  // Which files there are can change at any time, so each is looked for when it is asked for.
  app.get('/*', async (req, res) => {
    const path = req.url.split('?')[0];
    if (BUILT.test(path)) return res.sendFile(path, await site.holding(path));
    return PAGE.test(path) ? res.sendFile(path === '/' ? '/index.html' : path, site.dir) : res.callNotFound();
  });
  // The page for a TV, at an address short enough to type with a remote.
  app.get('/tv', (_req, res) => sendPage(res, '/index.html'));
  app.get('/tv/', (_req, res) => res.redirect('/tv'));
  // What the site does with what it learns of its visitors, and the terms of using it
  // (shared/client/public/privacy.html).
  app.get('/privacy', (_req, res) => sendPage(res, '/privacy.html'));
}

function serveJournals(app: FastifyInstance, journal: (id: string) => Promise<string | null>) {
  app.get<{ Params: { id: string } }>('/journals/:id', async (req, res) => {
    const id = req.params.id.replace(/\.jsonl$/, '');
    const text = await journal(id);
    return text === null ? say(res, 404, 'Not found') : sendJournal(res, id, text);
  });
}

/** Only for whoever deploys, from inside. */
function serveStatus(app: FastifyInstance, status: () => object, drain: Options['drain']) {
  app.get('/status', (req, res) =>
    INSIDE.test(req.socket.remoteAddress ?? '')
      ? res.header('cache-control', 'no-store').send(status())
      : say(res, 404, 'Not found'),
  );
  if (!drain) return;
  // Take the room count only after closing admission, in the same turn.
  app.post('/drain', (req, res) => {
    if (req.headers.origin !== undefined || !INSIDE.test(req.socket.remoteAddress ?? ''))
      return say(res, 404, 'Not found');
    const match = typeof req.body === 'string' && /^(renew|cancel) ([a-f0-9]{7}-[0-9]{13})$/.exec(req.body);
    if (!match) return say(res, 400, 'Invalid drain request');
    const [, action, id] = match;
    drain(id, action === 'cancel');
    return res.header('cache-control', 'no-store').send(status());
  });
}
