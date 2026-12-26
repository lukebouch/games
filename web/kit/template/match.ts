import { AcornRushDiary } from './journal.ts';
import { read } from './input.ts';
import { DOOR, H, IDLE, MOST, REACH, W, apart, home, newBody, step } from './physics.ts';
import type { Body, Control, Hit, Spot } from './physics.ts';
import { think } from './robot.ts';
import { GAME, HURRY, NAMES, OVER, READY } from './rules.ts';
import type { Acorn, Event, Input, Own, Phase, Settings, Squirrel, View } from './rules.ts';
import { TICK } from '../../shared/protocol.ts';
import { plural } from '../../kit/format.ts';
import type { GameMatch, ServerContext } from '../../kit/game.ts';
import { clamp, tidy } from '../../kit/math.ts';
import { Events } from '../../kit/match/events.ts';
import { countIn, endMusic, shift } from '../../kit/match/music.ts';
import { Phases } from '../../kit/match/phase.ts';
import { Seats } from '../../kit/match/seats.ts';
import { leaders, outcome, ranked } from '../../kit/match/standings.ts';
import { Inbox } from '../../kit/net/inbox.ts';
import { byId } from '../../kit/robots.ts';

/** A squirrel, with whoever's controls drive it. `k` is what it is doing this tick. */
export type Seat = Body & { color: number; score: number; inbox: Inbox<Control>; k: Control };

/** How many ticks that many seconds are. */
const ticks = (seconds: number) => Math.round(seconds / TICK);

export class AcornRushMatch implements GameMatch<View, Own, Input> {
  seats: Seats<Seat>;
  acorns: Acorn[] = [];
  phase = new Phases<Phase>('ready', READY);
  time = 0;
  /** The headline, once it is over. The room ends the match when there is one. */
  result: string | null = null;
  private lastAcorn = 0;
  private events = new Events<Event>();
  private ctx: ServerContext<Settings>;
  private diary: AcornRushDiary;

  constructor(ctx: ServerContext<Settings>) {
    this.ctx = ctx;
    this.seats = new Seats(ctx, (id, color) => this.newSeat(id, color), NAMES);
    this.seats.addPeople();
    this.seats.staff(ctx.settings.robots);
    this.grow();
    countIn(ctx, READY);
    this.diary = new AcornRushDiary(this, ctx.settings);
  }
  private newSeat(id: number, color: number): Seat {
    return {
      ...newBody(id, this.freeSlot()),
      color,
      score: 0,
      // A dash isn't lost when the control that asked for it is skipped.
      inbox: new Inbox(IDLE, (next, skipped) => ({ ...next, dash: next.dash || skipped.dash })),
      k: IDLE,
    };
  }
  private freeSlot() {
    let slot = 0;
    while (this.seats.list.some(s => s.slot === slot)) slot++;
    return slot;
  }

  // ---- Who is in it

  /**
   * Someone back gets their seat, and counts their controls from the start. Someone new takes over the robot doing
   * worst, if there is one.
   */
  join(id: number, color: number) {
    const seat = this.seats.find(id) ?? this.seats.newcomer(id, color, robots => ranked(robots, r => -r.score)[0]);
    seat.inbox.reset();
    this.diary.moved('join', seat);
  }
  /** Nothing to do: whoever isn't connected is driven by a robot until they are back. */
  leave(id: number) {
    const seat = this.seats.find(id);
    if (seat) this.diary.moved('leave', seat);
  }
  remove(id: number) {
    const seat = this.seats.find(id);
    if (!seat) return;
    this.diary.moved('remove', seat);
    if (this.ctx.settings.robots) this.seats.vacate(seat);
    else this.seats.drop(seat);
  }
  input(id: number, { seq, ...control }: Input) {
    this.seats.find(id)?.inbox.push(seq, control);
  }

  // ---- Playing it

