// Things to do with friends that have nothing to do with winning: instruments left about the island for anyone to pick
// up, and somewhere to sit wherever they would want to. The server's side: who is at what, who can hear them, who comes
// to listen, and what robots make of it.
import { isRobot } from '../../../kit/robots.ts';
import { ticks } from '../../../engine/numbers.ts';
import type { Post } from '../../../engine/world.ts';
import type { Player } from '../fight/players.ts';
import { AGAINST, jumper, plainly, type Host, type Part, type Spot } from '../parts.ts';
import { strew } from '../toys/toy.ts';
import { Buskers, onFoot } from './buskers.ts';
import { Friends } from './friends.ts';
import type { Clutter } from './ground.ts';
import { ABOUT, KINDS, highOf } from './kinds.ts';
import { plays } from './perch.ts';
import { Perches, isSit } from './perches.ts';
import { makeInSteps, type make } from './made.ts';
import { deal, type Left, type Sit } from './places.ts';
import { sitsInSteps } from './seats.ts';
import { lumps } from './solid.ts';

/** How near G reaches an instrument, and somewhere to sit, in metres. */
const REACH = 1.75;
const SEAT = 1.45;
/**
 * How much further off somewhere to sit counts as being than it is, in metres, as whatever else is there is likelier to
 * be what they are after.
 */
const LAST = 0.9;
/**
 * Seconds between one time that somebody playing gives themselves away and the next, and the most of their range that
 * robots hear.
 */
const HEARD = 2.5;
const EARS = 110;
/** Seconds of playing that count as having played a tune, and between one and the next. */
const TUNE = 9;
/** How much room a seesaw takes, and anything else that was brought to sit on, in metres. */
const SEESAW = 2.4;
const CHAIR = 1;
const cm = (v: number) => Math.round(v * 100);

class Band implements Part {
  readonly is = 'band';
  readonly left: readonly Left[];
  readonly sits: readonly Sit[];
  readonly posts: readonly Post[];
  private readonly host: Host;
  /** What everyone is told of the instruments, and of what was brought to sit on (company.ts Told). */
  private readonly set: number[];
  private readonly made: number[];
  private readonly perches: Perches;
  private readonly friends: Friends;
  private readonly buskers: Buskers;
  constructor(host: Host, brought: ReturnType<typeof make>, left: readonly Left[], seats: readonly Sit[]) {
    const { world } = host;
    this.host = host;
    this.left = left;
    this.sits = [...seats, ...brought.sits];
    this.set = this.left.flatMap(q => [KINDS.indexOf(q.kind), cm(q.x), cm(q.y), cm(q.z), cm(q.yaw), q.look]);
    this.made = brought.made.flatMap(([what, x, y, z, yaw]) => [what, cm(x), cm(y), cm(z), cm(yaw)]);
    this.posts = lumps(this.set, this.made);
    strew(world, this.posts, 'band');
    this.perches = new Perches(host, this.left);
    this.friends = new Friends(host);
    this.buskers = new Buskers(host, this.perches, this.sits);
  }

  // ---- What G does
  /** What it would be for, for them, but for whatever else it may be more plainly for. */
  private handy(p: Player): Left | Sit | null {
    const b = p.body;
    if (!onFoot(p) || !b.ground) return null;
    const within = (q: Left | Sit, far: number) =>
      Math.abs(q.x - b.x) < far && Math.abs(q.z - b.z) < far && Math.hypot(q.x - b.x, q.z - b.z) < far;
    let best: Left | Sit | null = null;
    let least = Infinity;
    for (const q of this.left) {
      if (!within(q, REACH) || Math.abs(q.y - b.y) >= 1.2 || this.perches.taken(q)) continue;
      const cost = plainly(p, q) - 0.4;
      if (cost < least) {
        least = cost;
        best = q;
      }
    }
    for (const s of this.sits) {
      if (!within(s, SEAT) || s.y - b.y >= 1.3 || s.y - b.y <= -0.6) continue;
      const cost = plainly(p, s);
      if (cost < least && !this.perches.taken(s)) {
        least = cost;
        best = s;
      }
    }
    return best;
  }
  reach(p: Player): Spot | null {
    if (jumper(p).perch) return p.body;
    const q = this.handy(p);
    return q && counted(p, q);
  }
  /** What G is for, for them, unless it is more plainly for something else. */
  private wish(p: Player): Left | Sit | null {
    const q = this.handy(p);
    if (!q) return null;
    const least = plainly(p, counted(p, q)) - 1e-6;
    return this.host.reached(p).some(o => plainly(p, o) < least) ? null : q;
  }
  press(p: Player) {
    if (jumper(p).perch) {
      this.perches.up(p);
      return true;
    }
    const q = this.wish(p);
    if (!q) return false;
    this.put(p, q);
    return true;
  }
  put(p: Player, q: Left | Sit) {
    this.perches.put(p, q);
  }

