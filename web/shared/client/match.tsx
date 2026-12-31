// What surrounds a game on screen.
import { COLORS, type RoomView } from '../protocol.ts';
import { benched, blocked, runs, sitting } from './facts.ts';
import { TalkMark } from './call.tsx';
import type { GameContext } from './game.ts';
import { gameOf } from './games.ts';
import { setUp } from './queue.tsx';
import type { Session } from './session.ts';
import type { Voice } from './voice.ts';

export type Marks = Parameters<GameContext['marks']>[0];
export function Roster({ s, v, room, marks }: { s: Session; v: Voice; room: RoomView; marks: Marks }) {
  return (
    <>
      {room.players.map(p => {
        const mark = marks.get(p.id);
        const note = p.connected ? (mark?.note ?? (benched(room, p.id) ? 'watching' : undefined)) : 'away';
        return (
          <li
            key={p.id}
            class={mark?.out ? 'out' : ''}
            data-who={p.id}
            style={s.spectating ? { '--c': COLORS[p.color] } : undefined}
          >
            <i style={{ background: COLORS[p.color] }} />
            {s.spectating ? (
              <span>
                {p.name}
                <small>{note ?? ''}</small>
              </span>
            ) : (
              <span>{p.name + (p.id === s.id ? ' (you)' : '') + (note ? ` (${note})` : '')}</span>
            )}
            <TalkMark talk={v.talk(p.id)} />
          </li>
        );
      })}
    </>
  );
}
/** Downloads the last match's journal: everything that happened in it, to work out afterwards how robots played. */
export function Journal({ room }: { room: RoomView }) {
  const id = room.journal;
  if (!id) return null;
  return (
    <button
      id="journal"
      title="Everything that happened in the match, as a file"
      onClick={() => {
        const a = document.createElement('a');
        a.href = `/journals/${id}`;
        a.download = `${id}.jsonl`;
        a.click();
      }}
    >
      Download match log
    </button>
  );
}
export function End({ s, room }: { s: Session; room: RoomView }) {
  const host = runs({ room, id: s.id, admin: s.admin });
  const g = gameOf(room.game);
  const next = gameOf(room.queue?.games[0]);
  const change = next && next !== g;
  const turns = !s.quick && g && sitting(room, g.info);
  return (
    <>
      <h2 id="champ">{room.result ?? ''}</h2>
      <div id="endbtns" hidden={!host}>
        {change && (
          <button class="go" id="setupnext" onClick={() => setUp(s, next)}>
            Set up {next.info.name}
          </button>
        )}
        <button
          id="rematch"
          class={change ? '' : 'go'}
          disabled={!!blocked(room, g?.info)}
          onClick={() => s.send({ t: 'start' })}
        >
          {next && next === g ? 'Rematch · Next in queue' : 'Rematch'}
        </button>
        <button id="again" onClick={() => s.send({ t: 'setup' })}>
          {change ? 'Game settings' : 'Change settings'}
        </button>
        <button id="other" onClick={() => s.send({ t: 'pick', game: '' })}>
          {change ? 'All games' : 'Choose another game'}
        </button>
      </div>
      {turns && <p id="endturns">{turns}</p>}
      <p id="endwait" hidden={host}>
        {room.next
          ? `${room.next.label} · Starts in ${room.next.seconds}s`
          : next
            ? 'Up next · ' + next.info.name
            : 'Waiting for the host to choose what’s next'}
      </p>
      {s.quick && (
        <button id="quickleave" onClick={() => s.leave()}>
          Leave
        </button>
      )}
      {!s.quick && (
        <p id="endjournal">
          <Journal room={room} />
        </p>
      )}
    </>
  );
}
