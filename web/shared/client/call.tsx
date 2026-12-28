// What the voice call looks like: its buttons, and the mark beside everyone who is in it.
import { Icon } from './icon.tsx';
import type { Talk, Voice } from './voice.ts';

const MIC = 'M10 2.5a2.5 2.5 0 0 0-2.5 2.5v4.5a2.5 2.5 0 0 0 5 0V5A2.5 2.5 0 0 0 10 2.5zM5 9a5 5 0 0 0 10 0M10 14v3.5';
const PHONE = 'M4 3h3l1.5 4-2 1.5a9 9 0 0 0 5 5l1.5-2 4 1.5v3a1 1 0 0 1-1 1A13 13 0 0 1 3 4a1 1 0 0 1 1-1z';

export { PHONE };
export const MUTE_KEY = 'KeyJ';
/** Focus is dropped, so Space goes to the game and not the button. */
const press = (run: () => void) => (e: { currentTarget: HTMLElement }) => {
  e.currentTarget.blur();
  run();
};
/** `host` is who lets them in, if they have to ask. */
export function Call({ v, host }: { v: Voice; host: string }) {
  const mic = v.listening ? 'No mic' : v.muted ? 'Mic off' : 'Mic on';
  if (v.waiting)
    return (
      <>
        <span id="asking" key="asking" role="status" title={`Waiting for ${host} to let you into the call`}>
          <Icon d={PHONE} />
          <span>Asking the host</span>
        </span>
        <button
          id="hangup"
          key="hangup"
          title="Stop asking to join the call"
          aria-label="Stop asking"
          onClick={press(() => v.leave())}
        >
          <Icon d={PHONE} off />
          <span>Cancel</span>
        </button>
      </>
    );
  return v.on ? (
    <>
      <button
        id="mic"
        key="mic"
        title={v.listening ? 'You can only listen' : 'Turn your microphone on or off (J)'}
        aria-label={mic}
        aria-keyshortcuts="J"
        aria-pressed={v.muted ? 'true' : 'false'}
        disabled={v.listening}
        onClick={press(() => v.toggleMute())}
      >
        <Icon d={MIC} off={v.muted} />
        <span>{mic}</span>
        {!v.listening && <kbd>J</kbd>}
      </button>
      <button
        id="hangup"
        key="hangup"
        title="Leave the voice call"
        aria-label="Leave call"
        onClick={press(() => v.leave())}
      >
        <Icon d={PHONE} off />
        <span>Leave call</span>
      </button>
    </>
  ) : (
    <button
      id="call"
      key="call"
      title="Talk with everyone in the room"
      aria-label="Join call"
      onClick={press(() => void v.join())}
    >
      <Icon d={PHONE} />
      <span>Join call</span>
    </button>
  );
}

/** A chain link pulled apart, for a call that can't get through: not the mic, so it can't be read as muted. */
const UNLINK = 'M8 14.5H6a4.5 4.5 0 0 1 0-9h2M12 5.5h2a4.5 4.5 0 0 1 0 9h-2M10 2v2M10 16v2';
const MARKS: Partial<Record<Talk, string>> = { asking: PHONE, unreachable: UNLINK };

const WORDS: Record<Exclude<Talk, ''>, string> = {
  on: 'In the call',
  muted: 'Muted',
  connecting: 'Connecting to the call',
  unreachable: 'Your networks can’t connect a call',
  asking: 'Asking to join the call',
};
export const TalkMark = ({ talk }: { talk: Talk }) =>
  talk ? (
    <em class={`talk ${talk}`} role="img" aria-label={WORDS[talk]} title={WORDS[talk]}>
      <Icon d={MARKS[talk] ?? MIC} off={talk === 'muted'} />
    </em>
  ) : null;
