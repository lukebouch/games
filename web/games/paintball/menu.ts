// The menu over the game: the gun, settings, and the controls.
import * as G from './rules.ts';
import { Guns } from './hud.ts';
import { Button, h } from '../../kit/ui/parts.ts';
import { forDevice, type Device } from '../../kit/input/device.ts';

/** What does what, on each device. */
const CONTROLS = {
  keys: [['Move', 'W A S D'], ['Fire', 'Click'], ['Jump', 'Space'], ['Crouch', 'C or Shift'], ['Reload', 'R'], ['Zoom, throw, place', 'Right click or F'], ['Hotbar', '1 to 4, or Q'], ['Change gun', 'E in your base'], ['See yourself', 'V'], ['Map', 'Y'], ['Scores', 'Tab'], ['Menu', 'Esc']],
  pad: [['Fire', 'RT'], ['Jump', 'A'], ['Crouch', 'B'], ['Reload', 'X'], ['Zoom, throw, place', 'LT'], ['Next item', 'LB'], ['See yourself', 'Down'], ['Scores', 'Y'], ['Menu', 'Menu button']],
  touch: [['Move', 'Drag on the left'], ['Look', 'Drag on the right, or Fire on the right'], ['Fire, zoom', 'Either side'], ['Change item', 'Tap it at the bottom'], ['See yourself', 'View']],
};

/** Explore keeps no scores. */
const EXPLORE_CONTROLS = Object.fromEntries(Object.entries(CONTROLS).map(([d, rows]) => [d, rows.filter(([a]) => a !== 'Scores')])) as typeof CONTROLS;

/** What the night adds to them. */
const AFTER_DARK = { keys: [['Flashlight', 'T'], ['Thermal', '4, then zoom']], pad: [['Flashlight', 'Up'], ['Thermal', 'LB, then LT']], touch: [['Flashlight', 'Tap Light at the bottom'], ['Thermal', 'Tap Thermal, then Zoom']] };

/** What the menu does. `options` opens the settings dialog, and `rank` sets a player's rank, for an admin. */
type Actions = { quick?: boolean; night: boolean; exploring: boolean; rank: (id: number, n: number) => void; play: () => void; choose: (g: G.Gun) => void; options: () => void };
/** `ranks` is everyone in the match and their rank, for an admin to change. */
export type Menu = { device: Device; waiting: boolean; people: number; robots: number; pick: G.Gun | null; c: string; team: number; ranks: { id: number; name: string; c: string; n: number }[] | null };
/** The menu over the game, as `mount` draws it. Look speed, lighting and the rest are in the settings dialog: see `options` in arena.ts. */
export const pauseMenu = ({ quick, night, exploring, rank, play, choose, options }: Actions) => ({ device: d, waiting, people, robots, pick, c, team, ranks }: Menu) => [
  h('header', null,
    h('h2', null, 'Paintball'),
    quick ? h('p', { class: 'pb-practice' }, `Quick Play · ${people} ${people === 1 ? 'person' : 'people'} · ${robots} ${robots === 1 ? 'robot' : 'robots'}`) :
    exploring ? h('p', { class: 'pb-practice' }, 'Explore at your own pace. Paint can’t splat anyone, and there’s no time limit.') : people === 1 && h('p', { class: 'pb-practice' }, robots ? `Practice against ${robots === 1 ? 'a robot' : `${robots} robots`}. Anyone who joins can play too.` : 'Practice alone: look around and shoot anything.')),
  h('div', { class: 'pb-cols' },
    pick !== null && h('section', null, h('h3', null, 'Gun'), h(Guns, { on: pick, c, choose: g => choose(g) })),
    h('section', null,
      h('div', { class: 'pb-keys' },
        h('h3', null, 'Controls'),
        h('dl', null, [...forDevice(exploring ? EXPLORE_CONTROLS : CONTROLS, d), ...(night ? forDevice(AFTER_DARK, d) : [])].map(([a, b]) => h('div', { key: a }, h('dt', null, a), h('dd', null, b)))))),
    ranks && h('section', { class: 'pb-admin' },
      h('h3', null, 'Admin · Ranks'),
      ranks.map(r => h('div', { key: r.id, class: 'pb-rank' },
        h('span', { style: { '--c': r.c } }, r.name),
        G.RANKS.map((_, i) => h('button', { key: i, class: i + 1 === r.n ? 'on' : '', 'aria-pressed': i + 1 === r.n, title: `Rank ${i + 1}`, onClick: () => rank(r.id, i + 1) }, String(i + 1))))))),
  h('footer', null,
    h('span', null, pick !== null && G.GUNS[pick].name),
    h(Button, { cls: 'pb-options', act: options, children: 'Settings' }),
    h(Button, { cls: 'go', act: play, children: waiting ? 'One moment…' : forDevice({ keys: 'Click to play', pad: 'Press A to play', touch: 'Tap to play' }, d) })),
];
