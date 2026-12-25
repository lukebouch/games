// What the air and the sea behind one plane still show: its smoke, its wingtips and its wake, and the bubble round it
// while it is safe.
import * as physics from '../physics.ts';
import * as rules from '../rules.ts';
import type { Drawn } from '../flying/drawn.ts';
import { spread } from './luck.ts';
import type { Puffs } from './puffs.ts';
import { Spray } from './spray.ts';
import type { Strokes } from './strokes.ts';
import { Wingtips } from './wingtips.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { clamp } from '../../../kit/math.ts';

/** Metres from one place that is kept to the next, and how far is too far to have flown in a frame. */
const STEP = 0.9;
const JUMP = 40;
/** Seconds between puffs of smoke, and that the bubble takes to pop. */
const SMOKES = 0.045;
const POPS = 0.2;
/** How many places its wingtips are seen through: as it rolls, watched from behind, and seen by anyone else. */
const ROLLING = 46;
const NEAR = 12;
const SEEN = 26;

export class Wake {
  private puffs: Puffs;
  private strokes: Strokes;
  private tips = new Wingtips();
  private spray = new Spray();
  /** Where it last left something, and which life of the plane that was. */
  private x: number;
  private y: number;
  private z: number;
  private life: number;
  /** Seconds since the last puff, and which of the two exhausts that was from. */
  private since = 0;
  private side = 1;
  /** The bubble is there, and how far gone it is, 0 to 1. */
  private bubble = false;
  private pop = 0;
  constructor(puffs: Puffs, strokes: Strokes, { x, y, z, life }: Drawn) {
    this.puffs = puffs;
    this.strokes = strokes;
    this.x = x;
    this.y = y;
    this.z = z;
    this.life = life;
  }
  /** Nothing goes on from here to wherever it is next. */
  cut() {
    this.tips.clear();
    this.spray.clear();
  }
  /** Every frame the plane is in the air. `near` if it is the one watched from behind. */
  frame(id: number, plane: Drawn, dt: number, fast: boolean, near: boolean) {
    const far = Math.hypot(plane.x - this.x, plane.y - this.y, plane.z - this.z);
    if (this.life !== plane.life || far > JUMP) this.startAgain(plane);
    this.keepSafe(id, plane, dt);
    if (still()) return;
    const rolling = physics.rolling(plane);
    this.since += dt;
    if (fast && this.since > SMOKES) this.smoke(plane, near);
    if (far > STEP) {
      this.moveTo(plane);
      this.tips.add(plane, physics.lean(plane), shown(plane, rolling, fast));
      this.spray.add(plane, this.puffs);
    }
    const seen = near ? NEAR : SEEN;
    this.tips.draw(this.strokes, dt, rolling ? ROLLING : seen);
    this.spray.draw(this.strokes, dt, plane.yaw);
  }
  private moveTo({ x, y, z }: Drawn) {
    this.x = x;
    this.y = y;
    this.z = z;
  }
  private startAgain(plane: Drawn) {
    this.cut();
    this.moveTo(plane);
    this.life = plane.life;
    this.pop = 0;
    this.bubble = false;
  }
  /** The bubble round whoever can't be cut. It goes with a pop. */
  private keepSafe(id: number, plane: Drawn, dt: number) {
    const safe = !!(plane.flags & rules.SAFE);
    if (safe) {
      this.bubble = true;
      this.pop = 0;
    } else if (this.bubble) {
      this.pop += dt / POPS;
      if (this.pop >= 1) {
        this.bubble = false;
        this.burst(plane);
      }
    }
    if (!this.bubble) return;
    this.puffs
      .from(plane.x, plane.y + 0.2, plane.z)
      .held(5.7, id * 1.7, Math.max(safe ? 0 : 0.001, this.pop), this.pop ? 0.05 : 0.02);
  }
  private burst(plane: Drawn) {
    const sin = Math.sin(plane.yaw);
    const cos = Math.cos(plane.yaw);
    for (let i = 0; i < this.puffs.some(9); i++) {
      const round = i * 0.7;
      this.puffs
        .from(
          plane.x + Math.cos(round) * cos * 4.5,
          plane.y + Math.sin(round) * 4.5,
          plane.z - Math.cos(round) * sin * 4.5,
        )
        .going(-sin * plane.v * 0.8 + spread(4), Math.sin(round) * 5, -cos * plane.v * 0.8 + spread(4))
        .bubble(0.25 + Math.random() * 0.3, 0.3 + Math.random() * 0.5);
    }
  }
  /** From two exhausts, by turns. */
  private smoke(plane: Drawn, near: boolean) {
    const lean = physics.lean(plane);
    const sin = Math.sin(plane.yaw);
    const cos = Math.cos(plane.yaw);
    this.since = 0;
    this.side *= -1;
    const { side } = this;
    const out = 1.1;
    this.puffs
      .from(
        plane.x + cos * side * out * Math.cos(lean) + sin * 1.2,
        plane.y - 0.5 + Math.sin(lean) * side * out,
        plane.z - sin * side * out * Math.cos(lean) + cos * 1.2,
      )
      .going(
        -sin * plane.v * 0.72 + cos * side * 7,
        Math.sin(plane.pitch) * plane.v * 0.7 - 2.5,
        -cos * plane.v * 0.72 - sin * side * 7,
      )
      .puff(near ? 0.5 : 1.1, near ? 0.3 : 0.55, '#fff3dc');
  }
}
/** How strongly the air off its wingtips is seen. */
function shown(plane: Drawn, rolling: boolean, fast: boolean) {
  if (rolling) return 1.2;
  if (fast) return 1;
  return clamp((Math.abs(plane.w) / physics.TURN - 0.72) * 3, 0, 0.7);
}
