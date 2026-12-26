import type { MatchSummary, RoomDetail, RoomSummary } from '../../monitor.ts';
import { LogReader, Matches } from './Archive.tsx';
import { LiveLog } from './LiveLog.tsx';
import { Player } from './Player.tsx';
import { RoomOverview } from './RoomOverview.tsx';
import type { Data } from './data.ts';
import { liveLogApi, logPath, matchPath, roomName, roomPath } from './routes.ts';
import { Back, Empty, GameLink, RoomLink, Title, clock } from './ui.tsx';

export type RoomProps = { room: RoomSummary; detail: RoomDetail; data: Data; files: MatchSummary[] };

type Asked = { sub?: string; player?: number; match: number };
/** The saved matches that could answer a link to a room, player or live log that is gone. */
function saved(logs: MatchSummary[], { sub, player, match }: Asked) {
  if (player !== undefined) return logs.filter(f => f.players?.some(p => p.id === player));
  if (sub === 'log' && match) return logs.filter(f => f.place?.match === match);
  return logs;
}

function Gone({
  room,
  code,
  logs,
  hash,
  ...asked
}: Asked & { room?: RoomSummary; code: string; logs: MatchSummary[]; hash: string }) {
  const { sub, player } = asked;
  const selected = saved(logs, asked);
  const line = /^#line-([0-9]+)$/.exec(hash)?.[1];
  const title = () => {
    if (sub === 'log') return 'Match no longer live';
    if (player === undefined) return roomName(code);
    return selected[0]?.players?.find(p => p.id === player)?.name ?? 'Player ' + player;
  };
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
        {title()}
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

function RoomLog({ room, detail, url, refresh }: Pick<RoomProps, 'room' | 'detail'> & { url: URL; refresh: number }) {
  const from = url.searchParams.get('from');
  const inspect = url.searchParams.has('inspect');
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
          <LogReader key={room.match} path={liveLogApi(room) + '&snapshot=1'} refresh={refresh} live />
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

type Props = { data: Data; files: MatchSummary[]; url: URL; code: string; refresh: number };
export function Room({ data, files, url, code, refresh }: Props) {
  const { detail } = data;
  const instance = url.searchParams.get('instance');
  const [, , , , sub, id] = url.pathname.split('/');
  const player = sub === 'players' ? Number(id) : undefined;
  const room = data.rooms.find(r => r.code === code && (!instance || r.instance === instance));
  const match = Number(url.searchParams.get('match'));
  const matchOver = sub === 'log' && !!room && (room.phase !== 'match' || (!!match && room.match !== match));
  if (!room || matchOver) {
    const logs = files.filter(f => f.place?.room === code && (!instance || f.place.instance === instance));
    return <Gone {...{ room, code, logs, sub, player, match }} hash={url.hash} />;
  }
  if (detail?.instance !== room.instance) return <Empty>Opening room…</Empty>;
  const props = { data, files, room, detail };
  if (player !== undefined) return <Player {...props} id={player} />;
  if (sub === 'log') return <RoomLog room={room} detail={detail} url={url} refresh={refresh} />;
  return <RoomOverview {...props} refresh={refresh} />;
}
