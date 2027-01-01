// The admin page and its live readings: what is served to someone signed in (adminLogin.ts), and what they can do.
import type { IncomingMessage } from 'node:http';
import { Readable } from 'node:stream';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { Diagnostics, NewRoom } from '../monitor.ts';
import { CODE, MAX_LOBBY_MESSAGE, type Help, type Phase } from '../protocol.ts';
import { Login } from './adminLogin.ts';
import { ALL_ROOMS, gameContent, homeContent, loginPage, panelPage, plainPage, roomContent } from './adminPages.ts';
import { ID, type Kept } from './journals.ts';
import { Window } from './limits.ts';
import { Live } from './live.ts';
import { HELP } from './messages.ts';
import type { Monitor } from './monitor.ts';
import { sendJournal } from './replies.ts';

export { signedInAs } from './adminLogin.ts';

/** A room open now, as the admin page lists it. */
export type OpenRoom = {
  code: string;
  game: string;
  phase: Phase;
  host: number;
  spectators: number;
  players: { id: number; name: string; connected: boolean }[];
};

/** The rooms may be on other threads. */
type Soon<T> = T | Promise<T>;
type Later<F> = F extends (...args: infer A) => infer R ? (...args: A) => Soon<R> : never;
type Readings = Pick<Monitor, 'update' | 'page' | 'snapshot' | 'mark' | 'incident'>;

export type Admin = {
  password: string;
  apply(id: string): boolean;
  /** Each game's id and name, in the order the home page has them. */
  games: { id: string; name: string }[];
  list(): Promise<Kept[]>;
  read(id: string): Promise<string | null>;
  monitor?: { [K in keyof Readings]: Later<Readings[K]> };
  version?(): number;
  details?(id: string): Promise<Diagnostics | null>;
  /** The rooms open now, newest first. */
  rooms(): Soon<OpenRoom[]>;
  createRoom(input: NewRoom, ip: string): Soon<{ code: string; instance: string } | string>;
  releaseRoom(code: string, instance: string): Soon<boolean>;
  setLobbyMessage(code: string, instance: string, text: string): Soon<boolean>;
  /** Makes that player the host of that room, if both are there and the player is connected. Whether it did. */
  makeHost(code: string, id: number, instance?: string): Soon<boolean>;
  /** Does something for that player. Whether it could be done. */
  help(code: string, id: number, instance: string, help: Help): Soon<boolean>;
  /** Who is asking, so that wrong passwords can only be tried so often. */
  visitor(req: IncomingMessage): string;
};

const MARK = z.object({
  instance: z.string().regex(/^[a-f0-9]{16}$/),
  match: z.int().positive(),
  player: z.int().positive().optional(),
  line: z.int().nonnegative(),
  seconds: z.int().nonnegative(),
  note: z.string().max(180),
});
const GAME = /^[a-z-]{1,40}$/;
const ROOM = /^(?:[A-Z0-9]{3}|quick-[0-9a-f-]{36})$/;
/** An issue's id, or the one a room has for as long as it is open. */
const KEY = /^[0-9a-f]{16}$/;
const NEW_ROOM = z.strictObject({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .refine(code => !code || CODE.test(code))
    .default(''),
  text: z.string().max(MAX_LOBBY_MESSAGE).default(''),
  hours: z.literal([0, 1, 2, 'manual']).default(2),
});
const PLAYER = /^-?\d{1,9}$/;
const COUNT = /^\d{1,9}$/;
/** Whether one of these was given, and right. A query can hold a list where one was meant. */
const matches = (pattern: RegExp, value: unknown): value is string => typeof value === 'string' && pattern.test(value);

/** Every page of the dashboard. */
const PAGES = [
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
type PageParams = { game?: string; code?: string; player?: string; id?: string; issue?: string };

type Site = { readonly admin: string | null };
type Context = { app: FastifyInstance; panel: Admin; site: Site; login: Login };

export function admin(app: FastifyInstance, panel: Admin, site: Site) {
  const context = { app, panel, site, login: new Login(panel.password) };
  const { monitor } = panel;
  const live = monitor && new Live((code, first, issue) => monitor.update(code, panel.version?.() ?? 0, first, issue));
  app.server.on('close', () => live?.close());

  app.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string' }, (_req, body, done) =>
    done(null, new URLSearchParams(body as string)),
  );
  serveLogin(context, live);
  serveDeploy(context);
  serveReadings(context, live);
  serveMatches(context);
  serveRoomLog(context);
  serveMarks(context);
  serveRooms(context);
  serveHelp(context);
  servePages(context);
  serveMakeHost(context);
}

