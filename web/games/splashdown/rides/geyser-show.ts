// The geysers as the browser draws them: rumbling, spitting, and then a column of water with steam off its top.
import { still } from '../../../kit/canvas/motion.ts';
import { clamp } from '../../../kit/math.ts';
import type { Boxes } from '../../../kit/three/boxes.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { TICK } from '../../../shared/protocol.ts';
import type { Spot } from '../parts.ts';
import { gushAt, type Geyser } from './lines.ts';
import { spread, type Puffs } from './puffs.ts';
import { DAY, type Scene } from './scene.ts';
import * as S from './sounds.ts';

type Spout = {
  geyser: Geyser;
  /** As gushAt has it. */ warn: number;
  up: number;
  since: number;
  /** When the next piece of its noise is due. */ due: number;
  light: Float32Array;
};
/** A spout as it stands in this frame. */
type Column = {
  geyser: Geyser;
  time: number;
  high: number;
  /** How much thinner it is while it has little behind it, and how much wider it is drawn from far off. */ thin: number;
  wide: number;
  /** From far off it is solid white. */ distant: boolean;
};
/** How far off a geyser is heard, in metres. */
const EARSHOT = 170;
/** How far off one is solid white, under a head of steam. */
const DISTANT = 90;
const WHITE = '#ffffff';
const FOAM = '#c4edfb';
const POOL = '#bdeefc';
/** The angle between one drop and the next round the middle, in radians, so that they never line up. */
const ROUND = 2.4;

export class GeyserShow {
  private readonly scene: Scene;
  private readonly puffs: Puffs;
  private readonly spouts: Spout[];
  constructor(scene: Scene, puffs: Puffs, geysers: readonly Geyser[]) {
    this.scene = scene;
    this.puffs = puffs;
    this.spouts = geysers.map(g => ({
      geyser: g,
      warn: 0,
      up: 0,
      since: -1e3,
      due: 0,
      light: scene.lightAt(g.x, g.y + 1, g.z),
    }));
  }

  step(dt: number) {
    for (const spout of this.spouts) {
      const { geyser: g } = spout;
      const before = spout.since;
      gushAt(g, this.scene.clock, spout);
      if (this.scene.far(g.x, g.y + 2, g.z) > 420) continue;
      const goesOff = before < 0 && before > -30 && spout.since >= 0;
      if (goesOff) {
        this.scene.hear(S.whoosh, { x: g.x, y: g.y + 2, z: g.z }, { reach: EARSHOT });
        for (const c of ['#dff5ff', WHITE]) this.scene.stage.burst([g.x, g.y + 0.5, g.z], [0, 1, 0], c, 14, 1.2);
      }
      if ((spout.due -= dt) <= 0 && (spout.warn > 0 || spout.up > 0)) {
        spout.due = S.PIECE / 2;
        const at = { x: g.x, y: g.y + 1, z: g.z };
        if (spout.up) this.scene.hear(S.gush(spout.up), at, { reach: EARSHOT });
        else this.scene.hear(S.rumble(spout.warn), at, { loud: 0.9, reach: 80 });
      }
      this.steam(spout, dt);
    }
  }
  /** A wisp to begin with, then billows, and a cloud drifting off the top. */
  private steam({ geyser: g, warn, up }: Spout, dt: number) {
    const share = still() ? 0.35 : 1;
    if (Math.random() < dt * share * (up ? 26 : warn * 16 + 0.8)) {
      const s = up ? 1 : 0.5 + warn * 0.7;
      this.puffs.add({
        at: [g.x + spread(1.3), g.y + 0.3, g.z + spread(1.3)],
        go: [spread(0.7 + up * 2.5), 1.4 + warn * 2.6 + up * 2, spread(0.7 + up * 2.5)],
        life: 1.8 + s,
        size: 0.55 * s + 0.2,
        grow: 2.6,
        lift: 0.5,
        c: WHITE,
      });
    }
    if (up > 0.2 && Math.random() < dt * 22 * share)
      this.puffs.add({
        at: [g.x + spread(1.6), g.y + g.h * up - Math.random() * 6, g.z + spread(1.6)],
        go: [1.6 + spread(2.4), 1 + spread(1), spread(2.4)],
        life: 3.2,
        size: 1.6,
        grow: 2.4,
        lift: 0.35,
        c: WHITE,
      });
  }

  /** What to tell someone standing on one, or undefined if they aren't on any. */
  ask(me: Spot): string | null | undefined {
    const spout = this.spouts.find(
      ({ geyser: g }) => (me.x - g.x) ** 2 + (me.z - g.z) ** 2 < 9 && Math.abs(me.y - g.y) < 3,
    );
    if (!spout) return undefined;
    if (spout.up > 0) return null;
    if (spout.warn > 0) return 'Stand on it: here it comes';
    return `It goes off in ${Math.max(1, Math.ceil(-spout.since * TICK))} s`;
  }

  /** `clear` is for what can be seen through. */
  draw(clear: Boxes, solid: Boxes) {
    for (const spout of this.spouts) {
      const { geyser: g } = spout;
      const eye = this.scene.cam.position;
      const high = g.h * spout.up;
      // A rider can be far from the vent while still right beside the spray.
      const d = this.scene.far(g.x, clamp(eye.y, g.y, g.y + high), g.z);
      if (d > 500 || !this.scene.stage.field.inView(g.x, g.y + g.h / 2, g.z, g.h / 2 + 4)) continue;
      const time = still() ? 0 : this.scene.time;
      clear.light = DAY;
      solid.light = spout.light;
      if (spout.warn > 0) heaving(solid.rig, g, spout.warn, time);
      if (spout.up <= 0) continue;
      const column = {
        geyser: g,
        time,
        high,
        thin: clamp(spout.up * 2, 0.3, 1),
        wide: Math.max(1, d / 60),
        distant: d > DISTANT,
      };
      solid.light = DAY;
      // Looking out from inside a column, keep the water just below the eye for the ascent.
      const riding = d < 10 && Math.hypot(eye.x - g.x, eye.z - g.z) < 2.5;
      if (riding) column.high = clamp((eye.y - g.y - 2) * 0.9, 0, high);
      jets(solid.rig, column);
      if (!riding) {
        froth(column.distant ? solid.rig : clear.rig, column);
        crown(solid.rig, column);
      }
      if (column.distant) steamHead(solid.rig, column);
      splashes(clear.rig, column);
    }
  }
}

