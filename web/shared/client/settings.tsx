// What the host sets: for the room itself, which holds whatever it plays, and for the game it has chosen. Everyone can
// look, and only the host or an admin can change them. What a player sets for themselves is in options.tsx.
import { render, type RefObject } from 'preact';
import { useId, useMemo } from 'preact/hooks';
import { same } from '../../kit/ui/dom.ts';
import { ROOM_SETTINGS, applies, optionsFor, type Setting, type Settings } from '../protocol.ts';
import { choose, mayChange, tooFew, type In } from './choices.ts';
import { headcount, hostName, inGame } from './facts.ts';
import type { Manifest } from './game.ts';
import { picks, roomPicks } from './memory.ts';
import { $ } from './page.ts';
import type { Session } from './session.ts';
import { Showcase } from './showcase.tsx';

/** A click on the dim around a dialog closes it. */
export const outside = (e: PointerEvent) => {
  const d = e.currentTarget as HTMLDialogElement;
  const r = d.getBoundingClientRect();
  if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom))
    d.close();
};

/** A list for each setting that applies, but for those in `skip`. */
function Fields({
  all,
  now,
  n,
  host,
  set,
  skip = [],
}: {
  all: Record<string, Setting>;
  now: Settings;
  n: number;
  host: boolean;
  set: (k: string, value: number) => void;
  skip?: (string | undefined)[];
}) {
  const id = useId();
  return (
    <>
      {Object.entries(all)
        .filter(([k]) => !skip.includes(k) && applies(all, now, k))
        .map(([k, { label, explain }]) => {
          const help = explain?.[now[k]];
          const note = id + '-' + k;
          const field = (
            <label key={k}>
              {label}
              <select
                aria-describedby={help ? note : undefined}
                value={String(now[k])}
                disabled={!host}
                onChange={e => set(k, Number(e.currentTarget.value))}
              >
                {optionsFor(all[k], now).map(o => {
                  // Too small for everyone here, so some of them would watch.
                  const small = tooFew(o, n);
                  return (
                    <option key={o[0]} value={String(o[0])}>
                      {small ? `${o[1]} (seats ${o[2]})` : o[1]}
                    </option>
                  );
                })}
              </select>
            </label>
          );
          if (!explain) return field;
          return (
            <div key={k} class="explained">
              {field}
              <small id={note} role="status">
                {help}
              </small>
            </div>
          );
        })}
    </>
  );
}

// ---- the room's ----
export function RoomFields({ s, room }: In) {
  const set = (key: string, value: number) => {
    roomPicks.set({ ...roomPicks.get(), [key]: value });
    s.send({ t: 'setroom', key, value });
  };
  return <Fields all={ROOM_SETTINGS} now={room.roomSettings} n={0} host={mayChange({ s, room })} set={set} />;
}
const dialog = $<HTMLDialogElement>('roomsettings');
let session: Session | null = null;
let drawn = '';
export function openRoomSettings() {
  drawn = '';
  if (session) drawRoomSettings(session);
  dialog.showModal();
}
/** Up to date with the room, and gone once a match is on: they are in the settings dialog then (options.tsx). */
export function drawRoomSettings(s: Session) {
  session = s;
  const { room } = s;
  if (!room || inGame(room)) return dialog.close();
  // Drawn only on a real change, so a choice doesn't flicker back while it is on its way to the server.
  const host = mayChange({ s, room });
  const key = same([room.roomSettings, host, hostName(room)]);
  if (key === drawn) return;
  drawn = key;
  render(
    <>
      <h2 id="roomsettingshead">Room settings</h2>
      <p>These stay the same whichever game you play.{!host && ` Only ${hostName(room)} can change them.`}</p>
      <h3>Voice call</h3>
      <div class="fields" role="group" aria-label="Voice call">
        <RoomFields s={s} room={room} />
      </div>
      <p>
        With proximity chat on, voices in first-person games come from where people stand. Team radio lets teammates
        hear each other normally from any distance. Even out voices brings loud and quiet talkers closer together.
      </p>
      <div class="btns">
        <button class="go" onClick={() => dialog.close()}>
          Done
        </button>
      </div>
    </>,
    dialog,
  );
}
dialog.addEventListener('pointerdown', outside);

