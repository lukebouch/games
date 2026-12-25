// Everything that happens in a match, written down as it goes, to work out afterwards how it went and above all how
// robots flew.
// One JSON object a line; kit/match/journal.ts says how lines go. The first says what each kind and field means.
import * as rules from './rules.ts';
import * as land from './land.ts';
import * as physics from './physics.ts';
import { TICK } from '../../shared/protocol.ts';
import { r1, r2, type Journal } from '../../kit/match/journal.ts';
import { Latest, Tallies, journalOf, who } from '../../kit/match/diary.ts';
import { isRobot } from '../../kit/robots.ts';
import type { HungOutToDryMatch } from './match.ts';

/** Ticks between lines of where everyone is. */
const EVERY = Math.round(0.5 / TICK);

const LEGEND = {
  about:
    'One Hung Out to Dry match. Positions are metres, [x, y, z] with y up, sea level at y 0 and the middle of the map at x 0, z 0. Yaw is radians: 0 faces -z, and it grows turning toward -x. Pitch is radians up. Speeds are metres a second. Robots have negative ids. Team 0 is Red, 1 is Blue, and -1 means no teams. Peg p is on washing line floor(p / 5).',
  match:
    "This line: the settings, the washing lines (each line's two ends), the hoop's spots, which team starts at the west end, and who plays on which team.",
  phase:
    'The match moved on: play (the clock runs) or over (the clock ran out; the result follows a few seconds later).',
  at: "Every half second of play: each plane. carrying is how much laundry is on its line; fuel is boost left (0 to 1); out is seconds until it is back after a crash; safe means it can't be cut yet; boost and roll are what it is doing; pins is clothespins in hand; fired and rolls are pins fired and rolls begun since the last such line; flown means a person away whose plane a robot flies. hoop is where it is (a spot), seconds until it moves, and the spot it moves to. pegs is how many pegs have laundry on, loose how many pieces are falling, lost how many have ever fallen to the ground or sea. teams is what each team has delivered.",
  mind: "A robot (or a robot flying for someone away) changed what it is after. goal: pick (laundry off a line, starting at peg `peg` of line `line`), catch (a falling piece, `loose`), chase (cutting plane `prey`'s line) or bank (delivering through the hoop). carrying is how much it has, and want how much it means to have before it goes to the hoop. The first such line for a plane has its skill: 0 Easy, 1 Normal, 2 Hard.",
  take: 'Someone took laundry off peg `peg`.',
  catch: 'Someone caught a falling piece. from: whose line it fell from.',
  cut: "by cut on's line, with a wing or a pin (pin true), and n pieces fell. left is how much on still has. byGoal and onGoal are what each robot of the two was after just then.",
  crash:
    'Someone hit the ground, a house or the bridge, and dropped all n they carried. goal is what a robot was after.',
  bank: 'Someone flew n pieces through the hoop. score is their total delivered.',
  touch: 'Someone skimmed the ground (scrape) or the sea (splash) without crashing.',
  warn: 'The hoop is about to move, to spot `next`.',
  hoop: 'The hoop moved to spot `at`; it goes to `next` after.',
  join: 'A person joined or came back. took: the robot whose seat and score they took.',
  leave: "A person's connection dropped. A robot flies their plane until they are back.",
  remove: 'A person left for good. robot: the robot that has their seat now, if one does.',
  robot: 'A robot came in, to keep the teams even.',
  gone: 'A robot left, to keep the teams even.',
  end: "The result, what each team delivered, and everyone's totals: score (delivered), taken off pegs, caught, banks (trips through the hoop), cuts made and suffered, pieces lost to cuts, crashes and pieces lost to crashes.",
};

type Seat = HungOutToDryMatch['seats']['list'][number];
type Totals = {
  taken: number;
  caught: number;
  banks: number;
  cuts: number;
  cut: number;
  spilt: number;
  crashes: number;
  crashed: number;
};
const vec = (p: readonly number[]) => p.map(r1);

