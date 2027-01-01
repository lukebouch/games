// Everything that happens in a match, written down as it goes, to work out afterwards how it went and above all how
// robots played.
// One JSON object a line, each with `k` for what kind of line it is and `t` for seconds since the match began (the
// countdown included).
// The first line says what each kind and field means, so that whoever reads the file needs nothing else.
import { BUCKET, MODE_NAMES, SLOSH_FAN, playSeconds, specOf, ticks } from './rules.ts';
import type { GameEvent } from './protocol.ts';
import { MAPS } from './maps/index.ts';
import { radiusOf } from './ring.ts';
import { baseAt } from '../../engine/world.ts';
import { Minds, Shots, apart, at, vec } from '../../engine/match/jotting.ts';
import { TICK } from '../../shared/protocol.ts';
import { Journal as Lines, r1, r2 } from '../../kit/match/journal.ts';
import type { PaintballMatch, Player } from './match.ts';
import type { Robot } from './robot.ts';

/** Ticks between lines of where everyone is, and between looks at whether a robot has changed its mind. */
const EVERY = ticks(0.5);
const LOOK = 6;
const LEGEND = {
  about:
    'One paintball match. Positions are metres, [x, y, z] with y up, and the middle of the map at x 0, z 0. Yaw ' +
    'is radians: 0 faces -z, and it grows turning toward -x. Pitch is radians up. Robots have negative ids.',
  match:
    'This line: the map, mode and settings, and who played on which team. Team 0 is Red, 1 is Blue, and -1 means ' +
    'no teams.',
  at:
    'Every half second: everyone, alive or not. fired is shots since the last such line. In Elimination, ring is ' +
    "its radius now; on the hill modes, hill is who holds it; score is the teams' scores.",
  mind:
    'A robot changed what it is about. doing: flinch (just hit by paint from nowhere), use (a grenade or sentry), ' +
    'fight (on its foe), wreck (breaking a sentry of the other side, `sentry`), wander (between fights, following ' +
    'its plan). plan: push, flank, hold, mate, roam, hill, watch, raid or guard, with where it is going and ' +
    'whether it is holding a spot there. errand: urgent flag or ring business. role, in Capture the Flag: lead ' +
    '(going for the flag or bringing it home), escort (going with whoever that is, `with`, to keep them alive) or ' +
    'guard (staying at home); none means doing as it likes. feel is its mood (0 to 1) and what it thinks it ' +
    'knows: who it is chasing and how sure, a rumour of someone, foes in sight. The first such line for a robot ' +
    'has its temper, which says what sort of player it is.',
  round: 'An Attack & Defend round ended. Play time in seconds excludes the countdown and the pause between rounds.',
  back: 'Someone came in or back, at a spawn.',
  hit: "Paint hit someone. safe: it didn't count (a shield, a base or a teammate).",
  out:
    'Someone went out: who splatted whom with what, from how far, how long the one splatted had been in, and what ' +
    'each robot of the two was about just then. In Elimination, or overtime, out is for good.',
  swipe: 'Someone started a swipe of their paintbrush.',
  toss: 'A grenade thrown.',
  boom: 'A grenade went off.',
  placed: 'A sentry put down.',
  wreck: 'A sentry broken by paint or a grenade: whose it was, and who broke it.',
  flag: 'Capture the Flag: take, drop, home (it went back) or score.',
  hill: 'Who holds the hill now: a team, or without teams a player.',
  join: 'A person joined or came back. gone: the robot whose seat they took.',
  leave: "A person's connection dropped. They may come back.",
  remove: 'A person left for good.',
};

/** The kit's journal, with what a paintball match has to say. */
export class Journal {
  private readonly lines: Lines;
  private readonly m: PaintballMatch;
  private readonly robot: (p: Player) => Robot | undefined;
  /** Since the last `at` line. */
  private readonly shots = new Shots();
  /** What fired each ball still in the air, and what last hit each player. */
  private readonly balls = new Map<number, string>();
  private readonly hits = new Map<number, string>();
  /** The tick each one's life began. */
  private readonly born = new Map<number, number>();
  private readonly minds = new Minds();

