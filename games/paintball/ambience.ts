// What a map sounds like of itself: the boxes its pieces gave a voice. It only says what is due and where. No page here, so the arena plays it.
import { freight } from './land.ts';
import type { Box, World } from './world.ts';

export type Voice = NonNullable<Box['voice']>;
/** Something to hear now: at its place, or, with `side`, far off and in the ears from that side (-1 left, 1 right). */
export type Heard = { voice: Voice; x: number; y: number; z: number; loud: number; side?: number };
type Ear = { x: number; y: number; z: number; yaw: number };

/** Seconds from one to the next: the least, and how much longer it may be. A bell's or a duck's is how soon it can be hit again. */
const GAP: Record<Voice, readonly [number, number]> = { bell: [0.6, 0], quack: [0.35, 0], piano: [5, 6], lute: [6, 6], creak: [6, 9], baa: [9, 11], wind: [24, 34], coyote: [45, 60], whistle: [70, 60] };
/** How loud each is. For those at a place it is also how far they carry: most to about 30 m, the bell as far as anything. */
const LOUD: Record<Voice, number> = { bell: 1.5, quack: 0.2, piano: 0.2, lute: 0.2, creak: 0.14, baa: 0.2, wind: 1, coyote: 1, whistle: 1 };
/** What answers paint rather than sounding of itself. A duck may be only drawn: then paint on whatever is inside its box sets it off. */
const STRUCK: Partial<Record<Voice, true>> = { bell: true, quack: true };
const NEAR = 30;

/** How far to the right of the ear's nose a place is, from -1 to 1. */
const side = (ear: Ear, x: number, z: number) => ((x - ear.x) * Math.cos(ear.yaw) - (z - ear.z) * Math.sin(ear.yaw)) / (Math.hypot(x - ear.x, z - ear.z) || 1);

export class Ambience {
  private voices: { voice: Voice; x: number; y: number; z: number; wait: number }[] = [];
  private struck: { box: Box; rang: number }[] = [];
  /** The train beyond the fence, if there is one and a whistle for it: the whistle is its own. `ax`, `az` is the way it runs. */
  private train?: { x: number; z: number; l: number; ax: number; az: number };
  private ran = Infinity;
  private chance: () => number;
  constructor(w: World, chance = Math.random) {
    this.chance = chance;
    for (const b of w.boxes) {
      if (b.voice && STRUCK[b.voice]) this.struck.push({ box: b, rang: -Infinity });
      else if (b.voice) this.voices.push({ voice: b.voice, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, z: (b.z0 + b.z1) / 2, wait: this.gap(b.voice) * chance() });
    }
    if (this.voices.some(v => v.voice === 'whistle')) for (const f of w.backdrop.land?.features ?? []) {
      if (f.kind === 'train') this.train = { x: f.x, z: f.z, l: f.l, ax: [1, 0, -1, 0][f.turn ?? 0], az: [0, 1, 0, -1][f.turn ?? 0] };
    }
  }
  private gap(v: Voice) { return GAP[v][0] + GAP[v][1] * this.chance(); }
  /** Tells `hear` what starts in this frame. `time` is the scenery's clock (Field.clock), which the train runs by. Nothing is made here unless something sounds. */
  tick(dt: number, ear: Ear, night: boolean, time: number, hear: (h: Heard) => void) {
    if (!this.voices.length) return;
    const train = this.train;
    if (train) {
      // As the engine comes up to the viaduct, on its way out of hiding.
      const f = freight(time, train.l), ran = f.hid ? Infinity : train.l / 2 + 70 + f.dir * f.at, due = ran >= 20 && this.ran < 20;
      this.ran = ran;
      if (due) hear({ voice: 'whistle', x: train.x, y: 0, z: train.z, loud: LOUD.whistle, side: 0.8 * side(ear, train.x + train.ax * f.at, train.z + train.az * f.at) });
    }
    for (const v of this.voices) {
      if (v.voice === 'whistle' && train || (v.wait -= dt) > 0) continue;
      const far = v.voice === 'wind' || v.voice === 'coyote' || v.voice === 'whistle';
      // One that is out of earshot tries again shortly, so there is something to hear soon after walking up.
      if (!far && Math.hypot(v.x - ear.x, v.y - ear.y, v.z - ear.z) > NEAR || v.voice === 'coyote' && !night) { v.wait = 1; continue; }
      v.wait = this.gap(v.voice);
      hear({ voice: v.voice, x: v.x, y: v.y, z: v.z, loud: LOUD[v.voice] * (far ? 0.6 + 0.4 * this.chance() : 1), ...(far ? { side: v.voice === 'wind' ? 1.4 * this.chance() - 0.7 : 0.8 * side(ear, v.x, v.z) } : {}) });
    }
  }
  /** Paint has landed there, at `now` in seconds by a clock that never stops: the bell or duck it is on, if any, unless that one has only just been hit. */
  ring(at: readonly number[], now: number): Heard | undefined {
    for (const one of this.struck) {
      const b = one.box, voice = b.voice!;
      if (at[0] < b.x0 - 0.06 || at[0] > b.x1 + 0.06 || at[1] < b.y0 - 0.06 || at[1] > b.y1 + 0.06 || at[2] < b.z0 - 0.06 || at[2] > b.z1 + 0.06) continue;
      if (now - one.rang < GAP[voice][0]) return;
      one.rang = now;
      return { voice, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, z: (b.z0 + b.z1) / 2, loud: LOUD[voice] };
    }
  }
}
