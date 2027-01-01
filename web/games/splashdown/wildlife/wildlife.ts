// The island's animals and its legend: the server's side as a part of the match. What they do is in herds.ts and
// legend.ts.
import * as K from '../fight/messages.ts';
import { fixed } from '../../../shared/delta.ts';
import { specOf } from '../fight/numbers.ts';
import type { Host, Part } from '../parts.ts';
import { KINDS as FINDS } from '../gear.ts';
import { fieldOf } from '../toys/toy.ts';
import { numberOf, type Name } from './kinds.ts';
import { Herds } from './herds.ts';
import { around, type Land } from './land.ts';
import { Fable, type Told as Legend } from './legend.ts';

export type Told = {
  wild: {
    /** What each animal is: its place in kinds.ts KINDS times 4, and what it is in its herd. Never changes. */
    kinds: number[];
    /** What each is doing, as way.ts has it. */
    acts: (readonly number[])[];
    /** The paint on each: whose, and where on it. See coat.ts. */
    coats: number[][];
    /** What thieves are carrying: which of them, then one more than the find's place in gear.ts KINDS, for each. */
    loads: number[];
    /** What stands where they live: which sort, x and z in tenths of a metre, for each. */
    dens: number[];
  };
  legend: Legend;
};
export type Wildlife = Part & { herds: Herds; legend: Fable };
/**
 * A step for each herd that settles. `only` is for trying some kinds out: the only ones there are, whatever the luck of the match. `which` does the same
 * for the legend.
 */
export function* wildlife(host: Host, only?: readonly string[], which?: number): Generator<void, Wildlife> {
  const w = yield* Herds.settled(host, only);
  const kinds = w.all.map(a => numberOf(a.k.name as Name) * 4 + a.look);
  const l = new Fable(host, w, which);
  /** Whether the legend was what a ball last met, rather than one of the animals. */
  let big = false;
  let settled = false;
  const tell = teller(w, kinds);
  return {
    herds: w,
    legend: l,
    tick() {
      // Bells, gongs and the like are set out after the animals are.
      if (!settled) {
        settled = true;
        l.land = roundToys(host, w);
      }
      w.tick();
      l.tick();
    },
    // They have just fired something with a bang to it.
    moved(p, k) {
      if (!(k.b & K.FIRE)) return;
      const { fire, quiet } = specOf(p.weapon.gun);
      if (!quiet && p.weapon.cool === fire) w.shot(p.body.x, p.body.z);
    },
    steps(p) {
      const to = l.dodge(p) ?? w.dodge(p);
      if (!to) return null;
      const s = Math.sin(p.yaw);
      const c = Math.cos(p.yaw);
      const jump = 'jump' in to ? K.JUMP : 0;
      return [
        {
          seq: 1,
          k: K.tidy({
            ...K.IDLE,
            b: K.holding(p.weapon.gun) | jump,
            side: to.x * c - to.z * s,
            fwd: -to.x * s - to.z * c,
            yaw: p.yaw,
            pitch: p.pitch,
          }),
        },
      ];
    },
    quest: p => l.quest(p),
    did(p, what) {
      if (what === 'tune') w.lure(p.body.x, p.body.z);
    },
    out(p) {
      w.fallen(p.body.x, p.body.z);
    },
    blocks(...way) {
      const a = w.blocks(...way);
      const b = l.blocks(...way);
      big = b !== null && (a === null || b < a);
      return big ? b : a;
    },
    hit: (by, at) => (big ? l.hit(by, at) : w.hit(by, at)),
    painted: (_, at) => w.landed(...at),
    boom(by, at, reach) {
      w.boom(by, at, reach);
      l.boom(by, at, reach);
    },
    view: () => ({ wild: tell(), legend: l.told() }),
  };
}

/** Has the animals go round the toys, but for any that one of them already stands by, and gives the land with those on it. */
function roundToys(host: Host, w: Herds): Land {
  const things = (fieldOf(host.world)?.toys ?? []).flatMap(t => t.rounds);
  w.land = around(w.land, things, (x, z) => w.all.some(a => Math.hypot(a.at.x - x, a.at.z - z) < 4));
  for (const a of w.all) a.placed = undefined;
  return w.land;
}

/** What browsers are told of the animals, which is the very same object for as long as none of it changes. */
function teller(w: Herds, kinds: number[]): () => Told['wild'] {
  const { all, dens } = w;
  let acts = all.map(a => w.told(a));
  let coats = [...w.coat];
  let loads: number[] = [];
  let told = fixed({ kinds, acts, coats, loads, dens });
  return () => {
    const moved = all.some((a, i) => acts[i] !== w.told(a));
    const painted = w.coat.some((c, i) => coats[i] !== c);
    const carried = loadsOf(w);
    const loaded = carried.length !== loads.length || carried.some((v, i) => v !== loads[i]);
    if (!moved && !painted && !loaded) return told;
    if (moved) acts = all.map(a => w.told(a));
    if (painted) coats = [...w.coat];
    if (loaded) loads = carried;
    told = fixed({ kinds, acts, coats, loads, dens });
    return told;
  };
}
const NOTHING: number[] = [];
/** Which of them carry something, and what. */
function loadsOf({ all }: Herds): number[] {
  if (!all.some(a => a.load)) return NOTHING;
  return all.flatMap(a => (a.load ? [a.i, 1 + FINDS.indexOf(a.load.kind)] : []));
}
