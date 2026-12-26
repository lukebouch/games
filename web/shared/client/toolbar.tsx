import { useEffect, useState } from 'preact/hooks';
import { canHandOver, hostName, inGame, runs } from './facts.ts';
import { Asks } from './asks.tsx';
import { EXPAND, Icon } from './icon.tsx';
import { gameOf } from './games.ts';
import { Call } from './call.tsx';
import { Copy } from './copy.tsx';
import { inviteLink } from './links.ts';
import { muteLabel, openOptions } from './options.tsx';
import type { Session } from './session.ts';
import { Voice } from './voice.ts';

/** What the page is called: the game being played, if there is one. */
export const pageName = ({ room }: Session) => (room && inGame(room) && gameOf(room.game)?.info.name) || 'Bonus Room';

export const Title = ({ s, place }: { s: Session; place: string }) => (
  <>
    <b id="mark">{pageName(s)}</b>
    {place && <span id="place">{place}</span>}
    <span id="badge" hidden={!s.spectating}>
      {s.waiting ? `Waiting for ${s.code}` : `Spectating ${s.code}`}
    </span>
    {s.isTv && s.tv && <span id="tvbadge">{`TV ${s.tv}`}</span>}
    <Net s={s} />
  </>
);

/**
 * Says so when the connection is the trouble, so nobody blames the game, or their own aim. Nothing while it is fine.
 */
function Net({ s }: { s: Session }) {
  if (!s.joined || !s.connected || !(s.weak || s.sluggish)) return null;
  const words = s.weak ? 'Weak connection' : `Slow connection · ${Math.round(s.ping * 1000)} ms`;
  return (
    <span id="net" role="status" data-weak={s.weak || undefined} title="Your connection to the server">
      {words}
    </span>
  );
}

/** For what can't be taken back partway through a match, so it takes a second click. */
function Twice({ id, sure, act, children }: { id: string; sure: string; act: () => void; children: string }) {
  const [armed, arm] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(arm, 3000, false);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      id={id}
      onClick={e => {
        e.currentTarget.blur();
        if (armed) act();
        arm(!armed);
      }}
    >
      {armed ? sure : children}
    </button>
  );
}

function FullScreen({ hidden }: { hidden: boolean }) {
  const label = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
  const change = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  return (
    <button
      id="full"
      hidden={hidden || !document.fullscreenEnabled}
      aria-label={label}
      onClick={e => {
        e.currentTarget.blur(); // so Space goes to the game, not the button
        void change().catch(() => {});
      }}
    >
      <Icon d={EXPAND} />
      <span>{label}</span>
    </button>
  );
}

function leaveLabel(s: Session) {
  if (s.isTv) return 'Stop showing';
  if (s.spectating) return s.waiting ? 'Stop waiting' : 'Stop watching';
  return s.quick ? 'Leave Quick Play' : 'Leave room';
}

export function Tools({ s, v, handOver, leave }: { s: Session; v: Voice; handOver: () => void; leave: () => void }) {
  const { room, id, admin } = s;
  const here = room && { room, id, admin };
  return (
    <>
      <Asks s={s} />
      {here && canHandOver(here) && (
        <button id="handover" onClick={handOver}>
          Change host
        </button>
      )}
      {here && runs(here) && room.phase === 'match' && (
        <Twice id="endmatch" sure="End for everyone?" act={() => s.send({ t: 'setup' })}>
          End match
        </Twice>
      )}
      <FullScreen hidden={!here && !s.spectating} />
      {!s.quick && Voice.works && here && !s.spectating && <Call v={v} host={hostName(room)} />}
      <button
        id="openoptions"
        title="Sound, controls, graphics and the match"
        onClick={e => {
          e.currentTarget.blur();
          openOptions();
        }}
      >
        Settings{muteLabel() && <span class="muted">{` · ${muteLabel()}`}</span>}
      </button>
      {!s.quick && (
        <Copy id="share" title="Copy invite link" link={() => inviteLink(s.code)} blur>
          Code <b id="code">{s.code}</b>
        </Copy>
      )}
      {!s.spectating && room?.phase === 'match' ? (
        <Twice key="sure" id="leave" sure="Sure?" act={leave}>
          Leave
        </Twice>
      ) : (
        <button key="leave" id="leave" onClick={leave}>
          {leaveLabel(s)}
        </button>
      )}
    </>
  );
}
