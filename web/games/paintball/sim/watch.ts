// Watches one match of robots and counts what happens in it.
import {
  BUCKET,
  COUNTDOWN,
  CROWDS,
  SLOSH_FAN,
  START_NADES,
  TEAM_BATTLE,
  TEAM_NAMES,
  defaults,
  isFlag,
  rewards,
  ticks,
  type Crowds,
  type Gun,
  type Settings,
  type Shooter,
} from '../rules.ts';
import type { GameEvent, Vec } from '../protocol.ts';
import { PaintballMatch, paintball, type Player } from '../match.ts';
import { MAPS, worldOf } from '../maps/index.ts';
import type { Robot } from '../robot.ts';
import { plain } from '../sight.ts';
import { baseAt, inZone } from '../../../engine/world.ts';
import { dice, testMatch, type TestMatch } from '../../../kit/testing/match.ts';
import type { Options } from './options.ts';
import { BANDS, type Earned, type Reward, type Tally } from './tally.ts';

export const SEC = 60;
/** How far off an enemy in plain view still counts as in sight, in metres, and ticks between looks. */
const SIGHT = 60;
const LOOK = 6;
/** Metres from whoever has a flag at which a robot of its side counts as hunting them. */
const HUNT = 30;

type Life = { start: number; gun: Gun; seen: number; fired: number; shieldEnd: number; trip: number };
type Ball = { gun: Shooter; at: Vec; sentry: boolean; earned: Earned };
type EventOf<E extends GameEvent['e']> = Extract<GameEvent, { e: E }>;

/** What is known of someone in the match. */
const unknown = () => ({
  life: null as Life | null,
  points: 0,
  shield: 0,
  /** How they were doing when they earned each reward they have not used yet, and the last of each they used. */
  waiting: { grenade: [] as Earned[], sentry: [] as Earned[] },
  used: { grenade: 'level', sentry: 'level' } as Record<Reward, Earned>,
  /** What a robot was about, whom it fought, and whom it last stopped fighting and when. */
  doing: 'wander',
  foe: 0,
  left: 0,
  lost: -1,
  /** Its part in a raid, or undefined if it has none yet this life. */
  role: undefined as string | undefined,
});
type Known = ReturnType<typeof unknown>;

/** A match of robots with a seed of its own. */
function matchOf(o: Options, map: number, mode: number, run: number): TestMatch & { m: PaintballMatch } {
  const world = worldOf(map);
  const { level } = MAPS[map];
  const was = level.robots;
  const n = /^\d+$/.test(o.crowd) ? +o.crowd : (was ?? CROWDS)[o.crowd as keyof Crowds];
  const seed = 1000 + map * 101 + mode * 13 + run * 7919;
  level.robots = { few: n, normal: n, lots: n };
  const sim = testMatch(
    {
      ...paintball,
      start: ctx => {
        const m = new PaintballMatch({ ...ctx, settings: ctx.settings as Settings }, world, dice(seed * 3 + 1));
        if (o.guns) m.crew!.arms = p => armed(o.guns!, p, run);
        return m;
      },
    },
    0,
    { ...defaults(), map, mode, fill: 2, skill: o.skill, time: o.isNight ? 1 : 0 },
    { seed },
  );
  level.robots = was;
  return sim as TestMatch & { m: PaintballMatch };
}
/** Which gun someone has. Odd matches swap which side has which, so a map's lean doesn't count for a gun. */
const armed = (guns: Gun[], p: { id: number; team: number }, run: number) =>
  guns.length === 1 ? guns[0] : guns[((p.team < 0 ? -p.id : p.team) + run) % 2];

export class Watch {
  private readonly sim: TestMatch & { m: PaintballMatch };
  private readonly m: PaintballMatch;
  private readonly t: Tally;
  private readonly guns: Gun[] | null;
  private readonly run: number;
  private readonly known = new Map<number, Known>();
  private readonly balls = new Map<number, Ball>();
  /** The ball that hit someone last, until it is known whether that put them out. */
  private hit: { ball: number; on: number; at: Vec } | null = null;
  private lastSplat = -1;
  private lastShot = 0;
  /** Who holds the hill, or -2 if nobody has yet. */
  private owner = -2;
  /** The tick each flag was taken, while it is carried. */
  private readonly taken = new Map<number, number>();
  private readonly used = { grenade: 0, sentry: 0 };

