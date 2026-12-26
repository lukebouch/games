import { useEffect, useState } from 'preact/hooks';
import type { Incident, MatchSummary, Place, RoomSummary } from '../../monitor.ts';
import { Icon } from '../icon.tsx';
import { read, type Data } from './data.ts';
import { filter, issuePath, logPath, matchPath, playerPath, roomName, sameMatch } from './routes.ts';
import {
  Back,
  Empty,
  Facts,
  GameLink,
  MatchLink,
  Next,
  RoomLink,
  Search,
  Title,
  ago,
  clock,
  count,
  dateOf,
  gameName,
  icons,
} from './ui.tsx';

const titles: Record<string, string> = {
  'admin.mark': 'Marked issue',
  'client.error': 'Browser error',
  'room.crash': 'Room crashed',
  'quick.report': 'Player reported',
  'message.failed': 'Message failed',
  voice: 'Voice call',
  refused: 'Connection refused',
  'frames.low': 'Low frame rate',
  'server.slow': 'Slow server',
  'connection.lost': 'Disconnected',
  'connection.delay': 'High latency',
  'connection.slow': 'Slow connection',
  'connection.resync': 'Lost sync',
  'journal.failed': 'Match log failed',
  'relay.failed': 'Voice relay failed',
  'http.failed': 'Request failed',
};
const title = (i: Incident) => titles[i.event] ?? i.event;
const findRoom = (rooms: RoomSummary[], p?: Place) => rooms.find(r => r.instance === p?.instance);
const related = (files: MatchSummary[], issue: Incident) => files.find(f => sameMatch(f.place, issue.place));
const playerName = (i: Incident, room?: RoomSummary, file?: MatchSummary) =>
  i.playerName ?? file?.players?.find(p => p.id === i.player)?.name ?? room?.players.find(p => p.id === i.player)?.name;

function References({ item, room, file }: { item: Incident; room?: RoomSummary; file?: MatchSummary }) {
  const { place, player, game } = item;
  const name = playerName(item, room, file);
  return (
    <span class="refs">
      {place && <RoomLink room={place} />}
      {game && <GameLink id={game} />}
      {place && player != null && (
        <a href={file ? matchPath(file.id, player) : playerPath(place, player)}>{name || 'Player ' + player}</a>
      )}
      {file ? <MatchLink file={file} /> : place && !!place.match && <a href={logPath(place)}>Match {place.match}</a>}
    </span>
  );
}

export function IssueList({ items, data, files }: { items: Incident[]; data: Data; files: MatchSummary[] }) {
  return items.length ? (
    <div class="sheet">
      {items.map(item => {
        const file = related(files, item);
        return (
          <article key={item.id} class="issue row" data-level={item.level}>
            <a class="row-main" href={issuePath(item, file)}>
              <span class="row-title">
                <b>{title(item)}</b>
                <time>{ago(item.at, data.server.at)}</time>
              </span>
              <span class="issue-message">{item.message}</span>
            </a>
            <References item={item} room={findRoom(data.rooms, item.place)} file={file} />
            <Next />
          </article>
        );
      })}
    </div>
  ) : (
    <Empty>No issues to show.</Empty>
  );
}

type Props = { url: URL; data: Data; files: MatchSummary[] };
export function Issues({ url, data, files }: Props) {
  const q = url.searchParams.get('q') ?? '';
  const level = url.searchParams.get('level') ?? '';
  const game = url.searchParams.get('game') ?? '';
  const instance = url.searchParams.get('instance');
  const available = instance && instance === data.detail?.instance ? data.roomIssues : data.issues;
  const items = [...available].reverse().filter(i => {
    if (instance && i.place?.instance !== instance) return false;
    const place = i.place;
    const room = findRoom(data.rooms, place);
    const name = playerName(i, room, related(files, i));
    return (
      (!level || level === i.level) &&
      (!game || game === i.game) &&
      [title(i), i.event, i.message, i.where, i.game && gameName(i.game), place && roomName(place.room), name]
        .join(' ')
        .toLowerCase()
        .includes(q.trim().toLowerCase())
    );
  });
  return (
    <>
      <Title
        note={
          instance ? (
            <>
              <a href="/admin/issues">All issues</a> · Recent issues in this room
            </>
          ) : (
            'The latest 200 warnings and errors since the server started. Match logs keep their own reports.'
          )
        }
      >
        Issues
      </Title>
      <div class="filters">
        <Search value={q} label="Search problems, rooms or players" />
        <select aria-label="Severity" value={level} onChange={e => filter('level', e.currentTarget.value)}>
          <option value="">All severities</option>
          <option value="error">Errors</option>
          <option value="warn">Warnings</option>
        </select>
        <select aria-label="Game" value={game} onChange={e => filter('game', e.currentTarget.value)}>
          <option value="">All games</option>
          {[...new Set(available.flatMap(i => (i.game ? [i.game] : [])))].map(id => (
            <option key={id} value={id}>
              {gameName(id)}
            </option>
          ))}
        </select>
      </div>
      <h2 class="list-title">{count(items.length, 'issue')}</h2>
      <IssueList items={items} data={data} files={files} />
    </>
  );
}

