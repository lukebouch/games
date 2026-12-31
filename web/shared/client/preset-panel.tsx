import { useRef, useState } from 'preact/hooks';
import { cleanSettings, defaultsOf, seatsFor, type Settings } from '../protocol.ts';
import type { In } from './choices.ts';
import { headcount } from './facts.ts';
import type { Manifest } from './game.ts';
import { picks } from './memory.ts';
import { presets, proposedName, steps, summarize, tidy, type Preset } from './presets.ts';
import './presets.css';

/** Opening the list leaves the other controls in place, so the host can still adjust the setup before saving it. */
export function PresetPanel({
  s,
  room,
  g,
  preview,
}: In & {
  g: Manifest;
  preview: { want: number | null; discard(): void };
}) {
  const { info, showcase } = g;
  const [list, setList] = useState<Preset[] | null>(null);
  const [entry, setEntry] = useState('');
  const [removed, setRemoved] = useState<Preset | null>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const memory = presets(info);
  function write(next: Preset[]) {
    memory.set(next);
    setList(next);
    setRemoved(null);
  }
  function apply(now: Settings) {
    preview.discard();
    picks(info).set(now);
    // Write all the choices. An earlier change might still be on its way back from the room.
    for (const [key, value] of steps(info.settings, now)) s.send({ t: 'set', key, value });
    setList(null);
    toggle.current?.focus({ preventScroll: true });
  }
  const button = (
    <button
      type="button"
      ref={toggle}
      id="presets"
      aria-expanded={!!list}
      onClick={() => {
        setList(list ? null : memory.get());
        setEntry('');
        setRemoved(null);
      }}
    >
      Presets
    </button>
  );
  const title = (
    <div class="preset-head">
      <h2 id="ruleshead">{g.first?.ask ?? 'Settings'}</h2>
      {button}
    </div>
  );
  if (!list) return title;
  const all = info.settings;
  const summary = (values: Settings) => summarize(all, values, [g.first?.setting, showcase?.setting]);
  const selected = { ...room.settings };
  if (showcase && preview.want !== null) selected[showcase.setting] = preview.want;
  const now = { ...defaultsOf(all), ...cleanSettings(all, selected) };
  const automatic = proposedName(info.name, list);
  const name = tidy(entry) || automatic;
  const duplicate = list.some(p => p.name === name);
  const here = (p: Preset) => Object.keys(all).every(k => p.settings[k] === now[k]);
  const saved = list.some(here);
  return (
    <>
      {title}
      <section id="preset-panel" aria-label="Saved presets">
        <b>{memory.temporary ? 'Presets last until you reload this page.' : 'Save settings on this device'}</b>
        <form
          onSubmit={e => {
            e.preventDefault();
            if (duplicate || saved) return;
            write([{ name, settings: now }, ...list]);
            setEntry('');
          }}
        >
          <input
            type="text"
            aria-label="Preset name"
            value={entry}
            placeholder={automatic}
            maxLength={32}
            onInput={e => setEntry(e.currentTarget.value)}
            autoComplete="off"
          />
          <button type="submit" class="go" disabled={duplicate || saved}>
            Save
          </button>
        </form>
        <div role="status">
          {removed ? (
            <>
              {removed.name} removed.{' '}
              <button type="button" onClick={() => write([removed, ...list])}>
                Undo
              </button>
            </>
          ) : duplicate ? (
            'That name is in use. Try another.'
          ) : saved ? (
            'These settings are saved.'
          ) : (
            summary(now)
          )}
        </div>
        {list.map(p => {
          const seats = seatsFor(info, p.settings);
          const on = here(p);
          return (
            <div class="preset" key={p.name} role="group" aria-label={p.name}>
              <div>
                <b>{p.name}</b>
                <small>{summary(p.settings)}</small>
                {seats < headcount(room) && <strong>Seats {seats}, the rest watch</strong>}
              </div>
              <button class="use" type="button" disabled={on} onClick={() => apply(p.settings)}>
                {on ? 'In use' : 'Use'}
              </button>
              <button
                type="button"
                onClick={() => {
                  write(list.filter(v => v !== p));
                  setRemoved(p);
                }}
              >
                Remove
              </button>
            </div>
          );
        })}
      </section>
    </>
  );
}
