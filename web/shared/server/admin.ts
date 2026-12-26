// The admin page and its live readings. There is one password, ADMIN_PASSWORD,
// and no accounts. Signing in leaves a cookie that the browser keeps for as long as it may and sends back for good. It
// is
// worked out from the password, so changing the password signs everyone out, and nothing about it is kept on the
// server.
// It goes with every request to the site, so that a game's connection knows an admin is playing (signedInAs).
import { createHmac, timingSafeEqual } from 'node:crypto';
import { Readable } from 'node:stream';
import type { IncomingMessage } from 'node:http';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { Window } from './limits.ts';
import { ID, type Kept } from './journals.ts';
import type { Diagnostics } from '../monitor.ts';
import type { Monitor } from './monitor.ts';
import { Live } from './live.ts';
import { CODE, type Phase } from '../protocol.ts';

/** A room open now, as the admin page lists it. */
export type OpenRoom = {
  code: string;
  game: string;
  phase: Phase;
  host: number;
  spectators: number;
  players: { id: number; name: string; connected: boolean }[];
};

export type Admin = {
  password: string;
  apply(id: string): boolean;
  /** Each game's id and name, in the order the home page has them. */
  games: { id: string; name: string }[];
  list(): Promise<Kept[]>;
  read(id: string): Promise<string | null>;
  monitor?: Pick<Monitor, 'update' | 'page' | 'snapshot' | 'mark' | 'incident'>;
  version?(): number;
  details?(id: string): Promise<Diagnostics | null>;
  /** The rooms open now, newest first. */
  rooms(): OpenRoom[];
  /** Makes that player the host of that room, if both are there and the player is connected. Whether it did. */
  makeHost(code: string, id: number, instance?: string): boolean;
  /** Who is asking, so that wrong passwords can only be tried so often. */
  visitor(req: IncomingMessage): string;
};

const COOKIE = 'admin';
const MARK = z.object({
  instance: z.string().regex(/^[a-f0-9]{16}$/),
  match: z.int().positive(),
  player: z.int().positive().optional(),
  line: z.int().nonnegative(),
  seconds: z.int().nonnegative(),
  note: z.string().max(180),
});
/** The login cookie lasts up to 400 days. Only a successful login can set it. */
const KEEP_S = 400 * 24 * 3600;
const GAME = /^[a-z-]{1,40}$/;
const ROOM = /^(?:[A-Z0-9]{3}|quick-[0-9a-f-]{36})$/;

