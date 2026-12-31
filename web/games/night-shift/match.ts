import {
  ALARM,
  BOT_AFTER,
  CAMERA_TIME,
  CLIP_TIME,
  COOP,
  CREW,
  PRACTICE,
  EXIT_REACH,
  FALL_AFTER,
  FILLED,
  GAME,
  GRAB_ANGLE,
  GRAB_COOL,
  GRAB_STATUE,
  GRAB_THIEF,
  guardSpeed,
  HURRY,
  INTRO,
  JAM,
  LEDGER_DELAY,
  LIGHTS,
  LIGHTS_COOL,
  LOOT,
  NO_INPUT,
  OVER,
  POSES,
  POSE_COOL,
  POSE_REACH,
  RATTLE,
  RESCUE_REACH,
  RESCUE_TIME,
  SAFE,
  SCANS,
  STEAL_REACH,
  STEAL_TIME,
  STUN,
  THIEF_SPEED,
  alarmDelay,
  atPost,
  carrySpeed,
  fossil,
  haulFor,
  inLight,
  turn,
  type GameEvent,
  type Input,
  type MyThief,
  type Own,
  type Phase,
  type Report,
  type SeenThief,
  type Settings,
  type View,
} from './rules.ts';
import { newGuard, newThief, letGo, stopWork, type Control, type Guard, type Thief } from './animals.ts';
import { ledgerOf, type Ledger, type Side } from './ledger.ts';
import { Footage } from './footage.ts';
import { reportOf } from './report.ts';
import { NightManager } from './robot.ts';
import { isRobot } from '../../kit/robots.ts';
import { robber } from './robber.ts';
import { Journal } from './journal.ts';
import type { Museum, Vec } from './map.ts';
import { maps } from './maps/index.ts';
import { read } from './input.ts';
import { TICK } from '../../shared/protocol.ts';
import type { GameMatch, ServerContext } from '../../kit/game.ts';
import { mmss } from '../../kit/format.ts';
import { round, shuffle } from '../../kit/math.ts';
import { Events } from '../../kit/match/events.ts';
import { NotTwice, cutTo, endMusic } from '../../kit/match/music.ts';
import { Phases } from '../../kit/match/phase.ts';
import { Seats } from '../../kit/match/seats.ts';

/** Who hears about an event: a player must be on the list to be told. */
type Heard = { event: GameEvent; by: 'all' | 'thieves' };
/** What someone knows of the museum. Thieves know more. */
type Sight = Pick<Own, 'seen' | 'statues' | 'cases' | 'alarm' | 'delivered'>;
type Insight = Sight & Pick<Own, 'posed' | 'fakes' | 'support' | 'decoys' | 'jams'>;

const NIGHT_MANAGER = 6; // the color a robot guards in
const FILM = 6; // ticks between two frames of footage
const TAIL = 1.65; // how near someone has to be to hold up the dinosaur's tail
const HOP = 0.82; // squares from the middle of a plinth to where someone hops down

const museums = new NotTwice();

export class NightMatch implements GameMatch<View, Own, Input> {
  readonly museum: Museum;
  readonly mapIndex: number;
  readonly lootOffset: number;
  readonly target: number;
  settings: Settings;
  guard: Guard;
  /** The raccoons. The night manager who covers for a guard has no id. */
  seats: Seats<Thief>;
  /** By plinth: the real statue's pose, or -1. Decoys are kept separately. */
  statues: number[];
  decoys = new Map<number, number>();
  cases: boolean[]; // still has its exhibit
  jams: number[]; // by exit, seconds until it opens again
  phase = new Phases<Phase>('intro', INTRO);
  time = 0;
  delivered = 0;
  ledgered = 0;
  winner: Side | null = null;
  result: string | null = null;
  bails: number;
  private alarm = -1;
  private alarmLeft = 0;
  private later: { at: number; run: () => void }[] = [];
  private events = new Events<Heard>();
  private outbox: Heard[] = [];
  private bot = new NightManager();
  private botOn = false;
  private crew: ReturnType<typeof robber>[] = [];
  private hurried = false;
  private report: Report | null = null;
  private ledger: Ledger;
  private ctx: ServerContext<Settings>;
  private footage = new Footage();
  private ticks = 0;
  /** Cases whose exhibit has been swapped for one that isn't real. */
  private fakes = new Set<number>();
  private diary: Journal;

