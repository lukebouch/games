// What the host sets: for the room itself, which holds whatever it plays, and for the game it has chosen. Everyone can
// look, and
// only the host or an admin can change them. What a player sets for themselves is in options.tsx.
import { render, type RefObject } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { same } from '../../kit/ui/dom.ts';
import { ROOM_SETTINGS, applies, type RoomView, type Setting, type Settings } from '../protocol.ts';
import { headcount, hostName, inGame, runs } from './facts.ts';
import type { Manifest } from './game.ts';
import { picks, roomPicks } from './memory.ts';
import { $ } from './page.ts';
import type { Session } from './session.ts';

/** What the lobby draws from. Its parts are only drawn once there is a room. */
export type In = { s: Session; room: RoomView };
const mayChange = ({ s, room }: In) => runs({ room, id: s.id, admin: s.admin });
/** A click on the dim around a dialog closes it. */
export const outside = (e: PointerEvent) => {
  const d = e.currentTarget as HTMLDialogElement;
  const r = d.getBoundingClientRect();
  if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom))
    d.close();
};

/** Whether a choice is too small for this many. */
const tooFew = (o: Setting['options'][number], n: number) => o[2] !== undefined && n > o[2];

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
  return (
    <>
      {Object.entries(all)
        .filter(([k]) => !skip.includes(k) && applies(all, now, k))
        .map(([k, { label, options }]) => (
          <label key={k}>
            {label}
            <select value={String(now[k])} disabled={!host} onChange={e => set(k, Number(e.currentTarget.value))}>
              {options.map(o => {
                // Too small for everyone here. Still shown if chosen, so the host can see why they can't start.
                const small = tooFew(o, n);
                return (
                  <option key={o[0]} value={String(o[0])} disabled={small}>
                    {small ? `${o[1]} (fits ${o[2]})` : o[1]}
                  </option>
                );
              })}
            </select>
          </label>
        ))}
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
        hear each other from any distance.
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
/** The host changes a setting, and it is remembered for next time. */
const choose = (s: Session, info: Manifest['info'], k: string, value: number) => {
  picks(info).set({ ...picks(info).get(), [k]: value });
  s.send({ t: 'set', key: k, value });
};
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
      {info.settings[k].options.map(o => {
        const on = room.settings[k] === o[0];
        const small = tooFew(o, n);
        return (
          <button
            key={o[0]}
            type="button"
            aria-pressed={on ? 'true' : 'false'}
            autofocus={on}
            disabled={!host || (small && !on)}
            onClick={() => choose(s, info, k, o[0])}
          >
            <b>{o[1]}</b>
            <span>{small ? `Fits ${o[2]} players` : about[o[0]]}</span>
          </button>
        );
      })}
    </div>
  );
}
const STEP = { prev: 'm12.5 4-6 6 6 6', next: 'm7.5 4 6 6-6 6' };
/**
 * The game's showcase: one setting in pictures, its choice large with its name over it. The host steps through the
 * choices with the arrows,
 * the arrow keys, or a swipe, past any too small for everyone here. Pictures are only fetched while the settings are
 * open.
 */
function Showcase({
  s,
  room,
  g: { info, showcase },
  open,
  flush,
}: In & { g: Manifest; open: boolean; flush: { current: () => void } }) {
  const { setting: k, choices } = showcase!;
  const { label, options } = info.settings[k];
  const host = mayChange({ s, room });
  const n = headcount(room);
  const fits = (o: (typeof options)[number]) => o[2] === undefined || n <= o[2];
  // Shown at once, and kept until the room agrees, so that quick steps don't flicker back as each arrives.
  const [want, setWant] = useState<number | null>(null);
  const now = room.settings[k];
  useEffect(() => {
    if (want === null) return;
    if (now === want) {
      setWant(null);
      return;
    }
    const t = setTimeout(() => setWant(null), 3000);
    return () => clearTimeout(t);
  }, [now, want]);
  const here = want ?? now;
  const i = Math.max(
    0,
    options.findIndex(o => o[0] === here),
  );
  const o = options[i];
  const c = choices[o[0]];
  const pictures = options.map(o => choices[o[0]]?.picture).filter((p): p is string => !!p);
  /** The next choice that fits, that way round. */
  const after = (by: number) => {
    for (let j = 1; j < options.length; j++) {
      const q = options[(i + by * j + options.length * j) % options.length];
      if (fits(q)) return q;
    }
  };
  // Sent once the host stops a moment, so that stepping past a choice doesn't fetch what it would need (Paintball's
  // levels).
  const sending = useRef<{ value: number; t: ReturnType<typeof setTimeout> } | null>(null);
  const send = () => {
    const p = sending.current;
    sending.current = null;
    if (p) {
      clearTimeout(p.t);
      choose(s, info, k, p.value);
    }
  };
  const step = (by: number) => {
    const q = after(by);
    if (!host || !q) return;
    setWant(q[0]);
    if (sending.current) clearTimeout(sending.current.t);
    sending.current = { value: q[0], t: setTimeout(send, 500) };
  };
  flush.current = send;
  useEffect(() => send, []);
  // The neighbours, so that a step shows at once.
  useEffect(() => {
    if (open) {
      for (const by of [-1, 1]) {
        const p = choices[after(by)?.[0] ?? NaN]?.picture;
        if (p) new Image().src = p;
      }
    }
  }, [open, here]);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const picture = !open ? null : c?.picture ? (
    <img key={c.picture} src={c.picture} alt="" draggable={false} />
  ) : (
    <div class="mosaic">
      {[0, 1, 2, 3]
        .map(j => pictures[Math.floor((j * pictures.length) / 4)])
        .filter(Boolean)
        .map(p => (
          <img key={p} src={p} alt="" draggable={false} />
        ))}
    </div>
  );
  const note = !fits(o) ? `Fits ${o[2]}` : c?.picture ? `Up to ${o[2] ?? info.players[1]}` : '';
  return (
    <section
      id="showcase"
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      onKeyDown={e => {
        const by = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
        if (by && host) {
          e.preventDefault();
          step(by);
        }
      }}
      onPointerDown={e => {
        if (host && !(e.target as Element).closest('button')) swipe.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={e => {
        const f = swipe.current;
        const dx = f ? e.clientX - f.x : 0;
        swipe.current = null;
        if (f && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - f.y)) step(dx < 0 ? 1 : -1);
      }}
      onPointerCancel={() => {
        swipe.current = null;
      }}
    >
      {picture}
      {note && <span class={fits(o) ? 'note' : 'note small'}>{note}</span>}
      <div class="words" aria-live="polite">
        <h3>{o[1]}</h3>
        {c && <p>{c.about}</p>}
      </div>
      {host && (
        <>
          {(['prev', 'next'] as const).map(w => (
            <button
              key={w}
              class={`step ${w}`}
              aria-label={`${w === 'prev' ? 'Previous' : 'Next'} ${label.toLowerCase()}`}
              onClick={() => step(w === 'prev' ? -1 : 1)}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path
                  d={STEP[w]}
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </button>
          ))}
        </>
      )}
      <ol aria-hidden="true">
        {options.map((q, j) => (
          <li key={q[0]} class={j === i ? 'on' : fits(q) ? '' : 'small'} />
        ))}
      </ol>
    </section>
  );
}
/** Which choices seat fewer than this many, as one string, so the settings are redrawn only when that changes. */
const tooSmall = (info: Manifest['info'], n: number) =>
  Object.entries(info.settings)
    .flatMap(([k, v]) => v.options.filter(o => o[2] !== undefined && n > o[2]).map(o => `${k}=${o[0]}`))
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
