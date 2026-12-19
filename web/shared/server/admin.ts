// The admin page, at /admin: each game's recent matches, and their journals to download, and the rooms open now, whose host it can change. There is one password, ADMIN_PASSWORD,
// and no accounts. Signing in leaves a cookie that the browser keeps for as long as it may and sends back for good. It is
// worked out from the password, so changing the password signs everyone out, and nothing about it is kept on the server.
// It goes with every request to the site, so that a game's connection knows an admin is playing (signedInAs).
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { Window } from './limits.ts';
import type { Kept } from './journals.ts';
import { CODE, type Phase } from '../protocol.ts';

/** A room open now, as the admin page lists it. */
export type OpenRoom = { code: string; game: string; phase: Phase; host: number; spectators: number; players: { id: number; name: string; connected: boolean }[] };

export type Admin = {
  password: string;
  apply(id: string): boolean;
  /** Each game's id and name, in the order the home page has them. */
  games: { id: string; name: string }[];
  list(): Promise<Kept[]>;
  read(id: string): Promise<string | null>;
  /** The rooms open now, newest first. */
  rooms(): OpenRoom[];
  /** Makes that player the host of that room, if both are there and the player is connected. Whether it did. */
  makeHost(code: string, id: number): boolean;
  /** Who is asking, so that wrong passwords can only be tried so often. */
  visitor(req: IncomingMessage): string;
};

const COOKIE = 'admin';
/** The longest a browser will keep a cookie (Chrome's limit). Each visit starts it again. */
const KEEP_S = 400 * 24 * 3600;
const GAME = /^[a-z-]{1,40}$/;
const PHASE: Record<Phase, string> = { pick: 'Picking a game', setup: 'In the lobby', match: 'Playing', ended: 'Match over' };

