// What an admin may do to the players of a match from the menu: set their ranks, and turn off parts of the drawing on
// their screens.
import { h } from '../../kit/ui/parts.ts';
import type { Tune } from '../../shared/protocol.ts';
import { SET_RANKS } from './rules.ts';

type Named = { id: number; name: string; c: string };
export type Ranked = Named & { n: number };
/** `o` is what an admin turned off for them. */
export type Tuned = Named & { o: Tune };
type SetRank = (id: number, n: number) => void;
type SetTune = (id: number, o: Tune) => void;

export const Ranks = ({ ranks, rank }: { ranks: readonly Ranked[]; rank: SetRank }) =>
  h(
    'section',
    { class: 'pb-admin' },
    ranks.map(r =>
      h(
        'div',
        { key: r.id, class: 'pb-rank' },
        h('span', { style: { '--c': r.c } }, r.name),
        ranksFor(r).map(n =>
          h(
            'button',
            {
              key: n,
              class: n === r.n ? 'on' : '',
              'aria-pressed': n === r.n,
              disabled: n > SET_RANKS,
              title: `Rank ${n}`,
              onClick: () => rank(r.id, n),
            },
            String(n),
          ),
        ),
      ),
    ),
  );
/** Those that can be set, and past the last of those, theirs. */
const ranksFor = ({ n }: Ranked) => {
  const all = Array.from({ length: SET_RANKS }, (_, i) => i + 1);
  return n > SET_RANKS ? [...all, n] : all;
};

/** What is turned off. */
const SWITCHES = [
  ['noShadows', 'Shadows', 'Ultra keeps its own shadows'],
  ['noWater', 'Water', ''],
  ['noRobots', 'Robots', 'Hidden, but still playing'],
] as const;
/** What is capped, and to how much. */
const CAPS = [
  ['ratio', 'Sharpness', [1.5, 1, 0.75, 0.5], '×', 'The most pixels drawn for each point of the screen'],
  ['far', 'View distance', [400, 200, 100], ' m', 'How far the camera sees'],
] as const;

/**
 * Each player a row, and each switch a column. Where there isn't the width for that, each player is a block and every
 * switch says its name.
 */
export const Performance = ({ tunes, tune }: { tunes: readonly Tuned[]; tune: SetTune }) =>
  h(
    'section',
    { class: 'pb-tunes' },
    h(
      'p',
      null,
      'Turn things off on one player’s screen to find out what slows their game down. It lasts until the match ends.',
    ),
    h(
      'table',
      null,
      h(
        'thead',
        null,
        h(
          'tr',
          null,
          h('th', { scope: 'col' }, 'Player'),
          [...SWITCHES, ...CAPS].map(([k, name]) => h('th', { key: k, scope: 'col' }, name)),
          h('td', null),
        ),
      ),
      h(
        'tbody',
        null,
        tunes.map(t => h(PlayerRow, { key: t.id, t, tune })),
      ),
    ),
  );
function PlayerRow({ t, tune }: { t: Tuned; tune: SetTune }) {
  const set = (k: keyof Tune, value: true | number | undefined) => {
    const kept = Object.entries({ ...t.o, [k]: value }).filter(([, v]) => v !== undefined);
    tune(t.id, Object.fromEntries(kept) as Tune);
  };
  return h(
    'tr',
    null,
    h('th', { scope: 'row', style: { '--c': t.c } }, h('span', null, t.name)),
    SWITCHES.map(([k, name, title]) =>
      h(
        'td',
        { key: k, 'data-of': name },
        h(
          'button',
          {
            type: 'button',
            role: 'switch',
            class: t.o[k] ? 'set' : '',
            'aria-checked': !t.o[k],
            'aria-label': `${name} for ${t.name}`,
            title: title || undefined,
            onClick: () => set(k, t.o[k] ? undefined : true),
          },
          t.o[k] ? 'Off' : 'On',
        ),
      ),
    ),
    CAPS.map(([k, name, steps, unit, title]) =>
      h(
        'td',
        { key: k, 'data-of': name },
        h(
          'select',
          {
            class: t.o[k] ? 'set' : '',
            value: String(t.o[k] ?? ''),
            'aria-label': `${name} for ${t.name}`,
            title,
            onChange: (e: Event) => set(k, +(e.currentTarget as HTMLSelectElement).value || undefined),
          },
          h('option', { value: '' }, 'Full'),
          steps.map(n => h('option', { key: n, value: String(n) }, n + unit)),
        ),
      ),
    ),
    h(
      'td',
      { class: 'pb-reset' },
      h(
        'button',
        {
          type: 'button',
          disabled: !Object.keys(t.o).length,
          'aria-label': `Reset ${t.name}`,
          onClick: () => tune(t.id, {}),
        },
        'Reset',
      ),
    ),
  );
}