export function CopyReport({ text }: { text: string }) {
  const [message, set] = useState('');
  return (
    <div class="copy-report">
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            set('Copied');
          } catch {
            set('Select the text to copy it.');
          }
        }}
      >
        <Icon d={icons.copy} />
        Copy report
      </button>
      {message && <p role="status">{message}</p>}
      {message && message !== 'Copied' && <textarea readOnly value={text} onFocus={e => e.currentTarget.select()} />}
    </div>
  );
}

/** The whole report, with its stack trace, which the live list leaves out. */
function useReport({ id, file, needed, refresh }: { id: string; file?: string; needed: boolean; refresh: number }) {
  const [saved, set] = useState<Incident | null>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    if (!needed) return;
    const c = new AbortController();
    fail(false);
    read('/admin/api/issues/' + encodeURIComponent(id) + (file ? '?match=' + encodeURIComponent(file) : ''), c.signal)
      .then(r => r.json())
      .then(({ issue }) => {
        if (!c.signal.aborted) set(issue);
      })
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => c.abort();
  }, [id, file, needed, refresh]);
  return { saved, failed };
}

/** Why something isn't here: it never will be, it isn't here yet, or it couldn't be read. */
type Missing = 'failed' | 'waiting' | 'gone';
const noIssue: Record<Missing, string> = {
  failed: 'Couldn’t load the report. Refresh to try again.',
  waiting: 'Opening issue…',
  gone: 'This issue is no longer in the recent list. Check the match log for a saved report.',
};
const noStack: Record<Missing, string> = {
  failed: 'Couldn’t load the stack trace. Refresh to try again.',
  waiting: 'Loading stack trace…',
  gone: 'The stack trace is no longer available.',
};

const facts = (item: Incident) => ({
  Severity: item.level === 'error' ? 'Error' : 'Warning',
  Event: item.event,
  ...(item.where && { Source: item.where }),
  ...(item.build && { 'Browser build': item.build }),
  ...(item.stale && { Version: 'Out of date' }),
  ...(item.player && { 'Player ID': item.player }),
});

function LogLine({ item, room, file }: { item: Incident; room?: RoomSummary; file?: MatchSummary }) {
  const { line, place } = item;
  const live = room?.phase === 'match' && room.match === place?.match;
  if (!line || !place || !(file || live)) return null;
  return (
    <a class="button" href={file ? matchPath(file.id) + '#line-' + line : logPath(place, line)}>
      Open log at line {line.toLocaleString()} →
    </a>
  );
}

function savedMatch({ searchParams }: URL, files: MatchSummary[]) {
  const instance = searchParams.get('instance');
  const match = Number(searchParams.get('round'));
  const saved = instance ? files.find(f => f.place?.instance === instance && f.place.match === match) : undefined;
  return searchParams.get('match') ?? saved?.id;
}

export function Issue({
  url,
  data,
  files,
  id,
  refresh,
  pending,
}: Props & { id: string; refresh: number; pending: boolean }) {
  const fileId = savedMatch(url, files);
  const live = data.issues.find(i => i.id === id) ?? data.roomIssues.find(i => i.id === id);
  const lookup = !live || !!live.hasStack;
  const { saved, failed } = useReport({ id, file: fileId, needed: lookup, refresh });
  const full = lookup ? saved : live;
  const item: Incident | undefined = full ?? live;
  const waiting = saved === undefined || (pending && !fileId && !!url.searchParams.get('instance'));
  const missing: Missing = failed ? 'failed' : waiting ? 'waiting' : 'gone';
  const back = <Back href="/admin/issues">Issues</Back>;
  if (!item)
    return (
      <>
        {back}
        <Empty>{noIssue[missing]}</Empty>
      </>
    );
  const file = related(files, item);
  const room = findRoom(data.rooms, item.place);
  return (
    <>
      {back}
      <Title
        note={dateOf(item.at) + (item.seconds == null ? '' : ' · ' + clock(item.seconds) + ' into the match')}
        actions={full && <CopyReport text={JSON.stringify(full, null, 2)} />}
      >
        {title(item)}
      </Title>
      <div class="sheet padded incident">
        <p>{item.message}</p>
        <References item={item} room={room} file={file} />
        <LogLine item={item} room={room} file={file} />
        <Facts items={facts(item)} />
        {item.detail && <pre>{JSON.stringify(item.detail, null, 2)}</pre>}
        {!full && <p role="status">{noStack[missing]}</p>}
        {item.stack && (
          <>
            <h2>Stack trace</h2>
            <pre>{item.stack}</pre>
          </>
        )}
      </div>
    </>
  );
}
