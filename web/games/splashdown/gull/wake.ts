// What the water does about a gull that goes in, comes out or swims: it splashes, and bubbles go up.
import { clamp } from '../../../kit/math.ts';
import { waterAt } from '../../../engine/world.ts';
import type { Stage } from '../parts.ts';
import { bubbler } from '../sea/bubbles.ts';
import { bubbles, plunge, surface } from '../sea/sounds.ts';
import type { Bird } from './drawn.ts';
import type { Heard } from './heard.ts';

const around = (far: number) => (Math.random() - 0.5) * 2 * far;

export class Wake {
  private readonly stage: Stage;
  private readonly heard: Heard;
  private readonly air: ReturnType<typeof bubbler>;

  constructor(stage: Stage, heard: Heard) {
    this.stage = stage;
    this.heard = heard;
    this.air = bubbler(stage, 120);
  }
  draw(dt: number) {
    this.air.draw(dt);
  }
  /** `speed` is how fast it goes as it is drawn, in metres a second. */
  follows(b: Bird, isUnder: boolean, isOwn: boolean, speed: number, dt: number) {
    const world = this.stage.world();
    const wasUnder = b.under;
    b.under = isUnder;
    if (!world || !this.heard.isNear(b.x, b.y, b.z)) return;
    const top = waterAt(world, b.x, b.y - 0.3, b.z) ?? b.y + 0.25;
    if (wasUnder !== isUnder) this.breaks(b, top, isOwn, speed);
    if (!isUnder) return;
    if ((b.breath -= dt) < 0) {
      b.breath = 2.2 + Math.random() * 1.6;
      this.puffs(b, top, 4, 0.08);
      this.heard.from(b, bubbles, isOwn, 0.3);
    }
    if (speed > 2 && Math.random() < dt * speed * 1.2) this.puffs(b, top, 1, 0.2);
  }
  /** It goes through the surface, one way or the other. */
  private breaks(b: Bird, top: number, isOwn: boolean, speed: number) {
    const hard = clamp(speed / 22, 0.15, 0.8);
    b.breath = 1.2;
    this.stage.splash(b.x, top, b.z, b.under ? 0.3 + hard * 0.7 : 0.3);
    this.heard.from(b, b.under ? plunge(hard) : surface, isOwn, 0.6);
    if (b.under) this.puffs(b, top, Math.round(5 + 18 * hard), 0.3);
  }
  private puffs(b: Bird, top: number, count: number, wide: number) {
    const y = Math.min(b.y + 0.25, top - 0.15);
    for (let i = 0; i < count; i++)
      this.air.add(
        b.x + around(wide),
        y + around(wide),
        b.z + around(wide),
        around(0.4),
        0.6 + Math.random() * 0.6,
        around(0.4),
        0.035 + Math.random() ** 2 * 0.09,
        top,
      );
  }
}
