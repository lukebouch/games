// Everything that happens in a match, written down as it goes, to work out afterwards how the crew hauled each job.
// There are no robots in a real match (robot.ts is only for tests), so it is about people: where they and the load were, who held on, what was hit and who pulled it there.
import * as G from './rules.ts';
import * as P from './physics.ts';
import { levels } from './levels/index.ts';
import { LOADS } from './loads.ts';
import { TICK } from '../../shared/protocol.ts';
import { Journal, r1, r2 } from '../../kit/match/journal.ts';
import type { HaulMatch, Player } from './match.ts';

/** Ticks of play between lines of where everything is. */
const EVERY = Math.round(0.5 / TICK);

const LEGEND = {
  about: 'One match of Dead Weight: a crew of up to 6 people roped to one load, hauling it to the drop-off, job after job. Positions are metres on the job\'s map, [x, y], from its top-left corner, x right and y down; one map square is a metre. Angles are radians, growing clockwise on screen. t stops while nobody is connected, as the match does.',
  match: 'This line: the settings and the jobs to play in order (level, load, seconds allowed, par score for three stars), and who was in the room. crew: hauling, not watching because the crew was full.',
  job: 'A job begins, or begins again after a failure (attempt counts). n is its place in the match from 1; limit is seconds allowed; retries is the second chances left (99 is endless); size is the map in squares; crew is who is roped on.',
  at: 'Every half second of play: left (seconds), hp (the load\'s health, %), the load (centre, angle, speed m/s, spin rad/s, parked if wholly on the drop-off), and each mover: where, speed, steer (the direction they are pushing, each -1 to 1), hold (where their rope is tied on the load, in the load\'s own frame, metres; absent if not holding), strain (rope tension, 0 to about 1), pull (how hard they hauled since the last such line, in the game\'s units), stun (seconds before they can move), flat (under the load), away (disconnected).',
  grab: 'Someone tied their rope on, at hold on the load.',
  drop: 'Someone let go of their rope.',
  miss: 'Someone tried to grab but the load was out of reach, or they were stunned.',
  knock: 'Someone was knocked over, dropping their rope.',
  flat: 'Someone was squashed under the load, dropping their rope.',
  bump: 'The load hit something at v m/s, at [x, y]. damage is the % of health it cost (only bumps over 0.7 m/s cost anything) and hp what was left; blame is each mover\'s share, by how hard they were pulling that way.',
  done: 'A job ended: delivered, ruined (health ran out) or late (time ran out), with its seconds, damage %, score (seconds plus damage, lower is better) and stars. A failure costs a second chance, unless they are endless.',
  join: 'A person joined or came back. crew: on the crew, rather than watching.',
  leave: 'A person\'s connection dropped. They may come back.',
  remove: 'A person left for good.',
  end: 'The result: won (every job delivered), the stars, each job\'s result, and each person\'s totals over the match: pull (hauling, the game\'s units), harm (% of damage blamed on them), flat (times squashed).',
};

export class Diary {
  private j: Journal;
  private m: HaulMatch;
  private plays = 0;
  /** Each one's pull when the last `at` line was written. */
  private pulled = new Map<number, number>();

  constructor(m: HaulMatch) {
    this.m = m;
    const s = m.settings, label = (k: keyof G.Settings) => G.SETTINGS[k].options.find(o => o[0] === s[k])?.[1] ?? s[k];
    this.j = new Journal(LEGEND, () => Math.round(m.time / TICK), {
      settings: { jobs: label('jobs'), retries: label('retries'), time: label('time'), packing: label('packing') },
      jobs: m.jobs.map(i => { const l = levels[i]; return { level: l.name, load: LOADS[l.load].name, limit: r1(l.time * s.time / 100), par: l.par }; }),
      players: m.players.list.map(p => this.who(p)),
    });
  }
  private who(p: Player) { return { id: p.id, name: this.m.players.name(p.id), crew: p.crew, ...(p.away && { away: true }) }; }

  /** A job has just been set out. */
  job() {
    const m = this.m, c = m.course;
    this.plays = 0;
    this.pulled = new Map(m.players.list.map(p => [p.id, p.pull]));
    this.j.write('job', { n: m.job + 1, level: c.level.name, load: c.load.name, attempt: m.attempt, limit: r1(m.limit), retries: m.retries, size: [c.W, c.H], crew: m.world.movers.map(v => v.id) });
  }

  /** Something the world did. Bumps come with what they cost and whose fault they were. */
  event(e: P.Event, cost?: { damage: number; blame: Map<number, number> }) {
    if (e.e === 'bump') {
      return this.j.write('bump', { at: [r1(e.x), r1(e.y)], v: r2(e.v), damage: r2(cost?.damage ?? 0), hp: r1(this.m.hp), blame: Object.fromEntries([...cost?.blame ?? []].map(([id, s]) => [id, r2(s)])) });
    }
    const v = e.e === 'grab' ? this.m.world.movers.find(q => q.id === e.id) : undefined;
    this.j.write(e.e, { id: e.id, ...(v?.hold && { hold: [r2(v.hold[0]), r2(v.hold[1])] }) });
  }

  /** Once each tick of play, after it. */
  tick() { if (this.plays++ % EVERY === 0) this.where(); }
  private where() {
    const m = this.m, c = m.course, l = m.world.load;
    this.j.write('at', {
      left: r1(m.phase.left), hp: r1(m.hp),
      load: { at: [r2(l.x), r2(l.y)], a: r2(l.a), v: r2(Math.hypot(l.vx, l.vy)), w: r2(l.w), ...(P.parked(c, l) && { parked: true }) },
      movers: m.world.movers.map(v => {
        const p = m.players.find(v.id), pull = p ? p.pull - (this.pulled.get(v.id) ?? 0) : 0;
        if (p) this.pulled.set(v.id, p.pull);
        return {
          id: v.id, at: [r2(v.x), r2(v.y)], v: r1(Math.hypot(v.vx, v.vy)),
          ...((v.dx || v.dy) && { steer: [r2(v.dx), r2(v.dy)] }), ...(v.hold && { hold: [r2(v.hold[0]), r2(v.hold[1])], strain: r2(v.strain) }),
          ...(pull >= 0.05 && { pull: r1(pull) }), ...(v.stun > 0 && { stun: r1(v.stun) }), ...(v.flat && { flat: true }), ...(v.away && { away: true }),
        };
      }),
    });
  }

  done(e: G.Entry) {
    if (this.plays % EVERY !== 1) this.where();
    this.j.write('done', { n: this.m.job + 1, level: levels[e.job].name, outcome: e.outcome, seconds: e.seconds, damage: e.damage, score: e.score, stars: e.stars });
  }

  /** Someone came, went or came back. */
  note(k: 'join' | 'leave' | 'remove', p: Player) { this.j.write(k, this.who(p)); }

  end(result: string) {
    const m = this.m;
    this.j.end({
      result, won: m.won, stars: m.log.reduce((n, e) => n + e.stars, 0),
      jobs: m.log.map(e => ({ level: levels[e.job].name, outcome: e.outcome, seconds: e.seconds, damage: e.damage, score: e.score, stars: e.stars })),
      players: m.players.list.map(p => ({ ...this.who(p), pull: Math.round(p.pull), harm: r2(p.harm), flat: p.flat })),
    });
  }

  text() { return this.j.text(); }
}
