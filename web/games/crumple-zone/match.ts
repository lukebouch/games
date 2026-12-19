import * as G from './rules.ts';
import * as P from './physics.ts';
import { arenas, type Arena } from './arenas.ts';
import type { Car } from './car.ts';
import { height } from './ground.ts';
import { read } from './input.ts';
import { Journal } from './journal.ts';
import { Robot, type Crown } from './robot.ts';
import { TICK } from '../../shared/protocol.ts';
import { plural } from '../../kit/format.ts';
import type { GameMatch, ServerContext } from '../../kit/game.ts';
import { clamp, round, shuffle, tidy } from '../../kit/math.ts';
import { Events } from '../../kit/match/events.ts';
import { NotTwice, countIn, endMusic } from '../../kit/match/music.ts';
import { SONGS } from './music.ts';
import { Phases } from '../../kit/match/phase.ts';
import { Seats } from '../../kit/match/seats.ts';
import { outcome, ranked } from '../../kit/match/standings.ts';
import { Inbox, edges } from '../../kit/net/inbox.ts';
import { byId } from '../../kit/robots.ts';

/** `car` is null for someone who joined a Last car running match too late, and watches. `down` is whether this life's wreck has been counted.
 * `fell` is the order they went out in, `held` the seconds of crown worn, `dealt` the engine taken from others. */
export type Seat = {
  id: number; color: number; style: number; num: number;
  car: Car | null; inbox: Inbox<G.Control>; k: G.Control; robot: Robot;
  score: number; wrecks: number; dealt: number; held: number;
  out: boolean; down: boolean; gone: number; back: number; horn: boolean;
};
/** How near the crown has to be to be picked up. */
export const REACH = 2.5;
/** A car this close to one that falls off pushed it. */
const PUSHED = 6;
/** Seconds of the last stretch, when the music's top layer comes in. */
const HURRY = 30;
const heard = new NotTwice();
const ease = (f: number) => f * f * (3 - 2 * f);

export class CrumpleZoneMatch implements GameMatch<G.View, G.Own, G.Input> {
  seats: Seats<Seat>;
  readonly index: number;
  readonly arena: Arena;
  readonly mode: number;
  bales: G.Bale[];
  phase = new Phases<G.Phase>('ready', G.READY);
  time = 0;
  result: string | null = null;
  /** Who wears the crown, and where it lies when nobody does. */
  crown = 0;
  crownAt: { x: number; y: number } | null = null;
  /** How many have gone out, in Last car running, and how many cars started. */
  private outs = 0;
  private started = 0;
  private hurried = false;
  /** Which of SONGS plays. */
  private song: number;
  private lastEdge = 0;
  private made = 0;
  private spawns: Arena['spawns'];
  private events = new Events<G.Event>();
  private ctx: ServerContext<G.Settings>;
  private diary: Journal;

