// The server's side of the avalanche: which face is loaded, what brings it down, and what it does to whoever and
// whatever is in its way. What it leaves lies there until the match is over, and is ground.
import { TICK } from '../../../shared/protocol.ts';
import type { World } from '../../../engine/world.ts';
import { FIRE, IDLE, JUMP, holding, tidy, type Control } from '../fight/messages.ts';
import { specOf } from '../fight/numbers.ts';
import type { Player } from '../fight/players.ts';
import type { Jumper } from '../jumper.ts';
import { jumper, type Host, type Part, type Spot } from '../parts.ts';
import { ploughed } from '../railway/weather.ts';
import { DAYS } from '../skies/days.ts';
import { Ahead } from './ahead.ts';
import { CELL } from './flow.ts';
import { claim, dread, release, taken } from './great.ts';
import { hillOf, type Hill } from './hill.ts';
import { nearestHaven, slowness } from './refuge.ts';
import { CRACK, EVERY, LASTS, SIDE, STEPS, lay, letGo, slideOf, stepAt, type Slide } from './slide.ts';
import { buried, sliding } from './snowed.ts';
import { Spoils, TAKES_EVERY } from './spoils.ts';
import { setNow } from './sway.ts';

export type Told = {
  /**
   * The snow on the mountain: its number, which face is loaded, and the tick that cracked, or 0 while it holds. Nothing
   * where there is no snow.
   */
  slide: number[];
  /** Who it has: their id, and 0 while they are swept along or 1 once they are stuck. */
  snowed: number[];
};

/** How white it has to be for there to be enough of it. */
const WHITE = 0.5;
/** How far off the face a grenade or a rocket, a cannon, and gunfire still count, in metres. */
const BANG = 34;
const CANNON = 60;
const SHOTS = 48;
/**
 * What each blast adds to what the face bears, which gives at 1, and each shot fired there, a cannon's shot, somebody
 * walking about on it each second, and what it gets over in a second.
 */
const BLAST = 1.7;
const SHOT = 0.03;
const SHELL = 0.75;
const TREADS = 0.05;
const EASES = 0.09;
/** Ticks between two looks at who walks about on it, and how near its middle they have to be, across and up. */
const TREADS_EVERY = 30;
const ON_IT = { flat: 16, up: 14 };
/**
 * How likely it is to go by itself, and when, as shares of the match. Nothing brings it down in the first part of a
 * match, while people are only landing.
 */
const ALONE = 0.3;
const WHEN = [0.3, 0.6] as const;
const NOT_BEFORE = 0.1;
/** Seconds before robots have noticed, at the least and the most, and until those not in its way stop caring. */
const NOTICE = [0.4, 1.8] as const;
const HEEDED = 25;
/** Seconds they stick to where they run to. */
const STICKS = 10;
/** Ticks between a buried robot's kicks. */
const KICKS = 14;
/** What it leaves is made ground of in turns, one row of cells in so many a step. */
const TURNS = 8;
/** What animals run from: how far across, in metres, and how fast it goes down the hill and how far at the most. */
const DREADED = 52;
const DREAD_PACE = 9;
const DREAD_MOST = 70;

type Avalanches = Part & {
  /** For trying one out: this face now, or the one that is loaded. */ crack(face?: number): void;
  readonly face: number;
};

/** Whether enough snow lies that day for one to come down. */
export const isLaden = (day: number) => (DAYS[day]?.white ?? 0) >= WHITE;
export function avalanche(host: Host, day: number): Avalanches {
  const hill = isLaden(day) ? hillOf(host.world) : null;
  if (hill?.faces.length) return new Avalanche(host, hill);
  return { crack() {}, face: -1, view: () => ({ slide: [], snowed: [] }) };
}

class Avalanche implements Avalanches {
  private readonly host: Host;
  private readonly world: World;
  private readonly hill: Hill;
  /** The ground as it stands with the snow on it. */
  private readonly high: Float64Array;
  private readonly spoils: Spoils;
  private readonly refuges = new Map<number, { to: Spot; till: number }>();
  private id: number;
  private loaded = 0;
  /** The tick it cracked, or 0 while it holds. */
  private start = 0;
  private over = false;
  /** What the face bears by now: it gives at 1. */
  private strain = 0;
  /** Seconds of play after which it goes by itself, or -1, and whether that is settled yet. */
  private alone = -1;
  private planned = false;
  /** Looked at ahead, a step a tick while they are still landing: when it first gets to each cell. */
  private ahead!: Ahead;

