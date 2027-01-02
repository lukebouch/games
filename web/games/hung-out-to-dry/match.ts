import * as rules from './rules.ts';
import * as land from './land.ts';
import * as course from './rally.ts';
import * as physics from './physics.ts';
import { Trail, aim, clipped, falling, lengthOf, struck } from './line/line.ts';
import { Controls } from './flying/controls.ts';
import { newBrain, think, type Brain, type Look } from './flying/robot.ts';
import { read } from './input.ts';
import { wire } from './wire.ts';
import { BEAT, SONGS } from './music.ts';
import { Diary } from './journal.ts';
import { TICK } from '../../shared/protocol.ts';
import { mmss } from '../../kit/format.ts';
import type { GameMatch, ServerContext } from '../../kit/game.ts';
import { clamp, pick, round, shuffle, tidy, turn } from '../../kit/math.ts';
import { LEAD as AHEAD } from '../../shared/music.ts';
import { Events } from '../../kit/match/events.ts';
import { NotTwice, endMusic } from '../../kit/match/music.ts';
import { Phases } from '../../kit/match/phase.ts';
import { Seats } from '../../kit/match/seats.ts';
import { leaders, ranked } from '../../kit/match/standings.ts';
import { byId } from '../../kit/robots.ts';

type Point = { x: number; y: number; z: number };
type Seat = {
  id: number;
  color: number;
  team: number;
  score: number;
  rally?: rules.Rally;
  assisted?: number;
  /** Seconds on this approach. Starts over after a retry but the lap clock runs on. */
  leg: number;
  inbox: Controls;
  controls: physics.Control;
  /** Their plane. scripts/hung-out-visit.ts moves it by this name. */
  b: physics.Body;
  brain: Brain;
  /** Their line, front first. */
  kinds: number[];
  trail: Trail;
  hang: number[];
  /**
   * Where it hung in each of the last few ticks, by turns, and how many ticks later than others they see everybody
   * else's.
   */
  past: number[][];
  late: number;
  /**
   * Until they are back, until they can be cut, until they can be cut again, and until a touch of the ground or sea is
   * worth saying.
   */
  out: number;
  safe: number;
  rest: number;
  touch: number;
  life: number;
  pins: number;
  pinIn: number;
  cool: number;
  /** The most they delivered at once, and how many lines they cut. */
  best: number;
  cuts: number;
};
/**
 * Everybody sees the others about this long ago, in seconds. Whoever sees them later still, on a slow connection, cuts
 * lines where they saw them, up to so many ticks back.
 */
const USUAL = 0.12;
const BACK = 16;
/**
 * The order places in the starting row are given out. Each team is together on its own side of it, filled from the
 * middle, so neither is nearer anything.
 */
const ROW = {
  alone: [0, 1, 2, 3, 4, 5, 6, 7],
  west: [3, 2, 1, 0, 4, 5, 6, 7],
  east: [4, 5, 6, 7, 3, 2, 1, 0],
};
const songs = new NotTwice();
type Pin = {
  by: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  late: number;
};
type Drop = rules.Loose & { by: number; rest: number };

const near = (a: Point, b: Point, reach: number) =>
  Math.abs(b.x - a.x) < reach && Math.abs(b.z - a.z) < reach && Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) < reach;

export class HungOutToDryMatch implements GameMatch<rules.View, rules.Own, rules.Input> {
  seats: Seats<Seat>;
  phase = new Phases<rules.Phase>('ready', rules.READY);
  time = 0;
  result: string | null = null;
  /** How long until each peg has something on it. */
  pegs: { peg: land.Peg; wait: number }[] = land.pegs().map(peg => ({ peg, wait: 0 }));
  loose: Drop[] = [];
  pinsOut: Pin[] = [];
  hoop: rules.Hoop;
  readonly teams: boolean;
  readonly racing: boolean;
  /** The team that starts at the west end of the row. Where they start is worth a little, so it is down to luck. */
  readonly west = +(Math.random() < 0.5);
  /** What each team has delivered. */
  won = [0, 0];
  /** What everyone was called as it ended, as somebody who leaves then stays in the result. */
  private names = new Map<number, string>();
  /**
   * What has happened, for tests and tuning. Everything ever hung up is on a peg, on a line, falling, delivered or
   * lost.
   */
  tally = { hung: 0, delivered: 0, lost: 0, taken: 0, caught: 0, wing: 0, pin: 0, crashes: 0, banks: 0 };
  private seed: number;
  /** When the song begins, and its last lap once that is known. */
  private song: number;
  private lap = 0;
  private made = 0;
  private ticks = 0;
  private changed = true;
  private fresh = true;
  private events = new Events<rules.Event>(120);
  private ctx: ServerContext<rules.Settings>;
  /** Everything that happens, to download afterwards. */
  private diary: Diary | null = null;