  constructor(ctx: ServerContext<Settings>) {
    this.ctx = ctx;
    this.settings = ctx.settings;
    this.ledger = ledgerOf(ctx.music);
    this.ledger.nights++;
    // A surprise is never the museum they were just in.
    this.mapIndex = this.settings.map >= 0 ? museums.note(ctx, this.settings.map) : museums.pick(ctx, maps.length);
    this.museum = maps[this.mapIndex];
    this.lootOffset = Math.floor(Math.random() * LOOT.length);
    this.cases = this.museum.cases.map(() => true);
    this.jams = this.museum.exits.map(() => 0);

    const active = ctx.players().filter(p => p.connected);
    const guardId = this.pickGuard(active.map(p => p.id));
    const color = active.find(p => p.id === guardId)?.color ?? NIGHT_MANAGER;
    this.guard = newGuard(guardId, color, this.museum.post, this.settings.lights ? SCANS : 0);
    this.botOn = !guardId;

    const exits = shuffle(this.museum.exits);
    this.seats = new Seats(ctx, (id, color) => newThief(id, color, this.settings.decoys), CREW);
    for (const p of active) if (p.id !== guardId) this.seats.add(p.id, p.color);
    if (this.settings.guard === PRACTICE) {
      this.seats.staff(CREW.length - this.thieves.length);
      this.crew = this.seats.robots.map(t => robber(t.id));
    }
    this.thieves.forEach((t, i) => Object.assign(t, exits[i % exits.length]));
    this.target = haulFor(this.thieves.length, this.cases.length, this.settings.haul);
    this.bails = this.thieves.length === 1 && this.settings.rescue ? 1 : 0; // a lone thief has nobody to be rescued by
    // Some plinths in every museum are empty, so there is always somewhere to pose.
    this.statues = this.museum.plinths.map(() => -1);
    for (const i of shuffle(this.statues.map((_, i) => i)).slice(0, Math.round(this.statues.length * FILLED)))
      this.statues[i] = randomPose();
    ctx.music.cue('stroll');
    this.diary = new Journal(this, () => ({ bot: this.botOn ? this.bot : null, alarm: this.alarm }));
  }

  /** Guard practice rotates like a regular night but lets a lone player guard. */
  private pickGuard(ids: number[]) {
    if (this.settings.guard === COOP || (ids.length < 2 && this.settings.guard !== PRACTICE)) return 0;
    const id = this.settings.guard === 1 ? ids[Math.floor(Math.random() * ids.length)] : this.ledger.nextGuard(ids);
    this.ledger.guards(id);
    return id;
  }

  get thieves() {
    return this.seats.list;
  }
  /** What stands on a plinth: real statue, decoy, or thief all answer the same way. -1 is empty. */
  poseOn(plinth: number): number {
    if (this.statues[plinth] >= 0) return this.statues[plinth];
    return this.decoys.get(plinth) ?? this.thieves.find(t => t.plinth === plinth)?.pose ?? -1;
  }
  private tell(event: GameEvent, by: Heard['by'] = 'all') {
    this.events.must({ event, by });
    this.diary.event(event);
  }
  journal() {
    return this.diary.text();
  }
  journalPage(from?: number) {
    return this.diary.page(from);
  }
  monitor() {
    const g = this.guard;
    // Until the report, only the ledger tells the guard how much was delivered, and never by whom.
    return {
      facts: {
        Museum: this.museum.name,
        Phase: this.phase.name,
        'Time left': mmss(this.phase.left),
        Delivered: `${this.ledgered} of ${this.target}`,
        Jailed: this.thieves.filter(t => t.jailed).length,
      },
      players: [
        {
          id: g.id,
          name: this.guardName(),
          stats: { Role: this.botOn ? 'Guard (robot)' : 'Guard', Catches: g.caught, 'False alarms': g.fooled },
        },
        ...this.thieves.map(t => ({
          id: t.id,
          name: this.nameOf(t.id),
          stats: {
            Role: isRobot(t.id) ? 'Raccoon (robot)' : 'Raccoon',
            Status: t.jailed ? 'Jailed' : 'Free',
            Caught: t.caught,
            Freed: t.freed,
            ...(this.phase.is('over') && { Delivered: t.stole }),
          },
        })),
      ],
    };
  }
  private sees(p: Vec) {
    return inLight(this.museum, this.guard, p, this.settings.beam);
  }

