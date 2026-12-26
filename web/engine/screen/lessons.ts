// What a new player is told as they play, one short prompt at a time, each until they have done it. No page is needed
// here, so it can be tested.
import { EDGE, JUMP_UP } from '../numbers.ts';
import { baseAt, sees, type World } from '../world.ts';
import { eyeOf, fits, type Body } from '../body.ts';
import type { Control } from '../control.ts';
import type { Device } from '../../kit/input/device.ts';
import { RELOAD, ZOOM } from './bits.ts';

/** What there is to learn wherever there are guns. */
export type Basic = 'move' | 'fire' | 'reload' | 'zoom' | 'climb';
export type Climbable = 'wall' | 'ladder';

/** Ticks of moving, and of going up, that show they can: more than a nudge or a hop onto a box. */
const MOVED = 20;
const CLIMBED = 20;
/** Seconds one is up before another that applies gets a turn, and between one done and the next. */
const TURN = 12;
const REST = 0.8;

/** Teaches `L`, going by how things are `Now` for someone who is playing and could do as they are told. */
export abstract class Lessons<L extends string, Now> {
  /** In the order they are asked. */
  protected abstract readonly order: readonly (L | Basic)[];
  /** How many turns each gets before it is given up on. */
  protected readonly turns: number = Infinity;
  private done: Set<L | Basic>;
  private save: (done: (L | Basic)[]) => void;
  private shown = new Map<L | Basic, number>();
  private up: L | Basic | null = null;
  private at = 0;
  private rest = 0;
  private cleared = false;
  private moved = 0;
  private climbed = 0;
  constructor(done: Iterable<L | Basic>, save: (done: (L | Basic)[]) => void) {
    this.done = new Set(done);
    this.save = save;
  }

  /** Whether it could be done as things are. */
  protected abstract applies(l: L | Basic, now: Now): boolean;
  protected abstract words(l: L | Basic, now: Now, d: Device): string;
  /** Has a look at how things are, for what is learned by more than pressing something. */
  protected look(_now: Now) {}

  has(l: L | Basic) {
    return this.done.has(l);
  }
  /** They have done it, whether or not they were asked. */
  did(l: L | Basic) {
    if (this.done.has(l)) return;
    this.done.add(l);
    if (this.up === l) this.cleared = true;
    this.save([...this.done]);
  }
  /** How many seconds it has been up. */
  protected read(l: L | Basic) {
    return this.shown.get(l) ?? 0;
  }
  /**
   * Looks at one tick of play, after it: what was held, how it left them, whether a ball left their gun, whether they
   * were already reloading, and whether they hold a gun that can be looked down.
   */
  protected practise(
    k: Control,
    m: Body & { reload: number },
    { fired, loading, sights }: { fired: boolean; loading: boolean; sights: boolean },
  ) {
    if ((k.side || k.fwd) && !m.ride && Math.hypot(m.vx, m.vz) > 1 && ++this.moved >= MOVED) this.did('move');
    if (fired) this.did('fire');
    // An empty hopper refills by itself, which teaches nothing.
    if (k.b & RELOAD && m.reload && !loading && !fired) this.did('reload');
    if (k.b & ZOOM && sights && !m.reload) this.did('zoom');
    if (m.climb && m.vy > 0) {
      if (++this.climbed >= CLIMBED) this.did('climb');
    } else if (m.ground) this.climbed = 0;
  }
  /** What to say at `time`, in seconds, or null for nothing. `now` is null while they can't be told anything. */
  ask(now: Now | null, d: Device, time: number): string | null {
    const was = this.up;
    const dt = Math.min(0.25, Math.max(0, time - this.at));
    this.at = time;
    this.up = null;
    if (was) this.shown.set(was, this.read(was) + dt);
    if (this.cleared) {
      this.cleared = false;
      this.rest = time + REST;
    }
    if (!now) return null;
    this.look(now);
    if (time < this.rest) return null;
    this.up = this.next(now);
    return this.up && this.words(this.up, now, d);
  }
  /** The one that applies and has had the fewest turns. */
  private next(now: Now) {
    let next: L | Basic | null = null;
    let fewest = this.turns;
    for (const l of this.order) {
      if (this.done.has(l) || !this.applies(l, now)) continue;
      const turns = Math.floor(this.read(l) / TURN);
      if (turns < fewest) {
        fewest = turns;
        next = l;
      }
    }
    return next;
  }
}

