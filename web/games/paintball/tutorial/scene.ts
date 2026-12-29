// What the tutorial's moving pictures are made of: a corner of a field with fighters on it, drawn with the game's own
// models, what is written over it, and the timing of what happens in it.
import { C, WOODS } from '../../../engine/look.ts';
import { device } from '../../../kit/input/device.ts';
import { Sketch } from '../../../kit/three/sketch.ts';
import { ramp, type Kit, type Picture } from '../../../shared/client/tutorial.ts';
import { chance } from '../chance.ts';
import { POSE, fighter, hands, type Hold, type Pose } from '../models.ts';
import { HOPPER, RIFLE, TEAM_COLORS } from '../rules.ts';

/** The size of every picture. */
export const W = 1000;
export const H = 562.5;
const VIEW: Picture['view'] = [0, 0, W];
export const [RED, BLUE] = TEAM_COLORS;
export const WHITE = '#fff';
export const WOOD = '#c98d4d';
export const DARK_WOOD = '#a96f38';
const SKY = '#7fd0f2';
const GRASS = ['#78bd4e', '#83c957'];

// ---- Pictures and their timing, in seconds

/** A picture that starts over every `loop` seconds. `still` is the moment shown to those who want less motion. */
export const picture = (loop: number, still: number, draw: Picture['draw']): Picture => ({
  view: VIEW,
  loop,
  still,
  draw,
});
export const ease = (x: number) => x * x * (3 - 2 * x);
/** 0 to 1 from `a` to `b`, starting and stopping gently. */
export const span = (t: number, a: number, b: number) => ease(ramp(t, a, b));
type Span = [from: number, to: number];
/** Up from 0 to 1 over one span, and down again over the other. */
export const between = (t: number, up: Span, down: Span) => span(t, ...up) - span(t, ...down);
/** Whether it is after `a` and before `b`. */
export const during = (t: number, a: number, b: number) => t > a && t < b;
export const lerp = (a: number, b: number, f: number) => a + (b - a) * f;

// ---- The field

/** Everything `draw` paints, kept inside the picture. */
export function clipped({ g }: Kit, draw: () => void) {
  g.save();
  g.beginPath();
  g.rect(0, 0, W, H);
  g.clip();
  draw();
  g.restore();
}
export function field(k: Kit, draw: (s: Sketch) => void) {
  const s = new Sketch(k.g, W, H);
  clipped(k, () => {
    k.box(0, 0, W, H, SKY);
    draw(s);
  });
}
export function ground(s: Sketch) {
  s.layer = 0;
  s.flat(-60, -60, 60, 12, 0, GRASS[0]);
  s.paint();
  s.layer = 0;
  for (let x = -15; x < 15; x += 3) {
    for (let z = -15; z < 9; z += 3) {
      if (((x + z) / 3) & 1) s.flat(x, z, x + 3, z + 3, 0, GRASS[1]);
    }
  }
  s.paint();
}
export function crate(s: Sketch, x: number, z: number) {
  const w = 1.4;
  s.rig
    .reset()
    .up(w, w, w, WOOD, x, 0, z)
    .up(w + 0.1, 0.16, w + 0.1, DARK_WOOD, x, w - 0.16, z)
    .up(w + 0.1, 0.16, w + 0.1, DARK_WOOD, x, 0, z);
}
/** A wall to crouch behind. */
export function cover(s: Sketch, x: number, z: number, [w, d, h = 1.3]: [w: number, d: number, h?: number], c: string) {
  s.rig
    .reset()
    .up(w, h, d, c, x, 0, z)
    .up(w + 0.12, 0.14, d + 0.12, C.cream, x, h - 0.02, z);
}
export function tree(s: Sketch, x: number, z: number, size = 1) {
  s.rig
    .reset()
    .up(0.7 * size, 2.4 * size, 0.7 * size, '#8c5a35', x, 0, z)
    .up(3 * size, 1.6 * size, 3 * size, '#3f9148', x, 2 * size, z)
    .up(2.1 * size, 1.3 * size, 2.1 * size, '#4faa52', x, 3.5 * size, z)
    .up(size, 0.8 * size, size, '#66bd5c', x, 4.8 * size, z);
}
export function fence(s: Sketch) {
  const z = -13;
  for (let x = -14; x <= 14; x += 2.5) s.rig.reset().up(0.25, 1.5, 0.25, C.cream, x, 0, z);
  for (const y of [0.5, 1.1]) s.rig.reset().up(28, 0.2, 0.1, C.cream, 0, y, z);
}
/** The scene that the first-person pictures share. */
export function yard(s: Sketch) {
  ground(s);
  fence(s);
  tree(s, -7, -11, 1.4);
  tree(s, 8, -11, 1.2);
}

