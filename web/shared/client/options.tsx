// The settings dialog: everything this player sets for themselves, in one place. The volume and the voice call, the
// game's own settings while it is on screen, the match's and the room's for the host partway through one, and this
// device's.
import { render } from 'preact';
import { useState } from 'preact/hooks';
import { CAPS, capped, saving, save, setCap } from '../../kit/canvas/battery.ts';
import { click, startAudio } from './audio.ts';
import { TalkMark } from './call.tsx';
import { inGame, runs } from './facts.ts';
import { fpsShown, onFps, toggleFps } from './fps.ts';
import type { Option } from './game.ts';
import { gameOf } from './games.ts';
import { LiveFields, RoomFields, liveSettings, outside } from './settings.tsx';
import { $ } from './page.ts';
import type { Session } from './session.ts';
import type { Voice } from './voice.ts';
import { Trim } from './trim.tsx';
import { voiceLevel } from './voices.ts';
import { CHANNELS, MAX, onVolume, setVolume, toggleMute, volume, volumePlace, type Channel } from './volume.ts';

export const MUTES: Record<string, Channel> = { KeyM: 'music', KeyN: 'effects' };
const NAMES = { music: 'Music', effects: 'Effects' };
const KEYS = { music: 'M', effects: 'N' };
const dialog = $<HTMLDialogElement>('options');
let session: Session | null = null;
let voice: Voice | null = null;
/** The game on screen's own, by its name. */
let own: { name: string; list: readonly Option[] } | null = null;

export function openOptions() {
  draw();
  if (!dialog.open) dialog.showModal();
}
export const closeOptions = () => dialog.close();
/** Keeps it up to date with the room and the call. */
export function drawOptions(s: Session, v: Voice) {
  session = s;
  voice = v;
  if (dialog.open) draw();
}
/** A game's own settings, until `signal` ends. */
export function gameOptions(name: string, list: readonly Option[], signal: AbortSignal) {
  if (signal.aborted) return;
  const mine = { name, list };
  own = mine;
  signal.addEventListener(
    'abort',
    () => {
      if (own === mine) {
        own = null;
        if (dialog.open) draw();
      }
    },
    { once: true },
  );
  if (dialog.open) draw();
}
/** Whether this player sets things for everyone in the match on now. In the lobby they do that in settings.tsx. */
const running = (s: Session) =>
  !!s.room && !s.spectating && inGame(s.room) && runs({ room: s.room, id: s.id, admin: s.admin });
/** What the button that opens it says besides, so that M and N can be seen to work. Empty while both are on. */
export function muteLabel() {
  const music = !volume('music');
  const effects = !volume('effects');
  if (music && effects) return 'Sound off';
  if (music) return 'Music off';
  return effects ? 'Effects off' : '';
}

