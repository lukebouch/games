// Decides what someone watching sees: whoever something is happening to, from behind, from in front or from the ground,
// and from beyond the hoop when a full line comes to it.
import type { Spot } from '../land.ts';

export type Subject = {
  id: number;
  /** How much they carry. */
  n: number;
  /** They are up in the air. */
  on: boolean;
  /** How many seconds they are from the hoop, or Infinity if it isn't where they are going. */
  soon: number;
};
/**
 * How it is seen: from behind, from in front, from the ground as they go by, or from beyond the hoop as they come
 * through it.
 */
export type Shot = 'chase' | 'front' | 'ground' | 'hoop';
/** Seconds a shot lasts at least, and at most. */
const LEAST = 3.5;
export const MOST = 10;
/** The hoop is shown for a line of so many that is so many seconds from it, and for a while after it is through. */
const MANY = 5;
const SOON = 3.4;
const LINGER = 1.3;
/** By turns, so that no two shots after each other are alike. */
const TURNS: readonly Shot[] = ['chase', 'front', 'ground'];

type Flying = { x: number; y: number; z: number; yaw: number; pitch: number; v: number };
/** How many seconds from the hoop someone is, if they are flying at it. */
export function reaching({ yaw, pitch, v, ...from }: Flying, hoop: Spot) {
  const x = hoop.x - from.x;
  const y = hoop.y - from.y;
  const z = hoop.z - from.z;
  const far = Math.hypot(x, y, z);
  const straight = (Math.sin(pitch) * y - (Math.sin(yaw) * x + Math.cos(yaw) * z) * Math.cos(pitch)) / (far || 1);
  return far < 12 || straight > 0.85 ? far / Math.max(20, v) : Infinity;
}
/** Whoever is up and is worth most, the first of them if several are. */
function best(all: readonly Subject[], worth: (s: Subject) => number) {
  let first: Subject | undefined;
  for (const s of all) {
    if (s.on && (!first || worth(s) > worth(first))) first = s;
  }
  return first;
}
const carried = (s: Subject) => s.n;

export class Director {
  /** Whether it chooses, rather than the viewer. */
  auto = true;
  who = 0;
  shot: Shot = 'chase';
  private now = 0;
  /** When this shot began. */
  private since = 0;
  /** Who something has happened to. */
  private news = 0;
  /** How many shots there have been. */
  private turn = 0;
  /** Which hoop is shown, and when they were last still on their way to it. */
  private spot: Spot | null = null;
  private coming = 0;
  /** Watching them come through the hoop. */
  get hoop() {
    return this.shot === 'hoop';
  }
  /** Something happened to them. */
  happened(id: number) {
    this.news = id;
  }
  /**
   * The shot it chose can't be had. If it had only just begun, it is from behind instead, and otherwise it is time for
   * another.
   */
  lost() {
    if (this.now - this.since < LEAST) this.shot = 'chase';
    else if (this.shot !== 'chase') this.since = -Infinity;
  }
  /** The next or last of everyone, from now on. */
  step(all: readonly Subject[], by: number) {
    this.auto = false;
    this.shot = 'chase';
    if (!all.length) return;
    const at = all.findIndex(s => s.id === this.who);
    this.who = all[(Math.max(0, at) + by + all.length) % all.length].id;
  }
  free() {
    this.auto = true;
    this.since = -Infinity;
  }
  /** Call every frame. True if this is a new shot. */
  watch(all: readonly Subject[], hoop: Spot, now: number): boolean {
    const { who, shot } = this;
    this.now = now;
    const age = now - this.since;
    if (!all.some(s => s.id === who)) {
      this.cut(best(all, carried)?.id ?? all[0]?.id ?? 0, hoop);
      if (!this.auto) this.shot = 'chase';
    }
    if (this.auto) this.choose(all, hoop, age);
    else this.news = 0;
    return this.who !== who || this.shot !== shot;
  }
  private cut(who: number, hoop: Spot, shot: Shot = TURNS[this.turn++ % TURNS.length]) {
    this.who = who;
    this.shot = shot;
    this.since = this.coming = this.now;
    this.spot = hoop;
  }
  /** `age` is how long the shot before has been on. */
  private choose(all: readonly Subject[], hoop: Spot, age: number) {
    const { news } = this;
    const next = best(
      all.filter(s => s.soon < SOON && s.n >= MANY),
      carried,
    );
    if (this.throughHoop(all, hoop)) return;
    if (age > LEAST) this.news = 0;
    if (news && age > LEAST && all.some(s => s.id === news)) this.cut(news, hoop);
    else if (!this.hoop && age > LEAST && next) this.cut(next.id, hoop, 'hoop');
    else if (this.hoop || age > MOST) {
      // Somebody else, unless there is hardly anything to see of them.
      const { who } = this;
      this.cut(best(all, s => s.n + (s.id === who ? -6 : 0))?.id ?? who, hoop);
    }
  }
  /** They are seen through the hoop whatever else happens, and for a moment after. */
  private throughHoop(all: readonly Subject[], hoop: Spot) {
    if (!this.hoop) return false;
    const seen = all.find(s => s.id === this.who);
    if (seen?.on && seen.soon < SOON * 1.5 && this.spot === hoop) this.coming = this.now;
    return this.now - this.coming < LINGER;
  }
}
