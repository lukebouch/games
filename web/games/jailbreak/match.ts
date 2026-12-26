import { EYES, aim, guardShape, type Target } from './aim.ts';
import { Guards } from './guards.ts';
import { read } from './input.ts';
import { add, damage, has, isPickaxe, mineTime } from './items.ts';
import { Diary, Told } from './journal.ts';
import { ORES, roomAt } from './level.ts';
import { Paths } from './paths.ts';
import { step } from './physics.ts';
import { Police } from './police.ts';
import { think } from './robot.ts';
import {
  GAME,
  HIT_REACH,
  MOST,
  NAMES,
  OVER,
  READY,
  type GameEvent,
  type Input,
  type Own,
  type Phase,
  type Settings,
  type View,
} from './rules.ts';
import { asInmate, bounded, dress, heldId, newSeat, toHall, type Seat } from './seat.ts';
import { deal, wear, type Answer } from './trade.ts';
import { Yard } from './yard.ts';
import { TICK } from '../../shared/protocol.ts';
import { mmss } from '../../kit/format.ts';
import type { GameMatch, ServerContext } from '../../kit/game.ts';
import { tidy } from '../../kit/math.ts';
import { countIn, endMusic } from '../../kit/match/music.ts';
import { Phases } from '../../kit/match/phase.ts';
import { Seats } from '../../kit/match/seats.ts';
import { byId } from '../../kit/robots.ts';

export class JailbreakMatch implements GameMatch<View, Own, Input> {
  readonly seats: Seats<Seat>;
  readonly phase = new Phases<Phase>('ready', READY);
  readonly events = new Told<GameEvent>();
  readonly yard = new Yard(this.events);
  readonly guards: Guards;
  readonly police: Police;
  time = 0;
  result: string | null = null;
  won = false;
  private winner = 0;
  private escapee = '';
  private paths = new Paths(() => this.time);
  private diary: Diary | null = null;
  private ctx: ServerContext<Settings>;

  constructor(ctx: ServerContext<Settings>) {
    this.ctx = ctx;
    this.seats = new Seats(ctx, (id, color) => newSeat(id, color, this.seats?.list.length ?? 0), NAMES);
    this.seats.addPeople();
    this.seats.staff(Math.max(0, Math.min(ctx.settings.robots, MOST - this.seats.people.length)));
    const { seats, events, paths } = this;
    this.guards = new Guards({ ctx, events, paths }, seats.people.length);
    this.police = new Police({ seats, events, paths }, this.guards.list.length + 1);
    countIn(ctx, READY);
  }
  get settings() {
    return this.ctx.settings;
  }

  // ---- who is playing ----
  input(id: number, sent: Input) {
    this.seats.find(id)?.inbox.push(sent.seq, bounded(sent));
  }
  /** Someone back gets their seat. Someone new takes over a robot if there is one, or wakes up in the hall. */
  join(id: number, color: number) {
    let from: number | undefined;
    const s =
      this.seats.find(id) ??
      this.seats.newcomer(
        id,
        color,
        robots => robots[0],
        (_, robot) => {
          from = robot;
        },
      );
    s.inbox.reset();
    this.diary?.note('join', id, from);
  }
  /** Nothing to do but note it: whoever isn't connected is played by a robot until they are back. */
  leave(id: number) {
    this.diary?.note('leave', id);
  }
  remove(id: number) {
    const s = this.seats.find(id);
    if (!s) return;
    if (this.settings.robots) {
      this.seats.vacate(s, seat => this.diary?.note('remove', id, seat.id));
    } else {
      this.diary?.note('remove', id);
      this.seats.drop(s);
    }
  }

  // ---- each tick ----
  tick() {
    const { phase } = this;
    const up = phase.tick();
    this.time += TICK;
    if (phase.is('ready')) {
      if (up) this.begin();
      return;
    }
    if (phase.is('over')) {
      if (up && !this.result) this.result = this.headline();
      return;
    }
    this.play();
    this.diary?.tick(Math.round(this.time / TICK));
  }
  private begin() {
    this.phase.enter('play');
    const diary = (this.diary = new Diary(this));
    this.events.hear = e => diary.event(e);
  }
  private play() {
    const { list } = this.seats;
    for (const s of list) {
      s.k = this.control(s);
      dress(s);
    }
    for (const h of step(list, id => this.seats.find(id)!.k, TICK)) {
      const s = this.seats.find(h.id)!;
      if (h.e === 'swing') this.events.add({ e: 'swing', id: s.id, x: s.x, y: s.y, armed: s.armed });
      else this.strike(s);
    }
    for (const s of list) this.act(s);
    this.yard.grow();
    this.guards.move(list.filter(s => !s.dead));
    this.police.move();
  }
  /** What someone does this tick. A robot plays for whoever isn't connected. */
  private control(s: Seat) {
    // A late control is made up for by repeating the last one, but what was traded isn't traded again.
    const { ack } = s.inbox;
    const next = s.inbox.next();
    if (this.seats.connected(s.id)) return s.inbox.ack === ack ? { ...next, deal: 0 } : next;
    return think(asInmate(s), { inv: s.inv, crops: this.yard.crops, way: to => this.paths.next(s, to) });
  }
  /** Everything but moving and swinging. */
  private act(s: Seat) {
    if (s.k.deal) this.tell(s, deal(s, s.k.deal, this.settings.pay));
    if (s.k.alt && !s.alting) this.tell(s, wear(s));
    s.alting = s.k.alt;
    this.yard.mine(s, () => this.target(s));
    if (this.guards.freed) this.giveKey(s);
    this.yard.smelt(s);
    if (s.dead && (s.wait -= TICK) <= 0) {
      Object.assign(toHall(s), { dead: false, wait: 0 });
      this.events.must({ e: 'back', id: s.id, x: s.x, y: s.y });
    }
  }
  private tell(s: Seat, answer: Answer | null) {
    if (answer) this.events.add({ e: 'deal', id: s.id, ...answer });
  }

