// Letting people into the voice call: the host answers whoever asks to join it, wherever they are at the time.
import { render } from 'preact';
import { forDevice } from '../../kit/input/device.ts';
import { COLORS, type Person } from '../protocol.ts';
import { PHONE } from './call.tsx';
import { runs } from './facts.ts';
import { Icon } from './icon.tsx';
import { outside } from './settings.tsx';
import { $ } from './page.ts';
import type { Session } from './session.ts';

export const ANSWER_KEY = 'KeyL';
const dialog = $<HTMLDialogElement>('letin');
let session: Session | null = null;

/** Who is asking to join the call, if this page's player may answer them. */
export function askers(s: Session): Person[] {
  const { room } = s;
  return room && !s.spectating && runs({ room, id: s.id, admin: s.admin }) ? room.players.filter(p => p.asking) : [];
}
/** How to answer, on whatever they play with now. */
export const howToAnswer = () =>
  forDevice({
    keys: 'Press L to answer.',
    pad: 'Press View to answer.',
    touch: 'Tap the call button at the top to answer.',
  });

/** Opens the answers, if anyone is asking. False if nobody is. */
export function openAsks(s: Session) {
  session = s;
  if (!askers(s).length) return false;
  draw();
  if (!dialog.open) {
    // A game that has the mouse gives it back, to press with.
    if (document.pointerLockElement) document.exitPointerLock();
    dialog.showModal();
  }
}
/** Up to date with the room, and gone once nobody is asking or they may no longer answer. */
export function drawAsks(s: Session) {
  session = s;
  if (!dialog.open) return;
  if (askers(s).length) draw();
  else dialog.close();
}

function draw() {
  const s = session!;
  const list = askers(s);
  const at = (document.activeElement as HTMLElement | null)?.dataset.ask;
  const answer = (id: number, yes: boolean) => s.send({ t: 'answer', id, yes });
  render(
    <>
      <h2 id="letinhead">Let into the call?</h2>
      <p>Only let in people you know. They’ll hear everyone in the call, and be heard.</p>
      <ul id="asklist">
        {list.map(p => (
          <li key={p.id} style={{ '--c': COLORS[p.color] }}>
            <i />
            <span>
              <b>{p.name}</b>
              {!p.connected && <small>Away</small>}
            </span>
            <button data-ask={`${p.id} yes`} aria-label={`Let ${p.name} in`} onClick={() => answer(p.id, true)}>
              Let in
            </button>
            <button data-ask={`${p.id} no`} aria-label={`Don’t let ${p.name} in`} onClick={() => answer(p.id, false)}>
              Say no
            </button>
          </li>
        ))}
      </ul>
      <button id="asklater" data-ask="later" onClick={() => dialog.close()}>
        Later
      </button>
    </>,
    dialog,
  );
  // Answering one keeps the keyboard or controller on the next, rather than losing it.
  if (at && !dialog.querySelector(`[data-ask="${at}"]`)) dialog.querySelector<HTMLElement>('[data-ask]')?.focus();
}

/** For the bar: who is asking, for the host to open their answers from. */
export function Asks({ s }: { s: Session }) {
  const list = askers(s);
  if (!list.length) return null;
  const words = list.length === 1 ? `${list[0].name} asks to join the call` : `${list.length} ask to join the call`;
  return (
    <button
      id="asks"
      key="asks"
      title={`${words}. Answer (L)`}
      onClick={e => {
        e.currentTarget.blur();
        openAsks(s);
      }}
    >
      <Icon d={PHONE} />
      <span>{words}</span>
      <b aria-hidden="true">{list.length}</b>
    </button>
  );
}

dialog.addEventListener('pointerdown', outside);
// The browser gives focus back to the button, where Space would press it again instead of going to the game.
dialog.addEventListener('close', () => {
  if (document.body.dataset.screen === 'game') (document.activeElement as HTMLElement | null)?.blur();
});
