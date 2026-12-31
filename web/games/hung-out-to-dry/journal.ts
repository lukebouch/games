// Everything that happens in a match, written down as it goes, to work out afterwards how it went and above all how
// robots flew.
// One JSON object a line; kit/match/journal.ts says how lines go. The first says what each kind and field means.
import { GATES } from './rally.ts';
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
    'One Hung Out to Dry match. Positions are metres, [x, y, z] with y up, sea level at y 0 and the middle ' +
    'of the map at x 0, z 0. Yaw is radians: 0 faces -z, and it grows turning toward -x. ' +
    'Pitch is radians up. Speeds are metres a second. Robots have negative ids. ' +
    'Team 0 is Red, 1 is Blue, and -1 means no teams. Peg p is on washing line floor(p / 5).',
  match:
    "This line: the settings, the washing lines (each line's two ends), the hoop's spots, which team starts " +
    'at the west end, and who plays on which team.',
  phase:
    'The match moved on: play (the clock runs) or over (the clock ran out; the result follows a few seconds later).',
  at:
    'Every half second of play: each plane. carrying is how much laundry is on its line; fuel is boost left ' +
    "(0 to 1); out is seconds until it is back after a crash; safe means it can't be cut yet; boost and " +
    'roll are what it is doing; pins is clothespins in hand; fired and rolls are pins fired and rolls begun ' +
    'since the last such line; flown means a person away whose plane a robot flies. ' +
    'hoop is where it is (a spot), seconds until it moves, and the spot it moves to. ' +
    'pegs is how many pegs have laundry on, loose how many pieces are falling, lost how many have ever ' +
    'fallen to the ground or sea. teams is what each team has delivered.',
  mind:
    'A robot (or a robot flying for someone away) changed what it is after. goal: pick (laundry off a ' +
    'line, starting at peg `peg` of line `line`), catch (a falling piece, `loose`), chase (cutting plane ' +
    "`prey`'s line) or bank (delivering through the hoop). carrying is how much it has, and want how much " +
    'it means to have before it goes to the hoop. The first such line for a plane has its skill: 0 Easy, 1 ' +
    'Normal, 2 Hard.',
  take: 'Someone took laundry off peg `peg`.',
  catch: 'Someone caught a falling piece. from: whose line it fell from.',
  cut:
    "by cut on's line, with a wing or a pin (pin true), and n pieces fell. left is how much on still has. " +
    'byGoal and onGoal are what each robot of the two was after just then.',
  crash:
    'Someone hit the ground, a house or the bridge, and dropped all n they carried. goal is what a robot was after.',
  gate: 'A pilot passed the next rally gate. score counts all passes. lap gives seconds for a completed circuit or zero.',
  bank: 'Someone flew n pieces through the hoop. score is their total delivered.',
  touch: 'Someone skimmed the ground (scrape) or the sea (splash) without crashing.',
  warn: 'The hoop is about to move, to spot `next`.',
  hoop: 'The hoop moved to spot `at`; it goes to `next` after.',
  join: 'A person joined or came back. took: the robot whose seat and score they took.',
  leave: "A person's connection dropped. A robot flies their plane until they are back.",
  remove: 'A person left for good. robot: the robot that has their seat now, if one does.',
  robot: 'A robot came in, to keep the teams even.',
  gone: 'A robot left, to keep the teams even.',
  end:
    "The result, what each team delivered, and everyone's totals: score (gates passed in a rally or laundry delivered), taken off pegs, " +
    'caught, banks (trips through the hoop), cuts made and suffered, pieces lost to cuts, crashes and ' +
    'pieces lost to crashes.',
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
const rounded = (p: readonly number[]) => p.map(r1);

export class Diary {
  private journal: Journal;
  private match: HungOutToDryMatch;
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

