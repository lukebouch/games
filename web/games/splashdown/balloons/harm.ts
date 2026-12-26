// What happens to a balloon: paint and blasts, lightning and geysers, others that come too near, and a twister.
import { TICK } from '../../../shared/protocol.ts';
import type { Host, Spot } from '../parts.ts';
import { gushAt, ridesOf } from '../rides/lines.ts';
import { boltAt } from '../skies/bolt.ts';
import { dayAt, type Told as Sky } from '../skies/today.ts';
import type { Crew } from './crew.ts';
import type { One } from './one.ts';
import { MIDDLE, REACH } from './shape.ts';
import { cellAt } from './told.ts';
import { GUSTY } from './wind.ts';

/**
 * The most holes that count, how many a blast makes and how many a twister, and how near a bolt has to come down to
 * one, in metres.
 */
const HOLES = 30;
const BLAST = 5;
const RIPS = 6;
const BOLT = 7;
/** How many places on the cloth a hole may be. */
const CELLS = 512;
/** How far off two keep each other, in metres, and how far off the Thunderbird's wings are felt. */
const APART = REACH * 2 + 0.6;
const WINGS = 24;
/**
 * What it needs to know of a legend: whether it flies, where it is, and where its lightning strikes, as
 * wildlife/legend.ts has it.
 */
export type Bird = { k: { leaves: string }; at: Spot; gone: boolean; marks: readonly number[] };
/** What the harm of a match is done by. */
type Weather = { sky: Sky['sky']; bird?: Bird };

export class Harm {
  private readonly host: Host;
  private readonly crew: Crew;
  private readonly all: readonly One[];
  private readonly weather: Weather;
  private readonly geysers;
  private readonly gush = { warn: 0, up: 0, since: 0 };
  constructor(host: Host, crew: Crew, all: readonly One[], weather: Weather) {
    this.host = host;
    this.crew = crew;
    this.all = all;
    this.weather = weather;
    this.geysers = ridesOf(host.world).geysers;
  }
  /** Puts a hole in it, at a place on its cloth, by whom, or by nobody. */
  tear(c: One, by: number, cell: number) {
    c.torn.push(cell, by);
    if (c.torn.length > HOLES * 2) c.torn = c.torn.slice(-HOLES * 2);
    // Told to browsers as it is, so replaced and not changed.
    c.torn = [...c.torn];
    this.crew.put(c, { ...c.at, holes: Math.min(HOLES, c.at.holes + 1) });
    // With nobody in it, one that drifts about comes down if it is shot at.
    if (c.course && c.at.holes > 5) c.till = 0;
  }
  /** Puts some in it anywhere. */
  rip(c: One, holes: number) {
    for (let i = 0; i < holes; i++) this.tear(c, 0, Math.floor(this.host.rnd() * CELLS));
  }
  /** Something went off at a place: the side of it that faces that gets it. */
  blast(c: One, by: number, [bx, by_, bz]: readonly number[], reach: number) {
    const { x, y, z, yaw, ax, az } = c.now;
    const dx = bx - x - ax * MIDDLE;
    const dy = by_ - y - MIDDLE;
    const dz = bz - z - az * MIDDLE;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (c.flat || d > REACH + reach * 0.6) return;
    const round = Math.atan2(dx, dz) - yaw;
    const up = dy / (d || 1);
    for (let i = 0; i < BLAST; i++)
      this.tear(c, by, cellAt(round + (((i * 7) % 5) - 2) * 0.16, up + (((i * 3) % 5) - 2) * 0.13));
  }
  /** It doesn't come out of a twister in one piece. */
  outOfTwister(c: One) {
    if (c.at.reel < 0 && c.reeled >= 0) this.rip(c, RIPS);
    c.reeled = c.at.reel;
  }
  /** Whatever else is about for one that is loose, in this tick. */
  suffer(c: One) {
    if (c.at.tied || c.flat) return;
    this.overGeysers(c);
    this.keepApart(c);
    if (this.weather.bird) this.nearBird(c, this.weather.bird);
    this.inStorm(c);
  }

  private nudge(c: One, x: number, y: number, z: number, heat = 0) {
    const { vx, vy, vz } = c.at;
    this.crew.put(c, { ...c.at, vx: vx + x, vy: vy + y, vz: vz + z, heat: Math.min(1, c.at.heat + heat) });
  }
  private overGeysers(c: One) {
    const q = c.at;
    for (const g of this.geysers) {
      const x = q.x - g.x;
      const z = q.z - g.z;
      const over = x * x + z * z < 30 && q.y > g.y - 1 && q.y < g.y + g.h + 2;
      if (over && gushAt(g, this.host.ticks, this.gush).up > 0.2)
        this.nudge(c, x * 0.3 * TICK, (q.vy < 6 ? 9 : 0) * TICK, z * 0.3 * TICK, 0.05 * TICK);
    }
  }
  private keepApart(c: One) {
    const q = c.at;
    for (const o of this.all) {
      if (o === c || o.flat || Math.abs(o.at.y - q.y) >= 13) continue;
      const x = q.x - o.at.x;
      const z = q.z - o.at.z;
      const d = Math.sqrt(x * x + z * z) || 1;
      if (d < APART) this.nudge(c, (x / d) * (APART - d) * 1.2 * TICK, 0, (z / d) * (APART - d) * 1.2 * TICK);
    }
  }
  private nearBird(c: One, { gone, k, at, marks }: Bird) {
    if (gone || k.leaves !== 'flies') return;
    const q = c.at;
    const x = q.x - at.x;
    const z = q.z - at.z;
    const d = Math.sqrt(x * x + z * z) || 1;
    if (d < WINGS && Math.abs(at.y - q.y - MIDDLE) < 16)
      this.nudge(c, (x / d) * (1 - d / WINGS) * 7 * TICK, 0, (z / d) * (1 - d / WINGS) * 7 * TICK);
    // It doesn't care for anything taller than it is.
    for (let i = 0; i < marks.length; i += 4) {
      const strikes = marks[i + 3] === this.host.ticks;
      if (strikes && (marks[i] / 10 - q.x) ** 2 + (marks[i + 1] / 10 - q.z) ** 2 < BOLT * BOLT) this.rip(c, BLAST);
    }
  }
  private inStorm(c: One) {
    const q = c.at;
    if (q.winds[GUSTY] <= 0) return;
    const { ticks, left, world } = this.host;
    const bolt = boltAt(ticks, dayAt(this.weather.sky, left).storm, world.w, world.d);
    if (bolt && bolt.at === ticks && (bolt.x - q.x) ** 2 + (bolt.z - q.z) ** 2 < BOLT * BOLT * 2) this.rip(c, BLAST);
  }
}