  join(id: number) {
    this.diary.note('join', id);
    const c = id === this.guard.id ? this.guard : this.seats.find(id);
    if (c) {
      letGo(c);
      c.inbox.reset();
    } // latecomers just watch
  }
  leave(id: number) {
    this.diary.note('leave', id);
    const c = id === this.guard.id ? this.guard : this.seats.find(id);
    if (c) {
      letGo(c);
      if ('work' in c) stopWork(c);
    }
  }
  remove(id: number) {
    this.diary.note('remove', id);
    if (id === this.guard.id) {
      this.guard.id = 0;
      return;
    }
    const t = this.seats.find(id);
    if (!t) return;
    this.putBack(t);
    this.footage.cut(id);
    this.seats.drop(t);
  }

  input(id: number, i: Input) {
    if (!this.phase.is('play')) return;
    const c = id === this.guard.id ? this.guard : this.seats.find(id);
    c?.inbox.push(i.seq, { ...i, aim: i.aim === null ? null : turn(0, i.aim) });
  }

  tick() {
    const { phase } = this;
    const up = phase.tick();
    this.time += TICK;
    if (phase.is('intro') && up) phase.enter('play', this.settings.time);
    else if (phase.is('play')) this.play();
    else if (phase.is('over') && up) {
      this.result = this.headline();
      this.diary.end(this.result);
    }
    this.diary.tick();
  }

  private play() {
    this.wearOff();
    this.ticks++;
    this.staffGuard();
    for (const play of this.crew) play(this);
    if (this.botOn) this.moveGuard({ ...NO_INPUT, ...this.managerInput() });
    else this.drain(this.guard, i => this.moveGuard(i));
    for (const t of this.thieves) {
      t.poseCool = Math.max(0, t.poseCool - TICK);
      t.safe = Math.max(0, t.safe - TICK);
      t.rattled = Math.max(0, t.rattled - TICK);
      this.drain(t, i => this.moveThief(t, i));
      if (t.plinth >= 0 && this.ticks % FILM === 0)
        this.footage.sample(t, this.guard, this.phase.left, this.museum.clear(this.guard, t));
      if (t.plinth >= 0 && this.sees(t)) t.nerves += TICK;
    }
    this.jams = this.jams.map(s => Math.max(0, s - TICK));
    this.runDue();

    if (!this.hurried && this.phase.left <= HURRY) {
      this.hurried = true;
      cutTo(this.ctx, 'hurry');
    }
    if (this.delivered >= this.target) this.end('thieves', 'loot');
    else if (!this.thieves.length || this.thieves.every(t => t.jailed)) this.end('guard', 'jailed');
    else if (this.phase.left === 0) this.end('guard', 'dawn');
  }

  private wearOff() {
    const g = this.guard;
    g.camera = Math.max(0, g.camera - TICK);
    g.stun = Math.max(0, g.stun - TICK);
    g.cool = Math.max(0, g.cool - TICK);
    g.lightsIn = Math.max(0, g.lightsIn - TICK);
    g.lightsLeft = Math.max(0, g.lightsLeft - TICK);
    if (g.lightsLeft === 0) g.lit = -1;
    this.alarmLeft = Math.max(0, this.alarmLeft - TICK);
    if (this.alarmLeft === 0) this.alarm = -1;
  }

  /** Someone has to mind the museum when its guard wanders off. */
  private staffGuard() {
    const g = this.guard;
    g.away = this.seats.connected(g.id) ? 0 : g.away + TICK;
    const bot = !g.id || g.away > BOT_AFTER;
    if (bot === this.botOn) return;
    this.botOn = bot;
    this.bot = new NightManager();
    letGo(g);
    this.tell({ e: 'manager', on: bot });
  }
  private managerInput() {
    return this.bot.decide(this.museum, this.settings, this.publicView(), this.guardSight(), this.time);
  }

  private in(seconds: number, run: () => void) {
    this.later.push({ at: this.time + seconds, run });
  }
  private runDue() {
    const due = this.later.filter(l => l.at <= this.time);
    this.later = this.later.filter(l => l.at > this.time);
    for (const l of due) l.run();
  }

