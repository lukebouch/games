// How loud everyone in the voice call is: how they talk, what is done about it, and who has turned whom down.
import { useEffect, useState } from 'preact/hooks';
import type { Reading, RoomPoint, RoomSummary } from '../../monitor.ts';
import { NORMAL } from '../speech.ts';
import { Trim, percentOf } from '../trim.tsx';
import { Chart, Charts } from './Chart.tsx';
import { levelFor } from './call.ts';
import { giveHelp } from './help.ts';
import { playerPath } from './routes.ts';
import { Section } from './ui.tsx';

/** Charts only go up from 0. This has normal halfway up, where they have their line, and as loud as there is on top. */
const TOP = -2 * NORMAL;
/** Compared with how loud everyone is meant to be. */
const against = (dB: number) => {
  if (dB <= -TOP) return 'Silent';
  const by = dB - NORMAL;
  return by ? `${by > 0 ? '+' : '−'}${Math.abs(by)} dB` : 'Normal';
};
/** How long a press is shown before word comes back that it was done. */
const PENDING_MS = 3000;

/** Turns them up or down for everyone. Shows where it is going at once, so that it can be pressed again. */
export function TrimPlayer({ room, p }: { room: RoomSummary; p: Reading }) {
  const [want, go] = useState<number>();
  const [failed, fail] = useState(false);
  useEffect(() => {
    if (want === undefined) return;
    if (want === p.trim) return go(undefined);
    const timer = setTimeout(go, PENDING_MS, undefined);
    return () => clearTimeout(timer);
  }, [want, p.trim]);
  return (
    <>
      <Trim
        name={p.name}
        db={want ?? p.trim}
        set={async db => {
          go(db);
          const ok = await giveHelp(room, p.id, { do: 'trim', db });
          fail(!ok);
          if (!ok) go(undefined);
        }}
      />
      {failed && (
        <small class="error" role="alert">
          That didn’t work
        </small>
      )}
    </>
  );
}

/** What is made of their voice, in words. */
export function speechFacts({ line, muted }: Reading) {
  const s = line?.speech;
  return {
    average: s?.loud === undefined ? '—' : against(s.loud),
    noise: s && !muted ? against(s.noise) : '—',
    auto: s?.auto === undefined ? '—' : percentOf(s.auto),
  };
}

function Loudness({ room, callers }: { room: RoomSummary; callers: Reading[] }) {
  return (
    <div class="sheet comparison levels">
      <table aria-label="Voice levels">
        <thead>
          <tr>
            <th>Person</th>
            <th>For everyone</th>
            <th>
              Talks at<small>Average</small>
            </th>
            <th>
              Background<small>Behind them</small>
            </th>
            <th>
              Evened to<small>Automatic</small>
            </th>
          </tr>
        </thead>
        <tbody>
          {callers.map(p => {
            const { average, noise, auto } = speechFacts(p);
            return (
              <tr key={p.id}>
                <th scope="row">
                  <a href={playerPath(room, p.id) + '#voice'}>{p.name}</a>
                </th>
                <td>
                  <TrimPlayer room={room} p={p} />
                </td>
                <td>{average}</td>
                <td>{noise}</td>
                <td>{auto}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Each listener's own setting for each other person. */
function Hears({ callers }: { callers: Reading[] }) {
  return (
    <div class="sheet comparison levels">
      <table aria-label="Who has whom turned down">
        <thead>
          <tr>
            <th>Listener</th>
            {callers.map(p => (
              <th key={p.id}>{p.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {callers.map(p => (
            <tr key={p.id}>
              <th scope="row">{p.name}</th>
              {callers.map(o => {
                const level = levelFor(p, o.id);
                return (
                  <td key={o.id} class={level !== undefined && level < 100 ? 'turned' : undefined}>
                    {p === o || level === undefined ? '—' : level ? level + '%' : 'Off'}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const height = (dB?: number) => (dB === undefined ? undefined : Math.max(0, Math.min(TOP, dB + TOP)));
const said = (n: number) => against(n - TOP);

/** One for each person, all to the same scale and read at the same moment. */
export function SpeechCharts({ callers, points }: { callers: Reading[]; points: RoomPoint[] }) {
  const of = (at: RoomPoint, id: number) => at.players.find(q => q.id === id);
  return (
    <>
      <Charts>
        {callers.map(p => (
          <Chart
            key={p.id}
            title={p.name}
            rows={points}
            floor={TOP}
            lines={[
              ['Talking', at => height(of(at, p.id)?.said)],
              ['Background', at => height(of(at, p.id)?.noise)],
            ]}
            format={said}
          />
        ))}
      </Charts>
      <p class="footnote">
        The line across the middle is normal. This is their microphone, before anything here turns it up or down. Up to
        two minutes, reported every five seconds. Gaps mean they weren’t talking, or were muted.
      </p>
    </>
  );
}

export function VoiceLevels({
  room,
  players,
  points,
  evened,
}: {
  room: RoomSummary;
  players: Reading[];
  points: RoomPoint[];
  evened: boolean;
}) {
  const callers = players.filter(p => p.voice);
  if (!callers.length) return null;
  return (
    <Section id="levels" title="Voice levels">
      <Loudness room={room} callers={callers} />
      <p class="footnote">
        For everyone turns someone up or down for the whole call, on top of what each listener chose. Average and
        background are compared with normal, before any change.
        {!evened && ' Even out voices is off in this room’s settings, so the automatic levels aren’t being used.'}
      </p>
      {callers.length > 1 && (
        <>
          <h3>Who has whom turned down</h3>
          <Hears callers={callers} />
        </>
      )}
      <h3>Volume over time</h3>
      <SpeechCharts callers={callers} points={points} />
    </Section>
  );
}
