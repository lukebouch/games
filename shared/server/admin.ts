// The admin page, at /admin: each game's recent matches, and their journals to download, and the bugs players reported. There is one password, ADMIN_PASSWORD,
// and no accounts. Signing in leaves a cookie that the browser keeps for as long as it may and sends back for good. It is
// worked out from the password, so changing the password signs everyone out, and nothing about it is kept on the server.
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { Window } from './limits.ts';
import type { Kept } from './journals.ts';
import type { Bug, Bugs } from './bugs.ts';

export type Admin = {
  password: string;
  /** Each game's id and name, in the order the home page has them. */
  games: { id: string; name: string }[];
  list(): Promise<Kept[]>;
  read(id: string): Promise<string | null>;
  /** Who is asking, so that wrong passwords can only be tried so often. */
  visitor(req: IncomingMessage): string;
  bugs?: Pick<Bugs, 'list' | 'read' | 'file' | 'remove'>;
};

const COOKIE = 'admin';
/** The longest a browser will keep a cookie (Chrome's limit). Each visit starts it again. */
const KEEP_S = 400 * 24 * 3600;
const GAME = /^[a-z-]{1,40}$/;

const tokenOf = (password: string) => createHmac('sha256', password).update('bonus-room admin').digest('base64url');
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
const cookieOf = (req: FastifyRequest) => {
  for (const part of String(req.headers.cookie ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return v.join('=');
  }
  return '';
};
/** Only over https may the cookie be Secure, and the tunnel and Caddy both say when it was. */
const secure = (req: FastifyRequest) => req.headers['x-forwarded-proto'] === 'https';
const setCookie = (req: FastifyRequest, res: FastifyReply, value: string, age: number) =>
  res.header('set-cookie', `${COOKIE}=${value}; Path=/admin; Max-Age=${age}; HttpOnly; SameSite=Lax${secure(req) ? '; Secure' : ''}`);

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
.error{color:var(--accent);margin:0}
.tabs{display:flex;gap:4px;margin-bottom:16px}.tabs a{padding:6px 12px;border-radius:8px;color:var(--dim);text-decoration:none}.tabs a[aria-current]{background:var(--card);color:var(--fg);border:1px solid var(--line)}
.thumb{width:96px;height:54px;object-fit:cover;border-radius:6px;display:block;background:var(--line)}td.t{width:1%;padding-right:0}
.said{font-weight:600;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.dim{color:var(--dim);font-size:13px}
.shot{display:block;width:100%;border-radius:10px;border:1px solid var(--line);margin-bottom:16px}.text{white-space:pre-wrap;padding:16px;margin:0;font-size:17px}
h2{font-size:13px;text-transform:uppercase;letter-spacing:.04em;color:var(--dim);margin:24px 0 8px}dl{display:grid;grid-template-columns:max-content 1fr;margin:0}
dt,dd{padding:8px 14px;border-top:1px solid var(--line);margin:0}dt{color:var(--dim)}dl>:nth-child(-n+2){border-top:0}dd{overflow-wrap:anywhere}
pre.errors{margin:0;padding:12px 14px;font-size:13px;white-space:pre-wrap;overflow-wrap:anywhere}.actions{display:flex;gap:8px;margin-top:24px;align-items:center}
</style></head><body><main>${signedIn ? `<header><h1>${esc(title)}</h1><form method="post" action="/admin/logout"><button class="ghost">Sign out</button></form></header>` : ''}${body}</main>
<script>for(const t of document.querySelectorAll('time'))t.textContent=new Date(t.dateTime).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})</script></body></html>`;
}

/** Between the games and the bugs, on each of their pages. */
const tabs = (at: 'games' | 'bugs', bugs?: number) => bugs === undefined ? '' :
  `<nav class="tabs"><a href="/admin"${at === 'games' ? ' aria-current="page"' : ''}>Games</a><a href="/admin/bugs"${at === 'bugs' ? ' aria-current="page"' : ''}>Bugs${bugs ? ` (${bugs})` : ''}</a></nav>`;
/** What the page was on when it was reported, in a few words. */
const whereOf = (b: Bug, nameOf: (id: string) => string) => {
  const f = b.facts, game = typeof f.game === 'string' && f.game ? nameOf(f.game) : '';
  return [game, typeof f.screen === 'string' && f.screen, typeof f.room === 'string' && `room ${f.room}`].filter(Boolean).join(' · ') || 'Front page';
};
const list = (rows: [string, unknown][]) => `<dl>${rows.filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(String(v))}</dd>`).join('')}</dl>`;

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

  app.get('/admin', async (req, res) => {
    if (!signedIn(req, res)) return html(res, 200, login());
    const kept = await a.list(), ids = [...a.games.map(g => g.id), ...new Set(kept.map(k => k.game))].filter((g, i, all) => all.indexOf(g) === i);
    const rows = ids.map(id => {
      const mine = kept.filter(k => k.game === id);
      return `<tr class="row"><td><a href="/admin/games/${esc(id)}">${esc(nameOf(id))}</a></td><td class="n">${mine.length || '–'}</td><td class="n">${mine[0] ? when(mine[0].at) : '–'}</td></tr>`;
    }).join('');
    const bugs = a.bugs && (await a.bugs.list()).length;
    return html(res, 200, page('Games', `${tabs('games', bugs)}<div class="card"><table><tr><th>Game</th><th class="n">Matches</th><th class="n">Latest</th></tr>${rows}</table></div>`, true));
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

  if (a.bugs) {
    const bugs = a.bugs;
    app.get('/admin/bugs', async (req, res) => {
      if (!signedIn(req, res)) return res.redirect('/admin');
      const all = await bugs.list();
      const body = all.length
        ? `<div class="card"><table>${all.map(b => `<tr class="row"><td class="t"><a href="/admin/bugs/${b.id}">${b.picture ? `<img class="thumb" src="/admin/bugs/${b.id}/picture" alt="" loading="lazy">` : '<span class="thumb"></span>'}</a></td>
<td><a href="/admin/bugs/${b.id}"><span class="said">${b.audio ? '🎙 ' : ''}${esc(b.text || 'Voice note')}</span><span class="dim">${esc(whereOf(b, nameOf))}${b.name ? ` · ${esc(b.name)}` : ''}</span></a></td><td class="n">${when(new Date(b.at))}</td></tr>`).join('')}</table></div>`
        : '<div class="card"><p class="empty">Nobody has reported a bug.</p></div>';
      return html(res, 200, page('Bugs', `${tabs('bugs', all.length)}${body}`, true));
    });
    app.get<{ Params: { id: string } }>('/admin/bugs/:id', async (req, res) => {
      if (!signedIn(req, res)) return res.redirect('/admin');
      const b = await bugs.read(req.params.id);
      if (!b) return html(res, 404, page('Not found', '<nav><a href="/admin/bugs">← All bugs</a></nav><p class="empty">That bug is gone.</p>', true));
      const { facts: f } = b;
      const body = `<nav><a href="/admin/bugs">← All bugs</a></nav><br>
${b.picture ? `<a href="/admin/bugs/${b.id}/picture" target="_blank"><img class="shot" src="/admin/bugs/${b.id}/picture" alt="What their screen showed"></a>` : ''}
${b.audio ? `<audio controls preload="metadata" src="/admin/bugs/${b.id}/audio" style="width:100%;margin-bottom:16px"></audio>` : ''}
${b.text ? `<div class="card"><p class="text">${esc(b.text)}</p></div>` : ''}
<h2>Where</h2><div class="card">${list([
  ['Reported', new Date(b.at).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'], ['By', b.name], ['Screen', f.screen],
  ['Game', typeof f.game === 'string' && f.game ? nameOf(f.game) : undefined], ['Room', f.room], ['Phase', f.phase], ['Match', f.match],
  ['In the match', f.matchSeconds !== undefined ? `${f.matchSeconds} s` : undefined], ['On the server', b.room && Object.entries(b.room).map(([k, v]) => `${k} ${v}`).join(', ')],
])}${b.journal ? `<p style="padding:0 14px 14px"><a class="btn" href="/admin/journals/${esc(b.journal)}" download="${esc(b.journal)}.jsonl">Download the match’s journal</a></p>` : ''}</div>
${b.settings && Object.keys(b.settings).length ? `<h2>Settings</h2><div class="card">${list(Object.entries(b.settings))}</div>` : ''}
<h2>Their page</h2><div class="card">${list([['Build', b.build || 'development'], ...Object.entries(f).filter(([k]) => !['screen', 'game', 'room', 'phase', 'match', 'matchSeconds'].includes(k)), ['Browser', b.ua], ['Who', b.who]])}</div>
${b.errors?.length ? `<h2>Errors before</h2><div class="card"><pre class="errors">${esc(b.errors.join('\n'))}</pre></div>` : ''}
<form class="actions" method="post" action="/admin/bugs/${b.id}/delete" onsubmit="return confirm('Delete this bug for good?')"><button>Delete</button></form>`;
      return html(res, 200, page('Bug', body, true));
    });
    for (const which of ['picture', 'audio'] as const) app.get<{ Params: { id: string } }>(`/admin/bugs/:id/${which}`, async (req, res) => {
      if (!signedIn(req, res)) return res.redirect('/admin');
      const p = await bugs.file(req.params.id, which);
      if (!p) return html(res, 404, page('Not found', '<p class="empty">Not there.</p>', true));
      return res.header('cache-control', 'private, max-age=86400').header('x-content-type-options', 'nosniff').type(p.type).send(p.bytes);
    });
    app.post<{ Params: { id: string } }>('/admin/bugs/:id/delete', async (req, res) => {
      if (!signedIn(req, res)) return res.redirect('/admin');
      await bugs.remove(req.params.id);
      return res.code(303).header('location', '/admin/bugs').send();
    });
  }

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
