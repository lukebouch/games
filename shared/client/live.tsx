// The settings the host can change partway through a match, such as who hears whom in the voice call.
import { render } from 'preact';
import { liveOf } from '../protocol.ts';
import { inGame, isHost } from './facts.ts';
import { gameOf } from './games.ts';
import { Choices } from './lobby.tsx';
import { $ } from './page.ts';
import type { Session } from './session.ts';

const dialog = $<HTMLDialogElement>('live');
let session: Session | null = null;

/** Whether this player can change any setting of the match on now. */
export function canTweak(s: Session) {
  const { room } = s, g = room && gameOf(room.game);
  return !!g && !s.spectating && isHost({ room, id: s.id }) && inGame(room) && liveOf(g.info.settings).length > 0;
}
export function openLive(s: Session) { session = s; draw(); if (!dialog.open) dialog.showModal(); }
export const closeLive = () => dialog.close();
/** Up to date with the room, and gone once they can't change anything. */
export function drawLive(s: Session) {
  session = s;
  if (!dialog.open) return;
  if (canTweak(s)) draw(); else closeLive();
}
function draw() {
  const s = session!, room = s.room!, g = gameOf(room.game)!;
  render(<>
    <h2 id="livehead">Match settings</h2>
    <p>Changes take effect right away, for everyone.</p>
    <Choices s={s} room={room} g={g} live />
    <button id="closelive" onClick={closeLive}>Done</button>
  </>, dialog);
}
dialog.addEventListener('pointerdown', e => {
  const r = dialog.getBoundingClientRect();
  if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) closeLive();
});
// The browser gives focus back to the button, where Space would press it again instead of going to the game.
dialog.addEventListener('close', () => { if (document.body.dataset.screen === 'game') (document.activeElement as HTMLElement | null)?.blur(); });