  tick() {
    const { phase } = this;
    const up = phase.tick();
    this.time += TICK;
    if (phase.is('ready')) {
      if (up) phase.enter('play', this.ctx.settings.minutes * 60);
    } else if (phase.is('over')) {
      if (up) this.end();
    } else {
      this.play();
      if (phase.left <= HURRY) shift(this.ctx, 'hurry', ['battle']);
      if (up) {
        phase.enter('over', OVER);
        endMusic(this.ctx, this.winners().length === 1 ? 'champ' : 'draw');
      }
    }
  }
  private play() {
    this.chooseControls();
    for (const hit of step(this.seats.list, id => this.seats.find(id)!.k, TICK)) this.happen(hit);
    for (const seat of this.seats.list) {
      this.pickUp(seat);
      this.unload(seat);
    }
    this.grow();
    if (ticks(this.time) % ticks(1) === 0) this.diary.where();
  }
  private chooseControls() {
    const { seats } = this;
    for (const seat of seats.list) {
      // Theirs are used up even if a robot is driving, so nothing old is waiting when they are back.
      const control = seat.inbox.next();
      seat.k = seats.connected(seat.id) ? control : think(squirrel(seat), seats.list.map(squirrel), this.acorns);
    }
  }
  private happen(hit: Hit) {
    if (hit.e === 'dash') {
      this.events.add(hit);
      return;
    }
    const victim = this.seats.find(hit.to)!;
    const lost = victim.carry > 0;
    if (lost) {
      victim.carry--;
      this.drop({ x: victim.x - Math.sign(victim.vx) * 1.2, y: victim.y - Math.sign(victim.vy) * 1.2 });
    }
    this.events.add({ ...hit, lost });
    this.diary.bump(hit, lost);
  }
  private pickUp(seat: Seat) {
    if (seat.carry >= MOST) return;
    const found = this.acorns.find(a => apart(a, seat) < REACH);
    if (!found) return;
    seat.carry++;
    this.acorns = this.acorns.filter(a => a !== found);
    this.events.add({ e: 'pick', id: seat.id, x: seat.x, y: seat.y, n: seat.carry });
    this.diary.pick(seat);
  }
  private unload(seat: Seat) {
    const stump = home(seat.slot);
    if (!seat.carry || apart(seat, stump) >= DOOR) return;
    seat.score += seat.carry;
    this.events.add({ e: 'home', id: seat.id, ...stump, n: seat.carry });
    this.diary.home(seat);
    seat.carry = 0;
  }
  /** Tops the acorns up, away from the stumps. */
  private grow() {
    while (this.acorns.length < this.ctx.settings.acorns)
      this.drop({ x: 2.5 + Math.random() * (W - 5), y: 2 + Math.random() * (H - 4) });
  }
  private drop({ x, y }: Spot) {
    this.acorns.push({ id: ++this.lastAcorn, x: clamp(x, 0.5, W - 0.5), y: clamp(y, 0.5, H - 0.5) });
  }

  // ---- How it ends

  private end() {
    this.result = this.headline();
    this.diary.end(this.result);
  }
  private winners() {
    return leaders(this.seats.list, s => s.score);
  }
  private headline() {
    const { list } = this.seats;
    if (list.length === 1) return `${plural(list[0].score, 'acorn')} gathered`;
    if (!list.some(s => s.score)) return 'Nobody gathered anything!';
    return outcome(this.winners().map(s => this.seats.name(s.id)));
  }
  /** Everything that happened, as JSON lines. */
  journal() {
    return this.diary.text();
  }

  // ---- What browsers are sent

  view(): View {
    return {
      time: this.time,
      clock: this.ctx.music.now(),
      phase: this.phase.name,
      left: this.phase.left,
      players: [...this.seats.list].sort(byId).map(s => tidy(squirrel(s))),
      acorns: this.acorns.map(a => tidy(a)),
      events: this.events.take(),
    };
  }
  viewFor(id: number): Own {
    return { ack: this.seats.find(id)?.inbox.ack ?? 0 };
  }
}
function squirrel({ inbox: _, k, ...seat }: Seat): Squirrel {
  return { ...seat, ...k };
}

export const acornRush = GAME.server({ input: read, start: ctx => new AcornRushMatch(ctx) });
