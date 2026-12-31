// The menu over the game: the gun, settings, and the controls.
import { useState } from 'preact/hooks';
import {
  CONTROLS,
  companyNote,
  controlList,
  heavyWarning,
  playButton,
  type ControlList,
  type Heavy,
} from '../../engine/screen/menu.ts';
import { mmss } from '../../kit/format.ts';
import { Button, Fragment, h, type ComponentChild } from '../../kit/ui/parts.ts';
import type { Device } from '../../kit/input/device.ts';
import { TICK, type Tune } from '../../shared/protocol.ts';
import { Performance, Ranks, type Ranked, type Tuned } from './admin-menu.ts';
import { Guns } from './guns-menu.ts';
import { wonWhat } from './hud-rounds.ts';
import { EXPLORE, specOf, type Gun } from './rules.ts';
import type { Own, View } from './protocol.ts';

/** Everyone's bucket of paint, which goes after firing. */
const SLOSH_CONTROL: ControlList = {
  keys: [['Slosh bucket', 'X']],
  pad: [['Slosh bucket', 'Right stick click']],
  touch: [['Slosh bucket', 'Slosh']],
};
/** Goes after whatever does the zooming. */
const GUN_CONTROLS = [
  ['Hotbar', 'Wheel, 1 to 4, or Q'],
  ['Change gun', 'E in your base, then wheel or number'],
];
/** For whoever has robots on their side. */
const ORDER_CONTROLS: ControlList = {
  keys: [['Team orders', 'Hold B + mouse or 1–5']],
  pad: [['Team orders', 'Hold D-pad right + right stick']],
  touch: [['Team orders', 'Drag from Team']],
};
/** For everyone. */
const BRUSH_CONTROLS: ControlList = {
  keys: [['Paintbrush', 'X']],
  pad: [['Paintbrush', 'Press right stick']],
  touch: [['Paintbrush', 'Brush']],
};
/** What the night adds to them. */
const AFTER_DARK: ControlList = {
  keys: [
    ['Flashlight', 'T'],
    ['Brightness', 'Alt + wheel'],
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
const FLAG_CONTROLS: ControlList = {
  keys: [['Drop or pick up gun', 'G']],
  pad: [['Drop or pick up gun', 'Left']],
  touch: [['Drop or pick up gun', 'Drop']],
};
type Kind = { brush: boolean; night: boolean; exploring: boolean; /** A gun may be put down. */ drops: boolean };
function controlsFor(d: Device, { night, exploring, drops, brush }: Kind, team: boolean, orders: boolean) {
  const rows = CONTROLS[d].flatMap(row => {
    if (row[0].startsWith('Fire')) return [row, ...(brush ? BRUSH_CONTROLS : SLOSH_CONTROL)[d]];
    if (d === 'keys' && row[0] === 'Zoom, throw, place') return [row, ...GUN_CONTROLS];
    if (row[0] !== 'Map' || !team || exploring) return [row];
    const ping = { keys: 'P or middle click', pad: 'Left stick click', touch: 'Tap Team or Ping' };
    return [row, ['Ping a spot', ping[d]], ...(orders ? ORDER_CONTROLS[d] : [])];
  });
  return [
    // Explore keeps no scores, and there is no button for the map on touch.
    ...rows.filter(([does]) => !(exploring && does === 'Scores') && !(d === 'touch' && does === 'Map')),
    ...(night ? AFTER_DARK[d] : []),
    ...(drops ? FLAG_CONTROLS[d] : []),
  ];
}

/** The server keeps playing behind both the first menu and a pause. */
export function matchStatus(view: View | null, own: Own) {
  if (!view || view.mode === EXPLORE || view.phase === 'over') return '';
  if (view.phase === 'switch' && view.round?.result) return `${wonWhat(view.round.result)} · Switching sides`;
  if (view.phase === 'ready') return `Starts in ${Math.max(1, Math.ceil(view.left))}`;
  if (own.out === 'late') return 'Watching · You’ll play in the next match';
  if (own.out) return 'Out · Watching the match';
  if (own.outside !== undefined) return 'Get inside the ring!';
  if (own.back !== undefined) return `Back in ${Math.max(1, Math.ceil(own.back * TICK))}`;
  return view.overtime ? 'Overtime' : `Live · ${mmss(view.left)}`;
}

/**
 * What the menu does. `options` opens the settings dialog, and `ease` lowers the lighting to what is offered where
 * `keep` keeps it as it is. For an admin, `rank` sets a player's rank and `tune` their render switches.
 */
type Actions = Kind & {
  ease(): void;
  keep(): void;
  quick?: boolean;
  rank: (id: number, n: number) => void;
  tune: (id: number, o: Tune) => void;
  play: () => void;
  choose: (g: Gun) => void;
  options: () => void;
};
export type Menu = {
  /** Before they first play, if it runs slowly. After that a dialog says so. */
  slow: Heavy | null;
  /** New, so no gun need be chosen yet. */
  fresh: boolean;
  status: string;
  watching: boolean;
  /** What the first menu says of where they are. */
  arrival: { name: string; mode: string; light: string } | null;
  device: Device;
  waiting: boolean;
  people: number;
  robots: number;
  pick: Gun | null;
  c: string;
  team: number;
  /** Everyone in the match, for an admin, and every person in it. */
  ranks: Ranked[] | null;
  tunes: Tuned[] | null;
};
type Page = readonly [name: string, panel: ComponentChild];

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

export const pauseMenu = (act: Actions) => (m: Menu) => {
  const note = act.exploring && !act.quick ? EXPLORE_NOTE : companyNote(act.quick, m.people, m.robots);
  const info = (act.quick || !m.watching) && note && h('p', { class: 'pb-practice' }, note);
  const guns = m.pick !== null && h(Guns, { on: m.pick, c: m.c, choose: act.choose });
  const controls = h(
    'div',
    { class: 'pb-keys' },
    !m.arrival && h('h3', null, 'Controls'),
    controlList(controlsFor(m.device, act, m.team >= 0, m.robots > 0)),
  );
  const admin: Page[] = [
    ['Ranks', m.ranks && h(Ranks, { ranks: m.ranks, rank: act.rank })],
    ['Performance', m.tunes && h(Performance, { tunes: m.tunes, tune: act.tune })],
  ];
  const footer = h(
    'footer',
    null,
    !m.arrival && h('span', null, m.pick !== null && specOf(m.pick).name),
    h(Button, { cls: 'pb-options', act: act.options, children: 'Settings' }),
    playButton(m.device, m, act.play),
  );
  if (m.arrival) {
    const pages: Page[] = [['Guns', guns], ['Controls', controls], ...admin];
    return [arrivalHead(m.arrival, m.status, info), h(Playbook, { fresh: m.fresh, pages, footer })];
  }
  const playing = h(
    'div',
    { class: 'pb-cols' },
    guns && h('section', null, h('h3', null, 'Gun'), guns),
    h('section', null, controls),
  );
  return [
    h(
      'header',
      null,
      h('h2', null, 'Paintball'),
      m.status && h('b', { class: 'pb-match-state' }, m.status),
      info,
      m.slow && heavyWarning('pb-heavy', m.slow, act),
    ),
    m.ranks || m.tunes
      ? h('div', { class: 'pb-paged' }, h(Paged, { first: 'Match', pages: [['Match', playing], ...admin] }))
      : playing,
    footer,
  ];
};
const EXPLORE_NOTE = 'Explore at your own pace. Paint can’t splat anyone, and there’s no time limit.';

/** The first menu introduces the location. Pausing later keeps the player's own view. */
const arrivalHead = (arrival: NonNullable<Menu['arrival']>, status: string, info: ComponentChild) =>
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
  );
/**
 * Someone `fresh` starts at the controls, with the guns a tab away. Keep the field in view while choosing a gun. The
 * other pages occupy the same space as the guns and stay accessible on a short screen.
 */
const Playbook = ({ fresh, pages, footer }: { fresh: boolean; pages: readonly Page[]; footer: ComponentChild }) =>
  h('div', { class: 'pb-book' }, h(Paged, { pages, first: fresh ? 'Controls' : 'Guns' }), footer);