  private drain(c: Control, apply: (i: Input) => void) {
    c.inbox.drain(i => {
      apply(i);
      c.held = { a: i.a, b: i.b, c: i.c };
    });
  }

  private moveGuard(i: Input) {
    const g = this.guard;
    const pressed = { a: i.a && !g.held.a, b: i.b && !g.held.b, c: i.c && !g.held.c };
    if (this.botOn) g.held = { a: i.a, b: i.b, c: i.c };
    if (g.stun > 0) return;
    if (i.aim !== null) g.aim = i.aim;
    else if (i.dx || i.dy) g.aim = Math.atan2(i.dy, i.dx);
    this.museum.walk(g, i.dx, i.dy, guardSpeed(this.settings) * TICK);
    if (pressed.c && g.scans && !g.camera && atPost(this.museum, g)) {
      g.scans--;
      g.camera = CAMERA_TIME;
    }
    if (pressed.b && this.settings.lights && g.lightsIn === 0) this.lightsOn();
    if (pressed.a && g.cool === 0) this.grab();
  }

  private lightsOn() {
    const g = this.guard;
    const gallery = this.museum.galleryAt(g);
    if (gallery < 0) return;
    g.lit = gallery;
    g.lightsLeft = LIGHTS;
    g.lightsIn = LIGHTS_COOL;
    this.tell({ e: 'lights', gallery });
  }

  private grab() {
    const g = this.guard;
    g.cool = GRAB_COOL;
    // Someone running past is always who they meant, not the statue behind.
    const runners = this.thieves.filter(t => !t.jailed && t.plinth < 0 && !t.safe && this.canGrab(t, GRAB_THIEF));
    const runner = this.nearestToGuard(runners, t => t);
    this.tell({ e: 'grab', x: round(g.x + Math.cos(g.aim) * 0.8), y: round(g.y + Math.sin(g.aim) * 0.8) });
    if (runner) return this.capture(runner, false);

    const { plinths } = this.museum;
    const statues = [...plinths.keys()].filter(i => this.poseOn(i) >= 0 && this.canGrab(plinths[i], GRAB_STATUE));
    const plinth = this.nearestToGuard(statues, i => plinths[i]);
    if (plinth === undefined) return;
    const poser = this.thieves.find(t => t.plinth === plinth);
    if (poser) return this.capture(poser, true);
    const decoy = this.decoys.delete(plinth);
    g.stun = STUN;
    g.fooled++;
    this.tell({ e: 'fooled', plinth, decoy });
  }

  /** Whether a spot is within `reach` of the guard, in front of them and not behind a wall. */
  private canGrab(p: Vec, reach: number) {
    const g = this.guard;
    const d = Math.hypot(p.x - g.x, p.y - g.y);
    if (d > reach) return false;
    const ahead = d < 0.3 || Math.abs(turn(g.aim, Math.atan2(p.y - g.y, p.x - g.x))) <= GRAB_ANGLE;
    return ahead && this.museum.clear(g, p);
  }
  private nearestToGuard<T>(all: T[], at: (one: T) => Vec): T | undefined {
    const away = (one: T) => Math.hypot(at(one).x - this.guard.x, at(one).y - this.guard.y);
    return all.sort((a, b) => away(a) - away(b))[0];
  }

  private capture(t: Thief, posed: boolean) {
    this.putBack(t);
    stopWork(t);
    this.footage.cut(t.id);
    t.jailed = true;
    t.plinth = -1;
    t.caught++;
    this.guard.caught++;
    Object.assign(t, this.museum.cell);
    this.tell({ e: 'caught', id: t.id, posed });
    if (this.bails && this.thieves.every(q => q.jailed)) {
      this.bails--;
      this.release([t]);
      this.tell({ e: 'bail', id: t.id });
    }
  }
  private release(jailed: Thief[]) {
    // Out through the gate, unless it's a lone thief's free pass: those get the exit farthest from the guard.
    const far = [...this.museum.exits].sort(
      (a, b) => Math.hypot(b.x - this.guard.x, b.y - this.guard.y) - Math.hypot(a.x - this.guard.x, a.y - this.guard.y),
    )[0];
    const at = this.thieves.length === 1 ? far : this.museum.door;
    for (const t of jailed) Object.assign(t, at, { jailed: false, safe: SAFE, poseCool: 0 });
  }
  private putBack(t: Thief) {
    if (t.carry >= 0) {
      this.cases[t.carry] = true;
      this.fakes.delete(t.carry);
    }
    t.carry = -1;
  }

