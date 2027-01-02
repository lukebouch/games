import { read } from './input.ts';
import { arrivals, itinerary, leave, post, roll, switches, type Arrival, type Train } from './rail.ts';
import { route } from './robot.ts';
import { GAME, NAMES, type Input, type Own, type Phase, type Settings, type View } from './rules.ts';
import type { GameMatch, ServerContext } from '../../kit/game.ts';
import { comings, who } from '../../kit/match/diary.ts';
import { Journal } from '../../kit/match/journal.ts';
import { countIn, endMusic, generated } from '../../kit/match/music.ts';
import { Phases } from '../../kit/match/phase.ts';
import { Seats } from '../../kit/match/seats.ts';
import { isRobot } from '../../kit/robots.ts';

const LEGEND = {
  match: 'The timetable and crew. Switches and destinations start at zero. The signs in the game start at one.',
  lever: 'The operator changed a switch. A train taking an exit resets it automatically.',
  depart: 'A train joined the loop.',
  arrival: 'The platform the train reached, or null if it left through the tunnel without stopping.',
  ...comings(),
};
const seat = (id: number, color: number) => ({ id, color, ack: 0 });
type Seat = ReturnType<typeof seat>;

class Railway implements GameMatch<View, Own, Input> {
  result: string | null = null;
  private phase = new Phases<Phase>('ready', 4);
  private ctx: ServerContext<Settings>;
  private crew: Seats<Seat>;
  private points = switches();
  private trains: Train[] = [];
  private stops: Arrival[] = [];
  private timetable: number[];
  private sent = 0;
  private ticks = 0;
  private time = 0;
  private diary: Journal;

  constructor(ctx: ServerContext<Settings>) {
    this.ctx = ctx;
    this.crew = new Seats(ctx, seat, NAMES);
    this.crew.addPeople();
    this.crew.staff(ctx.settings.robots);
    this.timetable = itinerary(ctx.settings.trains);
    this.diary = new Journal(LEGEND, () => this.ticks, {
      players: this.crew.list.map(s => who(s.id, this.crew.name(s.id))),
      settings: ctx.settings,
      destinations: this.timetable,
    });
    countIn(ctx, this.phase.left, 'stroll', { seed: generated() });
  }

  accepting() {
    return this.sent < this.timetable.length;
  }
  join(id: number, color: number) {
    if (!this.crew.find(id))
      this.crew.newcomer(
        id,
        color,
        bots => bots[0],
        s => {
          s.ack = 0;
        },
      );
    this.diary.write('join', who(id, this.crew.name(id)));
  }
  leave(id: number) {
    this.diary.write('leave', { id });
  }
  remove(id: number) {
    const s = this.crew.find(id);
    if (!s) return;
    this.diary.write('remove', { id });
    this.crew.vacate(s);
    s.ack = 0;
  }
  private operator(point: number) {
    const all = this.crew.list;
    return all[post(point, all.length)];
  }
  private automatic(s: Seat) {
    return isRobot(s.id) || !this.crew.connected(s.id);
  }
  input(id: number, { point, serial }: Input) {
    if (!this.phase.is('play') || this.points[point].serial !== serial) return;
    const s = this.operator(point);
    if (!s || s.id !== id || this.automatic(s)) return;
    this.flip(point, s);
    s.ack++;
  }
  private flip(point: number, s: Seat) {
    const lever = this.points[point];
    lever.thrown = !lever.thrown;
    lever.serial++;
    this.diary.write('lever', { id: s.id, point, thrown: lever.thrown, automatic: this.automatic(s) });
  }
  tick() {
    if (this.result) return;
    this.ticks++;
    const up = this.phase.tick();
    if (this.phase.is('over')) {
      if (up) this.result = this.headline();
      return;
    }
    if (this.phase.is('ready')) {
      if (!up) return;
      this.phase.enter('play');
    }
    if (this.time === this.sent * this.ctx.settings.interval && this.sent < this.timetable.length) {
      const train = leave(this.sent, this.timetable[this.sent], this.time);
      this.sent++;
      this.trains.push(train);
      this.diary.write('depart', { ...train });
    }
    for (const f of this.trains) {
      const want = route(f, this.time);
      if (want === null || this.points[f.to].thrown === want) continue;
      const s = this.operator(f.to);
      if (s && this.automatic(s)) this.flip(f.to, s);
    }
    for (const stop of roll(this.trains, this.points, this.time)) {
      this.stops.push(stop);
      this.diary.write('arrival', stop);
    }
    if (this.stops.length === this.timetable.length) {
      this.phase.enter('over', 5);
      this.diary.end({ result: this.headline(), ...arrivals(this.stops) });
      endMusic(this.ctx, this.metGoal() ? 'champ' : 'draw', { fanfare: 5 });
    }
    this.time++;
  }
  private metGoal() {
    return arrivals(this.stops).delivered >= this.timetable.length * 0.75;
  }
  private headline() {
    const { delivered } = arrivals(this.stops);
    return `${delivered} of ${this.timetable.length} trains delivered`;
  }
  view(): View {
    return {
      phase: this.phase.name,
      clock: this.ctx.music.now(),
      left: this.phase.left,
      time: this.time,
      players: this.crew.list.map(s => ({ id: s.id, color: s.color, automatic: this.automatic(s) })),
      points: this.points.map(p => ({ ...p })),
      trains: this.trains.map(t => ({ ...t })),
      next: this.timetable[this.sent] ?? null,
      last: this.stops.at(-1) ?? null,
      ...arrivals(this.stops),
    };
  }
  viewFor(id: number): Own {
    const s = this.crew.find(id);
    return s ? { ack: s.ack } : null;
  }
  journal() {
    return this.diary.text();
  }
  journalPage(from?: number) {
    return this.diary.page(from);
  }
  monitor() {
    const { delivered, missed, wrong, best } = arrivals(this.stops);
    return { facts: { Delivered: delivered, Missed: missed, 'Wrong platform': wrong, 'Best streak': best } };
  }
}

export const signalCabin = GAME.server({ input: read, start: ctx => new Railway(ctx) });