  constructor(options: Options, map: number, mode: number, run: number, t: Tally) {
    this.sim = matchOf(options, map, mode, run);
    this.m = this.sim.m;
    this.guns = options.guns;
    this.run = run;
    this.t = t;
    for (const p of this.m.players) this.of(p.id).waiting.grenade = Array<Earned>(START_NADES).fill('level');
  }

  get isOver() {
    return this.sim.over;
  }
  tick() {
    const { m, t } = this;
    const was = m.round?.result;
    this.sim.tick();
    t.ticks++;
    const result = m.round?.result;
    if (result && !was) t.rounds[result.reason]++;
    const isPlaying = m.phase.is('play');
    for (const e of m.telling.take(m.ticks)) this.event(e);
    if (!isPlaying) return;
    t.play++;
    if (m.ticks - this.lastShot > 10 * SEC) t.quiet++;
    this.flags();
    this.hill();
    for (const p of m.players) {
      const robot = m.crew!.about(p);
      if (robot) this.robot(p, robot);
      if (p.alive) this.player(p);
    }
    // Points also come while they are out, as from a grenade they had thrown.
    for (const p of m.players) this.earn(p);
  }

  private of(id: number): Known {
    let known = this.known.get(id);
    if (!known) this.known.set(id, (known = unknown()));
    return known;
  }