  // ---- raccoons ----
  private moveThief(t: Thief, i: Input) {
    const pressed = { a: i.a && !t.held.a, b: i.b && !t.held.b, c: i.c && !t.held.c };
    if (t.jailed) {
      if (pressed.a && t.rattled === 0) {
        t.rattled = RATTLE;
        this.tell({ e: 'rattle', id: t.id });
      }
      return;
    }
    if (t.plinth >= 0) {
      if ((pressed.b || pressed.c) && t.poseCool === 0) this.hop(t, i, pressed.c);
      return;
    }
    if (pressed.b && t.poseCool === 0) {
      const spot = this.emptyPlinth(t);
      if (spot >= 0) return this.pose(t, spot);
    }
    this.walkThief(t, i);
    this.work(t, i);
    const exit = this.museum.exits.findIndex(
      (e, n) => this.jams[n] === 0 && Math.hypot(e.x - t.x, e.y - t.y) <= EXIT_REACH,
    );
    if (t.carry >= 0 && exit >= 0) this.deliver(t, exit);
  }

  private walkThief(t: Thief, { dx, dy }: Input) {
    const { x, y } = t;
    this.museum.walk(t, dx, dy, (t.carry >= 0 ? carrySpeed(this.thieves.length) : THIEF_SPEED) * TICK);
    if (t.carry !== fossil(this.museum) || t.strain >= FALL_AFTER || this.helperOf(t)) return;
    t.strain += Math.hypot(t.x - x, t.y - y);
    if (t.strain >= FALL_AFTER) this.tell({ e: 'collapse', id: t.id }, 'thieves');
  }
  /**
   * Who holds up the tail of the dinosaur someone carries: anyone near with empty paws. Nothing ties them together, so
   * either can run away.
   */
  private helperOf(t: Thief) {
    if (t.plinth >= 0 || t.carry !== fossil(this.museum) || t.strain >= FALL_AFTER) return undefined;
    const isFree = (q: Thief) => q !== t && !q.jailed && q.plinth < 0 && q.carry < 0 && this.seats.here(q.id);
    return this.thieves.find(q => isFree(q) && Math.hypot(q.x - t.x, q.y - t.y) <= TAIL && this.museum.clear(t, q));
  }

  private pose(t: Thief, plinth: number) {
    stopWork(t);
    t.from = { x: t.x, y: t.y };
    Object.assign(t, this.museum.plinths[plinth], { plinth, pose: randomPose(), poseCool: POSE_COOL });
    this.tell({ e: 'pose', plinth }, 'thieves');
  }

  /** Thieves know at once. The guard only hears of it a while later. */
  private deliver(t: Thief, exit: number) {
    this.jams[exit] = JAM;
    const loot = t.carry;
    const helper = this.helperOf(t);
    if (helper) {
      helper.stole++;
      this.delivered++;
    }
    t.carry = -1;
    t.stole++;
    this.delivered++;
    this.tell({ e: 'delivered', id: t.id, loot, helper: helper?.id }, 'thieves');
    const total = this.delivered;
    this.in(LEDGER_DELAY, () => {
      this.ledgered = total;
      this.tell({ e: 'ledger', total });
    });
  }

  private emptyPlinth(p: Vec) {
    return (
      this.museum.plinths
        .map((q, i) => ({ i, d: Math.hypot(q.x - p.x, q.y - p.y), q }))
        .filter(o => o.d <= POSE_REACH && this.poseOn(o.i) < 0 && this.museum.clear(p, o.q))
        .sort((a, b) => a.d - b.d)[0]?.i ?? -1
    );
  }
  /** Down the side they are pushing toward, or back the way they came. */
  private hop(t: Thief, i: Input, decoy: boolean) {
    this.footage.cut(t.id);
    const at = this.museum.plinths[t.plinth];
    const plinth = t.plinth;
    const leave = decoy && t.decoys > 0;
    const sides = (
      [
        [i.dx, 0],
        [0, i.dy],
      ] as const
    ).filter(([x, y]) => (x || y) && !this.museum.solid(Math.floor(at.x) + x, Math.floor(at.y) + y));
    const to = sides[0] ? { x: at.x + sides[0][0] * HOP, y: at.y + sides[0][1] * HOP } : t.from;
    if (leave) {
      t.decoys--;
      this.decoys.set(plinth, t.pose);
    }
    Object.assign(t, to, { plinth: -1, poseCool: POSE_COOL });
    this.tell({ e: 'hop', plinth, decoy: leave }, 'thieves');
  }

