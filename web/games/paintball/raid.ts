// A side's raid in Capture the Flag: which robots go for the other side's flag, who keeps them alive, who stays behind,
// and what each does about the flags.
import { clamp } from '../../kit/math.ts';
import { isRobot } from '../../kit/robots.ts';
import { apart, spotOf, type Spot } from '../../engine/robots/spots.ts';
import type { Errand } from '../../engine/robots/rover.ts';
import type { PaintballMatch, Player } from './match.ts';
import { ticks } from '../../engine/numbers.ts';

/** Captures behind at which a side sends all it can on its raid, and keeps only one guard. */
const BEHIND = 2;
/** The share of a side's robots that keep with each person on it, at least one and at most three. */
const PALS = 0.25;
/** The share of a side's robots, nearest first, that go after whoever has their flag. Anyone close goes too. */
const CHASE = 0.6;
/** Seconds at most that whoever leads a raid waits, once a life, for those going with them. */
const WAIT = 3;
/**
 * Seconds at most, once a life, that whoever leads a raid waits short of the other side's flag for those going with
 * them, and how far short, in metres: in to the flag alone is in to its guards alone.
 */
const GATHER = 5;
const SHORT = [50, 90];

/**
 * A robot's part: going for the flag or bringing it home, going with whoever does to keep them alive, or staying back
 * to guard. `with` is who they go with.
 */
export type Role = { kind: 'lead' | 'escort' | 'guard'; with: number };
/**
 * Who leads, who goes with them, who stays to guard, which robots keep with which person (robot, person), and when that
 * was dealt.
 */
type Squad = { lead: number; escorts: number[]; guards: number[]; pals: [robot: number, person: number][]; at: number };