export class Diary {
  private j: Journal;
  private m: HungOutToDryMatch;
  /** Pins fired and rolls begun since the last `at` line, and how far through its roll each plane was a tick ago. */
  private pins = new Map<number, number>();
  private rolls = new Map<number, number>();
  private rolled = new Map<number, number>();
  /** What each robot was last written down as after, and those whose skill is written already. */
  private minds = new Latest();
  private known = new Set<number>();
  private totals = new Tallies<Totals>(() => ({
    taken: 0,
    caught: 0,
    banks: 0,
    cuts: 0,
    cut: 0,
    spilt: 0,
    crashes: 0,
    crashed: 0,
  }));
  private skill: number;

  constructor(m: HungOutToDryMatch, s: rules.Settings) {
    this.m = m;
    this.skill = s.skill;
    this.j = journalOf(LEGEND, m, {
      mode: s.mode ? 'Two teams' : 'Everyone for themselves',
      minutes: s.minutes,
      robots: rules.SETTINGS.robots.options.find(o => o[0] === s.robots)?.[1] ?? s.robots,
      skill: ['Easy', 'Normal', 'Hard'][s.skill],
      ...(m.teams && { west: m.west }),
      lines: land.strung().map(l => [vec(l.a), vec(l.b)]),
      spots: land.spots().map(p => vec([p.x, p.y, p.z])),
      hoop: { at: m.hoop.at, next: m.hoop.next },
      players: m.seats.list.map(p => this.who(p)),
    });
  }

  private who(p: Seat) {
    return who(p.id, this.m.seats.name(p.id), { team: p.team });
  }
  /** What a plane is after, if a robot flies it. */
  private goal(id: number) {
    const s = this.m.seats.find(id);
    return s && this.flown(s) ? this.mind(s).goal : undefined;
  }
  private flown(s: Seat) {
    return this.m.flown(s);
  }
  private mind(s: Seat) {
    const b = s.brain;
    const t = b.target;
    return {
      goal: b.goal,
      ...(b.goal === 'pick' && { line: Math.floor(t / land.PEGS), peg: t }),
      ...(b.goal === 'catch' && { loose: t }),
      ...(b.goal === 'chase' && { prey: t }),
      carrying: s.kinds.length,
      want: b.want,
    };
  }

  /** Something the match told everyone. `from` is whose line a caught piece fell from. */
  event(e: rules.Event, from?: number) {
    switch (e.e) {
      case 'take':
        this.totals.of(e.id).taken++;
        return this.j.write('take', { id: e.id, peg: this.peg(e.p) });
      case 'catch':
        this.totals.of(e.id).caught++;
        return this.j.write('catch', { id: e.id, at: vec(e.p), ...(from !== undefined && { from }) });
      case 'cut': {
        this.totals.of(e.by).cuts++;
        const on = this.totals.of(e.on);
        on.cut++;
        on.spilt += e.n;
        const by = this.goal(e.by);
        const was = this.goal(e.on);
        return this.j.write('cut', {
          by: e.by,
          on: e.on,
          n: e.n,
          left: this.m.seats.find(e.on)?.kinds.length ?? 0,
          at: vec(e.p),
          ...(e.pin && { pin: true }),
          ...(by && { byGoal: by }),
          ...(was && { onGoal: was }),
        });
      }
      case 'crash': {
        const t = this.totals.of(e.id);
        const g = this.goal(e.id);
        t.crashes++;
        t.crashed += e.n;
        return this.j.write('crash', { id: e.id, n: e.n, at: vec(e.p), ...(g && { goal: g }) });
      }
      case 'bank':
        this.totals.of(e.id).banks++;
        return this.j.write('bank', { id: e.id, n: e.n, score: this.m.seats.find(e.id)?.score ?? 0 });
      case 'pin':
        this.pins.set(e.id, (this.pins.get(e.id) ?? 0) + 1);
        return;
      case 'scrape':
      case 'splash':
        return this.j.write('touch', { id: e.id, on: e.e, at: vec(e.p) });
      case 'warn':
        return this.j.write('warn', { next: this.m.hoop.next });
      case 'move':
        return this.j.write('hoop', { at: this.m.hoop.at, next: this.m.hoop.next });
    }
  }
  /** The peg nearest where something was taken: events only say where. */
  private peg([x, y, z]: rules.Vec) {
    let best = -1;
    let d = Infinity;
    for (const p of this.m.pegs) {
      const e = Math.hypot(p.peg.x - x, p.peg.y - y, p.peg.z - z);
      if (e < d) {
        d = e;
        best = p.peg.id;
      }
    }
    return best;
  }

