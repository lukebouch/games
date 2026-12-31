// The raccoon in guard practice, also used to try out balance changes.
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

/** An independent player for simulations without a coordinated team. */
export const robber = (id: number) => crew([{ id }]);

/** Each robot uses one ordinary input per tick. Tell the others where it is headed
 * so two raccoons don't spend a whole theft working the same case. */
export function crew(thieves: readonly Pick<Thief, 'id'>[]) {
  const minds = thieves.map(t => new Robber(t.id));
  const claimed = new Set<Vec>();
  return (night: NightMatch) => {
    for (const mind of minds) mind.play(night, claimed);
  };
}

class Robber {
  private readonly id: number;
  private seq = 0;
  private claimed?: Vec;
  private posedFor = 0;
  /** Buttons only work when pressed anew, so it holds them every other turn. */
  private flip = false;
  /** Turns left of running away, and where to. */
  private running = 0;
  private refuge: Vec | null = null;

  constructor(id: number) {
    this.id = id;
  }

  play(night: NightMatch, claimed: Set<Vec>) {
    if (this.claimed) claimed.delete(this.claimed);
    this.claimed = undefined;
    const t = night.thieves.find(q => q.id === this.id);
    if (!t || !night.phase.is('play')) return;
    this.flip = !this.flip;
    night.input(this.id, { ...NO_INPUT, seq: ++this.seq, ...this.decide(night, t, claimed) });
    if (this.claimed) claimed.add(this.claimed);
  }

  private decide(night: NightMatch, t: Thief, claimed: Set<Vec>): Partial<Input> {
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
    const job = nextJob(night, t, claimed);
    if (!job) return {};
    this.claimed = job.place;
    if (job.action !== 'leave' && Math.hypot(job.spot.x - t.x, job.spot.y - t.y) < 0.2)
      return job.action === 'steal' && t.decoys ? { c: true } : { a: true };
    return steer(m, t, m.distances(job.spot), job.spot);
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

/** Claim the case itself. The crew can approach it from several sides. */
type Job = { place: Vec; spot: Vec; action: 'leave' | 'rescue' | 'steal' };
function nextJob(night: NightMatch, t: Thief, claimed: Set<Vec>): Job | undefined {
  const { museum: m, guard: g } = night;
  if (
    night.settings.rescue &&
    !claimed.has(m.door) &&
    night.thieves.some(q => q.jailed) &&
    Math.hypot(g.x - m.door.x, g.y - m.door.y) > 6
  )
    return { place: m.door, spot: m.door, action: 'rescue' };
  const here = m.distances(t);
  const cost = (p: Vec) => here[m.cellOf(p)] + Math.max(0, 8 - Math.hypot(p.x - g.x, p.y - g.y)) * 3;
  let best = Infinity;
  let job: Job | undefined;
  if (t.carry >= 0) {
    for (const [i, exit] of m.exits.entries()) {
      if (claimed.has(exit)) continue;
      // Carrying loot covers just over two squares per second. A long jam can make it worth the detour.
      const d = cost(exit) + night.jams[i] * 2;
      if (d < best) {
        best = d;
        job = { place: exit, spot: exit, action: 'leave' };
      }
    }
  } else {
    for (const [i, place] of m.cases.entries()) {
      if (!night.cases[i] || claimed.has(place)) continue;
      for (const spot of m.beside(place)) {
        const d = cost(spot);
        if (d < best) {
          best = d;
          job = { place, spot, action: 'steal' };
        }
      }
    }
  }
  return job;
}
