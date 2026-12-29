// The voice call, for the room and for one player in it.
import type { Reading, RoomDetail, RoomPoint, RoomSummary } from '../../monitor.ts';
import { flow, levelFor, overall, pairsOf, troubles, wayOf } from './call.ts';
import { SpeechCharts, TrimPlayer, speechFacts } from './VoiceLevels.tsx';
import { playerPath } from './routes.ts';
import { Empty, Facts, Next, Section } from './ui.tsx';

/** Who is in the room's call, who goes through the relay, and what is wrong. */
export function RoomCall({ room, detail }: { room: RoomSummary; detail: RoomDetail }) {
  const { players, relay } = detail;
  const callers = players.filter(p => p.voice);
  const all = overall(players);
  return (
    <Section id="voice" title="Voice call">
      <Facts
        items={{
          'In the call': all.people,
          Connections: all.links,
          'Through the relay': all.relay,
          'Not connected': all.broken,
          'Relay server': relay ? 'Ready' : 'Not set up',
        }}
      />
      {!!callers.length && (
        <div class="sheet call-list">
          {callers.map(p => {
            const by = pairsOf(p, players).filter(x => wayOf(x) === 'Relay');
            const wrong = troubles(p, players);
            return (
              <a key={p.id} href={playerPath(room, p.id) + '#voice'}>
                <span>
                  <b>{p.name}</b>
                  <small>
                    {[p.muted ? 'Muted' : 'Mic on', by.length && 'Relay with ' + by.map(x => x.other.name).join(', ')]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                  {wrong.map(t => (
                    <small key={t} class="error">
                      {t}
                    </small>
                  ))}
                </span>
                <Next />
              </a>
            );
          })}
        </div>
      )}
    </Section>
  );
}

/** One player's side of the call, with each other person in it. */
export function PlayerCall({
  room,
  p,
  players,
  points,
}: {
  room: RoomSummary;
  p: Reading;
  players: Reading[];
  points: RoomPoint[];
}) {
  if (!p.voice) return null;
  const pairs = pairsOf(p, players);
  const wrong = troubles(p, players);
  const { average, noise, auto } = speechFacts(p);
  const turned = (listener: Reading['id'], by: number) => {
    const who = players.find(o => o.id === listener);
    const level = who && levelFor(who, by);
    return level !== undefined && level < 100 && ` · turned down to ${level}%`;
  };
  return (
    <Section id="voice" title="Voice call">
      {wrong.map(t => (
        <p key={t} class="error">
          {t}
        </p>
      ))}
      <Facts
        items={{
          'For everyone': <TrimPlayer room={room} p={p} />,
          'Talks at, on average': average,
          'Background noise': noise,
          'Evened to': auto,
        }}
      />
      <div class="sheet call-list">
        {pairs.map(x => (
          <div key={x.other.id}>
            <span>
              <b>{x.other.name}</b>
              <small>
                Hears {x.other.name}: {flow(x.hears)}
                {turned(p.id, x.other.id)}
              </small>
              <small>
                Heard by {x.other.name}: {flow(x.heard)}
                {turned(x.other.id, p.id)}
              </small>
            </span>
            <strong class={wayOf(x) === 'Not connected' ? 'error' : undefined}>{wayOf(x)}</strong>
          </div>
        ))}
        {!pairs.length && <Empty>Nobody else is in the call.</Empty>}
      </div>
      <h3>Volume over time</h3>
      <SpeechCharts callers={[p]} points={points} />
    </Section>
  );
}
