import { useState } from 'preact/hooks';
import { highLatency, slowFrames } from '../../monitor.ts';
import type { MatchSummary, Reading, RoomDetail, RoomSummary } from '../../monitor.ts';
import { LogReader, Matches } from './Archive.tsx';
import { IssueList } from './Issues.tsx';
import { MarkIssue } from './Mark.tsx';
import { LiveLog } from './LiveLog.tsx';
import { Performance } from './Performance.tsx';
import type { Data } from './data.ts';
import { logPath, matchPath, playerPath, roomName, roomPath } from './routes.ts';
import {
  Back,
  Empty,
  Facts,
  GameLink,
  MatchLink,
  Next,
  PlayerLink,
  RoomLink,
  Section,
  Title,
  ago,
  bytes,
  clock,
  count,
  number,
  phase,
  rate,
  timeOf,
} from './ui.tsx';

type Props = { room: RoomSummary; detail: RoomDetail; data: Data; files: MatchSummary[] };
function ChangeHost({ room, p }: { room: RoomSummary; p: Reading }) {
  const [state, set] = useState<'idle' | 'confirm' | 'saving' | 'failed'>('idle');
  if (!p.connected || !room.host || room.host === p.id) return null;
  const save = async () => {
    set('saving');
    try {
      const res = await fetch('/admin/rooms/' + room.code + '/host', {
        method: 'POST',
        headers: { accept: 'application/json' },
        body: new URLSearchParams({ id: String(p.id), instance: room.instance }),
      });
      if (res.status === 403) location.reload();
      set(res.ok ? 'idle' : 'failed');
    } catch {
      set('failed');
    }
  };
  return (
    <div class="host-action">
      {state === 'confirm' ? (
        <>
          <span>Make {p.name} host?</span>
          <button type="button" onClick={() => set('idle')}>
            Cancel
          </button>
          <button type="button" class="primary" onClick={save}>
            Confirm
          </button>
        </>
      ) : (
        <button type="button" disabled={state === 'saving'} onClick={() => set('confirm')}>
          {state === 'saving' ? 'Changing…' : 'Make host'}
        </button>
      )}
      {state === 'failed' && <p role="alert">Couldn’t change host. Check who’s connected and try again.</p>}
    </div>
  );
}

function status(room: RoomSummary, p: Reading) {
  return [
    p.id === room.host && 'Host',
    !p.connected ? 'Away' : room.phase === 'match' && !p.seated ? 'Watching' : 'Connected',
    p.voice && (p.muted ? 'Muted' : 'In call'),
  ]
    .filter(Boolean)
    .join(' · ');
}

