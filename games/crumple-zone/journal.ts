// Everything that happens in a derby, written down as it goes, to work out afterwards how it went and above all how robots drove.
import * as G from './rules.ts';
import * as P from './physics.ts';
import { PARTS } from './car.ts';
import { TICK } from '../../shared/protocol.ts';
import { isRobot } from '../../kit/robots.ts';
import { Journal as Lines, r1, r2 } from '../../kit/match/journal.ts';
import type { CrumpleZoneMatch, Seat } from './match.ts';

/** Ticks between lines of where everyone is, and between looks at whether a robot has changed its mind. */
const EVERY = Math.round(0.5 / TICK), MIND = 6;
/** Hits on a wall or a post lighter than this (engine percent) are left out: there are too many. */
const BUMP = 1;

const LEGEND = {
  about: 'One Crumple Zone match. Positions are metres, [x, y] on the ground with the middle of the arena at 0, 0, x east and y north. Headings (h) are radians from +x toward +y. Engine and radiator run from 1 (as new) to 0 (wrecked or burst). Damage (n, da, db, dealt) is engine percent taken. Robots have negative ids; a person whose connection is down is driven by a robot until they are back.',
  match: 'This line: the arena, the mode and the settings, and who drove.',
  at: 'Every half second: every car. engine, radiator; speed in metres a second, negative backing; k is the controls [steer, pedal, handbrake], steer -1 left to 1 right, pedal -1 full gas to 1 full brake or reverse. air: off the ground; fall: going over the edge into the pit; wrecked: its engine is dead; off: not in the arena; back: seconds until it comes back; out: out for good (Last car running); robot: a robot drives it now. Also the scores, who wears the crown and where it lies, and edge, the radius of firm ground in The Crumble.',
  mind: 'A robot changed what it is about. doing: hunt (lining up on someone\'s side), charge (the run in), clear (going off for room to come in again), backoff (backing straight off whoever it hit), escape (out of a pile-up), unstick (backing out of being stuck), turn (backing round), dodge (turning to take a hit coming at its side on the nose), edge (getting back from the edge of The Crumble). aim: foe (after target), crown (going for it where it lies), keep (wearing it and keeping away), away (nobody to go for), runup (to its spot for a run-in). target: whom it is after. shun: someone it gave up chasing, as they are faster. far: metres to target.',
  crash: 'A hit. a hit b (b 0 is a wall, a post or a bale); n is how hard, da and db what each took; za and zb where on each car it landed (front, frontCorner, side, rearCorner, rear); tbone: a nose into a side. Hits on walls lighter than 1 are left out.',
  part: 'A part came off a car, or its glass or a light broke.',
  wreck: 'A car was wrecked: id was wrecked by by (0 for nobody), fell: into the pit.',
  crown: 'The crown went to id from from; id 0 is dropped, from 0 is picked up.',
  back: 'A wrecked car came back, as good as new.',
  join: 'A person joined or came back. took: the robot whose car they took over.',
  leave: 'A person\'s connection dropped. A robot drives for them until they are back.',
  remove: 'A person left for good. robot: the robot that took their car, if any.',
  end: 'The result, and everyone\'s totals, best first: place, score, wrecks, dealt, held (seconds wearing the crown), out, and the engine left.',
};

const at = (c: { x: number; y: number }) => [r1(c.x), r1(c.y)];
const option = (key: keyof typeof G.SETTINGS, v: number) => (G.SETTINGS[key].options as readonly (readonly [number, string])[]).find(o => o[0] === v)?.[1] ?? v;

export class Journal {
  private lines: Lines;
  private m: CrumpleZoneMatch;
  /** What each robot was last written down as about. */
  private minds = new Map<number, string>();
  /** Ticks seen. */
  private n = 0;

  constructor(m: CrumpleZoneMatch, settings: G.Settings) {
    this.m = m;
    this.lines = new Lines(LEGEND, () => Math.round(m.time / TICK), {
      arena: m.arena.name, mode: option('mode', m.mode), minutes: settings.minutes, robots: option('fill', settings.fill),
      skill: option('skill', settings.skill), damage: option('damage', settings.damage), size: [m.arena.w, m.arena.h],
      ...(m.arena.crumble && { crumble: { from: m.arena.crumble.from, to: m.arena.crumble.to } }),
      players: m.seats.list.map(s => this.who(s)),
    });
  }
  private who(s: Seat | number) { const id = typeof s === 'number' ? s : s.id; return { id, name: this.m.seats.name(id), ...(isRobot(id) && { robot: true }) }; }

