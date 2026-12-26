// What is heard under water of itself, each when it is next due: vents, the reef, and far off, dolphins and a whale.
import { between } from '../../../engine/sounds.ts';
import type { Stage } from '../parts.ts';
import type { Place } from './life-homes.ts';
import { bubbling, clicks, snaps, song } from './life-sounds.ts';
import type { Vent } from './life-vents.ts';

/** How far off a vent is heard, and how far outside a reef or a skeleton its shrimps are, in metres. */
const VENTS = 24;
const SHRIMPS = 9;
/** How far off dolphins are heard, in metres. */
const DOLPHINS = 26;

export class Noises {
  private readonly stage: Stage;
  private readonly homes: readonly Place[];
  private readonly vents: readonly Vent[];
  /** Seconds until each is next heard. */
  private readonly due = { vent: 0, reef: 2, clicks: 9, song: 14 };

  constructor(stage: Stage, homes: readonly Place[], vents: readonly Vent[]) {
    this.stage = stage;
    this.homes = homes.filter(q => q.kind === 'reef' || q.kind === 'bones');
    this.vents = vents;
  }

  /** No whale sings by itself for so many seconds. */
  hushWhale(seconds: number) {
    this.due.song = seconds;
  }

  /** Whatever is due to be heard from there, under water. */
  step(dt: number, x: number, y: number, z: number) {
    const { stage, due } = this;
    const t = Math.random() * Math.PI * 2;
    due.vent -= dt;
    due.reef -= dt;
    due.clicks -= dt;
    due.song -= dt;
    if (due.vent <= 0) {
      due.vent = 1;
      for (const v of this.vents) {
        if (Math.hypot(v.x - x, v.z - z) < VENTS)
          stage.sound(bubbling, v.x, Math.min(v.top, Math.max(v.y, y)), v.z, 0.5);
      }
    }
    if (due.reef <= 0) {
      due.reef = between(1.2, 3);
      if (this.homes.some(q => Math.hypot(q.x - x, q.z - z) < q.r + SHRIMPS))
        stage.tell(snaps, between(-0.9, 0.9), between(0.4, 0.8));
    }
    if (due.clicks <= 0) {
      due.clicks = between(22, 50);
      stage.sound(clicks, x + Math.cos(t) * DOLPHINS, y, z + Math.sin(t) * DOLPHINS, 1.8);
    }
    if (due.song <= 0) {
      due.song = between(50, 95);
      stage.tell(song, between(-0.8, 0.8), 0.5);
    }
  }
}
