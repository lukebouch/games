// Zip lines as the browser draws them: the cable, its flags, the handle that waits at the top, and whoever hangs from
// one.
import { still } from '../../../kit/canvas/motion.ts';
import { clamp, lerp, angle as turn } from '../../../kit/math.ts';
import type { Boxes } from '../../../kit/three/boxes.ts';
import { TICK } from '../../../shared/protocol.ts';
import { overlaps, type World } from '../../../engine/world.ts';
import type { Hang } from '../screen/given.ts';
import type { Point } from './cable.ts';
import { ENDS, HANG, cableAt, climbAt, hangAt, stretchAt, type Zip } from './lines.ts';
import { BAR, CREAM, FLAGS, INK, gantry, trolley } from './models.ts';
import { spread, type Puffs } from './puffs.ts';
import { ROPE, type Scene } from './scene.ts';
import * as S from './sounds.ts';
import type { Rider, Riders } from './riders.ts';

type Line = {
  zip: Zip;
  /** The light at four places along it. */ light: Float32Array[];
  /** Whether each end needs something to be made fast to. */ posts: [boolean, boolean];
  /** When it was last let go of. */ sprung: number;
  /** How far it is off its rest now, as it springs back from that. */ spring: number;
};
/** Metres between a line's flags, and how big they are close to. */
const APART = 2.6;
const FLAG = 0.44;
/** How far ahead anyone but you is drawn, so that they are more nearly under their hand than their eyes are. */
const UNDER_HAND = 0.32;
const HERE: Point = { x: 0, y: 0, z: 0 };
const from = { ...HERE };
const to = { ...HERE };

const xAt = (q: Zip, u: number) => lerp(q.x0, q.x1, u);
const zAt = (q: Zip, u: number) => lerp(q.z0, q.z1, u);
/** The way a line goes. */
const yawOf = (q: Zip) => Math.atan2(-q.dx, -q.dz);
/** How high the cable is, springing as it does. */
const cableY = (line: Line, u: number) => cableAt(line.zip, u) + line.spring * Math.sin(u * Math.PI * 3);
/** How far over the cable the string of flags is. */
const flagsOver = (u: number) => 0.14 + 0.62 * Math.min(1, 9 * u * (1 - u));
/** Whether something of the map's own stands at the end of a line to make it fast to. */
const stands = (w: World, x: number, y: number, z: number) =>
  overlaps(w, x - 2.4, y + 0.7, z - 2.4, x + 2.4, y + 3.6, z + 2.4);
const dust = (at: Point, dx: number, dz: number) => ({
  at: [at.x + spread(0.4), at.y - HANG + 0.1, at.z + spread(0.4)] as const,
  go: [dx * 2 + spread(1), 0.7, dz * 2 + spread(1)] as const,
  life: 0.6,
  size: 0.2,
  grow: 2.2,
  lift: 0.2,
  c: '#e8dcb8',
});

export class ZipShow {
  private readonly scene: Scene;
  private readonly puffs: Puffs;
  private readonly lines: Line[];
  constructor(scene: Scene, puffs: Puffs, w: World, zips: readonly Zip[]) {
    this.scene = scene;
    this.puffs = puffs;
    this.lines = zips.map(q => ({
      zip: q,
      sprung: -9,
      spring: 0,
      posts: [!stands(w, q.x0, q.y0 - ENDS, q.z0), !stands(w, q.x1, q.y1 - ENDS, q.z1)],
      light: [0.02, 0.35, 0.65, 0.98].map(u => scene.lightAt(xAt(q, u), cableAt(q, u), zAt(q, u))),
    }));
  }
  private find(n: number) {
    return this.lines.find(line => line.zip.n === n);
  }