const tokenOf = (password: string) => createHmac('sha256', password).update('bonus-room admin').digest('base64url');
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
const cookieOf = (req: { headers: IncomingMessage['headers'] }) => {
  for (const part of String(req.headers.cookie ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return v.join('=');
  }
  return '';
};
/** Only over https may the cookie be Secure, and the tunnel and Caddy both say when it was. */
const secure = (req: FastifyRequest) => req.headers['x-forwarded-proto'] === 'https';
const setCookie = (req: FastifyRequest, res: FastifyReply, value: string, age: number) => res.header('set-cookie', [
  `${COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax${secure(req) ? '; Secure' : ''}`,
  // One from before it went with every request, which would otherwise outlast signing out.
  ...(age ? [] : [`${COOKIE}=; Path=/admin; Max-Age=0; HttpOnly; SameSite=Lax${secure(req) ? '; Secure' : ''}`]),
]);
/** Whether a request, such as the one a game's connection opened with, comes from someone signed in to the admin page with `password`. */
export const signedInAs = (password: string | undefined, req: IncomingMessage) => !!password && same(cookieOf(req), tokenOf(password));

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const size = (n: number) => n < 1024 ? `${n} B` : n < 1 << 20 ? `${(n / 1024).toFixed(0)} KB` : `${(n / (1 << 20)).toFixed(1)} MB`;
const when = (d: Date) => `<time datetime="${d.toISOString()}">${d.toISOString().slice(0, 16).replace('T', ' ')} UTC</time>`;

function page(title: string, body: string, signedIn = false) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${esc(title)} · Admin</title><style>
:root{color-scheme:light dark;--fg:#1b1b1f;--dim:#6b6b76;--bg:#f6f5f2;--card:#fff;--line:#e4e2dc;--accent:#d2452c}
@media(prefers-color-scheme:dark){:root{--fg:#ecebe8;--dim:#9a9aa3;--bg:#141416;--card:#1d1d21;--line:#2e2e34;--accent:#ff6a4d}}
*{box-sizing:border-box}body{margin:0;font:15px/1.45 system-ui,sans-serif;color:var(--fg);background:var(--bg)}
main{max-width:760px;margin:0 auto;padding:32px 20px 64px}header{display:flex;align-items:center;gap:12px;margin-bottom:24px}
h1{font-size:22px;margin:0;flex:1}a{color:inherit}nav a{color:var(--dim);text-decoration:none}nav a:hover{color:var(--fg)}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;overflow:hidden}
table{width:100%;border-collapse:collapse}td,th{padding:10px 14px;text-align:left;border-top:1px solid var(--line)}
tr:first-child td,tr:first-child th{border-top:0}th.n{text-align:right}th{font-weight:600;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--dim)}
td.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--dim)}tr.row:hover{background:color-mix(in srgb,var(--line) 40%,transparent)}
.row a:not(.btn){text-decoration:none;display:block}.btn{padding:6px 14px;font-size:14px}.empty{padding:28px;text-align:center;color:var(--dim)}
button,.btn{font:inherit;border:0;border-radius:8px;padding:9px 16px;background:var(--accent);color:#fff;cursor:pointer;text-decoration:none;display:inline-block}
.ghost{background:none;color:var(--dim);padding:6px 10px}.ghost:hover{color:var(--fg)}
form.login{max-width:320px;margin:96px auto 0;display:grid;gap:12px}
input{font:inherit;padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:inherit}
.error{color:var(--accent);margin:0}h2{font-size:15px;margin:28px 0 10px}.tag{font-size:12px;color:var(--dim);margin-left:8px}
.inline{display:inline;margin:0}
</style></head><body><main>${signedIn ? `<header><h1>${esc(title)}</h1><form method="post" action="/admin/logout"><button class="ghost">Sign out</button></form></header>` : ''}${body}</main>
<script>for(const t of document.querySelectorAll('time'))t.textContent=new Date(t.dateTime).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})</script></body></html>`;
}

const login = (error = '') => page('Sign in', `<form class="login" method="post" action="/admin/login"><h1>Admin</h1>
${error ? `<p class="error">${esc(error)}</p>` : ''}<input type="password" name="password" placeholder="Password" autocomplete="current-password" autofocus required>
<button>Sign in</button></form>`);

export function admin(app: FastifyInstance, a: Admin) {
  const token = tokenOf(a.password), tries = new Window(10, 600_000);
  setInterval(() => tries.sweep(), 600_000).unref();
  const html = (res: FastifyReply, code: number, body: string) => res.code(code).header('cache-control', 'no-store').type('text/html; charset=utf-8').send(body);
  /** Whether they are signed in, keeping them so for another while if they are. */
  const signedIn = (req: FastifyRequest, res: FastifyReply) => {
    if (!same(cookieOf(req), token)) return false;
    setCookie(req, res, token, KEEP_S);
    return true;
  };
  const nameOf = (id: string) => a.games.find(g => g.id === id)?.name ?? id;

  app.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string' }, (_req, body, done) => done(null, new URLSearchParams(body as string)));

  app.get('/admin/deploy', (req, res) =>
    res.header('cache-control', 'no-store').send({ allowed: signedIn(req, res) }));
  app.post('/admin/deploy', (req, res) => {
    if (!signedIn(req, res)) return res.code(403).send();
    const id = req.headers['x-apply-deploy'];
    return res.code(typeof id === 'string' && a.apply(id) ? 202 : 409).send();
  });

  app.get('/admin', async (req, res) => {
    if (!signedIn(req, res)) return html(res, 200, login());
    const kept = await a.list(), ids = [...a.games.map(g => g.id), ...new Set(kept.map(k => k.game))].filter((g, i, all) => all.indexOf(g) === i);
    const rows = ids.map(id => {
      const mine = kept.filter(k => k.game === id);
      return `<tr class="row"><td><a href="/admin/games/${esc(id)}">${esc(nameOf(id))}</a></td><td class="n">${mine.length || '–'}</td><td class="n">${mine[0] ? when(mine[0].at) : '–'}</td></tr>`;
    }).join('');
    const open = a.rooms(), people = (r: OpenRoom) => r.players.filter(p => p.connected).length;
    const rooms = open.length
      ? `<div class="card"><table><tr><th>Room</th><th>Game</th><th>Host</th><th class="n">Players</th></tr>${open.map(r =>
        `<tr class="row"><td><a href="/admin/rooms/${esc(r.code)}">${esc(r.code)}</a></td><td>${esc(r.game ? nameOf(r.game) : '–')}<span class="tag">${PHASE[r.phase]}</span></td><td>${esc(r.players.find(p => p.id === r.host)?.name ?? '–')}</td><td class="n">${people(r)}${r.spectators ? ` + ${r.spectators} watching` : ''}</td></tr>`).join('')}</table></div>`
      : `<div class="card"><p class="empty">No rooms are open.</p></div>`;
    return html(res, 200, page('Games', `<div class="card"><table><tr><th>Game</th><th class="n">Matches</th><th class="n">Latest</th></tr>${rows}</table></div><h2>Rooms</h2>${rooms}`, true));
  });

  app.get<{ Params: { code: string }; Querystring: { failed?: string } }>('/admin/rooms/:code', (req, res) => {
    if (!signedIn(req, res)) return res.redirect('/admin');
    const r = a.rooms().find(r => r.code === req.params.code);
    if (!r) return html(res, 404, page('Not found', '<nav><a href="/admin">← Admin</a></nav><br><div class="card"><p class="empty">That room is closed.</p></div>', true));
    const rows = r.players.map(p => `<tr class="row"><td>${esc(p.name)}${p.id === r.host ? '<span class="tag">Host</span>' : ''}${p.connected ? '' : '<span class="tag">Away</span>'}</td><td class="n">${
      r.host && p.id !== r.host && p.connected ? `<form class="inline" method="post" action="/admin/rooms/${esc(r.code)}/host"><input type="hidden" name="id" value="${p.id}"><button class="btn">Make host</button></form>` : ''}</td></tr>`).join('');
    const failed = req.query.failed !== undefined ? '<p class="error">They couldn’t be made host. They may have left.</p><br>' : '';
    return html(res, 200, page(`Room ${r.code}`, `<nav><a href="/admin">← Admin</a></nav><br>${failed}<p>${esc(r.game ? nameOf(r.game) : 'No game picked')} · ${PHASE[r.phase]}${r.spectators ? ` · ${r.spectators} watching` : ''}</p>