  /** Stealing and rescuing both mean standing still and holding on. */
  private work(t: Thief, i: Input) {
    const swap = i.c && !i.a && t.decoys > 0;
    const holds = (i.a || swap) && !i.dx && !i.dy;
    const job = holds ? this.job(t, swap) : null;
    if (!job) return stopWork(t);
    if (t.goal !== job.goal || t.workOn !== job.on) {
      stopWork(t);
      t.goal = job.goal;
      t.workOn = job.on;
    }
    t.work += TICK;
    if (job.goal !== 'rescue' && t.work >= STEAL_TIME) this.steal(t, job.on, swap);
    else if (job.goal === 'rescue' && t.work >= RESCUE_TIME) this.rescue(t);
  }

  /** `swap` is that a fake goes in its place, which keeps the alarm quiet. */
  private steal(t: Thief, loot: number, swap: boolean) {
    this.cases[loot] = false;
    t.carry = loot;
    t.strain = 0;
    stopWork(t);
    this.tell({ e: 'stole', id: t.id, loot, swap }, 'thieves');
    if (swap) {
      t.decoys--;
      this.fakes.add(loot);
      return;
    }
    const gallery = this.museum.galleryAt(this.museum.cases[loot]);
    this.in(alarmDelay(this.thieves.length), () => {
      this.alarm = gallery;
      this.alarmLeft = ALARM;
      this.tell({ e: 'alarm', gallery });
    });
  }

  private rescue(t: Thief) {
    const jailed = this.thieves.filter(q => q.jailed);
    stopWork(t);
    t.freed += jailed.length;
    t.safe = SAFE;
    this.release(jailed);
    this.tell({ e: 'freed', by: t.id, ids: jailed.map(q => q.id) });
  }

  private job(t: Thief, swap: boolean): { goal: NonNullable<Thief['goal']>; on: number } | null {
    const m = this.museum;
    if (
      !swap &&
      this.settings.rescue &&
      this.thieves.some(q => q.jailed) &&
      Math.hypot(m.door.x - t.x, m.door.y - t.y) <= RESCUE_REACH
    )
      return { goal: 'rescue', on: 0 };
    if (t.carry >= 0) return null;
    const on = m.cases
      .map((c, i) => ({ i, d: Math.hypot(c.x - t.x, c.y - t.y), c }))
      .filter(o => this.cases[o.i] && o.d <= STEAL_REACH && m.clear(t, o.c))
      .sort((a, b) => a.d - b.d)[0];
    return on ? { goal: swap ? 'swap' : 'steal', on: on.i } : null;
  }

  // ---- the end ----
  private end(winner: Side, why: 'loot' | 'jailed' | 'dawn') {
    this.diary.won(winner, why);
    this.winner = winner;
    const clips = this.footage.highlights();
    this.phase.enter('over', OVER + clips.length * CLIP_TIME);
    this.ledgered = this.delivered;
    for (const t of this.thieves) stopWork(t);
    this.ledger.settle(winner);
    endMusic(this.ctx, winner === 'thieves' ? 'champ' : 'win');
    this.report = reportOf({
      clips,
      title: this.headline(),
      winner,
      guard: this.guard,
      guardName: this.guardName(),
      thieves: this.thieves,
      nameOf: id => this.nameOf(id),
      ledger: this.ledger,
      next: this.guardOfNextNight(),
    });
  }
  private guardOfNextNight() {
    const room = this.ctx.players();
    if ((this.settings.guard && this.settings.guard !== PRACTICE) || room.length < 2) return 0;
    return this.ledger.nextGuard(room.filter(p => p.connected).map(p => p.id));
  }
  private nameOf(id: number) {
    return this.seats.name(id) || 'Someone';
  }
  private guardName() {
    return this.guard.id ? this.nameOf(this.guard.id) : 'The night manager';
  }
  headline() {
    if (this.winner === 'thieves')
      return `Raccoons got away with ${this.delivered === 1 ? '1 treasure' : this.delivered + ' treasures'}!`;
    return this.thieves.length && this.thieves.every(t => t.jailed)
      ? `${this.guardName()} caught ${this.thieves.length === 1 ? 'the raccoon' : 'every raccoon'}!`
      : `${this.guardName()} saved the museum!`;
  }