  // ---- Whoever is on one
  /** They have just taken hold of the handle. */
  grabbed(r: Rider) {
    const q = this.find(r.n)?.zip;
    if (!q || r.along >= 0.2) return;
    this.scene.hear(S.clunk, { x: q.x0, y: q.y0, z: q.z0 });
    r.rolling = 1.6;
    r.pitching = -1.4;
  }
  /** They let go of it on the way, and the cable springs back. */
  letGo(r: Rider, own: boolean) {
    const line = this.find(r.n);
    if (!line) return;
    line.sprung = this.scene.time;
    if (own) this.scene.stage.tell(S.twang, 0, 0.7);
    else this.scene.hear(S.twang, { x: r.x, y: r.y + 2, z: r.z }, { loud: 0.8 });
  }
  /** They are off it, whether at its end or not. */
  left(r: Rider, own: boolean) {
    const line = this.find(r.n);
    if (!line) return;
    line.sprung = this.scene.time;
    if (r.along <= 0.97) return;
    const { x1: x, y1: y, z1: z, dx, dz } = line.zip;
    if (own) this.scene.stage.tell(S.brake, 0, 0.7);
    else this.scene.hear(S.brake, { x, y: y - 1.5, z }, { loud: 0.8 });
    for (let i = 0; i < 5; i++) this.puffs.add(dust({ x, y, z }, dx, dz));
  }
  /** Puts their feet where they hang under the cable, `off` from there and `ahead` a little. */
  private place(r: Rider, q: Zip, off: Point, ahead = 0) {
    const u = clamp(r.along, 0, 1);
    const swing = (r.pitch * 0.3 - ahead) * Math.min(1, (this.scene.time - r.since) * 2.4, ((1 - u) * q.l) / 3);
    hangAt(q, u, r);
    r.x += off.x - q.dx * swing;
    r.y += off.y;
    r.z += off.z - q.dz * swing;
  }
  /** Moves you along by `own`, which is where your own controls will have you `back` ticks from now. */
  carryOwn(r: Rider, own: Point & { u: number; v: number }, back: number) {
    const line = this.find(r.n);
    if (!line) return;
    r.v = own.v;
    r.along = own.u - ((own.v * TICK) / stretchAt(line.zip, own.u)) * back;
    this.place(r, line.zip, own);
  }
  /** Moves anyone else along, from having been `was` of the way. */
  carry(r: Rider, was: number, dt: number) {
    const line = this.find(r.n);
    if (!line || !dt) return;
    r.v += clamp(((r.along - was) * stretchAt(line.zip, r.along)) / dt - r.v, -30 * dt, 30 * dt);
    this.place(r, line.zip, HERE, UNDER_HAND);
  }
  /**
   * They swing as a weight on a string: thrown back as they gather speed, forward as they are braked, and never quite
   * still.
   */
  swing(id: number, r: Rider, dt: number) {
    const q = this.find(r.n)!.zip;
    const { time } = this.scene;
    const calm = still();
    const braking = clamp(1 - r.along, 0, 1) * q.l < 14 && r.v > 7;
    const starting = r.v < 14 && r.along < 0.5;
    let lag = (climbAt(q, r.along) / q.l) * 0.4;
    if (braking) lag = 0.55;
    else if (starting) lag = -0.32;
    const pitchTo = calm ? 0 : lag + 0.05 * Math.sin(time * 2.3 + id);
    const rollTo = calm ? 0 : 0.09 * Math.sin(time * 1.7 + id * 2);
    r.pitching += (22 * (pitchTo - r.pitch) - 3.2 * r.pitching) * dt;
    r.rolling += (20 * (rollTo - r.roll) - 2.4 * r.rolling) * dt;
    r.pitch = clamp(r.pitch + r.pitching * dt, -0.7, 0.8);
    r.roll = clamp(r.roll + r.rolling * dt, -0.5, 0.5);
  }
  /** How someone who faces `yaw` hangs from it, their left hand on the bar. */
  hang(r: Rider, yaw: number): Hang | null {
    const q = this.find(r.n)?.zip;
    if (!q) return null;
    const u = clamp(r.along, 0, 1);
    const off = turn(yaw - yawOf(q));
    const h = { yaw, pitch: r.pitch * Math.cos(off), roll: r.roll + r.pitch * Math.sin(off) + 0.2 };
    return {
      ...h,
      // Their legs up until they are clear of the deck.
      sit: u * q.l < 2.6,
      grip: toHips(xAt(q, u) - r.x, cableAt(q, u) - BAR - r.y - 1.25, zAt(q, u) - r.z, h),
    };
  }

