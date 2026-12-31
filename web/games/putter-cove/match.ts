import { GAME, NAMES, type Input, type Own, type Phase, type Player, type Settings, type View } from './rules.ts';
import { read } from './input.ts';
import { LIMIT, MISS } from './course.ts';
import { courseOf, numberAt, type Course } from './courses.ts';
import { ballAt, move, putt, resting, type Shot } from './roll.ts';
import { choose } from './robot.ts';
import type { GameMatch, ServerContext } from '../../kit/game.ts';
import { tidy } from '../../kit/math.ts';
import { comings, who, xy } from '../../kit/match/diary.ts';
import { Journal } from '../../kit/match/journal.ts';
import { countIn, endMusic, generated } from '../../kit/match/music.ts';
import { Phases } from '../../kit/match/phase.ts';
import { Seats } from '../../kit/match/seats.ts';
import { leaders, outcome, ranked } from '../../kit/match/standings.ts';
import { isRobot } from '../../kit/robots.ts';

type Seat = Player & { ack: number; think: number };
const LEGEND = {
  match: 'Course settings and players. Right and down from the top left, on a green 960 by 540.',
  putt: 'Starting point, speed as a fraction of full power and clockwise angle in radians from right.',
  card: 'How many strokes each took and their totals. An unfinished hole scores seven.',
  ...comings(),
};
const pause = () => 0.65 + Math.random() * 1.5;

