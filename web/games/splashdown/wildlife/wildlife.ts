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
import { around } from './land.ts';
import { Fable, type Told as Legend } from './legend.ts';

export type Told = {
  wild: {
    /** What each animal is: its place in kinds.ts KINDS times 4, and what it is in its herd. Never changes. */ kinds: number[];
    /** What each is doing, as way.ts has it. */ acts: (readonly number[])[];
    /** The paint on each: whose, and where on it. See coat.ts. */ coats: number[][];
    /** What thieves are carrying: which of them, then one more than the find's place in gear.ts KINDS, for each. */ loads: number[];
    /** What stands where they live: which sort, x and z in tenths of a metre, for each. */ dens: number[];
  };
  legend: Legend;
};
/**
 * `only` is for trying some kinds out: the only ones there are, whatever the luck of the match. `which` does the same
 * for the legend.
 */
export const wildlife = (
  host: Host,
  only?: readonly string[],
  which?: number,
): Part & { herds: Herds; legend: Fable } => {
  const w = new Herds(host, only);
  const kinds = w.all.map(a => numberOf(a.k.name as Name) * 4 + a.look);
  const l = new Fable(host, w, which);
  /** Whether the legend was what a ball last met, rather than one of the animals. */
  let big = false;
  let settled = false;
  let actsView: (readonly number[])[] = w.all.map(a => w.told(a));
  let coatsView: number[][] = [...w.coat];
  let loadsView: number[] = [];
  let wildView: Told['wild'] = fixed({ kinds, acts: actsView, coats: coatsView, loads: loadsView, dens: w.dens });
  return {
    herds: w,
    legend: l,
    tick() {
      // Bells, gongs and the like are set out after the animals are.
      if (!settled) {
        settled = true;
        w.land = l.land = around(
          w.land,
          (fieldOf(host.world)?.toys ?? []).flatMap(t => t.rounds),
          (x, z) => w.all.some(a => Math.hypot(a.at.x - x, a.at.z - z) < 4),
        );
        for (const a of w.all) a.placed = undefined;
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
    view() {
      let dirty = false;
      const all = w.all;
      for (let i = 0; i < all.length; i++) {
        if (actsView[i] !== w.told(all[i])) {
          actsView = all.map(a => w.told(a));
          dirty = true;
          break;
        }
      }
      for (let i = 0; i < w.coat.length; i++) {
        if (coatsView[i] !== w.coat[i]) {
          coatsView = [...w.coat];
          dirty = true;
          break;
        }
      }
      let loadCount = 0;
      for (let i = 0; i < all.length; i++) {
        if (all[i].load) loadCount += 2;
      }
      if (loadCount !== loadsView.length || loadCount > 0) {
        const next: number[] = [];
        for (let i = 0; i < all.length; i++) {
          const ld = all[i].load;
          if (ld) next.push(all[i].i, 1 + FINDS.indexOf(ld.kind));
        }
        if (next.length !== loadsView.length || next.some((v, i) => v !== loadsView[i])) {
          loadsView = next;
          dirty = true;
        }
      }
      if (dirty) wildView = fixed({ kinds, acts: actsView, coats: coatsView, loads: loadsView, dens: w.dens });
      return { wild: wildView, legend: l.told() };
    },
  };
};
