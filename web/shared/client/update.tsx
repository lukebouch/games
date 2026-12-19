// Says when the server has moved on to a newer Bonus Room than this page.
import { BUILD, reload, stale, tried } from './fresh.ts';
import type { Session } from './session.ts';
import { joinDraft } from './join.ts';

function destination(s: Session, restarted = false) {
  return s.joined || s.isTv ? { code: s.code, spectating: s.spectating, name: s.name, restarted } : joinDraft();
}

/** The deploy stream reaches idle tabs too. The room handshake also checks after a reconnect. */
export function refresh(s: Session, build: string, restarted = false) {
  if (stale(BUILD, build, tried()) !== 'reload') return false;
  return reload(destination(s, restarted || s.restarting), build);
}

export const Update = ({ s }: { s: Session }) => s.joined && BUILD && s.build && s.build !== BUILD ? <>
  <span>The game was updated. Reload to keep playing.</span>
  <button id="reload" onClick={() => reload(destination(s), s.build, true)}>Reload<kbd> (Menu button)</kbd></button>
</> : null;
/** What is shown over everything while the server restarts and this page comes back into its room. */
export const Restarting = ({ s }: { s: Session }) => s.restarting ? <div class="loading">
  <i aria-hidden="true" />
  <h2>Bonus Room is updating</h2>
  <p>{s.quick ? 'You’ll rejoin Quick Play automatically.' : s.code ? <>You’ll be back in room <b>{s.code}</b> automatically as soon as it’s ready.</> : 'This screen will come back automatically as soon as it’s ready.'}{s.room?.phase === 'match' && ' The match in progress has ended.'}</p>
</div> : null;
