// The great wave as it is heard from where one is (sounds.ts): the siren and the gulls, how near and how hard it breaks,
// and thin water draining off close by.
import type { Stage } from '../parts.ts';
import { chartOf } from '../chart.ts';
import { sideOf } from '../tempest/ears.ts';
import { cries, drain, roar, rumble, siren, slam } from './sounds.ts';
import type { Surf } from './surf.ts';
import { DRY } from './tide.ts';
import { CELL } from './water.ts';

/** Seconds after it sets off that the lighthouse sounds its siren, each time it does. */
const WAILS = [0.6, 10.5, 20.5, 30];
/** Between which seconds the gulls cry. */
const CRIES = [1, 16];
/** How many cells off thin water is heard running. */
const NEARBY = 6;
/** Quieter than this isn't worth a sound. */
const HEARD = 0.03;
/** How loud all of it is played, next to the rest of the island. At 1 it drowns out everything else. */
const VOLUME = 0.5;

export class Noises {
  private readonly stage: Stage;
  /** How many wails have been sounded. */
  private wails = 0;
  /** Which side it breaks on, from -1 to 1, kept for as long as it doesn't. */
  private side = 0;
  constructor(stage: Stage) {
    this.stage = stage;
  }

  /** Another wave, that set off so many seconds ago. */
  begin(seconds: number) {
    this.wails = WAILS.filter(s => s < seconds - 1).length;
  }

  /** What it is heard as from here, a few times a second. */
  play(surf: Surf) {
    const { sound, tell } = this.stage;
    const t = surf.seconds;
    this.alarm(t);
    const loud = this.breaking(surf);
    const low = this.farOff(surf);
    const wash = this.running(surf);
    const hits = surf.breaks.find(b => b.wall && b.hard > 0.7);
    if (hits && Math.random() < 0.12) sound(slam, hits.x, hits.foot + 1, hits.z, 1.3 * VOLUME);
    if (low > HEARD) tell(rumble, 0, low * VOLUME);
    if (loud > HEARD) tell(roar(loud), this.side, (0.25 + 0.75 * loud) * VOLUME);
    if (wash > 0.04) tell(drain, 0, wash * VOLUME);
  }

  /** The siren and the gulls, which are what there is to hear first. */
  private alarm(t: number) {
    const { field, tell } = this.stage;
    const eye = field.cam.position;
    for (; this.wails < WAILS.length && t >= WAILS[this.wails]; this.wails++) {
      const { ashore } = chartOf(this.stage.world());
      const light = ashore.find(p => (p.like ?? p.name) === 'Lighthouse Point') ?? ashore[0];
      const x = light.x - eye.x;
      const z = light.z - eye.z;
      const near = 1 / (1 + (Math.hypot(x, z) / 170) ** 2);
      tell(siren(near), sideOf(field.cam, x, z), (0.32 + 0.5 * near) * VOLUME);
    }
    if (t > CRIES[0] && t < CRIES[1] && Math.random() < 0.09)
      tell(cries, Math.random() - 0.5, (0.7 * VOLUME) / (1 + Math.max(0, eye.y - 10) / 40));
  }

  /** How loud it breaks, from 0 to 1, and on which side. */
  private breaking({ breaks }: Surf) {
    const { cam } = this.stage.field;
    const eye = cam.position;
    let sum = 0;
    let over = 0;
    for (const b of breaks) {
      const x = b.x - eye.x;
      const z = b.z - eye.z;
      const k = (b.hard * (b.top - b.foot)) / (1 + (x * x + z * z + (b.top - eye.y) ** 2) / 500);
      sum += k;
      over += k * sideOf(cam, x, z);
    }
    if (sum > 0) this.side = over / sum;
    return Math.min(1, sum / 9);
  }

  /** How much of it is heard as a rumble: long before it is here, it is somewhere out that way. */
  private farOff({ way, crest, seconds: t }: Surf) {
    if (t <= 6 || t >= 75) return 0;
    const eye = this.stage.field.cam.position;
    const away = Math.abs(eye.x * way[0] + eye.z * way[1] - crest);
    return Math.max(0, 1 - Math.max(0, away - 60) / 900) ** 1.5 * (0.35 + 0.65 * Math.min(1, t / 30));
  }

  /** How much thin water is running nearby. */
  private running({ run, taken, seconds }: Surf) {
    const now = run.after(Math.max(0, taken - 1));
    if (!now || seconds <= 25) return 0;
    const eye = this.stage.field.cam.position;
    const { nx, nz, x0, z0, high } = run.bed;
    const i = Math.floor((eye.x - x0) / CELL);
    const k = Math.floor((eye.z - z0) / CELL);
    let thin = 0;
    for (let q = Math.max(0, k - NEARBY); q <= Math.min(nz - 1, k + NEARBY); q++) {
      for (let p = Math.max(0, i - NEARBY); p <= Math.min(nx - 1, i + NEARBY); p++) {
        const c = q * nx + p;
        const deep = now.level[c] === DRY ? 0 : now.level[c] - high[c];
        if (deep > 0.03 && deep < 1)
          thin += Math.min(3, Math.hypot(now.vx[c], now.vz[c])) / (3 + Math.hypot(p - i, q - k) * 2);
      }
    }
    return Math.min(1, thin / 6) / (1 + Math.max(0, eye.y - 12) / 25);
  }
}