  private event(e: GameEvent) {
    const { m, t } = this;
    switch (e.e) {
      case 'shot':
        // Of a slosh only the first ball is told of, and the ids of the rest follow on.
        for (let i = 0; i < (e.gun === BUCKET ? SLOSH_FAN.n : 1); i++)
          this.balls.set(e.b + i, {
            gun: e.gun,
            at: e.at,
            sentry: !!e.sentry,
            earned: e.sentry ? this.of(e.by).used.sentry : 'level',
          });
        if (e.sentry || e.gun === BUCKET) return;
        t.shots++;
        this.lastShot = m.ticks;
        return;
      case 'paint':
      case 'gone':
        this.balls.delete(e.b);
        return;
      case 'hit':
        return this.struck(e);
      case 'swipe':
        t.swipes++;
        return;
      case 'toss':
        t.tossed++;
        return this.use(e.by, 'grenade');
      case 'placed':
        t.placed++;
        return this.use(e.by, 'sentry');
      case 'wreck':
        t.wrecked++;
        return;
      case 'back':
        this.of(e.on).life = {
          // The first life starts when the countdown ends.
          start: Math.max(m.ticks, ticks(COUNTDOWN)),
          gun: m.find(e.on)!.weapon.gun,
          seen: -1,
          fired: -1,
          shieldEnd: -1,
          trip: -1,
        };
        return;
      case 'hill':
        if (this.owner !== -2) t.changes++;
        this.owner = e.by;
        return;
      case 'flag':
        return this.flag(e);
      case 'out':
        return this.out(e);
    }
  }
  private struck(e: EventOf<'hit'>) {
    const { m, t } = this;
    const ball = this.balls.get(e.b);
    if (ball && !ball.sentry) {
      if (!e.safe && ball.gun !== BUCKET) t.hits++;
      const by = m.find(e.by);
      const on = m.find(e.on);
      if (m.teams && by && on && by !== on && by.team === on.team) t.mates++;
    }
    if (this.hit) this.balls.delete(this.hit.ball);
    this.hit = e.safe ? null : { ball: e.b, on: e.on, at: e.at };
    if (e.safe) this.balls.delete(e.b);
  }
  private use(by: number, what: Reward) {
    const { waiting, used } = this.of(by);
    this.used[what]++;
    used[what] = waiting[what].shift() ?? 'level';
  }
  private flag(e: EventOf<'flag'>) {
    const { m, t, taken } = this;
    if (e.did === 'take') {
      t.takes++;
      taken.set(e.of, m.ticks);
      const flag = m.flags!.list[e.of];
      const stand = m.flags!.stands[e.of];
      if (Math.hypot(flag.x - stand.x, flag.z - stand.z) < 2) t.fromStand++;
      return;
    }
    const at = taken.get(e.of);
    if (at === undefined || (e.did !== 'drop' && e.did !== 'score')) return;
    t.carries.push((m.ticks - at) / SEC);
    taken.delete(e.of);
  }
  private out(e: EventOf<'out'>) {
    const { m, t } = this;
    const by = m.find(e.by);
    const on = m.find(e.on);
    if (by && on && (!m.teams || by.team !== on.team) && by !== on) this.splat(e);
    if (on?.body.wade) t.wet++;
    if (e.ring) t.ringed++;
    this.end(e.on, true);
    if (this.hit) this.balls.delete(this.hit.ball);
    this.hit = null;
  }
  private splat(e: EventOf<'out'>) {
    const { m, t, hit } = this;
    t.splats++;
    if (this.lastSplat >= 0) t.gaps.push((m.ticks - this.lastSplat) / SEC);
    this.lastSplat = m.ticks;
    if (e.brush) {
      t.brushed++;
      if (e.behind) t.behind++;
      return;
    }
    const ball = hit?.on === e.on ? this.balls.get(hit.ball) : undefined;
    if (!ball) {
      t.other.grenade++;
      t.splatsBy.grenade[this.of(e.by).used.grenade]++;
      return;
    }
    if (ball.sentry) {
      t.other.sentry++;
      t.splatsBy.sentry[ball.earned]++;
      return;
    }
    if (ball.gun === BUCKET) {
      t.other.bucket++;
      return;
    }
    const { at } = hit!;
    const d = Math.hypot(at[0] - ball.at[0], at[1] - ball.at[1], at[2] - ball.at[2]);
    const gun = t.guns[ball.gun];
    gun.splats++;
    gun.bands[BANDS.filter(b => d >= b).length]++;
    gun.far.push(d);
  }
  /** A life ended, or `out` is false and the match did. */
  private end(id: number, out: boolean) {
    const { m, t } = this;
    const known = this.of(id);
    const { life } = known;
    if (!life) return;
    known.life = null;
    const gun = t.guns[life.gun];
    const length = m.ticks - life.start;
    gun.lives++;
    gun.alive += length;
    if (life.seen >= 0) t.seen.push((life.seen - life.start) / SEC);
    else t.unseen++;
    if (life.fired >= 0) t.fired.push((life.fired - life.start) / SEC);
    if (!out) return;
    gun.outs++;
    t.length.push(length / SEC);
    if (length < 3 * SEC) t.early++;
    if (life.shieldEnd >= 0 && m.ticks - life.shieldEnd < 3 * SEC) t.bare++;
  }

  private flags() {
    const { m, t } = this;
    for (const flag of m.flags?.list ?? []) {
      const who = flag.state === 'carried' ? m.find(flag.by)?.body : undefined;
      if (!who) continue;
      t.carried++;
      const hunts = (p: Player) =>
        p.alive && p.team === flag.team && m.crew!.about(p) && Math.hypot(p.body.x - who.x, p.body.z - who.z) < HUNT;
      if (m.players.some(hunts)) t.hunted++;
    }
  }
  private hill() {
    const { m, t } = this;
    if (!m.onHill) return;
    const { state, by } = m.hill;
    if (state === 'contested') t.contested++;
    else if (state === 'empty') t.empty++;
    else if (m.teams) t.held[by as number]++;
  }

