// Decides what someone watching sees: whoever something is happening to, from behind, from in front or from the ground,
// and from beyond the hoop when a full line comes to it.
import * as land from '../land.ts';

/**
 * `n` is how much they carry, and `soon` how many seconds they are from the hoop, or Infinity if it isn't where they
 * are going.
 */
export type Subject = { id: number; n: number; on: boolean; soon: number };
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
/** How many seconds from the hoop someone is, if they are flying at it. */
export function reaching(d: { x: number; y: number; z: number; yaw: number; pitch: number; v: number }, h: land.Spot) {
  const x = h.x - d.x;
  const y = h.y - d.y;
  const z = h.z - d.z;
  const far = Math.hypot(x, y, z);
  const at = (Math.sin(d.pitch) * y - (Math.sin(d.yaw) * x + Math.cos(d.yaw) * z) * Math.cos(d.pitch)) / (far || 1);
  return far < 12 || at > 0.85 ? far / Math.max(20, d.v) : Infinity;
}
export class Director {
  /** Whether it chooses, rather than the viewer. */
  auto = true;
  who = 0;
  shot: Shot = 'chase';
  private since = 0;
  private news = 0;
  private turn = 0;
  private now = 0;
  private spot: land.Spot | null = null;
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
    if (all.length)
      this.who =
        all[
          (Math.max(
            0,
            all.findIndex(s => s.id === this.who),
          ) +
            by +
            all.length) %
            all.length
        ].id;
  }
  free() {
    this.auto = true;
    this.since = -Infinity;
  }
  /** Call every frame. True if this is a new shot. */
  watch(all: readonly Subject[], hoop: land.Spot, now: number): boolean {
    const here = (id: number) => all.some(s => s.id === id);
    const best = (f: (s: Subject) => number, from = all) =>
      from.reduce<Subject | undefined>((a, b) => (b.on && (!a || f(b) > f(a)) ? b : a), undefined);
    const was = `${this.who} ${this.shot}`;
    const age = now - this.since;
    const cut = (who: number, at = false) => {
      this.who = who;
      this.shot = at ? 'hoop' : TURNS[this.turn++ % TURNS.length];
      this.since = this.coming = now;
      this.spot = hoop;
    };
    this.now = now;
    if (!here(this.who)) {
      cut(best(s => s.n)?.id ?? all[0]?.id ?? 0);
      if (!this.auto) this.shot = 'chase';
    }
    if (!this.auto) {
      this.news = 0;
      return was !== `${this.who} ${this.shot}`;
    }
    const next = best(
      s => s.n,
      all.filter(s => s.soon < SOON && s.n >= MANY),
    );
    const seen = this.hoop ? all.find(s => s.id === this.who) : undefined;
    if (seen?.on && seen.soon < SOON * 1.5 && this.spot === hoop) this.coming = now;
    // Whatever else happens, they are seen through the hoop.
    if (this.hoop && now - this.coming < LINGER) return was !== `${this.who} ${this.shot}`;
    if (this.news && here(this.news) && age > LEAST) cut(this.news);
    else if (!this.hoop && age > LEAST && next) cut(next.id, true);
    else if (this.hoop || age > MOST) cut(best(s => s.n + (s.id === this.who ? -6 : 0))?.id ?? this.who);
    if (age > LEAST) this.news = 0;
    return was !== `${this.who} ${this.shot}`;
  }
}
