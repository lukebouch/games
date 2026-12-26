import type { ComponentChildren } from 'preact';
import type { Game, MatchSummary, Person, Place, RoomSummary } from '../../monitor.ts';
import { Icon } from '../icon.tsx';
import { filter, gamePath, matchPath, playerPath, returnTo, roomName, roomPath } from './routes.ts';

export const icons = {
  rooms: 'M1.5 10h4l2-6 4 12 2-6h5',
  games: 'M5 6h10q2 0 2.5 3l1 5q.3 4-3 2L13 13H7l-2.5 3q-3.3 2-3-2l1-5Q3 6 5 6ZM5 9.5h3m-1.5-1.5v3M12 10h.01M15 9h.01',
  matches: 'M3 2h14v16H3zM6 6h8m-8 4h8m-8 4h4',
  issues: 'M10 2L1.5 17h17ZM10 7v4m0 3v.1',
  server: 'M2 3h16v5H2zM2 12h16v5H2zM5 5.5h.1M5 14.5h.1',
  refresh: 'M17 8a7 7 0 1 0-.7 5.5M17 3v5h-5',
  search: 'M14 8a6 6 0 1 1-12 0a6 6 0 0 1 12 0m-2 4 6 6',
  next: 'M7 4l6 6-6 6',
  back: 'M12 4l-6 6 6 6',
  more: 'M4 10h.2M10 10h.2M16 10h.2',
  download: 'M10 2v10m-4-4 4 4 4-4M3 13v4h14v-4',
  copy: 'M7 7h10v11H7zM3 13V2h10',
};
export const games: Game[] = JSON.parse(document.getElementById('games')?.textContent ?? '[]');
const art = import.meta.glob<string>('../../../games/*/icon.svg', { eager: true, import: 'default', query: '?url' });
export const gameName = (id: string) => games.find(g => g.id === id)?.name ?? (id || 'Choosing a game');
export const phase = { pick: 'Picking', setup: 'Lobby', match: 'Playing', ended: 'Finished' };
export const count = (n: number, label: string, plural = label + 's') =>
  n.toLocaleString() + ' ' + (n === 1 ? label : plural);
export const clock = (n: number) => {
  const s = Math.max(0, Math.floor(n));
  const pad = (v: number) => String(v).padStart(2, '0');
  return (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60);
};
export const bytes = (n: number) => {
  const degree = Math.min(3, Math.max(0, Math.floor(Math.log2(Math.max(1, n)) / 10)));
  const value = n / 1024 ** degree;
  return value.toFixed(value < 10 && degree ? 1 : 0) + ' ' + ['B', 'KB', 'MB', 'GB'][degree];
};
export const rate = (n: number) => bytes(n) + '/s';
const today = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' });
const date = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export const timeOf = (at: number) => today.format(at);
export const dateOf = (at: number) => date.format(at);
export const ago = (at: number, now: number) => {
  const seconds = Math.max(0, Math.round((now - at) / 1000));
  return seconds < 2
    ? 'Just now'
    : seconds < 60
      ? seconds + 's ago'
      : seconds < 3600
        ? Math.floor(seconds / 60) + 'm ago'
        : dateOf(at);
};

export const number = (value?: number | null, unit = '') =>
  value == null ? '—' : Math.round(value).toLocaleString() + unit;
export const matchTitle = (item: MatchSummary) => (item.place ? 'Match ' + item.place.match : dateOf(item.at));

export function GameIcon({ id }: { id: string }) {
  const src = art['../../../games/' + id + '/icon.svg'];
  return src ? (
    <img class="game-icon" src={src} alt="" width="38" height="38" />
  ) : (
    <span class="game-icon unknown">
      <Icon d={icons.games} />
    </span>
  );
}
export function GameLink({ id, icon = false }: { id: string; icon?: boolean }) {
  const name = (
    <>
      {icon && <GameIcon id={id} />}
      {gameName(id)}
    </>
  );
  return id ? (
    <a class="game-link" href={gamePath(id)}>
      {name}
    </a>
  ) : (
    <span class="game-link subtle">{name}</span>
  );
}
export const RoomLink = ({ room }: { room: RoomSummary | Place }) => (
  <a class="code" href={roomPath(room)}>
    {roomName('code' in room ? room.code : room.room)}
  </a>
);
export const PlayerLink = ({ room, player }: { room: RoomSummary | Place; player: Person }) => (
  <a href={playerPath(room, player.id)}>{player.name}</a>
);
export const MatchLink = ({ file }: { file: MatchSummary }) => <a href={matchPath(file.id)}>{matchTitle(file)}</a>;
export const Empty = ({ children }: { children: ComponentChildren }) => <div class="empty">{children}</div>;
export const Back = ({ href, children }: { href: string; children: ComponentChildren }) => (
  <a class="back" href={returnTo(href)}>
    <Icon d={icons.back} />
    {children}
  </a>
);
export const Next = () => (
  <span class="next">
    <Icon d={icons.next} />
  </span>
);
export const Title = ({
  children,
  note,
  actions,
}: {
  children: ComponentChildren;
  note?: ComponentChildren;
  actions?: ComponentChildren;
}) => (
  <div class="page-title">
    <div>
      <h1>{children}</h1>
      {note && <div class="subtitle">{note}</div>}
    </div>
    {actions}
  </div>
);
export function Section({
  id,
  title,
  link,
  children,
}: {
  id?: string;
  title: string;
  link?: ComponentChildren;
  children: ComponentChildren;
}) {
  return (
    <section class="section" id={id}>
      <div class="section-head">
        <h2>{title}</h2>
        {link}
      </div>
      {children}
    </section>
  );
}
export function Facts({ items }: { items: Record<string, ComponentChildren> }) {
  return (
    <dl class="facts">
      {Object.entries(items).map(([k, v]) => (
        <div key={k} class={typeof v === 'string' && v.length > 45 ? 'wide' : undefined}>
          <dt>{k}</dt>
          <dd>{v ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Search({ value, label }: { value: string; label: string }) {
  return (
    <label class="search">
      <Icon d={icons.search} />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        autoComplete="off"
        autoCapitalize="off"
        spellcheck={false}
        onInput={e => filter('q', e.currentTarget.value)}
      />
    </label>
  );
}
export function Download({ id }: { id: string }) {
  return (
    <a class="button" href={'/admin/journals/' + id} download={id + '.jsonl'}>
      <Icon d={icons.download} />
      Download
    </a>
  );
}