function serveRooms({ app, panel, login }: Context) {
  app.post('/admin/api/rooms', async (req, res) => {
    if (!check(login, req, res)) return;
    if (req.headers['x-admin-action'] !== 'create') return res.code(403).send();
    const input = NEW_ROOM.safeParse(req.body);
    if (!input.success) return res.code(400).send();
    const result = await panel.createRoom(input.data, panel.visitor(req.raw));
    if (typeof result === 'string') return res.code(409).send({ error: result });
    return res.code(201).send(result);
  });
  app.post<{ Params: { code: string } }>('/admin/api/rooms/:code/release', async (req, res) => {
    if (!check(login, req, res)) return;
    if (req.headers['x-admin-action'] !== 'release') return res.code(403).send();
    const { code } = req.params;
    const { instance } = (req.body ?? {}) as { instance?: unknown };
    if (!CODE.test(code) || !matches(KEY, instance)) return res.code(400).send();
    const done = await panel.releaseRoom(code, instance);
    return res.code(done ? 200 : 409).send({ done });
  });
  app.post<{ Params: { code: string } }>('/admin/api/rooms/:code/message', async (req, res) => {
    if (!check(login, req, res)) return;
    if (req.headers['x-admin-action'] !== 'message') return res.code(403).send();
    const { code } = req.params;
    const { instance, text } = (req.body ?? {}) as { instance?: unknown; text?: unknown };
    if (!CODE.test(code) || !matches(KEY, instance) || typeof text !== 'string') return res.code(400).send();
    const done = await panel.setLobbyMessage(code, instance, text);
    return res.code(done ? 200 : 409).send({ done });
  });
}

/** Answers a request for data that comes from nobody signed in, and says whether it did not have to. */
function check(login: Login, req: FastifyRequest, res: FastifyReply) {
  res.header('cache-control', 'no-store');
  if (login.has(req)) return true;
  res.code(401).send({ error: 'Sign in again.' });
  return false;
}

const html = (res: FastifyReply, code: number, body: string) =>
  res
    .code(code)
    .header('cache-control', 'no-store')
    .header('referrer-policy', 'no-referrer')
    .header('x-frame-options', 'DENY')
    .type('text/html; charset=utf-8')
    .send(body);

const field = (req: FastifyRequest, name: string) => (req.body instanceof URLSearchParams ? req.body.get(name) : null);

/** Where to go once signed in: only ever a page of the dashboard. */
function pageAfterLogin(wanted: string | null) {
  if (!wanted || !/^\/admin(?:[/?]|$)/.test(wanted) || /[\\\p{C}]/u.test(wanted)) return '/admin';
  const { pathname, search, hash } = new URL(wanted, 'http://localhost');
  return /^\/admin(?:\/|$)/.test(pathname) ? pathname + search + hash : '/admin';
}

function serveLogin({ app, panel, site, login }: Context, live: Live | undefined) {
  const tries = new Window(10, 600_000);
  setInterval(() => tries.sweep(), 600_000).unref();

  app.post('/admin/login', async (req, res) => {
    const visitor = panel.visitor(req.raw);
    const next = pageAfterLogin(field(req, 'next'));
    if (tries.full(visitor))
      return html(res, 429, loginPage(site.admin, 'Too many tries. Try again in a few minutes.'));
    if (!login.opensWith(field(req, 'password') ?? '')) {
      tries.take(visitor);
      return html(res, 401, loginPage(site.admin, 'That isn’t the password.', next));
    }
    login.signIn(req, res);
    return res.code(303).header('cache-control', 'no-store').header('location', next).send();
  });

  app.post('/admin/logout', async (req, res) => {
    if (login.has(req)) live?.close();
    login.signOut(req, res);
    return res.code(303).header('location', '/admin').send();
  });
}

