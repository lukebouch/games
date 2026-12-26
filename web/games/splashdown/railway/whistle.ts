// The whistle: what it is blown for, and the steam it lets off.
import { still } from '../../../kit/canvas/motion.ts';
import type { View } from '../protocol.ts';
import { WHISTLE, ahead, outOf } from './cars.ts';
import { beside } from './line.ts';
import { STEAM, type Smoke } from './smoke.ts';
import { callFor } from './signals.ts';
import { CALLS, whistle, type Call } from './sounds.ts';
import type { TrainScene } from './train-scene.ts';

/** How far off it is heard, in metres: all over the island. */
const HEARD = 520;
/** Ticks before it sets off that it says so. */
const READY = 100;
/** Seconds between two warnings to people on the line. */
const AGAIN = 4.5;
const p = { x: 0, y: 0, z: 0 };

export class Whistle {
  private readonly scene: TrainScene;
  private readonly smoke: Smoke;
  private blowing: { call: Call; at: number } | null = null;
  private warned = -9;
  constructor(scene: TrainScene, smoke: Smoke) {
    this.scene = scene;
    this.smoke = smoke;
  }
  blow(call: Call) {
    const { scene } = this;
    if (this.blowing && scene.time < this.blowing.at + 1) return;
    this.blowing = { call, at: scene.time };
    scene.hear(whistle(call), scene.aboard(0, WHISTLE.x, WHISTLE.y, WHISTLE.z), 1, HEARD, true);
  }
  /** For whatever is ahead, for setting off, and for anyone on the line. */
  step(dt: number, view: View, roof: number) {
    const { now, before, clock, time } = this.scene;
    const call = callFor(before, now);
    if (call) this.blow(call);
    const readyNow = now.leaves - clock < READY && before.leaves - (clock - dt * 60) >= READY;
    if (!now.v && readyNow && view.phase === 'play') this.blow('off');
    if (Math.abs(now.v) > 1 && time - this.warned > AGAIN && this.someoneAhead(view)) {
      this.warned = time;
      this.blow('look');
    }
    if (this.blowing) this.steam(this.blowing, dt, roof);
  }
  private someoneAhead(view: View) {
    const { stage } = this.scene;
    const me = stage.me();
    return view.players.some(o => {
      if (o.id === stage.myId && me) return this.isAhead(me.x, me.y, me.z);
      return !!o.p && this.isAhead(o.p[0], o.p[1], o.p[2]);
    });
  }
  /** Whether that is on the line, and it will soon be there. */
  private isAhead(x: number, y: number, z: number) {
    const spot = beside(x, z);
    if (!spot || Math.abs(spot.off) > 1.9 || y < spot.y - 0.7 || y > spot.y + 2) return false;
    const gap = ahead(this.scene.now, spot.s);
    return gap > 2 && gap < 40;
  }
  private steam({ call, at }: { call: Call; at: number }, dt: number, roof: number) {
    const age = this.scene.time - at;
    const calls: readonly (readonly [number, number])[] = CALLS[call];
    const blasting = calls.some(([from, long]) => age >= from && age < from + long);
    if (blasting && Math.random() < dt * (still() ? 14 : 40)) {
      const engine = this.scene.frames[0];
      const { v } = this.scene.now;
      outOf(engine, WHISTLE.x, WHISTLE.y + 0.12, WHISTLE.z, p);
      this.smoke.puff({
        at: [p.x, p.y, p.z],
        go: [engine.fx * v * 0.6 + (Math.random() - 0.5), 4.5, engine.fz * v * 0.6 + (Math.random() - 0.5)],
        life: 0.8,
        from: 0.14,
        to: 0.8,
        lift: 0.5,
        c: STEAM[0],
        roof,
      });
    }
    const [from, long] = calls[calls.length - 1];
    if (age > from + long + 0.3) this.blowing = null;
  }
}
