// Serves the page: whatever the build put in dist/, and nothing else.
import { readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { fileURLToPath } from 'node:url';
import serve from '@fastify/static';
import fastify, { type FastifyReply } from 'fastify';
import { admin, type Admin } from './admin.ts';
import { MOST_BODY } from './bugs.ts';

/** The names of built files change with their contents, so a browser (and Cloudflare, which overrides no-cache on scripts) may keep them for good. Only the page itself is asked for anew. */
const PAGE = /^\/((index|privacy)\.html)?$/, BUILT = /^\/assets\/[\w-]+(\.[\w-]+)*$/;

const DIST = new URL('../../dist/', import.meta.url);
/** Which build is being served, as the page knows its own (vite.config.ts). Nothing in development. */
export function buildOf(dist = DIST) {
  try { return readFileSync(new URL('build.txt', dist), 'utf8').trim(); } catch { return ''; }
}
/** Nobody may remember that something wasn't there: the next version may have it. */
const say = (res: FastifyReply, code: number, text: string) => res.code(code).header('cache-control', 'no-store').type('text/plain; charset=utf-8').send(text);

/** Only from inside the container: visitors, the tunnel and Caddy all arrive through Docker's port, from another address. */
const INSIDE = /^(127\.\d+\.\d+\.\d+|::1|::ffff:127\.\d+\.\d+\.\d+)$/;

/**
 * Anyone's address is worked out from the request itself, in limits.ts: Fastify isn't told to trust a proxy.
 * `status` answers GET /status, which the deploy asks to find out whether anyone is still playing. `failed` hears of anything that broke.
 * `journal` finds a match's journal (journals.ts) for GET /journals/<id>, as a file to download.
 * With `panel`, there is an admin page at /admin (admin.ts). With `deploy`, GET /deploy streams what a deploy is doing (deploy.ts).
 * With `bug`, POST /bugs takes a bug report (bugs.ts), and answers with why not if it doesn't.
 */
export async function web(dist = DIST, status?: () => object, failed: (e: unknown) => void = console.error, journal?: (id: string) => Promise<string | null>, panel?: Admin,
  deploy?: (req: IncomingMessage, res: ServerResponse) => void, bug?: (raw: unknown, req: IncomingMessage) => { code: number; text: string } | null) {
  // A request has no body but a bug report, and has to arrive in good time. An idle connection is let go as quickly as Node would.
  const app = fastify({
    bodyLimit: 1024, requestTimeout: 30_000, keepAliveTimeout: 5000, exposeHeadRoutes: true,
    // A path it can't even read, which it would otherwise answer by itself and repeat back.
    frameworkErrors: (_e, _req, res) => { say(res as unknown as FastifyReply, 404, 'Not found'); },
  });
  await app.register(serve, {
    root: fileURLToPath(dist), suppressWarning: true, dotfiles: 'ignore', cacheControl: false,
    preCompressed: true, // the build leaves .br and .gz beside each file
    allowedPath: path => PAGE.test(path) || BUILT.test(path),
    setHeaders: (res, path) => { res.header('cache-control', /[\\/]assets[\\/]/.test(path) ? 'public, max-age=31536000, immutable' : 'no-cache'); },
  });
  // The page for a TV, at an address short enough to type with a remote.
  app.get('/tv', (_req, res) => res.header('cache-control', 'no-cache').sendFile('/index.html'));
  app.get('/tv/', (_req, res) => res.redirect('/tv'));
  // What the site does with what it learns of its visitors, and the terms of using it (shared/client/public/privacy.html).
  app.get('/privacy', (_req, res) => res.header('cache-control', 'no-cache').sendFile('/privacy.html'));
  if (journal) app.get<{ Params: { id: string } }>('/journals/:id', async (req, res) => {
    const id = req.params.id.replace(/\.jsonl$/, ''), text = await journal(id);
    if (text === null) return say(res, 404, 'Not found');
    return res.header('cache-control', 'no-store').header('content-disposition', `attachment; filename="${id}.jsonl"`).type('application/x-ndjson; charset=utf-8').send(text);
  });
  if (panel) admin(app, panel);
  if (bug) app.post('/bugs', { bodyLimit: MOST_BODY }, async (req, res) => {
    const no = bug(req.body, req.raw);
    return no ? say(res, no.code, no.text) : res.code(204).header('cache-control', 'no-store').send();
  });
  // Held open, and written to as it changes.
  if (deploy) app.get('/deploy', { exposeHeadRoute: false }, (req, res) => {
    res.hijack();
    deploy(req.raw, res.raw);
  });
  if (status) app.get('/status', (req, res) => INSIDE.test(req.socket.remoteAddress ?? '') ? res.header('cache-control', 'no-store').send(status()) : say(res, 404, 'Not found'));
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