/** Each side's raid, dealt again every second or so. */
export class Raids {
  private readonly m: PaintballMatch;
  private readonly squads: (Squad | null)[] = [null, null];
  /** Whether a robot is doing as a person told it to, and so has no part in a raid. */
  private readonly isOrdered: (o: Player) => boolean;
  constructor(m: PaintballMatch, isOrdered: (o: Player) => boolean) {
    this.m = m;
    this.isOrdered = isOrdered;
  }
  /** A robot's part in its side's raid, or null if it may do as it likes. */
  role({ id, team }: Player): Role | null {
    const { m } = this;
    if (!m.flags || !m.teams || (team !== 0 && team !== 1)) return null;
    const carrier = m.flags.list[1 - team].by;
    let squad = this.squads[team];
    const isStale = !squad || m.ticks - squad.at >= ticks(1) || !m.find(squad.lead)?.alive;
    if (!squad || isStale || (carrier && carrier !== squad.lead)) squad = this.squads[team] = this.deal(team, squad);
    if (id === squad.lead) return { kind: 'lead', with: 0 };
    if (squad.escorts.includes(id)) return { kind: 'escort', with: squad.lead };
    const pal = squad.pals.find(([robot]) => robot === id);
    if (pal) return { kind: 'escort', with: pal[1] };
    return squad.guards.includes(id) ? { kind: 'guard', with: 0 } : null;
  }
  /**
   * Who does what. Whoever has the other side's flag, person or robot, is the one the rest go with, and nearly all of
   * them do. Otherwise a robot goes for it, and a few go with it, most of the side once it is two captures behind. A
   * few more keep with each person on the side, so a person is never left to take on the other side alone. One nearest
   * home stays to guard it on a big side, even once behind, and none on a small one. Those already at something keep at it, so
   * nobody is sent this way and that.
   */
  private deal(team: 0 | 1, was: Squad | null): Squad {
    const { m } = this;
    const { list, stands } = m.flags!;
    const theirs = list[1 - team];
    const robots = m.players.filter(o => o.alive && o.team === team && isRobot(o.id) && !this.isOrdered(o));
    const carrier = theirs.state === 'carried' ? m.find(theirs.by) : undefined;
    const lead = carrier?.alive && carrier.team === team ? carrier : this.leaderOf(team, robots, was);
    if (!lead) return { lead: 0, escorts: [], guards: [], pals: [], at: m.ticks };
    // How many guard goes by the whole side, people too and whoever is out just now, so that a splat doesn't send
    // everyone this way and that, but only robots are sent. Whoever was going with the last one goes on with the next.
    const side = m.players.filter(o => o.team === team);
    const many = side.filter(o => isRobot(o.id)).length;
    // Two captures behind, getting one back counts for more than guarding, so most go. One still stays: with nobody at
    // home the other side only has to run there and back, and the score runs away.
    const behind = m.tally[1 - team] - m.tally[team] >= BEHIND;
    const busy = [lead.id];
    const guarding = side.length >= 6 ? Math.max(1, behind ? 1 : Math.floor(side.length / 8)) : 0;
    const guards = keep(robots, { was: was?.guards, near: stands[team], most: guarding, busy });
    busy.push(...guards);
    // With the flag on its way home everyone goes with whoever has it; otherwise a few keep with each person not
    // leading.
    const pals: Squad['pals'] = [];
    for (const person of carrier ? [] : side.filter(o => o.alive && !isRobot(o.id) && o !== lead)) {
      const old = was?.pals.filter(([, id]) => id === person.id).map(([robot]) => robot);
      const most = clamp(Math.round(many * PALS), 1, 3);
      const kept = keep(robots, { was: old, near: person.body, most, busy });
      for (const robot of kept) pals.push([robot, person.id]);
      busy.push(...kept);
    }
    const some = clamp(Math.round(many * (behind ? 0.7 : 0.45)), 1, behind ? 8 : 5);
    const most = carrier ? robots.length : some;
    const escorts = keep(robots, { was: was?.escorts, near: lead.body, most, busy });
    return { lead: lead.id, escorts, guards, pals, at: m.ticks };
  }
  /**
   * Which robot goes for the flag: the last one if it is still in, or else one of those that went with it, so the raid
   * goes on from where it got to, or else the one nearest the flag with teammates about it.
   */
  private leaderOf(team: number, robots: Player[], was: Squad | null): Player | undefined {
    const flag = this.m.flags!.list[1 - team];
    if (was) {
      const old = this.m.find(was.lead);
      if (old && robots.includes(old)) return old;
      const next = robots.filter(o => was.escorts.includes(o.id)).sort(byDistance(flag))[0];
      if (next) return next;
    }
    if (!robots.length) return undefined;
    const score = (o: Player) =>
      robots.filter(q => q !== o && apart(q.body, o.body) < 15).length * 10 - apart(o.body, flag);
    return robots.reduce((best, o) => (score(o) > score(best) ? o : best));
  }
}
const byDistance = (to: Spot) => (a: Player, b: Player) => apart(a.body, to) - apart(b.body, to);
/** At most `most` of the robots not `busy`: those who already `was` at it first, and then the nearest. */
function keep(
  robots: Player[],
  { was, near, most, busy }: { was: number[] | undefined; near: Spot; most: number; busy: readonly number[] },
) {
  const free = robots.filter(o => !busy.includes(o.id));
  const kept = free.filter(o => was?.includes(o.id)).slice(0, most);
  const rest = free.filter(o => !kept.includes(o)).sort(byDistance(near));
  return [...kept, ...rest.slice(0, most - kept.length)].map(o => o.id);
}

/** What a robot goes by in looking to the flags. */
type Raider = { role: Role | null; plan: { kind: string } | null; ward: Player | undefined };
/**
 * What there is to do about the flags at once: home with theirs, after one that has just been dropped, or after whoever
 * has their own. Everyone is shown where the flags are. Their own flag taken, nearly everyone goes after it: all but
 * whoever is about to take the other side's or is keeping alive whoever has it.
 */