  private robot(p: Player, robot: Robot) {
    const { m, t } = this;
    const known = this.of(p.id);
    if (!p.alive) {
      known.role = undefined;
      return;
    }
    const { doing, foe } = robot;
    if (doing === 'fight' && known.doing !== 'fight') {
      t.fights++;
      if (foe === known.left && m.ticks - known.lost <= SEC) t.flips++;
    }
    if (doing !== 'fight' && known.doing === 'fight') {
      known.left = known.foe;
      known.lost = m.ticks;
    }
    known.doing = doing;
    known.foe = foe;
    t.robots++;
    if (doing === 'wander' && !robot.waiting && Math.hypot(p.body.vx, p.body.vz) < 0.5) t.stood++;
    const role = robot.role?.kind ?? '';
    if (known.role !== undefined && known.role !== role && role) t.roles++;
    known.role = role;
  }
  /** Someone alive. */
  private player(p: Player) {
    const { m, t } = this;
    const known = this.of(p.id);
    t.living++;
    if (p.body.wade) t.wading++;
    if (known.life) this.live(p, known.life, known.shield);
    known.shield = p.shield;
    if (m.settings.mode !== TEAM_BATTLE) return;
    t.alive[p.team]++;
    if (baseAt(m.world, p.body.x, p.body.y, p.body.z)?.side === p.team) t.home[p.team]++;
  }
  /** `shield` is what they had left of theirs a tick ago. */
  private live(p: Player, life: Life, shield: number) {
    const { m, t } = this;
    const { x, y, z } = p.body;
    // A robot's gun is in hand by its first tick of a life.
    if (m.ticks - life.start <= 2) life.gun = p.weapon.gun;
    if (shield > 0 && !p.shield && life.shieldEnd < 0) life.shieldEnd = m.ticks;
    if (life.fired < 0 && p.weapon.cool > 0 && m.ticks > life.start + 1) life.fired = m.ticks;
    if (life.seen < 0 && (m.ticks + p.id) % LOOK === 0 && this.seesFoe(p)) life.seen = m.ticks;
    if (!m.onHill || life.trip >= 0 || !inZone(m.world.zone, x, y, z)) return;
    life.trip = m.ticks;
    const seconds = (m.ticks - life.start) / SEC;
    t.trips.push(seconds);
    t.guns[life.gun].trips.push(seconds);
  }
  private seesFoe(p: Player) {
    const { m } = this;
    return m.players.some(
      o =>
        o.alive &&
        o !== p &&
        (!m.teams || o.team !== p.team) &&
        Math.hypot(o.body.x - p.body.x, o.body.z - p.body.z) < SIGHT &&
        plain(m, p, o),
    );
  }

  private earn(p: Player) {
    const known = this.of(p.id);
    const got = rewards(known.points, p.points);
    known.points = p.points;
    if (!got.grenades && !got.sentries) return;
    const standing = this.standing(p);
    const add = (what: Reward, n: number) => {
      for (let i = 0; i < n; i++) known.waiting[what].push(standing);
      if (n > 0) this.t.earned[what][standing] += n;
    };
    add('grenade', got.grenades);
    add('sentry', got.sentries);
  }
  private standing(p: Player): Earned {
    const { m } = this;
    const mine = m.teams ? m.tally[p.team] : m.scoreOf(p);
    const best = m.teams ? m.tally[1 - p.team] : Math.max(...m.players.filter(o => o !== p).map(o => m.scoreOf(o)));
    if (mine === best) return 'level';
    return mine > best ? 'ahead' : 'behind';
  }

  /** Counts what is only known once the match is over. */
  finish() {
    const { m, t } = this;
    for (const id of this.known.keys()) this.end(id, false);
    t.matches++;
    t.players += m.players.length;
    t.given.grenade += this.used.grenade;
    t.given.sentry += this.used.sentry;
    // Whatever was given was used or is still there.
    for (const p of m.players) {
      t.given.grenade += p.grenades;
      t.given.sentry += p.sentries;
    }
    if (!m.teams) return;
    const [red, blue] = m.teamScores;
    t.scores[0].push(red);
    t.scores[1].push(blue);
    // Who won as the match says, as the last side in wins Elimination whatever the score.
    const winner = m.won.length === 1 ? TEAM_NAMES.indexOf(m.won[0]) : 2;
    t.wins[winner]++;
    if (isFlag(m.settings.mode)) t.caps.push(red + blue);
    const { guns } = this;
    if (guns?.length !== 2) return;
    const gunOf = (team: number) => t.guns[armed(guns, { id: 0, team }, this.run)];
    if (winner < 2) gunOf(winner).wins++;
    gunOf(0).scores.push(red);
    gunOf(1).scores.push(blue);
  }
}
