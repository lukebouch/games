// The admin page's HTML. The client bundle fills it in, but its links and forms also work without: what they need is in
// a <noscript>. No match data is loaded just to open the dashboard.
import type { Kept } from './journals.ts';
import type { Admin, OpenRoom } from './admin.ts';

const BARE =
  '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>Admin</title><body><div id="panel"></div></body></html>';
export const ALL_ROOMS = '<a href="/admin">All rooms</a>';

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
function size(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  return bytes < 1 << 20 ? `${(bytes / 1024).toFixed(0)} KB` : `${(bytes / (1 << 20)).toFixed(1)} MB`;
}

/**
 * `built` is the page the build made, or null if there is none. It names its files from where it is, in its tags and in
 * its import map, and this one is shown at any depth under /admin.
 */
function fill(built: string | null, panel: string) {
  const template = built?.replaceAll('"./assets/', '"/assets/') ?? BARE;
  return template.replace('<div id="panel"></div>', () => panel);
}

/** A page of its own, without the client's panel. */
export const plainPage = fill;

export function panelPage(built: string | null, games: Admin['games'], content: string) {
  const list = JSON.stringify(games).replaceAll('<', '\\u003c');
  return fill(
    built,
    `<script type="application/json" id="games">${list}</script>` +
      `<div id="panel"><p class="loading">Opening Bonus Room…</p><noscript>${content}</noscript></div>`,
  );
}

const PASSWORD =
  '<input id="password" type="password" name="password" autocomplete="current-password" autofocus required>';
export const loginPage = (built: string | null, error = '', next = '') =>
  fill(
    built,
    `<main class="signin"><form method="post" action="/admin/login">
    <a class="brand" href="/">Bonus Room</a><h1>Admin</h1>
    ${error ? `<p class="error" role="alert">${esc(error)}</p>` : ''}
    <input type="hidden" name="next" value="${esc(next)}">
    <label for="password">Password</label>${PASSWORD}
    <button class="primary">Sign in</button></form></main>`,
  );

export const homeContent = (rooms: OpenRoom[], games: Admin['games']) =>
  rooms.map(r => `<p><a href="/admin/rooms/${esc(r.code)}">${esc(r.code)}</a></p>`).join('') +
  games.map(g => `<p><a href="/admin/games/${esc(g.id)}">${esc(g.name)}</a></p>`).join('');

export const roomContent = (room: OpenRoom) =>
  ALL_ROOMS + room.players.map(p => playerLine(room, p) + makeHostForm(room, p)).join('');

function playerLine(room: OpenRoom, p: OpenRoom['players'][number]) {
  const away = p.connected ? '' : ' · Away';
  return `<p>${esc(p.name)}${p.id === room.host ? ' · Host' : away}</p>`;
}
function makeHostForm(room: OpenRoom, p: OpenRoom['players'][number]) {
  if (!room.host || !p.connected || p.id === room.host) return '';
  return (
    `<form method="post" action="/admin/rooms/${esc(room.code)}/host">` +
    `<input type="hidden" name="id" value="${p.id}"><button>Make host</button></form>`
  );
}

export const gameContent = (files: Kept[]) =>
  ALL_ROOMS +
  files
    .map(
      f => `<p><a href="/admin/journals/${esc(f.id)}">Download ${esc(f.at.toISOString())} · ${size(f.bytes)}</a></p>`,
    )
    .join('');
