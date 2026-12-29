import { useState } from 'preact/hooks';
import type { MatchSummary, Reading, RoomSummary } from '../../monitor.ts';
import { Matches } from './Archive.tsx';
import { PlayerCall } from './VoiceCall.tsx';
import { issuesIn } from '../checks.ts';
import { HelpPlayer } from './HelpPlayer.tsx';
import { IssueList } from './Issues.tsx';
import { MarkIssue } from './Mark.tsx';
import { Performance } from './Performance.tsx';
import type { Data } from './data.ts';
import type { RoomProps } from './Room.tsx';
import { logPath, matchPath, roomName, roomPath } from './routes.ts';
import { Back, Empty, Facts, GameLink, RoomLink, Section, Title, ago, bytes, clock, number, rate } from './ui.tsx';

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

function presence(room: RoomSummary, p: Reading) {
  if (!p.connected) return 'Away';
  return room.phase === 'match' && !p.seated ? 'Watching' : 'Connected';
}

export const status = (room: RoomSummary, p: Reading) =>
  [
    p.id === room.host && 'Host',
    presence(room, p),
    p.asking && 'Asking to join call',
    p.voice && (p.muted ? 'Muted' : 'In call'),
    ...(p.checked ? issuesIn(p.checked).map(i => '⚠ ' + i.title) : []),
  ]
    .filter(Boolean)
    .join(' · ');

function Connection({ net, now }: { net: Reading['net']; now: number }) {
  return (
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
          'Last input': net.lastInputAt == null ? '—' : ago(net.lastInputAt, now),
          Inputs: number(net.inputs),
          Disconnects: net.disconnections,
          Reconnects: net.reconnections,
          'Resync requests': net.resyncRequests,
          'Skipped views': net.blockedViews,
        }}
      />
    </Section>
  );
}

const batterySaver = (on?: boolean) => {
  if (on === undefined) return '—';
  return on ? 'On' : 'Off';
};
const frameFacts = (fps: Reading['fps']) => ({
  'Average FPS': number(fps?.avg),
  'Lowest FPS': number(fps?.min),
  'Highest FPS': number(fps?.max),
  'Reported at': fps ? clock(fps.t) : '—',
  Lighting: fps?.level,
  'Draw scale': fps?.ratio && fps.ratio + '×',
});
const screenFacts = (screen: Reading['device']) => ({
  Window: screen?.w && screen.h ? screen.w + ' × ' + screen.h : '—',
  'Pixel ratio': screen?.dpr,
  'Battery saver': batterySaver(screen?.saver),
  'FPS cap': screen?.cap ?? '—',
  Graphics: screen?.gpu,
  Browser: screen?.ua,
});

function Drawing({ p }: { p: Reading }) {
  return (
    <Section title="Drawing & device">
      {p.device || p.fps ? (
        <Facts items={{ ...frameFacts(p.fps), ...screenFacts(p.device) }} />
      ) : (
        <Empty>Device and frame reports arrive during play.</Empty>
      )}
    </Section>
  );
}

type Found = ReturnType<typeof find>;
/** Everything known about one player: what they are doing now, and what the room and its logs remember of them. */
function find({ room, detail, data, files }: RoomProps, id: number) {
  const p = detail.players.find(p => p.id === id);
  const score = detail.stats?.players?.find(s => s.id === id);
  const logs = files.filter(f => f.place?.instance === room.instance && f.players?.some(p => p.id === id));
  const recent = detail.changes.findLast(c => c.player?.id === id);
  return {
    p,
    score,
    logs,
    recent,
    name: p?.name ?? score?.name ?? recent?.player?.name ?? logs[0]?.players?.find(p => p.id === id)?.name,
    issues: data.roomIssues.filter(i => i.place?.instance === room.instance && i.player === id).reverse(),
    sampled: data.samples.some(pt => pt.players.some(player => player.id === id)),
  };
}

const inMatch = (data: Data, room: RoomSummary, id: number) =>
  data.samples.some(pt => pt.match === room.match && pt.players.some(p => p.id === id));

/** The player's part of the match being played, or of the one that just ended. */
function matchLink({ room, detail, data, files }: RoomProps, id: number, { score, recent, logs }: Found) {
  const played = score || recent?.match === room.match || inMatch(data, room, id);
  if (played && room.phase === 'match' && detail.lines)
    return <a href={logPath(room) + '&inspect=1&player=' + id}>Player log →</a>;
  const match: MatchSummary | undefined = room.journal ? files.find(f => f.id === room.journal) : undefined;
  if (match && (score || logs.some(f => f.id === match.id))) return <a href={matchPath(match.id, id)}>Match log →</a>;
  return null;
}

function standing(room: RoomSummary, { p, score }: Found) {
  if (p) return status(room, p);
  return score && score.id <= 0 ? 'Robot' : 'Left the room';
}

export function Player({ id, ...props }: RoomProps & { id: number }) {
  const { room, detail, data, files } = props;
  const found = find(props, id);
  const { p, score, logs, issues } = found;
  const link = matchLink(props, id, found);
  return (
    <>
      <Back href={roomPath(room)}>{roomName(room.code)}</Back>
      <Title
        note={
          <span class="refs">
            <RoomLink room={room} />
            <GameLink id={room.game} />
            {standing(room, found)}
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
        {found.name ?? 'Player ' + id}
      </Title>
      {p && <HelpPlayer key={id} room={room} p={p} />}
      {p && <PlayerCall room={room} p={p} players={detail.players} points={data.samples} />}
      {(score || link) && (
        <Section title="In the match" link={link}>
          {score && <Facts items={score.stats} />}
        </Section>
      )}
      {p?.net && <Connection net={p.net} now={data.server.at} />}
      {(p || found.sampled) && (
        <section class="section">
          <Performance room={room} points={data.samples} players={detail.players} player={id} logs={files} />
        </section>
      )}
      {p && <Drawing p={p} />}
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
