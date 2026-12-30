import { History } from './History.tsx';
import { CreateRoom } from './CreateRoom.tsx';
import { keptOpen, type MatchSummary, type RoomSummary } from '../../monitor.ts';
import { Bandwidth, Chart, Charts, Ticks } from './Chart.tsx';
import type { Data } from './data.ts';
import { IssueList } from './Issues.tsx';
import { filter, gamePath, playerPath, roomName, roomPath } from './routes.ts';
import {
  Empty,
  Facts,
  GameIcon,
  GameLink,
  Next,
  Search,
  Section,
  Title,
  bytes,
  clock,
  count,
  dateOf,
  gameName,
  games,
  phase,
  rate,
} from './ui.tsx';

export function RoomList({ rooms, now }: { rooms: RoomSummary[]; now: number }) {
  return (
    <div class="sheet rooms">
      {rooms.map(r => {
        const host = r.players.find(p => p.id === r.host);
        const connected = r.players.filter(p => p.connected).length;
        return (
          <article key={r.instance} class="row room-row">
            <a class="row-main room-code" href={roomPath(r)}>
              <strong>{roomName(r.code)}</strong>
              <span class={'stage ' + r.phase}>
                {phase[r.phase]}
                {keptOpen(r.keepOpenUntil, now) && ' · Persistent'}
                {r.seconds != null && ' · ' + clock(r.seconds)}
              </span>
            </a>
            <GameLink id={r.game} icon />
            <span class="attendance">
              {count(connected, 'player')}
              {!!r.spectators && ' · ' + r.spectators + ' watching'}
              <small>
                {host ? (
                  <>
                    Host <a href={playerPath(r, host.id)}>{host.name}</a>
                  </>
                ) : r.keepOpenUntil !== undefined ? (
                  'Waiting for admin'
                ) : (
                  'No host'
                )}
              </small>
            </span>
            <span class="room-rate">
              {rate(r.outgoing)} <small>sent</small>
            </span>
            {r.issues > 0 && (
              <a class="issue-count" href={roomPath(r) + '#issues'}>
                {count(r.issues, 'issue')}
              </a>
            )}
            <Next />
          </article>
        );
      })}
    </div>
  );
}

const people = (rooms: RoomSummary[]) =>
  rooms.reduce((total, r) => total + r.players.filter(p => p.connected).length, 0);
const watching = (rooms: RoomSummary[]) => rooms.reduce((total, r) => total + r.spectators, 0);
const playing = (rooms: RoomSummary[]) => rooms.filter(r => r.phase === 'match').length;

