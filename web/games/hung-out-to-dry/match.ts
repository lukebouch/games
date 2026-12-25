import * as rules from './rules.ts';
import * as land from './land.ts';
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

type Seat = {
  id: number;
  color: number;
  team: number;
  score: number;
  inbox: Controls;
  k: physics.Control;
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
const songs = new NotTwice();
type Pin = { by: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; late: number };
type Drop = rules.Loose & { by: number; rest: number };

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
    this.tally.hung = this.pegs.length;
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
          inbox: new Controls(),
          k: physics.IDLE,
          b: this.start(team),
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
    const c = ctx.music.cue('taxi', undefined, this.seed);
    this.song = ctx.music.cue('breeze', c.start + rules.READY, this.seed).start;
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
        Mode: this.teams ? 'Two teams' : 'Free for all',
        ...(this.teams
          ? { Red: this.won[rules.RED], Blue: this.won[rules.BLUE] }
          : { Delivered: this.tally.delivered }),
        Crashes: this.tally.crashes,
      },
      players: this.seats.list.map(s => ({
        id: s.id,
        name: this.names.get(s.id) ?? this.seats.name(s.id),
        stats: {
          ...(this.teams && { Team: rules.TEAM_NAMES[s.team] }),
          Pilot: this.flown(s) ? 'Robot' : 'Player',
          Delivered: s.score,
          Carrying: s.kinds.length,
          'Best delivery': s.best,
          Cuts: s.cuts,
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
      worst: r => ranked(r, s => -s.score)[0],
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
    // Each team is together on its own side of the row, filled from the middle, so neither is nearer anything.
    const order =
      team === rules.SOLO
        ? [0, 1, 2, 3, 4, 5, 6, 7]
        : team === this.west
          ? [3, 2, 1, 0, 4, 5, 6, 7]
          : [4, 5, 6, 7, 3, 2, 1, 0];
    const d = land.doors()[0];
    const free = order.find(i => !this.seats.list.some(s => Math.abs(s.b.x - (d.x + (i - 3.5) * 22)) < 1)) ?? 0;
    return physics.newBody(d.x + (free - 3.5) * 22, d.y + (free % 2) * 8, d.z + (free % 2) * 14, d.yaw);
  }
  /** The way in that is furthest from everybody, or from everybody on the other team. */
  private door(of: number): physics.Body {
    const up = this.seats.list.filter(s => !s.out && (of === rules.SOLO || s.team !== of));
    const d = ranked(
      land.doors(),
      d => Math.min(400, ...up.map(s => Math.hypot(s.b.x - d.x, s.b.z - d.z))) + Math.random() * 120,
    )[0];
    return physics.newBody(d.x, d.y, d.z, d.yaw);
  }
  /** Somewhere for the hoop to go from there that isn't close by. */
  private another(at: number) {
    const all = land.spots();
    const was = all[at];
    return pick([...all.keys()].filter(i => Math.hypot(all[i].x - was.x, all[i].z - was.z) > 80));
  }

  input(id: number, { seq, at, ...k }: rules.Input) {
    const s = this.seats.find(id);
    s?.inbox.push(seq, k);
    // Evened out, as they don't come evenly.
    if (s && Number.isFinite(at))
      s.late += (clamp((this.time - (at as number) / 100 - USUAL) / TICK, 0, BACK - 1) - s.late) * 0.1;
  }
  /** Someone's line, as it was so many ticks ago. */
  private line(s: Seat, late: number) {
    return s.past[(this.ticks + BACK - Math.round(late)) % BACK] ?? s.hang;
  }
  /**
   * Someone back gets their seat. Someone new takes over the robot doing worst, if there are robots to spare. Once it
   * is over nobody has a part in it who hadn't before.
   */
  join(id: number, color: number) {
    this.fresh = true;
    if (this.phase.is('over') && !this.seats.find(id)) return;
    let took: number | undefined;
    const s =
      this.seats.find(id) ??
      this.seats.newcomer(id, color, robots => {
        const r = this.toTake(robots);
        took = r?.id;
        return r;
      });
    this.diary?.note('join', s, took);
    s.inbox.reset();
    s.late = 0;
    this.even();
  }
  /** One more robot if the teams need it, even if every color is spoken for. */
  private even() {
    if (this.teams && this.seats.people.length > 1 && this.count(0) !== this.count(1)) {
      const r = this.seats.addRobot();
      this.diary?.note('robot', r);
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
    )[0];
  }
  leave(id: number) {
    const s = this.seats.find(id);
    if (s) {
      s.late = 0;
      this.diary?.note('leave', s);
    }
  }
  watch() {
    this.fresh = true;
  }
  remove(id: number) {
    const s = this.seats.find(id);
    if (!s || this.phase.is('over')) return;
    const vacate = () => {
      const was = { ...s };
      this.fresh = true;
      this.seats.vacate(s);
      this.diary?.note('remove', was, s.id);
    };
    if (this.ctx.settings.robots) {
      vacate();
      return;
    }
    // Without robots the seat goes, and so that teams stay even, so does a robot against them. If there is none, one
    // takes the seat after all.
    const even = this.teams && this.seats.people.length > 1 && this.count(1 - s.team) >= this.count(s.team);
    const extra = even ? this.seats.robots.find(r => r.team !== s.team) : undefined;
    if (even && !extra) {
      vacate();
      return;
    }
    this.diary?.note('remove', s);
    this.dismiss(s);
    if (extra) {
      this.diary?.note('gone', extra);
      this.dismiss(extra);
    }
  }
  private dismiss(s: Seat) {
    this.spill(s, 0);
    this.seats.drop(s);
    this.pinsOut = this.pinsOut.filter(p => p.by !== s.id);
  }

  tick() {
    const { phase } = this;
    const up = phase.tick();
    this.time += TICK;
    if (phase.is('ready')) {
      if (up) {
        phase.enter('play', this.ctx.settings.minutes * 60);
        for (const s of this.seats.list) s.inbox.listen();
        this.diary?.phase('play');
      }
      return;
    }
    if (phase.is('over')) {
      if (up) {
        this.result = rules.headline(this.teams ? this.won : [], this.seats.list, id => this.names.get(id) ?? '');
        this.diary?.end(this.result);
      }
      return;
    }
    this.play();
    this.diary?.tick();
    if (phase.left <= rules.HURRY + 1 && !this.lap) this.lastLap();
    if (up) {
      this.names = new Map(this.seats.list.map(s => [s.id, this.seats.name(s.id)]));
      phase.enter('over', rules.OVER);
      this.diary?.phase('over');
      endMusic(this.ctx, this.winners().length === 1 ? 'homeward' : 'becalmed', {
        seed: this.seed,
        start: this.finish(),
        fanfare: rules.OVER,
      });
    }
  }
  /** The song's last lap is as long as the last of the match, and starts on the bar that has them end together. */
  private lastLap() {
    const { music } = this.ctx;
    const due = music.now() + AHEAD + this.phase.left - rules.HURRY;
    this.lap = music.cue('gale', this.song + Math.round((due - this.song) / BEAT) * BEAT, this.seed).start;
  }
  /** The beat after it, unless the clocks have drifted too far apart to wait for it, or to go back. */
  private finish() {
    const now = this.ctx.music.now();
    const end = this.lap + rules.HURRY;
    return Math.max(now + 0.02, end - now < 0.3 ? end : now + AHEAD);
  }
  private play() {
    const { list } = this.seats;
    let look: Look | null = null;
    // Robots all look before anyone moves.
    for (const s of list) {
      if (!this.flown(s)) {
        if (s.out) {
          s.inbox.idle();
          s.k = physics.IDLE;
        }
      } else {
        s.late = 0;
        s.k = s.out ? physics.IDLE : think(s.id, (look ??= this.look()), s.brain, this.ctx.settings.skill);
      }
    }
    for (const s of list) this.fly(s);
    this.ticks++;
    for (const s of list) this.hangUp(s);
    for (const s of list) {
      if (!s.out) {
        this.cutters(s);
        this.collect(s);
      }
    }
    this.shoot();
    this.drift();
    this.hoopTick();
    for (const p of this.pegs) {
      if (p.wait && (p.wait = Math.max(0, p.wait - TICK)) === 0) this.tally.hung++;
    }
  }
  /** Whether a robot flies it: its own, or one standing in for somebody who isn't there. */
  flown(s: Seat) {
    return !this.seats.connected(s.id) || s.inbox.silent;
  }
  private fly(s: Seat) {
    s.safe = Math.max(0, s.safe - TICK);
    s.rest = Math.max(0, s.rest - TICK);
    s.cool = Math.max(0, s.cool - TICK);
    if (s.pins < rules.PINS && (s.pinIn += TICK) >= rules.REPIN) {
      s.pins++;
      s.pinIn = 0;
    }
    if (s.out) {
      if ((s.out = Math.max(0, s.out - TICK)) === 0) {
        s.b = this.door(s.team);
        s.safe = rules.SHIELD;
        s.life++;
        s.trail.reset();
        s.brain.until = 0;
      }
      return;
    }
    s.b.n = s.kinds.length;
    const { k, crashed } = s.inbox.fly(s.b, this.flown(s) ? s.k : undefined);
    s.k = k;
    if (crashed) {
      this.crash(s);
      return;
    }
    s.touch = Math.max(0, s.touch - TICK);
    const sea = land.ground(s.b.x, s.b.z) < 0.2;
    if (!s.touch && (sea ? s.b.y <= physics.SKIM + 0.01 : s.b.y <= land.ground(s.b.x, s.b.z) + physics.CLEAR + 0.01)) {
      s.touch = 0.6;
      this.say({ e: sea ? 'splash' : 'scrape', id: s.id, p: this.at(s.b) });
    }
    if (s.k.fire && s.pins && !s.cool) this.fire(s);
  }
  private crash(s: Seat) {
    const p = this.at(s.b);
    s.out = rules.OUT;
    this.tally.crashes++;
    this.say({ e: 'crash', id: s.id, n: s.kinds.length, p }, true);
    this.spill(s, 0);
  }
  private hangUp(s: Seat) {
    s.hang = s.past[this.ticks % BACK] ??= [];
    if (s.out) {
      s.hang.length = 0;
      return;
    }
    s.trail.push(s.b.x, s.b.y, s.b.z);
    s.trail.hang(s.b.x, s.b.y, s.b.z, s.kinds.length, s.hang);
  }
  /** Everything from piece `i` of their line falls. */
  private spill(s: Seat, i: number) {
    const gone = s.kinds.splice(i);
    gone.forEach((kind, j) => {
      const o = 3 + (i + j) * 3;
      const a = Math.random() * Math.PI * 2;
      const v = 2 + Math.random() * 5;
      const x = s.hang[o] ?? s.b.x;
      const y = s.hang[o + 1] ?? s.b.y;
      const z = s.hang[o + 2] ?? s.b.z;
      this.loose.push({
        id: ++this.made,
        kind,
        x,
        y: Math.max(y, land.surface(x, z) + 6),
        z,
        vx: Math.cos(a) * v - Math.sin(s.b.yaw) * 10,
        vz: Math.sin(a) * v - Math.cos(s.b.yaw) * 10,
        t: this.time,
        by: s.id,
        rest: 0,
      });
    });
    s.b.n = s.kinds.length;
    if (gone.length) this.changed = true;
    return gone.length;
  }
  private open(s: Seat, by: Seat) {
    return rules.rivals(s, by) && !s.out && !s.safe && !s.rest && s.kinds.length > 0;
  }
  private cut(s: Seat, by: Seat, i: number, p: rules.Vec, pin: boolean) {
    const n = this.spill(s, i);
    s.rest = rules.CUT_REST;
    by.cuts++;
    this.tally[pin ? 'pin' : 'wing']++;
    this.say({ e: 'cut', by: by.id, on: s.id, n, p, pin }, true);
  }
  /** Their wings, against everyone's lines. */
  private cutters(s: Seat) {
    const { b } = s;
    for (const o of this.seats.list) {
      if (!this.open(o, s) || Math.hypot(o.b.x - b.x, o.b.y - b.y, o.b.z - b.z) > lengthOf(o.kinds.length) + 45)
        continue;
      const l = this.line(o, s.late);
      const i = clipped(l, o.kinds.length, b);
      if (i >= 0) this.cut(o, s, i, l.slice(3 + i * 3, 6 + i * 3).map(n => round(n, 10)) as rules.Vec, false);
    }
  }
  private collect(s: Seat) {
    const { b } = s;
    const near = (p: { x: number; y: number; z: number }, r: number) =>
      Math.abs(p.x - b.x) < r && Math.abs(p.z - b.z) < r && Math.hypot(p.x - b.x, p.y - b.y, p.z - b.z) < r;
    for (const p of this.pegs) {
      if (!p.wait && s.kinds.length < rules.FULL && near(p.peg, rules.REACH)) {
        p.wait = rules.REHANG;
        s.kinds.push(p.peg.kind);
        this.tally.taken++;
        this.say({ e: 'take', id: s.id, p: this.at(p.peg) });
      }
    }
    for (let i = this.loose.length - 1; i >= 0; i--) {
      const l = this.loose[i];
      if (s.kinds.length >= rules.FULL || (l.by === s.id && this.time - l.t < rules.VICTIM)) continue;
      const at = falling(l, this.time);
      if (!near(at, rules.CATCH)) continue;
      this.loose.splice(i, 1);
      s.kinds.push(l.kind);
      this.changed = true;
      this.tally.caught++;
      this.say({ e: 'catch', id: s.id, p: this.at(at) }, false, l.by);
    }
    const spot = land.spots()[this.hoop.at];
    const n = s.kinds.length;
    if (n && near(spot, land.HOOP)) {
      s.score += n;
      s.best = Math.max(s.best, n);
      if (this.teams) this.won[s.team] += n;
      s.kinds = [];
      this.tally.delivered += n;
      this.tally.banks++;
      this.say({ e: 'bank', id: s.id, n, p: this.at(spot) }, true);
    }
    s.b.n = s.kinds.length;
  }
  private fire(s: Seat) {
    const { b } = s;
    const v = aim(
      b,
      this.seats.list.filter(o => this.open(o, s)).map(o => ({ hang: this.line(o, s.late), yaw: o.b.yaw, v: o.b.v })),
    );
    const p: Pin = { by: s.id, x: b.x, y: b.y, z: b.z, vx: v[0], vy: v[1], vz: v[2], t: 0, late: s.late };
    s.pins--;
    s.cool = rules.PIN_REST;
    this.pinsOut.push(p);
    this.say({ e: 'pin', id: s.id, p: this.at(b), v: v.map(n => round(n, 10)) as rules.Vec });
  }
  private shoot() {
    this.pinsOut = this.pinsOut.filter(p => {
      const by = this.seats.find(p.by);
      const x = p.x;
      const y = p.y;
      const z = p.z;
      p.x += p.vx * TICK;
      p.y += p.vy * TICK;
      p.z += p.vz * TICK;
      p.t += TICK;
      if (!by || p.t > rules.PIN_LIFE || p.y < land.surface(p.x, p.z)) return false;
      for (const o of this.seats.list) {
        if (
          !this.open(o, by) ||
          physics.dodging(o.b) ||
          Math.hypot(o.b.x - x, o.b.y - y, o.b.z - z) > lengthOf(o.kinds.length) + 25
        )
          continue;
        const i = struck(this.line(o, p.late), o.kinds.length, rules.PIN_REACH, x, y, z, p.x, p.y, p.z);
        if (i >= 0) {
          this.cut(o, by, i, this.at(p), true);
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
    const h = this.hoop;
    const was = h.left;
    h.left -= TICK;
    if (was > rules.WARN && h.left <= rules.WARN) this.say({ e: 'warn' }, true);
    if (h.left > 0) return;
    this.hoop = { at: h.next, next: this.another(h.next), left: rules.STAY };
    this.say({ e: 'move' }, true);
  }
  private at(p: { x: number; y: number; z: number }): rules.Vec {
    return [round(p.x, 10), round(p.y, 10), round(p.z, 10)];
  }
  private look(): Look {
    return {
      time: this.time,
      left: this.phase.left,
      planes: this.seats.list.map(s => ({
        id: s.id,
        team: s.team,
        out: s.out > 0,
        safe: s.safe > 0,
        b: s.b,
        hang: s.hang,
      })),
      pegs: this.pegs.map(p => ({ peg: p.peg, up: !p.wait })),
      loose: this.loose.map(l => ({ ...falling(l, this.time), id: l.id })),
      spot: land.spots()[this.hoop.at],
      nextSpot: land.spots()[this.hoop.next],
      hoopLeft: this.hoop.left,
    };
  }
  private winners(): unknown[] {
    return this.teams ? leaders([0, 1], t => this.won[t]) : leaders(this.seats.list, s => s.score);
  }

  view(): rules.View {
    const { fresh, changed } = this;
    this.fresh = this.changed = false;
    return {
      time: round(this.time),
      clock: this.ctx.music.now(),
      phase: this.phase.name,
      left: round(this.phase.left, 100),
      hoop: { ...this.hoop, left: round(this.hoop.left, 100) },
      pegs: rules.packed(this.pegs.map(p => !p.wait)),
      teams: this.teams ? [...this.won] : [],
      players: [...this.seats.list].sort(byId).map(s => {
        const { b } = s;
        const { off } = s.inbox;
        const on = !s.out && physics.boosting(b, s.k);
        return {
          id: s.id,
          color: s.color,
          team: s.team,
          score: s.score,
          kinds: s.kinds.join(''),
          life: s.life,
          f:
            (s.out ? rules.IS_OUT : 0) |
            (s.safe ? rules.SAFE : 0) |
            (on ? rules.BOOSTING : 0) |
            (b.side < 0 ? rules.LEFT : 0),
          p: [
            round(b.x + off.get(0), 100),
            round(b.y + off.get(1), 100),
            round(b.z + off.get(2), 100),
            round(turn(b.yaw + off.get(3))),
            round(b.pitch + off.get(4)),
            round(b.w, 100),
            round(b.roll, 100),
          ],
        };
      }),
      loose: fresh || changed ? this.loose.map(({ by: _, rest: __, ...l }) => tidy(l, 100)) : null,
      trails: fresh
        ? this.seats.list.filter(s => !s.out).map(s => ({ id: s.id, pts: s.trail.pts.flatMap(p => this.at(p)) }))
        : null,
      events: this.events.take(),
      deeds: this.phase.is('over')
        ? this.seats.list.map(({ id, best, cuts }) => ({ id, name: this.names.get(id) ?? '', best, cuts }))
        : null,
    };
  }
  viewFor(id: number): rules.Own {
    const s = this.seats.find(id);
    return {
      ack: s?.inbox.ack ?? 0,
      me: s && !s.out ? tidy(s.inbox.known(s.b), 10000) : null,
      pins: s?.pins ?? 0,
      pinIn: s && s.pins < rules.PINS ? round(s.pinIn / rules.REPIN, 100) : 0,
      out: round(s?.out ?? 0, 100),
      life: s?.life ?? 0,
    };
  }
}

export const hungOutToDry = rules.GAME.server({ input: read, start: ctx => new HungOutToDryMatch(ctx), wire });