  /** Something the match told everyone. Horns are left out. */
  event(e: G.Event) {
    const w = this.lines;
    switch (e.e) {
      case 'crash':
        if (!e.b && e.n < BUMP) return;
        return w.write('crash', { a: e.a, b: e.b, at: at(e), n: r1(e.n), da: r1(e.da), db: r1(e.db), za: e.za, ...(e.zb && { zb: e.zb }), ...(e.tbone && { tbone: true }) });
      case 'part': case 'glass': return w.write('part', { id: e.id, part: PARTS[e.part] });
      case 'wreck': { const c = this.m.seats.find(e.id)?.car; return w.write('wreck', { id: e.id, by: e.by, ...(e.fell && { fell: true }), ...(c && { at: at(c) }) }); }
      case 'crown': return w.write('crown', { id: e.id, from: e.from, ...(!e.id && this.m.crownAt && { at: at(this.m.crownAt) }) });
      case 'back': { const c = this.m.seats.find(e.id)?.car; return w.write('back', { id: e.id, ...(c && { at: at(c) }) }); }
    }
  }

  /** Once a match tick, after everything in it. */
  tick() {
    const m = this.m, n = ++this.n;
    if (m.phase.is('play') && n % MIND === 0) for (const s of m.seats.list) this.mind(s);
    if (n % EVERY === 0) this.where();
  }
  /** Robots, and whoever a robot drives for. */
  private mind(s: Seat) {
    if (!s.car || !P.alive(s.car) || this.m.seats.connected(s.id)) return;
    const f = s.robot.facts(), key = JSON.stringify(f);
    if (this.minds.get(s.id) === key) return;
    this.minds.set(s.id, key);
    const foe = this.m.seats.find(f.target)?.car;
    this.lines.write('mind', { id: s.id, ...f, ...(foe && { far: r1(Math.hypot(foe.x - s.car.x, foe.y - s.car.y)) }) });
  }
  private where() {
    const m = this.m, crown = m.mode === G.CROWN;
    this.lines.write('at', {
      phase: m.phase.name,
      cars: m.seats.list.map(s => {
        const c = s.car, robot = !isRobot(s.id) && !m.seats.connected(s.id);
        if (!c) return { id: s.id, off: true, ...(s.out && { out: true }) };
        if (!c.on) return { id: s.id, off: true, ...(s.back && { back: r1(s.back) }), ...(s.out && { out: true }) };
        return {
          id: s.id, at: at(c), h: r2(c.h), speed: r1(P.speedOf(c)), engine: r2(c.engine), radiator: r2(c.radiator), k: [r2(s.k.dx), r2(s.k.dy), +s.k.hb],
          ...(c.air && { air: true }), ...(c.fall && { fall: true }), ...(c.wrecked && { wrecked: true }), ...(s.out && { out: true }), ...(robot && { robot: true }),
        };
      }),
      scores: m.seats.list.map(s => [s.id, s.score]),
      ...(crown && { crown: m.crown, ...(m.crownAt && { crownAt: at(m.crownAt) }) }),
      ...(m.arena.crumble && { edge: r1(m.edge) }),
    });
  }

  /** Someone came, went or came back. */
  note(k: 'join' | 'leave' | 'remove', id: number, other?: number) {
    this.lines.write(k, { ...this.who(id), ...(other && { [k === 'join' ? 'took' : 'robot']: other }) });
  }

  end(result: string) {
    const m = this.m;
    this.where();
    this.lines.end({
      result,
      players: m.standings().map((s, i) => ({
        ...this.who(s), place: i + 1, score: s.score, wrecks: s.wrecks, dealt: r1(s.dealt),
        ...(s.held && { held: r1(s.held) }), ...(s.out && { out: true }), ...(s.car && { engine: r2(s.car.engine) }),
      })),
    });
  }

  text() { return this.lines.text(); }
}
