// Every game: what it takes to play, and how to tell that the server heard. To add one, add a row.
//
// What each listens to, as of when this was written:
//                  keyboard                                      touch                                   pad
//  boom-party      WASD/arrows, Space bomb, F fire (or mouse)    drive, aim and bomb thumbs              yes
//  divot-derby     arrows aim, Space hits, 1-4 taunt, Esc        drag on the hole                        yes
//  pecking-order   WASD/arrows, Space flap, 1-7 brushes          sides steer, middle flaps, drag draws   yes
//  night-shift     WASD/arrows, Space, E, Q (mouse aims)         walk and aim thumbs, three buttons      yes
//  dead-weight     WASD/arrows, Space                            walk and rope thumbs                    yes
//  repo-derby      WASD/arrows, Space, Shift/K/X drift, T, H     steer, hook and drift thumbs            yes
//  paintball       WASD, Space, C/Shift, R, F, Q, E, 1-4, night 5 and T, V, Tab, [ ], Esc  move and look drags, six buttons  yes
//  hung-out-to-dry WASD/arrows, Shift, Space, Q/E, I, T (or mouse)  steer drag, boost, pin and roll       yes
//  crumple-zone    WASD/arrows, Space, H, C, Q                   steer drag, gas, brake, handbrake, horn yes
import { expect, finger, hold, pad, type Guest } from './kit.ts';
import { OFF } from '../games/shelf.ts';
import { STANDS } from '../games/splashdown/flight.ts';

type Seen = { view: any; own: any };
export type Row = {
  id: string; name: string;
  /** How many have to be there, when that's more than one. */
  needs?: number;
  /** The phase of the match in which playing counts for something. */
  play: string;
  /** Goes on until the server has `heard`. Each is one go at it. */
  keys: (g: Guest, s: Seen) => Promise<unknown>;
  touch?: (g: Guest, s: Seen) => Promise<unknown>;
  pad?: (g: Guest, s: Seen) => Promise<unknown>;
  /** Gets from the start of a match to where it can be played, if waiting isn't enough. */
  ready?: (g: Guest, how: 'keys' | 'touch' | 'pad') => Promise<unknown>;
  /** The server has acted on what they did. Remembers what it likes in `was`, which starts empty. */
  heard: (s: Seen, id: number, was: Record<string, any>) => boolean;
  /** Seconds of waiting before the match gets to `play`. */
  wait?: number;
  /** The size of everyone's window, for a game that is slow to draw without a graphics card. */
  small?: { width: number; height: number };
};
/** Somewhere other than where they first were. */
const moved = (p: any, was: Record<string, any>, far = 0.3) => {
  if (!p) return false;
  const at = [p.x, p.y ?? 0, p.z ?? 0];
  was.at ??= at;
  return Math.hypot(...at.map((v, i) => v - was.at[i])) > far;
};
const by = (list: any[], id: number) => list?.find(q => q.id === id);
/** A numbered input has been acted on. */
const acked = (s: Seen, n = 5) => (s.own?.ack ?? 0) > n;
const four: string[] = ['KeyW', 'KeyD', 'KeyS', 'KeyA'];
let turn = 0;
/** Whichever way isn't blocked. */
const wander = (g: Guest) => hold(g, [four[turn++ % 4]], 350);

