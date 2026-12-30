// Everything lying about to be picked up: how a browser draws it, and what it says of what there is no room for.
import { still } from '../../../kit/canvas/motion.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { bagOf } from '../fight/guns.ts';
import { GUN_OF, KINDS, NAMES, isPocketed, kindOf, type Kind } from '../gear.ts';
import { find } from '../models.ts';
import { plainly, type Mine, type Shown, type Stage } from '../parts.ts';
import { chartOf } from '../chart.ts';
import type { View } from '../protocol.ts';
import { REACH } from '../rules.ts';
import { itemOf, kindIn } from '../slots.ts';

/** How far off finds are drawn, in metres, and the most at once. */
const SEEN = 75;
const MOST = 28;

export class Lying {
  private readonly stage: Stage;
  private readonly parts: readonly Shown[];
  /** Those near enough to draw, how far off each is squared. */
  private readonly near: { d: number; kind: Kind; x: number; y: number; z: number }[] = [];
  constructor(stage: Stage, parts: readonly Shown[]) {
    this.stage = stage;
    this.parts = parts;
  }
  private each(v: View, f: (kind: Kind, x: number, y: number, z: number) => void) {
    const { loot } = chartOf(this.stage.world());
    v.loot.forEach((n, i) => {
      if (n) f(KINDS[n - 1], ...loot[i]);
    });
    for (const d of v.dropped) f(d.kind, ...d.p);
    for (const p of this.parts) p.lies?.(f);
  }
  draw(v: View, now: number) {
    const { near } = this;
    const { field } = this.stage;
    const c = field.cam.position;
    near.length = 0;
    this.each(v, (kind, x, y, z) => {
      const dx = x - c.x;
      const dy = y - c.y;
      const dz = z - c.z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < SEEN * SEEN && field.inView(x, y + 0.7, z, 1.2)) near.push({ d, kind, x, y, z });
    });
    near.sort((p, q) => p.d - q.d);
    for (const f of near.slice(0, MOST)) find(field.things.rig.reset().move(f.x, f.y, f.z), f.kind, still() ? 0 : now);
  }
  /** What lies at their feet that they would have to put something down for. */
  swap(v: View, m: Mine): string | null {
    // Anything there is room for is theirs already.
    if (m.mount || !m.slots || m.slots.includes(null)) return null;
    const { slots } = m;
    const bag = bagOf(m);
    const held = this.stage.holding();
    const kind = kindIn(held);
    const hand = kind && slots.includes(held) ? kind : null;
    const eyes = { body: m, yaw: this.stage.yaw() };
    const theirs = (kind: Kind, gun = GUN_OF[kind]) =>
      gun === undefined ? !isPocketed(kind) || slots.includes(itemOf(kind)) : bag.some(h => h.gun === gun);
    let best: string | null = null;
    let least = Infinity;
    this.each(v, (kind, x, y, z) => {
      if (Math.abs(x - m.x) > REACH || Math.abs(z - m.z) > REACH || Math.abs(y - m.y) > 1.3) return;
      // Their only gun is never put down for something to throw, so any gun lying there comes before that.
      const stuck = GUN_OF[kind] === undefined && !hand && bag.length < 2;
      const d = plainly(eyes, { x, z }) + (stuck ? 100 : 0);
      if (d >= least || theirs(kind)) return;
      least = d;
      best = stuck
        ? `Hold something else to swap it for the ${NAMES[kind]}`
        : `${forDevice({ keys: 'Press Q', pad: 'Press Right', touch: 'Tap Take' })} to swap your ${NAMES[hand ?? kindOf(m)]} for the ${NAMES[kind]}`;
    });
    return best;
  }
}
