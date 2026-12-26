// A screen left on to show a room, such as a TV: its own page at /tv, and what any spectator's screen does to stay on.
import { useState } from 'preact/hooks';
import { TV_CODE } from '../protocol.ts';
import { startAudio } from './audio.ts';
import { lastTv } from './memory.ts';
import { Tiles } from './lobby.tsx';
import type { Session } from './session.ts';

/** Whether this page is the one for a TV. */
export const onTv = () => /\/tv\/?$/.test(location.pathname);

/** What a TV shows when it has no room: its code, and how to send a room to it. */
export function Pair({ s }: { s: Session }) {
  return (
    <>
      <h2 id="pairhead">Show a room on this TV</h2>
      <div class="tiles" id="paircode" aria-label={s.tv ? `TV code ${[...s.tv].join(' ')}` : undefined}>
        <Tiles code={s.tv || '    '} />
      </div>
      <p id="pairhow">
        {s.tv ? (
          <>
            In the room’s lobby, choose <b>Show on TV</b> and type <b>{s.tv}</b>.
          </>
        ) : (
          'Connecting…'
        )}
      </p>
      <p id="pairstatus" role="status">
        {s.notice}
      </p>
      {document.fullscreenEnabled && !document.fullscreenElement && (
        <p id="pairfull">Press OK or click for full screen.</p>
      )}
    </>
  );
}

/** In the lobby: sends the room to a TV by its code. */
export function CastTv({ s }: { s: Session }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  if (!open)
    return (
      <button
        id="cast"
        onClick={() => {
          setCode(lastTv.get());
          setOpen(true);
        }}
      >
        Show on TV
      </button>
    );
  const send = (e: Event) => {
    e.preventDefault();
    if (!TV_CODE.test(code)) {
      s.tell('A TV’s code is 4 letters. Open /tv on the TV to see it.');
      return;
    }
    lastTv.set(code);
    s.send({ t: 'cast', tv: code });
    setOpen(false);
  };
  return (
    <form id="castform" onSubmit={send}>
      <label for="tvcode">TV code</label>
      <input
        id="tvcode"
        value={code}
        maxLength={4}
        autoComplete="off"
        spellcheck={false}
        autocapitalize="characters"
        autoFocus
        onInput={e => setCode(e.currentTarget.value.toUpperCase().replace(/[^A-Z]/g, ''))}
      />
      <button class="go">Show</button>
      <button type="button" onClick={() => setOpen(false)}>
        Cancel
      </button>
    </form>
  );
}

let lock: WakeLockSentinel | null = null;
let asking = false;
/**
 * Keeps the screen from sleeping while `want`. Browsers let go when the page is hidden, so it is asked for again on
 * coming back. Only over https.
 */
export function stayAwake(want: boolean) {
  if (!('wakeLock' in navigator)) return;
  if (!want) {
    void lock?.release();
    lock = null;
    return;
  }
  if (lock || asking || document.visibilityState !== 'visible') return;
  asking = true;
  navigator.wakeLock
    .request('screen')
    .then(
      l => {
        lock = l;
        l.addEventListener('release', () => {
          if (lock === l) lock = null;
        });
      },
      () => {},
    )
    .finally(() => {
      asking = false;
    });
}

/** Hides the mouse pointer on a spectator's screen once it stops moving. */
export function hidePointer() {
  let t = 0;
  addEventListener('pointermove', () => {
    delete document.body.dataset.still;
    clearTimeout(t);
    t = window.setTimeout(() => {
      document.body.dataset.still = '';
    }, 2500);
  });
}

/** On a TV, any press of the remote starts the sound and goes full screen. Back and Escape are left to leave it. */
export function pressToFill() {
  const go = (e: Event) => {
    startAudio();
    if (e instanceof KeyboardEvent && /^(Escape|Backspace|GoBack|BrowserBack)$/.test(e.key)) return;
    if (document.fullscreenEnabled && !document.fullscreenElement)
      void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  };
  addEventListener('keydown', go);
  addEventListener('pointerdown', go);
}
