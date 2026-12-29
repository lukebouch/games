import { useState } from 'preact/hooks';
import { highLatency, slowFrames } from '../../monitor.ts';
import type { MatchSummary, RoomDetail, RoomSummary } from '../../monitor.ts';
import { LobbyMessage } from '../LobbyMessage.tsx';
import { Copy } from '../copy.tsx';
import { Persistence } from './CreateRoom.tsx';
import { Matches } from './Archive.tsx';
import { RoomCall } from './VoiceCall.tsx';
import { VoiceLevels } from './VoiceLevels.tsx';
import { IssueList } from './Issues.tsx';
import { MarkIssue } from './Mark.tsx';
import { LiveLog } from './LiveLog.tsx';
import { Performance } from './Performance.tsx';
import { status } from './Player.tsx';
import type { RoomProps } from './Room.tsx';
import { logPath, matchPath, playerPath, roomName } from './routes.ts';
import {
  Back,
  Empty,
  Facts,
  GameLink,
  MatchLink,
  Next,
  PlayerLink,
  Section,
  Title,
  bytes,
  clock,
  count,
  number,
  phase,
  rate,
  timeOf,
} from './ui.tsx';

type Shown = { room: RoomSummary; detail: RoomDetail };
const isQuick = (room: RoomSummary) => room.code.startsWith('quick-');
/** How many of the room's changes are listed before "Show all". */
const RECENT = 12;

function Roster({ room, detail }: Shown) {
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
      {!detail.players.length && <Empty>Waiting for players to join.</Empty>}
    </div>
  );
}

function Scoreboard({ room, detail }: Shown) {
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

function Actions({ room, detail }: Shown) {
  return (
    <div class="actions">
      {room.keepOpenUntil !== undefined && !room.host && (
        <a class="button primary" href={'/#' + room.code} target="_blank" rel="noopener">
          Join room ↗
        </a>
      )}
      {!isQuick(room) && (
        <Copy id="copy-invite" link={() => location.origin + '/#' + room.code}>
          Copy invite link
        </Copy>
      )}
      {!isQuick(room) && (
        <a class="button" href={'/?watch#' + room.code} target="_blank" rel="noopener">
          Spectate ↗
        </a>
      )}
      <MarkIssue room={room} detail={detail} />
      {room.phase === 'match' ? (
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
  );
}

function Traffic({ sample, net }: RoomDetail) {
  return (
    <details class="fold">
      <summary>Traffic &amp; timing</summary>
      <Facts
        items={{
          'Peak tick time': sample.peakMs + ' ms',
          'Ticks per second': sample.ticks,
          Sent: bytes(net.bytesOut),
          Received: bytes(net.bytesIn),
          'Messages sent': number(net.messagesOut),
          'Messages received': number(net.messagesIn),
          'Slow sends': net.slowSends,
          'Skipped views': net.blockedViews,
          'Resync requests': net.resyncRequests,
          Reconnects: net.reconnections,
          Disconnects: net.disconnections,
          Queued: bytes(net.queuedBytes),
          'Average round trip': number(net.avgRttMs, ' ms'),
          'Highest round trip': number(net.maxRttMs, ' ms'),
        }}
      />
    </details>
  );
}

function Activity({ room, detail, logs }: Shown & { logs: MatchSummary[] }) {
  const [earlier, expand] = useState(false);
  return (
    <Section
      id="activity"
      title="Room activity"
      link={
        detail.changes.length > RECENT && (
          <button aria-expanded={earlier} onClick={() => expand(!earlier)}>
            {earlier ? 'Show latest' : 'Show all ' + detail.changes.length}
          </button>
        )
      }
    >
      <div class="sheet activity">
        {detail.changes
          .slice(earlier ? 0 : -RECENT)
          .reverse()
          .map((c, n) => {
            const file = logs.find(f => f.place?.match === c.match);
            const live = !!c.match && c.match === room.match && room.phase === 'match';
            return (
              <div key={n}>
                <time>{timeOf(c.at)}</time>
                {c.player && <PlayerLink room={room} player={c.player} />} {c.text}
                {c.game && <GameLink id={c.game} />}
                {file ? <MatchLink file={file} /> : live && <a href={logPath(room)}>Match {c.match}</a>}
              </div>
            );
          })}
      </div>
    </Section>
  );
}

export function RoomOverview({ room, detail, data, files, refresh }: RoomProps & { refresh: number }) {
  const issues = data.roomIssues.filter(i => i.place?.instance === room.instance).reverse();
  const logs = files.filter(f => f.place?.instance === room.instance);
  const current = room.phase === 'match';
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
        actions={<Actions room={room} detail={detail} />}
      >
        {isQuick(room) ? roomName(room.code) : 'Room ' + room.code}
      </Title>
      <nav class="jump" aria-label="In this room">
        <a href="#players">Players</a>
        {!!issues.length && <a href="#issues">Issues ({issues.length})</a>}
        {!isQuick(room) && <a href="#voice">Voice call</a>}
        {detail.players.some(p => p.voice) && <a href="#levels">Voice levels</a>}
        <a href="#performance">Performance</a>
        {!!detail.changes.length && <a href="#activity">Activity</a>}
        {!!logs.length && <a href="#matches">Match logs</a>}
      </nav>
      <Persistence key={room.instance} room={room} now={data.server.at} />
      {!isQuick(room) && (
        <LobbyMessage
          key={room.instance}
          text={detail.lobbyMessage}
          save={async text => {
            const res = await fetch('/admin/api/rooms/' + room.code + '/message', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'X-Admin-Action': 'message' },
              body: JSON.stringify({ instance: room.instance, text }),
            });
            if (res.status === 401) location.reload();
            if (!res.ok) throw new Error('Could not update lobby message');
          }}
        />
      )}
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
      {!isQuick(room) && <RoomCall room={room} detail={detail} />}
      {!isQuick(room) && (
        <VoiceLevels room={room} players={detail.players} points={data.samples} evened={detail.evened} />
      )}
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
      <Traffic {...detail} />
      {current && (
        <Section title="Latest events" link={<a href={logPath(room)}>{count(detail.lines, 'line')} →</a>}>
          <LiveLog key={room.match} room={room} detail={detail} compact refresh={refresh} />
        </Section>
      )}
      {!!detail.changes.length && <Activity room={room} detail={detail} logs={logs} />}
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
