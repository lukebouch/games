// Laundry on its way somewhere by itself: from where it hung or fell to someone's line, and from a line into the hoop.
import * as land from '../land.ts';
import type { Plane, Vec } from '../rules.ts';
import type { Drawn } from '../flying/drawn.ts';
import type { Colors } from './colors.ts';
import type { Washing } from './washing.ts';
import { clamp, lerp } from '../../../kit/math.ts';

type Point = { x: number; y: number; z: number };
/** What is near the camera shrinks away between these two, so that it is never across the view. */
export const HIDE = [7, 13] as const;
/** Smaller than this there is nothing to see. */
const SPECK = 0.02;
/**
 * How much of something shows, which is none right in front of the camera. `keen` is how much sooner it goes than
 * laundry on a line.
 */
const clear = (cam: Point, x: number, y: number, z: number, keen = 1) =>
  clamp((Math.hypot(x - cam.x, y - cam.y, z - cam.z) - HIDE[0] * keen) / ((HIDE[1] - HIDE[0]) * keen), 0, 1);

/** Lets go of what has been going on for longer than it lasts, in place, as this is every frame. */
export function age(all: { age: number; wait?: number }[], dt: number, life: number) {
  let kept = 0;
  for (const one of all) {
    if ((one.age += dt) < life + (one.wait ?? 0)) all[kept++] = one;
  }
  all.length = kept;
}

/** On its way to piece `i` of someone's line, or -1 until it is known which. */
type Whisk = { id: number; i: number; from: Vec; age: number };
/** How long it takes. */
const WHISK = 0.42;
/** What has just been taken or caught. */
export class Whisks {
  private all: Whisk[] = [];
  private cam: Point;
  private washing: Washing;
  private colors: Colors;
  constructor(cam: Point, washing: Washing, colors: Colors) {
    this.cam = cam;
    this.washing = washing;
    this.colors = colors;
  }
  add(id: number, from: Vec) {
    this.all.push({ id, i: -1, from, age: 0 });
  }
  /** The newest are the last on the line. */
  settle(players: readonly Plane[]) {
    const { all } = this;
    for (const p of players) {
      let n = p.kinds.length;
      for (let i = all.length - 1; i >= 0; i--) {
        if (all[i].id === p.id && all[i].i < 0) all[i].i = Math.max(0, --n);
      }
    }
  }
  /** Which color a piece on a line is, or -1 while it is still on its way there. */
  readonly dress = (id: number, i: number, kind: number) => {
    for (const whisk of this.all) {
      if (whisk.id === id && whisk.i === i) return -1;
    }
    return this.colors.worn(id, i, kind);
  };
  age(dt: number) {
    age(this.all, dt, WHISK);
  }
  /** Those going to one line. `spin` is 0 where nothing should whirl. */
  draw(id: number, { hang }: Drawn, kinds: string, spin: number) {
    for (const whisk of this.all) {
      if (whisk.id === id && whisk.i >= 0 && whisk.i < kinds.length) this.one(whisk, hang, +kinds[whisk.i], spin);
    }
  }
  /** Snatched to the front of the line, and then down it to its place. */
  private one({ id, i, from, age }: Whisk, hang: number[], kind: number, spin: number) {
    const { cam } = this;
    const u = age / WHISK;
    const there = 1 - (1 - Math.min(1, u * 1.5)) ** 2;
    const along = lerp(Math.min(i, 1), i, clamp((u - 0.45) / 0.55, 0, 1) ** 2);
    const a = 3 + Math.floor(along) * 3;
    const b = Math.min(3 + i * 3, a + 3);
    const between = along % 1;
    const x = lerp(from[0], lerp(hang[a], hang[b], between), there);
    const y = lerp(from[1], lerp(hang[a + 1], hang[b + 1], between), there) + Math.sin(there * Math.PI) * 1.6;
    const z = lerp(from[2], lerp(hang[a + 2], hang[b + 2], between), there);
    const shows = clear(cam, x, y, z);
    if (shows <= SPECK) return;
    this.washing.laundry({
      kind,
      x,
      y,
      z,
      yaw: Math.atan2(cam.x - x, cam.z - z) + (1 - u) * 7 * spin,
      roll: Math.sin(u * Math.PI) * 1.3 * spin,
      size: lerp(2.6, 1.5, u) * shows,
      seed: this.colors.worn(id, i, kind),
      blow: -1.6 * (1 - u) - 0.5,
      held: true,
    });
  }
}