  constructor(m: PaintballMatch, robot: (p: Player) => Robot | undefined) {
    this.m = m;
    this.robot = robot;
    const s = m.settings;
    const w = m.world;
    this.lines = new Lines(LEGEND, () => m.ticks, {
      map: MAPS[m.map]?.name ?? m.map,
      mode: MODE_NAMES[s.mode],
      teams: m.teams,
      night: m.night,
      ...(m.round ? { roundSeconds: playSeconds(s) } : { minutes: m.exploring ? null : s.minutes }),
      skill: ['Easy', 'Normal', 'Hard'][s.skill],
      robots: ['None', 'Few', 'Normal', 'Lots'][s.fill],
      size: [w.w, w.d],
      ...(m.onHill && { hill: { at: at(w.zone), w: w.zone.w, d: w.zone.d } }),
      ...(m.flags && { flags: m.flags.list.map(f => ({ team: f.team, at: at(f) })) }),
      ...(m.ring && { ring: { at: [r1(m.ring.x), r1(m.ring.z)], r: r1(m.ring.r), closes: r1(m.ring.s) } }),
      bases: w.bases.map(b => ({ team: b.side, from: [r1(b.x0), r1(b.z0)], to: [r1(b.x1), r1(b.z1)] })),
      players: m.players.map(p => this.who(p)),
    });
  }

  private get ended() {
    return this.lines.ended;
  }
  private write(k: string, o: object = {}) {
    this.lines.write(k, o);
  }
  private who(p: Player) {
    return { id: p.id, name: p.bot || this.m.seats.name(p.id), team: p.team, ...(p.bot && { robot: true }) };
  }
  private gun(p: Player) {
    return specOf(p.weapon.gun).name;
  }

  /**
   * Something the match told everyone. Paint on the world, balls that vanish and reloads are left out, and shots are
   * only counted: there are too many.
   */
  event(e: GameEvent) {
    if (this.ended) return;
    switch (e.e) {
      case 'shot':
        this.shots.add(e.by);
        // Of a slosh only the first ball is told of, and the ids of the rest follow on.
        if (e.gun === BUCKET) for (let i = 0; i < SLOSH_FAN.n; i++) this.balls.set(e.b + i, 'bucket');
        else this.balls.set(e.b, e.sentry ? 'sentry' : specOf(e.gun).name);
        return;
      case 'gone':
      case 'ding':
        this.balls.delete(e.b);
        return;
      case 'thaw':
        return this.write('thaw', { by: e.by, on: e.on });
      case 'back': {
        const p = this.m.find(e.on);
        this.born.set(e.on, this.m.ticks);
        return this.write('back', { id: e.on, at: vec(e.at), ...(p && { gun: this.gun(p) }) });
      }
      case 'hit': {
        const what = e.brush ? 'brush' : (this.balls.get(e.b) ?? 'grenade');
        this.balls.delete(e.b);
        this.hits.set(e.on, what);
        return this.write('hit', { by: e.by, on: e.on, with: what, at: vec(e.at), ...(e.safe && { safe: true }) });
      }
      case 'out':
        return this.out(e);
      case 'wreck':
        return this.write('wreck', { of: e.of, by: e.by, at: vec(e.at) });
      case 'swipe':
      case 'toss':
      case 'boom':
      case 'placed':
        return this.write(e.e, { by: e.by, at: vec(e.at) });
      case 'flag':
        return this.write('flag', { of: e.of, by: e.by, did: e.did });
      case 'hill':
        return this.write(e.e, { by: e.by });
    }
  }
  private out(e: Extract<GameEvent, { e: 'out' }>) {
    const m = this.m;
    const on = m.find(e.on);
    const by = m.find(e.by);
    if (e.ring || !on)
      return this.write('out', {
        by: e.by,
        on: e.on,
        with: 'ring',
        ...(on && { at: at(on.body), lasted: this.lasted(on) }),
      });
    this.write('out', {
      by: e.by,
      on: e.on,
      with: this.hits.get(e.on) ?? '',
      at: at(on.body),
      lasted: this.lasted(on),
      crouched: on.body.crouch,
      gun: this.gun(on),
      ...(e.behind && { behind: true }),
      ...(by &&
        by !== on && {
          from: at(by.body),
          far: apart(by.body, on.body),
          byGun: this.gun(by),
          byAlive: by.alive,
        }),
      ...(on.bot && { onMind: this.robot(on)?.facts() }),
      ...(by?.bot && by !== on && { byMind: this.robot(by)?.facts() }),
    });
  }
  /** Seconds this life of theirs lasted. */
  private lasted(p: Player) {
    return r1((this.m.ticks - (this.born.get(p.id) ?? 0)) * TICK);
  }

