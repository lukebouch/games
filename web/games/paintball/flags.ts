// Capture the Flag. Each side's flag starts on its stand. Touch the other side's to carry it off, and bring it to your
// own stand, with your own flag on it, to score.
// A dropped flag lies where it fell until it goes home by itself: its own side can't send it back sooner, only stand
// over it.
import { FLAG_HOME, FLAG_REACH, TEAM_NAMES } from './rules.ts';
import { baseAt, cast, type World } from '../../engine/world.ts';
import type { FlagDid, FlagState } from './protocol.ts';
import type { Player } from './match.ts';

type Spot = { x: number; y: number; z: number };
/**
 * `by` is who carries it, or 0. `x, y, z` is where it is, or where its carrier is. `left` is ticks until it goes home
 * by itself.
 */
export type Flag = Spot & { team: 0 | 1; state: FlagState; by: number; left: number };
/** Something that happened to the flag of team `of`, at the hands of player `by`, or 0 if it went home by itself. */
export type Happened = { of: 0 | 1; by: number; did: FlagDid };

/** Whether somebody at `p` is near enough a flag or a stand at `f` to touch it. */
export const touches = (p: Spot, f: Spot) => Math.hypot(p.x - f.x, p.z - f.z) < FLAG_REACH && Math.abs(p.y - f.y) < 1.5;

export class Flags {
  readonly stands: readonly [Spot, Spot];
  readonly list: readonly [Flag, Flag];
  private readonly world: World;
  private readonly say: (h: Happened) => void;
  constructor(world: World, say: (h: Happened) => void) {
    this.world = world;
    this.say = say;
    const stand = (side: 0 | 1): Spot => {
      const s = world.stands.find(q => q.side === side);
      if (!s) throw new Error(`${world.name} has no ${TEAM_NAMES[side]} flag stand`);
      return { x: s.x, y: s.y, z: s.z };
    };
    this.stands = [stand(0), stand(1)];
    this.list = [0, 1].map(t => ({ team: t, state: 'home', by: 0, left: 0, ...this.stands[t] })) as [Flag, Flag];
  }
  /** The flag this player carries. */
  held(p: Player) {
    return this.list.find(f => f.by === p.id);
  }
  private home(f: Flag, by: number, did: FlagDid) {
    Object.assign(f, { state: 'home', by: 0, left: 0 }, this.stands[f.team]);
    this.say({ of: f.team, by, did });
  }
  /** Lets go of a flag, which falls to whatever is below. */
  drop(p: Player) {
    const f = this.held(p);
    if (!f) return;
    delete p.weapon.laden;
    const floor = cast(this.world, f.x, f.y + 0.5, f.z, 0, -1, 0, 40);
    if (floor) f.y = floor.y;
    f.state = 'dropped';
    f.by = 0;
    f.left = FLAG_HOME;
    this.say({ of: f.team, by: p.id, did: 'drop' });
  }
  /** One tick. Gives back whoever scored in it. */
  tick(players: readonly Player[]): Player[] {
    const scored: Player[] = [];
    const safe = (p: Player) => !!baseAt(this.world, p.body.x, p.body.y, p.body.z);
    for (const f of this.list) {
      if (f.state === 'dropped' && --f.left <= 0) this.home(f, 0, 'home');
    }
    for (const p of players) {
      // A base is no place to hide a flag: carried into one, it goes home.
      if (!p.alive || p.away || p.team < 0) continue;
      if (safe(p)) {
        const f = this.held(p);
        delete p.weapon.laden;
        if (f) this.home(f, p.id, 'home');
        continue;
      }
      const own = this.list[p.team];
      const theirs = this.list[1 - p.team];
      if (theirs.state !== 'carried' && touches(p.body, theirs)) {
        theirs.state = 'carried';
        theirs.by = p.id;
        p.weapon.laden = true;
        p.shield = 0;
        this.say({ of: theirs.team, by: p.id, did: 'take' });
      }
      if (theirs.by !== p.id) continue;
      theirs.x = p.body.x;
      theirs.y = p.body.y;
      theirs.z = p.body.z;
      if (own.state === 'home' && touches(p.body, this.stands[p.team])) {
        delete p.weapon.laden;
        this.home(theirs, p.id, 'score');
        scored.push(p);
      }
    }
    return scored;
  }
}
