// What bounces people, as the browser draws it: pressed down as they land and springing back.
import { still } from '../../../kit/canvas/motion.ts';
import type { Boxes } from '../../../kit/three/boxes.ts';
import type { World } from '../../../engine/world.ts';
import { SOFT } from '../dress/soft.ts';
import type { Spot } from '../parts.ts';
import type { Bounce } from './lines.ts';
import { CREAM, cap, raft } from './models.ts';
import type { Puffs } from './puffs.ts';
import type { Scene } from './scene.ts';
import { boing } from './sounds.ts';

type Pad = {
  bounce: Bounce;
  /** What it is: a raft, one of SOFT, or the colour of a mushroom. */ is: string;
  /** When it last threw someone. */ at: number;
  /** How far down it is pressed, and how fast that changes. */ press: number;
  pressing: number;
  /** How far over it wobbles, and which way. */ lean: number;
  turn: number;
  light: Float32Array;
};

export class BounceShow {
  private readonly scene: Scene;
  private readonly puffs: Puffs;
  private readonly pads: Pad[];
  constructor(scene: Scene, puffs: Puffs, w: World, bounces: readonly Bounce[]) {
    this.scene = scene;
    this.puffs = puffs;
    this.pads = bounces.map(q => ({
      bounce: q,
      is: w.marks![q.n].is ?? 'red',
      at: -9,
      press: 0,
      pressing: 0,
      lean: 0,
      turn: 0,
      light: scene.lightAt(q.x, q.y + 0.6, q.z),
    }));
  }
  /** Someone has just been thrown, and is at `who`. */
  threw(n: number, who: () => Spot | null) {
    const pad = this.pads.find(p => p.bounce.n === n);
    if (!pad) return;
    const { x, y, z, up } = pad.bounce;
    pad.at = this.scene.time;
    pad.press = 1;
    pad.pressing = 0;
    pad.lean = still() ? 0 : 0.16;
    const at = who();
    pad.turn = at ? Math.atan2(at.x - x, at.z - z) : 0;
    this.scene.hear(boing(Math.min(1, 9 / up)), { x, y, z });
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      this.puffs.add({
        at: [x + Math.cos(a) * 2, y - 0.5, z + Math.sin(a) * 2],
        go: [Math.cos(a) * 2, 0.6, Math.sin(a) * 2],
        life: 0.7,
        size: 0.24,
        grow: 2,
        lift: 0.4,
        c: i % 2 ? '#e8dcb8' : CREAM,
      });
    }
  }
  step(dt: number) {
    for (const pad of this.pads) {
      pad.pressing += (-150 * pad.press - (still() ? 24 : 5.5) * pad.pressing) * dt;
      pad.press += pad.pressing * dt;
      pad.lean *= Math.exp(-dt * 2.4);
      if (Math.abs(pad.press) + Math.abs(pad.pressing) < 0.002) pad.press = pad.pressing = 0;
    }
  }
  draw(boxes: Boxes) {
    for (const pad of this.pads) {
      const { x, y, z } = pad.bounce;
      if (!this.scene.stage.field.inView(x, y, z, 3)) continue;
      boxes.light = pad.light;
      const rig = boxes.rig.reset().move(x, y, z);
      if (pad.is === 'raft') raft(rig, pad.press);
      else if (pad.is in SOFT) SOFT[pad.is](rig, pad.press);
      else {
        const wobble = pad.lean * Math.cos((this.scene.time - pad.at) * 11);
        cap(rig, pad.is, pad.press, wobble, pad.turn, this.scene.far(x, y, z) < 40);
      }
    }
  }
}