function release(ch: Channel, to: number) {
  setVolume(ch, to, true);
  if (ch === 'effects') {
    startAudio();
    click();
  }
}
const percent = (level: number) => (level ? `${level}%` : 'Off');
/** An admin also gets to turn each person up or down for everyone. */
function Voices({ v, s }: { v: Voice; s: Session | null }) {
  const people = v.others();
  return people.length ? (
    <section aria-labelledby="voiceshead">
      <h3 id="voiceshead">Voice call</h3>
      {people.map(p => {
        const level = voiceLevel(p.name);
        const set = (e: { currentTarget: HTMLInputElement }) => v.setLevel(p.name, +e.currentTarget.value);
        const label = (
          <label key={p.id} class="range" data-who={p.id}>
            <span>
              <b>{p.name}</b>
              <TalkMark talk={v.talk(p.id)} />
            </span>
            <input
              type="range"
              data-voice={p.id}
              min={0}
              max={MAX}
              step={1}
              value={level}
              aria-label={`${p.name}’s voice`}
              onInput={set}
              onChange={set}
            />
            <output>{percent(level)}</output>
          </label>
        );
        if (!s?.admin) return label;
        return (
          <div key={p.id} class="voice">
            {label}
            <div class="everyone">
              <span>For everyone</span>
              <Trim name={p.name} db={p.trim ?? 0} set={db => s.send({ t: 'trim', id: p.id, db })} />
            </div>
          </div>
        );
      })}
    </section>
  ) : null;
}
/** Each is drawn again after it is changed, as one setting can lock another. */
function Row({ o }: { o: Option }) {
  const why = o.locked?.() || '';
  const title = why || o.title;
  const disabled = !!why;
  const name = (
    <span>
      {o.label}
      {o.keys && (
        <>
          {' '}
          <kbd>{o.keys}</kbd>
        </>
      )}
    </span>
  );
  const after =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      draw();
    };
  switch (o.kind) {
    case 'range': {
      const at = o.get();
      const set = after(o.set);
      return (
        <label class="range" title={title}>
          {name}
          <input
            type="range"
            min={o.min}
            max={o.max}
            step={o.step}
            value={at}
            disabled={disabled}
            onInput={e => set(+e.currentTarget.value)}
          />
          <output>{o.shown ? o.shown(at) : String(at)}</output>
        </label>
      );
    }
    case 'switch': {
      const set = after(o.set);
      return (
        <label class="tick" title={title}>
          <input type="checkbox" checked={o.get()} disabled={disabled} onChange={e => set(e.currentTarget.checked)} />
          {name}
          {o.preview?.()}
        </label>
      );
    }
    case 'choice': {
      const set = after(o.set);
      return (
        <label class="choice" title={title}>
          {name}
          <select value={o.get()} disabled={disabled} onChange={e => set(e.currentTarget.value)}>
            {o.choices.map(c => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      );
    }
    case 'action':
      return (
        <div class="action" title={title}>
          {name}
          <button
            type="button"
            disabled={disabled}
            aria-label={`${o.does} ${o.label.toLowerCase()}`}
            onClick={() => {
              closeOptions();
              o.act();
            }}
          >
            {o.does}
          </button>
        </div>
      );
  }
}
/** Shown for every game: battery saver, the FPS cap and the FPS counter hold on this device wherever it goes. */
const DEVICE: Option[] = [
  { kind: 'switch', label: 'Show FPS', keys: '`', get: fpsShown, set: toggleFps },
  {
    kind: 'range',
    label: 'FPS cap',
    title: 'The most frames drawn each second, in every game on this device. Lower saves battery on fast screens',
    min: 0,
    max: CAPS.length - 1,
    step: 1,
    get: () => CAPS.indexOf(capped() as (typeof CAPS)[number]),
    set: i => setCap(CAPS[i] ?? 0),
    shown: i => (CAPS[i] ? String(CAPS[i]) : 'Off'),
  },
  {
    kind: 'switch',
    label: 'Battery saver',
    title: 'Fewer frames and pixels, in every game on this device',
    get: saving,
    set: save,
  },
];
function ReportPlayer({ s }: { s: Session }) {
  const room = s.room!;
  const others = room.players.filter(p => p.id !== s.id);
  const [sent, setSent] = useState(false);
  if (!others.length) return null;
  return (
    <section>
      <h3>Report a player</h3>
      {sent ? (
        <p role="status">Report sent.</p>
      ) : (
        <form
          onSubmit={e => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            s.send({
              t: 'flag',
              match: room.matches,
              id: Number(data.get('player')),
              reason: data.get('reason') === 'cheating' ? 'cheating' : 'disruption',
            });
            setSent(true);
          }}
        >
          <label class="choice">
            Player
            <select name="player" required>
              <option value="">Choose a player</option>
              {others.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label class="choice">
            Reason
            <select name="reason">
              <option value="disruption">Disruptive play</option>
              <option value="cheating">Cheating</option>
            </select>
          </label>
          <button type="submit" disabled={!s.connected}>
            Send report
          </button>
        </form>
      )}
    </section>
  );
}

function draw() {
  const s = session;
  const room = s?.room;
  const runner = !!s && running(s);
  const live = runner && gameOf(room!.game);
  const mine = own?.list.filter(o => !o.hidden?.()) ?? [];
  render(
    <>
      <h2 id="optionshead">Settings</h2>
      <div class="cols">
        <section key="sound" aria-labelledby="volumehead">
          <h3 id="volumehead">{`${gameOf(volumePlace())?.info.name ?? 'Lobby'} volume`}</h3>
          {CHANNELS.map(ch => (
            <label key={ch} class="range">
              <span>
                {NAMES[ch]} <kbd>{KEYS[ch]}</kbd>
              </span>
              <input
                type="range"
                data-channel={ch}
                min={0}
                max={MAX}
                step={1}
                value={volume(ch)}
                aria-label={NAMES[ch]}
                onInput={e => setVolume(ch, +e.currentTarget.value)}
                onChange={e => release(ch, +e.currentTarget.value)}
              />
              <output>{percent(volume(ch))}</output>
            </label>
          ))}
        </section>
        {voice && <Voices key="voices" v={voice} s={session} />}
        {own && mine.length > 0 && (
          <section key={`game:${own.name}`} id="gameoptions" aria-labelledby="gameoptionshead">
            <h3 id="gameoptionshead">{own.name}</h3>
            {mine.map(o => (
              <Row key={o.label} o={o} />
            ))}
          </section>
        )}
        {live && Object.keys(liveSettings(live)).length > 0 && (
          <section key="live" id="live" aria-labelledby="livehead">
            <h3 id="livehead">Match</h3>
            <p>Changes take effect right away, for everyone.</p>
            <LiveFields s={s!} room={room!} g={live} />
          </section>
        )}
        {runner && (
          <section key="room" id="roomoptions" aria-labelledby="roomhead">
            <h3 id="roomhead">Room</h3>
            <p>Changes take effect right away, for everyone.</p>
            <RoomFields s={s!} room={room!} />
          </section>
        )}
        {s?.quick && room && <ReportPlayer key={room.matches} s={s} />}
        <section key="device" id="deviceoptions" aria-labelledby="devicehead">
          <h3 id="devicehead">This device</h3>
          {DEVICE.map(o => (
            <Row key={o.label} o={o} />
          ))}
        </section>
      </div>
      <button id="closeoptions" key="close" onClick={closeOptions}>
        Done
      </button>
    </>,
    dialog,
  );
}
onVolume(() => {
  if (dialog.open) draw();
});
onFps(() => {
  if (dialog.open) draw();
});
dialog.addEventListener('pointerdown', outside);
// Keys are the dialog's while it is up, so these two are done here.
dialog.addEventListener('keydown', e => {
  const ch = MUTES[e.code];
  if (ch && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target as Element).closest('select')) {
    e.preventDefault();
    toggleMute(ch);
  }
});
// The browser gives focus back to the button, where Space would press it again instead of going to the game.
dialog.addEventListener('close', () => {
  if (document.body.dataset.screen === 'game') (document.activeElement as HTMLElement | null)?.blur();
});
$('joinoptions').onclick = openOptions;