  constructor(ctx: ServerContext<rules.Settings>) {
    this.ctx = ctx;
    this.teams = ctx.settings.mode === 1;
    this.racing = ctx.settings.mode === rules.RALLY;
    if (this.racing) for (const peg of this.pegs) peg.wait = 1;
    this.tally.hung = this.racing ? 0 : this.pegs.length;
    const at = Math.floor(Math.random() * land.spots().length);
    this.hoop = { at, next: this.another(at), left: rules.STAY };
    this.seats = new Seats(
      ctx,
      (id, color): Seat => {
        const team = this.smaller();
        return {
          id,
          color,
          team,
          score: 0,
          leg: 0,
          inbox: new Controls(),
          controls: physics.IDLE,
          b: this.racing ? course.rallyStart(color) : this.start(team),
          ...(this.racing && { rally: { since: Math.max(this.time, rules.READY), best: 0, last: 0 } }),
          brain: newBrain(),
          kinds: [],
          trail: new Trail(),
          hang: [],
          past: [],
          late: 0,
          out: 0,
          safe: 0,
          rest: 0,
          touch: 0,
          life: 1,
          pins: rules.PINS,
          pinIn: 0,
          cool: 0,
          best: 0,
          cuts: 0,
        };
      },
      rules.NAMES,
    );
    for (const p of this.teams ? shuffle(ctx.players()) : ctx.players()) {
      if (p.connected) this.seats.add(p.id, p.color);
    }
    this.staff();
    this.even();
    this.seed = songs.seed(ctx, Math.floor(Math.random() * 1e6), SONGS.length);
    const cue = ctx.music.cue('taxi', undefined, this.seed);
    this.song = ctx.music.cue('breeze', cue.start + rules.READY, this.seed).start;
    this.diary = new Diary(this, ctx.settings);
  }
  journal() {
    return this.diary?.text() ?? null;
  }
  journalPage(from?: number) {
    return this.diary?.page(from) ?? null;
  }
  monitor() {
    return {
      facts: {
        Phase: this.phase.name,
        'Time left': mmss(this.phase.left),
        Mode: this.racing ? 'Fjord Rally' : this.teams ? 'Two teams' : 'Free for all',
        ...(this.racing
          ? { Gates: course.GATES.length }
          : this.teams
            ? { Red: this.won[rules.RED], Blue: this.won[rules.BLUE] }
            : { Delivered: this.tally.delivered }),
        Crashes: this.tally.crashes,
      },
      players: this.seats.list.map(seat => ({
        id: seat.id,
        name: this.names.get(seat.id) ?? this.seats.name(seat.id),
        stats: {
          ...(this.teams && { Team: rules.TEAM_NAMES[seat.team] }),
          Pilot: this.flown(seat) ? 'Robot' : 'Player',
          ...(seat.rally
            ? { Gates: seat.score, 'Best lap': seat.rally.best ? course.lapTime(seat.rally.best) : '–' }
            : {
                Delivered: seat.score,
                Carrying: seat.kinds.length,
                'Best delivery': seat.best,
                Cuts: seat.cuts,
              }),
        },
      })),
    };
  }
  /** Told to everyone, and written down. `from` is whose line a caught piece fell from. */
  private say(e: rules.Event, must = false, from?: number) {
    if (must) this.events.must(e);
    else this.events.add(e);
    this.diary?.event(e, from);
  }
  private staff() {
    this.seats.staff(rules.robotsFor(this.ctx.settings, this.seats.people.length), {
      worst: r =>
        ranked(
          r,
          s => -s.score,
          s => -rules.earlier(s),
        )[0],
      gone: s => this.spill(s, 0),
    });
  }
  /** The team with fewer planes, and of two the same, the one with fewer people. */
  private smaller() {
    if (!this.teams) return rules.SOLO;
    const more = this.count(0) - this.count(1) || this.count(0, this.seats.people) - this.count(1, this.seats.people);
    return more ? +(more > 0) : +(Math.random() < 0.5);
  }
  /** A place in the row that starts off into the fjord, or in through a door once it has. */
  private start(team: number): physics.Body {
    if (!this.phase.is('ready')) return this.door(team);
    const order = team === rules.SOLO ? ROW.alone : team === this.west ? ROW.west : ROW.east;
    const door = land.doors()[0];
    const free = order.find(i => !this.seats.list.some(s => Math.abs(s.b.x - (door.x + (i - 3.5) * 22)) < 1)) ?? 0;
    return physics.newBody(door.x + (free - 3.5) * 22, door.y + (free % 2) * 8, door.z + (free % 2) * 14, door.yaw);
  }
  /** The way in that is furthest from everybody, or from everybody on the other team. */
  private door(team: number): physics.Body {
    const flying = this.seats.list.filter(s => !s.out && (team === rules.SOLO || s.team !== team));
    const door = ranked(
      land.doors(),
      door => Math.min(400, ...flying.map(s => Math.hypot(s.b.x - door.x, s.b.z - door.z))) + Math.random() * 120,
    )[0];
    return physics.newBody(door.x, door.y, door.z, door.yaw);
  }
  /** Somewhere for the hoop to go from there that isn't close by. */
  private another(at: number) {
    const all = land.spots();
    const was = all[at];
    return pick([...all.keys()].filter(i => Math.hypot(all[i].x - was.x, all[i].z - was.z) > 80));
  }

