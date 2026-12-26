// The server's side of the toys: where they stand this match, what each does when it is splatted, and what comes out of
// it.
import { TICK } from '../../../shared/protocol.ts';
import { fixed } from '../../../shared/delta.ts';
import type { Player } from '../fight/players.ts';
import { fits } from '../../../engine/body.ts';
import type { Placed } from '../../../engine/level.ts';
import { groundAt, sees, type World } from '../../../engine/world.ts';
import level from '../levels/island.json' with { type: 'json' };
import { jumper, type Host, type Part, type Spot } from '../parts.ts';
import { placeAll, scout } from './place.ts';
import { KINDS } from './table.ts';
import { Field, furnish, holdsOf, out, settle, type Kind, type ToldOwn, type Toy, type Works } from './toy.ts';

/** Seconds before one that says nothing of it answers again. */
const REST = 0.3;
const r2 = (n: number) => Math.round(n * 100) / 100;
/** Whoever is up and about on the island, or in the sea. */
const about = (p: Player) => p.alive && !p.away && !jumper(p).aboard && !jumper(p).air;

/** Gets on with finding places for toys on an island, for that many milliseconds, so that a match needn't. */
export const scoutToys = (w: World, ms: number) => scout(KINDS, w, ms);
/** `only` is for a page or a test that wants toys of its own, already where they are to stand. */
export function toys(h: Host, kinds: readonly Kind[] = KINDS, only?: Toy[]): Part & { readonly toys: readonly Toy[] } {
  const all = only ?? placeAll(kinds, h.world, (level as { pieces: Placed[] }).pieces, h.rnd);
  const field = new Field();
  const busy = all.filter(t => t.k.turn);
  field.set(all);
  furnish(h.world, field);
  let stand: number[] = [];
  let done: number[] = [];
  let due: { at: number; act: () => void }[] = [];
  let met: { t: Toy; on: number } | null = null;
  const sweeps = new Map<number, number>();
  const spied = new Map<number, Map<number, number>>();
  const crosses = new Map<number, [number, number]>();
  const learnt = new Map<number, string[]>();
  /** Lists are new whenever anything in them is, so that one already sent never changes. */
  const stood = () => {
    stand = fixed(all.flatMap(t => [kinds.indexOf(t.k), t.x, t.y, t.z, t.yaw, t.is]));
  };
  const tell = (t: Toy) => {
    settle(t);
    const next = [...done];
    next.splice(t.i * 4, 4, t.n, t.t, t.by, t.on);
    done = fixed(next);
  };

  /** Somewhere in front of it that a find can lie and be got to. */
  function before(t: Toy, i: number, of: number): readonly [number, number, number] {
    const w = h.world;
    const far = Math.min(3, t.k.size ?? 1.2) + 0.45;
    for (const [turn, more] of [
      [0, 0],
      [0.5, 0.2],
      [-0.5, 0.2],
      [1.1, 0.4],
      [-1.1, 0.4],
      [0, 1],
      [Math.PI, 0.3],
    ]) {
      const a = t.yaw + turn + (i - (of - 1) / 2) * 0.55;
      const x = t.x + Math.sin(a) * (far + more);
      const z = t.z + Math.cos(a) * (far + more);
      for (const y of [t.y, groundAt(w, x, z)]) {
        if (
          Math.abs(y - t.y) < 3 &&
          fits(w, x, y + 0.02, z) &&
          !fits(w, x, y - 0.3, z, 0.4) &&
          sees(w, t.x, y + 1.1, t.z, x, y + 0.6, z)
        )
          return [x, y, z];
      }
    }
    const x = t.x + Math.sin(t.yaw) * far;
    const z = t.z + Math.cos(t.yaw) * far;
    return [x, groundAt(w, x, z), z];
  }
  /** Them and whoever is on their side. */
  const side = (p: Player) => h.players.filter(q => q === p || (h.teams && q.team === p.team));
  const works: Works = {
    host: h,
    toys: all,
    tell,
    splat: (by, t, on) => {
      splat(by, t, on);
    },
    pay(t, ...finds) {
      finds.forEach((f, i) => h.lay(f, before(t, i, finds.length)));
    },
    pick: of => of[Math.floor(h.rnd() * of.length)],
    later(seconds, act) {
      due.push({ at: h.ticks + Math.round(seconds / TICK), act });
    },
    nearest(t, reach, not) {
      let best: Player | null = null;
      let near = reach;
      for (const p of h.players) {
        const d = Math.hypot(p.body.x - t.x, p.body.y - t.y, p.body.z - t.z);
        if (p !== not && about(p) && d < near) {
          near = d;
          best = p;
        }
      }
      return best;
    },
    go(t, to, yaw) {
      Object.assign(t, { x: r2(to.x), y: r2(to.y), z: r2(to.z), yaw: r2(yaw) });
      tell(t);
      field.set(all);
      stood();
    },
    reveal(p, seconds) {
      for (const q of side(p)) sweeps.set(q.id, h.ticks + Math.round(seconds / TICK));
    },
    spot(p, whom, seconds) {
      for (const q of side(p)) {
        const l = spied.get(q.id) ?? new Map<number, number>();
        l.set(whom.id, h.ticks + Math.round(seconds / TICK));
        spied.set(q.id, l);
      }
    },
    learnt(p, name) {
      const l = learnt.get(p.id) ?? [];
      if (!l.includes(name)) learnt.set(p.id, [...l, name]);
    },
    cross(p, at) {
      for (const q of side(p)) crosses.set(q.id, [r2(at.x), r2(at.z)]);
    },
    dug(at) {
      for (const [id, [x, z]] of crosses) {
        if (x === r2(at.x) && z === r2(at.z)) crosses.delete(id);
      }
    },
  };
  for (const t of all) {
    t.k.start?.(t, works);
    settle(t);
  }
  stood();
  done = fixed(all.flatMap(t => [t.n, t.t, t.by, t.on]));

  function splat(by: Player, t: Toy, on: number) {
    if (h.ticks < t.next) return;
    const { k } = t;
    t.next = h.ticks + Math.round((k.rest ?? REST) / TICK);
    t.t = h.ticks;
    t.by = by.id;
    t.on = on;
    h.did(by, 'toy', t.i);
    if (k.does) k.does(t, by, on, works);
    else t.n++;
    if (k.gives && !t.gave && t.n >= (k.gives.from ?? 1)) {
      t.gave = 1;
      if (h.rnd() < k.gives.odds) works.pay(t, works.pick(k.gives.of));
    }
    tell(t);
  }
  return {
    toys: all,
    blocks(...way) {
      const hit = field.cast(...way, h.ticks * TICK);
      met = hit;
      return hit && hit.f;
    },
    hit(by) {
      if (met) splat(by, met.t, met.on);
    },
    /** Everything it reaches goes off at once, each by whichever part of it is nearest. */
    boom(by, at, reach) {
      for (const t of all) {
        if (Math.abs(t.x - at[0]) > reach + 5 || Math.abs(t.z - at[2]) > reach + 5) continue;
        if (t.k.booms) {
          if (t.k.booms(t, by, at, reach, works)) tell(t);
          continue;
        }
        let on = -1;
        let near = reach;
        holdsOf(t, h.ticks * TICK).forEach((o, i) => {
          const p: Spot = out(t, o[0], o[1], o[2]);
          const d = Math.max(0, Math.hypot(p.x - at[0], p.y - at[1], p.z - at[2]) - Math.min(o[3], o[4]) / 2);
          if (d < near && sees(h.world, at[0], at[1] + 0.3, at[2], p.x, p.y, p.z)) {
            near = d;
            on = i;
          }
        });
        if (on >= 0) splat(by, t, on);
      }
    },
    tick() {
      if (due.length) {
        const now = due.filter(d => d.at <= h.ticks);
        if (now.length) {
          due = due.filter(d => d.at > h.ticks);
          for (const d of now) d.act();
        }
      }
      if (h.ticks % 10 === 0) {
        for (const t of busy) t.k.turn!(t, works);
      }
    },
    out(p) {
      sweeps.delete(p.id);
      spied.delete(p.id);
      crosses.delete(p.id);
    },
    view: () => ({ toys: stand, toyed: done }),
    own(id): ToldOwn {
      const sweep = sweeps.get(id);
      const cross = crosses.get(id);
      const l = learnt.get(id);
      const seen = [...(spied.get(id) ?? [])].filter(([, until]) => until > h.ticks).map(([q]) => q);
      return {
        ...(seen.length ? { spied: seen } : {}),
        ...(sweep && sweep > h.ticks ? { sweep } : {}),
        ...(cross ? { cross } : {}),
        ...(l ? { learnt: l } : {}),
      };
    },
  };
}
