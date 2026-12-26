// The menu over the game: the gun, settings, and the controls.
import * as G from './rules.ts';
import type { Own, View } from './protocol.ts';
import type { Lighting } from '../../engine/lighting.ts';
import { mmss } from '../../kit/format.ts';
import { TICK, type Tune } from '../../shared/protocol.ts';
import { Guns } from './hud.ts';
import { useState } from 'preact/hooks';
import { Button, Fragment, h, type ComponentChild } from '../../kit/ui/parts.ts';
import { forDevice, type Device } from '../../kit/input/device.ts';

/** What does what, on each device. */
const CONTROLS = {
  keys: [
    ['Move', 'W A S D'],
    ['Fire', 'Click'],
    ['Jump', 'Space'],
    ['Crouch', 'C or Shift'],
    ['Reload', 'R'],
    ['Zoom, throw, place', 'Right click or F'],
    ['Hotbar', '1 to 4, or Q'],
    ['Change gun', 'E in your base'],
    ['See yourself', 'V'],
    ['Map', 'Y'],
    ['Team orders', 'Hold B + mouse or 1–5'],
    ['Scores', 'Tab'],
    ['Menu', 'Esc'],
  ],
  pad: [
    ['Fire', 'RT'],
    ['Jump', 'A'],
    ['Crouch', 'B'],
    ['Reload', 'X'],
    ['Zoom, throw, place', 'LT'],
    ['Next item', 'LB'],
    ['See yourself', 'Down'],
    ['Map', 'View button'],
    ['Team orders', 'Hold D-pad right + right stick'],
    ['Scores', 'Y'],
    ['Menu', 'Menu button'],
  ],
  touch: [
    ['Move', 'Drag on the left'],
    ['Look', 'Drag on the right, or Fire on the right'],
    ['Fire, zoom', 'Either side'],
    ['Change item', 'Tap it at the bottom'],
    ['See yourself', 'View'],
    ['Map', 'Map'],
    ['Team orders', 'Drag from Team'],
  ],
};

/** Explore keeps no scores. */
const EXPLORE_CONTROLS = Object.fromEntries(
  Object.entries(CONTROLS).map(([d, rows]) => [d, rows.filter(([a]) => a !== 'Scores' && a !== 'Team orders')]),
) as typeof CONTROLS;

/** What the night adds to them. */
const AFTER_DARK = {
  keys: [
    ['Flashlight', 'T'],
    ['Thermal', '4, then zoom'],
  ],
  pad: [
    ['Flashlight', 'Up'],
    ['Thermal', 'LB, then LT'],
  ],
  touch: [
    ['Flashlight', 'Tap Light at the bottom'],
    ['Thermal', 'Tap Thermal, then Zoom'],
  ],
};

/** What Capture the Flag adds to them. */
const FLAG_CONTROLS = {
  keys: [['Drop or pick up gun', 'G']],
  pad: [['Drop or pick up gun', 'Left']],
  touch: [['Drop or pick up gun', 'Drop']],
};

/** The server keeps playing behind both the first menu and a pause. */
export function matchStatus(view: View | null, own: Own) {
  if (!view || view.mode === G.EXPLORE || view.phase === 'over') return '';
  if (view.phase === 'switch' && view.round?.result)
    return `${G.TEAM_NAMES[view.round.result.winner]} won round ${view.round.number} · Switching sides`;
  if (view.phase === 'ready') return `Starts in ${Math.max(1, Math.ceil(view.left))}`;
  if (own.out === 'late') return 'Watching · You’ll play in the next match';
  if (own.out) return 'Out · Watching the match';
  if (own.outside !== undefined) return 'Get inside the ring!';
  if (own.back !== undefined) return `Back in ${Math.max(1, Math.ceil(own.back * TICK))}`;
  return view.overtime ? 'Overtime' : `Live · ${mmss(view.left)}`;
}

/**
 * What the menu does. `options` opens the settings dialog. For an admin, `rank` sets a player's rank and `tune` their
 * render switches.
 */
