// A simulated thief, for tests and for trying out balance changes. People play better than this.
import { steer } from './robot.ts';
import type { NightMatch } from './match.ts';
import type { Vec } from './map.ts';
import { NO_INPUT, POSE_REACH, inLight, turn, type Input } from './rules.ts';

type Thief = NightMatch['thieves'][number];
/** The guard, as the thief sees them. */
type Threat = { away: number; facing: boolean; lit: boolean };

const NERVE = 5; // how close it lets a guard who is looking its way come
const STAY_POSED = 60; // turns it stays a statue at least
const RUN_FOR = 50; // turns it keeps running

/** Plays for one thief: call it with the match every so often. */
export function robber(id: number) {
  const mind = new Robber(id);
  return (night: NightMatch) => mind.play(night);
}

class Robber {
  private readonly id: number;
  private seq = 0;
  private posedFor = 0;
  /** Buttons only work when pressed anew, so it holds them every other turn. */
  private flip = false;
  /** Turns left of running away, and where to. */
  private running = 0;
  private refuge: Vec | null = null;

  constructor(id: number) {
    this.id = id;
  }

  play(night: NightMatch) {
    const t = night.thieves.find(q => q.id === this.id);
    if (!t || !night.phase.is('play')) return;
    this.flip = !this.flip;
    night.input(this.id, { ...NO_INPUT, seq: ++this.seq, ...this.decide(night, t) });
  }

  private decide(night: NightMatch, t: Thief): Partial<Input> {
    const { museum: m, guard: g } = night;
    if (t.jailed) return {};
    const threat: Threat = {
      away: Math.hypot(g.x - t.x, g.y - t.y),
      facing: Math.abs(turn(g.aim, Math.atan2(t.y - g.y, t.x - g.x))) < 1 && m.clear(g, t),
      lit: inLight(m, g, t, night.settings.beam),
    };
    if (t.plinth >= 0) return this.standStill(threat);
    this.posedFor = 0;
    const scared = (threat.away < NERVE && threat.facing) || this.running > 0;
    if (scared && !threat.lit && canPose(night, t)) return { b: this.flip };
    this.running = threat.away < (threat.facing ? 6 : 2.5) ? RUN_FOR : this.running - 1;
    if (this.running > 0) return this.run(night, t);
    this.refuge = null;
    return goSteal(night, t);
  }

  private standStill({ away, facing }: Threat): Partial<Input> {
    this.posedFor++;
    const safe = away > NERVE + 1 || (away > 2.5 && !facing);
    return { b: this.flip && this.posedFor > STAY_POSED && safe };
  }

  /** Running away means heading wherever the thief beats the guard by most. */
  private run(night: NightMatch, t: Thief): Partial<Input> {
    const { museum: m, guard } = night;
    if (!this.refuge || this.running % 25 === 0) {
      const mine = m.distances(t);
      const theirs = m.distances(guard);
      const lead = (p: Vec) => theirs[m.cellOf(p)] - mine[m.cellOf(p)] * 0.8;
      const empty = m.plinths.filter((_, i) => night.poseOn(i) < 0);
      const corners = [...m.exits, ...empty.flatMap(p => m.beside(p))];
      this.refuge = corners.reduce((a, b) => (lead(b) > lead(a) ? b : a));
    }
    return steer(m, t, m.distances(this.refuge), this.refuge);
  }
}

const canPose = (night: NightMatch, t: Thief) =>
  night.museum.plinths.some((p, i) => night.poseOn(i) < 0 && Math.hypot(p.x - t.x, p.y - t.y) < POSE_REACH);

/** Heads for the job to do that is nearest and not beside the guard, and does it. */
function goSteal(night: NightMatch, t: Thief): Partial<Input> {
  const { museum: m, guard: g } = night;
  const jobs = jobsFor(night, t);
  const here = m.distances(t);
  const cost = (p: Vec) => here[m.cellOf(p)] + Math.max(0, 8 - Math.hypot(p.x - g.x, p.y - g.y)) * 3;
  const goal = jobs.spots.sort((a, b) => cost(a) - cost(b))[0];
  if (!goal) return {};
  const there = Math.hypot(goal.x - t.x, goal.y - t.y) < 0.2;
  if (there && jobs.hold) return jobs.steals && t.decoys ? { c: true } : { a: true };
  return steer(m, t, m.distances(goal), goal);
}

/** Where there is something to do, whether it takes holding on, and whether that is to steal. */
function jobsFor(night: NightMatch, t: Thief): { spots: Vec[]; hold: boolean; steals?: boolean } {
  const { museum: m, guard: g, settings } = night;
  const jailed = night.thieves.some(q => q.jailed);
  if (settings.rescue && jailed && Math.hypot(g.x - m.door.x, g.y - m.door.y) > 6)
    return { spots: [m.door], hold: true };
  if (t.carry >= 0) return { spots: m.exits.filter((_, i) => night.jams[i] < 4), hold: false };
  return { spots: m.cases.filter((_, i) => night.cases[i]).flatMap(p => m.beside(p)), hold: true, steals: true };
}
