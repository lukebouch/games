// Your own time in the sea: the sound of the deep, your breath as it runs down, and how to dive, the first time.
import { lerp } from '../../../kit/math.ts';
import { forDevice } from '../../../kit/input/device.ts';
import { sunk } from '../../../engine/world.ts';
import type { Stage } from '../parts.ts';
import type { Meter } from '../screen/hud.ts';
import { PIECE, deep, heart } from './sounds.ts';
import { BREATH } from './swim.ts';

/** Breath under this share of it is running low, and over this one it isn't shown once they are out of the water. */
const LOW = 0.3;
const FULL = 0.9;
/** Seconds that how to dive is shown for, the first time they swim. */
const TAUGHT = 7;

export class Lungs {
  private readonly stage: Stage;
  /** Seconds until the next heartbeat, and the next piece of the deep's own sound. */
  private beat = 0;
  private hum = 0;
  /** Seconds they have swum at the top in all, or as many as it takes once they have dived. */
  private swam = 0;
  private low = false;

  constructor(stage: Stage) {
    this.stage = stage;
  }

  step(dt: number) {
    const { stage } = this;
    const m = stage.me();
    const w = stage.world();
    const c = stage.field.cam.position;
    this.hum -= dt;
    if (w && this.hum <= 0 && sunk(w, c.x, c.y, c.z)) {
      this.hum = PIECE / 2;
      stage.tell(deep, 0, 0.7);
    }
    if (m?.swim) this.swam = m.swim.under ? Math.max(this.swam, TAUGHT) : this.swam + dt;
    const left = (m?.breath ?? BREATH) / BREATH;
    this.low = !!m?.swim?.under && left < LOW;
    if (this.low && (this.beat -= dt) <= 0) {
      this.beat = lerp(0.5, 1.25, Math.max(0, left) / LOW);
      stage.tell(heart(1 - Math.max(0, left) / LOW), 0, 1);
    }
  }

  meters(): Meter[] {
    const m = this.stage.me();
    if (m?.breath === undefined || (!m.swim && m.breath > BREATH * FULL)) return [];
    const n = Math.round((Math.max(0, m.breath) / BREATH) * 50) / 50;
    return [{ label: 'Breath', n, c: '#6fdcff', low: m.breath < BREATH * LOW }];
  }
  warn(): string | null {
    if (!this.low) return null;
    return forDevice({
      keys: 'Nearly out of breath: Space to come up',
      pad: 'Nearly out of breath: A to come up',
      touch: 'Nearly out of breath: hold Jump to come up',
    });
  }
  ask(): string | null {
    if (!this.stage.me()?.swim || this.swam >= TAUGHT) return null;
    return forDevice({
      keys: 'Look down and swim, or hold C, to dive',
      pad: 'Look down and swim, or hold B, to dive',
      touch: 'Look down and swim, or hold Crouch, to dive',
    });
  }
}