type Actions = {
  /** Lowers the lighting to what is offered, or keeps it as it is. */ ease(): void;
  keep(): void;
  quick?: boolean;
  night: boolean;
  exploring: boolean;
  /** Capture the Flag, where a gun may be put down. */ drops: boolean;
  rank: (id: number, n: number) => void;
  tune: (id: number, o: Tune) => void;
  play: () => void;
  choose: (g: G.Gun) => void;
  options: () => void;
};
/**
 * `ranks` is everyone in the match and their rank, for an admin to change, and `tunes` every person in it and what an
 * admin turned off for them.
 */
export type Menu = {
  /** Before they first play: it runs slowly with the lighting they chose, and what there is instead. After that a dialog says so (slow.ts). */ slow: {
    now: Lighting;
    to: Lighting;
  } | null;
  /** New, so no gun need be chosen yet. */ fresh: boolean;
  status: string;
  watching: boolean;
  arrival: { name: string; mode: string; light: string } | null;
  device: Device;
  waiting: boolean;
  people: number;
  robots: number;
  pick: G.Gun | null;
  c: string;
  team: number;
  ranks: { id: number; name: string; c: string; n: number }[] | null;
  tunes: Tuned[] | null;
};
type Tuned = { id: number; name: string; c: string; o: Tune };
type Page = readonly [name: string, panel: ComponentChild];

/** Someone `fresh` starts at the controls, with the guns a tab away.
 * Keep the field in view while choosing a gun. The other pages occupy
 * the same space as the guns and stay accessible on a short screen. */
function Playbook({ fresh, pages, footer }: { fresh: boolean; pages: readonly Page[]; footer: ComponentChild }) {
  return h('div', { class: 'pb-book' }, h(Paged, { pages, first: fresh ? 'Controls' : 'Guns' }), footer);
}
/**
 * Tabs, and the page of the one chosen. One whose panel is empty is left out, and `first` is open to begin with if it
 * is there.
 */
function Paged({ pages, first }: { pages: readonly Page[]; first: string }) {
  const [page, select] = useState(first);
  const there = pages.filter(([, panel]) => panel);
  const open = there.find(([name]) => page === name) ?? there[0];
  return h(
    Fragment,
    null,
    h(
      'div',
      { class: 'pb-index', role: 'group', 'aria-label': 'Match menu' },
      there.map(([name]) =>
        h('button', { key: name, type: 'button', 'aria-pressed': open[0] === name, onClick: () => select(name) }, name),
      ),
    ),
    h('div', { key: open[0], class: 'pb-page', tabIndex: open[0] === 'Controls' ? 0 : undefined }, open[1]),
  );
}

/** What an admin turns off on a player's screen. */
const SWITCHES = [
  ['noShadows', 'Shadows', 'Ultra keeps its own shadows'],
  ['noWater', 'Water', ''],
  ['noRobots', 'Robots', 'Hidden, but still playing'],
] as const;
/** What an admin caps, and to how much. */
const CAPS = [
  ['ratio', 'Sharpness', [1.5, 1, 0.75, 0.5], '×', 'The most pixels drawn for each point of the screen'],
  ['far', 'View distance', [400, 200, 100], ' m', 'How far the camera sees'],
] as const;
/**
 * Each player a row, and each switch a column. Where there isn't the width for that, each player is a block and every
 * switch says its name.
 */
function Performance({ tunes, tune }: { tunes: readonly Tuned[]; tune: Actions['tune'] }) {
  const set = ({ id, o }: Tuned, k: keyof Tune, v: true | number | undefined) =>
    tune(id, Object.fromEntries(Object.entries({ ...o, [k]: v }).filter(([, v]) => v !== undefined)) as Tune);
  return h(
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
        tunes.map(t =>
          h(
            'tr',
            { key: t.id },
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
                    onClick: () => set(t, k, t.o[k] ? undefined : true),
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
                    onChange: (e: Event) => set(t, k, +(e.currentTarget as HTMLSelectElement).value || undefined),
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
          ),
        ),
      ),
    ),
  );
}

