// Looking through a viewfinder: the mask over the field, how far it has brought things nearer, and its clockwork.
import { still } from '../../../kit/canvas/motion.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Stage } from '../parts.ts';
import type { Lens } from '../screen/given.ts';
import { tick } from './sounds.ts';
import { LOOK, LOOKING, NEARER, TURN, type Stand } from './stand.ts';
import type { Use, Uses } from './uses.ts';

/** Seconds from the coin going in to the shutter opening. */
const OPENS = 0.25;
/** Seconds from the end when its clockwork starts to hurry. */
const HURRIES = 5;

export class Viewfinder {
  /** How far it is open, 0 to 1. */
  near = 0;
  private ticksIn = 0;
  /** What is seen through it, over the field and under everything that is said. */
  private readonly mask = document.createElement('div');
  private readonly stage: Stage;
  private readonly uses: Uses;
  constructor(stage: Stage, uses: Uses) {
    this.stage = stage;
    this.uses = uses;
    this.mask.className = 'park-lens';
    this.mask.ariaHidden = 'true';
  }
  step(dt: number, mine: Use | undefined) {
    const looking = mine?.what === LOOK ? mine : null;
    const open = !!looking && this.uses.since(looking) > OPENS;
    this.near += ((open ? 1 : 0) - this.near) * (still() ? 1 : 1 - Math.exp(-dt * 9));
    if (this.near < 0.01) this.near = 0;
    this.show(!!looking, open);
    this.ticksIn -= dt;
    if (looking && open && this.ticksIn <= 0) {
      const hurries = LOOKING * TICK - this.uses.since(looking) < HURRIES;
      this.ticksIn = hurries ? 0.25 : 0.5;
      this.stage.tell(tick, 0, hurries ? 0.9 : 0.35);
    }
  }
  private show(looking: boolean, open: boolean) {
    const { mask } = this;
    if (looking && !mask.isConnected) this.stage.field.canvas.after(mask);
    if (!mask.isConnected) return;
    mask.classList.toggle('open', open);
    if (!open && !this.near) mask.remove();
  }
  lens(s: Stand): Lens {
    return { near: 1 + (NEARER - 1) * this.near, yaw: s.yaw, ...TURN };
  }
}