/** It heaves and spits first. */
function heaving(rig: Rig, g: Geyser, warn: number, time: number) {
  for (let i = 0; i < 6; i++) {
    const f = (time * (0.7 + warn) + i * 0.37) % 1;
    const a = i * ROUND;
    const out = 0.2 + 0.75 * ((i * 0.618) % 1);
    const k = Math.sin(f * Math.PI) * (0.2 + 0.4 * warn);
    rig
      .reset()
      .move(g.x + Math.cos(a) * out, g.y + k * 0.25, g.z + Math.sin(a) * out)
      .ry(a)
      .box(k, k * 0.7, k, i % 2 ? POOL : '#e9fbff');
  }
  const spit = Math.max(0, Math.sin(time * 5.1) * Math.sin(time * 1.7 + 1)) * warn * 2.6;
  if (spit <= 0.1) return;
  for (let i = 0; i < 3; i++)
    rig
      .reset()
      .move(g.x + (i - 1) * 0.2, g.y, g.z + (i % 2) * 0.2)
      .rz((i - 1) * 0.1)
      .up(0.3 - i * 0.05, spit * (1 - i * 0.22), 0.3, i ? POOL : WHITE);
}
/** Water in the middle, going up fast. */
function jets(rig: Rig, { geyser: g, time, high, thin, wide, distant }: Column) {
  const heights = [1.02, 0.86, 0.74, 0.93, 0.66];
  for (let i = 0; i < heights.length; i++) {
    const a = i * 1.257 + time * 1.3;
    const out = i ? 0.34 : 0;
    const top = high * heights[i] * (1 + 0.05 * Math.sin(time * 9 + i * 2));
    const across = (i ? 0.5 : 0.8) * thin * wide;
    let c = '#eefbff';
    if (i % 2) c = distant ? '#7fcdea' : FOAM;
    rig
      .reset()
      .move(g.x + Math.cos(a) * out, g.y - 0.2, g.z + Math.sin(a) * out)
      .ry(a)
      .up(across, top, across, c);
  }
}
/** Froth round it, all the way up. */
function froth(rig: Rig, { geyser: g, time, high, thin, wide }: Column) {
  const n = 22;
  for (let i = 0; i < n; i++) {
    const f = (i / n + time * 0.9) % 1;
    const y = f * high;
    const across = (0.75 + 0.35 * Math.sin(i * 2.1) + 1.5 * f * f * f) * thin * wide;
    const a = i * ROUND + time * 2;
    rig
      .reset()
      .move(g.x + Math.cos(a) * 0.4 * (0.5 + f), g.y + y, g.z + Math.sin(a) * 0.4 * (0.5 + f))
      .ry(a)
      .box(across * 1.5, (high / n) * 1.7, across * 1.5, i % 3 ? WHITE : '#cdeffb');
  }
}
/** It breaks up at the top. */
function crown(rig: Rig, { geyser: g, time, high, thin, wide }: Column) {
  for (let i = 0; i < 26; i++) {
    const f = (time * (0.55 + 0.02 * (i % 7)) + i * 0.381) % 1;
    const a = i * ROUND;
    const out = (0.5 + 4.4 * f) * thin;
    const y = high + 1.4 + 5 * f * (1 - f) * 2 - 13 * f * f;
    const k = 0.5 * (1.1 - f) * wide;
    rig
      .reset()
      .move(g.x + Math.cos(a) * out, g.y + y, g.z + Math.sin(a) * out)
      .ry(a + time)
      .box(k, k * 1.6, k, i % 3 ? WHITE : FOAM);
  }
}
/** A head of steam, that leans away on the wind. */
function steamHead(rig: Rig, { geyser: g, time, high, thin, wide }: Column) {
  for (let i = 0; i < 9; i++) {
    const f = (i / 9 + time * 0.12) % 1;
    const k = Math.sin(Math.PI * Math.min(1, f * 1.15 + 0.1)) * (1.5 + 2.6 * f) * wide * thin * 0.8;
    const a = i * ROUND;
    rig
      .reset()
      .move(g.x + f * 9 * thin + Math.cos(a) * wide * 0.5, g.y + high + 1 + f * 5, g.z + Math.sin(a) * wide * 0.5)
      .ry(a + f)
      .rz(a)
      .box(k, k * 0.8, k, i % 3 ? WHITE : '#dcf1f8');
  }
}
/** Round its foot it comes back down. */
function splashes(rig: Rig, { geyser: g, time }: Column) {
  for (let i = 0; i < 12; i++) {
    const f = (time * 1.6 + i * 0.27) % 1;
    const a = i * 0.524;
    const out = 1 + 1.9 * f;
    const k = 0.4 * (1 - f * 0.6);
    rig
      .reset()
      .move(g.x + Math.cos(a) * out, g.y + 1.5 * f * (1 - f) * 2.2, g.z + Math.sin(a) * out)
      .ry(a)
      .box(k, k, k, WHITE);
  }
}