/** Rows for games that are off stay, for when they are back. */
const ROWS: Row[] = [
  {
    id: 'boom-party', name: 'Boom Party', play: 'play',
    keys: wander, touch: g => { const d = turn++ % 2 ? 0.12 : -0.12; return finger(g, [0.15, 0.7], turn % 4 < 2 ? [0.15 + d, 0.7] : [0.15, 0.7 + d], 350); },
    pad: g => pad(g, [], 350, ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const)[turn++ % 4] as [number, number]),
    heard: (s, id, was) => acked(s) && moved(by(s.view.players, id), was),
  },
  {
    id: 'divot-derby', name: 'Divot Derby', play: 'play',
    keys: async g => { await hold(g, ['ArrowRight'], 120); await hold(g, ['Space'], 80); },
    touch: g => finger(g, [0.5, 0.5], [0.4, 0.6], 100),
    pad: async g => { await pad(g, [], 200, [0.9, 0]); await pad(g, ['A'], 100); },
    heard: (s, id) => by(s.view.players, id)?.strokes > 0,
  },
  {
    id: 'pecking-order', name: 'Pecking Order', play: 'race', wait: 15,
    // A hill moves them anyway, so this looks for what they held.
    keys: g => hold(g, ['KeyD'], 250), touch: g => finger(g, [0.9, 0.5], [0.9, 0.5], 250), pad: g => pad(g, [], 250, [1, 0]),
    heard: (s, id, was) => acked(s) && s.view.phase === 'race' && by(s.view.birds, id)?.dx === 1 && moved(by(s.view.birds, id), was),
  },
  {
    id: 'night-shift', name: 'Night Shift', play: 'play', wait: 12,
    keys: wander,
    touch: g => { const d = turn++ % 2 ? 0.1 : -0.1; return finger(g, [0.12, 0.9], turn % 4 < 2 ? [0.12 + d, 0.9] : [0.12, 0.9 + d], 350); },
    pad: g => pad(g, [], 350, ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const)[turn++ % 4] as [number, number]),
    // They may be the guard or a thief.
    heard: (s, id, was) => acked(s) && moved(s.view.guard.id === id ? s.view.guard : by(s.own.seen, id), was),
  },
  {
    id: 'dead-weight', name: 'Dead Weight', play: 'play', wait: 10,
    keys: wander, touch: g => { const d = turn++ % 2 ? 0.1 : -0.1; return finger(g, [0.15, 0.85], turn % 4 < 2 ? [0.15 + d, 0.85] : [0.15, 0.85 + d], 350); },
    pad: g => pad(g, [], 350, ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const)[turn++ % 4] as [number, number]),
    heard: (s, id, was) => acked(s) && moved(by(s.view.world.movers, id), was),
  },
  {
    id: 'repo-derby', name: 'Repo Derby', play: 'race', wait: 12,
    keys: g => hold(g, ['KeyW'], 400), touch: g => finger(g, [0.15, 0.75], [0.15, 0.65], 400), pad: g => pad(g, ['RT'], 400),
    heard: (s, id, was) => acked(s) && s.view.phase === 'race' && moved(by(s.view.trucks, id), was, 2),
  },
  {
    id: 'paintball', name: 'Paintball', play: 'play', wait: 20, small: { width: 640, height: 420 },
    ready: async (g, how) => {
      const b = g.page.locator('#stage').getByRole('button', { name: /to play$/ });
      // A finger plays straight away. A mouse has to be captured first.
      if (how === 'touch') { await expect(g.page.locator('#stage').getByLabel('Move', { exact: true })).toBeVisible({ timeout: 30_000 }); return; }
      await expect(b).toBeVisible({ timeout: 30_000 });
      if (how === 'pad') { for (let i = 0; i < 12 && await b.isVisible(); i++) { await pad(g, ['A'], 120); await g.page.waitForTimeout(150); } }
      else await b.click();
      await expect(b).toBeHidden();
    },
    keys: wander, touch: g => finger(g, [0.15, 0.6], [0.15 + (turn++ % 2 ? 0.1 : -0.1), 0.5], 400),
    pad: g => pad(g, [], 350, ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const)[turn++ % 4] as [number, number]),
    heard: (s, id, was) => { const p = by(s.view.players, id)?.p; return acked(s) && s.view.phase === 'play' && moved(p && { x: p[0], y: p[2] }, was); },
  },
  {
    id: 'splashdown', name: 'Paintball Royale', play: 'play', wait: 20, small: { width: 640, height: 420 },
    ready: async (g, how) => {
      const b = g.page.locator('#stage').getByRole('button', { name: /to play$/ });
      // A finger plays straight away. A mouse has to be captured first.
      if (how === 'touch') { await expect(g.page.locator('#stage').getByLabel('Move', { exact: true })).toBeVisible({ timeout: 30_000 }); return; }
      await expect(b).toBeVisible({ timeout: 30_000 });
      if (how === 'pad') { for (let i = 0; i < 12 && await b.isVisible(); i++) { await pad(g, ['A'], 120); await g.page.waitForTimeout(150); } }
      else await b.click();
      await expect(b).toBeHidden();
    },
    keys: wander, touch: g => finger(g, [0.15, 0.6], [0.15 + (turn++ % 2 ? 0.1 : -0.1), 0.5], 400),
    pad: g => pad(g, [], 350, ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const)[turn++ % 4] as [number, number]),
    // The plane carries them all, so this looks for a step away from where they first stood in it.
    heard: (s, id) => { const a = s.view.aboard as number[], i = a.findIndex((n, i) => i % 4 === 0 && n === id); return acked(s) && s.view.phase === 'play' && (i < 0 || !STANDS.some(([x, z]) => Math.hypot(x - a[i + 1], z - a[i + 3]) < 0.1)); },
  },
  {
    id: 'hung-out-to-dry', name: 'Hung Out to Dry', play: 'play', wait: 12, small: { width: 640, height: 420 },
    keys: g => hold(g, [turn++ % 2 ? 'KeyA' : 'KeyD'], 400), touch: g => finger(g, [0.15, 0.75], [0.15 + (turn++ % 2 ? 0.12 : -0.12), 0.75], 400),
    pad: g => pad(g, [], 400, [turn++ % 2 ? -1 : 1, 0]),
    // A plane flies on by itself, so this looks for the turn.
    heard: (s, id, was) => { const p = by(s.view.players, id)?.p; return acked(s) && s.view.phase === 'play' && Math.abs(p?.[5] ?? 0) > 0.2 && moved(p && { x: p[0], y: p[2] }, was); },
  },
  {
    id: 'jailbreak', name: 'JailBreak', play: 'play', wait: 10,
    keys: wander, touch: g => { const d = turn++ % 2 ? 0.1 : -0.1; return finger(g, [0.15, 0.75], turn % 4 < 2 ? [0.15 + d, 0.75] : [0.15, 0.75 + d], 350); },
    pad: g => pad(g, [], 350, ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const)[turn++ % 4] as [number, number]),
    heard: (s, id, was) => acked(s) && moved(by(s.view.players, id), was),
  },
  {
    id: 'crumple-zone', name: 'Crumple Zone', play: 'play', wait: 20, small: { width: 640, height: 420 },
    // Now and then it backs up, as a car held against a wall doesn't move.
    keys: g => hold(g, [turn++ % 3 === 2 ? 'KeyS' : 'KeyW'], 500),
    touch: async g => { const r = (await g.page.locator('#stage').boundingBox())!, b = (await g.page.locator('.cz-gas').boundingBox())!, at: [number, number] = [(b.x + b.width / 2 - r.x) / r.width, (b.y + b.height / 2 - r.y) / r.height]; return finger(g, at, at, 500); },
    pad: g => pad(g, [turn++ % 3 === 2 ? 'LT' : 'RT'], 500),
    // A car can be wrecked, or wedged in a pile of them, by now, but it still takes the controls it is sent: once more than five
    // have been used, what it is doing is ours and not a robot's.
    heard: (s, id, was) => { const c = by(s.view.cars, id); return acked(s) && s.view.phase === 'play' && (moved(c, was, 1) || !!c && c.k.dy !== 0); },
  },
  {
    id: 'iron-tide', name: 'Iron Tide', play: 'play', wait: 20, small: { width: 720, height: 480 },
    keys: wander, touch: g => { const d = turn++ % 2 ? 0.1 : -0.1; return finger(g, [0.15, 0.75], turn % 4 < 2 ? [0.15 + d, 0.75] : [0.15, 0.75 + d], 350); },
    pad: g => pad(g, [], 350, ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const)[turn++ % 4] as [number, number]),
    heard: (s, id, was) => acked(s) && moved(by(s.view.players, id), was),
  },
];
/** What npm run new gives a new game, which isn't on the shelf itself. */
export const TEMPLATE: Row[] = [
  {
    id: 'acorn-rush', name: 'Acorn Rush', play: 'play', wait: 10,
    keys: wander, touch: g => { const d = turn++ % 2 ? 0.1 : -0.1; return finger(g, [0.15, 0.75], turn % 4 < 2 ? [0.15 + d, 0.75] : [0.15, 0.75 + d], 350); },
    pad: g => pad(g, [], 350, ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const)[turn++ % 4] as [number, number]),
    heard: (s, id, was) => acked(s) && moved(by(s.view.players, id), was),
  },
];
export const GAMES = ROWS.filter(r => !OFF.includes(r.id));
