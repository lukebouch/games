// What a legend that has had enough leaves behind: its prize, which it lets go of, and the hermit's hut.
import { crate } from '../../drops/models.ts';
import type { Pin } from '../../screen/minimap.ts';
import { TICK } from '../../../../shared/protocol.ts';
import { clamp01, mix } from '../bones.ts';
import { hut } from '../giants.ts';
import * as H from '../howls.ts';
import { floorAt, type Land } from '../land.ts';
import { LETS, PRIZE } from '../legends.ts';
import { BIRD, GOLDEN, HERMIT, NEAR, type Scene } from './scene.ts';

/** Ticks its prize stays on the map. */
const PINNED = 2700;

export class Prize {
  private readonly c: Scene;
  /** Where it was let go of, once it has been. */
  private from: [number, number, number] | null = null;
  private landed = false;

  constructor(c: Scene) {
    this.c = c;
  }
  clear() {
    this.from = null;
    this.landed = false;
  }
  /** Whether it is already down, the first that is heard of the legend, so that nobody hears it land again. */
  meet() {
    const { prize } = this.c.told;
    this.landed = prize.length > 0 && prize[3] < this.c.tick;
  }
  frame() {
    const { c } = this;
    const { d, k, kind, tick } = c;
    const { prize: q } = c.told;
    if (!q.length) return;
    if (!this.from && tick >= q[3] - PRIZE) this.from = [d.x, d.y + k.size[2] * (kind === BIRD ? 0 : 0.8), d.z];
    if (this.landed || tick < q[3]) return;
    this.landed = true;
    c.s.sound(H.slam, q[0] / 10, q[2] / 10, q[1] / 10, 2);
    for (const colour of ['#ffd75a', '#fff7d0', '#ff8a1f'])
      c.burst(q[0] / 10, q[2] / 10 + 0.6, q[1] / 10, colour, 22, 2.4);
  }
  draw() {
    const { field, boxes, r, tick, told } = this.c;
    const { prize: q } = told;
    if (!q.length || tick < q[3] - PRIZE) return;
    const x = q[0] / 10;
    const z = q[1] / 10;
    const y = q[2] / 10;
    const u = clamp01(1 - (q[3] - tick) / PRIZE);
    const from = this.from ?? [x, y + 12, z];
    if (!field.inView(x, y + 2, z, 8) && u >= 1) return;
    field.light(x, y + 1, z, NEAR);
    boxes.light = u < 1 ? GOLDEN : NEAR;
    r.reset()
      .move(mix(from[0], x, u), mix(from[1], y, u) + Math.sin(u * Math.PI) * 11, mix(from[2], z, u))
      .ry(x + u * 8);
    if (u < 1) r.rx((1 - u) * 11);
    crate(r, u >= 1);
  }
  pins(): Pin[] {
    const { tick, told } = this.c;
    const { prize: q } = told;
    if (!q.length || tick < q[3] - PRIZE || tick >= q[3] + PINNED) return [];
    return [{ x: q[0] / 10, z: q[1] / 10, c: '#ffd34d', kind: 'crate' }];
  }
}

/** The hermit's hut, set down behind it and not wanted any more. */
export class Hut {
  private readonly c: Scene;
  private left: { x: number; y: number; z: number; yaw: number; at: number } | null = null;

  constructor(c: Scene) {
    this.c = c;
  }
  clear() {
    this.left = null;
  }
  /** The legend has just given up. */
  leave(land: Land) {
    const { act, kind } = this.c;
    if (kind !== HERMIT) return;
    const x = act[2] / 10;
    const z = act[3] / 10;
    this.left = { x, y: floorAt(land, x, z), z, yaw: act[4] / 100, at: act[1] };
  }
  draw(land: Land, zoom: number) {
    const { left, c } = this;
    if (!left) return;
    const { field, boxes, r, tick } = c;
    const { big } = c.k;
    const u = clamp01((tick - left.at) * TICK - 1);
    const k = u * u * (3 - 2 * u);
    const back = 0.35 * big + k * 4.8;
    const x = left.x + Math.sin(left.yaw) * back;
    const z = left.z + Math.cos(left.yaw) * back;
    const y = floorAt(land, x, z);
    if (u <= 0 || !c.near(x, z, 260, zoom) || !field.inView(x, y + 2, z, 4)) return;
    field.light(x, y + 2, z, NEAR);
    boxes.light = NEAR;
    const down = Math.abs(y - left.y) < 2 ? y : left.y;
    r.reset()
      .move(x, mix(left.y + 2 * big, down, k) + Math.sin(u * Math.PI) * 0.8, z)
      .ry(left.yaw)
      .rz(k * 0.07)
      .scale(big);
    hut(r, null, c.near(x, z, 60, zoom) ? 0 : 1, clamp01((tick - left.at - LETS) / 20));
  }
}
