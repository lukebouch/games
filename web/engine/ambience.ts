// What a map sounds like of itself: the boxes its pieces gave a voice. It only says what is due and where. No page
// here, so the arena plays it.
import { freight } from './land.ts';
import type { Box, World } from './world.ts';

export type Voice = NonNullable<Box['voice']>;
/** Something to hear now: at its place, or, with `side`, far off and in the ears from that side (-1 left, 1 right). */
export type Heard = {
  voice: Voice;
  x: number;
  y: number;
  z: number;
  loud: number;
  side?: number;
  /** For a voice with a pitch: the note of the map's scale, up from its root. */
  note?: number;
};
type Ear = { x: number; y: number; z: number; yaw: number };

/**
 * Seconds from one to the next: the least, and how much longer it may be. For those struck by paint it is how soon they
 * can sound again. The falls' is less than each of its hushes lasts, so they run into one another.
 */
const GAP: Record<Voice, readonly [number, number]> = {
  bell: [0.6, 0],
  quack: [0.35, 0],
  cowbell: [0.25, 0],
  alphorn: [1.1, 0],
  piano: [5, 6],
  lute: [6, 6],
  creak: [6, 9],
  baa: [9, 11],
  marmot: [22, 30],
  falls: [2.6, 0],
  wind: [24, 34],
  coyote: [45, 60],
  whistle: [70, 60],
  herd: [34, 40],
  eagle: [85, 95],
  owl: [38, 45],
};
/**
 * How loud each is. For those at a place it is also how far they carry: most to about 30 m, the falls to 25 and the
 * bells and the horn as far as anything.
 */
const LOUD: Record<Voice, number> = {
  bell: 1.5,
  quack: 0.2,
  cowbell: 0.7,
  alphorn: 1.3,
  piano: 0.2,
  lute: 0.2,
  creak: 0.14,
  baa: 0.2,
  marmot: 0.2,
  falls: 0.105,
  wind: 1,
  coyote: 1,
  whistle: 1,
  herd: 0.8,
  eagle: 0.75,
  owl: 0.8,
};
/**
 * What answers paint rather than sounding of itself, and those heard far off, as if from beyond the fence. A duck may
 * be only drawn: then paint on whatever is inside its box sets it off.
 */
const STRUCK = new Set<Voice>(['bell', 'quack', 'cowbell', 'alphorn']);
const FAR = new Set<Voice>(['wind', 'coyote', 'whistle', 'herd', 'eagle', 'owl']);
/** Those heard only by night, or only by day. */
const NIGHT = new Set<Voice>(['coyote', 'owl']);
const DAY = new Set<Voice>(['marmot', 'herd', 'eagle']);
const NEAR = 30;

/** How far to the right of the ear's nose a place is, from -1 to 1. */
const side = (ear: Ear, x: number, z: number) =>
  ((x - ear.x) * Math.cos(ear.yaw) - (z - ear.z) * Math.sin(ear.yaw)) / (Math.hypot(x - ear.x, z - ear.z) || 1);

export class Ambience {
  private voices: { voice: Voice; x: number; y: number; z: number; wait: number }[] = [];
  private struck: { box: Box; rang: number }[] = [];
  /**
   * The train beyond the fence, if there is one and a whistle for it: the whistle is its own. `ax`, `az` is the way it
   * runs.
   */
  private train?: { x: number; z: number; l: number; ax: number; az: number };
  private ran = Infinity;
  private chance: () => number;
  constructor(w: World, chance = Math.random) {
    this.chance = chance;
    for (const b of w.boxes) {
      if (b.voice && STRUCK.has(b.voice)) this.struck.push({ box: b, rang: -Infinity });
      else if (b.voice)
        this.voices.push({
          voice: b.voice,
          x: (b.x0 + b.x1) / 2,
          y: (b.y0 + b.y1) / 2,
          z: (b.z0 + b.z1) / 2,
          wait: this.gap(b.voice) * chance(),
        });
    }
    if (this.voices.some(v => v.voice === 'whistle')) {
      for (const f of w.backdrop.land?.features ?? []) {
        if (f.kind === 'train')
          this.train = { x: f.x, z: f.z, l: f.l, ax: [1, 0, -1, 0][f.turn ?? 0], az: [0, 1, 0, -1][f.turn ?? 0] };
      }
    }
  }
  private gap(v: Voice) {
    return GAP[v][0] + GAP[v][1] * this.chance();
  }
  /**
   * Tells `hear` what starts in this frame. `time` is the scenery's clock (Field.clock), which the train runs by.
   * Nothing is made here unless something sounds.
   */
  tick(dt: number, ear: Ear, night: boolean, time: number, hear: (h: Heard) => void) {
    if (!this.voices.length) return;
    const train = this.train;
    if (train) {
      // As the engine comes up to the viaduct, on its way out of hiding.
      const f = freight(time, train.l);
      const ran = f.hid ? Infinity : train.l / 2 + 70 + f.dir * f.at;
      const due = ran >= 20 && this.ran < 20;
      this.ran = ran;
      if (due)
        hear({
          voice: 'whistle',
          x: train.x,
          y: 0,
          z: train.z,
          loud: LOUD.whistle,
          side: 0.8 * side(ear, train.x + train.ax * f.at, train.z + train.az * f.at),
        });
    }
    for (const v of this.voices) {
      if ((v.voice === 'whistle' && train) || (v.wait -= dt) > 0) continue;
      const far = FAR.has(v.voice);
      // One that is out of earshot, or out of its time of day, tries again shortly, so there is something to hear soon
      // after walking up.
      if ((!far && Math.hypot(v.x - ear.x, v.y - ear.y, v.z - ear.z) > NEAR) || (night ? DAY : NIGHT).has(v.voice)) {
        v.wait = 1;
        continue;
      }
      v.wait = this.gap(v.voice);
      // The wind and the eagle wheeling overhead come from anywhere; the rest from where they are.
      const anywhere = v.voice === 'wind' || v.voice === 'eagle';
      hear({
        voice: v.voice,
        x: v.x,
        y: v.y,
        z: v.z,
        loud: LOUD[v.voice] * (far ? 0.6 + 0.4 * this.chance() : 1),
        ...(far ? { side: anywhere ? 1.4 * this.chance() - 0.7 : 0.8 * side(ear, v.x, v.z) } : {}),
      });
    }
  }
  /**
   * Paint has landed there, at `now` in seconds by a clock that never stops: the bell, duck, cowbell or horn it is on,
   * if any, unless that one has only just been hit.
   */
  ring(at: readonly number[], now: number): Heard | undefined {
    for (const one of this.struck) {
      const b = one.box;
      const voice = b.voice!;
      // Paint goes through a cowbell that is only drawn, so it rings when paint lands on what is just behind it.
      const m = b.deco && voice !== 'quack' ? 0.3 : 0.06;
      if (
        at[0] < b.x0 - m ||
        at[0] > b.x1 + m ||
        at[1] < b.y0 - m ||
        at[1] > b.y1 + m ||
        at[2] < b.z0 - m ||
        at[2] > b.z1 + m
      )
        continue;
      if (now - one.rang < GAP[voice][0]) return;
      one.rang = now;
      return {
        voice,
        x: (b.x0 + b.x1) / 2,
        y: (b.y0 + b.y1) / 2,
        z: (b.z0 + b.z1) / 2,
        loud: LOUD[voice],
        ...(b.note === undefined ? {} : { note: b.note }),
      };
    }
  }
}