  input(id: number, { seq, at, ...controls }: rules.Input) {
    const seat = this.seats.find(id);
    seat?.inbox.push(seq, controls);
    // Evened out, as they don't come evenly.
    if (seat && Number.isFinite(at))
      seat.late += (clamp((this.time - (at as number) / 100 - USUAL) / TICK, 0, BACK - 1) - seat.late) * 0.1;
  }
  /** Someone's line, as it was so many ticks ago. */
  private line(seat: Seat, late: number) {
    return seat.past[(this.ticks + BACK - Math.round(late)) % BACK] ?? seat.hang;
  }
  /**
   * Someone back gets their seat. Someone new takes over the robot doing worst, if there are robots to spare. Once it
   * is over nobody has a part in it who hadn't before.
   */
  join(id: number, color: number) {
    this.fresh = true;
    if (this.phase.is('over') && !this.seats.find(id)) return;
    let took: number | undefined;
    const seat =
      this.seats.find(id) ??
      this.seats.newcomer(id, color, robots => {
        const r = this.toTake(robots);
        took = r?.id;
        return r;
      });
    this.diary?.note('join', seat, took);
    seat.inbox.reset();
    seat.late = 0;
    this.even();
  }
  /** One more robot if the teams need it, even if every color is spoken for. */
  private even() {
    if (this.teams && this.seats.people.length > 1 && this.count(0) !== this.count(1)) {
      const robot = this.seats.addRobot();
      this.diary?.note('robot', robot);
    }
  }
  private count(team: number, of = this.seats.list) {
    return of.filter(s => s.team === team).length;
  }
  /** The robot doing worst, of those on the team with fewer people. */
  private toTake(robots: Seat[]) {
    return ranked(
      robots,
      r => -this.count(r.team, this.seats.people),
      r => -r.score,
      r => -rules.earlier(r),
    )[0];
  }
  leave(id: number) {
    const seat = this.seats.find(id);
    if (seat) {
      seat.late = 0;
      this.diary?.note('leave', seat);
    }
  }
  watch() {
    this.fresh = true;
  }
  remove(id: number) {
    const seat = this.seats.find(id);
    if (!seat || this.phase.is('over')) return;
    const vacate = () => {
      const was = { ...seat };
      this.fresh = true;
      this.seats.vacate(seat);
      this.diary?.note('remove', was, seat.id);
    };
    if (this.ctx.settings.robots) {
      vacate();
      return;
    }
    // Without robots the seat goes, and so that teams stay even, so does a robot against them. If there is none, one
    // takes the seat after all.
    const even = this.teams && this.seats.people.length > 1 && this.count(1 - seat.team) >= this.count(seat.team);
    const extra = even ? this.seats.robots.find(r => r.team !== seat.team) : undefined;
    if (even && !extra) {
      vacate();
      return;
    }
    this.diary?.note('remove', seat);
    this.dismiss(seat);
    if (extra) {
      this.diary?.note('gone', extra);
      this.dismiss(extra);
    }
  }
  private dismiss(seat: Seat) {
    this.spill(seat, 0);
    this.seats.drop(seat);
    this.pinsOut = this.pinsOut.filter(p => p.by !== seat.id);
  }

