// How a cloud of smoke looks, from outside it and from in it.
import { tint } from '../../../engine/look.ts';
import type { Field } from '../../../engine/scene.ts';
import { roll } from '../../../engine/splat.ts';
import type { World } from '../../../engine/world.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { CLOUD, type cloudAt } from './rules.ts';

/** Where each puff of a cloud is, on a ball as wide as 1, with its size and how it is turned. */
const PUFFS = (() => {
  const out: { x: number; y: number; z: number; s: number; a: number }[] = [];
  const count = 130;
  for (let i = 0; i < count; i++) {
    const y = 1 - ((i + 0.5) * 2) / count;
    const w = Math.sqrt(1 - y * y);
    const a = i * 2.39996;
    const k = 0.86 + 0.16 * roll(i, 1);
    // What would be under the ground is left out.
    if (y * k * CLOUD.tall > -CLOUD.up - 0.2)
      out.push({
        x: Math.cos(a) * w * k,
        y: y * k,
        z: Math.sin(a) * w * k,
        s: 1.7 + 0.9 * roll(i, 4),
        a: roll(i, 5) * 6,
      });
  }
  return out;
})();
/**
 * From the foot of a cloud to its top, as shares of the way to white. Then darker, as it is nearly all lit by `haze`.
 */
const RISE = [1.14, 1.26, 1.38, 1.5, 1.62].map(k => (c: string) => tint(tint(c, k), 0.36));
const rise = (y: number) => RISE[Math.max(0, Math.min(4, Math.round((y + 0.5) * 3)))];
/**
 * The sheets a cloud is solid with: how far each is from its middle towards whoever looks, and its share of the cloud's
 * size.
 */
const SHEETS = [
  [0, 0.95],
  [0.45, 0.85],
  [0.78, 0.58],
] as const;
/** How far ahead anything can be made out from inside. */
const ARM = 1.45;

/**
 * Whoever looks at a cloud: where they are from its middle, the way they look, and how many metres they see to each
 * side at a metre off.
 */
export type Eye = { x: number; y: number; z: number; yaw: number; pitch: number; wide: number; high: number };
/**
 * Smoke from the middle of its cloud, `k` of its full size.
 * What is solid of it is always flat on to the eye, as boxes that meet at an angle would be drawn with a crease between
 * them, which makes rock of it. The rest is panes of it on `film`.
 */
