// What the music goes by, bar by bar, from what a player's ears are among: which district has it, how much of it there
// is, and what is going on. Nothing here turns quickly, so that walking along a border, or bobbing in and out of the
// water, doesn't.
import { clamp } from '../../../kit/math.ts';
import type { Moment } from './moments.ts';
import { FADE, distance, districtAt, nearness, type District, type Region } from './regions.ts';
import { CALM, type Scene } from './score.ts';

/**
 * Where the ears are, what has been asked for (moments.ts), how close the ring is, how many shots are about them, how
 * near somebody is playing the tune, how dark it is and how hard it snows, all from 0 to 1.
 */
export type Now = {
  regions?: readonly Region[];
  x: number;
  z: number;
  moment: { moment: Moment; level: number } | null;
  ring: number;
  fight: number;
  guest?: number;
  dark?: number;
  snow?: number;
};
/** Bars a district keeps the music at the least, unless they have gone well clear of it. */
const STAY = 4;
/**
 * How much more or less of a district's music there may be from one bar to the next, and how much there is of it in the
 * bar it takes over.
 */
const EASE = 0.35;
const ENTER = 0.5;
/** Bars that a turn waits for the instruments it needs. After that it goes ahead without those that are missing. */
export const PATIENCE = 4;
/** Bars of something else after which they are met with the district's tune again, as if they had just come. */
const AWAY = 4;

export class Conductor {
  private last: Scene | null = null;
  private waited = 0;
  /**
   * What to play in bar `n`, asked once for each, in order. `ready` is whether every instrument something needs has
   * come.
   */
  next(n: number, now: Now, ready: (s: Scene) => boolean = () => true): Scene {
    const was = this.last;
    const want = this.turn(n, now, was);
    if (was && (want.at !== was.at || want.moment !== was.moment) && !ready(want) && ++this.waited <= PATIENCE)
      return (this.last = { ...was, ring: want.ring, fight: want.fight, guest: want.guest });
    this.waited = 0;
    return (this.last = want);
  }
  private turn(n: number, now: Now, was: Scene | null): Scene {
    const { x, z, regions, ring, fight, guest = 0, dark = 0, snow = 0 } = now;
    const moment = now.moment?.moment ?? null;
    const level = now.moment?.level ?? 0;
    if (!was) {
      const at = districtAt(x, z, null, regions);
      return {
        ...CALM,
        at,
        near: nearness(at, x, z, regions),
        since: n,
        moment,
        level,
        began: n,
        ring,
        fight,
        guest,
        dark,
        snow,
      };
    }
    let { at, near, since } = was;
    const to = districtAt(x, z, at, regions);
    const back = !!was.moment && !moment && n - was.began >= AWAY;
    if (to !== at && (n - since >= STAY || moment || back || distance(at, x, z, regions) > FADE)) {
      at = to;
      near = Math.min(ENTER, nearness(at, x, z, regions));
      since = n;
    } else {
      near = clamp(nearness(at, x, z, regions), near - EASE, near + EASE);
    }
    if (back) since = n;
    return {
      at,
      near,
      since,
      moment,
      level: moment && moment === was.moment ? was.level + (level - was.level) * 0.6 : level,
      began: moment === was.moment ? was.began : n,
      ring,
      fight,
      guest,
      dark,
      snow,
    };
  }
}
/** For the instruments to have ready: the districts someone could soon be in, the nearest first. */
export const soon = (x: number, z: number, all: readonly District[], within: number, regions?: readonly Region[]) =>
  all
    .map(at => ({ at, d: distance(at, x, z, regions) }))
    .filter(q => q.d < within)
    .sort((a, b) => a.d - b.d)
    .map(q => q.at);
