// Everything that happens in a match, written down as it goes, to work out afterwards how it went and above all how robots drove and picked.
import * as G from './rules.ts';
import * as P from './physics.ts';
import { RIDES, worth } from './rides.ts';
import { tracks } from './tracks/index.ts';
import { TICK } from '../../shared/protocol.ts';
import { ranked } from '../../kit/match/standings.ts';
import { Journal, r1, r2 } from '../../kit/match/journal.ts';
import { isRobot } from '../../kit/robots.ts';
import type { HandMeDownsMatch, Racer } from './match.ts';

/** Ticks between lines of where everyone is, and between looks at whether a driver has changed what they are doing. */
const EVERY = Math.round(0.5 / TICK), MIND = 6;

const LEGEND = {
  about: 'One match of Hand-Me-Downs: a lap on a track, then everyone hands back their ride and picks another, last place first. Positions are metres on the ground, [x, y], with z up. prog is metres covered since the start line; the lap is `length` long. lane is metres right of the middle of the road, which is `half` wide each side. Heading is radians: 0 faces +y, and it grows turning toward +x. Speeds are metres a second. cond is a ride\'s condition, 0 to 100. Robots have negative ids. Slots are places in the garage, from 0.',
  match: 'This line: the settings, who drove (robots with their skill, 0 to 1), and the rides in the garage.',
  lap: 'A lap begins: the track, and the grid from the front, with each one\'s ride, its condition, and how far up the road they start.',
  at: 'Every half second while racing: every car, in the running order. ctl is what is being done at the wheel, [steer -1 left to 1 right, 1 gas / 0 off / -1 brake or reverse, drift held]. Flags, when so: drift (-1 left, 1 right) and charge (seconds held), boost (seconds left), draft (0 to 1 tow from a car ahead), air (height), stun, slick (on ice or a puddle), stuck (seconds without getting further), in (over the line), auto (a person whose connection dropped, driven by a robot).',
  mind: 'A robot, or a dropped person a robot drives, changed what it is doing: gas, coast, brake, drift, or unstuck (reversing out of trouble). With where it is.',
  hit: 'Something happened to a car. e: wall, block, mover (a hard knock off one; n is how hard, m/s), bump (cars touching: by is the other, n the closing speed), pad (a push of speed), ramp, boost (a drift\'s boost, n its size 1 to 3), slick, mend (onto a mend lane), wreck (condition down to 0), rescue (stuck too long, put back on the road), finish. cond is the car\'s condition just after.',
  done: 'A lap ended: everyone best first, with place, time (seconds, if they finished), gain (points this lap), score, tried (got far enough round to count), and the condition they brought the ride back in.',
  pick: 'The garage opens: each slot\'s ride and condition after mending, and who picks in what order.',
  took: 'Someone took a ride. chose: picked it themselves; otherwise it was given when their time ran out, which is how robots pick, taking the best going. rank is where it stood among those still free by worth (1 the best), of `free`.',
  seat: 'A person waiting got a seat at the garage, taking over robot `took`, score and all, or with a seat of their own.',
  join: 'A person joined or came back. Newcomers wait for the next garage.',
  leave: 'A person\'s connection dropped. A robot drives for them till they are back.',
  remove: 'A person left for good.',
  end: 'The result, and everyone\'s totals, best first.',
};

const ride = (i: number) => RIDES[i]?.name ?? String(i);
const doing = (k: P.Control, c: P.Car) => (k.y === -1 && c.stuck > 1.1 && c.stuck < 2 ? 'unstuck' : c.drift || k.d ? 'drift' : k.y > 0 ? 'gas' : k.y < 0 ? 'brake' : 'coast');

export class Diary {
  private j: Journal;
  private m: HandMeDownsMatch;
  /** What each driver at the wheel of a robot was last written down as doing. */
  private minds = new Map<number, string>();

  constructor(m: HandMeDownsMatch) {
    this.m = m;
    const s = m.settings, opt = (k: keyof typeof G.SETTINGS) => G.SETTINGS[k].options.find(([v]) => v === s[k])?.[1] ?? s[k];
    this.j = new Journal(LEGEND, () => Math.round(m.time / TICK), {
      track: opt('track'), laps: s.laps, fill: s.fill, skill: opt('skill'), mend: s.mend, pick: s.pick,
      players: m.racers.list.map(r => this.who(r)),
      garage: m.garage.map((g, slot) => ({ slot, ride: ride(g.ride), by: g.by })),
    });
  }
  private who(r: Racer) { return { id: r.id, name: r.name, ...(isRobot(r.id) && { robot: true, skill: r2(r.skill) }) }; }
  text() { return this.j.text(); }