function Player({ room, detail, data, files, id }: Props & { id: number }) {
  const p = detail.players.find(p => p.id === id);
  const score = detail.stats?.players?.find(s => s.id === id);
  const issues = data.roomIssues.filter(i => i.place?.instance === room.instance && i.player === id).reverse();
  const logs = files.filter(f => f.place?.instance === room.instance && f.players?.some(p => p.id === id));
  const recent = detail.changes.findLast(c => c.player?.id === id);
  const name = p?.name ?? score?.name ?? recent?.player?.name ?? logs[0]?.players?.find(p => p.id === id)?.name;
  const net = p?.net;
  const screen = p?.device;
  const match = room.journal && files.find(f => f.id === room.journal);
  const played =
    score ||
    recent?.match === room.match ||
    data.samples.some(pt => pt.match === room.match && pt.players.some(p => p.id === id));
  const link =
    played && room.phase === 'match' && detail.lines ? (
      <a href={logPath(room) + '&inspect=1&player=' + id}>Player log →</a>
    ) : match && (score || logs.some(f => f.id === match.id)) ? (
      <a href={matchPath(match.id, id)}>Match log →</a>
    ) : null;
  return (
    <>
      <Back href={roomPath(room)}>{roomName(room.code)}</Back>
      <Title
        note={
          <span class="refs">
            <RoomLink room={room} />
            <GameLink id={room.game} />
            {p ? status(room, p) : score && score.id <= 0 ? 'Robot' : 'Left the room'}
          </span>
        }
        actions={
          p && (
            <div class="actions">
              <MarkIssue room={room} detail={detail} player={id} />
              <ChangeHost room={room} p={p} />
            </div>
          )
        }
      >
        {name ?? 'Player ' + id}
      </Title>
      {(score || link) && (
        <Section title="In the match" link={link}>
          {score && <Facts items={score.stats} />}
        </Section>
      )}
      {p && net && (
        <Section title="Connection">
          <Facts
            items={{
              'Round trip': number(net.rttMs, ' ms'),
              'Sent to player': rate(net.bytesOutPerSecond),
              'From player': rate(net.bytesInPerSecond),
              Queued: bytes(net.queuedBytes),
              'Total sent': bytes(net.bytesOut),
              'Total received': bytes(net.bytesIn),
              'Messages sent': number(net.messagesOut),
              'Messages received': number(net.messagesIn),
              'Last input': net.lastInputAt == null ? '—' : ago(net.lastInputAt, data.server.at),
              Inputs: number(net.inputs),
              Disconnects: net.disconnections,
              Reconnects: net.reconnections,
              'Resync requests': net.resyncRequests,
              'Skipped views': net.blockedViews,
            }}
          />
        </Section>
      )}
      {(p || data.samples.some(pt => pt.players.some(player => player.id === id))) && (
        <section class="section">
          <Performance room={room} points={data.samples} players={detail.players} player={id} logs={files} />
        </section>
      )}
      {p && (
        <Section title="Drawing & device">
          {screen || p.fps ? (
            <Facts
              items={{
                'Average FPS': number(p.fps?.avg),
                'Lowest FPS': number(p.fps?.min),
                'Highest FPS': number(p.fps?.max),
                'Reported at': p.fps ? clock(p.fps.t) : '—',
                Lighting: p.fps?.level,
                'Draw scale': p.fps?.ratio && p.fps.ratio + '×',
                Window: screen?.w && screen.h ? screen.w + ' × ' + screen.h : '—',
                'Pixel ratio': screen?.dpr,
                'Battery saver': screen?.saver === undefined ? '—' : screen.saver ? 'On' : 'Off',
                'FPS cap': screen?.cap ?? '—',
                Graphics: screen?.gpu,
                Browser: screen?.ua,
              }}
            />
          ) : (
            <Empty>Device and frame reports arrive during play.</Empty>
          )}
        </Section>
      )}
      {!!issues.length && (
        <Section title="Player issues">
          <IssueList items={issues} data={data} files={files} />
        </Section>
      )}
      {!!logs.length && (
        <Section title="Matches in this room">
          <Matches files={logs} player={id} />
        </Section>
      )}
      {!p && !score && !link && !logs.length && <Empty>This player is no longer in the room.</Empty>}
    </>
  );
}

function Roster({ room, detail }: { room: RoomSummary; detail: RoomDetail }) {
  return (
    <div class="sheet roster">
      {detail.players.map(p => (
        <a key={p.id} class="roster-row" href={playerPath(room, p.id)}>
          <span>
            <b>{p.name}</b>
            <small>{status(room, p)}</small>
          </span>
          <span class={slowFrames(p) ? 'error' : undefined}>
            {number(p.fps?.avg)}
            <small>{slowFrames(p) ? 'Low FPS' : 'FPS'}</small>
          </span>
          <span class={highLatency(p) ? 'error' : undefined}>
            {number(p.net.rttMs, ' ms')}
            <small>{highLatency(p) ? 'High delay' : 'Round trip'}</small>
          </span>
          <span>
            {rate(p.net.bytesOutPerSecond)}
            <small>Sent</small>
          </span>
          <span>
            {rate(p.net.bytesInPerSecond)}
            <small>Received</small>
          </span>
          <Next />
        </a>
      ))}
      {!detail.players.length && <Empty>Waiting for players to reconnect.</Empty>}
    </div>
  );
}

function Scoreboard({ room, detail }: { room: RoomSummary; detail: RoomDetail }) {
  const players = detail.stats?.players;
  if (!players?.length) return null;
  return (
    <details class="scoreboard">
      <summary>
        Scoreboard <span>{count(players.length, 'seat')}</span>
      </summary>
      {players.map(p => (
        <a key={p.id} href={playerPath(room, p.id)}>
          <b>{p.name}</b>
          <span>
            {Object.entries(p.stats).map(([key, value]) => (
              <span key={key}>
                {key} <b>{value}</b>
              </span>
            ))}
          </span>
          <Next />
        </a>
      ))}
    </details>
  );
}

