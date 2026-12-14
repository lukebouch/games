// What a map sounds like of itself: the boxes its pieces gave a voice. It only says what is due and where. No page here, so the arena plays it.
import { freight } from './land.ts';
import type { Box, World } from './world.ts';

export type Voice = NonNullable<Box['voice']>;
/** Something to hear now: at its place, or, with `side`, far off and in the ears from that side (-1 left, 1 right). */
export type Heard = { voice: Voice; x: number; y: number; z: number; loud: number; side?: number };
type Ear = { x: number; y: number; z: number; yaw: number };

/** Seconds from one to the next: the least, and how much longer it may be. The bell's is how soon it can be rung again. */
const GAP: Record<Voice, readonly [number, number]> = { bell: [0.6, 0], piano: [5, 6], creak: [6, 9], wind: [24, 34], coyote: [45, 60], whistle: [70, 60] };
/** How loud each is. For those at a place it is also how far they carry: these two to about 30 m, the bell as far as anything. */
const LOUD: Record<Voice, number> = { bell: 1.5, piano: 0.2, creak: 0.14, wind: 1, coyote: 1, whistle: 1 };
const NEAR = 30;

export class Ambience {
  private voices: { voice: Voice; x: number; y: number; z: number; wait: number }[] = [];
  private bells: Box[] = [];
  /** The train beyond the fence, if there is one: the whistle is its own. */
  private train?: { x: number; z: number; l: number };
  private clock = 0; private rang = -9; private ran = Infinity;
  private chance: () => number;
  constructor(w: World, chance = Math.random) {
    this.chance = chance;
    for (const b of w.boxes) {
      if (b.voice === 'bell') this.bells.push(b);
      else if (b.voice) this.voices.push({ voice: b.voice, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, z: (b.z0 + b.z1) / 2, wait: this.gap(b.voice) * chance() });
    }
    for (const f of w.backdrop.land?.features ?? []) if (f.kind === 'train') this.train = f;
  }
  private gap(v: Voice) { return GAP[v][0] + GAP[v][1] * this.chance(); }
  /** What starts in this frame. `time` is the scenery's clock (Field.clock), which the train runs by. */
  tick(dt: number, ear: Ear, night: boolean, time: number): Heard[] {
    const out: Heard[] = [];
    this.clock += dt;
    const side = (x: number, z: number) => ((x - ear.x) * Math.cos(ear.yaw) - (z - ear.z) * Math.sin(ear.yaw)) / (Math.hypot(x - ear.x, z - ear.z) || 1);
    if (this.train) {
      // As the engine comes up to the viaduct, on its way out of hiding.
      const { x, z, l } = this.train, f = freight(time, l), ran = f.hid ? Infinity : l / 2 + 70 + f.dir * f.at, due = ran >= 20 && this.ran < 20;
      this.ran = ran;
      if (due && this.voices.some(v => v.voice === 'whistle')) out.push({ voice: 'whistle', x, y: 0, z, loud: LOUD.whistle, side: 0.8 * side(x + f.at, z) });
    }
    for (const v of this.voices) {
      if (v.voice === 'whistle' && this.train || (v.wait -= dt) > 0) continue;
      const far = v.voice === 'wind' || v.voice === 'coyote' || v.voice === 'whistle';
      // One that is out of earshot tries again shortly, so there is something to hear soon after walking up.
      if (!far && Math.hypot(v.x - ear.x, v.y - ear.y, v.z - ear.z) > NEAR || v.voice === 'coyote' && !night) { v.wait = 1; continue; }
      v.wait = this.gap(v.voice);
      out.push({ voice: v.voice, x: v.x, y: v.y, z: v.z, loud: LOUD[v.voice] * (far ? 0.6 + 0.4 * this.chance() : 1), ...(far ? { side: v.voice === 'wind' ? 1.4 * this.chance() - 0.7 : 0.8 * side(v.x, v.z) } : {}) });
    }
    return out;
  }
  /** Paint has landed there: the bell it is on, if any, unless it has only just been rung. */
  ring(at: readonly number[]): Heard | undefined {
    const b = this.bells.find(b => at[0] > b.x0 - 0.06 && at[0] < b.x1 + 0.06 && at[1] > b.y0 - 0.06 && at[1] < b.y1 + 0.06 && at[2] > b.z0 - 0.06 && at[2] < b.z1 + 0.06);
    if (!b || this.clock - this.rang < GAP.bell[0]) return;
    this.rang = this.clock;
    return { voice: 'bell', x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, z: (b.z0 + b.z1) / 2, loud: LOUD.bell };
  }
}
