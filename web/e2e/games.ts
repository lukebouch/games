// Every game: what it takes to play, and how to tell that the server heard. To add one, add a row.
//
// What each listens to, as of when this was written:
//                  keyboard                                      touch                                   pad
//  boom-party      WASD/arrows, Space bomb, F fire (or mouse)    drive, aim and bomb thumbs              yes
//  night-shift     WASD/arrows, Space, E, Q (mouse aims)         walk and aim thumbs, three buttons      yes
// paintball       WASD, Space, C/Shift, R, F, Q, E, 1-4, night 5 and T, V, Tab, [ ], Esc  move and look drags, six
// buttons  yes
//  moving-day      WASD/arrows, Space/E, Shift/F, Q/R (or mouse) walk drag, Grab, Heave and Turn         yes
//  signal-cabin    A-H, arrows and Space                         tap a switch                            yes
//  hung-out-to-dry WASD/arrows, Shift, Space, Q/E, I, T (or mouse)  steer drag, boost, pin and roll       yes
import { expect, finger, hold, pad, type Guest } from './kit.ts';
import { OFF } from '../games/shelf.ts';
import { STANDS } from '../games/splashdown/flight.ts';

type Seen = { view: any; own: any };
export type Row = {
  id: string;
  name: string;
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
    id: 'boom-party',
    name: 'Boom Party',
    play: 'play',
    keys: wander,
    touch: g => {
      const d = turn++ % 2 ? 0.12 : -0.12;
      return finger(g, [0.15, 0.7], turn % 4 < 2 ? [0.15 + d, 0.7] : [0.15, 0.7 + d], 350);
    },
    pad: g =>
      pad(
        g,
        [],
        350,
        (
          [
            [0, -1],
            [1, 0],
            [0, 1],
            [-1, 0],
          ] as const
        )[turn++ % 4] as [number, number],
      ),
    heard: (s, id, was) => acked(s) && moved(by(s.view.players, id), was),
  },
  {
    id: 'moon-market',
    name: 'Moon Market',
    play: 'bid',
    keys: g => hold(g, ['Space'], 120),
    touch: g => g.page.locator('#mm-lock').tap(),
    pad: g => pad(g, ['A'], 120),
    heard: (s, id) => !!by(s.view.players, id)?.locked,
  },
  {
    id: 'night-shift',
    name: 'Night Shift',
    play: 'play',
    wait: 12,
    keys: wander,
    touch: g => {
      const d = turn++ % 2 ? 0.1 : -0.1;
      return finger(g, [0.12, 0.9], turn % 4 < 2 ? [0.12 + d, 0.9] : [0.12, 0.9 + d], 350);
    },
    pad: g =>
      pad(
        g,
        [],
        350,
        (
          [
            [0, -1],
            [1, 0],
            [0, 1],
            [-1, 0],
          ] as const
        )[turn++ % 4] as [number, number],
      ),
    // They may be the guard or a thief.
    heard: (s, id, was) => acked(s) && moved(s.view.guard.id === id ? s.view.guard : by(s.own.seen, id), was),
  },
  {
    id: 'putter-cove',
    name: 'Putter Cove',
    play: 'play',
    keys: g => hold(g, ['Space'], 120),
    pad: g => pad(g, ['A'], 120),
    touch: g => finger(g, [0.65, 0.48], [0.4, 0.52], 320),
    heard: (s, id) => acked(s, 0) && by(s.view.players, id)?.strokes > 0,
  },
  {
    id: 'paintball',
    name: 'Paintball',
    play: 'play',
    wait: 20,
    small: { width: 640, height: 420 },
    ready: async (g, how) => {
      const b = g.page.locator('#stage').getByRole('button', { name: /to play$/ });
      // A finger plays straight away. A mouse has to be captured first.
      if (how === 'touch') {
        await expect(g.page.locator('#stage').getByLabel('Move', { exact: true })).toBeVisible({ timeout: 30_000 });
        return;
      }
      await expect(b).toBeVisible({ timeout: 30_000 });
      if (how === 'pad') {
        for (let i = 0; i < 12 && (await b.isVisible()); i++) {
          await pad(g, ['A'], 120);
          await g.page.waitForTimeout(150);
        }
      } else {
        await b.click();
      }
      await expect(b).toBeHidden();
    },
    keys: wander,
    touch: g => finger(g, [0.15, 0.6], [0.15 + (turn++ % 2 ? 0.1 : -0.1), 0.5], 400),
    pad: g =>
      pad(
        g,
        [],
        350,
        (
          [
            [0, -1],
            [1, 0],
            [0, 1],
            [-1, 0],
          ] as const
        )[turn++ % 4] as [number, number],
      ),
    heard: (s, id, was) => {
      const p = by(s.view.players, id)?.p;
      return acked(s) && s.view.phase === 'play' && moved(p && { x: p[0], y: p[2] }, was);
    },
  },
  {
    id: 'rapid-rescue',
    name: 'Rapid Rescue',
    play: 'play',
    wait: 10,
    keys: wander,
    touch: g => {
      const d = turn++ % 2 ? 0.1 : -0.1;
      return finger(g, [0.15, 0.75], turn % 4 < 2 ? [0.15 + d, 0.75] : [0.15, 0.75 + d], 350);
    },
    pad: g =>
      pad(
        g,
        [],
        350,
        (
          [
            [0, -1],
            [1, 0],
            [0, 1],
            [-1, 0],
          ] as const
        )[turn++ % 4] as [number, number],
      ),
    heard: (s, id) => acked(s) && !!s.view.players.find((p: any) => p.id === id && (p.dx || p.dy || p.casts)),
  },
  {
    id: 'splashdown',
    name: 'Splashdown',
    play: 'play',
    wait: 20,
    small: { width: 640, height: 420 },
    ready: async (g, how) => {
      const b = g.page.locator('#stage').getByRole('button', { name: /to play$/ });
      // A finger plays straight away. A mouse has to be captured first.
      if (how === 'touch') {
        await expect(g.page.locator('#stage').getByLabel('Move', { exact: true })).toBeVisible({ timeout: 30_000 });
        return;
      }
      await expect(b).toBeVisible({ timeout: 30_000 });
      if (how === 'pad') {
        for (let i = 0; i < 12 && (await b.isVisible()); i++) {
          await pad(g, ['A'], 120);
          await g.page.waitForTimeout(150);
        }
      } else {
        await b.click();
      }
      await expect(b).toBeHidden();
    },
    keys: wander,
    touch: g => finger(g, [0.15, 0.6], [0.15 + (turn++ % 2 ? 0.1 : -0.1), 0.5], 400),
    pad: g =>
      pad(
        g,
        [],
        350,
        (
          [
            [0, -1],
            [1, 0],
            [0, 1],
            [-1, 0],
          ] as const
        )[turn++ % 4] as [number, number],
      ),
    // The plane carries them all, so this looks for a step away from where they first stood in it.
    heard: (s, id) => {
      const a = s.view.aboard as number[];
      const i = a.findIndex((n, i) => i % 4 === 0 && n === id);
      return (
        acked(s) &&
        s.view.phase === 'play' &&
        (i < 0 || !STANDS.some(([x, z]) => Math.hypot(x - a[i + 1], z - a[i + 3]) < 0.1))
      );
    },
  },
  {
    id: 'hung-out-to-dry',
    name: 'Hung Out to Dry',
    play: 'play',
    wait: 12,
    small: { width: 640, height: 420 },
    keys: g => hold(g, [turn++ % 2 ? 'KeyA' : 'KeyD'], 400),
    touch: g => finger(g, [0.15, 0.75], [0.15 + (turn++ % 2 ? 0.12 : -0.12), 0.75], 400),
    pad: g => pad(g, [], 400, [turn++ % 2 ? -1 : 1, 0]),
    // A plane flies on by itself, so this looks for the turn.
    heard: (s, id, was) => {
      const p = by(s.view.players, id)?.p;
      return (
        acked(s) && s.view.phase === 'play' && Math.abs(p?.[5] ?? 0) > 0.2 && moved(p && { x: p[0], y: p[2] }, was)
      );
    },
  },
  {
    id: 'jailbreak',
    name: 'JailBreak',
    play: 'play',
    wait: 10,
    keys: wander,
    touch: g => {
      const d = turn++ % 2 ? 0.1 : -0.1;
      return finger(g, [0.15, 0.75], turn % 4 < 2 ? [0.15 + d, 0.75] : [0.15, 0.75 + d], 350);
    },
    pad: g =>
      pad(
        g,
        [],
        350,
        (
          [
            [0, -1],
            [1, 0],
            [0, 1],
            [-1, 0],
          ] as const
        )[turn++ % 4] as [number, number],
      ),
    heard: (s, id, was) => acked(s) && moved(by(s.view.players, id), was),
  },
  {
    id: 'signal-cabin',
    name: 'Signal Cabin',
    play: 'play',
    keys: g => hold(g, ['Space'], 120),
    pad: g => pad(g, ['A'], 120),
    touch: g => g.page.locator('.sg-switch:enabled').first().tap(),
    heard: s => acked(s, 0),
  },
  {
    id: 'moving-day',
    name: 'Moving Day',
    play: 'play',
    wait: 10,
    keys: wander,
    touch: g => {
      const d = turn++ % 2 ? 0.1 : -0.1;
      return finger(g, [0.15, 0.75], turn % 4 < 2 ? [0.15 + d, 0.75] : [0.15, 0.75 + d], 350);
    },
    pad: g =>
      pad(
        g,
        [],
        350,
        (
          [
            [0, -1],
            [1, 0],
            [0, 1],
            [-1, 0],
          ] as const
        )[turn++ % 4] as [number, number],
      ),
    heard: (s, id, was) => acked(s) && moved(by(s.view.world.movers, id), was),
  },
  {
    id: 'doodle-dash',
    name: 'Doodle Dash',
    play: 'play',
    wait: 15,
    ready: async (g, how) => {
      const btn = g.page.locator('.dd-choice-btn').first();
      if (await btn.isVisible({ timeout: 3000 }).catch(() => false)) {
        if (how === 'touch') await btn.tap();
        else await btn.click();
      }
    },
    keys: async (g, s) => {
      if (s.view.drawer === g.id) {
        const box = await g.page.locator('.dd-canvas').boundingBox();
        if (!box) return;
        await g.page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.4);
        await g.page.mouse.down();
        await g.page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.6, { steps: 6 });
        await g.page.mouse.up();
      } else {
        await g.page.locator('.dd-input').fill('sun');
        await g.page.locator('.dd-input').press('Enter');
      }
    },
    touch: async (g, s) => {
      if (s.view.drawer === g.id) {
        await finger(g, [0.3, 0.45], [0.6, 0.55], 300);
      } else {
        await g.page.locator('.dd-input').fill('sun');
        await g.page.locator('.dd-send').tap();
      }
    },
    heard: (s, id) =>
      s.view.phase === 'play' &&
      (s.view.drawer === id ? s.view.draw.length > 0 : s.view.chat.some((m: any) => m.who === id)),
  },
  {
    id: 'last-wizard-standing',
    name: 'Last Wizard Standing',
    play: 'play',
    wait: 30,
    small: { width: 640, height: 420 },
    // It is a page in a frame, which the browser gives the mouse once a key has been pressed there. Keys, as a click
    // waits for frames that take long without a graphics card.
    ready: async g => {
      await expect(g.page.locator('.last-wizard-frame.on')).toBeVisible({ timeout: 60_000 });
      await g.page.waitForTimeout(1000);
      await g.page.keyboard.press('Space'); // past the opening
      await g.page.waitForTimeout(2000);
      await g.page.keyboard.press('Enter'); // on with it, where it waits for that
    },
    // Longer than a frame takes without a graphics card.
    keys: g => hold(g, [four[turn++ % 4]], 1500),
    heard: (s, _id, was) => acked(s) && moved(s.own.self, was),
  },
  {
    id: 'tanks-rebirth',
    name: 'Tanks Rebirth',
    play: 'play',
    wait: 10,
    small: { width: 640, height: 420 },
    keys: wander,
    touch: g => {
      const d = turn++ % 2 ? 0.1 : -0.1;
      return finger(g, [0.15, 0.78], turn % 4 < 2 ? [0.15 + d, 0.78] : [0.15, 0.78 + d], 350);
    },
    pad: g =>
      pad(
        g,
        [],
        350,
        (
          [
            [0, -1],
            [1, 0],
            [0, 1],
            [-1, 0],
          ] as const
        )[turn++ % 4] as [number, number],
      ),
    heard: (s, id, was) => acked(s) && moved(by(s.view.players, id), was),
  },
  {
    id: 'button-bonk',
    name: 'Button Bonk',
    play: 'aim',
    keys: g => hold(g, ['ArrowUp', 'Space'], 140),
    touch: g => finger(g, [0.5, 0.62], [0.5, 0.48], 150),
    pad: g => pad(g, ['A'], 150, [0, -0.5]),
    heard: (s, id) => by(s.view.players, id)?.locked,
  },
];
/** What npm run new gives a new game, which isn't on the shelf itself. */
export const TEMPLATE: Row[] = [
  {
    id: 'acorn-rush',
    name: 'Acorn Rush',
    play: 'play',
    wait: 10,
    keys: wander,
    touch: g => {
      const d = turn++ % 2 ? 0.1 : -0.1;
      return finger(g, [0.15, 0.75], turn % 4 < 2 ? [0.15 + d, 0.75] : [0.15, 0.75 + d], 350);
    },
    pad: g =>
      pad(
        g,
        [],
        350,
        (
          [
            [0, -1],
            [1, 0],
            [0, 1],
            [-1, 0],
          ] as const
        )[turn++ % 4] as [number, number],
      ),
    heard: (s, id, was) => acked(s) && moved(by(s.view.players, id), was),
  },
];
export const GAMES = ROWS.filter(r => !OFF.includes(r.id));