export function smoke(r: Rig, film: Rig, c: string, k: number, t: number, eye: Eye) {
  if (within(eye.x, eye.y, eye.z, k)) {
    wall(r, c, k, eye);
    around(film, c, t, eye);
  } else {
    const away = Math.hypot(eye.x, eye.y, eye.z);
    const x = eye.x / away;
    const y = eye.y / away;
    const z = eye.z / away;
    const turn = Math.atan2(eye.x, eye.z);
    sheets(r, c, k, x, y, z, turn);
    puffs(film, c, k, t, x, y, z, turn);
  }
}
/** A cloud where it is in the world, as whoever the camera is sees it, unless it is nearly gone or out of sight. */
export function cloud(field: Field, at: ReturnType<typeof cloudAt>, c: string, t: number) {
  const { cam, things, streaks: film } = field;
  if (at.k <= 0.03 || !field.inView(at.x, at.y, at.z, 6)) return;
  const { position, rotation } = cam;
  const high = Math.tan((cam.fov * Math.PI) / 360);
  smoke(things.rig.reset().move(at.x, at.y, at.z), film.rig.reset().move(at.x, at.y, at.z), c, at.k, t, {
    x: position.x - at.x,
    y: position.y - at.y,
    z: position.z - at.z,
    yaw: rotation.y,
    pitch: rotation.x,
    wide: high * cam.aspect,
    high,
  });
}
/** Whether a place that far from the middle of a cloud `k` of its full size is in it. */
function within(x: number, y: number, z: number, k: number) {
  const w = CLOUD.wide * k;
  const h = CLOUD.tall * k;
  return (x * x + z * z) / (w * w) + (y * y) / (h * h) < 1;
}
/** From inside: a wall of tiles at arm's length, wherever there is still smoke that far ahead. */
function wall(r: Rig, c: string, k: number, { x: ex, y: ey, z: ez, yaw, pitch, wide, high }: Eye) {
  r.move(ex, ey, ez).ry(yaw).rx(pitch);
  const sy = Math.sin(yaw);
  const cy = Math.cos(yaw);
  const sp = Math.sin(pitch);
  const cp = Math.cos(pitch);
  const w = (wide * ARM * 1.15) / 6;
  const h = (high * ARM * 1.15) / 4;
  for (let i = -6; i <= 6; i++) {
    for (let j = -4; j <= 4; j++) {
      const x = i * w;
      const y = j * h;
      const up = y * cp + ARM * sp;
      const back = y * sp - ARM * cp;
      if (within(ex + x * cy + back * sy, ey + up, ez - x * sy + back * cy, k))
        r.box(w * 1.04, h * 1.04, 0.02, RISE[2](c), x, y, -ARM);
    }
  }
}
/** And panes of it all round them. */
function around(film: Rig, c: string, t: number, { x: ex, y: ey, z: ez }: Eye) {
  for (let i = 0; i < 26; i++) {
    const y = 1 - (i + 0.5) / 13;
    const q = Math.sqrt(1 - y * y);
    const a = i * 2.39996 + t * 0.12;
    const d = 0.75 + 0.6 * roll(i, 7);
    film
      .push()
      .move(ex + Math.cos(a) * q * d, ey + y * d, ez + Math.sin(a) * q * d)
      .ry(Math.atan2(-Math.cos(a), -Math.sin(a)) + Math.PI)
      .rx(-Math.asin(y))
      .rz(Math.sin(t * 0.4 + i) * 0.09)
      .box(d * 1.3, d * 1.05, 0.02, RISE[i % 5](c))
      .pop();
  }
}
/** From outside: what is solid of it, seen from the way `x`, `y`, `z`, a yaw of `turn`. */
function sheets(r: Rig, c: string, k: number, x: number, y: number, z: number, turn: number) {
  const w = CLOUD.wide * k;
  const h = CLOUD.tall * k;
  const lean = Math.asin(y);
  const deep = 1 / Math.sqrt((x * x + z * z) / (w * w) + (y * y) / (h * h));
  const tall = Math.hypot(h * Math.cos(lean), w * y);
  for (const [f, size] of SHEETS) {
    r.push()
      .move(x * deep * f, y * deep * f, z * deep * f)
      .ry(turn)
      .rx(-lean);
    // As round as steps can be.
    for (let i = 0; i < 5; i++) {
      const a = 0.22 + i * 0.28;
      r.box(2 * w * size * Math.cos(a), 2 * tall * size * Math.sin(a), 0.02, RISE[2](c), 0, 0, i * 0.004);
    }
    r.pop();
  }
}
/** The puffs over that, all of them near enough upright, as the clouds in the sky are. */
function puffs(film: Rig, c: string, k: number, t: number, x: number, y: number, z: number, turn: number) {
  const w = CLOUD.wide * k;
  const h = CLOUD.tall * k;
  const lean = Math.asin(y);
  for (const p of PUFFS) {
    // None is seen on its far side.
    if (p.x * x + p.y * y + p.z * z < -0.25) continue;
    const s = p.s * (0.35 + 0.65 * k);
    film
      .push()
      .move(
        p.x * w + Math.sin(t * 0.7 + p.a) * 0.18,
        p.y * h + Math.sin(t * 0.9 + p.a * 2) * 0.14,
        p.z * w + Math.cos(t * 0.6 + p.a) * 0.18,
      )
      .ry(turn + Math.PI)
      .rx(lean)
      .rz(Math.sin(t * 0.5 + p.a) * 0.09)
      .box(s, s * 0.8, 0.02, rise(p.y)(c))
      .pop();
  }
}
/** What smoke is lit by: much the same from every side, and as bright as the hour is. */
export function haze(w: World | null): readonly [number, number, number, number] {
  const [sky, sun] = w?.heavens?.light ?? NOON;
  const k = (5 * (sky + sun / 2)) / (NOON[0] + NOON[1] / 2);
  return [k, k, k, 0.6];
}
const NOON = [1.95, 3.7] as const;
/** The same, worked out again only for another world. */
export class Haze {
  private of: { w: World | null; light: ReturnType<typeof haze> } | null = null;
  in(w: World | null) {
    if (this.of?.w !== w) this.of = { w, light: haze(w) };
    return this.of!.light;
  }
}
