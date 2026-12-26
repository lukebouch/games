// Everything set out in the park, drawn with whatever whoever is at it does to it.
import { still } from '../../../kit/canvas/motion.ts';
import { angle, clamp } from '../../../kit/math.ts';
import type { Light } from '../../../kit/three/boxes.ts';
import { TICK } from '../../../shared/protocol.ts';
import { ease } from '../exact.ts';
import type { Spot, Stage } from '../parts.ts';
import type { View } from '../protocol.ts';
import { DOWNWIND } from '../skies/today.ts';
import { POST } from './ground.ts';
import { LIT, type Lines } from './line.ts';
import { campfire, flames, kite, line, mast, pitch, smoke, spring, stall, steam, viewfinder } from './models.ts';
import { BURNS, CUPS, KITE, caughtAt, cupsLeft, type Kind, type Stand } from './stand.ts';
import type { Use, Uses } from './uses.ts';

/** How far off each is drawn, in metres. Smoke and kites are seen from anywhere. */
const RANGE: Record<Kind, number> = { rod: 95, viewer: 130, fire: 110, spring: 120, stall: 160, kite: 140 };
const ANYWHERE = 520;
/** Within how far each has a shadow under it, and an idle rod its line. */
const SHADED = 45;
const LINED = 60;

/** Where a kite flies, `since` seconds after it was let go, and how far up it has got, 0 to 1. */
function aloft(s: Stand, since: number, t: number) {
  const up = ease(since / KITE.rise);
  const calm = still();
  const sway = calm ? 0 : Math.sin(t * 0.7 + s.x) * 2.4;
  return {
    x: s.x + KITE.back * DOWNWIND[0] * up + sway * 0.3,
    y: s.y + 1.6 + (KITE.up - 1.6) * up + (calm ? 0 : Math.sin(t * 1.1 + s.z) * 0.9),
    z: s.z + KITE.back * DOWNWIND[1] * up + sway,
    up,
  };
}

