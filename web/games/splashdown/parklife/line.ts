// A rod's line and float: thrown out, bobbing on the water, pulled under, and brought in with a fish on the end.
import { still } from '../../../kit/canvas/motion.ts';
import { clamp, lerp } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { ease } from '../exact.ts';
import type { Spot, Stage } from '../parts.ts';
import { CATCHES, sizeOf } from './fish.ts';
import { GLOWS, catching } from './fishes.ts';
import { afloat } from './ground.ts';
import { bobber, line } from './models.ts';
import { plop } from './sounds.ts';
import { BITE, HOLD, REELING, THROW, WAIT, type Stand } from './stand.ts';
import type { Use, Uses } from './uses.ts';

/** The light of whatever gives off its own. */
export const LIT = [0.8, 0.8, 0.8, 0] as const;
/** How far out a fish comes up out of the water, as a share of the way to the float. */
const SURFACES = 0.72;

export class Lines {
  private readonly stage: Stage;
  private readonly uses: Uses;
  private readonly water: Spot = { x: 0, y: 0, z: 0 };
  constructor(stage: Stage, uses: Uses) {
    this.stage = stage;
    this.uses = uses;
  }
  /** Where its float lies on the water as that stands now, until this is next asked, or null while there is none. */
  floatOf(s: Stand): Spot | null {
    const w = this.stage.world();
    const y = w ? afloat(w, s.float!) : undefined;
    if (y === undefined) return null;
    this.water.x = s.float!.x;
    this.water.y = y;
    this.water.z = s.float!.z;
    return this.water;
  }
  /** Of a rod that nobody has in hand. */
  idle(s: Stand, n: number, tip: Spot, t: number) {
    const f = this.floatOf(s);
    if (!f) return;
    const { rig } = this.stage.field.things;
    const calm = still();
    const y = f.y + (calm ? 0 : Math.sin(t * 2 + n) * 0.025);
    line(rig, tip, { x: f.x, y: y + 0.3, z: f.z }, 0.5);
    bobber(
      rig
        .reset()
        .move(f.x, y, f.z)
        .ry(n)
        .rz(calm ? 0 : Math.sin(t * 1.3 + n) * 0.1),
    );
  }
  /** Of a rod that someone has. */
  draw(u: Use, s: Stand, t: number) {
    const f = this.floatOf(s);
    if (!f || u.what === HOLD || !u.tip.y) return;
    const since = this.uses.since(u);
    if (u.what === WAIT) {
      if (since < THROW * TICK) this.thrown(u, f, since);
      else this.bobbing(u, f, since, t);
      return;
    }
    // Whatever has hold of it tugs it about.
    const calm = still();
    const pull = calm ? 0 : Math.sin(since * 27);
    const x = f.x + pull * 0.14;
    const z = f.z + (calm ? 0 : Math.cos(since * 22)) * 0.14;
    if (u.what === BITE) this.under(u, f, { x, y: f.y - 0.3 + pull * 0.05, z });
    else this.reeled(u, s, f, { x, z }, since);
  }
  private thrown(u: Use, f: Spot, since: number) {
    const k = clamp((since / (THROW * TICK) - 0.45) / 0.55, 0, 1);
    if (k <= 0) return;
    const { rig } = this.stage.field.things;
    const p = {
      x: lerp(u.tip.x, f.x, k),
      y: lerp(u.tip.y, f.y, k * k) + Math.sin(k * Math.PI) * 1.3,
      z: lerp(u.tip.z, f.z, k),
    };
    line(rig, u.tip, p, 0.3 * k);
    bobber(
      rig
        .reset()
        .move(p.x, p.y, p.z)
        .rx(k * 7),
    );
  }
  private bobbing(u: Use, f: Spot, since: number, t: number) {
    const { field, splash, sound } = this.stage;
    const { rig } = field.things;
    if (!u.heard) {
      u.heard = true;
      splash(f.x, f.y, f.z, 0.22);
      sound(plop, f.x, f.y, f.z, 0.7);
      field.ripples.add(f.x, f.z, 0.4);
    }
    // Something has a nibble at it every now and then.
    const calm = still();
    const nibble = calm ? 0 : Math.max(0, Math.sin(since * 1.7 + u.n) - 0.93) * 14 * Math.abs(Math.sin(since * 23));
    const y = f.y + (calm ? 0 : Math.sin(t * 2.1) * 0.025) - nibble * 0.09;
    if (nibble > 0.5 && Math.random() < 0.06) field.ripples.add(f.x, f.z, 0.2);
    line(rig, u.tip, { x: f.x, y: y + 0.3, z: f.z }, 0.42);
    bobber(
      rig
        .reset()
        .move(f.x, y, f.z)
        .rz(calm ? 0 : Math.sin(t * 1.4) * 0.1 + nibble * 0.2)
        .ry(u.n),
    );
  }
  private under(u: Use, f: Spot, p: Spot) {
    const { field } = this.stage;
    const { rig } = field.things;
    if (!still() && Math.random() < 0.12) field.ripples.add(f.x, f.z, 0.45);
    line(rig, u.tip, { x: p.x, y: f.y - 0.05, z: p.z }, 0.02);
    bobber(rig.reset().move(p.x, p.y, p.z).rz(0.5));
  }
  /** Through the water first, and then up out of it to whoever hooked it. */
  private reeled(u: Use, s: Stand, f: Spot, pulled: { x: number; z: number }, since: number) {
    if (!CATCHES[u.fish]) return;
    const { field, splash } = this.stage;
    const { x, z } = pulled;
    const k = since / (REELING * TICK);
    const out = clamp((k - 0.5) / 0.5, 0, 1);
    if (!out) {
      const n = 1 - k * 0.5;
      const px = lerp(s.x, x, n);
      const pz = lerp(s.z, z, n);
      if (!still() && Math.random() < 0.25) splash(px, f.y, pz, 0.3);
      line(field.things.rig, u.tip, { x: px, y: f.y, z: pz }, 0);
      return;
    }
    if (!u.heard) {
      u.heard = true;
      splash(lerp(s.x, x, SURFACES), f.y, lerp(s.z, z, SURFACES), 0.8);
    }
    this.landed(u, s, f, out, since);
  }
  /** The fish in the air, `out` of 1 of the way to their hands. */
  private landed(u: Use, s: Stand, f: Spot, out: number, since: number) {
    const { things } = this.stage.field;
    const from = SURFACES * (1 - out);
    const x = s.x + (f.x - s.x) * from;
    const y = lerp(f.y, s.y + 1.95, ease(out)) + Math.sin(out * Math.PI) * 1.1;
    const z = s.z + (f.z - s.z) * from;
    line(things.rig, u.tip, { x, y, z }, 0);
    if (GLOWS.has(CATCHES[u.fish].id)) things.light = LIT;
    catching(
      things.rig
        .reset()
        .move(x, y, z)
        .ry(s.yaw)
        .rx(1.3 - out * 1.3)
        .ry((out * Math.PI) / 2),
      u.fish,
      sizeOf(u.at + REELING),
      still() ? 0 : Math.sin(since * 30) * 0.5,
    );
  }
}
