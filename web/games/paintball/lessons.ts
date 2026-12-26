// What a new player is told as they play, one short prompt at a time, each until they have done it. No page is needed
// here, so it can be tested.
import * as G from './rules.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import { baseAt, sees, type World } from '../../engine/world.ts';
import type { Device } from '../../kit/input/device.ts';

/** In the order they are asked. The first three only come up when they matter, so they go ahead of the basics. */
export const LESSONS = ['hill', 'sentry', 'grenade', 'move', 'fire', 'reload', 'zoom', 'climb'] as const;
export type Lesson = (typeof LESSONS)[number];
export type Climbable = 'wall' | 'ladder';
/** Checks what was stored: any lessons in it that there still are. */
export const lessonsIn = (v: unknown): Lesson[] | undefined =>
  Array.isArray(v) ? LESSONS.filter(l => v.includes(l)) : undefined;

/** How things are for someone who is playing and could do as they are told. */
export type Now = {
  gun: G.Gun;
  item: G.Item;
  ammo: number;
  hopper: number;
  reload: number;
  /** In a base, which no paint leaves. */
  safe: boolean;
  /** They are being told how to change their gun, which only moving is worth interrupting. */
  choosing: boolean;
  grenades: number;
  sentries: number;
  /** A sentry would stand where they are looking. */
  room: boolean;
  /** What they could climb right in front of them. */
  near: Climbable | null;
  /** On the hill, and whether someone else is too. */
  onHill: boolean;
  contested: boolean;
};

/** Ticks of moving, and of going up, that show they can: more than a nudge or a hop onto a box. */
const MOVED = 20;
const CLIMBED = 20;
/**
 * Seconds one is up before another that applies gets a turn, the hill's is up before it has been read, and between one
 * done and the next.
 */
const TURN = 12;
const READ = 6;
const REST = 0.8;

export class Lessons {
  private done: Set<Lesson>;
  private save: (done: Lesson[]) => void;
  private shown = new Map<Lesson, number>();
  private up: Lesson | null = null;
  private at = 0;
  private rest = 0;
  private cleared = false;
  private moved = 0;
  private climbed = 0;
  constructor(done: Iterable<Lesson>, save: (done: Lesson[]) => void) {
    this.done = new Set(done);
    this.save = save;
  }

  has(l: Lesson) {
    return this.done.has(l);
  }
  /** They have done it, whether or not they were asked. */
  did(l: Lesson) {
    if (this.done.has(l)) return;
    this.done.add(l);
    if (this.up === l) this.cleared = true;
    this.save([...this.done]);
  }
  /**
   * Looks at one tick of play, after it: what was held, how it left them, whether a ball left their gun, and whether
   * they were already reloading.
   */
  watch(k: K.Control, m: P.Body & P.Weapon, fired: boolean, loading: boolean) {
    if ((k.side || k.fwd) && !m.ride && Math.hypot(m.vx, m.vz) > 1 && ++this.moved >= MOVED) this.did('move');
    if (fired) this.did('fire');
    // An empty hopper refills by itself, which teaches nothing.
    if (k.b & K.RELOAD && m.reload && !loading && !fired) this.did('reload');
    if (k.b & K.ZOOM && P.isGun(K.itemOf(k)) && m.gun !== G.RPG && !m.reload && !m.down) this.did('zoom');
    if (m.climb && m.vy > 0) {
      if (++this.climbed >= CLIMBED) this.did('climb');
    } else if (m.ground) this.climbed = 0;
  }
  private applies(l: Lesson, s: Now): boolean {
    if (s.choosing) return l === 'move';
    const armed = P.isGun(s.item) && !s.reload;
    switch (l) {
      case 'hill':
        return s.onHill && s.contested;
      case 'sentry':
        return s.sentries > 0 && s.room && !s.safe;
      case 'grenade':
        return s.grenades > 0 && !s.safe;
      case 'move':
        return true;
      case 'fire':
        return armed && s.ammo > 0 && !s.safe;
      case 'reload':
        return armed && s.ammo < s.hopper;
      case 'zoom':
        return armed && s.gun !== G.RPG;
      case 'climb':
        return !!s.near;
    }
  }
  /** What to say at `time`, in seconds, or null for nothing. `s` is null while they can't be told anything. */
  ask(s: Now | null, d: Device, time: number): string | null {
    const was = this.up;
    const dt = Math.min(0.25, Math.max(0, time - this.at));
    this.at = time;
    this.up = null;
    if (was) this.shown.set(was, (this.shown.get(was) ?? 0) + dt);
    if (this.cleared) {
      this.cleared = false;
      this.rest = time + REST;
    }
    if (!s) return null;
    // There is nothing to press for the hill: it is done once they have won it back, or had time to read it.
    const read = this.shown.get('hill') ?? 0;
    if (read >= READ || (read && s.onHill && !s.contested)) {
      this.did('hill');
      this.cleared = false;
    }
    if (time < this.rest) return null;
    let turns = Infinity;
    for (const l of LESSONS) {
      if (this.done.has(l) || !this.applies(l, s)) continue;
      const n = Math.floor((this.shown.get(l) ?? 0) / TURN);
      if (n < turns) {
        turns = n;
        this.up = l;
      }
    }
    return this.up && words(this.up, s, d);
  }
}