  // ---- using what is in hand ----
  /** What their crosshair is on. */
  private target(s: Seat): Target | null {
    return aim(
      { x: s.x, y: s.y, h: EYES + s.z, yaw: s.k.look ?? s.face, pitch: s.k.pitch },
      { ores: this.yard.oresUp(), guards: this.guards.list.map(guardShape), level: s.level },
    );
  }
  /** A swing lands on whatever the crosshair is on. */
  private strike(s: Seat) {
    const target = this.target(s);
    const held = heldId(s);
    switch (target?.kind) {
      case 'crop':
        if (held === 'hoe') this.yard.harvest(s, target.i);
        break;
      case 'furnace':
        if (held === 'iron_ore') this.yard.fill(s, target.i);
        break;
      case 'guard': {
        if (target.dist > HIT_REACH) return;
        const guard = this.guards.list[target.i];
        const n = damage(held);
        this.guards.struck(guard, s, n);
        this.diary?.hit(s.id, guard.id, n, s.held);
        break;
      }
      case 'car':
        this.drive(s);
        break;
    }
  }
  /** The getaway car needs its keys and gas. With both, that is the match won. */
  private drive(s: Seat) {
    const keys = has(s.inv, 'car_keys');
    if (keys && has(s.inv, 'gas')) {
      this.events.must({ e: 'drive', id: s.id });
      this.finish(s);
      return;
    }
    let text = 'You need car keys and a gas can. Mechanic Mo at the garage sells both.';
    if (keys) text = 'The tank is empty. You need a gas can.';
    else if (has(s.inv, 'gas')) text = 'It’s locked. You need the car keys.';
    this.tell(s, { ok: false, text });
  }
  /** For everyone, as soon as they are up and have room: those who were knocked out or weren't here yet need it too. */
  private giveKey(s: Seat) {
    if (s.dead || has(s.inv, 'escape')) return;
    if (add(s.inv, 'escape', 1)) {
      if (s.full) return;
      s.full = true;
      const text = 'Your inventory is full. Make room for the escape key.';
      this.events.must({ e: 'deal', id: s.id, ok: false, text });
      return;
    }
    s.full = false;
    this.events.must({ e: 'key', id: s.id });
  }
  /** Someone has got away, and the match is over. */
  finish(s: Seat) {
    this.won = true;
    this.winner = s.id;
    this.escapee = this.seats.name(s.id) || 'Someone';
    this.events.must({ e: 'won', id: s.id });
    this.diary?.end(this.headline(), s.id);
    this.phase.enter('over', OVER);
    endMusic(this.ctx, 'champ');
  }
  private headline() {
    return this.won ? `${this.escapee} escaped!` : 'Still locked up';
  }

  // ---- what the browsers, the journal and the scoreboard are sent ----
  view(): View {
    return {
      time: this.time,
      clock: this.ctx.music.now(),
      phase: this.phase.name,
      left: this.phase.left,
      won: this.won,
      winner: this.winner,
      escapee: this.escapee,
      crops: this.yard.crops.map(c => Math.floor(c * 10)),
      ores: this.yard.ores.map(t => (t === 0 ? 1 : 0)),
      players: [...this.seats.list].sort(byId).map(s => tidy(asInmate(s))),
      guards: this.guards.list.map(({ id, warden, x, y, face, state, hp, max, wind, windOf, moving }) =>
        tidy({
          id,
          warden,
          x,
          y,
          face,
          state,
          hp: Math.max(0, hp),
          max,
          wind: wind > 0 ? 1 - wind / windOf : 0,
          moving,
        }),
      ),
      cops: this.police.list.map(({ id, x, y, face, state, moving }) => tidy({ id, x, y, face, state, moving })),
      events: this.events.take(),
    };
  }
  viewFor(id: number): Own {
    const s = this.seats.find(id);
    if (!s) return { ack: 0, inv: [], money: 0, smelt: 0, smeltT: 0, mine: 0 };
    const held = heldId(s);
    const need = s.mineAt >= 0 && isPickaxe(held) ? mineTime(held, ORES[s.mineAt]) : 0;
    return {
      ack: s.inbox.ack,
      inv: s.inv.map(x => (x ? [x[0], x[1]] : null)),
      money: s.money,
      smelt: s.smelt,
      smeltT: Math.round(s.smeltT * 100) / 100,
      mine: need ? Math.round((s.mineT / need) * 100) / 100 : 0,
    };
  }
  journal() {
    return this.diary?.text() ?? null;
  }
  journalPage(from?: number) {
    return this.diary?.page(from) ?? null;
  }
  monitor() {
    const guards = this.guards.list;
    const warden = guards.find(g => g.warden);
    return {
      facts: {
        Phase: this.phase.name,
        Elapsed: mmss(Math.round(this.time / TICK) * TICK, Math.floor),
        'Guards left': guards.filter(g => !g.warden && g.state !== 'down').length,
        ...(warden && { Warden: this.guards.freed ? 'Defeated' : `${warden.hp}/${warden.max} HP` }),
        'Police chasing': this.police.list.filter(c => c.state === 'chase').length,
      },
      players: this.seats.list.map(s => ({
        id: s.id,
        name: this.seats.name(s.id),
        stats: {
          Control: this.seats.connected(s.id) ? 'Player' : 'Robot',
          Status: s.dead ? 'Respawning' : roomAt(s),
          Health: s.hp,
          'Guards beaten': s.kills,
        },
      })),
    };
  }
}

export const jailbreak = GAME.server({ input: read, start: ctx => new JailbreakMatch(ctx) });