  constructor(ctx: ServerContext<G.Settings>) {
    this.ctx = ctx;
    const s = ctx.settings;
    this.index = s.arena >= 0 && s.arena < arenas.length ? s.arena : Math.floor(Math.random() * arenas.length);
    this.arena = arenas[this.index];
    this.mode = s.mode;
    this.spawns = shuffle(this.arena.spawns);
    this.bales = this.arena.bales.map(([x, y]) => ({ x, y, vx: 0, vy: 0, h: 0 }));
    if (this.mode === G.CROWN) this.crownAt = this.middle();
    this.seats = new Seats(ctx, (id, color) => this.newSeat(id, color), G.NAMES);
    this.seats.addPeople();
    this.seats.staff(Math.max(0, s.fill - this.seats.list.length));
    this.seats.list.forEach((q, i) => { q.car = this.carAt(q.id, this.spawns[i % this.spawns.length]); });
    this.diary = new Journal(this, s);
    this.song = heard.pick(ctx, SONGS.length);
    countIn(ctx, G.READY, 'smash', { seed: this.song });
  }
  private newSeat(id: number, color: number): Seat {
    const n = this.made++;
    return {
      id, color, style: n % 4, num: [3, 7, 11, 13, 21, 24, 33, 42, 55, 69, 77, 88][(n * 5 + this.index) % 12],
      car: null, inbox: new Inbox(P.IDLE, edges('horn')), k: P.IDLE, robot: new Robot(this.ctx.settings.skill, n + 1),
      score: 0, wrecks: 0, dealt: 0, held: 0, out: false, down: false, gone: 0, back: 0, horn: false,
    };
  }
  private carAt(id: number, at: { x: number; y: number; h: number }) {
    const c = P.newCar(id, at);
    c.z = height(this.arena, at.x, at.y, this.edge);
    return c;
  }
  /** The radius of firm ground: all of it until 15% of the time is gone, closing in until 85%. */
  get edge() {
    const c = this.arena.crumble;
    if (!c) return 0;
    if (!this.phase.is('play')) return this.phase.is('ready') ? c.from : this.lastEdge;
    const total = this.ctx.settings.minutes * 60, f = clamp(((total - this.phase.left) / total - 0.15) / 0.7, 0, 1);
    return (this.lastEdge = c.from + (c.to - c.from) * ease(f));
  }
  get rules(): P.Rules { return { damage: G.DAMAGE[this.ctx.settings.damage] ?? 1, edge: this.edge }; }
  /** The middle, or near it if something stands there. */
  private middle() {
    for (const [x, y] of [[0, 0], [0, 4], [4, 0], [0, -4], [-4, 0], [5, 5]]) if (this.arena.posts.every(p => Math.hypot(x - p.x, y - p.y) > p.r + REACH + 0.5)) return { x, y };
    return { x: 6, y: 6 };
  }
  /** The start that is farthest from every running car. */
  private farthest() {
    const live = this.cars().filter(P.alive), edge = this.edge;
    let best = this.spawns[0], far = -1;
    for (const s of this.spawns) {
      if (edge && Math.hypot(s.x, s.y) > edge - 4) continue;
      const d = Math.min(99, ...live.map(c => Math.hypot(c.x - s.x, c.y - s.y)));
      if (d > far) { far = d; best = s; }
    }
    // The ground there may have gone: bring it in toward the middle.
    if (edge && Math.hypot(best.x, best.y) > edge - 4) { const k = Math.max(0, edge - 6) / Math.hypot(best.x, best.y); return { ...best, x: best.x * k, y: best.y * k }; }
    return best;
  }
  private cars() { return this.seats.list.flatMap(s => (s.car ? [s.car] : [])); }

  /** Told to everyone, and written down. */
  private say(e: G.Event) { this.events.must(e); this.diary.event(e); }
  journal() { return this.diary.text(); }

  input(id: number, { seq, ...k }: G.Input) { this.seats.find(id)?.inbox.push(seq, k); }
  /** Someone back gets their seat. Someone new takes over a robot, the one doing worst, or if there is none gets a car of their own,
   * unless in Last car running the match is under way, when they watch. */
  join(id: number, color: number) {
    const back = this.seats.find(id);
    if (back) { back.inbox.reset(); this.diary.note('join', id); return; }
    const last = this.mode === G.LAST, take = (robots: Seat[]) => ranked(last ? robots.filter(r => !r.out) : robots, r => r.car?.engine ?? 0, r => -r.score)[0];
    let took = 0;
    const s = this.seats.newcomer(id, color, take, (q, from) => { took = from; this.hand(q, from); });
    this.diary.note('join', id, took);
    s.inbox.reset();
    if (s.car) return;
    if (this.phase.is('ready')) { s.car = this.carAt(id, this.farthest()); return; }
    if (last) { s.out = true; s.down = true; return; }
    s.car = this.carAt(id, this.farthest());
  }
  /** A seat changes hands: the car, the crown and every grudge go with it. */
  private hand(s: Seat, from: number) {
    if (s.car) s.car.id = s.id;
    if (this.crown === from) this.crown = s.id;
    for (const c of this.cars()) if (c.last === from) c.last = s.id;
    s.inbox.reset(); s.k = P.IDLE;
  }
  /** Nothing to do: whoever isn't connected is driven by a robot until they are back. */
  leave(id: number) { this.diary.note('leave', id); }
  remove(id: number) {
    const s = this.seats.find(id);
    if (!s) return;
    if (this.ctx.settings.fill > 0) { this.seats.vacate(s, (q, from) => this.hand(q, from)); this.diary.note('remove', id, s.id); return; }
    this.diary.note('remove', id);
    if (this.crown === id) this.dropCrown(s.car);
    this.seats.drop(s);
  }