// ---- the game's ----
/** Those of the game's settings the host can change partway through a match. */
export const liveSettings = ({ info }: Manifest) =>
  Object.fromEntries(Object.entries(info.settings).filter(([, v]) => v.live));
export const LiveFields = ({ s, room, g }: In & { g: Manifest }) => (
  <Fields
    all={liveSettings(g)}
    now={room.settings}
    n={headcount(room)}
    host={mayChange({ s, room })}
    set={(k, v) => choose(s, g.info, k, v)}
  />
);

/** The setting asked before the others, such as the mode: a button for each choice. */
function First({ s, room, g: { info, first } }: In & { g: Manifest }) {
  const { setting: k, about } = first!;
  const host = mayChange({ s, room });
  const n = headcount(room);
  return (
    <div id="first" role="group" aria-labelledby="ruleshead">
      {optionsFor(info.settings[k], room.settings).map(o => {
        const on = room.settings[k] === o[0];
        const small = tooFew(o, n);
        return (
          <button
            key={o[0]}
            type="button"
            aria-pressed={on ? 'true' : 'false'}
            autofocus={on}
            disabled={!host}
            onClick={() => choose(s, info, k, o[0])}
          >
            <b>{o[1]}</b>
            <span>{small ? `Seats ${o[2]}, the rest watch` : about[o[0]]}</span>
          </button>
        );
      })}
    </div>
  );
}
/** Which choices seat fewer than this many, as one string, so the settings are redrawn only when that changes. */
const tooSmall = (info: Manifest['info'], n: number) =>
  Object.entries(info.settings)
    .flatMap(([k, v]) => v.options.filter(o => tooFew(o, n)).map(o => `${k}=${o[0]}`))
    .join();
/**
 * The game's settings, in a dialog that the gear opens: first what decides the rest, then its showcase, then the others
 * that apply.
 */
export function GameSettings({
  s,
  room,
  g,
  box,
  open,
  flush,
  closed,
}: In & {
  g: Manifest;
  box: RefObject<HTMLDialogElement | null>;
  open: boolean;
  flush: { current: () => void };
  closed: () => void;
}) {
  const { info, first, showcase } = g;
  const host = mayChange({ s, room });
  const n = headcount(room);
  // Redrawn only on a real change, so a choice doesn't flicker back while it is on its way to the server. Preact skips
  // a component that is the very same one as before, but not plain elements.
  const fields = useMemo(
    () => (
      <Fields
        all={info.settings}
        now={room.settings}
        n={n}
        host={host}
        set={(k, v) => choose(s, info, k, v)}
        skip={[first?.setting, showcase?.setting]}
      />
    ),
    [same([room.settings, host]), tooSmall(info, n)],
  );
  const chosen = first && info.settings[first.setting].options.find(o => o[0] === room.settings[first.setting])?.[1];
  return (
    <dialog
      id="rules"
      ref={box}
      aria-labelledby="ruleshead"
      onPointerDown={outside}
      onClose={() => {
        flush.current();
        closed();
      }}
    >
      <div id="rulesbody">
        <h2 id="ruleshead">{first?.ask ?? 'Settings'}</h2>
        {!host && <p>Only {hostName(room)} can change these.</p>}
        {first && <First s={s} room={room} g={g} />}
        {showcase && <Showcase s={s} room={room} g={g} open={open} flush={flush} />}
        {chosen && <h3>{chosen} settings</h3>}
        <div id="settings" class="fields" role="group" aria-label="Game settings">
          {fields}
        </div>
      </div>
      <div class="btns">
        {host && (
          <button
            id="reset"
            disabled={Object.entries(info.settings).every(([k, v]) => room.settings[k] === v.value)}
            onClick={() => {
              picks(info).set({});
              s.send({ t: 'reset' });
            }}
          >
            Reset
          </button>
        )}
        <button id="closerules" class="go" onClick={() => box.current!.close()}>
          Done
        </button>
      </div>
    </dialog>
  );
}
