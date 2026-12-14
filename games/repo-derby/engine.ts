// What a tow truck sounds like while it is going: how its engine turns over, and the loops that are played for it.
import { blend, v8, type V8 } from '../../kit/audio/engine.ts';

export const IDLE_RPM = 850, REDLINE = 6000;
/** The fastest each gear goes, in metres a second. */
export const GEARS = [7.5, 12, 16.5, 21.5, 30];
const SHIFT = 0.15;
export type Going = { v: number; gas: boolean; drift: boolean; burn: boolean; air: boolean; racing: boolean };

/** Turns how a truck moves into how its engine turns. Only the sound depends on it. */
export class Gearbox {
  gear = 0; rpm = IDLE_RPM;
  /** How hard the engine is being worked, 0 to 1. */
  load = 0;
  private shifting = 0;
  /** Returns what happened worth hearing. */
  step(g: Going, dt: number): 'up' | 'down' | 'lift' | null {
    const v = Math.abs(g.v), hard = this.load > 0.7 && this.rpm > 3800;
    let did: 'up' | 'down' | 'lift' | null = null;
    this.shifting = Math.max(0, this.shifting - dt);
    if (!g.racing) this.gear = 0;
    else if (!this.shifting && !g.air) {
      if (this.gear < GEARS.length - 1 && v > GEARS[this.gear] * 0.94) { this.gear++; this.shifting = SHIFT; did = 'up'; }
      else if (this.gear > 0 && v < GEARS[this.gear - 1] * 0.72) { this.gear--; this.shifting = SHIFT / 2; did = 'down'; }
    }
    let want: number;
    // Out of gear: revving on the grid, or with the wheels off the ground.
    if (!g.racing || g.air) want = g.gas ? REDLINE * (g.air ? 0.98 : 0.82) : IDLE_RPM;
    else {
      want = IDLE_RPM + (REDLINE - IDLE_RPM) * Math.min(1.05, v / GEARS[this.gear]) * (g.drift ? 1.1 : 1) * (g.burn ? 1.06 : 1);
      if (g.gas && this.gear === 0) want = Math.max(want, 2600);
    }
    this.rpm += (Math.min(REDLINE * 1.04, want) - this.rpm) * (1 - Math.exp(-dt * (this.shifting ? 22 : !g.racing || g.air ? (g.gas ? 7 : 3) : 14)));
    const load = g.gas && !this.shifting ? 1 : 0;
    this.load += (load - this.load) * (1 - Math.exp(-dt * (load > this.load ? 14 : 20)));
    if (!did && !this.shifting && hard && !g.gas && g.racing) did = 'lift';
    return did;
  }
}

/** The speeds the engine is recorded at. Those between are the nearest two, sped up or slowed down and mixed. */
export const LOOPS = [1000, 2300, 4600];
/** How loud each loop is at this speed. Their squares add up to 1, so it stays equally loud. */
export const mix = (rpm: number) => blend(LOOPS, rpm);

/** A V8 with a short, barking pipe. */
const TRUCK: V8 = {
  strength: [0.8, 0.4], bang: [0.88, 0.24], quiet: 0.8, tail: 0.06, jitter: 0.06,
  thump: [92, 78, 62], pipe: [238, 205, 95, 0.65], bark: [590, 510, 170, 0.4], grit: [0.3, 0.9, 130], drive: 1.3,
};
/** A seamless loop of the engine at one speed. */
export const engineLoop = (rate: number, rpm: number, rnd: () => number) => v8(rate, rpm, rnd, TRUCK);
