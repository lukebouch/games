// The log of one match of Splashdown, to work out afterwards how it went: where everyone jumped and landed, what they
// found, how they got about, who soaked whom, and when the ring moved.
// One JSON object a line, each with `k` for what kind of line it is and `t` for seconds since the match began (the
// countdown included).
// The first line says what each kind and field means, so that whoever reads the file needs nothing else.
import { Journal as Lines, r1, r2 } from '../../kit/match/journal.ts';
import { TICK } from '../../shared/protocol.ts';
import { ticks } from '../../engine/numbers.ts';
import { COUNTDOWN } from './fight/numbers.ts';
import * as P from './fight/guns.ts';
import type * as K from './fight/messages.ts';
import type { Player } from './fight/players.ts';
import { circleOf } from './fight/ring.ts';
import { kindsOf, manyOf } from './arms/pocket.ts';
import { KINDS as TUNES } from './band/kinds.ts';
import { where } from './finale/trip.ts';
import { NAMES, WORN, inAll, kindOf, type Kind } from './gear.ts';
import { headingOf } from './flight.ts';
import { FINDS } from './hunt/finds.ts';
import type { Splashdown } from './match.ts';
import { KINDS as PALS } from './pals/kinds.ts';
import { jumper, type Deed } from './parts.ts';
import * as R from './rules.ts';
import { DAYS as SKIES } from './skies/days.ts';
import { KINDS as STEEDS } from './steeds/kinds.ts';
import { DAYS } from './twists/days.ts';

/**
 * Ticks between lines of where everyone is, and between looks at how each gets about and at whether a robot has changed
 * its mind.
 */
const EVERY = ticks(1);
const LOOK = 6;
const LEGEND = {
  about:
    'One match of Splashdown. Positions are metres, [x, y, z] with y up, and the middle of the island at x 0, z 0. Yaw is radians: 0 faces -z, and it grows turning toward -x. Robots have negative ids. `place` is the nearest place with a name.',
  match:
    "This line: the day's weather and surprise, the settings, the way the plane flew, and who played on which side. Side 0 is Red, 1 is Blue, and -1 means everyone alone. In ring, each stage is a circle that it closes to between `from` and `to` seconds left.",
  jump: 'Someone left the plane: how many seconds into play, and how high up.',
  land: 'Their parachute came down: where, how many seconds they were in the air, and whether in water.',
  take: 'Someone picked something up: what, and how many balls or how many of it.',
  move: 'Someone gets about in another way from here on: on foot, swimming, on wings, with a jetpack, driving or riding along in something, on an animal, on a ride or the train, or swept off by a wave, a twister or an avalanche. `for` is how many seconds they had gone the way before, which is `was`.',
  did: 'Something someone did on the island: opened a chest, played with a toy, caught a fish, splashed or pestered an animal, did someone a favour, ate or picked a plant, got on an animal, went up in a balloon, played a tune, swapped something, dug something up, or made friends with a small animal. `which` says which one, by its name or its number.',
  hit: "Water hit someone. wet is how soaked they are now, out of 100. coat: their raincoat took some of it. safe: it didn't count, as they had just landed, something kept it off them or it came from their own side.",
  out: 'Someone went out for good. by and with: who soaked them through and what with, how far off that one was, and what each robot of the two was about just then. Otherwise why: ring (caught outside it), sea (ran out of breath) or away (gone too long). carrying is what they left behind.',
  toss: 'A water balloon was thrown.',
  boom: 'Something burst: a water balloon, or what a gun fires.',
  placed: 'A sentry was put down.',
  wreck: 'A sentry was broken: whose it was, and by whom.',
  ring: 'The ring began to close to the next circle, or (`still`) got there. left is how many are still in.',
  at: 'Every second: everyone still in, how they get about, how soaked they are, and what they have. water is balls in the gun in hand and to spare. fired is shots since the last such line.',
  mind: 'A robot changed what it is about. doing: flinch (just hit by water from nowhere), use (a water balloon or sentry), fight (on its foe), wreck (breaking a sentry of the other side, `sentry`), wander (between fights, following its plan). plan is where it is going and why, and holding whether it is keeping to a spot there. feel is its mood (0 to 1) and what it thinks it knows: who it is chasing and how sure, a rumour of someone, foes in sight. The first such line for a robot has its temper, which says what sort of player it is.',
  join: 'Someone joined or came back. gone: the robot whose seat they took. late: they only watch, as it had begun.',
  leave: "Someone's connection dropped. They may come back.",
  remove: 'Someone left for good.',
};
/** What `which` of a deed is called, where it has a name. */
const NAMED: Partial<Record<Deed, (n: number) => string | undefined>> = {
  ride: n => STEEDS[n],
  pal: n => PALS[n]?.name,
  tune: n => TUNES[n],
  dig: n => FINDS[n]?.id,
};