  constructor(host: Host, hill: Hill) {
    this.host = host;
    this.world = host.world;
    this.hill = hill;
    this.high = new Float64Array(host.world.terrain.h.length);
    this.spoils = new Spoils(host);
    // The nearest to Thunder Peaks more often than not, as they come first and that is where people go up.
    const all = hill.faces.length;
    const dealt = Math.min(all - 1, Math.floor(host.rnd() * host.rnd() * all * 1.4));
    this.id = 1 + Math.floor(host.rnd() * 1e9);
    this.load(dealt);
  }

  get face() {
    return this.loaded;
  }

  private get slide(): Slide {
    return slideOf(this.world, { id: this.id, face: this.loaded });
  }

  /** What lies on a face once it is loaded is ground, too. */
  private load(face: number) {
    const { world, high } = this;
    this.loaded = face;
    this.start = 0;
    this.strain = 0;
    this.over = false;
    high.set(world.terrain.h);
    // A match cut short may have left one by the same number.
    letGo(world, this.id);
    const s = this.slide;
    lay(world, s, s.after(0)!, high);
    this.host.nature({ high });
    this.ahead = new Ahead(world, face);
  }

  crack(face = this.loaded) {
    if (this.start) {
      letGo(this.world, this.id);
      this.id++;
    }
    if (this.start || face !== this.loaded) this.load(face);
    claim(this.world, this);
    this.goes();
  }

  private goes() {
    this.start = this.host.ticks;
    this.ahead.look(STEPS);
  }

  tick() {
    this.plan();
    if (!this.start) this.holds();
    else if (this.over) ploughed(this.world, this.high, this.start + LASTS, this.host.ticks);
    else this.runs(this.host.ticks - this.start);
  }

  private plan() {
    const { host } = this;
    if (this.planned || host.played >= 1) return;
    this.planned = true;
    if (host.rnd() < ALONE) this.alone = (host.played + host.left) * (WHEN[0] + host.rnd() * (WHEN[1] - WHEN[0]));
  }

  /** A tick of the face still holding, until it gives. */
  private holds() {
    const { host, world } = this;
    this.ahead.look(1);
    this.strain = Math.max(0, this.strain - EASES * TICK);
    if (host.ticks % TREADS_EVERY === 0) this.trodden();
    const gives = this.strain >= 1 || (this.alone >= 0 && host.played >= this.alone);
    if (gives && !taken(world, this) && claim(world, this)) this.goes();
  }

  private trodden() {
    const f = this.hill.faces[this.loaded];
    for (const { alive, body } of this.host.players) {
      const onIt =
        alive &&
        body.ground &&
        Math.hypot(body.x - f.x, body.z - f.z) < ON_IT.flat &&
        Math.abs(body.y - f.y) < ON_IT.up;
      if (onIt) this.noise(body.x, body.z, 20, TREADS);
    }
  }

  /** Something shakes it from a spot, less the further off that is, and not at all from `far` metres. */
  private noise(x: number, z: number, far: number, much: number) {
    const { host } = this;
    if (this.start || host.played < NOT_BEFORE * (host.played + host.left)) return;
    const f = this.hill.faces[this.loaded];
    const d = Math.max(0, Math.hypot(x - f.x, z - f.z) - 14);
    if (d < far) this.strain += much * (1 - (0.6 * d) / far);
  }

  /** A tick of it on its way down, `t` ticks after the crack. */
  private runs(t: number) {
    const { world, id, high } = this;
    const step = stepAt(t);
    const s = this.slide;
    s.reach(step + 1);
    if (t >= LASTS) {
      this.stops();
      return;
    }
    const now = s.after(step);
    if (now && t % EVERY === 0) lay(world, s, now, high, step % TURNS, TURNS);
    if (now && step && t % (TAKES_EVERY * EVERY) === 0) this.spoils.take(s, now);
    const slip = { id, face: this.loaded, t };
    setNow(world, { slip });
    for (const p of this.host.players) {
      if (!p.alive) continue;
      const b = jumper(p);
      if (isOver(s, b)) b.slip = slip;
      else delete b.slip;
    }
    this.frightens(t);
  }

