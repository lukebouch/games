// Game codes: a host who knows one opens the locked games (LOCKED in games/shelf.ts) in their room. The server checks
// it, and this browser remembers it for the next room they host.
import { useState } from 'preact/hooks';
import { gameCodeOf, type RoomView, type Unlocked } from '../protocol.ts';
import { mayChange } from './choices.ts';
import { gameCode } from './memory.ts';
import type { Session } from './session.ts';

/** Whether the remembered code was tried since they came into this room. */
let offered = false;
/** The code they typed that is still to be answered, and what is said of the last one. */
let typed = '';
let said = '';
export function newRoom() {
  offered = false;
  typed = said = '';
}
/** Tries the remembered code, once they are who chooses the game. */
export function offerCode(s: Session, room: RoomView) {
  const code = gameCode.get();
  if (offered || !code || room.unlocked || !mayChange({ s, room })) return;
  offered = true;
  s.send({ t: 'unlock', code });
}
/** Says nothing of a remembered code that no longer works, but forgets it. */
export function tried(s: Session, code: string, result: Unlocked) {
  if (result === 'open') gameCode.set(code);
  else if (result === 'wrong' && gameCode.get() === code) gameCode.set('');
  if (code !== typed) return;
  typed = '';
  const words = {
    open: '',
    wrong: 'That game code doesn’t work. Check it and try again.',
    wait: 'Too many tries. Try again in a minute.',
  };
  said = words[result];
  // What opened is on the shelf now, in place of the form.
  s.tell(result === 'open' ? 'Unlocked. This browser will remember the code.' : s.notice);
}

/** Below the shelf, for whoever chooses the game. */
export function GameCode({ s }: { s: Session }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  if (!open)
    return (
      <button id="havecode" onClick={() => setOpen(true)}>
        Have a game code?
      </button>
    );
  const send = (e: Event) => {
    e.preventDefault();
    typed = gameCodeOf(code);
    if (typed) s.send({ t: 'unlock', code: typed });
  };
  return (
    <form id="codeform" onSubmit={send}>
      <label for="gamecode">Game code</label>
      <input
        id="gamecode"
        value={code}
        maxLength={40}
        autoComplete="off"
        spellcheck={false}
        autocapitalize="characters"
        autoFocus
        onInput={e => setCode(e.currentTarget.value)}
      />
      <button class="go">Unlock</button>
      <button
        type="button"
        onClick={() => {
          said = '';
          setOpen(false);
        }}
      >
        Cancel
      </button>
      <p role="status">{said}</p>
    </form>
  );
}