function RoomOverview({ room, detail, data, files, refresh }: Props & { refresh: number }) {
  const issues = data.roomIssues.filter(i => i.place?.instance === room.instance).reverse();
  const logs = files.filter(f => f.place?.instance === room.instance);
  const [earlier, expand] = useState(false);
  const current = room.phase === 'match';
  const quick = room.code.startsWith('quick-');
  return (
    <>
      <Back href="/admin">Live rooms</Back>
      <Title
        note={
          <span class="refs">
            <GameLink id={room.game} icon />
            {phase[room.phase]}
            {room.seconds != null && (
              <span>
                Match {room.match} · {clock(room.seconds)}
              </span>
            )}
          </span>
        }
        actions={
          <div class="actions">
            {!quick && (
              <a class="button" href={'/?watch#' + room.code} target="_blank" rel="noopener">
                Spectate ↗
              </a>
            )}
            <MarkIssue room={room} detail={detail} />
            {current ? (
              <a class="button primary" href={logPath(room)}>
                Live log
              </a>
            ) : (
              room.journal && (
                <a class="button primary" href={matchPath(room.journal)}>
                  Last match log
                </a>
              )
            )}
          </div>
        }
      >
        {quick ? roomName(room.code) : 'Room ' + room.code}
      </Title>
      <nav class="jump" aria-label="In this room">
        <a href="#players">Players</a>
        {!!issues.length && <a href="#issues">Issues ({issues.length})</a>}
        <a href="#performance">Performance</a>
        {!!detail.changes.length && <a href="#activity">Activity</a>}
        {!!logs.length && <a href="#matches">Match logs</a>}
      </nav>
      {detail.result && <h2 class="result">{detail.result}</h2>}
      {detail.stats && <Facts items={detail.stats.facts} />}
      <Section
        id="players"
        title={'Players · ' + detail.players.filter(p => p.connected).length + ' here'}
        link={<span class="subtle">{room.spectators} watching</span>}
      >
        <Roster room={room} detail={detail} />
        <Scoreboard room={room} detail={detail} />
      </Section>
      {!!issues.length && (
        <div id="issues">
          <Section
            title="Room issues"
            link={<a href={'/admin/issues?room=' + room.code + '&instance=' + room.instance}>All issues →</a>}
          >
            <IssueList items={issues.slice(0, 5)} data={data} files={files} />
          </Section>
        </div>
      )}
      <section id="performance" class="section">
        <Performance room={room} points={data.samples} players={detail.players} logs={logs} />
      </section>
      <details class="fold">
        <summary>Traffic &amp; timing</summary>
        <Facts
          items={{
            'Peak tick time': detail.sample.peakMs + ' ms',
            'Ticks per second': detail.sample.ticks,
            Sent: bytes(detail.net.bytesOut),
            Received: bytes(detail.net.bytesIn),
            'Messages sent': number(detail.net.messagesOut),
            'Messages received': number(detail.net.messagesIn),
            'Slow sends': detail.net.slowSends,
            'Skipped views': detail.net.blockedViews,
            'Resync requests': detail.net.resyncRequests,
            Reconnects: detail.net.reconnections,
            Disconnects: detail.net.disconnections,
            Queued: bytes(detail.net.queuedBytes),
            'Average round trip': number(detail.net.avgRttMs, ' ms'),
            'Highest round trip': number(detail.net.maxRttMs, ' ms'),
          }}
        />
      </details>
      {current && (
        <Section title="Latest events" link={<a href={logPath(room)}>{count(detail.lines, 'line')} →</a>}>
          <LiveLog key={room.match} room={room} detail={detail} compact refresh={refresh} />
        </Section>
      )}
      {!!detail.changes.length && (
        <Section
          id="activity"
          title="Room activity"
          link={
            detail.changes.length > 12 && (
              <button aria-expanded={earlier} onClick={() => expand(!earlier)}>
                {earlier ? 'Show latest' : 'Show all ' + detail.changes.length}
              </button>
            )
          }
        >
          <div class="sheet activity">
            {detail.changes
              .slice(earlier ? 0 : -12)
              .reverse()
              .map((c, n) => {
                const file = logs.find(f => f.place?.match === c.match);
                return (
                  <div key={n}>
                    <time>{timeOf(c.at)}</time>
                    {c.player && <PlayerLink room={room} player={c.player} />} {c.text}
                    {c.game && <GameLink id={c.game} />}
                    {file ? (
                      <MatchLink file={file} />
                    ) : c.match && c.match === room.match && current ? (
                      <a href={logPath(room)}>Match {c.match}</a>
                    ) : null}
                  </div>
                );
              })}
          </div>
        </Section>
      )}
      {!!Object.keys(detail.settings).length && (
        <details class="fold">
          <summary>Settings</summary>
          <Facts items={detail.settings} />
        </details>
      )}
      {!!logs.length && (
        <Section id="matches" title="Match logs">
          <Matches files={logs} />
        </Section>
      )}
    </>
  );
}

