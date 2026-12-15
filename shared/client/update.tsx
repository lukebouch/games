// Says when the server has moved on to a newer Bonus Room than this page.
import { BUILD, reload, stale, tried } from './fresh.ts';
import type { Session } from './session.ts';

/** A TV showing its code loses nothing by reloading either. */
const screen = () => (document.body.dataset.screen === 'pair' ? 'lobby' : document.body.dataset.screen);
const now = (s: Session) => (s.joined ? stale(BUILD, s.build, screen(), tried()) : '');
const go = (s: Session, restarted = false) => reload({ code: s.code, spectating: s.spectating, name: s.name, ...(restarted && { restarted }) }, s.build);
export const Update = ({ s }: { s: Session }) => now(s) ? <>
  <span>The game was updated. Reload to keep playing.</span>
  <button id="reload" onClick={() => go(s)}>Reload<kbd> (Menu button)</kbd></button>
</> : null;
/** Nothing is lost by reloading in the lobby, so there it happens by itself. */
export function act(s: Session) { if (now(s) === 'reload') go(s); }
/** Back after the server restarted for an update: if it is a newer Bonus Room, this page reloads into it at once, wherever it was. Whether it did. */
export function updated(s: Session) {
  if (!BUILD || !s.build || s.build === BUILD) return false;
  go(s, true);
  return true;
}
/** What is shown over everything while the server restarts and this page comes back into its room. */
export const Restarting = ({ s }: { s: Session }) => s.restarting ? <div class="loading">
  <i aria-hidden="true" />
  <h2>Bonus Room is updating</h2>
  <p>{s.code ? <>You’ll be back in room <b>{s.code}</b> automatically as soon as it’s ready.</> : 'This screen will come back automatically as soon as it’s ready.'}{s.room?.phase === 'match' && ' The match in progress has ended.'}</p>
</div> : null;