function serveDeploy({ app, panel, login }: Context) {
  app.get('/admin/deploy', (req, res) => res.header('cache-control', 'no-store').send({ allowed: login.has(req) }));
  app.post('/admin/deploy', (req, res) => {
    if (!login.has(req)) return res.code(403).send();
    const id = req.headers['x-apply-deploy'];
    return res.code(typeof id === 'string' && panel.apply(id) ? 202 : 409).send();
  });
}

/** The room asked for, '' for none, or null if that can't be one. */
function requestedRoom(value: unknown = '') {
  return typeof value === 'string' && (!value || ROOM.test(value)) ? value : null;
}

function serveReadings({ app, panel, login }: Context, live: Live | undefined) {
  type Query = { Querystring: { room?: string } };
  app.get<Query>('/admin/api/live', { exposeHeadRoute: false }, (req, res) => {
    if (!check(login, req, res)) return;
    const code = requestedRoom(req.query.room);
    if (code === null) return res.code(400).send();
    if (!live) return res.code(503).send();
    res.hijack();
    live.open(res.raw, code);
  });
  app.get<Query>('/admin/api/snapshot', async (req, res) => {
    if (!check(login, req, res)) return;
    const code = requestedRoom(req.query.room);
    if (code === null) return res.code(400).send();
    if (!panel.monitor) return res.code(503).send();
    return res.send(await panel.monitor.update(code, panel.version?.() ?? 0, true));
  });
}

function serveMatches({ app, panel, site, login }: Context) {
  app.get('/admin/api/matches', async (req, res) => {
    if (!check(login, req, res)) return;
    return res.send((await panel.list()).map(k => ({ ...k, at: +k.at })));
  });
  app.get<{ Params: { id: string } }>('/admin/api/matches/:id', async (req, res) => {
    if (!check(login, req, res)) return;
    if (!ID.test(req.params.id)) return res.code(404).send();
    return res.send({ details: (await panel.details?.(req.params.id)) ?? null });
  });
  app.get<{ Params: { id: string }; Querystring: { match?: string } }>('/admin/api/issues/:id', async (req, res) => {
    if (!check(login, req, res)) return;
    const { id } = req.params;
    const { match } = req.query;
    if (!KEY.test(id) || (match !== undefined && !matches(ID, match))) return res.code(400).send();
    const recent = await panel.monitor?.incident(id);
    const issue = recent ?? (match && (await panel.details?.(match))?.issues.find(i => i.id === id));
    return res.send({ issue: issue ?? null });
  });
  app.get<{ Params: { id: string } }>('/admin/journals/:id', async (req, res) => {
    if (!login.has(req)) return res.redirect('/admin');
    const id = req.params.id.replace(/\.jsonl$/, '');
    const text = ID.test(id) ? await panel.read(id) : null;
    if (text !== null) return sendJournal(res, id, text);
    return html(res, 404, plainPage(site.admin, ALL_ROOMS + '<p>That match file is gone.</p>'));
  });
}

/** The journal of a match that is on: a page of it, or all there is so far. */
function serveRoomLog({ app, panel, login }: Context) {
  app.get<{
    Params: { code: string };
    Querystring: { instance?: string; match?: string; from?: string; snapshot?: string };
  }>('/admin/api/rooms/:code/log', async (req, res) => {
    if (!check(login, req, res)) return;
    const { code } = req.params;
    const { instance, match, from, snapshot } = req.query;
    if (!ROOM.test(code) || !matches(KEY, instance) || !matches(COUNT, match)) return res.code(400).send();
    if (from !== undefined && !matches(COUNT, from)) return res.code(400).send();
    const place = { room: code, instance, match: Number(match) };
    if (snapshot === '1') {
      const lines = await panel.monitor?.snapshot(place);
      if (lines)
        return res.type('application/x-ndjson; charset=utf-8').send(Readable.from(lines, { objectMode: false }));
    } else {
      const page = await panel.monitor?.page(place, from === undefined ? undefined : Number(from));
      if (page) return res.send(page);
    }
    // A final request may race an early stop or a rematch. The next live update will link to the saved file.
    const ended = (await panel.list()).some(f => f.place?.instance === instance && f.place.match === place.match);
    return res.code(ended ? 204 : 404).send();
  });
}