export function Room({
  data,
  files,
  url,
  code,
  refresh,
}: {
  data: Data;
  files: MatchSummary[];
  url: URL;
  code: string;
  refresh: number;
}) {
  const { detail } = data;
  const instance = url.searchParams.get('instance');
  const [, , , , sub, id] = url.pathname.split('/');
  const room = data.rooms.find(r => r.code === code && (!instance || r.instance === instance));
  const match = Number(url.searchParams.get('match'));
  const logs = files.filter(f => f.place?.room === code && (!instance || f.place.instance === instance));
  if (!room || (sub === 'log' && (room.phase !== 'match' || (match && room.match !== match)))) {
    const player = sub === 'players' ? Number(id) : undefined;
    const selected =
      player !== undefined
        ? logs.filter(f => f.players?.some(p => p.id === player))
        : sub === 'log' && match
          ? logs.filter(f => f.place?.match === match)
          : logs;
    const name = selected[0]?.players?.find(p => p.id === player)?.name;
    const line = /^#line-([0-9]+)$/.exec(url.hash)?.[1];
    return (
      <>
        <Back href="/admin">Live rooms</Back>
        <Title
          note={
            room ? (
              <>
                Open the current room <RoomLink room={room} />
              </>
            ) : (
              'This room has closed.'
            )
          }
        >
          {sub === 'log'
            ? 'Match no longer live'
            : player !== undefined
              ? (name ?? 'Player ' + player)
              : roomName(code)}
        </Title>
        {line && sub === 'log' && selected.length === 1 && (
          <a class="button primary" href={matchPath(selected[0].id) + '#line-' + line}>
            Open saved line {line} →
          </a>
        )}
        {selected.length ? (
          <Matches files={selected} player={player} />
        ) : (
          <Empty>
            No saved match found. <a href="/admin/matches">View all logs</a>
          </Empty>
        )}
      </>
    );
  }
  if (detail?.instance !== room.instance) return <Empty>Opening room…</Empty>;
  const props = { data, files, room, detail };
  if (sub === 'players') return <Player {...props} id={Number(id)} />;
  if (sub === 'log') {
    const from = url.searchParams.get('from');
    const inspect = url.searchParams.has('inspect');
    const path =
      '/admin/api/rooms/' + room.code + '/log?instance=' + room.instance + '&match=' + room.match + '&snapshot=1';
    return (
      <>
        <Back href={roomPath(room)}>{roomName(room.code)}</Back>
        <Title
          note={
            <span class="refs">
              <RoomLink room={room} />
              <GameLink id={room.game} />
              Match {room.match} · {clock(room.seconds ?? 0)}
            </span>
          }
          actions={
            inspect ? (
              <a class="button primary" href={logPath(room)}>
                Follow live
              </a>
            ) : (
              !!detail.lines && (
                <a class="button" href={logPath(room) + '&inspect=1'}>
                  Search log so far
                </a>
              )
            )
          }
        >
          {inspect ? 'Log snapshot' : 'Live log'}
        </Title>
        {inspect ? (
          <>
            <p class="subtle">This copy stays still while you read. Refresh data to include new events.</p>
            <LogReader key={room.match} path={path} refresh={refresh} live />
          </>
        ) : (
          <LiveLog
            key={room.match}
            room={room}
            detail={detail}
            from={from && /^\d{1,9}$/.test(from) ? Number(from) : undefined}
            refresh={refresh}
          />
        )}
      </>
    );
  }
  return <RoomOverview {...props} refresh={refresh} />;
}