/** `keys`, `pad` or `touch`, for what they play with. */
export const byDevice = (d: Device, keys: string, pad: string, touch: string) => ({ keys, pad, touch })[d];

/**
 * What to press for each, by the names the controls have in the menu and on the screen. `mapped` is that their gun
 * fires from the map, and `near` is what they could climb.
 */
export function basicWords(l: Basic, d: Device, mapped: boolean, near: Climbable | null): string {
  switch (l) {
    case 'move':
      return byDevice(
        d,
        'W A S D to move, mouse to look',
        'Left stick to move, right stick to look',
        'Drag on the left to move, right to look',
      );
    case 'fire':
      return mapped
        ? byDevice(
            d,
            'Click for the map, aim, then click to fire',
            'RT for the map, aim, then RT to fire',
            'Tap Map, drag to aim, then fire',
          )
        : byDevice(d, 'Click to fire', 'Press RT to fire', 'Tap a crosshair button to fire');
    case 'reload':
      return byDevice(d, 'Press R to reload', 'Press X to reload', 'Tap the round arrow to reload');
    case 'zoom':
      return byDevice(d, 'Hold right click to zoom in', 'Hold LT to zoom in', 'Tap Zoom to zoom in');
    case 'climb':
      return near === 'ladder'
        ? byDevice(d, 'Hold W to climb the ladder', 'Push forward to climb the ladder', 'Drag up to climb the ladder')
        : byDevice(
            d,
            'Hold W and Space to climb',
            'Push forward and hold A to climb',
            'Drag up and hold Jump to climb',
          );
  }
}

/** How far off a ladder or a wall is close by, and how high a wall is still worth climbing, in metres. */
const LADDER_NEAR = 2;
const WALL_NEAR = 1.2;
const WALL_HIGH = 8;
/**
 * What someone standing here could climb in front of them: a ladder, or something too tall to jump onto with room on
 * top.
 */
export function climbable(w: World, b: Body, yaw: number): Climbable | null {
  if (!b.ground || b.ride) return null;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  if (ladderAhead(w, b, fx, fz)) return 'ladder';
  return !b.crouch && !w.sheer && wallAhead(w, b, fx, fz) ? 'wall' : null;
}
function ladderAhead(w: World, b: Body, fx: number, fz: number) {
  const { x, y, z } = b;
  const eye = eyeOf(b);
  return w.ladders.some(l => {
    const cx = (l.x0 + l.x1) / 2;
    const cz = (l.z0 + l.z1) / 2;
    return (
      y + 1 > l.y0 &&
      y + 1 < l.y1 &&
      fx * l.nx + fz * l.nz < -0.5 &&
      Math.hypot(cx - x, cz - z) < LADDER_NEAR &&
      sees(w, x, eye, z, cx, eye, cz)
    );
  });
}
function wallAhead(w: World, { x, y, z }: Body, fx: number, fz: number) {
  const room = (d: number, up: number) => fits(w, x + fx * d, y + up, z + fz * d);
  const over = JUMP_UP + 0.05;
  let d = 0.1;
  while (room(d, over)) {
    if ((d += 0.1) > WALL_NEAR) return false;
  }
  const px = x + fx * (d + 0.4);
  const pz = z + fz * (d + 0.4);
  if (Math.abs(px) > w.w / 2 - EDGE || Math.abs(pz) > w.d / 2 - EDGE) return false;
  for (let up = over; up <= WALL_HIGH; up += 0.25) {
    if (!room(d - 0.1, up)) return false;
    if (room(d + 0.4, up)) return !baseAt(w, px, y + up, pz);
  }
  return false;
}
