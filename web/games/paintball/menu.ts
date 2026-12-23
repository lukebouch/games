// The menu over the game: the gun, settings, and the controls.
import * as G from './rules.ts';
import type { Own, View } from './protocol.ts';
import type { Lighting } from './lighting.ts';
import { mmss } from '../../kit/format.ts';
import { TICK } from '../../shared/protocol.ts';
import { Guns } from './hud.ts';
import { useState } from 'preact/hooks';
import { Button, h, type ComponentChild } from '../../kit/ui/parts.ts';
import { forDevice, type Device } from '../../kit/input/device.ts';

/** What does what, on each device. */
const CONTROLS = {
  keys: [['Move', 'W A S D'], ['Fire', 'Click'], ['Jump', 'Space'], ['Crouch', 'C or Shift'], ['Reload', 'R'], ['Zoom, throw, place', 'Right click or F'], ['Hotbar', '1 to 4, or Q'], ['Change gun', 'E in your base'], ['See yourself', 'V'], ['Map', 'Y'], ['Scores', 'Tab'], ['Menu', 'Esc']],
  pad: [['Fire', 'RT'], ['Jump', 'A'], ['Crouch', 'B'], ['Reload', 'X'], ['Zoom, throw, place', 'LT'], ['Next item', 'LB'], ['See yourself', 'Down'], ['Map', 'View button'], ['Scores', 'Y'], ['Menu', 'Menu button']],
  touch: [['Move', 'Drag on the left'], ['Look', 'Drag on the right, or Fire on the right'], ['Fire, zoom', 'Either side'], ['Change item', 'Tap it at the bottom'], ['See yourself', 'View'], ['Map', 'Map']],
};

/** Explore keeps no scores. */
const EXPLORE_CONTROLS = Object.fromEntries(Object.entries(CONTROLS).map(([d, rows]) => [d, rows.filter(([a]) => a !== 'Scores')])) as typeof CONTROLS;

/** What the night adds to them. */
const AFTER_DARK = { keys: [['Flashlight', 'T'], ['Thermal', '4, then zoom']], pad: [['Flashlight', 'Up'], ['Thermal', 'LB, then LT']], touch: [['Flashlight', 'Tap Light at the bottom'], ['Thermal', 'Tap Thermal, then Zoom']] };

/** Where several guns and things are found lying about, and carried in slots of their own. */
const FOUND: Record<Device, string[][]> = { keys: [['Take in hand', '1 to 6, or the wheel'], ['Put in order', 'Hold Tab and drag'], ['Swap, ride, open or use', 'G']], pad: [['Put in order', 'Hold Y, then Left or Right'], ['Swap, ride, open or use', 'Left']], touch: [['Put in order', 'Hold one, then drag'], ['Swap, ride, open or use', 'Take']] };

/** What Capture the Flag adds to them. */
const FLAG_CONTROLS = { keys: [['Drop or pick up gun', 'G']], pad: [['Drop or pick up gun', 'Left']], touch: [['Drop or pick up gun', 'Drop']] };

/** The server keeps playing behind both the first menu and a pause. */
export function matchStatus(view: View | null, own: Own) {
  if (!view || view.mode === G.EXPLORE || view.phase === 'over') return '';
  if (view.phase === 'ready') return `Starts in ${Math.max(1, Math.ceil(view.left))}`;
  if (view.round && own.out) return 'Watching · You’re back next round';
  if (own.out === 'late') return 'Watching · You’ll play in the next match';
  if (own.out) return 'Out · Watching the match';
  if (own.outside !== undefined) return 'Get inside the ring!';
  if (own.back !== undefined) return `Back in ${Math.max(1, Math.ceil(own.back * TICK))}`;
  return view.overtime ? 'Overtime' : `Live · ${mmss(view.left)}`;
}

/** What the menu does. `options` opens the settings dialog, and `rank` sets a player's rank, for an admin. */
type Actions = { /** Lowers the lighting to what is offered, or keeps it as it is. */ ease(): void; keep(): void; /** Something of that game's to read. */ book?: { says(): string; open(): void }; /** Another game on this engine, where guns are found. */ name?: string; quick?: boolean; night: boolean; exploring: boolean; /** Capture the Flag, where a gun may be put down. */ drops: boolean; rank: (id: number, n: number) => void; play: () => void; choose: (g: G.Gun) => void; options: () => void };
/** `ranks` is everyone in the match and their rank, for an admin to change. */
export type Menu = { /** Before they first play: it runs slowly with the lighting they chose, and what there is instead. After that a dialog says so (slow.ts). */ slow: { now: Lighting; to: Lighting } | null; /** New, so no gun need be chosen yet. */ fresh: boolean; status: string; watching: boolean; arrival: { name: string; mode: string; light: string } | null; device: Device; waiting: boolean; people: number; robots: number; pick: G.Gun | null; c: string; team: number; ranks: { id: number; name: string; c: string; n: number }[] | null };
type Pages = { guns: ComponentChild; controls: ComponentChild; admin: ComponentChild; footer: ComponentChild };

