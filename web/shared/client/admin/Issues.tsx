import { useEffect, useState } from 'preact/hooks';
import type { Diagnostics, Incident, MatchSummary, Place, RoomSummary } from '../../monitor.ts';
import { Icon } from '../icon.tsx';
import { read, type Data } from './data.ts';
import { filter, issuePath, logPath, matchPath, playerPath, roomName, sameMatch } from './routes.ts';
import { Back, Empty, Facts, GameLink, MatchLink, Next, RoomLink, Search, Title, ago, clock, count, dateOf, gameName, icons } from './ui.tsx';

const titles: Record<string, string> = {
  'admin.mark': 'Marked issue', 'client.error': 'Browser error', 'room.crash': 'Room crashed', 'quick.report': 'Player reported',
  'message.failed': 'Message failed', 'voice': 'Voice call', 'refused': 'Connection refused',
  'frames.low': 'Low frame rate', 'server.slow': 'Slow server', 'connection.lost': 'Disconnected',
  'connection.delay': 'High latency', 'connection.slow': 'Slow connection', 'connection.resync': 'Lost sync',
  'journal.failed': 'Match log failed', 'relay.failed': 'Voice relay failed', 'http.failed': 'Request failed',
};
const title = (i: Incident) => titles[i.event] ?? i.event;
const findRoom = (rooms: RoomSummary[], p?: Place) => rooms.find(r => r.instance === p?.instance);
const related = (files: MatchSummary[], issue: Incident) => files.find(f => sameMatch(f.place, issue.place));

function References({ item, room, file }: { item: Incident; room?: RoomSummary; file?: MatchSummary }) {
  const { place, player, game } = item;
  const name = room?.players.find(p => p.id === player)?.name ?? file?.players?.find(p => p.id === player)?.name;
  return <span class="refs">
    {place && <RoomLink room={place} />}
    {game && <GameLink id={game} />}
    {place && player != null && <a href={file ? matchPath(file.id, player) : playerPath(place, player)}>{name || 'Player ' + player}</a>}
    {file ? <MatchLink file={file} /> : place && !!place.match && <a href={logPath(place)}>Match {place.match}</a>}
  </span>;
}

export function IssueList({ items, data, files }: { items: Incident[]; data: Data; files: MatchSummary[] }) {
  return items.length ? <div class="sheet">{items.map(item => {
    const file = related(files, item);
    return <article key={item.id} class="issue row" data-level={item.level}>
      <a class="row-main" href={issuePath(item, file)}>
        <span class="row-title"><b>{title(item)}</b><time>{ago(item.at, data.server.at)}</time></span>
        <span class="issue-message">{item.message}</span>
      </a>
      <References item={item} room={findRoom(data.rooms, item.place)} file={file} /><Next />
    </article>;
  })}</div> : <Empty>No issues to show.</Empty>;
}

type Props = { url: URL; data: Data; files: MatchSummary[] };
export function Issues({ url, data, files }: Props) {
  const q = url.searchParams.get('q') ?? '', level = url.searchParams.get('level') ?? '', game = url.searchParams.get('game') ?? '';
  const items = [...data.issues].reverse().filter(i => {
    const place = i.place, room = findRoom(data.rooms, place);
    const name = (room?.players ?? related(files, i)?.players)?.find(p => p.id === i.player)?.name;
    return (!level || level === i.level) && (!game || game === i.game) &&
      [title(i), i.event, i.message, i.where, i.stack, i.game && gameName(i.game), place && roomName(place.room), name].join(' ').toLowerCase().includes(q.trim().toLowerCase());
  });
  return <>
    <Title note="The latest 200 warnings and errors since the server started. Match logs keep their own reports.">Issues</Title>
    <div class="filters">
      <Search value={q} label="Search problems, rooms or players" />
      <select aria-label="Severity" value={level} onChange={e => filter('level', e.currentTarget.value)}>
        <option value="">All severities</option><option value="error">Errors</option><option value="warn">Warnings</option>
      </select>
      <select aria-label="Game" value={game} onChange={e => filter('game', e.currentTarget.value)}>
        <option value="">All games</option>{[...new Set(data.issues.flatMap(i => i.game ? [i.game] : []))].map(id => <option key={id} value={id}>{gameName(id)}</option>)}
      </select>
    </div>
    <h2 class="list-title">{count(items.length, 'issue')}</h2>
    <IssueList items={items} data={data} files={files} />
  </>;
}

export function CopyReport({ text }: { text: string }) {
  const [message, set] = useState('');
  return <div class="copy-report"><button onClick={async () => {
    try { await navigator.clipboard.writeText(text); set('Copied'); } catch { set('Select the text to copy it.'); }
  }}><Icon d={icons.copy} />Copy report</button>
    {message && <p role="status">{message}</p>}{message && message !== 'Copied' && <textarea readOnly value={text} onFocus={e => e.currentTarget.select()} />}
  </div>;
}

export function Issue({ url, data, files, id }: Props & { id: string }) {
  const fileId = url.searchParams.get('match');
  const live = data.issues.find(i => i.id === id);
  const [saved, set] = useState<Incident | null>();
  useEffect(() => {
    if (live || !fileId) return;
    const c = new AbortController();
    read('/admin/api/matches/' + encodeURIComponent(fileId), c.signal).then(r => r.json())
      .then(({ details }: { details?: Diagnostics }) => set(details?.issues.find(i => i.id === id) ?? null))
      .catch(() => { if (!c.signal.aborted) set(null); });
    return () => c.abort();
  }, [id, fileId, !!live]);
  const item = live ?? saved;
  const back = <Back href="/admin/issues">Issues</Back>;
  if (!item) return <>{back}<Empty>{fileId && saved === undefined ? 'Opening issue…' : 'This issue is no longer in the recent list. Check the match log for a saved report.'}</Empty></>;
  const file = related(files, item), room = findRoom(data.rooms, item.place);
  return <>{back}
    <Title note={dateOf(item.at) + (item.seconds == null ? '' : ' · ' + clock(item.seconds) + ' into the match')} actions={<CopyReport text={JSON.stringify(item, null, 2)} />}>{title(item)}</Title>
    <div class="sheet padded incident">
      <p>{item.message}</p><References item={item} room={room} file={file} />
      {!!item.line && item.place && (file || room?.phase === 'match' && room.match === item.place.match) &&
        <a class="button" href={file ? matchPath(file.id) + '#line-' + item.line : logPath(item.place, item.line)}>
          Open log at line {item.line.toLocaleString()} →
        </a>}
      <Facts items={{
        Severity: item.level === 'error' ? 'Error' : 'Warning', Event: item.event,
        ...(item.where && { Source: item.where }), ...(item.build && { 'Browser build': item.build }),
        ...(item.stale && { Version: 'Out of date' }), ...(item.player && { 'Player ID': item.player }),
      }} />
      {item.detail && <pre>{JSON.stringify(item.detail, null, 2)}</pre>}
      {item.stack && <><h2>Stack trace</h2><pre>{item.stack}</pre></>}
    </div>
  </>;
}
