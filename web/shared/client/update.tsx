// Says when the server has moved on to a newer Bonus Room than this page.
import { BUILD, reload, stale, tried } from './fresh.ts';
import type { Session } from './session.ts';
import { joinDraft } from './join.ts';

function destination(s: Session, restarted = false) {
  return s.joined || s.isTv || (s.incompatible && s.code)
    ? { code: s.code || s.tvReturn, spectating: s.spectating, name: s.name, restarted }
    : joinDraft();
}

/** The deploy stream reaches idle tabs too. The room handshake also checks after a reconnect. */
export function refresh(s: Session, build: string, restarted = false) {
  // A reconnect clears room until the first snapshot. Don't mistake that gap for a lobby.
  if (!restarted && !s.incompatible && s.joined && !s.waiting && s.code && (!s.room || s.room.phase === 'match'))
    return false;
  if (stale(BUILD, build, tried()) !== 'reload') return false;
  return reload(destination(s, restarted || s.restarting), build);
}

/** Loads the page afresh, back into where it is now. */
export const reloadNow = (s: Session) => reload(destination(s), s.build, true);

export const Update = ({ s, build }: { s: Session; build: string }) =>
  s.joined && BUILD && build && build !== BUILD ? (
    <>
      <span>An update is available. You can keep playing.</span>
      <button id="reload" onClick={() => reload(destination(s), build, true)}>
        Reload<kbd> (Menu button)</kbd>
      </button>
    </>
  ) : null;
/** What is shown over everything while the server restarts and this page comes back into its room. */
export const Restarting = ({ s }: { s: Session }) =>
  s.incompatible ? (
    <div class="loading" role="alert">
      <h2>Bonus Room needs an update</h2>
      <p>
        This page and the server use different versions. Reload to reconnect. If this keeps happening, wait for the
        update to finish and try again.
      </p>
      <button id="reload" onClick={() => reload(destination(s), s.build, true)}>
        Reload
      </button>
    </div>
  ) : s.restarting ? (
    <div class="loading">
      <i aria-hidden="true" />
      <h2>Bonus Room is updating</h2>
      <p>
        {s.quick ? (
          'You’ll rejoin Quick Play automatically.'
        ) : s.code ? (
          <>
            You’ll be back in room <b>{s.code}</b> automatically as soon as it’s ready.
          </>
        ) : (
          'This screen will come back automatically as soon as it’s ready.'
        )}
        {s.room?.phase === 'match' && ' The match in progress has ended.'}
      </p>
    </div>
  ) : null;