export class SetOut {
  private readonly stage: Stage;
  private readonly uses: Uses;
  private readonly lines: Lines;
  private readonly lights = new Map<number, Float32Array>();
  /** The tip of whichever idle rod was drawn last. */
  private readonly tip: Spot = { x: 0, y: 0, z: 0 };
  constructor(stage: Stage, uses: Uses, lines: Lines) {
    this.stage = stage;
    this.uses = uses;
    this.lines = lines;
  }
  /** The light it stands in. */
  lightAt(n: number, s: Stand): Light {
    let light = this.lights.get(n);
    if (!light) {
      light = new Float32Array(4);
      this.stage.field.light(s.x, s.y + 1, s.z, light);
      this.lights.set(n, light);
    }
    return light;
  }
  draw(view: View, stands: readonly (Stand | null)[], t: number) {
    const { field } = this.stage;
    const eye = field.cam.position;
    for (const n of view.park) {
      const s = stands[n];
      if (!s) continue;
      const far = Math.hypot(s.x - eye.x, s.y - eye.y, s.z - eye.z);
      const isHigh = this.isHigh(view, n, s);
      if (far > (isHigh ? ANYWHERE : RANGE[s.kind])) continue;
      if (!isHigh && !field.inView(s.x, s.y + 1, s.z, s.kind === 'rod' ? 8 : 3.4)) continue;
      field.things.light = this.lightAt(n, s);
      this.one(view, n, s, t, far);
    }
  }
  /** Whether something of it goes up into the sky: the smoke of a fire, or a kite. */
  private isHigh(view: View, n: number, s: Stand) {
    if (s.kind === 'fire') return caughtAt(view.lit, n) !== undefined;
    return s.kind === 'kite' && !!this.uses.at(n);
  }
  private one(view: View, n: number, s: Stand, t: number, far: number) {
    switch (s.kind) {
      case 'rod':
        return this.rod(n, s, t, far);
      case 'viewer':
        return this.viewer(n, s, t, far);
      case 'fire':
        return this.fire(n, s, t, far, caughtAt(view.lit, n));
      case 'spring':
        return this.spring(n, s, t, far);
      case 'stall':
        stall(this.place(s), cupsLeft(view.jugs, n), CUPS, t);
        return this.shade(s, far, 2.4, 1.4, -0.75);
      case 'kite':
        return this.kite(n, s, t, far);
    }
  }
  private place(s: Stand) {
    return this.stage.field.things.rig.reset().move(s.x, s.y, s.z).ry(s.yaw);
  }
  private shade(s: Stand, far: number, wide: number, deep = wide, z = 0) {
    if (far < SHADED)
      this.stage.field.shades.rig
        .reset()
        .move(s.x, s.y + 0.012, s.z)
        .ry(s.yaw)
        .box(wide, 0.004, deep, '#000', 0, 0, z);
  }
  private rod(n: number, s: Stand, t: number, far: number) {
    const free = !this.uses.at(n);
    pitch(this.place(s), n, free, this.tip);
    this.shade(s, far, 1.7, 1.5);
    if (free && far < LINED) this.lines.idle(s, n, this.tip, t);
  }
  private viewer(n: number, s: Stand, t: number, far: number) {
    const u = this.uses.at(n);
    // Not while it is all they see.
    if (u?.id === this.stage.myId) return;
    const yaw = u ? u.yaw - s.yaw : Math.sin(n * 2.1) * 0.5;
    const glint = u && far > 14 ? this.glint(u, s, t, far) : 0;
    viewfinder(this.place(s).move(0, 0, -POST), angle(yaw), u ? u.pitch : -0.06, glint);
    this.shade(s, far, 0.95, 0.95, -POST);
  }
  /** How the sun flashes on its glass when it is turned nearly on you. */
  private glint(u: Use, s: Stand, t: number, far: number) {
    const eye = this.stage.field.cam.position;
    const off = Math.abs(angle(u.yaw - Math.atan2(-(eye.x - s.x), -(eye.z - s.z))));
    return ease(1 - off / 0.5) * (still() ? 0.8 : 0.75 + 0.25 * Math.sin(t * 9)) * clamp(far / 45, 0.6, 5);
  }
  private fire(n: number, s: Stand, t: number, far: number, caught: number | undefined) {
    const { field } = this.stage;
    const { things } = field;
    const burning = caught === undefined ? -1 : Math.max(0, (this.uses.clock - caught) * TICK);
    const left = 1 - burning / BURNS;
    if (far < RANGE.fire) {
      campfire(this.place(s), n, burning, left, t);
      this.shade(s, far, 2);
      if (burning >= 0) {
        things.light = LIT;
        flames(this.place(s), burning, left, t);
      }
    }
    if (burning >= 0 && field.inView(s.x + 6, s.y + 20, s.z, 26)) {
      things.light = this.lightAt(n, s);
      smoke(things.rig.reset().move(s.x, s.y, s.z), burning, left, t);
    }
  }
  private spring(n: number, s: Stand, t: number, far: number) {
    const { things } = this.stage.field;
    this.shade(s, far, 4.3);
    spring(this.place(s), n, t);
    things.light = LIT;
    steam(things.rig.reset().move(s.x, s.y, s.z), n, t);
  }
  private kite(n: number, s: Stand, t: number, far: number) {
    const u = this.uses.at(n);
    if (far < RANGE.kite) {
      mast(this.place(s), n, t, !u, Math.atan2(DOWNWIND[0], DOWNWIND[1]) - s.yaw);
      this.shade(s, far, 0.8);
    }
    if (u) this.flown(u, n, s, t);
  }
  private flown(u: Use, n: number, s: Stand, t: number) {
    const { field } = this.stage;
    const { rig } = field.things;
    const at = aloft(s, this.uses.since(u), t);
    if (u.tip.y && field.inView((at.x + s.x) / 2, at.y / 2 + s.y / 2, (at.z + s.z) / 2, 20)) {
      const eye = field.cam.position;
      // Thicker the further off it is, so that it can still be seen.
      line(rig, u.tip, at, 2.2 * at.up, 0.014 + 0.0016 * Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z));
    }
    if (!field.inView(at.x, at.y - 1, at.z, 4)) return;
    kite(
      rig
        .reset()
        .move(at.x, at.y, at.z)
        .ry(Math.atan2(at.x - s.x, at.z - s.z))
        .rx(-0.5)
        .rz(still() ? 0 : Math.sin(t * 0.9 + n) * 0.22)
        .scale(2),
      n,
      t,
      1,
    );
  }
}
