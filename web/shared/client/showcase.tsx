// A game's showcase: one of its settings in pictures.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { optionsFor } from '../protocol.ts';
import { choose, mayChange, tooFew, type Choice, type In } from './choices.ts';
import { headcount } from './facts.ts';
import type { Manifest } from './game.ts';
import { MapPicker, seatsOn } from './mapPicker.tsx';

const STEP = { prev: 'm12.5 4-6 6 6 6', next: 'm7.5 4 6 6-6 6' };
/** How long the host stops at a choice before it is sent, and how long it is shown without the room agreeing. */
const SETTLE_MS = 500;
const AGREE_MS = 3000;
/** How far a finger moves before it is a swipe, in pixels. */
const SWIPE = 40;

type Pictures = NonNullable<Manifest['showcase']>['choices'];

/**
 * Show steps immediately but send only the last one, so passing over a map doesn't fetch its level. Done and Start
 * commit the preview at once. Reset, losing control, or leaving setup must discard it without saving it for next time.
 */
export function usePreview({ s, room }: In, { info, showcase }: Manifest, flush: { current: () => void }) {
  const k = showcase?.setting;
  const [want, setWant] = useState<number | null>(null);
  const waiting = useRef<{ value: number; t: ReturnType<typeof setTimeout> } | null>(null);
  const stop = () => {
    const p = waiting.current;
    waiting.current = null;
    if (p) clearTimeout(p.t);
    return p?.value;
  };
  const discard = () => {
    stop();
    setWant(null);
  };
  const host = room.phase === 'setup' && mayChange({ s, room });
  const send = () => {
    const value = stop();
    if (host && k && value !== undefined) choose(s, info, k, value);
  };
  flush.current = send;
  const select = (value: number) => {
    stop();
    setWant(value);
    waiting.current = { value, t: setTimeout(send, SETTLE_MS) };
  };
  const now = k ? room.settings[k] : undefined;
  const valid = host && k && (want === null || optionsFor(info.settings[k], room.settings).some(o => o[0] === want));
  useLayoutEffect(() => {
    if (!valid) discard();
  }, [valid]);
  useLayoutEffect(
    () => () => {
      stop();
    },
    [],
  );
  // Keep the preview while the room catches up, including across unrelated updates.
  useEffect(() => {
    if (want === null) return;
    if (now === want) {
      setWant(null);
      return;
    }
    const t = setTimeout(() => setWant(null), AGREE_MS);
    return () => clearTimeout(t);
  }, [now, want]);
  return { want, select, discard };
}

/** The next choice that fits, going round one way or the other. */
function after(options: readonly Choice[], from: number, by: number, n: number) {
  for (let j = 1; j < options.length; j++) {
    const o = options[(from + by * j + options.length * j) % options.length];
    if (!tooFew(o, n)) return o;
  }
}

/** The choice's own picture, or up to four others for a random draw. */
function Picture({ of, options, choices }: { of?: string; options: readonly Choice[]; choices: Pictures }) {
  if (of) return <img key={of} src={of} alt="" draggable={false} />;
  const all = options.map(o => choices[o[0]]?.picture).filter((p): p is string => !!p);
  if (all.length === 1) return <img key={all[0]} src={all[0]} alt="" draggable={false} />;
  const pictures = all.length <= 4 ? all : [0, 1, 2, 3].map(j => all[Math.floor((j * all.length) / 4)]);
  return (
    <div class="mosaic">
      {pictures.map(p => (
        <img key={p} src={p} alt="" draggable={false} />
      ))}
    </div>
  );
}

const Arrow = ({ way, label, step }: { way: keyof typeof STEP; label: string; step: () => void }) => (
  <button
    class={`step ${way}`}
    aria-label={`${way === 'prev' ? 'Previous' : 'Next'} ${label.toLowerCase()}`}
    onClick={step}
  >
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path
        d={STEP[way]}
        fill="none"
        stroke="currentColor"
        stroke-width="2.6"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  </button>
);