<div class="card">${rows ? `<table><tr><th>Player</th><th></th></tr>${rows}</table>` : '<p class="empty">Nobody is in it.</p>'}</div>`, true));
  });

  app.post<{ Params: { code: string } }>('/admin/rooms/:code/host', (req, res) => {
    if (!signedIn(req, res)) return res.code(403).send();
    const { code } = req.params, id = req.body instanceof URLSearchParams ? Number(req.body.get('id')) : NaN;
    if (!CODE.test(code)) return res.code(404).send();
    const done = Number.isInteger(id) && a.makeHost(code, id);
    return res.code(303).header('location', `/admin/rooms/${code}${done ? '' : '?failed'}`).send();
  });

  app.get<{ Params: { game: string } }>('/admin/games/:game', async (req, res) => {
    if (!signedIn(req, res)) return res.redirect('/admin');
    const { game } = req.params;
    if (!GAME.test(game)) return html(res, 404, page('Not found', '<p class="empty">No such game.</p>', true));
    const mine = (await a.list()).filter(k => k.game === game);
    const body = mine.length
      ? `<div class="card"><table><tr><th>Played</th><th class="n">Size</th><th></th></tr>${mine.map(k =>
        `<tr class="row"><td>${when(k.at)}</td><td class="n">${size(k.bytes)}</td><td class="n"><a class="btn" href="/admin/journals/${k.id}" download="${k.id}.jsonl">Download</a></td></tr>`).join('')}</table></div>`
      : `<div class="card"><p class="empty">No match files kept for ${esc(nameOf(game))}. Only games that write a journal keep them.</p></div>`;
    return html(res, 200, page(nameOf(game), `<nav><a href="/admin">← All games</a></nav><br>${body}`, true));
  });

  app.get<{ Params: { id: string } }>('/admin/journals/:id', async (req, res) => {
    if (!signedIn(req, res)) return res.redirect('/admin');
    const id = req.params.id.replace(/\.jsonl$/, ''), text = await a.read(id);
    if (text === null) return html(res, 404, page('Not found', '<p class="empty">That match file is gone.</p>', true));
    return res.header('cache-control', 'no-store').header('content-disposition', `attachment; filename="${id}.jsonl"`).type('application/x-ndjson; charset=utf-8').send(text);
  });

  app.post('/admin/login', async (req, res) => {
    const who = a.visitor(req.raw);
    if (tries.full(who)) return html(res, 429, login('Too many tries. Try again in a few minutes.'));
    const given = req.body instanceof URLSearchParams ? req.body.get('password') ?? '' : '';
    if (!same(tokenOf(given), token)) { tries.take(who); return html(res, 401, login('That isn’t the password.')); }
    setCookie(req, res, token, KEEP_S);
    return res.code(303).header('location', '/admin').send();
  });

  app.post('/admin/logout', async (req, res) => {
    setCookie(req, res, '', 0);
    return res.code(303).header('location', '/admin').send();
  });
}
