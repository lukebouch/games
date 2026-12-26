// What people have thrown that is still in the air, as a browser shows it: worked out from how it left their hand.
import { TICK } from '../../../shared/protocol.ts';
import type { World } from '../../../engine/world.ts';
import type { Nade } from '../fight/thrown.ts';
import type { Stage } from '../parts.ts';
import { toss } from '../screen/sounds.ts';
import type { Props } from './props.ts';
import { THINGS, TOSSED, flies, thrown, type Tossed } from './rules.ts';
import { duck, pot } from './things.ts';

/** One of them, worked out as many ticks along as `n`, and where it was a tick before. */
type Going = { t: Tossed; ball: Nade; n: number; x: number; y: number; z: number; down: boolean };
const read = (l: readonly number[], i: number): Tossed => ({
  id: l[i],
  kind: THINGS[l[i + 1]],
  by: l[i + 2],
  at: l[i + 3],
  x: l[i + 4],
  y: l[i + 5],
  z: l[i + 6],
  vx: l[i + 7],
  vy: l[i + 8],
  vz: l[i + 9],
});

export class Flying {
  private readonly stage: Stage;
  private readonly all = new Map<number, Going>();
  private told: readonly number[] | null = null;
  constructor(stage: Stage) {
    this.stage = stage;
  }
  /** `quiet` for the first view of all, whose things were thrown before you came. */
  view(told: readonly number[], quiet: boolean) {
    if (this.told === told) return;
    this.told = told;
    for (let i = 0; i < told.length; i += TOSSED) {
      const t = read(told, i);
      if (this.all.has(t.id)) continue;
      this.all.set(t.id, { t, ball: thrown(t), n: 0, x: t.x, y: t.y, z: t.z, down: false });
      if (!quiet) this.stage.sound(toss, t.x, t.y, t.z, 0.8);
    }
  }
  /** Each goes once it is down and what comes of it is there, or ought to be. */
  frame(w: World | null, tick: number, props: Props) {
    for (const [id, g] of this.all) {
      const n = tick - g.t.at;
      while (w && !g.down && g.n < n) {
        g.x = g.ball.x;
        g.y = g.ball.y;
        g.z = g.ball.z;
        g.down = flies(w, g.ball);
        g.n++;
      }
      if (g.down && (props.has(id) || g.n < n - 60)) this.all.delete(id);
    }
  }
  draw(tick: number) {
    const { field } = this.stage;
    for (const g of this.all.values()) {
      const { t, ball, n } = g;
      if (g.down || !field.inView(ball.x, ball.y, ball.z, 0.6)) continue;
      const k = Math.max(0, Math.min(1, 1 - (n - (tick - t.at))));
      const r = field.things.rig
        .reset()
        .move(g.x + (ball.x - g.x) * k, g.y + (ball.y - g.y) * k + 0.12, g.z + (ball.z - g.z) * k)
        .ry(t.id + n * TICK * 4)
        .rx(-n * TICK * 8)
        .move(0, -0.16, 0);
      const c = this.stage.colour(t.by);
      if (t.kind === 'smoke') pot(r, c, n * TICK);
      else duck(r.scale(0.36), c);
    }
  }
}