export function flagErrand(
  p: Player,
  { role, plan, ward }: Raider,
  mates: Player[],
  m: PaintballMatch,
  roleOf: (o: Player) => Role | null,
): Errand | null {
  const flags = m.flags!;
  const own = flags.list[p.team];
  const theirs = flags.list[1 - p.team];
  const stand = flags.stands[p.team];
  const toOwn = apart(own, p.body);
  const toTheirs = apart(theirs, p.body);
  const isNearest = (s: Spot, d: number) => !mates.some(o => apart(o.body, s) < d);
  // After whoever has their flag go those nearest them, most of the side but not all, so that their own raid goes on.
  const hunters = mates.filter(o => isRobot(o.id) && roleOf(o)?.kind !== 'lead');
  const isBusy = (role?.kind === 'lead' && toOwn >= 25) || (!!ward && !!flags.held(ward));
  if (theirs.by === p.id) return go(own.state === 'home' ? 'home' : 'wait', stand);
  // Their own flag dropped, the nearest stand over it until it goes home, so the other side can't pick it up again.
  if (own.state === 'dropped' && (toOwn < 30 || isNearest(own, toOwn))) return go('cover', own);
  if (own.state === 'carried' && !isBusy) {
    const nearer = hunters.filter(o => apart(o.body, own) < toOwn).length;
    if (toOwn < 25 || nearer < Math.ceil((hunters.length + 1) * CHASE))
      return go('chase', cutOff(p.body, own, flags.stands[1 - p.team]));
  }
  if (theirs.state === 'dropped' && (toTheirs < 15 || isNearest(theirs, toTheirs))) return go('grab', theirs);
  const reaches = role?.kind === 'lead' ? 30 : 12;
  const isOnIt = role?.kind === 'lead' || role?.kind === 'escort' || plan?.kind === 'raid';
  return theirs.state === 'home' && isOnIt && toTheirs < reaches ? go('grab', theirs) : null;
}
const go = (what: string, to: Spot): Errand => ({ what, to: spotOf(to) });
/**
 * Where to run to catch whoever has their flag at `at`, going home to `home`: straight at them when close, otherwise
 * ahead of them on their way, to meet them.
 */
function cutOff(b: Spot, at: Spot, home: Spot): Spot {
  const d = apart(at, b);
  const l = apart(home, at);
  if (d < 20 || l < 1) return at;
  const k = clamp((0.5 * d) / l, 0, 0.8);
  return { x: at.x + (home.x - at.x) * k, y: at.y, z: at.z + (home.z - at.z) * k };
}

/** Whoever leads a raid waiting for those going with them, for no more than so long a life. */
export class Muster {
  /** Ticks spent waiting setting out, or -1 once done. */
  private setting = 0;
  /** Ticks spent waiting short of the other side's flag, or -1 once done. */
  private gathering = 0;
  begin() {
    this.setting = this.gathering = 0;
  }
  /** Somebody else leads now, or there is something else to do. */
  rest() {
    if (this.setting > 0) this.setting = 0;
  }
  /**
   * Whether to wait where they are, with too few of `party` close by while more are on their way. Only while setting
   * out from home, and once more short of the flag, as nobody gets it alone past its guards. Anywhere else out on the
   * field, standing waiting is only a mark for the other side.
   */
  waits(b: Spot, { home, flag }: { home: Spot; flag: Spot }, party: readonly Player[]): boolean {
    const left = apart(flag, b);
    const isSetting = this.setting >= 0 && left >= 40 && apart(home, b) <= 40;
    const isShort = this.gathering >= 0 && left >= SHORT[0] && left <= SHORT[1] && !isSetting;
    if (!isSetting && !isShort) return false;
    // Short of the flag, only for those nearly there: waiting long out there for anyone further back was most of a
    // raid's life, and no gathering came of it.
    const [near, far] = isShort ? [20, 50] : [12, 90];
    const away = party.map(o => apart(o.body, b));
    const close = away.filter(d => d < near).length;
    const coming = away.filter(d => d >= near && d < far).length;
    if (close * 2 >= party.length || !coming) {
      if (isSetting) this.setting = 0;
      return false;
    }
    // Waited long enough, they go on, and don't wait there again this life.
    if (isShort) {
      if (++this.gathering <= ticks(GATHER)) return true;
      this.gathering = -1;
    } else {
      if (++this.setting <= ticks(WAIT)) return true;
      this.setting = -1;
    }
    return false;
  }
}