const tokenOf = (password: string) => createHmac('sha256', password).update('bonus-room admin').digest('base64url');
const same = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};
const cookieOf = (req: { headers: IncomingMessage['headers'] }) => {
  for (const part of String(req.headers.cookie ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return v.join('=');
  }
  return '';
};
/** Only over https may the cookie be Secure, and the tunnel and Caddy both say when it was. */
const secure = (req: FastifyRequest) => req.headers['x-forwarded-proto'] === 'https';
const setCookie = (req: FastifyRequest, res: FastifyReply, value: string, age: number) =>
  res.header('set-cookie', [
    `${COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax${secure(req) ? '; Secure' : ''}`,
    // One from before it went with every request, which would otherwise outlast signing out.
    ...(age ? [] : [`${COOKIE}=; Path=/admin; Max-Age=0; HttpOnly; SameSite=Lax${secure(req) ? '; Secure' : ''}`]),
  ]);
/**
 * Whether a request, such as the one a game's connection opened with, comes from someone signed in to the admin page
 * with `password`.
 */
export const signedInAs = (password: string | undefined, req: IncomingMessage) =>
  !!password && same(cookieOf(req), tokenOf(password));

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const size = (n: number) =>
  n < 1024 ? `${n} B` : n < 1 << 20 ? `${(n / 1024).toFixed(0)} KB` : `${(n / (1 << 20)).toFixed(1)} MB`;
const back = '<a href="/admin">All rooms</a>';

function template(html: string | null) {
  return (
    html?.replaceAll('="./assets/', '="/assets/') ??
    '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Admin</title><body><div id="panel"></div></body></html>'
  );
}

export function admin(app: FastifyInstance, a: Admin, site: { readonly admin: string | null }) {
  const page = (content: string, panel = true) =>
    template(site.admin).replace('<div id="panel"></div>', () =>
      panel
        ? `<script type="application/json" id="games">${JSON.stringify(a.games).replaceAll('<', '\\u003c')}</script><div id="panel"><p class="loading">Opening Bonus Room…</p><noscript>${content}</noscript></div>`
        : content,
    );
  const login = (error = '', next = '') =>
    page(
      `<main class="signin"><form method="post" action="/admin/login">
    <a class="brand" href="/">Bonus Room</a><h1>Admin</h1>
    ${error ? `<p class="error" role="alert">${esc(error)}</p>` : ''}
    <input type="hidden" name="next" value="${esc(next)}">
    <label for="password">Password</label><input id="password" type="password" name="password" autocomplete="current-password" autofocus required>
    <button class="primary">Sign in</button></form></main>`,
      false,
    );
  const live = a.monitor && new Live((code, first, issue) => a.monitor!.update(code, a.version?.() ?? 0, first, issue));
  app.server.on('close', () => live?.close());
  const token = tokenOf(a.password);
  const tries = new Window(10, 600_000);
  setInterval(() => tries.sweep(), 600_000).unref();
  const html = (res: FastifyReply, code: number, body: string) =>
    res
      .code(code)
      .header('cache-control', 'no-store')
      .header('referrer-policy', 'no-referrer')
      .header('x-frame-options', 'DENY')
      .type('text/html; charset=utf-8')
      .send(body);
  // Never renew on reads. A delayed response from another tab mustn't undo a logout.
  const signedIn = (req: FastifyRequest) => same(cookieOf(req), token);
  const check = (req: FastifyRequest, res: FastifyReply) => {
    res.header('cache-control', 'no-store');
    if (signedIn(req)) return true;
    res.code(401).send({ error: 'Sign in again.' });
    return false;
  };

  app.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string' }, (_req, body, done) =>
    done(null, new URLSearchParams(body as string)),
  );

  app.get('/admin/deploy', (req, res) => res.header('cache-control', 'no-store').send({ allowed: signedIn(req) }));
  app.post('/admin/deploy', (req, res) => {
    if (!signedIn(req)) return res.code(403).send();
    const id = req.headers['x-apply-deploy'];
    return res.code(typeof id === 'string' && a.apply(id) ? 202 : 409).send();
  });

  const requestedRoom = (value: unknown = '') =>
    typeof value === 'string' && (!value || ROOM.test(value)) ? value : null;
  app.get<{ Querystring: { room?: string } }>('/admin/api/live', { exposeHeadRoute: false }, (req, res) => {
    if (!check(req, res)) return;
    const code = requestedRoom(req.query.room);
    if (code === null) return res.code(400).send();
    if (!live) return res.code(503).send();
    res.hijack();
    live.open(res.raw, code);
  });
  app.get<{ Querystring: { room?: string } }>('/admin/api/snapshot', (req, res) => {
    if (!check(req, res)) return;
    const code = requestedRoom(req.query.room);
    if (code === null) return res.code(400).send();
    return a.monitor ? res.send(a.monitor.update(code, a.version?.() ?? 0, true)) : res.code(503).send();
  });
  app.get('/admin/api/matches', async (req, res) => {
    if (!check(req, res)) return;
    return res.send((await a.list()).map(k => ({ ...k, at: +k.at })));
  });
  app.get<{ Params: { id: string } }>('/admin/api/matches/:id', async (req, res) => {
    if (!check(req, res)) return;
    if (!ID.test(req.params.id)) return res.code(404).send();
    return res.send({ details: (await a.details?.(req.params.id)) ?? null });
  });
  app.get<{ Params: { id: string }; Querystring: { match?: string } }>('/admin/api/issues/:id', async (req, res) => {
    if (!check(req, res)) return;
    const { id } = req.params;
    const { match } = req.query;
    if (!/^[0-9a-f]{16}$/.test(id) || (match !== undefined && (typeof match !== 'string' || !ID.test(match))))
      return res.code(400).send();
    const issue = a.monitor?.incident(id) ?? (match && (await a.details?.(match))?.issues.find(i => i.id === id));
    return res.send({ issue: issue ?? null });
  });
  app.get<{
    Params: { code: string };
    Querystring: { instance?: string; match?: string; from?: string; snapshot?: string };
  }>('/admin/api/rooms/:code/log', async (req, res) => {
    if (!check(req, res)) return;
    const { code } = req.params;
    const { instance, match, from } = req.query;
    if (
      !ROOM.test(code) ||
      typeof instance !== 'string' ||
      !/^[0-9a-f]{16}$/.test(instance) ||
      typeof match !== 'string' ||
      !/^\d{1,9}$/.test(match) ||
      (from !== undefined && (typeof from !== 'string' || !/^\d{1,9}$/.test(from)))
    )
      return res.code(400).send();
    const place = { room: code, instance, match: Number(match) };
    if (req.query.snapshot === '1') {
      const lines = a.monitor?.snapshot(place);
      if (lines)
        return res.type('application/x-ndjson; charset=utf-8').send(Readable.from(lines, { objectMode: false }));
    } else {
      const result = a.monitor?.page(place, from === undefined ? undefined : Number(from));
      if (result) return res.send(result);
    }
    // A final request may race an early stop or a rematch. The next live update will link to the saved file.
    const ended = (await a.list()).some(f => f.place?.instance === instance && f.place.match === place.match);
    return res.code(ended ? 204 : 404).send();
  });

  const marks = new Window(30, 60_000);
  app.post<{ Params: { code: string } }>('/admin/api/rooms/:code/mark', (req, res) => {
    if (!check(req, res)) return;
    if (req.headers['x-admin-action'] !== 'mark') return res.code(403).send();
    const parsed = MARK.safeParse(req.body);
    if (!parsed.success || !ROOM.test(req.params.code)) return res.code(400).send();
    if (!marks.take('admin')) return res.code(429).send();
    const item = a.monitor?.mark(req.params.code, parsed.data);
    return item ? res.send(item) : res.code(409).send();
  });

  // These links and forms also work without the client bundle. No match data is loaded just to open the dashboard.
  const paths = [
    '/admin',
    '/admin/',
    '/admin/games',
    '/admin/games/:game',
    '/admin/rooms/:code',
    '/admin/rooms/:code/players/:player',
    '/admin/rooms/:code/log',
    '/admin/matches',
    '/admin/matches/:id',
    '/admin/issues',
    '/admin/issues/:issue',
    '/admin/server',
  ];
  for (const path of paths)
    app.get<{ Params: { game?: string; code?: string; player?: string; id?: string; issue?: string } }>(
      path,
      async (req, res) => {
        const home = path === '/admin' || path === '/admin/';
        if (!signedIn(req))
          return home || req.headers.accept?.includes('text/html')
            ? html(res, 200, login('', req.url))
            : res.redirect('/admin');
        const { code, game, player, id, issue } = req.params;
        if (
          (game && !GAME.test(game)) ||
          (code && !ROOM.test(code)) ||
          (id && !ID.test(id)) ||
          (player && !/^-?\d{1,9}$/.test(player)) ||
          (issue && !/^[0-9a-f]{16}$/.test(issue))
        )
          return html(res, 404, page(back, false));
        let content = back;
        if (home || path === '/admin/games') {
          content =
            a
              .rooms()
              .map(r => `<p><a href="/admin/rooms/${esc(r.code)}">${esc(r.code)}</a></p>`)
              .join('') + a.games.map(g => `<p><a href="/admin/games/${esc(g.id)}">${esc(g.name)}</a></p>`).join('');
        } else if (code) {
          const room = a.rooms().find(r => r.code === code);
          const instance = new URLSearchParams(req.url.split('?')[1]).get('instance');
          if (
            instance &&
            /^[a-f0-9]{16}$/.test(instance) &&
            (!room || ('instance' in room && room.instance !== instance))
          ) {
            return html(
              res,
              200,
              page(`${back}<p>That room is closed. Open the saved match logs for its history.</p>`),
            );
          }
          if (!room) return html(res, 404, page(`${back}<p>That room is closed.</p>`));
          for (const p of room.players)
            content +=
              `<p>${esc(p.name)}${p.id === room.host ? ' · Host' : p.connected ? '' : ' · Away'}</p>` +
              (room.host && p.connected && p.id !== room.host
                ? `<form method="post" action="/admin/rooms/${esc(room.code)}/host"><input type="hidden" name="id" value="${p.id}"><button>Make host</button></form>`
                : '');
        } else if (game) {
          for (const file of await a.list()) {
            if (file.game === game)
              content += `<p><a href="/admin/journals/${esc(file.id)}">Download ${esc(file.at.toISOString())} · ${size(file.bytes)}</a></p>`;
          }
        }
        return html(res, 200, page(content));
      },
    );

  app.post<{ Params: { code: string } }>('/admin/rooms/:code/host', (req, res) => {
    if (!signedIn(req)) return res.code(403).send();
    const { code } = req.params;
    const id = req.body instanceof URLSearchParams ? Number(req.body.get('id')) : NaN;
    if (!CODE.test(code)) return res.code(404).send();
    const instance = req.body instanceof URLSearchParams ? (req.body.get('instance') ?? undefined) : undefined;
    const done = Number.isInteger(id) && a.makeHost(code, id, instance);
    if (req.headers.accept === 'application/json')
      return res
        .header('cache-control', 'no-store')
        .code(done ? 200 : 409)
        .send({ done });
    return res
      .code(303)
      .header('location', `/admin/rooms/${code}${done ? '' : '?failed'}`)
      .send();
  });

  app.get<{ Params: { id: string } }>('/admin/journals/:id', async (req, res) => {
    if (!signedIn(req)) return res.redirect('/admin');
    const id = req.params.id.replace(/\.jsonl$/, '');
    const text = ID.test(id) ? await a.read(id) : null;
    if (text === null) return html(res, 404, page(back + '<p>That match file is gone.</p>', false));
    return res
      .header('cache-control', 'no-store')
      .header('content-disposition', `attachment; filename="${id}.jsonl"`)
      .type('application/x-ndjson; charset=utf-8')
      .send(text);
  });

  app.post('/admin/login', async (req, res) => {
    const who = a.visitor(req.raw);
    const to = req.body instanceof URLSearchParams ? req.body.get('next') : null;
    const safe = to && /^\/admin(?:[/?]|$)/.test(to) && !/[\\\p{C}]/u.test(to) ? new URL(to, 'http://localhost') : null;
    const next = safe && /^\/admin(?:\/|$)/.test(safe.pathname) ? safe.pathname + safe.search + safe.hash : '/admin';
    if (tries.full(who)) return html(res, 429, login('Too many tries. Try again in a few minutes.'));
    const given = req.body instanceof URLSearchParams ? (req.body.get('password') ?? '') : '';
    if (!same(tokenOf(given), token)) {
      tries.take(who);
      return html(res, 401, login('That isn’t the password.', next));
    }
    setCookie(req, res, token, KEEP_S);
    return res.code(303).header('cache-control', 'no-store').header('location', next).send();
  });

  app.post('/admin/logout', async (req, res) => {
    if (same(cookieOf(req), token)) live?.close();
    setCookie(req, res, '', 0);
    return res.code(303).header('location', '/admin').send();
  });
}