  tick() {
    const { phase } = this;
    const elapsed = phase.tick();
    this.time += TICK;
    if (phase.is('ready')) {
      if (elapsed) this.begin();
    } else if (phase.is('play')) {
      this.play();
      this.diary?.tick();
      if (phase.left <= rules.HURRY + 1 && !this.lap) this.lastLap();
      if (elapsed) this.finish();
    } else if (elapsed) {
      this.result = rules.headline(this.teams ? this.won : [], this.seats.list, id => this.names.get(id) ?? '');
      this.diary?.end(this.result);
    }
  }
  private begin() {
    this.phase.enter('play', this.ctx.settings.minutes * 60);
    for (const seat of this.seats.list) seat.inbox.listen();
    this.diary?.phase('play');
  }
  private finish() {
    this.names = new Map(this.seats.list.map(s => [s.id, this.seats.name(s.id)]));
    this.phase.enter('over', rules.OVER);
    this.diary?.phase('over');
    endMusic(this.ctx, this.winners().length === 1 ? 'homeward' : 'becalmed', {
      seed: this.seed,
      start: this.lastBeat(),
      fanfare: rules.OVER,
    });
  }
  /** The song's last lap is as long as the last of the match, and starts on the bar that has them end together. */
  private lastLap() {
    const { music } = this.ctx;
    const due = music.now() + AHEAD + this.phase.left - rules.HURRY;
    this.lap = music.cue('gale', this.song + Math.round((due - this.song) / BEAT) * BEAT, this.seed).start;
  }
  /** The beat after it, unless the clocks have drifted too far apart to wait for it, or to go back. */
  private lastBeat() {
    const now = this.ctx.music.now();
    const end = this.lap + rules.HURRY;
    return Math.max(now + 0.02, end - now < 0.3 ? end : now + AHEAD);
  }
  private play() {
    const { list } = this.seats;
    let look: Look | null = null;
    // Robots all look before anyone moves.
    for (const seat of list) {
      if (!this.flown(seat)) {
        if (seat.out) {
          seat.inbox.idle();
          seat.controls = physics.IDLE;
        }
      } else {
        seat.late = 0;
        if (seat.rally && !seat.out) seat.assisted = 1 + Math.floor(seat.score / course.GATES.length);
        seat.controls = seat.out
          ? physics.IDLE
          : this.racing
            ? course.steer(seat.b, seat.score, seat.color, this.ctx.settings.skill, seat.leg)
            : think(seat.id, (look ??= this.look()), seat.brain, this.ctx.settings.skill);
      }
    }
    for (const seat of list) this.fly(seat);
    this.ticks++;
    if (this.racing) return;
    for (const seat of list) this.hangUp(seat);
    for (const seat of list) {
      if (!seat.out) {
        this.cutters(seat);
        this.collect(seat);
      }
    }
    this.shoot();
    this.drift();
    this.hoopTick();
    for (const peg of this.pegs) {
      if (peg.wait && (peg.wait = Math.max(0, peg.wait - TICK)) === 0) this.tally.hung++;
    }
  }
  /** Whether a robot flies it: its own, or one standing in for somebody who isn't there. */
  flown(seat: Seat) {
    return !this.seats.connected(seat.id) || seat.inbox.silent;
  }
  private fly(seat: Seat) {
    seat.safe = Math.max(0, seat.safe - TICK);
    seat.rest = Math.max(0, seat.rest - TICK);
    seat.cool = Math.max(0, seat.cool - TICK);
    if (seat.pins < rules.PINS && (seat.pinIn += TICK) >= rules.REPIN) {
      seat.pins++;
      seat.pinIn = 0;
    }
    if (seat.out) {
      if ((seat.out = Math.max(0, seat.out - TICK)) === 0) this.back(seat);
      return;
    }
    seat.b.n = seat.kinds.length;
    const from = seat.rally ? { x: seat.b.x, y: seat.b.y, z: seat.b.z } : null;
    const { controls, crashed } = seat.inbox.fly(seat.b, this.flown(seat) ? seat.controls : undefined);
    seat.controls = controls;
    if (crashed) {
      this.crash(seat);
      return;
    }
    this.skim(seat);
    if (seat.rally && from) {
      seat.leg += TICK;
      const g = course.gate(seat.score);
      if (course.crosses(g, from, seat.b)) {
        seat.leg = 0;
        const lap = course.pass(seat.rally, ++seat.score, this.time);
        this.say({ e: 'gate', id: seat.id, score: seat.score, lap, p: this.at(g) }, true);
      } else if (controls.fire) seat.out = rules.OUT;
    } else if (seat.controls.fire && seat.pins && !seat.cool) this.fire(seat);
  }
  /** In the air again after a crash. */
  private back(seat: Seat) {
    seat.b = seat.rally ? course.restart(seat.score, seat.color) : this.door(seat.team);
    seat.safe = rules.SHIELD;
    seat.life++;
    seat.leg = 0;
    seat.trail.reset();
    seat.brain.until = 0;
  }
  /** Says so when it touches the ground or the sea, though not again at once. */
  private skim(seat: Seat) {
    const { b: plane } = seat;
    seat.touch = Math.max(0, seat.touch - TICK);
    if (seat.touch) return;
    const floor = land.ground(plane.x, plane.z);
    const sea = floor < 0.2;
    if (plane.y > (sea ? physics.SKIM : floor + physics.CLEAR) + 0.01) return;
    seat.touch = 0.6;
    this.say({ e: sea ? 'splash' : 'scrape', id: seat.id, p: this.at(plane) });
  }
  private crash(seat: Seat) {
    const where = this.at(seat.b);
    seat.out = rules.OUT;
    this.tally.crashes++;
    this.say({ e: 'crash', id: seat.id, n: seat.kinds.length, p: where }, true);
    this.spill(seat, 0);
  }
  private hangUp(seat: Seat) {
    seat.hang = seat.past[this.ticks % BACK] ??= [];
    if (seat.out) {
      seat.hang.length = 0;
      return;
    }
    seat.trail.push(seat.b.x, seat.b.y, seat.b.z);
    seat.trail.hang(seat.b.x, seat.b.y, seat.b.z, seat.kinds.length, seat.hang);
  }
  /** Everything from piece `i` of their line falls. */
  private spill(seat: Seat, first: number) {
    const gone = seat.kinds.splice(first);
    gone.forEach((kind, j) => {
      const at = 3 + (first + j) * 3;
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 5;
      const x = seat.hang[at] ?? seat.b.x;
      const y = seat.hang[at + 1] ?? seat.b.y;
      const z = seat.hang[at + 2] ?? seat.b.z;
      this.loose.push({
        id: ++this.made,
        kind,
        x,
        y: Math.max(y, land.surface(x, z) + 6),
        z,
        vx: Math.cos(angle) * speed - Math.sin(seat.b.yaw) * 10,
        vz: Math.sin(angle) * speed - Math.cos(seat.b.yaw) * 10,
        t: this.time,
        by: seat.id,
        rest: 0,
      });
    });
    seat.b.n = seat.kinds.length;
    if (gone.length) this.changed = true;
    return gone.length;
  }
  private open(seat: Seat, by: Seat) {
    return rules.rivals(seat, by) && !seat.out && !seat.safe && !seat.rest && seat.kinds.length > 0;
  }
  private cut(seat: Seat, by: Seat, first: number, where: rules.Vec, pin: boolean) {
    const lost = this.spill(seat, first);
    seat.rest = rules.CUT_REST;
    by.cuts++;
    this.tally[pin ? 'pin' : 'wing']++;
    this.say({ e: 'cut', by: by.id, on: seat.id, n: lost, p: where, pin }, true);
  }
  /** Their wings, against everyone's lines. */
  private cutters(seat: Seat) {
    const { b: plane } = seat;
    for (const other of this.seats.list) {
      if (
        !this.open(other, seat) ||
        Math.hypot(other.b.x - plane.x, other.b.y - plane.y, other.b.z - plane.z) > lengthOf(other.kinds.length) + 45
      )
        continue;
      const line = this.line(other, seat.late);
      const piece = clipped(line, other.kinds.length, plane);
      if (piece >= 0)
        this.cut(
          other,
          seat,
          piece,
          line.slice(3 + piece * 3, 6 + piece * 3).map(n => round(n, 10)) as rules.Vec,
          false,
        );
    }
  }
  private collect(seat: Seat) {
    this.takeOffPegs(seat);
    this.catchFalling(seat);
    this.deliver(seat);
    seat.b.n = seat.kinds.length;
  }
  private takeOffPegs(seat: Seat) {
    for (const p of this.pegs) {
      if (p.wait || seat.kinds.length >= rules.FULL || !near(seat.b, p.peg, rules.REACH)) continue;
      p.wait = rules.REHANG;
      seat.kinds.push(p.peg.kind);
      this.tally.taken++;
      this.say({ e: 'take', id: seat.id, p: this.at(p.peg) });
    }
  }
  private catchFalling(seat: Seat) {
    for (let i = this.loose.length - 1; i >= 0; i--) {
      const piece = this.loose[i];
      if (seat.kinds.length >= rules.FULL || (piece.by === seat.id && this.time - piece.t < rules.VICTIM)) continue;
      const at = falling(piece, this.time);
      if (!near(seat.b, at, rules.CATCH)) continue;
      this.loose.splice(i, 1);
      seat.kinds.push(piece.kind);
      this.changed = true;
      this.tally.caught++;
      this.say({ e: 'catch', id: seat.id, p: this.at(at) }, false, piece.by);
    }
  }
  private deliver(seat: Seat) {
    const spot = land.spots()[this.hoop.at];
    const delivered = seat.kinds.length;
    if (!delivered || !near(seat.b, spot, land.HOOP)) return;
    seat.score += delivered;
    seat.best = Math.max(seat.best, delivered);
    if (this.teams) this.won[seat.team] += delivered;
    seat.kinds = [];
    this.tally.delivered += delivered;
    this.tally.banks++;
    this.say({ e: 'bank', id: seat.id, n: delivered, p: this.at(spot) }, true);
  }
  private fire(seat: Seat) {
    const { b: plane } = seat;
    const velocity = aim(
      plane,
      this.seats.list
        .filter(other => this.open(other, seat))
        .map(other => ({ hang: this.line(other, seat.late), yaw: other.b.yaw, v: other.b.v })),
    );
    const p: Pin = {
      by: seat.id,
      x: plane.x,
      y: plane.y,
      z: plane.z,
      vx: velocity[0],
      vy: velocity[1],
      vz: velocity[2],
      age: 0,
      late: seat.late,
    };
    seat.pins--;
    seat.cool = rules.PIN_REST;
    this.pinsOut.push(p);
    this.say({ e: 'pin', id: seat.id, p: this.at(plane), v: velocity.map(n => round(n, 10)) as rules.Vec });
  }
  private shoot() {
    this.pinsOut = this.pinsOut.filter(pin => {
      const by = this.seats.find(pin.by);
      const x = pin.x;
      const y = pin.y;
      const z = pin.z;
      pin.x += pin.vx * TICK;
      pin.y += pin.vy * TICK;
      pin.z += pin.vz * TICK;
      pin.age += TICK;
      if (!by || pin.age > rules.PIN_LIFE || pin.y < land.surface(pin.x, pin.z)) return false;
      for (const other of this.seats.list) {
        if (
          !this.open(other, by) ||
          physics.dodging(other.b) ||
          Math.hypot(other.b.x - x, other.b.y - y, other.b.z - z) > lengthOf(other.kinds.length) + 25
        )
          continue;
        const piece = struck(
          this.line(other, pin.late),
          other.kinds.length,
          rules.PIN_REACH,
          x,
          y,
          z,
          pin.x,
          pin.y,
          pin.z,
        );
        if (piece >= 0) {
          this.cut(other, by, piece, this.at(pin), true);
          return false;
        }
      }
      return true;
    });
  }
  private drift() {
    const n = this.loose.length;
    this.loose = this.loose.filter(l => !falling(l, this.time).down || (l.rest += TICK) < rules.LIE);
    if (this.loose.length !== n) {
      this.tally.lost += n - this.loose.length;
      this.changed = true;
    }
  }
  private hoopTick() {
    const hoop = this.hoop;
    const was = hoop.left;
    hoop.left -= TICK;
    if (was > rules.WARN && hoop.left <= rules.WARN) this.say({ e: 'warn' }, true);
    if (hoop.left > 0) return;
    this.hoop = { at: hoop.next, next: this.another(hoop.next), left: rules.STAY };
    this.say({ e: 'move' }, true);
  }
  private at(p: Point): rules.Vec {
    return [round(p.x, 10), round(p.y, 10), round(p.z, 10)];
  }
  private look(): Look {
    return {
      time: this.time,
      left: this.phase.left,
      planes: this.seats.list.map(seat => ({
        id: seat.id,
        team: seat.team,
        out: seat.out > 0,
        safe: seat.safe > 0,
        b: seat.b,
        hang: seat.hang,
      })),
      pegs: this.pegs.map(peg => ({ peg: peg.peg, up: !peg.wait })),
      loose: this.loose.map(piece => ({ ...falling(piece, this.time), id: piece.id })),
      spot: land.spots()[this.hoop.at],
      nextSpot: land.spots()[this.hoop.next],
      hoopLeft: this.hoop.left,
    };
  }
  private winners(): unknown[] {
    return this.teams ? leaders([0, 1], t => this.won[t]) : leaders(this.seats.list, s => s.score, rules.earlier);
  }