// ---- Fighters

/** In the Pro's outfit unless `pose` says otherwise. */
export function man(s: Sketch, x: number, y: number, z: number, yaw: number, pose: Partial<Pose>) {
  s.rig.reset().move(x, y, z).ry(yaw);
  fighter(s.rig, { ...POSE, outfit: 1, ...pose });
}
/** The yaw that turns someone at one spot to face another. */
export const facing = (x0: number, z0: number, x1: number, z1: number) => Math.atan2(x0 - x1, z0 - z1);
/** Falling in `paint` from `at` on. */
export const splatted = (t: number, at: number, paint = BLUE): Partial<Pose> =>
  t > at ? { out: Math.min(1.1, t - at), paint } : {};
/** How far a gun has kicked back, firing at each of `times`. */
export const kickAt = (t: number, times: number[]) =>
  Math.max(0, ...times.map(a => (t >= a && t < a + 0.16 ? 1 - (t - a) / 0.16 : 0)));

type Shot = { at: number; from: number[]; to: number[]; c: string; takes?: number };
/** A paintball fired at `at`, which takes a moment to get there. Nothing if it isn't in the air. */
export function shot(s: Sketch, t: number, { at, from, to, c, takes = 0.3 }: Shot) {
  const f = (t - at) / takes;
  if (f <= 0 || f >= 1) return;
  s.rig
    .reset()
    .move(lerp(from[0], to[0], f), lerp(from[1], to[1], f) + Math.sin(f * Math.PI) * 0.15, lerp(from[2], to[2], f))
    .ry(t * 9)
    .box(0.15, 0.15, 0.15, c);
}
/** Paint bursting where a ball landed, for a moment after `at`. */
export function burst(s: Sketch, t: number, at: number, [x, y, z]: number[], c: string) {
  const since = t - at;
  if (since <= 0 || since >= 0.25) return;
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    s.rig.reset().box(0.09, 0.09, 0.09, c, x + Math.cos(a) * since * 2.4, y + Math.sin(a) * since * 2.4, z);
  }
}
/** Dried paint on a wall. */
export function blot(s: Sketch, x: number, y: number, z: number, c: string, seed: number) {
  const size = 0.09;
  const r = chance(seed);
  for (let i = -4; i <= 4; i++) {
    for (let j = -4; j <= 4; j++) {
      if (Math.hypot(i, j) + r() * 1.8 - 0.9 < 3.2)
        s.rig.reset().box(size, size, 0.02, c, x + i * size, y + j * size, z);
    }
  }
}

// ---- Through your own eyes

export const EYE = 1.65;
/** Looks from where the first-person pictures stand. A narrower `view` is zoomed in. */
export const stand = (s: Sketch, view = 62) => s.eye(0, EYE, 6, 0, 0, view);

const HOLD: Hold = {
  c: BLUE,
  outfit: 1,
  ammo: HOPPER,
  reload: -1,
  kick: 0,
  bobX: 0,
  bobY: 0,
  lagX: 0,
  lagY: 0,
  tall: false,
  draw: 0,
  item: RIFLE,
  aim: 0,
};
/** Your own hands, drawn over everything painted so far. */
export function yourHands(s: Sketch, hold: Partial<Hold>) {
  s.paint();
  s.eye(0, 0, 0, 0, 0, 62);
  s.stacked = true;
  s.woods = WOODS;
  hands(s.rig.reset(), { ...HOLD, ...hold });
  s.paint();
}