  round() {
    const m = this.m;
    const round = m.round!;
    this.write('round', {
      number: round.number,
      attack: round.attack,
      ...round.result,
      seconds: r2(m.phase.t * TICK),
      score: m.teamScores,
    });
  }

  /** Once a match tick, after everything in it. */
  tick() {
    const m = this.m;
    if (this.ended) return;
    if (m.ticks % LOOK === 0) {
      for (const p of m.seats.robots) {
        const robot = p.alive && this.robot(p);
        const mind = robot && this.minds.changed(p.id, robot);
        if (mind) this.write('mind', mind);
      }
    }
    if (m.ticks % EVERY === 0) this.where();
  }
  /** Someone who is out, for a line of where everyone is. */
  private unseen(p: Player) {
    return {
      id: p.id,
      alive: false,
      ...(p.back && { back: r1(p.back * TICK) }),
      ...(p.ice && { frozen: at(p.ice), thawing: p.ice.by }),
      ...(p.fate && { fate: p.fate }),
      ...(p.away && { away: true }),
    };
  }
  /** And someone who is in. */
  private seen(p: Player) {
    const b = p.body;
    const fired = this.shots.of(p.id);
    const base = baseAt(this.m.world, b.x, b.y, b.z);
    return {
      id: p.id,
      at: at(b),
      yaw: r2(p.yaw),
      pitch: r2(p.pitch),
      speed: r1(Math.hypot(b.vx, b.vz)),
      gun: this.gun(p),
      ammo: p.weapon.ammo,
      ...(fired && { fired }),
      ...(b.crouch && { crouch: true }),
      ...(!b.ground && !b.climb && { air: true }),
      ...(b.climb && { climbing: true }),
      ...(b.wade && { wading: true }),
      ...(p.weapon.reload && { reloading: true }),
      ...(p.shield && { shield: true }),
      ...(base && { base: base.side }),
      ...(p.outside && { outsideRing: r1(p.outside * TICK) }),
      ...(p.away && { away: true }),
      ...(p.grenades && { grenades: p.grenades }),
      ...(p.sentries && { sentries: p.sentries }),
    };
  }
  private where() {
    const m = this.m;
    const players = m.players.map(p => (p.alive ? this.seen(p) : this.unseen(p)));
    this.shots.clear();
    this.write('at', {
      phase: m.phase.name,
      players,
      ...(m.teams && { score: m.teamScores }),
      ...(m.ring && { ring: r1(radiusOf(m.ring, m.phase.is('play') ? m.phase.left * TICK : Infinity)) }),
      ...(m.onHill && { hill: { ...m.hill } }),
      ...(m.flags && { flags: m.flags.list.map(f => ({ state: f.state, at: at(f), ...(f.by && { by: f.by }) })) }),
      ...(m.nades.length && { nades: m.nades.map(n => ({ by: n.by, at: at(n) })) }),
      ...(m.sentries.length && { sentries: m.sentries.map(s => ({ by: s.by, at: at(s) })) }),
    });
  }

  /** Someone came, went or came back. */
  note(k: 'join' | 'leave' | 'remove', p: Player, gone?: Player, was?: number) {
    if (!this.ended) this.write(k, { ...this.who(p), ...(gone && { gone: gone.id }), ...(was && { was }) });
  }
  /** An admin, `by`, put them at rank `n`. */
  ranked(p: Player, n: number, by: number) {
    if (!this.ended) this.write('rank', { ...this.who(p), rank: n, by });
  }

  end(headline: string, won: string[]) {
    if (this.ended) return;
    this.where();
    const m = this.m;
    this.lines.end({
      result: headline,
      won,
      ...(m.teams && { score: m.teamScores }),
      players: m.players.map(p => ({
        ...this.who(p),
        score: m.scoreOf(p),
        splats: p.splats,
        outs: p.outs,
        rank: p.rank,
        points: Math.floor(p.points + 1e-6),
        ...(p.caps && { caps: p.caps }),
        ...(m.freezeTag && { rescues: p.saves }),
        ...(p.held && { held: r1(p.held * TICK) }),
        ...(p.fate && { fate: p.fate, lasted: r1(p.lasted * TICK) }),
        ...(p.bot && { style: this.robot(p)?.temper.style }),
      })),
    });
  }

  /** All of it, as a file. */
  text() {
    return this.lines.text();
  }
  page(from?: number) {
    return this.lines.page(from);
  }
}