  view(): rules.View {
    const { fresh, changed } = this;
    this.fresh = this.changed = false;
    return {
      time: round(this.time),
      clock: this.ctx.music.now(),
      phase: this.phase.name,
      left: round(this.phase.left, 100),
      ...(this.racing && { rally: true as const }),
      hoop: { ...this.hoop, left: round(this.hoop.left, 100) },
      pegs: rules.packed(this.pegs.map(p => !p.wait)),
      teams: this.teams ? [...this.won] : [],
      players: [...this.seats.list].sort(byId).map(seat => {
        const { b: plane } = seat;
        const { off } = seat.inbox;
        const on = !seat.out && physics.boosting(plane, seat.controls);
        return {
          id: seat.id,
          color: seat.color,
          team: seat.team,
          score: seat.score,
          ...(seat.rally && { rally: { ...seat.rally } }),
          kinds: seat.kinds.join(''),
          life: seat.life,
          f:
            (seat.out ? rules.IS_OUT : 0) |
            (seat.safe ? rules.SAFE : 0) |
            (on ? rules.BOOSTING : 0) |
            (plane.side < 0 ? rules.LEFT : 0),
          p: [
            round(plane.x + off.get(0), 100),
            round(plane.y + off.get(1), 100),
            round(plane.z + off.get(2), 100),
            round(turn(plane.yaw + off.get(3))),
            round(plane.pitch + off.get(4)),
            round(plane.w, 100),
            round(plane.roll, 100),
          ],
        };
      }),
      loose: fresh || changed ? this.loose.map(({ by: _, rest: __, ...l }) => tidy(l, 100)) : null,
      trails:
        fresh && !this.racing
          ? this.seats.list
              .filter(seat => !seat.out)
              .map(seat => ({ id: seat.id, pts: seat.trail.pts.flatMap(p => this.at(p)) }))
          : null,
      events: this.events.take(),
      deeds: this.phase.is('over')
        ? this.seats.list.map(({ id, best, cuts }) => ({ id, name: this.names.get(id) ?? '', best, cuts }))
        : null,
    };
  }
  viewFor(id: number): rules.Own {
    const seat = this.seats.find(id);
    return {
      ...(seat?.assisted && { assisted: seat.assisted }),
      ack: seat?.inbox.ack ?? 0,
      me: seat && !seat.out ? tidy(seat.inbox.known(seat.b), 10000) : null,
      pins: this.racing ? 0 : (seat?.pins ?? 0),
      pinIn: seat && seat.pins < rules.PINS ? round(seat.pinIn / rules.REPIN, 100) : 0,
      out: round(seat?.out ?? 0, 100),
      life: seat?.life ?? 0,
    };
  }
}

export const hungOutToDry = rules.GAME.server({ input: read, start: ctx => new HungOutToDryMatch(ctx), wire });
