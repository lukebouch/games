// What people did best in a match besides winning it, worked out on the server and told to everyone at the end.
import type { View } from '../protocol.ts';
import { jumper, type Host, type Part } from '../parts.ts';
import type { Player } from '../fight/players.ts';
import { chartOf } from '../chart.ts';

/**
 * `longest` is a splat's distance in metres, `helped` how many friends they dried off, `miles` metres on foot, `places` how many of PLACES they got to, `quiet`
 * seconds crouched or lying low, `jumps` how many, and `first` seconds of play until they were down.
 */
const AWARDS = ['longest', 'helped', 'miles', 'places', 'quiet', 'jumps', 'first'] as const;
export type Award = (typeof AWARDS)[number];
/** The least that is worth telling of each. */
const LEAST: Record<Award, number> = { longest: 25, helped: 1, miles: 300, places: 3, quiet: 20, jumps: 25, first: 1 };
export type Told = {
  /** Once the match is over: which of AWARDS, whose, and how much. */ awards?: [what: Award, id: number, n: number][];
};
type Tally = Record<Award, number> & { been: Set<number>; x: number; z: number; up: boolean };

/** Every so many ticks, where everyone has got to is looked at. */
const OFTEN = 6;
export const awards = (h: Host): Part => {
  const all = new Map<number, Tally>();
  let told: Told['awards'];
  const of = (id: number) => {
    let t = all.get(id);
    if (!t)
      all.set(
        id,
        (t = {
          longest: 0,
          helped: 0,
          miles: 0,
          places: 0,
          quiet: 0,
          jumps: 0,
          first: 0,
          been: new Set(),
          x: NaN,
          z: NaN,
          up: true,
        }),
      );
    return t;
  };
  function soakedThrough(p: Player) {
    const by = h.find(p.by);
    if (!by || by === p) return;
    const t = of(by.id);
    t.longest = Math.max(t.longest, Math.hypot(by.body.x - p.body.x, by.body.y - p.body.y, by.body.z - p.body.z));
  }
  return {
    tick() {
      if (h.ticks % OFTEN) return;
      for (const p of h.players) {
        const b = jumper(p);
        if (!p.alive || b.aboard || b.air) continue;
        const t = of(p.id);
        const d = Math.hypot(b.x - t.x, b.z - t.z);
        if (!t.first) t.first = h.played;
        // On their own feet, and not thrown or put somewhere else.
        if (b.ground && d < 1.5) t.miles += d;
        t.x = b.x;
        t.z = b.z;
        if (b.crouch && !b.floored) t.quiet += OFTEN / 60;
        if (h.ticks % 30 === 0) {
          chartOf(h.world).places.forEach((q, i) => {
            if (Math.hypot(q.x - b.x, q.z - b.z) < q.r) t.been.add(i);
          });
          t.places = t.been.size;
        }
      }
    },
    moved(p) {
      const t = of(p.id);
      const up = !p.body.ground && p.body.vy > 3;
      if (up && !t.up) t.jumps++;
      t.up = up;
    },
    helped(p) {
      of(p.id).helped++;
    },
    floored: soakedThrough,
    out(p) {
      // Whoever was down already was soaked through a while ago, from somewhere else.
      if (!jumper(p).floored) soakedThrough(p);
    },
    view(): Partial<View> {
      if (!h.over) return {};
      told ??= AWARDS.flatMap(what => {
        // The first down is whoever took least time, and all the others whoever did most.
        const best = [...all]
          .filter(([, t]) => t[what] >= LEAST[what])
          .reduce<[number, Tally] | null>(
            (a, b) => (!a || (what === 'first' ? b[1][what] < a[1][what] : b[1][what] > a[1][what]) ? b : a),
            null,
          );
        return best ? [[what, best[0], Math.round(best[1][what])] as [Award, number, number]] : [];
      });
      return { awards: told };
    },
  };
};