const at = (b: { x: number; y: number; z: number }) => [r1(b.x), r1(b.y), r1(b.z)];
const vec = (v: K.Vec) => v.map(r1);
const rounded = (o: object): object =>
  Object.fromEntries(
    Object.entries(o).map(([k, v]) => [
      k,
      typeof v === 'number' ? r2(v) : Array.isArray(v) ? v.map(n => (typeof n === 'number' ? r2(n) : n)) : v,
    ]),
  );

/** How someone gets about just now. */
export function wayOf(p: Player): string {
  const b = jumper(p);
  if (b.aboard) return 'plane';
  if (b.air) return 'parachute';
  if (b.tumble) return 'swept by a wave';
  if (b.whirl) return 'swept by a twister';
  if (b.snow) return 'swept by an avalanche';
  if (b.drive) return `driving a ${b.drive.kind}`;
  if (b.seat) return 'riding along';
  if (b.mount) return `on a ${b.mount.kind}`;
  if (b.rail) return b.rail.on;
  if (b.ride) return 'coaster';
  if (b.train?.on) return 'train';
  if (b.perch) return 'sitting';
  if (b.swim) return 'swimming';
  if (b.glide) return 'wings';
  return b.jet ? 'jetpack' : 'foot';
}

export class Journal {
  private readonly lines: Lines;
  private readonly m: Splashdown;
  /** Shots each has fired since the last `at` line. */
  private shots = new Map<number, number>();
  /** What fired each ball still in the air, what the last thing to burst was, and what last hit each of them. */
  private balls = new Map<number, string>();
  private burst = '';
  private hits = new Map<number, string>();
  /** How each gets about, and the tick they began to. */
  private ways = new Map<number, { way: string; since: number }>();
  /** What each robot was last written down as about, and those whose temper is written already. */
  private minds = new Map<number, string>();
  private known = new Set<number>();
  /** The stage of the ring that was last written down as closing, and as reached. */
  private closing = 0;
  private reached = 0;

  constructor(m: Splashdown) {
    this.m = m;
    const s = m.settings;
    const { flight: f, ring } = m;
    this.lines = new Lines(LEGEND, () => m.ticks, {
      island: m.world.name,
      weather: SKIES[m.sky].name,
      surprise: DAYS[m.day].name,
      ...m.today,
      sides: R.SETTINGS.party.options[s.party][1],
      minutes: s.minutes,
      robots: R.SETTINGS.fill.options[s.fill][1],
      skill: R.SETTINGS.skill.options[s.skill][1],
      size: [m.world.w, m.world.d],
      flight: { from: [r1(f.x0), r1(f.z0)], yaw: r2(headingOf(f)) },
      ring: ring.stages.map(c => ({ at: [r1(c.x), r1(c.z)], r: r1(c.r), from: r1(c.from), to: r1(c.to) })),
      players: m.players.map(p => this.who(p)),
    });
    for (const p of m.players) this.ways.set(p.id, { way: 'plane', since: 0 });
  }

  private write(k: string, o: object = {}) {
    this.lines.write(k, o);
  }
  private who(p: Player) {
    return { id: p.id, name: this.m.nameOf(p), side: p.team, ...(p.bot && { robot: true }) };
  }
  private gun(p: Player) {
    return NAMES[kindOf(P.inHand(p.weapon))];
  }
  private get played() {
    return r1(this.m.ticks * TICK - COUNTDOWN);
  }
  private spot(b: { x: number; y: number; z: number }) {
    return { at: at(b), place: where(b.x, b.z).replace(/^(at|near) /, '') };
  }
  /** Everything they have, by name, and how much of it. */
  private carrying(p: Player) {
    const b = jumper(p);
    const all: Record<string, number> = {};
    for (const h of P.bagOf(p.weapon)) all[NAMES[kindOf(h)]] = inAll(h);
    for (const kind of kindsOf(p)) all[NAMES[kind]] = manyOf(p, kind);
    for (const kind of WORN) {
      if (b[kind]) all[NAMES[kind]] = 1;
    }
    if (this.m.finds.smocks.has(p.id)) all[NAMES.smock] = 1;
    return all;
  }