// ---- Over the field

/** `gap` is how far the crosshair's arms stand from the middle: wider the more a shot can miss. */
export function crosshair(k: Kit, { hit = false, gap = 6 } = {}) {
  const x = W / 2;
  const y = H / 2;
  const arms = (c: string, from: number, to: number, w: number) => {
    k.g.fillStyle = c;
    for (const a of [-to, from]) {
      k.g.fillRect(x + a, y - w / 2, to - from, w);
      k.g.fillRect(x - w / 2, y + a, w, to - from);
    }
  };
  arms(C.navy, gap, gap + 14, 10);
  arms(WHITE, gap + 2.5, gap + 11.5, 5);
  if (!hit) return;
  for (const [i, j] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ])
    k.line(x + i * 20, y + j * 20, x + i * 32, y + j * 32, WHITE, 6);
}
export function ammoBar(k: Kit, n: number) {
  const cells = 20;
  for (let i = 0; i < cells; i++) {
    k.box(26 + i * 17, 500, 13, 34, C.navy);
    k.box(29 + i * 17, 503, 7, 28, i < Math.ceil((n * cells) / HOPPER) ? BLUE : '#ffffff88');
  }
  k.box(374, 494, 66, 46, C.navy);
  k.say(String(n), 407, 518, { size: 3.4, edge: null });
}
type Caption = { x?: number; y?: number; size?: number; color?: string; ink?: string };
/** What the picture is saying, along the bottom unless `y` puts it elsewhere. */
export const caption = (
  k: Kit,
  text: string,
  { x = 500, y = 500, size = 4.4, color = C.navy, ink = WHITE }: Caption = {},
) => k.tag(text, x, y, { size, color, ink });

/** What the pictures show being pressed, on each device. */
const PRESS = {
  fire: { keys: '', pad: 'RT', touch: 'Fire' },
  zoom: { keys: 'F', pad: 'LT', touch: 'Zoom' },
  reload: { keys: 'R', pad: 'X', touch: 'Reload' },
  slosh: { keys: 'X', pad: 'RS', touch: 'Slosh' },
  brush: { keys: 'X', pad: 'R3', touch: 'Brush' },
  crouch: { keys: 'C', pad: 'B', touch: 'Crouch' },
  grenade: { keys: '2', pad: 'LB', touch: 'Grenade' },
  thermal: { keys: '4', pad: 'LB', touch: 'Thermal' },
  light: { keys: 'T', pad: 'Up', touch: 'Light' },
};
type Press = { x: number; y: number; down: boolean; nth?: number };
/**
 * One of those, with its key or the mouse at `x`, `y`. The names of buttons are longer, so they go in a row: `nth` is
 * the place in it.
 */
export function press(k: Kit, what: keyof typeof PRESS, { x, y, down, nth = 0 }: Press) {
  const on = device();
  if (on !== 'keys') k.key(PRESS[what][on], 120 + nth * (on === 'pad' ? 130 : 200), y > 430 ? 490 : 420, down);
  else if (what === 'fire') k.mouse(x, y, down);
  else k.key(PRESS[what].keys, x, y, down);
}
/** A controller's stick, or a thumb dragging on the screen. */
export function stick(k: Kit, x: number, y: number, dx: number, dy: number) {
  k.disc(x, y, 64, '#20283a99');
  k.ring(x, y, 64, WHITE, 5);
  k.disc(x + dx * 34, y + dy * 34, 28, dx || dy ? C.yellow : WHITE);
}
/** Walking forward. */
export function forward(k: Kit, x: number, y: number, down: boolean) {
  if (device() === 'keys') k.key('W', x, y, down);
  else stick(k, x, y - 20, 0, down ? -1 : 0);
}
