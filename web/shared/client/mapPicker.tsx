// All maps for the current mode, on request. Only pictures live here, never the levels.
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { nextSpot, reachable } from '../../kit/input/focus.ts';
import { seatsFor, type GameInfo, type Settings } from '../protocol.ts';
import { tooFew, type Choice } from './choices.ts';
import type { Manifest } from './game.ts';
import { Icon } from './icon.tsx';
import './mapPicker.css';

const GRID = 'M2 2h6v6H2zM12 2h6v6h-6zM2 12h6v6H2zM12 12h6v6h-6z';
const BACK = 'M17 10H3m6-6-6 6 6 6';
const ARROWS: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

export const seatsOn = (info: GameInfo, settings: Settings, map: number) => seatsFor(info, { ...settings, map });

type Props = {
  info: GameInfo;
  settings: Settings;
  pictures: NonNullable<Manifest['showcase']>['choices'];
  options: readonly Choice[];
  at: number;
  n: number;
  host: boolean;
  select: (at: number) => void;
  children: ComponentChildren;
};

export function MapPicker({ info, settings, pictures, options, at, n, host, select, children }: Props) {
  const [open, set] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);
  useLayoutEffect(() => {
    const button = toggle.current!;
    if (!open) {
      if (wasOpen.current) {
        button.focus({ preventScroll: true });
        panel.current!.scrollIntoView({ block: 'nearest' });
      }
      return;
    }
    wasOpen.current = true;
    panel.current!.scrollIntoView({ block: 'start' });
    const dialog = button.closest('dialog')!;
    const back = (e: Event) => {
      e.preventDefault();
      set(false);
    };
    dialog.addEventListener('cancel', back);
    return () => dialog.removeEventListener('cancel', back);
  }, [open]);

  return (
    <div id="map-picker" ref={panel}>
      {!open && children}
      <button id="allmaps" ref={toggle} aria-expanded={open} onClick={() => set(!open)}>
        <Icon d={open ? BACK : GRID} />
        {open ? 'Back to preview' : 'All maps'}
      </button>
      {open && (
        <div
          id="map-grid"
          role="group"
          aria-label="Maps"
          onKeyDown={e => {
            const step = ARROWS[e.key];
            if (!step) return;
            e.preventDefault();
            const buttons = reachable(e.currentTarget.querySelectorAll('button'));
            nextSpot(buttons, e.target as HTMLButtonElement, ...step)?.focus();
          }}
        >
          {options.map((o, i) => {
            const [value, name] = o;
            const picture = pictures[value]?.picture;
            const seats = seatsOn(info, settings, value);
            const small = tooFew(o, n);
            return (
              <button
                key={value}
                disabled={!host || small}
                aria-pressed={i === at}
                onClick={() => {
                  if (i !== at) select(i);
                  set(false);
                }}
              >
                {picture ? (
                  <img src={picture} loading="lazy" alt="" />
                ) : (
                  <span class="random" aria-hidden="true">
                    ?
                  </span>
                )}
                <b>{name}</b>
                <small class={seats < n ? 'short' : ''}>
                  {seats < n ? `Seats ${seats} of ${n}` : `Up to ${seats}`}
                </small>
                {i === at && <Icon d="m4 10 4 4 8-9" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
