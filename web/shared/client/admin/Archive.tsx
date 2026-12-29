import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Diagnostics, MatchSummary } from '../../monitor.ts';
import { read, type Data } from './data.ts';
import { IssueList } from './Issues.tsx';
import { RoomList } from './Overview.tsx';
import { Performance } from './Performance.tsx';
import { filter, gamePath, matchPath, roomName } from './routes.ts';
import {
  Back,
  Download,
  Empty,
  Facts,
  GameIcon,
  GameLink,
  Next,
  RoomLink,
  Search,
  Section,
  Title,
  bytes,
  clock,
  count,
  dateOf,
  gameName,
  games,
  matchTitle,
} from './ui.tsx';

export function Matches({
  files,
  compact = false,
  player,
}: {
  files: MatchSummary[];
  compact?: boolean;
  player?: number;
}) {
  const [size, set] = useState(30);
  if (!files.length) return <Empty>No matching logs.</Empty>;
  return (
    <>
      <div class="sheet match-list">
        {files.slice(0, size).map(f => (
          <article key={f.id} class="row match-row">
            <a class="row-main" href={matchPath(f.id, player)}>
              <strong>{dateOf(f.at)}</strong>
              <small>
                {[f.place && matchTitle(f), f.seconds != null && clock(f.seconds), bytes(f.bytes)]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
            </a>
            <span>
              {!compact && <GameLink id={f.game} icon />}
              {f.place && <RoomLink room={f.place} />}
            </span>
            <span class="outcome">
              {f.result || 'Open match log'}
              {!!f.players?.length && (
                <small>
                  {f.players.slice(0, 6).map((p, i) => (
                    <span key={p.id}>
                      {i > 0 && ', '}
                      <a href={matchPath(f.id, p.id)}>{p.name}</a>
                    </span>
                  ))}
                  {f.players.length > 6 && ' +' + (f.players.length - 6)}
                </small>
              )}
            </span>
            {!!f.issues && (
              <a href={matchPath(f.id) + '#diagnostics'} class="issue-count">
                {count(f.issues, 'issue')}
              </a>
            )}
            <Next />
          </article>
        ))}
      </div>
      {files.length > size && (
        <button class="more" onClick={() => set(size + 30)}>
          Show more · {files.length - size} left
        </button>
      )}
    </>
  );
}

const searchable = (f: MatchSummary) =>
  [
    f.id,
    gameName(f.game),
    f.place && roomName(f.place.room),
    f.result,
    dateOf(f.at),
    ...(f.players?.map(p => p.name) ?? []),
  ]
    .join(' ')
    .toLowerCase();

type Props = { data: Data; files: MatchSummary[] };
/** What one game has been doing: its open rooms, its problems and how its matches went. */
function GameSummary({ id: game, data, files }: Props & { id: string }) {
  const past = files.filter(f => f.game === game);
  const times = past.flatMap(f => f.seconds ?? []);
  const measured = past.filter(f => f.issues != null);
  const open = data.rooms.filter(r => r.game === game);
  const issues = data.issues.filter(i => i.game === game);
  return (
    <>
      <Back href="/admin/games">Games</Back>
      <Title note={count(open.length, 'open room') + ' · ' + count(past.length, 'saved log')}>
        <GameIcon id={game} />
        {gameName(game)}
      </Title>
      <Facts
        items={{
          'Players here': open.reduce((n, r) => n + r.players.filter(p => p.connected).length, 0),
          'Playing now': count(open.filter(r => r.phase === 'match').length, 'match', 'matches'),
          'Average length': times.length ? clock(Math.round(times.reduce((n, t) => n + t, 0) / times.length)) : '—',
          'Logs with issues': measured.length ? (
            <a href={gamePath(game) + '?issues=1'}>
              {measured.filter(f => f.issues).length} of {measured.length}
            </a>
          ) : (
            '—'
          ),
        }}
      />
      {!!open.length && (
        <Section title="Live rooms">
          <RoomList rooms={open} now={data.server.at} />
        </Section>
      )}
      {!!issues.length && (
        <Section title="Recent issues" link={<a href={'/admin/issues?game=' + game}>All issues →</a>}>
          <IssueList items={issues.slice(-3).reverse()} data={data} files={files} />
        </Section>
      )}
      <h2 class="list-title">Match logs</h2>
    </>
  );
}

export function Archive({ url, data, files, game }: Props & { url: URL; game?: string }) {
  const q = url.searchParams.get('q') ?? '';
  const id = game ?? url.searchParams.get('game') ?? '';
  const flagged = url.searchParams.has('issues');
  const room = url.searchParams.get('room');
  const list = useMemo(() => {
    const words = q.trim().toLowerCase();
    return files.filter(
      f =>
        (!id || f.game === id) &&
        (!flagged || f.issues) &&
        (!room || room === f.place?.instance) &&
        searchable(f).includes(words),
    );
  }, [files, id, flagged, room, q]);
  return (
    <>
      {game ? (
        <GameSummary id={game} data={data} files={files} />
      ) : (
        <Title note="Completed and stopped matches, newest first. Open one to inspect the full timeline.">
          Match logs
        </Title>
      )}
      <div class="filters">
        <Search value={q} label="Search names, rooms or results" />
        {!game && (
          <select aria-label="Game" value={id} onChange={e => filter('game', e.currentTarget.value)}>
            <option value="">All games</option>
            {[...new Set([...games.map(g => g.id), ...files.map(f => f.game)])].map(g => (
              <option key={g} value={g}>
                {gameName(g)}
              </option>
            ))}
          </select>
        )}
        <label class="check">
          <input
            type="checkbox"
            checked={flagged}
            onChange={e => filter('issues', e.currentTarget.checked ? '1' : '')}
          />
          With issues
        </label>
      </div>
      <div class="results">
        <span>{count(list.length, 'match', 'matches')}</span>
        {(room || q || flagged || (!game && id)) && (
          <a href={game ? gamePath(game) : '/admin/matches'}>Clear filters</a>
        )}
      </div>
      <Matches key={url.search} files={list} compact={!!game} />
    </>
  );
}

type Reader = typeof import('./Journal.tsx').Journal;
export function LogReader({ path, refresh, live = false }: { path: string; refresh: number; live?: boolean }) {
  const [log, show] = useState<{ text: string; Reader: Reader }>();
  const [error, fail] = useState('');
  const [loading, wait] = useState(true);
  // Only a new file or the reader's own controls should redraw a long journal.
  const reader = useMemo(() => log && <log.Reader text={log.text} live={live} />, [log, live]);
  useEffect(() => {
    const c = new AbortController();
    wait(true);
    const get = async () => {
      const [text, { Journal }] = await Promise.all([
        read(path, c.signal).then(r => r.text()),
        import('./Journal.tsx'),
      ]);
      if (!c.signal.aborted && (text || !live)) {
        show({ text, Reader: Journal });
        fail('');
      }
    };
    get()
      .catch(e => {
        if (!c.signal.aborted) fail(e.message);
      })
      .finally(() => {
        if (!c.signal.aborted) wait(false);
      });
    return () => c.abort();
  }, [path, refresh]);
  return (
    <>
      {error && (
        <p class="error" role="alert">
          {error}
        </p>
      )}
      {loading && !log && <Empty>Loading match log…</Empty>}
      {reader}
    </>
  );
}

export function Match({ data, files, id, refresh }: Props & { id: string; refresh: number }) {
  const [report, inspect] = useState<Diagnostics | null>();
  const file = files.find(f => f.id === id);
  useEffect(() => {
    const c = new AbortController();
    read('/admin/api/matches/' + encodeURIComponent(id), c.signal)
      .then(r => r.json())
      .then(({ details }) => {
        if (!c.signal.aborted) inspect(details);
      })
      .catch(() => {
        if (!c.signal.aborted) inspect(null);
      });
    return () => c.abort();
  }, [id, refresh]);
  return (
    <>
      <Back href="/admin/matches">Match logs</Back>
      <Title
        actions={<Download id={id} />}
        note={
          file && (
            <span class="refs">
              <GameLink id={file.game} />
              {file.place && <RoomLink room={file.place} />}
              {dateOf(file.at)} · {bytes(file.bytes)}
            </span>
          )
        }
      >
        {file?.place ? matchTitle(file) : 'Match log'}
      </Title>
      {file?.temporary && (
        <p class="banner" role="alert">
          The server couldn’t save the whole record to disk. Download the log and copy any reports you want to keep.
        </p>
      )}
      {report && (
        <details class="diagnostics" id="diagnostics" open={location.hash === '#diagnostics'}>
          <summary>
            Performance &amp; issues{' '}
            <span>
              {count(report.issues.length, 'issue')} · {count(report.samples.length, 'sample')}
            </span>
          </summary>
          {!!report.issues.length && <IssueList items={[...report.issues].reverse()} data={data} files={files} />}
          {!!report.samples.length && <Performance file={id} points={report.samples} players={report.players} />}
          <p class="footnote">
            {report.result} · Page {report.build || 'development'}
            {report.serverBuild && ` · Server ${report.serverBuild}`} · Visible only to admins
          </p>
        </details>
      )}
      <LogReader path={'/admin/journals/' + encodeURIComponent(id)} refresh={refresh} />
    </>
  );
}
