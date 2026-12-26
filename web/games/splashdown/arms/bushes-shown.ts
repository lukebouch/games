// Whoever wears a bush, as a browser shows them: sprigs on them while they go about, and nothing but a bush once they
// keep still.
import { CROUCHED } from '../fight/messages.ts';
import type { Shown, Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import { rustle } from './sounds.ts';
import { bush } from './things.ts';

type At = Parameters<NonNullable<Shown['draw']>>[2];

export class Hedge {
  private readonly stage: Stage;
  /** Whoever is one, and whoever only wears it. */
  private bushes = new Set<number>();
  private leafy = new Set<number>();
  constructor(stage: Stage) {
    this.stage = stage;
  }
  view(told: readonly number[]) {
    const { myId } = this.stage;
    const was = this.bushes.has(myId);
    this.bushes = new Set();
    this.leafy = new Set();
    for (let i = 0; i < told.length; i += 2) (told[i + 1] ? this.bushes : this.leafy).add(told[i]);
    if (this.bushes.has(myId) !== was) this.stage.tell(rustle, 0, 0.8);
  }
  is(id: number) {
    return this.bushes.has(id);
  }
  wears(id: number) {
    return this.leafy.has(id);
  }
  /** `t` is the seconds of the clock they stir by, which stands at 0 for those who asked for less motion. */
  draw({ players }: View, t: number, at: At) {
    const { field } = this.stage;
    const eye = field.cam.position;
    for (const id of this.bushes) {
      const p = at(id);
      if (!p || !field.inView(p.x, p.y + 1, p.z, 1.6)) continue;
      // Not round your own eyes.
      if (Math.hypot(p.x - eye.x, p.z - eye.z) < 0.6 && eye.y - p.y < 1.9) {
        this.edges(t);
        continue;
      }
      const o = players.find(o => o.id === id);
      const r = field.things.rig
        .reset()
        .move(p.x, p.y, p.z)
        .ry(o?.p?.[3] ?? 0);
      bush(r, id, t, o && o.f & CROUCHED ? 1 : 0, t ? peeks((t + id * 1.7) % 6.3) : 1);
    }
  }
  /** Leaves at the edges of your own sight while you are a bush. */
  private edges(t: number) {
    const { cam, things } = this.stage.field;
    const { position: c, rotation: a } = cam;
    for (let i = 0; i < 16; i++) {
      const q = (i * Math.PI) / 8;
      const wide = cam.aspect * 0.6;
      things.rig
        .reset()
        .move(c.x, c.y, c.z)
        .ry(a.y)
        .rx(a.x)
        .move(Math.cos(q) * wide * 0.72, Math.sin(q) * 0.46 + Math.sin(t * 1.3 + i) * 0.012, -0.6)
        .rz(q + 0.5)
        .ry(0.4 + i)
        .box(0.22 + 0.05 * (i % 3), 0.17, 0.03, ['#3f9148', '#4faa52', '#66bd5c'][i % 3]);
    }
  }
}
/** How far open the eyes in one are, which they are for two seconds in every six or so. */
const peeks = (t: number) => (t < 2 ? Math.min(1, t * 6, (2 - t) * 6) : 0);