/** What to press for each, by the names the controls have in the menu and on the screen. */
export function words(l: Lesson, s: Now, d: Device): string {
  const by = (keys: string, pad: string, touch: string) => ({ keys, pad, touch })[d];
  const key = (i: G.Item) => G.slotOf(i);
  switch (l) {
    case 'hill':
      return `Hill contested! Splat them to claim it`;
    case 'sentry':
      return s.item === G.SENTRY
        ? by('Click to place your sentry', 'Press RT to place your sentry', 'Tap Place to put down your sentry')
        : by(
            `Press ${key(G.SENTRY)}, then click to place your sentry`,
            'LB to your sentry, then RT to place it',
            'Tap Sentry, then Place',
          );
    case 'grenade':
      return s.item === G.GRENADE
        ? by(`Click to throw your grenade`, `Press RT to throw your grenade`, `Tap Throw to throw your grenade`)
        : by(
            `Press ${key(G.GRENADE)}, then click to throw your grenade`,
            `LB to your grenade, then RT to throw it`,
            `Tap Grenade, then Throw`,
          );
    case 'move':
      return by(
        'W A S D to move, mouse to look',
        'Left stick to move, right stick to look',
        'Drag on the left to move, right to look',
      );
    case 'fire':
      return s.gun === G.RPG
        ? by(
            'Click for the map, aim, then click to fire',
            'RT for the map, aim, then RT to fire',
            'Tap Map, drag to aim, then fire',
          )
        : by('Click to fire', 'Press RT to fire', 'Tap a crosshair button to fire');
    case 'reload':
      return by('Press R to reload', 'Press X to reload', 'Tap the round arrow to reload');
    case 'zoom':
      return by('Hold right click to zoom in', 'Hold LT to zoom in', 'Tap Zoom to zoom in');
    case 'climb':
      return s.near === 'ladder'
        ? by('Hold W to climb the ladder', 'Push forward to climb the ladder', 'Drag up to climb the ladder')
        : by('Hold W and Space to climb', 'Push forward and hold A to climb', 'Drag up and hold Jump to climb');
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
export function climbable(w: World, b: P.Body, yaw: number): Climbable | null {
  if (!b.ground || b.ride) return null;
  const { x, y, z } = b;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const eye = P.eyeOf(b);
  for (const l of w.ladders) {
    const cx = (l.x0 + l.x1) / 2;
    const cz = (l.z0 + l.z1) / 2;
    if (
      y + 1 > l.y0 &&
      y + 1 < l.y1 &&
      fx * l.nx + fz * l.nz < -0.5 &&
      Math.hypot(cx - x, cz - z) < LADDER_NEAR &&
      sees(w, x, eye, z, cx, eye, cz)
    )
      return 'ladder';
  }
  if (b.crouch || w.sheer) return null;
  const spot = (d: number, up: number) => P.fits(w, x + fx * d, y + up, z + fz * d);
  const over = G.JUMP_UP + 0.05;
  let d = 0.1;
  while (spot(d, over)) {
    if ((d += 0.1) > WALL_NEAR) return null;
  }
  const px = x + fx * (d + 0.4);
  const pz = z + fz * (d + 0.4);
  if (Math.abs(px) > w.w / 2 - G.EDGE || Math.abs(pz) > w.d / 2 - G.EDGE) return null;
  for (let up = over; up <= WALL_HIGH; up += 0.25) {
    if (!spot(d - 0.1, up)) return null;
    if (spot(d + 0.4, up)) return baseAt(w, px, y + up, pz) ? null : 'wall';
  }
  return null;
}