export function Overview({ url, data, files }: { url: URL; data: Data; files: MatchSummary[] }) {
  const { rooms, server, history } = data;
  const q = url.searchParams.get('q') ?? '';
  const part = url.searchParams.get('phase') ?? '';
  const filtered = rooms
    .filter(
      r =>
        (!part ||
          (part === 'issues'
            ? r.issues > 0
            : part === 'lobby'
              ? r.phase === 'pick' || r.phase === 'setup'
              : r.phase === part)) &&
        [roomName(r.code), gameName(r.game), ...r.players.map(p => p.name)]
          .join(' ')
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
    .sort((a, b) => Number(b.phase === 'match') - Number(a.phase === 'match'));
  return (
    <>
      <Title
        actions={<CreateRoom />}
        note={
          count(people(rooms), 'player') +
          ' · ' +
          watching(rooms) +
          ' watching · ' +
          count(playing(rooms), 'live match', 'live matches')
        }
      >
        Live rooms
      </Title>
      <div class="filters">
        <Search value={q} label="Find a room, game or player" />
        <select aria-label="Show rooms" value={part} onChange={e => filter('phase', e.currentTarget.value)}>
          <option value="">All rooms</option>
          <option value="match">Playing</option>
          <option value="lobby">In lobby</option>
          <option value="ended">Finished</option>
          <option value="issues">With issues</option>
        </select>
      </div>
      {filtered.length ? (
        <RoomList rooms={filtered} now={server.at} />
      ) : rooms.length ? (
        <Empty>
          No rooms match your search. <a href="/admin">Clear filters</a>
        </Empty>
      ) : (
        <Empty>
          <b>No rooms are open.</b>
          <span>New rooms will appear here automatically.</span>
          <a href="/admin/matches">Browse match logs</a>
        </Empty>
      )}
      <div class="overview">
        <div>
          <Section title="Server" link={<a href="/admin/server">Server details →</a>}>
            <Charts>
              <Bandwidth rows={history} />
              <Ticks rows={history} />
            </Charts>
            <p class="footnote">
              Last two minutes · {bytes(server.memory)} memory · {server.cpu}% CPU
            </p>
          </Section>
        </div>
        <Section title="Recent issues" link={<a href="/admin/issues">All issues →</a>}>
          <IssueList items={data.issues.slice(-3).reverse()} files={files} data={data} />
        </Section>
      </div>
    </>
  );
}

export function Games({ data, files }: { data: Data; files: MatchSummary[] }) {
  const ids = new Set([...games.map(g => g.id), ...files.map(f => f.game)]);
  return (
    <>
      <Title note="Open a game for its live rooms, recent problems and match history.">Games</Title>
      <div class="sheet">
        {[...ids].map(id => {
          const open = data.rooms.filter(r => r.game === id);
          const logs = files.filter(f => f.game === id);
          return (
            <a key={id} class="game-row" href={gamePath(id)}>
              <GameIcon id={id} />
              <b>{gameName(id)}</b>
              <span>
                {count(open.length, 'room')} · {count(people(open), 'player')}
              </span>
              <span>
                {count(logs.length, 'log')}
                <small>{logs[0] && dateOf(logs[0].at)}</small>
              </span>
              <Next />
            </a>
          );
        })}
      </div>
    </>
  );
}

export function Server({ data, files }: { data: Data; files?: MatchSummary[] }) {
  const { server, rooms, history, uptime, build, serverBuild } = data;
  return (
    <>
      <Title
        note={
          'Up for ' +
          clock(uptime) +
          (serverBuild ? ' · Server ' + serverBuild : '') +
          ' · Page ' +
          (build || 'development')
        }
      >
        Server
      </Title>
      <Facts
        items={{
          Rooms: <a href="/admin">{rooms.length}</a>,
          Players: people(rooms),
          Spectators: watching(rooms),
          Matches: <a href="/admin?phase=match">{playing(rooms)}</a>,
          'Sent per second': bytes(server.outgoing),
          'Received per second': bytes(server.incoming),
        }}
      />
      <Section title="Last two minutes">
        <Charts>
          <Ticks rows={history} />
          <Chart
            title="Longest tick"
            rows={history}
            lines={[['Peak', p => p.peakMs]]}
            format={n => n.toFixed(1) + ' ms'}
            floor={17}
          />
          <Bandwidth rows={history} />
          <Chart title="CPU usage" rows={history} lines={[['Process', p => p.cpu]]} floor={100} format={n => n + '%'} />
          <Chart title="Memory" rows={history} lines={[['Resident', p => p.memory]]} format={bytes} />
        </Charts>
        <p class="footnote">
          The server aims for 60 ticks per second, which leaves 16.7 ms for each. On the simulation chart, the tick line
          is the average time a tick took, and reaches the top when it uses all of that. CPU is measured per core and
          can exceed 100%. Traffic counts WebSocket payloads in open rooms before compression, including spectators and
          TVs. It excludes voice audio, page downloads and network overhead.
        </p>
      </Section>
      {files && <History files={files} />}
      <Section title="Busiest rooms" link={<a href="/admin">All rooms →</a>}>
        {rooms.length ? (
          <RoomList
            now={server.at}
            rooms={[...rooms].sort((a, b) => b.incoming + b.outgoing - (a.incoming + a.outgoing)).slice(0, 8)}
          />
        ) : (
          <Empty>No rooms are open.</Empty>
        )}
      </Section>
    </>
  );
}
