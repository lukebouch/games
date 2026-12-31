import { FRUIT, INCOME, OPENING, PURSE, closeBids, valueOf, type Bid } from './auction.ts';
import { read } from './input.ts';
import { shop } from './robot.ts';
import { GAME, NAMES, type Input, type Own, type Phase, type Settings, type Shopper, type View } from './rules.ts';
import type { GameMatch, ServerContext } from '../../kit/game.ts';
import { pick } from '../../kit/math.ts';
import { comings, who } from '../../kit/match/diary.ts';
import { Journal } from '../../kit/match/journal.ts';
import { countIn, endMusic, generated } from '../../kit/match/music.ts';
import { Phases } from '../../kit/match/phase.ts';
import { Seats } from '../../kit/match/seats.ts';
import { leaders, outcome, ranked } from '../../kit/match/standings.ts';
import { isRobot } from '../../kit/robots.ts';

type Seat = Omit<Shopper, 'locked'> & { bid: Bid | null; ack: number; think: number };

const LEGEND = {
  match: 'The shoppers and settings. Baskets and stars follow the same order as fruit.',
  sold: 'The revealed offers, prices paid and stars earned this auction. Repeated prices cancel at each stall. Only a winner pays.',
  ...comings(),
};
const PRICES = [
  [3, 4, 5],
  [3, 5, 4],
  [4, 3, 5],
  [4, 5, 3],
  [5, 3, 4],
  [5, 4, 3],
];
const think = () => 1 + Math.random() * 3;

function seat(id: number, color: number): Seat {
  return { id, color, coins: OPENING, score: 0, basket: [0, 0, 0], bid: null, sale: null, ack: 0, think: think() };
}

class Market implements GameMatch<View, Own, Input> {
  result: string | null = null;
  private ctx: ServerContext<Settings>;
  private phase = new Phases<Phase>('ready', 3);
  private round = 1;
  private stars = pick(PRICES);
  private seats: Seats<Seat>;
  private diary: Journal;
  private ticks = 0;
  private final: string | null = null;

  constructor(ctx: ServerContext<Settings>) {
    this.ctx = ctx;
    this.seats = new Seats(ctx, seat, NAMES);
    this.seats.addPeople();
    this.seats.staff(ctx.settings.shoppers - this.seats.people.length);
    this.diary = new Journal(LEGEND, () => this.ticks, {
      settings: ctx.settings,
      fruit: FRUIT,
      players: this.totals(),
    });
    countIn(ctx, this.phase.left, 'stroll', { seed: generated() });
  }

  accepting() {
    return !this.final;
  }

  private admit(id: number, color: number) {
    if (this.seats.find(id)) return;
    // Inherit the lowest robot basket, never a robot's unrevealed bid.
    this.seats.newcomer(
      id,
      color,
      bots => ranked(bots, s => -s.score)[0],
      s => {
        s.bid = null;
        s.ack = 0;
      },
    );
  }
  join(id: number, color: number) {
    if (!this.phase.is('sold')) this.admit(id, color);
    this.diary.write('join', who(id, this.seats.name(id)));
  }
  leave(id: number) {
    this.diary.write('leave', { id });
  }
  remove(id: number) {
    const s = this.seats.find(id);
    if (!s || this.final) return;
    this.diary.write('remove', { id });
    this.seats.vacate(s);
    s.bid = null;
    s.think = this.phase.t + think();
  }
  input(id: number, { round, fruit, coins }: Input) {
    if (!this.phase.is('bid') || round !== this.round || !this.seats.connected(id)) return;
    const s = this.seats.find(id);
    if (!s || coins > s.coins) return;
    s.bid = { fruit, coins };
    s.ack++;
  }

  tick() {
    if (this.result) return;
    this.ticks++;
    const up = this.phase.tick();
    if (this.phase.is('bid')) {
      for (const s of this.seats.robots)
        if (!s.bid && (up || this.phase.t >= s.think))
          s.bid = shop(this.stars, s.basket, s.coins, this.ctx.settings.rounds - this.round + 1);
      if (up || this.seats.list.every(s => s.bid || !this.seats.here(s.id))) this.close();
    } else if (up) {
      if (this.final) {
        this.result = this.final;
        this.diary.end({ result: this.result, players: this.totals() });
        return;
      }
      if (this.phase.is('sold')) this.restock();
      this.phase.enter('bid', this.ctx.settings.seconds);
    }
  }

  private close() {
    const players = this.seats.list;
    const results = closeBids(players.map(s => s.bid));
    for (const [i, s] of players.entries()) {
      const result = results[i];
      const bid = s.bid;
      let gain = 0;
      if (result === 'win' && bid) {
        gain = valueOf(this.stars, s.basket, bid.fruit);
        s.coins -= bid.coins;
        s.score += gain;
        s.basket[bid.fruit]++;
      }
      s.sale = { bid, result, gain };
    }
    this.diary.write('sold', { round: this.round, stars: this.stars, players: this.totals() });
    this.phase.enter('sold', 4);
    if (this.round === this.ctx.settings.rounds) {
      const best = leaders(players, s => s.score);
      this.final = best[0]?.score ? outcome(best.map(s => this.seats.name(s.id))) : 'No fruit sold!';
      endMusic(this.ctx, best.length === 1 && best[0].score ? 'champ' : 'draw');
    }
  }

  private restock() {
    this.round++;
    this.stars = pick(PRICES.filter(v => v !== this.stars));
    for (const s of this.seats.list) {
      s.coins = Math.min(PURSE, s.coins + INCOME);
      s.bid = s.sale = null;
      if (isRobot(s.id)) s.think = think();
    }
    // A newcomer during the reveal starts with the next auction.
    for (const p of this.ctx.players()) if (p.connected) this.admit(p.id, p.color);
  }

  private totals() {
    return this.seats.list.map(({ id, coins, basket, score, sale }) =>
      who(id, this.seats.name(id), { coins, basket, score, sale }),
    );
  }
  journal() {
    return this.diary.text();
  }
  journalPage(from?: number) {
    return this.diary.page(from);
  }
  monitor() {
    return {
      facts: { Auction: this.round, Phase: this.phase.name },
      players: this.seats.list.map(s => ({
        id: s.id,
        name: this.seats.name(s.id),
        stats: { Stars: s.score, Coins: s.coins },
      })),
    };
  }
  view(): View {
    return {
      phase: this.phase.name,
      clock: this.ctx.music.now(),
      left: this.phase.left,
      round: this.round,
      stars: this.stars,
      players: this.seats.list.map(({ id, color, coins, basket, score, sale, bid }) => ({
        id,
        color,
        coins,
        basket: [...basket],
        score,
        sale,
        locked: !!bid,
      })),
    };
  }
  viewFor(id: number): Own {
    const s = this.seats.find(id);
    return s ? { ack: s.ack, bid: this.phase.is('bid') ? s.bid : null } : null;
  }
}

export const moonMarket = GAME.server({ input: read, start: ctx => new Market(ctx) });
