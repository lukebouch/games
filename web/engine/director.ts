// Picks whom the camera for spectators is behind, so that there is something to see, and says what.

/** Somebody it could be behind, from where they are already drawn for this spectator. */
export type Runner = {
  id: number;
  team: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** They have a flag, stand on the hill, or are about to be caught by the ring. */
  carrier?: boolean;
  hill?: boolean;
  danger?: boolean;
};
type Sees = (p: Runner, q: Runner) => boolean;
/** How much there is to see of somebody, and what it is. */
type Rated = { p: Runner; reason: string; score: number };

const OVERHEAD = 'Field view';
/** Two within this many metres who face each other are a face-off, worth more the nearer they are. */
const DUEL_REACH = 22;
const DUEL = 40;
/** How squarely someone faces another to be facing them, as a cosine. */
const FACING = 0.45;
/** What everything else is worth. A person is worth a little more than a robot. */
const CARRYING = 200;
const ON_HILL = 65;
const IN_DANGER = 12;
const HOT = 14;
const PERSON = 8;
/** Seconds a shot is held whatever happens, unless somebody has a flag, and unless another is much better. */
const AT_LEAST = 2;
const HELD = 5;
const LONG = 11;
const MUCH_BETTER = 15;
/** Seconds of looking over the whole field. */
const OVERHEAD_FOR = 4;
/** After a long shot, somebody this little less worth seeing gets a turn. */
const NEARLY = 10;

export class Director {
  private since = -Infinity;
  private last = new Map<number, number>();
  private id = 0;
  caption = OVERHEAD;

  /** Whom to be behind now, or 0 for over the field. `hot` is who just did something, if anyone. */
  choose(now: number, up: Runner[], hot: number, sees?: Sees) {
    const age = now - this.since;
    const last = (r: Rated) => this.last.get(r.p.id) ?? -1;
    const rated = up.map(p => rate(p, duelOf(p, up, sees), hot));
    const here = rated.find(r => r.p.id === this.id);
    const ranked = rated.sort((a, b) => b.score - a.score || last(a) - last(b));
    const best = ranked.at(0);
    if (!best || (!this.id && age < OVERHEAD_FOR && !best.p.carrier)) return this.id ? this.cut(0, now, OVERHEAD) : 0;
    if (!here) return this.behind(best, now);
    if (holds(here, best, age)) return this.behind(here, now);
    if (age < LONG) return this.behind(best, now);
    if (best.score <= PERSON && up.length > 1) return this.cut(0, now, OVERHEAD);
    const second = ranked.at(1);
    const turns = best === here && second && second.score >= here.score - NEARLY;
    return this.behind(turns ? second : best, now);
  }
  private behind({ p, reason }: Rated, now: number) {
    return this.cut(p.id, now, reason);
  }
  private cut(id: number, now: number, caption: string) {
    if (id !== this.id) {
      this.since = now;
      this.id = id;
      if (id) this.last.set(id, now);
    }
    this.caption = caption;
    return id;
  }
}

/** A new carrier comes first, but the shot is held through a contested handoff. */
function holds(here: Rated, best: Rated, age: number) {
  if (age < AT_LEAST || (age < HELD && !best.p.carrier)) return true;
  return age < LONG && best.score < here.score + MUCH_BETTER;
}
/** What the nearest one they face and see is worth, or 0. */
function duelOf(p: Runner, up: Runner[], sees?: Sees) {
  let duel = 0;
  for (const q of up) {
    if (q === p || (p.team >= 0 && p.team === q.team)) continue;
    const x = p.x - q.x;
    const z = p.z - q.z;
    const d = Math.hypot(x, p.y - q.y, z);
    const faces = x * Math.sin(p.yaw) + z * Math.cos(p.yaw) > d * FACING;
    if (d < DUEL_REACH && DUEL - d > duel && faces && (!sees || sees(p, q))) duel = DUEL - d;
  }
  return duel;
}
function rate(p: Runner, duel: number, hot: number): Rated {
  const extra = duel + (p.danger ? IN_DANGER : 0) + (p.id === hot ? HOT : 0) + (p.id > 0 ? PERSON : 0);
  if (p.carrier) return { p, reason: 'Flag run', score: CARRYING + extra };
  if (p.hill) return { p, reason: 'On the hill', score: ON_HILL + extra };
  return { p, reason: reasonFor(duel, p), score: extra };
}
function reasonFor(duel: number, p: Runner) {
  if (duel) return 'Face-off';
  return p.danger ? 'At the ring' : 'Player cam';
}
