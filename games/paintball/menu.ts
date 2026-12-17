// The menu over the game: the gun and outfit, settings, and the controls.
import * as G from './rules.ts';
import { Guns, Outfits } from './hud.ts';
import { FOV, SENS, type Prefs } from './input.ts';
import { LIGHTING, type Lighting } from './lighting.ts';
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

/** What the menu does. `light` and `save` are the Lighting and Battery saver settings, and `rank` sets a player's rank, for an admin. */
type Actions = { night: boolean; exploring: boolean; rank: (id: number, n: number) => void; play: () => void; choose: (g: G.Gun) => void; set: (p: Partial<Prefs>) => void; light: (l: Lighting) => void; save: (on: boolean) => void };
const slider = (name: string, at: number, [min, max]: [number, number], step: number, shown: string, set: (n: number) => void, done?: (n: number) => void) =>
  h('label', null, name, h('input', { type: 'range', min, max, step, value: at, onInput: (e: InputEvent) => set(+(e.currentTarget as HTMLInputElement).value), onChange: (e: Event) => done?.(+(e.currentTarget as HTMLInputElement).value) }), h('output', null, shown));
/** `ranks` is everyone in the match and their rank, for an admin to change. */
export type Menu = { device: Device; waiting: boolean; people: number; robots: number; prefs: Prefs; quality: Lighting; saver: boolean; pick: G.Gun | null; c: string; team: number; ranks: { id: number; name: string; c: string; n: number }[] | null };
/** The menu over the game, as `mount` draws it. */
export const pauseMenu = ({ night, exploring, rank, play, choose, set, light, save }: Actions) => ({ device: d, waiting, people, robots, prefs: p, quality, saver, pick, c, team, ranks }: Menu) => [
  h('header', null,
    h('h2', null, 'Paintball'),
    exploring ? h('p', { class: 'pb-practice' }, 'Explore at your own pace. Paint can’t splat anyone, and there’s no time limit.') : people === 1 && h('p', { class: 'pb-practice' }, robots ? `Practice against ${robots === 1 ? 'a robot' : `${robots} robots`}. Anyone who joins can play too.` : 'Practice alone: look around and shoot anything.')),
  h('div', { class: 'pb-cols' },
    pick !== null && h('section', null, h('h3', null, 'Gun'), h(Guns, { on: pick, c, choose: g => choose(g) })),
    h('section', null, h('h3', null, 'Outfit'), h(Outfits, { on: p.outfit, c, team, pad: d === 'pad', big: true, choose: outfit => set({ outfit }) })),
    h('section', null,
      h('h3', null, 'Settings'),
      slider('Look speed', p.sens, SENS, 0.05, p.sens.toFixed(2), sens => set({ sens })),
      slider('Field of view', p.fov, FOV, 1, String(p.fov), fov => set({ fov })),
      h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: p.invert, onChange: (e: Event) => set({ invert: (e.currentTarget as HTMLInputElement).checked }) }), 'Turn up and down over'),
      d === 'keys' && h('label', { class: 'tick', title: 'Ignore the system’s mouse speed and acceleration' }, h('input', { type: 'checkbox', checked: p.raw, onChange: (e: Event) => set({ raw: (e.currentTarget as HTMLInputElement).checked }) }), 'Raw mouse'),
      night && d === 'keys' && h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: p.wheelUp, onChange: (e: Event) => set({ wheelUp: (e.currentTarget as HTMLInputElement).checked }) }), 'Scroll up for a brighter light'),
      h('label', { class: 'pb-lighting' }, 'Lighting', h('select', {
        value: saver ? 'Low' : quality, disabled: saver, title: saver ? 'Battery saver uses low lighting' : 'Auto adjusts lighting to keep play smooth',
        onChange: (e: Event) => light((e.currentTarget as HTMLSelectElement).value as Lighting),
      }, LIGHTING.map(value => h('option', { value }, value)))),
      h('label', { class: 'tick', title: 'Fewer frames and pixels, in every game on this device' }, h('input', { type: 'checkbox', checked: saver, onChange: (e: Event) => save((e.currentTarget as HTMLInputElement).checked) }), 'Battery saver'),
      h('div', { class: 'pb-keys' },
        h('h3', null, 'Controls'),
        h('dl', null, [...forDevice(exploring ? EXPLORE_CONTROLS : CONTROLS, d), ...(night ? forDevice(AFTER_DARK, d) : [])].map(([a, b]) => h('div', { key: a }, h('dt', null, a), h('dd', null, b)))))),
    ranks && h('section', { class: 'pb-admin' },
      h('h3', null, 'Admin · Ranks'),
      ranks.map(r => h('div', { key: r.id, class: 'pb-rank' },
        h('span', { style: { '--c': r.c } }, r.name),
        G.RANKS.map((_, i) => h('button', { key: i, class: i + 1 === r.n ? 'on' : '', 'aria-pressed': i + 1 === r.n, title: `Rank ${i + 1}`, onClick: () => rank(r.id, i + 1) }, String(i + 1))))))),
  h('footer', null,
    h('span', null, [pick !== null && G.GUNS[pick].name, G.OUTFIT_NAMES[p.outfit]].filter(Boolean).join(' · ')),
    h(Button, { cls: 'go', act: play, children: waiting ? 'One moment…' : forDevice({ keys: 'Click to play', pad: 'Press A to play', touch: 'Tap to play' }, d) })),
];
