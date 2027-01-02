import { read } from './input.ts';
import { advance, cast, combine, IDLE, launch, RANGE, rescue, RETURN, type Control } from './physics.ts';
import { course, type Route } from './river.ts';
import { guide } from './robot.ts';
import {
  GAME,
  NAMES,
  OVER,
  READY,
  RIVERS,
  target,
  type Event,
  type Input,
  type Own,
  type Phase,
  type Rower,
  type Settings,
  type View,
} from './rules.ts';
import { TICK } from '../../shared/protocol.ts';
import type { GameMatch, ServerContext } from '../../kit/game.ts';
import { round, tidy } from '../../kit/math.ts';
import { comings, who } from '../../kit/match/diary.ts';
import { Events } from '../../kit/match/events.ts';
import { Journal } from '../../kit/match/journal.ts';
import { countIn, endMusic, generated, shift } from '../../kit/match/music.ts';
import { Phases } from '../../kit/match/phase.ts';
import { Seats } from '../../kit/match/seats.ts';
import { edges, Inbox } from '../../kit/net/inbox.ts';

const LEGEND = {
  match:
    'River, seed and settings to lay out the route. x is across the river, d is metres downstream. Pups and rocks count from zero.',
  at: 'Position once a second.',
  cast: 'A life ring thrown to a pup or into open water (pup -1).',
  pickup: 'The raft passed close enough to pick up a pup.',
  miss: 'A pup slipped out of reach.',
  bump: 'A rock broke the streak.',
  ...comings(),
};

function rower(id: number, color: number): Rower {
  return { id, color, dx: 0, dy: 0, bot: false, rest: 0, casts: 0, saves: 0 };
}
const seat = (id: number, color: number) => ({
  ...rower(id, color),
  held: false,
  inbox: new Inbox<Control>(IDLE, edges('cast')),
});
type Seat = ReturnType<typeof seat>;

class Rescue implements GameMatch<View, Own, Input> {
  result: string | null = null;
  readonly phase = new Phases<Phase>('ready', READY);
  readonly raft = launch();
  readonly route: Route;
  private ticks = 0;
  private seats: Seats<Seat>;
  private events = new Events<Event>();
  private ctx: ServerContext<Settings>;
  private diary: Journal;

  constructor(ctx: ServerContext<Settings>) {
    this.ctx = ctx;
    const { river, pups, robots } = ctx.settings;
    this.route = course(Math.floor(Math.random() * 0x7fffffff), river, pups);
    this.seats = new Seats(ctx, seat, NAMES);
    this.seats.addPeople();
    this.seats.staff(robots);
    this.diary = new Journal(LEGEND, () => this.ticks, {
      river: RIVERS[river],
      seed: this.route.seed,
      settings: ctx.settings,
      pups: this.route.pups.map(p => tidy(p)),
      players: this.seats.list.map(s => who(s.id, this.seats.name(s.id))),
    });
    countIn(ctx, READY, 'stroll', { seed: generated() });
  }

  join(id: number, color: number) {
    const s =
      this.seats.find(id) ??
      this.seats.newcomer(
        id,
        color,
        robots => robots[0],
        s => Object.assign(s, rower(id, color)),
      );
    s.inbox.reset();
    s.held = false;
    this.diary.write('join', who(id, this.seats.name(id)));
  }
  leave(id: number) {
    this.diary.write('leave', { id });
  }
  remove(id: number) {
    const s = this.seats.find(id);
    if (!s) return;
    this.diary.write('remove', { id });
    if (this.ctx.settings.robots) {
      this.seats.vacate(s);
      Object.assign(s, rower(s.id, s.color));
      s.inbox.reset();
      s.held = false;
    } else this.seats.drop(s);
  }
  input(id: number, { seq, ...k }: Input) {
    this.seats.find(id)?.inbox.push(seq, k);
  }
  private tell(event: Event) {
    this.events.add(event);
    this.diary.write(event.e, event);
  }

  tick() {
    if (this.result) return;
    const up = this.phase.tick();
    this.ticks++;
    if (this.phase.is('ready')) {
      if (up) this.phase.enter('play');
      return;
    }
    if (this.phase.is('over')) {
      if (up) this.result = this.headline();
      return;
    }

    const b = this.raft;
    const r = this.route;
    // A successful throw covers simultaneous throws at the same pup. Nobody
    // else loses a ring when several people reach for the same rescue.
    let caught = false;
    const crew = this.seats.list;
    const helper = guide(r, b);
    for (const s of crew) {
      const human = s.inbox.next();
      s.bot = !this.seats.connected(s.id);
      const k = s.bot ? helper : human;
      s.dx = k.dx;
      s.dy = k.dy;
      s.rest = Math.max(0, s.rest - TICK);
      if (!caught && k.cast && !s.held && s.rest === 0) caught = this.throwRing(s);
      s.held = k.cast;
    }
    const bumps = b.bumps;
    advance(r, b, combine(crew), this.ctx.settings.current);
    if (b.bumps !== bumps) this.tell({ e: 'bump', rock: b.lastRock });
    const missed = b.missed;
    const pup = rescue(r, b);
    if (pup >= 0) this.tell({ e: 'pickup', pup });
    if (b.missed !== missed) this.tell({ e: 'miss', pup: b.saved + missed });
    if (this.ticks % 60 === 0) this.diary.write('at', { x: round(b.x, 10), d: round(b.d, 10), saved: b.saved });
    if (r.length - b.d < 65) shift(this.ctx, 'hurry', ['stroll']);
    if (b.d >= r.length) {
      this.phase.enter('over', OVER);
      this.diary.end({ result: this.headline(), saved: b.saved, missed: b.missed, bumps: b.bumps, best: b.best });
      endMusic(this.ctx, b.saved >= target(r.pups.length) ? 'champ' : 'draw', { fanfare: OVER });
    }
  }

  private throwRing(s: Seat) {
    const b = this.raft;
    const pup = cast(this.route, b);
    const to = this.route.pups[pup] ?? { x: b.x + s.dx * 2, d: b.d + RANGE * 0.85 };
    s.rest = RETURN;
    s.casts++;
    if (pup >= 0) s.saves++;
    this.tell({ e: 'cast', id: s.id, pup, to: tidy(to) });
    return pup >= 0;
  }
  private headline() {
    return `${this.raft.saved} of ${this.route.pups.length} pups rescued`;
  }
  view(): View {
    return {
      clock: this.ctx.music.now(),
      phase: this.phase.name,
      left: this.phase.left,
      time: this.ticks * TICK,
      seed: this.route.seed,
      raft: tidy(this.raft),
      players: this.seats.list.map(({ inbox: _, held: __, ...s }) => tidy({ ...s, bot: !this.seats.connected(s.id) })),
      events: this.events.take(),
    };
  }
  viewFor(id: number) {
    return { ack: this.seats.find(id)?.inbox.ack ?? 0 };
  }
  journal() {
    return this.diary.text();
  }
  journalPage(from?: number) {
    return this.diary.page(from);
  }
  monitor() {
    const { saved, missed, bumps, best, d } = this.raft;
    return {
      facts: { Rescued: saved, Missed: missed, Bumps: bumps, 'Best streak': best, Distance: Math.floor(d) + ' m' },
    };
  }
}
export const rapidRescue = GAME.server({ input: read, start: ctx => new Rescue(ctx) });