  phase(name: rules.Phase) {
    this.j.write('phase', { name });
  }

  /** Once a match tick in play, after everything in it. */
  tick() {
    const m = this.m;
    for (const s of m.seats.list) {
      if (s.b.roll > (this.rolled.get(s.id) ?? 0)) this.rolls.set(s.id, (this.rolls.get(s.id) ?? 0) + 1);
      this.rolled.set(s.id, s.b.roll);
      // One that has only just taken over hasn't looked for anything yet.
      if (!s.out && this.flown(s) && (s.brain.goal !== 'pick' || s.brain.target >= 0)) this.think(s);
    }
    if (Math.round(m.time / TICK) % EVERY === 0) this.where();
  }
  private think(s: Seat) {
    const mind = this.mind(s);
    const { carrying: _, want: __, ...about } = mind;
    const key = JSON.stringify({ ...about, peg: undefined });
    if (!this.minds.changed(s.id, key)) return;
    const first = !this.known.has(s.id);
    this.known.add(s.id);
    this.j.write('mind', { id: s.id, ...mind, ...(first && { skill: s.brain.level ?? this.skill }) });
  }
  private where() {
    const m = this.m;
    const h = m.hoop;
    const players = m.seats.list.map(s => {
      const b = s.b;
      const fired = this.pins.get(s.id) ?? 0;
      const rolls = this.rolls.get(s.id) ?? 0;
      const flown = !isRobot(s.id) && this.flown(s);
      if (s.out) return { id: s.id, out: r1(s.out), score: s.score, ...(flown && { flown: true }) };
      return {
        id: s.id,
        at: vec([b.x, b.y, b.z]),
        yaw: r2(b.yaw),
        pitch: r2(b.pitch),
        speed: r1(b.v),
        fuel: r2(b.fuel),
        carrying: s.kinds.length,
        pins: s.pins,
        score: s.score,
        ...(s.safe && { safe: true }),
        ...(physics.boosting(b, s.controls) && { boost: true }),
        ...(physics.rolling(b) && { roll: true }),
        ...(fired && { fired }),
        ...(rolls && { rolls }),
        ...(flown && { flown: true }),
      };
    });
    this.pins.clear();
    this.rolls.clear();
    this.j.write('at', {
      left: r1(m.phase.left),
      players,
      hoop: { at: h.at, left: r1(h.left), next: h.next },
      pegs: m.pegs.filter(p => !p.wait).length,
      loose: m.loose.length,
      lost: m.tally.lost,
      ...(m.teams && { teams: [...m.won] }),
    });
  }

  /** Someone came, went or came back, or a robot came or went. */
  note(k: 'join' | 'leave' | 'remove' | 'robot' | 'gone', s: Seat, other?: number) {
    if (k === 'join' && other !== undefined) {
      this.totals.set(s.id, this.totals.of(other));
      this.totals.delete(other);
    }
    this.j.write(k, { ...this.who(s), ...(other !== undefined && { [k === 'join' ? 'took' : 'robot']: other }) });
  }

  end(result: string) {
    const m = this.m;
    this.where();
    this.j.end({
      result,
      ...(m.teams && { teams: [...m.won] }),
      players: m.seats.list.map(s => ({ ...this.who(s), score: s.score, ...this.totals.of(s.id) })),
    });
  }

  text() {
    return this.j.text();
  }
  page(from?: number) {
    return this.j.page(from);
  }
}