  // ---- What comes of it
  tick() {
    for (const p of this.host.players) this.keep(p);
    this.friends.tick();
  }
  private keep(p: Player) {
    const { host, perches } = this;
    const q = jumper(p).perch;
    const playing = perches.playing.get(p.id);
    const at = playing ?? perches.seated.get(p.id);
    if (!q || !at || !p.alive || !onFoot(p)) {
      if (q || at) perches.up(p);
      return;
    }
    if (!playing) return;
    const { kind } = this.left[q.i];
    playing.high = highOf(p.pitch, playing.high);
    // Whoever plays is easily found. That is what it costs.
    if (host.played && (host.ticks - playing.since) % ticks(HEARD) === ticks(1))
      host.loud(p, Math.min(EARS, ABOUT[kind].far * 0.6));
    if (host.ticks - playing.tuned > ticks(TUNE)) {
      playing.tuned = host.ticks;
      host.did(p, 'tune', KINDS.indexOf(kind));
    }
  }
  /** A soaking ends the tune, or the sit down, and leaves them on their feet to do something about it. */
  doused(p: Player) {
    if (!jumper(p).perch) return;
    this.perches.up(p);
    if (isRobot(p.id)) this.buskers.rest(p);
  }
  floored(p: Player) {
    this.out(p);
  }
  out(p: Player) {
    this.perches.up(p);
    this.buskers.out(p);
  }

  // ---- Robots
  hides(o: Player, p: Player) {
    return this.buskers.easy(p) && this.buskers.easy(o);
  }
  quest(p: Player) {
    return this.buskers.quest(p);
  }
  steps(p: Player) {
    return this.buskers.steps(p);
  }

  // ---- What is told
  view() {
    const { host, perches } = this;
    return {
      band: {
        set: this.set,
        made: this.made,
        plays: [...perches.playing].flatMap(([id, a]) => {
          const p = host.find(id);
          const q = p && jumper(p).perch;
          return q && plays(jumper(p)) ? [id, q.i, a.high, q.busy, q.more, a.since] : [];
        }),
        sits: [...perches.seated].flatMap(([id, { s, yaw, since }]) => [
          id,
          s.pose,
          cm(s.x),
          cm(s.y),
          cm(s.z),
          cm(yaw),
          since,
          s.of,
        ]),
        pals: this.friends.told(),
      },
    };
  }
  own(id: number) {
    const p = this.host.find(id);
    const b = p && jumper(p);
    // Only for whoever has slowed down by it, so that nobody running past is told a thing.
    if (!p || isRobot(id) || !b || b.perch || b.vx * b.vx + b.vz * b.vz > 9) return {};
    const q = this.wish(p);
    if (!q) return {};
    return { perch: isSit(q) ? -1 - q.pose : 1 + this.left.indexOf(q) };
  }
}

/** Where that counts as being, for G to be shared with whatever else is there. */
function counted({ body: b, yaw }: Player, q: Left | Sit): Spot {
  const x = q.x - b.x;
  const z = q.z - b.z;
  const d = Math.sqrt(x * x + z * z);
  const far = Math.max(AGAINST, d) + (isSit(q) ? LAST : 0);
  const k = d > 0.05 ? far / d : 0;
  return k
    ? { x: b.x + x * k, y: b.y, z: b.z + z * k }
    : { x: b.x - Math.sin(yaw) * far, y: b.y, z: b.z - Math.cos(yaw) * far };
}

export type { Band };
/** `room` is whatever else stands about, and how much room it takes. */
export function* band(host: Host, room: readonly Clutter[] = []): Generator<void, Band> {
  const { world, rnd } = host;
  const brought = yield* makeInSteps(world, rnd);
  yield;
  const chairs = brought.made.map(([what, x, , z]) => ({ x, z, r: what === 1 ? SEESAW : CHAIR }));
  const left = yield* deal(world, rnd, [...room, ...chairs]);
  yield;
  const seats = yield* sitsInSteps(world);
  yield;
  return new Band(host, brought, left, seats);
}