  constructor(match: HungOutToDryMatch, settings: rules.Settings) {
    this.match = match;
    this.skill = settings.skill;
    this.journal = journalOf(LEGEND, match, {
      mode: match.racing ? 'Fjord Rally' : match.teams ? 'Two teams' : 'Everyone for themselves',
      minutes: settings.minutes,
      robots: rules.SETTINGS.robots.options.find(o => o[0] === settings.robots)?.[1] ?? settings.robots,
      skill: ['Easy', 'Normal', 'Hard'][settings.skill],
      ...(match.teams && { west: match.west }),
      ...(match.racing
        ? { gates: GATES.map(g => rounded([g.x, g.y, g.z])) }
        : {
            lines: land.strung().map(l => [rounded(l.a), rounded(l.b)]),
            spots: land.spots().map(p => rounded([p.x, p.y, p.z])),
            hoop: { at: match.hoop.at, next: match.hoop.next },
          }),
      players: match.seats.list.map(p => this.who(p)),
    });
  }

  private who(p: Seat) {
    return who(p.id, this.match.seats.name(p.id), { team: p.team });
  }
  /** What a plane is after, if a robot flies it. */
  private goal(id: number) {
    const seat = this.match.seats.find(id);
    return seat && !seat.rally && this.flown(seat) ? this.mind(seat).goal : undefined;
  }
  private flown(seat: Seat) {
    return this.match.flown(seat);
  }
  private mind(seat: Seat) {
    const brain = seat.brain;
    const target = brain.target;
    return {
      goal: brain.goal,
      ...(brain.goal === 'pick' && { line: Math.floor(target / land.PEGS), peg: target }),
      ...(brain.goal === 'catch' && { loose: target }),
      ...(brain.goal === 'chase' && { prey: target }),
      carrying: seat.kinds.length,
      want: brain.want,
    };
  }

  /** Something the match told everyone. `from` is whose line a caught piece fell from. */
  event(e: rules.Event, from?: number) {
    switch (e.e) {
      case 'take':
        this.totals.of(e.id).taken++;
        return this.journal.write('take', { id: e.id, peg: this.peg(e.p) });
      case 'catch':
        this.totals.of(e.id).caught++;
        return this.journal.write('catch', { id: e.id, at: rounded(e.p), ...(from !== undefined && { from }) });
      case 'cut': {
        this.totals.of(e.by).cuts++;
        const on = this.totals.of(e.on);
        on.cut++;
        on.spilt += e.n;
        const by = this.goal(e.by);
        const was = this.goal(e.on);
        return this.journal.write('cut', {
          by: e.by,
          on: e.on,
          n: e.n,
          left: this.match.seats.find(e.on)?.kinds.length ?? 0,
          at: rounded(e.p),
          ...(e.pin && { pin: true }),
          ...(by && { byGoal: by }),
          ...(was && { onGoal: was }),
        });
      }
      case 'crash': {
        const totals = this.totals.of(e.id);
        const goal = this.goal(e.id);
        totals.crashes++;
        totals.crashed += e.n;
        return this.journal.write('crash', { id: e.id, n: e.n, at: rounded(e.p), ...(goal && { goal }) });
      }
      case 'gate':
        return this.journal.write('gate', { id: e.id, score: e.score, lap: e.lap, at: rounded(e.p) });
      case 'bank':
        this.totals.of(e.id).banks++;
        return this.journal.write('bank', { id: e.id, n: e.n, score: this.match.seats.find(e.id)?.score ?? 0 });
      case 'pin':
        this.pins.set(e.id, (this.pins.get(e.id) ?? 0) + 1);
        return;
      case 'scrape':
      case 'splash':
        return this.journal.write('touch', { id: e.id, on: e.e, at: rounded(e.p) });
      case 'warn':
        return this.journal.write('warn', { next: this.match.hoop.next });
      case 'move':
        return this.journal.write('hoop', { at: this.match.hoop.at, next: this.match.hoop.next });
    }
  }
  /** The peg nearest where something was taken: events only say where. */
  private peg([x, y, z]: rules.Vec) {
    let best = -1;
    let least = Infinity;
    for (const p of this.match.pegs) {
      const away = Math.hypot(p.peg.x - x, p.peg.y - y, p.peg.z - z);
      if (away < least) {
        least = away;
        best = p.peg.id;
      }
    }
    return best;
  }

