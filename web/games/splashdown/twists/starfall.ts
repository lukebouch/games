// Falling Stars in the browser: each is seen and heard coming, throws up sparks as it lands, and lies there glowing.
import { clamp } from '../../../kit/math.ts';
import type { Light } from '../../../kit/three/boxes.ts';
import type { Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import type { Pin } from '../screen/minimap.ts';
import { EMBER, GLOW, crater, glowing, star, warning } from './models.ts';
import { COMING, starAt, type Star } from './sky.ts';
import { falling, landed } from './sounds.ts';

const SPARKS = [EMBER, '#ffd75a', '#4b4052', '#fff7d0'];
/** How far off one is heard landing in your own ears, and is drawn once it lies there, in metres. */
const HEARD = 160;
const SEEN = 140;
/** How long before it lands it is heard, how long after it landed is too late to, and how long it stays on the map, in ticks. */
const WHISTLES = 200;
const LATE = 40;
const MAPPED = 1800;
/** How far from upright its way down leans, in radians (starAt). */
const SLOPE = Math.asin(0.6);
/** How far out the ring on the ground begins, in metres. */
const RING = 7;

export class Starfall {
  private readonly stage: Stage;
  /** Those heard coming, and those that have landed. */
  private readonly heard = new Set<number>();
  private readonly down = new Set<number>();

  constructor(stage: Stage) {
    this.stage = stage;
  }

  /** Has them heard, and seen to land. */
  listen(v: View, tick: number) {
    for (const s of v.stars ?? []) {
      const { far } = starAt(s, tick);
      if (!this.heard.has(s.id) && s.at - tick < WHISTLES) {
        this.heard.add(s.id);
        if (far) this.stage.sound(falling, ...s.p, 1);
      }
      if (far || this.down.has(s.id)) continue;
      this.down.add(s.id);
      // Only if they were here to see it.
      if (tick - s.at <= LATE) this.land(s, tick);
    }
  }
  private land(s: Star, tick: number) {
    const { sound, burst, tell } = this.stage;
    const { x, y, z } = starAt(s, tick);
    sound(landed, x, y, z, 1);
    for (const c of SPARKS) burst([x, y + 0.4, z], [0, 1, 0], c, 14, 1);
    const near = 1 - this.off(x, y, z) / HEARD;
    if (near > 0) tell(landed, 0, near * 0.4);
  }
  /** How far a spot is from the camera. */
  private off(x: number, y: number, z: number) {
    const c = this.stage.field.cam.position;
    return Math.hypot(x - c.x, y - c.y, z - c.z);
  }

  draw(v: View, tick: number, clock: number, light: Light) {
    const { things } = this.stage.field;
    for (const s of v.stars ?? []) {
      if (s.at > tick) this.drawComing(s, tick, clock);
      else this.drawDown(s, clock, light);
      things.light = light;
    }
  }
  private drawComing(s: Star, tick: number, clock: number) {
    const { field } = this.stage;
    const { things } = field;
    const r = things.rig;
    const [x, y, z] = s.p;
    const a = starAt(s, tick);
    things.light = GLOW;
    if (s.at - tick <= COMING && field.inView(a.x, a.y, a.z, 30)) {
      r.reset()
        .move(a.x, a.y, a.z)
        .ry(-a.a)
        .rz(-SLOPE)
        .scale(1 + a.far / 110);
      star(r, clock, s.id);
    }
    if (field.inView(x, y, z, 8))
      warning(r.reset().move(x, y, z), clamp(1 - (s.at - tick) / COMING, 0, 1), RING, clock);
  }
  private drawDown(s: Star, clock: number, light: Light) {
    const { field } = this.stage;
    const { things } = field;
    const r = things.rig;
    const [x, y, z] = s.p;
    if (!field.inView(x, y, z, 5) || this.off(x, y, z) >= SEEN) return;
    things.light = light;
    crater(r.reset().move(x, y, z), s.id);
    things.light = GLOW;
    glowing(r.reset().move(x, y, z), clock, s.id);
  }

  pins(v: View, tick: number): Pin[] {
    return (v.stars ?? [])
      .filter(s => tick < s.at + MAPPED)
      .map(s => ({
        x: s.p[0],
        z: s.p[2],
        c: EMBER,
        kind: 'spot',
        ...(tick < s.at ? { name: 'Star' } : {}),
      }));
  }
}