function Dots({ options, at, n }: { options: readonly Choice[]; at: number; n: number }) {
  const kind = (o: Choice, i: number) => {
    if (i === at) return 'on';
    return tooFew(o, n) ? 'small' : '';
  };
  return (
    <ol aria-hidden="true">
      {options.map((o, i) => (
        <li key={o[0]} class={kind(o, i)} />
      ))}
    </ol>
  );
}

const arrowKey = (key: string) => {
  if (key === 'ArrowLeft') return -1;
  return key === 'ArrowRight' ? 1 : 0;
};
/** Calls `step` for a swipe to either side, past the arrows' own buttons. */
function useSwipe(on: boolean, step: (by: number) => void) {
  const from = useRef<{ x: number; y: number } | null>(null);
  return {
    onPointerDown: (e: PointerEvent) => {
      if (on && !(e.target as Element).closest('button')) from.current = { x: e.clientX, y: e.clientY };
    },
    onPointerUp: (e: PointerEvent) => {
      const f = from.current;
      from.current = null;
      if (!f) return;
      const dx = e.clientX - f.x;
      if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(e.clientY - f.y)) step(dx < 0 ? 1 : -1);
    },
    onPointerCancel: () => {
      from.current = null;
    },
  };
}

/**
 * The choice’s picture and caption. The host steps through the choices with the arrows, the arrow keys, or a
 * swipe, past any too small for everyone here. Pictures are only fetched while the settings are open.
 */
export function Showcase({
  s,
  room,
  g: { info, showcase },
  open,
  preview,
}: In & { g: Manifest; open: boolean; preview: ReturnType<typeof usePreview> }) {
  const { setting: k, choices } = showcase!;
  const { label } = info.settings[k];
  const options = optionsFor(info.settings[k], room.settings);
  const host = mayChange({ s, room });
  const n = headcount(room);
  const here = preview.want ?? room.settings[k];
  const at = Math.max(
    0,
    options.findIndex(o => o[0] === here),
  );
  const o = options[at];
  const c = choices[o[0]];
  const step = (by: number) => {
    const next = after(options, at, by, n);
    if (!host || !next) return;
    preview.select(next[0]);
  };
  // The neighbours, so that a step shows at once.
  useEffect(() => {
    if (!open) return;
    for (const by of [-1, 1]) {
      const p = choices[after(options, at, by, n)?.[0] ?? NaN]?.picture;
      if (p) new Image().src = p;
    }
  }, [open, here, options.length]);
  const seats = k === 'map' ? seatsOn(info, room.settings, o[0]) : (o[2] ?? info.players[1]);
  const small = seats < n;
  const note = small ? `Fits ${seats}` : c?.picture ? `Up to ${seats}` : '';
  const carousel = (
    <section
      id="showcase"
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      onKeyDown={e => {
        const by = arrowKey(e.key);
        if (by && host) {
          e.preventDefault();
          step(by);
        }
      }}
      {...useSwipe(host, step)}
    >
      {open && <Picture of={c?.picture} options={options} choices={choices} />}
      {note && <span class={small ? 'note small' : 'note'}>{note}</span>}
      <div class="words" aria-live="polite">
        <h3>{o[1]}</h3>
        {c && <p>{c.about}</p>}
      </div>
      {host && (
        <>
          <Arrow key="prev" way="prev" label={label} step={() => step(-1)} />
          <Arrow key="next" way="next" label={label} step={() => step(1)} />
        </>
      )}
      <Dots options={options} at={at} n={n} />
    </section>
  );
  if (!open || k !== 'map' || options.length < 2) return carousel;
  return (
    <MapPicker
      info={info}
      settings={room.settings}
      pictures={choices}
      options={options}
      host={host}
      n={n}
      at={at}
      select={i => step(i - at)}
    >
      {carousel}
    </MapPicker>
  );
}