  tick() { this.step(); this.diary.tick(); }
  private step() {
    const { phase } = this, up = phase.tick();
    this.time += TICK;
    for (const s of this.seats.list) s.k = s.inbox.next();
    if (phase.is('ready')) { if (up) { phase.enter('play', this.ctx.settings.minutes * 60); this.started = this.cars().length; } return; }
    if (phase.is('over')) { if (up) this.diary.end(this.result = this.headline()); return; }
    this.play();
    // Falling isn't out until the car has gone.
    const running = this.seats.list.filter(s => s.car && !s.out && (this.mode === G.LAST || P.alive(s.car))).length;
    if (!this.hurried && (phase.left <= HURRY || (this.mode === G.LAST && this.started > 2 && running === 2))) this.hurried = true;
    if (up || (this.mode === G.LAST && this.started > 1 && running <= 1)) this.finish();
  }
  private play() {
    const { list } = this.seats, rules = this.rules, all = list.flatMap(s => (s.car ? [{ ...s.car, k: s.k }] : [])), crown: Crown = { id: this.crown, at: this.crownAt };
    // Everyone's controls are used up even while a robot drives, so nothing old is waiting when they are back.
    for (const s of list) {
      if (!s.car) continue;
      if (!this.seats.connected(s.id)) s.k = s.robot.think({ ...s.car, k: s.k }, all, this.arena, rules, this.mode, crown);
      if (s.k.horn && !s.horn && P.alive(s.car)) this.events.add({ e: 'horn', id: s.id });
      s.horn = s.k.horn;
    }
    const by = new Map(list.map(s => [s.id, s]));
    for (const h of P.step(this.arena, this.cars(), this.bales, id => by.get(id)?.k ?? P.IDLE, rules, TICK)) {
      if (h.e === 'hurt') this.hurt(h.id, h.by, h.n);
      else if (h.e === 'wreck') this.wreck(h.id, h.by, h.fell);
      else if (h.e === 'crash' || h.e === 'part' || h.e === 'glass') { this.events.add(tidy(h)); this.diary.event(h); }
    }
    for (const s of list) {
      if (s.back > 0 && (s.back -= TICK) <= 0) {
        s.back = 0; s.down = false;
        s.car = this.carAt(s.id, this.farthest());
        this.say({ e: 'back', id: s.id });
      }
    }
    if (this.mode === G.CROWN) this.wearing();
    for (const s of list) s.score = this.scoreOf(s);
  }
  private hurt(id: number, by: number, n: number) {
    const dealer = this.seats.find(by);
    if (!by || by === id || !dealer) return;
    dealer.dealt += n;
    if (this.mode === G.CROWN && this.crown === id && n >= G.CROWN_KNOCK && dealer.car && P.alive(dealer.car)) {
      this.crown = by;
      this.say({ e: 'crown', id: by, from: id });
    }
  }
  private wreck(id: number, by: number, fell: boolean) {
    const s = this.seats.find(id);
    if (!s || s.down) return;
    s.down = true;
    // Shoved off the edge without a real hit: whoever was right up against them did it.
    if (fell && !by && s.car) by = this.pusher(s.car);
    const killer = by !== id ? this.seats.find(by) : undefined;
    if (killer) killer.wrecks++;
    this.say({ e: 'wreck', id, by: killer ? by : 0, fell });
    if (this.crown === id) this.dropCrown(fell ? null : s.car);
    if (this.mode === G.LAST) { s.out = true; s.gone = ++this.outs; }
    else s.back = G.RESPAWN;
  }
  /** The running car nearest one that went over the edge, if it was close enough to have been pushing. */
  private pusher(c: Car) {
    let id = 0, near = PUSHED;
    for (const o of this.cars()) if (o !== c && P.alive(o)) { const d = Math.hypot(o.x - c.x, o.y - c.y); if (d < near) { near = d; id = o.id; } }
    return id;
  }
  private dropCrown(car: Car | null) {
    const from = this.crown;
    this.crown = 0;
    this.crownAt = car && car.on ? { x: car.x, y: car.y } : this.middle();
    this.say({ e: 'crown', id: 0, from });
  }
  /** Picking it up, and wearing it. */
  private wearing() {
    if (this.crown) { const s = this.seats.find(this.crown); if (s) s.held += G.CROWN_RATE * TICK; return; }
    const at = this.crownAt;
    if (!at) return;
    const s = this.seats.list.find(q => q.car && P.alive(q.car) && Math.hypot(q.car.x - at.x, q.car.y - at.y) < REACH);
    if (!s) return;
    this.crown = s.id; this.crownAt = null;
    this.say({ e: 'crown', id: s.id, from: 0 });
  }
  private scoreOf(s: Seat) {
    return this.mode === G.LAST ? s.wrecks : this.mode === G.POINTS ? Math.round(s.dealt) + s.wrecks * G.WRECK_POINTS : Math.floor(s.held);
  }
  private finish() {
    if (this.phase.is('over')) return;
    this.phase.enter('over', G.OVER);
    if (this.winners().length === 1) endMusic(this.ctx, 'smashEnd', { seed: this.song });
    else endMusic(this.ctx, 'draw');
  }