/** Someone `fresh` starts at the controls, with the guns a tab away.
 * Keep the field in view while choosing a gun. Controls and ranks occupy
 * the same space as the guns and stay accessible on a short screen. */
function Playbook({ fresh, guns, controls, admin, footer }: Pages & { fresh: boolean }) {
  const [page, select] = useState(fresh ? 'Controls' : 'Guns');
  const pages = [['Guns', guns], ['Controls', controls], ['Ranks', admin]] as const;
  const open = pages.find(([name, panel]) => panel && page === name) ?? pages[1];
  return h('div', { class: 'pb-book' },
    h('div', { class: 'pb-index', role: 'group', 'aria-label': 'Match menu' },
      pages.map(([name, panel]) => panel && h('button', { key: name, type: 'button', 'aria-pressed': open[0] === name, onClick: () => select(name) }, name))),
    h('div', { key: open[0], class: 'pb-page', tabIndex: open[0] === 'Controls' ? 0 : undefined }, open[1]), footer);
}

/** The first menu introduces the location. Pausing later keeps the player's own view. */
export const pauseMenu = ({ name, quick, night, exploring, drops, rank, play, choose, options, book, ease, keep }: Actions) => ({ slow, fresh, status, watching, arrival, device: d, waiting, people, robots, pick, c, ranks }: Menu) => {
  const note = quick ? `Quick Play · ${people} ${people === 1 ? 'person' : 'people'} · ${robots} ${robots === 1 ? 'robot' : 'robots'}`
    : exploring ? 'Explore at your own pace. Paint can’t splat anyone, and there’s no time limit.'
    : people === 1 ? robots ? `Practice against ${robots === 1 ? 'a robot' : `${robots} robots`}. Anyone who joins can play too.` : 'Practice alone. Look around and shoot anything.'
    : '';
  const info = (quick || !watching) && note && h('p', { class: 'pb-practice' }, note);
  const heavy = slow && h('div', { class: 'pb-heavy', role: 'status' },
    h('p', null, h('b', null, 'The game is running slowly.'), ` Your lighting is set to ${slow.now}, which is too much for this device. ${slow.to} should run more smoothly.`),
    h(Button, { act: ease, children: `Switch to ${slow.to}` }), h(Button, { act: keep, children: `Keep ${slow.now}` }));
  const guns = pick !== null && h(Guns, { on: pick, c, choose });
  const controls = h('div', { class: 'pb-keys' },
    !arrival && h('h3', null, 'Controls'),
    h('dl', null, [...forDevice(exploring ? EXPLORE_CONTROLS : CONTROLS, d).filter(([a]) => name ? a !== 'Change gun' && (d !== 'keys' || a !== 'Hotbar') : d !== 'touch' || a !== 'Map'), ...(name ? forDevice(FOUND, d) : []), ...(night ? forDevice(AFTER_DARK, d) : []), ...(drops ? forDevice(FLAG_CONTROLS, d) : [])].map(([a, b]) => h('div', { key: a }, h('dt', null, a), h('dd', null, b)))));
  const admin = ranks && h('section', { class: 'pb-admin' },
    h('h3', null, 'Admin · Ranks'),
    ranks.map(r => h('div', { key: r.id, class: 'pb-rank' },
      h('span', { style: { '--c': r.c } }, r.name),
      // Past the last that can be set, theirs shows after them.
      [...Array(G.SET_RANKS).keys(), ...(r.n > G.SET_RANKS ? [r.n - 1] : [])].map(i => h('button', { key: i, class: i + 1 === r.n ? 'on' : '', 'aria-pressed': i + 1 === r.n, disabled: i >= G.SET_RANKS, title: `Rank ${i + 1}`, onClick: () => rank(r.id, i + 1) }, String(i + 1))))));
  const action = watching ? 'watch' : 'play';
  const footer = h('footer', null,
    !arrival && h('span', null, pick !== null && G.specOf(pick).name),
    book && h(Button, { cls: 'pb-options', act: book.open, children: book.says() }),
    h(Button, { cls: 'pb-options', act: options, children: 'Settings' }),
    h(Button, { cls: 'go', act: play, children: waiting ? 'One moment…' : forDevice({ keys: `Click to ${action}`, pad: `Press A to ${action}`, touch: `Tap to ${action}` }, d) }));
  if (arrival) return [
    h('header', null,
      h('div', { class: 'pb-time' }, h('b', null, arrival.mode), h('span', null, arrival.light), status && h('span', { class: 'pb-live' }, status)),
      h('h2', null, arrival.name), info),
    h(Playbook, { fresh, guns, controls, admin, footer }),
  ];
  return [
    h('header', null, h('h2', null, name ?? 'Paintball'), status && h('b', { class: 'pb-match-state' }, status), info, heavy),
    h('div', { class: 'pb-cols' },
      guns && h('section', null, h('h3', null, 'Gun'), guns),
      h('section', null, controls), admin),
    footer,
  ];
};
