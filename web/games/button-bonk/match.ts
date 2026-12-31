import { GAME, NAMES, type Hit, type Input, type Own, type Phase, type Settings, type View } from './rules.ts';
import { read } from './input.ts';
import { button, flick, points, spools, step, type Button, type Spot } from './physics.ts';
import { choose } from './robot.ts';
import type { GameMatch, ServerContext } from '../../kit/game.ts';
import { tidy } from '../../kit/math.ts';
import { comings, who, xy } from '../../kit/match/diary.ts';
import { Events } from '../../kit/match/events.ts';
import { Journal } from '../../kit/match/journal.ts';
import { countIn, endMusic, generated } from '../../kit/match/music.ts';
import { Phases } from '../../kit/match/phase.ts';
import { Seats } from '../../kit/match/seats.ts';
import { leaders, outcome, ranked } from '../../kit/match/standings.ts';

type Seat = Button & {
  id: number;
  color: number;
  /** Opposite seats are dealt in pairs. All rotate one place each round. */
  place: number;
  shot: Input | null;
  ack: number;
  think: number;
  /** A newcomer during a slide mustn't get in anyone's way. */
  waiting: boolean;
  gain: number;
  score: number;
};

const LEGEND = {
  match: 'Table settings and opening seats. The center is (0, 0), right and down are positive, rails at ±50.',
  launch: 'Where everyone started and what they fired. Angles go clockwise in radians from right. Full power is 1.',
  score: 'Where the buttons stopped, points won this round and running scores.',
  ...comings(),
};
const thinkTime = () => 1 + Math.random() * 3;

class ButtonBonkMatch implements GameMatch<View, Own, Input> {
  private ctx: ServerContext<Settings>;
  private seats: Seats<Seat>;
  private places: number[];
  private phase = new Phases<Phase>('ready', 3);
  private round = 1;
  private reels: Spot[];
  private hits = new Events<Hit>();
  private ticks = 0;
  private diary: Journal;
  result: string | null = null;

  constructor(ctx: ServerContext<Settings>) {
    this.ctx = ctx;
    // The pinwheel's three pairs of reels don't line up with eight starts. Deal from a different one each match.
    const first = ctx.settings.table === 2 ? Math.floor(Math.random() * 8) : 0;
    this.places = [0, 4, 2, 6, 1, 5, 3, 7].map(p => (p + first) % 8);
    this.reels = spools(ctx.settings.table, this.round, ctx.settings.rounds);
    this.seats = new Seats(ctx, (id, color) => this.newSeat(id, color), NAMES);
    this.seats.addPeople();
    this.seats.staff(ctx.settings.robots);
    this.diary = new Journal(LEGEND, () => this.ticks, { settings: ctx.settings, players: this.totals() });
    countIn(ctx, this.phase.left, 'battle', { seed: generated() });
  }
  private newSeat(id: number, color: number): Seat {
    const place = this.places.find(p => !this.seats.list.some(s => s.place === p))!;
    return {
      id,
      color,
      place,
      ...button(place + this.round - 1),
      waiting: this.phase.is('slide', 'score'),
      shot: null,
      ack: 0,
      think: thinkTime(),
      gain: 0,
      score: 0,
    };
  }
  accepting() {
    return this.round < this.ctx.settings.rounds || this.phase.is('ready', 'aim');
  }
  join(id: number, color: number) {
    // A reconnect keeps the player's own choice. A robot's choice can be replaced before launch.
    if (!this.seats.find(id)) {
      this.seats.newcomer(
        id,
        color,
        robots => ranked(robots, r => -r.score)[0],
        s => {
          s.ack = 0;
          if (this.phase.is('aim')) s.shot = null;
        },
      );
    }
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
    if (this.phase.is('aim') && shot.round === this.round) s.shot = shot;
  }

  tick() {
    this.ticks++;
    const up = this.phase.tick();
    switch (this.phase.name) {
      case 'ready':
        if (up) this.phase.enter('aim', this.ctx.settings.seconds);
        break;
      case 'aim':
        this.aim(up);
        break;
      case 'slide':
        this.slide(up);
        break;
      case 'score':
        if (up) this.nextRound();
        break;
    }
  }
  private aim(up: boolean) {
    const { seats } = this;
    for (const s of seats.list) {
      if (!s.shot && !seats.connected(s.id) && (up || this.phase.t >= s.think)) {
        s.shot = { round: this.round, ...choose(s, this.reels) };
      }
    }
    if (!up && seats.list.some(s => !s.shot)) return;
    this.diary.write('launch', {
      round: this.round,
      players: seats.list.map(s => ({ id: s.id, at: xy(s), shot: s.shot })),
    });
    for (const s of seats.list) if (s.shot) flick(s, s.shot);
    this.phase.enter('slide', 5);
  }
  private slide(up: boolean) {
    const playing = this.seats.list.filter(s => !s.waiting);
    step(playing, this.reels, (p, speed, button) => {
      if (speed > 5) this.hits.add(tidy({ x: p.x, y: p.y, speed, button }));
    });
    if (!up && (this.phase.t < 0.5 || playing.some(s => s.vx || s.vy))) return;
    for (const s of playing) {
      s.gain = points(s);
      s.score += s.gain;
    }
    this.diary.write('score', { round: this.round, players: this.totals() });
    const last = this.round === this.ctx.settings.rounds;
    this.phase.enter('score', last ? 4 : 2.75);
    if (last) endMusic(this.ctx, this.best().length === 1 ? 'champ' : 'draw');
  }
  private nextRound() {
    if (this.round === this.ctx.settings.rounds) {
      this.result = this.headline();
      this.diary.end({ result: this.result, players: this.totals() });
      return;
    }
    this.round++;
    this.reels = spools(this.ctx.settings.table, this.round, this.ctx.settings.rounds);
    for (const s of this.seats.list) {
      Object.assign(s, button(s.place + this.round - 1));
      s.waiting = false;
      s.think = thinkTime();
      s.shot = null;
      s.gain = 0;
    }
    this.phase.enter('aim', this.ctx.settings.seconds);
  }
  private best() {
    return leaders(this.seats.list, s => s.score);
  }
  private headline() {
    const { list } = this.seats;
    if (list.length === 1) return list[0].score + ' of ' + this.round * 5 + ' points!';
    if (!list.some(s => s.score)) return 'Nobody hit the rings!';
    return outcome(this.best().map(s => this.seats.name(s.id)));
  }

  private totals() {
    return this.seats.list.map(s => who(s.id, this.seats.name(s.id), { at: xy(s), gain: s.gain, score: s.score }));
  }
  journal() {
    return this.diary.text();
  }
  journalPage(from?: number) {
    return this.diary.page(from);
  }
  monitor() {
    return {
      facts: { Round: this.round, Phase: this.phase.name },
      players: this.seats.list.map(s => ({ id: s.id, name: this.seats.name(s.id), stats: { Points: s.score } })),
    };
  }
  view(): View {
    return {
      clock: this.ctx.music.now(),
      phase: this.phase.name,
      left: this.phase.left,
      round: this.round,
      players: this.seats.list.map(({ id, color, place, x, y, turn, shot, waiting, gain, score }) =>
        tidy({ id, color, place, x, y, turn, locked: !!shot, waiting, gain, score }),
      ),
      hits: this.hits.take(),
    };
  }
  viewFor(id: number): Own {
    const s = this.seats.find(id);
    return s ? { ack: s.ack, shot: this.phase.is('aim') ? s.shot : null } : null;
  }
}
export const buttonBonk = GAME.server({ input: read, start: ctx => new ButtonBonkMatch(ctx) });