  /** Best first. Last car running: still running, by engine left, then whoever went out last. The others: points. */
  standings(): Seat[] {
    if (this.mode !== G.LAST) return ranked(this.seats.list, s => s.score, s => s.wrecks);
    return ranked(this.seats.list, s => +!s.out, s => (s.out ? s.gone : Math.round((s.car?.engine ?? 0) * 100)), s => s.wrecks);
  }
  private winners() {
    const [top] = this.standings();
    if (!top) return [];
    return this.standings().filter(s => (this.mode === G.LAST ? s.out === top.out && (s.out ? s.gone === top.gone : Math.round((s.car?.engine ?? 0) * 100) === Math.round((top.car?.engine ?? 0) * 100)) : s.score === top.score));
  }
  private headline() {
    const { list } = this.seats;
    if (list.length === 1) {
      const [s] = list;
      if (this.mode === G.LAST) return s.out ? 'Wrecked!' : `Survived with ${Math.round((s.car?.engine ?? 0) * 100)}% engine`;
      return this.mode === G.POINTS ? `${plural(s.score, 'point')}` : `${plural(s.score, 'second')} wearing the crown`;
    }
    if (this.mode !== G.LAST && !list.some(s => s.score)) return 'Nobody scored!';
    return outcome(this.winners().map(s => this.seats.name(s.id) || 'Someone'), { win: a => (this.mode === G.LAST ? `${a} is the last car running!` : `${a} wins!`) });
  }

  view(): G.View {
    const places = new Map(this.standings().map((s, i) => [s.id, i + 1]));
    return {
      time: this.time, clock: this.ctx.music.now(), phase: this.phase.name, left: this.phase.left, hurry: this.hurried,
      arena: this.index, mode: this.mode, edge: round(this.edge),
      cars: [...this.seats.list].sort(byId).flatMap(s => (s.car ? [this.drawn(s.car, s.k)] : [])),
      bales: this.bales.map(b => tidy(b)),
      drivers: [...this.seats.list].sort(byId).map(s => ({ id: s.id, color: s.color, style: s.style, num: s.num, score: s.score, wrecks: s.wrecks, dealt: Math.round(s.dealt), out: s.out, place: places.get(s.id) ?? 0, back: round(s.back, 10) })),
      crown: this.crown, crownAt: this.crownAt && tidy(this.crownAt),
      events: this.events.take(),
    };
  }
  private drawn(c: Car, k: G.Control): G.Driven {
    return { ...tidy(c), crush: c.crush.map(v => round(v)), parts: c.parts.map(v => round(v)), k };
  }
  viewFor(id: number): G.Own { return { ack: this.seats.find(id)?.inbox.ack ?? 0 }; }
}

export const crumpleZone = G.GAME.server({ input: read, start: ctx => new CrumpleZoneMatch(ctx) });
