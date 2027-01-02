import { useEffect, useRef, useState } from 'preact/hooks';
import type { RoomView } from '../protocol.ts';
import type { In } from './choices.ts';
import { Icon } from './icon.tsx';
import './ready.css';

type Check = NonNullable<RoomView['ready']>;

/** An answer is for the rules on screen. A host can start even if nobody answers. */
export function Ready({ s, room, check: { revision, ids } }: In & { check: Check }) {
  const mine = ids.includes(s.id);
  const was = useRef({ revision, mine });
  const [changed, say] = useState(false);
  useEffect(() => {
    if (mine) say(false);
    else if (was.current.mine) say(was.current.revision !== revision);
    was.current = { revision, mine };
  }, [mine, revision]);
  const guests = room.players.filter(p => p.connected && p.id !== room.host);
  if (!guests.length) return null;
  const player = !s.spectating && s.id !== room.host;
  const all = ids.length === guests.length;
  const waiting = guests.filter(p => !ids.includes(p.id));
  return (
    <div id="rollcall">
      {player && (
        <button
          id="ready"
          class="go"
          aria-pressed={mine}
          title={mine ? 'Take back my ready check' : undefined}
          onClick={() => s.send({ t: 'ready', revision, on: !mine })}
        >
          {mine && <Icon d="m4 10 4 4 8-9" />}
          {mine ? 'Ready' : 'I’m ready'}
        </button>
      )}
      <div role="status" aria-atomic="true">
        <strong class={all ? 'all' : ''}>{all ? 'Everyone’s ready' : `${ids.length} of ${guests.length} ready`}</strong>
        {player && changed && <p>The settings changed. Ready for these rules?</p>}
        {!player && !all && ids.length > 0 && waiting.length <= 3 && (
          <p>Still waiting for {waiting.map(p => p.name).join(', ')}</p>
        )}
      </div>
    </div>
  );
}
