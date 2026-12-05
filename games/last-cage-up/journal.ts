// Everything that happens in a match, written down as it goes, to work out afterwards how it went and above all how robots played.
import * as G from './rules.ts';
import * as P from './physics.ts';
import { SKY } from './mine.ts';
import { KINDS, type Brain } from './bot.ts';
import { Journal as Lines, r1 } from '../../kit/match/journal.ts';
import { isRobot } from '../../kit/robots.ts';
import type { CageMatch, Miner } from './match.ts';

/** Ticks between lines of where everyone is, and between looks at whether a robot has changed its mind. */
const EVERY = 60, MIND = 6;

const LEGEND = {
  about: 'One Last Cage Up match. Places are [x, y] in cells of the mountain: x from its west edge, y down from the top, so bigger y is deeper. The surface is at y `sky`, and the shaft is the column round x `cx`. A miner\'s place is the middle of them, 1.6 cells tall. Ore kinds: 1 Copper, 2 Silver, 3 Gold, 4 Gem, 5 Motherlode. load is weight in a cart (it holds 20), worth its value. Robots have negative ids.',
  match: 'This line: the settings, the mountain (stops: the y the cage stands at on each trip), what the cage lifts each trip (limits), and who played, with each robot\'s kind (hoarder, thief or cautious) and the column they started at (claim).',
  at: 'Every second of play: the trip, seconds left of it (left), the cage (state, the y of its floor, weight aboard and limit), the flood\'s y (water), ore lying loose (n and worth), and everyone: place, load, worth, sticks of dynamite, dug (cells dug since the last such line) and banked so far; aboard, riding, stunned and safe (can\'t be rammed) when so; away when a robot drives for a person who has gone quiet.',
  mind: 'A robot (or a robot driving for someone away) changed what it is about. goal: ore (digging to ore it knows of), loot (ore lying loose), prey (someone heavy to ram), hunt (after a sound), roam (digging on to find some), home (back to the cage), wait (in or by the cage, to = the x it waits at) or none (riding, or between plans). to: the cell it is headed for. full: the load it means to stop at this trip. shed: how light it means to get by throwing ore out. bold: it means to stay aboard an overloaded cage. The first such line for a brain has its kind.',
  trip: 'A trip began: n is which. The last floods.',
  arrive: 'The cage reached its stop and the doors opened.',
  board: 'Someone stepped into the cage while it was open.',
  off: 'Someone stepped out of the cage.',
  bell: 'The doors shut: who was aboard with what (in the order they got on), weight against limit, and who was left below.',
  cut: 'The cage was too heavy, and the heaviest cart aboard, worth value, was cut loose.',
  rise: 'The cage went up.',
  bank: 'At the surface: what each rider banked, as ore, the greed bonus (heaviest cart) and, on the last trip, a share of what was cut loose.',
  ram: 'Someone charged.',
  hit: 'A charge landed: by knocked n pieces worth value out of on. onMind and byMind: what each robot of the two was about.',
  spill: 'A fall long enough (drop, in cells) knocked n pieces worth value out of someone\'s cart.',
  dump: 'Someone threw a piece out of their cart, by choice or to lighten the cage.',
  take: 'Someone picked up loose ore. from: whose cart it came out of, if not theirs.',
  fuse: 'Someone lit a stick of dynamite.',
  blast: 'Dynamite went off, stunning those listed.',
  join: 'A person joined or came back. gone: the robot whose seat they took.',
  leave: 'A person\'s connection dropped. A robot drives for them until they are back.',
  remove: 'A person left for good. robot: the robot that took their seat, if one did.',
  end: 'The result, and everyone\'s totals: banked, best trip, trips banked, ore taken from others\' carts (stolen, by value), carts cut, trips missed, charges landed and taken, cells dug.',
};

const at = (b: { x: number; y: number }) => [r1(b.x), r1(b.y)];
type Tally = { dug: number; dugAll: number; hits: number; hitBy: number };

export class Journal {
  private lines: Lines;
  private m: CageMatch;
  private tally = new Map<number, Tally>();
  /** What each brain was last written down as about, and those whose kind is written already. */
  private minds = new Map<number, string>();
  private known = new WeakSet<Brain>();

  constructor(m: CageMatch) {
    this.m = m;
    const { W, H, cx, stops } = m.mine, trips = m.settings.trips, n = Math.max(1, m.miners.length);
    this.lines = new Lines(LEGEND, () => m.ticks, {
      settings: m.settings,
      mine: { W, H, cx, sky: SKY, stops },
      limits: Array.from({ length: trips }, (_, i) => G.limit(n, i + 1, trips, m.settings.cage)),
      players: m.miners.map(p => ({ ...this.who(p), claim: p.claim })),
    });
  }
  private who(p: Miner) {
    return { id: p.id, name: this.m.seats.name(p.id), color: p.color, ...(isRobot(p.id) && { robot: true, ...(p.brain && { kind: KINDS[p.brain.kind] }) }) };
  }
  private count(id: number) {
    let t = this.tally.get(id);
    if (!t) this.tally.set(id, t = { dug: 0, dugAll: 0, hits: 0, hitBy: 0 });
    return t;
  }
  private mind(p: Miner | undefined) { return p?.brain ? p.brain.facts() : undefined; }