class PutterCoveMatch implements GameMatch<View, Own, Input> {
  private ctx: ServerContext<Settings>;
  private phase = new Phases<Phase>('ready', 3);
  private ticks = 0;
  private hole = 0;
  private readonly course: Course;
  private seats: Seats<Seat>;
  private diary: Journal;
  result: string | null = null;
  constructor(ctx: ServerContext<Settings>) {
    this.ctx = ctx;
    this.course = courseOf(ctx.settings);
    this.seats = new Seats(ctx, (id, color) => this.player(id, color), NAMES);
    this.seats.addPeople();
    this.seats.staff(ctx.settings.robots);
    this.diary = new Journal(LEGEND, () => this.ticks, { settings: ctx.settings, players: this.total() });
    countIn(ctx, this.phase.left, 'stroll', { seed: generated() });
  }
  private player(id: number, color: number): Seat {
    const missed = this.hole + Number(this.phase.is('card', 'over'));
    return {
      id,
      color,
      ball: ballAt(this.course.holes[this.hole].tee),
      strokes: 0,
      card: Array<number>(missed).fill(MISS),
      score: missed * MISS,
      ack: 0,
      think: pause(),
    };
  }
  private get last() {
    return this.hole + 1 === this.ctx.settings.holes;
  }
  accepting() {
    return !this.last || this.phase.is('play', 'ready');
  }
  join(id: number, color: number) {
    const seat = this.seats.find(id) ?? this.seats.newcomer(id, color, robots => ranked(robots, s => s.score)[0]);
    seat.ack = 0;
    this.diary.write('join', who(id, this.seats.name(id)));
  }
  leave(id: number) {
    this.diary.write('leave', { id });
  }
  remove(id: number) {
    const s = this.seats.find(id);
    if (!s) return;
    this.diary.write('remove', { id });
    if (this.ctx.settings.robots) this.seats.vacate(s);
    else this.seats.drop(s);
  }
  input(id: number, shot: Input) {
    const s = this.seats.find(id);
    if (!s || !this.seats.connected(id)) return;
    s.ack++;
    if (!this.phase.is('play') || !this.phase.left || shot.hole !== this.hole || shot.stroke !== s.strokes) return;
    if (resting(s.ball) && !s.ball.in && s.strokes < LIMIT) this.hit(s, shot);
  }
  private hit(s: Seat, shot: Shot) {
    putt(s.ball, shot);
    s.strokes++;
    this.diary.write('putt', {
      id: s.id,
      hole: numberAt(this.course, this.hole),
      stroke: s.strokes,
      at: xy(s.ball),
      angle: shot.angle,
      power: shot.power,
    });
  }
  tick() {
    if (this.result) return;
    this.ticks++;
    const up = this.phase.tick();
    if (this.phase.is('ready')) {
      if (up) this.phase.enter('play', this.ctx.settings.seconds);
    } else if (this.phase.is('play')) {
      if (this.finished(up)) this.close();
    } else if (up) this.next();
  }
  private finished(up: boolean) {
    const h = this.course.holes[this.hole];
    let done = true;
    let away = false;
    for (const s of this.seats.list) {
      if (!resting(s.ball)) {
        move(h, s.ball);
        if (!resting(s.ball)) {
          done = false;
          continue;
        }
        s.think = this.phase.t + pause();
      }
      // Once time is called, the last ball in motion still gets to finish.
      if (up || s.ball.in || s.strokes >= LIMIT) continue;
      if (!this.seats.here(s.id)) {
        away = true;
        continue;
      }
      done = false;
      if (isRobot(s.id) && this.phase.t >= s.think) this.hit(s, choose(h, s.ball));
    }
    // Give the last player a chance to reload without holding everyone else up for a whole hole.
    if (away && done) this.phase.short(8);
    else this.phase.restore();
    return done && !away;
  }
  private close() {
    const h = this.course.holes[this.hole];
    for (const s of this.seats.list) {
      const n = s.ball.in ? s.strokes : MISS;
      s.score += n;
      s.card.push(n);
    }
    this.diary.write('card', { hole: numberAt(this.course, this.hole), name: h.name, players: this.total() });
    this.phase.enter('card', this.last ? 4 : 3.25);
    if (this.last) endMusic(this.ctx, this.best().length === 1 ? 'champ' : 'draw');
  }
  private soloScore(score: number) {
    if (this.hole) return `${score} strokes over ${this.hole + 1} holes!`;
    const name = this.course.holes[0].name;
    if (score === 1) return `Hole in one on ${name}!`;
    if (score === MISS) return `${score} on ${name}`;
    return `${name} in ${score} strokes!`;
  }
  private next() {
    if (this.last) {
      this.phase.enter('over');
      const [one] = this.seats.list;
      this.result =
        this.seats.list.length === 1 ? this.soloScore(one.score) : outcome(this.best().map(s => this.seats.name(s.id)));
      this.diary.end({ result: this.result, players: this.total() });
      return;
    }
    this.hole++;
    for (const s of this.seats.list) {
      s.ball = ballAt(this.course.holes[this.hole].tee);
      s.strokes = 0;
      s.think = pause();
    }
    this.phase.enter('play', this.ctx.settings.seconds);
  }
  private best() {
    return leaders(this.seats.list, s => -s.score);
  }
  private total() {
    return this.seats.list.map(s => who(s.id, this.seats.name(s.id), { card: s.card, score: s.score }));
  }
  journal() {
    return this.diary.text();
  }
  journalPage(from?: number) {
    return this.diary.page(from);
  }
  monitor() {
    return {
      facts: {
        Course: this.course.name,
        Hole: numberAt(this.course, this.hole),
        Green: this.course.holes[this.hole].name,
        Phase: this.phase.name,
      },
      players: this.seats.list.map(s => ({
        id: s.id,
        name: this.seats.name(s.id),
        stats: { Strokes: s.strokes, Total: s.score },
      })),
    };
  }
  view(): View {
    return {
      clock: this.ctx.music.now(),
      tick: this.ticks,
      phase: this.phase.name,
      left: this.phase.left,
      hole: this.hole,
      players: this.seats.list.map(({ id, color, ball, card, score, strokes }) => ({
        id,
        color,
        ball: tidy(ball),
        card: [...card],
        score,
        strokes,
      })),
    };
  }
  viewFor(id: number): Own {
    const s = this.seats.find(id);
    return s ? { ack: s.ack } : null;
  }
}
export const putterCove = GAME.server({ input: read, start: ctx => new PutterCoveMatch(ctx) });