/** The first menu introduces the location. Pausing later keeps the player's own view. */
export const pauseMenu =
  ({ quick, night, exploring, drops, rank, tune, play, choose, options, ease, keep }: Actions) =>
  ({
    slow,
    fresh,
    status,
    watching,
    arrival,
    device: d,
    waiting,
    people,
    robots,
    pick,
    c,
    team,
    ranks,
    tunes,
  }: Menu) => {
    const note = quick
      ? `Quick Play · ${people} ${people === 1 ? 'person' : 'people'} · ${robots} ${robots === 1 ? 'robot' : 'robots'}`
      : exploring
        ? 'Explore at your own pace. Paint can’t splat anyone, and there’s no time limit.'
        : people === 1
          ? robots
            ? `Practice against ${robots === 1 ? 'a robot' : `${robots} robots`}. Anyone who joins can play too.`
            : 'Practice alone. Look around and shoot anything.'
          : '';
    const info = (quick || !watching) && note && h('p', { class: 'pb-practice' }, note);
    const heavy =
      slow &&
      h(
        'div',
        { class: 'pb-heavy', role: 'status' },
        h(
          'p',
          null,
          h('b', null, 'The game is running slowly.'),
          ` Your lighting is set to ${slow.now}, which is too much for this device. ${slow.to} should run more smoothly.`,
        ),
        h(Button, { act: ease, children: `Switch to ${slow.to}` }),
        h(Button, { act: keep, children: `Keep ${slow.now}` }),
      );
    const guns = pick !== null && h(Guns, { on: pick, c, choose });
    const controls = h(
      'div',
      { class: 'pb-keys' },
      !arrival && h('h3', null, 'Controls'),
      h(
        'dl',
        null,
        [
          ...forDevice(exploring ? EXPLORE_CONTROLS : CONTROLS, d).filter(
            ([a]) => (d !== 'touch' || a !== 'Map') && (a !== 'Team orders' || (team >= 0 && robots > 0)),
          ),
          ...(night ? forDevice(AFTER_DARK, d) : []),
          ...(drops ? forDevice(FLAG_CONTROLS, d) : []),
        ].map(([a, b]) => h('div', { key: a }, h('dt', null, a), h('dd', null, b))),
      ),
    );
    const admin =
      ranks &&
      h(
        'section',
        { class: 'pb-admin' },
        ranks.map(r =>
          h(
            'div',
            { key: r.id, class: 'pb-rank' },
            h('span', { style: { '--c': r.c } }, r.name),
            // Past the last that can be set, theirs shows after them.
            [...Array(G.SET_RANKS).keys(), ...(r.n > G.SET_RANKS ? [r.n - 1] : [])].map(i =>
              h(
                'button',
                {
                  key: i,
                  class: i + 1 === r.n ? 'on' : '',
                  'aria-pressed': i + 1 === r.n,
                  disabled: i >= G.SET_RANKS,
                  title: `Rank ${i + 1}`,
                  onClick: () => rank(r.id, i + 1),
                },
                String(i + 1),
              ),
            ),
          ),
        ),
      );
    const performance = tunes && h(Performance, { tunes, tune });
    const action = watching ? 'watch' : 'play';
    const footer = h(
      'footer',
      null,
      !arrival && h('span', null, pick !== null && G.specOf(pick).name),
      h(Button, { cls: 'pb-options', act: options, children: 'Settings' }),
      h(Button, {
        cls: 'go',
        act: play,
        children: waiting
          ? 'One moment…'
          : forDevice({ keys: `Click to ${action}`, pad: `Press A to ${action}`, touch: `Tap to ${action}` }, d),
      }),
    );
    if (arrival)
      return [
        h(
          'header',
          null,
          h(
            'div',
            { class: 'pb-time' },
            h('b', null, arrival.mode),
            h('span', null, arrival.light),
            status && h('span', { class: 'pb-live' }, status),
          ),
          h('h2', null, arrival.name),
          info,
        ),
        h(Playbook, {
          fresh,
          pages: [
            ['Guns', guns],
            ['Controls', controls],
            ['Ranks', admin],
            ['Performance', performance],
          ],
          footer,
        }),
      ];
    const playing = h(
      'div',
      { class: 'pb-cols' },
      guns && h('section', null, h('h3', null, 'Gun'), guns),
      h('section', null, controls),
    );
    return [
      h('header', null, h('h2', null, 'Paintball'), status && h('b', { class: 'pb-match-state' }, status), info, heavy),
      admin || performance
        ? h(
            'div',
            { class: 'pb-paged' },
            h(Paged, {
              first: 'Match',
              pages: [
                ['Match', playing],
                ['Ranks', admin],
                ['Performance', performance],
              ],
            }),
          )
        : playing,
      footer,
    ];
  };
