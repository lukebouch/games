// Everything that happens in a match, written down as it goes, to work out afterwards how it went: how each lap was run,
// what knocked whom about, and what last place drew on the hill. There are no robots: everyone is a person.
import * as P from './physics.ts';
import { courses } from './courses/index.ts';
import type { Brush } from './edit.ts';
import type { Pt } from './course.ts';
import type { PeckingMatch, Player } from './match.ts';
import { TICK } from '../../shared/protocol.ts';
import { Journal, r1, r2 } from '../../kit/match/journal.ts';

/** Ticks between lines of where everyone is, while a lap is being run. */
const EVERY = Math.round(0.5 / TICK);

const LEGEND = {
  about: 'One Pecking Order match: chickens race down a hill, and after each lap whoever is bottom of the standings draws on it. Places are metres: x across the hill, y down it from the top, z up. The start line is y 8 and the finish is the course\'s length; x 0 is not always the middle, as the hill bends. lap is the lap being run or just run. Everyone is a person: there are no robots.',
  match: 'This line: the course, the settings, and who played. bump is whether chickens peck and barge each other; pass is the builder\'s pass (they run through their own drawing on the next lap); catchUp is a tailwind for those far behind.',
  go: 'A lap began: who lined up where, as [x, y].',
  at: 'Every half second of a lap: each chicken still running, at [x, y, z], going [across, down] in metres a second. keys are what they hold: dx -1 left, 1 right; dy -1 tuck (faster), 1 brake; hop if hopping. flaps is hops since the last such line. stun is seconds left knocked about; stuck is seconds since they last got further down; ghost means their connection is gone and they touch nobody. home lists those over the line.',
  trip: 'Tripped on a log by not hopping it.',
  bale: 'Knocked aside by a swinging hay bale.',
  thud: 'Ran hard into a hedge, rock or the side of the hill.',
  ramp: 'Thrown into the air by a ramp, which clears hedges.',
  peck: 'by ran up behind id and pecked them aside.',
  squash: 'by landed on id.',
  bump: 'by and id barged into each other.',
  rescue: 'id was stuck too long and was put a little further down, at [x, y].',
  finish: 'id crossed the line, in lap time seconds.',
  rush: 'Someone is home, so the rest have this many seconds left.',
  lap: 'A lap\'s results, best first: place, time (null if they didn\'t finish), got (how far down they got, if not), gain (points this lap) and score (points so far). The last lap counts double.',
  editor: 'Who draws on the hill before the next lap: the bottom of the standings, or 0, the farmer, if nobody is here to. strokes is how many they may draw and time is seconds to do it.',
  drew: 'A stroke drawn: by (0 is the farmer, who draws if the editor draws nothing), what brush, through which [x, y]. rake clears what was drawn.',
  undid: 'The editor took back their last stroke.',
  refused: 'A stroke that would have blocked the hill, or wasn\'t allowed, and wasn\'t drawn.',
  join: 'A person joined or came back.',
  leave: 'A person\'s connection dropped. They may come back.',
  remove: 'A person left for good.',
  end: 'The result, and the standings: score, best lap time in seconds, and their place in each lap (0 if they didn\'t run it).',
};

const at = (b: { x: number; y: number }) => [r1(b.x), r1(b.y)];
const pts = (p: readonly Pt[]) => p.map(([x, y]) => [r1(x), r1(y)]);

export class Diary {
  private j: Journal;
  private m: PeckingMatch;
  /** Ticks into the lap, hops since the last `at` line, and where each came in each lap. */
  private ticks = 0;
  private flaps = new Map<number, number>();
  private places = new Map<number, number[]>();

  constructor(m: PeckingMatch) {
    this.m = m;
    const s = m.settings, c = courses[m.index];
    this.j = new Journal(LEGEND, () => Math.round(m.time / TICK), {
      course: c.name, length: m.course.length, laps: s.laps, strokes: s.strokes, time: s.time, bump: !!s.bump, pass: !!s.pass, catchUp: !!s.catchUp,
      players: m.players.list.map(p => this.who(p)),
    });
  }

  private who(p: Player) { return { id: p.id, name: this.m.players.name(p.id) }; }
  text() { return this.j.text(); }

  go() {
    this.ticks = 0; this.flaps.clear();
    this.j.write('go', { lap: this.m.lap, birds: this.m.players.list.filter(p => p.bird.life !== 'out').map(p => ({ id: p.id, at: at(p.bird), ...(p.bird.ghost && { ghost: true }) })) });
  }

  /** Something that happened to a chicken in a lap. Landings are left out and hops only counted: there are too many. */
  hit(h: P.Hit, t: number) {
    if (h.e === 'flap') { this.flaps.set(h.id, (this.flaps.get(h.id) ?? 0) + 1); return; }
    if (h.e === 'land') return;
    this.j.write(h.e, { id: h.id, ...(h.by && { by: h.by }), at: at(h), ...(h.e === 'finish' && { time: r2(t) }) });
  }
  rush(left: number) { this.j.write('rush', { left: r1(left) }); }

  /** Once a tick of a lap, after it is run. */
  race() {
    if (this.ticks++ % EVERY) return;
    const list = this.m.players.list, home = list.filter(p => p.bird.life === 'in').map(p => p.id);
    const birds = list.filter(p => p.bird.life === 'run').map(p => {
      const b = p.bird, k = p.control, flaps = this.flaps.get(p.id) ?? 0, keys = { ...(k.dx && { dx: k.dx }), ...(k.dy && { dy: k.dy }), ...(k.f && { hop: true }) };
      return {
        id: p.id, at: [r1(b.x), r1(b.y), r1(b.z)], v: [r1(b.vx), r1(b.vy)],
        ...(Object.keys(keys).length && { keys }), ...(flaps && { flaps }), ...(b.stun > 0 && { stun: r1(b.stun) }), ...(b.stuck >= 1 && { stuck: r1(b.stuck) }), ...(b.ghost && { ghost: true }),
      };
    });
    this.flaps.clear();
    this.j.write('at', { lap: this.m.lap, lapTime: r1(this.m.t), birds, ...(home.length && { home }) });
  }

  lap(order: Player[]) {
    for (const p of this.m.players.list) {
      const was = this.places.get(p.id) ?? [];
      was[this.m.lap - 1] = p.place;
      this.places.set(p.id, was);
    }
    this.j.write('lap', {
      lap: this.m.lap,
      players: order.map(p => ({ id: p.id, place: p.place, time: p.time === null ? null : r2(p.time), ...(p.time === null && { got: r1(p.bird.best) }), gain: p.gain, score: p.score })),
    });
  }
  editor(id: number) { this.j.write('editor', { lap: this.m.lap + 1, by: id, strokes: this.m.settings.strokes, time: this.m.settings.time }); }
  drew(by: number, stroke: { brush: Brush; pts: Pt[] }) { this.j.write('drew', { lap: this.m.lap + 1, by, brush: stroke.brush, pts: pts(stroke.pts) }); }
  did(k: 'undid' | 'refused') { this.j.write(k, { by: this.m.editor }); }

  /** Someone came, went or came back. */
  note(k: 'join' | 'leave' | 'remove', p: Player) { this.j.write(k, this.who(p)); }

  end(result: string) {
    this.j.end({
      result,
      players: this.m.standings().map(p => ({
        ...this.who(p), score: p.score, best: p.best === null ? null : r2(p.best),
        places: Array.from({ length: this.m.settings.laps }, (_, i) => this.places.get(p.id)?.[i] ?? 0),
      })),
    });
  }
}