  // ---- Drawing
  draw(boxes: Boxes, riders: Riders) {
    const { field } = this.scene.stage;
    for (const line of this.lines) {
      const q = line.zip;
      const age = this.scene.time - line.sprung;
      line.spring = age < 1.6 && !still() ? 0.32 * Math.exp(-age * 2.6) * Math.sin(age * 26) : 0;
      const reach = Math.hypot(q.l, q.y0 - q.y1) / 2 + 8;
      if (!field.inView((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, (q.z0 + q.z1) / 2, reach)) continue;
      this.cable(boxes, line);
      this.flags(boxes, line);
      this.ends(boxes, line);
      this.waiting(boxes, line, riders);
    }
  }
  private cable(boxes: Boxes, line: Line) {
    const { zip: q } = line;
    const n = clamp(Math.ceil(q.l / 7), 6, 34);
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const v = (i + 1) / n;
      const m = (u + v) / 2;
      if (!this.scene.stage.field.inView(xAt(q, m), cableY(line, m), zAt(q, m), q.l / n)) continue;
      boxes.light = line.light[Math.round(m * 3)];
      from.x = xAt(q, u);
      from.y = cableY(line, u);
      from.z = zAt(q, u);
      to.x = xAt(q, v);
      to.y = cableY(line, v);
      to.z = zAt(q, v);
      this.scene.strand(boxes, from, to, 0.055, ROPE);
      from.y += flagsOver(u);
      to.y += flagsOver(v);
      this.scene.strand(boxes, from, to, 0.025, INK, 0.6);
    }
  }
  /** Fewer and larger the further off they are, so that a line is a row of bright dots from across the bay. */
  private flags(boxes: Boxes, line: Line) {
    const { zip: q } = line;
    const across = yawOf(q) + Math.PI / 2;
    for (let i = 1, m = Math.floor(q.l / APART); i < m; i++) {
      const u = i / m;
      const x = xAt(q, u);
      const z = zAt(q, u);
      const y = cableY(line, u) + flagsOver(u);
      const s = Math.max(FLAG, this.scene.sized(this.scene.far(x, y, z), 3.6));
      const everyNth = 2 ** Math.max(0, Math.ceil(Math.log2((s * 1.5) / APART)));
      if (i % everyNth || !this.scene.stage.field.inView(x, y, z, 1.5)) continue;
      boxes.light = line.light[Math.round(u * 3)];
      const flap = still() ? 0 : Math.sin(this.scene.time * 4.2 + i * 1.9) * 0.3;
      const c = FLAGS[i % FLAGS.length];
      boxes.rig
        .reset()
        .move(x, y, z)
        .ry(across)
        .rx(flap)
        .box(s, s * 0.5, 0.05, c, 0, -s * 0.25, 0)
        .box(s * 0.62, s * 0.4, 0.05, c, 0, -s * 0.68, 0)
        .box(s * 0.26, s * 0.3, 0.05, c, 0, -s, 0);
    }
  }
  private ends(boxes: Boxes, { zip: q, posts, light }: Line) {
    const yaw = yawOf(q);
    const post = (x: number, y: number, z: number, facing: number) =>
      gantry(
        boxes.rig
          .reset()
          .move(x, y - ENDS, z)
          .ry(facing),
      );
    if (posts[0]) {
      boxes.light = light[0];
      post(q.x0, q.y0, q.z0, yaw);
    }
    if (posts[1]) {
      boxes.light = light[3];
      post(q.x1, q.y1, q.z1, yaw + Math.PI);
    }
  }
  /** A handle waits at the top, once the last is well away. */
  private waiting(boxes: Boxes, line: Line, riders: Riders) {
    const { zip: q } = line;
    let nearest = Infinity;
    for (const r of riders.each()) {
      if (r.on === 'zip' && r.n === q.n) nearest = Math.min(nearest, r.along * q.l);
    }
    const d = this.scene.far(q.x0, q.y0, q.z0);
    const come = clamp((nearest - 5) / 4, 0, 1);
    if (d >= 70 || come <= 0) return;
    boxes.light = line.light[0];
    const u = 0.6 / q.l;
    trolley(
      boxes.rig
        .reset()
        .move(xAt(q, u), cableY(line, u) + (1 - come) * 0.5, zAt(q, u))
        .ry(yawOf(q))
        .rx(Math.atan2(climbAt(q, 0), q.l))
        .scale(0.3 + 0.7 * come),
      0,
      still() ? 0 : Math.sin(this.scene.time * 1.6) * 0.07,
      d < 25,
    );
  }
  /** What someone on a line holds on to. `own` is the light on you, if they are you. */
  drawHandle(boxes: Boxes, r: Rider, own: Float32Array | null) {
    const line = this.find(r.n);
    if (!line) return;
    const { zip: q } = line;
    const u = clamp(r.along, 0, 1);
    const x = xAt(q, u);
    const y = cableAt(q, u);
    const z = zAt(q, u);
    const d = this.scene.far(x, y, z);
    if (d > 130 || !this.scene.stage.field.inView(x, y, z, 1)) return;
    boxes.light = own ?? line.light[Math.round(u * 3)];
    trolley(
      boxes.rig
        .reset()
        .move(x, y, z)
        .ry(yawOf(q))
        .rx(Math.atan2(climbAt(q, u), q.l)),
      ((-u * q.l) / 0.085) % 6.283,
      -r.pitch * 0.6,
      d < 25,
    );
    if (own) this.ownArm(boxes, r, { x, y: y - BAR + 0.05, z }, yawOf(q));
  }
  /** Your own arm as you see it, from a shoulder out of sight below up to the bar at `hand`. */
  private ownArm(boxes: Boxes, r: Rider, hand: Point, yaw: number) {
    const { stage, cam } = this.scene;
    const eye = cam.position;
    const throughOwnEyes = Math.hypot(eye.x - r.x, eye.y - r.y - 1.65, eye.z - r.z) <= 0.5;
    if (!stage.me() || !throughOwnEyes) return;
    const s = Math.sin(cam.rotation.y);
    const c = Math.cos(cam.rotation.y);
    const sx = eye.x - c * 0.36 - s * 0.08;
    const sy = eye.y - 0.56;
    const sz = eye.z + s * 0.36 - c * 0.08;
    const up = (share: number) => [lerp(sx, hand.x, share), lerp(sy, hand.y, share), lerp(sz, hand.z, share)] as const;
    const sleeve = up(0.7);
    const rig = boxes.rig;
    rig
      .reset()
      .limb(sx, sy, sz, ...sleeve, 0.078, stage.colour(stage.myId))
      .limb(...sleeve, ...up(0.93), 0.062, CREAM);
    rig.reset().move(hand.x, hand.y, hand.z).ry(yaw).box(0.12, 0.11, 0.12, '#e9b48a');
    for (let i = 0; i < 4; i++) rig.box(0.026, 0.1, 0.03, '#d99f76', -0.045 + i * 0.03, 0.01, -0.07);
  }
}

/**
 * From the field to the frame someone's arms are drawn in, for how `h` holds them, as arena.ts and models.ts fighter
 * turn them.
 */
function toHips(
  x: number,
  y: number,
  z: number,
  h: { yaw: number; pitch: number; roll: number },
): [number, number, number] {
  let c = Math.cos(h.yaw);
  let s = Math.sin(h.yaw);
  let right = x * c - z * s;
  let up = y;
  let back = x * s + z * c;
  c = Math.cos(h.pitch);
  s = Math.sin(h.pitch);
  [up, back] = [up * c + back * s, back * c - up * s];
  c = Math.cos(-h.roll);
  s = Math.sin(-h.roll);
  [right, up] = [right * c + up * s, up * c - right * s];
  return [right / 0.94, (up + 1.25) / 0.94 - 0.67, back / 0.94];
}