/**
 * On its way into the hoop, the `i`th of a delivery. `by` is whose it was, if they are seen from behind: it goes on
 * ahead through the hoop with them, `from` being from their plane, as whoever is that near is past the hoop before it
 * could get there.
 */
type Poured = {
  i: number;
  wait: number;
  from: Vec;
  kind: number;
  seed: number;
  age: number;
  to: land.Spot;
  by: number | null;
};
/** How long each takes. */
const POUR = 0.55;
/** How far ahead of the plane it goes, and how wide round it, or round the way to the hoop if nobody is followed. */
const AHEAD = 17;
const ROUND = 7.5;
const ROUND_HOOP = 4.5;
/** What has just been delivered. */
export class Pour {
  private all: Poured[] = [];
  private cam: Point;
  private washing: Washing;
  private colors: Colors;
  constructor(cam: Point, washing: Washing, colors: Colors) {
    this.cam = cam;
    this.washing = washing;
    this.colors = colors;
  }
  /** `n` pieces off the line of `plane`, which had `kinds` on it, to the hoop at `to`. `followed` if seen from behind. */
  add(id: number, plane: Drawn, kinds: string, n: number, to: land.Spot, followed: boolean) {
    const { hang } = plane;
    const gap = Math.min(0.035, 0.5 / n);
    const [ox, oy, oz] = followed ? [plane.x, plane.y, plane.z] : [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const kind = +(kinds[i] ?? i % land.KINDS);
      const at = 3 + i * 3;
      this.all.push({
        i,
        wait: i * gap,
        from: [(hang[at] ?? plane.x) - ox, (hang[at + 1] ?? plane.y) - oy, (hang[at + 2] ?? plane.z) - oz],
        kind,
        seed: this.colors.worn(id, i, kind),
        age: 0,
        to,
        by: followed ? id : null,
      });
    }
  }
  /** Every frame. `spin` is 0 where nothing should whirl. */
  draw(now: number, dt: number, planes: ReadonlyMap<number, Drawn>, spin: number) {
    age(this.all, dt, POUR);
    for (const poured of this.all) {
      if (poured.by === null) this.one(poured, null, now, spin);
      else {
        const plane = planes.get(poured.by);
        if (plane?.on) this.one(poured, plane, now, spin);
      }
    }
  }
  /**
   * In a spiral, along with the plane that brought it to a place ahead of that, or if nobody did, to the middle of the
   * hoop. Without the spiral it goes under the wing, not through it.
   */
  private one({ i, wait, from, kind, seed, age, to }: Poured, plane: Drawn | null, now: number, spin: number) {
    const u = clamp((age - wait) / POUR, 0, 1);
    const there = u * u * (3 - 2 * u);
    const turn = i * 0.9 + u * 7;
    const round = Math.sin(u * Math.PI) * (plane ? ROUND : ROUND_HOOP) * spin;
    const yaw = plane?.yaw ?? to.yaw;
    const ox = plane?.x ?? 0;
    const oy = plane?.y ?? 0;
    const oz = plane?.z ?? 0;
    const under = spin ? 0 : -4;
    const up = plane ? under : 2;
    const toX = plane ? ox - Math.sin(yaw) * AHEAD : to.x;
    const toZ = plane ? oz - Math.cos(yaw) * AHEAD : to.z;
    const x = lerp(ox + from[0], toX, there) + Math.cos(turn) * round * Math.cos(yaw);
    const y = lerp(oy + from[1], plane ? oy : to.y, there) + Math.sin(u * Math.PI) * up + Math.sin(turn) * round;
    const z = lerp(oz + from[2], toZ, there) - Math.cos(turn) * round * Math.sin(yaw);
    const shows = clear(this.cam, x, y, z, plane ? 1.2 : 1.9);
    if (shows <= SPECK) return;
    this.washing.laundry({
      kind,
      x,
      y,
      z,
      yaw: now * 6 * spin + i,
      roll: u * 5 * spin,
      size: (1.5 + Math.sin(u * Math.PI) * 0.7) * (1 - u ** 4) * shows,
      seed,
      blow: 0.6,
    });
  }
}
