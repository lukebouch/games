// Animals that have been at the same plants. What it does to them is worked out by everyone from when they ate it, so a
// cow is as high up for a ball as it looks.
import { TICK } from '../../../shared/protocol.ts';
import type { Host } from '../parts.ts';
import type { Animal, Herds } from '../wildlife/herds.ts';
import { BALL, BOLT, CHARGE, HIDE, WARN } from '../wildlife/way.ts';
import type { Grown } from './place.ts';
import { HONK, HOP, LIGHT, PLANTS, numberOf, type Effect, type Id } from './plants.ts';

/** Who has a taste for what, by the names in wildlife/kinds.ts. It does to them what it does to people. */
export const TASTES: Partial<Record<Id, { does: Effect; who: readonly string[] }>> = {
  clock: { does: LIGHT, who: ['cow', 'bison', 'elk', 'deer', 'moose'] },
  bean: { does: HOP, who: ['armadillo', 'roadrunner', 'hen', 'rabbit'] },
  goosegrass: { does: HONK, who: ['cow', 'bison', 'moose', 'bear', 'elk'] },
};
/** Seconds each has it for, which is longer than people do, as it is the animals' island. */
export const LASTS: Partial<Record<Effect, number>> = { [LIGHT]: 22, [HOP]: 18, [HONK]: 60 };
/** How many numbers each animal that has eaten something is sent as: which it is, the effect, and the tick it began. */
export const GRAZED = 3;
/**
 * How far off a herd gets wind of something it likes, in metres, how long one of them has to get there and how long it
 * is before another tries, in seconds.
 */
const NOSE = 48;
const TRY = 45;
const AGAIN = [22, 60] as const;
/** Seconds to float up and as long to come down, how high, how far it bobs, and how long and high one hop is. */
const RISE = 4;
const HIGH = 2.7;
const BOB = 0.28;
const HOPS = 0.58;
const SPRUNG = 0.85;

const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
/** How far off the ground what it ate has number `i`, in metres. */
export function lifted(grazed: readonly number[], i: number, tick: number): number {
  for (let j = 0; j < grazed.length; j += GRAZED) {
    if (grazed[j] === i) {
      const t = (tick - grazed[j + 2]) * TICK;
      const all = LASTS[grazed[j + 1] as Effect] ?? 0;
      if (t <= 0 || t >= all) return 0;
      if (grazed[j + 1] === LIGHT)
        return (
          Math.min(smooth(t / RISE), smooth((all - t) / RISE)) * (HIGH + (i % 3) * 0.45 + Math.sin(t * 1.3 + i) * BOB)
        );
      if (grazed[j + 1] === HOP) {
        const u = (t / HOPS + i * 0.37) % 1;
        return 4 * u * (1 - u) * SPRUNG * smooth(t * 3) * smooth((all - t) * 3);
      }
    }
  }
  return 0;
}
export const honks = (grazed: readonly number[], i: number) => {
  for (let j = 0; j < grazed.length; j += GRAZED) {
    if (grazed[j] === i && grazed[j + 1] === HONK) return true;
  }
  return false;
};

/**
 * The server's side: one of a herd goes over to something ripe now and then, and eats it. `pick` takes the plant, and
 * says whether it was still there.
 */
export function grazing(h: Host, w: Herds, plants: readonly Grown[], pick: (n: number) => boolean) {
  const at = new Map<number, { k: Effect; at: number }>();
  const next = new Map<number, number>();
  const going = new Map<number, { a: Animal; g: Grown; till: number }>();
  let told: number[] = [];
  const seconds = (s: number) => Math.round(s / TICK);
  const tastes = (name: string) => plants.filter(g => g.ripe && TASTES[PLANTS[g.kind].id]?.who.includes(name));
  const likes = w.herds.map(o => tastes(o.k.name));
  const tell = () => {
    told = [...at].flatMap(([i, e]) => [i, e.k, e.at]);
  };
  const settled = (a: Animal) =>
    !a.mad && !a.under && ![BOLT, WARN, CHARGE, HIDE, BALL].includes(a.act[0] as typeof BOLT);
  w.lift = (i, tick) => (at.size ? lifted(told, i, tick) : 0);
  return {
    get told() {
      return told;
    },
    /** `gone` says which plants have been picked. */
    tick(gone: ReadonlySet<number>) {
      const now = h.ticks;
      for (const [i, e] of at) {
        if (now - e.at > seconds(LASTS[e.k]!)) {
          at.delete(i);
          tell();
        }
      }
      if (now % 15) return;
      for (const [i, { a, g, till }] of going) {
        if (now > till || gone.has(g.n) || !settled(a)) {
          going.delete(i);
          continue;
        }
        if (a.at.rest < 0.7 || Math.hypot(a.at.x - g.x, a.at.z - g.z) > 1.3 + a.k.size[0] / 2) continue;
        going.delete(i);
        if (!pick(g.n)) continue;
        at.set(a.i, { k: TASTES[PLANTS[g.kind].id]!.does, at: now });
        tell();
      }
      w.herds.forEach((o, i) => {
        if (!likes[i].length || now < (next.get(i) ?? seconds(8 + i))) return;
        next.set(i, now + seconds(AGAIN[0] + h.rnd() * (AGAIN[1] - AGAIN[0])));
        const free = o.all.filter(a => settled(a) && !at.has(a.i) && !going.has(a.i));
        const a = free[Math.floor(h.rnd() * free.length)];
        if (!a) return;
        let best: Grown | null = null;
        let near = NOSE;
        for (const g of likes[i]) {
          const d = Math.hypot(g.x - a.at.x, g.z - a.at.z);
          if (d < near && !gone.has(g.n)) {
            near = d;
            best = g;
          }
        }
        if (best && w.treat(a, best)) going.set(a.i, { a, g: best, till: now + seconds(TRY) });
      });
    },
  };
}
/** Where animals live that would eat a kind of plant, for it to grow near by. */
export const lures = (w: Herds) => (id: string) => {
  const who = TASTES[PLANTS[numberOf(id as Id)].id]?.who ?? [];
  return w.herds.filter(h => who.includes(h.k.name)).map(h => ({ x: h.x, z: h.z }));
};