  /** The lights went green. */
  lap() {
    const m = this.m, t = m.track;
    this.minds.clear();
    this.j.write('lap', {
      lap: m.lap, track: tracks[m.index].name, length: r1(t.length), half: r1(t.half[0]),
      grid: [...m.cars].sort((a, b) => b.prog - a.prog).map(c => ({ id: c.id, ride: ride(c.ride), cond: Math.round(c.cond), prog: r1(c.prog) })),
    });
  }

  hit(h: P.Hit) {
    if (h.e === 'drift' || h.e === 'land') return; // drifts show in `mind` and `at`; landings are every bump in the road
    const c = this.m.cars.find(c => c.id === h.id);
    this.j.write('hit', { id: h.id, e: h.e, ...(h.by !== undefined && { by: h.by }), ...(h.n && { n: r1(h.n) }), at: [r1(h.x), r1(h.y)], ...(c && { cond: Math.round(c.cond) }) });
  }

  /** Once a tick while racing, after the cars have moved. */
  tick() {
    const m = this.m, ticks = Math.round(m.time / TICK);
    if (ticks % MIND === 0) for (const r of m.racers.list) this.mind(r);
    if (ticks % EVERY === 0) this.where();
  }
  private driven(r: Racer) { return !this.m.racers.connected(r.id); }
  private mind(r: Racer) {
    const c = this.m.cars.find(c => c.id === r.id);
    if (!c || c.life !== 'run' || !this.driven(r)) return;
    const now = doing(r.control, c);
    if (this.minds.get(r.id) === now) return;
    this.minds.set(r.id, now);
    this.j.write('mind', { id: r.id, doing: now, prog: r1(c.prog), lane: r1(this.m.track.locate(c.x, c.y, c.s).x), speed: r1(P.speed(c)) });
  }
  private where() {
    const m = this.m;
    this.j.write('at', {
      cars: m.running().map(r => {
        const c = m.cars.find(c => c.id === r.id)!, k = r.control;
        return {
          id: c.id, at: [r1(c.x), r1(c.y)], h: r2(c.h), prog: r1(c.prog), lane: r1(m.track.locate(c.x, c.y, c.s).x), speed: r1(P.speed(c)), cond: Math.round(c.cond), ctl: [r1(k.x), k.y, k.d],
          ...(c.drift && { drift: c.drift, charge: r1(c.charge) }), ...(c.boost > 0 && { boost: r1(c.boost) }), ...(c.draft > 0.05 && { draft: r1(c.draft) }),
          ...(c.z > 0 && { air: r1(c.z) }), ...(c.stun > 0 && { stun: r1(c.stun) }), ...(c.slick > 0 && { slick: true }), ...(c.stuck > 0.5 && { stuck: r1(c.stuck) }),
          ...(c.life === 'in' && { in: true }), ...(!isRobot(r.id) && this.driven(r) && { auto: true }),
        };
      }),
    });
  }

  done(order: Racer[]) {
    this.j.write('done', {
      lap: this.m.lap,
      order: order.map(r => ({ id: r.id, place: r.place, ...(r.time !== null && { time: r2(r.time) }), gain: r.gain, score: r.score, tried: r.tried, ride: ride(this.m.garage[r.slot].ride), cond: Math.round(this.m.garage[r.slot].cond) })),
    });
  }
  pick() {
    const m = this.m;
    this.j.write('pick', { lap: m.lap + 1, garage: m.garage.map((g, slot) => ({ slot, ride: ride(g.ride), cond: Math.round(g.cond) })), turns: m.turns });
  }
  /** Before it is taken, so the rest of the garage is still free. */
  took(id: number, slot: number, chose: boolean) {
    const g = this.m.garage, free = ranked(g.map((_, i) => i).filter(i => !g[i].by), i => worth(g[i].ride, g[i].cond));
    this.j.write('took', { id, slot, ride: ride(g[slot].ride), cond: Math.round(g[slot].cond), chose, rank: free.indexOf(slot) + 1, free: free.length });
  }
  seat(r: Racer, took?: number) { this.j.write('seat', { ...this.who(r), ...(took !== undefined && { took }) }); }
  note(k: 'join' | 'leave' | 'remove', id: number) { this.j.write(k, { id, name: this.m.racers.name(id) }); }

  end(result: string) {
    const m = this.m;
    this.j.end({ result, standings: m.standings().map(r => ({ ...this.who(r), score: r.score, ...(r.best !== null && { best: r2(r.best) }) })) });
  }
}
