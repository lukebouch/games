// The level crossings as the browser draws them: their gates, their lamps and their bells.
import { clamp } from '../../../kit/math.ts';
import { still } from '../../../kit/canvas/motion.ts';
import type { Boxes } from '../../../kit/three/boxes.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import type { Spot } from '../parts.ts';
import type { View } from '../protocol.ts';
import { gate } from './gate-model.ts';
import { CROSSES } from './line.ts';
import { shut } from './signals.ts';
import { arm as armSound, warning } from './sounds.ts';
import { FULL, type TrainScene } from './train-scene.ts';

type Arm = Spot & {
  ry: number;
  /** The way it lies, over the road. */ dx: number;
  dz: number;
  /** How far it gives way to somebody who goes through it. */ give: number;
  light: Float32Array;
};
type Crossing = Spot & {
  /** How far along the line it is. */ s: number;
  arms: Arm[];
  /** How far down they are, 0 to 1. */ down: number;
  shut: boolean;
  /** Seconds its bell still swings, and until it is next struck. */ ding: number;
  toll: number;
};
/** How far off they are drawn, and their bells heard, in metres. */
const SEEN = 110;
const WARNED = 80;

/** The four of a crossing: either side of the line, at both ends of its width. */
const armsOf = (scene: TrainScene, w: World, { on, w: wide }: (typeof CROSSES)[number]): Arm[] =>
  [-1, 1].flatMap(side =>
    [-1, 1].map(end => {
      const a = end * (wide / 2 + 0.3);
      const x = on.x + on.dx * a - on.dz * side * 3.1;
      const z = on.z + on.dz * a + on.dx * side * 3.1;
      const y = groundAt(w, x, z);
      const light = new Float32Array(4);
      scene.stage.field.light(x, y + 1.5, z, light);
      const ry = Math.atan2(end * on.dz, -end * on.dx);
      return { x, y, z, dx: -end * on.dx, dz: -end * on.dz, ry, give: 0, light };
    }),
  );
/** Whether someone at a place goes through an arm that is down. */
function pushes(a: Arm, x: number, y: number, z: number) {
  const dx = x - a.x;
  const dz = z - a.z;
  const along = dx * a.dx + dz * a.dz;
  const off = dz * a.dx - dx * a.dz;
  return along > 0.1 && along < 4 && Math.abs(off) < 0.9 && y < a.y + 1.6;
}

export class CrossingShow {
  private readonly scene: TrainScene;
  private readonly all: Crossing[];
  constructor(scene: TrainScene, w: World) {
    this.scene = scene;
    this.all = CROSSES.filter(c => c.gates).map(c => ({
      s: c.at,
      x: c.on.x,
      y: c.on.y,
      z: c.on.z,
      down: 0,
      shut: false,
      ding: 0,
      toll: 0,
      arms: armsOf(scene, w, c),
    }));
  }
  step(dt: number, view: View) {
    const { scene } = this;
    const { now, clock } = scene;
    for (const g of this.all) {
      const far = scene.far(g.x, g.y, g.z);
      const down = shut(now, g.s, clock, g.shut);
      if (down !== g.shut) {
        g.shut = down;
        if (far < WARNED) scene.hear(armSound, g, 0.7, 40);
      }
      g.down = clamp(g.down + clamp((down ? 1 : 0) - g.down, -dt * 0.8, dt * 0.8), 0, 1);
      g.toll -= dt;
      if (down && g.toll <= 0 && (now.v || now.leaves - clock < 240)) {
        g.toll = 0.5;
        g.ding = 0.3;
        scene.hear(warning, g, 0.9, WARNED);
      }
      g.ding = Math.max(0, g.ding - dt);
      if (far > SEEN) continue;
      for (const a of g.arms) {
        const pushed = g.down > 0.2 && this.isPushed(a, view);
        a.give += ((pushed ? 1 : 0) - a.give) * Math.min(1, dt * (pushed ? 14 : 3));
      }
    }
  }
  /** An arm gives way to whoever goes through it all the same. */
  private isPushed(a: Arm, view: View) {
    const { me, myId } = this.scene.stage;
    const you = me();
    if (you && pushes(a, you.x, you.y, you.z)) return true;
    return view.players.some(o => o.p && o.id !== myId && pushes(a, o.p[0], o.p[1], o.p[2]));
  }
  draw(boxes: Boxes) {
    const { scene } = this;
    const flash = still() ? 3 : (Math.floor(scene.time * 2.4) % 2) + 1;
    for (const g of this.all) {
      const far = scene.far(g.x, g.y, g.z);
      if (far > SEEN || !scene.stage.field.inView(g.x, g.y + 1.5, g.z, 8)) continue;
      for (const a of g.arms) {
        boxes.light = a.light;
        const u = g.down * (1 - a.give * 0.6);
        boxes.rig.reset().move(a.x, a.y, a.z).ry(a.ry);
        gate(boxes, u * u * (3 - 2 * u), g.shut ? flash : 0, g.ding * 0.6, far < FULL);
      }
    }
  }
}