  /**
   * Something the match told everyone. Marks on the island, balls that vanish and reloads are left out, and shots are
   * only counted: there are too many.
   */
  event(e: K.GameEvent) {
    switch (e.e) {
      case 'shot': {
        const with_ = e.sentry ? 'Sentry' : NAMES[kindOf({ gun: e.gun })];
        this.shots.set(e.by, (this.shots.get(e.by) ?? 0) + 1);
        this.balls.set(e.b, with_);
        return;
      }
      case 'gone':
      case 'ding':
        this.balls.delete(e.b);
        return;
      case 'boom':
        this.burst = e.rocket ? NAMES.rpg : e.gun !== undefined ? NAMES[kindOf({ gun: e.gun })] : NAMES.grenades;
        return this.write('boom', { by: e.by, what: this.burst, at: vec(e.at) });
      case 'hit': {
        const on = this.m.find(e.on)!;
        const by = this.m.find(e.by);
        const with_ = this.balls.get(e.b) ?? (this.burst || (by ? this.gun(by) : ''));
        this.balls.delete(e.b);
        this.hits.set(e.on, with_);
        return this.write('hit', {
          by: e.by,
          on: e.on,
          with: with_,
          at: vec(e.at),
          ...(e.safe ? { safe: true } : { wet: Math.round((e.wet ? this.m.wetness(on) : 1) * 100) }),
          ...(e.wet && this.m.finds.smocks.has(e.on) && { coat: true }),
        });
      }
      case 'wreck':
        return this.write('wreck', { of: e.of, by: e.by, at: vec(e.at) });
      case 'toss':
      case 'placed':
        return this.write(e.e, { by: e.by, at: vec(e.at) });
    }
  }
  /** Someone is out for good, with everything still on them. */
  gone(p: Player) {
    const m = this.m;
    const by = m.find(p.by);
    const mind = (q: Player) => m.crew?.about(q)?.facts();
    this.write('out', {
      on: p.id,
      ...(p.fate === 'splat' ? { by: p.by, with: this.hits.get(p.id) ?? '' } : { why: p.fate }),
      ...this.spot(p.body),
      going: wayOf(p),
      left: m.players.filter(q => !q.fate).length,
      carrying: this.carrying(p),
      ...(by &&
        by !== p && {
          from: at(by.body),
          far: r1(Math.hypot(by.body.x - p.body.x, by.body.y - p.body.y, by.body.z - p.body.z)),
        }),
      ...(p.bot && { onMind: mind(p) }),
      ...(by?.bot && by !== p && { byMind: mind(by) }),
    });
    this.ways.delete(p.id);
  }
  took(p: Player, kind: Kind, n: number) {
    this.write('take', { id: p.id, what: NAMES[kind], ...(n && { n }), ...this.spot(p.body) });
  }
  did(p: Player, what: Deed, which: number) {
    this.write('did', { id: p.id, what, which: NAMED[what]?.(which) ?? which, ...this.spot(p.body) });
  }
  /** Someone came, went or came back. */
  note(k: 'join' | 'leave' | 'remove', p: Player, gone?: Player) {
    this.write(k, {
      ...this.who(p),
      ...(gone && { gone: gone.id }),
      ...(k === 'join' && !this.m.phase.is('ready') && !this.ways.has(p.id) && !p.fate && { late: true }),
    });
  }

