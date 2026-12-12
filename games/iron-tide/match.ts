import './music.ts';
import * as G from './rules.ts';
import * as P from './physics.ts';
import { read } from './input.ts';
import { TICK } from '../../shared/protocol.ts';
import { plural } from '../../kit/format.ts';
import type { GameMatch, ServerContext } from '../../kit/game.ts';
import { tidy } from '../../kit/math.ts';
import { Events } from '../../kit/match/events.ts';
import { Journal, r1 } from '../../kit/match/journal.ts';
import { endMusic } from '../../kit/match/music.ts';
import { Phases } from '../../kit/match/phase.ts';
import { Seats } from '../../kit/match/seats.ts';
import { leaders, outcome, ranked } from '../../kit/match/standings.ts';
import { Inbox } from '../../kit/net/inbox.ts';
import { byId, isRobot } from '../../kit/robots.ts';

/** What each kind of line in the journal means. */
const LEGEND = {
  about: 'Cruiser battle. Positions are in sea coordinates.',
  match: 'Settings and starting crews.',
  at: 'Ship positions, health and scores every second.',
  sink: 'A ship went down.',
  join: 'A person joined or came back.',
  leave: "A person's connection dropped. They may come back.",
  remove: 'A person left for good. A robot may take their seat.',
};

type Seat = G.Ship & { inbox: Inbox<typeof P.idle> };

export class IronTideMatch implements GameMatch<G.View, G.Own, G.Input> {
  seats: Seats<Seat>;
  shots: G.Shot[] = [];
  land: number[][];
  phase = new Phases<G.Phase>('ready', G.READY);
  time = 0;
  result: string | null = null;
  private events = new Events<G.Event>();
  private ctx: ServerContext<G.Settings>;
  private diary: Journal;

  constructor(ctx: ServerContext<G.Settings>) {
    this.ctx = ctx;
    this.land = ctx.settings.sea ? P.islands : [];
    this.seats = new Seats(
      ctx,
      (id, color): Seat => ({
        ...P.spawn(this.freeSlot()),
        id,
        color,
        score: 0,
        inbox: new Inbox(P.idle, (next, skipped) => ({ ...next, fire: next.fire || skipped.fire, aim: next.aim ?? skipped.aim, range: next.range ?? skipped.range })),
      }),
      G.NAMES,
    );
    this.seats.addPeople();
    this.seats.staff(ctx.settings.robots);
    const signal = ctx.music.cue('tideSignal');
    ctx.music.cue('tide', signal.start + G.READY, signal.seed);
    this.diary = new Journal(LEGEND, () => Math.round(this.time / TICK), {
      settings: ctx.settings,
      players: this.seats.list.map(s => this.who(s)),
    });
  }
  private freeSlot() {
    for (let n = 0; ; n++) if (!this.seats.list.some(s => s.slot === n)) return n;
  }
  input(id: number, { seq, ...k }: G.Input) {
    this.seats.find(id)?.inbox.push(seq, k);
  }
  /** Someone back gets their seat, and counts their controls from the start. Someone new takes over the robot doing worst, if there is one. */
  join(id: number, color: number) {
    const s = this.seats.find(id) ?? this.seats.newcomer(id, color, robots => ranked(robots, r => -r.score)[0]);
    s.inbox.reset();
    this.diary.write('join', this.who(s));
  }
  /** Nothing to do: whoever isn't connected is driven by a robot until they are back. */
  leave(id: number) {
    const s = this.seats.find(id);
    if (s) this.diary.write('leave', this.who(s));
  }
  remove(id: number) {
    const s = this.seats.find(id);
    if (!s) return;
    this.diary.write('remove', this.who(s));
    if (this.ctx.settings.robots) this.seats.vacate(s);
    else this.seats.drop(s);
  }

