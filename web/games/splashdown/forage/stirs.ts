// What goes on round the plants near by, now and then.
import { still } from '../../../kit/canvas/motion.ts';
import type { Grown } from './place.ts';
import { plantOf, type Id } from './plants.ts';
import { HUM, off, type Scene } from './scene.ts';
import * as S from './sounds.ts';
import { bee } from './worn.ts';

/** What comes off each kind, and about how many seconds apart. */
const PUFFS: Partial<Record<Id, readonly [each: number, puff: (g: Grown, scene: Scene) => void]>> = {
  lantern: [
    0.55,
    (g, { bits }) => bits.add('spore', g.x + off(0.35), g.y + 0.5, g.z + off(0.35), off(0.15), 0.14, off(0.15), 0.8),
  ],
  clock: [1.9, (g, { bits, wind }) => bits.add('seed', g.x, g.y + 1, g.z, wind[0] * 0.4, 0.5, wind[1] * 0.4, 0.8)],
  grape: [1.6, (g, { bits }) => bits.add('bubble', g.x + off(0.2), g.y + 1, g.z + off(0.2), 0, 0.3, 0, 0.6)],
  ice: [0.9, (g, { bits }) => bits.add('glint', g.x + off(0.3), g.y + 0.3 + Math.random() * 0.3, g.z + off(0.3))],
  nameless: [
    0.5,
    (g, { bits }) => bits.add('mote', g.x + off(0.35), g.y + 0.6, g.z + off(0.35), off(0.2), 0.15, off(0.2)),
  ],
  pepper: [1.3, (g, { bits }) => bits.add('steam', g.x + off(0.3), g.y + 0.6, g.z + off(0.3), 0, 0.3, 0, 0.5)],
};
/** What each kind always has about it. */
const COMPANY: Partial<Record<Id, (g: Grown, scene: Scene) => void>> = { honey: bees, bean: jumper };

export class Stirs {
  private readonly scene: Scene;
  /** Seconds until the next of what the bees are heard to do. */
  private hum = 0;
  constructor(scene: Scene) {
    this.scene = scene;
  }
  frame(near: readonly Grown[], dt: number) {
    const quiet = still() ? 0.2 : 1;
    for (const g of near) {
      const id = plantOf(g.kind).id as Id;
      const puff = PUFFS[id];
      if (puff && Math.random() < (dt / puff[0]) * quiet) puff[1](g, this.scene);
      COMPANY[id]?.(g, this.scene);
    }
    // Its owners are to be heard from a little way off.
    this.hum -= dt;
    if (this.hum > 0) return;
    this.hum = HUM / 2;
    const honey = near.find(g => plantOf(g.kind).id === 'honey');
    if (honey) this.scene.stage.sound(S.bees, honey.x, honey.y + 1.6, honey.z, 0.5);
  }
}

function bees(g: Grown, { stage }: Scene) {
  const { field } = stage;
  const t = stage.now();
  const x = g.x + Math.sin(g.yaw) * 0.35;
  const z = g.z + Math.cos(g.yaw) * 0.35;
  if (!field.inView(x, g.y + 1.6, z, 1.2)) return;
  for (let i = 0; i < 4; i++) {
    const a = t * (1.5 + i * 0.35) + i * 1.7;
    const d = 0.32 + 0.14 * Math.sin(t * 1.3 + i * 2);
    bee(
      field.things.rig
        .reset()
        .move(x + Math.cos(a) * d, g.y + 1.6 + 0.35 * Math.sin(t * 1.9 + i * 2.6), z + Math.sin(a) * d)
        .ry(-a),
      t + i,
    );
  }
}
/** One of the beans has got out, and can't make up its mind which way to go. */
function jumper(g: Grown, { stage }: Scene) {
  const { field } = stage;
  const u = stage.now() * 1.7 + g.n;
  const hop = Math.floor(u);
  const f = u - hop;
  const x = g.x + between(hop, f, 0);
  const z = g.z + between(hop, f, 1.6);
  if (!field.inView(x, g.y + 0.2, z, 0.3)) return;
  field.things.rig
    .reset()
    .move(x, g.y + 0.06 + f * (1 - f) * 1.5, z)
    .ry(hop)
    .rx(f * 6.28)
    .box(0.13, 0.09, 0.09, '#d98a3a')
    .box(0.05, 0.095, 0.095, '#c9702a');
}
/** Where it is `f` of the way through a hop, along one side, `o` telling the sides apart. */
function between(hop: number, f: number, o: number) {
  const from = 0.42 * Math.sin(hop * 2.4 + o);
  return from + (0.42 * Math.sin((hop + 1) * 2.4 + o) - from) * f;
}
