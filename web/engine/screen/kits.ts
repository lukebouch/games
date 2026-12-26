// What people throw and set down, drawn a moment ago as they are, and where a sentry of yours would go.
import type { Light } from '../../kit/three/boxes.ts';
import type { Rig } from '../../kit/three/rig.ts';
import { angle, lerp } from '../../kit/math.ts';
import { sentry } from './figure/sentry.ts';
import { GLOW } from './lights.ts';
import type { Play } from './play.ts';

/** How many more lights than sentries are remembered. */
const SPARE = 12;
/** How long the lines along the sides of its arc are, in metres, and how far off they begin. */
const LINE = 5;
const LINE_AT = 2.9;

export class Kits {
  private readonly play: Pick<Play, 'field' | 'match'>;
  private readonly colour: (id: number) => string;
  private readonly lights = new Map<number, Float32Array>();
  constructor(play: Kits['play'], colour: (id: number) => string) {
    this.play = play;
    this.colour = colour;
  }
  /** `draw` puts one, in somebody's colour, at the rig. */
  drawThrown(now: number, light: Light, draw: (r: Rig, c: string) => void) {
    const { field, match } = this.play;
    const { things } = field;
    const { a, b, f } = match.things(now);
    things.light = light;
    for (const to of b.v.nades ?? []) {
      const from = a.v.nades?.find(o => o.id === to.id) ?? to;
      const x = lerp(from.p[0], to.p[0], f);
      const y = lerp(from.p[1], to.p[1], f);
      const z = lerp(from.p[2], to.p[2], f);
      if (!field.inView(x, y + 0.1, z, 0.5)) continue;
      const r = things.rig
        .reset()
        .move(x, y + 0.08, z)
        .ry(now * 5 + to.id)
        .rx(now * 7);
      draw(r, this.colour(to.by));
    }
  }
  /** `hot` is the light of all of them, if it isn't what falls on each. */
  drawSentries(now: number, hot: Light | null) {
    const { field, match } = this.play;
    const { things } = field;
    const { a, b, f } = match.things(now);
    const all = b.v.sentries ?? [];
    if (this.lights.size > all.length + SPARE) this.lights.clear();
    for (const to of all) {
      const from = a.v.sentries?.find(o => o.id === to.id) ?? to;
      const [x, y, z] = to.p;
      if (!field.inView(x, y + 0.6, z, 1.4)) continue;
      const light = this.lightOf(to.id, x, y, z);
      const ending = to.end && Math.sin(now * 14) > 0.3;
      things.light = hot ?? (ending ? GLOW : light);
      const aim = from.aim + angle(to.aim - from.aim) * f;
      sentry(things.rig.reset().move(x, y, z), this.colour(to.by), to.yaw, aim, lerp(from.pitch, to.pitch, f));
    }
  }
  /** The light where one stands, which stays as it was when it was first seen. */
  private lightOf(id: number, x: number, y: number, z: number) {
    let light = this.lights.get(id);
    if (!light) {
      light = new Float32Array(4);
      this.play.field.light(x, y + 0.8, z, light);
      this.lights.set(id, light);
    }
    return light;
  }
  /** One of yours where it would go, with lines along the sides of its arc, `arc` radians either way. */
  drawGuide(at: { x: number; y: number; z: number }, yaw: number, arc: number) {
    const { things } = this.play.field;
    const r = things.rig;
    things.light = GLOW;
    sentry(r.reset().move(at.x, at.y, at.z), this.colour(this.play.match.myId), yaw, yaw, 0);
    for (const s of [-1, 1])
      r.reset()
        .move(at.x, at.y + 0.06, at.z)
        .ry(yaw + s * arc)
        .box(0.06, 0.03, LINE, '#ffcf3f', 0, 0, -LINE_AT);
  }
}