  private frightens(t: number) {
    const f = this.hill.faces[this.loaded];
    const { ahead, host, start } = this;
    const far = Math.min(DREAD_MOST, Math.max(0, t - CRACK) * TICK * DREAD_PACE);
    const until = (x: number, z: number) => ahead.reaches(x, z, 3) - (host.ticks - start) * TICK;
    dread(this.world, { x: f.x + f.dx * far, z: f.z + f.dz * far, r: DREADED, until });
  }

  private stops() {
    const { world } = this;
    this.over = true;
    const s = this.slide;
    lay(world, s, s.after(STEPS)!, this.high);
    this.spoils.leave(s);
    setNow(world, { slip: undefined });
    dread(world, null);
    release(world, this);
    this.refuges.clear();
    for (const p of this.host.players) delete jumper(p).slip;
  }

  moved(p: Player, k: Control) {
    const b = jumper(p);
    if (sliding(b)) p.busy = Math.max(p.busy, 2);
    if (this.start) return;
    if (k.b & FIRE) {
      const { fire, quiet } = specOf(p.weapon.gun);
      if (!quiet && p.weapon.cool === fire) this.noise(b.x, b.z, SHOTS, SHOT);
    }
    if (b.rail?.on === 'shot' && b.rail.t === 0) this.noise(b.x, b.z, CANNON, SHELL);
  }

  boom(_by: Player, [x, , z]: readonly [number, number, number], reach: number) {
    this.noise(x, z, BANG + reach, BLAST);
  }

  safe(p: Player) {
    return sliding(jumper(p));
  }

  /** A robot stuck in it kicks its way out. */
  steps(p: Player) {
    if (!buried(jumper(p))) return null;
    const kicks = Math.floor((this.host.ticks + p.id) / (KICKS / 2)) & 1;
    const b = holding(p.weapon.gun) | (kicks ? JUMP : 0);
    return [{ seq: 1, k: tidy({ ...IDLE, b, yaw: p.yaw, pitch: p.pitch }) }];
  }

  heed(p: Player, to: Spot | null) {
    const { ahead } = this;
    const t = (this.host.ticks - this.start) * TICK;
    if (!this.start || this.over || t < NOTICE[0] + (NOTICE[1] - NOTICE[0]) * slowness(p.id)) return to;
    const comes = ahead.reaches(p.body.x, p.body.z);
    const inItsWay = comes > t && comes < Infinity;
    const goesThere = !!to && ahead.reaches(to.x, to.z) < Infinity && t < HEEDED;
    return inItsWay || this.refuges.has(p.id) || goesThere ? this.refuge(p) : to;
  }

  private refuge(p: Player): Spot {
    const { host, ahead, refuges } = this;
    const { x, y, z } = p.body;
    const had = refuges.get(p.id);
    if (had && host.ticks < had.till && Math.hypot(had.to.x - x, had.to.z - z) > 2) return had.to;
    const found = nearestHaven(this.world, {
      from: p.body,
      rnd: () => host.rnd(),
      least: 4,
      effort: (flat, up) => flat + 2 * Math.max(0, up),
      chance: [0.85, 0.4],
      safe: (x, _y, z) => ahead.reaches(x, z) === Infinity && host.inside(x, z, 30),
    });
    // With nowhere to go they stay where they are.
    const to = found?.to ?? { x, y, z };
    refuges.set(p.id, { to, till: host.ticks + STICKS / TICK });
    return to;
  }

  out(p: Player) {
    const b = jumper(p);
    delete b.slip;
    delete b.snow;
    this.refuges.delete(p.id);
  }

  view() {
    return { slide: [this.id, this.loaded, this.start], snowed: this.start ? this.host.players.flatMap(stateOf) : [] };
  }
}

/** Whether they are anywhere on the piece of the hill it is worked out on. */
const isOver = (s: Slide, b: Jumper) =>
  s.x0 < b.x && b.x < s.x0 + SIDE * CELL && s.z0 < b.z && b.z < s.z0 + SIDE * CELL;

/** Someone it has, as in Told, or nothing. */
function stateOf(p: Player): number[] {
  const b = jumper(p);
  return p.alive && b.snow ? [p.id, buried(b) ? 1 : 0] : [];
}