  phase(name: rules.Phase) {
    this.journal.write('phase', { name });
  }

  /** Once a match tick in play, after everything in it. */
  tick() {
    const match = this.match;
    for (const seat of match.seats.list) {
      if (seat.b.roll > (this.rolled.get(seat.id) ?? 0)) this.rolls.set(seat.id, (this.rolls.get(seat.id) ?? 0) + 1);
      this.rolled.set(seat.id, seat.b.roll);
      // One that has only just taken over hasn't looked for anything yet.
      if (!seat.out && this.flown(seat) && (seat.brain.goal !== 'pick' || seat.brain.target >= 0)) this.think(seat);
    }
    if (Math.round(match.time / TICK) % EVERY === 0) this.where();
  }
  private think(seat: Seat) {
    const mind = this.mind(seat);
    const { carrying: _, want: __, ...about } = mind;
    const key = JSON.stringify({ ...about, peg: undefined });
    if (!this.minds.changed(seat.id, key)) return;
    const first = !this.known.has(seat.id);
    this.known.add(seat.id);
    this.journal.write('mind', { id: seat.id, ...mind, ...(first && { skill: seat.brain.level ?? this.skill }) });
  }
  private where() {
    const match = this.match;
    const hoop = match.hoop;
    const players = match.seats.list.map(seat => {
      const body = seat.b;
      const fired = this.pins.get(seat.id) ?? 0;
      const rolls = this.rolls.get(seat.id) ?? 0;
      const flown = !isRobot(seat.id) && this.flown(seat);
      if (seat.out) return { id: seat.id, out: r1(seat.out), score: seat.score, ...(flown && { flown: true }) };
      return {
        id: seat.id,
        at: rounded([body.x, body.y, body.z]),
        yaw: r2(body.yaw),
        pitch: r2(body.pitch),
        speed: r1(body.v),
        fuel: r2(body.fuel),
        carrying: seat.kinds.length,
        pins: seat.rally ? 0 : seat.pins,
        score: seat.score,
        ...(seat.safe && { safe: true }),
        ...(physics.boosting(body, seat.controls) && { boost: true }),
        ...(physics.rolling(body) && { roll: true }),
        ...(fired && { fired }),
        ...(rolls && { rolls }),
        ...(flown && { flown: true }),
      };
    });
    this.pins.clear();
    this.rolls.clear();
    this.journal.write('at', {
      left: r1(match.phase.left),
      players,
      ...(!match.racing && { hoop: { at: hoop.at, left: r1(hoop.left), next: hoop.next } }),
      pegs: match.pegs.filter(p => !p.wait).length,
      loose: match.loose.length,
      lost: match.tally.lost,
      ...(match.teams && { teams: [...match.won] }),
    });
  }

  /** Someone came, went or came back, or a robot came or went. */
  note(what: 'join' | 'leave' | 'remove' | 'robot' | 'gone', seat: Seat, other?: number) {
    if (what === 'join' && other !== undefined) {
      this.totals.set(seat.id, this.totals.of(other));
      this.totals.delete(other);
    }
    this.journal.write(what, {
      ...this.who(seat),
      ...(other !== undefined && { [what === 'join' ? 'took' : 'robot']: other }),
    });
  }

  end(result: string) {
    const match = this.match;
    this.where();
    this.journal.end({
      result,
      ...(match.teams && { teams: [...match.won] }),
      players: match.seats.list.map(seat => ({
        ...this.who(seat),
        score: seat.score,
        ...(seat.rally && { rally: seat.rally }),
        ...this.totals.of(seat.id),
      })),
    });
  }

  text() {
    return this.journal.text();
  }
  page(from?: number) {
    return this.journal.page(from);
  }
}