  // ---- views ----
  private publicView(): View {
    const g = this.guard;
    return {
      time: this.time,
      clock: this.ctx.music.now(),
      phase: this.phase.name,
      left: this.phase.left,
      map: this.mapIndex,
      loot: this.lootOffset,
      target: this.target,
      guard: {
        id: g.id,
        bot: this.botOn,
        camera: g.camera,
        scans: g.scans,
        x: round(g.x),
        y: round(g.y),
        aim: round(g.aim),
        stun: round(g.stun),
        lit: g.lit,
        lightsIn: round(g.lightsIn),
        stunned: g.stun > 0,
      },
      thieves: this.thieves.map(t => ({ id: t.id, color: t.color, status: t.jailed ? 'jailed' : 'free' })),
      report: this.report,
    };
  }
  /**
   * Everything in the guard's light, and nothing else. Statues and posed thieves come from the same list in plinth
   * order.
   */
  private guardSight(): Sight {
    const m = this.museum;
    return {
      delivered: this.ledgered,
      alarm: this.alarm,
      seen: this.thieves.filter(t => !t.jailed && t.plinth < 0 && this.sees(t)).map(seen),
      statues: m.plinths.flatMap((p, i): [number, number][] => {
        const pose = this.poseOn(i);
        return pose >= 0 && this.sees(p) ? [[i, pose]] : [];
      }),
      cases: m.cases.flatMap((p, i): [number, boolean][] =>
        this.sees(p) ? [[i, this.cases[i] || this.fakes.has(i)]] : [],
      ),
    };
  }
  private allSight(): Insight {
    const carrier = this.thieves.find(t => t.carry === fossil(this.museum));
    return {
      delivered: this.delivered,
      alarm: this.alarm,
      seen: this.thieves.filter(t => !t.jailed && t.plinth < 0).map(seen),
      statues: this.museum.plinths.flatMap((_, i): [number, number][] =>
        this.poseOn(i) >= 0 ? [[i, this.poseOn(i)]] : [],
      ),
      cases: this.cases.map((full, i): [number, boolean] => [i, full]),
      posed: this.thieves
        .filter(t => t.plinth >= 0)
        .map(t => ({ id: t.id, color: t.color, plinth: t.plinth, carry: t.carry })),
      fakes: [...this.fakes],
      support: carrier && this.helperOf(carrier)?.id,
      decoys: [...this.decoys.keys()],
      jams: this.jams.map(Math.ceil),
    };
  }

  view(): View {
    this.outbox = this.events.take();
    return this.publicView();
  }
  viewFor(id: number): Own {
    const t = this.seats.find(id);
    const isGuard = id === this.guard.id;
    const watcher = t ? 'thief' : 'spectator';
    // Latecomers get the guard's view, or a second tab would show the guard everything.
    const knows = !!t || this.phase.is('over');
    return {
      role: isGuard ? 'guard' : watcher,
      ack: (t ?? (isGuard ? this.guard : null))?.inbox.ack ?? 0,
      ...(knows ? this.allSight() : this.guardSight()),
      events: this.outbox.filter(h => h.by === 'all' || t).map(h => h.event),
      ...(t && { me: mine(t) }),
    };
  }
}

const seen = (t: Thief): SeenThief => ({
  id: t.id,
  color: t.color,
  x: round(t.x),
  y: round(t.y),
  carry: t.carry,
  ...(t.carry >= 0 && t.strain >= FALL_AFTER && { broken: true }),
  safe: t.safe > 0,
});
const mine = (t: Thief): MyThief => ({
  status: t.jailed ? 'jailed' : 'free',
  posed: t.plinth >= 0,
  carry: t.carry,
  work: round(t.goal ? t.work / (t.goal === 'rescue' ? RESCUE_TIME : STEAL_TIME) : 0),
  goal: t.goal,
  decoys: t.decoys,
});
const randomPose = () => Math.floor(Math.random() * POSES);

export const nightShift = GAME.server({ input: read, start: ctx => new NightMatch(ctx) });