  tick() {
    const { phase } = this,
      up = phase.tick();
    this.time += TICK;
    if (phase.is('ready')) {
      if (up) phase.enter('play', this.ctx.settings.minutes * 60);
      return;
    }
    if (phase.is('over')) {
      if (up) this.end();
      return;
    }
    this.play();
    if (Math.round(this.time / TICK) % Math.round(1 / TICK) === 0) this.where();
    if (up) {
      phase.enter('over', G.OVER);
      endMusic(this.ctx, this.winners().length === 1 ? 'tideVictory' : 'tideDraw');
    }
  }
  private play() {
    const { list } = this.seats;
    for (const s of list) {
      const input = s.inbox.next();
      if (s.sunk) {
        s.sunk = Math.max(0, s.sunk - TICK);
        if (!s.sunk) Object.assign(s, P.spawn(s.slot), { shield: 3 });
        continue;
      }
      const human = this.seats.connected(s.id);
      const k = human ? input : P.think(s, list, this.land);
      P.steer(s, k, this.land, TICK);
      for (const other of list) if (other !== s && !other.sunk) P.separate(s, other.x, other.y, 18);
      s.reload = Math.max(0, s.reload - TICK);
      s.shield = Math.max(0, s.shield - TICK);
      if (!k.fire || s.reload) continue;
      const a = s.angle + s.turret,
        level = P.muzzle * Math.cos(s.elevation);
      s.reload = human ? P.reload : 2.9;
      s.shield = 0;
      this.events.add({ e: 'fire', id: s.id, x: s.x, y: s.y });
      this.shots.push({
        id: s.id,
        x: s.x,
        y: s.y,
        z: 0,
        age: 0,
        dx: level * Math.sin(a),
        dy: -level * Math.cos(a),
        dz: P.muzzle * Math.sin(s.elevation),
      });
    }
    this.shots = this.shots.filter(b => {
      b.age += TICK;
      b.x += b.dx * TICK;
      b.y += b.dy * TICK;
      b.z += (b.dz - (P.gravity * TICK) / 2) * TICK;
      b.dz -= P.gravity * TICK;
      const { x, y, z, id } = b;
      // A shell comes down in the sea, or on an island if it doesn't clear the hills. Fired high, it can go right over one.
      if (z < 0 || this.land.some(([u, v, r]) => Math.hypot(x - u, y - v) < r && z < 0.7 * (r - Math.hypot(x - u, y - v)) + 1)) {
        this.events.add({ e: 'splash', x, y, id });
        return false;
      }
      const hit = z < 8 && list.find(p => p.id !== id && !p.sunk && !p.shield && P.distance(b, p) < 10);
      if (!hit) return true;
      hit.hp -= 25;
      if (!hit.hp) {
        hit.sunk = 4;
        const by = this.seats.find(id);
        if (by) by.score++;
        this.diary.write('sink', { by: id, ship: hit.id });
      }
      this.events.add({ e: hit.hp ? 'hit' : 'sink', x, y, id: hit.id });
      return false;
    });
  }
  private who(s: Seat) {
    return { id: s.id, name: this.seats.name(s.id), ...(isRobot(s.id) && { robot: true }) };
  }
  private where() {
    this.diary.write('at', {
      players: this.seats.list.map(s => ({
        id: s.id,
        at: [r1(s.x), r1(s.y)],
        hp: s.hp,
        score: s.score,
        ...(!this.seats.connected(s.id) && { robot: true }),
      })),
    });
  }
  private end() {
    this.result = this.headline();
    this.diary.end({ result: this.result, players: this.seats.list.map(s => ({ ...this.who(s), score: s.score })) });
  }
  /** Everything that happened, as JSON lines. */
  journal() {
    return this.diary.text();
  }
  private winners() {
    return leaders(this.seats.list, s => s.score);
  }
  private headline() {
    const { list } = this.seats;
    if (list.length === 1) return `${plural(list[0].score, 'ship')} sunk`;
    if (!list.some(s => s.score)) return 'No ships sunk';
    return outcome(this.winners().map(s => this.seats.name(s.id)));
  }

  view(): G.View {
    return {
      time: this.time,
      clock: this.ctx.music.now(),
      phase: this.phase.name,
      left: this.phase.left,
      players: [...this.seats.list].sort(byId).map(({ inbox: _, ...s }) => tidy(s)),
      shots: this.shots.map(b => tidy({ ...b })),
      events: this.events.take(),
    };
  }
  viewFor(id: number): G.Own {
    return { ack: this.seats.find(id)?.inbox.ack ?? 0 };
  }
}

export const ironTide = G.GAME.server({ input: read, start: ctx => new IronTideMatch(ctx) });
