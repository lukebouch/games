// Everything that happens in a match, written down as it goes, to work out afterwards how it went: every shot, where it went and how each hole was scored.
// Divot Derby has no robots, so it is all people.
import * as G from './rules.ts';
import { levels } from './levels/index.ts';
import { Journal, r1, r2 } from '../../kit/match/journal.ts';
import { TICK } from '../../shared/protocol.ts';
import type { DerbyMatch } from './match.ts';

/** Seconds between lines of where the balls are, while any is rolling. */
const EVERY = 0.5;

const LEGEND = {
  about: 'One match of Divot Derby, mini golf with everyone putting at once. Positions are [x, y] in the hole\'s own units, x to the right and y down the screen; a ball is 0.44 across and the cup 0.8. Angles are radians: 0 is toward +x, and it grows toward +y. Power is 0 to 1 of the hardest shot. hole is counted from 0.',
  match: 'This line: the settings, the holes to be played with their par, and who played.',
  hole: 'A hole begins: its name, par, tee and cup, and who is on it. Play starts after a few seconds\' look at it.',
  shot: 'Someone putted: from where, at what angle and power, which stroke of theirs on this hole it is, and the goody it used (big: a heavy ball, magnet: the cup pulls it in). dizzy: they were dizzy, so their aim wobbled.',
  at: 'Every half second while any ball is rolling: each ball still on the hole, where it is, and its speed in units a second if it is rolling. left is seconds left on the hole\'s clock.',
  rest: 'A ball stopped rolling, here.',
  knock: 'Two balls hit each other here, this hard (units a second).',
  sink: 'A ball went in the cup, on this stroke. place: how many were in before, plus one.',
  splash: 'A ball went in the water. It costs a stroke and goes back to where it was hit from.',
  lost: 'A ball was squeezed off the hole by something moving. It goes back to where it was hit from, free.',
  burrow: 'A ball went down a burrow, and came out at `to`.',
  perk: 'Someone rolled over a goody and got this. dizzy makes everyone else on the hole dizzy instead.',
  failed: 'Someone reached the stroke limit without sinking the ball, and is done on this hole.',
  taunt: 'Someone said one of the taunts.',
  rush: 'on: the last one still putting has a short clock, of left seconds. off: it was given back, as when someone they were waiting on returned.',
  card: 'A hole is over: each player\'s score on it (strokes, or with Win by Speed their finishing place; a miss scores the stroke limit plus one, or with Speed the number playing), how it went for them (in, failed, or out: not on it), and their total so far.',
  join: 'A person joined, or came back.',
  leave: 'A person\'s connection dropped. They may come back.',
  remove: 'A person left for good.',
  end: 'The result, and everyone\'s score on each hole and total. A missed hole counts the worst score anyone got there.',
};

const xy = (x: number, y: number) => [r1(x), r1(y)];

export class Diary {
  private j: Journal;
  private m: DerbyMatch;

  constructor(m: DerbyMatch) {
    this.m = m;
    const s = m.settings;
    this.j = new Journal(LEGEND, () => Math.round(m.time / TICK), {
      settings: {
        scoring: s.scoring ? 'Speed' : 'Strokes', order: s.order ? 'Shuffled' : 'In order', knocks: !!s.knocks, goodies: !!s.goodies,
        time: s.time, limit: s.limit,
      },
      holes: m.holes.map(h => ({ name: levels[h].name, par: levels[h].par })),
      players: m.players.list.map(p => this.who(p.id)),
    });
  }

  private who(id: number) { return { id, name: this.m.players.name(id) }; }
  private write(k: string, o: object = {}) { this.j.write(k, o); }

  /** A hole is teed up. */
  hole() {
    const m = this.m, l = m.course.level;
    this.write('hole', { hole: m.hole, name: l.name, par: l.par, tee: xy(...l.tee), cup: xy(...l.cup), players: m.players.list.filter(p => p.life === 'play').map(p => p.id) });
  }

  /** Before the shot changes anything. */
  shot(p: DerbyMatch['players']['list'][number], angle: number, power: number) {
    this.write('shot', {
      id: p.id, hole: this.m.hole, stroke: p.strokes + 1, from: xy(p.ball.x, p.ball.y), angle: r2(angle), power: r2(power),
      ...(p.perk && { perk: p.perk }), ...(p.dizzy && { dizzy: true }),
    });
  }

  /** Something the match told everyone, or a ball coming to rest. Shots, rails and bumpers are left out: shots are written by `shot`, and the rest are too many. */
  event(e: G.GameEvent | { e: 'rest'; id: number; x: number; y: number }) {
    switch (e.e) {
      case 'knock': return this.write('knock', { at: xy(e.x, e.y), v: r1(e.v) });
      case 'rest': case 'splash': case 'lost': return this.write(e.e, { id: e.id, at: xy(e.x, e.y) });
      case 'sink': return this.write('sink', { id: e.id, at: xy(e.x, e.y), stroke: e.strokes, place: this.m.players.find(e.id)?.place ?? 0 });
      case 'burrow': return this.write('burrow', { id: e.id, at: xy(e.x, e.y), to: xy(e.toX, e.toY) });
      case 'perk': return this.write('perk', { id: e.id, perk: e.perk });
      case 'failed': return this.write('failed', { id: e.id });
      case 'taunt': return this.write('taunt', { id: e.id, said: G.TAUNTS[e.n] });
    }
  }

  /** Once a tick of play. */
  tick() {
    const m = this.m, every = Math.round(EVERY / TICK);
    if (Math.round(m.t / TICK) % every) return;
    const on = m.players.list.filter(p => p.life === 'play');
    if (!on.some(p => p.ball.moving)) return;
    this.write('at', {
      left: r1(m.phase.left),
      balls: on.map(p => ({ id: p.id, at: xy(p.ball.x, p.ball.y), ...(p.ball.moving && { v: r1(Math.hypot(p.ball.vx, p.ball.vy)) }) })),
    });
  }

  rush(on: boolean) { this.write('rush', { on, left: r1(this.m.phase.left) }); }

  /** A hole is over and scored. */
  card() {
    const m = this.m;
    this.write('card', { hole: m.hole, players: m.players.list.map(p => ({ id: p.id, score: p.scores[m.hole] ?? null, how: p.life, strokes: p.strokes, total: m.totalOf(p) })) });
  }

  /** Someone came, went or came back. */
  note(k: 'join' | 'leave' | 'remove', id: number) { this.write(k, this.who(id)); }

  end(result: string) {
    const m = this.m;
    this.j.end({ result, players: m.players.list.map(p => ({ ...this.who(p.id), scores: m.scoresOf(p), total: m.totalOf(p) })) });
  }

  text() { return this.j.text(); }
}