  /** Once a match tick, after everything in it. */
  tick() {
    const m = this.m;
    if (this.lines.ended || !m.phase.is('play')) return;
    this.rings();
    // Leaving the plane and landing are told of to the tick, and the rest often enough.
    for (const p of m.players) {
      if (p.alive) {
        const was = this.ways.get(p.id);
        if (m.ticks % LOOK === 0 || was?.way === 'plane' || was?.way === 'parachute') this.going(p, was);
      }
    }
    if (m.ticks % LOOK === 0) {
      for (const p of m.seats.robots) this.mind(p);
    }
    if (m.ticks % EVERY === 0) this.everyone();
  }
  private going(p: Player, was = { way: 'plane', since: 0 }) {
    const way = wayOf(p);
    const now = this.m.ticks;
    const b = jumper(p);
    if (way === was.way) {
      if (!this.ways.has(p.id)) this.ways.set(p.id, was);
      return;
    }
    this.ways.set(p.id, { way, since: now });
    const took = r1((now - was.since) * TICK);
    if (was.way === 'plane') this.write('jump', { id: p.id, played: this.played, high: r1(b.y), at: at(b) });
    else if (was.way === 'parachute')
      this.write('land', { id: p.id, ...this.spot(b), took, ...((b.swim || b.wade) && { water: true }) });
    else this.write('move', { id: p.id, way, was: was.way, for: took, ...this.spot(b) });
  }
  private rings() {
    const { stages } = this.m.ring;
    const left = this.m.phase.left * TICK;
    const still = this.m.players.filter(p => !p.fate).length;
    const tell = (n: number, more: object) =>
      this.write('ring', { n, at: [r1(stages[n].x), r1(stages[n].z)], r: r1(stages[n].r), ...more, left: still });
    while (this.closing + 1 < stages.length && left <= stages[this.closing + 1].from)
      tell(++this.closing, { by: r1(left - stages[this.closing].to) });
    while (this.reached + 1 < stages.length && left <= stages[this.reached + 1].to)
      tell(++this.reached, { still: true });
  }
  private mind(p: Player) {
    const r = this.m.crew?.about(p);
    const b = jumper(p);
    if (!r || !p.alive || b.aboard || b.air) return;
    const { mind, feel } = r.facts();
    const key = JSON.stringify(mind);
    if (this.minds.get(p.id) === key) return;
    this.minds.set(p.id, key);
    const first = !this.known.has(p.id);
    this.known.add(p.id);
    this.write('mind', {
      id: p.id,
      ...mind,
      feel,
      ...(first && { temper: rounded(r.temper), skill: rounded(r.skill) }),
    });
  }
  private everyone() {
    const m = this.m;
    const { ring } = m;
    const c = circleOf(ring, m.phase.is('play') ? m.phase.left * TICK : 0);
    this.write('at', {
      left: r1(m.phase.left * TICK),
      ring: { at: [r1(c.x), r1(c.z)], r: r1(c.r) },
      ...(m.teams && { still: m.left }),
      players: m.players
        .filter(p => p.alive)
        .map(p => {
          const b = p.body;
          const fired = this.shots.get(p.id) ?? 0;
          const wet = Math.round(m.wetness(p) * 100);
          return {
            id: p.id,
            at: at(b),
            yaw: r2(p.yaw),
            speed: r1(Math.hypot(b.vx, b.vz)),
            going: wayOf(p),
            gun: this.gun(p),
            water: [p.weapon.ammo, p.weapon.spare ?? 0],
            ...(wet && { wet }),
            ...(fired && { fired }),
            ...(b.crouch && { crouch: true }),
            ...(p.weapon.reload && { reloading: true }),
            ...(p.shield && { shield: true }),
            ...(p.outside && { outsideRing: r1(p.outside * TICK) }),
            ...(p.away && { away: true }),
          };
        }),
      ...(m.nades.length && { balloons: m.nades.map(n => ({ by: n.by, at: at(n) })) }),
      ...(m.sentries.length && { sentries: m.sentries.map(s => ({ by: s.by, at: at(s) })) }),
    });
    this.shots.clear();
  }

  end(headline: string, won: string[]) {
    if (this.lines.ended) return;
    this.everyone();
    const m = this.m;
    const seconds = (n: number) => r1(n * TICK);
    this.lines.end({
      result: headline,
      won,
      played: this.played,
      players: m.players.map(p => ({
        ...this.who(p),
        soaked: p.splats,
        ...(p.fate ? { fate: p.fate, lasted: seconds(p.lasted) } : { carrying: this.carrying(p) }),
        ...(p.bot && { style: m.crew?.style(p) }),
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
