// Xbox-style controllers, through the browser's Gamepad API.

import { onPointerUse } from './pointer.ts';

/** Where each button sits in the standard layout. */
export const B = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
  view: 8,
  menu: 9,
  /** The sticks, pressed in. */
  L3: 10,
  R3: 11,
} as const;
type Button = keyof typeof B;
type Stick = { x: number; y: number };

const DEAD = 0.25; // how far a stick rests off center, at worst
const down = (g: Gamepad, b: Button) => {
  const v = g.buttons[B[b]];
  return !!v && (v.pressed || v.value > 0.3);
};
const stick = (g: Gamepad, i: number): Stick => {
  const x = g.axes[i] ?? 0;
  const y = g.axes[i + 1] ?? 0;
  const n = Math.hypot(x, y);
  return n < DEAD ? { x: 0, y: 0 } : { x: x / Math.max(1, n), y: y / Math.max(1, n) };
};
const busy = (g: Gamepad) =>
  [0, 2].some(i => {
    const s = stick(g, i);
    return s.x || s.y;
  }) || (Object.keys(B) as Button[]).some(b => down(g, b));

let using = false;
let index = -1;
function use(on: boolean) {
  if (using !== on) {
    using = on;
    document.body.classList.toggle('pad', on);
  }
}
/** Whether the controller, rather than the keyboard or mouse, was used last. */
export const usingPad = () => using;
addEventListener('keydown', () => use(false), true);
onPointerUse(() => use(false));
addEventListener(
  'pointermove',
  e => {
    if (e.pointerType !== 'touch' && (e.movementX || e.movementY)) use(false);
  },
  true,
);

let pressed = () => {};
/** Runs whenever the controller is found in use, as often as it is read. */
export const onPad = (run: () => void) => {
  pressed = run;
};

/** The controllers that can be read. */
function connected(): Gamepad[] {
  // Other layouts are skipped: their triggers can look like a stick held to one side.
  try {
    return [...(navigator.getGamepads?.() ?? [])].filter(g => g?.connected && g.mapping === 'standard') as Gamepad[];
  } catch {
    return []; // blocked by the page embedding us
  }
}
/** Whether there is a controller to read. */
export const hasPad = () => connected().length > 0;

/** The controller in use. Picking up another one switches to it. */
function current(): Gamepad | null {
  // Other windows see the controller too, and only the one being played in should listen.
  if (!document.hasFocus()) return null;
  const all = connected();
  const was = all.find(g => g.index === index);
  const g = was && busy(was) ? was : (all.find(busy) ?? was ?? all[0]);
  if (!g) return null;
  index = g.index;
  if (busy(g)) {
    use(true);
    pressed();
  }
  return g;
}

/**
 * Reads the controller. Each reader keeps its own track of which presses are new. While a dialog is up the controller
 * is its, as the keys are, so a game reads nothing then: only a reader for `dialogs` does.
 */
export function padReader(o: { dialogs?: boolean } = {}) {
  let was: Set<Button> | null = null;
  let theirs = new Set<Button>();
  let under = false;
  return () => {
    const g = current();
    if (!g) {
      was = null;
      return null;
    }
    const held = new Set((Object.keys(B) as Button[]).filter(b => down(g, b)));
    if (!o.dialogs && document.querySelector('dialog:modal')) {
      was = null;
      under = true;
      return null;
    }
    // One pressed in a dialog stays the dialog's until it is let go, though the dialog closed with it, and maybe before
    // anything here saw it pressed.
    if (under) {
      theirs = held;
      under = false;
    }
    for (const b of theirs) {
      if (!held.has(b)) theirs.delete(b);
    }
    // View answers whoever asks to join the call (shared/client/asks.tsx), and is the game's again once nobody does.
    if (!o.dialogs && held.has('view') && document.querySelector('#asks')) theirs.add('view');
    const now = new Set([...held].filter(b => !theirs.has(b)));
    const before = was ?? now; // held since before we looked isn't a press
    was = now;
    return {
      left: stick(g, 0),
      right: stick(g, 2),
      held: (...b: Button[]) => b.some(x => now.has(x)),
      hit: (...b: Button[]) => b.some(x => now.has(x) && !before.has(x)),
    };
  };
}
export type Pad = NonNullable<ReturnType<ReturnType<typeof padReader>>>;

/** A stick as whole steps. Diagonals take a clear slant, so driving straight is easy. */
export function slant(s: Stick) {
  const n = Math.hypot(s.x, s.y) || 1;
  const axis = (v: number) => (Math.abs(v / n) >= 0.5 ? Math.sign(v) : 0);
  return { dx: axis(s.x), dy: axis(s.y) };
}
/** D-pad or left stick as whole steps. */
export function steps(p: Pad) {
  const dx = +p.held('right') - +p.held('left');
  const dy = +p.held('down') - +p.held('up');
  return dx || dy ? { dx, dy } : slant(p.left);
}