function serveMarks({ app, panel, login }: Context) {
  const marks = new Window(30, 60_000);
  app.post<{ Params: { code: string } }>('/admin/api/rooms/:code/mark', async (req, res) => {
    if (!check(login, req, res)) return;
    if (req.headers['x-admin-action'] !== 'mark') return res.code(403).send();
    const parsed = MARK.safeParse(req.body);
    if (!parsed.success || !ROOM.test(req.params.code)) return res.code(400).send();
    if (!marks.take('admin')) return res.code(429).send();
    const item = await panel.monitor?.mark(req.params.code, parsed.data);
    return item ? res.send(item) : res.code(409).send();
  });
}

/** What an admin does on behalf of someone in a room. */
function serveHelp({ app, panel, login }: Context) {
  type Params = { code: string; player: string };
  app.post<{ Params: Params }>('/admin/api/rooms/:code/players/:player/help', async (req, res) => {
    if (!check(login, req, res)) return;
    if (req.headers['x-admin-action'] !== 'help') return res.code(403).send();
    const { code, player } = req.params;
    const { instance, help } = (req.body ?? {}) as { instance?: unknown; help?: unknown };
    const parsed = HELP.safeParse(help);
    if (!parsed.success || !ROOM.test(code) || !COUNT.test(player) || !matches(KEY, instance))
      return res.code(400).send();
    const done = await panel.help(code, Number(player), instance, parsed.data);
    return res.code(done ? 200 : 409).send({ done });
  });
}

function servePages({ app, panel, site, login }: Context) {
  const page = (content: string) => panelPage(site.admin, panel.games, content);
  for (const path of PAGES) {
    const home = path === '/admin' || path === '/admin/';
    app.get<{ Params: PageParams }>(path, async (req, res) => {
      if (!login.has(req)) {
        if (!home && !req.headers.accept?.includes('text/html')) return res.redirect('/admin');
        return html(res, 200, loginPage(site.admin, '', req.url));
      }
      if (!sound(req.params)) return html(res, 404, plainPage(site.admin, ALL_ROOMS));
      const { code, game } = req.params;
      if (home || path === '/admin/games') return html(res, 200, page(homeContent(await panel.rooms(), panel.games)));
      if (code) {
        const room = (await panel.rooms()).find(r => r.code === code);
        const instance = new URLSearchParams(req.url.split('?')[1]).get('instance');
        if (replaced(room, instance))
          return html(
            res,
            200,
            page(`${ALL_ROOMS}<p>That room is closed. Open the saved match logs for its history.</p>`),
          );
        if (!room) return html(res, 404, page(`${ALL_ROOMS}<p>That room is closed.</p>`));
        return html(res, 200, page(roomContent(room)));
      }
      if (game) return html(res, 200, page(gameContent((await panel.list()).filter(f => f.game === game))));
      return html(res, 200, page(ALL_ROOMS));
    });
  }
}

/** Whether what a page's address names could be there. */
const sound = ({ game, code, id, player, issue }: PageParams) =>
  (!game || GAME.test(game)) &&
  (!code || ROOM.test(code)) &&
  (!id || ID.test(id)) &&
  (!player || PLAYER.test(player)) &&
  (!issue || KEY.test(issue));

/** Whether a link was to an earlier room than the one with its code now, if there is one. */
function replaced(room: OpenRoom | undefined, instance: string | null) {
  if (!instance || !KEY.test(instance)) return false;
  return !room || ('instance' in room && room.instance !== instance);
}

function serveMakeHost({ app, panel, login }: Context) {
  app.post<{ Params: { code: string } }>('/admin/rooms/:code/host', async (req, res) => {
    if (!login.has(req)) return res.code(403).send();
    const { code } = req.params;
    if (!CODE.test(code)) return res.code(404).send();
    const id = req.body instanceof URLSearchParams ? Number(field(req, 'id')) : NaN;
    const done = Number.isInteger(id) && (await panel.makeHost(code, id, field(req, 'instance') ?? undefined));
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
}