  /** Something everyone was told. */
  event(e: G.GameEvent) {
    const m = this.m;
    switch (e.e) {
      case 'trip': return this.lines.write('trip', { n: e.n });
      case 'board': case 'off': return this.lines.write(e.e, { id: e.id, load: this.load(e.id) });
      case 'bell': {
        const aboard = m.aboard();
        return this.lines.write('bell', {
          weight: m.weight(), limit: m.limit, aboard: aboard.map(p => ({ id: p.id, load: P.load(p.body), worth: G.worth(p.body.cart) })),
          below: m.miners.filter(p => !p.aboard).map(p => ({ id: p.id, at: at(p.body), load: P.load(p.body) })),
        });
      }
      case 'cut': return this.lines.write('cut', { id: e.id, value: e.value });
      case 'bank': return this.lines.write('bank', { trip: e.trip, lines: e.lines });
      case 'arrive': case 'rise': return this.lines.write(e.e);
    }
  }
  private load(id: number) { const p = this.m.find(id); return p ? P.load(p.body) : 0; }

  dug(p: Miner) { const t = this.count(p.id); t.dug++; t.dugAll++; }
  ram(p: Miner) { this.lines.write('ram', { id: p.id, at: at(p.body), load: P.load(p.body) }); }
  hit(by: Miner, on: Miner, lost: number[]) {
    this.count(by.id).hits++; this.count(on.id).hitBy++;
    this.lines.write('hit', {
      by: by.id, on: on.id, at: at(on.body), n: lost.length, value: G.worth(lost), left: P.load(on.body), aboard: on.aboard,
      ...(on.brain && { onMind: this.mind(on) }), ...(by.brain && { byMind: this.mind(by) }),
    });
  }
  spill(p: Miner, lost: number[], drop: number) { this.lines.write('spill', { id: p.id, at: at(p.body), drop: r1(drop), n: lost.length, value: G.worth(lost) }); }
  dump(p: Miner, kind: number) { this.lines.write('dump', { id: p.id, at: at(p.body), kind, aboard: p.aboard, left: P.load(p.body) }); }
  take(p: Miner, kind: number, from: number) { this.lines.write('take', { id: p.id, kind, at: at(p.body), ...(from && from !== p.id && { from }) }); }
  fuse(p: Miner) { this.lines.write('fuse', { id: p.id, at: at(p.body), load: P.load(p.body) }); }
  blast(by: number, x: number, y: number, stunned: Miner[]) { this.lines.write('blast', { by, at: at({ x, y }), stunned: stunned.map(p => p.id) }); }

  /** Once a match tick, after everything in it. */
  tick() {
    const m = this.m;
    if (!m.phase.is('play')) return;
    if (m.ticks % MIND === 0) for (const p of m.miners) this.think(p);
    if (m.ticks % EVERY === 0) this.where();
  }
  private think(p: Miner) {
    const b = p.brain;
    if (!b) return;
    const facts = b.facts(), key = JSON.stringify([facts.goal, facts.to]);
    if (this.minds.get(p.id) === key && this.known.has(b)) return;
    this.minds.set(p.id, key);
    const first = !this.known.has(b);
    this.known.add(b);
    this.lines.write('mind', { id: p.id, ...facts, ...(first && { kind: KINDS[b.kind] }) });
  }
  private where() {
    const m = this.m, c = m.cage, loose = m.items;
    this.lines.write('at', {
      trip: m.trip, left: r1(m.phase.left), water: r1(m.water),
      cage: { state: c.state, floor: r1(c.floor), weight: m.weight(), limit: m.limit },
      loose: { n: loose.length, worth: loose.reduce((s, i) => s + G.VALUE[i.kind], 0) },
      players: m.miners.map(p => {
        const b = p.body, t = this.count(p.id), dug = t.dug;
        t.dug = 0;
        return {
          id: p.id, at: at(b), load: P.load(b), worth: G.worth(b.cart), sticks: p.sticks, dug, banked: p.banked,
          ...(p.aboard && { aboard: true }), ...(b.ride && { riding: true }), ...(b.stun > 0 && { stunned: true }), ...(b.safe > 0 && { safe: true }),
          ...(!isRobot(p.id) && p.brain && { away: true }),
        };
      }),
    });
  }

  /** Someone came, went or came back. */
  note(k: 'join' | 'leave' | 'remove', p: Miner, o: { gone?: number; robot?: number } = {}) { this.lines.write(k, { ...this.who(p), ...o }); }

  end(result: string) {
    const m = this.m;
    this.where();
    this.lines.end({
      result,
      players: [...m.miners].sort((a, b) => b.banked - a.banked).map(p => {
        const t = this.count(p.id);
        return { ...this.who(p), banked: p.banked, best: p.best, trips: p.trips, stolen: p.stolen, cuts: p.cuts, missed: p.missed, hits: t.hits, hitBy: t.hitBy, dug: t.dugAll };
      }),
    });
  }

  text() { return this.lines.text(); }
}
